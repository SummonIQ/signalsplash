import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { applyFixAndOpenPR } from '@/lib/integrations/seo-fix';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: {
    appId?: string;
    baseBranch?: string;
    branchName?: string;
    filePath?: string;
    newContent?: string;
    explanation?: string;
    commitMessage?: string;
    prTitle?: string;
    prBody?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { appId, baseBranch, branchName, filePath, newContent } = body;
  if (!appId || !baseBranch || !branchName || !filePath || typeof newContent !== 'string') {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }
  if (!/^[A-Za-z0-9._/\-]+$/.test(branchName) || branchName.startsWith('/') || branchName.endsWith('/')) {
    return NextResponse.json({ error: 'Invalid branch name' }, { status: 400 });
  }

  const integration = await prisma.githubIntegration.findUnique({
    where: { userId_appId: { userId: session.user.id, appId } },
  });
  if (!integration?.repoOwner || !integration.repoName) {
    return NextResponse.json({ error: 'GitHub repo not connected' }, { status: 412 });
  }

  try {
    const result = await applyFixAndOpenPR(integration, {
      baseBranch,
      branchName,
      edit: {
        filePath,
        newContent,
        explanation: body.explanation ?? '',
      },
      commitMessage: body.commitMessage || `seo: fix ${filePath}`,
      prTitle: body.prTitle || `SEO fix: ${filePath}`,
      prBody: body.prBody || body.explanation || 'Automated SEO fix from SignalSplash.',
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to apply fix.' }, { status: 500 });
  }
}
