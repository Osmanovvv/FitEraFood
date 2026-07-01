// Единый источник базового домена сайта (для canonical/OG/JSON-LD/sitemap).
// Переопределяется переменной сборки VITE_SITE_URL (без хвостового слэша).
// Значение ПУБЛИЧНОЕ (не секрет), поэтому VITE_-префикс здесь допустим —
// в отличие от токена бота, который наружу не выносим.
//
// При деплое на финальный домен (Этап 11): задать VITE_SITE_URL и
// перегенерировать robots/sitemap: `VITE_SITE_URL=https://домен bun scripts/gen-seo.ts`.
export const DEFAULT_SITE_URL = "https://fitera-fuel-hub.lovable.app";

const fromEnv = (import.meta.env?.VITE_SITE_URL as string | undefined) ?? "";

export const SITE_URL = (fromEnv || DEFAULT_SITE_URL).replace(/\/+$/, "");
