export interface AdminAuthStatus {
  configured: boolean;
  envConfigured: boolean;
  needsSetup: boolean;
  authenticated: boolean;
  username: string | null;
  firebaseConfigured: boolean;
}

export interface AdminAuthResult {
  authenticated: boolean;
  username: string;
  token?: string;
}

// Held strictly in JS memory (never written to localStorage or sessionStorage).
// Page-refresh persistence is handled by the server's HttpOnly; Secure; SameSite=None; Partitioned cookie.
let inMemoryToken: string | null = null;

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...extra,
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return headers;
}

export async function fetchAdminStatus(): Promise<AdminAuthStatus> {
  const res = await fetch('/api/admin/status', {
    method: 'GET',
    credentials: 'include',
    headers: buildHeaders(),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('Unable to reach the authentication server.');
  }
  return res.json() as Promise<AdminAuthStatus>;
}

export async function setupInitialAdmin(
  username: string,
  password: string
): Promise<AdminAuthResult> {
  const res = await fetch('/api/admin/setup', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ username, password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    authenticated?: boolean;
    username?: string;
    token?: string;
  };
  if (!res.ok || !data.authenticated || !data.username) {
    throw new Error(data.error || 'Could not save administrator credentials.');
  }
  if (data.token) inMemoryToken = data.token;
  return {
    authenticated: true,
    username: data.username,
    token: data.token,
  };
}

export async function loginAdminWithCredentials(
  username: string,
  password: string
): Promise<AdminAuthResult> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ username, password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    authenticated?: boolean;
    username?: string;
    token?: string;
    needsSetup?: boolean;
  };
  if (!res.ok || !data.authenticated || !data.username) {
    const err = new Error(data.error || 'Invalid username or password.') as Error & {
      needsSetup?: boolean;
    };
    err.needsSetup = data.needsSetup;
    throw err;
  }
  if (data.token) inMemoryToken = data.token;
  return {
    authenticated: true,
    username: data.username,
    token: data.token,
  };
}

export async function logoutAdminSession(): Promise<void> {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(),
    });
  } finally {
    inMemoryToken = null;
  }
}

export function clearInMemoryAdminToken(): void {
  inMemoryToken = null;
}
