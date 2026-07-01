import { createFileRoute, Link, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { Toaster } from "@/components/ui/sonner";
import { getCurrentUser, logoutFn } from "../../fn/auth";

// Защищённый layout для всех страниц админки. beforeLoad гонит на /admin/login,
// если нет валидной сессии. user прокидывается в контекст дочерних роутов.
export const Route = createFileRoute("/admin/_authed")({
  beforeLoad: async () => {
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: "/admin/login" });
    return { user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const { user } = Route.useRouteContext();
  const router = useRouter();
  const logout = useServerFn(logoutFn);

  async function onLogout() {
    await logout();
    await router.navigate({ to: "/admin/login" });
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0E0F0E", color: "#FFFFFF" }}>
      <header
        style={{
          height: 60,
          background: "#161816",
          borderBottom: "1px solid #2A2E2A",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 20px",
          position: "sticky",
          top: 0,
          zIndex: 10,
        }}
      >
        <Link to="/admin" style={{ display: "flex", alignItems: "baseline", gap: 10, textDecoration: "none" }}>
          <span style={{ fontFamily: "Unbounded, sans-serif", fontWeight: 800, fontSize: 18, color: "#D4AF37" }}>
            FITERA
          </span>
          <span style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A" }}>Админка</span>
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A" }}>{user.login}</span>
          <button
            onClick={onLogout}
            style={{
              height: 36,
              padding: "0 14px",
              borderRadius: 10,
              border: "1px solid #2A2E2A",
              background: "transparent",
              color: "#FFFFFF",
              fontFamily: "Inter",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Выйти
          </button>
        </div>
      </header>
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px" }}>
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}
