// ═══════════════════════════════════════════════
// MAIN — pick a backend, wire up events, start the auth listener
// ═══════════════════════════════════════════════
import './styles.css';
import type { Backend } from './core/backend';
import { IS_LOCAL } from './core/config';
import { initBackend } from './core/db';
import { state } from './core/state';
import { enterViewAs, exitViewAs } from './features/admin';
import { doSignOut, signInGoogle, watchAuth } from './features/auth';
import { routeFromUrl } from './features/router';
import { delSite, doAdd, doRename, nav } from './features/sites';
import { copySnippet } from './features/snippet';
import {
  closeSyncModal, copySyncCode, doRedeemCode, doRemoveSynced, installSyncInputFormatter, isSyncTab,
  openSharePanel, openSyncModal, switchSyncTab
} from './features/sync';
import { installActionListener, registerActions } from './ui/actions';
import { $ } from './ui/dom';
import { closeAdd, closeRename, openAdd, openRename, pickColor, toggleRecover } from './ui/modals';
import { closeCtx, closeDrawer, installSiteContextMenu, toggleDrawer } from './ui/sidebar';

async function createBackend(): Promise<Backend> {
  if (IS_LOCAL) {
    const { createLocalBackend } = await import('./core/local-backend');
    console.info('[Thadam] Local mode: sign-in skipped, using demo data stored in this browser.');
    return createLocalBackend();
  }
  const { createFirebaseBackend } = await import('./core/firebase-backend');
  return createFirebaseBackend();
}

function wireEvents(): void {
  registerActions({
    // navigation
    'nav-overview': () => nav('overview'),
    'nav-admin': () => nav('admin'),
    'view-user': d => { if (d.uid) void enterViewAs(d.uid); },
    'exit-view': () => void exitViewAs(),
    'nav-site': d => { if (d.id) nav('site', d.id); },
    'toggle-drawer': () => toggleDrawer(),
    'close-drawer': () => closeDrawer(),
    // sites
    'open-add': () => openAdd(),
    'close-add': () => closeAdd(),
    'do-add': () => void doAdd(),
    'pick-color': d => { if (d.c) pickColor(d.c); },
    'toggle-recover': () => toggleRecover(),
    'open-rename': d => { if (d.id) openRename(d.id); },
    'close-rename': () => closeRename(),
    'do-rename': () => void doRename(),
    'del-site': d => { if (d.id) void delSite(d.id); },
    'copy-snippet': d => { if (d.id) void copySnippet(d.id); },
    // sync
    'open-sync': () => openSyncModal(),
    'close-sync': () => closeSyncModal(),
    'sync-tab': d => { if (isSyncTab(d.tab)) switchSyncTab(d.tab); },
    'copy-sync-code': () => void copySyncCode(),
    'new-sync-code': () => void openSharePanel(),
    'redeem-code': () => void doRedeemCode(),
    'remove-synced': d => { if (d.uid) void doRemoveSynced(d.uid, d.label || d.uid); },
    // auth
    'sign-in': () => void signInGoogle(),
    'sign-out': () => void doSignOut()
  });
  installActionListener();
  window.addEventListener('popstate', () => void routeFromUrl());
  installSiteContextMenu();
  installSyncInputFormatter();

  // Enter-key flow in modals
  $('inpName').addEventListener('keydown', e => { if (e.key === 'Enter') $('inpUrl').focus(); });
  $('inpUrl').addEventListener('keydown', e => { if (e.key === 'Enter') void doAdd(); });
  $('inpRename').addEventListener('keydown', e => { if (e.key === 'Enter') void doRename(); });

  // Click on the backdrop closes a modal
  const backdrop = (id: string, close: () => void) =>
    $(id).addEventListener('click', e => { if (e.target === e.currentTarget) close(); });
  backdrop('addModal', closeAdd);
  backdrop('renameModal', closeRename);
  backdrop('syncModal', closeSyncModal);

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeAdd(); closeRename(); closeCtx(); closeSyncModal(); }
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); if (state.user) openAdd(); }
  });
}

async function boot(): Promise<void> {
  wireEvents();
  initBackend(await createBackend());
  watchAuth();
}

void boot();
