"""Build the referee's one-word call ("Fight!" / "Бой!") from the CC0 Nabu Casa voice datasets.

Usage: python3 scripts/build_referee_voices.py EN_WAV RU_WEBM   (needs ffmpeg with libopus)
  EN_WAV  = en_US-mike.zip   en-US/mike/wav/Harvard_L08_S04_0.wav
  RU_WEBM = ru_RU-dmitri.zip ru-RU/3000000001_3000000300_Chat/3000000130.webm
Source and licence: assets/audio/ATTRIBUTION.md. Hebrew has no voice on purpose.
"""
from pathlib import Path
import re,subprocess,sys,tempfile
OUT=Path(__file__).resolve().parent.parent/'assets/audio/approved'
# (start, end, speed) of each piece in the recording, in seconds: only the vowel is drawn out, the consonants keep their own length.
WORDS={'referee-fight-en-v2':(1,[(2.005,2.125,1.0),(2.120,2.335,0.7),(2.330,2.460,1.0)]),
       'referee-fight-ru-v2':(2,[(2.090,2.155,1.0),(2.150,2.420,0.6)])}
JOIN=0.005
SOUND=('highpass=f=110,equalizer=f=2600:t=q:w=1:g=4,acompressor=threshold=0.05:ratio=5:attack=2:release=60:makeup=4,'
       'volume=10dB,alimiter=limit=0.7:attack=1:release=30:level=0,apad=pad_dur=0.5,'
       'aecho=0.9:0.6:47|83|131|197:0.22|0.15|0.10|0.06')
def run(*args):return subprocess.run(['ffmpeg','-hide_banner','-y',*map(str,args)],check=True,capture_output=True,text=True).stderr
def main():
    for name,(arg,parts) in WORDS.items():
        graph=['[0:a]aformat=channel_layouts=mono,aresample=48000,asplit='+str(len(parts))+''.join(f'[s{i}]' for i in range(len(parts)))]
        for i,(a,b,speed) in enumerate(parts):
            graph.append(f'[s{i}]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS'+(f',atempo={speed:.2f}' if speed!=1 else '')+f'[p{i}]')
        last='p0'
        for i in range(1,len(parts)):
            graph.append(f'[{last}][p{i}]acrossfade=d={JOIN:.3f}:c1=tri:c2=tri[j{i}]');last=f'j{i}'
        length=sum((b-a)/s for a,b,s in parts)-JOIN*(len(parts)-1)
        graph.append(f'[{last}]afade=t=in:d=0.008,afade=t=out:st={length-.03:.3f}:d=0.030,{SOUND},atrim=0:{length+.34:.3f},afade=t=out:st={length+.18:.3f}:d=0.160[o]')
        with tempfile.TemporaryDirectory() as tmp:
            raw=Path(tmp)/'raw.wav';wav=Path(sys.argv[3] if len(sys.argv)>3 else tmp)/(name+'.wav')
            run('-i',sys.argv[arg],'-filter_complex',';'.join(graph),'-map','[o]','-ar',48000,'-ac',1,'-c:a','pcm_f32le',raw)
            peak=float(re.search(r'max_volume: (-?[\d.]+) dB',run('-i',raw,'-af','volumedetect','-f','null','-')).group(1))
            run('-i',raw,'-af',f'volume={-.5-peak:.2f}dB','-c:a','pcm_s16le',wav)
            run('-i',wav,'-map_metadata',-1,'-c:a','libopus','-b:a','48k','-application','audio',OUT/(name+'.opus'))
            run('-i',wav,'-map_metadata',-1,'-c:a','aac','-b:a','96k','-movflags','+faststart',OUT/(name+'.m4a'))
main()
