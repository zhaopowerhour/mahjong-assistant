/**
 * Mahjong Assistant Content Script
 * Injected into playmahjong.io pages
 */

// State
let overlayVisible = false;
let analysisData = null;
let lastHandSignature = null;  // Track hand state for auto-update
let handObserver = null;       // MutationObserver for hand changes
let updateDebounceTimer = null; // Debounce rapid updates
let overlayMinimized = false;  // Track minimized state
let overlayPosition = null;    // Track overlay position {top, left}

// Tile display mapping - using text since mahjong emojis don't render well
const TILE_DISPLAY = {
  // Circles (dots) - using dot symbols
  c1: '●', c2: '●●', c3: '●', c4: '●●', c5: '●', c6: '●●', c7: '●', c8: '●●', c9: '●',
  // Bamboo - using bamboo character
  b1: '一', b2: '二', b3: '三', b4: '四', b5: '五', b6: '六', b7: '七', b8: '八', b9: '九',
  // Characters (wan) - using wan character
  m1: '一', m2: '二', m3: '三', m4: '四', m5: '五', m6: '六', m7: '七', m8: '八', m9: '九',
  // Winds
  we: '東', ws: '南', ww: '西', wn: '北',
  // Dragons
  dr: '中', dg: '發', dw: '白'
};

// Tile number labels (shown below main symbol)
const TILE_NUMBERS = {
  c1: '1', c2: '2', c3: '3', c4: '4', c5: '5', c6: '6', c7: '7', c8: '8', c9: '9',
  b1: '1', b2: '2', b3: '3', b4: '4', b5: '5', b6: '6', b7: '7', b8: '8', b9: '9',
  m1: '1', m2: '2', m3: '3', m4: '4', m5: '5', m6: '6', m7: '7', m8: '8', m9: '9'
};

// Suit labels
const SUIT_LABELS = {
  c: '筒', // Circles/Dots
  b: '索', // Bamboo
  m: '萬'  // Characters/Wan
};

// Tile color mapping for styling
const TILE_COLORS = {
  c: '#1565C0', // Blue for circles
  b: '#2E7D32', // Green for bamboo
  m: '#C62828', // Red for characters
  w: '#6A1B9A', // Purple for winds
  d: '#E65100'  // Orange for dragons
};

// Tile background colors (lighter versions)
const TILE_BG_COLORS = {
  c: '#E3F2FD', // Light blue
  b: '#E8F5E9', // Light green
  m: '#FFEBEE', // Light red
  w: '#F3E5F5', // Light purple
  d: '#FFF3E0'  // Light orange
};

/**
 * Create a visually appealing tile HTML element
 */
function createTileHTML(tileId, tileName, size = 'normal') {
  const suitKey = tileId.charAt(0);
  const value = tileId.slice(1);
  const color = TILE_COLORS[suitKey] || '#666';
  const bgColor = TILE_BG_COLORS[suitKey] || '#f5f5f5';

  // Determine what to display based on suit
  let mainSymbol = '';
  let subLabel = '';

  if (suitKey === 'c') {
    // Circles - show dots pattern
    mainSymbol = value;
    subLabel = '筒';
  } else if (suitKey === 'b') {
    // Bamboo - show number with bamboo indicator
    mainSymbol = value;
    subLabel = '索';
  } else if (suitKey === 'm') {
    // Characters - show Chinese number with wan
    const chineseNums = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    mainSymbol = chineseNums[parseInt(value)] || value;
    subLabel = '萬';
  } else if (suitKey === 'w') {
    // Winds
    const windChars = { e: '東', s: '南', w: '西', n: '北' };
    mainSymbol = windChars[value] || value;
    subLabel = '';
  } else if (suitKey === 'd') {
    // Dragons
    const dragonChars = { r: '中', g: '發', w: '白' };
    mainSymbol = dragonChars[value] || value;
    subLabel = '';
  }

  const sizeClass = size === 'small' ? 'ma-tile-small' : '';

  return `
    <div class="ma-tile ${sizeClass}" title="${tileName}" style="
      background: linear-gradient(145deg, #ffffff, ${bgColor});
      border: 2px solid ${color};
      border-radius: 6px;
      padding: 4px 6px;
      margin: 2px;
      min-width: 32px;
      text-align: center;
      box-shadow: 1px 2px 4px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.8);
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    ">
      <span style="color: ${color}; font-weight: bold; font-size: 16px; line-height: 1.1;">${mainSymbol}</span>
      ${subLabel ? `<span style="color: ${color}; font-size: 9px; opacity: 0.8;">${subLabel}</span>` : ''}
    </div>
  `;
}

/**
 * Create the overlay HTML
 */
function createOverlayHTML(data) {
  if (!data) {
    return `
      <div class="ma-header">
        <h1>🀄 Mahjong Assistant</h1>
        <div class="ma-header-buttons">
          <button class="ma-minimize-btn" id="ma-minimize" title="Minimize">−</button>
          <button class="ma-close-btn" id="ma-close" title="Close">×</button>
        </div>
      </div>
      <div class="ma-content">
        <div class="ma-loading">
          <div class="ma-spinner"></div>
          <span>Analyzing hand...</span>
        </div>
      </div>
    `;
  }

  if (data.error) {
    return `
      <div class="ma-header">
        <h1>🀄 Mahjong Assistant</h1>
        <div class="ma-header-buttons">
          <button class="ma-minimize-btn" id="ma-minimize" title="Minimize">−</button>
          <button class="ma-close-btn" id="ma-close" title="Close">×</button>
        </div>
      </div>
      <div class="ma-content">
        <div class="ma-error">
          <div class="ma-error-icon">⚠️</div>
          <div>${data.error}</div>
        </div>
      </div>
    `;
  }

  const { hand, recommendations, gameState } = data;

  // Build hand display with styled tiles
  const handTiles = hand.tiles.map(t => {
    return createTileHTML(t.id, t.name);
  }).join('');

  // Check if recommendations are tenpai (ready) or development advice
  const isDevAdvice = recommendations.length > 0 && recommendations[0].strategy;
  const sectionTitle = isDevAdvice
    ? 'RECOMMENDED STRATEGIES <span style="font-size: 11px; opacity: 0.7; font-weight: normal;">(hands to develop)</span>'
    : 'TOP WINNING HANDS <span style="font-size: 11px; opacity: 0.7; font-weight: normal;">(by Expected Value)</span>';

  // Build recommendations
  let recsHTML = '';
  if (recommendations.length === 0) {
    recsHTML = `
      <div class="ma-no-recs">
        <p>No viable 8+ point winning hands found.</p>
        <p class="ma-no-recs-hint">Your hand doesn't form any complete winning patterns yet. Keep drawing!</p>
      </div>
    `;
  } else {
    const rankColors = ['#FFD700', '#C0C0C0', '#CD7F32']; // Gold, Silver, Bronze
    const rankLabels = ['Best', '2nd', '3rd'];

    recsHTML = recommendations.map((rec, idx) => {
      const patternsHTML = rec.patterns.map(p => `
        <li class="ma-pattern-item">
          <span class="ma-pattern-name">${p.name} <span style="opacity: 0.7;">(${p.chinese})</span></span>
          <span class="ma-pattern-points">+${p.points}</span>
        </li>
      `).join('');

      const winTileHTML = createTileHTML(rec.winningTile.id, rec.winningTile.id, 'small');
      const requiredHTML = `
        <div class="ma-required-tile" style="display: flex; align-items: center; gap: 6px;">
          ${winTileHTML}
          <span class="count" style="font-size: 11px; color: #888;">×${rec.remainingCount} remaining</span>
        </div>
      `;

      const probability = (rec.probability * 100).toFixed(1);
      const rankColor = rankColors[idx] || '#888';
      const rankLabel = rankLabels[idx] || `#${idx + 1}`;

      return `
        <div class="ma-recommendation" data-idx="${idx}" style="border-left: 4px solid ${rankColor};">
          <div class="ma-rec-header">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="ma-rank-badge" style="
                background: ${rankColor};
                color: ${idx === 0 ? '#000' : '#fff'};
                padding: 2px 8px;
                border-radius: 10px;
                font-size: 10px;
                font-weight: bold;
              ">${rankLabel}</span>
              <div>
                <div class="ma-rec-name">${rec.patterns[0]?.name || 'Standard Hand'}</div>
                <div class="ma-rec-chinese">${rec.patterns[0]?.chinese || ''}</div>
              </div>
            </div>
            <div class="ma-rec-points">${rec.totalPoints}<span style="font-size: 12px; opacity: 0.7;"> pts</span></div>
          </div>
          <div class="ma-required">
            <span class="ma-required-label">${rec.strategy ? 'Target tile:' : 'Wait for:'}</span>
            <div class="ma-required-tiles">${requiredHTML}</div>
          </div>
          <div class="ma-probability">
            <div class="ma-prob-bar">
              <div class="ma-prob-fill" style="width: ${Math.min(probability, 100)}%; background: linear-gradient(90deg, ${rankColor}, ${rankColor}88);"></div>
            </div>
            <div class="ma-prob-text">
              <span>${probability}% win chance</span>
              <span style="font-weight: bold;">EV: ${rec.expectedValue.toFixed(1)}</span>
            </div>
          </div>
          ${rec.strategy ? `
            <div class="ma-strategy" style="
              margin-top: 8px;
              padding: 8px;
              background: rgba(74, 144, 226, 0.15);
              border-radius: 6px;
              font-size: 11px;
              color: #8ab4d8;
              border-left: 3px solid #4a90d9;
            ">
              💡 ${rec.strategy}
            </div>
          ` : ''}
          ${rec.patterns.length > 0 ? `
            <div class="ma-rec-details">
              <div style="font-size: 10px; color: #888; margin-bottom: 4px;">Scoring patterns:</div>
              <ul class="ma-pattern-list">
                ${patternsHTML}
              </ul>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  return `
    <div class="ma-header">
      <h1>🀄 Mahjong Assistant</h1>
      <div class="ma-header-buttons">
        <button class="ma-minimize-btn" id="ma-minimize" title="Minimize">−</button>
        <button class="ma-close-btn" id="ma-close" title="Close">×</button>
      </div>
    </div>
    <div class="ma-content">
      <div class="ma-section">
        <div class="ma-wind-info">
          <span>🪑 Seat: <strong>${hand.seatWind || 'East'}</strong></span>
          <span>🎲 Round: <strong>${hand.prevalentWind || 'East'}</strong></span>
        </div>
        <div class="ma-section-title">YOUR HAND (${hand.tiles.length} tiles)</div>
        <div class="ma-tiles" style="display: flex; flex-wrap: wrap; gap: 2px; padding: 8px; background: rgba(0,0,0,0.2); border-radius: 8px;">${handTiles}</div>
      </div>
      <div class="ma-section">
        <div class="ma-section-title">${sectionTitle}</div>
        <div class="ma-recommendations">${recsHTML}</div>
      </div>
    </div>
    <div class="ma-footer">
      <span>🎴 Wall: ${gameState?.wallRemaining || '~70'} tiles</span>
      <span style="color: #4ade80;">● Auto-updating</span>
    </div>
  `;
}

/**
 * Show the analysis overlay
 */
async function showOverlay(data = null) {
  // Remove existing overlay if present (but don't reset visibility flag yet)
  const existingOverlay = document.getElementById('mahjong-assistant-overlay');
  if (existingOverlay) {
    existingOverlay.remove();
  }

  // Create overlay container
  const overlay = document.createElement('div');
  overlay.id = 'mahjong-assistant-overlay';
  overlay.innerHTML = createOverlayHTML(data);
  document.body.appendChild(overlay);

  // Restore saved position
  await restoreOverlayPosition(overlay);

  // Apply minimized state if needed
  if (overlayMinimized) {
    overlay.classList.add('ma-minimized');
  }

  // Add event listeners
  const closeBtn = overlay.querySelector('#ma-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', hideOverlay);
  }

  // Add minimize button handler
  const minimizeBtn = overlay.querySelector('#ma-minimize');
  if (minimizeBtn) {
    minimizeBtn.addEventListener('click', toggleMinimize);
  }

  // Click on recommendation to expand
  overlay.querySelectorAll('.ma-recommendation').forEach(rec => {
    rec.addEventListener('click', () => {
      rec.classList.toggle('expanded');
    });
  });

  // Add drag functionality
  setupDragHandlers(overlay);

  overlayVisible = true;

  // Save current hand signature for change detection
  lastHandSignature = getHandSignature();

  // Ensure hand watcher is running
  if (!handObserver) {
    startHandWatcher();
  }
}

/**
 * Setup drag handlers for the overlay
 */
function setupDragHandlers(overlay) {
  const header = overlay.querySelector('.ma-header');
  if (!header) return;

  let isDragging = false;
  let startX, startY;
  let startLeft, startTop;

  header.addEventListener('mousedown', (e) => {
    // Don't drag when clicking buttons
    if (e.target.tagName === 'BUTTON') return;

    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;

    const rect = overlay.getBoundingClientRect();
    startLeft = rect.left;
    startTop = rect.top;

    // Prevent text selection while dragging
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;

    const deltaX = e.clientX - startX;
    const deltaY = e.clientY - startY;

    let newLeft = startLeft + deltaX;
    let newTop = startTop + deltaY;

    // Keep overlay within viewport bounds
    const maxLeft = window.innerWidth - overlay.offsetWidth;
    const maxTop = window.innerHeight - overlay.offsetHeight;

    newLeft = Math.max(0, Math.min(newLeft, maxLeft));
    newTop = Math.max(0, Math.min(newTop, maxTop));

    overlay.style.left = newLeft + 'px';
    overlay.style.top = newTop + 'px';
    overlay.style.right = 'auto'; // Override the default right positioning
  });

  document.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      // Save position after drag ends
      saveOverlayPosition(overlay);
    }
  });
}

/**
 * Save overlay position to chrome.storage
 */
function saveOverlayPosition(overlay) {
  const rect = overlay.getBoundingClientRect();
  overlayPosition = {
    top: rect.top,
    left: rect.left
  };

  chrome.storage.local.set({
    mahjongAssistantPosition: overlayPosition,
    mahjongAssistantMinimized: overlayMinimized
  });
}

/**
 * Restore overlay position from chrome.storage
 */
async function restoreOverlayPosition(overlay) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['mahjongAssistantPosition', 'mahjongAssistantMinimized'], (result) => {
      if (result.mahjongAssistantPosition) {
        overlayPosition = result.mahjongAssistantPosition;
        let { top, left } = overlayPosition;

        // Ensure position is still valid (within viewport)
        const maxLeft = window.innerWidth - overlay.offsetWidth;
        const maxTop = window.innerHeight - overlay.offsetHeight;

        left = Math.max(0, Math.min(left, maxLeft));
        top = Math.max(0, Math.min(top, maxTop));

        overlay.style.top = top + 'px';
        overlay.style.left = left + 'px';
        overlay.style.right = 'auto';
      }

      if (result.mahjongAssistantMinimized !== undefined) {
        overlayMinimized = result.mahjongAssistantMinimized;
      }

      resolve();
    });
  });
}

/**
 * Toggle overlay minimized state
 */
function toggleMinimize() {
  const overlay = document.getElementById('mahjong-assistant-overlay');
  if (!overlay) return;

  overlayMinimized = !overlayMinimized;
  overlay.classList.toggle('ma-minimized', overlayMinimized);

  // Update minimize button text
  const minimizeBtn = overlay.querySelector('#ma-minimize');
  if (minimizeBtn) {
    minimizeBtn.textContent = overlayMinimized ? '+' : '−';
    minimizeBtn.title = overlayMinimized ? 'Expand' : 'Minimize';
  }

  // Save minimized state
  saveOverlayPosition(overlay);
}

/**
 * Hide the overlay
 */
function hideOverlay() {
  const overlay = document.getElementById('mahjong-assistant-overlay');
  if (overlay) {
    overlay.remove();
  }
  overlayVisible = false;
  lastHandSignature = null; // Reset signature when overlay is closed
}

/**
 * Toggle overlay visibility
 */
function toggleOverlay() {
  if (overlayVisible) {
    hideOverlay();
  } else {
    analyzeCurrentHand();
  }
}

/**
 * Capture and analyze the current game state
 * @param {boolean} quietUpdate - If true, don't show loading state (for auto-updates)
 */
async function analyzeCurrentHand(quietUpdate = false) {
  // Show loading state only on initial open, not on updates
  if (!quietUpdate) {
    showOverlay(null);
  }

  try {
    // Extract tiles from the DOM
    const extractedData = extractTilesFromDOM();

    // Check if we found any hand tiles
    if (extractedData.hand.length === 0) {
      if (!quietUpdate) {
        showOverlay({
          error: 'No hand tiles detected. Make sure you are in an active game and your tiles are visible.'
        });
      }
      return;
    }

    console.log('🀄 Sending tiles for analysis:', extractedData);

    // Request analysis from background script with extracted tile data
    const response = await chrome.runtime.sendMessage({
      type: 'ANALYZE_HAND',
      url: window.location.href,
      gameState: extractedData
    });

    if (response.success) {
      analysisData = response.data;
      showOverlay(analysisData);
    } else if (!quietUpdate) {
      showOverlay({ error: response.error || 'Analysis failed' });
    }
  } catch (error) {
    console.error('Mahjong Assistant error:', error);
    if (!quietUpdate) {
      showOverlay({ error: 'Failed to analyze hand. Please try again.' });
    }
  }
}

/**
 * Capture screenshot of game area
 */
function captureGameArea() {
  // Find the game canvas or container
  const gameCanvas = document.querySelector('canvas');
  const gameContainer = document.querySelector('.game-container, #game, .mahjong-table');

  if (gameCanvas) {
    try {
      return gameCanvas.toDataURL('image/png');
    } catch (e) {
      console.warn('Cannot capture canvas (CORS):', e);
    }
  }

  // Fallback: capture via message to background
  return null;
}

/**
 * Convert playmahjong.io tile image URL to our internal tile ID
 * e.g., "/assets/tiles/circle-1.png" -> "c1"
 */
function parseTileFromSrc(src) {
  if (!src) return null;

  // Extract filename from URL
  const match = src.match(/\/([^\/]+)\.png$/);
  if (!match) return null;

  const filename = match[1];

  // Map filename patterns to tile IDs
  // Circles (dots): circle-1 -> c1
  const circleMatch = filename.match(/^circle-(\d)$/);
  if (circleMatch) return 'c' + circleMatch[1];

  // Bamboo: bamboo-1 -> b1
  const bambooMatch = filename.match(/^bamboo-(\d)$/);
  if (bambooMatch) return 'b' + bambooMatch[1];

  // Characters (wan): wan-1 -> m1
  const wanMatch = filename.match(/^wan-(\d)$/);
  if (wanMatch) return 'm' + wanMatch[1];

  // Winds
  if (filename === 'wind-east') return 'we';
  if (filename === 'wind-south') return 'ws';
  if (filename === 'wind-west') return 'ww';
  if (filename === 'wind-north') return 'wn';

  // Dragons
  if (filename === 'dragon-red') return 'dr';
  if (filename === 'dragon-green') return 'dg';
  if (filename === 'dragon-white') return 'dw';

  // Flowers (bonus tiles - not used in scoring but track them)
  const flowerMatch = filename.match(/^flower-(\d)$/);
  if (flowerMatch) return 'f' + flowerMatch[1];

  // Season tiles
  const seasonMatch = filename.match(/^season-(\d)$/);
  if (seasonMatch) return 's' + seasonMatch[1];

  // Back of tile (concealed)
  if (filename === 'back') return 'back';

  return null;
}

/**
 * Extract visible tiles from DOM for playmahjong.io
 */
function extractTilesFromDOM() {
  const result = {
    hand: [],           // Player's concealed hand tiles
    melds: [],          // Player's declared melds (sets)
    discards: [],       // All visible discards
    flowers: [],        // Bonus tiles (flowers/seasons)
    opponentMelds: [],  // Opponent declared melds
    seatWind: null,
    prevalentWind: null
  };

  // The player's hand container has class "board-playerHand-container"
  // Enemy hands have "board-enemyHand-container"
  const playerHandContainer = document.querySelector(
    '.board-playerHand-container, ' +
    '[class*="playerHand-container"]:not([class*="enemy"])'
  );

  // Enemy containers have "board-enemyHand-container"
  const enemyContainers = document.querySelectorAll(
    '.board-enemyHand-container, ' +
    '[class*="enemyHand"]'
  );

  // Get tiles specifically from player's hand container
  if (playerHandContainer) {
    console.log('🀄 Found player hand container:', playerHandContainer.className);

    // Get concealed hand tiles (not in sets)
    const handTilesContainer = playerHandContainer.querySelector(
      '.playerHand-tiles-withoutSets-container, [class*="withoutSets"]'
    );

    if (handTilesContainer) {
      console.log('🀄 Found hand tiles container');
      const handTileImgs = handTilesContainer.querySelectorAll('img.tile-front');
      console.log('🀄 Found', handTileImgs.length, 'tile images in hand');
      handTileImgs.forEach(img => {
        const tileId = parseTileFromSrc(img.src);
        if (tileId && tileId !== 'back') {
          if (tileId.startsWith('f') || tileId.startsWith('s')) {
            result.flowers.push(tileId);
          } else {
            result.hand.push(tileId);
          }
        }
      });
    } else {
      // Try getting all tile-front images directly from player container
      console.log('🀄 No withoutSets container, trying direct tile search');
      const allPlayerTiles = playerHandContainer.querySelectorAll('img.tile-front');
      console.log('🀄 Found', allPlayerTiles.length, 'total tile images in player area');
      allPlayerTiles.forEach(img => {
        const tileId = parseTileFromSrc(img.src);
        if (tileId && tileId !== 'back') {
          if (tileId.startsWith('f') || tileId.startsWith('s')) {
            result.flowers.push(tileId);
          } else {
            result.hand.push(tileId);
          }
        }
      });
    }

    // Get declared melds (sets)
    const setsContainer = playerHandContainer.querySelector(
      '.playerHand-tiles-sets-container, [class*="sets-container"]'
    );

    if (setsContainer) {
      const meldTileImgs = setsContainer.querySelectorAll('img.tile-front');
      meldTileImgs.forEach(img => {
        const tileId = parseTileFromSrc(img.src);
        if (tileId && tileId !== 'back') {
          result.melds.push(tileId);
        }
      });
    }
  } else {
    // Fallback: use tile size heuristic (player tiles are largest, 100x136)
    console.log('🀄 No player hand container found, using size heuristic');
    const allTileFronts = document.querySelectorAll('img.tile-front');

    allTileFronts.forEach(img => {
      const tileId = parseTileFromSrc(img.src);
      if (!tileId || tileId === 'back') return;

      const width = img.width || img.naturalWidth || 0;
      const isLargestTile = width >= 95; // Player tiles are 100x136

      // Check if in enemy container
      let isInEnemyArea = false;
      enemyContainers.forEach(container => {
        if (container.contains(img)) isInEnemyArea = true;
      });

      if (isLargestTile && !isInEnemyArea) {
        if (tileId.startsWith('f') || tileId.startsWith('s')) {
          result.flowers.push(tileId);
        } else {
          result.hand.push(tileId);
        }
      }
    });
  }

  // Get discards from the center discard area only
  // The discard area is in boardMiddle-discardArea-container with class discardPile
  // Avoid picking up wind indicators next to player names
  const discardArea = document.querySelector('.boardMiddle-discardArea-container, [class*="discardArea"]');

  if (discardArea) {
    const discardImgs = discardArea.querySelectorAll('img.tile-front');
    console.log('🀄 Found', discardImgs.length, 'tiles in discard area');
    discardImgs.forEach(img => {
      const tileId = parseTileFromSrc(img.src);
      if (tileId && tileId !== 'back') {
        result.discards.push(tileId);
      }
    });
  } else {
    // Fallback: look for discardPile class but exclude player info areas
    const discardPiles = document.querySelectorAll('.discardPile');
    discardPiles.forEach(pile => {
      // Skip if this is inside a player info area
      if (pile.closest('[class*="playerInfo"], [class*="PlayerInfo"]')) return;

      const discardImgs = pile.querySelectorAll('img.tile-front');
      discardImgs.forEach(img => {
        const tileId = parseTileFromSrc(img.src);
        if (tileId && tileId !== 'back') {
          result.discards.push(tileId);
        }
      });
    });
  }

  // Get opponent melds (visible sets from enemy areas)
  enemyContainers.forEach(container => {
    const meldImgs = container.querySelectorAll('.playerHand-tiles-sets-container img.tile-front, [class*="sets"] img.tile-front');
    meldImgs.forEach(img => {
      const tileId = parseTileFromSrc(img.src);
      if (tileId && tileId !== 'back') {
        result.opponentMelds.push(tileId);
      }
    });
  });

  // Detect seat wind from player info area
  // The wind is shown as a small wind tile image next to the player's name
  // Player's name area is at the bottom of the screen
  const windChars = { '東': 'East', '东': 'East', '南': 'South', '西': 'West', '北': 'North' };

  // Strategy 1: Find wind image closest to the player hand container
  let bottomPlayerWind = null;

  if (playerHandContainer) {
    // Look for wind images in or near the player hand container
    const handRect = playerHandContainer.getBoundingClientRect();
    let closestWind = null;
    let closestDistance = Infinity;

    document.querySelectorAll('img[src*="wind-"]').forEach(img => {
      const imgRect = img.getBoundingClientRect();
      // Calculate distance to player hand container
      const distance = Math.abs(imgRect.bottom - handRect.top) + Math.abs(imgRect.left - handRect.left);

      // Check if this is in the bottom area (below center)
      if (imgRect.top > window.innerHeight * 0.4 && distance < closestDistance) {
        closestDistance = distance;
        const src = img.src;
        if (src.includes('wind-east')) closestWind = 'East';
        else if (src.includes('wind-south')) closestWind = 'South';
        else if (src.includes('wind-west')) closestWind = 'West';
        else if (src.includes('wind-north')) closestWind = 'North';
      }
    });

    bottomPlayerWind = closestWind;
  }

  // Strategy 2: Find wind indicator at the very bottom of the screen
  if (!bottomPlayerWind) {
    let bottomMostWind = null;
    let bottomMostY = 0;

    document.querySelectorAll('img[src*="wind-"]').forEach(img => {
      const rect = img.getBoundingClientRect();
      // Find the wind indicator closest to the bottom
      if (rect.top > bottomMostY && rect.top > window.innerHeight * 0.5) {
        bottomMostY = rect.top;
        const src = img.src;
        if (src.includes('wind-east')) bottomMostWind = 'East';
        else if (src.includes('wind-south')) bottomMostWind = 'South';
        else if (src.includes('wind-west')) bottomMostWind = 'West';
        else if (src.includes('wind-north')) bottomMostWind = 'North';
      }
    });

    bottomPlayerWind = bottomMostWind;
  }

  // Strategy 3: Check for text-based wind indicators in bottom area
  if (!bottomPlayerWind) {
    const bottomElements = Array.from(document.querySelectorAll('*')).filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.top > window.innerHeight * 0.7;
    });

    for (const el of bottomElements) {
      const text = el.textContent || '';
      for (const [char, wind] of Object.entries(windChars)) {
        if (text.includes(char)) {
          bottomPlayerWind = wind;
          break;
        }
      }
      if (bottomPlayerWind) break;
    }
  }

  console.log('🀄 Detected seat wind:', bottomPlayerWind);
  result.seatWind = bottomPlayerWind || 'East';
  result.prevalentWind = 'East'; // Could be detected from round indicator

  console.log('🀄 Extracted tiles:', result);
  return result;
}

/**
 * Handle keyboard shortcuts
 */
function handleKeyDown(event) {
  // Debug: log all Alt key combos (use event.code for physical key)
  if (event.altKey) {
    console.log('🀄 Alt+' + event.code + ' pressed (key=' + event.key + ')');
  }

  // Alt+M to toggle overlay (use event.code for Mac compatibility)
  if (event.altKey && event.code === 'KeyM') {
    event.preventDefault();
    toggleOverlay();
    return;
  }

  // Alt+D to run site discovery (use event.code for Mac compatibility)
  if (event.altKey && event.code === 'KeyD') {
    event.preventDefault();
    console.log('🀄 Running site discovery...');
    discoverSiteStructure();
    return;
  }

  // ESC to close overlay
  if (event.key === 'Escape' && overlayVisible) {
    event.preventDefault();
    hideOverlay();
    return;
  }
}

/**
 * DISCOVERY MODE: Analyze how playmahjong.io renders tiles
 * Run this with Alt+D and check the browser console for output
 */
function discoverSiteStructure() {
  console.log('========== MAHJONG ASSISTANT SITE DISCOVERY ==========');

  const report = {
    url: window.location.href,
    timestamp: new Date().toISOString(),

    // Rendering method detection
    rendering: {
      hasCanvas: false,
      canvasCount: 0,
      canvasDetails: [],
      hasSVG: false,
      svgCount: 0,
      hasWebGL: false
    },

    // Game container detection
    containers: [],

    // Exposed JavaScript objects
    exposedObjects: [],

    // Tile element detection
    tileElements: [],

    // All elements with 'tile' in class/id
    allTileRelated: [],

    // Images that might be tiles
    tileImages: []
  };

  // Check for Canvas elements
  const canvases = document.querySelectorAll('canvas');
  report.rendering.hasCanvas = canvases.length > 0;
  report.rendering.canvasCount = canvases.length;
  canvases.forEach((canvas, i) => {
    const ctx = canvas.getContext('2d');
    const webgl = canvas.getContext('webgl') || canvas.getContext('webgl2');
    report.rendering.canvasDetails.push({
      index: i,
      width: canvas.width,
      height: canvas.height,
      id: canvas.id || '(none)',
      className: canvas.className || '(none)',
      is2D: !!ctx,
      isWebGL: !!webgl
    });
    if (webgl) report.rendering.hasWebGL = true;
  });

  // Check for SVG elements
  const svgs = document.querySelectorAll('svg');
  report.rendering.hasSVG = svgs.length > 0;
  report.rendering.svgCount = svgs.length;

  // Check for game containers
  const containerSelectors = [
    '#game', '.game', '#game-container', '.game-container',
    '#mahjong', '.mahjong', '#table', '.table', '#board', '.board',
    '[data-game]', '[data-mahjong]', '.game-board', '#game-board',
    '.play-area', '#play-area', '.game-area', '#game-area'
  ];
  containerSelectors.forEach(sel => {
    const el = document.querySelector(sel);
    if (el) {
      report.containers.push({
        selector: sel,
        tagName: el.tagName,
        id: el.id,
        className: el.className,
        childCount: el.children.length,
        innerHTML_preview: el.innerHTML.substring(0, 300)
      });
    }
  });

  // Check for exposed JavaScript game objects
  const gameObjectNames = [
    'game', 'gameState', 'gameData', 'MahjongGame', 'mahjong',
    '__GAME__', '__GAME_STATE__', '__MAHJONG__',
    'Phaser', 'PIXI', 'createjs', 'fabric', 'Konva',
    'player', 'players', 'hand', 'tiles', 'board',
    'socket', 'ws', 'connection'
  ];
  gameObjectNames.forEach(name => {
    try {
      if (window[name] !== undefined) {
        let type = typeof window[name];
        let preview = '';
        if (type === 'object' && window[name] !== null) {
          const keys = Object.keys(window[name]).slice(0, 10);
          preview = `Keys: [${keys.join(', ')}${keys.length >= 10 ? '...' : ''}]`;
        }
        report.exposedObjects.push({ name, type, preview });
      }
    } catch (e) {
      // Ignore access errors
    }
  });

  // Look for tile-related elements with various selectors
  const tileSelectors = [
    '[class*="tile"]', '[class*="Tile"]', '[class*="TILE"]',
    '[id*="tile"]', '[id*="Tile"]',
    '[data-tile]', '[data-tile-id]', '[data-tileid]',
    '[data-suit]', '[data-value]', '[data-rank]',
    '.hand .card', '.player .card', '[class*="card"]',
    '[class*="piece"]', '[class*="mah"]'
  ];

  tileSelectors.forEach(sel => {
    try {
      const els = document.querySelectorAll(sel);
      if (els.length > 0) {
        const samples = Array.from(els).slice(0, 3).map(el => ({
          tagName: el.tagName,
          id: el.id || '(none)',
          className: el.className || '(none)',
          dataset: { ...el.dataset },
          outerHTML_preview: el.outerHTML.substring(0, 200)
        }));
        report.tileElements.push({
          selector: sel,
          count: els.length,
          samples
        });
      }
    } catch (e) {
      // Invalid selector, skip
    }
  });

  // Find images that might be tiles
  const images = document.querySelectorAll('img');
  images.forEach(img => {
    const src = img.src.toLowerCase();
    if (src.includes('tile') || src.includes('mahjong') ||
        src.includes('mah') || src.includes('piece') ||
        /[bcm]\d\./.test(src) || /dot|bam|char|wind|drag/.test(src)) {
      report.tileImages.push({
        src: img.src,
        alt: img.alt,
        width: img.width,
        height: img.height,
        className: img.className
      });
    }
  });

  // Find ALL elements with 'tile' anywhere in class or id
  const allElements = document.querySelectorAll('*');
  allElements.forEach(el => {
    const classAndId = ((el.className || '') + ' ' + (el.id || '')).toLowerCase();
    if (classAndId.includes('tile') || classAndId.includes('hand') ||
        classAndId.includes('meld') || classAndId.includes('discard')) {
      if (report.allTileRelated.length < 20) { // Limit to 20
        report.allTileRelated.push({
          tagName: el.tagName,
          id: el.id || '(none)',
          className: el.className || '(none)',
          childCount: el.children.length
        });
      }
    }
  });

  // Output the report
  console.log('Discovery Report:');
  console.log(JSON.stringify(report, null, 2));

  // Also log a summary
  console.log('\nSUMMARY:');
  console.log('   Canvas elements: ' + report.rendering.canvasCount + ' (WebGL: ' + report.rendering.hasWebGL + ')');
  console.log('   SVG elements: ' + report.rendering.svgCount);
  console.log('   Game containers found: ' + report.containers.length);
  console.log('   Exposed JS objects: ' + (report.exposedObjects.map(o => o.name).join(', ') || 'none'));
  console.log('   Tile-related selectors matched: ' + report.tileElements.length);
  console.log('   Tile images found: ' + report.tileImages.length);

  if (report.rendering.hasCanvas && !report.tileElements.length) {
    console.log('\nLIKELY CANVAS-BASED RENDERING');
    console.log('   Tiles appear to be rendered on canvas, not as DOM elements.');
    console.log('   Will need image recognition approach.');
  } else if (report.tileElements.length > 0) {
    console.log('\nDOM-BASED TILES DETECTED');
    console.log('   Best matching selectors:');
    report.tileElements.slice(0, 3).forEach(t => {
      console.log('   - "' + t.selector + '" (' + t.count + ' elements)');
    });
  }

  console.log('\n========== END DISCOVERY ==========');
  console.log('Copy the JSON above and share it to help implement tile detection.');

  // Also show a visual notification
  showDiscoveryNotification(report);

  return report;
}

/**
 * Show a notification that discovery ran
 */
function showDiscoveryNotification(report) {
  const notification = document.createElement('div');
  notification.id = 'ma-discovery-notification';
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: rgba(25, 100, 50, 0.95);
    color: white;
    padding: 16px 20px;
    border-radius: 8px;
    font-family: -apple-system, sans-serif;
    font-size: 14px;
    z-index: 999999;
    max-width: 350px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.3);
  `;

  const summary = [];
  if (report.rendering.hasCanvas) summary.push(report.rendering.canvasCount + ' canvas');
  if (report.tileElements.length) summary.push(report.tileElements.length + ' tile selectors');
  if (report.exposedObjects.length) summary.push(report.exposedObjects.length + ' JS objects');

  notification.innerHTML = `
    <div style="font-weight: 600; margin-bottom: 8px;">Site Discovery Complete</div>
    <div style="font-size: 12px; opacity: 0.9;">
      Found: ${summary.join(', ') || 'analyzing...'}
    </div>
    <div style="font-size: 11px; margin-top: 8px; opacity: 0.7;">
      Check browser console (F12) for full report
    </div>
  `;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.transition = 'opacity 0.5s';
    notification.style.opacity = '0';
    setTimeout(() => notification.remove(), 500);
  }, 5000);
}

/**
 * Listen for messages from background script
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'PING') {
    // Simple ping to verify content script is loaded
    sendResponse({ success: true, loaded: true });
  } else if (message.type === 'TOGGLE_OVERLAY') {
    toggleOverlay();
    sendResponse({ success: true });
  } else if (message.type === 'GET_GAME_STATE') {
    const tiles = extractTilesFromDOM();
    const screenshot = captureGameArea();
    sendResponse({
      tiles,
      screenshot,
      url: window.location.href
    });
  }
  return true;
});

/**
 * Initialize content script
 */
/**
 * Get a signature of the current hand for change detection
 */
function getHandSignature() {
  const data = extractTilesFromDOM();
  // Create a simple signature from hand + melds
  const handStr = data.hand.sort().join(',');
  const meldsStr = data.melds.sort().join(',');
  return `${handStr}|${meldsStr}|${data.hand.length}`;
}

/**
 * Check if hand has changed and update if overlay is visible
 */
function checkHandChanged() {
  if (!overlayVisible) return;

  const currentSignature = getHandSignature();
  if (currentSignature !== lastHandSignature) {
    console.log('🀄 Hand changed, updating analysis...');
    lastHandSignature = currentSignature;

    // Debounce to avoid rapid re-analysis during animations
    if (updateDebounceTimer) clearTimeout(updateDebounceTimer);
    updateDebounceTimer = setTimeout(() => {
      analyzeCurrentHand(true); // quiet update - no loading state
    }, 300);
  }
}

/**
 * Start watching for hand changes
 */
function startHandWatcher() {
  // Stop any existing observer
  stopHandWatcher();

  // Find the player hand container to observe
  const playerHandContainer = document.querySelector(
    '.board-playerHand-container, ' +
    '[class*="playerHand-container"]:not([class*="enemy"])'
  );

  // Also observe the game board for broader changes
  const gameContainer = document.querySelector(
    '.board-container, .game-container, #game, [class*="board-"]'
  );

  const targetNode = playerHandContainer || gameContainer || document.body;

  if (targetNode) {
    console.log('🀄 Starting hand watcher on:', targetNode.className || 'body');

    handObserver = new MutationObserver((mutations) => {
      // Check if any mutations affect tile elements
      const hasTileChange = mutations.some(mutation => {
        // Check added/removed nodes
        for (const node of mutation.addedNodes) {
          if (node.nodeType === 1 && (
            node.matches?.('img[src*="tile"], img[src*="circle"], img[src*="bamboo"], img[src*="wan"], img[src*="wind"], img[src*="dragon"]') ||
            node.querySelector?.('img[src*="tile"], img[src*="circle"], img[src*="bamboo"], img[src*="wan"]')
          )) return true;
        }
        for (const node of mutation.removedNodes) {
          if (node.nodeType === 1) return true;
        }
        // Check attribute changes on images
        if (mutation.type === 'attributes' && mutation.target.tagName === 'IMG') {
          return true;
        }
        return false;
      });

      if (hasTileChange) {
        checkHandChanged();
      }
    });

    handObserver.observe(targetNode, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'class']
    });

    // Also set up a polling fallback for edge cases
    // Check every 2 seconds if overlay is visible
    if (!window.handPollInterval) {
      window.handPollInterval = setInterval(() => {
        if (overlayVisible) {
          checkHandChanged();
        }
      }, 2000);
    }
  }
}

/**
 * Stop watching for hand changes
 */
function stopHandWatcher() {
  if (handObserver) {
    handObserver.disconnect();
    handObserver = null;
  }
}

function init() {
  console.log('🀄 Mahjong Assistant loaded on:', window.location.href);
  console.log('🀄 Press Option+D (Alt+D) to run site discovery, Option+M (Alt+M) to analyze hand');

  // Add keyboard listener
  document.addEventListener('keydown', handleKeyDown);

  // Start watching for hand changes (will auto-update when overlay is visible)
  startHandWatcher();

  // Also listen on window in case document doesn't capture it
  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.code === 'KeyD') {
      console.log('🀄 Alt+D detected via window listener');
      e.preventDefault();
      discoverSiteStructure();
    }
  });

  // Removed: Click outside to close (per user request - only close with X button, ESC, or Alt+M)
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Allow triggering discovery from console via: document.dispatchEvent(new Event('ma-discover'))
document.addEventListener('ma-discover', () => {
  console.log('🀄 Discovery triggered via event');
  discoverSiteStructure();
});

// Allow triggering analysis from console via: document.dispatchEvent(new Event('ma-analyze'))
document.addEventListener('ma-analyze', () => {
  console.log('🀄 Analysis triggered via event');
  analyzeCurrentHand();
});
