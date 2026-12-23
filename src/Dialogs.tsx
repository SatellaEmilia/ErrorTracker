import { useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronRight,
  Download,
  FileJson,
  FileSpreadsheet,
  History,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { Modal } from './Controls'
import {
  csv,
  displayName,
  displayRole,
  download,
  formatDay,
  formatTime,
  hasReason,
  localDay,
  mergeRoster,
  newEntry,
  type Book,
  type Entry,
  type Roster,
  type Text,
  type Worker,
} from './model'

export type Panel =
  | { kind: 'worker'; worker?: Worker }
  | { kind: 'record'; worker: Worker; day: string }
  | { kind: 'entry'; entry: Entry }
  | { kind: 'import'; file: Book | Roster }
  | { kind: 'export' | 'settings' | 'help' | 'invalid' }

export function Dialogs({
  panel,
  book,
  day,
  t,
  close,
  commit,
  openFile,
  showHistory,
  remove,
  visibleEntries,
}: {
  panel: Panel
  book: Book
  day: string
  t: Text
  close: () => void
  commit: (next: Book, message: string, undoable?: boolean, entry?: Entry) => void
  openFile: () => void
  showHistory: (id: string) => void
  remove: (e: Entry) => void
  visibleEntries: Entry[] | null
}) {
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [name, setName] = useState(panel.kind === 'worker' ? panel.worker?.name || '' : '')
  const [role, setRole] = useState(panel.kind === 'worker' ? panel.worker?.role || '' : '')
  const [note, setNote] = useState(panel.kind === 'entry' ? panel.entry.note : '')
  const [reason, setReason] = useState(panel.kind === 'entry' ? panel.entry.reason || '' : '')
  const mapped = new Map(book.workers.map((w) => [w.id, w]))
  const cancel = (
    <button type="button" className="btn" onClick={close}>
      {t('ยกเลิก', 'Cancel')}
    </button>
  )
  function backup() {
    download(
      'ErrorTracker-backup-' + localDay() + '.json',
      JSON.stringify(book, null, 2),
      'application/json',
    )
  }
  function exportLog() {
    const output = csv([
      [
        t('วันที่', 'Date'),
        t('เวลาที่บันทึก', 'Recorded at'),
        t('พนักงาน', 'Worker'),
        t('ตำแหน่ง', 'Position'),
        t('เหตุผลที่ทุกคนเห็น', 'Public reason'),
        t('หมายเหตุส่วนตัว', 'Private note'),
      ],
      ...(visibleEntries || book.entries).map((e) => {
        const worker = mapped.get(e.worker)!
        return [
          e.day,
          localDay(new Date(e.created)) + ' ' + formatTime(e.created),
          displayName(worker, t),
          displayRole(worker.role, t),
          e.reason || '',
          e.note,
        ]
      }),
    ])
    download('ErrorTracker-history-' + localDay() + '.csv', output, 'text/csv;charset=utf-8')
    close()
  }
  function exportSummary() {
    const selected = visibleEntries || book.entries.filter((e) => e.day === day)
    const numbers = new Map<string, number>()
    for (const entry of selected) numbers.set(entry.worker, (numbers.get(entry.worker) || 0) + 1)
    const output = csv([
      [t('พนักงาน', 'Worker'), t('ตำแหน่ง', 'Position'), t('ข้อผิดพลาด', 'Errors')],
      ...book.workers
        .filter((w) => numbers.has(w.id) || (!visibleEntries && !w.archived))
        .map((w) => [displayName(w, t), displayRole(w.role, t), numbers.get(w.id) || 0]),
    ])
    download(
      'ErrorTracker-summary-' + (visibleEntries ? 'history' : day) + '.csv',
      output,
      'text/csv;charset=utf-8',
    )
    close()
  }

  const modal = (title: string, content: React.ReactNode) => (
    <Modal title={title} t={t} close={close}>
      {content}
    </Modal>
  )
  const action = (Icon: typeof Download, title: string, subtitle: string, click: () => void) => (
    <button type="button" className="action-row" onClick={click}>
      <Icon />
      <span>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>
      <ChevronRight />
    </button>
  )
  if (panel.kind === 'worker') {
    const w = panel.worker
    if (w && confirmArchive) {
      return modal(
        t('จัดเก็บพนักงาน', 'Archive worker'),
        <>
          <p>{displayName(w, t)}</p>
          <p>
            {t(
              'ชื่อจะถูกซ่อนจากหน้าบันทึก ประวัติเดิมยังอยู่ และเรียกคืนได้ในการตั้งค่า',
              'This worker will leave the active list. Their history stays available. Restore them in Settings anytime.',
            )}
          </p>
          <div className="actions">
            {cancel}
            <button
              className="btn primary"
              onClick={() =>
                commit(
                  {
                    ...book,
                    workers: book.workers.map((item) =>
                      item.id === w.id ? { ...item, archived: true } : item,
                    ),
                  },
                  t('จัดเก็บแล้ว', 'Worker archived'),
                  true,
                )
              }
            >
              {t('ยืนยัน', 'Confirm')}
            </button>
          </div>
        </>,
      )
    }
    return modal(
      w ? t('ข้อมูลพนักงาน', 'Worker details') : t('เพิ่มพนักงาน', 'Add worker'),
      <>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const worker = { id: w?.id ?? crypto.randomUUID(), name: name.trim(), role: role.trim() }
            const workers = w
              ? book.workers.map((item) => (item.id === w.id ? worker : item))
              : [...book.workers, worker]
            commit(
              { ...book, workers },
              w ? t('บันทึกข้อมูลแล้ว', 'Worker updated') : t('เพิ่มพนักงานแล้ว', 'Worker added'),
              true,
            )
          }}
        >
          <label>
            {t('ชื่อ-สกุล', 'Name')}
            <input
              autoFocus
              autoComplete="off"
              maxLength={100}
              required={!!w?.name || !w}
              placeholder={w ? displayName(w, t) : t('ชื่อพนักงาน', 'Worker name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            {t('ตำแหน่ง', 'Position')}
            <input
              list="role-list"
              autoComplete="off"
              maxLength={60}
              value={role}
              placeholder={t('ไม่ระบุ', 'Unspecified')}
              onChange={(e) => setRole(e.target.value)}
            />
          </label>
          <datalist id="role-list">
            {[...new Set(book.workers.map((w) => w.role).filter(Boolean))].map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
          <div className="actions">
            {cancel}
            <button className="btn primary" type="submit" disabled={!name.trim() && (!w || !!w.name)}>
              <Check />
              {t('บันทึก', 'Save')}
            </button>
          </div>
        </form>
        {w && (
          <div className="extra-actions">
            <button className="text-btn" onClick={() => showHistory(w.id)}>
              <History />
              {t('ดูประวัติ', 'View history')}
            </button>
            <button className="text-btn muted" onClick={() => setConfirmArchive(true)}>
              <Archive />
              {t('จัดเก็บพนักงาน', 'Archive worker')}
            </button>
          </div>
        )}
      </>,
    )
  }
  if (panel.kind === 'entry' || panel.kind === 'record') {
    const entry = panel.kind === 'entry' ? panel.entry : null
    const worker = panel.kind === 'record' ? panel.worker : mapped.get(panel.entry.worker)!
    const selectedDay = panel.kind === 'record' ? panel.day : panel.entry.day
    return modal(
      entry ? t('รายละเอียดข้อผิดพลาด', 'Error details') : t('บันทึกข้อผิดพลาด', 'Record an error'),
      <>
        <p className="record-for">
          <strong>{displayName(worker, t)}</strong>
          {formatDay(selectedDay, t)}
          {entry && ' · ' + formatTime(entry.created)}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!hasReason(reason)) return
            if (!entry) {
              const added = { ...newEntry(worker.id, selectedDay, reason), note: note.trim() }
              commit(
                { ...book, entries: [...book.entries, added] },
                displayName(worker, t) + '  +1',
                true,
                added,
              )
            } else {
              const entries = book.entries.map((item) =>
                item.id === entry.id ? { ...item, reason: reason.trim(), note: note.trim() } : item,
              )
              commit({ ...book, entries }, t('บันทึกข้อมูลแล้ว', 'Changes saved'), true)
            }
          }}
        >
          <label htmlFor="reason">
            <span className="reason-heading">
              {t('เหตุผลที่ทุกคนเห็น', 'Public reason')} <small>{t('จำเป็น', 'Required')}</small>
            </span>
            <textarea
              id="reason"
              autoFocus
              required
              maxLength={500}
              value={reason}
              rows={4}
              placeholder={t('เช่น ใช้แบบฉบับเก่า ทำให้ขนาดชิ้นงานผิด', 'Describe what happened and why.')}
              onChange={(e) => setReason(e.target.value)}
            />
            <span className="reason-info">
              <span>
                {t('แสดงบนหน้าเว็บ กรุณาเลี่ยงข้อมูลส่วนตัว', 'Visible to everyone. Omit personal details.')}
              </span>
              <span>{reason.length}/500</span>
            </span>
          </label>
          <details className="private-details" open={!!entry?.note}>
            <summary>{t('หมายเหตุส่วนตัว (ถ้ามี)', 'Private note (optional)')}</summary>
            <label>
              {t('เห็นเฉพาะผู้ที่ปลดล็อกแล้ว', 'Only visible after unlocking')}
              <textarea
                id="private-note"
                rows={2}
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </details>
          <div className="actions">
            {entry && (
              <button className="text-btn muted push-left" type="button" onClick={() => remove(entry)}>
                <Trash2 />
                {t('ลบรายการ', 'Delete')}
              </button>
            )}
            {cancel}
            <button type="submit" className="btn primary" disabled={!hasReason(reason)}>
              <Check /> {t('บันทึก', 'Save')}
            </button>
          </div>
        </form>
      </>,
    )
  }
  if (panel.kind === 'import') {
    const file = panel.file
    const restoring = file.type === 'errortracker-backup-v1'
    return modal(
      restoring ? t('กู้คืนข้อมูล', 'Restore backup') : t('นำเข้ารายชื่อ', 'Import roster'),
      <>
        <p>
          {restoring
            ? t(
                'ไฟล์นี้จะแทนที่รายชื่อและข้อผิดพลาดบนเซิร์ฟเวอร์ ทุกคนจะเห็นเหตุผลที่นำเข้า หมายเหตุและประวัติการเปลี่ยนแปลงยังเป็นส่วนตัว',
                'This replaces the saved workers and errors. Imported reasons will be public. Private notes and the change log stay private.',
              )
            : t(
                'อัปเดตชื่อและตำแหน่งตามรหัสพนักงาน โดยเก็บประวัติเดิมไว้ ตรวจสอบลำดับก่อนยืนยัน',
                'Names and positions will be matched by worker ID. Counts stay intact. Check the order before confirming.',
              )}
        </p>
        <strong>
          {file.workers.length} {t('คน', 'workers')}
          {restoring ? ' · ' + file.entries.length + ' ' + t('รายการ', 'entries') : ''}
        </strong>
        <ol className="preview-list">
          {file.workers.map((w) => (
            <li key={w.id}>
              {displayName(w, t)} <small>{displayRole(w.role, t)}</small>
            </li>
          ))}
        </ol>
        {restoring && (
          <button className="text-btn" onClick={backup}>
            <Download />
            {t('สำรองข้อมูลเดิมก่อน', 'Back up current data first')}
          </button>
        )}
        <div className="actions">
          {cancel}
          <button
            className="btn primary"
            onClick={() =>
              commit(
                restoring ? file : mergeRoster(book, file),
                t('นำเข้าข้อมูลแล้ว', 'Import complete'),
                true,
              )
            }
          >
            {restoring ? t('แทนที่ข้อมูล', 'Replace data') : t('ยืนยันการนำเข้า', 'Confirm import')}
          </button>
        </div>
      </>,
    )
  }
  if (panel.kind === 'invalid')
    return modal(
      t('นำเข้าไม่สำเร็จ', 'Import failed'),
      <p>
        {t(
          'เลือกไฟล์ JSON รายชื่อหรือข้อมูลสำรองของ ErrorTracker ข้อมูลเดิมยังอยู่ครบ',
          'Choose a valid ErrorTracker JSON roster or backup. Your current data is unchanged.',
        )}
      </p>,
    )
  if (panel.kind === 'help')
    return modal(
      t('วิธีบันทึก', 'How to record an error'),
      <>
        <p>
          {t(
            'กดช่องว่างหรือปุ่มบวกในแถวของพนักงาน ระบุเหตุผลแล้วกดบันทึก ยอดจะเพิ่มครั้งละ 1 รายการ',
            'Tap an empty box or the plus button. Enter a reason and select Save to add one error.',
          )}
        </p>
        <p>
          {t(
            'กดชื่อเพื่อดูประวัติรายคน กดเครื่องหมายถูกเพื่อดูเหตุผล แก้ไข เพิ่มหมายเหตุส่วนตัว หรือลบรายการ',
            'Select a worker’s name for their history. Tap a check to see or edit the reason, add a private note or remove the entry.',
          )}
        </p>
        <p>
          {t(
            'ยอดรวมด้านบนเป็นของวันที่เลือก ส่วนยอดสะสมรวมทุกวัน',
            'The cards show the selected day. All-time counts include every date.',
          )}
        </p>
      </>,
    )
  if (panel.kind === 'export')
    return modal(
      t('ส่งออกข้อมูล', 'Export data'),
      <>
        {action(
          FileSpreadsheet,
          t('สรุปรายคน (CSV)', 'Worker totals (CSV)'),
          visibleEntries
            ? t('เฉพาะรายการที่แสดงในประวัติ', 'Matching history entries')
            : formatDay(day, t) + ' · ' + t('พนักงานทุกคน', 'All workers'),
          exportSummary,
        )}
        {action(
          History,
          t('ประวัติข้อผิดพลาด (CSV)', 'Error history (CSV)'),
          visibleEntries
            ? t('ตามตัวกรองปัจจุบัน', 'Matches the current filters')
            : t('ทุกรายการ ทุกวัน พร้อมหมายเหตุ', 'All dates, including notes'),
          exportLog,
        )}
        {action(
          FileJson,
          t('สำรองข้อมูล (JSON)', 'Back up data (JSON)'),
          t('รวมรายชื่อและประวัติทั้งหมด', 'All workers and entries'),
          () => {
            backup()
            close()
          },
        )}
      </>,
    )
  const archived = book.workers.filter((w) => w.archived)
  return modal(
    t('การตั้งค่า', 'Settings'),
    <>
      <p className="local-note">
        <ShieldCheck />
        {t(
          'ทุกคนดูชื่อ ตำแหน่ง ยอดข้อผิดพลาด และเหตุผลที่บันทึกใหม่ได้ เฉพาะผู้ที่ปลดล็อกแล้วเท่านั้นที่แก้ไขข้อมูล ดูหมายเหตุส่วนตัว และดูประวัติการเปลี่ยนแปลงได้',
          'Names, positions, totals and new reasons are public. Unlock the editor to make changes and view private notes or the change log.',
        )}
      </p>
      {action(
        Upload,
        t('นำเข้ารายชื่อหรือกู้คืนข้อมูล', 'Import roster or restore backup'),
        t('เลือกไฟล์ JSON ของ ErrorTracker', 'Choose an ErrorTracker JSON file'),
        openFile,
      )}
      {action(
        FileJson,
        t('สำรองข้อมูล (JSON)', 'Back up data (JSON)'),
        t('รวมรายชื่อและประวัติทั้งหมด', 'All workers and entries'),
        backup,
      )}
      {archived.length > 0 && (
        <>
          <h3>{t('พนักงานที่จัดเก็บ', 'Archived workers')}</h3>
          {archived.map((w) => (
            <div className="archived" key={w.id}>
              {displayName(w, t)}
              <button
                className="text-btn"
                onClick={() =>
                  commit(
                    {
                      ...book,
                      workers: book.workers.map((item) =>
                        w.id === item.id ? { ...w, archived: false } : item,
                      ),
                    },
                    t('คืนรายชื่อแล้ว', 'Worker restored'),
                    true,
                  )
                }
              >
                <ArchiveRestore />
                {t('เรียกคืน', 'Restore')}
              </button>
            </div>
          ))}
        </>
      )}
    </>,
  )
}
