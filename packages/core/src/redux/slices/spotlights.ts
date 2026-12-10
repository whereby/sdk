import { createSelector, createSlice, isAnyOf } from "@reduxjs/toolkit";
import { RootState } from "../store";
import { ClientView } from "../types";
import {
    AddSpotlightRequest,
    CAMERA_STREAM_ID,
    type RemoveSpotlightRequest,
    type Spotlight,
    type SwapSpotlightOrderRequest,
} from "@whereby.com/media";
import { selectSignalConnectionRaw, signalEvents } from "./signalConnection";
import { selectLocalParticipantRaw } from "./localParticipant/selectors";
import { createAppAuthorizedThunk, createAppThunk } from "../thunk";
import { selectIsAuthorizedToSpotlight } from "./authorization";
import { selectAllClientViews } from "./room";
import { doStartScreenshare, stopScreenshare } from "./localScreenshare";
import { startAppListening } from "../listenerMiddleware";

/**
 * State mapping utils
 */

export function streamIdForClient({ isPresentation, stream }: Pick<ClientView, "isPresentation" | "stream">) {
    // outboundId and inboundId are the streamId's used by SFU V2
    return isPresentation ? (stream?.outboundId ?? stream?.inboundId ?? stream?.id) : CAMERA_STREAM_ID;
}

export function isClientSpotlighted({
    spotlights,
    isPresentation,
    clientId,
    stream,
}: {
    spotlights: Spotlight[];
    isPresentation?: boolean;
    clientId: string;
    stream: ClientView["stream"];
}) {
    return !!spotlights.find((s) => {
        const streamId = streamIdForClient({ isPresentation, stream });
        return s.clientId === clientId && s.streamId === streamId;
    });
}

function mergeSpotlight(spotlights: Spotlight[], spotlight: Spotlight) {
    const found = spotlights.find((s) => s.clientId === spotlight.clientId && s.streamId === spotlight.streamId);
    if (found) {
        return spotlights;
    }
    return spotlights.concat(spotlight);
}

const isSameSpotlight = (a: Spotlight, b: Spotlight) => a.clientId === b.clientId && a.streamId === b.streamId;

function swapSpotlights(spotlights: Spotlight[], source: Spotlight, target: Spotlight) {
    const index = spotlights.findIndex((s) => isSameSpotlight(s, source));
    const targetIndex = spotlights.findIndex((s) => isSameSpotlight(s, target));
    if (index < 0 || targetIndex < 0 || index === targetIndex) {
        return spotlights;
    }

    const swapped = [...spotlights];
    [swapped[index], swapped[targetIndex]] = [swapped[targetIndex], swapped[index]];
    return swapped;
}

function spotlightForClientView(clientViews: ClientView[], clientViewId: string): Spotlight | null {
    const clientView = clientViews.find((c) => c.id === clientViewId);
    const streamId = clientView && streamIdForClient(clientView);
    if (!clientView || !streamId) {
        return null;
    }
    return { clientId: clientView.clientId, streamId };
}

function mapSpotlightsToClientViews(spotlights: Spotlight[], clientViews: ClientView[]) {
    return spotlights.reduce((acc, s) => {
        const clientView = clientViews.find((c) => s.clientId === c.clientId && s.streamId === streamIdForClient(c));
        if (clientView && !acc.includes(clientView)) {
            acc.push(clientView);
        }
        return acc;
    }, [] as ClientView[]);
}

/**
 * Reducer
 */

export interface SpotlightsState {
    sorted: { clientId: string; streamId: string }[];
}

export const spotlightsSliceInitialState: SpotlightsState = {
    sorted: [],
};

export const spotlightsSlice = createSlice({
    name: "spotlights",
    initialState: spotlightsSliceInitialState,
    reducers: {
        addSpotlight(state, action: { payload: { clientId: string; streamId: string } }) {
            const { clientId, streamId } = action.payload;

            return {
                ...state,
                sorted: mergeSpotlight(state.sorted, { clientId, streamId }),
            };
        },
        removeSpotlight(state, action: { payload: { clientId: string; streamId: string } }) {
            const { clientId, streamId } = action.payload;

            return {
                ...state,
                sorted: state.sorted.filter((s) => !(s.clientId === clientId && s.streamId === streamId)),
            };
        },
    },
    extraReducers: (builder) => {
        builder.addCase(signalEvents.roomJoined, (state, action) => {
            if ("error" in action.payload) {
                return state;
            }

            const { room } = action.payload || {};

            if (room) {
                return {
                    ...state,
                    sorted: room.spotlights ?? state.sorted,
                };
            }

            return state;
        });
        builder.addCase(signalEvents.spotlightAdded, (state, action) => {
            const { clientId, streamId } = action.payload;
            return {
                ...state,
                sorted: mergeSpotlight(state.sorted, { clientId, streamId }),
            };
        });
        builder.addCase(signalEvents.spotlightRemoved, (state, action) => {
            const { clientId, streamId } = action.payload;
            return {
                ...state,
                sorted: state.sorted.filter((s) => !(s.clientId === clientId && s.streamId === streamId)),
            };
        });
        builder.addCase(signalEvents.spotlightOrderSwapped, (state, action) => {
            if ("error" in action.payload) {
                return state;
            }

            const { source, target } = action.payload;
            const sorted = swapSpotlights(state.sorted, source, target);
            return sorted === state.sorted ? state : { ...state, sorted };
        });
        builder.addMatcher(isAnyOf(signalEvents.clientKicked, signalEvents.clientLeft), (state, action) => {
            const { clientId } = action.payload;
            return {
                ...state,
                sorted: state.sorted.filter((s) => s.clientId !== clientId),
            };
        });
    },
});

/**
 * Action creators
 */

export const { addSpotlight, removeSpotlight } = spotlightsSlice.actions;

export const doSpotlightParticipant = createAppAuthorizedThunk(
    (state) => selectIsAuthorizedToSpotlight(state),
    ({ id }: { id: string }) =>
        (_, getState) => {
            const state = getState();
            const spotlight = spotlightForClientView(selectAllClientViews(state), id);

            if (!spotlight) {
                return;
            }
            const { socket } = selectSignalConnectionRaw(state);
            const payload: AddSpotlightRequest = spotlight;
            socket?.emit("add_spotlight", payload);
        },
);

// Anyone can take their own client views off the stage, as in the Whereby app; others' need canSpotlight.
export const doRemoveSpotlight = createAppThunk(({ id }: { id: string }) => (_, getState) => {
    const state = getState();
    const clientViews = selectAllClientViews(state);
    const isOwnClientView = !!clientViews.find((c) => c.id === id)?.isLocalClient;

    if (!isOwnClientView && !selectIsAuthorizedToSpotlight(state)) {
        console.warn("Not authorized to perform this action");
        return;
    }

    const spotlight = spotlightForClientView(clientViews, id);

    if (!spotlight) {
        return;
    }
    const { socket } = selectSignalConnectionRaw(state);
    const payload: RemoveSpotlightRequest = spotlight;
    socket?.emit("remove_spotlight", payload);
});

// The order changes when the server broadcasts spotlight_order_swapped
export const doSwapSpotlightOrder = createAppAuthorizedThunk(
    (state) => selectIsAuthorizedToSpotlight(state),
    ({ id, targetId }: { id: string; targetId: string }) =>
        (_, getState) => {
            const state = getState();
            const clientViews = selectAllClientViews(state);
            const spotlights = selectSpotlights(state);
            const toSpotlight = (clientViewId: string): Spotlight | null => {
                const spotlight = spotlightForClientView(clientViews, clientViewId);
                return spotlight && spotlights.some((s) => isSameSpotlight(s, spotlight)) ? spotlight : null;
            };

            const source = toSpotlight(id);
            const target = toSpotlight(targetId);

            if (!source || !target || isSameSpotlight(source, target)) {
                return;
            }

            const { socket } = selectSignalConnectionRaw(state);
            const payload: SwapSpotlightOrderRequest = { source, target };
            socket?.emit("swap_spotlight_order", payload);
        },
);

/**
 * Selectors
 */

export const selectSpotlightsRaw = (state: RootState) => state.spotlights;
export const selectSpotlights = (state: RootState) => state.spotlights.sorted;
export const selectIsLocalParticipantSpotlighted = createSelector(
    selectLocalParticipantRaw,
    selectSpotlights,
    (localParticipant, spotlights) => {
        return isClientSpotlighted({ clientId: localParticipant.id, stream: localParticipant.stream, spotlights });
    },
);
export const selectSpotlightedClientViews = createSelector(
    selectAllClientViews,
    selectSpotlights,
    (clientViews, spotlights) => {
        return mapSpotlightsToClientViews(spotlights, clientViews);
    },
);

/**
 * Reactors
 */

startAppListening({
    actionCreator: doStartScreenshare.fulfilled,
    effect: ({ payload }, { getState, dispatch }) => {
        const { stream } = payload;
        const state = getState();

        const localParticipant = selectLocalParticipantRaw(state);

        if (!localParticipant) {
            return;
        }

        dispatch(addSpotlight({ clientId: localParticipant.id, streamId: stream.id }));
    },
});

startAppListening({
    actionCreator: stopScreenshare,
    effect: ({ payload }, { getState, dispatch }) => {
        const { stream } = payload;
        const state = getState();

        const localParticipant = selectLocalParticipantRaw(state);

        if (!localParticipant) {
            return;
        }

        dispatch(removeSpotlight({ clientId: localParticipant.id, streamId: stream.id }));
    },
});
