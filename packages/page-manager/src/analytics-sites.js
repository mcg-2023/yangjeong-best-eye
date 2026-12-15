function webOrigin(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.origin : null;
  } catch {
    return null;
  }
}

function vercelProductionOrigin(environment) {
  const host = environment.VERCEL_PROJECT_PRODUCTION_URL;
  if (environment.VERCEL !== '1' || environment.VERCEL_ENV !== 'production' ||
      !/^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/i.test(host ?? '')) return null;
  return webOrigin('https://' + host);
}

export function automaticAnalyticsSite(config, environment, requestUrl, local) {
  const localHosts = requestUrl.hostname === '[::1]' ? ['[::1]', 'localhost'] : [requestUrl.hostname, '127.0.0.1', 'localhost'];
  const origins = local
    ? [...new Set(localHosts)].map(host =>
      requestUrl.protocol + '//' + host + (requestUrl.port ? ':' + requestUrl.port : ''))
    : [webOrigin(environment.SITE_URL) || webOrigin(config.analytics.defaultOrigin) || vercelProductionOrigin(environment)].filter(Boolean);
  if (!origins.length) return null;
  return {
    id: config.id, name: config.siteName, active: true, domains: [],
    automaticOrigins: origins,
    automaticDomains: origins.map(origin => new URL(origin).host),
  };
}

export function withAutomaticSite(saved, automatic) {
  if (!saved) return automatic;
  if (!automatic) return saved;
  return {...saved, automaticOrigins: automatic.automaticOrigins, automaticDomains: automatic.automaticDomains};
}

export function withAutomaticSites(saved, automatic) {
  if (!automatic) return saved;
  if (saved.some(site => site.id === automatic.id)) {
    return saved.map(site => site.id === automatic.id ? withAutomaticSite(site, automatic) : site);
  }
  return [...saved, automatic].sort((a, b) => a.id.localeCompare(b.id));
}
