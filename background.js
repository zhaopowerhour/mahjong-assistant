/**
 * Mahjong Assistant Background Service Worker
 * Handles computation-heavy analysis and communication
 */

import { Hand, GameState, Tile, Meld, MELD_TYPES, WINDS } from './lib/tiles.js';
import { findPossibleWins, analyzeHand, getScoreBreakdown } from './lib/scoring.js';

/**
 * Handle command shortcuts
 */
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'analyze-hand') {
    // Get active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url?.includes('playmahjong.io')) {
      // Send message to content script to toggle overlay
      chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_OVERLAY' });
    }
  }
});

/**
 * Handle messages from content script
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'ANALYZE_HAND') {
    handleAnalyzeHand(message, sender)
      .then(sendResponse)
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // Keep channel open for async response
  }
});

/**
 * Analyze the current hand
 */
async function handleAnalyzeHand(message, sender) {
  try {
    // Use game state passed directly from content script
    const extractedData = message.gameState;

    if (!extractedData || !extractedData.hand || extractedData.hand.length === 0) {
      return {
        success: false,
        error: 'No tiles detected. Make sure you are in an active game.'
      };
    }

    console.log('Analyzing tiles:', extractedData);

    // Parse the extracted data into our Hand/GameState objects
    const parsedState = parseExtractedData(extractedData);

    console.log('Hand tiles:', parsedState.hand.concealedTiles?.length || 0);
    console.log('Melds:', parsedState.hand.melds?.length || 0);

    // Run the analysis with error handling
    let recommendations = [];
    try {
      recommendations = findPossibleWins(parsedState.hand, parsedState.gameState);
      console.log('Found', recommendations?.length || 0, 'recommendations');
    } catch (analysisError) {
      console.error('Scoring analysis error:', analysisError);
      // Return hand data without recommendations if analysis fails
    }

    return {
      success: true,
      data: {
        hand: {
          tiles: (parsedState.hand.concealedTiles || []).map(t => ({
            id: t.id,
            name: t.getDisplayName ? t.getDisplayName() : t.id
          })),
          seatWind: parsedState.hand.seatWind,
          prevalentWind: parsedState.hand.prevalentWind
        },
        recommendations: (recommendations || []).map(rec => ({
          winningTile: rec.winningTile,
          patterns: rec.patterns || [],
          totalPoints: rec.totalPoints || 0,
          remainingCount: rec.remainingCount || 0,
          probability: rec.probability || 0,
          expectedValue: rec.expectedValue || 0
        })),
        gameState: {
          wallRemaining: parsedState.gameState.wallRemaining,
          visibleTiles: (parsedState.gameState.discards || []).length
        }
      }
    };

  } catch (error) {
    console.error('Analysis error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Parse extracted data from content script into Hand/GameState objects
 */
function parseExtractedData(extractedData) {
  const hand = new Hand();
  const gameState = new GameState();

  // Add concealed hand tiles
  if (extractedData.hand && extractedData.hand.length > 0) {
    extractedData.hand.forEach(tileId => {
      try {
        // Skip flower/season tiles from hand (they're bonus tiles)
        if (tileId.startsWith('f') || tileId.startsWith('s')) return;
        const tile = new Tile(tileId, true); // concealed = true
        hand.addTile(tile);
      } catch (e) {
        console.warn('Invalid tile ID in hand:', tileId, e);
      }
    });
  }

  // Add declared melds
  if (extractedData.melds && extractedData.melds.length > 0) {
    // Group meld tiles (they come as individual tiles)
    // For now, add them as exposed tiles
    extractedData.melds.forEach(tileId => {
      try {
        const tile = new Tile(tileId, false); // concealed = false (melded)
        hand.addTile(tile);
      } catch (e) {
        console.warn('Invalid tile ID in melds:', tileId, e);
      }
    });
  }

  // Add discards to game state
  if (extractedData.discards && extractedData.discards.length > 0) {
    extractedData.discards.forEach(tileId => {
      try {
        const tile = new Tile(tileId, false);
        gameState.discards.push(tile);
      } catch (e) {
        console.warn('Invalid tile ID in discards:', tileId, e);
      }
    });
  }

  // Add opponent melds as visible tiles
  if (extractedData.opponentMelds && extractedData.opponentMelds.length > 0) {
    extractedData.opponentMelds.forEach(tileId => {
      try {
        const tile = new Tile(tileId, false);
        gameState.discards.push(tile); // Track as visible for probability calculation
      } catch (e) {
        console.warn('Invalid tile ID in opponent melds:', tileId, e);
      }
    });
  }

  // Set winds
  hand.seatWind = extractedData.seatWind || 'East';
  hand.prevalentWind = extractedData.prevalentWind || 'East';

  // Estimate wall remaining based on visible tiles
  // Standard game: 144 tiles - 13*4 initial hands - visible tiles
  const visibleCount = gameState.discards.length +
                       (extractedData.opponentMelds?.length || 0) +
                       (extractedData.flowers?.length || 0);
  const handTileCount = hand.getAllTiles().length;
  gameState.wallRemaining = Math.max(0, 144 - 52 - visibleCount - handTileCount);

  gameState.playerHand = hand;
  return { hand, gameState };
}

/**
 * Extension installed/updated handler
 */
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Mahjong Assistant installed:', details.reason);

  // Set default settings
  chrome.storage.local.set({
    enabled: true,
    hotkey: 'Alt+M',
    overlayPosition: 'top-right'
  });
});

/**
 * Handle toolbar icon click
 */
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.url?.includes('playmahjong.io')) {
    chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_OVERLAY' });
  }
});
