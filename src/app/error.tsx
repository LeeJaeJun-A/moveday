"use client";

import React from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="shell-wrap" style={{ paddingTop: "3rem" }}>
      <div className="ledger-box">
        <div className="ledger-box-head">
          <h1 className="ledger-box-title">일시적으로 정착표를 불러오지 못했습니다</h1>
        </div>
        <p style={{ fontSize: "var(--text-sm)", color: "var(--color-ink-2)", marginBottom: "1rem" }}>
          {error.message || "네트워크 지연 또는 주간 데이터 갱신 중일 수 있습니다. 잠시 후 다시 시도해 주세요."}
        </p>
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
          <button type="button" className="btn-primary" onClick={() => reset()}>
            다시 불러오기
          </button>
          <Link href="/" className="btn-secondary">
            기본 지역(성동구)으로 돌아가기
          </Link>
          <a
            href="https://www.genrank.com/ko-kr/r"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            GenRank.com 원본 지역 지수 열기
          </a>
        </div>
      </div>
    </div>
  );
}
