/**
 * Unified Messaging Utility for Workflow Document Automator
 * Exposes standard message types, payloads, and wrappers for cross-context communication.
 */
(function() {
  const MessageTypes = {
    START_RECORDING: 'START_RECORDING',
    STOP_RECORDING: 'STOP_RECORDING',
    GET_RECORDING_STATE: 'GET_RECORDING_STATE',
    RECORDING_STATE_RESPONSE: 'RECORDING_STATE_RESPONSE',
    INTERACTION_EVENT: 'INTERACTION_EVENT',
    STEP_ADDED: 'STEP_ADDED',
    CLEAR_STEPS: 'CLEAR_STEPS'
  };

  const WorkflowMessaging = {
    Types: MessageTypes,

    /**
     * Sends a message to the extension background (Service Worker) or Popup/Side Panel.
     * @param {string} type - Message type from MessageTypes
     * @param {Object} payload - Data payload
     * @returns {Promise<any>}
     */
    sendToBackground: async function(type, payload = {}) {
      try {
        return await chrome.runtime.sendMessage({ type, payload });
      } catch (error) {
        // Return null instead of crashing if the background is asleep or side panel isn't open
        console.warn(`[WorkflowMessaging] sendToBackground error for type ${type}:`, error);
        return null;
      }
    },

    /**
     * Sends a message to a specific active browser tab's content script.
     * @param {number} tabId - Target tab identifier
     * @param {string} type - Message type from MessageTypes
     * @param {Object} payload - Data payload
     * @returns {Promise<any>}
     */
    sendToTab: async function(tabId, type, payload = {}) {
      try {
        return await chrome.tabs.sendMessage(tabId, { type, payload });
      } catch (error) {
        console.warn(`[WorkflowMessaging] sendToTab error for tabId ${tabId}:`, error);
        return null;
      }
    },

    /**
     * Registers a callback for incoming messages.
     * Handles async responses correctly by managing returns.
     * @param {Function} handler - callback of form (type, payload, sender, sendResponse) => boolean
     */
    listen: function(handler) {
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message && message.type) {
          // If handler returns true, it signals chrome to keep the message channel open for async response
          return handler(message.type, message.payload || {}, sender, sendResponse);
        }
      });
    }
  };

  // Modern composable global exposure
  globalThis.WorkflowMessaging = WorkflowMessaging;
})();
