/**
 * Tile Recognition Module
 * MVP: Basic template matching for tile identification
 * Future: CNN-based recognition
 */

import { ALL_TILES, TILE_MAP } from './tiles.js';

/**
 * Tile template definitions for pattern matching
 * These are color/pattern signatures for each tile type
 */
const TILE_SIGNATURES = {
  // Circles - identified by dot patterns
  circles: {
    pattern: 'dots',
    colors: ['red', 'blue', 'green'],
    detect: (imageData, region) => {
      // Look for circular patterns
      return detectCircularPatterns(imageData, region);
    }
  },
  // Bamboo - identified by stick patterns
  bamboo: {
    pattern: 'sticks',
    colors: ['green', 'red', 'blue'],
    detect: (imageData, region) => {
      // Look for vertical line patterns
      return detectStickPatterns(imageData, region);
    }
  },
  // Characters - identified by Chinese numerals
  characters: {
    pattern: 'numerals',
    colors: ['red', 'black', 'blue'],
    detect: (imageData, region) => {
      // Look for Chinese character patterns
      return detectNumeralPatterns(imageData, region);
    }
  },
  // Winds - identified by wind characters
  winds: {
    pattern: 'wind_char',
    colors: ['black', 'blue'],
    detect: (imageData, region) => {
      return detectWindPatterns(imageData, region);
    }
  },
  // Dragons - identified by dragon symbols
  dragons: {
    pattern: 'dragon_symbol',
    colors: ['red', 'green', 'white'],
    detect: (imageData, region) => {
      return detectDragonPatterns(imageData, region);
    }
  }
};

/**
 * Detect tiles in an image
 * @param {ImageData|HTMLCanvasElement|string} source - Image source
 * @returns {Array} Array of detected tiles with positions
 */
export async function detectTiles(source) {
  // Convert source to ImageData if needed
  const imageData = await getImageData(source);
  if (!imageData) return [];

  const detectedTiles = [];

  // Find tile regions (rectangular areas with tile-like appearance)
  const regions = findTileRegions(imageData);

  // Classify each region
  for (const region of regions) {
    const tile = classifyTileRegion(imageData, region);
    if (tile) {
      detectedTiles.push({
        ...tile,
        region
      });
    }
  }

  return detectedTiles;
}

/**
 * Convert various image sources to ImageData
 */
async function getImageData(source) {
  if (source instanceof ImageData) {
    return source;
  }

  if (source instanceof HTMLCanvasElement) {
    const ctx = source.getContext('2d');
    return ctx.getImageData(0, 0, source.width, source.height);
  }

  if (typeof source === 'string') {
    // Base64 or URL
    return await loadImageAsData(source);
  }

  return null;
}

/**
 * Load image from URL/base64 and convert to ImageData
 */
async function loadImageAsData(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
    };

    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Find rectangular regions that might be tiles
 */
function findTileRegions(imageData) {
  const regions = [];
  const { width, height, data } = imageData;

  // Tile dimensions (approximate, will need calibration)
  const tileWidth = Math.floor(width * 0.05);   // ~5% of image width
  const tileHeight = Math.floor(height * 0.12); // ~12% of image height

  // Scan for tile-colored regions (cream/white background)
  const visited = new Set();

  for (let y = 0; y < height - tileHeight; y += Math.floor(tileHeight / 2)) {
    for (let x = 0; x < width - tileWidth; x += Math.floor(tileWidth / 2)) {
      const key = `${x},${y}`;
      if (visited.has(key)) continue;

      if (isTileBackground(imageData, x, y, tileWidth, tileHeight)) {
        regions.push({
          x,
          y,
          width: tileWidth,
          height: tileHeight
        });
        visited.add(key);
      }
    }
  }

  return regions;
}

/**
 * Check if a region has tile-like background color
 */
function isTileBackground(imageData, x, y, w, h) {
  const { width, data } = imageData;
  let lightPixels = 0;
  const samples = 20;

  for (let i = 0; i < samples; i++) {
    const sx = x + Math.floor(Math.random() * w);
    const sy = y + Math.floor(Math.random() * h);
    const idx = (sy * width + sx) * 4;

    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];

    // Check for cream/white/ivory color
    if (r > 200 && g > 190 && b > 170 && r > b) {
      lightPixels++;
    }
  }

  return lightPixels > samples * 0.6; // 60% threshold
}

/**
 * Classify a tile region
 */
function classifyTileRegion(imageData, region) {
  const colors = analyzeRegionColors(imageData, region);

  // Try to match against known patterns
  const suitScore = detectSuit(imageData, region, colors);
  if (!suitScore) return null;

  const value = detectValue(imageData, region, suitScore.suit, colors);
  if (value === null) return null;

  // Build tile ID
  const suitPrefix = {
    circle: 'c',
    bamboo: 'b',
    character: 'm',
    wind: 'w',
    dragon: 'd'
  }[suitScore.suit];

  let tileId;
  if (suitScore.suit === 'wind') {
    tileId = `w${value.charAt(0)}`;
  } else if (suitScore.suit === 'dragon') {
    tileId = `d${value.charAt(0)}`;
  } else {
    tileId = `${suitPrefix}${value}`;
  }

  if (!TILE_MAP[tileId]) return null;

  return {
    id: tileId,
    suit: suitScore.suit,
    value,
    confidence: suitScore.confidence
  };
}

/**
 * Analyze colors in a region
 */
function analyzeRegionColors(imageData, region) {
  const { width, data } = imageData;
  const colors = {
    red: 0,
    green: 0,
    blue: 0,
    black: 0,
    white: 0
  };

  const samples = 50;
  for (let i = 0; i < samples; i++) {
    const sx = region.x + Math.floor(Math.random() * region.width);
    const sy = region.y + Math.floor(Math.random() * region.height);
    const idx = (sy * width + sx) * 4;

    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];

    // Classify pixel color
    if (r > 180 && g < 100 && b < 100) colors.red++;
    else if (g > 150 && r < 100 && b < 100) colors.green++;
    else if (b > 150 && r < 100 && g < 100) colors.blue++;
    else if (r < 60 && g < 60 && b < 60) colors.black++;
    else if (r > 200 && g > 200 && b > 200) colors.white++;
  }

  return colors;
}

/**
 * Detect the suit of a tile
 */
function detectSuit(imageData, region, colors) {
  // Circles: usually have blue/red dots
  if (colors.blue > 10 || (colors.red > 5 && colors.green < 3)) {
    return { suit: 'circle', confidence: 0.7 };
  }

  // Bamboo: usually has green with some red
  if (colors.green > 8) {
    return { suit: 'bamboo', confidence: 0.7 };
  }

  // Dragons
  if (colors.red > 15) {
    return { suit: 'dragon', confidence: 0.6 };
  }
  if (colors.green > 15 && colors.red < 3) {
    return { suit: 'dragon', confidence: 0.6 };
  }

  // Characters: usually black/red on cream
  if (colors.black > 5 || colors.red > 3) {
    return { suit: 'character', confidence: 0.5 };
  }

  // Winds: black characters
  if (colors.black > 8) {
    return { suit: 'wind', confidence: 0.5 };
  }

  return null;
}

/**
 * Detect the value of a tile
 */
function detectValue(imageData, region, suit, colors) {
  // This is a simplified version - real implementation would use
  // more sophisticated pattern matching or ML

  if (suit === 'wind') {
    // Detect wind direction based on character shape
    // Placeholder: return random for now
    const winds = ['east', 'south', 'west', 'north'];
    return winds[Math.floor(Math.random() * 4)];
  }

  if (suit === 'dragon') {
    if (colors.red > 10) return 'red';
    if (colors.green > 10) return 'green';
    return 'white';
  }

  // For numbered tiles, count patterns
  // This is a placeholder - real implementation would count
  // circles, sticks, or parse numerals
  return Math.floor(Math.random() * 9) + 1;
}

/**
 * Detect circular patterns (for circles suit)
 */
function detectCircularPatterns(imageData, region) {
  // Placeholder for circle detection
  // Would use edge detection and Hough circles
  return 0;
}

/**
 * Detect stick patterns (for bamboo suit)
 */
function detectStickPatterns(imageData, region) {
  // Placeholder for stick detection
  // Would use vertical line detection
  return 0;
}

/**
 * Detect numeral patterns (for characters suit)
 */
function detectNumeralPatterns(imageData, region) {
  // Placeholder for numeral detection
  // Would use OCR or pattern matching
  return 0;
}

/**
 * Detect wind character patterns
 */
function detectWindPatterns(imageData, region) {
  // Placeholder for wind detection
  return null;
}

/**
 * Detect dragon symbol patterns
 */
function detectDragonPatterns(imageData, region) {
  // Placeholder for dragon detection
  return null;
}

/**
 * Parse hand from playmahjong.io game state
 * This function attempts to read the game state directly from the DOM/JS
 */
export function parsePlayMahjongState() {
  try {
    // Try to access game state from global variables
    if (typeof window !== 'undefined') {
      // Check for common game state locations
      const gameState = window.gameState ||
                        window.MahjongGame?.state ||
                        window.__GAME_STATE__;

      if (gameState) {
        return extractHandFromState(gameState);
      }
    }

    // Fallback to DOM parsing
    return parseDOMForHand();
  } catch (error) {
    console.error('Error parsing game state:', error);
    return null;
  }
}

/**
 * Extract hand data from game state object
 */
function extractHandFromState(state) {
  // This would need to be adapted based on playmahjong.io's actual state structure
  const hand = {
    tiles: [],
    melds: [],
    seatWind: 'east',
    prevalentWind: 'east'
  };

  if (state.hand) {
    hand.tiles = state.hand.map(t => ({
      id: normalizeTileId(t),
      concealed: true
    }));
  }

  if (state.melds) {
    hand.melds = state.melds;
  }

  if (state.seatWind) {
    hand.seatWind = state.seatWind;
  }

  if (state.roundWind || state.prevalentWind) {
    hand.prevalentWind = state.roundWind || state.prevalentWind;
  }

  return hand;
}

/**
 * Parse DOM elements to find hand tiles
 */
function parseDOMForHand() {
  const hand = {
    tiles: [],
    melds: [],
    seatWind: 'east',
    prevalentWind: 'east'
  };

  // Common selectors for mahjong tiles in web games
  const tileSelectors = [
    '.tile',
    '.mahjong-tile',
    '[data-tile]',
    '.hand-tile',
    '.player-tile',
    'img[src*="tile"]'
  ];

  for (const selector of tileSelectors) {
    const tiles = document.querySelectorAll(selector);
    if (tiles.length > 0) {
      tiles.forEach(el => {
        const tileId = extractTileIdFromElement(el);
        if (tileId) {
          hand.tiles.push({
            id: tileId,
            concealed: !el.classList.contains('revealed')
          });
        }
      });
      break;
    }
  }

  return hand;
}

/**
 * Extract tile ID from a DOM element
 */
function extractTileIdFromElement(el) {
  // Try data attributes
  if (el.dataset.tile) return normalizeTileId(el.dataset.tile);
  if (el.dataset.tileId) return normalizeTileId(el.dataset.tileId);

  // Try class names
  const classMatch = el.className.match(/tile[-_]?(\w+)/i);
  if (classMatch) return normalizeTileId(classMatch[1]);

  // Try image src
  if (el.src) {
    const srcMatch = el.src.match(/(\w+)(?:\.png|\.jpg|\.svg)/i);
    if (srcMatch) return normalizeTileId(srcMatch[1]);
  }

  // Try alt text
  if (el.alt) return normalizeTileId(el.alt);

  return null;
}

/**
 * Normalize various tile ID formats to our standard format
 */
function normalizeTileId(raw) {
  if (!raw) return null;

  const str = raw.toLowerCase().replace(/[^a-z0-9]/g, '');

  // Already in our format
  if (TILE_MAP[str]) return str;

  // Common variations
  const mappings = {
    // Circles/Dots
    'dot1': 'c1', 'dots1': 'c1', 'circle1': 'c1', 'pin1': 'c1',
    'dot2': 'c2', 'dots2': 'c2', 'circle2': 'c2', 'pin2': 'c2',
    'dot3': 'c3', 'dots3': 'c3', 'circle3': 'c3', 'pin3': 'c3',
    'dot4': 'c4', 'dots4': 'c4', 'circle4': 'c4', 'pin4': 'c4',
    'dot5': 'c5', 'dots5': 'c5', 'circle5': 'c5', 'pin5': 'c5',
    'dot6': 'c6', 'dots6': 'c6', 'circle6': 'c6', 'pin6': 'c6',
    'dot7': 'c7', 'dots7': 'c7', 'circle7': 'c7', 'pin7': 'c7',
    'dot8': 'c8', 'dots8': 'c8', 'circle8': 'c8', 'pin8': 'c8',
    'dot9': 'c9', 'dots9': 'c9', 'circle9': 'c9', 'pin9': 'c9',
    // Bamboo/Sticks
    'bam1': 'b1', 'bamboo1': 'b1', 'sou1': 'b1', 'stick1': 'b1',
    'bam2': 'b2', 'bamboo2': 'b2', 'sou2': 'b2', 'stick2': 'b2',
    'bam3': 'b3', 'bamboo3': 'b3', 'sou3': 'b3', 'stick3': 'b3',
    'bam4': 'b4', 'bamboo4': 'b4', 'sou4': 'b4', 'stick4': 'b4',
    'bam5': 'b5', 'bamboo5': 'b5', 'sou5': 'b5', 'stick5': 'b5',
    'bam6': 'b6', 'bamboo6': 'b6', 'sou6': 'b6', 'stick6': 'b6',
    'bam7': 'b7', 'bamboo7': 'b7', 'sou7': 'b7', 'stick7': 'b7',
    'bam8': 'b8', 'bamboo8': 'b8', 'sou8': 'b8', 'stick8': 'b8',
    'bam9': 'b9', 'bamboo9': 'b9', 'sou9': 'b9', 'stick9': 'b9',
    // Characters/Man
    'char1': 'm1', 'character1': 'm1', 'man1': 'm1', 'crak1': 'm1',
    'char2': 'm2', 'character2': 'm2', 'man2': 'm2', 'crak2': 'm2',
    'char3': 'm3', 'character3': 'm3', 'man3': 'm3', 'crak3': 'm3',
    'char4': 'm4', 'character4': 'm4', 'man4': 'm4', 'crak4': 'm4',
    'char5': 'm5', 'character5': 'm5', 'man5': 'm5', 'crak5': 'm5',
    'char6': 'm6', 'character6': 'm6', 'man6': 'm6', 'crak6': 'm6',
    'char7': 'm7', 'character7': 'm7', 'man7': 'm7', 'crak7': 'm7',
    'char8': 'm8', 'character8': 'm8', 'man8': 'm8', 'crak8': 'm8',
    'char9': 'm9', 'character9': 'm9', 'man9': 'm9', 'crak9': 'm9',
    // Winds
    'east': 'we', 'eastwind': 'we', 'ton': 'we',
    'south': 'ws', 'southwind': 'ws', 'nan': 'ws',
    'west': 'ww', 'westwind': 'ww', 'sha': 'ww',
    'north': 'wn', 'northwind': 'wn', 'pei': 'wn',
    // Dragons
    'red': 'dr', 'reddragon': 'dr', 'chun': 'dr',
    'green': 'dg', 'greendragon': 'dg', 'hatsu': 'dg',
    'white': 'dw', 'whitedragon': 'dw', 'haku': 'dw'
  };

  return mappings[str] || null;
}
