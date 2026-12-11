import { LocalMediaClient } from "../";
import { createStore } from "../../../redux/tests/store.setup";

jest.mock("@whereby.com/camera-effects", () => ({
    __esModule: true,
    createEffectStream: jest.fn(),
    getUsablePresets: jest.fn(() => []),
}));

jest.mock("@whereby.com/audio-denoiser", () => ({
    __esModule: true,
    canUse: jest.fn(() => false),
    applyAudioDenoiser: jest.fn(),
}));

describe("LocalMediaClient camera effect and noise reduction", () => {
    let client: LocalMediaClient;

    beforeEach(() => {
        client = new LocalMediaClient(createStore());
    });

    afterEach(() => {
        client.destroy();
    });

    it("starts with both off", () => {
        expect(client.getState()).toMatchObject({
            cameraEffectId: null,
            isSwitchingCameraEffect: false,
            cameraEffectError: null,
            isAudioDenoiserEnabled: false,
            isSwitchingAudioDenoiser: false,
            audioDenoiserError: null,
        });
    });

    it("rejects switchCameraEffect when the browser can't run it, and has the error in state", async () => {
        const subscriber = jest.fn();
        client.subscribe(subscriber);

        await expect(client.switchCameraEffect("blur")).rejects.toThrow(
            "Camera effects are not supported in this browser",
        );

        expect(client.getState()).toMatchObject({
            cameraEffectId: null,
            isSwitchingCameraEffect: false,
            cameraEffectError: new Error("Camera effects are not supported in this browser"),
        });
        expect(subscriber).toHaveBeenLastCalledWith(expect.objectContaining({ cameraEffectError: expect.any(Error) }));
    });

    it("rejects enableAudioDenoiser when the browser can't run it, and has the error in state", async () => {
        await expect(client.enableAudioDenoiser()).rejects.toThrow("Audio denoiser is not supported in this browser");

        expect(client.getState()).toMatchObject({
            isAudioDenoiserEnabled: false,
            isSwitchingAudioDenoiser: false,
            audioDenoiserError: new Error("Audio denoiser is not supported in this browser"),
        });
    });

    it("resolves clearCameraEffect and disableAudioDenoiser when nothing is on", async () => {
        await expect(client.clearCameraEffect()).resolves.toBeUndefined();
        await expect(client.disableAudioDenoiser()).resolves.toBeUndefined();
    });
});
