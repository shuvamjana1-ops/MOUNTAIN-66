# MOUNTAIN 66 — Product Requirements Document (PRD)

**Version:** 1.0  
**Status:** Development-ready specification  
**Product type:** Responsive full-stack web application  
**Primary experience:** Interactive 3D habit-improvement journey  
**Working tagline:** One Day. One Step. One Mountain.

---

## 1. Product overview

MOUNTAIN 66 helps people work toward changing an unwanted habit through a visual, 66-unit mountain challenge. A user defines a habit-improvement goal, receives a mountain representing 66 units of effort, and checks in each day.

- A successful day removes one mountain unit.
- A reported relapse adds one mountain unit.
- A missed check-in is recorded as unknown and does not automatically count as a relapse.
- The mountain's 3D geometry changes to represent the current remaining units.
- Historical check-ins remain visible; a setback never erases the user's history.

The 66 units are a motivational product mechanic, not a medical or scientific promise that habits change in exactly 66 days. The product should use supportive language and avoid shame, punishment, or exaggerated claims.

## 2. Problem statement

Many habit trackers rely heavily on streak counters and abstract percentages. A single setback can make users feel that all their progress has been lost. MOUNTAIN 66 makes progress tangible through a persistent 3D mountain and treats setbacks as part of a longer journey.

## 3. Goals

### 3.1 Product goals

1. Make daily habit check-ins quick and understandable.
2. Make progress visible through a persistent, responsive 3D mountain.
3. Preserve a complete and trustworthy history of user actions.
4. Support setbacks without shaming or resetting the user's journey.
5. Provide a secure, responsive experience on desktop and mobile browsers.

### 3.2 Success measures

- A new user can create a challenge without assistance.
- A daily check-in takes less than one minute.
- Check-ins cannot be duplicated for the same challenge and local date.
- Mountain state remains correct after refresh and sign-in on another device.
- Users can distinguish successful, relapse, and missed days.
- The application remains usable if WebGL is unavailable or the device is low-powered.

## 4. Non-goals for v1

- Medical, therapeutic, diagnostic, or addiction-treatment functionality.
- AI diagnosis or claims that the app can guarantee behavior change.
- Social feeds, public leaderboards, chat, or competitive rankings.
- Payments or subscriptions.
- Native iOS or Android applications.
- Complex multiplayer or shared mountains.
- Automatic detection of user behavior.

## 5. Target users and use cases

### Primary users

People who want a structured, encouraging way to work on a personal habit.

### Core user stories

- As a visitor, I want to understand the product before signing up.
- As a user, I want to register and securely access my account.
- As a user, I want to create a habit challenge with clear success criteria.
- As a user, I want to see a 3D mountain representing my remaining units.
- As a user, I want to record a successful day or a relapse.
- As a user, I want missed days to remain unknown rather than being treated as failure.
- As a user, I want to review my calendar and progress history.
- As a user, I want my mountain to remain consistent across devices.
- As a user, I want to correct an accidental check-in through a transparent correction flow.

## 6. Core product rules and domain logic

### 6.1 Initial challenge state

- Every new challenge starts with `initial_units = 66`.
- `remaining_units = 66`.
- `successful_days = 0`.
- `relapse_count = 0`.
- Challenge status is `active`.

### 6.2 Check-in actions

Each active challenge allows at most one final check-in per local calendar date.

**Success**
- Record a `success` event.
- Decrease remaining units by one, never below zero.
- Increase successful-day count by one.
- If remaining units becomes zero, mark the challenge completed and store its completion timestamp/date.

**Relapse**
- Record a `relapse` event.
- Increase remaining units by one.
- Increase relapse count by one.
- Do not delete or decrement historical successful-day count.

**Missed / no check-in**
- No event is created automatically.
- A missing date is displayed as `missed` or `not checked in` in the calendar.
- It does not change remaining units.

### 6.3 Progress definitions

- `remaining_units`: current mountain units left to remove.
- `units_removed_net`: `initial_units - remaining_units`. This can be negative if repeated relapses add more units than the initial amount; the UI should avoid showing a negative completion percentage.
- `successful_days`: total success events, including successes later offset by relapses.
- `relapse_count`: total relapse events.
- `challenge_day`: calendar-day number since the challenge start date, based on the user's chosen timezone.
- `net_progress_percent`: clamp `((66 - remaining_units) / 66) * 100` to the range 0–100 for display. If remaining units exceed 66, show 0% and explain that extra units were added after setbacks.
- The challenge can take longer than 66 calendar days. It completes only when remaining units reaches zero.

### 6.4 Boundary cases

- If remaining units is zero, a challenge is completed and ordinary check-ins are disabled.
- A relapse can increase remaining units above 66.
- A user cannot submit two check-ins for the same challenge and local date.
- A user cannot submit a check-in for a future date.
- A user should not be able to silently rewrite historical records.
- Corrections must be an explicit operation that records the old value, new value, reason (optional), actor, and timestamp in an audit trail. For v1, a simple correction flow can be deferred if it risks delaying core functionality; at minimum provide support/admin-safe handling rather than editing database rows directly.
- Use a consistent timezone strategy. Store timestamps in UTC and store the challenge's IANA timezone (for example, `Asia/Kolkata`) so local-day uniqueness is deterministic.

## 7. Functional requirements

### FR-01: Landing page
- Explain the concept in concise copy.
- Show a preview of the mountain experience.
- Provide sign-up and login calls to action.
- Explain that 66 is a motivational challenge, not a guaranteed habit-change timeline.

### FR-02: Authentication
- Email/password sign-up and login using Supabase Auth.
- Logout.
- Password reset flow.
- Protect all private routes.
- Optional Google OAuth only if credentials are configured; do not block core functionality on OAuth.

### FR-03: Onboarding and challenge creation
- Ask for habit/challenge name.
- Ask for a short description (optional).
- Ask the user to define what counts as a successful day.
- Ask for the user's timezone; default from browser only as a suggestion and allow editing.
- Optional reminder preference/time.
- Explain the success, relapse, and missed-day rules before starting.
- Create a challenge with 66 initial units.

### FR-04: Dashboard
- Display active challenge name and status.
- Display challenge day, remaining units, successful days, relapse count, and progress percentage.
- Display the 3D mountain.
- Provide daily check-in actions.
- Show a friendly state when today's check-in is already complete.
- Provide navigation to history, analytics, settings, and challenge details.

### FR-05: 3D mountain
- Use React Three Fiber / Three.js.
- Generate deterministic terrain from a stored challenge seed.
- Map remaining units to mountain height/terrain profile.
- Animate terrain transitions smoothly after a successful check-in or relapse.
- Keep camera controls simple and mobile-friendly.
- Use optimized geometry, compressed textures where possible, and lazy-load the 3D scene.
- Respect `prefers-reduced-motion`.
- Provide a static fallback illustration or CSS-based progress visualization when WebGL is unavailable.
- Ensure the scene does not block the daily check-in controls.

### FR-06: Daily check-in
- Provide two explicit actions: “I met my goal” and “I had a setback”.
- Explain the effect before confirmation.
- Submit to a secure server-side endpoint or Supabase database function.
- Enforce one final check-in per challenge per local date at the database level.
- Update the dashboard only after the server confirms success.
- Handle duplicate, offline, expired-session, and server-error states.

### FR-07: Journey history
- Show a calendar or timeline.
- Distinguish success, relapse, and no check-in.
- Allow filtering by month.
- Preserve historical records.

### FR-08: Analytics
- Show total successful days, total relapses, remaining units, calendar duration, and current/longest success streak if calculated accurately.
- Do not conflate streak with overall progress.
- Use accessible charts and labels.

### FR-09: Achievements
- Award non-punitive milestones such as 7, 14, 30, 45, and 66 successful days.
- Achievements should be based on clearly defined metrics.
- Avoid implying that an achievement means a habit is permanently changed.

### FR-10: Settings
- Update display name.
- Set timezone.
- Configure or disable reminders.
- Provide account sign-out.
- Provide account/data deletion request flow or clearly documented process.

### FR-11: Notifications
- Notifications are optional.
- For v1, in-app reminder preferences may be implemented first.
- Browser push/email notifications are optional and must require explicit opt-in.
- Never send notifications that expose sensitive habit details on a shared lock screen by default. Use neutral wording such as “Your daily check-in is ready.”

## 8. UX and visual design

### Design direction

- Premium, calm, immersive, outdoors-inspired.
- Dark charcoal/navy interface with restrained green, stone, and warm sunrise accents.
- Large cinematic mountain area on the dashboard.
- Clear typography, generous spacing, accessible contrast.
- Avoid excessive gamification, flashing effects, or guilt-based copy.
- Mobile-first responsive layout.

### Main routes

- `/` — landing page
- `/login` — login
- `/signup` — registration
- `/onboarding` — create first challenge
- `/dashboard` — active challenge dashboard
- `/mountains` — user's challenges
- `/history/[challengeId]` — journey calendar/timeline
- `/analytics/[challengeId]` — analytics
- `/settings` — profile and preferences

### Key dashboard elements

1. Header with brand and account menu.
2. Active habit title and challenge day.
3. 3D mountain canvas.
4. Remaining units and progress summary.
5. Success and relapse check-in buttons.
6. Today's check-in status.
7. Recent journey history.
8. Navigation to analytics and settings.

### Accessibility

- Keyboard-accessible controls.
- Visible focus states.
- Semantic HTML and labels.
- Sufficient color contrast.
- Do not use color alone to communicate check-in status.
- Reduced-motion support.
- 3D fallback for WebGL-disabled devices.

## 9. Technical architecture

### Recommended stack

- Next.js (App Router) with React and TypeScript.
- Tailwind CSS.
- shadcn/ui or accessible custom components.
- Three.js with React Three Fiber and Drei.
- Framer Motion for interface transitions.
- Supabase Auth and PostgreSQL.
- Supabase Row Level Security.
- Zod for input validation.
- React Hook Form for forms.
- Recharts for analytics.
- Vitest and React Testing Library for unit/component tests.
- Playwright for end-to-end tests.
- Vercel for deployment.

Use current stable, mutually compatible package versions. Do not invent APIs or use deprecated packages.

### High-level architecture

```text
Browser
  |
  v
Next.js App (UI, routes, server actions/API)
  |                         |
  v                         v
Mountain Renderer       Supabase Auth
(React Three Fiber)          |
                             v
                      PostgreSQL Database
                             |
                      RLS + Constraints
                             |
                      Challenge/Check-in logic
```

### Suggested source structure

```text
src/
  app/
    page.tsx
    login/
    signup/
    onboarding/
    dashboard/
    mountains/
    history/[challengeId]/
    analytics/[challengeId]/
    settings/
    api/
      checkins/
  components/
    ui/
    layout/
    dashboard/
    mountain/
    habits/
    history/
    analytics/
  engine/
    mountain-generator.ts
    terrain-controller.ts
    progress-engine.ts
  lib/
    supabase/
    validation/
    dates/
  services/
    habit-service.ts
    challenge-service.ts
    checkin-service.ts
  hooks/
  types/
  tests/
supabase/
  migrations/
```

## 10. Database schema

Use UUID primary keys, foreign keys, timestamps, indexes, and RLS.

### profiles
- `id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- `display_name TEXT`
- `timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata'`
- `created_at TIMESTAMPTZ DEFAULT now()`
- `updated_at TIMESTAMPTZ DEFAULT now()`

### habits
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
- `name TEXT NOT NULL`
- `description TEXT`
- `success_criteria TEXT NOT NULL`
- `created_at TIMESTAMPTZ DEFAULT now()`
- `updated_at TIMESTAMPTZ DEFAULT now()`

### challenges
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
- `habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE`
- `initial_units INTEGER NOT NULL DEFAULT 66 CHECK (initial_units = 66)`
- `remaining_units INTEGER NOT NULL DEFAULT 66 CHECK (remaining_units >= 0)`
- `successful_days INTEGER NOT NULL DEFAULT 0 CHECK (successful_days >= 0)`
- `relapse_count INTEGER NOT NULL DEFAULT 0 CHECK (relapse_count >= 0)`
- `start_date DATE NOT NULL`
- `timezone TEXT NOT NULL`
- `terrain_seed TEXT NOT NULL`
- `status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','paused','archived'))`
- `completed_at TIMESTAMPTZ`
- `created_at TIMESTAMPTZ DEFAULT now()`
- `updated_at TIMESTAMPTZ DEFAULT now()`

### daily_checkins
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `challenge_id UUID NOT NULL REFERENCES challenges(id) ON DELETE CASCADE`
- `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
- `local_date DATE NOT NULL`
- `result TEXT NOT NULL CHECK (result IN ('success','relapse'))`
- `units_delta INTEGER NOT NULL CHECK (units_delta IN (-1,1))`
- `created_at TIMESTAMPTZ DEFAULT now()`
- `UNIQUE (challenge_id, local_date)`

### achievements
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
- `challenge_id UUID NOT NULL REFERENCES challenges(id) ON DELETE CASCADE`
- `achievement_type TEXT NOT NULL`
- `unlocked_at TIMESTAMPTZ DEFAULT now()`
- `UNIQUE (challenge_id, achievement_type)`

### Optional audit table
`checkin_corrections` should record the original event, corrected event, reason, user, and timestamp if check-in correction is implemented.

### Security
- Enable RLS on every user-owned table.
- Policies must restrict reads and writes to `auth.uid() = user_id`.
- Do not expose the Supabase service-role key in browser code.
- Prefer a PostgreSQL function/RPC or secure server-side transaction for check-ins so the challenge update and check-in insert happen atomically.
- Validate challenge ownership and active status inside the transaction, not only in the UI.
- Add database constraints and indexes for uniqueness and common queries.

## 11. Check-in transaction requirements

Implement a database function or secure server-side transaction that:

1. Authenticates the caller.
2. Verifies the challenge belongs to the caller.
3. Verifies challenge status is active.
4. Validates the requested local date against the challenge timezone and prevents future dates.
5. Inserts the check-in row.
6. Relies on the unique constraint to prevent duplicate daily check-ins.
7. Updates remaining units and counters atomically.
8. Marks the challenge completed when remaining units reaches zero.
9. Returns the updated challenge state and check-in.
10. Rolls back all changes if any step fails.

Success uses `units_delta = -1`; relapse uses `units_delta = +1`. Do not trust a client-provided `units_delta`; derive it from the validated `result` on the server/database.

## 12. 3D mountain implementation requirements

- Build the mountain procedurally using deterministic seeded noise.
- Keep the same terrain identity across reloads and devices by storing `terrain_seed`.
- Map remaining units to a normalized terrain-height factor. The visual mapping should be smooth and monotonic.
- Use geometry deformation or controlled terrain layers so the mountain visibly shrinks/expands without abrupt replacement.
- At zero units, transition to a peaceful valley/summit-complete environment rather than rendering invalid zero-scale geometry.
- Add subtle clouds, fog, lighting, and particles only where performance permits.
- Use lazy loading and dynamic imports for the 3D scene.
- Detect WebGL support and render a static fallback.
- Provide low/medium/high quality settings or adaptive pixel ratio.
- Do not make the 3D canvas the only way to access challenge actions.

## 13. API / service contracts

Suggested endpoints or server actions:

- `POST /api/challenges` — create habit and 66-unit challenge.
- `GET /api/challenges` — list current user's challenges.
- `GET /api/challenges/:id` — fetch challenge and summary.
- `POST /api/challenges/:id/checkins` — submit success or relapse.
- `GET /api/challenges/:id/checkins?month=YYYY-MM` — fetch history.
- `GET /api/challenges/:id/analytics` — fetch metrics.
- `PATCH /api/profile` — update profile/timezone/preferences.

All endpoints must authenticate, validate input with Zod, verify ownership, and return structured errors. Never rely on a user ID supplied by the browser to establish ownership.

## 14. Error and empty states

Design clear states for:
- No challenge created yet.
- Today's check-in already submitted.
- Duplicate check-in conflict.
- Network offline.
- Session expired.
- Challenge paused/completed.
- WebGL unsupported.
- Mountain scene still loading.
- Database/server error.
- No analytics history yet.

Do not show a successful animation until the server confirms the transaction.

## 15. Testing plan

### Unit tests
- Success decrements remaining units by one.
- Relapse increments remaining units by one.
- Remaining units never become negative.
- Success count and relapse count remain correct.
- Completion occurs at zero.
- Progress display is clamped to 0–100%.
- Missed days do not change mountain state.
- Timezone/local-date logic handles date boundaries.

### Integration tests
- Check-in inserts and challenge update are atomic.
- Duplicate local-date check-ins are rejected.
- Users cannot access another user's challenge.
- Completed challenges reject check-ins.
- Invalid/future dates are rejected.

### End-to-end tests
- Sign up and sign in.
- Create a challenge.
- Submit success.
- Submit relapse on a later date.
- Refresh and verify persisted mountain state.
- View calendar and analytics.
- Test mobile layout and WebGL fallback.

## 16. Performance and reliability

- Lazy-load 3D dependencies.
- Keep initial page load lightweight.
- Use optimized geometry and textures.
- Avoid unnecessary React re-renders of the 3D scene.
- Use server-side pagination for long histories.
- Add loading skeletons and error boundaries.
- Ensure the core app remains usable on mobile networks.
- Avoid loading large external 3D models unless they materially improve the experience.

## 17. Privacy and safety

- Habit data is private by default.
- Never expose habit names in public URLs, public profiles, or notifications by default.
- Do not sell or publicly display user habit data.
- Provide clear privacy and data deletion information.
- Use neutral reminder text.
- Avoid shame, threats, punishment, or manipulative streak-loss mechanics.
- Include a short note that the product is a self-tracking tool, not professional medical care.

## 18. Delivery phases

### Phase 1 — Foundation
Project setup, design tokens, Supabase configuration, authentication, route protection.

### Phase 2 — Core habit flow
Onboarding, habit creation, challenge creation, dashboard shell.

### Phase 3 — Mountain engine
Procedural 3D mountain, deterministic terrain, progress-to-height mapping, animation, fallback.

### Phase 4 — Check-in engine
Atomic success/relapse transaction, duplicate protection, challenge completion.

### Phase 5 — History and analytics
Calendar, metrics, streak calculations, achievements.

### Phase 6 — Quality and security
RLS review, tests, accessibility, responsive layout, performance tuning.

### Phase 7 — Deployment
Environment configuration, migrations, Vercel deployment, production smoke tests.

## 19. Definition of done for v1

MOUNTAIN 66 v1 is ready when:

- A user can sign up and log in.
- A user can create a habit challenge.
- Every new challenge begins at 66 units.
- A success removes exactly one unit.
- A relapse adds exactly one unit.
- A missed day does not alter units.
- Duplicate daily check-ins are prevented at database level.
- The 3D mountain visibly and consistently reflects remaining units.
- The state survives refresh and cross-device login.
- Users can see their check-in history.
- RLS prevents cross-user data access.
- The app is responsive and has a WebGL fallback.
- Automated tests cover core calculations and authorization.
- The app is deployed with secrets stored securely.

---

**Product principle:** The mountain can grow after a setback, but the user's history and dignity remain intact. The purpose is to encourage consistency, reflection, and recovery—not perfection.
