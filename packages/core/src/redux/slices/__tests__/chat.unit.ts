import { ChatMessage, chatSlice, selectChatMessagesWithMentionState } from "../chat";
import { signalEvents } from "../signalConnection/actions";

describe("chatSlice", () => {
    describe("reducers", () => {
        it("signalEvents.chatMessage", () => {
            const result = chatSlice.reducer(
                undefined,
                signalEvents.chatMessage({
                    id: "messageId",
                    userId: "userId",
                    senderId: "senderId",
                    parentId: "parentId",
                    messageType: "text",
                    roomName: "roomName",
                    sig: "sig",
                    timestamp: "123",
                    text: "text",
                }),
            );

            expect(result.chatMessages).toEqual([
                {
                    id: "messageId",
                    senderId: "senderId",
                    parentId: "parentId",
                    timestamp: "123",
                    text: "text",
                    sig: "sig",
                    removed: false,
                },
            ]);
        });

        it("signalEvents.chatMessage with a file", () => {
            const file = {
                downloadUrl: "https://example.com/download",
                name: "report.pdf",
                size: 1234,
                type: "application/pdf",
                key: "uploads/report.pdf",
            };

            const result = chatSlice.reducer(
                undefined,
                signalEvents.chatMessage({
                    id: "messageId",
                    userId: "userId",
                    senderId: "senderId",
                    messageType: "text",
                    roomName: "roomName",
                    sig: "sig",
                    timestamp: "123",
                    text: "",
                    file,
                }),
            );

            expect(result.chatMessages).toEqual([
                {
                    id: "messageId",
                    senderId: "senderId",
                    timestamp: "123",
                    text: "",
                    sig: "sig",
                    removed: false,
                    file,
                },
            ]);
        });

        it("signalEvents.chatMessage keeps broadcast and breakoutGroup", () => {
            const result = chatSlice.reducer(
                undefined,
                signalEvents.chatMessage({
                    id: "messageId",
                    userId: "userId",
                    senderId: "senderId",
                    messageType: "text",
                    roomName: "roomName",
                    sig: "sig",
                    timestamp: "123",
                    text: "Two minutes left",
                    broadcast: true,
                    breakoutGroup: "a",
                }),
            );

            expect(result.chatMessages).toEqual([
                {
                    id: "messageId",
                    senderId: "senderId",
                    timestamp: "123",
                    text: "Two minutes left",
                    sig: "sig",
                    removed: false,
                    broadcast: true,
                    breakoutGroup: "a",
                },
            ]);
        });

        it("signalEvents.chatMessage keeps mentions as clientId and displayName", () => {
            const result = chatSlice.reducer(
                undefined,
                signalEvents.chatMessage({
                    id: "messageId",
                    userId: "userId",
                    senderId: "senderId",
                    messageType: "text",
                    roomName: "roomName",
                    timestamp: "123",
                    text: "@Frank @James hi",
                    mentions: [
                        { clientId: "client-1", displayName: "Frank", isAudioEnabled: true },
                        { clientId: "client-2", displayName: "James" },
                    ] as ChatMessage["mentions"],
                }),
            );

            expect(result.chatMessages[0].mentions).toEqual([
                { clientId: "client-1", displayName: "Frank" },
                { clientId: "client-2", displayName: "James" },
            ]);
        });

        it.each([
            ["not an array", "client-1"],
            ["empty", []],
            ["without well-formed entries", [{ displayName: "Frank" }, null, "client-1"]],
        ])("signalEvents.chatMessage leaves out mentions that are %s", (_, mentions) => {
            const result = chatSlice.reducer(
                undefined,
                signalEvents.chatMessage({
                    id: "messageId",
                    userId: "userId",
                    senderId: "senderId",
                    messageType: "text",
                    roomName: "roomName",
                    timestamp: "123",
                    text: "text",
                    mentions: mentions as unknown as ChatMessage["mentions"],
                }),
            );

            expect(result.chatMessages[0]).not.toHaveProperty("mentions");
        });
    });

    describe("selectors", () => {
        const message = (id: string, mentions?: ChatMessage["mentions"]): ChatMessage => ({
            id,
            senderId: "senderId",
            timestamp: "123",
            text: "text",
            removed: false,
            ...(mentions && { mentions }),
        });

        it("selectChatMessagesWithMentionState flags the messages that mention the local participant", () => {
            const messages = [
                message("mentions-me", [
                    { clientId: "other", displayName: "James" },
                    { clientId: "self", displayName: "Frank" },
                ]),
                message("mentions-other", [{ clientId: "other", displayName: "James" }]),
                message("no-mentions"),
            ];

            const result = selectChatMessagesWithMentionState.resultFunc(messages, "self");

            expect(result.map((m) => [m.id, m.mentionsLocalParticipant])).toEqual([
                ["mentions-me", true],
                ["mentions-other", false],
                ["no-mentions", false],
            ]);
        });

        it("selectChatMessagesWithMentionState flags nothing before the local participant has an id", () => {
            const messages = [message("mentions-empty-id", [{ clientId: "", displayName: "Frank" }])];

            const result = selectChatMessagesWithMentionState.resultFunc(messages, "");

            expect(result[0].mentionsLocalParticipant).toBe(false);
        });
    });
});
