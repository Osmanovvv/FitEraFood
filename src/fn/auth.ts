import { createServerFn } from "@tanstack/react-start";

// Тонкие server-функции авторизации. Вся серверная логика — в ./session-guard
// (грузится динамически внутри handler-ов, чтобы серверные импорты не утекали
// в клиентский бандл).
export type AuthUser = { id: number; login: string };

export const loginFn = createServerFn({ method: "POST" })
  .inputValidator((data: { login: string; password: string }) => data)
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const { performLogin } = await import("./session-guard");
    return performLogin(data?.login, data?.password);
  });

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  const { performLogout } = await import("./session-guard");
  return performLogout();
});

export const getCurrentUser = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthUser | null> => {
    const { resolveSessionUser } = await import("./session-guard");
    return resolveSessionUser();
  },
);
