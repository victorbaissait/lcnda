/* LCNDA — 🐾 Animaux, la suite (maquette validée docs/design/animaux-suite.html, 19 idées) :
 *  🩺 Santé (bloc « 🩺 Visite, symptômes, poids cible… » de la fiche, section Santé) : préparer la visite chez le vétérinaire, journal des
 *     symptômes, 🎯 poids cible (une bande sur la courbe de poids existante ; l'app ne propose jamais de chiffre), 🧻 litière et propreté,
 *     🧠 comportement, 💊 ce qui est en réserve pour lui, 🧑‍⚕️ ses professionnels ;
 *  🗂 Papiers et argent (bloc « 🗂 Papiers, assurance et budget ») : 🛡 contrat d'assurance santé et remboursements, 🗂 papiers à conserver
 *     (certificat d'engagement et de connaissance : lien Légifrance « à vérifier »), 💶 budget prévisionnel ;
 *  🏃 bloc « 🏨 Pension, entraînement et concours » : séjours en pension (feuille de garde en un clic), séances, résultats détaillés ;
 *  📖 bloc « 📖 Sa vie : récit, carte, photos » : sa vie racontée, carte de sa vie, une photo par an, 🕊 sa dernière demeure (repliée) ;
 *  🐶 un bouton « Dossier » sur chaque petit de la portée (jamais la nouvelle famille) ;
 *  🏠 Suivi → « 🏠 Maison ▾ » : 💊 pharmacie de la maison, 🧑‍⚕️ carnet des professionnels, 👨‍👩‍👧 qui fait quoi, 💶 budget de tous les animaux.
 * Le serveur : lib/suivi_plus3.php (api.php?action=suivi_plus3 / suivi_plus3_write). Le moteur : app-suivi-plus3-core.js. Style : assets/css/suivi-plus3.css.
 * Réglages (⚙️ Réglages des animaux) : localStorage « genealogie-suivi-plus3 ». Aucune requête vers Internet.
 */
(function () {
    'use strict';
    const K = window.LCNDA_SUIVI_PLUS3_CORE; if (!K) return;
    const {toIso, frOf, addDays, diffDays, isoOf, kgText, euro, euroInt, cents} = K;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const key of ['personBlocks', 'dashboard']) ext[key] = ext[key] || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {}, P = () => window.LCNDA_PICKER;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const toast = (...a) => A().toast(...a);
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const today = () => isoOf(new Date());
    const dFr = (iso, long = true) => (ext.suivi?.U?.dateFr ? ext.suivi.U.dateFr(iso, long) : frOf(iso));
    const emptyLine = t => `<p class="muted sa3-empty">${esc(t)}</p>`;
    const get = (op, q = {}) => api('suivi_plus3', {op, ...q});
    const post = (op, body = {}) => api('suivi_plus3_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const run = p => Promise.resolve(p).catch(e => toast(e?.message || String(e), 'error'));
    const undo = (msg, fn) => (A().undoToast ? A().undoToast(msg, {undo: async () => { try { await fn(); } catch (e) { toast(e.message || String(e), 'error'); } }}) : toast(msg, 'success'));
    const mediaSrc = f => `media/${encodeURIComponent(f || '')}`;
    const btn = (label, attrs, cls = 'secondary') => `<button type="button" class="button small ${cls}" ${attrs}>${esc(label)}</button>`;

    /* ═════════ Réglages (⚙️ Réglages des animaux) ═════════ */
    const SKEY = 'genealogie-suivi-plus3';
    const FEATURES = [
        ['visit', '🩺 Préparer la visite chez le vétérinaire', '✓ rien d’oublié pendant la consultation · ✗ une page de plus à remplir avant'],
        ['symptom', '🌡 Journal des symptômes', '✓ des faits précis au lieu de souvenirs · ✗ utile seulement si on le tient quelques jours'],
        ['target', '🎯 Poids cible', '✓ un régime qu’on voit avancer · ✗ l’app ne propose aucun chiffre : c’est le vétérinaire qui le donne'],
        ['litter', '🧻 Litière et propreté', '✓ un premier signe d’ennui de santé · ✗ pas utile pour tous les animaux'],
        ['pharma', '💊 Pharmacie de la maison', '✓ fini les boîtes périmées au fond du placard · ✗ à tenir à jour'],
        ['behavior', '🧠 Comportement', '✓ utile avec un éducateur ou un vétérinaire · ✗ très personnel, à remplir soi-même'],
        ['insurance', '🛡 Contrat d’assurance santé', '✓ on sait ce qui est remboursé · ✗ un peu de saisie au départ'],
        ['papers', '🗂 Papiers à conserver', '✓ tout retrouvé le jour où on en a besoin · ✗ les règles changent : chaque ligne renvoie au texte officiel'],
        ['budget', '💶 Budget prévisionnel', '✓ pas de mauvaise surprise · ✗ une estimation, d’après ce qui a été noté'],
        ['pros', '🧑‍⚕️ Carnet des professionnels', '✓ un changement de numéro se fait une fois · ✗ les fiches existantes gardent leur ancien champ texte'],
        ['chores', '👨‍👩‍👧 Qui fait quoi à la maison', '✓ moins de « je croyais que tu l’avais fait » · ✗ reste sur l’ordinateur'],
        ['stay', '🏨 Séjours en pension', '✓ l’historique des gardes au même endroit · ✗ proche de la famille d’accueil, pour des séjours courts'],
        ['training', '🏃 Séances d’entraînement', '✓ on voit la forme progresser · ✗ pour les animaux qui travaillent seulement'],
        ['contest', '🏅 Résultats détaillés des concours', '✓ plus précis que la seule liste des titres · ✗ chaque discipline a son barème'],
        ['pupkit', '🐶 Dossier du petit à remettre', '✓ une remise propre, sans recopier · ✗ à relire avant de le donner'],
        ['story', '📖 Sa vie racontée', '✓ un récit sans partir de la page blanche · ✗ un premier jet à reprendre à la main'],
        ['map', '🗺 Carte de sa vie', '✓ le parcours d’une vie en une image · ✗ seulement pour les événements qui ont un lieu'],
        ['yearphoto', '📸 Une photo par an', '✓ un beau souvenir facile à faire · ✗ demande d’avoir des photos de chaque année'],
        ['resting', '🕊 Sa dernière demeure', '✓ on sait où il repose, des années après · ✗ un sujet triste : rangé à part, jamais montré par défaut']];
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (_) { v = {}; }
        const n = (x, d, a, b) => { const k = Number(x); return Number.isFinite(k) && k >= a && k <= b ? k : d; };
        const on = {}; FEATURES.forEach(([k]) => { on[k] = v.on?.[k] !== false; });
        return {on, litterRatio: n(v.litterRatio, 2, 1.2, 10), symptomDays: n(v.symptomDays, 30, 7, 120), tolPct: n(v.tolPct, 2, 0, 20), pharmaDays: n(v.pharmaDays, 30, 0, 180), sportAll: v.sportAll === true};
    }
    const savePrefs = p => { try { localStorage.setItem(SKEY, JSON.stringify(p)); } catch (_) { toast(T('Réglages trop lourds pour être gardés.'), 'error'); } };
    const isOn = k => prefs().on[k] !== false;

    /* ═════════ Lire (une fois par fiche), puis remplir les porte-places ═════════ */
    const cache = new Map(), petCache = new Map();
    const load = (id, fresh = false) => { if (fresh) cache.delete(id); if (!cache.has(id)) cache.set(id, get('animal', {id}).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
    const petOf = (id, fresh = false) => { if (fresh) petCache.delete(id); if (!petCache.has(id)) petCache.set(id, api('pet', {id}).catch(e => { petCache.delete(id); throw e; })); return petCache.get(id); };
    const FILL = {};
    let fillTimer = 0;
    function queueFill() {
        if (fillTimer) return;
        fillTimer = requestAnimationFrame(() => {
            fillTimer = 0;
            document.querySelectorAll('[data-sa3-fill]:not([data-sa3-done])').forEach(h => { if (!h.isConnected) return; h.dataset.sa3Done = '1'; const f = FILL[h.dataset.sa3Fill]; if (f) Promise.resolve().then(() => f(h, Number(h.dataset.sa3Id) || 0)).catch(e => { console.error(e); h.innerHTML = emptyLine(T('Ce bloc n’a pas pu être dessiné : {err}', {err: e.message || T('erreur')})); }); });
            decorate();
        });
    }
    const holder = (kind, id) => `<div class="sa3-holder" data-sa3-fill="${kind}" data-sa3-id="${Number(id) || 0}"><p class="muted">${window.LCNDA_UI.spinner(T('Chargement…'), {inline: true})}</p></div>`;
    function refresh(id) { cache.delete(Number(id)); petCache.delete(Number(id)); document.querySelectorAll(`[data-sa3-fill][data-sa3-id="${Number(id)}"]`).forEach(h => h.removeAttribute('data-sa3-done')); document.querySelectorAll('[data-sa3-band]').forEach(x => x.remove()); document.querySelectorAll('[data-sa3-banded]').forEach(x => x.removeAttribute('data-sa3-banded')); queueFill(); }
    new MutationObserver(() => queueFill()).observe(document.documentElement, {childList: true, subtree: true});
    ext.afterPerson = ext.afterPerson || []; ext.afterPerson.push(() => { cache.clear(); petCache.clear(); queueFill(); });

    /* ═════════ Une fenêtre de saisie (cases simples, cases à cocher, boîtes radio empilées) ═════════ */
    function fieldHtml(f) {
        const v = f.value ?? '', n = esc(f.k);
        if (f.type === 'html') return f.html;
        if (f.type === 'radios') return `<fieldset class="sa3-radios${f.wide !== false ? ' sa3-wide' : ''}"><legend>${esc(f.label)}</legend>${f.opts.map(([k, l, sub]) => `<label><input type="radio" name="${n}" value="${esc(k)}" ${String(k) === String(v) ? 'checked' : ''}><span>${esc(l)}${sub ? `<small class="sa3-pc">${esc(sub)}</small>` : ''}</span></label>`).join('')}</fieldset>`;
        if (f.type === 'select') return `<label${f.wide ? ' class="sa3-wide"' : ''}>${esc(f.label)}<select name="${n}">${f.opts.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
        if (f.type === 'textarea') return `<label class="sa3-wide">${esc(f.label)}<textarea name="${n}" rows="${f.rows || 3}" maxlength="${f.max || 4000}"${f.hint ? ` placeholder="${esc(f.hint)}"` : ''}>${esc(v)}</textarea></label>`;
        if (f.type === 'check') return `<label class="checkbox-line sa3-wide"><input type="checkbox" name="${n}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
        if (f.type === 'pets') return `<div class="sa3-wide"><span class="pk-lab">${esc(f.label)}</span>${P()?.pickerField ? P().pickerField({name: f.k, kind: 'pet', multiple: true, value: v || []}) : ''}</div>`;
        return `<label${f.wide ? ' class="sa3-wide"' : ''}>${esc(f.label)}<input name="${n}" type="${f.type || 'text'}" value="${esc(v)}"${f.unit ? ` data-unit="${esc(f.unit)}"` : ''}${f.type === 'number' ? ` inputmode="decimal" step="${f.step || 'any'}"` : ''}${f.min != null ? ` min="${f.min}"` : ''}${f.max != null ? ` max="${f.max}"` : ''}${f.req ? ' required' : ''}${f.hint ? ` placeholder="${esc(f.hint)}"` : ''} maxlength="${f.type === 'number' || f.type === 'date' ? 40 : 400}"></label>`;
    }
    function readForm(form, fields) {
        const v = {};
        fields.forEach(f => {
            if (!f.k || f.type === 'html') return;
            if (f.type === 'radios') { v[f.k] = form.querySelector(`[name="${f.k}"]:checked`)?.value ?? ''; return; }
            if (f.type === 'pets') { v[f.k] = String(form.elements[f.k]?.value || '').split(',').map(Number).filter(Boolean); return; }
            const el = form.elements[f.k]; if (!el) return;
            v[f.k] = f.type === 'check' ? !!el.checked : String(el.value || '').trim();
        });
        return v;
    }
    function formDialog({title, fields, intro = '', onSubmit, submitLabel, after = '', onOpen, wide = false}) {
        return ext.openDialog({eyebrow: T('🐾 SUIVI DES ANIMAUX'), title, submitLabel, wide, body: `${intro ? `<p class="muted">${intro}</p>` : ''}<div class="sa3-form">${fields.map(fieldHtml).join('')}</div>${after}`,
            onSubmit: async form => onSubmit(readForm(form, fields), form), onOpen});
    }
    const sec = (k, title, body, acts = '') => `<section class="sa3-sec" data-sa3-sec="${k}"><div class="sa3-sec-head"><h4>${esc(title)}</h4>${acts && !RO() ? `<div class="sa3-acts">${acts}</div>` : ''}</div>${body}</section>`;
    const delBtn = (type, id, pet) => (RO() ? '' : `<button type="button" class="icon-button small sa3-del" data-sa3-del="${esc(type)}" data-sa3-row="${Number(id)}" data-sa3-pet="${Number(pet) || 0}" title="${esc(T('Supprimer'))}" aria-label="${esc(T('Supprimer'))}">🗑</button>`);
    const editBtn = (attrs) => (RO() ? '' : `<button type="button" class="icon-button small" ${attrs} title="${esc(T('Modifier'))}" aria-label="${esc(T('Modifier'))}">✎</button>`);
    const li = (when, html, acts = '') => `<li class="sa3-li"><span class="sa3-when">${esc(when)}</span><span class="sa3-what">${html}</span>${acts}</li>`;
    async function saveLog(pet, kind, date, data, id = 0, extra = {}) { const r = await post('log_save', {pet_id: pet, kind, date, data, id, ...extra}); refresh(pet); return r; }
    async function delRow(type, id, pet, label) {
        await post('delete', {type, id}); if (pet) refresh(pet); else refreshTools();
        undo(label, async () => { await post('restore', {type, id}); if (pet) refresh(pet); else refreshTools(); });
    }
    const svgDoc = (inner, W = 520, H = 160) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" font-family="Arial, Helvetica, sans-serif"><rect width="${W}" height="${H}" fill="#fff"/>${inner}</svg>`;
    const layoutBtn = attrs => (ext.suiviPlus?.toLayout && !RO() ? `<button type="button" class="link-button sa3-layout" ${attrs}>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>` : '');
    function printDoc(title, body) {
        const css = 'body{font:12pt Georgia,serif;margin:14mm;color:#111}h1{font-size:20pt;margin:0 0 4mm}h2{font-size:13pt;border-bottom:2px solid #111;margin:6mm 0 2mm}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:2px 6px;text-align:left;vertical-align:top}.muted{color:#555}.ans{min-height:14mm;border-bottom:1px dotted #999}ul{padding-left:5mm}img{max-width:100%}.frise{display:flex;flex-wrap:wrap;gap:4mm}.frise figure{margin:0;width:38mm;text-align:center}.frise img{width:38mm;height:38mm;object-fit:cover;border:1px solid #111}';
        const doc = `<!doctype html><html lang="${esc(window.LCNDA_I18N?.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(title)}</title><base href="${esc(new URL('.', location.href).href)}"><style>${css}</style></head><body>${body}</body></html>`;
        if (UI().printDocument) return UI().printDocument(doc, {title});
        toast(T('L’impression n’est pas disponible ici.'), 'error');
    }

    /* ═════════ Les blocs de la fiche ═════════ */
    const BLOCKS = [['animal_health3', '🩺 Animal : visite, symptômes, poids cible', 'animal_health'], ['animal_papers3', '🗂 Animal : papiers, assurance et budget', 'animal_expenses'],
        ['animal_sport3', '🏨 Animal : pension, entraînement et concours', 'animal_titles'], ['animal_memory3', '📖 Animal : sa vie racontée, carte, photos', 'animal_story']];
    function registerBlocks() {
        const app = A(); if (!app?.defaultPersonBlocks) return false;
        const B = app.defaultPersonBlocks;
        BLOCKS.forEach(([k, l, after]) => { if (!B.some(b => b[0] === k)) { const at = B.findIndex(b => b[0] === after); B.splice(at < 0 ? B.length : at + 1, 0, [k, l]); } if (Array.isArray(app.ANIMAL_BLOCKS) && !app.ANIMAL_BLOCKS.includes(k)) app.ANIMAL_BLOCKS.push(k); if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans[k] = '12'; });
        return true;
    }
    if (!registerBlocks()) document.addEventListener('DOMContentLoaded', registerBlocks, {once: true});
    const PETS = new Map();
    const speciesOf = a => String(a?.data?.species || '');
    const sporty = a => prefs().sportAll || ['chien', 'cheval'].includes(speciesOf(a));
    const card = (index, detail, key, title, parts) => {
        const a = detail?.heritage?.animal; if (detail?.person?.kind !== 'animal' || !a) return '';
        if (!parts.some(k => isOn(k))) return '';
        PETS.set(Number(a.id), a);
        return A().card(index, T(title), '', holder(key, a.id), 'span-12 sa3-card');
    };
    ext.personBlocks.animal_health3 = (index, detail) => card(index, detail, 'health', '🩺 Visite, symptômes, poids cible', ['visit', 'symptom', 'target', 'litter', 'behavior', 'pharma', 'pros']);
    ext.personBlocks.animal_papers3 = (index, detail) => card(index, detail, 'papers', '🗂 Papiers, assurance et budget', ['insurance', 'papers', 'budget']);
    ext.personBlocks.animal_sport3 = (index, detail) => card(index, detail, 'sport', '🏨 Pension, entraînement et concours', ['stay', 'training', 'contest']);
    ext.personBlocks.animal_memory3 = (index, detail) => card(index, detail, 'memory', '📖 Sa vie : récit, carte, photos', ['story', 'map', 'yearphoto', 'resting']);
    async function ctx(id) {
        const [R, pet] = await Promise.all([load(id), petOf(id)]);
        const rows = k => (R.log || []).filter(r => r.kind === k);
        return {id, R, pet, d: pet.data || {}, rows, docs: R.docs || {}, tdy: today()};
    }

    /* ── 🩺 1 · préparer la visite ── */
    const DRAW = {};
    DRAW.visit = c => {
        if (c.R.locked) return '';
        const vs = c.rows('visit'), next = vs.find(v => !v.data.done), last = vs.find(v => v.data.done);
        const body = `${next ? `<p class="sa3-big">📅 ${esc(T('Visite prévue le {d}', {d: dFr(next.iso)}))}${next.data.reason ? ` · ${esc(next.data.reason)}` : ''}</p><p class="muted">${esc(T('{n} question(s) à poser', {n: (next.data.questions || []).length}))}</p>` : emptyLine(T('Aucune visite prévue. Prépare la prochaine : ce qui a changé et tes questions, sur une page à emporter.'))}
            ${last ? `<p class="muted sa3-small">${esc(T('Dernière visite : {d}', {d: dFr(last.iso)}))}${(last.data.questions || []).some(q => q.a) ? ` · ${esc(T('{n} réponse(s) notée(s)', {n: last.data.questions.filter(q => q.a).length}))}` : ''}</p>` : ''}
            ${next ? `<p class="sa3-row">${btn(T('🖨 Page à emporter'), `data-sa3-visit-print="${c.id}" data-sa3-row="${next.id}"`)}${RO() ? '' : btn(T('✓ Après la visite : noter les réponses'), `data-sa3-visit-after="${c.id}" data-sa3-row="${next.id}"`, 'primary')}</p>` : ''}`;
        return sec('visit', T('🩺 Préparer la visite chez le vétérinaire'), body, btn(next ? T('✎ Préparer') : T('＋ Préparer la prochaine visite'), `data-sa3-visit="${c.id}" data-sa3-row="${next ? next.id : 0}"`));
    };
    /* ── 🌡 2 · le journal des symptômes ── */
    function sparkSvg(series, cls = 'sa3-spark') {
        const W = 300, H = 46, n = series.length, bw = W / n;
        return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Les symptômes, jour par jour'))}"><line x1="0" y1="${H - 1}" x2="${W}" y2="${H - 1}" stroke="currentColor" stroke-opacity=".3"/>${series.map((p, i) => p.score === null ? '' : `<rect x="${(i * bw + 1).toFixed(1)}" y="${p.score ? (H - 2 - Math.min(10, p.score) * 4) : H - 4}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${p.score ? Math.min(10, p.score) * 4 : 3}" class="${p.score ? 'is-bad' : 'is-ok'}"><title>${esc(dFr(p.iso, false))} : ${p.score}</title></rect>`).join('')}</svg>`;
    }
    DRAW.symptom = c => {
        const rows = c.rows('symptom'), on = K.symptomOnset(rows, c.tdy), series = K.symptomSeries(rows, c.tdy, prefs().symptomDays);
        const lastRow = rows[0];
        const body = rows.length ? `${on.start ? `<p class="sa3-warn">⚠ ${esc(T('Depuis le {d} ({n} jour(s))', {d: dFr(on.start), n: on.days}))}</p>` : `<p class="sa3-ok">✓ ${esc(T('Rien d’anormal noté ces derniers jours'))}</p>`}${sparkSvg(series)}
            ${lastRow ? `<p class="muted sa3-small">${esc(T('Dernière note : {d}', {d: dFr(lastRow.iso, false)}))} · ${esc(K.SYMPTOMS.map(([k, l, o]) => { const x = o.find(z => z[0] === String(lastRow.data[k] ?? '')); return x && x[2] ? `${T(l)} : ${T(x[1])}` : ''; }).filter(Boolean).join(' · ') || T('tout normal'))}${lastRow.data.note ? ` · ${esc(lastRow.data.note)}` : ''}</p>` : ''}`
            : emptyLine(T('Chaque jour en deux clics : appétit, énergie, selles, vomissements, toux. La courbe montre quand ça a commencé.'));
        return sec('symptom', T('🌡 Journal des symptômes'), body, btn(T('＋ Aujourd’hui'), `data-sa3-symptom="${c.id}"`, 'primary'));
    };
    /* ── 🎯 3 · poids cible ── */
    DRAW.target = c => {
        const t = c.docs.target || {}, lastW = lastWeight(c);
        const gap = t.g ? K.targetGap(lastW?.g, t.g, prefs().tolPct) : null;
        const body = t.g ? `<p class="sa3-big">🎯 ${esc(kgText(t.g))}${t.by ? ` <small class="muted">${esc(T('donné par {who}', {who: t.by}))}${t.date ? `, ${esc(dFr(t.date, false))}` : ''}</small>` : ''}</p>${gap ? `<p class="${gap.dir === 'ok' ? 'sa3-ok' : 'sa3-warn'}">${esc(K.targetText(gap, T))} <small class="muted">${esc(T('(dernier poids : {w} le {d})', {w: kgText(lastW.g), d: dFr(lastW.iso, false)}))}</small></p>` : emptyLine(T('Pas encore de pesée : ajoute un poids dans 🩺 Santé.'))}<p class="muted sa3-small">${esc(T('La bande bleue apparaît sur la courbe « 📈 Poids et croissance ».'))}</p>`
            : emptyLine(T('Le poids visé, donné par le vétérinaire. L’app ne propose aucun chiffre.'));
        return sec('target', T('🎯 Poids cible'), body, btn(t.g ? T('✎ Poids visé') : T('＋ Poids visé'), `data-sa3-target="${c.id}"`));
    };
    function lastWeight(c) {
        const pts = [...(c.R.weights || []).map(w => ({iso: String(w.iso || '').slice(0, 10), g: Number(w.g)})), ...(c.d.measures || []).map(m => ({iso: toIso(m.date) || '', g: K.num(m.weight) !== null ? K.num(m.weight) * 1000 : NaN}))].filter(p => p.iso && Number.isFinite(p.g) && p.g > 0).sort((a, b) => a.iso.localeCompare(b.iso));
        return pts[pts.length - 1] || null;
    }
    /* ── 🧻 4 · litière et propreté ── */
    DRAW.litter = c => {
        if (!K.SHOW_LITTER(speciesOf(c.pet)) && !c.rows('litter').length) return '';
        const rows = c.rows('litter'), al = K.litterAlert(rows, c.tdy, {ratio: prefs().litterRatio});
        const body = rows.length ? `${al.alert ? `<p class="sa3-warn">⚠ ${esc(al.times >= 1 ? T('{x} fois plus que d’habitude ces derniers jours', {x: String(al.times).replace('.', ',')}) : T('Beaucoup moins que d’habitude ces derniers jours'))}</p>` : al.times ? `<p class="sa3-ok">✓ ${esc(T('Comme d’habitude'))}</p>` : ''}${al.accidents ? `<p class="sa3-warn">${esc(T('{n} accident(s) ces derniers jours', {n: al.accidents}))}</p>` : ''}
            <ul class="sa3-list is-small">${rows.slice(0, 5).map(r => li(dFr(r.iso, false), `${r.data.type === 'accident' ? '💧 ' + esc(T('Accident')) : '🧻 ' + esc(T('Changement'))}${r.data.qty ? ` · ${esc(T('quantité : {q}', {q: r.data.qty}))}` : ''}${r.data.note ? ` · ${esc(r.data.note)}` : ''}`, delBtn('log', r.id, c.id))).join('')}</ul>`
            : emptyLine(T('Changements de litière, accidents, quantité (nombre de « boules », de passages…). Un changement brusque est signalé.'));
        return sec('litter', T('🧻 Litière et propreté'), body, `${btn(T('＋ Changement'), `data-sa3-litter="${c.id}" data-type="change"`)}${btn(T('＋ Accident'), `data-sa3-litter="${c.id}" data-type="accident"`)}`);
    };
    /* ── 🧠 6 · comportement ── */
    const TRIGGERS = [['storm', '⛈ Orage, pétards'], ['car', '🚗 Voiture'], ['dogs', '🐕 Autres chiens'], ['people', '🧍 Inconnus'], ['alone', '🏠 Seul à la maison'], ['vet', '🩺 Vétérinaire'], ['other', 'Autre']];
    DRAW.behavior = c => {
        if (c.R.locked) return '';
        const rows = c.rows('behavior'), by = {};
        rows.forEach(r => { (by[r.data.trigger || 'other'] = by[r.data.trigger || 'other'] || []).push(r); });
        const body = rows.length ? `<ul class="sa3-list">${Object.entries(by).map(([k, rs]) => { const tr = TRIGGERS.find(x => x[0] === k) || TRIGGERS[TRIGGERS.length - 1], first = rs[rs.length - 1].data.level, last = rs[0].data.level;
            return `<li class="sa3-li sa3-col"><b>${esc(T(tr[1]))}${k === 'other' && rs[0].data.what ? ` : ${esc(rs[0].data.what)}` : ''}</b> <small class="muted">${esc(T('{n} fois', {n: rs.length}))}${rs.length > 1 && first != null && last != null && Number(last) !== Number(first) ? ` · ${Number(last) < Number(first) ? esc(T('📉 en progrès')) : esc(T('📈 plus fort qu’avant'))}` : ''}</small>
                <ul class="sa3-sub">${rs.slice(0, 3).map(r => `<li>${esc(dFr(r.iso, false))} · ${esc(T(['😌 calme', '😟 un peu', '😨 fort', '😱 panique'][Number(r.data.level) || 0]))}${r.data.reaction ? ` · ${esc(r.data.reaction)}` : ''}${r.data.helped ? ` · ✓ ${esc(r.data.helped)}` : ''} ${delBtn('log', r.id, c.id)}</li>`).join('')}</ul></li>`; }).join('')}</ul>`
            : emptyLine(T('Les peurs, réactions et progrès, avec ce qui les déclenche (orage, voiture, autres chiens…). Distinct de l’éducation.'));
        return sec('behavior', T('🧠 Comportement'), body, btn(T('＋ Noter'), `data-sa3-behavior="${c.id}"`));
    };
    /* ── 💊 5 · en réserve pour lui ── */
    DRAW.pharma = c => {
        if (c.R.locked) return '';
        const its = c.R.pharmacy || [];
        const body = its.length ? `<ul class="sa3-list is-small">${its.slice(0, 6).map(x => { const st = K.pharmaState(x, c.tdy, prefs().pharmaDays); return li(x.expiry ? dFr(x.expiry, false) : '—', `💊 ${esc(x.name)}${x.qty ? ` · ${esc(x.qty)}` : ''} ${st === 'expired' ? `<span class="sa3-badge is-late">${esc(T('périmé'))}</span>` : st === 'soon' ? `<span class="sa3-badge is-soon">${esc(T('bientôt périmé'))}</span>` : ''}${x.pet_ids.length ? '' : ` <small class="muted">${esc(T('pour tous'))}</small>`}`); }).join('')}</ul>`
            : emptyLine(T('Rien en réserve pour lui dans la pharmacie de la maison.'));
        return sec('pharma', T('💊 En réserve pour lui'), body, btn(T('💊 Pharmacie de la maison'), 'data-sa3-tool="pharma"'));
    };
    /* ── 🧑‍⚕️ 10 · ses professionnels ── */
    const ROLES = [['vet', '🩺 Vétérinaire'], ['groomer', '✂️ Toiletteur'], ['boarding', '🏨 Pension'], ['farrier', '🐴 Maréchal-ferrant'], ['trainer', '🎓 Éducateur'], ['sitter', '🐕 Garde'], ['other', 'Autre']];
    const roleLabel = r => T((ROLES.find(x => x[0] === r) || ROLES[ROLES.length - 1])[1]);
    DRAW.pros = c => {
        if (c.R.locked) return '';
        const ps = c.R.pros || [], vetText = String(c.d.vet || '').trim(), hasVet = ps.some(p => p.role === 'vet');
        const body = `${vetText && !hasVet && !RO() ? `<div class="sa3-notice"><span>${esc(T('« {v} » est écrit dans la fiche (champ Vétérinaire). Le champ reste tel quel.', {v: vetText}))}</span>${btn(T('➜ En faire une fiche du carnet'), `data-sa3-pro-import="${c.id}"`, 'primary')}</div>` : ''}
            ${ps.length ? `<ul class="sa3-list is-small">${ps.map(p => li(roleLabel(p.role), `<b>${esc(p.name)}</b>${p.phone ? ` · <a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">${esc(p.phone)}</a>` : ''}`, editBtn(`data-sa3-pro="${p.id}"`))).join('')}</ul>` : vetText && !RO() ? '' : emptyLine(T('Vétérinaire, toiletteur, pension, maréchal-ferrant, éducateur : écrits une seule fois, reliés à plusieurs animaux.'))}
            <p class="muted sa3-small">🔒 ${esc(T('Gardé seulement sur cet ordinateur.'))}</p>`;
        return sec('pros', T('🧑‍⚕️ Ses professionnels'), body, `${btn(T('＋ Relier'), `data-sa3-pro-pick="${c.id}"`)}${btn(T('🧑‍⚕️ Carnet'), 'data-sa3-tool="pros"')}`);
    };
    FILL.health = async (h, id) => { const c = await ctx(id); h.innerHTML = `<div class="sa3-grid">${['visit', 'symptom', 'target', 'litter', 'behavior', 'pharma', 'pros'].filter(isOn).map(k => DRAW[k](c)).join('') || emptyLine(T('Rien à montrer pour cet animal.'))}</div>`; };

    /* ── 🛡 7 · l'assurance ── */
    DRAW.insurance = c => {
        if (c.R.locked) return '';
        const ct = c.docs.insurance || null, claims = c.rows('claim'), old = String(c.d.insurance || '').trim();
        const y = ct ? K.insuranceYear(ct, claims, c.tdy) : null;
        const body = `${!ct && old && !RO() ? `<div class="sa3-notice"><span>${esc(T('« {v} » est écrit dans la fiche (champ Assurance). Le champ reste tel quel.', {v: old}))}</span>${btn(T('➜ En faire un contrat'), `data-sa3-ins="${c.id}" data-from-text="1"`, 'primary')}</div>` : ''}
            ${ct ? `<p class="sa3-big">🛡 ${esc(ct.insurer || T('Assureur'))}${ct.number ? ` <small class="muted">${esc(ct.number)}</small>` : ''}</p>
                <p class="sa3-small">${esc([ct.ceiling_cents ? T('plafond {x} par an', {x: euroInt(ct.ceiling_cents)}) : '', ct.deductible_cents ? T('franchise {x}', {x: euro(ct.deductible_cents)}) : '', ct.rate ? T('remboursé à {r} %', {r: ct.rate}) : '', ct.premium_cents ? T('{x} par mois', {x: euro(ct.premium_cents)}) : ''].filter(Boolean).join(' · '))}</p>
                ${y.left !== null ? `<p class="sa3-big ${y.left > 0 ? 'sa3-ok' : 'sa3-warn'}">${esc(T('Reste {x} de plafond cette année', {x: euroInt(y.left)}))}</p>` : ''}
                <p class="muted sa3-small">${esc(T('Du {a} au {b} : {s} de frais, {p} remboursé, {w} en attente', {a: dFr(y.from, false), b: dFr(y.to, false), s: euro(y.spent), p: euro(y.paid), w: euro(y.pending)}))}</p>
                ${claims.length ? `<ul class="sa3-list is-small">${claims.slice(0, 6).map(r => li(dFr(r.iso, false), `${esc(r.data.label || T('Frais'))} · ${esc(euro(r.data.amount_cents))} <span class="sa3-badge ${r.data.state === 'paid' ? 'is-ok' : r.data.state === 'refused' ? 'is-late' : 'is-soon'}">${esc(T({paid: 'payé', refused: 'refusé', sent: 'envoyée', todo: 'à envoyer'}[r.data.state || 'todo'] || 'à envoyer'))}${r.data.state === 'paid' && r.data.paid_cents != null ? ` ${esc(euro(r.data.paid_cents))}` : ''}</span>`, `${editBtn(`data-sa3-claim="${c.id}" data-sa3-row="${r.id}"`)}${delBtn('log', r.id, c.id)}`)).join('')}</ul>` : ''}`
            : old && !RO() ? '' : emptyLine(T('L’assureur, le plafond par an, la franchise, le taux et chaque demande de remboursement.'))}`;
        return sec('insurance', T('🛡 Contrat d’assurance santé'), body, `${btn(ct ? T('✎ Le contrat') : T('＋ Le contrat'), `data-sa3-ins="${c.id}"`)}${ct ? btn(T('＋ Demande de remboursement'), `data-sa3-claim="${c.id}" data-sa3-row="0"`, 'primary') : ''}`);
    };
    /* ── 🗂 8 · papiers à conserver ── */
    DRAW.papers = c => {
        if (c.R.locked) return '';
        const items = (c.docs.papers || {}).items || {}, list = K.papersFor(speciesOf(c.pet));
        const have = list.filter(([k]) => items[k]?.have).length;
        const body = `<p class="muted sa3-small">${esc(T('{a} sur {b} rangé(s)', {a: have, b: list.length}))}</p><ul class="sa3-papers">${list.map(([k, l, , link]) => { const it = items[k] || {};
            return `<li class="${it.have ? 'is-have' : ''}"><label class="checkbox-line"><input type="checkbox" data-sa3-paper="${c.id}" data-k="${k}" ${it.have ? 'checked' : ''} ${RO() ? 'disabled' : ''}> ${esc(T(l))}</label>
                ${(it.media || []).length ? `<span class="sa3-badge is-ok">📎 ${esc(T('{n} scan(s)', {n: it.media.length}))}</span>` : ''}${RO() ? '' : `<button type="button" class="link-button" data-sa3-paper-scan="${c.id}" data-k="${k}">📎 ${esc(T('Joindre le scan'))}</button>`}
                ${link ? `<small class="sa3-legal"><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">↗ ${esc(T('Légifrance : code rural, article L214-8'))}</a> <span class="sa3-badge is-soon">${esc(T('à vérifier'))}</span></small>` : ''}</li>`; }).join('')}</ul>
            <p class="muted sa3-small">${esc(T('Les règles changent : vérifie toujours sur le texte officiel. L’app ne dit pas ce qui est obligatoire.'))}</p>`;
        return sec('papers', T('🗂 Papiers à conserver'), body);
    };
    /* ── 💶 9 · budget prévisionnel ── */
    DRAW.budget = c => {
        if (c.R.locked) return '';
        return sec('budget', T('💶 Budget prévisionnel'), `<div data-sa3-budget-one="${c.id}"><p class="muted">${window.LCNDA_UI.spinner(T('Chargement…'), {inline: true})}</p></div>`, btn(T('💶 Tous les animaux'), 'data-sa3-tool="budget"'));
    };
    FILL.papers = async (h, id) => {
        const c = await ctx(id); h.innerHTML = `<div class="sa3-grid">${['insurance', 'papers', 'budget'].filter(isOn).map(k => DRAW[k](c)).join('') || emptyLine(T('Rien à montrer pour cet animal.'))}</div>`;
        const b = h.querySelector('[data-sa3-budget-one]'); if (!b) return;
        try { const B = await get('budget'); const f = K.budgetForecast(B, today(), {petId: id}); b.innerHTML = f.total ? `<p class="sa3-big">${esc(T('≈ {x} pour les 12 mois à venir', {x: euroInt(f.total)}))}</p>${barsSvg(f.months)}<p class="muted sa3-small">${esc(T('Une estimation, d’après {n} dépense(s) notée(s) et les soins prévus.', {n: f.basis.expenses}))}</p>` : emptyLine(T('Pas encore de dépense ni de soin prévu : note les dépenses dans 💶 Dépenses.')); }
        catch (e) { b.innerHTML = emptyLine(e.message); }
    };
    function barsSvg(months) {
        const W = 360, H = 90, max = Math.max(1, ...months.map(m => m.total)), bw = W / months.length;
        return `<svg class="sa3-bars" viewBox="0 0 ${W} ${H + 14}" role="img" aria-label="${esc(T('Mois par mois'))}">${months.map((m, i) => { const h = Math.round(m.total / max * H); return `<rect x="${(i * bw + 2).toFixed(1)}" y="${H - h}" width="${(bw - 4).toFixed(1)}" height="${h}"><title>${esc(m.ym)} : ${esc(euroInt(m.total))}</title></rect><text x="${(i * bw + bw / 2).toFixed(1)}" y="${H + 11}" text-anchor="middle">${esc(m.ym.slice(5))}</text>`; }).join('')}</svg>`;
    }

    /* ── 🏨 12 · séjours en pension ── */
    DRAW.stay = c => {
        if (c.R.locked) return '';
        const rows = c.rows('stay');
        const body = rows.length ? `<ul class="sa3-list is-small">${rows.slice(0, 6).map(r => li(`${dFr(r.iso, false)}${r.data.end ? ' → ' + dFr(r.data.end, false) : ''}`, `🏨 <b>${esc(r.data.place || T('Pension'))}</b>${r.data.cost_cents ? ` · ${esc(euro(r.data.cost_cents))}` : ''}${r.data.note ? ` · ${esc(r.data.note)}` : ''}`, `${editBtn(`data-sa3-stay="${c.id}" data-sa3-row="${r.id}"`)}${delBtn('log', r.id, c.id)}`)).join('')}</ul>`
            : emptyLine(T('Les dates, le lieu, le coût et un mot sur le séjour.'));
        return sec('stay', T('🏨 Séjours en pension'), body, `${btn(T('＋ Séjour'), `data-sa3-stay="${c.id}" data-sa3-row="0"`)}${ext.idees36c?.openCareSheet ? btn(T('📝 Feuille de garde pour la pension'), `data-sa3-caresheet="${c.id}"`) : ''}`);
    };
    /* ── 🏃 13 · séances d'entraînement ── */
    DRAW.training = c => {
        const rows = c.rows('training'); if (!rows.length && !sporty(c.pet)) return '';
        const L = K.trainingLoad(rows, c.tdy, 8), max = Math.max(1, ...L.weeks.map(w => w.load));
        const body = rows.length ? `<p>${esc(T('Cette semaine : {n} séance(s), {m} min, {r} jour(s) de repos', {n: L.thisWeek.sessions, m: L.thisWeek.minutes, r: L.restDays}))}</p>
            <svg class="sa3-bars" viewBox="0 0 320 70" role="img" aria-label="${esc(T('Charge de la semaine'))}">${L.weeks.map((w, i) => { const h = Math.round(w.load / max * 56); return `<rect x="${i * 40 + 4}" y="${58 - h}" width="32" height="${h}"><title>${esc(dFr(w.week, false))} : ${w.minutes} min</title></rect><text x="${i * 40 + 20}" y="68" text-anchor="middle">${esc(w.week.slice(8))}/${esc(w.week.slice(5, 7))}</text>`; }).join('')}</svg>
            <ul class="sa3-list is-small">${rows.slice(0, 4).map(r => li(dFr(r.iso, false), `${esc(T('{m} min', {m: r.data.minutes}))} · ${esc(T('intensité {i}/5', {i: r.data.intensity || 1}))}${r.data.ground ? ` · ${esc(r.data.ground)}` : ''}${r.data.note ? ` · ${esc(r.data.note)}` : ''}`, delBtn('log', r.id, c.id))).join('')}</ul>`
            : emptyLine(T('Durée, intensité, terrain : la charge de la semaine et les jours de repos. Les concours restent dans Titres.'));
        return sec('training', T('🏃 Séances d’entraînement'), body, btn(T('＋ Séance'), `data-sa3-training="${c.id}"`));
    };
    /* ── 🏅 14 · résultats détaillés des concours ── */
    DRAW.contest = c => {
        const rows = c.rows('contest'); if (!rows.length && !sporty(c.pet)) return '';
        const disc = [...new Set(rows.map(r => r.data.discipline || 'autre'))];
        const body = rows.length ? disc.map(dk => { const [dl, cols] = K.DISCIPLINES[dk] || K.DISCIPLINES.autre, rs = rows.filter(r => (r.data.discipline || 'autre') === dk), metric = cols[0], s = K.contestSeries(rs, metric);
            return `<h5>${esc(T(dl))}</h5><div class="sa3-tablewrap"><table class="sa3-table"><thead><tr><th>${esc(T('Date'))}</th><th>${esc(T('Épreuve'))}</th>${cols.map(k => `<th>${esc(T(K.CONTEST_COLS.find(x => x[0] === k)[1]))}</th>`).join('')}<th></th></tr></thead><tbody>${rs.slice(0, 8).map(r => `<tr><td>${esc(dFr(r.iso, false))}</td><td>${esc(r.data.event || '')}${r.data.place ? ` <small class="muted">${esc(r.data.place)}</small>` : ''}</td>${cols.map(k => `<td>${esc(r.data[k] ?? '')}</td>`).join('')}<td>${delBtn('log', r.id, c.id)}</td></tr>`).join('')}</tbody></table></div>${s.length > 1 ? lineSvg(s, T(K.CONTEST_COLS.find(x => x[0] === metric)[1])) : ''}`; }).join('')
            : emptyLine(T('Agility, obéissance, exposition, saut, dressage : épreuve, note, temps, fautes, classement. Une courbe montre la progression.'));
        return sec('contest', T('🏅 Résultats détaillés des concours'), body, btn(T('＋ Résultat'), `data-sa3-contest="${c.id}"`));
    };
    function lineSvg(s, label) {
        const W = 320, H = 70, vs = s.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), X = i => 10 + i * (W - 20) / Math.max(1, s.length - 1), Y = v => H - 10 - (hi === lo ? .5 : (v - lo) / (hi - lo)) * (H - 20);
        return `<svg class="sa3-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${s.map((p, i) => `${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/>${s.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3"><title>${esc(dFr(p.iso, false))} : ${esc(p.v)}</title></circle>`).join('')}<text x="10" y="10">${esc(label)}</text></svg>`;
    }
    FILL.sport = async (h, id) => { const c = await ctx(id); h.innerHTML = `<div class="sa3-grid">${['stay', 'training', 'contest'].filter(isOn).map(k => DRAW[k](c)).join('') || emptyLine(T('Rien à montrer pour cet animal.'))}</div>`; };

    /* ── 📖 16 · sa vie racontée ── */
    DRAW.story = c => {
        if (c.R.locked) return '';
        const draft = (c.docs.story || {}).text || '';
        return sec('story', T('📖 Sa vie racontée'), `${draft ? `<p class="sa3-excerpt">${esc(draft.slice(0, 220))}${draft.length > 220 ? '…' : ''}</p>` : emptyLine(T('Un texte écrit à partir des événements de sa fiche : son arrivée, ses déménagements, ses concours, ses portées. À reprendre à la main.'))}`,
            btn(draft ? T('✎ Reprendre le récit') : T('✍️ Écrire le premier jet'), `data-sa3-story="${c.id}"`, 'primary'));
    };
    /* ── 🗺 17 · carte de sa vie ── */
    DRAW.map = c => sec('map', T('🗺 Carte de sa vie'), `<div data-sa3-lifemap="${c.id}"><p class="muted">${window.LCNDA_UI.spinner(T('Chargement…'), {inline: true})}</p></div>`);
    /* ── 📸 18 · une photo par an ── */
    DRAW.yearphoto = c => sec('yearphoto', T('📸 Une photo par an'), `<div data-sa3-years="${c.id}"><p class="muted">${window.LCNDA_UI.spinner(T('Chargement…'), {inline: true})}</p></div>`, btn(T('✎ Choisir les photos'), `data-sa3-yearpick="${c.id}"`));
    /* ── 🕊 19 · sa dernière demeure (repliée, jamais montrée par défaut) ── */
    DRAW.resting = c => {
        if (c.R.locked) return '';
        const r = c.docs.resting || null; if (!r && !c.d.deceased) return '';
        const kind = r ? T((K.RESTING_KINDS.find(x => x[0] === r.kind) || ['', ''])[1]) : '';
        return `<details class="sa3-sec sa3-resting" data-sa3-sec="resting"><summary>🕊 ${esc(T('Sa dernière demeure'))}</summary>
            ${r ? `<p>${esc([kind, r.date ? dFr(toIso(r.date) || '', false) || r.date : '', r.place].filter(Boolean).join(' · '))}</p>${r.marker ? `<p class="muted">${esc(T('Urne ou plaque : {x}', {x: r.marker}))}</p>` : ''}${r.note ? `<p class="muted">${esc(r.note)}</p>` : ''}
                ${Number.isFinite(Number(r.lat)) && r.lat !== '' && r.lat !== null && ext.miniMap ? ext.miniMap([{lat: Number(r.lat), lon: Number(r.lon), label: r.place || T('Sa dernière demeure'), color: '#555'}], [], {height: 180, nb: true}) : ''}
                <p class="muted sa3-small">${esc(r.in_souvenir ? T('Montrée dans la page souvenir.') : T('Pas montrée dans la page souvenir.'))}</p>` : emptyLine(T('Crémation ou inhumation, le lieu, la date, l’urne ou la plaque. En plus du champ « Sépulture » de la fiche.'))}
            ${c.d.burial ? `<p class="muted sa3-small">${esc(T('Champ « Sépulture » de la fiche : {x}', {x: c.d.burial}))}</p>` : ''}
            ${RO() ? '' : `<p>${btn(r ? T('✎ Modifier') : T('＋ Noter'), `data-sa3-resting="${c.id}"`)}</p>`}</details>`;
    };
    FILL.memory = async (h, id) => {
        const c = await ctx(id); h.innerHTML = `<div class="sa3-grid">${['story', 'map', 'yearphoto', 'resting'].filter(isOn).map(k => DRAW[k](c)).join('') || emptyLine(T('Rien à montrer pour cet animal.'))}</div>`;
        const m = h.querySelector('[data-sa3-lifemap]'); if (m) run(drawLifeMap(m, id, c));
        const y = h.querySelector('[data-sa3-years]'); if (y) run(drawYears(y, id));
    };
    async function drawLifeMap(box, id, c) {
        const L = await get('life', {id}); const rest = c.docs.resting;
        const extra = rest && rest.in_souvenir && Number.isFinite(Number(rest.lat)) && rest.lat !== '' && rest.lat !== null ? [{kind: 'deces', date: rest.date || '', text: T('Sa dernière demeure'), place: rest.place || '', lat: Number(rest.lat), lon: Number(rest.lon)}] : [];
        const M = K.lifeMapPoints(L, extra);
        box._life = L; box._map = M;
        box.innerHTML = M.points.length ? `${ext.miniMap ? ext.miniMap(M.points, M.path, {height: 260, nb: true}) : ''}<ol class="sa3-legend">${M.points.map(p => `<li>${esc(p.label)}</li>`).join('')}</ol>${M.missing.length ? `<p class="muted sa3-small">${esc(T('Sans position connue : {x}', {x: [...new Set(M.missing)].join(', ')}))}</p>` : ''}<p>${layoutBtn(`data-sa3-map-layout="${id}"`)}</p>`
            : emptyLine(M.missing.length ? T('Les lieux de sa vie ne sont pas encore placés sur la carte : {x}', {x: [...new Set(M.missing)].join(', ')}) : T('Écris le lieu de ses événements (naissance, maisons, vacances, concours) : ils apparaîtront ici, dans l’ordre.'));
    }
    async function drawYears(box, id) {
        const Ph = await get('photos', {id}); const ys = K.yearPhotos(Ph.photos, Ph.chosen, {birth: Ph.birth_date, death: Ph.death_date, today: today()});
        box._ph = Ph; box._ys = ys;
        const shown = ys.filter(y => y.photo);
        box.innerHTML = shown.length ? `<div class="sa3-frise">${shown.map(y => `<figure><img src="${esc(mediaSrc(y.photo.thumbnail || y.photo.filename))}" alt="${esc(y.photo.title || '')}" loading="lazy"><figcaption>${y.year}</figcaption></figure>`).join('')}</div>
            <p class="sa3-row">${btn(T('🖨 Imprimer la frise'), `data-sa3-years-print="${id}"`)}${RO() || !ext.layoutKit?.openEditor ? '' : btn(T('📐 Mettre dans un livre'), `data-sa3-years-book="${id}"`)}</p><p class="muted sa3-small">${esc(T('{a} année(s) sur {b} ont leur photo. La frise est aussi dans la page souvenir.', {a: shown.length, b: ys.length}))}</p>`
            : emptyLine(Ph.photos.length ? T('Choisis sa photo de chaque année : une frise « il a grandi ».') : T('Ajoute des photos à sa fiche (bloc Médias) pour faire la frise.'));
    }

    /* ═════════ Les fenêtres ═════════ */
    async function visitDialog(pet, rowId) {
        const R = await load(pet, true), row = (R.log || []).find(r => r.id === rowId) || null, x = row?.data || {};
        const qs = (x.questions || []).map(q => q.q).join('\n');
        formDialog({title: T('🩺 Préparer la visite chez le vétérinaire'), intro: esc(T('Ce qui a changé depuis la dernière visite est ajouté tout seul à la page à emporter (poids, symptômes, traitements, vaccins à faire).')),
            fields: [{k: 'date', label: T('Date de la visite'), type: 'date', value: row?.iso || addDays(today(), 7), req: true}, {k: 'reason', label: T('Pourquoi'), value: x.reason || '', hint: T('contrôle, vaccin, il boite…')},
                {k: 'questions', label: T('Mes questions (une par ligne)'), type: 'textarea', rows: 5, value: qs, hint: T('Faut-il changer sa nourriture ?')}, {k: 'remind', label: T('⏰ Un rappel le jour de la visite'), type: 'check', value: row ? !!R.reminders?.[`vetvisit:${pet}`] : true}],
            onSubmit: async v => {
                const old = new Map((x.questions || []).map(q => [q.q, q.a])), questions = v.questions.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 40).map(q => ({q, a: old.get(q) || ''}));
                await saveLog(pet, 'visit', v.date, {reason: v.reason, questions, done: false}, row?.id || 0, v.remind ? {remind: T('Visite chez le vétérinaire : {n}', {n: (await petOf(pet)).title})} : {});
                if (!v.remind) await post('visit_remind', {pet_id: pet, due: ''});
                toast(T('Visite préparée.'), 'success');
            }});
    }
    async function visitAfter(pet, rowId) {
        const R = await load(pet, true), row = (R.log || []).find(r => r.id === rowId); if (!row) return;
        const qs = row.data.questions || [];
        formDialog({title: T('✓ Après la visite'), intro: esc(T('Note la réponse à chaque question, au même endroit.')),
            fields: [...qs.map((q, i) => ({k: 'a' + i, label: q.q, type: 'textarea', rows: 2, value: q.a || ''})), {k: 'note', label: T('Ce qu’a dit le vétérinaire'), type: 'textarea', rows: 3, value: row.data.note || ''}],
            submitLabel: T('✓ Visite faite'),
            onSubmit: async v => { await saveLog(pet, 'visit', row.iso, {...row.data, questions: qs.map((q, i) => ({q: q.q, a: v['a' + i] || ''})), note: v.note, done: true}, row.id); await post('visit_remind', {pet_id: pet, due: ''}); toast(T('Réponses notées.'), 'success'); }});
    }
    async function visitPrint(pet, rowId) {
        const S = await get('visit_sheet', {id: pet}), row = (S.visits || []).find(r => r.id === rowId) || (S.visits || [])[0], x = row?.data || {};
        const w = S.weights.filter(p => p.iso >= S.since), wl = S.weights[S.weights.length - 1], wf = w[0];
        const syms = S.symptoms.filter(r => r.kind === 'symptom' && K.symptomScore(r.data) > 0), on = K.symptomOnset(S.symptoms.filter(r => r.kind === 'symptom'), today());
        const vac = (S.vaccines || []).filter(v => toIso(v.next) && toIso(v.next) <= addDays(today(), 90));
        const body = `<h1>🩺 ${esc(S.title)}</h1><p class="muted">${esc(T('Visite du {d}', {d: dFr(row?.iso || today())}))}${x.reason ? ` · ${esc(x.reason)}` : ''} · ${esc(S.last_visit ? T('depuis la dernière visite ({d})', {d: dFr(S.last_visit, false)}) : T('depuis le {d}', {d: dFr(S.since, false)}))}</p>
            <h2>${esc(T('Ce qui a changé'))}</h2><ul>${wl ? `<li>${esc(T('Poids : {w} le {d}', {w: kgText(wl.g), d: dFr(wl.iso, false)}))}${wf && wf !== wl ? ` (${esc(T('{s} depuis le {d}', {s: (wl.g >= wf.g ? '+' : '−') + kgText(wl.g - wf.g), d: dFr(wf.iso, false)}))})` : ''}${S.target?.g ? ` · ${esc(T('poids visé : {w}', {w: kgText(S.target.g)}))}` : ''}</li>` : ''}
            ${on.start ? `<li>${esc(T('Symptômes depuis le {d}', {d: dFr(on.start, false)}))}</li>` : ''}${syms.slice(-10).map(r => `<li>${esc(dFr(r.iso, false))} : ${esc(K.SYMPTOMS.map(([k, l, o]) => { const z = o.find(q => q[0] === String(r.data[k] ?? '')); return z && z[2] ? `${T(l)} ${T(z[1]).toLowerCase()}` : ''; }).filter(Boolean).join(', '))}${r.data.note ? ` (${esc(r.data.note)})` : ''}</li>`).join('')}
            ${S.symptoms.filter(r => r.kind === 'litter' && r.data.type === 'accident').length ? `<li>${esc(T('{n} accident(s) de propreté', {n: S.symptoms.filter(r => r.kind === 'litter' && r.data.type === 'accident').length}))}</li>` : ''}
            ${S.courses.map(cr => `<li>💊 ${esc(cr.name || T('Traitement'))} ${esc(T('depuis le {d}', {d: dFr(cr.iso, false)}))}</li>`).join('')}
            ${vac.map(v => `<li>💉 ${esc(T('À faire : {v} ({d})', {v: v.vaccine, d: dFr(toIso(v.next), false)}))}</li>`).join('')}${S.allergies ? `<li>⚠️ ${esc(T('Allergies : {x}', {x: S.allergies}))}</li>` : ''}</ul>
            <h2>${esc(T('Mes questions'))}</h2>${(x.questions || []).length ? (x.questions || []).map(q => `<p><b>${esc(q.q)}</b></p><div class="ans">${esc(q.a || '')}</div>`).join('') : `<p>${esc(T('Aucune question écrite.'))}</p>`}
            <h2>${esc(T('Notes'))}</h2><div class="ans"></div><div class="ans"></div>`;
        printDoc(T('Visite de {n}', {n: S.title}), body);
    }
    function symptomDialog(pet) {
        formDialog({title: T('🌡 Les symptômes d’aujourd’hui'), intro: esc(T('Tout est sur « normal » : change seulement ce qui ne va pas.')),
            fields: [{k: 'date', label: T('Date'), type: 'date', value: today(), req: true}, ...K.SYMPTOMS.map(([k, l, o]) => ({k, label: T(l), type: 'radios', opts: o.map(([v, ol]) => [v, T(ol)]), value: o[0][0], wide: false})), {k: 'note', label: T('Une note'), type: 'textarea', rows: 2, value: ''}],
            onSubmit: async v => { const data = {}; K.SYMPTOMS.forEach(([k]) => { data[k] = v[k]; }); data.note = v.note; await saveLog(pet, 'symptom', v.date, data); toast(T('Noté.'), 'success'); }});
    }
    async function targetDialog(pet) {
        const R = await load(pet, true), t = R.docs?.target || {};
        formDialog({title: T('🎯 Poids visé'), intro: esc(T('Le poids que le vétérinaire t’a donné. L’app ne propose aucun chiffre.')),
            fields: [{k: 'kg', label: T('Poids visé'), type: 'number', unit: 'kg', min: 0, step: '0.01', value: t.g ? String(t.g / 1000) : '', hint: T('donné par le vétérinaire')}, {k: 'by', label: T('Donné par'), value: t.by || T('le vétérinaire')}, {k: 'date', label: T('Le'), type: 'date', value: t.date || today()}],
            after: t.g ? `<p>${btn(T('🗑 Enlever le poids visé'), 'data-sa3-target-clear')}</p>` : '',
            onOpen: dlg => dlg.querySelector('[data-sa3-target-clear]')?.addEventListener('click', async () => { const r = await post('doc_save', {pet_id: pet, kind: 'target', clear: 1}); dlg.close(); refresh(pet); undo(T('Poids visé enlevé.'), async () => { await post('doc_save', {pet_id: pet, kind: 'target', data: r.before || {}}); refresh(pet); }); }),
            onSubmit: async v => { const kg = K.num(v.kg); if (!(kg > 0)) { toast(T('Donne le poids visé (celui du vétérinaire).'), 'error'); return false; } const r = await post('doc_save', {pet_id: pet, kind: 'target', data: {g: Math.round(kg * 1000), by: v.by, date: v.date}}); refresh(pet); undo(T('Poids visé enregistré.'), async () => { await post('doc_save', r.before ? {pet_id: pet, kind: 'target', data: r.before} : {pet_id: pet, kind: 'target', clear: 1}); refresh(pet); }); }});
    }
    function litterDialog(pet, type) {
        formDialog({title: type === 'accident' ? T('💧 Un accident') : T('🧻 Changement de litière'),
            fields: [{k: 'date', label: T('Date'), type: 'date', value: today(), req: true}, {k: 'qty', label: type === 'accident' ? T('Combien de fois') : T('Quantité (boules, passages…)'), type: 'number', min: 0, value: type === 'accident' ? '1' : ''}, {k: 'note', label: T('Une note'), value: ''}],
            onSubmit: async v => { await saveLog(pet, 'litter', v.date, {type, qty: K.num(v.qty), note: v.note}); toast(T('Noté.'), 'success'); }});
    }
    function behaviorDialog(pet) {
        formDialog({title: T('🧠 Comportement'), fields: [{k: 'date', label: T('Date'), type: 'date', value: today(), req: true}, {k: 'trigger', label: T('Ce qui l’a déclenché'), type: 'select', opts: TRIGGERS.map(([k, l]) => [k, T(l)]), value: 'storm'}, {k: 'what', label: T('Précise (si « Autre »)'), value: ''},
            {k: 'level', label: T('Sa réaction'), type: 'radios', opts: [['0', T('😌 calme')], ['1', T('😟 un peu')], ['2', T('😨 fort')], ['3', T('😱 panique')]], value: '1'}, {k: 'reaction', label: T('Ce qu’il a fait'), value: '', hint: T('tremble, se cache, aboie…')}, {k: 'helped', label: T('Ce qui l’a aidé'), value: ''}],
            onSubmit: async v => { await saveLog(pet, 'behavior', v.date, {trigger: v.trigger, what: v.what, level: Number(v.level) || 0, reaction: v.reaction, helped: v.helped}); toast(T('Noté.'), 'success'); }});
    }
    async function insuranceDialog(pet, fromText = false) {
        const R = await load(pet, true), p0 = await petOf(pet), ct = R.docs?.insurance || {};
        const m = c => (c ? String(c / 100).replace('.', ',') : '');
        formDialog({title: T('🛡 Contrat d’assurance santé'), intro: fromText ? esc(T('Repris de « {v} » : complète. Le champ de la fiche reste tel quel.', {v: p0.data?.insurance || ''})) : '',
            fields: [{k: 'insurer', label: T('Assureur'), value: ct.insurer || (fromText ? p0.data?.insurance || '' : ''), req: true}, {k: 'number', label: T('N° de contrat'), value: ct.number || ''}, {k: 'start', label: T('Début du contrat (date anniversaire)'), type: 'date', value: ct.start || ''},
                {k: 'ceiling', label: T('Plafond par an'), type: 'number', unit: '€', min: 0, value: m(ct.ceiling_cents)}, {k: 'deductible', label: T('Franchise par an'), type: 'number', unit: '€', min: 0, value: m(ct.deductible_cents)}, {k: 'rate', label: T('Taux de remboursement'), type: 'number', unit: '%', min: 0, max: 100, value: ct.rate ?? ''},
                {k: 'premium', label: T('Cotisation par mois'), type: 'number', unit: '€', min: 0, value: m(ct.premium_cents)}, {k: 'note', label: T('Ce qui n’est pas couvert'), type: 'textarea', rows: 2, value: ct.note || ''}],
            onSubmit: async v => { const r = await post('doc_save', {pet_id: pet, kind: 'insurance', data: {insurer: v.insurer, number: v.number, start: v.start, ceiling_cents: cents(v.ceiling), deductible_cents: cents(v.deductible), rate: K.num(v.rate), premium_cents: cents(v.premium), note: v.note}}); refresh(pet); undo(T('Contrat enregistré.'), async () => { await post('doc_save', r.before ? {pet_id: pet, kind: 'insurance', data: r.before} : {pet_id: pet, kind: 'insurance', clear: 1}); refresh(pet); }); }});
    }
    async function claimDialog(pet, rowId) {
        const R = await load(pet, true), row = (R.log || []).find(r => r.id === rowId) || null, x = row?.data || {};
        formDialog({title: T('🛡 Demande de remboursement'), fields: [{k: 'date', label: T('Date des soins'), type: 'date', value: row?.iso || today(), req: true}, {k: 'label', label: T('Soins'), value: x.label || '', hint: T('consultation, analyses…')},
            {k: 'amount', label: T('Frais payés'), type: 'number', unit: '€', min: 0, value: x.amount_cents != null ? String(x.amount_cents / 100).replace('.', ',') : '', req: true},
            {k: 'state', label: T('Où en est-elle ?'), type: 'radios', opts: [['todo', T('À envoyer')], ['sent', T('Envoyée')], ['paid', T('Payée')], ['refused', T('Refusée')]], value: x.state || 'todo'},
            {k: 'sent', label: T('Envoyée le'), type: 'date', value: x.sent || ''}, {k: 'paid', label: T('Montant remboursé'), type: 'number', unit: '€', min: 0, value: x.paid_cents != null ? String(x.paid_cents / 100).replace('.', ',') : ''}],
            onSubmit: async v => { const a = cents(v.amount); if (a === null) { toast(T('Donne le montant des frais.'), 'error'); return false; } await saveLog(pet, 'claim', v.date, {label: v.label, amount_cents: a, state: v.state, sent: v.sent, paid_cents: cents(v.paid)}, row?.id || 0); toast(T('Demande notée.'), 'success'); }});
    }
    async function paperToggle(pet, k, on) {
        const R = await load(pet, true), d0 = R.docs?.papers || {}, items = {...(d0.items || {})}; items[k] = {...(items[k] || {}), have: on};
        const r = await post('doc_save', {pet_id: pet, kind: 'papers', data: {items}}); refresh(pet);
        undo(on ? T('Papier coché.') : T('Papier décoché.'), async () => { await post('doc_save', r.before ? {pet_id: pet, kind: 'papers', data: r.before} : {pet_id: pet, kind: 'papers', clear: 1}); refresh(pet); });
    }
    async function paperScan(pet, k) {
        const Pk = P(); if (!Pk?.openMediaPicker) return toast(T('Les médias ne sont pas disponibles ici.'), 'error');
        const res = await Pk.openMediaPicker({types: ['image', 'document'], multiple: true, title: T('📎 Joindre le scan')}); if (!res) return;
        const R = await load(pet, true), d0 = R.docs?.papers || {}, items = {...(d0.items || {})}, cur = items[k] || {};
        items[k] = {...cur, have: true, media: [...new Set([...(cur.media || []), ...(Array.isArray(res) ? res : [res]).map(x => Number(x.id)).filter(Boolean)])]};
        const r = await post('doc_save', {pet_id: pet, kind: 'papers', data: {items}}); refresh(pet);
        undo(T('Scan joint.'), async () => { await post('doc_save', r.before ? {pet_id: pet, kind: 'papers', data: r.before} : {pet_id: pet, kind: 'papers', clear: 1}); refresh(pet); });
    }
    async function stayDialog(pet, rowId) {
        const R = await load(pet, true), row = (R.log || []).find(r => r.id === rowId) || null, x = row?.data || {};
        formDialog({title: T('🏨 Séjour en pension'), fields: [{k: 'date', label: T('Arrivée'), type: 'date', value: row?.iso || today(), req: true}, {k: 'end', label: T('Départ'), type: 'date', value: x.end || ''}, {k: 'place', label: T('Lieu'), value: x.place || '', hint: T('la pension, la famille…')},
            {k: 'cost', label: T('Coût'), type: 'number', unit: '€', min: 0, value: x.cost_cents != null ? String(x.cost_cents / 100).replace('.', ',') : ''}, {k: 'note', label: T('Un mot sur le séjour'), type: 'textarea', rows: 2, value: x.note || ''},
            ...(row ? [] : [{k: 'expense', label: T('💶 Mettre aussi le coût dans les dépenses'), type: 'check', value: false}])],
            onSubmit: async v => {
                const c0 = cents(v.cost); await saveLog(pet, 'stay', v.date, {end: v.end, place: v.place, cost_cents: c0, note: v.note}, row?.id || 0);
                if (v.expense && c0) await api('suivi_write', {}, {method: 'POST', body: {op: 'expense_save', pet_id: pet, date: v.date, amount: String(c0 / 100), category: 'other', note: T('Pension : {p}', {p: v.place || ''})}});
                toast(T('Séjour noté.'), 'success');
            }});
    }
    function trainingDialog(pet) {
        formDialog({title: T('🏃 Séance d’entraînement'), fields: [{k: 'date', label: T('Date'), type: 'date', value: today(), req: true}, {k: 'minutes', label: T('Durée'), type: 'number', unit: 'min', min: 1, value: '30', req: true},
            {k: 'intensity', label: T('Intensité'), type: 'radios', opts: [['1', T('1 · très douce')], ['2', T('2 · douce')], ['3', T('3 · moyenne')], ['4', T('4 · forte')], ['5', T('5 · très forte')]], value: '3'}, {k: 'ground', label: T('Terrain', {ctx: 'ground'}), value: '', hint: T('carrière, herbe, forêt…')}, {k: 'note', label: T('Une note'), value: ''}],
            onSubmit: async v => { const m = Math.round(K.num(v.minutes) || 0); if (m <= 0) { toast(T('Donne la durée de la séance (en minutes).'), 'error'); return false; } await saveLog(pet, 'training', v.date, {minutes: m, intensity: Number(v.intensity) || 1, ground: v.ground, note: v.note}); toast(T('Séance notée.'), 'success'); }});
    }
    function contestDialog(pet, disc0 = '', typed = {}) { // typed : ce qui était déjà tapé quand la discipline change (la fenêtre se rouvre avec ses colonnes)
        const first = disc0 || 'agility', cols = (K.DISCIPLINES[first] || K.DISCIPLINES.autre)[1];
        return formDialog({title: T('🏅 Résultat de concours'), intro: esc(T('Chaque discipline a son barème : seules ses colonnes sont demandées.')),
            fields: [{k: 'discipline', label: T('Discipline'), type: 'select', opts: Object.entries(K.DISCIPLINES).map(([k, [l]]) => [k, T(l)]), value: first}, {k: 'date', label: T('Date'), type: 'date', value: typed.date || today(), req: true}, {k: 'event', label: T('Épreuve'), value: typed.event || ''}, {k: 'place', label: T('Lieu'), value: typed.place || ''},
                ...K.CONTEST_COLS.filter(([k]) => cols.includes(k)).map(([k, l]) => ({k, label: T(l), type: 'number', min: 0, value: typed[k] ?? ''}))],
            onOpen: dlg => dlg.querySelector('[name="discipline"]')?.addEventListener('change', e => { const all = {...typed, ...Object.fromEntries(new FormData(dlg.querySelector('form')))}; dlg.close(); const next = contestDialog(pet, e.target.value, all); if (next && Object.entries(all).some(([k, v]) => !['discipline', 'date'].includes(k) && String(v).trim())) next.dataset.dirty = '1'; }),
            onSubmit: async v => { const data = {discipline: v.discipline, event: v.event, place: v.place}; K.CONTEST_COLS.forEach(([k]) => { if (v[k] !== undefined && v[k] !== '') data[k] = K.num(v[k]); }); await saveLog(pet, 'contest', v.date, data); toast(T('Résultat noté.'), 'success'); }});
    }
    async function storyDialog(pet) {
        const [R, L, p0] = await Promise.all([load(pet, true), get('life', {id: pet}), petOf(pet)]), draft = (R.docs?.story || {}).text || '';
        const fresh = K.lifeStory(L, T);
        ext.openDialog({eyebrow: T('📖 SA VIE RACONTÉE'), title: L.title, wide: true, submitLabel: T('💾 Garder le brouillon'),
            body: `<p class="muted">${esc(T('Un premier jet écrit à partir de sa fiche. Reprends-le à la main, puis envoie-le vers son histoire (page souvenir) ou un livre.'))}</p>
                <textarea name="text" rows="12" class="sa3-story" maxlength="20000">${esc(draft || fresh)}</textarea>
                <p class="sa3-row">${btn(T('↺ Repartir de la fiche'), 'data-sa3-story-fresh')}${btn(T('➜ Mettre dans son histoire (page souvenir)'), 'data-sa3-story-to-pet', 'primary')}${ext.layoutKit?.openEditor ? btn(T('📐 Mettre dans un livre'), 'data-sa3-story-book') : ''}</p>`,
            onOpen: dlg => dlg.addEventListener('click', async e => {
                const ta = dlg.querySelector('[name="text"]');
                if (e.target.closest('[data-sa3-story-fresh]')) { const before = ta.value; ta.value = fresh; undo(T('Texte remplacé par celui de la fiche.'), () => { ta.value = before; }); }
                if (e.target.closest('[data-sa3-story-to-pet]')) { e.preventDefault(); await run(storyToPet(pet, ta.value)); }
                if (e.target.closest('[data-sa3-story-book]')) { e.preventDefault(); dlg.close(); textToBook(T('La vie de {n}', {n: p0.title}), ta.value); }
            }),
            onSubmit: async form => { const r = await post('doc_save', {pet_id: pet, kind: 'story', data: {text: form.elements.text.value}}); refresh(pet); undo(T('Brouillon gardé.'), async () => { await post('doc_save', r.before ? {pet_id: pet, kind: 'story', data: r.before} : {pet_id: pet, kind: 'story', clear: 1}); refresh(pet); }); }});
    }
    async function storyToPet(pet, text) {
        const p0 = await api('pet', {id: pet}), data = JSON.parse(JSON.stringify(p0.data || {})), before = data.story || '';
        data.story = before.trim() ? `${before.trim()}\n\n${text.trim()}` : text.trim();
        await api('save_pet', {}, {method: 'POST', body: {id: pet, data}}); petCache.delete(pet);
        undo(T('Ajouté à son histoire.'), async () => { const p1 = await api('pet', {id: pet}), d1 = JSON.parse(JSON.stringify(p1.data || {})); d1.story = before; await api('save_pet', {}, {method: 'POST', body: {id: pet, data: d1}}); petCache.delete(pet); });
    }
    /** 📐 un texte dans un nouveau livre de l'atelier de mise en page (titre, paragraphes) */
    function textToBook(title, text, photos = []) {
        const Kt = ext.layoutKit; if (!Kt?.openEditor) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const th = (Kt.THEMES || [])[0], doc = Kt.themeDoc(th, ''); doc.title = title; doc.pages = [];
            const pg = {id: Kt.nid('p'), master: 'A', items: []}; doc.pages.push(pg);
            const b = Kt.box(doc, 0);
            pg.items.push(Kt.textItem({x: b.x, y: b.y, w: b.w, h: 16, html: `<p data-ps="ps-chapter">${esc(title)}</p>`, name: T('Titre')}));
            let y0 = b.y + 20;
            if (photos.length) { const n = Math.min(4, photos.length), w = (b.w - (n - 1) * 3) / n; photos.slice(0, n).forEach((p, i) => pg.items.push(Kt.shapeItem('frame', {x: b.x + i * (w + 3), y: y0, w, h: w, src: mediaSrc(p.photo.filename), srcName: String(p.year), mediaId: p.photo.id, fit: 'fill', fill: 'none', stroke: {c: 'none', w: 0}, name: String(p.year)}))); y0 += w + 4; }
            pg.flowTop = y0;
            const paras = String(text || '').split(/\n+/).map(s => s.trim()).filter(Boolean).map(s => ({ps: 'ps-body', text: s}));
            Kt.flow(doc, paras.length ? paras : [{ps: 'ps-body', text: title}], {first: pg});
            Kt.openEditor({id: 0, name: String(title).slice(0, 160), doc});
            toast(T('Posé dans le livre : vérifie, puis enregistre-le.'));
        } catch (e) { toast(e.message || String(e), 'error'); }
    }
    function mapLayout(box) {
        const M = box._map, L = box._life; if (!M?.points.length || !ext.suiviPlus?.toLayout) return;
        const lat = M.points.map(p => p.lat), lon = M.points.map(p => p.lon), la0 = Math.min(...lat), la1 = Math.max(...lat), lo0 = Math.min(...lon), lo1 = Math.max(...lon);
        const W = 520, H = 320, mapH = 220, X = v => 40 + (lo1 === lo0 ? .5 : (v - lo0) / (lo1 - lo0)) * (W - 80), Y = v => 30 + (la1 === la0 ? .5 : (la1 - v) / (la1 - la0)) * (mapH - 50);
        const inner = `<rect x="10" y="10" width="${W - 20}" height="${mapH - 10}" fill="#eef3ff" stroke="#111" stroke-width="2"/><polyline fill="none" stroke="#055dff" stroke-width="2" stroke-dasharray="6 4" points="${M.points.map(p => `${X(p.lon).toFixed(1)},${Y(p.lat).toFixed(1)}`).join(' ')}"/>
            ${M.points.map(p => `<g transform="translate(${X(p.lon).toFixed(1)} ${Y(p.lat).toFixed(1)})"><circle r="11" fill="#055dff" stroke="#fff" stroke-width="2"/><text text-anchor="middle" dy="4" font-size="11" font-weight="700" fill="#fff">${esc(p.n)}</text></g>`).join('')}
            ${M.points.slice(0, 8).map((p, i) => `<text x="16" y="${mapH + 18 + i * 12}" font-size="11">${esc(p.n)}. ${esc(p.label.slice(0, 80))}</text>`).join('')}`;
        run(ext.suiviPlus.toLayout(svgDoc(inner, W, H), T('La carte de la vie de {n}', {n: L.title}), T('Les lieux de sa vie, dans l’ordre.')));
    }
    async function yearPick(pet) {
        const Ph = await get('photos', {id: pet}), ys = K.yearPhotos(Ph.photos, Ph.chosen, {birth: Ph.birth_date, death: Ph.death_date, today: today()});
        if (!Ph.photos.length) return toast(T('Ajoute des photos à sa fiche (bloc Médias) pour faire la frise.'));
        const opts = [['', T('— aucune —')], ...Ph.photos.map(p => [String(p.id), `${p.title || p.filename}${p.year ? ` (${p.year})` : ''}`])];
        const rows = ys.length ? ys : [...new Set(Ph.photos.map(p => p.year).filter(Boolean))].sort().map(y => ({year: y, photo: null}));
        if (!rows.length) return toast(T('Donne sa date de naissance (ou une date à ses photos) pour faire la frise.'));
        formDialog({title: T('📸 Une photo par an'), intro: esc(T('Pour chaque année, sa photo.')), fields: rows.map(y => ({k: 'y' + y.year, label: String(y.year), type: 'select', opts, value: Ph.chosen[y.year] ? String(Ph.chosen[y.year]) : y.photo ? String(y.photo.id) : ''})),
            onSubmit: async v => { const years = {}; rows.forEach(y => { const id = Number(v['y' + y.year]) || 0; if (id) years[y.year] = id; }); const r = await post('doc_save', {pet_id: pet, kind: 'yearphotos', data: {years}}); refresh(pet); undo(T('Photos choisies.'), async () => { await post('doc_save', r.before ? {pet_id: pet, kind: 'yearphotos', data: r.before} : {pet_id: pet, kind: 'yearphotos', clear: 1}); refresh(pet); }); }});
    }
    const friseHtml = (ys, title) => `<h1>📸 ${esc(title)}</h1><div class="frise">${ys.filter(y => y.photo).map(y => `<figure><img src="${esc(mediaSrc(y.photo.filename))}" alt=""><figcaption>${y.year}</figcaption></figure>`).join('')}</div>`;
    async function restingDialog(pet) {
        const R = await load(pet, true), r = R.docs?.resting || {};
        formDialog({title: T('🕊 Sa dernière demeure'), fields: [{k: 'kind', label: T('Crémation ou inhumation'), type: 'radios', opts: K.RESTING_KINDS.map(([k, l]) => [k, T(l)]), value: r.kind || 'cremation'}, {k: 'date', label: T('Date'), type: 'date', value: toIso(r.date) || ''},
            {k: 'place', label: T('Lieu'), value: r.place || '', hint: T('cimetière animalier, jardin, crématorium…')}, {k: 'lat', label: T('Latitude (point sur la carte)'), type: 'number', step: 'any', value: r.lat ?? ''}, {k: 'lon', label: T('Longitude'), type: 'number', step: 'any', value: r.lon ?? ''},
            {k: 'marker', label: T('Urne ou plaque'), value: r.marker || ''}, {k: 'note', label: T('Une note'), type: 'textarea', rows: 2, value: r.note || ''}, {k: 'in_souvenir', label: T('Montrer dans la page souvenir'), type: 'check', value: !!r.in_souvenir}],
            intro: esc(T('Sans latitude ni longitude, l’app cherche le lieu dans tes lieux.')),
            onSubmit: async v => { const lat = K.num(v.lat), lon = K.num(v.lon); const res = await post('doc_save', {pet_id: pet, kind: 'resting', data: {kind: v.kind, date: v.date, place: v.place, lat, lon: lat === null ? null : lon, marker: v.marker, note: v.note, in_souvenir: v.in_souvenir}}); refresh(pet); undo(T('Enregistré.'), async () => { await post('doc_save', res.before ? {pet_id: pet, kind: 'resting', data: res.before} : {pet_id: pet, kind: 'resting', clear: 1}); refresh(pet); }); }});
    }

    /* ═════════ 🐶 15 · le dossier du petit (bouton sur chaque petit de la portée) ═════════ */
    async function pupKitDialog(mother, careId, kidId) {
        const S = await get('pupkit', {id: mother, care_id: careId, kid_id: kidId}), m = K.pupKitModel(S, S.kit || {});
        formDialog({title: T('🐶 Dossier de {n}', {n: m.name || T('Petit', {ctx: 'young-one'})}), wide: true, submitLabel: T('🖨 Imprimer le dossier'),
            intro: `${esc(T('Prêt à remettre : identification, vaccins, alimentation, conseils, pedigree. Relis-le avant de le donner.'))} <b>${esc(T('Le nom de la nouvelle famille n’y est jamais.'))}</b>`,
            fields: [{k: 'food', label: T('🍽 Alimentation'), type: 'textarea', rows: 3, value: m.food}, {k: 'advice', label: T('💡 Conseils'), type: 'textarea', rows: 4, value: m.advice, hint: T('les premiers jours, la propreté, les jeux…')}, {k: 'next', label: T('📅 À faire ensuite'), type: 'textarea', rows: 2, value: m.next, hint: T('rappel de vaccin, vermifuge…')}],
            onSubmit: async v => {
                await post('doc_save', {pet_id: mother, kind: S.key, data: {food: v.food, advice: v.advice, next: v.next}});
                const md = K.pupKitModel(S, v), row = (k, x) => (x ? `<tr><th>${esc(k)}</th><td>${esc(x)}</td></tr>` : '');
                printDoc(T('Dossier de {n}', {n: md.name || T('Petit', {ctx: 'young-one'})}), `<h1>🐶 ${esc(md.name || T('Petit', {ctx: 'young-one'}))}</h1><p class="muted">${esc([md.species && (ext.speciesLabel?.(md.species) || md.species), md.breed, md.sex === 'M' ? '♂' : md.sex === 'F' ? '♀' : '', md.color, md.birth && T('né(e) le {d}', {d: md.birth})].filter(Boolean).join(' · '))}</p>
                    <h2>${esc(T('Identification'))}</h2><table>${row(T('Puce'), md.ident.microchip)}${row(T('Tatouage'), md.ident.tattoo)}${row(T('Passeport'), md.ident.passport)}${row(T('Livre des origines'), md.ident.registry)}</table>${!md.ident.microchip && !md.ident.tattoo ? `<p class="muted">${esc(T('À compléter : l’identification.'))}</p>` : ''}
                    <h2>${esc(T('Vaccins et soins'))}</h2>${md.vaccines.length ? `<ul>${md.vaccines.map(x => `<li>${esc(x.date)} : ${esc(x.what)}${x.next ? ` · ${esc(T('rappel le {d}', {d: x.next}))}` : ''}</li>`).join('')}</ul>` : `<p>${esc(T('Aucun vaccin noté.'))}</p>`}${md.weight ? `<p>${esc(T('Dernier poids : {w} le {d}', {w: kgText(md.weight.g), d: md.weight.date}))}</p>` : ''}${md.weaned ? `<p>${esc(T('Sevré le {d}', {d: md.weaned}))}</p>` : ''}
                    <h2>${esc(T('Alimentation'))}</h2><p>${esc(md.food).replace(/\n/g, '<br>')}</p><h2>${esc(T('Conseils'))}</h2><p>${esc(md.advice).replace(/\n/g, '<br>')}</p>${md.next ? `<h2>${esc(T('À faire ensuite'))}</h2><p>${esc(md.next).replace(/\n/g, '<br>')}</p>` : ''}
                    <h2>${esc(T('Pedigree'))}</h2><table>${row(T('Mère'), [md.mother, md.motherReg].filter(Boolean).join(' · '))}${row(T('Père'), md.sire)}${row(T('Affixe'), md.affix)}</table>`);
            }});
    }

    /* ═════════ 🏠 Les outils de la maison (Suivi → « 🏠 Maison ▾ ») ═════════ */
    let toolBox = null;
    const refreshTools = () => { if (toolBox?.isConnected && toolBox._draw) run(toolBox._draw()); };
    function toolDialog(title, draw) {
        const dlg = ext.openDialog({eyebrow: T('🏠 MAISON'), title, wide: true, submitLabel: T('Fermer'), onSubmit: () => true, body: '<div class="sa3-tool" data-sa3-toolbox></div>'});
        const box = dlg.querySelector('[data-sa3-toolbox]'); toolBox = box; box._draw = () => draw(box, dlg); run(box._draw()); return dlg;
    }
    const petNames = (ids, pets) => (ids || []).map(id => pets?.[id]?.title).filter(Boolean).join(', ');
    /* 💊 5 · la pharmacie */
    function pharmacyDialog() {
        return toolDialog(T('💊 Pharmacie de la maison'), async box => {
            const D = await get('pharmacy'); if (D.locked) { box.innerHTML = emptyLine(T('Gardé seulement sur l’ordinateur du propriétaire.')); return; }
            const t = today(), pd = prefs().pharmaDays;
            box.innerHTML = `<p class="sa3-row">${btn(T('＋ Médicament'), 'data-sa3-pharma-new', 'primary')}</p>${D.items.length ? `<ul class="sa3-list">${D.items.map(x => { const st = K.pharmaState(x, t, pd); return li(x.expiry ? dFr(x.expiry, false) : T('sans date'), `💊 <b>${esc(x.name)}</b>${x.qty ? ` · ${esc(x.qty)}` : ''} · <small>${esc(x.pet_ids.length ? petNames(x.pet_ids, D.pets) : T('pour tous'))}</small> ${st === 'expired' ? `<span class="sa3-badge is-late">${esc(T('périmé'))}</span>` : st === 'soon' ? `<span class="sa3-badge is-soon">${esc(T('bientôt périmé'))}</span>` : ''}${D.reminders?.['pharma:' + x.id] ? ` <span class="sa3-badge is-ok">${esc(T('🔔 dans ⏰ Rappels'))}</span>` : ''}`, `${editBtn(`data-sa3-pharma-edit="${x.id}"`)}${delBtn('pharma', x.id, 0)}`); }).join('')}</ul>` : emptyLine(T('Les médicaments en réserve, leur date de péremption et l’animal concerné. Rappel un mois avant la date.'))}`;
            box._items = D.items;
        });
    }
    function pharmaEdit(x) {
        formDialog({title: x ? T('✎ Médicament') : T('＋ Médicament'), fields: [{k: 'name', label: T('Nom'), value: x?.name || '', req: true}, {k: 'qty', label: T('Quantité'), value: x?.qty || '', hint: T('1 boîte, 3 pipettes…')}, {k: 'expiry', label: T('Péremption'), type: 'date', value: x?.expiry || ''},
            {k: 'pet_ids', label: T('Pour (vide = pour tous)'), type: 'pets', value: x?.pet_ids || []}, {k: 'note', label: T('Une note'), value: x?.note || ''}],
            intro: esc(T('Un rappel arrive dans ⏰ Rappels {n} jours avant la date.', {n: prefs().pharmaDays})),
            onSubmit: async v => { await post('pharma_save', {...v, id: x?.id || 0, remind_days: prefs().pharmaDays, remind_title: T('Médicament bientôt périmé : {n}', {n: v.name})}); refreshTools(); cache.clear(); queueFillAll(); toast(T('Enregistré.'), 'success'); }});
    }
    const queueFillAll = () => { document.querySelectorAll('[data-sa3-fill]').forEach(h => h.removeAttribute('data-sa3-done')); queueFill(); };
    /* 🧑‍⚕️ 10 · le carnet des professionnels */
    function prosDialog() {
        return toolDialog(T('🧑‍⚕️ Carnet des professionnels'), async box => {
            const D = await get('pros'); if (D.locked) { box.innerHTML = emptyLine(T('Gardé seulement sur l’ordinateur du propriétaire.')); return; }
            box.innerHTML = `<p class="muted">🔒 ${esc(T('Gardé seulement sur cet ordinateur : jamais partagé, exporté ni montré en consultation.'))}</p><p class="sa3-row">${btn(T('＋ Professionnel'), 'data-sa3-pro-new', 'primary')}</p>
                ${D.candidates.length ? `<div class="sa3-notice"><span>${esc(T('{n} fiche(s) ont un vétérinaire écrit à la main (ex. « {v} »). Les champs restent tels quels.', {n: D.candidates.length, v: D.candidates[0].vet}))}</span>${btn(T('➜ Les reprendre dans le carnet'), 'data-sa3-pro-import="0"', 'primary')}</div>` : ''}
                ${D.items.length ? `<ul class="sa3-list">${D.items.map(p => li(roleLabel(p.role), `<b>${esc(p.name)}</b>${p.phone ? ` · ${esc(p.phone)}` : ''}${p.email ? ` · ${esc(p.email)}` : ''}${p.address ? `<br><small class="muted">${esc(p.address)}</small>` : ''}<br><small>🐾 ${esc(petNames(p.pet_ids, D.pets) || T('aucun animal relié'))}</small>`, `${editBtn(`data-sa3-pro="${p.id}"`)}${delBtn('pro', p.id, 0)}`)).join('')}</ul>` : emptyLine(T('Le vétérinaire, le toiletteur, la pension, le maréchal-ferrant, l’éducateur : une seule fois, reliés à plusieurs animaux.'))}`;
        });
    }
    async function proEdit(id, petId = 0) {
        const D = await get('pros'), x = D.items?.find(p => p.id === id) || null;
        formDialog({title: x ? T('✎ Professionnel') : T('＋ Professionnel'), fields: [{k: 'role', label: T('Métier'), type: 'select', opts: ROLES.map(([k, l]) => [k, T(l)]), value: x?.role || 'vet'}, {k: 'name', label: T('Nom ou cabinet'), value: x?.name || '', req: true}, {k: 'phone', label: T('Téléphone'), type: 'tel', value: x?.phone || ''},
            {k: 'email', label: T('Courriel'), type: 'email', value: x?.email || ''}, {k: 'address', label: T('Adresse'), value: x?.address || ''}, {k: 'pet_ids', label: T('Les animaux qu’il suit'), type: 'pets', value: x?.pet_ids || (petId ? [petId] : [])}, {k: 'note', label: T('Une note'), value: x?.note || ''}],
            onSubmit: async v => { await post('pro_save', {...v, id: x?.id || 0}); refreshTools(); cache.clear(); queueFillAll(); toast(T('Enregistré.'), 'success'); }});
    }
    async function proPick(pet) {
        const D = await get('pros'); if (!D.items?.length) return proEdit(0, pet);
        UI().menuAt?.(document.querySelector(`[data-sa3-pro-pick="${pet}"]`), [...D.items.filter(p => !p.pet_ids.includes(pet)).map(p => ({icon: '🔗', label: `${roleLabel(p.role)} · ${p.name}`, run: () => run(post('pro_link', {pro_id: p.id, pet_id: pet}).then(() => { refresh(pet); undo(T('Relié.'), async () => { await post('pro_unlink', {pro_id: p.id, pet_id: pet}); refresh(pet); }); }))})),
            {icon: '＋', label: T('Nouveau professionnel'), run: () => run(proEdit(0, pet))}], {title: T('Relier un professionnel')});
    }
    async function prosImport(pet) {
        const r = await post('pros_import', pet ? {pet_ids: [pet]} : {}); cache.clear(); queueFillAll(); refreshTools();
        undo(T('{n} fiche(s) ajoutée(s) au carnet. Les anciens champs restent.', {n: r.created.length || r.links.length}), async () => { await post('pros_import_undo', {created: r.created, links: r.links}); cache.clear(); queueFillAll(); refreshTools(); });
    }
    /* 👨‍👩‍👧 11 · qui fait quoi */
    let choreWeek = '';
    function choresDialog() {
        choreWeek = K.mondayOf(today());
        return toolDialog(T('👨‍👩‍👧 Qui fait quoi à la maison'), async box => {
            const D = await get('chores'); if (D.locked) { box.innerHTML = emptyLine(T('Gardé seulement sur l’ordinateur du propriétaire.')); return; }
            box._items = D.items;
            const days = K.weekDays(choreWeek), dn = d => new Date(d + 'T12:00:00').toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {weekday: 'short', day: 'numeric'});
            box.innerHTML = `<p class="muted">${esc(T('Reste sur l’ordinateur : chacun ne le voit pas sur son téléphone. Imprime-le pour le frigo.'))}</p>
                <p class="sa3-row">${btn('◀', 'data-sa3-week="-7"')}<b>${esc(T('Semaine du {d}', {d: dFr(choreWeek)}))}</b>${btn('▶', 'data-sa3-week="7"')}${btn(T('＋ Tâche'), 'data-sa3-chore-new', 'primary')}${D.items.length ? btn(T('🖨 Imprimer pour le frigo'), 'data-sa3-chore-print') : ''}</p>
                ${D.items.length ? `<div class="sa3-tablewrap"><table class="sa3-table sa3-chores"><thead><tr><th>${esc(T('Tâche'))}</th>${days.map(d => `<th>${esc(dn(d))}</th>`).join('')}<th></th></tr></thead><tbody>${D.items.map(ch => `<tr><td><b>${esc(ch.task)}</b>${ch.pet_ids.length ? `<br><small class="muted">${esc(petNames(ch.pet_ids, D.pets))}</small>` : ''}</td>${days.map(d => `<td>${esc(K.choreWho(ch, d))}</td>`).join('')}<td>${editBtn(`data-sa3-chore="${ch.id}"`)}${delBtn('chore', ch.id, 0)}</td></tr>`).join('')}</tbody></table></div>`
                : emptyLine(T('Qui nourrit, qui sort le chien, qui nettoie la cage : une tâche, des prénoms, et la règle du tour.'))}`;
            box._days = days; box._pets = D.pets;
        });
    }
    function choreEdit(x) {
        formDialog({title: x ? T('✎ Tâche') : T('＋ Tâche'), fields: [{k: 'task', label: T('Tâche'), value: x?.task || '', req: true, hint: T('sortir le chien, nettoyer la cage…')}, {k: 'people', label: T('Prénoms (un par ligne, dans l’ordre)'), type: 'textarea', rows: 3, value: (x?.people || []).join('\n')},
            {k: 'mode', label: T('Qui la fait ?'), type: 'radios', value: x?.mode || 'week', opts: [['same', T('Toujours la même personne'), T('✓ simple · ✗ toujours la même qui s’y colle')], ['week', T('Chacun son tour, une semaine chacun'), T('✓ équitable · ✗ une semaine chargée de temps en temps')], ['day', T('Un jour chacun'), T('✓ partagé dans la semaine · ✗ il faut savoir quel jour est le sien')]]},
            {k: 'pet_ids', label: T('Pour (facultatif)'), type: 'pets', value: x?.pet_ids || []}],
            onSubmit: async v => { const people = v.people.split('\n').map(s => s.trim()).filter(Boolean); if (!people.length) { toast(T('Donne au moins un prénom.'), 'error'); return false; } await post('chore_save', {...v, people, id: x?.id || 0}); refreshTools(); toast(T('Enregistré.'), 'success'); }});
    }
    /* 💶 9 · le budget de tous les animaux */
    function budgetDialog() {
        return toolDialog(T('💶 Budget prévisionnel'), async box => {
            const B = await get('budget'); if (B.locked) { box.innerHTML = emptyLine(T('Gardé seulement sur l’ordinateur du propriétaire.')); return; }
            const f = K.budgetForecast(B, today());
            const mn = ym => new Date(ym + '-15T12:00:00').toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {month: 'long', year: 'numeric'});
            box.innerHTML = f.total ? `<p class="sa3-big">${esc(T('≈ {x} pour les 12 mois à venir', {x: euroInt(f.total)}))}</p>${barsSvg(f.months)}
                <div class="sa3-tablewrap"><table class="sa3-table"><thead><tr><th>${esc(T('Mois'))}</th><th>${esc(T('Habituel'))}</th><th>${esc(T('Assurance'))}</th><th>${esc(T('Soins prévus'))}</th><th>${esc(T('Total'))}</th></tr></thead><tbody>${f.months.map(m => `<tr><td>${esc(mn(m.ym))}</td><td>${esc(euroInt(m.habit))}</td><td>${esc(euroInt(m.insurance))}</td><td>${m.planned.map(p => `${esc(p.label)}${B.pets?.[p.pet_id] ? ` <small class="muted">(${esc(B.pets[p.pet_id].title)})</small>` : ''} ${p.cents ? esc(euroInt(p.cents)) : '?'}`).join('<br>')}</td><td><b>${esc(euroInt(m.total))}</b></td></tr>`).join('')}</tbody></table></div>
                <p class="muted sa3-small">${esc(T('Une estimation, d’après {n} dépense(s) des 12 derniers mois (habituel : la moyenne par mois, hors vétérinaire) et les soins prévus dans ⏰ Rappels (coût d’un soin vétérinaire moyen : {v}).', {n: f.basis.expenses, v: euroInt(f.basis.vetAvg)}))}</p>`
                : emptyLine(T('Pas encore de dépense ni de soin prévu : note les dépenses dans 💶 Dépenses.'));
        });
    }
    const TOOLS = [['pharma', '💊', 'Pharmacie de la maison', pharmacyDialog], ['pros', '🧑‍⚕️', 'Carnet des professionnels', prosDialog], ['chores', '👨‍👩‍👧', 'Qui fait quoi à la maison', choresDialog], ['budget', '💶', 'Budget prévisionnel', budgetDialog]];

    /* ═════════ Décorations : 🏠 Maison ▾ dans le Suivi, 🎯 bande sur la courbe de poids, 🐶 sur chaque petit ═════════ */
    function decorate() {
        if (!RO()) document.querySelectorAll('.sv-pagebar:not([data-sa3-tools])').forEach(bar => {
            bar.dataset.sa3Tools = '1'; const list = TOOLS.filter(([k]) => isOn(k)); if (!list.length) return;
            const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary sa3-tools-btn'; b.textContent = T('🏠 Maison ▾'); b.setAttribute('aria-haspopup', 'menu'); b.dataset.sa3Home = '1';
            b.addEventListener('click', () => UI().menuAt?.(b, list.map(([, ic, l, fn]) => ({icon: ic, label: T(l), run: () => fn()})), {title: T('La maison')}));
            bar.appendChild(b);
        });
        if (isOn('target')) document.querySelectorAll('[data-pa-growth]:not([data-sa3-banded])').forEach(g => {
            const svg = g.querySelector('svg.pa-growth-svg'); if (!svg) return; g.dataset.sa3Banded = '1'; const id = Number(g.dataset.paGrowth); if (!id) return;
            load(id).then(R => { const t = R.docs?.target; if (!t?.g || !svg.isConnected) return; bandOn(svg, g, t.g); }).catch(() => {});
        });
        if (isOn('pupkit') && !RO()) document.querySelectorAll('[data-ss-pup]:not([data-sa3-kit])').forEach(b => {
            b.dataset.sa3Kit = '1'; const care = Number(b.dataset.ssPup) || 0, kid = Number(b.dataset.ssKid) || 0; if (!care && !kid) return;
            b.insertAdjacentHTML('afterend', `<button type="button" class="button small secondary sa3-kit-btn" data-sa3-pupkit="${Number(b.dataset.ssPet) || 0}" data-care="${care}" data-kid="${kid}" title="${esc(T('🐶 Dossier du petit à remettre'))}">🐶 ${esc(T('Dossier', {ctx: 'animal'}))}</button>`);
        });
    }
    /** la bande du poids visé sur la courbe « 📈 Poids et croissance » (app.js, paGrowthSvg : W 640, H 220, haut 12, bas 30) */
    function bandOn(svg, box, targetG) {
        const dots = [...svg.querySelectorAll('circle')].map(c => ({cy: Number(c.getAttribute('cy')), g: parseW(c.querySelector('title')?.textContent || '')})).filter(x => Number.isFinite(x.cy) && x.g > 0);
        const top = dots.sort((a, b) => b.g - a.g)[0]; if (!top || 190 - top.cy <= 0) return;
        const y1 = top.g * 178 / (190 - top.cy), band = K.targetBand(targetG, prefs().tolPct); if (!band) return;
        const Y = g => 190 - Math.min(Math.max(g, 0), y1) / y1 * 178, y = Y(band[1]), h = Math.max(3, Y(band[0]) - y);
        const ns = 'http://www.w3.org/2000/svg', r = document.createElementNS(ns, 'rect');
        r.setAttribute('x', '48'); r.setAttribute('width', String(640 - 48 - 12)); r.setAttribute('y', y.toFixed(1)); r.setAttribute('height', h.toFixed(1)); r.setAttribute('class', 'sa3-band'); r.dataset.sa3Band = '1';
        const tl = document.createElementNS(ns, 'title'); tl.textContent = T('🎯 Poids visé : {w}', {w: kgText(targetG)}); r.appendChild(tl);
        svg.insertBefore(r, svg.firstChild);
        const last = [...svg.querySelectorAll('circle')].pop(), lg = parseW(last?.querySelector('title')?.textContent || ''), gap = K.targetGap(lg, targetG, prefs().tolPct);
        if (gap) box.insertAdjacentHTML('beforeend', `<p class="sa3-band-note" data-sa3-band="1">🎯 ${esc(T('Poids visé : {w}', {w: kgText(targetG)}))} · <b>${esc(K.targetText(gap, T))}</b></p>`);
    }
    const parseW = s => { const m = /:\s*([\d\s.,]+)\s*(kg|g)\b/.exec(String(s)); if (!m) return NaN; const v = Number(m[1].replace(/\s/g, '').replace(',', '.')); return m[2] === 'kg' ? v * 1000 : v; };

    /* ═════════ 🕯 La page souvenir (heritage-suivi-nature.js) : la frise des années et, si on l'a voulu, sa dernière demeure ═════════ */
    ext.souvenirExtra = async pet => {
        let html = '';
        try {
            if (isOn('yearphoto')) { const Ph = await get('photos', {id: pet.id}); const ys = K.yearPhotos(Ph.photos, Ph.chosen, {birth: Ph.birth_date, death: Ph.death_date, today: today()}).filter(y => y.photo && y.chosen); if (ys.length) html += `<h3>${esc(T('Une photo par an'))}</h3><div class="sn-photos">${ys.map(y => `<figure><img src="${esc(mediaSrc(y.photo.filename))}" alt="" loading="lazy"><figcaption>${y.year}</figcaption></figure>`).join('')}</div>`; }
            if (isOn('resting') && !RO()) { const R = await load(pet.id); const r = R.docs?.resting; if (r?.in_souvenir) html += `<p class="muted">🕊 ${esc([T((K.RESTING_KINDS.find(x => x[0] === r.kind) || ['', ''])[1]), r.place, r.marker].filter(Boolean).join(' · '))}</p>`; }
        } catch (_) { /* la page souvenir s'affiche quand même */ }
        return html;
    };

    /* ═════════ ⚙️ Réglages des animaux : ✓/✗ simple, puis ⚙️ Réglages avancés ▸ ═════════ */
    function settingsPanel(ws) {
        const cols = ws?.querySelector?.('.h-pp-cols'); if (!cols || ws.querySelector('[data-sa3-settings]')) return;
        const p = prefs(), tog = (k, l, sub) => (UI().toggleHtml ? UI().toggleHtml(T(l), {checked: p.on[k], attrs: `data-sa3-on="${k}"`, sub: T(sub)}) : `<label class="checkbox-line"><input type="checkbox" data-sa3-on="${k}" ${p.on[k] ? 'checked' : ''}> ${esc(T(l))} <small>${esc(T(sub))}</small></label>`);
        const s = document.createElement('section'); s.className = 'maintenance-panel sa3-settings'; s.dataset.sa3Settings = '1';
        s.innerHTML = `<h3>${esc(T('🐾 Animaux, la suite'))}</h3><p class="muted">${esc(T('Coche ce que tu veux voir sur les fiches et dans le Suivi.'))}</p><div class="sa3-togs">${FEATURES.map(([k, l, sub]) => tog(k, l, sub)).join('')}</div>
            <details class="sa3-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><div class="form-grid">
            <label>${esc(T('Litière : changement signalé à partir de'))}<input type="number" min="1.2" max="10" step="0.1" data-sa3-n="litterRatio" value="${p.litterRatio}" data-unit="×"></label>
            <label>${esc(T('Symptômes : jours sur la courbe'))}<input type="number" min="7" max="120" data-sa3-n="symptomDays" value="${p.symptomDays}" data-unit="${esc(T('jours'))}"></label>
            <label>${esc(T('Poids cible : marge « atteint »'))}<input type="number" min="0" max="20" step="0.5" data-sa3-n="tolPct" value="${p.tolPct}" data-unit="%"></label>
            <label>${esc(T('Pharmacie : rappel avant la péremption'))}<input type="number" min="0" max="180" data-sa3-n="pharmaDays" value="${p.pharmaDays}" data-unit="${esc(T('jours'))}"></label>
            ${UI().checkHtml ? UI().checkHtml(T('Entraînement et concours pour toutes les espèces'), {checked: p.sportAll, attrs: 'data-sa3-sportall', sub: T('✓ un lapin d’agility aussi · ✗ deux parties de plus sur chaque fiche')}) : ''}</div></details>`;
        cols.appendChild(s);
        const collect = () => {
            let v = {}; try { v = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (_) {}
            v.on = Object.fromEntries([...s.querySelectorAll('[data-sa3-on]')].map(i => [i.dataset.sa3On, i.checked]));
            s.querySelectorAll('[data-sa3-n]').forEach(i => { v[i.dataset.sa3N] = Number(i.value); });
            v.sportAll = !!s.querySelector('[data-sa3-sportall]')?.checked; savePrefs(v);
        };
        s.addEventListener('change', e => { e.stopPropagation(); let before = null; try { before = localStorage.getItem(SKEY); } catch (_) {} collect(); if (e.target.matches('[data-sa3-on], [data-sa3-sportall]')) undo(T('Réglage enregistré.'), () => { try { localStorage.setItem(SKEY, before || '{}'); } catch (_) {} s.remove(); settingsPanel(ws); }); });
        s.addEventListener('input', e => e.stopPropagation());
    }
    new MutationObserver(() => { const ws = document.querySelector('#workspace'); if (ws?.querySelector('.h-pp-cols') && !ws.querySelector('[data-sa3-settings]')) settingsPanel(ws); }).observe(document.documentElement, {childList: true, subtree: true});

    /* ═════════ Les clics ═════════ */
    document.addEventListener('change', e => { const c = e.target.closest?.('[data-sa3-paper]'); if (!c || RO()) return; run(paperToggle(Number(c.dataset.sa3Paper), c.dataset.k, c.checked)); });
    document.addEventListener('click', e => {
        const t = e.target.closest?.('[data-sa3-visit], [data-sa3-visit-after], [data-sa3-visit-print], [data-sa3-symptom], [data-sa3-target], [data-sa3-litter], [data-sa3-behavior], [data-sa3-tool], [data-sa3-pro], [data-sa3-pro-pick], [data-sa3-pro-import], [data-sa3-pro-new], [data-sa3-ins], [data-sa3-claim], [data-sa3-paper-scan], [data-sa3-stay], [data-sa3-caresheet], [data-sa3-training], [data-sa3-contest], [data-sa3-story], [data-sa3-map-layout], [data-sa3-yearpick], [data-sa3-years-print], [data-sa3-years-book], [data-sa3-resting], [data-sa3-pupkit], [data-sa3-del], [data-sa3-pharma-new], [data-sa3-pharma-edit], [data-sa3-chore-new], [data-sa3-chore], [data-sa3-chore-print], [data-sa3-week]');
        if (!t) return;
        e.preventDefault(); e.stopPropagation();
        const d = t.dataset, row = Number(d.sa3Row) || 0;
        const W = ['sa3Visit', 'sa3VisitAfter', 'sa3Symptom', 'sa3Target', 'sa3Litter', 'sa3Behavior', 'sa3ProPick', 'sa3ProImport', 'sa3Ins', 'sa3Claim', 'sa3PaperScan', 'sa3Stay', 'sa3Training', 'sa3Contest', 'sa3Story', 'sa3Yearpick', 'sa3Resting', 'sa3Del', 'sa3PharmaNew', 'sa3PharmaEdit', 'sa3ChoreNew', 'sa3Chore', 'sa3Pro', 'sa3ProNew'];
        if (RO() && W.some(k => d[k] !== undefined)) return toast(T('Lecture seule : rien ne peut être modifié ici.'));
        if (d.sa3Visit) return run(visitDialog(Number(d.sa3Visit), row));
        if (d.sa3VisitAfter) return run(visitAfter(Number(d.sa3VisitAfter), row));
        if (d.sa3VisitPrint) return run(visitPrint(Number(d.sa3VisitPrint), row));
        if (d.sa3Symptom) return symptomDialog(Number(d.sa3Symptom));
        if (d.sa3Target) return run(targetDialog(Number(d.sa3Target)));
        if (d.sa3Litter) return litterDialog(Number(d.sa3Litter), d.type);
        if (d.sa3Behavior) return behaviorDialog(Number(d.sa3Behavior));
        if (d.sa3Tool) { const tl = TOOLS.find(x => x[0] === d.sa3Tool); if (tl) tl[3](); return; }
        if (d.sa3Pro) return run(proEdit(Number(d.sa3Pro)));
        if (d.sa3ProNew !== undefined) return run(proEdit(0));
        if (d.sa3ProPick) return run(proPick(Number(d.sa3ProPick)));
        if (d.sa3ProImport !== undefined) return run(prosImport(Number(d.sa3ProImport) || 0));
        if (d.sa3Ins) return run(insuranceDialog(Number(d.sa3Ins), !!d.fromText));
        if (d.sa3Claim) return run(claimDialog(Number(d.sa3Claim), row));
        if (d.sa3PaperScan) return run(paperScan(Number(d.sa3PaperScan), d.k));
        if (d.sa3Stay) return run(stayDialog(Number(d.sa3Stay), row));
        if (d.sa3Caresheet) { const det = A().state?.currentPerson; if (det?.heritage?.animal && Number(det.heritage.animal.id) === Number(d.sa3Caresheet)) ext.idees36c.openCareSheet(det); else toast(T('Ouvre la fiche de l’animal pour faire sa feuille de garde.')); return; }
        if (d.sa3Training) return trainingDialog(Number(d.sa3Training));
        if (d.sa3Contest) return contestDialog(Number(d.sa3Contest));
        if (d.sa3Story) return run(storyDialog(Number(d.sa3Story)));
        if (d.sa3MapLayout) return mapLayout(t.closest('[data-sa3-lifemap]'));
        if (d.sa3Yearpick) return run(yearPick(Number(d.sa3Yearpick)));
        if (d.sa3YearsPrint) { const b = t.closest('[data-sa3-years]'); return printDoc(T('Une photo par an'), friseHtml(b?._ys || [], b?._ph?.title || '')); }
        if (d.sa3YearsBook) { const b = t.closest('[data-sa3-years]'); return textToBook(T('{n} a grandi', {n: b?._ph?.title || ''}), '', (b?._ys || []).filter(y => y.photo)); }
        if (d.sa3Resting) return run(restingDialog(Number(d.sa3Resting)));
        if (d.sa3Pupkit !== undefined) return run(pupKitDialog(Number(d.sa3Pupkit), Number(d.care) || 0, Number(d.kid) || 0));
        if (d.sa3Del) return run(delRow(d.sa3Del, row, Number(d.sa3Pet) || 0, T('Supprimé.')));
        if (d.sa3PharmaNew !== undefined) return pharmaEdit(null);
        if (d.sa3PharmaEdit) return pharmaEdit((toolBox?._items || []).find(x => x.id === Number(d.sa3PharmaEdit)) || null);
        if (d.sa3ChoreNew !== undefined) return choreEdit(null);
        if (d.sa3Chore) return choreEdit((toolBox?._items || []).find(x => x.id === Number(d.sa3Chore)) || null);
        if (d.sa3Week) { choreWeek = addDays(choreWeek, Number(d.sa3Week)); return refreshTools(); }
        if (d.sa3ChorePrint !== undefined) { const b = toolBox; if (!b?._items) return; const days = b._days; return printDoc(T('Qui fait quoi'), `<h1>👨‍👩‍👧 ${esc(T('Qui fait quoi'))} · ${esc(T('Semaine du {d}', {d: dFr(days[0])}))}</h1><table><tr><th>${esc(T('Tâche'))}</th>${days.map(x => `<th>${esc(new Date(x + 'T12:00:00').toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {weekday: 'long'}))}</th>`).join('')}</tr>${b._items.map(ch => `<tr><td><b>${esc(ch.task)}</b></td>${days.map(x => `<td>${esc(K.choreWho(ch, x))}</td>`).join('')}</tr>`).join('')}</table>`); }
    }, true);

    ext.suiviPlus3 = {prefs, savePrefs, visitDialog, visitAfter, visitPrint, symptomDialog, targetDialog, litterDialog, behaviorDialog, insuranceDialog, claimDialog, stayDialog, trainingDialog, contestDialog, storyDialog, storyToPet, yearPick, restingDialog, pupKitDialog,
        pharmacyDialog, prosDialog, choresDialog, budgetDialog, prosImport, refresh, queueFill, CORE: K};
})();
