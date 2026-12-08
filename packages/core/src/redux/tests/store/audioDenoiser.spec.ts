import * as localMediaSlice from "../../slices/localMedia";
import { applyAudioDenoiser } from "@whereby.com/audio-denoiser";
import { createStore } from "../store.setup";
import { audioDevice, createLiveTrack, videoDevice, waitForSetDevice, waitForSwitch } from "../localMedia.setup";
import { RootState } from "../../store";

import MockMediaStream from "../../../__mocks__/MediaStream";
import MockMediaStreamTrack from "../../../__mocks__/MediaStreamTrack";
import mockMediaDevices from "../../../__mocks__/mediaDevices";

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

const mockedGetUserMedia = jest.mocked(navigator.mediaDevices.getUserMedia);

jest.mock("@whereby.com/audio-denoiser", () => ({
    __esModule: true,
    applyAudioDenoiser: jest.fn(),
    canUse: jest.fn(() => true),
}));

const startedLocalMedia = (overrides: Partial<RootState["localMedia"]>): RootState["localMedia"] => ({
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
    widescreenMode: true,
    ...overrides,
});

describe("reactors", () => {
    describe("device switches", () => {
        const otherMicrophone = { ...audioDevice, deviceId: "otherAudioDeviceId", label: "Other microphone" };

        const createStoreWithDenoiser = () => {
            const rawTrack = createLiveTrack("audio", audioDevice.deviceId);
            const denoiserTrack = new MockMediaStreamTrack("audio");
            const stopDenoiser = jest.fn();
            const stream = new MockMediaStream([denoiserTrack, createLiveTrack("video", videoDevice.deviceId)]);
            const store = createStore({
                initialState: {
                    localMedia: startedLocalMedia({
                        currentMicrophoneDeviceId: audioDevice.deviceId,
                        currentCameraDeviceId: videoDevice.deviceId,
                        devices: [audioDevice, otherMicrophone, videoDevice],
                        stream,
                        beforeEffectTracks: { audio: rawTrack },
                    }),
                    audioDenoiser: {
                        wanted: true,
                        isSwitching: false,
                        raw: { stop: stopDenoiser, outputStream: new MockMediaStream([denoiserTrack]) },
                    },
                },
            });
            return { store, stream, rawTrack, denoiserTrack, stopDenoiser };
        };

        const mockNextDenoiserTrack = () => {
            const denoiserTrack = new MockMediaStreamTrack("audio");
            jest.mocked(applyAudioDenoiser).mockResolvedValueOnce({
                outputStream: new MockMediaStream([denoiserTrack]),
                stop: jest.fn(),
                audioContext: {} as AudioContext,
                denoiserNode: {} as AudioWorkletNode,
            });
            return denoiserTrack;
        };

        const waitForDenoiser = (store: ReturnType<typeof createStore>) =>
            new Promise<void>((resolve) => {
                const isApplied = () => {
                    const { isSwitching, raw } = store.getState().audioDenoiser;
                    return !isSwitching && !!raw.stop;
                };
                if (isApplied()) {
                    return resolve();
                }
                const unsubscribe = store.subscribe(() => {
                    if (isApplied()) {
                        unsubscribe();
                        resolve();
                    }
                });
            });

        it("pauses the denoiser and applies it on the picked microphone", async () => {
            const { store, stream, stopDenoiser } = createStoreWithDenoiser();
            const pickedTrack = createLiveTrack("audio", otherMicrophone.deviceId);
            mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([pickedTrack]));
            const newDenoiserTrack = mockNextDenoiserTrack();

            store.dispatch(localMediaSlice.setCurrentMicrophoneDeviceId({ deviceId: otherMicrophone.deviceId }));
            await waitForSetDevice(store);
            await waitForDenoiser(store);

            expect(stopDenoiser).toHaveBeenCalled();
            expect(store.getState().localMedia.beforeEffectTracks?.audio).toBe(pickedTrack);
            expect(stream.getAudioTracks()).toEqual([newDenoiserTrack]);
        });

        it("keeps the denoiser on the microphone during a camera switch", async () => {
            const { store, stream, rawTrack, denoiserTrack, stopDenoiser } = createStoreWithDenoiser();
            mockedGetUserMedia.mockResolvedValueOnce(
                new MockMediaStream([createLiveTrack("video", videoDevice.deviceId)]),
            );

            store.dispatch(localMediaSlice.toggleLowDataModeEnabled({ enabled: true }));
            await waitForSwitch(store);

            expect(stopDenoiser).not.toHaveBeenCalled();
            expect(store.getState().localMedia.beforeEffectTracks?.audio).toBe(rawTrack);
            expect(stream.getAudioTracks()).toEqual([denoiserTrack]);
        });
    });
});
