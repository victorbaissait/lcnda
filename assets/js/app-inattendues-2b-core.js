/* LCNDA — Idées inattendues, suite (11 à 20) : les calculs, sans écran (navigateur et Node, pour les essais).
 * Maquette VALIDÉE : docs/design/idees-inattendues-2.html (groupes « Sur le terrain » et « Fêtes et jeux »).
 *  - 🎼 Noter un air fredonné : hauteur du son par YIN (autocorrélation normalisée cumulée), SUR CET ORDINATEUR ; notes (demi-tons),
 *    rythme mis sur une grille (double croche), partition simple en SVG (aucune police : les signes sont des tracés), export MusicXML
 *    (format ouvert) et MIDI (fichier standard, type 0).
 *  - 🏷️ Étiquettes des archives : le texte du code QR d'une boîte (le lien vers l'app, ou la liste du contenu DANS le code).
 *  - 🧭 Jeu de piste : codes des étapes (vérifiés hors ligne), distance entre deux points (GPS).
 *  - 🗺️ Balade avec la carte ancienne : la position (latitude, longitude) placée sur l'image calée de la carte (transformation affine).
 *  - 🌐 Visite à 360° : direction (lacet, tangage) ↔ point de l'image équirectangulaire.
 *  - 🌳 Arbre en 3D : la place de chaque personne (générations en étages, branches en éventail).
 *  - 📰 Ce jour-là : la fenêtre de dates et les liens ↗ faits par les constructeurs d'adresses de l'app (app-sources-ouvertes-core.js).
 *  - 📽️ Cousinade : les présents par branche.
 * API : window.LCNDA_I2B_CORE (navigateur) ; module.exports (Node). Essai : tests/test-inattendues-2b.js */
(function (root, factory) {
    'use strict';
    const m = factory();
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_I2B_CORE = m;
})(typeof window !== 'undefined' ? window : null, () => {
    'use strict';

    /* ═════════ 🎼 la hauteur du son (YIN) ═════════ */
    /** une trame → {f (Hz, 0 = pas de note), conf (0–1)} */
    function yin(buf, sr, {threshold = 0.15, fmin = 70, fmax = 2400} = {}) {
        const N = buf.length, maxTau = Math.min(Math.floor(sr / fmin), Math.floor(N / 2)), minTau = Math.max(2, Math.floor(sr / fmax));
        if (maxTau <= minTau + 2) return {f: 0, conf: 0};
        const W = N - maxTau, d = new Float64Array(maxTau + 2);
        for (let tau = 1; tau <= maxTau + 1 && tau < N - W; tau++) { let s = 0; for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; s += x * x; } d[tau] = s; }
        let run = 0; d[0] = 1;
        for (let tau = 1; tau <= maxTau + 1; tau++) { run += d[tau]; d[tau] = run > 0 ? d[tau] * tau / run : 1; }
        let tau = -1;
        for (let t = minTau; t <= maxTau; t++) { if (d[t] < threshold) { while (t + 1 <= maxTau && d[t + 1] < d[t]) t++; tau = t; break; } }
        if (tau < 0) return {f: 0, conf: 0};
        const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a + c - 2 * b, shift = den > 0 ? 0.5 * (a - c) / den : 0;
        const tt = tau + Math.max(-1, Math.min(1, shift));
        return {f: sr / tt, conf: Math.max(0, Math.min(1, 1 - b))};
    }
    /** ramener le son à une fréquence plus basse (moyenne sur chaque pas : un filtre simple contre le repliement) */
    function resample(x, srIn, srOut) {
        if (srIn <= srOut) return {data: Float32Array.from(x), sr: srIn};
        const r = srIn / srOut, n = Math.floor(x.length / r), out = new Float32Array(n);
        for (let i = 0; i < n; i++) { const a = Math.floor(i * r), b = Math.min(x.length, Math.floor((i + 1) * r)); let s = 0; for (let j = a; j < b; j++) s += x[j]; out[i] = b > a ? s / (b - a) : 0; }
        return {data: out, sr: srIn / r};
    }
    /** le son entier → [{t (s), f (Hz), conf, rms}] ; 11 025 Hz suffisent pour une voix ou un sifflement */
    function pitchTrack(samples, sr, {frame = 1024, hop = 256, target = 11025, fmin = 70, fmax = 2400} = {}) {
        const {data, sr: s2} = resample(samples, sr, target), out = [];
        let peak = 0; for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
        const buf = new Float32Array(frame);
        for (let i = 0; i + frame <= data.length; i += hop) {
            let e = 0; for (let j = 0; j < frame; j++) { const v = data[i + j]; buf[j] = v; e += v * v; }
            const rms = Math.sqrt(e / frame), loud = rms > Math.max(0.004, peak * 0.06);
            const y = loud ? yin(buf, s2, {fmin, fmax}) : {f: 0, conf: 0};
            out.push({t: (i + frame / 2) / s2, f: y.f, conf: y.conf, rms});
        }
        return out;
    }
    const f2m = f => 69 + 12 * Math.log2(f / 440);
    const m2f = m => 440 * 2 ** ((m - 69) / 12);
    const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
    /** les trames → notes [{midi, start, dur}] (une note = la même hauteur, au demi-ton près, au moins minDur secondes) */
    function segment(track, {minDur = 0.09, minConf = 0.5, transpose = 0} = {}) {
        if (!track.length) return [];
        const step = track.length > 1 ? track[1].t - track[0].t : 0.023;
        const raw = track.map(x => (x.f > 0 && x.conf >= minConf ? f2m(x.f) : NaN));
        const sm = raw.map((v, i) => { if (Number.isNaN(v)) return NaN; const w = raw.slice(Math.max(0, i - 2), i + 3).filter(x => !Number.isNaN(x)); return w.length >= 2 ? median(w) : v; });
        const notes = [], fd = 2 * track[0].t; let cur = null, pend = null, quiet = true;
        const close = () => { if (cur) { const dur = cur.n * step; if (dur >= minDur) notes.push({midi: Math.round(median(cur.vals)) + transpose, start: cur.t0, dur}); } cur = null; };
        sm.forEach((v, i) => {
            const t = track[i].t - step / 2;
            if (Number.isNaN(v)) { pend = null; close(); quiet = true; return; }
            const r = Math.round(v);
            // après un silence, la trame qui entend la note l'a à peine commencée : le début est un peu plus tard (au tout début du son : 0)
            if (!cur) { cur = {r, t0: i === 0 ? 0 : quiet ? track[i].t + 0.3 * fd : t, n: 1, vals: [v]}; quiet = false; return; }
            if (r === cur.r || Math.abs(v - cur.r) < 0.62) { cur.n++; cur.vals.push(v); pend = null; return; }
            // un changement compte s'il tient deux trames (sinon : un glissement de la voix)
            if (pend && pend.r === r) { pend.n++; pend.vals.push(v); if (pend.n >= 2) { cur.n -= pend.n - 1; close(); cur = {r, t0: pend.t0, n: pend.n, vals: pend.vals}; pend = null; } }
            else { pend = {r, t0: t, n: 1, vals: [v]}; cur.n++; }
        });
        close();
        return notes;
    }
    /** le battement (s) : la durée qui revient le plus entre deux débuts de note (ramenée entre 0,3 et 1,2 s) */
    function guessBeat(notes) {
        const ioi = []; for (let i = 1; i < notes.length; i++) ioi.push(notes[i].start - notes[i - 1].start);
        let b = ioi.length ? median(ioi.filter(x => x > 0.06)) : 0.5; if (!(b > 0)) b = 0.5;
        while (b < 0.3) b *= 2; while (b > 1.2) b /= 2;
        // affiner : le pas de grille (±12 %) où tombent le mieux les attaques (la médiane seule se trompe de quelques %)
        // (phase libre : une attaque détectée un peu tard partout ne fausse pas le pas)
        const on = notes.map(n => n.start - notes[0].start);
        if (on.length >= 4) { let best = b, bestR = -1;
            for (let f = 0.88; f <= 1.12001; f += 0.0025) { const u = b * f / 4; let c = 0, s = 0; on.forEach(x => { const a = 2 * Math.PI * x / u; c += Math.cos(a); s += Math.sin(a); }); const R = Math.hypot(c, s) / on.length - Math.abs(f - 1) * 0.05; if (R > bestR) { bestR = R; best = b * f; } }
            b = best; }
        return b;
    }
    /** notes → partition {bpm, beats, notes: [{m (midi, null = silence), d (en doubles croches)}]} */
    function quantize(notes, {bpm = 0, beats = 4} = {}) {
        const beat = bpm > 0 ? 60 / bpm : guessBeat(notes), unit = beat / 4, out = [];
        if (!notes.length) return {bpm: Math.round(60 / beat), beats, notes: out};
        const t0 = notes[0].start; let pos = 0;
        notes.forEach((n, i) => {
            const on = Math.round((n.start - t0) / unit), endOwn = Math.round((n.start + n.dur - t0) / unit), next = i + 1 < notes.length ? Math.round((notes[i + 1].start - t0) / unit) : null;
            if (on > pos) { if (on - pos >= 2) out.push({m: null, d: on - pos}); else if (out.length) out[out.length - 1].d += on - pos; pos = on; }
            let end = next != null && next - endOwn < 2 ? next : endOwn; if (end <= on) end = on + 1;
            if (next != null && end > next) end = Math.max(on + 1, next);
            out.push({m: n.midi, d: end - on}); pos = end;
        });
        return {bpm: Math.round(60 / beat), beats, notes: out};
    }
    /** tout d'un coup : son → partition */
    function transcribe(samples, sr, o = {}) { const tr = pitchTrack(samples, sr, o), ns = segment(tr, o); return {track: tr, notes: ns, score: quantize(ns, o)}; }

    /* ═════════ noms des notes ═════════ */
    const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const FR = ['do', 'do♯', 'ré', 'ré♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'];
    const LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], ALTER = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
    const octave = m => Math.floor(m / 12) - 1;
    const noteName = m => (m == null ? '—' : `${SHARP[((m % 12) + 12) % 12]}${octave(m)}`);
    const noteNameFr = m => (m == null ? '—' : `${FR[((m % 12) + 12) % 12]}${octave(m)}`);
    /** la ligne de la portée : 0 = do0 ; mi4 = 30 */
    const diatonic = m => octave(m) * 7 + LETTER[((m % 12) + 12) % 12];

    /* ═════════ partition : texte compact (pour la base) ═════════ */
    const toText = sc => (sc.notes || []).map(n => `${n.m == null ? 'r' : n.m}:${n.d}`).join(' ');
    const fromText = s => String(s || '').trim().split(/\s+/).filter(Boolean).map(x => { const [a, b] = x.split(':'); const d = Math.max(1, Math.min(64, Math.round(Number(b) || 4))); return a === 'r' ? {m: null, d} : {m: Math.max(21, Math.min(108, Math.round(Number(a)) || 60)), d}; }).slice(0, 2000);

    /* ═════════ découper en durées qui s'écrivent (16 = ronde, 12 = blanche pointée…) ═════════ */
    const WRITABLE = [16, 12, 8, 6, 4, 3, 2, 1];
    const TYPE = {16: ['whole', 0], 12: ['half', 1], 8: ['half', 0], 6: ['quarter', 1], 4: ['quarter', 0], 3: ['eighth', 1], 2: ['eighth', 0], 1: ['16th', 0]};
    function pieces(d) { const out = []; let r = d; while (r > 0) { const w = WRITABLE.find(x => x <= r); out.push(w); r -= w; } return out; }
    /** la partition en mesures : [[{m, d, tieStart, tieStop}]] (une note qui passe la barre est coupée et liée) */
    function measures(sc) {
        const per = (sc.beats || 4) * 4, out = [[]]; let room = per;
        (sc.notes || []).forEach(n => {
            let left = n.d, first = true;
            while (left > 0) {
                if (room === 0) { out.push([]); room = per; }
                const take = Math.min(left, room), ps = pieces(take);
                ps.forEach((p, k) => out[out.length - 1].push({m: n.m, d: p, tieStop: n.m != null && !(first && k === 0), tieStart: n.m != null && (left - take > 0 || k < ps.length - 1)}));
                first = false; left -= take; room -= take;
            }
        });
        return out;
    }
    const xesc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    /** MusicXML 3.1 (partwise) : un format ouvert, lu par les logiciels de partition */
    function musicXml(sc, {title = 'Air', composer = ''} = {}) {
        const ms = measures(sc), L = [];
        L.push('<?xml version="1.0" encoding="UTF-8" standalone="no"?>');
        L.push('<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">');
        L.push('<score-partwise version="3.1">');
        L.push(`  <work><work-title>${xesc(title)}</work-title></work>`);
        L.push(`  <identification>${composer ? `<creator type="composer">${xesc(composer)}</creator>` : ''}<encoding><software>LCNDA</software></encoding></identification>`);
        L.push('  <part-list><score-part id="P1"><part-name>Voix</part-name></score-part></part-list>');
        L.push('  <part id="P1">');
        ms.forEach((mz, i) => {
            L.push(`    <measure number="${i + 1}">`);
            if (i === 0) L.push(`      <attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>${sc.beats || 4}</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>`,
                `      <direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(sc.bpm || 90)}</per-minute></metronome></direction-type><sound tempo="${Math.round(sc.bpm || 90)}"/></direction>`);
            mz.forEach(n => {
                const [type, dot] = TYPE[n.d];
                if (n.m == null) { L.push(`      <note><rest/><duration>${n.d}</duration><type>${type}</type>${dot ? '<dot/>' : ''}</note>`); return; }
                const pc = ((n.m % 12) + 12) % 12, step = 'CDEFGAB'[LETTER[pc]], alter = ALTER[pc];
                L.push(`      <note><pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${octave(n.m)}</octave></pitch><duration>${n.d}</duration>${n.tieStop ? '<tie type="stop"/>' : ''}${n.tieStart ? '<tie type="start"/>' : ''}<type>${type}</type>${dot ? '<dot/>' : ''}${alter ? '<accidental>sharp</accidental>' : ''}${n.tieStart || n.tieStop ? `<notations>${n.tieStop ? '<tied type="stop"/>' : ''}${n.tieStart ? '<tied type="start"/>' : ''}</notations>` : ''}</note>`);
            });
            if (i === ms.length - 1) L.push('      <barline location="right"><bar-style>light-heavy</bar-style></barline>');
            L.push('    </measure>');
        });
        L.push('  </part>', '</score-partwise>');
        return L.join('\n');
    }
    /** MIDI (fichier standard, type 0, 480 tics la noire) → Uint8Array */
    function midiFile(sc, {program = 0, velocity = 80} = {}) {
        const vlq = v => { const b = [v & 0x7f]; v >>= 7; while (v > 0) { b.unshift((v & 0x7f) | 0x80); v >>= 7; } return b; };
        const tr = [], tempo = Math.round(60000000 / Math.max(20, Math.min(300, sc.bpm || 90)));
        tr.push(0, 0xFF, 0x51, 0x03, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255);
        tr.push(0, 0xFF, 0x58, 0x04, sc.beats || 4, 2, 24, 8);
        tr.push(0, 0xC0, program & 127);
        let wait = 0;
        (sc.notes || []).forEach(n => { const ticks = n.d * 120; if (n.m == null) { wait += ticks; return; } tr.push(...vlq(wait), 0x90, n.m & 127, velocity & 127, ...vlq(ticks), 0x80, n.m & 127, 0); wait = 0; });
        tr.push(...vlq(wait), 0xFF, 0x2F, 0x00);
        const head = [0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xE0], len = tr.length;
        return Uint8Array.from([...head, 0x4D, 0x54, 0x72, 0x6B, (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255, ...tr]);
    }
    /** relire un fichier MIDI fait ici (essais) → {ppq, tempo, notes: [{m, on, off}]} */
    function readMidi(bytes) {
        const b = bytes, s4 = i => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]), u32 = i => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
        if (s4(0) !== 'MThd') throw new Error('MThd'); const ppq = (b[12] << 8) | b[13]; let i = 14; if (s4(i) !== 'MTrk') throw new Error('MTrk'); const end = i + 8 + u32(i + 4); i += 8;
        let t = 0, tempo = 0; const on = new Map(), notes = [];
        const vlq = () => { let v = 0, c; do { c = b[i++]; v = (v << 7) | (c & 0x7f); } while (c & 0x80); return v; };
        while (i < end) { t += vlq(); const st = b[i++];
            if (st === 0xFF) { const ty = b[i++], l = vlq(); if (ty === 0x51) tempo = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2]; i += l; if (ty === 0x2F) break; continue; }
            const hi = st & 0xF0; if (hi === 0x90) { const m = b[i++], v = b[i++]; if (v) on.set(m, t); else { notes.push({m, on: on.get(m), off: t}); on.delete(m); } }
            else if (hi === 0x80) { const m = b[i++]; i++; notes.push({m, on: on.get(m), off: t}); on.delete(m); } else if (hi === 0xC0) i++; else i += 2; }
        return {ppq, tempo, notes};
    }

    /* ═════════ la partition dessinée (SVG, sans police) ═════════ */
    const SHARP_PATH = (x, y) => `M${x - 2} ${y - 6}v12M${x + 2} ${y - 7}v12M${x - 4.5} ${y - 1.5}l9 -2.5M${x - 4.5} ${y + 3.5}l9 -2.5`;
    /** une clé de sol simplifiée (un tracé, sans police) */
    const CLEF = (x, top, s) => { const y = v => top + v * s; return `<path d="M${x + 6} ${y(5.2)}C${x + 1} ${y(5.4)} ${x + 1} ${y(4.6)} ${x + 5} ${y(4.5)}M${x + 7} ${y(5.5)}L${x + 9} ${y(-1)}C${x + 10} ${y(-2.2)} ${x + 13} ${y(-1.4)} ${x + 11} ${y(0.4)}C${x + 7} ${y(2)} ${x + 1} ${y(3)} ${x + 2} ${y(4.6)}C${x + 3} ${y(5.6)} ${x + 12} ${y(5.4)} ${x + 12} ${y(3.6)}C${x + 12} ${y(2.6)} ${x + 7} ${y(2.4)} ${x + 6} ${y(3.6)}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`; };
    /** sc → SVG (texte) ; sel : le numéro de la note choisie (surlignée) ; une note a data-n="i" (pour la choisir au clic) */
    function scoreSvg(sc, {width = 760, sel = -1, ink = '#111111', accent = '#055dff', title = ''} = {}) {
        const s = 8, per = (sc.beats || 4) * 4, notes = sc.notes || [], unitW = 9, minW = 22, lineH = 11 * s, left = 34, right = width - 10;
        const parts = []; let x = left + 22, row = 0, head = title ? 30 : 8, used = 0;
        const top = r => head + r * lineH + 3 * s;
        const staff = r => { let o = ''; for (let k = 0; k < 5; k++) o += `<line x1="6" x2="${right}" y1="${top(r) + k * s}" y2="${top(r) + k * s}" stroke="${ink}" stroke-width="1"/>`; return o + `<g style="color:${ink}">${CLEF(8, top(r), s)}</g>`; };
        parts.push(staff(0));
        parts.push(`<text x="${left + 4}" y="${top(0) + 2 * s - 1}" font-size="15" font-weight="700" font-family="serif" fill="${ink}">${sc.beats || 4}</text><text x="${left + 4}" y="${top(0) + 4 * s - 1}" font-size="15" font-weight="700" font-family="serif" fill="${ink}">4</text>`);
        let n0 = 0;
        notes.forEach((n, i) => {
            const w = Math.max(minW, n.d * unitW + (n.m != null && ALTER[((n.m % 12) + 12) % 12] ? 8 : 0));
            if (x + w > right - 4) { row++; x = left; parts.push(staff(row)); }
            const T0 = top(row), color = i === sel ? accent : ink, cx = x + (n.m != null && ALTER[((n.m % 12) + 12) % 12] ? 10 : 6);
            let g = `<g data-n="${i}" class="i2b-note${i === sel ? ' is-sel' : ''}" fill="${color}" stroke="${color}">`;
            g += `<rect x="${x - 2}" y="${T0 - 3 * s}" width="${w}" height="${10 * s}" fill="transparent" stroke="none"/>`;
            if (n.m == null) {
                const yM = T0 + 2 * s;
                if (n.d >= 16) g += `<rect x="${cx - 5}" y="${T0 + s}" width="10" height="${s / 2}" stroke="none"/>`;
                else if (n.d >= 8) g += `<rect x="${cx - 5}" y="${T0 + 1.5 * s}" width="10" height="${s / 2}" stroke="none"/>`;
                else if (n.d >= 4) g += `<path d="M${cx - 2} ${yM - 9}l5 6l-4 4l5 6" fill="none" stroke-width="2"/>`;
                else g += `<circle cx="${cx - 2}" cy="${yM - 3}" r="2.2" stroke="none"/><path d="M${cx - 2} ${yM - 3}q4 1 5 -2l-4 ${n.d === 1 ? 14 : 10}" fill="none" stroke-width="1.4"/>`;
                if ([3, 6, 12].includes(n.d)) g += `<circle cx="${cx + 7}" cy="${yM - 4}" r="1.6" stroke="none"/>`;
            } else {
                const st = diatonic(n.m) - 30, y = T0 + 4 * s - st * s / 2, alter = ALTER[((n.m % 12) + 12) % 12];
                for (let k = -2; k >= st; k -= 2) { const ly = T0 + 4 * s - k * s / 2; g += `<line x1="${cx - 8}" x2="${cx + 8}" y1="${ly}" y2="${ly}" stroke-width="1"/>`; }
                for (let k = 10; k <= st; k += 2) { const ly = T0 + 4 * s - k * s / 2; g += `<line x1="${cx - 8}" x2="${cx + 8}" y1="${ly}" y2="${ly}" stroke-width="1"/>`; }
                if (alter) g += `<path d="${SHARP_PATH(cx - 11, y)}" fill="none" stroke-width="1.2"/>`;
                const open = n.d >= 8;
                g += `<ellipse cx="${cx}" cy="${y}" rx="5" ry="3.6" transform="rotate(-20 ${cx} ${y})" ${open ? 'fill="none" stroke-width="1.6"' : 'stroke="none"'}/>`;
                if (n.d < 16) { const up = st < 4, sx = up ? cx + 4.6 : cx - 4.6, sy = up ? y - 3.5 * s : y + 3.5 * s; g += `<line x1="${sx}" x2="${sx}" y1="${y}" y2="${sy}" stroke-width="1.3"/>`;
                    const flags = n.d <= 1 ? 2 : n.d <= 3 ? 1 : 0; for (let f = 0; f < flags; f++) { const fy = sy + (up ? f * 6 : -f * 6); g += `<path d="M${sx} ${fy}q6 ${up ? 5 : -5} 5 ${up ? 12 : -12}" fill="none" stroke-width="1.6"/>`; } }
                if ([3, 6, 12].includes(n.d)) g += `<circle cx="${cx + 9}" cy="${st % 2 ? y : y - s / 2}" r="1.7" stroke="none"/>`;
            }
            g += '</g>'; parts.push(g);
            x += w; used += n.d;
            if (used % per === 0 && i < notes.length - 1) { parts.push(`<line x1="${x - 3}" x2="${x - 3}" y1="${top(row)}" y2="${top(row) + 4 * s}" stroke="${ink}" stroke-width="1"/>`); x += 4; }
            n0 = i;
        });
        void n0;
        parts.push(`<line x1="${x - 1}" x2="${x - 1}" y1="${top(row)}" y2="${top(row) + 4 * s}" stroke="${ink}" stroke-width="1"/><line x1="${x + 2}" x2="${x + 2}" y1="${top(row)}" y2="${top(row) + 4 * s}" stroke="${ink}" stroke-width="3"/>`);
        const h = head + (row + 1) * lineH + 2 * s;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${h}" width="${width}" height="${h}" role="img">${title ? `<text x="${width / 2}" y="20" text-anchor="middle" font-size="16" font-weight="700" font-family="serif" fill="${ink}">${xesc(title)}</text>` : ''}${parts.join('')}</svg>`;
    }

    /* ═════════ 🏷️ Étiquettes des archives ═════════ */
    const utf8Len = s => (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : Buffer.byteLength(s, 'utf8'));
    /** le texte du code d'une boîte : mode « app » (l'adresse de l'app, la boîte en paramètre) ou « texte » (la liste dans le code) */
    function boxPayload({name, items = [], base = '', mode = 'app', max = 600} = {}) {
        const nm = String(name || '').trim().slice(0, 120) || '?';
        if (mode === 'app') { const b = String(base || '').replace(/#.*$/, ''); return {text: `${b}#tresors/etiquettes-archives?boite=${encodeURIComponent(nm)}`, cut: 0}; }
        const lines = [`📦 ${nm}`]; let cut = 0;
        for (let i = 0; i < items.length; i++) {
            const l = `• ${String(items[i]).replace(/\s+/g, ' ').trim().slice(0, 90)}`, tail = items.length - i - 1;
            const probe = [...lines, l, tail ? `… (+${tail})` : ''].filter(Boolean).join('\n');
            if (utf8Len(probe) > max) { cut = items.length - i; lines.push(`… (+${cut})`); break; }
            lines.push(l);
        }
        return {text: lines.join('\n'), cut};
    }
    /** le nom de la boîte lu dans un code (adresse de l'app) → nom ou '' */
    function boxFromText(text) { const m = String(text || '').match(/#tresors\/etiquettes-archives\?boite=([^&#\s]+)/); if (!m) return ''; try { return decodeURIComponent(m[1]); } catch (_) { return ''; } }
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
    /** les boîtes : les papiers rangés (storage_location) et les objets (location_text), regroupés par endroit */
    function boxes(papers = [], objects = []) {
        const by = new Map();
        const put = (where, it) => { const w = String(where || '').trim(); if (!w) return; const k = fold(w); if (!by.has(k)) by.set(k, {name: w, papers: [], objects: [], people: new Map()}); const b = by.get(k); (it.kind === 'paper' ? b.papers : b.objects).push(it); (it.people || []).forEach(p => b.people.set(p.id, p)); };
        papers.forEach(p => put(p.storage_location, {kind: 'paper', id: p.id, title: p.title ? (p.class_number ? `${p.title} (${p.class_number})` : p.title) : String(p.class_number || ''), people: p.people || []}));
        objects.forEach(o => put(o.location_text, {kind: 'object', id: o.id, title: o.title || '', people: o.people || (o.holder_person ? [o.holder_person] : [])}));
        return [...by.values()].map(b => ({...b, people: [...b.people.values()]})).sort((a, b) => a.name.localeCompare(b.name, 'fr', {numeric: true}));
    }

    /* ═════════ 🧭 Jeu de piste ═════════ */
    const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
    const B32 = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    /** le code d'une étape (à imprimer en QR et en clair) : 6 signes, faciles à recopier */
    function stepCode(trailId, k, seed) { let h = hash(`${trailId}|${k}|${seed}`), out = ''; for (let i = 0; i < 6; i++) { out += B32[h % B32.length]; h = (Math.floor(h / B32.length) ^ hash(out + i)) >>> 0; } return out; }
    const stepPayload = (trailId, k, seed) => `LCNDA-PISTE ${trailId}-${k + 1} ${stepCode(trailId, k, seed)}`;
    /** un code lu (QR ou tapé) correspond-il à l'étape k ? */
    function stepMatch(text, trailId, k, seed) { const c = stepCode(trailId, k, seed), t = String(text || '').toUpperCase().replace(/[^A-Z0-9 -]/g, ''); return t.includes(c) || t.replace(/[\s-]/g, '') === c; }
    /** la distance entre deux points (m), formule de haversine */
    function dist(a, b, c, d) { const R = 6371000, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(x))); }

    /* ═════════ 🗺️ carte ancienne : monde (Web Mercator, zoom 0) ↔ image ═════════ */
    const lngToX = lng => (lng + 180) / 360 * 256;
    const latToY = lat => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256; };
    const applyT = (t, u, v) => [t[0] * u + t[2] * v + t[4], t[1] * u + t[3] * v + t[5]];
    /** monde → image : l'inverse de la transformation affine t = [a, b, c, d, e, f] */
    function invertT(t, x, y) { const det = t[0] * t[3] - t[1] * t[2]; if (!det) return null; const dx = x - t[4], dy = y - t[5]; return [(t[3] * dx - t[2] * dy) / det, (-t[1] * dx + t[0] * dy) / det]; }
    /** une position → le point de l'image de la carte (pixels), ou null */
    const onOldMap = (t, lat, lng) => (t && Number.isFinite(lat) && Number.isFinite(lng) ? invertT(t, lngToX(lng), latToY(lat)) : null);

    /* ═════════ 🌐 photo sphérique ═════════ */
    /** lacet (−180…180, 0 = centre de l'image) et tangage (−90…90) → point de l'image (0–1) */
    const dirToUv = (yaw, pitch) => [((yaw / 360 + 0.5) % 1 + 1) % 1, Math.max(0, Math.min(1, 0.5 - pitch / 180))];
    const uvToDir = (u, v) => [(u - 0.5) * 360, (0.5 - v) * 180];
    /** une direction → vecteur 3D (rayon r) dans le repère de la sphère vue de l'intérieur */
    const dirToXyz = (yaw, pitch, r = 1) => { const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180; return [r * Math.cos(p) * Math.sin(y), r * Math.sin(p), -r * Math.cos(p) * Math.cos(y)]; };

    /* ═════════ 🌳 arbre en 3D : les places ═════════ */
    /** people : Map id → {father, mother}, kids : Map id → [ids] ; mode « up » (ancêtres) ou « down » (descendants) → [{id, gen, x, y, z, parent}] */
    function layout3d(byId, kids, rootId, {mode = 'up', maxGen = 8, gap = 6, max = 600} = {}) {
        const out = [{id: rootId, gen: 0, x: 0, y: 0, z: 0, parent: null, a0: 0, a1: Math.PI * 2}], seen = new Set([rootId]);
        let cur = out.slice();
        for (let g = 1; g <= maxGen && cur.length && out.length < max; g++) {
            const nx = [];
            cur.forEach(n => {
                const p = byId.get(n.id), list = mode === 'up' ? [p?.father, p?.mother].filter(Boolean) : [...new Set(kids.get(n.id) || [])];
                const fresh = list.filter(id => byId.has(id) && !seen.has(id)); if (!fresh.length) return;
                const span = (n.a1 - n.a0) / fresh.length;
                fresh.forEach((id, k) => { if (out.length >= max) return; seen.add(id); const a0 = n.a0 + k * span, a1 = a0 + span, a = (a0 + a1) / 2, r = g * gap;
                    const q = {id, gen: g, x: r * Math.cos(a), y: (mode === 'up' ? 1 : -1) * g * gap * 0.8, z: r * Math.sin(a), parent: n.id, a0, a1}; out.push(q); nx.push(q); });
            });
            cur = nx;
        }
        return out;
    }

    /* ═════════ 📰 Ce jour-là : la fenêtre de dates et les liens ↗ ═════════ */
    const pad = n => String(n).padStart(2, '0');
    /** date ISO (AAAA-MM-JJ, ou AAAA) et fenêtre (jour, semaine, mois, annee) → {from, to} en « AAAA/MM/JJ » (la forme de Gallica) */
    function dateWindow(iso, win = 'semaine') {
        const m = String(iso || '').match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/); if (!m) return null;
        const y = Number(m[1]), mo = Number(m[2] || 0), d = Number(m[3] || 0);
        if (!mo || win === 'annee') return {from: `${y}/01/01`, to: `${y}/12/31`, y};
        if (!d || win === 'mois') { const last = new Date(Date.UTC(y, mo, 0)).getUTCDate(); return {from: `${y}/${pad(mo)}/01`, to: `${y}/${pad(mo)}/${pad(last)}`, y}; }
        const span = win === 'jour' ? 0 : win === 'quinze' ? 15 : 7, a = new Date(Date.UTC(y, mo - 1, d)), b = new Date(Date.UTC(y, mo - 1, d));
        a.setUTCFullYear(y); b.setUTCFullYear(y); b.setUTCDate(b.getUTCDate() + span);
        const f = x => `${x.getUTCFullYear()}/${pad(x.getUTCMonth() + 1)}/${pad(x.getUTCDate())}`;
        return {from: f(a), to: f(b), y};
    }
    /** les liens ↗ : les constructeurs de l'app (SO = app-sources-ouvertes-core.js), la commune comme mot cherché, la date en bornes */
    function pressLinks(SO, {commune = '', iso = '', win = 'semaine', dept = null, extra = ''} = {}) {
        if (!SO || !commune) return [];
        const w = dateWindow(iso, win), out = [], word = String(commune).split(',')[0].trim();
        const p = {last: [word, extra].filter(Boolean).join(' '), withFirst: false, y1: w ? w.y : 0, y2: w ? w.y : 0};
        let g = SO.url('gallica', p);
        if (g && w) g = g.replace(encodeURIComponent(`>="${w.y}/01/01"`), encodeURIComponent(`>="${w.from}"`)).replace(encodeURIComponent(`<="${w.y}/12/31"`), encodeURIComponent(`<="${w.to}"`));
        if (g) out.push({key: 'gallica', icon: '📰', label: SO.site('gallica').label, url: g});
        const r = SO.url('retronews', p); if (r) out.push({key: 'retronews', icon: '🗞', label: SO.site('retronews').label, url: r, paid: true});
        const e = SO.url('europeana', p); if (e) out.push({key: 'europeana', icon: '🇪🇺', label: SO.site('europeana').label, url: e});
        if (dept && dept.url) { const u = SO.rootOf(dept.url) || SO.cleanUrl(dept.url); if (u) out.push({key: 'ad', icon: '🏛', label: dept.name, url: u, ad: true}); }
        return out;
    }
    /** le département d'un lieu : par son nom de département (rubrique « Département » du lieu), sinon par le code postal écrit */
    function deptOf(depts, county) { const f = fold(county); if (!f) return null; return (depts || []).find(d => fold(d.name) === f || fold(d.code) === f) || (depts || []).find(d => f.includes(fold(d.name))) || null; }

    /* ═════════ 📽️ cousinade : les présents par branche ═════════ */
    function branchFill(guests = [], branches = []) {
        const by = new Map(branches.map(b => [b.id, {id: b.id, name: b.name || '', invited: 0, present: 0, firsts: []}])), other = {id: 0, name: '', invited: 0, present: 0, firsts: []};
        guests.forEach(g => { if (!g.invited) return; const b = by.get(g.branch_id) || other; b.invited++; if (g.present) { b.present++; b.firsts.push(g.first_name || ''); } });
        const list = [...by.values()]; if (other.invited) list.push(other);
        return {branches: list, present: list.reduce((s, b) => s + b.present, 0), invited: list.reduce((s, b) => s + b.invited, 0)};
    }

    return {yin, resample, pitchTrack, segment, guessBeat, quantize, transcribe, f2m, m2f, noteName, noteNameFr, diatonic, toText, fromText, pieces, measures, musicXml, midiFile, readMidi, scoreSvg,
        boxPayload, boxFromText, boxes, utf8Len, stepCode, stepPayload, stepMatch, dist, lngToX, latToY, applyT, invertT, onOldMap, dirToUv, uvToDir, dirToXyz, layout3d, dateWindow, pressLinks, deptOf, branchFill, fold};
});
