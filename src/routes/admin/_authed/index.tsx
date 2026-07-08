import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/_authed/")({
  component: AdminDashboard,
});

// Разделы появятся на следующих этапах (Блюда — Этап 4, Рационы — 5,
// Заказы — 6, Настройки/Юр-страницы/FAQ — 7).
const SECTIONS: { title: string; desc: string; stage: string; to?: string }[] = [
  { title: "Блюда", desc: "Меню недели, КБЖУ, фото", stage: "Готово", to: "/admin/dishes" },
  { title: "Рационы", desc: "Линейки, цены, превью, hero-фон", stage: "Готово", to: "/admin/rations" },
  { title: "Заказы", desc: "Заявки, статусы, фильтры", stage: "Готово", to: "/admin/orders" },
  { title: "Рассылка", desc: "Push-сообщения подписчикам бота", stage: "Готово", to: "/admin/broadcast" },
  { title: "Подписчики", desc: "Кто подписан на бота, блокировка", stage: "Готово", to: "/admin/subscribers" },
  { title: "Настройки", desc: "Контакты, интервалы доставки, токен бота", stage: "Готово", to: "/admin/settings" },
  { title: "Юр-страницы", desc: "Политика, оферта, согласие, соглашение", stage: "Готово", to: "/admin/legal" },
  { title: "FAQ", desc: "Вопросы и ответы", stage: "Готово", to: "/admin/faq" },
];

function AdminDashboard() {
  const { user } = Route.useRouteContext();
  return (
    <div>
      <h1 style={{ fontFamily: "Unbounded, sans-serif", fontWeight: 800, fontSize: 24, letterSpacing: "-0.02em" }}>
        Панель управления
      </h1>
      <p style={{ fontFamily: "Inter", fontSize: 14, color: "#A0A89A", marginTop: 6 }}>
        Вы вошли как <b style={{ color: "#FFFFFF" }}>{user.login}</b>.
      </p>

      <div
        style={{
          marginTop: 24,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
          gap: 14,
        }}
      >
        {SECTIONS.map((s) => {
          const inner = (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 16 }}>{s.title}</span>
                <span style={{ fontFamily: "Inter", fontSize: 11, color: "#D4AF37" }}>{s.stage}</span>
              </div>
              <div style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A", marginTop: 6 }}>{s.desc}</div>
            </>
          );
          const base: React.CSSProperties = {
            background: "#161816",
            border: "1px solid #2A2E2A",
            borderRadius: 14,
            padding: 18,
            display: "block",
            textDecoration: "none",
            color: "#FFFFFF",
          };
          return s.to ? (
            <Link key={s.title} to={s.to} style={base}>
              {inner}
            </Link>
          ) : (
            <div key={s.title} style={{ ...base, opacity: 0.6 }}>
              {inner}
            </div>
          );
        })}
      </div>
    </div>
  );
}
