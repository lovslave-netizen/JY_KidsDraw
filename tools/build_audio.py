"""크레용 8색 + 무지개의 한국어·영어 음성을 public/audio/color-*.mp3 로 만든다.

  python -I -X utf8 tools/build_audio.py

영타게임과 같은 목소리(SunHi + Jenny)를 쓰며, 앞뒤 무음을 다듬어 0.18초 간격으로 이어 붙인다.
"""
import asyncio
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio"
KO_VOICE = "ko-KR-SunHiNeural"
EN_VOICE = "en-US-JennyNeural"

COLORS = [
    ("red", "빨강!", "Red!"),
    ("orange", "주황!", "Orange!"),
    ("yellow", "노랑!", "Yellow!"),
    ("green", "초록!", "Green!"),
    ("blue", "파랑!", "Blue!"),
    ("purple", "보라!", "Purple!"),
    ("pink", "분홍!", "Pink!"),
    ("brown", "갈색!", "Brown!"),
    ("rainbow", "무지개!", "Rainbow!"),
]


def find_ffmpeg() -> str:
    candidates = [
        Path(os.environ.get("LOCALAPPDATA", "")) / "JY" / "bin" / "ffmpeg.exe",
    ]
    for c in candidates:
        if c.is_file():
            return str(c)
    found = shutil.which("ffmpeg")
    if found:
        return found
    raise FileNotFoundError("ffmpeg 를 찾을 수 없습니다.")


async def synth(text: str, voice: str, dst: Path) -> None:
    comm = edge_tts.Communicate(text, voice, rate="-5%")
    await comm.save(str(dst))


async def build_all() -> None:
    ffmpeg = find_ffmpeg()
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for cid, ko, en in COLORS:
            ko_mp3 = tmp_dir / f"{cid}_ko.mp3"
            en_mp3 = tmp_dir / f"{cid}_en.mp3"
            await asyncio.gather(
                synth(ko, KO_VOICE, ko_mp3),
                synth(en, EN_VOICE, en_mp3),
            )
            dst = OUT / f"color-{cid}.mp3"
            # 앞뒤 무음을 잘라내고 한국어 + 0.18초 쉼 + 영어를 깔끔하게 합친다.
            filt = (
                "[0:a]silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB,"
                "areverse,silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB,areverse,"
                "apad=pad_dur=0.18[a0];"
                "[1:a]silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB,"
                "areverse,silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB,areverse[a1];"
                "[a0][a1]concat=n=2:v=0:a=1,loudnorm=I=-16:TP=-1.5:LRA=11[out]"
            )
            subprocess.run(
                [
                    ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                    "-i", str(ko_mp3), "-i", str(en_mp3),
                    "-filter_complex", filt, "-map", "[out]",
                    "-ac", "1", "-ar", "24000", "-b:a", "64k",
                    str(dst),
                ],
                check=True,
            )
            print(f"생성: {dst.name} ({dst.stat().st_size:,} bytes)")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    asyncio.run(build_all())
