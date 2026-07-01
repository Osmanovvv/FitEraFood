import { Link } from "@tanstack/react-router";

// Общий layout юр-страниц. Контент приходит из БД как HTML (редактируется
// только админом — доверенный источник).
export function LegalPage({ title, content }: { title: string; content: string }) {
  return (
    <div style={{ background: "#0E0F0E", minHeight: "100vh", color: "#E5E7E0" }}>
      <header style={{ borderBottom: "1px solid #1A1E1A", padding: "20px 16px" }}>
        <div className="mx-auto flex items-center justify-between" style={{ maxWidth: 800 }}>
          <Link to="/" style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 18, color: "#FFFFFF", letterSpacing: "0.04em" }}>
            FITERA
          </Link>
          <Link to="/" style={{ fontFamily: "Inter", fontSize: 14, color: "#D4AF37" }}>
            ← На главную
          </Link>
        </div>
      </header>
      <main className="mx-auto" style={{ maxWidth: 800, padding: "40px 16px 80px" }}>
        <h1 style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 32, color: "#FFFFFF", letterSpacing: "-0.02em", marginBottom: 24 }}>
          {title}
        </h1>
        {content.trim() ? (
          <div className="legal-prose" style={{ fontFamily: "Inter", fontSize: 15, lineHeight: 1.7 }} dangerouslySetInnerHTML={{ __html: content }} />
        ) : (
          <p style={{ fontFamily: "Inter", fontSize: 15, color: "#A0A89A" }}>Текст страницы пока не заполнен.</p>
        )}
      </main>
      <style>{`
        .legal-prose h2 { font-family: Unbounded; font-weight: 700; font-size: 18px; color: #FFFFFF; margin: 28px 0 10px; letter-spacing: -0.01em; }
        .legal-prose p { margin: 0 0 12px; color: #C5C9BD; }
        .legal-prose a { color: #D4AF37; text-decoration: underline; }
        .legal-prose ul { margin: 0 0 12px 20px; }
        .legal-prose li { margin-bottom: 6px; color: #C5C9BD; }
      `}</style>
    </div>
  );
}
