// ═══════════════════════════════════════════════
// LOCAL MODE — no sign-in on localhost
// A tiny in-browser stand-in for Firebase Auth + Firestore,
// backed by localStorage and seeded with demo data.
// ═══════════════════════════════════════════════
import type { AppUser, SiteDoc, Visit } from '../types';
import type { Backend, DocRow, QueryOptions, Store } from './backend';

type Doc = Record<string, unknown>;

const KEY = 'thadam_local_db_v3';
const USER: AppUser = { uid: 'local-dev', displayName: 'Local Player', email: 'localhost · demo mode', photoURL: null };

const autoId = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
function weighted<T>(pairs: ReadonlyArray<readonly [T, number]>): T {
  const total = pairs.reduce((s, p) => s + p[1], 0);
  let r = Math.random() * total;
  for (const [v, w] of pairs) if ((r -= w) <= 0) return v;
  return pairs[0][0];
}

const IPS = Array.from({ length: 60 }, () => [1, 2, 3, 4].map(() => Math.floor(Math.random() * 250) + 2).join('.'));

const PLACES: Record<string, ReadonlyArray<readonly [string, string, string]>> = {
  IN: [['Chennai', 'Tamil Nadu', 'Asia/Kolkata'], ['Coimbatore', 'Tamil Nadu', 'Asia/Kolkata'], ['Bengaluru', 'Karnataka', 'Asia/Kolkata'], ['Mumbai', 'Maharashtra', 'Asia/Kolkata'], ['New Delhi', 'Delhi', 'Asia/Kolkata']],
  US: [['San Francisco', 'California', 'America/Los_Angeles'], ['New York', 'New York', 'America/New_York'], ['Austin', 'Texas', 'America/Chicago']],
  GB: [['London', 'England', 'Europe/London']],
  DE: [['Berlin', 'Berlin', 'Europe/Berlin'], ['Munich', 'Bavaria', 'Europe/Berlin']],
  SG: [['Singapore', 'Singapore', 'Asia/Singapore']],
  AE: [['Dubai', 'Dubai', 'Asia/Dubai']],
  CA: [['Toronto', 'Ontario', 'America/Toronto']],
  AU: [['Sydney', 'New South Wales', 'Australia/Sydney']],
  FR: [['Paris', 'Île-de-France', 'Europe/Paris']],
  JP: [['Tokyo', 'Tokyo', 'Asia/Tokyo']]
};

function fakeVisit(siteUrl: string, ts: number): Visit {
  const device = weighted([['Desktop', 5], ['Mobile', 6], ['Tablet', 1]] as const);
  const os = device === 'Desktop'
    ? weighted([['Windows', 5], ['macOS', 3], ['Linux', 1]] as const)
    : weighted([['Android', 5], ['iOS', 4]] as const);
  const browser = os === 'iOS'
    ? weighted([['Safari', 5], ['Chrome', 2]] as const)
    : weighted([['Chrome', 8], ['Edge', 2], ['Firefox', 2], ['Brave', 1], ['Safari', os === 'macOS' ? 4 : 0.01], ['Opera', 0.5]] as const);
  const country = weighted([['IN', 8], ['US', 5], ['GB', 2], ['DE', 2], ['SG', 1], ['AE', 1], ['CA', 1], ['AU', 1], ['FR', 1], ['JP', 1]] as const);
  const [city, region, tz] = pick(PLACES[country]);
  return {
    ip: pick(IPS), country, city, region, tz,
    device, browser, os, url: siteUrl, ref: '', ts,
    date: new Date(ts).toISOString().split('T')[0]
  };
}

function seed(): Record<string, Doc> {
  const store: Record<string, Doc> = {};
  const now = Date.now();
  const people = [
    { uid: USER.uid, name: USER.displayName!, email: USER.email!, firstDays: 30, lastMin: 0 },
    { uid: 'demo-priya', name: 'Priya Raman', email: 'priya@example.dev', firstDays: 12, lastMin: 40 },
    { uid: 'demo-arun', name: 'Arun Kumar', email: 'arun@example.dev', firstDays: 5, lastMin: 60 * 30 },
    { uid: 'demo-meera', name: 'Meera S', email: 'meera@example.dev', firstDays: 2, lastMin: 60 * 24 * 3 }
  ];
  for (const p of people) {
    store[`thadamUsers/${p.uid}`] = {
      name: p.name, email: p.email, photoURL: '',
      firstSeen: now - p.firstDays * 86400000, lastSeen: now - p.lastMin * 60000
    };
  }
  const sites = [
    { owner: USER.uid, id: 'site_demo0001', name: 'Portfolio', url: 'https://portfolio.example.dev', color: '#7c5cff', n: 220 },
    { owner: USER.uid, id: 'site_demo0002', name: 'Online Store', url: 'https://shop.example.dev', color: '#ff7eb6', n: 140 },
    { owner: USER.uid, id: 'site_demo0003', name: 'Blog', url: 'https://blog.example.dev', color: '#2ec4b6', n: 70 },
    { owner: 'demo-priya', id: 'site_demo0101', name: 'Priya Designs', url: 'https://priya.example.dev', color: '#ffb020', n: 90 },
    { owner: 'demo-priya', id: 'site_demo0102', name: 'Recipe Hub', url: 'https://recipes.example.dev', color: '#3ccf91', n: 45 },
    { owner: 'demo-arun', id: 'site_demo0201', name: 'Arun Tech', url: 'https://aruntech.example.dev', color: '#4d9fff', n: 60 }
  ];
  sites.forEach((s, i) => {
    const site: SiteDoc = { name: s.name, url: s.url, color: s.color, added: now - (30 - i) * 86400000 };
    store[`users/${s.owner}/sites/${s.id}`] = { ...site };
    store[`sites/${s.id}`] = { ownerUid: s.owner, createdAt: site.added };
    for (let k = 0; k < s.n; k++) {
      // bias toward recent days
      const age = Math.floor(Math.pow(Math.random(), 1.8) * 13 * 86400000) + Math.floor(Math.random() * 3600000);
      store[`sites/${s.id}/visits/${autoId()}`] = { ...fakeVisit(s.url, now - age) };
    }
  });
  return store;
}

export function createLocalBackend(): Backend {
  const listeners = new Set<() => void>();
  let data: Record<string, Doc> | null = null;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  const db: Record<string, Doc> = data ?? seed();

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* quota — keep in memory */ }
    listeners.forEach(fn => fn());
  };
  if (!data) save();

  // Direct children of a collection path, sorted and limited.
  const run = <T>(path: string, opts: QueryOptions = {}): DocRow<T>[] => {
    const pre = path + '/';
    let rows = Object.keys(db)
      .filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/'))
      .map(k => ({ id: k.slice(pre.length), data: db[k] }));
    if (opts.orderBy) {
      const { field, dir = 'asc' } = opts.orderBy;
      rows.sort((a, b) => {
        const x = a.data[field] as number | string, y = b.data[field] as number | string;
        if (x === y) return 0;
        const c = x > y ? 1 : -1;
        return dir === 'desc' ? -c : c;
      });
    }
    if (opts.limit != null) rows = rows.slice(0, opts.limit);
    return rows.map(r => ({ id: r.id, data: { ...r.data } as T }));
  };

  const store: Store = {
    get: async <T>(path: string) => (db[path] ? ({ ...db[path] } as T) : null),
    list: async <T>(path: string, opts?: QueryOptions) => run<T>(path, opts),
    watch<T>(path: string, opts: QueryOptions, onNext: (rows: DocRow<T>[]) => void, onError: (e: Error) => void) {
      const fn = () => { try { onNext(run<T>(path, opts)); } catch (e) { onError(e as Error); } };
      listeners.add(fn);
      setTimeout(fn, 0);
      return () => { listeners.delete(fn); };
    },
    async set(path, value, opts) {
      db[path] = opts?.merge ? { ...(db[path] || {}), ...value } : { ...value };
      save();
    },
    async update(path, value) {
      if (!db[path]) throw new Error('No document to update');
      Object.assign(db[path], value);
      save();
    },
    async remove(path) {
      delete db[path];
      save();
    }
  };

  // Live feel: drip a new demo visit into a random site every few seconds.
  setInterval(() => {
    if (document.hidden) return;
    const sites = run<SiteDoc>(`users/${USER.uid}/sites`);
    if (!sites.length) return;
    const s = pick(sites);
    db[`sites/${s.id}/visits/${autoId()}`] = { ...fakeVisit(s.data.url, Date.now()) };
    save();
  }, 9000);

  return {
    kind: 'local',
    store,
    auth: {
      onChange(cb) { setTimeout(() => cb(USER), 0); return () => {}; },
      signIn: async () => {},
      async signOut() { localStorage.removeItem(KEY); location.reload(); }
    }
  };
}
