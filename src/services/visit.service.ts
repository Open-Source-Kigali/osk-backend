import { createHash, randomBytes } from "crypto";
import { env } from "../config/env";
import { prisma } from "../config/prisma";

const BOT_PATTERN =
  /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor/i;
const MOBILE_PATTERN = /mobile|android|iphone|ipad/i;

// Without a configured salt a per-process one is used; unique counts then reset on restart.
const salt = env.analyticsSalt || randomBytes(32).toString("hex");

export function isBot(userAgent: string) {
  return !userAgent || BOT_PATTERN.test(userAgent);
}

export function visitorId(ip: string, userAgent: string, day: Date) {
  const date = day.toISOString().slice(0, 10);
  return createHash("sha256")
    .update(`${salt}:${date}:${ip}:${userAgent}`)
    .digest("hex")
    .slice(0, 32);
}

/** Keeps only the referring host, and drops self-referrals. */
export function referrerHost(raw: string | null | undefined) {
  if (!raw) return null;
  try {
    const host = new URL(raw).hostname.replace(/^www\./, "");
    const own = env.corsOrigins.some((origin) => {
      try {
        return new URL(origin).hostname.replace(/^www\./, "") === host;
      } catch {
        return false;
      }
    });
    return own ? null : host;
  } catch {
    return null;
  }
}

async function recordVisit(input: {
  path: string;
  referrer?: string | null | undefined;
  ip: string;
  userAgent: string;
}) {
  if (isBot(input.userAgent)) return false;
  const path = input.path.split(/[?#]/)[0] || "/";
  await prisma.pageView.create({
    data: {
      path,
      referrer: referrerHost(input.referrer),
      visitor: visitorId(input.ip, input.userAgent, new Date()),
      mobile: MOBILE_PATTERN.test(input.userAgent),
    },
  });
  return true;
}

export default { recordVisit };
