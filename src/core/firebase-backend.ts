// ═══════════════════════════════════════════════
// FIREBASE BACKEND — modular SDK (loaded only off localhost)
// ═══════════════════════════════════════════════
import { initializeApp } from 'firebase/app';
import {
  getAuth, getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut
} from 'firebase/auth';
import {
  collection, deleteDoc, doc, getDoc, getDocs, getFirestore, limit, onSnapshot, orderBy, query,
  setDoc, updateDoc, type DocumentData, type Firestore, type Query, type QueryConstraint
} from 'firebase/firestore';
import type { Backend, DocRow, QueryOptions } from './backend';
import { FIREBASE_CONFIG, FIRESTORE_DATABASE } from './config';

/** Popup problems where a full-page redirect still works. */
const USE_REDIRECT = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/cancelled-popup-request',
  'auth/web-storage-unsupported'
]);

function googleProvider(): GoogleAuthProvider {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  return p;
}

function buildQuery(fs: Firestore, path: string, opts: QueryOptions = {}): Query<DocumentData> {
  const parts: QueryConstraint[] = [];
  if (opts.orderBy) parts.push(orderBy(opts.orderBy.field, opts.orderBy.dir ?? 'asc'));
  if (opts.limit != null) parts.push(limit(opts.limit));
  return query(collection(fs, path), ...parts);
}

export function createFirebaseBackend(): Backend {
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const fs = getFirestore(app, FIRESTORE_DATABASE);

  return {
    kind: 'firebase',
    auth: {
      onChange: cb =>
        onAuthStateChanged(auth, u =>
          cb(u ? { uid: u.uid, displayName: u.displayName, email: u.email, photoURL: u.photoURL } : null)
        ),
      async signIn() {
        // Open the popup straight from the click: any await before it makes Safari block it.
        try {
          await signInWithPopup(auth, googleProvider());
        } catch (e) {
          if (!USE_REDIRECT.has((e as { code?: string }).code ?? '')) throw e;
          await signInWithRedirect(auth, googleProvider()); // leaves the page; returns via completeRedirect()
        }
      },
      async completeRedirect() {
        await getRedirectResult(auth);
      },
      signOut: () => signOut(auth)
    },
    store: {
      async get<T>(path: string) {
        const snap = await getDoc(doc(fs, path));
        return snap.exists() ? (snap.data() as T) : null;
      },
      async list<T>(path: string, opts?: QueryOptions) {
        const snap = await getDocs(buildQuery(fs, path, opts));
        return snap.docs.map(d => ({ id: d.id, data: d.data() as T }));
      },
      watch<T>(path: string, opts: QueryOptions, onNext: (rows: DocRow<T>[]) => void, onError: (e: Error) => void) {
        return onSnapshot(
          buildQuery(fs, path, opts),
          snap => onNext(snap.docs.map(d => ({ id: d.id, data: d.data() as T }))),
          onError
        );
      },
      set: (path, data, opts) => setDoc(doc(fs, path), data, { merge: !!opts?.merge }),
      update: (path, data) => updateDoc(doc(fs, path), data as DocumentData),
      remove: path => deleteDoc(doc(fs, path))
    }
  };
}
