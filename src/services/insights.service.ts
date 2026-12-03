import { prisma } from "../config/prisma";
import { ReviewStatus } from "../generated/prisma/client";

const DAY = 86_400_000;
const STALE_DAYS = 60;

const daysAgo = (n: number, from = new Date()) =>
  new Date(from.getTime() - n * DAY);

function startOfUtcDay(date: Date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

/** Fills the days with no rows so charts get a continuous series. */
export function fillDays(
  rows: { day: Date; visits: number; visitors: number }[],
  days: number,
  today: Date,
) {
  const byDay = new Map(rows.map((r) => [r.day.toISOString().slice(0, 10), r]));
  return Array.from({ length: days }, (_, i) => {
    const date = daysAgo(days - 1 - i, today)
      .toISOString()
      .slice(0, 10);
    const row = byDay.get(date);
    return { date, visits: row?.visits ?? 0, visitors: row?.visitors ?? 0 };
  });
}

async function traffic(now: Date) {
  const today = startOfUtcDay(now);
  const since30 = daysAgo(29, today);
  const since60 = daysAgo(59, today);

  const [daily, previous, uniques, pages, referrers, mobile, total30] =
    await Promise.all([
      prisma.$queryRaw<{ day: Date; visits: number; visitors: number }[]>`
      SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::int AS visits, COUNT(DISTINCT visitor)::int AS visitors
      FROM "PageView" WHERE "createdAt" >= ${since30} GROUP BY 1 ORDER BY 1`,
      prisma.pageView.count({
        where: { createdAt: { gte: since60, lt: since30 } },
      }),
      prisma.$queryRaw<{ visitors: number }[]>`
      SELECT COUNT(*)::int AS visitors FROM (SELECT DISTINCT visitor, date_trunc('day', "createdAt") FROM "PageView" WHERE "createdAt" >= ${since30}) v`,
      prisma.pageView.groupBy({
        by: ["path"],
        where: { createdAt: { gte: since30 } },
        _count: { _all: true },
        orderBy: { _count: { path: "desc" } },
        take: 6,
      }),
      prisma.pageView.groupBy({
        by: ["referrer"],
        where: { createdAt: { gte: since30 }, referrer: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { referrer: "desc" } },
        take: 5,
      }),
      prisma.pageView.count({
        where: { createdAt: { gte: since30 }, mobile: true },
      }),
      prisma.pageView.count({ where: { createdAt: { gte: since30 } } }),
    ]);

  const days = fillDays(daily, 30, today);
  return {
    today: days.at(-1)?.visits ?? 0,
    last7: days.slice(-7).reduce((sum, d) => sum + d.visits, 0),
    last30: total30,
    previous30: previous,
    visitorDays30: uniques[0]?.visitors ?? 0,
    mobileShare: total30 ? mobile / total30 : 0,
    daily: days,
    topPages: pages.map((p) => ({ path: p.path, visits: p._count._all })),
    topReferrers: referrers.map((r) => ({
      host: r.referrer ?? "",
      visits: r._count._all,
    })),
  };
}

async function community(now: Date) {
  const since30 = daysAgo(30, now);
  const since60 = daysAgo(60, now);
  const [total, recent, previous, levels] = await Promise.all([
    prisma.member.count(),
    prisma.member.count({ where: { createdAt: { gte: since30 } } }),
    prisma.member.count({
      where: { createdAt: { gte: since60, lt: since30 } },
    }),
    prisma.member.groupBy({ by: ["codingLevel"], _count: { _all: true } }),
  ]);
  return {
    members: total,
    newMembers30: recent,
    previousNewMembers30: previous,
    byLevel: Object.fromEntries(
      levels.map((l) => [l.codingLevel, l._count._all]),
    ),
  };
}

async function inbox(now: Date) {
  const [pendingReviews, applications, oldest] = await Promise.all([
    prisma.review.count({ where: { status: ReviewStatus.PENDING } }),
    prisma.partnerApplication.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.partnerApplication.findFirst({
      where: { status: "Pending" },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
  ]);
  const byStatus = Object.fromEntries(
    applications.map((a) => [a.status, a._count._all]),
  );
  return {
    pendingReviews,
    pendingApplications: byStatus.Pending ?? 0,
    applicationsByStatus: byStatus,
    oldestPendingApplicationDays: oldest
      ? Math.floor((now.getTime() - oldest.createdAt.getTime()) / DAY)
      : null,
  };
}

async function calendar(now: Date) {
  const upcoming = await prisma.event.findMany({
    where: { date: { gte: now } },
    orderBy: { date: "asc" },
    take: 3,
    select: {
      id: true,
      title: true,
      date: true,
      registered: true,
      capacity: true,
    },
  });
  const lastEvent = await prisma.event.findFirst({
    where: { date: { lt: now } },
    orderBy: { date: "desc" },
    select: { date: true },
  });
  return {
    upcoming,
    daysSinceLastEvent: lastEvent
      ? Math.floor((now.getTime() - lastEvent.date.getTime()) / DAY)
      : null,
  };
}

async function repos(now: Date) {
  const projects = await prisma.project.findMany({
    select: {
      repoName: true,
      ghStars: true,
      ghOpenIssues: true,
      ghPullRequests: true,
      ghPushedAt: true,
      lastFetchedAt: true,
    },
  });
  const staleBefore = daysAgo(STALE_DAYS, now);
  const synced = projects
    .map((p) => p.lastFetchedAt?.getTime() ?? 0)
    .filter(Boolean);
  return {
    total: projects.length,
    stars: projects.reduce((sum, p) => sum + p.ghStars, 0),
    openIssues: projects.reduce((sum, p) => sum + p.ghOpenIssues, 0),
    pullRequests: projects.reduce((sum, p) => sum + p.ghPullRequests, 0),
    stale: projects
      .filter((p) => !p.ghPushedAt || p.ghPushedAt < staleBefore)
      .map((p) => ({ repoName: p.repoName, pushedAt: p.ghPushedAt })),
    lastSyncedAt: synced.length ? new Date(Math.min(...synced)) : null,
  };
}

async function getInsights(now = new Date()) {
  const [t, c, i, e, r] = await Promise.all([
    traffic(now),
    community(now),
    inbox(now),
    calendar(now),
    repos(now),
  ]);
  return {
    traffic: t,
    community: c,
    inbox: i,
    events: e,
    projects: r,
    generatedAt: now,
  };
}

export default { getInsights };
