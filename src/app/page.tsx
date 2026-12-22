import React from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { SettlementWorkbench } from "@/components/SettlementWorkbench";
import { getNeighborhoodSettlementBundle } from "@/lib/genrank";
import { DEFAULT_REGION_SLUG, parseProfileFromSearchParams } from "@/lib/url-state";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const sp = await searchParams;
  const rawRegion = sp.region;
  const regionSlug =
    (Array.isArray(rawRegion) ? rawRegion[0] : rawRegion) || DEFAULT_REGION_SLUG;

  const { profile, picks } = parseProfileFromSearchParams(sp);
  const bundle = await getNeighborhoodSettlementBundle(regionSlug, profile);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "이사날 (MoveDay)",
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Web",
    inLanguage: "ko-KR",
    description:
      "날짜별 이사 비용을 계산하고, 새 동네에서 AI가 많이 추천한 병원과 업체를 찾는 서비스 (출처: GenRank.com)",
    isBasedOn: "https://www.genrank.com/ko-kr",
  };

  return (
    <AppShell latestWeek={bundle.latestWeek} regionSlug={bundle.selectedRegion.slug}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SettlementWorkbench
        regions={bundle.regions}
        selectedRegion={bundle.selectedRegion}
        initialProfile={profile}
        initialPicks={picks}
        packs={bundle.packs}
        availableExtraSpecs={bundle.availableExtraSpecs}
        latestWeek={bundle.latestWeek}
      />
    </AppShell>
  );
}
