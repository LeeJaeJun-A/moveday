import React from "react";

export default function Loading() {
  return (
    <div className="shell-wrap" style={{ paddingTop: "2.5rem" }}>
      <div className="ledger-box" aria-busy="true" aria-live="polite">
        <div className="ledger-box-head">
          <h2 className="ledger-box-title">동네 정착 데이터를 불러오는 중입니다</h2>
        </div>
        <p style={{ fontSize: "var(--text-sm)", color: "var(--color-ink-muted)" }}>
          GenRank.com 주간 측정 지수(6개 AI 서비스 응답 및 인용 출처)와 이사 예산표를 구성하고 있습니다.
        </p>
      </div>
    </div>
  );
}
