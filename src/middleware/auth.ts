import crypto from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName: string;
  isDemo: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

const DEMO_SIGNING_SECRET =
  process.env.DEMO_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function createSignedDemoToken(requestedSessionId?: string): string {
  const cleanId =
    requestedSessionId && /^[a-zA-Z0-9_-]{6,48}$/.test(requestedSessionId)
      ? requestedSessionId
      : `sandbox_${crypto.randomBytes(8).toString('hex')}`;
  const signature = crypto
    .createHmac('sha256', DEMO_SIGNING_SECRET)
    .update(cleanId)
    .digest('hex');
  return `demo:${cleanId}.${signature}`;
}

export function verifySignedDemoToken(token: string): string | null {
  if (!token.startsWith('demo:')) return null;
  const payload = token.slice(5);
  const dotIndex = payload.lastIndexOf('.');
  if (dotIndex <= 0) return null;

  const sessionId = payload.slice(0, dotIndex);
  const providedSig = payload.slice(dotIndex + 1);
  if (!/^[a-zA-Z0-9_-]{6,48}$/.test(sessionId)) return null;
  if (!/^[a-f0-9]{64}$/.test(providedSig)) return null;

  const expectedSig = crypto
    .createHmac('sha256', DEMO_SIGNING_SECRET)
    .update(sessionId)
    .digest('hex');

  const a = Buffer.from(providedSig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return sessionId;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res
      .status(401)
      .json({ error: 'Unauthorized: Missing authentication token' });
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    return res
      .status(401)
      .json({ error: 'Unauthorized: Empty authentication token' });
  }

  // Verify server-signed HMAC Demo Sandbox token
  if (token.startsWith('demo:')) {
    const verifiedSessionId = verifySignedDemoToken(token);
    if (!verifiedSessionId) {
      return res.status(401).json({
        error: 'Unauthorized: Invalid or unsigned demo sandbox token',
      });
    }
    req.user = {
      uid: `demo_${verifiedSessionId}`,
      email: `${verifiedSessionId}@demo.mountain66.local`,
      displayName: 'Demo Climber (Sandbox)',
      isDemo: true,
    };
    return next();
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email || `${decodedToken.uid}@mountain66.app`,
      displayName:
        decodedToken.name ||
        (decodedToken.email ? decodedToken.email.split('@')[0] : 'Climber'),
      isDemo: false,
    };
    return next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res
      .status(401)
      .json({ error: 'Unauthorized: Invalid or expired authentication token' });
  }
};
