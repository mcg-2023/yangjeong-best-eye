import {esc} from './content.js';

const icons = {
  "users": "<path d=\"M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M23 21v-2a4 4 0 0 0-3-3.87\"/><path d=\"M16 3.13a4 4 0 0 1 0 7.75\"/>",
  "eye": "<path d=\"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>",
  "log-out": "<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><polyline points=\"16 17 21 12 16 7\"/><line x1=\"21\" y1=\"12\" x2=\"9\" y2=\"12\"/>",
  "user-plus": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2\"/><circle cx=\"8.5\" cy=\"7\" r=\"4\"/><line x1=\"20\" y1=\"8\" x2=\"20\" y2=\"14\"/><line x1=\"17\" y1=\"11\" x2=\"23\" y2=\"11\"/>",
  "repeat": "<polyline points=\"17 1 21 5 17 9\"/><path d=\"M3 11V9a4 4 0 0 1 4-4h14\"/><polyline points=\"7 23 3 19 7 15\"/><path d=\"M21 13v2a4 4 0 0 1-4 4H3\"/>",
  "trend-up": "<polyline points=\"23 6 13.5 15.5 8.5 10.5 1 18\"/><polyline points=\"17 6 23 6 23 12\"/>",
  "link": "<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>",
  "smartphone": "<rect x=\"5\" y=\"2\" width=\"14\" height=\"20\" rx=\"2\" ry=\"2\"/><line x1=\"12\" y1=\"18\" x2=\"12.01\" y2=\"18\"/>",
  "file-text": "<path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z\"/><polyline points=\"14 2 14 8 20 8\"/><line x1=\"16\" y1=\"13\" x2=\"8\" y2=\"13\"/><line x1=\"16\" y1=\"17\" x2=\"8\" y2=\"17\"/>",
  "monitor": "<rect x=\"2\" y=\"3\" width=\"20\" height=\"14\" rx=\"2\" ry=\"2\"/><line x1=\"8\" y1=\"21\" x2=\"16\" y2=\"21\"/><line x1=\"12\" y1=\"17\" x2=\"12\" y2=\"21\"/>",
  "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"2\" y1=\"12\" x2=\"22\" y2=\"12\"/><path d=\"M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z\"/>",
  "target": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>",
  "list": "<line x1=\"8\" y1=\"6\" x2=\"21\" y2=\"6\"/><line x1=\"8\" y1=\"12\" x2=\"21\" y2=\"12\"/><line x1=\"8\" y1=\"18\" x2=\"21\" y2=\"18\"/><line x1=\"3\" y1=\"6\" x2=\"3.01\" y2=\"6\"/><line x1=\"3\" y1=\"12\" x2=\"3.01\" y2=\"12\"/><line x1=\"3\" y1=\"18\" x2=\"3.01\" y2=\"18\"/>",
  "globe-2": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z\"/>",
  "filter": "<polygon points=\"22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3\"/>",
  "bot": "<path d=\"M12 8V4H8\"/><rect x=\"4\" y=\"8\" width=\"16\" height=\"12\" rx=\"2\"/><path d=\"M2 14h2\"/><path d=\"M20 14h2\"/><path d=\"M15 13v2\"/><path d=\"M9 13v2\"/>"
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const periods = [['today','오늘'], ['yesterday','어제'], ['7d','최근 7일'], ['30d','최근 30일'], ['this_month','이번 달'], ['last_month','지난달'], ['custom','직접 선택']];
const visitors = [['human','사람'], ['bot','봇'], ['all','전체']];
const categories = [['all','전체'], ['conversion','전환'], ['click','클릭'], ['scroll','스크롤']];
const metrics = [
  ['visitors','방문자','users','blue'], ['pageViews','페이지뷰','eye','purple'],
  ['avgDurationSeconds','평균 체류시간','clock','amber'], ['bounceRate','이탈률','log-out','red'],
  ['newVisitors','신규 방문자','user-plus','green'], ['returningVisitors','재방문자','repeat','cyan'],
];
const segments = (name, label, choices) => `<div class="pm-segments" role="group" aria-label="${label}">${choices.map(([value, title], index) => `
  <button type="button" data-choice="${name}" data-value="${value}" aria-pressed="${index === 0}">${title}</button>`).join('')}</div>`;
const title = (name, label) => `<h2>${icon(name)}${label}</h2>`;
const breakdown = (key, name, label) => `<section class="pm-panel">${title(name,label)}<div id="pm-${key}"></div></section>`;
const reset = group => `<button class="btn" type="button" id="pm-${group}-reset">초기화</button>`;
const sessionSelect = (key, label) => `<select name="session_${key}" aria-label="${label} 필터" data-placeholder="전체 ${label}"><option value="">전체 ${label}</option></select>`;

export function analyticsPage() {
  return `<div class="pm-stats" id="pm-statistics">
    <header class="pm-title"><h1>방문통계</h1><a class="btn" href="/admin/sites/">통계 수집 설정</a></header>
    <form id="pm-filters" class="pm-filters" aria-label="통계 조회 조건">
      <div class="pm-toolbar-group">${icon('filter')}<select aria-label="사이트" name="site" id="pm-site"><option value="all">전체 사이트</option></select></div>
      <div class="pm-toolbar-group">${icon('bot')}${segments('visitor_type','방문자 유형',visitors)}</div>
      ${segments('period','기간',periods)}
      <input type="hidden" name="visitor_type" value="human"><input type="hidden" name="period" value="today">
      <div id="pm-dates"><input type="date" name="start" aria-label="시작일"><span aria-hidden="true">~</span><input type="date" name="end" aria-label="종료일"><button class="btn pm-primary" type="submit">적용</button></div>
    </form>
    <p id="pm-finding" class="pm-note" role="status">방문통계를 불러오는 중입니다.</p>
    <div id="pm-error" class="pm-error" role="alert" hidden></div>
    <section class="pm-metrics" aria-label="방문 요약">${metrics.map(([key,label,name,tone]) => `<div class="pm-metric">
      <span class="pm-metric-icon pm-${tone}">${icon(name)}</span><div><span>${label}</span><strong data-metric="${key}">—</strong></div></div>`).join('')}</section>
    <section class="pm-panel">${title('trend-up','방문자 추이')}<div id="pm-trend" class="pm-chart"></div></section>
    <div class="pm-device-grid">
      ${breakdown('referrers','link','유입경로')}${breakdown('devices','smartphone','디바이스')}
      ${breakdown('os','monitor','OS')}${breakdown('browsers','globe','브라우저')}
    </div>
    <section class="pm-panel">
      ${title('file-text','인기 페이지')}
      <div class="pm-controls"><input type="search" id="pm-page-filter" aria-label="제목 또는 주소 검색" placeholder="제목 또는 주소 검색">
      <select id="pm-page-sort" aria-label="인기 페이지 정렬"><option value="count">조회수순</option><option value="visitors">순방문자순</option><option value="avgDurationSeconds">평균 체류시간순</option><option value="entranceBounceRate">이탈률순</option></select>
      ${reset('pages')}</div>
      <div id="pm-pages"></div><p class="pm-panel-note">페이지 제목을 클릭하면 새 창에서 열립니다.</p>
    </section>
    <section class="pm-panel">
      ${title('bot','봇 접속')}<div id="pm-bots"></div>
      <p class="pm-panel-note">방문자 유형 필터와 무관하게 봇 접속을 집계합니다. 자바스크립트를 실행하지 않는 크롤러는 추적 스크립트로 집계할 수 없습니다.</p>
    </section>
    <section class="pm-panel">
      ${title('target','이벤트 (전환)')}
      <div class="pm-controls">${segments('event_category','이벤트 구분',categories)}<input type="search" id="pm-event-filter" aria-label="이벤트명·페이지 제목 검색" placeholder="이벤트명·페이지 제목 검색">${reset('events')}</div>
      <div id="pm-events"></div><p class="pm-panel-note">내부 링크는 도착 페이지 제목으로 표시됩니다. 이벤트를 펼치면 발생한 페이지의 제목과 주소를 확인할 수 있습니다.</p>
    </section>
    <section class="pm-panel">
      ${title('list','최근 방문 세션')}
      <form id="pm-session-filters" class="pm-controls" aria-label="최근 방문 세션 필터">
        ${sessionSelect('device','기기')}${sessionSelect('os','OS')}${sessionSelect('browser','브라우저')}${sessionSelect('source','유입경로')}
        <input type="search" name="session_search" aria-label="랜딩 페이지 · IP 검색" placeholder="랜딩 페이지 · IP 검색">${reset('sessions')}
        <span id="pm-session-total" class="pm-note" aria-live="polite"></span>
      </form>
      <div id="pm-sessions"></div><div class="pm-pagination" id="pm-session-pages"></div>
      <p class="pm-panel-note">시작 시각을 클릭하면 세션별 이동 경로를 확인할 수 있습니다. 접속 IP를 클릭하면 목록에서 해당 IP만 표시합니다. 회선 배지는 서버가 역DNS로 확인한 경우 표시됩니다.</p>
    </section>
    <details class="pm-panel pm-campaign-panel"><summary>UTM 캠페인</summary><div id="pm-campaigns"></div></details>
  </div><script type="module" src="/page-manager/statistics.js?v=1.2.0-clinic.14"></script>`;
}

export function sitesPage(sites, env, config) {
 const form = (site = {id:'', name:'', domains:[], active:true}) => {
  const automatic = site.automaticDomains?.length > 0;
  const manualLabel = automatic ? '추가 허용 도메인 (선택)' : '허용 도메인 (한 줄에 하나)';
  const manualDomains = site.domains.filter(domain => !site.automaticDomains?.includes(domain));
  return `<form action="/api/statistics/sites" method="post" class="pm-site-form">
    <input type="hidden" name="csrf" value="${esc(env.CSRF_TOKEN)}">
    <label>사이트 ID<input name="id" value="${esc(site.id)}" pattern="[a-z][a-z0-9_-]{1,39}" minlength="2" maxlength="40" required ${site.id?'readonly':''}></label>
    <label>사이트명<input name="name" value="${esc(site.name)}" maxlength="100" required></label>
    <label>${manualLabel}<textarea name="domains" rows="3" placeholder="clinic-site.kr&#10;www.clinic-site.kr" ${automatic?'':'required'}>${esc(manualDomains.join('\n'))}</textarea></label>
    <label class="pm-check"><input type="checkbox" name="active" value="yes" ${site.active?'checked':''}> 방문 수집 활성화</label>
    <button class="btn" type="submit">${site.id?'설정 저장':'사이트 등록'}</button>
  </form>`;
 };
 let origin;
 try { origin = new URL(env.SITE_URL).origin; } catch { origin = 'https://관리자도메인'; }
 const tracker = site => {
  const address = site.automaticOrigins?.[0] || origin;
  return esc(`<script defer src="${address}/page-manager/tracker.js" data-site-id="${site.id}"></script>`);
 };
 return `<div class="pm-stats">
  <div class="pm-title"><div><h1>통계 사이트 관리</h1><p>기본 사이트의 수집 주소를 자동으로 연결합니다.</p></div><a class="btn" href="/admin/statistics/">방문통계 보기</a></div>
  ${sites.length?'':'<p class="pm-empty">수집할 사이트를 등록해 주세요.</p>'}
  ${sites.map(site => `<section class="pm-panel"><h2>${esc(site.name)}</h2>
    ${site.automaticDomains?.length ? `<aside class="pm-auto-site" aria-label="자동 수집 설정">
      <strong>${site.active ? '자동 수집 사용' : '자동 수집 일시 중지'}</strong>
      <p>자동 허용 주소 ${site.automaticDomains.map(domain=>`<code>${esc(domain)}</code>`).join(' · ')}</p>
    </aside>` : ''}
    ${form(site)}
    <details class="pm-tracker-code"><summary>홈페이지 설치 코드</summary><pre class="pm-code"><code>${tracker(site)}</code></pre></details>
  </section>`).join('')}
  <section class="pm-panel"><h2>새 사이트 등록</h2>${form()}</section>
  <section class="pm-panel"><h2>클릭 이벤트 연결</h2><pre class="pm-code"><code>${esc('<a href="tel:전화번호" data-track-event="전화 버튼 클릭">전화문의</a>')}</code></pre><p>스크롤 25·50·75·90%는 자동 수집됩니다. 관리자 화면은 수집에서 제외됩니다.</p><p>로그인한 관리자만 통계를 조회할 수 있습니다. Vercel에서는 플랫폼의 접속 IP 헤더를 사용합니다.</p><p>기본 사이트 ID <code>${esc(config.id)}</code></p></section>
 </div>`;
}
export function sessionPage(){return `<div class="pm-stats" id="pm-session"><div class="pm-title"><div><h1>방문 세션 상세</h1><p>유입부터 페이지 이동과 이벤트까지 확인합니다.</p></div><a class="btn" href="/admin/statistics/" id="pm-back">방문통계로 돌아가기</a></div><div id="pm-error" class="pm-error" role="alert" hidden></div><section class="pm-panel"><h2>접속 정보</h2><dl id="pm-session-info" class="pm-info"><dt>조회 상태</dt><dd>불러오는 중입니다.</dd></dl></section><section class="pm-panel"><h2>페이지 이동 경로</h2><div id="pm-timeline"></div></section></div><script type="module" src="/page-manager/statistics.js?v=1.2.0-clinic.14"></script>`;}
