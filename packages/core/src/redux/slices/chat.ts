import { createSelector, createSlice } from "@reduxjs/toolkit";
import { ChatFileShare, ChatMessageMention, ChatMessage as SignalChatMessage } from "@whereby.com/media";
import { RootState } from "../store";
import { createRoomConnectedThunk } from "../thunk";
import { signalEvents } from "./signalConnection/actions";
import { selectSignalConnectionRaw } from "./signalConnection";
import { selectBreakoutCurrentId } from "./breakout";
import { selectSelfId } from "./localParticipant/selectors";

export type ChatMessage = Pick<
    SignalChatMessage,
    "id" | "senderId" | "parentId" | "timestamp" | "text" | "sig" | "broadcast" | "breakoutGroup" | "mentions"
> & {
    removed: boolean;
    file?: ChatFileShare;
};

function isChatMessageMention(mention: unknown): mention is ChatMessageMention {
    return (
        typeof mention === "object" &&
        mention !== null &&
        typeof (mention as ChatMessageMention).clientId === "string" &&
        typeof (mention as ChatMessageMention).displayName === "string"
    );
}

function toChatMessageMentions(mentions: unknown): ChatMessageMention[] {
    if (!Array.isArray(mentions)) {
        return [];
    }
    return mentions.filter(isChatMessageMention).map(({ clientId, displayName }) => ({ clientId, displayName }));
}

/**
 * Reducer
 */
export interface ChatState {
    chatMessages: ChatMessage[];
}

export const chatSliceInitialState: ChatState = {
    chatMessages: [],
};

export const chatSlice = createSlice({
    name: "chat",
    initialState: chatSliceInitialState,
    reducers: {},
    extraReducers(builder) {
        builder.addCase(signalEvents.chatMessage, (state, action) => {
            const mentions = toChatMessageMentions(action.payload.mentions);
            const message: ChatMessage = {
                id: action.payload.id,
                senderId: action.payload.senderId,
                parentId: action.payload.parentId,
                timestamp: action.payload.timestamp,
                text: action.payload.text,
                sig: action.payload.sig,
                removed: false,
                ...(action.payload.file && { file: action.payload.file }),
                ...(action.payload.broadcast && { broadcast: action.payload.broadcast }),
                ...(action.payload.breakoutGroup && { breakoutGroup: action.payload.breakoutGroup }),
                ...(mentions.length > 0 && { mentions }),
            };

            return {
                ...state,
                chatMessages: [...state.chatMessages, message],
            };
        });
        builder.addCase(signalEvents.chatMessageRemoved, (state, action) => {
            return {
                ...state,
                chatMessages: state.chatMessages.map((m) => {
                    return {
                        ...m,
                        ...(m.id === action.payload.id && {
                            removed: true,
                        }),
                    };
                }),
            };
        });
    },
});

/**
 * Action creators
 */
type SendChatMessagePayload = {
    text: string;
    isBroadcast?: boolean;
    parentId?: string;
    mentions?: ChatMessageMention[];
};

export const doSendChatMessage = createRoomConnectedThunk((payload: SendChatMessagePayload) => (_, getState) => {
    if (payload.mentions && !payload.mentions.every(isChatMessageMention)) {
        throw new TypeError("Each chat message mention needs a clientId and a displayName string");
    }
    const mentions = toChatMessageMentions(payload.mentions);
    const state = getState();
    const socket = selectSignalConnectionRaw(state).socket;
    const breakoutCurrentId = selectBreakoutCurrentId(state);

    socket?.emit("chat_message", {
        text: payload.text,
        ...(payload.parentId && { parentId: payload.parentId }),
        ...(breakoutCurrentId && { breakoutGroup: breakoutCurrentId }),
        ...(payload.isBroadcast && { broadcast: true }),
        ...(mentions.length > 0 && { mentions }),
    });
});

export const doRemoveChatMessage = createRoomConnectedThunk(
    ({ id, sig }: Pick<SignalChatMessage, "id" | "sig">) =>
        (_, getState) => {
            const state = getState();
            const socket = selectSignalConnectionRaw(state).socket;

            socket?.emit("remove_chat_message", {
                id,
                sig,
            });
        },
);

/**
 * Selectors
 */
export const selectChatRaw = (state: RootState) => state.chat;
export const selectChatMessages = (state: RootState) => state.chat.chatMessages;

export const selectChatMessagesWithMentionState = createSelector(selectChatMessages, selectSelfId, (messages, selfId) =>
    messages.map((message) => ({
        ...message,
        mentionsLocalParticipant: !!selfId && !!message.mentions?.some((mention) => mention.clientId === selfId),
    })),
);
