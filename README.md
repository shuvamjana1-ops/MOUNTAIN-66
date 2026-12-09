# MOUNTAIN 66 — Interactive 3D Habit-Improvement Journey

**One Day. One Step. One Mountain.**

MOUNTAIN 66 turns habit improvement into a persistent, visual 66-unit 3D mountain journey. When you create a habit challenge, a deterministic procedural 3D mountain is generated from your challenge seed.
- **Goal Met (`success`)**: Removes **1 unit** from your mountain (never below 0) and increments your cumulative `successful_days`. When `remaining_units` reaches `0`, the mountain settles into a peaceful alpine valley and completes the challenge.
- **Setback (`relapse`)**: Adds **1 unit** to your mountain and increments `relapse_count`, while **never** erasing or decrementing your historical `successful_days` or earned milestones.
- **No Check-in (`missed`)**: Unlogged calendar days are displayed honestly as “No check-in” and never trigger an automatic relapse or unit penalty.
- **Daily Journaling**: Every check-in supports an optional reflection note (up to 280 characters) stored in PostgreSQL and displayed directly on the monthly History Calendar view with an interactive inspector and editor.
- **Supportive Daily Reminders**: Opt-in local-time reminder scheduler and Browser Push Notification service using calm, non-shaming, privacy-safe wording (`"Your daily check-in is ready..."`).

---

## Architecture & Stack

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + React Router
- **3D Procedural Engine**: Three.js (`src/engine/mountain-generator.ts`, `src/engine/terrain-controller.ts`, `src/components/mountain/MountainViewport3D.tsx`) with seeded multi-fractal FBM noise, slope-based biome vertex coloring, `RoomEnvironment` PBR lighting, composite `THREE.Group` base camp & summit cairn models, software-WebGL adaptive pacing (`isSoftwareGl` + `afterDraw`), and a deterministic 2D SVG topographic fallback (`MountainFallbackView.tsx`).
- **Database & Auth**:
  - **Live Provisioned Stack**: Google Cloud SQL for PostgreSQL + Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`) + Firebase Authentication (Google Sign-In via OAuth + isolated PostgreSQL Demo Sandbox mode).
  - **Supabase Migration & Atomic RPC**: Complete PostgreSQL DDL, Row Level Security (RLS) policies, indexes, and the `public.submit_daily_checkin` PL/pgSQL atomic transaction function are included in [`supabase/migrations/0001_mountain_66_schema.sql`](supabase/migrations/0001_mountain_66_schema.sql).
- **Validation & Forms**: Zod + React Hook Form (`src/lib/validation/schemas.ts`)
- **Analytics**: Recharts (`src/pages/AnalyticsPage.tsx`)

---

## Commands

```bash
# Start full-stack Express + Vite server on port 3000
npm run dev

# Run TypeScript typecheck / lint
npm run lint

# Run unit and PostgreSQL database integration tests
npx --yes tsx --test src/tests/domain.test.ts
npx --yes tsx --test src/tests/integration-db.test.ts

# Production build
npm run build
```

---

## Database Setup & Migrations

### 1. AI Studio Cloud SQL (PostgreSQL) — Pre-Configured
In this workspace, Cloud SQL PostgreSQL and Firebase Google OAuth are already provisioned and active. Schema changes in `src/db/schema.ts` are managed via Drizzle Kit (`src/db/drizzle.config.ts`).

### 2. External Supabase + Vercel Deployment Steps
If deploying externally with Supabase and Vercel:
1. Create a new Supabase project and open the **SQL Editor**.
2. Run the full migration script in `supabase/migrations/0001_mountain_66_schema.sql` to create `profiles`, `habits`, `challenges`, `daily_checkins`, `achievements`, and `checkin_corrections`, enable Row Level Security (`auth.uid() = user_id`), and register the `public.submit_daily_checkin` atomic RPC function.
3. Configure environment variables in Vercel (`.env.example`) and deploy.
