// ═══════════════════════════════════════════════
// GAME — levels, XP, streaks, achievements, daily quests
// ═══════════════════════════════════════════════
import { requireUser, state } from '../core/state';
import { today } from '../core/stats';
import type { SiteData } from '../types';
import { esc, fmtN, setText, toast } from './dom';

interface LevelDef { xp: number; title: string; ico: string }

const LEVELS: readonly LevelDef[] = [
  { xp: 0,     title: 'Rookie Scout',     ico: '🐣' },
  { xp: 100,   title: 'Trail Tracker',    ico: '🧭' },
  { xp: 300,   title: 'Signal Hunter',    ico: '📡' },
  { xp: 700,   title: 'Data Ranger',      ico: '🤠' },
  { xp: 1500,  title: 'Traffic Knight',   ico: '🛡️' },
  { xp: 3000,  title: 'Network Wizard',   ico: '🧙' },
  { xp: 6000,  title: 'Analytics Legend', ico: '🐉' },
  { xp: 12000, title: 'Galaxy Overlord',  ico: '🪐' }
];

export interface Level {
  lvl: number;
  title: string;
  ico: string;
  xp: number;
  floor: number;
  next: number | null;
  pct: number;
}

interface Goal { cur: number; goal: number; done: boolean; pct: number }
export interface Achievement extends Goal { id: string; ico: string; name: string; desc: string }
export interface Quest extends Goal { ico: string; name: string; desc: string; xp: number }

export interface GameState {
  total: number;
  todayN: number;
  uniq: number;
  countries: number;
  streak: number;
  ach: Achievement[];
  unlocked: number;
  quests: Quest[];
  xp: number;
  lv: Level;
}

export function levelFor(xp: number): Level {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++;
  const cur = LEVELS[i], nxt = LEVELS[i + 1];
  return {
    lvl: i + 1, title: cur.title, ico: cur.ico, xp,
    floor: cur.xp, next: nxt ? nxt.xp : null,
    pct: nxt ? Math.min(100, ((xp - cur.xp) / (nxt.xp - cur.xp)) * 100) : 100
  };
}

/** Per-site "power level" from its hit count. */
export function siteLevel(total: number): { lvl: number; pct: number } {
  const lvl = Math.max(1, Math.floor(Math.sqrt(total / 10)) + 1);
  const lo = Math.pow(lvl - 1, 2) * 10, hi = Math.pow(lvl, 2) * 10;
  return { lvl, pct: Math.min(100, ((total - lo) / (hi - lo)) * 100) };
}

const withProgress = <T extends { cur: number; goal: number }>(g: T): T & Goal =>
  ({ ...g, done: g.cur >= g.goal, pct: Math.min(100, (g.cur / g.goal) * 100) });

// ── Daily quest: open every site dashboard today ──
const questKey = () => 'thadam_seen_' + today();

export function seenToday(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(questKey()) || '[]') as string[]); } catch { return new Set(); }
}

export function markSiteSeen(id: string): void {
  try {
    const seen = seenToday();
    if (seen.has(id)) return;
    seen.add(id);
    localStorage.setItem(questKey(), JSON.stringify([...seen]));
  } catch { /* ignore */ }
}

export function computeGame(dataArr: SiteData[]): GameState {
  let total = 0, todayN = 0, uniq = 0;
  const countries = new Set<string>(), oses = new Set<string>(), browsers = new Set<string>();
  const days7: number[] = Array(7).fill(0);
  for (const { st } of dataArr) {
    total += st.total; todayN += st.today; uniq += st.uniq;
    Object.keys(st.ct).forEach(c => c !== '?' && countries.add(c));
    Object.keys(st.os).forEach(o => oses.add(o));
    Object.keys(st.br).forEach(b => browsers.add(b));
    st.last7.forEach((x, i) => (days7[i] += x.n));
  }

  // Streak: consecutive days with traffic, ending today (or yesterday if today is still empty)
  let streak = 0, i = days7[6] === 0 ? 5 : 6;
  for (; i >= 0 && days7[i] > 0; i--) streak++;

  const nSites = state.sites.length;
  const ach: Achievement[] = [
    { id: 'first_site', ico: '🚩', name: 'Planted a Flag',  desc: 'Add your first site',          cur: nSites,         goal: 1 },
    { id: 'fleet',      ico: '🛸', name: 'Fleet Commander', desc: 'Track 3 sites',                cur: nSites,         goal: 3 },
    { id: 'hits_10',    ico: '👣', name: 'First Footsteps', desc: 'Collect 10 visits',            cur: total,          goal: 10 },
    { id: 'hits_100',   ico: '💯', name: 'Century Club',    desc: 'Collect 100 visits',           cur: total,          goal: 100 },
    { id: 'hits_1k',    ico: '🚀', name: 'Kilo Launch',     desc: 'Collect 1,000 visits',         cur: total,          goal: 1000 },
    { id: 'globe',      ico: '🌍', name: 'Globetrotter',    desc: 'Visitors from 5 countries',    cur: countries.size, goal: 5 },
    { id: 'platforms',  ico: '🧩', name: 'Shape Shifter',   desc: 'Seen on 4 operating systems',  cur: oses.size,      goal: 4 },
    { id: 'streak_3',   ico: '🔥', name: 'On Fire',         desc: '3-day traffic streak',         cur: streak,         goal: 3 },
    { id: 'streak_7',   ico: '☄️', name: 'Unstoppable',     desc: '7-day traffic streak',         cur: streak,         goal: 7 }
  ].map(withProgress);
  const unlocked = ach.filter(a => a.done).length;

  const seen = seenToday();
  const seenCount = state.sites.filter(s => seen.has(s.id)).length;
  const quests: Quest[] = [
    { ico: '🎯', name: 'Warm-up',   desc: 'Get 10 visits today',             cur: todayN,    goal: 10, xp: 25 },
    { ico: '⚡', name: 'Rush Hour', desc: 'Get 50 visits today',             cur: todayN,    goal: 50, xp: 75 },
    { ico: '🗺️', name: 'Patrol',    desc: 'Open every site dashboard today', cur: seenCount, goal: Math.max(1, nSites), xp: 40 }
  ].map(withProgress);
  const questXp = quests.filter(q => q.done).reduce((s, q) => s + q.xp, 0);

  const xp = total + uniq * 2 + nSites * 50 + unlocked * 75 + questXp;
  const game: GameState = { total, todayN, uniq, countries: countries.size, streak, ach, unlocked, quests, xp, lv: levelFor(xp) };
  if (!state.viewAs) state.game = game; // a viewed user's stats never replace your own
  announceProgress(game);
  return game;
}

// ── Level-up / achievement toasts (remembered per browser) ──
function announceProgress(g: GameState): void {
  if (!state.user || state.viewAs) return;
  const k = 'thadam_prog_' + state.user.uid;
  let prev: { lvl: number; ach: string[] } | null = null;
  try { prev = JSON.parse(localStorage.getItem(k) || 'null'); } catch { /* ignore */ }
  const now = { lvl: g.lv.lvl, ach: g.ach.filter(a => a.done).map(a => a.id) };
  localStorage.setItem(k, JSON.stringify(now));
  if (!prev) return; // first time: don't spam
  const before = prev;
  const newAch = g.ach.filter(a => a.done && !before.ach.includes(a.id));
  if (now.lvl > before.lvl) {
    setTimeout(() => { toast(`🎉 Level up! You're now Lv ${now.lvl} · ${g.lv.title}`); confetti(); }, 400);
  } else if (newAch.length) {
    setTimeout(() => { toast(`🏆 Achievement unlocked: ${newAch[0].name}`); confetti(); }, 400);
  }
}

function confetti(): void {
  const colors = ['#7c5cff', '#ff7eb6', '#2ec4b6', '#ffb020', '#4d9fff', '#ff5a6e'];
  const wrap = document.createElement('div');
  wrap.className = 'confetti';
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.5 + 's';
    p.style.animationDuration = 1.6 + Math.random() * 1.2 + 's';
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 3400);
}

// ── HUD (top bar chips) ──
export function renderHUD(): void {
  const g = state.game; if (!g) return;
  setText('hudLvl', 'Lv ' + g.lv.lvl);
  setText('hudXp', fmtN(g.xp) + ' XP');
  setText('hudStreak', g.streak + 'd');
  setText('hudTrophy', g.unlocked + '/' + g.ach.length);
}

// ── Overview widgets ──
export function heroCard(g: GameState): string {
  const user = state.viewAs ? { displayName: state.viewAs.name, email: state.viewAs.email } : requireUser();
  const toNext = g.lv.next
    ? `${fmtN(g.xp - g.lv.floor)} / ${fmtN(g.lv.next - g.lv.floor)} XP to Lv ${g.lv.lvl + 1}`
    : 'Max level reached!';
  return `
  <div class="hero clay">
    <div class="hero-badge"><div class="hero-ico">${g.lv.ico}</div><div class="hero-lvl">Lv ${g.lv.lvl}</div></div>
    <div class="hero-main">
      <div class="hero-kicker">Player · ${esc(user.displayName || user.email)}</div>
      <div class="hero-title">${g.lv.title}</div>
      <div class="xpbar"><div class="xpbar-fill" style="width:${g.lv.pct}%"></div><div class="xpbar-txt">${toNext}</div></div>
      <div class="hero-chips">
        <span class="chip chip-fire">🔥 ${g.streak}-day streak</span>
        <span class="chip chip-globe">🌍 ${g.countries} countries</span>
        <span class="chip chip-trophy">🏆 ${g.unlocked}/${g.ach.length} trophies</span>
        <span class="chip chip-xp">✨ ${fmtN(g.xp)} XP</span>
      </div>
    </div>
  </div>`;
}

export function questsCard(g: GameState): string {
  return `
  <div class="panel clay">
    <div class="panel-ttl">📜 Daily Quests <span class="panel-sub">resets at midnight (UTC)</span></div>
    ${g.quests.map(q => `
      <div class="quest${q.done ? ' done' : ''}">
        <div class="quest-ico">${q.done ? '✅' : q.ico}</div>
        <div class="quest-body">
          <div class="quest-top"><span class="quest-name">${q.name}</span><span class="quest-xp">+${q.xp} XP</span></div>
          <div class="quest-desc">${q.desc}</div>
          <div class="pbar"><div class="pbar-fill" style="width:${q.pct}%"></div></div>
          <div class="quest-prog">${fmtN(Math.min(q.cur, q.goal))} / ${fmtN(q.goal)}</div>
        </div>
      </div>`).join('')}
  </div>`;
}

export function trophiesCard(g: GameState): string {
  return `
  <div class="panel clay">
    <div class="panel-ttl">🏆 Trophy Room <span class="panel-sub">${g.unlocked} of ${g.ach.length} unlocked</span></div>
    <div class="trophies">
      ${g.ach.map(a => `
        <div class="trophy${a.done ? ' won' : ''}" title="${esc(a.desc)}">
          <div class="trophy-ico">${a.done ? a.ico : '🔒'}</div>
          <div class="trophy-name">${a.name}</div>
          <div class="trophy-desc">${a.desc}</div>
          ${a.done ? '' : `<div class="pbar sm"><div class="pbar-fill" style="width:${a.pct}%"></div></div>`}
        </div>`).join('')}
    </div>
  </div>`;
}
