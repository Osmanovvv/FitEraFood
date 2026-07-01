import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "../components/LegalPage";
import { getLegalPage } from "../fn/admin-legal";
import { SITE_URL } from "../lib/site";

export const Route = createFileRoute("/terms")({
  loader: async () => getLegalPage({ data: { slug: "terms" } }),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Пользовательское соглашение"} — FITERA` },
      { name: "description", content: loaderData?.metaDescription ?? "" },
      { property: "og:title", content: `${loaderData?.title ?? "Пользовательское соглашение"} — FITERA` },
      { property: "og:description", content: loaderData?.metaDescription ?? "" },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: `${SITE_URL}/terms` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/terms` }],
  }),
  component: TermsPage,
});

function TermsPage() {
  const data = Route.useLoaderData();
  return <LegalPage title={data?.title ?? "Пользовательское соглашение"} content={data?.content ?? ""} />;
}
