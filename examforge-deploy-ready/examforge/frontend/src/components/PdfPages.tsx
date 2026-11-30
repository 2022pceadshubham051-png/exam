import { useEffect, useMemo, useRef, useState } from "react"; import { Minus, Plus } from "lucide-react";
import { getMe } from "../lib/auth";

/** Draws a PDF onto canvases inside the page (pdf.js, loaded only when a PDF is opened). There is no download or print button and no file URL to save;
 *  pages render as they scroll into view and carry a faint watermark with the student's name. */
let libP: Promise<any> | null = null;
const loadLib = () => (libP ??= Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]).then(([lib, w]) => { lib.GlobalWorkerOptions.workerSrc = (w as any).default; return lib; }));

function Page({ doc, no, zoom }: { doc: any; no: number; zoom: number }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null); const [ratio, setRatio] = useState(1 / 1.414); const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return; let dead = false, task: any = null;
    const io = new IntersectionObserver(async (e) => {
      if (!e[0].isIntersecting || dead || ready) return; io.disconnect();
      try {
        const page = await doc.getPage(no), v0 = page.getViewport({ scale: 1 }); if (dead) return; setRatio(v0.width / v0.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2), vp = page.getViewport({ scale: (el.clientWidth / v0.width) * dpr }), c = canvas.current; if (!c) return;
        c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); task = page.render({ canvasContext: c.getContext("2d")!, viewport: vp }); await task.promise; if (!dead) setReady(true);
      } catch { /* cancelled while scrolling away */ }
    }, { rootMargin: "700px 0px" });
    io.observe(el); return () => { dead = true; io.disconnect(); try { task?.cancel(); } catch { /* ignore */ } };
  }, [doc, no, zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className={`pv-page ${ready ? "on" : ""}`} style={{ aspectRatio: String(ratio) }}><canvas ref={canvas} aria-label={`Page ${no}`} /></div>;
}

export default function PdfPages({ data }: { data: ArrayBuffer }) {
  const [doc, setDoc] = useState<any>(null); const [err, setErr] = useState(""); const [zoom, setZoom] = useState(1);
  useEffect(() => {
    let dead = false, d: any = null; setDoc(null); setErr("");
    loadLib().then((lib) => lib.getDocument({ data: new Uint8Array(data.slice(0)) }).promise).then((x: any) => { d = x; if (dead) x.destroy(); else setDoc(x); }).catch(() => !dead && setErr("This PDF could not be opened."));
    return () => { dead = true; try { d?.destroy(); } catch { /* ignore */ } };
  }, [data]);
  const wm = useMemo(() => { const me: any = getMe(), name = String(me?.name ?? me?.email ?? "ExamForge").slice(0, 28).replace(/[<>&"']/g, ""); const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='360' height='260'><text x='20' y='150' transform='rotate(-24 180 130)' font-family='sans-serif' font-size='18' fill='%23000' fill-opacity='.07'>${name} · ExamForge</text></svg>`; return `url("data:image/svg+xml;utf8,${svg.replace(/#/g, "%23")}")`; }, []);
  if (err) return <div className="alert alert-bad" role="alert">{err}</div>;
  if (!doc) return <div className="pv-wait"><div className="spinner" aria-label="Loading" /></div>;
  return <div className="pv" onContextMenu={(e) => e.preventDefault()}>
    <div className="pv-bar"><span className="sub">{doc.numPages} pages</span><div className="row" style={{ gap: 6 }}><button type="button" className="btn btn-sm icon-btn" aria-label="Zoom out" disabled={zoom <= 0.75} onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}><Minus size={15} /></button><span className="sub pv-zoom">{Math.round(zoom * 100)}%</span><button type="button" className="btn btn-sm icon-btn" aria-label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom((z) => Math.min(2, +(z + 0.25).toFixed(2)))}><Plus size={15} /></button></div></div>
    <div className="pv-scroll"><div className="pv-pages" style={{ width: `${zoom * 100}%` }}>{Array.from({ length: doc.numPages }, (_, i) => <Page key={`${i}-${zoom}`} doc={doc} no={i + 1} zoom={zoom} />)}<div className="pv-wm" style={{ backgroundImage: wm }} aria-hidden="true" /></div></div></div>;
}
