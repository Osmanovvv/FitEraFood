import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const ORDER_STATUSES = ["new", "processing", "delivered"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "Новый",
  processing: "В обработке",
  delivered: "Доставлен",
};

const orderInput = z.object({
  name: z.string().trim().max(200).default(""),
  phone: z.string().trim().min(1, "Укажите телефон").max(32),
  rationCode: z.string().trim().max(32).default(""),
  period: z.string().trim().max(32).default(""),
  payment: z.string().trim().max(64).default(""),
  comment: z.string().trim().max(1000).default(""),
  source: z.string().trim().max(32).default("site"),
});

export type OrderInput = z.input<typeof orderInput>;

// ПУБЛИЧНАЯ функция (вызывается посетителями сайта). Пишет заявку в БД и
// (best-effort) шлёт уведомление в Telegram. Токен/chat_id берёт из settings,
// с фолбэком на env. Сбой Telegram НЕ роняет заявку.
export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((data: OrderInput) => data)
  .handler(async ({ data }) => {
    const parsed = orderInput.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте данные" };
    }
    const phoneDigits = parsed.data.phone.replace(/\D/g, "");
    if (phoneDigits.length < 10) return { ok: false as const, error: "Укажите корректный телефон" };

    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { orders, rations, settings } = await import("../db/schema");

    let rationId: number | null = null;
    let rationLabel = parsed.data.rationCode;
    if (parsed.data.rationCode) {
      const [r] = await db
        .select({ id: rations.id, title: rations.title })
        .from(rations)
        .where(eq(rations.code, parsed.data.rationCode))
        .limit(1);
      if (r) {
        rationId = r.id;
        rationLabel = `${parsed.data.rationCode} · ${r.title}`;
      }
    }

    const [row] = await db
      .insert(orders)
      .values({
        name: parsed.data.name,
        phone: parsed.data.phone,
        rationId,
        rationCode: parsed.data.rationCode,
        period: parsed.data.period,
        payment: parsed.data.payment,
        comment: parsed.data.comment,
        source: parsed.data.source,
      })
      .returning({ id: orders.id });

    // Telegram-уведомление менеджеру. Best-effort: заявка уже сохранена, сбой её не роняет.
    // Раньше отправка была «тихой» (без таймаута/повтора/лога) → редкий сетевой блип
    // терял уведомление незаметно. Теперь: таймаут (не виснет), до 2 попыток, лог итога.
    try {
      const [s] = await db
        .select({ botToken: settings.botToken, botChatId: settings.botChatId })
        .from(settings)
        .where(eq(settings.id, 1))
        .limit(1);
      const token = (s?.botToken || process.env.TELEGRAM_BOT_TOKEN || "").trim();
      const chatId = (s?.botChatId || process.env.TELEGRAM_ADMIN_CHAT || "").trim();
      if (!token || !chatId) {
        console.error(`[order-notify] пропущено: нет ${!token ? "токена" : "chat_id"} (заказ #${row.id})`);
      } else {
        const text = [
          "🍽 Новый заказ FITERA",
          parsed.data.name ? `Имя: ${parsed.data.name}` : null,
          `Телефон: ${parsed.data.phone}`,
          // Строку показываем ВСЕГДА: раньше при пустом рационе её просто не было,
          // и менеджер не понимал, что рацион не указан.
          `Рацион: ${rationLabel || "не выбран"}`,
          parsed.data.period ? `Период: ${parsed.data.period}` : null,
          parsed.data.payment ? `Оплата: ${parsed.data.payment}` : null,
          `Источник: ${parsed.data.source}`,
          `№ заявки: ${row.id}`,
        ]
          .filter(Boolean)
          .join("\n");
        const url = `https://api.telegram.org/bot${token}/sendMessage`;
        const body = JSON.stringify({ chat_id: chatId, text });
        let delivered = false;
        for (let attempt = 1; attempt <= 3 && !delivered; attempt++) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 8000);
          try {
            const res = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body,
              signal: ctrl.signal,
            });
            const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
            if (data?.ok) {
              delivered = true;
              console.log(`[order-notify] отправлено (заказ #${row.id}, попытка ${attempt})`);
            } else {
              console.error(
                `[order-notify] Telegram отклонил (заказ #${row.id}, попытка ${attempt}): ${res.status} ${data?.description ?? ""}`,
              );
            }
          } catch (e) {
            console.error(
              `[order-notify] сбой отправки (заказ #${row.id}, попытка ${attempt}):`,
              e instanceof Error ? e.message : e,
            );
          } finally {
            clearTimeout(timer);
          }
          if (!delivered && attempt < 3) await new Promise((r) => setTimeout(r, 500 * attempt));
        }
      }
    } catch (e) {
      console.error(`[order-notify] неожиданная ошибка (заказ #${row.id}):`, e);
    }

    return { ok: true as const, id: row.id };
  });

export const listOrders = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session-guard");
  await requireAdmin();
  const { desc } = await import("drizzle-orm");
  const { db } = await import("../db/client");
  const { orders, rations } = await import("../db/schema");

  const rationRows = await db.select({ id: rations.id, code: rations.code, title: rations.title }).from(rations);
  const orderRows = await db
    .select({
      id: orders.id,
      createdAt: orders.createdAt,
      name: orders.name,
      phone: orders.phone,
      rationCode: orders.rationCode,
      period: orders.period,
      payment: orders.payment,
      status: orders.status,
      comment: orders.comment,
      source: orders.source,
    })
    .from(orders)
    .orderBy(desc(orders.createdAt));

  return { orders: orderRows, rations: rationRows };
});

export const updateOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number; status: OrderStatus }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number(data?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    if (!ORDER_STATUSES.includes(data?.status)) return { ok: false as const, error: "Некорректный статус" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { orders } = await import("../db/schema");
    await db.update(orders).set({ status: data.status }).where(eq(orders.id, id));
    return { ok: true as const };
  });

export const deleteOrder = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const id = Number(data?.id);
    if (!Number.isInteger(id) || id <= 0) return { ok: false as const, error: "Некорректный id" };
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { orders } = await import("../db/schema");
    await db.delete(orders).where(eq(orders.id, id));
    return { ok: true as const };
  });
