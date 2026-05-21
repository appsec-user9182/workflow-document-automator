/**
 * Service Worker (Background Script) for Workflow Document Automator
 * Manages the global state machine, queues content script events to prevent overlaps,
 * and handles raw tab screenshot capture securely using chrome.tabs.captureVisibleTab.
 */

// Load modular state management and messaging bridges
importScripts('utils/messaging.js', 'utils/storage.js');

// Set side panel behavior on installation
chrome.runtime.onInstalled.addListener(async () => {
  await WorkflowStorage.clearAll();
  
  // Set the side panel to open when clicking the extension icon
  if (chrome.sidePanel && typeof chrome.sidePanel.setPanelBehavior === 'function') {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  }
  console.log('[Workflow Automator SW] Extension installed and initialized.');
});

// Asynchronous screenshot capture queue state
const interactionQueue = [];
let isProcessingQueue = false;

// Listen to messages from content script or sidepanel using the messaging bridge
WorkflowMessaging.listen((type, payload, sender, sendResponse) => {
  const validTypes = Object.values(WorkflowMessaging.Types);
  if (!validTypes.includes(type)) {
    console.warn(`[Workflow Automator SW] Received unauthorized message type: ${type}`);
    sendResponse({ error: 'Unauthorized message type' });
    return false;
  }

  (async () => {
    switch (type) {
      case WorkflowMessaging.Types.START_RECORDING:
        const resume = payload && payload.resume;
        await startRecordingFlow(resume);
        sendResponse({ success: true });
        break;

      case WorkflowMessaging.Types.STOP_RECORDING:
        await stopRecordingFlow();
        sendResponse({ success: true });
        break;

      case WorkflowMessaging.Types.GET_RECORDING_STATE:
        const state = await WorkflowStorage.getRecordingState();
        sendResponse({ recordingState: state });
        break;

      case WorkflowMessaging.Types.INTERACTION_EVENT:
        if (!isValidInteractionPayload(payload)) {
          sendResponse({ error: 'Invalid interaction event payload' });
          break;
        }

        // Standard FIFO processing to prevent overlapping screenshot race conditions
        new Promise((resolve) => {
          interactionQueue.push({ payload, sender, resolve });
          processInteractionQueue();
        }).then(res => sendResponse(res));
        break;

      case WorkflowMessaging.Types.CLEAR_STEPS:
        await WorkflowStorage.clearAll();
        await chrome.action.setBadgeText({ text: '' });
        sendResponse({ success: true });
        break;
    }
  })();

  return true; // Keep the message port open for asynchronous responses
});

/**
 * Validates incoming content script interaction payloads strictly.
 * Prevents arbitrary storage mutations or XSS payloads from polluting local storage state.
 */
function isValidInteractionPayload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const { actionType, elementSelector, url, clientX, clientY } = payload;
  
  if (actionType !== 'click' && actionType !== 'input') return false;
  
  if (typeof url !== 'string' || 
      (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('file://'))) {
    return false;
  }
  
  if (typeof elementSelector !== 'string') return false;
  if (typeof clientX !== 'number' || typeof clientY !== 'number') return false;
  
  return true;
}

/**
 * Process interaction capture requests sequentially
 */
async function processInteractionQueue() {
  if (isProcessingQueue || interactionQueue.length === 0) return;
  isProcessingQueue = true;

  while (interactionQueue.length > 0) {
    const item = interactionQueue.shift();
    const { payload, sender, resolve } = item;
    
    try {
      const recordingState = await WorkflowStorage.getRecordingState();
      if (recordingState === 'recording') {
        const windowId = sender.tab ? sender.tab.windowId : chrome.windows.WINDOW_ID_CURRENT;
        
        // Wait for outlines to render, dropdown slide animations to complete, and dynamic DOM items to stabilize
        await new Promise(r => setTimeout(r, 350));

        const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
        const insertAfterIndex = await WorkflowStorage.getInsertAfterIndex();
        
        let updatedSteps;
        let stepPayload;

        if (insertAfterIndex !== null) {
          // Timeline Splicing Mode: insert next step chronologically after active splicing cursor
          stepPayload = {
            ...payload,
            screenshot: dataUrl,
            stepIndex: insertAfterIndex + 2
          };
          updatedSteps = await WorkflowStorage.insertStep(insertAfterIndex + 1, stepPayload);
          await WorkflowStorage.setInsertAfterIndex(insertAfterIndex + 1);
        } else {
          // Standard appending flow
          stepPayload = {
            ...payload,
            screenshot: dataUrl,
            stepIndex: (await WorkflowStorage.getSteps()).length + 1
          };
          updatedSteps = await WorkflowStorage.addStep(stepPayload);
        }

        // Update Side Panel in real-time
        await WorkflowMessaging.sendToBackground(
          WorkflowMessaging.Types.STEP_ADDED,
          { step: stepPayload, totalSteps: updatedSteps.length }
        );
      }
    } catch (error) {
      console.error('[Workflow Automator SW] Queue screenshot capture failed:', error);
    }
    
    resolve({ success: true });
  }

  isProcessingQueue = false;
}

/**
 * Initiates the recording state machine and programmatically injects event listeners.
 */
async function startRecordingFlow(resume = false) {
  if (resume) {
    await WorkflowStorage.setRecordingState('recording');
  } else {
    await WorkflowStorage.startNewRecording();
  }
  
  // Display active REC badge
  await chrome.action.setBadgeText({ text: 'REC' });
  await chrome.action.setBadgeBackgroundColor({ color: '#EF4444' });
  
  // Inject scripts into active tab immediately for hot-recording without manual reload
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id && tab.url && 
        !tab.url.startsWith('chrome://') && 
        !tab.url.startsWith('edge://') && 
        !tab.url.startsWith('about:')) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        files: ['src/utils/messaging.js', 'src/content.js']
      });
      console.log(`[Workflow Automator SW] Programmatically injected scripts into active tab: ${tab.id}`);
    }
  } catch (err) {
    console.warn('[Workflow Automator SW] Script injection bypassed:', err.message);
  }

  console.log('[Workflow Automator SW] Recording started.');
}

/**
 * Halts the recording state machine
 */
async function stopRecordingFlow() {
  await WorkflowStorage.stopRecording();
  
  // Set badge to DONE
  await chrome.action.setBadgeText({ text: 'DONE' });
  await chrome.action.setBadgeBackgroundColor({ color: '#10B981' });

  // Fade out badge visual after delay
  setTimeout(async () => {
    const currentState = await WorkflowStorage.getRecordingState();
    if (currentState === 'idle') {
      await chrome.action.setBadgeText({ text: '' });
    }
  }, 1500);

  console.log('[Workflow Automator SW] Recording stopped.');
}
