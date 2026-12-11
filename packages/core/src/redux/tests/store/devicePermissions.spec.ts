import { createStore } from "../store.setup";
import * as localMediaSlice from "../../slices/localMedia";
import {
    devicePermissionChanged,
    doWatchDevicePermissions,
    getUserMediaAttempted,
} from "../../slices/devicePermissions";
import { RootState } from "../../store";
import MockMediaStream from "../../../__mocks__/MediaStream";
import MockMediaStreamTrack from "../../../__mocks__/MediaStreamTrack";

Object.defineProperty(window, "MediaStream", { writable: true, value: MockMediaStream });
Object.defineProperty(window, "MediaStreamTrack", { writable: true, value: MockMediaStreamTrack });

class MockPermissionStatus extends EventTarget {
    constructor(public state: PermissionState) {
        super();
    }

    change(state: PermissionState) {
        this.state = state;
        this.dispatchEvent(new Event("change"));
    }
}

const mockedQuery = jest.fn();
const mockedEnumerateDevices = jest.fn();
const mockedGetUserMedia = jest.fn();

const setNavigatorProperty = (name: string, value: unknown) =>
    Object.defineProperty(navigator, name, { configurable: true, writable: true, value });

const audioDevice = { deviceId: "audioDeviceId", kind: "audioinput" as const, label: "Microphone", groupId: "a" };
const videoDevice = { deviceId: "videoDeviceId", kind: "videoinput" as const, label: "Camera", groupId: "b" };
const unlabelledMicrophone = { ...audioDevice, deviceId: "", label: "" };
const toDeviceInfo = (device: typeof audioDevice | typeof videoDevice) => ({ ...device, toJSON: () => ({}) });

const notAllowed = () => Object.assign(new Error("Permission denied"), { name: "NotAllowedError" });

const permissions = (store: ReturnType<typeof createStore>) => store.getState().devicePermissions;

const waitForState = (store: ReturnType<typeof createStore>, predicate: (state: RootState) => boolean) =>
    new Promise<void>((resolve) => {
        if (predicate(store.getState())) {
            return resolve();
        }
        const unsubscribe = store.subscribe(() => {
            if (predicate(store.getState())) {
                unsubscribe();
                resolve();
            }
        });
    });

const startedLocalMedia = (overrides: Partial<RootState["localMedia"]>): Partial<RootState> => ({
    localMedia: {
        ...localMediaSlice.initialLocalMediaState,
        status: "started",
        devices: [toDeviceInfo(audioDevice), toDeviceInfo(videoDevice)],
        currentCameraDeviceId: videoDevice.deviceId,
        currentMicrophoneDeviceId: audioDevice.deviceId,
        ...overrides,
    },
});

beforeEach(() => {
    setNavigatorProperty("permissions", { query: mockedQuery });
    setNavigatorProperty("mediaDevices", {
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        enumerateDevices: mockedEnumerateDevices,
        getUserMedia: mockedGetUserMedia,
    });
    mockedEnumerateDevices.mockResolvedValue([toDeviceInfo(audioDevice), toDeviceInfo(videoDevice)]);
});

afterEach(() => {
    setNavigatorProperty("permissions", undefined);
    setNavigatorProperty("mediaDevices", undefined);
});

describe("doWatchDevicePermissions", () => {
    it("is null until the browser has answered", () => {
        mockedQuery.mockReturnValue(new Promise(() => undefined));
        const store = createStore();

        store.dispatch(doWatchDevicePermissions());

        expect(permissions(store)).toEqual({ camera: null, microphone: null });
    });

    it("reads the camera and microphone permission separately", async () => {
        mockedQuery.mockImplementation(async ({ name }: PermissionDescriptor) =>
            name === "camera" ? new MockPermissionStatus("granted") : new MockPermissionStatus("denied"),
        );
        const store = createStore();

        await store.dispatch(doWatchDevicePermissions()).answered;

        expect(mockedQuery).toHaveBeenCalledWith({ name: "camera" });
        expect(mockedQuery).toHaveBeenCalledWith({ name: "microphone" });
        expect(permissions(store)).toEqual({ camera: "granted", microphone: "denied" });
    });

    it("follows changes", async () => {
        const camera = new MockPermissionStatus("prompt");
        mockedQuery.mockImplementation(async ({ name }: PermissionDescriptor) =>
            name === "camera" ? camera : new MockPermissionStatus("prompt"),
        );
        const store = createStore();

        await store.dispatch(doWatchDevicePermissions()).answered;
        camera.change("denied");

        expect(permissions(store)).toEqual({ camera: "denied", microphone: "prompt" });
    });

    it("stops following changes once stopped", async () => {
        const camera = new MockPermissionStatus("prompt");
        mockedQuery.mockImplementation(async ({ name }: PermissionDescriptor) =>
            name === "camera" ? camera : new MockPermissionStatus("prompt"),
        );
        const store = createStore();

        const watch = store.dispatch(doWatchDevicePermissions());
        await watch.answered;
        watch.stop();
        camera.change("denied");

        expect(permissions(store).camera).toEqual("prompt");
    });

    it("ignores an answer that comes after it was stopped", async () => {
        let resolveQuery: (status: MockPermissionStatus) => void = () => undefined;
        mockedQuery.mockReturnValue(
            new Promise((resolve) => {
                resolveQuery = resolve;
            }),
        );
        const store = createStore();

        const watch = store.dispatch(doWatchDevicePermissions());
        watch.stop();
        resolveQuery(new MockPermissionStatus("granted"));
        await watch.answered;

        expect(permissions(store)).toEqual({ camera: null, microphone: null });
    });

    it("keeps what getUserMedia said while the query was out", async () => {
        let resolveQuery: (status: MockPermissionStatus) => void = () => undefined;
        mockedQuery.mockReturnValue(
            new Promise((resolve) => {
                resolveQuery = resolve;
            }),
        );
        const store = createStore();

        const watch = store.dispatch(doWatchDevicePermissions());
        store.dispatch(getUserMediaAttempted({ attempts: [{ constraints: { video: {} }, outcome: { ok: true } }] }));
        resolveQuery(new MockPermissionStatus("prompt"));
        await watch.answered;

        expect(permissions(store)).toEqual({ camera: "granted", microphone: "prompt" });
    });

    it.each`
        browser                               | permissionsApi
        ${"has no Permissions API"}           | ${() => undefined}
        ${"rejects the query for the device"} | ${() => ({ query: jest.fn().mockRejectedValue(new TypeError("Unsupported")) })}
    `("reads as prompt when the browser $browser", async ({ permissionsApi }) => {
        setNavigatorProperty("permissions", permissionsApi());
        const store = createStore();

        await store.dispatch(doWatchDevicePermissions()).answered;

        expect(permissions(store)).toEqual({ camera: "prompt", microphone: "prompt" });
    });
});

describe("learning from getUserMedia", () => {
    it("marks both devices denied when starting media is refused", async () => {
        mockedGetUserMedia.mockRejectedValue(notAllowed());
        const store = createStore();

        await store.dispatch(localMediaSlice.doStartLocalMedia({ audio: true, video: true }));

        expect(permissions(store)).toEqual({ camera: "denied", microphone: "denied" });
    });

    it("marks the camera granted when turning it on gets a track", async () => {
        mockedGetUserMedia.mockResolvedValueOnce(new MockMediaStream([new MockMediaStreamTrack("video")]));
        const store = createStore({
            initialState: {
                ...startedLocalMedia({
                    cameraEnabled: true,
                    microphoneEnabled: true,
                    stream: new MockMediaStream([new MockMediaStreamTrack("audio")]),
                }),
                devicePermissions: { camera: "prompt", microphone: "granted" },
            },
        });

        await store.dispatch(localMediaSlice.doToggleCamera());

        expect(permissions(store).camera).toEqual("granted");
    });

    it("marks the camera denied when turning it on is refused", async () => {
        mockedGetUserMedia.mockRejectedValue(notAllowed());
        const store = createStore({
            initialState: startedLocalMedia({
                cameraEnabled: true,
                microphoneEnabled: true,
                stream: new MockMediaStream([new MockMediaStreamTrack("audio")]),
            }),
        });

        await store.dispatch(localMediaSlice.doToggleCamera());

        expect(permissions(store)).toEqual({ camera: "denied", microphone: null });
    });
});

describe("when a device is already allowed before media starts", () => {
    it("lists devices on the first reading", async () => {
        mockedQuery.mockImplementation(async ({ name }: PermissionDescriptor) =>
            name === "camera" ? new MockPermissionStatus("granted") : new MockPermissionStatus("prompt"),
        );
        const store = createStore();

        store.dispatch(doWatchDevicePermissions());
        await waitForState(store, (state) => state.localMedia.devices.length > 0);

        expect(store.getState().localMedia.devices.map((d) => d.deviceId)).toEqual([
            audioDevice.deviceId,
            videoDevice.deviceId,
        ]);
        expect(store.getState().localMedia.status).not.toEqual("started");
        expect(mockedGetUserMedia).not.toHaveBeenCalled();
    });

    it("doesn't list devices when none is allowed", async () => {
        mockedQuery.mockImplementation(async () => new MockPermissionStatus("prompt"));
        const store = createStore();

        await store.dispatch(doWatchDevicePermissions()).answered;
        for (let i = 0; i < 10; i++) {
            await Promise.resolve();
        }

        expect(mockedEnumerateDevices).not.toHaveBeenCalled();
        expect(store.getState().localMedia.devices).toEqual([]);
    });
});

describe("when a device becomes allowed", () => {
    it("re-lists devices without switching to the ones it reveals", async () => {
        const store = createStore({
            initialState: {
                ...startedLocalMedia({
                    cameraEnabled: true,
                    microphoneEnabled: true,
                    currentCameraDeviceId: videoDevice.deviceId,
                    devices: [toDeviceInfo(videoDevice), toDeviceInfo(unlabelledMicrophone)],
                    stream: new MockMediaStream([new MockMediaStreamTrack("video")]),
                }),
                devicePermissions: { camera: "granted", microphone: "prompt" },
            },
        });

        store.dispatch(devicePermissionChanged({ kind: "microphone", permission: "granted" }));
        await waitForState(store, (state) => state.localMedia.devices.some((d) => d.deviceId === audioDevice.deviceId));

        expect(store.getState().localMedia.devices.map((d) => d.deviceId)).toEqual([
            audioDevice.deviceId,
            videoDevice.deviceId,
        ]);
        expect(mockedGetUserMedia).not.toHaveBeenCalled();
    });
});
