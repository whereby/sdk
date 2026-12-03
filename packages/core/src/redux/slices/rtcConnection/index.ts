import { createSelector, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { AppDispatch, RootState } from "../../store";
import { createAppThunk } from "../../thunk";
import {
    RtcManager,
    RtcManagerDispatcher,
    RtcEvents,
    RtcManagerCreatedPayload,
    RtcStreamAddedPayload,
    RtcClientConnectionStatusChangedPayload,
    CAMERA_STREAM_ID,
    RtcMediaQualityChangedPayload,
    rtcStats,
} from "@whereby.com/media";
import { selectSignalConnectionRaw, selectSignalConnectionSocket, socketReconnecting } from "../signalConnection";
import { createReactor, startAppListening } from "../../listenerMiddleware";
import { selectRemoteClients, streamStatusUpdated } from "../remoteParticipants";
import { StreamState } from "../../../RoomParticipant";
import {
    selectAppIsNodeSdk,
    selectAppIsActive,
    selectAppRoomUrl,
    doAppStart,
    doAppStop,
    selectAppIgnoreBreakoutGroups,
} from "../app";

import {
    selectIsCameraEnabled,
    selectIsMicrophoneEnabled,
    selectLocalMediaStream,
    selectLocalMediaStatus,
    doSetDevice,
    doSwitchLocalStream,
    doStartLocalMedia,
    doLocalStreamEffect,
    doToggleCamera,
    selectLocalMediaConstraintsOptions,
    toggleCameraEnabled,
} from "../localMedia";
import { StreamStatusUpdate } from "./types";
import { signalEvents } from "../signalConnection/actions";
import { doStartScreenshare, selectLocalScreenshareStream, stopScreenshare } from "../localScreenshare";
import { selectBreakoutCurrentId } from "../breakout";
import { selectLocalParticipantRaw } from "../localParticipant/selectors";
import { selectSpotlights } from "../spotlights";
import { selectRemoteScreenshareVideoTrackIds } from "../room";

import { rtcEvents } from "./actions";
export { rtcEvents } from "./actions";

export const createWebRtcEmitter = (dispatch: AppDispatch) => {
    return {
        emit: (eventName: keyof RtcEvents, data: RtcEvents[keyof RtcEvents]) => {
            if (eventName === "rtc_manager_created") {
                dispatch(doRtcManagerCreated(data as RtcManagerCreatedPayload));
            } else if (eventName === "stream_added") {
                dispatch(rtcEvents.streamAdded(data as RtcStreamAddedPayload));
            } else if (eventName === "rtc_manager_destroyed") {
                dispatch(rtcManagerDestroyed());
            } else if (eventName === "client_connection_status_changed") {
                dispatch(rtcEvents.clientConnectionStatusChanged(data as RtcClientConnectionStatusChangedPayload));
            } else if (eventName === "media_quality_changed") {
                dispatch(rtcEvents.mediaQualityChanged(data as RtcMediaQualityChangedPayload));
            } else {
                //console.log(`Unhandled RTC event ${eventName}`);
            }
        },
    };
};

/**
 * Reducer
 */

interface StreamResolutionUpdate {
    streamId: string;
    width: number;
    height: number;
}

export interface RtcConnectionState {
    dispatcherCreated: boolean;
    error: unknown;
    isCreatingDispatcher: boolean;
    reportedStreamResolutions: {
        [streamId: string]: Omit<StreamResolutionUpdate, "streamId">;
    };
    rtcManager: RtcManager | null;
    rtcManagerDispatcher: RtcManagerDispatcher | null;
    rtcManagerInitialized: boolean;
    status: "inactive" | "ready" | "reconnecting";
    isAcceptingStreams: boolean;
    isAudioOnlyModeEnabled: boolean;
}

export const rtcConnectionSliceInitialState: RtcConnectionState = {
    dispatcherCreated: false,
    error: null,
    isCreatingDispatcher: false,
    reportedStreamResolutions: {},
    rtcManager: null,
    rtcManagerDispatcher: null,
    rtcManagerInitialized: false,
    status: "inactive",
    isAcceptingStreams: false,
    isAudioOnlyModeEnabled: false,
};

export const rtcConnectionSlice = createSlice({
    name: "rtcConnection",
    initialState: rtcConnectionSliceInitialState,
    reducers: {
        audioOnlyModeToggled: (state, action: PayloadAction<{ enabled?: boolean }>) => {
            return {
                ...state,
                isAudioOnlyModeEnabled: action.payload.enabled ?? !state.isAudioOnlyModeEnabled,
            };
        },
        isAcceptingStreams: (state, action: PayloadAction<boolean>) => {
            return {
                ...state,
                isAcceptingStreams: action.payload,
            };
        },
        resolutionReported: (state, action: PayloadAction<StreamResolutionUpdate>) => {
            const { streamId, width, height } = action.payload;

            return {
                ...state,
                reportedStreamResolutions: {
                    ...state.reportedStreamResolutions,
                    [streamId]: { width, height },
                },
            };
        },
        rtcDisconnected: () => {
            return {
                ...rtcConnectionSliceInitialState,
            };
        },
        rtcDispatcherCreated: (state, action: PayloadAction<RtcManagerDispatcher>) => {
            return {
                ...state,
                dispatcherCreated: true,
                rtcManagerDispatcher: action.payload,
            };
        },
        rtcManagerCreated: (state, action: PayloadAction<RtcManager>) => {
            return {
                ...state,
                rtcManager: action.payload,
                status: "ready",
            };
        },
        rtcManagerDestroyed: (state) => {
            return {
                ...state,
                rtcManager: null,
                rtcManagerInitialized: false,
            };
        },
        rtcManagerInitialized: (state) => {
            return {
                ...state,
                rtcManagerInitialized: true,
            };
        },
        rtcClientConnectionStatusChanged: {
            reducer: (state) => {
                return state;
            },
            prepare: (payload: { localParticipantId: string }) => {
                return {
                    payload: {},
                    meta: {
                        localParticipantId: payload.localParticipantId,
                    },
                };
            },
        },
    },
    extraReducers: (builder) => {
        builder.addCase(socketReconnecting, (state) => {
            return {
                ...state,
                status: "reconnecting",
            };
        });
        builder.addCase(signalEvents.roomJoined, (state, action) => {
            if ("error" in action.payload) {
                return state;
            }

            return {
                ...state,
                status: state.status === "reconnecting" ? "ready" : state.status,
            };
        });
    },
});

/**
 * Action creators
 */

export const {
    audioOnlyModeToggled,
    resolutionReported,
    rtcDispatcherCreated,
    rtcDisconnected,
    rtcManagerCreated,
    rtcManagerDestroyed,
    rtcManagerInitialized,
    isAcceptingStreams,
    rtcClientConnectionStatusChanged,
} = rtcConnectionSlice.actions;

export const doConnectRtc = createAppThunk(() => (dispatch, getState) => {
    const state = getState();
    const socket = selectSignalConnectionRaw(state).socket;
    const dispatcher = selectRtcConnectionRaw(state).rtcManagerDispatcher;
    const isNodeSdk = selectAppIsNodeSdk(state);

    if (dispatcher || !socket) {
        return;
    }

    const webrtcProvider = {
        getMediaOptions: () => selectLocalMediaConstraintsOptions(getState()),
    };

    const rtcManagerDispatcher = new RtcManagerDispatcher({
        emitter: createWebRtcEmitter(dispatch),
        serverSocket: socket,
        webrtcProvider,
        features: {
            isNodeSdk,
            lowDataModeEnabled: false,
            sfuServerOverrideHost: undefined,
            turnServerOverrideHost: undefined,
            useOnlyTURN: undefined,
            sfuVp9On: false,
            h264On: false,
            simulcastScreenshareOn: false,
        },
    });

    dispatch(rtcDispatcherCreated(rtcManagerDispatcher));
});

// before the room's URL is cleared: buffered leftover events go to this room with its original rtcstats client id
const endRtcStatsSession = () => {
    rtcStats.server.endSession();
    rtcStats.setRoomUrl(null);
};

export const doDisconnectRtc = createAppThunk(() => (dispatch, getState) => {
    const { rtcManager } = selectRtcConnectionRaw(getState());
    try {
        rtcManager?.disconnectAll();
    } finally {
        // after the teardown, so its events still go to this room's rtcstats session
        rtcManager?.rtcStatsDisconnect();
        endRtcStatsSession();
    }
    dispatch(rtcDisconnected());
});

export const doHandleAcceptStreams = createAppThunk((payload: StreamStatusUpdate[]) => (dispatch, getState) => {
    dispatch(isAcceptingStreams(true));
    const state = getState();
    const rtcManager = selectRtcConnectionRaw(state).rtcManager;
    const remoteClients = selectRemoteClients(state);

    if (!rtcManager) {
        throw new Error("No rtc manager");
    }

    const shouldAcceptNewClients = rtcManager.shouldAcceptStreamsFromBothSides();

    const updates: StreamStatusUpdate[] = [];

    for (const { clientId, streamId, state } of payload) {
        const participant = remoteClients.find((p) => p.id === clientId);
        if (!participant) continue;
        if (state === "to_accept" || (state === "new_accept" && shouldAcceptNewClients)) {
            rtcManager.acceptNewStream({
                streamId: streamId === CAMERA_STREAM_ID ? clientId : streamId,
                clientId,
            });
        } else if (state === "new_accept") {
            // do nothing - let this be marked as done_accept as the rtcManager
            // will trigger accept from other end
        } else if (state === "to_unaccept") {
            if (streamId === CAMERA_STREAM_ID) {
                // This is only used in SFU breakout groups.
                rtcManager?.disconnect(clientId);
            }
            // noop but needed to mark screenshare streams as done_unaccept when moving between SFU breakout groups.
        } else if (state !== "done_accept") {
            continue;
            // console.warn(`Stream state not handled: ${state} for ${clientId}-${streamId}`);
        } else {
            // done_accept
        }
        updates.push({ clientId, streamId, state: state.replace(/to_|new_/, "done_") as StreamState });
    }

    dispatch(streamStatusUpdated(updates));
    dispatch(isAcceptingStreams(false));
});

export const doRtcReportStreamResolution = createAppThunk(
    ({ streamId, width, height }: StreamResolutionUpdate) =>
        (dispatch, getState) => {
            const { reportedStreamResolutions, rtcManager } = selectRtcConnectionRaw(getState());
            const localStream = selectLocalMediaStream(getState());

            if (!rtcManager || localStream?.id === streamId) {
                return;
            }

            const old = reportedStreamResolutions[streamId];
            if (!old || old.width !== width || old.height !== height) {
                rtcManager.updateStreamResolution(streamId, null, { width: width || 1, height: height || 1 });
            }

            dispatch(resolutionReported({ streamId, width, height }));
        },
);

export const doRtcManagerCreated = createAppThunk((payload: RtcManagerCreatedPayload) => (dispatch) => {
    const { rtcManager } = payload;
    dispatch(rtcManagerCreated(rtcManager));
});

export const doRtcManagerInitialize = createAppThunk(() => (dispatch, getState) => {
    const localMediaStream = selectLocalMediaStream(getState());
    const rtcManager = selectRtcConnectionRaw(getState()).rtcManager;
    const isCameraEnabled = selectIsCameraEnabled(getState());
    const isMicrophoneEnabled = selectIsMicrophoneEnabled(getState());

    if (localMediaStream && rtcManager) {
        rtcManager.addCameraStream(localMediaStream, {
            audioPaused: !isMicrophoneEnabled,
            videoPaused: !isCameraEnabled,
        });
    }

    const screenshareStream = selectLocalScreenshareStream(getState());
    if (screenshareStream && rtcManager) {
        rtcManager.addScreenshareStream(screenshareStream);
    }

    dispatch(rtcManagerInitialized());
});

export interface ToggleAudioOnlyModeOptions {
    autoDisableLocalCamera?: boolean;
}

export const doToggleAudioOnlyMode = createAppThunk(
    ({ enabled, autoDisableLocalCamera }: { enabled?: boolean } & ToggleAudioOnlyModeOptions) =>
        (dispatch, getState) => {
            dispatch(audioOnlyModeToggled({ enabled }));

            const state = getState();
            if (autoDisableLocalCamera && selectIsAudioOnlyModeEnabled(state) && selectIsCameraEnabled(state)) {
                dispatch(toggleCameraEnabled({ enabled: false }));
            }
        },
);

/**
 * Selectors
 */

export const selectRtcConnectionRaw = (state: RootState) => state.rtcConnection;
export const selectRtcManagerInitialized = (state: RootState) => state.rtcConnection.rtcManagerInitialized;
export const selectRtcManager = (state: RootState) => state.rtcConnection.rtcManager;
export const selectRtcDispatcherCreated = (state: RootState) => state.rtcConnection.dispatcherCreated;
export const selectRtcIsCreatingDispatcher = (state: RootState) => state.rtcConnection.isCreatingDispatcher;
export const selectRtcStatus = (state: RootState) => state.rtcConnection.status;
// core doesn't run on the room's page, so give rtcstats the room's origin and path; its query can hold a room key
export const selectRtcStatsRoomUrl = createSelector(selectAppRoomUrl, (roomUrl) => {
    if (!roomUrl) return null;
    const url = new URL(roomUrl);
    return url.origin + url.pathname;
});
export const selectIsAcceptingStreams = (state: RootState) => state.rtcConnection.isAcceptingStreams;
export const selectIsAudioOnlyModeEnabled = (state: RootState) => state.rtcConnection.isAudioOnlyModeEnabled;

/**
 * Reactors
 */

const handOverChangedTracks = (
    { payload }: { payload?: { changedTracks: { track: MediaStreamTrack; oldTrack: MediaStreamTrack | null }[] } },
    { getState }: { getState: () => RootState },
) => {
    const { rtcManager } = selectRtcConnectionRaw(getState());

    payload?.changedTracks.forEach(({ track, oldTrack }) => {
        rtcManager?.replaceTrack(oldTrack, track);
    });
};

startAppListening({ actionCreator: doSetDevice.fulfilled, effect: handOverChangedTracks });
startAppListening({ actionCreator: doSwitchLocalStream.fulfilled, effect: handOverChangedTracks });
startAppListening({ actionCreator: doLocalStreamEffect.fulfilled, effect: handOverChangedTracks });

startAppListening({
    actionCreator: doToggleCamera.fulfilled,
    effect: (action, { getState }) => {
        handOverChangedTracks(action, { getState });

        const { rtcManager } = selectRtcConnectionRaw(getState());
        rtcManager?.stopOrResumeVideo({ enable: selectIsCameraEnabled(getState()) });
    },
});

startAppListening({
    predicate: (_action, currentState, previousState) =>
        selectIsMicrophoneEnabled(currentState) !== selectIsMicrophoneEnabled(previousState),
    effect: (_action, { getState }) => {
        const { rtcManager } = selectRtcConnectionRaw(getState());
        rtcManager?.stopOrResumeAudio({ enable: selectIsMicrophoneEnabled(getState()) });
    },
});

startAppListening({
    actionCreator: doStartScreenshare.fulfilled,
    effect: ({ payload }, { getState }) => {
        const { stream } = payload;
        const { rtcManager } = selectRtcConnectionRaw(getState());

        rtcManager?.addScreenshareStream(stream);
    },
});

startAppListening({
    actionCreator: doAppStart,
    effect: (_, { getState }) => {
        rtcStats.setRoomUrl(selectRtcStatsRoomUrl(getState()));
    },
});

startAppListening({
    actionCreator: doAppStop,
    effect: (_, { getState }) => {
        // otherwise doDisconnectRtc closes rtcstats and ends the session
        if (selectShouldDisconnectRtc(getState())) return;

        selectRtcManager(getState())?.rtcStatsDisconnect();
        endRtcStatsSession();
    },
});

startAppListening({
    actionCreator: stopScreenshare,
    effect: ({ payload }, { getState }) => {
        const { stream } = payload;
        const { rtcManager } = selectRtcConnectionRaw(getState());

        rtcManager?.removeScreenshareStream(stream);
    },
});

startAppListening({
    actionCreator: audioOnlyModeToggled,
    effect: (_, { getState }) => {
        const state = getState();
        const rtcManager = selectRtcManager(state);

        rtcManager?.setAudioOnly(selectIsAudioOnlyModeEnabled(state));
    },
});

startAppListening({
    actionCreator: rtcManagerCreated,
    effect: ({ payload: rtcManager }, { getState }) => {
        // Re-apply audio-only mode when the rtc manager is recreated
        if (selectIsAudioOnlyModeEnabled(getState())) {
            rtcManager.setAudioOnly(true);
        }
    },
});

startAppListening({
    actionCreator: rtcEvents.clientConnectionStatusChanged,
    effect: (_, { dispatch, getState }) => {
        const localParticipant = selectLocalParticipantRaw(getState());

        dispatch(rtcClientConnectionStatusChanged({ localParticipantId: localParticipant.id }));
    },
});

startAppListening({
    actionCreator: doStartLocalMedia.fulfilled,
    effect: ({ payload }, { getState }) => {
        const { rtcManager, rtcManagerInitialized } = selectRtcConnectionRaw(getState());
        if (!rtcManager || !rtcManagerInitialized) return;

        const isCameraEnabled = selectIsCameraEnabled(getState());
        const isMicrophoneEnabled = selectIsMicrophoneEnabled(getState());
        const { stream } = payload;

        if (stream) {
            rtcManager.addCameraStream(stream, { audioPaused: !isMicrophoneEnabled, videoPaused: !isCameraEnabled });
        }
    },
});

startAppListening({
    actionCreator: signalEvents.clientLeft,
    effect: (action, { getState }) => {
        const rtcManager = selectRtcManager(getState());
        rtcManager?.disconnect(action.payload.clientId, action.payload.eventClaim);
    },
});

export const selectShouldConnectRtc = createSelector(
    selectRtcStatus,
    selectAppIsActive,
    selectRtcDispatcherCreated,
    selectRtcIsCreatingDispatcher,
    selectSignalConnectionSocket,
    (rtcStatus, appIsActive, dispatcherCreated, isCreatingDispatcher, signalSocket) => {
        if (appIsActive && rtcStatus === "inactive" && !dispatcherCreated && !isCreatingDispatcher && signalSocket) {
            return true;
        }
        return false;
    },
);

createReactor([selectShouldConnectRtc], ({ dispatch }, shouldConnectRtc) => {
    if (shouldConnectRtc) {
        dispatch(doConnectRtc());
    }
});

export const selectShouldInitializeRtc = createSelector(
    selectRtcManager,
    selectRtcManagerInitialized,
    selectLocalMediaStatus,
    (rtcManager, rtcManagerInitialized, localMediaStatus) => {
        if (localMediaStatus === "started" && rtcManager && !rtcManagerInitialized) {
            return true;
        }
        return false;
    },
);

createReactor([selectShouldInitializeRtc], ({ dispatch }, shouldInitializeRtc) => {
    if (shouldInitializeRtc) {
        dispatch(doRtcManagerInitialize());
    }
});

// Disonnect and clean up

export const selectShouldDisconnectRtc = createSelector(selectRtcStatus, selectAppIsActive, (status, appIsActive) => {
    if (!appIsActive && !["inactive", "disconnected"].includes(status)) {
        return true;
    }
    return false;
});

createReactor([selectShouldDisconnectRtc], ({ dispatch }, shouldDisconnectRtc) => {
    if (shouldDisconnectRtc) {
        dispatch(doDisconnectRtc());
    }
});

// Let the rtc manager know which remote video tracks are screenshares, so that
// audio-only mode keeps them flowing (only used by P2P)
createReactor(
    [selectRtcManager, selectRemoteScreenshareVideoTrackIds],
    (_, rtcManager, remoteScreenshareVideoTrackIds) => {
        rtcManager?.setRemoteScreenshareVideoTrackIds(remoteScreenshareVideoTrackIds);
    },
);

// react accept streams
export const selectStreamsToAccept = createSelector(
    selectRtcStatus,
    selectRemoteClients,
    selectBreakoutCurrentId,
    selectSpotlights,
    selectAppIgnoreBreakoutGroups,
    (rtcStatus, remoteParticipants, breakoutCurrentId, spotlights, ignoreBreakoutGroups) => {
        if (rtcStatus !== "ready") {
            return [];
        }

        const upd = [];
        // This should actually use remoteClientViews for its handling
        for (const client of remoteParticipants) {
            const { streams, id: clientId, newJoiner } = client;

            const clientSpotlight = spotlights.find((s) => s.clientId === client.id && s.streamId === CAMERA_STREAM_ID);

            for (let i = 0; i < streams.length; i++) {
                let streamId = streams[i].id;
                let state = streams[i].state;

                if (streams?.length > 1 && streams[1].id === CAMERA_STREAM_ID) {
                    // Handle case where we get reversed streams from signal-server
                    // To avoid sending 2 ready_to_receieve_offer and potentially ending up in failed ice state
                    if (i === 0) {
                        streamId = streams[1].id;
                        state = streams[1].state;
                    } else if (i === 1) {
                        streamId = streams[0].id;
                        state = streams[0].state;
                    }
                }

                if (
                    (!client.breakoutGroup && !breakoutCurrentId) || // Accept when both in falsy group
                    client.breakoutGroup === breakoutCurrentId || // Accept all in same breakout group
                    (!client.breakoutGroup && clientSpotlight) ||
                    ignoreBreakoutGroups // Accept all when ignoring breakout groups
                ) {
                    // Already connected
                    if (state === "done_accept") continue;
                    upd.push({
                        clientId,
                        streamId,
                        state: `${newJoiner && streamId === CAMERA_STREAM_ID ? "new" : "to"}_accept` as StreamState,
                    });
                } else {
                    // Already disconnected
                    if (state === "done_unaccept") continue;
                    upd.push({ clientId, streamId, state: "to_unaccept" as StreamState });
                }
            }
        }
        return upd;
    },
);

createReactor(
    [selectStreamsToAccept, selectIsAcceptingStreams],
    ({ dispatch }, streamsToAccept, isAcceptingStreams) => {
        if (0 < streamsToAccept.length && !isAcceptingStreams) {
            dispatch(doHandleAcceptStreams(streamsToAccept));
        }
    },
);
