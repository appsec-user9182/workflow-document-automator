# Memory: Workflow Document Automator

This file tracks architectural patterns, heuristics, resolved technical bugs, and feedback-driven adjustments to ensure continuous learning and execution quality across development cycles.

---

## 1. Project Directives & Constraints

*   **100% Offline / Local-first**: Absolute privacy. No network requests to external servers. All data saved inside standard extension storage.
*   **Target Format**: Visual PDF guides and clean structural Markdown summaries.
*   **Screenshot Heuristic**: Tab screenshots are captured upon interactions, with coordinates highlighted using canvas-drawn red overlays.
*   **Deterministic vs. Non-Deterministic**: Ensure that every repeatable, structured operation (e.g., selector tracking, canvas overlays, and formatting exports) is executed by highly robust, deterministic scripts. Reserve AI strictly for high-level user assistance or judgment tasks (such as optional semantic step summaries).
*   **Composability**: Avoid duplicate logic across extension contexts (Service Worker, Side Panel, Content Scripts). Common utilities (like message parsing, canvas manipulation, and storage wrappers) must be modularized into shared, composable helper scripts.

---

## 2. Technical Heuristics & Decision Records

### A. Element Interaction Tracking (Deterministic)
*   **Clicks**: Capture clicked element tags (`button`, `a`, `input`, etc.), inner text, CSS selectors (combining IDs, classes, and tag hierarchies), viewport coordinates, and bounding boxes.
*   **Semantic Container Traversal**: Added parent traversing up to 5 levels (`findSemanticClickTarget`) to trace low-level nested clicks (e.g. SVG path, span, inner icon) back to their true semantic trigger element (e.g. `<button>`, `<a>`, `[role="button"]`), yielding much cleaner, descriptive action guides.
*   **Text Inputs**: Capture value changes using a combination of focus tracking and active change validation, rather than continuous keypress.
*   **Proactive Focus-Flush Synchronization**: To resolve race conditions where users type and immediately click an interactive element without manually blurring the input, the content script logs the active input element and its initial state. Any click or page-navigation instantly flushes any uncommitted input changes first, preserving perfect chronological step ordering.
*   **Zero-Reload Dynamic Script Injection**: Programmatically injects content scripts (`chrome.scripting.executeScript`) into active browser tabs the moment recording is toggled. This guarantees immediate tracking on any pre-loaded web pages without requiring manual refreshes.

### B. Screenshot Capture Mechanism
*   **API choice**: Use `chrome.tabs.captureVisibleTab`.
*   **Coordinate mapping**: Scale clicked viewport coordinates (`clientX`, `clientY`) relative to the tab's viewport width and height to correctly superimpose red target highlights over screenshots.

### C. Build & Support Scripting (Deterministic Tooling)
*   **Icon Generation**: Instead of relying on manual image assets or asset creation tools, we will write a deterministic Node-based or HTML Canvas-based helper script to output pixel-perfect, local PNG/SVG icons automatically when required.
*   **Mock Verification Site**: We will build a offline HTML test target page (`test/mock-app.html`) containing complex form components and dropdowns to deterministically verify tracking heuristics without relying on external websites.

---

## 3. Changelog & Project History

*   **2026-05-19 (Current)**: Formulated project core vision, MVP architecture, and integrated user-driven core principles:
    *   **Deterministic Operations**: Codified a strong preference for pure-scripting routines over AI interpretations for structural and visual elements.
    *   **Composability**: Mandated shared utilities to eliminate duplicate logic between Content Scripts, Service Worker, and the Side Panel UI.
    *   **Tooling**: Added deterministic verification tooling (mock testing app) and icon generation scripts to the roadmap.
    *   **Upgraded to Multi-Website Robust Tracking Engine**: Added dynamic script injection, semantic element traversal, and focus-flush synchronization to support seamless recording on arbitrary complex pages (like React apps or enterprise dashboards).
    *   **Polished Aesthetic & High-Fidelity Manual Curation**:
        *   **Cozy Editorial Aesthetics**: Shifted visual styling of dashboard and exported manuals to a premium light paper "coffee-shop" theme using Inter, Georgia serif headers, cream paper tones (`#fdfcfb`), and espresso accents (`#8b5a2b`).
        *   **Print Target Fidelity Optimization & Scroll-Immunity**: Resolved PDF print clipping and overlay invisibility. Discovered that absolute positioning math for CSS circle overlays was highly sensitive to viewport scroll shifts and tabbing blurs during background screenshots. Stripped the redundant CSS circle overlays (`.click-target-marker` and `.highlight-target`) entirely from both step cards and the PDF compiler. Now, we rely exclusively on our robust, baked-in visual highlights painted directly on the DOM (red circles for clicks, rounded red rectangles for inputs). This visually distinguishes clicks from inputs, eliminates double-circles, and guarantees 100% accurate alignment on scrolled layouts.
        *   **Clean Manual Export Heuristic**: Excluded URLs and CSS Selector parameters from step sections inside the PDF manuals (keeping them in the raw Markdown export for LLM data ingestion).
        *   **Timeline Splicing Fix ("Insert Steps" Mode)**: Discovered that clicking `➕ Insert Steps Here` originally reset the captured steps because the background service-worker intercepted the `START_RECORDING` event and always called `startNewRecording()` (which cleared local storage). Resolved this by introducing a conditional `{ resume: true }` parameter in the payload, allowing seamless timeline insertion and appending without data loss. Labeled trash controls as `🗑️ Delete Step`.
