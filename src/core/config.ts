// ═══════════════════════════════════════════════
// CONFIG — Firebase project + backend selection
// On localhost a local demo backend is used instead (no sign-in).
// ═══════════════════════════════════════════════

// Firebase web config is public by design; access is enforced by firebase/firestore.rules.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBNkP1uhg9vELIU73Y4gYSZsgTIMQfzFQA',
  authDomain: 'shivoraa.firebaseapp.com',
  projectId: 'shivoraa',
  storageBucket: 'shivoraa.firebasestorage.app',
  messagingSenderId: '645652639735',
  appId: '1:645652639735:web:c164aa245ba455792448f2'
} as const;

/**
 * Thadam keeps its own Firestore database inside the shared "shivoraa" project,
 * so its data and rules never mix with the other Shivoraa apps' (default) database.
 */
export const FIRESTORE_DATABASE = 'thadam';

export const IS_LOCAL =
  ['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';

export const APP_VERSION = 'v4.0';
