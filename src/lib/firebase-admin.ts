import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const projectId = process.env.FIREBASE_PROJECT_ID?.trim();

if (!projectId) {
  throw new Error('FIREBASE_PROJECT_ID must be set for the API server.');
}

if (!getApps().length) {
  initializeApp({ projectId });
}

export const adminAuth = getAuth();
