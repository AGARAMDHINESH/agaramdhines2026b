import type { Request, Response, NextFunction } from "express";

// ============================================================================
// AGARAM DHINES ONLINE ACADEMY — SHARED API SECURITY MIDDLEWARE
// Provides:
//   1. Strict CORS origin allowlist (never wildcard `*`)
//   2. Safe security response headers (iframe-compatible; no X-Frame-Options)
//   3. Lightweight in-memory rate limiting per client IP (with periodic pruning)
// ============================================================================

const DEFAULT_ALLOWED_ORIGINS = new Set<string>([
  "https://app-agaramdhines-lk.vercel.app",
  "https://agaramdhines.lk",
  "https://www.agaramdhines.lk",
]);

const normalizeOrigin = (value: string): string =>
  value.trim().replace(/\/+$/, "").toLowerCase();

const getAllowedOriginsSet = (): Set<string> => {
  const allowed = new Set<string>();
  for (const origin of DEFAULT_ALLOWED_ORIGINS) {
    allowed.add(normalizeOrigin(origin));
  }
  if (process.env.APP_URL) {
    allowed.add(normalizeOrigin(process.env.APP_URL));
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const raw of process.env.ALLOWED_ORIGINS.split(",")) {
      const cleaned = normalizeOrigin(raw);
      if (cleaned) allowed.add(cleaned);
    }
  }
  if (process.env.VERCEL_URL) {
    allowed.add(normalizeOrigin(`https://${process.env.VERCEL_URL}`));
  }
  if (process.env.VERCEL_BRANCH_URL) {
    allowed.add(normalizeOrigin(`https://${process.env.VERCEL_BRANCH_URL}`));
  }
  return allowed;
};

export const isOriginAllowed = (originHeader: string | undefined): boolean => {
  if (!originHeader) {
    // Same-origin requests, server-to-server calls, and native apps omit Origin
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(originHeader);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  const normalized = normalizeOrigin(parsed.origin);
  const allowedSet = getAllowedOriginsSet();
  if (allowedSet.has(normalized)) {
    return true;
  }

  // Allow official AI Studio / Cloud Run preview domains hosted on *.run.app (HTTPS only)
  if (parsed.protocol === "https:" && parsed.hostname.endsWith(".run.app")) {
    return true;
  }

  // Allow exact custom academy subdomains over HTTPS
  if (
    parsed.protocol === "https:" &&
    (parsed.hostname === "agaramdhines.lk" ||
      parsed.hostname.endsWith(".agaramdhines.lk"))
  ) {
    return true;
  }

  // Allow localhost loopback only outside production
  if (
    process.env.NODE_ENV !== "production" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  ) {
    return true;
  }

  return false;
};

/**
 * Sets standard iframe-compatible HTTP security headers.
 * Deliberately omits X-Frame-Options so AI Studio preview iframes continue to work.
 */
export const securityHeadersMiddleware = (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  next();
};

/**
 * Strict CORS middleware for `/api/*` endpoints.
 * Rejects disallowed cross-origin browser requests with HTTP 403.
 */
export const strictCorsMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const origin = req.headers.origin;
  res.vary("Origin");

  if (origin) {
    if (!isOriginAllowed(origin)) {
      return res.status(403).json({
        error: "Origin not allowed by CORS policy.",
      });
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Edu-Admin-Key, X-Requested-With"
    );
    res.setHeader("Access-Control-Max-Age", "600");
  }

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  return next();
};

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  keyPrefix: string;
  windowMs: number;
  maxRequests: number;
  message?: string;
}

const getClientIp = (req: Request): string => {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim().slice(0, 64);
  }
  if (Array.isArray(xff) && xff.length > 0) {
    return String(xff[0]).split(",")[0].trim().slice(0, 64);
  }
  return String(req.socket?.remoteAddress || req.ip || "unknown").slice(0, 64);
};

/**
 * Creates an in-memory fixed-window rate limiter keyed by client IP.
 * Automatically prunes expired buckets to keep memory bounded.
 */
export const createRateLimiter = (options: RateLimiterOptions) => {
  const buckets = new Map<string, RateLimitBucket>();
  const { keyPrefix, windowMs, maxRequests, message } = options;
  let requestCounter = 0;

  const pruneExpired = (now: number) => {
    for (const [k, bucket] of buckets.entries()) {
      if (now >= bucket.resetAt) {
        buckets.delete(k);
      }
    }
  };

  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === "OPTIONS") {
      return next();
    }

    const now = Date.now();
    requestCounter += 1;
    if (requestCounter % 200 === 0 || buckets.size > 5000) {
      pruneExpired(now);
    }

    const ip = getClientIp(req);
    const key = `${keyPrefix}:${ip}`;
    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, maxRequests - bucket.count);
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > maxRequests) {
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        error:
          message ||
          "அதிகப்படியான கோரிக்கைகள் அனுப்பப்பட்டுள்ளன. தயவுசெய்து சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும். (Too many requests, please try again later.)",
        retryAfterSec,
      });
    }

    return next();
  };
};

// Shared preconfigured limiters
export const apiRateLimiter = createRateLimiter({
  keyPrefix: "api",
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 120,
});

export const aiRateLimiter = createRateLimiter({
  keyPrefix: "ai",
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 20,
  message:
    "AI சேவைக்கான கோரிக்கை வரம்பை அடைந்துவிட்டீர்கள். தயவுசெய்து ஒரு நிமிடம் கழித்து மீண்டும் முயற்சிக்கவும். (AI rate limit exceeded.)",
});

export const authRateLimiter = createRateLimiter({
  keyPrefix: "auth",
  windowMs: 5 * 60 * 1000, // 5 minutes
  maxRequests: 20,
  message:
    "பல உள்நுழைவு முயற்சிகள் கண்டறியப்பட்டன. தயவுசெய்து சில நிமிடங்கள் கழித்து மீண்டும் முயற்சிக்கவும். (Too many login attempts.)",
});
