import { createSlice, isAnyOf, PayloadAction } from "@reduxjs/toolkit";
import { createAppAsyncThunk } from "../thunk";
import { RootState } from "../store";
import { startAppListening } from "../listenerMiddleware";
import { doAppStop } from "./app";
import {
    doLocalStreamEffect,
    doStartLocalMedia,
    doSwitchLocalStream,
    selectLocalMediaIsSwitchingStream,
    selectLocalMediaStream,
} from "./localMedia";

type StopFn = () => void;

export interface AudioDenoiserState {
    /**
     * User intent — true if the consumer asked for denoising on. Persists
     * across mid-flight stops triggered by device/stream switches so we can
     * auto-reapply after the switch settles.
     */
    wanted: boolean;
    isSwitching: boolean;
    error?: unknown;
    raw: {
        stop?: StopFn;
        outputStream?: MediaStream;
        audioContext?: AudioContext;
        denoiserNode?: AudioWorkletNode;
    };
}

const initialState: AudioDenoiserState = {
    wanted: false,
    isSwitching: false,
    raw: {},
};

export const audioDenoiserSlice = createSlice({
    name: "audioDenoiser",
    initialState,
    reducers: {
        audioDenoiserSwitching(state, action: PayloadAction<{ isSwitching: boolean }>) {
            state.isSwitching = action.payload.isSwitching;
            if (action.payload.isSwitching) {
                state.error = undefined;
            }
        },
        audioDenoiserWantedSet(state, action: PayloadAction<{ wanted: boolean }>) {
            state.wanted = action.payload.wanted;
        },
        audioDenoiserApplied(
            state,
            action: PayloadAction<{
                stop: StopFn;
                outputStream: MediaStream;
                audioContext: AudioContext;
                denoiserNode: AudioWorkletNode;
            }>,
        ) {
            // Cast bypasses Immer's WritableDraft expansion for AudioContext /
            // AudioWorkletNode (which expose ReadonlyMap-ish fields that Immer's
            // type mapper can't reconcile). Immer leaves class instances alone
            // at runtime, so this is type-level only.
            state.raw = action.payload as typeof state.raw;
            state.error = undefined;
            state.isSwitching = false;
        },
        audioDenoiserCleared(state) {
            state.raw = {};
            state.error = undefined;
            state.isSwitching = false;
        },
        audioDenoiserError(state, action: PayloadAction<{ error: unknown }>) {
            state.error = action.payload.error;
            state.isSwitching = false;
        },
    },
});

export const {
    audioDenoiserSwitching,
    audioDenoiserWantedSet,
    audioDenoiserApplied,
    audioDenoiserCleared,
    audioDenoiserError,
} = audioDenoiserSlice.actions;

export const selectAudioDenoiserRaw = (state: RootState) => state.audioDenoiser.raw;
export const selectAudioDenoiserWanted = (state: RootState) => state.audioDenoiser.wanted;
export const selectIsAudioDenoiserSwitching = (state: RootState) => state.audioDenoiser.isSwitching;
export const selectAudioDenoiserEnabled = (state: RootState) => !!state.audioDenoiser.raw.stop;
export const selectAudioDenoiserError = (state: RootState) => state.audioDenoiser.error;

async function loadAudioDenoiser() {
    let mod: typeof import("@whereby.com/audio-denoiser");
    try {
        mod = await import("@whereby.com/audio-denoiser");
    } catch {
        throw new Error(
            "Failed to load @whereby.com/audio-denoiser. Check your network connection and that the package is resolvable.",
        );
    }

    if (!mod.canUse()) {
        throw new Error("Audio denoiser is not supported in this browser");
    }

    return mod;
}

const doAudioDenoiserApply = createAppAsyncThunk(
    "audioDenoiser/apply",
    async (_, { getState, dispatch, rejectWithValue }) => {
        const state = getState();
        if (selectLocalMediaIsSwitchingStream(state)) return;
        if (selectAudioDenoiserEnabled(state)) return;

        dispatch(audioDenoiserSwitching({ isSwitching: true }));
        try {
            const { applyAudioDenoiser } = await loadAudioDenoiser();

            const localStream = selectLocalMediaStream(getState());
            if (!localStream?.getAudioTracks()?.[0]) {
                // No audio input to wrap; stay "wanted" so we apply it once a stream is available.
                dispatch(audioDenoiserSwitching({ isSwitching: false }));
                return;
            }

            const handle = await applyAudioDenoiser({
                inputStream: localStream,
                doCaptureException: (err, ctx) => {
                    console.error("[audioDenoiser]", err, ctx);
                },
            });

            await dispatch(doLocalStreamEffect({ effectStream: handle.outputStream, only: "audio" }));

            dispatch(
                audioDenoiserApplied({
                    stop: handle.stop,
                    outputStream: handle.outputStream,
                    audioContext: handle.audioContext,
                    denoiserNode: handle.denoiserNode,
                }),
            );
        } catch (error) {
            dispatch(audioDenoiserError({ error }));
            return rejectWithValue(error);
        }
    },
);

const doAudioDenoiserTeardown = createAppAsyncThunk("audioDenoiser/teardown", async (_, { getState, dispatch }) => {
    const raw = selectAudioDenoiserRaw(getState());
    if (!raw.stop) return;

    dispatch(audioDenoiserSwitching({ isSwitching: true }));
    try {
        if (raw.outputStream) {
            await dispatch(doLocalStreamEffect({ effectStream: undefined, only: "audio" }));
        }
        raw.stop();
    } finally {
        dispatch(audioDenoiserCleared());
    }
});

export const doAudioDenoiserEnable = createAppAsyncThunk(
    "audioDenoiser/enable",
    async (_, { dispatch, rejectWithValue }) => {
        dispatch(audioDenoiserWantedSet({ wanted: true }));
        try {
            await dispatch(doAudioDenoiserApply()).unwrap();
        } catch (error) {
            // Show the switch as off again, rather than retrying on every stream switch.
            dispatch(audioDenoiserWantedSet({ wanted: false }));
            return rejectWithValue(error);
        }
    },
);

export const doAudioDenoiserDisable = createAppAsyncThunk<void, { keepWanted?: boolean } | undefined>(
    "audioDenoiser/disable",
    async (arg, { dispatch }) => {
        if (!arg?.keepWanted) {
            dispatch(audioDenoiserWantedSet({ wanted: false }));
        }
        await dispatch(doAudioDenoiserTeardown());
    },
);

// Pause the denoiser while the microphone is switching. Keep `wanted` so we
// reapply once the switch completes.
startAppListening({
    actionCreator: doSwitchLocalStream.pending,
    effect: async (action, { getState, dispatch }) => {
        if (action.meta.arg.audioId !== undefined && selectAudioDenoiserEnabled(getState())) {
            await dispatch(doAudioDenoiserDisable({ keepWanted: true }));
        }
    },
});

// Apply the denoiser to the stream local media starts with, or the one a switch ends with, if the user wants it on.
// It can be turned on before local media starts, and doStartLocalMedia doesn't go through doSwitchLocalStream.
startAppListening({
    matcher: isAnyOf(doStartLocalMedia.fulfilled, doSwitchLocalStream.fulfilled),
    effect: async (_, { getState, dispatch }) => {
        const state = getState();
        if (selectAudioDenoiserWanted(state) && !selectAudioDenoiserEnabled(state)) {
            await dispatch(doAudioDenoiserApply());
        }
    },
});

startAppListening({
    actionCreator: doAppStop,
    effect: (_, { dispatch, getState }) => {
        if (selectAudioDenoiserRaw(getState()).stop) {
            dispatch(doAudioDenoiserDisable());
        }
    },
});
