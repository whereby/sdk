import type { DevicePermissionState } from "../../redux/slices/devicePermissions";

export interface LocalMediaState {
    currentCameraDeviceId?: string;
    currentMicrophoneDeviceId?: string;
    currentSpeakerDeviceId?: string;
    cameraDeviceError: unknown;
    cameraDevices: MediaDeviceInfo[];
    /** Null until the browser has answered. Can change at any time, also during a call. */
    cameraPermission?: DevicePermissionState | null;
    isCameraEnabled: boolean;
    isMicrophoneEnabled: boolean;
    isSettingCameraDevice: boolean;
    isSettingMicrophoneDevice: boolean;
    isStarting: boolean;
    localStream?: MediaStream;
    microphoneDeviceError: unknown;
    microphoneDevices: MediaDeviceInfo[];
    /** Null until the browser has answered. Can change at any time, also during a call. */
    microphonePermission?: DevicePermissionState | null;
    speakerDevices: MediaDeviceInfo[];
    startError: unknown;
    /** The camera effect that is on, such as "blur", or null when none is. */
    cameraEffectId: string | null;
    isSwitchingCameraEffect: boolean;
    /** Why the last switch of camera effect failed, until the next switch. */
    cameraEffectError: unknown;
    /** Whether noise reduction is on, as asked for. It stays on across device switches. */
    isAudioDenoiserEnabled: boolean;
    isSwitchingAudioDenoiser: boolean;
    /** Why noise reduction last failed, until it's switched again. */
    audioDenoiserError: unknown;
}
