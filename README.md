# Rain Wall Chrome Extension

A Chrome extension that adds beautiful animated rain effects to any webpage.

## Features

- Toggle rain effect on/off with a simple button click
- Smooth, realistic rain animation
- Works on all websites
- Remembers your preference across browser sessions
- Modern, beautiful popup interface

## Installation

1. Clone or download this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right corner
4. Click "Load unpacked" and select the extension directory
5. The Rain Wall extension icon should appear in your toolbar

## Usage

1. Click the Rain Wall extension icon in your toolbar
2. Click "Start Rain" to begin the rain effect on the current page
3. Click "Stop Rain" to turn off the effect
4. The extension remembers your preference for future pages

## File Structure

```
rain-wall/
├── manifest.json          # Extension configuration
├── popup/                 # Popup interface files
│   ├── popup.html        #   - HTML structure
│   ├── popup.css         #   - Styling
│   └── popup.js          #   - JavaScript functionality
├── content/               # Content script files
│   ├── content.js        #   - Rain animation logic
│   └── content.css       #   - Rain styling
├── background/            # Background script files
│   └── background.js     #   - Service worker
├── icons/                 # Extension icons (16, 32, 48, 128px)
└── README.md             # This file
```

## Development

The extension is built using Manifest V3 and includes:

- **Popup Interface**: Modern UI for controlling the rain effect
- **Content Script**: Injects rain animation into web pages
- **Background Worker**: Manages extension state and lifecycle
- **Storage API**: Remembers user preferences

## Customization

You can customize the rain effect by modifying:

- Rain color in `content/content.js` (change the `#4a90e2` color)
- Rain intensity by adjusting `dropCount` in `generateRainDrops()`
- Rain speed by modifying the `speed` calculation
- Rain appearance by editing the CSS in `content/content.css`

## Browser Compatibility

This extension uses Manifest V3 and is compatible with:
- Chrome 88+
- Edge 88+
- Other Chromium-based browsers

## License

MIT License - feel free to modify and distribute as needed.
