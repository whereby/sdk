import { LocalMediaOptions, LocalMediaState } from "@whereby.com/core";

interface LocalMediaActions {
    setCameraDevice: (deviceId: string) => void;
    setMicrophoneDevice: (deviceId: string) => void;
    setSpeakerDevice: (deviceId: string) => void;
    toggleCameraEnabled: (enabled?: boolean) => void;
    toggleMicrophoneEnabled: (enabled?: boolean) => void;
    toggleHdModeEnabled: (enabled?: boolean) => void;
    toggleLowDataModeEnabled: (enabled?: boolean) => void;
    toggleWidescreenModeEnabled: (enabled?: boolean) => void;
    switchCameraEffect: (effectId: string) => Promise<void>;
    switchCameraEffectCustom: (imageUrl: string) => Promise<void>;
    clearCameraEffect: () => Promise<void>;
    enableAudioDenoiser: () => Promise<void>;
    disableAudioDenoiser: () => Promise<void>;
}

export type UseLocalMediaResult = { state: LocalMediaState; actions: LocalMediaActions };

export type UseLocalMediaOptions = LocalMediaOptions;
