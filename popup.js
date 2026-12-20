import {
  buildMaskedRedditTable,
  extractReceiptFromUrl,
  formatGap,
  stripPiiAndDecode,
  validateReceipt,
} from './lib/decoder.mjs'

const receiptInput = document.getElementById('receipt')
const fetchBtn = document.getElementById('fetchBtn')
const statusEl = document.getElementById('status')
const resultEl = document.getElementById('result')
const summaryTitle = document.getElementById('summaryTitle')
const strippedBadge = document.getElementById('strippedBadge')
const mFiled = document.getElementById('mFiled')
const mUpdated = document.getElementById('mUpdated')
const mGap = document.getElementById('mGap')
const mAction = document.getElementById('mAction')
const eventList = document.getElementById('eventList')
const copyRedditBtn = document.getElementById('copyRedditBtn')
const copyJsonBtn = document.getElementById('copyJsonBtn')

let lastDecoded = null

function setStatus(message, tone = '') {
  statusEl.textContent = message
  statusEl.className = `status ${tone}`.trim()
}

function renderDecoded(decoded) {
  lastDecoded = decoded
  summaryTitle.textContent = `${decoded.formType} · ${decoded.maskedReceipt}`
  strippedBadge.textContent = decoded.strippedFields.length
    ? `${decoded.strippedFields.length} PII stripped`
    : 'PII stripped'
  mFiled.textContent = decoded.submissionDate || 'Unknown'
  mUpdated.textContent = decoded.updatedAtTimestamp ? decoded.updatedAtTimestamp.slice(0, 10) : 'Unknown'
  mGap.textContent = formatGap(decoded.gapMinutes)
  mAction.textContent = decoded.actionRequired === null ? 'Not supplied' : String(decoded.actionRequired)

  eventList.innerHTML = ''
  if (!decoded.events.length) {
    const empty = document.createElement('li')
    empty.textContent = 'No events listed in this snapshot.'
    eventList.appendChild(empty)
  } else {
    for (const ev of decoded.events.slice(0, 8)) {
      const li = document.createElement('li')
      const badge = document.createElement('span')
      badge.className = 'code-badge'
      badge.textContent = ev.eventCode
      const date = document.createElement('span')
      date.textContent = ev.dateIso || 'Unknown'
      li.appendChild(badge)
      li.appendChild(date)
      eventList.appendChild(li)
    }
  }
  resultEl.classList.remove('hidden')
}

async function fetchCase() {
  const receipt = validateReceipt(receiptInput.value)
  if (!receipt) {
    setStatus('Enter a valid 13-character receipt number (e.g., IOE09XXXXXXXX).', 'error')
    return
  }
  fetchBtn.disabled = true
  resultEl.classList.add('hidden')
  setStatus('Fetching directly from my.uscis.gov in your browser…')
  try {
    const res = await fetch(`https://my.uscis.gov/account/case-service/api/cases/${receipt}`, {
      credentials: 'include',
      cache: 'no-store',
    })
    const text = await res.text()
    if (res.status === 401 || res.status === 403 || /^\s*<!doctype|^\s*<html/i.test(text)) {
      setStatus('Sign in to my.uscis.gov in this browser profile, then try again.', 'error')
      return
    }
    if (!res.ok) {
      setStatus(`USCIS returned HTTP ${res.status}. Verify the case is linked in your account.`, 'error')
      return
    }
    if (text.trim() === 'null') {
      setStatus('USCIS returned null. Check receipt number or whether it is linked online.', 'error')
      return
    }
    const decoded = stripPiiAndDecode(text)
    renderDecoded(decoded)
    setStatus('Decoded locally. Zero data uploaded.', 'ok')
  } catch (err) {
    setStatus(err instanceof Error ? err.message : 'Unable to fetch or decode JSON.', 'error')
  } finally {
    fetchBtn.disabled = false
  }
}

fetchBtn.addEventListener('click', fetchCase)
receiptInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') fetchCase()
})

copyRedditBtn.addEventListener('click', async () => {
  if (!lastDecoded) return
  try {
    await navigator.clipboard.writeText(buildMaskedRedditTable(lastDecoded))
    setStatus('Copied masked Reddit Markdown table.', 'ok')
  } catch {
    setStatus('Clipboard access denied.', 'error')
  }
})

copyJsonBtn.addEventListener('click', async () => {
  if (!lastDecoded) return
  try {
    await navigator.clipboard.writeText(lastDecoded.sanitizedJson)
    setStatus('Copied PII-stripped JSON (receipt masked).', 'ok')
  } catch {
    setStatus('Clipboard access denied.', 'error')
  }
})

// Auto-detect receipt number from active tab URL (my.uscis.gov only)
if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const found = extractReceiptFromUrl(tabs?.[0]?.url || '')
    if (found) {
      receiptInput.value = found
      setStatus('Detected receipt from active myUSCIS tab.', 'ok')
    }
  })
}
