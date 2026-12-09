import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { UserProfile } from '../types/mountain.ts';

const DEMO_STORAGE_KEY = 'mountain66_demo_session_id';

interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  isDemoMode: boolean;
  signInWithGoogle: () => Promise<void>;
  enterDemoSandbox: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  apiFetch: <T>(path: string, init?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [demoSessionId, setDemoSessionId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const existing = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (params.get('autostart') === '1' && !existing) {
      const generated = `sandbox_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(DEMO_STORAGE_KEY, generated);
      return generated;
    }
    return existing;
  });

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [profileLoading, setProfileLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return Boolean(window.localStorage.getItem(DEMO_STORAGE_KEY));
  });
  const [authError, setAuthError] = useState<string | null>(null);

  // Obtain Bearer token in memory (either Firebase ID Token or Demo Sandbox token)
  const getBearerToken = useCallback(async (): Promise<string | null> => {
    if (firebaseUser) {
      return await firebaseUser.getIdToken();
    }
    if (demoSessionId) {
      return `demo:${demoSessionId}`;
    }
    return null;
  }, [firebaseUser, demoSessionId]);

  const apiFetch = useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      const token = await getBearerToken();
      if (!token) {
        throw new Error('Authentication required. Please sign in.');
      }

      const headers = new Headers(init.headers || {});
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const response = await fetch(path, {
        ...init,
        headers,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const err = new Error(
          data.error || `Request failed with status ${response.status}`,
        ) as Error & { code?: string; status?: number };
        err.code = data.code;
        err.status = response.status;
        throw err;
      }

      return data as T;
    },
    [getBearerToken],
  );

  const refreshProfile = useCallback(async () => {
    try {
      const token = await getBearerToken();
      if (!token) {
        setProfile(null);
        return;
      }
      const res = await fetch('/api/profile', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error('Failed to synchronize profile');
      }
      const data = (await res.json()) as { profile: UserProfile };
      setProfile(data.profile);
    } catch (error) {
      console.error('Failed to synchronize profile:', error);
    }
  }, [getBearerToken]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        // Real Google Auth takes precedence over Demo Sandbox
        window.localStorage.removeItem(DEMO_STORAGE_KEY);
        setDemoSessionId(null);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let active = true;
    async function sync() {
      if (!firebaseUser && !demoSessionId) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }
      setProfileLoading(true);
      await refreshProfile();
      if (active) setProfileLoading(false);
    }
    sync();
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser, demoSessionId, refreshProfile]);

  const loading =
    !authReady ||
    profileLoading ||
    (Boolean(firebaseUser || demoSessionId) && !profile);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Google Sign-In failed or popup was closed.';
      setAuthError(msg);
      throw error;
    }
  }, []);

  const enterDemoSandbox = useCallback(async () => {
    setAuthError(null);
    let sessionId = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!sessionId) {
      sessionId = `sandbox_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(DEMO_STORAGE_KEY, sessionId);
    }
    setDemoSessionId(sessionId);
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
    setDemoSessionId(null);
    setProfile(null);
    if (firebaseUser) {
      await firebaseSignOut(auth);
    }
  }, [firebaseUser]);

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        authError,
        isDemoMode: Boolean(demoSessionId && !firebaseUser),
        signInWithGoogle,
        enterDemoSandbox,
        signOut,
        refreshProfile,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
