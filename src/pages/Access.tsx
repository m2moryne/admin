import { CreditCard, UserCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { cell, EmptyState, Id, Notice, PageHeader, Panel, StatusText, Table, useAdmin, useAdminData } from '../components/ui'
import { adminPost } from '../lib/api'
import { when } from '../lib/format'

type Entry = {
  id: string
  subject: string | null
  email: string | null
  name: string | null
  provider: string | null
  note: string | null
  status: 'requested' | 'approved' | 'declined'
  /** May create a wallet without the activation top-up. */
  noDeposit?: boolean
  wallets: number
  createdAt: number
  decidedAt: number | null
}

type Activation = {
  reference: string
  owner: string
  email: string
  amount: string
  charge: { amount: string; currency: string }
  status: string
  walletId: string | null
  error: string | null
  createdAt: number
}

const button =
  'rounded-full border border-line px-3 py-1 text-xs transition-colors hover:border-text disabled:opacity-45'

/** Who may create a wallet while LIVE_ACCESS is invite, and paid first wallets. */
export default function Access() {
  const { token } = useAdmin()
  const { data, error, reload } = useAdminData<{ mode: 'open' | 'invite'; entries: Entry[] }>('/access')
  const activations = useAdminData<{ activations: Activation[] }>('/activations?limit=50')
  const [email, setEmail] = useState('')
  const [skipDeposit, setSkipDeposit] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const act = async (key: string, task: () => Promise<unknown>) => {
    setBusy(key)
    setActionError(null)
    try {
      await task()
      await reload()
    } catch (reason) {
      setActionError((reason as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const invite = (event: FormEvent) => {
    event.preventDefault()
    void act('invite', async () => {
      await adminPost('/access', token, { email, noDeposit: skipDeposit })
      setEmail('')
      setSkipDeposit(false)
    })
  }

  const waiting = data?.entries.filter((entry) => entry.status === 'requested').length ?? 0
  const review = activations.data?.activations.filter((row) => row.status === 'review') ?? []

  return (
    <>
      <PageHeader
        title="Access"
        note={
          data?.mode === 'open'
            ? 'LIVE_ACCESS is open on this server: anyone who signs in can create a wallet. Approvals here only matter when it is invite.'
            : 'Live mode is invite-only. Approve requests, or let an email in before they ask.'
        }
      />
      {(error || actionError) && <Notice>{error ?? actionError}</Notice>}
      {review.length > 0 && (
        <Notice>
          {review.length} paid activation{review.length === 1 ? '' : 's'} need{review.length === 1 ? 's' : ''} a person: see
          below.
        </Notice>
      )}

      <div className="grid gap-4">
        <Panel title="Let an email in">
          <form onSubmit={invite} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@company.com"
              aria-label="Email"
              className="h-10 min-w-0 flex-1 border border-line bg-bg px-3 text-sm outline-none focus:border-text"
            />
            <button type="submit" disabled={busy === 'invite'} className="h-10 rounded-full bg-text px-5 text-xs font-medium uppercase tracking-[0.14em] text-bg disabled:opacity-45">
              Approve email
            </button>
          </form>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={skipDeposit} onChange={(event) => setSkipDeposit(event.target.checked)} />
            No deposit: they can create their wallet without the card top-up
          </label>
          <p className="mt-2 text-xs text-muted">Any sign-in with this email (Google, GitHub or an email code) can then create a wallet.</p>
        </Panel>

        <Panel title={`Requests and approvals${waiting ? ` · ${waiting} waiting` : ''}`} flush>
          {data?.entries.length === 0 ? (
            <EmptyState icon={UserCheck} title="No requests yet" />
          ) : (
            <Table columns={['Who', 'Building', 'Asked', { label: 'Status', right: true }]} minWidth="52rem">
              {data?.entries.map((entry) => (
                <tr key={entry.id}>
                  <td className={cell}>
                    <p>{entry.name ?? entry.email ?? '—'}</p>
                    {entry.name && entry.email && <p className="text-xs text-muted">{entry.email}</p>}
                    {entry.subject && <Id value={entry.subject} />}
                    {entry.provider && <p className="text-xs text-muted">{entry.provider}</p>}
                  </td>
                  <td className={`${cell} max-w-[22rem] whitespace-pre-line text-sm`}>{entry.note || <span className="text-muted">—</span>}</td>
                  <td className={`${cell} whitespace-nowrap text-muted`}>{when(entry.createdAt)}</td>
                  <td className={`${cell} text-right`}>
                    <StatusText status={entry.status} />
                    {entry.status === 'approved' && entry.noDeposit && <p className="text-xs text-good">No deposit</p>}
                    {entry.wallets > 0 && <p className="text-xs text-muted">{entry.wallets} wallet</p>}
                    <div className="mt-2 flex flex-wrap justify-end gap-2">
                      {entry.status !== 'approved' && (
                        <>
                          <button type="button" disabled={!!busy} className={button} onClick={() => act(entry.id, () => adminPost(`/access/${entry.id}/approve`, token))}>
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={!!busy}
                            className={button}
                            onClick={() => act(entry.id, () => adminPost(`/access/${entry.id}/approve`, token, { noDeposit: true }))}
                          >
                            Approve, no deposit
                          </button>
                        </>
                      )}
                      {entry.status === 'approved' && entry.wallets === 0 && (
                        <button
                          type="button"
                          disabled={!!busy}
                          className={button}
                          onClick={() => act(entry.id, () => adminPost(`/access/${entry.id}/deposit`, token, { required: !!entry.noDeposit }))}
                        >
                          {entry.noDeposit ? 'Require deposit' : 'Waive deposit'}
                        </button>
                      )}
                      {entry.status !== 'declined' && (
                        <button type="button" disabled={!!busy} className={button} onClick={() => act(entry.id, () => adminPost(`/access/${entry.id}/decline`, token))}>
                          {entry.status === 'approved' ? 'Revoke' : 'Decline'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>

        <Panel title="Activations" flush>
          {activations.data?.activations.length === 0 ? (
            <EmptyState icon={CreditCard} title="No activations yet">
              A first wallet paid for by card shows here (ACTIVATION_USDC).
            </EmptyState>
          ) : (
            <Table columns={['Owner', 'Paid', 'Wallet', 'When', { label: 'Status', right: true }]} minWidth="52rem">
              {activations.data?.activations.map((row) => (
                <tr key={row.reference}>
                  <td className={cell}>
                    <p>{row.email}</p>
                    <Id value={row.owner} />
                  </td>
                  <td className={`${cell} whitespace-nowrap`}>
                    {row.charge.amount} {row.charge.currency}
                    <p className="text-xs text-muted">{row.amount} USDC</p>
                  </td>
                  <td className={cell}>{row.walletId ? <Id value={row.walletId} /> : <span className="text-muted">—</span>}</td>
                  <td className={`${cell} whitespace-nowrap text-muted`}>{when(row.createdAt)}</td>
                  <td className={`${cell} text-right`}>
                    <StatusText status={row.status} />
                    {row.error && <p className="mt-1 max-w-[18rem] text-xs text-muted">{row.error}</p>}
                    <p className="font-mono text-[0.6875rem] text-muted">{row.reference}</p>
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
