import { LocalMediaClient } from "../LocalMedia";
import { RoomConnectionClient } from "../RoomConnection";
import { roomConnectionSlice, Store } from "../../redux";
import { createStore } from "../../redux/tests/store.setup";
import type { ConnectionStatus } from "../../redux";

describe("BaseClient", () => {
    let store: Store;
    let roomConnection: RoomConnectionClient;
    let localMedia: LocalMediaClient;

    beforeEach(() => {
        store = createStore();
        roomConnection = new RoomConnectionClient(store);
        localMedia = new LocalMediaClient(store);
    });

    afterEach(() => {
        roomConnection.destroy();
    });

    const setConnectionStatus = (status: ConnectionStatus) =>
        store.dispatch(roomConnectionSlice.actions.connectionStatusChanged(status));

    describe("when a subscriber changes the store", () => {
        it("calls the subscriber once per change", () => {
            const callback = jest.fn(() => localMedia.stopMedia());
            roomConnection.subscribeToConnectionStatus(callback);

            setConnectionStatus("knock_rejected");

            expect(callback).toHaveBeenCalledTimes(1);
            expect(callback).toHaveBeenCalledWith("knock_rejected");
        });

        it("notifies each change once, in order", () => {
            const statuses: ConnectionStatus[] = [];
            roomConnection.subscribeToConnectionStatus((status) => {
                statuses.push(status);
                if (status === "knocking") {
                    setConnectionStatus("knock_rejected");
                }
            });
            const states: ConnectionStatus[] = [];
            roomConnection.subscribe((state) => states.push(state.connectionStatus));

            setConnectionStatus("knocking");

            expect(statuses).toEqual(["knocking", "knock_rejected"]);
            expect(states).toEqual(["knocking", "knock_rejected"]);
            expect(roomConnection.getState().connectionStatus).toEqual("knock_rejected");
        });
    });
});
