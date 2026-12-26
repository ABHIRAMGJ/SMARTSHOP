function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '*' || trimmed.startsWith('MY_')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function parseAllowedOrigins(options: {
  rawCorsOrigins?: string;
  appUrl?: string;
  port?: number | string;
}): Set<string> {
  const allowed = new Set<string>();

  const portNum = Number(options.port) || 3000;
  for (const p of new Set([portNum, 3000, 5000])) {
    allowed.add(`http://localhost:${p}`);
    allowed.add(`http://127.0.0.1:${p}`);
  }

  const appOrigin = options.appUrl ? normalizeOrigin(options.appUrl) : null;
  if (appOrigin) {
    allowed.add(appOrigin);
  }

  if (options.rawCorsOrigins) {
    for (const part of options.rawCorsOrigins.split(',')) {
      const origin = normalizeOrigin(part);
      if (origin) {
        allowed.add(origin);
      }
    }
  }

  return allowed;
}

export function extractFirstHost(hostHeader: string | string[] | undefined): string | null {
  const raw = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  if (!raw) return null;
  const first = raw.split(',')[0]?.trim().toLowerCase();
  return first || null;
}

export function evaluateCorsOrigin(params: {
  origin: string | undefined;
  requestHost?: string | null;
  allowedOrigins: Set<string>;
}): { allowed: boolean; normalizedOrigin: string | null } {
  if (!params.origin) {
    // Non-browser client or same-origin navigation without Origin header
    return { allowed: true, normalizedOrigin: null };
  }

  const normalized = normalizeOrigin(params.origin);
  if (!normalized) {
    return { allowed: false, normalizedOrigin: null };
  }

  if (params.allowedOrigins.has(normalized)) {
    return { allowed: true, normalizedOrigin: normalized };
  }

  // Allow strict same-host browser requests (supports AI Studio dev & shared Cloud Run preview URLs)
  if (params.requestHost) {
    try {
      const originHost = new URL(normalized).host.toLowerCase();
      if (originHost === params.requestHost.toLowerCase()) {
        return { allowed: true, normalizedOrigin: normalized };
      }
    } catch {
      return { allowed: false, normalizedOrigin: null };
    }
  }

  return { allowed: false, normalizedOrigin: null };
}
