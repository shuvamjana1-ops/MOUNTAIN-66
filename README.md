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

## System Architecture

```text
+---------------------------------------------------------------------------------------------------+
|                                  CLIENT LAYER (React 19 + Vite 8)                                 |
|                                                                                                   |
|  +-----------------------------+  +-----------------------------+  +---------------------------+  |
|  | Content-Driven Responsive   |  | Procedural 3D Mountain      |  | Client Services & State   |  |
|  | Grid System (CSS Grid)      |  | Engine (Three.js + WebGL)   |  |                           |  |
|  |                             |  |                             |  | - AuthContext (Firebase   |  |
|  | - < 680px: 4-Col Mobile     |  | - Mulberry32 PRNG + 2D FBM  |  |   Google OAuth + In-Mem   |  |
|  |   + Fixed Bottom Nav        |  |   Simplex-like Ridge Noise  |  |   HMAC Demo Sandbox)      |  |
|  | - 680-1119px: 8-Col Tablet  |  | - Spring-Damper Elevation   |  | - IANA Timezone Boundary  |  |
|  |   + Vertical Side-Rail Nav  |  |   Morphing (66u -> 0u)      |  | - Local Reminder Engine   |  |
|  | - >= 1120px: 12-Col Desktop |  | - 2D SVG Contour Fallback   |  |   & Browser Push Alerts   |  |
|  |   + 264px Full Sidebar      |  |   for headless/low-GPU      |  |                           |  |
|  +-----------------------------+  +-----------------------------+  +---------------------------+  |
+-------------------------------------------------|-------------------------------------------------+
                                                  | HTTPS / JSON Fetch (/api/*)
                                                  | Authorization: Bearer <ID_TOKEN | DEMO_TOKEN>
                                                  v
+---------------------------------------------------------------------------------------------------+
|                     EDGE & SERVER API LAYER (Cloudflare Workers / Express Bridge)                 |
|                                                                                                   |
|  +----------------------------------------------+  +-------------------------------------------+  |
|  | Web Crypto Authentication & Security         |  | Pure Domain & Progress Engine             |  |
|  | (src/lib/cloudflare-auth.ts)                 |  | (src/engine/progress-engine.ts)           |  |
|  |                                              |  |                                           |  |
|  | - RS256 Firebase JWT verification via        |  | - Deterministic 66-Unit State Machine     |  |
|  |   Web Crypto API against Google Public JWKs  |  | - Success (-1u) vs Setback (+1u)          |  |
|  | - Constant-time HMAC-SHA256 verification     |  | - Independent Streak & Milestone Calculus |  |
|  |   for isolated Demo Sandbox sessions         |  | - Transparent Check-in Correction Audit   |  |
|  +----------------------------------------------+  +-------------------------------------------+  |
+-------------------------------------------------|-------------------------------------------------+
                                                  | Drizzle ORM (Cloudflare Hyperdrive / pg Pool)
                                                  v
+---------------------------------------------------------------------------------------------------+
|                               PERSISTENCE LAYER (PostgreSQL + Drizzle)                            |
|                                                                                                   |
|  +--------------+   +--------------+   +------------------+   +----------------+   +-----------+  |
|  |    users     |-->|    habits    |-->|    challenges    |-->| daily_checkins |   | user_     |  |
|  | (Firebase /  |   | (Name, Rule, |   | (seed, 66 units, |   | (unique per    |   | achieve-  |  |
|  |  Demo UID,   |   |  Motivation) |   |  remaining_units,|   |  challenge_id  |   | ments &   |  |
|  |  Timezone)   |   |              |   |  successful_days)|   |  + local_date) |   | audit_log)|  |
|  +--------------+   +--------------+   +------------------+   +----------------+   +-----------+  |
+---------------------------------------------------------------------------------------------------+
```

### 1. Content-Driven Responsive UI Architecture (`src/index.css` & `src/components/layout/ResponsiveLayout.tsx`)
Instead of arbitrary device-label breakpoints or shrinking desktop screens onto phones, MOUNTAIN 66 adapts its grid structure and navigation chrome at exact content-capacity thresholds:
- **Mobile Tier (`< 680px` / `< 42.5rem` — 4-Column Grid)**:
  - `16px` horizontal page margins, `16px` gutters, single-column focus flow.
  - Fixed **Bottom Navigation Bar** (`Home`, `My Mountains`, `Journey`, `Profile`) respecting `env(safe-area-inset-bottom)`.
  - Prioritizes the 3D mountain visualization first, daily check-in actions second, a compact 2×2 statistics group third, and collapsible `<ExpandableSection>` drawers for secondary logs and milestones.
- **Tablet Tier (`680px–1119px` / `42.5rem–69.99rem` — 8-Column Grid)**:
  - `24px` page margins, `16px` gutters, and a collapsible **Vertical Side-Rail Navigation** (`92px` icon+label rail expandable to `228px`).
  - Composes related views side by side (e.g., 5-column 3D Mountain + 3-column Daily Check-in on Dashboard; 3-column Mountain List + 5-column Selected Mountain Inspector on My Mountains).
- **Web / Desktop Tier (`>= 1120px` / `>= 70rem` — 12-Column Grid)**:
  - `24px` page margins and gutters, constrained max canvas width (`1440px`) and reading measure (`65ch`), paired with a full-height fixed-width **Sidebar Navigation** (`264px`).
  - Prominent central 3D mountain (`7 cols`), right-hand check-in and progress panel (`5 cols`), 4-card telemetry row (`3 cols each`), and side-by-side history and achievement panels (`6 cols + 6 cols`).

### 2. Procedural 3D Mountain Engine (`src/engine/mountain-generator.ts` & `src/engine/terrain-controller.ts`)
- **Deterministic Seeded Terrain**: Uses a `Mulberry32` PRNG and 4-octave Fractal Brownian Motion (FBM) ridge noise seeded by `challenge.terrainSeed` so a user's mountain silhouette is uniquely theirs across every session and device.
- **Smooth Elevation Morphing**: `TerrainController` interpolates between `currentUnits` and `targetUnits` using a critically damped spring solver (`stiffness = 7.5`, `damping = 4.2`), smoothly lowering the peak toward a calm alpine valley as `remaining_units` approaches `0` and triggering a particle burst on daily check-in.
- **High-DPI Canvas & Aspect-Ratio Stability**: Uses an `absolute inset-0` mount container with `requestAnimationFrame`-throttled `ResizeObserver` updates and dynamic camera distance scaling for narrow portrait viewports, plus an automatic 2D SVG contour fallback (`MountainFallbackView.tsx`) if WebGL is unavailable.

### 3. Deterministic 66-Unit Progress Engine (`src/engine/progress-engine.ts`)
- Pure, side-effect-free TypeScript state machine shared between the server API and unit test suite (`src/tests/domain.test.ts`).
- **Non-Punitive Progress Separation**: Consecutive streaks (`currentSuccessStreak`, `longestSuccessStreak`) and cumulative mountain progress (`remainingUnits`, `successfulDays`, `relapseCount`) are computed independently. A setback (`+1 unit`) never resets `successfulDays` or revokes earned milestone badges (`7`, `14`, `30`, `45`, `66` cumulative days).
- **Explicit Correction Audit Trail**: Modifying an already-logged day requires an explicit correction reason and records an immutable audit row (`checkin_corrections`) with `previous_result`, `new_result`, `reason`, and UTC timestamp.

### 4. Edge API & Authentication Layer (`src/worker/api-handler.ts` & `src/lib/cloudflare-auth.ts`)
- **Unified Web Fetch Handler**: All `/api/*` endpoints are implemented in `src/worker/api-handler.ts` using standard Web Fetch `Request`/`Response` objects. In production, Cloudflare Workers (`src/worker/index.ts`) and Cloudflare Pages Functions (`functions/api/[[route]].ts`) invoke `handleApiRequest` directly; in local dev, Express (`server.ts`) bridges `/api/*` requests to the exact same handler.
- **Zero-gRPC Web Crypto Auth**:
  - **Firebase ID Tokens (RS256)**: Verified via `crypto.subtle` against Google's public JWK set with strict validation of `alg`, `kid`, `aud`, `iss`, `sub`, `exp`, `iat`, and `auth_time`.
  - **Demo Sandbox Tokens (HMAC-SHA256)**: Signed and verified in constant time via `crypto.subtle.sign` / `crypto.subtle.verify` using `DEMO_SESSION_SECRET`, isolating each demo visitor in their own seeded PostgreSQL profile.

### 5. Relational Database Schema (`src/db/schema.ts` & `supabase/migrations/0001_mountain_66_schema.sql`)
- **`users`**: Climber profile (`id`, `email`, `display_name`, `timezone`, `reminder_enabled`, `reminder_time`, `is_demo`).
- **`habits`**: Habit definition (`id`, `user_id`, `name`, `description`, `success_criteria`).
- **`challenges`**: 66-unit mountain state (`id`, `user_id`, `habit_id`, `initial_units`, `remaining_units`, `successful_days`, `relapse_count`, `terrain_seed`, `status`, `timezone`, `start_date`, `completed_at`).
- **`daily_checkins`**: Daily log (`id`, `challenge_id`, `user_id`, `local_date`, `result`, `units_delta`, `note`), enforcing a database-level `UNIQUE (challenge_id, local_date)` constraint.
- **`checkin_corrections`**: Immutable audit log of explicit same-day or historical check-in corrections.
- **`user_achievements`**: Earned non-punitive milestone badges (`unique (challenge_id, achievement_type)`).

### 6. Directory Structure
```text
├── functions/api/[[route]].ts       # Cloudflare Pages Functions catch-all entry
├── src/
│   ├── components/
│   │   ├── layout/                  # ResponsivePageShell (4/8/12 grid), TopNav, SiteFooter
│   │   ├── mountain/                # MountainViewport3D (Three.js) & MountainFallbackView (SVG)
│   │   ├── notifications/           # DailyReminderBanner & NotificationSettingsPanel
│   │   └── shared/                  # ConfirmModal, SiteSearch, PageSeo, CopyButton
│   ├── context/AuthContext.tsx      # Firebase Google Auth & in-memory Demo Sandbox state
│   ├── db/
│   │   ├── schema.ts                # Drizzle ORM PostgreSQL table definitions & constraints
│   │   ├── cloudflare-db.ts         # Hyperdrive / TCP PostgreSQL resolver for Workers
│   │   └── index.ts                 # Local Node pg connection pool
│   ├── engine/
│   │   ├── mountain-generator.ts    # Seeded PRNG + 2D FBM procedural 3D mesh generator
│   │   ├── terrain-controller.ts    # Spring-damper elevation morphing & particle system
│   │   └── progress-engine.ts       # Pure 66-unit state machine & streak/milestone engine
│   ├── lib/
│   │   ├── cloudflare-auth.ts       # Web Crypto RS256 Firebase JWT & HMAC-SHA256 verifier
│   │   ├── dates/timezone.ts        # IANA timezone local-date formatter & validator
│   │   └── validation/schemas.ts    # Zod request/form validation schemas
│   ├── pages/                       # Landing, Dashboard, Mountains, History, Analytics, Onboarding, Settings
│   ├── services/mountain-service.ts # Transaction-safe PostgreSQL domain operations
│   ├── tests/                       # Pure domain unit tests & live PostgreSQL integration tests
│   └── worker/
│       ├── api-handler.ts           # Edge-compatible REST API router (/api/*)
│       └── index.ts                 # Standalone Cloudflare Worker entry point
├── supabase/migrations/             # SQL DDL schema & Row-Level Security (RLS) policies
├── server.ts                        # Local Express + Vite dev server bridging to api-handler.ts
└── wrangler.toml                    # Cloudflare Workers & Hyperdrive configuration
```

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
