// ═══════════════════════════════════════════════
// DOM — element lookup, escaping, formatting, toast
// ═══════════════════════════════════════════════

/** Element by id, or null. */
export const byId = <T extends HTMLElement = HTMLElement>(id: string): T | null =>
  document.getElementById(id) as T | null;

/** Element by id that must exist (static markup in index.html). */
export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el as T;
}

export const setText = (id: string, v: string): void => {
  const el = byId(id);
  if (el) el.textContent = v;
};

export const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Only allow plain hex colours into style attributes (shared sites come from other accounts). */
export const safeColor = (c: unknown): string => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : '#7c5cff');

export const fmtN = (n: number): string =>
  n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'K' : String(n);

export const flagImg = (c: string | undefined): string =>
  c && /^[a-z]{2}$/i.test(c)
    ? `<img src="https://flagcdn.com/20x15/${c.toLowerCase()}.png" width="20" height="15" style="border-radius:4px;flex-shrink:0" alt="${c}">`
    : '';

export const initial = (name: string | null | undefined): string =>
  esc((String(name || '?').trim()[0] || '?').toUpperCase());

export const loadingHtml = (height: number, text = ''): string =>
  `<div class="loading" style="height:${height}px"><div class="spinner"></div>${text ? `<div>${text}</div>` : ''}</div>`;

// ── Toast ──
let toastTimer: number | undefined;
export function toast(msg: string): void {
  $('toastTxt').textContent = msg;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => $('toast').classList.remove('on'), 3200);
}

// ── Clipboard (with execCommand fallback for older browsers / insecure origins) ──
export async function copyText(text: string): Promise<void> {
  const fallback = () => {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(t);
    t.select();
    document.execCommand('copy');
    t.remove();
  };
  if (navigator.clipboard) {
    try { await navigator.clipboard.writeText(text); } catch { fallback(); }
  } else fallback();
}
