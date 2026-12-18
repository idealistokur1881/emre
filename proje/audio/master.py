# §1/§10 MASTER — I = -14 LUFS, TP <= -1 dBTP, 48 kHz stereo.
import os, re, json, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
SRC = sys.argv[1] if len(sys.argv) > 1 else 'premaster.wav'
DST = sys.argv[2] if len(sys.argv) > 2 else 'master.wav'
LN = 'loudnorm=I=-14:TP=-1.0:LRA=11'

p1 = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', SRC,
                     '-af', LN + ':print_format=json', '-f', 'null', '-'],
                    capture_output=True, text=True)
m = re.findall(r'\{[^{}]*"input_i"[\s\S]*?\}', p1.stderr)
d = json.loads(m[-1])
print('ölçüm:', {k: d[k] for k in ('input_i', 'input_tp', 'input_lra', 'input_thresh')})
f2 = (f"{LN}:measured_I={d['input_i']}:measured_TP={d['input_tp']}"
      f":measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}"
      f":offset={d['target_offset']}:linear=true:print_format=summary")
subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-y', '-i', SRC, '-af', f2,
                '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', DST], check=True,
               capture_output=True)
p3 = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', DST,
                     '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                    capture_output=True, text=True)
tail = p3.stderr[p3.stderr.rfind('Summary'):]
print(tail.strip())
