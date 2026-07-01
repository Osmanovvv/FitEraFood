import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { getCurrentUser, loginFn } from "../../fn/auth";

export const Route = createFileRoute("/admin/login")({
  head: () => ({ meta: [{ title: "Вход — FITERA Админка" }, { name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: async () => {
    const user = await getCurrentUser();
    if (user) throw redirect({ to: "/admin" });
  },
  component: LoginPage,
});

const inputStyle: React.CSSProperties = {
  background: "#0E0F0E",
  border: "1px solid #2A2E2A",
  borderRadius: 12,
  padding: "0 14px",
  height: 48,
  width: "100%",
  color: "#FFFFFF",
  fontFamily: "Inter",
  fontSize: 15,
  outline: "none",
};

function LoginPage() {
  const router = useRouter();
  const login = useServerFn(loginFn);
  const [loginValue, setLoginValue] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await login({ data: { login: loginValue, password } });
      if (res.ok) {
        await router.navigate({ to: "/admin" });
      } else {
        setError(res.error ?? "Ошибка входа");
      }
    } catch {
      setError("Ошибка сети, попробуйте ещё раз");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0E0F0E",
        display: "grid",
        placeItems: "center",
        padding: 16,
      }}
    >
      <form
        onSubmit={submit}
        style={{
          width: "100%",
          maxWidth: 380,
          background: "#161816",
          border: "1px solid #2A2E2A",
          borderRadius: 18,
          padding: 28,
        }}
      >
        <div
          style={{
            fontFamily: "Unbounded, sans-serif",
            fontWeight: 800,
            fontSize: 26,
            color: "#D4AF37",
            letterSpacing: "-0.02em",
          }}
        >
          FITERA
        </div>
        <div style={{ fontFamily: "Inter", fontSize: 14, color: "#A0A89A", marginTop: 4, marginBottom: 22 }}>
          Вход в админ-панель
        </div>

        <label style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A", display: "block", marginBottom: 6 }}>
          Логин
        </label>
        <input
          value={loginValue}
          onChange={(e) => setLoginValue(e.target.value)}
          autoComplete="username"
          autoFocus
          style={inputStyle}
        />

        <label
          style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A", display: "block", margin: "16px 0 6px" }}
        >
          Пароль
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          style={inputStyle}
        />

        {error && (
          <div
            style={{
              marginTop: 14,
              color: "#FF6B6B",
              fontFamily: "Inter",
              fontSize: 13,
              background: "rgba(255,107,107,0.08)",
              border: "1px solid rgba(255,107,107,0.25)",
              borderRadius: 10,
              padding: "8px 12px",
            }}
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            marginTop: 22,
            width: "100%",
            height: 50,
            borderRadius: 12,
            border: "none",
            background: loading ? "#8a7320" : "#D4AF37",
            color: "#0E0F0E",
            fontFamily: "Inter",
            fontWeight: 700,
            fontSize: 15,
            cursor: loading ? "default" : "pointer",
          }}
        >
          {loading ? "Вход…" : "Войти"}
        </button>
      </form>
    </div>
  );
}
