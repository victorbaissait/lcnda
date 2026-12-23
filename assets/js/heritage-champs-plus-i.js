/* LCNDA — 🧩 Champs des blocs, lot I (champs-plus-6) dans le registre window.LCNDA_FIELDS (heritage-champs-registre.js ; serveur :
 * lib/champs_plus_i.php). Essais : tests/test-champs-plus-i.js. Sans doublon : aucune sorte neuve, tout reprend ce qui existait déjà.
 *   🤖 Calculé par l'app (6 calculs en plus, lus avec les lectures de l'app) :
 *      🧩 anccompl   complétude de son ascendance par génération (GET diagram_plus&what=completeness : 🧩 Complétude des diagrammes)
 *      🌱 descgen    ses descendants connus par génération (GET lineage, comme le 🌳 mini-arbre) : des nombres, jamais un nom
 *      🕯 orphans    les enfants laissés à son décès : combien, leurs âges, les orphelins de moins de 15 ans (d'après la fiche)
 *      💔 widow      veuvages et remariages : le délai avant de se remarier, l'écart d'âge avec chaque conjoint (d'après la fiche)
 *      📅 yearfam    la famille cette année-là (l'année du réglage, sinon la 1re date du bloc) : naissances, mariages, décès de la famille proche
 *      🏠 household  le foyer à une date : le recensement le plus proche (ses membres), sinon le foyer probable d'après la fiche, et le domicile
 *   Réglages : 📅 Date → 🎉 accepte une fête (« lendemain de la Saint-Martin 1750 », « Pâques 1802 » : le calcul des fêtes de
 *      heritage-tools.js, ext.feastDate) ; 🕰️ Heure → les tournures anciennes (« 3 heures de relevée », « à l'Angélus », « à minuit ») ;
 *      🔢 Nombre et 📅 Date → chiffres romains (saisie et affichage, « iiij » compris) ; 🖼 Médias (media, mediapick) → ✂ extrait début / fin
 *      d'une vidéo ou d'un son ; 🌳 mini-arbre (tree3) → 4 générations, les 8 « quartiers ». Ce qui est écrit tel quel (la fête, la
 *      tournure ancienne, les chiffres romains) est gardé à côté de la valeur : data._said ; les extraits : data._clips (serveur : cpi_entry_keep).
 *   📦 Tout faits (ajoutés au catalogue ext.toutFaits.TF) : mise en nourrice / enfant placé (le bloc « Enfant placé »), captivité (le
 *      modèle « Prisonnier, réfugié ou évacué »), accident du travail, fonction ou mandat local (le champ 🎖️ Titre, qualité, fonction ;
 *      strictement factuel, aucun parti), coupure de presse, testament.
 * 🔒 Consultation : jamais un vivant ni une fiche confidentielle nommés (calculs vides pour eux). */
(() => {
    'use strict';
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, obj, arr, parseDate, fold} = F;
    const ext = () => window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const K = () => ext().champsKit || {};
    const ro = () => F.readOnly();
    const num = v => Number(v) || 0;
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const nf1 = (n, d = 1) => Number(n).toLocaleString(document.documentElement.lang || 'fr-FR', {maximumFractionDigits: d});
    const isDead = p => !!p && (p.living_status === 'deceased' || !!p.death_year || !!p.death_date);
    const hiddenP = p => ro() && (!isDead(p) || Number(p?.is_private)); // 🔒 consultation : ni vivant ni fiche confidentielle
    const pname = p => ndName(p || {}, [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim()) || p?.person_name || T('Sans nom');
    const none = t => `<p class="bpp-none muted">${esc(T(t))}</p>`;
    const by = p => num(p?.birth_year) || num(parseDate(p?.birth_date)?.y);
    const dy = p => num(p?.death_year) || num(parseDate(p?.death_date)?.y);
    const personBtn = (p, rel) => { const n = hiddenP(p) ? T('Personne vivante') : pname(p); return `${rel ? `${esc(T(rel))} ` : ''}${!hiddenP(p) && num(p?.id) > 0 ? `<button type="button" class="table-link" data-bpp-person="${num(p.id)}">${esc(n)}</button>` : `<b>${esc(n)}</b>`}`; };
    const chk = (prop, f, label, attrs = '') => `<label class="checkbox-line span-2" ${attrs}><input type="checkbox" data-be="${prop}" ${f[prop] ? 'checked' : ''}> ${esc(T(label))}</label>`;
    function extend(type, over) { const old = F.get(type); if (!old || old.cpi) return; const d = {}; Object.keys(old).forEach(k => { d[k] = old[k]; }); F.register(Object.assign(d, over(old), {cpi: true})); }
    /** seulement un champ du bloc lui-même (jamais un sous-champ d'un 🔁 Groupe) */
    const top = (f, ctx) => !f?._sk && (!ctx || !ctx.data || !ctx.entry || ctx.data === ctx.entry.data);
    const said = (f, ctx) => (top(f, ctx) ? String(obj(obj(ctx?.entry?.data)._said)[f.key] || '') : '');
    /* un morceau rempli plus tard (lecture à la demande), dès qu'il est dans la page */
    const MOUNT = new Map(); let mountTm = 0;
    const runMounts = () => { mountTm = 0; for (const [id, fn] of MOUNT) { const el = document.getElementById(id); if (el) { MOUNT.delete(id); try { fn(el); } catch (e) { console.warn(e); } } } while (MOUNT.size > 300) MOUNT.delete(MOUNT.keys().next().value); };
    const soonMount = () => { if (!mountTm) mountTm = requestAnimationFrame(runMounts); };
    const mount = fn => { const id = `fxi${Math.random().toString(36).slice(2, 10)}`; MOUNT.set(id, fn); setTimeout(soonMount, 0); return id; };
    new MutationObserver(() => { if (MOUNT.size) soonMount(); }).observe(document.documentElement, {childList: true, subtree: true});
    const later = fn => { const id = mount(async host => { try { host.innerHTML = await fn(); } catch (e) { host.innerHTML = none('Calcul impossible pour cette fiche.'); } }); return `<div id="${id}">${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : `<p class="muted">${esc(T('Chargement…'))}</p>`}</div>`; };

    if (!document.getElementById('h-fxi-css')) {
        const st = document.createElement('style'); st.id = 'h-fxi-css';
        st.textContent = `.h-fxi{display:grid;gap:6px;min-width:0}.h-fxi p{margin:0;overflow-wrap:anywhere}.h-fxi ul{margin:0;padding-left:1.3em}.h-fxi li{overflow-wrap:anywhere}
.h-fxi-tbl{border-collapse:collapse;width:100%;font-size:.92em}.h-fxi-tbl th,.h-fxi-tbl td{border:1px solid var(--ink);padding:2px 6px;text-align:left;overflow-wrap:anywhere}.h-fxi-scroll{overflow-x:auto;max-width:100%}
.h-fxi-bar{display:inline-block;height:.7em;background:var(--blue,#2f6fde);border:1px solid var(--ink);vertical-align:middle;max-width:100%}
.h-fxi-said{display:block;margin-top:2px;overflow-wrap:anywhere}.h-fxi-hint{display:block;margin-top:4px;overflow-wrap:anywhere}
.h-fxi-clipin{display:flex;flex-wrap:wrap;gap:6px;align-items:end;min-width:0}.h-fxi-clipin label{display:grid;gap:4px;min-width:0;flex:1 1 7em}.h-fxi-clipin input{min-width:0;max-width:100%;box-sizing:border-box}
.h-fxi-clip{display:grid;gap:4px;margin-top:4px;min-width:0;max-width:100%}.h-fxi-clip audio,.h-fxi-clip video{max-width:100%}
.h-fxi-q .h-fxf-gen .h-fxf-p{flex-basis:5em}.h-fxi-q .h-fxf-gen{min-width:0}`;
        document.head.appendChild(st);
    }

    /* ═════════════════════════ 🔢 chiffres romains (23) ═════════════════════════ */
    const RV = {I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000};
    const ROMAN_RE = /^M{0,4}(CM|CD|D?C{0,4})(XC|XL|L?X{0,4})(IX|IV|V?I{0,4})$/; // « IIII » permis (les actes l'écrivent)
    /** « XIV » → 14 ; l'ancienne écriture « iiij » (le dernier i en j) et « iiijxx » (quatre-vingts) comprises ; 0 si ce n'est pas un nombre romain */
    function fromRoman(s) {
        let u = String(s ?? '').trim().toUpperCase().replace(/J/g, 'I'); if (!u || !/^[IVXLCDM]+$/.test(u)) return 0;
        let mul = 1; const vx = u.match(/^([IVX]+)XX$/); if (vx && ROMAN_RE.test(vx[1]) && fromRoman(vx[1]) < 20 && u !== 'XX' && u !== 'XXX') { u = vx[1]; mul = 20; }
        if (!ROMAN_RE.test(u)) return 0;
        let t = 0; for (let i = 0; i < u.length; i++) { const a = RV[u[i]], b = RV[u[i + 1]] || 0; t += a < b ? -a : a; }
        return t * mul;
    }
    function toRoman(n) { n = Math.trunc(Number(n)); if (!(n >= 1 && n <= 4999)) return ''; let s = ''; [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([v, r]) => { while (n >= v) { s += r; n -= v; } }); return s; }
    const NOT_ROMAN = new Set(['mi', 'di', 'dix', 'cm', 'mm', 'dm', 'ml', 'cl', 'dl', 'li', 'mil', 'vil', 'cil', 'lid', 'mid', 'vi-']);
    /** un mot d'une date : romain ? (MAJUSCULES, ou minuscules d'au moins deux lettres, jamais un mot français courant) */
    const romanWord = w => { if (NOT_ROMAN.has(w.toLowerCase())) return 0; if (w === w.toUpperCase()) return w.length > 1 || /^[IVX]$/.test(w) ? fromRoman(w) : 0; return w.length > 1 ? fromRoman(w) : 0; };
    /** « le XIV mai MDCCL » → « le 14 mai 1750 » */
    const romanDateIn = s => String(s ?? '').replace(/[A-Za-z]+/g, w => { const n = romanWord(w); return n ? String(n) : w; });
    /** « 14 mai 1750 » → « XIV mai MDCCL » (l'affichage en chiffres romains) */
    const romanDateOut = s => { const p = parseDate(s); if (!p?.y) return ''; return [p.d ? toRoman(p.d) : '', p.m ? T(['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][p.m - 1]) : '', toRoman(p.y)].filter(Boolean).join(' '); };

    /* ═════════════════════════ 🕰️ les tournures anciennes de l'heure (22) ═════════════════════════ */
    const NUMW = {une: 1, un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, 'dix-sept': 17, 'dix-huit': 18, 'dix-neuf': 19, vingt: 20, 'vingt et une': 21, 'vingt-deux': 22, 'vingt-trois': 23, 'vingt-cinq': 25, trente: 30, 'trente-cinq': 35, quarante: 40, 'quarante-cinq': 45, cinquante: 50, 'cinquante-cinq': 55};
    const NUMRE = Object.keys(NUMW).sort((a, b) => b.length - a.length).map(k => k.replace(/-/g, '[- ]')).join('|');
    const MOMENTS = [ // [motif, heure, minutes, intitulé] — des heures approchées (le soleil et les cloches changent avec la saison)
        [/angelus du matin/, 6, 0, 'l’Angélus du matin, vers 6 h'], [/angelus de midi/, 12, 0, 'l’Angélus de midi'], [/angelus du soir/, 18, 0, 'l’Angélus du soir, vers 18 h'],
        [/angelus/, 12, 0, 'l’Angélus (sonné le matin vers 6 h, à midi et le soir vers 18 h : midi par défaut)'],
        [/point du jour|pointe du jour|aube|soleil levant|lever du soleil/, 6, 0, 'le lever du jour, vers 6 h'], [/soleil couchant|coucher du soleil/, 18, 0, 'le coucher du soleil, vers 18 h'],
        [/tombee de la nuit|nuit tombante|entre chien et loup|a la brune/, 19, 0, 'la tombée de la nuit, vers 19 h'], [/grand[- ]messe/, 10, 0, 'la grand-messe, vers 10 h'],
        [/vepres/, 15, 0, 'les vêpres, vers 15 h'], [/complies/, 20, 0, 'les complies, vers 20 h'], [/matines/, 0, 0, 'les matines, vers minuit'],
    ];
    /** « trois heures et demie de relevée » → {h: 15, m: 30, approx: false, how} ; null si rien n'est reconnu */
    function oldTime(s) {
        const t = fold(s).replace(/[-‐]/g, '-'); if (!t) return null;
        const nOf = x => (/^\d+$/.test(x) ? Number(x) : NUMW[String(x).replace(/ /g, '-')] ?? NUMW[x] ?? null);
        let h = null, m = 0, approx = false, how = '';
        const mod = t.match(/(?:^|[^\d])(\d{1,2})\s*[h:]\s*(\d{2})(?!\d)/); if (mod && +mod[1] < 24 && +mod[2] < 60) return {h: +mod[1], m: +mod[2], approx: false, how: ''};
        const hm = t.match(new RegExp(`(\\d{1,2}|${NUMRE})\\s*(?:heures?|h)\\b(?:\\s*(?:et\\s+)?(\\d{1,2}|${NUMRE})(?:\\s*minutes?)?)?`));
        if (hm) { h = nOf(hm[1]); if (hm[2] && !/^(une?)$/.test(hm[2])) m = nOf(hm[2]) || 0; }
        else if (/\bminuit\b/.test(t)) { h = 0; how = 'minuit'; }
        else if (/\bmidi\b/.test(t) && !/apres[- ]midi|angelus/.test(t)) { h = 12; how = 'midi'; }
        if (h === null) { const mo = MOMENTS.find(([re]) => re.test(t)); if (!mo) return null; return {h: mo[1], m: mo[2], approx: true, how: mo[3]}; }
        if (h > 23 || m > 59) return null;
        if (/et demie?\b/.test(t)) m = 30; else if (/et (un )?quart\b/.test(t)) m = 15; else if (/trois quarts\b/.test(t)) m = 45;
        if (/moins (le |un )?quart\b/.test(t)) { m = 45; h = (h + 23) % 24; } else { const mm = t.match(new RegExp(`moins\\s+(\\d{1,2}|${NUMRE})`)); if (mm) { const k = nOf(mm[1]) || 0; if (k > 0 && k < 60) { m = 60 - k; h = (h + 23) % 24; } } }
        if (/relevee|apres[- ]midi|de l'apres|du soir|de la soiree/.test(t)) { if (h < 12) h += 12; how = /relevee/.test(t) ? 'de relevée = de l’après-midi' : how; }
        else if (/de la nuit/.test(t)) { if (h >= 7 && h < 12) h += 12; }
        else if (/du matin/.test(t) && h === 12) h = 0;
        return {h, m, approx, how};
    }
    const hhmm = r => `${String(r.h).padStart(2, '0')}:${String(r.m).padStart(2, '0')}`;
    const timeShow = s => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? (window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? `${Number(m[1])}:${m[2]}` : `${Number(m[1])} h ${m[2]}`) : ''; };

    /* ═════════════════════════ 📅 Date : 🎉 une fête (21), chiffres romains (23) ═════════════════════════ */
    const FEASTY = /p[aâ]que|pentec|ascension|rameaux|cendres|tous?saint|no[eë]l|saint|sainte|\bste?\b|trinit|f[eê]te|chandeleur|assomption|[ée]piphanie|\brois\b|quasimodo|vigile|lendemain|veille|careme|carême|septuag|sexag|quinquag|rogations|octave|nativit|annonciation|circoncision/i;
    /** la date à garder : les chiffres romains en chiffres, la fête en vraie date ; {v (la valeur), how (ce qui a été fait)} */
    function dateIn(f, raw) {
        let v = String(raw ?? ''), how = '';
        if (f.roman) { const r = romanDateIn(v); if (r !== v) { v = r; how = 'roman'; } }
        if (f.feast && FEASTY.test(v) && !(parseDate(v)?.d)) { const fd = ext().feastDate?.(v); if (fd) { v = fd.date; how = fd.label; } }
        return {v, how};
    }
    extend('date', old => ({
        editorHtml: (f, c) => `${old.editorHtml ? old.editorHtml(f, c) || '' : ''}${chk('feast', f, '🎉 Accepter une fête (« lendemain de la Saint-Martin 1750 », « Pâques 1802 ») : la vraie date est calculée')}${chk('roman', f, '🔢 Chiffres romains (« XIV mai MDCCL ») : compris à la saisie et montrés')}`,
        valueEditorHtml: (f, v, c) => {
            const h = old.valueEditorHtml(f, v, c); if (!f.feast && !f.roman) return h;
            const keep = said(f, {entry: c.entry, data: c.entry?.data}); // la mention écrite d'avant, gardée tant que la date ne change pas
            return h.replace(/<\/label>\s*$/, () => `<input type="hidden" data-fxi-said="${esc(f.key)}" data-orig="${esc(typeof v === 'string' ? v : '')}" value="${esc(keep)}"><output class="h-fx-out h-fxi-hint" data-fxi-dateout aria-live="polite"></output></label>`);
        },
        readValue: (box, f, c) => { const v = old.readValue(box, f, c); return (f.feast || f.roman) && typeof v === 'string' ? dateIn(f, v).v : v; },
        live: (box, f, data) => {
            old.live?.(box, f, data); const o = box.querySelector('[data-fxi-dateout]'); if (!o) return;
            const raw = (box.querySelector(`[name="f_${f.key}"]`) || {}).value || '', r = dateIn(f, raw);
            o.innerHTML = r.how && r.v !== raw ? `📅 ${esc(T('Sera enregistré : {d}', {d: r.v}))}${r.how !== 'roman' ? ` <small>(${esc(r.how)})</small>` : ''}` : f.roman && parseDate(raw)?.y ? `<small>${esc(romanDateOut(raw))}</small>` : '';
        },
        renderHtml: (f, v, ctx) => {
            const h = old.renderHtml(f, v, ctx); if (!h) return h; const s = said(f, ctx), rom = f.roman ? romanDateOut(v) : '';
            return `${h}${rom ? ` <small data-fxi-roman>· ${esc(rom)}</small>` : ''}${s && s !== v ? `<small class="h-fxi-said muted" data-fxi-saidshow>${esc(T('écrit : « {s} »', {s}))}</small>` : ''}`;
        },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), s = said(f, ctx), rom = t && f.roman ? romanDateOut(v) : ''; return t ? `${t}${rom ? ` (${rom})` : ''}${s && s !== v ? ` (« ${s} »)` : ''}` : t; },
    }));

    /* ═════════════════════════ 🔢 Nombre : chiffres romains (23) ═════════════════════════ */
    const numIn = (f, v) => { if (!f.roman || typeof v !== 'string') return v; const n = fromRoman(v.trim()); return n ? String(n) : v; };
    extend('number', old => ({
        editorHtml: (f, c) => `${old.editorHtml ? old.editorHtml(f, c) || '' : ''}${chk('roman', f, '🔢 Chiffres romains : « XIV » compris à la saisie, montré « XIV (14) »')}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); return f.roman ? h.replace(/<\/label>\s*$/, '<output class="h-fx-out h-fxi-hint" data-fxi-numout aria-live="polite"></output></label>') : h; },
        readValue: (box, f, c) => numIn(f, old.readValue(box, f, c)),
        live: (box, f, data) => { old.live?.(box, f, data); const o = box.querySelector('[data-fxi-numout]'); if (!o) return; const n = Number(String(data[f.key] ?? '').replace(',', '.')), r = Number.isInteger(n) ? toRoman(n) : ''; o.textContent = r ? `= ${r} (${n})` : ''; },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx), n = Number(v), r = f.roman && Number.isInteger(n) ? toRoman(n) : ''; return h && r ? `<span data-fxi-roman>${esc(r)}</span> <small>(${h})</small>` : h; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), n = Number(v), r = f.roman && Number.isInteger(n) ? toRoman(n) : ''; return t && r ? `${r} (${t})` : t; },
    }));

    /* ═════════════════════════ 🕰️ Heure : les tournures anciennes (22) ═════════════════════════ */
    extend('time', old => ({
        editorHtml: (f, c) => `${old.editorHtml ? old.editorHtml(f, c) || '' : ''}${chk('oldTime', f, '🔔 Comprendre les tournures anciennes (« 3 heures de relevée », « à l’Angélus », « à minuit ») : écrites telles quelles, l’heure se met toute seule')}`,
        valueEditorHtml: (f, v, c) => {
            const h = old.valueEditorHtml(f, v, c); if (!f.oldTime) return h;
            return `${h}<label class="h-fx-sub">${esc(T('Tel qu’écrit dans l’acte'))}<input data-fxi-saidt="${esc(f.key)}" maxlength="120" value="${esc(said(f, {entry: c.entry, data: c.entry?.data}))}" placeholder="${esc(T('3 heures de relevée'))}"></label><output class="h-fx-out h-fxi-hint" data-fxi-timeout aria-live="polite"></output>`;
        },
        bind: (box, f, c) => {
            old.bind?.(box, f, c); const s = box.querySelector('[data-fxi-saidt]'); if (!s || s.dataset.fxiBound) return; s.dataset.fxiBound = '1';
            const out = box.querySelector('[data-fxi-timeout]'), t = val(box, c.name);
            const go = () => { const r = oldTime(s.value); if (!s.value.trim()) { out.textContent = ''; return; }
                if (!r) { out.textContent = T('Tournure pas reconnue : mets l’heure à la main.'); return; }
                if (t) { t.value = hhmm(r); fire(t); }
                out.textContent = `= ${timeShow(hhmm(r))}${r.approx ? ` (${T('environ')})` : ''}${r.how ? ` — ${T(r.how)}` : ''}`; };
            s.addEventListener('input', go); if (s.value.trim()) go();
        },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml ? old.renderHtml(f, v, ctx) : esc(old.toText(f, v, ctx)); const s = said(f, ctx), r = s ? oldTime(s) : null;
            return h ? `${h}${s ? `<small class="h-fxi-said muted" data-fxi-saidshow>${esc(T('écrit : « {s} »', {s}))}${r?.approx ? ` · ${esc(T('heure approchée'))}` : ''}</small>` : ''}` : h; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), s = said(f, ctx); return t && s ? `${t} (« ${s} »)` : t; },
    }));

    /* ═════════════════════════ ✂ Médias : extrait début / fin d'une vidéo ou d'un son (24) ═════════════════════════ */
    /** « 1:20 », « 80 », « 1 min 20 », « 1:02:03 » → secondes ; '' si vide ; null si illisible */
    function secOf(s) {
        const x = String(s ?? '').trim().toLowerCase(); if (!x) return '';
        let m = x.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/); if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3];
        m = x.match(/^(\d{1,4}):(\d{1,2})$/); if (m) return +m[1] * 60 + +m[2];
        m = x.match(/^(?:(\d{1,4})\s*(?:min|mn|m)\s*)?(?:(\d{1,4})\s*s?)?$/); if (m && (m[1] || m[2])) return num(m[1]) * 60 + num(m[2]);
        return null;
    }
    const mmss = s => { s = Math.max(0, Math.round(num(s))); const h = Math.floor(s / 3600), mi = Math.floor((s % 3600) / 60), se = s % 60; return h ? `${h}:${String(mi).padStart(2, '0')}:${String(se).padStart(2, '0')}` : `${mi}:${String(se).padStart(2, '0')}`; };
    const clipOf = (f, ctx) => { if (!f.clip || !top(f, ctx)) return null; const c = obj(obj(obj(ctx?.entry?.data)._clips)[f.key]); const s = num(c.s), e = num(c.e); return s > 0 || e > 0 ? {s, e} : null; };
    const clipText = c => (c.e ? T('extrait de {a} à {b}', {a: mmss(c.s), b: mmss(c.e)}) : T('extrait à partir de {a}', {a: mmss(c.s)}));
    const clipInputs = (f, ctx) => { const c = obj(obj(obj(ctx.entry?.data)._clips)[f.key]);
        return `<div class="h-fxi-clipin" data-fxi-clip="${esc(f.key)}"><label>✂ ${esc(T('Extrait : début'))}<input data-fxi-cs value="${esc(num(c.s) ? mmss(c.s) : '')}" placeholder="1:20" inputmode="numeric" maxlength="10"></label><label>${esc(T('fin'))}<input data-fxi-ce value="${esc(num(c.e) ? mmss(c.e) : '')}" placeholder="2:05" inputmode="numeric" maxlength="10"></label><small class="muted">${esc(T('minutes:secondes ; vide = du début, jusqu’à la fin'))}</small></div>`; };
    const fragSrc = (src, c) => `${String(src).replace(/#.*$/, '')}#t=${c.s}${c.e ? `,${c.e}` : ''}`;
    const clipAttrs = c => `data-fxi-cs="${c.s}" data-fxi-ce="${c.e}"`;
    /** le lecteur d'un extrait, pour un son ou une vidéo de l'app */
    const clipPlayer = (m, c) => { const src = K().mediaSrc ? K().mediaSrc(m.filename) : `media/${encodeURIComponent(m.filename)}`, tag = m.media_type === 'video' ? 'video' : 'audio';
        return `<div class="h-fxi-clip"><small>✂ ${esc(clipText(c))}${m.title ? ` — ${esc(m.title)}` : ''}</small><${tag} controls preload="none" src="${esc(fragSrc(src, c))}" ${clipAttrs(c)}></${tag}></div>`; };
    const clipEditor = f => chk('clip', f, '✂ Un extrait d’une vidéo ou d’un son : début et fin, écrits dans « Remplir » (le fichier reste entier)');
    extend('mediapick', old => ({
        editorHtml: (f, ctx) => `${old.editorHtml ? old.editorHtml(f, ctx) || '' : ''}${clipEditor(f)}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); return f.clip && top(f, {entry: c.entry, data: c.entry?.data}) && !f._sk ? `${h}${clipInputs(f, c)}` : h; },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx), c = clipOf(f, ctx); if (!h || !c) return h;
            const out = h.replace(/<(audio|video)([^>]*?) src="([^"]*)"/, (m0, tag, a, src) => `<${tag}${a} src="${esc(fragSrc(src.replace(/&amp;/g, '&'), c))}" ${clipAttrs(c)}`);
            return `${out}<small class="h-fxi-said">✂ ${esc(clipText(c))}</small>`; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), c = clipOf(f, ctx); return t && c ? `${t} (${clipText(c)})` : t; },
    }));
    extend('media', old => ({
        editorHtml: (f, ctx) => `${old.editorHtml ? old.editorHtml(f, ctx) || '' : ''}${clipEditor(f)}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); return f.clip ? `${h || ''}<div class="span-2">${clipInputs(f, c)}</div>` : h; },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx), c = clipOf(f, ctx); if (!c) return h;
            const av = arr(ctx?.entry?.media).filter(m => (m.role || '') === f.key && ['audio', 'video'].includes(m.media_type) && m.filename).slice(0, 4);
            return av.length ? `${h || ''}${av.map(m => clipPlayer(m, c)).join('')}` : h; },
    }));
    // l'extrait : la lecture commence au début choisi et s'arrête à la fin (le navigateur ne respecte pas toujours #t=)
    document.addEventListener('play', e => { const m = e.target; if (!m?.matches?.('[data-fxi-cs]')) return; const s = num(m.dataset.fxiCs), en = num(m.dataset.fxiCe); if (m.currentTime < s - 0.3 || (en && m.currentTime >= en - 0.1)) m.currentTime = s; }, true);
    document.addEventListener('timeupdate', e => { const m = e.target; if (!m?.matches?.('[data-fxi-cs]')) return; const en = num(m.dataset.fxiCe); if (en && m.currentTime >= en) m.pause(); }, true);

    /* ── ce qui est écrit tel quel (_said) et les extraits (_clips) : lus avec toute la fenêtre « Remplir » ── */
    const W = {readAll: F.readAll};
    F.readAll = (form, fields, ctx = {}) => {
        const r = W.readAll(form, fields, ctx); if (arr(fields).some(f => f._sk)) return r;
        const saidOut = {}, clips = {};
        arr(fields).forEach(f => {
            const box = form.querySelector(`[data-fx="${f.key}"]`); if (!box) return;
            if (f.type === 'date' && (f.feast || f.roman)) {
                const raw = (box.querySelector(`[name="f_${f.key}"]`)?.value || '').trim(), h = box.querySelector('[data-fxi-said]'), got = String(r.data[f.key] ?? '');
                if (raw && raw !== got) saidOut[f.key] = raw.slice(0, 120); // la fête ou les chiffres romains, tels qu'écrits
                else if (h?.value && raw === (h.dataset.orig || '')) saidOut[f.key] = h.value; // pas changée : la mention d'avant reste
            }
            if (f.type === 'time' && f.oldTime) { const s = box.querySelector('[data-fxi-saidt]')?.value.trim(); if (s) saidOut[f.key] = s.slice(0, 120); }
            if (f.clip && ['media', 'mediapick'].includes(f.type)) {
                const cb = box.querySelector('[data-fxi-clip]'); if (!cb) return;
                const s = secOf(cb.querySelector('[data-fxi-cs]')?.value), e = secOf(cb.querySelector('[data-fxi-ce]')?.value);
                if ((num(s) > 0 || num(e) > 0) && s !== null && e !== null && (!num(e) || num(e) > num(s))) clips[f.key] = {s: num(s), e: num(e)};
            }
        });
        if (Object.keys(saidOut).length) r.data._said = saidOut;
        if (Object.keys(clips).length) r.data._clips = clips;
        return r;
    };

    /* ═════════════════════════ 🤖 Calculé par l'app : 6 calculs en plus (15-20) ═════════════════════════ */
    const CALCS_I = [['anccompl', '🧩 Complétude de son ascendance (par génération)'], ['descgen', '🌱 Ses descendants connus par génération (nombres)'], ['orphans', '🕯 Les enfants laissés à son décès'],
        ['widow', '💔 Veuvages et remariages'], ['yearfam', '📅 La famille cette année-là'], ['household', '🏠 Le foyer à une date (même toit)']];
    const gensOf = f => Math.max(2, Math.min(f.calc === 'descgen' ? 10 : 15, num(f.gens) || (f.calc === 'descgen' ? 5 : 8)));
    async function anccomplBody(me, f) {
        const d = await A().api('diagram_plus', {what: 'completeness', root: num(me.id), gens: gensOf(f)}), rows = arr(d.rows).filter(r => r.gen > 1);
        if (!rows.some(r => num(r.found))) return none('Pas encore d’ancêtres dans la base : rien à compter.');
        let theo = 0, found = 0; rows.forEach(r => { theo += num(r.theo); found += num(r.found); });
        const pct = r => (num(r.theo) ? Math.min(100, (100 * num(r.found)) / num(r.theo)) : 0);
        const last = [...rows].reverse().find(r => num(r.found)) || rows[0];
        return `<div class="h-fxi"><p><strong>${esc(T('Ascendance connue : {p} % sur {g} générations ({n} ancêtres sur {t} places)', {p: nf1(theo ? (100 * found) / theo : 0), g: String(rows.length), n: String(found), t: nf1(theo, 0)}))}</strong></p>
            <div class="h-fxi-scroll"><table class="h-fxi-tbl"><thead><tr><th>${esc(T('Génération'))}</th><th>${esc(T('Ancêtres connus'))}</th><th>${esc(T('Places possibles'))}</th><th>${esc(T('Complétude'))}</th></tr></thead>
            <tbody>${rows.map(r => `<tr><td>${r.gen}</td><td>${num(r.found)}</td><td>${nf1(num(r.theo), 0)}</td><td><span class="h-fxi-bar" style="width:${(pct(r) * 0.6).toFixed(1)}px" aria-hidden="true"></span> ${nf1(pct(r))} %</td></tr>`).join('')}</tbody></table></div>
            <p><small class="muted">${esc(T('La dernière génération connue est la {g}e. D’après 🧩 Complétude des diagrammes (numéros Sosa).', {g: String(last.gen)}))}</small></p></div>`;
    }
    /** les descendants par génération dans l'arbre de lineage (1 = ses enfants) */
    function descCounts(L) {
        const P = obj(L.people), seen = new Set(), gens = [];
        const walk = (node, g) => { arr(node?.unions).forEach(u => arr(u.children).forEach(ch => { const id = num(ch.id); if (!id) return;
            if (!seen.has(id)) { seen.add(id); const row = gens[g - 1] ||= {gen: g, n: 0, living: 0, more: 0}; row.n++; const p = P[id] || {};
                if (p.living_status === 'living' || (!num(p.death_year) && p.living_status !== 'deceased' && (!num(p.birth_year) || num(p.birth_year) > new Date().getFullYear() - 100))) row.living++; }
            if (ch.more) { const row = gens[g] ||= {gen: g + 1, n: 0, living: 0, more: 0}; row.more += num(ch.more_count); }
            walk(ch, g + 1); })); };
        walk(L.descendants, 1);
        return gens.filter(Boolean);
    }
    async function descgenBody(me, f) {
        const L = await A().api('lineage', {id: num(me.id), asc: 0, desc: gensOf(f)}), g = descCounts(L);
        if (!g.some(r => r.n)) return none('Aucun enfant noté dans la base.');
        const total = g.reduce((a, r) => a + r.n, 0), WORD = ['enfants', 'petits-enfants', 'arrière-petits-enfants'];
        return `<div class="h-fxi"><p><strong>${esc(T('{n} descendants connus sur {g} générations', {n: String(total), g: String(g.length)}))}</strong></p>
            <div class="h-fxi-scroll"><table class="h-fxi-tbl"><thead><tr><th>${esc(T('Génération'))}</th><th>${esc(T('Descendants connus'))}</th><th>${esc(T('dont vivants (ou peut-être)'))}</th></tr></thead>
            <tbody>${g.map(r => `<tr><td>${r.gen} <small>${esc(T(WORD[r.gen - 1] || 'descendants'))}</small></td><td>${r.n || (r.more ? `${r.more}+` : 0)}</td><td>${r.living}</td></tr>`).join('')}</tbody></table></div>
            ${L.truncated ? `<p><small class="muted">${esc(T('Arbre très grand : le compte s’arrête en route.'))}</small></p>` : ''}
            <p><small class="muted">${esc(T('Seulement des nombres : aucun nom, pour ne jamais montrer une personne vivante.'))}</small></p></div>`;
    }
    /* les dates : jour près si possible */
    const pd = (txt, y) => parseDate(txt) || (num(y) ? {y: num(y), m: 0, d: 0, approx: true} : null);
    const dn = p => Date.UTC(p.y, (p.m || 7) - 1, p.d || (p.m ? 15 : 1)) / 86400000;
    const yearsBetween = (a, b) => { if (!a || !b) return null; let n = b.y - a.y; if (a.m && b.m && (b.m < a.m || (b.m === a.m && a.d && b.d && b.d < a.d))) n--; return n; };
    const ageTxt = n => (n === null ? '' : n <= 0 ? T('moins d’un an') : F.plural(n, 'an', 'ans'));
    const roleOf = (p, m, f) => (p?.gender === 'male' ? m : p?.gender === 'female' ? f : m);
    /** 17 🕯 les enfants laissés à son décès */
    function orphansHtml(detail) {
        const me = detail?.person; if (!me) return ''; if (hiddenP(me)) return none('Pas montré en consultation.');
        const d = pd(me.death_date, me.death_year); if (!d) return none('Pas de décès noté : rien à compter.');
        const kids = arr(detail.children).map(c => ({c, b: pd(c.birth_date, c.birth_year), x: pd(c.death_date, c.death_year)})).filter(k => k.b && dn(k.b) <= dn(d) + (me.gender === 'male' ? 300 : 0));
        const left = kids.filter(k => !k.x || dn(k.x) > dn(d)), gone = kids.length - left.length;
        if (!left.length) return none(kids.length ? 'Aucun de ses enfants ne lui a survécu (d’après la fiche).' : 'Aucun enfant né avant son décès dans la fiche.');
        const rows = left.map(k => ({...k, age: dn(k.b) > dn(d) ? -1 : yearsBetween(k.b, d)}));
        const young = rows.filter(r => r.age !== null && r.age < 15);
        const other = arr(detail.partners).length === 1 ? detail.partners[0] : null, od = other ? pd(other.death_date, other.death_year) : null, both = od && dn(od) <= dn(d);
        return `<div class="h-fxi"><p><strong>${esc(T('À son décès ({d}) : {n} en vie', {d: F.dateText(d) || String(d.y), n: F.plural(left.length, 'enfant', 'enfants')}))}</strong>${gone ? ` <small>${esc(T('({n} mort(s) avant)', {n: String(gone)}))}</small>` : ''}</p>
            <ul>${rows.map(r => `<li>${personBtn(r.c)} — ${r.age === -1 ? esc(T('né(e) après sa mort (enfant posthume)')) : esc(ageTxt(r.age))}${r.age !== null && r.age < 15 ? ` <small>🕯 ${esc(T('orphelin(e)'))}</small>` : ''}</li>`).join('')}</ul>
            ${young.length ? `<p>${esc(T('{n} de moins de 15 ans : orphelins de {who}', {n: String(young.length), who: T(both ? 'père et de mère' : roleOf(me, 'père', 'mère'))}))}</p>` : `${window.LCNDA_APP.empty(T('Aucun enfant de moins de 15 ans.'))}`}</div>`;
    }
    /** 18 💔 veuvages et remariages : ses unions dans l'ordre, la mort du conjoint, le délai avant la suivante, l'écart d'âge */
    function widowHtml(detail) {
        const me = detail?.person; if (!me) return ''; if (hiddenP(me)) return none('Pas montré en consultation.');
        const myB = pd(me.birth_date, me.birth_year), myD = pd(me.death_date, me.death_year);
        const MARR = ['MARR', 'MRCI', 'MRRE'];
        const unions = arr(detail.families).map(fm => { const sp = arr(detail.partners).find(p => num(p.id) === num(fm.other_partner_id)) || null;
            const ev = arr(detail.events).find(e => num(e.family_id) === num(fm.id) && MARR.includes(e.gedcom_tag));
            return {fm, sp, m: pd(ev?.date_text, ev?.year || fm.marriage_year), sb: sp ? pd(sp.birth_date, sp.birth_year) : null, sd: sp ? pd(sp.death_date, sp.death_year) : null}; })
            .filter(u => u.sp || u.m).sort((a, b) => (a.m ? dn(a.m) : 1e9) - (b.m ? dn(b.m) : 1e9));
        if (!unions.length) return none('Aucune union notée dans la fiche.');
        const li = unions.map((u, i) => {
            const bits = [];
            if (u.m) bits.push(T('mariage : {d}', {d: F.dateText(u.m) || String(u.m.y)}) + (myB ? ` (${T('à {a}', {a: ageTxt(yearsBetween(myB, u.m))})})` : ''));
            if (myB && u.sb && !hiddenP(u.sp)) { const g = Math.abs(u.sb.y - myB.y); bits.push(g ? T('écart d’âge : {n} ({who} plus âgé(e))', {n: F.plural(g, 'an', 'ans'), who: T(dn(u.sb) < dn(myB) ? 'le conjoint' : 'lui ou elle')}) : T('même âge')); }
            const next = unions[i + 1];
            if (u.sd && (!myD || dn(u.sd) <= dn(myD))) {
                bits.push(T('veuf ou veuve le {d}', {d: F.dateText(u.sd) || String(u.sd.y)}) + (myB ? ` (${T('à {a}', {a: ageTxt(yearsBetween(myB, u.sd))})})` : ''));
                if (next?.m && dn(next.m) >= dn(u.sd)) bits.push(T('remarié(e) {t} après', {t: F.durationText(u.sd, next.m) || ageTxt(yearsBetween(u.sd, next.m))}));
                else if (!next) bits.push(T('pas de remariage connu') + (myD ? ` — ${T('{t} de veuvage', {t: F.durationText(u.sd, myD) || ageTxt(yearsBetween(u.sd, myD))})}` : ''));
            } else if (myD && u.sd && dn(u.sd) > dn(myD)) bits.push(T('le conjoint lui a survécu {t}', {t: F.durationText(myD, u.sd) || ageTxt(yearsBetween(myD, u.sd))}));
            return `<li><b>${esc(T('Union {n}', {n: String(i + 1)}))}</b> : ${u.sp ? personBtn(u.sp) : esc(T('conjoint inconnu'))}<br><small>${esc(bits.join(' · '))}</small></li>`;
        });
        const remar = unions.filter((u, i) => i > 0 && u.m).length;
        return `<div class="h-fxi"><p><strong>${esc(T('{n} union(s), {r} remariage(s)', {n: String(unions.length), r: String(remar)}))}</strong></p><ul>${li.join('')}</ul></div>`;
    }
    /** l'année : celle du réglage, sinon la première date du bloc (dans sa première ligne remplie) */
    function yearOfBlock(f, b) {
        if (num(f.year) >= 1000 && num(f.year) <= 2100) return {y: num(f.year), from: 'set'};
        for (const e of arr(b?.entries)) for (const x of arr(b?.fields)) { if (x.type !== 'date') continue; const p = parseDate(e?.data?.[x.key]); if (p?.y) return {y: p.y, from: 'block', label: x.label}; }
        return null;
    }
    /** 19 📅 la famille cette année-là */
    function yearfamHtml(detail, f, b) {
        const me = detail?.person; if (!me) return ''; if (hiddenP(me)) return none('Pas montré en consultation.');
        const Y = yearOfBlock(f, b); if (!Y) return none('Choisis l’année dans l’Éditeur de blocs (réglage du champ), ou remplis une date dans ce bloc.');
        const y = Y.y, rows = [], myB = pd(me.birth_date, me.birth_year);
        const rel = [[[me], 'lui-même ou elle-même'], [arr(detail.parents), 'parent'], [arr(detail.siblings), 'frère ou sœur'], [arr(detail.partners), 'conjoint'], [arr(detail.children), 'enfant']];
        rel.forEach(([list, r]) => list.forEach(p => {
            if (!p || (hiddenP(p) && p !== me)) return; const role = p === me ? '' : r;
            if (by(p) === y) rows.push(['👶', T('naissance'), p, role, pd(p.birth_date, p.birth_year)]);
            if (dy(p) === y) rows.push(['🕯', T('décès'), p, role, pd(p.death_date, p.death_year)]);
            if (p !== me && r !== 'conjoint' && num(p.marr_year) === y) rows.push(['💍', T('mariage'), p, role, pd(p.marr_date, p.marr_year)]);
        }));
        arr(detail.families).forEach(fm => { const ev = arr(detail.events).find(e => num(e.family_id) === num(fm.id) && ['MARR', 'MRCI', 'MRRE'].includes(e.gedcom_tag)), m = pd(ev?.date_text, ev?.year || fm.marriage_year);
            if (m?.y === y) { const sp = arr(detail.partners).find(p => num(p.id) === num(fm.other_partner_id)); rows.push(['💍', T('son mariage'), sp && !hiddenP(sp) ? sp : null, sp ? 'avec' : '', m]); } });
        rows.sort((a, c) => (a[4] ? dn(a[4]) : 0) - (c[4] ? dn(c[4]) : 0));
        const age = myB && y >= myB.y ? yearsBetween(myB, {y, m: 7, d: 1}) : null, alive = !dy(me) || dy(me) >= y;
        const head = myB && y < myB.y ? T('En {y}, il ou elle n’était pas encore né(e).', {y: String(y)}) : alive && age !== null ? T('En {y}, il ou elle avait environ {a}.', {y: String(y), a: ageTxt(age)}) : !alive ? T('En {y}, il ou elle était déjà mort(e).', {y: String(y)}) : T('En {y} :', {y: String(y)});
        return `<div class="h-fxi"><p><strong>${esc(head)}</strong>${Y.from === 'block' ? ` <small class="muted">${esc(T('(l’année de « {l} » dans ce bloc)', {l: Y.label || ''}))}</small>` : ''}</p>
            ${rows.length ? `<ul>${rows.map(([ic, what, p, role, d]) => `<li>${ic} ${esc(what)}${p ? ` — ${personBtn(p, role === 'avec' ? 'avec' : '')}${role && role !== 'avec' ? ` <small>(${esc(T(role))})</small>` : ''}` : ''}${d && d.m ? ` <small>${esc(F.dateText(d))}</small>` : ''}</li>`).join('')}</ul>` : `<p class="muted">${esc(T('Rien de noté cette année-là dans la famille proche (parents, frères et sœurs, conjoints, enfants).'))}</p>`}</div>`;
    }
    /** 20 🏠 le foyer à une date : le recensement le plus proche, sinon le foyer probable d'après la fiche, et le domicile */
    function householdHtml(detail, f, b) {
        const me = detail?.person; if (!me) return ''; if (hiddenP(me)) return none('Pas montré en consultation.');
        const Y = yearOfBlock(f, b); if (!Y) return none('Choisis l’année dans l’Éditeur de blocs (réglage du champ), ou remplis une date dans ce bloc.');
        const y = Y.y, now = new Date().getFullYear();
        const recs = arr(detail.census?.records).filter(r => num(r.year) && Math.abs(num(r.year) - y) <= 10).sort((a, c) => Math.abs(num(a.year) - y) - Math.abs(num(c.year) - y) || num(c.year) - num(a.year));
        const known = new Map(); [detail.parents, detail.siblings, detail.partners, detail.children].forEach(l => arr(l).forEach(p => known.set(num(p.id), p)));
        const homes = arr(detail.events).filter(e => ['RESI', 'CENS'].includes(e.gedcom_tag) && num(e.year) && num(e.year) <= y && (e.place_name || e.description || e.title)).sort((a, c) => num(c.year) - num(a.year));
        const home = homes[0], where = home ? [home.description || home.title || '', home.place_name || ''].filter(Boolean).join(', ') : '';
        let body;
        if (recs.length) {
            const r = recs[0], cy = num(r.year);
            const member = m => { const p = known.get(num(m.person_id)) || (num(m.person_id) ? {id: m.person_id, first_name: '', last_name: '', person_name: m.person_name, death_year: m.death_year, birth_year: m.birth_year} : null);
                const nm = m.person_name || m.display_name || T('Sans nom'), hide = ro() && (p ? hiddenP(p) || (!num(m.death_year) && cy > now - 100) : cy > now - 100);
                return `<li>${hide ? `<b>${esc(T('Personne vivante'))}</b>` : num(m.person_id) ? `<button type="button" class="table-link" data-bpp-person="${num(m.person_id)}">${esc(nm)}</button>` : esc(nm)}${!hide && (m.household_position || m.age_text || m.occupation) ? ` <small>${esc([m.household_position, m.age_text ? T('{a} ans', {a: m.age_text}) : '', m.occupation].filter(Boolean).join(' · '))}</small>` : ''}</li>`; };
            body = `<p><strong>${esc(T('Recensement de {y}', {y: String(cy)}))}</strong>${r.place_name || r.address ? ` — ${esc([r.address, r.place_name].filter(Boolean).join(', '))}` : ''}${cy !== y ? ` <small class="muted">${esc(T('(le plus proche de {y})', {y: String(y)}))}</small>` : ''}</p>
                <p>${esc(T('Sous le même toit : {n}', {n: F.plural(arr(r.members).length, 'personne', 'personnes')}))}</p><ul>${arr(r.members).slice(0, 30).map(member).join('')}</ul>`;
        } else {
            const at = {y, m: 7, d: 1}, alive = p => { const b0 = pd(p.birth_date, p.birth_year), d0 = pd(p.death_date, p.death_year); return b0 && dn(b0) <= dn(at) && (!d0 || dn(d0) > dn(at)); };
            if (!alive(me)) return none(by(me) && y < by(me) ? 'Pas encore né(e) à cette date.' : 'Pas en vie à cette date (d’après la fiche).');
            const list = [];
            arr(detail.families).forEach(fm => { const ev = arr(detail.events).find(e => num(e.family_id) === num(fm.id) && ['MARR', 'MRCI', 'MRRE'].includes(e.gedcom_tag)), m = pd(ev?.date_text, ev?.year || fm.marriage_year), sp = arr(detail.partners).find(p => num(p.id) === num(fm.other_partner_id));
                if (sp && m && dn(m) <= dn(at) && alive(sp)) list.push([sp, roleOf(sp, 'époux', 'épouse')]); });
            arr(detail.children).forEach(c => { const b0 = pd(c.birth_date, c.birth_year); if (alive(c) && b0 && yearsBetween(b0, at) < 21 && !(num(c.marr_year) && num(c.marr_year) <= y)) list.push([c, roleOf(c, 'fils', 'fille')]); });
            const myB = pd(me.birth_date, me.birth_year);
            if (myB && yearsBetween(myB, at) < 18) arr(detail.parents).forEach(p => { if (alive(p)) list.push([p, roleOf(p, 'père', 'mère')]); });
            body = `<p><strong>${esc(T('Foyer probable en {y}', {y: String(y)}))}</strong> <small class="muted">${esc(T('(pas de recensement proche : d’après les dates de la fiche)'))}</small></p>
                <ul><li>${personBtn(me)}</li>${list.map(([p, r]) => `<li>${personBtn(p)} <small>(${esc(T(r))})</small></li>`).join('')}</ul>`;
        }
        return `<div class="h-fxi">${body}${where ? `<p>🏠 ${esc(T('Domicile noté : {w} ({y})', {w: where, y: String(home.year)}))}</p>` : ''}</div>`;
    }
    const ASYNC = {anccompl: anccomplBody, descgen: descgenBody};
    const SYNC = {orphans: orphansHtml, widow: widowHtml, yearfam: yearfamHtml, household: householdHtml};

    /* 25 🌳 mini-arbre → 4 générations, les 8 « quartiers » (le dessin et les boutons du mini-arbre du lot F) */
    const lineage = {};
    function quartersHtml(L, rootId) {
        const P = obj(L.people), live = p => !p || p.living_status === 'living' || (!num(p.death_year) && p.living_status !== 'deceased');
        const nm = id => { const p = P[id]; if (!p) return '?'; if (ro() && live(p)) return T('Personne vivante'); const yrs = [p.birth_year, p.death_year].some(Boolean) ? ` (${p.birth_year || '?'}–${p.death_year || ''})` : ''; return `${ndName(p, [p.first_name, p.last_name].filter(Boolean).join(' '))}${yrs}`; };
        const box = (id, root) => `<span class="h-fxf-p${root ? ' is-root' : ''}">${id ? (ro() && live(P[id]) ? esc(nm(id)) : `<button type="button" class="link-button" data-fxf-open="${id}">${esc(nm(id))}</button>`) : '<span class="muted">?</span>'}</span>`;
        const two = n => { const p = arr(n?.parents).slice(0, 2); while (p.length < 2) p.push({id: 0}); return p; };
        const g2 = two(L.ascendants), g3 = g2.flatMap(two), g4 = g3.flatMap(two);
        const known = g4.filter(x => num(x.id)).length;
        return `<div class="h-fxf-tree h-fxi-q" role="group" aria-label="${esc(T('Mini-arbre sur 4 générations (quartiers)'))}">${[g4, g3, g2].map(g => `<div class="h-fxf-gen">${g.map(x => box(num(x.id))).join('')}</div>`).join('')}<div class="h-fxf-gen">${box(rootId, true)}</div>
            <p class="muted"><small>${esc(T('Quartiers connus : {n} sur 8 (ses arrière-grands-parents)', {n: String(known)}))}</small></p></div>`;
    }

    function hookBpp() {
        const B = ext().bpp; if (!B || B.cpi) return;
        B.cpi = true;
        CALCS_I.forEach(c => { if (Array.isArray(B.CALCS) && !B.CALCS.some(x => x[0] === c[0])) B.CALCS.push(c); });
        const orig = B.autoHtml;
        B.autoHtml = (f, b, detail) => {
            const calc = f?.calc;
            if (calc === 'tree3' && f.quarters) {
                const pid = num(detail?.person?.id);
                const id = mount(async host => { if (!pid) return; try { const L = lineage[pid] ||= await A().api('lineage', {id: pid, asc: 3, desc: 0}); host.innerHTML = quartersHtml(L, pid); } catch (e) { host.textContent = e.message; } });
                return `<div class="bpp-auto" data-bpp-calc="tree3"><span class="section-label">🤖 ${esc(f.label)}</span><div id="${id}">${pid ? `${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : `<p class="muted">${esc(T('Chargement…'))}</p>`}` : ''}</div></div>`;
            }
            if (!ASYNC[calc] && !SYNC[calc]) return orig ? orig(f, b, detail) : '';
            const me = detail?.person; let html;
            if (!me) html = '';
            else if (SYNC[calc]) { try { html = SYNC[calc](detail, f, b); } catch (e) { console.error(e); html = none('Calcul impossible pour cette fiche.'); } }
            else if (hiddenP(me)) html = none('Pas montré en consultation.');
            else html = later(() => ASYNC[calc](me, f));
            return `<div class="bpp-auto" data-bpp-calc="${esc(calc)}"><span class="section-label">🤖 ${esc(f.label)}</span>${html}</div>`;
        };
    }
    hookBpp(); document.addEventListener('DOMContentLoaded', hookBpp);
    // les réglages des calculs : le nombre de générations, l'année, les 4 générations du mini-arbre — chacun seulement avec son calcul
    const ROWS = {gens: ['anccompl', 'descgen'], year: ['yearfam', 'household'], quarters: ['tree3']};
    const showRow = (k, calc) => (ROWS[k].includes(calc) ? '' : 'hidden');
    extend('auto', old => ({editorHtml: (f, ctx) => `${old.editorHtml ? old.editorHtml(f, ctx) : ''}
        <label data-fxi-row="gens" ${showRow('gens', f.calc)}>${esc(T('Nombre de générations'))}<input type="number" min="2" max="15" data-be="gens" value="${esc(f.gens || '')}" placeholder="8"></label>
        <label data-fxi-row="year" ${showRow('year', f.calc)}>${esc(T('Année (vide : la 1re date du bloc)'))}<input type="number" min="1000" max="2100" data-be="year" value="${esc(f.year || '')}" placeholder="1875"></label>
        ${chk('quarters', f, '🌳 4 générations : les 8 « quartiers » (arrière-grands-parents)', `data-fxi-row="quarters" ${showRow('quarters', f.calc)}`)}`}));
    document.addEventListener('change', e => { const s = e.target.closest?.('select[data-be="calc"]'); if (!s) return; const row = s.closest('[data-be-i]'); if (!row) return; row.querySelectorAll('[data-fxi-row]').forEach(r => { r.hidden = !!showRow(r.dataset.fxiRow, s.value); }); });

    /* ═════════════════════════ 📦 Tout faits en plus (catalogue de heritage-champs-toutfaits.js) : 26-31 ═════════════════════════ */
    const SRC = ['text', 'Source (cote, registre, page)'];
    const MORE_TF = [
        {id: 'nursing', icon: '🍼', name: 'Mise en nourrice, enfant placé', help: 'Nourrice, hospice, Assistance publique : où, chez qui, combien, le devenir (le bloc « Enfant placé »)', from: 'app:Enfant placé', row: 'Placement', add: [SRC]},
        {id: 'captivity', icon: '⛓', name: 'Captivité, prisonnier de guerre', help: 'Pris où et quand, camp, matricule, retour (le modèle « Prisonnier, réfugié ou évacué »)', from: 'model:prisonnier',
            tweak: {Situation: {opts: ['prisonnier de guerre', 'interné', 'otage', 'déporté', 'travailleur forcé', 'autre']}}, add: [['place', 'Fait prisonnier à'], SRC]},
        {id: 'workaccident', icon: '🦺', name: 'Accident du travail', help: 'Date, lieu, employeur, blessure, déclaration, rente ou indemnité', sub: [['date', 'Date de l’accident'], ['place', 'Lieu'], ['text', 'Employeur'], ['text', 'Métier, poste'],
            ['longtext', 'Ce qui est arrivé'], ['text', 'Blessure, suites'], ['date', 'Déclaré le'], ['text', 'Rente, indemnité (tel qu’écrit)'], ['person', 'Témoin'], SRC]},
        {id: 'office', icon: '🏛', name: 'Fonction ou mandat local', help: 'Maire, adjoint, conseiller, syndic, garde champêtre… : du… au…, comment ; seulement les faits, aucun parti', row: 'Fonction',
            sub: [['titleq', 'Fonction ou mandat'], ['place', 'Commune, paroisse'], ['date', 'Du'], ['date', 'Au'], ['select', 'Comment', ['élu', 'nommé', 'désigné', 'de droit', 'non précisé']], ['text', 'Précédé de, remplacé par'], SRC]},
        {id: 'clipping', icon: '📰', name: 'Coupure de presse', help: 'Journal, date, page, le texte et le lien vers le journal numérisé ↗', row: 'Article', sub: [['text', 'Journal'], ['date', 'Date'], ['text', 'Page, colonne'], ['text', 'Titre de l’article'],
            ['longtext', 'Texte (transcription)'], ['mediapick', 'Image de la coupure'], ['url', 'Lien vers le journal numérisé']]},
        {id: 'will', icon: '📜', name: 'Testament', help: 'Forme, date, notaire, légataires, legs, exécuteur ; cote et notaire lus dans la source', sub: [['select', 'Forme', ['olographe', 'authentique (devant notaire)', 'mystique', 'nuncupatif (dicté)', 'codicille', 'autre']],
            ['date', 'Fait le'], ['date', 'Ouvert, déposé le'], ['sourceref', 'Source', null, {id: 's'}], ['text', 'Notaire', null, {link: ['s', 'src_notary']}], ['text', 'Cote', null, {link: ['s', 'src_cote']}],
            ['people', 'Légataires'], ['person', 'Exécuteur testamentaire'], ['longtext', 'Legs et volontés'], ['longtext', 'Texte (transcription)']]},
    ];
    function addTf() { const TF = ext().toutFaits?.TF; if (!Array.isArray(TF)) return; MORE_TF.forEach(x => { if (!TF.some(y => y.id === x.id)) TF.push(x); }); }
    addTf(); document.addEventListener('DOMContentLoaded', addTf);

    (window.LCNDA_EXT = window.LCNDA_EXT || {}).champsPlusI = {fromRoman, toRoman, romanDateIn, romanDateOut, oldTime, secOf, mmss, dateIn, descCounts, orphansHtml, widowHtml, yearfamHtml, householdHtml, MORE_TF}; // pour les essais
})();
