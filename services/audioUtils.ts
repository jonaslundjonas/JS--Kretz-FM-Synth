
// @ts-nocheck

function encodeWAV(samples: Float32Array, numChannels: number, sampleRate: number): DataView {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeString = (offset: number, string: string) => {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true);
    view.setUint16(32, numChannels * 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, samples.length * 2, true);
    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
        const s = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    return view;
}

export function bufferToWav(buffer: any): Blob {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const length = buffer.length;
    const interleaved = new Float32Array(length * numChannels);
    const channels = Array.from({ length: numChannels }).map((_, i) => buffer.getChannelData(i));
    for (let i = 0; i < length; i++) {
        for (let channel = 0; channel < numChannels; channel++) {
            interleaved[i * numChannels + channel] = channels[channel][i];
        }
    }
    const dataView = encodeWAV(interleaved, numChannels, sampleRate);
    return new Blob([dataView], { type: 'audio/wav' });
}
