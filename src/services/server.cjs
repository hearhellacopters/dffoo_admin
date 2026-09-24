// @ts-check
/**
 * @typedef {import('node:querystring').ParsedUrlQuery} ParsedUrlQuery
 * @typedef {import('buffer').Buffer} Buffer 
 * @typedef {import('http')} http
 * @typedef {import('https')} https
 * @typedef {import('ws')} WebSocket
 * @typedef {import('http').IncomingMessage} IncomingMessage
 * @typedef {import('http').Server} HTMLServer
 * @typedef {import('http').ServerResponse} ServerResponse
 * @typedef {import('https').Server} HTMLSServer
 * @typedef {ServerResponse & {req: IncomingMessage}} res
 * @typedef {{server?: HTMLServer | HTMLSServer, admin_server?: HTMLServer | HTMLSServer, admin_wss?: WebSocketServer, clients: Set<WebSocket>, sessions?: Map<string, boolean>}} INSTANCE
 * @typedef {import('./socket.js.d.ts').RequestMap} RequestMap
 */

const { WebSocketServer } = require("ws");
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');

/**
 * Master function for finding machine IP address.
 * 
 * @returns {string} example `'127.0.0.1'`
 */
function _get_local_IPv4_address() {
    const interfaces = os.networkInterfaces();

    for (const interfaceName in interfaces) {
        const networkInterface = interfaces[interfaceName];

        if (networkInterface) {
            for (const entry of networkInterface) {
                if (!entry.internal && entry.family === 'IPv4') {
                    return entry.address;
                }
            }
        }
    }

    return '127.0.0.1'; // Default to localhost if no external IPv4 address is found
};

const IP_ADDRESS = _get_local_IPv4_address();

const PORT = 9000;

const SERVER_URL = `http://${IP_ADDRESS}:${PORT}/`;

/**
 * Class Logger. 
 * 
 * ```js 
 * // Start as new if you want to use a timer.
 * const LG = new Logger("timerLabel");
 * // End timer with:
 * LG.end(); // does NOT repect log level
 * ```
 * 
 * Use ``Logger.debug()`` - Debug log. Highest level log. Adds timestamp, filename and line.
 * 
 * Use ``Logger.warn()`` - Warn log. Logs and writes if at warn or above. Adds timestamp.
 * 
 * Use ``Logger.error()``- Error log. Logs and writes if at error or above. Adds timestamp, filename and line.
 * 
 * Use``Logger.info()`` - Info log. Always logs and writes this. No extra info.
 * 
 * Use``Logger.log()`` - For dev use only. A console.log() with file and line info. Does NOT write to log.
 * 
 * Only creates log if matching log level is met.
 */
class Logger {
    /**
     * File path to log
     * @type {string?}
     */
    static logPath = "";

    #label = "";

    #startTime = 0;
    /**
     * Only need a new constructor when using a timer with ``.end()``.
     * 
     * @param {string} label - Label for timer in logs.
     */
    constructor(label) {
        if (typeof label == "string") {
            this.#label = label;
        }
    };

    /**
     * Creates logPath
     */
    static init() {
        this.logPath = "";
    };

    /**
     * Writes to log function.
     * 
     * @param {string} type - log type
     * @param {string} level - file and or location
     * @param {string|number|object|boolean|undefined} text - message
     */
    static write(type, level, text) {
        if (this.logPath == null) {
            this.init();
        }

        var message = text;

        if (typeof message == "number" ||
            typeof message == "boolean") {
            message = `${text}`;
        } else if (typeof message == "object" && !(message instanceof Error)) {
            message = JSON.stringify(text, null, 4);
        } else if (message == undefined) {
            message = "undefined";
        } else if (message instanceof Error) {
            message = "undefined";
        }

        switch (type) {
            case "error":
                console.error(level, message);

                break;
            case "warn":
                console.warn(level, message);

                break;
            case "log":
            default:
                console.log(level, message);

                break;
        }
    }

    /**
     * A ``console.log()`` with file and location.
     * 
     * Does not respect log level or write to log file.
     * 
     * Do NOT use on builds!
     * 
     * Only for temporary dev programming.
     * 
     * @param {any} message - Message to log.
     */
    static log(...message) {
        for (var key = 0; key < message.length; key++) {
            const text = message[key];

            if (typeof text == "number" ||
                typeof text == "boolean"
            ) {
                message[key] = `${text}`;
            } else if (text instanceof Error) {
                message[key] = text.stack;
            } else if (typeof text == "object") {
                message[key] = JSON.stringify(text, null, 4);
            } else if (text == undefined) {
                message[key] = `undefined`;
            }
        }

        const err = new Error();
        // Extract the stack trace information
        const stackTrace = err.stack ? err.stack.split('\n')[2].trim() : "";
        // Updated regular expression to capture file and line information
        const match = stackTrace.match(/\s*at .+ \((.*)\)/) || stackTrace.match(/\s*at (.*)/);
        // Extract the file name, line number, and column number
        const fileName = match ? path.basename(match[1]) : null;

        console.log(`${fileName ? fileName : ""} -`, message.join(" "));
    }

    /**
     * Info log. Always logs and writes this.
     * 
     * No extra info.
     * 
     * @param {any[]} message - Message to log.
     */
    static info(...message) {
        if (this.logPath == null) {
            this.init();
        }

        for (var key = 0; key < message.length; key++) {
            const text = message[key];

            if (typeof text == "number" ||
                typeof text == "boolean"
            ) {
                message[key] = `${text}`;
            } else if (text instanceof Error) {
                message[key] = text.stack;
            } else if (typeof text == "object") {
                message[key] = JSON.stringify(text, null, 4);
            } else if (text == undefined) {
                message[key] = `undefined`;
            }
        }

        this.write("log", `${C_HEX.cyan}[info]${C_HEX.reset}`, message.join(""));
    };

    /**
     * Error log. Logs and writes if at error or above.
     * 
     * Adds timestamp, filename and line.
     * 
     * @param {any[]} message - Message to log
     */
    static error(...message) {
        if (this.logPath == null) {
            this.init();
        }

        for (var key = 0; key < message.length; key++) {
            const text = message[key];

            if (typeof text == "number" ||
                typeof text == "boolean"
            ) {
                message[key] = `${text}`;
            } else if (text instanceof Error) {
                message[key] = text.stack;
            } else if (typeof text == "object") {
                message[key] = JSON.stringify(text, null, 4);
            } else if (text == undefined) {
                message[key] = `undefined`;
            }
        }

        const err = new Error();
        // Extract the stack trace information
        const stackTrace = err.stack ? err.stack.split('\n')[2].trim() : "";
        // Updated regular expression to capture file and line information
        const match = stackTrace.match(/\s*at .+ \((.*)\)/) || stackTrace.match(/\s*at (.*)/);
        // Extract the file name, line number, and column number
        const fileName = match ? path.basename(match[1]) : null;

        const now = new Date();

        let hours = now.getHours();

        const minutes = String(now.getMinutes()).padStart(2, '0');

        const seconds = String(now.getSeconds()).padStart(2, '0');

        hours = hours % 12 || 12;

        this.write("error", `${C_HEX.red}[error][${hours}.${minutes}.${seconds}]${C_HEX.reset} ${fileName ? fileName : ""} -`, message.join(" "));
    };

    /**
     * Warn log. Logs and writes if at warn or above.
     * 
     * Adds timestamp.
     * 
     * @param {any[]} message - Message to log
     */
    static warn(...message) {
        if (this.logPath == null) {
            this.init();
        }

        for (var key = 0; key < message.length; key++) {
            const text = message[key];

            if (typeof text == "number" ||
                typeof text == "boolean"
            ) {
                message[key] = `${text}`;
            } else if (text instanceof Error) {
                message[key] = text.stack;
            } else if (typeof text == "object") {
                message[key] = JSON.stringify(text, null, 4);
            } else if (text == undefined) {
                message[key] = `undefined`;
            }
        }

        const now = new Date();

        let hours = now.getHours();

        const minutes = String(now.getMinutes()).padStart(2, '0');

        const seconds = String(now.getSeconds()).padStart(2, '0');

        hours = hours % 12 || 12;

        this.write("warn", `${C_HEX.magenta}[warn] [${hours}.${minutes}.${seconds}]${C_HEX.reset}`, message.join(" "));
    };

    /**
     * Debug log. Highest level log.
     * 
     * Adds timestamp, filename and line.
     * 
     * @param {any[]} message - Message to log
     */
    static debug(...message) {
        if (this.logPath == null) {
            this.init();
        }

        for (var key = 0; key < message.length; key++) {
            const text = message[key];

            if (typeof text == "number" ||
                typeof text == "boolean"
            ) {
                message[key] = `${text}`;
            } else if (text instanceof Error) {
                message[key] = text.stack;
            } else if (typeof text == "object") {
                message[key] = JSON.stringify(text, null, 4);
            } else if (text == undefined) {
                message[key] = `undefined`;
            }
        }

        const err = new Error();
        // Extract the stack trace information
        const stackTrace = err.stack ? err.stack.split('\n')[2].trim() : "";
        // Updated regular expression to capture file and line information
        const match = stackTrace.match(/\s*at .+ \((.*)\)/) || stackTrace.match(/\s*at (.*)/);
        // Extract the file name, line number, and column number
        const fileName = match ? path.basename(match[1]) : null;

        const now = new Date();

        let hours = now.getHours();

        const minutes = String(now.getMinutes()).padStart(2, '0');

        const seconds = String(now.getSeconds()).padStart(2, '0');

        hours = hours % 12 || 12;

        this.write("log", `${C_HEX.green}[debug][${hours}.${minutes}.${seconds}]${C_HEX.reset} ${fileName ? fileName : ""} -`, message.join(" "));
    }
};

const CURRENT_CONST_VALUES = {
    ARGV: {},
    DIR_NAME: 'c:\\Users\\D\\Documents\\NodeProjects\\dffoo_server',
    ENV_FILE_PATH: 'c:\\Users\\D\\Documents\\NodeProjects\\dffoo_server\\.env',
    CURRENT_ENV_VALUES: {
        BACKUP: 30,
        VER: 'GL',
        IP_ADDRESS: '192.168.0.110',
        PORT: '8000',
        USE_HTTPS: false,
        ADMIN_PANEL: true,
        ADMIN_PORT: '8081',
        ADMIN_USERNAME: 'admin',
        ADMIN_PASSWORD: 'password',
        COOP: false,
        COOP_PORT: "5055",
        LOG_LEVEL: 'debug'
    },
    DEFAULT_ENV_VALUES: [
        {
            desc: '; How often a DB backup is made in minutes.',
            key: 'BACKUP',
            value: '30'
        },
        { desc: '; Version of the game to run.', key: 'VER', value: 'GL' },
        {
            desc: '; For statically setting the IP Address of the host machine.',
            key: 'IP_ADDRESS',
            value: ''
        },
        {
            desc: '; Port to run the server on.',
            key: 'PORT',
            value: '8000'
        },
        {
            desc: '; Uses https server instead of http. Must have key.pem & cert.pem in program root directory.',
            key: 'USE_HTTPS',
            value: 'false'
        },
        {
            desc: '; Enables the admin panel website at http://localhost:[ADMIN_PORT]/adminPanel',
            key: 'ADMIN_PANEL',
            value: 'true'
        },
        {
            desc: '; Port to run admin panel on.',
            key: 'ADMIN_PORT',
            value: '8081'
        },
        {
            desc: '; Admin panel username.',
            key: 'ADMIN_USERNAME',
            value: 'admin'
        },
        {
            desc: '; Admin panel password.',
            key: 'ADMIN_PASSWORD',
            value: 'password'
        },
        {
            desc: '; Enables the Photon co-op UDP server.',
            key: 'COOP',
            value: 'false'
        },
        {
            desc: '; UDP port for the Photon co-op server. The client always expects 5055.',
            key: 'COOP_PORT',
            value: '5055'
        },
        {
            desc: '; Logger level.\n' +
                '; debug = Logs everything\n' +
                '; warn  = Logs basic and stuff to look out for\n' +
                '; error = Logs just info and errors\n' +
                '; info  = Just the basics are logged\n' +
                '; Recommended as "error"',
            key: 'LOG_LEVEL',
            value: 'error'
        }
    ],
    BACKUP: 30,
    SERVER_DB_PATH: 'c:\\Users\\D\\Documents\\NodeProjects\\dffoo_server\\db\\server.json',
    USERS_DB_PATH: 'c:\\Users\\D\\Documents\\NodeProjects\\dffoo_server\\db\\GL\\users.db',
    SERVER_VERSION: '0.0.1',
    USE_HTTPS: false,
    LOG_LEVEL: 'debug',
    VER: 'GL',
    IP_ADDRESS: '192.168.0.110',
    PORT: '8000',
    SERVER_URL: 'http://192.168.0.110:8000/',
    CLIENT_MVER: 35500100,
    CLIENT_VER: { GL: 1035001, JP: 1082000 },
    ADMIN_PANEL: true,
    ADMIN_PORT: '8081',
    ADMIN_USERNAME: 'admin',
    ADMIN_PASSWORD: 'password',
    COOP: false,
    COOP_PORT: "5055",
    MACHINE_ARCH: 'x64',
    MACHINE_OS: 'win32'
}

/**
 * Base path where server is running.
 * 
 * @returns {string} directory name
 */
function _get_dir_name() {
    // @ts-ignore
    if (process.pkg) {
        return path.dirname(process.execPath);
    } else {
        return process.cwd();
    }
};

const DIR_NAME = _get_dir_name();

/**
 * @type {string[]}
 */
const CURRENT_LOG = [];

/**
 * For console log colors
 * 
 * @readonly
 * @enum {any}
 */
const C_HEX = {
    black: '\x1b[30m',
    30: "#000000",
    red: '\x1b[31m',     // error
    31: "#db6a6a",
    green: '\x1b[32m',   // debug
    32: "#05a905",
    yellow: '\x1b[33m',
    33: "#cece05",
    blue: '\x1b[34m',
    34: "#03a9f4",
    magenta: '\x1b[35m', // warn
    35: "#c965c9",
    cyan: '\x1b[36m',    // info
    36: "#00bcd4",
    white: '\x1b[37m',
    37: "#ffffff",
    grey: '\x1b[90m',
    90: "#808080",
    reset: '\x1b[0m',    // ending
    ansiToHtml: ansiToHtml
};

/**
 * Converts ANSI color codes to HTML spans.
 * Supports standard 30-37 foreground colors + reset.
 * 
 * @param {string} input 
 */
function ansiToHtml(input) {
    const ansiRegex = /\x1b\[(\d+)m/g;

    let result = "";

    let lastIndex = 0;

    let openSpan = false;

    /**
     * escapeHtml
     * 
     * @param {string} str 
     */
    function escapeHtml(str) {
        return str
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    }

    /**
     * Converts URLs in text into clickable links.
     * Must be called AFTER escapeHtml.
     * @param {string} text
     * @returns {string}
     */
    function linkify(text) {
        const urlRegex = /\b((https?:\/\/|www\.)[^\s<]+)/gi;

        return text.replace(urlRegex, (url) => {
            const href = url.startsWith("http") ? url : `https://${url}`;

            return `<a class="hyperlink clicky" href="${href}" target="_blank" rel="noopener noreferrer">${url}</a>`;
        });
    }

    let match;

    while ((match = ansiRegex.exec(input)) !== null) {
        const code = parseInt(match[1], 10);

        const textChunk = input.slice(lastIndex, match.index);

        result += escapeHtml(textChunk);

        lastIndex = ansiRegex.lastIndex;

        if (code === 0) {
            if (openSpan) {
                result += "</span>";

                openSpan = false;
            }

            continue;
        }

        // @ts-ignore
        if (C_HEX[code] != undefined) {
            if (openSpan) result += "</span>";
            // @ts-ignore
            result += `<span style="color:${C_HEX[code]}">`;

            openSpan = true;
        }
    }

    result += linkify(escapeHtml(escapeHtml(input.slice(lastIndex))));

    if (openSpan) result += "</span>";

    return result;
};

/**
 * @type {INSTANCE}
 */
const INSTANCE = {
    clients: new Set()
};

/**
 * Creates admin panel server
 */
async function admin_panel() {
    const ADMIN_URL = `http://${IP_ADDRESS}:${PORT}/`;

    INSTANCE.clients = new Set();

    INSTANCE.admin_server != undefined ? INSTANCE.admin_server : INSTANCE.admin_server = http.createServer(async (req, res) => {
        if (req.method === 'OPTIONS') {
            // Set CORS headers
            res.setHeader('Access-Control-Allow-Origin', '*'); // Allow requests from any origin

            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); // Allow these HTTP methods

            res.setHeader('Access-Control-Allow-Credentials', 'true'); // Allow credentials (e.g., cookies)

            res.writeHead(200);

            res.end();

            return;
        } else if (
            req.method === 'POST' ||
            req.method === 'GET' ||
            req.method === "PUT"
        ) {
            // everything is handled here.
            _admin_route(req, res, ADMIN_URL);
        } else {
            const ipAddress = req && req.socket && req.socket.remoteAddress && req.socket.remoteAddress.replace(/::ffff:/, "");

            Logger.warn(`${ipAddress} req method outside of POST / GET / PUT for Admin Panel: ` + req.method);

            res.writeHead(404, { 'Content-Type': 'text/plain' });

            res.end('Not Found');

            return;
        }
    });

    INSTANCE.admin_wss != undefined ? INSTANCE.admin_wss : INSTANCE.admin_wss = new WebSocketServer({ noServer: true });
    /**
     * Broadcast message to all connected admin clients.
     * 
     * @param {{type: string, id: number, payload: any}} message 
     */
    function broadcast(message) {
        const payload = JSON.stringify(message);

        for (const client of INSTANCE.clients) {
            if (client.readyState === 1) {
                client.send(payload);
            }
        }
    };
    /**
     * Send message to client
     * 
     * @param {WebSocket} ws 
     * @param {any} message 
     */
    function send(ws, message) {
        if (ws.readyState === 1) {
            ws.send(JSON.stringify(message));
        }
    };

    /**
     * Simple increaing number for ids on WebSocket messages
     */
    var ID = 0;

    /**
     * Intercept console methods so existing console.log 
     * calls still work normally while also streaming 
     * to admin panel.
     */
    function interceptConsole() {
        const originalLog = console.log;

        const originalError = console.error;

        const originalWarn = console.warn;

        const regexRemove = /\x1b\[[0-9;]*[mG]/g;

        console.log = (...args) => {
            originalLog(...args);

            const message = args.join(" ");

            if (INSTANCE.clients.size != 0) {
                broadcast({ type: "log", id: ID++, payload: { text: message.replace(regexRemove, ''), html: C_HEX.ansiToHtml(message) } });
            }
        };

        console.error = (...args) => {
            originalError(...args);

            const message = args.join(" ");

            if (INSTANCE.clients.size != 0) {
                broadcast({ type: "log", id: ID++, payload: { text: message.replace(regexRemove, ''), html: C_HEX.ansiToHtml(message) } });
            }
        };

        console.warn = (...args) => {
            originalWarn(...args);

            const message = args.join(" ");

            if (INSTANCE.clients.size != 0) {
                broadcast({ type: "log", id: ID++, payload: { text: message.replace(regexRemove, ''), html: C_HEX.ansiToHtml(message) } });
            }
        };
    };

    /**
     * Critical: Authenticate BEFORE upgrade.
     */
    INSTANCE.admin_server.on("upgrade", (request, socket, head) => {
        INSTANCE.admin_wss?.handleUpgrade(request, socket, head, (ws) => {
            INSTANCE.admin_wss?.emit("connection", ws, request);
        });
    });

    INSTANCE.admin_wss.on("connection", (ws) => {
        INSTANCE.clients.add(ws);

        ws.on("message", async (raw) => {
            try {
                const msg = JSON.parse(raw.toString());

                if (msg.type != undefined) {
                    _admin_websocket_functions(send, ws, msg, ID++);
                } else {
                    send(ws, {
                        type: "error",
                        id: msg.id,
                        payload: {
                            message: "Unknown action"
                        }
                    });
                }
            } catch {
                send(ws, {
                    type: "error",
                    payload: {
                        message: "Invalid message format"
                    }
                });
            }
        });

        ws.on("close", () => INSTANCE.clients.delete(ws));
    });

    interceptConsole();
    // Start the Admin Panel
    INSTANCE.admin_server.listen(PORT, () => {
        Logger.info(`Admin Panel active on ${C_HEX.cyan}${ADMIN_URL}adminPanel${C_HEX.reset}`);
    });
};

/**
 * URL without the base.
 * 
 * @param {string|undefined} requestUrl - URL string
 * @returns {string} string
 */
function get_endpoint(requestUrl = "") {
    const parsedUrl = new URL(requestUrl, SERVER_URL);

    return parsedUrl.pathname;
};

/**
 * Function that handles all admin routing.
 * 
 * If the route isn't defined here, it doesn't have an endpoint.
 * 
 * @async
 * @param { IncomingMessage } req - Message Request
 * @param { res } res - Message Response
 * @param { string } ADMIN_URL - url to endpoint
 */
async function _admin_route(req, res, ADMIN_URL) {
    /**
     * @type {Buffer[]}
     */
    var _body = [];

    req.on('data', (chunk) => {
        _body.push(chunk);
    });

    req.on('end', () => {
        const body = Buffer.concat(_body);

        const parsedUrl = new URL(req.url || "", ADMIN_URL);

        const urlParams = parsedUrl.searchParams;

        const ipAddress = req && req.socket && req.socket.remoteAddress && req.socket.remoteAddress.replace(/::ffff:/, "") || "";

        const endpoint = get_endpoint(req.url);

        if (/\/test$/.test(endpoint)) {
            Logger.info("Test log");

            Logger.warn("Warning log");

            Logger.error("Error log");

            Logger.debug("Debug log");

            res.writeHead(200, { 'Content-Type': 'text/plain' });

            res.end('ping');
        } else {
            _handle_admin_route(body, endpoint, urlParams, ipAddress, res);
        }
    });
};

/**
 * Check if a file exist.
 * 
 * @param {string} filePath - Path to file to check.
 * @returns {boolean} if exists
 */
function fileExists(filePath) {
    try {
        fs.accessSync(filePath, fs.constants.F_OK);

        return true;  // File exists
    } catch (error) {
        // @ts-ignore
        if (error.code === 'ENOENT') {
            return false;  // File does not exist
        } else {
            Logger.error(error); // Other errors

            return false;
        }
    }
};

/**
 * Function for serving the admin website data.
 * 
 * @param {Buffer} body - Messge Body
 * @param {string} file - Requested File
 * @param {URLSearchParams} urlParams - URL Params
 * @param {string|undefined} ipAddress - ip address of request
 * @param {ServerResponse} res - Message Response
 */
function _handle_admin_route(body, file, urlParams, ipAddress = "", res) {
    const isFile = /^.+\.(css|js|jpg|jpeg|gif|png|ico|gz|svg|svgz|ttf|otf|woff|woff2|eot|mp4|ogg|ogv|webm|webp|zip|swf)$/;
    // get endpoint requested file
    if (!isFile.test(file)) {
        file = 'index.html';
    }
    // Construct the path to the file in the adminPanel folder
    const indexPath = path.join(DIR_NAME, "dist", file);

    if (!fileExists(indexPath)) {
        Logger.error(`Asset missing for admin page: ${indexPath}`);

        res.writeHead(404, { 'Content-Type': 'text/plain' });

        res.end("Not Found");

        return;
    }
    // Read the content of the file
    fs.readFile(indexPath, (err, data) => {
        if (err) {
            Logger.error(`Asset missing for admin page: ${indexPath}`);

            res.writeHead(500, { 'Content-Type': 'text/plain' });

            res.end("Not Found");
        } else {
            var mime;

            switch (path.extname(indexPath)) {
                case ".txt":
                    mime = 'text/plain';
                    break;
                case ".json":
                    mime = 'application/json';
                    break;
                case ".js":
                    mime = 'text/javascript';
                    break;
                case ".jsx":
                    mime = 'text/javascript';
                    break;
                case ".css":
                    mime = 'text/css';
                    break;
                case ".html":
                    mime = 'text/html';
                    break;
                case ".ico":
                    mime = "image/x-icon";
                    break;
                default:
                    mime = 'text/plain';
                    break;
            }

            res.setHeader("Content-Type", mime);

            res.end(data);
        }
    });
};

/**
 * Updates or insert environment variable in .env file.
 * 
 * @example
 * ```js
 * updateEnvVariable({"API_KEY": "new-secret-key"});
 * ```
 * 
 * @param {{[key: string]: string}} updateValues - key and value to change
 */
function updateEnvVariable(updateValues) {
    const keys = Object.keys(updateValues);

    var updated = false;

    const updatedValues = [];

    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];

        const value = updateValues[key];
        // @ts-ignore
        if (CURRENT_CONST_VALUES.CURRENT_ENV_VALUES[key] != value) {
            // @ts-ignore
            CURRENT_CONST_VALUES.CURRENT_ENV_VALUES[key] = value;

            updatedValues.push({ key: key, value: value });

            updated = true;
        }
    }

    if (updated) {
        Logger.info(`Updated .env values:`);

        for (let i = 0; i < updatedValues.length; i++) {
            const el = updatedValues[i];

            Logger.info(`     ${el.key}="${el.value}"`);
        }

        Logger.info(`Please restart server for changes to take affect.`);

        return true;
    }

    return false;
};

/**
 * Restarts server
 * 
 * @param {boolean?} closeAdmin
 */
async function restart(closeAdmin = false) {
    if (closeAdmin) {
        await new Promise((resolve) => {
            if (INSTANCE.admin_server == undefined) {
                resolve(true);
            } else {
                INSTANCE.admin_server.close(resolve);

                INSTANCE.admin_server == undefined;
            }
        });

        await new Promise((resolve) => {
            if (INSTANCE.admin_wss == undefined) {
                resolve(true);
            } else {
                INSTANCE.admin_wss.close(resolve);

                INSTANCE.admin_wss == undefined;
            }
        });

        //INSTANCE.sessions?.clear();

        for (const ws of INSTANCE.clients) {
            ws.close();
        }

        await admin_panel();
    }

    Logger.info("Restart complete!");
};

/**
 * 
 * @param {Date|string|number|undefined} date - ``new Date()`` by default
 * @returns 
 */
function humanReadable(date = undefined) {
    if (date != undefined) {
        if (typeof date == "string" ||
            typeof date == "number"
        ) {
            date = new Date(date);
        } else if (!(date instanceof Date)) {
            Logger.error("Date must be an instanceof new Date()");
        }
    } else {
        date = new Date();
    };

    return new Intl.DateTimeFormat('en-US', {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'UTC',
        weekday: "short",
    }).format(date);
};

const serverDB = {
    "ins_id": 100000000,
    "uid": 1000000,
    "player_id": 100000002,
    "player_accounts": 23,
    /**
     * @type {{GL: {iOS?: string, Android?: string}, JP: {iOS?: string, Android?: string}}}
     */
    "assets": {
        "GL": {
            "iOS": "839e68579466558d31917fdfd4154524114623b6b23df15b310274a741075522",
            //"Android": "ce8546797ce3769afccfa21d96d8871f86eb5006101965ac8985c83c331c4c17"
        },
        "JP": {
            "Android": "c800cf2effe770887ef0f41e1d1bbf34dff2e74774d77f1d1bf11a4862866d19",
            "iOS": "0fd0761ab659ee763ca6b6911d738cf2f8c0e699c1137b1068a1b414d11bfc3a"
        }
    },
    "patches": [
        {
            "name": "Default_GL_Patch",
            "patch_version": "0.0.1",
            "game_version": "GL",
            "requires": [],
            "conflicts": [],
            "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc"
        }
    ]
};

/**
 * Available patch list served by getPatches.
 *
 * Covers the dependency edge cases:
 * - Default_GL_Patch : installed at 0.0.1, update available (0.0.2)
 * - dummy_patch      : installable, requirement (Default_GL_Patch) satisfied
 * - dummy_patch2     : blocked, needs server 0.0.2 (mock runs 0.0.1)
 * - dummy_patch3     : blocked, requires dummy_patch2 which is not installed
 * - legacy_balance_patch : blocked, conflicts with installed Default_GL_Patch
 * - dummy_patch4 / dummy_patch5 / summer_event_patch : filler entries so the
 *   patches page pagination has more than one page
 */
const PATCH_LIST = [
    {
        "name": "Default_GL_Patch",
        "file": "Default_GL_Patch.zip",
        "patch_version": "0.0.2",
        "game_version": "GL",
        "min_server_version": "0.0.1",
        "desc": "Required patch to play the GL version of the game.",
        "requires": [],
        "conflicts": [],
        "hash": "577e80f5fd7567e878b22d71f415c06076038c4ce7308ebc40ad63019204802c",
        "files": [
            {
                "name": "Default_GL_Patch.zip.001",
                "mega": "VnJwgQgQ#hzdi5C_oLEf_e_lPntrr5u0GasJk76BhBaZe06cQv6Y",
                "google": "1cfmSUpmemmOLYxEaM_UHLHDmCNnMesML",
                "hash": "120d4a1525dff857be8a17b1efdeec4126f4ed0cd53dcde26312980506e76bcd"
            },
            {
                "name": "Default_GL_Patch.zip.002",
                "mega": "86ZAhLIb#LzP_WytBg2yrERwHeYC38qVjMxLsn9GBNnSXDeYVWLk",
                "google": "1iU2p6L97kLMcBFE3L3qyVFPE5T0XDYGm",
                "hash": "1c20ac062857fa18fd896323a2626262f6dfb88950205fb5109edc72a9e7842f"
            }
        ]
    },
    {
        "name": "dummy_patch",
        "file": "dummy_patch.zip",
        "patch_version": "0.0.1",
        "game_version": "GL",
        "min_server_version": "0.0.1",
        "desc": "Not a real patch.",
        "requires": [
            {
                "name": "Default_GL_Patch",
                "patch_version": "0.0.1"
            }
        ],
        "conflicts": [],
        "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc",
        "files": [
            {
                "name": "dummy_patch.zip",
                "mega": "1yIGyB4J#rO6G16179UuLTJiHhdwdcUOBsCxY52J4CfWfJ75XpQ4",
                "google": "1XeJ1uf5feK6Gxi4YqndHSoXgIvffpIIV",
                "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc"
            }
        ]
    },
    {
        "name": "dummy_patch2",
        "file": "dummy_patch2.zip",
        "patch_version": "0.0.2",
        "game_version": "JP",
        "min_server_version": "0.0.2",
        "desc": "Not a real patch 2.",
        "requires": [],
        "conflicts": [
            {
                "name": "dummy_patch",
                "patch_version": "0.0.1"
            }
        ],
        "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc",
        "files": [
            {
                "name": "dummy_patch2.zip",
                "mega": "1yIGyB4J#rO6G16179UuLTJiHhdwdcUOBsCxY52J4CfWfJ75XpQ4",
                "google": "1XeJ1uf5feK6Gxi4YqndHSoXgIvffpIIV",
                "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc"
            }
        ]
    },
    {
        "name": "dummy_patch3",
        "file": "dummy_patch3.zip",
        "patch_version": "0.0.1",
        "game_version": "JP",
        "min_server_version": "0.0.1",
        "desc": "Not a real patch 3. Requires dummy_patch2 to be installed first.",
        "requires": [
            {
                "name": "dummy_patch2",
                "patch_version": "0.0.2"
            }
        ],
        "conflicts": [],
        "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc",
        "files": [
            {
                "name": "dummy_patch3.zip",
                "mega": "1yIGyB4J#rO6G16179UuLTJiHhdwdcUOBsCxY52J4CfWfJ75XpQ4",
                "google": "1XeJ1uf5feK6Gxi4YqndHSoXgIvffpIIV",
                "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc"
            }
        ]
    },
    {
        "name": "legacy_balance_patch",
        "file": "legacy_balance_patch.zip",
        "patch_version": "0.0.1",
        "game_version": "GL",
        "min_server_version": "0.0.1",
        "desc": "Old balance data. Can not be installed alongside Default_GL_Patch.",
        "requires": [],
        "conflicts": [
            {
                "name": "Default_GL_Patch",
                "patch_version": "0.0.1"
            }
        ],
        "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc",
        "files": [
            {
                "name": "legacy_balance_patch.zip",
                "mega": "1yIGyB4J#rO6G16179UuLTJiHhdwdcUOBsCxY52J4CfWfJ75XpQ4",
                "google": "1XeJ1uf5feK6Gxi4YqndHSoXgIvffpIIV",
                "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc"
            }
        ]
    },
    {
        "name": "dummy_patch4",
        "file": "dummy_patch4.zip",
        "patch_version": "0.0.1",
        "game_version": "GL",
        "min_server_version": "0.0.1",
        "desc": "Not a real patch 4.",
        "requires": [],
        "conflicts": [],
        "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc",
        "files": [
            {
                "name": "dummy_patch4.zip",
                "mega": "1yIGyB4J#rO6G16179UuLTJiHhdwdcUOBsCxY52J4CfWfJ75XpQ4",
                "google": "1XeJ1uf5feK6Gxi4YqndHSoXgIvffpIIV",
                "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc"
            }
        ]
    },
    {
        "name": "dummy_patch5",
        "file": "dummy_patch5.zip",
        "patch_version": "0.0.1",
        "game_version": "JP",
        "min_server_version": "0.0.1",
        "desc": "Not a real patch 5.",
        "requires": [],
        "conflicts": [],
        "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc",
        "files": [
            {
                "name": "dummy_patch5.zip",
                "mega": "1yIGyB4J#rO6G16179UuLTJiHhdwdcUOBsCxY52J4CfWfJ75XpQ4",
                "google": "1XeJ1uf5feK6Gxi4YqndHSoXgIvffpIIV",
                "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc"
            }
        ]
    },
    {
        "name": "summer_event_patch",
        "file": "summer_event_patch.zip",
        "patch_version": "0.0.3",
        "game_version": "GL",
        "min_server_version": "0.0.1",
        "desc": "Summer event data. Requires the dummy patch to be installed first.",
        "requires": [
            {
                "name": "dummy_patch",
                "patch_version": "0.0.1"
            }
        ],
        "conflicts": [],
        "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc",
        "files": [
            {
                "name": "summer_event_patch.zip",
                "mega": "1yIGyB4J#rO6G16179UuLTJiHhdwdcUOBsCxY52J4CfWfJ75XpQ4",
                "google": "1XeJ1uf5feK6Gxi4YqndHSoXgIvffpIIV",
                "hash": "866b8e1ffa1ca61f3005e565c5562fd572329745a63643c4928d47fde1e5c1bc"
            }
        ]
    }
];

/**
 * Dummy player accounts. Enough entries to exercise pagination.
 *
 * @type {{id: number, uuid: string, player_id: string, ip_address: string, rebalance: number, version: "GL"|"JP", created_at: string}[]}
 */
const PLAYER_ACCOUNTS = [];

for (let i = 0; i < 23; i++) {
    PLAYER_ACCOUNTS.push({
        id: i + 1,
        uuid: `550e8400-e29b-41d4-a716-4466554400${`${i}`.padStart(2, "0")}`,
        player_id: `Player${100 + i}`,
        ip_address: `192.168.1.${10 + i}`,
        rebalance: i % 3,
        version: i % 4 == 0 ? "JP" : "GL",
        created_at: humanReadable(new Date(2026, 2, i + 1))
    });
}

/**
 * Known user accounts for getSecret. Any other username returns not found
 * (usernames / passwords are one-way hashed on the real server).
 */
const USER_SECRETS = {
    "admin": "12568asd1aqsd",
    "player one": "8yh12hasd8123"
};

/**
 * Test WebSocket functions
 * 
 * @template {keyof RequestMap} T
 * @param {(ws: WebSocket, message: any) => void} send send back to client
 * @param {WebSocket} ws WebSocket client
 * @param {RequestMap[T]["request"]} msg current message
 * @param {number} jobId job unque id
 */
function _admin_websocket_functions(send, ws, msg, jobId) {
    switch (msg.type) {
        case "restartServer":
            {
                Logger.info(`${C_HEX.cyan}Restarting Offline Server...${C_HEX.reset}`);

                send(ws, {
                    type: "restartServer",
                    id: msg.id,
                    payload: {
                        success: true
                    }
                });

                restart(false);
            }
            break;
        case "shutdownServer":
            {
                Logger.info(`${C_HEX.cyan}Exiting Offline Server...${C_HEX.reset}`);

                send(ws, {
                    type: "shutdownServer",
                    id: msg.id,
                    payload: {
                        success: true
                    }
                });

                process.exit(0);
            }
            break;
        case "checkServerVersion":
            {
                // faked here for programming
                if (msg.payload.test == true) {
                    send(ws, {
                        type: "checkServerVersion",
                        id: msg.id,
                        payload: {
                            update: true,
                            version: "0.0.2",
                            urls: [
                                "http://www.google.com"
                            ]
                        }
                    });
                } else {
                    send(ws, {
                        type: "checkServerVersion",
                        id: msg.id,
                        payload: {
                            update: false,
                            version: "0.0.1",
                            urls: []
                        }
                    });
                }
            }
            break;
        case "installAsset":
            {
                const asset = `${msg.payload.version}_${msg.payload.os}`;

                if (!(asset == "GL_Android" || asset == "GL_iOS" || asset == "JP_Android" || asset == "JP_iOS")
                ) {
                    Logger.error(`Input asset is not vaid, "GL_Android", "GL_iOS", "JP_Android" or "JP_iOS" but got: ` + asset);

                    send(ws, {
                        type: "error",
                        id: msg.id,
                        payload: { message: "Unknown asset" }
                    });
                } else {
                    send(ws, {
                        type: "installAsset",
                        id: msg.id,
                        payload: {
                            jobId: jobId,
                            status: "Starting asset install.",
                            progress: 0
                        }
                    });
                }
                // faked here for now
                let percent = 0;

                var supper = "super"

                const interval = setInterval(() => {
                    percent += 10;

                    send(ws, {
                        type: "jobProgress",
                        id: msg.id,
                        payload: {
                            jobId,
                            task: "Installing asset.",
                            status: `Processing but with a ${supper} long string...`,
                            progress: percent
                        }
                    });

                    supper += " super";

                    if (percent >= 100) {
                        clearInterval(interval);

                        serverDB.assets[msg.payload.version][msg.payload.os] = "hash_string";

                        send(ws, {
                            type: "jobComplete",
                            id: msg.id,
                            payload: {
                                jobId,
                                task: "Installing asset.",
                                status: "Asset install complete!",
                                success: true
                            }
                        });
                    }
                }, 500);
            }
            break;
        case "uninstallAsset":
            {
                const asset = `${msg.payload.version}_${msg.payload.os}`;

                if (!(asset == "GL_Android" || asset == "GL_iOS" || asset == "JP_Android" || asset == "JP_iOS")
                ) {
                    Logger.error(`Input asset is not vaid, "GL_Android", "GL_iOS", "JP_Android" or "JP_iOS" but got: ` + asset);

                    send(ws, {
                        type: "error",
                        id: msg.id,
                        payload: { message: "Unknown asset" }
                    });
                } else {
                    send(ws, {
                        type: "uninstallAsset",
                        id: msg.id,
                        payload: {
                            jobId: jobId,
                            status: "Starting asset uninstall.",
                            progress: 0
                        }
                    });
                    // faked here for now
                    let percent = 0;

                    let supper = "super";

                    const interval = setInterval(() => {
                        percent += 10;

                        send(ws, {
                            type: "jobProgress",
                            id: msg.id,
                            payload: {
                                jobId,
                                task: "Uninstalling asset.",
                                status: `Processing but with a ${supper} long string...`,
                                progress: percent
                            }
                        });

                        supper += " super";

                        if (percent >= 100) {
                            clearInterval(interval);

                            delete serverDB.assets[msg.payload.version][msg.payload.os];

                            send(ws, {
                                type: "jobComplete",
                                id: msg.id,
                                payload: {
                                    jobId,
                                    task: "Uninstalling asset.",
                                    status: "Asset uninstall complete!",
                                    success: true
                                }
                            });
                        }
                    }, 500);
                }
            }
            break;
        case "installPatch":
            {
                const patch = PATCH_LIST.find(self => self.name == msg.payload.patch);

                if (patch == undefined) {
                    Logger.error(`Unknown patch for install: ` + msg.payload.patch);

                    send(ws, {
                        type: "error",
                        id: msg.id,
                        payload: { message: "Unknown patch" }
                    });

                    break;
                }

                send(ws, {
                    type: "installPatch",
                    id: msg.id,
                    payload: {
                        jobId: jobId,
                        status: "Starting patch install.",
                        progress: 0
                    }
                });
                // faked here for now
                let percent = 0;

                const interval = setInterval(() => {
                    percent += 10;

                    send(ws, {
                        type: "jobProgress",
                        id: msg.id,
                        payload: {
                            jobId,
                            task: "Installing patch.",
                            status: "Processing...",
                            progress: percent
                        }
                    });

                    if (percent >= 100) {
                        clearInterval(interval);

                        const installed = {
                            name: patch.name,
                            patch_version: patch.patch_version,
                            game_version: patch.game_version,
                            requires: patch.requires,
                            conflicts: patch.conflicts,
                            hasAssets: true,
                            hasConfigs: true,
                            hash: patch.hash
                        };

                        const index = serverDB.patches.findIndex(self => self.name == patch.name);

                        if (index == -1) {
                            // @ts-ignore
                            serverDB.patches.push(installed);
                        } else {
                            // @ts-ignore
                            serverDB.patches[index] = installed;
                        }

                        send(ws, {
                            type: "jobComplete",
                            id: msg.id,
                            payload: {
                                jobId,
                                task: "Installing patch.",
                                status: "Patch install complete!",
                                success: true
                            }
                        });
                    }
                }, 500);
            }
            break;
        case "uninstallPatch":
            {
                const index = serverDB.patches.findIndex(self => self.name == msg.payload.patch);

                if (index == -1) {
                    Logger.error(`Patch is not installed: ` + msg.payload.patch);

                    send(ws, {
                        type: "error",
                        id: msg.id,
                        payload: { message: "Patch is not installed" }
                    });

                    break;
                }

                send(ws, {
                    type: "uninstallPatch",
                    id: msg.id,
                    payload: {
                        jobId: jobId,
                        status: "Starting patch uninstall.",
                        progress: 0
                    }
                });
                // faked here for now
                let percent = 0;

                const interval = setInterval(() => {
                    percent += 10;

                    send(ws, {
                        type: "jobProgress",
                        id: msg.id,
                        payload: {
                            jobId,
                            task: "Uninstalling patch.",
                            status: "Processing...",
                            progress: percent
                        }
                    });

                    if (percent >= 100) {
                        clearInterval(interval);

                        const removeIndex = serverDB.patches.findIndex(self => self.name == msg.payload.patch);

                        if (removeIndex != -1) {
                            serverDB.patches.splice(removeIndex, 1);
                        }

                        send(ws, {
                            type: "jobComplete",
                            id: msg.id,
                            payload: {
                                jobId,
                                task: "Uninstalling patch.",
                                status: "Patch uninstall complete!",
                                success: true
                            }
                        });
                    }
                }, 500);
            }
            break;
        case "deletePlayerAccount":
            {
                send(ws, {
                    type: "deletePlayerAccount",
                    id: msg.id,
                    payload: {
                        success: true
                    }
                });
            }
            break;
        case "deletePlayerID":
            {
                const index = PLAYER_ACCOUNTS.findIndex(self => self.id == msg.payload.id);

                if (index == -1) {
                    send(ws, {
                        type: "deletePlayerID",
                        id: msg.id,
                        payload: {
                            success: false
                        }
                    });
                } else {
                    if(PLAYER_ACCOUNTS[index]?.player_id == "999999999"){
                        send(ws, {
                            type: "error",
                            id: msg.id,
                            payload: {
                                message: "Can't delete dummy account."
                            }
                        });
                    }

                    PLAYER_ACCOUNTS.splice(index, 1);

                    serverDB.player_accounts = PLAYER_ACCOUNTS.length;

                    send(ws, {
                        type: "deletePlayerID",
                        id: msg.id,
                        payload: {
                            success: true
                        }
                    });
                }
            }
            break;
        case "getPlayerAccounts":
            {
                var accounts = PLAYER_ACCOUNTS;

                if (msg.payload.uuid) {
                    // @ts-ignore
                    accounts = PLAYER_ACCOUNTS.filter(self => self.uuid.includes(msg.payload.uuid));
                } else if (msg.payload.player_id) {
                    // @ts-ignore
                    accounts = PLAYER_ACCOUNTS.filter(self => self.player_id.includes(msg.payload.player_id));
                } else if (msg.payload.ip_address) {
                    // @ts-ignore
                    accounts = PLAYER_ACCOUNTS.filter(self => self.ip_address.includes(msg.payload.ip_address));
                }

                send(ws, {
                    type: "getPlayerAccounts",
                    id: msg.id,
                    payload: {
                        success: true,
                        accounts: accounts
                    }
                });
            }
            break;
        case "getSecret":
            {
                const username = msg.payload.username;

                if (!username) {
                    send(ws, {
                        type: "error",
                        id: msg.id,
                        payload: {
                            message: "No username given"
                        }
                    });
                    // @ts-ignore
                } else if (USER_SECRETS[username] == undefined) {
                    send(ws, {
                        type: "getSecret",
                        id: msg.id,
                        payload: {
                            success: false,
                            secret: ""
                        }
                    });
                } else {
                    send(ws, {
                        type: "getSecret",
                        id: msg.id,
                        payload: {
                            success: true,
                            // @ts-ignore
                            secret: USER_SECRETS[username]
                        }
                    });
                }
            }
            break;
        case "switchDevice":
            {
                const account = PLAYER_ACCOUNTS.find(self => self.player_id == msg.payload.player_id);

                if (msg.payload.uuid == undefined || account == undefined) {
                    send(ws, {
                        type: "error",
                        id: msg.id,
                        payload: {
                            message: "Couldn't find account"
                        }
                    });
                } else {
                    account.uuid = msg.payload.uuid;

                    send(ws, {
                        type: "switchDevice",
                        id: msg.id,
                        payload: {
                            success: true
                        }
                    });
                }
            }
            break;
        case "timeRequest":
            {
                send(ws, {
                    type: "timeRequest",
                    id: msg.id,
                    payload: {
                        time: humanReadable()
                    }
                });
            }
            break;
        case "displayURLs":
            {
                send(ws, {
                    type: "displayURLs",
                    id: msg.id,
                    payload: {
                        success: true,
                        data: [
                            {
                                string: true,
                                link: false,
                                text: "test 1",
                            },
                            {
                                string: false,
                                link: true,
                                text: "http://www.google.com"
                            },
                            {
                                string: true,
                                link: false,
                                text: "test 2",
                            },
                            {
                                string: false,
                                link: true,
                                text: "http://www.google.com/test"
                            },
                        ]
                    }
                });
            }
            break;
        case "getPatches":
            {
                send(ws, {
                    type: "getPatches",
                    id: msg.id,
                    payload: PATCH_LIST
                });

            }
            break;
        case "getServerDB":
            {
                send(ws, {
                    type: "getServerDB",
                    id: msg.id,
                    payload: serverDB
                });
            }
            break;
        case "getEnvValues":
            {
                send(ws, {
                    type: "getEnvValues",
                    id: msg.id,
                    payload: CURRENT_CONST_VALUES.CURRENT_ENV_VALUES
                });
            }
            break;
        case "setEnvValues":
            {
                if (Object.keys(msg.payload).length == 0) {
                    send(ws, {
                        type: "error",
                        id: msg.id,
                        payload: {
                            message: "Key Error."
                        }
                    });
                } else {
                    const success = updateEnvVariable(msg.payload);

                    send(ws, {
                        type: "setEnvValues",
                        id: msg.id,
                        payload: {
                            success: success
                        }
                    });
                }
            }
            break;
        case "getConstValues":
            {
                send(ws, {
                    type: "getConstValues",
                    id: msg.id,
                    payload: CURRENT_CONST_VALUES
                });
            }
            break;
        case "startProcess":
            {
                send(ws, {
                    type: "startProcess",
                    id: msg.id,
                    payload: { jobId, status: "Starting...", progress: 0 }
                });

                // faked here for now
                let percent = 0;

                const interval = setInterval(() => {
                    percent += 10;

                    send(ws, {
                        type: "jobProgress",
                        id: msg.id,
                        payload: {
                            jobId,
                            task: "Task name.",
                            status: "Processing...",
                            progress: percent
                        }
                    });

                    if (percent >= 100) {
                        clearInterval(interval);

                        send(ws, {
                            type: "jobComplete",
                            id: msg.id,
                            payload: {
                                jobId,
                                task: "Task name.",
                                status: "File processed successfully",
                                success: true
                            }
                        });
                    }
                }, 500);
            }
            break;
        case "purgeLogs":
            {
                Logger.log(`Deleting non-active log files.`);

                Logger.log(`Non-active log files deleted!`);

                send(ws, {
                    type: "purgeLogs",
                    id: msg.id,
                    payload: {
                        success: true
                    }
                });
            }
            break;
        case "test":
            {
                Logger.info("Test log");

                Logger.warn("Warning log with a super long string to see if the page will wrap the text around or clip it or add a scroll. Also here is some more text and some more. and a hyper link https://www.google.com and another http://localhost:9000");

                Logger.error("Error log");

                Logger.debug("Debug log");

                send(ws, {
                    type: "test",
                    id: msg.id,
                    payload: { message: "Logged test" }
                });
            }
            break;
        case "downloadLog":
            try {
                const fileName = "test.log";

                const data = CURRENT_LOG.join('\n').toString();

                send(ws, {
                    type: "downloadLog",
                    id: msg.id,
                    payload: {
                        name: fileName,
                        text: data
                    }
                });
            } catch (error) {
                Logger.error("downloadLog request error");

                Logger.error(error);
            }
            break;
        default:
            send(ws, {
                type: "error",
                id: msg.id,
                payload: { message: "Unknown action" }
            });
            break;
    }
};

// Starts server
(async function () {
    admin_panel();
})();