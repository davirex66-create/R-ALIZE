import "server-only";
import { headers } from "next/headers";

/**
 * Limitador de ventana deslizante en memoria (por proceso).
 * En despliegues con varias instancias debe sustituirse por un almacén
 * compartido (p. ej. Upstash Redis o una tabla en Postgres).
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) {
    buckets.set(key, arr);
    return false;
  }
  arr.push(now);
  buckets.set(key, arr);
  if (buckets.size > 50_000) buckets.clear();
  return true;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

export const LIMITS = {
  login: [10, 10 * 60_000],
  register: [5, 60 * 60_000],
  post: [10, 60 * 60_000],
  comment: [30, 10 * 60_000],
  reaction: [120, 10 * 60_000],
  report: [20, 60 * 60_000],
  message: [60, 10 * 60_000],
  source: [30, 60 * 60_000],
  upload: [20, 60 * 60_000],
  search: [60, 60_000],
} as const satisfies Record<string, readonly [number, number]>;

export async function limit(action: keyof typeof LIMITS, subject?: string) {
  const [max, win] = LIMITS[action];
  return rateLimit(`${action}:${subject ?? (await clientIp())}`, max, win);
}
