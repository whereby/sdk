import * as React from "react";
import { WherebyContext } from "../Provider";
import { CURRENT_SPEAKER_CHANGED } from "@whereby.com/core";
import adapterRaw from "webrtc-adapter";

// @ts-ignore
const adapter = adapterRaw.default ?? adapterRaw;
const isSafari = adapter.browserDetails?.browser === "safari";

export const useAudioOutput = (
    element: React.RefObject<HTMLMediaElement | null>,
    { stream, muted }: { stream?: MediaStream | null; muted?: boolean },
) => {
    const client = React.useContext(WherebyContext)?.getLocalMedia();
    const [currentSpeakerId, setCurrentSpeakerId] = React.useState<string | undefined>(
        client?.getState().currentSpeakerDeviceId,
    );

    const listener = React.useCallback((speakerId?: string) => {
        setCurrentSpeakerId(speakerId);
    }, []);

    React.useEffect(() => {
        client?.addListener(CURRENT_SPEAKER_CHANGED, listener);

        return () => {
            client?.removeListener(CURRENT_SPEAKER_CHANGED, listener);
        };
    }, [client]);

    React.useEffect(() => {
        if (!element.current || muted || !stream) {
            return;
        }

        if (element.current.srcObject !== stream) {
            element.current.srcObject = stream;
        }

        // Safari 27 won't autoplay an <audio> element that has no renderer (WebKit bug 326969),
        // so start playback explicitly.
        if (isSafari) {
            element.current.play().catch((err) => {
                console.warn(`Failed to start audio playback: ${err}`);
            });
        }

        if (element.current.setSinkId) {
            if (currentSpeakerId) {
                element.current.setSinkId(currentSpeakerId).catch((err) => {
                    console.warn(`Failed to set audio output device: ${err}`);
                    return;
                });
            } else if (element.current.sinkId) {
                element.current.setSinkId("").catch((err) => {
                    console.warn(`Failed to reset audio output device: ${err}`);
                });
            }
        }
    }, [stream, element, currentSpeakerId, muted]);
};
