-- NMKB Tracker - Supabase Schema
-- Run this in the Supabase SQL editor to set up the database

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- MILESTONES TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS milestones (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'done')),
  notes TEXT DEFAULT '',
  is_hard_deadline BOOLEAN DEFAULT FALSE,
  drive_url TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- TASKS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS tasks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT DEFAULT 'New Task',
  owner TEXT DEFAULT '',
  status TEXT DEFAULT 'not started',
  progress INTEGER DEFAULT 0,
  due_date DATE,
  notes TEXT DEFAULT '',
  drive_url TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- PROPOSAL SECTIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS proposal_sections (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  section_name TEXT NOT NULL,
  owner TEXT DEFAULT '',
  percent_complete INTEGER NOT NULL DEFAULT 0
    CHECK (percent_complete IN (0, 25, 50, 75, 100)),
  self_score INTEGER
    CHECK (self_score IS NULL OR (self_score >= 1 AND self_score <= 10)),
  priority TEXT NOT NULL DEFAULT 'Med'
    CHECK (priority IN ('High', 'Med', 'Low')),
  help_needed TEXT DEFAULT '',
  drive_url TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- ROW LEVEL SECURITY
-- =============================================
ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposal_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

-- Allow all operations for anon (single-user tool)
DROP POLICY IF EXISTS "Allow all for anon" ON milestones;
DROP POLICY IF EXISTS "Allow all for anon" ON proposal_sections;
DROP POLICY IF EXISTS "Allow all for anon" ON tasks;

CREATE POLICY "Allow all for anon" ON milestones
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "Allow all for anon" ON proposal_sections
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "Allow all for anon" ON tasks
  FOR ALL TO anon USING (true) WITH CHECK (true);

-- =============================================
-- SEED DATA - MILESTONES
-- =============================================
INSERT INTO milestones (name, due_date, status, notes, is_hard_deadline, sort_order) VALUES
  ('Name search shortlist', '2026-03-20', 'not_started', '', false, 1),
  ('Major Decisions Worksheet submitted', '2026-03-20', 'not_started', '', false, 2),
  ('CEA started', '2026-03-20', 'not_started', '', false, 3),
  ('Book alumni reviewer', '2026-03-20', 'not_started', '', false, 4),
  ('All major decisions finalised', '2026-03-25', 'not_started', 'Must be done before Samantha meeting', false, 5),
  ('Funding asks defined: Lean/Core/Ambitious', '2026-03-25', 'not_started', 'Must be done before Samantha meeting', false, 6),
  ('Samantha check-in', '2026-03-26', 'not_started', '', true, 7),
  ('Geo Assessment complete', '2026-04-07', 'not_started', '', false, 8),
  ('Theory of Change complete', '2026-04-07', 'not_started', '', false, 9),
  ('M&E Plan complete', '2026-04-07', 'not_started', '', false, 10),
  ('Budget complete', '2026-04-07', 'not_started', '', false, 11),
  ('Alumni review done', '2026-04-07', 'not_started', '', false, 12),
  ('Proposal draft complete', '2026-04-07', 'not_started', '', false, 13),
  ('LinkedIn updated', '2026-04-09', 'not_started', '', false, 14),
  ('Proposal submitted', '2026-04-10', 'not_started', '', true, 15);

-- =============================================
-- SEED DATA - PROPOSAL SECTIONS
-- =============================================
INSERT INTO proposal_sections (section_name, owner, percent_complete, self_score, priority, help_needed, sort_order) VALUES
  ('Cover Page', '', 0, NULL, 'Med', '', 1),
  ('Exec Summary', '', 0, NULL, 'Med', '', 2),
  ('Problem', '', 0, NULL, 'Med', '', 3),
  ('Solution', '', 0, NULL, 'Med', '', 4),
  ('Evidence', '', 0, NULL, 'Med', '', 5),
  ('Theory of Change', '', 0, NULL, 'Med', '', 6),
  ('CEA', '', 0, NULL, 'Med', '', 7),
  ('Geo Assessment', '', 0, NULL, 'Med', '', 8),
  ('One Year Plan', '', 0, NULL, 'Med', '', 9),
  ('Long-term Plan & Endgame', '', 0, NULL, 'Med', '', 10),
  ('M&E', '', 0, NULL, 'Med', '', 11),
  ('Finances', '', 0, NULL, 'Med', '', 12),
  ('Team', '', 0, NULL, 'Med', '', 13);

-- =============================================
-- MIGRATIONS
-- Run these if you set up the database before
-- these columns were added to the schema above.
-- Safe to run multiple times (uses IF NOT EXISTS).
-- =============================================

-- v2: Add drive_url column to milestones
ALTER TABLE milestones ADD COLUMN IF NOT EXISTS drive_url TEXT DEFAULT '';

-- v3: Add drive_url column to proposal_sections
ALTER TABLE proposal_sections ADD COLUMN IF NOT EXISTS drive_url TEXT DEFAULT '';
