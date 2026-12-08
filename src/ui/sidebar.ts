// ═══════════════════════════════════════════════
// SIDEBAR — site list, player card, context menu, mobile drawer
// ═══════════════════════════════════════════════
import { IS_LOCAL } from '../core/config';
import { state } from '../core/state';
import { renderSyncBox } from '../features/sync';
import type { AppUser, View } from '../types';
import { $, byId, esc, fmtN, initial, safeColor } from './dom';
import { levelFor } from './game';

export function renderSidebar(): void {
  const el = $('siteList');
  if (!state.sites.length) {
    el.innerHTML = '<div class="empty-state">No sites yet.<br>Tap <b>+ Add Site</b> to start your quest!</div>';
  } else {
    el.innerHTML = state.sites.map(s => {
      const id = esc(s.id);
      const n = state.counts[s.id];
      return `
      <div class="site-row${state.curSite === s.id ? ' active' : ''}" data-id="${id}" data-action="nav-site">
        <div class="site-dot" style="background:${safeColor(s.color)}"></div>
        <div class="site-label">${esc(s.name)}</div>
        ${s.sharedFrom ? '<span class="site-shared-tag">shared</span>' : ''}
        <div class="site-badge">${n != null ? fmtN(n) : '·'}</div>
      </div>`;
    }).join('');
  }
  renderSyncBox();
}

export function setActiveNav(view: View, siteId?: string): void {
  document.querySelectorAll('.nav-item, .site-row').forEach(x => x.classList.remove('active'));
  if (view === 'overview') $('navOv').classList.add('active');
  else if (view === 'admin') $('navAdmin').classList.add('active');
  else if (siteId) {
    document.querySelectorAll<HTMLElement>('.site-row').forEach(r => {
      if (r.dataset.id === siteId) r.classList.add('active');
    });
  }
}

// ── Player card ──
export function renderUserBox(user: AppUser | null = state.user): void {
  const box = byId('userBox'); if (!box || !user) return;
  const g = state.game;
  const name = user.displayName || user.email || 'Player';
  const lv = g ? g.lv : levelFor(0);
  box.innerHTML = `
    <div class="pc-top">
      <div class="pc-avatar">
        ${user.photoURL
          ? `<img class="user-avatar" src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer"/>`
          : `<div class="user-avatar-fb">${initial(name)}</div>`}
        <div class="pc-lvl">${lv.lvl}</div>
      </div>
      <div class="user-info">
        <div class="user-name">${esc(name)}</div>
        <div class="user-email">${lv.ico} ${lv.title}</div>
      </div>
      <button class="signout-btn" data-action="sign-out" title="${IS_LOCAL ? 'Reset demo data' : 'Sign out'}">${IS_LOCAL ? '♻️' : '🚪'}</button>
    </div>
    <div class="pbar"><div class="pbar-fill" style="width:${lv.pct}%"></div></div>
    <div class="pc-xp"><span>${fmtN(g ? g.xp : 0)} XP</span><span>${lv.next ? 'Next: ' + fmtN(lv.next) : 'MAX'}</span></div>`;
  const mob = byId('hudLvlMob'); if (mob) mob.textContent = 'Lv ' + lv.lvl;
}

// ── Context menu (right-click a site) ──
let ctxEl: HTMLElement | null = null;

export function openCtx(e: MouseEvent, id: string): void {
  e.preventDefault(); e.stopPropagation(); closeCtx();
  const site = state.sites.find(s => s.id === id);
  if (!site) return;
  const sid = esc(id);
  const m = document.createElement('div');
  m.className = 'ctx';
  m.style.left = Math.min(e.clientX, innerWidth - 210) + 'px';
  m.style.top = Math.min(e.clientY, innerHeight - 190) + 'px';
  m.innerHTML = `
    <div class="ctx-item" data-action="nav-site" data-id="${sid}">📊 View Dashboard</div>
    ${site.owned ? `<div class="ctx-item" data-action="open-rename" data-id="${sid}">✏️ Rename</div>` : ''}
    <div class="ctx-item" data-action="copy-snippet" data-id="${sid}">📋 Copy Snippet</div>
    ${site.owned ? `<div class="ctx-item danger" data-action="del-site" data-id="${sid}">🗑️ Remove</div>` : ''}`;
  document.body.appendChild(m);
  ctxEl = m;
  // Any click (including on an item, after its action runs) closes the menu.
  setTimeout(() => document.addEventListener('click', closeCtx, { once: true }), 0);
}

export function closeCtx(): void {
  ctxEl?.remove();
  ctxEl = null;
}

export function installSiteContextMenu(): void {
  $('siteList').addEventListener('contextmenu', e => {
    const row = (e.target as Element).closest<HTMLElement>('.site-row');
    if (row?.dataset.id) openCtx(e, row.dataset.id);
  });
}

// ── Mobile drawer ──
export function toggleDrawer(): void {
  const open = $('sidebar').classList.toggle('open');
  $('sbOverlay').classList.toggle('on', open);
}
export function closeDrawer(): void {
  $('sidebar').classList.remove('open');
  $('sbOverlay').classList.remove('on');
}
