import VegaRtcManager from "../";
import { getInitialHighestPreferredLayer } from "../utils";
import {
    INITIAL_HIGHEST_PREFERRED_LAYER,
    LOWEST_SVC_LAYER_MAX_BITRATE,
    MIDDLE_SVC_LAYER_MAX_BITRATE,
} from "../../constants";
import * as StatsMonitor from "../../stats/StatsMonitor";
import * as peerConnectionTracker from "../../stats/StatsMonitor/peerConnectionTracker";
import rtcManagerEvents from "../../rtcManagerEvents";

import * as helpers from "../../../../tests/webrtc/webRtcHelpers";
import { MockTransport, MockProducer } from "../../../../tests/webrtc/webRtcHelpers";
import { GetConstraintsOptions, WebRTCProvider } from "../../types";

// mimics mediasoup's Producer.setMaxSpatialLayer() / setRtpEncodingParameters() applying to the rtpSender's encodings
const addMediasoupEncoderControls = (producer: any, parameters: { encodings: any[] }) =>
    Object.assign(producer, {
        maxSpatialLayer: undefined as number | undefined,
        setMaxSpatialLayer: jest.fn(async (spatialLayer: number) => {
            parameters.encodings.forEach((encoding, index) => (encoding.active = index <= spatialLayer));
            producer.maxSpatialLayer = spatialLayer;
        }),
        setRtpEncodingParameters: jest.fn(async (params: any) => {
            parameters.encodings = parameters.encodings.map((encoding) => ({ ...encoding, ...params }));
        }),
    });

jest.mock("../../../utils/getMediasoupDevice");
const { getMediasoupDeviceAsync } = jest.requireMock("../../../utils/getMediasoupDevice");

jest.mock("webrtc-adapter", () => {
    return {
        browserDetails: { browser: "chrome" },
    };
});

const originalNavigator = global.navigator;

describe("VegaRtcManager", () => {
    let navigator: any;
    let serverSocketStub: any;
    let serverSocket: any;
    let emitter: any;
    let webrtcProvider: WebRTCProvider;
    let mediaConstraints: GetConstraintsOptions;

    let rtcManager: VegaRtcManager;
    const layerChangeCounts = (prefix: string) =>
        Object.fromEntries(
            Object.entries(rtcManager.analytics)
                .filter(([key, count]) => key.startsWith(prefix) && /^\dTo\d$/.test(key.slice(prefix.length)) && count)
                .map(([key, count]) => [key.slice(prefix.length), count]),
        );
    let sfu: ReturnType<typeof helpers.createSfuStub>;

    let mockSendTransport: MockTransport;

    const setUpRoomWith = (tracks: MediaStreamTrack[]) => {
        rtcManager.setupSocketListeners();
        rtcManager.addCameraStream(helpers.createMockedMediaStream(tracks), { audioPaused: false, videoPaused: false });
    };

    const connectSfu = async () => {
        const joinFinished = emitter.waitFor(rtcManagerEvents.SFU_JOIN_FINISHED);
        sfu.connect();
        await joinFinished;
    };

    const joinRoomWith = (tracks: MediaStreamTrack[]) => {
        setUpRoomWith(tracks);
        return connectSfu();
    };

    beforeEach(() => {
        mediaConstraints = {
            devices: [],
            options: {
                disableAEC: false,
                disableAGC: false,
                hd: false,
                lax: false,
                lowDataMode: false,
                simulcast: false,
                widescreen: false,
            },
        };
        sfu = helpers.createSfuStub();
        serverSocketStub = helpers.createServerSocketStub();
        serverSocket = serverSocketStub.socket;
        webrtcProvider = {
            getMediaOptions: () => mediaConstraints,
        };
        mockSendTransport = new MockTransport();

        emitter = helpers.createEmitterStub();

        navigator = {
            mediaDevices: {
                getUserMedia: () => {
                    throw "must be stubbed";
                },
            },
        };

        Object.defineProperty(global, "navigator", {
            value: navigator,
        });

        getMediasoupDeviceAsync.mockImplementation(() => ({
            load: jest.fn(),
            rtpCapabilities: {},
            createSendTransport: () => mockSendTransport,
            createRecvTransport: () => new MockTransport(),
        }));

        rtcManager = new VegaRtcManager({
            selfId: helpers.randomString("client-"),
            room: {
                iceServers: {
                    iceServers: [],
                },
                sfuServer: { url: "sfu.example.com" },
                name: "name",
                organizationId: "id",
                isClaimed: true,
                clients: [],
                isLocked: false,
                knockers: [],
                mediaserverConfigTtlSeconds: 3600,
                mode: "group",
                spotlights: [],
                session: null,
                turnServers: [],
            },
            emitter,
            serverSocket,
            webrtcProvider,
            features: {},
            eventClaim: helpers.randomString("/claim-"),
            createConnectionManager: sfu.createConnectionManager,
        });
    });

    afterEach(() => {
        Object.defineProperty(global, "navigator", {
            value: originalNavigator,
        });
    });

    describe("constructor", () => {
        const selfId = helpers.randomString("client-");

        it("gets a mediasoup device", async () => {
            const device = jest.fn();
            getMediasoupDeviceAsync.mockImplementation(() => device);

            const rtcManager = new VegaRtcManager({
                selfId,
                eventClaim: "claim",
                room: {
                    name: helpers.randomString("/room-"),
                    turnServers: [],
                    clients: [],
                    isLocked: false,
                    isClaimed: false,
                    iceServers: {
                        iceServers: [],
                    },
                    knockers: [],
                    mediaserverConfigTtlSeconds: 0,
                    mode: "group",
                    organizationId: "",
                    spotlights: [],
                    session: null,
                },
                emitter,
                serverSocket,
                webrtcProvider,
                features: { isNodeSdk: true },
            });

            expect(getMediasoupDeviceAsync).toHaveBeenCalledWith({ isNodeSdk: true });
            expect(await rtcManager._mediasoupDeviceInitializedAsync).toEqual(device);
        });
    });

    describe("audio-only mode", () => {
        it("sends enableAudioOnly to the SFU when enabling", async () => {
            await joinRoomWith([]);

            rtcManager.setAudioOnly(true);

            expect(sfu.connection.message).toHaveBeenLastCalledWith("enableAudioOnly");
            expect(rtcManager._isAudioOnlyMode).toBe(true);
        });

        it("sends disableAudioOnly to the SFU when disabling", async () => {
            await joinRoomWith([]);

            rtcManager.setAudioOnly(true);
            rtcManager.setAudioOnly(false);

            expect(sfu.connection.message).toHaveBeenLastCalledWith("disableAudioOnly");
            expect(rtcManager._isAudioOnlyMode).toBe(false);
        });

        it("remembers the mode when there is no SFU connection", () => {
            rtcManager.setAudioOnly(true);

            expect(rtcManager._isAudioOnlyMode).toBe(true);
        });

        it("re-applies audio-only mode when it is enabled", async () => {
            rtcManager.setAudioOnly(true);

            await joinRoomWith([]);

            expect(sfu.connection.message).toHaveBeenCalledWith("enableAudioOnly");
        });

        it("does not send audio-only mode when it is disabled", async () => {
            await joinRoomWith([]);

            expect(sfu.connection.message).not.toHaveBeenCalledWith("enableAudioOnly");
            expect(sfu.connection.message).not.toHaveBeenCalledWith("disableAudioOnly");
        });
    });

    describe("sending", () => {
        describe("mic", () => {
            const joinRoom = (micTrack?: MediaStreamTrack) => joinRoomWith(micTrack ? [micTrack] : []);

            const createMicTrack = () => helpers.createMockedMediaStreamTrack({ kind: "audio" });

            it("sends a live mic when joining", async () => {
                const { findProducedTrackIds } = mockSendTransport;
                const micTrack = createMicTrack();

                await joinRoom(micTrack);

                expect(findProducedTrackIds("audio")).toEqual([micTrack.id]);
            });

            it("doesn't send an ended mic when joining", async () => {
                const { findProducedTrackIds } = mockSendTransport;
                const micTrack = createMicTrack();
                micTrack.stop();

                await joinRoom(micTrack);

                expect(findProducedTrackIds("audio")).toEqual([]);
            });

            it("sends a live mic handed over after an ended one", async () => {
                const { findProducedTrackIds } = mockSendTransport;
                const endedTrack = createMicTrack();
                endedTrack.stop();
                const liveTrack = createMicTrack();
                await joinRoom(endedTrack);

                await rtcManager.replaceTrack(null, liveTrack);

                expect(findProducedTrackIds("audio")).toEqual([liveTrack.id]);
            });

            it("replaces the track on the mic producer instead of creating another one", async () => {
                const { findProducedTrackIds, producers } = mockSendTransport;
                const firstTrack = createMicTrack();
                const secondTrack = createMicTrack();
                await joinRoom();
                await rtcManager.replaceTrack(null, firstTrack);

                await rtcManager.replaceTrack(firstTrack, secondTrack);

                expect(findProducedTrackIds("audio")).toEqual([firstTrack.id]);
                expect(producers.audio[0].track.id).toBe(secondTrack.id);
            });

            it("swaps in a mic handed over while the mic producer is being created", async () => {
                const { holdNextProduce, findProducedTrackIds, producers } = mockSendTransport;
                const firstTrack = createMicTrack();
                const secondTrack = createMicTrack();
                await joinRoom();
                const finishProduce = holdNextProduce();
                const sending = rtcManager.replaceTrack(null, firstTrack);

                await rtcManager.replaceTrack(firstTrack, secondTrack);
                finishProduce();
                await sending;

                expect(findProducedTrackIds("audio")).toEqual([firstTrack.id]);
                expect(producers.audio[0].track.id).toBe(secondTrack.id);
            });

            it("creates the mic producer paused when the mic was muted before", async () => {
                const { produce, producers } = mockSendTransport;
                const micTrack = createMicTrack();
                await joinRoom();
                rtcManager.stopOrResumeAudio({ enable: false });

                await rtcManager.replaceTrack(null, micTrack);

                expect(produce).toHaveBeenLastCalledWith(
                    expect.objectContaining({ appData: expect.objectContaining({ paused: true }) }),
                );
                expect(producers.audio[0].paused).toBe(true);
            });

            it("pauses the mic producer when the mic is muted while it is being created", async () => {
                const { holdNextProduce, producers } = mockSendTransport;
                const micTrack = createMicTrack();
                await joinRoom();
                const { message } = sfu.connection;
                const finishProduce = holdNextProduce();
                const sending = rtcManager.replaceTrack(null, micTrack);

                rtcManager.stopOrResumeAudio({ enable: false });
                finishProduce();
                await sending;

                expect(producers.audio[0].paused).toBe(true);
                expect(message).toHaveBeenCalledWith("pauseProducers", { producerIds: [producers.audio[0].id] });
            });

            it("resumes the mic producer when the mic is unmuted while it is being created", async () => {
                const { holdNextProduce, producers } = mockSendTransport;
                const micTrack = createMicTrack();
                await joinRoom();
                rtcManager.stopOrResumeAudio({ enable: false });
                const { message } = sfu.connection;
                const finishProduce = holdNextProduce();
                const sending = rtcManager.replaceTrack(null, micTrack);

                rtcManager.stopOrResumeAudio({ enable: true });
                finishProduce();
                await sending;

                expect(producers.audio[0].paused).toBe(false);
                expect(message).toHaveBeenCalledWith("resumeProducers", { producerIds: [producers.audio[0].id] });
            });

            it("pauses and resumes the mic producer when the mic is muted and unmuted", async () => {
                const { producers } = mockSendTransport;
                const micTrack = createMicTrack();
                await joinRoom();
                await rtcManager.replaceTrack(null, micTrack);
                const { message } = sfu.connection;
                message.mockClear();

                rtcManager.stopOrResumeAudio({ enable: false });
                rtcManager.stopOrResumeAudio({ enable: true });

                expect(message.mock.calls).toEqual([
                    ["pauseProducers", { producerIds: [producers.audio[0].id] }],
                    ["resumeProducers", { producerIds: [producers.audio[0].id] }],
                ]);
                expect(producers.audio[0].paused).toBe(false);
            });

            it("sends a new mic after creating the mic producer failed", async () => {
                const { produce, findProducedTrackIds, producers } = mockSendTransport;
                const firstTrack = createMicTrack();
                const secondTrack = createMicTrack();
                await joinRoom();
                produce.mockImplementationOnce(() => Promise.reject(new Error("InvalidStateError")));
                await rtcManager.replaceTrack(null, firstTrack);

                await rtcManager.replaceTrack(firstTrack, secondTrack);

                expect(findProducedTrackIds("audio")).toEqual([firstTrack.id, secondTrack.id]);
                expect(producers.audio).toHaveLength(1);
            });
        });

        describe("webcam", () => {
            const joinRoom = (webcamTrack?: MediaStreamTrack) => joinRoomWith(webcamTrack ? [webcamTrack] : []);

            const createWebcamTrack = () => helpers.createMockedMediaStreamTrack({ kind: "video" });

            it("sends a live webcam when joining", async () => {
                const { findProducedTrackIds } = mockSendTransport;
                const webcamTrack = createWebcamTrack();

                await joinRoom(webcamTrack);

                expect(findProducedTrackIds("video")).toEqual([webcamTrack.id]);
            });

            it("doesn't send an ended webcam when joining", async () => {
                const { findProducedTrackIds } = mockSendTransport;
                const webcamTrack = createWebcamTrack();
                webcamTrack.stop();

                await joinRoom(webcamTrack);

                expect(findProducedTrackIds("video")).toEqual([]);
            });

            it("sends a live webcam handed over after an ended one", async () => {
                const { findProducedTrackIds } = mockSendTransport;
                const endedTrack = createWebcamTrack();
                endedTrack.stop();
                const liveTrack = createWebcamTrack();
                await joinRoom(endedTrack);

                await rtcManager.replaceTrack(null, liveTrack);

                expect(findProducedTrackIds("video")).toEqual([liveTrack.id]);
            });

            it("replaces the track on the webcam producer instead of creating another one", async () => {
                const { findProducedTrackIds, producers } = mockSendTransport;
                const firstTrack = createWebcamTrack();
                const secondTrack = createWebcamTrack();
                await joinRoom();
                await rtcManager.replaceTrack(null, firstTrack);

                await rtcManager.replaceTrack(firstTrack, secondTrack);

                expect(findProducedTrackIds("video")).toEqual([firstTrack.id]);
                expect(producers.video[0].track.id).toBe(secondTrack.id);
            });

            it("swaps in a webcam handed over while the webcam producer is being created", async () => {
                const { holdNextProduce, findProducedTrackIds, producers } = mockSendTransport;
                const firstTrack = createWebcamTrack();
                const secondTrack = createWebcamTrack();
                await joinRoom();
                const finishProduce = holdNextProduce();
                const sending = rtcManager.replaceTrack(null, firstTrack);

                await rtcManager.replaceTrack(firstTrack, secondTrack);
                finishProduce();
                await sending;

                expect(findProducedTrackIds("video")).toEqual([firstTrack.id]);
                expect(producers.video[0].track.id).toBe(secondTrack.id);
            });

            it("creates the webcam producer paused when the webcam was stopped before", async () => {
                const { produce, producers } = mockSendTransport;
                const webcamTrack = createWebcamTrack();
                await joinRoom();
                rtcManager.stopOrResumeVideo({ enable: false });

                await rtcManager.replaceTrack(null, webcamTrack);

                expect(produce).toHaveBeenLastCalledWith(
                    expect.objectContaining({ appData: expect.objectContaining({ paused: true }) }),
                );
                expect(producers.video[0].paused).toBe(true);
            });

            it("pauses the webcam producer when the webcam is stopped while it is being created", async () => {
                const { holdNextProduce, producers } = mockSendTransport;
                const webcamTrack = createWebcamTrack();
                await joinRoom();
                const { message } = sfu.connection;
                const finishProduce = holdNextProduce();
                const sending = rtcManager.replaceTrack(null, webcamTrack);

                rtcManager.stopOrResumeVideo({ enable: false });
                finishProduce();
                await sending;

                expect(producers.video[0].paused).toBe(true);
                expect(message).toHaveBeenCalledWith("pauseProducers", { producerIds: [producers.video[0].id] });
            });

            it("resumes the webcam producer when the webcam is resumed while it is being created", async () => {
                const { holdNextProduce, producers } = mockSendTransport;
                const webcamTrack = createWebcamTrack();
                await joinRoom();
                rtcManager.stopOrResumeVideo({ enable: false });
                const { message } = sfu.connection;
                const finishProduce = holdNextProduce();
                const sending = rtcManager.replaceTrack(null, webcamTrack);

                rtcManager.stopOrResumeVideo({ enable: true });
                finishProduce();
                await sending;

                expect(producers.video[0].paused).toBe(false);
                expect(message).toHaveBeenCalledWith("resumeProducers", { producerIds: [producers.video[0].id] });
            });

            it("pauses and resumes the webcam producer when the webcam is stopped and resumed", async () => {
                const { producers } = mockSendTransport;
                const webcamTrack = createWebcamTrack();
                await joinRoom();
                await rtcManager.replaceTrack(null, webcamTrack);
                const { message } = sfu.connection;
                message.mockClear();

                rtcManager.stopOrResumeVideo({ enable: false });
                rtcManager.stopOrResumeVideo({ enable: true });

                expect(message.mock.calls).toEqual([
                    ["pauseProducers", { producerIds: [producers.video[0].id] }],
                    ["resumeProducers", { producerIds: [producers.video[0].id] }],
                ]);
                expect(producers.video[0].paused).toBe(false);
            });

            it("sends a new webcam after creating the webcam producer failed", async () => {
                const { produce, findProducedTrackIds, producers } = mockSendTransport;
                const firstTrack = createWebcamTrack();
                const secondTrack = createWebcamTrack();
                await joinRoom();
                produce.mockImplementationOnce(() => Promise.reject(new Error("InvalidStateError")));
                await rtcManager.replaceTrack(null, firstTrack);

                await rtcManager.replaceTrack(firstTrack, secondTrack);

                expect(findProducedTrackIds("video")).toEqual([firstTrack.id, secondTrack.id]);
                expect(producers.video).toHaveLength(1);
            });

            it("sends the newest webcam handed over before joining", async () => {
                const { findProducedTrackIds, producers } = mockSendTransport;
                const oldTrack = createWebcamTrack();
                const newTrack = createWebcamTrack();
                setUpRoomWith([oldTrack]);

                rtcManager.replaceTrack(oldTrack, newTrack);
                await connectSfu();

                expect(findProducedTrackIds("video")).toEqual([newTrack.id]);
                expect(producers.video).toHaveLength(1);
            });
        });

        describe("screen share", () => {
            const createScreenShareStream = () => {
                const videoTrack = helpers.createMockedMediaStreamTrack({ kind: "video" });
                const audioTrack = helpers.createMockedMediaStreamTrack({ kind: "audio" });
                return { videoTrack, audioTrack, stream: helpers.createMockedMediaStream([videoTrack, audioTrack]) };
            };

            it("sends a live screen share when joining", async () => {
                const { findProducedTrackIds } = mockSendTransport;
                const { videoTrack, audioTrack, stream } = createScreenShareStream();
                setUpRoomWith([]);
                rtcManager.addScreenshareStream(stream);

                await connectSfu();

                expect(findProducedTrackIds("video")).toEqual([videoTrack.id]);
                expect(findProducedTrackIds("audio")).toEqual([audioTrack.id]);
            });

            it("doesn't send an ended screen share when joining", async () => {
                const { findProducedTrackIds } = mockSendTransport;
                const { videoTrack, audioTrack, stream } = createScreenShareStream();
                videoTrack.stop();
                audioTrack.stop();
                setUpRoomWith([]);
                rtcManager.addScreenshareStream(stream);

                await connectSfu();

                expect(findProducedTrackIds("video")).toEqual([]);
                expect(findProducedTrackIds("audio")).toEqual([]);
            });
        });

        it("leaves stopping the track to the consuming app", () => {
            const track = helpers.createMockedMediaStreamTrack({ kind: "video" });

            rtcManager.replaceTrack(null, track);

            expect(track.stop).not.toHaveBeenCalled();
        });
    });

    describe("webcam encoder cap", () => {
        describe("initial, no consumers yet", () => {
            class MockProducerWithRtpSender extends MockProducer {
                rtpSender: { getParameters: () => { encodings: any[] } };
                setMaxSpatialLayer!: jest.Mock;
                setRtpEncodingParameters!: jest.Mock;

                constructor({ kind, encodings }: { kind: string; encodings: any[] }) {
                    super({ kind });
                    const parameters = { encodings };
                    this.rtpSender = { getParameters: () => parameters };
                    addMediasoupEncoderControls(this, parameters);
                }
            }

            const produceWebcam = (mockVideoProducer: MockProducer) => {
                mockSendTransport.produce.mockImplementation(({ track }: { track: MediaStreamTrack }) => {
                    if (track.kind !== "video") return new MockProducer({ kind: track.kind, track });
                    mockVideoProducer.track = track;
                    return mockVideoProducer;
                });

                return joinRoomWith(helpers.createMockedMediaStream().getTracks());
            };

            it("caps a simulcast webcam producer to the initial highest preferred layer right after creation, when the flag is on", async () => {
                rtcManager._features.sfuHighestPreferredLayerTrackingOn = true;
                const mockVideoProducer = new MockProducerWithRtpSender({
                    kind: "video",
                    encodings: [{ active: true }, { active: true }, { active: true }],
                });

                await produceWebcam(mockVideoProducer);

                expect(mockVideoProducer.rtpSender.getParameters().encodings).toEqual(
                    [0, 1, 2].map((layer) => ({ active: layer <= INITIAL_HIGHEST_PREFERRED_LAYER })),
                );
                expect(rtcManager._webcamProducerHighestPreferredLayer).toBe(INITIAL_HIGHEST_PREFERRED_LAYER);
            });

            it("doesn't keep a simulcast producer's per-encoding scalabilityMode or maxBitrate as SVC ones", async () => {
                rtcManager._features.sfuHighestPreferredLayerTrackingOn = true;
                const mockVideoProducer = new MockProducerWithRtpSender({
                    kind: "video",
                    encodings: [0, 1, 2].map(() => ({ active: true, scalabilityMode: "L1T3", maxBitrate: 500_000 })),
                });

                await produceWebcam(mockVideoProducer);

                expect(rtcManager._webcamProducerOriginalSvcScalabilityMode).toBeUndefined();
                expect(rtcManager._webcamProducerOriginalSvcMaxBitrate).toBeUndefined();
            });

            it("caps an SVC webcam producer to the initial highest preferred layer right after creation, when the flag is on", async () => {
                rtcManager._features.sfuHighestPreferredLayerTrackingOn = true;
                const mockVideoProducer = new MockProducerWithRtpSender({
                    kind: "video",
                    encodings: [{ scalabilityMode: "L3T2" }],
                });

                await produceWebcam(mockVideoProducer);

                const expectedEncodingByLayer = [
                    { scalabilityMode: "L1T2", scaleResolutionDownBy: 4, maxBitrate: LOWEST_SVC_LAYER_MAX_BITRATE },
                    { scalabilityMode: "L2T2", scaleResolutionDownBy: 2, maxBitrate: MIDDLE_SVC_LAYER_MAX_BITRATE },
                    { scalabilityMode: "L3T2" },
                ];
                expect(mockVideoProducer.rtpSender.getParameters().encodings).toEqual([
                    expectedEncodingByLayer[INITIAL_HIGHEST_PREFERRED_LAYER],
                ]);
                expect(rtcManager._webcamProducerHighestPreferredLayer).toBe(INITIAL_HIGHEST_PREFERRED_LAYER);
            });

            it("keeps the SVC producer's own maxBitrate as the cap, never raising it", async () => {
                rtcManager._features.sfuHighestPreferredLayerTrackingOn = true;
                // e.g. low-data mode: two spatial layers, capped at 300 kbps
                const mockVideoProducer = new MockProducerWithRtpSender({
                    kind: "video",
                    encodings: [{ scalabilityMode: "L2T2", maxBitrate: 300_000 }],
                });

                await produceWebcam(mockVideoProducer);

                expect(mockVideoProducer.rtpSender.getParameters().encodings[0].maxBitrate).toBeLessThanOrEqual(
                    300_000,
                );
            });

            it("finishes setting up the webcam producer without waiting for the initial cap's encoder update", async () => {
                rtcManager._features.sfuHighestPreferredLayerTrackingOn = true;
                const mockVideoProducer = new MockProducerWithRtpSender({
                    kind: "video",
                    encodings: [{ active: true }, { active: true }, { active: true }],
                });
                mockVideoProducer.setMaxSpatialLayer.mockReturnValue(new Promise(() => {}));

                await produceWebcam(mockVideoProducer);

                // the close listener must be in place even while the encoder update is pending, or a producer
                // closed in the meantime would be left behind as rtcManager._webcamProducer
                expect(mockVideoProducer.setMaxSpatialLayer).toHaveBeenCalled();
                expect(mockVideoProducer.observer.once).toHaveBeenCalledWith("close", expect.any(Function));
            });

            it("does not cap the webcam producer when the sfuHighestPreferredLayerTrackingOn feature flag is off", async () => {
                const mockVideoProducer = new MockProducerWithRtpSender({
                    kind: "video",
                    encodings: [{ active: true }, { active: true }, { active: true }],
                });

                await produceWebcam(mockVideoProducer);

                expect(mockVideoProducer.setMaxSpatialLayer).not.toHaveBeenCalled();
                expect(rtcManager._webcamProducerHighestPreferredLayer).toBeUndefined();
            });

            it("does not update the encoder for a plain (non-SVC) single encoding, since there's no scalabilityMode to reduce", async () => {
                rtcManager._features.sfuHighestPreferredLayerTrackingOn = true;
                const mockVideoProducer = new MockProducerWithRtpSender({
                    kind: "video",
                    encodings: [{}],
                });

                await produceWebcam(mockVideoProducer);

                expect(mockVideoProducer.setMaxSpatialLayer).not.toHaveBeenCalled();
                expect(mockVideoProducer.setRtpEncodingParameters).not.toHaveBeenCalled();
                // a plain encoding has a single spatial layer
                expect(rtcManager._webcamProducerHighestPreferredLayer).toBe(0);
            });
        });

        describe("the SFU's highest preferred layer", () => {
            let setMaxSpatialLayer: jest.Mock;
            let setRtpEncodingParameters: jest.Mock;
            let parameters: { encodings: any[] };

            beforeEach(() => {
                rtcManager._features.sfuHighestPreferredLayerTrackingOn = true;
            });

            const createWebcamProducer = (encodings: any[]) => {
                parameters = { encodings };
                rtcManager._webcamProducer = addMediasoupEncoderControls(
                    {
                        id: "webcam-producer-1",
                        rtpParameters: { encodings },
                        rtpSender: { getParameters: () => parameters },
                    },
                    parameters,
                );
                ({ setMaxSpatialLayer, setRtpEncodingParameters } = rtcManager._webcamProducer);
                const svcEncoding = encodings.length === 1 ? encodings[0] : undefined;
                rtcManager._webcamProducerOriginalSvcScalabilityMode = svcEncoding?.scalabilityMode;
                rtcManager._webcamProducerOriginalSvcMaxBitrate = svcEncoding?.maxBitrate;
                rtcManager._webcamProducerHighestPreferredLayer = getInitialHighestPreferredLayer(encodings);
            };

            const expectNoEncoderUpdate = () => {
                expect(setMaxSpatialLayer).not.toHaveBeenCalled();
                expect(setRtpEncodingParameters).not.toHaveBeenCalled();
            };

            // derived rather than hardcoded so the tests keep working if INITIAL_HIGHEST_PREFERRED_LAYER changes
            const initialLayer = getInitialHighestPreferredLayer([{}, {}, {}]);
            const otherLayer = initialLayer === 0 ? 1 : 0;

            it("ignores highest preferred layer changes for a different producer", async () => {
                createWebcamProducer([{ active: true }, { active: true }, { active: true }]);

                await rtcManager._onChangedHighestPreferredLayer({ producerId: "other-producer", spatialLayer: 0 });

                expectNoEncoderUpdate();
                expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(0);
            });

            it("does nothing when the sfuHighestPreferredLayerTrackingOn feature flag is off", async () => {
                rtcManager._features.sfuHighestPreferredLayerTrackingOn = false;
                createWebcamProducer([{ active: true }, { active: true }, { active: true }]);

                await rtcManager._onChangedHighestPreferredLayer({ producerId: "webcam-producer-1", spatialLayer: 0 });

                expectNoEncoderUpdate();
                expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(0);
            });

            it.each([NaN, undefined, "1", Infinity])(
                "ignores a message with an invalid spatialLayer (%p)",
                async (spatialLayer) => {
                    createWebcamProducer([{ active: true }, { active: true }, { active: true }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: spatialLayer as any,
                    });

                    expectNoEncoderUpdate();
                    expect(parameters.encodings).toEqual([{ active: true }, { active: true }, { active: true }]);
                    expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(0);
                },
            );

            it("does not throw when there is no webcam producer (e.g. the camera was turned off just before the message arrived)", async () => {
                rtcManager._webcamProducer = null;

                await expect(
                    rtcManager._onChangedHighestPreferredLayer({ producerId: "webcam-producer-1", spatialLayer: 0 }),
                ).resolves.toBeUndefined();

                expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(0);
            });

            it("serializes overlapping calls so a later message can't race an earlier one's encoder update", async () => {
                createWebcamProducer([{ active: true }, { active: true }, { active: true }]);

                let finishSetMaxSpatialLayer: (() => void) | undefined;
                setMaxSpatialLayer.mockImplementationOnce(
                    () =>
                        new Promise<void>((resolve) => {
                            finishSetMaxSpatialLayer = resolve;
                        }),
                );

                const firstCall = rtcManager._onChangedHighestPreferredLayer({
                    producerId: "webcam-producer-1",
                    spatialLayer: otherLayer,
                });
                const secondCall = rtcManager._onChangedHighestPreferredLayer({
                    producerId: "webcam-producer-1",
                    spatialLayer: initialLayer,
                });

                expect(layerChangeCounts("numCamHighestPreferredSpatialLayerChanges")).toEqual({
                    [`${initialLayer}To${otherLayer}`]: 1,
                    [`${otherLayer}To${initialLayer}`]: 1,
                });
                expect(setMaxSpatialLayer).toHaveBeenCalledTimes(1);

                finishSetMaxSpatialLayer!();
                await Promise.all([firstCall, secondCall]);

                expect(setMaxSpatialLayer).toHaveBeenCalledTimes(2);
                expect(setMaxSpatialLayer).toHaveBeenLastCalledWith(initialLayer);
            });

            it("still applies a newer layer when an earlier encoder update fails", async () => {
                createWebcamProducer([{ active: true }, { active: true }, { active: true }]);

                let failSetMaxSpatialLayer: ((error: Error) => void) | undefined;
                setMaxSpatialLayer.mockImplementationOnce(
                    () =>
                        new Promise<void>((_resolve, reject) => {
                            failSetMaxSpatialLayer = reject;
                        }),
                );

                const firstCall = rtcManager._onChangedHighestPreferredLayer({
                    producerId: "webcam-producer-1",
                    spatialLayer: 0,
                });
                const secondCall = rtcManager._onChangedHighestPreferredLayer({
                    producerId: "webcam-producer-1",
                    spatialLayer: 1,
                });

                failSetMaxSpatialLayer!(new Error("InvalidModificationError"));

                await expect(Promise.all([firstCall, secondCall])).resolves.toBeDefined();
                expect(setMaxSpatialLayer).toHaveBeenCalledTimes(2);
                expect(setMaxSpatialLayer).toHaveBeenLastCalledWith(1);
            });

            describe("analytics", () => {
                const sendHighestPreferredLayer = (spatialLayer: number) =>
                    rtcManager._onChangedHighestPreferredLayer({ producerId: "webcam-producer-1", spatialLayer });

                beforeEach(() => {
                    createWebcamProducer([{ active: true }, { active: true }, { active: true }]);
                });

                it("reports every transition's count, starting at 0", () => {
                    expect(rtcManager.analytics).toEqual(
                        expect.objectContaining({
                            numCamHighestPreferredSpatialLayerChanges0To2: 0,
                            numCamHighestPreferredSpatialLayerChanges1To0: 0,
                        }),
                    );
                });

                it("counts the first message as a transition from the initial highest preferred layer the webcam was capped to", async () => {
                    await sendHighestPreferredLayer(otherLayer);

                    expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(1);
                    expect(layerChangeCounts("numCamHighestPreferredSpatialLayerChanges")).toEqual({
                        [`${initialLayer}To${otherLayer}`]: 1,
                    });
                });

                it("does not count a first message that matches the initial highest preferred layer", async () => {
                    await sendHighestPreferredLayer(initialLayer);

                    expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(0);
                    expect(layerChangeCounts("numCamHighestPreferredSpatialLayerChanges")).toEqual({});
                });

                it("counts a transition once a second, different value arrives", async () => {
                    await sendHighestPreferredLayer(initialLayer);
                    await sendHighestPreferredLayer(otherLayer);

                    expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(1);
                    expect(layerChangeCounts("numCamHighestPreferredSpatialLayerChanges")).toEqual({
                        [`${initialLayer}To${otherLayer}`]: 1,
                    });
                });

                it("does not count a repeated message carrying the same value", async () => {
                    await sendHighestPreferredLayer(initialLayer);
                    await sendHighestPreferredLayer(otherLayer);
                    await sendHighestPreferredLayer(otherLayer);

                    expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(1);
                    expect(layerChangeCounts("numCamHighestPreferredSpatialLayerChanges")).toEqual({
                        [`${initialLayer}To${otherLayer}`]: 1,
                    });
                });

                it("aggregates counts across multiple transitions in the session, including repeats", async () => {
                    await sendHighestPreferredLayer(initialLayer);
                    await sendHighestPreferredLayer(otherLayer);
                    await sendHighestPreferredLayer(initialLayer);
                    await sendHighestPreferredLayer(otherLayer);

                    expect(rtcManager.analytics.numCamHighestPreferredSpatialLayerChanges).toBe(3);
                    expect(layerChangeCounts("numCamHighestPreferredSpatialLayerChanges")).toEqual({
                        [`${initialLayer}To${otherLayer}`]: 2,
                        [`${otherLayer}To${initialLayer}`]: 1,
                    });
                });
            });

            describe("simulcast", () => {
                it("pauses encodings above the highest preferred layer and keeps the rest active", async () => {
                    createWebcamProducer([{ active: true }, { active: true }, { active: true }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 0,
                    });

                    expect(parameters.encodings).toEqual([{ active: true }, { active: false }, { active: false }]);
                    expect(setMaxSpatialLayer).toHaveBeenCalledWith(0);
                });

                it("resumes previously paused encodings up to the highest preferred layer", async () => {
                    createWebcamProducer([{ active: true }, { active: false }, { active: false }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 2,
                    });

                    expect(parameters.encodings).toEqual([{ active: true }, { active: true }, { active: true }]);
                    expect(setMaxSpatialLayer).toHaveBeenCalledWith(2);
                });

                it("clamps an out-of-range highest preferred layer (above the top) to the highest real encoding, rather than trusting it", async () => {
                    createWebcamProducer([{ active: true }, { active: false }, { active: false }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 99,
                    });

                    expect(parameters.encodings).toEqual([{ active: true }, { active: true }, { active: true }]);
                    expect(setMaxSpatialLayer).toHaveBeenCalledWith(2);
                });

                it("clamps a negative highest preferred layer to the base layer, rather than deactivating everything", async () => {
                    createWebcamProducer([{ active: true }, { active: true }, { active: true }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: -5,
                    });

                    expect(parameters.encodings).toEqual([{ active: true }, { active: false }, { active: false }]);
                    expect(setMaxSpatialLayer).toHaveBeenCalledWith(0);
                });

                it("does not update the encoder again when the layer is unchanged", async () => {
                    createWebcamProducer([{ active: true }, { active: true }, { active: true }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 0,
                    });
                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 0,
                    });

                    expect(setMaxSpatialLayer).toHaveBeenCalledTimes(1);
                });

                describe("CPU overuse", () => {
                    it("caps the SFU's highest preferred layer at layer 1 while CPU overuse is detected", async () => {
                        createWebcamProducer([{ active: true }, { active: true }, { active: true }]);
                        rtcManager._cpuOveruseDetected = true;

                        await rtcManager._onChangedHighestPreferredLayer({
                            producerId: "webcam-producer-1",
                            spatialLayer: 2,
                        });

                        expect(setMaxSpatialLayer).toHaveBeenLastCalledWith(1);
                        expect(parameters.encodings).toEqual([{ active: true }, { active: true }, { active: false }]);
                    });

                    it("doesn't re-activate layers the SFU asked to cap when CPU overuse is detected", async () => {
                        createWebcamProducer([{ active: true }, { active: true }, { active: true }]);
                        await rtcManager._onChangedHighestPreferredLayer({
                            producerId: "webcam-producer-1",
                            spatialLayer: 0,
                        });

                        rtcManager._cpuOveruseDetected = true;
                        rtcManager._syncResourceUsage();
                        await rtcManager._highestPreferredLayerUpdate;

                        expect(setMaxSpatialLayer).toHaveBeenLastCalledWith(0);
                        expect(parameters.encodings).toEqual([{ active: true }, { active: false }, { active: false }]);
                    });

                    it("lowers the encoder to layer 1 when CPU overuse is detected while the SFU wants the top layer", async () => {
                        createWebcamProducer([{ active: true }, { active: true }, { active: true }]);
                        await rtcManager._onChangedHighestPreferredLayer({
                            producerId: "webcam-producer-1",
                            spatialLayer: 2,
                        });

                        rtcManager._cpuOveruseDetected = true;
                        rtcManager._syncResourceUsage();
                        await rtcManager._highestPreferredLayerUpdate;

                        expect(setMaxSpatialLayer).toHaveBeenLastCalledWith(1);
                    });
                });
            });

            describe("SVC", () => {
                it("shrinks the scalabilityMode's spatial layer count, scales the resolution down to match, and caps maxBitrate for the middle layer", async () => {
                    createWebcamProducer([{ scalabilityMode: "L3T2" }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 1,
                    });

                    expect(parameters.encodings).toEqual([
                        { scalabilityMode: "L2T2", scaleResolutionDownBy: 2, maxBitrate: MIDDLE_SVC_LAYER_MAX_BITRATE },
                    ]);
                    expect(setRtpEncodingParameters).toHaveBeenCalledTimes(1);
                });

                it("scales down by 4 and caps maxBitrate when only the lowest of 3 layers is preferred", async () => {
                    createWebcamProducer([{ scalabilityMode: "L3T2" }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 0,
                    });

                    expect(parameters.encodings).toEqual([
                        { scalabilityMode: "L1T2", scaleResolutionDownBy: 4, maxBitrate: LOWEST_SVC_LAYER_MAX_BITRATE },
                    ]);
                    expect(setRtpEncodingParameters).toHaveBeenCalledTimes(1);
                });

                it("keeps computing the reduction relative to the original scalabilityMode across repeated changes", async () => {
                    createWebcamProducer([{ scalabilityMode: "L3T2" }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 1,
                    });
                    expect(parameters.encodings).toEqual([
                        { scalabilityMode: "L2T2", scaleResolutionDownBy: 2, maxBitrate: MIDDLE_SVC_LAYER_MAX_BITRATE },
                    ]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 0,
                    });
                    expect(parameters.encodings).toEqual([
                        { scalabilityMode: "L1T2", scaleResolutionDownBy: 4, maxBitrate: LOWEST_SVC_LAYER_MAX_BITRATE },
                    ]);
                });

                it("changes the maxBitrate cap as a different layer is preferred, restoring the producer's own cap at the top layer", async () => {
                    createWebcamProducer([{ scalabilityMode: "L3T2", maxBitrate: 1_000_000 }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 0,
                    });
                    expect(parameters.encodings).toEqual([
                        { scalabilityMode: "L1T2", scaleResolutionDownBy: 4, maxBitrate: LOWEST_SVC_LAYER_MAX_BITRATE },
                    ]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 1,
                    });
                    expect(parameters.encodings).toEqual([
                        { scalabilityMode: "L2T2", scaleResolutionDownBy: 2, maxBitrate: MIDDLE_SVC_LAYER_MAX_BITRATE },
                    ]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 2,
                    });
                    expect(parameters.encodings).toEqual([
                        { scalabilityMode: "L3T2", scaleResolutionDownBy: 1, maxBitrate: 1_000_000 },
                    ]);
                });

                it("never raises the maxBitrate above the producer's own cap", async () => {
                    createWebcamProducer([{ scalabilityMode: "L3T2", maxBitrate: 300_000 }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 1,
                    });

                    expect(parameters.encodings).toEqual([
                        { scalabilityMode: "L2T2", scaleResolutionDownBy: 2, maxBitrate: 300_000 },
                    ]);
                });

                it("does not update the encoder when neither the scalabilityMode, resolution scale, nor maxBitrate changes", async () => {
                    createWebcamProducer([{ scalabilityMode: "L3T2" }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 2,
                    });

                    expectNoEncoderUpdate();
                });

                it("does not cap a single-spatial-layer encoding's bitrate, since there's no layer to drop", async () => {
                    createWebcamProducer([{ scalabilityMode: "L1T3", maxBitrate: 1_000_000 }]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 0,
                    });

                    expectNoEncoderUpdate();
                    expect(parameters.encodings).toEqual([{ scalabilityMode: "L1T3", maxBitrate: 1_000_000 }]);
                });

                it("does not update the encoder for a plain (non-SVC) single encoding", async () => {
                    createWebcamProducer([{}]);

                    await rtcManager._onChangedHighestPreferredLayer({
                        producerId: "webcam-producer-1",
                        spatialLayer: 0,
                    });

                    expectNoEncoderUpdate();
                });
            });
        });
    });

    describe("webcam upload stats", () => {
        describe("subscription", () => {
            let stopStats: jest.Mock;
            let subscribeStatsSpy: jest.SpyInstance;

            beforeEach(() => {
                stopStats = jest.fn();
                subscribeStatsSpy = jest.spyOn(StatsMonitor, "subscribeStats").mockReturnValue({ stop: stopStats });
            });

            afterEach(() => {
                subscribeStatsSpy.mockRestore();
            });

            const produceWebcam = async () => {
                await joinRoomWith(helpers.createMockedMediaStream().getTracks());

                return mockSendTransport.producers.video[0];
            };

            const getCloseListener = (producer: MockProducer) =>
                producer.observer.once.mock.calls.find(([event]: [string]) => event === "close")[1];

            it("does not collect stats before there is a webcam producer", () => {
                expect(rtcManager._statsSubscription).toBeNull();
                expect(subscribeStatsSpy).not.toHaveBeenCalled();
            });

            it("collects stats while the webcam producer exists, and stops once it closes", async () => {
                const producer = await produceWebcam();
                jest.spyOn(rtcManager._qualityMonitor, "removeProducer").mockImplementation(() => {});

                expect(subscribeStatsSpy).toHaveBeenCalledTimes(1);

                getCloseListener(producer)();

                expect(stopStats).toHaveBeenCalledTimes(1);
                expect(rtcManager._statsSubscription).toBeNull();
            });

            it("stops collecting stats on disconnectAll", async () => {
                await produceWebcam();
                // the socket stubs don't hand back deregister functions
                rtcManager._socketListenerDeregisterFunctions = [];

                rtcManager.disconnectAll();

                expect(stopStats).toHaveBeenCalledTimes(1);
                expect(rtcManager._statsSubscription).toBeNull();
            });
        });

        describe("samples", () => {
            const webcamTrackId = "webcam-track";

            const makeStatsByView = (
                ssrcMetrics: any,
                { clientId = "client1", trackId = webcamTrackId, ssrc = "1" } = {},
            ) => ({
                [clientId]: { tracks: { [trackId]: { ssrcs: { [ssrc]: ssrcMetrics } } } },
            });

            const webcamMid = "1";
            const out = (ssrcMetrics: any = {}) =>
                makeStatsByView({ direction: "out", mid: webcamMid, ...ssrcMetrics });

            beforeEach(() => {
                // only our own webcam upload (producer) is tracked - mic, screenshare, and every remote peer's inbound
                // video are excluded
                rtcManager._webcamProducer = { track: { id: webcamTrackId }, rtpParameters: { mid: webcamMid } };
            });

            it("ignores inbound streams and other transceivers' streams", () => {
                rtcManager._onUpdatedStats(
                    makeStatsByView({ direction: "in", mid: webcamMid, roundTripTime: 0.05, remoteReportTimestamp: 1 }),
                );
                rtcManager._onUpdatedStats(
                    makeStatsByView(
                        { direction: "out", mid: "0", roundTripTime: 0.05, remoteReportTimestamp: 2 },
                        { trackId: "mic-track" },
                    ),
                );

                expect(rtcManager._camOutboundSamples.total).toBe(0);
            });

            describe("with the send transport's peer connection known", () => {
                const sendTransportPc = {};

                beforeEach(() => {
                    rtcManager._sendTransport = { handler: { _pc: sendTransportPc } } as any;
                    jest.spyOn(peerConnectionTracker, "getPeerConnectionIndex").mockImplementation((pc) =>
                        pc === sendTransportPc ? 3 : undefined,
                    );
                });

                afterEach(() => {
                    jest.restoreAllMocks();
                });

                it("only takes the webcam's mid from the send transport's peer connection", () => {
                    // e.g. the bandwidth tester's own send transport, whose video is on the same mid, on another route
                    const otherPcStream = { pcIndex: 7, selectedCandidatePairId: "other" };

                    [1, 2, 3, 4].forEach((remoteReportTimestamp) =>
                        rtcManager._onUpdatedStats({
                            ...out({
                                pcIndex: 3,
                                roundTripTime: 0.05,
                                remoteReportTimestamp,
                                selectedCandidatePairId: "direct",
                            }),
                            client2: {
                                tracks: {
                                    "other-track": {
                                        ssrcs: {
                                            "2": {
                                                direction: "out",
                                                mid: webcamMid,
                                                roundTripTime: 0.5,
                                                remoteReportTimestamp,
                                                ...otherPcStream,
                                            },
                                        },
                                    },
                                },
                            },
                        }),
                    );

                    // no samples skipped for a pair change, and none from the other peer connection's stream
                    expect(rtcManager._camOutboundSamples.total).toBe(4);
                    expect(rtcManager.analytics.camOutboundRttInflationMs).toBe(0);
                });
            });

            it("keeps finding the webcam's streams after its track is replaced", () => {
                // outbound stats have no track id, so they may still be filed under the previous track
                rtcManager._webcamProducer.track = { id: "replaced-webcam-track" };

                rtcManager._onUpdatedStats(out({ roundTripTime: 0.05, remoteReportTimestamp: 1 }));

                expect(rtcManager._camOutboundSamples.total).toBe(1);
            });

            // one outbound ssrc per simulcast layer, all reported in the same stats poll
            const simulcast = (...reports: any[]) => ({
                client1: {
                    tracks: {
                        [webcamTrackId]: {
                            ssrcs: Object.fromEntries(
                                reports.map((report, index) => [
                                    String(index + 1),
                                    { direction: "out", mid: webcamMid, ...report },
                                ]),
                            ),
                        },
                    },
                },
            });

            it("skips an ssrc the SFU hasn't sent a remote report for yet", () => {
                // lossy enough to count as congested, if it were sampled
                rtcManager._onUpdatedStats(out({ fractionLost: 0.05 }));
                rtcManager._onUpdatedStats(out({ fractionLost: 0.05 }));

                expect(rtcManager._camOutboundSamples.total).toBe(0);
                expect(rtcManager.analytics.camOutboundCongestedFraction).toBeUndefined();
            });

            it("takes one sample per stats poll from its new simulcast reports", () => {
                rtcManager._onUpdatedStats(
                    simulcast(
                        { roundTripTime: 0.05, fractionLost: 0, remoteReportTimestamp: 1 },
                        { roundTripTime: 0.06, fractionLost: 0.05, remoteReportTimestamp: 1 },
                    ),
                );

                expect(rtcManager._camOutboundSamples).toEqual({ total: 1, congested: 1 });
                expect(rtcManager._camOutboundPathRtt).toMatchObject({ sumMs: 60, count: 1 });
            });

            it("weighs each simulcast layer's packet loss by its packets, not just one random loss on the lowest layer", () => {
                rtcManager._onUpdatedStats(
                    simulcast(
                        // 1 of the lowest layer's 15 packets lost is 6.7%, but only 0.3% of the upload
                        { fractionLost: 1 / 15, packetRate: 15, remoteReportTimestamp: 1 },
                        { fractionLost: 0, packetRate: 300, remoteReportTimestamp: 1 },
                    ),
                );

                expect(rtcManager.analytics.camOutboundCongestedFraction).toBe(0);
            });

            it("doesn't let a layer that stopped reporting (e.g. switched off under congestion) outweigh congestion", () => {
                rtcManager._onUpdatedStats(
                    simulcast(
                        { roundTripTime: 0.05, remoteReportTimestamp: 1 },
                        { roundTripTime: 0.05, remoteReportTimestamp: 1 },
                        { roundTripTime: 0.05, remoteReportTimestamp: 1 },
                    ),
                );
                // the top layer's report is now repeated, the others are new and congested
                rtcManager._onUpdatedStats(
                    simulcast(
                        { roundTripTime: 0.05, fractionLost: 0.05, remoteReportTimestamp: 2 },
                        { roundTripTime: 0.05, fractionLost: 0.05, remoteReportTimestamp: 2 },
                        { roundTripTime: 0.05, remoteReportTimestamp: 1 },
                    ),
                );

                expect(rtcManager.analytics.camOutboundCongestedFraction).toBe(0.5);
            });

            it("measures the time queued against each webcam producer's own path, e.g. after a reconnect", () => {
                rtcManager._onUpdatedStats(out({ roundTripTime: 0.05, remoteReportTimestamp: 1 }));
                rtcManager._onUpdatedStats(out({ roundTripTime: 0.07, remoteReportTimestamp: 2 }));

                // the webcam producer closes, and a new one takes a longer path
                rtcManager._stopWebcamStatsSubscription();
                rtcManager._onUpdatedStats(out({ roundTripTime: 0.2, remoteReportTimestamp: 3 }));
                rtcManager._onUpdatedStats(out({ roundTripTime: 0.22, remoteReportTimestamp: 4 }));

                expect(rtcManager.analytics.camOutboundCongestedFraction).toBe(0);
                expect(rtcManager.analytics.camOutboundRttInflationMs).toBe(10);
            });

            it("measures the time queued against each candidate pair's own path, e.g. after an ICE restart", () => {
                const report = (
                    roundTripTime: number,
                    remoteReportTimestamp: number,
                    selectedCandidatePairId: string,
                ) => out({ roundTripTime, remoteReportTimestamp, selectedCandidatePairId });

                rtcManager._onUpdatedStats(report(0.05, 1, "direct"));
                rtcManager._onUpdatedStats(report(0.07, 2, "direct"));
                // same webcam producer, but now relayed through TURN
                rtcManager._onUpdatedStats(report(0.2, 3, "relayed"));
                rtcManager._onUpdatedStats(report(0.2, 4, "relayed"));
                rtcManager._onUpdatedStats(report(0.2, 5, "relayed"));
                rtcManager._onUpdatedStats(report(0.22, 6, "relayed"));

                expect(rtcManager.analytics.camOutboundCongestedFraction).toBe(0);
                expect(rtcManager.analytics.camOutboundRttInflationMs).toBe(10);
            });

            it("skips the first 2 samples after a candidate pair change, so they can't set the new path's lowest round-trip time", () => {
                const report = (
                    roundTripTime: number,
                    remoteReportTimestamp: number,
                    selectedCandidatePairId: string,
                ) => out({ roundTripTime, remoteReportTimestamp, selectedCandidatePairId });

                rtcManager._onUpdatedStats(report(0.03, 1, "wifi"));
                // switched to LTE: the first report was still received over wifi, the next one is half over each route
                rtcManager._onUpdatedStats(report(0.03, 2, "lte"));
                rtcManager._onUpdatedStats(report(0.08, 3, "lte"));
                rtcManager._onUpdatedStats(report(0.13, 4, "lte"));
                rtcManager._onUpdatedStats(report(0.14, 5, "lte"));

                expect(rtcManager.analytics.camOutboundCongestedFraction).toBe(0);
                expect(rtcManager._camOutboundPathRtt).toMatchObject({ count: 2, minMs: 130 });
            });

            it("keeps measuring against the same path while the candidate pair stays the same", () => {
                rtcManager._onUpdatedStats(
                    out({ roundTripTime: 0.05, remoteReportTimestamp: 1, selectedCandidatePairId: "direct" }),
                );
                rtcManager._onUpdatedStats(
                    out({ roundTripTime: 0.2, remoteReportTimestamp: 2, selectedCandidatePairId: "direct" }),
                );

                expect(rtcManager.analytics.camOutboundCongestedFraction).toBe(0.5);
                // averaged over the 2 samples, against the path's lowest round-trip time: (0 + 150 ms) / 2
                expect(rtcManager.analytics.camOutboundRttInflationMs).toBe(75);
            });

            describe("round-trip time", () => {
                it("reports how far the round-trip time is above its lowest, on average", () => {
                    [0.05, 0.05, 0.08, 0.2].forEach((roundTripTime, index) =>
                        rtcManager._onUpdatedStats(out({ roundTripTime, remoteReportTimestamp: index })),
                    );

                    expect(rtcManager.analytics.camOutboundRttInflationMs).toBe(45);
                });

                it("samples it once per remote report, not on every stats poll that repeats it", () => {
                    rtcManager._onUpdatedStats(out({ roundTripTime: 0.05, remoteReportTimestamp: 1 }));
                    rtcManager._onUpdatedStats(out({ roundTripTime: 0.05, remoteReportTimestamp: 1 }));

                    expect(rtcManager._camOutboundPathRtt.count).toBe(1);
                });

                it("ignores a report without a measurement yet", () => {
                    rtcManager._onUpdatedStats(out({ roundTripTime: 0, remoteReportTimestamp: 1 }));

                    expect(rtcManager.analytics.camOutboundRttInflationMs).toBeUndefined();
                });
            });

            describe("camOutboundCongestedFraction", () => {
                it("counts the samples where the upload was queued or losing packets, not bandwidth limited", () => {
                    [
                        { roundTripTime: 0.05 }, // baseline
                        { roundTripTime: 0.06 }, // 10 ms queued: fine
                        { roundTripTime: 0.2 }, // 150 ms queued: congested
                        { roundTripTime: 0.05, fractionLost: 0.05 }, // losing packets: congested
                        { roundTripTime: 0.05, qualityLimitationReason: "bandwidth" }, // demand above the estimate: fine
                    ].forEach((report, index) =>
                        rtcManager._onUpdatedStats(out({ ...report, remoteReportTimestamp: index })),
                    );

                    expect(rtcManager.analytics.camOutboundCongestedFraction).toBe(0.4);
                });

                it("only counts each remote report once", () => {
                    rtcManager._onUpdatedStats(out({ fractionLost: 0.05, remoteReportTimestamp: 1 }));
                    rtcManager._onUpdatedStats(out({ fractionLost: 0.05, remoteReportTimestamp: 1 }));
                    rtcManager._onUpdatedStats(out({ fractionLost: 0, remoteReportTimestamp: 2 }));

                    expect(rtcManager.analytics.camOutboundCongestedFraction).toBe(0.5);
                });
            });
        });
    });

    describe("receiving video", () => {
        const OriginalMediaStream = (global as any).MediaStream;

        beforeEach(() => {
            // jsdom has no MediaStream
            let count = 0;
            (global as any).MediaStream = class {
                id = `stream-${++count}`;
                tracks: any[] = [];
                addTrack(track: any) {
                    this.tracks.push(track);
                }
                removeTrack(track: any) {
                    this.tracks = this.tracks.filter((t) => t !== track);
                }
                getTracks() {
                    return this.tracks;
                }
            };
        });

        afterEach(() => {
            (global as any).MediaStream = OriginalMediaStream;
        });

        // a receive transport whose close() closes its consumers, as mediasoup's does
        const createReceiveTransport = () => {
            const closeListeners: (() => void)[] = [];
            return {
                consume: jest.fn(async (options: any) => ({
                    id: options.id,
                    kind: "video",
                    track: { id: `track-${options.id}` },
                    appData: options.appData,
                    _appData: { source: "webcam" },
                    _rtpParameters: { encodings: [{ scalabilityMode: "L3T2" }] },
                    pause: jest.fn(),
                    resume: jest.fn(),
                    observer: { once: (event: string, listener: () => void) => closeListeners.push(listener) },
                })),
                close: () => closeListeners.forEach((listener) => listener()),
            };
        };

        const consumerOptions = (id: string, clientId = "remote-client") =>
            ({
                id,
                producerId: `${clientId}-webcam-producer`,
                kind: "video",
                rtpParameters: {},
                appData: { sourceClientId: clientId, streamId: `${clientId}-webcam`, screenShare: false },
            }) as any;

        describe("requested resolution", () => {
            const createConsumer = ({ spatialLayer = 2, temporalLayer = 1, scalabilityMode = "L3T2" } = {}) => ({
                appData: { spatialLayer, temporalLayer },
                _appData: { source: "webcam" },
                _closed: false,
                _paused: false,
                _rtpParameters: { encodings: [{ scalabilityMode }] },
            });

            const registerConsumer = (streamId: string, consumerId: string, consumer: any) => {
                rtcManager._streamIdToVideoConsumerId.set(streamId, consumerId);
                rtcManager._consumers.set(consumerId, consumer);
            };

            it("forgets the requested resolutions when disconnecting", () => {
                rtcManager.updateStreamResolution("some-stream", null, { width: 1280, height: 720 });

                rtcManager.disconnectAll();

                expect(rtcManager._streamIdToVideoResolution.size).toBe(0);
            });

            it("forgets a client's requested resolutions when it disconnects, keeping the other clients'", async () => {
                await joinRoomWith([]);
                rtcManager._receiveTransport = createReceiveTransport() as any;

                await rtcManager._onConsumerReady(consumerOptions("consumer-a", "client-a"));
                await rtcManager._onConsumerReady(consumerOptions("consumer-b", "client-b"));
                const streamA = rtcManager._getOrCreateClientState("client-a").webcamStream!;
                const streamB = rtcManager._getOrCreateClientState("client-b").webcamStream!;
                rtcManager.updateStreamResolution(streamA.id, null, { width: 1280, height: 720 });
                rtcManager.updateStreamResolution(streamB.id, null, { width: 640, height: 360 });

                rtcManager.disconnect("client-a");

                expect(rtcManager._streamIdToVideoResolution.has(streamA.id)).toBe(false);
                expect(rtcManager._streamIdToVideoResolution.get(streamB.id)).toEqual({ width: 640, height: 360 });
            });

            it("requests a lower spatial layer for a smaller tile", () => {
                const consumer = createConsumer({ spatialLayer: 2, temporalLayer: 1 });
                registerConsumer("stream1", "consumer1", consumer);

                rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });

                expect(consumer.appData.spatialLayer).toBe(0);
                expect(consumer.appData.temporalLayer).toBe(1);
            });

            it("only lowers the temporal layer of a spatial layer 0 tile when there are over 8 active videos", () => {
                const consumer = createConsumer({ spatialLayer: 0, temporalLayer: 1 });
                registerConsumer("stream1", "consumer1", consumer);

                // 9 more active videos, 10 in all: over 8, a video at spatial layer 0 drops to a lower temporal
                // layer, so only the temporal layer changes
                for (let i = 0; i < 9; i++) {
                    rtcManager._consumers.set(`filler${i}`, {
                        _appData: { source: "webcam" },
                        _closed: false,
                        _paused: false,
                    });
                }

                rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });

                expect(consumer.appData.spatialLayer).toBe(0);
                expect(consumer.appData.temporalLayer).toBe(0);
            });

            it("does not send a message when nothing changes", async () => {
                const consumer = createConsumer({ spatialLayer: 2, temporalLayer: 1 });
                registerConsumer("stream1", "consumer1", consumer);
                await joinRoomWith([]);
                const { message } = sfu.connection;
                message.mockClear();

                rtcManager.updateStreamResolution("stream1", null, { width: 1000, height: 1000 });

                expect(message).not.toHaveBeenCalled();
            });

            describe("preferred layer switch latency", () => {
                const createConsumerWithFrameSizes = (
                    frameSizes: ({ width: number; height: number } | undefined)[],
                    { spatialLayer = 2, temporalLayer = 1, scalabilityMode = "L3T2" } = {},
                ) => {
                    let callIndex = 0;
                    return {
                        appData: { spatialLayer, temporalLayer },
                        _appData: { source: "webcam" },
                        _closed: false,
                        _paused: false,
                        closed: false,
                        _rtpParameters: { encodings: [{ scalabilityMode }] },
                        getStats: jest.fn(async () => {
                            const frameSize = frameSizes[Math.min(callIndex, frameSizes.length - 1)];
                            callIndex++;
                            if (!frameSize) return [];
                            return [
                                { type: "inbound-rtp", frameWidth: frameSize.width, frameHeight: frameSize.height },
                            ];
                        }),
                    };
                };

                beforeEach(() => {
                    jest.useFakeTimers();
                });

                afterEach(() => {
                    jest.useRealTimers();
                });

                it("records a latency sample once the consumer's actual frame size changes", async () => {
                    const consumer = createConsumerWithFrameSizes([
                        { width: 960, height: 540 },
                        { width: 960, height: 540 },
                        { width: 480, height: 270 },
                    ]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });

                    await jest.advanceTimersByTimeAsync(100);
                    await jest.advanceTimersByTimeAsync(100);

                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(1);
                    expect(rtcManager.analytics.avgCamPreferredSpatialLayerSwitchLatencyMs).toBe(200);
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                });

                it("does not start a watch when only the temporal layer changes (spatial layer unchanged)", () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }], {
                        spatialLayer: 0,
                        temporalLayer: 1,
                    });
                    registerConsumer("stream1", "consumer1", consumer);

                    // 9 more active videos, 10 in all: over 8, a video at spatial layer 0 drops to a lower temporal
                    // layer, so only the temporal layer changes
                    for (let i = 0; i < 9; i++) {
                        rtcManager._consumers.set(`filler${i}`, {
                            _appData: { source: "webcam" },
                            _closed: false,
                            _paused: false,
                        });
                    }

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });

                    expect(consumer.appData.spatialLayer).toBe(0);
                    expect(consumer.appData.temporalLayer).toBe(0);
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                    expect(consumer.getStats).not.toHaveBeenCalled();
                });

                it("does not record anything if the frame size never changes before the watch times out", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });

                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(0);
                    expect(rtcManager.analytics.avgCamPreferredSpatialLayerSwitchLatencyMs).toBeUndefined();
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                });

                it("doesn't measure a switch up to a layer that was asked for but isn't available, as the frame size can't change", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 640, height: 360 }], {
                        spatialLayer: 1,
                        scalabilityMode: "L2T2",
                    });
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 1280, height: 720 });
                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(consumer.appData.spatialLayer).toBe(2);
                    expect(consumer.getStats).not.toHaveBeenCalled();
                    expect(rtcManager.analytics.numCamPreferredSpatialLayerSwitchTimeouts).toBe(0);
                });

                it("measures a switch down from a layer that was asked for but isn't available, as it's measured from the webcam's top layer", async () => {
                    const consumer = createConsumerWithFrameSizes(
                        [
                            { width: 640, height: 360 },
                            { width: 320, height: 180 },
                        ],
                        { spatialLayer: 2, scalabilityMode: "L2T2" },
                    );
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    await jest.advanceTimersByTimeAsync(100);

                    expect(rtcManager.analytics.avgCamPreferredSpatialLayerSwitchLatencyMs).toBe(100);
                });

                it("counts a switch that doesn't land before the watch times out", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    await jest.advanceTimersByTimeAsync(9_900);
                    expect(rtcManager.analytics.numCamPreferredSpatialLayerSwitchTimeouts).toBe(0);

                    await jest.advanceTimersByTimeAsync(100);
                    expect(rtcManager.analytics.numCamPreferredSpatialLayerSwitchTimeouts).toBe(1);
                });

                it("doesn't count a timeout for a switch whose consumer closed", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    consumer.closed = true;
                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(rtcManager.analytics.numCamPreferredSpatialLayerSwitchTimeouts).toBe(0);
                });

                it("gives up on time even if the first getStats() never settles", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    consumer.getStats.mockImplementation(() => new Promise(() => {}));
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(1);

                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                    expect(rtcManager.analytics.numCamPreferredSpatialLayerSwitchTimeouts).toBe(0);
                });

                it("doesn't start another getStats() while the previous poll is still running", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    await jest.advanceTimersByTimeAsync(0);
                    expect(consumer.getStats).toHaveBeenCalledTimes(1);

                    // every poll from now on takes 1.15 s
                    consumer.getStats.mockImplementation(
                        () =>
                            new Promise((resolve) =>
                                globalThis.setTimeout(
                                    () => resolve([{ type: "inbound-rtp", frameWidth: 960, frameHeight: 540 }]),
                                    1150,
                                ),
                            ),
                    );
                    await jest.advanceTimersByTimeAsync(3000);

                    // polls at 0.1, 1.3 and 2.5 s; the other 27 ticks are skipped while one is running
                    expect(consumer.getStats).toHaveBeenCalledTimes(4);
                });

                it("cancels a stale watch when a newer resize happens for the same consumer", async () => {
                    const consumer = createConsumerWithFrameSizes([
                        { width: 960, height: 540 },
                        { width: 480, height: 270 },
                        { width: 480, height: 270 },
                        { width: 720, height: 405 },
                    ]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });

                    await jest.advanceTimersByTimeAsync(50);
                    rtcManager.updateStreamResolution("stream1", null, { width: 1000, height: 1000 });

                    await jest.advanceTimersByTimeAsync(100);
                    await jest.advanceTimersByTimeAsync(100);

                    expect(consumer.getStats).toHaveBeenCalledTimes(4);
                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(1);
                    expect(rtcManager.analytics.avgCamPreferredSpatialLayerSwitchLatencyMs).toBe(200);

                    await jest.advanceTimersByTimeAsync(10_000);
                    expect(rtcManager.analytics.numCamPreferredSpatialLayerSwitchTimeouts).toBe(0);
                });

                it("doesn't watch a screenshare's switch", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    consumer.appData = { ...consumer.appData, screenShare: true } as any;
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                    expect(consumer.getStats).not.toHaveBeenCalled();
                    expect(rtcManager.analytics.avgCamPreferredSpatialLayerSwitchLatencyMs).toBeUndefined();
                    expect(rtcManager.analytics.numCamPreferredSpatialLayerSwitchTimeouts).toBe(0);
                });

                it("does not mistake an earlier switch that is still landing for a quick reverse switch", async () => {
                    const consumer = createConsumerWithFrameSizes([
                        { width: 960, height: 540 }, // 2->0 watch's baseline
                        { width: 960, height: 540 }, // 0->2 watch's baseline, taken before the 2->0 switch landed
                        { width: 480, height: 270 }, // the 2->0 switch landing
                        { width: 960, height: 540 }, // back at layer 2
                    ]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    rtcManager.updateStreamResolution("stream1", null, { width: 1000, height: 1000 });

                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(consumer.getStats.mock.calls.length).toBeGreaterThanOrEqual(4);
                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(0);
                });

                it("does not record the time to the first decoded frame as a switch", async () => {
                    // The test protects the switch-latency average from new videos. Without it, every newly started
                    // video could add its start-up time to the average as if it were a layer switch.
                    const consumer = createConsumerWithFrameSizes(
                        [
                            // inbound-rtp exists, but nothing decoded yet
                            {} as any,
                            { width: 960, height: 540 },
                        ],
                        { spatialLayer: 0 },
                    );
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 1000, height: 1000 });

                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(0);
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                });

                it("records a switch to a higher layer once the frame size grows", async () => {
                    const consumer = createConsumerWithFrameSizes(
                        [
                            { width: 480, height: 270 },
                            { width: 960, height: 540 },
                        ],
                        { spatialLayer: 0 },
                    );
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 1000, height: 1000 });

                    await jest.advanceTimersByTimeAsync(100);

                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(1);
                    expect(rtcManager.analytics.avgCamPreferredSpatialLayerSwitchLatencyMs).toBe(100);
                });

                it("only watches 5 switches at a time, e.g. when a layout change switches every consumer", async () => {
                    // each watch polls getStats() every 100 ms, so without a limit a layout change in a large meeting
                    // would cause a spike of getStats() calls, one watch for every switched consumer
                    const consumers = Array.from({ length: 7 }, (_, index) => {
                        const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                        registerConsumer(`stream${index}`, `consumer${index}`, consumer);
                        return consumer;
                    });

                    consumers.forEach((_, index) =>
                        rtcManager.updateStreamResolution(`stream${index}`, null, { width: 100, height: 100 }),
                    );
                    await jest.advanceTimersByTimeAsync(0);

                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(5);
                    expect(consumers.filter((consumer) => consumer.getStats.mock.calls.length > 0)).toHaveLength(5);

                    // a newer switch of a watched consumer still replaces its watch
                    rtcManager.updateStreamResolution("stream0", null, { width: 1000, height: 1000 });
                    await jest.advanceTimersByTimeAsync(0);

                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(5);
                    expect(consumers[0].getStats).toHaveBeenCalledTimes(2);
                });

                it("stops watching once the consumer closes", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    await jest.advanceTimersByTimeAsync(0);

                    consumer.closed = true;

                    await jest.advanceTimersByTimeAsync(500);

                    expect(consumer.getStats).toHaveBeenCalledTimes(1);
                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(0);
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                });

                it("stops all watches on disconnectAll", async () => {
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    await jest.advanceTimersByTimeAsync(0);
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(1);

                    rtcManager.disconnectAll();
                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(consumer.getStats).toHaveBeenCalledTimes(1);
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                });

                it("does not record a sample from a poll that was already in flight when the watch was stopped", async () => {
                    let resolveStats: ((stats: any[]) => void) | undefined;
                    const consumer = createConsumerWithFrameSizes([{ width: 960, height: 540 }]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });
                    await jest.advanceTimersByTimeAsync(0);

                    consumer.getStats.mockImplementationOnce(
                        () =>
                            new Promise((resolve) => {
                                resolveStats = resolve;
                            }),
                    );
                    await jest.advanceTimersByTimeAsync(500);

                    rtcManager.disconnectAll();
                    resolveStats!([{ type: "inbound-rtp", frameWidth: 480, frameHeight: 270 }]);
                    await jest.advanceTimersByTimeAsync(0);

                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(0);
                });

                it("does not record anything, or throw, when there's no inbound-rtp report to baseline against", async () => {
                    const consumer = createConsumerWithFrameSizes([]);
                    registerConsumer("stream1", "consumer1", consumer);

                    rtcManager.updateStreamResolution("stream1", null, { width: 100, height: 100 });

                    await jest.advanceTimersByTimeAsync(10_000);

                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(0);
                    expect(rtcManager._preferredLayerSwitchWatches.size).toBe(0);
                });

                it("aggregates avg across multiple recorded samples", () => {
                    Array.from({ length: 20 }, (_, i) => (i + 1) * 50).forEach((latencyMs) => {
                        rtcManager._recordPreferredLayerSwitchLatency(latencyMs);
                    });

                    expect(rtcManager._preferredLayerSwitchLatencyStats.count).toBe(20);
                    expect(rtcManager.analytics.avgCamPreferredSpatialLayerSwitchLatencyMs).toBe(525);
                });
            });
        });

        describe("after reconnecting", () => {
            it("re-applies a stream's last requested resolution to its consumer created after reconnecting", async () => {
                const { message } = sfu.connection;
                await joinRoomWith([]);
                rtcManager._receiveTransport = createReceiveTransport() as any;

                await rtcManager._onConsumerReady(consumerOptions("consumer-before"));
                const { webcamStream } = rtcManager._getOrCreateClientState("remote-client");
                rtcManager.updateStreamResolution(webcamStream!.id, null, { width: 1280, height: 720 });

                // the connection to the SFU drops, and the layout, so the requested resolution, stays the same
                rtcManager._reconnect = false;
                sfu.disconnect();
                await connectSfu();
                rtcManager._receiveTransport = createReceiveTransport() as any;
                message.mockClear();

                await rtcManager._onConsumerReady(consumerOptions("consumer-after"));

                expect(rtcManager._getOrCreateClientState("remote-client").webcamStream!.id).toBe(webcamStream!.id);
                expect(message).toHaveBeenCalledWith(
                    "setConsumersPreferredLayers",
                    expect.objectContaining({ consumerIds: ["consumer-after"] }),
                );
            });

            it("re-applies the other streams' resolutions as more consumers become active", async () => {
                rtcManager._features.uncappedSingleRemoteVideoOn = true;
                const { message } = sfu.connection;
                await joinRoomWith([]);
                rtcManager._receiveTransport = createReceiveTransport() as any;

                // a small tile, but the only video: uncapped
                await rtcManager._onConsumerReady(consumerOptions("consumer-a", "client-a"));
                const { webcamStream } = rtcManager._getOrCreateClientState("client-a");
                rtcManager.updateStreamResolution(webcamStream!.id, null, { width: 200, height: 200 });
                expect(message).toHaveBeenLastCalledWith(
                    "setConsumersPreferredLayers",
                    expect.objectContaining({ consumerIds: ["consumer-a"], spatialLayer: 2 }),
                );

                // a second video (e.g. recreated after a reconnect): the first one's tile is small again
                await rtcManager._onConsumerReady(consumerOptions("consumer-b", "client-b"));

                expect(message).toHaveBeenLastCalledWith(
                    "setConsumersPreferredLayers",
                    expect.objectContaining({ consumerIds: ["consumer-a"], spatialLayer: 0 }),
                );
            });
        });

        describe("as the number of active videos changes", () => {
            // consumers that keep track of being paused and closed, as mediasoup's do
            const createTrackingReceiveTransport = () => {
                const consumers: Record<string, any> = {};
                const transport = {
                    closed: false,
                    consume: jest.fn(async (options: any) => {
                        const closeListeners: (() => void)[] = [];
                        const consumer: any = {
                            id: options.id,
                            kind: "video",
                            track: { id: `track-${options.id}` },
                            appData: options.appData,
                            _appData: { source: "webcam" },
                            _rtpParameters: { encodings: [{ scalabilityMode: "L3T2" }] },
                            _paused: false,
                            _closed: false,
                            pause: jest.fn(() => (consumer._paused = true)),
                            resume: jest.fn(() => (consumer._paused = false)),
                            observer: { once: (_event: string, listener: () => void) => closeListeners.push(listener) },
                            close: () => {
                                consumer._closed = true;
                                closeListeners.forEach((listener) => listener());
                            },
                        };
                        consumers[options.id] = consumer;
                        return consumer;
                    }),
                };
                return { transport, consumers };
            };

            let message: jest.Mock;
            let consumers: Record<string, any>;
            let transport: ReturnType<typeof createTrackingReceiveTransport>["transport"];

            const addVideo = async (clientId: string, { accept = true } = {}) => {
                await rtcManager._onConsumerReady(consumerOptions(`consumer-${clientId}`, clientId));
                if (accept) rtcManager.acceptNewStream({ streamId: clientId, clientId });
            };
            const lastLayerOf = (consumerId: string) =>
                message.mock.calls
                    .filter(
                        ([method, data]) =>
                            method === "setConsumersPreferredLayers" && data.consumerIds[0] === consumerId,
                    )
                    .pop()?.[1].spatialLayer;

            beforeEach(async () => {
                rtcManager._features.uncappedSingleRemoteVideoOn = true;
                ({ message } = sfu.connection);
                await joinRoomWith([]);
                ({ transport, consumers } = createTrackingReceiveTransport());
                rtcManager._receiveTransport = transport as any;

                // a small tile, but the only video: uncapped
                await addVideo("client-a");
                const { webcamStream } = rtcManager._getOrCreateClientState("client-a");
                rtcManager.updateStreamResolution(webcamStream!.id, null, { width: 200, height: 200 });
                expect(lastLayerOf("consumer-client-a")).toBe(2);
            });

            it("re-applies the layers when the app accepts another video", async () => {
                await addVideo("client-b", { accept: false });
                // not accepted yet, so still paused and not an active video
                expect(lastLayerOf("consumer-client-a")).toBe(2);

                rtcManager.acceptNewStream({ streamId: "client-b", clientId: "client-b" });

                expect(lastLayerOf("consumer-client-a")).toBe(0);
            });

            it("re-applies the layers when the SFU pauses and resumes another video", async () => {
                await addVideo("client-b");
                expect(lastLayerOf("consumer-client-a")).toBe(0);

                rtcManager._onConsumerPaused({ consumerId: "consumer-client-b" });
                expect(lastLayerOf("consumer-client-a")).toBe(2);

                rtcManager._onConsumerResumed({ consumerId: "consumer-client-b" });
                expect(lastLayerOf("consumer-client-a")).toBe(0);
            });

            it("re-applies the layers when another video closes", async () => {
                await addVideo("client-b");
                expect(lastLayerOf("consumer-client-a")).toBe(0);

                consumers["consumer-client-b"].close();

                expect(lastLayerOf("consumer-client-a")).toBe(2);
            });

            it("doesn't re-apply the layers while the whole receive transport is closing", async () => {
                await addVideo("client-b");
                message.mockClear();

                transport.closed = true;
                consumers["consumer-client-b"].close();

                expect(message).not.toHaveBeenCalled();
            });
        });
    });

    describe("disconnectAll", () => {
        it("closes the VegaQualityMonitor connection", () => {
            jest.spyOn(rtcManager._qualityMonitor, "close");

            rtcManager.disconnectAll();

            expect(rtcManager._qualityMonitor.close).toHaveBeenCalled();
        });
    });
});
