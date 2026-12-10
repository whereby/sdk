import { createSelector, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { v4 as uuidv4 } from "uuid";
import { ChatFileShare, ChatMessageMention, ChatMessage as SignalChatMessage } from "@whereby.com/media";
import { RootState } from "../store";
import { createRoomConnectedThunk } from "../thunk";
import { signalEvents } from "./signalConnection/actions";
import { selectSignalConnectionRaw } from "./signalConnection";
import { selectBreakoutCurrentId } from "./breakout";
import { selectSelfId } from "./localParticipant/selectors";

export type ChatMessageDeliveryStatus = "pending" | "sent" | "failed";

export type ChatMessage = Pick<
    SignalChatMessage,
    "id" | "senderId" | "parentId" | "timestamp" | "text" | "sig" | "broadcast" | "breakoutGroup" | "mentions"
> & {
    removed: boolean;
    file?: ChatFileShare;
    localId?: string;
    deliveryStatus?: ChatMessageDeliveryStatus;
    deliveryError?: string;
};

export const CHAT_MESSAGE_DELIVERY_TIMEOUT_MS = 10_000;
export const CHAT_MESSAGE_DELIVERY_TIMEOUT_ERROR = "timeout";

function isAwaitingEcho(message: ChatMessage) {
    return (
        message.deliveryStatus === "pending" ||
        (message.deliveryStatus === "failed" && message.deliveryError === CHAT_MESSAGE_DELIVERY_TIMEOUT_ERROR)
    );
}

function isEchoOf(message: ChatMessage, echo: SignalChatMessage) {
    return (
        message.text === echo.text &&
        message.parentId === echo.parentId &&
        !!message.broadcast === !!echo.broadcast &&
        !message.file &&
        !echo.file
    );
}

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
    reducers: {
        chatMessageSent(state, action: PayloadAction<ChatMessage>) {
            return {
                ...state,
                chatMessages: [...state.chatMessages, action.payload],
            };
        },
        chatMessageRetried(
            state,
            action: PayloadAction<Pick<ChatMessage, "timestamp" | "breakoutGroup"> & { localId: string }>,
        ) {
            const { localId, timestamp, breakoutGroup } = action.payload;
            const message = state.chatMessages.find((m) => m.localId === localId);
            if (!message) {
                return;
            }
            message.timestamp = timestamp;
            message.deliveryStatus = "pending";
            delete message.deliveryError;
            if (breakoutGroup) {
                message.breakoutGroup = breakoutGroup;
            } else {
                delete message.breakoutGroup;
            }
        },
        chatMessageDeliveryTimedOut(state, action: PayloadAction<{ localId: string }>) {
            return {
                ...state,
                chatMessages: state.chatMessages.map((m) =>
                    m.localId === action.payload.localId && m.deliveryStatus === "pending"
                        ? {
                              ...m,
                              deliveryStatus: "failed" as const,
                              deliveryError: CHAT_MESSAGE_DELIVERY_TIMEOUT_ERROR,
                          }
                        : m,
                ),
            };
        },
    },
    extraReducers(builder) {
        builder.addCase(signalEvents.chatMessage, (state, action) => {
            const mentions = toChatMessageMentions(action.payload.mentions);
            const received: ChatMessage = {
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

            // Only the author's copy of a message carries `sig`, and the server gives it a new id, so the
            // echo of a message sent from here is found by its content. The server answers a socket's
            // messages in the order they were sent, so the oldest match is the right one.
            const sent = action.payload.sig
                ? state.chatMessages.find((m) => isAwaitingEcho(m) && isEchoOf(m, action.payload))
                : undefined;

            if (sent) {
                return {
                    ...state,
                    chatMessages: state.chatMessages.map((m) =>
                        m === sent ? { ...received, localId: sent.localId, deliveryStatus: "sent" as const } : m,
                    ),
                };
            }

            return {
                ...state,
                chatMessages: [...state.chatMessages, received],
            };
        });
        builder.addCase(signalEvents.chatMessageError, (state, action) => {
            // The error doesn't say which message it refuses. The server answers in order, so it's the
            // oldest message still waiting for its answer.
            const failed = state.chatMessages.find((m) => m.deliveryStatus === "pending");
            if (!failed) {
                return state;
            }
            return {
                ...state,
                chatMessages: state.chatMessages.map((m) =>
                    m === failed ? { ...m, deliveryStatus: "failed" as const, deliveryError: action.payload.error } : m,
                ),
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
export const { chatMessageSent, chatMessageRetried, chatMessageDeliveryTimedOut } = chatSlice.actions;

const deliveryTimers = new Map<string, ReturnType<typeof setTimeout>>();

function startDeliveryTimer(localId: string, onTimeout: () => void) {
    clearTimeout(deliveryTimers.get(localId));
    deliveryTimers.set(
        localId,
        setTimeout(() => {
            deliveryTimers.delete(localId);
            onTimeout();
        }, CHAT_MESSAGE_DELIVERY_TIMEOUT_MS),
    );
}

type SendChatMessagePayload = {
    text: string;
    isBroadcast?: boolean;
    parentId?: string;
    mentions?: ChatMessageMention[];
};

function emitChatMessage(
    state: RootState,
    message: Pick<ChatMessage, "text" | "parentId" | "broadcast" | "mentions">,
): string | null {
    const socket = selectSignalConnectionRaw(state).socket;
    const breakoutCurrentId = selectBreakoutCurrentId(state);

    socket?.emit("chat_message", {
        text: message.text,
        ...(message.parentId && { parentId: message.parentId }),
        ...(breakoutCurrentId && { breakoutGroup: breakoutCurrentId }),
        ...(message.broadcast && { broadcast: true }),
        ...(message.mentions && message.mentions.length > 0 && { mentions: message.mentions }),
    });

    return breakoutCurrentId;
}

export const doSendChatMessage = createRoomConnectedThunk(
    (payload: SendChatMessagePayload) =>
        (dispatch, getState): string => {
            if (payload.mentions && !payload.mentions.every(isChatMessageMention)) {
                throw new TypeError("Each chat message mention needs a clientId and a displayName string");
            }
            const mentions = toChatMessageMentions(payload.mentions);
            const state = getState();
            const localId = uuidv4();
            const message: ChatMessage = {
                id: localId,
                localId,
                senderId: selectSelfId(state),
                timestamp: new Date().toISOString(),
                text: payload.text,
                removed: false,
                deliveryStatus: "pending",
                ...(payload.parentId && { parentId: payload.parentId }),
                ...(payload.isBroadcast && { broadcast: true }),
                ...(mentions.length > 0 && { mentions }),
            };

            const breakoutGroup = emitChatMessage(state, message);
            // Like the server, which leaves breakoutGroup off broadcasts.
            dispatch(chatMessageSent({ ...message, ...(breakoutGroup && !message.broadcast && { breakoutGroup }) }));
            startDeliveryTimer(localId, () => dispatch(chatMessageDeliveryTimedOut({ localId })));

            return localId;
        },
);

export const doRetryChatMessage = createRoomConnectedThunk(
    ({ localId }: { localId: string }) =>
        (dispatch, getState) => {
            const state = getState();
            const message = selectChatMessages(state).find((m) => m.localId === localId);

            if (!message || message.deliveryStatus !== "failed") {
                throw new Error(`No failed chat message with localId ${localId}`);
            }

            const breakoutGroup = emitChatMessage(state, message);
            dispatch(
                chatMessageRetried({
                    localId,
                    timestamp: new Date().toISOString(),
                    ...(breakoutGroup && !message.broadcast && { breakoutGroup }),
                }),
            );
            startDeliveryTimer(localId, () => dispatch(chatMessageDeliveryTimedOut({ localId })));
        },
);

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
