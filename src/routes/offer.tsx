import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "../components/LegalPage";
import { getLegalPage } from "../fn/admin-legal";
import { SITE_URL } from "../lib/site";

export const Route = createFileRoute("/offer")({
  loader: async () => getLegalPage({ data: { slug: "offer" } }),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Публичная оферта"} — FITERA` },
      { name: "description", content: loaderData?.metaDescription ?? "" },
      { property: "og:title", content: `${loaderData?.title ?? "Публичная оферта"} — FITERA` },
      { property: "og:description", content: loaderData?.metaDescription ?? "" },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: `${SITE_URL}/offer` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/offer` }],
  }),
  component: OfferPage,
});

function OfferPage() {
  const data = Route.useLoaderData();
  return <LegalPage title={data?.title ?? "Публичная оферта"} content={data?.content ?? ""} />;
}
