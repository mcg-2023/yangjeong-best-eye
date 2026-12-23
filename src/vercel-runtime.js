import {createApp} from './app.js';
import {createSupabaseDatabase} from './supabase-database.js';
import {siteOrigin} from './seo.js';
import {createAdminAccess} from './admin-auth.js';

// Stable public fallback; never use a preview request's Host for canonical URLs.
const productionOrigin='https://yangjeong-best-eye.vercel.app';
function configuredOrigin(value){
  if(typeof value!=='string'||!value.trim())return null;
  let cleaned=value.trim();
  if((cleaned.startsWith('"')&&cleaned.endsWith('"'))||(cleaned.startsWith("'")&&cleaned.endsWith("'")))cleaned=cleaned.slice(1,-1).trim();
  if(/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z\d-]+(?::\d+)?\/?$/i.test(cleaned))cleaned='https://'+cleaned;
  try{
    const origin=siteOrigin(cleaned);
    // The owner's earlier deployment/branch URLs are temporary, even when valid URLs.
    if(/^yangjeong-best(?:-eye)?-.+-mcg24\.vercel\.app$/i.test(new URL(origin).hostname))return null;
    return origin;
  }catch{return null;}
}

export function createVercelHandler({environment=()=>process.env,fetchImpl=fetch}={}){
  const app=createApp();
  const adminAccess=createAdminAccess();
  let warnedAboutOrigin=false;
  return async request=>{
    const env=environment();
    const denied=(text,status,extra={})=>new Response(text,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex',...extra}});
    const publicTrack=new URL(request.url).pathname==='/api/public/track';
    const access=publicTrack?{context:{}}:await adminAccess(request,env);
    if(access.response)return request.method==='HEAD'?new Response(null,{status:access.response.status,headers:access.response.headers}):access.response;
    let database;
    try{database=createSupabaseDatabase({url:env.SUPABASE_URL,secretKey:env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY,fetchImpl});}
    catch{return denied('게시판 저장소 설정을 확인해주세요.',503);}
    if(!database)return denied('게시판 저장소 연결이 필요합니다.',503);
    const configured=configuredOrigin(env.SITE_URL);
    if(env.SITE_URL?.trim()&&!configured&&!warnedAboutOrigin){
      console.warn('Invalid or temporary SITE_URL configuration; using the production origin fallback.');
      warnedAboutOrigin=true;
    }
    const origin=configured||configuredOrigin(env.VERCEL_PROJECT_PRODUCTION_URL)||productionOrigin;
    const response=await app.fetch(request,{
      DB:database,VERCEL_RUNTIME:true,VERCEL:env.VERCEL,...access.context,
      SITE_URL:origin,SITE_INDEXING:env.SITE_INDEXING||'off',
      GOOGLE_SITE_VERIFICATION:env.GOOGLE_SITE_VERIFICATION,NAVER_SITE_VERIFICATION:env.NAVER_SITE_VERIFICATION,
    });
    const url=new URL(request.url);
    if(response.ok && request.method==='GET' && url.pathname.startsWith('/media/') &&
       response.headers.get('cache-control')?.startsWith('public') &&
       ['480','800','1200'].includes(url.searchParams.get('thumb'))){
      const input=Buffer.from(await response.arrayBuffer());
      try{
        const {default:sharp}=await import('sharp');
        const output=await sharp(input,{limitInputPixels:32000000}).rotate()
          .resize({width:Number(url.searchParams.get('thumb')),withoutEnlargement:true})
          .webp({quality:82}).toBuffer();
        const headers=new Headers(response.headers);
        headers.set('Content-Type','image/webp');
        headers.set('Cache-Control','public, max-age=3600');
        headers.set('Vercel-CDN-Cache-Control','public, s-maxage=3600');
        return new Response(output,{headers});
      }catch{
        return new Response(input,{headers:response.headers});
      }
    }
    if(url.pathname==='/' && !url.search && response.status===200 && url.origin===origin &&
       !response.headers.has('X-Robots-Tag') && !request.headers.has('cookie')){
      response.headers.set('Cache-Control','public, max-age=0, must-revalidate');
      response.headers.set('Vercel-CDN-Cache-Control','public, s-maxage=30, stale-while-revalidate=30');
    }
    return request.method==='HEAD'?new Response(null,{status:response.status,headers:response.headers}):response;
  };
}
