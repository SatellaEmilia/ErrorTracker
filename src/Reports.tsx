import {
  CalendarDays,
  CalendarRange,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Text } from './model'

type PeriodProps = { period: string; today: string; change: (value: string) => void; t: Text }
const padded = (n: number) => String(n).padStart(2, '0')
const yearLabel = (year: number, t: Text) => t(String(year + 543), String(year))
const monthLabel = (month: number, t: Text, short = false) =>
  new Date(2000, month - 1, 1, 12).toLocaleDateString(t('th-TH', 'en-GB'), {
    month: short ? 'short' : 'long',
  })

export function periodLabel(period: string, t: Text) {
  const year = yearLabel(Number(period.slice(0, 4)), t)
  return period.length === 4
    ? t('ปี ', 'Year ') + year
    : monthLabel(Number(period.slice(5)), t) + ' ' + year
}

export function ReportNavigation({ period, today, change, t }: PeriodProps) {
  const year = (period || today).slice(0, 4)
  const [lastMonth, setLastMonth] = useState('')
  useEffect(() => {
    if (period.length === 7 || !period) setLastMonth(period)
  }, [period])
  const month = lastMonth.startsWith(year)
    ? lastMonth
    : year !== today.slice(0, 4)
      ? year + '-01'
      : today.slice(0, 7)
  return (
    <nav className="report-nav" aria-label={t('ช่วงเวลาสรุปผล', 'Report period')}>
      <button aria-current={!period ? 'page' : undefined} onClick={() => change('')}>
        <CalendarDays />
        {t('วันนี้', 'Today')}
      </button>
      <button
        aria-current={period.length === 7 ? 'page' : undefined}
        onClick={() => change(period.length === 7 ? period : month)}
      >
        <CalendarRange />
        {t('รายเดือน', 'Monthly')}
      </button>
      <button aria-current={period.length === 4 ? 'page' : undefined} onClick={() => change(year)}>
        <ChartColumn />
        {t('รายปี', 'Yearly')}
      </button>
    </nav>
  )
}

export function PeriodPicker({
  period,
  today,
  change,
  t,
  firstYear,
}: PeriodProps & { firstYear: number }) {
  const year = Number(period.slice(0, 4))
  const currentYear = Number(today.slice(0, 4))
  const monthly = period.length === 7
  const month = Number(period.slice(5))
  const end = today.slice(0, period.length)
  const start = Math.min(firstYear, currentYear - 10, year)
  function step(by: number) {
    if (!monthly) return String(year + by)
    const date = new Date(year, month - 1 + by, 1, 12)
    return date.getFullYear() + '-' + padded(date.getMonth() + 1)
  }
  return (
    <div className="period-picker">
      <button
        aria-label={monthly ? t('เดือนก่อนหน้า', 'Previous month') : t('ปีก่อนหน้า', 'Previous year')}
        disabled={year === 1000 && (!monthly || month === 1)}
        onClick={() => change(step(-1))}
      >
        <ChevronLeft />
      </button>
      {monthly && (
        <label>
          <select
            aria-label={t('เลือกเดือน', 'Choose month')}
            value={period}
            onChange={(e) => change(e.target.value)}
          >
            {Array.from({ length: 12 }, (_, i) => {
              const value = year + '-' + padded(i + 1)
              return (
                <option key={value} value={value} disabled={value > end}>
                  {monthLabel(i + 1, t)}
                </option>
              )
            })}
          </select>
          <ChevronDown />
        </label>
      )}
      <label>
        <select
          aria-label={t('เลือกปี', 'Choose year')}
          value={year}
          onChange={(e) => {
            const value = e.target.value + period.slice(4)
            change(value > end ? end : value)
          }}
        >
          {Array.from({ length: currentYear - start + 1 }, (_, i) => (
            <option key={i} value={currentYear - i}>
              {yearLabel(currentYear - i, t)}
            </option>
          ))}
        </select>
        <ChevronDown />
      </label>
      <button
        aria-label={monthly ? t('เดือนถัดไป', 'Next month') : t('ปีถัดไป', 'Next year')}
        disabled={period >= end}
        onClick={() => change(step(1))}
      >
        <ChevronRight />
      </button>
    </div>
  )
}

export function MonthChart({ period, today, months, change, t }: PeriodProps & { months: number[] }) {
  const max = Math.max(...months, 1)
  return (
    <section className="panel month-chart" aria-labelledby="months-title">
      <div>
        <h2 id="months-title">{t('ข้อผิดพลาดรายเดือน', 'Errors by month')}</h2>
        <span>{t('กดเดือนเพื่อดูรายละเอียด', 'Select a month for details')}</span>
      </div>
      <div className="month-bars">
        {months.map((count, i) => {
          const value = period + '-' + padded(i + 1)
          const future = value > today.slice(0, 7)
          return (
            <button
              key={value}
              disabled={future}
              onClick={() => change(value)}
              aria-label={
                periodLabel(value, t) +
                (future ? '' : ' · ' + count + t(' ครั้ง', count === 1 ? ' error' : ' errors'))
              }
            >
              <strong>{future ? '–' : count}</strong>
              <span className="track">
                <span style={{ height: count ? Math.max(5, (count / max) * 100) + '%' : '0%' }} />
              </span>
              <span>{monthLabel(i + 1, t, true)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
