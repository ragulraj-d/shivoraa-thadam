// ═══════════════════════════════════════════════
// SITES — navigation and site CRUD
// ═══════════════════════════════════════════════
import { deleteSite, newSiteId, saveSite, SITE_ID_RE, updateSite } from '../core/db';
import { state } from '../core/state';
import type { Site } from '../types';
import { $, setText, toast } from '../ui/dom';
import { markSiteSeen } from '../ui/game';
import { closeAdd, closeRename, getPickedColor, getRenamingId } from '../ui/modals';
import { closeDrawer, renderSidebar, setActiveNav } from '../ui/sidebar';
import { renderAdmin } from './admin';
import { renderOverview } from './overview';
import { renderSiteShell } from './site-view';

/** URL for what's on screen: /admin, /admin/u/{uid} while viewing a user, otherwise /. */
function syncUrl(view: 'overview' | 'site' | 'admin'): void {
  const path = view === 'admin' ? '/admin' : state.viewAs ? `/admin/u/${encodeURIComponent(state.viewAs.uid)}` : '/';
  if (location.pathname !== path) history.pushState(null, '', path);
}

export function nav(view: 'overview' | 'admin'): void;
export function nav(view: 'site', id: string): void;
export function nav(view: 'overview' | 'site' | 'admin', id?: string): void {
  closeDrawer();
  state.view = view;
  state.curSite = id ?? null;
  setActiveNav(view, id);
  syncUrl(view);
  if (view === 'admin') void renderAdmin();
  else if (view === 'overview') void renderOverview();
  else if (id) {
    markSiteSeen(id);
    renderSiteShell(id);
  }
}

export async function doAdd(): Promise<void> {
  const name = $<HTMLInputElement>('inpName').value.trim();
  let url = $<HTMLInputElement>('inpUrl').value.trim();
  if (!name) { toast('⚠️ Enter a site name'); return; }
  if (!url) { toast('⚠️ Enter a URL'); return; }
  if (name.length > 100) { toast('⚠️ Site name is too long (max 100 characters)'); return; }
  url = /^https?:\/\//i.test(url) ? url.replace(/^https?/i, m => m.toLowerCase()) : 'https://' + url;
  if (url.length > 2048) { toast('⚠️ URL is too long'); return; }

  const existingId = $<HTMLInputElement>('inpSiteId').value.trim().toLowerCase();
  if (existingId) {
    if (!SITE_ID_RE.test(existingId)) { toast('⚠️ Invalid site ID'); return; }
    if (state.sites.some(s => s.id === existingId)) { toast('⚠️ Site ID already in dashboard'); return; }
  }

  const site: Site = { id: existingId || newSiteId(), name, url, color: getPickedColor(), added: Date.now(), owned: true };
  try { await saveSite(site); } catch (e) { toast('⚠️ Could not save: ' + (e as Error).message); return; }
  state.sites.push(site);
  closeAdd();
  renderSidebar();
  toast(existingId
    ? '✅ Site recovered — previous visit data connected!'
    : "🌱 Site added! +50 XP — paste the snippet in your site's <head>");
  nav('site', site.id);
}

export async function delSite(id: string): Promise<void> {
  if (!confirm('Remove this site?\n\nIts visit data will remain stored.')) return;
  try { await deleteSite(id); } catch (e) { toast('⚠️ Could not remove: ' + (e as Error).message); return; }
  state.sites = state.sites.filter(s => s.id !== id);
  delete state.counts[id];
  renderSidebar();
  toast('🗑️ Site removed');
  nav('overview');
}

export async function doRename(): Promise<void> {
  const name = $<HTMLInputElement>('inpRename').value.trim();
  const id = getRenamingId();
  if (!name || !id) return;
  if (name.length > 100) { toast('⚠️ Site name is too long (max 100 characters)'); return; }
  try { await updateSite(id, { name }); } catch (e) { toast('⚠️ Could not rename: ' + (e as Error).message); return; }
  const s = state.sites.find(x => x.id === id);
  if (s) {
    s.name = name;
    renderSidebar();
    setText('siteNameEl', name);
    toast('✅ Renamed');
  }
  closeRename();
}
