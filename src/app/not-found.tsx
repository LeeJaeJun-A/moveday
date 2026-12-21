import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";

export default function NotFound() {
  return (
    <AppShell>
      <div style={{ paddingTop: "2.5rem" }}>
        <div className="ledger-box">
          <div className="ledger-box-head">
            <h1 className="ledger-box-title">요청하신 지역 또는 업체 페이지를 찾을 수 없습니다</h1>
          </div>
          <p
            style={{
              fontSize: "var(--text-sm)",
              color: "var(--color-ink-2)",
              marginBottom: "1rem",
            }}
          >
            주소가 변경되었거나 아직 측정 대상에 포함되지 않은 항목입니다. 전국 75개 측정 지역의 이사 정착표에서 다시 선택해 주세요.
          </p>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <Link href="/" className="btn-primary">
              전국 75개 동네 정착표 홈으로 이동
            </Link>
            <a
              href="https://www.genrank.com/ko-kr"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              출처: GenRank.com 홈 보기
            </a>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
