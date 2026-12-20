const reusableLicensePattern = /^(?:CC0(?:\s|$)|Public domain(?:\s|$)|PD(?:\s|$)|CC BY(?:-SA)?(?:\s|$)|GFDL(?:\s|$)|GNU Free Documentation License|Free Art License)/i;

export function isReusableLicense(label) {
  return typeof label === 'string' && reusableLicensePattern.test(label.trim());
}

export function isTrustedHttpsUrl(value, allowedDomain) {
  try {
    const url = new URL(value);
    const domains = Array.isArray(allowedDomain) ? allowedDomain : [allowedDomain];
    const domainMatches = domains.some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
    const defaultPort = url.port === '' || url.port === '443';
    return url.protocol === 'https:' && !url.username && !url.password && defaultPort && domainMatches;
  } catch {
    return false;
  }
}
