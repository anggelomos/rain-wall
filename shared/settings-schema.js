import {
  classifyBlockedSiteAddition,
  normalizeUrlToHost
} from "./domain-matching.js";

const DEFAULT_TIMER_POSITION = "top-right";
const DEFAULT_OVERLAY_THEME = "dark";
const VALID_CATEGORIES = new Set(["distraction", "dual-use"]);
const VALID_TIMER_POSITIONS = new Set([
  "top-right",
  "bottom-right",
  "bottom-left",
  "top-left"
]);

export function createDefaultSettings() {
  return {
    blockedSites: [],
    allowedHosts: [],
    webhookUrl: "",
    timerPosition: DEFAULT_TIMER_POSITION,
    overlayTheme: DEFAULT_OVERLAY_THEME
  };
}

export function createDefaultTrackerLabel(domain) {
  const firstLabel = typeof domain === "string"
    ? domain.split(".")[0]
    : "";
  return `productive-${firstLabel || "site"}`;
}

function canonicalizeTrackerLabel(value, domain) {
  if (typeof value !== "string") {
    return createDefaultTrackerLabel(domain);
  }

  const trackerLabel = value.trim();
  if (!trackerLabel || /[\r\n]/.test(trackerLabel)) {
    return createDefaultTrackerLabel(domain);
  }

  return trackerLabel;
}

function invalidTitleReplacement(error) {
  return {
    valid: false,
    value: null,
    error
  };
}

export function validateTitleReplacement(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return invalidTitleReplacement("invalid-configuration");
  }

  if (typeof value.pattern !== "string") {
    return invalidTitleReplacement("invalid-pattern");
  }

  try {
    new RegExp(value.pattern);
  } catch {
    return invalidTitleReplacement("invalid-pattern");
  }

  if (typeof value.replaceWith !== "string") {
    return invalidTitleReplacement("empty-replacement");
  }

  const replaceWith = value.replaceWith.trim();
  if (!replaceWith) {
    return invalidTitleReplacement("empty-replacement");
  }
  if (/[\r\n]/.test(replaceWith)) {
    return invalidTitleReplacement("replacement-newline");
  }
  if (replaceWith.length > 50) {
    return invalidTitleReplacement("replacement-too-long");
  }

  const flags = typeof value.flags === "string" && value.flags.includes("i")
    ? "gi"
    : "g";

  return {
    valid: true,
    value: {
      pattern: value.pattern,
      replaceWith,
      flags
    },
    error: null
  };
}

function canonicalizeBlockedSite(rule) {
  if (!rule || typeof rule !== "object" || Array.isArray(rule)) return null;

  const domain = normalizeUrlToHost(rule.domain);
  if (!domain) return null;

  const category = VALID_CATEGORIES.has(rule.category)
    ? rule.category
    : "distraction";
  const enabled = typeof rule.enabled === "boolean" ? rule.enabled : true;

  const canonicalRule = {
    domain,
    category,
    enabled
  };

  if (category === "dual-use") {
    canonicalRule.trackerLabel = canonicalizeTrackerLabel(
      rule.trackerLabel,
      domain
    );
    const titleReplacement = validateTitleReplacement(rule.titleReplacement);
    canonicalRule.titleReplacement = titleReplacement.valid
      ? titleReplacement.value
      : null;
  }

  return canonicalRule;
}

function canonicalizeBlockedSites(value) {
  if (!Array.isArray(value)) return [];

  const canonicalRules = [];
  for (const valueRule of value) {
    const rule = canonicalizeBlockedSite(valueRule);
    if (!rule) continue;

    const classification = classifyBlockedSiteAddition(
      rule.domain,
      canonicalRules
    );
    if (
      classification.status === "duplicate" ||
      classification.status === "covered"
    ) {
      continue;
    }

    if (classification.status === "replace-covered") {
      const coveredDomains = new Set(classification.coveredDomains);
      const insertionIndex = canonicalRules.findIndex((existingRule) =>
        coveredDomains.has(existingRule.domain)
      );

      const remainingRules = canonicalRules.filter((existingRule) =>
        !coveredDomains.has(existingRule.domain)
      );
      canonicalRules.length = 0;
      canonicalRules.push(...remainingRules);
      canonicalRules.splice(
        insertionIndex === -1 ? canonicalRules.length : insertionIndex,
        0,
        rule
      );
      continue;
    }

    canonicalRules.push(rule);
  }

  return canonicalRules;
}

function canonicalizeAllowedHosts(value) {
  if (!Array.isArray(value)) return [];

  const hosts = [];
  const seenHosts = new Set();
  for (const input of value) {
    const host = normalizeUrlToHost(input);
    if (!host || seenHosts.has(host)) continue;

    seenHosts.add(host);
    hosts.push(host);
  }

  return hosts;
}

export function canonicalizeSettings(value) {
  const source = value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};

  return {
    blockedSites: canonicalizeBlockedSites(source.blockedSites),
    allowedHosts: canonicalizeAllowedHosts(source.allowedHosts),
    webhookUrl: typeof source.webhookUrl === "string"
      ? source.webhookUrl.trim()
      : "",
    timerPosition: VALID_TIMER_POSITIONS.has(source.timerPosition)
      ? source.timerPosition
      : DEFAULT_TIMER_POSITION,
    overlayTheme: DEFAULT_OVERLAY_THEME
  };
}

export function setBlockedSiteCategory(rule, category) {
  const canonicalRule = canonicalizeBlockedSite({
    ...rule,
    category
  });

  if (!canonicalRule) return null;
  return canonicalRule;
}
