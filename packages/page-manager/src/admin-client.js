const sidebar=document.querySelector('#desk-sidebar'),menu=document.querySelector('#desk-menu-toggle');
const compact=window.matchMedia('(max-width: 760px)');
const setMenu=open=>{sidebar?.classList.toggle('is-open',open);if(sidebar)sidebar.inert=compact.matches&&!open;menu?.setAttribute('aria-expanded',String(open));menu?.setAttribute('aria-label',open?'관리자 메뉴 닫기':'관리자 메뉴 열기');};
setMenu(false);compact.addEventListener('change',()=>setMenu(false));
menu?.addEventListener('click',()=>setMenu(menu.getAttribute('aria-expanded')!=='true'));
document.addEventListener('click',event=>{if(sidebar&&!sidebar.contains(event.target)&&!menu?.contains(event.target))setMenu(false);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&sidebar?.classList.contains('is-open')){setMenu(false);menu.focus();}});
document.querySelector('[data-password-toggle]')?.addEventListener('click',event=>{const button=event.currentTarget,input=document.querySelector('#admin-password'),show=input.type==='password';input.type=show?'text':'password';button.setAttribute('aria-label',show?'비밀번호 숨기기':'비밀번호 표시');button.setAttribute('aria-pressed',String(show));});
document.querySelectorAll('[data-status-form]').forEach(form=>form.addEventListener('submit',async event=>{
  event.preventDefault();const archived=form.elements.status.value==='archived';
  if(!window.confirm(archived?'이 글을 보관할까요? 홈페이지에서 숨겨지며 나중에 초안으로 복원할 수 있습니다.':'이 글을 임시저장 상태로 복원할까요? 발행 전 검수를 다시 확인해주세요.'))return;
  const button=form.querySelector('button');button.disabled=true;
  try{
    const response=await fetch(form.action,{method:'POST',body:new URLSearchParams(new FormData(form)),headers:{Accept:'application/json'}});
    if(response.status===401){location.href='/admin/login/?next='+encodeURIComponent(location.pathname+location.search);return;}
    const result=await response.json();
    if(!response.ok)throw new Error(result.errors?.join(' ')||'처리하지 못했습니다. 다시 시도해주세요.');
    location.reload();
  }catch(error){const feedback=document.querySelector('.desk-action-feedback');feedback.textContent=error.message||'연결 상태를 확인하고 다시 시도해주세요.';feedback.hidden=false;feedback.scrollIntoView({block:'center'});button.disabled=false;}
}));

document.querySelector('[data-delete-form]')?.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type="submit"]'),feedback=form.querySelector('.desk-action-feedback');
  if(button.disabled||!form.reportValidity())return;
  button.disabled=true;button.textContent='삭제 중…';feedback.hidden=true;
  try{
    const response=await fetch(form.action,{method:'POST',body:new URLSearchParams(new FormData(form)),headers:{Accept:'application/json'}});
    if(response.status===401){location.href='/admin/login/?next='+encodeURIComponent(location.pathname);return;}
    const result=await response.json();
    if(!response.ok)throw new Error(result.errors?.join(' ')||'삭제하지 못했습니다. 다시 시도해주세요.');
    location.href=result.url;
  }catch(error){feedback.textContent=error.message||'연결 상태를 확인하고 다시 시도해주세요.';feedback.hidden=false;feedback.focus();button.disabled=false;button.textContent='게시글 삭제';}
});

// Inspect public responses, never send administrator credentials.
{
  const panel = document.querySelector('[data-seo-check]');
  if (panel) {
    const results = panel.querySelector('ul'), button = panel.querySelector('button');
    const line = text => {
      const item = document.createElement('li');
      item.textContent = text;
      results.append(item);
    };
    async function inspect(path) {
      const response = await fetch(path, {credentials:'omit', mode:'same-origin', cache:'no-store', signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw Error('HTTP ' + response.status);
      const text = await response.text();
      if (path === '/robots.txt') {
        const rules = text.replace(/#.*$/gm, '');
        if (!/^\s*user-agent\s*:/im.test(rules)) throw Error('규칙 없음');
        line(/^\s*disallow\s*:\s*\/\s*$/im.test(rules) ? 'robots.txt에 전체 경로 차단 규칙 있음 · 대상 봇 확인 필요' : 'robots.txt에서 / 전체 차단 규칙 미발견');
        if (!/^\s*sitemap\s*:/im.test(rules)) line('robots.txt에 사이트맵 주소 없음');
      } else if (path === '/sitemap.xml') {
        const xml = new DOMParser().parseFromString(text,'application/xml');
        const root = xml.documentElement.localName;
        if (!['urlset','sitemapindex'].includes(root)) throw Error('XML 형식 확인 필요');
        const urls = [...xml.documentElement.children].map(el=>el.querySelector('loc')?.textContent?.trim());
        const valid = new Set(urls.filter(x=>{try{return new URL(x).origin===location.origin}catch{return false}}));
        line((root==='urlset'?'사이트맵 페이지 ':'하위 사이트맵 ')+valid.size+'개'+(!valid.size?' · 비어 있거나 도메인 불일치':''));
        if (valid.size!==urls.length) line('다른 도메인, 잘못된 주소 또는 중복 '+(urls.length-valid.size)+'개');
      } else {
        const html = new DOMParser().parseFromString(text,'text/html');
        const rules = [...html.querySelectorAll('meta[name="robots" i],meta[name="googlebot" i]')].map(x=>x.content);
        rules.push(response.headers.get('x-robots-tag'));
        line(/\b(noindex|none)\b/i.test(rules.join(' '))?'홈 검색 제외 지시 감지':'홈 검색 제외 지시 미발견');
        const canonical = html.querySelector('link[rel="canonical"]')?.getAttribute('href');
        line('홈 대표 주소 · '+(canonical?new URL(canonical,response.url).href:'누락'));
        if (!html.title.trim()||!html.querySelector('meta[name="description"]')?.content.trim()) line('홈 제목 또는 설명 누락');
        line('초기 HTML 링크 '+html.querySelectorAll('a[href]').length+'개 · 구조화 데이터 '+html.querySelectorAll('script[type="application/ld+json"]').length+'개');
      }
    }
    async function run() {
      button.disabled = true;
      results.replaceChildren();
      for (const path of ['/','/robots.txt','/sitemap.xml']) {
        try {await inspect(path)} catch (e) {line(path+' 확인 필요 · '+e.message)}
      }
      button.disabled = false;
    }
    button.addEventListener('click',run);
    run();
  }
}
