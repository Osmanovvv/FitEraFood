// Сид БД: переносит текущий контент сайта в Postgres. Идемпотентно:
// рационы — upsert по code (id сохраняются, связь orders.rationId не рвётся),
// остальной контент пересоздаётся; заказы и админы сохраняются.
// Запуск: bun run db:seed
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";

import { db, pool } from "../src/db/client";
import {
  rations,
  dishes,
  settings,
  deliveryIntervals,
  faq as faqTable,
  legalPages,
  adminUsers,
} from "../src/db/schema";
import { RATIONS } from "../src/data/lines";
import { WEEK_MENU } from "../src/data/menu";
import { FAQ } from "../src/data/faq";
import { CONTACTS } from "../src/config/contacts";
import { LEGAL_PAGES } from "../src/data/legal";

async function main() {
  // 1) Чистим пересоздаваемый контент. Рационы НЕ удаляем (upsert по code ниже) —
  //    иначе delete рвёт orders.rationId (FK onDelete: set null). Заказы/админы не трогаем.
  await db.delete(dishes);
  await db.delete(faqTable);
  await db.delete(deliveryIntervals);
  await db.delete(legalPages);
  await db.delete(settings);

  // 2) Рационы.
  const insertedRations = await db
    .insert(rations)
    .values(
      RATIONS.map((r) => ({
        code: r.code,
        title: r.title,
        description: r.description,
        kcalMin: r.kcalMin,
        kcalMax: r.kcalMax,
        pricePerDay: r.pricePerDay,
        dishesPerDay: r.dishesPerDay,
        accent: r.accent,
        tint: r.tint,
        pastel: r.pastel,
        icon: r.icon,
        previewImage: r.previewImage,
        features: r.features,
        popular: r.popular,
        sortOrder: r.sortOrder,
      })),
    )
    .onConflictDoUpdate({
      target: rations.code,
      set: {
        title: sql`excluded.title`,
        description: sql`excluded.description`,
        kcalMin: sql`excluded.kcal_min`,
        kcalMax: sql`excluded.kcal_max`,
        pricePerDay: sql`excluded.price_per_day`,
        dishesPerDay: sql`excluded.dishes_per_day`,
        accent: sql`excluded.accent`,
        tint: sql`excluded.tint`,
        pastel: sql`excluded.pastel`,
        icon: sql`excluded.icon`,
        previewImage: sql`excluded.preview_image`,
        features: sql`excluded.features`,
        popular: sql`excluded.popular`,
        sortOrder: sql`excluded.sort_order`,
        updatedAt: sql`now()`,
      },
    })
    .returning({ id: rations.id, code: rations.code });

  const rationIdByCode = new Map(insertedRations.map((r) => [r.code, r.id]));

  // 3) Блюда (меню недели: 7 дней × N блюд на рацион).
  const dishRows: (typeof dishes.$inferInsert)[] = [];
  for (const r of RATIONS) {
    const rationId = rationIdByCode.get(r.code)!;
    const week = WEEK_MENU[r.code];
    week.forEach((dayDishes, dayIndex) => {
      dayDishes.forEach((d, dishIndex) => {
        dishRows.push({
          rationId,
          name: d.name,
          meal: d.meal,
          dayOfWeek: dayIndex,
          protein: d.p,
          fat: d.f,
          carbs: d.c,
          kcal: d.kcal,
          ingredients: d.ingredients,
          sortOrder: dishIndex,
        });
      });
    });
  }
  await db.insert(dishes).values(dishRows);

  // 4) Настройки (singleton).
  await db.insert(settings).values({
    id: 1,
    phone: CONTACTS.phone,
    email: CONTACTS.email,
    telegram: CONTACTS.telegram,
    whatsapp: CONTACTS.whatsapp,
    maxUrl: CONTACTS.maxUrl,
    instagram: CONTACTS.instagram,
    companyName: CONTACTS.companyName,
    address: CONTACTS.address,
    siteUrl: CONTACTS.siteUrl,
    heroBgDesktop: "/uploads/hero/hero-desktop.jpg",
    heroBgMobile: "/uploads/hero/hero-mobile.jpg",
    botToken: "",
    botChatId: "",
  });

  // 5) Интервалы доставки.
  await db.insert(deliveryIntervals).values([{ label: "17:00–21:00", sortOrder: 0 }]);

  // 6) FAQ.
  await db.insert(faqTable).values(FAQ.map((f, i) => ({ question: f.q, answer: f.a, sortOrder: i })));

  // 7) Юр-страницы (контент из src/data/legal.ts, далее редактируется в админке).
  await db.insert(legalPages).values(
    LEGAL_PAGES.map((p) => ({
      slug: p.slug,
      title: p.title,
      content: p.content,
      metaDescription: p.metaDescription,
    })),
  );

  // 8) Администратор (upsert по логину).
  const login = process.env.ADMIN_LOGIN || "admin";
  const password = process.env.ADMIN_PASSWORD || "admin12345";
  const passwordHash = bcrypt.hashSync(password, 10);
  await db
    .insert(adminUsers)
    .values({ login, passwordHash })
    .onConflictDoUpdate({ target: adminUsers.login, set: { passwordHash } });

  console.log("SEED OK:");
  console.log("  рационов:", insertedRations.length);
  console.log("  блюд:", dishRows.length);
  console.log("  faq:", FAQ.length);
  console.log("  интервалов доставки: 1");
  console.log("  юр-страниц: 4");
  console.log("  админ:", login);
}

main()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("SEED FAILED:", err);
    await pool.end();
    process.exit(1);
  });
