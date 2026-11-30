import { useEffect, useRef } from "react";

/** Scrollcraft: small scroll-driven effects, all compositor-friendly (transform and opacity only) and off for reduced motion.
 *  - page progress hairline (sets --sc-p on the bar)
 *  - `sc-scrolled` on <html> once the page leaves the top, so the top bar can show its hairline
 *  - an optional element whose own scroll position drives a CSS variable (used by the landing steps line)
 *  Entrance reveals are not here: they use the existing [data-reveal] system in components/ui.tsx. */

const reduced = () => typeof document !== "undefined" && (document.documentElement.classList.contains("reduce-motion") || document.documentElement.classList.contains("lite") || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Thin progress bar at the top of the viewport. Mount once per shell. */
export function ScrollProgress() {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = document.documentElement; let raf = 0;
    const tick = () => {
      raf = 0; const max = root.scrollHeight - window.innerHeight, y = window.scrollY;
      root.classList.toggle("sc-scrolled", y > 8);
      if (!reduced() && bar.current) bar.current.style.setProperty("--sc-p", String(max > 0 ? Math.min(1, Math.max(0, y / max)) : 0));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick(); window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); root.classList.remove("sc-scrolled"); };
  }, []);
  return <div className="sc-progress" aria-hidden="true"><i ref={bar as any} /></div>;
}

/** Writes --sc-how (0..1) on the element as it scrolls through the viewport: 0 when its top enters the lower third, 1 when its middle reaches the upper third. */
export function useScrollFill<T extends HTMLElement>(name = "--sc-how") {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; if (!el || reduced()) return; let raf = 0;
    const tick = () => {
      raf = 0; const r = el.getBoundingClientRect(), vh = window.innerHeight;
      const start = vh * 0.85, end = vh * 0.35 - r.height * 0.4, p = (start - r.top) / Math.max(1, start - end);
      el.style.setProperty(name, String(Math.min(1, Math.max(0, p))));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick(); window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); };
  }, [name]);
  return ref;
}

/** Auto reveal for signed-in pages: cards and rows that start below the fold get `data-reveal`, so the existing reveal system
 *  (components/ui.tsx initReveal) fades them up as they scroll in. Content already on screen is never hidden, horizontal
 *  carousels and nested blocks are skipped, and the exam screen is left alone so nothing moves while a test is running. */
const AUTO = ".card, .course-card, .test-row, .rt-row, .hx-card, .eg-hero, .page > section, .page > h2";
let autoStarted = false;
export function initAutoReveal() {
  if (autoStarted || typeof document === "undefined" || typeof IntersectionObserver === "undefined") return; autoStarted = true;
  const tag = () => {
    if (reduced() || /^\/(exam|login|verify|forgot|reset)/.test(location.pathname)) return;
    const vh = window.innerHeight;
    document.querySelectorAll<HTMLElement>(`main ${AUTO.split(",").map((s) => s.trim()).join(", main ")}`).forEach((el) => {
      if (el.hasAttribute("data-reveal") || el.dataset.scSeen || el.closest("[data-reveal]")) return;
      el.dataset.scSeen = "1";
      if (el.getBoundingClientRect().top < vh * 0.95) return;
      const p = el.parentElement; if (p && /(auto|scroll)/.test(getComputedStyle(p).overflowX)) return;
      el.setAttribute("data-reveal", "rise");
    });
  };
  let raf = 0; const run = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tag(); }); };
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true }); run();
}
