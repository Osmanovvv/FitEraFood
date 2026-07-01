// Генерирует public/sitemap.xml и public/robots.txt из единого домена.
// Домен берётся из VITE_SITE_URL (как и src/lib/site.ts), иначе — дефолт.
// Запуск сейчас:        bun scripts/gen-seo.ts
// Запуск при деплое:    VITE_SITE_URL=https://финальный-домен bun scripts/gen-seo.ts
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { DEFAULT_SITE_URL } from "../src/lib/site";

const base = (process.env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");
const pub = join(process.cwd(), "public");
mkdirSync(pub, { recursive: true });

// Только публичные страницы. Админка (/admin/*) в карту НЕ попадает и закрыта в robots.
const pages = [
  { path: "/", priority: "1.0", changefreq: "weekly" },
  { path: "/offer", priority: "0.4", changefreq: "yearly" },
  { path: "/privacy", priority: "0.4", changefreq: "yearly" },
  { path: "/consent", priority: "0.4", changefreq: "yearly" },
  { path: "/terms", priority: "0.4", changefreq: "yearly" },
];

const lastmod = new Date().toISOString().slice(0, 10);

const sitemap =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  pages
    .map(
      (p) =>
        `  <url>\n    <loc>${base}${p.path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`,
    )
    .join("\n") +
  `\n</urlset>\n`;

const robots = `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${base}/sitemap.xml\n`;

writeFileSync(join(pub, "sitemap.xml"), sitemap, "utf8");
writeFileSync(join(pub, "robots.txt"), robots, "utf8");

console.log(`SEO-файлы сгенерированы для ${base}:`);
console.log(`  public/sitemap.xml — ${pages.length} url`);
console.log(`  public/robots.txt`);
