import { AsyncThunk, ActionCreatorWithPayload, PayloadAction, createSlice, isAnyOf } from "@reduxjs/toolkit";
import { rtcStats } from "@whereby.com/media";
import { RootState } from "../store";
import { ThunkConfig, createAppThunk } from "../thunk";
import { createReactor, startAppListening } from "../listenerMiddleware";
import {
    rtcManagerCreated,
    selectRtcConnectionRaw,
    selectRtcManagerInitialized,
    selectRtcStatus,
} from "./rtcConnection";
import { selectAppExternalId, selectAppRoomName } from "./app";
import { isPageReload, PAGE_LOAD_ID, readRoomSession, writeRoomSession } from "../../utils/roomSessionStorage";
import { selectOrganizationId, selectOrganizationPreferences } from "./organization";
import { doEnableAudio, doEnableVideo, setDisplayName } from "./localParticipant";
import { selectLocalParticipantDisplayName, selectSelfId } from "./localParticipant/selectors";
import { selectAuthorizationRoleName } from "./authorization";
import {
    selectSignalStatus,
    socketConnected,
    socketConnecting,
    socketDisconnected,
    socketReconnecting,
} from "./signalConnection";
import { selectDeviceId } from "./deviceCredentials";
import { doSetDevice, selectIsCameraEnabled, selectIsMicrophoneEnabled, selectLocalMediaStream } from "./localMedia";
import { doStartScreenshare, selectLocalScreenshareStream, stopScreenshare } from "./localScreenshare";
import { selectRoomConnectionSessionId, selectRoomConnectionStatus } from "./roomConnection/selectors";
import { selectRoomMode } from "./room";
import { signalEvents } from "./signalConnection/actions";
import { selectCloudRecordingIsInitiator, selectIsCloudRecording } from "./cloudRecording";
import { selectLiveTranscriptionIsInitiator, selectIsLiveTranscription } from "./liveTranscription";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RtcAnalyticsCustomEvent<T = any> = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    actions: Array<ActionCreatorWithPayload<any> | AsyncThunk<any, any, ThunkConfig>["fulfilled"]> | null;
    rtcEventName: string;
    getValue: (state: RootState) => T;
    getOutput: (value: T) => unknown;
};

function createRtcAnalyticsCustomEvent<T>(parameters: RtcAnalyticsCustomEvent<T>): RtcAnalyticsCustomEvent<T> {
    return parameters;
}

const getScreenshareTracks = (state: RootState) =>
    selectLocalScreenshareStream(state)
        ?.getTracks()
        .map((track) => ({ id: track.id, kind: track.kind, label: track.label }));

export const rtcAnalyticsCustomEvents: { [key: string]: RtcAnalyticsCustomEvent } = {
    audioEnabled: createRtcAnalyticsCustomEvent({
        actions: [doEnableAudio.fulfilled],
        rtcEventName: "audioEnabled",
        getValue: (state: RootState) => selectIsMicrophoneEnabled(state),
        getOutput: (value) => ({ enabled: value }),
    }),
    videoEnabled: createRtcAnalyticsCustomEvent({
        actions: [doEnableVideo.fulfilled],
        rtcEventName: "videoEnabled",
        getValue: (state: RootState) => selectIsCameraEnabled(state),
        getOutput: (value) => ({ enabled: value }),
    }),
    localStream: createRtcAnalyticsCustomEvent({
        actions: [doSetDevice.fulfilled],
        rtcEventName: "localStream",
        getValue: (state: RootState) =>
            selectLocalMediaStream(state)
                ?.getTracks()
                .map((track) => ({ id: track.id, kind: track.kind, label: track.label })),
        getOutput: (value) => ({ stream: value }),
    }),
    localScreenshareStream: createRtcAnalyticsCustomEvent({
        actions: [doStartScreenshare.fulfilled],
        rtcEventName: "localScreenshareStream",
        getValue: getScreenshareTracks,
        getOutput: (value) => ({ tracks: value }),
    }),
    localScreenshareStreamStopped: createRtcAnalyticsCustomEvent({
        actions: [stopScreenshare],
        rtcEventName: "localScreenshareStream",
        // same value as the start, so it's only sent on a real stop
        getValue: getScreenshareTracks,
        getOutput: () => ({}),
    }),
    displayName: createRtcAnalyticsCustomEvent({
        actions: [setDisplayName],
        rtcEventName: "displayName",
        getValue: (state: RootState) => {
            const displayName = selectLocalParticipantDisplayName(state);
            const prefs = selectOrganizationPreferences(state);

            return prefs?.hideInsightsDisplayNames ? "[[redacted]]" : displayName;
        },
        getOutput: (value) => ({ displayName: value }),
    }),
    clientId: createRtcAnalyticsCustomEvent({
        actions: null,
        rtcEventName: "clientId",
        getValue: (state: RootState) => selectSelfId(state),
        getOutput: (value) => ({ clientId: value }),
    }),
    deviceId: createRtcAnalyticsCustomEvent({
        actions: null,
        rtcEventName: "deviceId",
        getValue: (state: RootState) => selectDeviceId(state),
        getOutput: (value) => ({ deviceId: value }),
    }),
    externalId: createRtcAnalyticsCustomEvent({
        actions: null,
        rtcEventName: "externalId",
        getValue: (state: RootState) => selectAppExternalId(state),
        getOutput: (value) => ({ externalId: value }),
    }),
    organizationId: createRtcAnalyticsCustomEvent({
        actions: null,
        rtcEventName: "organizationId",
        getValue: (state: RootState) => selectOrganizationId(state),
        getOutput: (value) => ({ organizationId: value }),
    }),
    signalConnectionStatus: createRtcAnalyticsCustomEvent({
        actions: [socketConnecting, socketConnected, socketDisconnected, socketReconnecting, signalEvents.disconnect],
        rtcEventName: "signalConnectionStatus",
        getValue: (state: RootState) => selectSignalStatus(state),
        getOutput: (value) => ({ status: value }),
    }),
    recording: createRtcAnalyticsCustomEvent({
        actions: [signalEvents.newClient, signalEvents.cloudRecordingStopped],
        rtcEventName: "recording",
        getValue: (state: RootState) => ({
            local: false,
            cloud: !!(selectIsCloudRecording(state) && selectCloudRecordingIsInitiator(state)),
        }),
        getOutput: (value) => value,
    }),
    transcribing: createRtcAnalyticsCustomEvent({
        actions: [signalEvents.liveTranscriptionStarted, signalEvents.liveTranscriptionStopped],
        rtcEventName: "transcribing",
        getValue: (state: RootState) => ({
            local: false,
            cloud: !!(selectIsLiveTranscription(state) && selectLiveTranscriptionIsInitiator(state)),
        }),
        getOutput: (value) => value,
    }),
    roomSessionId: createRtcAnalyticsCustomEvent({
        actions: [
            signalEvents.newClient,
            signalEvents.roomJoined,
            signalEvents.roomSessionEnded,
            signalEvents.clientLeft,
        ],
        rtcEventName: "roomSessionId",
        getValue: (state: RootState) => selectRoomConnectionSessionId(state),
        getOutput: (value) => ({ roomSessionId: value }),
    }),
    rtcConnectionStatus: createRtcAnalyticsCustomEvent({
        actions: [rtcManagerCreated, socketReconnecting, signalEvents.roomJoined],
        rtcEventName: "rtcConnectionStatus",
        getValue: (state: RootState) => selectRtcStatus(state),
        getOutput: (value) => ({ status: value }),
    }),
    userRole: createRtcAnalyticsCustomEvent({
        actions: null,
        rtcEventName: "userRole",
        getValue: (state: RootState) => selectAuthorizationRoleName(state),
        getOutput: (value) => ({ role: value }),
    }),
    roomMode: createRtcAnalyticsCustomEvent({
        actions: null,
        rtcEventName: "roomMode",
        getValue: (state: RootState) => selectRoomMode(state),
        getOutput: (value) => ({ roomMode: value }),
    }),
};

const rtcCustomEventActions = Object.values(rtcAnalyticsCustomEvents)
    .flatMap(({ actions }) => actions?.map((action) => action) ?? null)
    .filter(
        (
            action,
        ): action is
            | ActionCreatorWithPayload<unknown, string>
            | AsyncThunk<unknown, unknown, ThunkConfig>["fulfilled"] => action !== null,
    );

const makeComparable = (value: unknown) => {
    if (typeof value === "object") return JSON.stringify(value);

    return value;
};

/**
 * Reducer
 */

export interface rtcAnalyticsState {
    reportedValues: { [key: string]: unknown };
}

export const rtcAnalyticsSliceInitialState: rtcAnalyticsState = {
    reportedValues: {},
};

export const rtcAnalyticsSlice = createSlice({
    name: "rtcAnalytics",
    initialState: rtcAnalyticsSliceInitialState,
    reducers: {
        updateReportedValues(state, action: PayloadAction<{ rtcEventName: string; value: unknown }>) {
            return {
                ...state,
                reportedValues: {
                    ...state.reportedValues,
                    [action.payload.rtcEventName]: action.payload.value,
                },
            };
        },
    },
});

/**
 * Action creators
 */
export const { updateReportedValues } = rtcAnalyticsSlice.actions;

// sends the event if its value changed since it was last sent
const sendIfChanged = (
    rtcCustomEvent: RtcAnalyticsCustomEvent,
    state: RootState,
    dispatch: (action: ReturnType<typeof updateReportedValues>) => void,
) => {
    const rtcManager = selectRtcConnectionRaw(state).rtcManager;
    if (!rtcManager) return;

    const { getValue, getOutput, rtcEventName } = rtcCustomEvent;

    const value = getValue(state);
    const comparableValue = makeComparable(value);

    if (state.rtcAnalytics.reportedValues?.[rtcEventName] !== comparableValue) {
        const output = { ...(getOutput(value) as Record<string, unknown>), _time: Date.now() };
        rtcManager.sendStatsCustomEvent(rtcEventName, output);
        dispatch(updateReportedValues({ rtcEventName, value: comparableValue }));
    }
};

export const doRtcAnalyticsCustomEventsInitialize = createAppThunk(() => (dispatch, getState) => {
    const state = getState();
    const rtcManager = selectRtcConnectionRaw(state).rtcManager;

    if (!rtcManager) return;

    // getState() for each, as the two screenshare entries share one reported value
    Object.values(rtcAnalyticsCustomEvents).forEach((rtcCustomEvent) =>
        sendIfChanged(rtcCustomEvent, getState(), dispatch),
    );
});

startAppListening({
    matcher: isAnyOf(...rtcCustomEventActions),
    effect: ({ type }, { getState, dispatch }) => {
        Object.values(rtcAnalyticsCustomEvents)
            .filter(({ actions }) => actions?.map((a) => a.type).includes(type))
            .forEach((rtcCustomEvent) => sendIfChanged(rtcCustomEvent, getState(), dispatch));
    },
});

// not kept in state, so sent from roomJoined
startAppListening({
    actionCreator: signalEvents.roomJoined,
    effect: ({ payload }, { getState, dispatch }) => {
        if ("error" in payload) return;

        const sfuServer = payload.room.sfuServer ?? null;
        const comparableValue = makeComparable(sfuServer);
        if (getState().rtcAnalytics.reportedValues?.sfuServer === comparableValue) return;

        rtcStats.sendEvent("sfuServer", { sfuServer, _time: Date.now() });
        dispatch(updateReportedValues({ rtcEventName: "sfuServer", value: comparableValue }));
    },
});

const ROOM_SESSION_UPDATE_INTERVAL_MS = 30 * 1000;
// joining sooner after the last update is a reload
const RELOAD_THRESHOLD_MS = ROOM_SESSION_UPDATE_INTERVAL_MS * 2;

startAppListening({
    actionCreator: signalEvents.roomJoined,
    effect: async ({ payload }, { getState, dispatch, condition, cancelActiveListeners }) => {
        if ("error" in payload) return;
        const roomName = selectAppRoomName(getState());
        if (!roomName) return;
        cancelActiveListeners();

        const stored = readRoomSession(roomName);
        const now = Date.now();
        // a duplicated tab copies it, so counts too
        if (stored && stored.pageLoadId !== PAGE_LOAD_ID && stored.lastSeen > now - RELOAD_THRESHOLD_MS) {
            const roomSessionId = selectRoomConnectionSessionId(getState());
            const deviceId = selectDeviceId(getState());
            rtcStats.sendEvent("reload", {
                inMeeting: !!roomSessionId && roomSessionId === stored.roomSessionId,
                duplicateDeviceId: payload.room.clients.some(
                    (client) => client.id !== payload.selfId && client.deviceId === deviceId,
                ),
                pageReloaded: isPageReload(),
                _time: now,
            });
        }

        // kept up to date while in the room, and when the session starts or ends
        while (selectRoomConnectionStatus(getState()) === "connected") {
            const roomSessionId = selectRoomConnectionSessionId(getState()) ?? null;
            const storageError = writeRoomSession(roomName, {
                pageLoadId: PAGE_LOAD_ID,
                lastSeen: Date.now(),
                roomSessionId,
            });
            // reload can't be told without it
            if (storageError && getState().rtcAnalytics.reportedValues?.reloadStorageUnavailable !== storageError) {
                rtcStats.sendEvent("reloadStorageUnavailable", { reason: storageError, _time: Date.now() });
                dispatch(updateReportedValues({ rtcEventName: "reloadStorageUnavailable", value: storageError }));
            }
            await condition(
                (_, state) =>
                    selectRoomConnectionStatus(state) !== "connected" ||
                    (selectRoomConnectionSessionId(state) ?? null) !== roomSessionId,
                ROOM_SESSION_UPDATE_INTERVAL_MS,
            );
        }
    },
});

/**
 * Reactors
 */

createReactor([selectRtcManagerInitialized], ({ dispatch }, selectRtcManagerInitialized) => {
    if (selectRtcManagerInitialized) {
        dispatch(doRtcAnalyticsCustomEventsInitialize());
    }
});
