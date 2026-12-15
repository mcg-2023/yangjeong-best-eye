import {isIP} from 'node:net';

const networkDomains = [
  ['데이터센터/호스팅', ['amazonaws.com', 'googleusercontent.com', 'cloudfront.net', 'azure.com', 'cloudapp.net', 'azurewebsites.net', 'digitalocean.com', 'linode.com', 'vultr.com', 'ovh.net', 'hetzner.com', 'hetzner.de', 'oraclecloud.com', 'cloudflare.com', 'cafe24.com', 'gabia.com', 'ncloud.com', 'navercorp.com', 'kinx.net', 'iwinv.net', 'hostway.co.kr']],
  ['모바일 회선', ['lte.kt.com', 'mobile.kt.com', 'ktfwibro.co.kr', 'nate.com', 'sktelecom.com', 'mobile.lguplus.co.kr']],
  ['기관/학교', ['go.kr', 'ac.kr', 're.kr', 'mil.kr', 'edu']],
  ['가정용/일반 ISP', ['kornet.net', 'kt.com', 'megapass.net', 'skbroadband.com', 'hananet.net', 'bora.net', 'lguplus.co.kr', 'lgtelecom.com', 'xpeed.com', 'dlive.kr', 'hcn.co.kr', 'comcast.net', 'verizon.net', 'att.net']],
];
const botDomains = [
  ['구글봇', ['googlebot.com', 'google.com', 'googleusercontent.com']],
  ['빙봇', ['search.msn.com']],
  ['네이버 예티', ['naver.com', 'navercorp.com']],
];
const matches = (host, domains) => domains.some(domain => host === domain || host.endsWith('.' + domain));
const canonicalIP = ip => isIP(ip) === 6 ? new URL('http://[' + ip + ']').hostname : ip;
let resolver;
const cache = new Map();

async function lookup(ip) {
  try {
    if (!resolver) {
      const {Resolver} = await import('node:dns/promises');
      resolver = new Resolver({timeout: 650, tries: 1});
    }
  } catch { return null; }
  const hosts = await resolver.reverse(ip).catch(() => []);
  for (const raw of hosts) {
    const host = raw.toLowerCase().replace(/\.$/, '');
    const label = networkDomains.find(([, domains]) => matches(host, domains))?.[0] ||
      (/crawl|spider|bot\.|proxy|vpn|tor-exit/i.test(host) ? '크롤러/프록시 추정' : '');
    const bot = botDomains.find(([, domains]) => matches(host, domains))?.[0];
    const addresses = bot ? await (isIP(ip) === 6 ? resolver.resolve6(host) : resolver.resolve4(host)).catch(() => []) : [];
    const verified = bot && addresses.some(address => canonicalIP(address) === canonicalIP(ip)) ? bot : '';
    if (label || verified) return {label, verified};
  }
  return null;
}

function cachedLookup(ip) {
  const now = Date.now();
  const found = cache.get(ip);
  if (found?.expires > now) return found.value;
  if (cache.size >= 512) cache.delete(cache.keys().next().value);
  const value = lookup(ip);
  cache.set(ip, {value, expires: now + 15 * 60 * 1000});
  return value;
}

export async function sessionNetworks(sessions) {
  const ips = [...new Set(sessions.map(session => session.ip).filter(ip => isIP(ip)))];
  return Object.fromEntries((await Promise.all(ips.map(async ip => [ip, await cachedLookup(ip)])))
    .filter(([, network]) => network));
}
