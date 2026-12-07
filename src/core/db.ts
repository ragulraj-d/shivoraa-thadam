// ═══════════════════════════════════════════════
// DB — data layer (sites, visits, sync codes, legacy migration)
// ═══════════════════════════════════════════════
import type { Site, SiteDoc, SyncCodeDoc, SyncedAccountDoc, Visit } from '../types';
import type { Backend, DocRow, Unsubscribe } from './backend';
import { requireUser, state } from './state';

let backend: Backend;

export function initBackend(b: Backend): void { backend = b; }
export const getBackend = (): Backend => backend;
const store = () => backend.store;

const sitesPath = (uid: string) => `users/${uid}/sites`;
const syncedPath = (uid: string) => `users/${uid}/syncedAccounts`;
const visitsPath = (siteId: string) => `sites/${siteId}/visits`;

export const SYNC_CODE_TTL = 10 * 60 * 1000;

// ── Sites (per user) ──
async function listSitesOf(uid: string): Promise<DocRow<SiteDoc>[]> {
  return store().list<SiteDoc>(sitesPath(uid), { orderBy: { field: 'added', dir: 'asc' } });
}

export async function loadOwnSites(): Promise<Site[]> {
  const rows = await listSitesOf(requireUser().uid);
  return rows.map(r => ({ id: r.id, ...r.data, owned: true }));
}

export async function listSyncedAccounts(): Promise<SyncedAccountDoc[]> {
  const rows = await store().list<SyncedAccountDoc>(syncedPath(requireUser().uid));
  return rows.map(r => r.data);
}

export async function loadSyncedSites(): Promise<Site[]> {
  const synced: Site[] = [];
  for (const { ownerUid, label } of await listSyncedAccounts()) {
    try {
      const rows = await listSitesOf(ownerUid);
      rows.forEach(r => synced.push({ id: r.id, ...r.data, owned: false, ownerUid, sharedFrom: label || ownerUid }));
    } catch { /* access may have been revoked */ }
  }
  return synced;
}

export async function loadAllSites(): Promise<void> {
  const own = await loadOwnSites();
  const shared = await loadSyncedSites();
  state.sites = [...own, ...shared];
}

export async function saveSite(site: Pick<Site, 'id' | 'name' | 'url' | 'color' | 'added'>): Promise<void> {
  const doc: SiteDoc = { name: site.name, url: site.url, color: site.color, added: site.added };
  await store().set(`${sitesPath(requireUser().uid)}/${site.id}`, doc);
}
export async function updateSite(id: string, patch: Partial<SiteDoc>): Promise<void> {
  await store().update(`${sitesPath(requireUser().uid)}/${id}`, patch);
}
export async function deleteSite(id: string): Promise<void> {
  await store().remove(`${sitesPath(requireUser().uid)}/${id}`);
}

// ── Visits (newest first) ──
export async function getVisits(siteId: string, max: number): Promise<Visit[]> {
  const rows = await store().list<Visit>(visitsPath(siteId), { orderBy: { field: 'ts', dir: 'desc' }, limit: max });
  return rows.map(r => r.data);
}

export function watchVisits(
  siteId: string, max: number, onNext: (visits: Visit[]) => void, onError: (e: Error) => void
): Unsubscribe {
  return store().watch<Visit>(
    visitsPath(siteId),
    { orderBy: { field: 'ts', dir: 'desc' }, limit: max },
    rows => onNext(rows.map(r => r.data)),
    onError
  );
}

// ── Sync codes ──
export async function generateSyncCode(): Promise<string> {
  const user = requireUser();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const code = seg(5) + '-' + seg(5);
  const now = Date.now();
  const doc: SyncCodeDoc = {
    ownerUid: user.uid,
    ownerName: user.displayName || user.email || user.uid,
    createdAt: now,
    expiresAt: now + SYNC_CODE_TTL
  };
  await store().set(`syncCodes/${code}`, doc);
  await store().set(`userMeta/${user.uid}`, { syncCode: code }, { merge: true });
  return code;
}

/** Redeems a code and returns the name of the account now shared with you. */
export async function redeemSyncCode(code: string): Promise<string> {
  const user = requireUser();
  const doc = await store().get<SyncCodeDoc>(`syncCodes/${code}`);
  if (!doc) throw new Error('Code not found');
  const { ownerUid, ownerName, expiresAt } = doc;
  if (Date.now() > expiresAt) throw new Error('Code has expired');
  if (ownerUid === user.uid) throw new Error('This is your own sync code');
  if (await store().get(`${syncedPath(user.uid)}/${ownerUid}`)) throw new Error('Already synced with this account');
  const grant: SyncedAccountDoc = { ownerUid, label: ownerName, code, addedAt: Date.now() };
  await store().set(`${syncedPath(user.uid)}/${ownerUid}`, grant);
  return ownerName;
}

export async function removeSyncedAccount(ownerUid: string): Promise<void> {
  await store().remove(`${syncedPath(requireUser().uid)}/${ownerUid}`);
}

// ── Migration: old sync-code owner token → current Google account ──
/** Returns how many sites were restored (0 if nothing to do or on failure). */
export async function migrateLegacySites(): Promise<number> {
  try {
    const oldToken = localStorage.getItem('rn_owner');
    if (!oldToken) return 0;
    const old = await store().list<SiteDoc>(`owners/${oldToken}/sites`);
    if (!old.length) { localStorage.removeItem('rn_owner'); return 0; }
    const existing = new Set((await loadOwnSites()).map(s => s.id));
    let count = 0;
    for (const r of old) {
      if (!existing.has(r.id)) { await saveSite({ id: r.id, ...r.data }); count++; }
    }
    localStorage.removeItem('rn_owner');
    return count;
  } catch {
    return 0;
  }
}
