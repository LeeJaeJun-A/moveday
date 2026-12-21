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
      "전국 75개 시·군·구 이사 예정일 음력 손없는날 부대비용 계산기와 6개 AI 검색 교차 언급 기반 동네 필수 병원·청소·정비소 비상연락망 빌더 (출처: GenRank.com)",
    isBasedOn: "https://www.genrank.com/ko-kr",
  };

  return (
    <AppShell
      latestWeek={bundle.latestWeek}
      regionSlug={bundle.selectedRegion.slug}
      regionName={bundle.selectedRegion.fullNameKo}
    >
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
