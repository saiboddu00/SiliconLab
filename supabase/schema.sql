-- SiliconLab Phase 7 — Supabase Free PostgreSQL + RLS + Private Storage Schema
-- Execute this entire script once inside Supabase Dashboard -> SQL Editor -> New Query.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. User Profiles (synced with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL DEFAULT 'VLSI Learner',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Automatically create profile on Supabase Auth signup (never allow client-chosen admin role)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role)
  VALUES (
    NEW.id,
    LOWER(COALESCE(NEW.email, '')),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''), SPLIT_PART(COALESCE(NEW.email, 'user'), '@', 1)),
    'student'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = COALESCE(NULLIF(EXCLUDED.name, ''), public.profiles.name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Learning Progress, Quiz Results, Bookmarks & Settings
CREATE TABLE IF NOT EXISTS public.user_state (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Saved Verilog, SDC, Tcl & Playground Code Projects
CREATE TABLE IF NOT EXISTS public.saved_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'verilog',
  code TEXT NOT NULL DEFAULT '',
  sdc_code TEXT NOT NULL DEFAULT '',
  tcl_code TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

-- 4. Generated Silicon Chips & Timing Metadata (GDSII binaries live in private Storage bucket)
CREATE TABLE IF NOT EXISTS public.generated_chips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  top_module TEXT NOT NULL,
  engine TEXT NOT NULL,
  cell_count INTEGER NOT NULL DEFAULT 0,
  area_um2 DOUBLE PRECISION NOT NULL DEFAULT 0,
  wns_ns DOUBLE PRECISION,
  gds_bytes INTEGER NOT NULL DEFAULT 0,
  gds_storage_path TEXT NOT NULL DEFAULT '',
  gds_base64 TEXT NOT NULL DEFAULT '',
  sta_report TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Execution History Logs
CREATE TABLE IF NOT EXISTS public.execution_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tool TEXT NOT NULL,
  language TEXT NOT NULL,
  summary TEXT NOT NULL,
  success BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Row-Level Security (Strict per-user privacy isolation)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generated_chips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.execution_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "user_state_own_all" ON public.user_state;
CREATE POLICY "user_state_own_all" ON public.user_state
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "saved_projects_own_all" ON public.saved_projects;
CREATE POLICY "saved_projects_own_all" ON public.saved_projects
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "generated_chips_own_all" ON public.generated_chips;
CREATE POLICY "generated_chips_own_all" ON public.generated_chips
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "execution_history_own_all" ON public.execution_history;
CREATE POLICY "execution_history_own_all" ON public.execution_history
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 6. Private Storage Bucket for Generated GDSII Chip Files
INSERT INTO storage.buckets (id, name, public)
VALUES ('chip-artifacts', 'chip-artifacts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "chip_artifacts_select_own" ON storage.objects;
CREATE POLICY "chip_artifacts_select_own" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'chip-artifacts' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "chip_artifacts_insert_own" ON storage.objects;
CREATE POLICY "chip_artifacts_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chip-artifacts' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "chip_artifacts_update_own" ON storage.objects;
CREATE POLICY "chip_artifacts_update_own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'chip-artifacts' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "chip_artifacts_delete_own" ON storage.objects;
CREATE POLICY "chip_artifacts_delete_own" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'chip-artifacts' AND auth.uid()::text = (storage.foldername(name))[1]);

-- 7. EDA Job Audit & Queue Table for Outbound Poller Architecture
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

REVOKE ALL ON public.eda_jobs FROM PUBLIC;
REVOKE ALL ON public.eda_jobs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.eda_jobs TO authenticated;
GRANT ALL ON public.eda_jobs TO service_role;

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
