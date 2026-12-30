import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { SignInField } from './components/SignInField'
import { AdminContext } from './components/ui'
import { adminGet, adminLogin, adminPost, API_URL, LIVE_API_URL, loadToken, NETWORK, saveToken, switchNetwork, type AdminMe } from './lib/api'
import { useTheme } from './lib/theme'
import Access from './pages/Access'
import Accounts from './pages/Accounts'
import Admins from './pages/Admins'
import Agents from './pages/Agents'
import Community from './pages/Community'
import Keys from './pages/Keys'
import Overview from './pages/Overview'
import Payments from './pages/Payments'
import Requests from './pages/Requests'
import System from './pages/System'
import Wallets from './pages/Wallets'

type SystemInfo = { network: string }

const field = 'mt-2 h-11 w-full border border-line bg-bg px-3 text-sm outline-none transition-colors focus:border-text'
const submitButton = 'mt-6 h-11 w-full rounded-full bg-text text-xs font-medium uppercase tracking-[0.18em] text-bg transition-opacity disabled:opacity-45'

/** The page that frames the sign-in and the first-password forms: the field of dots on the left. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <SignInField className="absolute inset-0 size-full" />
      </div>
      <div className="flex items-center justify-center px-5 py-16">{children}</div>
    </main>
  )
}

function SignIn({ onSignedIn, error: initialError }: { onSignedIn: (me: AdminMe & { token: string }) => void; error?: string | null }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // The server's ADMIN_TOKEN still opens the site: the way in before any admin account exists.
  const [withToken, setWithToken] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(initialError ?? null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (withToken) onSignedIn({ ...(await adminGet<AdminMe>('/me', password.trim())), token: password.trim() })
      else onSignedIn(await adminLogin(email.trim(), password))
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Frame>
      <form onSubmit={submit} className="w-full max-w-sm">
        <p className="text-center text-[0.9375rem] font-medium uppercase tracking-[0.34em]">Oryne</p>
        <h1 className="mt-6 text-center text-2xl tracking-[-0.02em]">Admin</h1>
        <p className="mt-2 text-center text-sm text-muted">{withToken ? 'Sign in with the server’s admin token.' : 'Sign in with your admin email and password.'}</p>
        {LIVE_API_URL && (
          <div role="group" aria-label="Network" className="mx-auto mt-6 flex w-fit rounded-full border border-line p-1">
            {(['testnet', 'mainnet'] as const).map((network) => (
              <button
                key={network}
                type="button"
                aria-pressed={NETWORK === network}
                onClick={() => NETWORK !== network && switchNetwork(network)}
                className={`rounded-full px-4 py-1.5 text-xs capitalize ${NETWORK === network ? 'bg-text text-bg' : 'text-muted'}`}
              >
                {network}
              </button>
            ))}
          </div>
        )}
        {!withToken && (
          <>
            <label htmlFor="email" className="mt-8 block text-sm font-medium">
              Email
            </label>
            <input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className={field} />
          </>
        )}
        <label htmlFor="password" className={`${withToken ? 'mt-8' : 'mt-5'} block text-sm font-medium`}>
          {withToken ? 'Admin token' : 'Password'}
        </label>
        <input id="password" type="password" autoComplete={withToken ? 'off' : 'current-password'} required value={password} onChange={(event) => setPassword(event.target.value)} className={field} />
        {error && <p role="alert" className="mt-4 text-sm text-accent">{error}</p>}
        <button type="submit" disabled={busy || (!withToken && !email.trim()) || !password} className={submitButton}>
          {busy ? 'Checking…' : 'Sign in'}
        </button>
        <button
          type="button"
          onClick={() => {
            setWithToken(!withToken)
            setPassword('')
            setError(null)
          }}
          className="mt-4 w-full text-center text-xs text-muted underline underline-offset-4"
        >
          {withToken ? 'Use email and password' : 'Use the admin token instead'}
        </button>
        <p className="mt-6 text-center text-xs leading-relaxed text-muted">
          Kept for this tab only. Ends after twelve hours.
          <br />
          {API_URL}
        </p>
      </form>
    </Frame>
  )
}

/** The first password was set by whoever created the account; it is replaced before anything else. */
function ChangePassword({ token, email, onChanged, onSignOut }: { token: string; email: string; onChanged: () => void; onSignOut: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (next !== again) return setError('The two new passwords are not the same')
    setBusy(true)
    setError(null)
    try {
      await adminPost('/password', token, { current, next })
      onChanged()
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Frame>
      <form onSubmit={submit} className="w-full max-w-sm">
        <p className="text-center text-[0.9375rem] font-medium uppercase tracking-[0.34em]">Oryne</p>
        <h1 className="mt-6 text-center text-2xl tracking-[-0.02em]">Choose your own password</h1>
        <p className="mt-2 text-center text-sm text-muted">
          You are signed in as {email} with a first password. Replace it before you continue: at least 12 characters, and one only you know.
        </p>
        <label htmlFor="current" className="mt-8 block text-sm font-medium">
          First password
        </label>
        <input id="current" type="password" autoComplete="current-password" required value={current} onChange={(event) => setCurrent(event.target.value)} className={field} />
        <label htmlFor="next" className="mt-5 block text-sm font-medium">
          New password
        </label>
        <input id="next" type="password" autoComplete="new-password" required minLength={12} value={next} onChange={(event) => setNext(event.target.value)} className={field} />
        <label htmlFor="again" className="mt-5 block text-sm font-medium">
          New password again
        </label>
        <input id="again" type="password" autoComplete="new-password" required minLength={12} value={again} onChange={(event) => setAgain(event.target.value)} className={field} />
        {error && <p role="alert" className="mt-4 text-sm text-accent">{error}</p>}
        <button type="submit" disabled={busy || !current || next.length < 12} className={submitButton}>
          {busy ? 'Saving…' : 'Save password'}
        </button>
        <button type="button" onClick={onSignOut} className="mt-4 w-full text-center text-xs text-muted underline underline-offset-4">
          Sign out
        </button>
      </form>
    </Frame>
  )
}

export default function App() {
  const [theme, setTheme] = useTheme()
  const [token, setToken] = useState<string | null>(loadToken)
  const [me, setMe] = useState<AdminMe | null>(null)
  const [network, setNetwork] = useState('stellar-testnet')
  const [expired, setExpired] = useState<string | null>(null)

  const signOut = useCallback(() => {
    // Ends the session on the server too, if it can; leaving is never blocked on it.
    if (token) void adminPost('/logout', token, {}).catch(() => undefined)
    saveToken(null)
    setToken(null)
    setMe(null)
  }, [token])

  // A session saved earlier in this tab: confirm it still works, and learn who and which network.
  useEffect(() => {
    if (!token) return
    let cancelled = false
    adminGet<AdminMe>('/me', token)
      .then(async (who) => {
        if (cancelled) return
        setMe(who)
        if (!who.mustChange) setNetwork((await adminGet<SystemInfo>('/system', token)).network)
      })
      .catch((reason: Error) => {
        if (cancelled) return
        setExpired(reason.message)
        saveToken(null)
        setToken(null)
      })
    return () => {
      cancelled = true
    }
  }, [token])

  if (!token) {
    return (
      <SignIn
        error={expired}
        onSignedIn={({ token: next, ...who }) => {
          saveToken(next)
          setExpired(null)
          setMe(who)
          setToken(next)
        }}
      />
    )
  }
  if (!me) return null
  if (me.mustChange) {
    return (
      <ChangePassword
        token={token}
        email={me.email}
        onChanged={() => setMe({ ...me, mustChange: false })}
        onSignOut={signOut}
      />
    )
  }

  return (
    <AdminContext.Provider value={{ token, signOut, network, me }}>
      <Routes>
        <Route element={<Layout theme={theme} onTheme={setTheme} />}>
          <Route index element={<Overview />} />
          <Route path="access" element={<Access />} />
          <Route path="community" element={<Community />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="wallets" element={<Wallets />} />
          <Route path="agents" element={<Agents />} />
          <Route path="payments" element={<Payments />} />
          <Route path="requests" element={<Requests />} />
          <Route path="keys" element={<Keys />} />
          {me.role === 'superadmin' && <Route path="admins" element={<Admins />} />}
          <Route path="system" element={<System />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AdminContext.Provider>
  )
}
