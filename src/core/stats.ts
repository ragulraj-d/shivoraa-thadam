// ═══════════════════════════════════════════════
// STATS — dates and per-site analytics
// ═══════════════════════════════════════════════
import type { Counter, DayCount, SiteStats, Visit } from '../types';

/** Today as YYYY-MM-DD (UTC), matching the `date` field the snippet writes. */
export const today = (): string => new Date().toISOString().split('T')[0];

export const dayAgo = (n: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
};

export const ago = (ts: number): string => {
  const s = Math.max(0, Math.floor((Date.now() - Number(ts)) / 1000));
  if (s < 60) return s + 's ago';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  return Math.floor(s / 86400) + 'd ago';
};

export const sortTop = (obj: Counter, n: number): Array<[string, number]> =>
  Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);

const bump = (c: Counter, k: string | undefined) => { if (k) c[k] = (c[k] || 0) + 1; };

export function calcStats(visits: Visit[]): SiteStats {
  const td = today();
  const todayCnt = visits.filter(v => v.date === td).length;
  const uniq = new Set(visits.map(v => v.ip)).size;

  let avg = 0;
  if (visits.length) {
    const first = Math.min(...visits.map(v => Number(v.ts)));
    avg = Math.round(visits.length / Math.max(1, Math.ceil((Date.now() - first) / 86400000)));
  }

  const last7: DayCount[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = dayAgo(i);
    last7.push({ d, n: visits.filter(v => v.date === d).length });
  }

  const dev: Counter = {}, br: Counter = {}, os: Counter = {}, ct: Counter = {};
  for (const v of visits) {
    bump(dev, v.device); bump(br, v.browser); bump(os, v.os); bump(ct, v.country);
  }
  return { total: visits.length, today: todayCnt, uniq, avg, last7, dev, br, os, ct };
}
