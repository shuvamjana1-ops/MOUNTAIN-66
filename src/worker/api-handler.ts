import {
  authenticateRequestWeb,
  CloudflareEnv,
  createSignedDemoTokenWeb,
} from '../lib/cloudflare-auth.ts';
import { resolveRequestDatabase } from '../db/cloudflare-db.ts';
import {
  correctExistingCheckin,
  createChallengeForUser,
  deleteUserAccountData,
  DomainOperationError,
  ensureDemoSeededChallenge,
  ensureUserProfile,
  getChallengeDetailForUser,
  listUserChallenges,
  submitAtomicCheckin,
  updateCheckinJournalNote,
  updateUserProfile,
} from '../services/mountain-repository.ts';
import {
  correctCheckinSchema,
  createChallengeSchema,
  submitCheckinSchema,
  updateJournalNoteSchema,
  updateProfileSchema,
} from '../lib/validation/schemas.ts';

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new DomainOperationError(
      'INVALID_JSON',
      'Request body must be valid JSON.',
      400,
    );
  }
}

function errorToResponse(
  error: unknown,
  fallbackMessage: string,
  includeCode = false,
): Response {
  if (error instanceof DomainOperationError) {
    return jsonResponse(
      includeCode
        ? { error: error.message, code: error.code }
        : { error: error.message, code: error.code },
      error.statusCode,
    );
  }
  const message =
    error instanceof Error ? error.message : fallbackMessage;
  if (message.startsWith('Unauthorized:') || message.includes('Firebase ID token')) {
    return jsonResponse({ error: message }, 401);
  }
  return jsonResponse(
    includeCode ? { error: message, code: 'SERVER_ERROR' } : { error: message },
    500,
  );
}

/**
 * Pure Web-Standards Fetch API handler for all `/api/*` endpoints.
 * Runs identically in Cloudflare Pages Functions (`functions/api/[[route]].ts`),
 * Cloudflare Workers (`src/worker/index.ts`), and local Vite/Node (`server.ts`).
 */
export async function handleApiRequest(
  request: Request,
  env?: CloudflareEnv,
  waitUntil?: (promise: Promise<unknown>) => void,
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  // Public endpoint: POST /api/auth/demo-session (issues server-signed HMAC demo token)
  if (pathname === '/api/auth/demo-session' && method === 'POST') {
    const token = await createSignedDemoTokenWeb(undefined, env);
    return jsonResponse({ token }, 200);
  }

  // All remaining /api/* routes require a verified Firebase ID token or HMAC-signed demo token
  let user;
  try {
    user = await authenticateRequestWeb(request, env);
  } catch (authErr: unknown) {
    const msg =
      authErr instanceof Error
        ? authErr.message
        : 'Unauthorized: Invalid authentication token';
    return jsonResponse({ error: msg }, 401);
  }

  const dbConn = await resolveRequestDatabase(env);
  const cleanupDb = async () => {
    await dbConn.close();
  };

  try {
    // -------------------------------------------------------------------------
    // /api/profile (GET, PATCH, DELETE)
    // -------------------------------------------------------------------------
    if (pathname === '/api/profile') {
      if (method === 'GET') {
        const profile = await ensureUserProfile(
          {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            isDemo: user.isDemo,
          },
          dbConn.db,
        );
        if (user.isDemo) {
          await ensureDemoSeededChallenge(user.uid, false, dbConn.db);
        }
        return jsonResponse({ profile });
      }

      if (method === 'PATCH') {
        await ensureUserProfile(
          {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            isDemo: user.isDemo,
          },
          dbConn.db,
        );
        const rawBody = await parseJsonBody(request);
        const parsed = updateProfileSchema.safeParse(rawBody);
        if (!parsed.success) {
          return jsonResponse(
            {
              error:
                parsed.error.issues[0]?.message || 'Invalid profile data.',
              code: 'VALIDATION_ERROR',
            },
            400,
          );
        }
        const profile = await updateUserProfile(
          user.uid,
          parsed.data,
          user.isDemo,
          dbConn.db,
        );
        return jsonResponse({ profile });
      }

      if (method === 'DELETE') {
        await deleteUserAccountData(user.uid, dbConn.db);
        return jsonResponse({ deleted: true });
      }
    }

    // -------------------------------------------------------------------------
    // /api/demo/reset (POST)
    // -------------------------------------------------------------------------
    if (pathname === '/api/demo/reset' && method === 'POST') {
      await ensureUserProfile(
        {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          isDemo: user.isDemo,
        },
        dbConn.db,
      );
      const challenge = await ensureDemoSeededChallenge(
        user.uid,
        true,
        dbConn.db,
      );
      return jsonResponse({ challenge });
    }

    // -------------------------------------------------------------------------
    // /api/challenges (GET, POST)
    // -------------------------------------------------------------------------
    if (pathname === '/api/challenges') {
      if (method === 'GET') {
        await ensureUserProfile(
          {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            isDemo: user.isDemo,
          },
          dbConn.db,
        );
        if (user.isDemo) {
          await ensureDemoSeededChallenge(user.uid, false, dbConn.db);
        }
        const challenges = await listUserChallenges(user.uid, dbConn.db);
        return jsonResponse({ challenges });
      }

      if (method === 'POST') {
        await ensureUserProfile(
          {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            isDemo: user.isDemo,
          },
          dbConn.db,
        );
        const rawBody = await parseJsonBody(request);
        const parsed = createChallengeSchema.safeParse(rawBody);
        if (!parsed.success) {
          return jsonResponse(
            {
              error:
                parsed.error.issues[0]?.message || 'Invalid challenge input.',
              code: 'VALIDATION_ERROR',
            },
            400,
          );
        }
        const challenge = await createChallengeForUser(
          user.uid,
          parsed.data,
          dbConn.db,
        );
        return jsonResponse({ challenge }, 201);
      }
    }

    // -------------------------------------------------------------------------
    // Dynamic routes under /api/challenges/:id...
    // -------------------------------------------------------------------------
    const challengeDetailMatch = pathname.match(
      /^\/api\/challenges\/([^/]+)$/,
    );
    if (challengeDetailMatch && method === 'GET') {
      const challengeId = decodeURIComponent(challengeDetailMatch[1]);
      const detail = await getChallengeDetailForUser(
        user.uid,
        challengeId,
        dbConn.db,
      );
      return jsonResponse(detail);
    }

    const checkinsMatch = pathname.match(
      /^\/api\/challenges\/([^/]+)\/checkins$/,
    );
    if (checkinsMatch && method === 'POST') {
      const challengeId = decodeURIComponent(checkinsMatch[1]);
      const rawBody = await parseJsonBody(request);
      const parsed = submitCheckinSchema.safeParse(rawBody);
      if (!parsed.success) {
        return jsonResponse(
          {
            error:
              parsed.error.issues[0]?.message || 'Invalid check-in request.',
            code: 'VALIDATION_ERROR',
          },
          400,
        );
      }

      const outcome = await submitAtomicCheckin(
        {
          uid: user.uid,
          challengeId,
          result: parsed.data.result,
          requestedLocalDate: parsed.data.localDate,
          note: parsed.data.note || undefined,
        },
        dbConn.db,
      );

      const detail = await getChallengeDetailForUser(
        user.uid,
        challengeId,
        dbConn.db,
      );

      return jsonResponse(
        {
          ...detail,
          latestCheckin: outcome.checkin,
          unlockedAchievements: outcome.unlockedAchievements,
        },
        201,
      );
    }

    const correctionsMatch = pathname.match(
      /^\/api\/challenges\/([^/]+)\/corrections$/,
    );
    if (correctionsMatch && method === 'POST') {
      const challengeId = decodeURIComponent(correctionsMatch[1]);
      const rawBody = await parseJsonBody(request);
      const parsed = correctCheckinSchema.safeParse(rawBody);
      if (!parsed.success) {
        return jsonResponse(
          {
            error:
              parsed.error.issues[0]?.message || 'Invalid correction input.',
            code: 'VALIDATION_ERROR',
          },
          400,
        );
      }

      await correctExistingCheckin(
        {
          uid: user.uid,
          challengeId,
          input: parsed.data,
        },
        dbConn.db,
      );

      const detail = await getChallengeDetailForUser(
        user.uid,
        challengeId,
        dbConn.db,
      );
      return jsonResponse(detail);
    }

    const journalNoteMatch = pathname.match(
      /^\/api\/challenges\/([^/]+)\/checkins\/([^/]+)\/note$/,
    );
    if (journalNoteMatch && method === 'PATCH') {
      const challengeId = decodeURIComponent(journalNoteMatch[1]);
      const checkinId = decodeURIComponent(journalNoteMatch[2]);
      const rawBody = await parseJsonBody(request);
      const parsed = updateJournalNoteSchema.safeParse(rawBody);
      if (!parsed.success) {
        return jsonResponse(
          {
            error:
              parsed.error.issues[0]?.message || 'Invalid journal note input.',
            code: 'VALIDATION_ERROR',
          },
          400,
        );
      }

      await updateCheckinJournalNote(
        {
          uid: user.uid,
          challengeId,
          checkinId,
          note: parsed.data.note,
        },
        dbConn.db,
      );

      const detail = await getChallengeDetailForUser(
        user.uid,
        challengeId,
        dbConn.db,
      );
      return jsonResponse(detail);
    }

    return jsonResponse({ error: `API route not found: ${method} ${pathname}` }, 404);
  } catch (error: unknown) {
    return errorToResponse(error, 'Internal server error', true);
  } finally {
    if (waitUntil) {
      waitUntil(cleanupDb());
    } else {
      await cleanupDb();
    }
  }
}
