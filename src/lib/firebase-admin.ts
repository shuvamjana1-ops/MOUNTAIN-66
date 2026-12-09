import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const projectId =
  process.env.FIREBASE_PROJECT_ID?.trim() ||
  process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
  'peerless-dispatcher-tpd8p';

if (!getApps().length) {
  initializeApp({ projectId });
}

export const adminAuth = getAuth();
