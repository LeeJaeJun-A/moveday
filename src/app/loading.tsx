import React from "react";

export default function Loading() {
  return (
    <main className="shell" aria-busy="true">
      <header className="page-head" role="status">
        <h1>동네 정보를 불러오고 있어요</h1>
        <p>처음 여는 동네는 몇 초 걸릴 수 있어요.</p>
      </header>
    </main>
  );
}
