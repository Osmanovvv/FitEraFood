// СЕРВЕРНЫЙ модуль: обработчик вебхука Telegram (POST /api/tg-webhook).
// Подключается в src/server.ts ДО роутера приложения. Грузить только динамическим import().
//
// Что делает:
//  • message в личке → upsert подписчика (tg_subscribers) + ответ-приветствие на /start;
//  • my_chat_member: kicked/left → is_active=false, member → true (учёт отписок).
// Безопасность: Telegram шлёт заголовок X-Telegram-Bot-Api-Secret-Token, сверяем
// с settings.bot_webhook_secret (задаётся при подключении вебхука).
import { eq, sql } from "drizzle-orm";

import { db } from "../db/client";
import { settings, tgSubscribers } from "../db/schema";

const DEFAULT_WELCOME =
  "Добро пожаловать в FITERA! 🍽\nЖмите кнопку «Меню и заказ» внизу — там всё меню, цены и оформление заказа.";

type TgUser = { id: number; first_name?: string; last_name?: string; username?: string; is_bot?: boolean };

type TgUpdate = {
  message?: { chat?: { id: number; type?: string }; from?: TgUser; text?: string };
  my_chat_member?: {
    chat?: { id: number; type?: string };
    from?: TgUser;
    new_chat_member?: { status?: string; user?: TgUser };
  };
};

async function upsertSubscriber(u: TgUser, active = true) {
  await db
    .insert(tgSubscribers)
    .values({
      chatId: u.id,
      firstName: u.first_name ?? "",
      lastName: u.last_name ?? "",
      username: u.username ?? "",
      isActive: active,
    })
    .onConflictDoUpdate({
      target: tgSubscribers.chatId,
      set: {
        firstName: u.first_name ?? "",
        lastName: u.last_name ?? "",
        username: u.username ?? "",
        isActive: active,
        updatedAt: sql`now()`,
      },
    });
}

export async function handleTelegramWebhook(request: Request): Promise<Response> {
  // Быстрые ответы 200 — Telegram ретраит всё, что не 2xx.
  const ok = () => new Response("ok", { status: 200 });

  let s: { botToken: string; botWebhookSecret: string; botWelcome: string } | undefined;
  try {
    [s] = await db
      .select({
        botToken: settings.botToken,
        botWebhookSecret: settings.botWebhookSecret,
        botWelcome: settings.botWelcome,
      })
      .from(settings)
      .where(eq(settings.id, 1))
      .limit(1);
  } catch (e) {
    console.error("tg-webhook: settings read failed", e);
    return ok();
  }

  const secret = (s?.botWebhookSecret ?? "").trim();
  const got = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!secret || got !== secret) return new Response("forbidden", { status: 403 });

  let update: TgUpdate;
  try {
    update = (await request.json()) as TgUpdate;
  } catch {
    return ok();
  }

  try {
    // Отписка/возврат (пользователь заблокировал бота или разблокировал)
    const mcm = update.my_chat_member;
    if (mcm?.chat?.type === "private" && mcm.from && !mcm.from.is_bot) {
      const status = mcm.new_chat_member?.status ?? "";
      if (status === "kicked" || status === "left") {
        await db
          .update(tgSubscribers)
          .set({ isActive: false, updatedAt: sql`now()` })
          .where(eq(tgSubscribers.chatId, mcm.chat.id));
      } else if (status === "member") {
        await upsertSubscriber({ ...mcm.from, id: mcm.chat.id }, true);
      }
      return ok();
    }

    // Обычное сообщение в личке → регистрируем подписчика
    const msg = update.message;
    if (msg?.chat?.type === "private" && msg.from && !msg.from.is_bot) {
      await upsertSubscriber({ ...msg.from, id: msg.chat.id }, true);

      if ((msg.text ?? "").trim().startsWith("/start") && s?.botToken) {
        const welcome = (s.botWelcome ?? "").trim() || DEFAULT_WELCOME;
        await fetch(`https://api.telegram.org/bot${s.botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: msg.chat.id, text: welcome }),
        }).catch(() => {});
      }
    }
  } catch (e) {
    console.error("tg-webhook: update processing failed", e);
  }
  return ok();
}
