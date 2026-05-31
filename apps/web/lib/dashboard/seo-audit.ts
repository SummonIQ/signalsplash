import type { SeoPageRow } from '@/lib/analytics/storage';

export type IssueLevel = 'error' | 'warn' | 'info';
export type IssueCategory =
  | 'title'
  | 'description'
  | 'headings'
  | 'canonical'
  | 'images'
  | 'social'
  | 'structured'
  | 'crawlability'
  | 'mobile'
  | 'i18n'
  | 'content'
  | 'duplicates'
  | 'links';

export interface SeoIssue {
  level: IssueLevel;
  category: IssueCategory;
  label: string;
  detail?: string;
  fix?: string;
}

export interface SeoCheck {
  category: IssueCategory;
  label: string;
  detail?: string;
}

/** Positive observations — things the page is doing right. */
function buildPassingChecks(p: SeoPageRow, issues: SeoIssue[]): SeoCheck[] {
  const has = (cat: IssueCategory, label: string) =>
    issues.some((i) => i.category === cat && i.label.toLowerCase().includes(label.toLowerCase()));
  const checks: SeoCheck[] = [];

  // Title
  if (p.title && p.title.length >= 20 && p.title.length <= 70) {
    checks.push({
      category: 'title',
      label: 'Title length looks good',
      detail: `${p.title.length} characters — fits within Google\'s display limit.`,
    });
  }

  // Description
  if (p.description && p.description.length >= 80 && p.description.length <= 160) {
    checks.push({
      category: 'description',
      label: 'Meta description is well-sized',
      detail: `${p.description.length} characters — won\'t be truncated in search results.`,
    });
  }

  // H1
  if (p.h1Count === 1) {
    checks.push({
      category: 'headings',
      label: 'Exactly one H1',
      detail: 'Single H1 keeps topical focus tight for search engines.',
    });
  }

  // Canonical
  if (p.canonical) {
    if (p.canonical.startsWith('https://')) {
      checks.push({
        category: 'canonical',
        label: 'HTTPS canonical set',
        detail: p.canonical,
      });
    } else {
      checks.push({
        category: 'canonical',
        label: 'Canonical set',
        detail: p.canonical,
      });
    }
  }

  // Images
  if ((p.imgCount ?? 0) > 0 && (p.imgMissingAlt ?? 0) === 0) {
    checks.push({
      category: 'images',
      label: 'All images have alt text',
      detail: `${p.imgCount} image${p.imgCount === 1 ? '' : 's'} fully described — improves accessibility and image search ranking.`,
    });
  }

  // OG
  if (p.ogTitle && p.ogImage && p.ogDescription) {
    checks.push({
      category: 'social',
      label: 'Complete Open Graph tags',
      detail: 'og:title, og:description, and og:image are all present — link previews will look great.',
    });
  } else if (p.ogTitle && p.ogImage && !has('social', 'open graph image')) {
    checks.push({
      category: 'social',
      label: 'Open Graph image set',
      detail: 'Shares on Facebook/LinkedIn/Slack will render with a preview image.',
    });
  }

  // Twitter
  if (p.twitterCard) {
    checks.push({
      category: 'social',
      label: `Twitter card: ${p.twitterCard}`,
      detail: p.twitterCard === 'summary_large_image'
        ? 'Best card type for blog posts and articles — shows a large preview image.'
        : 'Twitter card meta is configured.',
    });
  }

  // Structured data
  if (p.hasStructuredData) {
    const types = p.structuredDataTypes && p.structuredDataTypes.length > 0
      ? p.structuredDataTypes.join(', ')
      : null;
    checks.push({
      category: 'structured',
      label: 'JSON-LD structured data present',
      detail: types ? `Schema types: ${types}` : 'Eligible for rich results in Google search.',
    });
  }

  // Crawlability
  if (!p.robots || !/noindex/i.test(p.robots)) {
    checks.push({
      category: 'crawlability',
      label: 'Page is indexable',
      detail: p.robots ? `robots="${p.robots}"` : 'No restrictive robots directive.',
    });
  }

  // Mobile
  if (p.viewport && /width=device-width/i.test(p.viewport)) {
    checks.push({
      category: 'mobile',
      label: 'Mobile viewport configured',
      detail: 'Page will scale correctly on phones and tablets.',
    });
  }

  // i18n
  if (p.lang) {
    checks.push({
      category: 'i18n',
      label: `Language declared: ${p.lang}`,
      detail: 'Helps search engines and screen readers parse content correctly.',
    });
  }

  // Charset
  if (p.charset && /utf-?8/i.test(p.charset)) {
    checks.push({
      category: 'mobile',
      label: 'UTF-8 charset declared',
      detail: 'Ensures international characters render correctly.',
    });
  }

  // Content depth
  if ((p.wordCount ?? 0) >= 300) {
    checks.push({
      category: 'content',
      label: 'Sufficient content depth',
      detail: `${p.wordCount?.toLocaleString()} words — long enough for search engines to evaluate topical authority.`,
    });
  }

  return checks;
}

export interface SeoAuditResult {
  issues: SeoIssue[];
  passing: SeoCheck[];
}

export function auditSeoPage(p: SeoPageRow, allPages?: SeoPageRow[]): SeoIssue[] {
  return auditSeoPageDetailed(p, allPages).issues;
}

export function auditSeoPageDetailed(p: SeoPageRow, allPages?: SeoPageRow[]): SeoAuditResult {
  const issues: SeoIssue[] = [];

  // ─── Title ─────────────────────────────────────────────────────────────────
  if (!p.title) {
    issues.push({
      level: 'error',
      category: 'title',
      label: 'Missing title',
      detail: 'No <title> tag found on this page.',
      fix: 'Add a unique, descriptive <title> between 30–60 characters.',
    });
  } else if (p.title.length < 20) {
    issues.push({
      level: 'warn',
      category: 'title',
      label: 'Title too short',
      detail: `Current length: ${p.title.length} chars. Recommended 30–60.`,
      fix: 'Expand the title with the primary keyword and brand name.',
    });
  } else if (p.title.length > 70) {
    issues.push({
      level: 'warn',
      category: 'title',
      label: 'Title too long',
      detail: `Current length: ${p.title.length} chars. Google may truncate beyond ~60.`,
      fix: 'Shorten the title to under 60 characters.',
    });
  }

  // ─── Meta description ─────────────────────────────────────────────────────
  if (!p.description) {
    issues.push({
      level: 'error',
      category: 'description',
      label: 'Missing meta description',
      detail: 'Search engines will generate one from the page content, often poorly.',
      fix: 'Add <meta name="description"> with a compelling 120–155 character summary.',
    });
  } else if (p.description.length < 80) {
    issues.push({
      level: 'warn',
      category: 'description',
      label: 'Description too short',
      detail: `Current length: ${p.description.length} chars. Recommended 120–155.`,
      fix: 'Expand the description with a clear value proposition.',
    });
  } else if (p.description.length > 160) {
    issues.push({
      level: 'warn',
      category: 'description',
      label: 'Description too long',
      detail: `Current length: ${p.description.length} chars. Google truncates around 155–160.`,
      fix: 'Trim to under 160 characters so the snippet doesn\'t cut off.',
    });
  }

  // Title equals description (low information)
  if (p.title && p.description && p.title.trim().toLowerCase() === p.description.trim().toLowerCase()) {
    issues.push({
      level: 'warn',
      category: 'description',
      label: 'Description is identical to title',
      detail: 'Repeating the title wastes the description slot in search results.',
      fix: 'Use the description to expand on the title — explain the value or intent.',
    });
  }

  // ─── Headings ─────────────────────────────────────────────────────────────
  if (p.h1Count === 0) {
    issues.push({
      level: 'error',
      category: 'headings',
      label: 'No H1 tag',
      detail: 'Search engines use the H1 to determine the page\'s primary topic.',
      fix: 'Add exactly one <h1> reflecting the page\'s main subject.',
    });
  } else if ((p.h1Count ?? 0) > 1) {
    issues.push({
      level: 'warn',
      category: 'headings',
      label: `${p.h1Count} H1 tags found`,
      detail: 'Multiple H1s dilute topical focus.',
      fix: 'Use only one <h1> per page; demote others to <h2>.',
    });
  }

  // ─── Canonical ────────────────────────────────────────────────────────────
  if (!p.canonical) {
    issues.push({
      level: 'warn',
      category: 'canonical',
      label: 'No canonical URL',
      detail: 'Without a canonical, duplicate URLs (UTMs, trailing slash, casing) compete in search.',
      fix: 'Add <link rel="canonical" href="…"> pointing to the preferred URL.',
    });
  } else {
    if (p.canonical.startsWith('http://')) {
      issues.push({
        level: 'warn',
        category: 'canonical',
        label: 'Canonical uses HTTP not HTTPS',
        detail: 'Pointing the canonical at an HTTP URL signals search engines to prefer the insecure version.',
        fix: 'Update the canonical to use https://.',
      });
    }
    // Self-referential canonical check — does the canonical path match this page?
    try {
      const canonicalPath = new URL(p.canonical).pathname.replace(/\/$/, '');
      const currentPath = (p.path || '').replace(/\/$/, '');
      if (canonicalPath && currentPath && canonicalPath !== currentPath) {
        issues.push({
          level: 'info',
          category: 'canonical',
          label: 'Canonical points to a different path',
          detail: `Canonical path: ${canonicalPath || '/'}, this page: ${currentPath || '/'}`,
          fix: 'If this is intentional (a duplicate page), no action needed. Otherwise update the canonical to match this URL.',
        });
      }
    } catch {
      // Canonical is relative or malformed — skip path comparison
    }
  }

  // ─── Images ───────────────────────────────────────────────────────────────
  if ((p.imgMissingAlt ?? 0) > 0) {
    issues.push({
      level: 'warn',
      category: 'images',
      label: `${p.imgMissingAlt} image${p.imgMissingAlt === 1 ? '' : 's'} missing alt text`,
      detail: 'Alt text impacts accessibility scores and image search ranking.',
      fix: 'Add descriptive alt attributes — leave empty (alt="") only for decorative images.',
    });
  }

  // ─── Open Graph / social ──────────────────────────────────────────────────
  if (!p.ogTitle) {
    issues.push({
      level: 'info',
      category: 'social',
      label: 'No Open Graph title',
      detail: 'Without OG tags, Facebook/LinkedIn/Slack previews use guessed text.',
      fix: 'Add <meta property="og:title">, og:description, og:image.',
    });
  }
  if (!p.ogImage) {
    issues.push({
      level: 'info',
      category: 'social',
      label: 'No Open Graph image',
      detail: 'Shares without an og:image get a plain text card with low click-through.',
      fix: 'Add a 1200×630 og:image — biggest single uplift on social CTR.',
    });
  }
  if (!p.twitterCard) {
    issues.push({
      level: 'info',
      category: 'social',
      label: 'No Twitter card',
      detail: 'X/Twitter falls back to a tiny card without twitter:card meta.',
      fix: 'Add <meta name="twitter:card" content="summary_large_image">.',
    });
  } else if (!['summary', 'summary_large_image', 'app', 'player'].includes(p.twitterCard)) {
    issues.push({
      level: 'warn',
      category: 'social',
      label: `Invalid twitter:card value "${p.twitterCard}"`,
      detail: 'Twitter only renders cards with one of: summary, summary_large_image, app, player.',
      fix: 'Set twitter:card to "summary_large_image" for most pages.',
    });
  }

  // ─── Structured data ──────────────────────────────────────────────────────
  if (!p.hasStructuredData) {
    issues.push({
      level: 'info',
      category: 'structured',
      label: 'No structured data',
      detail: 'Schema.org JSON-LD enables rich results (FAQ, Article, Product, breadcrumbs).',
      fix: 'Add a <script type="application/ld+json"> block matching your page type.',
    });
  }

  // ─── Crawlability ─────────────────────────────────────────────────────────
  if (p.robots && /noindex/i.test(p.robots)) {
    issues.push({
      level: 'error',
      category: 'crawlability',
      label: 'Page blocked from indexing',
      detail: `robots="${p.robots}" — this page will not appear in search.`,
      fix: 'Remove "noindex" if the page should be indexed.',
    });
  }

  // ─── Mobile / viewport ────────────────────────────────────────────────────
  if (!p.viewport) {
    issues.push({
      level: 'warn',
      category: 'mobile',
      label: 'No viewport meta',
      detail: 'Without a viewport, Google flags the page as not mobile-friendly.',
      fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.',
    });
  }

  // ─── i18n / language ──────────────────────────────────────────────────────
  if (!p.lang) {
    issues.push({
      level: 'info',
      category: 'i18n',
      label: 'No <html lang>',
      detail: 'Helps search engines and screen readers identify the page language.',
      fix: 'Set <html lang="en"> (or your page\'s language) on the root element.',
    });
  }

  // ─── Content depth ────────────────────────────────────────────────────────
  if (typeof p.wordCount === 'number') {
    if (p.wordCount < 100) {
      issues.push({
        level: 'warn',
        category: 'content',
        label: 'Very thin content',
        detail: `Only ${p.wordCount} words. Pages with little content rarely rank.`,
        fix: 'Add substantive copy — explain the value, answer related questions, expand examples.',
      });
    } else if (p.wordCount < 300) {
      issues.push({
        level: 'info',
        category: 'content',
        label: 'Thin content',
        detail: `${p.wordCount} words. Most ranking pages have 500+ words of relevant content.`,
        fix: 'Consider expanding with FAQ sections, examples, or related context.',
      });
    }
  }

  // ─── External links ──────────────────────────────────────────────────────
  if ((p.externalLinks ?? 0) > 100) {
    issues.push({
      level: 'info',
      category: 'links',
      label: `${p.externalLinks} external links`,
      detail: 'Excessive outbound links can dilute the page\'s authority.',
      fix: 'Audit which external links are essential. Consider rel="nofollow" on user-generated or untrusted links.',
    });
  }

  // ─── Cross-page duplicates ────────────────────────────────────────────────
  if (allPages && allPages.length > 1) {
    if (p.title) {
      const dupTitle = allPages.filter((o) => o.path !== p.path && o.title === p.title);
      if (dupTitle.length > 0) {
        issues.push({
          level: 'warn',
          category: 'duplicates',
          label: 'Duplicate title across pages',
          detail: `${dupTitle.length} other page${dupTitle.length === 1 ? '' : 's'} share this title: ${dupTitle.slice(0, 3).map((o) => o.path).join(', ')}${dupTitle.length > 3 ? '…' : ''}`,
          fix: 'Make each page\'s title unique — search engines will pick one and ignore the rest.',
        });
      }
    }
    if (p.description) {
      const dupDesc = allPages.filter((o) => o.path !== p.path && o.description === p.description);
      if (dupDesc.length > 0) {
        issues.push({
          level: 'warn',
          category: 'duplicates',
          label: 'Duplicate meta description across pages',
          detail: `${dupDesc.length} other page${dupDesc.length === 1 ? '' : 's'} share this description.`,
          fix: 'Write a unique description for each page — generic descriptions hurt CTR in search results.',
        });
      }
    }
  }

  return { issues, passing: buildPassingChecks(p, issues) };
}

export function summarizeIssues(issues: SeoIssue[]) {
  let errors = 0;
  let warns = 0;
  let infos = 0;
  for (const i of issues) {
    if (i.level === 'error') errors++;
    else if (i.level === 'warn') warns++;
    else infos++;
  }
  return { errors, warns, infos, total: issues.length };
}

export const ISSUE_STYLES: Record<IssueLevel, string> = {
  error: 'bg-rose-400/10 text-rose-300 border-rose-400/20',
  warn: 'bg-amber-400/10 text-amber-300 border-amber-400/20',
  info: 'bg-sky-400/10 text-sky-300 border-sky-400/20',
};

export const ISSUE_DOT: Record<IssueLevel, string> = {
  error: 'bg-rose-400',
  warn: 'bg-amber-400',
  info: 'bg-sky-400',
};

export const CATEGORY_LABEL: Record<IssueCategory, string> = {
  title: 'Title',
  description: 'Description',
  headings: 'Headings',
  canonical: 'Canonical',
  images: 'Images',
  social: 'Social',
  structured: 'Structured data',
  crawlability: 'Crawlability',
  mobile: 'Mobile',
  i18n: 'Language',
  content: 'Content',
  duplicates: 'Duplicates',
  links: 'Links',
};
