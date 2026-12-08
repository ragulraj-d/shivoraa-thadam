// ═══════════════════════════════════════════════
// OVERVIEW — "Base Camp": game hero, stats, quests, trophies, site cards
// ═══════════════════════════════════════════════
import { IS_LOCAL } from '../core/config';
import { getVisits } from '../core/db';
import { requireUser, state } from '../core/state';
import { calcStats } from '../core/stats';
import type { Site, SiteData } from '../types';
import { mkSpark, pruneCharts } from '../ui/charts';
import { $, esc, fmtN } from '../ui/dom';
import { computeGame, heroCard, questsCard, renderHUD, siteLevel, trophiesCard } from '../ui/game';
import { renderSidebar, renderUserBox } from '../ui/sidebar';
import { viewAsBanner } from './admin';
import { siteBadge, statTile, stopListening } from './site-view';

const emptyMap = `
  <div class="empty clay">
    <div class="empty-ico">🗺️</div>
    <div class="empty-ttl">Your map is empty</div>
    <div class="empty-txt">Add your first site and paste the tracking snippet into your website's &lt;head&gt;.</div>
    <div class="how-steps">
      <div class="step"><div class="step-n">Quest 1</div><div class="step-t">Add Your Site</div><div class="step-d">Tap "+ Add Site" and enter your website name and URL.</div></div>
      <div class="step"><div class="step-n">Quest 2</div><div class="step-t">Copy Snippet</div><div class="step-d">Copy the &lt;script&gt; tag from your site's dashboard.</div></div>
      <div class="step"><div class="step-n">Quest 3</div><div class="step-t">Paste in &lt;head&gt;</div><div class="step-d">Paste it in every page you want to track. Watch the XP roll in!</div></div>
    </div>
  </div>`;

const siteCard = ({ s, st }: SiteData) => `
    <div class="site-card" data-action="nav-site" data-id="${esc(s.id)}">
      <div class="sc-top">
        ${siteBadge(s)}
        <div style="min-width:0">
          <div class="sc-name">${esc(s.name)}</div>
          <div class="sc-url">${esc(s.url)}</div>
        </div>
        <span class="sc-lvl">${s.sharedFrom ? '🔗 ' : ''}Lv ${siteLevel(st.total).lvl}</span>
      </div>
      <div class="sc-nums">
        <div><div class="sc-val">${fmtN(st.total)}</div><div class="sc-lbl">Total</div></div>
        <div><div class="sc-val">${fmtN(st.today)}</div><div class="sc-lbl">Today</div></div>
        <div><div class="sc-val">${fmtN(st.uniq)}</div><div class="sc-lbl">Unique</div></div>
      </div>
      <div class="sc-spark"><canvas id="sp_${esc(s.id)}"></canvas></div>
    </div>`;

let renderSeq = 0;

/** Recent visits and stats for every site in state.sites. */
async function loadSiteData(): Promise<SiteData[]> {
  return Promise.all(state.sites.map(async (s: Site) => {
    try {
      const visits = await getVisits(s.id, 500);
      state.counts[s.id] = visits.length;
      return { s, st: calcStats(visits) };
    } catch {
      return { s, st: calcStats([]) };
    }
  }));
}

/** Fill in your own level/XP (HUD + player card) without showing Base Camp, e.g. when landing on /admin. */
export async function refreshOwnGame(): Promise<void> {
  if (state.viewAs || state.game) return;
  const data = await loadSiteData();
  if (state.viewAs) return;
  computeGame(data);
  renderHUD();
  renderUserBox(requireUser());
  renderSidebar();
}

export async function renderOverview(): Promise<void> {
  stopListening();
  const seq = ++renderSeq;
  const panel = $('mainPanel');
  panel.innerHTML = `<div class="ov-hdr"><div class="ov-title">Base Camp</div><div class="ov-sub">Loading your world…</div></div>
  <div style="height:280px;display:flex;align-items:center;justify-content:center"><div class="loading"><div class="spinner"></div><div>Loading analytics…</div></div></div>`;
  pruneCharts();

  const dataArr = await loadSiteData();
  // Ignore stale renders (user navigated away, or a newer overview render started).
  if (state.view !== 'overview' || seq !== renderSeq) return;

  const g = computeGame(dataArr);
  if (!state.viewAs) {
    renderHUD();
    renderUserBox(requireUser());
  }

  let top: Site | null = null, topN = 0;
  for (const { s, st } of dataArr) if (st.total > topN) { topN = st.total; top = s; }

  const n = state.sites.length;
  panel.innerHTML = `${viewAsBanner()}
  <div class="ov-hdr">
    <div class="ov-title">${state.viewAs ? `${esc(state.viewAs.name.split(' ')[0])}'s Base Camp` : 'Base Camp'} 🏰</div>
    <div class="ov-sub">Tracking ${n} site${n !== 1 ? 's' : ''}${IS_LOCAL ? ' · local demo data' : ''}</div>
  </div>
  ${heroCard(g)}
  <div class="stat-grid">
    ${statTile('👣', 'si-purple', 'Total Hits', fmtN(g.total), '<div class="stat-sub">All sites</div>')}
    ${statTile('☀️', 'si-yellow', 'Today', fmtN(g.todayN), `<div class="stat-sub">${new Date().toLocaleDateString('en-US', { weekday: 'long' })}</div>`)}
    ${statTile('🧑‍🚀', 'si-teal', 'Unique IPs', fmtN(g.uniq), '<div class="stat-sub">Combined visitors</div>')}
    ${statTile('👑', 'si-pink', 'Top Site', top ? esc(top.name) : '—', `<div class="stat-sub">${top ? fmtN(topN) + ' hits' : 'No data yet'}</div>`)}
  </div>
  <div class="game-grid">${questsCard(g)}${trophiesCard(g)}</div>
  ${!n ? emptyMap : `
  <div class="sec-ttl">🗺️ Your Sites</div>
  <div class="site-cards">${dataArr.map(siteCard).join('')}</div>`}`;

  renderSidebar();
  pruneCharts();
  setTimeout(() => dataArr.forEach(({ s, st }) => mkSpark('sp_' + s.id, st.last7.map(x => x.n), s.color)), 40);
}
