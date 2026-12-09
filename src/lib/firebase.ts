import { initializeApp } from 'firebase/app';
import { Auth, getAuth, GoogleAuthProvider } from 'firebase/auth';

interface FirebaseAppletConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

// Optional glob import so builds on Vercel/Cloudflare succeed even when
// firebase-applet-config.json is excluded by .gitignore.
const optionalConfigModules = import.meta.glob<{
  default?: FirebaseAppletConfig;
}>('../../firebase-applet-config.json', { eager: true });

const appletFirebaseConfig: FirebaseAppletConfig =
  Object.values(optionalConfigModules)[0]?.default || {};

const resolvedFirebaseConfig = {
  ...appletFirebaseConfig,
  apiKey:
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() ||
    appletFirebaseConfig.apiKey ||
    '',
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() ||
    appletFirebaseConfig.authDomain ||
    'peerless-dispatcher-tpd8p.firebaseapp.com',
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() ||
    appletFirebaseConfig.projectId ||
    'peerless-dispatcher-tpd8p',
  appId:
    (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() ||
    appletFirebaseConfig.appId ||
    '',
};

export const isFirebaseConfigured = Boolean(
  resolvedFirebaseConfig.apiKey && resolvedFirebaseConfig.projectId,
);

let initializedAuth: Auth | null = null;
if (isFirebaseConfigured) {
  try {
    const app = initializeApp(resolvedFirebaseConfig);
    initializedAuth = getAuth(app);
  } catch (err) {
    console.warn('Firebase Auth initialization skipped:', err);
  }
}

export const auth: Auth | null = initializedAuth;
export const googleAuthProvider = new GoogleAuthProvider();
