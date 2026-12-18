import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

test('tracker sends one scroll event per page at 50% and 90%', async () => {
  const source = await readFile(new URL('../src/tracker.js', import.meta.url), 'utf8');
  const listeners = new Map();
  const requests = [];
  const location = new URL('https://clinic.test/articles/first/');
  const context = {
    URL, URLSearchParams, location,
    crypto: { randomUUID }, navigator: {}, innerHeight: 600, scrollY: 0,
    document: {
      currentScript: { src: 'https://clinic.test/page-manager/tracker.js', getAttribute: () => 'clinic' },
      documentElement: { scrollHeight: 1600 }, title: '테스트 게시글', addEventListener() {},
    },
    history: { pushState: (_, __, path) => { location.pathname = path; }, replaceState() {} },
    addEventListener: (event, callback) => listeners.set(event, callback),
    setTimeout: fn => fn(), setInterval() {},
    fetch: async (_, {body}) => { requests.push(JSON.parse(body)); },
  };
  context.window = context;
  runInNewContext(source, context);
  const scroll = y => { context.scrollY = y; listeners.get('scroll')(); };
  const names = () => requests.filter(hit => hit.eventCategory === 'scroll')
    .map(hit => [hit.eventName, hit.eventValue]);
  scroll(250);
  scroll(499);
  assert.deepEqual(names(), []);
  scroll(500);
  scroll(750);
  scroll(899);
  assert.deepEqual(names(), [['스크롤 절반만 읽음', '50']]);
  scroll(900);
  scroll(1000);
  assert.deepEqual(names(), [['스크롤 절반만 읽음', '50'], ['스크롤 끝까지 읽음', '90']]);
  context.history.pushState(null, '', '/articles/second/');
  scroll(900);
  assert.deepEqual(requests.filter(hit => hit.eventCategory === 'scroll' && hit.pageUrl.endsWith('/second/'))
    .map(hit => hit.eventValue), ['50', '90']);
});
