import * as localMediaSlice from "../../slices/localMedia";
import { doAppStart, doAppStop, initialState as appInitialState, InitialMuteStates } from "../../slices/app";
import { signalEvents } from "../../slices/signalConnection/actions";
import { ServerSocket } from "@whereby.com/media";
import { deviceIdentified, socketConnected } from "../../slices/signalConnection";
import { createStore, mockRtcManager, mockServerSocket, mockServices, mockSignalEmit } from "../store.setup";
import { audioDevice, createLiveTrack, videoDevice, waitForSetDevice, waitForSwitch } from "../localMedia.setup";
import { diff } from "deep-object-diff";
import { PayloadAction } from "@reduxjs/toolkit";

import MockMediaStream from "../../../__mocks__/MediaStream";
import MockMediaStreamTrack from "../../../__mocks__/MediaStreamTrack";
import mockMediaDevices from "../../../__mocks__/mediaDevices";
import { RootState } from "../../store";
import { randomString } from "../../../__mocks__/appMocks";
import { rtcStats } from "@whereby.com/media";

Object.defineProperty(window, "MediaStream", {
    writable: true,
    value: MockMediaStream,
});

Object.defineProperty(window, "MediaStreamTrack", {
    writable: true,
    value: MockMediaStreamTrack,
});

Object.defineProperty(navigator, "mediaDevices", {
    writable: true,
    value: mockMediaDevices,
});

const mockedEnumerateDevices = jest.mocked(navigator.mediaDevices.enumerateDevices);
const mockedGetUserMedia = jest.mocked(navigator.mediaDevices.getUserMedia);

const addedCamera = { ...videoDevice, deviceId: "addedVideoDeviceId", label: "Added camera" };
const addedMic = { ...audioDevice, deviceId: "addedAudioDeviceId", label: "Added microphone" };

const createLiveStream = () =>
    new MockMediaStream([
        createLiveTrack("audio", audioDevice.deviceId),
        createLiveTrack("video", videoDevice.deviceId),
    ]);

const waitForToggleCamera = (store: ReturnType<typeof createStore>) =>
    new Promise<void>((resolve) => {
        if (!store.getState().localMedia.isTogglingCamera) {
            return resolve();
        }
        const unsubscribe = store.subscribe(() => {
            if (!store.getState().localMedia.isTogglingCamera) {
                unsubscribe();
                resolve();
            }
        });
    });

// The next getUserMedia stays pending until resolve() is called with the stream it should return
const holdGetUserMedia = () => {
    let resolveStream: (stream: MediaStream) => void = () => {};
    const called = new Promise<void>((markCalled) => {
        mockedGetUserMedia.mockImplementationOnce(() => {
            markCalled();
            return new Promise<MediaStream>((resolve) => {
                resolveStream = resolve;
            });
        });
    });
    return { called, resolve: (stream: MediaStream) => resolveStream(stream) };
};

const videoModeChanges: [string, () => PayloadAction<{ enabled?: boolean }>, MediaTrackConstraints][] = [
    ["HD mode", () => localMediaSlice.toggleHdModeEnabled({ enabled: false }), { height: 360 }],
    ["low data mode", () => localMediaSlice.toggleLowDataModeEnabled({ enabled: true }), { height: 360 }],
    ["widescreen mode", () => localMediaSlice.toggleWidescreenModeEnabled({ enabled: false }), { aspectRatio: 4 / 3 }],
];

const startedLocalMedia = ({
    stream,
    devices,
    ...overrides
}: {
    stream: MediaStream;
    devices: MediaDeviceInfo[];
} & Partial<RootState["localMedia"]>): Partial<RootState> => ({
    localMedia: {
        busyDeviceIds: [],
        currentCameraDeviceId: videoDevice.deviceId,
        currentMicrophoneDeviceId: audioDevice.deviceId,
        cameraEnabled: true,
        devices,
        hdMode: true,
        isSettingCameraDevice: false,
        isSettingMicrophoneDevice: false,
        isSettingSpeakerDevice: false,
        isSwitchingStream: false,
        isTogglingCamera: false,
        lowDataMode: false,
        microphoneEnabled: true,
        status: "started",
        stream,
        widescreenMode: true,
        ...overrides,
    },
});

describe("actions", () => {
    describe("doStartLocalMedia", () => {
        describe("when passed existing stream", () => {
            let existingStream: MediaStream;

            beforeEach(() => {
                existingStream = new MockMediaStream([createLiveTrack("audio", audioDevice.deviceId)]);
            });

            it("should NOT call getUserMedia", async () => {
                const store = createStore();

                await store.dispatch(localMediaSlice.doStartLocalMedia(existingStream));

                expect(mockedGetUserMedia).not.toHaveBeenCalled();
            });

            it("should resolve with existing stream", async () => {
                const store = createStore();

                const before = store.getState().localMedia;

                await store.dispatch(localMediaSlice.doStartLocalMedia(existingStream));

                const after = store.getState().localMedia;

                expect(diff(before, after)).toEqual({
                    status: "started",
                    stream: existingStream,
                    onDeviceChange: expect.any(Function),
                    microphoneEnabled: true,
                    currentMicrophoneDeviceId: audioDevice.deviceId,
                    devices: {
                        0: expect.objectContaining({ deviceId: audioDevice.deviceId }),
                        1: expect.objectContaining({ deviceId: videoDevice.deviceId }),
                    },
                });
            });
        });

        describe("when passed localMediaOptions", () => {
            beforeEach(() => {
                mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, videoDevice]);
            });

            it("should call getUserMedia for audio and video", async () => {
                mockedGetUserMedia.mockResolvedValueOnce(
                    new MockMediaStream([
                        createLiveTrack("audio", audioDevice.deviceId),
                        createLiveTrack("video", videoDevice.deviceId),
                    ]),
                );
                const store = createStore();

                await store.dispatch(localMediaSlice.doStartLocalMedia({ audio: true, video: true }));

                expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
                expect(mockedGetUserMedia).toHaveBeenCalledWith({
                    audio: expect.any(Object),
                    video: expect.any(Object),
                });
            });

            it("should NOT call getUserMedia for audio when started without audio", async () => {
                mockedGetUserMedia.mockResolvedValueOnce(
                    new MockMediaStream([createLiveTrack("video", videoDevice.deviceId)]),
                );
                const store = createStore();

                await store.dispatch(localMediaSlice.doStartLocalMedia({ audio: false, video: true }));

                expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
                expect(mockedGetUserMedia).toHaveBeenCalledWith({ video: expect.any(Object) });
            });

            describe("when getUserMedia succeeds", () => {
                let newStream: MediaStream;

                beforeEach(() => {
                    newStream = new MockMediaStream([
                        createLiveTrack("audio", audioDevice.deviceId),
                        createLiveTrack("video", videoDevice.deviceId),
                    ]);
                    mockedGetUserMedia.mockResolvedValueOnce(newStream);
                });

                it("should update state", async () => {
                    const store = createStore();

                    const before = store.getState().localMedia;

                    await store.dispatch(localMediaSlice.doStartLocalMedia({ audio: true, video: true }));

                    const after = store.getState().localMedia;

                    expect(diff(before, after)).toEqual({
                        status: "started",
                        stream: newStream,
                        devices: expect.any(Object),
                        options: { audio: true, video: true },
                        onDeviceChange: expect.any(Function),
                        cameraEnabled: true,
                        microphoneEnabled: true,
                        currentCameraDeviceId: videoDevice.deviceId,
                        currentMicrophoneDeviceId: audioDevice.deviceId,
                    });
                });
            });
        });
    });

    describe("doStopLocalMedia", () => {
        describe("when existing stream", () => {
            let audioTrack: MediaStreamTrack;
            let videoTrack: MediaStreamTrack;
            let initialState: Partial<RootState>;

            beforeEach(() => {
                audioTrack = new MockMediaStreamTrack("audio");
                videoTrack = new MockMediaStreamTrack("video");

                initialState = {
                    localMedia: {
                        busyDeviceIds: [],
                        cameraEnabled: true,
                        devices: [],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream: new MockMediaStream([audioTrack, videoTrack]),
                        widescreenMode: true,
                    },
                };
            });

            it("should stop all tracks in existing stream", () => {
                const store = createStore({ initialState });

                store.dispatch(localMediaSlice.doStopLocalMedia());

                expect(audioTrack.stop).toHaveBeenCalled();
                expect(videoTrack.stop).toHaveBeenCalled();
            });

            it('should update state to "stopped"', () => {
                const store = createStore({ initialState });

                const before = store.getState().localMedia;

                store.dispatch(localMediaSlice.doStopLocalMedia());

                const after = store.getState().localMedia;

                expect(diff(before, after)).toEqual({
                    status: "stopped",
                    stream: undefined,
                });
            });

            it("should stop all tracks when the local client is kicked", () => {
                const store = createStore({
                    withSignalConnection: true,
                    connectToRoom: true,
                    initialState: {
                        ...initialState,
                        localMedia: {
                            ...initialState.localMedia!,
                            options: { audio: true, video: true },
                        },
                        app: { ...appInitialState, isActive: true },
                    },
                });

                store.dispatch(signalEvents.clientKicked({ clientId: "self-client-id" }));

                expect(audioTrack.stop).toHaveBeenCalled();
                expect(videoTrack.stop).toHaveBeenCalled();
                expect(store.getState().localMedia.status).toEqual("stopped");
            });
        });
    });

    describe("doToggleCamera", () => {
        describe("when camera is enabled", () => {
            let audioTrack: MediaStreamTrack;
            let initialState: Partial<RootState>;
            let localStream: MediaStream;

            beforeEach(() => {
                audioTrack = new MockMediaStreamTrack("audio");
                localStream = new MockMediaStream([audioTrack]);

                initialState = {
                    localMedia: {
                        busyDeviceIds: [],
                        cameraEnabled: true,
                        devices: [audioDevice, videoDevice],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream: localStream,
                        widescreenMode: true,
                    },
                };
            });

            it("should get new track and add it to existing stream", async () => {
                const videoTrack = new MockMediaStreamTrack("video");
                mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([videoTrack]));
                const store = createStore({ initialState });

                await store.dispatch(localMediaSlice.doToggleCamera());

                expect(mockedGetUserMedia).toHaveBeenCalledWith({ video: expect.any(Object) });
                expect(localStream.getVideoTracks()).toEqual([videoTrack]);
                expect(localStream.getAudioTracks()).toEqual([audioTrack]);
            });

            it("should hand the new video track to the rtc manager and resume video", async () => {
                const store = createStore({ withRtcManager: true, initialState });
                const videoTrack = new MockMediaStreamTrack("video");
                mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([videoTrack]));

                await store.dispatch(localMediaSlice.doToggleCamera());

                expect(mockRtcManager.replaceTrack).toHaveBeenCalledWith(null, videoTrack);
                expect(mockRtcManager.stopOrResumeVideo).toHaveBeenCalledWith({ enable: true });
            });
        });

        describe("when camera is disabled", () => {
            let audioTrack: MediaStreamTrack;
            let videoTrack: MediaStreamTrack;
            let initialState: Partial<RootState>;
            let localStream: MediaStream;

            beforeEach(() => {
                audioTrack = new MockMediaStreamTrack("audio");
                videoTrack = new MockMediaStreamTrack("video");
                localStream = new MockMediaStream([audioTrack, videoTrack]);

                initialState = {
                    localMedia: {
                        busyDeviceIds: [],
                        cameraEnabled: false,
                        devices: [],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream: localStream,
                        widescreenMode: true,
                    },
                };
            });

            it("should disable video track", () => {
                const store = createStore({ initialState });

                store.dispatch(localMediaSlice.doToggleCamera());

                expect(videoTrack.enabled).toBe(false);
            });

            it("should stop video track", async () => {
                const store = createStore({ initialState });

                store.dispatch(localMediaSlice.doToggleCamera());

                expect(videoTrack.stop).toHaveBeenCalled();
            });

            it("should remove video track from stream", () => {
                const store = createStore({ initialState });

                store.dispatch(localMediaSlice.doToggleCamera());

                expect(localStream.getVideoTracks()).toHaveLength(0);
            });

            it("should pause video in the rtc manager", async () => {
                const store = createStore({ withRtcManager: true, initialState });

                await store.dispatch(localMediaSlice.doToggleCamera());

                expect(mockRtcManager.replaceTrack).not.toHaveBeenCalled();
                expect(mockRtcManager.stopOrResumeVideo).toHaveBeenCalledWith({ enable: false });
            });
        });
    });

    describe("toggleMicrophoneEnabled", () => {
        it("should pause audio in the rtc manager on mute", () => {
            const stream = new MockMediaStream([new MockMediaStreamTrack("audio")]);
            const store = createStore({
                withRtcManager: true,
                initialState: startedLocalMedia({ stream, devices: [audioDevice] }),
            });

            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: false }));

            expect(mockRtcManager.stopOrResumeAudio).toHaveBeenCalledWith({ enable: false });
        });

        it("should resume audio in the rtc manager on unmute", () => {
            const stream = new MockMediaStream([new MockMediaStreamTrack("audio")]);
            const store = createStore({
                withRtcManager: true,
                initialState: startedLocalMedia({ stream, devices: [audioDevice], microphoneEnabled: false }),
            });

            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: true }));

            expect(mockRtcManager.stopOrResumeAudio).toHaveBeenCalledWith({ enable: true });
        });

        it("should get a new microphone on unmute when the one under the audio effect has ended", async () => {
            const endedMic = createLiveTrack("audio", audioDevice.deviceId);
            endedMic.readyState = "ended";
            const effectTrack = createLiveTrack("audio", "");
            const newMic = createLiveTrack("audio", audioDevice.deviceId);
            const stream = new MockMediaStream([effectTrack, createLiveTrack("video", videoDevice.deviceId)]);
            const store = createStore({
                initialState: startedLocalMedia({
                    stream,
                    devices: [audioDevice, videoDevice],
                    microphoneEnabled: false,
                    beforeEffectTracks: { audio: endedMic },
                }),
            });
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([newMic]));

            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: true }));
            await waitForSwitch(store);

            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(stream.getAudioTracks()).toEqual([newMic]);
        });
    });

    describe("toggleHdModeEnabled", () => {
        describe("when video hd mode is disabled", () => {
            let initialState: Partial<RootState>;
            beforeEach(() => {
                initialState = {
                    localMedia: {
                        busyDeviceIds: [],
                        cameraEnabled: true,
                        currentCameraDeviceId: videoDevice.deviceId,
                        currentMicrophoneDeviceId: audioDevice.deviceId,
                        devices: [audioDevice, videoDevice],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream: new MockMediaStream(),
                        widescreenMode: true,
                    },
                };
            });

            it("should ask getUserMedia for SD video", () => {
                mockedGetUserMedia.mockResolvedValueOnce(
                    new MockMediaStream([
                        createLiveTrack("audio", audioDevice.deviceId),
                        createLiveTrack("video", videoDevice.deviceId),
                    ]),
                );
                const store = createStore({ initialState });

                store.dispatch(localMediaSlice.toggleHdModeEnabled({ enabled: false }));

                expect(mockedGetUserMedia).toHaveBeenCalledWith(
                    expect.objectContaining({ video: expect.objectContaining({ height: 360 }) }),
                );
            });
        });
    });

    describe("toggleLowDataModeEnabled", () => {
        describe("when low data mode is enabled", () => {
            let initialState: Partial<RootState>;
            beforeEach(() => {
                initialState = {
                    localMedia: {
                        busyDeviceIds: [],
                        cameraEnabled: true,
                        currentCameraDeviceId: videoDevice.deviceId,
                        currentMicrophoneDeviceId: audioDevice.deviceId,
                        devices: [audioDevice, videoDevice],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream: new MockMediaStream(),
                        widescreenMode: true,
                    },
                };
            });

            it("should ask getUserMedia for low data video", () => {
                mockedGetUserMedia.mockResolvedValueOnce(
                    new MockMediaStream([
                        createLiveTrack("audio", audioDevice.deviceId),
                        createLiveTrack("video", videoDevice.deviceId),
                    ]),
                );
                const store = createStore({ initialState });

                store.dispatch(localMediaSlice.toggleLowDataModeEnabled({ enabled: true }));

                expect(mockedGetUserMedia).toHaveBeenCalledWith(
                    expect.objectContaining({ video: expect.objectContaining({ height: 360 }) }),
                );
            });
        });
    });

    describe("toggleWidescreenModeEnabled", () => {
        describe("when video widescreen mode is disabled", () => {
            let initialState: Partial<RootState>;
            beforeEach(() => {
                initialState = {
                    localMedia: {
                        busyDeviceIds: [],
                        cameraEnabled: true,
                        currentCameraDeviceId: videoDevice.deviceId,
                        currentMicrophoneDeviceId: audioDevice.deviceId,
                        devices: [audioDevice, videoDevice],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream: new MockMediaStream(),
                        widescreenMode: true,
                    },
                };
            });

            it("should ask getUserMedia for 4:3 video", () => {
                mockedGetUserMedia.mockResolvedValueOnce(
                    new MockMediaStream([
                        createLiveTrack("audio", audioDevice.deviceId),
                        createLiveTrack("video", videoDevice.deviceId),
                    ]),
                );
                const store = createStore({ initialState });

                store.dispatch(localMediaSlice.toggleWidescreenModeEnabled({ enabled: false }));

                expect(mockedGetUserMedia).toHaveBeenCalledWith(
                    expect.objectContaining({ video: expect.objectContaining({ aspectRatio: 4 / 3 }) }),
                );
            });
        });
    });

    describe("video modes", () => {
        it.each(videoModeChanges)("should not ask for the microphone when %s changes", async (_name, modeChange) => {
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices: [audioDevice, videoDevice] }),
            });
            mockedGetUserMedia.mockResolvedValueOnce(
                new MockMediaStream([createLiveTrack("video", videoDevice.deviceId)]),
            );

            store.dispatch(modeChange());
            await waitForSwitch(store);

            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(mockedGetUserMedia).toHaveBeenCalledWith({ video: expect.any(Object) });
        });

        it.each([
            ["HD mode", "video-mode"],
            ["low data mode", "low-data"],
            ["widescreen mode", "video-mode"],
        ])("should send the %s change as the cause of the switch", async (name, cause) => {
            const modeChange = videoModeChanges.find(([modeName]) => modeName === name)![1];
            const sendEvent = jest.spyOn(rtcStats, "sendEvent").mockImplementation(() => undefined);
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices: [audioDevice, videoDevice] }),
            });
            mockedGetUserMedia.mockResolvedValueOnce(
                new MockMediaStream([createLiveTrack("video", videoDevice.deviceId)]),
            );

            store.dispatch(modeChange());
            await waitForSwitch(store);

            expect(sendEvent).toHaveBeenCalledWith("localStreamSwitched", {
                ok: true,
                cause,
                _time: expect.any(Number),
            });
        });

        it("should drop the camera when it's turned off during a video mode switch", async () => {
            const switchedTrack = createLiveTrack("video", videoDevice.deviceId);
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                withRtcManager: true,
                initialState: startedLocalMedia({ stream, devices: [audioDevice, videoDevice] }),
            });
            const getUserMedia = holdGetUserMedia();

            store.dispatch(localMediaSlice.toggleLowDataModeEnabled({ enabled: true }));
            await getUserMedia.called;
            store.dispatch(localMediaSlice.toggleCameraEnabled({ enabled: false }));
            await waitForToggleCamera(store);
            getUserMedia.resolve(new MockMediaStream([switchedTrack]));
            await waitForSwitch(store);

            expect(stream.getVideoTracks()).toEqual([]);
            expect(switchedTrack.stop).toHaveBeenCalled();
            expect(mockRtcManager.replaceTrack).not.toHaveBeenCalledWith(expect.anything(), switchedTrack);
        });
    });

    describe("doUpdateDeviceList", () => {
        it("should switch to another camera if the current camera is unplugged", async () => {
            const dev1 = {
                deviceId: "dev1",
                kind: "videoinput" as const,
                label: randomString("label"),
                groupId: randomString("groupId"),
                toJSON: () => ({}),
            };
            const dev2 = {
                deviceId: "dev2",
                kind: "videoinput" as const,
                label: randomString("label"),
                groupId: randomString("groupId"),
                toJSON: () => ({}),
            };

            const unpluggedTrack = createLiveTrack("video", dev2.deviceId);
            const newTrack = new MockMediaStreamTrack("video");
            const stream = new MockMediaStream([unpluggedTrack]);
            const store = createStore({
                initialState: {
                    localMedia: {
                        busyDeviceIds: [],
                        currentCameraDeviceId: dev2.deviceId,
                        cameraEnabled: true,
                        devices: [dev1, dev2],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream,
                        widescreenMode: true,
                    },
                },
            });
            mockedEnumerateDevices.mockResolvedValueOnce([dev1]);
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([newTrack]));

            await store.dispatch(localMediaSlice.doUpdateDeviceList());
            await waitForSwitch(store);

            const constraints = mockedGetUserMedia.mock.calls[0][0];
            expect(constraints).not.toHaveProperty("audio");
            expect(constraints?.video).not.toHaveProperty("deviceId");
            expect(stream.getVideoTracks()).toEqual([newTrack]);
            expect(store.getState().localMedia.devices).toEqual([dev1]);
        });

        it("should not start a second getUserMedia while a switch is running", async () => {
            const otherCamera = { ...videoDevice, deviceId: "otherVideoDeviceId", label: "Other camera" };
            const store = createStore({
                initialState: {
                    localMedia: {
                        busyDeviceIds: [],
                        currentCameraDeviceId: otherCamera.deviceId,
                        currentMicrophoneDeviceId: audioDevice.deviceId,
                        cameraEnabled: true,
                        devices: [audioDevice, videoDevice, otherCamera],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream: new MockMediaStream([
                            createLiveTrack("audio", audioDevice.deviceId),
                            createLiveTrack("video", otherCamera.deviceId),
                        ]),
                        widescreenMode: true,
                    },
                },
            });
            mockedGetUserMedia.mockReturnValueOnce(new Promise<MediaStream>(() => {}));
            store.dispatch(localMediaSlice.doSwitchLocalStream({ videoId: videoDevice.deviceId }));
            mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, videoDevice]);

            await store.dispatch(localMediaSlice.doUpdateDeviceList());

            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
        });

        it("should not start a second getUserMedia when a switch starts while devices are read", async () => {
            const otherCamera = { ...videoDevice, deviceId: "otherVideoDeviceId", label: "Other camera" };
            const store = createStore({
                initialState: {
                    localMedia: {
                        busyDeviceIds: [],
                        currentCameraDeviceId: otherCamera.deviceId,
                        currentMicrophoneDeviceId: audioDevice.deviceId,
                        cameraEnabled: true,
                        devices: [audioDevice, videoDevice, otherCamera],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream: new MockMediaStream([
                            createLiveTrack("audio", audioDevice.deviceId),
                            createLiveTrack("video", otherCamera.deviceId),
                        ]),
                        widescreenMode: true,
                    },
                },
            });
            let resolveDevices: (devices: MediaDeviceInfo[]) => void = () => {};
            mockedEnumerateDevices.mockReturnValueOnce(new Promise((resolve) => (resolveDevices = resolve)));
            mockedGetUserMedia.mockReturnValueOnce(new Promise<MediaStream>(() => {}));
            const updatingDeviceList = store.dispatch(localMediaSlice.doUpdateDeviceList());

            store.dispatch(localMediaSlice.doSwitchLocalStream({ videoId: videoDevice.deviceId }));
            resolveDevices([audioDevice, videoDevice]);
            await updatingDeviceList;

            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
        });

        it("should not start getUserMedia when the mic track has ended", async () => {
            const endedMic = createLiveTrack("audio", audioDevice.deviceId);
            endedMic.readyState = "ended";
            const stream = new MockMediaStream([endedMic, createLiveTrack("video", videoDevice.deviceId)]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices: [audioDevice, videoDevice] }),
            });
            mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, videoDevice]);

            await store.dispatch(localMediaSlice.doUpdateDeviceList());

            expect(mockedGetUserMedia).not.toHaveBeenCalled();
        });

        it("should not ask for a microphone when the muted one is unplugged", async () => {
            const otherMic = { ...audioDevice, deviceId: "otherAudioDeviceId", label: "Other microphone" };
            const endedMic = createLiveTrack("audio", audioDevice.deviceId);
            endedMic.readyState = "ended";
            const stream = new MockMediaStream([endedMic, createLiveTrack("video", videoDevice.deviceId)]);
            const store = createStore({
                initialState: startedLocalMedia({
                    stream,
                    devices: [audioDevice, otherMic, videoDevice],
                    microphoneEnabled: false,
                }),
            });
            mockedEnumerateDevices.mockResolvedValueOnce([otherMic, videoDevice]);

            await store.dispatch(localMediaSlice.doUpdateDeviceList());

            expect(mockedGetUserMedia).not.toHaveBeenCalled();
        });

        it("should switch to an added camera before joining", async () => {
            const newTrack = createLiveTrack("video", addedCamera.deviceId);
            const stream = createLiveStream();
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices: [audioDevice, videoDevice] }),
            });
            mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, videoDevice, addedCamera]);
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([newTrack]));

            await store.dispatch(localMediaSlice.doUpdateDeviceList());
            await waitForSwitch(store);

            expect(stream.getVideoTracks()).toEqual([newTrack]);
        });

        it("should not switch to an added camera once joined", async () => {
            const store = createStore({
                initialState: startedLocalMedia({ stream: createLiveStream(), devices: [audioDevice, videoDevice] }),
                connectToRoom: true,
            });
            mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, videoDevice, addedCamera]);

            await store.dispatch(localMediaSlice.doUpdateDeviceList());

            expect(mockedGetUserMedia).not.toHaveBeenCalled();
            expect(store.getState().localMedia.currentCameraDeviceId).toBe(videoDevice.deviceId);
        });

        it("should not switch to an added microphone once joined", async () => {
            const store = createStore({
                initialState: startedLocalMedia({ stream: createLiveStream(), devices: [audioDevice, videoDevice] }),
                connectToRoom: true,
            });
            mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, addedMic, videoDevice]);

            await store.dispatch(localMediaSlice.doUpdateDeviceList());

            expect(mockedGetUserMedia).not.toHaveBeenCalled();
            expect(store.getState().localMedia.currentMicrophoneDeviceId).toBe(audioDevice.deviceId);
        });

        it("should not switch to an added camera while rejoining", async () => {
            const store = createStore({
                initialState: {
                    ...startedLocalMedia({ stream: createLiveStream(), devices: [audioDevice, videoDevice] }),
                    roomConnection: {
                        session: null,
                        status: "reconnecting",
                        error: null,
                        knockResponse: null,
                        knockResponses: [],
                        isRejoining: true,
                        kickReason: null,
                    },
                },
            });
            mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, videoDevice, addedCamera]);

            await store.dispatch(localMediaSlice.doUpdateDeviceList());

            expect(mockedGetUserMedia).not.toHaveBeenCalled();
            expect(store.getState().localMedia.currentCameraDeviceId).toBe(videoDevice.deviceId);
        });
    });

    describe("device picks", () => {
        it("should get the picked camera", async () => {
            const otherCamera = { ...videoDevice, deviceId: "otherVideoDeviceId", label: "Other camera" };
            const pickedTrack = createLiveTrack("video", otherCamera.deviceId);
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices: [audioDevice, videoDevice, otherCamera] }),
            });
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([pickedTrack]));

            store.dispatch(localMediaSlice.setCurrentCameraDeviceId({ deviceId: otherCamera.deviceId }));
            await waitForSetDevice(store);

            const constraints = mockedGetUserMedia.mock.calls[0][0];
            expect(constraints).not.toHaveProperty("audio");
            expect(constraints?.video).toEqual(expect.objectContaining({ deviceId: { exact: otherCamera.deviceId } }));
            expect(stream.getVideoTracks()).toEqual([pickedTrack]);
            expect(store.getState().localMedia.currentCameraDeviceId).toBe(otherCamera.deviceId);
        });

        it("should get the picked microphone", async () => {
            const otherMic = { ...audioDevice, deviceId: "otherAudioDeviceId", label: "Other microphone" };
            const pickedTrack = createLiveTrack("audio", otherMic.deviceId);
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices: [audioDevice, otherMic, videoDevice] }),
            });
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([pickedTrack]));

            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: otherMic.deviceId }));
            await waitForSetDevice(store);

            const constraints = mockedGetUserMedia.mock.calls[0][0];
            expect(constraints).not.toHaveProperty("video");
            expect(constraints?.audio).toEqual(expect.objectContaining({ deviceId: { exact: otherMic.deviceId } }));
            expect(stream.getAudioTracks()).toEqual([pickedTrack]);
            expect(store.getState().localMedia.currentMicrophoneDeviceId).toBe(otherMic.deviceId);
        });

        it("should apply microphone mute when muted during a pick", async () => {
            const otherMic = { ...audioDevice, deviceId: "otherAudioDeviceId", label: "Other microphone" };
            const pickedTrack = createLiveTrack("audio", otherMic.deviceId);
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices: [audioDevice, otherMic, videoDevice] }),
            });
            const getUserMedia = holdGetUserMedia();

            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: otherMic.deviceId }));
            await getUserMedia.called;
            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: false }));
            getUserMedia.resolve(new MockMediaStream([pickedTrack]));
            await waitForSetDevice(store);

            expect(stream.getAudioTracks()).toEqual([pickedTrack]);
            expect(pickedTrack.enabled).toBe(false);
        });

        it("should show the camera we got when the pick lands on another one", async () => {
            const otherCamera = { ...videoDevice, deviceId: "otherVideoDeviceId", label: "Other camera" };
            const thirdCamera = { ...videoDevice, deviceId: "thirdVideoDeviceId", label: "Third camera" };
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({
                    stream,
                    devices: [audioDevice, videoDevice, otherCamera, thirdCamera],
                }),
            });
            mockedGetUserMedia.mockResolvedValueOnce(
                new MockMediaStream([createLiveTrack("video", thirdCamera.deviceId)]),
            );

            store.dispatch(localMediaSlice.setCurrentCameraDeviceId({ deviceId: otherCamera.deviceId }));
            await waitForSetDevice(store);

            expect(store.getState().localMedia.currentCameraDeviceId).toBe(thirdCamera.deviceId);
        });

        it("should get a picked microphone on unmute when started without one", async () => {
            const pickedTrack = createLiveTrack("audio", audioDevice.deviceId);
            const stream = new MockMediaStream([createLiveTrack("video", videoDevice.deviceId)]);
            const store = createStore({
                initialState: startedLocalMedia({
                    stream,
                    devices: [audioDevice, videoDevice],
                    currentMicrophoneDeviceId: undefined,
                    microphoneEnabled: false,
                }),
            });
            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: audioDevice.deviceId }));
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([pickedTrack]));

            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: true }));
            await waitForSwitch(store);

            const constraints = mockedGetUserMedia.mock.calls[0][0];
            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(constraints?.audio).toEqual(expect.objectContaining({ deviceId: { exact: audioDevice.deviceId } }));
            expect(stream.getAudioTracks()).toEqual([pickedTrack]);
        });

        it("should hand a picked microphone to the rtc manager on unmute when started without one", async () => {
            const pickedTrack = createLiveTrack("audio", audioDevice.deviceId);
            const stream = new MockMediaStream([createLiveTrack("video", videoDevice.deviceId)]);
            const store = createStore({
                withRtcManager: true,
                initialState: startedLocalMedia({
                    stream,
                    devices: [audioDevice, videoDevice],
                    currentMicrophoneDeviceId: undefined,
                    microphoneEnabled: false,
                }),
            });
            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: audioDevice.deviceId }));
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([pickedTrack]));

            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: true }));
            await waitForSwitch(store);

            expect(mockRtcManager.replaceTrack).toHaveBeenCalledTimes(1);
            expect(mockRtcManager.replaceTrack).toHaveBeenCalledWith(null, pickedTrack);
        });

        it("should hand a picked camera to the rtc manager when there was no camera track", async () => {
            const pickedTrack = createLiveTrack("video", videoDevice.deviceId);
            const stream = new MockMediaStream([createLiveTrack("audio", audioDevice.deviceId)]);
            const store = createStore({
                withRtcManager: true,
                initialState: startedLocalMedia({
                    stream,
                    devices: [audioDevice, videoDevice],
                    currentCameraDeviceId: undefined,
                }),
            });
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([pickedTrack]));

            store.dispatch(localMediaSlice.setCurrentCameraDeviceId({ deviceId: videoDevice.deviceId }));
            await waitForSetDevice(store);

            expect(mockRtcManager.replaceTrack).toHaveBeenCalledTimes(1);
            expect(mockRtcManager.replaceTrack).toHaveBeenCalledWith(null, pickedTrack);
        });

        it("should show the camera we hold after a failed pick", async () => {
            const otherCamera = { ...videoDevice, deviceId: "otherVideoDeviceId", label: "Other camera" };
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices: [audioDevice, videoDevice, otherCamera] }),
            });
            mockedGetUserMedia.mockRejectedValueOnce(new DOMException("Requested device not found", "NotFoundError"));

            store.dispatch(localMediaSlice.setCurrentCameraDeviceId({ deviceId: otherCamera.deviceId }));
            await waitForSetDevice(store);

            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(store.getState().localMedia.currentCameraDeviceId).toBe(videoDevice.deviceId);
        });
    });

    describe("camera off", () => {
        const ourCamera = { ...videoDevice, deviceId: "ourVideoDeviceId", label: "Our camera" };
        const otherMic = { ...audioDevice, deviceId: "otherAudioDeviceId", label: "Other microphone" };
        const devices = [audioDevice, otherMic, videoDevice, ourCamera];

        const createStoreWithCameraOff = async () => {
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", ourCamera.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices, currentCameraDeviceId: ourCamera.deviceId }),
            });
            store.dispatch(localMediaSlice.toggleCameraEnabled({ enabled: false }));
            await waitForToggleCamera(store);
            return store;
        };

        const turnCameraOn = async (store: ReturnType<typeof createStore>, deviceId: string) => {
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([createLiveTrack("video", deviceId)]));
            store.dispatch(localMediaSlice.toggleCameraEnabled({ enabled: true }));
            await waitForToggleCamera(store);
        };

        it.each<[string, (store: ReturnType<typeof createStore>) => Promise<void>]>([
            [
                "a camera is plugged in",
                async (store) => {
                    const pluggedInCamera = { ...videoDevice, deviceId: "pluggedInVideoDeviceId", label: "New camera" };
                    mockedEnumerateDevices.mockResolvedValueOnce([...devices, pluggedInCamera]);
                    await store.dispatch(localMediaSlice.doUpdateDeviceList());
                },
            ],
            [
                "a microphone is picked",
                async (store) => {
                    mockedGetUserMedia.mockResolvedValueOnce(
                        new MockMediaStream([createLiveTrack("audio", otherMic.deviceId)]),
                    );
                    store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: otherMic.deviceId }));
                    await waitForSetDevice(store);
                },
            ],
        ])("should remember the camera when %s while off", async (_name, trigger) => {
            const store = await createStoreWithCameraOff();
            await trigger(store);
            const cameraWhileOff = store.getState().localMedia.currentCameraDeviceId;
            mockedGetUserMedia.mockClear();

            await turnCameraOn(store, ourCamera.deviceId);

            const constraints = mockedGetUserMedia.mock.calls[0]?.[0];
            expect(cameraWhileOff).toBe(ourCamera.deviceId);
            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(constraints?.video).toEqual(expect.objectContaining({ deviceId: { exact: ourCamera.deviceId } }));
        });

        it("should remember a camera picked while off", async () => {
            const store = await createStoreWithCameraOff();
            store.dispatch(localMediaSlice.setCurrentCameraDeviceId({ deviceId: videoDevice.deviceId }));
            await waitForSetDevice(store);
            mockedGetUserMedia.mockClear();

            await turnCameraOn(store, videoDevice.deviceId);

            const constraints = mockedGetUserMedia.mock.calls[0]?.[0];
            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(constraints?.video).toEqual(expect.objectContaining({ deviceId: { exact: videoDevice.deviceId } }));
        });

        it("should forget the camera when it's unplugged while off", async () => {
            const store = await createStoreWithCameraOff();
            mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, otherMic, videoDevice]);
            await store.dispatch(localMediaSlice.doUpdateDeviceList());
            const cameraWhileOff = store.getState().localMedia.currentCameraDeviceId;
            mockedGetUserMedia.mockClear();

            await turnCameraOn(store, videoDevice.deviceId);

            const constraints = mockedGetUserMedia.mock.calls[0]?.[0];
            expect(cameraWhileOff).not.toBe(ourCamera.deviceId);
            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(constraints?.video).not.toHaveProperty("deviceId");
        });

        it("should get a camera on the next toggle after turning it on fails", async () => {
            const store = await createStoreWithCameraOff();
            mockedGetUserMedia.mockRejectedValue(new DOMException("Permission denied", "NotAllowedError"));
            store.dispatch(localMediaSlice.toggleCameraEnabled({ enabled: true }));
            await waitForToggleCamera(store);
            mockedGetUserMedia.mockResolvedValue(new MockMediaStream());
            store.dispatch(localMediaSlice.toggleCameraEnabled({ enabled: false }));
            await waitForToggleCamera(store);
            mockedGetUserMedia.mockClear();

            await turnCameraOn(store, ourCamera.deviceId);

            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
        });

        it.each(videoModeChanges)(
            "should not ask getUserMedia when %s changes while off",
            async (_name, modeChange) => {
                const store = await createStoreWithCameraOff();
                mockedGetUserMedia.mockClear();

                store.dispatch(modeChange());
                await waitForSwitch(store);

                expect(mockedGetUserMedia).not.toHaveBeenCalled();
            },
        );

        it.each(videoModeChanges)(
            "should get the %s changed while off when turned on",
            async (_name, modeChange, expectedVideo) => {
                const store = await createStoreWithCameraOff();
                store.dispatch(modeChange());
                await waitForSwitch(store);
                mockedGetUserMedia.mockClear();

                await turnCameraOn(store, ourCamera.deviceId);

                const constraints = mockedGetUserMedia.mock.calls[0]?.[0];
                expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
                expect(constraints?.video).toEqual(expect.objectContaining(expectedVideo));
            },
        );
    });

    describe("microphone muted", () => {
        const otherMic = { ...audioDevice, deviceId: "otherAudioDeviceId", label: "Other microphone" };
        const otherCamera = { ...videoDevice, deviceId: "otherVideoDeviceId", label: "Other camera" };
        const devices = [audioDevice, otherMic, videoDevice, otherCamera];

        const createStoreWithMicrophoneMuted = () => {
            const stream = new MockMediaStream([
                createLiveTrack("audio", audioDevice.deviceId),
                createLiveTrack("video", videoDevice.deviceId),
            ]);
            const store = createStore({
                initialState: startedLocalMedia({ stream, devices }),
            });
            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: false }));
            return { store, stream };
        };

        const unmute = async (store: ReturnType<typeof createStore>, deviceId: string) => {
            const track = createLiveTrack("audio", deviceId);
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([track]));
            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: true }));
            await waitForSwitch(store);
            return track;
        };

        it("should not ask getUserMedia for a microphone picked while muted", async () => {
            const { store } = createStoreWithMicrophoneMuted();

            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: otherMic.deviceId }));
            await waitForSetDevice(store);

            expect(mockedGetUserMedia).not.toHaveBeenCalled();
            expect(store.getState().localMedia.currentMicrophoneDeviceId).toBe(otherMic.deviceId);
        });

        it("should get the microphone picked while muted on unmute", async () => {
            const { store, stream } = createStoreWithMicrophoneMuted();
            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: otherMic.deviceId }));

            const pickedTrack = await unmute(store, otherMic.deviceId);

            const constraints = mockedGetUserMedia.mock.calls[0]?.[0];
            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(constraints?.audio).toEqual(expect.objectContaining({ deviceId: { exact: otherMic.deviceId } }));
            expect(stream.getAudioTracks()).toEqual([pickedTrack]);
            expect(pickedTrack.enabled).toBe(true);
        });

        it.each<[string, (store: ReturnType<typeof createStore>) => Promise<void>]>([
            [
                "a microphone is plugged in",
                async (store) => {
                    mockedEnumerateDevices.mockResolvedValueOnce([...devices, addedMic]);
                    await store.dispatch(localMediaSlice.doUpdateDeviceList());
                },
            ],
            [
                "a camera is picked",
                async (store) => {
                    mockedGetUserMedia.mockResolvedValueOnce(
                        new MockMediaStream([createLiveTrack("video", otherCamera.deviceId)]),
                    );
                    store.dispatch(localMediaSlice.setCurrentCameraDeviceId({ deviceId: otherCamera.deviceId }));
                    await waitForSetDevice(store);
                },
            ],
        ])("should remember a microphone picked while muted when %s", async (_name, trigger) => {
            const { store } = createStoreWithMicrophoneMuted();
            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: otherMic.deviceId }));
            await trigger(store);
            const microphoneWhileMuted = store.getState().localMedia.currentMicrophoneDeviceId;
            mockedGetUserMedia.mockClear();

            await unmute(store, otherMic.deviceId);

            const constraints = mockedGetUserMedia.mock.calls[0]?.[0];
            expect(microphoneWhileMuted).toBe(otherMic.deviceId);
            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(constraints?.audio).toEqual(expect.objectContaining({ deviceId: { exact: otherMic.deviceId } }));
        });

        it("should forget the microphone picked while muted when it's unplugged", async () => {
            const { store } = createStoreWithMicrophoneMuted();
            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: otherMic.deviceId }));
            mockedEnumerateDevices.mockResolvedValueOnce([audioDevice, videoDevice, otherCamera]);
            await store.dispatch(localMediaSlice.doUpdateDeviceList());
            const microphoneWhileMuted = store.getState().localMedia.currentMicrophoneDeviceId;
            mockedGetUserMedia.mockClear();

            await unmute(store, audioDevice.deviceId);

            const constraints = mockedGetUserMedia.mock.calls[0]?.[0];
            expect(microphoneWhileMuted).not.toBe(otherMic.deviceId);
            expect(mockedGetUserMedia).toHaveBeenCalledTimes(1);
            expect(constraints?.audio).not.toHaveProperty("deviceId");
        });

        it("should keep the muted microphone on unmute when nothing was picked", async () => {
            const { store, stream } = createStoreWithMicrophoneMuted();
            const mutedTrack = stream.getAudioTracks()[0];

            store.dispatch(localMediaSlice.toggleMicrophoneEnabled({ enabled: true }));
            await waitForSwitch(store);

            expect(mockedGetUserMedia).not.toHaveBeenCalled();
            expect(stream.getAudioTracks()).toEqual([mutedTrack]);
            expect(mutedTrack.enabled).toBe(true);
        });
    });

    describe("doLocalStreamEffect", () => {
        const createEffectStore = (
            stream: MediaStream,
            beforeEffectTracks?: { audio?: MediaStreamTrack; video?: MediaStreamTrack },
        ) =>
            createStore({
                initialState: {
                    localMedia: {
                        beforeEffectTracks,
                        busyDeviceIds: [],
                        cameraEnabled: true,
                        devices: [],
                        hdMode: true,
                        isSettingCameraDevice: false,
                        isSettingMicrophoneDevice: false,
                        isSettingSpeakerDevice: false,
                        isSwitchingStream: false,
                        isTogglingCamera: false,
                        lowDataMode: false,
                        microphoneEnabled: true,
                        status: "started",
                        stream,
                        widescreenMode: true,
                    },
                },
            });

        it.each([["audio"], ["video"]])("should put the %s effect track in the stream", async (kind) => {
            const only = kind as "audio" | "video";
            const originalTrack = new MockMediaStreamTrack(only);
            const otherTrack = new MockMediaStreamTrack(only === "audio" ? "video" : "audio");
            const effectTrack = new MockMediaStreamTrack(only);
            const stream = new MockMediaStream([originalTrack, otherTrack]);
            const store = createEffectStore(stream);

            await store.dispatch(
                localMediaSlice.doLocalStreamEffect({ effectStream: new MockMediaStream([effectTrack]), only }),
            );

            expect(stream.getTracks()).toHaveLength(2);
            expect(stream.getTracks()).toContain(effectTrack);
            expect(stream.getTracks()).toContain(otherTrack);
            expect(store.getState().localMedia.beforeEffectTracks?.[only]).toBe(originalTrack);
        });

        it.each([["audio"], ["video"]])("should put the %s track from before the effect back", async (kind) => {
            const only = kind as "audio" | "video";
            const beforeTrack = new MockMediaStreamTrack(only);
            const otherTrack = new MockMediaStreamTrack(only === "audio" ? "video" : "audio");
            const effectTrack = new MockMediaStreamTrack(only);
            const stream = new MockMediaStream([effectTrack, otherTrack]);
            const store = createEffectStore(stream, { [only]: beforeTrack });

            await store.dispatch(localMediaSlice.doLocalStreamEffect({ effectStream: undefined, only }));

            expect(stream.getTracks()).toHaveLength(2);
            expect(stream.getTracks()).toContain(beforeTrack);
            expect(stream.getTracks()).toContain(otherTrack);
            expect(store.getState().localMedia.beforeEffectTracks?.[only]).toBeUndefined();
        });
    });
});

describe("initial mute states", () => {
    const activeApp = (initialMuteStates?: InitialMuteStates) =>
        createStore({
            initialState: { app: { ...appInitialState, isActive: true, initialMuteStates } },
        });

    const acquiredStream = () =>
        new MockMediaStream([new MockMediaStreamTrack("audio"), new MockMediaStreamTrack("video")]);

    it("joins muted once the devices have been acquired", async () => {
        const store = activeApp({ camera: true, microphone: true });

        await store.dispatch(localMediaSlice.doStartLocalMedia(acquiredStream()));

        const { cameraEnabled, microphoneEnabled } = store.getState().localMedia;
        expect(cameraEnabled).toBe(false);
        expect(microphoneEnabled).toBe(false);
    });

    it("leaves omitted devices untouched", async () => {
        const store = activeApp({ camera: true });

        await store.dispatch(localMediaSlice.doStartLocalMedia(acquiredStream()));

        const { cameraEnabled, microphoneEnabled } = store.getState().localMedia;
        expect(cameraEnabled).toBe(false);
        expect(microphoneEnabled).toBe(true);
    });

    it("is applied before the room is joined", async () => {
        const store = createStore({
            withSignalConnection: true,
            initialState: {
                app: {
                    ...appInitialState,
                    isActive: true,
                    roomName: "/test",
                    roomUrl: "https://example.whereby.com/test",
                    initialMuteStates: { camera: true, microphone: true },
                },
                deviceCredentials: {
                    isFetching: false,
                    data: { credentials: { uuid: "uuid" } } as RootState["deviceCredentials"]["data"],
                },
                organization: {
                    isFetching: false,
                    error: null,
                    data: { organizationId: "org" } as RootState["organization"]["data"],
                },
            },
        });

        await store.dispatch(localMediaSlice.doStartLocalMedia(acquiredStream()));

        const joinRoom = mockSignalEmit.mock.calls.find(([event]) => event === "join_room");
        expect(joinRoom?.[1].config).toEqual({ isAudioEnabled: false, isVideoEnabled: false });
    });

    it("does nothing when not configured", async () => {
        const store = activeApp();

        await store.dispatch(localMediaSlice.doStartLocalMedia(acquiredStream()));

        const { cameraEnabled, microphoneEnabled } = store.getState().localMedia;
        expect(cameraEnabled).toBe(true);
        expect(microphoneEnabled).toBe(true);
    });

    it("applies when the app starts after media has been acquired", async () => {
        const store = createStore();

        await store.dispatch(localMediaSlice.doStartLocalMedia(acquiredStream()));
        expect(store.getState().localMedia.cameraEnabled).toBe(true);

        store.dispatch(
            doAppStart({
                displayName: "Test",
                externalId: null,
                initialMuteStates: { camera: true },
                roomKey: null,
                roomUrl: "https://example.whereby.com/test",
            }),
        );

        expect(store.getState().localMedia.cameraEnabled).toBe(false);

        store.dispatch(doAppStop());
    });
});

describe("local media and the app", () => {
    const appConfig = (localMediaOptions?: { audio: boolean; video: boolean }) => ({
        displayName: "Test",
        externalId: null,
        roomKey: null,
        roomUrl: "https://example.whereby.com/test",
        localMediaOptions,
    });

    const tracksStopped = (stream: MediaStream) =>
        stream.getTracks().every((track) => jest.mocked(track.stop).mock.calls.length > 0);

    const waitForStatus = (store: ReturnType<typeof createStore>, status: RootState["localMedia"]["status"]) =>
        new Promise<void>((resolve) => {
            if (store.getState().localMedia.status === status) {
                return resolve();
            }
            const unsubscribe = store.subscribe(() => {
                if (store.getState().localMedia.status === status) {
                    unsubscribe();
                    resolve();
                }
            });
        });

    it("keeps local media started before joining, and joins with it", async () => {
        const stream = createLiveStream();
        mockedGetUserMedia.mockResolvedValueOnce(stream);
        mockServices.credentialsService.getCredentials.mockResolvedValue({ credentials: { uuid: "uuid" } });
        mockServices.fetchOrganizationFromRoomUrl.mockResolvedValue({ organizationId: "org" });
        const store = createStore({ withSignalConnection: true });

        await store.dispatch(localMediaSlice.doStartLocalMedia({ audio: true, video: true }));

        expect(store.getState().localMedia.status).toBe("started");
        expect(store.getState().localMedia.stream).toBe(stream);

        store.dispatch(doAppStart(appConfig()));
        await jest.advanceTimersByTimeAsync(0);
        // doAppStart opens a new signal connection: let it connect
        store.dispatch(socketConnected(mockServerSocket as unknown as ServerSocket));
        store.dispatch(deviceIdentified());

        expect(store.getState().localMedia.status).toBe("started");
        expect(tracksStopped(stream)).toBe(false);
        expect(mockSignalEmit.mock.calls.some(([event]) => event === "join_room")).toBe(true);

        store.dispatch(doAppStop());
    });

    it("keeps local media started before joining when leaving", async () => {
        const stream = createLiveStream();
        mockedGetUserMedia.mockResolvedValueOnce(stream);
        const store = createStore();

        await store.dispatch(localMediaSlice.doStartLocalMedia({ audio: true, video: true }));
        store.dispatch(doAppStart(appConfig()));
        store.dispatch(doAppStop());

        expect(store.getState().localMedia.status).toBe("started");
        expect(store.getState().localMedia.stream).toBe(stream);
    });

    it("stops local media started by joining when leaving", async () => {
        const stream = createLiveStream();
        mockedGetUserMedia.mockResolvedValueOnce(stream);
        const store = createStore();

        store.dispatch(doAppStart(appConfig({ audio: true, video: true })));
        await waitForStatus(store, "started");
        store.dispatch(doAppStop());

        expect(store.getState().localMedia.status).toBe("stopped");
        expect(tracksStopped(stream)).toBe(true);
    });

    it("stops the stream from a start by joining that is still pending when leaving", async () => {
        const stream = createLiveStream();
        const getUserMedia = holdGetUserMedia();
        const store = createStore();

        store.dispatch(doAppStart(appConfig({ audio: true, video: true })));
        await getUserMedia.called;
        store.dispatch(doAppStop());
        getUserMedia.resolve(stream);
        await jest.advanceTimersByTimeAsync(0);

        expect(store.getState().localMedia.status).toBe("stopped");
        expect(store.getState().localMedia.stream).toBeUndefined();
        expect(tracksStopped(stream)).toBe(true);
    });

    it("uses a stream brought after joining without a camera or microphone, and stops it when leaving", async () => {
        const stream = createLiveStream();
        const store = createStore();

        store.dispatch(doAppStart(appConfig({ audio: false, video: false })));
        await waitForStatus(store, "started");
        await store.dispatch(localMediaSlice.doStartLocalMedia(stream));

        expect(store.getState().localMedia.status).toBe("started");
        expect(store.getState().localMedia.stream).toBe(stream);

        store.dispatch(doAppStop());

        expect(store.getState().localMedia.status).toBe("stopped");
        expect(tracksStopped(stream)).toBe(true);
    });
});
