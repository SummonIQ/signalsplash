import { prisma } from '@/lib/db/prisma';

const GITHUB_API = 'https://api.github.com';

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  owner: { login: string };
}

export interface CodeScanResult {
  trackEvents: string[];
  hasIdentify: boolean;
}

export function getOauthClientCreds() {
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('GITHUB_OAUTH_CLIENT_ID / GITHUB_OAUTH_CLIENT_SECRET not configured');
  }
  return { clientId, clientSecret };
}

export function buildAuthorizeUrl(state: string, redirectUri: string) {
  const { clientId } = getOauthClientCreds();
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', 'repo read:user');
  url.searchParams.set('state', state);
  return url.toString();
}

export async function exchangeCodeForToken(code: string, redirectUri: string): Promise<string> {
  const { clientId, clientSecret } = getOauthClientCreds();
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });
  if (!res.ok) throw new Error(`GitHub token exchange failed: ${res.status}`);
  const data = (await res.json()) as { access_token?: string; error?: string };
  if (!data.access_token) throw new Error(data.error ?? 'No access_token in response');
  return data.access_token;
}

export async function getAuthenticatedUser(accessToken: string): Promise<{ id: number; login: string }> {
  const res = await fetch(`${GITHUB_API}/user`, {
    headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'SignalSplash' },
  });
  if (!res.ok) throw new Error(`Failed to fetch GitHub user: ${res.status}`);
  return res.json();
}

export async function listUserRepos(accessToken: string): Promise<GithubRepo[]> {
  const all: GithubRepo[] = [];
  for (let page = 1; page <= 5; page++) {
    const res = await fetch(`${GITHUB_API}/user/repos?per_page=100&sort=pushed&page=${page}`, {
      headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'SignalSplash' },
    });
    if (!res.ok) throw new Error(`Failed to list repos: ${res.status}`);
    const batch = (await res.json()) as GithubRepo[];
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

export async function getDefaultBranch(accessToken: string, owner: string, name: string): Promise<string> {
  const res = await fetch(`${GITHUB_API}/repos/${owner}/${name}`, {
    headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'SignalSplash' },
  });
  if (!res.ok) throw new Error(`Failed to fetch repo: ${res.status}`);
  const data = (await res.json()) as { default_branch: string };
  return data.default_branch;
}

const TRACK_EVENT_RE = /\btrack\(\s*['"`]([a-zA-Z][\w-]{1,63})['"`]/g;
const IDENTIFY_RE = /\bidentify\s*\(/;
const SCAN_EXTENSIONS = new Set(['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'svelte', 'vue', 'astro']);

export async function scanRepoForAnalyticsCalls(
  accessToken: string,
  owner: string,
  name: string,
  branch: string,
): Promise<CodeScanResult> {
  const tarballRes = await fetch(`${GITHUB_API}/repos/${owner}/${name}/tarball/${branch}`, {
    headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'SignalSplash' },
    redirect: 'follow',
  });
  if (!tarballRes.ok) throw new Error(`Tarball fetch failed: ${tarballRes.status}`);

  const buf = Buffer.from(await tarballRes.arrayBuffer());
  const files = await extractTarballFiles(buf);

  const trackEvents = new Set<string>();
  let hasIdentify = false;

  for (const { path, content } of files) {
    const ext = path.split('.').pop()?.toLowerCase() ?? '';
    if (!SCAN_EXTENSIONS.has(ext)) continue;
    if (path.includes('/node_modules/') || path.includes('/.next/') || path.includes('/dist/')) continue;
    const text = content.toString('utf8');
    let match: RegExpExecArray | null;
    TRACK_EVENT_RE.lastIndex = 0;
    while ((match = TRACK_EVENT_RE.exec(text)) !== null) {
      trackEvents.add(match[1].toLowerCase());
    }
    if (!hasIdentify && IDENTIFY_RE.test(text)) hasIdentify = true;
  }

  return { trackEvents: Array.from(trackEvents).sort(), hasIdentify };
}

async function extractTarballFiles(gzipped: Buffer): Promise<Array<{ path: string; content: Buffer }>> {
  const { gunzipSync } = await import('node:zlib');
  const tar = gunzipSync(gzipped);
  return parseTar(tar);
}

function parseTar(buf: Buffer): Array<{ path: string; content: Buffer }> {
  const out: Array<{ path: string; content: Buffer }> = [];
  let offset = 0;
  while (offset + 512 <= buf.length) {
    const header = buf.slice(offset, offset + 512);
    if (header[0] === 0) break;
    const name = readNullTerminated(header, 0, 100);
    const prefix = readNullTerminated(header, 345, 155);
    const size = parseInt(readNullTerminated(header, 124, 12).trim() || '0', 8);
    const typeFlag = String.fromCharCode(header[156]);
    const fullPath = prefix ? `${prefix}/${name}` : name;
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    if (typeFlag === '0' || typeFlag === '' || typeFlag === '\0') {
      const content = buf.slice(dataStart, dataEnd);
      out.push({ path: fullPath, content });
    }
    offset = dataEnd + (512 - (size % 512)) % 512;
  }
  return out;
}

function readNullTerminated(buf: Buffer, start: number, len: number): string {
  const slice = buf.slice(start, start + len);
  const nullIdx = slice.indexOf(0);
  return slice.slice(0, nullIdx === -1 ? len : nullIdx).toString('utf8');
}

const SCAN_TTL_MS = 5 * 60 * 1000;

export async function getOrScanIntegration(userId: string, appId: string) {
  const integration = await prisma.githubIntegration.findUnique({
    where: { userId_appId: { userId, appId } },
  });
  if (!integration || !integration.repoOwner || !integration.repoName || !integration.defaultBranch) {
    return integration;
  }
  const stale = !integration.lastScannedAt || Date.now() - integration.lastScannedAt.getTime() > SCAN_TTL_MS;
  if (!stale) return integration;
  try {
    const result = await scanRepoForAnalyticsCalls(
      integration.accessToken,
      integration.repoOwner,
      integration.repoName,
      integration.defaultBranch,
    );
    return prisma.githubIntegration.update({
      where: { id: integration.id },
      data: {
        detectedTrackEvents: result.trackEvents,
        detectedHasIdentify: result.hasIdentify,
        lastScannedAt: new Date(),
      },
    });
  } catch (err) {
    console.error('GitHub repo scan failed', err);
    return integration;
  }
}

export async function rescanIntegration(userId: string, appId: string) {
  const integration = await prisma.githubIntegration.findUnique({
    where: { userId_appId: { userId, appId } },
  });
  if (!integration?.repoOwner || !integration.repoName || !integration.defaultBranch) {
    return integration;
  }
  const result = await scanRepoForAnalyticsCalls(
    integration.accessToken,
    integration.repoOwner,
    integration.repoName,
    integration.defaultBranch,
  );
  return prisma.githubIntegration.update({
    where: { id: integration.id },
    data: {
      detectedTrackEvents: result.trackEvents,
      detectedHasIdentify: result.hasIdentify,
      lastScannedAt: new Date(),
    },
  });
}
