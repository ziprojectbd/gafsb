# mPLAY WALLET

A Web3-inspired **wallet/account application**. It is not MetaMask, does not hold private keys, does not connect to blockchain nodes, and does not broadcast transactions.

## Included
- Vite + React responsive wallet UI
- Express API for local development
- Vercel serverless API entry at `api/index.js`
- MongoDB Atlas persistence
- JWT authentication and bcrypt password hashing
- Internal mPLAY transfers between registered users
- External-address transfer: arbitrary address/network metadata is stored in MongoDB; no blockchain transaction or hash is created
- Admin balance and fee add/deduct controls with adjustment log
- User transaction history

## Setup
1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set `MONGODB_URI`, `MONGODB_DB`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_BOOTSTRAP_KEY`.
4. Run `npm run dev` for Vite and `npm run server` in another terminal for the API.
5. Open the Vite URL, register using the admin email, then bootstrap the admin once:

```bash
curl -X POST http://localhost:4000/api/auth/bootstrap-admin \
  -H 'Content-Type: application/json' \
  -d '{"key":"YOUR_ADMIN_BOOTSTRAP_KEY"}'
```

For Vercel, import the project, configure the same environment variables, and deploy. `vercel.json` routes `/api/*` to the serverless Express handler. For local Vercel-like testing, use `vercel dev`.

## Important production notes
- Use HTTPS and a strong random `JWT_SECRET`.
- Restrict CORS to your production origin before launch.
- Add rate limiting, email verification, password reset, audit-log UI, and monitoring before public production use.
- The included balance mutations use guarded atomic updates but are not a multi-document MongoDB transaction. For financial-grade consistency, move internal transfer debit, credit, and both ledger inserts into a MongoDB session transaction (Atlas replica set) and add idempotency keys.
- External transfers must always remain clearly labeled as mPLAY transfers. Never present them as a completed blockchain transfer.
- Do not describe database balances as real USDT/crypto or allow users to mistake this for a real custodial wallet.

## Mobile layout update
- Mobile navigation is fixed to the bottom with Home/Send/Receive/Activity/Admin tabs.
- Wallet cards, transfer forms, QR cards, transaction rows, and scanner modal adapt to narrow screens.
- Form controls use mobile-friendly touch heights and 16px input text to avoid iOS zoom.
- Desktop sidebar layout is retained for wider screens.

Note: External transfers are recorded in MongoDB; no blockchain transaction is broadcast.


## Google Sign-In and Admin Portal

- User sign-in: `/login` (or `/` when signed out).
- Admin sign-in: `/login/admin`.
- Admin console: `/admin` after an authorized admin Google account signs in.
- The Admin item is intentionally removed from the user bottom navigation.
- Set `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` to the same Google OAuth 2.0 Web client ID.
- Set `ADMIN_EMAIL` to the exact Google account email that is allowed to administer the wallet.
- In Google Cloud Console, configure the OAuth consent screen and add your production origin (for example `https://mplay.si`) to Authorized JavaScript origins. Add local development origin too if needed.
- Google ID tokens are verified by the Express API using `google-auth-library`; do not trust a client-supplied email or role.
- Configure the same environment variables in Vercel Project Settings. Never expose `JWT_SECRET`, `MONGODB_URI`, or admin secrets with a `VITE_` prefix.

Google sign-in replaces the visible email/password login UI. Legacy password endpoints remain in the API for compatibility and should be removed before production if no longer needed.
