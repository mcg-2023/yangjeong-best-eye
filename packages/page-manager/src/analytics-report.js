import {isIP} from 'node:net';

const hour = 3600000;
const day = 24 * hour;
const siteKey = (row, field) => row.siteId + ':' + row[field];
const percent = (count, total) => Math.round(count / total * 1000) / 10;
const normalize = value => String(value ?? '').toLowerCase();
const byCount = (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko');
const halfRead = '스크롤 절반만 읽음';
const readToEnd = '스크롤 끝까지 읽음';
const scrollOrder = new Map([[halfRead, 0], [readToEnd, 1]]);

export function normalizeScrollEvent(hit) {
  if (hit.kind !== 'event' || hit.eventCategory !== 'scroll') return hit;
  switch (hit.eventName) {
    case '스크롤 25%':
    case '스크롤 75%':
      return null;
    case '스크롤 50%':
    case '글 절반 읽음':
      return {...hit, eventName: halfRead};
    case '스크롤 90%':
    case '글 끝까지 읽음':
      return {...hit, eventName: readToEnd};
    default:
      return hit;
  }
}

function group(items, key) {
  const counts = new Map();
  for (const item of items) {
    const name = key(item) || '기타';
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts].map(([name, count]) => ({name, count})).sort(byCount);
}

function summarizePages(sessions, query, titleSuffix) {
  const groups = new Map();
  for (const session of sessions) {
    for (const view of session.views) {
      let page = groups.get(view.pageUrl);
      if (!page) {
        page = {name: view.pageUrl, title: '', titleAt: '', count: 0, ids: new Set(), timed: 0, totalSeconds: 0, entrances: 0, bounces: 0};
        groups.set(view.pageUrl, page);
      }
      const capturedTitle = typeof view.title === 'string' ? view.title.trim() : '';
      const title = titleSuffix && capturedTitle.endsWith(titleSuffix)
        ? capturedTitle.slice(0, -titleSuffix.length).trim() : capturedTitle;
      if (title && view.createdAt >= page.titleAt) {
        page.title = title;
        page.titleAt = view.createdAt;
      }
      page.count++;
      page.ids.add(siteKey(view, 'visitorId'));
      if (view.seconds != null) {
        page.timed++;
        page.totalSeconds += view.seconds;
      }
      if (view.pageViewId === session.first.pageViewId) {
        page.entrances++;
        if (session.pageCount === 1) page.bounces++;
      }
    }
  }
  return [...groups.values()].filter(page => !query ||
    normalize(page.name).includes(query) || normalize(page.title).includes(query)).map(page => ({
    name: page.name, title: page.title, count: page.count, visitors: page.ids.size,
    avgDurationSeconds: page.timed ? Math.round(page.totalSeconds / page.timed) : null,
    entranceBounceRate: page.entrances ? percent(page.bounces, page.entrances) : null,
  })).sort(byCount);
}

function summarizeEvents(hits, query) {
  const groups = new Map();
  for (const recorded of hits) {
    const hit = normalizeScrollEvent(recorded);
    if (!hit?.eventName || !normalize(hit.eventName).includes(query)) continue;
    const category = hit.eventCategory || 'click';
    const key = JSON.stringify([category, hit.eventName]);
    if (!groups.has(key)) groups.set(key, {name: hit.eventName, category, hits: []});
    groups.get(key).hits.push(hit);
  }
  return [...groups.values()].map(({name, category, hits: matches}) => {
    const pages = new Map();
    for (const hit of matches) {
      const page = pages.get(hit.pageUrl) || {name: hit.pageUrl, count: 0, ids: new Set(), lastAt: ''};
      page.count++;
      page.ids.add(siteKey(hit, 'visitorId'));
      if (hit.createdAt > page.lastAt) page.lastAt = hit.createdAt;
      pages.set(hit.pageUrl, page);
    }
    return {
      name, category, count: matches.length,
      visitors: new Set(matches.map(hit => siteKey(hit, 'visitorId'))).size,
      pages: [...pages.values()].map(({ids, ...page}) => ({...page, visitors: ids.size})).sort(byCount),
    };
  }).sort((a, b) => {
    const order = {conversion: 0, click: 1, scroll: 2};
    const categoryOrder = (order[a.category] ?? 3) - (order[b.category] ?? 3);
    if (a.category === 'scroll' && b.category === 'scroll') {
      return (scrollOrder.get(a.name) ?? scrollOrder.size) - (scrollOrder.get(b.name) ?? scrollOrder.size) ||
        a.name.localeCompare(b.name, 'ko', {numeric: true});
    }
    return categoryOrder || byCount(a,b);
  });
}

function trendRows(views, range) {
  const start = Date.parse(range.start), end = Date.parse(range.end);
  const hourly = end - start === day;
  const step = hourly ? hour : day;
  const buckets = Array.from({length: Math.ceil((end - start) / step)}, (_, index) => ({
    date: hourly ? String(index).padStart(2, '0') + '시' : new Date(start + index * step + 9 * hour).toISOString().slice(0, 10),
    ids: new Set(), pageViews: 0,
  }));
  for (const view of views) {
    const bucket = buckets[Math.floor((Date.parse(view.createdAt) - start) / step)];
    if (!bucket) continue;
    bucket.ids.add(siteKey(view, 'visitorId'));
    bucket.pageViews++;
  }
  return buckets.map(({date, ids, pageViews}) => ({date, visitors: ids.size, pageViews}));
}

export function aggregate(hits, firstSeen, range, {
  visitorType = 'human', page = '', event = '', sessionPage = 1, sessionFilters = {}, pageTitleSuffix = '',
} = {}) {
  const allSessions = new Map();
  const durations = new Map();
  const inRange = hit => hit.createdAt >= range.start && hit.createdAt < range.end;
  for (const hit of hits) {
    if (hit.kind === 'end') {
      const key = siteKey(hit, 'pageViewId');
      durations.set(key, Math.max(durations.get(key) ?? 0, hit.duration || 0));
    }
    if (hit.kind !== 'pageview') continue;
    const key = siteKey(hit, 'sessionId');
    const session = allSessions.get(key) || {first: hit, pages: []};
    session.pages.push(hit);
    if (hit.createdAt < session.first.createdAt) session.first = hit;
    allSessions.set(key, session);
  }

  const sessions = [];
  const included = new Set();
  const visitors = new Set();
  for (const [key, session] of allSessions) {
    const first = session.first;
    if (visitorType !== 'all' && Boolean(first.isBot) !== (visitorType === 'bot')) continue;
    const views = session.pages.filter(inRange).map(view => ({...view, seconds: durations.get(siteKey(view, 'pageViewId')) ?? null}));
    if (!views.length) continue;
    const {siteId, sessionId, visitorId, createdAt, ip, source, device, os, browser, bot, isBot, utm} = first;
    const durationSeconds = session.pages.reduce((sum, hit) => sum + (durations.get(siteKey(hit, 'pageViewId')) ?? 0), 0);
    sessions.push({
      first, views, pageCount: session.pages.length,
      row: {siteId, sessionId, visitorId, createdAt, ip, source, device, os, browser, bot, isBot: Boolean(isBot), utm,
        landingPage: first.landingPage || first.pageUrl, pageViews: views.length, durationSeconds},
    });
    visitors.add(siteKey(first, 'visitorId'));
    included.add(key);
  }

  const views = sessions.flatMap(session => session.views);
  const measured = views.filter(view => view.seconds != null);
  const events = hits.filter(hit => hit.kind === 'event' && inRange(hit) && included.has(siteKey(hit, 'sessionId')));
  const rows = sessions.map(session => session.row);
  const search = normalize(sessionFilters.search).trim();
  const exactIp = isIP(search);
  const filtered = rows.filter(row => {
    if (['device', 'os', 'browser', 'source'].some(key => sessionFilters[key] && row[key] !== sessionFilters[key])) return false;
    return !search || (exactIp ? normalize(row.ip) === search :
      normalize(row.landingPage).includes(search) || normalize(row.ip).includes(search));
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.sessionId.localeCompare(b.sessionId));
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const selectedPage = Math.max(1, Math.min(pages, Number.parseInt(sessionPage, 10) || 1));
  const newVisitors = [...visitors].filter(key => Date.parse(firstSeen[key]) >= Date.parse(range.start) && Date.parse(firstSeen[key]) < Date.parse(range.end)).length;
  const bots = [...allSessions.values()].filter(session => session.first.isBot && session.pages.some(inRange));

  return {
    range,
    overview: {
      visitors: visitors.size, sessions: sessions.length, pageViews: views.length, newVisitors,
      returningVisitors: visitors.size - newVisitors,
      bounceRate: sessions.length ? percent(sessions.filter(session => session.pageCount === 1).length, sessions.length) : 0,
      avgDurationSeconds: measured.length ? Math.round(measured.reduce((sum, view) => sum + view.seconds, 0) / measured.length) : null,
    },
    trend: trendRows(views, range),
    pages: summarizePages(sessions, normalize(page).trim(), pageTitleSuffix),
    events: summarizeEvents(events, normalize(event).trim()),
    referrers: group(rows, row => row.source),
    devices: group(rows, row => row.device),
    os: group(rows, row => row.os),
    browsers: group(rows, row => row.browser),
    bots: group(bots, session => session.first.bot || '기타 봇'),
    campaigns: group(rows.filter(row => Object.values(row.utm || {}).some(Boolean)), row =>
      [row.utm.source, row.utm.medium, row.utm.campaign].filter(Boolean).join(' / ')),
    sessions: filtered.slice((selectedPage - 1) * 20, selectedPage * 20),
    pagination: {page: selectedPage, pages, total: filtered.length},
  };
}
