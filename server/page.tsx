import { owner } from './password'
import Unlock from './Unlock'
import Owner from './tracker/Owner'
export const dynamic = 'force-dynamic'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; worker?: string }>
}) {
  const { edit, worker } = await searchParams
  const target = typeof worker === 'string' && /^[1-9]\d{0,7}$/.test(worker) ? Number(worker) : undefined
  const remaining = edit ? 0 : await owner()
  if (!remaining) return <Unlock english={edit === 'en'} target={target} />
  return <Owner remaining={remaining} target={target} />
}
