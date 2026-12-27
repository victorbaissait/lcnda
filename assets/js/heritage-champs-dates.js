/* LCNDA — 🧩 Sortes de champs « 📅 Dates, durées, nombres » (1 à 10) pour les blocs faits soi-même, déclarées dans le registre
 * window.LCNDA_FIELDS (heritage-champs-registre.js ; serveur : lib/champs_plus_dates.php).
 *   1 ⏳ Période du… au… + durée · 2 🕰️ Heure · 3 📆 Années ou siècle · 4 📜 Date d'un autre calendrier (républicain, julien), convertie
 *     par les calculs de l'app (LCNDA_AUTREFOIS.republican, LCNDA_APP.calendarYmdToJdn / jdnToGregorian) · 5 💰 Montant ancien + équivalent
 *   6 📏 Mesure ancienne + équivalent (les deux : « Montants et mesures partout », LCNDA_MONTANTS.explain, sans réseau ; ↗ la source)
 *   7 ⭐ Étoiles 1–5 · 8 🎚️ Curseur / pourcentage · 9 🔢 Compteur +/− · 10 🧮 Formule (somme, écart, âge à une date… à partir des autres
 *     champs du bloc ; lue par un petit analyseur sûr, jamais eval). Essais : tests/test-champs-plus-1.js */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, fold, obj, arr, nf, parseDate, dateText, durationText, plural} = F;
    const A = () => window.LCNDA_APP || {};
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    const toRoman = n => { let s = ''; ROMAN.forEach(([v, r]) => { while (n >= v) { s += r; n -= v; } }); return s; };
    const fromRoman = s => { const m = {I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000}; let t = 0, p = 0; for (const c of String(s).toUpperCase().split('').reverse()) { const n = m[c] || 0; t += n < p ? -n : n; p = Math.max(p, n); } return t; };
    const linkOut = (url, title) => (url && /^https:\/\//.test(url) ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(title || '')}">↗</a>` : '');

    /* 1 ⏳ Période du… au… + durée ; réglage « Durée seule (sans dates) » : ans, mois, semaines, jours (lot A, champs-plus-a) */
    const dnum = v => { const s = String(v ?? '').trim(); const n = Math.trunc(Number(s.replace(',', '.'))); return s !== '' && Number.isFinite(n) && n >= 0 ? n : ''; };
    const durOnlyText = v => { const o = obj(v); const parts = [['y', 'an', 'ans'], ['m', 'mois', 'mois'], ['w', 'semaine', 'semaines'], ['d', 'jour', 'jours']].filter(([k]) => Number(o[k]) > 0).map(([k, a, b]) => plural(Number(o[k]), a, b));
        const s = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${T('et')} ${parts[parts.length - 1]}` : parts[0] || ''; return s && o.approx ? `${T('environ')} ${s}` : s; };
    const durNum = (name, v, lab, req = '') => `<label class="h-fx-sub h-fx-dn">${esc(T(lab))}<input type="number" inputmode="numeric" min="0" name="${name}" value="${esc(v ?? '')}"${req}></label>`;
    const periodText = (f, v) => {
        if (f.durOnly) return durOnlyText(v);
        const o = obj(v), a = String(o.from || '').trim(), b = String(o.to || '').trim(); if (!a && !b) return '';
        const s = a && b ? T('du {a} au {b}', {a, b}) : a ? T('depuis {a}', {a}) : T('jusqu’au {b}', {b});
        const d = f.showDur !== false && a && b ? durationText(parseDate(a), parseDate(b)) : '';
        return d ? `${s} (${d})` : s;
    };
    F.register({type: 'period', icon: '⏳', label: 'Période du… au…', help: 'Du 3 août 1914 au 11 novembre 1918 : la durée se calcule toute seule (ou une durée seule : 7 ans de service)', cat: 'dates',
        defaults: () => ({showDur: true}),
        editorHtml: f => `<label class="checkbox-line"><input type="checkbox" data-be="showDur" ${f.showDur !== false ? 'checked' : ''}> ${esc(T('Montrer la durée'))}</label><label class="checkbox-line"><input type="checkbox" data-be="durOnly" ${f.durOnly ? 'checked' : ''}> ${esc(T('Durée seule (sans dates)'))}</label>`,
        valueEditorHtml: (f, v, c) => { const o = obj(v);
            if (f.durOnly) return `<span class="h-fx-pair h-fx-durin">${durNum(`${c.name}_y`, o.y, 'ans', c.req)}${durNum(`${c.name}_m`, o.m, 'mois')}${durNum(`${c.name}_w`, o.w, 'semaines')}${durNum(`${c.name}_d`, o.d, 'jours')}</span><label class="checkbox-line"><input type="checkbox" name="${c.name}_approx" ${o.approx ? 'checked' : ''}> ${esc(T('environ'))}</label><output class="h-fx-out muted" data-fx-dur></output>`;
            return `<span class="h-fx-pair"><input name="${c.name}_from" value="${esc(o.from || '')}" placeholder="${esc(T('3 août 1914'))}" aria-label="${esc(T('Du'))}"${c.req}><span aria-hidden="true">→</span><input name="${c.name}_to" value="${esc(o.to || '')}" placeholder="${esc(T('11 novembre 1918'))}" aria-label="${esc(T('Au'))}"></span><output class="h-fx-out muted" data-fx-dur></output>`; },
        readValue: (box, f, c) => {
            if (f.durOnly) { const y = val(box, `${c.name}_y`); return y ? {y: dnum(y.value), m: dnum(val(box, `${c.name}_m`).value), w: dnum(val(box, `${c.name}_w`).value), d: dnum(val(box, `${c.name}_d`).value), approx: val(box, `${c.name}_approx`).checked ? 1 : 0} : undefined; }
            const a = val(box, `${c.name}_from`); return a ? {from: a.value.trim(), to: (val(box, `${c.name}_to`)?.value || '').trim()} : undefined; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fx-dur]'); if (out) out.textContent = f.durOnly ? durOnlyText(o) : o.from && o.to ? durationText(parseDate(o.from), parseDate(o.to)) : ''; },
        isEmpty: (f, v) => (f.durOnly ? !durOnlyText(v) : !obj(v).from && !obj(v).to),
        toText: periodText});

    /* 2 🕰️ Heure */
    const timeOk = s => /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(s || ''));
    F.register({type: 'time', icon: '🕰️', label: 'Heure', help: 'Une heure : naissance à 14 h 30, rendez-vous…', cat: 'dates', defaultable: true, dfltHint: '08:00',
        valueEditorHtml: (f, v, c) => `<input data-ui-time name="${c.name}" value="${esc(timeOk(v) ? String(v).padStart(5, '0') : '')}"${c.req}>`,
        fromDefault: (f, s) => (timeOk(s) ? s : ''),
        toText: (f, v) => { if (!timeOk(v)) return ''; const [h, m] = String(v).split(':'); return window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? `${Number(h)}:${m}` : `${Number(h)} h ${m}`; }});

    /* 3 📆 Fourchette d'années ou siècle */
    const centuryOf = s => { const x = fold(s).replace(/\s*(e|eme|er|siecle)\b.*$/, '').replace(/[^0-9ivxlcdm]/g, ''); if (!x) return 0; const n = /^\d+$/.test(x) ? Number(x) : fromRoman(x); return n >= 1 && n <= 21 ? n : 0; };
    const yearsText = (f, v) => {
        const o = obj(v), c = centuryOf(o.cent), a = Number(o.from) || 0, b = Number(o.to) || 0;
        if (c) return T('{c} siècle ({a}–{b})', {c: `${toRoman(c)}${c === 1 ? 'er' : 'e'}`, a: String((c - 1) * 100 + 1), b: String(c * 100)});
        if (a && b) return a === b ? String(a) : `${Math.min(a, b)}–${Math.max(a, b)}`;
        if (a) return T('à partir de {a}', {a: String(a)}); if (b) return T('jusqu’en {b}', {b: String(b)});
        return '';
    };
    F.register({type: 'years', icon: '📆', label: 'Années ou siècle', help: 'Entre 1750 et 1780, ou « XVIIIe siècle »', cat: 'dates',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<span class="h-fx-pair"><input type="number" inputmode="numeric" name="${c.name}_from" value="${esc(o.from ?? '')}" placeholder="1750" aria-label="${esc(T('De l’année'))}"><span aria-hidden="true">–</span><input type="number" inputmode="numeric" name="${c.name}_to" value="${esc(o.to ?? '')}" placeholder="1780" aria-label="${esc(T('À l’année'))}"></span>
            <label class="h-fx-sub">${esc(T('ou un siècle'))}<input name="${c.name}_cent" value="${esc(o.cent || '')}" placeholder="XVIIIe" data-i18n-off size="8"></label><output class="h-fx-out muted" data-fx-years></output>`; },
        readValue: (box, f, c) => { const a = val(box, `${c.name}_from`); if (!a) return undefined; const n = x => (String(x).trim() === '' ? '' : Math.trunc(Number(x)) || ''); return {from: n(a.value), to: n(val(box, `${c.name}_to`).value), cent: val(box, `${c.name}_cent`).value.trim()}; },
        live: (box, f, data) => { const out = box.querySelector('[data-fx-years]'); if (out) out.textContent = obj(data[f.key]).cent ? yearsText(f, data[f.key]) : ''; },
        toText: yearsText});

    /* 4 📜 Date d'un autre calendrier, convertie (les convertisseurs de l'app) */
    const CALS = [['republican', 'Calendrier républicain'], ['julian', 'Calendrier julien']];
    function convert(cal, text) {
        const s = String(text || '').trim(); if (!s) return null;
        if (cal === 'republican') {
            const r = window.LCNDA_AUTREFOIS?.republican?.(s);
            if (!r) return null; if (!r.ok) return {err: r.text};
            if (r.dir !== 'rep2greg') return {err: T('écris une date du calendrier républicain (12 brumaire an III)')};
            return {greg: `${r.greg.y}-${String(r.greg.m).padStart(2, '0')}-${String(r.greg.d).padStart(2, '0')}`};
        }
        const p = parseDate(s), App = A();
        if (!p?.d || !p.m) return {err: T('écris le jour, le mois et l’année (12/03/1582, 12 mars 1582)')};
        const jdn = App.calendarYmdToJdn?.('julian', p.y, p.m, p.d), g = jdn ? App.jdnToGregorian?.(jdn) : null;
        if (!g) return {err: T('le convertisseur de calendriers n’est pas chargé')};
        return {greg: `${g.year}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`};
    }
    const gregText = iso => { const m = String(iso || '').match(/^(\d{1,4})-(\d{2})-(\d{2})$/); return m ? dateText({y: +m[1], m: +m[2], d: +m[3]}) : ''; };
    const calName = c => T((CALS.find(x => x[0] === c) || CALS[0])[1]);
    F.register({type: 'caldate', icon: '📜', label: 'Date d’un autre calendrier', help: 'Républicain (12 brumaire an III) ou julien, convertie toute seule en date d’aujourd’hui', cat: 'dates',
        defaults: () => ({cal: 'republican'}),
        editorHtml: f => `<label>${esc(T('Calendrier proposé'))}<select data-be="cal">${CALS.map(([k, l]) => `<option value="${k}" ${(f.cal || 'republican') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`,
        valueEditorHtml: (f, v, c) => { const o = obj(v), cal = o.cal || f.cal || 'republican'; return `<span class="h-fx-pair"><select name="${c.name}_cal" aria-label="${esc(T('Calendrier'))}">${CALS.map(([k, l]) => `<option value="${k}" ${cal === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select><input name="${c.name}_text" value="${esc(o.text || '')}" placeholder="${esc(T('12 brumaire an III'))}" aria-label="${esc(T('Date'))}"${c.req}></span><output class="h-fx-out" data-fx-conv></output>`; },
        readValue: (box, f, c) => { const t = val(box, `${c.name}_text`); if (!t) return undefined; const cal = val(box, `${c.name}_cal`)?.value || 'republican', r = convert(cal, t.value); return {cal, text: t.value.trim(), greg: r?.greg || ''}; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fx-conv]'); if (!out) return; const r = convert(o.cal, o.text); out.textContent = !r ? '' : r.err ? `⚠️ ${r.err}` : `= ${gregText(r.greg)}`; out.classList.toggle('is-bad', !!r?.err); },
        toText: (f, v) => { const o = obj(v); if (!o.text) return ''; const g = gregText(o.greg); return g ? T('{d} ({cal}) = {g}', {d: o.text, cal: calName(o.cal).toLowerCase(), g}) : `${o.text} (${calName(o.cal).toLowerCase()})`; }});

    /* 5 💰 Montant en monnaie ancienne + équivalent ; 6 📏 Mesure ancienne + équivalent — « Montants et mesures partout » (LCNDA_MONTANTS) */
    const M = () => window.LCNDA_MONTANTS;
    function explain(kind, text, opts) {
        const s = String(text || '').trim(), MM = M(); if (!s || !MM?.explain) return null;
        const hit = arr(MM.scan?.(s)).find(x => x.type === kind) || {type: kind, raw: s, norm: s};
        try { return MM.explain(hit, {...opts, calendarMore: window.LCNDA_EXT?.calendarMore}); } catch (_) { return null; }
    }
    const explainHtml = (x, err) => (x ? `<span class="h-fx-eq">${esc(x.lines[0] || '')}${linkOut(x.url, x.source)}</span>${x.lines.slice(1).length ? `<small class="muted h-fx-eq-more">${esc(x.lines.slice(1).join(' · '))}</small>` : ''}` : err ? `<small class="muted">${esc(err)}</small>` : '');
    F.register({type: 'money', icon: '💰', label: 'Montant ancien', help: '12 livres 10 sous, 300 francs… et ce que ça vaudrait aujourd’hui', cat: 'dates',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<span class="h-fx-pair"><input name="${c.name}_text" value="${esc(o.text || '')}" placeholder="${esc(T('12 livres 10 sous'))}" aria-label="${esc(T('Somme'))}"${c.req}><input type="number" inputmode="numeric" name="${c.name}_year" value="${esc(o.year ?? '')}" placeholder="${esc(T('année'))}" aria-label="${esc(T('Année de la somme'))}" class="h-fx-year"></span><output class="h-fx-out" data-fx-eq></output>`; },
        readValue: (box, f, c) => { const t = val(box, `${c.name}_text`); if (!t) return undefined; const y = val(box, `${c.name}_year`)?.value; return {text: t.value.trim(), year: y ? Math.trunc(Number(y)) || '' : ''}; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fx-eq]'); if (out) out.innerHTML = o.text ? explainHtml(explain('money', o.text, {year: o.year}), T('Je ne reconnais pas cette somme (exemples : 12 livres 10 sous, 300 francs, 3 écus).')) : ''; },
        renderHtml: (f, v) => { const o = obj(v); if (!o.text) return ''; const x = explain('money', o.text, {year: o.year}); return x && o.year ? explainHtml(x) : `${esc(o.text)}${o.year ? ` (${esc(o.year)})` : ''}`; },
        toText: (f, v) => { const o = obj(v); if (!o.text) return ''; const x = o.year ? explain('money', o.text, {year: o.year}) : null; return x ? x.lines[0] : `${o.text}${o.year ? ` (${o.year})` : ''}`; }});

    const regions = () => { try { return arr(window.LCNDA_AUTREFOIS?.regions?.({calendarMore: window.LCNDA_EXT?.calendarMore})); } catch (_) { return []; } };
    const regionSelect = (attrs, cur) => { const rs = regions(); return rs.length ? `<select ${attrs}>${rs.map(r => `<option value="${esc(r.id)}" ${r.id === cur ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}</select>` : `<input ${attrs} value="${esc(cur || 'paris')}">`; };
    F.register({type: 'measure', icon: '📏', label: 'Mesure ancienne', help: '3 arpents, 12 toises, 2 boisseaux… et leur équivalent d’aujourd’hui', cat: 'dates',
        defaults: () => ({region: 'paris'}),
        editorHtml: f => `<label>${esc(T('Région des mesures'))}${regionSelect('data-be="region"', f.region || 'paris')}</label>`,
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<span class="h-fx-pair"><input name="${c.name}_text" value="${esc(o.text || '')}" placeholder="${esc(T('3 arpents'))}" aria-label="${esc(T('Mesure'))}"${c.req}>${regionSelect(`name="${c.name}_region" aria-label="${esc(T('Région'))}"`, o.region || f.region || 'paris')}</span><output class="h-fx-out" data-fx-eq></output>`; },
        readValue: (box, f, c) => { const t = val(box, `${c.name}_text`); if (!t) return undefined; return {text: t.value.trim(), region: val(box, `${c.name}_region`)?.value || f.region || 'paris'}; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fx-eq]'); if (out) out.innerHTML = o.text ? explainHtml(explain('measure', o.text, {region: o.region}), T('Je ne reconnais pas cette mesure (exemples : 3 arpents, 12 toises 3 pieds, 2 boisseaux).')) : ''; },
        renderHtml: (f, v) => { const o = obj(v); if (!o.text) return ''; const x = explain('measure', o.text, {region: o.region}); return x ? explainHtml(x) : esc(o.text); },
        toText: (f, v) => { const o = obj(v); if (!o.text) return ''; const x = explain('measure', o.text, {region: o.region}); return x ? x.lines[0] : o.text; }});

    /* 7 ⭐ Étoiles 1–5 */
    const starN = v => Math.max(0, Math.min(5, Math.round(Number(v) || 0)));
    const starsTxt = n => '★'.repeat(n) + '☆'.repeat(5 - n);
    F.register({type: 'stars', icon: '⭐', label: 'Étoiles (1 à 5)', help: 'Une note : intérêt, lisibilité, importance…', cat: 'dates', defaultable: true, dfltHint: '3',
        valueEditorHtml: (f, v, c) => { const n = starN(v); return `<span class="h-fx-stars" role="group" aria-label="${esc(f.label)}"><input type="hidden" name="${c.name}" value="${n || ''}">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="h-fx-star${i <= n ? ' is-on' : ''}" data-fx-star="${i}" aria-pressed="${i <= n}" aria-label="${esc(plural(i, 'étoile', 'étoiles'))}" title="${esc(plural(i, 'étoile', 'étoiles'))}">${i <= n ? '★' : '☆'}</button>`).join('')}</span>`; },
        bind: (box, f, c) => box.addEventListener('click', e => {
            const b = e.target.closest('[data-fx-star]'); if (!b || b.disabled) return; const inp = val(box, c.name), cur = starN(inp.value), n = Number(b.dataset.fxStar) === cur ? 0 : Number(b.dataset.fxStar);
            inp.value = n || ''; box.querySelectorAll('[data-fx-star]').forEach(x => { const on = Number(x.dataset.fxStar) <= n; x.classList.toggle('is-on', on); x.textContent = on ? '★' : '☆'; x.setAttribute('aria-pressed', String(on)); }); fire(inp);
        }),
        fromDefault: (f, s) => starN(s) || '',
        readValue: (box, f, c) => { const el = val(box, c.name); return el ? (starN(el.value) || '') : undefined; },
        isEmpty: (f, v) => !starN(v),
        renderHtml: (f, v) => { const n = starN(v); return n ? `<span class="h-fx-stars is-ro" role="img" aria-label="${esc(T('{n} sur 5', {n}))}">${starsTxt(n)}</span>` : ''; },
        toText: (f, v) => { const n = starN(v); return n ? `${starsTxt(n)} (${n}/5)` : ''; }});

    /* 8 🎚️ Curseur / pourcentage */
    const rng = f => { const min = Number.isFinite(Number(f.min)) && String(f.min) !== '' ? Number(f.min) : 0, max = Number.isFinite(Number(f.max)) && String(f.max) !== '' && Number(f.max) > min ? Number(f.max) : min + 100, step = Number(f.step) > 0 ? Number(f.step) : 1; return {min, max, step, unit: String(f.unit ?? '%')}; };
    const sliderTxt = (f, v) => { if (v === '' || v === null || v === undefined || !Number.isFinite(Number(v))) return ''; const {unit} = rng(f); return `${nf(Number(v), 2)}${unit ? (unit === '%' ? ' %' : ` ${unit}`) : ''}`; };
    F.register({type: 'slider', icon: '🎚️', label: 'Curseur, pourcentage', help: 'Une valeur entre deux bornes : avancement, certitude en %…', cat: 'dates', defaultable: true, dfltHint: '50',
        defaults: () => ({min: 0, max: 100, step: 1, unit: '%'}),
        editorHtml: f => { const r = rng(f); return `<label>${esc(T('De'))}<input type="number" data-be="min" value="${esc(r.min)}"></label><label>${esc(T('À'))}<input type="number" data-be="max" value="${esc(r.max)}"></label><label>${esc(T('Pas'))}<input type="number" data-be="step" value="${esc(r.step)}" min="0"></label><label>${esc(T('Unité'))}<input data-be="unit" value="${esc(r.unit)}" maxlength="12" placeholder="%"></label>`; },
        valueEditorHtml: (f, v, c) => { const r = rng(f), set = v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)); return `<span class="h-fx-slider"><input type="range" name="${c.name}" min="${r.min}" max="${r.max}" step="${r.step}" value="${esc(set ? v : (r.min + r.max) / 2)}" data-fx-set="${set ? 1 : ''}"><output data-fx-sv>${esc(set ? sliderTxt(f, v) : T('pas encore'))}</output><button type="button" class="icon-button" data-fx-clear title="${esc(T('Effacer'))}" aria-label="${esc(T('Effacer'))}">×</button></span>`; },
        bind: (box, f, c) => { const inp = val(box, c.name), out = box.querySelector('[data-fx-sv]');
            inp?.addEventListener('input', () => { inp.dataset.fxSet = '1'; out.textContent = sliderTxt(f, inp.value); });
            box.querySelector('[data-fx-clear]')?.addEventListener('click', () => { inp.dataset.fxSet = ''; out.textContent = T('pas encore'); box.dispatchEvent(new Event('fx-change', {bubbles: true})); }); },
        fromDefault: (f, s) => (Number.isFinite(Number(s)) && String(s).trim() !== '' ? Number(s) : ''),
        readValue: (box, f, c) => { const el = val(box, c.name); return el ? (el.dataset.fxSet ? Number(el.value) : '') : undefined; },
        isEmpty: (f, v) => v === '' || v === null || v === undefined,
        renderHtml: (f, v) => { const t = sliderTxt(f, v); if (!t) return ''; const r = rng(f), pc = Math.max(0, Math.min(100, (Number(v) - r.min) / (r.max - r.min) * 100)); return `<span class="h-fx-bar" aria-hidden="true"><span style="width:${pc.toFixed(1)}%"></span></span> ${esc(t)}`; },
        toText: sliderTxt});

    /* 9 🔢 Compteur +/− */
    F.register({type: 'counter', icon: '🧮', label: 'Compteur +/−', help: 'Un nombre qu’on augmente d’un clic : enfants, actes trouvés…', cat: 'dates', defaultable: true, dfltHint: '0',
        defaults: () => ({min: 0, step: 1}),
        editorHtml: f => `<label>${esc(T('Au moins'))}<input type="number" data-be="min" value="${esc(f.min ?? 0)}" placeholder="${esc(T('sans limite'))}"></label><label>${esc(T('De combien à chaque clic'))}<input type="number" data-be="step" value="${esc(f.step ?? 1)}" min="1"></label>`,
        valueEditorHtml: (f, v, c) => `<span class="h-fx-counter"><button type="button" class="button small secondary" data-fx-dec aria-label="${esc(T('Moins'))}">−</button><input type="number" inputmode="numeric" name="${c.name}" value="${esc(v ?? '')}"${String(f.min ?? '') !== '' ? ` min="${esc(f.min)}"` : ''}${c.req}><button type="button" class="button small secondary" data-fx-inc aria-label="${esc(T('Plus'))}">＋</button></span>`,
        bind: (box, f, c) => box.addEventListener('click', e => {
            const inc = e.target.closest('[data-fx-inc]'), dec = e.target.closest('[data-fx-dec]'); if (!inc && !dec) return;
            const inp = val(box, c.name), step = Math.max(1, Number(f.step) || 1), min = String(f.min ?? '') === '' ? -Infinity : Number(f.min);
            inp.value = String(Math.max(min, (Number(inp.value) || 0) + (inc ? step : -step))); fire(inp);
        }),
        fromDefault: (f, s) => (Number.isFinite(Number(s)) && String(s).trim() !== '' ? Math.trunc(Number(s)) : ''),
        readValue: (box, f, c) => { const el = val(box, c.name); return el ? (el.value.trim() === '' ? '' : Math.trunc(Number(el.value)) || 0) : undefined; },
        isEmpty: (f, v) => v === '' || v === null || v === undefined,
        toText: (f, v) => (v === '' || v === null || v === undefined ? '' : nf(Number(v), 0))});

    /* 10 🧮 Formule : un petit analyseur sûr (nombres, champs {Nom du champ}, + − × ÷, parenthèses, fonctions connues ; jamais eval) */
    const FUNCS = {
        somme: a => a.reduce((s, x) => s + num(x), 0), moyenne: a => (a.length ? a.reduce((s, x) => s + num(x), 0) / a.length : 0),
        min: a => Math.min(...a.map(num)), max: a => Math.max(...a.map(num)), abs: a => Math.abs(num(a[0])),
        arrondi: a => { const p = 10 ** Math.max(0, Math.min(6, Math.trunc(num(a[1] ?? 0)))); return Math.round(num(a[0]) * p) / p; },
        ecart: a => years(a[0], a[1]), age: a => years(a[0], a[1]), jours: a => Math.round(Math.abs(dayOf(a[1]) - dayOf(a[0]))), annee: a => (isDate(a[0]) ? a[0].y : num(a[0])),
        duree: a => (a[0]?.period ? years(a[0].period[0], a[0].period[1]) : 0), nombre: a => a.length,
    };
    Object.assign(FUNCS, {sum: FUNCS.somme, avg: FUNCS.moyenne, round: FUNCS.arrondi, diff: FUNCS.ecart, days: FUNCS.jours, year: FUNCS.annee, ans: FUNCS.ecart});
    const isDate = x => !!(x && typeof x === 'object' && x.y);
    const dayOf = x => (isDate(x) ? Date.UTC(x.y, (x.m || 1) - 1, x.d || 1) / 86400000 : num(x) * 365.2425);
    function years(a, b) { // années révolues entre deux dates (ou deux années)
        if (!isDate(a) || !isDate(b)) return num(b) - num(a);
        let y = b.y - a.y; if (a.m && b.m && (b.m < a.m || (b.m === a.m && a.d && b.d && b.d < a.d))) y--; return y;
    }
    function num(x) {
        if (typeof x === 'number') return x; if (isDate(x)) return x.y; if (x?.period) return years(x.period[0], x.period[1]);
        throw new Error(T('une valeur n’est pas un nombre'));
    }
    function refValue(src, v, data, fields, depth) {
        const t = src.type;
        if (t === 'formula') return depth > 4 ? 0 : compute(src, data, fields, depth + 1).value;
        if (v === undefined || v === null || v === '') return null;
        if (['number', 'counter', 'slider', 'stars'].includes(t)) return Number(String(v).replace(',', '.')) || 0;
        if (t === 'checkbox') return Number(v) ? 1 : 0;
        if (t === 'yesno') return v === 'oui' ? 1 : 0;
        if (t === 'period') { const o = obj(v); const a = parseDate(o.from), b = parseDate(o.to); return a && b ? {period: [a, b]} : null; }
        if (t === 'years') { const o = obj(v); return Number(o.from) || null; }
        if (t === 'caldate') { const m = String(obj(v).greg || '').match(/^(\d{1,4})-(\d{2})-(\d{2})$/); return m ? {y: +m[1], m: +m[2], d: +m[3]} : null; }
        if (Array.isArray(v)) return v.length;
        if (typeof v === 'object') return null;
        const p = parseDate(v); if (p) return p;
        const n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null;
    }
    function tokens(s) {
        const out = []; let i = 0;
        while (i < s.length) {
            const c = s[i];
            if (/\s/.test(c)) { i++; continue; }
            if (c === '{' || c === '[') { const close = c === '{' ? '}' : ']', j = s.indexOf(close, i + 1); if (j < 0) throw new Error(T('accolade non fermée')); out.push({t: 'ref', v: s.slice(i + 1, j).trim()}); i = j + 1; continue; }
            const m = s.slice(i).match(/^\d+(?:[.,]\d+)?/); if (m) { out.push({t: 'num', v: Number(m[0].replace(',', '.'))}); i += m[0].length; continue; }
            const w = s.slice(i).match(/^[a-zA-Zàâäéèêëîïôöûüç_]+/); if (w) { out.push({t: 'id', v: fold(w[0])}); i += w[0].length; continue; }
            if ('+-*/×÷(),;'.includes(c)) { out.push({t: 'op', v: c === '×' ? '*' : c === '÷' ? '/' : c === ';' ? ',' : c}); i++; continue; }
            throw new Error(T('« {c} » n’est pas compris', {c}));
        }
        if (out.length > 200) throw new Error(T('formule trop longue'));
        return out;
    }
    function compute(f, data, fields, depth = 0) {
        const src = String(f.formula || '').trim(); if (!src) return {value: null};
        try {
            const tk = tokens(src); let p = 0; const used = new Set();
            const peek = () => tk[p], eat = v => { const x = tk[p]; if (!x || x.v !== v) throw new Error(T('« {c} » attendu', {c: v})); p++; return x; };
            const find = name => { const n = fold(name); return arr(fields).find(x => x.key === name) || arr(fields).find(x => fold(x.label) === n); };
            const sub = (a, b) => (isDate(a) && isDate(b) ? years(b, a) : num(a) - num(b));
            function expr() { let v = term(); while (peek()?.t === 'op' && '+-'.includes(peek().v)) { const o = tk[p++].v, r = term(); v = o === '+' ? num(v) + num(r) : sub(v, r); } return v; }
            function term() { let v = unary(); while (peek()?.t === 'op' && '*/'.includes(peek().v)) { const o = tk[p++].v, r = unary(); if (o === '/' && num(r) === 0) throw new Error(T('division par zéro')); v = o === '*' ? num(v) * num(r) : num(v) / num(r); } return v; }
            function unary() { if (peek()?.t === 'op' && peek().v === '-') { p++; return -num(unary()); } if (peek()?.t === 'op' && peek().v === '+') { p++; return unary(); } return primary(); }
            function primary() {
                const x = tk[p++]; if (!x) throw new Error(T('formule incomplète'));
                if (x.t === 'num') return x.v;
                if (x.t === 'ref') { const s = find(x.v); if (!s) throw new Error(T('le champ « {n} » n’existe pas dans ce bloc', {n: x.v})); if (s.key === f.key) throw new Error(T('une formule ne peut pas se citer elle-même')); used.add(s.key); const v = refValue(s, obj(data)[s.key], data, fields, depth); if (v === null || v === undefined) throw new Error(`∅${s.label}`); return v; }
                if (x.t === 'id') {
                    if (x.v === 'aujourdhui' || x.v === 'today') { const d = new Date(); if (peek()?.v === '(') { eat('('); eat(')'); } return {y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate()}; }
                    const fn = FUNCS[x.v]; if (!fn) throw new Error(T('je ne connais pas la fonction « {n} »', {n: x.v}));
                    eat('('); const args = []; if (peek()?.v !== ')') { args.push(expr()); while (peek()?.v === ',') { p++; args.push(expr()); } } eat(')');
                    return fn(args);
                }
                if (x.v === '(') { const v = expr(); eat(')'); return v; }
                throw new Error(T('« {c} » mal placé', {c: x.v}));
            }
            const v = expr(); if (p < tk.length) throw new Error(T('« {c} » mal placé', {c: tk[p].v}));
            return {value: v};
        } catch (e) { const m = String(e?.message || e); return m.startsWith('∅') ? {value: null, missing: m.slice(1)} : {value: null, err: m}; }
    }
    const formulaText = (f, r) => {
        const v = r.value; if (v === null || v === undefined) return '';
        if (isDate(v)) return dateText(v);
        if (v?.period) return durationText(v.period[0], v.period[1]);
        if (!Number.isFinite(v)) return '';
        const dec = String(f.decimals ?? '') === '' ? 2 : Math.max(0, Math.min(6, Number(f.decimals) || 0));
        return `${nf(v, dec)}${f.unit ? ` ${f.unit}` : ''}`;
    };
    F.register({type: 'formula', icon: '🟰', label: 'Formule', help: 'Un calcul à partir des autres champs du bloc : somme, écart, âge à une date…', cat: 'dates', fillable: false, noHelp: true,
        defaults: () => ({formula: '', unit: '', decimals: ''}),
        editorHtml: (f, ctx) => { const others = arr(ctx.fields).filter(x => x.key !== f.key && !['media', 'map', 'auto', 'widget', 'stat', 'person_info', 'journey'].includes(x.type));
            return `<label class="span-2">${esc(T('Le calcul'))}<input data-be="formula" value="${esc(f.formula || '')}" placeholder="${esc(T('[Prix] * [Quantité], ou age([Naissance], [Mariage])'))}" spellcheck="false"></label>
            <p class="span-2 h-fx-ins">${others.map(o => `<button type="button" class="button small secondary" data-fx-ins="${esc(`{${o.label}}`)}">${esc(o.label)}</button>`).join('')}${['somme( , )', 'moyenne( , )', 'ecart( , )', 'age( , )', 'jours( , )', 'arrondi( , 0)', 'aujourdhui()'].map(x => `<button type="button" class="button small secondary" data-fx-ins="${esc(x)}">${esc(x.replace(/\(.*\)$/, '()'))}</button>`).join('')}</p>
            <small class="muted span-2">${esc(T('+ − * / et ( ) ; un champ s’écrit entre crochets ou accolades : [Naissance]. ecart et age donnent les années révolues entre deux dates, jours le nombre de jours.'))}</small>
            <label>${esc(T('Unité'))}<input data-be="unit" value="${esc(f.unit || '')}" maxlength="12" placeholder="${esc(T('ans, €, m²…'))}"></label><label>${esc(T('Chiffres après la virgule'))}<input type="number" data-be="decimals" value="${esc(f.decimals ?? '')}" min="0" max="6" placeholder="2"></label>`; },
        valueEditorHtml: () => `<output class="h-fx-out h-fx-formula" data-fx-formula>…</output>`,
        readValue: () => undefined,
        live: (box, f, data, fields) => { const out = box.querySelector('[data-fx-formula]'); if (!out) return; const r = compute(f, data, fields); out.textContent = r.err ? `⚠️ ${r.err}` : r.missing ? T('en attente de « {n} »', {n: r.missing}) : (formulaText(f, r) || '—'); out.classList.toggle('is-bad', !!r.err); },
        renderHtml(f, v, ctx) { const t = this.toText(f, v, ctx); return t ? `<span class="h-fx-formula">${esc(t)}</span>` : ''; },
        toText: (f, v, ctx) => formulaText(f, compute(f, ctx?.data || ctx?.entry?.data || {}, ctx?.fields || ctx?.def?.fields || [])),
        isEmpty: () => true});
    F.compute = compute; // pour les essais et les autres sortes (tests/test-champs-plus-1.js)

    // ＋ insérer un champ ou une fonction dans la formule (Éditeur de blocs)
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-fx-ins]'); if (!b) return;
        const inp = b.closest('.h-be-field')?.querySelector('[data-be="formula"]'); if (!inp) return;
        const s = inp.selectionStart ?? inp.value.length, en = inp.selectionEnd ?? s, ins = b.dataset.fxIns;
        inp.value = inp.value.slice(0, s) + ins + inp.value.slice(en); inp.focus(); const at = s + (ins.includes('( ') ? ins.indexOf('( ') + 1 : ins.length); try { inp.setSelectionRange(at, at); } catch (_) {}
        inp.dispatchEvent(new Event('input', {bubbles: true}));
    });
})();
