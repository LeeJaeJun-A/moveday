import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";

export default function NotFound() {
  return (
    <AppShell>
      <header className="page-head">
        <h1>찾는 페이지가 없어요</h1>
        <p>주소가 바뀌었거나 아직 다루지 않는 동네나 업체예요. 홈에서 동네를 다시 골라보세요.</p>
        <div className="btn-row">
          <Link href="/" className="btn-primary">
            홈으로 가기
          </Link>
        </div>
      </header>
    </AppShell>
  );
}
