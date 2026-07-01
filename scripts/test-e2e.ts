// Этап 10 — интеграционный тест жизненного цикла данных (тот же слой БД, что и админка)
// + реальная проверка Telegram-уведомления. Все тестовые записи удаляются.
import { eq, sql } from "drizzle-orm";

import { db } from "../src/db/client";
import { deliveryIntervals, dishes, faq, orders, rations, settings } from "../src/db/schema";

let pass = 0;
let fail = 0;
function ok(name: string, cond: boolean, detail = "") {
  if (cond) {
    pass++;
    console.log("  PASS  " + name);
  } else {
    fail++;
    console.log("  FAIL  " + name + (detail ? "  [" + detail + "]" : ""));
  }
}

async function main() {
  const rs = await db.select().from(rations).orderBy(rations.sortOrder);
  console.log("\n[2.2] Рационы");
  ok("5 активных линеек рационов", rs.filter((r) => r.isActive).length === 5, "got " + rs.length);
  const rid = rs[0].id;

  console.log("\n[2.1] Блюда — CRUD + все поля + БЖУ + вес + день недели + приём");
  const [d] = await db
    .insert(dishes)
    .values({
      rationId: rid, name: "__TEST блюдо", description: "тест-описание", photo: "/uploads/test.jpg",
      meal: "ОБЕД", dayOfWeek: 2, protein: 30, fat: 12, carbs: 40, kcal: 410, weight: 350,
      ingredients: "курица, рис, овощи", sortOrder: 99, isActive: true,
    })
    .returning();
  ok("Добавление блюда (createDish)", !!d?.id);
  const [d2] = await db.select().from(dishes).where(eq(dishes.id, d.id));
  ok(
    "Все поля сохранены (вес=350, ккал=410, Б30/Ж12/У40, день=2, приём=ОБЕД, фото, состав)",
    d2.weight === 350 && d2.kcal === 410 && d2.protein === 30 && d2.fat === 12 && d2.carbs === 40 &&
      d2.dayOfWeek === 2 && d2.meal === "ОБЕД" && d2.photo === "/uploads/test.jpg" && d2.ingredients.length > 0,
  );
  await db.update(dishes).set({ kcal: 500, weight: 400, protein: 35, dayOfWeek: 5 }).where(eq(dishes.id, d.id));
  const [d3] = await db.select().from(dishes).where(eq(dishes.id, d.id));
  ok("Редактирование (БЖУ/ккал/вес + перепривязка дня недели)", d3.kcal === 500 && d3.weight === 400 && d3.protein === 35 && d3.dayOfWeek === 5);
  await db.delete(dishes).where(eq(dishes.id, d.id));
  ok("Удаление блюда", (await db.select().from(dishes).where(eq(dishes.id, d.id))).length === 0);

  console.log("\n[2.3] Заказы — создание + статусы Новый -> В обработке -> Доставлен");
  const [o] = await db
    .insert(orders)
    .values({ name: "__TEST Иван", phone: "+7 (900) 000-00-00", rationId: rid, rationCode: rs[0].code, period: "Неделя", status: "new", source: "test" })
    .returning();
  ok("Создание заявки (статус new)", !!o?.id && o.status === "new");
  await db.update(orders).set({ status: "processing" }).where(eq(orders.id, o.id));
  ok("Смена статуса -> В обработке", (await db.select().from(orders).where(eq(orders.id, o.id)))[0].status === "processing");
  await db.update(orders).set({ status: "delivered" }).where(eq(orders.id, o.id));
  ok("Смена статуса -> Доставлен", (await db.select().from(orders).where(eq(orders.id, o.id)))[0].status === "delivered");
  await db.delete(orders).where(eq(orders.id, o.id));
  ok("Удаление заявки", (await db.select().from(orders).where(eq(orders.id, o.id))).length === 0);

  console.log("\n[2.4] Настройки + интервалы доставки");
  const [s] = await db.select().from(settings).where(eq(settings.id, 1));
  const origPhone = s.phone;
  await db.update(settings).set({ phone: "__TESTPHONE" }).where(eq(settings.id, 1));
  ok("Изменение контакта (settings)", (await db.select().from(settings).where(eq(settings.id, 1)))[0].phone === "__TESTPHONE");
  await db.update(settings).set({ phone: origPhone }).where(eq(settings.id, 1));
  ok("Восстановление контакта", (await db.select().from(settings).where(eq(settings.id, 1)))[0].phone === origPhone);
  const [iv] = await db.insert(deliveryIntervals).values({ label: "__TEST 10:00-12:00", sortOrder: 88 }).returning();
  ok("Интервал: добавление", !!iv?.id);
  await db.update(deliveryIntervals).set({ label: "__TEST 11:00-13:00" }).where(eq(deliveryIntervals.id, iv.id));
  ok("Интервал: редактирование", (await db.select().from(deliveryIntervals).where(eq(deliveryIntervals.id, iv.id)))[0].label === "__TEST 11:00-13:00");
  await db.delete(deliveryIntervals).where(eq(deliveryIntervals.id, iv.id));
  ok("Интервал: удаление", (await db.select().from(deliveryIntervals).where(eq(deliveryIntervals.id, iv.id))).length === 0);

  console.log("\n[Сайт] Контент из БД");
  const dishCount = Number((await db.select({ c: sql<number>`count(*)` }).from(dishes).where(eq(dishes.isActive, true)))[0].c);
  const faqCount = Number((await db.select({ c: sql<number>`count(*)` }).from(faq).where(eq(faq.isActive, true)))[0].c);
  ok("Активные блюда в меню > 0", dishCount > 0, "count=" + dishCount);
  ok("FAQ из БД > 0", faqCount > 0, "count=" + faqCount);
  ok("Интервал доставки для сайта присутствует", (await db.select().from(deliveryIntervals).where(eq(deliveryIntervals.isActive, true))).length > 0);

  console.log("\n[Telegram] Уведомление о заявке (реальная отправка)");
  const token = s.botToken || process.env.BOT_TOKEN || "";
  const chatId = s.botChatId || process.env.BOT_CHAT_ID || "";
  if (!token || !chatId) {
    ok("Токен и chat_id заданы", false, "пусто — отправка пропущена");
  } else {
    const r = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: "🧪 FITERA — тест Этапа 10: проверка канала уведомлений о заявках. Канал работает ✅" }),
    });
    const j = (await r.json()) as { ok?: boolean; description?: string };
    ok("Telegram sendMessage -> ok", j.ok === true, j.description ?? "");
  }

  console.log("\n=== ИТОГ: " + pass + " PASS, " + fail + " FAIL ===");
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
