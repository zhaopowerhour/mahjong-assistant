/**
 * Mahjong Assistant Popup Script
 */

// DOM Elements
const statusText = document.getElementById('status-text');
const analyzeBtn = document.getElementById('analyze-btn');
const gotoBtn = document.getElementById('goto-btn');
const enableToggle = document.getElementById('enable-toggle');

/**
 * Check if current tab is on playmahjong.io
 */
async function checkCurrentTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab && tab.url) {
      const isOnGame = tab.url.includes('playmahjong.io');

      if (isOnGame) {
        // Try to ping content script to verify it's loaded
        try {
          await chrome.tabs.sendMessage(tab.id, { type: 'PING' });
          statusText.textContent = 'Ready';
          statusText.className = 'status-value active';
          analyzeBtn.disabled = false;
        } catch (e) {
          // Content script not loaded yet
          statusText.textContent = 'Refresh page';
          statusText.className = 'status-value inactive';
          analyzeBtn.disabled = false; // Still allow click to trigger reload
          analyzeBtn.textContent = '🔄 Reload & Analyze';
        }
      } else {
        statusText.textContent = 'Not on game site';
        statusText.className = 'status-value inactive';
        analyzeBtn.disabled = true;
      }
    }
  } catch (error) {
    console.error('Error checking tab:', error);
    statusText.textContent = 'Error';
    statusText.className = 'status-value inactive';
  }
}

/**
 * Load saved settings
 */
async function loadSettings() {
  try {
    const settings = await chrome.storage.local.get(['enabled', 'hotkey', 'overlayPosition']);
    enableToggle.checked = settings.enabled !== false;
  } catch (error) {
    console.error('Error loading settings:', error);
  }
}

/**
 * Save settings
 */
async function saveSettings() {
  try {
    await chrome.storage.local.set({
      enabled: enableToggle.checked
    });
  } catch (error) {
    console.error('Error saving settings:', error);
  }
}

/**
 * Trigger hand analysis
 */
async function analyzeHand() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab && tab.url?.includes('playmahjong.io')) {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_OVERLAY' });
        window.close();
      } catch (msgError) {
        // Content script not loaded - try to inject it
        if (msgError.message?.includes('Receiving end does not exist')) {
          statusText.textContent = 'Refreshing...';
          statusText.className = 'status-value inactive';

          // Reload the tab to inject content script
          await chrome.tabs.reload(tab.id);
          window.close();
        } else {
          throw msgError;
        }
      }
    }
  } catch (error) {
    console.error('Error triggering analysis:', error);
    statusText.textContent = 'Error - refresh page';
    statusText.className = 'status-value inactive';
  }
}

/**
 * Open playmahjong.io
 */
function openGame() {
  chrome.tabs.create({ url: 'https://playmahjong.io' });
  window.close();
}

// Event listeners
analyzeBtn.addEventListener('click', analyzeHand);
gotoBtn.addEventListener('click', openGame);
enableToggle.addEventListener('change', saveSettings);

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  checkCurrentTab();
  loadSettings();
});
