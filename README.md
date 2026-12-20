# CaseStatusJSON — Open-Source Local USCIS API Decoder (Manifest V3)

100% open-source, zero-upload browser extension for **Chrome, Microsoft Edge, and Firefox** that reads your own signed-in `my.uscis.gov` case-service API JSON directly in browser memory, strips known personal fields, masks your receipt number, and lets you copy a safe Reddit Markdown table or sanitized JSON.

- **Web Decoder, Snapshot Diff & Masked PNG Cards:** https://casestatusjson.com/
- **Extension Page:** https://casestatusjson.com/extension
- **License:** MIT

## Privacy & Security Audit Checklist

- **Zero external servers:** `host_permissions` contains **only** `https://my.uscis.gov/*`. No analytics, no telemetry, no remote API calls.
- **Least privilege:** Only requests `activeTab` to prefill your receipt number when you click the icon on a `my.uscis.gov` tab.
- **No credential capture:** Uses your browser's existing session (`credentials: 'include'`) and never touches Login.gov passwords or 2FA codes.
- **Automatic PII stripping:** Removes `applicantName`, `firstName`, `lastName`, `aNumber`, `email`, `phone`, `address`, `dateOfBirth`, `ssn`, and masks receipt numbers (`IOE••••••XXXX`).

## Install Unpacked (Developer Mode)

1. Download `casestatusjson-extension-v1.0.0.zip` from [Releases](https://github.com/ACs-del/casestatusjson-extension/releases) and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the extracted folder.
5. Sign in to `https://my.uscis.gov`, click the extension icon, and fetch your receipt locally.

## Disclaimer

CaseStatusJSON is an independent open-source utility and is **not** affiliated with, endorsed by, or connected to USCIS or the U.S. Department of Homeland Security (DHS). Informational only — not legal advice.
