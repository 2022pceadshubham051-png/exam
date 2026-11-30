import { Router } from "express"; import { z } from "zod";
import { prisma } from "../lib/db"; import { requireAuth, requireAdmin, type AuthedReq } from "../middleware/auth"; import { wrap, fail } from "./util";

/** Live classes. Students: list what is on now, what is coming and what just ended (with the recording). Admin: schedule, edit, delete.
 *  The join link of a class that belongs to a paid course is only sent to students enrolled in that course. */
export const liveClasses = Router(); liveClasses.use(requireAuth);

const httpUrl = z.string().trim().max(500).refine((v) => /^https?:\/\//i.test(v), "Must be a link starting with http:// or https://");
const body = z.object({
  title: z.string().trim().min(2).max(140), description: z.string().trim().max(1000).nullish().or(z.literal("")), teacher: z.string().trim().max(80).nullish().or(z.literal("")),
  courseId: z.string().trim().max(40).nullish().or(z.literal("")), startsAt: z.string().datetime(), durationMin: z.coerce.number().int().min(5).max(600).default(60),
  joinUrl: httpUrl, recordingUrl: httpUrl.nullish().or(z.literal("")), published: z.boolean().default(true),
});
const clean = (v?: string | null) => (v && v.trim() ? v.trim() : null);
const data = (b: z.infer<typeof body>) => ({ title: b.title, description: clean(b.description), teacher: clean(b.teacher), courseId: clean(b.courseId), startsAt: new Date(b.startsAt), durationMin: b.durationMin, joinUrl: b.joinUrl, recordingUrl: clean(b.recordingUrl), published: b.published });
const stateOf = (c: { startsAt: Date; durationMin: number }, now = new Date()) => c.startsAt > now ? "UPCOMING" : new Date(c.startsAt.getTime() + c.durationMin * 60_000) > now ? "LIVE" : "ENDED";
const isAdmin = (req: AuthedReq) => req.user?.role === "ADMIN";

liveClasses.get("/live-classes", wrap(async (req, res) => {
  const now = new Date(), admin = isAdmin(req);
  const rows = await prisma.liveClass.findMany({
    where: admin ? {} : { published: true, startsAt: { gte: new Date(now.getTime() - 14 * 864e5) } },
    include: { course: { select: { id: true, title: true, slug: true, priceInr: true, published: true } } }, orderBy: { startsAt: "asc" }, take: 200,
  });
  const enrolled = new Set<string>(admin ? [] : (await prisma.enrollment.findMany({ where: { userId: req.user!.id, status: "ACTIVE" }, select: { courseId: true } })).map((e: any) => e.courseId));
  res.json(rows.map((c: any) => {
    const locked = !admin && !!c.course && c.course.priceInr > 0 && !enrolled.has(c.course.id), state = stateOf(c, now);
    return { id: c.id, title: c.title, description: c.description, teacher: c.teacher, startsAt: c.startsAt, durationMin: c.durationMin, state, published: c.published,
      course: c.course ? { id: c.course.id, title: c.course.title, slug: c.course.slug } : null, locked,
      joinUrl: locked || state === "ENDED" ? null : c.joinUrl, recordingUrl: locked ? null : c.recordingUrl };
  }));
}));

liveClasses.use("/admin/live-classes", requireAdmin);
liveClasses.post("/admin/live-classes", wrap(async (req, res) => { res.json(await prisma.liveClass.create({ data: data(body.parse(req.body)) })); }));
liveClasses.put("/admin/live-classes/:id", wrap(async (req, res) => {
  if (!(await prisma.liveClass.findUnique({ where: { id: req.params.id }, select: { id: true } }))) throw fail(404, "Live class not found.");
  res.json(await prisma.liveClass.update({ where: { id: req.params.id }, data: data(body.parse(req.body)) }));
}));
liveClasses.delete("/admin/live-classes/:id", wrap(async (req, res) => { await prisma.liveClass.deleteMany({ where: { id: req.params.id } }); res.json({ ok: true }); }));
