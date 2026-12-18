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

const clientInfo = {
    id: uuidv4(), // shared id across rtcstats reconnects
    connectionNumber: 0,
};

const noop = () => {};
let resetDelta = noop;

let roomUrl: string | null = null;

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
    let organizationId: number;
    let clientId: string;
    let displayName: string;
    let userRole: string;
    let roomSessionId: any;
    let connectionShouldBeOpen: any;
    let connectionAttempt = 0;
    let reconnectTimeout: ReturnType<typeof setTimeout> | undefined;
    let hasPassedOnRoomSessionId = false;
    let getStatsBufferUsed = 0;
    let deviceId: string;
    let roomProduct: string;
    let roomMode: string;
    let sfuServer: string;
    let featureFlags: string;
    let audioEnabled: any;
    let videoEnabled: any;
    let lastGumVideoSuccessEvent: any;
    let lastGumAudioSuccessEvent: any;
    let lastGdmSuccessEvent: any;

    const connection = {
        connected: false,
        attemptedConnectedAtLeastOnce: false,
        trace: (...args: any) => {
            args.push(Date.now());

            // keep track of last gUM success response for each kind
            if (args[0] === "navigator.mediaDevices.getUserMediaOnSuccess") {
                let hasAudio = false;
                let hasVideo = false;
                args[2]?.tracks?.forEach((track: any) => {
                    if (track.kind === "audio") hasAudio = true;
                    if (track.kind === "video") hasVideo = true;
                });
                if (hasAudio) lastGumAudioSuccessEvent = args;
                if (hasVideo) lastGumVideoSuccessEvent = args;
            }
            // keep track of last gDM sucess response
            if (args[0] === "navigator.mediaDevices.getDisplayMediaOnSuccess") {
                lastGdmSuccessEvent = args;
            }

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
        reconnectToUpdatedUrl: (oldUrl: string) => {
            // close old connection if open
            ws?.close();

            // clear buffer as if any stored there they will be for previous room
            // TODO: maybe handle network outage here if we care about missing events
            // because of switching rooms while in network outage
            buffer.length = 0;

            // we mark session as a continuation from another session/room
            // so we can understand why there might be gaps in data,
            // .. like peer connection ids starting at higher than 0 (PC_0)
            // we put it in buffer so that the initial connection events are sent first
            // we could have added it to connectionInfo instead, but it will easier to spot as
            // a sepearte event in legacy tooling
            buffer.push(["switchedRoomUrl", null, { oldUrl }]);

            // we reset connection counter, to make it room relative
            clientInfo.connectionNumber = 0;

            // we resend last captured getUserMedia and getDisplayMedia to new room and hope
            // that will be enough for vast majority of cases.
            // we would not like to send every gum/gdm, as it could be a lot
            // it will not capture the correct event if the user is using the settings dialog without switching to new track
            // ... as then it will not be the last that is used. but we accept that edge case for now
            // TODO: maybe figure out which tracks are still in use and make sure we send gUM/gDM only for those
            if (lastGumAudioSuccessEvent) buffer.push(lastGumAudioSuccessEvent);
            if (lastGumVideoSuccessEvent && lastGumVideoSuccessEvent !== lastGumAudioSuccessEvent)
                buffer.push(lastGumVideoSuccessEvent);
            if (lastGdmSuccessEvent) buffer.push(lastGdmSuccessEvent);

            // we dont auto connect to updated url, we let the other logic handle that when
            // it thinks it is needed (next event probably)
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
    reconnectToUpdatedUrl: noop,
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
        // ignore blank urls, we might come back to same url later
        // meanwhile incoming events go to previous, or next room.
        if (!url) return;

        if (url !== roomUrl) {
            const oldUrl = roomUrl;
            roomUrl = url;
            // we have previously captured events for another room
            // so we need to reconnect with a different url and mark
            // this as something that has continued from another room
            if (oldUrl) server.reconnectToUpdatedUrl(oldUrl!);
        }
    },
};
export default rtcStats;
