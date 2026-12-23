import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  X,
  Search,
  ListFilter,
  ChevronDown,
  Check,
  Plus,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  UsersRound,
  ClipboardList,
  CircleCheckBig,
} from 'lucide-react'
import { displayRole, formatDay, shiftDay, localDay, type Text, type Entry } from './model'

export function Modal({
  title,
  close,
  children,
  t,
}: {
  title: string
  close: () => void
  children: ReactNode
  t: Text
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      aria-labelledby="dialog-title"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="modal-title">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-btn" type="button" onClick={close} aria-label={t('ปิด', 'Close')}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function DatePicker({
  day,
  today,
  change,
  t,
}: {
  day: string
  today: string
  change: (s: string) => void
  t: Text
}) {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(day.slice(0, 7))
  const wrap = useRef<HTMLDivElement>(null)
  const pick = (date: string) => {
    change(date)
    setOpen(false)
  }
  const first = new Date(month + '-01T12:00:00')
  const move = (offset: number) =>
    localDay(new Date(first.getFullYear(), first.getMonth() + offset, 1)).slice(0, 7)
  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])
  return (
    <div
      ref={wrap}
      className="date-picker"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <button
        aria-label={t('วันก่อนหน้า', 'Previous day')}
        className="icon-btn"
        onClick={() => pick(shiftDay(day, -1))}
      >
        <ChevronLeft />
      </button>
      <button
        aria-expanded={open}
        className="date-button"
        onClick={() => {
          setMonth(day.slice(0, 7))
          setOpen(!open)
        }}
      >
        <CalendarDays />
        {day === today && <span className="today-label">{t('วันนี้', 'Today')} · </span>}
        {formatDay(day, t)}
      </button>
      <button
        aria-label={t('วันถัดไป', 'Next day')}
        className="icon-btn"
        onClick={() => pick(shiftDay(day, 1))}
        disabled={day >= today}
      >
        <ChevronRight />
      </button>
      {open && (
        <div className="calendar">
          <div className="calendar-head">
            <button
              className="icon-btn"
              aria-label={t('เดือนก่อนหน้า', 'Previous month')}
              onClick={() => setMonth(move(-1))}
            >
              <ChevronLeft />
            </button>
            <strong>
              {first.toLocaleDateString(t('th-TH', 'en-GB'), { month: 'long', year: 'numeric' })}
            </strong>
            <button
              className="icon-btn"
              aria-label={t('เดือนถัดไป', 'Next month')}
              onClick={() => setMonth(move(1))}
              disabled={move(1) > today.slice(0, 7)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="calendar-grid">
            {t('อา จ อ พ พฤ ศ ส', 'Su Mo Tu We Th Fr Sa')
              .split(' ')
              .map((name) => (
                <span key={name}>{name}</span>
              ))}
            {Array.from({ length: 42 }, (_, i) => {
              const d = shiftDay(month + '-01', i - first.getDay())
              return d.startsWith(month) ? (
                <button
                  key={d}
                  aria-label={formatDay(d, t)}
                  className={d === day ? 'picked' : d === today ? 'current' : ''}
                  disabled={d > today}
                  onClick={() => pick(d)}
                >
                  {Number(d.slice(-2))}
                </button>
              ) : (
                <span key={d} />
              )
            })}
          </div>
          <button className="text-btn" onClick={() => pick(today)}>
            {t('กลับไปวันนี้', 'Go to today')}
          </button>
        </div>
      )}
    </div>
  )
}

export function Stats({
  count,
  errors,
  clear,
  t,
  today = false,
}: {
  count: number
  errors: number
  clear: number
  t: Text
  today?: boolean
}) {
  const items = [
    ['team', t('พนักงานทั้งหมด', 'Workers'), count, t('คน', ''), UsersRound],
    [
      'log',
      today ? t('ข้อผิดพลาดวันนี้', 'Errors today') : t('ข้อผิดพลาด', 'Errors'),
      errors,
      t('ครั้ง', ''),
      ClipboardList,
    ],
    ['clear', t('ไม่มีข้อผิดพลาด', 'Error-free'), clear, t('คน', ''), CircleCheckBig],
  ] as const
  return (
    <div className="stats">
      {items.map(([kind, label, n, unit, Icon]) => (
        <div key={kind} className={'stat ' + kind}>
          <div>
            <span>
              <Icon aria-hidden="true" />
              {label}
            </span>
            <div className="stat-value">
              <strong>{n}</strong>
              {unit}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function Filters({
  query,
  setQuery,
  role,
  setRole,
  roles,
  t,
  hint,
}: {
  query: string
  setQuery: (s: string) => void
  role: string
  setRole: (s: string) => void
  roles: string[]
  t: Text
  hint?: string
}) {
  const placeholder = hint || t('ค้นหาพนักงาน', 'Search workers')
  return (
    <>
      <label className="search">
        <Search />
        <input
          value={query}
          type="search"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setQuery('')
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label className="select-role">
        <ListFilter />
        <select
          className={role ? 'selected-filter' : ''}
          aria-label={t('กรองตามตำแหน่ง', 'Filter by position')}
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="">{t('ทุกตำแหน่ง', 'All positions')}</option>
          {roles.map((r) => (
            <option key={r} value={r || ' '}>
              {displayRole(r, t)}
            </option>
          ))}
        </select>
        <ChevronDown />
      </label>
    </>
  )
}

export function Marks({
  name,
  entries,
  add,
  inspect,
  t,
}: {
  name: string
  entries: Entry[]
  add: () => void
  inspect: (entry: Entry) => void
  t: Text
}) {
  const label = t('เพิ่มข้อผิดพลาด', 'Add error') + ' · ' + name
  // The five slots always represent the most recent five entries.
  const shown = entries.slice(-5)
  return (
    <div className="marks">
      {Array.from({ length: 5 }, (_, i) => {
        const entry = shown[i]
        const action = entry
          ? t('ดูข้อผิดพลาดครั้งที่', 'View error') +
            ' ' +
            (entries.length - shown.length + i + 1) +
            ' · ' +
            name
          : label
        return (
          <button
            key={i}
            className={'mark' + (entry ? ' checked' : '')}
            aria-label={action}
            title={entry?.reason || action}
            onClick={() => (entry ? inspect(entry) : add())}
          >
            <span>
              <Check />
            </span>
          </button>
        )
      })}
      <button
        className="more-mark"
        aria-label={t('เพิ่มอีกหนึ่งครั้ง', 'Add another error') + ' · ' + name}
        title={label}
        onClick={add}
      >
        <Plus />
      </button>
      {entries.length > 5 && <small>+{entries.length - 5}</small>}
    </div>
  )
}

export type Sort = { key: 'daily' | 'total'; desc: boolean } | null
export function SortButton({
  field,
  sort,
  setSort,
  children,
}: {
  field: 'daily' | 'total'
  sort: Sort
  setSort: (s: Sort) => void
  children: ReactNode
}) {
  const active = sort?.key === field
  const Icon = !active ? ArrowUpDown : sort.desc ? ArrowDown : ArrowUp
  return (
    <button
      className={'sort' + (active ? ' sorted' : '')}
      aria-pressed={active}
      onClick={() =>
        setSort(!active ? { key: field, desc: true } : sort.desc ? { key: field, desc: false } : null)
      }
    >
      {children}
      <Icon />
    </button>
  )
}
