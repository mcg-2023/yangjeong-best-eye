/* Page Manager visitor analytics. No secrets are embedded in this public script. */
(function () {
  'use strict';
  var script = document.currentScript;
  if (!script || navigator.doNotTrack === '1' || /^\/(admin|api)(\/|$)/.test(location.pathname)) return;
  var site = script.getAttribute('data-site-id');
  if (!site || !/^[a-z][a-z0-9_-]{1,39}$/.test(site)) return;
  window.__pmTrackers = window.__pmTrackers || {};
  if (window.__pmTrackers[site]) return;
  window.__pmTrackers[site] = true;
  var endpoint = new URL('/api/public/track?site_id=' + encodeURIComponent(site), script.src).href;
  var prefix = '_pm_' + site + '_', memory = {}, current;
  var scrollMilestones = [[50, '스크롤 절반만 읽음'], [90, '스크롤 끝까지 읽음']];
  function uuid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var n = Math.random() * 16 | 0; return (c === 'x' ? n : (n & 3 | 8)).toString(16); }); }
  function get(kind, key) { try { return window[kind].getItem(prefix + key) || memory[key]; } catch (_) { return memory[key]; } }
  function set(kind, key, value) { memory[key] = value; try { window[kind].setItem(prefix + key, value); } catch (_) {} }
  var visitor = get('localStorage', 'visitor') || uuid(); set('localStorage', 'visitor', visitor);
  function clean(value, page) {
    try {
      var url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) return '';
      var params = new URLSearchParams();
      if (page) ['tag', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (key) {
        var value = url.searchParams.get(key);
        if (value) params.set(key, value.slice(0, 150));
      });
      return url.origin + url.pathname + (params.toString() ? '?' + params : '');
    } catch (_) { return ''; }
  }
  function session() {
    var now = Date.now(), value;
    try { value = JSON.parse(get('sessionStorage', 'session') || 'null'); } catch (_) {}
    if (!value || now - value.last > 1800000) {
      var query = new URLSearchParams(location.search), utm = {};
      ['source', 'medium', 'campaign', 'term', 'content'].forEach(function (k) { utm[k] = query.get('utm_' + k) || ''; });
      value = { id: uuid(), landing: clean(location.href, true), referrer: clean(document.referrer), utm: utm };
    }
    value.last = now; set('sessionStorage', 'session', JSON.stringify(value)); return value;
  }
  function send(kind, extra) {
    if (!current) return;
    var body = Object.assign({ kind: kind, hitId: uuid(), visitorId: visitor, sessionId: current.session.id, pageViewId: current.id, pageUrl: current.url, title: current.title, landingPage: current.session.landing, referrer: current.session.referrer, utm: current.session.utm, automation: navigator.webdriver === true }, extra || {});
    var data = JSON.stringify(body);
    try { if (navigator.sendBeacon && navigator.sendBeacon(endpoint, new Blob([data], { type: 'application/json' }))) return; } catch (_) {}
    try { fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: data, keepalive: true, credentials: 'omit' }).catch(function () {}); } catch (_) {}
  }
  function checkpoint() {
    if (!current) return;
    if (current.visibleSince) { current.elapsed += Date.now() - current.visibleSince; current.visibleSince = document.visibilityState === 'hidden' ? 0 : Date.now(); }
    send('end', { duration: Math.round(current.elapsed / 1000) });
  }
  function start() {
    if (/^\/(admin|api)(\/|$)/.test(location.pathname)) { current = null; return; }
    current = { id: uuid(), session: session(), url: clean(location.href, true), title: document.title, elapsed: 0, visibleSince: document.visibilityState === 'hidden' ? 0 : Date.now(), scroll: {} };
    send('pageview');
  }
  function ensure() { var s = session(); if (!current || s.id !== current.session.id) { checkpoint(); start(); } }
  function trackEvent(name, category, value) { ensure(); if (name) send('event', { eventName: String(name), eventCategory: String(category || 'click'), eventValue: value == null ? '' : String(value) }); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') checkpoint(); else { ensure(); if (current) current.visibleSince = Date.now(); } });
  window.addEventListener('pagehide', function () { checkpoint(); if (current) current.visibleSince = 0; });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { ensure(); if (current) current.visibleSince = Date.now(); } });
  window.setInterval(function () { if (document.visibilityState !== 'hidden') { ensure(); checkpoint(); } }, 30000);
  var channels = [
    ['booking.naver.com', '네이버예약 클릭'],
    ['blog.naver.com', '네이버 블로그 클릭'],
    ['place.naver.com', '네이버지도 클릭'],
    ['map.naver.com', '네이버지도 클릭'],
    ['naver.me', '네이버 바로가기 클릭'],
    ['map.kakao.com', '카카오맵 클릭'],
    ['kko.to', '카카오 바로가기 클릭'],
    ['pf.kakao.com', '카카오문의'],
    ['open.kakao.com', '카카오문의'],
    ['kakao.link', '카카오문의'],
    ['instagram.com', '인스타그램 클릭'],
    ['youtube.com', '유튜브 클릭'],
    ['youtu.be', '유튜브 클릭'],
    ['daangn.com', '당근마켓 클릭'],
    ['ylas-clinic.com', '공식 홈페이지 클릭']
  ];
  function recordLink(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    var target = event.target;
    if (!target || !target.closest || /^\/(admin|api)(\/|$)/.test(location.pathname)) return;
    var custom = target.closest('[data-track-event]');
    if (custom && custom.dataset.trackEvent) {
      trackEvent(custom.dataset.trackEvent, custom.dataset.trackCategory, custom.dataset.trackValue);
      return;
    }
    var anchor = target.closest('a[href], area[href]');
    if (!anchor) return;
    var href = anchor.getAttribute('href').trim();
    if (!href || href[0] === '#') return;
    var url;
    try { url = new URL(href, document.baseURI); } catch (_) { return; }
    if (url.protocol === 'tel:') return trackEvent('전화문의', 'click');
    if (url.protocol === 'sms:') return trackEvent('문자 문의', 'click');
    if (url.protocol === 'mailto:') return trackEvent('이메일 클릭', 'click');
    if (url.protocol === 'kakaotalk:') return trackEvent('카카오문의', 'click');
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return;
    var internal = url.origin === location.origin;
    if (internal && /^\/(admin|api)(\/|$)/.test(url.pathname)) return;
    if (internal && url.pathname === location.pathname && url.search === location.search && url.hash) return;
    var channel = channels.find(function (entry) {
      return url.hostname === entry[0] || url.hostname.endsWith('.' + entry[0]);
    });
    var name = internal ? '내부 링크 클릭 · ' + url.pathname : '외부 링크 클릭 · ' + url.hostname + url.pathname;
    if (channel) name = channel[1];
    if (internal && !channel) {
      var heading = anchor.querySelector('h1,h2,h3,h4,[data-post-title]');
      var label = heading && heading.textContent || anchor.getAttribute('title') || anchor.getAttribute('aria-label') || '';
      ensure();
      send('event', {eventName:name, eventCategory:'click', eventValue:clean(url.href), linkTitle:label.trim().replace(/\s+/g,' ').slice(0,150)});
    } else trackEvent(name, 'click', clean(url.href));
  }
  document.addEventListener('click', recordLink, true);
  document.addEventListener('auxclick', recordLink, true);
  var scrollPending = false;
  window.addEventListener('scroll', function () {
    if (scrollPending) return;
    scrollPending = true;
    window.setTimeout(function () {
      scrollPending = false;
      ensure();
      if (!current) return;
      var size = document.documentElement.scrollHeight - innerHeight;
      if (size <= 0) return;
      var depth = scrollY / size * 100;
      scrollMilestones.forEach(function (milestone) {
        var threshold = milestone[0];
        if (depth >= threshold && !current.scroll[threshold]) {
          current.scroll[threshold] = true;
          trackEvent(milestone[1], 'scroll', threshold);
        }
      });
    }, 200);
  }, { passive: true });
  function changed() { if (!current || clean(location.href, true) !== current.url) { checkpoint(); start(); } }
  ['pushState', 'replaceState'].forEach(function (method) { var original = history[method]; history[method] = function () { var result = original.apply(this, arguments); changed(); return result; }; });
  window.addEventListener('popstate', changed);
  window.PageManagerTracker = { trackEvent: trackEvent };
  window.GUTracker = window.PageManagerTracker;
  start();
})();
