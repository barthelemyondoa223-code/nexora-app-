#!/usr/bin/env python3
"""Generate the original, royalty-free Nexora ambient loop shipped with AI Reels."""

import math
import os
import struct
import wave


OUTPUT = os.path.join("public", "audio", "nexora-ambient.wav")
SAMPLE_RATE = 44_100
TEMPO = 90
BEATS = 16
DURATION = BEATS * 60 / TEMPO
SAMPLES = int(SAMPLE_RATE * DURATION)
CHORDS = [
    [48, 55, 60, 64, 67],  # C add9
    [52, 59, 64, 67, 71],  # E minor 7
    [45, 52, 57, 60, 64],  # A minor 7
    [41, 48, 53, 57, 60],  # F major 7
]


def frequency(midi_note: int) -> float:
    return 440 * (2 ** ((midi_note - 69) / 12))


def sample_at(time: float, sample_index: int) -> float:
    beat_length = 60 / TEMPO
    beat = int(time / beat_length)
    bar = min(3, beat // 4)
    chord = CHORDS[bar]
    local_beat = time % beat_length

    # Soft layered synth pad with slow movement.
    pad = 0.0
    for index, note in enumerate(chord):
        hz = frequency(note)
        phase = 2 * math.pi * hz * time
        pad += (
            math.sin(phase) * 0.44
            + math.sin(phase * 2 + index * 0.2) * 0.11
        ) / len(chord)
    pad *= 0.20 + 0.045 * math.sin(2 * math.pi * time / 5.5)

    # A quiet, rounded pluck gives the loop a steady social-video pulse.
    pluck_note = chord[(beat + bar) % len(chord)] + 12
    pluck_env = math.exp(-7.5 * local_beat)
    pluck_phase = 2 * math.pi * frequency(pluck_note) * time
    pluck = (math.sin(pluck_phase) + 0.22 * math.sin(pluck_phase * 2)) * pluck_env * 0.075

    # A very soft low pulse keeps the backing from sounding static.
    kick_env = math.exp(-25 * local_beat)
    kick_hz = 52 + 18 * kick_env
    kick = math.sin(2 * math.pi * kick_hz * local_beat) * kick_env * 0.055

    edge_fade = min(1.0, time / 0.12, (DURATION - time) / 0.12)
    stereo_width = math.sin(sample_index / SAMPLE_RATE * 2 * math.pi * 0.18) * 0.012
    return (pad + pluck + kick) * max(0.0, edge_fade), stereo_width


def main() -> None:
    os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
    samples = [sample_at(index / SAMPLE_RATE, index) for index in range(SAMPLES)]
    peak = max(abs(value + width) for value, width in samples) or 1.0
    gain = 0.72 / peak

    with wave.open(OUTPUT, "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for value, width in samples:
            left = max(-1.0, min(1.0, (value - width) * gain))
            right = max(-1.0, min(1.0, (value + width) * gain))
            frames.extend(struct.pack("<hh", int(left * 32767), int(right * 32767)))
        wav.writeframes(frames)

    print(f"Generated {OUTPUT}: {DURATION:.2f}s, {os.path.getsize(OUTPUT)} bytes")


if __name__ == "__main__":
    main()
