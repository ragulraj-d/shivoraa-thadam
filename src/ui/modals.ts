// ═══════════════════════════════════════════════
// MODALS — Add Site + Rename (the Sync modal lives in features/sync.ts)
// ═══════════════════════════════════════════════
import { state } from '../core/state';
import { $, esc, toast } from './dom';

export const COLORS = [
  '#7c5cff', '#ff7eb6', '#2ec4b6', '#ffb020', '#4d9fff', '#ff5a6e',
  '#8bc34a', '#b07cff', '#00b8d4', '#ff8a3d', '#3ccf91', '#e57373'
] as const;

// ── Add Site ──
let pickedColor: string = COLORS[0];
export const getPickedColor = (): string => pickedColor;

export function openAdd(): void {
  if (state.viewAs) { toast('🛡️ Read-only: go back to your own portal to add sites'); return; }
  pickedColor = COLORS[state.sites.length % COLORS.length];
  $('colorRow').innerHTML = COLORS.map(c =>
    `<div class="col-opt${c === pickedColor ? ' sel' : ''}" data-action="pick-color" data-c="${esc(c)}" style="background:${c}"></div>`
  ).join('');
  $<HTMLInputElement>('inpName').value = '';
  $<HTMLInputElement>('inpUrl').value = '';
  $<HTMLInputElement>('inpSiteId').value = '';
  $('recoverPanel').style.display = 'none';
  $('recoverArrow').style.transform = 'rotate(0deg)';
  $('addModal').classList.add('on');
  setTimeout(() => $('inpName').focus(), 80);
}

export function closeAdd(): void { $('addModal').classList.remove('on'); }

export function pickColor(c: string): void {
  pickedColor = c;
  document.querySelectorAll<HTMLElement>('.col-opt').forEach(e => e.classList.toggle('sel', e.dataset.c === c));
}

export function toggleRecover(): void {
  const p = $('recoverPanel'), a = $('recoverArrow');
  const open = p.style.display === 'none';
  p.style.display = open ? 'block' : 'none';
  a.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
}

// ── Rename ──
let renamingId: string | null = null;
export const getRenamingId = (): string | null => renamingId;

export function openRename(id: string): void {
  const s = state.sites.find(x => x.id === id); if (!s) return;
  renamingId = id;
  $<HTMLInputElement>('inpRename').value = s.name;
  $('renameModal').classList.add('on');
  setTimeout(() => $('inpRename').focus(), 80);
}

export function closeRename(): void {
  $('renameModal').classList.remove('on');
  renamingId = null;
}
