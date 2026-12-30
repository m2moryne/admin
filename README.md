# Oryne Admin

Read-only admin for the Oryne API: accounts, wallets, agents, payments, API
requests, API keys and system configuration across every account. Light and
dark themes. It changes nothing: changes to wallets and mandates are signed by
their owners in the product.

It is a standalone Vite + React app with its own `package.json` and lockfile,
so this folder can live in its own repository as is.

## How it signs in

Admins sign in with an **email and password**. The session lasts twelve hours and is
kept in `sessionStorage`, so it is gone when the tab closes. Wrong passwords are limited to 10 attempts per
15 minutes per address and per email.

The first superadmin comes from the API's environment (below). They sign in with the password they were
given and are made to choose their own straight away. Superadmins then add and remove other admins on the
**Admins** page. Only a salted hash of each password is stored.

The old `ADMIN_TOKEN` still works as a bearer token for scripts. Unset it to turn it off.

## Run it locally

Needs Node 22.18+.

```sh
npm install
cp .env.example .env    # VITE_ORYNE_API_URL: the API to read from
npm run dev             # http://localhost:5175
```

For a local API, start it with a first admin and allow this origin:

```sh
cd services/api && node scripts/admin-password.ts     # prints a password and ADMIN_PASSWORD_HASH
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD_HASH=scrypt:… ADMIN_URL=http://localhost:5175 npm run dev:api
```

## Deploy (Vercel)

1. Put this folder in its own repository and import it in Vercel. `vercel.json`
   sets the build, the SPA fallback, and `noindex` / no-framing headers.
2. In Vercel, set `VITE_ORYNE_API_URL` (e.g. `https://testnet-apiv1.oryne.org`).
3. Give it a domain, e.g. `admin.oryne.org`.
4. On the API server (in its env file under `deploy/`, then restart it):
   - set `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` for the first superadmin. Make the hash with
     `node services/api/scripts/admin-password.ts` (it prints a new password and its hash; keep the password,
     put only the hash on the server). It is created once, on the first start, and flagged to change its password
     at first sign-in. Changing the hash later does nothing for an account that already exists.
   - set `ADMIN_URL` to this site's address, e.g. `https://adminweb.oryne.org`;
     the API always allows it, separately from `CORS_ORIGINS`

Keep the password in a password manager; anyone with it can read every account's
data.

## Pages

| Page | What it shows |
|---|---|
| Overview | Accounts, wallets, settled volume, refusals, requests and errors in 24 h, latest failures |
| Accounts | Everyone who signed in, with wallets, API keys, first and last activity; search |
| Wallets | Deployed wallet contracts, owners, agents and payments |
| Agents | Agent keys, status and mandates |
| Payments | Settled, refused and failed payments, with explorer links |
| Requests | Authenticated API calls, with errors |
| API keys | Keys owners created (metadata only; secrets are never stored) |
| Community | Who moderates community.oryne.org, and what members reported |
| Admins | Who can sign in here (superadmins only) |
| System | Network, sponsor, token, wasm, storage, allowed origins, features |
