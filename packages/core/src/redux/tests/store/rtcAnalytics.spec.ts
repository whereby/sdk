import { createStore, mockRtcManager } from "../store.setup";
import { rtcStats } from "@whereby.com/media";
import { doRtcAnalyticsCustomEventsInitialize, rtcAnalyticsState } from "../../slices/rtcAnalytics";
import { diff } from "deep-object-diff";
import { randomOrganization, randomSignalClient } from "../../../__mocks__/appMocks";
import { setDisplayName } from "../../slices/localParticipant";
import { signalEvents } from "../../slices/signalConnection/actions";
import { socketDisconnected, socketReconnecting } from "../../slices/signalConnection";
import { rtcManagerInitialized } from "../../slices/rtcConnection";
import { RootState } from "../../store";
import { stopScreenshare } from "../../slices/localScreenshare";
import { transcribingRequestStarted } from "../../slices/liveTranscription";
import { recordingRequestStarted } from "../../slices/cloudRecording";
import MockMediaStream from "../../../__mocks__/MediaStream";
import { doSetDevice, doSwitchLocalStream, initialLocalMediaState } from "../../slices/localMedia";
import { audioDenoiserApplied, audioDenoiserCleared } from "../../slices/audioDenoiser";
import { cameraEffectsCleared, cameraEffectsPaused, cameraEffectsUpdated } from "../../slices/cameraEffects";

describe("actions", () => {
    it("doRtcAnalyticsCustomEventsInitialize", async () => {
        const store = createStore({ withRtcManager: true });

        const before = store.getState().rtcAnalytics;

        store.dispatch(doRtcAnalyticsCustomEventsInitialize());

        const after = store.getState().rtcAnalytics;

        const updatedState = diff(before, after) as rtcAnalyticsState;

        expect(Object.keys(updatedState?.reportedValues)).toEqual(
            expect.arrayContaining([
                "audioEnabled",
                "videoEnabled",
                "audioDenoiser",
                "cameraEffects",
                "displayName",
                "clientId",
                "externalId",
                "signalConnectionStatus",
                "rtcConnectionStatus",
                "userRole",
                "roomMode",
            ]),
        );
    });
    it("redacts the displayName when hideInsightsDisplayName is true", () => {
        const organization = randomOrganization({ preferences: { hideInsightsDisplayNames: true } });
        const store = createStore({
            withRtcManager: true,
            initialState: {
                organization: { data: organization, isFetching: false, error: null },
            },
        });

        store.dispatch(doRtcAnalyticsCustomEventsInitialize());

        expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
            "displayName",
            expect.objectContaining({ displayName: "[[redacted]]" }),
        );
    });
    it("sends the local media's tracks", () => {
        const stream = new MockMediaStream();
        stream.addTrack({ id: "camera-track", kind: "video", label: "Camera" } as MediaStreamTrack);
        const store = createStore({
            withRtcManager: true,
            initialState: {
                localMedia: { ...initialLocalMediaState, stream },
            },
        });

        store.dispatch(doRtcAnalyticsCustomEventsInitialize());

        expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
            "localStream",
            expect.objectContaining({ tracks: [{ id: "camera-track", kind: "video", label: "Camera" }] }),
        );
    });
    it("sends the role name as role", () => {
        const store = createStore({
            withRtcManager: true,
            initialState: {
                authorization: { roomKey: null, assistantKey: null, roleName: "host" },
            },
        });

        store.dispatch(doRtcAnalyticsCustomEventsInitialize());

        expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
            "userRole",
            expect.objectContaining({ role: "host" }),
        );
    });
});

describe("middleware", () => {
    describe("displayName", () => {
        it("tracks display name changes", () => {
            const organization = randomOrganization({ preferences: { hideInsightsDisplayNames: false } });
            const store = createStore({
                withRtcManager: true,
                initialState: {
                    organization: { data: organization, isFetching: false, error: null },
                },
            });

            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            store.dispatch(setDisplayName({ displayName: "Trogdor" }));

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "displayName",
                expect.objectContaining({ displayName: "Trogdor" }),
            );
        });
        it("redacts the displayName when applicable", () => {
            const organization = randomOrganization({ preferences: { hideInsightsDisplayNames: true } });
            const store = createStore({
                withRtcManager: true,
                initialState: {
                    organization: { data: organization, isFetching: false, error: null },
                },
            });

            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            store.dispatch(setDisplayName({ displayName: "Trogdor" }));

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "displayName",
                expect.objectContaining({ displayName: "[[redacted]]" }),
            );
        });
    });
    describe("actions", () => {
        it("sends roomSessionId on newClient, which recording and transcribing also list", () => {
            const store = createStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(
                signalEvents.newClient({
                    client: randomSignalClient(),
                    room: { session: { id: "new-session-id", createdAt: "2026-11-11T00:00:00Z" } },
                }),
            );

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "roomSessionId",
                expect.objectContaining({ roomSessionId: "new-session-id" }),
            );
        });

        it("sends sfuServer on roomJoined, even without an RtcManager, but not again for the same server", () => {
            const sendEvent = jest.spyOn(rtcStats, "sendEvent").mockImplementation(() => undefined);
            const store = createStore();

            const roomJoinedEvent = () =>
                signalEvents.roomJoined({
                    selfId: "selfId",
                    clientClaim: "client-claim",
                    eventClaim: "",
                    room: {
                        mode: "group",
                        sfuServer: { url: "sfu.example.com:443" },
                        clients: [],
                        knockers: [],
                        spotlights: [],
                        session: null,
                        isClaimed: true,
                        isLocked: false,
                        iceServers: { iceServers: [] },
                        mediaserverConfigTtlSeconds: 0,
                        name: "",
                        organizationId: "",
                        turnServers: [],
                    },
                });
            store.dispatch(roomJoinedEvent());

            expect(sendEvent).toHaveBeenCalledWith(
                "sfuServer",
                expect.objectContaining({ sfuServer: { url: "sfu.example.com:443" } }),
            );

            sendEvent.mockClear();
            store.dispatch(roomJoinedEvent());

            expect(sendEvent).not.toHaveBeenCalled();
            sendEvent.mockRestore();
        });
    });
    describe("connection statuses", () => {
        it("sends signalConnectionStatus on every change after initialization", () => {
            const store = createStore({ withRtcManager: true, withSignalConnection: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(socketReconnecting());
            store.dispatch(socketDisconnected());

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "signalConnectionStatus",
                expect.objectContaining({ status: "reconnecting" }),
            );
            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "signalConnectionStatus",
                expect.objectContaining({ status: "disconnected" }),
            );
        });

        it("sends rtcConnectionStatus when it changes", () => {
            const store = createStore({ withRtcManager: true, withSignalConnection: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(socketReconnecting());

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "rtcConnectionStatus",
                expect.objectContaining({ status: "reconnecting" }),
            );
        });
    });

    describe("before the RtcManager is initialized", () => {
        it("sends changes, and initialization sends the rest but not them again", () => {
            const store = createStore({
                withRtcManager: true,
                withSignalConnection: true,
                initialState: {
                    rtcConnection: { rtcManagerInitialized: false } as RootState["rtcConnection"],
                },
            });

            store.dispatch(socketReconnecting());

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "signalConnectionStatus",
                expect.objectContaining({ status: "reconnecting" }),
            );
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(rtcManagerInitialized());

            const sentEvents = mockRtcManager.sendStatsCustomEvent.mock.calls.map(([type]) => type);
            expect(sentEvents).toContain("audioEnabled");
            expect(sentEvents).not.toContain("signalConnectionStatus");
        });
    });

    describe("localStream", () => {
        it("sends the new tracks when the device is switched", () => {
            const cameraTrack = { id: "camera-track", kind: "video", label: "Camera" } as MediaStreamTrack;
            const stream = new MockMediaStream();
            stream.addTrack(cameraTrack);
            const store = createStore({
                withRtcManager: true,
                initialState: { localMedia: { ...initialLocalMediaState, stream } },
            });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            stream.removeTrack(cameraTrack);
            stream.addTrack({ id: "other-camera-track", kind: "video", label: "Other camera" } as MediaStreamTrack);
            store.dispatch(
                doSetDevice.fulfilled({ replacedTracks: [], changedTracks: [] }, "request-id", {
                    audio: false,
                    video: true,
                }),
            );

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "localStream",
                expect.objectContaining({
                    tracks: [{ id: "other-camera-track", kind: "video", label: "Other camera" }],
                }),
            );
        });
    });

    describe("localStreamSwitched", () => {
        const switched = { replacedTracks: [], beforeEffectTracks: undefined, changedTracks: [] };
        let sendEvent: jest.SpyInstance;
        beforeEach(() => {
            sendEvent = jest.spyOn(rtcStats, "sendEvent").mockImplementation(() => undefined);
        });

        it.each([
            [{ videoId: "camera-id", cause: "cam-resume" as const }, "cam-resume"],
            [{ videoId: "camera-id" }, "user-switch"],
        ])("sends ok and the cause when the local stream is switched with %o", (arg, cause) => {
            const store = createStore();

            store.dispatch(doSwitchLocalStream.fulfilled(switched, "request-id", arg));

            expect(sendEvent).toHaveBeenCalledWith("localStreamSwitched", {
                ok: true,
                cause,
                _time: expect.any(Number),
            });
        });

        it("sends ok false when switching fails", () => {
            const store = createStore();

            store.dispatch(
                doSwitchLocalStream.rejected(new Error("NotReadableError"), "request-id", {
                    audioId: "mic-id",
                    cause: "mic-resume",
                }),
            );

            expect(sendEvent).toHaveBeenCalledWith("localStreamSwitched", {
                ok: false,
                cause: "mic-resume",
                _time: expect.any(Number),
            });
        });

        it("doesn't send localStreamSwitched when there's no stream to switch", () => {
            const store = createStore();

            store.dispatch(doSwitchLocalStream.fulfilled(undefined, "request-id", { videoId: "camera-id" }));

            expect(sendEvent).not.toHaveBeenCalledWith("localStreamSwitched", expect.anything());
        });
    });

    describe("localScreenshareStream", () => {
        const screenshareStream = () => {
            const stream = new MockMediaStream();
            stream.addTrack({ id: "screen-track", kind: "video", label: "Screen" } as MediaStreamTrack);
            return stream;
        };
        const screenshareEvents = () =>
            mockRtcManager.sendStatsCustomEvent.mock.calls.filter(([type]) => type === "localScreenshareStream");

        it("sends only the tracks on initialization while screensharing", () => {
            const store = createStore({
                withRtcManager: true,
                initialState: {
                    localScreenshare: { status: "active", stream: screenshareStream() },
                },
            });

            store.dispatch(doRtcAnalyticsCustomEventsInitialize());

            expect(screenshareEvents()).toEqual([
                [
                    "localScreenshareStream",
                    expect.objectContaining({ tracks: [{ id: "screen-track", kind: "video", label: "Screen" }] }),
                ],
            ]);
        });

        it("sends nothing on initialization without a screenshare", () => {
            const store = createStore({ withRtcManager: true });

            store.dispatch(doRtcAnalyticsCustomEventsInitialize());

            expect(screenshareEvents()).toEqual([]);
        });

        it("sends an empty value when the screenshare stops", () => {
            const stream = screenshareStream();
            const store = createStore({
                withRtcManager: true,
                initialState: {
                    localScreenshare: { status: "active", stream },
                },
            });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(stopScreenshare({ stream }));

            expect(screenshareEvents()).toEqual([["localScreenshareStream", { _time: expect.any(Number) }]]);
            expect(store.getState().rtcAnalytics.reportedValues.localScreenshareStream).toBeUndefined();
        });
    });

    describe("values with actions", () => {
        it("doesn't send an object value again when it hasn't changed", () => {
            const store = createStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(signalEvents.newClient({ client: randomSignalClient() }));

            expect(mockRtcManager.sendStatsCustomEvent).not.toHaveBeenCalledWith("recording", expect.anything());
            expect(mockRtcManager.sendStatsCustomEvent).not.toHaveBeenCalledWith("transcribing", expect.anything());
        });

        it("sends transcribing when live transcription starts and stops", () => {
            const store = createStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            store.dispatch(transcribingRequestStarted());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(signalEvents.liveTranscriptionStarted({ transcriptionId: "transcription-id" }));

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "transcribing",
                expect.objectContaining({ local: false, cloud: true }),
            );
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(
                signalEvents.liveTranscriptionStopped({
                    transcriptionId: "transcription-id",
                    endedAt: "2026-11-11T00:00:00Z",
                }),
            );

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "transcribing",
                expect.objectContaining({ local: false, cloud: false }),
            );
        });

        it("sends recording when the cloud recording starts and stops", () => {
            const store = createStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            store.dispatch(recordingRequestStarted());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(signalEvents.newClient({ client: randomSignalClient({ role: { roleName: "recorder" } }) }));

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "recording",
                expect.objectContaining({ local: false, cloud: true }),
            );
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(signalEvents.cloudRecordingStopped());

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "recording",
                expect.objectContaining({ local: false, cloud: false }),
            );
        });

        it("sends audioDenoiser when the denoiser is applied and cleared", () => {
            const store = createStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(
                audioDenoiserApplied({
                    stop: jest.fn(),
                    outputStream: new MockMediaStream(),
                    audioContext: {} as AudioContext,
                    denoiserNode: {} as AudioWorkletNode,
                }),
            );

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "audioDenoiser",
                expect.objectContaining({ enabled: true }),
            );
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(audioDenoiserCleared());

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "audioDenoiser",
                expect.objectContaining({ enabled: false }),
            );
        });

        it("sends cameraEffects when an effect is applied, paused, resumed and cleared", () => {
            const store = createStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(cameraEffectsUpdated({ effectId: "blur", raw: { stop: jest.fn() } }));

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "cameraEffects",
                expect.objectContaining({ enabled: true, selectedCameraEffectId: "blur" }),
            );
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(cameraEffectsPaused());

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "cameraEffects",
                expect.objectContaining({ enabled: false, selectedCameraEffectId: "blur" }),
            );
            mockRtcManager.sendStatsCustomEvent.mockClear();

            // resuming applies the same effect again
            store.dispatch(cameraEffectsUpdated({ effectId: "blur", raw: { stop: jest.fn() } }));

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "cameraEffects",
                expect.objectContaining({ enabled: true, selectedCameraEffectId: "blur" }),
            );
            mockRtcManager.sendStatsCustomEvent.mockClear();

            store.dispatch(cameraEffectsCleared());

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith(
                "cameraEffects",
                expect.objectContaining({ enabled: false, selectedCameraEffectId: null }),
            );
        });
    });
});
