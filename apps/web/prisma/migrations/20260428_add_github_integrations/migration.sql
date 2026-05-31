CREATE TABLE IF NOT EXISTS github_integrations (
    id TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    "appId" TEXT NOT NULL,
    "repoOwner" TEXT,
    "repoName" TEXT,
    "defaultBranch" TEXT,
    "accessToken" TEXT NOT NULL,
    "githubLogin" TEXT,
    "lastScannedAt" TIMESTAMP,
    "detectedTrackEvents" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "detectedHasIdentify" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE("userId", "appId")
);

CREATE INDEX IF NOT EXISTS github_integrations_user_idx ON github_integrations("userId");
CREATE INDEX IF NOT EXISTS github_integrations_app_idx ON github_integrations("appId");
