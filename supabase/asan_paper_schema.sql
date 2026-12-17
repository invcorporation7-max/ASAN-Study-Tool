CREATE TABLE IF NOT EXISTS public.asan_boards (
  room_id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT 'ASAN Paper Notebook',
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_asan_boards_updated_at
  ON public.asan_boards (updated_at DESC);

ALTER TABLE public.asan_boards ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.asan_boards IS
  'Stores ASAN Paper multi-page notebooks synced by Express backend service role.';
