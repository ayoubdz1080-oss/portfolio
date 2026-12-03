-- Run this once in your Supabase SQL Editor if deploying on Render Free / Serverless
-- with SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY environment variables.

CREATE TABLE IF NOT EXISTS public.cms_state (
  id TEXT PRIMARY KEY,
  revision BIGINT NOT NULL DEFAULT 1,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cms_backups (
  id BIGSERIAL PRIMARY KEY,
  revision BIGINT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'auto-save',
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
