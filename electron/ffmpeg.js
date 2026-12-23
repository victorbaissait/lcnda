'use strict';
/**
 * 🔄 Convertir, compresser (assets/js/app-convertir.js) : FFmpeg, s'il est DÉJÀ installé sur cet ordinateur.
 * L'application ne le livre jamais (brevets du H.264) : elle le cherche dans le PATH et aux endroits habituels
 * (Homebrew, MacPorts, winget, Chocolatey, Scoop, C:\ffmpeg\bin, /usr/bin…). La page ne donne ni chemin ni option :
 * seulement les octets d'une vidéo et quelques réglages bornés (hauteur, qualité, son, début, fin) ; les arguments
 * sont fixés ici et lancés sans shell, dans un dossier temporaire effacé après coup, avec une limite de temps.
 *   detect() → {found, version, path?}     toMp4(bytes, opts) → {ok, data: Uint8Array} | {ok: false, error}
 * Essai : tests/test-convertir.js (avec et sans FFmpeg).
 */
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EXE = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
const MAX_BYTES = 4 * 1024 * 1024 * 1024; // 4 Go
const TIMEOUT_MS = 60 * 60 * 1000; // 1 h

/** les dossiers où chercher (le PATH d'abord, puis les endroits habituels de chaque système) */
function candidates(env = process.env, platform = process.platform) {
  const sep = platform === 'win32' ? ';' : ':';
  const fromPath = String(env.PATH || env.Path || '').split(sep).filter(Boolean);
  const extra = platform === 'darwin' ? ['/opt/homebrew/bin', '/usr/local/bin', '/opt/local/bin', '/usr/bin']
    : platform === 'win32' ? ['C:\\ffmpeg\\bin', path.join(env.ProgramFiles || 'C:\\Program Files', 'ffmpeg', 'bin'), path.join(env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links'),
      path.join(env.ProgramData || 'C:\\ProgramData', 'chocolatey', 'bin'), path.join(env.USERPROFILE || '', 'scoop', 'shims')]
      : ['/usr/bin', '/usr/local/bin', '/snap/bin', '/var/lib/flatpak/exports/bin', path.join(env.HOME || '', '.local', 'bin')];
  return [...new Set([...fromPath, ...extra].filter(d => d && path.isAbsolute(d)))];
}

let cache = null;
/** cherche FFmpeg (gardé en mémoire ; again = chercher de nouveau, après une installation) */
async function detect({ again = false, dirs = null } = {}) {
  if (cache && !again && !dirs) return cache;
  for (const d of dirs || candidates()) {
    const file = path.join(d, EXE);
    try { const st = fs.statSync(file); if (!st.isFile()) continue; } catch (_) { continue; }
    const version = await new Promise(res => execFile(file, ['-hide_banner', '-version'], { timeout: 8000, windowsHide: true }, (err, out) => res(err ? '' : String(out).split('\n')[0].replace(/^ffmpeg version\s*/i, '').split(' ')[0].slice(0, 40))));
    if (!version) continue;
    const enc = await new Promise(res => execFile(file, ['-hide_banner', '-encoders'], { timeout: 8000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, out) => res(err ? '' : String(out))));
    const found = { found: true, version, path: file, h264: (/\b(libx264|h264_videotoolbox|h264_mf|h264_nvenc|h264_qsv|h264_amf)\b/.exec(enc) || [])[1] || '', aac: /\baac\b/.test(enc) };
    if (!dirs) cache = found;
    return found;
  }
  const none = { found: false, version: '' };
  if (!dirs) cache = none;
  return none;
}

/** les sortes de fichiers lues : des vidéos entières (pas de liste de lecture, qui ferait lire d'autres fichiers ou des adresses) */
const CONTAINERS = 'mov,mp4,matroska,webm,avi,ogg,mpeg,mpegts,mpegvideo,m4v,h264,hevc,av1,obu,ivf,asf,flv,mxf,dv,rm,nut,wtv,gif,apng,webp_pipe,mjpeg';
const num = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
/** les arguments, fixés ici : H.264 (libx264 ou l'encodeur de l'ordinateur) + AAC, « faststart » pour la lecture en ligne */
function mp4Args(inFile, outFile, o = {}, encoders = {}) {
  const height = [0, 1080, 720, 480, 360].includes(Number(o.height)) ? Number(o.height) : 0;
  const quality = num(o.quality, 1, 10, 5); // 1 très léger … 10 très fidèle
  const crf = String(Math.round(35 - (quality - 1) * 1.6)); // 35 … 20
  const akbps = [0, 48, 96, 128, 192].includes(Number(o.akbps)) ? Number(o.akbps) : 128;
  const start = num(o.start, 0, 86400, 0), end = num(o.end, 0, 86400, 0);
  const fps = [0, 30, 25, 24, 15, 10].includes(Number(o.fps)) ? Number(o.fps) : 0;
  const args = ['-hide_banner', '-nostdin', '-y'];
  if (start > 0) args.push('-ss', start.toFixed(3));
  args.push('-format_whitelist', CONTAINERS, '-i', inFile); // un vrai fichier vidéo : jamais une liste d'adresses déguisée
  if (end > start) args.push('-t', (end - start).toFixed(3));
  const vf = [];
  vf.push(height ? `scale=-2:'trunc(min(${height},ih)/2)*2'` : "scale='trunc(iw/2)*2':'trunc(ih/2)*2'"); // le H.264 veut une largeur et une hauteur paires
  vf.push('format=yuv420p');
  args.push('-vf', vf.join(','));
  if (fps) args.push('-r', String(fps));
  const h264 = encoders.h264 === undefined ? 'libx264' : String(encoders.h264 || '');
  if (!h264) throw new Error('Ce FFmpeg ne sait pas écrire de H.264.');
  if (h264 === 'libx264') args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', crf);
  else args.push('-c:v', h264, '-b:v', `${Math.round((height || 1080) * (height || 1080) * 16 / 9 * 30 * (0.04 + quality * 0.012) / 1000)}k`); // l'encodeur de l'ordinateur : un débit
  args.push('-movflags', '+faststart');
  if (akbps) args.push('-c:a', 'aac', '-b:a', `${akbps}k`); else args.push('-an');
  args.push('-map_metadata', '-1', outFile);
  return args;
}

const running = new Map(); // dossier temporaire → le FFmpeg qui y travaille
/** l'app se ferme pendant une conversion : FFmpeg s'arrête et la copie de la vidéo est effacée */
function stop() {
  for (const [dir, child] of running) {
    try { child.kill('SIGKILL'); } catch (_) {}
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch (_) {}
  }
  running.clear();
}

/** une vidéo → MP4 (H.264 + AAC). bytes : Uint8Array ; o : {ext, height, quality, akbps, start, end, fps} */
async function toMp4(bytes, o = {}) {
  const f = await detect();
  if (!f.found) return { ok: false, error: 'ffmpeg-absent' };
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (!data.length || data.length > MAX_BYTES) return { ok: false, error: 'Fichier vide ou trop gros.' };
  const inExt = /^(mp4|mov|webm|mkv|m4v|ogv|avi)$/.test(String(o.ext || '')) ? String(o.ext) : 'bin';
  let dir = '';
  try {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ffmpeg-'));
    const inFile = path.join(dir, `in.${inExt}`), outFile = path.join(dir, 'out.mp4');
    fs.writeFileSync(inFile, data);
    let args; try { args = mp4Args(inFile, outFile, o, f); } catch (e) { return { ok: false, error: e.message }; }
    const err = await new Promise(res => running.set(dir, execFile(f.path, args, { timeout: TIMEOUT_MS, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (e, _out, stderr) => res(e ? (String(stderr || '').trim().split('\n').slice(-2).join(' ') || e.message).slice(0, 400) : ''))));
    if (err) return { ok: false, error: err };
    return { ok: true, data: new Uint8Array(fs.readFileSync(outFile)) };
  } catch (e) { return { ok: false, error: e.message }; // disque plein, dossier temporaire illisible, résultat trop gros
  } finally {
    running.delete(dir);
    if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {} }
  }
}

module.exports = { detect, toMp4, stop, mp4Args, candidates };
