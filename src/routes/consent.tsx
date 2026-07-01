import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "../components/LegalPage";
import { getLegalPage } from "../fn/admin-legal";
import { SITE_URL } from "../lib/site";

export const Route = createFileRoute("/consent")({
  loader: async () => getLegalPage({ data: { slug: "consent" } }),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Согласие на обработку персональных данных"} — FITERA` },
      { name: "description", content: loaderData?.metaDescription ?? "" },
      { property: "og:title", content: `${loaderData?.title ?? "Согласие на обработку персональных данных"} — FITERA` },
      { property: "og:description", content: loaderData?.metaDescription ?? "" },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: `${SITE_URL}/consent` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/consent` }],
  }),
  component: ConsentPage,
});

function ConsentPage() {
  const data = Route.useLoaderData();
  return <LegalPage title={data?.title ?? "Согласие на обработку персональных данных"} content={data?.content ?? ""} />;
}
