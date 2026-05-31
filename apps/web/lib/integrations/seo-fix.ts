import type { GithubIntegration } from '@prisma/client';
import type { SeoPageRow } from '@/lib/analytics/storage';
import type { SeoIssue } from '@/lib/dashboard/seo-audit';

const GITHUB_API = 'https://api.github.com';
const OPENAI_MODEL = 'gpt-4o';

const SOURCE_EXTENSIONS = new Set(['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'svelte', 'vue', 'astro', 'html', 'mdx', 'md', 'json']);
const IGNORE_PATH_FRAGMENTS = ['/node_modules/', '/.next/', '/.turbo/', '/dist/', '/build/', '/.git/', '/coverage/'];
const MAX_FILE_BYTES = 64 * 1024;
const MAX_CANDIDATES = 6;
const MAX_PROMPT_BYTES = 120 * 1024;

export type RepoFile = { path: string; content: string };

export type ProposedEdit = {
  filePath: string;
  newContent: string;
  explanation: string;
};

function ghHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'User-Agent': 'SignalSplash',
    Accept: 'application/vnd.github+json',
  } as Record<string, string>;
}

async function readNullTerminated(buf: Buffer, start: number, len: number): Promise<string> {
  const slice = buf.slice(start, start + len);
  const nullIdx = slice.indexOf(0);
  return slice.slice(0, nullIdx === -1 ? len : nullIdx).toString('utf8');
}

function parseTar(buf: Buffer): Array<{ path: string; content: Buffer }> {
  const out: Array<{ path: string; content: Buffer }> = [];
  let offset = 0;
  while (offset + 512 <= buf.length) {
    const header = buf.slice(offset, offset + 512);
    if (header[0] === 0) break;
    const name = readNullSync(header, 0, 100);
    const prefix = readNullSync(header, 345, 155);
    const size = parseInt(readNullSync(header, 124, 12).trim() || '0', 8);
    const typeFlag = String.fromCharCode(header[156]);
    const fullPath = prefix ? `${prefix}/${name}` : name;
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    if (typeFlag === '0' || typeFlag === '' || typeFlag === '\0') {
      out.push({ path: fullPath, content: buf.slice(dataStart, dataEnd) });
    }
    offset = dataEnd + (512 - (size % 512)) % 512;
  }
  return out;
}

function readNullSync(buf: Buffer, start: number, len: number): string {
  const slice = buf.slice(start, start + len);
  const nullIdx = slice.indexOf(0);
  return slice.slice(0, nullIdx === -1 ? len : nullIdx).toString('utf8');
}

async function fetchRepoTarball(integration: GithubIntegration, branch: string): Promise<RepoFile[]> {
  if (!integration.repoOwner || !integration.repoName) throw new Error('Repo not selected');
  const res = await fetch(`${GITHUB_API}/repos/${integration.repoOwner}/${integration.repoName}/tarball/${branch}`, {
    headers: ghHeaders(integration.accessToken),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`Tarball fetch failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const { gunzipSync } = await import('node:zlib');
  const tar = gunzipSync(buf);
  const files = parseTar(tar);
  const out: RepoFile[] = [];
  for (const file of files) {
    const ext = file.path.split('.').pop()?.toLowerCase() ?? '';
    if (!SOURCE_EXTENSIONS.has(ext)) continue;
    if (IGNORE_PATH_FRAGMENTS.some((frag) => file.path.includes(frag))) continue;
    if (file.content.byteLength > MAX_FILE_BYTES) continue;
    // Drop the leading "<owner>-<repo>-<sha>/" prefix the tarball wraps everything in.
    const stripped = file.path.replace(/^[^/]+\//, '');
    out.push({ path: stripped, content: file.content.toString('utf8') });
  }
  return out;
}

function urlPathSegments(p: string): string[] {
  return p.split('/').filter(Boolean);
}

/** Score files by how likely they contain the metadata for `page`. */
function rankCandidates(files: RepoFile[], page: SeoPageRow): RepoFile[] {
  const segments = urlPathSegments(page.path);
  const titleNeedle = page.title?.trim();
  const descNeedle = page.description?.trim();

  const scored = files.map((file) => {
    let score = 0;
    const lower = file.path.toLowerCase();
    const content = file.content;

    // Strong signals: the literal title or description appears in the file.
    if (titleNeedle && titleNeedle.length > 8 && content.includes(titleNeedle)) score += 100;
    if (descNeedle && descNeedle.length > 16 && content.includes(descNeedle)) score += 100;

    // App Router page files matching the segment.
    if (/(^|\/)app\//.test(lower) && (lower.endsWith('/page.tsx') || lower.endsWith('/page.jsx') || lower.endsWith('/page.js') || lower.endsWith('/page.ts'))) {
      score += 10;
      if (segments.length === 0 && /(^|\/)app\/page\./.test(lower)) score += 30;
      for (const seg of segments) {
        if (lower.includes(`/${seg}/`)) score += 8;
      }
    }
    // Layout files
    if (/(^|\/)app\/.*layout\.(tsx|ts|jsx|js)$/.test(lower)) score += 6;
    // Pages router
    if (/(^|\/)pages\//.test(lower) && /\.(tsx|jsx|ts|js)$/.test(lower)) {
      score += 5;
      for (const seg of segments) {
        if (lower.includes(`/${seg}.`) || lower.includes(`/${seg}/`)) score += 6;
      }
    }
    // Generic metadata config
    if (lower.endsWith('next-seo.config.ts') || lower.endsWith('next-seo.config.js')) score += 8;
    if (lower.endsWith('seo.ts') || lower.endsWith('seo.tsx') || lower.endsWith('metadata.ts')) score += 8;
    // HTML-only (Astro/static)
    if (lower.endsWith('.html') || lower.endsWith('.astro')) {
      for (const seg of segments) if (lower.includes(seg)) score += 4;
    }

    return { file, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_CANDIDATES)
    .map((s) => s.file);
}

function buildSystemPrompt(): string {
  return [
    'You are an expert web developer making SEO improvements to a codebase.',
    'You will receive: the affected page URL, the current page metadata, the SEO issue description, and the contents of candidate source files from the repository.',
    'Your job: pick the SINGLE best file to edit and produce the updated content for that file.',
    'Return ONLY a JSON object with the exact shape:',
    '{ "filePath": "<relative path of file to edit>", "newContent": "<the FULL new file content>", "explanation": "<one short sentence>" }',
    'Critical rules:',
    '- newContent MUST be the entire new file, not a diff.',
    '- Make the smallest change that fixes the issue. Preserve formatting, imports, and style.',
    '- If multiple files could work, prefer page-specific files over global ones.',
    '- If you genuinely cannot determine the right file, return { "filePath": "", "newContent": "", "explanation": "<why>" }.',
    '- Do not include markdown fences. Output strictly the JSON object.',
  ].join('\n');
}

function buildUserPrompt(page: SeoPageRow, issue: SeoIssue, candidates: RepoFile[]): string {
  let budget = MAX_PROMPT_BYTES;
  const fileBlocks: string[] = [];
  for (const file of candidates) {
    const block = `===== FILE: ${file.path} =====\n${file.content}\n===== END ${file.path} =====\n`;
    if (block.length > budget) break;
    fileBlocks.push(block);
    budget -= block.length;
  }
  const meta = {
    path: page.path,
    title: page.title ?? null,
    description: page.description ?? null,
    canonical: page.canonical ?? null,
    h1Count: page.h1Count ?? null,
    ogTitle: page.ogTitle ?? null,
    ogDescription: page.ogDescription ?? null,
    ogImage: page.ogImage ?? null,
    twitterCard: page.twitterCard ?? null,
    robots: page.robots ?? null,
    lang: page.lang ?? null,
    viewport: page.viewport ?? null,
    wordCount: page.wordCount ?? null,
    imgMissingAlt: page.imgMissingAlt ?? null,
  };
  return [
    `Page URL path: ${page.path}`,
    `Current metadata: ${JSON.stringify(meta, null, 2)}`,
    '',
    `SEO issue (${issue.level} / ${issue.category}): ${issue.label}`,
    issue.detail ? `Detail: ${issue.detail}` : '',
    issue.fix ? `Suggested fix guidance: ${issue.fix}` : '',
    '',
    'Candidate files from the repository:',
    fileBlocks.join('\n'),
    '',
    'Produce the JSON response now.',
  ].filter(Boolean).join('\n');
}

export async function generateFixWithOpenAI(page: SeoPageRow, issue: SeoIssue, candidates: RepoFile[]): Promise<ProposedEdit | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY missing');
  if (candidates.length === 0) return null;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildSystemPrompt() },
        { role: 'user', content: buildUserPrompt(page, issue, candidates) },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI ${res.status}: ${errText.slice(0, 500)}`);
  }
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content;
  if (!raw) return null;
  let parsed: { filePath?: unknown; newContent?: unknown; explanation?: unknown };
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed.filePath !== 'string' || !parsed.filePath) return null;
  if (typeof parsed.newContent !== 'string' || !parsed.newContent) return null;
  // Validate the proposed file actually exists in the candidates list.
  if (!candidates.some((c) => c.path === parsed.filePath)) return null;
  return {
    filePath: parsed.filePath,
    newContent: parsed.newContent,
    explanation: typeof parsed.explanation === 'string' ? parsed.explanation : '',
  };
}

export async function buildFixPreview(integration: GithubIntegration, page: SeoPageRow, issue: SeoIssue) {
  if (!integration.repoOwner || !integration.repoName || !integration.defaultBranch) {
    throw new Error('GitHub repo not fully configured');
  }
  const allFiles = await fetchRepoTarball(integration, integration.defaultBranch);
  const candidates = rankCandidates(allFiles, page);
  if (candidates.length === 0) {
    return { proposed: null as ProposedEdit | null, candidates: [], originalContent: null as string | null };
  }
  const proposed = await generateFixWithOpenAI(page, issue, candidates);
  if (!proposed) {
    return { proposed: null, candidates: candidates.map((c) => c.path), originalContent: null };
  }
  const originalFile = candidates.find((c) => c.path === proposed.filePath);
  return {
    proposed,
    candidates: candidates.map((c) => c.path),
    originalContent: originalFile?.content ?? null,
  };
}

export async function listBranches(integration: GithubIntegration): Promise<string[]> {
  if (!integration.repoOwner || !integration.repoName) throw new Error('Repo not selected');
  const branches: string[] = [];
  for (let page = 1; page <= 3; page++) {
    const res = await fetch(`${GITHUB_API}/repos/${integration.repoOwner}/${integration.repoName}/branches?per_page=100&page=${page}`, {
      headers: ghHeaders(integration.accessToken),
    });
    if (!res.ok) throw new Error(`List branches failed: ${res.status}`);
    const batch = (await res.json()) as Array<{ name: string }>;
    branches.push(...batch.map((b) => b.name));
    if (batch.length < 100) break;
  }
  return branches;
}

async function getBranchHeadSha(integration: GithubIntegration, branch: string): Promise<string> {
  const res = await fetch(`${GITHUB_API}/repos/${integration.repoOwner}/${integration.repoName}/git/ref/heads/${encodeURIComponent(branch)}`, {
    headers: ghHeaders(integration.accessToken),
  });
  if (!res.ok) throw new Error(`Branch lookup failed: ${res.status}`);
  const data = (await res.json()) as { object: { sha: string } };
  return data.object.sha;
}

async function createBranch(integration: GithubIntegration, baseBranch: string, newBranch: string): Promise<void> {
  const sha = await getBranchHeadSha(integration, baseBranch);
  const res = await fetch(`${GITHUB_API}/repos/${integration.repoOwner}/${integration.repoName}/git/refs`, {
    method: 'POST',
    headers: { ...ghHeaders(integration.accessToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: `refs/heads/${newBranch}`, sha }),
  });
  if (!res.ok && res.status !== 422) {
    throw new Error(`Branch create failed: ${res.status} ${await res.text()}`);
  }
}

async function getFileSha(integration: GithubIntegration, filePath: string, ref: string): Promise<string | null> {
  const res = await fetch(`${GITHUB_API}/repos/${integration.repoOwner}/${integration.repoName}/contents/${encodeURIComponent(filePath).replace(/%2F/g, '/')}?ref=${encodeURIComponent(ref)}`, {
    headers: ghHeaders(integration.accessToken),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`File lookup failed: ${res.status}`);
  const data = (await res.json()) as { sha: string };
  return data.sha;
}

async function commitFile(
  integration: GithubIntegration,
  branch: string,
  filePath: string,
  content: string,
  commitMessage: string,
): Promise<void> {
  const existingSha = await getFileSha(integration, filePath, branch);
  const res = await fetch(`${GITHUB_API}/repos/${integration.repoOwner}/${integration.repoName}/contents/${encodeURIComponent(filePath).replace(/%2F/g, '/')}`, {
    method: 'PUT',
    headers: { ...ghHeaders(integration.accessToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: commitMessage,
      content: Buffer.from(content, 'utf8').toString('base64'),
      branch,
      sha: existingSha ?? undefined,
    }),
  });
  if (!res.ok) throw new Error(`Commit failed: ${res.status} ${await res.text()}`);
}

export type ApplyFixInput = {
  baseBranch: string;
  branchName: string;
  edit: ProposedEdit;
  commitMessage: string;
  prTitle: string;
  prBody: string;
};

export async function applyFixAndOpenPR(integration: GithubIntegration, input: ApplyFixInput) {
  await createBranch(integration, input.baseBranch, input.branchName);
  await commitFile(integration, input.branchName, input.edit.filePath, input.edit.newContent, input.commitMessage);

  const res = await fetch(`${GITHUB_API}/repos/${integration.repoOwner}/${integration.repoName}/pulls`, {
    method: 'POST',
    headers: { ...ghHeaders(integration.accessToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: input.prTitle,
      body: input.prBody,
      head: input.branchName,
      base: input.baseBranch,
    }),
  });
  if (!res.ok) throw new Error(`PR create failed: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { number: number; html_url: string };
  return { prNumber: data.number, prUrl: data.html_url };
}

export async function mergePullRequest(integration: GithubIntegration, prNumber: number) {
  const res = await fetch(`${GITHUB_API}/repos/${integration.repoOwner}/${integration.repoName}/pulls/${prNumber}/merge`, {
    method: 'PUT',
    headers: { ...ghHeaders(integration.accessToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({ merge_method: 'squash' }),
  });
  if (!res.ok) throw new Error(`Merge failed: ${res.status} ${await res.text()}`);
  return res.json() as Promise<{ merged: boolean; sha: string }>;
}
