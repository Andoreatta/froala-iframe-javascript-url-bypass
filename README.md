# Froala Editor — iframe `javascript:` URL normalization bypass

**Live proof of concept:** https://serial.experiments.network/security/froala-iframe-javascript-url-bypass/

**Full report (PDF):** [report.pdf](report.pdf)

**Affected:** Froala WYSIWYG Editor `3.2.0` through `5.6.0` (tested releases)  
**Class:** Stored and DOM-based XSS, CWE-79  
**CVSS 3.1:** 6.1 Medium — `CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N`  
**Credit:** Lucas Andreatta  
**CVE status:** vendor notified; CVE ID pending

## Summary

Froala permits `iframe[src]` by default. When it processes a `javascript:` URL, `sanitizeURL()` percent-encodes the colon and later `html.set()` replaces `%3A//` with `://` after sanitization has completed. The replacement reconstructs an executable URI.

Minimal payload:

```html
<iframe src="javascript://%0aparent.__poc=1"></iframe>
```

After `editor.html.set(payload)`, the browser decodes `%0a` to a newline, the newline ends the `//` comment, and `parent.__poc=1` executes in the embedding page origin.

## Quick start

Requirements: Node.js 18+ and a browser. There are no npm dependencies.

```bash
git clone https://github.com/Andoreatta/froala-iframe-javascript-url-bypass.git
cd froala-iframe-javascript-url-bypass
npm start
```

Open **http://127.0.0.1:4190/**.

- `?dp=on` — DOMPurify 3.5.0 supplied through `editor.opts.DOMPurify`
- `?dp=off` — no DOMPurify

The page auto-runs the payload and includes **Run proof** and **Reset** controls for repeated demonstrations. It loads pinned Froala 5.6.0 and DOMPurify 3.5.0 from jsDelivr. Froala is not redistributed in this repository.

### License note

No Froala license key is configured. Froala 5.6.0 displays a licensing notice, but the notice does not disable editor initialization or `html.set()`. The bypass still executes without a key. Adding the public trial key would introduce an external license check and is not required for this reproduction.

## What is included

| File | Purpose |
|-|-|
| `poc.html` | Standalone live PoC with DOMPurify on/off modes |
| `server.mjs` | No-dependency local static server |
| `report.pdf` | Public 12-page technical report |
| `evidence/results.json` | Sanitized empirical results from the local harness |

## Verified behavior

| Path | Result |
|-|-|
| `editor.html.set(payload)` | Executes; `window.__poc = 1` |
| Code View: write into `textarea.fr-code`, toggle back | Executes; `window.__poc = 1` |
| Initialize Froala on a prefilled `<textarea>` | Executes; `window.__poc = 1` |
| `editor.html.insert(payload)` | **Does not execute**; keeps `javascript%3A//` |
| Initialize on a prefilled `<div>` | Executes natively from HTML parsing; **not attributable to Froala** |
| `<a href="javascript://%0a...">` | Restored to `javascript:`; executes on click |
| Packaged build (`froala_editor.pkgd.min.js`) | Vulnerable |
| Core build (`froala_editor.min.js`) | Vulnerable |
| DOMPurify 3.5.0, explicit or global | Active, invoked twice, **does not prevent execution** |

### Test environment

- Windows 11 Enterprise 10.0.26300 x64
- Chromium 158.0.0.0
- Node.js v26.13.1
- Froala 5.6.0 from npm; additional releases 3.1.1–5.6.0 tested
- DOMPurify 3.5.0 from npm
- `htmlExecuteScripts: false`, default Froala allowlists

Firefox was not available in the isolated test environment and was not tested.

## Root cause

1. `sanitizeURL()` rejects `javascript:` and percent-encodes the colon:
   `javascript://%0aparent.__poc=1` → `javascript%3A//%0aparent.__poc=1`
2. `clean.html()` sanitizes the markup. DOMPurify sees no `javascript:` scheme and preserves the iframe and `src`.
3. `html.set()` globally replaces `%3A//` with `://`.
4. The browser decodes the line separator and executes the remaining script.

Filtering `iframe` alone is not a complete remediation because the same rewrite affects other URL-bearing attributes.

## Detection

Case-insensitive query:

```text
javascript(?:%3a|:)\/\/[^\s"'<>]*%(?:0a|0d|e2%80%a8|e2%80%a9)
```

Look for `javascript%3A//`, restored `javascript://` attributes containing encoded line separators, and unexpected `%3A//` → `://` transformations in stored HTML.

## Remediation

1. Validate the final URL after all decoding and normalization.
2. Reject `javascript:`, `vbscript:`, and unsafe `data:` schemes case-insensitively.
3. Remove or constrain the post-sanitization `%3A//` restoration.
4. Reject encoded control characters and Unicode line separators before scheme validation.
5. Enforce a strict `http:`/`https:` allowlist after Froala normalization.
6. Do not rely on DOMPurify applied to a bare URL string or to the still-encoded scheme.
7. Do not treat removal of `iframe` as sufficient on its own.

## Follow-up

Froala 5.6.1 blocks the original literal-colon payload, but a pre-encoded colon variant still executes. See the separate [5.6.1 encoded-colon bypass](https://github.com/Andoreatta/froala-5.6.1-encoded-colon-bypass) repository.

## Disclosure

Reported privately to the vendor. This repository contains only a benign marker (`window.__poc = 1`); it reads no cookies, storage, tokens, or personal data and sends no network callbacks.

Use only on systems you own or are explicitly authorized to test. The PoC is provided for vulnerability reproduction and defensive validation.
