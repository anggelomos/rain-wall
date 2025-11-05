// Default websites to intercept
const DEFAULT_WEBSITES = [
  "youtube.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
  "reddit.com",
  "twitch.com",
  "twitch.tv",
  "web.whatsapp.com",
];

// Default valid subdomains that should NOT be intercepted
const DEFAULT_VALID_SUBDOMAINS = ["music.youtube.com"];

const MOOD_OPTIONS = [
  { emoji: "🙂", label: "Neutral" },
  { emoji: "🙂", label: "Curioso" },
  { emoji: "🤩", label: "Emocionado" },
  { emoji: "😵‍💫", label: "Ansioso" },
  { emoji: "🫡", label: "Enfocado" },
  { emoji: "🥴", label: "Desregulado" },
];

const REASON_OPTIONS = [
  { emoji: "🔍", label: "Busqueda" },
  { emoji: "💭", label: "Recuerdo" },
  { emoji: "📚", label: "Aprendizaje" },
  { emoji: "🔄", label: "Compulsivo" },
];

const DEFAULT_BREATHING_CYCLES = 3;
const BREATH_COUNT_OPTIONS = [2, 3, 4, 5];

// Time limit options (in minutes)
const TIME_LIMIT_OPTIONS = [5, 15, 30, 45, 60];
const DEFAULT_TIME_LIMIT = 15;

// Store the current lists
let websitesToIntercept = DEFAULT_WEBSITES;
let validSubdomains = DEFAULT_VALID_SUBDOMAINS;
let backendEndpoint = "";

// Minimum character requirement for reflection
const MIN_CHARS = 20;

// Load website list and valid subdomains from storage
async function loadWebsiteList() {
  try {
    const result = await chrome.storage.sync.get([
      "interceptWebsites",
      "validSubdomains",
      "backendEndpoint",
    ]);

    if (result.interceptWebsites && Array.isArray(result.interceptWebsites)) {
      websitesToIntercept = result.interceptWebsites;
    } else {
      // Save default list to storage
      await chrome.storage.sync.set({ interceptWebsites: DEFAULT_WEBSITES });
      websitesToIntercept = DEFAULT_WEBSITES;
    }

    if (result.validSubdomains && Array.isArray(result.validSubdomains)) {
      validSubdomains = result.validSubdomains;
    } else {
      // Save default valid subdomains to storage
      await chrome.storage.sync.set({
        validSubdomains: DEFAULT_VALID_SUBDOMAINS,
      });
      validSubdomains = DEFAULT_VALID_SUBDOMAINS;
    }

    if (result.backendEndpoint && typeof result.backendEndpoint === "string") {
      backendEndpoint = result.backendEndpoint;
    } else {
      backendEndpoint = "";
    }
  } catch (error) {
    console.log("Could not load website list, using defaults:", error);
    websitesToIntercept = DEFAULT_WEBSITES;
    validSubdomains = DEFAULT_VALID_SUBDOMAINS;
  }
}

// Check if current website should be intercepted
function shouldInterceptCurrentSite() {
  const currentHostname = window.location.hostname.toLowerCase();

  // First, check if this is a valid subdomain that should be allowed
  const isValidSubdomain = validSubdomains.some(
    (subdomain) =>
      currentHostname === subdomain.toLowerCase() ||
      currentHostname.endsWith("." + subdomain.toLowerCase())
  );

  if (isValidSubdomain) {
    return false; // Don't intercept valid subdomains
  }

  // Then check if the main domain should be intercepted
  return websitesToIntercept.some((website) =>
    currentHostname.includes(website.toLowerCase())
  );
}

// Wait for the DOM to be ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initInterceptPage);
} else {
  initInterceptPage();
}

async function initInterceptPage() {
  // Load the website list first
  await loadWebsiteList();

  // Check for active timer first (even on allowed sites)
  checkForActiveTimer();

  // Check if we should intercept this website
  if (shouldInterceptCurrentSite()) {
    createInterceptOverlay();
  }
}

function createInterceptOverlay() {
  // Prevent creation of duplicate overlays
  if (document.getElementById("rainwall-intercept-overlay")) {
    return;
  }

  // Create the overlay container
  const overlay = document.createElement("div");
  overlay.id = "rainwall-intercept-overlay";
  overlay.className = "rainwall-overlay";

  // Create the intercept page content
  const interceptContent = document.createElement("div");
  interceptContent.className = "rainwall-intercept-content";

  // Get the current site name for personalized message
  const siteName = window.location.hostname.replace("www.", "");

  const moodButtonsHtml = MOOD_OPTIONS.map(
    (option) => `
    <button class="rainwall-mood-btn" data-mood="${option.label}">
      <span class="rainwall-mood-emoji">${option.emoji}</span>
      <span class="rainwall-mood-label">${option.label}</span>
    </button>
  `
  ).join("");

  const reasonButtonsHtml = REASON_OPTIONS.map(
    (option) => `
    <button class="rainwall-mood-btn" data-reason="${option.label}">
      <span class="rainwall-mood-emoji">${option.emoji}</span>
      <span class="rainwall-mood-label">${option.label}</span>
    </button>
  `
  ).join("");

  const breathCountOptionsHtml = BREATH_COUNT_OPTIONS.map(
    (count) => `
    <option value="${count}" ${
      count === DEFAULT_BREATHING_CYCLES ? "selected" : ""
    }>
      ${count} ${count === 1 ? "round" : "rounds"}
    </option>
  `
  ).join("");

  // Add the intercept page HTML content
  interceptContent.innerHTML = `
    <div class="rainwall-container">
      <h1>RainWall</h1>
      <p>Take a moment to reflect before browsing ${siteName}.</p>
      <p>How are you feeling right now?</p>
      <div class="rainwall-breathing">
        <div class="rainwall-breathing-controls">
          <label for="rainwall-breath-duration">Pace</label>
          <select id="rainwall-breath-duration">
            <option value="3000">Brisk · 3s inhale/exhale</option>
            <option value="4000" selected>Steady · 4s inhale/exhale</option>
            <option value="5000">Slow · 5s inhale/exhale</option>
          </select>
          <label for="rainwall-breath-rounds">Rounds</label>
          <select id="rainwall-breath-rounds">
            ${breathCountOptionsHtml}
          </select>
          <button id="rainwall-breath-btn" class="rainwall-btn rainwall-btn-tertiary">
            Start guided breathing
          </button>
        </div>
        <div class="rainwall-breath-visual" id="rainwall-breath-visual">
          <div class="rainwall-breath-circle" id="rainwall-breath-circle"></div>
          <div class="rainwall-breath-instruction" id="rainwall-breath-instruction">Ready</div>
        </div>
      </div>

      <div class="rainwall-mood-grid">
        ${moodButtonsHtml}
      </div>

      <p>Why are you here?</p>
      <div class="rainwall-mood-grid">
        ${reasonButtonsHtml}
      </div>

      <div class="rainwall-textarea-container">
        <textarea 
          class="rainwall-textarea" 
          rows="4"
          id="rainwall-reflection-textarea"
          placeholder="Take a moment to reflect on your intentions..."
        ></textarea>
        <div class="rainwall-char-counter">
          <span id="rainwall-char-count">0</span> / ${MIN_CHARS} characters
        </div>
        <p class="rainwall-input-hint" id="rainwall-reflection-hint">
          Share a concrete intention.
        </p>
      </div>

      <div class="rainwall-time-limit-container">
        <label for="rainwall-time-limit-slider">Time limit for this visit:</label>
        <div class="rainwall-slider-wrapper">
          <input 
            type="range" 
            id="rainwall-time-limit-slider" 
            class="rainwall-time-slider"
            min="0"
            max="${TIME_LIMIT_OPTIONS.length - 1}"
            value="${TIME_LIMIT_OPTIONS.indexOf(DEFAULT_TIME_LIMIT)}"
            step="1"
          />
          <div class="rainwall-slider-labels">
            ${TIME_LIMIT_OPTIONS.map(min => `<span>${min}m</span>`).join('')}
          </div>
        </div>
        <span id="rainwall-selected-time" style="display: none;">${DEFAULT_TIME_LIMIT}</span>
      </div>
      
      <div class="rainwall-actions">
        <button id="rainwall-close" class="rainwall-btn rainwall-btn-primary">Close Tab</button>
        <button id="rainwall-continue" class="rainwall-btn rainwall-btn-secondary" disabled>
          Continue to ${siteName}
        </button>
        
      </div>
    </div>
  `;

  overlay.appendChild(interceptContent);
  document.body.appendChild(overlay);

  wireUpOverlayInteractions(siteName);
}

function wireUpOverlayInteractions(siteName) {
  const continueButton = document.getElementById("rainwall-continue");
  const closeButton = document.getElementById("rainwall-close");
  const textarea = document.getElementById("rainwall-reflection-textarea");
  const charCountSpan = document.getElementById("rainwall-char-count");
  const hint = document.getElementById("rainwall-reflection-hint");
  const moodButtons = document.querySelectorAll(".rainwall-mood-btn[data-mood]");
  const reasonButtons = document.querySelectorAll(".rainwall-mood-btn[data-reason]");
  const breathButton = document.getElementById("rainwall-breath-btn");
  const breathDurationSelect = document.getElementById(
    "rainwall-breath-duration"
  );
  const breathCircle = document.getElementById("rainwall-breath-circle");
  const breathInstruction = document.getElementById(
    "rainwall-breath-instruction"
  );
  const breathRoundsSelect = document.getElementById("rainwall-breath-rounds");
  const timeLimitSlider = document.getElementById("rainwall-time-limit-slider");
  const selectedTimeDisplay = document.getElementById("rainwall-selected-time");

  if (
    !continueButton ||
    !closeButton ||
    !textarea ||
    !hint ||
    !breathButton ||
    !breathDurationSelect ||
    !breathCircle ||
    !breathInstruction ||
    !breathRoundsSelect ||
    !timeLimitSlider ||
    !selectedTimeDisplay
  ) {
    return;
  }

  let selectedMood = "";
  let selectedReason = "";
  let breathingCompleted = false;
  let breathingInProgress = false;
  let selectedTimeLimit = TIME_LIMIT_OPTIONS[timeLimitSlider.value];

  closeButton.addEventListener("click", closeTab);
  continueButton.addEventListener("click", async () => {
    const reflection = `${textarea.value.trim()} - ${siteName} - ${selectedTimeLimit}m`;
    const mood = selectedMood;
    const reason = selectedReason;

    continueButton.disabled = true;
    continueButton.classList.remove("rainwall-btn-ready");
    continueButton.textContent = `Opening ${siteName}...`;

    await sendReflectionLog({ mood, reason, reflection });
    hideOverlay();
    startCountdownTimer(selectedTimeLimit);
  });

  timeLimitSlider.addEventListener("input", () => {
    selectedTimeLimit = TIME_LIMIT_OPTIONS[timeLimitSlider.value];
    selectedTimeDisplay.textContent = selectedTimeLimit;
  });

  moodButtons.forEach((button) => {
    button.addEventListener("click", () => {
      moodButtons.forEach((btn) => btn.classList.remove("selected"));
      button.classList.add("selected");
      selectedMood = button.dataset.mood || "";
      updateFormState();
    });
  });

  reasonButtons.forEach((button) => {
    button.addEventListener("click", () => {
      reasonButtons.forEach((btn) => btn.classList.remove("selected"));
      button.classList.add("selected");
      selectedReason = button.dataset.reason || "";
      updateFormState();
    });
  });

  textarea.addEventListener("input", () => {
    const trimmedLength = textarea.value.trim().length;
    if (charCountSpan) {
      charCountSpan.textContent = textarea.value.length;
    }
    const valid = isReflectionMeaningful(textarea.value);
    if (!valid) {
      hint.textContent =
        trimmedLength < MIN_CHARS
          ? `Add ${Math.max(
              MIN_CHARS - trimmedLength,
              0
            )} more meaningful characters.`
          : "Use varied words—no filler, emojis, or single repeated characters.";
      hint.classList.add("invalid");
    } else {
      hint.textContent = "Thanks for the thoughtful reflection.";
      hint.classList.remove("invalid");
    }
    updateFormState();
  });

  breathButton.addEventListener("click", async () => {
    if (breathingInProgress) {
      return;
    }
    breathingInProgress = true;
    breathingCompleted = false;
    updateFormState();
    breathButton.textContent = "Breathing in progress...";
    breathButton.disabled = true;
    breathButton.classList.remove("rainwall-btn-complete");
    await runBreathingSequence({
      circleEl: breathCircle,
      instructionEl: breathInstruction,
      pace: Number(breathDurationSelect.value) || 4000,
      rounds: Number(breathRoundsSelect.value) || DEFAULT_BREATHING_CYCLES,
    });
    breathButton.textContent = "Breathing complete ✓";
    breathingCompleted = true;
    breathingInProgress = false;
    breathButton.disabled = false;
    breathButton.classList.add("rainwall-btn-complete");
    updateFormState();
  });

  function updateFormState() {
    const reflectionReady = isReflectionMeaningful(textarea.value);
    const canContinue = reflectionReady && !!selectedMood && !!selectedReason && breathingCompleted;
    continueButton.disabled = !canContinue;
    continueButton.classList.toggle("rainwall-btn-ready", canContinue);
    continueButton.setAttribute("aria-disabled", String(!canContinue));
    continueButton.textContent = canContinue
      ? `Continue to ${siteName}`
      : "Complete all steps to continue";
  }

  if (charCountSpan) {
    charCountSpan.textContent = textarea.value.length;
  }
  updateFormState();
}

function isReflectionMeaningful(text) {
  if (!text) {
    return false;
  }
  const trimmed = text.trim();
  if (trimmed.length < MIN_CHARS) {
    return false;
  }
  const condensed = trimmed.replace(/\s+/g, "");
  if (!condensed) {
    return false;
  }
  const uniqueChars = new Set(condensed.toLowerCase());
  return uniqueChars.size >= 5;
}

async function runBreathingSequence({ circleEl, instructionEl, pace, rounds }) {
  const totalRounds = rounds > 0 ? rounds : DEFAULT_BREATHING_CYCLES;
  for (let i = 0; i < totalRounds; i++) {
    await animateBreathPhase({
      circleEl,
      instructionEl,
      label: "Inhale",
      expand: true,
      duration: pace,
      cycle: i + 1,
      totalRounds,
    });
    await animateBreathPhase({
      circleEl,
      instructionEl,
      label: "Exhale",
      expand: false,
      duration: pace,
      cycle: i + 1,
      totalRounds,
    });
  }
  instructionEl.textContent = "Well done";
}

function animateBreathPhase({
  circleEl,
  instructionEl,
  label,
  expand,
  duration,
  cycle,
  totalRounds,
}) {
  return new Promise((resolve) => {
    if (!circleEl || !instructionEl) {
      resolve();
      return;
    }
    circleEl.style.setProperty("--rainwall-breath-duration", `${duration}ms`);
    circleEl.classList.toggle("expand", expand);
    instructionEl.textContent = `${label} (${cycle}/${totalRounds})`;
    setTimeout(resolve, duration);
  });
}

function hideOverlay() {
  const overlay = document.getElementById("rainwall-intercept-overlay");
  if (overlay) {
    overlay.style.display = "none";
  }
}

function closeTab() {
  // Send message to background script to close the tab
  chrome.runtime.sendMessage({ action: "closeTab" }, (response) => {
    // Fallback to window.close() if the extension method fails
    if (!response || !response.success) {
      window.close();
    }
  });
}

let countdownInterval = null;

function startCountdownTimer(minutes) {
  // Calculate end time
  const endTime = Date.now() + minutes * 60 * 1000;
  
  // Store end time in sessionStorage so it persists across page navigation
  sessionStorage.setItem('rainwall-timer-end', endTime);
  
  // Create timer display
  createTimerDisplay();
  
  // Start countdown
  updateTimerDisplay(endTime);
  
  if (countdownInterval) {
    clearInterval(countdownInterval);
  }
  
  countdownInterval = setInterval(() => {
    const timeLeft = endTime - Date.now();
    
    if (timeLeft <= 0) {
      clearInterval(countdownInterval);
      countdownInterval = null;
      sessionStorage.removeItem('rainwall-timer-end');
      closeTab();
    } else {
      updateTimerDisplay(endTime);
    }
  }, 1000);
}

function createTimerDisplay() {
  // Don't create duplicate timer
  if (document.getElementById('rainwall-countdown-timer')) {
    return;
  }
  
  const timerDiv = document.createElement('div');
  timerDiv.id = 'rainwall-countdown-timer';
  timerDiv.className = 'rainwall-countdown';
  timerDiv.setAttribute('data-position', 'top-right'); // Default position
  timerDiv.innerHTML = `
    <div class="rainwall-countdown-content">
      <span class="rainwall-countdown-time" id="rainwall-countdown-time">--:--</span>
      <button class="rainwall-countdown-move" id="rainwall-countdown-move">Move</button>
    </div>
  `;
  document.body.appendChild(timerDiv);
  
  // Add click handler for the Move button
  const moveButton = document.getElementById('rainwall-countdown-move');
  moveButton.addEventListener('click', cycleTimerPosition);
}

function cycleTimerPosition() {
  const timerDiv = document.getElementById('rainwall-countdown-timer');
  if (!timerDiv) return;
  
  const currentPosition = timerDiv.getAttribute('data-position');
  let nextPosition;
  
  // Cycle through positions: top-right → bottom-right → bottom-left → top-left → top-right
  switch (currentPosition) {
    case 'top-right':
      nextPosition = 'bottom-right';
      break;
    case 'bottom-right':
      nextPosition = 'bottom-left';
      break;
    case 'bottom-left':
      nextPosition = 'top-left';
      break;
    case 'top-left':
      nextPosition = 'top-right';
      break;
    default:
      nextPosition = 'top-right';
  }
  
  timerDiv.setAttribute('data-position', nextPosition);
}

function updateTimerDisplay(endTime) {
  const timeLeft = Math.max(0, endTime - Date.now());
  const minutes = Math.floor(timeLeft / 60000);
  const seconds = Math.floor((timeLeft % 60000) / 1000);
  
  const timeDisplay = document.getElementById('rainwall-countdown-time');
  if (timeDisplay) {
    timeDisplay.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    // Add warning class when under 1 minute
    const timerDiv = document.getElementById('rainwall-countdown-timer');
    if (timerDiv) {
      if (timeLeft < 60000) {
        timerDiv.classList.add('rainwall-countdown-warning');
      } else {
        timerDiv.classList.remove('rainwall-countdown-warning');
      }
    }
  }
}

// Check if there's an active timer when page loads
function checkForActiveTimer() {
  const endTime = sessionStorage.getItem('rainwall-timer-end');
  if (endTime) {
    const timeLeft = parseInt(endTime) - Date.now();
    if (timeLeft > 0) {
      createTimerDisplay();
      updateTimerDisplay(parseInt(endTime));
      
      if (countdownInterval) {
        clearInterval(countdownInterval);
      }
      
      countdownInterval = setInterval(() => {
        const remaining = parseInt(endTime) - Date.now();
        
        if (remaining <= 0) {
          clearInterval(countdownInterval);
          countdownInterval = null;
          sessionStorage.removeItem('rainwall-timer-end');
          closeTab();
        } else {
          updateTimerDisplay(parseInt(endTime));
        }
      }, 1000);
    } else {
      // Timer expired while navigating
      sessionStorage.removeItem('rainwall-timer-end');
      closeTab();
    }
  }
}

async function sendReflectionLog({ mood, reason, reflection }) {
  if (!backendEndpoint) {
    return;
  }
  
  if (!mood || !reason || !reflection) {
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      action: "logReflection",
      payload: {
        tags: [mood.toLowerCase(), reason.toLowerCase()],
        log: reflection,
      },
    });

    if (!response || !response.success) {
      console.warn("RainWall backend rejected reflection log:", response);
    }
  } catch (error) {
    console.warn("RainWall could not send reflection log:", error);
  }
}

// Listen for navigation changes (for Single Page Applications)
let currentUrl = window.location.href;
const observer = new MutationObserver(async () => {
  if (window.location.href !== currentUrl) {
    currentUrl = window.location.href;
    // Reload website list in case it was updated
    await loadWebsiteList();
    if (shouldInterceptCurrentSite()) {
      // Small delay to ensure page has loaded
      setTimeout(createInterceptOverlay, 100);
    }
  }
});

observer.observe(document, { subtree: true, childList: true });

// Listen for storage changes to update website list in real-time
if (chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === "sync" && changes.interceptWebsites) {
      websitesToIntercept =
        changes.interceptWebsites.newValue || DEFAULT_WEBSITES;
    }
    if (namespace === "sync" && changes.validSubdomains) {
      validSubdomains =
        changes.validSubdomains.newValue || DEFAULT_VALID_SUBDOMAINS;
    }
    if (namespace === "sync" && changes.backendEndpoint) {
      const newEndpoint = changes.backendEndpoint.newValue;
      backendEndpoint = typeof newEndpoint === "string" ? newEndpoint : "";
    }
  });
}
