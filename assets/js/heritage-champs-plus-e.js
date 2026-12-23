/* LCNDA — 🧩 Champs des blocs, lot E (champs-plus-4 : « temps, personnes, lieux »), dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus_e.php, réglages rangés par champs_plus_settings). Essais : tests/test-champs-plus-e.js
 * Presque tout est un RÉGLAGE d'une sorte qui existait déjà (reprise par extend(), comme heritage-champs-plus-c.js) :
 *   📅 Date ............ 41 jour de la semaine (julien avant le 20 décembre 1582) · 42 saison et travaux des champs du mois
 *   🎂 Âge à une date .. 43 comparé à l'espérance de vie de l'époque (Clio-Infra, déjà livré : ext.mondeContexte) · 59 âge déclaré / âge réel
 *   🔢 Nombre .......... 47 unité · 48 « sur 20 », « sur N »
 *   🎯 Degré de certitude 50 échelle de vraisemblance expliquée (chaque degré dit ce qu'il veut dire)
 *   📋 Liste de choix .. 54 choix en cascade (« Nouvelle-Aquitaine > Corrèze > Tulle ») · 140 priorité (la 1re réponse = la plus urgente)
 *   📍 Lieu ............ 125 code Insee · 65 altitude (la grille du relief, si installée ; sinon rien) · 66 distance au lieu de naissance
 *                        · 64 le lieu sur une carte ancienne (Cassini, état-major, IGN 1950 : fonds déjà dans l'app)
 *   🏠 Adresse ......... 68 ancien nom de la rue (nomenclature officielle de Paris, déjà livrée : ext.boussoleRues)
 *   🧭 Trajet A → B .... 63 itinéraire en plusieurs étapes, temps de trajet d'époque de chaque étape (LCNDA_CARTES_OUTILS)
 *   🧭 Lien vers un élément de l'app : sortes 📍 fiche d'un lieu (126), 🏷 étiquette, 📋 ma liste, 🔎 recherche enregistrée (145) ;
 *                        « à jour » (62, 143, 144) : nombre, premières personnes, état de l'enquête — relus par le serveur à chaque affichage
 *   🕓 Dates de saisie .. 37 + 129 « saisi par » (auteur) · 38 + 130 « relu par » et quand
 *   🤖 Calculé par l'app  56 fratrie et rang · 108 âge des parents à la naissance · 60 variantes du nom et leur source (celles de la fiche)
 *                        · 58 signatures retrouvées dans ses actes (encadrées dans la visionneuse : « Identifier une signature »)
 * Une seule sorte neuve : 49 ⇅ Classement par préférence (glisser, ou ↑ ↓ au clavier).
 * Existaient déjà : 44 journées de salaire et 45 prix d'hier / d'aujourd'hui (💰 Montant ancien : euros, pain, journées de journalier) ;
 * 109 génération et côté (🔢 Numéro Sosa / d'Aboville). 🔒 En consultation : jamais un vivant ni une fiche confidentielle nommés. */
(() => {
    'use strict';
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, obj, arr, nf, parseDate, dateText, durationText} = F;
    const A = () => window.LCNDA_APP || {};
    const ext = () => window.LCNDA_EXT || {};
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const ro = () => F.readOnly();
    const num = v => Number(v) || 0;
    const detailOf = ctx => ctx?.detail || A().state?.currentPerson || null;
    const chk = (prop, f, label) => `<label class="checkbox-line span-2"><input type="checkbox" data-be="${prop}" ${f[prop] ? 'checked' : ''}> ${esc(T(label))}</label>`;
    /** reprendre une sorte déjà déclarée : over(old) → les fonctions remplacées (old = l'ancienne déclaration) */
    function extend(type, over) { const old = F.get(type); if (!old || old.cpe) return; const d = {}; Object.keys(old).forEach(k => { d[k] = old[k]; }); F.register(Object.assign(d, over(old), {cpe: true})); }
    const isDead = p => !!p && (p.living_status === 'deceased' || !!p.death_year || !!p.death_date);
    const hiddenP = p => ro() && (!isDead(p) || Number(p?.is_private)); // 🔒 consultation : ni vivant ni fiche confidentielle
    const pname = p => ndName(p || {}, [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim()) || T('Sans nom');

    if (!document.getElementById('h-fxe-css')) {
        const st = document.createElement('style'); st.id = 'h-fxe-css';
        st.textContent = `.h-fxe-more{display:block;margin-top:2px;overflow-wrap:anywhere}.h-fxe-unit{display:flex;gap:4px;align-items:center;min-width:0}.h-fxe-unit input{flex:1 1 6em;min-width:0}
.h-fxe-unit>span{white-space:nowrap;font-weight:700}.h-fxe-col{display:grid;gap:4px;min-width:0}.h-fxe-col select,.h-fxe-col input{min-width:0;max-width:100%;box-sizing:border-box}
.h-fxe-rank{list-style:none;margin:0;padding:0;display:grid;gap:4px;min-width:0}.h-fxe-rank li{display:flex;gap:6px;align-items:center;border:2px solid var(--ink);padding:4px 6px;background:var(--paper,#fff);min-width:0}
.h-fxe-rank .h-fxe-n{font-weight:700;min-width:1.6em}.h-fxe-rank .h-fxe-t{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
.h-fxe-rank button{min-width:2em}.h-fxe-rankv{margin:0;padding-left:1.6em}
.h-fxe-prio{display:inline-block;border:2px solid var(--ink);padding:0 6px;font-weight:700;overflow-wrap:anywhere}
.h-fxe-vias{display:grid;gap:6px;min-width:0}.h-fxe-via{display:flex;gap:6px;align-items:end;min-width:0}.h-fxe-via>.h-place{flex:1 1 auto;min-width:0}
.h-fxe-legs{margin:4px 0 0;padding-left:1.2em}.h-fxe-legs li{overflow-wrap:anywhere}
.h-fxe-sibs{margin:0;padding-left:1.6em}.h-fxe-sibs li.is-me{font-weight:700}.h-fxe-sigs{display:flex;flex-wrap:wrap;gap:8px;min-width:0}
.h-fxe-sig{margin:0;border:2px solid var(--ink);padding:4px;max-width:100%;min-width:0}.h-fxe-sig canvas{display:block;max-width:100%;height:auto;background:#fff}.h-fxe-sig figcaption{font-size:.9em;overflow-wrap:anywhere}
.h-fxe-who{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px}.h-fxe-who .table-link{max-width:100%;overflow-wrap:anywhere;text-align:left}
.h-fxe-scale{margin:4px 0 0;padding-left:1.2em;font-size:.92em}.h-fxe-scale li{overflow-wrap:anywhere}
.h-fxe-map{margin-top:4px;max-width:100%;overflow:hidden}`;
        document.head.appendChild(st);
    }

    /* ═════════ 📅 Date : 41 jour de la semaine, 42 saison et travaux des champs ═════════ */
    const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    /** le jour de la semaine d'une date écrite (julienne avant le 20 décembre 1582, comme en France) ; '' si la date n'est pas complète */
    function weekday(p) {
        if (!p?.y || !p.m || !p.d || p.approx) return '';
        const a = Math.floor((14 - p.m) / 12), y = p.y + 4800 - a, m = p.m + 12 * a - 3;
        const julian = p.y < 1582 || (p.y === 1582 && (p.m < 12 || p.d < 20));
        const jdn = p.d + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) + (julian ? -32083 : -Math.floor(y / 100) + Math.floor(y / 400) - 32045);
        return DAYS[(jdn + 1) % 7];
    }
    /* les grands travaux de chaque mois (calendrier agricole traditionnel, rédigé pour LCNDA ; ils changent selon les régions) */
    const WORK = ['battage au fléau, taille des haies, veillées', 'taille de la vigne et des arbres, fumure', 'labours et semailles de printemps (avoine, orge)', 'semailles, sarclage, mise à l’herbe des bêtes',
        'sarclage, tonte des moutons, plantation des pommes de terre', 'fenaison (les foins)', 'moisson du seigle et du blé', 'moisson, battage, glanage', 'fin des moissons, premières vendanges, semailles d’automne',
        'vendanges, semailles du blé, ramassage des châtaignes', 'labours, glandée des porcs, tue-cochon', 'battage en grange, coupe du bois, veillées'];
    function season(p) {
        if (!p?.y || !p.m) return '';
        const md = p.m * 100 + (p.d || 15);
        return md >= 1221 || md < 320 ? 'hiver' : md < 621 ? 'printemps' : md < 922 ? 'été' : 'automne';
    }
    const SEASON_IC = {hiver: '❄️', printemps: '🌱', été: '☀️', automne: '🍂'};
    function dayInfo(f, v) {
        const p = parseDate(v); if (!p) return null;
        const wd = f.wday ? weekday(p) : '', se = f.season ? season(p) : '';
        if (!wd && !se) return null;
        return {wd, se, work: se && p.m ? WORK[p.m - 1] : ''};
    }
    const dayHtml = (f, v) => { const x = dayInfo(f, v); if (!x) return '';
        return `<small class="h-fxe-more" data-fxe-day>${x.wd ? `📆 ${esc(T('un {d}', {d: T(x.wd)}))}` : ''}${x.wd && x.se ? ' · ' : ''}${x.se ? `${SEASON_IC[x.se]} ${esc(T(x.se))} — ${esc(T('travaux des champs : {w}', {w: T(x.work)}))}` : ''}</small>`; };
    const dayText = (f, v) => { const x = dayInfo(f, v); return x ? [x.wd ? T(x.wd) : '', x.se ? T(x.se) : ''].filter(Boolean).join(', ') : ''; };
    extend('date', old => ({
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}${chk('wday', f, '📆 Dire le jour de la semaine (lundi, mardi… ; calendrier julien avant 1582)')}${chk('season', f, '🌾 Dire la saison et les travaux des champs du mois')}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); return f.wday || f.season ? h.replace(/<\/label>\s*$/, `<output class="h-fx-out" data-fxe-dayout></output></label>`) : h; },
        live: (box, f, data) => { const o = box.querySelector('[data-fxe-dayout]'); if (o) o.innerHTML = dayHtml(f, data[f.key]); },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx); return h && (f.wday || f.season) ? `${h}${dayHtml(f, v)}` : h; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), d = t && (f.wday || f.season) ? dayText(f, v) : ''; return d ? `${t} (${d})` : t; },
    }));
    F.weekdayOf = s => weekday(parseDate(s)); // pour les essais

    /* ═════════ 🎂 Âge à une date : 43 espérance de vie de l'époque, 59 âge déclaré / âge réel ═════════ */
    const dnum = p => Date.UTC(p.y, (p.m || 1) - 1, p.d || 1) / 86400000;
    /** l'âge réel (en années, avec décimales) entre la naissance de la fiche et la date de l'acte */
    function realAge(birthText, birthYear, atText) {
        const b = parseDate(birthText) || (Number(birthYear) ? {y: Number(birthYear), m: 0, d: 0, approx: true} : null), a = parseDate(atText);
        if (!b?.y || !a?.y) return null;
        return {years: (dnum(a) - dnum(b)) / 365.2425, text: durationText(b, a), birth: b, exact: !!(b.m && b.d && a.m && a.d)};
    }
    function vsRealHtml(o, ctx) {
        const p = detailOf(ctx)?.person; if (!p || !o.at || o.hid || hiddenP(p)) return '';
        const r = realAge(p.birth_date, p.birth_year, o.at); if (!r || r.years < 0) return '';
        const decl = num(o.y) + num(o.m) / 12 + num(o.d) / 365.25, diff = Math.round(decl - r.years);
        const verdict = Math.abs(decl - r.years) < (r.exact ? 0.5 : 1.01) ? T('l’âge déclaré est juste') : diff > 0 ? T('l’acte le vieillit d’environ {n}', {n: F.plural(Math.abs(diff), 'an', 'ans')}) : T('l’acte le rajeunit d’environ {n}', {n: F.plural(Math.abs(diff) || 1, 'an', 'ans')});
        return `<small class="h-fxe-more" data-fxe-real>🧮 ${esc(T('Âge réel d’après sa naissance ({b}) : {a}', {b: dateText(r.birth) || String(p.birth_year || ''), a: r.text || '—'}))} — ${esc(verdict)}</small>`;
    }
    function lifeHtml(o, ctx) {
        const b = o.at && !o.hid ? F.ageBirth?.(o) : null; if (!b?.y) return '';
        const ev = arr(detailOf(ctx)?.events).find(e => e.gedcom_tag === 'BIRT' || e.gedcom_tag === 'CHR');
        const country = String(ev?.country || '').trim() || 'France';
        setTimeout(fillLife, 0);
        return `<small class="h-fxe-more" data-fxe-life="${b.y}" data-c="${esc(country)}" data-age="${esc(num(o.y))}"></small>`;
    }
    async function fillLife() {
        const MC = ext().mondeContexte; if (!MC?.loadStats) return;
        let C = null; try { C = await MC.loadStats(); } catch (_) { return; }
        document.querySelectorAll('[data-fxe-life]:not([data-done])').forEach(el => {
            el.dataset.done = '1';
            try {
                const iso = MC.isoByName?.(C, el.dataset.c) || MC.isoByName?.(C, 'France'); const s = iso ? MC.statAt?.(C, iso, 'le', Number(el.dataset.fxeLife)) : null;
                if (!s) { el.textContent = `📊 ${T('L’espérance de vie de cette époque n’est pas dans les chiffres livrés avec l’app.')}`; return; }
                const age = Number(el.dataset.age), cmp = Number(s.v) > 0 ? (age > Number(s.v) ? T('il ou elle a déjà dépassé l’espérance de vie à la naissance de son époque') : T('en dessous de l’espérance de vie à la naissance de son époque')) : '';
                el.innerHTML = `📊 ${esc(T('Né vers {y} en {c} : {t}', {y: String(s.y), c: el.dataset.c, t: MC.statText(s.key || 'le', s.v)}))}${cmp ? ` — ${esc(cmp)}` : ''}. <span class="muted">${esc(T('(une moyenne tirée vers le bas par la mortalité des enfants)'))} ${esc(T('Source : Clio-Infra (chiffres des pays livrés avec l’app).'))}</span> <a href="https://clio-infra.eu/" target="_blank" rel="noopener noreferrer">↗</a>`;
            } catch (_) { el.textContent = ''; }
        });
    }
    extend('ageat', old => ({
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}${chk('vsreal', f, '🧮 Comparer à l’âge réel (d’après la naissance de la fiche)')}${chk('lifeexp', f, '📊 Comparer à l’espérance de vie de son époque')}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); return f.vsreal ? h.replace(/<\/div>\s*$/, '<output class="h-fx-out" data-fxe-realout></output></div>') : h; },
        live: (box, f, data, fields) => { old.live?.(box, f, data, fields); const o = box.querySelector('[data-fxe-realout]'); if (o) o.innerHTML = vsRealHtml(obj(data[f.key]), null); },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx); if (!h) return h; const o = obj(v); return `${h}${f.vsreal ? vsRealHtml(o, ctx) : ''}${f.lifeexp ? lifeHtml(o, ctx) : ''}`; },
    }));
    F.realAge = realAge;

    /* ═════════ 🔢 Nombre : 47 unité, 48 « sur 20 » ═════════ */
    const outOf = f => (Number(f.outOf) > 0 ? Number(f.outOf) : 0);
    const numSuffix = f => (outOf(f) ? `/ ${nf(outOf(f), 2)}` : String(f.unit || '').trim());
    extend('number', old => ({
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}<label>${esc(T('Unité (facultatif)'))}<input data-be="unit" value="${esc(f.unit || '')}" maxlength="20" placeholder="${esc(T('kg, ha, francs, enfants…'))}"></label>
            <label>${esc(T('Une note sur… (facultatif)'))}<input type="number" min="1" data-be="outOf" value="${esc(f.outOf || '')}" placeholder="20"></label>`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c), s = numSuffix(f); if (!s) return h;
            return h.replace(/(<input[^>]*name="f_[a-z0-9_]+"[^>]*>)/, `<span class="h-fxe-unit">$1<span>${esc(s)}</span></span>`); },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx), s = numSuffix(f); return h && s ? `${h} ${esc(s)}` : h; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), s = numSuffix(f); return t && s ? `${t} ${s}` : t; },
    }));

    /* ═════════ 🎯 Degré de certitude : 50 l'échelle de vraisemblance expliquée ═════════ */
    const CERT_EX = [['sure', '🟢', 'Certain', 'un acte original le dit clairement, rien ne le contredit'], ['probable', '🟡', 'Probable', 'plusieurs indices concordent, sans preuve directe'],
        ['possible', '🟠', 'Possible', 'un indice va dans ce sens, d’autres explications restent ouvertes'], ['doubt', '🔴', 'Douteux', 'des indices le contredisent, ou la seule source est peu fiable']];
    const certKey = v => { const s = String(v || '').toLowerCase(); return (CERT_EX.find(c => c[0] === s || c[2].toLowerCase() === s || T(c[2]).toLowerCase() === s) || [])[0] || ''; };
    const certEx = v => { const c = CERT_EX.find(x => x[0] === certKey(v)); return c ? T(c[3]) : ''; };
    const scaleHtml = () => `<details class="h-fxa-more"><summary>${esc(T('L’échelle expliquée'))}</summary><ul class="h-fxe-scale">${CERT_EX.map(([, ic, l, ex]) => `<li>${ic} <strong>${esc(T(l))}</strong> : ${esc(T(ex))}</li>`).join('')}</ul></details>`;
    extend('certainty', old => ({
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}${chk('explain', f, '💬 Expliquer chaque degré (échelle de vraisemblance)')}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); return f.explain ? `<div class="h-fxe-col">${h}<output class="h-fx-out" data-fxe-certout>${esc(certEx(v))}</output>${scaleHtml()}</div>` : h; },
        live: (box, f, data) => { old.live?.(box, f, data); const o = box.querySelector('[data-fxe-certout]'); if (o) o.textContent = certEx(data[f.key]); },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx); return h && f.explain && certEx(v) ? `${h}<small class="h-fxe-more">${esc(certEx(v))}</small>` : h; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx); return t && f.explain && certEx(v) ? `${t} (${certEx(v)})` : t; },
    }));

    /* ═════════ 📋 Liste de choix : 54 choix en cascade, 140 priorité ═════════ */
    const SEP = ' > ';
    /** les lignes « A > B > C » → un arbre {nom: {…}} */
    const tree = opts => { const t = {}; arr(opts).forEach(l => { let n = t; String(l).split('>').map(x => x.trim()).filter(Boolean).forEach(x => { n = n[x] ||= {}; }); }); return t; };
    const levelSel = (name, i, node, cur) => `<select data-fxe-lv="${i}" aria-label="${esc(T('Niveau {n}', {n: i + 1}))}"><option value="">—</option>${Object.keys(node).map(k => `<option ${k === cur ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>`;
    function cascadeHtml(f, path) {
        let node = tree(f.options), html = '';
        for (let i = 0; i < 6 && node && Object.keys(node).length; i++) { html += levelSel('', i, node, path[i] || ''); node = path[i] ? node[path[i]] : null; }
        return html;
    }
    const prioBadge = (f, v) => { const o = arr(f.options), i = o.indexOf(String(v)); if (i < 0 || !v) return ''; const n = o.length, ic = i === 0 ? '🔴' : i === n - 1 ? '🟢' : '🟠'; return `${ic}`; };
    extend('select', old => ({
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}${chk('cascade', f, '🪜 Choix en cascade : une ligne = un chemin « Région > Département > Commune »')}${chk('prio', f, '⚡ Priorité : écris les réponses de la plus urgente à la moins urgente (haute, moyenne, basse)')}`,
        valueEditorHtml: (f, v, c) => {
            if (!f.cascade) return old.valueEditorHtml(f, v, c);
            const path = String(v || '').split('>').map(x => x.trim()).filter(Boolean);
            return `<div class="h-fxe-col"><span class="pk-lab">${esc(f.label)}</span>${f.help ? `<small class="muted">${esc(f.help)}</small>` : ''}<input type="hidden" name="${esc(c.name)}" value="${esc(path.join(SEP))}"><span class="h-fxe-col" data-fxe-casc>${cascadeHtml(f, path)}</span></div>`;
        },
        bind: (box, f, c) => { old.bind?.(box, f, c); if (!f.cascade) return; const host = box.querySelector('[data-fxe-casc]'), inp = val(box, c.name); if (!host || !inp) return;
            host.addEventListener('change', e => { const s = e.target.closest('[data-fxe-lv]'); if (!s) return; const lv = Number(s.dataset.fxeLv);
                const path = [...host.querySelectorAll('[data-fxe-lv]')].slice(0, lv + 1).map(x => x.value); while (path.length && !path[path.length - 1]) path.pop();
                host.innerHTML = cascadeHtml(f, path); inp.value = path.join(SEP); fire(inp); host.querySelector(`[data-fxe-lv="${Math.min(lv + 1, path.length)}"]`)?.focus(); }); },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx); if (!h) return h; if (f.cascade) return esc(String(v).split('>').map(x => x.trim()).join(' › ')); return f.prio && prioBadge(f, v) ? `<span class="h-fxe-prio">${prioBadge(f, v)} ${h}</span>` : h; },
    }));

    /* ═════════ 📍 Lieu : 125 code Insee, 65 altitude, 66 distance au lieu de naissance, 64 carte ancienne ═════════ */
    const OLDMAPS = [['', 'non'], ['cassini', 'Carte de Cassini (XVIIIe siècle)'], ['etatmajor', 'Carte d’état-major (1820-1866)'], ['ign_scan50_1950', 'Carte IGN des années 1950'], ['ign_ortho_1950', 'Photos aériennes des années 1950']];
    const okPt = (lat, lon) => lat !== null && lat !== undefined && lat !== '' && lon !== null && lon !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lon));
    const placeQ = new Map();
    function placeInfo(q) { const k = JSON.stringify(q); if (!placeQ.has(k)) placeQ.set(k, (A().api ? A().api('champs_e_place', q) : Promise.reject(new Error('api'))).catch(() => null)); return placeQ.get(k); }
    async function fillPlaces() {
        for (const el of document.querySelectorAll('[data-fxe-pl]:not([data-done])')) {
            el.dataset.done = '1';
            let q = {}; try { q = JSON.parse(el.dataset.fxePl); } catch (_) { continue; }
            const r = await placeInfo(q); if (!r || !el.isConnected) continue;
            const parts = [];
            if (q.insee && r.insee) parts.push(`🏛 ${esc(T('code Insee {c}', {c: r.insee}))}`);
            if (q.alt && r.alt !== null && r.alt !== undefined) parts.push(`⛰ ${esc(T('altitude ≈ {n} m', {n: nf(r.alt, 0)}))} <small class="muted">(${esc(T('grille du relief Copernicus DEM'))})</small>`);
            if (q.bdist && r.birth) parts.push(`👶 ${r.birth.km !== null && r.birth.km !== undefined ? esc(T('à {km} km de son lieu de naissance ({p})', {km: nf(r.birth.km, r.birth.km < 10 ? 1 : 0), p: r.birth.text})) : esc(T('lieu de naissance : {p} (pas placé sur la carte)', {p: r.birth.text}))}`);
            el.innerHTML = parts.join(' · ');
        }
    }
    extend('place', old => ({
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}${chk('insee', f, '🏛 Montrer le code Insee de la commune')}${chk('alt', f, '⛰ Montrer l’altitude (si la carte du relief est installée)')}${chk('bdist', f, '👶 Montrer la distance au lieu de naissance de la personne')}
            <label>${esc(T('Le montrer sur une carte ancienne'))}<select data-be="oldmap">${OLDMAPS.map(([k, l]) => `<option value="${k}" ${(f.oldmap || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`,
        renderHtml: (f, v, ctx) => {
            const h = old.renderHtml(f, v, ctx), o = obj(v); if (!h) return h;
            const q = {text: o.text || '', lat: okPt(o.lat, o.lon) ? Number(o.lat) : '', lon: okPt(o.lat, o.lon) ? Number(o.lon) : '', insee: f.insee ? 1 : 0, alt: f.alt ? 1 : 0, bdist: f.bdist ? 1 : 0, pid: Number(detailOf(ctx)?.person?.id) || 0};
            let more = '';
            if (f.insee || f.alt || f.bdist) { more += `<small class="h-fxe-more" data-fxe-pl="${esc(JSON.stringify(q))}"></small>`; setTimeout(fillPlaces, 0); }
            if (f.oldmap && okPt(o.lat, o.lon) && ext().miniMap) more += `<div class="h-fxe-map">${ext().miniMap([{lat: Number(o.lat), lon: Number(o.lon), label: o.text || ''}], [], {height: 300, view: {lat: Number(o.lat), lon: Number(o.lon), zoom: 13}, bg: f.oldmap})}<small class="muted">🗺 ${esc(T((OLDMAPS.find(x => x[0] === f.oldmap) || OLDMAPS[1])[1]))}</small></div>`;
            return more ? `${h}${more}` : h;
        },
    }));

    /* ═════════ 🏠 Adresse : 68 l'ancien nom de la rue ═════════ */
    async function fillStreets() {
        for (const el of document.querySelectorAll('[data-fxe-rue]:not([data-done])')) {
            el.dataset.done = '1';
            const B = ext().boussoleRues; if (!B?.ruesHtml) continue;
            let h = ''; try { h = await B.ruesHtml([{address: el.dataset.a, place: el.dataset.p, year: Number(el.dataset.y) || 0, type: el.dataset.t}]); } catch (_) { h = ''; }
            if (el.isConnected) el.innerHTML = h || (el.dataset.live ? `<small class="muted">${esc(T('Pas d’ancien nom connu pour cette rue (l’app connaît les rues de Paris).'))}</small>` : '');
        }
    }
    const rueHost = (f, o, live) => (o.street ? `<div class="h-fxe-more" data-fxe-rue data-a="${esc(`${o.street}, ${o.place || ''}`)}" data-p="${esc(o.place || '')}" data-y="${esc(o.year || '')}" data-t="${esc(f.label || '')}"${live ? ' data-live="1"' : ''}></div>` : '');
    extend('address', old => ({
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}${chk('oldstreet', f, '📜 Retrouver l’ancien nom de la rue (Paris : nomenclature officielle livrée avec l’app)')}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); if (!f.oldstreet) return h; const o = obj(v);
            return `<div class="h-fxe-col">${h}<label class="h-fx-sub">${esc(T('Année de cette adresse'))}<input type="number" inputmode="numeric" name="${esc(c.name)}_year" value="${esc(o.year || '')}" placeholder="1852"></label></div>`; },
        readValue: (box, f, c) => { const v = old.readValue(box, f, c); if (!f.oldstreet || v === undefined) return v; const y = val(box, `${c.name}_year`)?.value; return {...obj(v), year: y ? Math.trunc(Number(y)) || '' : ''}; },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx); if (!h || !f.oldstreet) return h; setTimeout(fillStreets, 0); return `${h}${rueHost(f, obj(v), false)}`; },
    }));

    /* ═════════ 🧭 Trajet : 63 un itinéraire en plusieurs étapes ═════════ */
    const C = () => window.LCNDA_CARTES_OUTILS || null;
    const MODES = {pied: ['🚶', 'à pied'], cheval: ['🐎', 'à cheval'], diligence: ['🐴', 'en diligence'], riviere: ['🛶', 'en bateau sur la rivière'], mer: ['⛵', 'en bateau sur la mer'], train: ['🚂', 'en train']};
    const kmOf = (a, b) => { if (!okPt(a?.lat, a?.lon) || !okPt(b?.lat, b?.lon)) return null; if (C()?.km) return C().km(a, b); const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h))); };
    const hoursText = h => (h < 1 ? T('≈ {n} min', {n: Math.max(5, Math.round(h * 12) * 5)}) : T('≈ {n} h', {n: nf(Math.round(h * 2) / 2, 1)}));
    function legs(f, o) {
        const pts = [obj(o.a), ...arr(o.vias).map(obj), obj(o.b)], y = Number(o.year) || null, m = o.mode || f.mode || '';
        const out = []; let km = 0, hours = 0, days = 0, all = true;
        for (let i = 1; i < pts.length; i++) {
            const d = kmOf(pts[i - 1], pts[i]); let t = null;
            if (d === null) all = false; else { km += d; try { t = C() ? (m ? C().travel(d, y, m) : C().best(d, y)) : null; } catch (_) { t = null; } if (t) { hours += Number(t.hours) || 0; days += Number(t.days) || 0; } }
            out.push({a: pts[i - 1].text || '?', b: pts[i].text || '?', km: d, t});
        }
        return {pts, out, km, hours, days, all};
    }
    const legLine = l => `${l.a} → ${l.b}${l.km !== null ? ` : ${nf(l.km, l.km < 10 ? 1 : 0)} km` : ''}${l.t ? ` (${MODES[l.t.mode] ? `${MODES[l.t.mode][0]} ${T(MODES[l.t.mode][1])} ` : ''}${l.t.days >= 0.8 ? T('≈ {n} jours', {n: nf(Math.max(1, Math.round(l.t.days * 2) / 2), 1)}) : hoursText(l.t.hours)})` : ''}`;
    const totalLine = L => (L.all && L.out.length ? `${T('En tout : {km} à vol d’oiseau', {km: `${nf(L.km, L.km < 10 ? 1 : 0)} km`})}${L.hours ? ` · ${L.days >= 0.8 ? T('≈ {n} jours', {n: nf(Math.max(1, Math.round(L.days * 2) / 2), 1)}) : hoursText(L.hours)}` : ''}` : '');
    const VIA_MAX = 10;
    const viaRow = (c, i, p, hidden) => `<span class="h-fxe-via" data-fxe-via="${i}"${hidden ? ' hidden' : ''}><span class="pk-lab h-fx-sublab">${esc(T('Étape {n}', {n: i + 1}))}</span>${ext().placeField ? ext().placeField(`${c.name}_v${i}`, p.text || '', okPt(p.lat, p.lon) ? p.lat : '', okPt(p.lat, p.lon) ? p.lon : '', T('Ville, village, paroisse…')) : `<input name="${esc(c.name)}_v${i}" value="${esc(p.text || '')}"><input type="hidden" name="${esc(c.name)}_v${i}_lat"><input type="hidden" name="${esc(c.name)}_v${i}_lon">`}</span>`;
    extend('trip', old => ({
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}${chk('multi', f, '🪜 Plusieurs étapes entre le départ et l’arrivée (temps de chaque étape)')}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); if (!f.multi) return h; const vias = arr(obj(v).vias).map(obj);
            const rows = Array.from({length: VIA_MAX}, (_, i) => viaRow(c, i, vias[i] || {}, i >= Math.max(vias.length, 0)));
            return `<div class="h-fxe-col">${h}<div class="h-fxe-vias" data-fxe-vias>${rows.join('')}</div><p class="h-fxa-btnrow"><button type="button" class="button small secondary" data-fxe-viaadd>＋ ${esc(T('Ajouter une étape'))}</button></p><output class="h-fx-out" data-fxe-legs></output></div>`; },
        bind: (box, f, c) => { old.bind?.(box, f, c); box.querySelector('[data-fxe-viaadd]')?.addEventListener('click', () => { const next = box.querySelector('[data-fxe-via][hidden]'); if (!next) return; next.hidden = false; next.querySelector('input:not([type=hidden]), button')?.focus(); }); },
        readValue: (box, f, c) => { const v = old.readValue(box, f, c); if (!f.multi || v === undefined) return v;
            const vias = [...box.querySelectorAll('[data-fxe-via]')].map(r => { const i = r.dataset.fxeVia, t = val(box, `${c.name}_v${i}`); const lat = val(box, `${c.name}_v${i}_lat`)?.value, lon = val(box, `${c.name}_v${i}_lon`)?.value; return {text: String(t?.value || '').trim().slice(0, 200), lat: okPt(lat, lon) ? Number(lat) : null, lon: okPt(lat, lon) ? Number(lon) : null}; }).filter(x => x.text);
            return {...v, vias}; },
        live: (box, f, data, fields) => { old.live?.(box, f, data, fields); const o = box.querySelector('[data-fxe-legs]'); if (!o) return; const v = obj(data[f.key]); if (!arr(v.vias).length) { o.textContent = ''; return; }
            const L = legs(f, v); o.innerHTML = `<ol class="h-fxe-legs">${L.out.map(l => `<li>${esc(legLine(l))}</li>`).join('')}</ol>${totalLine(L) ? `<strong>${esc(totalLine(L))}</strong>` : ''}`; },
        renderHtml: (f, v, ctx) => { const o = obj(v); if (!f.multi || !arr(o.vias).length) return old.renderHtml(f, v, ctx); const L = legs(f, o);
            const pts = L.pts.filter(p => okPt(p.lat, p.lon)).map((p, i, all) => ({lat: Number(p.lat), lon: Number(p.lon), label: p.text, color: i === 0 ? '#0066cc' : i === all.length - 1 ? '#cc0014' : '#555'}));
            return `<div class="h-fx-tripv">🧭 <strong>${esc(L.pts.map(p => p.text || '?').join(' → '))}</strong><ol class="h-fxe-legs">${L.out.map(l => `<li>${esc(legLine(l))}</li>`).join('')}</ol>${totalLine(L) ? `<strong>${esc(totalLine(L))}</strong>` : ''}
                ${pts.length && ext().miniMap ? `<div class="h-fxe-map">${ext().miniMap(pts, pts.length > 1 ? [{coords: pts.map(p => [p.lat, p.lon]), color: '#555', dashed: true}] : [], {height: 360})}</div>` : ''}</div>`; },
        toText: (f, v, ctx) => { const o = obj(v); if (!f.multi || !arr(o.vias).length) return old.toText(f, v, ctx); const L = legs(f, o); return `${L.out.map(legLine).join(' ; ')}${totalLine(L) ? ` — ${totalLine(L)}` : ''}`; },
    }));

    /* ═════════ 🧭 Lien vers un élément de l'app : 4 sortes en plus, « à jour » ═════════ */
    const OLD_KINDS = ['investigation', 'sheet', 'tresor', 'basket', 'custommap', 'oldmap', 'photomap'];
    const NEW_KINDS = [['place', '📍', 'Fiche d’un lieu'], ['label', '🏷', 'Étiquette'], ['mylist', '📋', 'Ma liste'], ['search', '🔎', 'Recherche enregistrée']];
    const newKind = k => NEW_KINDS.find(x => x[0] === k) || null;
    const kindsOf = f => (f.kinds && f.kinds !== 'all' ? [f.kinds] : [...OLD_KINDS, ...NEW_KINDS.map(x => x[0])]);
    let searches = null;
    const loadSearches = () => (searches ||= (A().api ? A().api('saved_searches').then(d => arr(d?.searches)).catch(() => []) : Promise.resolve([])));
    function liveHtml(o) {
        const bits = [];
        if (o.st) bits.push(`<span class="h-fxa-pill">${esc(T(o.st))}</span>`);
        if (o.leads !== undefined) bits.push(esc(T('{n} pistes, {t} à faire', {n: num(o.leads), t: num(o.todo)})));
        if (o.cnt !== undefined) bits.push(esc(o.cnt > 1 ? T('{n} personnes', {n: o.cnt}) : T('{n} personne', {n: o.cnt})));
        const who = arr(o.who).map(p => (num(p.id) > 0 && !p.hid ? `<button type="button" class="table-link" data-bpp-person="${num(p.id)}">${esc(p.n)}${p.y ? ` <small>${esc(p.y)}</small>` : ''}</button>` : `<span class="muted">${esc(T(p.n || 'Personne vivante'))}</span>`));
        if (!bits.length && !who.length) return '';
        return `<small class="h-fxe-more" data-fxe-live>🔄 ${bits.join(' · ')}${who.length ? `<span class="h-fxe-who">${who.join('')}${num(o.cnt) > who.length ? `<span class="muted">${esc(T('et {n} de plus', {n: num(o.cnt) - who.length}))}</span>` : ''}</span>` : ''}</small>`;
    }
    extend('applink', old => ({
        editorHtml: f => `<label>${esc(T('Sortes proposées'))}<select data-be="kinds"><option value="all">${esc(T('Toutes'))}</option>${[['investigation', '🔍', 'Enquête'], ['sheet', '📒', 'Fiche'], ['tresor', '✨', 'Trésor'], ['basket', '🧺', 'Panier'], ['custommap', '🗺', 'Carte (Mes cartes)'], ['oldmap', '🗺️', 'Carte ancienne'], ['photomap', '📸', 'Carte de photos'], ...NEW_KINDS].map(([k, ic, l]) => `<option value="${k}" ${f.kinds === k ? 'selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select></label>
            ${chk('live', f, '🔄 À jour à chaque affichage : nombre de personnes, premiers noms, état de l’enquête')}`,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), ks = kindsOf(f), pk = ks.filter(k => k !== 'search'), ok = ks.includes(o.k) && num(o.id) > 0 && o.k !== 'search';
            const cur = ok ? (o.t ? {id: num(o.id), title: o.t, kind: o.k, tkind: o.tk || ''} : {id: num(o.id), kind: o.k, title: ''}) : null;
            const P = window.LCNDA_PICKER;
            const picker = pk.length && P?.pickerField ? P.pickerField({name: c.name, kind: pk.join(','), value: cur, placeholder: T('Chercher une enquête, une fiche, un lieu, une étiquette, une liste, un panier…')}) : `<input type="hidden" name="${esc(c.name)}" value="">`;
            const srch = ks.includes('search') ? `<label class="h-fx-sub">🔎 ${esc(T(pk.length ? 'ou une recherche enregistrée' : 'Une recherche enregistrée'))}<select name="${esc(c.name)}_srch" data-cur="${o.k === 'search' ? num(o.id) : ''}"><option value="">—</option>${o.k === 'search' && num(o.id) ? `<option value="${num(o.id)}" selected>${esc(o.t || T('Recherche enregistrée'))}</option>` : ''}</select></label>` : '';
            return `<div class="h-fx-app h-fxe-col"><input type="hidden" name="${esc(c.name)}_k" value="${esc(ok ? o.k : pk.length === 1 ? pk[0] : '')}">${pk.length ? picker : `<input type="hidden" name="${esc(c.name)}" value="">`}${srch}</div>`;
        },
        bind: (box, f, c) => {
            box.addEventListener('picker-change', e => { const k = val(box, `${c.name}_k`), it = e.detail?.item; const pk = kindsOf(f).filter(x => x !== 'search'); if (k) k.value = it?.kind || (pk.length === 1 ? pk[0] : ''); const s = val(box, `${c.name}_srch`); if (s && it) s.value = ''; });
            const s = val(box, `${c.name}_srch`); if (!s) return;
            loadSearches().then(list => { const cur = s.dataset.cur; s.innerHTML = `<option value="">—</option>${list.map(x => `<option value="${num(x.id)}" ${String(num(x.id)) === cur ? 'selected' : ''}>${esc(x.name || T('Recherche sans nom'))}${x.count !== undefined ? ` (${num(x.count)})` : ''}</option>`).join('')}`; });
        },
        readValue: (box, f, c) => {
            const s = val(box, `${c.name}_srch`); if (s && num(s.value) > 0) return {k: 'search', id: num(s.value)};
            const el = val(box, c.name); if (!el) return undefined; const id = num(el.value), k = val(box, `${c.name}_k`)?.value || '';
            return id > 0 && kindsOf(f).includes(k) ? {k, id} : {k: '', id: ''};
        },
        renderHtml: (f, v, ctx) => {
            const o = obj(v), nk = newKind(o.k);
            const head = nk && !o.hid && !o.gone && num(o.id) > 0 ? `<button type="button" class="table-link" data-fxe-app="${esc(o.k)}:${num(o.id)}">${esc(o.ic || nk[1])} ${esc(o.t || T(nk[2]))}</button> <small class="muted">${esc(T(nk[2]))} ↗</small>`
                : nk ? (o.n ? `<span class="muted">${esc(T(o.n))}</span>` : '') : old.renderHtml(f, v, ctx);
            return head && f.live ? `${head}${liveHtml(o)}` : head;
        },
        toText: (f, v, ctx) => {
            const o = obj(v), nk = newKind(o.k);
            const t = nk ? (o.hid || o.gone ? T(o.n || '') : num(o.id) > 0 ? `${o.t || T(nk[2])} (${T(nk[2]).toLowerCase()})` : '') : old.toText(f, v, ctx);
            if (!t || !f.live) return t;
            const more = [o.st ? T(o.st) : '', o.cnt !== undefined ? (o.cnt > 1 ? T('{n} personnes', {n: o.cnt}) : T('{n} personne', {n: o.cnt})) : ''].filter(Boolean);
            return more.length ? `${t} — ${more.join(', ')}` : t;
        },
    }));
    function openNew(k, id) {
        document.querySelectorAll('dialog[open]').forEach(d => { if (d.querySelector('[data-fxe-app]')) d.close(); });
        const app = A();
        if (k === 'search') { app.api?.('saved_searches').then(d => { const s = arr(d?.searches).find(x => num(x.id) === id); if (s && app.state) { app.state.hSearch = {criteria: s.criteria, id: s.id, name: s.name}; app.setModule?.('recherche'); } }).catch(() => {}); return; }
        const sc = ext().shortcuts; if (sc?.openTarget) { sc.openTarget(`${k}:${id}`, {}); return; }
        app.toast?.(T('Ouvre-le depuis son onglet.'));
    }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fxe-app]'); if (!b) return; e.preventDefault(); const [k, id] = b.dataset.fxeApp.split(':'); if (num(id) > 0) openNew(k, num(id)); });

    /* ═════════ 🕓 Dates de saisie : 37 + 129 « saisi par », 38 + 130 « relu par » ═════════ */
    /** le dernier « saisi par » écrit dans ce bloc (pour ne pas le retaper) */
    const lastBy = f => { let by = ''; arr(A().state?.currentPerson?.heritage?.custom_blocks).forEach(b => { if (arr(b.fields).some(x => x.key === f.key && x.type === 'stamps')) arr(b.entries).forEach(e => { const w = obj(obj(e.data)[f.key]).by; if (w) by = w; }); }); return by; };
    const whoText = (f, v) => { const o = obj(v); return [f.by && o.by ? T('saisi par {n}', {n: o.by}) : '', f.rev && o.rev ? (o.revAt ? T('relu par {n} le {d}', {n: o.rev, d: dateText(parseDate(o.revAt) || {}) || o.revAt}) : T('relu par {n}', {n: o.rev})) : ''].filter(Boolean).join(' · '); };
    extend('stamps', old => ({
        fillable: true, requirable: false, defaultable: false, noGroup: true,
        editorHtml: (f, c) => `${old.editorHtml(f, c) || ''}${chk('by', f, '✍ Avec « saisi par » (auteur, contributeur)')}${chk('rev', f, '👁 Avec « relu par » et la date de relecture')}`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); if (!f.by && !f.rev) return h; const o = obj(v), by = o.by || (Number(c.entry?.id) ? '' : lastBy(f));
            return `<div class="h-fxe-col">${h}${f.by ? `<label class="h-fx-sub">✍ ${esc(T('Saisi par'))}<input name="${esc(c.name)}_by" value="${esc(by)}" maxlength="80" placeholder="${esc(T('ton prénom et ton nom'))}"></label>` : ''}
                ${f.rev ? `<span class="h-fx-pair"><label class="h-fx-sub">👁 ${esc(T('Relu par'))}<input name="${esc(c.name)}_rev" value="${esc(o.rev || '')}" maxlength="80"></label><label class="h-fx-sub">${esc(T('le'))}<input type="date" name="${esc(c.name)}_revat" value="${esc(o.revAt || '')}"></label></span>` : ''}</div>`; },
        readValue: (box, f, c) => { if (!f.by && !f.rev) return undefined; const g = k => String(val(box, `${c.name}_${k}`)?.value || '').trim(); return {by: f.by ? g('by').slice(0, 80) : '', rev: f.rev ? g('rev').slice(0, 80) : '', revAt: f.rev && /^\d{4}-\d{2}-\d{2}$/.test(g('revat')) ? g('revat') : ''}; },
        isEmpty: (f, v) => !whoText(f, v),
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx), w = whoText(f, v); return w ? `${h || ''}<small class="h-fxe-more" data-fxe-who>${esc(w)}</small>` : h; },
        toText: (f, v, ctx) => [old.toText(f, v, ctx), whoText(f, v)].filter(Boolean).join(' · '),
    }));

    /* ═════════ 49 ⇅ Classement par préférence (une sorte neuve) ═════════ */
    const rankRow = (t, i) => `<li data-fxe-r="${esc(t)}"><span class="h-fxe-n">${i + 1}.</span><span class="h-fxe-t">${esc(t)}</span>
        <button type="button" class="button small secondary" data-fxe-up aria-label="${esc(T('Monter « {x} »', {x: t}))}">↑</button><button type="button" class="button small secondary" data-fxe-down aria-label="${esc(T('Descendre « {x} »', {x: t}))}">↓</button></li>`;
    const rankItems = (f, v) => { const opts = arr(f.options).map(String), cur = arr(v).map(String).filter(x => opts.includes(x)); return [...cur, ...opts.filter(x => !cur.includes(x))]; };
    F.register({type: 'ranking', icon: '⇅', label: 'Classement par préférence', help: 'Ranger des réponses de la préférée à la moins aimée (glisser, ou ↑ ↓)', cat: 'choix', full: true,
        defaults: () => ({options: ['Choix 1', 'Choix 2', 'Choix 3']}),
        editorHtml: f => `<label class="span-2">${esc(T('Les réponses à classer (une par ligne)'))}<textarea rows="4" data-be="options">${esc(arr(f.options).join('\n'))}</textarea></label>`,
        valueEditorHtml: (f, v, c) => `<div class="h-fxe-col" data-fxe-rank${arr(v).length ? ' data-touched="1"' : ''}><input type="hidden" name="${esc(c.name)}" value="${esc(JSON.stringify(arr(v).length ? rankItems(f, v) : []))}"><ol class="h-fxe-rank" data-fxe-list>${rankItems(f, v).map(rankRow).join('')}</ol>
            <small class="muted">${esc(T('Glisse la poignée ⠿, ou utilise ↑ ↓ (au clavier : Alt + ↑ / ↓ sur la poignée).'))}</small></div>`,
        bind: (box, f, c) => {
            const host = box.querySelector('[data-fxe-rank]'), list = box.querySelector('[data-fxe-list]'), inp = val(box, c.name); if (!host || !list || !inp) return;
            // ⠿ la poignée et Alt + ↑ / ↓ viennent de heritage-dnd.js (comme partout dans l'app) : elle presse ces mêmes ↑ ↓ ; les lignes sont déplacées, pas redessinées
            const save = focus => { const items = [...list.children].map((li, i) => { const n = li.querySelector('.h-fxe-n'); if (n) n.textContent = `${i + 1}.`; return li.dataset.fxeR; }); host.dataset.touched = '1'; inp.value = JSON.stringify(items); fire(inp); focus?.focus(); };
            list.addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return;
                if (e.target.closest('[data-fxe-up]') && li.previousElementSibling) { list.insertBefore(li, li.previousElementSibling); save(document.activeElement === document.body || !document.activeElement ? e.target.closest('button') : null); }
                else if (e.target.closest('[data-fxe-down]') && li.nextElementSibling) { list.insertBefore(li.nextElementSibling, li); save(document.activeElement === document.body || !document.activeElement ? e.target.closest('button') : null); } });
        },
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; if (!box.querySelector('[data-fxe-rank]')?.dataset.touched) return []; try { return arr(JSON.parse(el.value)).map(String).slice(0, 60); } catch (_) { return []; } },
        isEmpty: (f, v) => !arr(v).length,
        renderHtml: (f, v) => (arr(v).length ? `<ol class="h-fxe-rankv">${arr(v).map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''),
        toText: (f, v) => arr(v).map((x, i) => `${i + 1}. ${x}`).join(', ')});

    /* ═════════ 🤖 Calculé par l'app : 56 fratrie et rang, 108 âge des parents, 60 variantes du nom, 58 signatures ═════════ */
    const CALCS_E = [['siblings', '👪 Sa fratrie et son rang (d’après la fiche)'], ['parentsage', '👶 L’âge de ses parents à sa naissance'], ['namevars', '🔤 Les variantes de son nom et leurs sources'], ['signs', '✍️ Ses signatures retrouvées dans ses actes']];
    const none = t => `<p class="bpp-none muted">${esc(T(t))}</p>`;
    const by = p => num(p?.birth_year) || num(parseDate(p?.birth_date)?.y);
    const who = p => (hiddenP(p) ? `<span class="muted">${esc(T(Number(p?.is_private) ? 'Fiche confidentielle' : 'Personne vivante'))}</span>` : `<button type="button" class="table-link" data-bpp-person="${num(p.id)}">${esc(pname(p))}</button>`);
    function siblingsHtml(detail) {
        const me = detail?.person; if (!me) return '';
        const all = [...arr(detail.siblings), me].map(p => ({p, y: by(p), d: parseDate(p.birth_date)})).sort((a, b) => (a.y || 9999) - (b.y || 9999) || (a.d ? dnum(a.d) : 0) - (b.d ? dnum(b.d) : 0) || num(a.p.id) - num(b.p.id));
        if (all.length < 2) return none('Pas de frère ni de sœur dans la base (les enfants des mêmes parents).');
        const i = all.findIndex(x => num(x.p.id) === num(me.id)), dated = all.every(x => x.y);
        const rank = T('{r} enfant sur {n}', {r: i === 0 ? T('1er') : T('{n}e', {n: i + 1}), n: all.length});
        return `<p><strong>${esc(rank)}</strong>${dated ? '' : ` <small class="muted">(${esc(T('rang à vérifier : des naissances sans date'))})</small>`}</p><ol class="h-fxe-sibs">${all.map(x => `<li${num(x.p.id) === num(me.id) ? ' class="is-me"' : ''}>${num(x.p.id) === num(me.id) ? esc(pname(x.p)) : who(x.p)}${x.y && !hiddenP(x.p) ? ` <small>${esc(T('né(e) en {y}', {y: String(x.y)}))}</small>` : ''}</li>`).join('')}</ol>`;
    }
    function parentsAgeHtml(detail) {
        const me = detail?.person; const b = parseDate(me?.birth_date) || (by(me) ? {y: by(me), m: 0, d: 0, approx: true} : null);
        if (!b) return none('Sa naissance n’est pas dans sa fiche : l’âge de ses parents ne se calcule pas.');
        const rows = arr(detail.parents).map(p => { const pb = parseDate(p.birth_date) || (by(p) ? {y: by(p), m: 0, d: 0, approx: true} : null); return {p, t: pb ? durationText(pb, b) : ''}; });
        if (!rows.length) return none('Pas de parents dans la fiche.');
        return `<ul class="h-fxe-sibs">${rows.map(({p, t}) => `<li>${esc(T(p.gender === 'female' ? 'Mère' : p.gender === 'male' ? 'Père' : 'Parent'))} : ${who(p)} — ${t ? `<strong>${esc(t)}</strong>` : `<span class="muted">${esc(T('naissance inconnue'))}</span>`}</li>`).join('')}</ul>`;
    }
    function nameVarsHtml(detail) {
        const me = detail?.person; if (!me) return ''; if (hiddenP(me)) return none('Pas montré en consultation.');
        const srcs = new Map(arr(detail.sources).map(s => [num(s.id || s.source_id), s.title || s.name || '']));
        const rows = arr(detail.variants).filter(v => v.type !== 'misread').map(v => { // 🧾 une mauvaise lecture n'est pas un nom qu'on a porté
            const n = [v.prefix, v.first_name, v.middle_name, v.last_name, v.suffix].filter(Boolean).join(' ').trim(); if (!n) return '';
            const when = v.date_text || [v.from_year, v.to_year].filter(Boolean).join('–'), st = num(v.source_id) ? srcs.get(num(v.source_id)) : '';
            const src = [st ? `📚 ${st}` : num(v.source_id) ? `📚 ${T('une source de la fiche')}` : '', v.source_note || ''].filter(Boolean).join(' — ');
            return `<li><strong>${esc(n)}</strong>${when ? ` <small>(${esc(when)})</small>` : ''}${src ? `<br><small>${esc(src)}</small>` : ` <small class="muted">${esc(T('sans source'))}</small>`}</li>`;
        }).filter(Boolean);
        if (!rows.length) return none('Aucune variante du nom dans la fiche (Identité → « Variantes du nom »).');
        return `<ul class="h-fxe-sibs">${rows.join('')}</ul>`;
    }
    function signsHtml(detail) {
        const me = detail?.person; if (!me) return ''; if (hiddenP(me)) return none('Pas montré en consultation.');
        const list = arr(detail.signatures).filter(s => s.filename);
        if (!list.length) return none('Aucune signature encadrée : ouvre un acte dans la visionneuse, puis « Identifier une signature ».');
        setTimeout(fillSigns, 0);
        return `<div class="h-fxe-sigs">${list.slice(0, 24).map(s => `<figure class="h-fxe-sig"><span data-fxe-sig="${esc(JSON.stringify({f: s.filename, x: s.x, y: s.y, w: s.w, h: s.h}))}" role="img" aria-label="${esc(T('Signature de {n}', {n: pname(me)}))}"></span><figcaption>${esc([s.document_title || s.title || '', s.date_text || ''].filter(Boolean).join(' — ') || T('Acte'))}</figcaption></figure>`).join('')}</div>`;
    }
    async function fillSigns() {
        for (const el of document.querySelectorAll('[data-fxe-sig]:not([data-done])')) {
            el.dataset.done = '1'; let s; try { s = JSON.parse(el.dataset.fxeSig); } catch (_) { continue; }
            const img = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = `media/${encodeURIComponent(s.f)}`; });
            if (!img || !el.isConnected) continue;
            const sx = num(s.x) / 100 * img.naturalWidth, sy = num(s.y) / 100 * img.naturalHeight, sw = Math.max(1, num(s.w) / 100 * img.naturalWidth), sh = Math.max(1, num(s.h) / 100 * img.naturalHeight), cv = document.createElement('canvas');
            cv.height = 60; cv.width = Math.round(Math.min(5, sw / sh) * 60); cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height); el.appendChild(cv);
        }
    }
    const CALC_FN = {siblings: siblingsHtml, parentsage: parentsAgeHtml, namevars: nameVarsHtml, signs: signsHtml};
    function hookBpp() {
        const B = ext().bpp; if (!B || B.cpe) return;
        B.cpe = true;
        CALCS_E.forEach(c => { if (Array.isArray(B.CALCS) && !B.CALCS.some(x => x[0] === c[0])) B.CALCS.push(c); });
        const orig = B.autoHtml;
        B.autoHtml = (f, b, detail) => {
            const fn = CALC_FN[f?.calc]; if (!fn) return orig ? orig(f, b, detail) : '';
            let html = ''; try { html = fn(detail); } catch (e) { console.error(e); html = none('Calcul impossible pour cette fiche.'); }
            return `<div class="bpp-auto" data-bpp-calc="${esc(f.calc)}"><span class="section-label">🤖 ${esc(f.label)}</span>${html}</div>`;
        };
    }
    hookBpp(); document.addEventListener('DOMContentLoaded', hookBpp);
    ext().champsPlusE = {weekday, season, realAge, legs, tree, siblingsHtml, parentsAgeHtml}; // pour les essais
})();
