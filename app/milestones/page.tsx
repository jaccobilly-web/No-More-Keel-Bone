'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase, DEFAULT_MILESTONES } from '@/lib/supabase'
import type { Milestone, MilestoneStatus } from '@/lib/supabase'

// ─── Date helpers ────────────────────────────────────────────────────────────

function getDaysUntilDue(dueDateStr: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const [year, month, day] = dueDateStr.split('-').map(Number)
  const dueDate = new Date(year, month - 1, day)
  return Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function formatDate(dueDateStr: string): string {
  const [year, month, day] = dueDateStr.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatDateGroupHeader(dueDateStr: string): string {
  const [year, month, day] = dueDateStr.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ─── Card styling ─────────────────────────────────────────────────────────────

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
    return { card: 'border-l-4 border-purple-500 bg-purple-50' }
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

// ─── MilestoneCard ────────────────────────────────────────────────────────────

interface MilestoneCardProps {
  milestone: Milestone
  onUpdate: (id: string, updates: Partial<Milestone>) => void
  onDelete: (id: string) => void
  autoFocus?: boolean
}

function MilestoneCard({ milestone, onUpdate, onDelete, autoFocus = false }: MilestoneCardProps) {
  const { card, urgencyLabel, urgencyLabelColor } = getCardStyle(milestone)
  const days = getDaysUntilDue(milestone.due_date)

  // Editing state per field
  const [editingName, setEditingName] = useState(false)
  const [editingDate, setEditingDate] = useState(false)
  const [editingDriveUrl, setEditingDriveUrl] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Local field values
  const [localName, setLocalName] = useState(milestone.name)
  const [localDriveUrl, setLocalDriveUrl] = useState(milestone.drive_url || '')
  const [notes, setNotes] = useState(milestone.notes)

  const nameInputRef = useRef<HTMLInputElement>(null)
  const driveUrlInputRef = useRef<HTMLInputElement>(null)
  const notesTimeout = useRef<NodeJS.Timeout | null>(null)

  // Sync local state when props update (from parent optimistic updates)
  useEffect(() => { if (!editingName) setLocalName(milestone.name) }, [milestone.name, editingName])
  useEffect(() => { if (!editingDriveUrl) setLocalDriveUrl(milestone.drive_url || '') }, [milestone.drive_url, editingDriveUrl])
  useEffect(() => { setNotes(milestone.notes) }, [milestone.notes])

  // Auto-focus name for newly created milestones
  useEffect(() => {
    if (autoFocus) {
      const t = setTimeout(() => {
        setEditingName(true)
      }, 50)
      return () => clearTimeout(t)
    }
  }, [autoFocus])

  useEffect(() => {
    if (editingName && nameInputRef.current) {
      nameInputRef.current.focus()
      nameInputRef.current.select()
    }
  }, [editingName])

  useEffect(() => {
    if (editingDriveUrl && driveUrlInputRef.current) {
      driveUrlInputRef.current.focus()
    }
  }, [editingDriveUrl])

  // ── Name handlers ──
  function handleNameBlur() {
    setEditingName(false)
    const trimmed = localName.trim()
    if (!trimmed) {
      setLocalName(milestone.name) // revert if empty
      return
    }
    if (trimmed !== milestone.name) {
      onUpdate(milestone.id, { name: trimmed })
    }
  }

  function handleNameKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
    if (e.key === 'Escape') { setLocalName(milestone.name); setEditingName(false) }
  }

  // ── Date handlers ──
  function handleDateBlur(e: React.FocusEvent<HTMLInputElement>) {
    setEditingDate(false)
    const value = e.target.value
    if (value && value !== milestone.due_date) {
      onUpdate(milestone.id, { due_date: value })
    }
  }

  // ── Drive URL handlers ──
  function handleDriveUrlBlur() {
    setEditingDriveUrl(false)
    const trimmed = localDriveUrl.trim()
    if (trimmed !== (milestone.drive_url || '')) {
      onUpdate(milestone.id, { drive_url: trimmed })
    }
  }

  function handleDriveUrlKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
    if (e.key === 'Escape') { setLocalDriveUrl(milestone.drive_url || ''); setEditingDriveUrl(false) }
  }

  // ── Notes handlers ──
  function handleNotesChange(value: string) {
    setNotes(value)
    if (notesTimeout.current) clearTimeout(notesTimeout.current)
    notesTimeout.current = setTimeout(() => onUpdate(milestone.id, { notes: value }), 600)
  }

  function handleNotesBlur() {
    if (notesTimeout.current) clearTimeout(notesTimeout.current)
    onUpdate(milestone.id, { notes })
  }

  return (
    <div className={`rounded-lg shadow-sm transition-all duration-200 ${card}`}>
      <div className="p-4">

        {/* ── Row 1: Urgency badges + delete ── */}
        <div className="flex items-center justify-between gap-2 mb-2 min-h-5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {urgencyLabel && (
              <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${urgencyLabelColor}`}>
                {urgencyLabel}
              </span>
            )}
            {milestone.is_hard_deadline && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-purple-600 text-white uppercase tracking-wide">
                <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                Hard Deadline
              </span>
            )}
          </div>

          {/* Delete button / inline confirmation */}
          <div className="shrink-0">
            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500">Delete?</span>
                <button
                  onClick={() => onDelete(milestone.id)}
                  className="text-xs font-semibold text-white bg-red-500 hover:bg-red-600 px-2 py-0.5 rounded transition-colors"
                >
                  Yes
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-gray-500 hover:text-gray-700 px-2 py-0.5 rounded hover:bg-gray-100 transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                className="p-1 text-gray-300 hover:text-red-400 rounded transition-colors"
                title="Delete milestone"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* ── Row 2: Name + Status ── */}
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            {editingName ? (
              <input
                ref={nameInputRef}
                type="text"
                value={localName}
                onChange={(e) => setLocalName(e.target.value)}
                onBlur={handleNameBlur}
                onKeyDown={handleNameKeyDown}
                className="w-full font-semibold text-gray-900 bg-white border border-indigo-400 rounded-md px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
              />
            ) : (
              <h3
                onClick={() => setEditingName(true)}
                title="Click to edit name"
                className={`font-semibold leading-snug cursor-text select-none group/name flex items-center gap-1.5 ${
                  milestone.status === 'done' ? 'line-through text-gray-400' : 'text-gray-900 hover:text-indigo-700'
                } transition-colors`}
              >
                <span>{localName}</span>
                <svg className="w-3 h-3 text-gray-300 opacity-0 group-hover/name:opacity-100 shrink-0 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </h3>
            )}
          </div>

          {/* Status dropdown */}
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

        {/* ── Row 3: Date · Drive link · Hard deadline toggle ── */}
        <div className="flex items-center gap-3 mt-2 flex-wrap">

          {/* Date */}
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {editingDate ? (
              <input
                type="date"
                defaultValue={milestone.due_date}
                onBlur={handleDateBlur}
                autoFocus
                className="text-xs border border-indigo-400 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
              />
            ) : (
              <button
                onClick={() => setEditingDate(true)}
                title="Click to change date"
                className="hover:text-indigo-600 transition-colors group/date flex items-center gap-1"
              >
                <span className="hover:underline">{formatDate(milestone.due_date)}</span>
                {milestone.status !== 'done' && days >= 0 && (
                  <span className="text-gray-400">· {days}d</span>
                )}
                <svg className="w-2.5 h-2.5 text-gray-300 opacity-0 group-hover/date:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
            )}
          </div>

          {/* Divider */}
          <span className="text-gray-200 select-none">|</span>

          {/* Drive URL */}
          {editingDriveUrl ? (
            <input
              ref={driveUrlInputRef}
              type="url"
              value={localDriveUrl}
              onChange={(e) => setLocalDriveUrl(e.target.value)}
              onBlur={handleDriveUrlBlur}
              onKeyDown={handleDriveUrlKeyDown}
              placeholder="Paste Google Drive URL..."
              className="text-xs border border-indigo-400 rounded px-2 py-0.5 w-52 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white text-gray-700 placeholder-gray-300"
            />
          ) : milestone.drive_url ? (
            <div className="flex items-center gap-1">
              <a
                href={milestone.drive_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors"
                title={milestone.drive_url}
              >
                {/* Google Drive icon (simplified) */}
                <svg className="w-3.5 h-3.5" viewBox="0 0 87.3 78" fill="none">
                  <path d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L27.5 53H0c0 1.55.4 3.1 1.2 4.5z" fill="#0066DA"/>
                  <path d="M43.65 25L29.9 0c-1.35.8-2.5 1.9-3.3 3.3L1.2 48.5c-.8 1.4-1.2 2.95-1.2 4.5h27.5z" fill="#00AC47"/>
                  <path d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75L86.1 57c.8-1.4 1.2-2.95 1.2-4.5H59.8L73.55 76.8z" fill="#EA4335"/>
                  <path d="M43.65 25L57.4 0H29.9z" fill="#00832D"/>
                  <path d="M59.8 53H87.3L73.55 76.8 59.8 53z" fill="#2684FC"/>
                  <path d="M27.5 53L13.75 76.8l13.75-23.8H59.8L46.05 29.5 43.65 25 27.5 53z" fill="#FFBA00"/>
                </svg>
                Drive
              </a>
              <button
                onClick={() => setEditingDriveUrl(true)}
                className="p-0.5 text-gray-300 hover:text-gray-500 rounded transition-colors"
                title="Edit Drive link"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingDriveUrl(true)}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-blue-500 transition-colors"
              title="Add Google Drive link"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              Add Drive link
            </button>
          )}

          {/* Divider */}
          <span className="text-gray-200 select-none">|</span>

          {/* Hard deadline toggle */}
          <button
            onClick={() => onUpdate(milestone.id, { is_hard_deadline: !milestone.is_hard_deadline })}
            title={milestone.is_hard_deadline ? 'Remove hard deadline flag' : 'Mark as hard deadline'}
            className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border transition-all ${
              milestone.is_hard_deadline
                ? 'bg-purple-600 border-purple-600 text-white'
                : 'border-gray-200 text-gray-400 hover:border-purple-300 hover:text-purple-500'
            }`}
          >
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            Hard deadline
          </button>
        </div>

        {/* ── Row 4: Notes ── */}
        <div className="mt-2.5">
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

// ─── Grouping ─────────────────────────────────────────────────────────────────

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

// ─── Stats bar ────────────────────────────────────────────────────────────────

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
        <div className="w-2 h-2 rounded-full bg-green-500" />
        <span className="text-sm text-gray-600">
          <span className="font-semibold text-gray-900">{done}</span>/{total} done
        </span>
      </div>
      {inProgress > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-blue-500" />
          <span className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{inProgress}</span> in progress
          </span>
        </div>
      )}
      {overdue > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-red-500" />
          <span className="text-sm font-medium text-red-600">{overdue} overdue</span>
        </div>
      )}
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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MilestonesPage() {
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saveIndicator, setSaveIndicator] = useState<string | null>(null)
  const [newMilestoneId, setNewMilestoneId] = useState<string | null>(null)
  const [addingMilestone, setAddingMilestone] = useState(false)

  const saveIndicatorTimeout = useRef<NodeJS.Timeout | null>(null)

  const showSaved = useCallback(() => {
    setSaveIndicator('Saved')
    if (saveIndicatorTimeout.current) clearTimeout(saveIndicatorTimeout.current)
    saveIndicatorTimeout.current = setTimeout(() => setSaveIndicator(null), 2000)
  }, [])

  useEffect(() => { loadMilestones() }, [])

  // Clear autoFocus after the new card has mounted
  useEffect(() => {
    if (newMilestoneId) {
      const t = setTimeout(() => setNewMilestoneId(null), 500)
      return () => clearTimeout(t)
    }
  }, [newMilestoneId])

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
      setError(err instanceof Error ? err.message : 'Failed to load milestones')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdate = useCallback(async (id: string, updates: Partial<Milestone>) => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)))
    const { error: updateError } = await supabase.from('milestones').update(updates).eq('id', id)
    if (updateError) console.error('Error updating milestone:', updateError)
    else showSaved()
  }, [showSaved])

  const handleDelete = useCallback(async (id: string) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id))
    const { error: deleteError } = await supabase.from('milestones').delete().eq('id', id)
    if (deleteError) console.error('Error deleting milestone:', deleteError)
    else showSaved()
  }, [showSaved])

  async function handleAddMilestone() {
    setAddingMilestone(true)
    try {
      const maxOrder = milestones.reduce((max, m) => Math.max(max, m.sort_order), 0)
      const newMilestone = {
        name: 'New milestone',
        due_date: todayISO(),
        status: 'not_started' as MilestoneStatus,
        notes: '',
        is_hard_deadline: false,
        drive_url: '',
        sort_order: maxOrder + 1,
      }
      const { data, error: insertError } = await supabase
        .from('milestones')
        .insert(newMilestone)
        .select()
        .single()

      if (insertError) throw insertError
      setMilestones((prev) => [...prev, data])
      setNewMilestoneId(data.id)
    } catch (err) {
      console.error('Error adding milestone:', err)
    } finally {
      setAddingMilestone(false)
    }
  }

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
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 max-w-lg">
          <h3 className="font-semibold text-red-800 mb-1">Database Error</h3>
          <p className="text-red-700 text-sm">{error}</p>
          <p className="text-red-600 text-xs mt-2">
            Make sure you have run the SQL schema in Supabase and that RLS policies allow anon access.
          </p>
          <button onClick={loadMilestones} className="mt-3 px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700">
            Retry
          </button>
        </div>
      </div>
    )
  }

  const grouped = groupByDate(milestones)

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      {/* ── Header ── */}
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
        <div className="mt-4 bg-white rounded-lg border border-gray-200 px-4 py-3 shadow-sm">
          <StatsBar milestones={milestones} />
        </div>
      </div>

      {/* ── Legend ── */}
      <div className="flex items-center gap-4 mb-6 flex-wrap">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Legend:</p>
        {[
          { color: 'bg-red-500', label: 'Overdue' },
          { color: 'bg-amber-500', label: 'Due within 3 days' },
          { color: 'bg-purple-500', label: 'Hard deadline' },
          { color: 'bg-blue-500', label: 'In progress' },
          { color: 'bg-green-400', label: 'Done' },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <div className={`w-3 h-3 rounded-sm ${color}`} />
            <span className="text-xs text-gray-500">{label}</span>
          </div>
        ))}
      </div>

      {/* ── Grouped milestone cards ── */}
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
                    allDone ? 'text-gray-400' : days < 0 ? 'text-red-600' : days <= 3 ? 'text-amber-700' : 'text-gray-700'
                  }`}>
                    {formatDateGroupHeader(date)}
                  </h2>
                  {!allDone && days < 0 && (
                    <span className="text-xs font-semibold text-red-600 bg-red-100 px-1.5 py-0.5 rounded">PAST DUE</span>
                  )}
                  {!allDone && days === 0 && (
                    <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">TODAY</span>
                  )}
                  {allDone && (
                    <span className="text-xs font-medium text-green-600 bg-green-100 px-1.5 py-0.5 rounded">All done</span>
                  )}
                </div>
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-xs text-gray-400 shrink-0">
                  {items.filter((m) => m.status === 'done').length}/{items.length} done
                </span>
              </div>

              {/* Cards */}
              <div className="space-y-2.5">
                {items.map((milestone) => (
                  <MilestoneCard
                    key={milestone.id}
                    milestone={milestone}
                    onUpdate={handleUpdate}
                    onDelete={handleDelete}
                    autoFocus={milestone.id === newMilestoneId}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Add milestone button ── */}
      <div className="mt-8 pt-6 border-t border-gray-200">
        <button
          onClick={handleAddMilestone}
          disabled={addingMilestone}
          className="flex items-center gap-2 w-full justify-center px-4 py-3 rounded-lg border-2 border-dashed border-gray-200 text-gray-400 text-sm font-medium hover:border-indigo-300 hover:text-indigo-500 hover:bg-indigo-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {addingMilestone ? (
            <>
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Adding...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add milestone
            </>
          )}
        </button>
      </div>
    </div>
  )
}
