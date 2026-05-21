/**
 * Storage Controller Utility for Workflow Document Automator
 * Manages all reads, writes, and state transitions inside chrome.storage.local safely.
 * Crucial for ephemeral MV3 service workers to avoid holding in-memory state.
 */
(function() {
  const STORAGE_KEYS = {
    RECORDING_STATE: 'recordingState',     // 'idle' | 'recording'
    WORKFLOW_STEPS: 'workflowSteps',         // Array of Step objects
    INSERT_AFTER_INDEX: 'insertAfterIndex',   // Index to insert steps after, null if appending at end
    WORKFLOW_TITLE: 'workflowTitle'         // Dynamic guide/document title
  };

  const WorkflowStorage = {
    Keys: STORAGE_KEYS,

    /**
     * Gets the current recording state ('idle' or 'recording').
     * @returns {Promise<string>}
     */
    getRecordingState: async function() {
      try {
        const data = await chrome.storage.local.get(STORAGE_KEYS.RECORDING_STATE);
        return data[STORAGE_KEYS.RECORDING_STATE] || 'idle';
      } catch (err) {
        console.error('[WorkflowStorage] getRecordingState error:', err);
        return 'idle';
      }
    },

    /**
     * Sets the recording state.
     * @param {string} state - 'idle' | 'recording'
     * @returns {Promise<void>}
     */
    setRecordingState: async function(state) {
      try {
        await chrome.storage.local.set({ [STORAGE_KEYS.RECORDING_STATE]: state });
      } catch (err) {
        console.error('[WorkflowStorage] setRecordingState error:', err);
      }
    },

    /**
     * Gets the index to insert steps after (null if appending at end).
     * @returns {Promise<number|null>}
     */
    getInsertAfterIndex: async function() {
      try {
        const data = await chrome.storage.local.get(STORAGE_KEYS.INSERT_AFTER_INDEX);
        return data.hasOwnProperty(STORAGE_KEYS.INSERT_AFTER_INDEX) ? data[STORAGE_KEYS.INSERT_AFTER_INDEX] : null;
      } catch (err) {
        console.error('[WorkflowStorage] getInsertAfterIndex error:', err);
        return null;
      }
    },

    /**
     * Sets the index to insert steps after.
     * @param {number|null} index - Index to insert after, or null to disable insert mode
     * @returns {Promise<void>}
     */
    setInsertAfterIndex: async function(index) {
      try {
        await chrome.storage.local.set({ [STORAGE_KEYS.INSERT_AFTER_INDEX]: index });
      } catch (err) {
        console.error('[WorkflowStorage] setInsertAfterIndex error:', err);
      }
    },

    /**
     * Gets all recorded workflow steps.
     * @returns {Promise<Array>}
     */
    getSteps: async function() {
      try {
        const data = await chrome.storage.local.get(STORAGE_KEYS.WORKFLOW_STEPS);
        return data[STORAGE_KEYS.WORKFLOW_STEPS] || [];
      } catch (err) {
        console.error('[WorkflowStorage] getSteps error:', err);
        return [];
      }
    },

    /**
     * Clears all steps and sets recording state to active.
     */
    startNewRecording: async function() {
      try {
        await chrome.storage.local.set({
          [STORAGE_KEYS.RECORDING_STATE]: 'recording',
          [STORAGE_KEYS.WORKFLOW_STEPS]: [],
          [STORAGE_KEYS.INSERT_AFTER_INDEX]: null,
          [STORAGE_KEYS.WORKFLOW_TITLE]: ''
        });
      } catch (err) {
        console.error('[WorkflowStorage] startNewRecording error:', err);
      }
    },

    /**
     * Stops the active recording state.
     */
    stopRecording: async function() {
      await this.setRecordingState('idle');
      await this.setInsertAfterIndex(null);
    },

    /**
     * Appends a new step to the current workflow.
     * @param {Object} step - The captured interaction event metadata
     * @returns {Promise<Array>} - The updated steps list
     */
    addStep: async function(step) {
      const steps = await this.getSteps();
      steps.push(step);
      try {
        await chrome.storage.local.set({ [STORAGE_KEYS.WORKFLOW_STEPS]: steps });
      } catch (err) {
        console.error('[WorkflowStorage] addStep error:', err);
      }
      return steps;
    },

    /**
     * Inserts a new step at a specific index and adjusts index offsets.
     * @param {number} index - Index to insert the new step at (0-based)
     * @param {Object} step - The captured interaction event metadata
     * @returns {Promise<Array>} - The updated steps list
     */
    insertStep: async function(index, step) {
      const steps = await this.getSteps();
      if (index >= 0 && index <= steps.length) {
        steps.splice(index, 0, step);
        steps.forEach((s, idx) => {
          s.stepIndex = idx + 1;
        });
        try {
          await chrome.storage.local.set({ [STORAGE_KEYS.WORKFLOW_STEPS]: steps });
        } catch (err) {
          console.error('[WorkflowStorage] insertStep error:', err);
        }
      }
      return steps;
    },

    /**
     * Updates an existing step at the given index.
     * @param {number} index - Index of the step to update
     * @param {Object} updatedFields - Key-value map of updated properties
     * @returns {Promise<Array>}
     */
    updateStep: async function(index, updatedFields) {
      const steps = await this.getSteps();
      if (index >= 0 && index < steps.length) {
        steps[index] = { ...steps[index], ...updatedFields };
        try {
          await chrome.storage.local.set({ [STORAGE_KEYS.WORKFLOW_STEPS]: steps });
        } catch (err) {
          console.error('[WorkflowStorage] updateStep error:', err);
        }
      }
      return steps;
    },

    /**
     * Deletes a step at a specific index.
     * @param {number} index - Index of the step to remove
     * @returns {Promise<Array>}
     */
    deleteStep: async function(index) {
      const steps = await this.getSteps();
      if (index >= 0 && index < steps.length) {
        steps.splice(index, 1);
        steps.forEach((s, idx) => {
          s.stepIndex = idx + 1;
        });
        try {
          await chrome.storage.local.set({ [STORAGE_KEYS.WORKFLOW_STEPS]: steps });
        } catch (err) {
          console.error('[WorkflowStorage] deleteStep error:', err);
        }
      }
      return steps;
    },

    /**
     * Clears all stored session data.
     */
    clearAll: async function() {
      try {
        await chrome.storage.local.set({
          [STORAGE_KEYS.RECORDING_STATE]: 'idle',
          [STORAGE_KEYS.WORKFLOW_STEPS]: [],
          [STORAGE_KEYS.INSERT_AFTER_INDEX]: null,
          [STORAGE_KEYS.WORKFLOW_TITLE]: ''
        });
      } catch (err) {
        console.error('[WorkflowStorage] clearAll error:', err);
      }
    },

    /**
     * Gets the custom user workflow title.
     * @returns {Promise<string>}
     */
    getWorkflowTitle: async function() {
      try {
        const data = await chrome.storage.local.get(STORAGE_KEYS.WORKFLOW_TITLE);
        return data[STORAGE_KEYS.WORKFLOW_TITLE] || '';
      } catch (err) {
        console.error('[WorkflowStorage] getWorkflowTitle error:', err);
        return '';
      }
    },

    /**
     * Sets the custom user workflow title.
     * @param {string} title
     * @returns {Promise<void>}
     */
    setWorkflowTitle: async function(title) {
      try {
        await chrome.storage.local.set({ [STORAGE_KEYS.WORKFLOW_TITLE]: title });
      } catch (err) {
        console.error('[WorkflowStorage] setWorkflowTitle error:', err);
      }
    }
  };

  // Modern composable global exposure
  globalThis.WorkflowStorage = WorkflowStorage;
})();
