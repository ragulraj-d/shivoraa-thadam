// ═══════════════════════════════════════════════
// ROUTER — /, /admin and /admin/u/{uid}
// Firebase Hosting rewrites every path to index.html; this picks the view.
// ═══════════════════════════════════════════════
import { loadAllSites } from '../core/db';
import { state } from '../core/state';
import { toast } from '../ui/dom';
import { renderSidebar } from '../ui/sidebar';
import { applyPortalChrome, enterViewAs, exitViewAs } from './admin';
import { nav } from './sites';

export async function routeFromUrl(): Promise<void> {
  if (!state.user) return;
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const user = path.match(/^\/admin\/u\/([^/]{1,128})$/);

  if (path === '/admin' || user) {
    if (!state.isAdmin) {
      history.replaceState(null, '', '/');
      toast('🛡️ The admin page is only for the Thadam admin');
      nav('overview');
      return;
    }
    if (user) {
      const uid = decodeURIComponent(user[1]);
      if (state.viewAs?.uid === uid) nav('overview');
      else await enterViewAs(uid);
      return;
    }
    if (state.viewAs) await exitViewAs();
    else nav('admin');
    return;
  }

  if (path !== '/') history.replaceState(null, '', '/');
  if (state.viewAs) {
    state.viewAs = null;
    state.counts = {};
    try { await loadAllSites(); } catch { state.sites = []; }
    applyPortalChrome();
    renderSidebar();
  }
  nav('overview');
}
