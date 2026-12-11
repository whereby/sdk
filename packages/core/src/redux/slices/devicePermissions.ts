import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { GetUserMediaAttempt } from "@whereby.com/media";
import type { RootState } from "../store";
import type { AppThunk } from "../thunk";

/**
 * Whether the browser lets the page use a device. "prompt" means it isn't known to be allowed or refused.
 */
export type DevicePermissionState = "granted" | "denied" | "prompt";

export type DevicePermissionKind = "camera" | "microphone";

/**
 * Reducer
 */

// Not re-exported from redux/index.ts: this is internal until the redux exports are cleaned up. Apps read it through
// LocalMediaClient.
export interface DevicePermissionsState {
    camera: DevicePermissionState | null;
    microphone: DevicePermissionState | null;
}

export const devicePermissionsSliceInitialState: DevicePermissionsState = {
    camera: null,
    microphone: null,
};

const requestedKinds = ({ audio, video }: MediaStreamConstraints): DevicePermissionKind[] => [
    ...(video ? (["camera"] as const) : []),
    ...(audio ? (["microphone"] as const) : []),
];

export const devicePermissionsSlice = createSlice({
    name: "devicePermissions",
    initialState: devicePermissionsSliceInitialState,
    reducers: {
        devicePermissionQueried(
            state,
            action: PayloadAction<{ kind: DevicePermissionKind; permission: DevicePermissionState }>,
        ) {
            const { kind, permission } = action.payload;
            // A getUserMedia answer or a change event may have come in while the query was out, and is newer.
            if (state[kind] !== null) {
                return state;
            }

            return { ...state, [kind]: permission };
        },
        devicePermissionChanged(
            state,
            action: PayloadAction<{ kind: DevicePermissionKind; permission: DevicePermissionState }>,
        ) {
            const { kind, permission } = action.payload;
            return { ...state, [kind]: permission };
        },
        getUserMediaAttempted(state, action: PayloadAction<{ attempts: GetUserMediaAttempt[] }>) {
            const next = { ...state };

            // Safari never reports "denied" and doesn't fire change events, so getUserMedia is the only way to learn
            // it there. A combined request can fail with NotAllowedError when only one kind is refused, or when
            // the other isn't readable, so only an attempt for a single kind says which one was refused. Other
            // errors are device failures, not permission.
            action.payload.attempts.forEach(({ constraints, outcome }) => {
                const kinds = requestedKinds(constraints);

                if (outcome.ok) {
                    kinds.forEach((kind) => (next[kind] = "granted"));
                } else if (outcome.errorName === "NotAllowedError" && kinds.length === 1) {
                    next[kinds[0]] = "denied";
                }
            });

            return next;
        },
    },
});

/**
 * Action creators
 */

export const { devicePermissionQueried, devicePermissionChanged, getUserMediaAttempted } =
    devicePermissionsSlice.actions;

const toDevicePermissionState = (state: PermissionState): DevicePermissionState =>
    state === "granted" || state === "denied" ? state : "prompt";

async function queryDevicePermission(kind: DevicePermissionKind): Promise<PermissionStatus | null> {
    if (typeof navigator === "undefined" || typeof navigator.permissions?.query !== "function") {
        return null;
    }

    try {
        return await navigator.permissions.query({ name: kind });
    } catch {
        // Browsers with a Permissions API that doesn't know camera or microphone reject the query.
        return null;
    }
}

export interface DevicePermissionsWatch {
    stop: () => void;
    // Settles once both queries have answered, or been ignored because the watch stopped first.
    answered: Promise<void>;
}

export const doWatchDevicePermissions = (): AppThunk<DevicePermissionsWatch> => (dispatch) => {
    let isWatching = true;
    const stopListeners: (() => void)[] = [];

    const watch = async (kind: DevicePermissionKind) => {
        const status = await queryDevicePermission(kind);

        if (!isWatching) {
            return;
        }

        dispatch(
            devicePermissionQueried({ kind, permission: status ? toDevicePermissionState(status.state) : "prompt" }),
        );

        if (status) {
            const onChange = () =>
                dispatch(devicePermissionChanged({ kind, permission: toDevicePermissionState(status.state) }));
            status.addEventListener("change", onChange);
            stopListeners.push(() => status.removeEventListener("change", onChange));
        }
    };

    const answered = Promise.all([watch("camera"), watch("microphone")]).then(() => undefined);

    return {
        stop: () => {
            isWatching = false;
            stopListeners.forEach((stop) => stop());
        },
        answered,
    };
};

/**
 * Selectors
 */

export const selectCameraPermission = (state: RootState) => state.devicePermissions.camera;
export const selectMicrophonePermission = (state: RootState) => state.devicePermissions.microphone;
