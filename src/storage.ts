import { useEffect, useState, useRef } from 'react'
import type { Book } from './model'
import type { Intent } from './journal'
type State = { version: number; book: Book }
const empty: State = { version: -1, book: { type: 'errortracker-backup-v1', workers: [], entries: [] } }
const post = (version: number, action: Intent, book?: Book) =>
  fetch('/api/book', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-ErrorTracker': 'save' },
    body: JSON.stringify({ version, action, book }),
    redirect: 'error',
  })

export function useBook() {
  const [state, setState] = useState<State>(empty)
  const [failure, setFailure] = useState<'' | 'conflict' | 'write' | 'size' | 'reason'>('')
  const [problem, setProblem] = useState(false)
  const [saving, setSaving] = useState(false)
  const locked = useRef(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    async function start() {
      const read = async () => {
        const res = await fetch('/api/book', { cache: 'no-store', redirect: 'error' })
        if (!res.ok) throw Error()
        return (await res.json()) as State
      }
      let next = await read()
      if (!next.version && active) {
        const result = await post(0, 'initialize')
        if (result.status === 409) next = await read()
        else if (!result.ok) throw Error()
        else next = await result.json()
      }
      if (active) setState(next)
    }
    start().catch(() => {
      if (active) setProblem(true)
    })
    // Recheck access before displaying a cached editor or after another tab locks.
    function checkSession(e: PageTransitionEvent) {
      if (e.persisted) location.reload()
    }
    function checkLock(e: StorageEvent) {
      if (e.key === 'errortracker.lock')
        location.replace('https://satellaemilia.github.io/ErrorTracker/')
    }
    window.addEventListener('pageshow', checkSession)
    window.addEventListener('storage', checkLock)
    return () => {
      active = false
      window.removeEventListener('pageshow', checkSession)
      window.removeEventListener('storage', checkLock)
    }
  }, [revision])
  async function save(book: Book, action: Intent = 'edit') {
    if (locked.current || state.version < 1 || problem) return false
    locked.current = true
    setSaving(true)
    try {
      const res = await post(state.version, action, book)
      if (res.status === 409) {
        setState(empty)
        setFailure('conflict')
        setRevision((n) => n + 1)
        return false
      }
      if (res.status === 401 || res.status === 403) {
        setState(empty)
        setProblem(true)
        return false
      }
      if (res.status === 422) {
        setFailure('reason')
        return false
      }
      if (res.status === 413) {
        setFailure('size')
        return false
      }
      if (!res.ok) throw Error()
      setState(await res.json())
      setFailure('')
      return true
    } catch {
      setFailure('write')
      return false
    } finally {
      locked.current = false
      setSaving(false)
    }
  }
  return { book: state.book, loading: state.version < 1, saving, problem, save, failure, revision }
}
