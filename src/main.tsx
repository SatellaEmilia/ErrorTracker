import { createRoot } from 'react-dom/client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { CalendarDays, Globe, LockKeyhole, Eye, RefreshCw, Search, Check } from 'lucide-react'
import '@fontsource-variable/noto-sans-thai/index.css'
import './style.css'
import './viewer.css'
import { formatDay, type Text } from './model'
import { Stats, SortButton, type Sort } from './Controls'
import type { Totals } from './journal'

const ownerSite = 'https://errortracker-owner.emiliabluuu.chatgpt.site'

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
  const [query, setQuery] = useState('')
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
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])
  useEffect(() => {
    document.title = 'ErrorTracker · ' + t('ยอดรวมข้อผิดพลาด', 'Error totals')
    document.documentElement.lang = english ? 'en' : 'th'
    try {
      localStorage.setItem('worker-tally.lang', english ? 'en' : 'th')
    } catch {
      /* optional */
    }
  }, [english])
  const num = (n: number) => String(n).padStart(2, '0')
  const workers = data?.workers || []
  const filtered = workers.filter((w) => num(w.number).includes(query.trim().replace(/^#/, '')))
  if (sort) filtered.sort((a, b) => (a[sort.key] - b[sort.key]) * (sort.desc ? -1 : 1))
  const search = t('ค้นหาหมายเลขพนักงาน', 'Search worker number')
  const reload = t('รีเฟรชยอดรวม', 'Refresh totals')
  return (
    <div className="viewer">
      <header>
        <div className="shell topbar">
          <div className="brand">
            <img src="./errortracker.svg" alt="" />
            ErrorTracker
          </div>
          <div className="utilities">
            <button
              className="language"
              aria-label={t('Switch to English', 'เปลี่ยนเป็นภาษาไทย')}
              onClick={() => setEnglish(!english)}
            >
              <Globe />
              {t('EN', 'ไทย')}
            </button>
            <a className="open-editor" href={ownerSite + '/?edit=' + (english ? 'en' : 'th')}>
              <LockKeyhole />
              {t('ดูชื่อและแก้ไข', 'View & edit')}
            </a>
          </div>
        </div>
      </header>
      <main className="shell">
        <div className="heading">
          <h1>{t('ยอดรวมข้อผิดพลาด', 'Error totals')}</h1>
          <span className="view-label">
            <Eye />
            {t('ดูได้เท่านั้น', 'Read only')}
          </span>
        </div>
        {failed && (
          <div className="warning" role="alert">
            {t('อัปเดตยอดรวมไม่สำเร็จ', 'Totals could not be refreshed.')}{' '}
            <button className="text-btn" onClick={refresh}>
              {t('ลองอีกครั้ง', 'Retry')}
            </button>
          </div>
        )}
        {data ? (
          <>
            <Stats
              count={workers.length}
              errors={workers.reduce((n, w) => n + w.daily, 0)}
              clear={workers.filter((w) => w.daily === 0).length}
              t={t}
            />
            <section className="panel">
              <div className="toolbar">
                <label className="search">
                  <Search />
                  <input
                    type="search"
                    inputMode="numeric"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={search}
                    aria-label={search}
                  />
                </label>
                <span className="day">
                  <CalendarDays />
                  {formatDay(data.day, t)} · ICT
                </span>
                <button
                  className="icon-btn"
                  title={reload}
                  aria-label={reload}
                  onClick={refresh}
                  disabled={loading}
                >
                  <RefreshCw />
                </button>
              </div>
              <div className="public-row table-head">
                <div>{t('พนักงาน', 'Worker')}</div>
                <div className="visual-count">{t('ข้อผิดพลาดวันนี้', 'Today’s errors')}</div>
                <SortButton field="daily" sort={sort} setSort={setSort}>
                  {t('วันนี้', 'Today')}
                </SortButton>
                <SortButton field="total" sort={sort} setSort={setSort}>
                  {t('สะสม', 'All time')}
                </SortButton>
              </div>
              {filtered.map((w) => (
                <article className="public-row" key={w.number}>
                  <div className="numbered">
                    <span>{num(w.number)}</span>
                    {t('พนักงาน', 'Worker')} {num(w.number)}
                  </div>
                  <div className="visual-count" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, i) => (
                      <span key={i} className={i < w.daily ? 'on' : ''}>
                        {i < w.daily && <Check />}
                      </span>
                    ))}
                    {w.daily > 5 && <small>+{w.daily - 5}</small>}
                  </div>
                  <div className="count daily-count">
                    <span className={w.daily ? 'has-entries' : ''}>{w.daily}</span>
                  </div>
                  <div className="count">{w.total}</div>
                </article>
              ))}
              {!filtered.length && <div className="empty">{t('ไม่พบพนักงาน', 'No workers found')}</div>}
            </section>
          </>
        ) : (
          !failed && (
            <div className="empty" role="status">
              {t('กำลังโหลดยอดรวม…', 'Loading totals…')}
            </div>
          )
        )}
        <footer>
          <LockKeyhole />
          {t('เฉพาะเจ้าของดูชื่อและแก้ไขข้อมูลได้', 'Only the owner can view names and edit records.')}
        </footer>
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Viewer />)
