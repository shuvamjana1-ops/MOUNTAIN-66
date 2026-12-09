import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import * as dotenv from 'dotenv';
import {
  requireAuth,
  AuthRequest,
  createSignedDemoToken,
} from './src/middleware/auth.ts';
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
} from './src/services/mountain-repository.ts';
import {
  correctCheckinSchema,
  createChallengeSchema,
  submitCheckinSchema,
  updateJournalNoteSchema,
  updateProfileSchema,
} from './src/lib/validation/schemas.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  // ===========================================================================
  // API ROUTES (All protected by requireAuth & Zod validation)
  // ===========================================================================

  // POST /api/auth/demo-session — Issues a server-signed HMAC Demo Sandbox bearer token
  app.post('/api/auth/demo-session', (_req, res) => {
    const token = createSignedDemoToken();
    res.json({ token });
  });

  // GET /api/profile — Synchronizes & returns current authenticated user's profile
  app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const profile = await ensureUserProfile({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        isDemo: user.isDemo,
      });

      // If this is a Demo Sandbox user with no challenges yet, seed the 66-unit challenge
      if (user.isDemo) {
        await ensureDemoSeededChallenge(user.uid, false);
      }

      res.json({ profile });
    } catch (error: unknown) {
      const status =
        error instanceof DomainOperationError ? error.statusCode : 500;
      const message =
        error instanceof Error ? error.message : 'Failed to load profile.';
      res.status(status).json({ error: message });
    }
  });

  // PATCH /api/profile — Updates user display name, IANA timezone, and reminder preferences
  app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      await ensureUserProfile({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        isDemo: user.isDemo,
      });

      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid profile data.',
          code: 'VALIDATION_ERROR',
        });
      }

      const profile = await updateUserProfile(
        user.uid,
        parsed.data,
        user.isDemo,
      );
      res.json({ profile });
    } catch (error: unknown) {
      const status =
        error instanceof DomainOperationError ? error.statusCode : 500;
      const message =
        error instanceof Error ? error.message : 'Failed to update profile.';
      res.status(status).json({ error: message });
    }
  });

  // DELETE /api/profile — Privacy & account data deletion flow
  app.delete('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      await deleteUserAccountData(user.uid);
      res.json({ deleted: true });
    } catch (error: unknown) {
      const status =
        error instanceof DomainOperationError ? error.statusCode : 500;
      const message =
        error instanceof Error ? error.message : 'Failed to delete user data.';
      res.status(status).json({ error: message });
    }
  });

  // GET /api/challenges — Lists current user's mountain challenges
  app.get('/api/challenges', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      await ensureUserProfile({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        isDemo: user.isDemo,
      });

      if (user.isDemo) {
        await ensureDemoSeededChallenge(user.uid, false);
      }

      const list = await listUserChallenges(user.uid);
      res.json({ challenges: list });
    } catch (error: unknown) {
      const status =
        error instanceof DomainOperationError ? error.statusCode : 500;
      const message =
        error instanceof Error ? error.message : 'Failed to list challenges.';
      res.status(status).json({ error: message });
    }
  });

  // POST /api/challenges — Creates a new habit and 66-unit mountain challenge
  app.post('/api/challenges', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      await ensureUserProfile({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        isDemo: user.isDemo,
      });

      const parsed = createChallengeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid challenge input.',
          code: 'VALIDATION_ERROR',
        });
      }

      const challenge = await createChallengeForUser(user.uid, parsed.data);
      res.status(201).json({ challenge });
    } catch (error: unknown) {
      const status =
        error instanceof DomainOperationError ? error.statusCode : 500;
      const message =
        error instanceof Error ? error.message : 'Failed to create challenge.';
      res.status(status).json({ error: message });
    }
  });

  // POST /api/demo/reset — Resets Demo Sandbox challenge back to a fresh 66-unit state
  app.post('/api/demo/reset', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      await ensureUserProfile({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        isDemo: user.isDemo,
      });

      const challenge = await ensureDemoSeededChallenge(user.uid, true);
      res.json({ challenge });
    } catch (error: unknown) {
      const status =
        error instanceof DomainOperationError ? error.statusCode : 500;
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to reset demo challenge.';
      res.status(status).json({ error: message });
    }
  });

  // GET /api/challenges/:id — Fetches challenge, check-ins, achievements, and analytics
  app.get('/api/challenges/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const detail = await getChallengeDetailForUser(
        user.uid,
        String(req.params.id),
      );
      res.json(detail);
    } catch (error: unknown) {
      const status =
        error instanceof DomainOperationError ? error.statusCode : 500;
      const code =
        error instanceof DomainOperationError ? error.code : 'SERVER_ERROR';
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to load challenge detail.';
      res.status(status).json({ error: message, code });
    }
  });

  // POST /api/challenges/:id/checkins — Atomic daily check-in (success or relapse)
  app.post(
    '/api/challenges/:id/checkins',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const user = req.user!;
        const parsed = submitCheckinSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error:
              parsed.error.issues[0]?.message || 'Invalid check-in request.',
            code: 'VALIDATION_ERROR',
          });
        }

        const outcome = await submitAtomicCheckin({
          uid: user.uid,
          challengeId: String(req.params.id),
          result: parsed.data.result,
          requestedLocalDate: parsed.data.localDate,
          note: parsed.data.note || undefined,
        });

        const detail = await getChallengeDetailForUser(
          user.uid,
          String(req.params.id),
        );

        res.status(201).json({
          ...detail,
          latestCheckin: outcome.checkin,
          unlockedAchievements: outcome.unlockedAchievements,
        });
      } catch (error: unknown) {
        const status =
          error instanceof DomainOperationError ? error.statusCode : 500;
        const code =
          error instanceof DomainOperationError ? error.code : 'SERVER_ERROR';
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to submit daily check-in.';
        res.status(status).json({ error: message, code });
      }
    },
  );

  // POST /api/challenges/:id/corrections — Transparent check-in correction with audit trail
  app.post(
    '/api/challenges/:id/corrections',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const user = req.user!;
        const parsed = correctCheckinSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error:
              parsed.error.issues[0]?.message || 'Invalid correction input.',
            code: 'VALIDATION_ERROR',
          });
        }

        await correctExistingCheckin({
          uid: user.uid,
          challengeId: String(req.params.id),
          input: parsed.data,
        });

        const detail = await getChallengeDetailForUser(
          user.uid,
          String(req.params.id),
        );

        res.json(detail);
      } catch (error: unknown) {
        const status =
          error instanceof DomainOperationError ? error.statusCode : 500;
        const code =
          error instanceof DomainOperationError ? error.code : 'SERVER_ERROR';
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to correct check-in.';
        res.status(status).json({ error: message, code });
      }
    },
  );

  // PATCH /api/challenges/:id/checkins/:checkinId/note — Add or update a daily reflection journal note
  app.patch(
    '/api/challenges/:id/checkins/:checkinId/note',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const user = req.user!;
        const parsed = updateJournalNoteSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error:
              parsed.error.issues[0]?.message || 'Invalid journal note input.',
            code: 'VALIDATION_ERROR',
          });
        }

        await updateCheckinJournalNote({
          uid: user.uid,
          challengeId: String(req.params.id),
          checkinId: String(req.params.checkinId),
          note: parsed.data.note,
        });

        const detail = await getChallengeDetailForUser(
          user.uid,
          String(req.params.id),
        );
        res.json(detail);
      } catch (error: unknown) {
        const status =
          error instanceof DomainOperationError ? error.statusCode : 500;
        const code =
          error instanceof DomainOperationError ? error.code : 'SERVER_ERROR';
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to save journal note.';
        res.status(status).json({ error: message, code });
      }
    },
  );

  // ===========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC ASSETS
  // ===========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MOUNTAIN 66 server listening on http://localhost:${PORT}`);
  });
}

startServer();
