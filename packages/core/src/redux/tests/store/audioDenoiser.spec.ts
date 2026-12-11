import * as audioDenoiserSlice from "../../slices/audioDenoiser";
import * as localMediaSlice from "../../slices/localMedia";
import { doAppStart, doAppStop } from "../../slices/app";
import { applyAudioDenoiser, canUse } from "@whereby.com/audio-denoiser";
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

const mockDenoiserStop = jest.fn();
jest.mock("@whereby.com/audio-denoiser", () => ({
    __esModule: true,
    canUse: jest.fn(() => true),
    applyAudioDenoiser: jest.fn(async () => ({
        outputStream: new MockMediaStream([new MockMediaStreamTrack("audio")]),
        stop: mockDenoiserStop,
        audioContext: {},
        denoiserNode: {},
    })),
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

const storeWithMicrophone = () => {
    const micTrack = createLiveTrack("audio", audioDevice.deviceId);
    const stream = new MockMediaStream([micTrack]);
    const store = createStore({ initialState: { localMedia: startedLocalMedia({ stream }) } });
    return { store, stream, micTrack };
};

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

describe("audioDenoiserSlice", () => {
    describe("reducers", () => {
        it("clears the last error when it starts switching again", () => {
            let state = audioDenoiserSlice.audioDenoiserSlice.reducer(
                undefined,
                audioDenoiserSlice.audioDenoiserError({ error: new Error("boom") }),
            );
            expect(state.error).toEqual(new Error("boom"));

            state = audioDenoiserSlice.audioDenoiserSlice.reducer(
                state,
                audioDenoiserSlice.audioDenoiserSwitching({ isSwitching: true }),
            );
            expect(state.error).toBeUndefined();
            expect(state.isSwitching).toBe(true);
        });
    });

    describe("doAudioDenoiserEnable", () => {
        it("puts the denoised track in the local stream", async () => {
            const { store, stream, micTrack } = storeWithMicrophone();

            await store.dispatch(audioDenoiserSlice.doAudioDenoiserEnable()).unwrap();

            const state = store.getState();
            expect(applyAudioDenoiser).toHaveBeenCalledWith(expect.objectContaining({ inputStream: stream }));
            expect(audioDenoiserSlice.selectAudioDenoiserWanted(state)).toBe(true);
            expect(audioDenoiserSlice.selectAudioDenoiserEnabled(state)).toBe(true);
            expect(audioDenoiserSlice.selectIsAudioDenoiserSwitching(state)).toBe(false);
            expect(stream.getAudioTracks()).toHaveLength(1);
            expect(stream.getAudioTracks()).not.toContain(micTrack);
            expect(state.localMedia.beforeEffectTracks?.audio).toBe(micTrack);
        });

        it("rejects at once when the browser can't run it, and turns back off", async () => {
            jest.mocked(canUse).mockReturnValueOnce(false);
            const { store } = storeWithMicrophone();

            await expect(store.dispatch(audioDenoiserSlice.doAudioDenoiserEnable()).unwrap()).rejects.toThrow(
                "Audio denoiser is not supported in this browser",
            );

            const state = store.getState();
            expect(applyAudioDenoiser).not.toHaveBeenCalled();
            expect(audioDenoiserSlice.selectAudioDenoiserWanted(state)).toBe(false);
            expect(audioDenoiserSlice.selectIsAudioDenoiserSwitching(state)).toBe(false);
            expect(audioDenoiserSlice.selectAudioDenoiserError(state)).toEqual(
                new Error("Audio denoiser is not supported in this browser"),
            );
        });

        it("rejects when the browser can't run it, even before there is a microphone", async () => {
            jest.mocked(canUse).mockReturnValueOnce(false);
            const store = createStore({ initialState: { localMedia: startedLocalMedia({}) } });

            await expect(store.dispatch(audioDenoiserSlice.doAudioDenoiserEnable()).unwrap()).rejects.toThrow(
                "Audio denoiser is not supported in this browser",
            );
            expect(audioDenoiserSlice.selectAudioDenoiserWanted(store.getState())).toBe(false);
        });

        it("rejects with the error when the denoiser fails to start", async () => {
            const failure = new Error("AudioWorklet failed to load");
            jest.mocked(applyAudioDenoiser).mockRejectedValueOnce(failure);
            const { store, stream, micTrack } = storeWithMicrophone();

            await expect(store.dispatch(audioDenoiserSlice.doAudioDenoiserEnable()).unwrap()).rejects.toBe(failure);

            const state = store.getState();
            expect(audioDenoiserSlice.selectAudioDenoiserWanted(state)).toBe(false);
            expect(audioDenoiserSlice.selectAudioDenoiserError(state)).toBe(failure);
            expect(stream.getAudioTracks()).toEqual([micTrack]);
        });

        it("stays on without a microphone, to start once there is one", async () => {
            const store = createStore({ initialState: { localMedia: startedLocalMedia({}) } });

            await store.dispatch(audioDenoiserSlice.doAudioDenoiserEnable()).unwrap();

            const state = store.getState();
            expect(applyAudioDenoiser).not.toHaveBeenCalled();
            expect(audioDenoiserSlice.selectAudioDenoiserWanted(state)).toBe(true);
            expect(audioDenoiserSlice.selectAudioDenoiserEnabled(state)).toBe(false);
            expect(audioDenoiserSlice.selectIsAudioDenoiserSwitching(state)).toBe(false);
        });
    });

    describe("doAudioDenoiserDisable", () => {
        it("puts the microphone track back and stops the denoiser", async () => {
            const { store, stream, micTrack } = storeWithMicrophone();
            await store.dispatch(audioDenoiserSlice.doAudioDenoiserEnable()).unwrap();

            await store.dispatch(audioDenoiserSlice.doAudioDenoiserDisable()).unwrap();

            const state = store.getState();
            expect(mockDenoiserStop).toHaveBeenCalledTimes(1);
            expect(stream.getAudioTracks()).toEqual([micTrack]);
            expect(audioDenoiserSlice.selectAudioDenoiserWanted(state)).toBe(false);
            expect(audioDenoiserSlice.selectAudioDenoiserEnabled(state)).toBe(false);
        });
    });

    describe("reactors", () => {
        it("applies the denoiser once local media starts, when it was turned on before", async () => {
            const store = createStore({ initialState: { localMedia: startedLocalMedia({ status: "inactive" }) } });
            await store.dispatch(audioDenoiserSlice.doAudioDenoiserEnable()).unwrap();
            expect(applyAudioDenoiser).not.toHaveBeenCalled();

            const micTrack = createLiveTrack("audio", audioDevice.deviceId);
            const stream = new MockMediaStream([micTrack]);
            await store.dispatch(localMediaSlice.doStartLocalMedia(stream)).unwrap();
            for (let i = 0; i < 10; i++) {
                await Promise.resolve();
            }

            expect(applyAudioDenoiser).toHaveBeenCalledWith(expect.objectContaining({ inputStream: stream }));
            expect(audioDenoiserSlice.selectAudioDenoiserEnabled(store.getState())).toBe(true);
            expect(stream.getAudioTracks()).not.toContain(micTrack);
        });

        it("stops the denoiser when the app stops", async () => {
            const { store } = storeWithMicrophone();
            store.dispatch(
                doAppStart({
                    displayName: "Test",
                    externalId: null,
                    roomKey: null,
                    roomUrl: "https://example.whereby.com/test",
                }),
            );
            await store.dispatch(audioDenoiserSlice.doAudioDenoiserEnable()).unwrap();

            store.dispatch(doAppStop());
            for (let i = 0; i < 10; i++) {
                await Promise.resolve();
            }

            expect(mockDenoiserStop).toHaveBeenCalledTimes(1);
            expect(audioDenoiserSlice.selectAudioDenoiserWanted(store.getState())).toBe(false);
        });
    });
});
