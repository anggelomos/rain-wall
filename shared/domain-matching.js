function parseInputAsUrl(input) {
  if (typeof input !== "string") return null;

  const trimmedInput = input.trim();
  if (!trimmedInput || /\s/.test(trimmedInput)) return null;

  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(trimmedInput);
  const urlInput = hasScheme ? trimmedInput : `https://${trimmedInput}`;

  try {
    const parsedUrl = new URL(urlInput);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return null;
    return parsedUrl;
  } catch {
    return null;
  }
}

function isNormalWebHostname(hostname) {
  if (!hostname || !hostname.includes(".")) return false;
  if (hostname.startsWith(".") || hostname.endsWith(".")) return false;

  const labels = hostname.split(".");
  return labels.every((label) =>
    label.length > 0 &&
    label.length <= 63 &&
    /^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label)
  );
}

export function normalizeUrlToHost(input) {
  const parsedUrl = parseInputAsUrl(input);
  if (!parsedUrl) return null;

  let hostname = parsedUrl.hostname.toLowerCase();
  if (hostname.startsWith("www.")) {
    hostname = hostname.slice(4);
  }

  return isNormalWebHostname(hostname) ? hostname : null;
}

export function hostCoversHost(registeredDomain, pageHost) {
  if (typeof registeredDomain !== "string" || typeof pageHost !== "string") {
    return false;
  }

  return (
    pageHost === registeredDomain ||
    pageHost.endsWith(`.${registeredDomain}`)
  );
}

export function matchRainWallHost(pageUrl, settings) {
  const host = normalizeUrlToHost(pageUrl);
  if (!host) return null;

  const allowedHosts = Array.isArray(settings?.allowedHosts)
    ? settings.allowedHosts
    : [];
  if (allowedHosts.includes(host)) return null;

  const blockedSites = Array.isArray(settings?.blockedSites)
    ? settings.blockedSites
    : [];

  return blockedSites.find((rule) =>
    rule?.enabled === true &&
    hostCoversHost(rule.domain, host)
  ) ?? null;
}

export function classifyBlockedSiteAddition(input, blockedSites = []) {
  const domain = normalizeUrlToHost(input);
  if (!domain) {
    return {
      status: "invalid",
      domain: null,
      coveringDomain: null,
      coveredDomains: []
    };
  }

  const existingDomains = blockedSites
    .map((rule) => rule?.domain)
    .filter((existingDomain) => typeof existingDomain === "string");

  if (existingDomains.includes(domain)) {
    return {
      status: "duplicate",
      domain,
      coveringDomain: null,
      coveredDomains: []
    };
  }

  const coveringDomain = existingDomains.find((existingDomain) =>
    hostCoversHost(existingDomain, domain)
  );
  if (coveringDomain) {
    return {
      status: "covered",
      domain,
      coveringDomain,
      coveredDomains: []
    };
  }

  const coveredDomains = existingDomains.filter((existingDomain) =>
    hostCoversHost(domain, existingDomain)
  );

  return {
    status: coveredDomains.length > 0 ? "replace-covered" : "add",
    domain,
    coveringDomain: null,
    coveredDomains
  };
}

export function classifyAllowedHostAddition(input, allowedHosts = []) {
  const host = normalizeUrlToHost(input);
  if (!host) {
    return {
      status: "invalid",
      host: null
    };
  }

  return {
    status: allowedHosts.includes(host) ? "duplicate" : "add",
    host
  };
}
