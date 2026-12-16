import fs from "fs";
import os from "os";
import path from "path";
import wrtc from "@roamhq/wrtc";
import { createPcmMixer, FRAME_SAMPLES, mixFrames, resampleTo48kHz } from "../pcm-mixer";

type AudioData = {
    samples: Int16Array;
    sampleRate: number;
    channelCount: number;
    bitsPerSample: number;
    numberOfFrames?: number;
};
type MockSink = { ondata?: (data: AudioData) => void; stop: jest.Mock };

const mockSinks: MockSink[] = [];

jest.mock("@roamhq/wrtc", () => ({
    nonstandard: {
        RTCAudioSink: class {
            stop = jest.fn();
            constructor() {
                mockSinks.push(this);
            }
        },
        RTCAudioSource: class {},
    },
}));

const track = {} as wrtc.MediaStreamTrack;
const frame = (value: number, length = FRAME_SAMPLES) => new Int16Array(length).fill(value);

describe("mixFrames", () => {
    it("should sum the samples of all frames", () => {
        expect(mixFrames([frame(100), frame(-30), frame(5)])).toEqual(frame(75));
    });

    it("should clamp to the 16-bit range", () => {
        expect(mixFrames([frame(30000), frame(30000)])).toEqual(frame(32767));
        expect(mixFrames([frame(-30000), frame(-30000)])).toEqual(frame(-32768));
    });

    it("should return silence without frames", () => {
        expect(mixFrames([])).toEqual(frame(0));
    });
});

describe("resampleTo48kHz", () => {
    it("should interpolate between samples", () => {
        expect([...resampleTo48kHz(Int16Array.from([0, 300, 600]), 16000, 3)]).toEqual([
            0, 100, 200, 300, 400, 500, 600, 600, 600,
        ]);
    });
});

describe("createPcmMixer", () => {
    let mixer: ReturnType<typeof createPcmMixer>;
    let onData: jest.Mock;
    let source: wrtc.nonstandard.RTCAudioSource;

    const send = (sink: MockSink, samples: Int16Array, overrides: Partial<AudioData> = {}) =>
        sink.ondata?.({ samples, sampleRate: 48000, channelCount: 1, bitsPerSample: 16, ...overrides });
    // The first sample of each frame sent to the source
    const output = () => onData.mock.calls.map(([{ samples }]) => samples[0]);

    beforeEach(() => {
        jest.useFakeTimers();
        mockSinks.length = 0;
        onData = jest.fn();
        source = { onData } as unknown as wrtc.nonstandard.RTCAudioSource;
        mixer = createPcmMixer();
    });

    afterEach(() => {
        mixer.stop();
        jest.useRealTimers();
    });

    it("should output one frame every 10 ms, with silence when there is no audio", () => {
        mixer.start(source);
        jest.advanceTimersByTime(100);

        expect(onData).toHaveBeenCalledTimes(10);
        expect(onData).toHaveBeenLastCalledWith({ samples: frame(0), sampleRate: 48000 });
    });

    it("should not output twice as fast when started twice", () => {
        mixer.start(source);
        mixer.start(source);
        jest.advanceTimersByTime(100);

        expect(onData).toHaveBeenCalledTimes(10);
    });

    it("should mix the audio of all slots", () => {
        mixer.start(source);
        mixer.attachTrack(0, track);
        mixer.attachTrack(1, track);
        send(mockSinks[0], frame(100));
        send(mockSinks[0], frame(200));
        send(mockSinks[1], frame(10));
        jest.advanceTimersByTime(30);

        expect(output()).toEqual([110, 200, 0]);
    });

    it("should reassemble input that isn't in 10 ms frames", () => {
        mixer.start(source);
        mixer.attachTrack(0, track);
        send(mockSinks[0], frame(1, 300));
        send(mockSinks[0], frame(2, 660));
        jest.advanceTimersByTime(20);

        expect(onData.mock.calls[0][0].samples).toEqual(Int16Array.from([...frame(1, 300), ...frame(2, 180)]));
        expect(onData.mock.calls[1][0].samples).toEqual(frame(2));
    });

    it("should resample 16 kHz input", () => {
        mixer.start(source);
        mixer.attachTrack(0, track);
        send(mockSinks[0], frame(7, 160), { sampleRate: 16000, numberOfFrames: 160 });
        jest.advanceTimersByTime(10);

        expect(onData).toHaveBeenCalledWith({ samples: frame(7), sampleRate: 48000 });
    });

    it("should ignore input that isn't 16-bit mono", () => {
        mixer.start(source);
        mixer.attachTrack(0, track);
        send(mockSinks[0], frame(7), { channelCount: 2 });
        send(mockSinks[0], frame(7), { bitsPerSample: 8 });
        jest.advanceTimersByTime(20);

        expect(output()).toEqual([0, 0]);
    });

    it("should play all queued audio in order, however much there is", () => {
        mixer.start(source);
        mixer.attachTrack(0, track);
        const values = Array.from({ length: 500 }, (_, i) => i + 1);
        values.forEach((value) => send(mockSinks[0], frame(value)));
        jest.advanceTimersByTime(5000);

        expect(output()).toEqual(values);
    });

    describe("when the event loop has been blocked", () => {
        // Moves the clock without running timers, until the next tick
        const block = (ms: number) => {
            const clock = process.hrtime.bigint.bind(process.hrtime);
            jest.spyOn(process.hrtime, "bigint").mockImplementation(() => clock() + BigInt(ms * 1e6));
            jest.advanceTimersToNextTimer();
        };

        afterEach(() => jest.restoreAllMocks());

        it("should catch up on missed frames", () => {
            mixer.start(source);
            block(50);

            expect(onData).toHaveBeenCalledTimes(5);
        });

        it("should skip ahead when it is too far behind", () => {
            mixer.start(source);
            block(60_000);

            expect(onData).toHaveBeenCalledTimes(1);
        });

        it("should not lose queued audio when it skips ahead", () => {
            mixer.start(source);
            mixer.attachTrack(0, track);
            const values = Array.from({ length: 50 }, (_, i) => i + 1);
            values.forEach((value) => send(mockSinks[0], frame(value)));
            block(60_000);
            jest.advanceTimersByTime(490);

            expect(output()).toEqual(values);
        });
    });

    it("should drop queued audio when a slot is cleared", () => {
        mixer.start(source);
        mixer.attachTrack(0, track);
        send(mockSinks[0], frame(100, FRAME_SAMPLES + 10));
        mixer.clearSlot(0);
        send(mockSinks[0], frame(5));
        jest.advanceTimersByTime(20);

        expect(output()).toEqual([5, 0]);
    });

    it("should stop reading a track when it is detached", () => {
        mixer.start(source);
        const detach = mixer.attachTrack(0, track);
        detach();
        send(mockSinks[0], frame(100));
        jest.advanceTimersByTime(10);

        expect(mockSinks[0].stop).toHaveBeenCalled();
        expect(output()).toEqual([0]);
    });

    it("should stop the output, and start again without old audio", () => {
        mixer.start(source);
        mixer.attachTrack(0, track);
        send(mockSinks[0], frame(100));
        mixer.stop();
        jest.advanceTimersByTime(100);
        expect(onData).not.toHaveBeenCalled();

        mixer.start(source);
        jest.advanceTimersByTime(10);
        expect(output()).toEqual([0]);
    });

    it("should write each slot and the mix to WAV files in debug mode", () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pcm-mixer-"));
        const cwd = process.cwd();
        process.chdir(dir);
        try {
            const debugMixer = createPcmMixer({ debug: true });
            debugMixer.start(source);
            debugMixer.attachTrack(0, track);
            debugMixer.attachTrack(1, track);
            send(mockSinks[0], frame(100));
            send(mockSinks[1], frame(10));
            jest.advanceTimersByTime(20);
            debugMixer.stop();

            const mixed = fs.readFileSync("mixed.wav");
            expect(mixed.toString("latin1", 0, 4)).toBe("RIFF");
            expect(mixed.readUInt32LE(24)).toBe(48000);
            expect(mixed.readUInt32LE(40)).toBe(2 * FRAME_SAMPLES * 2);
            expect(mixed.length).toBe(44 + 2 * FRAME_SAMPLES * 2);
            expect(mixed.readInt16LE(44)).toBe(110);
            expect(fs.readFileSync("pre1.wav").readInt16LE(44)).toBe(10);
        } finally {
            process.chdir(cwd);
            fs.rmSync(dir, { recursive: true });
        }
    });
});
