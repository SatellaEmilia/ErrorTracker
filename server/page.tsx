import { owner } from './password'
import Unlock from './Unlock'
import Owner from './tracker/Owner'
export const dynamic = 'force-dynamic'
export default async function Page({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams
  const remaining = edit ? 0 : await owner()
  if (!remaining) return <Unlock english={edit === 'en'} />
  return <Owner remaining={remaining} />
}
