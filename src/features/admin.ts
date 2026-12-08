// ═══════════════════════════════════════════════
// ADMIN — /admin: every Thadam user; open any user's portal read-only.
// Access is enforced by the Firestore rules (isThadamAdmin); the UI only hides
// what the rules would refuse anyway.
// ═══════════════════════════════════════════════
import { countSitesOf, getThadamUser, listThadamUsers, loadAllSites } from '../core/db';
import { state } from '../core/state';
import { ago } from '../core/stats';
import type { ThadamUser } from '../types';
import { pruneCharts } from '../ui/charts';
import { $, byId, esc, fmtN, initial, toast } from '../ui/dom';
import { renderSidebar } from '../ui/sidebar';
import { refreshOwnGame } from './overview';
import { stopListening } from './site-view';
import { nav } from './sites';

interface UserRow extends ThadamUser { sites: number | null }

let rows: UserRow[] = [];
let renderSeq = 0;

const DAY = 86400000;

const avatar = (u: Pick<ThadamUser, 'name' | 'photoURL'>, cls = 'adm-ava') =>
  /^https:\/\//.test(u.photoURL)
    ? `<img class="${cls}" src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">`
    : `<div class="${cls} adm-ava-fb">${initial(u.name)}</div>`;

const fmtDate = (ts: number) => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function userRow(u: UserRow): string {
  const you = u.uid === state.user?.uid;
  return `
    <div class="adm-row" data-action="view-user" data-uid="${esc(u.uid)}" title="Open ${esc(u.name)}'s portal">
      <div class="adm-user">
        ${avatar(u)}
        <div style="min-width:0">
          <div class="adm-name">${esc(u.name)}${you ? ' <span class="badge badge-p">you</span>' : ''}</div>
          <div class="adm-email">${esc(u.email)}</div>
        </div>
      </div>
      <div class="adm-num">${u.sites == null ? '—' : fmtN(u.sites)}</div>
      <div class="adm-when">${esc(fmtDate(u.firstSeen))}</div>
      <div class="adm-when"><span class="adm-dot${Date.now() - u.lastSeen < DAY ? ' on' : ''}"></span>${esc(ago(u.lastSeen))}</div>
      <div class="adm-go">Open portal →</div>
    </div>`;
}

function paintList(filter: string): void {
  const el = byId('admList'); if (!el) return;
  const q = filter.trim().toLowerCase();
  const shown = q ? rows.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : rows;
  el.innerHTML = shown.length
    ? shown.map(userRow).join('')
    : `<div class="empty-state">${rows.length ? 'No users match your search.' : 'No users yet. People appear here after they sign in.'}</div>`;
}

export async function renderAdmin(): Promise<void> {
  stopListening();
  const seq = ++renderSeq;
  const panel = $('mainPanel');
  panel.innerHTML = `<div class="ov-hdr"><div class="ov-title">Admin 🛡️</div><div class="ov-sub">Loading users…</div></div>
    <div style="height:240px;display:flex;align-items:center;justify-content:center"><div class="loading"><div class="spinner"></div><div>Loading users…</div></div></div>`;
  pruneCharts();

  let users: ThadamUser[];
  try {
    users = await listThadamUsers();
  } catch (e) {
    panel.innerHTML = `<div class="ov-hdr"><div class="ov-title">Admin 🛡️</div></div><div class="note note-err">⚠️ ${esc((e as Error).message)}</div>`;
    return;
  }
  const counts = await Promise.all(users.map(u => countSitesOf(u.uid).catch(() => null)));
  if (state.view !== 'admin' || seq !== renderSeq) return;
  rows = users.map((u, i) => ({ ...u, sites: counts[i] }));

  const now = Date.now();
  const active1 = rows.filter(u => now - u.lastSeen < DAY).length;
  const active7 = rows.filter(u => now - u.lastSeen < 7 * DAY).length;
  const totalSites = rows.reduce((s, u) => s + (u.sites ?? 0), 0);
  const tile = (ico: string, cls: string, lbl: string, val: string, sub: string) => `
    <div class="stat-card"><div class="stat-ico ${cls}">${ico}</div><div class="stat-lbl">${lbl}</div><div class="stat-val">${val}</div><div class="stat-sub">${sub}</div></div>`;

  panel.innerHTML = `
  <div class="ov-hdr">
    <div class="ov-title">Admin 🛡️</div>
    <div class="ov-sub">Everyone using Thadam · click a user to open their portal (read-only)</div>
  </div>
  <div class="stat-grid">
    ${tile('🧑‍🤝‍🧑', 'si-purple', 'Users', fmtN(rows.length), 'Signed in at least once')}
    ${tile('🟢', 'si-teal', 'Active today', fmtN(active1), 'Last 24 hours')}
    ${tile('📅', 'si-yellow', 'Active this week', fmtN(active7), 'Last 7 days')}
    ${tile('🗺️', 'si-pink', 'Sites', fmtN(totalSites), 'Across all users')}
  </div>
  <div class="panel clay adm-panel">
    <div class="adm-top">
      <div class="panel-ttl" style="margin:0">👥 Users <span class="panel-sub">${fmtN(rows.length)} total</span></div>
      <input class="modal-inp adm-search" id="admSearch" type="search" placeholder="Search name or email…" autocomplete="off">
    </div>
    <div class="adm-cols">
      <div>User</div><div>Sites</div><div>Joined</div><div>Last active</div><div></div>
    </div>
    <div id="admList"></div>
  </div>`;
  paintList('');
  void refreshOwnGame();
  $<HTMLInputElement>('admSearch').addEventListener('input', e => paintList((e.target as HTMLInputElement).value));
}

// ── View a user's portal (read-only) ──
export function viewAsBanner(): string {
  const u = state.viewAs;
  if (!u) return '';
  return `
  <div class="viewas-bar clay">
    ${avatar(u, 'viewas-ava')}
    <div class="viewas-txt">
      <div class="viewas-kicker">🛡️ Admin view · read-only</div>
      <div class="viewas-name">${esc(u.name)} <span class="viewas-email">${esc(u.email)}</span></div>
    </div>
    <button class="btn btn-sec viewas-exit" data-action="exit-view">← Back to users</button>
  </div>`;
}

/** Sidebar / toolbar bits that change between your portal and a viewed user's. */
export function applyPortalChrome(): void {
  const u = state.viewAs;
  const lbl = byId('sbSitesLbl'); if (lbl) lbl.textContent = u ? `${u.name.split(' ')[0]}'s Sites` : 'My Sites';
  const add = byId('addSiteBtn'); if (add) add.style.display = u ? 'none' : '';
  const sync = byId('syncCodeBox'); if (sync) sync.style.display = u ? 'none' : '';
  const ov = byId('navOv'); if (ov) ov.querySelector('span:last-child')!.textContent = u ? `${u.name.split(' ')[0]}'s Base Camp` : 'Base Camp';
  const adm = byId('navAdmin'); if (adm) adm.style.display = state.isAdmin ? '' : 'none';
}

export async function enterViewAs(uid: string): Promise<void> {
  if (!state.isAdmin) return;
  let user: ThadamUser | null = rows.find(r => r.uid === uid) ?? null;
  try {
    user ??= await getThadamUser(uid);
    if (!user) { toast('⚠️ User not found'); nav('admin'); return; }
    state.viewAs = user;
    state.counts = {};
    await loadAllSites(uid);
  } catch (e) {
    state.viewAs = null;
    toast('⚠️ Could not open portal: ' + (e as Error).message);
    nav('admin');
    return;
  }
  applyPortalChrome();
  renderSidebar();
  nav('overview');
}

export async function exitViewAs(): Promise<void> {
  state.viewAs = null;
  state.counts = {};
  try { await loadAllSites(); } catch { state.sites = []; }
  applyPortalChrome();
  renderSidebar();
  nav('admin');
}
