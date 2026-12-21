# 이사날 (MoveDay)

**새 동네 이사 전후 2주, 음력 손없는날 이사 비용 계산서와 6개 AI 검색 교차 언급 기반 우리 집 생활 인프라 정착표**

> **GenRank.com 개발·영상 공모전 2027 (개발 트랙) 출품작**
> - **공개 배포 URL**: **https://moveday-five.vercel.app**
> - 모든 AI 추천 언급·순위·출처 데이터의 출처: **[GenRank.com](https://www.genrank.com/ko-kr)** (GenRank.com API v2)

---

## 1. 해결하는 문제와 대상 사용자

낯선 시·군·구로 이사할 때 가장 막막한 두 가지는 **이사·입주 부대비용 예측(손없는날·주말 할증, 사다리차, 입주청소, 에어컨 이전)**과 **과잉진료·바가지 없는 동네 1차 인프라(치과, 정형외과, 이비인후과, 소아과, 동물병원, 자동차 정비소, 청소업체) 탐색**입니다.

포털 검색만으로는 체험단 블로그 홍보글과 실제 동네 정착 후보를 구분하기 어렵습니다. **이사날**은 전국 **75개 측정 시·군·구**에 대해 GenRank.com이 매주 6개 AI 서비스(네이버 AI 브리핑, 네이버 AI탭, 구글 AI 개요, ChatGPT, Claude, Gemini)에 동일 질문으로 측정한 결과를 교차 대조하고, 이사 예정일과 가구 구성에 맞춘 **실행 가능한 정착 시트**를 즉시 만들어 줍니다.

### 핵심 기능
1. **음력 손없는날·주말 할증 자동 판독 및 이사 부대비용 계산기**
   - 표준 내장 음력 달력(`Intl.DateTimeFormat("ko-KR-u-ca-chinese")`)으로 이사 예정일의 음력 날짜와 손없는날(음력 끝자리 9·0일) 및 주말 할증 여부를 자동 판별합니다.
   - 할증 구간 선택 시 **±7일 내 가장 가까운 평일 비할증 대안 날짜와 예상 절감액**을 계산해 원클릭으로 변경할 수 있습니다.
   - 평수(10~42평+), 이사 형태(포장/반포장/원룸), 이동 거리, 사다리차, 입주청소, 에어컨 이전 대수별 예상 비용 범위를 산출합니다.
2. **가구 구성 맞춤 동네 필수 업종 편성 & 6개 AI 교차 언급 대조**
   - 기본 필수 업종(이삿짐, 입주청소, 인터넷·IPTV, 치과, 정형외과, 이비인후과, 미용실, 헬스장)에 더해 **아이 있는 집(+소아청소년과)**, **반려동물 동거(+동물병원)**, **자차 보유(+자동차 정비소)** 조건에 따라 업종 구성이 실시간으로 달라집니다.
   - 포털 검색형 AI(네이버·구글 3종)에서만 언급된 곳인지, 대화형 AI(ChatGPT·Claude·Gemini 3종)까지 **양쪽 그룹에서 교차 언급된 후보**인지 6칸 매트릭스와 최근 4주 언급 횟수(`mentions / trials`)로 투명하게 보여줍니다.
   - 각 답변이 근거로 인용한 웹 출처(`public` 공공·심평원·협회, `directory` 당근·지도·전문앱, `social` 블로그·SNS 등) 비중과 원문 링크를 바로 열람할 수 있습니다.
3. **화면 위에서 즉시 실행하는 정착 액션**
   - **우리 집 비상연락망 시트 확정 & 냉장고 부착용 A4 인쇄/PDF 저장** (`@media print` 전용 정착 대장 레이아웃)
   - **이사 D-14 ~ D+7 맞춤 체크리스트 캘린더 파일(`.ics`) 즉시 다운로드** (선택한 동네와 확정한 병원·업체명이 일정 메모에 자동 기입)
   - **네이버 지도·카카오맵 원클릭 위치 검색** 및 **조건·선택 업체가 보존된 가족 공유 URL 복사**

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
| `GET /entities/{slug}/overview?language=ko` | 개별 업체·브랜드 고유 페이지(`/b/[entitySlug]`)의 4주 포함률, 질문별 언급 내역, 동시 언급 경쟁 후보(`co_mentions`), 인용 도메인(`sources`), 웹사이트 크롤러 개방 정보(`entity.site`) 조회 |

### 주간 측정 특성 및 일요일 한도 보호 캐싱 (`src/lib/genrank.ts`)
- **3계층 서버 캐시**: 프로세스 메모리 캐시 + 로컬/서버리스 디스크 스냅샷 캐시(`.cache/genrank` 또는 `/tmp/moveday-genrank-cache`) + `ETag` (`If-None-Match` → `304 Not Modified`) 조건부 재검증을 결합했습니다.
- **주간 불변 데이터 재사용**: `/runs`에서 확인한 완료 주차(`week_start`)가 동일한 동안에는 동일 지역·질문 데이터를 재호출하지 않고 즉시 반환하며, 새 주간 측정이 `completed`로 전환될 때 자동 갱신합니다.
- **일요일 보호 및 장애 복원**: 일요일(KST) 주간 측정 시간대의 기본 쿼터(분당 10건 / 일 100건)를 보호하기 위해 동시 요청 세마포어를 자동 축소하고, `429 RATE_LIMITED` / `QUOTA_EXCEEDED` / `503` / `X-GenRank-Stale` 발생 시 보존된 직전 측정본 스냅샷으로 무중단 폴백합니다.

---

## 3. SEO 및 고유 URL 구조

- `/` : 메인 이사 정착 워크벤치 (SSR 렌더링 + JSON-LD `WebApplication`)
- `/r/[regionSlug]` : 전국 75개 지역별 고유 이사 정착표 페이지 (동적 `<title>`, `meta description`, JSON-LD `ItemList`, 동적 `og:image`)
- `/r/[regionSlug]/[categoryKey]` : 지역×업종별 6개 AI 답변 원문·8주 추이·출처 심층 대조 페이지 (동적 메타태그 및 `og:image`)
- `/b/[entitySlug]` : 개별 업체·브랜드 상세 기록 및 동시 언급 대안 페이지 (동적 메타태그 및 `og:image`)
- `/robots.txt` & `/sitemap.xml` : 검색엔진 및 AI 검색 크롤러 전체 허용 및 지역·업종 URL 자동 색인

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
