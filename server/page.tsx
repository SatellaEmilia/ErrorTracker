import { redirect } from 'next/navigation'
import { dashboard, owner } from './records'
import Owner from './tracker/Owner'
export const dynamic = 'force-dynamic'
export default async function Page() {
  if (!(await owner())) redirect(dashboard)
  return <Owner />
}
