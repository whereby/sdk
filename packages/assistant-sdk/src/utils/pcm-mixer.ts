import wrtc from "@roamhq/wrtc";
import { AudioSink } from "./AudioEndpoints";
import { WavWriter } from "./WavWriter";

// Participants/screenshares are assigned to a fixed number of slots based on their mute/unmute state.
export const MIXER_SLOTS = 20;
export const SAMPLE_RATE_IN_HZ = 48000;
export const FRAME_SAMPLES = 480;
const FRAME_MS = (FRAME_SAMPLES / SAMPLE_RATE_IN_HZ) * 1000;
// Shorter than a frame, since timers fire late
const TICK_MS = 5;
// Bounds the delay that a blocked event loop or clock drift can add: older queued audio is dropped, and the mixer
// skips ahead instead of catching up when it's further behind than this.
export const MAX_QUEUED_FRAMES = 20;

type Slot = { frames: Int16Array[]; remainder: Int16Array };
type DebugWriters = { slots: WavWriter[]; mixed: WavWriter };

const createSlot = (): Slot => ({ frames: [], remainder: new Int16Array(0) });

const nowMs = () => Number(process.hrtime.bigint()) / 1e6;

export function mixFrames(frames: Int16Array[]): Int16Array {
    const mixed = new Int16Array(FRAME_SAMPLES);
    for (let i = 0; i < FRAME_SAMPLES; i++) {
        let sum = 0;
        for (const frame of frames) sum += frame[i];
        mixed[i] = Math.max(-32768, Math.min(32767, sum));
    }
    return mixed;
}

/**
 * Linear interpolation resampler. Mostly used for 16kHz -> 48kHz.
 */
export function resampleTo48kHz(input: Int16Array, inputSampleRate: number, inputFrames: number): Int16Array {
    const ratio = SAMPLE_RATE_IN_HZ / inputSampleRate;
    const output = new Int16Array(Math.floor(inputFrames * ratio));

    for (let i = 0; i < output.length; i++) {
        const inputIndex = i / ratio;
        const index = Math.floor(inputIndex);
        const fraction = inputIndex - index;

        if (index + 1 < input.length) {
            output[i] = Math.round(input[index] + (input[index + 1] - input[index]) * fraction);
        } else {
            output[i] = input[Math.min(index, input.length - 1)];
        }
    }

    return output;
}

/**
 * Mixes the audio of up to MIXER_SLOTS tracks into an RTCAudioSource, one 10 ms frame at a time. The output runs on
 * the wall clock, with silence for slots that have no audio queued, so late or bursty input never stalls it.
 */
export function createPcmMixer({ debug = false }: { debug?: boolean } = {}) {
    const slots = Array.from({ length: MIXER_SLOTS }, createSlot);
    let interval: NodeJS.Timeout | null = null;
    let debugWriters: DebugWriters | null = null;

    function enqueueSamples(slotIndex: number, samples: Int16Array) {
        const slot = slots[slotIndex];
        const pending = new Int16Array(slot.remainder.length + samples.length);
        pending.set(slot.remainder);
        pending.set(samples, slot.remainder.length);

        let offset = 0;
        for (; pending.length - offset >= FRAME_SAMPLES; offset += FRAME_SAMPLES) {
            slot.frames.push(pending.subarray(offset, offset + FRAME_SAMPLES));
        }
        slot.remainder = pending.subarray(offset);

        if (slot.frames.length > MAX_QUEUED_FRAMES) {
            slot.frames.splice(0, slot.frames.length - MAX_QUEUED_FRAMES);
        }
    }

    function mixNextFrame(): Int16Array {
        const slotFrames = slots.map(({ frames }) => frames.shift());
        const mixed = mixFrames(slotFrames.filter((frame) => frame !== undefined));

        if (debugWriters) {
            const silence = new Int16Array(FRAME_SAMPLES);
            debugWriters.slots.forEach((writer, i) => writer.write(slotFrames[i] ?? silence));
            debugWriters.mixed.write(mixed);
        }

        return mixed;
    }

    function start(rtcAudioSource: wrtc.nonstandard.RTCAudioSource) {
        if (interval) return;

        if (debug) {
            debugWriters = {
                slots: slots.map((_, i) => new WavWriter(`pre${i}.wav`, SAMPLE_RATE_IN_HZ)),
                mixed: new WavWriter("mixed.wav", SAMPLE_RATE_IN_HZ),
            };
        }

        let nextDueMs = nowMs() + FRAME_MS;
        interval = setInterval(() => {
            const now = nowMs();
            if (now - nextDueMs > MAX_QUEUED_FRAMES * FRAME_MS) nextDueMs = now;

            for (; now >= nextDueMs; nextDueMs += FRAME_MS) {
                rtcAudioSource.onData({ samples: mixNextFrame(), sampleRate: SAMPLE_RATE_IN_HZ });
            }
        }, TICK_MS);
    }

    function stop() {
        if (interval) clearInterval(interval);
        interval = null;
        slots.forEach((_, i) => clearSlot(i));
        debugWriters?.slots.forEach((writer) => writer.close());
        debugWriters?.mixed.close();
        debugWriters = null;
    }

    /**
     * Drop a slot's queued audio, so it isn't played after its participant or screenshare is gone.
     */
    function clearSlot(slotIndex: number) {
        slots[slotIndex] = createSlot();
    }

    /**
     * Feed a track's audio into a slot. Returns a function that stops it.
     */
    function attachTrack(slotIndex: number, audioTrack: wrtc.MediaStreamTrack): () => void {
        const sink = new AudioSink(audioTrack);
        const unsubscribe = sink.subscribe(({ samples, sampleRate, channelCount, bitsPerSample, numberOfFrames }) => {
            if (channelCount !== 1 || bitsPerSample !== 16) return;

            enqueueSamples(
                slotIndex,
                sampleRate === SAMPLE_RATE_IN_HZ
                    ? samples
                    : resampleTo48kHz(samples, sampleRate, numberOfFrames ?? samples.length),
            );
        });

        return () => {
            unsubscribe();
            sink.stop();
        };
    }

    return { start, stop, attachTrack, clearSlot };
}
