import { createStore, mockSignalEmit } from "../store.setup";
import {
    CHAT_MESSAGE_DELIVERY_TIMEOUT_MS,
    doSendChatMessage,
    doRemoveChatMessage,
    doRetryChatMessage,
    selectChatMessages,
} from "../../slices/chat";
import { createSignalDisconnectEvent, signalEvents } from "../../slices/signalConnection/actions";
import { selectSelfId } from "../../slices/localParticipant/selectors";

type Store = ReturnType<typeof createStore>;

const echo = (store: Store, text: string, extra: Partial<Parameters<typeof signalEvents.chatMessage>[0]> = {}) =>
    signalEvents.chatMessage({
        id: "server-id",
        userId: "userId",
        senderId: selectSelfId(store.getState()),
        messageType: "text",
        roomName: "roomName",
        sig: "sig",
        timestamp: "2026-12-10T10:00:00.000Z",
        text,
        ...extra,
    });

describe("actions", () => {
    describe("doSendChatMessage", () => {
        it("should send chat message", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });

            store.dispatch(doSendChatMessage({ text: "text" }));

            expect(mockSignalEmit).toHaveBeenCalledWith("chat_message", { text: "text" });
        });

        it("should send chat message with parent id if provided", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });

            store.dispatch(doSendChatMessage({ text: "text", parentId: "parent-id" }));

            expect(mockSignalEmit).toHaveBeenCalledWith("chat_message", { text: "text", parentId: "parent-id" });
        });

        it("should send mentions as clientId and displayName", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const frank = { clientId: "client-1", displayName: "Frank", isAudioEnabled: true };

            store.dispatch(doSendChatMessage({ text: "@Frank hi", mentions: [frank] }));

            expect(mockSignalEmit).toHaveBeenCalledWith("chat_message", {
                text: "@Frank hi",
                mentions: [{ clientId: "client-1", displayName: "Frank" }],
            });
        });

        it("should leave out empty mentions", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });

            store.dispatch(doSendChatMessage({ text: "text", mentions: [] }));

            expect(mockSignalEmit).toHaveBeenCalledWith("chat_message", { text: "text" });
        });

        it("should throw on a mention without a clientId", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const mentions = [{ displayName: "Frank" }] as unknown as Parameters<
                typeof doSendChatMessage
            >[0]["mentions"];

            expect(() => store.dispatch(doSendChatMessage({ text: "@Frank", mentions }))).toThrow(
                "Each chat message mention needs a clientId and a displayName string",
            );
            expect(mockSignalEmit).not.toHaveBeenCalled();
        });
    });

    describe("delivery state", () => {
        it("adds the message as pending straight away and returns its localId", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });

            const { localId } = store.dispatch(doSendChatMessage({ text: "hi", parentId: "parent-id" }));

            expect(localId).toEqual(expect.any(String));
            expect(selectChatMessages(store.getState())).toEqual([
                {
                    id: localId,
                    localId,
                    senderId: selectSelfId(store.getState()),
                    timestamp: expect.any(String),
                    text: "hi",
                    parentId: "parent-id",
                    removed: false,
                    deliveryStatus: "pending",
                },
            ]);
        });

        it("marks the message sent when the server's echo arrives, without a duplicate", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const { localId } = store.dispatch(doSendChatMessage({ text: "hi" }));

            store.dispatch(echo(store, "hi"));

            expect(selectChatMessages(store.getState())).toEqual([
                expect.objectContaining({
                    id: "server-id",
                    localId,
                    sig: "sig",
                    text: "hi",
                    deliveryStatus: "sent",
                }),
            ]);
        });

        it("doesn't take another participant's message for the echo", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            store.dispatch(doSendChatMessage({ text: "hi" }));
            // The notifications listener warns that it doesn't know the sender.
            jest.spyOn(console, "warn").mockImplementation(() => undefined);

            store.dispatch(echo(store, "hi", { id: "other-id", senderId: "other", sig: undefined }));

            expect(selectChatMessages(store.getState()).map((m) => [m.text, m.deliveryStatus])).toEqual([
                ["hi", "pending"],
                ["hi", undefined],
            ]);
        });

        it("matches echoes of identical messages in the order they were sent", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const { localId: first } = store.dispatch(doSendChatMessage({ text: "hi" }));
            const { localId: second } = store.dispatch(doSendChatMessage({ text: "hi" }));

            store.dispatch(echo(store, "hi", { id: "server-1" }));

            expect(selectChatMessages(store.getState()).map((m) => [m.localId, m.id, m.deliveryStatus])).toEqual([
                [first, "server-1", "sent"],
                [second, second, "pending"],
            ]);
        });

        it("marks the oldest pending message failed with the server's error", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            store.dispatch(doSendChatMessage({ text: "too long" }));
            store.dispatch(doSendChatMessage({ text: "fine" }));

            store.dispatch(signalEvents.chatMessageError({ error: "too_long_text" }));

            expect(
                selectChatMessages(store.getState()).map((m) => [m.text, m.deliveryStatus, m.deliveryError]),
            ).toEqual([
                ["too long", "failed", "too_long_text"],
                ["fine", "pending", undefined],
            ]);
        });

        it("marks the message failed with timeout when no answer comes", async () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            store.dispatch(doSendChatMessage({ text: "hi" }));

            await jest.advanceTimersByTimeAsync(CHAT_MESSAGE_DELIVERY_TIMEOUT_MS - 1);
            expect(selectChatMessages(store.getState())[0].deliveryStatus).toBe("pending");

            await jest.advanceTimersByTimeAsync(1);
            expect(selectChatMessages(store.getState())[0]).toMatchObject({
                deliveryStatus: "failed",
                deliveryError: "timeout",
            });
        });

        it("stops waiting for a timeout once the message is sent", async () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const timersBefore = jest.getTimerCount();
            store.dispatch(doSendChatMessage({ text: "hi" }));
            store.dispatch(echo(store, "hi"));
            await jest.advanceTimersByTimeAsync(0);

            expect(jest.getTimerCount()).toBe(timersBefore);

            expect(selectChatMessages(store.getState())[0].deliveryStatus).toBe("sent");
        });

        it("marks a timed-out message sent if its echo arrives late", async () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            store.dispatch(doSendChatMessage({ text: "hi" }));
            await jest.advanceTimersByTimeAsync(CHAT_MESSAGE_DELIVERY_TIMEOUT_MS);

            store.dispatch(echo(store, "hi"));

            expect(selectChatMessages(store.getState())).toEqual([
                expect.objectContaining({ id: "server-id", deliveryStatus: "sent" }),
            ]);
            expect(selectChatMessages(store.getState())[0]).not.toHaveProperty("deliveryError");
        });

        it("retries a failed message: sends it again and marks it pending", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const { localId } = store.dispatch(
                doSendChatMessage({ text: "hi", parentId: "parent-id", isBroadcast: true }),
            );
            store.dispatch(signalEvents.chatMessageError({ error: "rate_limit_exceeded" }));
            mockSignalEmit.mockClear();

            store.dispatch(doRetryChatMessage({ localId }));

            expect(mockSignalEmit).toHaveBeenCalledWith("chat_message", {
                text: "hi",
                parentId: "parent-id",
                broadcast: true,
            });
            const [message] = selectChatMessages(store.getState());
            expect(message).toMatchObject({ localId, deliveryStatus: "pending" });
            expect(message).not.toHaveProperty("deliveryError");

            store.dispatch(echo(store, "hi", { parentId: "parent-id", broadcast: true }));

            expect(selectChatMessages(store.getState())).toEqual([
                expect.objectContaining({ id: "server-id", localId, deliveryStatus: "sent" }),
            ]);
        });

        it("restarts the timeout on retry", async () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const { localId } = store.dispatch(doSendChatMessage({ text: "hi" }));
            await jest.advanceTimersByTimeAsync(CHAT_MESSAGE_DELIVERY_TIMEOUT_MS);

            store.dispatch(doRetryChatMessage({ localId }));
            await jest.advanceTimersByTimeAsync(CHAT_MESSAGE_DELIVERY_TIMEOUT_MS - 1);

            expect(selectChatMessages(store.getState())[0].deliveryStatus).toBe("pending");

            await jest.advanceTimersByTimeAsync(1);

            expect(selectChatMessages(store.getState())[0].deliveryStatus).toBe("failed");
        });

        it("adds the message as failed with not_connected, without sending it, when the room isn't connected", () => {
            const store = createStore({ withSignalConnection: true });

            const { localId } = store.dispatch(doSendChatMessage({ text: "hi" }));

            expect(mockSignalEmit).not.toHaveBeenCalled();
            expect(selectChatMessages(store.getState())).toEqual([
                expect.objectContaining({ localId, deliveryStatus: "failed", deliveryError: "not_connected" }),
            ]);
        });

        it("keeps a message failed with not_connected when it's retried while the room isn't connected", async () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const { localId } = store.dispatch(doSendChatMessage({ text: "hi" }));
            await jest.advanceTimersByTimeAsync(CHAT_MESSAGE_DELIVERY_TIMEOUT_MS);
            store.dispatch(signalEvents.disconnect(createSignalDisconnectEvent("transport close")));
            mockSignalEmit.mockClear();

            store.dispatch(doRetryChatMessage({ localId }));

            expect(mockSignalEmit).not.toHaveBeenCalled();
            expect(selectChatMessages(store.getState())[0]).toMatchObject({
                deliveryStatus: "failed",
                deliveryError: "not_connected",
            });
        });

        it("throws when retrying a message that hasn't failed", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });
            const { localId } = store.dispatch(doSendChatMessage({ text: "hi" }));
            mockSignalEmit.mockClear();

            expect(() => store.dispatch(doRetryChatMessage({ localId }))).toThrow(
                `No failed chat message with localId ${localId}`,
            );
            expect(mockSignalEmit).not.toHaveBeenCalled();
        });
    });

    describe("doRemoveChatMessage", () => {
        it("with author signature", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });

            store.dispatch(doRemoveChatMessage({ id: "test-id1", sig: "test-sig" }));

            expect(mockSignalEmit).toHaveBeenCalledWith("remove_chat_message", { id: "test-id1", sig: "test-sig" });
        });

        it("without author signature", () => {
            const store = createStore({ withSignalConnection: true, connectToRoom: true });

            store.dispatch(doRemoveChatMessage({ id: "test-id2", sig: null }));

            expect(mockSignalEmit).toHaveBeenCalledWith("remove_chat_message", { id: "test-id2", sig: null });
        });
    });
});
