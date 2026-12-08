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
import { initialState as appInitialState } from "../../slices/app";
import { PAGE_LOAD_ID, StoredRoomSession } from "../../../utils/roomSessionStorage";
import { RoomJoinedSuccess, SignalClient } from "@whereby.com/media";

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
});

describe("userRole", () => {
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
    });

    describe("reload", () => {
        const ROOM_NAME = "/room";
        const STORAGE_KEY = "whereby-sdk-room-sessions";
        const DEVICE_ID = "device-id";

        const storeRoomSession = (roomSession: StoredRoomSession) =>
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ [ROOM_NAME]: roomSession }));
        const storedRoomSession = (): StoredRoomSession => JSON.parse(sessionStorage.getItem(STORAGE_KEY)!)[ROOM_NAME];
        // an earlier page load, in the room 10 s ago
        const storeEarlierPageLoad = (changes: Partial<StoredRoomSession> = {}) =>
            storeRoomSession({
                pageLoadId: PAGE_LOAD_ID - 1,
                lastSeen: Date.now() - 10000,
                roomSessionId: "session-id",
                ...changes,
            });

        const roomJoinedPayload = (clients: SignalClient[] = []): RoomJoinedSuccess => ({
            selfId: "selfId",
            clientClaim: "client-claim",
            eventClaim: "",
            room: {
                mode: "group",
                clients: [randomSignalClient({ id: "selfId", deviceId: DEVICE_ID }), ...clients],
                knockers: [],
                spotlights: [],
                session: { id: "session-id", createdAt: "2026-12-08T00:00:00Z" },
                isClaimed: true,
                isLocked: false,
                iceServers: { iceServers: [] },
                mediaserverConfigTtlSeconds: 0,
                name: "",
                organizationId: "",
                turnServers: [],
            },
        });

        const createJoinedStore = (clients: SignalClient[] = []) => {
            const store = createStore({
                initialState: {
                    app: { ...appInitialState, roomName: ROOM_NAME },
                    deviceCredentials: {
                        isFetching: false,
                        data: { credentials: { uuid: DEVICE_ID } } as RootState["deviceCredentials"]["data"],
                    },
                },
            });
            store.dispatch(signalEvents.roomJoined(roomJoinedPayload(clients)));
            return store;
        };

        const mockNavigation = (entries: Pick<PerformanceNavigationTiming, "type">[]) =>
            Object.defineProperty(performance, "getEntriesByType", { configurable: true, value: () => entries });

        let sendEvent: jest.SpyInstance;
        beforeEach(() => {
            sessionStorage.clear();
            sendEvent = jest.spyOn(rtcStats, "sendEvent").mockImplementation(() => undefined);
        });
        // jsdom has no getEntriesByType
        afterEach(() => Reflect.deleteProperty(performance, "getEntriesByType"));

        it.each([
            ["the browser reloaded the page", [{ type: "reload" as const }], true],
            [
                "the page was opened another way, like a tab opened with window.open",
                [{ type: "navigate" as const }],
                false,
            ],
        ])("sends pageReloaded when %s", (_, entries, pageReloaded) => {
            mockNavigation(entries);
            storeEarlierPageLoad();

            createJoinedStore();

            expect(sendEvent).toHaveBeenCalledWith("reload", expect.objectContaining({ pageReloaded }));
        });

        it("sends reload when an earlier page load was in the room recently", () => {
            storeEarlierPageLoad();

            createJoinedStore([randomSignalClient({ deviceId: DEVICE_ID })]);

            expect(sendEvent).toHaveBeenCalledWith(
                "reload",
                expect.objectContaining({ inMeeting: true, duplicateDeviceId: true }),
            );
        });

        it("sends reload as not in the meeting when the session changed", () => {
            storeEarlierPageLoad({ roomSessionId: "old-id" });

            createJoinedStore([randomSignalClient()]);

            expect(sendEvent).toHaveBeenCalledWith(
                "reload",
                expect.objectContaining({ inMeeting: false, duplicateDeviceId: false }),
            );
        });

        it("doesn't send reload when the earlier page load left long ago", () => {
            storeEarlierPageLoad({ lastSeen: Date.now() - 61000 });

            createJoinedStore();

            expect(sendEvent).not.toHaveBeenCalledWith("reload", expect.anything());
        });

        it("doesn't send reload when rejoining from the same page load", () => {
            storeEarlierPageLoad({ pageLoadId: PAGE_LOAD_ID });

            createJoinedStore();

            expect(sendEvent).not.toHaveBeenCalledWith("reload", expect.anything());
        });

        it("keeps the stored room session up to date while in the room", async () => {
            createJoinedStore();
            const joinedAt = storedRoomSession().lastSeen;

            expect(storedRoomSession()).toEqual({
                pageLoadId: PAGE_LOAD_ID,
                lastSeen: joinedAt,
                roomSessionId: "session-id",
            });

            await jest.advanceTimersByTimeAsync(30000);

            expect(storedRoomSession().lastSeen).toBe(joinedAt + 30000);
        });

        it("keeps one update loop when room_joined comes again", async () => {
            const store = createJoinedStore();
            store.dispatch(signalEvents.roomJoined(roomJoinedPayload()));
            await jest.advanceTimersByTimeAsync(0);
            const setItem = jest.spyOn(Storage.prototype, "setItem");

            await jest.advanceTimersByTimeAsync(30000);

            expect(setItem).toHaveBeenCalledTimes(1);
        });

        const reloadStorageEvents = () =>
            sendEvent.mock.calls.filter(([name]) => name === "reloadStorageUnavailable").map(([, value]) => value);

        it("sends reloadStorageUnavailable when sessionStorage is blocked", () => {
            jest.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
                throw new DOMException("denied", "SecurityError");
            });

            createJoinedStore();

            expect(reloadStorageEvents()).toEqual([{ reason: "blocked", _time: expect.any(Number) }]);
        });

        it("sends reloadStorageUnavailable once when sessionStorage is full", async () => {
            jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new DOMException("full", "QuotaExceededError");
            });

            createJoinedStore();
            await jest.advanceTimersByTimeAsync(30000);

            expect(reloadStorageEvents()).toEqual([{ reason: "full", _time: expect.any(Number) }]);
        });

        it("doesn't send reloadStorageUnavailable without sessionStorage", () => {
            jest.spyOn(window, "sessionStorage", "get").mockReturnValue(undefined as unknown as Storage);

            createJoinedStore();

            expect(reloadStorageEvents()).toEqual([]);
        });

        it("stores the room session when it changes", async () => {
            const store = createJoinedStore();

            store.dispatch(signalEvents.roomSessionEnded({ roomSessionId: "session-id" }));
            await jest.advanceTimersByTimeAsync(0);

            expect(storedRoomSession().roomSessionId).toBeNull();
        });
    });
});
