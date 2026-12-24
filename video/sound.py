"""Soundtrack for the launch film: original, synthesised here, timed from timeline.json.
python3 video/sound.py out.wav"""
import json, pathlib, sys, wave
import numpy as np

T = json.loads(pathlib.Path(__file__).with_name("timeline.json").read_text())
SR = 48000
N = round(T["seconds"] * SR)
rng = np.random.default_rng(7)
bed, fx = np.zeros((N, 2)), np.zeros((N, 2))


def put(track, at, sound, gain=1.0, pan=0.0):
    i = round(at * SR)
    s = sound[: max(0, N - i)] * gain
    a = (pan + 1) * np.pi / 4
    track[i : i + len(s), 0] += s * np.cos(a)
    track[i : i + len(s), 1] += s * np.sin(a)


def env(sec, decay, attack=0.002):
    t = np.arange(round(sec * SR)) / SR
    return t, np.minimum(1, t / attack) * np.exp(-t / decay) * np.minimum(1, (sec - t) / 0.01)


def low(x, hz):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / (1 + (f / hz) ** 4), len(x))


def pluck(hz, sec=0.5, decay=0.13):
    t, e = env(sec, decay)
    return e * (np.sin(2 * np.pi * hz * t) + 0.35 * np.sin(4 * np.pi * hz * t) * np.exp(-t / 0.05) + 0.12 * np.sin(6 * np.pi * hz * t) * np.exp(-t / 0.03))


def thump(hz=62, sec=0.5, decay=0.11):
    t, e = env(sec, decay)
    return e * np.sin(2 * np.pi * (hz * t + hz * 0.05 * (1 - np.exp(-t / 0.02))))


def block(hz, decay=0.035):
    """A dry wooden tap: short tone plus a filtered tick."""
    t, e = env(0.2, decay)
    return e * np.sin(2 * np.pi * hz * t) + low(rng.standard_normal(len(t)), 2600) * np.exp(-t / 0.008) * 0.9


def rush(sec, hz, peak=0.6):
    n = round(sec * SR)
    u = np.arange(n) / n
    return low(rng.standard_normal(n), hz) * np.where(u < peak, (u / peak) ** 2, ((1 - u) / (1 - peak)) ** 2)


note = lambda m: 440 * 2 ** ((m - 69) / 12)

# music: a small four-chord plucked figure, 120 bpm so the half-second wipes fall on beats
CHORDS = [(50, 57, 62, 66, 69), (47, 54, 59, 62, 66), (43, 50, 55, 59, 62), (45, 52, 57, 61, 64)]
beat, start = 0.5, 0.7
for k in range(100):
    at = start + k * beat / 2
    if at >= T["logo"] - 0.1:
        break
    if T["click"] - 0.4 < at < T["lands"][0] - 0.01:
        continue
    c = CHORDS[int((at - start) // 2) % 4]
    put(bed, at, pluck(note(c[1:][[0, 2, 1, 3, 2, 1, 3, 2][k % 8]] + 12)), 0.10 if k % 2 else 0.14, 0.35 * (-1) ** k)
    if k % 4 == 0:
        put(bed, at, pluck(note(c[0]), 0.9, 0.3), 0.26)
    if at > T["takeoff"] and k % 2 == 0:
        put(bed, at, thump(54, 0.3, 0.07), 0.24 if k % 4 == 0 else 0.1)
for i, m in enumerate((50, 57, 62, 66, 69, 74)):  # last chord, left to ring
    put(bed, T["logo"] + i * 0.035, pluck(note(m), T["seconds"] - T["logo"] - 0.21, 0.36), 0.2, (i - 2.5) * 0.15)

# contacts
for i, at in enumerate(T["taps"]):
    put(fx, at, block(620 + 120 * i), 0.22, -0.4)
put(fx, T["pin"], thump(58), 0.62, 0.15)
put(fx, T["pin"], block(330, 0.05), 0.4, 0.15)
put(fx, T["takeoff"] - 0.1, rush(1.7, 900), 0.34, 0.2)
put(fx, T["arrive"], block(880, 0.05), 0.3, -0.15)
put(fx, T["arrive"], pluck(note(86), 0.7, 0.2), 0.16, -0.1)
for i, at in enumerate(T["wipes"] + [T["home"]]):
    for j in range(5):  # blocks flipping over
        put(fx, at + j * 0.036, block(480 + 60 * j + 35 * i, 0.018), 0.15 - 0.016 * j, -0.6 + 0.3 * j)
put(fx, T["button"] + 0.12, block(520), 0.16)
put(fx, T["click"], block(1500, 0.012), 0.5, 0.1)
put(fx, T["click"] + 0.075, block(1100, 0.01), 0.2, 0.1)
for i, at in enumerate(T["lands"]):
    put(fx, at, thump(66 + 5 * i, 0.4, 0.08), 0.5 if i == 0 else 0.34, -0.45 + 0.3 * i)
    put(fx, at, block(360 + 70 * i, 0.04), 0.32, -0.45 + 0.3 * i)
put(fx, T["clear"], rush(0.6, 600), 0.2)
put(fx, T["logo"], thump(50, 0.7, 0.16), 0.5)

mix = np.tanh((bed + fx) * 2.3) * 0.84
mix[-round(0.15 * SR):] *= np.linspace(1, 0, round(0.15 * SR))[:, None] ** 2
mix *= min(1.0, 10 ** (-2 / 20) / np.abs(mix).max())
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
