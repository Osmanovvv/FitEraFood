import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const MEALS = ["ЗАВТРАК", "ВТОРОЙ ЗАВТРАК", "ПЕРЕКУС", "ОБЕД", "ПОЛДНИК", "УЖИН"] as const;

const dishSchema = z.object({
  rationId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1, "Укажите название").max(200),
  description: z.string().max(2000).default(""),
  photo: z.string().max(500).default(""),
  meal: z.enum(MEALS),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  protein: z.coerce.number().int().min(0).max(100000),
  fat: z.coerce.number().int().min(0).max(100000),
  carbs: z.coerce.number().int().min(0).max(100000),
  kcal: z.coerce.number().int().min(0).max(100000),
  weight: z.coerce.number().int().min(0).max(100000),
  ingredients: z.string().max(2000).default(""),
  // sortOrder намеренно необязателен и НЕ приходит из формы: на создании считаем
  // max+1 в пределах рациона+дня, на обновлении не трогаем (иначе затрём порядок).
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.coerce.boolean().default(true),
});

export type DishInput = z.input<typeof dishSchema>;

export const listDishes = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session-guard");
  await requireAdmin();
  const { asc, eq } = await import("drizzle-orm");
  const { db } = await import("../db/client");
  const { dishes, rations } = await import("../db/schema");

  const rationRows = await db
    .select({ id: rations.id, code: rations.code, title: rations.title })
    .from(rations)
    .orderBy(asc(rations.sortOrder));

  const dishRows = await db
    .select({
      id: dishes.id,
      rationId: dishes.rationId,
      name: dishes.name,
      description: dishes.description,
      photo: dishes.photo,
      meal: dishes.meal,
      dayOfWeek: dishes.dayOfWeek,
      protein: dishes.protein,
      fat: dishes.fat,
      carbs: dishes.carbs,
      kcal: dishes.kcal,
      weight: dishes.weight,
      ingredients: dishes.ingredients,
      sortOrder: dishes.sortOrder,
      isActive: dishes.isActive,
      rationCode: rations.code,
      rationTitle: rations.title,
    })
    .from(dishes)
    .innerJoin(rations, eq(dishes.rationId, rations.id))
    .orderBy(asc(rations.sortOrder), asc(dishes.dayOfWeek), asc(dishes.sortOrder));

  return { rations: rationRows, dishes: dishRows };
});

export const createDish = createServerFn({ method: "POST" })
  .inputValidator((data: DishInput) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const parsed = dishSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
    }
    const { and, eq, sql } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");
    try {
      const [{ next }] = await db
        .select({ next: sql<number>`coalesce(max(${dishes.sortOrder}), -1) + 1` })
        .from(dishes)
        .where(and(eq(dishes.rationId, parsed.data.rationId), eq(dishes.dayOfWeek, parsed.data.dayOfWeek)));
      const [row] = await db
        .insert(dishes)
        .values({ ...parsed.data, sortOrder: next })
        .returning({ id: dishes.id });
      return { ok: true as const, id: row.id };
    } catch {
      return { ok: false as const, error: "Не удалось создать блюдо (проверьте рацион)" };
    }
  });

export const updateDish = createServerFn({ method: "POST" })
  .inputValidator((data: DishInput & { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number((data as { id?: unknown })?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const parsed = dishSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
    }
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");
    try {
      // sortOrder не приходит из формы — не затираем сохранённый порядок.
      const rest = { ...parsed.data };
      delete (rest as { sortOrder?: number }).sortOrder;
      await db
        .update(dishes)
        .set({ ...rest, updatedAt: new Date() })
        .where(eq(dishes.id, id));
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: "Не удалось сохранить блюдо (проверьте рацион)" };
    }
  });

export const deleteDish = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number(data?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");
    await db.delete(dishes).where(eq(dishes.id, id));
    return { ok: true as const };
  });
