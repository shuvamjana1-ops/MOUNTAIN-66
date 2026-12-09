# MOUNTAIN 66 — Interactive 3D Habit-Improvement Journey

**Every Mountain Has A Summit. 66 steps towards a better version of yourself.**

- **Live Web App (Cloudflare Workers)**: [https://mountain-66.shuvamjana1.workers.dev](https://mountain-66.shuvamjana1.workers.dev)

MOUNTAIN 66 turns habit improvement into a persistent, visual 66-unit 3D mountain journey. When you create a habit challenge, a deterministic procedural 3D mountain is generated from your challenge seed.
- **Goal Met (`success`)**: Removes **1 unit** from your mountain (never below 0) and increments your cumulative `successful_days`. When `remaining_units` reaches `0`, the mountain settles into a peaceful alpine valley and completes the challenge.
- **Setback (`relapse`)**: Adds **1 unit** to your mountain and increments `relapse_count`, while **never** erasing or decrementing your historical `successful_days` or earned milestones.
- **No Check-in (`missed`)**: Unlogged calendar days are displayed honestly as “No check-in” and never trigger an automatic relapse or unit penalty.
- **Daily Journaling**: Every check-in supports an optional reflection note (up to 280 characters) stored in PostgreSQL and displayed directly on the monthly History Calendar view with an interactive inspector and editor.
- **Supportive Daily Reminders**: Opt-in local-time reminder scheduler and Browser Push Notification service using calm, non-shaming, privacy-safe wording (`"Your daily check-in is ready..."`).

---

## Architecture & Cloudflare Deployment Stack

- **Frontend**: Vite + React 19 + TypeScript + Tailwind CSS v4 + React Router (`dist/` static output).
- **Cloudflare Edge API (`functions/api/[[route]].ts` & `src/worker/api-handler.ts`)**:
  - All `/api/*` endpoints run as **Cloudflare Pages Functions** (or standalone Cloudflare Workers via `src/worker/index.ts`) using standard Web Fetch `Request`/`Response` APIs.
  - Local development (`server.ts`) bridges `/api/*` directly into `handleApiRequest` in `src/worker/api-handler.ts`, ensuring 100% parity between local dev and Cloudflare production/preview deployments.
- **Web Crypto Server Authentication (`src/lib/cloudflare-auth.ts`)**:
  - **Firebase ID Tokens (RS256)**: Verified on the server using the standard Web Crypto API (`crypto.subtle`) against Google's rotating public JWKs (`https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`), enforcing `alg`, `kid`, `aud`, `iss`, `sub`, `exp`, `iat`, and `auth_time` without relying on Node-only `firebase-admin` gRPC internals.
  - **Demo Sandbox Sessions (HMAC-SHA256)**: Signed and verified in constant time on the server via `crypto.subtle.sign` / `crypto.subtle.verify` using `DEMO_SESSION_SECRET`, and held exclusively in browser JavaScript memory (never in `localStorage`).
- **Cloudflare-Compatible PostgreSQL & Drizzle ORM (`src/db/cloudflare-db.ts` & `src/db/schema.ts`)**:
  - Connects via a **Cloudflare Hyperdrive** binding (`env.HYPERDRIVE.connectionString`) or direct TCP PostgreSQL bindings (`SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`) under `nodejs_compat`, with automatic fallback to the local Node pool in `src/db/index.ts`.
- **3D Procedural Engine**: Three.js (`src/engine/mountain-generator.ts`, `src/engine/terrain-controller.ts`, `src/components/mountain/MountainViewport3D.tsx`) + 2D SVG contour fallback (`MountainFallbackView.tsx`).

---

## Cloudflare Deployment Guide (Workers with Static Assets & Pages)

### 1. Build & Deploy Settings (Cloudflare Dashboard)
- **Build command**: `bun run build` (or `npm run build`)
- **Deploy command**: `npx wrangler deploy` (uses `main = "src/worker/index.ts"` and `[assets] directory = "./dist"` in `wrangler.toml`)
- **Build output directory**: `dist`
- **Compatibility flags**: `nodejs_compat` (configured in `wrangler.toml`, compatibility date `2025-02-01` or later)

### 2. Configure Cloudflare Hyperdrive for PostgreSQL (Recommended)
Cloudflare Workers and Pages Functions cannot access local Cloud SQL Unix sockets (`/cloudsql/...`). Instead, connect your PostgreSQL database (Google Cloud SQL Public IP + SSL, Neon, Supabase PostgreSQL, or AWS RDS) through **Cloudflare Hyperdrive**:
```bash
# 1. Create a Hyperdrive config pointing to your PostgreSQL instance
npx wrangler hyperdrive create mountain-66-db \
  --connection-string="postgres://USER:PASSWORD@YOUR_POSTGRES_HOST:5432/postgres?sslmode=require"

# 2. Copy the returned Hyperdrive ID into wrangler.toml under [[hyperdrive]]:
# [[hyperdrive]]
# binding = "HYPERDRIVE"
# id = "<YOUR_HYPERDRIVE_ID>"
```
*(Alternative without Hyperdrive)*: Set `SQL_HOST` (TCP hostname/IP), `SQL_PORT` (`5432`), `SQL_DB_NAME`, `SQL_USER`, and `SQL_PASSWORD` as Cloudflare Pages encrypted secrets.

### 3. Variables & Secrets in Cloudflare Pages
Configure the following in **Cloudflare Dashboard → Workers & Pages → mountain-66 → Settings → Variables and Secrets** (for both **Production** and **Preview** environments):

| Name | Type | Purpose |
|---|---|---|
| `HYPERDRIVE` | Hyperdrive Binding | Pooled, low-latency PostgreSQL connection binding (`env.HYPERDRIVE.connectionString`). |
| `FIREBASE_PROJECT_ID` | Environment Variable | Firebase project ID verified against ID token `aud` and `iss` claims (e.g., `peerless-dispatcher-tpd8p`). |
| `DEMO_SESSION_SECRET` | Encrypted Secret | High-entropy random secret (32+ characters) used to HMAC-sign Demo Sandbox tokens. |
| `VITE_FIREBASE_API_KEY` | Build/Env Variable | Public Firebase Web SDK API key, embedded in the frontend build. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Build/Env Variable | Firebase Auth domain (`<project-id>.firebaseapp.com`). |
| `VITE_FIREBASE_PROJECT_ID` | Build/Env Variable | Firebase project ID for client initialization. |
| `VITE_FIREBASE_APP_ID` | Build/Env Variable | Firebase Web App ID. |
| `VITE_API_BASE_URL` | Optional Build Variable | Leave unset/empty for same-origin Cloudflare Pages Functions (`/api/*`), or set to an external Worker URL if hosting the Worker separately. |

### 4. Firebase Authorized Domains
To allow Google Sign-In on your Cloudflare deployment (`https://mountain-66.shuvamjana1.workers.dev`):
1. Open the **Firebase Console → Authentication → Settings → Authorized domains**.
2. Add `mountain-66.shuvamjana1.workers.dev` (and any custom domain or preview subdomain if needed).

### 5. Database Schema Push / Migration
Run Drizzle schema push or the SQL migration against your target PostgreSQL database before first use:
```bash
# Option A: Run the full SQL schema migration in psql or your PostgreSQL console
psql "$POSTGRES_URL" -f supabase/migrations/0001_mountain_66_schema.sql

# Option B: Push schema with Drizzle Kit
npx drizzle-kit push --config=src/db/drizzle.config.ts
```

---

## Bun Blocked-Install Lifecycle Scripts Review

Running `bun pm untrusted` lists three package lifecycle scripts blocked by default:
- `@google/genai` (`[preinstall]: echo 'preinstall: no-op'`): A literal no-op shell echo.
- `protobufjs` (`[postinstall]: node scripts/postinstall`): Optional CLI/deprecation check for `protobufjs` (transitive dependency of `firebase-admin`); not required at build or runtime.
- `@firebase/util` (`[postinstall]: node ./postinstall.js`): Generates legacy CJS/ESM compatibility stubs for older bundlers; Vite 8 and Cloudflare Workers resolve package `exports` directly without it.

**Decision**: None of these three scripts are required for building, testing, or deploying MOUNTAIN 66. Leave them untrusted (`trustedDependencies` is intentionally omitted) to minimize supply-chain risk.

---

## Local Development & Testing Commands

```bash
# Start local Vite + Cloudflare Web Fetch API bridge on port 3000
npm run dev

# TypeScript check
npm run lint

# Run pure domain, Web Crypto auth, and Cloudflare API handler unit tests
npx --yes tsx --test src/tests/domain.test.ts

# Run live PostgreSQL database integration tests (requires configured PostgreSQL env)
npx --yes tsx --test src/tests/integration-db.test.ts

# Production Vite build (outputs static frontend to dist/)
npm run build
```
