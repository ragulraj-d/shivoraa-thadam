// ═══════════════════════════════════════════════
// TYPES — shared data shapes
// Firestore documents keep exactly the same fields as the JS version.
// ═══════════════════════════════════════════════

export interface AppUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

/** users/{uid}/sites/{siteId} */
export interface SiteDoc {
  name: string;
  url: string;
  color: string;
  added: number;
}

/** A site as shown in the dashboard: own sites plus sites shared through sync. */
export interface Site extends SiteDoc {
  id: string;
  owned: boolean;
  ownerUid?: string;
  sharedFrom?: string;
}

/** sites/{siteId}/visits/{autoId}, written by the tracking snippet. */
export interface Visit {
  ip: string;
  country: string;
  device: string;
  browser: string;
  os: string;
  url: string;
  ref: string;
  ts: number;
  /** YYYY-MM-DD (UTC) */
  date: string;
  /** City and region (state) from the IP lookup; empty or missing when unknown. */
  city?: string;
  region?: string;
  /** Visitor's IANA time zone from their browser, e.g. "Asia/Kolkata". */
  tz?: string;
}

/** sites/{siteId} — which account owns a site (claimed once, never transferred) */
export interface SiteOwnerDoc {
  ownerUid: string;
  createdAt: number;
}

/** thadamUsers/{uid} — written by each user at sign-in; listed by the admin page */
export interface ThadamUserDoc {
  name: string;
  email: string;
  photoURL: string;
  firstSeen: number;
  lastSeen: number;
}

export interface ThadamUser extends ThadamUserDoc {
  uid: string;
}

/** syncCodes/{code} */
export interface SyncCodeDoc {
  ownerUid: string;
  ownerName: string;
  createdAt: number;
  expiresAt: number;
}

/** users/{uid}/syncedAccounts/{ownerUid} */
export interface SyncedAccountDoc {
  ownerUid: string;
  label: string;
  code: string;
  addedAt: number;
}

export type Counter = Record<string, number>;

export interface DayCount {
  d: string;
  n: number;
}

export interface SiteStats {
  total: number;
  today: number;
  uniq: number;
  avg: number;
  last7: DayCount[];
  dev: Counter;
  br: Counter;
  os: Counter;
  ct: Counter;
  /** "City, CC" */
  cty: Counter;
  /** visits per hour of day (0–23) in the viewer's time zone */
  hours: number[];
}

export interface SiteData {
  s: Site;
  st: SiteStats;
}

export type View = 'overview' | 'site' | 'admin';
