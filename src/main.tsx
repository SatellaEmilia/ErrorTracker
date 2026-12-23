import { createRoot } from 'react-dom/client'
import { Fragment, useState, useEffect, useCallback, useRef } from 'react'
import {
  CalendarDays,
  Globe,
  LockKeyhole,
  RefreshCw,
  SearchX,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  PencilLine,
  ListFilter,
  X,
  CircleCheck,
  CircleAlert,
  RotateCcw,
} from 'lucide-react'
import '@fontsource-variable/noto-sans-thai/index.css'
import '@fontsource-variable/epilogue/index.css'
import './style.css'
import './viewer.css'
import { displayRole, formatDay, type Text } from './model'
import { Stats, SortButton, Filters, Modal, type Sort } from './Controls'
import { Avatar } from './Art'
import type { Totals, PublicRow, PublicHistory } from './journal'

const ownerSite = 'https://errortracker-owner.emiliabluuu.chatgpt.site'
const num = (n: number) => String(n).padStart(2, '0')

function HistoryDialog({
  worker,
  t,
  close,
  edit,
}: {
  worker: PublicRow
  t: Text
  close: () => void
  edit: string
}) {
  const [data, setData] = useState<PublicHistory | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [limit, setLimit] = useState(20)
  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12000)
    let active = true
    setFailed(false)
    async function read() {
      const response = await fetch(ownerSite + '/api/history?worker=' + worker.number, {
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal,
      })
      if (!response.ok) throw Error()
      const history: PublicHistory = await response.json()
      if (
        history.number !== worker.number ||
        history.name !== worker.name ||
        !Array.isArray(history.items)
      )
        throw Error()
      if (active) setData(history)
    }
    read()
      .catch(() => {
        if (active) setFailed(true)
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      active = false
      clearTimeout(timeout)
      controller.abort()
    }
  }, [attempt, worker.number, worker.name])
  return (
    <Modal title={t('ประวัติข้อผิดพลาด', 'Error history')} close={close} t={t}>
      <div className="history-person">
        <Avatar name={worker.name} number={worker.number} />
        <div>
          <h3>{worker.name || t('พนักงาน ', 'Worker ') + num(worker.number)}</h3>
          <span>
            #{num(worker.number)} · {displayRole(worker.role, t)}
          </span>
        </div>
      </div>
      {failed ? (
        <p role="alert">
          {t('โหลดประวัติไม่สำเร็จ ', 'Could not load history. ')}
          <button className="text-btn" onClick={() => setAttempt(attempt + 1)}>
            {t('ลองอีกครั้ง', 'Retry')}
          </button>
        </p>
      ) : !data ? (
        <p role="status">{t('กำลังโหลดประวัติ…', 'Loading history…')}</p>
      ) : !data.items.length ? (
        <div className="no-history">
          <ClipboardCheck />
          {worker.total
            ? t('ยังไม่มีเหตุผลที่เปิดเผย', 'No public reasons yet')
            : t('ยังไม่มีข้อผิดพลาดที่บันทึกไว้', 'No errors recorded yet')}
        </div>
      ) : (
        <>
          <div className="history-caption">
            {t('เหตุผลที่บันทึกไว้', 'Recorded reasons')} ({data.items.length}){' '}
            <span>{t('ล่าสุดก่อน', 'Newest first')}</span>
          </div>
          <ol className="public-history">
            {data.items.slice(0, limit).map((item, i) => (
              <li key={i}>
                <time dateTime={item.day}>
                  <CalendarDays />
                  {formatDay(item.day, t)}
                </time>
                <p>{item.reason}</p>
              </li>
            ))}
          </ol>
          {limit < data.items.length && (
            <button className="btn load-more" onClick={() => setLimit((n) => n + 20)}>
              {t('ดูเพิ่มเติม', 'Show more')}
            </button>
          )}
        </>
      )}
      <div className="history-actions">
        <button className="btn" onClick={close}>
          {t('ปิด', 'Close')}
        </button>
        <a className="open-editor" href={edit + '&worker=' + worker.number}>
          <LockKeyhole />
          {t('แก้ไขข้อมูล', 'Edit')}
        </a>
      </div>
    </Modal>
  )
}

function Viewer() {
  const [english, setEnglish] = useState(() => {
    try {
      return localStorage.getItem('worker-tally.lang') === 'en'
    } catch {
      return false
    }
  })
  const t: Text = (th, en) => (english ? en : th)
  const [data, setData] = useState<Totals | null>(null)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [updated, setUpdated] = useState<Date | null>(null)
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [person, setPerson] = useState<PublicRow | null>(null)
  const [sort, setSort] = useState<Sort>(null)
  const lock = useRef(false)
  const refresh = useCallback(async () => {
    if (lock.current) return
    setLoading(true)
    lock.current = true
    try {
      const res = await fetch(ownerSite + '/api/totals', {
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      })
      if (!res.ok) throw Error()
      const json = (await res.json()) as Totals
      if (!Array.isArray(json.workers) || !json.day) throw Error()
      setData(json)
      setUpdated(new Date())
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
      lock.current = false
    }
  }, [])
  useEffect(() => {
    refresh()
    const timer = setInterval(() => {
      if (!document.hidden) refresh()
    }, 30000)
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) refresh()
    }
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', show)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', show)
    }
  }, [refresh])
  useEffect(() => {
    document.title = 'ErrorTracker · ' + t('ภาพรวมวันนี้', 'Today’s overview')
    document.documentElement.lang = english ? 'en' : 'th'
    try {
      localStorage.setItem('worker-tally.lang', english ? 'en' : 'th')
    } catch {
      /* optional */
    }
  }, [english])
  const clearFilters = () => {
    setQuery('')
    setRole('')
    setStatus('')
  }
  const workers = data?.workers || []
  const term = query.trim().toLowerCase()
  const filtered = workers.filter((w) => {
    if (role && w.role !== role.trim()) return false
    if ((status === 'errors' && !w.daily) || (status === 'clear' && w.daily)) return false
    if (/^#\d+$/.test(term)) return w.number === Number(term.slice(1))
    return [num(w.number), w.name, w.role, displayRole(w.role, t)].some((item) =>
      item?.toLowerCase().includes(term),
    )
  })
  if (sort) filtered.sort((a, b) => (a[sort.key] - b[sort.key]) * (sort.desc ? -1 : 1))
  const edit = ownerSite + '/?edit=' + (english ? 'en' : 'th')
  const reload = t('รีเฟรชยอดรวม', 'Refresh totals')
  const currentTime = updated?.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
  })
  const when =
    data &&
    new Date(data.day + 'T12:00:00+07:00').toLocaleDateString(t('th-TH', 'en-GB'), {
      timeZone: 'Asia/Bangkok',
      day: 'numeric',
      month: english ? 'short' : 'long',
      year: 'numeric',
      weekday: english ? 'short' : 'long',
    })
  const selected = !!(term || role || status)
  const timestamp = (
    <button
      className="freshness"
      aria-label={reload}
      title={reload}
      onClick={refresh}
      disabled={loading}
    >
      <RefreshCw className={loading ? 'spinning' : ''} />
      {currentTime && (
        <span>
          {t('อัปเดต', 'Updated')} {currentTime}
          {t(' น.', ' ICT')}
        </span>
      )}
    </button>
  )
  return (
    <div className="viewer">
      <header>
        <div className="shell topbar">
          <div className="brand">
            <img src="./errortracker.svg" alt="" />
            ErrorTracker
          </div>
          <div className="utilities">
            {timestamp}
            <button
              className="language"
              aria-label={t('Switch to English', 'เปลี่ยนเป็นภาษาไทย')}
              onClick={() => setEnglish(!english)}
            >
              <Globe />
              {t('EN', 'ไทย')}
            </button>
            <a className="open-editor" href={edit}>
              <LockKeyhole />
              {t('แก้ไขข้อมูล', 'Edit')}
            </a>
          </div>
        </div>
      </header>
      <main className="shell">
        <section className="overview" aria-label={t('สรุปข้อผิดพลาด', 'Error summary')}>
          <div className="landscape" aria-hidden="true" />
          <div className="overview-heading">
            <h1>{t('ภาพรวมวันนี้', 'Today’s overview')}</h1>
            {when && (
              <span className="report-date">
                <CalendarDays />
                {when}
              </span>
            )}
          </div>
          {data ? (
            <Stats
              count={workers.length}
              errors={workers.reduce((n, w) => n + w.daily, 0)}
              clear={workers.filter((w) => !w.daily).length}
              t={t}
              today
            />
          ) : (
            <p role="status">
              {failed ? t('ไม่มียอดล่าสุด', 'No current data') : t('กำลังโหลดข้อมูล…', 'Loading records…')}
            </p>
          )}
        </section>
        {failed && (
          <div className="warning" role="alert">
            <CircleAlert />
            {t('อัปเดตข้อมูลไม่สำเร็จ', 'Could not refresh the data.')}{' '}
            <button className="text-btn" onClick={refresh}>
              {t('ลองอีกครั้ง', 'Retry')}
            </button>
          </div>
        )}
        {data && (
          <section className="panel roster" aria-labelledby="roster-title">
            <div className="toolbar">
              <div className="toolbar-heading">
                <h2 id="roster-title">
                  {t('รายชื่อพนักงาน', 'Workers')}{' '}
                  <span aria-live="polite">
                    {selected ? filtered.length + ' / ' + workers.length : workers.length}
                  </span>
                </h2>
                {timestamp}
              </div>
              <div className="filters">
                <Filters
                  {...{ query, setQuery, role, setRole, t }}
                  roles={[...new Set(workers.map((w) => w.role))]}
                  hint={t('ค้นหาชื่อ ตำแหน่ง หรือเลขที่', 'Search name, role or number')}
                />
                <label className="select-role state-filter">
                  <ListFilter />
                  <select
                    className={status ? 'selected-filter' : ''}
                    aria-label={t('กรองตามสถานะวันนี้', 'Filter by daily status')}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="">{t('ทุกสถานะ', 'All statuses')}</option>
                    <option value="errors">{t('มีข้อผิดพลาด', 'With errors')}</option>
                    <option value="clear">{t('ไม่มีข้อผิดพลาด', 'Error-free')}</option>
                  </select>
                  <ChevronDown />
                </label>
              </div>
            </div>
            {selected && (
              <div className="filter-reset">
                <button className="text-btn" onClick={clearFilters}>
                  <X />
                  {t('ล้างตัวกรอง', 'Clear filters')}
                </button>
              </div>
            )}
            <div className="public-row table-head">
              <span className="ordinal">{t('ลำดับ', 'No.')}</span>
              <div>
                {t('ชื่อ-นามสกุล', 'Worker name')}
                <span className="name-hint">{t('กดชื่อเพื่อดูประวัติ', 'Select to see history')}</span>
              </div>
              <div className="position">{t('ตำแหน่ง', 'Position')}</div>
              <SortButton field="daily" sort={sort} setSort={setSort}>
                <span>{t('วันนี้', 'Today')}</span>
              </SortButton>
              <SortButton field="total" sort={sort} setSort={setSort}>
                <span>{t('สะสม', 'Total')}</span>
              </SortButton>
            </div>
            {filtered.map((w) => {
              const name = w.name || t('พนักงาน ', 'Worker ') + num(w.number)
              const label = t('บันทึกข้อผิดพลาดของ ', 'Record an error for ') + name
              return (
                <article className="public-row" key={w.number}>
                  <span className="ordinal">{num(w.number)}</span>
                  <button
                    type="button"
                    className="numbered"
                    aria-haspopup="dialog"
                    aria-label={t('ดูประวัติของ ', 'View history for ') + name}
                    onClick={() => setPerson(w)}
                  >
                    <Avatar name={w.name} number={w.number} />
                    <span className="identity">
                      <span className="full-name">
                        {name.split(/\s+/).map((part, i) => (
                          <Fragment key={i}>
                            {i > 0 && ' '}
                            <span>{part}</span>
                          </Fragment>
                        ))}
                      </span>
                      <small>{displayRole(w.role, t)}</small>
                    </span>
                    <ChevronRight />
                  </button>
                  <div className="position">{displayRole(w.role, t)}</div>
                  <div className={'day-value' + (w.daily ? ' flagged' : '')}>
                    {w.daily ? <CircleAlert /> : <CircleCheck />}
                    <strong>{w.daily}</strong>
                    <span>{t('ครั้ง', w.daily === 1 ? 'error' : 'errors')}</span>
                  </div>
                  <div className="lifetime">
                    <strong>{w.total}</strong>
                    <span>{t('ครั้ง', w.total === 1 ? 'error' : 'errors')}</span>
                  </div>
                  <a
                    className="row-edit"
                    href={edit + '&worker=' + w.number}
                    title={label}
                    aria-label={label}
                  >
                    <PencilLine />
                  </a>
                </article>
              )
            })}
            {!filtered.length && (
              <div className="empty">
                <SearchX />
                <strong>{t('ไม่พบพนักงาน', 'No matching workers')}</strong>
                {selected && (
                  <button className="text-btn" onClick={clearFilters}>
                    <RotateCcw />
                    {t('แสดงทุกคน', 'Show everyone')}
                  </button>
                )}
              </div>
            )}
            <div className="panel-foot">
              <span>
                {t('แสดง', 'Showing')} {filtered.length} {t('จาก', 'of')} {workers.length}{' '}
                {t('คน', 'workers')}
              </span>
              <span>
                <LockKeyhole />
                {t('ใช้รหัสผ่านเพื่อแก้ไขข้อมูล', 'Editing requires a password')}
              </span>
            </div>
          </section>
        )}
      </main>
      {person && <HistoryDialog worker={person} t={t} close={() => setPerson(null)} edit={edit} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Viewer />)
