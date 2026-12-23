'use client'
import { useEffect, useRef, useState } from 'react'
import { ChangeLog } from './ChangeLog'
import {
  History,
  ListChecks,
  Download,
  ShieldCheck,
  ScrollText,
  LockKeyhole,
  Globe,
  Settings,
  Undo2,
  Ellipsis,
  CircleHelp,
  Plus,
  X,
  Upload,
  PenLine,
  SearchX,
  ClipboardList,
  Check,
  CalendarDays,
  UserRound,
  ChevronDown,
} from 'lucide-react'
import {
  displayName,
  displayRole,
  formatDay,
  formatTime,
  localDay,
  parseData,
  summarize,
  type Book,
  type Entry,
  type Text,
  type Worker,
} from './model'
import { Avatar } from './Art'
import { useBook } from './storage'
import { Dialogs, type Panel } from './Dialogs'
import { DatePicker, Filters, Marks, SortButton, Stats, type Sort } from './Controls'

export default function Owner({ remaining, target }: { remaining: number; target?: number }) {
  useEffect(() => {
    const expire = () => {
      document.body.hidden = true
      location.replace('/')
    }
    const timer = setTimeout(expire, remaining)
    const end = Date.now() + remaining
    const check = () => {
      if (Date.now() >= end) expire()
    }
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [remaining])
  const { book, save, problem, failure, revision, loading, saving } = useBook()
  const [english, setEnglish] = useState(() => {
    try {
      return localStorage.getItem('worker-tally.lang') === 'en'
    } catch {
      return false
    }
  })
  const t: Text = (th, en) => (english ? en : th)
  const [journal, setJournal] = useState(false)
  const [history, setHistory] = useState(false)
  const [today, setToday] = useState(() => localDay())
  const [picked, setPicked] = useState('')
  const day = picked || today
  const [query, setQuery] = useState(target ? '#' + String(target).padStart(2, '0') : '')
  const [role, setRole] = useState('')
  const [workerFilter, setWorkerFilter] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState<Sort>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [toast, setToast] = useState<{ message: string; undo?: Book; entry?: Entry } | null>(null)
  const [limit, setLimit] = useState(50)
  const fileInput = useRef<HTMLInputElement>(null)
  const [minutes, setMinutes] = useState(Math.ceil(remaining / 60000))
  useEffect(() => {
    const until = Date.now() + remaining
    const timer = setInterval(() => setMinutes(Math.ceil((until - Date.now()) / 60000)), 10000)
    return () => clearInterval(timer)
  }, [remaining])
  function changeQuery(value: string) {
    setQuery(value)
    if (target && window.location.search) window.history.replaceState(window.history.state, '', '/')
  }
  const title = journal
    ? t('บันทึกการเปลี่ยนแปลง', 'Change log')
    : history
      ? t('ประวัติข้อผิดพลาด', 'Error history')
      : t('บันทึกข้อผิดพลาด', 'Daily error log')
  useEffect(() => {
    document.documentElement.lang = english ? 'en' : 'th'
    document.title = 'ErrorTracker · ' + title
    try {
      localStorage.setItem('worker-tally.lang', english ? 'en' : 'th')
    } catch {
      /* Language is optional. */
    }
  }, [english, title])
  useEffect(() => {
    const refreshDay = () => setToday(localDay())
    const clock = setInterval(refreshDay, 15000)
    window.addEventListener('focus', refreshDay)
    return () => {
      clearInterval(clock)
      window.removeEventListener('focus', refreshDay)
    }
  }, [])
  useEffect(() => {
    setPanel(null)
    setToast(null)
  }, [revision])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(id)
  }, [toast])
  useEffect(() => {
    setLimit(50)
  }, [from, to, workerFilter, query, role])
  function resetFilters() {
    changeQuery('')
    setRole('')
    setFrom('')
    setTo('')
    setWorkerFilter('')
    setLimit(50)
  }
  function navigate(log: boolean, id = '') {
    resetFilters()
    setWorkerFilter(id)
    setJournal(false)
    setHistory(log)
    setPanel(null)
    setToast(null)
    window.scrollTo({ top: 0 })
  }
  async function commit(next: Book, message: string, undoable = false, entry?: Entry) {
    const action =
      panel?.kind === 'import'
        ? panel.file.type === 'errortracker-backup-v1'
          ? 'restore'
          : 'import'
        : 'edit'
    if (await save(next, action)) {
      setPanel(null)
      setToast({ message, undo: undoable ? book : undefined, entry })
      if (next.workers !== book.workers) resetFilters()
    } else {
      setPanel(null)
      setToast(null)
    }
  }
  function showPanel(p: Panel) {
    setToast(null)
    setPanel(p)
  }
  function remove(entry: Entry) {
    commit(
      { ...book, entries: book.entries.filter((e) => e.id !== entry.id) },
      t('ลบข้อผิดพลาด 1 รายการแล้ว', 'Removed 1 error'),
      true,
    )
  }
  async function importFile(file: File) {
    try {
      const data = parseData(await file.text())
      showPanel({ kind: 'import', file: data })
    } catch {
      showPanel({ kind: 'invalid' })
    }
  }
  const rows = summarize(book, day)
  const active = rows.filter((r) => !r.worker.archived || r.entries.length > 0)
  const term = query.trim().toLowerCase()
  const numbers = new Map(book.workers.map((worker, i) => [worker.id, i + 1]))
  const matches = (w: Worker) => {
    if (role && w.role !== role.trim()) return false
    const number = numbers.get(w.id)!
    if (/^#\d+$/.test(term)) return number === Number(term.slice(1))
    return [displayName(w, t), displayRole(w.role, t), w.role, String(number).padStart(2, '0')].some(
      (s) => s.toLowerCase().includes(term),
    )
  }
  const filtered = active.filter((r) => matches(r.worker))
  if (sort) {
    const value = (row: (typeof rows)[number]) => (sort.key === 'daily' ? row.entries.length : row.total)
    filtered.sort((a, b) => (value(a) - value(b)) * (sort.desc ? -1 : 1))
  }
  const workers = new Map(book.workers.map((w) => [w.id, w]))
  const person = workers.get(workerFilter)
  const log = history
    ? book.entries
        .filter(
          (e) =>
            (!workerFilter || e.worker === workerFilter) &&
            (!from || e.day >= from) &&
            (!to || e.day <= to),
        )
        .sort((a, b) => b.day.localeCompare(a.day) || b.created - a.created)
    : []
  const todayLabel = day === today ? t('วันนี้', 'Today') : t('วันนั้น', 'That day')
  const localLabel = saving ? t('กำลังบันทึก…', 'Saving…') : t('เจ้าของ', 'Owner')
  const blank = (empty: boolean) => (
    <div className="empty">
      {empty ? <ClipboardList /> : <SearchX />}
      <strong>
        {empty ? t('ยังไม่มีประวัติข้อผิดพลาด', 'No errors recorded yet') : t('ไม่พบรายการ', 'No matches')}
      </strong>
      {empty ? (
        <button className="text-btn" onClick={() => navigate(false)}>
          {t('ไปที่หน้าบันทึก', 'Go to daily log')}
        </button>
      ) : (
        <button className="text-btn" onClick={resetFilters}>
          {t('ล้างตัวกรอง', 'Clear filters')}
        </button>
      )}
    </div>
  )

  return (
    <>
      <header>
        <div className="shell topbar owner-top">
          <button
            className="brand"
            onClick={() => {
              navigate(false)
              setPicked('')
            }}
          >
            <img src="/errortracker.svg" alt="" />
            ErrorTracker
          </button>
          <nav aria-label={t('เมนูหลัก', 'Main navigation')}>
            <button
              aria-current={!history && !journal ? 'page' : undefined}
              onClick={() => navigate(false)}
            >
              <ListChecks />
              {t('บันทึกประจำวัน', 'Daily log')}
            </button>
            <button aria-current={history ? 'page' : undefined} onClick={() => navigate(true)}>
              <History />
              {t('ประวัติ', 'History')}
            </button>
            <button
              aria-current={journal ? 'page' : undefined}
              onClick={() => {
                navigate(false)
                setJournal(true)
              }}
            >
              <ScrollText />
              {t('การเปลี่ยนแปลง', 'Change log')}
            </button>
          </nav>
          <div className="utilities">
            <button className="device" onClick={() => showPanel({ kind: 'settings' })}>
              <ShieldCheck />
              {failure || problem ? t('ตรวจสอบข้อมูล', 'Check storage') : localLabel}
            </button>
            <button
              className="language"
              aria-label={t('Switch to English', 'เปลี่ยนเป็นภาษาไทย')}
              onClick={() => {
                setEnglish(!english)
                setToast(null)
              }}
            >
              <Globe />
              {t('EN', 'ไทย')}
            </button>
            <button
              className="icon-btn"
              aria-label={t('การตั้งค่า', 'Settings')}
              onClick={() => showPanel({ kind: 'settings' })}
            >
              <Settings />
            </button>
            <form
              method="post"
              action="/api/lock"
              onSubmit={() => {
                try {
                  localStorage.setItem('errortracker.lock', String(Date.now()))
                } catch {
                  /* optional */
                }
              }}
            >
              <button
                className="icon-btn lock-editor"
                aria-label={t('ล็อกหน้าแก้ไข', 'Lock editor')}
                title={t('ล็อกหน้าแก้ไข', 'Lock editor')}
                disabled={saving}
              >
                <LockKeyhole />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="shell" inert={saving} aria-busy={saving}>
        {problem ? (
          <div role="alert" className="warning">
            {t(
              'เปิดข้อมูลไม่ได้ โปรดรีเฟรชหน้าเว็บและใส่รหัสผ่านอีกครั้ง',
              'Could not load private data. Refresh this page and enter your password again.',
            )}
          </div>
        ) : loading ? (
          <div className="empty">{t('กำลังโหลด…', 'Loading…')}</div>
        ) : (
          <>
            {failure && (
              <div role="alert" className="warning">
                {failure === 'size'
                  ? t('ข้อมูลมีขนาดใหญ่เกินไป ยังไม่ได้บันทึก', 'Data too large. Not saved.')
                  : failure === 'reason'
                    ? t(
                        'ยังไม่ได้บันทึก กรุณาระบุเหตุผลให้ครบทุกข้อผิดพลาดที่เพิ่มหรือแก้ไข',
                        'Not saved. Each new or changed error needs a reason.',
                      )
                    : failure === 'write'
                      ? t(
                          'ยังไม่ยืนยันการบันทึก โปรดโหลดหน้าใหม่เพื่อตรวจสอบ',
                          'Save not confirmed. Reload to check your records.',
                        )
                      : t(
                          'ข้อมูลเปลี่ยนจากอีกแท็บ กรุณาลองอีกครั้ง',
                          'Another session changed these records. The latest version has loaded. Try again.',
                        )}
              </div>
            )}
            {minutes <= 2 && (
              <div role="status" className="warning">
                <LockKeyhole />
                {t(
                  'หน้าแก้ไขจะล็อกในอีกประมาณ ' + Math.max(1, minutes) + ' นาที กรุณาบันทึกข้อมูล',
                  'The editor will lock in about ' + Math.max(1, minutes) + ' min. Save your changes.',
                )}
              </div>
            )}
            <div className="heading">
              <h1>{title}</h1>
              {!history && !journal && (
                <DatePicker
                  t={t}
                  today={today}
                  day={day}
                  change={(d) => {
                    setPicked(d === today ? '' : d)
                    setToast(null)
                  }}
                />
              )}
              {!journal && (
                <button
                  className="btn export"
                  aria-label={t('ส่งออกข้อมูล', 'Export data')}
                  onClick={() => showPanel({ kind: 'export' })}
                >
                  <Download />
                  <span>{t('ส่งออก', 'Export')}</span>
                </button>
              )}
            </div>
            {journal ? (
              <ChangeLog t={t} />
            ) : !history ? (
              <div className="daily">
                <Stats
                  today={day === today}
                  count={active.length}
                  errors={active.reduce((s, r) => s + r.entries.length, 0)}
                  clear={active.filter((r) => r.entries.length === 0).length}
                  t={t}
                />
                <section className="panel" aria-label={t('รายชื่อพนักงาน', 'Worker list')}>
                  <div className="toolbar">
                    <Filters
                      {...{ query, role, setRole, t }}
                      setQuery={changeQuery}
                      roles={[...new Set(active.map((r) => r.worker.role))]}
                    />
                    <button className="btn import" onClick={() => fileInput.current?.click()}>
                      <Upload />
                      {t('นำเข้ารายชื่อ', 'Import roster')}
                    </button>
                    <button className="btn primary add" onClick={() => showPanel({ kind: 'worker' })}>
                      <Plus />
                      {t('เพิ่มพนักงาน', 'Add worker')}
                    </button>
                  </div>
                  {(term || role) && (
                    <div className="filter-reset">
                      <span>
                        {t('แสดง', 'Showing')} {filtered.length} {t('จาก', 'of')} {active.length}{' '}
                        {t('คน', 'workers')}
                      </span>
                      <button type="button" className="text-btn" onClick={resetFilters}>
                        <X />
                        {t('แสดงทุกคน', 'Show everyone')}
                      </button>
                    </div>
                  )}
                  <div className="grid-row table-head">
                    <div>{t('พนักงาน', 'Worker')}</div>
                    <div className="position">{t('ตำแหน่ง', 'Position')}</div>
                    <div className="marks-title">
                      {t('บันทึกข้อผิดพลาด', 'Log errors')}
                      <button
                        aria-label={t('วิธีบันทึก', 'How to record an error')}
                        onClick={() => showPanel({ kind: 'help' })}
                      >
                        <CircleHelp />
                      </button>
                    </div>
                    <SortButton field="daily" sort={sort} setSort={setSort}>
                      {todayLabel}
                    </SortButton>
                    <SortButton field="total" sort={sort} setSort={setSort}>
                      {t('สะสม', 'All time')}
                    </SortButton>
                  </div>
                  {!filtered.length &&
                    (active.length === 0 ? (
                      <div className="empty">
                        <UserRound />
                        {t('ไม่มีพนักงานที่ใช้งานอยู่', 'No active workers')}
                      </div>
                    ) : (
                      blank(false)
                    ))}
                  {filtered.map(({ worker: w, entries, total }) => {
                    const name = displayName(w, t)
                    const details = () => showPanel({ kind: 'worker', worker: w })
                    return (
                      <article className="grid-row worker-row" key={w.id} aria-label={name}>
                        <button
                          className="worker-name"
                          title={t('ดูประวัติ', 'View history')}
                          onClick={() => navigate(true, w.id)}
                        >
                          <Avatar name={w.name} number={numbers.get(w.id)!} />
                          <span>
                            <span className="worker-number">
                              #{String(numbers.get(w.id)).padStart(2, '0')}
                            </span>{' '}
                            {name}
                            <small>{displayRole(w.role, t)}</small>
                          </span>
                        </button>
                        <div className="position">{w.role ? displayRole(w.role, t) : '—'}</div>
                        <Marks
                          name={name}
                          entries={entries}
                          add={() => showPanel({ kind: 'record', worker: w, day })}
                          inspect={(entry) => showPanel({ kind: 'entry', entry })}
                          t={t}
                        />
                        <div className="count daily-count">
                          <span className={entries.length ? 'has-entries' : ''}>{entries.length}</span>
                          <small>{todayLabel}</small>
                        </div>
                        <button
                          className="count all-count"
                          title={t('ดูประวัติ', 'View history')}
                          onClick={() => navigate(true, w.id)}
                        >
                          {total}
                          <small>{t('สะสม', 'All time')}</small>
                        </button>
                        <button
                          className="icon-btn more"
                          aria-label={t('จัดการ', 'Manage') + ' ' + name}
                          onClick={details}
                        >
                          <Ellipsis />
                        </button>
                      </article>
                    )
                  })}
                  <div className="panel-foot">
                    {t('แสดง', 'Showing')} {filtered.length} {t('จาก', 'of')} {active.length}{' '}
                    {t('คน', 'workers')}
                    <button className="text-btn" onClick={() => showPanel({ kind: 'help' })}>
                      <CircleHelp />
                      {t('วิธีบันทึก', 'How it works')}
                    </button>
                  </div>
                </section>
              </div>
            ) : (
              <section className="panel history">
                {person && (
                  <div className="history-person">
                    <Avatar name={person.name} number={numbers.get(person.id)!} />
                    <div>
                      <h2>{displayName(person, t)}</h2>
                      <span>
                        {displayRole(person.role, t)} · {t('ข้อผิดพลาดสะสม', 'All-time errors')}{' '}
                        {rows.find((r) => r.worker.id === person.id)?.total}
                      </span>
                    </div>
                    {!person.archived && (
                      <button
                        className="btn"
                        onClick={() => {
                          navigate(false)
                          setQuery('#' + String(numbers.get(person.id)).padStart(2, '0'))
                        }}
                      >
                        <ListChecks />
                        {t('ไปที่หน้าบันทึก', 'Daily log')}
                      </button>
                    )}
                  </div>
                )}
                <div className="toolbar">
                  <label className="select-role person-filter">
                    <UserRound />
                    <select
                      aria-label={t('เลือกพนักงาน', 'Choose worker')}
                      value={workerFilter}
                      onChange={(e) => setWorkerFilter(e.target.value)}
                    >
                      <option value="">{t('พนักงานทุกคน', 'All workers')}</option>
                      {book.workers.map((w) => (
                        <option key={w.id} value={w.id}>
                          {displayName(w, t)}
                          {w.archived ? t(' (จัดเก็บ)', ' (Archived)') : ''}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <label className="date-filter">
                    {t('จาก', 'From')}
                    <input
                      aria-label={t('จากวันที่', 'From date')}
                      type="date"
                      value={from}
                      max={to || today}
                      onChange={(e) => setFrom(e.target.value)}
                    />
                  </label>
                  <label className="date-filter">
                    {t('ถึง', 'To')}
                    <input
                      aria-label={t('ถึงวันที่', 'To date')}
                      type="date"
                      value={to}
                      min={from}
                      max={today}
                      onChange={(e) => setTo(e.target.value)}
                    />
                  </label>
                  {(!!workerFilter || !!from || !!to) && (
                    <button className="text-btn" onClick={resetFilters}>
                      {t('ล้างตัวกรอง', 'Clear filters')}
                    </button>
                  )}
                  <strong>
                    {log.length} {t('รายการ', 'entries')}
                  </strong>
                </div>
                <div className="log-row table-head">
                  <div>{t('พนักงาน', 'Worker')}</div>
                  <div>{t('วันที่', 'Date')}</div>
                  <div>{t('เวลาบันทึก', 'Logged at')}</div>
                  <div>{t('เหตุผลที่ทุกคนเห็น', 'Public reason')}</div>
                </div>
                {!log.length &&
                  (person && !from && !to ? (
                    <div className="empty">
                      <ClipboardList />
                      <strong>
                        {t('ยังไม่มีข้อผิดพลาดของพนักงานคนนี้', 'No errors recorded for this worker')}
                      </strong>
                    </div>
                  ) : (
                    blank(!book.entries.length)
                  ))}
                {log.slice(0, limit).map((e) => {
                  const worker = workers.get(e.worker)!
                  return (
                    <button
                      className="log-row log-entry"
                      key={e.id}
                      onClick={() => showPanel({ kind: 'entry', entry: e })}
                    >
                      <span className="worker-name">
                        <Avatar name={worker.name} number={numbers.get(worker.id)!} />
                        <span>{displayName(worker, t)}</span>
                      </span>
                      <span className="log-date">
                        <CalendarDays />
                        {formatDay(e.day, t)}
                      </span>
                      <span className="log-time">{formatTime(e.created)}</span>
                      <span className={'note' + (!e.reason ? ' muted' : '')}>
                        {e.reason || t('ยังไม่ได้ระบุเหตุผล', 'No reason recorded')}
                        {e.note && (
                          <small>
                            {t('หมายเหตุส่วนตัว', 'Private note')} · {e.note}
                          </small>
                        )}
                      </span>
                      <PenLine />
                    </button>
                  )
                })}
                {limit < log.length && (
                  <button className="btn load-more" onClick={() => setLimit((n) => n + 50)}>
                    {t('ดูเพิ่มเติม', 'Show more')}
                  </button>
                )}
              </section>
            )}
            <footer>
              <ShieldCheck />
              {t('เฉพาะเจ้าของแก้ไขได้', 'Owner-only editing')}
              <button className="text-btn" onClick={() => showPanel({ kind: 'settings' })}>
                {t('สำรองข้อมูล', 'Back up data')}
              </button>
            </footer>
          </>
        )}
      </main>
      <input
        hidden
        type="file"
        accept=".json,application/json"
        ref={fileInput}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) importFile(f)
          e.target.value = ''
        }}
      />
      {panel && !problem && (
        <Dialogs
          key={panel.kind}
          panel={panel}
          book={book}
          day={day}
          t={t}
          close={() => setPanel(null)}
          commit={commit}
          remove={remove}
          openFile={() => fileInput.current?.click()}
          showHistory={(id) => navigate(true, id)}
          visibleEntries={history ? log : null}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Check />
          <span>{toast.message}</span>
          {toast.entry && (
            <button onClick={() => showPanel({ kind: 'entry', entry: toast.entry! })}>
              <PenLine />
              {t('ดูรายการ', 'Details')}
            </button>
          )}
          {toast.undo && (
            <button
              disabled={saving}
              onClick={async () => {
                if (await save(toast.undo!, 'undo')) {
                  resetFilters()
                  setToast(null)
                }
              }}
            >
              <Undo2 />
              {t('เลิกทำ', 'Undo')}
            </button>
          )}
          <button aria-label={t('ปิด', 'Close')} onClick={() => setToast(null)}>
            <X />
          </button>
        </div>
      )}
    </>
  )
}
