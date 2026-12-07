// ensure webRtcApiHealthCheck is loaded before anything patching webrtc
import { getWebRtcApiHealth } from "@whereby.com/webrtcapihealthcheck";
// ensure adapter is loaded before rtcstats.
import adapterRaw from "webrtc-adapter";
import rtcstats from "@whereby.com/rtcstats";
import { v4 as uuidv4 } from "uuid";

// @ts-ignore
const adapter = adapterRaw.default ?? adapterRaw;

const RTCSTATS_PROTOCOL_VERSION = "1.0";

const POLICY_VIOLATION = 1008;

// when not connected we need to buffer at least a few getstats reports
// as they are delta compressed and we need the initial properties
const GETSTATS_BUFFER_SIZE = 20;

// how long an ended session's buffered leftover events keep trying to reach its room
const DRAIN_GIVE_UP_MS = 60000;
// how long one of those connection attempts may take to open
const DRAIN_CONNECT_TIMEOUT_MS = 10000;

let clientInfo = {
    id: uuidv4(), // shared id across rtcstats reconnects
    connectionNumber: 0,
};

const noop = () => {};
let resetDelta = noop;

let roomUrl: string | null = null;

// Sends an ended session's buffered leftover events to its room with its original rtcstats client id.
// Retries with a growing delay, and drops the events after DRAIN_GIVE_UP_MS.
function drainSession(
    url: string,
    info: typeof clientInfo,
    lastValues: unknown[],
    events: unknown[][],
    startedAt = Date.now(),
    attempt = 0,
) {
    const socket = new WebSocket(url, RTCSTATS_PROTOCOL_VERSION);
    let opened = false;
    const connectTimeout = setTimeout(() => socket.close(), DRAIN_CONNECT_TIMEOUT_MS);
    socket.onopen = () => {
        opened = true;
        clearTimeout(connectTimeout);
        const connectionNumber = info.connectionNumber + 1;
        socket.send(JSON.stringify(["clientInfo", null, { ...info, connectionNumber }]));
        socket.send(JSON.stringify(["webrtcapihealth", null, getWebRtcApiHealth()]));
        if (connectionNumber > 1) lastValues.forEach((v) => socket.send(JSON.stringify(v)));
        events.forEach((e) => socket.send(JSON.stringify(e)));
        socket.close();
    };
    // refused, failed or timed out before opening
    socket.onclose = () => {
        clearTimeout(connectTimeout);
        if (opened) return;
        const delay = Math.min(1000 * 2 ** attempt, 8000);
        if (Date.now() + delay - startedAt > DRAIN_GIVE_UP_MS) return;
        setTimeout(() => drainSession(url, info, lastValues, events, startedAt, attempt + 1), delay);
    };
}

function getConnectionPath() {
    return roomUrl ? "/" : window.location.pathname;
}

function getConnectionQuery() {
    return roomUrl ? `?roomUrl=${encodeURIComponent(roomUrl)}` : "";
}

// Inlined version of rtcstats/trace-ws with improved disconnect handling.
function rtcStatsConnection(wsURL: string, logger: any = console) {
    const buffer: any = [];
    let ws: WebSocket;
    let organizationId: number | undefined;
    let clientId: string | undefined;
    let displayName: string | undefined;
    let userRole: string | undefined;
    let roomSessionId: any;
    let connectionShouldBeOpen: any;
    let connectionAttempt = 0;
    let reconnectTimeout: ReturnType<typeof setTimeout> | undefined;
    let hasPassedOnRoomSessionId = false;
    let getStatsBufferUsed = 0;
    let deviceId: string | undefined;
    let roomProduct: string | undefined;
    let roomMode: string | undefined;
    let sfuServer: string | undefined;
    let featureFlags: string | undefined;
    let audioEnabled: any;
    let videoEnabled: any;

    const connection = {
        connected: false,
        attemptedConnectedAtLeastOnce: false,
        trace: (...args: any) => {
            args.push(Date.now());

            if (args[0] === "customEvent" && args[2].type === "roomSessionId") {
                const oldRoomSessionIdValue = roomSessionId && roomSessionId[2].value.roomSessionId;
                const newRoomSessionIdValue = args[2].value.roomSessionId;
                roomSessionId = args;

                if (
                    hasPassedOnRoomSessionId &&
                    newRoomSessionIdValue &&
                    newRoomSessionIdValue !== oldRoomSessionIdValue
                ) {
                    // roomSessionId was already sent. It may have been reset to null, but anything after should be part of the same
                    // session. Now it is something else, and we force a reconnect to start a new session
                    ws?.close();
                }
                if (newRoomSessionIdValue) hasPassedOnRoomSessionId = true;
            } else if (args[0] === "customEvent" && args[2].type === "clientId") {
                clientId = args;
            } else if (args[0] === "customEvent" && args[2].type === "organizationId") {
                organizationId = args;
            } else if (args[0] === "customEvent" && args[2].type === "displayName") {
                displayName = args;
            } else if (args[0] === "customEvent" && args[2].type === "userRole") {
                userRole = args;
            } else if (args[0] === "customEvent" && args[2].type === "deviceId") {
                deviceId = args;
            } else if (args[0] === "customEvent" && args[2].type === "roomProduct") {
                roomProduct = args;
            } else if (args[0] === "customEvent" && args[2].type === "roomMode") {
                roomMode = args;
            } else if (args[0] === "customEvent" && args[2].type === "sfuServer") {
                sfuServer = args;
            } else if (args[0] === "customEvent" && args[2].type === "featureFlags") {
                featureFlags = args;
            } else if (args[0] === "customEvent" && args[2].type === "audioEnabled") {
                audioEnabled = args;
            } else if (args[0] === "customEvent" && args[2].type === "videoEnabled") {
                videoEnabled = args;
            }

            if (ws?.readyState === WebSocket.OPEN) {
                connectionAttempt = 0;
                ws.send(JSON.stringify(args));
            } else if (args[0] === "getstats") {
                // only buffer getStats for a while
                // we don't want this to pile up, but we need at least the initial reports
                if (getStatsBufferUsed < GETSTATS_BUFFER_SIZE) {
                    getStatsBufferUsed++;
                    buffer.push(args);
                }
            } else if (args[0] === "customEvent" && args[2].type === "insightsStats") {
                // don't buffer insightStats
            } else {
                // buffer everything else
                buffer.push(args);
            }

            // reconnect when closed by anything else than client
            if (ws?.readyState === WebSocket.CLOSED && connectionShouldBeOpen && !reconnectTimeout) {
                reconnectTimeout = setTimeout(() => {
                    reconnectTimeout = undefined;
                    if (ws.readyState === WebSocket.CLOSED && connectionShouldBeOpen) {
                        connection.connect();
                    }
                }, 1000 * connectionAttempt);
            }
        },
        close: () => {
            connectionShouldBeOpen = false;
            clearTimeout(reconnectTimeout);
            reconnectTimeout = undefined;
            ws?.close();
        },
        // Ends the session: buffered leftover events go to its room with its original client id,
        // and the next session gets a new client id.
        endSession: () => {
            const events = buffer.splice(0);
            const url = wsURL + getConnectionPath() + getConnectionQuery();
            const lastValues = [
                organizationId,
                clientId,
                roomSessionId,
                displayName,
                userRole,
                deviceId,
                roomMode,
                roomProduct,
                sfuServer,
                featureFlags,
                audioEnabled,
                videoEnabled,
            ].filter(Boolean);
            const info = clientInfo;
            connection.close();
            if (events.length) drainSession(url, info, lastValues, events);

            clientInfo = { id: uuidv4(), connectionNumber: 0 };
            organizationId = clientId = displayName = userRole = roomSessionId = undefined;
            deviceId = roomProduct = roomMode = sfuServer = featureFlags = audioEnabled = videoEnabled = undefined;
            hasPassedOnRoomSessionId = false;
            getStatsBufferUsed = 0;
            connectionAttempt = 0;
        },
        connect: () => {
            clearTimeout(reconnectTimeout);
            reconnectTimeout = undefined;
            connectionShouldBeOpen = true;
            connectionAttempt += 1;
            ws?.close();
            connection.connected = true;
            connection.attemptedConnectedAtLeastOnce = true;
            const socket = new WebSocket(wsURL + getConnectionPath() + getConnectionQuery(), RTCSTATS_PROTOCOL_VERSION);
            ws = socket;

            ws.onerror = (e: Event) => {
                connection.connected = false;
                logger.warn(`[RTCSTATS] WebSocket error`, e);
            };
            ws.onclose = (e: CloseEvent) => {
                connection.connected = false;
                if (e.code === POLICY_VIOLATION && ws === socket) {
                    connectionShouldBeOpen = false;
                    logger.warn(`[RTCSTATS] Rejected by the server: ${e.reason}`);
                } else {
                    logger.info(`[RTCSTATS] Closed ${e.code}`);
                }
                resetDelta();
            };
            ws.onopen = () => {
                // send client info after each connection, so analysis tools can handle reconnections
                clientInfo.connectionNumber++;
                ws.send(JSON.stringify(["clientInfo", null, clientInfo]));
                ws.send(JSON.stringify(["webrtcapihealth", null, getWebRtcApiHealth()]));

                // only send the last values on reconnects (on connectionNumber 2 and up)
                // as they are buffered and sent anyway
                if (clientInfo.connectionNumber > 1) {
                    if (organizationId) {
                        ws.send(JSON.stringify(organizationId));
                    }
                    if (clientId) {
                        ws.send(JSON.stringify(clientId));
                    }
                    if (roomSessionId) {
                        ws.send(JSON.stringify(roomSessionId));
                    }
                    if (displayName) {
                        ws.send(JSON.stringify(displayName));
                    }
                    if (userRole) {
                        ws.send(JSON.stringify(userRole));
                    }
                    if (deviceId) {
                        ws.send(JSON.stringify(deviceId));
                    }
                    if (roomMode) {
                        ws.send(JSON.stringify(roomMode));
                    }
                    if (roomProduct) {
                        ws.send(JSON.stringify(roomProduct));
                    }
                    if (sfuServer) {
                        ws.send(JSON.stringify(sfuServer));
                    }
                    if (featureFlags) {
                        ws.send(JSON.stringify(featureFlags));
                    }
                    if (audioEnabled) {
                        ws.send(JSON.stringify(audioEnabled));
                    }
                    if (videoEnabled) {
                        ws.send(JSON.stringify(videoEnabled));
                    }
                }
                // send buffered events
                while (buffer.length) {
                    ws.send(JSON.stringify(buffer.shift()));
                }
                getStatsBufferUsed = 0;
            };
        },
    };

    return connection;
}

const RTCSTATS_URL = process.env.RTCSTATS_URL;

const noopServer = {
    connected: false,
    attemptedConnectedAtLeastOnce: false,
    trace: noop,
    close: noop,
    connect: noop,
    endSession: noop,
};

// rtcstats relies on browser globals which aren't relevant in a
// node context
let server: ReturnType<typeof rtcStatsConnection> | typeof noopServer;

if (typeof window !== "undefined") {
    server = rtcStatsConnection(RTCSTATS_URL || "wss://rtcstats.srv.whereby.com");
    const stats = rtcstats(server.trace, 10000, [""]);
    // on node clients this function can be undefined
    resetDelta = stats?.resetDelta || noop;
} else {
    server = noopServer;
}

const rtcStats = {
    sendEvent: (type: any, value: any) => {
        server.trace("customEvent", null, {
            type,
            value,
        });
    },
    server,
    setRoomUrl: (url: string | null) => {
        // moving to another room without ending the session (e.g. a retry after a failed join)
        if (roomUrl && url && url !== roomUrl) server.endSession();
        roomUrl = url;
    },
};
export default rtcStats;
