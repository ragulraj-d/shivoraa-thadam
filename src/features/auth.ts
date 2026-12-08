// ═══════════════════════════════════════════════
// AUTH — Google sign-in screen + session start/stop (skipped on localhost)
// ═══════════════════════════════════════════════
import { APP_VERSION, IS_LOCAL } from '../core/config';
import { checkIsAdmin, getBackend, loadAllSites, registerUser } from '../core/db';
import { state } from '../core/state';
import type { AppUser } from '../types';
import { $, esc, toast } from '../ui/dom';
import { renderSidebar, renderUserBox } from '../ui/sidebar';
import { applyPortalChrome } from './admin';
import { routeFromUrl } from './router';
import { stopListening } from './site-view';
import { renderSyncBox, resetSync } from './sync';

const GOOGLE_ICON = `
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
      </svg>`;

function showSignIn(): void {
  $('authScreen').style.display = 'flex';
  $('appWin').style.display = 'none';
  $('authCard').innerHTML = `
    <div class="auth-logo-wrap">
      <div class="auth-logo-icon">🌐</div>
      <div>
        <div class="auth-logo-name">SHIVORAA THADAM</div>
        <div class="auth-logo-sub">Real-time website analytics</div>
      </div>
    </div>
    <div class="auth-tagline">
      Track every visit to your websites live — then level up, keep your streak alive and unlock trophies as your traffic grows.
    </div>
    <div class="auth-features">
      <div class="auth-feat">
        <div class="auth-feat-icon">📡</div>
        <div><div class="auth-feat-title">Real-time Tracking</div><div class="auth-feat-desc">Visits land in your dashboard within seconds</div></div>
      </div>
      <div class="auth-feat">
        <div class="auth-feat-icon">🌍</div>
        <div><div class="auth-feat-title">Visitor Insights</div><div class="auth-feat-desc">Country, browser, OS and device for every hit</div></div>
      </div>
      <div class="auth-feat">
        <div class="auth-feat-icon">🏆</div>
        <div><div class="auth-feat-title">Levels &amp; Trophies</div><div class="auth-feat-desc">Earn XP, daily quests and achievements</div></div>
      </div>
    </div>
    <div class="auth-version">${APP_VERSION} · ${esc(location.host)}</div>`;
  $('authRight').innerHTML = `
    <div class="auth-welcome">Ready, player? 🎮</div>
    <div class="auth-desc">Sign in with your Google account to open your analytics base camp. Your data stays private to your account.</div>
    <button class="google-btn" data-action="sign-in">${GOOGLE_ICON}
      Continue with Google
    </button>
    ${IN_APP_BROWSER ? `<div class="note note-warn" style="margin-top:14px">📱 You're in an app's built-in browser, where Google blocks sign-in. Tap <b>⋮</b> or <b>Share</b> and choose <b>Open in Chrome</b> / <b>Open in Safari</b>.</div>` : ''}
    <div class="auth-privacy">🔒 Your visit data is private to your Google account.</div>`;
}

/** In-app browsers (WhatsApp, Instagram, Facebook, LinkedIn, Gmail…) where Google refuses sign-in. */
const IN_APP_BROWSER = /FBAN|FBAV|Instagram|WhatsApp|Line\/|LinkedInApp|GSA\/|Snapchat|; wv\)/i.test(navigator.userAgent);

const FRIENDLY: Record<string, string> = {
  'auth/popup-closed-by-user': 'The Google window was closed before sign-in finished. Please try again.',
  'auth/user-cancelled': 'Sign-in was cancelled.',
  'auth/unauthorized-domain': `This address (${location.host}) isn't allowed for sign-in yet.`,
  'auth/network-request-failed': 'Network problem. Check your connection, or turn off an ad/tracker blocker for this site.',
  'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/internal-error': 'Google sign-in hit an internal error. Please try again.',
  'auth/admin-restricted-operation': 'New sign-ups are switched off for this app right now. Please ask the Thadam admin.'
};

function signInError(e: unknown): void {
  const code = (e as { code?: string }).code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    toast('ℹ️ ' + FRIENDLY['auth/popup-closed-by-user']);
    return;
  }
  // Firebase messages look like "Firebase: Error (auth/x)." — the code is shown separately below.
  const raw = ((e as Error).message ?? String(e)).replace(/^Firebase:\s*/, '').replace(/\s*\(auth\/[^)]*\)\.?$/, '').trim();
  const msg = FRIENDLY[code] ?? (raw && raw !== 'Error' ? raw : 'Something went wrong.');
  toast(`⚠️ Sign-in failed: ${msg}${code ? ` (${code})` : ''}`);
  console.warn('[Thadam] sign-in failed', e);
}

export async function signInGoogle(): Promise<void> {
  try {
    await getBackend().auth.signIn();
  } catch (e) {
    signInError(e);
  }
}

export async function doSignOut(): Promise<void> {
  const msg = IS_LOCAL
    ? 'Reset the local demo data?\n\nThis clears the sample sites and visits stored in this browser.'
    : 'Sign out of Shivoraa Thadam?';
  if (!confirm(msg)) return;
  stopListening();
  await getBackend().auth.signOut();
}

async function onUser(user: AppUser | null): Promise<void> {
  if (!user) {
    state.user = null;
    state.sites = [];
    state.counts = {};
    state.game = null;
    state.isAdmin = false;
    state.viewAs = null;
    resetSync();
    stopListening();
    showSignIn();
    return;
  }
  state.user = user;
  $('authScreen').style.display = 'none';
  $('appWin').style.display = 'flex';
  if (IS_LOCAL) {
    $('livePill').classList.add('demo');
    $('liveTxt').textContent = 'Local demo · no sign-in';
  }
  renderUserBox(user);

  // Record this user for the admin list, then ask the database whether we are the admin.
  await registerUser().catch(e => console.warn('[Thadam] could not register user', e));
  state.isAdmin = await checkIsAdmin();
  try { await loadAllSites(); } catch (e) { console.warn(e); state.sites = []; }
  applyPortalChrome();
  renderSyncBox();
  renderSidebar();
  await routeFromUrl();
}

export function watchAuth(): void {
  const auth = getBackend().auth;
  auth.completeRedirect?.().catch(signInError);
  auth.onChange(user => { void onUser(user); });
}
