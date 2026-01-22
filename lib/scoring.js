/**
 * Chinese Official Mahjong Scoring Engine
 * Implements scoring patterns for 8+ points (minimum to win)
 */

import { SUITS, WINDS, DRAGONS, MELD_TYPES, Tile, Meld, Hand, TILE_MAP, ALL_TILES } from './tiles.js';

/**
 * Scoring patterns organized by point value
 * MVP focuses on common 8+ point hands
 */
export const SCORING_PATTERNS = {
  // 88 points
  BIG_FOUR_WINDS: {
    name: 'Big Four Winds',
    chinese: '大四喜',
    points: 88,
    description: 'Pungs/Kongs of all four winds',
    check: (analysis) => {
      const windPungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].suit === SUITS.WIND
      );
      return windPungs.length === 4;
    }
  },
  BIG_THREE_DRAGONS: {
    name: 'Big Three Dragons',
    chinese: '大三元',
    points: 88,
    description: 'Pungs/Kongs of all three dragons',
    check: (analysis) => {
      const dragonPungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].suit === SUITS.DRAGON
      );
      return dragonPungs.length === 3;
    }
  },
  ALL_GREEN: {
    name: 'All Green',
    chinese: '绿一色',
    points: 88,
    description: 'All tiles are green (2,3,4,6,8 bamboo and green dragon)',
    check: (analysis) => {
      const greenTiles = ['b2', 'b3', 'b4', 'b6', 'b8', 'dg'];
      return analysis.allTiles.every(t => greenTiles.includes(t.id));
    }
  },
  NINE_GATES: {
    name: 'Nine Gates',
    chinese: '九莲宝灯',
    points: 88,
    description: '1112345678999 of one suit, waiting for any tile of that suit',
    check: (analysis) => {
      if (!analysis.isConcealed) return false;
      // Check for specific pattern in one suit
      const suits = [SUITS.CIRCLE, SUITS.BAMBOO, SUITS.CHARACTER];
      for (const suit of suits) {
        const tilesOfSuit = analysis.allTiles.filter(t => t.suit === suit);
        if (tilesOfSuit.length === 14) {
          const counts = {};
          tilesOfSuit.forEach(t => {
            counts[t.value] = (counts[t.value] || 0) + 1;
          });
          // Need 1:3, 2:1, 3:1, 4:1, 5:1, 6:1, 7:1, 8:1, 9:3 + one extra
          const basePattern = { 1: 3, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 3 };
          let matches = true;
          for (let i = 1; i <= 9; i++) {
            const needed = basePattern[i];
            if (counts[i] < needed) matches = false;
          }
          if (matches) return true;
        }
      }
      return false;
    }
  },
  FOUR_KONGS: {
    name: 'Four Kongs',
    chinese: '四杠',
    points: 88,
    description: 'Four kongs',
    check: (analysis) => {
      return analysis.melds.filter(m => m.type === MELD_TYPES.KONG).length === 4;
    }
  },
  THIRTEEN_ORPHANS: {
    name: 'Thirteen Orphans',
    chinese: '十三幺',
    points: 88,
    description: 'One of each terminal and honor, plus one duplicate',
    check: (analysis) => {
      if (!analysis.isConcealed) return false;
      const required = [
        'c1', 'c9', 'b1', 'b9', 'm1', 'm9',
        'we', 'ws', 'ww', 'wn', 'dr', 'dg', 'dw'
      ];
      const tileIds = analysis.allTiles.map(t => t.id);
      return required.every(id => tileIds.includes(id)) && analysis.allTiles.length === 14;
    }
  },

  // 64 points
  LITTLE_FOUR_WINDS: {
    name: 'Little Four Winds',
    chinese: '小四喜',
    points: 64,
    description: 'Three wind pungs/kongs and a wind pair',
    check: (analysis) => {
      const windPungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].suit === SUITS.WIND
      );
      const windPair = analysis.pair && analysis.pair.tiles[0].suit === SUITS.WIND;
      return windPungs.length === 3 && windPair;
    }
  },
  LITTLE_THREE_DRAGONS: {
    name: 'Little Three Dragons',
    chinese: '小三元',
    points: 64,
    description: 'Two dragon pungs/kongs and a dragon pair',
    check: (analysis) => {
      const dragonPungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].suit === SUITS.DRAGON
      );
      const dragonPair = analysis.pair && analysis.pair.tiles[0].suit === SUITS.DRAGON;
      return dragonPungs.length === 2 && dragonPair;
    }
  },
  ALL_TERMINALS: {
    name: 'All Terminals',
    chinese: '清幺九',
    points: 64,
    description: 'All tiles are terminals (1s and 9s)',
    check: (analysis) => {
      return analysis.allTiles.every(t => t.isTerminal());
    }
  },
  ALL_HONORS: {
    name: 'All Honors',
    chinese: '字一色',
    points: 64,
    description: 'All tiles are honors (winds and dragons)',
    check: (analysis) => {
      return analysis.allTiles.every(t => t.isHonor());
    }
  },
  FOUR_CONCEALED_PUNGS: {
    name: 'Four Concealed Pungs',
    chinese: '四暗刻',
    points: 64,
    description: 'Four concealed pungs',
    check: (analysis) => {
      const concealedPungs = analysis.melds.filter(m =>
        m.type === MELD_TYPES.PUNG && m.concealed
      );
      return concealedPungs.length === 4;
    }
  },
  PURE_TERMINAL_CHOWS: {
    name: 'Pure Terminal Chows',
    chinese: '一色双龙会',
    points: 64,
    description: 'Two 123 chows and two 789 chows of same suit, pair of 5',
    check: (analysis) => {
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length !== 4) return false;
      // Check for specific pattern
      const suit = chows[0].tiles[0].suit;
      if (!chows.every(c => c.tiles.every(t => t.suit === suit))) return false;
      // Count 123 and 789 chows
      let low = 0, high = 0;
      for (const chow of chows) {
        const values = chow.tiles.map(t => t.value).sort((a, b) => a - b);
        if (values[0] === 1 && values[2] === 3) low++;
        if (values[0] === 7 && values[2] === 9) high++;
      }
      // Check pair is 5 of same suit
      const pairIsFive = analysis.pair &&
        analysis.pair.tiles[0].suit === suit &&
        analysis.pair.tiles[0].value === 5;
      return low === 2 && high === 2 && pairIsFive;
    }
  },

  // 48 points
  QUADRUPLE_CHOW: {
    name: 'Quadruple Chow',
    chinese: '一色四同顺',
    points: 48,
    description: 'Four identical chows',
    check: (analysis) => {
      if (!analysis.isConcealed) return false;
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length < 4) return false;
      // Check if all four are identical
      const firstChow = chows[0].tiles.map(t => t.id).sort().join(',');
      return chows.every(c => c.tiles.map(t => t.id).sort().join(',') === firstChow);
    }
  },
  FOUR_PURE_SHIFTED_PUNGS: {
    name: 'Four Pure Shifted Pungs',
    chinese: '一色四节高',
    points: 48,
    description: 'Four pungs of consecutive numbers in one suit',
    check: (analysis) => {
      const pungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].isNumbered()
      );
      if (pungs.length < 4) return false;
      // Check for same suit and consecutive values
      const suit = pungs[0].tiles[0].suit;
      if (!pungs.every(p => p.tiles[0].suit === suit)) return false;
      const values = pungs.map(p => p.tiles[0].value).sort((a, b) => a - b);
      for (let i = 1; i < 4; i++) {
        if (values[i] !== values[i - 1] + 1) return false;
      }
      return true;
    }
  },

  // 32 points
  FOUR_SHIFTED_CHOWS: {
    name: 'Four Shifted Chows',
    chinese: '一色四步高',
    points: 32,
    description: 'Four chows shifted by 1 or 2 in same suit',
    check: (analysis) => {
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length < 4) return false;
      const suit = chows[0].tiles[0].suit;
      if (!chows.every(c => c.tiles.every(t => t.suit === suit))) return false;
      // Get starting values and check for shift pattern
      const starts = chows.map(c =>
        Math.min(...c.tiles.map(t => t.value))
      ).sort((a, b) => a - b);
      const shift = starts[1] - starts[0];
      if (shift !== 1 && shift !== 2) return false;
      for (let i = 2; i < 4; i++) {
        if (starts[i] - starts[i - 1] !== shift) return false;
      }
      return true;
    }
  },
  THREE_KONGS: {
    name: 'Three Kongs',
    chinese: '三杠',
    points: 32,
    description: 'Three kongs',
    check: (analysis) => {
      return analysis.melds.filter(m => m.type === MELD_TYPES.KONG).length === 3;
    }
  },
  ALL_TERMINALS_AND_HONORS: {
    name: 'All Terminals and Honors',
    chinese: '混幺九',
    points: 32,
    description: 'All tiles are terminals or honors',
    check: (analysis) => {
      return analysis.allTiles.every(t => t.isTerminal() || t.isHonor());
    }
  },

  // 24 points
  SEVEN_PAIRS: {
    name: 'Seven Pairs',
    chinese: '七对',
    points: 24,
    description: 'Seven pairs (special hand)',
    check: (analysis) => {
      if (!analysis.isConcealed) return false;
      if (analysis.allTiles.length !== 14) return false;
      // Count each tile
      const counts = {};
      analysis.allTiles.forEach(t => {
        counts[t.id] = (counts[t.id] || 0) + 1;
      });
      // Check for exactly 7 pairs
      const pairs = Object.values(counts).filter(c => c === 2);
      return pairs.length === 7;
    }
  },
  FULL_FLUSH: {
    name: 'Full Flush',
    chinese: '清一色',
    points: 24,
    description: 'All tiles of one numbered suit',
    check: (analysis) => {
      const suits = new Set(analysis.allTiles.map(t => t.suit));
      if (suits.size !== 1) return false;
      return [SUITS.CIRCLE, SUITS.BAMBOO, SUITS.CHARACTER].includes([...suits][0]);
    }
  },
  PURE_TRIPLE_CHOW: {
    name: 'Pure Triple Chow',
    chinese: '一色三同顺',
    points: 24,
    description: 'Three identical chows',
    check: (analysis) => {
      if (!analysis.isConcealed) return false;
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length < 3) return false;
      // Check if three are identical
      for (let i = 0; i < chows.length - 2; i++) {
        for (let j = i + 1; j < chows.length - 1; j++) {
          for (let k = j + 1; k < chows.length; k++) {
            const c1 = chows[i].tiles.map(t => t.id).sort().join(',');
            const c2 = chows[j].tiles.map(t => t.id).sort().join(',');
            const c3 = chows[k].tiles.map(t => t.id).sort().join(',');
            if (c1 === c2 && c2 === c3) return true;
          }
        }
      }
      return false;
    }
  },
  PURE_SHIFTED_PUNGS: {
    name: 'Pure Shifted Pungs',
    chinese: '一色三节高',
    points: 24,
    description: 'Three pungs of consecutive numbers in one suit',
    check: (analysis) => {
      const pungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].isNumbered()
      );
      if (pungs.length < 3) return false;
      // Check combinations for same suit consecutive
      for (let i = 0; i < pungs.length - 2; i++) {
        for (let j = i + 1; j < pungs.length - 1; j++) {
          for (let k = j + 1; k < pungs.length; k++) {
            const three = [pungs[i], pungs[j], pungs[k]];
            const suit = three[0].tiles[0].suit;
            if (!three.every(p => p.tiles[0].suit === suit)) continue;
            const values = three.map(p => p.tiles[0].value).sort((a, b) => a - b);
            if (values[1] === values[0] + 1 && values[2] === values[1] + 1) {
              return true;
            }
          }
        }
      }
      return false;
    }
  },

  // 16 points
  PURE_STRAIGHT: {
    name: 'Pure Straight',
    chinese: '清龙',
    points: 16,
    description: '123, 456, 789 chows of the same suit',
    check: (analysis) => {
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length < 3) return false;
      // Find chows by starting value
      for (const suit of [SUITS.CIRCLE, SUITS.BAMBOO, SUITS.CHARACTER]) {
        const suitChows = chows.filter(c => c.tiles.every(t => t.suit === suit));
        const starts = suitChows.map(c => Math.min(...c.tiles.map(t => t.value)));
        if (starts.includes(1) && starts.includes(4) && starts.includes(7)) {
          return true;
        }
      }
      return false;
    }
  },
  THREE_SUITED_TERMINAL_CHOWS: {
    name: 'Three-Suited Terminal Chows',
    chinese: '三色双龙会',
    points: 16,
    description: '123 and 789 in each of two suits, pair of 5 in third suit',
    check: (analysis) => {
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length !== 4) return false;
      // Group by suit
      const bySuit = {};
      for (const chow of chows) {
        const suit = chow.tiles[0].suit;
        if (!bySuit[suit]) bySuit[suit] = [];
        bySuit[suit].push(chow);
      }
      const suitKeys = Object.keys(bySuit);
      if (suitKeys.length !== 2) return false;
      // Each suit should have 123 and 789
      for (const suit of suitKeys) {
        const starts = bySuit[suit].map(c => Math.min(...c.tiles.map(t => t.value)));
        if (!starts.includes(1) || !starts.includes(7)) return false;
      }
      // Pair should be 5 of third suit
      if (!analysis.pair) return false;
      const pairSuit = analysis.pair.tiles[0].suit;
      const pairValue = analysis.pair.tiles[0].value;
      return !suitKeys.includes(pairSuit) && pairValue === 5;
    }
  },
  PURE_SHIFTED_CHOWS: {
    name: 'Pure Shifted Chows',
    chinese: '一色三步高',
    points: 16,
    description: 'Three chows shifted by 1 or 2 in same suit',
    check: (analysis) => {
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length < 3) return false;
      for (const suit of [SUITS.CIRCLE, SUITS.BAMBOO, SUITS.CHARACTER]) {
        const suitChows = chows.filter(c => c.tiles.every(t => t.suit === suit));
        if (suitChows.length < 3) continue;
        // Check for shift pattern
        const starts = suitChows.map(c =>
          Math.min(...c.tiles.map(t => t.value))
        ).sort((a, b) => a - b);
        for (let i = 0; i <= starts.length - 3; i++) {
          const shift = starts[i + 1] - starts[i];
          if ((shift === 1 || shift === 2) &&
              starts[i + 2] - starts[i + 1] === shift) {
            return true;
          }
        }
      }
      return false;
    }
  },
  ALL_FIVES: {
    name: 'All Fives',
    chinese: '全带五',
    points: 16,
    description: 'Each meld and the pair contains a 5',
    check: (analysis) => {
      const hasFive = (meld) => meld.tiles.some(t => t.value === 5);
      const allMeldsHaveFive = analysis.melds.every(hasFive);
      const pairHasFive = analysis.pair && hasFive(analysis.pair);
      return allMeldsHaveFive && pairHasFive;
    }
  },
  TRIPLE_PUNG: {
    name: 'Triple Pung',
    chinese: '三同刻',
    points: 16,
    description: 'Three pungs of the same number in all three suits',
    check: (analysis) => {
      const pungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].isNumbered()
      );
      if (pungs.length < 3) return false;
      // Group by value
      const byValue = {};
      for (const pung of pungs) {
        const value = pung.tiles[0].value;
        if (!byValue[value]) byValue[value] = new Set();
        byValue[value].add(pung.tiles[0].suit);
      }
      // Check for any value with all three suits
      return Object.values(byValue).some(suits => suits.size === 3);
    }
  },
  THREE_CONCEALED_PUNGS: {
    name: 'Three Concealed Pungs',
    chinese: '三暗刻',
    points: 16,
    description: 'Three concealed pungs',
    check: (analysis) => {
      const concealedPungs = analysis.melds.filter(m =>
        m.type === MELD_TYPES.PUNG && m.concealed
      );
      return concealedPungs.length === 3;
    }
  },

  // 12 points
  LESSER_HONORS_AND_KNITTED_TILES: {
    name: 'Lesser Honors and Knitted Tiles',
    chinese: '全不靠',
    points: 12,
    description: 'Honors and knitted tiles without pairs',
    check: (analysis) => {
      // Special pattern - need specific implementation
      return false;
    }
  },
  KNITTED_STRAIGHT: {
    name: 'Knitted Straight',
    chinese: '组合龙',
    points: 12,
    description: '147 of one suit, 258 of another, 369 of third',
    check: (analysis) => {
      const tiles = analysis.allTiles.filter(t => t.isNumbered());
      // Check for knitted pattern
      const bySuit = { [SUITS.CIRCLE]: [], [SUITS.BAMBOO]: [], [SUITS.CHARACTER]: [] };
      tiles.forEach(t => bySuit[t.suit].push(t.value));
      const patterns = [
        [[1, 4, 7], [2, 5, 8], [3, 6, 9]],
        [[1, 4, 7], [3, 6, 9], [2, 5, 8]],
        [[2, 5, 8], [1, 4, 7], [3, 6, 9]],
        [[2, 5, 8], [3, 6, 9], [1, 4, 7]],
        [[3, 6, 9], [1, 4, 7], [2, 5, 8]],
        [[3, 6, 9], [2, 5, 8], [1, 4, 7]]
      ];
      const suits = [SUITS.CIRCLE, SUITS.BAMBOO, SUITS.CHARACTER];
      for (const pattern of patterns) {
        let matches = true;
        for (let i = 0; i < 3; i++) {
          if (!pattern[i].every(v => bySuit[suits[i]].includes(v))) {
            matches = false;
            break;
          }
        }
        if (matches) return true;
      }
      return false;
    }
  },
  UPPER_FOUR: {
    name: 'Upper Four',
    chinese: '大于五',
    points: 12,
    description: 'All numbered tiles are 6-9',
    check: (analysis) => {
      return analysis.allTiles
        .filter(t => t.isNumbered())
        .every(t => t.value >= 6);
    }
  },
  LOWER_FOUR: {
    name: 'Lower Four',
    chinese: '小于五',
    points: 12,
    description: 'All numbered tiles are 1-4',
    check: (analysis) => {
      return analysis.allTiles
        .filter(t => t.isNumbered())
        .every(t => t.value <= 4);
    }
  },
  BIG_THREE_WINDS: {
    name: 'Big Three Winds',
    chinese: '三风刻',
    points: 12,
    description: 'Three wind pungs/kongs',
    check: (analysis) => {
      const windPungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].suit === SUITS.WIND
      );
      return windPungs.length === 3;
    }
  },

  // 8 points
  MIXED_STRAIGHT: {
    name: 'Mixed Straight',
    chinese: '花龙',
    points: 8,
    description: '123, 456, 789 chows in different suits',
    check: (analysis) => {
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length < 3) return false;
      // Need 123, 456, 789 in different suits
      let has123 = null, has456 = null, has789 = null;
      for (const chow of chows) {
        const start = Math.min(...chow.tiles.map(t => t.value));
        const suit = chow.tiles[0].suit;
        if (start === 1) has123 = suit;
        if (start === 4) has456 = suit;
        if (start === 7) has789 = suit;
      }
      return has123 && has456 && has789 &&
             has123 !== has456 && has456 !== has789 && has123 !== has789;
    }
  },
  REVERSIBLE_TILES: {
    name: 'Reversible Tiles',
    chinese: '推不倒',
    points: 8,
    description: 'All tiles look the same upside-down (1,2,3,4,5,8,9 circles, 2,4,5,6,8,9 bamboo, white dragon)',
    check: (analysis) => {
      const reversible = [
        'c1', 'c2', 'c3', 'c4', 'c5', 'c8', 'c9',
        'b2', 'b4', 'b5', 'b6', 'b8', 'b9',
        'dw'
      ];
      return analysis.allTiles.every(t => reversible.includes(t.id));
    }
  },
  MIXED_TRIPLE_CHOW: {
    name: 'Mixed Triple Chow',
    chinese: '三色三同顺',
    points: 8,
    description: 'Same sequence in all three suits',
    check: (analysis) => {
      const chows = analysis.melds.filter(m => m.type === MELD_TYPES.CHOW);
      if (chows.length < 3) return false;
      // Group by starting value
      const byStart = {};
      for (const chow of chows) {
        const start = Math.min(...chow.tiles.map(t => t.value));
        if (!byStart[start]) byStart[start] = new Set();
        byStart[start].add(chow.tiles[0].suit);
      }
      return Object.values(byStart).some(suits => suits.size === 3);
    }
  },
  MIXED_SHIFTED_PUNGS: {
    name: 'Mixed Shifted Pungs',
    chinese: '三色三节高',
    points: 8,
    description: 'Three pungs of consecutive numbers in three suits',
    check: (analysis) => {
      const pungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].isNumbered()
      );
      if (pungs.length < 3) return false;
      // Sort by value
      const sorted = [...pungs].sort((a, b) =>
        a.tiles[0].value - b.tiles[0].value
      );
      for (let i = 0; i <= sorted.length - 3; i++) {
        const three = sorted.slice(i, i + 3);
        const values = three.map(p => p.tiles[0].value);
        const suits = new Set(three.map(p => p.tiles[0].suit));
        if (suits.size === 3 &&
            values[1] === values[0] + 1 &&
            values[2] === values[1] + 1) {
          return true;
        }
      }
      return false;
    }
  },
  TWO_CONCEALED_KONGS: {
    name: 'Two Concealed Kongs',
    chinese: '双暗杠',
    points: 8,
    description: 'Two concealed kongs',
    check: (analysis) => {
      return analysis.melds.filter(m =>
        m.type === MELD_TYPES.KONG && m.concealed
      ).length === 2;
    }
  },
  LAST_TILE: {
    name: 'Last Tile',
    chinese: '绝张',
    points: 8,
    description: 'Win on the last available copy of a tile',
    check: (analysis) => {
      // Context-dependent, checked separately
      return false;
    }
  },
  HALF_FLUSH: {
    name: 'Half Flush',
    chinese: '混一色',
    points: 8,
    description: 'One suit plus honors',
    check: (analysis) => {
      const numbered = analysis.allTiles.filter(t => t.isNumbered());
      if (numbered.length === 0) return false;
      const suit = numbered[0].suit;
      return numbered.every(t => t.suit === suit) &&
             analysis.allTiles.some(t => t.isHonor());
    }
  },
  ALL_PUNGS: {
    name: 'All Pungs',
    chinese: '碰碰和',
    points: 8,
    description: 'Four pungs/kongs and a pair',
    check: (analysis) => {
      const pungsAndKongs = analysis.melds.filter(m =>
        m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG
      );
      return pungsAndKongs.length === 4 && analysis.pair !== null;
    }
  },
  OUTSIDE_HAND: {
    name: 'Outside Hand',
    chinese: '全带幺',
    points: 8,
    description: 'Each meld contains a terminal or honor',
    check: (analysis) => {
      const hasTerminalOrHonor = (meld) =>
        meld.tiles.some(t => t.isTerminal() || t.isHonor());
      return analysis.melds.every(hasTerminalOrHonor) &&
             analysis.pair && hasTerminalOrHonor(analysis.pair);
    }
  },
  FULLY_CONCEALED: {
    name: 'Fully Concealed',
    chinese: '门前清',
    points: 8,
    description: 'Win with a fully concealed hand on self-draw',
    check: (analysis) => {
      return analysis.isConcealed && analysis.isSelfDraw;
    }
  },
  TWO_DRAGON_PUNGS: {
    name: 'Two Dragon Pungs',
    chinese: '双箭刻',
    points: 8,
    description: 'Two dragon pungs/kongs',
    check: (analysis) => {
      const dragonPungs = analysis.melds.filter(m =>
        (m.type === MELD_TYPES.PUNG || m.type === MELD_TYPES.KONG) &&
        m.tiles[0].suit === SUITS.DRAGON
      );
      return dragonPungs.length === 2;
    }
  }
};

/**
 * Analyze a hand structure for scoring
 */
export function analyzeHand(hand, winningTile, isSelfDraw = false) {
  // Safely get all tiles
  const allTiles = hand.getAllTiles ? hand.getAllTiles() : [...(hand.concealedTiles || [])];

  const analysis = {
    allTiles: [...allTiles],
    melds: [...(hand.melds || [])],
    pair: null,
    isConcealed: hand.isConcealed ? hand.isConcealed() : true,
    isSelfDraw,
    seatWind: hand.seatWind || 'East',
    prevalentWind: hand.prevalentWind || 'East'
  };

  // Add winning tile to analysis
  if (winningTile) {
    analysis.allTiles.push(winningTile);
  }

  // Try to decompose concealed tiles into melds
  const concealedTiles = hand.concealedTiles || [];
  if (concealedTiles.length === 0) {
    return analysis;
  }

  const decompositions = decomposeHand(concealedTiles, winningTile);

  // Return best analysis
  let bestScore = 0;
  let bestDecomp = null;

  for (const decomp of decompositions) {
    analysis.melds = [...(hand.melds || []), ...decomp.melds];
    analysis.pair = decomp.pair;
    const score = calculateScore(analysis);
    if (score > bestScore) {
      bestScore = score;
      bestDecomp = decomp;
    }
  }

  if (bestDecomp) {
    analysis.melds = [...(hand.melds || []), ...bestDecomp.melds];
    analysis.pair = bestDecomp.pair;
  }

  return analysis;
}

/**
 * Decompose concealed tiles into possible meld combinations
 */
export function decomposeHand(tiles, winningTile = null) {
  const allTiles = winningTile ? [...tiles, winningTile] : [...tiles];
  const decompositions = [];

  // Helper to try forming melds recursively
  function tryDecompose(remaining, melds, pair) {
    if (remaining.length === 0) {
      if (pair) {
        decompositions.push({ melds: [...melds], pair });
      }
      return;
    }

    // Try to form a pair (if we don't have one)
    if (!pair && remaining.length >= 2) {
      for (let i = 0; i < remaining.length - 1; i++) {
        for (let j = i + 1; j < remaining.length; j++) {
          if (remaining[i].id === remaining[j].id) {
            const newRemaining = remaining.filter((_, idx) => idx !== i && idx !== j);
            const newPair = new Meld(MELD_TYPES.PAIR, [remaining[i], remaining[j]], true);
            tryDecompose(newRemaining, melds, newPair);
          }
        }
      }
    }

    // Try to form a pung
    if (remaining.length >= 3) {
      for (let i = 0; i < remaining.length - 2; i++) {
        for (let j = i + 1; j < remaining.length - 1; j++) {
          for (let k = j + 1; k < remaining.length; k++) {
            if (remaining[i].id === remaining[j].id &&
                remaining[j].id === remaining[k].id) {
              const newRemaining = remaining.filter((_, idx) =>
                idx !== i && idx !== j && idx !== k
              );
              const newMeld = new Meld(
                MELD_TYPES.PUNG,
                [remaining[i], remaining[j], remaining[k]],
                true
              );
              tryDecompose(newRemaining, [...melds, newMeld], pair);
            }
          }
        }
      }
    }

    // Try to form a chow
    if (remaining.length >= 3) {
      const numbered = remaining.filter(t => t.isNumbered());
      // Group by suit
      const bySuit = {};
      numbered.forEach((t, idx) => {
        if (!bySuit[t.suit]) bySuit[t.suit] = [];
        bySuit[t.suit].push({ tile: t, origIdx: remaining.indexOf(t) });
      });

      for (const suit of Object.keys(bySuit)) {
        const suitTiles = bySuit[suit].sort((a, b) => a.tile.value - b.tile.value);
        for (let i = 0; i < suitTiles.length; i++) {
          const val = suitTiles[i].tile.value;
          const next1 = suitTiles.find(t =>
            t.tile.value === val + 1 && t.origIdx !== suitTiles[i].origIdx
          );
          const next2 = suitTiles.find(t =>
            t.tile.value === val + 2 &&
            t.origIdx !== suitTiles[i].origIdx &&
            (!next1 || t.origIdx !== next1.origIdx)
          );
          if (next1 && next2) {
            const indices = [suitTiles[i].origIdx, next1.origIdx, next2.origIdx];
            const newRemaining = remaining.filter((_, idx) => !indices.includes(idx));
            const newMeld = new Meld(
              MELD_TYPES.CHOW,
              [suitTiles[i].tile, next1.tile, next2.tile],
              true
            );
            tryDecompose(newRemaining, [...melds, newMeld], pair);
          }
        }
      }
    }
  }

  // Convert tile objects if needed
  const tileObjects = allTiles.map(t =>
    t instanceof Tile ? t : new Tile(t.id, t.concealed)
  );

  tryDecompose(tileObjects, [], null);
  return decompositions;
}

/**
 * Calculate total score for an analyzed hand
 */
export function calculateScore(analysis) {
  const matchedPatterns = [];
  let totalPoints = 0;

  // Check each pattern
  for (const [key, pattern] of Object.entries(SCORING_PATTERNS)) {
    try {
      if (pattern.check(analysis)) {
        matchedPatterns.push({
          id: key,
          name: pattern.name,
          chinese: pattern.chinese,
          points: pattern.points,
          description: pattern.description
        });
        totalPoints += pattern.points;
      }
    } catch (e) {
      // Pattern check failed, skip
    }
  }

  return totalPoints;
}

/**
 * Get detailed scoring breakdown for a hand
 */
export function getScoreBreakdown(analysis) {
  // Defensive check for analysis object
  if (!analysis) {
    return { patterns: [], totalPoints: 0, meetsMinimum: false };
  }

  // First verify the hand forms a valid winning structure
  // Need 4 melds + 1 pair, or a special hand (Seven Pairs, Thirteen Orphans, etc.)
  const melds = analysis.melds || [];
  const allTiles = analysis.allTiles || [];

  const hasFourMeldsAndPair = melds.length === 4 && analysis.pair !== null;

  // Check for special hands that don't need 4 melds + pair
  const isSevenPairs = allTiles.length === 14 && (() => {
    try {
      const counts = {};
      allTiles.forEach(t => {
        if (t && t.id) counts[t.id] = (counts[t.id] || 0) + 1;
      });
      const pairs = Object.values(counts).filter(c => c === 2);
      return pairs.length === 7;
    } catch (e) {
      return false;
    }
  })();

  const isThirteenOrphans = allTiles.length === 14 && (() => {
    try {
      const required = ['c1', 'c9', 'b1', 'b9', 'm1', 'm9', 'we', 'ws', 'ww', 'wn', 'dr', 'dg', 'dw'];
      const tileIds = allTiles.filter(t => t && t.id).map(t => t.id);
      return required.every(id => tileIds.includes(id));
    } catch (e) {
      return false;
    }
  })();

  const isValidWinningHand = hasFourMeldsAndPair || isSevenPairs || isThirteenOrphans;

  if (!isValidWinningHand) {
    return {
      patterns: [],
      totalPoints: 0,
      meetsMinimum: false
    };
  }

  const matchedPatterns = [];

  for (const [key, pattern] of Object.entries(SCORING_PATTERNS)) {
    try {
      if (pattern.check(analysis)) {
        matchedPatterns.push({
          id: key,
          name: pattern.name,
          chinese: pattern.chinese,
          points: pattern.points,
          description: pattern.description
        });
      }
    } catch (e) {
      // Pattern check failed, skip
    }
  }

  // Sort by points descending
  matchedPatterns.sort((a, b) => b.points - a.points);

  const totalPoints = matchedPatterns.reduce((sum, p) => sum + p.points, 0);

  return {
    patterns: matchedPatterns,
    totalPoints,
    meetsMinimum: totalPoints >= 8
  };
}

/**
 * Find possible winning hands from current hand state
 */
export function findPossibleWins(hand, gameState) {
  const recommendations = [];

  // Validate inputs
  if (!hand) {
    console.error('Invalid hand object:', hand);
    return recommendations;
  }

  // Ensure concealedTiles is an array
  const concealedTiles = Array.isArray(hand.concealedTiles) ? hand.concealedTiles : [];
  if (concealedTiles.length === 0) {
    console.error('No concealed tiles in hand');
    return recommendations;
  }

  if (!gameState) {
    console.error('Invalid gameState object');
    return recommendations;
  }

  const concealedCount = concealedTiles.length;
  const meldCount = hand.melds ? hand.melds.length : 0;
  const meldedTileCount = meldCount * 3; // Approximate (kongs are 4, but rare)
  const totalTileCount = concealedCount + meldedTileCount;

  console.log('Analyzing hand: concealed=' + concealedCount + ', melds=' + meldCount + ', total≈' + totalTileCount);
  console.log('Concealed tile IDs:', concealedTiles.map(t => t && t.id).join(', '));

  // Determine if hand already has 14 tiles (player drew a tile)
  // or 13 tiles (waiting to draw or waiting for discard)
  const expectedForReady = 14 - meldedTileCount; // With melds, need fewer concealed
  const hasDrawnTile = concealedCount >= expectedForReady;

  console.log('Expected concealed for complete hand:', expectedForReady, ', has drawn tile:', hasDrawnTile);

  let checkedTiles = 0;
  let availableTiles = 0;
  let validDecompositions = 0;

  // If player has already drawn (14 tile equivalent), check if current hand wins
  if (hasDrawnTile) {
    console.log('Hand has 14 tiles, checking for tsumo (self-draw) win');

    const testHand = new Hand();
    testHand.concealedTiles = [...concealedTiles];
    testHand.melds = [...(hand.melds || [])];
    testHand.seatWind = hand.seatWind || 'East';
    testHand.prevalentWind = hand.prevalentWind || 'East';

    // Analyze without adding a winning tile (it's already in the hand)
    const analysis = analyzeHand(testHand, null, true); // isSelfDraw = true
    const breakdown = getScoreBreakdown(analysis);

    if (breakdown && breakdown.meetsMinimum) {
      console.log('Current hand is a winner with', breakdown.totalPoints, 'points!');
      // Find the last tile drawn (assume it's the winning tile)
      const lastTile = concealedTiles[concealedTiles.length - 1];
      if (lastTile && lastTile.id) {
        const lastTileData = TILE_MAP[lastTile.id] || { id: lastTile.id };

        recommendations.push({
          winningTile: lastTileData,
          patterns: breakdown.patterns || [],
          totalPoints: breakdown.totalPoints || 0,
          remainingCount: 0, // Already have it
          probability: 1,
          expectedValue: breakdown.totalPoints || 0
        });
      }
    }

    // Also check what other tiles could complete the hand (for ron)
    // Remove the last drawn tile and check each possible tile
    const handWithout14th = [...concealedTiles];
    const drawnTile = handWithout14th.pop();

    for (const tileData of ALL_TILES) {
      try {
        checkedTiles++;
        if (!gameState.isTileAvailable(tileData.id)) continue;
        availableTiles++;

        const winningTile = new Tile(tileData.id);
        const testHand2 = new Hand();
        testHand2.concealedTiles = [...handWithout14th];
        testHand2.melds = [...(hand.melds || [])];
        testHand2.seatWind = hand.seatWind || 'East';
        testHand2.prevalentWind = hand.prevalentWind || 'East';

        const analysis = analyzeHand(testHand2, winningTile, false);
        if (analysis.melds && analysis.melds.length > 0 && analysis.pair) {
          validDecompositions++;
        }

        const breakdown = getScoreBreakdown(analysis);
        if (breakdown && breakdown.meetsMinimum) {
          // Don't add duplicate if same as drawn tile
          if (drawnTile && drawnTile.id && tileData.id === drawnTile.id) continue;

          const remaining = gameState.getRemainingCount(tileData.id);
          const wallRemaining = Math.max(gameState.wallRemaining || 1, 1);

          // Multi-draw probability calculation:
          // p = single draw probability
          // n = estimated number of draws remaining (wall / 4 for your turns)
          // probability = 1 - (1-p)^n (chance of getting at least one)
          const singleDrawProb = remaining / wallRemaining;
          const drawsRemaining = Math.max(1, Math.floor(wallRemaining / 4));
          const multiDrawProb = 1 - Math.pow(1 - singleDrawProb, drawsRemaining);

          recommendations.push({
            winningTile: tileData,
            patterns: breakdown.patterns || [],
            totalPoints: breakdown.totalPoints || 0,
            remainingCount: remaining,
            probability: multiDrawProb,
            expectedValue: (breakdown.totalPoints || 0) * multiDrawProb
          });
        }
      } catch (err) {
        console.warn('Error analyzing tile', tileData.id, err.message);
      }
    }
  } else {
    // Hand has 13 tiles, iterate through possible winning tiles
    console.log('Hand has 13 tiles, checking possible winning tiles');

    for (const tileData of ALL_TILES) {
      try {
        checkedTiles++;
        if (!gameState.isTileAvailable(tileData.id)) continue;
        availableTiles++;

        const winningTile = new Tile(tileData.id);
        const testHand = new Hand();
        testHand.concealedTiles = [...concealedTiles];
        testHand.melds = [...(hand.melds || [])];
        testHand.seatWind = hand.seatWind || 'East';
        testHand.prevalentWind = hand.prevalentWind || 'East';

        const analysis = analyzeHand(testHand, winningTile, false);
        if (analysis.melds && analysis.melds.length > 0 && analysis.pair) {
          validDecompositions++;
        }

        const breakdown = getScoreBreakdown(analysis);
        if (breakdown && breakdown.meetsMinimum) {
          console.log('Found winning tile:', tileData.id, 'with', breakdown.totalPoints, 'points');
          const remaining = gameState.getRemainingCount(tileData.id);
          const wallRemaining = Math.max(gameState.wallRemaining || 1, 1);

          // Multi-draw probability calculation:
          // p = single draw probability
          // n = estimated number of draws remaining (wall / 4 for your turns)
          // probability = 1 - (1-p)^n (chance of getting at least one)
          const singleDrawProb = remaining / wallRemaining;
          const drawsRemaining = Math.max(1, Math.floor(wallRemaining / 4));
          const multiDrawProb = 1 - Math.pow(1 - singleDrawProb, drawsRemaining);

          recommendations.push({
            winningTile: tileData,
            patterns: breakdown.patterns || [],
            totalPoints: breakdown.totalPoints || 0,
            remainingCount: remaining,
            probability: multiDrawProb,
            expectedValue: (breakdown.totalPoints || 0) * multiDrawProb
          });
        }
      } catch (err) {
        console.warn('Error analyzing tile', tileData.id, err.message);
      }
    }
  }

  console.log('Checked', checkedTiles, 'tile types,', availableTiles, 'available,', validDecompositions, 'valid decompositions');
  console.log('Found', recommendations.length, 'recommendations with 8+ points');

  // Sort by expected value (highest EV first)
  recommendations.sort((a, b) => b.expectedValue - a.expectedValue);

  // If we found tenpai recommendations, return them
  if (recommendations.length > 0) {
    return recommendations.slice(0, 3);
  }

  // Otherwise, analyze potential hands to develop toward
  console.log('No tenpai hands found, analyzing potential development paths...');
  return findPotentialHands(hand, gameState, concealedTiles);
}

/**
 * Analyze potential winning hands the player could develop toward
 * This runs when the hand is NOT tenpai (ready)
 */
function findPotentialHands(hand, gameState, concealedTiles) {
  const potentials = [];
  const tiles = concealedTiles.map(t => t.id);
  const melds = hand.melds || [];
  const hasMelds = melds.length > 0;

  // Get ALL tiles including melds for suit analysis
  const allTileIds = [...tiles];
  const meldTileIds = [];
  melds.forEach(meld => {
    if (meld.tiles) {
      meld.tiles.forEach(t => {
        const id = t.id || t;
        allTileIds.push(id);
        meldTileIds.push(id);
      });
    }
  });

  // Count tiles by suit (ALL tiles)
  const bySuit = { c: [], b: [], m: [], w: [], d: [] };
  allTileIds.forEach(id => {
    const suit = id.charAt(0);
    if (bySuit[suit]) bySuit[suit].push(id);
  });

  // Count melded tiles by suit to check constraints
  const meldedBySuit = { c: [], b: [], m: [], w: [], d: [] };
  meldTileIds.forEach(id => {
    const suit = id.charAt(0);
    if (meldedBySuit[suit]) meldedBySuit[suit].push(id);
  });

  // Determine which suits have melds
  const suitsWithMelds = [];
  ['c', 'b', 'm'].forEach(s => {
    if (meldedBySuit[s].length > 0) suitsWithMelds.push(s);
  });
  const hasHonorMelds = meldedBySuit.w.length > 0 || meldedBySuit.d.length > 0;

  // Check if melds contain chows (sequences) - affects All Pungs
  const hasChowMelds = melds.some(m => m.type === MELD_TYPES.CHOW);
  const meldCount = melds.length;

  const circleCount = bySuit.c.length;
  const bambooCount = bySuit.b.length;
  const charCount = bySuit.m.length;
  const honorCount = bySuit.w.length + bySuit.d.length;
  const totalTiles = allTileIds.length;

  // Analyze potential for various patterns
  const suits = [
    { name: 'Circles', key: 'c', count: circleCount },
    { name: 'Bamboo', key: 'b', count: bambooCount },
    { name: 'Characters', key: 'm', count: charCount }
  ];

  // 1. Half Flush (混一色) - 8 points - one suit + honors
  // Only possible if melds are all in one suit + honors
  for (const suit of suits) {
    // Check if melds block this: must not have melds in other numbered suits
    const otherSuitMelds = suitsWithMelds.filter(s => s !== suit.key);
    if (otherSuitMelds.length > 0) continue; // Melds in other suits block this

    const tilesInSuit = suit.count;
    const tilesNeeded = 14 - tilesInSuit - honorCount;
    if (tilesNeeded <= 6 && tilesInSuit >= 4) {
      const probability = Math.max(0.05, Math.min(0.6, (14 - tilesNeeded) / 20));
      potentials.push({
        winningTile: { id: suit.key + '5', name: `${suit.name} 5` },
        patterns: [{ name: 'Half Flush', chinese: '混一色', points: 8, description: `Focus on ${suit.name} + honors` }],
        totalPoints: 8,
        remainingCount: tilesNeeded,
        probability: probability,
        expectedValue: 8 * probability,
        strategy: `Keep ${suit.name} (${tilesInSuit}) and honors (${honorCount}). Discard other suits.`
      });
    }
  }

  // 2. Full Flush (清一色) - 24 points - one suit only, no honors
  // Only possible if melds are all in one suit and no honor melds
  for (const suit of suits) {
    // Check if melds block this: must not have melds in other suits or honor melds
    const otherSuitMelds = suitsWithMelds.filter(s => s !== suit.key);
    if (otherSuitMelds.length > 0 || hasHonorMelds) continue;

    const tilesInSuit = suit.count;
    const tilesNeeded = 14 - tilesInSuit;
    if (tilesNeeded <= 8 && tilesInSuit >= 5) {
      const probability = Math.max(0.02, Math.min(0.3, (14 - tilesNeeded) / 28));
      potentials.push({
        winningTile: { id: suit.key + '5', name: `${suit.name} 5` },
        patterns: [{ name: 'Full Flush', chinese: '清一色', points: 24, description: `All ${suit.name}` }],
        totalPoints: 24,
        remainingCount: tilesNeeded,
        probability: probability,
        expectedValue: 24 * probability,
        strategy: `Discard everything except ${suit.name}. Need ${tilesNeeded} more tiles.`
      });
    }
  }

  // 3. All Pungs (碰碰和) - 8 points - check for pairs/triplets
  // Only possible if no chow melds
  if (!hasChowMelds) {
    const tileCounts = {};
    tiles.forEach(id => { tileCounts[id] = (tileCounts[id] || 0) + 1; });
    const pairs = Object.entries(tileCounts).filter(([_, c]) => c >= 2).length;
    const triplets = Object.entries(tileCounts).filter(([_, c]) => c >= 3).length;
    const totalPungs = triplets + meldCount; // Melds are already pungs/kongs

    if (pairs >= 2 || totalPungs >= 2) {
      const probability = Math.max(0.05, Math.min(0.4, (pairs * 0.08 + totalPungs * 0.15)));
      potentials.push({
        winningTile: { id: 'dr', name: 'Red Dragon' },
        patterns: [{ name: 'All Pungs', chinese: '碰碰和', points: 8, description: 'Four pungs and a pair' }],
        totalPoints: 8,
        remainingCount: Math.max(0, 4 - totalPungs),
        probability: probability,
        expectedValue: 8 * probability,
        strategy: `You have ${meldCount} melded pungs + ${triplets} in hand. Meld more pungs, avoid chows.`
      });
    }
  }

  // 4. Pure Straight (清龙) - 16 points - 1-2-3, 4-5-6, 7-8-9 same suit
  // Much harder with melds - need specific chows or none at all
  // Skip if already have multiple melds that aren't forming the straight
  if (meldCount <= 1) {
    for (const suit of suits) {
      const suitTiles = bySuit[suit.key];
      if (suitTiles.length < 6) continue;

      const values = suitTiles.map(id => parseInt(id.slice(1)));
      const hasLow = values.some(v => v <= 3);
      const hasMid = values.some(v => v >= 4 && v <= 6);
      const hasHigh = values.some(v => v >= 7);

      if (hasLow && hasMid && hasHigh) {
        const probability = Math.max(0.02, Math.min(0.2, suitTiles.length / 35));
        potentials.push({
          winningTile: { id: suit.key + '5', name: `${suit.name} 5` },
          patterns: [{ name: 'Pure Straight', chinese: '清龙', points: 16, description: '1-2-3, 4-5-6, 7-8-9 in one suit' }],
          totalPoints: 16,
          remainingCount: Math.max(0, 9 - suitTiles.length),
          probability: probability,
          expectedValue: 16 * probability,
          strategy: `Build 1-2-3, 4-5-6, 7-8-9 in ${suit.name}. Keep consecutive tiles.`
        });
      }
    }
  }

  // 5. Mixed Straight (花龙) - 8 points - 1-2-3, 4-5-6, 7-8-9 in different suits
  // Possible even with melds if they fit the pattern
  if (meldCount <= 2) {
    const hasEnoughInEachSuit = suits.every(suit => bySuit[suit.key].length >= 2);
    if (hasEnoughInEachSuit) {
      const probability = 0.12;
      potentials.push({
        winningTile: { id: 'c5', name: 'Circle 5' },
        patterns: [{ name: 'Mixed Straight', chinese: '花龙', points: 8, description: '1-2-3, 4-5-6, 7-8-9 in different suits' }],
        totalPoints: 8,
        remainingCount: 5,
        probability: probability,
        expectedValue: 8 * probability,
        strategy: 'Build runs: 1-2-3 in one suit, 4-5-6 in another, 7-8-9 in the third.'
      });
    }
  }

  // 6. Seven Pairs (七对) - 24 points - ONLY if no melds
  if (!hasMelds) {
    const tileCounts = {};
    tiles.forEach(id => { tileCounts[id] = (tileCounts[id] || 0) + 1; });
    const pairs = Object.entries(tileCounts).filter(([_, c]) => c >= 2).length;

    if (pairs >= 4) {
      const probability = Math.max(0.03, Math.min(0.3, pairs / 14));
      potentials.push({
        winningTile: { id: tiles[0], name: 'Any pair' },
        patterns: [{ name: 'Seven Pairs', chinese: '七对', points: 24, description: 'Seven pairs' }],
        totalPoints: 24,
        remainingCount: 7 - pairs,
        probability: probability,
        expectedValue: 24 * probability,
        strategy: `You have ${pairs} pairs. Keep pairs, discard singles. Don't meld!`
      });
    }
  }

  // 7. Basic hand - always show a fallback option
  if (potentials.length === 0) {
    potentials.push({
      winningTile: { id: tiles[0] || 'c1', name: 'Any' },
      patterns: [{ name: 'Basic Hand', chinese: '基本和', points: 8, description: 'Any 8+ point combination' }],
      totalPoints: 8,
      remainingCount: 6,
      probability: 0.1,
      expectedValue: 0.8,
      strategy: 'Form 4 melds (runs or triplets) and a pair. Look for connected tiles.'
    });
  }

  // Sort by expected value
  potentials.sort((a, b) => b.expectedValue - a.expectedValue);

  console.log('Found', potentials.length, 'potential hands to develop (melds:', meldCount, ')');
  return potentials.slice(0, 3);
}

