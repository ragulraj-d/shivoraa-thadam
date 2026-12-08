// ═══════════════════════════════════════════════
// STATE — the app's mutable session state, in one place
// ═══════════════════════════════════════════════
import type { AppUser, Counter, Site, ThadamUser, View } from '../types';
import type { GameState } from '../ui/game';

export const state = {
  user: null as AppUser | null,
  sites: [] as Site[],
  /** visit count per site id, shown in the sidebar */
  counts: {} as Counter,
  view: 'overview' as View,
  curSite: null as string | null,
  game: null as GameState | null,
  /** true when the signed-in account passed the admin check (enforced by Firestore rules) */
  isAdmin: false,
  /** admin only: the user whose portal is being viewed read-only */
  viewAs: null as ThadamUser | null
};

/** uid whose portal is on screen: the viewed user's for an admin, otherwise your own. */
export const portalUid = (): string => state.viewAs?.uid ?? requireUser().uid;

export function requireUser(): AppUser {
  if (!state.user) throw new Error('Not signed in');
  return state.user;
}
