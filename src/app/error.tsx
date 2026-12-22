"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => console.error(error), [error]);

  return (
    <main className="shell">
      <header className="page-head">
        <h1>화면을 불러오지 못했어요</h1>
        <p>잠시 뒤에 다시 열어보세요. 계속 안 되면 원본 사이트에서 바로 확인할 수 있어요.</p>
        <div className="btn-row">
          <button type="button" className="btn-primary" onClick={reset}>
            다시 불러오기
          </button>
          <Link href="/" className="btn-secondary">
            홈으로 가기
          </Link>
          <a
            href="https://www.genrank.com/ko-kr/r"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            GenRank.com 열기
          </a>
        </div>
      </header>
    </main>
  );
}
