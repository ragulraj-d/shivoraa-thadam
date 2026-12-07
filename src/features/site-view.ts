// ═══════════════════════════════════════════════
// SITE VIEW — one site's live dashboard
// ═══════════════════════════════════════════════
import type { Unsubscribe } from '../core/backend';
import { watchVisits } from '../core/db';
import { state } from '../core/state';
import { ago, calcStats, dayAgo, sortTop } from '../core/stats';
import type { Site, Visit } from '../types';
import { mkBar, mkDonut, mkLine, pruneCharts } from '../ui/charts';
import { $, byId, esc, flagImg, fmtN, initial, safeColor, setText } from '../ui/dom';
import { siteLevel } from '../ui/game';
import { renderSidebar } from '../ui/sidebar';
import { nav } from './sites';
import { genSnippet } from './snippet';

// ── Shared markup ──
export const statTile = (ico: string, cls: string, lbl: string, val: string, sub: string, id?: string): string => `
  <div class="stat-card">
    <div class="stat-ico ${cls}">${ico}</div>
    <div class="stat-lbl">${lbl}</div>
    <div class="stat-val"${id ? ` id="${id}"` : ''}>${val}</div>
    ${sub}
  </div>`;

export const siteBadge = (s: Site): string =>
  `<div class="sc-dot" style="background:${safeColor(s.color)}">${initial(s.name)}</div>`;

// ── Live listener ──
let unsubVisits: Unsubscribe | null = null;
let chartFor: string | null = null;
let lastLogTop: number | null = null;

export function stopListening(): void {
  unsubVisits?.();
  unsubVisits = null;
}

const isShowing = (siteId: string) => state.view === 'site' && state.curSite === siteId;

function listenSite(site: Site): void {
  unsubVisits = watchVisits(site.id, 1000, visits => {
    if (!isShowing(site.id)) return;
    state.counts[site.id] = visits.length;
    renderSidebar();
    paintSite(site, visits);
  }, err => {
    const el = byId('sv-log');
    if (el) el.innerHTML = `<div class="empty-state err">⚠️ ${esc(err.message)}</div>`;
  });
}

export function renderSiteShell(siteId: string): void {
  stopListening();
  const site = state.sites.find(s => s.id === siteId);
  if (!site) {
    nav('overview');
    return;
  }
  chartFor = siteId;
  lastLogTop = null;
  const sid = esc(siteId);

  $('mainPanel').innerHTML = `
  <div class="site-hdr clay">
    <div class="site-hdr-l">
      ${siteBadge(site)}
      <div style="min-width:0">
        <div style="display:flex;align-items:center;gap:8px">
          <div class="site-name" id="siteNameEl">${esc(site.name)}</div>
          ${!site.owned ? '<span class="badge badge-p">shared · read-only</span>' : ''}
        </div>
        <div class="site-url">${esc(site.url)}</div>
      </div>
    </div>
    <div class="site-lvl">
      <div class="site-lvl-top"><span id="sv-lvl">⭐ Site Lv —</span><span id="sv-lvl-next"></span></div>
      <div class="pbar"><div class="pbar-fill" id="sv-lvl-bar" style="width:0%"></div></div>
    </div>
    <div class="hdr-btns">
      ${site.owned ? `<button class="icon-btn" data-action="open-rename" data-id="${sid}" title="Rename">✏️</button>` : ''}
      ${site.owned ? `<button class="icon-btn del" data-action="del-site" data-id="${sid}" title="Remove">🗑️</button>` : ''}
    </div>
  </div>
  <div class="stat-grid">
    ${statTile('👣', 'si-purple', 'Total Hits', '—', '<div class="stat-sub">All time</div>', 'sv-tot')}
    ${statTile('☀️', 'si-yellow', 'Today', '—', '<div id="sv-tr" class="stat-trend up" style="opacity:0">·</div>', 'sv-tod')}
    ${statTile('🧑‍🚀', 'si-teal', 'Unique IPs', '—', '<div class="stat-sub">Real visitors</div>', 'sv-uniq')}
    ${statTile('📈', 'si-pink', 'Avg / Day', '—', '<div class="stat-sub">Rolling average</div>', 'sv-avg')}
  </div>
  <div class="charts-2col">
    <div class="chart-card"><div class="chart-ttl">📅 7-Day Traffic <span class="badge badge-b">Live</span></div><div class="ch180"><canvas id="ch7d"></canvas></div></div>
    <div class="chart-card"><div class="chart-ttl">📱 Devices</div><div class="ch180"><canvas id="chDev"></canvas></div></div>
  </div>
  <div class="charts-3col">
    <div class="chart-card"><div class="chart-ttl">🧭 Browsers</div><div class="ch150"><canvas id="chBr"></canvas></div></div>
    <div class="chart-card"><div class="chart-ttl">💻 Operating Systems</div><div class="ch150"><canvas id="chOS"></canvas></div></div>
    <div class="chart-card"><div class="chart-ttl">🌍 Top Countries</div><div class="ch150"><canvas id="chCt"></canvas></div></div>
  </div>
  <div class="log-card">
    <div class="log-hdr">
      <div class="log-ttl"><div class="rec-dot"></div>Live Visit Log</div>
      <span class="badge badge-g" id="sv-badge">Connecting…</span>
    </div>
    <div class="log-cols">
      <div class="col-h">IP Address</div><div class="col-h">Device</div>
      <div class="col-h">Browser</div><div class="col-h">OS</div>
      <div class="col-h">Country</div><div class="col-h">Time</div>
    </div>
    <div class="log-body" id="sv-log">
      <div style="height:140px;display:flex;align-items:center;justify-content:center">
        <div class="loading"><div class="spinner"></div><div>Connecting…</div></div>
      </div>
    </div>
  </div>
  ${site.owned ? `
  <div class="snip-card">
    <div class="snip-hdr">
      <div class="snip-ttl">🔧 Tracking Snippet — paste inside your website's &lt;head&gt;</div>
      <button class="copy-btn" id="copyBtn" data-action="copy-snippet" data-id="${sid}">📋 Copy</button>
    </div>
    <div class="code-block">${esc(genSnippet(site))}</div>
  </div>` : ''}`;

  pruneCharts();
  listenSite(site);
}

const logRow = (v: Visit) => `<div class="log-row">
  <div class="c-ip">${esc(v.ip || '?')}</div><div class="c-dev">${esc(v.device || '?')}</div>
  <div class="c-br">${esc(v.browser || '?')}</div><div class="c-os">${esc(v.os || '?')}</div>
  <div class="c-ctry">${flagImg(v.country)}${esc(v.country || '?')}</div>
  <div class="c-ts">${ago(v.ts)}</div></div>`;

function paintSite(site: Site, visits: Visit[]): void {
  if (!isShowing(site.id) || chartFor !== site.id) return;
  const st = calcStats(visits);
  const recent = visits.slice(0, 120);

  setText('sv-tot', fmtN(st.total));
  setText('sv-tod', fmtN(st.today));
  setText('sv-uniq', fmtN(st.uniq));
  setText('sv-avg', fmtN(st.avg));
  setText('sv-badge', `${fmtN(visits.length)} visits`);

  const sl = siteLevel(st.total);
  setText('sv-lvl', `⭐ Site Lv ${sl.lvl}`);
  setText('sv-lvl-next', `${fmtN(Math.pow(sl.lvl, 2) * 10 - st.total)} hits to Lv ${sl.lvl + 1}`);
  const bar = byId('sv-lvl-bar'); if (bar) bar.style.width = sl.pct + '%';

  const yd = visits.filter(v => v.date === dayAgo(1)).length;
  const tr = byId('sv-tr');
  if (tr && yd > 0) {
    const p = Math.round(((st.today - yd) / yd) * 100);
    tr.className = 'stat-trend ' + (p >= 0 ? 'up' : 'dn');
    tr.textContent = (p >= 0 ? '↑' : '↓') + ' ' + Math.abs(p) + '% vs yesterday';
    tr.style.opacity = '1';
  }

  const logEl = byId('sv-log');
  if (logEl) {
    const topTs = recent[0]?.ts ?? null;
    if (topTs !== lastLogTop || !logEl.querySelector('.log-row')) {
      lastLogTop = topTs;
      logEl.innerHTML = recent.length
        ? recent.map(logRow).join('')
        : `<div class="empty-state">No visits yet 👀<br>Paste the tracking snippet in your website's &lt;head&gt;.</div>`;
    }
  }

  const l7 = st.last7.map(x => new Date(x.d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
  const devE = sortTop(st.dev, 3), brE = sortTop(st.br, 6), osE = sortTop(st.os, 5), ctE = sortTop(st.ct, 8);
  const keys = (e: Array<[string, number]>) => e.map(([k]) => k);
  const vals = (e: Array<[string, number]>) => e.map(([, v]) => v);
  setTimeout(() => {
    if (chartFor !== site.id) return;
    mkLine('ch7d', l7, st.last7.map(x => x.n), site.color);
    mkDonut('chDev', keys(devE), vals(devE));
    mkBar('chBr', keys(brE), vals(brE), '#7c5cff');
    mkBar('chOS', keys(osE), vals(osE), '#2ec4b6', true);
    mkBar('chCt', keys(ctE), vals(ctE), '#ff7eb6', true);
  }, 30);
}
