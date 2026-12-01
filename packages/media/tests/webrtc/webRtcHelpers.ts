import { ServerSocket } from "../../src/utils/ServerSocket";
import type { createVegaConnectionManager } from "../../src/webrtc/VegaConnectionManager";
import type VegaConnection from "../../src/webrtc/VegaConnection";
import { SsrcStats, StatsClient, TrackStats, ViewStats } from "../../src/webrtc/stats/types";
import { IssueCheckData } from "../../src/webrtc/stats/IssueMonitor/issueDetectors";
jest.mock("../../src/utils/ServerSocket");

export function createServerSocketStub() {
    const listeners: any = {};

    const socket = new ServerSocket("");

    socket.on = jest.fn((eventName, handler) => {
        if (!listeners[eventName]) {
            listeners[eventName] = [];
        }

        listeners[eventName].push(handler);

        return () => {
            listeners[eventName] = listeners[eventName].filter((existingHandler: any) => {
                return existingHandler !== handler;
            });
        };
    });

    socket.once = jest.fn((eventName, handler) => {
        const cleanUp = socket.on(eventName, function () {
            cleanUp();
            handler.apply(null, arguments);
        });
    });

    socket.isConnected = jest.fn(() => true);

    socket.joinRoomFinished = true;

    socket.emit = jest.fn();

    return {
        socket,

        emitFromServer(eventName: string, data: any) {
            listeners[eventName].forEach((func: any) => {
                func(data);
            });
        },

        getAllListeners() {
            return listeners;
        },

        getListeners(eventName: string) {
            return listeners[eventName] || [];
        },
    };
}

export function createRTCPeerConnectionStub(
    {
        receivers = [],
        senders = [],
        stats = new Map(),
    }: { receivers?: RTCRtpReceiver[]; senders?: RTCRtpSender[]; stats?: Map<string, unknown> } = {
        receivers: [] as RTCRtpReceiver[],
        senders: [] as RTCRtpSender[],
        stats: new Map(),
    },
) {
    return jest.fn(() => {
        return {
            addIceCandidate: jest.fn(() => Promise.resolve()),
            createOffer: jest.fn(() => Promise.resolve({ type: "offer", sdp: "blob" })),
            createAnswer: jest.fn(() => Promise.resolve({ type: "answer", sdp: "blob" })),
            addStream: jest.fn(),
            addTrack: jest.fn(),
            removeStream: jest.fn(),
            setRemoteDescription: jest.fn(() => Promise.resolve()),
            setLocalDescription: jest.fn(() => Promise.resolve()),
            signalingState: "stable",
            addEventListener: jest.fn(),
            close: jest.fn(),
            getReceivers: jest.fn(() => receivers),
            getSenders: jest.fn(() => senders),
            getStats: jest.fn(() => stats),
        } as unknown as RTCPeerConnection;
    });
}

export function createRTCTrancieverStub<T extends RTCRtpReceiver | RTCRtpSender>(
    { stats, track } = { stats: new Map(), track: createMockedMediaStreamTrack({ kind: "video" }) },
): () => T {
    return jest.fn(() => {
        return {
            getStats: jest.fn(() => stats),
            track,
        } as unknown as T;
    });
}

export function getValidCandidatePackage() {
    return {
        candidate: "candidate:2720095036 1 udp 2122194687 10.6.1.165 65058 typ host generation 0",
    };
}

export function getValidRelayCandidatePackage() {
    return {
        sdpMid: "video",
        sdpMLineIndex: 0,
        candidate: "candidate:7 1 UDP 14745599 10.1.2.3 56163 typ relay raddr 192.168.1.2 rport 56163",
    };
}

export function createEmitterStub() {
    const waiters: { eventName: string; resolve: () => void }[] = [];
    const emit = jest.fn((eventName: string) => {
        waiters
            .filter((waiter) => waiter.eventName === eventName)
            .forEach((waiter) => {
                waiters.splice(waiters.indexOf(waiter), 1);
                waiter.resolve();
            });
    });

    return {
        emit,
        // resolves on the next emit of eventName
        waitFor: (eventName: string) => new Promise<void>((resolve) => waiters.push({ eventName, resolve })),
    };
}

export function randomString(prefix = "") {
    return prefix + Math.floor(Math.random() * 1000000000000).toString(36);
}

export function createIceServersConfig({ iceServerUrls }: { iceServerUrls?: any } = {}) {
    const urls = iceServerUrls || [`turn:server-${randomString()}:443?transport=udp`];
    return urls.map((url: any) => ({
        url,
        urls: [url],
        username: randomString("user-"),
        credential: randomString("cred-"),
    }));
}

export function createMockedMediaStreamTrack({ id = randomString("track"), kind }: { id?: string; kind: string }) {
    const raiseNotImplementedException = () => {
        throw new Error("Not Implemented function in mock");
    };
    const result = {
        enabled: true,
        id,
        kind,
        label: undefined,
        muted: false,
        onended: null,
        onmute: null,
        onunmute: null,
        readyState: "live",
        applyConstraints: () => {
            raiseNotImplementedException();
        },
        clone: () => {
            return {
                ...result,
            };
        },
        getConstraints: () => ({ deviceId: { exact: id } }), // not really correct
        getSettings: () => ({ deviceId: id }),
        stop: jest.fn(function (this: { enabled: boolean; readyState: string }) {
            this.enabled = false;
            this.readyState = "ended";
        }),
    };
    return Object.assign(new EventTarget(), result) as unknown as MediaStreamTrack;
}

export function createMockedMediaStream(existingTracks?: any) {
    let tracks = existingTracks || [
        createMockedMediaStreamTrack({
            kind: "audio",
        }),
        createMockedMediaStreamTrack({
            kind: "video",
        }),
    ];

    const result = {
        active: true,
        ended: false,
        id: randomString(),
        addTrack: jest.fn((track) => tracks.push(track)),
        removeTrack: jest.fn((track) => {
            tracks = tracks.filter((t: any) => t !== track);
        }),
        getAudioTracks: () => tracks.filter((t: any) => t.kind === "audio"),
        getVideoTracks: () => tracks.filter((t: any) => t.kind === "video"),
        getTracks: () => tracks,
        close: () => {
            result.active = false;
            result.ended = true;
        },
        clone: () => {
            return {
                ...result,
            };
        },
        getTrackById: (trackId: string) => {
            const foundTracks = tracks.filter((track: any) => track.id === trackId);
            if (foundTracks.length < 1) {
                return null;
            }
            return foundTracks[0];
        },
    };
    return Object.assign(new EventTarget(), result) as unknown as MediaStream;
}

export function createMockedInputDevice(
    kind: MediaDeviceKind,
    options = {
        deviceId: `deviceId-${randomString()}`,
        label: `label-${randomString()}`,
    },
) {
    return {
        kind,
        ...options,
    } as MediaDeviceInfo;
}

type ProduceOptions = { track: MediaStreamTrack; appData?: any };

export class MockTransport {
    on = jest.fn().mockReturnValue({ on: jest.fn() });
    observer = {
        once: jest.fn(),
    };
    producers: Record<string, MockProducer[]> = { audio: [], video: [] };
    createProducer = ({ track }: ProduceOptions) => {
        const producer = new MockProducer({ kind: track.kind, track });
        this.producers[track.kind].push(producer);
        return producer;
    };
    produce = jest.fn((options: ProduceOptions): any => this.createProducer(options));
    close = jest.fn();

    // track ids, since Jest can't print the mocked tracks in a failure message
    findProducedTrackIds = (kind: string) =>
        this.produce.mock.calls
            .map(([{ track }]) => track)
            .filter((track) => track.kind === kind)
            .map((track) => track.id);

    holdNextProduce = () => {
        let finish: () => void = () => {};
        this.produce.mockImplementationOnce(
            (options) =>
                new Promise((resolve) => {
                    finish = () => resolve(this.createProducer(options));
                }),
        );
        return () => finish();
    };
}

export class MockProducer {
    kind: string;
    track: any;

    constructor({ kind, track }: { kind: string; track?: MediaStreamTrack }) {
        this.kind = kind;
        this.track = track;
    }

    id = "id";
    appData: Record<string, unknown> = {};
    closed = false;
    close = jest.fn(() => {
        this.closed = true;
    });
    resume = jest.fn(() => {
        this.paused = false;
    });
    pause = jest.fn(() => {
        this.paused = true;
    });
    observer = {
        once: jest.fn(),
    };
    paused = false;
    replaceTrack = jest.fn(({ track }: { track: any }) => {
        this.track = track;
    });
}

type VegaConnectionManagerConfig = Parameters<typeof createVegaConnectionManager>[0];

// stands in for createVegaConnectionManager, the test decides when the SFU connects
export function createSfuStub() {
    let config: VegaConnectionManagerConfig | undefined;

    const connection = {
        request: jest.fn(async (method: string): Promise<any> => {
            if (method === "getCapabilities") return { routerRtpCapabilities: {} };
            if (method === "createTransport") return {};
            throw new Error(`No answer for ${method}`);
        }),
        message: jest.fn(),
        on: jest.fn(),
        removeAllListeners: jest.fn(),
        close: jest.fn(),
    };

    const createConnectionManager = jest.fn((managerConfig: VegaConnectionManagerConfig) => {
        config = managerConfig;
        return {
            connect: jest.fn(),
            updateHostList: jest.fn(),
            networkIsUp: jest.fn(),
            networkIsPossiblyDown: jest.fn(),
        };
    });

    return {
        createConnectionManager,
        connection,
        connect: () => {
            if (!config) throw new Error("The rtc manager hasn't created its connection manager");
            const info = { host: "sfu.example.com", dc: "dc" } as Parameters<
                NonNullable<VegaConnectionManagerConfig["onConnected"]>
            >[1];
            config.onConnected?.(connection as unknown as VegaConnection, info);
        },
        disconnect: () => {
            if (!config) throw new Error("The rtc manager hasn't created its connection manager");
            config.onDisconnected?.();
        },
    };
}

export function mockStatsClient(args?: Partial<StatsClient>): StatsClient {
    return {
        isLocalClient: true,
        isAudioOnlyModeEnabled: false,
        audio: { enabled: true },
        video: { enabled: true },
        clientId: "local",
        id: "local",
        isPresentation: false,
        ...args,
    };
}

export function mockCheckData(args?: Partial<IssueCheckData>): IssueCheckData {
    return {
        client: mockStatsClient(),
        clients: [mockStatsClient(), mockStatsClient()],
        kind: "audio",
        track: undefined,
        trackStats: {} as TrackStats,
        stats: {} as ViewStats,
        hasLiveTrack: true,
        ssrc0: {} as SsrcStats,
        ssrcs: {} as SsrcStats[],
        issues: {},
        metrics: {},
        ...args,
    };
}
