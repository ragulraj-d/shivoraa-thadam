// ═══════════════════════════════════════════════
// DB — data layer (sites, visits, sync codes, user registry)
// ═══════════════════════════════════════════════
import type { Site, SiteDoc, SiteOwnerDoc, SyncCodeDoc, SyncedAccountDoc, ThadamUser, ThadamUserDoc, Visit } from '../types';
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

/** Site IDs: "site_" + lowercase letters/digits (the Firestore rules accept 4–40). */
export const SITE_ID_RE = /^site_[a-z0-9]{4,40}$/;

/** Cryptographically random string from an alphabet (no Math.random for IDs or codes). */
function randomString(alphabet: string, length: number): string {
  const out: string[] = [];
  const max = 256 - (256 % alphabet.length); // reject biased bytes
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < max && out.length < length) out.push(alphabet[b % alphabet.length]);
    }
  }
  return out.join('');
}

export const newSiteId = (): string => 'site_' + randomString('abcdefghijklmnopqrstuvwxyz0123456789', 12);

const isPermissionDenied = (e: unknown): boolean => (e as { code?: string } | null)?.code === 'permission-denied';

// ── Sites (per user) ──
async function listSitesOf(uid: string): Promise<DocRow<SiteDoc>[]> {
  return store().list<SiteDoc>(sitesPath(uid), { orderBy: { field: 'added', dir: 'asc' } });
}

/** A user's own sites. `owned` (editable) only when that user is the one signed in. */
export async function loadOwnSites(uid = requireUser().uid): Promise<Site[]> {
  const rows = await listSitesOf(uid);
  const mine = uid === requireUser().uid;
  return rows.map(r => ({ id: r.id, ...r.data, owned: mine, ...(mine ? {} : { ownerUid: uid }) }));
}

export async function countSitesOf(uid: string): Promise<number> {
  return (await listSitesOf(uid)).length;
}

export async function listSyncedAccounts(uid = requireUser().uid): Promise<SyncedAccountDoc[]> {
  const rows = await store().list<SyncedAccountDoc>(syncedPath(uid));
  return rows.map(r => r.data);
}

export async function loadSyncedSites(uid = requireUser().uid): Promise<Site[]> {
  const synced: Site[] = [];
  for (const { ownerUid, label } of await listSyncedAccounts(uid)) {
    try {
      const rows = await listSitesOf(ownerUid);
      rows.forEach(r => synced.push({ id: r.id, ...r.data, owned: false, ownerUid, sharedFrom: label || ownerUid }));
    } catch { /* access may have been revoked */ }
  }
  return synced;
}

/**
 * Make sure the signed-in user owns sites/{siteId}: claim it if nobody has,
 * fail if another account already owns it.
 */
export async function claimSite(siteId: string): Promise<void> {
  const uid = requireUser().uid;
  const taken = new Error('This site ID belongs to another account');
  let owner: SiteOwnerDoc | null;
  try {
    owner = await store().get<SiteOwnerDoc>(`sites/${siteId}`);
  } catch (e) {
    if (isPermissionDenied(e)) throw taken;
    throw e;
  }
  if (!owner) {
    const doc: SiteOwnerDoc = { ownerUid: uid, createdAt: Date.now() };
    await store().set(`sites/${siteId}`, doc);
  } else if (owner.ownerUid !== uid) {
    throw taken;
  }
}

/** Loads the sites of the portal on screen (your own, or the user an admin is viewing). */
export async function loadAllSites(uid = requireUser().uid): Promise<void> {
  const own = await loadOwnSites(uid);
  if (uid === requireUser().uid) {
    // Sites added before ownership records existed get claimed on first load.
    await Promise.all(own.map(s => claimSite(s.id).catch(() => { /* owned elsewhere or offline */ })));
  }
  const shared = await loadSyncedSites(uid).catch(() => [] as Site[]);
  state.sites = [...own, ...shared];
}

// ── User registry (thadamUsers) ──
/** Record the signed-in user so the admin page can list them. */
export async function registerUser(): Promise<void> {
  const u = requireUser();
  const path = `thadamUsers/${u.uid}`;
  const now = Date.now();
  const existing = await store().get<ThadamUserDoc>(path);
  const doc: ThadamUserDoc = {
    name: (u.displayName || u.email || 'User').slice(0, 200),
    email: u.email || '',
    photoURL: (u.photoURL || '').slice(0, 2048),
    firstSeen: existing?.firstSeen ?? now,
    lastSeen: now
  };
  await store().set(path, doc);
}

/** Admin only: every registered user, most recently active first. */
export async function listThadamUsers(): Promise<ThadamUser[]> {
  const rows = await store().list<ThadamUserDoc>('thadamUsers', { orderBy: { field: 'lastSeen', dir: 'desc' } });
  return rows.map(r => ({ uid: r.id, ...r.data }));
}

export async function getThadamUser(uid: string): Promise<ThadamUser | null> {
  const d = await store().get<ThadamUserDoc>(`thadamUsers/${uid}`);
  return d ? { uid, ...d } : null;
}

/** Asks the database rather than trusting the browser: only the admin may list users. */
export async function checkIsAdmin(): Promise<boolean> {
  try {
    await store().list('thadamUsers', { limit: 1 });
    return true;
  } catch {
    return false;
  }
}

/** Claims the site (if needed) and adds it to the user's dashboard. */
export async function saveSite(site: Pick<Site, 'id' | 'name' | 'url' | 'color' | 'added'>): Promise<void> {
  await claimSite(site.id);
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
  const code = randomString(chars, 5) + '-' + randomString(chars, 5);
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

