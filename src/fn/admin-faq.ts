import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const faqSchema = z.object({
  question: z.string().trim().min(1, "Укажите вопрос").max(500),
  answer: z.string().trim().min(1, "Укажите ответ").max(2000),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.coerce.boolean().default(true),
});
export type FaqInput = z.input<typeof faqSchema>;

export const listFaqAdmin = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session-guard");
  await requireAdmin();
  const { asc } = await import("drizzle-orm");
  const { db } = await import("../db/client");
  const { faq } = await import("../db/schema");
  return await db.select().from(faq).orderBy(asc(faq.sortOrder));
});

export const createFaq = createServerFn({ method: "POST" })
  .inputValidator((data: FaqInput) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const parsed = faqSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
    const { sql } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { faq } = await import("../db/schema");
    const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${faq.sortOrder}), -1) + 1` }).from(faq);
    await db.insert(faq).values({ ...parsed.data, sortOrder: next });
    return { ok: true as const };
  });

export const updateFaq = createServerFn({ method: "POST" })
  .inputValidator((data: FaqInput & { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number((data as { id?: unknown })?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const parsed = faqSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { faq } = await import("../db/schema");
    // sortOrder задаётся при создании (max+1) и не приходит из формы — на
    // обновлении не затираем сохранённый порядок нулём.
    const rest = { ...parsed.data };
    delete (rest as { sortOrder?: number }).sortOrder;
    await db.update(faq).set(rest).where(eq(faq.id, id));
    return { ok: true as const };
  });

export const deleteFaq = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number(data?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { faq } = await import("../db/schema");
    await db.delete(faq).where(eq(faq.id, id));
    return { ok: true as const };
  });
