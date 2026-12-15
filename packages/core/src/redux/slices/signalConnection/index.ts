import { createSlice, ThunkDispatch, PayloadAction, createSelector, UnknownAction } from "@reduxjs/toolkit";
import { RootState } from "../../store";
import { createAppThunk } from "../../thunk";
import { addAppListener, createReactor, startAppListening } from "../../listenerMiddleware";
import { selectDeviceCredentialsRaw } from "../deviceCredentials";

import {
    AudioEnableRequestedEvent,
    AudioEnabledEvent,
    BreakoutGroupJoinedEvent,
    ChatMessage,
    ChatMessageRemoved,
    ChatMessageError,
    isFileShareError,
    ClientKickedEvent,
    ClientLeftEvent,
    ClientMetadataReceivedEvent,
    ClientUnableToJoinEvent,
    CloudRecordingStartedEvent,
    KnockAcceptedEvent,
    KnockOnHoldEvent,
    KnockRejectedEvent,
    KnockerLeftEvent,
    LiveCaptionsStartedEvent,
    LiveCaptionEvent,
    LiveTranscriptionStartedEvent,
    LiveTranscriptionStoppedEvent,
    NewClientEvent,
    RoomIntegrationStartedEvent,
    RoomIntegrationStoppedEvent,
    RoomIntegrationPropsUpdatedEvent,
    RoomIntegrationEnabledEvent,
    RoomIntegrationDisabledEvent,
    RoomJoinedEvent,
    RoomKnockedEvent,
    RoomLockedEvent,
    RoomSessionEndedEvent,
    ScreenshareStartedEvent,
    ScreenshareStoppedEvent,
    ScreenshareEnableRequestedEvent,
    ServerSocket,
    SpotlightAddedEvent,
    SpotlightRemovedEvent,
    SpotlightOrderSwappedEvent,
    SpotlightOrderSwappedError,
    VideoEnabledEvent,
    VideoEnableRequestedEvent,
    BreakoutSessionUpdatedEvent,
    LiveCaptionsStoppedEvent,
} from "@whereby.com/media";
import { Credentials } from "../../../api";
import { doAppStart, selectAppIsActive } from "../app";
import { selectRoomConnectionError } from "../roomConnection/selectors";
import { createSignalDisconnectEvent, signalEvents } from "./actions";
export { signalEvents } from "./actions";

function forwardSocketEvents(socket: ServerSocket, dispatch: ThunkDispatch<RootState, unknown, UnknownAction>) {
    socket.on("room_joined", (payload: RoomJoinedEvent) => dispatch(signalEvents.roomJoined(payload)));
    socket.on("new_client", (payload: NewClientEvent) => dispatch(signalEvents.newClient(payload)));
    socket.on("client_left", (payload: ClientLeftEvent) => dispatch(signalEvents.clientLeft(payload)));
    socket.on("client_kicked", (payload: ClientKickedEvent) => dispatch(signalEvents.clientKicked(payload)));
    socket.on("client_unable_to_join", (payload: ClientUnableToJoinEvent) =>
        dispatch(signalEvents.clientUnableToJoin(payload)),
    );
    socket.on("audio_enabled", (payload: AudioEnabledEvent) => dispatch(signalEvents.audioEnabled(payload)));
    socket.on("video_enabled", (payload: VideoEnabledEvent) => dispatch(signalEvents.videoEnabled(payload)));
    socket.on("audio_enable_requested", (payload: AudioEnableRequestedEvent) =>
        dispatch(signalEvents.audioEnableRequested(payload)),
    );
    socket.on("client_metadata_received", (payload: ClientMetadataReceivedEvent) =>
        dispatch(signalEvents.clientMetadataReceived(payload)),
    );
    socket.on("chat_message", (payload: ChatMessage | ChatMessageError) => {
        if (isFileShareError(payload)) {
            dispatch(signalEvents.fileSharingError(payload));
            return;
        }
        dispatch(signalEvents.chatMessage(payload));
    });
    socket.on("chat_message_removed", (payload: ChatMessageRemoved) =>
        dispatch(signalEvents.chatMessageRemoved(payload)),
    );
    socket.on("disconnect", (reason?: string) =>
        dispatch(signalEvents.disconnect(createSignalDisconnectEvent(reason))),
    );
    socket.on("room_knocked", (payload: RoomKnockedEvent) => dispatch(signalEvents.roomKnocked(payload)));
    socket.on("room_left", () => dispatch(signalEvents.roomLeft()));
    socket.on("room_locked", (payload: RoomLockedEvent) => dispatch(signalEvents.roomLocked(payload)));
    socket.on("room_session_ended", (payload: RoomSessionEndedEvent) =>
        dispatch(signalEvents.roomSessionEnded(payload)),
    );
    socket.on("knocker_left", (payload: KnockerLeftEvent) => dispatch(signalEvents.knockerLeft(payload)));
    socket.on("knock_handled", (payload: KnockAcceptedEvent | KnockOnHoldEvent | KnockRejectedEvent) =>
        dispatch(signalEvents.knockHandled(payload)),
    );
    socket.on("screenshare_started", (payload: ScreenshareStartedEvent) =>
        dispatch(signalEvents.screenshareStarted(payload)),
    );
    socket.on("screenshare_stopped", (payload: ScreenshareStoppedEvent) =>
        dispatch(signalEvents.screenshareStopped(payload)),
    );
    socket.on("screenshare_enable_requested", (payload: ScreenshareEnableRequestedEvent) =>
        dispatch(signalEvents.screenshareEnableRequested(payload)),
    );
    socket.on("cloud_recording_started", (payload: CloudRecordingStartedEvent) =>
        dispatch(signalEvents.cloudRecordingStarted(payload)),
    );
    socket.on("cloud_recording_stopped", () => dispatch(signalEvents.cloudRecordingStopped()));
    socket.on("streaming_stopped", () => dispatch(signalEvents.streamingStopped()));
    socket.on("spotlight_added", (payload: SpotlightAddedEvent) => dispatch(signalEvents.spotlightAdded(payload)));
    socket.on("spotlight_removed", (payload: SpotlightRemovedEvent) =>
        dispatch(signalEvents.spotlightRemoved(payload)),
    );
    socket.on("spotlight_order_swapped", (payload: SpotlightOrderSwappedEvent | SpotlightOrderSwappedError) =>
        dispatch(signalEvents.spotlightOrderSwapped(payload)),
    );
    socket.on("live_transcription_started", (payload: LiveTranscriptionStartedEvent) =>
        dispatch(signalEvents.liveTranscriptionStarted(payload)),
    );
    socket.on("live_transcription_stopped", (payload: LiveTranscriptionStoppedEvent) =>
        dispatch(signalEvents.liveTranscriptionStopped(payload)),
    );
    socket.on("live_captions_started", (payload: LiveCaptionsStartedEvent) =>
        dispatch(signalEvents.liveCaptionsStarted(payload)),
    );
    socket.on("live_captions_stopped", (payload: LiveCaptionsStoppedEvent) =>
        dispatch(signalEvents.liveCaptionsStopped(payload)),
    );
    socket.on("live_caption", (payload: LiveCaptionEvent) => dispatch(signalEvents.liveCaption(payload)));
    socket.on("video_enable_requested", (payload: VideoEnableRequestedEvent) =>
        dispatch(signalEvents.videoEnableRequested(payload)),
    );
    socket.on("breakout_group_joined", (payload: BreakoutGroupJoinedEvent) =>
        dispatch(signalEvents.breakoutGroupJoined(payload)),
    );
    socket.on("breakout_session_updated", (payload: BreakoutSessionUpdatedEvent) =>
        dispatch(signalEvents.breakoutSessionUpdated(payload)),
    );
    socket.on("room_integration_started", (payload: RoomIntegrationStartedEvent) =>
        dispatch(signalEvents.roomIntegrationStarted(payload)),
    );
    socket.on("room_integration_stopped", (payload: RoomIntegrationStoppedEvent) =>
        dispatch(signalEvents.roomIntegrationStopped(payload)),
    );
    socket.on("room_integration_props_updated", (payload: RoomIntegrationPropsUpdatedEvent) =>
        dispatch(signalEvents.roomIntegrationPropsUpdated(payload)),
    );
    socket.on("room_integration_enabled", (payload: RoomIntegrationEnabledEvent) =>
        dispatch(signalEvents.roomIntegrationEnabled(payload)),
    );
    socket.on("room_integration_disabled", (payload: RoomIntegrationDisabledEvent) =>
        dispatch(signalEvents.roomIntegrationDisabled(payload)),
    );
    socket.on("breakout_move_to_group", () => dispatch(signalEvents.breakoutMoveToGroup()));
    socket.on("breakout_move_to_main", () => dispatch(signalEvents.breakoutMoveToMain()));
    socket.on("breakout_ending", () => dispatch(signalEvents.breakoutEnding()));
    socket.on("breakout_timer_ended", () => dispatch(signalEvents.breakoutTimerEnded()));
    socket.on("breakout_timer_extended", () => dispatch(signalEvents.breakoutTimerExtended()));
}

function createSocket(signalBaseUrl: string) {
    const parsedUrl = new URL(signalBaseUrl);
    const socketHost = parsedUrl.origin;

    const socketOverrides = {
        autoConnect: false,
    };

    return new ServerSocket(socketHost, socketOverrides);
}

/**
 * Reducer
 */
export interface SignalConnectionState {
    deviceIdentified: boolean;
    isIdentifyingDevice: boolean;
    status: "ready" | "connecting" | "connected" | "disconnected" | "reconnecting"; // the state of the underlying socket.io connection
    socket: ServerSocket | null;
    lastDisconnectReason: string;
}

export const signalConnectionSliceInitialState: SignalConnectionState = {
    deviceIdentified: false,
    isIdentifyingDevice: false,
    status: "ready",
    socket: null,
    lastDisconnectReason: "",
};

export const signalConnectionSlice = createSlice({
    name: "signalConnection",
    initialState: signalConnectionSliceInitialState,
    reducers: {
        socketConnecting: (state) => {
            return {
                ...state,
                status: "connecting",
            };
        },
        socketConnected: (state, action: PayloadAction<ServerSocket>) => {
            return {
                ...state,
                socket: action.payload,
                status: "connected",
            };
        },
        socketDisconnected: (state) => {
            return {
                ...state,
                socket: null,
                deviceIdentified: false,
                status: "disconnected",
            };
        },
        socketReconnecting: (state) => {
            return {
                ...state,
                status: "reconnecting",
            };
        },
        deviceIdentifying: (state) => {
            return {
                ...state,
                isIdentifyingDevice: true,
            };
        },
        deviceIdentified: (state) => {
            return {
                ...state,
                deviceIdentified: true,
                isIdentifyingDevice: false,
            };
        },
    },
    extraReducers: (builder) => {
        builder.addCase(signalEvents.disconnect, (state, action) => {
            return {
                ...state,
                deviceIdentified: false,
                status: "disconnected",
                lastDisconnectReason: action.payload.reason ?? "",
            };
        });
    },
});

export const {
    deviceIdentifying,
    deviceIdentified,
    socketConnected,
    socketConnecting,
    socketDisconnected,
    socketReconnecting,
} = signalConnectionSlice.actions;

/**
 * Action creators
 */
export const doSignalConnect = createAppThunk(() => {
    return (dispatch, getState, { services }) => {
        if (selectSignalConnectionSocket(getState())) {
            return;
        }

        dispatch(socketConnecting());

        const socket = createSocket(services.signalBaseUrl);

        socket.on("connect", () => dispatch(socketConnected(socket)));
        socket.on("device_identified", () => dispatch(deviceIdentified()));
        socket.getManager().on("reconnect", () => dispatch(socketReconnecting()));
        forwardSocketEvents(socket, dispatch);

        const unsubscribeJoinEnded = dispatch(
            addAppListener({
                predicate: (_, state) =>
                    !!selectRoomConnectionError(state) || (!selectAppIsActive(state) && !socket.isConnected()),
                effect: (_, { getState }) => {
                    stopListening();
                    socket.disconnect();

                    if (selectSignalStatus(getState()) !== "disconnected") {
                        dispatch(socketDisconnected());
                    }
                },
            }),
        );
        const unsubscribeNextJoin = dispatch(
            addAppListener({ actionCreator: doAppStart, effect: () => stopListening() }),
        );
        const stopListening = () => {
            unsubscribeJoinEnded();
            unsubscribeNextJoin();
        };

        socket.connect();
    };
});

export const doSignalIdentifyDevice = createAppThunk(
    ({ deviceCredentials }: { deviceCredentials: Credentials }) =>
        (dispatch, getState) => {
            const state = getState();
            const signalSocket = selectSignalConnectionSocket(state);
            const deviceIdentified = selectSignalConnectionDeviceIdentified(state);

            if (!signalSocket) {
                return;
            }

            if (deviceIdentified) {
                return;
            }

            signalSocket.emit("identify_device", { deviceCredentials });
            dispatch(deviceIdentifying());
        },
);

export const doSignalDisconnect = createAppThunk(() => (dispatch, getState) => {
    const state = getState();
    const signalStatus = selectSignalStatus(state);

    if (signalStatus === "connected") {
        const socket = selectSignalConnectionRaw(state).socket;

        socket?.disconnect();
        dispatch(socketDisconnected());
    }
});

/**
 * Selectors
 */
export const selectSignalConnectionRaw = (state: RootState) => state.signalConnection;
export const selectSignalIsIdentifyingDevice = (state: RootState) => state.signalConnection.isIdentifyingDevice;
export const selectSignalConnectionDeviceIdentified = (state: RootState) => state.signalConnection.deviceIdentified;
export const selectSignalStatus = (state: RootState) => state.signalConnection.status;
export const selectSignalConnectionSocket = (state: RootState) => state.signalConnection.socket;
export const selectSignalLastDisconnectReason = (state: RootState) => state.signalConnection.lastDisconnectReason;

/**
 * Reactors
 */

export const selectShouldConnectSignal = createSelector(
    selectAppIsActive,
    selectSignalStatus,
    (appIsActive, signalStatus) => {
        if (appIsActive && ["ready", "reconnecting"].includes(signalStatus)) {
            return true;
        }
        return false;
    },
);

createReactor([selectShouldConnectSignal], ({ dispatch }, shouldConnectSignal) => {
    if (shouldConnectSignal) {
        dispatch(doSignalConnect());
    }
});

export const selectShouldIdentifyDevice = createSelector(
    selectDeviceCredentialsRaw,
    selectSignalStatus,
    selectSignalConnectionDeviceIdentified,
    selectSignalIsIdentifyingDevice,
    (deviceCredentialsRaw, signalStatus, deviceIdentified, isIdentifyingDevice) => {
        if (deviceCredentialsRaw.data && signalStatus === "connected" && !deviceIdentified && !isIdentifyingDevice) {
            return true;
        }
        return false;
    },
);

createReactor(
    [selectShouldIdentifyDevice, selectDeviceCredentialsRaw],
    ({ dispatch }, shouldIdentifyDevice, deviceCredentialsRaw) => {
        if (shouldIdentifyDevice && deviceCredentialsRaw.data) {
            dispatch(doSignalIdentifyDevice({ deviceCredentials: deviceCredentialsRaw.data }));
        }
    },
);

startAppListening({
    actionCreator: signalEvents.roomLeft,
    effect: (_, { dispatch }) => {
        dispatch(doSignalDisconnect());
    },
});

startAppListening({
    actionCreator: signalEvents.clientKicked,
    effect: (_, { dispatch }) => {
        dispatch(doSignalDisconnect());
    },
});
