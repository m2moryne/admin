import { ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { cell, EmptyState, Notice, PageHeader, Panel, Table, useAdmin, useAdminData } from '../components/ui'
import { adminPost } from '../lib/api'
import { when } from '../lib/format'

type Admins = { admins: Array<{ email: string; role: 'superadmin' | 'admin'; mustChange: boolean; createdAt: number }> }

const button = 'rounded-full border border-line px-3 py-1 text-xs transition-colors hover:border-text disabled:opacity-45'
const input = 'h-10 min-w-0 border border-line bg-bg px-3 text-sm outline-none focus:border-text'

/** The people who can sign in to this site. Superadmins only. */
export default function Admins() {
  const { token, me } = useAdmin()
  const { data, error, reload } = useAdminData<Admins>('/admins')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [superadmin, setSuperadmin] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const act = async (task: () => Promise<unknown>) => {
    setBusy(true)
    setActionError(null)
    try {
      await task()
      await reload()
    } catch (reason) {
      setActionError((reason as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const add = (event: FormEvent) => {
    event.preventDefault()
    void act(async () => {
      await adminPost('/admins', token, { email, password, role: superadmin ? 'superadmin' : 'admin' })
      setEmail('')
      setPassword('')
      setSuperadmin(false)
    })
  }

  return (
    <>
      <PageHeader title="Admins" note="Who can sign in here. A new admin signs in with the first password you set and has to replace it straight away." />
      {(error || actionError) && <Notice>{error ?? actionError}</Notice>}
      <div className="grid gap-4">
        <Panel title="Add an admin">
          <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@company.com" aria-label="Email" className={input} />
            <input type="text" required minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="First password (12+ characters)" aria-label="First password" autoComplete="off" className={input} />
            <button type="submit" disabled={busy} className="h-10 rounded-full bg-text px-5 text-xs font-medium uppercase tracking-[0.14em] text-bg disabled:opacity-45">
              Add admin
            </button>
          </form>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={superadmin} onChange={(event) => setSuperadmin(event.target.checked)} />
            Superadmin: can add and remove admins
          </label>
          <p className="mt-2 text-xs text-muted">Send the first password to the person in a different channel from their email address.</p>
        </Panel>

        <Panel title="Admins" flush>
          {data?.admins.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No admins" />
          ) : (
            <Table columns={['Email', 'Role', 'Added', { label: '', right: true }]} minWidth="40rem">
              {data?.admins.map((row) => (
                <tr key={row.email}>
                  <td className={cell}>
                    {row.email}
                    {row.email === me?.email && <span className="ml-2 text-xs text-muted">you</span>}
                  </td>
                  <td className={cell}>
                    {row.role}
                    {row.mustChange && <p className="text-xs text-muted">Has not set their own password yet</p>}
                  </td>
                  <td className={`${cell} whitespace-nowrap text-muted`}>{when(row.createdAt)}</td>
                  <td className={`${cell} text-right`}>
                    {row.email !== me?.email && (
                      <button type="button" disabled={busy} className={button} onClick={() => act(() => adminPost('/admins/remove', token, { email: row.email }))}>
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>
    </>
  )
}
