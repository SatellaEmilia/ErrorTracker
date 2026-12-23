'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Globe, ArrowLeft, Eye, EyeOff, LockKeyhole, LockKeyholeOpen } from 'lucide-react'

export default function Unlock({ english, target }: { english: boolean; target?: number }) {
  const [en, setEn] = useState(english)
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const t = (th: string, english: string) => (en ? english : th)
  const show = visible ? t('ซ่อนรหัสผ่าน', 'Hide password') : t('แสดงรหัสผ่าน', 'Show password')
  useEffect(() => {
    setReady(true)
    document.documentElement.lang = en ? 'en' : 'th'
    document.title = en ? 'ErrorTracker · Unlock editing' : 'ErrorTracker · ปลดล็อกการแก้ไข'
  }, [en])
  async function unlock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending || !input.current?.value) return
    setPending(true)
    setError(0)
    try {
      const res = await fetch('/api/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-ErrorTracker': 'unlock' },
        body: JSON.stringify({ password: input.current.value }),
        cache: 'no-store',
        redirect: 'error',
      })
      input.current.value = ''
      setVisible(false)
      if (res.status === 204) {
        try {
          localStorage.setItem('worker-tally.lang', en ? 'en' : 'th')
        } catch {
          /* optional */
        }
        location.replace(target ? '/?worker=' + target : '/')
        return
      }
      setError(res.status)
    } catch {
      setError(503)
    }
    setPending(false)
    input.current?.focus()
  }
  return (
    <div className="unlock">
      <header>
        <div className="shell topbar">
          <a className="brand" href="https://satellaemilia.github.io/ErrorTracker/">
            <img src="/errortracker.svg" alt="" />
            ErrorTracker
          </a>
          <div className="utilities">
            <button
              type="button"
              className="language"
              aria-label={t('Switch to English', 'เปลี่ยนเป็นภาษาไทย')}
              onClick={() => setEn(!en)}
            >
              <Globe />
              {t('EN', 'ไทย')}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="panel">
          <div className="unlock-art" aria-hidden="true">
            <div className="landscape" />
            <LockKeyhole />
          </div>
          <h1>{t('ปลดล็อกการแก้ไข', 'Unlock editing')}</h1>
          <p>
            {target
              ? t('แก้ไขข้อมูลพนักงานหมายเลข ', 'Editing worker ') + String(target).padStart(2, '0')
              : t(
                  'ใส่รหัสผ่านเพื่อบันทึกข้อผิดพลาดหรือแก้ไขข้อมูลพนักงาน',
                  'Enter your password to record errors or update worker details.',
                )}
          </p>
          <form method="post" onSubmit={unlock}>
            <label htmlFor="password">{t('รหัสผ่าน', 'Password')}</label>
            <div className="password-field">
              <LockKeyhole />
              <input
                id="password"
                ref={input}
                type={visible ? 'text' : 'password'}
                required
                autoComplete="current-password"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={256}
                readOnly={pending || !ready}
                aria-invalid={error === 401}
                aria-describedby={error ? 'unlock-error' : undefined}
                onChange={() => setError(0)}
              />
              <button
                type="button"
                className="icon-btn"
                title={show}
                aria-label={show}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {error !== 0 && (
              <p id="unlock-error" role="alert">
                {error === 401
                  ? t('รหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง', 'Incorrect password. Try again.')
                  : error === 429
                    ? t(
                        'ลองหลายครั้งเกินไป กรุณารอ 1 นาที',
                        'Too many attempts. Wait one minute and try again.',
                      )
                    : t('เชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง', 'Could not unlock editing. Please try again.')}
              </p>
            )}
            <button className="btn primary" type="submit" disabled={pending || !ready}>
              <LockKeyholeOpen />
              {pending ? t('กำลังตรวจสอบ…', 'Checking…') : t('ปลดล็อก', 'Unlock')}
            </button>
          </form>
          <a className="text-btn" href="https://satellaemilia.github.io/ErrorTracker/">
            <ArrowLeft />
            {t('กลับไปดูยอดรวม', 'Back to totals')}
          </a>
        </section>
      </main>
    </div>
  )
}
