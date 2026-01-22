/**
 * Mahjong Tile Types and Data Models
 * Based on Chinese Official Mahjong rules
 */

// Tile suit types
export const SUITS = {
  CIRCLE: 'circle',    // Dots/Circles (筒/饼)
  BAMBOO: 'bamboo',    // Bamboo/Sticks (条/索)
  CHARACTER: 'character', // Characters/Numbers (万)
  WIND: 'wind',        // Wind tiles (东南西北)
  DRAGON: 'dragon'     // Dragon tiles (中发白)
};

// Wind directions
export const WINDS = {
  EAST: 'east',
  SOUTH: 'south',
  WEST: 'west',
  NORTH: 'north'
};

// Dragon types
export const DRAGONS = {
  RED: 'red',      // 中 (Zhong)
  GREEN: 'green',  // 发 (Fa)
  WHITE: 'white'   // 白 (Bai)
};

// All 34 unique tile types
export const ALL_TILES = [
  // Circles 1-9
  { suit: SUITS.CIRCLE, value: 1, id: 'c1' },
  { suit: SUITS.CIRCLE, value: 2, id: 'c2' },
  { suit: SUITS.CIRCLE, value: 3, id: 'c3' },
  { suit: SUITS.CIRCLE, value: 4, id: 'c4' },
  { suit: SUITS.CIRCLE, value: 5, id: 'c5' },
  { suit: SUITS.CIRCLE, value: 6, id: 'c6' },
  { suit: SUITS.CIRCLE, value: 7, id: 'c7' },
  { suit: SUITS.CIRCLE, value: 8, id: 'c8' },
  { suit: SUITS.CIRCLE, value: 9, id: 'c9' },
  // Bamboo 1-9
  { suit: SUITS.BAMBOO, value: 1, id: 'b1' },
  { suit: SUITS.BAMBOO, value: 2, id: 'b2' },
  { suit: SUITS.BAMBOO, value: 3, id: 'b3' },
  { suit: SUITS.BAMBOO, value: 4, id: 'b4' },
  { suit: SUITS.BAMBOO, value: 5, id: 'b5' },
  { suit: SUITS.BAMBOO, value: 6, id: 'b6' },
  { suit: SUITS.BAMBOO, value: 7, id: 'b7' },
  { suit: SUITS.BAMBOO, value: 8, id: 'b8' },
  { suit: SUITS.BAMBOO, value: 9, id: 'b9' },
  // Characters 1-9
  { suit: SUITS.CHARACTER, value: 1, id: 'm1' },
  { suit: SUITS.CHARACTER, value: 2, id: 'm2' },
  { suit: SUITS.CHARACTER, value: 3, id: 'm3' },
  { suit: SUITS.CHARACTER, value: 4, id: 'm4' },
  { suit: SUITS.CHARACTER, value: 5, id: 'm5' },
  { suit: SUITS.CHARACTER, value: 6, id: 'm6' },
  { suit: SUITS.CHARACTER, value: 7, id: 'm7' },
  { suit: SUITS.CHARACTER, value: 8, id: 'm8' },
  { suit: SUITS.CHARACTER, value: 9, id: 'm9' },
  // Winds
  { suit: SUITS.WIND, value: WINDS.EAST, id: 'we' },
  { suit: SUITS.WIND, value: WINDS.SOUTH, id: 'ws' },
  { suit: SUITS.WIND, value: WINDS.WEST, id: 'ww' },
  { suit: SUITS.WIND, value: WINDS.NORTH, id: 'wn' },
  // Dragons
  { suit: SUITS.DRAGON, value: DRAGONS.RED, id: 'dr' },
  { suit: SUITS.DRAGON, value: DRAGONS.GREEN, id: 'dg' },
  { suit: SUITS.DRAGON, value: DRAGONS.WHITE, id: 'dw' }
];

// Create a map for quick tile lookup
export const TILE_MAP = ALL_TILES.reduce((map, tile) => {
  map[tile.id] = tile;
  return map;
}, {});

/**
 * Tile class representing a single mahjong tile
 */
export class Tile {
  constructor(id, concealed = true) {
    const tileData = TILE_MAP[id];
    if (!tileData) {
      throw new Error(`Invalid tile id: ${id}`);
    }
    this.id = id;
    this.suit = tileData.suit;
    this.value = tileData.value;
    this.concealed = concealed;
  }

  /**
   * Check if tile is a terminal (1 or 9 of a suit)
   */
  isTerminal() {
    return this.isNumbered() && (this.value === 1 || this.value === 9);
  }

  /**
   * Check if tile is a simple (2-8 of a suit)
   */
  isSimple() {
    return this.isNumbered() && this.value >= 2 && this.value <= 8;
  }

  /**
   * Check if tile is an honor (wind or dragon)
   */
  isHonor() {
    return this.suit === SUITS.WIND || this.suit === SUITS.DRAGON;
  }

  /**
   * Check if tile is numbered (circle, bamboo, or character)
   */
  isNumbered() {
    return this.suit === SUITS.CIRCLE ||
           this.suit === SUITS.BAMBOO ||
           this.suit === SUITS.CHARACTER;
  }

  /**
   * Check if this tile can form a sequence with another
   */
  canFormSequenceWith(other) {
    if (!this.isNumbered() || !other.isNumbered()) return false;
    if (this.suit !== other.suit) return false;
    return Math.abs(this.value - other.value) <= 2;
  }

  /**
   * Get display name for the tile
   */
  getDisplayName() {
    if (this.suit === SUITS.WIND) {
      return `${this.value.charAt(0).toUpperCase() + this.value.slice(1)} Wind`;
    }
    if (this.suit === SUITS.DRAGON) {
      return `${this.value.charAt(0).toUpperCase() + this.value.slice(1)} Dragon`;
    }
    const suitName = this.suit.charAt(0).toUpperCase() + this.suit.slice(1);
    return `${this.value} ${suitName}`;
  }

  /**
   * Check equality with another tile
   */
  equals(other) {
    return this.id === other.id;
  }

  /**
   * Create tile from id string
   */
  static fromId(id, concealed = true) {
    return new Tile(id, concealed);
  }
}

/**
 * Meld types
 */
export const MELD_TYPES = {
  CHOW: 'chow',   // Sequence of 3 consecutive tiles
  PUNG: 'pung',   // 3 of the same tile
  KONG: 'kong',   // 4 of the same tile
  PAIR: 'pair'    // 2 of the same tile (for eyes)
};

/**
 * Meld class representing a set of tiles
 */
export class Meld {
  constructor(type, tiles, concealed = true) {
    this.type = type;
    this.tiles = tiles;
    this.concealed = concealed;
  }

  /**
   * Check if meld is valid
   */
  isValid() {
    switch (this.type) {
      case MELD_TYPES.CHOW:
        return this.isValidChow();
      case MELD_TYPES.PUNG:
        return this.isValidPung();
      case MELD_TYPES.KONG:
        return this.isValidKong();
      case MELD_TYPES.PAIR:
        return this.isValidPair();
      default:
        return false;
    }
  }

  isValidChow() {
    if (this.tiles.length !== 3) return false;
    // Must be same suit and numbered
    const suit = this.tiles[0].suit;
    if (!this.tiles.every(t => t.suit === suit && t.isNumbered())) return false;
    // Must be consecutive
    const values = this.tiles.map(t => t.value).sort((a, b) => a - b);
    return values[1] === values[0] + 1 && values[2] === values[1] + 1;
  }

  isValidPung() {
    if (this.tiles.length !== 3) return false;
    return this.tiles.every(t => t.id === this.tiles[0].id);
  }

  isValidKong() {
    if (this.tiles.length !== 4) return false;
    return this.tiles.every(t => t.id === this.tiles[0].id);
  }

  isValidPair() {
    if (this.tiles.length !== 2) return false;
    return this.tiles[0].id === this.tiles[1].id;
  }

  /**
   * Get the primary tile of the meld (for identification)
   */
  getPrimaryTile() {
    if (this.type === MELD_TYPES.CHOW) {
      // Return middle tile for chow
      const sorted = [...this.tiles].sort((a, b) => a.value - b.value);
      return sorted[1];
    }
    return this.tiles[0];
  }
}

/**
 * Hand class representing a player's current hand state
 */
export class Hand {
  constructor() {
    this.concealedTiles = [];  // Tiles in hand
    this.melds = [];           // Declared melds
    this.seatWind = WINDS.EAST;
    this.prevalentWind = WINDS.EAST;
  }

  /**
   * Add a tile to the concealed hand
   */
  addTile(tile) {
    this.concealedTiles.push(tile);
  }

  /**
   * Remove a tile from the concealed hand
   */
  removeTile(tileId) {
    const index = this.concealedTiles.findIndex(t => t.id === tileId);
    if (index !== -1) {
      return this.concealedTiles.splice(index, 1)[0];
    }
    return null;
  }

  /**
   * Add a declared meld
   */
  addMeld(meld) {
    this.melds.push(meld);
  }

  /**
   * Get total tile count (concealed + melded)
   */
  getTileCount() {
    const meldedCount = this.melds.reduce((sum, meld) => {
      return sum + (meld.type === MELD_TYPES.KONG ? 4 : 3);
    }, 0);
    return this.concealedTiles.length + meldedCount;
  }

  /**
   * Check if hand is ready to win (waiting for one tile)
   */
  isReady() {
    // A ready hand has 13 tiles (or 14 with kongs adjustment)
    const baseCount = 13 + this.melds.filter(m => m.type === MELD_TYPES.KONG).length;
    return this.getTileCount() === baseCount;
  }

  /**
   * Get all tiles (concealed + melded)
   */
  getAllTiles() {
    const meldedTiles = this.melds.flatMap(m => m.tiles);
    return [...this.concealedTiles, ...meldedTiles];
  }

  /**
   * Count occurrences of a tile in the hand
   */
  countTile(tileId) {
    return this.getAllTiles().filter(t => t.id === tileId).length;
  }

  /**
   * Check if hand is fully concealed
   */
  isConcealed() {
    return this.melds.every(m => m.concealed);
  }
}

/**
 * Game state tracking visible tiles
 */
export class GameState {
  constructor() {
    this.playerHand = new Hand();
    this.discards = [];          // All visible discards
    this.opponentMelds = [];     // Opponent's revealed melds
    this.wallRemaining = 144;    // Tiles remaining in wall
  }

  /**
   * Count how many of a specific tile are visible
   */
  countVisibleTile(tileId) {
    let count = 0;
    // Count in player's hand
    count += this.playerHand.countTile(tileId);
    // Count in discards
    count += this.discards.filter(t => t.id === tileId).length;
    // Count in opponent melds
    for (const meld of this.opponentMelds) {
      count += meld.tiles.filter(t => t.id === tileId).length;
    }
    return count;
  }

  /**
   * Get remaining count of a specific tile
   * Each tile type has 4 copies in the set
   */
  getRemainingCount(tileId) {
    return 4 - this.countVisibleTile(tileId);
  }

  /**
   * Check if a tile is still available
   */
  isTileAvailable(tileId) {
    return this.getRemainingCount(tileId) > 0;
  }
}
