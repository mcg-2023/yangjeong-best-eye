import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createPageManager} from '../src/index.js';
import {createSqliteDatabase} from '../src/sqlite-database.js';
import {analyticsStore} from '../src/analytics-store.js';
import {aggregate,period,deviceInfo} from '../src/analytics.js';
import {createSupabaseDatabase} from '../src/supabase-database.js';

test('Vercel can auto-configure the trusted production domain without accepting deployment preview domains', async () => {
 const store=createSqliteDatabase();
 const production='https://clinic.vercel.app', preview='https://clinic-preview.vercel.app';
 let env={VERCEL:'1',VERCEL_ENV:'production',VERCEL_PROJECT_PRODUCTION_URL:'clinic.vercel.app'};
 const manager=createPageManager({id:'clinic'},{storage:store,environment:()=>env});
 const preflight=(url,source)=>manager.fetch(new Request(url+'/api/public/track?site_id=clinic',{
  method:'OPTIONS',headers:{origin:source,'access-control-request-method':'POST'},
 }));
 try{
  const response=await preflight(production,production);
  assert.equal(response.status,204);
  assert.equal(response.headers.get('access-control-allow-origin'),production);
  assert.equal((await preflight(preview,preview)).status,403);
  env={...env,VERCEL_ENV:'preview'};
  assert.equal((await preflight(preview,production)).status,403);
 }finally{store.close();}
});

test('automatic collection follows the local port, preserves saved settings and rejects other origins', async () => {
 const DB=createSqliteDatabase();
 const store=analyticsStore(DB);
 const manager=createPageManager({id:'clinic',siteName:'기본 사이트'},{storage:DB,localPreview:true,environment:()=>({})});
 const current='http://127.0.0.1:5199';
 const open=(path,init)=>manager.fetch(new Request(current+path,init));
 const send=source=>open('/api/public/track?site_id=clinic',{method:'POST',headers:{
  origin:source,'content-type':'application/json','user-agent':'Chrome/120'},
  body:JSON.stringify({kind:'pageview',pageUrl:source+'/',hitId:randomUUID(),pageViewId:randomUUID(),visitorId:randomUUID(),sessionId:randomUUID()})});
 try {
  assert.equal((await send(current)).status,204,'The first visit is collected with no site row');
  assert.equal(await store.site('clinic'),null,'Default settings do not write to the database');
  await store.saveSite({id:'clinic',name:'저장한 이름',domains:['127.0.0.1:5183'],active:true});
  assert.equal((await send('http://localhost:5199')).status,204);
  assert.equal((await send('http://localhost:5200')).status,403);
  assert.equal((await send('https://unapproved.example')).status,403);
  const {data:[site]}=await (await open('/api/statistics/sites')).json();
  assert.equal(site.name,'저장한 이름');
  assert.deepEqual(site.automaticDomains,['127.0.0.1:5199','localhost:5199']);
  assert.deepEqual(site.domains,['127.0.0.1:5199','localhost:5199','127.0.0.1:5183']);
  const saved=await open('/api/statistics/sites',{method:'POST',headers:{origin:current},
   body:new URLSearchParams({id:'clinic',name:'저장한 이름',domains:'',csrf:'local-preview'})});
  assert.equal(saved.status,303,'The primary site can be paused without entering a domain');
  assert.equal((await send(current)).status,403);
  assert.equal((await store.site('clinic')).active,false);
 } finally { DB.close(); }
});

test('the configured production origin overrides the fallback without trusting the request host', async () => {
 const DB=createSqliteDatabase();
 const site='https://clinic.test',fallback='https://fallback.test',untrusted='https://preview.test';
 let settings={};
 const manager=createPageManager({id:'clinic',analytics:{defaultOrigin:fallback}},{storage:DB,environment:()=>settings});
 const send=source=>manager.fetch(new Request(untrusted+'/api/public/track?site_id=clinic',{method:'POST',headers:{
  origin:source,'content-type':'application/json','user-agent':'Chrome/120'},
  body:JSON.stringify({kind:'pageview',pageUrl:source+'/',hitId:randomUUID(),pageViewId:randomUUID(),visitorId:randomUUID(),sessionId:randomUUID()})}));
 try {
  assert.equal((await send(fallback)).status,204);
  assert.equal((await send(untrusted)).status,403);
  settings={SITE_URL:site};
  assert.equal((await send(site)).status,204);
  assert.equal((await send(fallback)).status,403);
  assert.equal((await send('http://clinic.test')).status,403);
 } finally { DB.close(); }
});

test('Goodman report shows hourly buckets, landing bounce rates, independent bot totals and session search', async () => {
  const fixtureData = fixture();
  try {
    const {hit, send, request} = fixtureData;
    const url = origin + '/health/?tag=' + encodeURIComponent('건강') + '&token=private#fragment';
    assert.equal((await send({pageUrl: url})).status, 204);
    // Keep the simulated navigation in chronological order even on fast machines.
    await new Promise(resolve=>setTimeout(resolve,5));
    await send({pageViewId: randomUUID(), pageUrl: origin + '/guide/', landingPage:url});
    await send({kind: 'event', hitId: randomUUID(), eventName: '예약 완료', eventCategory: 'conversion', pageUrl: url});
    await send({kind: 'event', hitId: randomUUID(), eventName: '예약 완료', eventCategory: 'conversion', pageUrl: url});
    await send({kind: 'event', hitId: randomUUID(), eventName: '예약 완료', eventCategory: 'click', pageUrl: url});
    await send({sessionId: randomUUID(), visitorId: randomUUID(), pageViewId: randomUUID(), pageUrl: origin + '/bot/'}, {'user-agent':'Mozilla/5.0 (compatible; Googlebot/2.1)'});
    const query = '/api/statistics/overview?period=today&session_device=Mobile&session_search=health';
    const {data} = await (await request(query)).json();
    assert.equal(data.trend.length, 24);
    assert.equal(data.trend[0].date, '00시');
    assert.equal(data.trend[23].date, '23시');
    assert.equal(data.trend.reduce((total, entry) => total + entry.pageViews, 0), 2);
    assert.equal(data.bots[0].name, '구글봇');
    assert.equal(data.overview.visitors, 1);
    assert.equal(data.pagination.total, 1);
    assert.equal(data.sessions[0].sessionId, hit.sessionId);
    const page = data.pages.find(entry => entry.name.includes('/health/'));
    assert.equal(page.name, origin + '/health/?tag=' + encodeURIComponent('건강'));
    assert.equal(page.entranceBounceRate, 0);
    assert.equal(data.pages.find(entry => entry.name.endsWith('/guide/')).entranceBounceRate, null);
    assert.deepEqual(data.events.map(event => [event.category, event.count, event.visitors]), [['conversion', 2, 1], ['click', 1, 1]]);
    assert.equal(data.events[0].pages[0].visitors, 1);
    const filtered = (await (await request(query + '&session_os=Windows')).json()).data;
    assert.equal(filtered.pagination.total, 0);
    assert.equal(filtered.overview.visitors, 1);
  } finally {
    fixtureData.DB.close();
  }
});

test('popular pages use the latest nonempty title and retain every view when searching by title', async t => {
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const f = fixture({config:{analytics:{pageTitleSuffix:' | 테스트 병원'}}});
 try {
  for (const title of ['이전 제목 | 테스트 병원', '새 게시글 제목 | 테스트 병원', '   ']) {
   const response = await f.send({pageViewId:randomUUID(),title});
   assert.equal(response.status,204);
   t.mock.timers.tick(1000);
  }
  const withoutTitle = origin+'/untitled/';
  await f.send({pageViewId:randomUUID(),pageUrl:withoutTitle,title:''});
  const path = '/api/statistics/overview?period=today';
  const {data} = await (await f.request(path)).json();
  assert.deepEqual(data.pages.map(({name,title,count}) => ({name,title,count})), [
   {name:f.hit.pageUrl,title:'새 게시글 제목',count:3}, {name:withoutTitle,title:'',count:1},
  ]);
  for (const query of ['새 게시글', '/articles/notice/']) {
   const response = await f.request(path+'&page_filter='+encodeURIComponent(query));
   const {data:filtered} = await response.json();
   assert.equal(filtered.pages.length,1);
   assert.equal(filtered.pages[0].name,f.hit.pageUrl);
   assert.equal(filtered.pages[0].count,3);
  }
 } finally { f.DB.close(); }
});

const origin='http://localhost:5180';
function fixture(options={}){
 const DB=createSqliteDatabase(),manager=createPageManager({id:'clinic',siteName:'테스트 병원',...options.config},{storage:DB,localPreview:true,environment:()=>({}),...options});
 const request=(path,init={})=>manager.fetch(new Request(origin+path,init));
 const hit={kind:'pageview',hitId:randomUUID(),visitorId:randomUUID(),sessionId:randomUUID(),pageViewId:randomUUID(),pageUrl:origin+'/articles/notice/',title:'진료 안내',referrer:'https://search.naver.com/search.naver?query=private',utm:{source:'naver',campaign:'clinic'}};
 const send=(patch={},headers={})=>request('/api/public/track?site_id=clinic',{method:'POST',headers:{origin,'content-type':'application/json','user-agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1 Safari/604.1',...headers},body:JSON.stringify({...hit,...patch})});
 return {DB,manager,request,hit,send};
}
test('collector → SQLite → dashboard: deduplication, duration, event drilldown, privacy and post isolation',async()=>{
 const f=fixture();try{
  assert.equal((await f.send()).status,204);assert.equal((await f.send()).status,204);
  const eventId=randomUUID();await f.send({kind:'event',hitId:eventId,eventName:'전화 버튼 클릭',eventValue:'예약'});await f.send({kind:'event',hitId:eventId,eventName:'전화 버튼 클릭'});
  await f.send({kind:'end',hitId:randomUUID(),duration:30});await f.send({kind:'end',hitId:randomUUID(),duration:12});
  const body=await(await f.request('/api/statistics/overview?period=today')).json();
  assert.deepEqual(body.data.overview,{visitors:1,sessions:1,pageViews:1,newVisitors:1,returningVisitors:0,bounceRate:100,avgDurationSeconds:30});
  assert.equal(body.data.events[0].count,1);assert.equal(body.data.referrers[0].name,'네이버');assert.equal(body.data.devices[0].name,'Mobile');assert.equal(body.data.os[0].name,'iOS');assert.equal(body.data.sessions[0].ip,'');
  assert.equal(body.data.events[0].pages[0].name,f.hit.pageUrl);
  const hits=(await(await f.request('/api/statistics/session?site=clinic&session='+f.hit.sessionId)).json()).data;
  assert.equal(hits.length,3);assert.equal(hits[0].referrer,'https://search.naver.com/search.naver');
  assert.deepEqual(await f.manager.publishedPosts(),[]);
  assert.match(await(await f.request('/admin/statistics/')).text(),/방문통계/);
  assert.match(await(await f.request('/admin/posts/')).text(),/게시글 관리/);
 }finally{f.DB.close();}
});
test('scroll reports merge old and new names and ignore retired milestones', async () => {
 const f = fixture();
 try {
  assert.equal((await f.send()).status, 204);
  const store = analyticsStore(f.DB);
  for (const depth of [25, 50, 75, 90]) {
   await store.addHit({ ...f.hit, kind:'event', id:randomUUID(), siteId:'clinic', createdAt:new Date().toISOString(),
    eventName:`스크롤 ${depth}%`, eventCategory:'scroll', eventValue:String(depth) });
  }
  for (const [eventName,eventValue] of [['글 절반 읽음','50'], ['스크롤 끝까지 읽음','90'], ['스크롤 75%','75']]) {
   assert.equal((await f.send({kind:'event',hitId:randomUUID(),eventCategory:'scroll',eventName,eventValue})).status, 204);
  }
  assert.equal((await store.hits()).length, 7);
  const {data} = await (await f.request('/api/statistics/overview?period=today')).json();
  assert.deepEqual(data.events.map(({name,count,visitors}) => [name,count,visitors]), [
   ['스크롤 절반만 읽음', 2, 1], ['스크롤 끝까지 읽음', 2, 1],
  ]);
  const {data: session} = await (await f.request('/api/statistics/session?site=clinic&session='+f.hit.sessionId)).json();
  assert.deepEqual(session.filter(hit => hit.kind === 'event').map(hit => hit.eventValue).sort(), ['50','50','90','90']);
  assert.deepEqual(new Set(session.filter(hit => hit.kind === 'event').map(hit => hit.eventName)),
   new Set(['스크롤 절반만 읽음','스크롤 끝까지 읽음']));
 } finally { f.DB.close(); }
});
test('origin allowlist, preflight, malformed requests, disabled sites and methods',async()=>{
 const f=fixture();try{
  assert.equal((await f.send({}, {origin:'https://evil.example'})).status,403);
  assert.equal((await f.send({pageUrl:'https://evil.example/'})).status,400);
  assert.equal((await f.send({pageUrl:origin+'/admin/'})).status,400);
  assert.equal((await f.send({pageViewId:'not-a-uuid'})).status,400);
  assert.equal((await f.send({title:'x'.repeat(17000)})).status,413);
  assert.equal((await f.request('/api/public/track?site_id=clinic')).status,405);
  const preflight=await f.request('/api/public/track?site_id=clinic',{method:'OPTIONS',headers:{origin}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
  const store=analyticsStore(f.DB);await store.saveSite({id:'clinic',name:'중지',domains:['localhost:5180'],active:false});assert.equal((await f.send()).status,403);
 }finally{f.DB.close();}
});
test('API authentication is enforced server-side and site writes require CSRF',async()=>{
 const DB=createSqliteDatabase();try{
  const manager=createPageManager({id:'clinic'},{storage:DB,environment:()=>({ADMIN_PASSWORD:'test-only-password',SITE_URL:'https://clinic.test'}),audit:()=>{}});
  for(const path of ['/api/statistics/overview','/api/statistics/sites','/api/statistics/session?site=clinic&session='+randomUUID()])assert.equal((await manager.fetch(new Request('https://clinic.test'+path))).status,401);
  assert.equal((await manager.fetch(new Request('https://clinic.test/admin/statistics/'))).status,303);
  const login=await manager.fetch(new Request('https://clinic.test/admin/login/'));const cookie=login.headers.get('set-cookie').split(';')[0];const csrf=new URLSearchParams('csrf='+cookie.slice(cookie.indexOf('=')+1)).get('csrf');
  const response=await manager.fetch(new Request('https://clinic.test/admin/login/',{method:'POST',headers:{origin:'https://clinic.test',cookie,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:'admin',password:'test-only-password',csrf})}));assert.equal(response.status,303);
  const session=response.headers.get('set-cookie').split(';')[0];const dashboard=await manager.fetch(new Request('https://clinic.test/admin/statistics/',{headers:{cookie:session}}));assert.equal(dashboard.status,200);
  assert.equal((await manager.fetch(new Request('https://clinic.test/api/statistics/overview?period=today',{headers:{cookie:session}}))).status,200);
 }finally{DB.close();}
 const f=fixture();try{
  assert.equal((await f.request('/api/statistics/sites',{method:'POST',headers:{origin},body:new URLSearchParams({id:'second',name:'두 번째',domains:'second.test',active:'yes'})})).status,403);
  const response=await f.request('/api/statistics/sites',{method:'POST',headers:{origin},body:new URLSearchParams({csrf:'local-preview',id:'second',name:'두 번째',domains:'second.test\nwww.second.test',active:'yes'})});assert.equal(response.status,303);
  assert.equal((await(await f.request('/api/statistics/sites')).json()).data.length,2);
 }finally{f.DB.close();}
});
test('calendar ranges use Seoul time, reject invalid dates and enforce max interval',()=>{
 const now=new Date('2026-11-01T15:10:00Z');assert.deepEqual(period(new URLSearchParams('period=today'),now),{start:'2026-11-01T15:00:00.000Z',end:'2026-11-02T15:00:00.000Z',label:'2026-11-02 ~ 2026-11-02 (한국시간)'});
 assert.equal(period(new URLSearchParams('period=last_month'),now).start,'2026-09-30T15:00:00.000Z');
 for(const q of ['period=custom&start=2026-02-30&end=2026-03-02','period=custom&start=2024-01-01&end=2026-01-01','period=custom&start=2026-11-02&end=2026-11-01'])assert.throws(()=>period(new URLSearchParams(q),now));
});
test('return visitors, multi-site identity, bot filtering, pagination and out-of-order exit records',()=>{
 const range={start:'2026-11-01T15:00:00.000Z',end:'2026-11-02T15:00:00.000Z'},hits=[],first={};
 for(let i=0;i<23;i++){const h={kind:'pageview',siteId:'clinic',visitorId:'v'+i,sessionId:'s'+i,pageViewId:'p'+i,createdAt:'2026-11-02T01:00:00.000Z',pageUrl:origin+'/',source:'직접접속',device:'PC',isBot:i===22,bot:i===22?'구글봇':null};hits.push(h);first['clinic:v'+i]=i===0?'2026-10-01T00:00:00.000Z':h.createdAt;}
 hits.unshift({kind:'end',siteId:'clinic',pageViewId:'p0',duration:42,createdAt:'2026-11-02T01:01:00.000Z'});
 const data=aggregate(hits,first,range,{sessionPage:2});assert.equal(data.overview.visitors,22);assert.equal(data.overview.newVisitors,21);assert.equal(data.overview.returningVisitors,1);assert.equal(data.overview.avgDurationSeconds,42);assert.equal(data.sessions.length,2);assert.equal(data.pagination.pages,2);
 assert.equal(aggregate(hits,first,range,{visitorType:'bot'}).overview.visitors,1);
 assert.equal(deviceInfo('Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile',false).os,'Android');
});
test('Supabase adapter paginates all records, uses dedicated tables and never sends browser roles',async()=>{
 const calls=[];const fake=async(url,options)=>{calls.push({url:new URL(url),options});const u=new URL(url);if(options.method==='POST')return new Response(null,{status:201});if(u.pathname.endsWith('/pm_analytics_hits')){const offset=Number(u.searchParams.get('offset'));return Response.json(Array.from({length:offset===0?500:offset===500?1:0},(_,i)=>({data:{id:offset+i}})));}return Response.json([]);};
 const db=createSupabaseDatabase({url:'https://example.supabase.co',secretKey:'sb_secret_test',fetchImpl:fake});const hits=await db.analytics.hits({site:'clinic',start:'2026-11-01T00:00:00.000Z',end:'2026-11-02T00:00:00.000Z'});assert.equal(hits.length,501);assert.equal(calls[1].url.searchParams.get('offset'),'500');assert.equal(calls[0].options.headers.apikey,'sb_secret_test');assert.match(calls[0].url.searchParams.get('and'),/created_at.gte/);
 await db.analytics.addHit({id:'clinic:pageview:id',siteId:'clinic',visitorId:randomUUID(),sessionId:randomUUID(),createdAt:new Date().toISOString()});assert.match(calls[3].url.pathname,/rpc\/pm_analytics_ingest$/);assert.equal(JSON.parse(calls[3].options.body).hit.siteId,'clinic');
});
test('Supabase data survives a fresh Vercel manager instance; provider IP and sub-limit pagination work',async()=>{
 const tables={pm_analytics_sites:[],pm_analytics_hits:[],pm_analytics_visitors:[]};
 const fetchImpl=async(input,options={})=>{
  const u=new URL(input),table=u.pathname.split('/').at(-1),body=options.body?JSON.parse(options.body):null;
  if(table==='pm_analytics_ingest'){const h=body.hit;if(!tables.pm_analytics_hits.some(r=>r.id===h.id))tables.pm_analytics_hits.push({id:h.id,data:h,created_at:h.createdAt});if(!tables.pm_analytics_visitors.some(r=>r.visitor_id===h.visitorId))tables.pm_analytics_visitors.push({site_id:h.siteId,visitor_id:h.visitorId,first_seen_at:h.createdAt});return new Response(null,{status:204});}
  if(options.method==='POST'){const old=tables[table].findIndex(r=>r.id===body.id);if(old<0)tables[table].push(body);else tables[table][old]=body;return new Response(null,{status:201});}
  let rows=tables[table]||[];if(u.searchParams.get('id'))rows=rows.filter(r=>r.id===u.searchParams.get('id').slice(3));const offset=Number(u.searchParams.get('offset')||0);return Response.json(rows.slice(offset,offset+2));
 };
 const environment=()=>({VERCEL:'1',SITE_URL:'https://clinic.test',SUPABASE_URL:'https://db.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test',ADMIN_PASSWORD:'test-only'});
 const make=()=>createPageManager({id:'clinic'},{fetchImpl,environment});
 for(let i=0;i<5;i++)assert.equal((await make().fetch(new Request('https://clinic.test/api/public/track?site_id=clinic',{method:'POST',headers:{origin:'https://clinic.test','content-type':'application/json','user-agent':'Chrome/120','x-vercel-forwarded-for':'203.0.113.5','x-forwarded-for':'192.0.2.9'},body:JSON.stringify({kind:'pageview',visitorId:randomUUID(),sessionId:randomUUID(),pageViewId:randomUUID(),hitId:randomUUID(),pageUrl:'https://clinic.test/'})}))).status,204);
 const db=createSupabaseDatabase({url:'https://db.supabase.co',secretKey:'sb_secret_test',fetchImpl});const hits=await db.analytics.hits({site:'clinic'});assert.equal(hits.length,5);assert.equal(hits[0].ip,'203.0.113.5');assert.equal(tables.pm_analytics_visitors.length,5);
});

test('internal links use destination titles, scroll details retain source titles and totals', async () => {
 const f=fixture({config:{analytics:{pageTitleSuffix:' | 병원'}}});
 try {
  const path='/health/'+randomUUID()+'/';
  await f.send();
  const event=(name,category,extra={})=>f.send({kind:'event',hitId:randomUUID(),eventName:name,eventCategory:category,...extra});
  await event('내부 링크 클릭 · '+path,'click',{eventValue:origin+path,linkTitle:'목록 카드'});
  await event('내부 링크 클릭 · '+path,'click');
  await f.send({pageViewId:randomUUID(),pageUrl:origin+path.slice(0,-1)+'?utm_source=google',title:'눈 건강 | 병원'});
  await event('스크롤 50%','scroll');
  await event('스크롤 90%','scroll');
  await event('신청 완료','conversion');
  const load=async(q='')=>(await (await f.request('/api/statistics/overview?period=today'+q)).json()).data.events;
  const rows=await load();
  const click=rows.find(e=>e.category==='click');
  assert.equal(click.title,'눈 건강');
  assert.equal(click.destination,origin+path);
  assert.equal(click.count,2);assert.equal(click.visitors,1);
  assert.equal(rows.filter(e=>e.category==='scroll').length,2);
  for(const e of rows)assert.equal(e.pages[0].title,'진료 안내');
  assert.equal(rows[0].name,'신청 완료');
  assert.equal((await load('&event_filter='+encodeURIComponent('눈 건강'))).length,1);
 } finally {f.DB.close()}
});
test('published article lookup returns only titles for requested IDs',async()=>{
 const id=randomUUID();
 const db=createSupabaseDatabase({url:'https://example.test',secretKey:'test',fetchImpl:async url=>{
  const params=new URL(url).searchParams;
  assert.equal(params.get('id'),'in.('+id+')');
  assert.equal(params.get('data->>status'),'eq.published');
  assert.equal(params.get('select'),'id,title:data->>title');
  return Response.json([{id,title:'제목'}]);
 }});
 assert.equal((await db.posts.publishedTitles([id])).get(id),'제목');
});
