import {
    authorizationSlice,
    authorizationSliceInitialState,
    selectIsAuthorizedToLockRoom,
    selectIsAuthorizedToKickClient,
    selectIsAuthorizedToEndMeeting,
    selectIsAuthorizedToRequestAudioEnable,
    selectIsAuthorizedToRequestVideoEnable,
    selectIsAuthorizedToRequestScreenshareEnable,
    selectIsAuthorizedToAskToSpeak,
    selectIsAuthorizedToSpotlight,
    selectIsAuthorizedToManageBreakout,
    selectIsAuthorizedToManageRoomIntegration,
} from "../authorization";
import { roomSliceInitialState } from "../room";
import { RoleName } from "@whereby.com/media";
import { RootState } from "../../store";
import { signalEvents } from "../signalConnection/actions";
import { doAppStart } from "../app";

describe("authorizationSlice", () => {
    describe("reducers", () => {
        it("setRoomKey", () => {
            const result = authorizationSlice.reducer(undefined, authorizationSlice.actions.setRoomKey("roomKey"));

            expect(result.roomKey).toEqual("roomKey");
        });

        it("doAppStart", () => {
            const result = authorizationSlice.reducer(
                undefined,
                doAppStart({
                    roomUrl: "https://some.url/roomName",
                    roomKey: "roomKey",
                    displayName: "displayName",
                    externalId: "externalId",
                }),
            );
            expect(result.roomKey).toEqual("roomKey");
        });

        describe("signalEvents.roomJoined", () => {
            describe("on error", () => {
                it("should return default state", () => {
                    const result = authorizationSlice.reducer(
                        undefined,
                        signalEvents.roomJoined({
                            error: "internal_server_error",
                        }),
                    );
                    expect(result).toEqual(authorizationSliceInitialState);
                });
            });

            describe("on success", () => {
                it("should update state", () => {
                    const result = authorizationSlice.reducer(
                        undefined,
                        signalEvents.roomJoined({
                            selfId: "selfId",
                            breakoutGroup: null,
                            clientClaim: "clientClaim",
                            eventClaim: "",
                            room: {
                                mode: "normal",
                                clients: [
                                    {
                                        displayName: "displayName",
                                        id: "selfId",
                                        deviceId: "deviceId",
                                        streams: [],
                                        isAudioEnabled: true,
                                        isVideoEnabled: true,
                                        breakoutGroup: null,
                                        role: {
                                            roleName: "host",
                                        },
                                        startedCloudRecordingAt: null,
                                        startedLiveTranscriptionAt: null,
                                        externalId: null,
                                        isDialIn: false,
                                        isAudioRecorder: false,
                                    },
                                ],
                                knockers: [],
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
                    expect(result.roleName).toEqual("host");
                });
            });
        });
    });

    describe("selectors", () => {
        const selectors = {
            selectIsAuthorizedToLockRoom,
            selectIsAuthorizedToRequestAudioEnable,
            selectIsAuthorizedToRequestVideoEnable,
            selectIsAuthorizedToRequestScreenshareEnable,
            selectIsAuthorizedToKickClient,
            selectIsAuthorizedToEndMeeting,
            selectIsAuthorizedToAskToSpeak,
            selectIsAuthorizedToSpotlight,
            selectIsAuthorizedToManageBreakout,
            selectIsAuthorizedToManageRoomIntegration,
        };

        const moderators = ["owner", "member", "host", "assistant"];
        const expectedRoles: Record<keyof typeof selectors, { claimed: string[]; unclaimed: string[] }> = {
            selectIsAuthorizedToLockRoom: { claimed: moderators, unclaimed: ["visitor", "granted_visitor"] },
            selectIsAuthorizedToRequestAudioEnable: { claimed: moderators, unclaimed: moderators },
            selectIsAuthorizedToRequestVideoEnable: { claimed: moderators, unclaimed: moderators },
            selectIsAuthorizedToRequestScreenshareEnable: { claimed: moderators, unclaimed: moderators },
            selectIsAuthorizedToKickClient: { claimed: moderators, unclaimed: moderators },
            selectIsAuthorizedToEndMeeting: { claimed: moderators, unclaimed: moderators },
            selectIsAuthorizedToAskToSpeak: { claimed: moderators, unclaimed: moderators },
            selectIsAuthorizedToSpotlight: { claimed: moderators, unclaimed: moderators },
            selectIsAuthorizedToManageBreakout: { claimed: moderators, unclaimed: ["visitor", "granted_visitor"] },
            selectIsAuthorizedToManageRoomIntegration: {
                claimed: ["owner", "host", "assistant"],
                unclaimed: ["owner", "host", "assistant"],
            },
        };

        const roles: RoleName[] = ["owner", "member", "assistant", "host", "visitor", "granted_visitor"];
        const cases = (Object.keys(selectors) as Array<keyof typeof selectors>).flatMap((selectorName) =>
            roles.flatMap((roleName) =>
                (["claimed", "unclaimed"] as const).map((room) => ({
                    selectorName,
                    roleName,
                    room,
                    expected: expectedRoles[selectorName][room].includes(roleName),
                })),
            ),
        );

        it.each(cases)(
            "$selectorName is $expected for $roleName, room $room",
            ({ selectorName, roleName, room, expected }) => {
                const state = {
                    authorization: { ...authorizationSliceInitialState, roleName },
                    room: { ...roomSliceInitialState, isClaimed: room === "claimed" },
                } as unknown as RootState;

                expect(selectors[selectorName](state)).toEqual(expected);
            },
        );

        it("uses the claimed room's roles until the room is joined", () => {
            const state = {
                authorization: { ...authorizationSliceInitialState, roleName: "visitor" },
                room: roomSliceInitialState,
            } as unknown as RootState;

            expect(selectIsAuthorizedToLockRoom(state)).toBe(false);
        });
    });
});
