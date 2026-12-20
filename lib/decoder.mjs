const PII_KEYS = new Set([
  'applicantname',
  'firstname',
  'middlename',
  'lastname',
  'fullname',
  'beneficiaryname',
  'petitionername',
  'anumber',
  'aliennumber',
  'email',
  'emailaddress',
  'phone',
  'phonenumber',
  'address',
  'mailingaddress',
  'physicaladdress',
  'street',
  'streetname',
  'dateofbirth',
  'dob',
  'ssn',
])

const CODE_NOTES = {
  FTA0: 'Internal event label (cannot establish background-check clearance or decision)',
  FTA1: 'Internal event label (distinct from FTA0; numbering does not prove order)',
  FVV: 'Internal verification label (community meanings vary; check official notices)',
  IKA: 'Internal case action label (no public USCIS definition)',
  FJ: 'Internal routing/event label (cannot establish outcome)',
  IAF: 'Filing/intake reference label',
  SA: 'Internal update label (does not name an officer or decision)',
  H008: 'Internal reference label (cannot confirm a visa hold or wait time)',
  RFE: 'Request for Evidence reference (check written notice for deadline)',
  RFES: 'Evidence response reference (confirm official delivery receipt)',
  NOID: 'Notice of Intent to Deny abbreviation (read official notice immediately)',
  BIO: 'Biometrics appointment or reuse reference',
  INTR: 'Interview-related reference (verify dated official notice)',
  INTC: 'Interview history entry',
  TRNS: 'Transfer reference (verify office name on official notice)',
  APPR: 'Decision reference resembling approval (verify official notice)',
  CARD: 'Card-related reference (verify official USPS tracking)',
  OATH: 'Ceremony reference (verify dated ceremony notice)',
}

const RECEIPT_RE = /\b(?:IOE|EAC|WAC|LIN|SRC|NBC|MSC|YSC)\d{10}\b/i

export function validateReceipt(raw) {
  const clean = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  return /^[A-Z]{3}\d{10}$/.test(clean) ? clean : ''
}

export function extractReceiptFromUrl(url) {
  if (!url || typeof url !== 'string') return ''
  const match = url.match(/\/cases\/([A-Z]{3}\d{10})/i) || url.match(RECEIPT_RE)
  return match ? validateReceipt(match[1] || match[0]) : ''
}

export function maskReceipt(receipt) {
  const clean = validateReceipt(receipt)
  if (!clean) return 'UNKNOWN'
  return `${clean.slice(0, 3)}••••••${clean.slice(-4)}`
}

export function redactReceiptsInText(text) {
  return String(text || '').replace(/\b(?:IOE|EAC|WAC|LIN|SRC|NBC|MSC|YSC)[A-Z0-9]{10}\b/gi, '[REDACTED_RECEIPT]')
}

function stripPiiDeep(value, strippedKeys = new Set()) {
  if (Array.isArray(value)) {
    return value.map(item => stripPiiDeep(item, strippedKeys))
  }
  if (!value || typeof value !== 'object') {
    return value
  }
  const out = {}
  for (const [key, val] of Object.entries(value)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (PII_KEYS.has(normalized)) {
      strippedKeys.add(key)
      continue
    }
    if (normalized === 'receiptnumber' && typeof val === 'string') {
      out[key] = maskReceipt(val)
      continue
    }
    out[key] = stripPiiDeep(val, strippedKeys)
  }
  return out
}

function parseBool(v) {
  return typeof v === 'boolean' ? v : null
}

function extractTimeMs(iso) {
  if (!iso || typeof iso !== 'string' || !/[T\s]\d{2}:\d{2}/.test(iso)) return null
  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(iso.trim())) return null
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : null
}

export function stripPiiAndDecode(rawInput) {
  const parsed = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput
  const data = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object'
    ? parsed.data
    : parsed

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Response does not contain a USCIS case JSON object.')
  }

  const strippedKeys = new Set()
  const sanitized = stripPiiDeep(data, strippedKeys)
  const rawReceipt = validateReceipt(data.receiptNumber || '')
  const maskedReceipt = rawReceipt ? maskReceipt(rawReceipt) : 'UNKNOWN'
  const formType = String(data.formType || 'UNKNOWN').trim()
  const submissionDate = String(data.submissionDate || '').slice(0, 10)
  const updatedAtTimestamp = String(data.updatedAtTimestamp || data.updatedAt || '')

  const rawEvents = Array.isArray(data.events) ? data.events : []
  const events = rawEvents
    .filter(ev => ev && typeof ev === 'object' && ev.eventCode)
    .map(ev => {
      const code = String(ev.eventCode).trim().toUpperCase()
      const timestamp = String(ev.createdAtTimestamp || ev.createdAt || '')
      return {
        eventCode: code,
        timestamp,
        dateIso: timestamp.slice(0, 10),
        note: CODE_NOTES[code] || 'Unrecognized internal event — verify official notice',
      }
    })
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))

  const updateMs = extractTimeMs(updatedAtTimestamp)
  const latestEventMs = events.map(e => extractTimeMs(e.timestamp)).find(ms => ms !== null) ?? null
  const gapMinutes = updateMs !== null && latestEventMs !== null && updateMs >= latestEventMs
    ? Math.floor((updateMs - latestEventMs) / 60000)
    : null

  return {
    formType,
    maskedReceipt,
    submissionDate,
    updatedAtTimestamp,
    gapMinutes,
    ackedByAdjudicatorAndCms: parseBool(data.ackedByAdjudicatorAndCms),
    actionRequired: parseBool(data.actionRequired),
    closed: parseBool(data.closed),
    cmsFailure: parseBool(data.cmsFailure),
    events,
    strippedFields: [...strippedKeys],
    sanitizedJson: JSON.stringify({ data: sanitized }, null, 2),
  }
}

export function formatGap(minutes) {
  if (minutes === null || !Number.isFinite(minutes)) return 'Unknown'
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60
  if (days > 0) return `${days}d ${hours}h ${mins}m`
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

export function buildMaskedRedditTable(decoded) {
  const show = v => (v === null || v === undefined ? 'Not supplied' : String(v))
  const lines = [
    `### ${decoded.formType} Timeline (${decoded.maskedReceipt})`,
    '',
    '| Field | Value |',
    '| --- | --- |',
    `| Form | ${decoded.formType} |`,
    `| Receipt (masked) | \`${decoded.maskedReceipt}\` |`,
    `| Filed | ${decoded.submissionDate || 'Not supplied'} |`,
    `| Last Update | ${decoded.updatedAtTimestamp || 'Not supplied'} |`,
    `| Update Gap | ${formatGap(decoded.gapMinutes)} |`,
    `| ackedByAdjudicatorAndCms | ${show(decoded.ackedByAdjudicatorAndCms)} |`,
    `| actionRequired | ${show(decoded.actionRequired)} |`,
    `| closed | ${show(decoded.closed)} |`,
    `| cmsFailure | ${show(decoded.cmsFailure)} |`,
    '',
    `**Event Timeline (${decoded.events.length})**`,
    '',
  ]

  if (decoded.events.length) {
    lines.push('| Date | Code | Note |')
    lines.push('| --- | --- | --- |')
    for (const ev of decoded.events) {
      lines.push(`| ${ev.dateIso || 'Unknown'} | \`${ev.eventCode}\` | ${ev.note} |`)
    }
  } else {
    lines.push('_No events listed in this snapshot._')
  }

  lines.push('')
  lines.push('> Decoded locally via CaseStatusJSON extension (zero upload, PII stripped). Informational only — not legal advice. Not affiliated with USCIS/DHS.')
  return redactReceiptsInText(lines.join('\n'))
}
