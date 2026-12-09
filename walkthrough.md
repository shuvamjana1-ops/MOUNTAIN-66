# Security Summary

**Reviewed Files**: 34
**Issues Resolved**: 3

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unsigned Demo Sandbox Tokens & Browser Storage | `src/middleware/auth.ts` & `src/context/AuthContext.tsx` | 35 | Demo Sandbox sessions accepted raw client-supplied `demo:<sessionId>` strings stored in `localStorage` without cryptographic signature verification. | Medium | Fixed | Added HMAC-SHA256 token signing and constant-time verification (`createSignedDemoToken` / `verifySignedDemoToken`) via `POST /api/auth/demo-session`, and moved the demo bearer token strictly into React/JS memory instead of `localStorage`. |
| Firebase Browser Key Rotation & Git Export Exclusion | `src/lib/firebase.ts` & `.gitignore` | 3 | `firebase-applet-config.json` contains the public Firebase Web SDK identifier (`apiKey`) and was not listed in `.gitignore` or overridable via environment variables when rotating keys. | Low | Fixed | Added `VITE_FIREBASE_API_KEY` (and `VITE_FIREBASE_*`) environment variable override support in `src/lib/firebase.ts`, added placeholders in `.env.example`, and excluded `firebase-applet-config.json` in `.gitignore`. |
| DOM Container Clearing | `src/components/mountain/MountainViewport3D.tsx` | 330 | Used `container.innerHTML = ''` when mounting the WebGL canvas element. | Low | Fixed | Replaced with `container.replaceChildren()` to eliminate all `innerHTML` usage across the codebase. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Cloud SQL Credentials & Private Secrets | `src/db/index.ts` & `src/db/drizzle.config.ts` | Database passwords (`SQL_PASSWORD`, `SQL_ADMIN_PASSWORD`) are read exclusively on the backend from `process.env` and never bundled or sent to the browser. |
| Scoped Firebase Web SDK Config | `src/lib/firebase.ts` & `src/lib/firebase-admin.ts` | The Firebase Web `apiKey` only identifies the Firebase project for client sign-in; all privileged token verification (`adminAuth.verifyIdToken`) and database queries happen on the server. |
| Parameterized Database Queries | `src/services/mountain-repository.ts` | All PostgreSQL reads, atomic check-in transactions, and journal updates use Drizzle ORM parameterized queries with strict `userId` ownership filters. |
| Server-Side Input Validation | `server.ts` & `src/lib/validation/schemas.ts` | Every `POST` and `PATCH` API route validates request bodies with Zod schemas and enforces `requireAuth` middleware before reaching database logic. |

## PoC Verification

### Unsigned Demo Sandbox Token Forgery

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Cryptographic Signature on Demo Sandbox Session Tokens |
| Impact | Medium |
| Affected File | `src/middleware/auth.ts:35` |
| Test Scenario | Sending `Authorization: Bearer demo:sandbox_victim99` or a tampered `demo:sandbox_victim99.<other_signature>` header to `GET /api/challenges` |

#### How It Was Fixed
Demo sandbox tokens are now issued exclusively by the backend (`POST /api/auth/demo-session`) with an HMAC-SHA256 signature computed over the session ID using a server-side secret (`process.env.DEMO_SESSION_SECRET` with a 32-byte `crypto.randomBytes(32)` in-memory fallback) and verified in constant time with `crypto.timingSafeEqual`. On the client, the signed token is stored only in React/JavaScript memory rather than `localStorage`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with `Authorization: Bearer demo:sandbox_victim99` arrives at `requireAuth` in `src/middleware/auth.ts:60` | Token enters authentication middleware |
| 2 | `verifySignedDemoToken(token)` in `src/middleware/auth.ts:29` checks for a `.` separator, 64-character hex signature, and compares the HMAC-SHA256 digest via `crypto.timingSafeEqual` | Signature check fails (`returns null`) |
| 3 | `requireAuth` in `src/middleware/auth.ts:75` rejects the request | **Handled Safely (`401 Unauthorized`)** |

#### Conclusion
**Fix Verified** - Clients can no longer forge or predict another demo user's session ID because every `demo:` bearer token requires a valid server-generated HMAC-SHA256 signature.
