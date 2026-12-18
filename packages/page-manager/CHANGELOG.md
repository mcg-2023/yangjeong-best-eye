## 1.2.0-clinic.14

내부 링크는 도착 글 제목, 이벤트 상세는 발생 페이지 제목과 주소로 표시합니다.

## 1.2.0-clinic.13

운영 안내에 검색 진단과 사이트맵 검사 추가.

# 1.2.0-clinic.6 (2026-11-02)

## 1.2.0-clinic.12

- 전화, 문자, 이메일, 예약, 상담, 지도, 소셜 채널과 일반 링크 클릭을 자동 수집합니다. 직접 지정한 이벤트가 우선합니다.

## 1.2.0-clinic.11

- 스크롤 이벤트를 ‘스크롤 절반만 읽음’(50%)과 ‘스크롤 끝까지 읽음’(90%)으로 정리하고 기존 50%·90% 기록을 같은 이름으로 집계합니다.

## 1.2.0-clinic.10

- 인기 페이지에 최근 수집된 페이지 제목을 링크로 표시하고 제목과 주소로 검색합니다.

## 1.2.0-clinic.9

- 방문통계 화면과 자동 수집을 공통 ZIP으로 제공합니다.
- 운영 대표 주소가 지정되지 않은 Vercel Production에서 프로젝트 운영 도메인을 자동으로 사용합니다.

## 1.2.0-clinic.8

- Automatically use the configured primary website and current local preview port for visit collection.
- Show automatic collection domains in the settings page and retain the saved collection switch and additional domains.

## 1.2.0-clinic.7

- 굿맨 방문통계 화면을 적용했습니다. 단일 날짜의 시간별 추이, 페이지별 진입 이탈률, 이벤트 분류·발생 페이지, 세션 필터와 IP 상세 링크를 제공합니다.
- clinic.6에서 수집한 Supabase 통계를 같은 테이블과 API에서 불러옵니다.

- Vercel/Supabase visitor analytics, dedicated RLS tables and atomic ingestion RPC
- Authorized statistics/site management, event drilldown, session timeline and tracker
- Preserve clinic.5 rich text and original image storage behavior

# 변경 기록

## 1.2.0-clinic.5 — 2026-10-29

이미지를 분할 전송하고 글과 별도의 레코드로 저장합니다. 본문에서 빠진 이미지도 보존해 이전 편집 내용을 다시 저장할 수 있습니다. 정렬 아이콘 크기도 툴바와 맞췄습니다. 본문 이미지 왼쪽·가운데·오른쪽 정렬과 문단 정렬 도구를 추가했습니다. 정렬은 저장·재편집·미리보기에서 보존됩니다. 본문·대표이미지 장수, 장당 및 합계 용량, 해상도와 앱의 요청 크기 제한을 제거했습니다. 원본 파일을 보존하며 로그인, CSRF, 이미지 형식 검사 및 HTML 정제는 유지합니다.

## 1.2.0 — 2026-10-26

선택한 이미지의 네 모서리를 마우스·터치로 드래그해 비율을 유지하며 크기를 조절합니다. 슬라이더 옆 현재 너비(%)를 직접 입력할 수 있고 슬라이더·버튼·드래그와 서로 동기화됩니다. 입력 범위는 10~100%이며 범위를 벗어난 값은 입력 완료 시 보정합니다. 모서리는 화살표 키로도 조절할 수 있고 한 번의 드래그는 실행 취소 한 번으로 되돌립니다. 조절 핸들은 본문 HTML에 저장하지 않습니다.

## 1.1.0 — 2026-10-26

게시글 화면 편집에서 이미지·YouTube·Vimeo·MP4·WebM을 선택해 너비를 10~100% 슬라이더, 25·50·75·100% 버튼 또는 자동 크기로 조절할 수 있습니다. 높이는 비율에 맞춰 조절되며, 미리보기·저장·재편집·공개 글에서도 크기를 유지합니다. HTML 코드의 안전한 미디어 너비(px·%)도 보존합니다. 화면 편집 중 YouTube·Vimeo 동영상이 일반 링크로 바뀌지 않도록 수정했습니다. 편집기에서 YouTube iframe을 생성할 때 출처 전송 정책과 재생 권한을 유지해 플레이어 구성 오류 153의 원인을 수정했습니다. 관리자 자산 버전도 갱신했습니다.

## 1.0.0 — 2026-10-23

기존 홈페이지의 관리자·로그인·게시글 관리·HTML 에디터·미디어·검수·보관·삭제를 공통 모듈로 분리했습니다. 사이트별 설정, 독립 정적 자산, Supabase/SQLite 어댑터와 새 사이트 시작 예제를 제공합니다. 기존 posts 레코드 및 양정베스트안과의 세션 식별자와 검수 규칙을 유지합니다.
