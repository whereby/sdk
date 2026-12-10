import { addListener } from "@reduxjs/toolkit";

import {
    ClientView,
    ConnectionStatus,
    JoinRoomErrorNames,
    JoinRoomStage,
    doAcceptWaitingParticipant,
    doAppStart,
    doAppStop,
    selectAppIsActive,
    doOrganizationFetch,
    doCancelKnock,
    doBreakoutJoin,
    doStartBreakoutSession,
    doUpdateBreakoutSession,
    doStopBreakoutSession,
    doAssignBreakoutParticipants,
    doAssignAllBreakoutParticipants,
    doUnassignAllBreakoutParticipants,
    doShuffleBreakoutParticipants,
    doExtendBreakoutTimer,
    doStopBreakoutTimer,
    doEndMeeting,
    doHoldWaitingParticipant,
    doKickParticipant,
    doKnockRoom,
    doLockRoom,
    doRejectWaitingParticipant,
    doRemoveSpotlight,
    doRequestAudioEnable,
    doRequestVideoEnable,
    doRtcReportStreamResolution,
    doSendChatMessage,
    doToggleAudioOnlyMode,
    doRemoveChatMessage,
    doRetryChatMessage,
    doSendFiles,
    doDownloadFile,
    doSetLocalStickyReaction,
    doSpotlightParticipant,
    doStartCloudRecording,
    doStartLiveCaptions,
    doStartLiveTranscription,
    doStartScreenshare,
    doStopCloudRecording,
    doStopLiveCaptions,
    doStopLiveTranscription,
    doStopScreenshare,
    doRequestScreenshareEnable,
    doStartRoomIntegration,
    doStopRoomIntegration,
    doUpdateRoomIntegrationProps,
    selectNotificationsEmitter,
    setDisplayName,
    setRequestedRoomUrl,
    signalEvents,
    roomRejoined,
    StartBreakoutSessionOptions,
    UpdateBreakoutSessionOptions,
    startAppListening,
    toggleCameraEnabled,
    toggleHdModeEnabled,
    toggleLowDataModeEnabled,
    toggleWidescreenModeEnabled,
    toggleMicrophoneEnabled,
    AppConfig,
    ToggleAudioOnlyModeOptions,
} from "../../redux";
import type { Store as AppStore } from "../../redux/store";
import type {
    BreakoutState,
    RemoteParticipantQualityReport,
    LocalParticipantQualityReport,
    ChatFileShare,
    ChatMessage,
    ChatMessageMention,
    CloudRecordingState,
    FileUpload,
    KnockResponse,
    LiveCaptionsState,
    LiveTranscriptionState,
    LocalParticipantState,
    LocalScreenshareStatus,
    LocalScreenshareState,
    RemoteParticipantState,
    RoomConnectionState,
    RoomIntegrationProps,
    RoomJoinedSuccess,
    SendFilesOptions,
    ScreenshareState,
    WaitingParticipantState,
    WherebyClientOptions,
} from "./types";
import {
    BREAKOUT_CONFIG_CHANGED,
    CAMERA_STATE_CHANGED,
    CHAT_NEW_MESSAGE,
    CLOUD_RECORDING_STATUS_CHANGED,
    CONNECTION_ERROR_CHANGED,
    CONNECTION_JOIN_STAGE_CHANGED,
    AUDIO_ONLY_MODE_CHANGED,
    REMOTE_PARTICIPANT_QUALITY_REPORT_CHANGED,
    LOCAL_PARTICIPANT_QUALITY_REPORT_CHANGED,
    CONNECTION_STATUS_CHANGED,
    LIVE_CAPTIONS_STATUS_CHANGED,
    LIVE_TRANSCRIPTION_STATUS_CHANGED,
    LOCAL_PARTICIPANT_CHANGED,
    LOCAL_SCREENSHARE_CHANGED,
    LOCAL_SCREENSHARE_STATUS_CHANGED,
    MICROPHONE_STATE_CHANGED,
    REMOTE_PARTICIPANTS_CHANGED,
    ROOM_JOINED,
    ROOM_JOINED_ERROR,
    ROOM_REJOINED,
    ROOM_SESSION_ID_CHANGED,
    ROOM_LOCK_CHANGED,
    SCREENSHARE_STARTED,
    SCREENSHARE_STOPPED,
    SPOTLIGHT_PARTICIPANT_ADDED,
    SPOTLIGHT_PARTICIPANT_REMOVED,
    STREAMING_STARTED,
    STREAMING_STOPPED,
    WAITING_PARTICIPANT_JOINED,
    WAITING_PARTICIPANT_LEFT,
    type RoomConnectionEvents,
} from "./events";
import { selectRoomConnectionState } from "./selector";
import { BaseClient } from "../BaseClient";
import { doCameraEffectsSwitchPreset } from "../../redux/slices/cameraEffects";
import { doAudioDenoiserDisable, doAudioDenoiserEnable } from "../../redux/slices/audioDenoiser";

export class RoomConnectionClient extends BaseClient<RoomConnectionState, RoomConnectionEvents> {
    protected options: Partial<AppConfig>;
    private selfId: string | null = null;

    private breakoutSubscribers = new Set<(config: BreakoutState) => void>();
    private cameraStateSubscribers = new Set<(isCameraEnabled: boolean) => void>();
    private chatMessageSubscribers = new Set<(messages: ChatMessage[]) => void>();
    private fileUploadsSubscribers = new Set<(uploads: FileUpload[]) => void>();
    private cloudRecordingSubscribers = new Set<(status: CloudRecordingState | undefined | undefined) => void>();
    private connectionErrorSubscribers = new Set<(status: string | null) => void>();
    private joinStageSubscribers = new Set<(joinStage: JoinRoomStage | null) => void>();
    private audioOnlyModeSubscribers = new Set<(isEnabled: boolean) => void>();
    private remoteParticipantQualityReportSubscribers = new Set<(report: RemoteParticipantQualityReport) => void>();
    private localParticipantQualityReportSubscribers = new Set<(report: LocalParticipantQualityReport) => void>();
    private connectionStatusSubscribers = new Set<(status: ConnectionStatus) => void>();
    private knockResponsesSubscribers = new Set<(knockResponses: KnockResponse[]) => void>();
    private liveStreamSubscribers = new Set<(status: { status: "streaming" } | undefined) => void>();
    private liveCaptionsSubscribers = new Set<(status: LiveCaptionsState | undefined) => void>();
    private liveTranscriptionSubscribers = new Set<(status: LiveTranscriptionState | undefined) => void>();
    private localParticipantSubscribers = new Set<(participant?: LocalParticipantState) => void>();
    private localScreenshareStatusSubscribers = new Set<(status?: LocalScreenshareStatus) => void>();
    private localScreenshareSubscribers = new Set<(status: LocalScreenshareState | undefined) => void>();
    private microphoneStateSubscribers = new Set<(isMicrophoneEnabled: boolean) => void>();
    private remoteParticipantsSubscribers = new Set<(participants: RemoteParticipantState[]) => void>();
    private roomSessionIdSubscribers = new Set<(roomSessionId: string | null) => void>();
    private roomLockSubscribers = new Set<(isLocked: boolean | null) => void>();
    private screenshareSubscribers = new Set<(screenshares: ScreenshareState[]) => void>();
    private spotlightedParticipantsSubscribers = new Set<(participants: ClientView[]) => void>();
    private waitingParticipantsSubscribers = new Set<(participants: WaitingParticipantState[]) => void>();

    constructor(store: AppStore) {
        super(store);
        this.options = {};
        this.registerAppListeners();
    }

    protected handleStateChanges(state: RoomConnectionState, previousState: RoomConnectionState): void {
        if (state.chatMessages !== previousState.chatMessages) {
            this.chatMessageSubscribers.forEach((cb) => cb(state.chatMessages));
        }

        if (state.fileUploads !== previousState.fileUploads) {
            this.fileUploadsSubscribers.forEach((cb) => cb(state.fileUploads));
        }

        if (state.cloudRecording !== previousState.cloudRecording) {
            this.cloudRecordingSubscribers.forEach((cb) => cb(state.cloudRecording));
            this.emit(CLOUD_RECORDING_STATUS_CHANGED, state.cloudRecording);
        }

        if (state.liveCaptions !== previousState.liveCaptions) {
            this.liveCaptionsSubscribers.forEach((cb) => cb(state.liveCaptions));
            this.emit(LIVE_CAPTIONS_STATUS_CHANGED, state.liveCaptions);
        }

        if (state.liveTranscription !== previousState.liveTranscription) {
            this.liveTranscriptionSubscribers.forEach((cb) => cb(state.liveTranscription));
            this.emit(LIVE_TRANSCRIPTION_STATUS_CHANGED, state.liveTranscription);
        }

        if (state.breakout !== previousState.breakout) {
            this.breakoutSubscribers.forEach((cb) => cb(state.breakout));
            this.emit(BREAKOUT_CONFIG_CHANGED, state.breakout);
        }

        if (state.connectionStatus !== previousState.connectionStatus) {
            this.connectionStatusSubscribers.forEach((cb) => cb(state.connectionStatus));
            this.emit(CONNECTION_STATUS_CHANGED, state.connectionStatus);
        }

        if (state.knockResponses !== previousState.knockResponses) {
            this.knockResponsesSubscribers.forEach((cb) => cb(state.knockResponses));
        }

        if (state.connectionError !== previousState.connectionError) {
            this.connectionErrorSubscribers.forEach((cb) => cb(state.connectionError));
            this.emit(CONNECTION_ERROR_CHANGED, state.connectionError);
        }

        if (state.joinStage !== previousState.joinStage) {
            this.joinStageSubscribers.forEach((cb) => cb(state.joinStage));
            this.emit(CONNECTION_JOIN_STAGE_CHANGED, state.joinStage);
        }

        if (state.roomSessionId !== previousState.roomSessionId) {
            this.roomSessionIdSubscribers.forEach((cb) => cb(state.roomSessionId));
            this.emit(ROOM_SESSION_ID_CHANGED, state.roomSessionId);
        }

        if (state.isLocked !== previousState.isLocked) {
            this.roomLockSubscribers.forEach((cb) => cb(state.isLocked));
            this.emit(ROOM_LOCK_CHANGED, state.isLocked);
        }

        if (state.isAudioOnlyModeEnabled !== previousState.isAudioOnlyModeEnabled) {
            this.audioOnlyModeSubscribers.forEach((cb) => cb(state.isAudioOnlyModeEnabled));
            this.emit(AUDIO_ONLY_MODE_CHANGED, state.isAudioOnlyModeEnabled);
        }

        if (state.remoteParticipantQualityReport !== previousState.remoteParticipantQualityReport) {
            this.remoteParticipantQualityReportSubscribers.forEach((cb) => cb(state.remoteParticipantQualityReport));
            this.emit(REMOTE_PARTICIPANT_QUALITY_REPORT_CHANGED, state.remoteParticipantQualityReport);
        }

        if (state.localParticipantQualityReport !== previousState.localParticipantQualityReport) {
            this.localParticipantQualityReportSubscribers.forEach((cb) => cb(state.localParticipantQualityReport));
            this.emit(LOCAL_PARTICIPANT_QUALITY_REPORT_CHANGED, state.localParticipantQualityReport);
        }

        if (state.isCameraEnabled !== previousState.isCameraEnabled) {
            this.cameraStateSubscribers.forEach((cb) => cb(state.isCameraEnabled));
            this.emit(CAMERA_STATE_CHANGED, state.isCameraEnabled);
        }

        if (state.isMicrophoneEnabled !== previousState.isMicrophoneEnabled) {
            this.microphoneStateSubscribers.forEach((cb) => cb(state.isMicrophoneEnabled));
            this.emit(MICROPHONE_STATE_CHANGED, state.isMicrophoneEnabled);
        }

        if (state.liveStream !== previousState.liveStream) {
            this.liveStreamSubscribers.forEach((cb) => cb(state.liveStream));
            if (state.liveStream?.status === "streaming") {
                this.emit(STREAMING_STARTED, state.liveStream);
            } else {
                this.emit(STREAMING_STOPPED);
            }
        }

        if (state.localScreenshareStatus !== previousState.localScreenshareStatus) {
            this.localScreenshareStatusSubscribers.forEach((cb) => cb(state.localScreenshareStatus));
            this.emit(LOCAL_SCREENSHARE_STATUS_CHANGED, state.localScreenshareStatus);
        }

        if (state.localScreenshare !== previousState.localScreenshare) {
            this.localScreenshareSubscribers.forEach((cb) => cb(state.localScreenshare));
            this.emit(LOCAL_SCREENSHARE_CHANGED, state.localScreenshare);
        }

        if (state.localParticipant !== previousState.localParticipant) {
            this.localParticipantSubscribers.forEach((cb) => cb(state.localParticipant));
            this.emit(LOCAL_PARTICIPANT_CHANGED, state.localParticipant);
        }

        if (state.remoteParticipants !== previousState.remoteParticipants) {
            this.remoteParticipantsSubscribers.forEach((cb) => cb(state.remoteParticipants));
            this.emit(REMOTE_PARTICIPANTS_CHANGED, state.remoteParticipants);
        }

        if (state.screenshares !== previousState.screenshares) {
            this.screenshareSubscribers.forEach((cb) => cb(state.screenshares));

            const added = state.screenshares.filter((c) => !previousState.screenshares.some((p) => p.id === c.id));
            const removed = previousState.screenshares.filter((p) => !state.screenshares.some((c) => c.id === p.id));

            added.forEach((screenshare) => {
                this.emit(SCREENSHARE_STARTED, screenshare);
            });
            removed.forEach((screenshare) => {
                this.emit(SCREENSHARE_STOPPED, screenshare.id);
            });
        }

        if (state.waitingParticipants !== previousState.waitingParticipants) {
            this.waitingParticipantsSubscribers.forEach((cb) => cb(state.waitingParticipants));

            const added = state.waitingParticipants.filter(
                (c) => !previousState.waitingParticipants.some((p) => p.id === c.id),
            );
            const removed = previousState.waitingParticipants.filter(
                (p) => !state.waitingParticipants.some((c) => c.id === p.id),
            );

            added.forEach((participant) => {
                this.emit(WAITING_PARTICIPANT_JOINED, participant);
            });
            removed.forEach((participant) => {
                this.emit(WAITING_PARTICIPANT_LEFT, participant.id);
            });
        }

        if (state.spotlightedParticipants !== previousState.spotlightedParticipants) {
            this.spotlightedParticipantsSubscribers.forEach((cb) => cb(state.spotlightedParticipants));

            const added = state.spotlightedParticipants.filter(
                (c) => !previousState.spotlightedParticipants.some((p) => p.id === c.id),
            );
            const removed = previousState.spotlightedParticipants.filter(
                (p) => !state.spotlightedParticipants.some((c) => c.id === p.id),
            );

            added.forEach((participant) => {
                this.emit(SPOTLIGHT_PARTICIPANT_ADDED, participant);
            });
            removed.forEach((participant) => {
                this.emit(SPOTLIGHT_PARTICIPANT_REMOVED, participant.id);
            });
        }
    }

    private registerAppListeners() {
        startAppListening({
            actionCreator: signalEvents.roomJoined,
            effect: ({ payload }) => {
                if ("error" in payload) {
                    this.emit(ROOM_JOINED_ERROR, payload.error);
                    return;
                }

                const { selfId } = payload;
                this.selfId = selfId;
                this.emit(ROOM_JOINED, {
                    isLocked: payload.room.isLocked,
                    selfId,
                });
            },
        });

        startAppListening({
            actionCreator: roomRejoined,
            effect: ({ payload }) => {
                const { selfId, previousSelfId } = payload;
                this.emit(ROOM_REJOINED, {
                    selfId,
                    previousSelfId,
                    selfIdChanged: selfId !== previousSelfId,
                });
            },
        });

        startAppListening({
            actionCreator: signalEvents.chatMessage,
            effect: ({ payload }) => {
                this.emit(CHAT_NEW_MESSAGE, {
                    ...payload,
                    removed: false,
                });
            },
        });
    }

    /* Subscriptions */
    public subscribeToChatMessages(callback: (messages: ChatMessage[]) => void): () => void {
        this.chatMessageSubscribers.add(callback);
        return () => this.chatMessageSubscribers.delete(callback);
    }

    public subscribeToFileUploads(callback: (uploads: FileUpload[]) => void): () => void {
        this.fileUploadsSubscribers.add(callback);
        return () => this.fileUploadsSubscribers.delete(callback);
    }

    public subscribeToCloudRecording(callback: (status: CloudRecordingState | undefined) => void): () => void {
        this.cloudRecordingSubscribers.add(callback);
        return () => this.cloudRecordingSubscribers.delete(callback);
    }

    public subscribeToLiveCaptions(callback: (status: LiveCaptionsState | undefined) => void): () => void {
        this.liveCaptionsSubscribers.add(callback);
        return () => this.liveCaptionsSubscribers.delete(callback);
    }

    public subscribeToLiveTranscription(callback: (status: LiveTranscriptionState | undefined) => void): () => void {
        this.liveTranscriptionSubscribers.add(callback);
        return () => this.liveTranscriptionSubscribers.delete(callback);
    }

    public subscribeToBreakoutConfig(callback: (config: BreakoutState) => void): () => void {
        this.breakoutSubscribers.add(callback);
        return () => this.breakoutSubscribers.delete(callback);
    }

    public subscribeToConnectionStatus(callback: (status: ConnectionStatus) => void): () => void {
        this.connectionStatusSubscribers.add(callback);
        return () => this.connectionStatusSubscribers.delete(callback);
    }

    public subscribeToKnockResponses(callback: (knockResponses: KnockResponse[]) => void): () => void {
        this.knockResponsesSubscribers.add(callback);
        return () => this.knockResponsesSubscribers.delete(callback);
    }

    public subscribeToConnectionError(callback: (error: string | null) => void): () => void {
        this.connectionErrorSubscribers.add(callback);
        return () => this.connectionErrorSubscribers.delete(callback);
    }

    public subscribeToJoinStage(callback: (joinStage: JoinRoomStage | null) => void): () => void {
        this.joinStageSubscribers.add(callback);
        return () => this.joinStageSubscribers.delete(callback);
    }

    public subscribeToRoomSessionId(callback: (roomSessionId: string | null) => void): () => void {
        this.roomSessionIdSubscribers.add(callback);
        return () => this.roomSessionIdSubscribers.delete(callback);
    }

    public subscribeToRoomLock(callback: (isLocked: boolean | null) => void): () => void {
        this.roomLockSubscribers.add(callback);
        return () => this.roomLockSubscribers.delete(callback);
    }

    public subscribeToAudioOnlyMode(callback: (isEnabled: boolean) => void): () => void {
        this.audioOnlyModeSubscribers.add(callback);
        return () => this.audioOnlyModeSubscribers.delete(callback);
    }

    /**
     * Subscribe to remote participant quality report changes.
     *
     * The report is keyed by `clientId` and has an entry for each remote client (not the local client).
     * Each entry has a `quality` level (`"ok"`, `"warning"` or `"critical"`), which is the worst of the
     * client's video and audio quality. The report is empty until the call quality monitor starts after
     * joining a room, and is reset to empty after leaving.
     *
     * @param callback - Called with the latest report whenever it changes.
     * @returns A function that removes the subscription.
     */
    public subscribeToRemoteParticipantQualityReport(
        callback: (report: RemoteParticipantQualityReport) => void,
    ): () => void {
        this.remoteParticipantQualityReportSubscribers.add(callback);
        return () => this.remoteParticipantQualityReportSubscribers.delete(callback);
    }

    /**
     * Subscribe to local participant quality report changes.
     *
     * The report has a `quality` level (`"ok"`, `"warning"` or `"critical"`), which is the worst of the
     * local client's video and audio quality, and a `cpu` level (`"ok"`, `"warning"` or `"critical"`) for
     * the local device's CPU pressure. `cpu` is left out when the browser can't measure CPU pressure (it
     * needs the Compute Pressure API). The report is empty until the call quality monitor starts after
     * joining a room, and is reset to empty after leaving.
     *
     * @param callback - Called with the latest report whenever it changes.
     * @returns A function that removes the subscription.
     */
    public subscribeToLocalParticipantQualityReport(
        callback: (report: LocalParticipantQualityReport) => void,
    ): () => void {
        this.localParticipantQualityReportSubscribers.add(callback);
        return () => this.localParticipantQualityReportSubscribers.delete(callback);
    }

    public subscribeToLiveStream(callback: (status: { status: "streaming" } | undefined) => void): () => void {
        this.liveStreamSubscribers.add(callback);
        return () => this.liveStreamSubscribers.delete(callback);
    }

    /**
     * @deprecated Use 'subscribeToLocalScreenshare' instead
     */
    public subscribeToLocalScreenshareStatus(callback: (status?: LocalScreenshareStatus) => void): () => void {
        this.localScreenshareStatusSubscribers.add(callback);
        return () => this.localScreenshareStatusSubscribers.delete(callback);
    }

    public subscribeToLocalScreenshare(callback: (status: LocalScreenshareState | undefined) => void): () => void {
        this.localScreenshareSubscribers.add(callback);
        return () => this.localScreenshareSubscribers.delete(callback);
    }

    public subscribeToLocalParticipant(callback: (participant?: LocalParticipantState) => void): () => void {
        this.localParticipantSubscribers.add(callback);
        return () => this.localParticipantSubscribers.delete(callback);
    }

    public subscribeToRemoteParticipants(callback: (participants: RemoteParticipantState[]) => void): () => void {
        this.remoteParticipantsSubscribers.add(callback);
        return () => this.remoteParticipantsSubscribers.delete(callback);
    }

    public subscribeToScreenshares(callback: (screenshares: ScreenshareState[]) => void): () => void {
        this.screenshareSubscribers.add(callback);
        return () => this.screenshareSubscribers.delete(callback);
    }

    public subscribeToWaitingParticipants(callback: (participants: WaitingParticipantState[]) => void): () => void {
        this.waitingParticipantsSubscribers.add(callback);
        return () => this.waitingParticipantsSubscribers.delete(callback);
    }

    public subscribeToSpotlightedParticipants(callback: (participants: ClientView[]) => void): () => void {
        this.spotlightedParticipantsSubscribers.add(callback);
        return () => this.spotlightedParticipantsSubscribers.delete(callback);
    }

    public subscribeToMicrophoneState(callback: (isMicrophoneEnabled: boolean) => void): () => void {
        this.microphoneStateSubscribers.add(callback);
        return () => this.microphoneStateSubscribers.delete(callback);
    }

    public subscribeToCameraState(callback: (isCameraEnabled: boolean) => void): () => void {
        this.cameraStateSubscribers.add(callback);
        return () => this.cameraStateSubscribers.delete(callback);
    }

    /**
     * Get the current state of the Whereby client.
     * @return {object} - The current state of the client.
     */
    public getState() {
        return selectRoomConnectionState(this.store.getState());
    }

    /**
     * Get the event emitter for the Whereby client.
     * @return {EventEmitter} - The event emitter instance.
     */
    public getNotificationsEventEmitter() {
        return selectNotificationsEmitter(this.store.getState());
    }

    /**
     * Initialize the client with options.
     * This method can be called multiple times to update options.
     * A new `roomUrl` fetches the room, so `isLocked` is known before joining.
     * @param options<WherebyClientOptions> - Options for the Whereby client.
     */
    public initialize(options: WherebyClientOptions) {
        this.options = options;

        const needsRoomFetch = !options.assistantKey && !options.isNodeSdk;
        this.store.dispatch(setRequestedRoomUrl((needsRoomFetch && options.roomUrl) || null));
    }

    /**
     * Join a Whereby room.
     * The promise rejects if the room URL is not provided, if the room can't be joined, and with `"join_cancelled"`
     * when the room is left or joined again before this join has finished.
     */
    public joinRoom(): Promise<RoomJoinedSuccess> {
        const { roomUrl } = this.options;

        if (!roomUrl) {
            return Promise.reject(new Error("Room URL is required to join a room."));
        }

        const roomConfig: AppConfig = {
            localMediaOptions: this.options.localMediaOptions || undefined,
            initialMuteStates: this.options.initialMuteStates || undefined,
            displayName: this.options.displayName || "Guest",
            roomKey: this.options.roomKey || null,
            externalId: this.options.externalId || null,
            roomUrl,
            assistantKey: this.options.assistantKey || null,
            isNodeSdk: this.options.isNodeSdk || false,
            isAudioRecorder: this.options.isAudioRecorder ?? false,
            isDialIn: this.options.isDialIn ?? false,
        };

        this.store.dispatch(doAppStart(roomConfig));

        let resolve: (value: RoomJoinedSuccess | PromiseLike<RoomJoinedSuccess>) => void;
        let reject: (reason: unknown) => void;
        const promise = new Promise<RoomJoinedSuccess>((res, rej) => {
            resolve = res;
            reject = rej;
        });

        const unsubscribeRoomJoined = this.store.dispatch(
            addListener({
                actionCreator: signalEvents.roomJoined,
                effect: ({ payload }) => {
                    stopListening();

                    if ("error" in payload) {
                        reject?.(payload.error);
                        return;
                    }

                    resolve?.(payload);
                },
            }),
        );

        // Without the organization the room is never joined, so roomJoined would never arrive.
        const unsubscribeOrganizationFetchFailed = this.store.dispatch(
            addListener({
                actionCreator: doOrganizationFetch.rejected,
                effect: () => {
                    stopListening();

                    reject?.("organization_fetch_failed" satisfies JoinRoomErrorNames);
                },
            }),
        );

        const unsubscribeJoinCancelled = this.store.dispatch(
            addListener({
                predicate: (action) => doAppStop.match(action) || doAppStart.match(action),
                effect: () => {
                    stopListening();

                    promise.catch(() => undefined);
                    reject?.("join_cancelled" satisfies JoinRoomErrorNames);
                },
            }),
        );

        const stopListening = () => {
            unsubscribeRoomJoined();
            unsubscribeOrganizationFetchFailed();
            unsubscribeJoinCancelled();
        };

        return promise;
    }

    /**
     * Send a chat message to the room.
     * @param text - The message text to send.
     * @param parentId - Optional id of the message this is a reply to.
     * @param isBroadcast - When true and a breakout session is active, the message is broadcast to all
     * breakout groups instead of only the sender's group.
     * @param mentions - Optional participants mentioned in the message, identified by their participant id
     * (`clientId`). Write each one in `text` as `@displayName`, which is how Whereby's room app finds and highlights it.
     * @returns The message's `localId`. The message shows up in `chatMessages` straight away with `deliveryStatus`
     * `pending`. Returns `undefined` when the room isn't connected, and nothing is sent.
     */
    public sendChatMessage(
        text: string,
        parentId?: string,
        isBroadcast?: boolean,
        mentions?: ChatMessageMention[],
    ): string | undefined {
        const localId = this.store.dispatch(doSendChatMessage({ text, parentId, isBroadcast, mentions }));
        return localId || undefined;
    }

    /**
     * Send a failed chat message again.
     * @param localId - The `localId` of a message whose `deliveryStatus` is `failed`.
     */
    public retryChatMessage(localId: string) {
        this.store.dispatch(doRetryChatMessage({ localId }));
    }

    /**
     * Remove a chat message from the room.
     * @param id - The message id to remove.
     * @param sig - The message signature to use to authorize removal.
     */
    public removeChatMessage(id: string, sig?: string | null) {
        this.store.dispatch(doRemoveChatMessage({ id, sig }));
    }

    /**
     * Upload files and share them with the room as chat messages. Each file is shared as its own
     * chat message, so replying with both text and files means calling
     * {@link RoomConnectionClient.sendChatMessage} and this method with the same `parentId`.
     * @param files - The files to share.
     * @param options.parentId - Optional id of the message the files are a reply to.
     * @param options.isBroadcast - When true and a breakout session is active, the files are broadcast
     * to all breakout groups instead of only the sender's group.
     */
    public sendFiles(files: File[], options?: SendFilesOptions) {
        this.store.dispatch(doSendFiles({ files, ...options }));
    }

    /**
     * Download a shared file. Resolves with the file contents as a Blob
     * @param file - The shared file to download.
     */
    public downloadFile(file: ChatFileShare): Promise<Blob> {
        return this.store.dispatch(doDownloadFile({ file })).unwrap();
    }

    /**
     * Knock the room.
     */
    public knock() {
        this.store.dispatch(doKnockRoom());
    }

    /**
     * Cancel the knock request.
     */
    public cancelKnock() {
        this.store.dispatch(doCancelKnock());
    }

    /**
     * Leave the current room.
     * This method will reset the client state.
     */
    public leaveRoom() {
        if (selectAppIsActive(this.store.getState())) {
            this.store.dispatch(doAppStop());
        }
        this.selfId = null;
    }

    /**
     * Set the display name for the local participant.
     * @param displayName - The display name to set.
     */
    public setDisplayName(displayName: string) {
        this.store.dispatch(setDisplayName({ displayName }));
    }

    /**
     * Toggle the camera on or off.
     * @param enabled - If true, enables the camera; if false, disables it.
     * If undefined, toggles the current state.
     */
    public toggleCamera(enabled?: boolean) {
        this.store.dispatch(toggleCameraEnabled({ enabled }));
    }

    /**
     * Toggle the microphone on or off.
     * @param enabled - If true, enables the microphone; if false, disables it.
     * If undefined, toggles the current state.
     */
    public toggleMicrophone(enabled?: boolean) {
        this.store.dispatch(toggleMicrophoneEnabled({ enabled }));
    }

    /**
     * Toggle video hd mode on or off.
     * @param enabled - If true, enables hd mode; if false, disables it.
     * If undefined, toggles the current state.
     */
    public toggleHdMode(enabled?: boolean) {
        this.store.dispatch(toggleHdModeEnabled({ enabled }));
    }

    /**
     * Toggle low data mode on or off.
     * @param enabled - If true, enables low data mode; if false, disables it.
     * If undefined, toggles the current state.
     */
    public toggleLowDataMode(enabled?: boolean) {
        this.store.dispatch(toggleLowDataModeEnabled({ enabled }));
    }

    /**
     * Toggle audio-only mode on or off. While enabled, all incoming video is paused and only audio is received.
     * @param enabled - If true, enables audio-only mode; if false, disables it.
     * If undefined, toggles the current state.
     * @param options - Optional settings for audio-only mode.
     * @param options.autoDisableLocalCamera - If true, also turns off the local camera when enabling audio-only mode.
     * The camera is not turned back on when audio-only mode is disabled.
     */
    public toggleAudioOnlyMode(enabled?: boolean, options?: ToggleAudioOnlyModeOptions) {
        this.store.dispatch(doToggleAudioOnlyMode({ enabled, ...options }));
    }

    /**
     * Toggle video widescreen mode on or off.
     * @param enabled - If true, enables widescreen mode; if false, disables it.
     * If undefined, toggles the current state.
     */
    public toggleWidescreenMode(enabled?: boolean) {
        this.store.dispatch(toggleWidescreenModeEnabled({ enabled }));
    }

    /**
     * Toggle raised hand.
     * @param enabled - If true, raises the hand; if false, lowers it.
     * If undefined, toggles the current state.
     */
    public toggleRaiseHand(enabled?: boolean) {
        this.store.dispatch(doSetLocalStickyReaction({ enabled }));
    }

    /**
     * Ask a participant to speak.
     * @param participantId - The ID of the participant to ask.
     */
    public askToSpeak(participantId: string) {
        this.store.dispatch(doRequestAudioEnable({ clientIds: [participantId], enable: true }));
    }

    /**
     * Ask a participant to turn on their camera.
     * @param participantId - The ID of the participant to ask.
     */
    public askToTurnOnCamera(participantId: string) {
        this.store.dispatch(doRequestVideoEnable({ clientIds: [participantId], enable: true }));
    }

    /**
     * Ask a participant to share their screen.
     * @param participantId - The ID of the participant to ask.
     */
    public askToTurnOnScreenshare(participantId: string) {
        this.store.dispatch(doRequestScreenshareEnable({ clientId: participantId, enable: true }));
    }

    /**
     * Accept a waiting participant.
     * @param participantId - The ID of the participant to accept.
     */
    public acceptWaitingParticipant(participantId: string) {
        this.store.dispatch(doAcceptWaitingParticipant({ participantId }));
    }

    /**
     * Put a waiting participant on hold, optionally sending them a message.
     * The participant remains in the waiting room.
     * @param participantId - The ID of the participant to put on hold.
     * @param response - An optional message to show the waiting participant.
     */
    public holdWaitingParticipant(participantId: string, response?: string) {
        this.store.dispatch(doHoldWaitingParticipant({ participantId, response }));
    }

    /**
     * Reject a waiting participant, optionally sending them a message.
     * @param participantId - The ID of the participant to reject.
     * @param response - An optional message to show the rejected participant.
     */
    public rejectWaitingParticipant(participantId: string, response?: string) {
        this.store.dispatch(doRejectWaitingParticipant({ participantId, response }));
    }

    /**
     * Start cloud recording.
     */
    public startCloudRecording() {
        this.store.dispatch(doStartCloudRecording());
    }

    /**
     * Stop cloud recording.
     */
    public stopCloudRecording() {
        this.store.dispatch(doStopCloudRecording());
    }

    /**
     * Start live transcription.
     */
    public startLiveTranscription() {
        this.store.dispatch(doStartLiveTranscription());
    }

    /**
     * Stop live transcription.
     */
    public stopLiveTranscription() {
        this.store.dispatch(doStopLiveTranscription());
    }

    /**
     * Start live captions.
     */
    public startLiveCaptions() {
        this.store.dispatch(doStartLiveCaptions());
    }

    /**
     * Stop live captions.
     */
    public stopLiveCaptions() {
        this.store.dispatch(doStopLiveCaptions());
    }

    /**
     * Start screensharing.
     */
    public startScreenshare() {
        this.store.dispatch(doStartScreenshare());
    }

    /**
     * Stop screensharing.
     */
    public stopScreenshare() {
        this.store.dispatch(doStopScreenshare());
    }

    /**
     * Stop participant screenshare.
     * @param participantId - The ID of the participant to stop screensharing.
     */
    public stopParticipantScreenshare(participantId: string) {
        this.store.dispatch(doRequestScreenshareEnable({ clientId: participantId, enable: false }));
    }

    /**
     * Lock or unlock the room.
     * @param locked - If true, locks the room; if false, unlocks it.
     */
    public lockRoom(locked: boolean) {
        this.store.dispatch(doLockRoom({ locked }));
    }

    /**
     * Mute participants.
     * @param participantIds - An array of participant IDs to mute.
     * This method will mute the specified participants.
     */
    public muteParticipants(participantIds: string[]) {
        this.store.dispatch(doRequestAudioEnable({ clientIds: participantIds, enable: false }));
    }

    /**
     * Turn off participant cameras.
     * @param participantIds - An array of participant IDs to turn off cameras for.
     * This method will turn off the specified participants' cameras.
     */
    public turnOffParticipantCameras(participantIds: string[]) {
        this.store.dispatch(doRequestVideoEnable({ clientIds: participantIds, enable: false }));
    }

    /**
     * Spotlight a participant's camera or screenshare.
     * @param clientViewId - The participant's id for their camera, or the screenshare's view id
     * (`pres-<participantId>`) for their screenshare.
     */
    public spotlightParticipant(clientViewId: string) {
        this.store.dispatch(doSpotlightParticipant({ id: clientViewId }));
    }

    /**
     * Remove the spotlight from a participant's camera or screenshare. Requires host privileges, except for the
     * local participant's own camera and screenshare.
     * @param clientViewId - As for `spotlightParticipant`.
     */
    public removeSpotlight(clientViewId: string) {
        this.store.dispatch(doRemoveSpotlight({ id: clientViewId }));
    }

    /**
     * Kick a participant from the room.
     * @param participantId - The ID of the participant to kick.
     */
    public kickParticipant(participantId: string) {
        this.store.dispatch(doKickParticipant({ clientId: participantId }));
    }

    /**
     * End the meeting.
     * @param stayBehind - If true, the local participant will stay behind; if false, they will leave.
     * If undefined, defaults to false.
     */
    public endMeeting(stayBehind: boolean = false) {
        this.store.dispatch(doEndMeeting({ stayBehind }));
    }

    /**
     * Share a room integration with everyone in the room, or in the current breakout group.
     *
     * The integration must be enabled for the room. `tagName` and `props` come from the integration's
     * own bootstrap: they describe which content element to render and with which attributes.
     *
     * @param options.roomIntegrationId - The integration to start.
     * @param options.tagName - Custom element name for the content frame.
     * @param options.shareUrl - The https url of the shared content.
     * @param options.props - Optional props to pass to the content frame.
     */
    public startRoomIntegration(options: {
        roomIntegrationId: string;
        tagName: string;
        shareUrl: string;
        props?: RoomIntegrationProps;
    }) {
        this.store.dispatch(doStartRoomIntegration(options));
    }

    /**
     * Stop a running room integration.
     *
     * @param options.roomIntegrationSessionId - The running session to stop.
     * @param options.intent - "end" when the user deliberately ended it, otherwise "stop".
     */
    public stopRoomIntegration(options: { roomIntegrationSessionId: string; intent?: "stop" | "end" }) {
        this.store.dispatch(doStopRoomIntegration(options));
    }

    /**
     * Update the props of a running room integration, propagating them to everyone in the room.
     * This is how integration state such as playback position is kept in sync.
     *
     * @param options.roomIntegrationSessionId - The running session to update.
     * @param options.props - Partial patch, merged into the session's existing props.
     */
    public updateRoomIntegrationProps(options: { roomIntegrationSessionId: string; props: RoomIntegrationProps }) {
        this.store.dispatch(doUpdateRoomIntegrationProps(options));
    }

    /**
     * Join a breakout group.
     * @param group - The ID of the breakout group to join.
     */
    public joinBreakoutGroup(group: string) {
        this.store.dispatch(doBreakoutJoin({ group }));
    }

    /**
     * Join the breakout main room.
     */
    public joinBreakoutMainRoom() {
        this.store.dispatch(doBreakoutJoin({ group: "" }));
    }

    /**
     * Start a breakout session. Requires host privileges.
     * @param options - The groups, optional participant assignments and session settings.
     */
    public startBreakoutSession(options: StartBreakoutSessionOptions) {
        this.store.dispatch(doStartBreakoutSession(options));
    }

    /**
     * Update an ongoing breakout session's groups and/or settings. Requires host privileges.
     * @param options - The groups, participant assignments and session settings to update.
     */
    public updateBreakoutSession(options: UpdateBreakoutSessionOptions) {
        this.store.dispatch(doUpdateBreakoutSession(options));
    }

    /**
     * Stop the ongoing breakout session. Requires host privileges.
     */
    public stopBreakoutSession() {
        this.store.dispatch(doStopBreakoutSession());
    }

    /**
     * Assign participants to breakout groups. Requires host privileges.
     * @param assignments - A map of participant `clientId -> groupId`. Merged with the current
     * assignments (participants not included keep theirs); an empty `groupId` unassigns the participant.
     */
    public assignBreakoutParticipants(assignments: { [clientId: string]: string }) {
        this.store.dispatch(doAssignBreakoutParticipants({ assignments }));
    }

    /**
     * Randomly distribute all remote participants across the breakout groups. Requires host privileges.
     */
    public assignAllBreakoutParticipants() {
        this.store.dispatch(doAssignAllBreakoutParticipants());
    }

    /**
     * Clear all breakout group assignments. Requires host privileges.
     */
    public unassignAllBreakoutParticipants() {
        this.store.dispatch(doUnassignAllBreakoutParticipants());
    }

    /**
     * Re-shuffle the currently-assigned participants across the breakout groups. Requires host privileges.
     */
    public shuffleBreakoutParticipants() {
        this.store.dispatch(doShuffleBreakoutParticipants());
    }

    /**
     * Extend the running breakout timer. Requires host privileges.
     * @param seconds - Number of seconds to add (default 60).
     */
    public extendBreakoutTimer(seconds?: number) {
        this.store.dispatch(doExtendBreakoutTimer({ seconds }));
    }

    /**
     * Stop the running breakout timer (the session itself stays active). Requires host privileges.
     */
    public stopBreakoutTimer() {
        this.store.dispatch(doStopBreakoutTimer());
    }

    /**
     * Broadcast a main-room participant's audio/video into all breakout groups. This spotlights the
     * participant; during an active breakout the SFU routes their stream into every group. Requires
     * host privileges.
     * @param participantId - The clientId of the participant to broadcast.
     */
    public broadcastToGroups(participantId: string) {
        this.store.dispatch(doSpotlightParticipant({ id: participantId }));
    }

    /**
     * Stop broadcasting a participant into the breakout groups (removes their spotlight). Requires
     * host privileges.
     * @param participantId - The clientId of the participant to stop broadcasting.
     */
    public stopBroadcastToGroups(participantId: string) {
        this.store.dispatch(doRemoveSpotlight({ id: participantId }));
    }

    /**
     * Report stream resolution.
     * @param streamId - The ID of the stream to report.
     * @param width - The width of the stream.
     * @param height - The height of the stream.
     */
    public reportStreamResolution(streamId: string, width: number, height: number) {
        this.store.dispatch(doRtcReportStreamResolution({ streamId, width, height }));
    }

    /**
     * Replace the local stream with a new effect stream.
     * @param effectId - The ID of the effect to use.
     */
    public async switchCameraEffect(effectId: string): Promise<void> {
        try {
            await this.store.dispatch(doCameraEffectsSwitchPreset({ effectId }));
        } catch (error) {
            return Promise.reject(error);
        }

        return Promise.resolve();
    }

    /**
     * Replace the local stream with a custom image effect stream.
     * @param imageUrl - The URL of the custom image to use as the background. This needs to be a base64 encoded image or a URL accessible from the browser.
     */

    public async switchCameraEffectCustom(imageUrl: string): Promise<void> {
        try {
            await this.store.dispatch(
                doCameraEffectsSwitchPreset({
                    effectId: "image-custom",
                    backgroundUrl: imageUrl,
                }),
            );
        } catch (error) {
            return Promise.reject(error);
        }

        return Promise.resolve();
    }

    /**
     * Remove the effect stream and revert to the original local stream.
     */
    public async clearCameraEffect(): Promise<void> {
        try {
            await this.store.dispatch(doCameraEffectsSwitchPreset({ effectId: null }));
        } catch (error) {
            return Promise.reject(error);
        }

        return Promise.resolve();
    }

    /**
     * Enable audio noise suppression on the local microphone stream. The
     * denoiser is automatically reapplied if the microphone device is later
     * switched. The denoiser code is loaded on demand the first time it is
     * enabled.
     */
    public async enableAudioDenoiser(): Promise<void> {
        try {
            await this.store.dispatch(doAudioDenoiserEnable());
        } catch (error) {
            return Promise.reject(error);
        }
        return Promise.resolve();
    }

    /**
     * Disable audio noise suppression and revert to the raw microphone stream.
     */
    public async disableAudioDenoiser(): Promise<void> {
        try {
            await this.store.dispatch(doAudioDenoiserDisable());
        } catch (error) {
            return Promise.reject(error);
        }
        return Promise.resolve();
    }

    /**
     * Destroy the client.
     * This method will stop the app and reset the client state.
     */
    public destroy() {
        super.destroy();
        if (selectAppIsActive(this.store.getState())) {
            this.store.dispatch(doAppStop());
        }
        this.removeAllListeners();
        this.selfId = null;
        this.breakoutSubscribers.clear();
        this.cameraStateSubscribers.clear();
        this.chatMessageSubscribers.clear();
        this.fileUploadsSubscribers.clear();
        this.cloudRecordingSubscribers.clear();
        this.connectionErrorSubscribers.clear();
        this.joinStageSubscribers.clear();
        this.audioOnlyModeSubscribers.clear();
        this.remoteParticipantQualityReportSubscribers.clear();
        this.localParticipantQualityReportSubscribers.clear();
        this.connectionStatusSubscribers.clear();
        this.knockResponsesSubscribers.clear();
        this.liveStreamSubscribers.clear();
        this.localParticipantSubscribers.clear();
        this.localScreenshareStatusSubscribers.clear();
        this.localScreenshareSubscribers.clear();
        this.microphoneStateSubscribers.clear();
        this.remoteParticipantsSubscribers.clear();
        this.roomSessionIdSubscribers.clear();
        this.roomLockSubscribers.clear();
        this.screenshareSubscribers.clear();
        this.spotlightedParticipantsSubscribers.clear();
        this.waitingParticipantsSubscribers.clear();
    }
}
