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

// При создании можно сразу положить блюдо в несколько рационов — создаются
// независимые КОПИИ (в разных рационах у одного блюда могут отличаться вес,
// приём пищи и КБЖУ, поэтому общая запись на все рационы не подходит).
const createDishSchema = dishSchema.extend({
  rationIds: z.array(z.coerce.number().int().positive()).max(50).optional(),
});
export type CreateDishInput = z.input<typeof createDishSchema>;

// При сохранении можно разом обновить «то же блюдо» в других рационах.
// Синхронизируем ТОЛЬКО описание самого блюда (название, описание, состав, фото)
// и по желанию КБЖУ/вес. Приём пищи, день недели, статус и порядок НЕ трогаем —
// это расстановка блюда внутри конкретного рациона, у каждого своя.
const updateDishSchema = dishSchema.extend({
  applyToAll: z.coerce.boolean().optional(),
  applyNutrition: z.coerce.boolean().optional(),
});
export type UpdateDishInput = z.input<typeof updateDishSchema> & { id: number };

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
      createdAt: dishes.createdAt,
      updatedAt: dishes.updatedAt,
      rationCode: rations.code,
      rationTitle: rations.title,
    })
    .from(dishes)
    .innerJoin(rations, eq(dishes.rationId, rations.id))
    .orderBy(asc(rations.sortOrder), asc(dishes.dayOfWeek), asc(dishes.meal), asc(dishes.sortOrder));

  return { rations: rationRows, dishes: dishRows };
});

export const createDish = createServerFn({ method: "POST" })
  .inputValidator((data: CreateDishInput) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const parsed = createDishSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
    }
    const { and, eq, sql } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");

    const { rationIds, ...dish } = parsed.data;
    // Целевые рационы: явный список (галочки в форме) либо один из поля «Рацион».
    const targets = [...new Set(rationIds?.length ? rationIds : [dish.rationId])];

    try {
      let created = 0;
      let firstId: number | undefined;
      for (const rationId of targets) {
        const [{ next }] = await db
          .select({ next: sql<number>`coalesce(max(${dishes.sortOrder}), -1) + 1` })
          .from(dishes)
          .where(and(eq(dishes.rationId, rationId), eq(dishes.dayOfWeek, dish.dayOfWeek)));
        const [row] = await db
          .insert(dishes)
          .values({ ...dish, rationId, sortOrder: next })
          .returning({ id: dishes.id });
        firstId ??= row.id;
        created += 1;
      }
      return { ok: true as const, id: firstId, created };
    } catch {
      return { ok: false as const, error: "Не удалось создать блюдо (проверьте рацион)" };
    }
  });

// Копирование существующего блюда в другие рационы. Только ДОБАВЛЯЕТ копии,
// ничего не удаляет. Дубли (то же название+день+приём) пропускаются, поэтому
// повторный клик безопасен и не плодит мусор.
export const copyDishToRations = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number; rationIds: number[] }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number(data?.id);
    const rationIds = [...new Set((data?.rationIds ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id блюда" };
    if (!rationIds.length) return { ok: false as const, error: "Выберите хотя бы один рацион" };

    const { and, eq, sql } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");

    const [src] = await db.select().from(dishes).where(eq(dishes.id, id)).limit(1);
    if (!src) return { ok: false as const, error: "Блюдо не найдено" };

    let created = 0;
    let skipped = 0;
    try {
      for (const rationId of rationIds) {
        if (rationId === src.rationId) { skipped += 1; continue; }
        const [dup] = await db
          .select({ id: dishes.id })
          .from(dishes)
          .where(
            and(
              eq(dishes.rationId, rationId),
              eq(dishes.name, src.name),
              eq(dishes.dayOfWeek, src.dayOfWeek),
              eq(dishes.meal, src.meal),
            ),
          )
          .limit(1);
        if (dup) { skipped += 1; continue; }
        const [{ next }] = await db
          .select({ next: sql<number>`coalesce(max(${dishes.sortOrder}), -1) + 1` })
          .from(dishes)
          .where(and(eq(dishes.rationId, rationId), eq(dishes.dayOfWeek, src.dayOfWeek)));
        await db.insert(dishes).values({
          rationId,
          name: src.name,
          description: src.description,
          photo: src.photo,
          meal: src.meal,
          dayOfWeek: src.dayOfWeek,
          protein: src.protein,
          fat: src.fat,
          carbs: src.carbs,
          kcal: src.kcal,
          weight: src.weight,
          ingredients: src.ingredients,
          isActive: src.isActive,
          sortOrder: next,
        });
        created += 1;
      }
      return { ok: true as const, created, skipped };
    } catch {
      return { ok: false as const, error: "Не удалось скопировать блюдо" };
    }
  });

// Копирование ВСЕГО меню одного рациона в другой. Только добавление;
// существующие блюда целевого рациона не трогаются, дубли пропускаются.
export const copyRationMenu = createServerFn({ method: "POST" })
  .inputValidator((data: { fromRationId: number; toRationId: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const from = Number(data?.fromRationId);
    const to = Number(data?.toRationId);
    if (!Number.isInteger(from) || from <= 0 || !Number.isInteger(to) || to <= 0) {
      return { ok: false as const, error: "Выберите рационы" };
    }
    if (from === to) return { ok: false as const, error: "Рационы должны быть разными" };

    const { and, eq, sql } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");

    const source = await db
      .select()
      .from(dishes)
      .where(eq(dishes.rationId, from))
      .orderBy(dishes.dayOfWeek, dishes.sortOrder);
    if (!source.length) return { ok: false as const, error: "В исходном рационе нет блюд" };

    const existing = await db
      .select({ name: dishes.name, dayOfWeek: dishes.dayOfWeek, meal: dishes.meal })
      .from(dishes)
      .where(eq(dishes.rationId, to));
    const key = (n: string, d: number, m: string) => `${n}|${d}|${m}`;
    const have = new Set(existing.map((e) => key(e.name, e.dayOfWeek, e.meal)));

    // Следующий sortOrder для каждого дня целевого рациона — считаем один раз.
    const nextByDay = new Map<number, number>();
    for (const day of new Set(source.map((s) => s.dayOfWeek))) {
      const [{ next }] = await db
        .select({ next: sql<number>`coalesce(max(${dishes.sortOrder}), -1) + 1` })
        .from(dishes)
        .where(and(eq(dishes.rationId, to), eq(dishes.dayOfWeek, day)));
      nextByDay.set(day, Number(next) || 0);
    }

    let created = 0;
    let skipped = 0;
    try {
      for (const s of source) {
        if (have.has(key(s.name, s.dayOfWeek, s.meal))) { skipped += 1; continue; }
        const order = nextByDay.get(s.dayOfWeek) ?? 0;
        await db.insert(dishes).values({
          rationId: to,
          name: s.name,
          description: s.description,
          photo: s.photo,
          meal: s.meal,
          dayOfWeek: s.dayOfWeek,
          protein: s.protein,
          fat: s.fat,
          carbs: s.carbs,
          kcal: s.kcal,
          weight: s.weight,
          ingredients: s.ingredients,
          isActive: s.isActive,
          sortOrder: order,
        });
        nextByDay.set(s.dayOfWeek, order + 1);
        have.add(key(s.name, s.dayOfWeek, s.meal));
        created += 1;
      }
      return { ok: true as const, created, skipped };
    } catch {
      return { ok: false as const, error: "Не удалось скопировать меню" };
    }
  });

export const updateDish = createServerFn({ method: "POST" })
  .inputValidator((data: UpdateDishInput) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number((data as { id?: unknown })?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const parsed = updateDishSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
    }
    const { and, eq, ne } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");
    try {
      const { applyToAll, applyNutrition, ...rest } = parsed.data;
      // sortOrder не приходит из формы — не затираем сохранённый порядок.
      delete (rest as { sortOrder?: number }).sortOrder;

      // Прежнее название читаем ДО обновления: по нему находим «то же блюдо»
      // в других рационах, даже если сейчас блюдо переименовали.
      const [current] = await db.select().from(dishes).where(eq(dishes.id, id)).limit(1);
      if (!current) return { ok: false as const, error: "Блюдо не найдено" };

      await db
        .update(dishes)
        .set({ ...rest, updatedAt: new Date() })
        .where(eq(dishes.id, id));

      let synced = 0;
      if (applyToAll) {
        const patch: Record<string, unknown> = {
          name: rest.name,
          description: rest.description,
          ingredients: rest.ingredients,
          photo: rest.photo,
          updatedAt: new Date(),
        };
        if (applyNutrition) {
          patch.kcal = rest.kcal;
          patch.protein = rest.protein;
          patch.fat = rest.fat;
          patch.carbs = rest.carbs;
          patch.weight = rest.weight;
        }
        const touched = await db
          .update(dishes)
          .set(patch)
          .where(and(eq(dishes.name, current.name), ne(dishes.id, id)))
          .returning({ id: dishes.id });
        synced = touched.length;
      }
      return { ok: true as const, synced };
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

// Массовое скрытие/показ блюд. Меняет ТОЛЬКО поле is_active — остальные данные
// (КБЖУ, фото, состав) не переписываются. Скрытое блюдо остаётся в базе и
// возвращается тем же действием, поэтому операция обратима.
export const setDishesActive = createServerFn({ method: "POST" })
  .inputValidator((data: { ids: number[]; isActive: boolean }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const ids = [...new Set((data?.ids ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    if (!ids.length) return { ok: false as const, error: "Ничего не выбрано" };
    const isActive = Boolean(data?.isActive);

    const { inArray } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");
    try {
      await db
        .update(dishes)
        .set({ isActive, updatedAt: new Date() })
        .where(inArray(dishes.id, ids));
      return { ok: true as const, count: ids.length, isActive };
    } catch {
      return { ok: false as const, error: "Не удалось изменить видимость блюд" };
    }
  });

// Массовое удаление блюд. НЕОБРАТИМО, поэтому в интерфейсе — с подтверждением
// и точным числом. На блюда в схеме никто не ссылается (заказы хранят рацион
// отдельно), поэтому удаление не задевает заявки и остальные данные.
export const deleteDishes = createServerFn({ method: "POST" })
  .inputValidator((data: { ids: number[] }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const ids = [...new Set((data?.ids ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    if (!ids.length) return { ok: false as const, error: "Ничего не выбрано" };

    const { inArray } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { dishes } = await import("../db/schema");
    try {
      await db.delete(dishes).where(inArray(dishes.id, ids));
      return { ok: true as const, count: ids.length };
    } catch {
      return { ok: false as const, error: "Не удалось удалить блюда" };
    }
  });
