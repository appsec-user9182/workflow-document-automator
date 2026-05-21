/**
 * Content Script for Workflow Document Automator
 * Intercepts page events globally, resolves semantic interactive click targets,
 * prevents input race conditions using active-focus tracking, and captures text fields privately.
 */
(function() {
  // Guard against multiple injections
  if (window.hasWorkflowAutomatorInjected) return;
  window.hasWorkflowAutomatorInjected = true;

  console.log('[Workflow Automator] Polished content script loaded.');

  // Synchronous State Cache
  let isRecording = false;
  let activeInputEl = null;
  let activeInputInitialVal = '';

  // Synchronize recording state with local storage
  chrome.storage.local.get(['recordingState'], (result) => {
    isRecording = result.recordingState === 'recording';
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.recordingState) {
      isRecording = changes.recordingState.newValue === 'recording';
    }
  });

  // Composable visual highlight utility for baking red indicators onto screenshots
  function showTemporaryHighlight(type, target, event = null) {
    const el = document.createElement('div');
    el.className = 'workflow-automator-ignore';
    el.style.position = 'absolute';
    el.style.border = '4px solid #dc2626';
    el.style.boxSizing = 'border-box';
    el.style.pointerEvents = 'none';
    el.style.zIndex = '2147483647';
    el.style.boxShadow = '0 0 8px rgba(220, 38, 38, 0.4)';

    if (type === 'click') {
      const rect = target.getBoundingClientRect();
      let clickX = event ? event.pageX : 0;
      let clickY = event ? event.pageY : 0;

      // Fallback: If keyboard click or invalid coordinates, center on the element
      if (clickX === 0 && clickY === 0) {
        clickX = rect.left + window.scrollX + rect.width / 2;
        clickY = rect.top + window.scrollY + rect.height / 2;
      }

      el.style.left = `${clickX - 16}px`;
      el.style.top = `${clickY - 16}px`;
      el.style.width = '32px';
      el.style.height = '32px';
      el.style.borderRadius = '50%';
    } else if (type === 'input') {
      const rect = target.getBoundingClientRect();
      el.style.left = `${rect.left + window.scrollX - 4}px`;
      el.style.top = `${rect.top + window.scrollY - 4}px`;
      el.style.width = `${rect.width + 8}px`;
      el.style.height = `${rect.height + 8}px`;
      el.style.borderRadius = '8px';
    }

    document.body.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  // CSS Selector Builder: Generates unique, clean, and deterministic CSS selector path
  function buildCssSelector(element) {
    if (!(element instanceof Element)) return '';
    const path = [];
    let current = element;

    while (current && current.nodeType === Node.ELEMENT_NODE) {
      let selector = current.nodeName.toLowerCase();

      if (current.id) {
        selector += `#${CSS.escape(current.id)}`;
        path.unshift(selector);
        break;
      }

      if (current.className && typeof current.className === 'string') {
        const classes = current.className
          .trim()
          .split(/\s+/)
          .filter(c => c && !c.startsWith('is-') && !c.startsWith('active') && !c.startsWith('hover'));
        if (classes.length > 0) {
          selector += `.${classes.map(c => CSS.escape(c)).slice(0, 2).join('.')}`;
        }
      }

      const parent = current.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(
          s => s.nodeName.toLowerCase() === current.nodeName.toLowerCase()
        );
        if (siblings.length > 1) {
          selector += `:nth-of-type(${siblings.indexOf(current) + 1})`;
        }
      }

      path.unshift(selector);
      current = parent;
    }

    return path.slice(-4).join(' > '); // Limit selector depth to last 4 nodes for readability
  }

  // Helper to perform smart word-boundary truncations
  function truncateString(str, maxLength) {
    if (!str || str.length <= maxLength) return str;
    const truncated = str.substring(0, maxLength);
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > maxLength * 0.6) {
      return truncated.substring(0, lastSpace) + '...';
    }
    return truncated + '...';
  }

  // Traverses DOM upwards to find the true interactive container target
  function findSemanticClickTarget(element) {
    if (!element || element === document.body || element === document.documentElement) return element;
    
    let current = element;
    let depth = 0;
    let pointerFallback = null;
    
    while (current && current !== document.body && depth < 5) {
      const tagName = current.tagName.toLowerCase();
      const role = (current.getAttribute('role') || '').toLowerCase().trim();
      
      if (
        tagName === 'button' ||
        tagName === 'a' ||
        tagName === 'summary' ||
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        tagName === 'details' ||
        role === 'button' ||
        role === 'link' ||
        role === 'checkbox' ||
        role === 'tab' ||
        role === 'menuitem' ||
        current.hasAttribute('onclick')
      ) {
        return current;
      }
      
      if (!pointerFallback) {
        try {
          const cursor = window.getComputedStyle(current).cursor;
          if (cursor === 'pointer') {
            pointerFallback = current;
          }
        } catch (e) {
          // Safe check fallback for stylesheet query limits
        }
      }
      
      current = current.parentElement;
      depth++;
    }
    
    return pointerFallback || element;
  }

  // Helper to deduplicate repeated adjacent words or sub-phrases (e.g. "Model Model" -> "Model")
  function deduplicateConsecutivePhrases(str) {
    if (!str) return '';
    let text = str.replace(/\s+/g, ' ').trim();
    const words = text.split(' ');
    let i = 0;
    while (i < words.length) {
      let deduped = false;
      for (let len = Math.floor((words.length - i) / 2); len >= 1; len--) {
        const firstPattern = words.slice(i, i + len).join(' ').toLowerCase();
        const secondPattern = words.slice(i + len, i + 2 * len).join(' ').toLowerCase();
        if (firstPattern === secondPattern) {
          words.splice(i + len, len);
          deduped = true;
          break;
        }
      }
      if (!deduped) {
        i++;
      }
    }
    return words.join(' ');
  }

  // Extracts user-friendly visual labels safely
  function getElementFriendlyName(element) {
    if (!element) return 'element';
    const tagName = element.tagName.toLowerCase();

    // 1. Text input placeholders and form labels
    if (tagName === 'input' || tagName === 'textarea') {
      if (element.placeholder) return `"${truncateString(deduplicateConsecutivePhrases(element.placeholder), 30)}"`;
      if (element.id) {
        try {
          const label = document.querySelector(`label[for="${CSS.escape(element.id)}"]`);
          if (label && label.textContent) return `"${truncateString(deduplicateConsecutivePhrases(label.textContent), 30)}"`;
        } catch (e) {
          // Safe selector escape fallback
        }
      }
      if (element.name) return `[name="${truncateString(deduplicateConsecutivePhrases(element.name), 30)}"]`;
      if (element.ariaLabel) return `"${truncateString(deduplicateConsecutivePhrases(element.ariaLabel), 30)}"`;
      return element.type || 'input';
    }

    // Helper to get text recursively and join with spaces (avoids text squashing)
    function getElementText(el) {
      if (!el) return '';
      const childNodes = el.childNodes;
      if (childNodes.length === 0) {
        return el.textContent || '';
      }
      const parts = [];
      for (let i = 0; i < childNodes.length; i++) {
        const node = childNodes[i];
        if (node.nodeType === Node.TEXT_NODE) {
          const val = node.nodeValue.trim();
          if (val) parts.push(val);
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          const tag = node.tagName.toLowerCase();
          if (tag !== 'script' && tag !== 'style' && tag !== 'svg') {
            const val = getElementText(node).trim();
            if (val) parts.push(val);
          }
        }
      }
      return parts.join(' ');
    }

    // 2. Main element text check
    let text = deduplicateConsecutivePhrases(getElementText(element));
    if (text) {
      return `"${truncateString(text, 35)}"`;
    }

    // 3. Alt metadata for visually-labelled icons/images
    if (tagName === 'img' && element.alt) return `image "${truncateString(deduplicateConsecutivePhrases(element.alt), 30)}"`;
    
    let label = element.getAttribute('aria-label') || element.getAttribute('title');
    if (!label) {
      const img = element.querySelector('img[alt]');
      if (img && img.alt) {
        label = img.alt;
      }
    }
    if (!label) {
      const svg = element.querySelector('svg title');
      if (svg && svg.textContent) {
        label = svg.textContent;
      }
    }
    if (label) {
      return `"${truncateString(deduplicateConsecutivePhrases(label), 30)}"`;
    }

    // 4. Empty element fallback: scan parent/ancestor text up to 3 levels
    let current = element.parentElement;
    let depth = 0;
    while (current && current !== document.body && depth < 3) {
      let ancestorText = deduplicateConsecutivePhrases(getElementText(current));
      if (ancestorText) {
        return `"${truncateString(ancestorText, 35)}"`;
      }
      current = current.parentElement;
      depth++;
    }
    
    // Class name fallback
    if (element.className && typeof element.className === 'string') {
      const classes = element.className.trim().split(/\s+/)[0];
      if (classes) return `.${classes.substring(0, 30)}`;
    }
    
    return tagName;
  }

  // Records changes to inputs programmatically
  async function recordInputChange(element) {
    const tagName = element.tagName.toLowerCase();
    if (element.type === 'password') return; // Strict privacy safety

    const selector = buildCssSelector(element);
    const friendlyName = getElementFriendlyName(element);
    let value = element.value;

    // Mask potential credit cards (13-16 digits) or SSNs (9 digits) for dynamic data leakage prevention
    if (typeof value === 'string') {
      const cleaned = value.replace(/[-\s]/g, '');
      if (/^\d{13,16}$/.test(cleaned)) {
        value = '••••-••••-••••-' + cleaned.slice(-4);
      } else if (/^\d{9}$/.test(cleaned)) {
        value = '•••-••-••••';
      }
    }

    if (value && value.length > 100) {
      value = value.substring(0, 97) + '...';
    }

    let description = '';
    if (tagName === 'select') {
      const selectedOption = element.options[element.selectedIndex]?.text || '';
      description = `Selected option "${selectedOption.substring(0, 50)}" from dropdown ${friendlyName}`;
    } else if (element.type === 'checkbox') {
      description = `${element.checked ? 'Checked' : 'Unchecked'} ${friendlyName}`;
    } else if (element.type === 'radio') {
      if (!element.checked) return;
      description = `Selected radio option ${friendlyName}`;
    } else {
      if (!value) return; // Skip empty inputs
      description = `Typed "${value}" into input field ${friendlyName}`;
    }

    const rect = element.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const payload = {
      actionType: 'input',
      elementTag: tagName,
      elementSelector: selector,
      elementFriendlyName: friendlyName,
      description: description,
      value: value,
      url: window.location.href.substring(0, 2048),
      title: document.title.substring(0, 200),
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      viewportWidth,
      viewportHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      targetRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height
      },
      timestamp: Date.now()
    };

    showTemporaryHighlight('input', element);

    if (window.WorkflowMessaging) {
      await window.WorkflowMessaging.sendToBackground(
        window.WorkflowMessaging.Types.INTERACTION_EVENT,
        payload
      );
    }
  }

  // Flushes any uncommitted text changes before recording new actions
  async function flushUncommittedInputs() {
    if (!activeInputEl) return;
    try {
      const currentVal = activeInputEl.value;
      if (currentVal !== activeInputInitialVal) {
        await recordInputChange(activeInputEl);
      }
    } catch (e) {
      // Catch possible detached DOM reference states safely
    } finally {
      activeInputEl = null;
      activeInputInitialVal = '';
    }
  }

  // Active Focus Trackers to preserve key values synchronously
  window.addEventListener('focus', async (event) => {
    if (!isRecording) return;

    const target = event.target;
    const tagName = target.tagName.toLowerCase();
    
    if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
      if (target.type === 'password') return;
      
      if (activeInputEl && activeInputEl !== target) {
        await flushUncommittedInputs();
      }

      activeInputEl = target;
      activeInputInitialVal = target.value;
    }
  }, true);

  window.addEventListener('blur', async (event) => {
    if (!isRecording) return;
    
    if (activeInputEl === event.target) {
      await flushUncommittedInputs();
    }
  }, true);

  // Intercept Click events
  window.addEventListener('click', async (event) => {
    if (!isRecording) return;

    // Ignore clicks inside elements marked as ignored
    const initialTarget = event.target;
    if (initialTarget.closest('.workflow-automator-ignore')) return;

    // Flush active input changes before logging the click
    await flushUncommittedInputs();

    const target = findSemanticClickTarget(initialTarget);
    const selector = buildCssSelector(target);
    const friendlyName = getElementFriendlyName(target);
    const rect = target.getBoundingClientRect();

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Center coordinate fallback for keyboard clicks
    let clientX = event.clientX;
    let clientY = event.clientY;
    if (clientX === 0 && clientY === 0) {
      clientX = rect.left + rect.width / 2;
      clientY = rect.top + rect.height / 2;
    }

    const payload = {
      actionType: 'click',
      elementTag: target.tagName.toLowerCase(),
      elementSelector: selector,
      elementFriendlyName: friendlyName,
      description: friendlyName.startsWith('"') ? `Clicked ${friendlyName}` : (friendlyName.startsWith('.') ? `Clicked element ${friendlyName}` : `Clicked ${friendlyName}`),
      url: window.location.href.substring(0, 2048),
      title: document.title.substring(0, 200),
      clientX: clientX,
      clientY: clientY,
      viewportWidth,
      viewportHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      targetRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height
      },
      timestamp: Date.now()
    };

    showTemporaryHighlight('click', target, event);

    if (window.WorkflowMessaging) {
      await window.WorkflowMessaging.sendToBackground(
        window.WorkflowMessaging.Types.INTERACTION_EVENT,
        payload
      );
    }
  }, true);

  // Flush remaining uncommitted inputs before page unloads
  window.addEventListener('beforeunload', () => {
    if (isRecording && activeInputEl) {
      const val = activeInputEl.value;
      if (val !== activeInputInitialVal) {
        recordInputChange(activeInputEl); // Sync fire-and-forget before page unloads
      }
    }
  });
})();
