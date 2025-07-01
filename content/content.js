// Default websites to intercept
const DEFAULT_WEBSITES = [
  'youtube.com',
  'facebook.com',
  'instagram.com',
  'twitter.com',
  'x.com',
  'tiktok.com',
  'reddit.com',
  'twitch.com',
  'twitch.tv',
];

// Default valid subdomains that should NOT be intercepted
const DEFAULT_VALID_SUBDOMAINS = [
  'music.youtube.com',
];

// Store the current lists
let websitesToIntercept = DEFAULT_WEBSITES;
let validSubdomains = DEFAULT_VALID_SUBDOMAINS;

// Minimum character requirement for reflection
const MIN_CHARS = 40;

// Load website list and valid subdomains from storage
async function loadWebsiteList() {
  try {
    const result = await chrome.storage.sync.get(['interceptWebsites', 'validSubdomains']);
    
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
      await chrome.storage.sync.set({ validSubdomains: DEFAULT_VALID_SUBDOMAINS });
      validSubdomains = DEFAULT_VALID_SUBDOMAINS;
    }
  } catch (error) {
    console.log('Could not load website list, using defaults:', error);
    websitesToIntercept = DEFAULT_WEBSITES;
    validSubdomains = DEFAULT_VALID_SUBDOMAINS;
  }
}

// Check if current website should be intercepted
function shouldInterceptCurrentSite() {
  const currentHostname = window.location.hostname.toLowerCase();
  
  // First, check if this is a valid subdomain that should be allowed
  const isValidSubdomain = validSubdomains.some(subdomain => 
    currentHostname === subdomain.toLowerCase() || 
    currentHostname.endsWith('.' + subdomain.toLowerCase())
  );
  
  if (isValidSubdomain) {
    return false; // Don't intercept valid subdomains
  }
  
  // Then check if the main domain should be intercepted
  return websitesToIntercept.some(website => 
    currentHostname.includes(website.toLowerCase())
  );
}

// Wait for the DOM to be ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initInterceptPage);
} else {
  initInterceptPage();
}

async function initInterceptPage() {
  // Load the website list first
  await loadWebsiteList();
  
  // Check if we should intercept this website
  if (shouldInterceptCurrentSite()) {
    createInterceptOverlay();
  }
}

function createInterceptOverlay() {
  // Prevent creation of duplicate overlays
  if (document.getElementById('rainwall-intercept-overlay')) {
    return;
  }

  // Create the overlay container
  const overlay = document.createElement('div');
  overlay.id = 'rainwall-intercept-overlay';
  overlay.className = 'rainwall-overlay';

  // Create the intercept page content
  const interceptContent = document.createElement('div');
  interceptContent.className = 'rainwall-intercept-content';
  
  // Get the current site name for personalized message
  const siteName = window.location.hostname.replace('www.', '');
  
  // Add the intercept page HTML content
  interceptContent.innerHTML = `
    <div class="rainwall-container">
      <h1>RainWall</h1>
      <p>Take a moment to reflect before browsing ${siteName}.</p>
      <p>How are you feeling right now?</p>
      <div class="rainwall-mood-grid">
        <button class="rainwall-mood-btn" title="happy">😀</button>
        <button class="rainwall-mood-btn" title="excited">😁</button>
        <button class="rainwall-mood-btn" title="relieved">😅</button>
        <button class="rainwall-mood-btn" title="neutral">😐</button>
        <button class="rainwall-mood-btn" title="annoyed">🙄</button>
        <button class="rainwall-mood-btn" title="frustrated">😣</button>
        <button class="rainwall-mood-btn" title="disappointed">😥</button>
        <button class="rainwall-mood-btn" title="surprised">😮</button>
        <button class="rainwall-mood-btn" title="tired">😫</button>
        <button class="rainwall-mood-btn" title="anxious">😰</button>
        <button class="rainwall-mood-btn" title="sad">😔</button>
        <button class="rainwall-mood-btn" title="confused">😕</button>
        <button class="rainwall-mood-btn" title="disappointed">☹️</button>
        <button class="rainwall-mood-btn" title="distressed">😧</button>
        <button class="rainwall-mood-btn" title="fearful">😨</button>
        <button class="rainwall-mood-btn" title="overwhelmed">🥵</button>
        <button class="rainwall-mood-btn" title="angry">😡</button>
        <button class="rainwall-mood-btn" title="content">😌</button>
      </div>

      <p>Why are you here?</p>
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
      </div>
      
      <div class="rainwall-actions">
        <button id="rainwall-close" class="rainwall-btn rainwall-btn-primary">Close Tab</button>
        <button id="rainwall-continue" class="rainwall-btn rainwall-btn-secondary" style="display: none;">Continue to ${siteName}</button>
        
      </div>
    </div>
  `;

  overlay.appendChild(interceptContent);
  document.body.appendChild(overlay);

  // Add event listeners
  document.getElementById('rainwall-continue').addEventListener('click', hideOverlay);
  document.getElementById('rainwall-close').addEventListener('click', closeTab);
  
  // Add event listeners for mood buttons
  const moodButtons = document.querySelectorAll('.rainwall-mood-btn');
  moodButtons.forEach(button => {
    button.addEventListener('click', function() {
      // Remove selected class from all buttons
      moodButtons.forEach(btn => btn.classList.remove('selected'));
      // Add selected class to clicked button
      this.classList.add('selected');
    });
  });

  // Add character counter functionality
  const textarea = document.getElementById('rainwall-reflection-textarea');
  const charCountSpan = document.getElementById('rainwall-char-count');
  const continueButton = document.getElementById('rainwall-continue');

  if (textarea && charCountSpan && continueButton) {
    textarea.addEventListener('input', function() {
      const currentLength = this.value.length;
      charCountSpan.textContent = currentLength;
      
      // Show continue button only if character count exceeds minimum
      if (currentLength >= MIN_CHARS) {
        continueButton.style.display = 'inline-block';
      } else {
        continueButton.style.display = 'none';
      }
    });
  }
}

function hideOverlay() {
  const overlay = document.getElementById('rainwall-intercept-overlay');
  if (overlay) {
    overlay.style.display = 'none';
  }
}

function closeTab() {
  // Send message to background script to close the tab
  chrome.runtime.sendMessage({ action: 'closeTab' }, (response) => {
    // Fallback to window.close() if the extension method fails
    if (!response || !response.success) {
      window.close();
    }
  });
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
    if (namespace === 'sync' && changes.interceptWebsites) {
      websitesToIntercept = changes.interceptWebsites.newValue || DEFAULT_WEBSITES;
    }
    if (namespace === 'sync' && changes.validSubdomains) {
      validSubdomains = changes.validSubdomains.newValue || DEFAULT_VALID_SUBDOMAINS;
    }
  });
}
