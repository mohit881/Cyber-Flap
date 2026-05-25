/* ==========================================================================
   SYNTHWAVE CYBER-FLAP AUDIO ENGINE (Web Audio API Synthesizer)
   ========================================================================== */

class AudioSynth {
    constructor() {
        this.ctx = null;
        this.sfxVolume = 0.8;
        this.musicVolume = 0.4;
        this.muted = false;
        
        // Background Music Scheduler
        this.musicIntervalId = null;
        this.musicStep = 0;
        this.bassSequence = [36, 36, 36, 36, 39, 39, 41, 41]; // MIDI Notes (C1, C1, C1, C1, Eb1, Eb1, F1, F1)
        this.chordSequence = [
            [48, 55, 60, 63], // Cm7
            [48, 55, 60, 63], // Cm7
            [48, 55, 60, 63], // Cm7
            [48, 55, 60, 63], // Cm7
            [51, 58, 63, 67], // Ebmaj7
            [51, 58, 63, 67], // Ebmaj7
            [53, 60, 65, 68], // F7
            [53, 60, 65, 68]  // F7
        ];
        this.musicGainNode = null;
        
        // Cache pre-generated noise buffer for explosions
        this.noiseBuffer = null;
    }

    /**
     * Lazy-initializes the Audio Context on first user gesture (browser security requirement)
     */
    init() {
        if (this.ctx) return;
        
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();
            
            // Build the Noise Buffer
            const bufferSize = this.ctx.sampleRate * 2.0; // 2 seconds of noise
            this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = this.noiseBuffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            
            // Setup master music gain
            this.musicGainNode = this.ctx.createGain();
            this.musicGainNode.gain.setValueAtTime(this.muted ? 0 : this.musicVolume, this.ctx.currentTime);
            this.musicGainNode.connect(this.ctx.destination);
            
            console.log("AudioSynth initialized successfully!");
        } catch (e) {
            console.warn("Web Audio API not supported in this browser:", e);
        }
    }

    /**
     * Converts a MIDI note number to Frequency (Hz)
     */
    noteToFreq(note) {
        return 440 * Math.pow(2, (note - 69) / 12);
    }

    /**
     * SFX: Jump / Flap sound (Quick upward triangle pitch sweep)
     */
    playJump() {
        this.init();
        if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'triangle';
        const now = this.ctx.currentTime;
        
        // Upward frequency sweep (cyber jump feel)
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(500, now + 0.14);
        
        // Gain Envelope
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(this.sfxVolume * 0.45, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.18);
    }

    /**
     * SFX: Score Point chime (High-pitch glowing double chime)
     */
    playPoint() {
        this.init();
        if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;

        const now = this.ctx.currentTime;
        
        const playChime = (delay, freq, duration) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + delay);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + delay + duration * 0.4);
            
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(3000, now + delay);
            
            gain.gain.setValueAtTime(0.01, now + delay);
            gain.gain.linearRampToValueAtTime(this.sfxVolume * 0.35, now + delay + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(now + delay);
            osc.stop(now + delay + duration + 0.05);
        };

        // Arpeggiated double-chime
        playChime(0, 523.25, 0.25); // C5
        playChime(0.08, 783.99, 0.4); // G5
    }

    /**
     * SFX: Crash / Explosion (Filtered noise sweep with exponential decay)
     */
    playCrash() {
        this.init();
        if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state === 'suspended') return;

        const now = this.ctx.currentTime;
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, now);
        filter.frequency.exponentialRampToValueAtTime(40, now + 0.85);
        filter.Q.setValueAtTime(4, now);
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(this.sfxVolume * 0.75, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
        
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        
        noise.start(now);
        noise.stop(now + 0.95);
        
        // Add a secondary deep sub rumble oscillator
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(100, now);
        sub.frequency.linearRampToValueAtTime(20, now + 0.6);
        
        subGain.gain.setValueAtTime(this.sfxVolume * 0.6, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        
        sub.connect(subGain);
        subGain.connect(this.ctx.destination);
        
        sub.start(now);
        sub.stop(now + 0.65);
    }

    /**
     * SFX: Shield Activation (Rising sweep, resonant synthesizer)
     */
    playShieldActive() {
        this.init();
        if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.4);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(224, now);
        osc2.frequency.exponentialRampToValueAtTime(885, now + 0.4);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(300, now);
        filter.frequency.exponentialRampToValueAtTime(4000, now + 0.4);
        filter.Q.setValueAtTime(6, now);

        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(this.sfxVolume * 0.4, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc2.start(now);
        osc.stop(now + 0.5);
        osc2.stop(now + 0.5);
    }

    /**
     * SFX: Shield Breaks / Cracks (High transient clash)
     */
    playShieldBreak() {
        this.init();
        if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;

        const now = this.ctx.currentTime;
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(2500, now);
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(this.sfxVolume * 0.65, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start(now);
        noise.stop(now + 0.4);

        // Add crystal ring ping
        const ring = this.ctx.createOscillator();
        const ringGain = this.ctx.createGain();
        ring.type = 'sine';
        ring.frequency.setValueAtTime(1800, now);
        ringGain.gain.setValueAtTime(this.sfxVolume * 0.35, now);
        ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        ring.connect(ringGain);
        ringGain.connect(this.ctx.destination);

        ring.start(now);
        ring.stop(now + 0.32);
    }

    /**
     * SFX: Hyper-Boost Speed Sprint (Fast futuristic ascending arpeggio)
     */
    playBoost() {
        this.init();
        if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;

        const now = this.ctx.currentTime;
        const notes = [329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // E4, G4, C5, E5, G5, C6 (C Major Arpeggio)
        const noteDuration = 0.05;

        notes.forEach((freq, index) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now + index * noteDuration);
            
            gain.gain.setValueAtTime(0.01, now + index * noteDuration);
            gain.gain.linearRampToValueAtTime(this.sfxVolume * 0.3, now + index * noteDuration + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + index * noteDuration + noteDuration * 1.5);
            
            // Connect resonant filter to give a neon "zap" quality
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(freq * 1.2, now + index * noteDuration);
            filter.Q.setValueAtTime(8, now);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(now + index * noteDuration);
            osc.stop(now + index * noteDuration + noteDuration * 2);
        });
    }

    /**
     * SFX: Shop purchase chime
     */
    playPurchase() {
        this.init();
        if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;

        const now = this.ctx.currentTime;
        
        // Double-bell chime (F#5 -> B5)
        const notes = [739.99, 987.77];
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.07);
            
            gain.gain.setValueAtTime(0.01, now + idx * 0.07);
            gain.gain.linearRampToValueAtTime(this.sfxVolume * 0.4, now + idx * 0.07 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.4);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(now + idx * 0.07);
            osc.stop(now + idx * 0.07 + 0.45);
        });
    }

    /**
     * MUSIC: Starts the dynamic retrowave chord loop
     */
    startMusic() {
        this.init();
        if (this.musicIntervalId) return; // Already running
        
        console.log("Starting synthwave background music loop...");
        this.musicStep = 0;
        
        // Music tick every 0.6 seconds (100 BPM - 8th notes are 0.3s, Quarter notes 0.6s)
        const tempo = 600; // milliseconds
        
        this.musicIntervalId = setInterval(() => {
            if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;
            
            const now = this.ctx.currentTime;
            const sequenceIndex = this.musicStep % this.bassSequence.length;
            const chord = this.chordSequence[sequenceIndex];
            const bassMidi = this.bassSequence[sequenceIndex];
            
            // 1. Play deep bass pluck on every step (synth bassline)
            const bassOsc = this.ctx.createOscillator();
            const bassGain = this.ctx.createGain();
            const bassFilter = this.ctx.createBiquadFilter();
            
            bassOsc.type = 'sawtooth';
            bassOsc.frequency.setValueAtTime(this.noteToFreq(bassMidi), now);
            
            // Low-pass sweeping filter to make it fat and vintage
            bassFilter.type = 'lowpass';
            bassFilter.frequency.setValueAtTime(180, now);
            bassFilter.frequency.exponentialRampToValueAtTime(80, now + 0.4);
            
            // Bass envelope
            bassGain.gain.setValueAtTime(this.musicVolume * 0.35, now);
            bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
            
            bassOsc.connect(bassFilter);
            bassFilter.connect(bassGain);
            bassGain.connect(this.musicGainNode);
            
            bassOsc.start(now);
            bassOsc.stop(now + 0.6);
            
            // 2. Play warm synth chords on every 4th step (bars)
            if (this.musicStep % 2 === 0) {
                chord.forEach((midiNote) => {
                    const chordOsc = this.ctx.createOscillator();
                    const chordGain = this.ctx.createGain();
                    const chordFilter = this.ctx.createBiquadFilter();
                    
                    chordOsc.type = 'triangle'; // Smoother chord pads
                    chordOsc.frequency.setValueAtTime(this.noteToFreq(midiNote), now);
                    
                    chordFilter.type = 'lowpass';
                    chordFilter.frequency.setValueAtTime(600, now);
                    chordFilter.frequency.linearRampToValueAtTime(350, now + 1.1);
                    
                    // Chord pad envelope (soft attack, slow decay)
                    chordGain.gain.setValueAtTime(0.01, now);
                    chordGain.gain.linearRampToValueAtTime(this.musicVolume * 0.12, now + 0.15);
                    chordGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
                    
                    chordOsc.connect(chordFilter);
                    chordFilter.connect(chordGain);
                    chordGain.connect(this.musicGainNode);
                    
                    chordOsc.start(now);
                    chordOsc.stop(now + 1.2);
                });
            }

            // 3. Play high retro lead "beep" plucks on off-beats for dynamic complexity
            if (this.musicStep % 4 === 2) {
                const leadNotes = [67, 70, 72, 75]; // G4, Bb4, C5, Eb5
                const randLead = leadNotes[Math.floor(Math.random() * leadNotes.length)];
                
                const leadOsc = this.ctx.createOscillator();
                const leadGain = this.ctx.createGain();
                const delay = 0.3; // Half-step offset
                
                leadOsc.type = 'sine';
                leadOsc.frequency.setValueAtTime(this.noteToFreq(randLead), now + delay);
                
                leadGain.gain.setValueAtTime(0.01, now + delay);
                leadGain.gain.linearRampToValueAtTime(this.musicVolume * 0.08, now + delay + 0.02);
                leadGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.25);
                
                leadOsc.connect(leadGain);
                leadGain.connect(this.musicGainNode);
                
                leadOsc.start(now + delay);
                leadOsc.stop(now + delay + 0.3);
            }
            
            this.musicStep++;
        }, tempo);
    }

    /**
     * MUSIC: Stops the synthwave chord loop
     */
    stopMusic() {
        if (this.musicIntervalId) {
            clearInterval(this.musicIntervalId);
            this.musicIntervalId = null;
            console.log("Stopped music loop.");
        }
    }

    /**
     * Control Volume & Mute States
     */
    setSFXVolume(val) {
        this.sfxVolume = val / 100;
        console.log(`SFX Volume set to ${this.sfxVolume}`);
    }

    setMusicVolume(val) {
        this.musicVolume = val / 100;
        if (this.musicGainNode && !this.muted) {
            this.musicGainNode.gain.setValueAtTime(this.musicVolume, this.ctx ? this.ctx.currentTime : 0);
        }
        console.log(`Music Volume set to ${this.musicVolume}`);
    }

    toggleMute() {
        this.muted = !this.muted;
        const targetVol = this.muted ? 0 : this.musicVolume;
        if (this.musicGainNode) {
            this.musicGainNode.gain.setValueAtTime(targetVol, this.ctx ? this.ctx.currentTime : 0);
        }
        
        // Also trigger dynamic context resume if suspended and unmuting
        if (!this.muted && this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        return this.muted;
    }
}

// Export single shared instance for index and game scripts
const synth = new AudioSynth();
