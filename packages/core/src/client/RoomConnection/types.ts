import {
    RoleName,
    ChatFileShare,
    ChatMessageMention,
    ChatMessage as SignalChatMessage,
    KickReason,
    KnockResponse,
} from "@whereby.com/media";
import { LocalParticipant, RemoteParticipant, Screenshare } from "../../RoomParticipant";
import {
    ChatMessageDeliveryStatus,
    RemoteParticipantQualityReport,
    LocalParticipantQualityReport,
    ClientView,
    ConnectionStatus,
    FileUpload,
    JoinRoomStage,
    InitialMuteStates,
    NotificationsEventEmitter,
    RoomIntegration,
    RoomIntegrationErrorDetail,
    RoomIntegrationSessionView,
} from "../../redux";
import LiveCaption from "../../api/models/LiveCaption";

export type {
    RoomJoinedSuccess,
    ChatFileShare,
    ChatMessageMention,
    KickReason,
    KnockResponse,
    KnockResponseSender,
    RoomIntegrationProps,
} from "@whereby.com/media";
export type {
    ChatMessageDeliveryStatus,
    SendChatMessageResult,
    CallQualityLevel,
    CPUQualityLevel,
    RemoteParticipantQualityReport,
    LocalParticipantQualityReport,
    FileUpload,
    FileShareError,
    SendFilesOptions,
    ToggleAudioOnlyModeOptions,
} from "../../redux";
export type {
    RoomIntegration,
    RoomIntegrationError,
    RoomIntegrationErrorDetail,
    RoomIntegrationSession,
    RoomIntegrationSessionView,
} from "../../redux/slices/roomIntegrations";

export type LocalMediaOptions = {
    audio: boolean;
    video: boolean;
};

export interface WherebyClientOptions {
    localMediaOptions?: LocalMediaOptions;
    initialMuteStates?: InitialMuteStates;
    displayName?: string;
    roomUrl?: string;
    assistantKey?: string | null;
    roomKey?: string | null;
    externalId?: string | null;
    isNodeSdk?: boolean;
}
export type RemoteParticipantState = Omit<RemoteParticipant, "newJoiner" | "streams"> & {
    breakoutGroupAssigned: string;
};
export interface LocalParticipantState extends LocalParticipant {
    isScreenSharing: boolean;
    roleName: RoleName;
    clientClaim?: string;
    breakoutGroupAssigned: string;
}
export interface WaitingParticipantState {
    id: string;
    displayName: string | null;
}
export interface ChatMessageState {
    senderId: string;
    timestamp: string;
    text: string;
    file?: ChatFileShare;
    /**
     * Set on messages sent from this client, and stays the same after the server gives the message its own `id`.
     * Use it as the React key and to retry a failed message.
     */
    localId?: string;
    /** For messages sent from this client: `pending` until the server confirms it, then `sent`, or `failed`. */
    deliveryStatus?: ChatMessageDeliveryStatus;
    /** Why a message failed: the server's error code (such as `too_long_text`), or `timeout`. */
    deliveryError?: string;
}
export type ScreenshareState = Screenshare;

export type LocalScreenshareStatus = "starting" | "active" | "error";

export type ChatMessage = Pick<
    SignalChatMessage,
    "id" | "senderId" | "parentId" | "timestamp" | "text" | "sig" | "broadcast" | "breakoutGroup"
> & {
    removed: boolean;
    file?: ChatFileShare;
    mentions?: ChatMessageMention[];
    mentionsLocalParticipant: boolean;
    /**
     * Set on messages sent from this client, and stays the same after the server gives the message its own `id`.
     * Use it as the React key and to retry a failed message.
     */
    localId?: string;
    /** For messages sent from this client: `pending` until the server confirms it, then `sent`, or `failed`. */
    deliveryStatus?: ChatMessageDeliveryStatus;
    /** Why a message failed: the server's error code (such as `too_long_text`), or `timeout`. */
    deliveryError?: string;
};

export type CloudRecordingState = {
    error?: string;
    status: "recording" | "requested" | "error";
    startedAt?: number;
};

export type LiveCaptionsState = {
    error?: string;
    status: "captioning" | "requested" | "error";
    startedAt?: number;
    captionLog: Array<LiveCaption>;
};

export type LiveTranscriptionState = {
    error?: string;
    status: "transcribing" | "requested" | "error";
    startedAt?: number;
};

export type LocalScreenshareState = {
    error?: unknown;
    status: "screensharing" | "requested" | "error";
    startedAt?: number;
};

export type LiveStreamState = {
    status: "streaming";
    startedAt?: number;
};

export type BreakoutState = {
    /** Breakout groups require a group (SFU) room; false in peer-to-peer rooms. */
    isAvailable: boolean;
    /** Set when a breakout action was refused, e.g. starting a session in a peer-to-peer room. */
    error: string | null;
    isActive: boolean;
    currentGroup: {
        id: string | null;
        name: string;
    } | null;
    groups: { [groupId: string]: string } | null;
    enforceAssignment: boolean;
    autoMoveToGroup: boolean;
    moveToGroupGracePeriod: number | null;
    autoMoveToMain: boolean;
    moveToMainGracePeriod: number | null;
    breakoutTimerSetting: boolean;
    breakoutTimerDuration: number;
    startedAt: Date | null;
    endTime: number | null;
    moveToGroupAt: number | null;
    moveToMainAt: number | null;
    groupedParticipants: {
        clients: ClientView[];
        group: {
            id: string;
            name: string;
        } | null;
    }[];
    participantsInCurrentGroup: ClientView[];
    broadcastingParticipants: ClientView[];
};

export type RoomIntegrationsState = {
    hasFetched: boolean;
    isFetching: boolean;
    error: RoomIntegrationErrorDetail | null;
    embeddable: RoomIntegration[];
    enabled: RoomIntegration[];
    running: RoomIntegrationSessionView[];
};

export interface RoomConnectionState {
    connectionStatus: ConnectionStatus;
    connectionError: string | null;
    joinStage: JoinRoomStage | null;
    knockResponse: KnockResponse | null;
    /**
     * Every message the host has sent while you knock, oldest first. Cleared when the knock ends: let in, turned away
     * or cancelled.
     */
    knockResponses: KnockResponse[];
    chatMessages: ChatMessage[];
    fileUploads: FileUpload[];
    cloudRecording?: CloudRecordingState;
    breakout: BreakoutState;
    remoteParticipantQualityReport: RemoteParticipantQualityReport;
    localParticipantQualityReport: LocalParticipantQualityReport;
    events?: NotificationsEventEmitter;
    isAudioOnlyModeEnabled: boolean;
    isCameraEnabled: boolean;
    isMicrophoneEnabled: boolean;
    /**
     * Whether the room is locked. Known before joining once the room is fetched, and null until then. Also null when
     * the room doesn't exist or can't be fetched. Assistants and Node.js participants don't fetch the room, so they
     * only know it after joining.
     */
    isLocked: boolean | null;
    /**
     * Why you were removed from the room, when `connectionStatus` is `"kicked"`: `"end-meeting"` when the host ended
     * the meeting for everyone, `"kick"` when the host removed you. Null until you're kicked, and cleared when you join
     * again.
     */
    kickReason: KickReason | null;
    liveStream?: LiveStreamState;
    liveCaptions?: LiveCaptionsState;
    liveTranscription?: LiveTranscriptionState;
    localScreenshareStatus?: LocalScreenshareStatus;
    localScreenshare?: LocalScreenshareState;
    localParticipant?: LocalParticipantState;
    remoteParticipants: RemoteParticipantState[];
    roomIntegrations: RoomIntegrationsState;
    roomSessionId: string | null;
    screenshares: Screenshare[];
    waitingParticipants: WaitingParticipantState[];
    spotlightedParticipants: ClientView[];
}
