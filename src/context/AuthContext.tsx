import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import {
  ChallengeRecord,
  DailyCheckinRecord,
  UserProfile,
} from '../types/mountain.ts';

const AUTH_SESSION_STORAGE_KEY = 'mtn66_auth_session_token_v1';
const DEMO_SESSION_ID_STORAGE_KEY = 'mtn66_demo_session_id_v1';
const HISTORY_SNAPSHOT_STORAGE_PREFIX = 'mtn66_history_snapshot_v1:';

interface StoredHistorySnapshot {
  challenges: ChallengeRecord[];
  checkinsByChallenge: Record<string, DailyCheckinRecord[]>;
  updatedAt: string;
}

function readStoredSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredSessionToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function getOrCreateDemoSessionId(): string {
  if (typeof window === 'undefined') return 'sandbox_default01';
  try {
    const existing = window.localStorage.getItem(DEMO_SESSION_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,48}$/.test(existing)) {
      return existing;
    }
    const randomBytes = new Uint8Array(8);
    window.crypto.getRandomValues(randomBytes);
    const hex = Array.from(randomBytes, (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    const created = `sandbox_${hex}`;
    window.localStorage.setItem(DEMO_SESSION_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return 'sandbox_default01';
  }
}

function readHistorySnapshot(uid: string): StoredHistorySnapshot | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(
      `${HISTORY_SNAPSHOT_STORAGE_PREFIX}${uid}`,
    );
    if (!raw) return null;
    return JSON.parse(raw) as StoredHistorySnapshot;
  } catch {
    return null;
  }
}

function writeHistorySnapshot(
  uid: string,
  updater: (prev: StoredHistorySnapshot) => StoredHistorySnapshot,
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const prev = readHistorySnapshot(uid) || {
      challenges: [],
      checkinsByChallenge: {},
      updatedAt: new Date().toISOString(),
    };
    const next = updater(prev);
    next.updatedAt = new Date().toISOString();
    window.localStorage.setItem(
      `${HISTORY_SNAPSHOT_STORAGE_PREFIX}${uid}`,
      JSON.stringify(next),
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Normalizes same-origin `/api/*` paths served by Cloudflare Workers,
 * Cloudflare Pages Functions (`functions/api/[[route]].ts`), and local dev (`server.ts`).
 */
export function resolveApiUrl(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  isDemoMode: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (params: {
    email: string;
    password: string;
    displayName?: string;
    mode?: 'login' | 'signup';
  }) => Promise<void>;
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
  const [sessionBearerToken, setSessionBearerToken] = useState<string | null>(
    () => readStoredSessionToken(),
  );
  const sessionTokenRef = useRef<string | null>(sessionBearerToken);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [profileLoading, setProfileLoading] = useState<boolean>(
    () => Boolean(readStoredSessionToken()),
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const syncedUidRef = useRef<string | null>(null);

  const updateSessionToken = useCallback((token: string | null) => {
    sessionTokenRef.current = token;
    setSessionBearerToken(token);
    writeStoredSessionToken(token);
  }, []);

  const requestSignedDemoToken = useCallback(async (): Promise<string> => {
    const existingToken = sessionTokenRef.current;
    if (existingToken && existingToken.startsWith('demo:')) {
      return existingToken;
    }
    const persistentDemoId = getOrCreateDemoSessionId();
    const res = await fetch(resolveApiUrl('/api/auth/demo-session'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: persistentDemoId,
        seedStreakHistory: true,
      }),
    });
    if (!res.ok) {
      throw new Error('Failed to initialize signed demo sandbox session.');
    }
    const data = (await res.json()) as { token: string };
    updateSessionToken(data.token);
    return data.token;
  }, [updateSessionToken]);

  const getBearerToken = useCallback(async (): Promise<string | null> => {
    if (firebaseUser) {
      return await firebaseUser.getIdToken();
    }
    if (sessionTokenRef.current || sessionBearerToken) {
      return sessionTokenRef.current || sessionBearerToken;
    }
    return readStoredSessionToken();
  }, [firebaseUser, sessionBearerToken]);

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

      // Persist challenge and daily check-in history snapshots in localStorage
      // so refreshing the page always retains previous days' streak history
      const activeUid = profile?.id;
      if (activeUid && data && typeof data === 'object') {
        const payload = data as {
          challenges?: ChallengeRecord[];
          challenge?: ChallengeRecord;
          checkins?: DailyCheckinRecord[];
        };
        if (Array.isArray(payload.challenges) && payload.challenges.length > 0) {
          writeHistorySnapshot(activeUid, (prev) => ({
            ...prev,
            challenges: payload.challenges!,
          }));
        }
        if (payload.challenge && payload.challenge.id) {
          const ch = payload.challenge;
          writeHistorySnapshot(activeUid, (prev) => {
            const filtered = prev.challenges.filter((item) => item.id !== ch.id);
            const nextCheckins = { ...prev.checkinsByChallenge };
            if (Array.isArray(payload.checkins)) {
              nextCheckins[ch.id] = payload.checkins;
            }
            return {
              ...prev,
              challenges: [ch, ...filtered],
              checkinsByChallenge: nextCheckins,
            };
          });
        }
      }

      return data as T;
    },
    [getBearerToken, profile?.id],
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
        if (res.status === 401) {
          updateSessionToken(null);
          setProfile(null);
        }
        throw new Error('Failed to synchronize profile');
      }
      const data = (await res.json()) as { profile: UserProfile };

      // Reconcile any locally cached streak history with the server once per session load
      if (
        data.profile?.id &&
        syncedUidRef.current !== data.profile.id
      ) {
        syncedUidRef.current = data.profile.id;
        const cached = readHistorySnapshot(data.profile.id);
        if (cached && cached.challenges.length > 0) {
          const allCheckins = Object.values(cached.checkinsByChallenge).flat();
          await fetch(resolveApiUrl('/api/history/sync'), {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              challenges: cached.challenges,
              checkins: allCheckins,
            }),
          }).catch(() => {});
        }
      }

      setProfile(data.profile);
    } catch (error) {
      console.error('Failed to synchronize profile:', error);
    }
  }, [getBearerToken, updateSessionToken]);

  useEffect(() => {
    if (!auth) {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1' && !sessionTokenRef.current) {
          requestSignedDemoToken().catch((err) => console.error(err));
        }
      }
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        // Real Firebase Auth takes precedence over custom session token
        updateSessionToken(null);
      } else if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1' && !sessionTokenRef.current) {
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
  }, [requestSignedDemoToken, updateSessionToken]);

  useEffect(() => {
    if (!authReady) return;
    let active = true;
    async function sync() {
      if (!firebaseUser && !sessionBearerToken) {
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
  }, [authReady, firebaseUser, sessionBearerToken, refreshProfile]);

  const loading =
    !authReady ||
    profileLoading ||
    (Boolean(firebaseUser || sessionBearerToken) && !profile);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (!auth) {
      const msg =
        'Google Sign-In requires VITE_FIREBASE_API_KEY in deployment environment variables, or sign in with Email / Demo Sandbox.';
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

  const signInWithEmail = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName?: string;
      mode?: 'login' | 'signup';
    }) => {
      setAuthError(null);
      setProfileLoading(true);
      try {
        const res = await fetch(resolveApiUrl('/api/auth/email-session'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: params.email,
            password: params.password,
            displayName: params.displayName,
            mode: params.mode,
            seedPreviousStreak: true,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          profile?: UserProfile;
          error?: string;
        };
        if (!res.ok || !data.token) {
          throw new Error(data.error || 'Email authentication failed.');
        }
        updateSessionToken(data.token);
        if (data.profile) {
          setProfile(data.profile);
        } else {
          await refreshProfile();
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Failed to sign in with email.';
        setAuthError(msg);
        throw err;
      } finally {
        setProfileLoading(false);
      }
    },
    [refreshProfile, updateSessionToken],
  );

  const enterDemoSandbox = useCallback(async () => {
    setAuthError(null);
    setProfileLoading(true);
    try {
      await requestSignedDemoToken();
      await refreshProfile();
    } finally {
      setProfileLoading(false);
    }
  }, [refreshProfile, requestSignedDemoToken]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    syncedUidRef.current = null;
    updateSessionToken(null);
    setProfile(null);
    if (firebaseUser && auth) {
      await firebaseSignOut(auth);
    }
  }, [firebaseUser, updateSessionToken]);

  const isDemoMode = Boolean(
    !firebaseUser &&
      sessionBearerToken &&
      (sessionBearerToken.startsWith('demo:') || profile?.isDemo),
  );

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        authError,
        isDemoMode,
        signInWithGoogle,
        signInWithEmail,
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
