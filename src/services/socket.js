//@ts-check
/**
 * @typedef {import('./socket.js.d.ts').RequestMap} RequestMap
 * @typedef {import('./socket.js.d.ts').RequestType} RequestType
 * @typedef {import('./socket.js.d.ts').typeMsgSubscribe} typeMsgSubscribe
 * @typedef {import('./socket.js.d.ts').typeMsgRequests} typeMsgRequests
 * @typedef {import('./socket.js.d.ts').JobState} JobState
 * @typedef {import('./socket.js.d.ts').JobType} JobType
 */

/**
 * Milliseconds a request waits for its reply before it answers a timeout error.
 */
const REQUEST_TIMEOUT = 30000;

/**
 * Message types the server pushes without a matching request.
 *
 * @type {Set<string>}
 */
const SUBSCRIBE_TYPES = new Set(["log", "jobProgress", "jobComplete", "jobState"]);

/**
 * @type {WebSocket?}
 */
let socket = null;
/**
 * @type {ReturnType<typeof setTimeout>?}
 */
let reconnectTimer = null;
/**
 * @type {string}
 */
export let connectionState = "Disconnected";

const stateListeners = new Set();

const messageListeners = new Map();

/**
 * Requests waiting for their reply, by id.
 *
 * @type {Map<number, {resolve: (value: any) => void, timer: ReturnType<typeof setTimeout>}>}
 */
const pendingRequests = new Map();

let requestId = 0;

let reconnectAttempts = 0;

/**
 * The server's one job slot as last reported. `jobState` is pushed right
 * after the socket connects, `jobProgress` / `jobComplete` move it along
 * (they are broadcast to every client, so a job another tab started lands
 * here too, with its `type` unknown).
 *
 * @type {JobState}
 */
let jobState = { running: false, jobId: null, type: null, name: null, task: "", status: "", progress: 0, success: undefined };

const jobListeners = new Set();

const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";

/**
 * In production the page is served by the admin panel itself, so the socket
 * goes to the page's own host. In dev (`npm start`) the page comes from Vite,
 * so the socket goes to the real server named by `VITE_ADMIN_HOST`.
 */
const host = import.meta.env.DEV ? (import.meta.env.VITE_ADMIN_HOST || "127.0.0.1:8080") : window.location.host;

export const webhost = `${protocol}//${host}`;

function notifyState() {
    stateListeners.forEach(fn => fn(connectionState));
};

/**
 *
 * @param {string} state
 */
function setState(state) {
    connectionState = state;

    notifyState();
};

function notifyJob() {
    jobListeners.forEach(fn => fn(jobState));
};

/**
 * Replaces the cached job state and tells the listeners.
 *
 * @param {JobState} state
 */
function setJobState(state) {
    jobState = state;

    notifyJob();
};

/**
 * Answers every request still waiting with an error and forgets them.
 *
 * @param {string} message
 */
function failPending(message) {
    pendingRequests.forEach(({ resolve, timer }, id) => {
        clearTimeout(timer);

        resolve({ type: "error", id: id, payload: { message: message } });
    });

    pendingRequests.clear();
};

function scheduleReconnect() {
    if (reconnectTimer) return;

    reconnectAttempts++;

    const delay = Math.min(1000 * 2 ** reconnectAttempts, 10000);

    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;

        connect();
    }, delay);
};

/**
 * Folds a pushed job message into the cached job state.
 *
 * @param {RequestMap["jobState" | "jobProgress" | "jobComplete"]["response"]} msg
 */
function handleJobMessage(msg) {
    const payload = msg.payload || {};

    if (msg.type === "jobState") {
        setJobState({
            running: !!payload.running,
            jobId: payload.jobId == undefined ? null : payload.jobId,
            type: payload.type || null,
            name: payload.name || null,
            task: payload.task || "",
            status: payload.status || "",
            progress: payload.progress || 0,
            success: undefined
        });

        return;
    }

    if (payload.jobId == undefined) {
        return;
    }
    // the type and the name are only known when the job is the one already cached
    const type = jobState.jobId === payload.jobId ? jobState.type : null;

    const name = jobState.jobId === payload.jobId ? jobState.name : null;

    if (msg.type === "jobProgress") {
        setJobState({
            running: true,
            jobId: payload.jobId,
            type: type,
            name: name,
            task: payload.task,
            status: payload.status,
            progress: payload.progress,
            success: undefined
        });

        return;
    }

    setJobState({
        running: false,
        jobId: payload.jobId,
        type: type,
        name: name,
        task: payload.task,
        status: payload.status,
        progress: payload.success ? 100 : 0,
        success: !!payload.success
    });
};

/**
 * Opens the socket when none is open or connecting.
 *
 * @returns {boolean} whether the socket is open right now (a fresh socket is still connecting)
 */
function connect() {
    if (socket &&
       (socket.readyState === WebSocket.OPEN)
    ){
        return true;
    };

    if (socket &&
       (socket.readyState === WebSocket.CONNECTING)
    ){
        return false;
    }

    setState("Connecting...");

    socket = new WebSocket(webhost);

    socket.addEventListener("close", (event) => {
        setState("Disconnected");

        console.log('Close code:', event.code);

        console.log('Close reason:', event.reason);

        console.log('Was clean close?', event.wasClean);

        failPending("Connection closed.");

        scheduleReconnect();
    });

    socket.addEventListener("open", () => {
        reconnectAttempts = 0;

        setState("Connected");
    });

    socket.addEventListener("error", (event) => {
        setState("Error");

        console.error('WebSocket error occurred:', event);

        console.log('Target readyState:', socket?.readyState);
    });

    socket.addEventListener("message", (event) => {
        /**
         * @type {RequestMap[RequestType]["response"]}
         */
        let msg;

        try {
            msg = JSON.parse(event.data);
        } catch (error) {
            console.error("Unreadable message from the server.", error);

            return;
        }

        if (msg == null || typeof msg !== "object") {
            return;
        }

        /** non {@link typeMsgSubscribe}: the reply to a request */
        if (!SUBSCRIBE_TYPES.has(msg.type)) {
            const pending = pendingRequests.get(msg.id);

            if (pending) {
                clearTimeout(pending.timer);

                pendingRequests.delete(msg.id);

                pending.resolve(msg);
            }

            return;
        }

        if (msg.type !== "log") {
            handleJobMessage(/** @type {any} */(msg));
        }

        const subs = messageListeners.get(msg.type);

        if (subs) {
            subs.forEach(/**@type {(value: any) => void}*/fn => fn(msg));
        }
    });

    return false;
};

/**
 * Creates connection to server. Must be at start of `useEffect` in any componets.
 *
 * @example
 * ```js
 * useEffect(() => {
 *      startSocket();
 *      // Code for requests or subscribes here
 *  }, []);
 * ```
 * @returns {boolean} whether the socket is already open
 */
export function startSocket() {
    return connect();
}

/**
 * Get all messages of a type
 *
 * @example
 * ```js
 * useEffect(() => {
 *      const unsub = subscribe("log", (data) => {
 *          setTextLogs((prev) => [...prev, data.payload.text].slice(-2000));
 *      });
 *
 *      return unsub;
 *  }, []);
 * ```
 * @template {typeMsgSubscribe} T subscribe types
 * @param {T} type Message type
 * @param {(data: RequestMap[T]["response"]) => void} handler payload return call back
 * @returns {() => void}
 */
export function subscribe(type, handler) {
    if (!messageListeners.has(type)) {
        messageListeners.set(type, new Set());
    }

    messageListeners.get(type).add(handler);

    return () => {
        messageListeners.get(type).delete(handler);
    };
};

/**
 * Gets connected state
 *
 * @param {(data: string) => void} handler
 * @returns {() => void}
 */
export function subscribeConnectionState(handler) {
    stateListeners.add(handler);

    handler(connectionState);

    return () => stateListeners.delete(handler);
}

/**
 * Follows the server's job slot. The handler is called at once with the
 * state as cached, then on every `jobState`, `jobProgress` and `jobComplete`,
 * so a page mounted after the job started still picks it up.
 *
 * @example
 * ```js
 * useEffect(() => subscribeJobState(setJob), []);
 * ```
 * @param {(state: JobState) => void} handler
 * @returns {() => void}
 */
export function subscribeJobState(handler) {
    jobListeners.add(handler);

    handler(jobState);

    return () => jobListeners.delete(handler);
}

/**
 * Names the type of a job this tab just started, from the request's own
 * reply. The broadcast progress messages carry no type, so without this a
 * job would be followed as one of unknown kind.
 *
 * @param {number} jobId Job reference from the reply
 * @param {JobType} type Which job it is
 * @param {string} status First status line from the reply
 * @param {string} [name] The patch or asset package it works on
 */
export function trackJob(jobId, type, status, name) {
    const same = jobState.jobId === jobId;

    setJobState({
        running: same ? jobState.running : true,
        jobId: jobId,
        type: type,
        name: name || (same ? jobState.name : null),
        task: same ? jobState.task : "",
        status: same ? jobState.status : (status || ""),
        progress: same ? jobState.progress : 0,
        success: same ? jobState.success : undefined
    });
}

/**
 * Make a single request / response to the server.
 *
 * @async
 * @example
 * ```js
 *  async function getTime() {
 *     const res = await request("timeRequest");
 *
 *     console.log(res);
 * };
 * ```
 * @template {typeMsgRequests} T Request type
 * @param {T} type command
 * @param {RequestMap[T]["request"]["payload"]} payload Sending data
 * @returns {Promise<RequestMap[T | "error"]["response"]>} return data
 */
export async function request(type, payload = {}) {
    return new Promise((resolve) => {
        const id = requestId++;

        if (!socket || socket.readyState !== WebSocket.OPEN) {
            console.error("WebSocket request made before connection was started.");
            /**
             * @type {RequestMap["error"]["response"]}
             */
            const response = {
                type: "error",
                id: id,
                payload: {
                    message: "Not connected to the server."
                }
            };
            // @ts-ignore
            resolve(response);

            return;
        }

        const timer = setTimeout(() => {
            pendingRequests.delete(id);

            // @ts-ignore
            resolve({ type: "error", id: id, payload: { message: "Request timed out." } });
        }, REQUEST_TIMEOUT);

        pendingRequests.set(id, { resolve, timer });

        socket.send(JSON.stringify({
            type: type,
            id: id,
            payload: payload
        }));
    });
};
