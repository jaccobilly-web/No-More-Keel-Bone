'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase, DEFAULT_PROPOSAL_SECTIONS } from '@/lib/supabase'
import type { ProposalSection, Priority, PercentComplete } from '@/lib/supabase'

const SUBMISSION_DATE = new Date(2026, 3, 10) // April 10, 2026

function getDaysUntilSubmission(): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.floor((SUBMISSION_DATE.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function progressBarColor(pct: number): string {
  if (pct === 0) return 'bg-gray-200'
  if (pct < 50) return 'bg-amber-400'
  if (pct < 75) return 'bg-blue-400'
  return 'bg-green-500'
}

function priorityStyle(priority: Priority): string {
  switch (priority) {
    case 'High': return 'bg-red-100 text-red-700'
    case 'Med': return 'bg-amber-100 text-amber-700'
    case 'Low': return 'bg-gray-100 text-gray-600'
  }
}

interface SummaryCardProps {
  sections: ProposalSection[]
}

function SummaryBar({ sections }: SummaryCardProps) {
  const daysLeft = getDaysUntilSubmission()
  const overallPct = sections.length > 0
    ? Math.round(sections.reduce((sum, s) => sum + s.percent_complete, 0) / sections.length)
    : 0
  const highPriority = sections.filter((s) => s.priority === 'High').length

  const daysColor = daysLeft < 7 ? 'text-red-600' : daysLeft < 14 ? 'text-amber-600' : 'text-gray-900'

  return (
    <div className="grid grid-cols-3 gap-4 mb-6">
      {/* Overall progress */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Overall Progress</p>
        <div className="flex items-end gap-2">
          <span className="text-3xl font-bold text-gray-900">{overallPct}%</span>
          <span className="text-sm text-gray-500 mb-0.5">complete</span>
        </div>
        <div className="mt-2.5 h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${progressBarColor(overallPct)}`}
            style={{ width: `${overallPct}%` }}
          />
        </div>
        <p className="text-xs text-gray-400 mt-1.5">
          {sections.filter((s) => s.percent_complete === 100).length}/{sections.length} sections complete
        </p>
      </div>

      {/* High priority */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">High Priority</p>
        <div className="flex items-end gap-2">
          <span className="text-3xl font-bold text-red-600">{highPriority}</span>
          <span className="text-sm text-gray-500 mb-0.5">section{highPriority !== 1 ? 's' : ''}</span>
        </div>
        <p className="text-xs text-gray-400 mt-2.5">Need feedback most urgently</p>
        {highPriority > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {sections
              .filter((s) => s.priority === 'High')
              .map((s) => (
                <span key={s.id} className="text-xs bg-red-50 text-red-700 px-1.5 py-0.5 rounded">
                  {s.section_name}
                </span>
              ))}
          </div>
        )}
      </div>

      {/* Days remaining */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Until Submission</p>
        <div className="flex items-end gap-2">
          <span className={`text-3xl font-bold ${daysColor}`}>{daysLeft}</span>
          <span className="text-sm text-gray-500 mb-0.5">day{daysLeft !== 1 ? 's' : ''}</span>
        </div>
        <p className="text-xs text-gray-400 mt-2.5">Deadline: 10 April 2026</p>
        {daysLeft < 7 && (
          <div className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-red-600">
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            Final push needed!
          </div>
        )}
      </div>
    </div>
  )
}

interface SectionRowProps {
  section: ProposalSection
  index: number
  onUpdate: (id: string, updates: Partial<ProposalSection>) => void
}

function SectionRow({ section, index, onUpdate }: SectionRowProps) {
  const [helpNeeded, setHelpNeeded] = useState(section.help_needed)
  const [score, setScore] = useState<string>(section.self_score != null ? String(section.self_score) : '')
  const [editingDriveUrl, setEditingDriveUrl] = useState(false)
  const [localDriveUrl, setLocalDriveUrl] = useState(section.drive_url || '')

  const helpTimeout = useRef<NodeJS.Timeout | null>(null)
  const scoreTimeout = useRef<NodeJS.Timeout | null>(null)
  const driveUrlInputRef = useRef<HTMLInputElement>(null)

  // Sync external updates
  useEffect(() => { setHelpNeeded(section.help_needed) }, [section.help_needed])
  useEffect(() => { setScore(section.self_score != null ? String(section.self_score) : '') }, [section.self_score])
  useEffect(() => { if (!editingDriveUrl) setLocalDriveUrl(section.drive_url || '') }, [section.drive_url, editingDriveUrl])
  useEffect(() => { if (editingDriveUrl && driveUrlInputRef.current) driveUrlInputRef.current.focus() }, [editingDriveUrl])

  function debounceUpdate(
    val: string,
    setter: (v: string) => void,
    timeoutRef: React.MutableRefObject<NodeJS.Timeout | null>,
    field: keyof ProposalSection,
    transform?: (v: string) => unknown
  ) {
    setter(val)
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => {
      const finalVal = transform ? transform(val) : val
      onUpdate(section.id, { [field]: finalVal })
    }, 600)
  }

  function flushUpdate(
    val: string,
    timeoutRef: React.MutableRefObject<NodeJS.Timeout | null>,
    field: keyof ProposalSection,
    transform?: (v: string) => unknown
  ) {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    const finalVal = transform ? transform(val) : val
    onUpdate(section.id, { [field]: finalVal })
  }

  const scoreTransform = (v: string) => {
    if (v === '') return null
    const n = parseInt(v)
    if (isNaN(n) || n < 1 || n > 10) return null
    return n
  }

  function handleDriveUrlBlur() {
    setEditingDriveUrl(false)
    const trimmed = localDriveUrl.trim()
    if (trimmed !== (section.drive_url || '')) {
      onUpdate(section.id, { drive_url: trimmed })
    }
  }

  function handleDriveUrlKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
    if (e.key === 'Escape') { setLocalDriveUrl(section.drive_url || ''); setEditingDriveUrl(false) }
  }

  const rowBg = index % 2 === 0 ? 'bg-white' : 'bg-gray-50'

  return (
    <tr className={`${rowBg} hover:bg-indigo-50 transition-colors group`}>
      {/* # */}
      <td className="px-3 py-3 text-xs font-medium text-gray-400 text-center w-8">
        {index + 1}
      </td>

      {/* Section Name */}
      <td className="px-3 py-3 w-44">
        <span className="font-semibold text-gray-800 text-sm leading-snug">
          {section.section_name}
        </span>
      </td>

      {/* Owner — dropdown */}
      <td className="px-2 py-2 w-24">
        <select
          value={section.owner}
          onChange={(e) => onUpdate(section.id, { owner: e.target.value })}
          className="w-full text-sm text-gray-700 bg-transparent border border-transparent hover:border-gray-200 focus:border-indigo-300 focus:bg-white rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-300 transition-all cursor-pointer"
        >
          <option value="">—</option>
          <option value="Paul">Paul</option>
          <option value="Jacco">Jacco</option>
        </select>
      </td>

      {/* % Complete */}
      <td className="px-2 py-2 w-36">
        <div className="flex flex-col gap-1.5">
          <select
            value={section.percent_complete}
            onChange={(e) => onUpdate(section.id, { percent_complete: parseInt(e.target.value) as PercentComplete })}
            className="w-full text-sm text-gray-700 bg-transparent border border-transparent hover:border-gray-200 focus:border-indigo-300 focus:bg-white rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-300 transition-all cursor-pointer"
          >
            <option value={0}>0%</option>
            <option value={25}>25%</option>
            <option value={50}>50%</option>
            <option value={75}>75%</option>
            <option value={100}>100%</option>
          </select>
          {/* Progress bar */}
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mx-2">
            <div
              className={`h-full rounded-full transition-all duration-500 ${progressBarColor(section.percent_complete)}`}
              style={{ width: `${section.percent_complete}%` }}
            />
          </div>
        </div>
      </td>

      {/* Self Score */}
      <td className="px-2 py-2 w-20">
        <div className="flex items-center gap-0.5">
          <input
            type="number"
            min="1"
            max="10"
            value={score}
            onChange={(e) => debounceUpdate(e.target.value, setScore, scoreTimeout, 'self_score', scoreTransform)}
            onBlur={() => flushUpdate(score, scoreTimeout, 'self_score', scoreTransform)}
            placeholder="—"
            className="w-10 text-sm text-gray-700 bg-transparent border border-transparent hover:border-gray-200 focus:border-indigo-300 focus:bg-white rounded px-1.5 py-1 placeholder-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-300 transition-all text-center"
          />
          <span className="text-xs text-gray-400">/10</span>
        </div>
      </td>

      {/* Priority */}
      <td className="px-2 py-2 w-24">
        <select
          value={section.priority}
          onChange={(e) => onUpdate(section.id, { priority: e.target.value as Priority })}
          className={`w-full text-xs font-semibold rounded-full px-2 py-1 border-0 focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer ${priorityStyle(section.priority)}`}
        >
          <option value="High">High</option>
          <option value="Med">Med</option>
          <option value="Low">Low</option>
        </select>
      </td>

      {/* Help Needed */}
      <td className="px-2 py-2 min-w-0">
        <textarea
          value={helpNeeded}
          onChange={(e) => debounceUpdate(e.target.value, setHelpNeeded, helpTimeout, 'help_needed')}
          onBlur={() => flushUpdate(helpNeeded, helpTimeout, 'help_needed')}
          placeholder="What would be most helpful..."
          rows={2}
          className="w-full text-sm text-gray-600 bg-transparent border border-transparent hover:border-gray-200 focus:border-indigo-300 focus:bg-white rounded px-2 py-1 resize-none placeholder-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-300 transition-all leading-snug"
        />
      </td>

      {/* Drive URL */}
      <td className="px-2 py-3 w-24">
        {editingDriveUrl ? (
          <input
            ref={driveUrlInputRef}
            type="url"
            value={localDriveUrl}
            onChange={(e) => setLocalDriveUrl(e.target.value)}
            onBlur={handleDriveUrlBlur}
            onKeyDown={handleDriveUrlKeyDown}
            placeholder="Paste Drive URL..."
            className="text-xs border border-indigo-400 rounded px-1.5 py-1 w-36 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white text-gray-700 placeholder-gray-300"
          />
        ) : section.drive_url ? (
          <div className="flex items-center gap-1">
            <a
              href={section.drive_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors"
              title={section.drive_url}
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
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-blue-500 transition-colors whitespace-nowrap"
            title="Add Google Drive link"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            Add link
          </button>
        )}
      </td>
    </tr>
  )
}

export default function ProposalPage() {
  const [sections, setSections] = useState<ProposalSection[]>([])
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
    loadSections()
  }, [])

  async function loadSections() {
    setLoading(true)
    setError(null)
    try {
      const { data, error: fetchError } = await supabase
        .from('proposal_sections')
        .select('*')
        .order('sort_order', { ascending: true })

      if (fetchError) throw fetchError

      if (!data || data.length === 0) {
        const { data: inserted, error: insertError } = await supabase
          .from('proposal_sections')
          .insert(DEFAULT_PROPOSAL_SECTIONS)
          .select()

        if (insertError) throw insertError
        setSections(inserted || [])
      } else {
        setSections(data)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load proposal sections'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleUpdate = useCallback(async (id: string, updates: Partial<ProposalSection>) => {
    // Optimistic update
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
    )

    const { error: updateError } = await supabase
      .from('proposal_sections')
      .update(updates)
      .eq('id', id)

    if (updateError) {
      console.error('Error updating section:', updateError)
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
          <span>Loading proposal sections...</span>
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
            onClick={loadSections}
            className="mt-3 px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="px-6 py-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Proposal</h1>
            <p className="text-gray-500 text-sm mt-0.5">Track and manage your proposal sections</p>
          </div>
          {saveIndicator && (
            <span className="flex items-center gap-1 text-xs text-green-600 font-medium bg-green-50 px-2.5 py-1 rounded-full">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
              {saveIndicator}
            </span>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <SummaryBar sections={sections} />

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-8">
                  #
                </th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-44">
                  Section
                </th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-24">
                  Owner
                </th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-36">
                  % Complete
                </th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-20">
                  Score
                </th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-24">
                  Priority
                </th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  What would help most
                </th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-24">
                  Drive
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sections.map((section, index) => (
                <SectionRow
                  key={section.id}
                  section={section}
                  index={index}
                  onUpdate={handleUpdate}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* Table footer */}
        <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
          <p className="text-xs text-gray-400">
            {sections.length} sections · Click any field to edit · Changes auto-save
          </p>
          <div className="flex items-center gap-4 text-xs text-gray-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-100 border border-red-300"></span>
              High priority
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-100 border border-amber-300"></span>
              Med priority
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-gray-100 border border-gray-300"></span>
              Low priority
            </span>
          </div>
        </div>
      </div>

      {/* Section detail cards for High priority items */}
      {sections.some((s) => s.priority === 'High') && (
        <div className="mt-6">
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500 inline-block"></span>
            High Priority Sections
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sections
              .filter((s) => s.priority === 'High')
              .map((s) => (
                <div key={s.id} className="bg-white rounded-lg border border-red-200 p-3 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-gray-800 text-sm">{s.section_name}</h3>
                    <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                      s.percent_complete === 100
                        ? 'bg-green-100 text-green-700'
                        : s.percent_complete >= 50
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}>
                      {s.percent_complete}%
                    </span>
                  </div>
                  {s.help_needed && (
                    <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">{s.help_needed}</p>
                  )}
                  {!s.help_needed && (
                    <p className="text-xs text-gray-300 mt-1.5 italic">No help notes added yet</p>
                  )}
                  <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${progressBarColor(s.percent_complete)}`}
                      style={{ width: `${s.percent_complete}%` }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}
