import { createStore, mockRtcManager } from "../store.setup";
import { rtcStats } from "@whereby.com/media";
import {
    doRtcAnalyticsCustomEventsInitialize,
    rtcAnalyticsCustomEvents,
    rtcAnalyticsState,
} from "../../slices/rtcAnalytics";
import { diff } from "deep-object-diff";
import { randomOrganization, randomSignalClient } from "../../../__mocks__/appMocks";
import { initialState as appInitialState } from "../../slices/app";
import { setDisplayName } from "../../slices/localParticipant";
import { signalEvents } from "../../slices/signalConnection/actions";
import { socketDisconnected, socketReconnecting } from "../../slices/signalConnection";
import { rtcManagerInitialized } from "../../slices/rtcConnection";
import { RootState } from "../../store";
import { stopScreenshare } from "../../slices/localScreenshare";
import { transcribingRequestStarted } from "../../slices/liveTranscription";
import { recordingRequestStarted } from "../../slices/cloudRecording";
import MockMediaStream from "../../../__mocks__/MediaStream";

// rtcstats is only sent to while the app is active
const createActiveStore = ({ initialState, ...options }: Parameters<typeof createStore>[0] = {}) =>
    createStore({
        ...options,
        initialState: { ...initialState, app: { ...appInitialState, ...initialState?.app, isActive: true } },
    });

let sendEvent: jest.SpyInstance;

beforeEach(() => {
    sendEvent = jest.spyOn(rtcStats, "sendEvent").mockImplementation(() => {});
});

afterEach(() => {
    sendEvent.mockRestore();
});

describe("actions", () => {
    it("doRtcAnalyticsCustomEventsInitialize", async () => {
        const store = createActiveStore({ withRtcManager: true });

        const before = store.getState().rtcAnalytics;

        store.dispatch(doRtcAnalyticsCustomEventsInitialize());

        const after = store.getState().rtcAnalytics;

        const updatedState = diff(before, after) as rtcAnalyticsState;

        expect(Object.keys(updatedState?.reportedValues)).toEqual(
            expect.arrayContaining([
                "audioEnabled",
                "videoEnabled",
                "displayName",
                "clientId",
                "externalId",
                "signalConnectionStatus",
                "rtcConnectionStatus",
                "userRole",
                "roomMode",
            ]),
        );
        expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith("insightsStats", expect.any(Object));
    });
    it("redacts the displayName when hideInsightsDisplayName is true", () => {
        const organization = randomOrganization({ preferences: { hideInsightsDisplayNames: true } });
        const store = createActiveStore({
            withRtcManager: true,
            initialState: {
                organization: { data: organization, isFetching: false, error: null },
            },
        });

        store.dispatch(doRtcAnalyticsCustomEventsInitialize());

        expect(sendEvent).toHaveBeenCalledWith("displayName", expect.objectContaining({ displayName: "[[redacted]]" }));
    });
});

describe("userRole", () => {
    it("sends the role name as role", () => {
        const store = createActiveStore({
            withRtcManager: true,
            initialState: {
                authorization: { roomKey: null, assistantKey: null, roleName: "host" },
            },
        });

        store.dispatch(doRtcAnalyticsCustomEventsInitialize());

        expect(sendEvent).toHaveBeenCalledWith("userRole", expect.objectContaining({ role: "host" }));
    });
});

describe("middleware", () => {
    describe("displayName", () => {
        it("tracks display name changes", () => {
            const organization = randomOrganization({ preferences: { hideInsightsDisplayNames: false } });
            const store = createActiveStore({
                withRtcManager: true,
                initialState: {
                    organization: { data: organization, isFetching: false, error: null },
                },
            });

            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            store.dispatch(setDisplayName({ displayName: "Trogdor" }));

            expect(sendEvent).toHaveBeenCalledWith("displayName", expect.objectContaining({ displayName: "Trogdor" }));
        });
        it("redacts the displayName when applicable", () => {
            const organization = randomOrganization({ preferences: { hideInsightsDisplayNames: true } });
            const store = createActiveStore({
                withRtcManager: true,
                initialState: {
                    organization: { data: organization, isFetching: false, error: null },
                },
            });

            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            store.dispatch(setDisplayName({ displayName: "Trogdor" }));

            expect(sendEvent).toHaveBeenCalledWith(
                "displayName",
                expect.objectContaining({ displayName: "[[redacted]]" }),
            );
        });
    });
    describe("actions", () => {
        it("sends roomSessionId on newClient, which recording and transcribing also list", () => {
            const store = createActiveStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            sendEvent.mockClear();

            store.dispatch(
                signalEvents.newClient({
                    client: randomSignalClient(),
                    room: { session: { id: "new-session-id", createdAt: "2026-11-11T00:00:00Z" } },
                }),
            );

            expect(sendEvent).toHaveBeenCalledWith(
                "roomSessionId",
                expect.objectContaining({ roomSessionId: "new-session-id" }),
            );
        });

        it("sends sfuServer on roomJoined, even without an RtcManager, but not again for the same server", () => {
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
        });
    });
    describe("connection statuses", () => {
        it("sends signalConnectionStatus on every change after initialization", () => {
            const store = createActiveStore({ withRtcManager: true, withSignalConnection: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            sendEvent.mockClear();

            store.dispatch(socketReconnecting());
            store.dispatch(socketDisconnected());

            expect(sendEvent).toHaveBeenCalledWith(
                "signalConnectionStatus",
                expect.objectContaining({ status: "reconnecting" }),
            );
            expect(sendEvent).toHaveBeenCalledWith(
                "signalConnectionStatus",
                expect.objectContaining({ status: "disconnected" }),
            );
        });

        it("sends rtcConnectionStatus when it changes", () => {
            const store = createActiveStore({ withRtcManager: true, withSignalConnection: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            sendEvent.mockClear();

            store.dispatch(socketReconnecting());

            expect(sendEvent).toHaveBeenCalledWith("rtcConnectionStatus", {
                status: "reconnecting",
                _time: expect.any(Number),
            });
        });
    });

    describe("without an RtcManager", () => {
        it("gives an empty rtcConnectionStatus while the rtc status is inactive", () => {
            const store = createStore();

            expect(rtcAnalyticsCustomEvents.rtcConnectionStatus.getValue(store.getState())).toBe("");
        });

        it("sends changes to rtcstats, after setting the room without its query", () => {
            const setRoomUrl = jest.spyOn(rtcStats, "setRoomUrl").mockImplementation(() => {});
            const store = createActiveStore({
                withSignalConnection: true,
                initialState: {
                    app: { ...appInitialState, roomUrl: "https://acme.whereby.com/room-b?roomKey=secret" },
                },
            });

            store.dispatch(socketReconnecting());

            expect(sendEvent).toHaveBeenCalledWith(
                "signalConnectionStatus",
                expect.objectContaining({ status: "reconnecting" }),
            );
            expect(setRoomUrl).toHaveBeenCalledWith("https://acme.whereby.com/room-b");
            expect(setRoomUrl.mock.invocationCallOrder[0]).toBeLessThan(sendEvent.mock.invocationCallOrder[0]);
            setRoomUrl.mockRestore();
        });
    });

    describe("after leave", () => {
        it("doesn't send, since rtcstats is closed", () => {
            const store = createStore({ withRtcManager: true, withSignalConnection: true });

            store.dispatch(socketReconnecting());

            expect(sendEvent).not.toHaveBeenCalled();
            expect(mockRtcManager.sendStatsCustomEvent).not.toHaveBeenCalled();
        });
    });

    describe("before the RtcManager is initialized", () => {
        it("sends changes, and initialization doesn't send them again", () => {
            const store = createActiveStore({
                withRtcManager: true,
                withSignalConnection: true,
                initialState: {
                    rtcConnection: { rtcManagerInitialized: false } as RootState["rtcConnection"],
                },
            });

            store.dispatch(socketReconnecting());

            expect(sendEvent).toHaveBeenCalledWith(
                "signalConnectionStatus",
                expect.objectContaining({ status: "reconnecting" }),
            );
            sendEvent.mockClear();

            store.dispatch(rtcManagerInitialized());

            expect(mockRtcManager.sendStatsCustomEvent).toHaveBeenCalledWith("insightsStats", expect.any(Object));
            expect(sendEvent.mock.calls.map(([type]) => type)).not.toContain("signalConnectionStatus");
        });
    });

    describe("localScreenshareStream", () => {
        const screenshareStream = () => {
            const stream = new MockMediaStream();
            stream.addTrack({ id: "screen-track", kind: "video", label: "Screen" } as MediaStreamTrack);
            return stream;
        };
        const screenshareEvents = () => sendEvent.mock.calls.filter(([type]) => type === "localScreenshareStream");

        it("sends only the tracks on initialization while screensharing", () => {
            const store = createActiveStore({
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
            const store = createActiveStore({ withRtcManager: true });

            store.dispatch(doRtcAnalyticsCustomEventsInitialize());

            expect(screenshareEvents()).toEqual([]);
        });

        it("sends an empty value when the screenshare stops", () => {
            const stream = screenshareStream();
            const store = createActiveStore({
                withRtcManager: true,
                initialState: {
                    localScreenshare: { status: "active", stream },
                },
            });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            sendEvent.mockClear();

            store.dispatch(stopScreenshare({ stream }));

            expect(screenshareEvents()).toEqual([["localScreenshareStream", { _time: expect.any(Number) }]]);
            expect(store.getState().rtcAnalytics.reportedValues.localScreenshareStream).toBeUndefined();
        });
    });

    describe("values with actions", () => {
        it("doesn't send an object value again when it hasn't changed", () => {
            const store = createActiveStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            sendEvent.mockClear();

            store.dispatch(signalEvents.newClient({ client: randomSignalClient() }));

            expect(sendEvent).not.toHaveBeenCalledWith("recording", expect.anything());
            expect(sendEvent).not.toHaveBeenCalledWith("transcribing", expect.anything());
        });

        it("sends transcribing when live transcription starts and stops", () => {
            const store = createActiveStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            store.dispatch(transcribingRequestStarted());
            sendEvent.mockClear();

            store.dispatch(signalEvents.liveTranscriptionStarted({ transcriptionId: "transcription-id" }));

            expect(sendEvent).toHaveBeenCalledWith(
                "transcribing",
                expect.objectContaining({ local: false, cloud: true }),
            );
            sendEvent.mockClear();

            store.dispatch(
                signalEvents.liveTranscriptionStopped({
                    transcriptionId: "transcription-id",
                    endedAt: "2026-11-11T00:00:00Z",
                }),
            );

            expect(sendEvent).toHaveBeenCalledWith(
                "transcribing",
                expect.objectContaining({ local: false, cloud: false }),
            );
        });

        it("sends recording when the cloud recording starts and stops", () => {
            const store = createActiveStore({ withRtcManager: true });
            store.dispatch(doRtcAnalyticsCustomEventsInitialize());
            store.dispatch(recordingRequestStarted());
            sendEvent.mockClear();

            store.dispatch(signalEvents.newClient({ client: randomSignalClient({ role: { roleName: "recorder" } }) }));

            expect(sendEvent).toHaveBeenCalledWith("recording", expect.objectContaining({ local: false, cloud: true }));
            sendEvent.mockClear();

            store.dispatch(signalEvents.cloudRecordingStopped());

            expect(sendEvent).toHaveBeenCalledWith(
                "recording",
                expect.objectContaining({ local: false, cloud: false }),
            );
        });
    });
});
