import { PayloadAction, createSelector, createSlice } from "@reduxjs/toolkit";
import { RoleName } from "@whereby.com/media";
import { RootState } from "../store";
import { signalEvents } from "./signalConnection/actions";
import { doAppStart } from "./app";

const MODERATORS: RoleName[] = ["owner", "member", "host", "assistant"];

// Mirrors the server's role lists in roomPermissions.js, for the roles a client can join with. A check here may be
// looser than the server's but never stricter: the server refuses what it doesn't allow, but nothing gets past a
// client check that refuses what the server allows.
const ROOM_ACTION_PERMISSIONS_BY_ROLE = {
    canLockRoom: { claimed: MODERATORS, unclaimed: ["visitor", "granted_visitor"] },
    canRequestAudioEnable: { claimed: MODERATORS, unclaimed: MODERATORS },
    canRequestVideoEnable: { claimed: MODERATORS, unclaimed: MODERATORS },
    canRequestScreenshareEnable: { claimed: MODERATORS, unclaimed: MODERATORS },
    canKickClient: { claimed: MODERATORS, unclaimed: MODERATORS },
    canEndMeeting: { claimed: MODERATORS, unclaimed: MODERATORS },
    canAskToSpeak: { claimed: MODERATORS, unclaimed: MODERATORS },
    canSpotlight: { claimed: MODERATORS, unclaimed: MODERATORS },
    canManageBreakout: { claimed: MODERATORS, unclaimed: ["visitor", "granted_visitor"] },
    canManageRoomIntegration: {
        claimed: ["owner", "host", "assistant"],
        unclaimed: ["owner", "host", "assistant"],
    },
} satisfies Record<string, { claimed: RoleName[]; unclaimed: RoleName[] }>;

/**
 * Reducer
 */

export interface AuthorizationState {
    roomKey: string | null;
    assistantKey?: string | null;
    roleName: RoleName;
}

export const authorizationSliceInitialState: AuthorizationState = {
    roomKey: null,
    assistantKey: null,
    roleName: "none",
};

export const authorizationSlice = createSlice({
    name: "authorization",
    initialState: authorizationSliceInitialState,
    reducers: {
        setRoomKey: (state, action: PayloadAction<string | null>) => {
            return {
                ...state,
                roomKey: action.payload,
            };
        },
    },
    extraReducers: (builder) => {
        builder.addCase(doAppStart, (state, action) => {
            return {
                ...state,
                roomKey: action.payload.roomKey,
                assistantKey: action.payload.assistantKey,
            };
        });

        builder.addCase(signalEvents.roomJoined, (state, action) => {
            if ("error" in action.payload) {
                return state;
            }

            const { room, selfId } = action.payload || {};

            const client = room?.clients.find((c) => c.id === selfId);

            if (client) {
                return {
                    ...state,
                    roleName: client?.role.roleName || "none",
                };
            }

            return state;
        });
    },
});

/**
 * Action creators
 */

export const { setRoomKey } = authorizationSlice.actions;

/**
 * Selectors
 */

export const selectRoomKey = (state: RootState) => state.authorization.roomKey;
export const selectAssistantKey = (state: RootState) => state.authorization.assistantKey;

export const selectAuthorizationRoleName = (state: RootState) => state.authorization.roleName;

// Reads state.room directly rather than importing from room.ts: room.ts already imports from this module, and the
// resulting import cycle would leave the selector undefined at module-eval time.
const selectRoomIsClaimed = (state: RootState) => state.room.isClaimed;

function createIsAuthorizedSelector(permissionKey: keyof typeof ROOM_ACTION_PERMISSIONS_BY_ROLE) {
    return createSelector(selectAuthorizationRoleName, selectRoomIsClaimed, (localParticipantRole, isClaimed) => {
        const roles = ROOM_ACTION_PERMISSIONS_BY_ROLE[permissionKey];

        return (isClaimed === false ? roles.unclaimed : roles.claimed).includes(localParticipantRole);
    });
}

export const selectIsAuthorizedToLockRoom = createIsAuthorizedSelector("canLockRoom");
export const selectIsAuthorizedToRequestAudioEnable = createIsAuthorizedSelector("canRequestAudioEnable");
export const selectIsAuthorizedToRequestVideoEnable = createIsAuthorizedSelector("canRequestVideoEnable");
export const selectIsAuthorizedToRequestScreenshareEnable = createIsAuthorizedSelector("canRequestScreenshareEnable");
export const selectIsAuthorizedToKickClient = createIsAuthorizedSelector("canKickClient");
export const selectIsAuthorizedToEndMeeting = createIsAuthorizedSelector("canEndMeeting");
export const selectIsAuthorizedToAskToSpeak = createIsAuthorizedSelector("canAskToSpeak");
export const selectIsAuthorizedToSpotlight = createIsAuthorizedSelector("canSpotlight");
export const selectIsAuthorizedToManageBreakout = createIsAuthorizedSelector("canManageBreakout");
export const selectIsAuthorizedToManageRoomIntegration = createIsAuthorizedSelector("canManageRoomIntegration");
