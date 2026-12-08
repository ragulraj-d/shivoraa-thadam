// ═══════════════════════════════════════════════
// BACKEND — the small surface the app needs from auth + storage.
// Implemented by Firebase (production) and a localStorage demo (localhost).
// Paths are Firestore-style slash paths: "users/{uid}/sites/{id}".
// ═══════════════════════════════════════════════
import type { AppUser } from '../types';

export type Unsubscribe = () => void;

export interface DocRow<T> {
  id: string;
  data: T;
}

export interface QueryOptions {
  orderBy?: { field: string; dir?: 'asc' | 'desc' };
  limit?: number;
}

export interface Store {
  get<T>(docPath: string): Promise<T | null>;
  list<T>(collectionPath: string, opts?: QueryOptions): Promise<DocRow<T>[]>;
  watch<T>(
    collectionPath: string,
    opts: QueryOptions,
    onNext: (rows: DocRow<T>[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe;
  set(docPath: string, data: object, opts?: { merge?: boolean }): Promise<void>;
  update(docPath: string, data: object): Promise<void>;
  remove(docPath: string): Promise<void>;
}

export interface AuthService {
  onChange(cb: (user: AppUser | null) => void): Unsubscribe;
  signIn(): Promise<void>;
  /** Finishes a redirect sign-in after the page reloads; rejects with the sign-in error, if any. */
  completeRedirect?(): Promise<void>;
  signOut(): Promise<void>;
}

export interface Backend {
  kind: 'firebase' | 'local';
  auth: AuthService;
  store: Store;
}
