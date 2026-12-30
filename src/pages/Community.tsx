import { Flag, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { cell, EmptyState, Notice, PageHeader, Panel, Table, useAdmin, useAdminData } from '../components/ui'
import { adminPost } from '../lib/api'
import { when } from '../lib/format'

type Moderators = { moderators: Array<{ who: string; addedAt: number }>; fromEnvironment: string[] }
type Reports = {
  reports: Array<{
    id: string
    kind: 'topic' | 'reply'
    reason: string
    reporter: string | null
    createdAt: number
    topicId: string | null
    topicTitle: string | null
    excerpt: string | null
  }>
}

const COMMUNITY_URL = 'https://community.oryne.org'

const button = 'rounded-full border border-line px-3 py-1 text-xs transition-colors hover:border-text disabled:opacity-45'

/** Who moderates community.oryne.org, and what members have reported. */
export default function Community() {
  const { token } = useAdmin()
  const moderators = useAdminData<Moderators>('/community/moderators')
  const reports = useAdminData<Reports>('/community/reports')
  const [who, setWho] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const act = async (task: () => Promise<unknown>) => {
    setBusy(true)
    setActionError(null)
    try {
      await task()
      await moderators.reload()
    } catch (reason) {
      setActionError((reason as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const add = (event: FormEvent) => {
    event.preventDefault()
    void act(async () => {
      await adminPost('/community/moderators', token, { who })
      setWho('')
    })
  }

  return (
    <>
      <PageHeader
        title="Community"
        note="Moderators can remove posts, pin and close topics, post in Announcements and Bounties, and show as the Oryne team. A change takes effect within a few seconds, with no restart."
      />
      {(moderators.error || reports.error || actionError) && <Notice>{moderators.error ?? reports.error ?? actionError}</Notice>}

      <div className="grid gap-4">
        <Panel title="Add a moderator">
          <form onSubmit={add} className="flex flex-col gap-3 sm:flex-row">
            <input
              required
              value={who}
              onChange={(event) => setWho(event.target.value)}
              placeholder="name@company.com"
              aria-label="Sign-in email or account"
              className="h-10 min-w-0 flex-1 border border-line bg-bg px-3 text-sm outline-none focus:border-text"
            />
            <button type="submit" disabled={busy} className="h-10 rounded-full bg-text px-5 text-xs font-medium uppercase tracking-[0.14em] text-bg disabled:opacity-45">
              Add moderator
            </button>
          </form>
          <p className="mt-2 text-xs text-muted">
            Use the email the person signs in with (Google, GitHub or an email code). Or an account like google:123… if they have no email. They
            need to have logged in to the community at least once.
          </p>
        </Panel>

        <Panel title="Moderators" flush>
          {moderators.data && moderators.data.moderators.length + moderators.data.fromEnvironment.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No moderators yet">
              Add yourself above, using the email you log in to the community with.
            </EmptyState>
          ) : (
            <Table columns={['Who', 'Added', { label: '', right: true }]} minWidth="36rem">
              {moderators.data?.moderators.map((row) => (
                <tr key={row.who}>
                  <td className={cell}>{row.who}</td>
                  <td className={`${cell} whitespace-nowrap text-muted`}>{when(row.addedAt)}</td>
                  <td className={`${cell} text-right`}>
                    <button type="button" disabled={busy} className={button} onClick={() => act(() => adminPost('/community/moderators/remove', token, { who: row.who }))}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
              {moderators.data?.fromEnvironment.map((entry) => (
                <tr key={`env-${entry}`}>
                  <td className={cell}>{entry}</td>
                  <td className={`${cell} text-muted`}>COMMUNITY_MODERATORS setting</td>
                  <td className={`${cell} text-right text-xs text-muted`}>Set on the server</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>

        <Panel title="Reports" flush>
          {reports.data?.reports.length === 0 ? (
            <EmptyState icon={Flag} title="Nothing reported">
              Reports from members show here.
            </EmptyState>
          ) : (
            <Table columns={['About', 'Reason', 'Reported by', 'When']} minWidth="52rem">
              {reports.data?.reports.map((report) => (
                <tr key={report.id}>
                  <td className={`${cell} max-w-[22rem]`}>
                    <p className="text-xs uppercase tracking-[0.12em] text-muted">{report.kind}</p>
                    {report.topicId ? (
                      <a href={`${COMMUNITY_URL}/t/${report.topicId}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                        {report.topicTitle}
                      </a>
                    ) : (
                      <span className="text-muted">Removed or gone</span>
                    )}
                    {report.excerpt && <p className="mt-1 text-xs text-muted">{report.excerpt}</p>}
                  </td>
                  <td className={`${cell} max-w-[20rem] whitespace-pre-line text-sm`}>{report.reason}</td>
                  <td className={`${cell} text-muted`}>{report.reporter ?? '—'}</td>
                  <td className={`${cell} whitespace-nowrap text-muted`}>{when(report.createdAt)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>
    </>
  )
}
