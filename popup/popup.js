// Default websites list
const DEFAULT_WEBSITES = [
  "youtube.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
  "reddit.com",
  "twitch.tv",
];

// Default valid subdomains list
const DEFAULT_VALID_SUBDOMAINS = [
  "music.youtube.com",
  "studio.youtube.com",
  "developers.facebook.com",
  "business.facebook.com",
];

let currentWebsites = [];
let currentSubdomains = [];
let currentBackendEndpoint = "";

// DOM elements
const newWebsiteInput = document.getElementById("newWebsite");
const addWebsiteBtn = document.getElementById("addWebsite");
const websiteList = document.getElementById("websiteList");

const newSubdomainInput = document.getElementById("newSubdomain");
const addSubdomainBtn = document.getElementById("addSubdomain");
const subdomainList = document.getElementById("subdomainList");

const backendEndpointInput = document.getElementById("backendEndpoint");
const addBackendEndpointBtn = document.getElementById("addBackendEndpoint");

const resetDefaultsBtn = document.getElementById("resetDefaults");
const clearAllBtn = document.getElementById("clearAll");

// Initialize popup
document.addEventListener("DOMContentLoaded", async () => {
  await loadData();
  setupEventListeners();
});

// Load websites and subdomains from storage
async function loadData() {
  try {
    const result = await chrome.storage.sync.get([
      "interceptWebsites",
      "validSubdomains",
      "backendEndpoint",
    ]);
    currentWebsites = result.interceptWebsites || DEFAULT_WEBSITES;
    currentSubdomains = result.validSubdomains || DEFAULT_VALID_SUBDOMAINS;
    currentBackendEndpoint = result.backendEndpoint || "";
    renderLists();
    updateBackendEndpointDisplay();
  } catch (error) {
    console.error("Error loading data:", error);
    currentWebsites = DEFAULT_WEBSITES;
    currentSubdomains = DEFAULT_VALID_SUBDOMAINS;
    currentBackendEndpoint = "";
    renderLists();
    updateBackendEndpointDisplay();
  }
}

// Save data to storage
async function saveData() {
  try {
    await chrome.storage.sync.set({
      interceptWebsites: currentWebsites,
      validSubdomains: currentSubdomains,
      backendEndpoint: currentBackendEndpoint,
    });
  } catch (error) {
    console.error("Error saving data:", error);
  }
}

// Render both lists
function renderLists() {
  renderWebsiteList();
  renderSubdomainList();
}

// Render the website list
function renderWebsiteList() {
  websiteList.innerHTML = "";

  if (currentWebsites.length === 0) {
    websiteList.innerHTML = `
      <div class="empty-state">
        <p>No websites to intercept</p>
      </div>
    `;
    return;
  }

  currentWebsites.forEach((website, index) => {
    const listItem = document.createElement("li");
    listItem.className = "website-item";
    listItem.innerHTML = `
      <span>${website}</span>
      <button class="remove-btn" data-type="website" data-index="${index}">Remove</button>
    `;
    websiteList.appendChild(listItem);
  });
}

// Render the subdomain list
function renderSubdomainList() {
  subdomainList.innerHTML = "";

  if (currentSubdomains.length === 0) {
    subdomainList.innerHTML = `
      <div class="empty-state">
        <p>No valid subdomains</p>
      </div>
    `;
    return;
  }

  currentSubdomains.forEach((subdomain, index) => {
    const listItem = document.createElement("li");
    listItem.className = "website-item";
    listItem.innerHTML = `
      <span>${subdomain}</span>
      <button class="remove-btn" data-type="subdomain" data-index="${index}">Remove</button>
    `;
    subdomainList.appendChild(listItem);
  });
}

// Add new website
function addWebsite() {
  const website = newWebsiteInput.value.trim().toLowerCase();

  if (!website) {
    return;
  }

  // Remove protocol and www if present
  const cleanWebsite = website
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, ""); // Remove path

  // Validate format
  if (!cleanWebsite.includes(".")) {
    alert("Please enter a valid website (e.g., example.com)");
    return;
  }

  // Check if already exists
  if (currentWebsites.includes(cleanWebsite)) {
    alert("This website is already in the list");
    return;
  }

  // Add to list
  currentWebsites.push(cleanWebsite);
  saveData();
  renderWebsiteList();
  newWebsiteInput.value = "";
}

// Add new subdomain
function addSubdomain() {
  const subdomain = newSubdomainInput.value.trim().toLowerCase();

  if (!subdomain) {
    return;
  }

  // Remove protocol and www if present
  const cleanSubdomain = subdomain
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, ""); // Remove path

  // Validate format (should have at least one dot for subdomain)
  if (!cleanSubdomain.includes(".") || cleanSubdomain.split(".").length < 2) {
    alert("Please enter a valid subdomain (e.g., music.youtube.com)");
    return;
  }

  // Check if already exists
  if (currentSubdomains.includes(cleanSubdomain)) {
    alert("This subdomain is already in the list");
    return;
  }

  // Add to list
  currentSubdomains.push(cleanSubdomain);
  saveData();
  renderSubdomainList();
  newSubdomainInput.value = "";
}

// Set backend endpoint
function setBackendEndpoint() {
  const endpoint = backendEndpointInput.value.trim();

  if (!endpoint) {
    alert("Please enter a backend endpoint URL");
    return;
  }

  // Validate URL format
  try {
    new URL(endpoint);
  } catch (error) {
    alert(
      "Please enter a valid URL (e.g., https://api.rainwall.com/v1/intercept)"
    );
    return;
  }

  // Save endpoint
  currentBackendEndpoint = endpoint;
  saveData();
  updateBackendEndpointDisplay();
  backendEndpointInput.value = "";
}

// Update backend endpoint display
function updateBackendEndpointDisplay() {
  if (currentBackendEndpoint) {
    backendEndpointInput.placeholder = `Current: ${currentBackendEndpoint}`;
  } else {
    backendEndpointInput.placeholder =
      "Enter backend endpoint (e.g., https://api.rainwall.com/v1/intercept)";
  }
}

// Remove item (website or subdomain)
function removeItem(type, index) {
  if (type === "website") {
    currentWebsites.splice(index, 1);
    renderWebsiteList();
  } else if (type === "subdomain") {
    currentSubdomains.splice(index, 1);
    renderSubdomainList();
  }
  saveData();
}

// Reset to defaults
async function resetToDefaults() {
  if (
    confirm("Reset to default lists? This will replace your current lists.")
  ) {
    currentWebsites = [...DEFAULT_WEBSITES];
    currentSubdomains = [...DEFAULT_VALID_SUBDOMAINS];
    await saveData();
    renderLists();
  }
}

// Clear all
async function clearAll() {
  if (confirm("Remove all websites and subdomains from the lists?")) {
    currentWebsites = [];
    currentSubdomains = [];
    await saveData();
    renderLists();
  }
}

// Setup event listeners
function setupEventListeners() {
  addWebsiteBtn.addEventListener("click", addWebsite);
  addSubdomainBtn.addEventListener("click", addSubdomain);
  addBackendEndpointBtn.addEventListener("click", setBackendEndpoint);

  newWebsiteInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      addWebsite();
    }
  });

  newSubdomainInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      addSubdomain();
    }
  });

  backendEndpointInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      setBackendEndpoint();
    }
  });

  // Handle remove button clicks for both lists
  document.addEventListener("click", (e) => {
    if (e.target.classList.contains("remove-btn")) {
      const type = e.target.dataset.type;
      const index = parseInt(e.target.dataset.index);
      removeItem(type, index);
    }
  });

  resetDefaultsBtn.addEventListener("click", resetToDefaults);
  clearAllBtn.addEventListener("click", clearAll);
}
