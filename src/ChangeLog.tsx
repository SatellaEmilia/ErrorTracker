import { useEffect, useState } from 'react'
import { ScrollText, Clock3, ChevronDown, UserRound } from 'lucide-react'
import type { Difference, JournalItem } from './journal'
import { formatDay, displayRole, type Text, type Entry, type Worker } from './model'

function describe(d: Difference, t: Text) {
  if (d.subject === 'error') {
    if (!d.before) return t('เพิ่มข้อผิดพลาด', 'Added error')
    if (!d.after) return t('ลบข้อผิดพลาด', 'Removed error')
    return t('แก้ไขข้อผิดพลาด', 'Edited error')
  }
  if (!d.before) return t('เพิ่มพนักงาน', 'Added worker')
  if (!d.after) return t('นำพนักงานออก', 'Removed worker')
  if ('name' in d.before && 'name' in d.after && !!d.before.archived !== !!d.after.archived)
    return d.after.archived ? t('จัดเก็บพนักงาน', 'Archived worker') : t('คืนรายชื่อ', 'Restored worker')
  return t('แก้ไขพนักงาน', 'Edited worker')
}
function Detail({
  item,
  person,
  number,
  t,
}: {
  item?: Worker | Entry
  person?: string
  number?: number
  t: Text
}) {
  if (!item) return <span>—</span>
  return (
    <span>
      {number ? '#' + String(number).padStart(2, '0') + ' · ' : ''}
      {person}
      {'name' in item ? (
        <>
          {' '}
          · {displayRole(item.role, t)}
          {item.archived ? t(' (จัดเก็บ)', ' (Archived)') : ''}
        </>
      ) : (
        <>
          {' '}
          · {formatDay(item.day, t)} ·{' '}
          {new Date(item.created).toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok' })}
          <br />
          {item.reason || t('ไม่ได้ระบุเหตุผล', 'No reason recorded')}
          {item.note && (
            <>
              <br />
              {t('หมายเหตุส่วนตัว', 'Private note')} · {item.note}
            </>
          )}
        </>
      )}
    </span>
  )
}

export function ChangeLog({ t }: { t: Text }) {
  const [items, setItems] = useState<JournalItem[]>([])
  const [more, setMore] = useState(false)
  const [cursor, setCursor] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    fetch('/api/changes' + (cursor ? '?before=' + cursor : ''), {
      signal: ctrl.signal,
      cache: 'no-store',
      redirect: 'error',
    })
      .then((res) => {
        if (!res.ok) throw Error()
        return res.json() as Promise<{ items: JournalItem[]; more: boolean }>
      })
      .then((data) => {
        if (!ctrl.signal.aborted) {
          setItems((old) => (cursor ? [...old, ...data.items] : data.items))
          setMore(data.more)
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true)
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false)
      })
    return () => ctrl.abort()
  }, [cursor])
  const labels = {
    initialize: t('ตั้งค่ารายชื่อ', 'Initialized roster'),
    undo: t('เลิกทำ', 'Undo'),
    restore: t('กู้คืนข้อมูล', 'Restored backup'),
    import: t('นำเข้ารายชื่อ', 'Imported roster'),
    edit: t('แก้ไขข้อมูล', 'Updated records'),
  }
  return (
    <section className="panel journal">
      <div className="journal-intro">
        <ScrollText />
        {t(
          'เฉพาะเจ้าของ · กดแต่ละรายการเพื่อดูค่าก่อนและหลังแก้ไข',
          'Owner only · Select a change to see before and after values',
        )}
      </div>
      {items.map((row) => {
        const first = row.changes[0]
        const label = row.action === 'edit' && first ? describe(first, t) : labels[row.action]
        return (
          <details key={row.version}>
            <summary>
              <span className="version">#{row.version}</span>
              <div className="journal-name">
                <strong>{label}</strong>{' '}
                {row.changes.length === 1
                  ? first.person
                  : row.changes.length + ' ' + t('รายการ', 'changes')}
              </div>
              <span>
                <UserRound />
                {row.actor === 'Owner' ? t('เจ้าของ', 'Owner') : row.actor}
              </span>
              <span>
                <Clock3 />
                {new Date(row.time).toLocaleString(t('th-TH', 'en-GB'), {
                  dateStyle: 'medium',
                  timeStyle: 'medium',
                  timeZone: 'Asia/Bangkok',
                })}{' '}
                ICT
              </span>
              <ChevronDown />
            </summary>
            {row.changes.map((d, i) => (
              <div className="difference" key={i}>
                <strong>{describe(d, t)}</strong>
                <div>
                  <small>{t('ก่อนแก้ไข', 'Before')}</small>
                  <Detail item={d.before} person={d.previousPerson} number={d.previousNumber} t={t} />
                </div>
                <div>
                  <small>{t('หลังแก้ไข', 'After')}</small>
                  <Detail item={d.after} person={d.person} number={d.number} t={t} />
                </div>
              </div>
            ))}
          </details>
        )
      })}
      {failed ? (
        <p role="alert" className="warning">
          {t('โหลดไม่สำเร็จ โปรดเปิดหน้านี้ใหม่', 'Could not load changes. Reopen this page.')}
        </p>
      ) : loading ? (
        <div className="empty">{t('กำลังโหลด…', 'Loading…')}</div>
      ) : !items.length ? (
        <div className="empty">{t('ยังไม่มีการเปลี่ยนแปลง', 'No changes yet')}</div>
      ) : (
        more && (
          <button className="btn load-more" onClick={() => setCursor(items[items.length - 1].version)}>
            {t('ดูเพิ่มเติม', 'Show more')}
          </button>
        )
      )}
    </section>
  )
}
