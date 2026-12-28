// "My wardrobe": what the buyer chooses to keep, on this phone only. Kept pieces sit in localStorage;
// try-on pictures are photos of a person, so they are saved only on request, in IndexedDB, and never sent back to us.

import type { Piece } from "./pieces.ts";

export type Kept = Pick<Piece, "id" | "serial" | "title" | "kind" | "price" | "photo" | "sizes" | "stretch">;
export type Picture = { id: string; pieceId: string; title: string; made: number; blob: Blob };

const KEY = "cobadulu.kept.v1";
const MAX_KEPT = 60;
type Store = Pick<Storage, "getItem" | "setItem">;

export function keptPieces(store: Store = localStorage): Kept[] {
  try {
    const all = JSON.parse(store.getItem(KEY) || "[]");
    return Array.isArray(all) ? all.filter(k => k && /^[\w-]{3,64}$/.test(k.id) && typeof k.title === "string" && typeof k.price === "number" && k.sizes) : [];
  } catch { return []; }
}
export const isKept = (id: string, store: Store = localStorage) => keptPieces(store).some(k => k.id === id);

/** Keeps the piece, or lets it go if it was kept. Returns whether it is kept now. Throws if the browser won't save. */
export function toggleKept(p: Kept, store: Store = localStorage): boolean {
  const rest = keptPieces(store).filter(k => k.id !== p.id);
  const keep = !isKept(p.id, store);
  const { id, serial, title, kind, price, photo, sizes, stretch } = p;
  store.setItem(KEY, JSON.stringify(keep ? [{ id, serial, title, kind, price, photo, sizes, stretch }, ...rest].slice(0, MAX_KEPT) : rest));
  return keep;
}

function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("cobadulu", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pictures", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  try {
    return await new Promise<T>((res, rej) => {
      const t = d.transaction("pictures", mode), q = ask(t.objectStore("pictures"));
      t.oncomplete = () => res(q.result);
      t.onerror = t.onabort = () => rej(t.error);
    });
  } finally { d.close(); }
}
// Safari's private windows refuse a Blob in IndexedDB but take its bytes, so bytes are what is stored.
export async function savePicture({ blob, ...p }: Picture) {
  const bytes = await blob.arrayBuffer();
  await run("readwrite", s => s.put({ ...p, bytes, type: blob.type }));
}
export const removePicture = (id: string) => run("readwrite", s => s.delete(id));
type Stored = Omit<Picture, "blob"> & { blob?: Blob; bytes?: ArrayBuffer; type?: string };
export const pictures = async (): Promise<Picture[]> => (await run<Stored[]>("readonly", s => s.getAll()))
  .map(({ bytes, type, blob, ...p }) => ({ ...p, blob: blob ?? new Blob([bytes!], { type }) })) // older saves hold the Blob itself
  .sort((a, b) => b.made - a.made);

/** Deletes everything Coba Dulu keeps in this browser: pieces, pictures, sizes and settings. */
export async function clearWardrobe() {
  Object.keys(localStorage).filter(k => k.startsWith("cobadulu.")).forEach(k => localStorage.removeItem(k));
  await run("readwrite", s => s.clear());
}
