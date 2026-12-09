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

// In-memory module reference for the server-signed Demo Sandbox bearer token (never stored in localStorage/sessionStorage)
let inMemoryDemoToken: string | null = null;

/**
 * Resolves `/api/*` paths to either same-origin Cloudflare Pages Functions (default)
 * or an explicit Cloudflare Worker origin when `VITE_API_BASE_URL` is configured.
 */
export function resolveApiUrl(path: string): string {
  const baseUrl = (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (!baseUrl) {
    return path;
  }
  return path.startsWith('/') ? `${baseUrl}${path}` : `${baseUrl}/${path}`;
}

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
  const [demoBearerToken, setDemoBearerToken] = useState<string | null>(
    () => inMemoryDemoToken,
  );

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const requestSignedDemoToken = useCallback(async (): Promise<string> => {
    if (inMemoryDemoToken) {
      return inMemoryDemoToken;
    }
    const res = await fetch(resolveApiUrl('/api/auth/demo-session'), {
      method: 'POST',
    });
    if (!res.ok) {
      throw new Error('Failed to initialize signed demo sandbox session.');
    }
    const data = (await res.json()) as { token: string };
    inMemoryDemoToken = data.token;
    setDemoBearerToken(data.token);
    return data.token;
  }, []);

  // Obtain Bearer token in memory (either Firebase ID Token or server-signed Demo Sandbox token)
  const getBearerToken = useCallback(async (): Promise<string | null> => {
    if (firebaseUser) {
      return await firebaseUser.getIdToken();
    }
    if (inMemoryDemoToken || demoBearerToken) {
      return inMemoryDemoToken || demoBearerToken;
    }
    return null;
  }, [firebaseUser, demoBearerToken]);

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

      const response = await fetch(resolveApiUrl(path), {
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
      const res = await fetch(resolveApiUrl('/api/profile'), {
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
    if (!auth) {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1' && !inMemoryDemoToken) {
          requestSignedDemoToken().catch((err) => console.error(err));
        }
      }
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        // Real Google Auth takes precedence over Demo Sandbox
        inMemoryDemoToken = null;
        setDemoBearerToken(null);
      } else if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1' && !inMemoryDemoToken) {
          try {
            await requestSignedDemoToken();
          } catch (err) {
            console.error(err);
          }
        }
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, [requestSignedDemoToken]);

  useEffect(() => {
    if (!authReady) return;
    let active = true;
    async function sync() {
      if (!firebaseUser && !demoBearerToken) {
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
  }, [authReady, firebaseUser, demoBearerToken, refreshProfile]);

  const loading =
    !authReady ||
    profileLoading ||
    (Boolean(firebaseUser || demoBearerToken) && !profile);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (!auth) {
      const msg =
        'Google Sign-In requires VITE_FIREBASE_API_KEY in deployment environment variables, or use the Demo Sandbox.';
      setAuthError(msg);
      throw new Error(msg);
    }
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
    await requestSignedDemoToken();
  }, [requestSignedDemoToken]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    inMemoryDemoToken = null;
    setDemoBearerToken(null);
    setProfile(null);
    if (firebaseUser && auth) {
      await firebaseSignOut(auth);
    }
  }, [firebaseUser]);

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        authError,
        isDemoMode: Boolean(demoBearerToken && !firebaseUser),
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
