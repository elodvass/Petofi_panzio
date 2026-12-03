import { loadEnv } from 'vite'

const ANSI = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
}

const FRONTEND_LOG_ENDPOINT = '/__frontend-log'

const IGNORED_DEV_PREFIXES = [
  '/@vite',
  '/@fs/',
  '/@id/',
  '/__vite',
  '/__devtools__',
  '/__open-in-editor',
  '/node_modules/',
  '/src/',
  '/assets/',
]

const STATIC_ASSET_REGEX =
  /\.(?:[cm]?js|tsx?|jsx|vue|css|scss|sass|less|map|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|eot|json)$/i

const MAX_ERROR_BODY_BYTES = 16 * 1024
const MAX_BRIDGE_BODY_BYTES = 8 * 1024

const FLOW_TAGS = {
  'browser->fe': { label: '[BÖNGÉSZŐ -> FE]', color: ANSI.cyan },
  fe: { label: '[FE]            ', color: ANSI.blue },
  'fe->be': { label: '[FE -> BE]      ', color: ANSI.magenta },
}

function supportsColor(stream) {
  return Boolean(stream && stream.isTTY && !process.env.NO_COLOR)
}

function colorize(text, colorCode, stream) {
  if (!supportsColor(stream)) {
    return text
  }
  return `${colorCode}${text}${ANSI.reset}`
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

function formatDuration(startTime) {
  const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6
  return `${durationMs < 10 ? durationMs.toFixed(1) : Math.round(durationMs)} ms`
}

function getStatusMeta(statusCode) {
  if (statusCode >= 500) {
    return { icon: '❌', color: ANSI.red, level: 'error', stream: process.stderr }
  }
  if (statusCode >= 400) {
    return { icon: '⚠️', color: ANSI.yellow, level: 'warn', stream: process.stderr }
  }
  if (statusCode >= 300) {
    return { icon: '↪️', color: ANSI.cyan, level: 'log', stream: process.stdout }
  }
  return { icon: '✅', color: ANSI.green, level: 'log', stream: process.stdout }
}

function getLevelMeta(level, iconOverride) {
  if (level === 'error') {
    return { icon: iconOverride || '❌', color: ANSI.red, method: 'error', stream: process.stderr }
  }
  if (level === 'warn') {
    return { icon: iconOverride || '⚠️', color: ANSI.yellow, method: 'warn', stream: process.stderr }
  }
  if (level === 'success') {
    return { icon: iconOverride || '✅', color: ANSI.green, method: 'log', stream: process.stdout }
  }
  return { icon: iconOverride || '🖱️', color: ANSI.cyan, method: 'log', stream: process.stdout }
}

function sanitizeText(value, maxLength = 300) {
  if (value == null) {
    return ''
  }
  return String(value).replace(/[\r\n]+/g, ' ').trim().slice(0, maxLength)
}

function isApiPath(url) {
  const pathname = (url || '/').split('?')[0]
  return pathname === '/api' || pathname.startsWith('/api/')
}

function shouldLogRequest(url, statusCode, aborted, verbose) {
  const pathname = (url || '/').split('?')[0]
  if (pathname === FRONTEND_LOG_ENDPOINT) {
    return false
  }

  if (verbose || aborted || statusCode >= 400) {
    return true
  }

  if (isApiPath(pathname)) {
    return true
  }

  if (IGNORED_DEV_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return false
  }

  if (STATIC_ASSET_REGEX.test(pathname)) {
    return false
  }

  return true
}

function readHeaderFromWriteHead(headers, targetName) {
  if (!headers) {
    return undefined
  }

  const lowerTarget = targetName.toLowerCase()

  if (Array.isArray(headers)) {
    for (let i = 0; i < headers.length - 1; i += 2) {
      if (String(headers[i]).toLowerCase() === lowerTarget) {
        return headers[i + 1]
      }
    }
    return undefined
  }

  if (typeof headers === 'object') {
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === lowerTarget) {
        return value
      }
    }
  }

  return undefined
}

function parseErrorMessageFromChunks(chunks) {
  if (!chunks.length) {
    return ''
  }

  try {
    const raw = Buffer.concat(chunks).toString('utf8').trim()
    if (!raw) {
      return ''
    }
    const body = JSON.parse(raw)
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      const msg = body.message || body.error
      if (typeof msg === 'string' && msg.trim()) {
        return msg.trim()
      }
    }
  } catch {
    // Nem JSON formátumú válasz
  }

  return ''
}

function writeBrowserEventLog(payload) {
  if (!payload || typeof payload !== 'object') {
    return
  }

  const timestamp = sanitizeText(payload.timestamp, 32) || formatTimestamp()
  const flowMeta = FLOW_TAGS[payload.flow] || FLOW_TAGS['browser->fe']
  const { icon, color, method, stream } = getLevelMeta(payload.level, sanitizeText(payload.icon, 4))
  const category = (sanitizeText(payload.category, 12) || 'ESEMÉNY').toUpperCase().padEnd(8)
  const message = sanitizeText(payload.message, 400)
  const detail = sanitizeText(payload.detail, 400)

  if (!message) {
    return
  }

  const prefix = colorize(`[${timestamp}]`, ANSI.dim, stream)
  const flowBadge = colorize(flowMeta.label, flowMeta.color, stream)
  const categoryText = colorize(category, color, stream)

  let line = `${prefix} ${icon} ${flowBadge} ${categoryText} ${message}`
  if (payload.error) {
    line += ` | Hiba: ${sanitizeText(payload.error, 300)}`
  }

  console[method](line)

  if (detail) {
    const detailLine = `   ↳ Részletek: ${detail}`
    if (method === 'error') {
      console.error(detailLine)
    } else {
      console[method](colorize(detailLine, ANSI.dim, stream))
    }
  }
}

function handleFrontendLogBridge(req, res) {
  if (req.method !== 'POST') {
    res.statusCode = 405
    res.end()
    return
  }

  const chunks = []
  let receivedBytes = 0
  let overflow = false

  req.on('data', (chunk) => {
    receivedBytes += chunk.length
    if (receivedBytes > MAX_BRIDGE_BODY_BYTES) {
      overflow = true
      return
    }
    chunks.push(chunk)
  })

  req.on('end', () => {
    if (!overflow && chunks.length) {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        writeBrowserEventLog(parsed)
      } catch {
        // Érvénytelen JSON payload figyelmen kívül hagyása
      }
    }
    res.statusCode = 204
    res.end()
  })

  req.on('error', () => {
    if (!res.writableEnded) {
      res.statusCode = 204
      res.end()
    }
  })
}

function createRequestLoggerMiddleware({ verbose }) {
  return function viteRequestLogger(req, res, next) {
    const requestUrl = req.originalUrl || req.url || '/'
    const pathname = requestUrl.split('?')[0]

    if (pathname === FRONTEND_LOG_ENDPOINT) {
      handleFrontendLogBridge(req, res)
      return
    }

    const startTime = process.hrtime.bigint()

    let writeHeadContentType = ''
    let writeHeadContentEncoding = ''
    let capturedBytes = 0
    const errorChunks = []

    const originalWriteHead = res.writeHead.bind(res)
    res.writeHead = (...args) => {
      const maybeHeaders = typeof args[1] === 'string' ? args[2] : args[1]
      const ct = readHeaderFromWriteHead(maybeHeaders, 'content-type')
      const ce = readHeaderFromWriteHead(maybeHeaders, 'content-encoding')
      if (ct) {
        writeHeadContentType = String(ct)
      }
      if (ce) {
        writeHeadContentEncoding = String(ce)
      }
      return originalWriteHead(...args)
    }

    const collectChunk = (chunk, encoding) => {
      if (res.statusCode < 400 || !chunk || typeof chunk === 'function') {
        return
      }

      const contentEncoding =
        writeHeadContentEncoding || String(res.getHeader('content-encoding') || '')
      if (contentEncoding) {
        return
      }

      const contentType = writeHeadContentType || String(res.getHeader('content-type') || '')
      if (contentType && !contentType.toLowerCase().includes('json')) {
        return
      }

      const buffer = Buffer.isBuffer(chunk)
        ? chunk
        : chunk instanceof Uint8Array
          ? Buffer.from(chunk)
          : typeof chunk === 'string'
            ? Buffer.from(chunk, typeof encoding === 'string' ? encoding : 'utf8')
            : null

      if (!buffer || capturedBytes + buffer.length > MAX_ERROR_BODY_BYTES) {
        return
      }

      capturedBytes += buffer.length
      errorChunks.push(buffer)
    }

    const originalWrite = res.write.bind(res)
    res.write = (...args) => {
      collectChunk(args[0], args[1])
      return originalWrite(...args)
    }

    const originalEnd = res.end.bind(res)
    res.end = (...args) => {
      collectChunk(args[0], args[1])
      return originalEnd(...args)
    }

    let logged = false

    const writeLog = (aborted = false) => {
      if (logged) {
        return
      }
      logged = true

      const statusCode = res.statusCode
      if (!shouldLogRequest(requestUrl, statusCode, aborted, verbose)) {
        return
      }

      const timestamp = formatTimestamp()
      const apiRequest = isApiPath(requestUrl)
      const flowMeta = apiRequest ? FLOW_TAGS['fe->be'] : FLOW_TAGS['browser->fe']
      const method = (req.method || 'GET').toUpperCase().padEnd(8)
      const duration = formatDuration(startTime)

      if (aborted) {
        const prefix = colorize(`[${timestamp}]`, ANSI.dim, process.stderr)
        const flowBadge = colorize(flowMeta.label, flowMeta.color, process.stderr)
        const statusText = colorize('MEGSZAKÍTVA', ANSI.yellow, process.stderr)
        console.warn(
          `${prefix} ⚠️ ${flowBadge} ${method} ${requestUrl} -> ${statusText} (${duration}) | A kliens bontotta a kapcsolatot`,
        )
        return
      }

      const { icon, color, level, stream } = getStatusMeta(statusCode)
      const displayIcon = !apiRequest && statusCode < 400 ? '🌐' : icon
      const prefix = colorize(`[${timestamp}]`, ANSI.dim, stream)
      const flowBadge = colorize(flowMeta.label, flowMeta.color, stream)
      const coloredStatus = colorize(String(statusCode), color, stream)
      const durationText = colorize(`(${duration})`, ANSI.dim, stream)
      const label = apiRequest ? method : 'OLDAL'.padEnd(8)
      const targetText = apiRequest ? requestUrl : `${(req.method || 'GET').toUpperCase()} ${requestUrl}`

      let line = `${prefix} ${displayIcon} ${flowBadge} ${label} ${targetText} -> ${coloredStatus} ${durationText}`

      if (statusCode >= 400) {
        const errorReason = parseErrorMessageFromChunks(errorChunks) || res.statusMessage
        if (errorReason) {
          line += ` | Hiba: ${errorReason}`
        }
      }

      console[level](line)
    }

    res.on('finish', () => writeLog(false))
    res.on('close', () => {
      if (!res.writableEnded) {
        writeLog(true)
      }
    })

    return next()
  }
}

function attachToViteServer(server, { disabled, verbose }) {
  if (disabled) {
    return
  }

  server.middlewares.use(createRequestLoggerMiddleware({ verbose }))

  if (typeof server.printUrls === 'function') {
    const originalPrintUrls = server.printUrls.bind(server)
    server.printUrls = () => {
      originalPrintUrls()
      console.log(
        '📝 Frontend naplózás aktív (Böngésző -> Frontend -> Backend) – minden kattintás, esemény és API kérés megjelenik alább:',
      )
    }
  }
}

export function requestLoggerPlugin() {
  let options = {
    disabled:
      process.env.REQUEST_LOGGING === 'false' ||
      process.env.VITE_REQUEST_LOGGING === 'false',
    verbose:
      process.env.REQUEST_LOGGING_ALL === 'true' ||
      process.env.VITE_REQUEST_LOGGING_ALL === 'true',
  }

  return {
    name: 'petofi-request-logger',
    configResolved(config) {
      const env = loadEnv(config.mode, config.envDir || config.root, '')
      const requestLogging = process.env.REQUEST_LOGGING ?? env.REQUEST_LOGGING
      const viteRequestLogging =
        process.env.VITE_REQUEST_LOGGING ?? env.VITE_REQUEST_LOGGING
      const requestLoggingAll =
        process.env.REQUEST_LOGGING_ALL ?? env.REQUEST_LOGGING_ALL
      const viteRequestLoggingAll =
        process.env.VITE_REQUEST_LOGGING_ALL ?? env.VITE_REQUEST_LOGGING_ALL

      options = {
        disabled: requestLogging === 'false' || viteRequestLogging === 'false',
        verbose: requestLoggingAll === 'true' || viteRequestLoggingAll === 'true',
      }
    },
    configureServer(server) {
      attachToViteServer(server, options)
    },
    configurePreviewServer(server) {
      attachToViteServer(server, options)
    },
  }
}
