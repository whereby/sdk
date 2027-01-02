import {
    ChatFileShare,
    ChatMessageMention,
    InitialMuteStates,
    LocalMediaOptions,
    RoomIntegrationProps,
    RoomJoinedSuccess,
    SendFilesOptions,
    StartBreakoutSessionOptions,
    ToggleAudioOnlyModeOptions,
    UpdateBreakoutSessionOptions,
} from "@whereby.com/core";

import { UseLocalMediaResult } from "../useLocalMedia/types";

export interface RoomConnectionOptions {
    displayName?: string; // Might not be needed at all
    /** Which devices to acquire. These are passed on as getUserMedia constraints. */
    localMediaOptions?: LocalMediaOptions;
    /**
     * Whether to join with the camera and/or microphone muted, while still acquiring them.
     * `true` means muted, an omitted key leaves that device untouched.
     */
    initialMuteStates?: InitialMuteStates;
    roomKey?: string;
    localMedia?: UseLocalMediaResult;
    externalId?: string;
}

export interface UseRoomConnectionOptions extends Omit<RoomConnectionOptions, "localMedia"> {
    localMedia?: UseLocalMediaResult;
}

export interface RoomConnectionActions {
    askToSpeak: (participantId: string) => void;
    askToTurnOnCamera: (participantId: string) => void;
    acceptWaitingParticipant: (participantId: string) => void;
    holdWaitingParticipant: (participantId: string, response?: string) => void;
    knock: () => void;
    cancelKnock: () => void;
    joinRoom: () => Promise<RoomJoinedSuccess>;
    leaveRoom: () => void;
    lockRoom: (locked: boolean) => void;
    muteParticipants: (clientIds: string[]) => void;
    turnOffParticipantCameras: (clientIds: string[]) => void;
    kickParticipant: (clientId: string) => void;
    endMeeting: (stayBehind?: boolean) => void;
    rejectWaitingParticipant: (participantId: string, response?: string) => void;
    sendChatMessage: (text: string, parentId?: string, isBroadcast?: boolean, mentions?: ChatMessageMention[]) => void;
    removeChatMessage: (id: string, sig?: string | null) => void;
    sendFiles: (files: File[], options?: SendFilesOptions) => void;
    downloadFile: (file: ChatFileShare) => Promise<Blob>;
    setDisplayName: (displayName: string) => void;
    startCloudRecording: () => void;
    startLiveCaptions: () => void;
    startLiveTranscription: () => void;
    startScreenshare: () => void;
    stopCloudRecording: () => void;
    stopLiveCaptions: () => void;
    stopLiveTranscription: () => void;
    stopScreenshare: () => void;
    toggleCamera: (enabled?: boolean) => void;
    toggleMicrophone: (enabled?: boolean) => void;
    toggleRaiseHand: (enabled?: boolean) => void;
    toggleHdMode: (enabled?: boolean) => void;
    toggleLowDataMode: (enabled?: boolean) => void;
    toggleAudioOnlyMode: (enabled?: boolean, options?: ToggleAudioOnlyModeOptions) => void;
    toggleWidescreenMode: (enabled?: boolean) => void;
    spotlightParticipant: (clientViewId: string) => void;
    removeSpotlight: (clientViewId: string) => void;
    joinBreakoutGroup: (group: string) => void;
    joinBreakoutMainRoom: () => void;
    startRoomIntegration: (options: {
        roomIntegrationId: string;
        tagName: string;
        shareUrl: string;
        props?: RoomIntegrationProps;
    }) => void;
    stopRoomIntegration: (options: { roomIntegrationSessionId: string; intent?: "stop" | "end" }) => void;
    updateRoomIntegrationProps: (options: { roomIntegrationSessionId: string; props: RoomIntegrationProps }) => void;
    startBreakoutSession: (options: StartBreakoutSessionOptions) => void;
    updateBreakoutSession: (options: UpdateBreakoutSessionOptions) => void;
    stopBreakoutSession: () => void;
    assignBreakoutParticipants: (assignments: { [clientId: string]: string }) => void;
    assignAllBreakoutParticipants: () => void;
    unassignAllBreakoutParticipants: () => void;
    shuffleBreakoutParticipants: () => void;
    extendBreakoutTimer: (seconds?: number) => void;
    stopBreakoutTimer: () => void;
    broadcastToGroups: (participantId: string) => void;
    stopBroadcastToGroups: (participantId: string) => void;
    /** @deprecated Use `switchCameraEffect` from `useLocalMedia` instead. */
    switchCameraEffect: (effectId: string) => Promise<void>;
    /** @deprecated Use `switchCameraEffectCustom` from `useLocalMedia` instead. */
    switchCameraEffectCustom: (imageUrl: string) => Promise<void>;
    /** @deprecated Use `clearCameraEffect` from `useLocalMedia` instead. */
    clearCameraEffect: () => Promise<void>;
    /** @deprecated Use `enableAudioDenoiser` from `useLocalMedia` instead. */
    enableAudioDenoiser: () => Promise<void>;
    /** @deprecated Use `disableAudioDenoiser` from `useLocalMedia` instead. */
    disableAudioDenoiser: () => Promise<void>;
    askToTurnOnScreenshare: (participantId: string) => void;
    stopParticipantScreenshare: (participantId: string) => void;
}
