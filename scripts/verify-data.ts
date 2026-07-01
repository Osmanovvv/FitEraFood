// Строгая сверка содержимого БД с исходными данными сайта. Запуск:
//   bun run scripts/verify-data.ts
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

import { db, pool } from "../src/db/client";
import {
  rations as rationsTbl,
  dishes as dishesTbl,
  faq as faqTbl,
  settings as settingsTbl,
  deliveryIntervals,
  legalPages,
  adminUsers,
} from "../src/db/schema";
import { RATIONS } from "../src/data/lines";
import { WEEK_MENU } from "../src/data/menu";
import { FAQ } from "../src/data/faq";
import { CONTACTS } from "../src/config/contacts";

const problems: string[] = [];
let checks = 0;
function check(cond: boolean, msg: string) {
  checks++;
  if (!cond) problems.push(msg);
}

async function main() {
  // ── Рационы ──
  const rRows = await db.select().from(rationsTbl);
  check(rRows.length === RATIONS.length, `рационов в БД ${rRows.length}, ожидалось ${RATIONS.length}`);
  const rByCode = new Map(rRows.map((r) => [r.code, r]));
  for (const src of RATIONS) {
    const r = rByCode.get(src.code);
    if (!r) {
      problems.push(`нет рациона ${src.code}`);
      continue;
    }
    check(r.title === src.title, `${src.code}.title: "${r.title}" != "${src.title}"`);
    check(r.description === src.description, `${src.code}.description`);
    check(r.kcalMin === src.kcalMin && r.kcalMax === src.kcalMax, `${src.code}.kcal`);
    check(r.pricePerDay === src.pricePerDay, `${src.code}.price ${r.pricePerDay}!=${src.pricePerDay}`);
    check(r.dishesPerDay === src.dishesPerDay, `${src.code}.dishesPerDay`);
    check(r.accent === src.accent && r.tint === src.tint && r.pastel === src.pastel, `${src.code}.colors`);
    check(r.icon === src.icon, `${src.code}.icon`);
    check(r.previewImage === src.previewImage, `${src.code}.previewImage`);
    check(r.popular === src.popular, `${src.code}.popular`);
    check(JSON.stringify(r.features) === JSON.stringify(src.features), `${src.code}.features`);
  }

  // ── Блюда (точная сверка по рацион/день/позиция) ──
  let totalDishes = 0;
  for (const src of RATIONS) {
    const r = rByCode.get(src.code);
    if (!r) continue;
    const dbDishes = await db
      .select()
      .from(dishesTbl)
      .where(eq(dishesTbl.rationId, r.id));
    const week = WEEK_MENU[src.code];
    const expectedCount = week.reduce((n, day) => n + day.length, 0);
    check(dbDishes.length === expectedCount, `${src.code}: блюд ${dbDishes.length}, ожидалось ${expectedCount}`);
    totalDishes += expectedCount;
    for (let day = 0; day < 7; day++) {
      const expectedDay = week[day];
      const dbDay = dbDishes.filter((d) => d.dayOfWeek === day).sort((a, b) => a.sortOrder - b.sortOrder);
      check(dbDay.length === expectedDay.length, `${src.code} день ${day}: ${dbDay.length}!=${expectedDay.length}`);
      for (let i = 0; i < expectedDay.length; i++) {
        const e = expectedDay[i];
        const d = dbDay[i];
        if (!d) {
          problems.push(`${src.code} д${day} #${i}: нет блюда`);
          continue;
        }
        const ok =
          d.name === e.name &&
          d.meal === e.meal &&
          d.kcal === e.kcal &&
          d.protein === e.p &&
          d.fat === e.f &&
          d.carbs === e.c &&
          d.ingredients === e.ingredients;
        check(ok, `${src.code} д${day} #${i} "${e.name}": расхождение (kcal ${d.kcal}/${e.kcal})`);
      }
    }
  }
  check(totalDishes === 182, `всего блюд должно быть 182, посчитано ${totalDishes}`);

  // ── FAQ ──
  const fRows = await db.select().from(faqTbl).orderBy(faqTbl.sortOrder);
  check(fRows.length === FAQ.length, `faq ${fRows.length}!=${FAQ.length}`);
  FAQ.forEach((f, i) => {
    check(fRows[i]?.question === f.q && fRows[i]?.answer === f.a, `faq[${i}] расхождение`);
  });

  // ── Настройки ──
  const sRows = await db.select().from(settingsTbl);
  check(sRows.length === 1, `settings строк ${sRows.length}`);
  const s = sRows[0];
  if (s) {
    check(s.phone === CONTACTS.phone, "settings.phone");
    check(s.telegram === CONTACTS.telegram, "settings.telegram");
    check(s.whatsapp === CONTACTS.whatsapp, "settings.whatsapp");
    check(s.siteUrl === CONTACTS.siteUrl, "settings.siteUrl");
    check(s.botToken === "" && s.botChatId === "", "settings: токен бота должен быть пустым (секрет не в БД-сиде)");
  }

  // ── Интервалы / юр-страницы ──
  const di = await db.select().from(deliveryIntervals);
  check(di.length === 1, `delivery_intervals ${di.length}`);
  const lp = await db.select().from(legalPages);
  check(lp.length === 4, `legal_pages ${lp.length}`);
  check(
    ["privacy", "offer", "consent", "terms"].every((slug) => lp.some((p) => p.slug === slug)),
    "legal_pages: не все slug на месте",
  );

  // ── Админ + проверка хеша пароля ──
  const admins = await db.select().from(adminUsers);
  check(admins.length === 1, `admin_users ${admins.length}`);
  const admin = admins[0];
  const expectedLogin = process.env.ADMIN_LOGIN || "admin";
  const expectedPassword = process.env.ADMIN_PASSWORD || "admin12345";
  if (admin) {
    check(admin.login === expectedLogin, `admin.login "${admin.login}"!="${expectedLogin}"`);
    check(admin.passwordHash !== expectedPassword, "admin: пароль НЕ должен храниться в открытом виде");
    check(admin.passwordHash.startsWith("$2"), "admin: хеш не похож на bcrypt");
    check(bcrypt.compareSync(expectedPassword, admin.passwordHash), "admin: bcrypt.compare пароля не сходится");
  }

  console.log(`\nПроверок выполнено: ${checks}`);
  if (problems.length === 0) {
    console.log("РЕЗУЛЬТАТ: ✅ ВСЁ СОВПАДАЕТ — данные БД идентичны оригиналу, пароль хешируется корректно.");
  } else {
    console.log(`РЕЗУЛЬТАТ: ❌ найдено расхождений: ${problems.length}`);
    problems.slice(0, 50).forEach((p) => console.log("  - " + p));
  }
}

main()
  .then(async () => {
    await pool.end();
    process.exit(problems.length ? 1 : 0);
  })
  .catch(async (err) => {
    console.error("VERIFY FAILED:", err);
    await pool.end();
    process.exit(1);
  });
