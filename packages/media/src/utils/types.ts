import { SignalIceServer, SignalSFUServer, SignalTurnServer } from "../webrtc";

export interface Credentials {
    credentials: {
        uuid: string;
    };
    hmac: string;
    userId: string;
}

export type ClearableTimeout = ReturnType<typeof setTimeout>;

/*
    Socket
*/

export interface SocketConf {
    host?: string;
    path?: string;
    reconnectionDelay?: number;
    reconnectionDelayMax?: number;
    timeout?: number;
    autoConnect?: boolean;
}

export interface SocketManager {
    on: (eventName: string, callback: (args: unknown) => void) => void;
}

export type RoleName =
    | "none"
    | "owner"
    | "member"
    | "visitor"
    | "granted_visitor"
    | "viewer"
    | "granted_viewer"
    | "host"
    | "recorder"
    | "streamer"
    | "captioner"
    | "assistant";

export interface ClientRole {
    roleName: RoleName;
}

export interface SignalKnocker {
    clientId: string;
    displayName: string | null;
    imageUrl: string | null;
    liveVideo: boolean;
    userAvatarUrl: string | null;
    userId: string | null;
}

export interface SignalClient {
    displayName: string;
    id: string;
    streams: string[];
    deviceId: string;
    isAudioEnabled: boolean;
    isVideoEnabled: boolean;
    role: ClientRole;
    startedCloudRecordingAt: string | null;
    startedLiveTranscriptionAt: string | null;
    breakoutGroup: string | null;
    externalId: string | null;
    isDialIn: boolean;
    isAudioRecorder: boolean;
}

export interface Spotlight {
    clientId: string;
    streamId: string;
}

export type RoomMode = "normal" | "group";

export interface AudioEnabledEvent {
    clientId: string;
    isAudioEnabled: boolean;
}

export interface BreakoutGroupJoinedEvent {
    clientId: string;
    group: string;
}

export interface ChatFileShare {
    downloadUrl: string;
    name: string;
    size: number;
    type: string;
    key: string;
    id?: string;
}

export interface ChatMessageMention {
    clientId: string;
    displayName: string;
}

export interface ChatMessage {
    id: string;
    messageType: "text";
    roomName: string;
    senderId: string;
    sig?: string | null;
    text: string;
    timestamp: string;
    userId: string;
    breakoutGroup?: string;
    broadcast?: boolean;
    parentId?: string;
    file?: ChatFileShare;
    mentions?: ChatMessageMention[];
}

export interface ChatMessageRemoved {
    id: string;
    requestedByClientId: string;
}

export const FILE_SHARE_ERROR_CODES = [
    "file_sharing_not_available",
    "file_sharing_not_enabled",
    "not_in_a_room_session",
] as const;

export type FileShareErrorCode = (typeof FILE_SHARE_ERROR_CODES)[number];

export interface ChatMessageError {
    error: FileShareErrorCode;
}

/**
 * Any error the server sends back on `chat_message` when it refuses a message, such as `too_long_text`,
 * `invalid_parameters` or `rate_limit_exceeded`. Nothing in it says which message it answers.
 */
export interface ChatMessageSendError {
    error: string;
    data?: unknown;
}

export function isChatMessageSendError(
    payload: ChatMessage | ChatMessageError | ChatMessageSendError,
): payload is ChatMessageSendError {
    return typeof (payload as ChatMessageSendError).error === "string";
}

export function isFileShareError(
    payload: ChatMessage | ChatMessageError | ChatMessageSendError,
): payload is ChatMessageError {
    return "error" in payload && (FILE_SHARE_ERROR_CODES as readonly string[]).includes(payload.error);
}

export interface FileUploadUrl {
    downloadUrl: string;
    uploadUrl: { url: string; fields: Record<string, string> };
}

export interface CloudRecordingStartedEvent {
    error?: string;
    startedAt?: string;
}

export interface ClientLeftEvent {
    clientId: string;
    eventClaim: string;
}
export interface NewClientEvent {
    client: SignalClient;
    room?: {
        session: {
            createdAt: string;
            id: string;
        } | null;
    };
}

export type KickReason =
    | "kick"
    | "block"
    | "end-meeting"
    | "time-limit"
    | "concurrency-controls"
    | "agent-no-longer-in-use"
    | "quota-exhausted";

export interface ClientKickedEvent {
    clientId: string;
    reasonId?: KickReason;
}

export interface KnockerLeftEvent {
    clientId: string;
}

export interface KnockResponseSender {
    displayName?: string | null;
    avatarUrl?: string | null;
}

export interface KnockResponse {
    message?: string;
    sender?: KnockResponseSender;
}

export interface KnockAcceptedEvent {
    clientId: string;
    knockResponse?: KnockResponse;
    metadata: {
        roomKey: string;
        roomName: string;
    };
    resolution: "accepted";
}

export interface KnockOnHoldEvent {
    clientId: string;
    knockResponse?: KnockResponse;
    resolution: "on_hold";
}

export interface KnockRejectedEvent {
    clientId: string;
    knockResponse?: KnockResponse;
    resolution: "rejected";
}

export interface BreakoutConfig {
    assignments?: {
        [key: string]: string;
    } | null;
    autoMoveToGroup?: boolean;
    autoMoveToMain?: boolean;
    breakoutEnabledAt?: string | null;
    breakoutNotification?: string | null;
    breakoutTimerDuration?: number;
    breakoutStartedAt?: string | null;
    breakoutEndedAt?: string | null;
    breakoutTimerSetting?: boolean;
    moveToGroupGracePeriod?: number | null;
    moveToMainGracePeriod?: number | null;
    enforceAssignment?: boolean;
    groups?: {
        [key: string]: string;
    } | null;
    initiatedBy?: {
        clientId: string;
        userId: string;
        deviceId: string;
        active: boolean;
    } | null;
    startedAt?: Date | null;
}

export interface RoomLockedError {
    error: "room_locked";
    isClaimed: boolean;
    isLocked: boolean;
    selfId: string;
    logoUrl?: string;
    knockPageBackgroundImageUrl?: string;
}

export interface RoomEmptyError {
    error: "room_empty";
    isClaimed: boolean;
}

export interface RoomFullError {
    error: "room_full";
    isClaimed: boolean;
}

export interface RoomJoinPermissionDeniedError {
    error: "room_join_permission_denied";
    isClaimed: boolean;
}

export interface UniqueRoleAlreadyInRoomError {
    error: "unique_role_already_in_room";
    isClaimed: boolean;
}

export interface RoomConcurrencyControlsError {
    error: "room_concurrency_control_error";
}

export interface CannotJoinUnclaimedRoomError {
    error: "room_unclaimed";
}

export interface OrganizationPlanExhaustedError {
    error: "free_tier_exhausted";
}

export interface RoomMeetingTimeExhaustedError {
    error: "room_meeting_time_exhausted";
}

export interface MaxViewerLimitReachedError {
    error: "max_viewer_limit_reached";
    isClaimed: boolean;
}

export interface HostPresenceControlsError {
    error: "host_presence_controls_error";
}

export interface InternalServerError {
    error: "internal_server_error";
}

export interface InvalidAssistantKeyError {
    error: "invalid_assistant_key";
}

export interface OrganizationAssistantNotFoundError {
    error: "organization_assistant_not_found";
}

export interface OrganizationAssistantNotEnabledError {
    error: "organization_assistant_not_enabled";
}

export type ForbiddenErrorNames =
    | "missing_parameters"
    | "invalid_parameters"
    | "invalid_room_name"
    | "invalid_key"
    | "invalid_avatar";

export interface ForbiddenError {
    error: ForbiddenErrorNames;
}

export type RoomJoinedErrors =
    | RoomLockedError
    | RoomEmptyError
    | RoomFullError
    | RoomJoinPermissionDeniedError
    | RoomConcurrencyControlsError
    | CannotJoinUnclaimedRoomError
    | OrganizationPlanExhaustedError
    | RoomMeetingTimeExhaustedError
    | MaxViewerLimitReachedError
    | HostPresenceControlsError
    | ForbiddenError
    | InternalServerError
    | InvalidAssistantKeyError
    | OrganizationAssistantNotFoundError
    | OrganizationAssistantNotEnabledError
    | UniqueRoleAlreadyInRoomError;

export type SignalRoom = {
    clients: SignalClient[];
    iceServers: {
        iceServers: SignalIceServer[];
    };
    isClaimed: boolean;
    isLocked: boolean;
    knockers: SignalKnocker[];
    mediaserverConfigTtlSeconds: number;
    mode: RoomMode;
    name: string;
    organizationId: string;
    liveTranscriptionId?: string;
    spotlights: Spotlight[];
    session: {
        createdAt: string;
        id: string;
    } | null;
    sfuServer?: SignalSFUServer;
    turnServers: SignalTurnServer[];
};

export interface RoomJoinedSuccess {
    room: SignalRoom;
    selfId: string;
    breakoutGroup?: string | null;
    clientClaim: string;
    breakout?: BreakoutConfig;
    eventClaim: string;
    roomIntegrationSession?: RoomIntegrationSessionEvent[];
}

export type RoomJoinedEvent = RoomJoinedErrors | RoomJoinedSuccess;

export interface BreakoutSessionUpdatedEvent extends BreakoutConfig {}

export type RoomIntegrationProps = { [key: string]: string | number | boolean | null };

export interface RoomIntegrationSessionState {
    tagName: string;
    shareUrl: string;
    props: RoomIntegrationProps;
    userId?: string;
    clientId: string;
}

interface RoomIntegrationSessionTiming {
    roomIntegrationSessionStartedAt?: number;
}

export interface RoomIntegrationSessionEvent extends RoomIntegrationSessionState, RoomIntegrationSessionTiming {
    roomIntegrationId: number | string;
    roomIntegrationSessionId: string;
    breakoutGroupId?: string | null;
}

export const ROOM_INTEGRATION_ERROR_CODES = [
    "not_in_a_room",
    "forbidden",
    "missing_parameters",
    "invalid_parameters",
    "internal_server_error",
] as const;

export type RoomIntegrationErrorCode = (typeof ROOM_INTEGRATION_ERROR_CODES)[number];

export interface RoomIntegrationError {
    error: string;
}

export function isRoomIntegrationErrorCode(error: string): error is RoomIntegrationErrorCode {
    return (ROOM_INTEGRATION_ERROR_CODES as readonly string[]).includes(error);
}

export interface RoomIntegrationStartedSuccess extends RoomIntegrationSessionTiming {
    roomIntegrationId: number | string;
    roomIntegrationSessionId: string;
    breakoutGroupId?: string | null;
    state: RoomIntegrationSessionState;
}

export type RoomIntegrationStartedEvent = RoomIntegrationStartedSuccess | RoomIntegrationError;

export interface RoomIntegrationStoppedSuccess {
    roomIntegrationSessionId: string;
    intent?: "stop" | "end";
    clientId?: string;
}

export type RoomIntegrationStoppedEvent = RoomIntegrationStoppedSuccess | RoomIntegrationError;

export interface RoomIntegrationPropsUpdatedSuccess {
    roomIntegrationSessionId: string;
    props: RoomIntegrationProps;
}

export type RoomIntegrationPropsUpdatedEvent = RoomIntegrationPropsUpdatedSuccess | RoomIntegrationError;

export interface RoomIntegrationEnabledEvent {
    roomIntegrationId: number | string;
}

export interface RoomIntegrationDisabledEvent {
    roomIntegrationId: number | string;
}

export interface StartRoomIntegrationRequest {
    roomIntegrationId: number;
    breakoutGroupId: string | null;
    state: RoomIntegrationSessionState;
}

export interface StopRoomIntegrationRequest {
    roomIntegrationSessionId: string;
    intent: "stop" | "end";
}

export interface UpdateRoomIntegrationPropsRequest {
    roomIntegrationSessionId: string;
    props: RoomIntegrationProps;
}

export interface RoomKnockedEvent {
    clientId: string;
    displayName: string | null;
    imageUrl: string | null;
    liveVideo: boolean;
    selfId?: string;
    clientClaim?: string;
}

export interface RoomLockedEvent {
    isLocked: boolean;
}

export interface RoomSessionEndedEvent {
    roomSessionId: string;
}

export interface ScreenshareStartedEvent {
    clientId: string;
    streamId: string;
    hasAudioTrack: boolean;
}

export interface ScreenshareStoppedEvent {
    clientId: string;
    streamId: string;
}

export interface VideoEnabledEvent {
    clientId: string;
    isVideoEnabled: boolean;
}

export interface ClientMetadataPayload {
    displayName: string;
    stickyReaction?: {
        reaction: string;
        timestamp: string;
    } | null;
}

export interface ClientMetadataReceivedEvent {
    error?: string;
    type?: string;
    payload?: ClientMetadataPayload & {
        clientId: string;
    };
}

export interface ClientUnableToJoinEvent {
    displayName: string;
    error: string;
}

export interface AudioEnableRequestedEvent {
    requestedByClientId: string;
    enable: boolean;
}

export interface VideoEnableRequestedEvent {
    requestedByClientId: string;
    enable: boolean;
}

export interface ScreenshareEnableRequestedEvent {
    requestedByClientId: string;
    enable: boolean;
}

export interface SpotlightAddedEvent {
    clientId: string;
    streamId: string;
    requestedByClientId: string;
}

export interface SpotlightRemovedEvent {
    clientId: string;
    streamId: string;
    requestedByClientId: string;
}

export interface SpotlightOrderSwappedEvent {
    source: Spotlight;
    target: Spotlight;
    requestedByClientId: string;
}

export interface SpotlightOrderSwappedError {
    error: string;
}

export interface LiveCaptionsStartedEvent {
    error?: string;
}

export interface LiveCaptionsStoppedEvent {
    error?: string;
}

export interface LiveCaptionEvent {
    senderId: string;
    resultId: string;
    text: string;
}

export interface LiveTranscriptionStartedEvent {
    transcriptionId?: string;
    error?: string;
    startedAt?: string;
}

export interface LiveTranscriptionStoppedEvent {
    transcriptionId: string;
    endedAt: string;
}

export interface SignalEvents {
    audio_enabled: AudioEnabledEvent;
    audio_enable_requested: AudioEnableRequestedEvent;
    breakout_group_joined: BreakoutGroupJoinedEvent;
    breakout_session_updated: BreakoutSessionUpdatedEvent;
    client_left: ClientLeftEvent;
    client_kicked: ClientKickedEvent;
    client_metadata_received: ClientMetadataReceivedEvent;
    client_unable_to_join: ClientUnableToJoinEvent;
    cloud_recording_started: CloudRecordingStartedEvent;
    cloud_recording_stopped: void;
    chat_message: ChatMessage | ChatMessageError | ChatMessageSendError;
    chat_message_removed: ChatMessageRemoved;
    connect: void;
    connect_error: void;
    device_identified: void;
    disconnect: void;
    knock_handled: KnockAcceptedEvent | KnockOnHoldEvent | KnockRejectedEvent;
    knocker_left: KnockerLeftEvent;
    new_client: NewClientEvent;
    room_integration_started: RoomIntegrationStartedEvent;
    room_integration_stopped: RoomIntegrationStoppedEvent;
    room_integration_props_updated: RoomIntegrationPropsUpdatedEvent;
    room_integration_enabled: RoomIntegrationEnabledEvent;
    room_integration_disabled: RoomIntegrationDisabledEvent;
    room_joined: RoomJoinedEvent;
    room_knocked: RoomKnockedEvent;
    room_left: void;
    room_locked: RoomLockedEvent;
    room_session_ended: RoomSessionEndedEvent;
    screenshare_started: ScreenshareStartedEvent;
    screenshare_stopped: ScreenshareStoppedEvent;
    screenshare_enable_requested: ScreenshareEnableRequestedEvent;
    spotlight_added: SpotlightAddedEvent;
    spotlight_removed: SpotlightRemovedEvent;
    spotlight_order_swapped: SpotlightOrderSwappedEvent | SpotlightOrderSwappedError;
    streaming_stopped: void;
    video_enabled: VideoEnabledEvent;
    video_enable_requested: VideoEnableRequestedEvent;
    live_transcription_started: LiveTranscriptionStartedEvent;
    live_transcription_stopped: LiveTranscriptionStoppedEvent;
    live_captions_started: LiveCaptionsStartedEvent;
    live_captions_stopped: LiveCaptionsStoppedEvent;
    live_caption: LiveCaptionEvent;
}

export interface ChatMessageRequest {
    text: string;
    parentId?: string;
    breakoutGroup?: string;
    broadcast?: boolean;
    file?: ChatFileShare;
}

export interface IdentifyDeviceRequest {
    deviceCredentials: Credentials;
}

export interface JoinRoomRequest {
    config: { isAudioEnabled: boolean; isVideoEnabled: boolean };
    organizationId: string;
    roomName: string;
    displayName?: string;
    clientClaim?: string;
}

export interface KnockRoomRequest {
    displayName: string;
    imageUrl: string | null;
    kickFromOtherRooms: boolean;
    liveVideo: boolean;
    organizationId: string;
    roomKey: string | null;
    roomName: string;
}

export interface SendClientMetadataRequest {
    type: string;
    payload: ClientMetadataPayload;
}

export interface AudioEnableRequest {
    clientIds: string[];
    enable: boolean;
}

export interface VideoEnableRequest {
    clientIds: string[];
    enable: boolean;
}

export interface ScreenshareEnableRequest {
    clientId: string;
    enable: boolean;
}

export interface AddSpotlightRequest {
    clientId: string;
    streamId: string;
}

export interface BreakoutSessionUpdateRequest {
    active?: boolean;
    assignments?: {
        [deviceId: string]: string;
    } | null;
    groups?: {
        [groupId: string]: string;
    } | null;
    enforceAssignment?: boolean;
    autoMoveToGroup?: boolean;
    autoMoveToMain?: boolean;
    moveToGroupGracePeriod?: number | null;
    moveToMainGracePeriod?: number | null;
    breakoutTimerSetting?: boolean;
    breakoutTimerDuration?: number;
    breakoutNotification?: string | null;
}

export interface RemoveSpotlightRequest {
    clientId: string;
    streamId: string;
}

export interface SwapSpotlightOrderRequest {
    source: Spotlight;
    target: Spotlight;
}

export interface SignalRequests {
    add_spotlight: AddSpotlightRequest;
    chat_message: ChatMessageRequest;
    enable_audio: { enabled: boolean };
    enable_video: { enabled: boolean };
    handle_knock: { action: "accept" | "hold" | "reject"; clientId: string; knockResponse: KnockResponse };
    identify_device: IdentifyDeviceRequest;
    join_breakout_group: { group: string };
    update_breakout_session: BreakoutSessionUpdateRequest;
    join_room: JoinRoomRequest;
    knock_room: KnockRoomRequest;
    leave_room: void;
    live_captions_enabled: void;
    live_captions_disabled: void;
    remove_spotlight: RemoveSpotlightRequest;
    request_file_upload_url: { files: { name: string; size: number; type: string }[] };
    request_audio_enable: AudioEnableRequest;
    request_video_enable: VideoEnableRequest;
    request_screenshare_enable: ScreenshareEnableRequest;
    send_client_metadata: { type: string; payload: { displayName?: string; stickyReaction?: unknown } };
    set_lock: { locked: boolean };
    start_room_integration: StartRoomIntegrationRequest;
    stop_room_integration: StopRoomIntegrationRequest;
    update_room_integration_props: UpdateRoomIntegrationPropsRequest;
    start_live_transcription: void;
    start_recording: { recording: string };
    stop_live_transcription: void;
    stop_recording: void;
    swap_spotlight_order: SwapSpotlightOrderRequest;
}

export type TurnTransportProtocol = "onlyudp" | "onlytcp" | "onlytls";
