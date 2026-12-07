// ═══════════════════════════════════════════════
// CONFIG — Firebase project + backend selection
// On localhost a local demo backend is used instead (no sign-in).
// ═══════════════════════════════════════════════

// Firebase web config is public by design; access is enforced by firebase/firestore.rules.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDmXuxzBaIKznO4H7r5ozoZD8HAtDNkPK4',
  authDomain: 'ragnet-app.firebaseapp.com',
  projectId: 'ragnet-app',
  storageBucket: 'ragnet-app.firebasestorage.app',
  messagingSenderId: '79571390944',
  appId: '1:79571390944:web:f331ac1bc7807aaa8f5b85'
} as const;

export const IS_LOCAL =
  ['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';

export const APP_VERSION = 'v4.0';
