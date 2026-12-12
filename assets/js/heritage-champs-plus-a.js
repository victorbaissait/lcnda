/* LCNDA — 🧩 14 sortes de champs en plus pour les blocs faits soi-même (lot A), déclarées dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus_a.php). Essais : tests/test-champs-plus-a.js
 *   1 🎂 Âge (ans, mois, jours) à une date + naissance déduite (au jour près, ou entre deux dates)
 *   2 ⏱️ Durée seule : pas une sorte à part — réglage « Durée seule (sans dates) » de ⏳ Période (heritage-champs-dates.js)
 *   3 🧬 ADN : cM partagés + parenté probable — le calcul de l'onglet ADN (LCNDA_EXT.dnaInternals.guess, Shared cM Project) ;
 *      🔒 jamais en consultation (kiosque, invité, site) : le serveur ne l'envoie pas
 *   4 🧍 Signalement physique : taille en pieds / pouces / lignes (pied du roi) → cm, cheveux, yeux, front, nez… marques
 *   5 🔢 Numéro Sosa / d'Aboville de la personne de la fiche : les numéros de l'app (sosaNumbersText, dabovilleNumberFor), génération, côté
 *   6 🆔 Matricule avec format : pas une sorte à part — « Texte court » + le réglage commun « Format attendu » (40, registre)
 *   7 ⏰ Échéance / rappel : une date et ce qu'il faut faire, posé dans les rappels de l'app (Listes → Rappels, save_standalone_reminder) ;
 *      « ↶ Annuler » le retire ; « ✅ fait » relu par le serveur ; 🔒 jamais en consultation
 *   8 🚦 Statut : pas une sorte à part — « Liste de choix » (à faire, en cours, fait, bloqué) + « Couleur selon la valeur » (39, registre)
 *   9 ⚖️ Qualité de la preuve : source originale / dérivée / d'auteur, information primaire / secondaire, indice direct / indirect / négatif
 *      (les mots des ⚖️ Dossiers de preuve, lib/preuve.php)
 *  10 🛠️ Métier : le dictionnaire des métiers anciens de l'app (assets/data/metiers-anciens.json, ext.oldTrade : sa fiche)
 *  11 🎖️ Titre, qualité, fonction : expliqués (les « Titres et qualités » de tn2-formules + une courte liste rédigée pour LCNDA)
 *  12 🩺 Cause de décès : les vieux mots expliqués (tn2-maladies, d'après Littré) — jamais un diagnostic
 *  13 🗺 Pays à une date : le pays de l'époque et celui d'aujourd'hui pour un lieu (frontières CShapes, ext.mondeContexte) + nationalité notée
 *  14 📋 Choix dans une liste de l'app : type d'événement ou d'acte, étiquette, maison, revue, employeur, branche
 *      (le menu de choix commun window.LCNDA_PICKER ; le serveur relit les noms : jamais « #12 »)
 */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, fold, obj, arr, nf, plural, parseDate, dateText} = F;
    const A = () => window.LCNDA_APP || {};
    const ext = () => window.LCNDA_EXT || {};
    const P = () => window.LCNDA_PICKER || null;
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const int = v => { const s = String(v ?? '').trim(); const n = Math.trunc(Number(s.replace(',', '.'))); return s !== '' && Number.isFinite(n) ? n : ''; };
    const num = v => { const s = String(v ?? '').replace(/[\s  ]/g, '').replace(',', '.'); const n = Number(s); return s !== '' && Number.isFinite(n) ? n : ''; };
    const has = v => v !== '' && v !== null && v !== undefined;
    const sub = t => `<span class="pk-lab h-fx-sublab">${esc(T(t))}</span>`;
    const link = (url, txt) => (url && /^https:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(txt)} ↗</a>` : '');
    const ro = () => F.readOnly();
    const pid = ctx => Number(ctx?.detail?.person?.id || ctx?.entry?.person_id || A().state?.currentPersonId) || 0;
    const numIn = (name, v, ph, lab, extra = '') => `<label class="h-fxa-n">${esc(T(lab))}<input type="number" inputmode="numeric" min="0" name="${name}" value="${esc(v ?? '')}" placeholder="${esc(ph)}"${extra}></label>`;

    /* un peu de mise en forme (bordures nettes, rien ne déborde à 390 px, thème sombre) */
    if (!document.getElementById('h-fxa-css')) {
        const st = document.createElement('style'); st.id = 'h-fxa-css';
        st.textContent = `.h-fxa-nums{display:flex;flex-wrap:wrap;gap:6px;align-items:end;min-width:0}
.h-fxa-n{display:grid;gap:4px;font-size:.92em;flex:1 1 4.5em;min-width:0;max-width:9em}.h-fxa-n input{width:100%;min-width:0;box-sizing:border-box}
.h-fxa-box{display:grid;gap:4px;min-width:0}.h-fxa-box input,.h-fxa-box select{min-width:0;max-width:100%;box-sizing:border-box}
.h-fxa-more{border:2px solid var(--ink);padding:4px 8px}.h-fxa-more>summary{cursor:pointer;font-size:.92em}.h-fxa-more .h-fxa-grid{padding-top:6px}
.h-fxa-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(9em,1fr));gap:6px;min-width:0}.h-fxa-grid label{display:grid;gap:4px;font-size:.92em;min-width:0}
.h-fxa-pill{display:inline-block;border:2px solid var(--ink);padding:1px 8px;font-weight:700;max-width:100%;overflow-wrap:anywhere}
.h-fxa-dot{display:inline-block;width:.8em;height:.8em;border:1px solid var(--ink);margin-right:4px;vertical-align:-1px}
.h-fxa-ev{display:grid;gap:6px;min-width:0}.h-fxa-ev .h-fx-seg{max-width:100%}
.h-fxa-tags{display:inline-flex;flex-wrap:wrap;gap:4px;max-width:100%}.h-fxa-tag{border:2px solid var(--ink);padding:0 6px;font-size:.92em;overflow-wrap:anywhere}
.h-fxa-ex{margin:2px 0 0;padding-left:1.2em;font-size:.92em}.h-fxa-ex li{overflow-wrap:anywhere}
.h-fxa-sugg{display:flex;flex-wrap:wrap;gap:4px;min-width:0}.h-fxa-sugg .button{max-width:100%;white-space:normal;text-align:left}
.h-fxa-ok{color:#11632f}.h-fxa-bad{color:#a8071a}:root[data-theme="dark"] .h-fxa-ok{color:#7fdc9e}:root[data-theme="dark"] .h-fxa-bad{color:#ff8a8a}
.h-fx-durin .h-fx-dn{flex:1 1 4.5em;min-width:0;max-width:9em}.h-fx-durin .h-fx-dn input{width:100%;min-width:0;box-sizing:border-box}
.h-fxa-v{overflow-wrap:anywhere;min-width:0}.h-fxa-v small{display:block}.h-fxa-btnrow{display:flex;flex-wrap:wrap;gap:6px;align-items:center}`;
        document.head.appendChild(st);
    }

    /* ═════════ les dictionnaires livrés de l'app (lus une fois, à la demande) ═════════ */
    const DATA_V = 1;
    const memo = {};
    async function readMaybeGz(r) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') return null;
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    const getData = file => (memo[file] ||= fetch(`assets/data/${file}?v=${DATA_V}`, {credentials: 'same-origin'}).then(r => (r.ok ? readMaybeGz(r) : null)).catch(() => null));
    const rowsOf = d => arr(d?.rows).map(r => (Array.isArray(r) ? Object.fromEntries(arr(d.fields).map((k, i) => [k, r[i] ?? null])) : r));
    /** les formes d'un mot (le mot et ses variantes), les plus longues d'abord (même méthode que app-lot-n2-chiffres.js) */
    const indexOf = rows => { const out = []; rows.forEach(r => [r.w, ...arr(r.alt)].forEach(x => { const k = fold(x); if (k.length >= 3) out.push({k, r}); })); return out.sort((a, b) => b.k.length - a.k.length); };
    function findTerms(text, idx, max = 4) {
        let t = ` ${fold(text).replace(/[^a-z0-9' -]+/g, ' ')} `; const out = [];
        for (const {k, r} of idx) { const i = t.indexOf(` ${k} `); if (i < 0) continue; if (!out.includes(r)) out.push(r); t = t.slice(0, i) + ' ' + '#'.repeat(k.length) + ' ' + t.slice(i + k.length + 2); if (out.length >= max) break; }
        return out;
    }
    const dict = {};
    const loadDict = (name, file, map) => (dict[name] ? Promise.resolve(dict[name]) : getData(file).then(d => { if (d) dict[name] = map(d); return dict[name] || null; }));
    const maladies = () => loadDict('mal', 'tn2-maladies.json.gz', d => ({meta: d, idx: indexOf(rowsOf(d))}));
    const formules = () => loadDict('for', 'tn2-formules.json.gz', d => ({meta: d, rows: rowsOf(d).filter(r => r.k === 'titre')}));
    const metiers = () => loadDict('met', 'metiers-anciens.json', d => ({meta: d, list: arr(d.trades).map(t => ({...t, forms: [t.name, t.fem, ...arr(t.variants)].filter(Boolean).map(fold)}))}));

    /* ═════════ 1 🎂 Âge à une date + naissance déduite ═════════ */
    const mk = (y, m, d) => { const x = new Date(Date.UTC(2000, 0, 1, 12)); x.setUTCFullYear(y, m, d); return x; };
    const fromDt = x => ({y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate()});
    const ageParts = o => [has(o.y) && o.y !== 0 || (!has(o.m) && !has(o.d) && has(o.y)) ? plural(Number(o.y), 'an', 'ans') : '', has(o.m) && Number(o.m) ? plural(Number(o.m), 'mois', 'mois') : '', has(o.d) && Number(o.d) ? plural(Number(o.d), 'jour', 'jours') : ''].filter(Boolean);
    const joinAnd = parts => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${T('et')} ${parts[parts.length - 1]}` : parts[0] || '');
    /** la naissance déduite de l'âge à une date : {text} (au jour près, entre deux dates, ou vers une année) */
    function birthOf(o) {
        const at = parseDate(o.at); const Y = Number(o.y) || 0, M = Number(o.m) || 0, D = Number(o.d) || 0;
        if (!at?.y || (!has(o.y) && !has(o.m) && !has(o.d))) return null;
        if (at.m && at.d && !at.approx) {
            if (has(o.d)) return {text: T('le {d}', {d: dateText(fromDt(mk(at.y - Y, at.m - 1 - M, at.d - D)))}), y: at.y - Y};
            const late = has(o.m) ? mk(at.y - Y, at.m - 1 - M, at.d) : mk(at.y - Y, at.m - 1, at.d);
            const early = has(o.m) ? mk(at.y - Y, at.m - 1 - M - 1, at.d + 1) : mk(at.y - Y - 1, at.m - 1, at.d + 1);
            return {text: T('entre le {a} et le {b}', {a: dateText(fromDt(early)), b: dateText(fromDt(late))}), y: late.getUTCFullYear()};
        }
        const y = at.y - Y - (M || D ? 0 : 0);
        return {text: T('vers {y} ({a} ou {b})', {y: String(y), a: String(y - 1), b: String(y)}), y};
    }
    const ageText = o => joinAnd(ageParts(o));
    const ageFull = (f, v) => {
        const o = obj(v); const a = ageText(o); if (!a && !o.at) return '';
        if (o.hid) return a;
        const b = o.at ? birthOf(o) : null;
        return [a && o.at ? T('{age} le {d}', {age: a, d: o.at}) : a || o.at, b ? T('naissance déduite : {b}', {b: b.text}) : ''].filter(Boolean).join(' — ');
    };
    F.register({type: 'ageat', icon: '🎂', label: 'Âge à une date', help: '« âgé de 24 ans, 3 mois » le jour de l’acte : la naissance se déduit toute seule', cat: 'dates',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxa-box"><span class="h-fxa-nums">${numIn(`${c.name}_y`, o.y, '24', 'ans', c.req)}${numIn(`${c.name}_m`, o.m, '3', 'mois')}${numIn(`${c.name}_d`, o.d, '', 'jours')}</span>
            <label class="h-fx-sub">${esc(T('À la date du (acte, recensement, décès…)'))}<input name="${c.name}_at" value="${esc(o.at || '')}" placeholder="${esc(T('12 mai 1885'))}"></label><output class="h-fx-out" data-fxa-born></output></div>`; },
        readValue: (box, f, c) => { const y = val(box, `${c.name}_y`); if (!y) return undefined; return {y: int(y.value), m: int(val(box, `${c.name}_m`).value), d: int(val(box, `${c.name}_d`).value), at: val(box, `${c.name}_at`).value.trim().slice(0, 60)}; },
        live: (box, f, data) => { const out = box.querySelector('[data-fxa-born]'); if (!out) return; const b = birthOf(obj(data[f.key])); out.textContent = b ? `🎂 ${T('naissance déduite : {b}', {b: b.text})}` : ''; },
        isEmpty: (f, v) => { const o = obj(v); return !has(o.y) && !has(o.m) && !has(o.d); },
        renderHtml: (f, v) => { const o = obj(v), a = ageText(o); if (!a) return ''; const b = o.at && !o.hid ? birthOf(o) : null;
            return `<span class="h-fxa-v"><strong>${esc(a)}</strong>${o.at ? ` ${esc(T('le {d}', {d: o.at}))}` : ''}${b ? `<small>🎂 ${esc(T('naissance déduite : {b}', {b: b.text}))}</small>` : ''}</span>`; },
        toText: ageFull});
    F.ageBirth = birthOf; // pour les essais

    /* ═════════ 3 🧬 ADN : cM partagés + parenté probable (le calcul de l'onglet ADN) ═════════ */
    const dnaGuess = cm => { try { return arr(ext().dnaInternals?.guess?.(cm)); } catch (_) { return []; } };
    const relText = list => list.slice(0, 3).map(x => `${x.name} ${Math.round(x.p * 100)} %`).join(' · ');
    const dnaText = (f, v) => {
        const o = obj(v); if (o.hid) return ''; if (!has(o.cm)) return '';
        const head = [`${nf(Number(o.cm), 1)} cM`, has(o.segs) ? plural(Number(o.segs), 'segment', 'segments') : '', has(o.longest) ? T('le plus long : {n} cM', {n: nf(Number(o.longest), 1)}) : ''].filter(Boolean).join(', ');
        return [head, o.who ? T('avec {n}', {n: o.who}) : '', o.rel ? T('parenté probable : {r}', {r: o.rel}) : ''].filter(Boolean).join(' — ');
    };
    F.register({type: 'dnacm', icon: '🧬', label: 'ADN : cM partagés', help: 'Les centimorgans partagés avec une correspondance : la parenté probable se calcule (onglet ADN). Jamais montré en consultation.', cat: 'people',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxa-box"><span class="h-fxa-nums">${numIn(`${c.name}_cm`, o.cm, '230', 'cM partagés', ` step="0.1"${c.req}`)}${numIn(`${c.name}_segs`, o.segs, '9', 'segments')}${numIn(`${c.name}_long`, o.longest, '41', 'plus long (cM)', ' step="0.1"')}</span>
            <label class="h-fx-sub">${esc(T('Avec qui (facultatif)'))}<input name="${c.name}_who" value="${esc(o.who || '')}" maxlength="80" placeholder="${esc(T('un cousin DURAND'))}"></label><output class="h-fx-out" data-fxa-dna></output>
            <small class="muted">🔒 ${esc(T('Les correspondances ADN concernent des vivants : ce champ n’est jamais montré en consultation, ni imprimé pour un invité.'))}</small>
            ${ro() ? '' : `<span class="h-fxa-btnrow"><button type="button" class="button small secondary" data-fxa-adn>🧬 ${esc(T('Ouvrir le calculateur de cM'))}</button></span>`}</div>`; },
        bind: box => box.querySelector('[data-fxa-adn]')?.addEventListener('click', () => { const app = A(); document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; d.close(); }); if (app.state) app.state.adnTab = 'calc'; app.setModule?.('adn'); }),
        readValue: (box, f, c) => { const cm = val(box, `${c.name}_cm`); if (!cm) return undefined; const n = num(cm.value); return {cm: n === '' ? '' : Math.max(0, Math.min(4000, n)), segs: int(val(box, `${c.name}_segs`).value), longest: num(val(box, `${c.name}_long`).value), who: val(box, `${c.name}_who`).value.trim().slice(0, 80), rel: n !== '' && n > 0 ? relText(dnaGuess(n)).slice(0, 200) : ''}; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fxa-dna]'); if (!out) return; if (!(Number(o.cm) > 0)) { out.textContent = ''; return; }
            const g = dnaGuess(o.cm); out.innerHTML = g.length ? `${esc(T('Parenté probable'))} : ${g.slice(0, 3).map(x => `<strong>${esc(x.name)}</strong> ${Math.round(x.p * 100)} %`).join(' · ')} <small class="muted">(${esc(T('d’après le Shared cM Project, indicatif'))})</small>` : esc(T('Le calculateur de l’onglet ADN n’est pas chargé.')); },
        isEmpty: (f, v) => !has(obj(v).cm),
        renderHtml: (f, v) => { const o = obj(v); if (o.hid || !has(o.cm)) return ''; return `<span class="h-fxa-v">🧬 <strong>${esc(nf(Number(o.cm), 1))} cM</strong>${has(o.segs) ? `, ${esc(plural(Number(o.segs), 'segment', 'segments'))}` : ''}${o.who ? ` — ${esc(T('avec {n}', {n: o.who}))}` : ''}${o.rel ? `<small>${esc(T('parenté probable : {r}', {r: o.rel}))}</small>` : ''}</span>`; },
        toText: dnaText});

    /* ═════════ 4 🧍 Signalement physique ═════════ */
    const PIED = 32.4839, POUCE = 2.70700, LIGNE = 0.225583; // pied du roi, pouce, ligne (les mesures de Paris de l'app : heritage-calendar-more.js)
    const heightCm = o => { if (o.unit === 'pp') { const t = (Number(o.ft) || 0) * PIED + (Number(o.inch) || 0) * POUCE + (Number(o.lig) || 0) * LIGNE; return t > 0 ? Math.round(t * 10) / 10 : ''; } return Number(o.cm) > 0 ? Number(o.cm) : ''; };
    const SIG = [['hair', 'Cheveux', 'châtains'], ['brows', 'Sourcils', 'châtains'], ['eyes', 'Yeux', 'gris'], ['front', 'Front', 'haut'], ['nose', 'Nez', 'moyen'], ['mouth', 'Bouche', 'petite'], ['chin', 'Menton', 'rond'], ['face', 'Visage', 'ovale'], ['skin', 'Teint', 'coloré']];
    const ppText = o => [has(o.ft) && Number(o.ft) ? plural(Number(o.ft), 'pied', 'pieds') : '', has(o.inch) && Number(o.inch) ? plural(Number(o.inch), 'pouce', 'pouces') : '', has(o.lig) && Number(o.lig) ? T(Number(o.lig) > 1 ? '{n} lignes de pouce' : '{n} ligne de pouce', {n: String(o.lig)}) : ''].filter(Boolean).join(' ');
    const sigParts = o => {
        const cm = heightCm(o), out = [];
        if (cm) out.push(`${T('taille')} ${nf(cm / 100, 2)} m${o.unit === 'pp' && ppText(o) ? ` (${ppText(o)})` : ''}`);
        SIG.forEach(([k, l]) => { if (o[k]) out.push(`${T(l).toLowerCase()} ${o[k]}`); });
        if (o.marks) out.push(`${T('marques particulières')} : ${o.marks}`);
        return out;
    };
    F.register({type: 'physical', icon: '🧍', label: 'Signalement physique', help: 'Taille (en pieds et pouces ou en cm), cheveux, yeux, marques… comme sur un registre matricule ou un passeport', cat: 'people', full: true,
        valueEditorHtml: (f, v, c) => { const o = obj(v), pp = o.unit === 'pp';
            return `<div class="h-fxa-box"><span class="h-fx-pair"><select name="${c.name}_unit" aria-label="${esc(T('Unité de la taille'))}"><option value="cm" ${pp ? '' : 'selected'}>${esc(T('Taille en cm'))}</option><option value="pp" ${pp ? 'selected' : ''}>${esc(T('Taille en pieds, pouces, lignes (avant 1800)'))}</option></select></span>
            <span class="h-fxa-nums" data-fxa-u="cm" ${pp ? 'hidden' : ''}>${numIn(`${c.name}_cm`, o.cm, '168', 'cm', ' step="0.5"')}</span>
            <span class="h-fxa-nums" data-fxa-u="pp" ${pp ? '' : 'hidden'}>${numIn(`${c.name}_ft`, o.ft, '5', 'pieds')}${numIn(`${c.name}_inch`, o.inch, '2', 'pouces')}${numIn(`${c.name}_lig`, o.lig, '', 'lignes (1/12 de pouce)')}</span>
            <output class="h-fx-out" data-fxa-cm></output>
            <span class="h-fxa-grid">${SIG.slice(0, 3).map(([k, l, ph]) => `<label>${esc(T(l))}<input name="${c.name}_${k}" value="${esc(o[k] || '')}" maxlength="60" placeholder="${esc(T(ph))}"></label>`).join('')}</span>
            <details class="h-fxa-more" ${SIG.slice(3).some(([k]) => o[k]) ? 'open' : ''}><summary>${esc(T('Front, nez, bouche, menton, visage, teint'))}</summary><span class="h-fxa-grid">${SIG.slice(3).map(([k, l, ph]) => `<label>${esc(T(l))}<input name="${c.name}_${k}" value="${esc(o[k] || '')}" maxlength="60" placeholder="${esc(T(ph))}"></label>`).join('')}</span></details>
            <label class="h-fx-sub">${esc(T('Marques particulières'))}<input name="${c.name}_marks" value="${esc(o.marks || '')}" maxlength="200" placeholder="${esc(T('cicatrice au front, tatouage…'))}"></label></div>`; },
        bind: (box, f, c) => { const u = val(box, `${c.name}_unit`); u?.addEventListener('change', () => box.querySelectorAll('[data-fxa-u]').forEach(x => { x.hidden = x.dataset.fxaU !== u.value; })); },
        readValue: (box, f, c) => { const u = val(box, `${c.name}_unit`); if (!u) return undefined; const g = k => (val(box, `${c.name}_${k}`)?.value || '').trim(); const o = {unit: u.value === 'pp' ? 'pp' : 'cm'};
            if (o.unit === 'pp') Object.assign(o, {ft: int(g('ft')), inch: int(g('inch')), lig: int(g('lig'))}); else o.cm = num(g('cm'));
            SIG.forEach(([k]) => { o[k] = g(k).slice(0, 60); }); o.marks = g('marks').slice(0, 200); return o; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fxa-cm]'); if (!out) return; const cm = heightCm(o); out.textContent = cm && o.unit === 'pp' ? `= ${nf(cm, 1)} cm (${nf(cm / 100, 2)} m) — ${T('pied du roi : 32,48 cm, pouce : 2,707 cm')}` : ''; },
        isEmpty: (f, v) => !sigParts(obj(v)).length,
        renderHtml: (f, v) => { const p = sigParts(obj(v)); return p.length ? `<span class="h-fxa-v">🧍 ${esc(p.join(' · '))}</span>` : ''; },
        toText: (f, v) => sigParts(obj(v)).join(', ')});
    F.heightCm = heightCm;

    /* ═════════ 5 🔢 Numéro Sosa / d'Aboville (calculé : les numéros de l'app) ═════════ */
    const sosaInfo = id => {
        const app = A(); if (!id) return null;
        let sosa = ''; let dab = '';
        try { sosa = String(app.sosaNumbersText?.(id) || ''); } catch (_) {} try { dab = String(app.dabovilleNumberFor?.(id) || ''); } catch (_) {}
        const n = Number(sosa.split(/[,&]/)[0]) || 0, gen = n ? Math.floor(Math.log2(n)) + 1 : 0;
        const side = n >= 2 ? (n < 3 * 2 ** (gen - 2) ? T('côté paternel') : T('côté maternel')) : '';
        return {sosa, dab, gen, side};
    };
    const sosaText = (f, ctx) => {
        const s = sosaInfo(pid(ctx)); if (!s) return '';
        const parts = [];
        if (f.show !== 'dab') parts.push(s.sosa ? [T('Sosa {n}', {n: s.sosa}), s.gen === 1 ? T('le de cujus') : T('génération {g}', {g: String(s.gen)}), s.side].filter(Boolean).join(', ') : '');
        if (f.show !== 'sosa' && s.dab) parts.push(T('d’Aboville {n}', {n: s.dab}));
        return parts.filter(Boolean).join(' · ');
    };
    F.register({type: 'sosanum', icon: '🔢', label: 'Numéro Sosa / d’Aboville', help: 'Calculé tout seul pour la personne de la fiche : son numéro Sosa (génération, côté) et d’Aboville', cat: 'people', fillable: false, noHelp: true,
        defaults: () => ({show: 'both'}),
        editorHtml: f => `<label>${esc(T('Montrer'))}<select data-be="show">${[['both', 'Sosa et d’Aboville'], ['sosa', 'Sosa seulement'], ['dab', 'd’Aboville seulement']].map(([k, l]) => `<option value="${k}" ${(f.show || 'both') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
            <small class="muted span-2">${esc(T('Les numéros viennent de la numérotation de l’app (Sosa n°1 = le de cujus, Réglages → Arbre) : rien à remplir.'))}</small>`,
        valueEditorHtml: (f, v, c) => `<output class="h-fx-out h-fx-formula" data-fxa-sosa>${esc(sosaText(f, c) || T('pas dans l’ascendance ni la descendance numérotée'))}</output>`,
        readValue: () => undefined,
        renderHtml(f, v, ctx) { const t = sosaText(f, ctx); return t ? `<span class="h-fx-formula">${esc(t)}</span>` : ''; },
        toText: (f, v, ctx) => sosaText(f, ctx),
        isEmpty: () => true});

    /* ═════════ 7 ⏰ Échéance / rappel (les rappels de l'app) ═════════ */
    const isoOk = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
    const isoText = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? dateText({y: +m[1], m: +m[2], d: +m[3]}) : ''; };
    const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const daysTo = iso => Math.round((Date.UTC(...iso.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0))) - Date.UTC(...todayIso().split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)))) / 86400000);
    const dueState = o => { if (o.done) return ['done', `✅ ${T('fait')}`]; if (!isoOk(o.date)) return ['', '']; const n = daysTo(o.date);
        return n < 0 ? ['late', `⚠️ ${T('en retard de {n}', {n: plural(-n, 'jour', 'jours')})}`] : n === 0 ? ['today', `⏰ ${T('aujourd’hui')}`] : ['soon', `⏳ ${T('dans {n}', {n: plural(n, 'jour', 'jours')})}`]; };
    const dlText = (f, v) => { const o = obj(v); if (o.hid || (!o.date && !o.what)) return ''; return [isoText(o.date), o.what, dueState(o)[1].replace(/^\S+\s/, '')].filter(Boolean).join(' — '); };
    function openReminders() { const app = A(); document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; d.close(); }); if (app.state) app.state.listType = 'reminders'; app.setModule?.('listes'); }
    document.addEventListener('click', e => { if (e.target.closest?.('[data-fxa-reminders]')) { e.preventDefault(); openReminders(); } });
    F.register({type: 'deadline', icon: '⏰', label: 'Échéance, rappel', help: 'Une date et ce qu’il faut faire : posé dans les rappels de l’app (Listes → Rappels)', cat: 'dates',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxa-box"><span class="h-fx-pair"><input type="date" name="${c.name}_date" value="${esc(isoOk(o.date) ? o.date : '')}" aria-label="${esc(T('Échéance'))}" class="h-fx-year"${c.req}><input name="${c.name}_what" value="${esc(o.what || '')}" maxlength="120" placeholder="${esc(T('Commander l’acte de mariage…'))}" aria-label="${esc(T('Ce qu’il faut faire'))}"></span>
            <input type="hidden" name="${c.name}_rid" value="${esc(Number(o.rid) || '')}"><output class="h-fx-out" data-fxa-due></output>
            ${ro() ? '' : `<span class="h-fxa-btnrow"><button type="button" class="button small" data-fxa-remind>⏰ ${esc(T(Number(o.rid) ? 'Mettre à jour le rappel' : 'Ajouter aux rappels'))}</button><button type="button" class="link-button" data-fxa-reminders>${esc(T('Voir les rappels'))} ↗</button></span>`}</div>`; },
        bind: (box, f, c) => box.querySelector('[data-fxa-remind]')?.addEventListener('click', async e => {
            const b = e.currentTarget, date = val(box, `${c.name}_date`).value, what = val(box, `${c.name}_what`).value.trim(), rid = val(box, `${c.name}_rid`), app = A();
            if (!isoOk(date)) return window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(val(box, `${c.name}_date`), T('Choisis la date de l’échéance.')) : app.toast?.(T('Choisis la date de l’échéance.'), 'error');
            const p = app.state?.currentPerson?.person, who = p && app.personName ? app.personName(p) : '';
            const title = (what || f.label || T('Échéance')) + (who ? ` — ${who}` : '');
            b.disabled = true;
            try {
                const old = Number(rid.value) || 0;
                const r = await app.api('save_standalone_reminder', {}, {method: 'POST', body: {id: old, title: title.slice(0, 200), notes: T('Depuis le champ « {f} » d’un bloc de la fiche.', {f: f.label || ''}), reminder_mode: 'on', reminder_due_at: date, reminder_category: ''}});
                const id = Number(r?.result?.id ?? r?.id) || 0; rid.value = id || ''; b.textContent = `⏰ ${T('Mettre à jour le rappel')}`; fire(rid);
                const msg = old ? T('Rappel mis à jour.') : T('Rappel ajouté : {t}', {t: title});
                if (!old && id && app.undoToast) app.undoToast(msg, {undo: async () => { await app.api('delete_standalone_reminder', {}, {method: 'POST', body: {id}}); if (rid.isConnected && Number(rid.value) === id) { rid.value = ''; b.textContent = `⏰ ${T('Ajouter aux rappels')}`; fire(rid); } }});
                else app.toast?.(msg);
            } catch (err) { app.toast?.(err.message, 'error'); } finally { b.disabled = false; }
        }),
        readValue: (box, f, c) => { const d = val(box, `${c.name}_date`); if (!d) return undefined; return {date: isoOk(d.value) ? d.value : '', what: val(box, `${c.name}_what`).value.trim().slice(0, 120), rid: Number(val(box, `${c.name}_rid`).value) || ''}; },
        live: (box, f, data) => { const out = box.querySelector('[data-fxa-due]'); if (!out) return; const o = obj(data[f.key]); out.textContent = dueState(o)[1]; },
        isEmpty: (f, v) => !isoOk(obj(v).date) && !obj(v).what,
        renderHtml: (f, v) => { const o = obj(v); if (o.hid || (!o.date && !o.what)) return ''; const [k, s] = dueState(o);
            return `<span class="h-fxa-v">${o.date ? `📅 <strong>${esc(isoText(o.date))}</strong>` : ''}${o.what ? ` — ${esc(o.what)}` : ''}${s ? ` <span class="h-fxa-pill${k === 'late' ? ' h-fxa-bad' : k === 'done' ? ' h-fxa-ok' : ''}">${esc(s)}</span>` : ''}${Number(o.rid) && !ro() ? ` <button type="button" class="link-button" data-fxa-reminders>${esc(T('dans les rappels'))} ↗</button>` : ''}</span>`; },
        toText: dlText});

    /* ═════════ 9 ⚖️ Qualité de la preuve (les mots des Dossiers de preuve) ═════════ */
    const EV_AXES = [
        ['q', 'La source', [['original', 'Originale', 'l’acte lui-même, ou sa photo'], ['derived', 'Dérivée', 'une copie, un relevé, une table, une transcription'], ['authored', 'Écrite par un auteur', 'un livre, un arbre en ligne, un souvenir de famille']]],
        ['i', 'L’information', [['primary', 'Primaire', 'donnée par un témoin du fait, au moment des faits'], ['secondary', 'Secondaire', 'rapportée plus tard, ou de seconde main'], ['unknown', 'On ne sait pas', 'on ignore qui l’a donnée']]],
        ['e', 'L’indice', [['direct', 'Direct', 'l’acte dit la chose en toutes lettres'], ['indirect', 'Indirect', 'il faut le déduire en rapprochant plusieurs indices'], ['negative', 'Négatif', 'une absence qui parle (pas d’acte là où il devrait y en avoir)']]],
    ];
    const evLabel = (ax, k) => { const a = EV_AXES.find(x => x[0] === ax), it = a && a[2].find(y => y[0] === k); return it ? T(it[1]) : ''; };
    const evScore = o => (o.q === 'original' ? 1 : 0) + (o.i === 'primary' ? 1 : 0) + (o.e === 'direct' ? 1 : 0);
    const evVerdict = o => (!o.q && !o.i && !o.e ? '' : T(['Indice faible', 'Indice à conforter', 'Indice solide', 'Indice très solide'][evScore(o)]));
    const evParts = o => [o.q ? `${T('source')} ${evLabel('q', o.q).toLowerCase()}` : '', o.i ? `${T('information')} ${evLabel('i', o.i).toLowerCase()}` : '', o.e ? `${T('indice')} ${evLabel('e', o.e).toLowerCase()}` : ''].filter(Boolean);
    F.register({type: 'evidence', icon: '⚖️', label: 'Qualité de la preuve', help: 'Source originale ou dérivée, information primaire ou secondaire, indice direct ou indirect', cat: 'choix', full: true,
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxa-ev">${EV_AXES.map(([ax, l, list]) => `<div class="h-fxa-box">${sub(l)}<span class="h-fx-seg" role="radiogroup" aria-label="${esc(T(l))}">${list.map(([k, kl, h]) => `<label class="h-fx-segbtn" title="${esc(T(h))}"><input type="radio" name="${c.name}_${ax}" value="${k}" ${o[ax] === k ? 'checked' : ''}><span>${esc(T(kl))}</span></label>`).join('')}</span></div>`).join('')}
            <label class="h-fx-sub">${esc(T('Pourquoi (facultatif)'))}<input name="${c.name}_note" value="${esc(o.note || '')}" maxlength="200" placeholder="${esc(T('l’acte de baptême, écrit le jour même'))}"></label><output class="h-fx-out" data-fxa-ev></output></div>`; },
        readValue: (box, f, c) => { if (!val(box, `${c.name}_note`)) return undefined; const r = ax => box.querySelector(`[name="${c.name}_${ax}"]:checked`)?.value || ''; return {q: r('q'), i: r('i'), e: r('e'), note: val(box, `${c.name}_note`).value.trim().slice(0, 200)}; },
        live: (box, f, data) => { const out = box.querySelector('[data-fxa-ev]'); if (out) out.textContent = evVerdict(obj(data[f.key])) ? `⚖️ ${evVerdict(obj(data[f.key]))}` : ''; },
        isEmpty: (f, v) => { const o = obj(v); return !o.q && !o.i && !o.e && !o.note; },
        renderHtml: (f, v) => { const o = obj(v), p = evParts(o); if (!p.length && !o.note) return ''; return `<span class="h-fxa-v">${evVerdict(o) ? `<strong>⚖️ ${esc(evVerdict(o))}</strong> ` : ''}<span class="h-fxa-tags">${p.map(x => `<span class="h-fxa-tag">${esc(x)}</span>`).join('')}</span>${o.note ? `<small>${esc(o.note)}</small>` : ''}</span>`; },
        toText: (f, v) => { const o = obj(v), p = evParts(o); if (!p.length && !o.note) return ''; return [evVerdict(o), p.join(', '), o.note].filter(Boolean).join(' — '); }});

    /* ═════════ 10 🛠️ Métier (le dictionnaire des métiers anciens de l'app) ═════════ */
    const tradeFind = (D, s, max = 5) => { const k = fold(s); if (!D || k.length < 3) return []; const exact = [], start = [], part = [];
        D.list.forEach(t => { if (t.forms.includes(k)) exact.push(t); else if (t.forms.some(x => x.startsWith(k))) start.push(t); else if (k.length >= 4 && t.forms.some(x => x.includes(k))) part.push(t); });
        return [...exact, ...start, ...part].slice(0, max); };
    const tradeByKey = k => dict.met?.list.find(t => t.key === k) || null;
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fxa-trade]'); if (!b) return; e.preventDefault(); ext().oldTrade?.open?.(b.dataset.fxaTradeTxt || '', {key: b.dataset.fxaTrade}); });
    const jobText = (f, v) => { const o = obj(v); if (!o.text) return ''; const def = o.def || tradeByKey(o.key)?.desc || ''; return [o.text + (o.when ? ` (${o.when})` : ''), def].filter(Boolean).join(' : '); };
    F.register({type: 'oldjob', icon: '🛠️', label: 'Métier', help: 'Un métier, expliqué par le dictionnaire des métiers anciens de l’app (sabotier, tisserand, laboureur…)', cat: 'people',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxa-box"><span class="h-fx-pair"><input name="${c.name}" value="${esc(o.text || '')}" maxlength="80" placeholder="${esc(T('sabotier, tisserand en toile…'))}" autocomplete="off" aria-label="${esc(T('Métier'))}"${c.req}><input name="${c.name}_when" value="${esc(o.when || '')}" maxlength="40" placeholder="${esc(T('en 1872'))}" aria-label="${esc(T('Quand, où'))}" class="h-fx-year"></span>
            <input type="hidden" name="${c.name}_key" value="${esc(o.key || '')}"><div class="h-fx-out" data-fxa-job></div></div>`; },
        bind: (box, f, c) => {
            const inp = val(box, c.name), key = val(box, `${c.name}_key`), out = box.querySelector('[data-fxa-job]'); if (!inp) return;
            const draw = async () => {
                const D = await metiers(), s = inp.value.trim(); if (!out.isConnected) return;
                if (!D) { out.innerHTML = ''; return; }
                const hits = tradeFind(D, s), cur = tradeByKey(key.value);
                if (cur && !cur.forms.includes(fold(s)) && !fold(s).includes(fold(cur.name))) key.value = '';
                if (!key.value && hits[0] && hits[0].forms.includes(fold(s))) key.value = hits[0].key;
                const sel = tradeByKey(key.value);
                out.innerHTML = `${sel ? `<p>🛠️ <strong>${esc(sel.name)}</strong> : ${esc(sel.desc)} ${ext().oldTrade ? `<button type="button" class="link-button" data-fxa-trade="${esc(sel.key)}">${esc(T('la fiche du métier'))} ↗</button>` : ''}</p>` : ''}
                    ${hits.filter(t => t !== sel).length ? `<span class="h-fxa-sugg">${hits.filter(t => t !== sel).map(t => `<button type="button" class="button small secondary" data-fxa-pick="${esc(t.key)}" title="${esc(t.desc)}">${esc(t.name)}</button>`).join('')}</span>` : ''}
                    ${sel || hits.length ? `<small class="muted">${esc(T('Dictionnaire des métiers anciens de l’app'))} (${link(D.meta.licence_url, D.meta.licence || 'CC BY-SA 4.0')})</small>` : s.length >= 3 ? `<small class="muted">${esc(T('Pas dans le dictionnaire : le métier est gardé tel quel.'))}</small>` : ''}`;
            };
            let tm = 0; inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 150); });
            out.addEventListener('click', e => { const b = e.target.closest('[data-fxa-pick]'); if (!b) return; const t = tradeByKey(b.dataset.fxaPick); if (!t) return; key.value = t.key; inp.value = t.name; fire(inp); draw(); });
            if (inp.value) draw();
        },
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; const k = val(box, `${c.name}_key`).value; return {text: el.value.trim().slice(0, 80), key: el.value.trim() ? k : '', when: val(box, `${c.name}_when`).value.trim().slice(0, 40)}; },
        isEmpty: (f, v) => !obj(v).text,
        renderHtml: (f, v) => { const o = obj(v); if (!o.text) return ''; const def = o.def || tradeByKey(o.key)?.desc || '';
            return `<span class="h-fxa-v">🛠️ <strong>${esc(o.text)}</strong>${o.when ? ` <span class="muted">(${esc(o.when)})</span>` : ''}${def ? `<small>${esc(def)}${o.key && ext().oldTrade ? ` <button type="button" class="link-button" data-fxa-trade="${esc(o.key)}">${esc(T('la fiche du métier'))} ↗</button>` : ''}</small>` : ''}</span>`; },
        toText: jobText});

    /* ═════════ 11 🎖️ Titre, qualité, fonction ═════════ */
    // rédigé pour LCNDA (définitions courtes) ; les « Titres et qualités » des actes viennent de tn2-formules (d'après Littré)
    const OWN_TITLES = [['écuyer', 'premier titre de la noblesse, porté par un noble sans titre plus élevé'], ['chevalier', 'titre de noblesse au-dessus d’écuyer ; aussi membre d’un ordre (Saint-Louis, Légion d’honneur…)'],
        ['baron', 'titre de noblesse (baron, vicomte, comte, marquis, duc : du plus bas au plus haut)'], ['vicomte', 'titre de noblesse entre baron et comte'], ['comte', 'titre de noblesse entre vicomte et marquis'], ['marquis', 'titre de noblesse entre comte et duc'],
        ['seigneur', 'celui qui possède une seigneurie : des terres et des droits sur leurs habitants'], ['bourgeois', 'habitant d’une ville qui en a les droits ; souvent un rentier ou un marchand aisé'],
        ['maire', 'chef de la commune (depuis 1790), élu ou nommé selon les époques'], ['adjoint', 'remplace le maire ; tient souvent les registres d’état civil'], ['conseiller municipal', 'membre élu du conseil de la commune'],
        ['syndic', 'sous l’Ancien Régime, représentant des habitants d’une paroisse ou d’une communauté'], ['consul', 'dans le Midi, magistrat élu d’une ville ou d’un bourg (avant 1790)'], ['échevin', 'dans le Nord et à Paris, magistrat élu de la ville (avant 1790)'],
        ['marguillier', 'habitant chargé des biens et des comptes de la paroisse (la fabrique)'], ['notaire royal', 'notaire nommé par le roi, avant 1791'], ['procureur fiscal', 'officier de justice d’un seigneur, qui poursuit les délits'],
        ['juge de paix', 'juge du canton (depuis 1790) pour les petites affaires'], ['garde champêtre', 'garde des champs et des récoltes de la commune'], ['curé', 'prêtre à la tête d’une paroisse'], ['vicaire', 'prêtre qui aide le curé']];
    const TQ_KINDS = [['titre', 'Titre (noblesse, honneur)'], ['qualite', 'Qualité (sieur, honorable homme…)'], ['fonction', 'Fonction, charge, mandat']];
    async function titleExplain(s) {
        const k = fold(s); if (k.length < 3) return null;
        const D = await formules(); const rows = arr(D?.rows);
        const hit = rows.find(r => [r.w, ...arr(r.alt)].some(x => fold(x) === k)) || rows.find(r => [r.w, ...arr(r.alt)].some(x => fold(x).length >= 4 && ` ${k} `.includes(` ${fold(x)} `)));
        if (hit) return {w: hit.w, m: hit.m, src: 'lit'};
        const own = OWN_TITLES.find(([w]) => fold(w) === k) || OWN_TITLES.find(([w]) => ` ${k} `.includes(` ${fold(w)} `));
        if (own) return {w: own[0], m: own[1], src: 'own'};
        const M = await metiers(), t = tradeFind(M, s, 1)[0];
        return t && t.forms.includes(k) ? {w: t.name, m: t.desc, src: 'met'} : null;
    }
    const tqKind = k => (TQ_KINDS.find(x => x[0] === k) ? T(TQ_KINDS.find(x => x[0] === k)[1]).replace(/\s*\(.*$/, '').toLowerCase() : '');
    const tqText = (f, v) => { const o = obj(v); if (!o.text) return ''; return [`${o.text}${o.kind ? ` (${tqKind(o.kind)})` : ''}${o.when ? `, ${o.when}` : ''}`, o.ex ? `« ${o.ex.split(' : ')[0]} » : ${o.ex.split(' : ').slice(1).join(' : ')}` : ''].filter(Boolean).join(' — '); };
    F.register({type: 'titleq', icon: '🎖️', label: 'Titre, qualité, fonction', help: 'Écuyer, sieur, honorable homme, maire, syndic… expliqué en mots simples', cat: 'people',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxa-box"><span class="h-fx-pair"><select name="${c.name}_kind" aria-label="${esc(T('Sorte'))}">${TQ_KINDS.map(([k, l]) => `<option value="${k}" ${(o.kind || 'qualite') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>
            <input name="${c.name}" value="${esc(o.text || '')}" maxlength="80" placeholder="${esc(T('honorable homme, écuyer, maire…'))}" aria-label="${esc(T('Titre, qualité ou fonction'))}"${c.req}></span>
            <label class="h-fx-sub">${esc(T('Où, quand (facultatif)'))}<input name="${c.name}_when" value="${esc(o.when || '')}" maxlength="60" placeholder="${esc(T('maire de Tulle, 1830-1848'))}"></label>
            <input type="hidden" name="${c.name}_ex" value="${esc(o.ex || '')}"><output class="h-fx-out" data-fxa-tq></output></div>`; },
        bind: (box, f, c) => { const inp = val(box, c.name), ex = val(box, `${c.name}_ex`), out = box.querySelector('[data-fxa-tq]'); if (!inp) return;
            const draw = async () => { const r = await titleExplain(inp.value); if (!out.isConnected) return; ex.value = r ? `${r.w} : ${r.m}`.slice(0, 300) : '';
                out.innerHTML = r ? `🎖️ « ${esc(r.w)} » : ${esc(r.m)} <small class="muted">${r.src === 'lit' ? `(${esc(T('d’après Littré'))}, ${link('https://creativecommons.org/licenses/by-sa/4.0/deed.fr', 'CC BY-SA 4.0')})` : r.src === 'met' ? `(${esc(T('Dictionnaire des métiers anciens de l’app'))})` : ''}</small>` : ''; fire(ex); };
            let tm = 0; inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 150); }); if (inp.value) draw(); },
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; return {kind: val(box, `${c.name}_kind`).value, text: el.value.trim().slice(0, 80), when: val(box, `${c.name}_when`).value.trim().slice(0, 60), ex: el.value.trim() ? val(box, `${c.name}_ex`).value.slice(0, 300) : ''}; },
        isEmpty: (f, v) => !obj(v).text,
        renderHtml: (f, v) => { const o = obj(v); if (!o.text) return ''; const [w, ...m] = String(o.ex || '').split(' : ');
            return `<span class="h-fxa-v">🎖️ <strong>${esc(o.text)}</strong>${o.kind ? ` <span class="muted">(${esc(tqKind(o.kind))})</span>` : ''}${o.when ? `, ${esc(o.when)}` : ''}${o.ex ? `<small>« ${esc(w)} » : ${esc(m.join(' : '))}</small>` : ''}</span>`; },
        toText: tqText});

    /* ═════════ 12 🩺 Cause de décès (les vieux mots expliqués) ═════════ */
    const LITTRE_URL = 'https://fr.wikisource.org/wiki/Dictionnaire_de_la_langue_fran%C3%A7aise_(Littr%C3%A9)';
    const dcText = (f, v) => { const o = obj(v); if (!o.text) return ''; return [o.text, ...arr(o.ex).map(x => `« ${x[0]} » : ${x[1]}`)].join(' — '); };
    F.register({type: 'deathcause', icon: '🩺', label: 'Cause de décès', help: 'Comme dans l’acte (« fluxion de poitrine », « mal caduc ») : les vieux mots sont expliqués', cat: 'people',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxa-box"><input name="${c.name}" value="${esc(o.text || '')}" maxlength="160" placeholder="${esc(T('fluxion de poitrine'))}" aria-label="${esc(f.label)}"${c.req}><input type="hidden" name="${c.name}_ex" value="${esc(JSON.stringify(arr(o.ex)))}"><div class="h-fx-out" data-fxa-dc></div></div>`; },
        bind: (box, f, c) => { const inp = val(box, c.name), ex = val(box, `${c.name}_ex`), out = box.querySelector('[data-fxa-dc]'); if (!inp) return;
            const draw = async () => { const D = await maladies(); if (!out.isConnected) return; const hits = D ? findTerms(inp.value, D.idx, 3) : [];
                ex.value = JSON.stringify(hits.map(r => [r.w, r.m]));
                out.innerHTML = hits.length ? `<ul class="h-fxa-ex">${hits.map(r => `<li>🩺 « ${esc(r.w)} » : ${esc(r.m)}</li>`).join('')}</ul><small class="muted">${esc(T('Le sens le plus fréquent du mot ancien : ce n’est pas un diagnostic.'))} (${esc(T('d’après Littré'))}, ${link(D.meta.licence_url || 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr', D.meta.licence || 'CC BY-SA 4.0')})</small>` : ''; fire(ex); };
            let tm = 0; inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 150); }); if (inp.value) draw(); },
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; let ex = []; try { ex = arr(JSON.parse(val(box, `${c.name}_ex`).value || '[]')); } catch (_) {} return {text: el.value.trim().slice(0, 160), ex: el.value.trim() ? ex.slice(0, 3) : []}; },
        isEmpty: (f, v) => !obj(v).text,
        renderHtml: (f, v) => { const o = obj(v); if (!o.text) return ''; return `<span class="h-fxa-v">🩺 <strong>${esc(o.text)}</strong>${arr(o.ex).length ? `<ul class="h-fxa-ex">${arr(o.ex).map(x => `<li>« ${esc(x[0])} » : ${esc(x[1])}</li>`).join('')}</ul><small class="muted">${esc(T('Le sens le plus fréquent du mot ancien : ce n’est pas un diagnostic.'))} ${link(LITTRE_URL, T('d’après Littré'))}</small>` : ''}</span>`; },
        toText: dcText});

    /* ═════════ 13 🗺 Pays à une date (frontières CShapes de l'app) ═════════ */
    const crd = v => (v === null || v === undefined || String(v).trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));
    const okPt = (lat, lon) => crd(lat) !== null && crd(lon) !== null && Math.abs(crd(lat)) <= 90 && Math.abs(crd(lon)) <= 180 && !(Number(lat) === 0 && Number(lon) === 0);
    const placeIn = (name, o) => (ext().placeField ? ext().placeField(name, o.place || '', crd(o.lat) ?? '', crd(o.lon) ?? '', T('Ville, village, paroisse…'))
        : `<input name="${esc(name)}" value="${esc(o.place || '')}" placeholder="${esc(T('Ville, village, paroisse…'))}"><input type="hidden" name="${esc(name)}_lat" value="${esc(crd(o.lat) ?? '')}"><input type="hidden" name="${esc(name)}_lon" value="${esc(crd(o.lon) ?? '')}">`);
    const dnum = p => (p?.y ? p.y * 10000 + (p.m ? p.m * 100 + (p.d || 15) : 701) : 0);
    async function countryAt(lat, lon, dateTxt) {
        const MC = ext().mondeContexte; if (!MC?.load || !okPt(lat, lon)) return null;
        const p = parseDate(dateTxt); if (!p?.y) return {err: T('Écris une date (une année suffit).')};
        if (p.y < (MC.FIRST_EUROPE || 1816)) return {err: T('Avant 1816, l’app ne connaît pas les frontières.')};
        const B = await MC.load(); const then = MC.lookup(B, lat, lon, dnum({...p, y: Math.min(p.y, MC.LAST || 2019)})), now = MC.today(B, lat, lon);
        return {then: then?.label || '', now: now?.label || '', attr: B.raw?.attr || 'CShapes 2.0 (ETH Zürich)', licence: B.raw?.licence || 'CC BY-NC-SA 4.0', url: B.raw?.licence_url || 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr'};
    }
    const CSHAPES = 'https://icr.ethz.ch/data/cshapes/';
    const caText = (f, v) => { const o = obj(v); if (!o.place && !o.then && !o.nat) return ''; return [[o.place, o.date].filter(Boolean).join(', '), o.then ? T('pays de l’époque : {p}', {p: o.then}) : '', o.now && o.now !== o.then ? T('aujourd’hui : {p}', {p: o.now}) : '', o.nat ? T('nationalité notée : {n}', {n: o.nat}) : ''].filter(Boolean).join(' — '); };
    F.register({type: 'countryat', icon: '🗺', label: 'Pays à une date', help: 'Le pays d’un lieu à une date (Strasbourg en 1892 : Empire allemand), et la nationalité notée', cat: 'places', full: true,
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fx-pd">${sub('Lieu')}${placeIn(`${c.name}_place`, o)}
            <span class="h-fx-pair"><label class="h-fx-sub">${esc(T('Date'))}<input name="${c.name}_date" value="${esc(o.date || '')}" placeholder="${esc(T('1892'))}"${c.req}></label><label class="h-fx-sub">${esc(T('Nationalité notée (facultatif)'))}<input name="${c.name}_nat" value="${esc(o.nat || '')}" maxlength="60" placeholder="${esc(T('allemande'))}"></label></span>
            <input type="hidden" name="${c.name}_then" value="${esc(o.then || '')}"><input type="hidden" name="${c.name}_now" value="${esc(o.now || '')}"><div class="h-fx-out" data-fxa-ca></div></div>`; },
        readValue: (box, f, c) => { const d = val(box, `${c.name}_date`); if (!d) return undefined; const t = val(box, `${c.name}_place`), lat = crd(val(box, `${c.name}_place_lat`)?.value), lon = crd(val(box, `${c.name}_place_lon`)?.value), pt = okPt(lat, lon);
            return {place: (t?.value || '').trim().slice(0, 200), lat: pt ? lat : null, lon: pt ? lon : null, date: d.value.trim().slice(0, 60), nat: val(box, `${c.name}_nat`).value.trim().slice(0, 60), then: pt ? val(box, `${c.name}_then`).value.slice(0, 120) : '', now: pt ? val(box, `${c.name}_now`).value.slice(0, 120) : ''}; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fxa-ca]'); if (!out) return; const sig = `${o.lat}|${o.lon}|${o.date}`; if (out.dataset.sig === sig) return; out.dataset.sig = sig;
            const put = (th, nw) => { const a = box.querySelector('[name$="_then"]'), b = box.querySelector('[name$="_now"]'); if (a) a.value = th; if (b) b.value = nw; };
            if (!okPt(o.lat, o.lon) || !o.date) { put('', ''); out.textContent = o.place && !okPt(o.lat, o.lon) ? T('Choisis le lieu dans le menu pour le placer sur la carte.') : ''; return; }
            out.textContent = T('On cherche les frontières de l’époque…');
            countryAt(o.lat, o.lon, o.date).then(r => { if (out.dataset.sig !== sig) return; if (!r) { out.textContent = T('Les frontières anciennes ne sont pas chargées.'); put('', ''); return; }
                if (r.err) { out.textContent = `⚠️ ${r.err}`; put('', ''); return; }
                put(r.then, r.now); out.innerHTML = r.then ? `🗺 <strong>${esc(r.then)}</strong>${r.now && r.now !== r.then ? ` · ${esc(T('aujourd’hui : {p}', {p: r.now}))}` : ''} <small class="muted">${esc(r.attr)} ${link(r.url, r.licence)}</small>` : esc(T('Aucun pays connu à cet endroit à cette date.')); })
                .catch(e => { if (out.dataset.sig === sig) out.textContent = `⚠️ ${e.message}`; }); },
        isEmpty: (f, v) => { const o = obj(v); return !o.place && !o.date && !o.nat; },
        renderHtml: (f, v) => { const o = obj(v); if (!o.place && !o.then && !o.nat) return '';
            return `<span class="h-fxa-v">${o.place ? `📍 ${esc(o.place)}` : ''}${o.date ? `, ${esc(o.date)}` : ''}${o.then ? ` → 🗺 <strong>${esc(o.then)}</strong>` : ''}${o.now && o.now !== o.then ? ` <span class="muted">(${esc(T('aujourd’hui : {p}', {p: o.now}))})</span>` : ''}${o.nat ? `<small>${esc(T('nationalité notée : {n}', {n: o.nat}))}</small>` : ''}${o.then ? `<small class="muted">${esc(T('Frontières : CShapes (ETH Zürich)'))} ${link(CSHAPES, 'CC BY-NC-SA 4.0')}</small>` : ''}</span>`; },
        toText: caText});

    /* ═════════ 14 📋 Choix dans une liste de l'app ═════════ */
    // (un service d'archives ou une source : les sortes 🏛 Cote d'archives et 📚 Source + page existent déjà, heritage-champs-liens.js)
    const LISTS = [['event_type', '📅', 'Type d’événement ou d’acte'], ['label', '🏷', 'Étiquette'], ['house', '🏠', 'Maison'], ['periodical', '📰', 'Revue'], ['employer', '🏭', 'Employeur'], ['branch', '🌿', 'Branche']];
    const listOf = f => LISTS.find(x => x[0] === f.list) || LISTS[0];
    const evTypes = () => arr(A().state?.bootstrap?.eventTypes).filter(t => t && Number(t.id) > 0).map(t => ({id: Number(t.id), label: String(t.label || t.name || '')})).filter(t => t.label);
    const pickHtml = o => (P()?.pickerField ? P().pickerField(o) : `<input type="hidden" name="${esc(o.name)}" value=""><small class="muted">${esc(T('Le menu de choix n’est pas chargé.'))}</small>`);
    F.register({type: 'applist', icon: '📋', label: 'Choix dans une liste de l’app', help: 'Un type d’acte, une étiquette, une maison, une revue… choisi dans les listes de l’app', cat: 'choix',
        defaults: () => ({list: 'event_type'}),
        editorHtml: f => `<label>${esc(T('Quelle liste ?'))}<select data-be="list">${LISTS.map(([k, ic, l]) => `<option value="${k}" ${listOf(f)[0] === k ? 'selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select></label>`,
        valueEditorHtml: (f, v, c) => { const o = obj(v), [k, ic] = listOf(f), id = Number(o.id) || 0;
            if (k === 'event_type') { const ts = evTypes(); return `<select name="${c.name}" aria-label="${esc(f.label)}"${c.req}><option value="">—</option>${ts.map(t => `<option value="${t.id}" ${t.id === id ? 'selected' : ''}>${esc(T(t.label))}</option>`).join('')}</select>`; }
            return `<div class="h-fx-app">${pickHtml({name: c.name, kind: k, value: id ? (o.t ? {id, title: o.t, kind: k} : id) : null, placeholder: `${ic} ${T(listOf(f)[2])}`})}</div>`; },
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; const id = Number(el.value) || 0; const k = listOf(f)[0];
            const t = id && k === 'event_type' ? (evTypes().find(x => x.id === id)?.label || '') : ''; return id ? {k, id, ...(t ? {t} : {})} : {k: '', id: ''}; },
        isEmpty: (f, v) => !(Number(obj(v).id) > 0 || obj(v).n),
        renderHtml: (f, v) => { const o = obj(v), L = LISTS.find(x => x[0] === o.k) || listOf(f); if (o.hid || o.gone) return `<span class="h-fx-hid">${o.hid ? '🔒' : '⚠'} ${esc(T(o.n || 'Élément caché'))}</span>`; if (!(Number(o.id) > 0)) return '';
            return `<span class="h-fxa-pill">${esc(L[1])} ${esc(o.k === 'event_type' ? T(o.t || '') : o.t || T(L[2]))}</span>`; },
        toText: (f, v) => { const o = obj(v); if (o.hid || o.gone) return T(o.n || ''); if (!(Number(o.id) > 0)) return ''; return o.k === 'event_type' ? T(o.t || '') : o.t || ''; }});
})();
