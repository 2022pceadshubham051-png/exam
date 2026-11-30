import { useCallback, useEffect, useMemo, useRef, useState } from "react"; import { Link, useParams, useSearchParams } from "react-router-dom";
import { GraduationCap, PlayCircle, CircleCheck, Circle, FileText, ExternalLink, ChevronLeft, ChevronRight, Hourglass, Search, Hand, TrainFront, BookOpen, CloudDownload, CloudOff, Share2, Link2, WifiOff, Download, Trash2, ClipboardCheck, History, Radio, CalendarClock, Clock3 } from "lucide-react";
import { CoursesHero } from "../components/HomeUI"; import { cachedProfile } from "../lib/profile"; import Shell from "../components/Shell"; import Poster from "../components/Poster"; import { Empty, PageHeader, SkeletonRows, toast } from "../components/ui";
import Certificate from "../components/Certificate"; import { confetti } from "../components/Confetti"; import { sfx } from "../lib/game";
import Notes from "../components/Notes"; import { NoteButton } from "../components/NoteViewer"; import CoursePlayer, { type PlayerApi } from "../components/CoursePlayer"; import LessonNotes, { type LessonNote } from "../components/LessonNotes";
import CourseRoute, { trainSpot, buildStops } from "../components/CourseRoute"; import Doubts from "../components/Doubts"; import CourseReviews, { RatingLine } from "../components/CourseReviews"; import EnrollBox from "../components/EnrollBox"; import PushToggle from "../components/PushToggle";
import { api } from "../lib/api"; import { clock } from "../components/CoursePlayer"; import { useT } from "../lib/i18n"; import { rupees, shareUrl, courseUrl } from "../lib/courses"; import { getMe } from "../lib/auth"; import { useSeo } from "../lib/seo";
import { getOffline, removeOffline, saveOffline, savedIds, listOffline } from "../lib/offline"; import { getVideo, removeVideo, downloadVideo, type SavedVideo } from "../lib/offlineVideo";

const price = (t: (k: string) => string, n: number) => (n > 0 ? rupees(n) : t("Free"));

/** Small status chip shown on course cards. */
function Badge({ s }: { s: string | null }) {
  const t = useT();
  if (s === "ACTIVE") return <span className="pill pill-ok">{t("Enrolled")}</span>;
  if (s === "PENDING") return <span className="pill pill-warn">{t("Payment under review")}</span>;
  return null;
}

const when = (iso: string) => { const d = new Date(iso); return { day: d.toLocaleDateString("en-IN", { day: "numeric" }), mon: d.toLocaleDateString("en-IN", { month: "short" }), time: d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }), wd: d.toLocaleDateString("en-IN", { weekday: "short" }) }; };
const until = (iso: string, now: number) => { const m = Math.max(0, Math.round((+new Date(iso) - now) / 60000)); return m >= 1440 ? `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h` : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

/** Live classes, kept apart from the recorded courses: what is on now, what is coming, and recent classes with a recording. */
function LiveClasses() {
  const t = useT(); const [list, setList] = useState<any[] | null>(null); const [now, setNow] = useState(Date.now());
  useEffect(() => { const load = () => api("/live-classes").then((d) => setList(Array.isArray(d) ? d : [])).catch(() => setList([])); void load(); const id = setInterval(() => { setNow(Date.now()); void load(); }, 60_000); return () => clearInterval(id); }, []);
  if (!list) return null;
  const liveNow = list.filter((c) => c.state === "LIVE" || (c.state === "UPCOMING" && +new Date(c.startsAt) - now <= 0));
  const soon = list.filter((c) => c.state === "UPCOMING" && !liveNow.includes(c)).sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
  const past = list.filter((c) => c.state === "ENDED" && c.recordingUrl).sort((a, b) => +new Date(b.startsAt) - +new Date(a.startsAt)).slice(0, 3);
  const to = (c: any) => `/courses/${c.course?.slug ?? c.course?.id}`;
  const action = (c: any, primary: boolean) => c.locked ? <Link className="btn btn-sm" to={to(c)}>{t("Enroll to join")}</Link>
    : c.joinUrl ? <a className={`btn btn-sm ${primary ? "btn-primary" : ""}`} href={c.joinUrl} target="_blank" rel="noopener noreferrer"><Radio size={14} aria-hidden="true" />{t("Join class")}</a> : null;
  return <section className="lv" aria-labelledby="lv-h">
    <div className="row between"><h2 className="section-h" id="lv-h">{t("Live classes")}</h2></div>
    {!liveNow.length && !soon.length && !past.length ? <div className="card card-pad lv-empty"><CalendarClock size={22} aria-hidden="true" /><div><b>{t("No live classes scheduled yet")}</b><p className="sub">{t("Live classes for your courses will appear here.")}</p></div></div> : <>
    {liveNow.map((c) => <div key={c.id} className="lv-now"><div className="lv-now-t"><span className="lv-badge"><i aria-hidden="true" />{t("Live now")}</span><h3>{c.title}</h3><p>{[c.teacher, c.course?.title].filter(Boolean).join(" · ")}</p></div>{c.locked ? <Link className="btn" to={to(c)}>{t("Enroll to join")}</Link> : c.joinUrl && <a className="btn lv-join" href={c.joinUrl} target="_blank" rel="noopener noreferrer"><Radio size={16} aria-hidden="true" />{t("Join class")}</a>}</div>)}
    {soon.length > 0 && <div className="lv-grid">{soon.slice(0, 6).map((c) => { const w = when(c.startsAt); return <article key={c.id} className="card lv-card">
      <div className="lv-date" aria-hidden="true"><b>{w.day}</b><span>{w.mon}</span></div>
      <div className="lv-body"><b className="lv-title">{c.title}</b><span className="sub">{[c.teacher, c.course?.title].filter(Boolean).join(" · ") || "ExamForge"}</span>
        <div className="lv-meta"><span><Clock3 size={14} aria-hidden="true" />{w.wd}, {w.time} · {c.durationMin} min</span></div></div>
      <div className="lv-foot"><span className="sub">{t("Starts in")} {until(c.startsAt, now)}</span>{action(c, false)}</div></article>; })}</div>}
    {past.length > 0 && <div className="lv-past"><b className="sub">{t("Recent classes")}</b>{past.map((c) => <a key={c.id} className="lv-rec" href={c.recordingUrl} target="_blank" rel="noopener noreferrer"><PlayCircle size={16} aria-hidden="true" /><span>{c.title}</span><small>{when(c.startsAt).day} {when(c.startsAt).mon}</small><span className="lv-rec-go">{t("Watch recording")}<ExternalLink size={13} aria-hidden="true" /></span></a>)}</div>}</>}
  </section>;
}

/** Course catalogue: every published course, with my enrolled courses first. */
export default function Courses() {
  const t = useT(); const [list, setList] = useState<any[] | null>(null); const [tab, setTab] = useState<"all" | "mine">("all"); const [err, setErr] = useState(""); const [q, setQ] = useState(""); const [exam, setExam] = useState("");
  useEffect(() => { api("/courses").then((d) => setList(Array.isArray(d) ? d : [])).catch((e) => { setErr(e.message); setList([]); }); }, []);
  const mine = useMemo(() => (list ?? []).filter((c) => c.enrollment), [list]);
  const resume = useMemo(() => mine.filter((c) => c.enrollment === "ACTIVE" && c.progress > 0 && c.progress < 100).slice(0, 3), [mine]);
  const exams = useMemo(() => [...new Set((list ?? []).map((c) => c.examName).filter(Boolean))] as string[], [list]);
  const shown = useMemo(() => { const n = q.trim().toLowerCase(); return (tab === "mine" ? mine : list ?? []).filter((c) => (!exam || c.examName === exam) && (!n || `${c.title} ${c.examName ?? ""} ${c.description ?? ""}`.toLowerCase().includes(n))); }, [tab, mine, list, q, exam]);
  return <Shell hero><div className="stack stagger" style={{ gap: 20 }}>
    <CoursesHero t={t} name={cachedProfile()?.name} q={q} setQ={setQ} tab={tab} setTab={setTab} mineCount={mine.length} exams={exams} exam={exam} setExam={setExam} actions={<><PushToggle /><Link className="btn btn-sm" to="/notes"><FileText size={15} aria-hidden="true" />{t("Notes library")}</Link><Link className="btn btn-sm" to="/offline-notes"><CloudDownload size={15} aria-hidden="true" />{t("Offline notes")}</Link></>} />
    {err && <div className="alert alert-bad" role="alert">{err}</div>}
    {tab === "all" && !q && !exam && <LiveClasses />}
    {tab === "all" && !q && !exam && resume.length > 0 && <section className="stack" style={{ gap: 12 }} aria-labelledby="cont-h"><h2 className="section-h" id="cont-h">{t("Continue learning")}</h2>
      <div className="cont-row">{resume.map((c) => <Link key={c.id} to={`/courses/${c.slug ?? c.id}`} className="card cont-card tap-card"><div className="cont-thumb"><Poster src={c.posterUrl} title={c.title} /></div><div className="cont-t"><b className="ellipsis">{c.title}</b><div className="bar" role="progressbar" aria-valuenow={c.progress} aria-valuemin={0} aria-valuemax={100} aria-label={t("Progress")}><i style={{ width: `${c.progress}%` }} /></div><span className="sub">{c.progress}% {t("complete")}</span></div></Link>)}</div></section>}
    <div className="row between"><h2 className="section-h">{tab === "mine" ? t("My courses") : t("Courses")}</h2>{list && <span className="sub">{shown.length}</span>}</div>
    {!list ? <SkeletonRows rows={3} /> : shown.length ? <div className="course-grid">{shown.map((c) => <Link key={c.id} to={`/courses/${c.slug ?? c.id}`} className="card course-card tap-card">
      <Poster src={c.posterUrl} title={c.title} />
      <div className="course-body">
        <div className="row between" style={{ gap: 8 }}>{c.examName ? <span className="pill pill-brand">{c.examName}</span> : <span />}<Badge s={c.enrollment} /></div>
        <b className="course-title">{c.title}</b>
        <RatingLine rating={c.rating ?? 0} count={c.ratingCount ?? 0} />
        {c.description && <p className="sub course-desc">{c.description}</p>}
        <div className="course-meta"><span><PlayCircle size={14} aria-hidden="true" />{c.lessonCount} {t("lessons")}</span><span><BookOpen size={14} aria-hidden="true" />{c.subjectCount} {t("subjects")}</span></div>
        {c.enrollment === "ACTIVE" ? <div className="course-prog"><div className="bar" role="progressbar" aria-valuenow={c.progress} aria-valuemin={0} aria-valuemax={100} aria-label={t("Progress")}><i style={{ width: `${c.progress}%` }} /></div><span className="sub row between"><span>{c.progress}% {t("complete")}</span><span className="course-go"><TrainFront size={14} aria-hidden="true" />{c.progress >= 100 ? t("Journey complete") : t("Continue")}</span></span></div>
          : <div className="course-price">{price(t, c.priceInr)}</div>}
      </div></Link>)}</div>
      : <Empty icon={<GraduationCap size={32} />} title={q || exam ? t("No course matches your search.") : tab === "mine" ? t("You have not enrolled in any course yet") : t("No courses yet")}>{q || exam ? "" : tab === "mine" ? t("Open All courses and pick one to start learning.") : t("New courses will appear here soon.")}</Empty>}
  </div></Shell>;
}

/** One course: poster, enroll / payment, curriculum, and the player with lecture notes. */
export function CourseDetail() {
  const t = useT(); const { id } = useParams(); const [qs, setQs] = useSearchParams(); const isAdmin = getMe()?.role === "ADMIN";
  const [c, setC] = useState<any>(null); const [err, setErr] = useState(""); const [lesson, setLesson] = useState<any>(null); const [lerr, setLerr] = useState("");
  const [saved, setSaved] = useState<Set<string>>(new Set()); const [offBusy, setOffBusy] = useState(false); const [hasOffline, setHasOffline] = useState(false);
  const [video, setVideo] = useState<SavedVideo | null>(null); const [dl, setDl] = useState<{ pct: number; mb: number } | null>(null); const abort = useRef<AbortController | null>(null);
  const [autoNext, setAutoNext] = useState(() => { try { return localStorage.getItem("ef_autonext") !== "off"; } catch { return true; } }); const [auto, setAuto] = useState<{ to: any; left: number } | null>(null);
  const apiRef = useRef<PlayerApi | null>(null); const bookmarkRef = useRef<(() => void) | null>(null); const myNotes = useRef<LessonNote[]>([]);
  const load = useCallback(() => api(`/courses/${id}`).then(setC).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { setC(null); setErr(""); void load(); }, [id]); // eslint-disable-line
  useEffect(() => { void listOffline().then((r) => setHasOffline(r.length > 0)).catch(() => {}); }, []);
  useEffect(() => { if (c) void savedIds(c.id).then(setSaved).catch(() => {}); }, [c?.id]); // eslint-disable-line
  useSeo(c ? { title: `${c.seoTitle || c.title} | ExamForge`, description: c.seoDescription || c.description?.slice(0, 160) || null } : null);
  const flat = useMemo(() => (c?.subjects ?? []).flatMap((s: any) => s.lessons.map((l: any) => ({ ...l, subject: s.name }))), [c]);
  const lid = qs.get("lesson"); const cur = flat.find((l: any) => l.id === lid);
  useEffect(() => {
    setLesson(null); setLerr(""); setVideo(null); setDl(null); if (!lid || !cur || cur.locked) return;
    let live = true; void getVideo(lid).then((v) => live && setVideo(v)).catch(() => {});
    api(`/courses/${id}/lessons/${lid}`).then((d) => live && setLesson(d)).catch(async (e) => {
      if (!live) return; const o = await getOffline(lid).catch(() => null); // no internet: show the saved notes instead of an error
      const v = await getVideo(lid).catch(() => null); if (!live) return;
      if (o || v) setLesson({ id: lid, title: o?.title ?? v!.title, youtubeId: null, notes: o?.notes ?? null, notesUrl: o?.notesUrl ?? null, done: false, offlineCopy: true, watermark: v?.watermark }); else setLerr(e.message);
    });
    return () => { live = false; };
  }, [lid, id, cur?.locked]); // eslint-disable-line
  const open = (l: any) => { if (l.locked) { toast(t("Enroll to unlock this lesson."), "info"); return; } setQs({ lesson: l.id }, { replace: false }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const idx = flat.findIndex((l: any) => l.id === lid), prev = idx > 0 ? flat[idx - 1] : null, next = idx >= 0 ? flat.slice(idx + 1).find((l: any) => !l.locked) : null;
  const mark = async (done: boolean) => { if (!lesson || lesson.offlineCopy) return; if (done && !lesson.done) { sfx("whistle"); confetti(26, { x: 0.5, y: 0.22 }); } setLesson({ ...lesson, done }); try { await api(`/courses/lessons/${lesson.id}/done`, "POST", { done }); await load(); } catch (e: any) { setLesson({ ...lesson, done: !done }); toast(e.message, "bad"); } };

  // ---- after a lecture ends: 5-second countdown, then the next lecture starts (unless a quiz is holding the train, or the student cancels)
  const startAuto = () => { if (autoNext && next && !(cur?.quiz && !cur.quiz.taken)) setAuto({ to: next, left: 5 }); };
  useEffect(() => { setAuto(null); }, [lid]);
  useEffect(() => {
    if (!auto) return; if (auto.left <= 0) { const to = auto.to; setAuto(null); open(to); return; }
    const id = setTimeout(() => setAuto((a) => (a ? { ...a, left: a.left - 1 } : a)), 1000); return () => clearTimeout(id);
  }, [auto]); // eslint-disable-line
  const toggleAuto = () => { const v = !autoNext; setAutoNext(v); if (!v) setAuto(null); try { localStorage.setItem("ef_autonext", v ? "on" : "off"); } catch { /* ignore */ } };
  const countdown = auto ? <div className="vp-next" role="alertdialog" aria-label={t("Next lecture")}>
    <div className="vp-next-n" aria-hidden="true">{auto.left}</div><small>{t("Next lecture starts in {n} seconds", { n: auto.left })}</small><b>{auto.to.title}</b>
    <div className="row" style={{ gap: 8, justifyContent: "center" }}><button type="button" className="btn btn-primary btn-sm" onClick={() => { const to = auto.to; setAuto(null); open(to); }}>{t("Play now")}</button><button type="button" className="btn btn-sm" onClick={() => setAuto(null)}>{t("Cancel")}</button></div></div> : null;

  // ---- resume: save the playing position every 15 s (and when leaving the lesson), restore it next time ----
  useEffect(() => {
    if (!lesson || lesson.offlineCopy) return; const id = lesson.id; let sent = lesson.resumeSec ?? 0;
    const push = () => { const t = apiRef.current?.time() ?? 0; if (t > 5 && Math.abs(t - sent) >= 5) { sent = t; void api(`/lessons/${id}/position`, "PUT", { sec: t }).catch(() => {}); } };
    const iv = setInterval(push, 15000); const leave = () => push(); window.addEventListener("pagehide", leave);
    return () => { clearInterval(iv); window.removeEventListener("pagehide", leave); push(); };
  }, [lesson?.id]); // eslint-disable-line
  // ---- offline notes (text only; the video always needs internet) ----
  const record = (l: any, notes: LessonNote[]) => ({ lessonId: l.id, courseId: c.id, courseTitle: c.title, subject: flat.find((x: any) => x.id === l.id)?.subject ?? "", title: l.title, notes: l.notes ?? null, notesUrl: l.notesUrl ?? null, myNotes: notes.map((n) => ({ id: n.id, atSec: n.atSec, kind: n.kind, text: n.text })) });
  const toggleSaved = async () => {
    if (!lesson || lesson.offlineCopy) return; setOffBusy(true);
    try { if (saved.has(lesson.id)) { await removeOffline(lesson.id); setSaved((s) => { const n = new Set(s); n.delete(lesson.id); return n; }); toast(t("Removed from offline notes."), "ok"); }
      else { await saveOffline(record(lesson, myNotes.current)); void import("./OfflineNotes"); setSaved((s) => new Set(s).add(lesson.id)); setHasOffline(true); toast(t("Saved. You can read these notes without internet."), "ok"); } }
    catch (e: any) { toast(e.message, "bad"); } finally { setOffBusy(false); }
  };
  const onNotesChange = (n: LessonNote[]) => { myNotes.current = n; if (lesson && saved.has(lesson.id) && !lesson.offlineCopy) void saveOffline(record(lesson, n)).catch(() => {}); };
  const saveAll = async () => {
    setOffBusy(true); let n = 0;
    try {
      const all: LessonNote[] = await api(`/courses/${id}/my-notes`).catch(() => []), by = new Map<string, LessonNote[]>(); for (const x of all as any[]) by.set(x.lessonId, [...(by.get(x.lessonId) ?? []), x]);
      for (const l of flat.filter((x: any) => x.hasNotes && !x.locked)) { const d = await api(`/courses/${id}/lessons/${l.id}`); if (d.notes || d.notesUrl) { await saveOffline({ ...record(d, by.get(l.id) ?? []), subject: l.subject }); n++; } }
      void import("./OfflineNotes"); setSaved(await savedIds(c.id)); setHasOffline(true); toast(t("Saved notes of {n} lessons for offline reading.", { n }), "ok");
    } catch (e: any) { toast(e.message, "bad"); } finally { setOffBusy(false); }
  };
  const startDownload = async () => {
    if (!lesson?.download) return; const ctl = new AbortController(); abort.current = ctl; setDl({ pct: 0, mb: 0 });
    try { await downloadVideo({ url: lesson.download.url, days: lesson.download.expiresInDays, lessonId: lesson.id, courseId: c.id, courseTitle: c.title, title: lesson.title, watermark: lesson.watermark || "ExamForge" }, (pct, mb) => setDl({ pct, mb }), ctl.signal);
      setVideo(await getVideo(lesson.id)); toast(t("Video saved. It plays offline for {n} days.", { n: lesson.download.expiresInDays }), "ok"); }
    catch (e: any) { if (e?.name !== "AbortError") toast(e.message, "bad"); } finally { setDl(null); abort.current = null; }
  };
  const deleteVideo = async () => { if (!lesson) return; await removeVideo(lesson.id); setVideo(null); toast(t("Downloaded video removed."), "ok"); };
  const share = async (how: "copy" | "wa") => {
    const page = courseUrl(c.slug ?? c.id);
    if (how === "wa") { window.open(`https://wa.me/?text=${encodeURIComponent(`${c.title}\n${shareUrl(c.slug ?? c.id)}`)}`, "_blank", "noopener"); return; }
    try { if (navigator.share) await navigator.share({ title: c.title, url: page }); else { await navigator.clipboard.writeText(page); toast(t("Link copied."), "ok"); } } catch { /* cancelled */ }
  };

  if (err && !c) return <Shell narrow><div className="stack"><Link className="sub" to="/courses"><ChevronLeft size={14} aria-hidden="true" />{t("All courses")}</Link><div className="alert alert-bad" role="alert">{err}</div>
    {hasOffline && <Link className="btn" style={{ justifySelf: "start" }} to="/offline-notes"><WifiOff size={16} aria-hidden="true" />{t("Open saved offline notes")}</Link>}</div></Shell>;
  if (!c) return <Shell narrow><SkeletonRows rows={4} /></Shell>;
  const active = c.enrollment === "ACTIVE" || isAdmin; const spot = active ? trainSpot(c.subjects) : null; const quizCount = c.subjects.reduce((n: number, x: any) => n + buildStops(x).filter((y) => y.kind === "quiz").length, 0); const isSaved = !!lesson && saved.has(lesson.id); const hasNotes = !!lesson && (lesson.notes || lesson.notesUrl);

  return <Shell><div className="stack" style={{ gap: 18 }}>
    <Link className="sub row" style={{ gap: 4 }} to="/courses"><ChevronLeft size={14} aria-hidden="true" />{t("All courses")}</Link>

    {cur && !cur.locked ? <div className="course-watch">
      <section className="stack" style={{ gap: 12, minWidth: 0 }} aria-label={cur.title}>
        {lerr ? <div className="alert alert-bad" role="alert">{lerr}</div>
          : !lesson ? <div className="player player-wait"><div className="spinner" aria-hidden="true" /></div>
          : video ? <CoursePlayer key={`v${lesson.id}`} blob={video.blob} startAt={lesson.resumeSec ?? 0} title={lesson.title} watermark={lesson.watermark || video.watermark || "ExamForge"} apiRef={apiRef} onBookmark={() => bookmarkRef.current?.()} onEnded={() => { if (!lesson.done && !lesson.offlineCopy) void mark(true); startAuto(); }}>{countdown}</CoursePlayer>
          : lesson.offlineCopy ? <div className="player player-wait"><span className="sub row" style={{ gap: 6 }}><WifiOff size={16} aria-hidden="true" />{t("You are offline. Your saved notes are below.")}</span></div>
          : lesson.youtubeId || lesson.bunnySrc ? <CoursePlayer key={lesson.id} videoId={lesson.youtubeId ?? undefined} bunnySrc={lesson.bunnySrc} startAt={lesson.resumeSec ?? 0} title={lesson.title} watermark={lesson.watermark || "ExamForge"} apiRef={apiRef} onBookmark={() => bookmarkRef.current?.()} onEnded={() => { if (!lesson.done) void mark(true); startAuto(); }}>{countdown}</CoursePlayer>
          : <div className="player player-wait"><span className="sub">{t("No video for this lesson yet.")}</span></div>}
        {lesson && !lesson.offlineCopy && lesson.resumeSec > 0 && <p className="sub row" style={{ gap: 6, margin: 0 }}><History size={14} aria-hidden="true" />{t("Resumed from {time}", { time: clock(lesson.resumeSec) })}</p>}
        <div className="row between" style={{ gap: 10, flexWrap: "wrap" }}>
          <div style={{ minWidth: 0 }}><span className="sub">{cur.subject}</span><h2 className="card-title" style={{ margin: 0 }}>{cur.title}</h2></div>
          {lesson && !lesson.offlineCopy && <button className={`btn ${lesson.done ? "" : "btn-primary"}`} onClick={() => mark(!lesson.done)}>{lesson.done ? <CircleCheck size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}{lesson.done ? t("Completed") : t("Mark as complete")}</button>}
        </div>
        {lesson && !lesson.offlineCopy && (lesson.download || video) && <div className="card card-pad row between" style={{ gap: 10, flexWrap: "wrap" }}>
          {dl ? <><div style={{ flex: 1, minWidth: 180 }}><div className="bar" role="progressbar" aria-valuenow={dl.pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${dl.pct}%` }} /></div><span className="sub">{t("Downloading…")} {dl.pct}% · {dl.mb.toFixed(0)} MB</span></div><button type="button" className="btn btn-sm" onClick={() => abort.current?.abort()}>{t("Cancel")}</button></>
            : video ? <><span className="row" style={{ gap: 8 }}><Download size={16} aria-hidden="true" /><span>{t("Saved on this device")} · {(video.size / 1048576).toFixed(0)} MB · {t("until {date}", { date: new Date(video.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) })}</span></span><button type="button" className="btn btn-sm" onClick={deleteVideo}><Trash2 size={14} aria-hidden="true" />{t("Remove downloaded video")}</button></>
            : <><span className="sub">{t("Watch without internet. Uses mobile storage.")}</span><button type="button" className="btn btn-sm btn-primary" onClick={startDownload}><Download size={15} aria-hidden="true" />{t("Download video")}</button></>}
        </div>}
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-sm" disabled={!prev || prev.locked} onClick={() => prev && open(prev)}><ChevronLeft size={15} aria-hidden="true" />{t("Previous")}</button>
          <button className="btn btn-sm" disabled={!next} onClick={() => next && open(next)}>{t("Next lesson")}<ChevronRight size={15} aria-hidden="true" /></button>
          <button type="button" className={`btn btn-sm ${autoNext ? "btn-primary" : ""}`} aria-pressed={autoNext} onClick={toggleAuto}>{autoNext ? t("Autoplay next: On") : t("Autoplay next: Off")}</button>
        </div>
        {c.enrollment === "ACTIVE" && c.progress >= 100 && <Certificate course={c} />}
        {hasNotes && <div className="card card-pad stack" style={{ gap: 10 }}>
          <div className="row between" style={{ gap: 8, flexWrap: "wrap" }}><h3 className="card-title row" style={{ gap: 8, margin: 0 }}><FileText size={18} aria-hidden="true" />{t("Lecture notes")}</h3>
            {!lesson.offlineCopy && <div className="row" style={{ gap: 6, flexWrap: "wrap" }}><button type="button" className="btn btn-sm" disabled={offBusy} onClick={toggleSaved}>{isSaved ? <CloudOff size={15} aria-hidden="true" /> : <CloudDownload size={15} aria-hidden="true" />}{isSaved ? t("Remove offline copy") : t("Save notes offline")}</button>
              {flat.filter((x: any) => x.hasNotes).length > 1 && <button type="button" className="btn btn-sm" disabled={offBusy} onClick={saveAll}>{t("Save all notes of this course")}</button>}</div>}</div>
          {lesson.notes && <Notes text={lesson.notes} />}
          {lesson.notesUrl && !lesson.offlineCopy && <NoteButton note={{ lessonId: lesson.id, courseId: c.id, courseTitle: c.title, subject: flat.find((x: any) => x.id === lesson.id)?.subject ?? "", title: lesson.title, hasText: false, hasPdf: true }} />}
        </div>}
        {lesson?.quiz && !lesson.offlineCopy && (cur.quiz && lesson.done && !cur.quiz.taken
          ? <div className="card card-pad hold-card" role="status"><span className="hold-lamp" aria-hidden="true" /><div style={{ flex: 1, minWidth: 0 }}><b>{t("Train on hold at the quiz signal")}</b><p className="sub" style={{ margin: 0 }}>{lesson.quiz.name} · {t("Take the quiz to clear the signal and move on to the next station.")}</p></div><Link className="btn btn-primary" to={`/exam/${lesson.quiz.id}`}>{t("Start quiz")}</Link></div>
          : <Link className="card card-pad row tap-card" style={{ gap: 12 }} to={`/exam/${lesson.quiz.id}`}><ClipboardCheck size={24} aria-hidden="true" /><div style={{ flex: 1, minWidth: 0 }}><b>{t("Practice test for this lesson")}</b><p className="sub" style={{ margin: 0 }}>{lesson.quiz.name}</p></div><ChevronRight size={18} aria-hidden="true" /></Link>)}
        {lesson && <LessonNotes lessonId={lesson.id} apiRef={apiRef} onChange={onNotesChange} addBookmarkRef={bookmarkRef} />}
        {lesson && !lesson.offlineCopy && <Doubts lessonId={lesson.id} apiRef={apiRef} />}
      </section>
      <CourseRoute c={c} lid={lid} open={open} t={t} active={active} />
    </div> : <>
      <div className="course-hero card">
        <Poster src={c.posterUrl} title={c.title} />
        <div className="stack" style={{ gap: 10, padding: "var(--s-5)" }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{c.examName && <span className="pill pill-brand">{c.examName}</span>}<Badge s={c.enrollment} /></div>
          <h1 className="h1" style={{ margin: 0 }}>{c.title}</h1>
          <RatingLine rating={c.rating ?? 0} count={c.ratingCount ?? 0} />
          {c.description && <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{c.description}</p>}
          <div className="course-meta"><span><PlayCircle size={14} aria-hidden="true" />{c.lessonCount} {t("lessons")}</span><span><BookOpen size={14} aria-hidden="true" />{c.subjects.length} {t("subjects")}</span>{quizCount > 0 && <span><Hand size={14} aria-hidden="true" />{quizCount} {t("quizzes")}</span>}</div>
          {active ? <>{c.enrollment === "ACTIVE" && <div><div className="bar"><i style={{ width: `${c.progress}%` }} /></div><span className="sub">{c.progress}% {t("complete")}</span></div>}
              {flat.length > 0 && (spot?.held && spot.stop.quiz ? <Link className="btn btn-primary btn-lg" style={{ justifySelf: "start" }} to={`/exam/${spot.stop.quiz.id}`}><Hand size={18} aria-hidden="true" />{t("Start quiz")}</Link>
                : <button className="btn btn-primary btn-lg" style={{ justifySelf: "start" }} onClick={() => open(flat.find((l: any) => !l.done) ?? flat[0])}><PlayCircle size={18} aria-hidden="true" />{c.progress > 0 ? t("Continue learning") : t("Start learning")}</button>)}</>
            : c.enrollment === "PENDING" ? <div className="alert alert-warn" role="status"><Hourglass size={18} aria-hidden="true" /><span>{t("Payment under review")}: {c.paymentRef}. {t("You get access as soon as it is approved.")}</span></div>
            : <EnrollBox c={c} reload={load} />}
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><button type="button" className="btn btn-sm" onClick={() => share("copy")}><Link2 size={15} aria-hidden="true" />{t("Share")}</button><button type="button" className="btn btn-sm" onClick={() => share("wa")}><Share2 size={15} aria-hidden="true" />WhatsApp</button></div>
        </div>
      </div>
      {c.enrollment === "ACTIVE" && c.progress >= 100 && <Certificate course={c} />}
      <CourseRoute c={c} lid={lid} open={open} t={t} active={active} wide />
    </>}
    <CourseReviews course={c} reload={load} />
  </div></Shell>;
}
