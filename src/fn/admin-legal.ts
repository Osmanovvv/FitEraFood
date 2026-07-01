import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const legalSchema = z.object({
  title: z.string().trim().min(1, "Укажите заголовок").max(200),
  content: z.string().max(60000).default(""),
  metaDescription: z.string().max(500).default(""),
});
export type LegalInput = z.input<typeof legalSchema>;

export const listLegal = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session-guard");
  await requireAdmin();
  const { asc } = await import("drizzle-orm");
  const { db } = await import("../db/client");
  const { legalPages } = await import("../db/schema");
  return await db.select().from(legalPages).orderBy(asc(legalPages.id));
});

export const updateLegal = createServerFn({ method: "POST" })
  .inputValidator((data: LegalInput & { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number((data as { id?: unknown })?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const parsed = legalSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { legalPages } = await import("../db/schema");
    await db
      .update(legalPages)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(legalPages.id, id));
    return { ok: true as const };
  });

// ПУБЛИЧНАЯ: для loader публичных юр-маршрутов.
export const getLegalPage = createServerFn({ method: "GET" })
  .inputValidator((data: { slug: string }) => data)
  .handler(async ({ data }): Promise<{ title: string; content: string; metaDescription: string } | null> => {
    const slug = (data?.slug ?? "").trim();
    if (!slug) return null;
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { legalPages } = await import("../db/schema");
    const [row] = await db
      .select({ title: legalPages.title, content: legalPages.content, metaDescription: legalPages.metaDescription })
      .from(legalPages)
      .where(eq(legalPages.slug, slug))
      .limit(1);
    return row ?? null;
  });
