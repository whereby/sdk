import {
    doStartLocalMedia,
    toggleCameraEnabled,
    toggleMicrophoneEnabled,
    toggleHdModeEnabled,
    toggleLowDataModeEnabled,
    toggleWidescreenModeEnabled,
    setCurrentCameraDeviceId,
    setCurrentMicrophoneDeviceId,
    setCurrentSpeakerDeviceId,
    doStopLocalMedia,
} from "../../redux";
import { doWatchDevicePermissions, type DevicePermissionState } from "../../redux/slices/devicePermissions";
import type { Store as AppStore } from "../../redux/store";
import { selectLocalMediaState } from "./selector";
import {
    CAMERA_DEVICE_ERROR_CHANGED,
    CAMERA_DEVICES_CHANGED,
    CAMERA_ENABLED_CHANGED,
    CAMERA_PERMISSION_CHANGED,
    MICROPHONE_ENABLED_CHANGED,
    MICROPHONE_PERMISSION_CHANGED,
    CURRENT_CAMERA_CHANGED,
    CURRENT_MICROPHONE_CHANGED,
    CURRENT_SPEAKER_CHANGED,
    IS_SETTING_CAMERA_DEVICE,
    IS_SETTING_MICROPHONE_DEVICE,
    LOCAL_MEDIA_START_ERROR_CHANGED,
    LOCAL_MEDIA_STARTING,
    LOCAL_STREAM_CHANGED,
    MICROPHONE_DEVICE_ERROR_CHANGED,
    MICROPHONE_DEVICES_CHANGED,
    SPEAKER_DEVICES_CHANGED,
    type LocalMediaEvents,
} from "./events";
import type { LocalMediaState } from "./types";
import type { LocalMediaOptions } from "../../redux";
import { BaseClient } from "../BaseClient";
import { doCameraEffectsSwitchPreset } from "../../redux/slices/cameraEffects";
import { doAudioDenoiserDisable, doAudioDenoiserEnable } from "../../redux/slices/audioDenoiser";

export class LocalMediaClient extends BaseClient<LocalMediaState, LocalMediaEvents> {
    private cameraDeviceErrorSubscribers = new Set<(error: unknown | null) => void>();
    private cameraDeviceSubscribers = new Set<(cameraDevices: MediaDeviceInfo[]) => void>();
    private cameraEnabledSubscribers = new Set<(isCameraEnabled: boolean) => void>();
    private microphoneEnabledSubscribers = new Set<(isMicrophoneEnabled: boolean) => void>();
    private isSettingCameraDeviceSubscribers = new Set<(isSetting: boolean) => void>();
    private isSettingMicrophoneDeviceSubscribers = new Set<(isSetting: boolean) => void>();
    private microphoneDeviceErrorSubscribers = new Set<(error: unknown | null) => void>();
    private microphoneDeviceSubscribers = new Set<(microphoneDevices: MediaDeviceInfo[]) => void>();
    private speakerDeviceSubscribers = new Set<(speakerDevices: MediaDeviceInfo[]) => void>();
    private currentCameraSubscribers = new Set<(cameraId?: string) => void>();
    private currentMicrophoneSubscribers = new Set<(microphoneId?: string) => void>();
    private currentSpeakerSubscribers = new Set<(speakerId?: string) => void>();
    private localMediaStartingSubscribers = new Set<(starting: boolean) => void>();
    private localStreamSubscribers = new Set<(stream?: MediaStream) => void>();
    private localMediaStartErrorSubscribers = new Set<(error: unknown | null) => void>();
    private cameraPermissionSubscribers = new Set<(permission: DevicePermissionState | null) => void>();
    private microphonePermissionSubscribers = new Set<(permission: DevicePermissionState | null) => void>();
    private stopWatchingDevicePermissions: () => void;

    constructor(store: AppStore) {
        super(store);
        this.stopWatchingDevicePermissions = this.store.dispatch(doWatchDevicePermissions()).stop;
    }

    protected handleStateChanges(state: LocalMediaState, previousState: LocalMediaState): void {
        if (state.cameraDeviceError !== previousState.cameraDeviceError) {
            this.cameraDeviceErrorSubscribers.forEach((cb) => cb(state.cameraDeviceError));
            this.emit(CAMERA_DEVICE_ERROR_CHANGED, state.cameraDeviceError);
        }

        if (state.cameraDevices !== previousState.cameraDevices) {
            this.cameraDeviceSubscribers.forEach((cb) => cb(state.cameraDevices));
            this.emit(CAMERA_DEVICES_CHANGED, state.cameraDevices);
        }

        if (state.isCameraEnabled !== previousState.isCameraEnabled) {
            this.cameraEnabledSubscribers.forEach((cb) => cb(state.isCameraEnabled));
            this.emit(CAMERA_ENABLED_CHANGED, state.isCameraEnabled);
        }

        if (state.isMicrophoneEnabled !== previousState.isMicrophoneEnabled) {
            this.microphoneEnabledSubscribers.forEach((cb) => cb(state.isMicrophoneEnabled));
            this.emit(MICROPHONE_ENABLED_CHANGED, state.isMicrophoneEnabled);
        }

        if (state.isSettingCameraDevice !== previousState.isSettingCameraDevice) {
            this.isSettingCameraDeviceSubscribers.forEach((cb) => cb(state.isSettingCameraDevice));
            this.emit(IS_SETTING_CAMERA_DEVICE, state.isSettingCameraDevice);
        }

        if (state.isSettingMicrophoneDevice !== previousState.isSettingMicrophoneDevice) {
            this.isSettingMicrophoneDeviceSubscribers.forEach((cb) => cb(state.isSettingMicrophoneDevice));
            this.emit(IS_SETTING_MICROPHONE_DEVICE, state.isSettingMicrophoneDevice);
        }

        if (state.microphoneDeviceError !== previousState.microphoneDeviceError) {
            this.microphoneDeviceErrorSubscribers.forEach((cb) => cb(state.microphoneDeviceError));
            this.emit(MICROPHONE_DEVICE_ERROR_CHANGED, state.microphoneDeviceError);
        }

        if (state.microphoneDevices !== previousState.microphoneDevices) {
            this.microphoneDeviceSubscribers.forEach((cb) => cb(state.microphoneDevices));
            this.emit(MICROPHONE_DEVICES_CHANGED, state.microphoneDevices);
        }

        if (state.speakerDevices !== previousState.speakerDevices) {
            this.speakerDeviceSubscribers.forEach((cb) => cb(state.speakerDevices));
            this.emit(SPEAKER_DEVICES_CHANGED, state.speakerDevices);
        }

        if (state.currentCameraDeviceId !== previousState.currentCameraDeviceId) {
            this.currentCameraSubscribers.forEach((cb) => cb(state.currentCameraDeviceId));
            this.emit(CURRENT_CAMERA_CHANGED, state.currentCameraDeviceId);
        }

        if (state.currentMicrophoneDeviceId !== previousState.currentMicrophoneDeviceId) {
            this.currentMicrophoneSubscribers.forEach((cb) => cb(state.currentMicrophoneDeviceId));
            this.emit(CURRENT_MICROPHONE_CHANGED, state.currentMicrophoneDeviceId);
        }

        if (state.currentSpeakerDeviceId !== previousState.currentSpeakerDeviceId) {
            this.currentSpeakerSubscribers.forEach((cb) => cb(state.currentSpeakerDeviceId));
            this.emit(CURRENT_SPEAKER_CHANGED, state.currentSpeakerDeviceId);
        }

        if (state.cameraPermission !== previousState.cameraPermission) {
            const permission = state.cameraPermission ?? null;
            this.cameraPermissionSubscribers.forEach((cb) => cb(permission));
            this.emit(CAMERA_PERMISSION_CHANGED, permission);
        }

        if (state.microphonePermission !== previousState.microphonePermission) {
            const permission = state.microphonePermission ?? null;
            this.microphonePermissionSubscribers.forEach((cb) => cb(permission));
            this.emit(MICROPHONE_PERMISSION_CHANGED, permission);
        }

        if (state.isStarting !== previousState.isStarting) {
            this.localMediaStartingSubscribers.forEach((cb) => cb(state.isStarting));
            this.emit(LOCAL_MEDIA_STARTING, state.isStarting);
        }

        if (state.localStream !== previousState.localStream) {
            this.localStreamSubscribers.forEach((cb) => cb(state.localStream));
            this.emit(LOCAL_STREAM_CHANGED, state.localStream);
        }

        if (state.startError !== previousState.startError) {
            this.localMediaStartErrorSubscribers.forEach((cb) => cb(state.startError));
            this.emit(LOCAL_MEDIA_START_ERROR_CHANGED, state.startError);
        }
    }

    public getState(): LocalMediaState {
        return selectLocalMediaState(this.store.getState());
    }

    /* Subscriptions */

    public subscribeCameraDeviceError(callback: (error: unknown | null) => void): () => void {
        this.cameraDeviceErrorSubscribers.add(callback);

        return () => this.cameraDeviceErrorSubscribers.delete(callback);
    }

    public subscribeCameraDevices(callback: (cameraDevices: MediaDeviceInfo[]) => void): () => void {
        this.cameraDeviceSubscribers.add(callback);

        return () => this.cameraDeviceSubscribers.delete(callback);
    }

    public subscribeCameraEnabled(callback: (isCameraEnabled: boolean) => void): () => void {
        this.cameraEnabledSubscribers.add(callback);

        return () => this.cameraEnabledSubscribers.delete(callback);
    }

    public subscribeMicrophoneEnabled(callback: (isMicrophoneEnabled: boolean) => void): () => void {
        this.microphoneEnabledSubscribers.add(callback);

        return () => this.microphoneEnabledSubscribers.delete(callback);
    }

    public subscribeIsSettingCameraDevice(callback: (isSetting: boolean) => void): () => void {
        this.isSettingCameraDeviceSubscribers.add(callback);

        return () => this.isSettingCameraDeviceSubscribers.delete(callback);
    }

    public subscribeIsSettingMicrophoneDevice(callback: (isSetting: boolean) => void): () => void {
        this.isSettingMicrophoneDeviceSubscribers.add(callback);

        return () => this.isSettingMicrophoneDeviceSubscribers.delete(callback);
    }

    public subscribeMicrophoneDeviceError(callback: (error: unknown | null) => void): () => void {
        this.microphoneDeviceErrorSubscribers.add(callback);

        return () => this.microphoneDeviceErrorSubscribers.delete(callback);
    }

    public subscribeMicrophoneDevices(callback: (microphoneDevices: MediaDeviceInfo[]) => void): () => void {
        this.microphoneDeviceSubscribers.add(callback);

        return () => this.microphoneDeviceSubscribers.delete(callback);
    }

    public subscribeSpeakerDevices(callback: (speakerDevices: MediaDeviceInfo[]) => void): () => void {
        this.speakerDeviceSubscribers.add(callback);

        return () => this.speakerDeviceSubscribers.delete(callback);
    }

    public subscribeCurrentCamera(callback: (cameraId?: string) => void): () => void {
        this.currentCameraSubscribers.add(callback);

        return () => this.currentCameraSubscribers.delete(callback);
    }

    public subscribeCurrentMicrophone(callback: (microphoneId?: string) => void): () => void {
        this.currentMicrophoneSubscribers.add(callback);

        return () => this.currentMicrophoneSubscribers.delete(callback);
    }

    public subscribeCurrentSpeaker(callback: (speakerId?: string) => void): () => void {
        this.currentSpeakerSubscribers.add(callback);

        return () => this.currentSpeakerSubscribers.delete(callback);
    }

    public subscribeLocalMediaStarting(callback: (starting: boolean) => void): () => void {
        this.localMediaStartingSubscribers.add(callback);

        return () => this.localMediaStartingSubscribers.delete(callback);
    }

    public subscribeLocalStream(callback: (stream?: MediaStream) => void): () => void {
        this.localStreamSubscribers.add(callback);

        return () => this.localStreamSubscribers.delete(callback);
    }

    public subscribeLocalMediaStartError(callback: (error: unknown | null) => void): () => void {
        this.localMediaStartErrorSubscribers.add(callback);

        return () => this.localMediaStartErrorSubscribers.delete(callback);
    }

    public subscribeCameraPermission(callback: (permission: DevicePermissionState | null) => void): () => void {
        this.cameraPermissionSubscribers.add(callback);

        return () => this.cameraPermissionSubscribers.delete(callback);
    }

    public subscribeMicrophonePermission(callback: (permission: DevicePermissionState | null) => void): () => void {
        this.microphonePermissionSubscribers.add(callback);

        return () => this.microphonePermissionSubscribers.delete(callback);
    }

    /* Actions */

    public async startMedia(options: LocalMediaOptions | MediaStream = { audio: true, video: true }) {
        return await this.store.dispatch(doStartLocalMedia(options));
    }

    public toggleCamera(enabled?: boolean) {
        this.store.dispatch(toggleCameraEnabled({ enabled }));
    }

    public toggleMicrophone(enabled?: boolean) {
        this.store.dispatch(toggleMicrophoneEnabled({ enabled }));
    }

    public toggleHdMode(enabled?: boolean) {
        this.store.dispatch(toggleHdModeEnabled({ enabled }));
    }

    public toggleLowDataMode(enabled?: boolean) {
        this.store.dispatch(toggleLowDataModeEnabled({ enabled }));
    }

    public toggleWidescreenMode(enabled?: boolean) {
        this.store.dispatch(toggleWidescreenModeEnabled({ enabled }));
    }

    public setCameraDevice(deviceId: string) {
        this.store.dispatch(setCurrentCameraDeviceId({ deviceId }));
    }

    public setMicrophoneDevice(deviceId: string) {
        this.store.dispatch(setCurrentMicrophoneDeviceId({ deviceId }));
    }

    public setSpeakerDevice(deviceId: string) {
        this.store.dispatch(setCurrentSpeakerDeviceId({ deviceId }));
    }

    public stopMedia() {
        return this.store.dispatch(doStopLocalMedia());
    }

    /**
     * Turn on a camera effect, such as "blur". Rejects if the effect fails or this browser can't run it
     * (see `getUsableCameraEffectPresets`). With the camera off, the effect starts when the camera is turned on.
     * @param effectId - A preset id from `getUsableCameraEffectPresets`.
     */
    public async switchCameraEffect(effectId: string): Promise<void> {
        await this.store.dispatch(doCameraEffectsSwitchPreset({ effectId })).unwrap();
    }

    /**
     * Replace the camera background with an image. Rejects like `switchCameraEffect`.
     * @param imageUrl - A base64 encoded image, or a URL the browser can load.
     */
    public async switchCameraEffectCustom(imageUrl: string): Promise<void> {
        await this.store
            .dispatch(doCameraEffectsSwitchPreset({ effectId: "image-custom", backgroundUrl: imageUrl }))
            .unwrap();
    }

    public async clearCameraEffect(): Promise<void> {
        await this.store.dispatch(doCameraEffectsSwitchPreset({ effectId: null })).unwrap();
    }

    /**
     * Turn on noise reduction for the microphone. Rejects if it fails or this browser can't run it
     * (see `isAudioDenoiserSupported`). It stays on when the microphone is switched.
     */
    public async enableAudioDenoiser(): Promise<void> {
        await this.store.dispatch(doAudioDenoiserEnable()).unwrap();
    }

    public async disableAudioDenoiser(): Promise<void> {
        await this.store.dispatch(doAudioDenoiserDisable()).unwrap();
    }

    /**
     * Destroy the LocalMediaClient instance.
     * This method cleans up any resources and event listeners.
     */
    public destroy() {
        super.destroy();
        this.stopMedia();
        this.removeAllListeners();
        this.cameraDeviceSubscribers.clear();
        this.cameraEnabledSubscribers.clear();
        this.microphoneEnabledSubscribers.clear();
        this.microphoneDeviceSubscribers.clear();
        this.speakerDeviceSubscribers.clear();
        this.currentCameraSubscribers.clear();
        this.currentMicrophoneSubscribers.clear();
        this.currentSpeakerSubscribers.clear();
        this.cameraDeviceErrorSubscribers.clear();
        this.microphoneDeviceErrorSubscribers.clear();
        this.isSettingCameraDeviceSubscribers.clear();
        this.isSettingMicrophoneDeviceSubscribers.clear();
        this.localMediaStartingSubscribers.clear();
        this.localStreamSubscribers.clear();
        this.localMediaStartErrorSubscribers.clear();
        this.cameraPermissionSubscribers.clear();
        this.microphonePermissionSubscribers.clear();
        this.stopWatchingDevicePermissions();
    }
}
