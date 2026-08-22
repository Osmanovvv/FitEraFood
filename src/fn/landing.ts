import { createServerFn } from "@tanstack/react-start";

// Server functions держим в src/fn/ (НЕ в src/server/ — Lovable-пресет
// запрещает импорт **/server/** в клиент). Серверные зависимости (pg, схема)
// грузятся динамически внутри handler-а, поэтому в клиентский бандл не попадают.
// Секреты бота наружу не отдаём.
export type LandingData = {
  rations: {
    id: number;
    code: string;
    title: string;
    description: string;
    kcalMin: number;
    kcalMax: number;
    pricePerDay: number;
    dishesPerDay: number;
    accent: string;
    tint: string;
    pastel: string;
    icon: string;
    previewImage: string;
    features: string[];
    popular: boolean;
    sortOrder: number;
  }[];
  dishes: {
    rationId: number;
    name: string;
    description: string;
    meal: "ЗАВТРАК" | "ВТОРОЙ ЗАВТРАК" | "ПЕРЕКУС" | "ОБЕД" | "ПОЛДНИК" | "УЖИН";
    dayOfWeek: number;
    protein: number;
    fat: number;
    carbs: number;
    kcal: number;
    weight: number;
    ingredients: string;
    photo: string;
    sortOrder: number;
  }[];
  faq: { question: string; answer: string }[];
  deliveryIntervals: { label: string }[];
  settings: {
    phone: string;
    email: string;
    telegram: string;
    whatsapp: string;
    maxUrl: string;
    instagram: string;
    companyName: string;
    address: string;
    siteUrl: string;
    heroBgDesktop: string;
    heroBgMobile: string;
    discountWeek: number;
    discountMonth: number;
  } | null;
};

export const getLandingData = createServerFn({ method: "GET" }).handler(
  async (): Promise<LandingData> => {
    const { asc, eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { rations, dishes, faq, settings, deliveryIntervals } = await import("../db/schema");

    const [rationRows, dishRows, faqRows, settingsRows, intervalRows] = await Promise.all([
      db
        .select({
          id: rations.id,
          code: rations.code,
          title: rations.title,
          description: rations.description,
          kcalMin: rations.kcalMin,
          kcalMax: rations.kcalMax,
          pricePerDay: rations.pricePerDay,
          dishesPerDay: rations.dishesPerDay,
          accent: rations.accent,
          tint: rations.tint,
          pastel: rations.pastel,
          icon: rations.icon,
          previewImage: rations.previewImage,
          features: rations.features,
          popular: rations.popular,
          sortOrder: rations.sortOrder,
        })
        .from(rations)
        .where(eq(rations.isActive, true))
        .orderBy(asc(rations.sortOrder)),
      db
        .select({
          rationId: dishes.rationId,
          name: dishes.name,
          description: dishes.description,
          meal: dishes.meal,
          dayOfWeek: dishes.dayOfWeek,
          protein: dishes.protein,
          fat: dishes.fat,
          carbs: dishes.carbs,
          kcal: dishes.kcal,
          weight: dishes.weight,
          ingredients: dishes.ingredients,
          photo: dishes.photo,
          sortOrder: dishes.sortOrder,
        })
        .from(dishes)
        .where(eq(dishes.isActive, true))
        // Порядок внутри дня: по приёму пищи (ЗАВТРАК → … → УЖИН, порядок задан
        // в enum meal_type), затем ручной sortOrder. Раньше сортировали только по
        // sortOrder — блюда шли в порядке добавления (ужин мог оказаться до полдника).
        .orderBy(asc(dishes.dayOfWeek), asc(dishes.meal), asc(dishes.sortOrder)),
      db
        .select({ question: faq.question, answer: faq.answer })
        .from(faq)
        .where(eq(faq.isActive, true))
        .orderBy(asc(faq.sortOrder)),
      db
        .select({
          phone: settings.phone,
          email: settings.email,
          telegram: settings.telegram,
          whatsapp: settings.whatsapp,
          maxUrl: settings.maxUrl,
          instagram: settings.instagram,
          companyName: settings.companyName,
          address: settings.address,
          siteUrl: settings.siteUrl,
          heroBgDesktop: settings.heroBgDesktop,
          heroBgMobile: settings.heroBgMobile,
          discountWeek: settings.discountWeek,
          discountMonth: settings.discountMonth,
        })
        .from(settings)
        .limit(1),
      db
        .select({ label: deliveryIntervals.label })
        .from(deliveryIntervals)
        .where(eq(deliveryIntervals.isActive, true))
        .orderBy(asc(deliveryIntervals.sortOrder)),
    ]);

    return {
      rations: rationRows,
      dishes: dishRows,
      faq: faqRows,
      deliveryIntervals: intervalRows,
      settings: settingsRows[0] ?? null,
    };
  },
);
