// Интеграция с Telegram Mini App (клиентская, без зависимостей).
// SDK telegram-web-app.js подключён в __root.tsx и создаёт window.Telegram.WebApp
// ДАЖЕ в обычном браузере (заглушку с platform === "unknown"). Поэтому «мы внутри
// Телеграма» определяем по platform, а не по наличию объекта.
type TgUser = {
  first_name?: string;
  last_name?: string;
  username?: string;
};

type TgWebApp = {
  platform?: string;
  initData?: string;
  initDataUnsafe?: { user?: TgUser };
  ready?: () => void;
  expand?: () => void;
  isExpanded?: boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
};

declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp };
  }
}

function webApp(): TgWebApp | null {
  if (typeof window === "undefined") return null;
  return window.Telegram?.WebApp ?? null;
}

/** true — страница открыта внутри Telegram (мобильный/десктоп клиент или веб-версия). */
export function isTelegramMiniApp(): boolean {
  const wa = webApp();
  if (!wa) return false;
  return Boolean(wa.platform && wa.platform !== "unknown");
}

/**
 * Инициализация режима миниаппа: сообщаем Телеграму, что интерфейс готов,
 * и раскрываем окно на всю высоту. Вызывать после маунта (эффект), НЕ при SSR.
 * Возвращает true, если реально внутри Телеграма.
 */
export function initTelegramMode(): boolean {
  if (!isTelegramMiniApp()) return false;
  const wa = webApp()!;
  try {
    wa.ready?.();
    wa.expand?.();
    // шапка и фон окна Телеграма — в цвет сайта, чтобы не было белых полос
    wa.setHeaderColor?.("#0E0F0E");
    wa.setBackgroundColor?.("#0E0F0E");
    // маркер для CSS (если понадобятся точечные стили под миниапп)
    document.documentElement.classList.add("tg-mini-app");
  } catch {
    /* SDK-заглушка без методов — не мешаем сайту */
  }
  return true;
}

/** Имя пользователя Телеграма для автоподстановки в форму заказа ("" — если нет). */
export function telegramUserName(): string {
  if (!isTelegramMiniApp()) return "";
  const u = webApp()?.initDataUnsafe?.user;
  if (!u) return "";
  return [u.first_name, u.last_name].filter(Boolean).join(" ").trim();
}

/** Метка источника заказа: в админке и Telegram-уведомлении видно, откуда пришли. */
export function orderSource(kind: "заказ" | "подбор"): string {
  return isTelegramMiniApp() ? `Telegram · ${kind}` : `Сайт · ${kind}`;
}
