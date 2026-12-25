/* LCNDA — 🧩 Sortes de champs, lot C (25 à 35) pour les blocs faits soi-même, déclarées dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus_c.php). Outillage commun (menu de choix d'un média, envoi par upload.php,
 * ↶ Annuler) : LCNDA_EXT.champsKit (heritage-champs-textes.js, chargé avant). Styles : posés par ce fichier (#h-fx-c-css).
 *   25 🌐 Traduction côte à côte (paragraphe face à paragraphe, deux langues)
 *   26 📃 Transcription ligne à ligne numérotée : lettres ajoutées entre [crochets] (lecture développée / telle qu'écrite) ; les abréviations
 *      connues soulignées, leur sens au survol (existait déjà : le dictionnaire de la lecture automatique LCNDA_LECTURE et « 📖 Mon glossaire »)
 *   28 📖 Mot ancien expliqué : le sens proposé par l'Aide à la lecture des actes anciens (existait déjà : LCNDA_AIDE_LECTURE, ext.readingAid)
 *   29 ⚖️ Hypothèses pour / contre (comme le « Pour et contre » des enquêtes : mêmes degrés de certitude, même solidité)
 *   30 ▦ Code QR imprimable vers la fiche (existait déjà : le générateur de codes QR de l'app, ext.qr — rien en ligne) ; 🖨 et 📐 atelier
 *   31 ◧ Avant / après avec curseur
 *   Pas de sorte en plus, un réglage d'une sorte qui existait déjà (heritage-champs-medias.js, reprise par extend()) :
 *   32 🎙 « Enregistrer sa voix » + 🗣 transcription minutée cliquable (témoignage oral ; 🔒 témoin vivant : jamais en consultation)
 *   33 📎 « Fichier » + 📑 un PDF ouvert à la bonne page · 35 🖼 « Un média de l'app » + 🎞 diaporama, ordre et légendes
 *   27 (citation avec sa source) et 34 (objet de famille) : des assemblages de champs existants, laissés aux futurs « 📦 tout fait ».
 * Essais : tests/test-champs-plus-c.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const F = window.LCNDA_FIELDS, K = window.LCNDA_EXT?.champsKit; if (!F || !K) return;
    const {esc, T, arr, obj, fold} = F;
    const {mediaSrc, undo, pickMedia, upload, json, nl, btn} = K;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const changed = box => box.dispatchEvent(new Event('fx-change', {bubbles: true}));
    const ro = () => F.readOnly();
    const ref = v => { const o = obj(v); return Number(o.id) > 0 ? o : null; };
    const refJson = o => JSON.stringify(o && Number(o.id) > 0 ? {id: Number(o.id), f: o.f || '', t: o.t || '', mt: o.mt || ''} : {});
    const itemRef = (it, mt) => (it && it.filename ? {id: Number(it.id) || 0, f: it.filename, t: it.title || '', mt: mt || it.media_type || ''} : {});
    const mmss = s => { s = Math.max(0, Math.round(Number(s) || 0)); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const lab = (txt, inner, cls = 'h-fx-sub') => `<label class="${cls}">${esc(T(txt))}${inner}</label>`;
    const toast = (m, k) => A().toast?.(m, k);
    const httpOk = u => /^https?:\/\/[^\s<>"'`]+$/i.test(String(u || '')) && String(u).length <= 600;
    /** une image de l'app (🔍 la visionneuse au clic, comme les autres champs) */
    const zoomImg = (o, cls = '') => (o && o.f ? `<button type="button" class="h-fx-cimg ${cls}" data-fx-zoom="${esc(o.f)}" data-fx-zoom-id="${Number(o.id) || 0}" data-fx-zoom-t="${esc(o.t || '')}" title="${esc(T('🔍 Voir en grand'))}"><img src="${esc(mediaSrc(o.f))}" alt="${esc(o.t || '')}" loading="lazy"></button>` : '');

    /* ═════════ les styles (bordures noires, coins carrés, rien ne déborde à 390 px, thème sombre par les variables de l'app) ═════════ */
    const CSS = `
.h-fx-c { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; min-width: 0; }
.h-fx-c .ui-badge { white-space: normal; max-width: 100%; }
.h-fx-c textarea, .h-fx-c input:not([type=checkbox]):not([type=radio]):not([type=range]), .h-fx-c select { width: 100%; min-width: 0; box-sizing: border-box; }
.h-fx-c .h-fx-sub { display: grid; gap: 4px; min-width: 0; }
.h-fx-c2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; min-width: 0; }
@media (max-width: 560px) { .h-fx-c2 { grid-template-columns: minmax(0, 1fr); } }
.h-fx-cbar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 0; min-width: 0; }
.h-fx-cbar > * { min-width: 0; }
.h-fx-tr { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); border: 2px solid var(--ink); font-weight: normal; }
.h-fx-tr > div { padding: 6px 8px; overflow-wrap: anywhere; line-height: 1.45; border-top: 1px solid var(--ink); }
.h-fx-tr > div:nth-child(odd) { border-right: 1px solid var(--ink); font-family: Georgia, serif; }
.h-fx-tr > .h-fx-trh { border-top: 0; font-weight: 700; background: var(--paper); font-family: inherit; }
.h-fx-txlines { margin: 0; padding-left: 3.2em; font-family: Georgia, serif; line-height: 1.55; font-weight: normal; }
.h-fx-txlines li { overflow-wrap: anywhere; padding-left: 4px; }
.h-fx-txlines li::marker { color: var(--muted); font-size: .85em; font-family: system-ui, sans-serif; }
.h-fx-txadd { font-style: italic; text-decoration: underline dotted; }
.h-fx-tx.is-raw .h-fx-txadd { display: none; }
abbr.h-fx-txabbr { text-decoration: underline dotted var(--blue); cursor: help; }
.h-fx-tx-bar { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 4px; }
.h-fx-tx-bar [aria-pressed=true] { background: var(--ink); color: var(--card-bg); }
.h-fx-txprev { border: 1px dashed var(--ink); padding: 6px 8px; max-height: 14em; overflow: auto; }
.h-fx-word { margin: 0; font-weight: normal; overflow-wrap: anywhere; }
.h-fx-word dfn { font-style: normal; font-weight: 700; font-family: Georgia, serif; }
.h-fx-sugg { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.h-fx-sugg button { text-align: left; white-space: normal; max-width: 100%; overflow-wrap: anywhere; }
.h-fx-hyps { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.h-fx-hyp { border: 2px solid var(--ink); padding: 8px; display: grid; gap: 6px; min-width: 0; background: var(--card-bg); }
.h-fx-hyphead { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-width: 0; }
.h-fx-hyphead b, .h-fx-hyphead input { flex: 1 1 12em; min-width: 0; overflow-wrap: anywhere; }
.h-fx-hyphead select { flex: 0 1 auto; width: auto !important; }
.h-fx-hcol h4 { margin: 0 0 2px; font-size: .95em; }
.h-fx-hcol ul { margin: 0; padding-left: 1.2em; font-weight: normal; overflow-wrap: anywhere; }
.h-fx-hsol { margin: 0; font-weight: normal; }
.h-fx-hsol.is-strong { color: var(--green, #1a7f37); } .h-fx-hsol.is-weak { color: var(--red, #c0261c); }
.h-fx-qr { margin: 0; display: grid; justify-items: start; gap: 6px; font-weight: normal; max-width: 100%; }
.h-fx-qr .h-fx-qrimg { width: 140px; max-width: 100%; border: 2px solid var(--ink); background: #fff; line-height: 0; }
.h-fx-qr .h-fx-qrimg svg { width: 100%; height: auto; display: block; }
.h-fx-qr figcaption { overflow-wrap: anywhere; }
.h-fx-qrinfo { overflow-wrap: anywhere; }
.h-fx-ba { position: relative; display: block; max-width: 100%; border: 2px solid var(--ink); line-height: 0; overflow: hidden; background: var(--paper); --pos: 50%; }
.h-fx-ba > img { display: block; width: 100%; height: auto; }
.h-fx-ba-top { position: absolute; inset: 0; clip-path: inset(0 calc(100% - var(--pos)) 0 0); }
.h-fx-ba-top img { width: 100%; height: 100%; object-fit: cover; display: block; }
.h-fx-ba-line { position: absolute; top: 0; bottom: 0; left: var(--pos); width: 3px; margin-left: -1px; background: #fff; box-shadow: 0 0 0 1px #000; pointer-events: none; }
.h-fx-ba-lab { position: absolute; top: 6px; background: #000; color: #fff; font-size: 12px; line-height: 1.4; padding: 1px 6px; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h-fx-ba-lab.is-a { left: 6px; } .h-fx-ba-lab.is-b { right: 6px; }
.h-fx-ba-range { position: absolute; left: 0; right: 0; bottom: 4px; width: calc(100% - 8px); margin: 0 4px; }
.h-fx-ba-print { display: none; }
.h-fx-cimg { display: block; padding: 0; border: 2px solid var(--ink); background: var(--paper); cursor: zoom-in; max-width: 100%; line-height: 0; }
.h-fx-cimg img { display: block; max-width: 100%; height: auto; }
.h-fx-oh { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; font-weight: normal; }
.h-fx-oh li { display: flex; gap: 8px; align-items: baseline; min-width: 0; padding: 2px 4px; }
.h-fx-oh li > span { min-width: 0; overflow-wrap: anywhere; }
.h-fx-oh li.is-now { background: var(--paper); outline: 2px solid var(--blue); }
.h-fx-ohtime { flex: none; font-variant-numeric: tabular-nums; border: 1px solid var(--ink); background: var(--card-bg); color: var(--blue); padding: 0 6px; cursor: pointer; }
.h-fx-ohv audio, .h-fx-ohv video, .h-fx-ohed audio { width: 100%; max-width: 100%; }
.h-fx-hid { margin: 0; color: var(--muted); font-weight: normal; }
.h-fx-mp { display: grid; gap: 6px; font-weight: normal; min-width: 0; overflow-wrap: anywhere; }
.h-fx-mp p { margin: 0; }
.h-fx-mpframe { width: 100%; height: 70vh; max-height: 640px; border: 2px solid var(--ink); background: #fff; }
.h-fx-show { display: grid; gap: 4px; min-width: 0; }
.h-fx-show-track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; border: 2px solid var(--ink); background: var(--paper); scrollbar-width: thin; }
.h-fx-slide { flex: 0 0 100%; min-width: 0; margin: 0; scroll-snap-align: start; display: grid; justify-items: center; gap: 4px; padding: 6px; box-sizing: border-box; }
.h-fx-slide .h-fx-cimg { border: 0; background: none; }
.h-fx-slide img { max-height: 50vh; object-fit: contain; }
.h-fx-slide figcaption { font-weight: normal; text-align: center; overflow-wrap: anywhere; }
.h-fx-slist { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.h-fx-srow { display: flex; gap: 6px; align-items: center; min-width: 0; }
.h-fx-srow img { width: 56px; height: 42px; object-fit: cover; flex: none; border: 1px solid var(--ink); }
.h-fx-srow input { flex: 1 1 auto; min-width: 0; }
.h-fx-srow .h-row-actions { display: inline-flex; flex: none; }
.h-fx-slab { flex: none; min-width: 1.6em; text-align: center; font-weight: 700; }
@media print {
  .h-fx-ba-range, .h-fx-ba-line, .h-fx-tx-bar, [data-fx-qrtools], [data-fx-mpframe] { display: none !important; }
  .h-fx-ba { display: none; } .h-fx-ba-print { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .h-fx-show-track { display: grid; grid-template-columns: 1fr 1fr; overflow: visible; } .h-fx-show-bar { display: none; }
}`;
    if (!document.getElementById('h-fx-c-css')) { const st = document.createElement('style'); st.id = 'h-fx-c-css'; st.textContent = CSS; document.head.appendChild(st); }

    /* ═════════ 25 🌐 Traduction côte à côte ═════════ */
    const MORE_LANGS = [['el', 'Grec'], ['he', 'Hébreu'], ['yi', 'Yiddish'], ['ru', 'Russe'], ['gsw', 'Alsacien']];
    const langs = () => { const base = arr(window.LCNDA_FORMATS?.LANGS).length ? arr(window.LCNDA_FORMATS.LANGS) : [['fr', 'Français'], ['la', 'Latin']]; const seen = new Set(base.map(x => x[0])); return [...base, ...MORE_LANGS.filter(x => !seen.has(x[0]))]; };
    const langName = c => { const l = langs().find(x => x[0] === c); return l ? T(l[1]) : String(c || ''); };
    const langSel = (attrs, cur) => `<select ${attrs}>${langs().map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`;
    const paras = s => String(s || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
    F.register({type: 'translation', icon: '🌐', label: 'Traduction côte à côte', help: 'Le texte d’origine (latin, occitan…) et sa traduction, paragraphe en face de paragraphe', cat: 'text', full: true,
        defaults: () => ({lsrc: 'la', ltr: 'fr'}),
        editorHtml: f => `<label>${esc(T('Langue du texte d’origine'))}${langSel('data-be="lsrc"', f.lsrc || 'la')}</label><label>${esc(T('Langue de la traduction'))}${langSel('data-be="ltr"', f.ltr || 'fr')}</label>`,
        valueEditorHtml: (f, v, c) => { const o = obj(v);
            return `<div class="h-fx-c h-fx-tred"><div class="h-fx-c2"><div class="h-fx-c">${lab('Texte d’origine', langSel(`name="${c.name}_from"`, o.from || f.lsrc || 'la'))}<textarea name="${c.name}" rows="6" aria-label="${esc(T('Texte d’origine'))}" placeholder="${esc(T('Anno domini millesimo…'))}"${c.req}>${esc(o.src || '')}</textarea></div>
                <div class="h-fx-c">${lab('Traduction', langSel(`name="${c.name}_to"`, o.to || f.ltr || 'fr'))}<textarea name="${c.name}_tr" rows="6" aria-label="${esc(T('Traduction'))}" placeholder="${esc(T('L’an du Seigneur mil…'))}">${esc(o.tr || '')}</textarea></div></div>
                <small class="muted">${esc(T('Une ligne vide sépare les paragraphes : chacun est montré en face de sa traduction.'))}</small></div>`; },
        readValue: (box, f, c) => { const s = val(box, c.name); if (!s) return undefined; const src = s.value.trim(), tr = (val(box, `${c.name}_tr`)?.value || '').trim(); return src || tr ? {src, tr, from: val(box, `${c.name}_from`)?.value || f.lsrc || 'la', to: val(box, `${c.name}_to`)?.value || f.ltr || 'fr'} : ''; },
        isEmpty: (f, v) => !String(obj(v).src || '').trim() && !String(obj(v).tr || '').trim(),
        renderHtml: (f, v) => { const o = obj(v), a = paras(o.src), b = paras(o.tr), n = Math.max(a.length, b.length); if (!n) return '';
            let h = `<div class="h-fx-trh">${esc(langName(o.from || f.lsrc))}</div><div class="h-fx-trh">${esc(langName(o.to || f.ltr))}</div>`;
            for (let i = 0; i < n; i++) h += `<div lang="${esc(o.from || '')}">${nl(a[i] || '')}</div><div lang="${esc(o.to || '')}">${nl(b[i] || '')}</div>`;
            return `<div class="h-fx-tr">${h}</div>`; },
        toText: (f, v) => { const o = obj(v); return [o.src ? `${langName(o.from || f.lsrc)} : ${o.src}` : '', o.tr ? `${langName(o.to || f.ltr)} : ${o.tr}` : ''].filter(Boolean).join('\n'); }});

    /* ═════════ 26 📃 Transcription ligne à ligne ═════════ */
    const gloMine = () => { try { const a = JSON.parse(localStorage.getItem('genealogie-tx-glossaire') || '[]'); return Array.isArray(a) ? a.filter(x => x && x.w && x.m).slice(0, 500) : []; } catch (_) { return []; } };
    /** le sens d'une abréviation connue : « 📖 Mon glossaire » d'abord, puis le dictionnaire de la lecture automatique (mots finis par un point,
     *  ou sans voyelle comme « Vve », « Md » : jamais un mot courant) */
    function abbrMeaning(tok, mine) {
        const k = fold(tok).replace(/\.$/, ''); if (k.length < 2) return '';
        const m = mine.find(x => fold(x.w).replace(/\.$/, '') === k); if (m) return String(m.m);
        const L = window.LCNDA_LECTURE; if (!L?.expandAbbrev) return '';
        if (!/\.$/.test(tok) && !/^[^aeiouy0-9]+e?$/.test(k)) return '';
        const e = L.expandAbbrev(tok); return e ? String(e.value) : '';
    }
    function txLineHtml(line, abbr, mine) {
        return String(line).split(/(\[[^\]\n]{0,80}\])/).map(seg => {
            if (/^\[.*\]$/.test(seg)) return `<span class="h-fx-txadd">${esc(seg.slice(1, -1))}</span>`;
            if (!abbr) return esc(seg);
            return seg.split(/([\p{L}\d°]+\.?)/u).map(w => { const m = /[\p{L}]/u.test(w) ? abbrMeaning(w, mine) : ''; return m ? `<abbr class="h-fx-txabbr" title="${esc(m)}">${esc(w)}</abbr>` : esc(w); }).join('');
        }).join('');
    }
    const txOf = v => { const o = Array.isArray(v) ? {lines: v} : obj(v); return {lines: arr(o.lines).map(x => String(x ?? '')), start: Math.max(1, Math.round(Number(o.start) || 1))}; };
    const txLines = (t, abbr) => { const mine = abbr ? gloMine() : []; return `<ol class="h-fx-txlines" start="${t.start}">${t.lines.map(l => `<li>${txLineHtml(l, abbr, mine) || '&nbsp;'}</li>`).join('')}</ol>`; };
    F.register({type: 'transcript', icon: '📃', label: 'Transcription ligne à ligne', help: 'Le texte recopié ligne par ligne, numéroté ; les lettres ajoutées entre [crochets]', cat: 'text', full: true,
        defaults: () => ({abbr: true}),
        editorHtml: f => `<label class="checkbox-line span-2"><input type="checkbox" data-be="abbr" ${f.abbr !== false ? 'checked' : ''}> ${esc(T('Souligner les abréviations connues de l’app, leur sens au survol'))}</label>`,
        valueEditorHtml: (f, v, c) => { const t = txOf(v);
            return `<div class="h-fx-c h-fx-txed"><small class="muted">${esc(T('Une ligne du document = une ligne ici. Les lettres que tu ajoutes vont entre crochets : « Pierre Maz[aud] lab[oureu]r ».'))}</small>
                <textarea name="${c.name}" rows="8" spellcheck="false" aria-label="${esc(f.label)}"${c.req}>${esc(t.lines.join('\n'))}</textarea>
                <p class="h-fx-cbar">${lab('Numéro de la première ligne', `<input type="number" name="${c.name}_start" min="1" max="99999" value="${t.start}">`)}</p>
                <div class="h-fx-txprev" data-fx-txprev aria-live="polite">${t.lines.length ? txLines(t, f.abbr !== false) : ''}</div></div>`; },
        bind: (box, f, c) => { const ta = val(box, c.name), st = val(box, `${c.name}_start`), pv = box.querySelector('[data-fx-txprev]'); if (!ta || !pv) return;
            const draw = () => { const lines = ta.value.split('\n'); pv.innerHTML = ta.value.trim() ? txLines({lines, start: Math.max(1, Number(st.value) || 1)}, f.abbr !== false) : ''; };
            ta.addEventListener('input', draw); st.addEventListener('input', draw); },
        readValue: (box, f, c) => { const ta = val(box, c.name); if (!ta) return undefined; const lines = ta.value.replace(/\r/g, '').split('\n').map(x => x.replace(/\s+$/, ''));
            while (lines.length && !lines[lines.length - 1].trim()) lines.pop(); while (lines.length && !lines[0].trim()) lines.shift();
            return lines.length ? {lines, start: Math.max(1, Math.round(Number(val(box, `${c.name}_start`)?.value) || 1))} : ''; },
        isEmpty: (f, v) => !txOf(v).lines.some(x => x.trim()),
        renderHtml: (f, v) => { const t = txOf(v); if (!t.lines.length) return '';
            const bar = t.lines.some(l => /\[[^\]]*\]/.test(l)) ? `<div class="h-fx-tx-bar" role="group" aria-label="${esc(T('Lecture', {ctx: 'texte'}))}"><button type="button" class="button small secondary" data-fx-txmode="exp" aria-pressed="true">${esc(T('Développée'))}</button><button type="button" class="button small secondary" data-fx-txmode="raw" aria-pressed="false">${esc(T('Telle qu’écrite'))}</button></div>` : '';
            return `<div class="h-fx-tx">${bar}${txLines(t, f.abbr !== false)}</div>`; },
        toText: (f, v) => { const t = txOf(v); return t.lines.map((l, i) => `${t.start + i}. ${l.replace(/[[\]]/g, '')}`).join('\n'); }});
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fx-txmode]'); if (!b) return; const box = b.closest('.h-fx-tx'); if (!box) return;
        box.classList.toggle('is-raw', b.dataset.fxTxmode === 'raw'); box.querySelectorAll('[data-fx-txmode]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });

    const P = () => window.LCNDA_PICKER;

    /* ═════════ 28 📖 Mot ancien expliqué (le glossaire de l'app) ═════════ */
    const KIND_ICON = {mot: '📖', formule: '📜', abrev: '✂️', mois: '📅', nombre: '🔢', parente: '👪', metier: '🔨', vieux: '📖'};
    /** ce que le glossaire de l'app propose pour un mot : « 📖 Mon glossaire » puis le dictionnaire de l'Aide à la lecture */
    function glossary(q) {
        const k = fold(q); if (k.length < 2) return [];
        const mine = gloMine().filter(x => fold(x.w).startsWith(k)).slice(0, 3).map(x => ({t: String(x.w), d: String(x.m), from: 'mine', ic: '📖'}));
        let app = []; try { app = arr(window.LCNDA_AIDE_LECTURE?.search(q, {limit: 12})).filter(x => x.type === 'entry').slice(0, 6).map(x => ({t: String(x.item.t), d: String(window.LCNDA_AIDE_LECTURE.sens?.(x.item.d) ?? x.item.d), from: 'app', ic: KIND_ICON[x.item.k] || '📖', lang: x.item.lang})); } catch (_) {}
        return [...mine, ...app];
    }
    const FROM = {app: 'Aide à la lecture de l’app', mine: 'Mon glossaire'};
    F.register({type: 'oldword', icon: '📖', label: 'Mot ancien expliqué', help: 'Un vieux mot, une abréviation ou une formule d’acte, et ce qu’il veut dire', cat: 'text', full: true,
        valueEditorHtml: (f, v, c) => { const o = obj(v);
            return `<div class="h-fx-c h-fx-wed" data-fx-word><input type="hidden" name="${c.name}_from" value="${esc(o.from || '')}">
                <div class="h-fx-c2">${lab('Le mot', `<input name="${c.name}" maxlength="80" autocomplete="off" value="${esc(o.w || '')}" placeholder="${esc(T('laboureur, Vve, led.…'))}"${c.req}>`)}${lab('Tel qu’il est écrit dans l’acte (facultatif)', `<input name="${c.name}_ex" maxlength="500" value="${esc(o.ex || '')}" placeholder="${esc(T('« Pierre MAZAUD laboureur »'))}">`)}</div>
                <div class="h-fx-sugg" data-fx-sugg aria-live="polite"></div>
                ${lab('Ce qu’il veut dire', `<textarea name="${c.name}_m" rows="2" maxlength="1000">${esc(o.m || '')}</textarea>`)}
                ${ext.readingAid?.open ? `<p class="h-fx-cbar"><button type="button" class="button small secondary" data-fx-wopen>📜 ${esc(T('Ouvrir l’aide à la lecture'))}</button></p>` : ''}</div>`; },
        bind: (box, f, c) => { const w = val(box, c.name), m = val(box, `${c.name}_m`), from = val(box, `${c.name}_from`), sg = box.querySelector('[data-fx-sugg]'); if (!w || !sg) return;
            let list = [], tm = 0;
            const draw = () => { list = glossary(w.value); sg.innerHTML = list.length ? `<small class="muted">${esc(T('Le glossaire de l’app propose :'))}</small>${list.map((x, i) => `<button type="button" class="button small secondary" data-fx-wpick="${i}">${x.ic} <b>${esc(x.t)}</b> — ${esc(x.d.length > 90 ? x.d.slice(0, 88) + '…' : x.d)}</button>`).join('')}` : (w.value.trim().length >= 2 ? `<small class="muted">${esc(T('Rien dans le glossaire de l’app : écris le sens toi-même.'))}</small>` : ''); };
            w.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 200); });
            m.addEventListener('input', () => { from.value = ''; });
            box.addEventListener('click', e => { const b = e.target.closest('[data-fx-wpick]'); if (b) { const x = list[Number(b.dataset.fxWpick)]; if (!x) return; const before = m.value, bf = from.value; m.value = x.d; from.value = x.from; fire(m); from.value = x.from;
                    if (before && before !== x.d) undo(T('Sens remplacé par celui du glossaire'), () => { m.value = before; from.value = bf; }); return; }
                if (e.target.closest('[data-fx-wopen]')) ext.readingAid.open({tab: 'dict', q: w.value.trim()}); });
            if (w.value.trim() && !m.value.trim()) draw(); },
        readValue: (box, f, c) => { const w = val(box, c.name); if (!w) return undefined; const o = {w: w.value.trim(), m: (val(box, `${c.name}_m`)?.value || '').trim(), from: val(box, `${c.name}_from`)?.value || '', ex: (val(box, `${c.name}_ex`)?.value || '').trim()}; return o.w || o.m ? o : ''; },
        isEmpty: (f, v) => !String(obj(v).w || '').trim() && !String(obj(v).m || '').trim(),
        renderHtml: (f, v) => { const o = obj(v); if (!o.w && !o.m) return '';
            return `<p class="h-fx-word"><dfn>${esc(o.w || '')}</dfn>${o.m ? ` — ${nl(o.m)}` : ''}${o.ex ? `<br><small class="muted">${esc(T('Dans l’acte :'))} ${esc(o.ex)}</small>` : ''}${FROM[o.from] ? ` <small class="muted">(${esc(T(FROM[o.from]))})</small>` : ''}</p>`; },
        toText: (f, v) => { const o = obj(v); return `${o.w || ''}${o.m ? ` : ${o.m}` : ''}`.trim(); }});

    /* ═════════ 29 ⚖️ Hypothèses pour / contre ═════════ */
    const CERT0 = {tocheck: ['À vérifier', 'yellow', '❓'], proved: ['Prouvé', 'green', '✅'], probable: ['Probable', 'blue', '👍'], possible: ['Possible', 'yellow', '🤔'], refuted: ['Réfuté', 'red', '⛔']};
    const CERT = () => { const c = ext.preuve?.CERT; return c && typeof c === 'object' && Object.keys(CERT0).every(k => c[k]) ? c : CERT0; };
    const hypsOf = v => arr(v).map(h => obj(h)).map(h => ({h: String(h.h || ''), cert: CERT0[h.cert] ? h.cert : 'tocheck', pro: arr(h.pro).map(String).filter(x => x.trim()), con: arr(h.con).map(String).filter(x => x.trim())})).filter(h => h.h.trim() || h.pro.length || h.con.length);
    /** la solidité : comme le « Pour et contre » des enquêtes, sans le poids de chaque indice (chacun compte pour un) */
    const solid = h => { const p = h.pro.length, n = h.con.length; if (!p && !n) return null; return n >= p ? ['weak', T('fragile : les indices contre pèsent autant')] : p - n >= 3 && !n ? ['strong', T('solide')] : p - n >= 2 ? ['mid', T('assez solide')] : ['weak', SENS('fragile', 'weak')]; };
    const hypCard = (h = {h: '', cert: 'tocheck', pro: [], con: []}) => `<li class="h-fx-hyp" data-fx-hyp><div class="h-fx-hyphead"><input data-fx-hh maxlength="200" value="${esc(h.h)}" placeholder="${esc(T('Une hypothèse… (ex. Pierre est le fils de Jean)'))}" aria-label="${esc(T('Hypothèse'))}">
        <select data-fx-hcert aria-label="${esc(T('Où en est cette hypothèse'))}">${Object.entries(CERT()).map(([k, x]) => `<option value="${k}" ${k === h.cert ? 'selected' : ''}>${esc(x[2] || '')} ${esc(T(x[0]))}</option>`).join('')}</select>${btn('data-fx-hdel', '✕', T('Retirer l’hypothèse'))}</div>
        <div class="h-fx-c2">${lab('👍 Pour (un indice par ligne)', `<textarea data-fx-hpro rows="3">${esc(h.pro.join('\n'))}</textarea>`)}${lab('👎 Contre (un indice par ligne)', `<textarea data-fx-hcon rows="3">${esc(h.con.join('\n'))}</textarea>`)}</div></li>`;
    const hypRead = box => [...box.querySelectorAll('[data-fx-hyp]')].map(li => ({h: li.querySelector('[data-fx-hh]').value.trim(), cert: li.querySelector('[data-fx-hcert]').value, pro: li.querySelector('[data-fx-hpro]').value.split('\n').map(x => x.trim()).filter(Boolean), con: li.querySelector('[data-fx-hcon]').value.split('\n').map(x => x.trim()).filter(Boolean)}));
    F.register({type: 'hypotheses', icon: '🤔', label: 'Hypothèses pour / contre', help: 'Une ou plusieurs hypothèses, leurs indices pour et contre, et où elles en sont', cat: 'text', full: true,
        valueEditorHtml: (f, v) => { const l = hypsOf(v); return `<div class="h-fx-c" data-fx-hyps><ol class="h-fx-hyps" data-fx-hlist>${(l.length ? l : [undefined]).map(hypCard).join('')}</ol><p class="h-fx-cbar"><button type="button" class="button small secondary" data-fx-hadd>＋ ${esc(T('Hypothèse'))}</button></p></div>`; },
        bind: box => { const list = box.querySelector('[data-fx-hlist]'); if (!list) return;
            box.addEventListener('click', e => {
                if (e.target.closest('[data-fx-hadd]')) { if (list.children.length >= 30) return; list.insertAdjacentHTML('beforeend', hypCard()); list.lastElementChild.querySelector('[data-fx-hh]').focus(); changed(box); return; }
                const del = e.target.closest('[data-fx-hdel]'); if (!del) return; const li = del.closest('[data-fx-hyp]'), next = li.nextElementSibling, name = li.querySelector('[data-fx-hh]').value.trim();
                li.remove(); changed(box); undo(T('Hypothèse « {h} » retirée', {h: name || T('sans nom')}), () => { if (next && next.parentNode === list) list.insertBefore(li, next); else list.appendChild(li); changed(box); });
            }); },
        readValue: box => (box.querySelector('[data-fx-hlist]') ? hypsOf(hypRead(box)) : undefined),
        isEmpty: (f, v) => !hypsOf(v).length,
        renderHtml: (f, v, ctx) => { const l = hypsOf(v); if (!l.length) return ''; const C = CERT();
            // 🤔 Voir aussi : sur une fiche de personne, les autres endroits qui pèsent des hypothèses pour elle (app-liens-outils.js ; rien s'il n'y a rien)
            const pid = Number(ctx?.detail?.person?.id) || 0, also = pid ? (window.LCNDA_EXT?.liensOutils?.hypoAlso?.({person_id: pid}) || '') : '';
            return `<ol class="h-fx-hyps">${l.map(h => { const s = solid(h), c = C[h.cert] || CERT0.tocheck, col = (list, t) => `<div class="h-fx-hcol"><h4>${t}</h4><ul>${list.map(x => `<li>${esc(x)}</li>`).join('') || '<li class="muted">—</li>'}</ul></div>`;
                return `<li class="h-fx-hyp"><div class="h-fx-hyphead"><b>🧪 ${esc(h.h || T('Hypothèse'))}</b><span class="ui-badge is-${esc(c[1])}">${esc(c[2] || '')} ${esc(T(c[0]))}</span></div>${s ? `<p class="h-fx-hsol is-${s[0]}">${esc(T('Solidité de la preuve : {s}', {s: s[1]}))}</p>` : ''}<div class="h-fx-c2">${col(h.pro, '👍 ' + esc(T('Pour')))}${col(h.con, '👎 ' + esc(T('Contre')))}</div></li>`; }).join('')}</ol>${also}`; },
        toText: (f, v) => hypsOf(v).map(h => `🧪 ${h.h} (${T((CERT()[h.cert] || CERT0.tocheck)[0])})${h.pro.length ? ` — ${T('Pour')} : ${h.pro.join(', ')}` : ''}${h.con.length ? ` — ${T('Contre')} : ${h.con.join(', ')}` : ''}`).join(' ; ')});

    /* ═════════ 30 ▦ Code QR imprimable vers la fiche (le générateur de l'app : rien n'est envoyé en ligne) ═════════ */
    const pidOf = ctx => Number(ctx?.entry?.person_id) || Number(A().state?.currentPersonId) || 0;
    /** l'adresse de la fiche : l'adresse de l'app vue d'un téléphone (réglage du champ) ou celle de cet écran, puis #personnes/… */
    const ficheUrl = (f, pid) => { const base = httpOk(f.base) ? String(f.base) : location.href; return pid ? `${base.replace(/[#].*$/, '')}#personnes/${pid}` : ''; };
    const qrContent = (f, o, pid) => (o.mode === 'url' ? (httpOk(o.url) ? o.url : '') : o.mode === 'text' ? String(o.text || '').trim() : ficheUrl(f, pid));
    const qrSvg = text => { if (!ext.qr?.svg || !text) return ''; try { return ext.qr.svg(text, {quiet: 4}).svg; } catch (_) { return ''; } };
    const QR_MODES = [['fiche', '👤 La fiche de la personne'], ['url', '🌐 Une adresse web'], ['text', '🔤 Un texte']];
    const qrInfo = (o, content) => (o.mode === 'fiche' ? T('Le code ouvre cette fiche dans l’app (sur cet ordinateur, ou sur un appareil de la maison si l’adresse de l’app est réglée dans l’Éditeur de blocs).') : o.mode === 'url' ? content : T('Le code contient ce texte : n’importe quel téléphone peut le lire, sans réseau.'));
    F.register({type: 'qrcode', icon: '▦', label: 'Code QR imprimable', help: 'Un code QR à imprimer (étiquette, album, objet) qui mène à la fiche, à une adresse ou à un texte', cat: 'graph',
        defaults: () => ({base: ''}),
        editorHtml: f => `<label class="span-2">${esc(T('Adresse de l’app vue d’un téléphone (facultatif)'))}<input type="url" data-be="base" value="${esc(f.base || '')}" placeholder="http://192.168.1.20:8080/"></label>`,
        valueEditorHtml: (f, v, c) => { const o = {mode: 'fiche', ...obj(v)};
            return `<div class="h-fx-c h-fx-qred"><fieldset class="h-fx-cbar"><legend class="pk-lab">${esc(T('Ce que le code ouvre'))}</legend>${QR_MODES.map(([k, l]) => `<label class="checkbox-line"><input type="radio" name="${c.name}_mode" value="${k}" ${o.mode === k ? 'checked' : ''}> ${esc(T(l))}</label>`).join('')}</fieldset>
                <label class="h-fx-sub" data-fx-qrm="url" ${o.mode === 'url' ? '' : 'hidden'}>${esc(T('Adresse'))}<input type="url" name="${c.name}_url" value="${esc(o.url || '')}" placeholder="https://…"></label>
                <label class="h-fx-sub" data-fx-qrm="text" ${o.mode === 'text' ? '' : 'hidden'}>${esc(T('Texte'))}<textarea name="${c.name}_text" rows="2" maxlength="200">${esc(o.text || '')}</textarea></label>
                ${lab('Légende sous le code (facultatif)', `<input name="${c.name}" maxlength="120" value="${esc(o.cap || '')}" placeholder="${esc(T('Pierre MAZAUD (1850-1912)'))}">`)}
                <figure class="h-fx-qr"><div class="h-fx-qrimg" data-fx-qrprev></div><figcaption class="muted h-fx-qrinfo" data-fx-qrinfo></figcaption></figure></div>`; },
        bind: (box, f, c) => { const pid = pidOf(c), pv = box.querySelector('[data-fx-qrprev]'), info = box.querySelector('[data-fx-qrinfo]'); if (!pv) return;
            const draw = () => { const o = readQr(box, c); box.querySelectorAll('[data-fx-qrm]').forEach(el => { el.hidden = el.dataset.fxQrm !== o.mode; });
                const t = qrContent(f, o, pid), s = qrSvg(t); pv.innerHTML = s; pv.hidden = !s;
                info.textContent = !t ? T('Rien à coder pour l’instant.') : !s ? `⚠️ ${T('Trop long pour un code QR : raccourcis le texte.')}` : qrInfo(o, t); };
            box.addEventListener('input', draw); box.addEventListener('change', draw); draw(); },
        readValue: (box, f, c) => { if (!val(box, c.name)) return undefined; const o = readQr(box, c); return o.mode === 'url' && !o.url ? '' : o.mode === 'text' && !o.text ? '' : o; },
        isEmpty: (f, v) => { const o = obj(v); return !o.mode || (o.mode === 'url' && !o.url) || (o.mode === 'text' && !o.text); },
        renderHtml: (f, v, ctx) => { const o = obj(v); if (!o.mode) return '';
            if (o.mode === 'fiche' && ro()) return ''; // 🔒 consultation : l'adresse de l'app de la maison n'est pas montrée
            const t = qrContent(f, o, pidOf(ctx)), s = qrSvg(t); if (!s) return t ? `<small class="muted">▦ ${esc(T('Le générateur de codes QR de l’app n’est pas chargé.'))}</small>` : '';
            const cap = o.cap || (o.mode === 'url' ? o.url : o.mode === 'text' ? o.text : '');
            return `<figure class="h-fx-qr"><div class="h-fx-qrimg" role="img" aria-label="${esc(T('Code QR : {x}', {x: cap || T('la fiche')}))}">${s}</div>${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}
                ${ro() ? '' : `<p class="h-fx-cbar no-print" data-fx-qrtools><button type="button" class="button small secondary" data-fx-qrprint data-fx-qr="${esc(t)}" data-fx-qrcap="${esc(cap)}">🖨 ${esc(T('Imprimer l’étiquette'))}</button><button type="button" class="button small secondary" data-fx-qrlayout data-fx-qr="${esc(t)}" data-fx-qrcap="${esc(cap)}">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></p>`}</figure>`; },
        toText: (f, v) => { const o = obj(v); if (!o.mode) return ''; return o.cap || (o.mode === 'url' ? o.url || '' : o.mode === 'text' ? o.text || '' : T('Code QR vers la fiche')); }});
    function readQr(box, c) { const mode = box.querySelector(`[name="${c.name}_mode"]:checked`)?.value || 'fiche', cap = (val(box, c.name)?.value || '').trim();
        return mode === 'url' ? {mode, url: (val(box, `${c.name}_url`)?.value || '').trim(), cap} : mode === 'text' ? {mode, text: (val(box, `${c.name}_text`)?.value || '').trim(), cap} : {mode, cap}; }
    /** 🖨 l'étiquette : la fenêtre d'impression de l'app ; 📐 l'atelier de mise en page (un cadre « QR code » modifiable + la légende) */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-fx-qrprint], [data-fx-qrlayout]'); if (!b || b.closest('form [data-fx]')) return;
        const text = b.dataset.fxQr || '', cap = b.dataset.fxQrcap || '', s = qrSvg(text); if (!s) return;
        if (b.matches('[data-fx-qrprint]')) {
            const html = `<div style="display:grid;justify-items:center;gap:4mm;padding:10mm;font-family:Georgia,serif"><div style="width:45mm;height:45mm">${s.replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"')}</div>${cap ? `<div style="font-size:12pt;text-align:center;max-width:80mm">${esc(cap)}</div>` : ''}</div>`;
            if (window.LCNDA_UI?.openPrintDialog) window.LCNDA_UI.openPrintDialog({title: cap || T('Code QR'), key: 'fx-qrcode', paper: 'A4', photos: false, html}); else toast(T('L’impression n’est pas encore prête.'), 'error');
            return;
        }
        const Kit = ext.layoutKit; if (!Kit?.openEditor) { toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
        try {
            const th = (Kit.THEMES || [])[0] || {}, doc = Kit.themeDoc(th, ''), bx = Kit.box(doc, 0), size = 50, src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s)));
            const qr = Kit.shapeItem('frame', {x: bx.x, y: bx.y, w: size, h: size, src, srcName: 'QR code', fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, lockRatio: true, name: 'QR code', qr: {kind: /^https?:/i.test(text) ? 'url' : 'text', text: text.slice(0, 600), person: 0, dark: '#000000', light: '#ffffff', quiet: 4}});
            const items = [qr]; if (cap) items.push(Kit.textItem({x: bx.x, y: bx.y + size + 4, w: Math.min(bx.w, 90), h: 16, html: `<p data-ps="ps-caption">${esc(cap)}</p>`, name: T('Légende')}));
            doc.title = cap || T('Code QR'); doc.pages = [{id: Kit.nid('p'), master: 'A', items}];
            Kit.openEditor({id: 0, name: cap || T('Code QR'), doc});
        } catch (err) { toast(err.message || String(err), 'error'); }
    });

    /* ═════════ 31 ◧ Avant / après avec curseur ═════════ */
    const baSide = (c, k, o, l, ph) => `<div class="h-fx-c" data-fx-baside="${k}"><input type="hidden" name="${c.name}_${k}" value="${esc(refJson(o))}"><span class="pk-lab">${esc(T(k === 'a' ? 'Avant' : 'Après'))}</span>${pickMedia(o?.id, 'image')}
        ${lab('Légende', `<input name="${c.name}_l${k}" maxlength="60" value="${esc(l || '')}" placeholder="${esc(T(ph))}">`)}</div>`;
    F.register({type: 'beforeafter', icon: '◧', label: 'Avant / après avec curseur', help: 'Deux photos du même endroit (une maison, une rue, un portrait restauré) comparées en glissant', cat: 'media', full: true,
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fx-c h-fx-baed"><input type="hidden" name="${c.name}" value="1"><div class="h-fx-c2">${baSide(c, 'a', ref(o.a), o.la, 'vers 1910')}${baSide(c, 'b', ref(o.b), o.lb, 'aujourd’hui')}</div></div>`; },
        bind: (box, f, c) => box.addEventListener('picker-change', e => { const side = e.target.closest('[data-fx-baside]'); if (!side) return; const h = val(side, `${c.name}_${side.dataset.fxBaside}`); if (!h) return; h.value = JSON.stringify(itemRef(e.detail?.item, 'image')); fire(h); }),
        readValue: (box, f, c) => { if (!val(box, c.name)) return undefined; const a = ref(json(val(box, `${c.name}_a`)?.value, {})), b = ref(json(val(box, `${c.name}_b`)?.value, {}));
            return a || b ? {a: a ? {id: a.id} : {}, b: b ? {id: b.id} : {}, la: (val(box, `${c.name}_la`)?.value || '').trim(), lb: (val(box, `${c.name}_lb`)?.value || '').trim()} : ''; },
        isEmpty: (f, v) => !ref(obj(v).a) && !ref(obj(v).b),
        renderHtml: (f, v) => { const o = obj(v), a = ref(o.a), b = ref(o.b); if (!a && !b) return '';
            const one = (m, l) => `<figure class="h-fx-c" style="margin:0">${zoomImg(m)}${l ? `<figcaption class="muted">${esc(l)}</figcaption>` : ''}</figure>`;
            if (!a || !b) return one(a || b, a ? o.la : o.lb);
            return `<div class="h-fx-ba" data-fx-ba><img src="${esc(mediaSrc(b.f))}" alt="${esc(`${T('Après')} ${o.lb || b.t || ''}`.trim())}" loading="lazy"><div class="h-fx-ba-top"><img src="${esc(mediaSrc(a.f))}" alt="${esc(`${T('Avant')} ${o.la || a.t || ''}`.trim())}" loading="lazy"></div><span class="h-fx-ba-line" aria-hidden="true"></span>
                <span class="h-fx-ba-lab is-a">${esc(o.la || T('Avant'))}</span><span class="h-fx-ba-lab is-b">${esc(o.lb || T('Après'))}</span><input type="range" class="h-fx-ba-range" data-fx-barange min="0" max="100" value="50" aria-label="${esc(T('Glisser pour comparer avant et après'))}"></div>
                <div class="h-fx-ba-print">${one(a, o.la || T('Avant'))}${one(b, o.lb || T('Après'))}</div>`; },
        toText: (f, v) => { const o = obj(v), a = ref(o.a), b = ref(o.b); return [a ? `${T('Avant')}${o.la ? ` (${o.la})` : ''} : ${a.t || a.f || ''}` : '', b ? `${T('Après')}${o.lb ? ` (${o.lb})` : ''} : ${b.t || b.f || ''}` : ''].filter(Boolean).join(' ; '); }});
    document.addEventListener('input', e => { const r = e.target.closest?.('[data-fx-barange]'); if (r) r.closest('[data-fx-ba]')?.style.setProperty('--pos', `${Math.max(0, Math.min(100, Number(r.value) || 0))}%`); });

    /* ═════════ 32, 33, 35 : des réglages des sortes « Médias » qui existaient déjà (heritage-champs-medias.js), pas de sorte en plus ═════════
     * La sorte garde tout ce qu'elle faisait ; le réglage ajoute sa saisie et son affichage (serveur : cpc_extend_media, lib/champs_plus_c.php). */
    /** reprendre une sorte déjà déclarée : over(old) → les fonctions remplacées (old = l'ancienne déclaration) */
    function extend(type, over) { const old = F.get(type); if (!old) return; const d = {}; Object.keys(old).forEach(k => { d[k] = old[k]; }); F.register(Object.assign(d, over(old))); }
    const subVal = (box, c, k) => val(box, `${c.name}_${k}`);

    /* ── 32 🗣 « Enregistrer sa voix » : + transcription minutée cliquable (témoignage oral ; 🔒 témoin vivant : jamais en consultation) ── */
    const OH_RX = /^\s*\[?(\d{1,2}):(\d{2})(?::(\d{2}))?\]?\s*[-–—:]?\s*(.*)$/;
    /** « 1:05 Il disait… » → [{s: 65, t}] ; une ligne sans moment continue la précédente */
    function ohParse(txt) {
        const out = [];
        String(txt || '').split('\n').forEach(l => { const m = l.match(OH_RX); if (m) { const s = m[3] !== undefined ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]); out.push({s, t: m[4].trim()}); }
            else if (l.trim()) { if (out.length) out[out.length - 1].t = `${out[out.length - 1].t} ${l.trim()}`.trim(); else out.push({s: 0, t: l.trim()}); } });
        return out.filter(x => x.t).slice(0, 1000);
    }
    const ohText = lines => arr(lines).map(l => `${mmss(obj(l).s)} ${obj(l).t || ''}`).join('\n');
    const ohLines = (lines, play) => `<ol class="h-fx-oh">${lines.map(l => `<li data-fx-ohs="${Number(l.s) || 0}">${play ? `<button type="button" class="h-fx-ohtime" data-fx-seek="${Number(l.s) || 0}" title="${esc(T('Écouter à partir de {t}', {t: mmss(l.s)}))}">${esc(mmss(l.s))}</button>` : `<span class="h-fx-ohtime">${esc(mmss(l.s))}</span>`}<span>${esc(l.t)}</span></li>`).join('')}</ol>`;
    extend('voice', old => ({
        editorHtml: f => `${old.editorHtml(f) || ''}<label class="checkbox-line span-2"><input type="checkbox" data-be="tx" ${f.tx ? 'checked' : ''}> ${esc(T('🗣 Avec sa transcription minutée : on clique sur un moment pour l’écouter (témoignage oral)'))}</label>`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); if (!f.tx) return h; const o = obj(v);
            return `<div class="h-fx-c h-fx-ohed">${h}${lab('La transcription, minutée (un moment par ligne : « 1:05 Il disait… »)', `<textarea name="${c.name}_lines" rows="6" spellcheck="false">${esc(ohText(o.lines))}</textarea>`)}
                <p class="h-fx-cbar"><button type="button" class="button small secondary" data-fx-ohmark>⏱ ${esc(T('Ajouter le moment écouté'))}</button></p>
                <label class="checkbox-line"><input type="checkbox" name="${c.name}_living" ${o.living ? 'checked' : ''}> ${esc(T('Le témoin est encore en vie : jamais montré en consultation ni aux invités'))}</label></div>`; },
        bind: (box, f, c) => { old.bind?.(box, f, c); const ta = subVal(box, c, 'lines'); if (!ta) return;
            box.querySelector('[data-fx-ohmark]')?.addEventListener('click', () => { const pl = box.querySelector('[data-fx-mprev] audio, [data-fx-mprev] video'), s = pl ? pl.currentTime : 0, pos = ta.selectionStart ?? ta.value.length;
                const start = ta.value.lastIndexOf('\n', pos - 1) + 1, before = ta.value.slice(0, start), after = ta.value.slice(start), line = after.split('\n')[0], ins = `${mmss(s)} `;
                if (/^\s*\[?\d{1,2}:\d{2}/.test(line)) ta.value = before + after.replace(/^\s*\[?[\d:]+\]?\s*/, ins); else if (line.trim()) ta.value = `${before}${line}\n${ins}${after.slice(line.length + 1)}`; else ta.value = `${before}${ins}${after}`;
                ta.focus(); fire(ta); }); },
        readValue: (box, f, c) => { const v = old.readValue(box, f, c); const ta = subVal(box, c, 'lines'); if (!f.tx || !ta || v === undefined) return v;
            const lines = ohParse(ta.value), living = !!subVal(box, c, 'living')?.checked; if (!v && !lines.length) return ''; return {...(v || {}), lines, living}; },
        isEmpty: (f, v) => !ref(v) && !arr(obj(v).lines).length,
        renderHtml: (f, v, ctx) => { const o = obj(v); if (o.hid) return `<p class="h-fx-hid">🔒 ${esc(T('Témoignage d’une personne vivante : pas montré en consultation.'))}</p>`;
            const lines = arr(o.lines); if (!lines.length) return old.renderHtml(f, v, ctx); const m = ref(o) && o.f ? o : null;
            return `<div class="h-fx-c h-fx-ohv" data-fx-ohv>${o.living && !ro() ? `<p class="h-fx-hsol"><span class="ui-badge is-yellow">🔒 ${esc(T('témoin vivant : jamais en consultation'))}</span></p>` : ''}${m ? (m.mt === 'video' ? `<video controls preload="metadata" src="${esc(mediaSrc(m.f))}" data-fx-ohplayer></video>` : `<audio controls preload="metadata" src="${esc(mediaSrc(m.f))}" data-fx-ohplayer></audio>`) : ''}${ohLines(lines, !!m)}</div>`; },
        toText: (f, v, ctx) => { const o = obj(v); if (o.hid) return ''; const head = ref(o) ? old.toText(f, v, ctx) : '', l = arr(o.lines).map(x => `[${mmss(x.s)}] ${x.t}`).join(' ; '); return [head, l].filter(Boolean).join(' : '); },
    }));
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fx-seek]'); if (!b) return; const pl = b.closest('[data-fx-ohv]')?.querySelector('[data-fx-ohplayer]'); if (!pl) return;
        pl.currentTime = Number(b.dataset.fxSeek) || 0; const p = pl.play?.(); if (p?.catch) p.catch(() => {}); });
    document.addEventListener('timeupdate', e => { const pl = e.target; if (!pl?.matches?.('[data-fx-ohplayer]')) return; const t = pl.currentTime, rows = [...pl.closest('[data-fx-ohv]').querySelectorAll('[data-fx-ohs]')];
        let cur = null; rows.forEach(r => { if (Number(r.dataset.fxOhs) <= t + 0.25) cur = r; }); rows.forEach(r => r.classList.toggle('is-now', r === cur)); }, true);

    /* ── 33 📑 « Fichier » : un PDF de plusieurs pages ouvert à une page (la visionneuse du navigateur) ── */
    const isPdf = o => /pdf|document/.test(o?.mt || '') || /\.pdf$/i.test(o?.f || o?.t || '');
    const pageUrl = (o, n) => `${mediaSrc(o.f)}#page=${Math.max(1, Number(n) || 1)}`;
    const pageLabel = o => (Number(o.of) > 0 ? T('page {n} sur {m}', {n: Number(o.page) || 1, m: Number(o.of)}) : T('page {n}', {n: Number(o.page) || 1}));
    extend('file', old => ({
        editorHtml: f => `${old.editorHtml(f) || ''}<label class="checkbox-line span-2"><input type="checkbox" data-be="atpage" ${f.atpage ? 'checked' : ''}> ${esc(T('📑 Un PDF de plusieurs pages : l’ouvrir à la bonne page'))}</label>`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); if (!f.atpage) return h; const o = obj(v);
            return `<div class="h-fx-c h-fx-mped">${h}<div class="h-fx-c2">${lab('Ouvrir à la page', `<input type="number" name="${c.name}_page" min="1" max="9999" value="${Math.max(1, Number(o.page) || 1)}">`)}${lab('Nombre de pages (facultatif)', `<input type="number" name="${c.name}_of" min="0" max="9999" value="${Number(o.of) || ''}">`)}</div>
                ${lab('Ce qu’on trouve à cette page', `<textarea name="${c.name}_note" rows="2" maxlength="1000" placeholder="${esc(T('Le mariage de Pierre MAZAUD, en bas à gauche'))}">${esc(o.note || '')}</textarea>`)}</div>`; },
        readValue: (box, f, c) => { const v = old.readValue(box, f, c); const pg = subVal(box, c, 'page'); if (!f.atpage || !pg || !v) return v;
            return {...v, page: Math.max(1, Math.round(Number(pg.value) || 1)), of: Math.max(0, Math.round(Number(subVal(box, c, 'of')?.value) || 0)), note: (subVal(box, c, 'note')?.value || '').trim()}; },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx), o = obj(v); if (!h || !f.atpage || !ref(o) || !o.f || !isPdf(o)) return h; const n = Math.max(1, Number(o.page) || 1), u = pageUrl(o, n);
            return `<div class="h-fx-mp" data-fx-mp>${h}<p>📑 ${esc(pageLabel(o))}${o.note ? ` — ${nl(o.note)}` : ''}</p>
                <p class="h-fx-cbar no-print"><button type="button" class="button small secondary" data-fx-mpshow="${esc(u)}" aria-expanded="false">👁 ${esc(T('Voir la page {n}', {n}))}</button><a class="button small secondary" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(T('Ouvrir à la page {n}', {n}))} ↗</a></p><div data-fx-mpframe></div></div>`; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), o = obj(v); return t && f.atpage && Number(o.page) > 0 ? `${t}, ${pageLabel(o)}${o.note ? ` : ${o.note}` : ''}` : t; },
    }));
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fx-mpshow]'); if (!b) return; const box = b.closest('[data-fx-mp]')?.querySelector('[data-fx-mpframe]'); if (!box) return;
        const open = b.getAttribute('aria-expanded') === 'true'; b.setAttribute('aria-expanded', String(!open));
        box.innerHTML = open ? '' : `<iframe class="h-fx-mpframe" src="${esc(b.dataset.fxMpshow)}" title="${esc(b.textContent.trim())}"></iframe>`; });

    /* ── 35 🎞 « Un média de l'app » : afficher en diaporama, dans l'ordre choisi, chacun avec sa légende ── */
    const slidesOf = v => { const o = obj(v); return Array.isArray(o.items) ? o.items.map(x => obj(x)).filter(x => Number(x.id) > 0) : ref(o) ? [o] : []; };
    const slideMedia = s => (s.mt === 'audio' ? `<audio controls preload="none" src="${esc(mediaSrc(s.f))}"></audio>` : s.mt === 'video' ? `<video controls preload="none" src="${esc(mediaSrc(s.f))}" style="max-width:100%"></video>` : s.mt && s.mt !== 'image' ? `<a class="h-fx-mfile" href="${esc(mediaSrc(s.f))}" target="_blank" rel="noopener noreferrer">📄 ${esc(s.t || s.f)} ↗</a>` : zoomImg(s));
    const slideRow = (s, i) => `<li class="h-fx-srow" data-fx-srow data-s="${esc(JSON.stringify({id: Number(s.id), f: s.f || '', t: s.t || '', mt: s.mt || ''}))}"><span class="h-fx-slab">${i + 1}</span>${s.f && (!s.mt || s.mt === 'image') ? `<img src="${esc(mediaSrc(s.f))}" alt="" loading="lazy">` : `<span class="h-fx-slab">${s.mt === 'audio' ? '🔊' : s.mt === 'video' ? '🎬' : '📄'}</span>`}
        <input data-fx-scap maxlength="300" value="${esc(s.cap || '')}" placeholder="${esc(T('Légende (ex. Noces de Pierre MAZAUD, 1912)'))}" aria-label="${esc(T('Légende de l’image {n}', {n: i + 1}))}"><span class="h-row-actions">${btn('data-fx-sup', '↑', T('Monter'))}${btn('data-fx-sdown', '↓', T('Descendre'))}${btn('data-fx-sdel', '✕', T('Retirer l’image'))}</span></li>`;
    const slidesRead = box => [...box.querySelectorAll('[data-fx-srow]')].map(r => ({...json(r.dataset.s, {}), cap: r.querySelector('[data-fx-scap]').value.trim()}));
    const PICK_TYPE = {image: 'image', audio: 'audio', video: 'video'};
    extend('mediapick', old => ({
        editorHtml: f => `${old.editorHtml(f) || ''}<label class="checkbox-line span-2"><input type="checkbox" data-be="slides" ${f.slides ? 'checked' : ''}> ${esc(T('🎞 Plusieurs médias en diaporama, dans l’ordre choisi, chacun avec sa légende'))}</label>`,
        valueEditorHtml: (f, v, c) => (!f.slides ? old.valueEditorHtml(f, v, c) : `<div class="h-fx-c h-fx-sed" data-fx-slides><input type="hidden" name="${c.name}" value="slides"><ol class="h-fx-slist" data-fx-slist>${slidesOf(v).map(slideRow).join('')}</ol>
            <div class="h-fx-sub" data-fx-sadd><span class="pk-lab">＋ ${esc(T('Ajouter un média au diaporama'))}</span>${pickMedia(null, PICK_TYPE[f.only] || '')}</div></div>`),
        bind: (box, f, c) => { if (!f.slides) { old.bind?.(box, f, c); return; } const list = box.querySelector('[data-fx-slist]'), add = box.querySelector('[data-fx-sadd]'); if (!list || !add) return;
            const draw = items => { list.innerHTML = items.map(slideRow).join(''); changed(box); };
            add.addEventListener('picker-change', e => { const o = itemRef(e.detail?.item); if (!o.id) return; const items = slidesRead(box); if (items.length >= 100) return; items.push({...o, cap: ''}); draw(items);
                const pk = add.querySelector('.pk'); if (pk && P()?.pickerSet) P().pickerSet(pk, null); list.lastElementChild?.querySelector('[data-fx-scap]')?.focus(); });
            list.addEventListener('click', e => { const r = e.target.closest('[data-fx-srow]'); if (!r || !e.target.closest('button')) return; const items = slidesRead(box), i = [...list.children].indexOf(r), before = items.slice();
                if (e.target.closest('[data-fx-sup]') && i > 0) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; draw(items); }
                else if (e.target.closest('[data-fx-sdown]') && i < items.length - 1) { [items[i + 1], items[i]] = [items[i], items[i + 1]]; draw(items); }
                else if (e.target.closest('[data-fx-sdel]')) { const name = items[i]?.cap || items[i]?.t || String(i + 1); items.splice(i, 1); draw(items); undo(T('Image « {x} » retirée du diaporama', {x: name}), () => draw(before)); } }); },
        readValue: (box, f, c) => { if (!f.slides || !box.querySelector('[data-fx-slist]')) return old.readValue(box, f, c); const items = slidesRead(box).filter(x => Number(x.id) > 0).map(x => ({id: Number(x.id), cap: x.cap})); return items.length ? {items} : ''; },
        isEmpty: (f, v) => !slidesOf(v).length,
        renderHtml: (f, v, ctx) => { const o = obj(v); if (!Array.isArray(o.items)) return old.renderHtml(f, v, ctx); const l = slidesOf(v).filter(x => x.f); if (!l.length) return '';
            return `<div class="h-fx-show" data-fx-show><div class="h-fx-show-track" data-fx-track tabindex="0" aria-label="${esc(T('Diaporama'))}">${l.map((s, i) => `<figure class="h-fx-slide" aria-label="${esc(T('Image {n} sur {m}', {n: i + 1, m: l.length}))}">${slideMedia(s)}${s.cap ? `<figcaption>${esc(s.cap)}</figcaption>` : ''}</figure>`).join('')}</div>
                ${l.length > 1 ? `<p class="h-fx-cbar h-fx-show-bar no-print">${btn('data-fx-sgo="-1"', '‹', T('Image précédente'))}<output data-fx-scount aria-live="polite">1 / ${l.length}</output>${btn('data-fx-sgo="1"', '›', T('Image suivante'))}</p>` : ''}</div>`; },
        toText: (f, v, ctx) => (Array.isArray(obj(v).items) ? slidesOf(v).map((s, i) => `${i + 1}. ${s.t || s.f || ''}${s.cap ? ` — ${s.cap}` : ''}`).join(' ; ') : old.toText(f, v, ctx)),
    }));
    const slideAt = tr => Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fx-sgo]'); if (!b) return; const tr = b.closest('[data-fx-show]')?.querySelector('[data-fx-track]'); if (!tr) return;
        const n = tr.children.length, i = (slideAt(tr) + Number(b.dataset.fxSgo) + n) % n; tr.scrollTo({left: i * tr.clientWidth, behavior: 'smooth'}); });
    document.addEventListener('scroll', e => { const tr = e.target; if (!tr?.matches?.('[data-fx-track]')) return; const o = tr.closest('[data-fx-show]')?.querySelector('[data-fx-scount]'); if (o) o.textContent = `${slideAt(tr) + 1} / ${tr.children.length}`; }, true);
    document.addEventListener('keydown', e => { const tr = e.target; if (!tr?.matches?.('[data-fx-track]') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault();
        tr.closest('[data-fx-show]')?.querySelector(`[data-fx-sgo="${e.key === 'ArrowLeft' ? -1 : 1}"]`)?.click(); });
})();
