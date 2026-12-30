# AURA Commerce — Full-Stack Firebase E-Commerce Platform

Production-grade full-stack e-commerce application built with **React 19 + TypeScript + Vite + Tailwind CSS**, **Firebase Authentication (Google Sign-In)**, **Cloud Firestore (real-time `onSnapshot` + atomic transactions)**, **Firebase Cloud Functions v2 (REST/JSON + Zod + Idempotency)**, **Recharts**, and **Firebase Hosting**.

## Architecture

- `src/app/` — App shell, router, providers (`AuthProvider`, `CartProvider`, `ToastProvider`)
- `src/entities/` — Domain models, Zod form schemas, and real-time `onSnapshot` hooks with optimistic UI & explicit rollback (`product`, `order`, `user`, `staff-share`)
- `src/features/` — Feature slices (`auth`, `catalog`, `cart-checkout`, `orders`, `members-directory`, `admin`)
- `src/shared/` — Firebase SDK initialization, typed API client, currency/date formatters, CSV exporter, and UI primitives
- `functions/src/` — Cloud Functions v2 Express REST API (`/api/products`, `/api/orders`, `/api/users`, `/api/staff-shares`, `/api/analytics`), RBAC middleware, Zod schemas, atomic `runTransaction` service, and deterministic analytics service
- `scripts/seed.ts` — Idempotent seed script for initial products, COGS, orders, ledger events, users, and staff shares
- `firestore.rules` & `firestore.indexes.json` — Strict RBAC & privacy rules (all writes gated to Cloud Functions Admin SDK; COGS and ledger strictly admin-only)

## RBAC & Identity

- **Admin Allowlist**: Only `mrsahargames0@gmail.com` (case-insensitive normalized, `email_verified === true`) is provisioned with `role: "admin"` via `POST /api/users/sync` (custom claims + Firestore `users` document).
- **Default Role**: All other authenticated Google users receive `role: "client"`.
- **Enforcement**: Enforced at router (`AdminGuard`), layout (`AdminLayout`), API (`requireAdmin` returning `403 Forbidden`), and `firestore.rules`.

## Local Development with Firebase Emulators

1. **Install dependencies**:
   ```bash
   npm install
   npm --prefix functions install
   ```

2. **Configure environment**:
   ```bash
   cp .env.example .env.local
   ```
   Ensure `VITE_USE_EMULATORS=true` in `.env.local` for local emulator development.

3. **Build Cloud Functions & start Firebase Emulators**:
   ```bash
   npm --prefix functions run build
   firebase emulators:start
   ```
   - Hosting: `http://127.0.0.1:5000`
   - Emulator UI: `http://127.0.0.1:4000`
   - Auth Emulator: `127.0.0.1:9099`
   - Firestore Emulator: `127.0.0.1:8080`
   - Functions Emulator: `127.0.0.1:5001`

4. **Seed initial data (idempotent)** in a second terminal while emulators are running:
   ```bash
   npm run seed
   ```

5. **(Optional) Run Vite HMR dev server** (proxies `/api/**` to Functions emulator):
   ```bash
   npm run dev
   ```

## Verification Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm --prefix functions run build
```

## Production Build & Firebase Deploy

1. Update `.firebaserc` with your real Firebase Project ID and `.env.local` / `.env.production` with your Firebase Web App config (`VITE_USE_EMULATORS=false`).
2. Authenticate and deploy:
   ```bash
   firebase login
   npm run build
   firebase deploy
   ```
