type Entry = { count: number; resetAt: number };

const attempts = new Map<string, Entry>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now >= entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

export function clientAddress(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of attempts) if (now >= entry.resetAt) attempts.delete(key);
}, 5 * 60 * 1000);
cleanupTimer.unref?.();
