import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

type GoalKind = 'event' | 'pageview';

type GoalDefinition = {
  slug: string;
  name: string;
  kind: GoalKind;
  match: string;
  target?: number;
  description: string;
};

type FunnelDefinition = {
  slug: string;
  name: string;
  steps: string[];
};

type AppDefinitions = {
  goals: GoalDefinition[];
  funnels: FunnelDefinition[];
};

const WEB_APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXCLUDED_APP_IDS = new Set(['test']);

const UPGRADE_INTENT_GOALS: GoalDefinition[] = [
  {
    slug: 'upgrade-cta-clicked',
    name: 'Upgrade CTA clicked',
    kind: 'event',
    match: 'upgrade_cta_clicked',
    target: 10,
    description: 'A free-tier user clicks an upgrade call to action.',
  },
  {
    slug: 'locked-feature-clicked',
    name: 'Locked feature clicked',
    kind: 'event',
    match: 'locked_feature_clicked',
    target: 10,
    description: 'A free-tier user attempts to use a Pro-only feature.',
  },
  {
    slug: 'plan-limit-reached',
    name: 'Plan limit reached',
    kind: 'event',
    match: 'plan_limit_reached',
    target: 5,
    description: 'A free-tier user reaches a usage or feature limit.',
  },
  {
    slug: 'checkout-completed',
    name: 'Checkout completed',
    kind: 'event',
    match: 'checkout_completed',
    target: 3,
    description: 'A user completes paid checkout after upgrade intent.',
  },
];

const UPGRADE_INTENT_FUNNELS: FunnelDefinition[] = [
  {
    slug: 'upgrade-intent',
    name: 'Upgrade intent',
    steps: ['upgrade_cta_viewed', 'upgrade_cta_clicked', 'checkout_started'],
  },
  {
    slug: 'locked-feature-upgrade',
    name: 'Locked feature upgrade',
    steps: ['locked_feature_clicked', 'upgrade_cta_clicked', 'checkout_started'],
  },
  {
    slug: 'limit-to-upgrade',
    name: 'Limit to upgrade',
    steps: ['plan_limit_reached', 'upgrade_cta_clicked', 'checkout_started'],
  },
  {
    slug: 'upgrade-conversion',
    name: 'Upgrade conversion',
    steps: ['upgrade_cta_clicked', 'checkout_started', 'checkout_completed'],
  },
];

const DEFINITIONS: Record<string, AppDefinitions> = {
  signalsplash: {
    goals: [
      {
        slug: 'dashboard-signup-completed',
        name: 'Dashboard signup completed',
        kind: 'event',
        match: 'dashboard_signup_succeeded',
        description: 'A visitor successfully creates a SignalSplash dashboard account.',
      },
      {
        slug: 'billing-upgrade-clicked',
        name: 'Billing checkout redirected',
        kind: 'event',
        match: 'dashboard_billing_checkout_redirected',
        description: 'A dashboard user reaches Stripe checkout from the SignalSplash billing flow.',
      },
      {
        slug: 'api-keys-help-viewed',
        name: 'API keys help viewed',
        kind: 'pageview',
        match: '/help/api-keys',
        description: 'A user reaches the API key documentation before integrating server-side analytics.',
      },
    ],
    funnels: [
      {
        slug: 'dashboard-signup',
        name: 'Dashboard signup',
        steps: ['dashboard_signup_attempted', 'dashboard_signup_succeeded'],
      },
      {
        slug: 'billing-upgrade',
        name: 'Billing upgrade',
        steps: ['dashboard_billing_upgrade_clicked', 'dashboard_billing_checkout_redirected'],
      },
      {
        slug: 'dashboard-signin',
        name: 'Dashboard sign-in',
        steps: ['dashboard_signin_attempted', 'dashboard_signin_succeeded'],
      },
      {
        slug: 'billing-management',
        name: 'Billing management',
        steps: ['dashboard_billing_portal_opened', 'dashboard_billing_portal_redirected'],
      },
      {
        slug: 'integration-help',
        name: 'Integration help',
        steps: ['session_start', 'dashboard_export_csv'],
      },
    ],
  },
  summoniq: {
    goals: [
      {
        slug: 'book-call-started',
        name: 'Book-call request submitted',
        kind: 'event',
        match: 'book_call_request_submitted',
        description: 'A prospect submits the consultation request flow.',
      },
      {
        slug: 'store-checkout-started',
        name: 'Store checkout redirected',
        kind: 'event',
        match: 'store_checkout_redirected',
        description: 'A buyer reaches checkout for a SummonIQ store product.',
      },
      {
        slug: 'book-call-page-viewed',
        name: 'Book-call page viewed',
        kind: 'pageview',
        match: '/book-a-call',
        description: 'A visitor reaches the primary lead capture page.',
      },
    ],
    funnels: [
      {
        slug: 'store-checkout-health',
        name: 'Store checkout',
        steps: ['store_checkout_started', 'store_checkout_redirected'],
      },
      {
        slug: 'book-call-request-health',
        name: 'Book-call request',
        steps: ['book_call_request_started', 'book_call_request_submitted'],
      },
      {
        slug: 'store-purchase-intent',
        name: 'Store purchase intent',
        steps: ['session_start', 'store_checkout_started', 'store_checkout_redirected'],
      },
      {
        slug: 'lead-capture-intent',
        name: 'Lead capture intent',
        steps: ['session_start', 'book_call_request_started', 'book_call_request_submitted'],
      },
      {
        slug: 'account-to-lead',
        name: 'Account to lead',
        steps: ['sign_in_succeeded', 'book_call_request_started', 'book_call_request_submitted'],
      },
    ],
  },
  summonflow: {
    goals: [
      {
        slug: 'application-opened',
        name: 'Application opened',
        kind: 'event',
        match: 'application_opened',
        description: 'A user opens an application from the SummonFlow dashboard.',
      },
      {
        slug: 'webhook-create-opened',
        name: 'Webhook creation opened',
        kind: 'event',
        match: 'webhook_create_panel_opened',
        description: 'A user begins setting up a webhook destination.',
      },
      {
        slug: 'policy-create-opened',
        name: 'Policy creation opened',
        kind: 'event',
        match: 'policy_create_panel_opened',
        description: 'A user begins creating a channel policy.',
      },
    ],
    funnels: [
      {
        slug: 'application-setup',
        name: 'Application setup',
        steps: ['manage_applications_clicked', 'application_opened', 'webhook_create_panel_opened'],
      },
      {
        slug: 'policy-setup',
        name: 'Policy setup',
        steps: ['application_opened', 'policy_create_panel_opened'],
      },
      {
        slug: 'webhook-setup',
        name: 'Webhook setup',
        steps: ['application_opened', 'webhook_create_panel_opened'],
      },
      {
        slug: 'application-management',
        name: 'Application management',
        steps: ['manage_applications_clicked', 'application_opened'],
      },
    ],
  },
  'gimme-job': {
    goals: [
      {
        slug: 'signup-completed',
        name: 'Signup completed',
        kind: 'event',
        match: 'signup_completed',
        description: 'A job seeker successfully creates an account.',
      },
      {
        slug: 'job-search-created',
        name: 'Job search created',
        kind: 'event',
        match: 'job_search_created',
        description: 'A user saves a reusable job search.',
      },
      {
        slug: 'application-submitted',
        name: 'Application submitted',
        kind: 'event',
        match: 'application_submitted',
        description: 'A user submits a job application through the product flow.',
      },
    ],
    funnels: [
      {
        slug: 'job-application',
        name: 'Job application',
        steps: ['job_search_started', 'resume_uploaded', 'application_submitted'],
      },
      {
        slug: 'new-user-activation',
        name: 'New user activation',
        steps: ['signup_completed', 'profile_updated', 'job_search_created'],
      },
      {
        slug: 'returning-search',
        name: 'Returning search',
        steps: ['login_success', 'job_search_started', 'job_search_created'],
      },
      {
        slug: 'resume-to-application',
        name: 'Resume to application',
        steps: ['resume_uploaded', 'application_submitted'],
      },
      {
        slug: 'profile-to-application',
        name: 'Profile to application',
        steps: ['profile_updated', 'job_search_started', 'application_submitted'],
      },
    ],
  },
  grabbatime: {
    goals: [
      {
        slug: 'booking-created',
        name: 'Booking created',
        kind: 'event',
        match: 'booking_created',
        description: 'A visitor successfully schedules a meeting.',
      },
      {
        slug: 'meeting-type-created',
        name: 'Meeting type created',
        kind: 'event',
        match: 'meeting_type_created',
        description: 'A user creates a meeting type they can share.',
      },
      {
        slug: 'billing-upgrade-started',
        name: 'Billing upgrade started',
        kind: 'event',
        match: 'billing_upgrade_started',
        description: 'A user starts upgrading their GrabbaTime account.',
      },
    ],
    funnels: [
      {
        slug: 'public-booking',
        name: 'Public booking',
        steps: [
          'booking_page_viewed',
          'booking_date_selected',
          'booking_time_slot_selected',
          'booking_create_started',
          'booking_created',
        ],
      },
      {
        slug: 'meeting-type-setup',
        name: 'Meeting type setup',
        steps: ['auth_sign_up_succeeded', 'meeting_type_create_started', 'meeting_type_created'],
      },
      {
        slug: 'paid-booking',
        name: 'Paid booking',
        steps: ['booking_create_started', 'booking_checkout_redirected', 'booking_created'],
      },
      {
        slug: 'stripe-connect',
        name: 'Stripe connect',
        steps: ['stripe_connect_started', 'stripe_connect_redirected'],
      },
      {
        slug: 'account-upgrade',
        name: 'Account upgrade',
        steps: ['billing_upgrade_started', 'billing_checkout_redirected'],
      },
    ],
  },
  maczen: {
    goals: [
      {
        slug: 'download-clicked',
        name: 'Download clicked',
        kind: 'event',
        match: 'download_button_clicked',
        description: 'A visitor clicks a MacZen download call to action.',
      },
      {
        slug: 'checkout-started',
        name: 'Checkout started',
        kind: 'event',
        match: 'checkout_started',
        description: 'A visitor starts a paid MacZen checkout.',
      },
      {
        slug: 'contact-submitted',
        name: 'Contact form submitted',
        kind: 'event',
        match: 'contact_form_submitted',
        description: 'A visitor submits the contact form.',
      },
    ],
    funnels: [
      {
        slug: 'paid-plan-checkout',
        name: 'Paid plan checkout',
        steps: ['pricing_page_viewed', 'checkout_started', 'checkout_redirected'],
      },
      {
        slug: 'download-interest',
        name: 'Download interest',
        steps: ['download_button_clicked', 'checkout_started'],
      },
      {
        slug: 'pricing-cta',
        name: 'Pricing CTA',
        steps: ['pricing_page_viewed', 'pricing_cta_clicked', 'checkout_started'],
      },
      {
        slug: 'contact-lead',
        name: 'Contact lead',
        steps: ['pricing_page_viewed', 'contact_form_submitted'],
      },
      {
        slug: 'download-to-checkout',
        name: 'Download to checkout',
        steps: ['download_button_clicked', 'checkout_started', 'checkout_redirected'],
      },
    ],
  },
  bizfoo: {
    goals: [
      {
        slug: 'billing-checkout-started',
        name: 'Billing checkout started',
        kind: 'event',
        match: 'billing_checkout_started',
        description: 'A merchant starts a Bizfoo billing checkout.',
      },
      {
        slug: 'dashboard-reached',
        name: 'Storefront created',
        kind: 'event',
        match: 'storefront_created',
        description: 'A merchant successfully creates a Bizfoo storefront.',
      },
      {
        slug: 'new-storefront-started',
        name: 'Product created',
        kind: 'event',
        match: 'product_created',
        description: 'A merchant successfully creates a storefront product.',
      },
    ],
    funnels: [
      {
        slug: 'storefront-setup',
        name: 'Storefront setup',
        steps: ['session_start', 'storefront_created', 'product_created'],
      },
      {
        slug: 'billing-checkout',
        name: 'Billing checkout',
        steps: ['session_start', 'billing_checkout_started', 'billing_checkout_redirected'],
      },
      {
        slug: 'product-setup',
        name: 'Product setup',
        steps: ['storefront_created', 'product_created'],
      },
      {
        slug: 'merchant-activation',
        name: 'Merchant activation',
        steps: ['session_start', 'storefront_created', 'product_created'],
      },
      {
        slug: 'checkout-after-storefront',
        name: 'Checkout after storefront',
        steps: ['storefront_created', 'billing_checkout_started', 'billing_checkout_redirected'],
      },
    ],
  },
  budgetbloom: {
    goals: [
      {
        slug: 'account-linked',
        name: 'Account linked',
        kind: 'event',
        match: 'account_linked',
        description: 'A user connects a financial account.',
      },
      {
        slug: 'budget-created',
        name: 'Budget created',
        kind: 'event',
        match: 'budget_created',
        description: 'A user creates a budget to manage spending.',
      },
      {
        slug: 'savings-goal-created',
        name: 'Savings goal created',
        kind: 'event',
        match: 'goal_created',
        description: 'A user creates a savings goal.',
      },
    ],
    funnels: [
      {
        slug: 'new-user-setup',
        name: 'New user setup',
        steps: ['signup_completed', 'account_linked', 'budget_created'],
      },
      {
        slug: 'savings-plan',
        name: 'Savings plan',
        steps: ['goal_created', 'goal_allocation'],
      },
      {
        slug: 'transaction-management',
        name: 'Transaction management',
        steps: ['transaction_created', 'transaction_updated'],
      },
      {
        slug: 'account-to-transaction',
        name: 'Account to transaction',
        steps: ['account_linked', 'transaction_created'],
      },
      {
        slug: 'budget-to-savings',
        name: 'Budget to savings',
        steps: ['budget_created', 'goal_created', 'goal_allocation'],
      },
    ],
  },
  appsummon: {
    goals: [
      {
        slug: 'storefront-checkout-clicked',
        name: 'Storefront checkout clicked',
        kind: 'event',
        match: 'storefront_checkout_clicked',
        description: 'A buyer clicks into checkout from the AppSummon storefront.',
      },
      {
        slug: 'auth-form-succeeded',
        name: 'Auth form succeeded',
        kind: 'event',
        match: 'auth_form_succeeded',
        description: 'A user successfully completes an auth form.',
      },
      {
        slug: 'developer-cta-clicked',
        name: 'Developer CTA clicked',
        kind: 'event',
        match: 'developer_cta_clicked',
        description: 'A visitor clicks the developer-focused call to action.',
      },
    ],
    funnels: [
      {
        slug: 'storefront-buyer',
        name: 'Storefront buyer',
        steps: ['appsummon_route_viewed', 'featured_app_clicked', 'storefront_checkout_clicked'],
      },
      {
        slug: 'account-access',
        name: 'Account access',
        steps: ['auth_form_submitted', 'auth_form_succeeded'],
      },
      {
        slug: 'developer-interest',
        name: 'Developer interest',
        steps: ['appsummon_route_viewed', 'developer_cta_clicked'],
      },
      {
        slug: 'featured-app-interest',
        name: 'Featured app interest',
        steps: ['appsummon_route_viewed', 'featured_app_clicked', 'storefront_checkout_clicked'],
      },
      {
        slug: 'auth-to-storefront',
        name: 'Auth to storefront',
        steps: ['auth_form_succeeded', 'featured_app_clicked', 'storefront_checkout_clicked'],
      },
    ],
  },
  winzen: {
    goals: [
      {
        slug: 'download-cta-clicked',
        name: 'Download CTA clicked',
        kind: 'event',
        match: 'download_cta_clicked',
        description: 'A visitor clicks a WinZen download call to action.',
      },
      {
        slug: 'signup-completed',
        name: 'Signup completed',
        kind: 'event',
        match: 'signup_completed',
        description: 'A user creates a WinZen account.',
      },
      {
        slug: 'login-success',
        name: 'Login success',
        kind: 'event',
        match: 'login_success',
        description: 'A user successfully signs in.',
      },
    ],
    funnels: [
      {
        slug: 'marketing-to-signup',
        name: 'Marketing to signup',
        steps: ['marketing_route_viewed', 'download_cta_clicked', 'signup_completed'],
      },
      {
        slug: 'auth-access',
        name: 'Auth access',
        steps: ['signup_completed', 'login_success'],
      },
      {
        slug: 'download-to-auth',
        name: 'Download to auth',
        steps: ['download_cta_clicked', 'signup_completed', 'login_success'],
      },
      {
        slug: 'marketing-engagement',
        name: 'Marketing engagement',
        steps: ['marketing_route_viewed', 'download_cta_clicked'],
      },
      {
        slug: 'returning-access',
        name: 'Returning access',
        steps: ['login_success', 'download_cta_clicked'],
      },
    ],
  },
  'margin-marketing': {
    goals: [
      {
        slug: 'deep-scroll-reached',
        name: 'Deep scroll reached',
        kind: 'event',
        match: 'marketing_scroll_depth_reached',
        description: 'A visitor reaches a meaningful scroll-depth threshold on the marketing site.',
      },
      {
        slug: 'section-viewed',
        name: 'Marketing section viewed',
        kind: 'event',
        match: 'marketing_section_viewed',
        description: 'A visitor sees a tracked marketing section.',
      },
      {
        slug: 'homepage-viewed',
        name: 'Homepage viewed',
        kind: 'pageview',
        match: '/',
        description: 'A visitor lands on the Margin marketing homepage.',
      },
    ],
    funnels: [
      {
        slug: 'marketing-engagement',
        name: 'Marketing engagement',
        steps: [
          'marketing_app_loaded',
          'marketing_route_viewed',
          'marketing_section_viewed',
          'marketing_scroll_depth_reached',
        ],
      },
      {
        slug: 'route-to-section',
        name: 'Route to section',
        steps: ['marketing_route_viewed', 'marketing_section_viewed'],
      },
      {
        slug: 'deep-engagement',
        name: 'Deep engagement',
        steps: ['marketing_section_viewed', 'marketing_scroll_depth_reached'],
      },
    ],
  },
};

function parseEnvFile(filePath: string) {
  if (!existsSync(filePath)) return {};
  const contents = readFileSync(filePath, 'utf8');
  const env: Record<string, string> = {};

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const equalsIndex = line.indexOf('=');
    if (equalsIndex === -1) continue;

    const key = line.slice(0, equalsIndex).trim();
    let value = line.slice(equalsIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }

  return env;
}

function fallbackDefinitions(appId: string): AppDefinitions {
  return {
    goals: [
      {
        slug: 'primary-click',
        name: 'Primary click',
        kind: 'event',
        match: 'click',
        description: `A visitor clicks an interactive element in ${appId}.`,
      },
      {
        slug: 'homepage-viewed',
        name: 'Homepage viewed',
        kind: 'pageview',
        match: '/',
        description: `A visitor reaches the ${appId} homepage.`,
      },
    ],
    funnels: [
      {
        slug: 'engaged-session',
        name: 'Engaged session',
        steps: ['session_start', 'click'],
      },
    ],
  };
}

function deterministicId(prefix: 'goal' | 'funnel', userId: string, appId: string, slug: string) {
  return `default:${prefix}:${userId}:${appId}:${slug}`;
}

async function ensureDashboardConfigTables(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS dashboard_funnels (
      id TEXT PRIMARY KEY,
      "userId" TEXT NOT NULL,
      "appId" TEXT NOT NULL,
      name TEXT NOT NULL,
      steps JSONB NOT NULL,
      "createdAt" BIGINT NOT NULL,
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS dashboard_funnels_user_app_idx
      ON dashboard_funnels ("userId", "appId");

    CREATE TABLE IF NOT EXISTS dashboard_goals (
      id TEXT PRIMARY KEY,
      "userId" TEXT NOT NULL,
      "appId" TEXT NOT NULL,
      name TEXT NOT NULL,
        kind TEXT NOT NULL,
        match TEXT NOT NULL,
        target INTEGER NOT NULL DEFAULT 10,
        description TEXT,
        "createdAt" BIGINT NOT NULL,
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS dashboard_goals_user_app_idx
        ON dashboard_goals ("userId", "appId");
      ALTER TABLE dashboard_goals
        ADD COLUMN IF NOT EXISTS target INTEGER NOT NULL DEFAULT 10;
  `);
}

function goalTarget(goal: GoalDefinition) {
  const target = Number(goal.target ?? 10);
  return Number.isFinite(target) ? Math.max(1, Math.floor(target)) : 10;
}

function withUpgradeIntentDefinitions(definitions: AppDefinitions): AppDefinitions {
  return {
    goals: [...definitions.goals, ...UPGRADE_INTENT_GOALS],
    funnels: [...definitions.funnels, ...UPGRADE_INTENT_FUNNELS],
  };
}

async function main() {
  const env = {
    ...parseEnvFile(path.join(WEB_APP_DIR, '.env.local')),
    ...process.env,
  };
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await ensureDashboardConfigTables(pool);

    const [usersResult, appsResult] = await Promise.all([
      pool.query<{ id: string }>('SELECT id FROM "user" ORDER BY "createdAt" ASC'),
      pool.query<{ appId: string }>(
        `SELECT "appId"
         FROM analytics_events
         GROUP BY "appId"
         ORDER BY "appId" ASC`,
      ),
    ]);

    const users = usersResult.rows;
    const appIds = appsResult.rows
      .map((row) => row.appId)
      .filter((appId) => appId && !EXCLUDED_APP_IDS.has(appId));
    const now = Date.now();
    let goals = 0;
    let funnels = 0;

    for (const user of users) {
      for (const appId of appIds) {
        const definitions = withUpgradeIntentDefinitions(DEFINITIONS[appId] ?? fallbackDefinitions(appId));

        for (const goal of definitions.goals) {
          await pool.query(
            `INSERT INTO dashboard_goals (id, "userId", "appId", name, kind, match, target, description, "createdAt")
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             ON CONFLICT (id) DO UPDATE SET
               name = EXCLUDED.name,
               kind = EXCLUDED.kind,
               match = EXCLUDED.match,
               target = EXCLUDED.target,
               description = EXCLUDED.description,
               "appId" = EXCLUDED."appId",
               "updatedAt" = NOW()`,
            [
              deterministicId('goal', user.id, appId, goal.slug),
              user.id,
              appId,
              goal.name,
              goal.kind,
              goal.match,
              goalTarget(goal),
              goal.description,
              now,
            ],
          );
          goals += 1;
        }

        for (const funnel of definitions.funnels) {
          const steps = funnel.steps.map((eventName, index) => ({
            id: `step-${index + 1}`,
            eventName,
          }));
          await pool.query(
            `INSERT INTO dashboard_funnels (id, "userId", "appId", name, steps, "createdAt")
             VALUES ($1, $2, $3, $4, $5::jsonb, $6)
             ON CONFLICT (id) DO UPDATE SET
               name = EXCLUDED.name,
               steps = EXCLUDED.steps,
               "appId" = EXCLUDED."appId",
               "updatedAt" = NOW()`,
            [
              deterministicId('funnel', user.id, appId, funnel.slug),
              user.id,
              appId,
              funnel.name,
              JSON.stringify(steps),
              now,
            ],
          );
          funnels += 1;
        }
      }
    }

    console.log(`Seeded ${goals} goals and ${funnels} funnels across ${appIds.length} integrated apps for ${users.length} user(s).`);
  } finally {
    await pool.end();
  }
}

await main();
