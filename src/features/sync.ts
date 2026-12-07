// ═══════════════════════════════════════════════
// SYNC — cross-account read-only sharing (10-minute codes)
// ═══════════════════════════════════════════════
import {
  generateSyncCode, listSyncedAccounts, loadAllSites, redeemSyncCode, removeSyncedAccount, SYNC_CODE_TTL
} from '../core/db';
import { state } from '../core/state';
import { $, byId, copyText, esc, loadingHtml, toast } from '../ui/dom';
import { renderSidebar } from '../ui/sidebar';
import { renderOverview } from './overview';

export type SyncTab = 'share' | 'join' | 'manage';
const TABS: readonly SyncTab[] = ['share', 'join', 'manage'];

let curSyncCode: string | null = null;
let curCodeExpiresAt = 0;
let countdownTimer: number | undefined;

export function resetSync(): void {
  curSyncCode = null;
  curCodeExpiresAt = 0;
  stopCountdown();
}

export async function copySyncCode(): Promise<void> {
  if (!curSyncCode) { openSyncModal(); return; }
  await copyText(curSyncCode);
  toast('📋 Sync code copied — it expires in 10 minutes');
}

export function renderSyncBox(): void {
  const val = document.querySelector('#syncCodeBox .sync-code-val');
  if (val) val.textContent = curSyncCode || '——————';
}

// ── Modal ──
export function openSyncModal(): void {
  $('syncModal').classList.add('on');
  $<HTMLInputElement>('inpRedeemCode').value = '';
  $('redeemResult').innerHTML = '';
  switchSyncTab('share');
}

export function closeSyncModal(): void {
  $('syncModal').classList.remove('on');
  stopCountdown();
}

export function switchSyncTab(tab: SyncTab): void {
  for (const t of TABS) {
    const cap = t[0].toUpperCase() + t.slice(1);
    $('syncTab' + cap).classList.toggle('active', t === tab);
    $('syncPanel' + cap).style.display = t === tab ? 'block' : 'none';
  }
  stopCountdown();
  if (tab === 'share') void openSharePanel();
  if (tab === 'manage') void loadSyncedList();
}

export const isSyncTab = (t: string | undefined): t is SyncTab => TABS.includes(t as SyncTab);

// ── Share: generates a fresh code each time ──
export async function openSharePanel(): Promise<void> {
  const el = byId('syncShareContent'); if (!el) return;
  el.innerHTML = loadingHtml(110, 'Forging a secure code…');
  try {
    curSyncCode = await generateSyncCode();
    curCodeExpiresAt = Date.now() + SYNC_CODE_TTL;
    renderSyncBox();
    renderSharePanel(el);
    startCountdown();
  } catch (e) {
    el.innerHTML = `<div class="note note-err">⚠️ ${esc((e as Error).message)}</div>`;
  }
}

function renderSharePanel(el: HTMLElement): void {
  el.innerHTML = `
    <div class="modal-text">Share this one-time code with another Google account. It grants <b>read-only</b> access to your sites and visit data.</div>
    <label class="modal-lbl">Your Sync Code</label>
    <div style="display:flex;align-items:center;gap:10px">
      <div class="code-display" data-action="copy-sync-code" title="Click to copy">${esc(curSyncCode || '——————')}</div>
      <button class="icon-btn" data-action="copy-sync-code" title="Copy">📋</button>
    </div>
    <div class="timer-row"><span>⏱ Expires in</span><span class="timer-val" id="codeCountdown">10:00</span></div>
    <div class="pbar"><div class="pbar-fill" id="codeProgressBar" style="width:100%;transition:width 1s linear"></div></div>
    <div class="modal-acts"><button class="btn-ghost" data-action="new-sync-code">🔄 Generate New Code</button></div>`;
}

function startCountdown(): void {
  stopCountdown();
  countdownTimer = window.setInterval(() => {
    const remaining = curCodeExpiresAt - Date.now();
    if (remaining <= 0) { stopCountdown(); onCodeExpired(); return; }
    const mins = Math.floor(remaining / 60000), secs = Math.floor((remaining % 60000) / 1000);
    const color = remaining < 120000 ? 'var(--red)' : remaining < 300000 ? 'var(--orange)' : 'var(--accent)';
    const el = byId('codeCountdown'), bar = byId('codeProgressBar');
    if (el) { el.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`; el.style.color = color; }
    if (bar) { bar.style.width = (remaining / SYNC_CODE_TTL) * 100 + '%'; bar.style.background = color; }
  }, 1000);
}

function stopCountdown(): void {
  clearInterval(countdownTimer);
  countdownTimer = undefined;
}

function onCodeExpired(): void {
  curSyncCode = null;
  curCodeExpiresAt = 0;
  renderSyncBox();
  const el = byId('syncShareContent'); if (!el) return;
  el.innerHTML = `
    <div class="empty-state">
      <div style="font-size:40px">⏰</div>
      <div class="empty-ttl" style="font-size:18px">Code Expired</div>
      <div style="margin-bottom:16px">This code is no longer valid.</div>
      <button data-action="new-sync-code" class="btn btn-pri" style="width:100%">Generate New Code</button>
    </div>`;
}

// ── Join ──
export async function doRedeemCode(): Promise<void> {
  let code = $<HTMLInputElement>('inpRedeemCode').value.trim().toUpperCase();
  if (!code) { toast('⚠️ Enter a sync code'); return; }
  if (code.length === 10 && !code.includes('-')) code = code.slice(0, 5) + '-' + code.slice(5);
  if (!/^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(code)) { toast('⚠️ Invalid format — should look like ABCD1-EF234'); return; }

  const btn = $<HTMLButtonElement>('redeemBtn');
  btn.textContent = 'Connecting…';
  btn.disabled = true;
  try {
    const ownerName = await redeemSyncCode(code);
    $('redeemResult').innerHTML = `<div class="note note-ok">✅ Connected to <b>${esc(ownerName)}</b>'s account! Their sites now appear in your sidebar.</div>`;
    await loadAllSites();
    renderSidebar();
    void renderOverview();
    toast(`🤝 Synced with ${ownerName}`);
  } catch (e) {
    $('redeemResult').innerHTML = `<div class="note note-err">⚠️ ${esc((e as Error).message)}</div>`;
  } finally {
    btn.textContent = 'Connect';
    btn.disabled = false;
  }
}

// ── Manage ──
async function loadSyncedList(): Promise<void> {
  const el = byId('syncManageContent'); if (!el) return;
  el.innerHTML = loadingHtml(80);
  try {
    const accounts = await listSyncedAccounts();
    if (!accounts.length) { el.innerHTML = '<div class="empty-state">No synced accounts yet.</div>'; return; }
    el.innerHTML = accounts.map(({ ownerUid, label }) => `
      <div class="synced-row">
        <div class="synced-ava">👤</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:14px;font-weight:800">${esc(label || ownerUid)}</div>
          <div style="font-size:11.5px;color:var(--txt3);font-weight:700">Shared access · read-only</div>
        </div>
        <button class="btn-danger" data-action="remove-synced" data-uid="${esc(ownerUid)}" data-label="${esc(label || ownerUid)}">Remove</button>
      </div>`).join('');
  } catch (e) {
    el.innerHTML = `<div class="note note-err">Error: ${esc((e as Error).message)}</div>`;
  }
}

export async function doRemoveSynced(ownerUid: string, label: string): Promise<void> {
  if (!confirm(`Remove access to ${label}'s sites?`)) return;
  await removeSyncedAccount(ownerUid);
  state.sites = state.sites.filter(s => s.owned || s.ownerUid !== ownerUid);
  renderSidebar();
  void loadSyncedList();
  toast(`✅ Removed sync with ${label}`);
}

// ── Input formatter: XXXXX-XXXXX ──
export function installSyncInputFormatter(): void {
  const el = $<HTMLInputElement>('inpRedeemCode');
  el.addEventListener('input', () => {
    let v = el.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10);
    if (v.length > 5) v = v.slice(0, 5) + '-' + v.slice(5);
    el.value = v;
  });
}
