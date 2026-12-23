// Keep each worker's initial and colour consistent across searches and sorts.
export function Avatar({ name, number }: { name: string; number: number }) {
  const base = name.trim().replace(/^(?:นางสาว|นาย|นาง|คุณ)\s*/, '')
  const letter = base.match(/[ก-ฮ]/u)?.[0] || Array.from(base)[0]?.toUpperCase() || number
  return (
    <span className={'avatar tint-' + (number % 6)} aria-hidden="true">
      {letter}
    </span>
  )
}
