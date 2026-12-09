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

  // Support clearly labelled Demo Sandbox sessions backed by isolated PostgreSQL rows
  if (token.startsWith('demo:')) {
    const rawSessionId = token.slice(5).replace(/[^a-zA-Z0-9_-]/g, '');
    const safeSessionId =
      rawSessionId.length >= 4 ? rawSessionId.slice(0, 48) : 'default_sandbox';
    req.user = {
      uid: `demo_${safeSessionId}`,
      email: `${safeSessionId}@demo.mountain66.local`,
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
