# Workflow Document Automator

## Human Written Section

### Overview
This is a completely offline, local Manifest V3 Chrome Extension designed to automatically capture workflows from your browser interactions and export them into PDF or .md files.

The goal of this extension is to turn your clicking and typing heavy workflows into readable documentation. This was inspired by the fact that even when working for multi-billion dollar companies, you still need to document your processes and workflows with screenshots (looking at you ISO 27001 audit certification). Or when navigating terribly designed user interfaces of multi-million dollar enterprise security tools so that your peers can be a little less miserable navigating the same tools (looking at you CrowdStrike). Plus, you can throw the PDF and/or .md files at an LLM of your choice to evaluate certain workflows or identify bottlenecks.

This extension was mostly "vibecoded" in the sense that it was done exclusively through conversations within Google Antigravity 2.0 with intentional architecture and design decisions that I would want my development team to follow by taking advantage of architecture guidelines stored in an MEMORY.md file, using composable skills, and running the whole process in a sandbox to see what kind of limitations the tool would face. Additional details below.

### Thoughts
This was an exercise of using the newly released (as of 5/19/2026) Google Antigravity 2.0 that gave any user free access to their also newly released Gemini 3.5 Flash model. Yes, I'm well aware of the intentional differentiation of products as Google also has an Antigravity IDE and an Antigravity CLI tool as well. Whether you like it or not, this is already the direction the industry is moving towards. I don't personally intend on working this way in terms of producing code exclusively on products like Antigravity 2.0 which is essentially only conversation-based. However, if the industry decides that this is the way forward for the vast majority, I would very much like to know how my future clients work with AI tools so that **I** know how to better secure these kinds of workflows.

I think any cybersecurity professional should do all the "hype" AI-related things that are going on right now so that you are informed about how these products and tools work. Who knows, maybe your employer will mandate that these kinds of tools be used in your work environment, so it's worth having the perspective of what it's like to use these as a user rather than trying to secure them exclusively as a deployer.

After creating this Chrome extension my current usage for  Gemini 3.5 Flash is sitting at 40% with the refresh coming in a little over 6 days. More thoughts for another time, but I can definitely see this as Google's strategy to play catch up. We'll see how successful they are.
    - EDIT (5/20/2026): Usage limit has been reset back to 100% when I opened up Antigravity again this morning. Within 24 hours, Google has generously reset usage limit for Gemini 3.5 Flash.

One of the most interesting observations I made about Gemini 3.5 Flash was its ability to self-improve. On its own, the self improvement was mediocre at best; however, with a little bit of guidance such as providing it specific prompts, writing out specific architecture decisions and goals in its MEMORY.md, and intentionally designing its own export artifacts to include certain kinds of metadata, the model improved significantly after just providing it data of three test recording sessions on real websites.

### Architecture Decisions
As I mentioned in the overview section, though this extension was coded exclusively through Antigravity's chat-based interface, I wanted to guide Gemini 3.5 Flash to be more focused by asking it to create a MEMORY.md file so that every plan and decision would be based on the following principles:
    - deterministic vs. non-deterministic: When something is deterministic in terms of programming, if given the same input, it will produce the same output while following the same steps to execute that process. having the model run code saved as scripts whenever possible rather than allowing the model to interpret how to do certain things not only saves tokens most of the time but allows for predictable behavior that can be later improved
    - composable skills: A "SKILL.md" file has now, for better or worse, become one of the de facto standards for the way an AI agent can reuse specific knowledge on demand. For a skill to be composable (a term borrowed from traditional software), the skill can be combined with other skills to accomplish an otherwise complex task that a single skill wouldn't do as effectively. So for this project, I had Gemini 3.5 Flash include the modern web guidance and chrome developer set of skills as well as creating skills for secure code review and code refactoring.

From a security standpoint, I thought it would be interesting to sandbox the entire project to be as limiting as possible given the standard settings that Antigravity provides. So it's not perfect, but it's still probably too cumbersome for most developers to be using it. However, I wanted to test what the experience would be like before implementing custom security controls. Here's a short list of what went into it:
    - all terminal commands required review
    - any files accessed outside the working folder required review
    - skills were only able to be invoked by the user
    - every plan before implementation required review before proceeding
    - no external dependencies or resources were allowed to be accessed
    - internet search was okay

In terms of the security features that the model decided to create, they are not perfect, good enough for the scope of this project, and another area of improvement. For one, the pattern recognition in the PII detection misses partial entries, can produce false negatives for fields that happen to contain 13-16 digits, and only catches values with all spaces and/or hyphens stripped with no surrounding context. Only text metadata gets scrubbed somewhat but screenshots do not get sanitized at all. chrome.storage.local is unencrypted. window.open has the possibility of unsantized content slipping through and allowing the print window to be an execution context. There's more, but this is a decent.

### Whoa, this is kinda useful! Can I use it?
I wouldn't if I were you, but no one's stopping you. Keep in mind that I've done very little to change what Antigravity 2.0 produced, so use at your own risk (if you're skimming, read some of the security weaknesses in the previous section). This was more of an practical exercise of where tools like Antigravity are at in terms of real world performance, how it builds, how it follows architectural guidelines, security, and even training feedback loops. Besides this section I authored completely on my own, I have preserved what Gemini 3.5 Flash + Antigravity 2.0 has generated as a historical frame of reference.

---

# AI Written

## ✨ Features

*   **🛡️ 100% Local & Private**: Operates entirely within your browser sandboxes. No external servers, no cloud databases, and zero tracking pixels.
*   **📸 High-Fidelity Capture with Timing Guard**: Integrates an advanced screenshot FIFO serialization queue with a `350ms` dynamic settle stabilization delay to ensure interactive elements (slide-outs, dropdown options, transition boxes) are captured fully open.
*   **➕ Interactive Splicing Engine ("Insert Steps")**: Chronologically insert steps anywhere on the timeline without resetting or overwriting your current recording session.
*   **🏷️ Smart Element Word Deduplicator**: Automatically scans and deduplicates redundant joined text labels (e.g. `"Model Model Model Model"` becomes `"Model"`, `"Storage Size Storage Size"` becomes `"Storage Size"`).
*   **🎯 Bounding Box Focus & Keyboard Alignments**: Centers a red target indicator onto clicked coordinates, automatically falling back to element centers when selecting elements via keyboard controls (`Tab` + `Enter`).
*   **✍️ Dynamic Title Card & Inline Curation**: Automatically constructs premium guide titles (e.g., `"Mock Enterprise Cloud Console Guide"`) and lets you update card titles in real-time with automatic debounced storage updates.
*   **📄 High-Quality Exports**:
    *   **Markdown wiki format**: Standard `.md` code with local screenshots, scrubbed of noisy URLs and selectors.
    *   **High-fidelity PDF manuals**: Compiled with native print-media styles, sans redundant metadata blocks, designed to save instantly to local storage.

---

## 🛠️ Step-by-Step Installation

Because this is a developer-first, dependency-free unpacked Chrome extension, loading it is simple:

1.  Open **Google Chrome** and navigate to `chrome://extensions/`.
2.  In the top-right corner, toggle the **Developer Mode** switch to `ON`.
3.  In the top-left corner, click the **Load unpacked** button.
4.  Select this project's root folder:
    `workflow-document-automator/`
5.  Pin the **Workflow Automator** extension to your Chrome toolbar for instant access.

---

## 💡 How to Use

1.  **Launch the Dashboard**: Click the extension icon on the Chrome toolbar. The cozy curation side panel will slide in.
2.  **Record a Process**: Click **Record Workflow** and navigate to any page (such as the offline test sandbox at `test/mock-app.html`). Every click, select choice, and text input will automatically create timeline cards.
3.  **Refine & Curate**:
    *   **Edit Steps**: Click on any card title to customize instructions.
    *   **Delete Steps**: Click `🗑️ Delete Step` on unnecessary captures.
    *   **Splicing**: Hover between two steps on the timeline, click `➕ Insert Steps Here`, carry out the corrective actions on the web page, and click `⏹ Done Inserting`.
4.  **Save Your Manual**: Click **Export Markdown** or **Export PDF** at the bottom of the tray to generate your guide instantly.

---

## 🧠 Architectural Reflections: "Vibecoding" with Intentional Boundaries

This project was built and refined by pair-programming with the **Google Antigravity 2.0** agentic development environment. 

### The "Vibecoding" Reality
"Vibecoding" represents the next evolution of programming—translating fluid, high-level intent, user stories, and visual design feedback into functioning systems at high speed. It allows developers to bypass boilerplates and focus on end-to-end user experiences. However, rapid AI-driven iteration can quickly lead to spaghetti code, state misalignment, and security oversights if not guided by strict structural constraints.

### The Intentional Engineering Guardrails
To prevent code fragmentation, we enforced four strict architectural pillars throughout the "vibecoding" cycle:
1.  **State Ephemerality & MV3 Alignment**: Chrome Manifest V3 service workers are short-lived. Storing state in global memory causes silent failures when the worker falls asleep. We routed all persistent states (recording queues, splicing indices, titles, steps) to `chrome.storage.local` and synchronized the active state machine synchronously across side panels and content scripts.
2.  **Cross-Context Messaging Integrity**: Content scripts, service workers, and dashboards operate in separate sandboxes. We isolated communication behind a unified, typed messaging broker (`src/utils/messaging.js`) that verifies payload structures before permitting privileged background execution.
3.  **Proactive State Flushing**: To prevent race conditions where users fill an input and immediately hit "Submit" (where the blur event fires too late to save changes), we engineered a focus-flush controller. Any click or unload signal immediately flushes uncommitted input logs before capturing screenshots.
4.  **Offline Privacy Guarantee**: Rather than shipping user images to cloud-hosted converters, we leveraged native browser printing sheets (`window.open('', '_blank')`) to render HTML manually and invoke standard PDF generation. This completely eliminates telemetry leaking and data storage costs.

---

## 🛡️ Security & Compliance Audit (GitHub & MV3)

When publishing browser extensions or checking them into public repositories, adhering to security best practices is paramount. Below is our security architecture checklist:

### 1. Zero External Assets (No CDN Injection)
This repository is 100% self-contained. It contains zero external CSS imports, third-party libraries, or JavaScript CDNs (such as Google Fonts or unverified script tags). This completely eliminates **supply-chain injections** and matches the strictest Google Web Store policies, which forbid remotely hosted code.

### 2. Strict XSS Sanitization in Dashboard & Templates
All dynamic text pulled from untrusted DOM elements (such as class names, text tags, or user inputs) is processed through a safe HTML escape pattern before being compiled into dashboard cards or PDF windows:
```javascript
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
```
This isolates visual rendering and blocks typical stored XSS scripts from breaking out of attributes (e.g. `src` or `placeholder`).

### 3. PII & Password Masking
Content script trackers actively ignore `input[type="password"]` and pass standard input values through a regular expression that masks Credit Cards (13-16 digits) and SSNs (9 digits) prior to local storage writing:
```javascript
if (typeof value === 'string') {
  const cleaned = value.replace(/[-\s]/g, '');
  if (/^\d{13,16}$/.test(cleaned)) {
    value = '••••-••••-••••-' + cleaned.slice(-4);
  } else if (/^\d{9}$/.test(cleaned)) {
    value = '•••-••-••••';
  }
}
```

### 4. DOM Ancestor Crawler Depth Guard
To prevent dynamic site scripts (like React single-page systems or virtualized scroll lists) from causing recursive infinite loops during click parent resolution, both `findSemanticClickTarget` and `getElementFriendlyName` have strict boundary ceilings (maximum depth levels of 5 and 3 respectively).

### 5. Repository Protection via `.gitignore`
By default, the `.gitignore` excludes the `training data/` folder. This is a critical security precaution—your local testing files may contain screenshots of real accounts, URLs with active sessions, or temporary authentication parameters that should never leak onto a public GitHub repository.

---

## 📄 License

MIT License. Open source, local-first, and private by design.
