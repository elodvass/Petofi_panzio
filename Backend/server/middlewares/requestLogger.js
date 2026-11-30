const ANSI = {
    reset: '\x1b[0m',
    dim: '\x1b[2m',
    green: '\x1b[32m',
    cyan: '\x1b[36m',
    yellow: '\x1b[33m',
    red: '\x1b[31m'
};

function supportsColor(stream) {
    return Boolean(stream && stream.isTTY && !process.env.NO_COLOR);
}

function colorize(text, colorCode, stream) {
    if (!supportsColor(stream)) {
        return text;
    }
    return `${colorCode}${text}${ANSI.reset}`;
}

function formatTimestamp(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function formatDuration(startTime) {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
    return `${durationMs < 10 ? durationMs.toFixed(1) : Math.round(durationMs)} ms`;
}

function getStatusMeta(statusCode) {
    if (statusCode >= 500) {
        return { icon: '❌', color: ANSI.red, level: 'error', stream: process.stderr };
    }
    if (statusCode >= 400) {
        return { icon: '⚠️', color: ANSI.yellow, level: 'warn', stream: process.stderr };
    }
    if (statusCode >= 300) {
        return { icon: '↪️', color: ANSI.cyan, level: 'log', stream: process.stdout };
    }
    return { icon: '✅', color: ANSI.green, level: 'log', stream: process.stdout };
}

function requestLogger(req, res, next) {
    if (process.env.REQUEST_LOGGING === 'false') {
        return next();
    }

    const startTime = process.hrtime.bigint();
    res.locals._requestLoggerActive = true;

    const originalJson = res.json.bind(res);
    res.json = (body) => {
        if (body && typeof body === 'object' && !Array.isArray(body)) {
            const msg = body.message || body.error;
            if (typeof msg === 'string' && msg.trim()) {
                res.locals.responseMessage = msg.trim();
            }
        }
        return originalJson(body);
    };

    let logged = false;

    const writeLog = (aborted = false) => {
        if (logged) {
            return;
        }
        logged = true;

        const timestamp = formatTimestamp();
        const method = req.method.padEnd(7);
        const url = req.originalUrl || req.url;
        const duration = formatDuration(startTime);

        if (aborted) {
            const prefix = colorize(`[${timestamp}]`, ANSI.dim, process.stderr);
            const statusText = colorize('MEGSZAKÍTVA', ANSI.yellow, process.stderr);
            console.warn(
                `${prefix} ⚠️ ${method} ${url} -> ${statusText} (${duration}) | A kliens bontotta a kapcsolatot`
            );
            return;
        }

        const statusCode = res.statusCode;
        const { icon, color, level, stream } = getStatusMeta(statusCode);
        const prefix = colorize(`[${timestamp}]`, ANSI.dim, stream);
        const coloredStatus = colorize(String(statusCode), color, stream);
        const durationText = colorize(`(${duration})`, ANSI.dim, stream);

        let line = `${prefix} ${icon} ${method} ${url} -> ${coloredStatus} ${durationText}`;

        if (statusCode >= 400) {
            const errorReason =
                res.locals.responseMessage ||
                res.locals.serverError?.message ||
                res.statusMessage;
            if (errorReason) {
                line += ` | Hiba: ${errorReason}`;
            }
        }

        console[level](line);

        if (statusCode >= 500 && res.locals.serverError) {
            console.error('   ↳ Szerverhiba részletek:', res.locals.serverError);
        }
    };

    res.on('finish', () => writeLog(false));
    res.on('close', () => {
        if (!res.writableEnded) {
            writeLog(true);
        }
    });

    return next();
}

module.exports = requestLogger;
