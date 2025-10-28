# RainWall Chrome Extension

A Chrome extension that promotes mindful browsing by intercepting distracting websites and encouraging intentional usage through reflection, mood tracking, and guided breathing exercises.

## Features

### 🛡️ Website Interception

- Automatically intercepts distracting websites before you access them
- Customizable list of websites to intercept (YouTube, Facebook, Instagram, Twitter/X, TikTok, Reddit, Twitch, WhatsApp Web, and more)
- Whitelist specific subdomains (e.g., music.youtube.com, studio.youtube.com) to allow productive sites

### 🧘 Mindfulness Tools

- **Mood Selection**: Choose from 6 mood options (Neutral, Curious, Excited, Anxious, Focused, Dysregulated)
- **Guided Breathing**: Customizable breathing exercises with adjustable pace (3-5 seconds) and rounds (2-5 cycles)
- **Intentional Reflection**: Write a meaningful reflection (minimum 20 characters with varied content) about your intentions before browsing

### 📊 Optional Backend Integration

- Configure a backend endpoint to log your mood and reflection data
- Track your browsing patterns and emotional states over time
- Fully optional - works perfectly without a backend

### 🎯 Smart Access Control

- All three steps (mood, breathing, reflection) must be completed before accessing the site
- Option to close the tab instead of continuing
- Real-time validation ensures meaningful reflections (no filler text or repeated characters)

## Installation

1. Clone or download this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right corner
4. Click "Load unpacked" and select the extension directory
5. The Rain Wall extension icon should appear in your toolbar

## Usage

### First-Time Setup

1. Click the RainWall extension icon in your toolbar
2. Configure which websites to intercept (defaults to common social media and entertainment sites)
3. Optionally add valid subdomains to whitelist (e.g., work-related YouTube channels)
4. (Optional) Configure a backend endpoint to log your reflections

### Daily Use

When you visit an intercepted website:

1. **Select Your Mood**: Choose how you're feeling from 6 emotional states
2. **Complete Breathing Exercise**: Follow the guided breathing animation (customizable pace and duration)
3. **Write Your Reflection**: Share your intentions for visiting the site (minimum 20 meaningful characters)
4. **Continue or Close**: Either proceed to the website or close the tab to avoid distraction

### Managing Settings

- **Add Websites**: Enter any domain to intercept (e.g., `tiktok.com`)
- **Whitelist Subdomains**: Allow specific subdomains like `music.youtube.com` or `developers.facebook.com`
- **Reset Defaults**: Restore the original list of intercepted websites
- **Clear All**: Remove all websites from the intercept list
- **Backend Endpoint**: Add a custom API endpoint to log your mood and reflection data

## File Structure

```
rain-wall/
├── manifest.json          # Extension configuration (Manifest V3)
├── popup/                 # Settings popup interface
│   ├── popup.html        #   - HTML structure for settings
│   ├── popup.css         #   - Modern styling for popup UI
│   └── popup.js          #   - Website management, subdomain handling
├── content/               # Content script (injected into pages)
│   ├── content.js        #   - Intercept overlay logic & mindfulness tools
│   └── content.css       #   - Overlay styling & animations
├── background/            # Background service worker
│   └── background.js     #   - Tab management, API communication
├── intercept_page/        # Fallback intercept page
│   └── intercept_page.html # - Static HTML fallback
├── icons/                 # Extension icons (16, 32, 48, 128px)
├── README.md             # This file
└── AGENTS.md             # Developer guidelines
```

## Development

The extension is built using Manifest V3 and includes:

- **Popup Interface**: Modern settings UI for managing websites, subdomains, and backend configuration
- **Content Script**: Injects the intercept overlay with mood tracking, breathing exercises, and reflection prompts
- **Background Worker**: Handles tab closing, API communication for logging reflections
- **Storage API**: Persists user preferences (websites to intercept, valid subdomains, backend endpoint)
- **Dynamic Website Detection**: Monitors URL changes for Single Page Applications (SPAs)

### Testing

1. Load the unpacked extension in Chrome via `chrome://extensions/`
2. Enable Developer Mode and click "Load unpacked"
3. Visit an intercepted site (e.g., youtube.com) to test the overlay
4. Check that music.youtube.com is NOT intercepted (valid subdomain)
5. Verify mood selection, breathing exercise, and reflection validation all work
6. Test the popup settings: add/remove websites and subdomains
7. Check `chrome://extensions/?errors` for any runtime errors

### Packaging for Distribution

```bash
# Create dist directory if it doesn't exist
mkdir -p dist

# Package the extension
zip -r dist/rain-wall.zip manifest.json background content popup intercept_page icons README.md
```

## Customization

You can customize the extension behavior by modifying:

### Intercept Logic (`content/content.js`)

- **Default websites**: Edit `DEFAULT_WEBSITES` array (lines 2-13)
- **Valid subdomains**: Edit `DEFAULT_VALID_SUBDOMAINS` array (lines 16)
- **Mood options**: Modify `MOOD_OPTIONS` array (lines 18-25)
- **Minimum reflection length**: Change `MIN_CHARS` constant (line 36)
- **Breathing cycles**: Adjust `DEFAULT_BREATHING_CYCLES` and `BREATH_COUNT_OPTIONS` (lines 27-28)

### Styling (`content/content.css`)

- Overlay appearance, colors, and animations
- Breathing circle animation and colors
- Button styles and hover effects

### Backend Integration (`background/background.js`)

- API communication format
- Error handling for backend requests

## Backend API Format

If you want to log mood and reflection data, configure a backend endpoint in the popup settings. The extension will send POST requests with the following format:

```json
{
  "emotion": "focused",
  "log": "I want to watch a tutorial on React hooks to improve my development skills."
}
```

Your backend should:

- Accept POST requests at the configured endpoint
- Return a success response (any 2xx status code)
- Handle the `emotion` (lowercase mood label) and `log` (reflection text) fields

Example backend implementation (Node.js/Express):

```javascript
app.post("/v1/intercept", (req, res) => {
  const { emotion, log } = req.body;
  // Store in your database
  console.log(`User feeling ${emotion}: ${log}`);
  res.json({ success: true });
});
```

## Philosophy & Use Cases

RainWall is designed to promote **intentional browsing** by creating a mindful pause before accessing potentially distracting websites. It helps you:

- **Build Self-Awareness**: Track your emotional state when reaching for distractions
- **Practice Mindfulness**: Guided breathing exercises help regulate your nervous system
- **Clarify Intentions**: Writing reflections helps distinguish between purposeful and mindless browsing
- **Reduce Impulsive Usage**: The multi-step process creates friction that breaks automatic habits
- **Track Patterns**: Optional backend logging helps you understand your browsing triggers over time

**Perfect for:**

- Students trying to avoid social media during study sessions
- Professionals managing work-life boundaries
- Anyone practicing digital minimalism or screen time management
- People working on emotional regulation and mindfulness practices

## Browser Compatibility

This extension uses Manifest V3 and is compatible with:

- Chrome 88+
- Edge 88+
- Other Chromium-based browsers

## License

MIT License - feel free to modify and distribute as needed.
