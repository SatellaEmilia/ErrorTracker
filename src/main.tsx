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
import './reports.css'
import { displayRole, formatDay, type Text } from './model'
import { Stats, SortButton, Filters, Modal, type Sort } from './Controls'
import { Avatar } from './Art'
import {
  validPeriod,
  type Totals,
  type PublicRow,
  type PublicHistory,
  type PeriodReport,
  type ReportRow,
} from './journal'
import { ReportNavigation, PeriodPicker, MonthChart, periodLabel } from './Reports'

const ownerSite = 'https://errortracker-owner.emiliabluuu.chatgpt.site'
const num = (n: number) => String(n).padStart(2, '0')
type WorkerRow = PublicRow | ReportRow
const count = (w: WorkerRow) => ('count' in w ? w.count : w.daily)
const bangkokDay = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
function currentPeriod() {
  const value = window.location.hash.slice(1)
  const today = bangkokDay()
  if (value === 'monthly') return today.slice(0, 7)
  if (value === 'yearly') return today.slice(0, 4)
  return validPeriod(value, today) ? value : ''
}

function HistoryDialog({
  worker,
  t,
  close,
  edit,
  period,
}: {
  worker: WorkerRow
  period: string
  t: Text
  close: () => void
  edit: string
}) {
  const [data, setData] = useState<PublicHistory | null>('items' in worker ? worker : null)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [limit, setLimit] = useState(20)
  useEffect(() => {
    if ('items' in worker) return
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
  }, [attempt, worker])
  const total = 'count' in worker ? worker.count : worker.total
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
      {period && (
        <div className="period-caption">
          <CalendarDays />
          {periodLabel(period, t)}
          <strong>
            {total} {t('ครั้ง', total === 1 ? 'error' : 'errors')}
          </strong>
        </div>
      )}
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
          {total
            ? t('ยังไม่มีเหตุผลที่เปิดเผย', 'No public reasons yet')
            : period
              ? t('ไม่มีข้อผิดพลาดในช่วงนี้', 'No errors in this period')
              : t('ยังไม่มีข้อผิดพลาดที่บันทึกไว้', 'No errors recorded yet')}
        </div>
      ) : (
        <>
          <div className="history-caption">
            {t('เหตุผลที่บันทึกไว้', 'Recorded reasons')} ({data.items.length}){' '}
            <span>{t('ล่าสุดก่อน', 'Newest first')}</span>
          </div>
          {total > data.items.length && (
            <small className="muted">
              {total - data.items.length}
              {t(' รายการไม่มีเหตุผลสาธารณะ', ' without a public reason')}
            </small>
          )}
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
        {(!('archived' in worker) || !worker.archived) && (
          <a className="open-editor" href={edit + '&worker=' + worker.number}>
            <LockKeyhole />
            {t('แก้ไขข้อมูล', 'Edit')}
          </a>
        )}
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
  const [period, setPeriod] = useState(currentPeriod)
  const [snapshot, setData] = useState<Totals | PeriodReport | null>(null)
  const data = snapshot && ('period' in snapshot ? snapshot.period : '') === period ? snapshot : null
  const today = snapshot?.day || bangkokDay()
  const title =
    period.length === 4
      ? t('สรุปรายปี', 'Yearly summary')
      : period
        ? t('สรุปรายเดือน', 'Monthly summary')
        : t('ภาพรวมวันนี้', 'Today’s overview')
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [updated, setUpdated] = useState<Date | null>(null)
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [person, setPerson] = useState<WorkerRow | null>(null)
  const [sort, setSort] = useState<Sort>(null)
  const request = useRef<AbortController | null>(null)
  const change = (value: string) => {
    if (value !== period) window.location.hash = value
  }
  useEffect(() => {
    const update = () => {
      setPerson(null)
      setPeriod(currentPeriod())
      setSort((prev) => (prev?.key === 'total' ? null : prev))
      setFailed(false)
      setUpdated(null)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const refresh = useCallback(async () => {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    try {
      const res = await fetch(ownerSite + (period ? '/api/report?period=' + period : '/api/totals'), {
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
      })
      if (!res.ok) throw Error()
      const json = (await res.json()) as Totals | PeriodReport
      if (controller.signal.aborted) return
      if (!Array.isArray(json.workers) || !json.day || ('period' in json ? json.period : '') !== period)
        throw Error()
      setData(json)
      if (window.location.hash === '#monthly' || window.location.hash === '#yearly') {
        const current = json.day.slice(0, period.length)
        if (current !== period) setPeriod(current)
      }
      setUpdated(new Date())
      setFailed(false)
    } catch {
      if (!controller.signal.aborted) setFailed(true)
    } finally {
      if (request.current === controller) {
        setLoading(false)
        request.current = null
      }
    }
  }, [period])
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
      request.current?.abort()
      request.current = null
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', show)
    }
  }, [refresh])
  useEffect(() => {
    document.title = 'ErrorTracker · ' + title + (period ? ' · ' + periodLabel(period, t) : '')
    document.documentElement.lang = english ? 'en' : 'th'
    try {
      localStorage.setItem('worker-tally.lang', english ? 'en' : 'th')
    } catch {
      /* optional */
    }
  }, [english, title, period])
  const clearFilters = () => {
    setQuery('')
    setRole('')
    setStatus('')
  }
  const workers: WorkerRow[] = data?.workers || []
  const term = query.trim().toLowerCase()
  const filtered = workers.filter((w) => {
    if (role && w.role !== role.trim()) return false
    if ((status === 'errors' && !count(w)) || (status === 'clear' && count(w))) return false
    if (/^#\d+$/.test(term)) return w.number === Number(term.slice(1))
    return [num(w.number), w.name, w.role, displayRole(w.role, t)].some((item) =>
      item?.toLowerCase().includes(term),
    )
  })
  if (sort) {
    const value = (w: WorkerRow) => (sort.key === 'total' && 'total' in w ? w.total : count(w))
    filtered.sort((a, b) => (value(a) - value(b)) * (sort.desc ? -1 : 1))
  }
  const edit = ownerSite + '/?edit=' + (english ? 'en' : 'th')
  const reload = t('รีเฟรชยอดรวม', 'Refresh totals')
  const currentTime = updated?.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
  })
  const when =
    !period &&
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
          <ReportNavigation {...{ period, today, change, t }} />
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
        <section
          className={'overview' + (period ? ' period-overview' : '')}
          aria-label={t('สรุปข้อผิดพลาด', 'Error summary')}
        >
          <div className="landscape" aria-hidden="true" />
          <div className="overview-heading">
            <h1>{title}</h1>
            {period && (
              <PeriodPicker
                {...{ period, today, change, t }}
                firstYear={
                  snapshot && 'firstYear' in snapshot ? snapshot.firstYear : Number(today.slice(0, 4))
                }
              />
            )}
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
              errors={workers.reduce((n, w) => n + count(w), 0)}
              clear={workers.filter((w) => !count(w)).length}
              t={t}
              today={!period}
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
        {data && 'months' in data && data.months && (
          <MonthChart {...{ period, today, change, t }} months={data.months} />
        )}
        {data && (
          <section
            className={'panel roster' + (period ? ' period-roster' : '')}
            aria-labelledby="roster-title"
          >
            <div className="toolbar">
              <div className="toolbar-heading">
                <h2 id="roster-title">
                  {period ? t('สรุปรายคน', 'By worker') : t('รายชื่อพนักงาน', 'Workers')}{' '}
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
                    aria-label={t('กรองตามสถานะ', 'Filter by status')}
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
                <span>{period ? t('จำนวนครั้ง', 'Errors') : t('วันนี้', 'Today')}</span>
              </SortButton>
              {period ? (
                <div className="reason-column">{t('เหตุผลล่าสุด', 'Latest reason')}</div>
              ) : (
                <SortButton field="total" sort={sort} setSort={setSort}>
                  <span>{t('สะสม', 'Total')}</span>
                </SortButton>
              )}
            </div>
            {filtered.map((w) => {
              const name = w.name || t('พนักงาน ', 'Worker ') + num(w.number)
              const label = t('บันทึกข้อผิดพลาดของ ', 'Record an error for ') + name
              const errors = count(w)
              const openHistory = () => setPerson(w)
              const historyLabel = t('ดูประวัติของ ', 'View history for ') + name
              return (
                <article className="public-row" key={w.number}>
                  <span className="ordinal">{num(w.number)}</span>
                  <button
                    type="button"
                    className="numbered"
                    aria-haspopup="dialog"
                    aria-label={historyLabel}
                    onClick={openHistory}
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
                      {'archived' in w && w.archived && (
                        <span className="archive-label">{t('จัดเก็บ', 'Archived')}</span>
                      )}
                      <small>{displayRole(w.role, t)}</small>
                    </span>
                    <ChevronRight />
                  </button>
                  <div className="position">{displayRole(w.role, t)}</div>
                  <button
                    className={'day-value' + (errors ? ' flagged' : '')}
                    aria-haspopup="dialog"
                    aria-label={name + ' · ' + errors + t(' ครั้ง', errors === 1 ? ' error' : ' errors')}
                    onClick={openHistory}
                  >
                    {errors ? <CircleAlert /> : <CircleCheck />}
                    <strong>{errors}</strong>
                    <span>{t('ครั้ง', errors === 1 ? 'error' : 'errors')}</span>
                  </button>
                  {'items' in w ? (
                    errors ? (
                      <button className="latest-reason" onClick={openHistory} aria-haspopup="dialog">
                        <span>{w.items[0]?.reason || t('ไม่มีเหตุผลสาธารณะ', 'No public reason')}</span>
                        {w.items.length > 1 && <small>+{w.items.length - 1}</small>}
                      </button>
                    ) : (
                      <span className="reason-column muted">—</span>
                    )
                  ) : (
                    <div className="lifetime">
                      <strong>{w.total}</strong>
                      <span>{t('ครั้ง', w.total === 1 ? 'error' : 'errors')}</span>
                    </div>
                  )}
                  {'items' in w ? (
                    <button
                      className="row-edit"
                      onClick={openHistory}
                      aria-label={t('ดูรายละเอียดของ ', 'See details for ') + name}
                    >
                      <ChevronRight />
                    </button>
                  ) : (
                    <a
                      className="row-edit"
                      href={edit + '&worker=' + w.number}
                      title={label}
                      aria-label={label}
                    >
                      <PencilLine />
                    </a>
                  )}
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
      {person && (
        <HistoryDialog worker={person} t={t} period={period} close={() => setPerson(null)} edit={edit} />
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Viewer />)
