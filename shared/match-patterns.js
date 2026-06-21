export function domainToMatchPattern(domain) {
  return `*://*.${domain}/*`;
}

export function hostToExactMatchPattern(host) {
  return `*://${host}/*`;
}
