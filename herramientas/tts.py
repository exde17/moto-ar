# Generate the Spanish voice-over phrase by phrase, join it with short pauses,
# and write voz.wav + guion.json (phrase start/end times and animation cues).
import asyncio, json, subprocess, sys, os
import edge_tts

OUT = sys.argv[1]
VOICE = "es-MX-JorgeNeural"
GAP = 0.28

PHRASES = [
    {"text": "¡Hola! Te presento la Nébula 650.", "cue": "intro"},
    {"text": "Mírala por dentro:", "cue": "explode"},
    {"text": "motor bicilíndrico, chasis ligero y escape cromado.", "cue": None},
    {"text": "Y ahora, en segundos…", "cue": "assemble"},
    {"text": "¡lista para rodar!", "cue": None},
    {"text": "Nébula 650. Escanea, mírala y sueña en grande.", "cue": "outro"},
]

def dur(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).decode().strip())

async def main():
    parts, t = [], 0.6
    for i, p in enumerate(PHRASES):
        mp3 = os.path.join(OUT, f"f{i}.mp3")
        await edge_tts.Communicate(p["text"], VOICE, rate="+6%", pitch="-2Hz").save(mp3)
        wav = os.path.join(OUT, f"f{i}.wav")
        trim = ("silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                "apad=pad_dur=0.05")
        subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-af", trim, "-ar", "48000", "-ac", "1", wav])
        d = dur(wav)
        parts.append({**p, "start": round(t, 3), "end": round(t + d, 3), "wav": wav})
        t += d + GAP
    # silence-padded concat
    filt, inputs = [], []
    for i, p in enumerate(parts):
        inputs += ["-i", p["wav"]]
        filt.append(f"[{i}]adelay={int(p['start']*1000)}:all=1[a{i}]")
    mix = "".join(f"[a{i}]" for i in range(len(parts))) + f"amix=inputs={len(parts)}:normalize=0,apad=pad_dur=0.6[out]"
    subprocess.check_call(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(filt) + ";" + mix,
                           "-map", "[out]", "-t", str(round(t + 0.6, 2)), "-ar", "48000", os.path.join(OUT, "voz.wav")])
    total = round(t + 0.6, 2)
    json.dump({"voice": VOICE, "duration": total,
               "phrases": [{k: p[k] for k in ("text", "cue", "start", "end")} for p in parts]},
              open(os.path.join(OUT, "guion.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("total", total)

asyncio.run(main())
