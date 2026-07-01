import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Иконки, которые умеет рисовать лендинг (см. ICONS в index.tsx). Держим списком,
// чтобы админка предлагала только поддерживаемые.
export const RATION_ICONS = [
  "Leaf",
  "Sparkles",
  "Flame",
  "Heart",
  "Crown",
  "Apple",
  "Salad",
  "Fish",
  "Beef",
  "Egg",
  "Carrot",
  "Dumbbell",
  "Wheat",
  "Star",
  "Zap",
] as const;

const rationSchema = z.object({
  code: z.string().trim().min(1, "Укажите код").max(32),
  title: z.string().trim().min(1, "Укажите название").max(100),
  description: z.string().max(500).default(""),
  kcalMin: z.coerce.number().int().min(0).max(100000),
  kcalMax: z.coerce.number().int().min(0).max(100000),
  pricePerDay: z.coerce.number().int().min(0).max(1000000),
  dishesPerDay: z.coerce.number().int().min(1).max(20),
  accent: z.string().max(32).default("#D4AF37"),
  tint: z.string().max(32).default(""),
  pastel: z.string().max(32).default(""),
  icon: z.string().max(32).default("Leaf"),
  previewImage: z.string().max(500).default(""),
  features: z.array(z.string().max(200)).max(20).default([]),
  popular: z.coerce.boolean().default(false),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.coerce.boolean().default(true),
});

export type RationInput = z.input<typeof rationSchema>;

export const listRations = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session-guard");
  await requireAdmin();
  const { asc, eq, sql } = await import("drizzle-orm");
  const { db } = await import("../db/client");
  const { rations, dishes, settings } = await import("../db/schema");

  const rows = await db.select().from(rations).orderBy(asc(rations.sortOrder));
  const counts = await db
    .select({ rationId: dishes.rationId, n: sql<number>`count(*)::int` })
    .from(dishes)
    .groupBy(dishes.rationId);
  const countByRation = new Map(counts.map((c) => [c.rationId, c.n]));

  const [s] = await db
    .select({ heroBgDesktop: settings.heroBgDesktop, heroBgMobile: settings.heroBgMobile })
    .from(settings)
    .where(eq(settings.id, 1))
    .limit(1);

  return {
    rations: rows.map((r) => ({ ...r, dishCount: countByRation.get(r.id) ?? 0 })),
    hero: { heroBgDesktop: s?.heroBgDesktop ?? "", heroBgMobile: s?.heroBgMobile ?? "" },
  };
});

export const createRation = createServerFn({ method: "POST" })
  .inputValidator((data: RationInput) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const parsed = rationSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
    }
    const { db } = await import("../db/client");
    const { rations } = await import("../db/schema");
    try {
      const [row] = await db.insert(rations).values(parsed.data).returning({ id: rations.id });
      return { ok: true as const, id: row.id };
    } catch {
      return { ok: false as const, error: "Код рациона уже существует" };
    }
  });

export const updateRation = createServerFn({ method: "POST" })
  .inputValidator((data: RationInput & { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number((data as { id?: unknown })?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const parsed = rationSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
    }
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { rations } = await import("../db/schema");
    try {
      await db
        .update(rations)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(rations.id, id));
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: "Код рациона уже существует" };
    }
  });

export const deleteRation = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number(data?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { rations } = await import("../db/schema");
    // Внимание: каскад удалит и блюда этого рациона (FK onDelete: cascade).
    await db.delete(rations).where(eq(rations.id, id));
    return { ok: true as const };
  });

export const saveHeroBg = createServerFn({ method: "POST" })
  .inputValidator((data: { heroBgDesktop?: string; heroBgMobile?: string }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { settings } = await import("../db/schema");

    const patch: { heroBgDesktop?: string; heroBgMobile?: string; updatedAt: Date } = {
      updatedAt: new Date(),
    };
    if (typeof data?.heroBgDesktop === "string") patch.heroBgDesktop = data.heroBgDesktop;
    if (typeof data?.heroBgMobile === "string") patch.heroBgMobile = data.heroBgMobile;

    await db.update(settings).set(patch).where(eq(settings.id, 1));
    return { ok: true as const };
  });
