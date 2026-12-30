#!/usr/bin/env python3
"""Cuts the real recordings of art/source/sounds into the game's sound effects.

Output: public/assets/sounds/<name>.mp3 (mono, levelled). Requires ffmpeg and numpy.
Usage: python3 tools/process_sounds.py
Where each recording comes from: public/assets/sounds/CREDITS.md
"""
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art/source/sounds'
OUT = ROOT / 'public/assets/sounds'
SR = 44100
LEVEL = 0.25  # RMS of the loudest 50 ms of every sound
PEAK = 0.75

HARLEY = '4-199261-A-0.wav'
CHIHUAHUA = '5-208030-A-0.wav'
YIP = '5-9032-A-0.wav'
SNARL = 'qubodup_dog_snarl.mp3'
TYRES = 'tires_squal_loop.wav'

# name: list of layers (file, start, end, offset in the result, gain); times in seconds
SOUNDS = {
    'bark_1': [(HARLEY, 2.52, 2.80, 0, 1)],
    'bark_2': [(HARLEY, 3.12, 3.40, 0, 1)],
    'bark_3': [(HARLEY, 3.59, 3.87, 0, 1)],
    'hurt_1': [(YIP, 0.02, 0.24, 0, 1)],
    'hurt_2': [(YIP, 1.80, 1.99, 0, 1)],
    'growl_1': [(SNARL, 0.02, 0.52, 0, 1)],
    'growl_2': [(SNARL, 0.63, 1.08, 0, 1)],
    'growl_3': [(SNARL, 1.20, 1.82, 0, 1)],
    'yelp_1': [(CHIHUAHUA, 2.02, 2.32, 0, 1)],
    'yelp_2': [(CHIHUAHUA, 0.27, 0.55, 0, 1)],
    'biscuit_1': [('GOREBone_BonesBreaking_OS_03.ogg', 0.20, 0.56, 0, 1)],
    'biscuit_2': [('GOREBone_BonesBreaking_OS_02.ogg', 0.05, 0.50, 0, 1)],
    'snap': [('GOREBone_BonesBreaking_OS_02.ogg', 0.05, 0.20, 0, 1)],
    'jump_1': [('WHSH_WhooshSmall_OS_01.ogg', 0, None, 0, 1)],
    'jump_2': [('WHSH_WhooshSmall_OS_03.ogg', 0, None, 0, 1)],
    'whoosh': [('WHSH_WhooshMedium_OS_03.ogg', 0, None, 0, 1), ('WHSH_WhooshMedium_OS_03.ogg', 0, None, 0.14, 0.7)],
    'bounce': [('TOONBoing_BounceCartoony_OS_04.ogg', 0, 0.8, 0, 1)],
    'bonk_1': [('FGHTImpt_PunchHarder_OS_01.ogg', 0, None, 0, 1), ('TOONBoing_BounceCartoony_OS_01.ogg', 0, None, 0.05, 0.5)],
    'bonk_2': [('FGHTImpt_PunchHarder_OS_02.ogg', 0, None, 0, 1), ('TOONBoing_BounceCartoony_OS_01.ogg', 0, None, 0.05, 0.5)],
    'hit_1': [('FGHTImpt_PunchRegular_OS_01.ogg', 0, None, 0, 1)],
    'hit_2': [('FGHTImpt_PunchRegular_OS_02.ogg', 0, None, 0, 1)],
    'hit_3': [('FGHTImpt_PunchRegular_OS_03.ogg', 0, None, 0, 1)],
    # five paw strokes, on the rhythm of the digging animation
    'dig': [(f'FEETHmn_ShoeDirtRun_OS_0{i + 1}.ogg', 0, 0.2, i * 0.15, 1) for i in range(5)],
    **{f'step_{i}': [(f'FEETHmn_ShoeDirtRun_OS_0{i}.ogg', 0, 0.16, 0, 1)] for i in range(1, 6)},
    'land': [('VEHDoor_CarTrunkClose_OS_01.ogg', 0, None, 0, 1)],
    'door': [('VEHDoor_CarDoorClose_OS_01.ogg', 0, None, 0, 1)],
    'thud_1': [('FEETHmn_ShoeWoodLand_OS_01.ogg', 0, None, 0, 1)],
    'thud_2': [('FEETHmn_ShoeWoodLand_OS_02.ogg', 0, None, 0, 1)],
    'honk': [('4-178402-A-43.wav', 0.08, 0.62, 0, 1)],
    'engine': [('VEHCar_CarStartRunStop_OS_01.ogg', 0.4, 3.2, 0, 1)],
    'flash': [('MECHSwtch_SwitchSmallOn_OS_01.ogg', 0, 0.3, 0, 1)],
    # short grains: the game chains them every 110 ms while the van brakes
    'skid_1': [(TYRES, 0.20, 0.42, 0, 1)],
    'skid_2': [(TYRES, 0.90, 1.12, 0, 1)],
    'skid_3': [(TYRES, 1.60, 1.82, 0, 1)],
    'victory': [('MUSCStngr_VictoryMallet_OS_01.ogg', 0, 3.2, 0, 1)],
    'defeat': [('MUSCStngr_LossMallet_OS_01.ogg', 0, 3.0, 0, 1)],
}
# sounds longer than a second fade out over this time instead of 30 ms
LONG_FADE = 0.5

# Seamless engine loops. An MP3 has a little silence at both ends, so the file
# holds the loop plus LOOP_MARGIN: the game repeats a window of exactly
# LOOP_SECONDS inside it (see src/driving/EngineSound.ts).
LOOPS = {'engine_slow': 'VEHCar_CarEngineSlow_LOOP_01.ogg', 'engine_high': 'VEHCar_CarEngineHigh_LOOP_01.ogg'}
LOOP_SECONDS = 3.0
LOOP_MARGIN = 0.4
LOOP_XFADE = 0.4


def read(name: str) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC / name), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def cut(name: str, start: float, end: float | None) -> np.ndarray:
    """Extract with soft ends; the tyre grains fade longer so that they blend into each other."""
    x = read(name)[int(start * SR):None if end is None else int(end * SR)].copy()
    fade_in = int((0.08 if name == TYRES else 0.003) * SR)
    fade_out = int((LONG_FADE if len(x) > SR * 1.5 else 0.08 if name == TYRES else 0.03) * SR)
    x[:fade_in] *= np.linspace(0, 1, fade_in)
    x[-fade_out:] *= np.linspace(1, 0, fade_out)
    return x


def level(x: np.ndarray) -> np.ndarray:
    """Same loudness for every sound; the few peaks above PEAK are rounded off."""
    n = min(int(0.05 * SR), len(x))
    rms = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'valid').max())
    x = x * (LEVEL / rms)
    knee = 0.6
    over = np.abs(x) > knee
    x[over] = np.sign(x[over]) * (knee + (PEAK - knee) * np.tanh((np.abs(x[over]) - knee) / (PEAK - knee)))
    return x


def write(name: str, x: np.ndarray) -> None:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-map_metadata', '-1', '-b:a', '96k', str(OUT / f'{name}.mp3')],
                   input=x.astype(np.float32).tobytes(), check=True)
    print(f'{name}: {len(x) / SR:.2f} s')


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, layers in SOUNDS.items():
        parts = [(int(at * SR), cut(f, a, b) * gain) for f, a, b, at, gain in layers]
        mix = np.zeros(max(at + len(p) for at, p in parts))
        for at, p in parts:
            mix[at:at + len(p)] += p
        write(name, level(mix))
    n, f = int(LOOP_SECONDS * SR), int(LOOP_XFADE * SR)
    for name, src in LOOPS.items():
        x = read(src)[: n + f]
        ramp = np.linspace(0, np.pi / 2, f)
        loop = x[:n].copy()
        loop[:f] = x[:f] * np.sin(ramp) + x[n:n + f] * np.cos(ramp)
        write(name, level(np.concatenate([loop, loop[: int(LOOP_MARGIN * SR)]])))


if __name__ == '__main__':
    main()
