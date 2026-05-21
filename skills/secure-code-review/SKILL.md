---
name: secure-code-review
description: Professional secure code review guidelines for Manifest V3 Chrome Extensions and modern web applications, focusing on context-isolated DOM security, injection prevention, and least privilege.
---

# Secure Code Review Skill Guide (Manifest V3 & Extensions)

This guide serves as a professional security blueprint for auditing, hardening, and reviewing Manifest V3 Chrome Extensions and client-side web applications. Use this checklist during every development cycle to identify, isolate, and remediate vulnerabilities before deployment.

---

## 🛡️ Core Security Domains

### 1. Principle of Least Privilege (Permissions Audit)
Chrome extensions are powerful entities. Overprivileged extensions represent an unnecessary attack surface and face strict Chrome Web Store review hurdles.
*   **Audit Steps**:
    *   Scrub `permissions` inside `manifest.json`. Remove any permission not actively utilized by service workers or side panels (e.g., `offscreen`, `webRequest`).
    *   Avoid using wildcards `*` or broad `<all_urls>` host permissions unless the extension explicitly operates on arbitrary, user-defined pages. If restricted to specific domains, hardcode matching patterns.
    *   Prefer dynamic script injection via `scripting` or temporary runtime permissions over long-term active host permissions where appropriate.

### 2. Cross-Site Scripting (XSS) Prevention in Templating
Stored XSS inside curation dashboards, popup frames, or side panels is a common threat vector. When an extension displays data captured from a potentially untrusted third-party webpage, that data MUST be treated as an injection vector.
*   **Audit Steps**:
    *   **NEVER** directly interpolate raw variables into `innerHTML`, `outerHTML`, or `document.write` targets.
    *   Always pass dynamic text through a robust HTML escaping function that filters characters like `&`, `<`, `>`, `"`, and `'`.
    *   **Attribute Breakout Guard**: Ensure that Base64 media data, URL inputs, or selectors injected into attribute quotes (e.g., `<img src="${url}">`) are fully escaped to prevent a payload from using double-quotes to break out of the attribute and register arbitrary handlers (like `onerror="alert(1)"`).
    *   **Strict Whitelisting**: If a variable is supposed to represent a structural type (e.g., action type, tag name, status code), validate it against a hardcoded whitelist (e.g. `=== 'input' ? 'input' : 'click'`) rather than trusting storage data.

### 3. Safe Cross-Context Messaging Integrity
Chrome extensions rely on post-message systems (`chrome.runtime.sendMessage` and `chrome.tabs.sendMessage`) to coordinate between Content Scripts, Service Workers, and Dashboards.
*   **Audit Steps**:
    *   Treat all incoming `payload` parameters inside `chrome.runtime.onMessage.addListener` as untrusted user input.
    *   Perform structural and type verification on incoming messages before executing operations in the privileged Service Worker context.
    *   Ensure the extension does not declare `externally_connectable` unless it strictly intends to receive requests from specific, authenticated external websites.

### 4. DOM Traversal & Infinite Loop Safety
Content scripts traversing the DOM (e.g., finding parents or ancestors) can encounter dynamic, complex page structures that may trigger infinite loops or severe memory exhaustion.
*   **Audit Steps**:
    *   Apply hard boundaries on ancestor traversal (e.g., maximum depth limit of 5 levels).
    *   Verify that parent traversal stops immediately if it encounters `document.body` or `document.documentElement` to prevent crawling out of the document bounds.
    *   Safely check styling computations (`window.getComputedStyle`) inside `try-catch` blocks, as certain websites block style queries on dynamic/cross-origin frames.

### 5. Local Storage Privacy & Cryptographic Boundaries
Extension storage (`chrome.storage.local`) is local to the user's browser profile, but it is not inherently encrypted on disk against physical machine access.
*   **Audit Steps**:
    *   Ensure that no sensitive user credentials (like raw passwords, API keys, or access tokens) are stored in plaintext in local storage.
    *   Implement immediate filters to strip out input fields of type `"password"` before sending values to background storage logs.
    *   Maintain absolute local-first security. Block all outgoing network calls (no dynamic telemetry, external web fonts, or remote trackers) to ensure total privacy.
