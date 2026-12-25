/* LCNDA — 📜 Atelier de transcription : versions, mots sur l'image, « Aider l'IA », pourquoi l'acte de notoriété
 * (maquette validée : docs/design/transcription-versions-contexte.html ; réponses retenues : celles conseillées).
 *  1. 🕘 la bande « Versions » au-dessus de « 📄 Ce texte est celui du document… » : ma version, chaque lecture (modèle, date, image envoyée),
 *     les copies ; un clic = l'aperçu en lecture seule (« Utiliser cette version », « Comparer avec ma version », « Fermer ») ;
 *     « ⧉ Dupliquer » garde une copie ; les versions automatiques et les plus anciennes dans « ⋯ N autres » (la fenêtre 🕘 Versions).
 *     🗑 « Supprimer cette version » (aperçu) et plusieurs cochées dans 🕘 Versions : une seule « ↶ Annuler » remet chaque ligne telle quelle
 *     (même id, même date) ; « Ma version (actuelle) » est le texte du document : elle ne se supprime pas.
 *     ✎ « Travailler sur cette version dans l'éditeur » : elle devient le texte (l'ancien gardé, comme « Utiliser cette version »), les zones
 *     de l'image sont reliées à ses lignes (relinkZones : même nombre de lignes → la ligne i ; sinon à relier à la main) ; la bande dit
 *     « Tu travailles sur : … — ↩ Revenir à ma version » ; chaque version garde ses propres zones reliées (save_act_transcription_version_zones).
 *  2. 🔦 les mots choisis dans le texte : un cadre serré dans la bande de leur ligne (≈ estimé d'après la place des lettres ; exact si la
 *     lecture a donné la place de chaque mot) ; sa couleur se choisit (bleu au départ), retenue dans genealogie-htr-word-color.
 *  3. 🧠 « Aider l'IA » : titre, de quoi parle l'acte, personnes reliées, indices de la base (cochés au départ : l'événement, les noms, les lieux) ;
 *     le texte envoyé se voit tel quel (le serveur le compose : tx_deep_prompt, lib/transcription_actes.php).
 *  4. ❓ acte de notoriété : « Pourquoi cet acte a été fait » (data.reason = {k, t, auto}), pré-rempli par « 🧭 Repérer ».
 *  5. 🧠 « lu avec un indice » : les mots [?] d'une lecture faite avec des indices (data.hinted, meta.hints) ; 🖱 wordAt : un clic sur un mot
 *     de l'image → le mot le plus proche dans le texte (heritage-transcribe.js y met le curseur, au 2e clic sur la ligne choisie).
 * Les données : act_transcription_versions (data.meta), act_transcriptions.data_json (reason, about, zones[].wb). Essai : tests/test-transcription-versions-contexte.js.
 */
(() => {
    'use strict';
    const i18n = (s, v) => { const I = window.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s); };
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════════ 4. ❓ Pourquoi cet acte a été fait (acte de notoriété) ═════════ */
    // [clé, symbole, dans la liste, en bref (fiche, visionneuse), ce qui le trahit dans le texte]
    const REASONS = [
        ['mariage', '💍', 'Prouver le célibat ou l’identité en vue d’un mariage', 'pour prouver le célibat ou l’identité avant un mariage', /\b(?:en\s+vue\s+d[ue]\s+(?:son\s+|leur\s+)?mariage|contracter\s+mariage|pour\s+(?:se\s+)?marier|c[ée]libat(?:aire)?|n['’](?:a|avoir)\s+jamais\s+[ée]t[ée]\s+mari[ée])/i],
        ['naissance', '📄', 'Remplacer un acte de naissance perdu ou introuvable', 'pour remplacer un acte de naissance perdu', /\bacte\s+de\s+naissance\b[^.;\n]{0,60}\b(?:perdu|[ée]gar[ée]|introuvable|d[ée]truit|br[uû]l[ée])|ne\s+pouvoir\s+(?:repr[ée]senter|produire)\s+(?:son|l['’])\s*acte\s+de\s+naissance/i],
        ['succession', '⚖️', 'Succession, héritage', 'pour une succession', /\b(?:succession|h[ée]riti(?:er|[èe]re)s?|h[ée]r[ée]dit[ée]|h[ée]ritage)\b/i],
        ['pension', '🎖', 'Pension, solde, droits d’un militaire ou d’une veuve', 'pour une pension ou des droits', /\b(?:pension|solde|invalide|veuve\s+d['’]un\s+(?:militaire|soldat)|militaire)\b/i],
        ['autre', '✎', 'Autre…', 'pour une autre raison', null]];
    const reasonOf = k => REASONS.find(r => r[0] === k) || null;
    /** « 🧭 Repérer » : la raison lue dans le texte (la première qui se voit, dans l'ordre de la liste) → {k, s, e} | null */
    function reasonGuess(text) {
        for (const [k, , , , rx] of REASONS) { if (!rx) continue; const m = rx.exec(String(text || '')); if (m) return {k, s: m.index, e: m.index + m[0].length}; }
        return null;
    }
    /** la raison en bref, pour la fiche, la visionneuse, la page du document */
    function reasonHtml(r, {full = true} = {}) {
        const x = r && reasonOf(r.k); if (!x) return '';
        return `<span class="h-why-tag"><span class="ui-badge is-blue">${x[1]} ${esc(i18n(x[3]))}</span>${full && r.t ? `<small class="muted" data-i18n-off>${esc(r.t)}</small>` : ''}</span>`;
    }
    /** le choix dans l'acte (barre au-dessus du texte, et 🧩 Gabarit de la notoriété) */
    function whyHtml(r) {
        const auto = !!(r && r.auto);
        return `<span class="h-why-k${auto ? ' is-auto' : ''}"><label>❓ <b>${esc(i18n('Pourquoi cet acte a été fait'))}</b> <select data-tx-why-k title="${esc(i18n('Pourquoi cet acte a été fait'))}"><option value="">${esc(i18n('— à choisir —'))}</option>${REASONS.map(([k, ic, l]) => `<option value="${k}" ${r?.k === k ? 'selected' : ''}>${ic} ${esc(i18n(l))}</option>`).join('')}</select></label>
            <input type="text" data-tx-why-t maxlength="300" value="${esc(r?.t || '')}" placeholder="${esc(i18n('Précision (libre)'))}" aria-label="${esc(i18n('Précision (libre)'))}" spellcheck="false" autocomplete="off">${auto ? `<small class="h-why-auto" title="${esc(i18n('Repéré dans le texte par « 🧭 Repérer » : à vérifier'))}">🧭 ${esc(i18n('repéré, à vérifier'))}</small>` : ''}</span>`;
    }
    /** l'indice de « Aider l'IA » (en français : la consigne de l'IA l'est) */
    const reasonHint = r => { const x = r && reasonOf(r.k); return x ? `${x[3].replace(/^pour /, '')}${r.t ? ` — ${r.t}` : ''}` : ''; };

    /* ═════════ 2. 🔦 les mots choisis, sur l'image ═════════ */
    const WCOL_KEY = 'genealogie-htr-word-color';
    const WORD_COLORS = [['#055dff', 'Bleu'], ['#e03131', 'Rouge'], ['#2f9e44', 'Vert'], ['#f08c00', 'Orange'], ['#ae3ec9', 'Violet'], ['#111111', 'Noir']];
    const wordColor = () => { try { const v = localStorage.getItem(WCOL_KEY); return WORD_COLORS.some(c => c[0] === v) ? v : WORD_COLORS[0][0]; } catch (_) { return WORD_COLORS[0][0]; } };
    const setWordColor = v => { if (!WORD_COLORS.some(c => c[0] === v)) return; try { localStorage.setItem(WCOL_KEY, v); } catch (_) {} };
    const wordColorHtml = () => { const cur = wordColor();
        return `<span class="h-tx-wcol" role="radiogroup" aria-label="${esc(i18n('Couleur du cadre des mots choisis'))}" title="${esc(i18n('Couleur du cadre des mots choisis'))}">🔦${WORD_COLORS.map(([c, n]) => `<button type="button" role="radio" data-tx-wcol="${c}" aria-checked="${c === cur}" class="${c === cur ? 'is-on' : ''}" style="--c:${c}" title="${esc(i18n(n))}" aria-label="${esc(i18n(n))}"></button>`).join('')}</span>`; };
    /**
     * les cadres des mots choisis [s, e) : un par ligne, dans la zone de la ligne (pixels de l'image).
     * zones : celles de la page affichée ; une zone avec wb (la place de chaque mot donnée par la lecture) et un texte inchangé (wl) → exact.
     */
    function wordBoxes(text, zones, s, e) {
        const out = []; let a = Math.max(0, Math.min(s, e)); const end = Math.max(s, e);
        while (a < end) {
            let le = text.indexOf('\n', a); if (le < 0) le = text.length;
            let a2 = a, b2 = Math.min(end, le);
            while (a2 < b2 && /\s/.test(text[a2])) a2++; while (b2 > a2 && /\s/.test(text[b2 - 1])) b2--;
            if (b2 > a2) {
                // la zone qui contient ces mots (la plus serrée) ; sinon celle qui en couvre le plus (une zone décalée d'une lettre,
                // un choix qui commence à la 1re lettre de la ligne ou finit sur la ponctuation : le cadre s'affiche quand même)
                const ov = q => Math.min(q.e, b2) - Math.max(q.s, a2), inside = q => q.s <= a2 && q.e >= b2;
                const z = zones.filter(q => q.e > q.s && q.w > 0 && q.h > 0 && ov(q) > 0).sort((p, q) => (inside(q) - inside(p)) || (inside(p) ? (p.e - p.s) - (q.e - q.s) : ov(q) - ov(p)))[0];
                if (z) {
                    const zt = text.slice(z.s, z.e); let x0 = 0, x1 = 0, exact = false;
                    if (Array.isArray(z.wb) && z.wb.length && Number(z.wl) === zt.length) {
                        const ws = z.wb.filter(w => z.s + w[1] > a2 && z.s + w[0] < b2);
                        if (ws.length) { x0 = Math.min(...ws.map(w => w[2])); x1 = Math.max(...ws.map(w => w[3])); exact = x1 > x0; }
                    }
                    if (!exact) { // ≈ d'après la place des lettres dans la ligne (sans les espaces du bord)
                        const lead = zt.length - zt.replace(/^\s+/, '').length, core = Math.max(1, zt.trim().length);
                        const f0 = clamp((a2 - z.s - lead) / core, 0, 1), f1 = clamp((b2 - z.s - lead) / core, 0, 1);
                        x0 = z.x + z.w * f0; x1 = z.x + z.w * Math.max(f1, f0 + .02);
                    }
                    const pad = z.h * .1;
                    out.push({x: x0, y: z.y + pad, w: Math.max(2, x1 - x0), h: Math.max(2, z.h - 2 * pad), exact, label: text.slice(a2, b2)});
                }
            }
            a = le + 1;
        }
        return out;
    }
    /**
     * l'inverse : un clic sur l'image (x, y en pixels de l'image) → le mot le plus proche dans le texte {s, e, word} | null.
     * La zone de la ligne sous le clic (ou la plus proche, à moins d'une demi-hauteur de ligne) ; dans la ligne, la place exacte des
     * mots si la lecture l'a donnée (wb), sinon ≈ d'après la place des lettres (comme wordBoxes).
     */
    function wordAt(text, zones, x, y) {
        text = String(text || '');
        const lines = (zones || []).filter(q => q.e > q.s && q.w > 0 && q.h > 0 && q.e <= text.length);
        const dist = q => { const dx = x < q.x ? q.x - x : x > q.x + q.w ? x - q.x - q.w : 0, dy = y < q.y ? q.y - y : y > q.y + q.h ? y - q.y - q.h : 0; return Math.hypot(dx, dy); };
        const z = lines.map(q => [q, dist(q), q.w * q.h]).filter(([q, d]) => d <= q.h / 2).sort((a, b) => a[1] - b[1] || a[2] - b[2])[0]?.[0];
        if (!z) return null;
        const zt = text.slice(z.s, z.e), words = []; const rx = /\S+/g; let m;
        while ((m = rx.exec(zt))) { if (/^\[(?:\?|illisible)\]$/.test(m[0])) continue; words.push({s: z.s + m.index, e: z.s + m.index + m[0].length}); }
        if (!words.length) return null;
        let best = null;
        if (Array.isArray(z.wb) && z.wb.length && Number(z.wl) === zt.length) {
            const wb = z.wb.map(w => ({s: z.s + w[0], e: z.s + w[1], d: x < w[2] ? w[2] - x : x > w[3] ? x - w[3] : 0})).sort((a, b) => a.d - b.d)[0];
            if (wb) best = words.find(w => w.s < wb.e && wb.s < w.e) || null;
        }
        if (!best) { // ≈ la lettre sous le clic, puis le mot qui la contient (ou le plus proche)
            const lead = zt.length - zt.replace(/^\s+/, '').length, core = Math.max(1, zt.trim().length);
            const at = z.s + lead + clamp((x - z.x) / z.w, 0, 1) * core;
            best = words.map(w => ({...w, d: at < w.s ? w.s - at : at > w.e ? at - w.e : 0})).sort((a, b) => a.d - b.d)[0];
        }
        const word = text.slice(best.s, best.e).replace(/[,.;:!?»«"]+$/, '');
        return {s: best.s, e: best.s + Math.max(1, word.length), word, zone: z.id};
    }
    /** les mots lus à la main → wb (début, fin dans le texte de la ligne ; x de l'image) ; null si une boîte manque */
    function wordsOfLine(words, ox = 0) {
        const out = []; let at = 0;
        for (const w of words || []) { const t = String(w.t || ''); if (!t) continue; if (!Array.isArray(w.bbox)) return null; out.push([at, at + t.length, Math.round(w.bbox[0] + ox), Math.round(w.bbox[2] + ox)]); at += t.length + 1; }
        return out.length ? out : null;
    }

    /* ═════════ 1. 🕘 la bande « Versions » ═════════ */
    const apiPost = (action, body) => A().api(action, {}, {method: 'POST', body}).then(r => { if (r && r.error) throw new Error(r.error); return (r && r.result) || r; });
    /** 🗑 des versions supprimées d'un coup (toutes ou aucune) → {versions, undo()} : ↶ Annuler les remet telles quelles (même id, même date) */
    async function removeVersions(vs) {
        const r = await apiPost('delete_act_transcription_versions', {ids: vs.map(v => Number(v.id))});
        return {versions: r.versions || [], undo: () => apiPost('restore_act_transcription_versions', {versions: r.versions || []})};
    }
    const LINK_SKIP = ['sign', 'note', 'skip'];
    /**
     * ✎ les zones de l'image reliées aux lignes d'un texte (oldText) → reliées aux lignes d'un autre texte (newText) :
     * même nombre de lignes → la zone de la ligne i va sur la ligne i ; sinon, autant de zones de ligne que de lignes → dans l'ordre ;
     * sinon (et les signatures, notes, passages dans une ligne) : plus reliées (s = e = 0), à relier à la main. linesOf : ext.txSnap.textLinesOf.
     * → {zones, linked, unlinked}
     */
    function relinkZones(zones, oldText, newText, linesOf) {
        oldText = String(oldText ?? ''); newText = String(newText ?? '');
        const L0 = linesOf(oldText), L1 = linesOf(newText);
        const lineOf = z => { if (!z || !(z.e > z.s) || LINK_SKIP.includes(z.kind)) return -1;
            const k = L0.findIndex(l => { const n = Math.min(z.e, l.e) - Math.max(z.s, l.s); return n > 0 && n >= (l.e - l.s) * .6 && n >= (z.e - z.s) * .6; }); return k; };
        const idx = (zones || []).map(lineOf), onLines = idx.filter(k => k >= 0);
        let map = null;
        if (onLines.length && L0.length === L1.length) map = i => idx[i];
        else if (onLines.length && onLines.length === L1.length && new Set(onLines).size === onLines.length) { const order = [...onLines].sort((a, b) => a - b); map = i => order.indexOf(idx[i]); }
        let linked = 0, unlinked = 0;
        const out = (zones || []).map((z, i) => {
            const c = {...z}; delete c.wb; delete c.wl;
            const l = map && idx[i] >= 0 ? L1[map(i)] : null;
            if (l) { c.s = l.s; c.e = l.e; if (Array.isArray(z.wb) && newText.slice(l.s, l.e) === oldText.slice(z.s, z.e)) { c.wb = z.wb; c.wl = z.wl; } linked++; return c; }
            if (z.e > z.s) unlinked++;
            c.s = 0; c.e = 0; return c;
        });
        return {zones: out, linked, unlinked};
    }
    const IMG_SHORT = {auto: 'image améliorée', mine: 'avec « Mieux voir »', orig: 'image d’origine'};
    const IMG_LONG = {auto: '✨ image améliorée automatiquement', mine: '🎚️ avec mon réglage « Mieux voir »', orig: '🖼 image d’origine'};
    const when = at => { const d = new Date(String(at || '').replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(String(at || '')) ? '' : 'Z')); if (Number.isNaN(d.getTime())) return ''; const L = document.documentElement.lang || 'fr';
        return `${d.toLocaleDateString(L, {day: '2-digit', month: '2-digit'})} ${d.toLocaleTimeString(L, {hour: '2-digit', minute: '2-digit'})}`; };
    const modelName = m => String(m || '').replace(/\.(mlmodel|pt|safetensors)$/i, '').replace(/-instruct$/i, '').replace(/:/, ' ').slice(0, 40);
    /** une version : [symbole, nom, petit texte, sorte] — sorte : read (une lecture), copy, named */
    function chipOf(v) {
        const [src, model0] = String(v.source || '').split(/:(.*)/s), model = v.meta?.model || model0 || '', small = [when(v.created_at), v.meta?.img ? i18n(IMG_SHORT[v.meta.img]) : ''].filter(Boolean).join(' · ');
        if (src === 'deep') return ['🤖', modelName(model) || i18n('Lecture approfondie'), small, 'read'];
        if (src === 'htr') return ['✍️', i18n('Écriture à la main'), small, 'read'];
        if (src === 'ocr') return ['🔎', i18n('OCR (texte imprimé)'), small, 'read'];
        if (src === 'merge') return ['⚖️', i18n('Fusion des lectures'), small, 'read'];
        if (src === 'copy') return ['📋', i18n(v.label || 'Copie'), [when(v.created_at), v.meta?.from ? i18n('depuis {x}', {x: v.meta.from}) : ''].filter(Boolean).join(' · '), 'copy'];
        return ['🕘', i18n(v.label || 'Version'), when(v.created_at), 'named'];
    }
    /** ce que la version retient (la bulle de la pastille, l'aperçu) */
    function metaLines(v) {
        const [src] = String(v.source || '').split(':'), m = v.meta || {}, out = [];
        if (src === 'deep') out.push(`🔬 ${i18n('Lecture approfondie')}${m.model ? ` · ${modelName(m.model)}` : ''}`);
        if (src === 'htr') out.push(`✍ ${i18n('Écriture à la main')}${m.model ? ` · ${modelName(m.model)}` : ''}`);
        if (v.created_at) out.push(`🕘 ${when(v.created_at)}`);
        if (m.img) out.push(i18n(IMG_LONG[m.img]));
        if (m.part) out.push(`▭ ${i18n(m.part === 'zone' ? 'la zone choisie' : 'toute la page')}`);
        if (src === 'deep' || src === 'htr') out.push(m.hints ? `🧠 ${i18n('avec « Aider l’IA » ({n} indices)', {n: m.hints})}` : `🧠 ${i18n('sans « Aider l’IA »')}`);
        if (m.from) out.push(`⧉ ${i18n('depuis {x}', {x: m.from})}`);
        return out;
    }
    /** 🧠 la bulle d'un mot douteux [?] d'une lecture faite avec des indices de « Aider l'IA » */
    const hintTitle = () => `🧠 ${i18n('lu avec un indice')} — ${i18n('L’IA a lu ce mot en s’aidant d’un indice de « Aider l’IA » : vérifie-le sur l’image.')}`;
    /** les mots marqués [?] → [{s, e, word}] (le mot, sans la marque) */
    function doubtWords(text) {
        const out = [], rx = /(\S+?)\s?\[\?\]/g; let m;
        while ((m = rx.exec(String(text || '')))) { const w = m[1].replace(/[,.;:!?»«"’']+$/, '') || m[1]; out.push({s: m.index, e: m.index + w.length, word: w}); }
        return out;
    }
    /** le texte en lecture seule : les mots douteux [?] soulignés ; hinted : la lecture s'est aidée d'indices (la bulle « 🧠 lu avec un indice ») */
    const roHtml = (body, hinted = 0) => esc(body).replace(/(\S+)\s?\[\?\]/g, hinted ? `<span class="h-tx-doubt is-hint" title="${esc(hintTitle())}">$1</span>` : '<span class="h-tx-doubt">$1</span>').replace(/\[illisible\]/g, '<span class="h-tx-doubt">[illisible]</span>').replace(/\n/g, '<br>');
    const MAX_CHIPS = 4;
    /* ≡ l'aperçu d'une version « Par lignes » : numérotée comme l'éditeur (les lignes du texte actuel, celles des bandes de l'image),
     * chaque ligne avec la couleur de sa zone ; une lecture d'un seul bloc (l'IA) est découpée d'après mes lignes (≈), mot à mot */
    const VLINES_KEY = 'genealogie-tx-apercu-lignes';
    const vlinesOn = () => { try { return localStorage.getItem(VLINES_KEY) === '1'; } catch (_) { return false; } };
    const VPAGE_MARK = /^—[ \t]*[\p{L}.]+[ \t]+\d+[^\n—]*—[ \t]*$/u;
    /**
     * versionLines(version, texte actuel, zones [{s, e, c}]) → {rows: [{n, text, sep, c}], approx}
     * n : le n° de la ligne du texte actuel (comme la marge de l'éditeur, « — page 2 — » compris) ; c : la couleur de sa zone ;
     * approx : la version était d'un seul bloc, découpée d'après mes lignes.
     */
    function versionLines(body, cur, zones = []) {
        const C = ext.txCompare, own = String(body ?? '').replace(/\r/g, '').split('\n'), curL = String(cur ?? '').replace(/\r/g, '').split('\n');
        const starts = []; let p = 0; curL.forEach(l => { starts.push(p); p += l.length + 1; });
        const colorAt = n => { if (!n || !curL[n - 1]) return null; const s = starts[n - 1], e = s + curL[n - 1].length; let best = null, bo = 0;
            (zones || []).forEach(z => { if (!z || !(z.e > z.s) || !z.c) return; const o = Math.min(e, z.e) - Math.max(s, z.s); if (o > bo) { bo = o; best = z.c; } }); return best; };
        const sep = l => VPAGE_MARK.test(String(l).trim());
        if (!C?.align || !String(cur ?? '').trim()) return {rows: own.map((l, i) => ({n: i + 1, text: l, sep: sep(l), c: null})).filter(r => r.text.trim()), approx: false};
        const B = C.tokens(cur), V = C.tokens(body), x = C.align(B, V, true), lineOf = []; let ln = 1;
        B.forEach((w, i) => { lineOf[i] = ln; if (w === '\n') ln++; });
        const seq = []; // [mot de la version, n° de ma ligne]
        for (let i = 0; i <= B.length; i++) { const L = i < B.length ? lineOf[i] : ln; x.pre[i].forEach(w => seq.push([w, L])); if (i < B.length && x.at[i] !== null) seq.push([x.at[i], lineOf[i]]); }
        if (own.filter(l => l.trim()).length > 1) { // la version a ses lignes : gardées, chacune avec le n° de la ligne qui lui correspond chez moi
            const groups = [[]]; seq.forEach(([w, L]) => { if (w === '\n') groups.push([]); else groups.at(-1).push(L); });
            const rows = own.map((l, k) => { const cnt = new Map(); (groups[k] || []).forEach(L => cnt.set(L, (cnt.get(L) || 0) + 1)); let n = 0, best = 0; cnt.forEach((v, L) => { if (v > best) { best = v; n = L; } });
                return {n, text: l, sep: sep(l), c: sep(l) ? null : colorAt(n)}; }).filter(r => r.text.trim());
            return {rows, approx: false};
        }
        const by = new Map(); seq.forEach(([w, L]) => { if (w === '\n') return; let k = L; while (k > 1 && sep(curL[k - 1] || '')) k--; if (!by.has(k)) by.set(k, []); by.get(k).push(w); });
        const rows = []; curL.forEach((l, i) => { const n = i + 1; if (sep(l)) { rows.push({n, text: l.trim(), sep: true, c: null}); return; } const ws = by.get(n); if (ws?.length) rows.push({n, text: ws.join(' '), sep: false, c: colorAt(n)}); });
        return {rows, approx: true};
    }
    function linesHtml(V, hinted = 0) {
        return `${V.approx ? `<p class="h-tx-vapprox" title="${esc(i18n('Cette lecture était d’un seul bloc : ses mots sont rangés sous tes lignes, d’après les mots communs.'))}">≈ ${esc(i18n('découpé d’après tes lignes'))}</p>` : ''}<div class="h-tx-vlines">${V.rows.map(r => (r.sep
            ? `<div class="h-tx-vl is-sep"><span class="h-tx-vn">${r.n || ''}</span><span class="h-tx-vt">${esc(r.text)}</span></div>`
            : `<div class="h-tx-vl${V.approx ? ' is-approx' : ''}"><span class="h-tx-vn">${r.n || '·'}</span><span class="h-tx-vt">${r.c ? `<mark class="h-tx-zm" style="--zc:${esc(r.c)}">${roHtml(r.text, hinted)}</mark>` : roHtml(r.text, hinted)}</span></div>`)).join('')}</div>`;
    }
    const kiosk = () => !!document.body?.classList.contains('is-kiosk'); // mode consultation : rien ne s'écrit (le serveur refuse aussi)
    /**
     * host : la bande ; o = {list(), body(id) → {body}, use(v), compare(v), duplicate(v | null), rename(v), openAll(), dim(on)}.
     * Renvoie {refresh(), close(), shown()}.
     */
    function versionsStrip(host, prev, o) {
        let items = [], open = null, working = null; // working : {v, was, body} — ✎ la version sur laquelle on travaille dans l'éditeur
        const paint = () => {
            const mine = items.filter(v => !v.auto), shown = mine.slice(0, MAX_CHIPS);
            if (working && !shown.some(v => v.id === working.v.id)) { const w = items.find(v => v.id === working.v.id); if (w) shown.push(w); }
            const more = items.length - shown.length, meOn = !open && !working;
            const onV = v => open?.id === v.id || (!open && working?.v.id === v.id);
            host.hidden = !items.length;
            const wk = working && chipOf(working.v);
            host.innerHTML = `<span class="h-tx-vlab">🕘 ${esc(i18n('Versions'))}</span>
                <button type="button" class="h-tx-chip2${meOn ? ' is-on' : ''}" data-tx-v="me" aria-pressed="${meOn}" title="${esc(i18n('Ma version : le texte du document. Elle ne se supprime pas (pour la remplacer, ouvre une autre version et « Utiliser cette version »).'))}">✍ ${esc(i18n('Ma version'))}${working ? '' : ` <small>${esc(i18n('(actuelle)'))}</small>`}</button>
                ${shown.map(v => { const [ic, n, sm, kind] = chipOf(v); return `<button type="button" class="h-tx-chip2${kind === 'read' ? ' is-ai' : ''}${onV(v) ? ' is-on' : ''}${working?.v.id === v.id ? ' is-work' : ''}" data-tx-v="${v.id}" aria-pressed="${onV(v)}" title="${esc(metaLines(v).join('\n'))}">${working?.v.id === v.id ? '✎ ' : ''}${ic} <span data-i18n-off>${esc(n)}</span>${sm ? ` <small>· ${esc(sm)}</small>` : ''}</button>`; }).join('')}
                ${more > 0 ? `<button type="button" class="h-tx-chip2" data-tx-vmore title="${esc(i18n('Toutes les versions, y compris les automatiques'))}">⋯ ${esc(i18n(more > 1 ? '{n} autres' : '{n} autre', {n: more}))}</button>` : ''}
                <button type="button" class="button small secondary h-tx-vdup" data-tx-vdup title="${esc(i18n('Garder une copie de la version affichée, par exemple ce que l’IA a lu avant de corriger'))}">⧉ ${esc(i18n('Dupliquer'))}</button>
                ${wk ? `<div class="h-tx-vwork" data-tx-vwork role="status">✎ ${esc(i18n('Tu travailles sur :'))} <b>${wk[0]} <span data-i18n-off>${esc(wk[1])}</span>${wk[2] ? ` · <span data-i18n-off>${esc(wk[2])}</span>` : ''}</b> <button type="button" class="link-button" data-tx-vback title="${esc(i18n('Remettre le texte et les zones d’avant ; cette version garde ses zones reliées'))}">↩ ${esc(i18n('Revenir à ma version'))}</button></div>` : ''}`;
        };
        async function show(v) {
            open = v; paint(); o.dim?.(true); prev.hidden = false; prev.innerHTML = `<p class="muted">…</p>`;
            let x; try { x = await o.body(v.id); } catch (e) { prev.hidden = true; open = null; paint(); o.dim?.(false); return A().toast(e.message, 'error'); }
            if (open !== v) return;
            const [ic, n, , kind] = chipOf(v), hinted = Number(x.data?.meta?.hints || v.meta?.hints) || 0, byLines = vlinesOn();
            shownBody = {body: x.body || '', hinted};
            prev.innerHTML = `<div class="h-tx-vhead"><b>${ic} <span data-i18n-off>${esc(n)}</span></b> <span class="muted">— ${esc(i18n('lecture seule'))}</span><span class="h-tx-vmode" role="radiogroup" aria-label="${esc(i18n('Affichage'))}"><button type="button" role="radio" data-tx-vmode="flow" aria-checked="${!byLines}">¶ ${esc(i18n('Texte suivi'))}</button><button type="button" role="radio" data-tx-vmode="lines" aria-checked="${byLines}">≡ ${esc(i18n('Par lignes'))}</button></span></div>
                <div class="h-tx-vmeta">${metaLines(v).map(s => `<span class="ui-badge is-grey">${esc(s)}</span>`).join('')}</div>
                <div class="h-tx-vro${byLines ? ' is-lines' : ''}" data-tx-vro>${roBody(byLines)}</div>
                <div class="h-tx-vbtns"><button type="button" class="button small" data-tx-vuse>✓ ${esc(i18n('Utiliser cette version'))}</button>${o.work && !kiosk() && working?.v.id !== v.id ? `<button type="button" class="button small secondary" data-tx-vedit title="${esc(i18n('Elle devient le texte de l’éditeur (le tien est gardé) : relie les lignes de l’image à ses lignes, corrige-la ; « ↩ Revenir à ma version » ensuite'))}">✎ ${esc(i18n('Travailler sur cette version dans l’éditeur'))}</button>` : ''}<button type="button" class="button small secondary" data-tx-vcmp>↔ ${esc(i18n('Comparer avec ma version'))}</button>${o.compareLines ? `<button type="button" class="button small secondary" data-tx-vcmpl ${byLines && ext.txCompare?.maOn?.() ? '' : 'hidden'} title="${esc(i18n('Comparer en mode ligne par ligne, avec « ✍ Ma lecture » sous chaque ligne'))}">↔ ${esc(i18n('Comparer ligne à ligne'))}</button>` : ''}${kind !== 'read' ? `<button type="button" class="button small secondary" data-tx-vren>✎ ${esc(i18n('Renommer'))}</button>` : ''}${kiosk() ? '' : `<button type="button" class="button small secondary danger" data-tx-vdel title="${esc(i18n('On peut encore l’annuler juste après.'))}">🗑 ${esc(i18n('Supprimer cette version'))}</button>`}<button type="button" class="button small secondary" data-tx-vclose>× ${esc(i18n('Fermer'))}</button></div>`;
            prev.scrollIntoView?.({block: 'nearest'}); // petit écran : l'aperçu s'ouvre sous la bande des versions, la colonne y va
        }
        let shownBody = null;
        const roBody = byLines => (!shownBody ? '' : byLines ? linesHtml(versionLines(shownBody.body, o.current?.() ?? '', o.zones?.() || []), shownBody.hinted) : roHtml(shownBody.body, shownBody.hinted));
        function setLines(on) {
            try { localStorage.setItem(VLINES_KEY, on ? '1' : '0'); } catch (_) {}
            prev.querySelectorAll('[data-tx-vmode]').forEach(b => b.setAttribute('aria-checked', String((b.dataset.txVmode === 'lines') === on)));
            const ro = prev.querySelector('[data-tx-vro]'); if (ro) { ro.classList.toggle('is-lines', on); ro.innerHTML = roBody(on); }
            const cl = prev.querySelector('[data-tx-vcmpl]'); if (cl) cl.hidden = !(on && ext.txCompare?.maOn?.());
        }
        function close() { if (!open && prev.hidden) return; open = null; prev.hidden = true; prev.innerHTML = ''; o.dim?.(false); paint(); }
        host.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.txV === 'me') return close();
            if (b.dataset.txV) { const v = items.find(x => String(x.id) === b.dataset.txV); if (v) { if (open?.id === v.id) return close(); show(v); } return; }
            if ('txVmore' in b.dataset) return o.openAll?.();
            if ('txVback' in b.dataset) { b.disabled = true; try { await o.back?.(); } finally { b.disabled = false; } return; }
            if ('txVdup' in b.dataset) { b.disabled = true; try { await o.duplicate(open); } finally { b.disabled = false; } }
        });
        prev.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || !open) return; const v = open;
            if ('txVclose' in b.dataset) return close();
            if (b.dataset.txVmode) return setLines(b.dataset.txVmode === 'lines');
            if ('txVcmp' in b.dataset) return o.compare(v);
            if ('txVcmpl' in b.dataset) return o.compareLines?.(v);
            if ('txVuse' in b.dataset) { const w = working; close(); if (w) { working = null; await o.keep?.(w); paint(); } return o.use(v); }
            if ('txVren' in b.dataset) { await o.rename(v); return; }
            if ('txVedit' in b.dataset) { close(); return o.work?.(v); }
            if ('txVdel' in b.dataset) return removeOne(v);
        });
        /** 🗑 depuis l'aperçu : pas de question (↶ Annuler la remet telle quelle) */
        async function removeOne(v) {
            const name = chipOf(v)[1], w = working?.v.id === v.id ? working : null;
            close();
            let r; try { r = await (o.remove || removeVersions)([v]); } catch (e) { return A().toast(e.message, 'error'); }
            if (w) working = null; // le texte reste (c'est maintenant celui du document) ; la version n'existe plus
            await refresh(); o.onRemoved?.([v]);
            A().undoToast?.(i18n('Version supprimée : « {x} »', {x: name}), {undo: async () => { await r.undo(); if (w && !working) working = w; await refresh(); }, icon: '🗑'});
        }
        async function refresh() {
            try { items = await o.list(); } catch (_) { items = []; }
            if (working && !items.some(v => v.id === working.v.id)) working = null;
            if (open && !items.some(v => v.id === open.id)) close(); else { if (open) open = items.find(v => v.id === open.id) || open; paint(); }
        }
        let rt = 0; const soon = (ms = 250) => { clearTimeout(rt); rt = setTimeout(refresh, ms); };
        return {refresh, soon, close, isOpen: () => !!open, working: () => working, setWorking: w => { working = w || null; paint(); }};
    }

    /* ═════════ 3. 🧠 Aider l'IA ═════════ */
    const HINT_SEL = new Map(); // le choix des cases pendant la session (clé de l'acte → {clé de l'indice: oui / non})
    /**
     * o = {key, title(), setTitle(v), about(), setAbout(v), people() → [{name, role, person_id}], hints() → Promise<[{key, icon, label, text, on}]>,
     *      reason() → {k, t} | null, doc() → « Acte de notoriété (1813, Treignac) », lang(), onRead(withHints)}
     */
    function hintsOf(o, list) {
        const sel = HINT_SEL.get(o.key) || {}; HINT_SEL.set(o.key, sel);
        const all = [...list], r = o.reason?.(), rh = reasonHint(r);
        if (rh) all.unshift({key: 'reason', icon: '❓', label: 'pourquoi cet acte', text: rh, on: true});
        return all.map(h => ({...h, checked: h.key in sel ? !!sel[h.key] : !!h.on}));
    }
    /** ce qui part vers l'IA (le serveur le met en forme) ; null : rien à dire */
    function contextOf(o, list) {
        const hs = hintsOf(o, list).filter(h => h.checked).map(h => `${h.label} : ${h.text}`), about = String(o.about?.() || '').trim(), doc = String(o.doc?.() || '').trim();
        return doc || about || hs.length ? {doc, about, hints: hs} : null;
    }
    /* ═════════ ⚙️ Option avancée : la consigne envoyée à l'IA ═════════
     * genealogie-tx-consignes = {active: '' (celle d'origine) | id, draft: texte en cours (non enregistré) | null, list: [{id, name, text}]}
     * La consigne d'origine reste toujours là (↺ Revenir à l'origine) ; « {langue} » devient la langue choisie ; ce que l'on sait de
     * l'acte (et sa règle : ne rien inventer) s'ajoute toujours après. Retenu dans les réglages de la généalogie. */
    const CS_KEY = 'genealogie-tx-consignes';
    const CS = {base: '', max: 6000,
        read() { let v = null; try { v = JSON.parse(localStorage.getItem(CS_KEY) || 'null'); } catch (_) { v = null; }
            v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
            const list = (Array.isArray(v.list) ? v.list : []).filter(x => x && typeof x.id === 'string' && typeof x.text === 'string').slice(0, 50).map(x => ({id: x.id.slice(0, 40), name: String(x.name || '').slice(0, 80) || i18n('Ma consigne'), text: x.text.slice(0, CS.max)}));
            const active = list.some(x => x.id === v.active) ? v.active : '';
            return {active, draft: typeof v.draft === 'string' ? v.draft.slice(0, CS.max) : null, list}; },
        write(v) { try { localStorage.setItem(CS_KEY, JSON.stringify(v)); } catch (_) {} },
        saved(v = CS.read()) { return v.active ? (v.list.find(x => x.id === v.active)?.text ?? '') : ''; },
        /** le texte à envoyer : '' = la consigne d'origine */
        text() { const v = CS.read(); const t = v.draft != null ? v.draft : CS.saved(v); return CS.base && t.trim() === CS.base.trim() ? '' : t.trim(); }};
    ext.txConsigne = {text: () => CS.text(), read: () => CS.read(), KEY: CS_KEY};
    function consigneHtml() {
        return `<details class="h-ia-adv" data-ia-adv><summary>⚙️ ${esc(i18n('Option avancée : modifier la consigne envoyée à l’IA'))} <small class="h-ia-advstate" data-ia-advstate></small></summary>
            <div class="h-ia-advbody">
                <p class="muted">${esc(i18n('La consigne dit à l’IA comment lire. « {langue} » devient la langue choisie. Ce que l’on sait déjà de l’acte (et la règle : ne rien inventer) s’ajoute toujours après.'))}</p>
                <label class="h-ia-advrow"><span>${esc(i18n('Consigne'))}</span><select data-ia-cs-pick aria-label="${esc(i18n('Consigne'))}"></select></label>
                <textarea data-ia-cs-text rows="8" spellcheck="false" data-i18n-off aria-label="${esc(i18n('Texte de la consigne'))}"></textarea>
                <div class="h-ia-advbtns">
                    <button type="button" class="button small secondary" data-ia-cs="save">💾 ${esc(i18n('Enregistrer'))}</button>
                    <span class="h-ia-advname"><input type="text" data-ia-cs-name maxlength="80" placeholder="${esc(i18n('Nom de la consigne'))}" aria-label="${esc(i18n('Nom de la consigne'))}" autocomplete="off" spellcheck="false"><button type="button" class="button small secondary" data-ia-cs="saveas">💾 ${esc(i18n('Enregistrer sous ce nom'))}</button></span>
                    <button type="button" class="button small secondary" data-ia-cs="reset" title="${esc(i18n('Remettre le texte de la consigne choisie (ou celle d’origine), sans tes changements'))}">↺ ${esc(i18n('Remettre comme au départ'))}</button>
                    <button type="button" class="button small secondary" data-ia-cs="orig">↩ ${esc(i18n('Revenir à la consigne d’origine'))}</button>
                    <button type="button" class="button small secondary danger" data-ia-cs="del">🗑 ${esc(i18n('Supprimer'))}</button>
                </div></div></details>`;
    }
    function paintConsigne(box) {
        const v = CS.read(), pick = box.querySelector('[data-ia-cs-pick]'), ta = box.querySelector('[data-ia-cs-text]'); if (!pick || !ta) return;
        pick.innerHTML = `<option value="">${esc(i18n('Consigne d’origine'))}</option>` + v.list.map(x => `<option value="${esc(x.id)}" data-i18n-off>${esc(x.name)}</option>`).join('');
        pick.value = v.active;
        const want = v.draft != null ? v.draft : (v.active ? CS.saved(v) : CS.base);
        if (document.activeElement !== ta && ta.value !== want) ta.value = want;
        ta.maxLength = CS.max;
        const changed = v.draft != null && v.draft.trim() !== (v.active ? CS.saved(v) : CS.base).trim();
        box.querySelector('[data-ia-cs="save"]').disabled = !v.active || !changed;
        box.querySelector('[data-ia-cs="del"]').disabled = !v.active;
        box.querySelector('[data-ia-cs="reset"]').disabled = !changed;
        box.querySelector('[data-ia-cs="orig"]').disabled = !v.active && !changed;
        const st = box.querySelector('[data-ia-advstate]'); const own = !!CS.text();
        st.textContent = own ? `· ${v.active ? v.list.find(x => x.id === v.active)?.name : i18n('modifiée')}${changed ? ` (${i18n('non enregistrée')})` : ''}` : '';
        box.querySelector('[data-ia-adv]')?.classList.toggle('is-own', own);
    }
    function consigneWire(box, onChange) {
        const ta = box.querySelector('[data-ia-cs-text]'); if (!ta) return;
        const done = () => { paintConsigne(box); onChange(); };
        // tout de suite (avant que « Voir ce qui est envoyé » se redessine) ; le texte envoyé suit grâce au même « input » sur la fenêtre
        ta.addEventListener('input', () => { const v = CS.read(); v.draft = ta.value; if (v.draft.trim() === (v.active ? CS.saved(v) : CS.base).trim()) v.draft = null; CS.write(v); paintConsigne(box); });
        box.querySelector('[data-ia-cs-pick]').addEventListener('change', e => { const v = CS.read(); v.active = e.target.value; v.draft = null; CS.write(v); ta.value = v.active ? CS.saved(v) : CS.base; done(); });
        box.addEventListener('click', e => {
            const b = e.target.closest('[data-ia-cs]'); if (!b || !box.contains(b)) return; const k = b.dataset.iaCs; const v = CS.read(), cur = ta.value.trim();
            if (k === 'save') { const it = v.list.find(x => x.id === v.active); if (!it || !cur) return; it.text = cur; v.draft = null; CS.write(v); A().toast?.(i18n('Consigne enregistrée : « {x} »', {x: it.name})); return done(); }
            if (k === 'saveas') { const inp = box.querySelector('[data-ia-cs-name]'), name = inp.value.trim().slice(0, 80);
                if (!name) { inp.focus(); return A().toast?.(i18n('Donne un nom à la consigne.'), 'error'); }
                if (!cur) return A().toast?.(i18n('La consigne est vide.'), 'error');
                const same = v.list.find(x => x.name.toLowerCase() === name.toLowerCase());
                if (same) { same.text = cur; v.active = same.id; } else { const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); v.list.push({id, name, text: cur}); v.active = id; }
                v.draft = null; CS.write(v); inp.value = ''; A().toast?.(i18n('Consigne enregistrée : « {x} »', {x: name})); return done(); }
            if (k === 'reset') { v.draft = null; CS.write(v); ta.value = v.active ? CS.saved(v) : CS.base; return done(); }
            if (k === 'orig') { const was = JSON.parse(JSON.stringify(v)); v.active = ''; v.draft = null; CS.write(v); ta.value = CS.base; done();
                return A().undoToast?.(i18n('Consigne d’origine remise'), {icon: '↩', undo: () => { CS.write(was); ta.value = was.draft != null ? was.draft : CS.saved(was); done(); }}); }
            if (k === 'del') { const it = v.list.find(x => x.id === v.active); if (!it) return; const was = JSON.parse(JSON.stringify(v));
                v.list = v.list.filter(x => x.id !== it.id); v.active = ''; v.draft = null; CS.write(v); ta.value = CS.base; done();
                return A().undoToast?.(i18n('Consigne supprimée : « {x} »', {x: it.name}), {icon: '🗑', undo: () => { CS.write(was); ta.value = was.draft != null ? was.draft : CS.saved(was); done(); }}); }
        });
        paintConsigne(box);
    }
    const checkedCount = (o, list) => hintsOf(o, list).filter(h => h.checked).length;
    async function openAide(o) {
        let list = []; try { list = await o.hints(); } catch (_) { list = []; }
        const people = (o.people?.() || []).filter(p => p.person_id), sel = HINT_SEL.get(o.key) || {}; HINT_SEL.set(o.key, sel);
        let read = null;
        const dlg = ext.openDialog({eyebrow: i18n('LECTURE PAR L’IA'), title: `🧠 ${i18n('Aider l’IA à lire cet acte')}`, wide: true, submitLabel: `✨ ${i18n('Lire avec ces indices')}`, closeLabel: i18n('Lire sans'),
            body: `<div class="h-ia" data-ia>
                <p class="muted h-ia-use">${esc(i18n('Utilisé par « ✨ Lire » (lecture approfondie) et « 👁 Relire ligne à ligne ».'))}</p>
                <h4>${esc(i18n('Titre'))}</h4><input type="text" data-ia-title maxlength="200" value="${esc(o.title?.() || '')}" spellcheck="false" autocomplete="off" aria-label="${esc(i18n('Titre'))}">
                <h4>${esc(i18n('En quelques mots, de quoi parle l’acte ?'))}</h4><textarea data-ia-about rows="2" maxlength="600" placeholder="${esc(i18n('ex. Acte de notoriété de Bernard MAZAUD pour prouver qu’il est célibataire en vue de son mariage'))}" aria-label="${esc(i18n('En quelques mots, de quoi parle l’acte ?'))}">${esc(o.about?.() || '')}</textarea>
                <h4>${esc(i18n('Personnes déjà reliées à l’acte'))}</h4><div class="h-ia-pers">${people.length ? people.map(p => `<span>👤 <span data-i18n-off>${esc(p.name)}</span>${p.role ? ` <small class="muted">· ${esc(i18n(p.role, {ctx: 'role'}))}</small>` : ''}</span>`).join('') : `<span class="muted is-none">${esc(i18n('Aucune fiche reliée pour l’instant : « 🧭 Repérer », puis « 🔗 Relier… ».'))}</span>`}</div>
                <h4>${esc(i18n('Ce que la base sait déjà (indices)'))}</h4><div class="h-ia-hints" data-ia-hints></div>
                <div class="ui-notice ui-notice-warn h-txa-msg" role="note"><span class="ui-notice-ico" aria-hidden="true">⚠️</span><span><b>${esc(i18n('L’IA ne doit rien inventer.'))}</b> ${esc(i18n('Les indices servent seulement à lire un mot douteux. Un mot lu grâce à un indice reste marqué douteux [?] jusqu’à ce que tu le valides. Ce qui n’est pas sur l’image n’est jamais ajouté.'))}</span></div>
                <details class="h-ia-sent" data-ia-sentbox><summary>${esc(i18n('Voir ce qui est envoyé'))}</summary><pre data-ia-sent data-i18n-off></pre></details>
                ${consigneHtml()}
                <p class="muted h-ia-count" data-ia-count></p></div>`,
            onOpen: d => { d.querySelector('.modal-actions [data-h-close]')?.addEventListener('click', () => { read = false; }); d.addEventListener('close', () => { if (read !== null) o.onRead?.(read); }); },
            onSubmit: () => { read = true; }});
        const box = dlg.querySelector('[data-ia]');
        const paintHints = () => { const hs = hintsOf(o, list);
            box.querySelector('[data-ia-hints]').innerHTML = hs.length ? hs.map(h => `<label class="h-ia-hint"><input type="checkbox" data-ia-hint="${esc(h.key)}" ${h.checked ? 'checked' : ''}> <span>${h.icon} <b>${esc(i18n(h.label))} :</b> <span data-i18n-off>${esc(h.text)}</span></span></label>`).join('')
                : `<p class="muted">${esc(i18n('Rien encore : relie des personnes de l’acte à leur fiche pour que la base aide (mariages connus, façons d’écrire les noms, lieux…).'))}</p>`;
            const n = hs.filter(h => h.checked).length; box.querySelector('[data-ia-count]').textContent = i18n(n > 1 ? '{n} indices cochés' : '{n} indice coché', {n}); };
        let st = 0;
        const paintSent = () => { clearTimeout(st); st = setTimeout(async () => { const pre = box.querySelector('[data-ia-sent]'); if (!pre) return;
            try { const r = await A().api('tx_deep_prompt', {}, {method: 'POST', body: {language: o.lang?.() || 'fra', context: contextOf(o, list) || {}, ...(CS.text() ? {consigne: CS.text()} : {})}}); const res = r.result || r; pre.textContent = res.prompt || ''; if (res.base) { CS.base = res.base; CS.max = res.max || CS.max; paintConsigne(box); } } catch (e) { pre.textContent = e.message; } }, 150); };
        consigneWire(box, () => paintSent());
        box.addEventListener('change', e => { const k = e.target.dataset?.iaHint; if (!k) return; sel[k] = e.target.checked; paintHints(); paintSent(); o.onChange?.(); });
        box.addEventListener('input', e => { if (e.target.matches('[data-ia-title]')) o.setTitle?.(e.target.value); if (e.target.matches('[data-ia-about]')) o.setAbout?.(e.target.value); paintSent(); });
        paintHints(); paintSent();
        return dlg;
    }

    if (typeof document !== 'undefined' && !document.getElementById('h-tx-vprev-css')) { const st = document.createElement('style'); st.id = 'h-tx-vprev-css'; st.textContent = `
.h-tx-vhead{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}
.h-tx-vmode{margin-left:auto;display:inline-flex;border:1.5px solid color-mix(in srgb,currentColor 30%,transparent);border-radius:14px;overflow:hidden}
.h-tx-vmode button{font:600 12px system-ui;border:0;background:transparent;color:inherit;padding:2px 9px;min-height:0;cursor:pointer;box-shadow:none}
.h-tx-vmode button[aria-checked="true"]{background:#6929c4;color:#fff}
.h-tx-vro.is-lines{max-height:300px;padding:4px 0}
.h-tx-vapprox{margin:0 8px 4px;font:600 11.5px system-ui;color:#6929c4}
.h-tx-vlines{font:14px/1.65 Georgia,serif;color:var(--ink,#1d1d1f)}
.h-tx-vl{display:grid;grid-template-columns:34px minmax(0,1fr);gap:6px;padding:0 8px 0 0}
.h-tx-vn{text-align:right;font:500 11px/1.65rem system-ui,sans-serif;color:#8e8e93;font-variant-numeric:tabular-nums;user-select:none}
.h-tx-vl.is-approx .h-tx-vn::before{content:'≈ ';opacity:.6}
.h-tx-vl.is-sep .h-tx-vt{text-align:center;font:600 11.5px/1.65rem system-ui;color:var(--muted,#666);letter-spacing:.05em}
.h-tx-vlines mark.h-tx-zm{background:color-mix(in srgb,var(--zc) 40%,transparent);color:inherit;padding:0;box-decoration-break:clone;-webkit-box-decoration-break:clone}
:root[data-theme="dark"] .h-tx-vlines mark.h-tx-zm{background:color-mix(in srgb,var(--zc) 38%,#24272c)}
:root[data-theme="dark"] .h-tx-vn{color:#8e9299}:root[data-theme="dark"] .h-tx-vlines{color:inherit}:root[data-theme="dark"] .h-tx-vapprox{color:#b99af0}
:root .h-tx-vprev .h-tx-vbtns{display:flex;flex-wrap:wrap;gap:6px}
:root .h-tx-vprev .h-tx-vbtns .button.small{min-height:0;padding:3px 10px;font:600 12px system-ui;letter-spacing:0;text-transform:none;border-width:1.5px;border-radius:14px;box-shadow:none;transform:none;white-space:nowrap}
:root .h-tx-vprev .h-tx-vbtns .button.small:hover{transform:none;box-shadow:none;filter:brightness(.97)}
:root .h-tx-vprev .h-tx-vbtns .button.small.secondary:not(.danger){border-color:color-mix(in srgb,currentColor 30%,transparent)}
:root .h-tx-vprev .h-tx-vbtns .button.small.danger{background:transparent;color:#b0152a;border-color:color-mix(in srgb,#b0152a 45%,transparent)}
:root .h-tx-vprev .h-tx-vbtns .button.small.danger:hover{background:color-mix(in srgb,#b0152a 10%,transparent)}
:root[data-theme="dark"] .h-tx-vprev .h-tx-vbtns .button.small.danger{color:#ff8a95;border-color:color-mix(in srgb,#ff8a95 45%,transparent)}
@media (max-width:600px){.h-tx-vmode{margin-left:0}}
`; document.head.appendChild(st); }

    ext.txCtx = {REASONS, reasonOf, reasonGuess, reasonHtml, whyHtml, reasonHint, WCOL_KEY, WORD_COLORS, wordColor, setWordColor, wordColorHtml, wordBoxes, wordsOfLine, wordAt, doubtWords, hintTitle, roHtml,
        chipOf, metaLines, versionsStrip, versionLines, VLINES_KEY, removeVersions, relinkZones, openAide, contextOf, checkedCount, hintsOf, consigne: CS};
})();
