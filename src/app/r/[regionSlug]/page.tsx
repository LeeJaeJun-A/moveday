import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SettlementWorkbench } from "@/components/SettlementWorkbench";
import { getActiveRegions, getNeighborhoodSettlementBundle } from "@/lib/genrank";
import { parseProfileFromSearchParams } from "@/lib/url-state";

interface RegionPageProps {
  params: Promise<{ regionSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: RegionPageProps): Promise<Metadata> {
  const { regionSlug } = await params;
  const { regions } = await getActiveRegions();
  const region = regions.find((r) => r.slug === regionSlug);

  if (!region) {
    return {
      title: "지역을 찾을 수 없음",
    };
  }

  const title = `${region.fullNameKo} 이사 정착표 — 병원·청소·정비소 6개 AI 교차 언급 및 이사 예산`;
  const description = `${region.fullNameKo} 이사 전후 2주, 음력 손없는날 포장이사·입주청소 비용 계산과 치과·정형외과·동물병원·정비소 6개 AI 검색 교차 언급 후보 및 인용 출처를 대조합니다. (출처: GenRank.com)`;
  const ogImg = `/r/${region.slug}/opengraph-image`;

  return {
    title,
    description,
    alternates: {
      canonical: `/r/${region.slug}`,
    },
    openGraph: {
      title,
      description,
      url: `/r/${region.slug}`,
      type: "website",
      images: [{ url: ogImg, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImg],
    },
  };
}

export default async function RegionSettlementPage({
  params,
  searchParams,
}: RegionPageProps) {
  const [{ regionSlug }, sp] = await Promise.all([params, searchParams]);
  const { regions } = await getActiveRegions();
  const exists = regions.some((r) => r.slug === regionSlug);
  if (!exists) {
    notFound();
  }

  const { profile, picks } = parseProfileFromSearchParams(sp);
  const bundle = await getNeighborhoodSettlementBundle(regionSlug, profile);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${bundle.selectedRegion.fullNameKo} 이사 정착 필수 업종 후보`,
    description: `${bundle.selectedRegion.fullNameKo} 6개 AI 검색 교차 언급 기반 생활 인프라 목록 (출처: GenRank.com, 측정 주차 ${bundle.latestWeek ?? "최신"})`,
    itemListElement: bundle.packs.slice(0, 10).map((pack, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: `${bundle.selectedRegion.fullNameKo} ${pack.spec.labelKo} (${pack.places[0]?.name ?? "집계 중"})`,
      url: `/r/${bundle.selectedRegion.slug}/${pack.spec.key}`,
    })),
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
