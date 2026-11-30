import type { GetUserMediaAttempt } from "@whereby.com/media";
import {
    devicePermissionChanged,
    devicePermissionQueried,
    devicePermissionsSlice,
    devicePermissionsSliceInitialState,
    getUserMediaAttempted,
} from "../devicePermissions";

const both = { audio: {}, video: {} };
const videoOnly = { video: {} };
const audioOnly = { audio: {} };

const ok = (constraints: MediaStreamConstraints): GetUserMediaAttempt => ({ constraints, outcome: { ok: true } });
const failed = (constraints: MediaStreamConstraints, errorName: string): GetUserMediaAttempt => ({
    constraints,
    outcome: { ok: false, errorName, errorMessage: "" },
});

const reduce = (attempts: GetUserMediaAttempt[], state = devicePermissionsSliceInitialState) =>
    devicePermissionsSlice.reducer(state, getUserMediaAttempted({ attempts }));

describe("devicePermissionsSlice", () => {
    describe("getUserMediaAttempted", () => {
        it("marks each kind it got as allowed", () => {
            expect(reduce([ok(both)])).toEqual({ camera: "granted", microphone: "granted" });
            expect(reduce([ok(videoOnly)])).toEqual({ camera: "granted", microphone: null });
        });

        it("marks a kind refused on its own as denied", () => {
            expect(
                reduce([failed(both, "NotAllowedError"), failed(videoOnly, "NotAllowedError"), ok(audioOnly)]),
            ).toEqual({ camera: "denied", microphone: "granted" });
        });

        it("learns nothing from a refusal for both kinds at once", () => {
            const state = { camera: "prompt" as const, microphone: "granted" as const };

            expect(reduce([failed(both, "NotAllowedError")], state)).toEqual(state);
        });

        it.each(["NotReadableError", "OverconstrainedError", "AbortError", "NotFoundError"])(
            "treats %s as a device failure, not a permission",
            (errorName) => {
                expect(reduce([failed(videoOnly, errorName)])).toEqual(devicePermissionsSliceInitialState);
            },
        );

        it("lets a later attempt win", () => {
            expect(reduce([failed(videoOnly, "NotAllowedError"), ok(videoOnly)]).camera).toEqual("granted");
        });
    });

    describe("devicePermissionQueried", () => {
        it("fills a kind that isn't known yet", () => {
            const result = devicePermissionsSlice.reducer(
                devicePermissionsSliceInitialState,
                devicePermissionQueried({ kind: "camera", permission: "prompt" }),
            );

            expect(result.camera).toEqual("prompt");
        });

        it("doesn't replace what getUserMedia or a change event said while the query was out", () => {
            const result = devicePermissionsSlice.reducer(
                { camera: "granted", microphone: null },
                devicePermissionQueried({ kind: "camera", permission: "prompt" }),
            );

            expect(result.camera).toEqual("granted");
        });
    });

    describe("devicePermissionChanged", () => {
        it("replaces what was known", () => {
            const result = devicePermissionsSlice.reducer(
                { camera: "granted", microphone: "granted" },
                devicePermissionChanged({ kind: "camera", permission: "denied" }),
            );

            expect(result).toEqual({ camera: "denied", microphone: "granted" });
        });
    });
});
