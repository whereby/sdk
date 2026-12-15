import { createSelector, createSlice, isAnyOf, PayloadAction } from "@reduxjs/toolkit";
import {
    getInitialStream,
    getStream,
    getUpdatedDevices,
    getTrackDeviceIds,
    replaceTracksInStream,
    type GetUserMediaAttempt,
} from "@whereby.com/media";
import { createAppAsyncThunk, createAppThunk } from "../thunk";
import { AppDispatch, RootState } from "../store";
import { createReactor, startAppListening } from "../listenerMiddleware";
import { doAppStart, doAppStop, selectAppInitialMuteStates, selectAppIsActive } from "./app";
import { debounce } from "../../utils";
import { signalEvents } from "./signalConnection/actions";
import { selectRoomConnectionIsRejoining, selectRoomConnectionStatus } from "./roomConnection/selectors";
import { devicePermissionChanged, devicePermissionQueried, getUserMediaAttempted } from "./devicePermissions";

export type LocalMediaOptions = {
    audio: boolean;
    video: boolean;
};

/**
 * Reducer
 */
export interface LocalMediaState {
    beforeEffectTracks?: {
        audio?: MediaStreamTrack;
        video?: MediaStreamTrack;
    };
    /** @deprecated */
    busyDeviceIds: string[];
    cameraDeviceError?: unknown;
    cameraEnabled: boolean;
    /**
     * Device of the camera track we hold, or the one we'll use when the camera is turned on.
     * undefined when the track ended or the device is gone. doSwitchLocalStream needs null for the default device.
     */
    currentCameraDeviceId?: string;
    /**
     * Device of the microphone track we hold, or the one we'll use when the microphone is unmuted.
     * undefined when the track ended or the device is gone. doSwitchLocalStream needs null for the default device.
     */
    currentMicrophoneDeviceId?: string;
    currentSpeakerDeviceId?: string;
    devices: MediaDeviceInfo[];
    hdMode: boolean;
    isSettingCameraDevice: boolean;
    isSettingMicrophoneDevice: boolean;
    isSettingSpeakerDevice: boolean;
    isSwitchingStream: boolean;
    isTogglingCamera: boolean;
    lowDataMode: boolean;
    microphoneDeviceError?: unknown;
    microphoneEnabled: boolean;
    onDeviceChange?: () => void;
    options?: LocalMediaOptions;
    speakerDeviceError?: unknown;
    /** requestId of the doStartLocalMedia still running. A stop or a newer start replaces it. */
    startRequestId?: string;
    status: "inactive" | "stopped" | "starting" | "started" | "error";
    startError?: unknown;
    stream?: MediaStream;
    widescreenMode: boolean;
}

export const initialLocalMediaState: LocalMediaState = {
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
    microphoneEnabled: false,
    status: "inactive",
    stream: undefined,
    widescreenMode: true,
};

export const localMediaSlice = createSlice({
    name: "localMedia",
    initialState: initialLocalMediaState,
    reducers: {
        deviceBusy(state, action: PayloadAction<{ deviceId: string }>) {
            if (state.busyDeviceIds.includes(action.payload.deviceId)) {
                return state;
            }

            return {
                ...state,
                busyDeviceIds: [...state.busyDeviceIds, action.payload.deviceId],
            };
        },
        toggleCameraEnabled(state, action: PayloadAction<{ enabled?: boolean }>) {
            return {
                ...state,
                cameraEnabled: action.payload.enabled ?? !state.cameraEnabled,
            };
        },
        setCurrentCameraDeviceId(state, action: PayloadAction<{ deviceId?: string }>) {
            return {
                ...state,
                currentCameraDeviceId: action.payload.deviceId,
            };
        },
        toggleMicrophoneEnabled(state, action: PayloadAction<{ enabled?: boolean }>) {
            return {
                ...state,
                microphoneEnabled: action.payload.enabled ?? !state.microphoneEnabled,
            };
        },
        setCurrentMicrophoneDeviceId(state, action: PayloadAction<{ deviceId?: string }>) {
            return {
                ...state,
                currentMicrophoneDeviceId: action.payload.deviceId,
            };
        },
        setCurrentSpeakerDeviceId(state, action: PayloadAction<{ deviceId?: string }>) {
            return {
                ...state,
                currentSpeakerDeviceId: action.payload.deviceId || undefined,
            };
        },
        toggleHdModeEnabled(state, action: PayloadAction<{ enabled?: boolean }>) {
            return {
                ...state,
                hdMode: action.payload.enabled ?? !state.hdMode,
            };
        },
        toggleLowDataModeEnabled(state, action: PayloadAction<{ enabled?: boolean }>) {
            return {
                ...state,
                lowDataMode: action.payload.enabled ?? !state.lowDataMode,
            };
        },
        toggleWidescreenModeEnabled(state, action: PayloadAction<{ enabled?: boolean }>) {
            return {
                ...state,
                widescreenMode: action.payload.enabled ?? !state.widescreenMode,
            };
        },
        setDevices(state, action: PayloadAction<{ devices: MediaDeviceInfo[] }>) {
            return {
                ...state,
                devices: action.payload.devices,
            };
        },
        setLocalMediaStream(state, action: PayloadAction<{ stream: MediaStream }>) {
            return {
                ...state,
                stream: action.payload.stream,
            };
        },
        setLocalMediaOptions(state, action: PayloadAction<{ options: LocalMediaOptions }>) {
            return {
                ...state,
                options: action.payload.options,
            };
        },
        localMediaStopped(state) {
            return {
                ...state,
                onDeviceChange: undefined,
                status: "stopped",
                stream: undefined,
                startRequestId: undefined,
            };
        },
        deviceChangeListenerAdded(state, action: PayloadAction<{ onDeviceChange: () => void }>) {
            return {
                ...state,
                onDeviceChange: action.payload.onDeviceChange,
            };
        },
        localStreamMetadataUpdated(state, action: PayloadAction<ReturnType<typeof getTrackDeviceIds>>) {
            const { audioId, videoId } = action.payload;
            return {
                ...state,
                currentCameraDeviceId: videoId,
                currentMicrophoneDeviceId: audioId,
                busyDeviceIds: state.busyDeviceIds.filter((id) => id !== audioId && id !== videoId),
            };
        },
    },
    extraReducers: (builder) => {
        builder.addCase(doAppStart, (state, action) => {
            return {
                ...state,
                options: action.payload.localMediaOptions,
            };
        });
        builder.addCase(doSetDevice.pending, (state, action) => {
            const { audio, video } = action.meta.arg;
            return {
                ...state,
                isSettingCameraDevice: video,
                isSettingMicrophoneDevice: audio,
            };
        });
        builder.addCase(doSetDevice.fulfilled, (state, action) => {
            const { audio, video } = action.meta.arg;
            return {
                ...state,
                isSettingCameraDevice: video ? false : state.isSettingCameraDevice,
                isSettingMicrophoneDevice: audio ? false : state.isSettingMicrophoneDevice,
                cameraDeviceError: video ? undefined : state.cameraDeviceError,
                microphoneDeviceError: audio ? undefined : state.microphoneDeviceError,
            };
        });
        builder.addCase(doSetDevice.rejected, (state, action) => {
            const { audio, video } = action.meta.arg;
            return {
                ...state,
                isSettingCameraDevice: video ? false : state.isSettingCameraDevice,
                isSettingMicrophoneDevice: audio ? false : state.isSettingMicrophoneDevice,
                cameraDeviceError: video ? action.payload : state.cameraDeviceError,
                microphoneDeviceError: audio ? action.payload : state.microphoneDeviceError,
            };
        });
        builder.addCase(doToggleCamera.pending, (state) => {
            return {
                ...state,
                isTogglingCamera: true,
            };
        });
        builder.addCase(doToggleCamera.fulfilled, (state, action) => {
            return {
                ...state,
                isTogglingCamera: false,
                cameraDeviceError: action.payload?.changedTracks.some(({ track }) => track.kind === "video")
                    ? undefined
                    : state.cameraDeviceError,
            };
        });
        builder.addCase(doToggleCamera.rejected, (state, action) => {
            return {
                ...state,
                isTogglingCamera: false,
                cameraDeviceError: action.payload,
            };
        });
        builder.addCase(doUpdateDeviceList.fulfilled, (state, action) => {
            const { devices } = action.payload;
            const speakerMissing =
                !!state.currentSpeakerDeviceId &&
                devices.some((d) => d.kind === "audiooutput" && d.deviceId) &&
                !devices.some((d) => d.kind === "audiooutput" && d.deviceId === state.currentSpeakerDeviceId);

            return {
                ...state,
                devices,
                ...(speakerMissing && { currentSpeakerDeviceId: undefined }),
            };
        });
        builder.addCase(doStartLocalMedia.pending, (state, action) => {
            return {
                ...state,
                status: "starting",
                startRequestId: action.meta.requestId,
            };
        });
        builder.addCase(doStartLocalMedia.fulfilled, (state, { payload: { stream, onDeviceChange } }) => {
            let cameraDeviceId = undefined;
            let cameraEnabled = false;
            let microphoneDeviceId = undefined;
            let microphoneEnabled = false;

            const audioTrack = stream?.getAudioTracks()[0];
            const videoTrack = stream?.getVideoTracks()[0];

            if (audioTrack) {
                microphoneDeviceId = audioTrack.getSettings().deviceId;
                microphoneEnabled = audioTrack.enabled;
            }

            if (videoTrack) {
                cameraEnabled = videoTrack.enabled;
                cameraDeviceId = videoTrack.getSettings().deviceId;
            }

            return {
                ...state,
                stream,
                status: "started",
                currentCameraDeviceId: cameraDeviceId,
                currentMicrophoneDeviceId: microphoneDeviceId,
                cameraEnabled,
                microphoneEnabled,
                onDeviceChange,
                startError: undefined,
                startRequestId: undefined,
            };
        });
        builder.addCase(doStartLocalMedia.rejected, (state, action) => {
            if (action.meta.requestId !== state.startRequestId) {
                return state;
            }
            return {
                ...state,
                status: "error",
                startError: action.payload,
                startRequestId: undefined,
            };
        });
        builder.addCase(doSwitchLocalStream.pending, (state) => {
            return {
                ...state,
                isSwitchingStream: true,
            };
        });
        builder.addCase(doSwitchLocalStream.fulfilled, (state, action) => {
            return {
                ...state,
                isSwitchingStream: false,
                cameraDeviceError: action.payload?.changedTracks.some(({ track }) => track.kind === "video")
                    ? undefined
                    : state.cameraDeviceError,
                microphoneDeviceError: action.payload?.changedTracks.some(({ track }) => track.kind === "audio")
                    ? undefined
                    : state.microphoneDeviceError,
            };
        });
        builder.addCase(doSwitchLocalStream.rejected, (state, action) => {
            return {
                ...state,
                isSwitchingStream: false,
                cameraDeviceError: action.meta.arg.videoId !== undefined ? action.payload : state.cameraDeviceError,
                microphoneDeviceError:
                    action.meta.arg.audioId !== undefined ? action.payload : state.microphoneDeviceError,
            };
        });
        builder.addCase(doLocalStreamEffect.fulfilled, (state, { payload }) => {
            if (!payload) {
                return state;
            }
            return {
                ...state,
                beforeEffectTracks: { ...state.beforeEffectTracks, ...payload.beforeEffectTracks },
            };
        });
    },
});

const snapshotTracks = (stream: MediaStream) => ({
    audio: stream.getAudioTracks()[0] || null,
    video: stream.getVideoTracks()[0] || null,
});

const findChangedTracks = (stream: MediaStream, before: ReturnType<typeof snapshotTracks>) => {
    const after = snapshotTracks(stream);
    return (["audio", "video"] as const).flatMap((kind) => {
        const track = after[kind];
        return track && track !== before[kind] ? [{ track, oldTrack: before[kind] }] : [];
    });
};

/**
 * Action creators
 */

/** @deprecated */
export const deviceBusy = localMediaSlice.actions.deviceBusy;

export const {
    setCurrentCameraDeviceId,
    setCurrentMicrophoneDeviceId,
    setCurrentSpeakerDeviceId,
    toggleCameraEnabled,
    toggleMicrophoneEnabled,
    toggleHdModeEnabled,
    toggleLowDataModeEnabled,
    toggleWidescreenModeEnabled,
    setLocalMediaOptions,
    setLocalMediaStream,
    localMediaStopped,
    localStreamMetadataUpdated,
} = localMediaSlice.actions;

// Every getUserMedia answer says something about permission, which is how it's known on Safari (see devicePermissions).
async function learnPermissions<T extends { attempts: GetUserMediaAttempt[] }>(
    dispatch: AppDispatch,
    request: Promise<T>,
): Promise<T> {
    try {
        const result = await request;
        dispatch(getUserMediaAttempted({ attempts: result.attempts }));
        return result;
    } catch (error) {
        const attempts = (error as { attempts?: GetUserMediaAttempt[] } | undefined)?.attempts;
        if (attempts) {
            dispatch(getUserMediaAttempted({ attempts }));
        }
        throw error;
    }
}

export const doToggleCamera = createAppAsyncThunk(
    "localMedia/doToggleCamera",
    async (_, { getState, dispatch, rejectWithValue }) => {
        const state = getState();
        const stream = selectLocalMediaStream(state);
        if (!stream) {
            return;
        }
        const track = stream.getVideoTracks()[0];
        const enabled = selectIsCameraEnabled(state);
        const before = snapshotTracks(stream);

        try {
            if (enabled) {
                if (track) {
                    // We have existing video track, just enable it
                    track.enabled = true;
                } else {
                    // We dont have video track, get new one
                    await dispatch(
                        doSwitchLocalStream({
                            videoId: selectCurrentCameraDeviceId(state) ?? null,
                            cause: "cam-resume",
                        }),
                    ).unwrap();
                }
            } else {
                if (!track) {
                    return;
                }

                track.enabled = false;
                track.stop();
                stream.removeTrack(track);
            }

            return { changedTracks: findChangedTracks(stream, before) };
        } catch (error) {
            return rejectWithValue(error);
        }
    },
);

const doToggleMicrophone = createAppAsyncThunk("localMedia/doToggleMicrophone", (_, { getState, dispatch }) => {
    const state = getState();
    const stream = selectLocalMediaStream(state);
    if (!stream) {
        return;
    }
    const enabled = selectIsMicrophoneEnabled(state);
    const audioTrack = stream.getAudioTracks()?.[0];
    const microphoneTrack = selectLocalMediaBeforeEffectTracks(state)?.audio || audioTrack;
    const microphoneDeviceId = getTrackDeviceIds({
        audioTrack: microphoneTrack,
        devices: selectLocalMediaDevices(state),
    }).audioId;
    if (
        enabled &&
        (microphoneTrack?.readyState !== "live" || microphoneDeviceId !== selectCurrentMicrophoneDeviceId(state))
    ) {
        dispatch(doSwitchLocalStream({ audioId: selectCurrentMicrophoneDeviceId(state) ?? null, cause: "mic-resume" }));
        return;
    }
    if (!audioTrack) {
        return;
    }

    audioTrack.enabled = enabled;
});
/** @deprecated */
export const doTriggerLocalStreamRefresh = createAppThunk(() => (dispatch, getState) => {
    const state = getState();
    const stream = selectLocalMediaStream(state);
    if (!stream) {
        return;
    }

    const videoId = selectCurrentCameraDeviceId(state);
    const audioId = selectCurrentMicrophoneDeviceId(state);

    dispatch(doSwitchLocalStream({ audioId: audioId ?? null, videoId: videoId ?? null }));
});

export const doSetDevice = createAppAsyncThunk(
    "localMedia/reactSetDevice",
    async ({ audio, video }: { audio: boolean; video: boolean }, { getState, dispatch, rejectWithValue }) => {
        try {
            const state = getState();
            const stream = selectLocalMediaStream(state);
            if (!stream) {
                throw new Error("No stream");
            }
            const before = snapshotTracks(stream);

            const switched = await dispatch(
                doSwitchLocalStream({
                    audioId: audio ? (selectCurrentMicrophoneDeviceId(state) ?? null) : undefined,
                    videoId: video ? (selectCurrentCameraDeviceId(state) ?? null) : undefined,
                }),
            ).unwrap();

            return {
                /** @deprecated Use changedTracks */
                replacedTracks: switched?.replacedTracks,
                changedTracks: findChangedTracks(stream, before),
            };
        } catch (error) {
            return rejectWithValue(error);
        }
    },
);

const JOINED_ROOM_STATUSES = new Set(["connected", "leaving"]);

export const doUpdateDeviceList = createAppAsyncThunk(
    "localMedia/doUpdateDeviceList",
    async (_, { getState, dispatch, rejectWithValue }) => {
        const state = getState();
        let newDevices: MediaDeviceInfo[] = [];
        let oldDevices: MediaDeviceInfo[] = [];
        const stream = selectLocalMediaStream(state);
        try {
            newDevices = await navigator.mediaDevices.enumerateDevices();
            oldDevices = selectLocalMediaDevices(state);

            const shouldHandleDeviceUpdate =
                stream &&
                !selectLocalMediaIsSwitchingStream(getState()) &&
                newDevices &&
                oldDevices &&
                oldDevices.find((d) => d.deviceId);

            if (!shouldHandleDeviceUpdate) {
                return { devices: newDevices };
            }

            const { changedDevices, addedDevices } = getUpdatedDevices({
                oldDevices,
                newDevices,
                currentAudioId: selectCurrentMicrophoneDeviceId(state),
                currentVideoId: selectCurrentCameraDeviceId(state),
            });

            let autoSwitchAudioId = changedDevices.audioinput?.deviceId;
            let autoSwitchVideoId = changedDevices.videoinput?.deviceId;

            const hasJoinedRoom =
                JOINED_ROOM_STATUSES.has(selectRoomConnectionStatus(state)) || selectRoomConnectionIsRejoining(state);

            // Handle added devices
            if (!hasJoinedRoom) {
                if (autoSwitchAudioId === undefined) {
                    autoSwitchAudioId = addedDevices.audioinput?.deviceId;
                }
                if (autoSwitchVideoId === undefined) {
                    autoSwitchVideoId = addedDevices.videoinput?.deviceId;
                }
            }

            if (!selectIsMicrophoneEnabled(getState())) {
                autoSwitchAudioId = undefined;
            }
            if (!selectIsCameraEnabled(getState())) {
                autoSwitchVideoId = undefined;
            }

            if (autoSwitchAudioId !== undefined || autoSwitchVideoId !== undefined) {
                dispatch(
                    doSwitchLocalStream({
                        audioId: autoSwitchAudioId,
                        videoId: autoSwitchVideoId,
                        cause: "device-change",
                    }),
                );
            }

            return { devices: newDevices };
        } catch (error) {
            return rejectWithValue(error);
        }
    },
);

/** Why the local stream was switched, sent to rtcstats as `localStreamSwitched`. */
export type LocalStreamSwitchCause =
    | "user-switch"
    | "device-change"
    | "cam-resume"
    | "mic-resume"
    | "low-data"
    | "video-mode";

// undefined leaves a kind alone and null asks for the default device. Once core/redux is no longer public API,
// take getStream's ids instead (false leaves a kind alone, undefined is the default) and drop the `?? null` in callers.
export const doSwitchLocalStream = createAppAsyncThunk(
    "localMedia/doSwitchLocalStream",
    async (
        { audioId, videoId }: { audioId?: string | null; videoId?: string | null; cause?: LocalStreamSwitchCause },
        { getState, dispatch, rejectWithValue },
    ) => {
        const state = getState();
        const replaceStream = selectLocalMediaStream(state);
        const constraintsOptions = selectLocalMediaConstraintsOptions(state);
        if (!replaceStream) {
            // Switching no stream makes no sense
            return;
        }

        const beforeEffectTracks = selectLocalMediaBeforeEffectTracks(state);

        const before = snapshotTracks(replaceStream);

        try {
            const { replacedTracks } = await learnPermissions(
                dispatch,
                getStream(
                    {
                        ...constraintsOptions,
                        audioId: audioId === undefined ? false : audioId,
                        videoId: videoId === undefined ? false : videoId,
                        type: "exact",
                    },
                    { replaceStream },
                ),
            );

            const isAudioEnabled = selectIsMicrophoneEnabled(getState());
            replaceStream.getAudioTracks().forEach((track) => (track.enabled = isAudioEnabled));

            if (!selectIsCameraEnabled(getState())) {
                replaceStream.getVideoTracks().forEach((track) => {
                    track.stop();
                    replaceStream.removeTrack(track);
                });
            }

            // Before the first permission the device list has no ids or labels
            if (selectLocalMediaDevices(getState()).some((device) => !device.label)) {
                await dispatch(doUpdateDeviceList());
            }

            return {
                /** @deprecated Use changedTracks */
                replacedTracks,
                beforeEffectTracks,
                changedTracks: findChangedTracks(replaceStream, before),
            };
        } catch (error) {
            console.error(error);
            return rejectWithValue(error);
        }
    },
);

export const doStartLocalMedia = createAppAsyncThunk(
    "localMedia/doStartLocalMedia",
    async (payload: LocalMediaOptions | MediaStream, { getState, dispatch, rejectWithValue, requestId }) => {
        let onDeviceChange = selectLocalMediaRaw(getState()).onDeviceChange;
        if (!onDeviceChange) {
            onDeviceChange = debounce(
                () => {
                    dispatch(doUpdateDeviceList());
                },
                { delay: 500 },
            );

            if (navigator.mediaDevices) {
                navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);
            }
            dispatch(localMediaSlice.actions.deviceChangeListenerAdded({ onDeviceChange }));
        }

        const isCancelled = () => selectLocalMediaRaw(getState()).startRequestId !== requestId;

        // Resolve if existing stream is passed
        if ("getTracks" in payload) {
            await dispatch(doUpdateDeviceList());
            return { stream: payload, onDeviceChange };
        }

        if (!(payload.audio || payload.video)) {
            await dispatch(doUpdateDeviceList());
            // An empty stream lets a camera or microphone turned on later be added to it
            const stream = typeof MediaStream === "undefined" ? undefined : new MediaStream();
            return { stream, onDeviceChange };
        } else {
            dispatch(setLocalMediaOptions({ options: payload }));
        }

        try {
            // Only has ids and labels if the site is already allowed camera or mic
            await dispatch(doUpdateDeviceList());
            if (isCancelled()) {
                return rejectWithValue(new Error("Local media start was cancelled"));
            }
            // then get new state
            const state = getState();

            const constraintsOptions = selectLocalMediaConstraintsOptions(state);

            const { stream } = await learnPermissions(
                dispatch,
                getInitialStream({
                    options: constraintsOptions.options,
                    audioId: payload.audio ? null : false,
                    videoId: payload.video ? null : false,
                }),
            );

            // Before permission the device list has no ids or labels
            await dispatch(doUpdateDeviceList());

            if (isCancelled()) {
                stream.getTracks().forEach((track) => track.stop());
                return rejectWithValue(new Error("Local media start was cancelled"));
            }

            return { stream, onDeviceChange };
        } catch (error) {
            return rejectWithValue(error);
        }
    },
);

export const doStopLocalMedia = createAppThunk(() => (dispatch, getState) => {
    const state = getState();
    const stream = selectLocalMediaStream(state);
    const onDeviceChange = selectLocalMediaRaw(state).onDeviceChange;
    const beforeEffectTracks = selectLocalMediaBeforeEffectTracks(state);

    stream?.getTracks().forEach((track) => {
        track.stop();
    });

    if (beforeEffectTracks) {
        Object.values(beforeEffectTracks).forEach((t) => t?.stop());
    }

    if (navigator.mediaDevices && onDeviceChange) {
        navigator.mediaDevices.removeEventListener("devicechange", onDeviceChange);
    }

    dispatch(localMediaStopped());
});

export const doLocalStreamEffect = createAppAsyncThunk(
    "localMedia/doLocalStreamEffect",
    async (
        {
            effectStream,
            only,
            stopBeforeTrack,
        }: { effectStream?: MediaStream; only: "audio" | "video"; stopBeforeTrack?: boolean },
        { getState },
    ) => {
        const state = getState();
        let beforeEffectTracks = selectLocalMediaBeforeEffectTracks(state);
        const beforeTrack = beforeEffectTracks?.[only];
        if (!effectStream && !beforeTrack) return;

        try {
            const stream = selectLocalMediaStream(state);
            let replacedTracks: MediaStreamTrack[] | null = null;
            if (!stream) {
                throw new Error("No local media stream");
            }
            const before = snapshotTracks(stream);
            if (effectStream) {
                if (!beforeTrack) {
                    beforeEffectTracks = {
                        [only]: (only === "audio" ? stream?.getAudioTracks() : stream?.getVideoTracks())?.[0],
                    };
                }
                replacedTracks = replaceTracksInStream(stream, effectStream, only);
            } else if (!stopBeforeTrack) {
                // go back to how it used to be
                replacedTracks = replaceTracksInStream(
                    stream,
                    beforeTrack ? new MediaStream([beforeTrack]) : new MediaStream(),
                    only,
                );
                beforeEffectTracks = {
                    [only]: undefined,
                };
            } else if (beforeTrack) {
                beforeEffectTracks = {
                    [only]: undefined,
                };
                beforeTrack.stop();
            }
            return {
                effectStream,
                beforeEffectTracks,
                /** @deprecated Use changedTracks */
                replacedTracks,
                changedTracks: findChangedTracks(stream, before),
            };
        } catch (error) {
            console.error("Error applying local stream effect", error);
            return;
        }
    },
);

/**
 * Selectors
 */

/** @deprecated */
export const selectBusyDeviceIds = (state: RootState) => state.localMedia.busyDeviceIds;
export const selectCameraDeviceError = (state: RootState) => state.localMedia.cameraDeviceError;
export const selectCurrentCameraDeviceId = (state: RootState) => state.localMedia.currentCameraDeviceId;
export const selectCurrentMicrophoneDeviceId = (state: RootState) => state.localMedia.currentMicrophoneDeviceId;
export const selectCurrentSpeakerDeviceId = (state: RootState) => state.localMedia.currentSpeakerDeviceId;
export const selectIsCameraEnabled = (state: RootState) => state.localMedia.cameraEnabled;
export const selectIsMicrophoneEnabled = (state: RootState) => state.localMedia.microphoneEnabled;
export const selectIsHDModeEnabled = (state: RootState) => state.localMedia.hdMode;
export const selectIsLowDataModeEnabled = (state: RootState) => state.localMedia.lowDataMode;
export const selectIsWidescreenModeEnabled = (state: RootState) => state.localMedia.widescreenMode;
export const selectIsSettingCameraDevice = (state: RootState) => state.localMedia.isSettingCameraDevice;
export const selectIsSettingMicrophoneDevice = (state: RootState) => state.localMedia.isSettingMicrophoneDevice;
export const selectIsToggleCamera = (state: RootState) => state.localMedia.isTogglingCamera;
export const selectLocalMediaDevices = (state: RootState) => state.localMedia.devices;
export const selectLocalMediaOptions = (state: RootState) => state.localMedia.options;
export const selectLocalMediaOwnsStream = createSelector(selectLocalMediaOptions, (options) => !!options);
export const selectLocalMediaRaw = (state: RootState) => state.localMedia;
export const selectLocalMediaStatus = (state: RootState) => state.localMedia.status;
export const selectLocalMediaStream = (state: RootState) => state.localMedia.stream;
export const selectMicrophoneDeviceError = (state: RootState) => state.localMedia.microphoneDeviceError;
export const selectLocalMediaStartError = (state: RootState) => state.localMedia.startError;
export const selectLocalMediaIsSwitchingStream = (state: RootState) => state.localMedia.isSwitchingStream;
export const selectLocalMediaBeforeEffectTracks = (state: RootState) => state.localMedia.beforeEffectTracks;
export const selectLocalMediaConstraintsOptions = createSelector(
    selectLocalMediaDevices,
    selectCurrentCameraDeviceId,
    selectCurrentMicrophoneDeviceId,
    selectIsHDModeEnabled,
    selectIsLowDataModeEnabled,
    selectIsWidescreenModeEnabled,
    (devices, videoId, audioId, hd, lowDataMode, widescreen) => ({
        devices,
        videoId,
        audioId,
        options: {
            disableAEC: false,
            disableAGC: false,
            hd,
            lax: false,
            lowDataMode,
            simulcast: true,
            widescreen,
        },
    }),
);
export const selectIsLocalMediaStarting = createSelector(selectLocalMediaStatus, (status) => status === "starting");
export const selectCameraDevices = createSelector(selectLocalMediaDevices, (devices) =>
    devices.filter((d) => d.kind === "videoinput"),
);
export const selectMicrophoneDevices = createSelector(selectLocalMediaDevices, (devices) =>
    devices.filter((d) => d.kind === "audioinput"),
);
export const selectSpeakerDevices = createSelector(selectLocalMediaDevices, (devices) =>
    devices.filter((d) => d.kind === "audiooutput"),
);

/**
 * Reactors
 */

// Start localMedia unless started when roomConnection is wanted
export const selectLocalMediaShouldStartWithOptions = createSelector(
    selectAppIsActive,
    selectLocalMediaStatus,
    selectLocalMediaOptions,
    (appIsActive, localMediaStatus, localMediaOptions) => {
        if (appIsActive && ["inactive", "stopped"].includes(localMediaStatus) && localMediaOptions) {
            return localMediaOptions;
        }
    },
);

createReactor([selectLocalMediaShouldStartWithOptions], ({ dispatch }, options) => {
    if (options) {
        dispatch(doStartLocalMedia(options));
    }
});

// Stop localMedia when roomConnection is no longer wanted and media was started when joining
export const selectLocalMediaShouldStop = createSelector(
    selectAppIsActive,
    selectLocalMediaStatus,
    selectLocalMediaOptions,
    (appIsActive, localMediaStatus, localMediaOptions) => {
        return !appIsActive && localMediaStatus !== "inactive" && !!localMediaOptions;
    },
);

startAppListening({
    actionCreator: doAppStop,
    effect: (_, { dispatch, getState }) => {
        if (selectLocalMediaShouldStop(getState())) {
            dispatch(doStopLocalMedia());
        }
    },
});

export const selectShouldApplyInitialMuteStates = createSelector(
    selectAppIsActive,
    selectLocalMediaStatus,
    selectAppInitialMuteStates,
    (appIsActive, localMediaStatus, initialMuteStates) =>
        appIsActive && localMediaStatus === "started" && !!initialMuteStates,
);

createReactor([selectShouldApplyInitialMuteStates], ({ dispatch, getState }, shouldApplyInitialMuteStates) => {
    if (!shouldApplyInitialMuteStates) {
        return;
    }

    const { camera, microphone } = selectAppInitialMuteStates(getState()) ?? {};

    if (camera !== undefined) {
        dispatch(toggleCameraEnabled({ enabled: !camera }));
    }

    if (microphone !== undefined) {
        dispatch(toggleMicrophoneEnabled({ enabled: !microphone }));
    }
});

startAppListening({
    predicate: (_action, currentState, previousState) => {
        const oldValue = selectIsMicrophoneEnabled(previousState);
        const newValue = selectIsMicrophoneEnabled(currentState);
        const isReady = selectLocalMediaStatus(previousState) === "started";
        return isReady && oldValue !== newValue;
    },
    effect: (_, { dispatch }) => {
        dispatch(doToggleMicrophone());
    },
});

startAppListening({
    predicate: (_action, currentState, previousState) => {
        const isReady = selectLocalMediaStatus(previousState) === "started";

        if (!isReady || !selectIsCameraEnabled(currentState)) {
            return false;
        }

        const oldLowDataModeValue = selectIsLowDataModeEnabled(previousState);
        const newLowDataModeValue = selectIsLowDataModeEnabled(currentState);

        const oldHDModeValue = selectIsHDModeEnabled(previousState);
        const newHDModeValue = selectIsHDModeEnabled(currentState);

        const oldWidescreenModeValue = selectIsWidescreenModeEnabled(previousState);
        const newWidescreenModeValue = selectIsWidescreenModeEnabled(currentState);

        const hasLowDataModeChanged = oldLowDataModeValue !== newLowDataModeValue;
        const hasHDModeChanged = oldHDModeValue !== newHDModeValue;
        const hasWidescreenModeChanged = oldWidescreenModeValue !== newWidescreenModeValue;

        return hasLowDataModeChanged || hasHDModeChanged || hasWidescreenModeChanged;
    },
    effect: (_action, { dispatch, getState, getOriginalState }) => {
        const lowDataModeChanged =
            selectIsLowDataModeEnabled(getState()) !== selectIsLowDataModeEnabled(getOriginalState());
        dispatch(
            doSwitchLocalStream({
                videoId: selectCurrentCameraDeviceId(getState()) ?? null,
                cause: lowDataModeChanged ? "low-data" : "video-mode",
            }),
        );
    },
});

startAppListening({
    predicate: (_action, currentState, previousState) => {
        const isToggling = selectIsToggleCamera(currentState);
        if (isToggling) {
            return false;
        }
        const oldValue = selectIsCameraEnabled(previousState);
        const newValue = selectIsCameraEnabled(currentState);
        const isReady = selectLocalMediaStatus(previousState) === "started";
        return isReady && oldValue !== newValue;
    },
    effect: (_action, { dispatch }) => {
        dispatch(doToggleCamera());
    },
});

startAppListening({
    predicate: (action, currentState, previousState) => {
        if (!setCurrentCameraDeviceId.match(action)) return false;
        const oldValue = selectCurrentCameraDeviceId(previousState);
        const newValue = selectCurrentCameraDeviceId(currentState);
        const isReady = selectLocalMediaStatus(previousState) === "started";
        return isReady && selectIsCameraEnabled(currentState) && oldValue !== newValue;
    },
    effect: (_action, { dispatch }) => {
        dispatch(doSetDevice({ audio: false, video: true }));
    },
});

startAppListening({
    predicate: (action, currentState, previousState) => {
        if (!setCurrentMicrophoneDeviceId.match(action)) return false;
        const oldValue = selectCurrentMicrophoneDeviceId(previousState);
        const newValue = selectCurrentMicrophoneDeviceId(currentState);
        const isReady = selectLocalMediaStatus(previousState) === "started";
        return isReady && selectIsMicrophoneEnabled(currentState) && oldValue !== newValue;
    },
    effect: (_action, { dispatch }) => {
        dispatch(doSetDevice({ audio: true, video: false }));
    },
});

startAppListening({
    matcher: isAnyOf(
        doStartLocalMedia.fulfilled,
        doUpdateDeviceList.fulfilled,
        doSetDevice.fulfilled,
        doSetDevice.rejected,
        doSwitchLocalStream.fulfilled,
        doSwitchLocalStream.rejected,
        doLocalStreamEffect.fulfilled,
        doToggleCamera.fulfilled,
    ),
    effect: (_action, { dispatch, getState }) => {
        const state = getState();
        const stream = selectLocalMediaStream(state);
        const devices = selectLocalMediaDevices(state);

        if (!stream) return;

        const beforeEffectTracks = selectLocalMediaBeforeEffectTracks(state);
        const isMicrophoneEnabled = selectIsMicrophoneEnabled(state);
        const deviceIds = getTrackDeviceIds({
            audioTrack: isMicrophoneEnabled ? beforeEffectTracks?.audio || stream.getAudioTracks()[0] : undefined,
            videoTrack: beforeEffectTracks?.video || stream.getVideoTracks()[0],
            devices,
            lastAudioId: isMicrophoneEnabled ? undefined : selectCurrentMicrophoneDeviceId(state),
            lastVideoId: selectIsCameraEnabled(state) ? undefined : selectCurrentCameraDeviceId(state),
        });

        dispatch(localStreamMetadataUpdated(deviceIds));
    },
});

startAppListening({
    actionCreator: signalEvents.audioEnableRequested,
    effect: ({ payload }, { dispatch }) => {
        const { enable } = payload;

        // Only handle disable audio case automatically.
        // Enable audio case must be handled via `requestAudioEnable` notification
        if (!enable) {
            dispatch(toggleMicrophoneEnabled({ enabled: false }));
        }
    },
});

startAppListening({
    actionCreator: signalEvents.videoEnableRequested,
    effect: ({ payload }, { dispatch }) => {
        const { enable } = payload;

        // Only handle disable video case automatically.
        // Enable video case must be handled via `requestVideoEnable` notification
        if (!enable) {
            dispatch(toggleCameraEnabled({ enabled: false }));
        }
    },
});

startAppListening({
    actionCreator: signalEvents.breakoutSessionUpdated,
    effect: ({ payload }, { dispatch }) => {
        // Since all SDK users are pushed to the main room when the breakout is ended, we mute all microphones
        if (payload.initiatedBy?.active === false) {
            dispatch(toggleMicrophoneEnabled({ enabled: false }));
        }
    },
});

// When the browser reports a device is allowed, re-list so its devices get ids and labels: on the first reading, so a
// site allowed on an earlier visit has its devices before media starts (only Chrome lists them before getUserMedia),
// and when it becomes allowed, for example in the site settings. getUserMedia grants are re-listed by
// doStartLocalMedia and doSwitchLocalStream. Not through doUpdateDeviceList: the devices a grant reveals look newly
// added, and before joining those get switched to.
startAppListening({
    predicate: (action, currentState, previousState) =>
        (devicePermissionQueried.match(action) || devicePermissionChanged.match(action)) &&
        currentState.devicePermissions[action.payload.kind] === "granted" &&
        previousState.devicePermissions[action.payload.kind] !== "granted",
    effect: async (_action, { dispatch }) => {
        if (typeof navigator === "undefined" || typeof navigator.mediaDevices?.enumerateDevices !== "function") {
            return;
        }

        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            if (Array.isArray(devices)) {
                dispatch(localMediaSlice.actions.setDevices({ devices }));
            }
        } catch {
            // Keep the list we have. The next devicechange re-lists.
        }
    },
});
