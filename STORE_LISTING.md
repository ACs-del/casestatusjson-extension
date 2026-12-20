# Store Listing Kit (Chrome Web Store / Edge Add-ons / Firefox AMO)

- **Name:** CaseStatusJSON — Local USCIS API Decoder
- **Short Summary (≤132 chars):** Open-source, zero-upload USCIS JSON decoder for your signed-in my.uscis.gov tab. Strips PII, masks receipts, copies Reddit tables.
- **Category:** Productivity / Tools
- **Website:** https://casestatusjson.com/extension
- **Privacy Policy:** https://casestatusjson.com/privacy
- **Support:** support@casestatusjson.com

## Single Purpose Statement
Reads the user's own `my.uscis.gov/account/case-service/api/cases/{RECEIPT}` JSON response locally inside the browser popup upon user click, strips known PII fields, masks the receipt number, and lets the user copy a safe summary or open CaseStatusJSON.com for local snapshot diffing.

## Permission Justifications
- `activeTab`: Prefills the 13-character receipt number from the active `my.uscis.gov` URL when the user clicks the extension icon.
- `host_permissions` (`https://my.uscis.gov/*`): Executes a read-only same-session fetch to the official `case-service` endpoint directly from the user's browser. Zero third-party hosts are permitted.
