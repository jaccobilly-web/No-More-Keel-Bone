import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type MilestoneStatus = 'not_started' | 'in_progress' | 'done'
export type Priority = 'High' | 'Med' | 'Low'
export type PercentComplete = 0 | 25 | 50 | 75 | 100

export interface Milestone {
  id: string
  name: string
  due_date: string
  status: MilestoneStatus
  notes: string
  is_hard_deadline: boolean
  drive_url: string
  sort_order: number
}

export interface ProposalSection {
  id: string
  section_name: string
  owner: string
  percent_complete: PercentComplete
  self_score: number | null
  priority: Priority
  help_needed: string
  drive_url: string
  sort_order: number
}

export type TaskStatus = 'not started' | 'in progress' | 'done' | 'blocked'

export interface Task {
  id: string
  title: string
  owner: string
  status: TaskStatus
  progress: number
  due_date: string | null
  notes: string
  drive_url: string
  created_at?: string
}

export const DEFAULT_MILESTONES: Omit<Milestone, 'id'>[] = [
  { name: 'Name search shortlist', due_date: '2026-03-20', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 1 },
  { name: 'Major Decisions Worksheet submitted', due_date: '2026-03-20', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 2 },
  { name: 'CEA started', due_date: '2026-03-20', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 3 },
  { name: 'Book alumni reviewer', due_date: '2026-03-20', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 4 },
  { name: 'All major decisions finalised', due_date: '2026-03-25', status: 'not_started', notes: 'Must be done before Samantha meeting', is_hard_deadline: false, drive_url: '', sort_order: 5 },
  { name: 'Funding asks defined: Lean/Core/Ambitious', due_date: '2026-03-25', status: 'not_started', notes: 'Must be done before Samantha meeting', is_hard_deadline: false, drive_url: '', sort_order: 6 },
  { name: 'Samantha check-in', due_date: '2026-03-26', status: 'not_started', notes: '', is_hard_deadline: true, drive_url: '', sort_order: 7 },
  { name: 'Geo Assessment complete', due_date: '2026-04-07', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 8 },
  { name: 'Theory of Change complete', due_date: '2026-04-07', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 9 },
  { name: 'M&E Plan complete', due_date: '2026-04-07', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 10 },
  { name: 'Budget complete', due_date: '2026-04-07', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 11 },
  { name: 'Alumni review done', due_date: '2026-04-07', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 12 },
  { name: 'Proposal draft complete', due_date: '2026-04-07', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 13 },
  { name: 'LinkedIn updated', due_date: '2026-04-09', status: 'not_started', notes: '', is_hard_deadline: false, drive_url: '', sort_order: 14 },
  { name: 'Proposal submitted', due_date: '2026-04-10', status: 'not_started', notes: '', is_hard_deadline: true, drive_url: '', sort_order: 15 },
]

export const DEFAULT_PROPOSAL_SECTIONS: Omit<ProposalSection, 'id'>[] = [
  { section_name: 'Cover Page', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 1 },
  { section_name: 'Exec Summary', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 2 },
  { section_name: 'Problem', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 3 },
  { section_name: 'Solution', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 4 },
  { section_name: 'Evidence', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 5 },
  { section_name: 'Theory of Change', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 6 },
  { section_name: 'CEA', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 7 },
  { section_name: 'Geo Assessment', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 8 },
  { section_name: 'One Year Plan', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 9 },
  { section_name: 'Long-term Plan & Endgame', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 10 },
  { section_name: 'M&E', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 11 },
  { section_name: 'Finances', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 12 },
  { section_name: 'Team', owner: '', percent_complete: 0, self_score: null, priority: 'Med', help_needed: '', drive_url: '', sort_order: 13 },
]
