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
}
