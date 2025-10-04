
export interface SequenceStep {
    active: boolean;
    note: string;
}

export type Waveform = "sine" | "square" | "sawtooth" | "triangle" | "pulse";
export type LfoTarget = "none" | "pitch" | "filter" | "modIndex";
export type DelayTime = "8n" | "8n." | "8t" | "4n" | "4n." | "4t";

export interface SynthSettings {
    masterVolume: number;
    portamento: number;
    carrierWaveform: Waveform;
    carrierPwm: number;
    carrierAttack: number;
    carrierDecay: number;
    carrierSustain: number;
    carrierRelease: number;
    modulatorWaveform: Waveform;
    modulationIndex: number;
    modulatorAttack: number;
    modulatorDecay: number;
    modulatorSustain: number;
    modulatorRelease: number;
    filterCutoff: number;
    filterResonance: number;
    filterEnvAttack: number;
    filterEnvDecay: number;
    filterEnvSustain: number;
    filterEnvRelease: number;
    filterEnvAmount: number;
    lfoWaveform: Waveform;
    lfoFrequency: number;
    lfoAmount: number;
    lfoTarget: LfoTarget;
    tempo: number;
    swing: number;
    sequencerLength: number;
    delayOn: boolean;
    delayTime: DelayTime;
    delayFeedback: number;
    delayWet: number;
    delayPingPong: boolean;
    reverbOn: boolean;
    reverbDecay: number;
    reverbWet: number;
    sequence: SequenceStep[];
}
