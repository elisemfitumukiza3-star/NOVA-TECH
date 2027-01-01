CREATE TABLE IF NOT EXISTS nova_project_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES nova_projects(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, path),
  CHECK (length(path) BETWEEN 1 AND 240),
  CHECK (length(content) <= 524288)
);
CREATE INDEX IF NOT EXISTS nova_project_files_project_idx ON nova_project_files(project_id, path);
