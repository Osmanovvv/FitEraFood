import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Подписчики бота и рассылки (аналог «Рассылки» из N2O Admin).
// Вся серверная логика — внутри handler-ов (динамические импорты, см. session-guard).

const broadcastSchema = z.object({
  title: z.string().trim().max(200).default(""),
  message: z.string().trim().min(1, "Введите текст сообщения").max(4000),
  recipients: z.enum(["all", "selected"]).default("all"),
  chatIds: z.array(z.number().int()).max(10000).default([]),
});

export type BroadcastInput = z.input<typeof broadcastSchema>;

export const listTgSubscribers = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session-guard");
  await requireAdmin();
  const { desc } = await import("drizzle-orm");
  const { db } = await import("../db/client");
  const { tgSubscribers } = await import("../db/schema");
  const rows = await db.select().from(tgSubscribers).orderBy(desc(tgSubscribers.createdAt));
  return { subscribers: rows };
});

export const setTgBanned = createServerFn({ method: "POST" })
  .inputValidator((data: { chatId: number; banned: boolean }) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const chatId = Number(data?.chatId);
    if (!Number.isInteger(chatId)) return { ok: false as const, error: "Некорректный id" };
    const { eq, sql } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { tgSubscribers } = await import("../db/schema");
    await db
      .update(tgSubscribers)
      .set({ isBanned: Boolean(data.banned), updatedAt: sql`now()` })
      .where(eq(tgSubscribers.chatId, chatId));
    return { ok: true as const };
  });

export const listTgBroadcasts = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session-guard");
  await requireAdmin();
  const { desc } = await import("drizzle-orm");
  const { db } = await import("../db/client");
  const { tgBroadcasts } = await import("../db/schema");
  const rows = await db.select().from(tgBroadcasts).orderBy(desc(tgBroadcasts.id)).limit(50);
  return { broadcasts: rows };
});

export const sendTgBroadcast = createServerFn({ method: "POST" })
  .inputValidator((data: BroadcastInput) => data)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./session-guard");
    await requireAdmin();
    const parsed = broadcastSchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" };
    }
    const { and, eq, inArray, sql } = await import("drizzle-orm");
    const { db } = await import("../db/client");
    const { settings, tgSubscribers, tgBroadcasts } = await import("../db/schema");

    const [s] = await db
      .select({ botToken: settings.botToken })
      .from(settings)
      .where(eq(settings.id, 1))
      .limit(1);
    const token = (s?.botToken ?? "").trim();
    if (!token) return { ok: false as const, error: "Не задан токен бота (Настройки)" };

    // Получатели: активные, не забаненные; для selected — ещё и из списка.
    const baseCond = and(eq(tgSubscribers.isActive, true), eq(tgSubscribers.isBanned, false));
    const cond =
      parsed.data.recipients === "selected"
        ? and(baseCond, inArray(tgSubscribers.chatId, parsed.data.chatIds.length ? parsed.data.chatIds : [-1]))
        : baseCond;
    const targets = await db.select({ chatId: tgSubscribers.chatId }).from(tgSubscribers).where(cond);
    if (!targets.length) return { ok: false as const, error: "Нет получателей (никто не подписан?)" };

    const [row] = await db
      .insert(tgBroadcasts)
      .values({
        title: parsed.data.title,
        message: parsed.data.message,
        recipients: parsed.data.recipients,
        totalCount: targets.length,
        status: "sending",
      })
      .returning({ id: tgBroadcasts.id });

    // Лимит Telegram ~30 сообщений/сек — шлём с паузой 50мс (≈20/с, с запасом).
    // Масштаб (десятки-сотни подписчиков) позволяет отправлять синхронно в запросе.
    let sent = 0;
    let failed = 0;
    for (const t of targets) {
      try {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: t.chatId, text: parsed.data.message }),
        });
        const body = (await res.json().catch(() => null)) as { ok?: boolean; error_code?: number } | null;
        if (body?.ok) {
          sent += 1;
        } else {
          failed += 1;
          // 403 — пользователь заблокировал бота: больше не слать.
          if (body?.error_code === 403) {
            await db
              .update(tgSubscribers)
              .set({ isActive: false, updatedAt: sql`now()` })
              .where(eq(tgSubscribers.chatId, t.chatId));
          }
        }
      } catch {
        failed += 1;
      }
      await new Promise((r) => setTimeout(r, 50));
    }

    await db
      .update(tgBroadcasts)
      .set({ sentCount: sent, failedCount: failed, status: "sent", sentAt: new Date() })
      .where(eq(tgBroadcasts.id, row.id));

    return { ok: true as const, sent, failed, total: targets.length };
  });
