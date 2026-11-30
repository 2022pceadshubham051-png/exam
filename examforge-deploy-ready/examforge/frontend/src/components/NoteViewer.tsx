import { lazy, Suspense, useEffect, useState } from "react"; import { X, CloudDownload, CloudOff, FileText, BookOpenText, WifiOff } from "lucide-react";
import Notes from "./Notes"; import { toast } from "./ui"; import { api, apiBytes } from "../lib/api"; import { useT } from "../lib/i18n";
import { getPdf, savePdf, removePdf } from "../lib/offlinePdf"; import { getOffline, saveOffline, removeOffline } from "../lib/offline";
const PdfPages = lazy(() => import("./PdfPages"));

export interface NoteRef { lessonId: string; courseId: string; courseTitle: string; subject: string; title: string; hasText: boolean; hasPdf: boolean }

/** Notes of one lesson, read inside the site: the typed notes and/or the PDF. "Save for offline" keeps them in app storage (never as a file on the phone),
 *  so they open without internet until they expire or the student logs out. */
export default function NoteViewer({ note, onClose, onChange }: { note: NoteRef | null; onClose: () => void; onChange?: () => void }) {
  const t = useT(); const [text, setText] = useState<string | null>(null); const [pdf, setPdf] = useState<ArrayBuffer | null>(null); const [saved, setSaved] = useState(false); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [tab, setTab] = useState<"notes" | "pdf">("pdf"); const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!note) return; let dead = false; setText(null); setPdf(null); setErr(""); setSaved(false); setTab(note.hasPdf ? "pdf" : "notes"); setLoading(true);
    (async () => {
      const [offPdf, offText] = await Promise.all([getPdf(note.lessonId).catch(() => null), getOffline(note.lessonId).catch(() => null)]); if (dead) return;
      if (offPdf || offText) setSaved(true);
      if (note.hasText) { if (offText?.notes) setText(offText.notes); else { try { const d = await api(`/courses/${note.courseId}/lessons/${note.lessonId}`); if (!dead) setText(d.notes ?? ""); } catch (e: any) { if (!dead && !note.hasPdf) setErr(e.message); } } }
      if (note.hasPdf) { if (offPdf) setPdf(offPdf.data); else { try { const b = await apiBytes(`/notes-library/${note.lessonId}/pdf`); if (!dead) setPdf(b); } catch (e: any) { if (!dead) setErr(navigator.onLine ? e.message : t("You are offline. Save notes for offline to read them without internet.")); } } }
    })().finally(() => !dead && setLoading(false));
    return () => { dead = true; };
  }, [note?.lessonId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!note) return; const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); const o = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.removeEventListener("keydown", k); document.body.style.overflow = o; }; }, [note, onClose]);
  if (!note) return null;
  const canSave = (note.hasPdf ? !!pdf : text !== null) && !saved;
  const save = async () => { setBusy(true); try { if (note.hasPdf && pdf) await savePdf({ lessonId: note.lessonId, courseId: note.courseId, courseTitle: note.courseTitle, subject: note.subject, title: note.title, data: pdf.slice(0) }); if (note.hasText || note.hasPdf) await saveOffline({ lessonId: note.lessonId, courseId: note.courseId, courseTitle: note.courseTitle, subject: note.subject, title: note.title, notes: note.hasText ? text : null, notesUrl: note.hasPdf ? "in-app" : null, myNotes: [] }); setSaved(true); toast(t("Saved for offline. It opens without internet, only inside ExamForge."), "ok"); onChange?.(); } catch (e: any) { toast(e.message, "bad"); } finally { setBusy(false); } };
  const remove = async () => { setBusy(true); try { await removePdf(note.lessonId); await removeOffline(note.lessonId); setSaved(false); onChange?.(); } catch (e: any) { toast(e.message, "bad"); } finally { setBusy(false); } };
  return <div className="nv" role="dialog" aria-modal="true" aria-label={note.title}>
    <header className="nv-head"><div className="nv-title"><span className="sub">{[note.courseTitle, note.subject].filter(Boolean).join(" · ")}</span><b>{note.title}</b></div>
      <div className="row" style={{ gap: 8 }}>{saved ? <button type="button" className="btn btn-sm" disabled={busy} onClick={remove}><CloudOff size={15} aria-hidden="true" />{t("Remove offline copy")}</button> : <button type="button" className="btn btn-sm btn-primary" disabled={busy || !canSave} onClick={save}><CloudDownload size={15} aria-hidden="true" />{t("Save for offline")}</button>}
        <button type="button" className="btn btn-sm icon-btn" onClick={onClose} aria-label={t("Close")}><X size={18} /></button></div></header>
    {note.hasText && note.hasPdf && <div className="nv-tabs seg" role="tablist"><button type="button" role="tab" aria-selected={tab === "pdf"} className={tab === "pdf" ? "on" : ""} onClick={() => setTab("pdf")}><FileText size={14} aria-hidden="true" />PDF</button><button type="button" role="tab" aria-selected={tab === "notes"} className={tab === "notes" ? "on" : ""} onClick={() => setTab("notes")}><BookOpenText size={14} aria-hidden="true" />{t("Notes")}</button></div>}
    {saved && <p className="nv-off sub"><WifiOff size={14} aria-hidden="true" />{t("Available offline inside ExamForge only. It is not saved as a file on your phone.")}</p>}
    <div className="nv-body">{err ? <div className="alert alert-bad" role="alert">{err}</div> : loading && !pdf && text === null ? <div className="pv-wait"><div className="spinner" aria-label={t("Loading")} /></div>
      : tab === "pdf" && note.hasPdf ? (pdf ? <Suspense fallback={<div className="pv-wait"><div className="spinner" /></div>}><PdfPages data={pdf} /></Suspense> : null)
      : <div className="nv-text card card-pad">{text ? <Notes text={text} /> : <p className="sub">{t("No notes for this lesson yet.")}</p>}</div>}</div>
  </div>;
}

/** A button that opens the in-site viewer for one lesson's notes. */
export function NoteButton({ note, className = "btn btn-sm", children }: { note: NoteRef; className?: string; children?: React.ReactNode }) {
  const t = useT(); const [open, setOpen] = useState(false);
  return <><button type="button" className={className} style={{ justifySelf: "start" }} onClick={() => setOpen(true)}><FileText size={15} aria-hidden="true" />{children ?? t("Open PDF")}</button>{open && <NoteViewer note={note} onClose={() => setOpen(false)} />}</>;
}
