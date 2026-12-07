// ═══════════════════════════════════════════════
// STATE — the app's mutable session state, in one place
// ═══════════════════════════════════════════════
import type { AppUser, Counter, Site, View } from '../types';
import type { GameState } from '../ui/game';

export const state = {
  user: null as AppUser | null,
  sites: [] as Site[],
  /** visit count per site id, shown in the sidebar */
  counts: {} as Counter,
  view: 'overview' as View,
  curSite: null as string | null,
  game: null as GameState | null
};

export function requireUser(): AppUser {
  if (!state.user) throw new Error('Not signed in');
  return state.user;
}
