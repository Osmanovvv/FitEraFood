import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { SITE_URL } from "../lib/site";
import { reportLovableError } from "../lib/lovable-error-reporting";

const OG_FALLBACK = SITE_URL + "/og-image.jpg";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex h-[52px] items-center justify-center rounded-[50px] bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex h-[52px] items-center justify-center rounded-[50px] bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex h-[52px] items-center justify-center rounded-[50px] border border-input bg-background px-6 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#0E0F0E" },
      { name: "format-detection", content: "telephone=no" },
      // Глобальные fallback-и (страницы со своим head их переопределяют по имени/property).
      { name: "robots", content: "index, follow" },
      { name: "author", content: "FITERA" },
      { name: "description", content: "FITERA — доставка готовых рационов с расчётом КБЖУ в Ростове-на-Дону. Меню на неделю, без готовки и подсчётов." },
      { property: "og:site_name", content: "FITERA" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "ru_RU" },
      { property: "og:title", content: "FITERA — Ешь для результата" },
      { property: "og:description", content: "Готовые рационы FITERA с расчётом КБЖУ. Доставка по Ростову-на-Дону ежедневно." },
      { property: "og:image", content: OG_FALLBACK },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "FITERA — Ешь для результата" },
      { name: "twitter:description", content: "Готовые рационы с расчётом КБЖУ. Доставка по Ростову-на-Дону." },
      { name: "twitter:image", content: OG_FALLBACK },
    ],
    links: [
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
      { rel: "icon", type: "image/png", sizes: "96x96", href: "/favicon-96x96.png" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      // Self-hosted шрифты (см. styles.css) — предзагрузка критичных подмножеств.
      { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous", href: "/fonts/inter-latin.woff2" },
      { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous", href: "/fonts/inter-cyrillic.woff2" },
      { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous", href: "/fonts/unbounded-latin.woff2" },
      { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous", href: "/fonts/unbounded-cyrillic.woff2" },
      { rel: "stylesheet", href: appCss },
    ],
    scripts: [
      { src: "https://telegram.org/js/telegram-web-app.js", async: true },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
