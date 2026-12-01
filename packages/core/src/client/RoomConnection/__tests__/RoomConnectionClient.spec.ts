import { RoomConnectionClient } from "../";
import {
    AUDIO_ONLY_MODE_CHANGED,
    CHAT_MESSAGES_CHANGED,
    CONNECTION_KNOCK_RESPONSE_CHANGED,
    FILE_UPLOADS_CHANGED,
    ROOM_INTEGRATIONS_CHANGED,
    ROOM_REJOINED,
    REMOTE_PARTICIPANT_QUALITY_REPORT_CHANGED,
    LOCAL_PARTICIPANT_QUALITY_REPORT_CHANGED,
    ROOM_SESSION_ID_CHANGED,
    ROOM_LOCK_CHANGED,
    CONNECTION_JOIN_STAGE_CHANGED,
} from "../events";
import { doAppStart, roomRejoined, Store, RootState } from "../../../redux";
import { createStore, mockServices } from "../../../redux/tests/store.setup";

describe("RoomConnectionClient", () => {
    let client: RoomConnectionClient;
    let mockStore: Store;
    let initialState: RootState;
    let storeSubscriber: () => void;

    beforeEach(() => {
        mockStore = createStore();
        jest.spyOn(mockStore, "subscribe");
        jest.spyOn(mockStore, "dispatch");
        jest.spyOn(mockStore, "getState");
        initialState = mockStore.getState();
        client = new RoomConnectionClient(mockStore);
        // the function the client uses to listen for store changes
        storeSubscriber = (mockStore.subscribe as jest.Mock).mock.calls[0][0];
    });

    describe("subscribeToChatMessages", () => {
        it("triggers the chat messages listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToChatMessages(callback);

            // not called for no changes
            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            let chatState = { chatMessages: [{ text: "Some message" }] };
            (mockStore.getState as jest.Mock).mockReturnValue({ ...initialState, chat: chatState });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(chatState.chatMessages);

            unsubscribe();

            chatState = { chatMessages: [{ text: "another message" }] };
            (mockStore.getState as jest.Mock).mockReturnValue({ ...initialState, chat: chatState });
            // not called after unsubscribe
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToCloudRecording", () => {
        it("triggers the cloud recording listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToCloudRecording(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                cloudRecording: { status: "recording" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith({ status: "recording" });

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                cloudRecording: { status: "stopped" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToLiveTranscription", () => {
        it("triggers the live transcription listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToLiveTranscription(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                liveTranscription: { status: "requested" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith({ status: "requested" });

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                liveTranscription: { status: "transcribing" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToBreakoutConfig", () => {
        it("triggers the breakout config listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToBreakoutConfig(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockImplementation(() => ({
                ...initialState,
                breakout: { startedAt: new Date() },
            }));
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(expect.objectContaining({ isActive: true }));

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({ ...initialState, breakout: { isActive: false } });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToConnectionStatus", () => {
        it("triggers the connection status listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToConnectionStatus(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                roomConnection: { status: "connected" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith("connected");

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                roomConnection: { connectionStatus: "disconnected" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToConnectionError", () => {
        it("triggers the connection error listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToConnectionError(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            const roomConnection = { error: new Error() };
            (mockStore.getState as jest.Mock).mockReturnValue({ ...initialState, roomConnection });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(roomConnection.error);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                roomConnection: { connectionError: "other" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToRoomSessionId", () => {
        it("triggers the room session id listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToRoomSessionId(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                roomConnection: { ...initialState.roomConnection, session: { id: "session-1", createdAt: "" } },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith("session-1");
            expect(client.getState().roomSessionId).toEqual("session-1");

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                roomConnection: { ...initialState.roomConnection, session: null },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it("emits room-session-id:changed", () => {
            const callback = jest.fn();
            client.on(ROOM_SESSION_ID_CHANGED, callback);

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                roomConnection: { ...initialState.roomConnection, session: { id: "session-1", createdAt: "" } },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith("session-1");
        });
    });

    describe("subscribeToRoomLock", () => {
        it("is null until the lock state is known", () => {
            expect(client.getState().isLocked).toEqual(null);
        });

        it("triggers the room lock listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToRoomLock(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                room: { ...initialState.room, isLocked: true, lockStateSource: "fetch" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(true);
            expect(client.getState().isLocked).toEqual(true);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                room: { ...initialState.room, isLocked: false, lockStateSource: "signal" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it("emits room-lock:changed", () => {
            const callback = jest.fn();
            client.on(ROOM_LOCK_CHANGED, callback);

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                room: { ...initialState.room, isLocked: false, lockStateSource: "fetch" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(false);
        });
    });

    describe("initialize", () => {
        it("requests the room url, so the room is fetched before joining", () => {
            mockServices.fetchRoomFromRoomUrl.mockResolvedValue({ isClaimed: true, isBanned: false, isLocked: false });

            client.initialize({ roomUrl: "https://example.whereby.com/test" });

            expect(mockStore.getState().room.requestedRoomUrl).toEqual("https://example.whereby.com/test");
            expect(mockServices.fetchRoomFromRoomUrl).toHaveBeenCalledWith("https://example.whereby.com/test");
        });

        it.each`
            participant    | options
            ${"assistant"} | ${{ assistantKey: "assistant-key" }}
            ${"Node.js"}   | ${{ isNodeSdk: true }}
        `("doesn't fetch the room for an $participant participant", ({ options }) => {
            client.initialize({ roomUrl: "https://example.whereby.com/test", ...options });

            expect(mockStore.getState().room.requestedRoomUrl).toEqual(null);
            expect(mockServices.fetchRoomFromRoomUrl).not.toHaveBeenCalled();
        });
    });

    describe("subscribeToJoinStage", () => {
        it("triggers the join stage listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToJoinStage(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();
            expect(client.getState().joinStage).toEqual(null);

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                app: { ...initialState.app, isActive: true },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith("credentials");
            expect(client.getState().joinStage).toEqual("credentials");

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue(initialState);
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it("emits connection:join-stage-changed", () => {
            const callback = jest.fn();
            client.on(CONNECTION_JOIN_STAGE_CHANGED, callback);

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                app: { ...initialState.app, isActive: true },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith("credentials");
        });
    });

    describe("room:rejoined", () => {
        it("is emitted when the room is rejoined", () => {
            const callback = jest.fn();
            client.on(ROOM_REJOINED, callback);

            mockStore.dispatch(roomRejoined({ selfId: "second-id", previousSelfId: "first-id" }));

            expect(callback).toHaveBeenCalledWith({
                selfId: "second-id",
                previousSelfId: "first-id",
                selfIdChanged: true,
            });
        });
    });

    describe("subscribeToAudioOnlyMode", () => {
        it("triggers the audio-only mode listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToAudioOnlyMode(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                rtcConnection: { ...initialState.rtcConnection, isAudioOnlyModeEnabled: true },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(true);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                rtcConnection: { ...initialState.rtcConnection, isAudioOnlyModeEnabled: false },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it("emits the audio-only mode changed event", () => {
            const listener = jest.fn();
            client.on(AUDIO_ONLY_MODE_CHANGED, listener);

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                rtcConnection: { ...initialState.rtcConnection, isAudioOnlyModeEnabled: true },
            });
            storeSubscriber();

            expect(listener).toHaveBeenCalledWith(true);
        });
    });

    describe("subscribeToRemoteParticipantQualityReport", () => {
        const remoteQualityScores = {
            "client-1": { total: "warning", video: "warning", audio: "ok" },
        } as const;
        const report = { "client-1": { quality: "warning" } };

        const withRemoteQualityScores = (scores?: typeof remoteQualityScores): RootState => ({
            ...initialState,
            connectionMonitor: { ...initialState.connectionMonitor, remoteQualityScores: scores },
        });

        it("triggers the call quality report listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToRemoteParticipantQualityReport(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue(withRemoteQualityScores(remoteQualityScores));
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(report);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue(withRemoteQualityScores(undefined));
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it("emits the call quality report changed event", () => {
            const listener = jest.fn();
            client.on(REMOTE_PARTICIPANT_QUALITY_REPORT_CHANGED, listener);

            (mockStore.getState as jest.Mock).mockReturnValue(withRemoteQualityScores(remoteQualityScores));
            storeSubscriber();

            expect(listener).toHaveBeenCalledWith(report);
        });

        it("reports an empty report while there are no scores", () => {
            expect(client.getState().remoteParticipantQualityReport).toEqual({});
        });
    });

    describe("subscribeToLocalParticipantQualityReport", () => {
        const localQualityScore = { total: "warning", video: "warning", audio: "ok", cpu: "critical" } as const;
        const report = { quality: "warning", cpu: "critical" };

        const withLocalQualityScore = (score?: typeof localQualityScore): RootState => ({
            ...initialState,
            connectionMonitor: { ...initialState.connectionMonitor, localQualityScore: score },
        });

        it("triggers the local participant quality report listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToLocalParticipantQualityReport(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue(withLocalQualityScore(localQualityScore));
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(report);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue(withLocalQualityScore(undefined));
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it("emits the local participant quality report changed event", () => {
            const listener = jest.fn();
            client.on(LOCAL_PARTICIPANT_QUALITY_REPORT_CHANGED, listener);

            (mockStore.getState as jest.Mock).mockReturnValue(withLocalQualityScore(localQualityScore));
            storeSubscriber();

            expect(listener).toHaveBeenCalledWith(report);
        });

        it("reports an empty report while there is no score", () => {
            expect(client.getState().localParticipantQualityReport).toEqual({});
        });
    });

    describe("subscribeToLiveStream", () => {
        it("triggers the live stream listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToLiveStream(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            const startedAt = new Date();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                streaming: { isStreaming: true, startedAt },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith({ status: "streaming", startedAt: startedAt });

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                streaming: { liveStream: undefined },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToLocalScreenshareStatus", () => {
        it("triggers the local screenshare status listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToLocalScreenshareStatus(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localScreenshare: { ...initialState.localScreenshare, status: "starting" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith("starting");

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localScreenshare: { ...initialState.localScreenshare, status: "active" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith("active");

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localScreenshare: { ...initialState.localScreenshare, status: "inactive" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(undefined);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localScreenshare: { ...initialState.localScreenshare, status: "active" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(3);
        });
    });

    describe("subscribeToLocalScreenshare", () => {
        it("triggers the local screenshare listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToLocalScreenshare(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localScreenshare: { status: "starting" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith({ status: "requested" });

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localScreenshare: { status: "active" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToLocalParticipant", () => {
        it("triggers the local participant listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToLocalParticipant(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localParticipant: { id: "1", displayName: "Me" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith({ id: "1", displayName: "Me", isScreenSharing: false });

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localParticipant: { id: "1", displayName: "Updated" },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToRemoteParticipants", () => {
        it("triggers the remote participants listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToRemoteParticipants(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                remoteParticipants: { remoteParticipants: [{ id: "1" }] },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith([{ id: "1", breakoutGroupAssigned: "" }]);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                remoteParticipants: { remoteParticipants: [{ id: "2" }] },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToScreenshares", () => {
        it("triggers the screenshares listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToScreenshares(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                remoteParticipants: {
                    remoteParticipants: [{ presentationStream: { id: "id", getTracks: () => [] }, id: "pid" }],
                },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith([expect.objectContaining({ id: "id", participantId: "pid" })]);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                remoteParticipants: { remoteParticipants: [] },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToWaitingParticipants", () => {
        it("triggers the waiting participants listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToWaitingParticipants(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                waitingParticipants: { waitingParticipants: [{ id: "1" }] },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith([{ id: "1" }]);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                waitingParticipants: { waitingParticipants: [] },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToSpotlightedParticipants", () => {
        it("triggers the spotlighted participants listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToSpotlightedParticipants(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                spotlights: { sorted: [{ clientId: "1", streamId: "0" }] },
                remoteParticipants: { remoteParticipants: [{ id: "1" }] },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith([expect.objectContaining({ id: "1", clientId: "1" })]);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({ ...initialState, spotlights: { sorted: [] } });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToCameraState", () => {
        it("triggers the camera state listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToCameraState(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({ ...initialState, localMedia: { cameraEnabled: true } });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(true);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localMedia: { cameraEnabled: false },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToMicrophoneState", () => {
        it("triggers the microphone state listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToMicrophoneState(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localMedia: { microphoneEnabled: true },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(true);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                localMedia: { microphoneEnabled: false },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("joinRoom", () => {
        it("carries the options from initialize into the app config", () => {
            (mockStore.dispatch as jest.Mock).mockImplementation(() => jest.fn());

            client.initialize({
                roomUrl: "https://example.whereby.com/test",
                displayName: "Test",
                localMediaOptions: { audio: true, video: true },
                initialMuteStates: { camera: true, microphone: true },
            });

            client.joinRoom();

            expect(mockStore.dispatch).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: doAppStart.type,
                    payload: expect.objectContaining({
                        roomUrl: "https://example.whereby.com/test",
                        displayName: "Test",
                        localMediaOptions: { audio: true, video: true },
                        initialMuteStates: { camera: true, microphone: true },
                    }),
                }),
            );
        });

        describe("when the join is given up before the room is joined", () => {
            beforeEach(() => {
                mockServices.credentialsService.getCredentials.mockReturnValue(new Promise(() => {}));
                client.initialize({ roomUrl: "https://example.whereby.com/test" });
            });

            it("rejects with join_cancelled when the room is left", async () => {
                const join = client.joinRoom();

                client.leaveRoom();

                await expect(join).rejects.toEqual("join_cancelled");
            });

            it("rejects the earlier join with join_cancelled when joining again", async () => {
                const firstJoin = client.joinRoom();

                client.joinRoom();

                await expect(firstJoin).rejects.toEqual("join_cancelled");
            });

            it("doesn't report the cancellation as an unhandled rejection", async () => {
                const onUnhandledRejection = jest.fn();
                process.on("unhandledRejection", onUnhandledRejection);
                jest.useRealTimers();

                client.joinRoom();
                client.leaveRoom();
                await new Promise((resolve) => setTimeout(resolve, 10));

                process.off("unhandledRejection", onUnhandledRejection);
                expect(onUnhandledRejection).not.toHaveBeenCalled();
            });
        });

        it("rejects when the organization can't be fetched", async () => {
            console.error = jest.fn();
            mockServices.credentialsService.getCredentials.mockResolvedValue({ credentials: { uuid: "deviceId" } });
            mockServices.fetchOrganizationFromRoomUrl.mockRejectedValueOnce(new Error("Network error"));

            client.initialize({ roomUrl: "https://example.whereby.com/test" });

            await expect(client.joinRoom()).rejects.toEqual("organization_fetch_failed");
            expect(mockStore.getState().roomConnection).toEqual(
                expect.objectContaining({
                    status: "disconnected",
                    error: "organization_fetch_failed",
                }),
            );
        });
    });

    describe("subscribeToKnockResponse", () => {
        it("triggers the knock response listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToKnockResponse(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            const knockResponse = { clientId: "1", resolution: "rejected", metaData: { message: "Not now" } };
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                roomConnection: { ...initialState.roomConnection, knockResponse },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(knockResponse);

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue(initialState);
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("subscribeToRoomIntegrations", () => {
        it("triggers the room integrations listener", () => {
            const callback = jest.fn();
            const unsubscribe = client.subscribeToRoomIntegrations(callback);

            storeSubscriber();
            expect(callback).not.toHaveBeenCalled();

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                roomIntegrations: { ...initialState.roomIntegrations, isFetching: true },
            });
            storeSubscriber();
            expect(callback).toHaveBeenCalledWith(expect.objectContaining({ isFetching: true }));

            unsubscribe();
            (mockStore.getState as jest.Mock).mockReturnValue(initialState);
            storeSubscriber();
            expect(callback).toHaveBeenCalledTimes(1);
        });
    });

    describe("events", () => {
        it.each([
            {
                event: CHAT_MESSAGES_CHANGED,
                change: { chat: { chatMessages: [{ text: "Some message" }] } },
                args: [[{ text: "Some message" }]],
            },
            {
                event: FILE_UPLOADS_CHANGED,
                change: { fileShare: { uploads: [{ id: "1" }] } },
                args: [[{ id: "1" }]],
            },
            {
                event: CONNECTION_KNOCK_RESPONSE_CHANGED,
                change: { roomConnection: { knockResponse: { clientId: "1", resolution: "accepted" } } },
                args: [{ clientId: "1", resolution: "accepted" }],
            },
            {
                event: ROOM_INTEGRATIONS_CHANGED,
                change: { roomIntegrations: { hasFetched: true } },
                args: [expect.objectContaining({ hasFetched: true })],
            },
        ])("emits $event when it changes", ({ event, change, args }) => {
            const emit = jest.spyOn(client, "emit");

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                ...Object.fromEntries(
                    Object.entries(change).map(([slice, value]) => [
                        slice,
                        { ...initialState[slice as keyof RootState], ...value },
                    ]),
                ),
            });
            storeSubscriber();

            expect(emit).toHaveBeenCalledWith(event, ...args);
        });
    });

    describe("getState", () => {
        it("returns the same state until a value in it changes", () => {
            const state = client.getState();

            (mockStore.getState as jest.Mock).mockReturnValue({ ...initialState });
            expect(client.getState()).toBe(state);

            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                chat: { chatMessages: [{ text: "Some message" }] },
            });
            const changedState = client.getState();
            expect(changedState).not.toBe(state);
            expect(changedState.chatMessages).toEqual([{ text: "Some message" }]);
            expect(changedState.connectionStatus).toBe(state.connectionStatus);
        });
    });

    describe("destroy", () => {
        it("removes every subscriber", () => {
            const callback = jest.fn();
            client.subscribeToLiveCaptions(callback);
            client.subscribeToLiveTranscription(callback);

            client.destroy();
            (mockStore.getState as jest.Mock).mockReturnValue({
                ...initialState,
                liveCaptions: { ...initialState.liveCaptions, status: "captioning" },
                liveTranscription: { ...initialState.liveTranscription, status: "transcribing" },
            });
            storeSubscriber();

            expect(callback).not.toHaveBeenCalled();
        });

        it("notifies subscribers of the changes from leaving the room", () => {
            const callback = jest.fn();
            client.subscribeToConnectionStatus(callback);
            (mockStore.dispatch as jest.Mock).mockImplementationOnce(() => {
                (mockStore.getState as jest.Mock).mockReturnValue({
                    ...initialState,
                    roomConnection: { ...initialState.roomConnection, status: "leaving" },
                });
                storeSubscriber();
            });

            client.destroy();

            expect(callback).toHaveBeenCalledWith("leaving");
        });
    });
});
