import { createSettingsStorage } from "../shared/settings-storage.js";
import { LOCAL_EVENTS_KEY } from "../shared/event-store.js";
import { formatSummaryMinutes, summarizeToday } from "../shared/today-summary.js";
import {
  addAllowedHost,
  addBlockedSite,
  changeBlockedSiteCategory,
  createTitlePreview,
  removeAllowedHost,
  removeBlockedSite,
  setTitleReplacement
} from "./site-manager-model.js";

const settingsStorage = createSettingsStorage(chrome.storage.sync);
const DEFAULT_PREVIEW_TITLE = "Test preview title - Rainwall";

const blockedFeedbackElement = document.querySelector("#blocked-feedback");
const allowedFeedbackElement = document.querySelector("#allowed-feedback");
const siteCountElement = document.querySelector("#site-count");
const allowedCountElement = document.querySelector("#allowed-count");
const siteListElement = document.querySelector("#site-list");
const allowedListElement = document.querySelector("#allowed-list");
const emptySitesElement = document.querySelector("#empty-sites");
const emptyAllowedElement = document.querySelector("#empty-allowed");
const addSiteForm = document.querySelector("#add-site-form");
const addAllowedForm = document.querySelector("#add-allowed-form");
const todaySummaryElement = document.querySelector("#today-summary");
const webhookForm = document.querySelector("#webhook-form");
const webhookUrlElement = document.querySelector("#webhook-url");
const webhookFeedbackElement = document.querySelector("#webhook-feedback");

let settings = await settingsStorage.getSettings();
webhookUrlElement.value = settings.webhookUrl;

function summaryMetric(value, label, className = "") {
  return `<div class="summary-metric ${className}"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`;
}

async function renderTodaySummary() {
  const stored = await chrome.storage.local.get(LOCAL_EVENTS_KEY);
  const summary = summarizeToday(stored[LOCAL_EVENTS_KEY]);
  todaySummaryElement.innerHTML = [
    summaryMetric(summary.cravingsLogged, "Cravings logged", "summary-wide"),
    summaryMetric(summary.productiveSessions, "Productive sessions"),
    summaryMetric(summary.distractionSessions, "Distraction sessions"),
    summaryMetric(formatSummaryMinutes(summary.productiveMinutes), "Productive time"),
    summaryMetric(formatSummaryMinutes(summary.distractionMinutes), "Distraction time")
  ].join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showFeedback(element, notice) {
  element.hidden = !notice;
  if (!notice) return;

  element.dataset.type = notice.type;
  element.textContent = notice.message;
}

function titleReplacementMarkup(rule) {
  const replacement = rule.titleReplacement;
  const pattern = replacement?.pattern ?? "";
  const replaceWith = replacement?.replaceWith ?? "";
  const caseInsensitive = replacement
    ? replacement.flags.includes("i")
    : true;

  return `
    <details class="advanced">
      <summary>Advanced configuration</summary>
      <form class="advanced-content" data-form="title-replacement" data-domain="${escapeHtml(rule.domain)}">
        <div class="advanced-section-title">
          Tab title replacement
          <span class="info-tip" tabindex="0" aria-label="What is tab title replacement for?">
            i
            <span class="info-tip-content" role="tooltip">
              For time-tracking apps that recognize a site by its tab title.
              Rewrite the title so productive time on this site is logged
              correctly. Leave the title text empty to turn it off.
            </span>
          </span>
        </div>
        <div class="advanced-grid">
          <label class="field">
            <span class="info-label">
              Title text to replace
              <span class="info-icon" title="JavaScript regular expressions are supported." aria-label="Regex is supported">i</span>
            </span>
            <input name="pattern" value="${escapeHtml(pattern)}">
          </label>
          <label class="field">
            <span>Replace with</span>
            <input
              name="replaceWith"
              maxlength="50"
              value="${escapeHtml(replaceWith)}"
            >
          </label>
        </div>
        <label class="checkbox-row">
          <input
            type="checkbox"
            name="caseInsensitive"
            ${caseInsensitive ? "checked" : ""}
          >
          Case-insensitive matching
        </label>
        <p class="helper">All matches are replaced. Capture groups such as $1 are supported.</p>
        <div class="preview-group">
          <label class="field">
            <span>Preview title</span>
            <input
              name="sampleTitle"
              value="${escapeHtml(DEFAULT_PREVIEW_TITLE)}"
              data-action="preview-input"
            >
          </label>
          <div class="preview" aria-live="polite">
            <p class="preview-label">Preview</p>
            <p class="preview-output" data-preview-output>
              ${escapeHtml(DEFAULT_PREVIEW_TITLE)}
            </p>
          </div>
        </div>
        <button class="button button-secondary" type="submit">
          Save title replacement
        </button>
      </form>
    </details>
  `;
}

function siteCardMarkup(rule) {
  const isDualUse = rule.category === "dual-use";

  return `
    <article class="site-card" data-domain="${escapeHtml(rule.domain)}">
      <div class="site-card-main">
        <div class="site-card-header">
          <h3 class="site-domain">${escapeHtml(rule.domain)}</h3>
        </div>
        <div class="site-controls">
          <label class="field">
            <span class="label-with-help">
              Category
              <span class="info-tip" tabindex="0" aria-label="What do the categories mean?">
                i
                <span class="info-tip-content" role="tooltip">
                  Sets how a site is treated. Distractive sites are always
                  blocked. Productive sites are blocked too, but can be opened
                  during a productive session (e.g. YouTube for tutorials).
                </span>
              </span>
            </span>
            <span class="select-wrap">
              <select data-action="category">
                <option value="distraction" ${rule.category === "distraction" ? "selected" : ""}>
                  Distractive
                </option>
                <option value="dual-use" ${isDualUse ? "selected" : ""}>
                  Productive
                </option>
              </select>
            </span>
          </label>
          <button
            class="button button-danger button-small"
            type="button"
            data-action="request-remove-site"
          >
            Remove
          </button>
          <div class="confirm-remove" data-confirm-remove hidden>
            <span>Are you sure you want to remove ${escapeHtml(rule.domain)}?</span>
            <button
              class="button button-secondary button-small"
              type="button"
              data-action="cancel-remove"
            >
              Cancel
            </button>
            <button
              class="button button-danger button-small"
              type="button"
              data-action="confirm-remove-site"
            >
              Remove
            </button>
          </div>
        </div>
      </div>
      ${isDualUse ? titleReplacementMarkup(rule) : ""}
    </article>
  `;
}

function siteGroupMarkup(key, title, rules, open) {
  const body = rules.length
    ? `<div class="site-group-list">${rules.map(siteCardMarkup).join("")}</div>`
    : `<p class="site-group-empty">No ${title.toLowerCase()} yet.</p>`;

  return `
    <details class="site-group" data-group="${key}" ${open ? "open" : ""}>
      <summary class="site-group-summary">
        <span class="site-group-title">${title}</span>
        <span class="count-badge">${rules.length}</span>
      </summary>
      ${body}
    </details>
  `;
}

function render(feedback = {}) {
  siteCountElement.textContent = settings.blockedSites.length;
  allowedCountElement.textContent = settings.allowedHosts.length;

  const openGroups = new Set(
    Array.from(
      siteListElement.querySelectorAll(".site-group[open]"),
      (group) => group.dataset.group
    )
  );
  const distractiveSites = settings.blockedSites.filter(
    (rule) => rule.category === "distraction"
  );
  const productiveSites = settings.blockedSites.filter(
    (rule) => rule.category === "dual-use"
  );
  siteListElement.innerHTML = settings.blockedSites.length
    ? siteGroupMarkup(
        "distraction",
        "Distractive sites",
        distractiveSites,
        openGroups.has("distraction")
      ) +
      siteGroupMarkup(
        "dual-use",
        "Productive sites",
        productiveSites,
        openGroups.has("dual-use")
      )
    : "";
  allowedListElement.innerHTML = settings.allowedHosts.map((host) => `
    <li class="allowed-item" data-host="${escapeHtml(host)}">
      <span>${escapeHtml(host)}</span>
      <button
        class="button button-danger button-small"
        type="button"
        data-action="request-remove-allowed"
      >
        Remove
      </button>
      <div class="confirm-remove" data-confirm-remove hidden>
        <span>Are you sure you want to remove ${escapeHtml(host)}?</span>
        <button
          class="button button-secondary button-small"
          type="button"
          data-action="cancel-remove"
        >
          Cancel
        </button>
        <button
          class="button button-danger button-small"
          type="button"
          data-action="confirm-remove-allowed"
        >
          Remove
        </button>
      </div>
    </li>
  `).join("");

  emptySitesElement.hidden = settings.blockedSites.length > 0;
  emptyAllowedElement.hidden = settings.allowedHosts.length > 0;
  showFeedback(
    blockedFeedbackElement,
    feedback.section === "blocked" ? feedback.notice : null
  );
  showFeedback(
    allowedFeedbackElement,
    feedback.section === "allowed" ? feedback.notice : null
  );

  document.querySelectorAll('[data-form="title-replacement"]').forEach(
    updatePreview
  );
}

async function applyResult(modelResult, options = {}) {
  const changed = modelResult.settings !== settings;
  if (changed) {
    settings = await settingsStorage.saveSettings(modelResult.settings);
  }
  render({
    notice: modelResult.notice,
    section: options.section ?? "blocked"
  });

  if (changed && options.resetForm) {
    options.resetForm.reset();
  }
}

function formDomain(element) {
  return element.closest("[data-domain]")?.dataset.domain;
}

function updatePreview(form) {
  const output = form.querySelector("[data-preview-output]");
  const fields = form.elements;
  if (!fields.pattern.value.trim()) {
    output.dataset.status = "no-match";
    output.textContent = "Add title text to replace to enable.";
    return;
  }

  const preview = createTitlePreview(fields.sampleTitle.value, {
    pattern: fields.pattern.value,
    replaceWith: fields.replaceWith.value,
    caseInsensitive: fields.caseInsensitive.checked
  });
  output.dataset.status = preview.status;
  output.textContent = preview.message ?? preview.output;
}

addSiteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(addSiteForm);
  await applyResult(
    addBlockedSite(settings, formData.get("site"), formData.get("category")),
    { resetForm: addSiteForm, section: "blocked" }
  );
});

addAllowedForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(addAllowedForm);
  await applyResult(
    addAllowedHost(settings, formData.get("host")),
    { resetForm: addAllowedForm, section: "allowed" }
  );
});

webhookForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const value = webhookUrlElement.value.trim();
  if (value) {
    try {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    } catch {
      showFeedback(webhookFeedbackElement, { type: "error", message: "Enter a valid HTTP or HTTPS webhook URL." });
      return;
    }
  }
  settings = await settingsStorage.updateSettings((current) => ({ ...current, webhookUrl: value }));
  webhookUrlElement.value = settings.webhookUrl;
  showFeedback(webhookFeedbackElement, { type: "success", message: value ? "Webhook saved. Pending events will sync automatically." : "Webhook disabled." });
});

document.addEventListener("click", async (event) => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;

  if (action === "request-remove-site" || action === "request-remove-allowed") {
    const container = event.target.closest("[data-domain], [data-host]");
    container.querySelector("[data-confirm-remove]").hidden = false;
    event.target.hidden = true;
  }
  if (action === "cancel-remove") {
    const container = event.target.closest("[data-domain], [data-host]");
    container.querySelector("[data-confirm-remove]").hidden = true;
    container.querySelector('[data-action^="request-remove"]').hidden = false;
  }
  if (action === "confirm-remove-site") {
    await applyResult(
      removeBlockedSite(settings, formDomain(event.target)),
      { section: "blocked" }
    );
  }
  if (action === "confirm-remove-allowed") {
    const host = event.target.closest("[data-host]")?.dataset.host;
    await applyResult(removeAllowedHost(settings, host), {
      section: "allowed"
    });
  }
});

document.addEventListener("change", async (event) => {
  const action = event.target.dataset.action;
  const domain = formDomain(event.target);

  if (action === "category") {
    await applyResult(
      changeBlockedSiteCategory(settings, domain, event.target.value),
      { section: "blocked" }
    );
  }
  if (
    event.target.name === "pattern" ||
    event.target.name === "replaceWith" ||
    event.target.name === "caseInsensitive"
  ) {
    updatePreview(event.target.closest('[data-form="title-replacement"]'));
  }
});

document.addEventListener("input", (event) => {
  if (
    event.target.dataset.action === "preview-input" ||
    event.target.name === "pattern" ||
    event.target.name === "replaceWith"
  ) {
    updatePreview(event.target.closest('[data-form="title-replacement"]'));
  }
});

document.addEventListener("submit", async (event) => {
  const form = event.target;
  const formType = form.dataset.form;
  if (!formType) return;

  event.preventDefault();
  const domain = formDomain(form);

  if (formType === "title-replacement") {
    const pattern = form.elements.pattern.value;
    const replacement = pattern.trim()
      ? {
          pattern,
          replaceWith: form.elements.replaceWith.value,
          caseInsensitive: form.elements.caseInsensitive.checked
        }
      : null;
    await applyResult(setTitleReplacement(settings, domain, replacement));
  }
});

render();
await renderTodaySummary();
