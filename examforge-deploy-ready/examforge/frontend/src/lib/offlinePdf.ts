/** PDF notes kept inside the app (IndexedDB), not as a file on the phone. They open without internet, expire after 30 days and are wiped on logout.
 *  Nothing here can be found in the Files app or the Downloads folder. */
import { getMe } from "./auth";

export interface SavedPdf { key: string; userId: string; lessonId: string; courseId: string; courseTitle: string; subject: string; title: string; data: ArrayBuffer; size: number; savedAt: number; expiresAt: number }
const DB = "ef-offline-pdf", STORE = "pdfs", DAYS = 30;
const open = (): Promise<IDBDatabase> => new Promise((res, rej) => {
  if (typeof indexedDB === "undefined") return rej(new Error("Offline storage is not available in this browser."));
  const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: "key" }).createIndex("userId", "userId"); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error ?? new Error("Could not open offline storage."));
});
const run = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> => {
  const db = await open();
  try { return await new Promise<T | undefined>((res, rej) => { const tx = db.transaction(STORE, mode), req = fn(tx.objectStore(STORE)); tx.oncomplete = () => res(req ? (req.result as T) : undefined); tx.onerror = () => rej(tx.error ?? new Error("Could not use offline storage.")); tx.onabort = () => rej(tx.error?.name === "QuotaExceededError" ? new Error("Your phone storage is full. Free some space and try again.") : tx.error ?? new Error("Could not save offline.")); }); }
  finally { db.close(); }
};
const key = (lessonId: string) => `${getMe()?.id ?? ""}:${lessonId}`;
export async function getPdf(lessonId: string): Promise<SavedPdf | null> {
  const v = (await run<SavedPdf | undefined>("readonly", (s) => s.get(key(lessonId)))) ?? null;
  if (v && v.expiresAt < Date.now()) { await removePdf(lessonId).catch(() => {}); return null; } return v;
}
export const removePdf = async (lessonId: string) => { await run("readwrite", (s) => s.delete(key(lessonId))); };
export async function savePdf(m: Omit<SavedPdf, "key" | "userId" | "size" | "savedAt" | "expiresAt">) {
  const now = Date.now(); await run("readwrite", (s) => s.put({ ...m, key: key(m.lessonId), userId: getMe()?.id ?? "", size: m.data.byteLength, savedAt: now, expiresAt: now + DAYS * 864e5 } satisfies SavedPdf));
}
export async function savedPdfIds(): Promise<Set<string>> {
  const all = (await run<SavedPdf[]>("readonly", (s) => s.index("userId").getAll(getMe()?.id ?? "")).catch(() => [] as SavedPdf[])) ?? [], now = Date.now();
  return new Set(all.filter((x) => x.expiresAt >= now).map((x) => x.lessonId));
}
export const clearOfflinePdfs = () => { try { indexedDB?.deleteDatabase(DB); } catch { /* ignore */ } };
