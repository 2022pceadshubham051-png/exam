import { useEffect, useMemo, useState } from "react"; import { Link } from "react-router-dom";
import { ChevronLeft, FileText, Search, Play, BookOpenText, CloudDownload, WifiOff } from "lucide-react";
import Shell from "../components/Shell"; import NoteViewer, { type NoteRef } from "../components/NoteViewer"; import { Empty, PageHeader, SkeletonRows } from "../components/ui";
import { api } from "../lib/api"; import { useT } from "../lib/i18n"; import { thumbUrl } from "../lib/courses"; import { getMe } from "../lib/auth";
import { savedPdfIds } from "../lib/offlinePdf"; import { savedIds } from "../lib/offline";

const ck = () => `ef-notes-list:${getMe()?.id ?? ""}`;
const readCache = (): any[] | null => { try { const v = JSON.parse(localStorage.getItem(ck()) || "null"); return Array.isArray(v) ? v : null; } catch { return null; } };

/** Notes only. Two buttons per lesson: Notes (opens the in-site reader) and Watch. A button that does not apply to a lesson is simply not shown. */
export default function NotesLibrary() {
  const t = useT(); const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState(""); const [q, setQ] = useState(""); const [course, setCourse] = useState(""); const [bad, setBad] = useState<Set<string>>(new Set()); const [cur, setCur] = useState<NoteRef | null>(null); const [off, setOff] = useState<Set<string>>(new Set()); const [online, setOnline] = useState(navigator.onLine);
  const refreshOff = () => { void Promise.all([savedPdfIds(), savedIds()]).then(([a, b]) => setOff(new Set([...a, ...b]))).catch(() => {}); };
  useEffect(() => {
    refreshOff(); const on = () => setOnline(true), of = () => setOnline(false); window.addEventListener("online", on); window.addEventListener("offline", of);
    api("/notes-library").then((d) => { const r = Array.isArray(d) ? d : []; setRows(r); try { localStorage.setItem(ck(), JSON.stringify(r)); } catch { /* ignore */ } })
      .catch((e) => { const c = readCache(); if (c) setRows(c); else { setErr(e.message); setRows([]); } });
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", of); };
  }, []);
  const courses = useMemo(() => { const m = new Map<string, string>(); for (const r of rows ?? []) m.set(r.course.id, r.course.title); return [...m.entries()]; }, [rows]);
  const shown = useMemo(() => { const n = q.trim().toLowerCase(); return (rows ?? []).filter((r) => (!course || r.course.id === course) && (!n || `${r.title} ${r.subject} ${r.course.title}`.toLowerCase().includes(n))); }, [rows, q, course]);
  const groups = useMemo(() => { const m = new Map<string, any[]>(); for (const r of shown) m.set(r.course.id, [...(m.get(r.course.id) ?? []), r]); return [...m.values()]; }, [shown]);
  const watch = (r: any) => `/courses/${r.course.slug ?? r.course.id}?lesson=${r.id}`;
  const open = (r: any) => setCur({ lessonId: r.id, courseId: r.course.id, courseTitle: r.course.title, subject: r.subject ?? "", title: r.title, hasText: !!r.hasText, hasPdf: !!r.notesUrl });
  return <Shell><div className="stack" style={{ gap: 18 }}>
    <Link className="sub row" style={{ gap: 4 }} to="/courses"><ChevronLeft size={14} aria-hidden="true" />{t("All courses")}</Link>
    <PageHeader title={t("Notes library")} sub={t("Only want notes? Read them here without watching the video.")} />
    {!online && <p className="sub row" style={{ gap: 6 }}><WifiOff size={14} aria-hidden="true" />{t("You are offline. Only notes saved for offline can be opened.")}</p>}
    {err && <div className="alert alert-bad" role="alert">{err}</div>}
    {rows && rows.length > 0 && <div className="nl-tools"><label className="hx-search nl-search"><Search size={18} aria-hidden="true" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search notes")} aria-label={t("Search notes")} /></label>
      {courses.length > 1 && <select className="select nl-course" value={course} onChange={(e) => setCourse(e.target.value)} aria-label={t("Courses")}><option value="">{t("All courses")}</option>{courses.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>}</div>}
    {!rows ? <SkeletonRows rows={4} /> : groups.length ? groups.map((g) => <section key={g[0].course.id} className="stack" style={{ gap: 10 }} aria-label={g[0].course.title}>
      <div className="row between"><h2 className="section-h">{g[0].course.title}</h2><span className="sub">{g.length}</span></div>
      <div className="nl-list">{g.map((r) => { const saved = off.has(r.id), canNotes = (r.hasText || r.notesUrl) && (online || saved); return <article key={r.id} className="nl-item"><div className="nl-row">
        <div className="nl-thumb" aria-hidden="true">{r.youtubeId && !bad.has(r.id) ? <img src={thumbUrl(r.youtubeId)} alt="" loading="lazy" onError={() => setBad((s) => new Set(s).add(r.id))} /> : <FileText size={22} />}</div>
        <div className="nl-t"><b>{r.title}</b><span className="sub row" style={{ gap: 6 }}>{r.subject || t("Notes")}{saved && <span className="pill"><CloudDownload size={12} aria-hidden="true" />{t("Offline")}</span>}</span></div>
        <div className="nl-act">
          {canNotes && <button type="button" className="btn btn-sm btn-primary" onClick={() => open(r)}><BookOpenText size={14} aria-hidden="true" />{t("Notes")}</button>}
          {r.hasVideo && online && <Link className="btn btn-sm" to={watch(r)}><Play size={14} aria-hidden="true" />{t("Watch")}</Link>}</div></div></article>; })}</div></section>)
      : <Empty icon={<FileText size={32} />} title={q || course ? t("No course matches your search.") : t("No notes yet")}>{q || course ? "" : t("Notes from your courses appear here once you enroll.")}</Empty>}
    <NoteViewer note={cur} onClose={() => setCur(null)} onChange={refreshOff} />
  </div></Shell>;
}
