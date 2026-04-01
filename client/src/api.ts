const API = '';

export async function api<T>(
  path: string,
  options: RequestInit & { json?: unknown } = {}
): Promise<T> {
  const headers: HeadersInit = { ...(options.headers || {}) };
  let body = options.body;
  if (options.json !== undefined) {
    (headers as Record<string, string>)['Content-Type'] = 'application/json';
    body = JSON.stringify(options.json);
  }
  const res = await fetch(`${API}${path}`, {
    ...options,
    body,
    headers,
    credentials: 'include',
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || res.statusText);
  }
  return data as T;
}

export type User = {
  id: number;
  username: string;
  emoji: string;
  theme: string;
  device: string;
  role: string;
  subscription: { active: boolean; expiresAt: string | null; source: string | null };
  subscriptionOfferSeen: boolean;
  subscriptionDeclined: boolean;
  onboardingComplete: boolean;
  activityStreak?: number;
  emojiBattle?: { points: number; badges: string[] };
};
