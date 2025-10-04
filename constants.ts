
import { SynthSettings, Waveform, LfoTarget, DelayTime } from './types';

export const ALL_NOTES = ["C2", "C#2", "D2", "D#2", "E2", "F2", "F#2", "G2", "G#2", "A2", "A#2", "B2", "C3", "C#3", "D3", "D#3", "E3", "F3", "F#3", "G3", "G#3", "A3", "A#3", "B3", "C4", "C#4", "D4", "D#4", "E4", "F4", "F#4", "G4", "G#4", "A4", "A#4", "B4", "C5", "C#5", "D5", "D#5", "E5", "F5", "F#5", "G5", "G#5", "A5", "A#5", "B5", "C6"];
export const DEFAULT_NOTES_FOR_SEQUENCE = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"];

export const WAVEFORM_OPTIONS: { value: Waveform; label: string }[] = [
    { value: 'sine', label: 'Sine' },
    { value: 'square', label: 'Square' },
    { value: 'sawtooth', label: 'Sawtooth' },
    { value: 'triangle', label: 'Triangle' },
];

export const CARRIER_WAVEFORM_OPTIONS: { value: Waveform; label: string }[] = [
    ...WAVEFORM_OPTIONS,
    { value: 'pulse', label: 'Pulse' },
]

export const LFO_TARGET_OPTIONS: { value: LfoTarget; label: string }[] = [
    { value: 'none', label: 'None' },
    { value: 'pitch', label: 'Pitch' },
    { value: 'filter', label: 'Filter' },
    { value: 'modIndex', label: 'Mod Index' },
];

export const DELAY_TIME_OPTIONS: { value: DelayTime; label: string }[] = [
    { value: '8n', label: '8n' },
    { value: '8n.', label: '8n.' },
    { value: '8t', label: '8t' },
    { value: '4n', label: '4n' },
    { value: '4n.', label: '4n.' },
    { value: '4t', label: '4t' },
];


export const INITIAL_SETTINGS: SynthSettings = {
    masterVolume: -6,
    portamento: 0.0,
    carrierWaveform: 'sine',
    carrierPwm: 0.5,
    carrierAttack: 0.01,
    carrierDecay: 0.1,
    carrierSustain: 0.9,
    carrierRelease: 1.0,
    modulatorWaveform: 'sine',
    modulationIndex: 10,
    modulatorAttack: 0.01,
    modulatorDecay: 0.1,
    modulatorSustain: 0.9,
    modulatorRelease: 1.0,
    filterCutoff: 15000,
    filterResonance: 1,
    filterEnvAttack: 0.01,
    filterEnvDecay: 0.1,
    filterEnvSustain: 0.5,
    filterEnvRelease: 1,
    filterEnvAmount: 2500,
    lfoWaveform: 'sine',
    lfoFrequency: 5,
    lfoAmount: 0,
    lfoTarget: 'none',
    tempo: 120,
    swing: 0,
    sequencerLength: 16,
    delayOn: false,
    delayTime: '8n',
    delayFeedback: 0.25,
    delayWet: 0.5,
    delayPingPong: false,
    reverbOn: false,
    reverbDecay: 1.5,
    reverbWet: 0.5,
    sequence: Array.from({ length: 16 }, (_, i) => ({
        active: false,
        note: DEFAULT_NOTES_FOR_SEQUENCE[i % DEFAULT_NOTES_FOR_SEQUENCE.length],
    }))
};
