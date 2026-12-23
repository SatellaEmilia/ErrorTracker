import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  History,
  ListChecks,
  Download,
  MonitorCheck,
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
import '@fontsource-variable/noto-sans-thai/index.css'
import './style.css'
import {
  displayName,
  displayRole,
  formatDay,
  formatTime,
  localDay,
  newEntry,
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

function App() {
  const { book, save, problem, failure, revision } = useBook()
  const [english, setEnglish] = useState(() => {
    try {
      return localStorage.getItem('worker-tally.lang') === 'en'
    } catch {
      return false
    }
  })
  const t: Text = (th, en) => (english ? en : th)
  const [history, setHistory] = useState(false)
  const [today, setToday] = useState(() => localDay())
  const [picked, setPicked] = useState('')
  const day = picked || today
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [workerFilter, setWorkerFilter] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState<Sort>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [toast, setToast] = useState<{ message: string; undo?: Book; entry?: Entry } | null>(null)
  const [limit, setLimit] = useState(50)
  const fileInput = useRef<HTMLInputElement>(null)
  const title = history ? t('ประวัติข้อผิดพลาด', 'Error history') : t('บันทึกข้อผิดพลาด', 'Daily error log')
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
    setQuery('')
    setRole('')
    setFrom('')
    setTo('')
    setWorkerFilter('')
    setLimit(50)
  }
  function navigate(log: boolean, id = '') {
    resetFilters()
    setWorkerFilter(id)
    setHistory(log)
    setPanel(null)
    setToast(null)
    window.scrollTo({ top: 0 })
  }
  function commit(next: Book, message: string, undoable = false, entry?: Entry) {
    if (save(next)) {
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
  function add(w: Worker) {
    const entry = newEntry(w.id, picked || localDay())
    commit({ ...book, entries: [...book.entries, entry] }, displayName(w, t) + '  +1', true, entry)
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
  const matches = (w: Worker) =>
    (!role || w.role === role.trim()) &&
    (displayName(w, t) + ' ' + displayRole(w.role, t)).toLowerCase().includes(query.trim().toLowerCase())
  const filtered = active.filter((r) => matches(r.worker))
  if (sort) {
    const value = (row: (typeof rows)[number]) => (sort.key === 'daily' ? row.entries.length : row.total)
    filtered.sort((a, b) => (value(a) - value(b)) * (sort.desc ? -1 : 1))
  }
  const workers = new Map(book.workers.map((w) => [w.id, w]))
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
  const localLabel = t('บันทึกในเครื่อง', 'Saved locally')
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
        <div className="shell topbar">
          <button
            className="brand"
            onClick={() => {
              navigate(false)
              setPicked('')
            }}
          >
            <img src="./errortracker.svg" alt="" />
            ErrorTracker
          </button>
          <nav aria-label={t('เมนูหลัก', 'Main navigation')}>
            <button aria-current={!history ? 'page' : undefined} onClick={() => navigate(false)}>
              <ListChecks />
              {t('บันทึกประจำวัน', 'Daily log')}
            </button>
            <button aria-current={history ? 'page' : undefined} onClick={() => navigate(true)}>
              <History />
              {t('ประวัติ', 'History')}
            </button>
          </nav>
          <div className="utilities">
            <button className="device" onClick={() => showPanel({ kind: 'settings' })}>
              <MonitorCheck />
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
          </div>
        </div>
      </header>
      <main className="shell">
        {problem ? (
          <div role="alert" className="warning">
            {t(
              'ไม่สามารถอ่านข้อมูลได้ โปรดตรวจสอบสิทธิ์เก็บข้อมูลในเบราว์เซอร์ แล้วโหลดหน้าใหม่ ข้อมูลเดิมจะไม่ถูกเขียนทับ',
              'Could not read stored data. Check browser storage permissions and reload. Existing data has not been overwritten.',
            )}
          </div>
        ) : (
          <>
            {failure && (
              <div role="alert" className="warning">
                {failure === 'write'
                  ? t(
                      'บันทึกไม่สำเร็จ โปรดตรวจสอบพื้นที่ว่างและสิทธิ์เก็บข้อมูล แล้วลองอีกครั้ง',
                      'Not saved. Check available space and browser storage permissions, then try again.',
                    )
                  : t(
                      'ข้อมูลเปลี่ยนจากอีกแท็บ กรุณาลองอีกครั้ง',
                      'Another tab changed your data. Please try again.',
                    )}
              </div>
            )}
            <div className="heading">
              <h1>{title}</h1>
              {!history && (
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
              <button
                className="btn export"
                aria-label={t('ส่งออกข้อมูล', 'Export data')}
                onClick={() => showPanel({ kind: 'export' })}
              >
                <Download />
                <span>{t('ส่งออก', 'Export')}</span>
              </button>
            </div>
            {!history ? (
              <div className="daily">
                <Stats
                  count={active.length}
                  errors={active.reduce((s, r) => s + r.entries.length, 0)}
                  clear={active.filter((r) => r.entries.length === 0).length}
                  t={t}
                />
                <section className="panel" aria-label={t('รายชื่อพนักงาน', 'Worker list')}>
                  <div className="toolbar">
                    <Filters
                      {...{ query, setQuery, role, setRole, t }}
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
                        <button className="worker-name" onClick={details}>
                          <Avatar id={w.id} />
                          <span>
                            {name}
                            <small>{displayRole(w.role, t)}</small>
                          </span>
                        </button>
                        <div className="position">{w.role ? displayRole(w.role, t) : '—'}</div>
                        <Marks name={name} entries={entries} add={() => add(w)} remove={remove} t={t} />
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
                  <div>{t('หมายเหตุ', 'Note')}</div>
                </div>
                {!log.length && blank(!book.entries.length)}
                {log.slice(0, limit).map((e) => {
                  const worker = workers.get(e.worker)!
                  return (
                    <button
                      className="log-row log-entry"
                      key={e.id}
                      onClick={() => showPanel({ kind: 'entry', entry: e })}
                    >
                      <span className="worker-name">
                        <Avatar id={worker.id} />
                        <span>{displayName(worker, t)}</span>
                      </span>
                      <span className="log-date">
                        <CalendarDays />
                        {formatDay(e.day, t)}
                      </span>
                      <span className="log-time">{formatTime(e.created)}</span>
                      <span className={'note' + (!e.note ? ' muted' : '')}>
                        {e.note || t('เพิ่มหมายเหตุ', 'Add note')}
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
              <MonitorCheck />
              {t('ข้อมูลเก็บไว้ในเบราว์เซอร์นี้เท่านั้น', 'Data is stored only in this browser')}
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
              {t('หมายเหตุ', 'Note')}
            </button>
          )}
          {toast.undo && (
            <button
              onClick={() => {
                if (save(toast.undo!)) {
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

createRoot(document.getElementById('root')!).render(<App />)
