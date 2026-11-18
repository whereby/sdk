import { Store as AppStore } from "../../redux/store";
import { GridEvents } from "./events";
import { gridStateDefinition } from "./state";
import { GridState } from "./types";
import { doRemoveSpotlight, doSpotlightParticipant, doSwapSpotlightOrder } from "../../redux/slices/spotlights";
import { doReorderClientViews, doSetClientViewOrder } from "../../redux/slices/roomLayout";
import { BaseClient } from "../BaseClient";
import { ClientView, RoomIntegrationSessionView } from "../../redux";

export class GridClient extends BaseClient<GridState, GridEvents> {
    constructor(store: AppStore) {
        super(store, gridStateDefinition);
    }

    /* Subscriptions */

    public subscribeClientViews(callback: (clientViews: ClientView[]) => void): () => void {
        return this.subscribeToStateKey("allClientViews", callback);
    }

    public subscribeSpotlightedParticipants(callback: (spotlighted: ClientView[]) => void): () => void {
        return this.subscribeToStateKey("spotlightedParticipants", callback);
    }

    public subscribeNumberOfClientViews(callback: (num: number) => void): () => void {
        return this.subscribeToStateKey("numParticipants", callback);
    }

    public subscribeRunningRoomIntegrations(callback: (sessions: RoomIntegrationSessionView[]) => void): () => void {
        return this.subscribeToStateKey("runningRoomIntegrations", callback);
    }

    /* Actions */

    public spotlightParticipant(id: string) {
        this.store.dispatch(doSpotlightParticipant({ id }));
    }

    public removeSpotlight(id: string) {
        this.store.dispatch(doRemoveSpotlight({ id }));
    }

    /** Only for this participant. */
    public reorderClientViews({ id, targetId }: { id: string; targetId: string }) {
        if (typeof id !== "string" || typeof targetId !== "string") {
            throw new TypeError("reorderClientViews expects { id, targetId } with string client view ids");
        }
        this.store.dispatch(doReorderClientViews({ id, targetId }));
    }

    /** Only for this participant. Puts the listed client views first; the rest keep their current order. */
    public setClientViewOrder(ids: string[]) {
        if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) {
            throw new TypeError("setClientViewOrder expects an array of client view ids");
        }
        this.store.dispatch(doSetClientViewOrder(ids));
    }

    /** For everyone in the room. Needs `canSpotlight`. */
    public swapSpotlightOrder({ id, targetId }: { id: string; targetId: string }) {
        if (typeof id !== "string" || typeof targetId !== "string") {
            throw new TypeError("swapSpotlightOrder expects { id, targetId } with string client view ids");
        }
        this.store.dispatch(doSwapSpotlightOrder({ id, targetId }));
    }
}
