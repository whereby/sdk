import { createStore, mockSignalEmit } from "../store.setup";
import { doSendChatMessage, doRemoveChatMessage } from "../../slices/chat";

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
