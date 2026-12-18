# Vercel + Supabase 배포 · 1.2.0-clinic.12

## 새 프로젝트

1. Supabase의 SQL Editor에서 `supabase/01-new-project.sql`을 실행합니다. posts와 통계 전용 테이블/RPC를 함께 생성합니다.
2. Vercel에 `starter` 폴더를 Root Directory로 연결합니다. Framework는 Other, Node.js는 24.x, Install은 `npm install`, Build는 `npm run build`, Output은 `public`입니다. `starter/vendor`의 tgz도 Git 저장소에 포함하세요.
3. 아래 환경변수와 운영 주소를 확인합니다. Production과 Preview는 별도 DB 프로젝트를 권장합니다.
4. 배포 후 `/admin/sites/`에서 **자동 수집 사용** 상태와 자동 허용 주소를 확인합니다. 기본 사이트는 별도의 등록 단계 없이 연결됩니다.
5. starter의 공개 페이지에는 추적 스크립트가 이미 연결되어 있습니다. 다른 홈페이지에 붙이는 경우 아래 코드를 모든 공개 페이지의 `</body>` 앞에 한 번 넣습니다. 사이트 ID는 설정의 `id` 또는 통계 사이트 관리에서 등록한 ID입니다.

| 환경변수 | 설정 |
| --- | --- |
| `SITE_URL` | 대표 HTTPS 주소. Vercel 기본 운영 주소를 사용할 때는 생략할 수 있습니다. |
| SITE_INDEXING | 준비 중 off, 검색 수집 허용 시 on |
| ADMIN_USERNAME | 관리자 아이디 |
| ADMIN_PASSWORD | 관리자 비밀번호 |
| SUPABASE_URL | 프로젝트 HTTPS URL |
| SUPABASE_SECRET_KEY | 서버 전용 sb_secret_ 키 (기존 SUPABASE_SERVICE_ROLE_KEY도 지원) |

`VERCEL`은 플랫폼이 자동 설정합니다. 브라우저 공개 환경변수 이름에 secret 키를 넣지 마세요.

```html
<script defer src="https://관리자도메인/page-manager/tracker.js" data-site-id="my_website"></script>
<a href="tel:전화번호" data-track-event="전화 버튼 클릭">전화문의</a>
```

Vercel의 `api/index.js`는 Node.js Fetch 방식으로 홈페이지와 관리자, 수집 API를 처리합니다. `vercel.json`이 경로를 연결하며 빌드한 `public/page-manager` 파일은 정적 제공됩니다. 운영 데이터는 Supabase에 영구 저장합니다. 로컬 SQLite는 `npm run dev` 미리보기용입니다. 운영 함수는 SQLite나 파일 저장소를 불러오지 않습니다.

## 자동 수집 주소

- 로컬에서는 현재 실행 포트의 루프백 주소를 사용합니다. 같은 포트의 `localhost`와 `127.0.0.1`을 사용할 수 있습니다.
- 운영에서는 `SITE_URL`, `analytics.defaultOrigin`, Vercel Production의 `VERCEL_PROJECT_PRODUCTION_URL` 순서로 주소를 선택합니다. 마지막 항목은 Vercel에서 시스템 환경변수를 자동 노출하도록 설정한 경우 사용할 수 있습니다. [Vercel 시스템 환경변수](https://vercel.com/docs/environment-variables/system-environment-variables#vercel_project_production_url)
- 관리 화면에서 수집을 일시 중지하거나 추가 도메인을 저장할 수 있습니다. 자동 수집은 기존 일시 중지 상태와 추가 도메인 설정을 따릅니다.

## 기존 clinic.6 이상 프로젝트 업데이트

이미 적용된 통계 SQL과 수집 기록은 새 버전에서 그대로 사용합니다.

1. 새 tgz를 프로젝트 vendor 폴더로 옮기고 `npm install ./vendor/mcg-page-manager-1.2.0-clinic.12.tgz`를 실행합니다.
2. `npm run build`로 관리자 페이지 자산과 추적 스크립트를 갱신한 후 배포합니다. 변경된 package.json과 package-lock.json을 함께 반영합니다.
3. 공개 사이트에서 이미 연결한 추적 스크립트의 호스트와 사이트 ID를 계속 사용합니다.

## 기존 clinic.5 프로젝트 업데이트

1. 기존 Supabase SQL Editor에서 **supabase/02-analytics-upgrade.sql**만 실행합니다. 기존 게시글과 이미지는 유지됩니다.
2. 새 tgz를 프로젝트 vendor 폴더로 복사하고 `npm install ./vendor/mcg-page-manager-1.2.0-clinic.12.tgz`를 실행합니다. package-lock.json 변경도 함께 배포합니다.
3. 기존 `page-manager.config.js`·홈페이지 코드·환경변수는 유지합니다. 빌드에서 `copyPageManagerAssets('public/page-manager')`를 실행해 tracker.js/statistics.js/statistics.css를 포함합니다.
4. 공개 템플릿에 추적 스크립트를 추가합니다. 기존 라우터가 /admin, /api/posts만 전달한다면 **/api/public/track 및 /api/statistics/** 도 `manager.fetch(request)`에 전달하도록 변경합니다. 동봉 starter는 이미 연결되어 있습니다.
5. Vercel 재배포 후 통계 사이트 관리에서 허용 도메인을 확인합니다. 변경 전 PHP/MySQL 통계 자료의 이관은 별도 작업이며 이 패키지는 설치 이후 방문부터 수집합니다.

## 포함 기능

- 오늘/어제/7일/30일/이번 달/지난달/직접 기간, 사이트별·사람/봇/전체 필터
- 방문자, 페이지뷰, 평균 페이지 체류, 이탈률, 신규/재방문, 하루 조회 시 시간대별 추이와 여러 날 조회 시 일별 추이
- 유입경로(검색·SNS·AI 링크 포함), 디바이스/OS/브라우저/봇, UTM 캠페인
- 인기 페이지 검색·정렬·진입 이탈률, 전환·클릭·스크롤 이벤트별 발생 페이지와 방문자 수, 기기·OS·브라우저·유입경로·IP·랜딩 페이지별 최근 세션 검색과 이동 상세
- ‘스크롤 절반만 읽음’은 스크롤 가능 거리의 50%, ‘스크롤 끝까지 읽음’은 90%에 처음 도달할 때 기록합니다. 기존 50%·90% 기록은 같은 이름으로 집계하며 25%·75% 기록은 통계 화면에서 숨깁니다.
- 기본 사이트와 운영·로컬 허용 주소 자동 설정, 추가 도메인·수집 중지 설정, 관리자 로그인 및 CSRF 보호
- Vercel 접속 IP: VERCEL=1 환경에서 플랫폼의 x-vercel-forwarded-for를 우선 사용

통계와 세션별 IP는 소유자 관리자 로그인으로 보호합니다. 조회 환경에서 역DNS 결과로 확인할 수 있는 회선과 정방향 조회까지 확인된 검색봇에 배지를 표시합니다.

## 저장 구조와 집계 기준

`pm_analytics_sites`, `pm_analytics_hits`, `pm_analytics_visitors`와 서버 전용 RPC `pm_analytics_ingest`를 사용합니다. 테이블은 RLS를 켜고 anon/authenticated 접근을 제거하며 service_role만 사용합니다. 수집은 RPC 한 번의 트랜잭션으로 저장하고, 체류시간 체크포인트는 페이지당 한 행에 최댓값만 갱신해 Vercel 동시 요청의 순서 역전과 중복을 처리합니다. 재배포·콜드스타트 후에도 동일 DB에서 이어서 조회합니다.

한국시간 기준입니다. 페이지뷰는 해당 기간에 시작한 페이지 수, 세션은 그 기간에 페이지뷰가 있는 세션 수입니다. 이탈률은 조회에 포함된 세션 중 수집된 페이지가 1개인 세션 비율입니다. 신규 방문자는 사이트별 식별자의 최초 수집 시각이 해당 기간에 있는 방문자이며 나머지는 재방문자입니다. 동일인이 다른 기기/브라우저/사이트를 사용하면 별도 방문자로 계산됩니다. 평균 페이지 체류는 체크포인트가 도착한 페이지의 화면이 보인 시간 평균입니다. 하트비트는 30초 간격이며 페이지를 숨기거나 떠날 때도 전송합니다. 전송 실패 시 실제 체류시간보다 적게 측정될 수 있습니다.

조회는 날짜 인덱스와 PostgREST 페이지 나눔을 사용하며 Supabase의 반환 행 제한 때문에 통계를 조용히 잘라내지 않습니다. 기간은 최대 366일이고 앞뒤 하루를 포함해 자정을 넘는 세션을 이어 봅니다. 트래픽이 커지면 짧은 기간을 사용하고 DB 집계/보관 정책을 추가하세요. 이 버전은 원시 기록을 Vercel 함수에서 집계하므로 대규모 트래픽용 사전 집계 시스템은 아닙니다. 자동 삭제/보관기간은 설정하지 않았습니다.

페이지 URL에는 분류용 tag와 표준 UTM 값만 남깁니다. 그 외 검색 매개변수와 해시는 제외합니다. 유입 URL은 경로까지만 저장합니다. 방문자·세션 UUID와 URL 경로·페이지 제목·유입 URL 경로·기기·이벤트·Vercel IP를 저장합니다. 폼 입력값은 수집하지 않습니다. 이벤트 속성에 개인정보를 넣지 마세요. Do Not Track=1이면 수집하지 않으며 관리자/API 페이지는 제외합니다. 봇 판별은 추정이고 JS를 실행하지 않는 봇은 집계되지 않습니다.

## 배포 후 확인

1. 관리자 로그아웃 상태에서 /api/statistics/overview가 401인지 확인합니다.
2. 공개 홈페이지를 열고 개발자 도구 Network에서 /api/public/track이 204인지 확인합니다. 403이면 Origin과 허용 도메인을 확인합니다.
3. 관리자 방문통계에서 기록을 확인합니다. 자동화 브라우저 테스트는 방문자 유형을 전체 또는 봇으로 선택합니다.
4. 500이면 Supabase SQL 실행 여부와 서버 secret 키, 프로젝트 URL을 Vercel 로그에서 확인합니다. Preview 보호 화면이 켜져 있으면 먼저 Preview 접근 인증을 완료해야 합니다.

첨부 패키지는 로컬 검증을 거쳤습니다. 운영 Vercel 배포와 Supabase 변경은 프로젝트 배포 단계에서 수행합니다.

참고: [Vercel Node.js Fetch 함수](https://vercel.com/docs/functions/runtimes/node-js), [Vercel IP 헤더](https://vercel.com/docs/headers/request-headers), [Supabase API 보안](https://supabase.com/docs/guides/api/securing-your-api).


## 별도 홈페이지에서 추적 이벤트 연결

기존 PHP 홈페이지와 Vercel 관리자를 함께 쓰는 경우 통계 사이트 관리에서 해당 홈페이지 도메인을 허용하고, 해당 사이트에 발급된 스크립트 태그를 사용합니다. Vercel에서 기록을 수집하려면 홈페이지의 기존 PHP 추적 태그를 새 태그로 교체합니다. 두 시스템의 방문 기록은 각자의 데이터베이스에 저장됩니다.

기존 링크와 버튼에 붙은 `data-track-event` 속성은 새 스크립트에서도 동작합니다. 상담 저장이 성공한 시점에 호출하는 `GUTracker.trackEvent('상담신청 완료', 'conversion')`도 사용할 수 있습니다.
