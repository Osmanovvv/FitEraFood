import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "../components/LegalPage";
import { getLegalPage } from "../fn/admin-legal";
import { SITE_URL } from "../lib/site";

export const Route = createFileRoute("/privacy")({
  loader: async () => getLegalPage({ data: { slug: "privacy" } }),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Политика конфиденциальности"} — FITERA` },
      { name: "description", content: loaderData?.metaDescription ?? "" },
      { property: "og:title", content: `${loaderData?.title ?? "Политика конфиденциальности"} — FITERA` },
      { property: "og:description", content: loaderData?.metaDescription ?? "" },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: `${SITE_URL}/privacy` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/privacy` }],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  const data = Route.useLoaderData();
  return <LegalPage title={data?.title ?? "Политика конфиденциальности"} content={data?.content ?? ""} />;
}
