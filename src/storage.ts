import { useEffect, useRef, useState } from 'react'
import { initialBook, parseData, storeKey, type Book } from './model'

function readBook() {
  try {
    const raw = localStorage.getItem(storeKey)
    if (!raw) return { raw, book: initialBook(), problem: false }
    const book = parseData(raw)
    if (book.type === 'errortracker-backup-v1') return { raw, book, problem: false }
  } catch {
    /* Keep existing data untouched when the browser blocks reads or a file is damaged. */
  }
  return { raw: null, book: initialBook(), problem: true }
}

export function useBook() {
  const [state, setState] = useState(readBook)
  const [failure, setFailure] = useState<'' | 'write' | 'conflict'>('')
  const [revision, setRevision] = useState(0)
  const current = useRef(state.raw)
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if ((e.key === null || e.key === storeKey) && e.newValue !== current.current) {
        const next = readBook()
        current.current = next.raw
        setState(next)
        setRevision((n) => n + 1)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  function save(book: Book) {
    if (state.problem) return false
    try {
      if (localStorage.getItem(storeKey) !== state.raw) {
        const next = readBook()
        current.current = next.raw
        setState(next)
        setFailure('conflict')
        setRevision((n) => n + 1)
        return false
      }
      const raw = JSON.stringify(book)
      localStorage.setItem(storeKey, raw)
      current.current = raw
      setState({ book, raw, problem: false })
      setFailure('')
      return true
    } catch {
      setFailure('write')
      return false
    }
  }
  return { book: state.book, problem: state.problem, save, failure, revision }
}
