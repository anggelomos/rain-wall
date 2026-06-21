import {
  classifyAllowedHostAddition,
  classifyBlockedSiteAddition
} from "../shared/domain-matching.js";
import {
  canonicalizeSettings,
  createDefaultTrackerLabel,
  setBlockedSiteCategory,
  validateTitleReplacement
} from "../shared/settings-schema.js";

function result(settings, type, message) {
  return {
    settings,
    notice: {
      type,
      message
    }
  };
}

function replaceRule(settings, domain, update) {
  const index = settings.blockedSites.findIndex((rule) => rule.domain === domain);
  if (index === -1) return null;

  const blockedSites = [...settings.blockedSites];
  blockedSites[index] = update(blockedSites[index]);
  return canonicalizeSettings({
    ...settings,
    blockedSites
  });
}

function joinDomains(domains) {
  if (domains.length === 1) return domains[0];
  if (domains.length === 2) return `${domains[0]} and ${domains[1]}`;
  return `${domains.slice(0, -1).join(", ")}, and ${domains.at(-1)}`;
}

export function addBlockedSite(settings, input, category) {
  const classification = classifyBlockedSiteAddition(
    input,
    settings.blockedSites
  );

  if (classification.status === "invalid") {
    return result(
      settings,
      "error",
      "Enter a website domain, for example example.com."
    );
  }
  if (classification.status === "duplicate") {
    return result(
      settings,
      "info",
      `${classification.domain} is already added.`
    );
  }
  if (classification.status === "covered") {
    return result(
      settings,
      "info",
      `${classification.domain} is already blocked by ${classification.coveringDomain}.`
    );
  }

  const siteCategory = category === "dual-use" ? "dual-use" : "distraction";
  const rule = {
    domain: classification.domain,
    category: siteCategory,
    enabled: true
  };

  if (siteCategory === "dual-use") {
    rule.trackerLabel = createDefaultTrackerLabel(classification.domain);
    rule.titleReplacement = null;
  }

  const coveredDomains = new Set(classification.coveredDomains);
  const firstCoveredIndex = settings.blockedSites.findIndex((existingRule) =>
    coveredDomains.has(existingRule.domain)
  );
  const blockedSites = settings.blockedSites.filter((existingRule) =>
    !coveredDomains.has(existingRule.domain)
  );
  blockedSites.splice(
    firstCoveredIndex === -1 ? blockedSites.length : firstCoveredIndex,
    0,
    rule
  );

  const nextSettings = canonicalizeSettings({
    ...settings,
    blockedSites
  });

  if (classification.status === "replace-covered") {
    return result(
      nextSettings,
      "info",
      `Added ${classification.domain} and replaced ${joinDomains(classification.coveredDomains)} because it already covers them.`
    );
  }

  return result(nextSettings, "success", `Added ${classification.domain}.`);
}

export function removeBlockedSite(settings, domain) {
  const blockedSites = settings.blockedSites.filter((rule) =>
    rule.domain !== domain
  );
  if (blockedSites.length === settings.blockedSites.length) {
    return result(settings, "error", `Could not find ${domain}.`);
  }

  return result(
    canonicalizeSettings({
      ...settings,
      blockedSites
    }),
    "success",
    `Removed ${domain}.`
  );
}

export function setBlockedSiteEnabled(settings, domain, enabled) {
  const nextSettings = replaceRule(settings, domain, (rule) => ({
    ...rule,
    enabled: Boolean(enabled)
  }));

  if (!nextSettings) {
    return result(settings, "error", `Could not find ${domain}.`);
  }

  return result(
    nextSettings,
    "success",
    `${enabled ? "Enabled" : "Disabled"} ${domain}.`
  );
}

export function changeBlockedSiteCategory(settings, domain, category) {
  if (!["distraction", "dual-use"].includes(category)) {
    return result(settings, "error", "Choose a valid site category.");
  }

  const nextSettings = replaceRule(settings, domain, (rule) =>
    setBlockedSiteCategory(rule, category)
  );
  if (!nextSettings) {
    return result(settings, "error", `Could not find ${domain}.`);
  }

  const categoryLabel = category === "dual-use" ? "productive" : "distractive";
  return result(
    nextSettings,
    "success",
    `Changed ${domain} to ${categoryLabel}.`
  );
}

export function setTrackerLabel(settings, domain, value) {
  const trackerLabel = typeof value === "string" ? value.trim() : "";
  if (!trackerLabel || /[\r\n]/.test(trackerLabel)) {
    return result(
      settings,
      "error",
      "Enter a tracker label without line breaks."
    );
  }

  const rule = settings.blockedSites.find((item) => item.domain === domain);
  if (!rule) return result(settings, "error", `Could not find ${domain}.`);
  if (rule.category !== "dual-use") {
    return result(
      settings,
      "error",
      "Tracker labels are available only for dual-use sites."
    );
  }

  const nextSettings = replaceRule(settings, domain, (existingRule) => ({
    ...existingRule,
    trackerLabel
  }));
  return result(nextSettings, "success", `Updated ${domain}.`);
}

function titleReplacementMessage(error) {
  const messages = {
    "invalid-configuration": "Complete the title replacement fields.",
    "invalid-pattern": "Enter a valid regular expression.",
    "empty-replacement": "Enter replacement text.",
    "replacement-newline": "Replacement text cannot contain line breaks.",
    "replacement-too-long": "Replacement text must be at most 50 characters."
  };
  return messages[error] ?? "Enter a valid title replacement.";
}

export function setTitleReplacement(settings, domain, value) {
  const rule = settings.blockedSites.find((item) => item.domain === domain);
  if (!rule) return result(settings, "error", `Could not find ${domain}.`);
  if (rule.category !== "dual-use") {
    return result(
      settings,
      "error",
      "Title replacement is available only for dual-use sites."
    );
  }

  if (value === null) {
    const nextSettings = replaceRule(settings, domain, (existingRule) => ({
      ...existingRule,
      titleReplacement: null
    }));
    return result(nextSettings, "success", `Disabled title replacement for ${domain}.`);
  }

  const validation = validateTitleReplacement({
    pattern: value.pattern,
    replaceWith: value.replaceWith,
    flags: value.caseInsensitive ? "gi" : "g"
  });
  if (!validation.valid) {
    return result(settings, "error", titleReplacementMessage(validation.error));
  }

  const nextSettings = replaceRule(settings, domain, (existingRule) => ({
    ...existingRule,
    titleReplacement: validation.value
  }));
  return result(nextSettings, "success", `Updated title replacement for ${domain}.`);
}

export function addAllowedHost(settings, input) {
  const classification = classifyAllowedHostAddition(
    input,
    settings.allowedHosts
  );

  if (classification.status === "invalid") {
    return result(
      settings,
      "error",
      "Enter an allowed sub-domain, for example subdomain.example.com."
    );
  }
  if (classification.status === "duplicate") {
    return result(
      settings,
      "info",
      `${classification.host} is already allowed.`
    );
  }

  return result(
    canonicalizeSettings({
      ...settings,
      allowedHosts: [...settings.allowedHosts, classification.host]
    }),
    "success",
    `Allowed ${classification.host}.`
  );
}

export function removeAllowedHost(settings, host) {
  const allowedHosts = settings.allowedHosts.filter((item) => item !== host);
  if (allowedHosts.length === settings.allowedHosts.length) {
    return result(settings, "error", `Could not find ${host}.`);
  }

  return result(
    canonicalizeSettings({
      ...settings,
      allowedHosts
    }),
    "success",
    `Removed ${host}.`
  );
}

export function createTitlePreview(sampleTitle, value) {
  const validation = validateTitleReplacement({
    pattern: value.pattern,
    replaceWith: value.replaceWith,
    flags: value.caseInsensitive ? "gi" : "g"
  });
  if (!validation.valid) {
    return {
      status: "invalid",
      output: null,
      message: titleReplacementMessage(validation.error)
    };
  }

  const expression = new RegExp(
    validation.value.pattern,
    validation.value.flags
  );
  if (!expression.test(sampleTitle)) {
    return {
      status: "no-match",
      output: sampleTitle,
      message: "No match: title will stay unchanged"
    };
  }

  expression.lastIndex = 0;
  return {
    status: "transformed",
    output: sampleTitle.replace(expression, validation.value.replaceWith),
    message: null
  };
}
