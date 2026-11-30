import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Save, Video, ExternalLink } from "lucide-react";
import Shell from "../components/Shell"; import AdminCourseNav from "../components/AdminCourseNav"; import { ConfirmDialog, Modal, SkeletonRows, toast } from "../components/ui"; import { api } from "../lib/api";

const blank = { title: "", teacher: "", description: "", courseId: "", startsAt: "", durationMin: 60 as number | "", joinUrl: "", recordingUrl: "", published: true };
const local = (iso?: string | null) => { if (!iso) return ""; const d = new Date(iso), p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const STATE: Record<string, [string, string]> = { LIVE: ["Live now", "pill-ok"], UPCOMING: ["Upcoming", "pill-brand"], ENDED: ["Ended", ""] };

/** Admin: schedule live classes (YouTube Live, Zoom or Meet link), attach them to a course, add the recording afterwards. */
export default function AdminLive() {
  const [list, setList] = useState<any[] | null>(null); const [courses, setCourses] = useState<any[]>([]); const [form, setForm] = useState<{ id?: string; v: typeof blank } | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [del, setDel] = useState<any>(null);
  const load = () => api("/live-classes").then((d) => setList(Array.isArray(d) ? [...d].sort((a, b) => +new Date(b.startsAt) - +new Date(a.startsAt)) : [])).catch((e) => { setErr(e.message); setList([]); });
  useEffect(() => { void load(); api("/admin/courses").then((d) => setCourses(Array.isArray(d) ? d : [])).catch(() => {}); }, []);
  const edit = (c?: any) => { setErr(""); setForm(c ? { id: c.id, v: { title: c.title, teacher: c.teacher ?? "", description: c.description ?? "", courseId: c.course?.id ?? "", startsAt: local(c.startsAt), durationMin: c.durationMin, joinUrl: c.joinUrl ?? "", recordingUrl: c.recordingUrl ?? "", published: c.published } } : { v: { ...blank } }); };
  const set = (k: string, v: any) => setForm((o) => (o ? { ...o, v: { ...o.v, [k]: v } } : o));
  const body = (v: typeof blank) => ({ ...v, courseId: v.courseId || null, startsAt: v.startsAt ? new Date(v.startsAt).toISOString() : "", durationMin: Number(v.durationMin) || 60 });
  const save = async () => { if (!form) return; setBusy(true); setErr(""); try { if (form.id) await api(`/admin/live-classes/${form.id}`, "PUT", body(form.v)); else await api("/admin/live-classes", "POST", body(form.v)); toast("Live class saved.", "ok"); setForm(null); await load(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  const v = form?.v;
  return <Shell><div className="stack" style={{ gap: 18 }}>
    <div className="row between" style={{ flexWrap: "wrap", gap: 10 }}><div><h1 style={{ fontSize: "1.7rem", fontWeight: 600 }}>Live classes</h1><p className="sub">Schedule a class and paste its YouTube Live, Zoom or Meet link. Students see it on the Courses page.</p></div><button className="btn btn-primary" onClick={() => edit()}><Plus size={16} />Schedule class</button></div>
    <AdminCourseNav />
    {err && !form && <div className="alert alert-bad" role="alert">{err}</div>}
    {!list ? <SkeletonRows rows={3} /> : list.length ? <div className="stack" style={{ gap: 8 }}>{list.map((c) => { const [label, cls] = STATE[c.state] ?? ["", ""]; return <div key={c.id} className="card card-pad row between" style={{ gap: 12, flexWrap: "wrap" }}>
      <div style={{ minWidth: 0, flex: 1 }}><div className="row" style={{ gap: 8, flexWrap: "wrap" }}><b>{c.title}</b><span className={`pill ${cls}`}>{label}</span>{!c.published && <span className="pill pill-warn">Hidden</span>}</div>
        <div className="sub" style={{ marginTop: 4 }}>{fmt(c.startsAt)} · {c.durationMin} min{c.teacher ? ` · ${c.teacher}` : ""} · {c.course ? c.course.title : "Open to all students"}</div></div>
      <div className="row" style={{ gap: 6 }}>{c.joinUrl && <a className="btn btn-sm" href={c.joinUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />Open link</a>}<button className="btn btn-sm" onClick={() => edit(c)}><Pencil size={14} />Edit</button><button className="btn btn-sm btn-danger" aria-label={`Delete ${c.title}`} onClick={() => setDel(c)}><Trash2 size={14} /></button></div></div>; })}</div>
      : <div className="card empty"><Video size={28} aria-hidden="true" /><p>No live classes yet. Schedule the first one.</p><button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => edit()}><Plus size={16} />Schedule class</button></div>}

    <Modal open={!!form} onClose={() => !busy && setForm(null)} title={form?.id ? "Edit live class" : "Schedule live class"} width={600} dismissible={!busy}>{form && v && <div className="stack" style={{ gap: 12 }}>
      {err && <div className="alert alert-bad" role="alert">{err}</div>}
      <div><label className="label" htmlFor="lc-title">Title</label><input id="lc-title" className="input" maxLength={140} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Percentage and ratio, full revision" /></div>
      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 200 }}><label className="label" htmlFor="lc-when">Starts</label><input id="lc-when" className="input" type="datetime-local" value={v.startsAt} onChange={(e) => set("startsAt", e.target.value)} /></div>
        <div style={{ width: 150 }}><label className="label" htmlFor="lc-dur">Length (minutes)</label><input id="lc-dur" className="input" type="number" min={5} max={600} value={v.durationMin} onChange={(e) => set("durationMin", e.target.value === "" ? "" : +e.target.value)} /></div></div>
      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 200 }}><label className="label" htmlFor="lc-teacher">Teacher (optional)</label><input id="lc-teacher" className="input" maxLength={80} value={v.teacher} onChange={(e) => set("teacher", e.target.value)} /></div>
        <div style={{ flex: 1, minWidth: 200 }}><label className="label" htmlFor="lc-course">For course</label><select id="lc-course" className="select" value={v.courseId} onChange={(e) => set("courseId", e.target.value)}><option value="">Open to all students</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div></div>
      <p className="sub" style={{ margin: "-4px 0 0" }}>A class on a paid course shows its join link only to students enrolled in that course.</p>
      <div><label className="label" htmlFor="lc-join">Join link</label><input id="lc-join" className="input" type="url" value={v.joinUrl} onChange={(e) => set("joinUrl", e.target.value)} placeholder="https://youtube.com/live/..." /></div>
      <div><label className="label" htmlFor="lc-rec">Recording link (add after the class)</label><input id="lc-rec" className="input" type="url" value={v.recordingUrl} onChange={(e) => set("recordingUrl", e.target.value)} placeholder="https://youtube.com/watch?v=..." /></div>
      <div><label className="label" htmlFor="lc-desc">Short note (optional)</label><textarea id="lc-desc" className="textarea" rows={2} maxLength={1000} value={v.description} onChange={(e) => set("description", e.target.value)} /></div>
      <label className="switch"><input type="checkbox" checked={v.published} onChange={(e) => set("published", e.target.checked)} /><span>Visible to students<small>Turn off to keep it as a draft.</small></span></label>
      <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn" disabled={busy} onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" disabled={busy || v.title.trim().length < 2 || !v.startsAt || !/^https?:\/\//i.test(v.joinUrl)} onClick={save}><Save size={15} />Save class</button></div></div>}</Modal>
    <ConfirmDialog open={!!del} danger title={`Delete ${del?.title}?`} confirmLabel="Delete" onCancel={() => setDel(null)} onConfirm={async () => { const c = del; setDel(null); try { await api(`/admin/live-classes/${c.id}`, "DELETE"); await load(); } catch (e: any) { toast(e.message, "bad"); } }}>Students will no longer see this class.</ConfirmDialog>
  </div></Shell>;
}
