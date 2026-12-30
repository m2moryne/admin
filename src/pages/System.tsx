import { useState, type ReactNode } from 'react'
import { Id, Notice, PageHeader, Panel, useAdmin, useAdminData } from '../components/ui'
import { adminPost, API_URL } from '../lib/api'
import { cn, explorer, when } from '../lib/format'

type System = {
  network: string
  rpcUrl: string
  storage: 'postgres' | 'sqlite'
  sponsor: string
  token: string
  walletWasmHash: string
  publicUrl: string
  webUrl: string
  corsOrigins: string[]
  features: { googleSignIn: boolean; githubSignIn: boolean; devLogin: boolean; aiDebugger: boolean }
  /** Missing on older API builds. */
  access?: 'open' | 'invite'
  activationUsdc?: string | null
  multipleWallets?: boolean
  sponsorFees?: { day: string; spent: string; cap: string | null }
  channels?: { count: number; busy: number[] }
  stopped?: Stopped
  startedAt: number
}

type Stopped = { payments: boolean; wallets: boolean; topups: boolean; message: string }

const parts: Array<{ name: 'payments' | 'wallets' | 'topups'; label: string; note: string }> = [
  { name: 'payments', label: 'Agent payments', note: 'Agents are told payments are paused; nothing is charged.' },
  { name: 'wallets', label: 'New wallets', note: 'Nobody can create a wallet. Existing ones keep working.' },
  { name: 'topups', label: 'Card top-ups', note: 'No new card payments start. Ones already paid still arrive.' },
]

/** Stops part of Oryne within seconds, for when something is wrong. */
function EmergencyStop({ stopped, onChange }: { stopped: Stopped; onChange: () => Promise<unknown> | void }) {
  const { token, me } = useAdmin()
  const [asking, setAsking] = useState<string | null>(null)
  const [message, setMessage] = useState(stopped.message)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const allowed = me?.role === 'superadmin'

  const set = async (name: string, value: boolean) => {
    setBusy(true)
    setError(null)
    try {
      await adminPost('/controls', token, { [name]: value, message })
      setAsking(null)
      await onChange()
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const button = 'rounded-full border px-3 py-1 text-xs transition-colors disabled:opacity-45'
  return (
    <Panel title="Emergency stop">
      <p className="mb-4 text-sm text-muted">
        Takes effect in a few seconds. Owners can always pause agents and withdraw their money, whatever is stopped here.
      </p>
      {error && <Notice>{error}</Notice>}
      <dl>
        {parts.map((part) => (
          <Row key={part.name} label={part.label}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                <span className={cn('font-medium', stopped[part.name] ? 'text-accent' : 'text-good')}>{stopped[part.name] ? 'Stopped' : 'Running'}</span>
                <span className="mt-1 block text-xs text-muted">{part.note}</span>
              </span>
              {allowed &&
                (stopped[part.name] ? (
                  <button type="button" disabled={busy} onClick={() => void set(part.name, false)} className={cn(button, 'border-line hover:border-text')}>
                    Resume
                  </button>
                ) : asking === part.name ? (
                  <span className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => void set(part.name, true)} className={cn(button, 'border-accent text-accent')}>
                      Yes, stop it
                    </button>
                    <button type="button" onClick={() => setAsking(null)} className={cn(button, 'border-line hover:border-text')}>
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setAsking(part.name)} className={cn(button, 'border-line hover:border-text')}>
                    Stop…
                  </button>
                ))}
            </div>
          </Row>
        ))}
      </dl>
      {allowed ? (
        <label className="mt-4 block text-sm">
          What people are told (optional)
          <input
            value={message}
            maxLength={200}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Oryne has paused payments for a moment. Nothing was charged. Try again soon."
            className="mt-2 h-10 w-full border border-line bg-bg px-3 text-sm outline-none focus:border-text"
          />
        </label>
      ) : (
        <p className="mt-4 text-xs text-muted">Only a superadmin can change this.</p>
      )}
    </Panel>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 break-all text-sm">{children}</dd>
    </div>
  )
}

function OnOff({ on }: { on: boolean }) {
  return <span className={cn('font-mono text-xs', on ? 'text-good' : 'text-muted')}>{on ? 'on' : 'off'}</span>
}

export default function System() {
  const { data, error, reload } = useAdminData<System>('/system')

  return (
    <>
      <PageHeader title="System" note="How the API is configured. Secrets are never shown." />
      {error && <Notice>{error}</Notice>}
      {data && (
        <div className="grid gap-4 xl:grid-cols-2">
          {data.stopped && <EmergencyStop stopped={data.stopped} onChange={reload} />}
          <Panel title="Network">
            <dl>
              <Row label="Network">{data.network}</Row>
              <Row label="RPC">{data.rpcUrl}</Row>
              <Row label="Fee sponsor">
                <Id value={data.sponsor} full href={explorer(data.network, 'account', data.sponsor)} />
              </Row>
              <Row label="USDC token">
                <Id value={data.token} full href={explorer(data.network, 'contract', data.token)} />
              </Row>
              <Row label="Wallet wasm">
                <Id value={data.walletWasmHash} full />
              </Row>
              {data.sponsorFees && (
                <Row label="Fees paid today">
                  {data.sponsorFees.spent} XLM{data.sponsorFees.cap ? ` of ${data.sponsorFees.cap} XLM a day` : ' (no daily cap)'}
                </Row>
              )}
              {data.channels && (
                <Row label="Payments at once">
                  {data.channels.count || '1 (no channel accounts)'}
                  {data.channels.busy.some(Boolean) ? `, ${data.channels.busy.reduce((sum, count) => sum + count, 0)} in progress` : ''}
                </Row>
              )}
              {data.access && (
                <Row label="Who can create wallets">
                  {data.access === 'invite' ? 'Approved accounts only' : 'Anyone who signs in'}
                  {data.multipleWallets === false ? ', one wallet each' : ''}
                  {data.activationUsdc ? `, after a ${data.activationUsdc} USDC card top-up` : ''}
                </Row>
              )}
            </dl>
          </Panel>
          <Panel title="Service">
            <dl>
              <Row label="API">{data.publicUrl}</Row>
              <Row label="This site reads">{API_URL}</Row>
              <Row label="Dashboard">{data.webUrl}</Row>
              <Row label="Allowed origins">{data.corsOrigins.join(', ')}</Row>
              <Row label="Storage">{data.storage === 'postgres' ? 'Postgres' : 'SQLite file (lost on restart without a disk)'}</Row>
              <Row label="Running since">{when(data.startedAt)}</Row>
            </dl>
          </Panel>
          <Panel title="Features">
            <dl>
              <Row label="Google sign-in">
                <OnOff on={data.features.googleSignIn} />
              </Row>
              <Row label="GitHub sign-in">
                <OnOff on={data.features.githubSignIn} />
              </Row>
              <Row label="Test-user login">
                <OnOff on={data.features.devLogin} />
              </Row>
              <Row label="AI debugger">
                <OnOff on={data.features.aiDebugger} />
              </Row>
            </dl>
          </Panel>
        </div>
      )}
    </>
  )
}
