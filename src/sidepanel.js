/**
 * Curation Dashboard Controller for Workflow Side Panel
 * Handles real-time state synchronization, interactive timeline rendering,
 * and deterministic file generation for local exports.
 */
document.addEventListener('DOMContentLoaded', async () => {
  // Bind UI Elements
  const btnToggleRecord = document.getElementById('btn-toggle-record');
  const recordBtnLabel = document.getElementById('record-btn-label');
  const btnClear = document.getElementById('btn-clear');
  const btnExportMarkdown = document.getElementById('btn-export-markdown');
  const btnExportPdf = document.getElementById('btn-export-pdf');
  
  const statusPulse = document.getElementById('status-pulse');
  const statusText = document.getElementById('status-text');
  
  const welcomeView = document.getElementById('welcome-view');
  const stepsTimeline = document.getElementById('steps-timeline');
  const stepsTimelineWrapper = document.getElementById('steps-timeline-wrapper');
  const workflowTitleInput = document.getElementById('workflow-title-input');
  const exportTray = document.getElementById('export-tray');

  // Initialize UI state
  await syncDashboardState();

  // Reactive listener: Repopulate dashboard when storage changes (new steps captured, state toggled, index inserted)
  chrome.storage.onChanged.addListener(async (changes) => {
    if (changes.recordingState || changes.workflowSteps || changes.insertAfterIndex || changes.workflowTitle) {
      await syncDashboardState();
    }
  });

  // Bind title card input changes to local storage
  workflowTitleInput.addEventListener('input', debounce(async () => {
    await WorkflowStorage.setWorkflowTitle(workflowTitleInput.value);
  }, 400));

  // Toggle Recording State
  btnToggleRecord.addEventListener('click', async () => {
    const currentState = await WorkflowStorage.getRecordingState();
    const insertAfterIndex = await WorkflowStorage.getInsertAfterIndex();

    if (insertAfterIndex !== null) {
      // Transition: Inserting -> Idle
      setButtonLoading(true);
      await WorkflowMessaging.sendToBackground(WorkflowMessaging.Types.STOP_RECORDING);
    } else if (currentState === 'idle') {
      // Transition: Idle -> Recording
      setButtonLoading(true);
      const steps = await WorkflowStorage.getSteps();
      await WorkflowMessaging.sendToBackground(WorkflowMessaging.Types.START_RECORDING, { resume: steps.length > 0 });
    } else {
      // Transition: Recording -> Idle
      setButtonLoading(true);
      await WorkflowMessaging.sendToBackground(WorkflowMessaging.Types.STOP_RECORDING);
    }
  });

  // Clear All Steps
  btnClear.addEventListener('click', async () => {
    if (confirm('Are you sure you want to clear all captured workflow steps? This cannot be undone.')) {
      await WorkflowMessaging.sendToBackground(WorkflowMessaging.Types.CLEAR_STEPS);
    }
  });

  // Export to Markdown
  btnExportMarkdown.addEventListener('click', async () => {
    const steps = await WorkflowStorage.getSteps();
    if (steps.length === 0) {
      alert('No steps to export. Record a workflow first!');
      return;
    }
    
    // Deterministic Markdown Builder
    const workflowTitle = await WorkflowStorage.getWorkflowTitle() || steps[0].description || 'Recorded Process';
    const startingUrl = cleanUrl(steps[0].url);

    let markdown = `# ${workflowTitle}\n\n`;
    markdown += `*Generated locally on ${new Date().toLocaleDateString()} using Workflow Document Automator.*\n`;
    if (startingUrl) {
      markdown += `*Starting URL: [${startingUrl}](${startingUrl})*\n\n`;
    }
    markdown += `---\n\n`;

    steps.forEach((step, idx) => {
      markdown += `## Step ${idx + 1}: ${step.description}\n\n`;
      markdown += `* **Action Type**: \`${step.actionType.toUpperCase()}\`\n`;
      markdown += `* **Page Title**: *${step.title}*\n\n`;
      
      // Labeled placeholder for wiki insertion
      markdown += `<!-- SCREENSHOT PLACEHOLDER - Insert step-${idx + 1}.png here -->\n`;
      markdown += `![Step ${idx + 1} Visual Highlight](step-${idx + 1}.png)\n\n`;
      markdown += `---\n\n`;
    });

    // Create file blob locally and trigger browser download
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `workflow-guide-${Date.now()}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  });

  // Export to PDF (Native High-Fidelity Print Compilation Heuristic)
  btnExportPdf.addEventListener('click', async () => {
    const steps = await WorkflowStorage.getSteps();
    if (steps.length === 0) {
      alert('No steps to export. Record a workflow first!');
      return;
    }

    // Open a temporary blank window for print rendering
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Pop-up blocked! Please allow pop-ups to export as PDF.');
      return;
    }

    const workflowTitle = await WorkflowStorage.getWorkflowTitle() || 'Workflow Manual';
    const startingUrl = cleanUrl(steps[0].url);

    // Compile a beautiful, standalone HTML document optimized for PDF printing
    let html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>${escapeHtml(workflowTitle)}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Georgia:ital,wght@0,400;0,700;1,400&display=swap');
          
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          
          body {
            font-family: 'Inter', -apple-system, sans-serif;
            background-color: #fdfcfb;
            color: #2c2520;
            padding: 40px 20px;
            max-width: 850px;
            margin: 0 auto;
            line-height: 1.6;
          }
          
          h1 {
            font-family: 'Georgia', serif;
            font-size: 32px;
            font-weight: 700;
            color: #2c2520;
            margin-bottom: 6px;
            letter-spacing: -0.02em;
          }
          
          .doc-meta {
            font-family: 'Inter', sans-serif;
            font-size: 13px;
            color: #7c7267;
            border-bottom: 1px solid #eadecf;
            padding-bottom: 20px;
            margin-bottom: 40px;
          }
          
          .doc-meta a {
            color: #8b5a2b;
            text-decoration: none;
            font-weight: 500;
          }
          
          .doc-meta a:hover {
            text-decoration: underline;
          }
          
          .step-section {
            margin-bottom: 50px;
            page-break-inside: avoid;
            border: 1px solid #eadecf;
            border-radius: 12px;
            padding: 24px;
            background: #ffffff;
            box-shadow: 0 4px 12px rgba(139, 92, 26, 0.02);
          }
          
          .step-header {
            display: flex;
            align-items: baseline;
            gap: 12px;
            margin-bottom: 20px;
          }
          
          .step-num {
            font-family: 'Georgia', serif;
            font-size: 20px;
            font-weight: 700;
            color: #8b5a2b;
            border-bottom: 2px solid #eadecf;
            padding-bottom: 1px;
            white-space: nowrap;
          }
          
          .step-desc {
            font-family: 'Inter', sans-serif;
            font-size: 16px;
            font-weight: 600;
            color: #2c2520;
          }
          
          .screenshot-frame {
            position: relative;
            display: inline-block;
            width: 100%;
            border-radius: 8px;
            border: 1px solid #eadecf;
            overflow: hidden;
            line-height: 0;
            background: #000000;
            box-shadow: 0 4px 10px rgba(45, 38, 33, 0.04);
          }
          
          .screenshot-img {
            width: 100%;
            height: auto;
            display: block;
          }
          
          @media print {
            body {
              background-color: #ffffff;
              padding: 20px 0;
            }
            .step-section {
              page-break-inside: avoid;
              margin-bottom: 30px;
              box-shadow: none;
              border: 1px solid #eadecf;
            }
          }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(workflowTitle)}</h1>
        <div class="doc-meta">
          Compiled locally using <strong>Workflow Document Automator</strong> on ${new Date().toLocaleDateString()}<br>
          Starting Point: <a href="${escapeHtml(startingUrl)}" target="_blank">${escapeHtml(startingUrl)}</a>
        </div>
    `;

    steps.forEach((step, idx) => {
      html += `
        <div class="step-section">
          <div class="step-header">
            <span class="step-num">Step ${idx + 1}</span>
            <span class="step-desc">${escapeHtml(step.description)}</span>
          </div>
          <div class="screenshot-frame">
            <img class="screenshot-img" src="${escapeHtml(step.screenshot)}" alt="Step ${idx + 1} Image">
          </div>
        </div>
      `;
    });

    html += `
      </body>
      </html>
    `;

    // Write content, wait briefly for base64 images to compile in memory, and trigger native save dialog
    printWindow.document.write(html);
    printWindow.document.close();

    // Give images a small window to initialize before starting printing
    setTimeout(() => {
      printWindow.print();
    }, 500);
  });

  /**
   * Synchronises visual state of the console and timeline components
   */
  async function syncDashboardState() {
    const recordingState = await WorkflowStorage.getRecordingState();
    const steps = await WorkflowStorage.getSteps();
    const insertAfterIndex = await WorkflowStorage.getInsertAfterIndex();

    // Update Console Action controls
    setButtonLoading(false);

    if (insertAfterIndex !== null) {
      btnToggleRecord.className = 'btn btn-primary inserting';
      recordBtnLabel.textContent = 'Done Inserting';
      btnToggleRecord.querySelector('.btn-icon').textContent = '⏹️';
      
      statusPulse.className = 'status-pulse inserting';
      if (insertAfterIndex === -1) {
        statusText.textContent = 'Inserting at start...';
      } else {
        statusText.textContent = `Inserting after Step ${insertAfterIndex + 1}...`;
      }
    } else if (recordingState === 'recording') {
      btnToggleRecord.className = 'btn btn-primary recording';
      recordBtnLabel.textContent = 'Stop Recording';
      btnToggleRecord.querySelector('.btn-icon').textContent = '⏹️';
      
      statusPulse.className = 'status-pulse recording';
      statusText.textContent = 'Recording Active...';
    } else {
      btnToggleRecord.className = 'btn btn-primary';
      recordBtnLabel.textContent = 'Record Workflow';
      btnToggleRecord.querySelector('.btn-icon').textContent = '⏺';
      
      statusPulse.className = 'status-pulse';
      statusText.textContent = 'System Idle';
    }

    // Update Timeline List view
    if (steps.length === 0) {
      welcomeView.style.display = 'flex';
      stepsTimelineWrapper.style.display = 'none';
      exportTray.style.display = 'none';
    } else {
      welcomeView.style.display = 'none';
      stepsTimelineWrapper.style.display = 'block';
      exportTray.style.display = 'block';

      // Smart default title generation and input synchronisation
      let title = await WorkflowStorage.getWorkflowTitle();
      if (!title && steps.length > 0) {
        let baseTitle = steps[0].title || 'Workflow';
        const dashIdx = baseTitle.indexOf(' - ');
        if (dashIdx !== -1) {
          baseTitle = baseTitle.substring(0, dashIdx);
        }
        title = `${baseTitle} Guide`;
        await WorkflowStorage.setWorkflowTitle(title);
      }

      if (document.activeElement !== workflowTitleInput) {
        workflowTitleInput.value = title;
      }

      // Clear list before re-rendering
      stepsTimeline.innerHTML = '';

      // Append first insert divider (at start, index = -1)
      stepsTimeline.appendChild(renderInsertDivider(-1));

      if (insertAfterIndex === -1) {
        stepsTimeline.appendChild(renderInsertingFocusBar());
      }

      steps.forEach((step, index) => {
        const card = renderStepCard(step, index);
        stepsTimeline.appendChild(card);

        if (insertAfterIndex === index) {
          stepsTimeline.appendChild(renderInsertingFocusBar());
        }

        // Append subsequent insert dividers after each step
        stepsTimeline.appendChild(renderInsertDivider(index));
      });
    }
  }

  /**
   * Generates a step card DOM structure with inline description editing.
   */
  function renderStepCard(step, index) {
    const card = document.createElement('article');
    card.className = 'step-card';
    
    const safeActionType = step.actionType === 'input' ? 'input' : 'click';
    card.innerHTML = `
      <div class="step-header">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span class="step-badge">${index + 1}</span>
          <span class="step-type-pill ${safeActionType}">${safeActionType}</span>
        </div>
        <button class="btn-delete-step" title="Delete this step">🗑️ Delete Step</button>
      </div>

      <div class="step-edit-form">
        <input type="text" class="step-input-title" value="${escapeHtml(step.description)}" placeholder="Provide a brief explanation...">
      </div>

      <div class="step-screenshot-container">
        <img class="step-screenshot-img" src="${escapeHtml(step.screenshot)}" alt="Step ${index + 1} preview">
      </div>

      <div class="step-meta-code">
        Selector: ${escapeHtml(step.elementSelector)}
      </div>
    `;

    // Wire-up description changes back to local storage (Persistent edits)
    const titleInput = card.querySelector('.step-input-title');
    titleInput.addEventListener('input', debounce(async () => {
      await WorkflowStorage.updateStep(index, { description: titleInput.value });
    }, 400));

    // Wire-up step deletion
    const deleteBtn = card.querySelector('.btn-delete-step');
    deleteBtn.addEventListener('click', async () => {
      await WorkflowStorage.deleteStep(index);
    });

    return card;
  }

  /**
   * Renders an interactive timeline insert divider button.
   */
  function renderInsertDivider(index) {
    const div = document.createElement('div');
    div.className = 'insert-timeline-divider';
    div.innerHTML = `
      <button class="btn-insert-here" data-index="${index}">
        ➕ Insert Steps Here
      </button>
    `;
    const btn = div.querySelector('.btn-insert-here');
    btn.addEventListener('click', async () => {
      setButtonLoading(true);
      await WorkflowStorage.setInsertAfterIndex(index);
      await WorkflowStorage.setRecordingState('recording');
      await WorkflowMessaging.sendToBackground(WorkflowMessaging.Types.START_RECORDING, { resume: true });
    });
    return div;
  }

  /**
   * Renders the dynamic active insertion pointer focus bar.
   */
  function renderInsertingFocusBar() {
    const bar = document.createElement('div');
    bar.className = 'inserting-focus-bar';
    bar.textContent = '📥 Record clicks/inputs on your page to insert them here...';
    return bar;
  }

  function setButtonLoading(isLoading) {
    btnToggleRecord.disabled = isLoading;
    btnToggleRecord.style.opacity = isLoading ? '0.7' : '1';
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  function cleanUrl(urlStr) {
    if (!urlStr) return '';
    try {
      const url = new URL(urlStr);
      const searchParams = new URLSearchParams(url.search);
      const paramsToClean = [];
      for (const key of searchParams.keys()) {
        if (key.startsWith('utm_') || ['zx', 'fbclid', 'gclid', 'pli'].includes(key.toLowerCase())) {
          paramsToClean.push(key);
        }
      }
      paramsToClean.forEach(param => searchParams.delete(param));
      url.search = searchParams.toString();
      return url.toString();
    } catch (e) {
      return urlStr;
    }
  }
});
