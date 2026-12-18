const $=selector=>document.querySelector(selector);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=value=>Number(value||0).toLocaleString('ko-KR');
const duration=value=>value==null?'—':(value>=60?Math.floor(value/60)+'분 '+value%60+'초':value+'초');
const stamp=value=>new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
const link=(url,label)=>{try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))throw 0;return `<a href="${escape(u.href)}" target="_blank" rel="noopener noreferrer">${escape(label||u.pathname)}</a>`;}catch{return escape(label||url||'—');}};
const empty=message=>`<p class="pm-empty">${escape(message||'선택한 기간에 기록이 없습니다.')}</p>`;
async function get(url,signal){const response=await fetch(url,{credentials:'same-origin',cache:'no-store',signal});let result;try{result=await response.json();}catch{throw new Error('통계 응답을 처리하지 못했습니다. 새로고침해주세요.');}if(!response.ok)throw new Error(result.error?.message||result.error||'통계를 불러오지 못했습니다.');return result.data;}

function chart(rows) {
  if (!rows.length) return empty();
  const clientWidth = $('#pm-trend').clientWidth;
  const width = Math.max(270, clientWidth);
  const height = width < 500 ? 224 : 326;
  const left = 34, right = width - 16, top = 20, bottom = height - 30;
  const max = Math.max(1, ...rows.map(row => row.visitors));
  const step = Math.max(1, Math.ceil(max / 4));
  const ceiling = Math.ceil(max / step) * step;
  const y = count => bottom - count / ceiling * (bottom - top);
  const points = rows.map((row, i) => [left + i * (right - left) / Math.max(1, rows.length - 1), y(row.visitors)]);
  const grid = Array.from({length: ceiling / step + 1}, (_, i) => {
    const value = i * step;
    return `<line x1="${left}" x2="${right}" y1="${y(value)}" y2="${y(value)}"/><text x="${left - 10}" y="${y(value) + 4}" text-anchor="end">${value}</text>`;
  }).join('');
  const stride = Math.max(1, Math.ceil(rows.length / Math.max(2, width / 37)));
  const axes = rows.map((row, i) => i % stride === 0 || i === rows.length - 1 ?
    `<text x="${points[i][0]}" y="${height - 7}" text-anchor="middle">${escape(row.date.length === 10 ? row.date.slice(5) : row.date)}</text>` : '').join('');
  const line = points.slice(1).reduce((path, [x, v], i) => {
    const [previousX, previousY] = points[i];
    const middle = (previousX + x) / 2;
    return `${path} C ${middle},${previousY} ${middle},${v} ${x},${v}`;
  }, `M ${points[0].join(',')}`);
  const pointsMarkup = points.map(([x, value], i) => `<circle cx="${x}" cy="${value}" r="7" class="pm-chart-point"><title>${escape(rows[i].date)} · 방문자 ${number(rows[i].visitors)}명 · 페이지뷰 ${number(rows[i].pageViews)}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="방문자 추이"><g class="pm-chart-grid">${grid}</g>
    <path class="pm-chart-area" d="${line} L ${points.at(-1)[0]},${bottom} L ${left},${bottom} Z"/><path class="pm-chart-line" d="${line}"/>${axes}${pointsMarkup}</svg>
    <details><summary>추이 수치 보기</summary>${table(['시간 · 날짜','방문자','페이지뷰'], rows.map(row => [escape(row.date), number(row.visitors), number(row.pageViews)]), [1, 2])}</details>`;
}

function table(headers, rows, numeric = [], className = '') {
  if (!rows.length) return empty();
  const cellClass = i => numeric.includes(i) ? ' class="num"' : '';
  return `<div class="pm-table-wrap"><table class="pm-table ${className}"><thead><tr>${headers.map((name, i) =>
    `<th scope="col"${cellClass(i)}>${escape(name)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => {
      const cells = Array.isArray(row) ? row : row.cells;
      return `<tr${row.detail ? ` data-session-href="${escape(row.detail)}"` : ''}>${cells.map((cell, i) =>
        `<td${cellClass(i)}>${cell}</td>`).join('')}</tr>${row.expanded || ''}`;
    }).join('')}</tbody></table></div>`;
}

function breakdown(items) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (!total) return empty();
  return `<ul class="pm-breakdown">${items.map(item => {
    const percentage = Math.round(item.count / total * 100);
    return `<li><span>${escape(item.name)}</span><meter min="0" max="${total}" value="${item.count}" aria-label="${escape(item.name)} ${percentage}%"></meter><span class="num">${number(item.count)} (${percentage}%)</span></li>`;
  }).join('')}</ul>`;
}

const searchText = value => String(value ?? '').trim().toLowerCase();
const searchURL = value => {
  try { return decodeURIComponent(value).toLowerCase(); } catch { return searchText(value); }
};
const categoryLabels = {conversion: '전환', click: '클릭', scroll: '스크롤'};
const rate = value => value == null ? '—' : value + '%';
const urlCell = (url, label = url) => `<span class="pm-url" title="${escape(label === url ? url : `${label}\n${url}`)}">${link(url, label)}</span>`;
const shortStamp = value => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul', dateStyle:'short', timeStyle:'short'}).format(new Date(value));

if ($('#pm-statistics')) {
  const dashboard = $('#pm-statistics');
  const filters = $('#pm-filters');
  const sessions = $('#pm-session-filters');
  const initial = new URLSearchParams(location.search);
  const periodInput = filters.elements.namedItem('period');
  const visitorInput = filters.elements.namedItem('visitor_type');
  const start = filters.elements.namedItem('start');
  const end = filters.elements.namedItem('end');
  const panelSearch = $('#pm-page-filter');
  const eventSearch = $('#pm-event-filter');
  const sort = $('#pm-page-sort');
  const sessionSearch = sessions.elements.namedItem('session_search');
  let controller, data, lastFetch = false, sessionPage = Number(initial.get('session_page')) || 1;
  let eventCategory = 'all', openedEvent = '', searchTimer;

  function choice(name, value) {
    const buttons = [...dashboard.querySelectorAll(`[data-choice="${name}"]`)];
    if (!buttons.some(button => button.dataset.value === value)) return false;
    for (const button of buttons) button.setAttribute('aria-pressed', button.dataset.value === value);
    return true;
  }

  function selectPeriod(value) {
    if (choice('period', value)) periodInput.value = value;
    start.required = end.required = periodInput.value === 'custom';
  }

  selectPeriod(initial.get('period') || 'today');
  if (choice('visitor_type', initial.get('visitor_type'))) visitorInput.value = initial.get('visitor_type');
  start.value = initial.get('start') || '';
  end.value = initial.get('end') || '';
  sessionSearch.value = initial.get('session_search') || '';
  for (const select of sessions.querySelectorAll('select')) {
    const value = initial.get(select.name);
    if (value) select.add(new Option(value, value, true, true));
  }

  function renderPages() {
    const query = searchText(panelSearch.value);
    const key = sort.value;
    const pages = data.pages.filter(page =>
      searchText(page.title).includes(query) || searchText(page.name).includes(query) || searchURL(page.name).includes(query));
    pages.sort((a,b) => (b[key] ?? -1) - (a[key] ?? -1) || b.count - a.count || a.name.localeCompare(b.name));
    const rows = pages.map(page => [
      urlCell(page.name, page.title || page.name), number(page.count), number(page.visitors),
      duration(page.avgDurationSeconds), rate(page.entranceBounceRate),
    ]);
    const headers = ['페이지','조회수','순방문자','평균 체류시간','이탈률'];
    $('#pm-pages').innerHTML = table(headers, rows.slice(0, 20), [1,2,3,4], 'pm-pages-table') +
      (rows.length > 20 ? `<details class="pm-rest"><summary>나머지 ${number(rows.length - 20)}개 페이지</summary>${table(headers, rows.slice(20), [1,2,3,4], 'pm-pages-table')}</details>` : '');
  }

  function renderEvents(focusKey = '') {
    const query = searchText(eventSearch.value);
    const events = data.events.filter(event =>
      (eventCategory === 'all' || event.category === eventCategory) && (!query || [event.name,event.title,event.destination,...event.pages.flatMap(p=>[p.title,p.name])]
        .some(value=>searchText(value).includes(query) || searchURL(value||'').includes(query))));
    const rows = events.map((event, index) => {
      const key = JSON.stringify([event.category,event.name,event.destination]);
      const open = openedEvent === key;
      const details = open ? table(['페이지 제목 · 주소','발생 수','방문자 수','마지막 발생'], event.pages.map(page =>
        [page.title ? '<div class="pm-event-source">'+urlCell(page.name,page.title)+'<small>'+urlCell(page.name)+'</small></div>' : urlCell(page.name), number(page.count), number(page.visitors), escape(shortStamp(page.lastAt))]), [1,2], 'pm-event-pages') : '';
      const label = categoryLabels[event.category] || event.category;
      return {
        cells: [
          `<button type="button" class="pm-event-button" data-event-key="${escape(key)}" aria-expanded="${open}"${open ? ` aria-controls="pm-event-detail-${index}"` : ''}><span aria-hidden="true">${open ? '▾' : '▸'}</span>${escape(event.title || event.name)}</button>${event.title ? '<small class="pm-destination">'+urlCell(event.destination)+'</small>' : ''}`,
          event.category === 'conversion' ? `<span class="pm-badge pm-human">${escape(label)}</span>` : escape(label),
          number(event.count), number(event.visitors),
        ],
        expanded: open ? `<tr id="pm-event-detail-${index}" class="pm-expanded"><td colspan="4">${details}</td></tr>` : '',
      };
    });
    $('#pm-events').innerHTML = table(['이벤트','구분','발생 수','방문자 수'], rows, [2,3], 'pm-events-table');
    if (focusKey) [...$('#pm-events').querySelectorAll('[data-event-key]')]
      .find(button => button.dataset.eventKey === focusKey)?.focus();
  }

  function sessionUrl(session) {
    return '/admin/statistics/session/?' + new URLSearchParams({
      site: session.siteId, session: session.sessionId, back: location.search,
    });
  }

  function syncSessionControls() {
    for (const [key, values] of [['device',data.devices],['os',data.os],['browser',data.browsers],['source',data.referrers]]) {
      const select = sessions.elements.namedItem('session_' + key);
      const current = select.value;
      const choices = new Set(values.map(item => item.name));
      if (current) choices.add(current);
      select.replaceChildren(new Option(select.dataset.placeholder, ''), ...[...choices].map(value => new Option(value, value)));
      select.value = current;
    }
  }

  function renderSessions() {
    syncSessionControls();
    const rows = data.sessions.map(session => {
      const href = sessionUrl(session);
      return {
        detail: href,
        cells: [
          `<a href="${escape(href)}" title="세션 상세 보기">${escape(shortStamp(session.createdAt))}</a>`,
          `<span class="pm-badge ${session.isBot ? 'pm-bot' : 'pm-human'}" title="${escape(session.bot || '')}">${session.isBot ? '봇' : '사람'}</span>`,
          escape(session.source), escape(session.device), escape(session.os), escape(session.browser),
          number(session.pageViews),
          session.ip ? `<button type="button" class="pm-ip" data-ip="${escape(session.ip)}" title="이 IP로 필터">${escape(session.ip)}</button><span class="pm-network" data-network-ip="${escape(session.ip)}"></span>` : '—',
          urlCell(session.landingPage),
        ],
      };
    });
    $('#pm-sessions').innerHTML = table(['시작 시각','유형','유입경로','기기','OS','브라우저','페이지뷰','접속 IP','랜딩 페이지'], rows, [6], 'pm-sessions-table');
    const page = data.pagination;
    sessionPage = page.page;
    $('#pm-session-total').textContent = '총 ' + number(page.total) + '건';
    $('#pm-session-pages').innerHTML = page.pages > 1 ? `<button type="button" class="btn" data-page="${page.page - 1}" ${page.page <= 1 ? 'disabled' : ''}>이전</button><span>${page.page} / ${page.pages}</span><button type="button" class="btn" data-page="${page.page + 1}" ${page.page >= page.pages ? 'disabled' : ''}>다음</button>` : '';
  }

  function queryParams() {
    const query = new URLSearchParams(new FormData(filters));
    if (periodInput.value !== 'custom') {
      query.delete('start');
      query.delete('end');
    }
    for (const [key, value] of new FormData(sessions)) if (value.trim()) query.set(key, value.trim());
    if (sessionPage > 1) query.set('session_page', sessionPage);
    return query;
  }

  async function showNetworks(query, signal) {
    try {
      const networks = await get('/api/statistics/session-networks?' + query, signal);
      if (signal.aborted) return;
      for (const element of $('#pm-sessions').querySelectorAll('[data-network-ip]')) {
        const network = networks[element.dataset.networkIp];
        if (!network) continue;
        for (const value of [network.label, network.verified && network.verified + ' 확인']) {
          if (!value) continue;
          const badge = document.createElement('span');
          badge.className = 'pm-badge pm-network-badge';
          badge.textContent = value;
          element.append(badge);
        }
      }
    } catch { /* Network lookup is optional and must not hide the sessions. */ }
  }

  async function load({resetPage = false} = {}) {
    clearTimeout(searchTimer);
    if (periodInput.value === 'custom' && !filters.reportValidity()) return;
    controller?.abort();
    controller = new AbortController();
    const {signal} = controller;
    if (resetPage) sessionPage = 1;
    const query = queryParams();
    dashboard.setAttribute('aria-busy', 'true');
    $('#pm-error').hidden = true;
    try {
      const result = await get('/api/statistics/overview?' + query, signal);
      if (signal.aborted) return;
      data = result;
      if (data.pagination.page === 1) query.delete('session_page');
      else query.set('session_page', data.pagination.page);
      history.replaceState(null, '', '?' + query);
      for (const element of dashboard.querySelectorAll('[data-metric]')) {
        const key = element.dataset.metric;
        const value = data.overview[key];
        element.textContent = key === 'avgDurationSeconds' ? duration(value) : key === 'bounceRate' ? rate(value) : number(value);
      }
      const status = $('#pm-finding');
      status.textContent = data.overview.sessions ? data.range.label : data.range.label + ' · 선택한 기간에 방문 기록이 없습니다.';
      status.classList.toggle('pm-sr-only', Boolean(data.overview.sessions));
      $('#pm-trend').innerHTML = chart(data.trend);
      for (const key of ['referrers','devices','os','browsers','bots']) $('#pm-' + key).innerHTML = breakdown(data[key]);
      $('#pm-campaigns').innerHTML = table(['소스 / 매체 / 캠페인','세션'], data.campaigns.map(item => [escape(item.name), number(item.count)]), [1]);
      renderPages();
      renderEvents();
      renderSessions();
      lastFetch = true;
      if (data.sessions.some(session => session.ip)) void showNetworks(query, signal);
    } catch (error) {
      if (signal.aborted) return;
      $('#pm-error').textContent = error.message;
      $('#pm-error').hidden = false;
      $('#pm-finding').classList.remove('pm-sr-only');
      $('#pm-finding').textContent = lastFetch ? '이전 조회 결과를 표시하고 있습니다.' : '기간을 선택하거나 페이지를 새로고침해 주세요.';
    } finally {
      if (!signal.aborted) dashboard.setAttribute('aria-busy', 'false');
    }
  }

  filters.addEventListener('submit', event => {
    event.preventDefault();
    if (start.value || end.value) selectPeriod('custom');
    load({resetPage:true});
  });
  $('#pm-site').addEventListener('change', () => load({resetPage:true}));
  for (const input of [start, end]) input.addEventListener('change', () => selectPeriod('custom'));
  dashboard.addEventListener('click', event => {
    const button = event.target.closest('[data-choice]');
    if (!button) return;
    const {choice: name, value} = button.dataset;
    if (name === 'period') {
      selectPeriod(value);
      if (value === 'custom') start.focus();
      else {
        start.value = end.value = '';
        load({resetPage:true});
      }
    } else if (name === 'visitor_type') {
      choice(name, value);
      visitorInput.value = value;
      load({resetPage:true});
    } else {
      choice(name, value);
      eventCategory = value;
      openedEvent = '';
      if (data) renderEvents();
    }
  });
  for (const control of [panelSearch, sort]) control.addEventListener(control === sort ? 'change' : 'input', () => {
    if (data) renderPages();
  });
  $('#pm-pages-reset').addEventListener('click', () => {
    panelSearch.value = ''; sort.value = 'count';
    if (data) renderPages();
  });
  eventSearch.addEventListener('input', () => {
    openedEvent = '';
    if (data) renderEvents();
  });
  $('#pm-events-reset').addEventListener('click', () => {
    eventCategory = 'all'; eventSearch.value = ''; openedEvent = '';
    choice('event_category','all');
    if (data) renderEvents();
  });
  $('#pm-events').addEventListener('click', event => {
    const button = event.target.closest('[data-event-key]');
    if (!button) return;
    const key = button.dataset.eventKey;
    openedEvent = openedEvent === key ? '' : key;
    renderEvents(key);
  });
  sessions.addEventListener('submit', event => {
    event.preventDefault();
    load({resetPage:true});
  });
  sessions.addEventListener('change', event => {
    if (event.target.matches('select')) load({resetPage:true});
  });
  sessionSearch.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => load({resetPage:true}), 230);
  });
  $('#pm-sessions-reset').addEventListener('click', () => {
    sessions.reset();
    sessionSearch.value = '';
    for (const select of sessions.querySelectorAll('select')) select.value = '';
    load({resetPage:true});
  });
  $('#pm-sessions').addEventListener('click', event => {
    const ip = event.target.closest('[data-ip]');
    if (ip) {
      sessionSearch.value = ip.dataset.ip;
      load({resetPage:true});
      return;
    }
    if (event.target.closest('a')) return;
    const row = event.target.closest('[data-session-href]');
    if (row && !window.getSelection()?.toString()) location.href = row.dataset.sessionHref;
  });
  $('#pm-session-pages').addEventListener('click', event => {
    const button = event.target.closest('[data-page]');
    if (!button || button.disabled) return;
    sessionPage = Number(button.dataset.page);
    load();
  });

  const trend = $('#pm-trend');
  let lastWidth = trend.clientWidth;
  new ResizeObserver(() => {
    if (trend.clientWidth === lastWidth) return;
    lastWidth = trend.clientWidth;
    if (data) trend.innerHTML = chart(data.trend);
  }).observe(trend);

  try {
    const sites = await get('/api/statistics/sites');
    const select = $('#pm-site');
    for (const site of sites) select.add(new Option(site.name + (site.active ? '' : ' (수집 중지)'), site.id));
    if (sites.some(site => site.id === initial.get('site'))) select.value = initial.get('site');
  } catch {
    $('#pm-site').title = '사이트 목록을 불러오지 못했습니다.';
  }
  await load();
}

if($('#pm-session')){
 const params=new URLSearchParams(location.search);const back=params.get('back');if(back?.startsWith('?'))$('#pm-back').href='/admin/statistics/'+back;
 try{
  const hits=await get('/api/statistics/session?'+new URLSearchParams({site:params.get('site')||'',session:params.get('session')||''}));
  const pages=hits.filter(h=>h.kind==='pageview').sort((a,b)=>a.createdAt.localeCompare(b.createdAt)),s=pages[0];if(!s)throw new Error('페이지 이동 기록이 아직 도착하지 않았습니다. 잠시 후 새로고침해주세요.');
  const fields=[['접속 시각',escape(stamp(s.createdAt))],['사이트',escape(s.siteId)],['방문자 ID',escape(s.visitorId)],['IP',escape(s.ip||'미수집')],['유입경로',escape(s.source)],['유입 URL',s.referrer?link(s.referrer,s.referrer):'직접접속'],['기기',escape(s.device+' · '+s.os+' · '+s.browser)],['봇',escape(s.bot||'사람으로 추정')],['UTM',escape(Object.entries(s.utm||{}).filter(([,v])=>v).map(([k,v])=>k+': '+v).join(' / ')||'없음')]];
  $('#pm-session-info').innerHTML=fields.map(([name,value])=>`<dt>${name}</dt><dd>${value}</dd>`).join('');
  $('#pm-timeline').innerHTML=`<ol class="pm-timeline">${pages.map(p=>{const ends=hits.filter(h=>h.kind==='end'&&h.pageViewId===p.pageViewId),seconds=ends.length?Math.max(...ends.map(e=>e.duration)):null,events=hits.filter(h=>h.kind==='event'&&h.pageViewId===p.pageViewId);return `<li><div><strong>${link(p.pageUrl,p.title||p.pageUrl)}</strong><span class="num">${duration(seconds)}</span></div><small>${escape(stamp(p.createdAt))} · ${link(p.pageUrl,p.pageUrl)}</small>${events.length?`<ul>${events.map(e=>`<li>${escape(stamp(e.createdAt))} · ${escape(e.eventName)}${e.eventValue?' · '+escape(e.eventValue):''}</li>`).join('')}</ul>`:''}</li>`;}).join('')}</ol>`;
 }catch(error){$('#pm-error').textContent=error.message;$('#pm-error').hidden=false;$('#pm-session-info').innerHTML='<dt>조회 상태</dt><dd>기록을 불러오지 못했습니다.</dd>';}
}
