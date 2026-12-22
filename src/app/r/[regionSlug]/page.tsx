import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SettlementWorkbench } from "@/components/SettlementWorkbench";
import { getActiveRegions, getNeighborhoodSettlementBundle } from "@/lib/genrank";
import { withRo } from "@/lib/korean";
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
      title: "없는 지역이에요",
    };
  }

  const title = `${region.fullNameKo} 이사 비용 계산, 동네 병원·입주청소 추천`;
  const description = `${withRo(region.fullNameKo)} 이사할 때 드는 비용을 날짜별로 비교하고, 손없는날을 피하면 얼마나 아끼는지 확인하세요. AI가 많이 추천한 병원, 입주청소, 정비소도 함께 볼 수 있어요. (출처: GenRank.com)`;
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
    name: `${bundle.selectedRegion.fullNameKo} 에서 AI가 많이 추천한 곳`,
    description: `${bundle.selectedRegion.fullNameKo}에서 이사 전후에 필요한 업체와 병원 목록 (출처: GenRank.com, ${bundle.latestWeek ?? "최신"} 기준)`,
    itemListElement: bundle.packs.slice(0, 10).map((pack, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: `${bundle.selectedRegion.fullNameKo} ${pack.spec.labelKo} (${pack.places[0]?.name ?? "집계 중"})`,
      url: `/r/${bundle.selectedRegion.slug}/${pack.spec.key}`,
    })),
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
