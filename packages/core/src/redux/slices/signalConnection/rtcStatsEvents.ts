import { type KickReason, rtcStats, ServerSocket, type SignalClient, type Spotlight } from "@whereby.com/media";
import { RootState } from "../../store";
import { selectOrganizationPreferences } from "../organization";

// to follow the join flow on the rtcstats clock
const SOCKET_EVENTS = [
    "connect_error",
    "disconnect",
    "device_identified",
    "room_joined",
    "new_client",
    "client_left",
    "client_kicked",
    "room_left",
    "room_join_allowed",
    "room_join_cancelled",
    "room_knock_cancelled",
    "room_knocked",
    "room_locked",
    "client_unable_to_join",
    "knock_handled",
    "knocker_left",
    "spotlight_added",
    "spotlight_removed",
    "spotlight_order_swapped",
    "room_session_ended",
    "breakout_group_joined",
    "audio_enabled",
    "video_enabled",
    "screenshare_started",
    "screenshare_stopped",
] as const;

type SignalEventName = (typeof SOCKET_EVENTS)[number] | "reconnect";

interface SignalEventPayload {
    error?: string;
    isLocked?: boolean;
    clientId?: string;
    reasonId?: KickReason;
    resolution?: string;
    client?: SignalClient;
    room?: { clients?: SignalClient[] };
    streamId?: string;
    requestedByClientId?: string;
    source?: Spotlight;
    target?: Spotlight;
    roomSessionId?: string;
    group?: string;
    isAudioEnabled?: boolean;
    isVideoEnabled?: boolean;
    hasAudioTrack?: boolean;
}

interface SignalRtcStatsEvent {
    error?: string;
    reason?: string;
    isLocked?: boolean;
    clientId?: string;
    reasonId?: KickReason;
    resolution?: string;
    client?: Pick<SignalClient, "id" | "displayName">;
    room?: {
        clients: Pick<
            SignalClient,
            "id" | "displayName" | "isAudioEnabled" | "isVideoEnabled" | "isScreenshareAudioEnabled" | "streams"
        >[];
    };
    streamId?: string;
    requestedByClientId?: string;
    source?: Spotlight;
    target?: Spotlight;
    roomSessionId?: string;
    group?: string | null;
    isAudioEnabled?: boolean;
    isVideoEnabled?: boolean;
    hasAudioTrack?: boolean;
    _time: number;
}

const REDACTED = "[[redacted]]";

function toRtcStatsEvent(eventName: SignalEventName, payload: unknown, hideDisplayNames: boolean): SignalRtcStatsEvent {
    const toClient = ({
        id,
        displayName,
        isAudioEnabled,
        isVideoEnabled,
        isScreenshareAudioEnabled,
        streams,
    }: SignalClient): Pick<
        SignalClient,
        "id" | "displayName" | "isAudioEnabled" | "isVideoEnabled" | "isScreenshareAudioEnabled" | "streams"
    > => ({
        id,
        displayName: hideDisplayNames ? REDACTED : displayName,
        isAudioEnabled,
        isVideoEnabled,
        isScreenshareAudioEnabled,
        streams,
    });
    const toSpotlight = ({ clientId, streamId }: Spotlight): Spotlight => ({ clientId, streamId });
    const event: Omit<SignalRtcStatsEvent, "_time"> = {};

    // socket.io passes a reason string and an Error
    if (eventName === "disconnect" && typeof payload === "string") event.reason = payload;
    if (eventName === "connect_error" && payload instanceof Error) event.error = payload.message;

    const p: SignalEventPayload =
        typeof payload === "object" && payload !== null && !(payload instanceof Error)
            ? (payload as SignalEventPayload)
            : {};

    if (p.error) event.error = p.error;
    if (eventName === "room_locked") event.isLocked = !!p.isLocked;
    if (p.clientId) event.clientId = p.clientId;
    if (p.reasonId) event.reasonId = p.reasonId;
    if (p.resolution) event.resolution = p.resolution;
    if (p.client) event.client = toClient(p.client);
    if (p.room?.clients) event.room = { clients: p.room.clients.map(toClient) };
    if (p.streamId) event.streamId = p.streamId;
    if (p.requestedByClientId) event.requestedByClientId = p.requestedByClientId;
    if (p.source) event.source = toSpotlight(p.source);
    if (p.target) event.target = toSpotlight(p.target);
    if (p.roomSessionId) event.roomSessionId = p.roomSessionId;
    if ("isAudioEnabled" in p) event.isAudioEnabled = p.isAudioEnabled;
    if ("isVideoEnabled" in p) event.isVideoEnabled = p.isVideoEnabled;
    if ("hasAudioTrack" in p) event.hasAudioTrack = p.hasAudioTrack;
    // no group is the main room
    if (eventName === "breakout_group_joined") event.group = p.group || null;

    return { ...event, _time: Date.now() };
}

export function sendSignalEventsToRtcStats(socket: ServerSocket, getState: () => RootState) {
    const send = (eventName: SignalEventName) => (payload?: unknown) => {
        const hideDisplayNames = !!selectOrganizationPreferences(getState())?.hideInsightsDisplayNames;
        rtcStats.sendEvent(`SIGNAL/${eventName}`, toRtcStatsEvent(eventName, payload, hideDisplayNames));
    };

    SOCKET_EVENTS.forEach((eventName) => socket.on(eventName, send(eventName)));
    socket.getManager().on("reconnect", send("reconnect"));
}
