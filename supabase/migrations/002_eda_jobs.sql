-- SiliconLab Phase 8 — Incremental Migration: eda_jobs Table, Permissions & RLS Policies
-- Execute this script once inside Supabase Dashboard -> SQL Editor -> New Query.

CREATE TABLE IF NOT EXISTS public.eda_jobs (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL CHECK (job_type IN ('execute', 'sdc-sta', 'rtl-to-gdsii')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  summary TEXT NOT NULL DEFAULT '',
  worker_id TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_eda_jobs_user_created ON public.eda_jobs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_eda_jobs_status ON public.eda_jobs (status);

-- Strict table permissions: never allow anonymous (anon) access
REVOKE ALL ON public.eda_jobs FROM PUBLIC;
REVOKE ALL ON public.eda_jobs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.eda_jobs TO authenticated;
GRANT ALL ON public.eda_jobs TO service_role;

-- Strict Row-Level Security: users can only access and cancel their own EDA jobs
ALTER TABLE public.eda_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "eda_jobs_own_all" ON public.eda_jobs;
DROP POLICY IF EXISTS "eda_jobs_select_own" ON public.eda_jobs;
DROP POLICY IF EXISTS "eda_jobs_insert_own" ON public.eda_jobs;
DROP POLICY IF EXISTS "eda_jobs_update_own" ON public.eda_jobs;
DROP POLICY IF EXISTS "eda_jobs_delete_own" ON public.eda_jobs;

CREATE POLICY "eda_jobs_select_own" ON public.eda_jobs
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "eda_jobs_insert_own" ON public.eda_jobs
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "eda_jobs_update_own" ON public.eda_jobs
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "eda_jobs_delete_own" ON public.eda_jobs
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
