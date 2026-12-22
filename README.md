# 이사날 (MoveDay)

**날짜별 이사 비용을 비교하고, 새 동네에서 AI가 많이 추천한 병원과 업체를 미리 골라두는 서비스**

> **GenRank.com 개발·영상 공모전 2027 (개발 트랙) 출품작**
> - **공개 배포 URL**: **https://moveday-five.vercel.app**
> - 모든 AI 추천 언급·순위·출처 데이터의 출처: **[GenRank.com](https://www.genrank.com/ko-kr)** (GenRank.com API v2)

---

## 1. 해결하는 문제와 대상 사용자

낯선 시·군·구로 이사할 때 가장 막막한 두 가지는 **이사·입주 부대비용 예측(손없는날·주말 할증, 사다리차, 입주청소, 에어컨 이전)**과 **과잉진료·바가지 없는 동네 1차 인프라(치과, 정형외과, 이비인후과, 소아과, 동물병원, 자동차 정비소, 청소업체) 탐색**입니다.

포털 검색만으로는 체험단 블로그 홍보글과 실제 동네 정착 후보를 구분하기 어렵습니다. **이사날**은 전국 **75개 측정 시·군·구**에 대해 GenRank.com이 매주 6개 AI 서비스(네이버 AI 브리핑, 네이버 AI탭, 구글 AI 개요, ChatGPT, Claude, Gemini)에 동일 질문으로 측정한 결과를 교차 대조하고, 이사 예정일과 가구 구성에 맞춘 **실행 가능한 정착 시트**를 즉시 만들어 줍니다.

### 핵심 기능
1. **날짜별 이사 비용 비교**
   - 이사 갈 동네, 날짜, 집 크기만 고르면 어림 비용이 나옵니다. 이사 방식, 양쪽 집 사다리차 층수, 에어컨, 입주청소는 `조건 더 넣기`에 있습니다.
   - 4주치 달력에 날짜마다 비용을 적고 손없는날(음력 끝자리 9·0일)을 따로 표시합니다. 할증이 붙은 날이면 앞뒤 5일 안에서 더 싼 날짜로 바로 바꿀 수 있습니다. 음력은 `Asia/Seoul` 고정으로 계산합니다(`Intl.DateTimeFormat("ko-KR-u-ca-dangi")`).
   - 지금 사는 동네를 고르면 시·군·구 중심 좌표로 거리를 어림해 비용에 반영합니다.
   - 금액은 모두 추정치이며 방문 견적을 대신하지 않습니다.
2. **이사 할 일**
   - 계약 직후 임대차 신고부터 이사 1주 뒤까지 9가지를 날짜와 함께 보여줍니다. 체크 상태는 브라우저(`localStorage`)에 저장됩니다.
3. **AI가 많이 추천한 병원과 업체**
   - 업종마다 3곳을 먼저 보여주고 나머지는 접어둡니다. 각 업체에 AI 몇 곳이 추천했는지, AI가 뭐라고 답했는지, 어떤 글을 참고했는지 확인할 수 있습니다.
   - 네이버 예약, 카카오맵처럼 업체가 아닌 서비스 이름은 후보에서 뺍니다. 참고한 글의 45% 이상이 블로그·SNS면 광고일 수 있다고 알려줍니다.
4. **담은 곳**
   - 마음에 드는 곳을 담아 전화번호와 견적 메모를 적고, 카카오톡용 요약과 링크 복사, 캘린더 파일(`.ics`), A4 한 장 인쇄로 내보냅니다.

---

## 2. 사용한 GenRank.com API v2 라우트 및 주간 캐싱 설계

모든 API 호출은 서버(`src/lib/genrank.ts`, `import "server-only"`)에서만 수행되며, 클라이언트에 API 키가 절대 노출되지 않습니다.

### 사용 엔드포인트 (`https://www.genrank.com/api/v2`)
| 엔드포인트 | 용도 |
| :--- | :--- |
| `GET /runs?language=ko&scope=regional\|national` | 최신 주간 측정 완료 주차(`week_start`, 일요일 KST 기준) 확인 및 캐시 갱신 트리거 |
| `GET /regions?language=ko` | 전국 75개 활성 시·군·구 목록, 상위 광역(`parent_id`) 계층 및 지역별 측정 업종(`leaves`) 매핑 |
| `GET /questions/{leaf}--{region}/results?language=ko&region_id=...` | 지역×업종별 6개 AI 서비스의 실제 답변 원문(`response_text`), 추출 업체 순위, 최근 4주 누적 언급 셀(`cells_4w`), 인용 출처(`citations`) 조회 |
| `GET /questions/{leaf}--{region}/history?language=ko&region_id=...&weeks=8` | 지역×업종 상세 페이지(`/r/[regionSlug]/[categoryKey]`)에서 최근 8주 연속 언급 추이 대조 |
| `GET /categories/{key}/rankings?language=ko` | 전국 공통 브랜드 업종(인터넷·IPTV 또는 일부 미측정 구의 광역/전국 폴백)의 주간 순위 및 전주 대비 변동 조회 |
| `GET /categories/{key}/matrix?language=ko` | 전국 브랜드 업종의 6개 AI 서비스별 4주 언급·시행 횟수 조회 |
| `GET /categories/{key}/citations?language=ko` | 전국 브랜드 업종의 인용 도메인 및 출처 유형 구성 조회 |
| `GET /entities/{slug}/overview?language=ko` | 개별 업체·브랜드 고유 페이지(`/b/[entitySlug]`)의 4주 포함률, 질문별 언급 내역, 동시 언급 경쟁 후보(`co_mentions`), 인용 도메인(`sources`) 조회 |

### 주간 측정 특성 및 일요일 한도 보호 캐싱 (`src/lib/genrank.ts`)
- **3계층 서버 캐시**: 프로세스 메모리 캐시 + 로컬/서버리스 디스크 스냅샷 캐시(`.cache/genrank` 또는 `/tmp/moveday-genrank-cache`) + `ETag` (`If-None-Match` → `304 Not Modified`) 조건부 재검증을 결합했습니다.
- **주간 불변 데이터 재사용**: `/runs`에서 확인한 완료 주차(`week_start`)가 동일한 동안에는 동일 지역·질문 데이터를 재호출하지 않고 즉시 반환하며, 새 주간 측정이 `completed`로 전환될 때 자동 갱신합니다.
- **일요일 보호 및 장애 복원**: 일요일(KST) 주간 측정 시간대의 기본 쿼터(분당 10건 / 일 100건)를 보호하기 위해 동시 요청 세마포어를 자동 축소하고, `429 RATE_LIMITED` / `QUOTA_EXCEEDED` / `503` / `X-GenRank-Stale` 발생 시 보존된 직전 측정본 스냅샷으로 무중단 폴백합니다.

---

## 3. SEO 및 고유 URL 구조

- `/` : 메인 화면 (SSR 렌더링 + JSON-LD `WebApplication`)
- `/r/[regionSlug]` : 전국 75개 지역별 이사 비용·추천 페이지 (동적 `<title>`, `meta description`, JSON-LD `ItemList`, 동적 `og:image`)
- `/r/[regionSlug]/[categoryKey]` : 지역×업종별 6개 AI 답변 원문·8주 추이·출처 심층 대조 페이지 (동적 메타태그 및 `og:image`)
- `/q/[questionSlug]` : 측정 질문별 6개 AI 답변 원문 및 인용 출처 전용 페이지 (JSON-LD `QAPage`, 동적 메타태그 및 `og:image`)
- `/b/[entitySlug]` : 개별 업체·브랜드 상세 기록 및 동시 언급 대안 페이지 (동적 메타태그 및 `og:image`)
- `/robots.txt` & `/sitemap.xml` : 검색엔진 및 AI 검색 크롤러 전체 허용 및 지역·업종·질문 URL 자동 색인

---

## 4. 로컬 실행 방법

### 요구 사항
- Node.js 20 이상
- [GenRank.com API 키](https://www.genrank.com/api-key) (`grk_`로 시작하는 서버 전용 키)

### 설치 및 실행
```bash
# 1. 의존성 설치
npm install

# 2. 환경변수 파일 생성 (.env.local은 .gitignore로 보호됨)
cp .env.example .env.local
# .env.local 파일 내 GENRANK_API_KEY= 뒤에 발급받은 grk_... 키 입력

# 3. 개발 서버 실행
npm run dev

# 4. 프로덕션 빌드 및 타입 검증
npm run typecheck
npm run build
npm start
```

---

## 5. 외부 에셋·도구 고지 및 데이터 유의사항

- **데이터 출처**: 모든 AI 추천 언급·순위·출처 데이터의 출처는 **[GenRank.com](https://www.genrank.com/ko-kr)** 이며, 화면 내 모든 결과 영역에 `"출처: GenRank.com"`과 측정 주차 및 GenRank.com 원본 페이지 링크를 연결했습니다.
- **오해 방지 고지**: AI 추천 언급 빈도 및 순위는 의료·시술 품질, 소비자 만족도 또는 매출 순위를 의미하지 않습니다.
- **기술 스택 및 도구**: Next.js (App Router, SSR, `next/og`), React, TypeScript, Pretendard 웹폰트. 기획·설계·코드 구현 과정에서 AI 코딩 어시스턴트(Google Antigravity)를 활용했습니다.
