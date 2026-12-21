import { NextRequest } from "next/server";
import { readFileSync, writeFile } from "fs";
import os from "os";
import path from "path";

export const MAX_RESPONSES_PER_IP = 15;
export const MAX_TTS_CHUNKS_PER_IP = 150;
export const WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_TRACKED_IPS = 10_000;
const STORE_FILE = path.join(os.tmpdir(), "portfolio-talk-rate-limit.json");

interface RateEntry {
  count: number;
  resetAt: number;
}

type RateStore = Map<string, RateEntry>;

const globalForRateLimit = globalThis as typeof globalThis & {
  __portfolioRateLimitStore?: RateStore;
  __portfolioRateLimitLoaded?: boolean;
};

function getStore(): RateStore {
  if (!globalForRateLimit.__portfolioRateLimitStore) {
    globalForRateLimit.__portfolioRateLimitStore = new Map<string, RateEntry>();
  }

  if (!globalForRateLimit.__portfolioRateLimitLoaded) {
    globalForRateLimit.__portfolioRateLimitLoaded = true;
    try {
      const raw = readFileSync(STORE_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, RateEntry>;
      const now = Date.now();
      for (const [ip, entry] of Object.entries(parsed)) {
        if (
          entry &&
          typeof entry.count === "number" &&
          typeof entry.resetAt === "number" &&
          entry.resetAt > now
        ) {
          globalForRateLimit.__portfolioRateLimitStore.set(ip, entry);
        }
      }
    } catch {
      // No persisted store yet or ephemeral filesystem; start fresh in memory
    }
  }

  return globalForRateLimit.__portfolioRateLimitStore;
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePersist(store: RateStore) {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const now = Date.now();
      const obj: Record<string, RateEntry> = {};
      for (const [ip, entry] of store.entries()) {
        if (entry.resetAt > now && entry.count > 0) {
          obj[ip] = entry;
        }
      }
      writeFile(STORE_FILE, JSON.stringify(obj), "utf-8", () => {});
    } catch {
      // Ignore write failures on read-only environments
    }
  }, 1500);
}

function pruneStore(store: RateStore, now: number) {
  for (const [ip, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(ip);
    }
  }
  while (store.size >= MAX_TRACKED_IPS) {
    const oldestKey = store.keys().next().value;
    if (!oldestKey) break;
    store.delete(oldestKey);
  }
}

export function getClientIp(req: NextRequest): string {
  const candidates = [
    req.headers.get("cf-connecting-ip"),
    req.headers.get("x-vercel-forwarded-for"),
    req.headers.get("x-real-ip"),
    req.headers.get("x-forwarded-for"),
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(",")[0]?.trim();
    if (!first) continue;
    const normalized = first.replace(/^::ffff:/i, "").slice(0, 64);
    if (normalized) return normalized;
  }

  return "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

/**
 * Atomically checks and reserves 1 response slot for the given IP.
 * Once 15 responses are consumed, the IP is locked for a full 24 hours.
 */
export function consumeIpQuota(ip: string, now = Date.now()): RateLimitResult {
  const store = getStore();
  let entry = store.get(ip);

  if (!entry || entry.resetAt <= now) {
    if (store.size >= MAX_TRACKED_IPS) {
      pruneStore(store, now);
    }
    entry = { count: 0, resetAt: now + WINDOW_MS };
    store.set(ip, entry);
  }

  if (entry.count >= MAX_RESPONSES_PER_IP) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return {
      allowed: false,
      limit: MAX_RESPONSES_PER_IP,
      remaining: 0,
      resetAt: entry.resetAt,
      retryAfterSeconds,
    };
  }

  entry.count += 1;
  // When the 15th response is reached, enforce a full 24h cooldown from this moment
  if (entry.count >= MAX_RESPONSES_PER_IP) {
    entry.resetAt = now + WINDOW_MS;
  }

  schedulePersist(store);

  return {
    allowed: true,
    limit: MAX_RESPONSES_PER_IP,
    remaining: Math.max(0, MAX_RESPONSES_PER_IP - entry.count),
    resetAt: entry.resetAt,
    retryAfterSeconds: 0,
  };
}

/**
 * Refunds 1 slot if an upstream server failure occurred before generating a response.
 */
export function refundIpQuota(ip: string) {
  const store = getStore();
  const entry = store.get(ip);
  if (!entry || entry.count <= 0) return;
  entry.count -= 1;
  schedulePersist(store);
}

const globalForTtsLimit = globalThis as typeof globalThis & {
  __portfolioTtsRateLimitStore?: RateStore;
};

/**
 * Independent server-side TTS quota (150 clause chunks / 24h per IP).
 * Replies are split into short clauses for low-latency streaming, so a single
 * /api/talk reply can legitimately trigger multiple /api/tts requests.
 */
export function consumeTtsQuota(ip: string, now = Date.now()): RateLimitResult {
  if (!globalForTtsLimit.__portfolioTtsRateLimitStore) {
    globalForTtsLimit.__portfolioTtsRateLimitStore = new Map<string, RateEntry>();
  }
  const store = globalForTtsLimit.__portfolioTtsRateLimitStore;
  let entry = store.get(ip);

  if (!entry || entry.resetAt <= now) {
    if (store.size >= MAX_TRACKED_IPS) {
      pruneStore(store, now);
    }
    entry = { count: 0, resetAt: now + WINDOW_MS };
    store.set(ip, entry);
  }

  if (entry.count >= MAX_TTS_CHUNKS_PER_IP) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return {
      allowed: false,
      limit: MAX_TTS_CHUNKS_PER_IP,
      remaining: 0,
      resetAt: entry.resetAt,
      retryAfterSeconds,
    };
  }

  entry.count += 1;
  if (entry.count >= MAX_TTS_CHUNKS_PER_IP) {
    entry.resetAt = now + WINDOW_MS;
  }

  return {
    allowed: true,
    limit: MAX_TTS_CHUNKS_PER_IP,
    remaining: Math.max(0, MAX_TTS_CHUNKS_PER_IP - entry.count),
    resetAt: entry.resetAt,
    retryAfterSeconds: 0,
  };
}
