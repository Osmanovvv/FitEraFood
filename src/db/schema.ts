import { sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  serial,
  integer,
  bigint,
  text,
  varchar,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";

// Приёмы пищи и статусы заказа — фиксированные перечисления.
export const mealEnum = pgEnum("meal_type", [
  "ЗАВТРАК",
  "ВТОРОЙ ЗАВТРАК",
  "ПЕРЕКУС",
  "ОБЕД",
  "ПОЛДНИК",
  "УЖИН",
]);

export const orderStatusEnum = pgEnum("order_status", ["new", "processing", "delivered"]);

// ── Авторизация админки ──────────────────────────────────────────────
export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  login: varchar("login", { length: 64 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => adminUsers.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Рационы (линейки) ────────────────────────────────────────────────
export const rations = pgTable("rations", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  kcalMin: integer("kcal_min").notNull().default(0),
  kcalMax: integer("kcal_max").notNull().default(0),
  pricePerDay: integer("price_per_day").notNull().default(0),
  dishesPerDay: integer("dishes_per_day").notNull().default(0),
  accent: varchar("accent", { length: 16 }).notNull().default("#D4AF37"),
  tint: varchar("tint", { length: 16 }).notNull().default(""),
  pastel: varchar("pastel", { length: 16 }).notNull().default(""),
  icon: varchar("icon", { length: 32 }).notNull().default(""),
  previewImage: text("preview_image").notNull().default(""),
  features: jsonb("features").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  popular: boolean("popular").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Блюда ────────────────────────────────────────────────────────────
export const dishes = pgTable("dishes", {
  id: serial("id").primaryKey(),
  rationId: integer("ration_id")
    .notNull()
    .references(() => rations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  photo: text("photo").notNull().default(""),
  meal: mealEnum("meal").notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 0 = ПН … 6 = ВС
  protein: integer("protein").notNull().default(0),
  fat: integer("fat").notNull().default(0),
  carbs: integer("carbs").notNull().default(0),
  kcal: integer("kcal").notNull().default(0),
  weight: integer("weight").notNull().default(0),
  ingredients: text("ingredients").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Заказы (заявки) ──────────────────────────────────────────────────
export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  rationId: integer("ration_id").references(() => rations.id, { onDelete: "set null" }),
  rationCode: varchar("ration_code", { length: 32 }).notNull().default(""),
  period: varchar("period", { length: 32 }).notNull().default(""),
  payment: varchar("payment", { length: 64 }).notNull().default(""),
  status: orderStatusEnum("status").notNull().default("new"),
  comment: text("comment").notNull().default(""),
  source: varchar("source", { length: 32 }).notNull().default("site"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Настройки (singleton, id = 1) ────────────────────────────────────
export const settings = pgTable("settings", {
  id: integer("id").primaryKey(),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  telegram: text("telegram").notNull().default(""),
  whatsapp: text("whatsapp").notNull().default(""),
  maxUrl: text("max_url").notNull().default(""),
  instagram: text("instagram").notNull().default(""),
  companyName: text("company_name").notNull().default(""),
  address: text("address").notNull().default(""),
  siteUrl: text("site_url").notNull().default(""),
  heroBgDesktop: text("hero_bg_desktop").notNull().default(""),
  heroBgMobile: text("hero_bg_mobile").notNull().default(""),
  // Скидки за длинный период подписки, % (0–90). Раньше были зашиты в коде —
  // теперь редактируются в админке. Дефолты = прежним значениям из кода,
  // чтобы включение фичи ничего не меняло на сайте до правки админом.
  discountWeek: integer("discount_week").notNull().default(12),
  discountMonth: integer("discount_month").notNull().default(20),
  botToken: text("bot_token").notNull().default(""),
  botChatId: text("bot_chat_id").notNull().default(""),
  // Приветствие бота на /start (рассылка). Пусто — используется дефолт в вебхуке.
  botWelcome: text("bot_welcome").notNull().default(""),
  // Секрет вебхука Telegram (заголовок X-Telegram-Bot-Api-Secret-Token). В админке не показывается.
  botWebhookSecret: text("bot_webhook_secret").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Telegram: подписчики бота (нажали /start) ───────────────────────
export const tgSubscribers = pgTable("tg_subscribers", {
  chatId: bigint("chat_id", { mode: "number" }).primaryKey(),
  firstName: text("first_name").notNull().default(""),
  lastName: text("last_name").notNull().default(""),
  username: varchar("username", { length: 64 }).notNull().default(""),
  // isActive=false — пользователь заблокировал/удалил бота (403 или my_chat_member).
  isActive: boolean("is_active").notNull().default(true),
  // isBanned — ручная блокировка админом (не получает рассылки).
  isBanned: boolean("is_banned").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Telegram: история рассылок ───────────────────────────────────────
export const tgBroadcasts = pgTable("tg_broadcasts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull().default(""),
  message: text("message").notNull(),
  recipients: varchar("recipients", { length: 16 }).notNull().default("all"), // all | selected
  totalCount: integer("total_count").notNull().default(0),
  sentCount: integer("sent_count").notNull().default(0),
  failedCount: integer("failed_count").notNull().default(0),
  status: varchar("status", { length: 16 }).notNull().default("sent"), // sending | sent
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

// ── Интервалы доставки ───────────────────────────────────────────────
export const deliveryIntervals = pgTable("delivery_intervals", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

// ── FAQ ──────────────────────────────────────────────────────────────
export const faq = pgTable("faq", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

// ── Юридические страницы ─────────────────────────────────────────────
export const legalPages = pgTable("legal_pages", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 32 }).notNull().unique(),
  title: text("title").notNull(),
  content: text("content").notNull().default(""),
  metaDescription: text("meta_description").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Выводимые типы для приложения ────────────────────────────────────
export type Ration = typeof rations.$inferSelect;
export type NewRation = typeof rations.$inferInsert;
export type DishRow = typeof dishes.$inferSelect;
export type NewDish = typeof dishes.$inferInsert;
export type OrderRow = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
export type SettingsRow = typeof settings.$inferSelect;
export type DeliveryInterval = typeof deliveryIntervals.$inferSelect;
export type FaqItem = typeof faq.$inferSelect;
export type LegalPage = typeof legalPages.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
export type TgSubscriber = typeof tgSubscribers.$inferSelect;
export type TgBroadcast = typeof tgBroadcasts.$inferSelect;
