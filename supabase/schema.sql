-- ASAN v1.13 Supabase Schema (ExamLedger + ASAN Paper Whiteboards)
-- Safe idempotent migration for PostgreSQL / Supabase

CREATE TABLE IF NOT EXISTS public.exam_records (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  class_list JSONB NOT NULL DEFAULT '[]'::jsonb,
  type_board TEXT NOT NULL,
  type_scope TEXT NOT NULL,
  exam_type TEXT NOT NULL,
  code TEXT NOT NULL,
  subject_list JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_date TEXT NOT NULL,
  exam_time TEXT NOT NULL,
  reading_time INTEGER NOT NULL DEFAULT 15,
  writing_time INTEGER NOT NULL DEFAULT 180,
  status_phase TEXT NOT NULL DEFAULT 'UPCOMING',
  status_mode TEXT NOT NULL DEFAULT 'ONLINE',
  status TEXT NOT NULL,
  centre TEXT NOT NULL DEFAULT '',
  full_marks INTEGER,
  marks_scored DOUBLE PRECISION,
  syllabus JSONB NOT NULL DEFAULT '[]'::jsonb,
  qp JSONB,
  as_file JSONB,
  cf JSONB,
  ak JSONB,
  reminder_minutes_before INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.exam_records ADD COLUMN IF NOT EXISTS owner_user_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_exam_records_owner ON public.exam_records (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_exam_records_code ON public.exam_records (code);
CREATE INDEX IF NOT EXISTS idx_exam_records_date ON public.exam_records (exam_date);

CREATE TABLE IF NOT EXISTS public.custom_options (
  id TEXT PRIMARY KEY DEFAULT 'global',
  custom_boards JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_centres JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  syllabus_catalog JSONB NOT NULL DEFAULT '{}'::jsonb,
  custom_presets JSONB NOT NULL DEFAULT '[]'::jsonb,
  syllabus_targets JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_ledger_study_logs (
  id TEXT PRIMARY KEY,
  user_scope TEXT NOT NULL DEFAULT 'global',
  date_iso TEXT NOT NULL,
  minutes_studied INTEGER NOT NULL DEFAULT 0,
  sessions INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exam_ledger_study_logs_scope_date
  ON public.exam_ledger_study_logs (user_scope, date_iso DESC);

CREATE TABLE IF NOT EXISTS public.study_sessions (
  id TEXT PRIMARY KEY,
  user_scope TEXT NOT NULL DEFAULT 'global',
  subject TEXT NOT NULL,
  class_level TEXT NOT NULL,
  chapter TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  date_iso TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);

ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS user_scope TEXT NOT NULL DEFAULT 'global';
CREATE INDEX IF NOT EXISTS idx_study_sessions_date ON public.study_sessions (date_iso);
CREATE INDEX IF NOT EXISTS idx_study_sessions_scope ON public.study_sessions (user_scope);

CREATE TABLE IF NOT EXISTS public.exam_ledger_files (
  file_id TEXT PRIMARY KEY,
  user_scope TEXT NOT NULL DEFAULT 'global',
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  content_base64 TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.asan_boards (
  room_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_asan_boards_updated ON public.asan_boards (updated_at DESC);

ALTER TABLE public.exam_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_ledger_study_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_ledger_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asan_boards ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.contributor_modules (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  payload JSONB NOT NULL,
  author_id INTEGER,
  author_username TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contributor_modules_kind_updated
  ON public.contributor_modules (kind, updated_at DESC);

ALTER TABLE public.contributor_modules ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.user_workspace_states (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  state_key TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, state_key)
);

CREATE INDEX IF NOT EXISTS idx_user_workspace_states_user
  ON public.user_workspace_states (user_id);

ALTER TABLE public.user_workspace_states ENABLE ROW LEVEL SECURITY;

-- Storage bucket for ExamLedger attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('exam-materials', 'exam-materials', false)
ON CONFLICT (id) DO NOTHING;
