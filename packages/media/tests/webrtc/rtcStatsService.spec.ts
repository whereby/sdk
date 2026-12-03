jest.mock("@whereby.com/rtcstats", () => ({
    __esModule: true,
    default: jest.fn(() => ({ resetDelta: jest.fn() })),
}));
jest.mock("@whereby.com/webrtcapihealthcheck", () => ({
    getWebRtcApiHealth: jest.fn(() => ({})),
}));
jest.mock("webrtc-adapter", () => ({ __esModule: true, default: {} }));

const mockWebSocketConstructor = jest.fn();
let sockets: MockWebSocket[] = [];

class MockWebSocket {
    static OPEN = 1;
    static CLOSED = 3;
    readyState = 0;
    url: string;
    onopen?: () => void;
    onclose?: (e: Partial<CloseEvent>) => void;
    constructor(url: string, protocol: string) {
        mockWebSocketConstructor(url, protocol);
        this.url = url;
        sockets.push(this);
    }
    opened() {
        this.readyState = MockWebSocket.OPEN;
        this.onopen?.();
    }
    sent() {
        return this.send.mock.calls.map(([data]: [string]) => JSON.parse(data));
    }
    send = jest.fn();
    close = jest.fn();
    closedByServer(code: number, reason = "") {
        this.readyState = MockWebSocket.CLOSED;
        this.onclose?.({ code, reason });
    }
}

describe("rtcStatsService", () => {
    const originalWebSocket = global.WebSocket;
    let rtcStats: typeof import("../../src/webrtc/rtcStatsService").default;

    beforeEach(() => {
        global.WebSocket = MockWebSocket as any;
        mockWebSocketConstructor.mockReset();
        sockets = [];
        jest.isolateModules(() => {
            rtcStats = require("../../src/webrtc/rtcStatsService").default;
        });
    });

    afterEach(() => {
        rtcStats.server.close();
        global.WebSocket = originalWebSocket;
    });

    it("connects with the page's path by default", () => {
        rtcStats.server.connect();

        expect(mockWebSocketConstructor).toHaveBeenCalledWith(
            `wss://rtcstats.srv.whereby.com${window.location.pathname}`,
            "1.0",
        );
    });

    it("connects with the room's path and origin when the room's URL is set", () => {
        rtcStats.setRoomUrl("https://acme.whereby.com:8443/team-standup");

        rtcStats.server.connect();

        expect(mockWebSocketConstructor).toHaveBeenCalledWith(
            "wss://rtcstats.srv.whereby.com/?roomUrl=https%3A%2F%2Facme.whereby.com%3A8443%2Fteam-standup",
            "1.0",
        );
    });

    describe("when the connection closes", () => {
        beforeEach(() => {
            jest.useFakeTimers();
            jest.spyOn(console, "info").mockImplementation(() => {});
        });

        afterEach(() => {
            jest.useRealTimers();
            jest.restoreAllMocks();
        });

        const traceEvents = (count: number) => {
            for (let i = 0; i < count; i++) {
                rtcStats.server.trace("getstats", "PC_0", {});
            }
        };

        it("has one pending reconnect, however many events are traced while closed", () => {
            rtcStats.server.connect();
            sockets[0].closedByServer(1006);

            // the server closes every new socket at once
            mockWebSocketConstructor.mockImplementation(() => {
                setTimeout(() => sockets[sockets.length - 1].closedByServer(1006), 10);
            });
            for (let i = 0; i < 10; i++) {
                traceEvents(1);
                jest.advanceTimersByTime(100);
            }
            jest.advanceTimersByTime(1000);

            expect(sockets).toHaveLength(2);
        });

        it("doesn't reconnect after close", () => {
            rtcStats.server.connect();
            sockets[0].closedByServer(1006);
            traceEvents(1);

            rtcStats.server.close();
            jest.advanceTimersByTime(60000);

            expect(sockets).toHaveLength(1);
        });

        it("stops reconnecting and warns when the server rejects it", () => {
            const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
            rtcStats.server.connect();

            sockets[0].closedByServer(1008, "Invalid roomUrl");
            traceEvents(10);
            jest.advanceTimersByTime(60000);

            expect(warn).toHaveBeenCalledWith("[RTCSTATS] Rejected by the server: Invalid roomUrl");
            expect(sockets).toHaveLength(1);
        });

        it("connects again when asked after the server rejected it", () => {
            jest.spyOn(console, "warn").mockImplementation(() => {});
            rtcStats.server.connect();
            sockets[0].closedByServer(1008, "Invalid roomUrl");

            rtcStats.server.connect();

            expect(sockets).toHaveLength(2);
        });
    });
    describe("endSession", () => {
        beforeEach(() => {
            jest.spyOn(console, "info").mockImplementation(() => {});
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        const customEvent = (type: string, value: unknown) =>
            rtcStats.server.trace("customEvent", null, { type, value });
        const customEventTypes = (socket: MockWebSocket) =>
            socket
                .sent()
                .filter(([kind]: [string]) => kind === "customEvent")
                .map(([, , { type }]: [string, null, { type: string }]) => type);

        it("sends the leftover events on a connection to the ended room, and none to the next room", () => {
            rtcStats.setRoomUrl("https://acme.whereby.com/room-a");
            rtcStats.server.connect();
            sockets[0].opened();
            customEvent("organizationId", { organizationId: "1" });
            sockets[0].closedByServer(1006);
            customEvent("signalConnectionStatus", { status: "disconnected" });
            const firstClientInfo = sockets[0].sent()[0][2];

            rtcStats.server.endSession();
            rtcStats.setRoomUrl("https://acme.whereby.com/room-b");
            rtcStats.server.connect();

            const [, drain, next] = sockets;
            expect(drain.url).toContain(encodeURIComponent("https://acme.whereby.com/room-a"));
            expect(next.url).toContain(encodeURIComponent("https://acme.whereby.com/room-b"));

            drain.opened();
            expect(drain.sent()[0][2]).toEqual({ id: firstClientInfo.id, connectionNumber: 2 });
            expect(customEventTypes(drain)).toEqual(["organizationId", "signalConnectionStatus"]);
            expect(drain.close).toHaveBeenCalled();

            next.opened();
            expect(next.sent()[0][2]).toEqual({ id: expect.any(String), connectionNumber: 1 });
            expect(next.sent()[0][2].id).not.toBe(firstClientInfo.id);
            expect(customEventTypes(next)).toEqual([]);
        });

        it("ends the session when the room's URL changes to another room", () => {
            rtcStats.setRoomUrl("https://acme.whereby.com/room-a");
            customEvent("signalConnectionStatus", { status: "connecting" });

            rtcStats.setRoomUrl("https://acme.whereby.com/room-b");
            rtcStats.server.connect();

            const [drain, next] = sockets;
            expect(drain.url).toContain(encodeURIComponent("https://acme.whereby.com/room-a"));
            drain.opened();
            expect(customEventTypes(drain)).toEqual(["signalConnectionStatus"]);
            expect(next.url).toContain(encodeURIComponent("https://acme.whereby.com/room-b"));
            next.opened();
            expect(customEventTypes(next)).toEqual([]);
        });

        it("doesn't end the session when the room's URL is cleared or set again", () => {
            rtcStats.setRoomUrl("https://acme.whereby.com/room-a");
            customEvent("signalConnectionStatus", { status: "connecting" });

            rtcStats.setRoomUrl("https://acme.whereby.com/room-a");
            rtcStats.setRoomUrl(null);
            rtcStats.setRoomUrl("https://acme.whereby.com/room-a");
            rtcStats.server.connect();

            expect(sockets).toHaveLength(1);
            sockets[0].opened();
            expect(customEventTypes(sockets[0])).toEqual(["signalConnectionStatus"]);
        });

        describe("when the ended room's connection doesn't open", () => {
            beforeEach(() => {
                jest.useFakeTimers();
                rtcStats.setRoomUrl("https://acme.whereby.com/room-a");
                customEvent("signalConnectionStatus", { status: "disconnected" });
                rtcStats.server.endSession();
            });

            afterEach(() => {
                jest.useRealTimers();
            });

            it("keeps trying, closing an attempt that hasn't opened after 10 seconds", () => {
                sockets[0].closedByServer(1006);
                jest.advanceTimersByTime(1000);
                jest.advanceTimersByTime(10000);
                expect(sockets[1].close).toHaveBeenCalled();
                sockets[1].closedByServer(1006);
                jest.advanceTimersByTime(2000);

                sockets[2].opened();

                expect(customEventTypes(sockets[2])).toEqual(["signalConnectionStatus"]);
            });

            it("drops the leftover events after a minute", () => {
                for (let second = 0; second < 70; second++) {
                    const latest = sockets[sockets.length - 1];
                    if (latest.readyState !== MockWebSocket.CLOSED) latest.closedByServer(1006);
                    jest.advanceTimersByTime(1000);
                }

                // attempts at 0, 1, 3, 7, 15, 23, 31, 39, 47 and 55 seconds
                expect(sockets).toHaveLength(10);
            });
        });

        it("opens no extra connection when nothing is left over", () => {
            rtcStats.server.connect();
            sockets[0].opened();
            customEvent("organizationId", { organizationId: "1" });

            rtcStats.server.endSession();

            expect(sockets).toHaveLength(1);
        });
    });
});
