const STYLES = {
  reset: 'color: inherit; font-weight: normal;',
  dim: 'color: #94a3b8; font-weight: normal;',
  green: 'color: #16a34a; font-weight: 600;',
  cyan: 'color: #0891b2; font-weight: 600;',
  blue: 'color: #2563eb; font-weight: 600;',
  magenta: 'color: #7c3aed; font-weight: 600;',
  yellow: 'color: #d97706; font-weight: 600;',
  red: 'color: #dc2626; font-weight: 600;',
}

const FLOW_STYLES = {
  'browser->fe': { label: '[BÖNGÉSZŐ -> FE]', style: STYLES.cyan },
  fe: { label: '[FE]            ', style: STYLES.blue },
  'fe->be': { label: '[FE -> BE]      ', style: STYLES.magenta },
}

const INTERNAL_DEV_PREFIXES = [
  '/@vite',
  '/@fs/',
  '/@id/',
  '/__vite',
  '/__devtools__',
  '/__open-in-editor',
  '/__frontend-log',
]

const loggedErrors = new WeakSet()

let rawFetch = null
let bridgeDisabled = false
let actionLoggedInCurrentEvent = false

function isLoggingDisabled() {
  return import.meta.env.VITE_REQUEST_LOGGING === 'false'
}

function isVerboseLogging() {
  return import.meta.env.VITE_REQUEST_LOGGING_ALL === 'true'
}

function getBridgeEndpoint() {
  if (typeof window !== 'undefined' && window.location?.pathname) {
    const proxyMatch = window.location.pathname.match(/^\/(?:abs)?proxy\/\d+/)
    if (proxyMatch) {
      return `${proxyMatch[0]}/__frontend-log`
    }
  }
  return '/__frontend-log'
}

function formatTimestamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0')
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  const seconds = pad(date.getSeconds())
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now()
  }
  return Date.now()
}

function formatDuration(startTime) {
  const durationMs = Math.max(0, nowMs() - startTime)
  return `${durationMs < 10 ? durationMs.toFixed(1) : Math.round(durationMs)} ms`
}

function getStatusMeta(statusCode) {
  if (statusCode >= 500) {
    return { icon: '❌', style: STYLES.red, level: 'error' }
  }
  if (statusCode >= 400) {
    return { icon: '⚠️', style: STYLES.yellow, level: 'warn' }
  }
  if (statusCode >= 300) {
    return { icon: '↪️', style: STYLES.cyan, level: 'log' }
  }
  return { icon: '✅', style: STYLES.green, level: 'log' }
}

function getEventLevelMeta(level, iconOverride) {
  if (level === 'error') {
    return { icon: iconOverride || '❌', style: STYLES.red, consoleMethod: 'error' }
  }
  if (level === 'warn') {
    return { icon: iconOverride || '⚠️', style: STYLES.yellow, consoleMethod: 'warn' }
  }
  if (level === 'success') {
    return { icon: iconOverride || '✅', style: STYLES.green, consoleMethod: 'log' }
  }
  return { icon: iconOverride || '🖱️', style: STYLES.cyan, consoleMethod: 'log' }
}

function sendToFrontendServer(payload) {
  if (bridgeDisabled || typeof window === 'undefined') {
    return
  }

  const transportFetch = rawFetch || (typeof window.fetch === 'function' ? window.fetch.bind(window) : null)
  if (!transportFetch) {
    return
  }

  transportFetch(getBridgeEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  })
    .then((res) => {
      if (res && !res.ok && (res.status === 404 || res.status === 405)) {
        bridgeDisabled = true
      }
    })
    .catch(() => {
      // Ha nincs elérhető Vite dev/preview bridge, csendben figyelmen kívül hagyjuk
    })
}

function extractRequestInfo(input, init) {
  const isRequestObj = typeof Request !== 'undefined' && input instanceof Request
  const method = (init?.method || (isRequestObj ? input.method : 'GET')).toUpperCase()

  let rawUrl = ''
  if (typeof input === 'string') {
    rawUrl = input
  } else if (typeof URL !== 'undefined' && input instanceof URL) {
    rawUrl = input.toString()
  } else if (isRequestObj) {
    rawUrl = input.url
  } else {
    rawUrl = String(input)
  }

  let displayUrl = rawUrl
  if (typeof window !== 'undefined' && window.location?.origin) {
    try {
      const parsed = new URL(rawUrl, window.location.origin)
      if (parsed.origin === window.location.origin) {
        displayUrl = `${parsed.pathname}${parsed.search}`
      } else {
        displayUrl = parsed.toString()
      }
    } catch {
      displayUrl = rawUrl
    }
  }

  return { method, url: displayUrl }
}

function isViteProxiedApiUrl(url) {
  const pathname = url.split('?')[0]
  return pathname === '/api' || pathname.startsWith('/api/')
}

function shouldLogRequest(url, statusCode) {
  const pathname = url.split('?')[0]
  if (pathname === '/__frontend-log' || pathname.endsWith('/__frontend-log')) {
    return false
  }
  if (isVerboseLogging() || statusCode == null || statusCode >= 400) {
    return true
  }
  return !INTERNAL_DEV_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

async function extractResponseError(response) {
  try {
    const contentType = response.headers?.get('content-type') || ''
    if (contentType.includes('application/json')) {
      const body = await response.json()
      if (body && typeof body === 'object' && !Array.isArray(body)) {
        const msg = body.message || body.error
        if (typeof msg === 'string' && msg.trim()) {
          return { message: msg.trim(), body }
        }
      }
      return { message: response.statusText || '', body }
    }
  } catch {
    // A válasz törzse nem érvényes JSON
  }
  return { message: response.statusText || '', body: null }
}

function markErrorLogged(err) {
  if (err && typeof err === 'object') {
    loggedErrors.add(err)
  }
}

function markActionHandledForCurrentEvent() {
  actionLoggedInCurrentEvent = true
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(() => {
      actionLoggedInCurrentEvent = false
    })
  } else {
    Promise.resolve().then(() => {
      actionLoggedInCurrentEvent = false
    })
  }
}

function emitFrontendLog({ flow, category, message, level = 'info', icon, error, detail, bridge = true }) {
  if (isLoggingDisabled()) {
    return
  }

  const timestamp = formatTimestamp()
  const flowMeta = FLOW_STYLES[flow] || FLOW_STYLES['browser->fe']
  const levelMeta = getEventLevelMeta(level, icon)
  const paddedCategory = String(category || 'ESEMÉNY').toUpperCase().padEnd(8)
  const errorSuffix = error ? ` | Hiba: ${error}` : ''

  console[levelMeta.consoleMethod](
    `%c[${timestamp}]%c ${levelMeta.icon} %c${flowMeta.label}%c %c${paddedCategory}%c ${message}${errorSuffix}`,
    STYLES.dim,
    STYLES.reset,
    flowMeta.style,
    STYLES.reset,
    levelMeta.style,
    STYLES.reset,
  )

  if (detail) {
    console[levelMeta.consoleMethod]('   ↳ Részletek:', detail)
  }

  if (bridge) {
    sendToFrontendServer({
      timestamp,
      flow,
      category: String(category || 'ESEMÉNY').toUpperCase(),
      message,
      level,
      icon: levelMeta.icon,
      error: error || '',
      detail: typeof detail === 'string' ? detail : detail?.message || '',
    })
  }
}

export function isRequestLogged(err) {
  return Boolean(err && typeof err === 'object' && loggedErrors.has(err))
}

export function isRequestLoggerActive() {
  return Boolean(typeof window !== 'undefined' && window.__petofiRequestLoggerActive)
}

export function logBrowserAction(category, message, options = {}) {
  markActionHandledForCurrentEvent()
  emitFrontendLog({
    flow: 'browser->fe',
    category,
    message,
    level: options.level || 'info',
    icon: options.icon || '🖱️',
    error: options.error,
    detail: options.detail,
  })
}

export function logFrontendState(category, message, level = 'success', options = {}) {
  emitFrontendLog({
    flow: 'fe',
    category,
    message,
    level,
    icon: options.icon,
    error: options.error,
    detail: options.detail,
  })
}

export function logFrontendError(source, err, target = '') {
  if (isLoggingDisabled() || isRequestLogged(err)) {
    return
  }

  markErrorLogged(err)

  const locationText = target || '(alkalmazás)'
  const errorReason = err?.message || (typeof err === 'string' ? err : 'Ismeretlen frontend hiba')

  emitFrontendLog({
    flow: 'fe',
    category: source || 'HIBA',
    message: `${locationText} -> HIBA`,
    level: 'error',
    icon: '❌',
    error: errorReason,
    detail: err,
  })
}

function attachGlobalClickFallback() {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
    return
  }

  document.addEventListener('click', (event) => {
    if (actionLoggedInCurrentEvent || !event.target || typeof event.target.closest !== 'function') {
      return
    }

    const link = event.target.closest('a[href]')
    if (link) {
      const href = link.getAttribute('href') || ''
      const label = (link.textContent || '').replace(/\s+/g, ' ').trim() || href
      logBrowserAction('NAV', `Ugrás ide: ${label} (${href})`, { icon: '🧭' })
      return
    }

    const button = event.target.closest('button')
    if (button && !button.disabled && button.type !== 'submit') {
      const label =
        button.getAttribute('aria-label') ||
        (button.textContent || '').replace(/\s+/g, ' ').trim()
      if (label) {
        logBrowserAction('KATT', `Gomb megnyomva: ${label}`)
      }
    }
  })
}

export function installRequestLogger(app) {
  if (typeof window === 'undefined' || isLoggingDisabled()) {
    return
  }

  if (app?.config && !app.config._petofiErrorLoggerAttached) {
    app.config._petofiErrorLoggerAttached = true
    const previousErrorHandler = app.config.errorHandler
    app.config.errorHandler = (err, instance, info) => {
      const componentName = instance?.$options?.name || instance?.$options?.__name || 'App'
      const target = info ? `${componentName} (${info})` : componentName
      logFrontendError('VUE', err, target)
      if (typeof previousErrorHandler === 'function') {
        previousErrorHandler(err, instance, info)
      }
    }
  }

  if (window.__petofiRequestLoggerActive) {
    return
  }

  window.__petofiRequestLoggerActive = true

  if (typeof window.fetch === 'function') {
    const originalFetch = window.fetch.bind(window)
    rawFetch = originalFetch

    window.fetch = async (input, init) => {
      const { method, url } = extractRequestInfo(input, init)
      const paddedMethod = method.padEnd(8)
      const startTime = nowMs()
      const flowMeta = FLOW_STYLES['fe->be']

      try {
        const response = await originalFetch(input, init)
        const statusCode = response.status

        if (!shouldLogRequest(url, statusCode)) {
          return response
        }

        const timestamp = formatTimestamp()
        const duration = formatDuration(startTime)
        const { icon, style, level } = getStatusMeta(statusCode)

        let errorReason = ''
        let serverErrorBody = null

        if (statusCode >= 400) {
          const cloned = !response.bodyUsed ? response.clone() : null
          const { message, body } = cloned
            ? await extractResponseError(cloned)
            : { message: response.statusText || '', body: null }
          errorReason = message
          if (statusCode >= 500) {
            serverErrorBody = body
          }
        }

        const errorSuffix = errorReason ? ` | Hiba: ${errorReason}` : ''

        console[level](
          `%c[${timestamp}]%c ${icon} %c${flowMeta.label}%c ${paddedMethod} ${url} -> %c${statusCode}%c %c(${duration})%c${errorSuffix}`,
          STYLES.dim,
          STYLES.reset,
          flowMeta.style,
          STYLES.reset,
          style,
          STYLES.reset,
          STYLES.dim,
          STYLES.reset,
        )

        if (statusCode >= 500 && serverErrorBody) {
          console.error('   ↳ Szerverhiba részletek:', serverErrorBody)
        }

        // Ha a kérés nem a Vite /api proxyn ment keresztül, küldjük el a frontend terminálnak is
        if (!isViteProxiedApiUrl(url)) {
          sendToFrontendServer({
            timestamp,
            flow: 'fe->be',
            category: method,
            message: `${url} -> ${statusCode} (${duration})`,
            level: statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'success',
            icon,
            error: errorReason,
          })
        }

        return response
      } catch (err) {
        const timestamp = formatTimestamp()
        const duration = formatDuration(startTime)

        markErrorLogged(err)

        if (err?.name === 'AbortError') {
          console.warn(
            `%c[${timestamp}]%c ⚠️ %c${flowMeta.label}%c ${paddedMethod} ${url} -> %cMEGSZAKÍTVA%c %c(${duration})%c | A kérés meg lett szakítva`,
            STYLES.dim,
            STYLES.reset,
            flowMeta.style,
            STYLES.reset,
            STYLES.yellow,
            STYLES.reset,
            STYLES.dim,
            STYLES.reset,
          )

          if (!isViteProxiedApiUrl(url)) {
            sendToFrontendServer({
              timestamp,
              flow: 'fe->be',
              category: method,
              message: `${url} -> MEGSZAKÍTVA (${duration})`,
              level: 'warn',
              icon: '⚠️',
              error: 'A kérés meg lett szakítva',
            })
          }
        } else {
          const errorReason = err?.message || 'A szerver nem elérhető'
          console.error(
            `%c[${timestamp}]%c ❌ %c${flowMeta.label}%c ${paddedMethod} ${url} -> %cHÁLÓZATI HIBA%c %c(${duration})%c | Hiba: ${errorReason}`,
            STYLES.dim,
            STYLES.reset,
            flowMeta.style,
            STYLES.reset,
            STYLES.red,
            STYLES.reset,
            STYLES.dim,
            STYLES.reset,
          )
          console.error('   ↳ Hálózati hiba részletek:', err)

          sendToFrontendServer({
            timestamp,
            flow: 'fe->be',
            category: method,
            message: `${url} -> HÁLÓZATI HIBA (${duration})`,
            level: 'error',
            icon: '❌',
            error: errorReason,
          })
        }

        throw err
      }
    }
  }

  attachGlobalClickFallback()

  window.addEventListener('error', (event) => {
    const target = event.filename ? `${event.filename}:${event.lineno}` : 'window'
    logFrontendError('JS', event.error || new Error(event.message || 'Ismeretlen hiba'), target)
  })

  window.addEventListener('unhandledrejection', (event) => {
    logFrontendError('PROMISE', event.reason || new Error('Kezeletlen Promise hiba'), 'unhandledrejection')
  })

  console.log(
    '📝 Frontend naplózás aktív (Böngésző -> Frontend -> Backend) – minden kattintás, esemény és API kérés megjelenik alább:',
  )
}
