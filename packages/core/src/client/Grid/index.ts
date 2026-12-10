import { Store as AppStore } from "../../redux/store";
import {
    CLIENT_VIEW_CHANGED,
    CLIENT_VIEW_SPOTLIGHTS_CHANGED,
    GridEvents,
    NUMBER_OF_CLIENT_VIEWS_CHANGED,
    RUNNING_ROOM_INTEGRATIONS_CHANGED,
} from "./events";
import { selectGridState } from "./selector";
import { GridState } from "./types";
import { doRemoveSpotlight, doSpotlightParticipant, doSwapSpotlightOrder } from "../../redux/slices/spotlights";
import { doReorderClientViews, doSetClientViewOrder } from "../../redux/slices/roomLayout";
import { BaseClient } from "../BaseClient";
import { ClientView, RoomIntegrationSessionView } from "../../redux";

export class GridClient extends BaseClient<GridState, GridEvents> {
    private clientViewSubscribers = new Set<(clientViews: ClientView[]) => void>();
    private spotlightedSubscribers = new Set<(spotlighted: ClientView[]) => void>();
    private numberOfClientViewsSubscribers = new Set<(num: number) => void>();
    private runningRoomIntegrationsSubscribers = new Set<(sessions: RoomIntegrationSessionView[]) => void>();

    constructor(store: AppStore) {
        super(store);
    }

    protected handleStateChanges(state: GridState, previousState: GridState): void {
        if (state.allClientViews !== previousState.allClientViews) {
            this.clientViewSubscribers.forEach((cb) => cb(state.allClientViews));
            this.emit(CLIENT_VIEW_CHANGED, state.allClientViews);
        }

        if (state.spotlightedParticipants !== previousState.spotlightedParticipants) {
            this.spotlightedSubscribers.forEach((cb) => cb(state.spotlightedParticipants));
            this.emit(CLIENT_VIEW_SPOTLIGHTS_CHANGED, state.spotlightedParticipants);
        }

        if (state.numParticipants !== previousState.numParticipants) {
            this.numberOfClientViewsSubscribers.forEach((cb) => cb(state.numParticipants));
            this.emit(NUMBER_OF_CLIENT_VIEWS_CHANGED, state.numParticipants);
        }

        if (state.runningRoomIntegrations !== previousState.runningRoomIntegrations) {
            this.runningRoomIntegrationsSubscribers.forEach((cb) => cb(state.runningRoomIntegrations));
            this.emit(RUNNING_ROOM_INTEGRATIONS_CHANGED, state.runningRoomIntegrations);
        }
    }

    public getState(): GridState {
        return selectGridState(this.store.getState());
    }

    /* Subscriptions */

    public subscribeClientViews(callback: (clientViews: ClientView[]) => void): () => void {
        this.clientViewSubscribers.add(callback);
        return () => this.clientViewSubscribers.delete(callback);
    }

    public subscribeSpotlightedParticipants(callback: (spotlighted: ClientView[]) => void): () => void {
        this.spotlightedSubscribers.add(callback);
        return () => this.spotlightedSubscribers.delete(callback);
    }

    public subscribeNumberOfClientViews(callback: (num: number) => void): () => void {
        this.numberOfClientViewsSubscribers.add(callback);
        return () => this.numberOfClientViewsSubscribers.delete(callback);
    }

    public subscribeRunningRoomIntegrations(callback: (sessions: RoomIntegrationSessionView[]) => void): () => void {
        this.runningRoomIntegrationsSubscribers.add(callback);
        return () => this.runningRoomIntegrationsSubscribers.delete(callback);
    }

    /* Actions */

    /**
     * Spotlight a client view.
     * @param id - The client view id: the participant's id for their camera, or the screenshare's view id
     * (`pres-<participantId>`) for their screenshare.
     */
    public spotlightParticipant(id: string) {
        this.store.dispatch(doSpotlightParticipant({ id }));
    }

    /**
     * Remove the spotlight from a client view. Needs `canSpotlight`, except for this participant's own client views.
     * @param id - The client view id, as for `spotlightParticipant`.
     */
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

    public destroy() {
        super.destroy();
        this.clientViewSubscribers.clear();
        this.spotlightedSubscribers.clear();
        this.numberOfClientViewsSubscribers.clear();
        this.runningRoomIntegrationsSubscribers.clear();
        this.removeAllListeners();
    }
}
