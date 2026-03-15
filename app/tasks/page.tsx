'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import type { Task, TaskStatus } from '@/lib/supabase'

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

function progressBarColor(pct: number): string {
  if (pct === 0) return 'bg-gray-200'
  if (pct < 50) return 'bg-amber-400'
  if (pct < 75) return 'bg-blue-400'
  return 'bg-green-500'
}

// ─── Card styling ─────────────────────────────────────────────────────────────

interface CardStyle {
  card: string
  urgencyLabel?: string
  urgencyLabelColor?: string
}

function getCardStyle(task: Task): CardStyle {
  if (task.status === 'done') {
    return { card: 'border-l-4 border-green-400 bg-white opacity-60' }
  }

  if (task.due_date) {
    const days = getDaysUntilDue(task.due_date)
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
  }

  if (task.status === 'blocked') {
    return { card: 'border-l-4 border-orange-500 bg-orange-50' }
  }
  if (task.status === 'in progress') {
    return { card: 'border-l-4 border-blue-500 bg-blue-50' }
  }
  return { card: 'border-l-4 border-gray-200 bg-white' }
}

// ─── Sort ─────────────────────────────────────────────────────────────────────

function sortTasks(tasks: Task[]): Task[] {
  const statusPriority: Record<TaskStatus, number> = {
    'blocked': 0,
    'in progress': 1,
    'not started': 2,
    'done': 3,
  }
  return [...tasks].sort((a, b) => {
    const aDone = a.status === 'done'
    const bDone = b.status === 'done'
    if (aDone !== bDone) return aDone ? 1 : -1
    // Both have due dates: sort by soonest first
    if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date)
    if (a.due_date && !b.due_date) return -1
    if (!a.due_date && b.due_date) return 1
    // Neither has a due date: sort by status priority
    return statusPriority[a.status] - statusPriority[b.status]
  })
}

// ─── Status styling ───────────────────────────────────────────────────────────

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'not started', label: 'Not Started' },
  { value: 'in progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
  { value: 'blocked', label: 'Blocked' },
]

function statusSelectStyle(status: TaskStatus): string {
  switch (status) {
    case 'not started': return 'text-gray-600 border-gray-200 bg-white'
    case 'in progress': return 'text-blue-700 border-blue-200 bg-blue-50'
    case 'done':        return 'text-green-700 border-green-200 bg-green-50'
    case 'blocked':     return 'text-orange-700 border-orange-200 bg-orange-50'
  }
}

// ─── TaskCard ─────────────────────────────────────────────────────────────────

interface TaskCardProps {
  task: Task
  onUpdate: (id: string, updates: Partial<Task>) => void
  onDelete: (id: string) => void
  autoFocus?: boolean
}

function TaskCard({ task, onUpdate, onDelete, autoFocus = false }: TaskCardProps) {
  const { card, urgencyLabel, urgencyLabelColor } = getCardStyle(task)
  const days = task.due_date ? getDaysUntilDue(task.due_date) : null

  const [editingTitle, setEditingTitle]       = useState(false)
  const [editingDate, setEditingDate]         = useState(false)
  const [editingDriveUrl, setEditingDriveUrl] = useState(false)
  const [confirmDelete, setConfirmDelete]     = useState(false)

  const [localTitle, setLocalTitle]     = useState(task.title)
  const [localDriveUrl, setLocalDriveUrl] = useState(task.drive_url || '')
  const [notes, setNotes]               = useState(task.notes)

  const titleInputRef    = useRef<HTMLInputElement>(null)
  const driveUrlInputRef = useRef<HTMLInputElement>(null)
  const notesTimeout     = useRef<NodeJS.Timeout | null>(null)

  // Sync from parent on external updates
  useEffect(() => { if (!editingTitle)    setLocalTitle(task.title) },       [task.title, editingTitle])
  useEffect(() => { if (!editingDriveUrl) setLocalDriveUrl(task.drive_url || '') }, [task.drive_url, editingDriveUrl])
  useEffect(() => { setNotes(task.notes) }, [task.notes])

  // Auto-focus title for newly added tasks
  useEffect(() => {
    if (autoFocus) {
      const t = setTimeout(() => setEditingTitle(true), 50)
      return () => clearTimeout(t)
    }
  }, [autoFocus])

  useEffect(() => {
    if (editingTitle && titleInputRef.current) {
      titleInputRef.current.focus()
      titleInputRef.current.select()
    }
  }, [editingTitle])

  useEffect(() => {
    if (editingDriveUrl && driveUrlInputRef.current) driveUrlInputRef.current.focus()
  }, [editingDriveUrl])

  // ── Title ──
  function handleTitleBlur() {
    setEditingTitle(false)
    const trimmed = localTitle.trim()
    if (!trimmed) { setLocalTitle(task.title); return }
    if (trimmed !== task.title) onUpdate(task.id, { title: trimmed })
  }
  function handleTitleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter')  { e.preventDefault(); e.currentTarget.blur() }
    if (e.key === 'Escape') { setLocalTitle(task.title); setEditingTitle(false) }
  }

  // ── Date ──
  function handleDateBlur(e: React.FocusEvent<HTMLInputElement>) {
    setEditingDate(false)
    const value = e.target.value
    if (!value && task.due_date) {
      onUpdate(task.id, { due_date: null })
    } else if (value && value !== task.due_date) {
      onUpdate(task.id, { due_date: value })
    }
  }

  // ── Drive URL ──
  function handleDriveUrlBlur() {
    setEditingDriveUrl(false)
    const trimmed = localDriveUrl.trim()
    if (trimmed !== (task.drive_url || '')) onUpdate(task.id, { drive_url: trimmed })
  }
  function handleDriveUrlKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter')  { e.preventDefault(); e.currentTarget.blur() }
    if (e.key === 'Escape') { setLocalDriveUrl(task.drive_url || ''); setEditingDriveUrl(false) }
  }

  // ── Notes ──
  function handleNotesChange(value: string) {
    setNotes(value)
    if (notesTimeout.current) clearTimeout(notesTimeout.current)
    notesTimeout.current = setTimeout(() => onUpdate(task.id, { notes: value }), 600)
  }
  function handleNotesBlur() {
    if (notesTimeout.current) clearTimeout(notesTimeout.current)
    onUpdate(task.id, { notes })
  }

  return (
    <div className={`rounded-lg shadow-sm transition-all duration-200 ${card}`}>
      <div className="p-4">

        {/* ── Row 1: Badges + Delete ── */}
        <div className="flex items-center justify-between gap-2 mb-2 min-h-5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {urgencyLabel && (
              <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${urgencyLabelColor}`}>
                {urgencyLabel}
              </span>
            )}
            {task.status === 'blocked' && !urgencyLabel && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-orange-500 text-white">
                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
                Blocked
              </span>
            )}
          </div>

          {/* Delete */}
          <div className="shrink-0">
            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500">Delete?</span>
                <button
                  onClick={() => onDelete(task.id)}
                  className="text-xs font-semibold text-white bg-red-500 hover:bg-red-600 px-2 py-0.5 rounded transition-colors"
                >Yes</button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-gray-500 hover:text-gray-700 px-2 py-0.5 rounded hover:bg-gray-100 transition-colors"
                >Cancel</button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                className="p-1 text-gray-300 hover:text-red-400 rounded transition-colors"
                title="Delete task"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* ── Row 2: Title + Status ── */}
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            {editingTitle ? (
              <input
                ref={titleInputRef}
                type="text"
                value={localTitle}
                onChange={(e) => setLocalTitle(e.target.value)}
                onBlur={handleTitleBlur}
                onKeyDown={handleTitleKeyDown}
                className="w-full font-semibold text-gray-900 bg-white border border-indigo-400 rounded-md px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
              />
            ) : (
              <h3
                onClick={() => setEditingTitle(true)}
                title="Click to edit"
                className={`font-semibold leading-snug cursor-text select-none group/title flex items-center gap-1.5 ${
                  task.status === 'done' ? 'line-through text-gray-400' : 'text-gray-900 hover:text-indigo-700'
                } transition-colors`}
              >
                <span>{localTitle}</span>
                <svg className="w-3 h-3 text-gray-300 opacity-0 group-hover/title:opacity-100 shrink-0 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </h3>
            )}
          </div>

          {/* Status */}
          <select
            value={task.status}
            onChange={(e) => onUpdate(task.id, { status: e.target.value as TaskStatus })}
            className={`shrink-0 text-xs font-medium rounded-lg border px-2 py-1.5 shadow-sm hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent cursor-pointer ${statusSelectStyle(task.status)}`}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        {/* ── Row 3: Owner | Date | Drive URL ── */}
        <div className="flex items-center gap-3 mt-2 flex-wrap">

          {/* Owner */}
          <div className="flex items-center gap-1">
            <svg className="w-3 h-3 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <select
              value={task.owner}
              onChange={(e) => onUpdate(task.id, { owner: e.target.value })}
              className="text-xs text-gray-600 bg-transparent border border-transparent hover:border-gray-200 focus:border-indigo-300 focus:bg-white rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-300 transition-all cursor-pointer"
            >
              <option value="">Unassigned</option>
              <option value="Paul">Paul</option>
              <option value="Jacco">Jacco</option>
            </select>
          </div>

          <span className="text-gray-200 select-none">|</span>

          {/* Due date */}
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {editingDate ? (
              <input
                type="date"
                defaultValue={task.due_date || ''}
                onBlur={handleDateBlur}
                autoFocus
                className="text-xs border border-indigo-400 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
              />
            ) : task.due_date ? (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setEditingDate(true)}
                  title="Click to change date"
                  className="hover:text-indigo-600 transition-colors flex items-center gap-1 group/date"
                >
                  <span className="hover:underline">{formatDate(task.due_date)}</span>
                  {task.status !== 'done' && days !== null && days >= 0 && (
                    <span className="text-gray-400">· {days}d</span>
                  )}
                  <svg className="w-2.5 h-2.5 text-gray-300 opacity-0 group-hover/date:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
                <button
                  onClick={() => onUpdate(task.id, { due_date: null })}
                  className="text-gray-300 hover:text-red-400 leading-none text-base transition-colors"
                  title="Remove due date"
                >×</button>
              </div>
            ) : (
              <button
                onClick={() => setEditingDate(true)}
                className="text-gray-400 hover:text-indigo-500 transition-colors"
              >+ Add due date</button>
            )}
          </div>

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
          ) : task.drive_url ? (
            <div className="flex items-center gap-1">
              <a
                href={task.drive_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors"
                title={task.drive_url}
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 87.3 78" fill="none">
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
              Add link
            </button>
          )}
        </div>

        {/* ── Row 4: Progress ── */}
        <div className="flex items-center gap-2 mt-2.5">
          <span className="text-xs text-gray-400 shrink-0">Progress</span>
          <select
            value={task.progress}
            onChange={(e) => onUpdate(task.id, { progress: parseInt(e.target.value) })}
            className="text-xs text-gray-600 bg-transparent border border-transparent hover:border-gray-200 focus:border-indigo-300 focus:bg-white rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-300 transition-all cursor-pointer shrink-0"
          >
            <option value={0}>0%</option>
            <option value={25}>25%</option>
            <option value={50}>50%</option>
            <option value={75}>75%</option>
            <option value={100}>100%</option>
          </select>
          <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${progressBarColor(task.progress)}`}
              style={{ width: `${task.progress}%` }}
            />
          </div>
        </div>

        {/* ── Row 5: Notes ── */}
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

// ─── Stats bar ────────────────────────────────────────────────────────────────

function StatsBar({ tasks }: { tasks: Task[] }) {
  const done       = tasks.filter((t) => t.status === 'done').length
  const inProgress = tasks.filter((t) => t.status === 'in progress').length
  const blocked    = tasks.filter((t) => t.status === 'blocked').length
  const overdue    = tasks.filter(
    (t) => t.status !== 'done' && t.due_date && getDaysUntilDue(t.due_date) < 0
  ).length
  const total = tasks.length

  return (
    <div className="flex items-center gap-4 flex-wrap">
      <div className="flex items-center gap-1.5">
        <div className="w-2 h-2 rounded-full bg-gray-400" />
        <span className="text-sm text-gray-600">
          <span className="font-semibold text-gray-900">{total - done}</span> active
        </span>
      </div>
      {done > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-green-500" />
          <span className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{done}</span> done
          </span>
        </div>
      )}
      {inProgress > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-blue-500" />
          <span className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{inProgress}</span> in progress
          </span>
        </div>
      )}
      {blocked > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-orange-500" />
          <span className="text-sm font-medium text-orange-600">{blocked} blocked</span>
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

export default function TasksPage() {
  const [tasks, setTasks]               = useState<Task[]>([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState<string | null>(null)
  const [saveIndicator, setSaveIndicator] = useState<string | null>(null)
  const [newTaskId, setNewTaskId]       = useState<string | null>(null)
  const [addingTask, setAddingTask]     = useState(false)

  const saveIndicatorTimeout = useRef<NodeJS.Timeout | null>(null)

  const showSaved = useCallback(() => {
    setSaveIndicator('Saved')
    if (saveIndicatorTimeout.current) clearTimeout(saveIndicatorTimeout.current)
    saveIndicatorTimeout.current = setTimeout(() => setSaveIndicator(null), 2000)
  }, [])

  useEffect(() => { loadTasks() }, [])

  // Clear autoFocus token after card has mounted
  useEffect(() => {
    if (newTaskId) {
      const t = setTimeout(() => setNewTaskId(null), 500)
      return () => clearTimeout(t)
    }
  }, [newTaskId])

  async function loadTasks() {
    setLoading(true)
    setError(null)
    try {
      const { data, error: fetchError } = await supabase
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: true })
      if (fetchError) throw fetchError
      setTasks(data || [])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdate = useCallback(async (id: string, updates: Partial<Task>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)))
    const { error: updateError } = await supabase.from('tasks').update(updates).eq('id', id)
    if (updateError) console.error('Error updating task:', updateError)
    else showSaved()
  }, [showSaved])

  const handleDelete = useCallback(async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id))
    const { error: deleteError } = await supabase.from('tasks').delete().eq('id', id)
    if (deleteError) console.error('Error deleting task:', deleteError)
    else showSaved()
  }, [showSaved])

  async function handleAddTask() {
    setAddingTask(true)
    try {
      const { data, error: insertError } = await supabase
        .from('tasks')
        .insert({
          title: 'New Task',
          owner: '',
          status: 'not started',
          progress: 0,
          due_date: null,
          notes: '',
          drive_url: '',
        })
        .select()
        .single()
      if (insertError) throw insertError
      setTasks((prev) => [...prev, data])
      setNewTaskId(data.id)
    } catch (err) {
      console.error('Error adding task:', err)
    } finally {
      setAddingTask(false)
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
          <span>Loading tasks...</span>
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
          <button onClick={loadTasks} className="mt-3 px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700">
            Retry
          </button>
        </div>
      </div>
    )
  }

  const sortedTasks = sortTasks(tasks)

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">

      {/* ── Header ── */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-2xl font-bold text-gray-900">Other Tasks</h1>
          {saveIndicator && (
            <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
              {saveIndicator}
            </span>
          )}
        </div>
        <p className="text-gray-500 text-sm">Track ad-hoc tasks and to-dos</p>
        {tasks.length > 0 && (
          <div className="mt-4 bg-white rounded-lg border border-gray-200 px-4 py-3 shadow-sm">
            <StatsBar tasks={tasks} />
          </div>
        )}
      </div>

      {/* ── Legend (only when there are tasks) ── */}
      {tasks.length > 0 && (
        <div className="flex items-center gap-4 mb-6 flex-wrap">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Legend:</p>
          {[
            { color: 'bg-red-500',    label: 'Overdue' },
            { color: 'bg-amber-500',  label: 'Due within 3 days' },
            { color: 'bg-orange-500', label: 'Blocked' },
            { color: 'bg-blue-500',   label: 'In progress' },
            { color: 'bg-green-400',  label: 'Done' },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className={`w-3 h-3 rounded-sm ${color}`} />
              <span className="text-xs text-gray-500">{label}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Empty state ── */}
      {sortedTasks.length === 0 && (
        <div className="text-center py-16 bg-white rounded-xl border border-dashed border-gray-200">
          <div className="w-12 h-12 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
            </svg>
          </div>
          <p className="text-gray-500 font-medium">No tasks yet</p>
          <p className="text-gray-400 text-sm mt-1">Click &apos;Add task&apos; below to get started</p>
        </div>
      )}

      {/* ── Task cards ── */}
      {sortedTasks.length > 0 && (
        <div className="space-y-2.5">
          {sortedTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              autoFocus={task.id === newTaskId}
            />
          ))}
        </div>
      )}

      {/* ── Add task button ── */}
      <div className="mt-8 pt-6 border-t border-gray-200">
        <button
          onClick={handleAddTask}
          disabled={addingTask}
          className="flex items-center gap-2 w-full justify-center px-4 py-3 rounded-lg border-2 border-dashed border-gray-200 text-gray-400 text-sm font-medium hover:border-indigo-300 hover:text-indigo-500 hover:bg-indigo-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {addingTask ? (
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
              Add task
            </>
          )}
        </button>
      </div>

    </div>
  )
}
