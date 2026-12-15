import { createStore } from "../store.setup";
import { rtcStats, ServerSocket } from "@whereby.com/media";
import { sendSignalEventsToRtcStats } from "../../slices/signalConnection/rtcStatsEvents";
import { randomOrganization } from "../../../__mocks__/appMocks";
import { RootState } from "../../store";

type Handler = (payload?: unknown) => void;

function createFakeSocket() {
    const handlers: Record<string, Handler> = {};
    const managerHandlers: Record<string, Handler> = {};
    const socket = {
        on: (eventName: string, handler: Handler) => {
            handlers[eventName] = handler;
        },
        getManager: () => ({
            on: (eventName: string, handler: Handler) => {
                managerHandlers[eventName] = handler;
            },
        }),
    } as unknown as ServerSocket;

    return { socket, handlers, managerHandlers };
}

function setUp(initialState?: Partial<RootState>) {
    const store = createStore({ initialState });
    const { socket, handlers, managerHandlers } = createFakeSocket();
    sendSignalEventsToRtcStats(socket, store.getState);

    return { handlers, managerHandlers };
}

const room = {
    clients: [{ id: "client-1", displayName: "Alice", role: { roleName: "host" }, streams: ["0"] }],
    knockers: [{ clientId: "knocker-1" }],
};

describe("sendSignalEventsToRtcStats", () => {
    let sendEvent: jest.SpyInstance;

    beforeEach(() => {
        sendEvent = jest.spyOn(rtcStats, "sendEvent").mockImplementation(() => undefined);
    });

    afterEach(() => {
        sendEvent.mockRestore();
    });

    it("sends only the client ids and names of room_joined", () => {
        const { handlers } = setUp();

        handlers.room_joined({ room, selfId: "client-1", breakoutGroup: null });

        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/room_joined", {
            room: { clients: [{ id: "client-1", displayName: "Alice" }] },
            _time: expect.any(Number),
        });
    });

    it("sends the clientId and resolution of knock_handled", () => {
        const { handlers } = setUp();

        handlers.knock_handled({ clientId: "knocker-1", resolution: "accepted", metadata: { roomKey: "key" } });

        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/knock_handled", {
            clientId: "knocker-1",
            resolution: "accepted",
            _time: expect.any(Number),
        });
    });

    it("sends whether the room was locked or unlocked with room_locked", () => {
        const { handlers } = setUp();

        handlers.room_locked({ isLocked: true });
        handlers.room_locked({ isLocked: false });

        expect(sendEvent).toHaveBeenNthCalledWith(1, "SIGNAL/room_locked", {
            isLocked: true,
            _time: expect.any(Number),
        });
        expect(sendEvent).toHaveBeenNthCalledWith(2, "SIGNAL/room_locked", {
            isLocked: false,
            _time: expect.any(Number),
        });
    });

    it("sends the clientId and reasonId of client_kicked", () => {
        const { handlers } = setUp();

        handlers.client_kicked({ clientId: "client-2", reasonId: "end-meeting" });

        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/client_kicked", {
            clientId: "client-2",
            reasonId: "end-meeting",
            _time: expect.any(Number),
        });
    });

    it("sends the disconnect reason and the connection error message", () => {
        const { handlers, managerHandlers } = setUp();

        handlers.disconnect("transport close");
        handlers.connect_error(new Error("websocket error"));
        managerHandlers.reconnect(1);

        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/disconnect", {
            reason: "transport close",
            _time: expect.any(Number),
        });
        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/connect_error", {
            error: "websocket error",
            _time: expect.any(Number),
        });
        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/reconnect", { _time: expect.any(Number) });
    });

    it("sends the client and stream ids of spotlight events", () => {
        const { handlers } = setUp();

        handlers.spotlight_added({ clientId: "client-2", streamId: "0", requestedByClientId: "client-1" });
        handlers.spotlight_order_swapped({
            source: { clientId: "client-2", streamId: "0" },
            target: { clientId: "client-3", streamId: "0" },
            requestedByClientId: "client-1",
        });

        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/spotlight_added", {
            clientId: "client-2",
            streamId: "0",
            requestedByClientId: "client-1",
            _time: expect.any(Number),
        });
        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/spotlight_order_swapped", {
            source: { clientId: "client-2", streamId: "0" },
            target: { clientId: "client-3", streamId: "0" },
            requestedByClientId: "client-1",
            _time: expect.any(Number),
        });
    });

    it("sends the room session id of room_session_ended and the breakout group, null for the main room", () => {
        const { handlers } = setUp();

        handlers.room_session_ended({ roomSessionId: "session-1" });
        handlers.breakout_group_joined({ clientId: "client-2", group: "a" });
        handlers.breakout_group_joined({ clientId: "client-2", group: "" });

        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/room_session_ended", {
            roomSessionId: "session-1",
            _time: expect.any(Number),
        });
        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/breakout_group_joined", {
            clientId: "client-2",
            group: "a",
            _time: expect.any(Number),
        });
        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/breakout_group_joined", {
            clientId: "client-2",
            group: null,
            _time: expect.any(Number),
        });
    });

    it("sends only the error code of error responses", () => {
        const { handlers } = setUp();

        handlers.room_joined({ error: "room_locked", isClaimed: true, isLocked: true, selfId: "client-1" });
        handlers.client_unable_to_join({ error: "room_full", displayName: "Alice" });

        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/room_joined", {
            error: "room_locked",
            _time: expect.any(Number),
        });
        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/client_unable_to_join", {
            error: "room_full",
            _time: expect.any(Number),
        });
    });

    it("redacts the display names when hideInsightsDisplayNames is true", () => {
        const organization = randomOrganization({ preferences: { hideInsightsDisplayNames: true } });
        const { handlers } = setUp({ organization: { data: organization, isFetching: false, error: null } });

        handlers.new_client({ client: { id: "client-2", displayName: "Bob", role: { roleName: "visitor" } } });

        expect(sendEvent).toHaveBeenCalledWith("SIGNAL/new_client", {
            client: { id: "client-2", displayName: "[[redacted]]" },
            _time: expect.any(Number),
        });
    });
});
