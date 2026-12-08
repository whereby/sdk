// per tab: what this page knew about each room, to tell a reload
const STORAGE_KEY = "whereby-sdk-room-sessions";

export interface StoredRoomSession {
    pageLoadId: number;
    lastSeen: number;
    roomSessionId: string | null;
}

type StoredRoomSessions = Partial<Record<string, StoredRoomSession>>;

// unique per page load: its start time
export const PAGE_LOAD_ID = Date.now();

// whether the browser reloaded this page
export function isPageReload(): boolean {
    try {
        const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
        return navigation?.type === "reload";
    } catch {
        return false;
    }
}

export type RoomSessionStorageError = "blocked" | "full";

// undefined in node and React Native
function getSessionStorage(): Storage | "blocked" | undefined {
    try {
        return typeof sessionStorage === "undefined" ? undefined : sessionStorage;
    } catch {
        // e.g. a sandboxed iframe, or storage turned off
        return "blocked";
    }
}

function readRoomSessions(storage: Storage): StoredRoomSessions {
    try {
        return JSON.parse(storage.getItem(STORAGE_KEY) || "{}") as StoredRoomSessions;
    } catch {
        return {};
    }
}

export function readRoomSession(roomName: string): StoredRoomSession | undefined {
    const storage = getSessionStorage();
    return typeof storage === "object" ? readRoomSessions(storage)[roomName] : undefined;
}

export function writeRoomSession(
    roomName: string,
    roomSession: StoredRoomSession,
): RoomSessionStorageError | undefined {
    const storage = getSessionStorage();
    if (typeof storage !== "object") return storage;
    try {
        storage.setItem(STORAGE_KEY, JSON.stringify({ ...readRoomSessions(storage), [roomName]: roomSession }));
        return undefined;
    } catch (error) {
        return error instanceof DOMException && error.name === "QuotaExceededError" ? "full" : "blocked";
    }
}
