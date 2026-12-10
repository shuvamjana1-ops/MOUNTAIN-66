const DEFAULT_FIREBASE_PROJECT_ID = 'peerless-dispatcher-tpd8p';
const DEFAULT_FALLBACK_SESSION_SECRET =
  'mtn66-persistent-session-hmac-secret-key-2026-v1';

export interface HyperdriveBinding {
  connectionString: string;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
}

export interface CloudflareEnv {
  HYPERDRIVE?: HyperdriveBinding;
  SQL_HOST?: string;
  SQL_PORT?: string;
  SQL_DB_NAME?: string;
  SQL_USER?: string;
  SQL_PASSWORD?: string;
  SQL_SSL?: string;
  FIREBASE_PROJECT_ID?: string;
  DEMO_SESSION_SECRET?: string;
  ASSETS?: {
    fetch: (request: Request | string) => Promise<Response>;
  };
}

export interface AuthenticatedCaller {
  uid: string;
  email: string;
  displayName: string;
  isDemo: boolean;
}

export interface JsonWebKeyWithKid extends JsonWebKey {
  kid?: string;
}

interface GoogleJwkResponse {
  keys: JsonWebKeyWithKid[];
}

const GOOGLE_SECURETOKEN_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedJwks: JsonWebKeyWithKid[] | null = null;
let cachedJwksExpiresAt = 0;

function getDemoSecret(env?: CloudflareEnv): string {
  if (env?.DEMO_SESSION_SECRET && env.DEMO_SESSION_SECRET.trim().length >= 16) {
    return env.DEMO_SESSION_SECRET.trim();
  }
  const nodeEnvSecret =
    typeof globalThis !== 'undefined' &&
    'process' in globalThis &&
    (
      globalThis as unknown as {
        process?: { env?: Record<string, string | undefined> };
      }
    ).process?.env?.DEMO_SESSION_SECRET;
  if (nodeEnvSecret && nodeEnvSecret.trim().length >= 16) {
    return nodeEnvSecret.trim();
  }
  return DEFAULT_FALLBACK_SESSION_SECRET;
}

export function getFirebaseProjectId(env?: CloudflareEnv): string {
  if (env?.FIREBASE_PROJECT_ID && env.FIREBASE_PROJECT_ID.trim()) {
    return env.FIREBASE_PROJECT_ID.trim();
  }
  const nodeProjectId =
    typeof globalThis !== 'undefined' &&
    'process' in globalThis &&
    (
      globalThis as unknown as {
        process?: { env?: Record<string, string | undefined> };
      }
    ).process?.env?.FIREBASE_PROJECT_ID;
  if (nodeProjectId && nodeProjectId.trim()) {
    return nodeProjectId.trim();
  }
  return DEFAULT_FIREBASE_PROJECT_ID;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  if (hex.length % 2 !== 0 || !/^[a-f0-9]+$/i.test(hex)) {
    return null;
  }
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function encodeBase64UrlJson(value: unknown): string {
  const json = JSON.stringify(value);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return globalThis
    .btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = globalThis.atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(input: string): T {
  const bytes = base64UrlToBytes(input);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

async function importHmacKey(
  secret: string,
  usages: KeyUsage[],
): Promise<CryptoKey> {
  const keyData = new TextEncoder().encode(secret);
  return await globalThis.crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    usages,
  );
}

/**
 * Derives a deterministic PostgreSQL user ID from a normalized email address using SHA-256
 * so signing in with the same email always restores the exact same user profile and history.
 */
export async function deriveEmailUserIdWeb(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`mtn66_email_uid:${normalized}`),
  );
  const hex = bytesToHex(new Uint8Array(digest)).slice(0, 24);
  return `usr_${hex}`;
}

/**
 * Derives an HMAC-SHA256 password verifier tag for email/password authentication.
 */
export async function derivePasswordVerifierWeb(
  email: string,
  password: string,
  env?: CloudflareEnv,
): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const key = await importHmacKey(getDemoSecret(env), ['sign']);
  const sig = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`mtn66_pw:${normalized}:${password}`),
  );
  return bytesToHex(new Uint8Array(sig)).slice(0, 32);
}

/**
 * Creates an HMAC-SHA256 signed persistent session token (`mtn66_sess:<payloadB64>.<sigHex>`)
 * that survives browser refreshes and server restarts.
 */
export async function createSignedUserSessionTokenWeb(
  caller: AuthenticatedCaller,
  env?: CloudflareEnv,
): Promise<string> {
  const payloadB64 = encodeBase64UrlJson({
    uid: caller.uid,
    email: caller.email,
    displayName: caller.displayName,
    isDemo: caller.isDemo,
  });
  const key = await importHmacKey(getDemoSecret(env), ['sign']);
  const sigBuffer = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payloadB64),
  );
  const sigHex = bytesToHex(new Uint8Array(sigBuffer));
  return `mtn66_sess:${payloadB64}.${sigHex}`;
}

/**
 * Verifies an HMAC-SHA256 signed persistent session token (`mtn66_sess:<payloadB64>.<sigHex>`)
 * in constant time using `crypto.subtle.verify`.
 */
export async function verifySignedUserSessionTokenWeb(
  token: string,
  env?: CloudflareEnv,
): Promise<AuthenticatedCaller | null> {
  if (!token.startsWith('mtn66_sess:')) return null;
  const rest = token.slice('mtn66_sess:'.length);
  const dotIdx = rest.lastIndexOf('.');
  if (dotIdx <= 0) return null;

  const payloadB64 = rest.slice(0, dotIdx);
  const sigHex = rest.slice(dotIdx + 1);
  if (!/^[a-f0-9]{64}$/.test(sigHex)) return null;

  const sigBytes = hexToBytes(sigHex);
  if (!sigBytes) return null;

  const key = await importHmacKey(getDemoSecret(env), ['verify']);
  const isValid = await globalThis.crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes,
    new TextEncoder().encode(payloadB64),
  );
  if (!isValid) return null;

  try {
    const parsed = decodeBase64UrlJson<AuthenticatedCaller>(payloadB64);
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid.trim()) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email || `${parsed.uid}@mountain66.app`,
      displayName: parsed.displayName || 'Climber',
      isDemo: Boolean(parsed.isDemo),
    };
  } catch {
    return null;
  }
}

/**
 * Generates an HMAC-SHA256 signed Demo Sandbox token using the Web Crypto API.
 * Compatible with Cloudflare Workers/Pages Functions and Node.js.
 */
export async function createSignedDemoTokenWeb(
  requestedSessionId?: string,
  env?: CloudflareEnv,
): Promise<string> {
  let cleanId: string;
  if (requestedSessionId && /^[a-zA-Z0-9_-]{6,48}$/.test(requestedSessionId)) {
    cleanId = requestedSessionId;
  } else {
    const randomBytes = new Uint8Array(8);
    globalThis.crypto.getRandomValues(randomBytes);
    cleanId = `sandbox_${bytesToHex(randomBytes)}`;
  }

  const key = await importHmacKey(getDemoSecret(env), ['sign']);
  const sigBuffer = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(cleanId),
  );
  const signatureHex = bytesToHex(new Uint8Array(sigBuffer));
  return `demo:${cleanId}.${signatureHex}`;
}

/**
 * Verifies an HMAC-SHA256 signed Demo Sandbox token in constant time via Web Crypto (`crypto.subtle.verify`).
 */
export async function verifySignedDemoTokenWeb(
  token: string,
  env?: CloudflareEnv,
): Promise<string | null> {
  if (!token.startsWith('demo:')) return null;
  const payload = token.slice(5);
  const dotIndex = payload.lastIndexOf('.');
  if (dotIndex <= 0) return null;

  const sessionId = payload.slice(0, dotIndex);
  const providedSigHex = payload.slice(dotIndex + 1);
  if (!/^[a-zA-Z0-9_-]{6,48}$/.test(sessionId)) return null;
  if (!/^[a-f0-9]{64}$/.test(providedSigHex)) return null;

  const signatureBytes = hexToBytes(providedSigHex);
  if (!signatureBytes) return null;

  const key = await importHmacKey(getDemoSecret(env), ['verify']);
  const isValid = await globalThis.crypto.subtle.verify(
    'HMAC',
    key,
    signatureBytes,
    new TextEncoder().encode(sessionId),
  );

  return isValid ? sessionId : null;
}

async function fetchGoogleSecureTokenJwks(): Promise<JsonWebKeyWithKid[]> {
  const now = Date.now();
  if (cachedJwks && now < cachedJwksExpiresAt) {
    return cachedJwks;
  }

  const response = await fetch(GOOGLE_SECURETOKEN_JWK_URL);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch Firebase public keys (HTTP ${response.status})`,
    );
  }

  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;

  const data = (await response.json()) as GoogleJwkResponse;
  if (!data.keys || !Array.isArray(data.keys)) {
    throw new Error('Invalid JWK payload from Google securetoken endpoint');
  }

  cachedJwks = data.keys;
  cachedJwksExpiresAt = now + Math.max(60, maxAgeSeconds) * 1000;
  return cachedJwks;
}

export interface FirebaseJwtHeader {
  alg: string;
  kid?: string;
  typ?: string;
}

export interface FirebaseJwtPayload {
  iss: string;
  aud: string;
  sub: string;
  iat: number;
  exp: number;
  auth_time?: number;
  email?: string;
  name?: string;
}

/**
 * Verifies a Firebase Authentication ID Token (RS256 JWT) using the Web Crypto API (`crypto.subtle`)
 * against Google's rotating public JWKs, enforcing all Firebase ID token security claims
 * without depending on Node-only `firebase-admin` gRPC/fs internals.
 */
export async function verifyFirebaseIdTokenWeb(
  idToken: string,
  env?: CloudflareEnv,
  customJwks?: JsonWebKeyWithKid[],
): Promise<FirebaseJwtPayload> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Firebase ID token format.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<FirebaseJwtHeader>(headerB64);
  const payload = decodeBase64UrlJson<FirebaseJwtPayload>(payloadB64);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid Firebase ID token algorithm or missing key ID.');
  }

  const expectedProjectId = getFirebaseProjectId(env);
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== expectedProjectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (
    typeof payload.sub !== 'string' ||
    payload.sub.trim().length === 0 ||
    payload.sub.length > 128
  ) {
    throw new Error('Firebase ID token subject (uid) is invalid.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) {
    throw new Error('Firebase ID token issued-at time is in the future.');
  }
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 60)
  ) {
    throw new Error('Firebase ID token auth_time is invalid.');
  }

  const jwks = customJwks || (await fetchGoogleSecureTokenJwks());
  const matchingJwk = jwks.find((k) => k.kid === header.kid);
  if (!matchingJwk) {
    throw new Error('No matching Google public key found for token kid.');
  }

  const publicKey = await globalThis.crypto.subtle.importKey(
    'jwk',
    matchingJwk,
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256',
    },
    false,
    ['verify'],
  );

  const signedContent = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signatureBytes = base64UrlToBytes(signatureB64);

  const isSignatureValid = await globalThis.crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    signatureBytes,
    signedContent,
  );

  if (!isSignatureValid) {
    throw new Error('Firebase ID token cryptographic signature is invalid.');
  }

  return payload;
}

/**
 * Authenticates an incoming Web Fetch API Request using either:
 * 1. A server-signed persistent user session token (`mtn66_sess:...`),
 * 2. A server-signed Demo Sandbox token (`demo:...`), or
 * 3. A cryptographically verified Firebase ID token.
 */
export async function authenticateRequestWeb(
  request: Request,
  env?: CloudflareEnv,
): Promise<AuthenticatedCaller> {
  const authHeader =
    request.headers.get('authorization') ||
    request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Unauthorized: Missing authentication token');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new Error('Unauthorized: Empty authentication token');
  }

  if (token.startsWith('mtn66_sess:')) {
    const verifiedCaller = await verifySignedUserSessionTokenWeb(token, env);
    if (!verifiedCaller) {
      throw new Error('Unauthorized: Invalid or expired session token');
    }
    return verifiedCaller;
  }

  if (token.startsWith('demo:')) {
    const verifiedSessionId = await verifySignedDemoTokenWeb(token, env);
    if (!verifiedSessionId) {
      throw new Error('Unauthorized: Invalid or unsigned demo sandbox token');
    }
    return {
      uid: `demo_${verifiedSessionId}`,
      email: `${verifiedSessionId}@demo.mountain66.local`,
      displayName: 'Demo Climber (Sandbox)',
      isDemo: true,
    };
  }

  const decoded = await verifyFirebaseIdTokenWeb(token, env);
  return {
    uid: decoded.sub,
    email: decoded.email || `${decoded.sub}@mountain66.app`,
    displayName:
      decoded.name ||
      (decoded.email ? decoded.email.split('@')[0] : 'Climber'),
    isDemo: false,
  };
}
