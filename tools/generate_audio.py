#!/usr/bin/env python3
"""Original soundtrack generator for 《晴雨之间》.

Every note, bird, raindrop and ocean wave in this repository is synthesised here from
scratch (no samples, no third-party music). Run:  python tools/generate_audio.py

Requires: numpy and lameenc (pip install numpy lameenc).
"""
from __future__ import annotations

import json
import math
import sys
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.local' / 'pydeps'))
try:
    import lameenc
except Exception as exc:  # pragma: no cover
    raise SystemExit('Please install lameenc: pip install lameenc\n' + str(exc))

SR = 32000
OUT = ROOT / 'assets' / 'audio'
for d in (OUT / 'bgm', OUT / 'ambience', OUT / 'sfx'):
    d.mkdir(parents=True, exist_ok=True)


# ----------------------------------------------------------------------------------
# Utilities
# ----------------------------------------------------------------------------------

def m2f(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def normalize(x: np.ndarray, peak: float = 1.0) -> np.ndarray:
    p = float(np.max(np.abs(x))) + 1e-12
    return x * (peak / p)


def fade_edges(x: np.ndarray, a: float = 0.02, r: float = 0.04) -> np.ndarray:
    n = len(x)
    na, nr = min(n // 2, int(a * SR)), min(n // 2, int(r * SR))
    def shape(v):
        return v[:, None] if getattr(x, 'ndim', 1) > 1 else v
    if na > 0:
        x[:na] *= shape(np.linspace(0, 1, na) ** 1.5)
    if nr > 0:
        x[-nr:] *= shape(np.linspace(1, 0, nr) ** 1.5)
    return x


def write_mp3(path: Path, stereo: np.ndarray, bitrate: int = 128, quality: int = 2) -> None:
    stereo = np.asarray(stereo, dtype=np.float64)
    if stereo.ndim == 1:
        stereo = np.stack([stereo, stereo], axis=1)
    pcm = np.clip(stereo, -1.0, 1.0)
    pcm = (pcm * 32767).astype(np.int16)
    interleaved = np.ascontiguousarray(pcm).reshape(-1).tobytes()
    enc = lameenc.Encoder()
    enc.set_bit_rate(int(bitrate)); enc.set_in_sample_rate(SR); enc.set_channels(2); enc.set_quality(int(quality))
    data = enc.encode(interleaved) + enc.flush()
    path.write_bytes(data)


def band_noise(n: int, lo: float, hi: float, slope: float = 0.0, seed: int = 1) -> np.ndarray:
    """Stereo band-limited noise via FFT shaping. Returns (n, 2)."""
    rng = np.random.default_rng(seed)
    f = np.fft.rfftfreq(n, 1 / SR)
    f[0] = f[1] if len(f) > 1 else 1.0
    mask = 1 / (1 + (lo / f) ** 4) * 1 / (1 + (f / hi) ** 4)
    if slope:
        mask *= (np.maximum(f, 20.0) / 1000.0) ** (-slope)
    out = []
    for _ in range(2):
        x = rng.standard_normal(n)
        y = np.fft.irfft(np.fft.rfft(x) * mask, n)
        out.append(y)
    st = np.stack(out, axis=1)
    return st / (np.max(np.abs(st)) + 1e-12)


# ----------------------------------------------------------------------------------
# Instruments — each returns a mono signal scaled to peak ~= 1 (velocity applied after)
# ----------------------------------------------------------------------------------

def synth_piano(freq: float, dur: float, vel: float = 1.0, bright: float = 0.55):
    ring = min(2.6, 1.2 + 0.4 * dur)
    n = int((min(dur, 5.0) + ring) * SR); t = np.arange(n) / SR
    ratios = [1.0, 2.001, 3.003, 4.008, 5.016, 6.03, 7.05]
    amps = [1.0, 0.42 * (0.7 + bright * 0.6), 0.23 * bright, 0.12 * bright, 0.07 * bright, 0.04 * bright, 0.025 * bright]
    decays = [0.9, 1.25, 1.7, 2.2, 2.8, 3.4, 4.0]
    y = np.zeros(n)
    for k, (ra, am, de) in enumerate(zip(ratios, amps, decays)):
        if freq * ra > SR * 0.46:
            continue
        y += am * np.exp(-t * de * (0.8 + 0.12 * (1 - vel))) * np.sin(2 * np.pi * freq * ra * t + 0.07 * k)
    att = 1 - np.exp(-t / 0.006)
    gate = min(dur, 5.0)
    rel = np.where(t > gate, np.exp(-(t - gate) / 0.22), 1.0)
    y *= att * rel
    # a tiny felt-hammer thump
    rng = np.random.default_rng(int(freq * 13 + 9))
    th = rng.standard_normal(n) * np.exp(-t / 0.018) * 0.035
    y = y + th
    y = normalize(y)
    return fade_edges(y, 0.003, 0.12) * vel


def synth_ep(freq: float, dur: float, vel: float = 1.0, index: float = 1.4, ratio: float = 2.0):
    ring = 1.6
    n = int((min(dur, 5.0) + ring) * SR); t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.008)) * np.exp(-t / (1.8 + 0.25 * min(dur, 3)))
    gate = min(dur, 5.0)
    env *= np.where(t > gate, np.exp(-(t - gate) / 0.35), 1.0)
    idx = index * (0.22 + 0.78 * np.exp(-t * 3.2)) + 0.12 * np.sin(2 * np.pi * 4.3 * t)
    phase = 2 * np.pi * freq * t + idx * np.sin(2 * np.pi * freq * ratio * t + 0.35 * np.sin(2 * np.pi * 2.1 * t))
    y = np.sin(phase) + 0.15 * np.sin(2 * phase + 0.5) + 0.06 * np.sin(3 * phase)
    # soft stereo chorus feel via slight delayed copy
    y2 = np.roll(y, int(0.011 * SR)) * 0.2
    y = y + y2[:len(y)]
    y *= env
    return fade_edges(normalize(y), 0.004, 0.12) * vel


def synth_pad(freq: float, dur: float, vel: float = 1.0, attack: float = 0.85, release: float = 1.7, bright: float = 0.34, vibrato: float = 1.0):
    n = int((dur + release + 0.25) * SR); t = np.arange(n) / SR
    env = np.clip(t / max(attack, 0.02), 0, 1) ** 1.6
    env *= np.where(t > dur, np.maximum(0.0, 1 - (t - dur) / release) ** 1.4, 1.0)
    # gently breathy slow swell
    env *= 0.88 + 0.12 * np.sin(2 * np.pi * 0.11 * t + 0.4)
    y = np.zeros(n)
    for k, (det, ph) in enumerate([(-0.006, 0.1), (0.0, 1.6), (0.007, 2.9)]):
        vib = 1 + 0.002 * vibrato * np.sin(2 * np.pi * (4.2 + 0.25 * k) * t + k) * np.clip((t - 0.3) / 1.2, 0, 1)
        phase = 2 * np.pi * np.cumsum(freq * (1 + det) * vib) / SR + ph
        voice = np.zeros(n)
        for h in range(1, 7):
            if freq * h > SR * 0.42:
                break
            voice += (bright ** (h - 1)) / (h ** 1.55) * np.sin(phase * h + 0.3 * h)
        y += voice / 3.0
    y *= env
    return fade_edges(normalize(y), 0.02, 0.24) * vel


def synth_flute(freq: float, dur: float, vel: float = 1.0, breath: float = 0.05):
    n = int((dur + 0.38) * SR); t = np.arange(n) / SR
    env = np.clip(t / 0.085, 0, 1) ** 1.2 * np.clip((dur + 0.38 - t) / 0.34, 0, 1) ** 1.3
    env *= 0.85 + 0.15 * np.sin(np.pi * np.clip(t / max(dur, 0.1), 0, 1)) ** 0.8
    vib = 0.0045 * np.clip((t - 0.2) / 0.35, 0, 1) * np.sin(2 * np.pi * 5.1 * t + 0.2)
    phase = 2 * np.pi * np.cumsum(freq * (1 + vib)) / SR
    y = np.sin(phase) + 0.15 * np.sin(2 * phase + 0.3) + 0.045 * np.sin(3 * phase + 0.7)
    rng = np.random.default_rng(int(freq * 7 + 2))
    nz = rng.standard_normal(n)
    # breath noise: lightly smoothed
    kernel = np.ones(12) / 12
    br = np.convolve(nz, kernel, mode='same')
    br = br / (np.max(np.abs(br)) + 1e-9)
    y = y * env + br * env * breath
    return fade_edges(normalize(y), 0.01, 0.08) * vel


def synth_kalimba(freq: float, dur: float, vel: float = 1.0):
    n = int(min(dur + 0.6, 2.6) * SR); t = np.arange(n) / SR
    y = np.zeros(n)
    for ratio, amp, dec in [(1, 1.0, 2.2), (2.0, 0.28, 3.8), (5.4, 0.15, 6.2), (8.9, 0.06, 9.0)]:
        if freq * ratio < SR * 0.45:
            y += amp * np.exp(-t * dec) * np.sin(2 * np.pi * freq * ratio * t + 0.1)
    y *= (1 - np.exp(-t / 0.004))
    return fade_edges(normalize(y), 0.002, 0.12) * vel


def synth_musicbox(freq: float, dur: float, vel: float = 1.0):
    n = int(min(dur + 0.8, 2.8) * SR); t = np.arange(n) / SR
    y = np.zeros(n)
    for ratio, amp, dec in [(1.0, 1.0, 1.7), (2.01, 0.33, 2.7), (4.05, 0.16, 3.7), (6.2, 0.07, 5.3), (9.1, 0.03, 7.5)]:
        if freq * ratio < SR * 0.46:
            y += amp * np.exp(-t * dec) * np.sin(2 * np.pi * freq * ratio * t + 0.15)
    y *= (1 - np.exp(-t / 0.003))
    return fade_edges(normalize(y), 0.002, 0.15) * vel


def synth_marimba(freq: float, dur: float, vel: float = 1.0):
    n = int(min(dur + 0.5, 1.75) * SR); t = np.arange(n) / SR
    y = np.zeros(n)
    for ratio, amp, dec in [(1.0, 1.0, 4.6), (3.92, 0.25, 7.2), (9.1, 0.08, 11.5)]:
        if freq * ratio < SR * 0.45:
            y += amp * np.exp(-t * dec) * np.sin(2 * np.pi * freq * ratio * t)
    y *= (1 - np.exp(-t / 0.0035))
    # mellow mallet thump
    rng = np.random.default_rng(int(freq * 11 + 5)); y += rng.standard_normal(n) * np.exp(-t / 0.012) * 0.03
    return fade_edges(normalize(y), 0.002, 0.1) * vel


def synth_pluck(freq: float, dur: float, vel: float = 1.0):
    n = int(min(dur + 1.1, 2.9) * SR); t = np.arange(n) / SR
    y = np.zeros(n)
    for h in range(1, 9):
        if freq * h > SR * 0.44:
            break
        amp = 1.0 / (h ** 1.22)
        dec = 1.7 + h * 0.42
        y += amp * np.exp(-t * dec) * np.sin(2 * np.pi * freq * h * (1 + 0.0004 * h * h) * t + 0.3 * h)
    y *= (1 - np.exp(-t / 0.0035))
    rng = np.random.default_rng(int(freq * 17 + 3))
    y += rng.standard_normal(n) * np.exp(-t / 0.007) * 0.035
    return fade_edges(normalize(y), 0.002, 0.16) * vel


def synth_bell(freq: float, dur: float, vel: float = 1.0):
    n = int(min(dur + 2.2, 3.6) * SR); t = np.arange(n) / SR
    y = np.zeros(n)
    for ratio, amp, dec in [(1.0, 1.0, 1.0), (2.76, 0.42, 1.8), (5.4, 0.2, 2.8), (8.93, 0.08, 4.0)]:
        if freq * ratio < SR * 0.46:
            y += amp * np.exp(-t * dec) * np.sin(2 * np.pi * freq * ratio * t + 0.1)
    y *= (1 - np.exp(-t / 0.003))
    return fade_edges(normalize(y), 0.002, 0.3) * vel


def synth_bass(freq: float, dur: float, vel: float = 1.0):
    n = int((dur + 0.28) * SR); t = np.arange(n) / SR
    env = np.clip(t / 0.022, 0, 1) * (0.78 + 0.22 * np.exp(-t * 2.4))
    env *= np.where(t > dur, np.maximum(0.0, 1 - (t - dur) / 0.26) ** 1.3, 1.0)
    y = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * 2 * freq * t + 0.2) + 0.07 * np.sin(2 * np.pi * 3 * freq * t)
    # tiny attack thump
    y = y * env + 0.025 * np.exp(-t / 0.025) * np.random.default_rng(int(freq)).standard_normal(n)
    return fade_edges(normalize(y), 0.005, 0.08) * vel


# percussion generators
def perc_kick(strength: float = 1.0):
    n = int(0.28 * SR); t = np.arange(n) / SR
    f = 46 + 80 * np.exp(-t * 38)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 17) + 0.05 * np.random.default_rng(3).standard_normal(n) * np.exp(-t * 70)
    return fade_edges(normalize(y), 0.002, 0.03) * strength


def perc_shaker(strength: float = 1.0, seed: int = 1):
    n = int(0.11 * SR); t = np.arange(n) / SR
    x = np.random.default_rng(seed).standard_normal(n)
    x = np.diff(np.concatenate([[0.0], x]))
    env = (1 - np.exp(-t / 0.006)) * np.exp(-t * 46)
    return fade_edges(normalize(x * env), 0.002, 0.015) * strength


def perc_brush(strength: float = 1.0, seed: int = 2):
    n = int(0.22 * SR); t = np.arange(n) / SR
    x = np.random.default_rng(seed).standard_normal(n)
    k = np.ones(16) / 16
    x = np.convolve(x, k, mode='same')
    x = np.diff(np.concatenate([[0.0], x]))
    env = (1 - np.exp(-t / 0.008)) * np.exp(-t * 24)
    return fade_edges(normalize(x * env), 0.002, 0.04) * strength


def perc_rim(strength: float = 1.0):
    n = int(0.14 * SR); t = np.arange(n) / SR
    y = (np.sin(2 * np.pi * 690 * t) + 0.5 * np.sin(2 * np.pi * 1320 * t)) * np.exp(-t * 55)
    y += 0.15 * np.random.default_rng(47).standard_normal(n) * np.exp(-t * 95)
    return fade_edges(normalize(y), 0.002, 0.02) * strength


def perc_clap(strength: float = 1.0):
    n = int(0.2 * SR); t = np.arange(n) / SR
    rng = np.random.default_rng(12); x = rng.standard_normal(n)
    # bandpass-ish: subtract moving average
    k = np.ones(9) / 9; hp = x - np.convolve(x, k, mode='same')
    env = np.zeros(n)
    for off in (0.0, 0.012, 0.026):
        tt = t - off; m = tt >= 0
        env[m] += np.exp(-tt[m] * 65) * 0.6
    y = hp * env
    return fade_edges(normalize(y), 0.002, 0.03) * strength


def perc_wood(strength: float = 1.0, pitch: float = 1.0):
    n = int(0.11 * SR); t = np.arange(n) / SR
    y = np.sin(2 * np.pi * 880 * pitch * t) * np.exp(-t * 60) + 0.4 * np.sin(2 * np.pi * 1420 * pitch * t) * np.exp(-t * 85)
    return fade_edges(normalize(y), 0.002, 0.02) * strength


# ----------------------------------------------------------------------------------
# Song builder
# ----------------------------------------------------------------------------------

class Song:
    def __init__(self, bpm: float, bars: int, seed: int = 1, tail: float = 3.2):
        self.bpm = bpm; self.beat = 60.0 / bpm; self.bars = bars; self.bar = 4 * self.beat; self.dur = bars * self.bar; self.tail = tail
        self.n_total = int((self.dur + tail) * SR)
        self.dry = np.zeros((self.n_total, 2), dtype=np.float64)
        self.pan_byte = 0

    def add(self, sig: np.ndarray, beat: float, gain: float = 1.0, pan: float = 0.0):
        i = int(round(beat * self.beat * SR))
        if i < 0: i = 0
        if i >= self.n_total: return
        m = min(len(sig), self.n_total - i)
        angle = (np.clip(pan, -1, 1) + 1) * math.pi / 4
        gl, gr = math.cos(angle), math.sin(angle)
        self.dry[i:i + m, 0] += sig[:m] * gain * gl * 1.2
        self.dry[i:i + m, 1] += sig[:m] * gain * gr * 1.2

    def add_inst(self, inst, midi: float, beat: float, beats: float, gain: float = 0.2, pan: float = 0.0, **kw):
        self.add(inst(m2f(midi), beats * self.beat, **kw), beat, gain, pan)

    def add_pad(self, chord, beat: float, beats: float, gain: float = 0.05, bright: float = 0.34, octave: int = 0, spread: float = 0.55, attack: float | None = None, release: float | None = None):
        k = len(chord)
        atk = attack if attack is not None else min(0.9, max(0.35, beats * self.beat * 0.2))
        rel = release if release is not None else 1.25
        for i, note in enumerate(chord):
            p = (i / max(1, k - 1) - 0.5) * 2 * spread if k > 1 else 0
            self.add_inst(synth_pad, note + octave, beat, beats, gain=gain, pan=p, bright=bright, attack=atk, release=rel)
        # quiet upper octave shimmer for air
        self.add_inst(synth_pad, chord[-1] + octave + 12, beat, beats, gain=gain * 0.36, pan=-spread * 0.5, bright=bright * 0.75, attack=max(0.4, atk), release=max(1.0, rel))

    def add_bass(self, root_midi: float, beat: float, beats: float, gain: float = 0.14):
        self.add_inst(synth_bass, root_midi, beat, beats, gain=gain, pan=0.0, vel=1.0)

    def finish(self, wet: float = 0.28, decay: float = 1.6, predelay: float = 0.02, seed: int = 1, loudness_soft: float = 1.15):
        dry = self.dry; n = len(dry); ndur = int(round(self.dur * SR))
        rng = np.random.default_rng(seed)
        n_ir = int(2.6 * SR); t = np.arange(n_ir) / SR
        env_ir = np.exp(-t / decay); env_ir[:int(predelay * SR)] = 0
        k = np.hanning(9); k /= k.sum()
        irs = []
        for _ in range(2):
            nz = np.convolve(rng.standard_normal(n_ir), k, mode='same') * env_ir
            nz[-int(0.1 * SR):] *= np.linspace(1, 0, int(0.1 * SR))
            irs.append(nz / (np.sqrt(np.sum(nz ** 2)) + 1e-12))
        nfft = 1 << (n + n_ir - 1).bit_length()
        def conv(x, ir):
            return np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(ir, nfft), nfft)[:n]
        wetL = 0.78 * conv(dry[:, 0], irs[0]) + 0.22 * conv(dry[:, 1], irs[1])
        wetR = 0.78 * conv(dry[:, 1], irs[1]) + 0.22 * conv(dry[:, 0], irs[0])
        mixL = dry[:, 0] + wet * wetL; mixR = dry[:, 1] + wet * wetR
        # fold the ring-out tail back into the beginning for a seamless loop
        tailn = n - ndur
        fade = (np.cos(np.linspace(0, math.pi / 2, tailn)) ** 2) if tailn > 0 else np.array([])
        loopL = mixL[:ndur].copy(); loopR = mixR[:ndur].copy()
        if tailn > 0:
            loopL[:tailn] += mixL[ndur:] * fade; loopR[:tailn] += mixR[ndur:] * fade
        st = np.stack([loopL, loopR], axis=1)
        pk = float(np.max(np.abs(st))) + 1e-9
        st = np.tanh(st / pk * loudness_soft) / math.tanh(loudness_soft)
        pk2 = float(np.max(np.abs(st))) + 1e-9
        st = st / pk2 * 0.9
        return st.astype(np.float32)


# ----------------------------------------------------------------------------------
# Chords & voicings
# ----------------------------------------------------------------------------------
CH = {
    'Cmaj7': [48, 55, 59, 64], 'Cmaj9': [48, 55, 59, 62, 64], 'C6': [48, 52, 55, 57, 62], 'C7sus4': [48, 55, 58, 60], 'C7': [48, 52, 55, 58, 60],
    'Am7': [45, 52, 55, 60, 64], 'A6': [45, 52, 57, 61, 64], 'A7sus4': [45, 52, 57, 62, 64], 'A': [45, 52, 57, 61, 64, 69],
    'Fmaj7': [41, 52, 57, 60, 64], 'Fmaj9': [41, 52, 57, 60, 64, 67], 'F': [41, 53, 57, 60, 65],
    'G6': [43, 50, 55, 59, 62], 'G7sus4': [43, 50, 55, 60, 62], 'Gmaj7': [43, 50, 54, 59, 62], 'Gm7': [43, 50, 53, 58, 62], 'G': [43, 50, 55, 59, 62, 67],
    'Em7': [40, 52, 55, 59, 62], 'Esus4': [40, 52, 57, 59, 64], 'E7sus4': [40, 50, 57, 59, 62],
    'Dm7': [38, 50, 53, 57, 60], 'D6': [38, 45, 54, 59, 62], 'D7sus4': [38, 50, 55, 57, 60], 'Dmaj7': [38, 50, 54, 57, 61, 66], 'D': [38, 50, 54, 57, 62, 66],
    'Bm7': [47, 54, 57, 62, 66], 'Bb': [46, 53, 58, 62, 65], 'F#m7': [42, 54, 57, 61, 64],
}
ROOT = {
    'Cmaj7': 36, 'Cmaj9': 36, 'C6': 36, 'C7sus4': 36, 'C7': 36, 'Am7': 45, 'A6': 45, 'A7sus4': 45, 'A': 45,
    'Fmaj7': 41, 'Fmaj9': 41, 'F': 41, 'G6': 43, 'G7sus4': 43, 'Gmaj7': 43, 'Gm7': 43, 'G': 43,
    'Em7': 40, 'Esus4': 40, 'E7sus4': 40, 'Dm7': 38, 'D6': 38, 'D7sus4': 38, 'Dmaj7': 38, 'D': 38,
    'Bm7': 47, 'Bb': 46, 'F#m7': 42,
}


def arp_tone(chord, i):
    notes = sorted(set(chord))
    while max(notes) < 68: notes = [x + 12 for x in notes]
    while min(notes) > 76: notes = [x - 12 for x in notes]
    # add upper octave colours for arpeggio range
    ext = sorted(set(notes + [n + 12 for n in notes[:3]]))
    return ext[i % len(ext)]


def add_melody(song, melody, start_beat, inst, gain, pan=0.0, **kw):
    for (b, midi, beats, vel) in melody:
        opts = dict(kw)
        opts['vel'] = opts.get('vel', vel)
        song.add_inst(inst, midi, start_beat + b, beats, gain=gain, pan=pan, **opts)


# ----------------------------------------------------------------------------------
# 1. 晴雨之间 — main theme (plaza)
# ----------------------------------------------------------------------------------

def make_plaza():
    bpm, bars = 76, 20
    s = Song(bpm, bars, seed=11)
    chords = ['Cmaj7', 'Am7', 'Fmaj7', 'G6', 'Em7', 'Am7', 'Dm7', 'G7sus4', 'Fmaj7', 'Cmaj9']
    for i, name in enumerate(chords):
        beat = i * 8
        s.add_pad(CH[name], beat, 8, gain=0.052, bright=0.34)
        for b, r in [(0, ROOT[name]), (4, ROOT[name] + 7)]:
            s.add_bass(r, beat + b, 3.2, gain=0.13 if b == 0 else 0.1)
        # gentle eighth-note piano arpeggio
        pattern = [1, 2, 3, 4, 3, 2, 4, 3, 2, 3, 4, 3, 2, 1, 2, 3]
        for k in range(16):
            bb = beat + k * 0.5
            if i == 0 and k < 2: continue
            s.add_inst(synth_piano, arp_tone(CH[name], pattern[k % len(pattern)]), bb, 0.5, gain=0.052 if k % 2 else 0.065, pan=-0.28 + 0.56 * ((k * 7) % 11) / 11, vel=0.62, bright=0.42)
        # warm electric piano halo
        for k, note in enumerate(CH[name][1:4]):
            s.add_inst(synth_ep, note + 12, beat + 0.02 * k, 6.5, gain=0.036, pan=0.22 * (k - 1), vel=0.7)
    phrases = [
        [(0, 76, 1.5, .86), (1.5, 74, .5, .6), (2, 72, 1, .72), (3, 76, 1, .8), (4, 79, 1.5, .9), (5.5, 76, .5, .62), (6, 74, 1, .72), (7, 72, 1, .7)],
        [(0, 76, 1.5, .84), (1.5, 72, .5, .62), (2, 74, 1, .72), (3, 76, 1, .8), (4, 72, 1.5, .76), (5.5, 69, .5, .58), (6, 72, 1, .7), (7, 76, .9, .78)],
        [(0, 72, 1, .75), (1, 74, .5, .6), (1.5, 76, 1, .78), (2.5, 72, 1, .68), (3.5, 69, 1, .64), (4.5, 72, 1, .7), (5.5, 74, .5, .62), (6, 76, 1, .78), (7, 72, 1, .68)],
        [(0, 74, 1.5, .82), (1.5, 71, .5, .6), (2, 74, 1, .74), (3, 79, 1, .86), (4, 76, 1.5, .8), (5.5, 74, .5, .62), (6, 71, 1, .68), (7, 69, 1, .62)],
        [(0, 71, 1, .78), (1, 74, .5, .6), (1.5, 76, 1, .8), (2.5, 79, 1, .86), (3.5, 76, 1, .76), (4.5, 74, 1, .7), (5.5, 71, .5, .6), (6, 67, 1, .65), (7, 71, 1, .72)],
        [(0, 76, 1.5, .82), (1.5, 74, .5, .6), (2, 72, 1, .72), (3, 76, 1.02, .8), (4, 79, 1.5, .86), (5.5, 76, .5, .62), (6, 74, 1, .72), (7, 72, 1, .68)],
        [(0, 72, 1, .74), (1, 74, .5, .6), (1.5, 77, 1, .8), (2.5, 76, 1, .72), (3.5, 74, 1, .68), (4.5, 72, 1, .7), (5.5, 69, .5, .6), (6, 72, 1, .72), (7, 74, 1, .76)],
        [(0, 74, 1.5, .82), (1.5, 72, .5, .6), (2, 74, 1, .74), (3, 76, 1, .8), (4, 79, 1.5, .86), (5.5, 76, .5, .62), (6, 74, 1, .72), (7, 71, 1, .68)],
        [(0, 76, 1.5, .82), (1.5, 72, .5, .6), (2, 74, 1, .72), (3, 76, 1, .78), (4, 79, 1.2, .84), (5.2, 76, .7, .68), (6, 74, 1, .72), (7, 72, 1.5, .7)],
        [(0, 76, 2, .82), (2, 79, 1, .78), (3, 76, 1, .72), (4, 74, 1.5, .78), (5.5, 72, .5, .6), (6, 67, 1, .62), (7, 72, 2, .74)],
    ]
    for i, ph in enumerate(phrases):
        add_melody(s, ph, i * 8, synth_piano, 0.22, pan=-0.05, bright=0.6)
        # celesta shadow an octave up, very soft, on the longer notes
        for b, midi, beats, vel in ph:
            if beats >= 1.4 and vel > .7:
                s.add_inst(synth_musicbox, midi + 12, i * 8 + b + 0.02, beats * 0.8, gain=0.036, pan=0.34, vel=vel * 0.7)
    # little chime sparkles
    for bar, note in [(2, 84), (5, 86), (8, 83), (11, 86), (14, 84), (17, 88), (19, 84)]:
        s.add_inst(synth_bell, note, bar * 4 + 2.5, 2.0, gain=0.03, pan=0.45 if bar % 2 else -0.35, vel=.6)
    return s.finish(wet=0.31, decay=1.7, seed=101)


# ----------------------------------------------------------------------------------
# 2. 风铃与云 — park
# ----------------------------------------------------------------------------------

def make_park():
    bpm, bars = 92, 24
    s = Song(bpm, bars, seed=22)
    A = ['Gmaj7', 'Em7', 'Cmaj7', 'D6', 'Gmaj7', 'Bm7', 'Cmaj7', 'D6']
    B = ['Em7', 'Cmaj7', 'Gmaj7', 'D6', 'Am7', 'Cmaj7', 'D7sus4', 'D7sus4']
    C = ['Gmaj7', 'Em7', 'Cmaj7', 'D6', 'Gmaj7', 'Bm7', 'Cmaj7', 'Gmaj7']
    chords = A + B + C
    for bar, name in enumerate(chords):
        beat = bar * 4
        s.add_inst(synth_pad, CH[name][0] + 12, beat, 4, gain=0.032, pan=0.0, bright=0.28, attack=0.5, release=0.7)
        for note in CH[name][1:4]:
            s.add_inst(synth_pad, note, beat, 4, gain=0.04, pan=0.0, bright=0.3, attack=0.42, release=0.8)
        root = ROOT[name]
        s.add_bass(root, beat, 2.2, gain=0.105); s.add_bass(root + 7, beat + 2.5, 1.2, gain=0.07)
        # kalimba pattern, two oscillating pans
        pattern = [1, 2, 3, 4, 3, 2, 4, 3]
        for k in range(8):
            if bar == 0 and k < 2: continue
            note = arp_tone(CH[name], pattern[k])
            s.add_inst(synth_kalimba, note, beat + k * 0.5, 0.6, gain=0.092 if k % 2 == 0 else 0.075, pan=-0.34 if k % 2 == 0 else 0.34, vel=0.8)
        # occasional soft music-box twinkles
        if bar % 4 == 3:
            s.add_inst(synth_musicbox, arp_tone(CH[name], 4) + 12, beat + 2.5, 1.5, gain=0.048, pan=0.4, vel=0.8)
            s.add_inst(synth_musicbox, arp_tone(CH[name], 2) + 12, beat + 3.0, 1.5, gain=0.036, pan=-0.3, vel=0.7)
    P1 = [(0, 74, 1.5, .8), (1.5, 76, .5, .58), (2, 79, 1, .78), (3, 78, 1, .7), (4, 76, 1.5, .8), (5.5, 74, .5, .56), (6, 71, 1, .68), (7, 74, 1, .72)]
    P2 = [(0, 76, 1, .74), (1, 74, .5, .56), (1.5, 71, 1, .7), (2.5, 74, 1, .7), (3.5, 76, 1, .76), (4.5, 79, 1, .8), (5.5, 78, .5, .58), (6, 76, 1, .7), (7, 74, 1, .68)]
    P3 = [(0, 79, 1.5, .8), (1.5, 78, .5, .58), (2, 76, 1, .72), (3, 74, 1, .66), (4, 76, 1, .72), (5, 74, 1, .65), (6, 71, 1.5, .68), (7.5, 69, .7, .58)]
    P4 = [(0, 71, 1, .7), (1, 74, 1, .72), (2, 76, 1, .76), (3, 79, 1.5, .82), (4.5, 78, .5, .6), (5, 76, 1, .7), (6, 74, 1.5, .72), (7.5, 76, .5, .64)]
    for i in range(12):
        ph = [P1, P2, P1, P3, P2, P4, P1, P3, P2, P4, P1, P3][i]
        add_melody(s, ph, i * 8, synth_flute, 0.12, pan=0.08, breath=0.045)
        # flute echo, a gentle octave answer on alternate phrases
        if i % 3 == 2:
            s.add_inst(synth_bell, ph[0][1] + 12, i * 8 + 6.5, 2.0, gain=0.028, pan=-0.4, vel=.65)
    return s.finish(wet=0.32, decay=1.75, seed=202)


# ----------------------------------------------------------------------------------
# 3. 玻璃窗里的下午 — company
# ----------------------------------------------------------------------------------

def make_company():
    bpm, bars = 74, 20
    s = Song(bpm, bars, seed=33)
    A = ['Am7', 'Fmaj7', 'Cmaj7', 'G6', 'Am7', 'Fmaj7', 'Dm7', 'Esus4']
    B = ['Fmaj7', 'G6', 'Em7', 'Am7', 'Dm7', 'Fmaj7', 'Cmaj7', 'Esus4']
    C = ['Am7', 'Fmaj7', 'Cmaj7', 'G6']
    chords = A + B + C
    for bar, name in enumerate(chords):
        beat = bar * 4
        s.add_pad(CH[name], beat, 4, gain=0.044, bright=0.31, spread=0.45)
        root = ROOT[name]
        s.add_bass(root, beat, 1.9, gain=0.115); s.add_bass(root + (7 if root > 42 else 12), beat + 2.5, 1.1, gain=0.075)
        # electric-piano broken chord
        pat = [1, 2, 3, 4, 3, 2, 3, 2]
        for k in range(8):
            if bar == 0 and k < 2: continue
            s.add_inst(synth_ep, arp_tone(CH[name], pat[k]), beat + k * 0.5, 0.7, gain=0.078 if k % 2 == 0 else 0.06, pan=0.28 * (1 if k % 2 else -1), vel=0.72, index=1.15)
        if bar >= 2:
            # soft lo-fi heartbeat
            s.add(perc_kick(0.9), beat, 0.058); s.add(perc_kick(0.6), beat + 2.5, 0.035)
            s.add(perc_brush(0.85, seed=bar + 2), beat + 1.98, 0.038, 0.14)
            s.add(perc_rim(0.6), beat + 2.5, 0.028, -0.2)
            for k in [0.5, 1.5, 2.5, 3.5]:
                s.add(perc_shaker(0.6, seed=bar + 5), beat + k, 0.021, 0.26)
    P1 = [(0, 76, 1.5, .84), (1.5, 74, .5, .58), (2, 72, 1, .72), (3, 69, 1, .66), (4, 72, 1.5, .76), (5.5, 69, .5, .58), (6, 67, 1, .64), (7, 69, 1, .68)]
    P2 = [(0, 76, 1, .78), (1, 79, 1, .8), (2, 76, 1, .74), (3, 74, 1.5, .76), (4.5, 71, .5, .58), (5, 74, 1, .7), (6, 71, 1.5, .68), (7.5, 67, .6, .56)]
    P3 = [(0, 72, 1, .72), (1, 74, .5, .58), (1.5, 76, 1, .78), (2.5, 74, 1, .68), (3.5, 72, 1, .66), (4.5, 69, 1, .64), (5.5, 67, .5, .54), (6, 69, 1, .64), (7, 72, 1, .68)]
    P4 = [(0, 77, 1.5, .8), (1.5, 76, .5, .58), (2, 74, 1, .7), (3, 72, 1, .64), (4, 71, 1.5, .7), (5.5, 69, .5, .56), (6, 71, 1, .64), (7, 64, 1.5, .58)]
    P5 = [(0, 69, 1, .68), (1, 72, 1, .7), (2, 76, 1.5, .78), (3.5, 74, .5, .58), (4, 72, 1, .66), (5, 71, 1, .62), (6, 74, 1.5, .7), (7.5, 71, .5, .56)]
    P6 = [(0, 69, 1.5, .76), (1.5, 72, .5, .56), (2, 74, 1, .7), (3, 77, 1, .78), (4, 76, 1, .72), (5, 74, 1, .66), (6, 72, 1, .66), (7, 69, 1.5, .64)]
    P8 = [(0, 71, 1.5, .76), (1.5, 69, .5, .56), (2, 68, 1, .68), (3, 64, 1, .6), (4, 64, 1.5, .64), (5.5, 68, .5, .56), (6, 71, 1, .66), (7, 64, 1, .6)]
    phrases = [P1, P2, P3, P4, P5, P1, P6, P8, P3, P2]
    for i, ph in enumerate(phrases):
        add_melody(s, ph, i * 8, synth_piano, 0.18, pan=-0.08, bright=0.58)
        if i in (2, 5, 8):
            for b, midi, beats, vel in ph:
                if beats >= 1.4 and vel > .7: s.add_inst(synth_musicbox, midi + 12, i * 8 + b + .02, beats * .7, gain=0.027, pan=0.35, vel=.65)
    return s.finish(wet=0.3, decay=1.6, seed=303)


# ----------------------------------------------------------------------------------
# 4. 人间烟火 — market
# ----------------------------------------------------------------------------------

def make_market():
    bpm, bars = 100, 24
    s = Song(bpm, bars, seed=44)
    cycle = ['F', 'Dm7', 'Bb', 'C7', 'F', 'Am7', 'Bb', 'C7']
    for bar in range(bars):
        name = cycle[bar % 8]; beat = bar * 4
        s.add_pad(CH[name], beat, 4, gain=0.036, bright=0.42, spread=0.5, attack=0.35)
        root = ROOT[name]
        s.add_bass(root, beat, 1.15, gain=0.125); s.add_bass(root + 7, beat + 1.5, 0.65, gain=0.075); s.add_bass(root, beat + 2, 1.15, gain=0.105); s.add_bass(root + 7, beat + 3.5, 0.5, gain=0.06)
        # nylon-string strum on 2 and 4
        for strumBeat in (1, 3):
            for j, note in enumerate(sorted(CH[name])[-4:]):
                s.add_inst(synth_pluck, note + 12, beat + strumBeat + j * 0.045, 0.55, gain=0.052 if j else 0.06, pan=0.2, vel=0.65)
        s.add(perc_kick(0.8), beat, 0.05); s.add(perc_kick(0.55), beat + 2, 0.03)
        for k in [0.5, 1.5, 2.5, 3.5]: s.add(perc_shaker(0.65, seed=bar * 3 + 1), beat + k, 0.025, -0.22 if k in (0.5, 2.5) else 0.22)
        s.add(perc_wood(0.7, pitch=1.15), beat + 1.5, 0.035, 0.3); s.add(perc_wood(0.6, pitch=0.95), beat + 3.5, 0.03, -0.24)
        s.add(perc_brush(0.7, seed=bar + 4), beat + 1.5, 0.024, 0.1)
    M1 = [(0, 72, .5, .8), (1, 77, .5, .8), (1.5, 74, .5, .65), (2.5, 72, .5, .72), (3, 69, .5, .66), (3.5, 72, .5, .7), (4, 77, .5, .8), (5, 74, .5, .66), (5.5, 72, .5, .64), (6.5, 69, .5, .62), (7, 72, 1, .76)]
    M2 = [(0, 74, .5, .8), (1, 77, .5, .8), (1.5, 79, .5, .75), (2.5, 77, .5, .66), (3.5, 74, .5, .66), (4, 72, .5, .72), (4.5, 76, .5, .72), (5, 79, .5, .8), (5.5, 76, .5, .68), (6.5, 72, .5, .62), (7, 74, 1, .74)]
    M3 = [(0, 77, .5, .82), (1, 81, .5, .84), (1.5, 79, .5, .7), (2.5, 77, .5, .68), (3, 74, .5, .64), (3.5, 72, .5, .62), (4, 69, .5, .62), (4.5, 72, .5, .66), (5, 74, .5, .7), (5.5, 76, .5, .72), (6.5, 77, .5, .72), (7, 72, 1, .72)]
    M4 = [(0, 74, 1, .8), (1.5, 77, .5, .72), (2, 74, .5, .64), (2.5, 72, .5, .62), (3.5, 70, .5, .58), (4, 72, .5, .68), (4.5, 74, .5, .7), (5.5, 76, .5, .7), (6, 79, .5, .78), (6.5, 77, .5, .66), (7, 72, 1, .7)]
    for i in range(12):
        ph = [M1, M2, M3, M4][i % 4]
        add_melody(s, ph, i * 8, synth_marimba, 0.16, pan=-0.06, vel=1.0)
        if i % 2 == 1:
            for b, midi, beats, vel in ph:
                if b in (1.5, 5.5): s.add_inst(synth_kalimba, midi + 12, i * 8 + b, .6, gain=.038, pan=.36, vel=.7)
    return s.finish(wet=0.23, decay=1.3, seed=404)


# ----------------------------------------------------------------------------------
# 5. 一瓶牛奶的好心情 — supermarket
# ----------------------------------------------------------------------------------

def make_supermarket():
    bpm, bars = 108, 24
    s = Song(bpm, bars, seed=55)
    cycle = ['D', 'Bm7', 'G', 'A', 'D', 'F#m7', 'G', 'A']
    for bar in range(bars):
        name = cycle[bar % 8]; beat = bar * 4
        s.add_pad(CH[name], beat, 4, gain=0.032, bright=0.4, spread=0.55, attack=0.28, release=0.8)
        root = ROOT[name]
        s.add_bass(root, beat, .9, gain=0.125); s.add_bass(root + 7, beat + 1.5, .55, gain=0.07); s.add_bass(root, beat + 2, .9, gain=0.11); s.add_bass(root + 7, beat + 3.5, .45, gain=0.065)
        s.add(perc_kick(0.85), beat, 0.052); s.add(perc_kick(0.55), beat + 2, 0.03)
        for k in [0.5, 1.5, 2.5, 3.5]: s.add(perc_shaker(0.55, seed=bar + 17), beat + k, 0.021, 0.25 if k in (1.5, 3.5) else -0.2)
        s.add(perc_clap(0.55), beat + 1, 0.028, 0.2); s.add(perc_clap(0.48), beat + 3, 0.025, -0.2)
        s.add(perc_rim(0.5), beat + 2.5, 0.022, 0.0)
        # glock sparkle on top
        if bar % 2 == 0:
            s.add_inst(synth_musicbox, arp_tone(CH[name], 4) + 12, beat + 3.5, .6, gain=.036, pan=.35, vel=.7)
            s.add_inst(synth_musicbox, arp_tone(CH[name], 2) + 12, beat + 1.0, .6, gain=.03, pan=-.32, vel=.7)
    M1 = [(0, 74, .5, .8), (1, 78, .5, .8), (2, 81, .5, .82), (2.5, 78, .5, .7), (3.5, 74, .5, .66), (4, 73, .5, .68), (4.5, 74, .5, .7), (5.5, 78, .5, .74), (6, 81, 1, .8), (7, 78, .5, .68), (7.5, 74, .5, .64)]
    M2 = [(0, 79, .5, .8), (1, 78, .5, .7), (2, 74, .5, .66), (2.5, 79, .5, .76), (3.5, 81, .5, .8), (4, 81, .5, .8), (4.5, 79, .5, .68), (5.5, 76, .5, .66), (6, 73, .5, .66), (6.5, 76, .5, .68), (7, 78, 1, .74)]
    M3 = [(0, 74, .5, .8), (1, 78, .5, .8), (2, 81, .5, .82), (2.5, 83, .5, .84), (3.5, 81, .5, .72), (4, 78, .5, .72), (4.5, 73, .5, .64), (5.5, 76, .5, .68), (6, 78, .5, .74), (6.5, 76, .5, .66), (7, 73, 1, .7)]
    M4 = [(0, 79, 1, .82), (2, 81, .5, .78), (2.5, 79, .5, .68), (3.5, 78, .5, .64), (4, 76, .5, .66), (4.5, 78, .5, .7), (5.5, 81, .5, .78), (6.5, 79, .5, .68), (7.5, 76, .5, .64)]
    for i in range(12):
        ph = [M1, M2, M3, M4][i % 4]
        add_melody(s, ph, i * 8, synth_marimba, 0.155, pan=0.08, vel=1.0)
        for b, midi, beats, vel in ph:
            if b in (2, 6): s.add_inst(synth_musicbox, midi + 12, i * 8 + b, .7, gain=.034, pan=-.34, vel=.7)
    return s.finish(wet=0.22, decay=1.25, seed=505)


# ----------------------------------------------------------------------------------
# 6. 听海栈道 — seaside
# ----------------------------------------------------------------------------------

def make_seaside():
    bpm, bars = 68, 18
    s = Song(bpm, bars, seed=66)
    chords = ['Dmaj7', 'Bm7', 'Gmaj7', 'A6', 'Dmaj7', 'Bm7', 'Em7', 'A7sus4', 'Bm7', 'F#m7', 'Gmaj7', 'Dmaj7', 'Gmaj7', 'A6', 'F#m7', 'Bm7', 'A7sus4', 'Dmaj7']
    for bar, name in enumerate(chords):
        beat = bar * 4
        s.add_pad(CH[name], beat, 4, gain=0.046, bright=0.33, spread=0.55, attack=0.75, release=1.2)
        root = ROOT[name]
        s.add_bass(root, beat, 2.7, gain=0.1); s.add_bass(root + 7, beat + 2.8, 1.0, gain=0.055)
        pat = [1, 2, 3, 4, 3, 2, 4, 3]
        for k in range(8):
            if bar == 0 and k < 2: continue
            s.add_inst(synth_pluck, arp_tone(CH[name], pat[k]), beat + k * .5, .7, gain=0.078 if k % 2 == 0 else 0.06, pan=-0.32 if k % 2 == 0 else 0.32, vel=0.8)
        if bar % 2 == 0:
            s.add_inst(synth_bell, arp_tone(CH[name], 4) + 12, beat + 3.5, 2.5, gain=0.026, pan=0.35, vel=.6)
    S1 = [(0, 78, 2.5, .8), (2.5, 74, 1.5, .68), (4, 76, 2, .76), (6, 71, 1.5, .64), (7.5, 74, .8, .64)]
    S2 = [(0, 79, 2, .82), (2, 78, 1, .68), (3, 76, 1, .7), (4, 73, 2.5, .72), (6.5, 76, 1.5, .7)]
    S3 = [(0, 74, 2, .74), (2, 78, 1, .76), (3, 81, 1.5, .82), (4.5, 78, 1, .7), (5.5, 76, 1, .68), (6.5, 74, 1.5, .68)]
    S4 = [(0, 76, 2, .78), (2, 74, 1, .66), (3, 71, 1, .66), (4, 69, 2.5, .68), (6.5, 71, 1, .62), (7.5, 69, .6, .55)]
    S5 = [(0, 78, 1.5, .78), (1.5, 74, .5, .56), (2, 76, 1.5, .72), (3.5, 73, 1, .64), (4.5, 69, 1.5, .66), (6, 73, 1, .68), (7, 76, 1, .7)]
    S6 = [(0, 79, 2, .8), (2, 78, 1, .68), (3, 74, 1, .68), (4, 78, 2.5, .78), (6.5, 76, 1.5, .68)]
    S7 = S2
    S8 = [(0, 73, 1.5, .74), (1.5, 69, .5, .56), (2, 73, 1.5, .72), (3.5, 76, 1, .72), (4.5, 74, 1.5, .72), (6, 71, 1, .64), (7, 69, 1, .62)]
    S9 = [(0, 76, 2, .78), (2, 74, 1, .66), (3, 69, 1, .62), (4, 74, 2.5, .74), (6.5, 76, 1.5, .72)]
    for i, ph in enumerate([S1, S2, S3, S4, S5, S6, S7, S8, S9]):
        add_melody(s, ph, i * 8, synth_flute, 0.115, pan=0.06, breath=0.04)
        # distant electric piano response softly under the flute
        for b, midi, beats, vel in ph[:2]:
            s.add_inst(synth_ep, midi - 12, i * 8 + b + 0.25, beats, gain=0.042, pan=-0.28, vel=.7, index=1.0)
    return s.finish(wet=0.36, decay=2.0, seed=606)


# ----------------------------------------------------------------------------------
# 7. 灯亮起来的时候 — home
# ----------------------------------------------------------------------------------

def make_home():
    bpm, bars = 74, 18
    s = Song(bpm, bars, seed=77)
    chords = ['Fmaj7', 'Fmaj7', 'Dm7', 'Dm7', 'Bb', 'C6', 'Am7', 'Dm7', 'Gm7', 'C7sus4', 'Fmaj7', 'Fmaj7', 'Bb', 'C6', 'Dm7', 'Gm7', 'C7sus4', 'Fmaj9']
    for bar, name in enumerate(chords):
        beat = bar * 4
        s.add_pad(CH[name], beat, 4, gain=0.047, bright=0.32, spread=0.48, attack=0.55, release=1.0)
        root = ROOT[name]
        s.add_bass(root, beat, 2.2, gain=0.1); s.add_bass(root + 7, beat + 2.5, 1.0, gain=0.058)
        pat = [2, 3, 4, 3, 1, 2, 3, 2]
        for k in range(8):
            if bar == 0 and k < 2: continue
            s.add_inst(synth_musicbox, arp_tone(CH[name], pat[k]) + 12, beat + k * .5, .7, gain=0.066 if k % 2 == 0 else 0.052, pan=-0.32 if k % 2 == 0 else 0.32, vel=0.8)
        if bar >= 2 and bar % 2 == 1:
            s.add_inst(synth_bell, arp_tone(CH[name], 4) + 12, beat + 2.5, 2.5, gain=.025, pan=.3, vel=.6)
    H1 = [(0, 72, 1.5, .82), (1.5, 69, .5, .58), (2, 72, 1, .7), (3, 74, 1, .72), (4, 76, 1.5, .8), (5.5, 74, .5, .6), (6, 72, 1, .68), (7, 69, 1, .64)]
    H2 = [(0, 77, 1, .78), (1, 74, .5, .58), (1.5, 72, 1, .68), (2.5, 74, 1, .68), (3.5, 77, 1, .76), (4.5, 79, 1.5, .8), (6, 76, .5, .6), (6.5, 74, 1.5, .68)]
    H3 = [(0, 69, 1.5, .76), (1.5, 72, .5, .58), (2, 76, 1, .78), (3, 74, 1, .68), (4.5, 72, 1, .66), (5.5, 69, .5, .56), (6, 74, 1, .68), (7, 72, 1.5, .66)]
    H4 = [(0, 70, 1.5, .76), (1.5, 74, .5, .58), (2, 77, 1, .78), (3, 74, 1, .68), (4.5, 72, 1, .66), (5.5, 70, .5, .56), (6, 72, 1, .66), (7, 67, 1.5, .6)]
    H5 = [(0, 69, 1, .68), (1, 72, 1, .68), (2, 77, 1.5, .8), (3.5, 76, .5, .6), (4, 74, 1, .68), (5, 72, 1, .64), (6, 69, 1.5, .64), (7.5, 72, .5, .58)]
    H7 = [(0, 77, 1.5, .8), (1.5, 74, .5, .58), (2, 72, 1, .66), (3, 69, 1, .62), (4.5, 70, 1, .64), (5.5, 74, 1, .68), (6, 77, 1.5, .76), (7.5, 74, .5, .58)]
    H8 = [(0, 72, 1.5, .78), (1.5, 74, .5, .6), (2, 76, 1, .72), (3, 77, 1, .76), (4, 77, 1.5, .78), (5.5, 76, .5, .6), (6, 72, 2, .68)]
    H9 = [(0, 76, 2, .8), (2, 79, 1, .74), (3, 76, 1, .7), (4, 72, 3, .72), (7.3, 77, .7, .55)]
    phrases = [H1, H2, H3, H4, H5, H2, H7, H8, H9]
    for i, ph in enumerate(phrases):
        add_melody(s, ph, i * 8, synth_piano, 0.18, pan=-0.05, bright=0.56)
        for b, midi, beats, vel in ph:
            if beats >= 1.4 and vel > .68: s.add_inst(synth_ep, midi, i * 8 + b + .03, beats * .9, gain=0.044, pan=0.26, vel=.65, index=0.9)
    return s.finish(wet=0.31, decay=1.8, seed=707)


# ----------------------------------------------------------------------------------
# Ambience & SFX
# ----------------------------------------------------------------------------------

def loop_fold(st: np.ndarray, crossfade: float = 1.2) -> np.ndarray:
    """Crossfade the tail into the start, making a seamless loop."""
    n = len(st); m = int(crossfade * SR)
    body = st[:n - m].copy(); tail = st[n - m:].copy()
    mix = np.linspace(0, 1, m)[:, None]
    body[:m] = body[:m] * np.sqrt(mix) + tail[:m] * np.sqrt(1 - mix)
    # the rest of tail is already in body after m; so ignoring it would lose length; construct length n-m.
    return body


def write_ambience(name: str, stereo: np.ndarray, bitrate: int = 96):
    stereo = np.clip(stereo, -1, 1)
    write_mp3(OUT / 'ambience' / f'{name}.mp3', stereo, bitrate=bitrate, quality=4)


def finished_loop(st: np.ndarray, target_rms: float = 0.07, crossfade: float = 1.2):
    """Crossfade tail into start with length preserved; normalise RMS & limit peaks."""
    n = len(st); m = int(crossfade * SR)
    a = st[:n - m].copy(); b = st[n - m:].copy()
    t = np.linspace(0, 1, m)[:, None]
    # Use constant-power crossfade; the result is n-m long.
    head = a[:m] * np.sin(t * math.pi / 2) + b[:m] * np.cos(t * math.pi / 2)
    a[:m] = head
    out = a
    rms = np.sqrt(np.mean(out ** 2)) + 1e-12
    out = out * (target_rms / rms)
    peak = np.max(np.abs(out)) + 1e-12
    if peak > 0.9: out = np.tanh(out / peak * 1.1) / math.tanh(1.1) * 0.87
    return fade_edges(out.astype(np.float32), 0.02, 0.02)


def make_rain():
    n = int(38 * SR)
    # broadband hiss shaped like fine rain
    base = band_noise(n, 500, 6500, slope=0.15, seed=301)
    low = band_noise(n, 150, 1200, slope=0.35, seed=302)
    t = np.arange(n) / SR
    swell = 0.82 + 0.1 * np.sin(2 * np.pi * 0.075 * t) + 0.08 * np.sin(2 * np.pi * 0.16 * t + 1.3)
    st = base * 0.5 + low * 0.35
    st *= swell[:, None]
    # individual close droplets: little band-limited pings scattered across the stereo field
    rng = np.random.default_rng(305)
    drops = np.zeros((n, 2))
    for _ in range(230):
        pos = int(rng.uniform(0, n - int(.15 * SR))); f = rng.uniform(1100, 4200); amp = rng.uniform(0.08, 0.28); pan = rng.uniform(-1, 1)
        ln = int(rng.uniform(0.025, 0.09) * SR); tt = np.arange(ln) / SR
        ping = np.sin(2 * np.pi * f * tt * (1 + rng.uniform(-.12, .12)) + rng.uniform(0, 6)) * np.exp(-tt * rng.uniform(45, 95))
        ping += rng.standard_normal(ln) * np.exp(-tt * 110) * 0.35
        a = (pan + 1) * math.pi / 4; drops[pos:pos + ln, 0] += ping * amp * math.cos(a); drops[pos:pos + ln, 1] += ping * amp * math.sin(a)
    st = st * 0.6 + drops * 0.7
    return finished_loop(st, target_rms=0.085)


def make_birds():
    n = int(35 * SR); out = np.zeros((n, 2)); rng = np.random.default_rng(311)
    t0 = np.arange(n) / SR
    # very soft leaves rustle
    rustle = band_noise(n, 1200, 5000, slope=0.25, seed=312) * (0.02 + 0.012 * np.sin(2 * np.pi * 0.09 * t0 + 0.3))[:, None]
    out += rustle
    def chirp(pos, f0, f1, dur, amp, pan, trill=0.0):
        ln = int(dur * SR); tt = np.arange(ln) / SR
        env = np.sin(np.clip(tt / dur, 0, 1) * np.pi) ** 1.4
        f = f0 + (f1 - f0) * (tt / dur) ** 0.8
        if trill: f += np.sin(2 * np.pi * 28 * tt) * f0 * 0.045
        phase = 2 * np.pi * np.cumsum(f) / SR
        y = (np.sin(phase) + 0.28 * np.sin(2 * phase + .3) + 0.1 * np.sin(3 * phase)) * env
        y *= 1 + 0.2 * np.sin(2 * np.pi * 55 * tt)
        a = (pan + 1) * math.pi / 4
        i = max(0, min(n - ln, pos)); m = min(ln, n - i)
        out[i:i + m, 0] += y[:m] * amp * math.cos(a); out[i:i + m, 1] += y[:m] * amp * math.sin(a)
    # melodic calls, 22 groups
    for gidx in range(24):
        pos = int((gidx + rng.uniform(.15, .85)) / 24 * n * .93)
        pan = rng.uniform(-.85, .85); amp = rng.uniform(.09, .22)
        base = rng.uniform(2600, 4300); notes = rng.integers(2, 5); gap = rng.uniform(.09, .16)
        for j in range(int(notes)):
            f = base * rng.uniform(.86, 1.18); dur = rng.uniform(.055, .15)
            chirp(int(pos + j * gap * SR), f, f * rng.uniform(.82, 1.35), dur, amp * rng.uniform(.65, 1.0), pan, trill=1 if rng.random() < .35 else 0)
        if rng.random() < .4: chirp(int(pos + (notes + .7) * gap * SR), base * 1.5, base * 1.9, .06, amp * .45, pan)
    return finished_loop(out, target_rms=0.07)


def make_waves():
    n = int(42 * SR); t = np.arange(n) / SR
    st = band_noise(n, 40, 3200, slope=0.7, seed=321) * 0.8 + band_noise(n, 1500, 6500, slope=0.2, seed=322) * 0.12
    # slow surf swells, integer number of cycles over 42s so the loop breathes naturally
    sw = 0.24 + 0.76 * (0.5 + 0.5 * np.sin(2 * np.pi * (4 / 42) * t - 1.2)) ** 1.6
    sw2 = 0.3 + 0.7 * (0.5 + 0.5 * np.sin(2 * np.pi * (7 / 42) * t + 0.6)) ** 2
    env = sw * 0.75 + sw2 * 0.25
    hiss = band_noise(n, 2200, 9000, slope=0.1, seed=323) * 0.15
    st = st * env[:, None] + hiss * (env[:, None] ** 2.5) * 0.7
    # low rumble
    rum = band_noise(n, 25, 180, slope=0.9, seed=324) * (0.25 + 0.2 * np.sin(2 * np.pi * (3 / 42) * t) ** 2)[:, None]
    st += rum * 0.5
    return finished_loop(st, target_rms=0.085, crossfade=1.5)


def make_market_amb():
    n = int(32 * SR); t = np.arange(n) / SR; rng = np.random.default_rng(331)
    # gentle crowd murmur: low-mid filtered noise with slow, irregular swells
    murmur = band_noise(n, 140, 720, slope=0.3, seed=332)
    am = 0.6 + 0.25 * np.sin(2 * np.pi * 0.13 * t) + 0.15 * np.sin(2 * np.pi * 0.31 * t + 1.1) * np.sin(2 * np.pi * 0.07 * t)
    st = murmur * am[:, None] * 0.9
    # airy top and footsteps
    st += band_noise(n, 700, 2800, slope=0.35, seed=333) * 0.22
    # occasional warm clinks / coins / bell
    out = st.copy()
    def add_ping(pos, f=1500, dur=.35, amp=.1, pan=0):
        ln = int(dur * SR); tt = np.arange(ln) / SR
        y = (np.sin(2 * np.pi * f * tt) + .4 * np.sin(2 * np.pi * f * 1.48 * tt)) * np.exp(-tt * 8) * np.sin(np.minimum(tt / dur, 1) * np.pi) ** .7
        a = (pan + 1) * math.pi / 4; i = max(0, min(n - ln, pos)); m = min(ln, n - i)
        out[i:i + m, 0] += y[:m] * amp * math.cos(a) * 1.5; out[i:i + m, 1] += y[:m] * amp * math.sin(a) * 1.5
    for sec, f, pan in [(2.2, 1250, -.4), (7.8, 1680, .5), (12.4, 980, .1), (18.1, 1420, -.3), (24.3, 1120, .45), (28.9, 1600, -.15)]:
        add_ping(int(sec * SR), f, .45, .06, pan)
    for _ in range(28):
        pos = int(rng.uniform(0, n - 4000)); add_ping(pos, rng.uniform(500, 900), .12, .008, rng.uniform(-.8, .8))
    return finished_loop(out, target_rms=0.06)


def make_office_amb():
    n = int(32 * SR); t = np.arange(n) / SR; st = band_noise(n, 30, 500, slope=0.4, seed=341) * 0.55
    st += band_noise(n, 1000, 3500, slope=0.3, seed=342) * 0.06
    # low air-conditioning hum with a slow breath
    hum = np.sin(2 * np.pi * 60 * t) * 0.025 + np.sin(2 * np.pi * 120 * t + .3) * 0.01
    st += hum[:, None] * (0.7 + 0.2 * np.sin(2 * np.pi * .05 * t))[:, None]
    # sparse keyboard clicks
    rng = np.random.default_rng(343)
    clicks = np.zeros((n, 2))
    for sec in [2.1, 2.85, 3.4, 4.05, 4.5, 8.2, 8.8, 9.7, 14.1, 14.6, 15.3, 16.05, 21.0, 21.8, 22.35, 27.1, 27.9, 28.7]:
        ln = int(.035 * SR); tt = np.arange(ln) / SR; pos = int((sec + rng.uniform(-.07, .07)) * SR)
        y = (np.sin(2 * np.pi * rng.uniform(1700, 2600) * tt) + .5 * rng.standard_normal(ln)) * np.exp(-tt * 160)
        clicks[pos:pos + ln, 0] += y * .055; clicks[pos:pos + ln, 1] += y * .04
    # wall clock tick, very soft
    for sec in range(1, 32):
        ln = int(.04 * SR); tt = np.arange(ln) / SR; pos = int((sec + .08) * SR)
        f = 1900 if sec % 2 else 1500; y = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 160) * .018
        clicks[pos:pos + ln, 0] += y; clicks[pos:pos + ln, 1] += y * .8
    st += clicks
    return finished_loop(st, target_rms=0.05)


def make_supermarket_amb():
    n = int(32 * SR); t = np.arange(n) / SR
    st = band_noise(n, 40, 600, slope=0.35, seed=351) * 0.55 + band_noise(n, 1500, 5200, slope=0.3, seed=352) * 0.08
    hum = np.sin(2 * np.pi * 100 * t) * 0.02 + np.sin(2 * np.pi * 50 * t) * 0.025
    st += hum[:, None]
    # soft two-note store chime every 8 seconds
    def chime(pos, f, amp=0.08):
        ln = int(.9 * SR); tt = np.arange(ln) / SR; y = (np.sin(2 * np.pi * f * tt) + .25 * np.sin(2 * np.pi * f * 2.01 * tt)) * np.exp(-tt * 5.2) * (1 - np.exp(-tt / .008))
        i = max(0, min(n - ln, pos)); m = min(ln, n - i); st[i:i + m, 0] += y[:m] * amp; st[i:i + m, 1] += y[:m] * amp * .9
    for sec in [2, 10, 18, 26]:
        chime(int(sec * SR), 1046.5, .055); chime(int((sec + .28) * SR), 784, .045)
    return finished_loop(st, target_rms=0.05)


def make_home_amb():
    n = int(36 * SR); t = np.arange(n) / SR; rng = np.random.default_rng(361)
    st = band_noise(n, 50, 650, slope=0.5, seed=362) * 0.38 + band_noise(n, 1800, 5500, slope=0.4, seed=363) * 0.03
    # wooden wall clock tick-tock, the sound of a house breathing
    for sec in range(1, 36):
        ln = int(.06 * SR); tt = np.arange(ln) / SR; pos = int((sec + .16) * SR); f = 1280 if sec % 2 == 0 else 960
        y = (np.sin(2 * np.pi * f * tt) + .35 * np.sin(2 * np.pi * f * 2.1 * tt)) * np.exp(-tt * 80) * .05
        i = min(n - ln, pos); st[i:i + ln, 0] += y; st[i:i + ln, 1] += y * .85
    # kettle whisper a few times, and a tiny ceramic clink
    for sec in [6.5, 22.1]:
        ln = int(2.0 * SR); tt = np.arange(ln) / SR
        y = band_noise(ln, 1200, 3600, slope=0.3, seed=364 + int(sec))[:, 0] * np.sin(np.clip(tt / 2, 0, 1) * np.pi) ** 2 * .065
        i = int(sec * SR); m = min(ln, n - i); st[i:i + m, 0] += y[:m]; st[i:i + m, 1] += y[:m] * .9
    for sec, f in [(15.2, 1500), (26.36, 1100), (26.64, 1680)]:
        ln = int(.3 * SR); tt = np.arange(ln) / SR; y = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 14) * .055
        i = int(sec * SR); st[i:i + ln, 0] += y; st[i:i + ln, 1] += y * .9
    return finished_loop(st, target_rms=0.045)


def make_town_amb():
    n = int(30 * SR); t = np.arange(n) / SR
    st = band_noise(n, 120, 1400, slope=0.45, seed=371) * 0.5
    sw = 0.45 + 0.35 * (0.5 + 0.5 * np.sin(2 * np.pi * (4 / 30) * t)) + 0.15 * np.sin(2 * np.pi * (7 / 30) * t + .5)
    st = st * sw[:, None] + band_noise(n, 1500, 5000, slope=0.3, seed=372) * 0.06
    # distant bicycle bell
    for sec, f in [(5.2, 1700), (18.8, 1900)]:
        for k in range(2):
            ln = int(.5 * SR); tt = np.arange(ln) / SR; y = (np.sin(2 * np.pi * f * tt) + .35 * np.sin(2 * np.pi * f * 2.02 * tt)) * np.exp(-tt * 8) * .035
            i = int((sec + k * .24) * SR); st[i:i + ln, 0] += y; st[i:i + ln, 1] += y * .8
    return finished_loop(st, target_rms=0.05)


def make_night_amb():
    n = int(36 * SR); t = np.arange(n) / SR; out = band_noise(n, 60, 900, slope=0.6, seed=381) * 0.22
    rng = np.random.default_rng(382)
    # crickets: pulsed high tones, three voices
    for (f, pan, startsec, pulse, groupsec, gapsec) in [(3650, -.55, 0.8, 24, 1.8, 2.6), (4150, .45, 1.7, 28, 1.3, 3.1), (4480, .05, 0.3, 31, 2.2, 4.1)]:
        pos = startsec
        while pos < 35.2:
            ln = int(groupsec * SR); tt = np.arange(ln) / SR
            carrier = np.sin(2 * np.pi * f * tt) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * pulse * tt))) * 0.5
            env = np.sin(np.clip(tt / .08, 0, 1) * np.pi / 2) * np.sin(np.clip((groupsec - tt) / .12, 0, 1) * np.pi / 2) * (0.75 + 0.25 * np.sin(2 * np.pi * 4.5 * tt))
            y = carrier * env * .045
            a = (pan + 1) * math.pi / 4; i = int(pos * SR); m = min(ln, n - i)
            out[i:i + m, 0] += y[:m] * math.cos(a) * 1.4; out[i:i + m, 1] += y[:m] * math.sin(a) * 1.4
            pos += groupsec + gapsec + rng.uniform(-.3, .35)
    return finished_loop(out, target_rms=0.045)


def make_sfx():
    def save(name, sig, stereo=None, gain=1.0):
        if stereo is None:
            st = np.stack([sig, sig], axis=1) * gain
        else:
            st = stereo * gain
        write_mp3(OUT / 'sfx' / f'{name}.mp3', np.clip(st, -1, 1), bitrate=128, quality=3)
    # ui click — a soft wooden tap
    n = int(.16 * SR); t = np.arange(n) / SR
    click = (np.sin(2 * np.pi * 720 * t) + .5 * np.sin(2 * np.pi * 960 * t)) * np.exp(-t * 52) * (1 - np.exp(-t / .002))
    save('ui-click', fade_edges(normalize(click), .001, .02), gain=.55)
    # ui open — paper page + bell
    n = int(.42 * SR); t = np.arange(n) / SR
    y = np.sin(2 * np.pi * 880 * t) * np.exp(-t * 11) * .5 + np.sin(2 * np.pi * 1320 * t) * np.exp(-t * 16) * .22
    rng = np.random.default_rng(411); sw = np.convolve(rng.standard_normal(n), np.ones(20) / 20, mode='same') * np.sin(np.pi * np.clip(t / .28, 0, 1)) ** 2 * .35
    save('ui-open', fade_edges(normalize(y + sw), .002, .05), gain=.45)
    # dialogue blip — soft kalimba
    y = synth_kalimba(m2f(79), .25, vel=.7)
    save('talk', y, stereo=np.stack([y * .9, np.roll(y, 100) * .8], axis=1), gain=.36)
    # task complete — little ascending music-box arpeggio with sparkle
    n = int(1.6 * SR); st = np.zeros((n, 2))
    for i, (m, b) in enumerate([(84, 0), (88, .14), (91, .28), (96, .44), (93, .62)]):
        y = synth_musicbox(m2f(m), .6, vel=.85); pos = int(b * SR); mlen = min(len(y), n - pos)
        pan = -.4 + i * .2; a = (pan + 1) * math.pi / 4
        st[pos:pos + mlen, 0] += y[:mlen] * .28 * math.cos(a); st[pos:pos + mlen, 1] += y[:mlen] * .28 * math.sin(a)
    save('task-complete', np.zeros(n), st, gain=1.0)
    # heart moment — airy bell gliss + warm swell
    n = int(2.4 * SR); st = np.zeros((n, 2))
    for i, (m, b) in enumerate([(79, 0), (83, .12), (86, .24), (91, .38), (95, .56), (98, .78)]):
        y = synth_bell(m2f(m), .8, vel=.75); pos = int(b * SR); mlen = min(len(y), n - pos); pan = -.5 + i * .2; a = (pan + 1) * math.pi / 4
        st[pos:pos + mlen, 0] += y[:mlen] * .2 * math.cos(a); st[pos:pos + mlen, 1] += y[:mlen] * .2 * math.sin(a)
    save('heart', np.zeros(n), st, gain=1.0)
    # finish day — four-note lullaby
    n = int(2.8 * SR); st = np.zeros((n, 2))
    for i, (m, b) in enumerate([(72, 0), (76, .35), (79, .7), (84, 1.05), (81, 1.5), (77, 1.85)]):
        y = synth_ep(m2f(m), 1.5, vel=.7, index=.9); pos = int(b * SR); mlen = min(len(y), n - pos); pan = -.3 + i * .12; a = (pan + 1) * math.pi / 4
        st[pos:pos + mlen, 0] += y[:mlen] * .26 * math.cos(a); st[pos:pos + mlen, 1] += y[:mlen] * .26 * math.sin(a)
    save('finish-day', np.zeros(n), st, gain=1.0)


# ----------------------------------------------------------------------------------
# Metadata + main
# ----------------------------------------------------------------------------------
BGM_META = [
    dict(id='plaza', title='晴雨之间', subtitle='Between Sun & Rain', file='assets/audio/bgm/plaza.mp3', file_cn='plaza.mp3', duration=20 * 4 * 60 / 76, bpm=76, key='C 大调', description='小镇的主题曲。钢琴与电钢琴像两束光，缓缓落在花钟广场上。', tags=['主旋律', '钢琴', '温暖'], color='#e9b16f'),
    dict(id='park', title='风铃与云', subtitle='Wind Chimes & Clouds', file='assets/audio/bgm/park.mp3', file_cn='park.mp3', duration=24 * 4 * 60 / 92, bpm=92, key='G 大调', description='拇指琴的露珠、长笛的呼吸，还有风穿过树梢的声音。', tags=['公园', '长笛', '清透'], color='#8abb8f'),
    dict(id='company', title='玻璃窗里的下午', subtitle='Afternoon Behind Glass', file='assets/audio/bgm/company.mp3', file_cn='company.mp3', duration=20 * 4 * 60 / 74, bpm=74, key='A 小调', description='办公室的午后。柔软的鼓点像键盘声，被一杯热茶慢慢抚平。', tags=['公司', 'Lo-Fi', '慵懒'], color='#7b9bc5'),
    dict(id='market', title='人间烟火', subtitle='Little Joys of Market', file='assets/audio/bgm/market.mp3', file_cn='market.mp3', duration=24 * 4 * 60 / 100, bpm=100, key='F 大调', description='木琴、尼龙弦与轻快的脚步，把菜市场的热气腾腾写成了歌。', tags=['菜场', '木琴', '明朗'], color='#df9475'),
    dict(id='supermarket', title='一瓶牛奶的好心情', subtitle='A Bottle of Milk Kind of Mood', file='assets/audio/bgm/supermarket.mp3', file_cn='supermarket.mp3', duration=24 * 4 * 60 / 108, bpm=108, key='D 大调', description='轻快的小木琴和沙锤，像推着小车在明亮的货架间转了个圈。', tags=['超市', '轻快', '可爱'], color='#6eb5ac'),
    dict(id='seaside', title='听海栈道', subtitle='Listen to the Sea', file='assets/audio/bgm/seaside.mp3', file_cn='seaside.mp3', duration=18 * 4 * 60 / 68, bpm=68, key='D 大调', description='尤克里里分解和弦铺成一条木栈道，长笛和海浪一起慢慢走。', tags=['海边', '长笛', '辽阔'], color='#70addb'),
    dict(id='home', title='灯亮起来的时候', subtitle='When the Lights Come On', file='assets/audio/bgm/home.mp3', file_cn='home.mp3', duration=18 * 4 * 60 / 74, bpm=74, key='F 大调', description='八音盒、钢琴与一盏等你回家的灯。这是晴雨小筑的晚安曲。', tags=['家', '八音盒', '安心'], color='#eda18f'),
]
AMB_META = [
    ('rain', '细雨落檐', 'Rain on the Roof', '立体声雨声：细雨、雨滴与轻烟，随天气自动淡入淡出。'),
    ('birds', '风铃公园的鸟鸣', 'Morning Birdsong', '公园的清晨和午后，小鸟在树梢聊天。'),
    ('waves', '潮汐与海风', 'Tide & Breeze', '听海栈道的潮汐，一呼一吸，慢慢靠近又退远。'),
    ('market', '朝露菜场的烟火声', 'Market Murmur', '低语、脚步与偶尔的脆响，是菜市场独有的背景。'),
    ('office', '晨星创意的午后', 'Office in the Afternoon', '空调低鸣、时钟与断续的键盘声。'),
    ('supermarket', '晴日超市的冷气', 'Sunny Day Hum', '柔和的冷柜嗡鸣，和每八秒一次的收银提示音。'),
    ('home', '小筑里的钟摆', 'Home Clock', '挂钟滴答、水壶轻响，和家里的慢时间。'),
    ('town', '梧桐小路的微风', 'Wind on the Lane', '风吹过叶隙，远处有一辆自行车按了两下铃。'),
    ('night', '夏夜的虫鸣', 'Summer Night', '夜色落下后的蟋蟀合唱，轻轻地藏在配乐身后。'),
]
SFX_META = [
    ('ui-click', '轻触木纹', 'UI Click'), ('ui-open', '翻开一页手账', 'Page Turn'), ('talk', '轻轻打个招呼', 'Talk Blip'),
    ('task-complete', '今日小成就', 'Task Complete'), ('heart', '心动的一瞬', 'Heart Moment'), ('finish-day', '晚安，小镇', 'Goodnight'),
]


def main():
    only = sys.argv[1:] or None
    t0 = time.time()
    manifest = dict(title='晴雨之间 · 原创原声带', subtitle='Between Sun & Rain — Original Soundtrack', version='1.0.0', sampleRate=SR, note='All audio is synthesised from scratch by tools/generate_audio.py. No samples or third-party recordings.', tracks=[], ambience=[], sfx=[])
    jobs = [('bgm', 'plaza', make_plaza), ('bgm', 'park', make_park), ('bgm', 'company', make_company), ('bgm', 'market', make_market), ('bgm', 'supermarket', make_supermarket), ('bgm', 'seaside', make_seaside), ('bgm', 'home', make_home),
            ('amb', 'rain', make_rain), ('amb', 'birds', make_birds), ('amb', 'waves', make_waves), ('amb', 'market', make_market_amb), ('amb', 'office', make_office_amb), ('amb', 'supermarket', make_supermarket_amb), ('amb', 'home', make_home_amb), ('amb', 'town', make_town_amb), ('amb', 'night', make_night_amb)]
    for kind, name, fn in jobs:
        if only and name not in only and kind not in only: continue
        t1 = time.time()
        if kind == 'bgm':
            st = fn()
            path = OUT / 'bgm' / f'{name}.mp3'
            write_mp3(path, st, bitrate=128, quality=2)
            rms = float(np.sqrt(np.mean(st ** 2))); print(f'[bgm] {name}: {len(st) / SR:.2f}s, rms={rms:.3f}, peak={float(np.max(np.abs(st))):.3f}, {time.time() - t1:.1f}s')
        else:
            st = fn()
            write_ambience(name, st, bitrate=96)
            print(f'[amb] {name}: {len(st) / SR:.2f}s, rms={float(np.sqrt(np.mean(st ** 2))):.3f}, {time.time() - t1:.1f}s')
    if not only or 'sfx' in only:
        make_sfx(); print('[sfx] 6 effects written')
    for m in BGM_META:
        item = {k: v for k, v in m.items() if k != 'file_cn'}; item.update(kind='bgm', loop=True); manifest['tracks'].append(item)
    for i, (name, title, sub, desc) in enumerate(AMB_META):
        manifest['ambience'].append(dict(id=name, title=title, subtitle=sub, file=f'assets/audio/ambience/{name}.mp3', description=desc, kind='ambience', loop=True, duration=None, color=['#7fa8ce', '#9bc8a6', '#7fb9d6', '#e4a477', '#92a9c7', '#7bbdb0', '#efb19b', '#b2be9a', '#6f86b7'][i]))
    for name, title, sub in SFX_META:
        manifest['sfx'].append(dict(id=name, title=title, subtitle=sub, file=f'assets/audio/sfx/{name}.mp3', kind='sfx', loop=False, duration=0.3))
    # annotate actual mp3 durations cheaply using bit rate? leave BGM exact and compute ambient approximate
    amb_durs = {'rain': 38 * (38 * SR - int(1.2 * SR)) / (38 * SR) / SR, 'birds': 35, 'waves': 42, 'market': 32, 'office': 32, 'supermarket': 32, 'home': 36, 'town': 30, 'night': 36}
    for a in manifest['ambience']:
        a['duration'] = {'rain': 36.8, 'birds': 33.8, 'waves': 40.5, 'market': 30.8, 'office': 30.8, 'supermarket': 30.8, 'home': 34.8, 'town': 28.8, 'night': 34.8}.get(a['id'], a['duration'])
    (OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'Manifest written. total {time.time() - t0:.1f}s')


if __name__ == '__main__':
    main()
