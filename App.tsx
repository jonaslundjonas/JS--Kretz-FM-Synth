
import React, { useState, useRef, useEffect, useCallback, ChangeEvent } from 'react';
import { SynthSettings, SequenceStep, Waveform, LfoTarget, DelayTime } from './types';
import { INITIAL_SETTINGS, ALL_NOTES, DEFAULT_NOTES_FOR_SEQUENCE, WAVEFORM_OPTIONS, CARRIER_WAVEFORM_OPTIONS, LFO_TARGET_OPTIONS, DELAY_TIME_OPTIONS } from './constants';
import { ControlGroup, Slider, Select, Button, ToggleSwitch } from './components/ui';
import { bufferToWav } from './services/audioUtils';

// @ts-ignore: Tone is loaded from a CDN
const Tone = window.Tone;

type ToneFMSynth = any;
type ToneObjects = {
    masterVolume: any;
    limiter: any;
    reverb: any;
    delay: any;
    filter: any;
    filterEnvelope: any;
    lfo: any;
    synth: ToneFMSynth;
    sequencerLoop: any;
    meter: any;
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-gray-800/50 rounded-xl p-4 md:p-6 shadow-lg">
        <h2 className="text-xl font-bold text-white mb-4 border-b border-gray-700 pb-2">{title}</h2>
        {children}
    </div>
);

const EnvelopeControls: React.FC<{ prefix: string; settings: SynthSettings; handleChange: (field: keyof SynthSettings, value: any) => void; }> = ({ prefix, settings, handleChange }) => {
    return (
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 mt-2">
            <ControlGroup label="Attack">
                <Slider id={`${prefix}Attack`} min={0.01} max={2} step={0.01} unit="s" value={settings[`${prefix}Attack`]} onChange={e => handleChange(`${prefix}Attack`, parseFloat(e.target.value))} />
            </ControlGroup>
            <ControlGroup label="Decay">
                <Slider id={`${prefix}Decay`} min={0.01} max={2} step={0.01} unit="s" value={settings[`${prefix}Decay`]} onChange={e => handleChange(`${prefix}Decay`, parseFloat(e.target.value))} />
            </ControlGroup>
            <ControlGroup label="Sustain">
                <Slider id={`${prefix}Sustain`} min={0} max={1} step={0.01} value={settings[`${prefix}Sustain`]} onChange={e => handleChange(`${prefix}Sustain`, parseFloat(e.target.value))} />
            </ControlGroup>
            <ControlGroup label="Release">
                <Slider id={`${prefix}Release`} min={0.01} max={3} step={0.01} unit="s" value={settings[`${prefix}Release`]} onChange={e => handleChange(`${prefix}Release`, parseFloat(e.target.value))} />
            </ControlGroup>
        </div>
    );
}

export default function App() {
    const [isReady, setIsReady] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [message, setMessage] = useState('');
    const [settings, setSettings] = useState<SynthSettings>(INITIAL_SETTINGS);
    const [outputLevel, setOutputLevel] = useState(0);
    const [currentStep, setCurrentStep] = useState(-1);
    const loadInputRef = useRef<HTMLInputElement>(null);

    const toneObjects = useRef<Partial<ToneObjects>>({});
    const sequenceRef = useRef(settings.sequence);

    useEffect(() => {
        sequenceRef.current = settings.sequence;
    }, [settings.sequence]);
    
    const showMessage = useCallback((msg: string, duration = 3000) => {
        setMessage(msg);
        setTimeout(() => setMessage(''), duration);
    }, []);

    const showLoading = (msg: string) => {
        setLoadingMessage(msg);
        setIsLoading(true);
    };

    const hideLoading = () => setIsLoading(false);
    
    const handleSettingChange = useCallback((field: keyof SynthSettings, value: any) => {
        setSettings(prev => ({ ...prev, [field]: value }));
    }, []);

    const createSequencerLoop = useCallback(() => {
        let noteIsOn = false;
        const loop = new Tone.Sequence((time: any, step: number) => {
            Tone.Draw.schedule(() => setCurrentStep(step), time);
            
            const stepData = sequenceRef.current[step];
            const isActive = stepData?.active;

            if (isActive) {
                if (!noteIsOn) {
                    toneObjects.current.synth?.triggerAttack(stepData.note, time);
                    toneObjects.current.filterEnvelope?.triggerAttack(time);
                    noteIsOn = true;
                } else {
                    toneObjects.current.synth?.setNote(stepData.note, time);
                }
            } else {
                if (noteIsOn) {
                    toneObjects.current.synth?.triggerRelease(time);
                    toneObjects.current.filterEnvelope?.triggerRelease(time);
                    noteIsOn = false;
                }
            }
        }, Array.from({ length: settings.sequencerLength }, (_, i) => i), "16n").start(0);

        Tone.Transport.off('loopEnd');
        Tone.Transport.on('loopEnd', (time: any) => {
            if (noteIsOn) {
                toneObjects.current.synth?.triggerRelease(time);
                toneObjects.current.filterEnvelope?.triggerRelease(time);
                noteIsOn = false;
            }
        });
        return loop;
    }, [settings.sequencerLength]);


    const initAudio = useCallback(async () => {
        showLoading("Initializing Audio Engine...");
        try {
            await Tone.start();
            
            toneObjects.current.masterVolume = new Tone.Volume(settings.masterVolume).toDestination();
            toneObjects.current.limiter = new Tone.Limiter(-6).connect(toneObjects.current.masterVolume);
            toneObjects.current.reverb = new Tone.Reverb().connect(toneObjects.current.limiter);
            toneObjects.current.delay = new Tone.FeedbackDelay().connect(toneObjects.current.reverb);
            toneObjects.current.filter = new Tone.Filter(settings.filterCutoff, "lowpass").connect(toneObjects.current.delay);
            toneObjects.current.filterEnvelope = new Tone.FrequencyEnvelope();
            toneObjects.current.filterEnvelope.connect(toneObjects.current.filter.frequency);
            toneObjects.current.lfo = new Tone.LFO();
            toneObjects.current.synth = new Tone.FMSynth().connect(toneObjects.current.filter);
            toneObjects.current.meter = new Tone.Meter();
            toneObjects.current.masterVolume.connect(toneObjects.current.meter);

            setInterval(() => {
                const level = Tone.dbToGain(toneObjects.current.meter.getValue());
                setOutputLevel(Math.min(100, level * 150));
            }, 50);

            Tone.Transport.bpm.value = settings.tempo;
            Tone.Transport.loop = true;
            toneObjects.current.sequencerLoop = createSequencerLoop();
            
            setIsReady(true);
            showMessage("Synthesizer Ready!");
        } catch (e) {
            console.error("Error starting Tone.js:", e);
            showMessage("Could not initialize audio engine.", 5000);
        } finally {
            hideLoading();
        }
    }, []);

    useEffect(() => {
        if (!isReady || !toneObjects.current.masterVolume) return;
        toneObjects.current.masterVolume.volume.value = settings.masterVolume;
        toneObjects.current.synth.portamento = settings.portamento;
        toneObjects.current.synth.oscillator.type = settings.carrierWaveform;
        if (settings.carrierWaveform === 'pulse') {
             toneObjects.current.synth.oscillator.width.value = settings.carrierPwm;
        }
        Object.assign(toneObjects.current.synth.envelope, { attack: settings.carrierAttack, decay: settings.carrierDecay, sustain: settings.carrierSustain, release: settings.carrierRelease });
        toneObjects.current.synth.modulation.type = settings.modulatorWaveform;
        toneObjects.current.synth.modulationIndex.value = settings.modulationIndex;
        Object.assign(toneObjects.current.synth.modulationEnvelope, { attack: settings.modulatorAttack, decay: settings.modulatorDecay, sustain: settings.modulatorSustain, release: settings.modulatorRelease });
        toneObjects.current.filter.frequency.value = settings.filterCutoff;
        toneObjects.current.filter.Q.value = settings.filterResonance;
        Object.assign(toneObjects.current.filterEnvelope, { attack: settings.filterEnvAttack, decay: settings.filterEnvDecay, sustain: settings.filterEnvSustain, release: settings.filterEnvRelease });
        
        const cutoff = Math.max(20, settings.filterCutoff);
        const amount = settings.filterEnvAmount;
        toneObjects.current.filterEnvelope.baseFrequency = cutoff;
        toneObjects.current.filterEnvelope.octaves = Math.log2(Math.max(1.001, (cutoff + amount) / cutoff));
        
        toneObjects.current.lfo.type = settings.lfoWaveform;
        toneObjects.current.lfo.frequency.value = settings.lfoFrequency;
        
        toneObjects.current.lfo.stop().disconnect();
        if (settings.lfoTarget !== 'none' && settings.lfoAmount > 0) {
            let min, max, targetNode;
            if (settings.lfoTarget === 'pitch') { min = -settings.lfoAmount; max = settings.lfoAmount; targetNode = toneObjects.current.synth.detune; }
            else if (settings.lfoTarget === 'filter') { min = 0; max = settings.lfoAmount; targetNode = toneObjects.current.filter.frequency; }
            else if (settings.lfoTarget === 'modIndex') { min = 0; max = settings.lfoAmount / 20; targetNode = toneObjects.current.synth.modulationIndex; }
            if(targetNode) {
                toneObjects.current.lfo.min = min;
                toneObjects.current.lfo.max = max;
                toneObjects.current.lfo.connect(targetNode).start();
            }
        }
        
        Tone.Transport.bpm.value = settings.tempo;
        Tone.Transport.swing = settings.swing;
        Tone.Transport.loopEnd = Tone.Time('16n') * settings.sequencerLength;
        if(toneObjects.current.sequencerLoop.length !== settings.sequencerLength) {
            toneObjects.current.sequencerLoop.dispose();
            toneObjects.current.sequencerLoop = createSequencerLoop();
        }

        toneObjects.current.delay.wet.value = settings.delayOn ? settings.delayWet : 0;
        toneObjects.current.delay.delayTime.value = settings.delayTime;
        toneObjects.current.delay.feedback.value = settings.delayFeedback;
        
        if ( (toneObjects.current.delay.constructor.name === 'PingPongDelay' && !settings.delayPingPong) || (toneObjects.current.delay.constructor.name === 'FeedbackDelay' && settings.delayPingPong)) {
            const oldSettings = toneObjects.current.delay.get();
            toneObjects.current.filter.disconnect(toneObjects.current.delay);
            toneObjects.current.delay.dispose();
            toneObjects.current.delay = settings.delayPingPong ? new Tone.PingPongDelay().connect(toneObjects.current.reverb) : new Tone.FeedbackDelay().connect(toneObjects.current.reverb);
            toneObjects.current.delay.set(oldSettings);
            toneObjects.current.filter.connect(toneObjects.current.delay);
        }

        toneObjects.current.reverb.wet.value = settings.reverbOn ? settings.reverbWet : 0;
        toneObjects.current.reverb.decay = settings.reverbDecay;

    }, [settings, isReady, createSequencerLoop]);

    const handleSequencerGridChange = (newSequence: SequenceStep[]) => {
        handleSettingChange('sequence', newSequence);
    };

    const handlePlay = () => Tone.Transport.start('+0.1');
    const handleStop = () => { Tone.Transport.stop(); setCurrentStep(-1); };
    const handleClear = () => handleSettingChange('sequence', settings.sequence.map(s => ({ ...s, active: false })));
    const handleRandomize = () => {
        const newSequence = Array.from({ length: settings.sequencerLength }, () => ({
            active: Math.random() > 0.6,
            note: ALL_NOTES[Math.floor(Math.random() * ALL_NOTES.length)],
        }));
        handleSettingChange('sequence', newSequence);
    };
    
    const saveProject = () => {
        try {
            const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `kretz-synth-project-${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(a.href);
            showMessage("Project saved!");
        } catch (e) { console.error(e); showMessage("Error saving project."); }
    };

    const loadProject = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = e => {
            try {
                const loadedSettings = JSON.parse(e.target?.result as string);
                const newSequence = loadedSettings.sequence || settings.sequence;
                const newLength = loadedSettings.sequencerLength || settings.sequencerLength;
                if(newLength > newSequence.length) {
                    for(let i = newSequence.length; i < newLength; i++) {
                        newSequence.push({ active: false, note: DEFAULT_NOTES_FOR_SEQUENCE[i % DEFAULT_NOTES_FOR_SEQUENCE.length] });
                    }
                } else {
                     newSequence.length = newLength;
                }
                setSettings({...INITIAL_SETTINGS, ...loadedSettings, sequence: newSequence});
                showMessage("Project loaded!");
            } catch (err) { console.error(err); showMessage("Failed to load project file."); }
        };
        reader.readAsText(file);
        event.target.value = ''; // Reset input
    };

    const renderSequence = async () => {
        if (!isReady) { showMessage("Initialize the synth first!"); return; }
        showLoading("Rendering sequence...");
        try {
            const renderDuration = Tone.Time('16n') * settings.sequencerLength;
            const buffer = await Tone.Offline(async (offlineContext: any) => {
                const master = new Tone.Volume(settings.masterVolume).toDestination();
                const reverb = new Tone.Reverb({ decay: settings.reverbDecay, wet: settings.reverbOn ? settings.reverbWet : 0 });
                await reverb.generate();
                reverb.connect(master);
                
                const delay = settings.delayPingPong 
                    ? new Tone.PingPongDelay({ delayTime: settings.delayTime, feedback: settings.delayFeedback, wet: settings.delayOn ? settings.delayWet : 0 }).connect(reverb)
                    : new Tone.FeedbackDelay({ delayTime: settings.delayTime, feedback: settings.delayFeedback, wet: settings.delayOn ? settings.delayWet : 0 }).connect(reverb);

                const filter = new Tone.Filter(settings.filterCutoff, "lowpass", -12).connect(delay);
                filter.Q.value = settings.filterResonance;
                const filterEnv = new Tone.FrequencyEnvelope({ attack: settings.filterEnvAttack, decay: settings.filterEnvDecay, sustain: settings.filterEnvSustain, release: settings.filterEnvRelease, baseFrequency: settings.filterCutoff, octaves: Math.log2(Math.max(1.001, (settings.filterCutoff + settings.filterEnvAmount) / settings.filterCutoff))}).connect(filter.frequency);

                const synth = new Tone.FMSynth({ portamento: settings.portamento, harmonicity: 1, modulationIndex: settings.modulationIndex, oscillator: { type: settings.carrierWaveform, width: settings.carrierPwm }, envelope: { attack: settings.carrierAttack, decay: settings.carrierDecay, sustain: settings.carrierSustain, release: settings.carrierRelease }, modulation: { type: settings.modulatorWaveform }, modulationEnvelope: { attack: settings.modulatorAttack, decay: settings.modulatorDecay, sustain: settings.modulatorSustain, release: settings.modulatorRelease } }).connect(filter);
                
                let noteIsOn = false;
                new Tone.Sequence((time: any, step: number) => {
                     const stepData = settings.sequence[step];
                     if (stepData?.active) {
                        if (!noteIsOn) { synth.triggerAttack(stepData.note, time); filterEnv.triggerAttack(time); noteIsOn = true; }
                        else { synth.setNote(stepData.note, time); }
                     } else {
                        if (noteIsOn) { synth.triggerRelease(time); filterEnv.triggerRelease(time); noteIsOn = false; }
                     }
                }, Array.from({ length: settings.sequencerLength }, (_, i) => i), "16n").start(0);

                offlineContext.transport.bpm.value = settings.tempo;
                offlineContext.transport.swing = settings.swing;
                offlineContext.transport.start();
            }, renderDuration);

            const wavBlob = bufferToWav(buffer);
            const a = document.createElement('a');
            a.href = URL.createObjectURL(wavBlob);
            a.download = `kretz-synth-render-${Date.now()}.wav`;
            a.click();
            URL.revokeObjectURL(a.href);
            showMessage("Render complete!");
        } catch (e) {
            showMessage("Render failed. See console.");
            console.error("Render error:", e);
        } finally {
            hideLoading();
        }
    };

    if (!isReady) {
        return (
            <div className="fixed inset-0 bg-gray-900 flex flex-col justify-center items-center text-center p-4">
                <h1 className="text-4xl font-extrabold text-red-400 mb-2" style={{textShadow: '0 0 10px #ef4444'}}>Kretz FM Synthesis</h1>
                <p className="text-gray-300 mb-8 max-w-md">An advanced FM synthesizer and sequencer. Click below to start the audio engine and begin creating.</p>
                <Button onClick={initAudio} className="px-8 py-4 text-xl">Start Synthesizer</Button>
            </div>
        );
    }
    
    return (
        <>
            <main className="min-h-screen bg-gray-900 text-gray-300 p-2 sm:p-4">
                <div className="container mx-auto max-w-7xl">
                    <header className="flex justify-between items-center mb-4">
                       <h1 className="text-2xl font-extrabold text-red-400" style={{textShadow: '0 0 10px #ef4444'}}>Kretz FM Synthesis</h1>
                       <div className="text-xs font-mono bg-gray-800 px-2 py-1 rounded">Audio: {Tone.context.state}</div>
                    </header>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* LEFT PANEL */}
                        <div className="flex flex-col gap-4">
                             <Section title="Global & Master">
                                <div className="grid grid-cols-2 gap-x-4">
                                    <ControlGroup label="Master Volume">
                                        <Slider id="masterVolume" min={-60} max={6} step={1} unit="dB" value={settings.masterVolume} onChange={e => handleSettingChange('masterVolume', parseFloat(e.target.value))} />
                                    </ControlGroup>
                                    <ControlGroup label="Portamento">
                                        <Slider id="portamento" min={0} max={1} step={0.01} unit="s" value={settings.portamento} onChange={e => handleSettingChange('portamento', parseFloat(e.target.value))} />
                                    </ControlGroup>
                                    <div className="col-span-2">
                                        <label className="text-sm font-medium text-gray-400 mb-1 block">Output Level</label>
                                        <div className="w-full h-4 bg-gray-700 rounded-full overflow-hidden">
                                            <div className="h-full bg-gradient-to-r from-green-500 to-red-500" style={{ width: `${outputLevel}%` }}></div>
                                        </div>
                                    </div>
                                </div>
                            </Section>

                            <Section title="Oscillators">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <h3 className="font-bold text-lg text-white mb-2">Carrier</h3>
                                        <div className="grid grid-cols-2 gap-x-4">
                                            <ControlGroup label="Waveform" className="col-span-2">
                                                <Select id="carrierWaveform" value={settings.carrierWaveform} onChange={e => handleSettingChange('carrierWaveform', e.target.value as Waveform)} options={CARRIER_WAVEFORM_OPTIONS} />
                                            </ControlGroup>
                                            <ControlGroup label="PWM" className="col-span-2">
                                                <Slider id="carrierPwm" min={0.01} max={0.99} step={0.01} value={settings.carrierPwm} onChange={e => handleSettingChange('carrierPwm', parseFloat(e.target.value))} disabled={settings.carrierWaveform !== 'pulse'}/>
                                            </ControlGroup>
                                        </div>
                                        <EnvelopeControls prefix="carrier" settings={settings} handleChange={handleSettingChange} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-lg text-white mb-2">Modulator</h3>
                                        <div className="grid grid-cols-2 gap-x-4">
                                            <ControlGroup label="Waveform" className="col-span-2">
                                                <Select id="modulatorWaveform" value={settings.modulatorWaveform} onChange={e => handleSettingChange('modulatorWaveform', e.target.value as Waveform)} options={WAVEFORM_OPTIONS} />
                                            </ControlGroup>
                                            <ControlGroup label="Mod Index" className="col-span-2">
                                                <Slider id="modulationIndex" min={0} max={100} step={1} value={settings.modulationIndex} onChange={e => handleSettingChange('modulationIndex', parseFloat(e.target.value))} />
                                            </ControlGroup>
                                        </div>
                                        <EnvelopeControls prefix="modulator" settings={settings} handleChange={handleSettingChange} />
                                    </div>
                                </div>
                            </Section>
                             <Section title="Filter & LFO">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                     <div>
                                        <h3 className="font-bold text-lg text-white mb-2">Filter</h3>
                                        <div className="grid grid-cols-2 gap-x-4">
                                            <ControlGroup label="Cutoff"><Slider id="filterCutoff" min={20} max={20000} step={10} unit="Hz" value={settings.filterCutoff} onChange={e => handleSettingChange('filterCutoff', parseFloat(e.target.value))} /></ControlGroup>
                                            <ControlGroup label="Resonance"><Slider id="filterResonance" min={0} max={20} step={0.1} value={settings.filterResonance} onChange={e => handleSettingChange('filterResonance', parseFloat(e.target.value))} /></ControlGroup>
                                        </div>
                                        <h4 className="font-semibold text-md text-gray-200 mt-3">Filter Envelope</h4>
                                        <EnvelopeControls prefix="filterEnv" settings={settings} handleChange={handleSettingChange} />
                                        <ControlGroup label="Env Amount" className="mt-3"><Slider id="filterEnvAmount" min={0} max={7000} step={10} unit="Hz" value={settings.filterEnvAmount} onChange={e => handleSettingChange('filterEnvAmount', parseFloat(e.target.value))} /></ControlGroup>
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-lg text-white mb-2">LFO</h3>
                                        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                                            <ControlGroup label="Waveform"><Select id="lfoWaveform" value={settings.lfoWaveform} onChange={e => handleSettingChange('lfoWaveform', e.target.value as Waveform)} options={WAVEFORM_OPTIONS} /></ControlGroup>
                                            <ControlGroup label="Target"><Select id="lfoTarget" value={settings.lfoTarget} onChange={e => handleSettingChange('lfoTarget', e.target.value as LfoTarget)} options={LFO_TARGET_OPTIONS} /></ControlGroup>
                                            <ControlGroup label="Frequency" className="col-span-2"><Slider id="lfoFrequency" min={0.1} max={20} step={0.1} unit="Hz" value={settings.lfoFrequency} onChange={e => handleSettingChange('lfoFrequency', parseFloat(e.target.value))} /></ControlGroup>
                                            <ControlGroup label="Amount" className="col-span-2"><Slider id="lfoAmount" min={0} max={1000} step={1} value={settings.lfoAmount} onChange={e => handleSettingChange('lfoAmount', parseFloat(e.target.value))} /></ControlGroup>
                                        </div>
                                    </div>
                                </div>
                            </Section>
                        </div>

                        {/* RIGHT PANEL */}
                        <div className="flex flex-col gap-4">
                            <Section title="Sequencer">
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                                    <ControlGroup label="Tempo"><Slider id="tempo" min={30} max={240} step={1} unit="BPM" value={settings.tempo} onChange={e => handleSettingChange('tempo', parseFloat(e.target.value))} /></ControlGroup>
                                    <ControlGroup label="Swing"><Slider id="swing" min={0} max={1} step={0.01} value={settings.swing} onChange={e => handleSettingChange('swing', parseFloat(e.target.value))} /></ControlGroup>
                                    <ControlGroup label="Length"><Slider id="sequencerLength" min={2} max={32} step={1} unit="steps" value={settings.sequencerLength} onChange={e => handleSettingChange('sequencerLength', parseInt(e.target.value, 10))} /></ControlGroup>
                                </div>
                                <SequencerGrid sequence={settings.sequence} numSteps={settings.sequencerLength} currentStep={currentStep} onSequenceChange={handleSequencerGridChange} />
                                <div className="flex gap-2 flex-wrap mt-4">
                                    <Button onClick={handlePlay}>Play</Button>
                                    <Button variant="secondary" onClick={handleStop}>Stop</Button>
                                    <Button variant="secondary" onClick={handleClear}>Clear</Button>
                                    <Button onClick={handleRandomize}>Randomize</Button>
                                </div>
                            </Section>
                            <Section title="Effects">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <h3 className="font-bold text-lg text-white mb-2">Delay</h3>
                                        <div className="space-y-3">
                                            <ControlGroup label="Status"><ToggleSwitch id="delayOn" isOn={settings.delayOn} onToggle={v => handleSettingChange('delayOn', v)} /></ControlGroup>
                                            <ControlGroup label="Time"><Select id="delayTime" value={settings.delayTime} onChange={e => handleSettingChange('delayTime', e.target.value as DelayTime)} options={DELAY_TIME_OPTIONS} disabled={!settings.delayOn} /></ControlGroup>
                                            <ControlGroup label="Feedback"><Slider id="delayFeedback" min={0} max={0.9} step={0.01} value={settings.delayFeedback} onChange={e => handleSettingChange('delayFeedback', parseFloat(e.target.value))} disabled={!settings.delayOn} /></ControlGroup>
                                            <ControlGroup label="Wet"><Slider id="delayWet" min={0} max={1} step={0.01} value={settings.delayWet} onChange={e => handleSettingChange('delayWet', parseFloat(e.target.value))} disabled={!settings.delayOn} /></ControlGroup>
                                            <ControlGroup label="Ping Pong"><ToggleSwitch id="delayPingPong" isOn={settings.delayPingPong} onToggle={v => handleSettingChange('delayPingPong', v)} /></ControlGroup>
                                        </div>
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-lg text-white mb-2">Reverb</h3>
                                        <div className="space-y-3">
                                            <ControlGroup label="Status"><ToggleSwitch id="reverbOn" isOn={settings.reverbOn} onToggle={v => handleSettingChange('reverbOn', v)} /></ControlGroup>
                                            <ControlGroup label="Decay"><Slider id="reverbDecay" min={0.1} max={10} step={0.1} unit="s" value={settings.reverbDecay} onChange={e => handleSettingChange('reverbDecay', parseFloat(e.target.value))} disabled={!settings.reverbOn} /></ControlGroup>
                                            <ControlGroup label="Wet"><Slider id="reverbWet" min={0} max={1} step={0.01} value={settings.reverbWet} onChange={e => handleSettingChange('reverbWet', parseFloat(e.target.value))} disabled={!settings.reverbOn} /></ControlGroup>
                                        </div>
                                    </div>
                                </div>
                            </Section>
                             <Section title="Project & Audio">
                                <div className="flex gap-2 flex-wrap">
                                    <Button variant="secondary" onClick={saveProject}>Save Project</Button>
                                    <Button variant="secondary" onClick={() => loadInputRef.current?.click()}>Load Project</Button>
                                    <input type="file" ref={loadInputRef} className="hidden" accept=".json" onChange={loadProject} />
                                    <Button onClick={renderSequence}>Render Sequence</Button>
                                </div>
                            </Section>
                        </div>
                    </div>
                </div>
            </main>

            {/* Overlays */}
            {isLoading && (
                <div className="fixed inset-0 bg-black/70 flex flex-col justify-center items-center z-50">
                    <div className="w-12 h-12 border-4 border-gray-600 border-t-red-500 rounded-full animate-spin"></div>
                    <p className="mt-4 text-white">{loadingMessage}</p>
                </div>
            )}
            {message && (
                <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-gray-700 text-white px-4 py-2 rounded-md shadow-lg z-50">
                    {message}
                </div>
            )}
        </>
    );
}

const SequencerStepComponent: React.FC<{ stepData: SequenceStep, stepIndex: number, isPlaying: boolean, onToggle: () => void, onNoteChange: (newNote: string) => void }> = React.memo(({ stepData, stepIndex, isPlaying, onToggle, onNoteChange }) => {
    const stepRef = useRef<HTMLDivElement>(null);
    const dragState = useRef({ isDragging: false, startY: 0, startNoteIndex: 0 });
    const DRAG_SENSITIVITY = 7;

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        dragState.current = {
            isDragging: true,
            startY: e.clientY,
            startNoteIndex: ALL_NOTES.indexOf(stepData.note)
        };
        e.preventDefault();
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    };

    const handleMouseMove = (e: MouseEvent) => {
        if (!dragState.current.isDragging) return;
        const noteChange = Math.round((dragState.current.startY - e.clientY) / DRAG_SENSITIVITY);
        let newNoteIndex = Math.max(0, Math.min(ALL_NOTES.length - 1, dragState.current.startNoteIndex + noteChange));
        const newNote = ALL_NOTES[newNoteIndex];
        if (stepData.note !== newNote) {
            onNoteChange(newNote);
        }
    };

    const handleMouseUp = () => {
        dragState.current.isDragging = false;
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
    };
    
    const baseClass = "w-full aspect-[2/3] rounded flex flex-col items-center justify-center cursor-pointer select-none transition-all duration-100 ease-in-out border-2 border-transparent";
    const activeClass = stepData.active ? "bg-red-400 text-red-900 shadow-lg" : "bg-gray-700 hover:bg-gray-600 text-gray-400";
    const playingClass = isPlaying ? "border-red-500 scale-105" : "";

    return (
        <div ref={stepRef} className={`${baseClass} ${activeClass} ${playingClass}`} onMouseDown={handleMouseDown}>
            <div onClick={onToggle} className="w-full h-2/3"></div>
            <span className="text-xs font-mono -mt-1">{stepData.note}</span>
        </div>
    );
});

const SequencerGrid: React.FC<{ sequence: SequenceStep[], numSteps: number, currentStep: number, onSequenceChange: (newSequence: SequenceStep[]) => void }> = ({ sequence, numSteps, currentStep, onSequenceChange }) => {
    
    const handleToggle = useCallback((index: number) => {
        const newSequence = [...sequence];
        newSequence[index] = { ...newSequence[index], active: !newSequence[index].active };
        onSequenceChange(newSequence);
    }, [sequence, onSequenceChange]);

    const handleNoteChange = useCallback((index: number, newNote: string) => {
        const newSequence = [...sequence];
        newSequence[index] = { ...newSequence[index], note: newNote };
        onSequenceChange(newSequence);
    }, [sequence, onSequenceChange]);

    return (
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${numSteps}, minmax(0, 1fr))` }}>
            {Array.from({ length: numSteps }).map((_, i) => (
                <SequencerStepComponent
                    key={i}
                    stepData={sequence[i]}
                    stepIndex={i}
                    isPlaying={i === currentStep}
                    onToggle={() => handleToggle(i)}
                    onNoteChange={(newNote) => handleNoteChange(i, newNote)}
                />
            ))}
        </div>
    );
};
