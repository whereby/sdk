import fs from "fs";

const HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;

/**
 * Writes mono 16-bit PCM to a WAV file. Only used for debugging the audio mixer.
 */
export class WavWriter {
    private fd: number;
    private dataBytes = 0;

    constructor(
        path: string,
        private sampleRate: number,
    ) {
        this.fd = fs.openSync(path, "w");
        fs.writeSync(this.fd, this.header());
    }

    private header(): Buffer {
        const header = Buffer.alloc(HEADER_BYTES);
        header.write("RIFF", 0);
        header.writeUInt32LE(HEADER_BYTES - 8 + this.dataBytes, 4);
        header.write("WAVEfmt ", 8);
        header.writeUInt32LE(16, 16); // fmt chunk size
        header.writeUInt16LE(1, 20); // PCM
        header.writeUInt16LE(1, 22); // channels
        header.writeUInt32LE(this.sampleRate, 24);
        header.writeUInt32LE(this.sampleRate * BYTES_PER_SAMPLE, 28);
        header.writeUInt16LE(BYTES_PER_SAMPLE, 32);
        header.writeUInt16LE(BYTES_PER_SAMPLE * 8, 34);
        header.write("data", 36);
        header.writeUInt32LE(this.dataBytes, 40);
        return header;
    }

    write(samples: Int16Array) {
        fs.writeSync(this.fd, Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
        this.dataBytes += samples.byteLength;
    }

    close() {
        // The sizes in the header are only known now
        fs.writeSync(this.fd, this.header(), 0, HEADER_BYTES, 0);
        fs.closeSync(this.fd);
    }
}
