import { createStore, mockSignalEmit } from "../store.setup";
import { doRemoveSpotlight, doSpotlightParticipant, doSwapSpotlightOrder } from "../../slices/spotlights";
import {
    randomLocalParticipant,
    randomMediaStream,
    randomRemoteParticipant,
    randomString,
} from "../../../__mocks__/appMocks";
import { CAMERA_STREAM_ID, type RoleName } from "@whereby.com/media";

describe("actions", () => {
    describe("doSpotlightParticipant", () => {
        describe("when authorized", () => {
            it("should spotlight participant", () => {
                const participantId = randomString();
                const participant = randomRemoteParticipant({ id: participantId });
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "host" },
                        remoteParticipants: { remoteParticipants: [participant] },
                    },
                    withSignalConnection: true,
                });

                expect(() => store.dispatch(doSpotlightParticipant({ id: participantId }))).not.toThrow();

                expect(mockSignalEmit).toHaveBeenCalledWith("add_spotlight", {
                    clientId: participantId,
                    streamId: CAMERA_STREAM_ID,
                });
            });

            it("should spotlight the camera when the screenshare is moved before it", () => {
                const presentationStream = Object.assign(randomMediaStream(), { id: "pres-stream", active: true });
                const participant = randomRemoteParticipant({ id: "b", presentationStream });
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "host" },
                        remoteParticipants: { remoteParticipants: [participant] },
                        roomLayout: { sortedClientIds: ["pres-b", "b"] },
                    },
                    withSignalConnection: true,
                });

                store.dispatch(doSpotlightParticipant({ id: "b" }));

                expect(mockSignalEmit).toHaveBeenCalledWith("add_spotlight", {
                    clientId: "b",
                    streamId: CAMERA_STREAM_ID,
                });
            });

            it("should spotlight a screenshare by its client view id", () => {
                const presentationStream = Object.assign(randomMediaStream(), { id: "pres-stream", active: true });
                const participant = randomRemoteParticipant({ id: "b", presentationStream });
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "host" },
                        remoteParticipants: { remoteParticipants: [participant] },
                    },
                    withSignalConnection: true,
                });

                store.dispatch(doSpotlightParticipant({ id: "pres-b" }));

                expect(mockSignalEmit).toHaveBeenCalledWith("add_spotlight", {
                    clientId: "b",
                    streamId: "pres-stream",
                });
            });

            it("should not send anything for a screenshare without a stream id", () => {
                const presentationStream = Object.assign(randomMediaStream(), { id: "", active: true });
                const participant = randomRemoteParticipant({ id: "b", presentationStream });
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "host" },
                        remoteParticipants: { remoteParticipants: [participant] },
                    },
                    withSignalConnection: true,
                });

                store.dispatch(doSpotlightParticipant({ id: "pres-b" }));

                expect(mockSignalEmit).not.toHaveBeenCalled();
            });

            it("should not send anything for an unknown client view id", () => {
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "host" },
                        remoteParticipants: { remoteParticipants: [randomRemoteParticipant({ id: "b" })] },
                    },
                    withSignalConnection: true,
                });

                store.dispatch(doSpotlightParticipant({ id: "pres-b" }));

                expect(mockSignalEmit).not.toHaveBeenCalled();
            });
        });

        describe("when not authorized", () => {
            it("should not spotlight participant", () => {
                const participantId = randomString();
                const store = createStore({
                    initialState: { authorization: { roomKey: null, roleName: "visitor" } },
                    withSignalConnection: true,
                });

                expect(() => store.dispatch(doSpotlightParticipant({ id: participantId }))).toThrow(
                    `Not authorized to perform this action`,
                );

                expect(mockSignalEmit).not.toHaveBeenCalled();
            });
        });
    });

    describe("doRemoveSpotlightParticipant", () => {
        describe("when authorized", () => {
            it("should remove spotlight", () => {
                const participantId = randomString();
                const participant = randomRemoteParticipant({ id: participantId });
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "host" },
                        remoteParticipants: { remoteParticipants: [participant] },
                    },
                    withSignalConnection: true,
                });

                expect(() => store.dispatch(doRemoveSpotlight({ id: participantId }))).not.toThrow();

                expect(mockSignalEmit).toHaveBeenCalledWith("remove_spotlight", {
                    clientId: participantId,
                    streamId: CAMERA_STREAM_ID,
                });
            });

            it("should remove the spotlight from a screenshare by its client view id", () => {
                const presentationStream = Object.assign(randomMediaStream(), { id: "pres-stream", active: true });
                const participant = randomRemoteParticipant({ id: "b", presentationStream });
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "host" },
                        remoteParticipants: { remoteParticipants: [participant] },
                        roomLayout: { sortedClientIds: ["pres-b", "b"] },
                        spotlights: { sorted: [{ clientId: "b", streamId: "pres-stream" }] },
                    },
                    withSignalConnection: true,
                });

                store.dispatch(doRemoveSpotlight({ id: "pres-b" }));

                expect(mockSignalEmit).toHaveBeenCalledWith("remove_spotlight", {
                    clientId: "b",
                    streamId: "pres-stream",
                });
            });
        });

        describe("when not authorized", () => {
            it("should not remove spotlight", () => {
                const participantId = randomString();
                const store = createStore({
                    initialState: { authorization: { roomKey: null, roleName: "visitor" } },
                    withSignalConnection: true,
                });

                expect(() => store.dispatch(doRemoveSpotlight({ id: participantId }))).toThrow(
                    `Not authorized to perform this action`,
                );

                expect(mockSignalEmit).not.toHaveBeenCalled();
            });

            it("should not remove another participant's spotlight", () => {
                const participant = randomRemoteParticipant({ id: "b" });
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "visitor" },
                        localParticipant: randomLocalParticipant({ id: "a" }),
                        remoteParticipants: { remoteParticipants: [participant] },
                        spotlights: { sorted: [{ clientId: "b", streamId: CAMERA_STREAM_ID }] },
                    },
                    withSignalConnection: true,
                });

                expect(() => store.dispatch(doRemoveSpotlight({ id: "b" }))).toThrow(
                    `Not authorized to perform this action`,
                );

                expect(mockSignalEmit).not.toHaveBeenCalled();
            });

            it("should remove the local participant's own camera spotlight", () => {
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "visitor" },
                        localParticipant: randomLocalParticipant({ id: "a" }),
                        spotlights: { sorted: [{ clientId: "a", streamId: CAMERA_STREAM_ID }] },
                    },
                    withSignalConnection: true,
                });

                store.dispatch(doRemoveSpotlight({ id: "a" }));

                expect(mockSignalEmit).toHaveBeenCalledWith("remove_spotlight", {
                    clientId: "a",
                    streamId: CAMERA_STREAM_ID,
                });
            });

            it("should remove the local participant's own screenshare spotlight", () => {
                const stream = Object.assign(randomMediaStream(), { id: "local-pres-stream" });
                const store = createStore({
                    initialState: {
                        authorization: { roomKey: null, roleName: "visitor" },
                        localParticipant: randomLocalParticipant({ id: "a" }),
                        localScreenshare: { status: "active", stream },
                        spotlights: { sorted: [{ clientId: "a", streamId: "local-pres-stream" }] },
                    },
                    withSignalConnection: true,
                });

                store.dispatch(doRemoveSpotlight({ id: "local-screenshare" }));

                expect(mockSignalEmit).toHaveBeenCalledWith("remove_spotlight", {
                    clientId: "a",
                    streamId: "local-pres-stream",
                });
            });
        });
    });

    describe("doSwapSpotlightOrder", () => {
        const presentationStream = Object.assign(randomMediaStream(), { id: "pres-stream", active: true });
        const setup = (roleName: RoleName) => {
            const a = randomRemoteParticipant({ id: "a" });
            const b = randomRemoteParticipant({ id: "b", presentationStream });
            const c = randomRemoteParticipant({ id: "c" });
            return createStore({
                initialState: {
                    authorization: { roomKey: null, roleName },
                    remoteParticipants: { remoteParticipants: [a, b, c] },
                    spotlights: {
                        sorted: [
                            { clientId: "a", streamId: CAMERA_STREAM_ID },
                            { clientId: "b", streamId: "pres-stream" },
                        ],
                    },
                },
                withSignalConnection: true,
            });
        };

        describe("when authorized", () => {
            it("should ask the server to swap two spotlights, by client view id", () => {
                const store = setup("host");

                store.dispatch(doSwapSpotlightOrder({ id: "a", targetId: "pres-b" }));

                expect(mockSignalEmit).toHaveBeenCalledWith("swap_spotlight_order", {
                    source: { clientId: "a", streamId: CAMERA_STREAM_ID },
                    target: { clientId: "b", streamId: "pres-stream" },
                });
            });

            it("should not send anything when a client view isn't spotlighted", () => {
                const store = setup("host");

                store.dispatch(doSwapSpotlightOrder({ id: "a", targetId: "c" }));
                store.dispatch(doSwapSpotlightOrder({ id: "a", targetId: "gone" }));
                store.dispatch(doSwapSpotlightOrder({ id: "a", targetId: "a" }));

                expect(mockSignalEmit).not.toHaveBeenCalled();
            });
        });

        describe("when not authorized", () => {
            it("should not swap", () => {
                const store = setup("visitor");

                expect(() => store.dispatch(doSwapSpotlightOrder({ id: "a", targetId: "pres-b" }))).toThrow(
                    "Not authorized to perform this action",
                );

                expect(mockSignalEmit).not.toHaveBeenCalled();
            });
        });
    });
});
