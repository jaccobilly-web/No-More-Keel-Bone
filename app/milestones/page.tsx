'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase, DEFAULT_MILESTONES } from '@/lib/supabase'
import type { Milestone, MilestoneStatus } from '@/lib/supabase'

function getDaysUntilDue(dueDateStr: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const [year, month, day] = dueDateStr.split('-').map(Number)
  const dueDate = new Date(year, month - 1, day)
  return Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function formatDate(dueDateStr: string): string {
  const [year, month, day] = dueDateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatDateGroupHeader(dueDateStr: string): string {
  const [year, month, day] = dueDateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

interface CardStyle {
  card: string
  urgencyLabel?: string
  urgencyLabelColor?: string
}

function getCardStyle(milestone: Milestone): CardStyle {
  if (milestone.status === 'done') {
    return { card: 'border-l-4 border-green-400 bg-white opacity-60' }
  }

  const days = getDaysUntilDue(milestone.due_date)

  if (days < 0) {
    return {
      card: 'border-l-4 border-red-500 bg-red-50',
      urgencyLabel: `${Math.abs(days)} day${Math.abs(days) !== 1 ? 's' : ''} overdue`,
      urgencyLabelColor: 'text-red-700 bg-red-100',
    }
  }
  if (days <= 3) {
    return {
      card: 'border-l-4 border-amber-500 bg-amber-50',
      urgencyLabel: days === 0 ? 'Due today' : `${days} day${days !== 1 ? 's' : ''} left`,
      urgencyLabelColor: 'text-amber-800 bg-amber-100',
    }
  }
  if (milestone.is_hard_deadline) {
    return {
      card: 'border-l-4 border-purple-500 bg-purple-50',
    }
  }
  if (milestone.status === 'in_progress') {
    return { card: 'border-l-4 border-blue-500 bg-blue-50' }
  }
  return { card: 'border-l-4 border-gray-200 bg-white' }
}

const STATUS_OPTIONS: { value: MilestoneStatus; label: string }[] = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
]

function StatusBadge({ status }: { status: MilestoneStatus }) {
  const styles: Record<MilestoneStatus, string> = {
    not_started: 'bg-gray-100 text-gray-600',
    in_progress: 'bg-blue-100 text-blue-700',
    done: 'bg-green-100 text-green-700',
  }
  const labels: Record<MilestoneStatus, string> = {
    not_started: 'Not Started',
    in_progress: 'In Progress',
    done: 'Done',
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  )
}

interface MilestoneCardProps {
  milestone: Milestone
  onUpdate: (id: string, updates: Partial<Milestone>) => void
}

function MilestoneCard({ milestone, onUpdate }: MilestoneCardProps) {
  const { card, urgencyLabel, urgencyLabelColor } = getCardStyle(milestone)
  const [notes, setNotes] = useState(milestone.notes)
  const notesTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const days = getDaysUntilDue(milestone.due_date)

  const handleNotesChange = (value: string) => {
    setNotes(value)
    if (notesTimeoutRef.current) clearTimeout(notesTimeoutRef.current)
    notesTimeoutRef.current = setTimeout(() => {
      onUpdate(milestone.id, { notes: value })
    }, 600)
  }

  const handleNotesBlur = () => {
    if (notesTimeoutRef.current) clearTimeout(notesTimeoutRef.current)
    onUpdate(milestone.id, { notes })
  }

  return (
    <div className={`rounded-lg shadow-sm transition-all duration-200 ${card}`}>
      <div className="p-4">
        {/* Top row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {milestone.is_hard_deadline && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-purple-600 text-white uppercase tracking-wide shrink-0">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  Hard Deadline
                </span>
              )}
              {urgencyLabel && (
                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold shrink-0 ${urgencyLabelColor}`}>
                  {urgencyLabel}
                </span>
              )}
            </div>
            <h3 className={`mt-1 font-semibold text-gray-900 leading-snug ${milestone.status === 'done' ? 'line-through text-gray-400' : ''}`}>
              {milestone.name}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              {formatDate(milestone.due_date)}
              {milestone.status !== 'done' && days >= 0 && (
                <span className="text-gray-400">· {days} day{days !== 1 ? 's' : ''} away</span>
              )}
            </p>
          </div>

          {/* Status select */}
          <select
            value={milestone.status}
            onChange={(e) => onUpdate(milestone.id, { status: e.target.value as MilestoneStatus })}
            className="shrink-0 text-xs font-medium rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-gray-700 shadow-sm hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent cursor-pointer"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        {/* Notes */}
        <div className="mt-3">
          <textarea
            value={notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            onBlur={handleNotesBlur}
            placeholder="Add notes..."
            rows={2}
            className="w-full text-sm text-gray-600 bg-transparent border border-transparent hover:border-gray-200 focus:border-gray-300 focus:bg-white rounded-md px-2 py-1.5 resize-none placeholder-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-300 transition-all"
          />
        </div>
      </div>
    </div>
  )
}

function groupByDate(milestones: Milestone[]): Map<string, Milestone[]> {
  const sorted = [...milestones].sort((a, b) => {
    if (a.due_date !== b.due_date) return a.due_date.localeCompare(b.due_date)
    return a.sort_order - b.sort_order
  })

  const grouped = new Map<string, Milestone[]>()
  for (const m of sorted) {
    if (!grouped.has(m.due_date)) grouped.set(m.due_date, [])
    grouped.get(m.due_date)!.push(m)
  }
  return grouped
}

function StatsBar({ milestones }: { milestones: Milestone[] }) {
  const done = milestones.filter((m) => m.status === 'done').length
  const overdue = milestones.filter(
    (m) => m.status !== 'done' && getDaysUntilDue(m.due_date) < 0
  ).length
  const inProgress = milestones.filter((m) => m.status === 'in_progress').length
  const total = milestones.length

  return (
    <div className="flex items-center gap-4 flex-wrap">
      <div className="flex items-center gap-1.5">
        <div className="w-2 h-2 rounded-full bg-green-500"></div>
        <span className="text-sm text-gray-600">
          <span className="font-semibold text-gray-900">{done}</span>/{total} done
        </span>
      </div>
      {inProgress > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-blue-500"></div>
          <span className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{inProgress}</span> in progress
          </span>
        </div>
      )}
      {overdue > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-red-500"></div>
          <span className="text-sm font-medium text-red-600">
            {overdue} overdue
          </span>
        </div>
      )}
      {/* Progress bar */}
      <div className="flex-1 min-w-32">
        <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 rounded-full transition-all duration-500"
            style={{ width: total > 0 ? `${(done / total) * 100}%` : '0%' }}
          />
        </div>
      </div>
    </div>
  )
}

export default function MilestonesPage() {
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saveIndicator, setSaveIndicator] = useState<string | null>(null)
  const saveIndicatorTimeout = useRef<NodeJS.Timeout | null>(null)

  const showSaved = useCallback(() => {
    setSaveIndicator('Saved')
    if (saveIndicatorTimeout.current) clearTimeout(saveIndicatorTimeout.current)
    saveIndicatorTimeout.current = setTimeout(() => setSaveIndicator(null), 2000)
  }, [])

  useEffect(() => {
    loadMilestones()
  }, [])

  async function loadMilestones() {
    setLoading(true)
    setError(null)
    try {
      const { data, error: fetchError } = await supabase
        .from('milestones')
        .select('*')
        .order('sort_order', { ascending: true })

      if (fetchError) throw fetchError

      if (!data || data.length === 0) {
        // Seed default milestones
        const { data: inserted, error: insertError } = await supabase
          .from('milestones')
          .insert(DEFAULT_MILESTONES)
          .select()

        if (insertError) throw insertError
        setMilestones(inserted || [])
      } else {
        setMilestones(data)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load milestones'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleUpdate = useCallback(async (id: string, updates: Partial<Milestone>) => {
    // Optimistic update
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...updates } : m))
    )

    const { error: updateError } = await supabase
      .from('milestones')
      .update(updates)
      .eq('id', id)

    if (updateError) {
      console.error('Error updating milestone:', updateError)
    } else {
      showSaved()
    }
  }, [showSaved])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex items-center gap-3 text-gray-500">
          <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span>Loading milestones...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="font-semibold text-red-800 mb-1">Database Error</h3>
          <p className="text-red-700 text-sm">{error}</p>
          <p className="text-red-600 text-xs mt-2">
            Make sure you have run the SQL schema in Supabase and that RLS policies allow anon access.
          </p>
          <button
            onClick={loadMilestones}
            className="mt-3 px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  const grouped = groupByDate(milestones)

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-2xl font-bold text-gray-900">Milestones</h1>
          {saveIndicator && (
            <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
              {saveIndicator}
            </span>
          )}
        </div>
        <p className="text-gray-500 text-sm">Track progress toward your proposal submission</p>

        {/* Stats bar */}
        <div className="mt-4 bg-white rounded-lg border border-gray-200 px-4 py-3 shadow-sm">
          <StatsBar milestones={milestones} />
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mb-6 flex-wrap">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Legend:</p>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-red-500"></div>
          <span className="text-xs text-gray-500">Overdue</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-amber-500"></div>
          <span className="text-xs text-gray-500">Due within 3 days</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-purple-500"></div>
          <span className="text-xs text-gray-500">Hard deadline</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-blue-500"></div>
          <span className="text-xs text-gray-500">In progress</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-green-400"></div>
          <span className="text-xs text-gray-500">Done</span>
        </div>
      </div>

      {/* Grouped milestones */}
      <div className="space-y-8">
        {Array.from(grouped.entries()).map(([date, items]) => {
          const days = getDaysUntilDue(date)
          const allDone = items.every((m) => m.status === 'done')

          return (
            <div key={date}>
              {/* Date group header */}
              <div className="flex items-center gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <h2 className={`text-sm font-bold uppercase tracking-wider ${
                    allDone
                      ? 'text-gray-400'
                      : days < 0
                      ? 'text-red-600'
                      : days <= 3
                      ? 'text-amber-700'
                      : 'text-gray-700'
                  }`}>
                    {formatDateGroupHeader(date)}
                  </h2>
                  {!allDone && days < 0 && (
                    <span className="text-xs font-semibold text-red-600 bg-red-100 px-1.5 py-0.5 rounded">
                      PAST DUE
                    </span>
                  )}
                  {!allDone && days === 0 && (
                    <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                      TODAY
                    </span>
                  )}
                  {allDone && (
                    <span className="text-xs font-medium text-green-600 bg-green-100 px-1.5 py-0.5 rounded">
                      All done
                    </span>
                  )}
                </div>
                <div className="flex-1 h-px bg-gray-200"></div>
                <span className="text-xs text-gray-400 shrink-0">
                  {items.filter((m) => m.status === 'done').length}/{items.length} done
                </span>
              </div>

              {/* Milestone cards */}
              <div className="space-y-2.5">
                {items.map((milestone) => (
                  <MilestoneCard
                    key={milestone.id}
                    milestone={milestone}
                    onUpdate={handleUpdate}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
