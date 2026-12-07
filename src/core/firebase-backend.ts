// ═══════════════════════════════════════════════
// FIREBASE BACKEND — modular SDK (loaded only off localhost)
// ═══════════════════════════════════════════════
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection, deleteDoc, doc, getDoc, getDocs, getFirestore, limit, onSnapshot, orderBy, query,
  setDoc, updateDoc, type DocumentData, type Firestore, type Query, type QueryConstraint
} from 'firebase/firestore';
import type { Backend, DocRow, QueryOptions } from './backend';
import { FIREBASE_CONFIG, FIRESTORE_DATABASE } from './config';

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
      signIn: async () => { await signInWithPopup(auth, new GoogleAuthProvider()); },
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
