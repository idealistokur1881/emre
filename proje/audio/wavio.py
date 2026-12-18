# ffmpeg üzerinden f32 wav oku/yaz + yardımcılar (numpy ile DSP)
import subprocess, numpy as np, os, json

SR = 48000

def read(path, sr=SR, ch=1):
    out = subprocess.run(['ffmpeg','-v','error','-i',path,'-f','f32le','-ac',str(ch),'-ar',str(sr),'-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(out, dtype='<f4').astype(np.float64)
    return a.reshape(-1, ch) if ch > 1 else a

def write(path, data, sr=SR):
    a = np.asarray(data, dtype=np.float32)
    ch = 1 if a.ndim == 1 else a.shape[1]
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac',str(ch),'-ar',str(sr),'-i','-',
                    '-c:a','pcm_f32le', path], input=a.tobytes(), check=True)

def ffx(path_in, filt, path_out, sr=SR):
    """ffmpeg filtre zinciri uygula"""
    subprocess.run(['ffmpeg','-v','error','-y','-i',path_in,'-af',filt,'-ar',str(sr),'-ac','1',
                    '-c:a','pcm_f32le',path_out], check=True)

def pitch_keep_len(x, semitones, sr=SR, tmpdir='/tmp/claude-0/s/965220535851/scratchpad'):
    """Süreyi koruyarak perde kaydır (ffmpeg asetrate+atempo)."""
    r = 2.0 ** (semitones / 12.0)
    a = os.path.join(tmpdir, 'p_in.wav'); b = os.path.join(tmpdir, 'p_out.wav')
    write(a, x, sr)
    # atempo 0.5..100 aralığında; gerekirse zincirle
    t = r
    chain = []
    while t > 2.0: chain.append('atempo=2.0'); t /= 2.0
    while t < 0.5: chain.append('atempo=0.5'); t *= 2.0
    chain.append(f'atempo={t:.6f}')
    filt = f'asetrate={int(sr/r)},aresample={sr},' + ','.join(chain)
    ffx(a, filt, b, sr)
    return read(b, sr)

def rms_env(x, fps=30, sr=SR, win=None):
    """30 fps RMS zarfı (0..1'e normalize edilmiş değil, ham RMS)."""
    hop = sr / fps
    n = int(np.ceil(len(x) / hop))
    w = int(win or hop * 1.6)
    out = np.zeros(n)
    for i in range(n):
        c = int(i * hop)
        s = max(0, c - w // 2); e = min(len(x), c + w // 2)
        if e > s: out[i] = float(np.sqrt(np.mean(x[s:e] ** 2)))
    return out

def speech_bounds(x, sr=SR, thr_db=-38):
    e = rms_env(x, 100, sr)
    if e.max() <= 0: return 0.0, len(x)/sr
    db = 20 * np.log10(np.maximum(e, 1e-9) / e.max())
    idx = np.where(db > thr_db)[0]
    if len(idx) == 0: return 0.0, len(x)/sr
    return idx[0] / 100.0, (idx[-1] + 1) / 100.0

def db(x): return 10 ** (x / 20.0)
