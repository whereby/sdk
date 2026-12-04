import { waitingParticipantsSlice, waitingParticipantsSliceInitialState } from "../waitingParticipants";
import { signalEvents } from "../signalConnection/actions";

describe("reducer", () => {
    describe("signalEvents.roomJoined", () => {
        describe("on error", () => {
            it("should return default state", () => {
                const result = waitingParticipantsSlice.reducer(
                    undefined,
                    signalEvents.roomJoined({
                        error: "internal_server_error",
                    }),
                );
                expect(result).toEqual(waitingParticipantsSliceInitialState);
            });
        });

        describe("on success", () => {
            it("should update waitingParticipants array based on knockers in the room", () => {
                const clientId = "client-id";
                const displayName = "Client";

                const state = waitingParticipantsSlice.reducer(
                    undefined,
                    signalEvents.roomJoined({
                        selfId: "self-id",
                        breakoutGroup: null,
                        clientClaim: "client-claim",
                        eventClaim: "",
                        room: {
                            mode: "normal",
                            clients: [],
                            knockers: [
                                {
                                    clientId,
                                    displayName,
                                    imageUrl: null,
                                    liveVideo: false,
                                    userAvatarUrl: null,
                                    userId: null,
                                },
                            ],
                            spotlights: [],
                            session: null,
                            isClaimed: true,
                            isLocked: true,
                            iceServers: {
                                iceServers: [],
                            },
                            mediaserverConfigTtlSeconds: 0,
                            name: "",
                            organizationId: "",
                            turnServers: [],
                        },
                    }),
                );

                expect(state).toEqual({ waitingParticipants: [{ id: clientId, displayName }] });
            });
        });
    });

    describe("signalEvents.knockerLeft", () => {
        it("removes the knocker from waitingParticipants", () => {
            const state = waitingParticipantsSlice.reducer(
                {
                    waitingParticipants: [
                        { id: "knocker-1", displayName: "Knocker 1" },
                        { id: "knocker-2", displayName: "Knocker 2" },
                    ],
                },
                signalEvents.knockerLeft({ clientId: "knocker-1" }),
            );

            expect(state).toEqual({ waitingParticipants: [{ id: "knocker-2", displayName: "Knocker 2" }] });
        });
    });
});
