# Mahjong Assistant

A Chrome extension that analyzes your Mahjong hand on [playmahjong.io](https://playmahjong.io) and provides strategic recommendations for high-value scoring patterns (8+ points).

## Features

- **Hand Analysis**: Automatically detects your current hand from the game screen
- **Scoring Recommendations**: Shows top 3-5 viable hands ranked by expected value
- **Chinese Official Rules**: Implements full Chinese Official Mahjong scoring system
- **Tile Availability**: Tracks visible tiles to calculate probability of completing hands
- **Detailed Explanations**: Expand any recommendation to see full scoring breakdown

## Installation

### Development Setup

1. Clone or download this extension folder
2. Generate icon files (see below)
3. Open Chrome and go to `chrome://extensions/`
4. Enable "Developer mode" in the top right
5. Click "Load unpacked" and select the `mahjong-extension` folder
6. Navigate to [playmahjong.io](https://playmahjong.io) to use

### Generating Icons

The extension needs PNG icons. You can create them from the SVG:

```bash
# Using ImageMagick
convert -background none icons/icon.svg -resize 16x16 icons/icon16.png
convert -background none icons/icon.svg -resize 48x48 icons/icon48.png
convert -background none icons/icon.svg -resize 128x128 icons/icon128.png

# Or create simple placeholder icons
# (See create-icons.js script)
```

Or use any mahjong-themed icon in these sizes:
- `icons/icon16.png` - 16x16 pixels
- `icons/icon48.png` - 48x48 pixels
- `icons/icon128.png` - 128x128 pixels

## Usage

1. Go to [playmahjong.io](https://playmahjong.io) and start a game
2. Press **Alt+M** (or click the extension icon) to analyze your hand
3. View recommended hands ranked by expected value
4. Click any recommendation to see detailed scoring breakdown
5. Press **ESC** or click outside to close the overlay

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Alt+M` | Toggle analysis overlay |
| `ESC` | Close overlay |

## Scoring Patterns

The extension implements Chinese Official Mahjong scoring with 81 patterns. Minimum 8 points required to win.

### High-Value Patterns (64-88 points)
- Big Four Winds (88)
- Big Three Dragons (88)
- All Green (88)
- Nine Gates (88)
- Thirteen Orphans (88)
- Four Kongs (88)
- Little Four Winds (64)
- Little Three Dragons (64)
- All Terminals (64)
- All Honors (64)
- Four Concealed Pungs (64)

### Medium-Value Patterns (24-48 points)
- Quadruple Chow (48)
- Four Pure Shifted Pungs (48)
- Four Shifted Chows (32)
- Three Kongs (32)
- Seven Pairs (24)
- Full Flush (24)
- Pure Triple Chow (24)

### Common 8+ Point Patterns
- Half Flush (8)
- All Pungs (8)
- Mixed Straight (8)
- Outside Hand (8)
- Two Dragon Pungs (8)

## Technical Details

### Architecture

- **Manifest V3**: Modern Chrome extension format
- **Content Script**: Injected into playmahjong.io pages
- **Background Service Worker**: Handles computation-heavy analysis
- **Popup UI**: Settings and quick controls

### Files

```
mahjong-extension/
├── manifest.json       # Extension manifest (V3)
├── background.js       # Service worker
├── content.js          # Content script for game pages
├── popup.html/js       # Extension popup
├── styles/
│   └── overlay.css     # Overlay styling
├── lib/
│   ├── tiles.js        # Tile data models
│   ├── scoring.js      # Scoring engine
│   └── recognition.js  # Tile recognition (placeholder)
└── icons/
    └── icon*.png       # Extension icons
```

### Tile Recognition

Currently uses DOM parsing to detect tiles. Future versions will add:
- Template matching for canvas-based games
- CNN-based tile recognition
- Screenshot analysis

## Development

### Testing Locally

1. Load the unpacked extension in Chrome
2. Go to playmahjong.io
3. Press Alt+M to trigger analysis
4. The extension will show mock data if tile detection fails

### Debugging

- Open Chrome DevTools on the game page
- Check console for "🀄 Mahjong Assistant loaded" message
- Background script logs available at `chrome://extensions` > Details > Inspect views

## Privacy

- **No data collection**: All processing happens locally in your browser
- **No external APIs**: No network requests except to the game site
- **No storage of game data**: Analysis is performed on-demand only

## Contributing

Contributions welcome! Areas for improvement:
- Improved tile recognition from canvas
- More scoring patterns
- Defense analysis (dangerous discards)
- Performance optimization

## License

MIT License - feel free to modify and distribute.

## References

- [Chinese Official Mahjong Rules](https://playmahjong.io/chinese-official-rules)
- [playmahjong.io](https://playmahjong.io)
