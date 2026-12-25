/* LCNDA — 📒 Carnets de la vie : LE moteur commun des 25 carnets (maquette docs/design/idees-inattendues.html), dans l'esprit du
 * 🐾 Suivi des animaux : des fiches (un véhicule, un bocal, une randonnée…) avec leurs champs, des entrées datées, des photos et pièces
 * jointes, des rappels (qui reviennent ou non, versés dans 🗓 Mon agenda et le widget du tableau de bord), une courbe, une carte, des
 * liens vers les personnes, lieux et maisons, la recherche, l'impression, « ↶ Annuler » partout.
 *  - L'accueil : une grille des carnets rangés en 4 thèmes, « ⚙️ Choisir mes carnets » (montrer ou cacher), la recherche dans tous les
 *    carnets, ce qui arrive (rappels).
 *  - Un carnet : onglets 📋 Fiches · 🗓 Journal · ⏰ Rappels, + ses vues à lui (heritage-carnets-vie-b.js : courbe, carte, qui doit quoi,
 *    planning, plan du jardin…), ses liens vers ce qui existe déjà, 🖨 Imprimer, 📤 Partager (vacances, planning).
 *  - Une fiche : ses champs, ses photos et fichiers, ses entrées (＋ par sorte), ses rappels, ✎ Modifier, 🗑 Retirer (↶).
 *  - Les formulaires : le mode simple d'abord, puis « ⚙️ Réglages avancés ▸ » ; les choix en cases empilées « ✓ avantage · ✗ inconvénient ».
 * 🔒 Consultation et invités du réseau : lecture seule, et les carnets confidentiels ne sont ni montrés ni lus ; 🎣 la position d'un coin
 *    secret est floue jusqu'au clic, jamais en consultation, jamais imprimée ; rien ne part sur Internet (la carte des coins est
 *    toujours sans tuile). Les calculs : app-carnets-vie-core.js ; les 25 carnets : heritage-carnets-vie-defs.js.
 * API : LCNDA_EXT.carnetsVieUI = {render(token, go), U (les aides, pour heritage-carnets-vie-b.js)} ; vues : LCNDA_EXT.carnetsVieViews. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const K = window.LCNDA_CARNETS_CORE, DEFS = ext.carnetsVieDefs; if (!K || !DEFS) return;
    const {CARNETS, GROUPS} = DEFS;
    const VIEWS = ext.carnetsVieViews = ext.carnetsVieViews || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, P = () => window.LCNDA_PICKER || window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const get = (op, q = {}) => A().api('carnets_vie', {op, ...q});
    const post = (op, body = {}) => A().api('carnets_vie_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const undo = (msg, back, again) => (A().undoToast ? A().undoToast(msg, {undo: async () => { try { await back(); } catch (e) { toast(e.message || String(e), 'error'); } }, ...(again ? {redo: async () => { try { await again(); } catch (e) { toast(e.message || String(e), 'error'); } }} : {})}) : toast(msg, 'success'));
    const ws = () => document.getElementById('workspace');
    const today = () => K.iso(new Date());
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const dFr = iso => { if (!iso) return ''; const [y, m, d] = String(iso).split('-').map(Number); if (!m) return String(y || ''); return d ? `${d === 1 ? '1er' : d} ${T(MONTHS[m - 1])} ${y}` : `${T(MONTHS[m - 1])} ${y}`; };
    const euro = n => `${Number(n || 0).toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2})} €`;
    const btn = (label, attrs = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" ${attrs}>${esc(label)}</button>`;
    const empty = (text, icon = '📒') => `<p class="cv-empty muted"><span aria-hidden="true">${icon}</span> ${esc(T(text))}</p>`;
    const notice = (kind, text) => (UI().notice ? UI().notice(kind, T(text)) : `<p>${esc(T(text))}</p>`);
    /** les choix : des cases empilées, chacune « ✓ avantage · ✗ inconvénient » */
    const radios = (name, opts, val) => `<div class="cv-radios" role="radiogroup">${opts.map(([v, l, pro, con]) => `<label class="${String(v) === String(val) ? 'is-on' : ''}"><input type="radio" name="${esc(name)}" value="${esc(v)}"${String(v) === String(val) ? ' checked' : ''}><span><b>${esc(T(l))}</b>${pro || con ? `<small class="cv-pc">${pro ? `✓ ${esc(T(pro))}` : ''}${pro && con ? ' · ' : ''}${con ? `✗ ${esc(T(con))}` : ''}</small>` : ''}</span></label>`).join('')}</div>`;
    document.addEventListener('change', e => { const r = e.target.closest?.('.cv-radios input[type=radio]'); if (r) r.closest('.cv-radios').querySelectorAll('label').forEach(l => l.classList.toggle('is-on', l.contains(r))); });

    /* ═════════ réglages (genealogie-carnets-vie) ═════════ */
    const SKEY = 'genealogie-carnets-vie';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(SKEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPref = (k, v) => { try { const o = prefs(); o[k] = v; localStorage.setItem(SKEY, JSON.stringify(o)); } catch (_) {} };
    const shown = k => (prefs().shown || {})[k] !== false;

    /* ═════════ l'état ═════════ */
    const S = {key: '', rec: 0, tab: 'fiches', q: '', D: null, hq: ''};
    const def = () => CARNETS[S.key];
    const items = () => S.D?.items || [];
    const recs = () => items().filter(i => i.kind === 'rec');
    const entsOf = id => items().filter(i => i.kind === 'ent' && i.parent_id === id).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    const remsOf = id => items().filter(i => i.kind === 'rem' && (id == null || i.parent_id === id)).sort((a, b) => a.date.localeCompare(b.date));
    const filesOf = id => (S.D?.files || []).filter(f => f.item_id === id);
    const byId = id => items().find(i => i.id === id);
    const typeOf = (d, it) => (d.types || []).find(t => t.k === it?.data?.t) || (d.types || [])[0];
    const entDef = (d, k) => d.ents?.[k];
    const personName = id => { const p = S.D?.people?.[id]; return p ? (p.hidden ? T('🔒 un proche') : p.name || T('Sans nom')) : ''; };
    const placeName = id => S.D?.places?.[id]?.name || '';
    const houseName = id => S.D?.houses?.[id]?.name || '';
    const fileCache = new Map();
    const fileData = async id => { if (fileCache.has(id)) return fileCache.get(id); const r = await get('file', {id}); if (r.locked) throw new Error(T('🔒 Confidentiel.')); fileCache.set(id, r); return r; };

    /* ═════════ les champs : affichage, saisie, lecture ═════════ */
    const ids = v => (Array.isArray(v) ? v : String(v ?? '').split(',')).map(x => Number(x)).filter(x => x > 0);
    function valueHtml(f, v) {
        if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
        switch (f.t) {
            case 'date': return esc(dFr(v));
            case 'money': return esc(euro(v));
            case 'num': return esc(`${String(v).replace('.', ',')}${f.u ? ` ${T(f.u)}` : ''}`);
            case 'sel': return esc(T((f.o || []).find(o => o[0] === String(v))?.[1] || v));
            case 'check': return v ? '✓' : '';
            case 'rating': return '★'.repeat(Math.max(0, Math.min(5, Number(v) || 0))) + '☆'.repeat(5 - Math.max(0, Math.min(5, Number(v) || 0)));
            case 'persons': return ids(v).map(i => `<span class="cv-chip">👤 ${esc(personName(i))}</span>`).join(' ');
            case 'place': return ids(v).map(i => `<span class="cv-chip">📍 ${esc(placeName(i))}</span>`).join(' ');
            case 'places': return ids(v).map(i => `<span class="cv-chip">📍 ${esc(placeName(i))}</span>`).join(' → ');
            case 'house': return ids(v).map(i => `<span class="cv-chip">🏠 ${esc(houseName(i))}</span>`).join(' ');
            case 'long': return `<span class="cv-text">${esc(v)}</span>`;
            default: return esc(v);
        }
    }
    function inputHtml(f, v) {
        const n = `f_${f.k}`, ph = f.ph ? ` placeholder="${esc(T(f.ph))}"` : '', lab = esc(T(f.l)) + (f.u ? ` <small class="muted">(${esc(T(f.u))})</small>` : '');
        const pick = (kind, multiple) => (P().pickerField ? P().pickerField({name: n, kind, multiple, animals: false, allowCreate: false, value: multiple ? ids(v) : (ids(v)[0] || null)}) : `<input name="${n}" value="${esc(ids(v).join(','))}">`);
        switch (f.t) {
            case 'long': return `<label>${lab}<textarea name="${n}" rows="3" maxlength="8000"${ph}>${esc(v ?? '')}</textarea></label>`;
            case 'date': return `<label>${lab}<input type="date" name="${n}" value="${esc(v ?? '')}"></label>`;
            case 'num': case 'money': return `<label>${lab}<input type="text" inputmode="decimal" name="${n}" value="${esc(v ?? '')}"${ph}></label>`;
            case 'sel': return `<label>${lab}<select name="${n}"><option value="">—</option>${(f.o || []).map(([k, l]) => `<option value="${esc(k)}"${String(v ?? '') === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
            case 'check': return `<label class="cv-check"><input type="checkbox" name="${n}"${v ? ' checked' : ''}> ${lab}</label>`;
            case 'rating': return `<label>${lab}<select name="${n}"><option value="">—</option>${[1, 2, 3, 4, 5].map(k => `<option value="${k}"${Number(v) === k ? ' selected' : ''}>${'★'.repeat(k)}</option>`).join('')}</select></label>`;
            case 'persons': return `<div class="cv-field"><span class="pk-lab">${lab}</span>${pick('person', true)}</div>`;
            case 'place': return `<div class="cv-field"><span class="pk-lab">${lab}</span>${pick('place', false)}</div>`;
            case 'places': return `<div class="cv-field"><span class="pk-lab">${lab}</span>${pick('place', true)}</div>`;
            case 'house': return `<div class="cv-field"><span class="pk-lab">${lab}</span>${pick('house', false)}</div>`;
            case 'spot': return `<fieldset class="cv-spot-f"><legend>🔒 ${lab}</legend><p class="ui-hint">${esc(T('Chiffrée sur cet ordinateur, jamais montrée aux invités ni en consultation, jamais exportée ni imprimée. Laisse vide pour garder celle d’avant.'))}</p>
                <div class="cv-2"><label>${esc(T('Latitude'))}<input name="spot_lat" inputmode="decimal" autocomplete="off" placeholder="45.12345"></label><label>${esc(T('Longitude'))}<input name="spot_lon" inputmode="decimal" autocomplete="off" placeholder="3.45678"></label></div>
                <label class="cv-check"><input type="checkbox" name="spot_clear"> ${esc(T('Oublier la position gardée'))}</label></fieldset>`;
            default: return `<label>${lab}<input name="${n}" maxlength="${f.k === 'title' ? 300 : 2000}" value="${esc(v ?? '')}"${ph}${f.req ? ' required' : ''}></label>`;
        }
    }
    function readField(form, f) {
        const el = form.querySelector(`[name="f_${f.k}"]`); if (!el) return undefined;
        if (f.t === 'check') return el.checked;
        if (['persons', 'places'].includes(f.t)) return ids(el.value);
        if (['place', 'house'].includes(f.t)) return ids(el.value)[0] || null;
        if (f.t === 'num' || f.t === 'money' || f.t === 'rating') { const s = String(el.value).trim(); if (!s) return ''; if (!K.isNum(s)) { const m = T('Écris un nombre (par exemple 12 ou 3,5).'); throw UI().invalid ? UI().invalid(el, m) : new Error(m); } return K.num(s); } // jamais un zéro à la place d'un texte
        return String(el.value || '').trim();
    }
    /** les champs simples d'abord, les autres dans « ⚙️ Réglages avancés ▸ » (ouvert si l'un d'eux est rempli) */
    function fieldsHtml(fields, data, title) {
        const val = f => (f.k === 'title' ? title : data?.[f.k]);
        const simple = fields.filter(f => !f.adv), adv = fields.filter(f => f.adv);
        const filled = adv.some(f => { const v = val(f); return v != null && v !== '' && !(Array.isArray(v) && !v.length); });
        return `${simple.map(f => inputHtml(f, val(f))).join('')}${adv.length ? `<details class="cv-adv"${filled || prefs().adv ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary><div class="cv-form">${adv.map(f => inputHtml(f, val(f))).join('')}</div></details>` : ''}`;
    }
    /** {title, data (avec _p, _pl, _h : les fiches citées), spot} */
    function readFields(form, fields, base = {}) {
        const data = {...base}; let title = base.__title || '';
        delete data.__title;
        fields.forEach(f => { if (f.t === 'spot') return; const v = readField(form, f); if (v === undefined) return; if (f.k === 'title') title = v; else data[f.k] = v; });
        const all = fields.reduce((o, f) => { const v = f.k === 'title' ? null : data[f.k]; if (v == null || v === '') return o; if (f.t === 'persons') o.p.push(...ids(v)); if (['place', 'places'].includes(f.t)) o.pl.push(...ids(v)); if (f.t === 'house') o.h.push(...ids(v)); return o; }, {p: [], pl: [], h: []});
        data._p = [...new Set(all.p)]; data._pl = [...new Set(all.pl)]; data._h = [...new Set(all.h)];
        let spot;
        if (fields.some(f => f.t === 'spot')) {
            const la = String(form.querySelector('[name=spot_lat]')?.value || '').trim(), lo = String(form.querySelector('[name=spot_lon]')?.value || '').trim();
            if (form.querySelector('[name=spot_clear]')?.checked) spot = null;
            else if (la && lo) { const a = K.num(la), b = K.num(lo), deg = /^[-+−]?\d+([.,]\d+)?°?$/; if (!deg.test(la) || !deg.test(lo) || Math.abs(a) > 90 || Math.abs(b) > 180 || (!a && !b)) throw new Error(T('Position impossible : une latitude et une longitude.')); spot = {lat: a, lon: b}; }
        }
        return {title, data, spot};
    }
    const firstDate = (fields, data) => { const f = fields.find(x => x.t === 'date' && data[x.k]); return f ? data[f.k] : ''; };
    const missing = (fields, title, data) => fields.find(f => f.req && (f.k === 'title' ? !String(title || '').trim() : (data[f.k] === '' || data[f.k] == null)));

    /* ═════════ enregistrer, retirer, avec ↶ ═════════ */
    async function save(body, msgNew, msgEdit) {
        const r = await post('save', body);
        if (body.id) undo(T(msgEdit || 'Enregistré.'), async () => { await post('save', {id: body.id, ...r.prev}); await reload(); }, async () => { await post('save', body); await reload(); });
        else undo(T(msgNew || 'Ajouté.'), async () => { await post('delete', {id: r.id}); await reload(); }, async () => { await post('restore', {ids: [r.id]}); await reload(); });
        return r;
    }
    async function remove(id, label) {
        const r = await post('delete', {id});
        undo(T('Retiré : « {t} ».', {t: label || T('sans titre')}), async () => { await post('restore', {ids: r.ids, files: r.files}); await reload(); }, async () => { await post('delete', {id}); await reload(); });
        return r;
    }

    /* ═════════ les fenêtres ═════════ */
    function dialog(o) { if (!ext.openDialog) { toast(T('Les fenêtres ne sont pas prêtes.'), 'error'); return null; } return ext.openDialog(o); }
    function fail(form, text) { if (UI().fail) { UI().fail(form.querySelector('input,textarea,select'), text); return false; } toast(text, 'error'); return false; }
    /** une fiche du carnet (nouvelle si it est vide) */
    function recDialog(typeKey, it = null) {
        const d = def(), ty = (d.types || []).find(t => t.k === (it?.data?.t || typeKey)) || d.types[0];
        return dialog({eyebrow: `${d.icon} ${T(d.title).toUpperCase()}`, title: it ? T('Modifier : {t}', {t: it.title || T(ty.label)}) : T('Nouveau : {t}', {t: T(ty.label)}), wide: true,
            body: `<div class="cv-form" data-cv-recform>${fieldsHtml(ty.fields, it?.data || {}, it?.title || '')}${ty.gpx ? `<label class="cv-file">⤒ ${esc(T('Trace GPX (lue sur cet ordinateur, rien n’est envoyé)'))}<input type="file" name="gpx" accept=".gpx,application/gpx+xml,application/xml,text/xml"></label><p class="ui-hint" data-cv-gpxinfo>${it?.data?.track ? esc(T('Une trace est déjà gardée ({km} km).', {km: String(it.data.km ?? '')})) : ''}</p>` : ''}
                ${d.conf ? `<p class="ui-hint">🔒 ${esc(T('Confidentiel : chiffré sur cet ordinateur, jamais montré aux invités ni en consultation, jamais exporté.'))}</p>` : ''}</div>`,
            onSubmit: async form => {
                const {title, data, spot} = readFields(form, ty.fields, {...(it?.data || {}), t: ty.k});
                const miss = missing(ty.fields, title, data); if (miss) return fail(form, T('Remplis « {f} ».', {f: T(miss.l)}));
                const gf = form.querySelector('[name=gpx]')?.files?.[0];
                if (gf) { const g = K.gpx(await gf.text()); Object.assign(data, {track: g.points, km: g.km, up: g.up, down: g.down, emin: g.min, emax: g.max}); if (!data.day && g.date) data.day = g.date; }
                const body = {carnet: S.key, kind: 'rec', id: it?.id || 0, title: title || T(ty.label), date: firstDate(ty.fields, data), data};
                if (spot !== undefined) body.spot = spot;
                const r = await save(body, 'Fiche ajoutée.', 'Fiche enregistrée.');
                if (!it) S.rec = r.id;
                await reload();
            }});
    }
    function entDialog(entKey, parentId, it = null) {
        const d = def(), e = entDef(d, entKey); if (!e) return;
        const hasTitle = e.fields.some(f => f.k === 'title');
        return dialog({eyebrow: `${d.icon} ${T(e.label).toUpperCase()}`, title: it ? T('Modifier : {t}', {t: T(e.label)}) : T('Nouveau : {t}', {t: T(e.label)}),
            body: `<div class="cv-form"><label>${esc(T('Date'))}<input type="date" name="date" value="${esc(it?.date || today())}" required></label>${fieldsHtml(e.fields, it?.data || {}, it?.title || '')}</div>`,
            onSubmit: async form => {
                const date = String(form.querySelector('[name=date]').value || ''); if (!K.okIso(date)) return fail(form, T('Choisis une date.'));
                const {title, data} = readFields(form, e.fields, {...(it?.data || {}), e: entKey});
                const miss = missing(e.fields, title, data); if (miss) return fail(form, T('Remplis « {f} ».', {f: T(miss.l)}));
                await save({carnet: S.key, kind: 'ent', id: it?.id || 0, parent_id: parentId || 0, date, title: hasTitle ? title : '', data}, 'Entrée ajoutée.', 'Entrée enregistrée.');
                await afterEntry(entKey, parentId, data, date);
                await reload();
            }});
    }
    /** ce qu'une entrée change à sa fiche (🫙 la quantité qui baisse) */
    async function afterEntry(entKey, parentId, data) {
        if (S.key === 'cave' && entKey === 'sortie' && parentId) { const p = byId(parentId); if (p) await post('save', {id: p.id, title: p.title, date: p.date, data: {...p.data, qty: Math.max(0, K.num(p.data.qty) + K.num(data.delta))}}); }
    }
    const REPEAT = [['0', 'Une seule fois', 'simple', 'à reposer ensuite si ça revient'], ['12', 'Chaque année', 'contrôle, ramonage, assurance', 'une fois par an seulement'],
        ['m', 'Tous les … mois', 'vidange, entretien régulier', 'un nombre de mois à choisir'], ['d', 'Tous les … jours', 'arrosage, médicaments', 'beaucoup de rappels']];
    function remDialog(parentId, it = null) {
        const d = def(), dd = it?.data || {}, rep = dd.every_days ? 'd' : dd.every_months === 12 ? '12' : dd.every_months ? 'm' : '0';
        return dialog({eyebrow: `${d.icon} ⏰ ${T('RAPPEL')}`, title: it ? T('Modifier le rappel') : T('Nouveau rappel'),
            body: `<div class="cv-form"><label>${esc(T('Quoi'))}<input name="title" maxlength="300" required value="${esc(it?.title || '')}" placeholder="${esc(T('contrôle technique, ramonage'))}"></label>
                <label>${esc(T('Pour le'))}<input type="date" name="date" required value="${esc(it?.date || '')}"></label>
                <div><span class="pk-lab">${esc(T('Ça revient ?'))}</span>${radios('repeat', REPEAT, rep)}</div>
                <details class="cv-adv"${rep === 'm' || rep === 'd' ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary><div class="cv-2"><label>${esc(T('Nombre de mois'))}<input name="months" inputmode="numeric" value="${esc(dd.every_months && dd.every_months !== 12 ? dd.every_months : '')}" placeholder="6"></label><label>${esc(T('Nombre de jours'))}<input name="days" inputmode="numeric" value="${esc(dd.every_days || '')}" placeholder="7"></label></div></details>
                ${d.conf ? `<p class="ui-hint">🔒 ${esc(T('Dans l’agenda, ce rappel n’aura qu’un titre neutre.'))}</p>` : ''}</div>`,
            onSubmit: async form => {
                const title = form.querySelector('[name=title]').value.trim(), date = form.querySelector('[name=date]').value;
                if (!title) return fail(form, T('Écris ce qu’il faut faire.')); if (!K.okIso(date)) return fail(form, T('Choisis une date.'));
                const r = form.querySelector('[name=repeat]:checked')?.value || '0', m = Math.round(K.num(form.querySelector('[name=months]').value)), dy = Math.round(K.num(form.querySelector('[name=days]').value));
                const data = {...dd, every_months: r === '12' ? 12 : r === 'm' ? Math.max(1, m || 6) : 0, every_days: r === 'd' ? Math.max(1, dy || 7) : 0, done: false};
                await save({carnet: S.key, kind: 'rem', id: it?.id || 0, parent_id: parentId || 0, date, title, data}, 'Rappel posé.', 'Rappel enregistré.');
                await reload();
            }});
    }
    function chooseDialog() {
        const P0 = prefs(), sh = P0.shown || {};
        return dialog({eyebrow: '📒 ' + T('CARNETS DE LA VIE'), title: T('Choisir mes carnets'), wide: true,
            body: `<p class="muted">${esc(T('Décoche ce qui ne t’intéresse pas : le carnet est seulement caché, rien n’est effacé.'))}</p>${GROUPS.map(([g, gi, gl]) => `<fieldset class="cv-choose"><legend>${gi} ${esc(T(gl))}</legend>${Object.entries(CARNETS).filter(([, c]) => c.group === g).map(([k, c]) => `<label class="cv-check"><input type="checkbox" name="c_${k}"${sh[k] === false ? '' : ' checked'}> <span><b>${c.icon} ${esc(T(c.title))}</b><small class="cv-pc">✓ ${esc(T(c.pro))} · ✗ ${esc(T(c.con))}</small></span></label>`).join('')}</fieldset>`).join('')}
                <div><span class="pk-lab">${esc(T('Les formulaires'))}</span>${radios('adv', [['0', 'Simples d’abord', 'moins de cases à remplir', 'les détails sont dans « Réglages avancés »'], ['1', 'Tout ouvert', 'tout se voit d’un coup', 'des formulaires plus longs']], P0.adv ? '1' : '0')}</div>`,
            onSubmit: async form => {
                const before = JSON.stringify(prefs());
                const next = {}; Object.keys(CARNETS).forEach(k => { next[k] = !!form.querySelector(`[name="c_${k}"]`)?.checked; });
                setPref('shown', next); setPref('adv', form.querySelector('[name=adv]:checked')?.value === '1');
                undo(T('Carnets choisis.'), async () => { try { localStorage.setItem(SKEY, before); } catch (_) {} draw(); });
                draw();
            }});
    }

    /* ═════════ dessins communs ═════════ */
    const pageHead = (title, icon, help, actions = []) => (UI().pageHeader ? UI().pageHeader({title: T(title), icon, where: T('Listes · Carnets de la vie'), help: T(help), actions}) : `<header class="page-header"><h2>${icon} ${esc(T(title))}</h2></header>`);
    const lockHtml = () => `<div class="cv-lock">${notice('info', '🔒 Ce carnet est confidentiel : il reste sur l’ordinateur principal et ne se montre ni en consultation ni aux invités du réseau.')}</div>`;
    const printHtml = (title, body, css = '') => { const doc = `<!doctype html><html lang="${window.LCNDA_I18N?.lang || 'fr'}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{margin:0;font-family:Georgia,serif;color:#111}.pg{max-width:190mm;margin:10mm auto;padding:6mm}h1{font-size:22pt;margin:0 0 4mm}h2{font-size:14pt;margin:6mm 0 2mm;border-bottom:1px solid #111}table{border-collapse:collapse;width:100%;font-size:10pt}td,th{border:1px solid #999;padding:2px 4px;text-align:left;vertical-align:top}svg{max-width:100%;height:auto}.e{margin:1mm 0 1mm 4mm;font-size:10pt}${css}</style></head><body><div class="pg">${body}</div></body></html>`;
        if (UI().openPrintDialog) return UI().openPrintDialog({title, html: doc, photos: false}); toast(T('La fenêtre d’impression n’est pas prête.'), 'error'); };
    const toLayout = async (title, svg, lines = []) => {
        if (ext.carres?.toLayout) return ext.carres.toLayout(title, svg, lines);
        if (ext.tresors?.T?.toLayout) return ext.tresors.T.toLayout(title, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), {title});
        toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
    };
    const layoutBtn = attrs => btn(`📐 ${T('Améliorer dans l’atelier de mise en page')}`, attrs);
    /** une courbe ou des barres en SVG (couleurs : celles du thème, par currentColor et les variables) ; series : [{label, points: [[x, y]], bar}] */
    function chart(series, {w = 640, h = 240, xLabels = null, unit = '', title = '', yMin = null} = {}) {
        const pts = series.flatMap(s => s.points.filter(p => Number.isFinite(p[1])));
        if (!pts.length) return '';
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const x0 = xLabels ? 0 : Math.min(...xs), x1 = xLabels ? Math.max(1, xLabels.length - 1) : Math.max(...xs), y0 = yMin ?? Math.min(0, ...ys), y1 = Math.max(...ys, y0 + 1);
        const L = 46, R = 10, Tp = 18, B = 26, pw = w - L - R, ph = h - Tp - B;
        const X = x => L + (x1 === x0 ? pw / 2 : (x - x0) / (x1 - x0) * pw), Y = y => Tp + ph - (y - y0) / (y1 - y0) * ph;
        const ticks = 4, grid = Array.from({length: ticks + 1}, (_, i) => y0 + (y1 - y0) * i / ticks);
        const cls = ['cv-s1', 'cv-s2', 'cv-s3', 'cv-s4'];
        const body = series.map((s, si) => {
            const P0 = s.points.filter(p => Number.isFinite(p[1]));
            if (s.bar) { const bw = Math.max(4, pw / Math.max(12, P0.length) * 0.35); return P0.map(p => `<rect class="${cls[si % 4]}" x="${(X(p[0]) - bw / 2 + (si - 0.5) * bw * 0.9).toFixed(1)}" y="${Y(Math.max(0, p[1])).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.abs(Y(p[1]) - Y(0)).toFixed(1)}"><title>${esc(`${s.label} : ${p[1]}${unit}`)}</title></rect>`).join(''); }
            return `<polyline class="${cls[si % 4]} cv-line" fill="none" points="${P0.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>${P0.length < 60 ? P0.map(p => `<circle class="${cls[si % 4]}" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3"><title>${esc(`${s.label} : ${p[1]}${unit}`)}</title></circle>`).join('') : ''}`;
        }).join('');
        const xl = xLabels ? xLabels.map((l, i) => `<text x="${X(i).toFixed(1)}" y="${h - 8}" text-anchor="middle" class="cv-ax">${esc(l)}</text>`).join('') : '';
        const legend = series.length > 1 ? series.map((s, si) => `<tspan class="${cls[si % 4]}-t">■ ${esc(s.label)}</tspan>`).join('  ') : '';
        return `<svg class="cv-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg"><title>${esc(title)}</title>${grid.map(g => `<line class="cv-grid" x1="${L}" x2="${w - R}" y1="${Y(g).toFixed(1)}" y2="${Y(g).toFixed(1)}"/><text class="cv-ax" x="${L - 4}" y="${(Y(g) + 4).toFixed(1)}" text-anchor="end">${esc(String(Math.round(g * 10) / 10).replace('.', ','))}</text>`).join('')}${body}${xl}${legend ? `<text class="cv-ax" x="${L}" y="12">${legend}</text>` : ''}</svg>`;
    }
    /** une carte (le composant des cartes de l'app) ; nb : sans tuile, rien ne part sur Internet */
    const mapHtml = (points, paths, o = {}) => (ext.miniMap ? ext.miniMap(points, paths, {height: 360, ...o}) : notice('info', 'La carte n’est pas prête.'));

    /* ═════════ l'accueil ═════════ */
    async function home(token) {
        const w = ws(); if (!w) return; S.key = ''; S.rec = 0;
        const acts = [btn(`⚙️ ${T('Choisir mes carnets')}`, 'data-cv-choose')];
        w.innerHTML = `<section class="page cv-page">${pageHead('Carnets de la vie', '📒', 'Des carnets pour la vie de tous les jours, dans l’esprit du suivi des animaux : fiches, entrées datées, photos, rappels, courbes et cartes.', acts)}
            <form class="cv-search" data-cv-hsearch role="search"><label class="sr-only" for="cv-hq">${esc(T('Chercher dans tous les carnets'))}</label><input id="cv-hq" type="search" name="q" value="${esc(S.hq)}" placeholder="${esc(T('🔍 Chercher dans tous les carnets (carton des papiers, perceuse…)'))}" autocomplete="off"><button type="submit" class="button small">${esc(T('Chercher'))}</button></form>
            <div data-cv-hres></div>${RO() ? `<p class="cv-ro">${esc(T('👁 Lecture seule : les carnets confidentiels ne sont pas montrés ici.'))}</p>` : ''}<div data-cv-body>${UI().spinner ? UI().spinner(T('Lecture…')) : ''}</div></section>`;
        let H; try { H = await get('home'); } catch (e) { w.querySelector('[data-cv-body]').innerHTML = notice('error', e.message); return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const C = H.carnets || {};
        const due = (H.due || []).filter(x => !(x.conf && RO()));
        const dueHtml = due.length ? `<section class="cv-sec"><h3>⏰ ${esc(T('À venir'))}</h3><ul class="cv-list">${due.slice(0, 10).map(x => `<li class="${x.late ? 'is-late' : ''}"><button type="button" class="link-button" data-cv-open="${esc(x.carnet)}" data-cv-rec="${Number(x.parent_id || (x.auto ? x.id : 0))}">${CARNETS[x.carnet]?.icon || '📒'} ${esc(x.conf ? T(x.title) : x.title)}</button> <small class="muted">${esc(x.late ? T('en retard : {d}', {d: dFr(x.date)}) : dFr(x.date))}</small></li>`).join('')}</ul></section>` : '';
        const grid = GROUPS.map(([g, gi, gl]) => {
            const list = Object.entries(CARNETS).filter(([k, c]) => c.group === g && shown(k) && !(c.conf && RO()));
            if (!list.length) return '';
            return `<h3 class="cv-gh">${gi} ${esc(T(gl))}</h3><div class="cv-cards">${list.map(([k, c]) => { const n = C[k] || {}; const tags = [c.conf ? `🔒 ${T('confidentiel')}` : '', c.share ? `🖧 ${T('partagé')}` : '', c.secret ? `🤫 ${T('coins secrets')}` : ''].filter(Boolean);
                return `<article class="cv-card"><button type="button" class="cv-card-open" data-cv-open="${k}"><span class="cv-card-ico" aria-hidden="true">${c.icon}</span><b>${esc(T(c.title))}</b><small>${esc(n.rec || n.ent ? T('{r} fiches · {e} entrées', {r: String(n.rec || 0), e: String(n.ent || 0)}) : T('Vide pour l’instant'))}</small>${tags.length ? `<small class="cv-tags">${esc(tags.join(' · '))}</small>` : ''}</button></article>`; }).join('')}</div>`;
        }).join('');
        w.querySelector('[data-cv-body]').innerHTML = `${dueHtml}${grid || empty('Tous les carnets sont cachés : ⚙️ Choisir mes carnets pour en montrer.')}`;
        if (S.hq) homeSearch(S.hq);
    }
    async function homeSearch(q) {
        S.hq = q; const box = ws()?.querySelector('[data-cv-hres]'); if (!box) return;
        if (String(q).trim().length < 2) { box.innerHTML = ''; return; }
        let r; try { r = await get('search', {q}); } catch (e) { box.innerHTML = notice('error', e.message); return; }
        const L = (r.items || []).filter(x => CARNETS[x.carnet]);
        box.innerHTML = `<section class="cv-sec"><h3>🔍 ${esc(T('Trouvé dans les carnets'))}</h3>${L.length ? `<ul class="cv-list">${L.map(x => `<li><button type="button" class="link-button" data-cv-open="${esc(x.carnet)}" data-cv-rec="${x.kind === 'rec' ? x.id : x.parent_id}">${CARNETS[x.carnet].icon} ${esc(x.title || T('sans titre'))}</button> <small class="muted">${esc(T(CARNETS[x.carnet].title))}${x.date ? ' · ' + esc(dFr(x.date)) : ''}</small></li>`).join('')}</ul>` : empty('Rien trouvé.', '🔍')}</section>`;
    }

    /* ═════════ un carnet ═════════ */
    async function reload() { if (!S.key) return draw(); try { S.D = await get('all', {carnet: S.key}); } catch (e) { toast(e.message, 'error'); } paint(); }
    async function carnet(token) {
        const w = ws(), d = def(); if (!w || !d) return;
        if (d.conf && RO()) { w.innerHTML = `<section class="page cv-page">${pageHead(d.title, d.icon, d.help)}${lockHtml()}<p>${btn(`← ${T('Tous les carnets')}`, 'data-cv-home')}</p></section>`; return; }
        w.innerHTML = `<section class="page cv-page" data-cv-carnet="${S.key}"><div data-cv-body>${UI().spinner ? UI().spinner(T('Lecture…')) : ''}</div></section>`;
        try { S.D = await get('all', {carnet: S.key}); } catch (e) { w.querySelector('[data-cv-body]').innerHTML = `${notice('error', e.message)}<p>${btn(`← ${T('Tous les carnets')}`, 'data-cv-home')}</p>`; return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        if (S.D.locked) { w.querySelector('[data-cv-body]').innerHTML = lockHtml(); return; }
        setPref('last', S.key);
        paint();
    }
    const TABS = d => [['fiches', '📋', 'Fiches'], ['journal', '🗓', 'Journal'], ['rappels', '⏰', 'Rappels'], ...(d.views || []).filter(v => VIEWS[v]).map(v => [v, VIEWS[v].icon, VIEWS[v].label])];
    function paint() {
        const w = ws(), d = def(); if (!w || !d || !S.D) return;
        const host = w.querySelector('[data-cv-body]'); if (!host) return;
        if (S.rec && !byId(S.rec)) S.rec = 0;
        const ro = RO() || S.D.ro;
        const tabs = TABS(d); if (!tabs.some(t => t[0] === S.tab)) S.tab = 'fiches';
        const acts = [btn(`← ${T('Tous les carnets')}`, 'data-cv-home'), btn(`🖨 ${T('Imprimer')}`, 'data-cv-print'), ...(d.share ? [btn(`📤 ${T('Partager')}`, 'data-cv-share')] : [])];
        const links = (d.links || []).map(([l, target]) => btn(T(l), `data-cv-link="${esc(target)}"`)).join('');
        host.innerHTML = `${pageHead(d.title, d.icon, d.help, acts)}${d.conf ? `<p class="cv-conf">🔒 ${esc(T('Confidentiel : chiffré sur cet ordinateur, jamais montré aux invités ni en consultation, jamais exporté.'))}</p>` : ''}${ro ? `<p class="cv-ro">${esc(T('👁 Lecture seule.'))}</p>` : ''}
            ${links ? `<div class="cv-acts cv-links">${links}</div>` : ''}${!ro && items().some(x => x.unreadable) ? `<div data-csec="ferme" data-csec-g="${S.key}" hidden></div>` : ''}
            ${S.rec ? recPage(byId(S.rec), ro) : `<nav class="cv-tabs" role="tablist">${tabs.map(([k, i, l]) => `<button type="button" role="tab" aria-selected="${k === S.tab}" class="${k === S.tab ? 'is-on' : ''}" data-cv-tab="${k}">${i} ${esc(T(l))}</button>`).join('')}</nav><div class="cv-tabbody" data-cv-tabbody>${tabBody(d, ro)}</div>`}`;
        if (!S.rec && VIEWS[S.tab]) { const box = host.querySelector('[data-cv-view]'); try { VIEWS[S.tab].render(box, ctx()); } catch (e) { box.innerHTML = notice('error', e.message || String(e)); } }
        thumbs(host);
        ext.carnetsSecours?.place(host); // 🔒 « Ouvrir mes carnets fermés » (app-carnets-vie.js)
    }
    const ctx = () => ({key: S.key, def: def(), D: S.D, recs: recs(), items: items(), entsOf, remsOf, filesOf, byId, ro: RO() || !!S.D?.ro, today: S.D?.today || today(), U});
    function tabBody(d, ro) {
        if (VIEWS[S.tab]) return `<div data-cv-view></div>`;
        if (S.tab === 'journal') {
            const L = items().filter(i => i.kind === 'ent').sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
            const free = (d.free || []).map(k => entDef(d, k) ? btn(`＋ ${T(entDef(d, k).label)}`, `data-cv-addent="${k}" data-cv-parent="0"`, '') : '').join('');
            return `${!ro && free ? `<div class="cv-acts">${free}</div>` : ''}${L.length ? `<ul class="cv-entries">${L.slice(0, 400).map(e => entLi(d, e, true, ro)).join('')}</ul>` : empty(free ? 'Aucune entrée pour l’instant : ＋ pour en ajouter une.' : 'Aucune entrée pour l’instant : ouvre une fiche et ajoute-lui une entrée.', '🗓')}`;
        }
        if (S.tab === 'rappels') {
            const L = remsOf(null);
            return `${!ro ? `<div class="cv-acts">${btn(`＋ ${T('Rappel')}`, 'data-cv-addrem data-cv-parent="0"', '')}</div>` : ''}${L.length ? `<ul class="cv-rems">${L.map(r => remLi(r, ro)).join('')}</ul>` : empty('Aucun rappel. ＋ Rappel : une date, et s’il revient chaque année, tous les N mois ou N jours.', '⏰')}`;
        }
        // 📋 les fiches
        const L = recs().filter(r => K.matches(r, S.q));
        const adds = (d.types || []).map(t => btn(`＋ ${T(t.label)}`, `data-cv-addrec="${t.k}"`, '')).join('');
        return `${!ro && adds ? `<div class="cv-acts">${adds}${(d.types || []).some(t => t.gpx) ? `<label class="button small secondary cv-filebtn">⤒ ${esc(T('Importer une trace GPX'))}<input type="file" data-cv-gpxnew accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden></label>` : ''}</div>` : ''}
            ${recs().length > 6 ? `<label class="cv-filter"><span class="sr-only">${esc(T('Filtrer'))}</span><input type="search" data-cv-q value="${esc(S.q)}" placeholder="${esc(T('🔍 Filtrer ce carnet'))}"></label>` : ''}
            ${!(d.types || []).length ? empty('Ce carnet se tient jour par jour : onglet 🗓 Journal.', d.icon) : L.length ? `<div class="cv-cards">${L.map(r => recCard(d, r)).join('')}</div>` : empty(S.q ? 'Rien trouvé.' : 'Aucune fiche pour l’instant : ＋ pour commencer.', d.icon)}`;
    }
    function summary(ty, it) { return ty.fields.filter(f => f.k !== 'title' && !f.adv && f.t !== 'long' && f.t !== 'spot').map(f => { const v = valueHtml(f, it.data?.[f.k]); return v ? `<span>${v}</span>` : ''; }).filter(Boolean).slice(0, 3).join(' · '); }
    function recCard(d, r) {
        const ty = typeOf(d, r), ph = filesOf(r.id).find(f => /^image\//.test(f.mime)), next = remsOf(r.id).find(x => !x.data?.done);
        return `<article class="cv-card"><button type="button" class="cv-card-open" data-cv-rec-open="${r.id}">${ph ? `<span class="cv-thumb" data-cv-thumb="${ph.id}" aria-hidden="true"></span>` : `<span class="cv-card-ico" aria-hidden="true">${ty?.icon || d.icon}</span>`}<b>${esc(r.unreadable ? T('🔒 Illisible sur cet ordinateur') : r.title || T('sans titre'))}</b>
            <small>${esc(T(ty?.label || ''))}${r.has_spot ? ' · 🤫 ' + esc(T('position secrète')) : ''}</small><small class="cv-sum">${ty ? summary(ty, r) : ''}</small>${next ? `<small class="cv-next${next.date < today() ? ' is-late' : ''}">⏰ ${esc(next.title)} · ${esc(dFr(next.date))}</small>` : ''}</button></article>`;
    }
    function entLi(d, e, withRec, ro) {
        const ed = entDef(d, e.data?.e) || {label: 'Entrée', icon: '📝', fields: []}, rec = withRec && e.parent_id ? byId(e.parent_id) : null;
        const vals = ed.fields.filter(f => f.k !== 'title').map(f => { const v = valueHtml(f, e.data?.[f.k]); return v ? `<span class="cv-kv"><small>${esc(T(f.l))}</small> ${v}</span>` : ''; }).filter(Boolean).join('');
        return `<li class="cv-entry"><div class="cv-entry-h"><span aria-hidden="true">${ed.icon}</span> <b>${esc(dFr(e.date))}</b> ${e.title ? `· ${esc(e.title)}` : `· ${esc(T(ed.label))}`}${rec ? ` <button type="button" class="link-button" data-cv-rec-open="${rec.id}">${esc(rec.title)}</button>` : ''}
            ${!ro ? `<span class="cv-entry-acts">${btn('✎', `data-cv-editent="${e.id}" aria-label="${esc(T('Modifier'))}" title="${esc(T('Modifier'))}"`)}${btn('🗑', `data-cv-del="${e.id}" aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}"`)}</span>` : ''}</div>${vals ? `<div class="cv-entry-b">${vals}</div>` : ''}</li>`;
    }
    function remLi(r, ro) {
        const d = r.data || {}, late = !d.done && r.date < today(), parent = r.parent_id ? byId(r.parent_id) : null;
        const every = d.every_days ? T('tous les {n} jours', {n: String(d.every_days)}) : d.every_months === 12 ? T('chaque année') : d.every_months ? T('tous les {n} mois', {n: String(d.every_months)}) : '';
        return `<li class="cv-rem${late ? ' is-late' : ''}${d.done ? ' is-done' : ''}">${!ro ? `<label class="cv-check"><input type="checkbox" data-cv-done="${r.id}"${d.done ? ' checked' : ''}><span class="sr-only">${esc(T('Fait'))}</span></label>` : ''}<span><b>${esc(r.title)}</b> <small>${esc(late ? T('en retard : {d}', {d: dFr(r.date)}) : dFr(r.date))}${every ? ' · 🔁 ' + esc(every) : ''}${d.last_done ? ' · ' + esc(T('fait le {d}', {d: dFr(d.last_done)})) : ''}</small>${parent && !S.rec ? ` <button type="button" class="link-button" data-cv-rec-open="${parent.id}">${esc(parent.title)}</button>` : ''}</span>
            ${!ro ? `<span class="cv-entry-acts">${btn('✎', `data-cv-editrem="${r.id}" aria-label="${esc(T('Modifier'))}" title="${esc(T('Modifier'))}"`)}${btn('🗑', `data-cv-del="${r.id}" aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}"`)}</span>` : ''}</li>`;
    }
    /** une fiche : ses champs, ses photos, ses entrées, ses rappels */
    function recPage(r, ro) {
        const d = def(), ty = typeOf(d, r); if (!r || !ty) return '';
        const rows = ty.fields.filter(f => f.k !== 'title').map(f => {
            if (f.t === 'spot') return r.has_spot ? `<tr><th>${esc(T(f.l))}</th><td>${ro ? `🔒 ${esc(T('Cachée en consultation.'))}` : `<button type="button" class="cv-spot" data-cv-spot="${r.id}" aria-label="${esc(T('Montrer la position secrète (sur cet écran seulement)'))}"><span class="cv-blur">45.00000, 3.00000</span> <small>👁 ${esc(T('Cliquer pour voir'))}</small></button>`}</td></tr>` : '';
            const v = valueHtml(f, r.data?.[f.k]); return v ? `<tr><th>${esc(T(f.l))}</th><td>${v}</td></tr>` : ''; }).join('');
        const files = filesOf(r.id);
        const ents = entsOf(r.id), rems = remsOf(r.id);
        const track = r.data?.track;
        return `<div class="cv-acts">${btn(`← ${T('Toutes les fiches')}`, 'data-cv-back')}${!ro ? btn(`✎ ${T('Modifier')}`, `data-cv-editrec="${r.id}"`, '') + btn(`🗑 ${T('Retirer')}`, `data-cv-del="${r.id}"`) : ''}${btn(`🖨 ${T('Imprimer la fiche')}`, `data-cv-printrec="${r.id}"`)}${VIEWS['rec_' + S.key]?.button ? VIEWS['rec_' + S.key].button(r, ctx()) : ''}</div>
            <section class="cv-head"><h2>${esc(ty.icon)} ${esc(r.unreadable ? T('🔒 Illisible sur cet ordinateur') : r.title || T('sans titre'))}</h2><p class="muted">${esc(T(ty.label))}${r.date ? ' · ' + esc(dFr(r.date)) : ''}</p>${rows ? `<table class="cv-table"><tbody>${rows}</tbody></table>` : ''}</section>
            ${track ? `<section class="cv-sec"><h3>🥾 ${esc(T('La trace'))}</h3><p>${esc(T('{km} km · D+ {up} m · D− {down} m', {km: String(r.data.km ?? '').replace('.', ','), up: String(r.data.up ?? 0), down: String(r.data.down ?? 0)}))}</p>${mapHtml([], [{coords: track.map(p => [p[0], p[1]]), color: '#c2410c'}], {height: 320})}${VIEWS.profile ? `<div data-cv-profile="${r.id}"></div>` : ''}</section>` : ''}
            ${VIEWS['rec_' + S.key]?.render ? `<div data-cv-recview="${r.id}"></div>` : ''}
            <section class="cv-sec"><h3>📷 ${esc(T('Photos et fichiers'))}</h3>${files.length ? `<div class="cv-files">${files.map(f => `<figure class="cv-fig">${/^image\//.test(f.mime) ? `<button type="button" class="cv-thumb cv-thumb-l" data-cv-thumb="${f.id}" data-cv-fopen="${f.id}" aria-label="${esc(f.name)}"></button>` : `<button type="button" class="button small secondary" data-cv-fopen="${f.id}">📄 ${esc(f.name)}</button>`}<figcaption>${esc(f.name)}${!ro ? ` ${btn('🗑', `data-cv-fdel="${f.id}" aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}"`)}` : ''}</figcaption></figure>`).join('')}</div>` : empty('Aucune photo ni fichier.', '📷')}
                ${!ro ? `<label class="button small secondary cv-filebtn">＋ ${esc(T('Ajouter une photo ou un fichier'))}<input type="file" data-cv-fadd="${r.id}" accept="image/*,application/pdf,.pdf,.txt,.gpx,audio/*" multiple hidden></label>` : ''}</section>
            ${(ty.ents || []).length ? `<section class="cv-sec"><h3>🗓 ${esc(T('Entrées'))}</h3>${!ro ? `<div class="cv-acts">${ty.ents.map(k => entDef(d, k) ? btn(`＋ ${T(entDef(d, k).label)}`, `data-cv-addent="${k}" data-cv-parent="${r.id}"`, '') : '').join('')}</div>` : ''}${ents.length ? `<ul class="cv-entries">${ents.map(e => entLi(d, e, false, ro)).join('')}</ul>` : empty('Aucune entrée.', '🗓')}</section>` : ''}
            ${ty.rems || rems.length ? `<section class="cv-sec"><h3>⏰ ${esc(T('Rappels'))}</h3>${!ro ? `<div class="cv-acts">${btn(`＋ ${T('Rappel')}`, `data-cv-addrem data-cv-parent="${r.id}"`, '')}</div>` : ''}${rems.length ? `<ul class="cv-rems">${rems.map(x => remLi(x, ro)).join('')}</ul>` : empty('Aucun rappel.', '⏰')}</section>` : ''}`;
    }
    /** les miniatures, lues une à une (le contenu n'est jamais dans la liste) */
    function thumbs(host) {
        host.querySelectorAll('[data-cv-thumb]').forEach(async el => { try { const f = await fileData(Number(el.dataset.cvThumb)); if (/^data:image\//.test(f.data)) { const img = document.createElement('img'); img.src = f.data; img.alt = ''; img.loading = 'lazy'; el.replaceChildren(img); } } catch (_) { el.textContent = '🔒'; } });
        const pr = host.querySelector('[data-cv-profile]'); if (pr && VIEWS.profile) { const r = byId(Number(pr.dataset.cvProfile)); if (r) VIEWS.profile.render(pr, {...ctx(), rec: r}); }
        const rv = host.querySelector('[data-cv-recview]'); if (rv && VIEWS['rec_' + S.key]?.render) { const r = byId(Number(rv.dataset.cvRecview)); if (r) VIEWS['rec_' + S.key].render(rv, {...ctx(), rec: r}); }
    }
    /** une photo réduite sur cet ordinateur (1 600 px au plus, JPEG) */
    const shrink = file => new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); let q = 0.85, out = c.toDataURL('image/jpeg', q); while (out.length > 2500000 && q > 0.3) { q -= 0.15; out = c.toDataURL('image/jpeg', q); } res(out); }; img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(T('Image illisible.'))); }; img.src = url; });
    const asDataUrl = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error(T('Fichier illisible.'))); r.readAsDataURL(file); });
    async function addFiles(itemId, files) {
        const added = [];
        for (const f of files) {
            let data = /^image\/(jpeg|png|webp)$/.test(f.type) ? await shrink(f) : await asDataUrl(f);
            if (/\.gpx$/i.test(f.name)) data = data.replace(/^data:[^;]*;/, 'data:application/gpx+xml;');
            const r = await post('file_add', {item_id: itemId, name: f.name.slice(0, 160), data}); added.push(r.id);
        }
        if (added.length) undo(T('{n} fichier(s) ajouté(s).', {n: String(added.length)}), async () => { for (const id of added) await post('file_delete', {id}); await reload(); }, async () => { for (const id of added) await post('file_restore', {id}); await reload(); });
        await reload();
    }

    /* ═════════ 🖨 imprimer (jamais une position secrète ni une trace brute) ═════════ */
    function recPrint(d, r) {
        const ty = typeOf(d, r); if (!ty) return '';
        const rows = ty.fields.filter(f => f.k !== 'title' && f.t !== 'spot').map(f => { const v = valueHtml(f, r.data?.[f.k]); return v ? `<tr><th>${esc(T(f.l))}</th><td>${v}</td></tr>` : ''; }).join('');
        const ents = entsOf(r.id).map(e => { const ed = entDef(d, e.data?.e) || {fields: [], label: ''}; return `<p class="e">${esc(dFr(e.date))} — ${esc(e.title || T(ed.label))} ${ed.fields.filter(f => f.k !== 'title').map(f => { const v = valueHtml(f, e.data?.[f.k]); return v ? `· ${esc(T(f.l))} : ${v}` : ''; }).join(' ')}</p>`; }).join('');
        const rems = remsOf(r.id).filter(x => !x.data?.done).map(x => `<p class="e">⏰ ${esc(x.title)} — ${esc(dFr(x.date))}</p>`).join('');
        return `<h2>${esc(ty.icon)} ${esc(r.title)}</h2>${rows ? `<table>${rows}</table>` : ''}${ents}${rems}`;
    }
    function printCarnet(onlyId = 0) {
        const d = def(); if (!d || !S.D) return;
        const L = onlyId ? [byId(onlyId)].filter(Boolean) : recs();
        const free = onlyId ? '' : items().filter(i => i.kind === 'ent' && !i.parent_id).map(e => { const ed = entDef(d, e.data?.e) || {fields: [], label: ''}; return `<p class="e">${esc(dFr(e.date))} — ${esc(e.title || T(ed.label))} ${ed.fields.map(f => { const v = valueHtml(f, e.data?.[f.k]); return v ? `· ${v}` : ''; }).join(' ')}</p>`; }).join('');
        printHtml(T(d.title), `<h1>${d.icon} ${esc(T(d.title))}</h1>${L.map(r => recPrint(d, r)).join('')}${free ? `<h2>🗓 ${esc(T('Journal'))}</h2>${free}` : ''}`);
    }

    /* ═════════ 📤 partager (fichier ou réseau local ; rien en ligne) ═════════ */
    function shareDialog() {
        const d = def();
        return dialog({eyebrow: `${d.icon} 📤 ${T('PARTAGER')}`, title: T('Partager « {t} »', {t: T(d.title)}),
            body: `<p class="muted">${esc(T('Rien ne part sur Internet. Les fiches de personnes ne voyagent pas : seulement les noms écrits.'))}</p>${radios('how', [['file', '📁 Par un fichier', 'marche partout, même par clé USB ou courriel', 'à renvoyer après chaque changement'], ['lan', '🖧 Par le réseau local', 'toujours à jour, sur les ordinateurs de la maison', 'en lecture seule pour les invités']], 'file')}
                <label class="button small secondary cv-filebtn">⤒ ${esc(T('Recevoir un fichier .lccarnet'))}<input type="file" data-cv-recv accept=".lccarnet,.json,application/json" hidden></label>`,
            submitLabel: T('Continuer'),
            onSubmit: async form => {
                const how = form.querySelector('[name=how]:checked')?.value || 'file';
                if (how === 'lan') { if (ext.openReseauLocal) ext.openReseauLocal(); else toast(T('Réglages → Données → 🖧 Plusieurs ordinateurs.')); return; }
                const pk = await get('share', {carnet: S.key});
                const blob = new Blob([JSON.stringify(pk)], {type: 'application/json'}), a = document.createElement('a');
                a.href = URL.createObjectURL(blob); a.download = `${S.key}-${today()}.lccarnet`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
                toast(T('Fichier prêt : {n} lignes.', {n: String(pk.items?.length || 0)}), 'success');
            }});
    }
    async function receive(file) {
        let pk; try { pk = JSON.parse(await file.text()); } catch (_) { throw new Error(T('Ce fichier n’est pas un carnet partagé.')); }
        const r = await post('share_apply', {package: pk});
        undo(T('Carnet reçu : {a} ajoutés, {r} mis à jour.', {a: String(r.added.length), r: String(r.replaced.length)}), async () => { await post('share_undo', {receipt: r}); await reload(); }, async () => { await post('share_apply', {package: pk}); await reload(); });
        if (r.carnet && r.carnet !== S.key) { S.key = r.carnet; S.rec = 0; return carnet(); }
        await reload();
    }

    /* ═════════ les liens vers ce qui existe déjà ═════════ */
    function follow(target) {
        const [kind, key] = String(target).split(':');
        if (kind === 'tresor') { if (ext.tresors?.open) return ext.tresors.open(key); A().setModule?.('tresors'); return; }
        if (kind === 'vf') { if (ext.vieFamille?.open) return ext.vieFamille.open(key); toast(T('Cette page n’est pas encore prête.'), 'error'); return; }
        if (kind === 'list') { const st = A().state; if (!st) return; st.listType = key; if (st.module === 'listes') { A().renderSidebar?.(); A().renderList?.(++st.workspaceToken); } else A().setModule?.('listes'); }
    }

    /* ═════════ les clics ═════════ */
    const inCv = el => !!el.closest?.('.cv-page') || !!el.closest?.('dialog.h-modal');
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || !inCv(t)) return;
        const q = s => t.closest(s);
        try {
            let b;
            if ((b = q('[data-cv-open]'))) { S.key = b.dataset.cvOpen; S.rec = Number(b.dataset.cvRec) || 0; S.tab = 'fiches'; S.q = ''; return carnet(); }
            if (q('[data-cv-home]')) { S.key = ''; S.D = null; return home(); }
            if (q('[data-cv-choose]')) return chooseDialog();
            if ((b = q('[data-cv-tab]'))) { S.tab = b.dataset.cvTab; return paint(); }
            if ((b = q('[data-cv-rec-open]'))) { S.rec = Number(b.dataset.cvRecOpen); paint(); ws()?.scrollTo?.(0, 0); return; }
            if (q('[data-cv-back]')) { S.rec = 0; return paint(); }
            if (q('[data-cv-print]')) return printCarnet();
            if ((b = q('[data-cv-printrec]'))) return printCarnet(Number(b.dataset.cvPrintrec));
            if (q('[data-cv-share]')) return shareDialog();
            if ((b = q('[data-cv-link]'))) return follow(b.dataset.cvLink);
            if (RO()) return;
            if ((b = q('[data-cv-addrec]'))) return recDialog(b.dataset.cvAddrec);
            if ((b = q('[data-cv-editrec]'))) return recDialog('', byId(Number(b.dataset.cvEditrec)));
            if ((b = q('[data-cv-addent]'))) return entDialog(b.dataset.cvAddent, Number(b.dataset.cvParent) || 0);
            if ((b = q('[data-cv-editent]'))) { const it = byId(Number(b.dataset.cvEditent)); return it && entDialog(it.data?.e, it.parent_id, it); }
            if ((b = q('[data-cv-addrem]'))) return remDialog(Number(b.dataset.cvParent) || 0);
            if ((b = q('[data-cv-editrem]'))) { const it = byId(Number(b.dataset.cvEditrem)); return it && remDialog(it.parent_id, it); }
            if ((b = q('[data-cv-del]'))) { const it = byId(Number(b.dataset.cvDel)); if (!it) return; await remove(it.id, it.title); if (S.rec === it.id) S.rec = 0; return reload(); }
            if ((b = q('[data-cv-fdel]'))) { const id = Number(b.dataset.cvFdel); await post('file_delete', {id}); undo(T('Fichier retiré.'), async () => { await post('file_restore', {id}); await reload(); }, async () => { await post('file_delete', {id}); await reload(); }); return reload(); }
        } catch (err) { toast(err?.message || String(err), 'error'); }
    });
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || !inCv(t)) return;
        const fo = t.closest('[data-cv-fopen]');
        if (fo) { try { const f = await fileData(Number(fo.dataset.cvFopen)); const w = window.open('', '_blank'); if (w) { w.opener = null; if (/^data:image\//.test(f.data)) { const img = w.document.createElement('img'); img.src = f.data; img.alt = f.name; img.style.maxWidth = '100%'; w.document.body.appendChild(img); } else { const a = w.document.createElement('a'); a.href = f.data; a.download = f.name; a.textContent = '⤓ ' + f.name; w.document.body.appendChild(a); } } } catch (err) { toast(err.message, 'error'); } return; }
        const sp = t.closest('[data-cv-spot]');
        if (sp && !RO()) { // 🎣 sur cet écran seulement, au clic ; jamais en consultation
            if (sp.classList.contains('is-shown')) { sp.classList.remove('is-shown'); sp.querySelector('.cv-blur').textContent = '45.00000, 3.00000'; return; }
            try { const r = await get('spot', {id: Number(sp.dataset.cvSpot)}); if (!r.spot) return toast(T('Aucune position gardée.'), 'error'); sp.querySelector('.cv-blur').textContent = `${r.spot.lat.toFixed(5)}, ${r.spot.lon.toFixed(5)}`; sp.classList.add('is-shown'); } catch (err) { toast(err.message, 'error'); }
        }
    });
    document.addEventListener('change', async e => {
        const t = e.target; if (!t.closest || !inCv(t)) return;
        try {
            if (t.matches('[data-cv-done]')) { const id = Number(t.dataset.cvDone), r = await post('done', {id, done: t.checked}); undo(r.next && r.next !== r.prev.date && t.checked ? T('Fait. Prochaine fois : {d}.', {d: dFr(r.next)}) : T('Rappel mis à jour.'), async () => { await post('save', {id, ...r.prev}); await reload(); }); return reload(); }
            if (t.matches('[data-cv-fadd]') && t.files?.length) return addFiles(Number(t.dataset.cvFadd), [...t.files]);
            if (t.matches('[data-cv-recv]') && t.files?.[0]) { t.closest('dialog')?.close(); return receive(t.files[0]); }
            if (t.matches('[data-cv-gpxnew]') && t.files?.[0]) {
                const g = K.gpx(await t.files[0].text()), name = g.name || t.files[0].name.replace(/\.gpx$/i, '');
                const r = await save({carnet: S.key, kind: 'rec', title: name, date: g.date || '', data: {t: (def().types || []).find(x => x.gpx)?.k || '', day: g.date || '', track: g.points, km: g.km, up: g.up, down: g.down, emin: g.min, emax: g.max, _p: [], _pl: [], _h: []}}, 'Randonnée importée.');
                S.rec = r.id; return reload();
            }
        } catch (err) { toast(err?.message || String(err), 'error'); }
    });
    document.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-cv-q]')) { S.q = t.value; const host = ws()?.querySelector('[data-cv-tabbody]'); if (host) { const pos = t.selectionStart; host.innerHTML = tabBody(def(), RO() || !!S.D?.ro); const n = host.querySelector('[data-cv-q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } thumbs(host); } } });
    document.addEventListener('submit', e => { const f = e.target.closest?.('[data-cv-hsearch]'); if (f) { e.preventDefault(); homeSearch(f.querySelector('[name=q]').value); } });

    /* ═════════ l'entrée ═════════ */
    function draw(token) { return S.key ? carnet(token) : home(token); }
    async function render(token, go = {}) {
        if (go.key !== undefined && go.key !== null && ('key' in go)) {
            if (go.key && CARNETS[go.key]) { S.key = go.key; S.rec = Number(go.rec) || 0; S.tab = go.tab || (go.rem ? 'rappels' : 'fiches'); S.q = ''; }
            else if (go.key === '') { S.key = ''; }
        }
        if (go.rem && S.key) { S.tab = 'rappels'; S.rec = 0; }
        return draw(token);
    }
    const U = {T, esc, dFr, euro, btn, empty, notice, radios, chart, mapHtml, printHtml, toLayout, layoutBtn, get, post, save, remove, undo, reload, toast, valueHtml, personName, placeName, ids, today, entDef, typeOf, MONTHS, S};
    ext.carnetsVieUI = {render, U, open: (k, o) => ext.carnetsVie?.open(k, o)};
})();
