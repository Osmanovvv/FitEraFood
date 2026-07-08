import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const optUrl = z
  .string()
  .max(200)
  .default("")
  .refine((v) => v === "" || /^https?:\/\/.+/.test(v), "Ссылка должна начинаться с http:// или https://");

const settingsSchema = z.object({
  phone: z.string().max(64).default(""),
  email: z
    .string()
    .max(200)
    .default("")
    .refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Некорректный email"),
  telegram: z.string().max(200).default(""),
  whatsapp: optUrl,
  maxUrl: optUrl,
  instagram: optUrl,
  companyName: z.string().max(200).default(""),
  address: z.string().max(300).default(""),
  siteUrl: optUrl,
  botToken: z.string().max(200).default(""),
  botChatId: z.string().max(64).default(""),
  // Приветствие бота на /start. optional: старый клиентский бандл, не знающий поля,
  // не должен затирать его при сохранении настроек.
  botWelcome: z.string().max(1000).optional(),
});
export type SettingsInput = z.input<typeof settingsSchema>;

export const getAdminSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session-guard");
  await requireAdmin();
  const { asc, eq } = await import("drizzle-orm");
  const { db } = await import("../db/client");
  const { settings, deliveryIntervals } = await import("../db/schema");
  const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  const intervals = await db
    .select()
    .from(deliveryIntervals)
    .orderBy(asc(deliveryIntervals.sortOrder));
  return { settings: s ?? null, intervals };
});

export const updateSettings = createServerFn({ method: "POST" })
  .inputValidator((data: SettingsInput) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const parsed = settingsSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { settings } = await import("../db/schema");
    const patch = { ...parsed.data, updatedAt: new Date() };
    if (patch.botWelcome === undefined) delete (patch as { botWelcome?: string }).botWelcome;
    await db.update(settings).set(patch).where(eq(settings.id, 1));
    return { ok: true as const };
  });

export const createInterval = createServerFn({ method: "POST" })
  .inputValidator((data: { label: string }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const label = (data?.label ?? "").trim();
    if (!label) return { ok: false as const, error: "Укажите интервал" };
    const { sql } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { deliveryIntervals } = await import("../db/schema");
    const [{ next }] = await db
      .select({ next: sql<number>`coalesce(max(${deliveryIntervals.sortOrder}), -1) + 1` })
      .from(deliveryIntervals);
    await db.insert(deliveryIntervals).values({ label, sortOrder: next });
    return { ok: true as const };
  });

export const updateInterval = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number; label: string; isActive: boolean }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number(data?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const label = (data?.label ?? "").trim();
    if (!label) return { ok: false as const, error: "Укажите интервал" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { deliveryIntervals } = await import("../db/schema");
    await db.update(deliveryIntervals).set({ label, isActive: !!data.isActive }).where(eq(deliveryIntervals.id, id));
    return { ok: true as const };
  });

export const deleteInterval = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number(data?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { deliveryIntervals } = await import("../db/schema");
    await db.delete(deliveryIntervals).where(eq(deliveryIntervals.id, id));
    return { ok: true as const };
  });
