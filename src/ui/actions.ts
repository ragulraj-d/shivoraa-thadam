// ═══════════════════════════════════════════════
// ACTIONS — one delegated click listener instead of inline onclick="…"
// Markup declares data-action="name" (plus data-* arguments);
// main.ts registers what each name does.
// ═══════════════════════════════════════════════

export type ActionHandler = (data: DOMStringMap, el: HTMLElement, ev: MouseEvent) => void;

const handlers = new Map<string, ActionHandler>();

export function registerActions(map: Record<string, ActionHandler>): void {
  for (const [name, fn] of Object.entries(map)) handlers.set(name, fn);
}

export function installActionListener(): void {
  document.addEventListener('click', ev => {
    const el = (ev.target as Element | null)?.closest<HTMLElement>('[data-action]');
    if (!el) return;
    const fn = handlers.get(el.dataset.action ?? '');
    if (!fn) { console.warn('[Thadam] unknown action', el.dataset.action); return; }
    fn(el.dataset, el, ev);
  });
}
