import { RoomJoinedErrors } from "@whereby.com/media";
import {
    RemoteParticipantQualityReport,
    LocalParticipantQualityReport,
    ChatMessage,
    ClientView,
    ConnectionStatus,
    JoinRoomStage,
} from "../../redux";
import { Screenshare, WaitingParticipant } from "../../RoomParticipant";
import {
    BreakoutState,
    CloudRecordingState,
    LiveStreamState,
    LiveCaptionsState,
    LiveTranscriptionState,
    LocalParticipantState,
    LocalScreenshareStatus,
    LocalScreenshareState,
    RemoteParticipantState,
    RoomConnectionState,
    RoomIntegrationsState,
} from "./types";

/* Breakout Events */
export const BREAKOUT_CONFIG_CHANGED = "breakout:config-changed";
/* Chat Events */
export const CHAT_NEW_MESSAGE = "chat:new-message";
export const CHAT_MESSAGES_CHANGED = "chat:messages-changed";
/* File upload events */
export const FILE_UPLOADS_CHANGED = "file-uploads:changed";
/* Cloud Recording Events */
export const CLOUD_RECORDING_STATUS_CHANGED = "cloud-recording:status-changed";
/* Connection Status Events */
export const CONNECTION_STATUS_CHANGED = "connection:status-changed";
/* Live Captions Events */
export const LIVE_CAPTIONS_STATUS_CHANGED = "live-captions:status-changed";
/* Live Transcription Events */
export const LIVE_TRANSCRIPTION_STATUS_CHANGED = "live-transcription:status-changed";
/* Connection Error Events */
export const CONNECTION_ERROR_CHANGED = "connection:error-changed";
export const CONNECTION_JOIN_STAGE_CHANGED = "connection:join-stage-changed";
export const CONNECTION_KNOCK_RESPONSE_CHANGED = "connection:knock-response-changed";
/* Audio-only Mode Events */
export const AUDIO_ONLY_MODE_CHANGED = "audio-only-mode:changed";
/* Call Quality Events */
export const REMOTE_PARTICIPANT_QUALITY_REPORT_CHANGED = "remote-participant-quality-report:changed";
export const LOCAL_PARTICIPANT_QUALITY_REPORT_CHANGED = "local-participant-quality-report:changed";
/* Local participant events */
export const LOCAL_PARTICIPANT_CHANGED = "local-participant:changed";
/* Local screenshare events */
export const LOCAL_SCREENSHARE_STATUS_CHANGED = "local-screenshare:status-changed";
export const LOCAL_SCREENSHARE_CHANGED = "local-screenshare:state-changed";
/* Remote participant events */
export const REMOTE_PARTICIPANTS_CHANGED = "remote-participants:changed";
/* Room integration events */
export const ROOM_INTEGRATIONS_CHANGED = "room-integrations:changed";
/* Room session events */
export const ROOM_SESSION_ID_CHANGED = "room-session-id:changed";
/* Room lock events */
export const ROOM_LOCK_CHANGED = "room-lock:changed";
/* Screen share events */
export const SCREENSHARE_STARTED = "screenshare:started";
export const SCREENSHARE_STOPPED = "screenshare:stopped";

export const CAMERA_STATE_CHANGED = "camera:state-changed";
export const MICROPHONE_STATE_CHANGED = "microphone:state-changed";

/* Streaming events */
export const STREAMING_STARTED = "streaming:started";
export const STREAMING_STOPPED = "streaming:stopped";

/* Waiting participant events */
export const WAITING_PARTICIPANT_JOINED = "waiting-participant:joined";
export const WAITING_PARTICIPANT_LEFT = "waiting-participant:left";

/* Spotlight participant events */
export const SPOTLIGHT_PARTICIPANT_ADDED = "spotlight:participant-added";
export const SPOTLIGHT_PARTICIPANT_REMOVED = "spotlight:participant-removed";

/* Room joined events */
export const ROOM_JOINED = "room:joined";
export const ROOM_JOINED_ERROR = "room:joined:error";
/* Emitted after ROOM_JOINED when the room was joined again after the signal connection dropped */
export const ROOM_REJOINED = "room:rejoined";

type RoomJoinedEvent = {
    isLocked: boolean;
    selfId: string;
};

type RoomRejoinedEvent = {
    selfId: string;
    previousSelfId: string;
    selfIdChanged: boolean;
};

/* Event types for RoomConnection client */
export type RoomConnectionEvents = {
    [BREAKOUT_CONFIG_CHANGED]: [config: BreakoutState];
    [CAMERA_STATE_CHANGED]: [isCameraEnabled: boolean];
    [CHAT_NEW_MESSAGE]: [message: ChatMessage];
    [CHAT_MESSAGES_CHANGED]: [messages: RoomConnectionState["chatMessages"]];
    [CLOUD_RECORDING_STATUS_CHANGED]: [status: CloudRecordingState | undefined];
    [CONNECTION_STATUS_CHANGED]: [status: ConnectionStatus];
    [LIVE_CAPTIONS_STATUS_CHANGED]: [status: LiveCaptionsState | undefined];
    [LIVE_TRANSCRIPTION_STATUS_CHANGED]: [status: LiveTranscriptionState | undefined];
    [CONNECTION_ERROR_CHANGED]: [error: string | null];
    [CONNECTION_JOIN_STAGE_CHANGED]: [joinStage: JoinRoomStage | null];
    [CONNECTION_KNOCK_RESPONSE_CHANGED]: [knockResponse: RoomConnectionState["knockResponse"]];
    [FILE_UPLOADS_CHANGED]: [uploads: RoomConnectionState["fileUploads"]];
    [AUDIO_ONLY_MODE_CHANGED]: [isEnabled: boolean];
    [REMOTE_PARTICIPANT_QUALITY_REPORT_CHANGED]: [report: RemoteParticipantQualityReport];
    [LOCAL_PARTICIPANT_QUALITY_REPORT_CHANGED]: [report: LocalParticipantQualityReport];
    [LOCAL_PARTICIPANT_CHANGED]: [participant?: LocalParticipantState];
    [LOCAL_SCREENSHARE_STATUS_CHANGED]: [status?: LocalScreenshareStatus];
    [LOCAL_SCREENSHARE_CHANGED]: [status: LocalScreenshareState | undefined];
    [MICROPHONE_STATE_CHANGED]: [isMicrophoneEnabled: boolean];
    [REMOTE_PARTICIPANTS_CHANGED]: [participants: RemoteParticipantState[]];
    [SCREENSHARE_STARTED]: [screenshare: Screenshare];
    [SCREENSHARE_STOPPED]: [screenshareId: string];
    [ROOM_JOINED]: [room: RoomJoinedEvent];
    [ROOM_JOINED_ERROR]: [error: RoomJoinedErrors | string];
    [ROOM_REJOINED]: [room: RoomRejoinedEvent];
    [ROOM_INTEGRATIONS_CHANGED]: [roomIntegrations: RoomIntegrationsState];
    [ROOM_SESSION_ID_CHANGED]: [roomSessionId: string | null];
    [ROOM_LOCK_CHANGED]: [isLocked: boolean | null];
    [WAITING_PARTICIPANT_JOINED]: [participant: WaitingParticipant];
    [WAITING_PARTICIPANT_LEFT]: [participantId: string];
    [SPOTLIGHT_PARTICIPANT_ADDED]: [participant: ClientView];
    [SPOTLIGHT_PARTICIPANT_REMOVED]: [participantId: string];
    [STREAMING_STARTED]: [streaming: LiveStreamState];
    [STREAMING_STOPPED]: [];
};
