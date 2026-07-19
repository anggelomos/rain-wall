import { hostCoversHost } from "../shared/domain-matching.js";
import {
  domainToMatchPattern,
  hostToExactMatchPattern
} from "../shared/match-patterns.js";

export const MANAGED_RUNTIME_ID = "rainwall-managed-hosts";
export const PREHIDE_ID_PREFIX = "rainwall-prehide-";

const COMMON_REGISTRATION_FIELDS = {
  runAt: "document_start",
  persistAcrossSessions: true
};

function prehideRegistrationId(domain) {
  return `${PREHIDE_ID_PREFIX}${domain.replaceAll(".", "-")}`;
}

function coveredAllowedHosts(domain, allowedHosts) {
  return allowedHosts.filter((host) => hostCoversHost(domain, host));
}

export function buildDesiredRegistrations(settings, activeSessions = []) {
  const enabledRules = settings.blockedSites.filter((rule) => rule.enabled);
  if (enabledRules.length === 0) return [];

  const productiveSessionDomains = new Set(activeSessions
    .filter((session) =>
      session?.mode === "productive" &&
      ["active", "warning"].includes(session.status)
    )
    .map((session) => session.normalizedDomain));

  const runtimeExcludeMatches = [
    ...new Set(enabledRules.flatMap((rule) =>
      coveredAllowedHosts(rule.domain, settings.allowedHosts)
    ))
  ].map(hostToExactMatchPattern);

  const runtimeRegistration = {
    id: MANAGED_RUNTIME_ID,
    matches: enabledRules.map((rule) => domainToMatchPattern(rule.domain)),
    excludeMatches: runtimeExcludeMatches,
    js: ["content/content.js"],
    css: ["content/content.css"],
    ...COMMON_REGISTRATION_FIELDS
  };

  const prehideRegistrations = enabledRules
    .filter((rule) => !productiveSessionDomains.has(rule.domain))
    .map((rule) => ({
    id: prehideRegistrationId(rule.domain),
    matches: [domainToMatchPattern(rule.domain)],
    excludeMatches: coveredAllowedHosts(
      rule.domain,
      settings.allowedHosts
    ).map(hostToExactMatchPattern),
    js: ["content/prehide.js"],
    css: ["content/prehide.css"],
    ...COMMON_REGISTRATION_FIELDS
    }));

  return [runtimeRegistration, ...prehideRegistrations];
}

function isRainWallRegistration(id) {
  return id === MANAGED_RUNTIME_ID || id.startsWith(PREHIDE_ID_PREFIX);
}

function normalizeRegistration(registration) {
  const sorted = (value) => [...(value ?? [])].sort();

  return {
    id: registration.id,
    matches: sorted(registration.matches),
    excludeMatches: sorted(registration.excludeMatches),
    js: sorted(registration.js),
    css: sorted(registration.css),
    runAt: registration.runAt ?? "document_idle",
    persistAcrossSessions: registration.persistAcrossSessions ?? true
  };
}

function registrationsEqual(first, second) {
  return JSON.stringify(normalizeRegistration(first)) ===
    JSON.stringify(normalizeRegistration(second));
}

export function planRegistrationReconciliation(current, desired) {
  const currentManaged = current.filter((registration) =>
    isRainWallRegistration(registration.id)
  );
  const currentById = new Map(
    currentManaged.map((registration) => [registration.id, registration])
  );
  const desiredById = new Map(
    desired.map((registration) => [registration.id, registration])
  );

  const register = desired.filter((registration) =>
    !currentById.has(registration.id)
  );
  const update = desired.filter((registration) => {
    const currentRegistration = currentById.get(registration.id);
    return currentRegistration &&
      !registrationsEqual(currentRegistration, registration);
  });
  const unregisterIds = currentManaged
    .filter((registration) => !desiredById.has(registration.id))
    .map((registration) => registration.id);

  return {
    register,
    update,
    unregisterIds
  };
}

export function createRegistrationManager(scripting) {
  return {
    async reconcile(settings, activeSessions = []) {
      const current = await scripting.getRegisteredContentScripts();
      const desired = buildDesiredRegistrations(settings, activeSessions);
      const plan = planRegistrationReconciliation(current, desired);

      if (plan.unregisterIds.length > 0) {
        await scripting.unregisterContentScripts({
          ids: plan.unregisterIds
        });
      }
      if (plan.update.length > 0) {
        await scripting.updateContentScripts(plan.update);
      }
      if (plan.register.length > 0) {
        await scripting.registerContentScripts(plan.register);
      }

      return plan;
    }
  };
}
