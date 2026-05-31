import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { getSeoPages } from '@/lib/analytics/storage';
import { auditSeoPageDetailed, type SeoIssue } from '@/lib/dashboard/seo-audit';
import { buildFixPreview } from '@/lib/integrations/seo-fix';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { appId?: string; pagePath?: string; issueIndex?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { appId, pagePath, issueIndex } = body;
  if (!appId || !pagePath || typeof issueIndex !== 'number') {
    return NextResponse.json({ error: 'Missing appId, pagePath, or issueIndex' }, { status: 400 });
  }

  const integration = await prisma.githubIntegration.findUnique({
    where: { userId_appId: { userId: session.user.id, appId } },
  });
  if (!integration?.repoOwner || !integration.repoName || !integration.defaultBranch) {
    return NextResponse.json({ error: 'GitHub repo not connected for this project' }, { status: 412 });
  }

  // Re-derive issues from current data so we always operate on a stable index.
  const now = Date.now();
  const lookbackMs = 30 * 24 * 60 * 60 * 1000;
  const pages = await getSeoPages(appId, now - lookbackMs, now, 500);
  const page = pages.find((p) => p.path === pagePath);
  if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 });
  const { issues } = auditSeoPageDetailed(page, pages);
  const issue: SeoIssue | undefined = issues[issueIndex];
  if (!issue) return NextResponse.json({ error: 'Issue index out of range' }, { status: 404 });

  try {
    const result = await buildFixPreview(integration, page, issue);
    if (!result.proposed) {
      return NextResponse.json({
        error: result.candidates.length === 0
          ? 'Could not find a relevant source file in the repo.'
          : 'AI could not produce a confident fix for this issue.',
        candidates: result.candidates,
      }, { status: 422 });
    }
    return NextResponse.json({
      filePath: result.proposed.filePath,
      newContent: result.proposed.newContent,
      originalContent: result.originalContent,
      explanation: result.proposed.explanation,
      candidates: result.candidates,
      defaultBranch: integration.defaultBranch,
      repo: `${integration.repoOwner}/${integration.repoName}`,
      issue: { label: issue.label, level: issue.level, category: issue.category },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to generate fix.' }, { status: 500 });
  }
}
