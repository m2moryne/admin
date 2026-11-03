/**
 * Client for the Oryne admin API (/v1/admin on the Oryne API). The admin
 * token is kept in sessionStorage: it lasts for this tab and is gone when
 * the browser closes.
 */

const clean = (url: string | undefined) => url?.trim().replace(/\/$/, '') || undefined

/** The testnet API and the mainnet one; the VITE_ variables override them. */
export const TEST_API_URL = clean(import.meta.env.VITE_ORYNE_API_URL as string | undefined) ?? 'https://oryne.onrender.com'
export const LIVE_API_URL =
  clean(import.meta.env.VITE_ORYNE_LIVE_API_URL as string | undefined) ??
  (import.meta.env.PROD ? 'https://oryne-api-mainnet.onrender.com' : undefined)

const NETWORK_KEY = 'oryne.admin.network'
export type AdminNetwork = 'testnet' | 'mainnet'

/** Which API this tab manages. Each network has its own server, database and admin token. */
export const NETWORK: AdminNetwork = (() => {
  try {
    return LIVE_API_URL && sessionStorage.getItem(NETWORK_KEY) === 'mainnet' ? 'mainnet' : 'testnet'
  } catch {
    return 'testnet'
  }
})()

export const API_URL = NETWORK === 'mainnet' && LIVE_API_URL ? LIVE_API_URL : TEST_API_URL

/** Switches network: signs out (tokens differ per server) and reloads. */
export function switchNetwork(next: AdminNetwork) {
  try {
    sessionStorage.setItem(NETWORK_KEY, next)
    sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // Storage blocked: stays on testnet.
  }
  window.location.reload()
}

const TOKEN_KEY = 'oryne.admin.token'

export function loadToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function saveToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // Storage blocked: the token lasts until reload.
  }
}

export class AdminError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function adminGet<T>(path: string, token: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}/v1/admin${path}`, { headers: { authorization: `Bearer ${token}` } })
  } catch {
    throw new AdminError(`Can't reach the API at ${API_URL}. It may be waking up, or this site's address isn't in its CORS_ORIGINS.`, 0)
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (response.status === 404) throw new AdminError('The admin API is off. Set ADMIN_TOKEN on the API server.', 404)
  if (!response.ok) throw new AdminError(data.error ?? `API error ${response.status}`, response.status)
  return data
}

export async function adminPost<T>(path: string, token: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}/v1/admin${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new AdminError(`Can't reach the API at ${API_URL}.`, 0)
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (!response.ok) throw new AdminError(data.error ?? `API error ${response.status}`, response.status)
  return data
}
