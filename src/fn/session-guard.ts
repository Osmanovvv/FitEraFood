// СЕРВЕРНЫЙ модуль. Грузить ТОЛЬКО динамическим import() внутри handler-ов
// серверных функций — он статически тянет @tanstack/react-start/server и pg,
// которые запрещены в клиентском бандле (import-protection Lovable-пресета).
import { getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import bcrypt from "bcryptjs";
import { and, eq, gt } from "drizzle-orm";
import { randomUUID } from "node:crypto";

import { db } from "../db/client";
import { adminUsers, sessions } from "../db/schema";

export type AuthUser = { id: number; login: string };

const COOKIE = "fitera_session";
const SESSION_TTL_S = 60 * 60 * 24 * 7; // 7 дней
const SESSION_TTL_MS = SESSION_TTL_S * 1000;

function readCookie(header: string | null | undefined): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === COOKIE) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

// Secure добавить на проде (HTTPS, Этап 11).
function setCookie(token: string) {
  setResponseHeader(
    "set-cookie",
    `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_S}`,
  );
}
function clearCookie() {
  setResponseHeader("set-cookie", `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

export async function resolveSessionUser(): Promise<AuthUser | null> {
  const token = readCookie(getRequestHeader("cookie"));
  if (!token) return null;
  const [row] = await db
    .select({ id: adminUsers.id, login: adminUsers.login })
    .from(sessions)
    .innerJoin(adminUsers, eq(sessions.userId, adminUsers.id))
    .where(and(eq(sessions.id, token), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

// Защита мутаций админки: бросает, если нет валидной сессии.
export async function requireAdmin(): Promise<AuthUser> {
  const user = await resolveSessionUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

export async function performLogin(
  loginRaw: string,
  passwordRaw: string,
): Promise<{ ok: boolean; error?: string }> {
  const login = (loginRaw ?? "").trim();
  const password = passwordRaw ?? "";
  if (!login || !password) return { ok: false, error: "Введите логин и пароль" };

  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.login, login)).limit(1);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return { ok: false, error: "Неверный логин или пароль" };
  }
  const token = randomUUID() + randomUUID().replace(/-/g, "");
  await db.insert(sessions).values({
    id: token,
    userId: user.id,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  setCookie(token);
  return { ok: true };
}

export async function performLogout(): Promise<{ ok: boolean }> {
  const token = readCookie(getRequestHeader("cookie"));
  if (token) await db.delete(sessions).where(eq(sessions.id, token));
  clearCookie();
  return { ok: true };
}
