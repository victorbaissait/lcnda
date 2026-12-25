/* LCNDA — 🐾 Suivi des animaux, « encore 20 idées » (maquette validée docs/design/suivi-animaux-complet.html, section 2) :
 *  🐴 maréchal-ferrant et parage · ✂️ toilettage et tonte (poids de la laine) · ⚖️ note d'état corporel (à côté de la courbe du poids) ·
 *  🧳 préparer un voyage · 🚑 fiche urgence (A4) · 🥚 couveuse · 🗓 calendrier des travaux · 🏠 plan des lieux (glisser un animal, ↶) ·
 *  🤝 famille d'accueil (adoptant privé) · 📷 photos de piège photo en lot (EXIF, passages) · 🐾 indices de présence · 🎙 le son
 *  (spectrogramme sur l'ordinateur) · ✏️ croquis de terrain · 🌡 alerte chaleur et gel (prévisions MET Norway, demandées au clic
 *  seulement) · 🕰 les animaux de la famille à travers le temps · 📜 les bêtes des ancêtres · ⇆ comparer deux animaux · 🐄 les lots ·
 *  🔔 l'identification à jour · 📖 le livret de l'animal.
 * Le serveur : lib/suivi_plus2.php (api.php?action=suivi_plus2 / suivi_plus2_write). Style : assets/css/suivi-plus2.css.
 * Réutilise : LCNDA_PHOTOMETA.readEmbedded (EXIF), LCNDA_EPO.spectrogram (son), LCNDA_MEDIA_PICKER.importMediaFile (médias),
 * les rappels du suivi (sp_remind_set), ext.suiviPlus.toLayout (📐 atelier de mise en page), UI.printDocument (impression).
 * Le moteur (sans écran) se charge aussi dans Node : require('./heritage-suivi-plus2.js') (tests/test-suivi-plus2.js).
 * Réglages (⚙️ Réglages des animaux) : localStorage « genealogie-suivi-plus2 ». Aucune requête vers Internet.
 */
(function (root) {
    'use strict';
    /* ═════════════════════════════ Le moteur (pur) ═════════════════════════════ */
    const pad = n => String(n).padStart(2, '0');
    const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const parseIso = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)) : null; };
    const addDays = (iso, n) => { const d = parseIso(iso); if (!d) return ''; d.setUTCDate(d.getUTCDate() + Number(n || 0)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
    const diffDays = (a, b) => { const x = parseIso(a), y = parseIso(b); return x && y ? Math.round((y - x) / 86400000) : NaN; };
    const toIso = t => { const s = String(t || '').trim(); let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (m) return s; m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s); return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : ''; };
    const frOf = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };

    /** 🥚 durées d'incubation INDICATIVES (jours) ; elles se règlent dans ⚙️ Réglages avancés */
    const INCUB = {poule: [21, '🐔', 'Poule'], caille: [17, '🐦', 'Caille'], cane: [28, '🦆', 'Cane'], oie: [30, '🪿', 'Oie'], dinde: [28, '🦃', 'Dinde'], pintade: [27, '🐓', 'Pintade'], autre: [21, '🥚', 'Autre']};
    /** le plan d'une couvée : mirage vers J7 et J14, arrêt du retournement 3 jours avant, éclosion prévue (indicatif) */
    function hatchPlan(species, start, own = {}) {
        const days = Number(own[species]) || (INCUB[species] || INCUB.autre)[0];
        if (!toIso(start)) return null;
        const s = toIso(start);
        return {species, start: s, days, candle1: addDays(s, 7), candle2: addDays(s, Math.min(14, days - 4)), stopTurn: addDays(s, days - 3), due: addDays(s, days)};
    }
    const hatchDay = (plan, today) => (plan ? diffDays(plan.start, today) : NaN);

    /** 📷 les photos (avec t en ms) regroupées en passages : un écart de plus de gapMin minutes ouvre un nouveau passage */
    function groupPassages(items, gapMin = 5) {
        const gap = Math.max(0, Number(gapMin) || 0) * 60000;
        const list = (items || []).filter(x => Number.isFinite(x?.t)).slice().sort((a, b) => a.t - b.t);
        const out = []; let cur = null;
        for (const it of list) { if (!cur || it.t - cur.t1 > gap) { cur = {t0: it.t, t1: it.t, items: []}; out.push(cur); } cur.items.push(it); cur.t1 = it.t; }
        return out;
    }
    /** la date de prise d'une photo (EXIF « DateTimeOriginal ») lue par le lecteur de l'app → ms (heure locale de l'appareil) */
    function exifTime(u8, PM) {
        try { const r = PM?.readEmbedded?.(u8); const t = r?.exif?.taken || r?.xmp?.taken || ''; const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}):(\d{2}))?/.exec(t); return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime() : null; } catch (_) { return null; }
    }

    /** ⚖️ l'échelle de la note d'état : 1 à 9 (chien, chat, cheval) ou 1 à 5 (ferme, lapin, rongeur…) ; mots à nous */
    const BCS_NINE = ['chien', 'chat', 'cheval'];
    const bcsScale = (species, own = {}) => (own[species] === 5 || own[species] === 9 ? own[species] : BCS_NINE.includes(species) ? 9 : 5);
    function bcsWords(score, scale) {
        const r = (Number(score) - 1) / ((scale || 9) - 1); if (!Number.isFinite(r)) return '';
        return r < 0.15 ? 'Très maigre : os bien visibles de loin' : r < 0.35 ? 'Mince : côtes faciles à sentir, taille marquée' : r < 0.6 ? 'Juste bien : côtes senties sous une fine couche' : r < 0.85 ? 'Enveloppé : côtes difficiles à sentir' : 'Très gras : dépôts nets, plus de taille';
    }
    const bcsZone = (score, scale) => { const r = (Number(score) - 1) / ((scale || 9) - 1); return r < 0.35 ? 'low' : r < 0.6 ? 'ok' : 'high'; };

    /** prochaine visite : dernière + n semaines */
    const nextDue = (iso, weeks) => (toIso(iso) && Number(weeks) > 0 ? addDays(toIso(iso), Math.round(Number(weeks) * 7)) : '');
    /** 🗓 la prochaine fois qu'arrive un jour de l'année */
    function nextOccurrence(month, day, today) {
        const y = Number(String(today).slice(0, 4));
        for (let i = 0; i < 3; i++) { const last = new Date(Date.UTC(y + i, month, 0)).getUTCDate(), iso = `${y + i}-${pad(month)}-${pad(Math.min(day, last))}`; if (iso >= today) return iso; }
        return '';
    }

    /** les températures prévues ([heure ISO, °C]) → un jour par date (heure de l'ordinateur), à partir d'aujourd'hui */
    function forecastDays(series, now = new Date()) {
        const days = new Map(), first = isoOf(now);
        (Array.isArray(series) ? series : []).forEach(([time, t]) => {
            const d = new Date(time); if (Number.isNaN(d.getTime()) || !Number.isFinite(t)) return;
            const k = isoOf(d); if (k < first) return;
            const x = days.get(k) || {date: k, tmax: t, tmin: t}; x.tmax = Math.max(x.tmax, t); x.tmin = Math.min(x.tmin, t); days.set(k, x);
        });
        return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
    }
    /** 🌡 l'alerte : RIEN sans prévisions (aucune requête ici : elle lit ce qu'on lui donne) */
    async function weatherAlerts({meteo, on = true, outdoor = [], heat = 30, frost = 0, days = 3} = {}) {
        if (!on || !meteo) return {state: 'off', alerts: []};
        if (typeof meteo.forecast !== 'function') return {state: 'noforecast', alerts: []};
        if (!outdoor.length) return {state: 'nobody', alerts: []};
        let fc = []; try { fc = await meteo.forecast({days}); } catch (_) { return {state: 'error', alerts: []}; }
        const alerts = [];
        (Array.isArray(fc) ? fc : []).slice(0, days).forEach(d => {
            if (Number.isFinite(d?.tmax) && d.tmax >= heat) alerts.push({kind: 'heat', date: d.date, t: d.tmax});
            if (Number.isFinite(d?.tmin) && d.tmin <= frost) alerts.push({kind: 'frost', date: d.date, t: d.tmin});
        });
        return {state: alerts.length ? 'alert' : 'calm', alerts};
    }

    /** 📖 le livret : rien sur une personne vivante (maître, éleveur, vétérinaire) sans la case de consentement */
    function livretModel(sheet, {consent = false} = {}) {
        const d = sheet?.data || {};
        const owners = (sheet?.owners || []).filter(o => consent || o.living === false).map(o => ({name: o.name, role: o.role, from: o.from, to: o.to}));
        const hidden = (sheet?.owners || []).length - owners.length;
        const people = consent ? {breeder: d.breeder || '', affix: d.affix || '', vet: d.vet || ''} : {breeder: '', affix: d.affix || '', vet: ''};
        return {title: sheet?.title || '', identity: {species: d.species, breed: d.breed, sex: d.sex, color: d.color, birth: d.birth_date, microchip: d.microchip, tattoo: d.tattoo, passport: d.passport, ueln: d.ueln},
            health: {allergies: d.allergies || '', medical: d.medical || '', vaccines: d.vaccines || [], events: (sheet?.health || []).slice(0, 12)},
            pedigree: {sire: d.sire_name || '', dam: d.dam_name || ''}, habits: {food: d.food || '', habits: d.habits || '', character: d.character || ''},
            owners, hiddenOwners: hidden, people, media: sheet?.media || []};
    }
    /** 🤝 une ligne d'accueil prête à partir (export, colis, consultation) : jamais l'adoptant */
    const scrubFoster = r => { const o = {...(r || {})}; delete o.private_text; delete o.adopter; delete o.private; return o; };

    /** 🧳 la liste du voyage selon l'espèce (chien, chat, furet) ; les règles changent : on renvoie au site officiel */
    const TRAVEL = [['chip', 'Puce électronique lisible (posée avant le vaccin contre la rage)'], ['passport', 'Passeport européen pour animaux de compagnie, à jour'], ['rabies', 'Vaccin contre la rage valide (attendre le délai après la 1re injection)'],
        ['country', 'Règles du pays d’arrivée vérifiées sur le site officiel'], ['vet', 'Visite chez le vétérinaire avant le départ (si le pays le demande)'], ['kit', 'Gamelle, nourriture, laisse, cage de transport']];
    /** 🗓 modèles de travaux de l'année (modifiables) */
    const TEMPLATES = {
        poules: [['Nettoyage complet du poulailler', 3, 15], ['Traitement contre les poux rouges', 5, 1], ['Vérifier les clôtures contre le renard', 9, 15], ['Préparer l’abri pour l’hiver', 11, 1]],
        abeilles: [['Première visite de printemps', 3, 20], ['Poser les hausses', 4, 25], ['Récolte du miel', 7, 15], ['Traitement contre le varroa', 8, 20], ['Nourrissement d’automne', 9, 15]],
        moutons: [['Tonte', 5, 15], ['Parage des onglons', 4, 1], ['Rentrer le troupeau', 11, 15], ['Mise à l’herbe', 4, 15]],
        chevaux: [['Vaccins annuels', 3, 1], ['Rentrer les chevaux pour l’hiver', 11, 1], ['Vérifier les clôtures', 3, 15], ['Contrôle des dents', 9, 1]],
        compagnie: [['Rappel des vaccins', 1, 15], ['Traitement puces et tiques', 4, 1], ['Bilan chez le vétérinaire', 10, 1]]};

    /** ⚖️ pesée en série : l'écart avec la dernière pesée, en % ; « big » au-delà du seuil */
    const weighGap = (prev, g, pct = 10) => (Number(prev) > 0 && Number(g) > 0 ? (r => ({pct: Math.round(r * 1000) / 10, big: Math.abs(r * 100) >= pct}))((g - prev) / prev) : null);

    const CORE = {INCUB, hatchPlan, hatchDay, groupPassages, exifTime, bcsScale, bcsWords, bcsZone, nextDue, nextOccurrence, weatherAlerts, forecastDays, livretModel, scrubFoster, TRAVEL, TEMPLATES, weighGap, addDays, diffDays, toIso, frOf, isoOf};
    if (typeof module === 'object' && module.exports) module.exports = CORE;
    if (!root || !root.document) return;
    root.LCNDA_SUIVI_PLUS2 = CORE;

    /* ═════════════════════════════ La page ═════════════════════════════ */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    for (const key of ['personBlocks', 'dashboard', 'dashboardConfig']) ext[key] = ext[key] || {};
    const A = () => root.LCNDA_APP, UI = () => root.LCNDA_UI || {}, P = () => root.LCNDA_PICKER, SV = () => root.LCNDA_SUIVI;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    /** l'heure d'un passage devant le piège photo, dans la langue de l'app */
    const passAt = t => { const L = root.LCNDA_I18N, d = new Date(t); return L?.fmtDate ? `${L.fmtDate(d, {day: '2-digit', month: '2-digit', year: 'numeric'})} ${L.fmtTime(d)}` : d.toLocaleString('fr-FR').slice(0, 16); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const toast = (...a) => A().toast(...a);
    const RO = () => document.body.classList.contains('is-kiosk') || !!root.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const today = () => isoOf(new Date());
    const dFr = iso => (ext.suivi?.U?.dateFr ? ext.suivi.U.dateFr(iso, true) : frOf(iso));
    const empty = (t, icon = '📭') => (A()?.empty ? A().empty(t, {icon}) : `<p class="muted">${esc(t)}</p>`);
    const get = (op, q = {}) => api('suivi_plus2', {op, ...q});
    async function post(op, body = {}) { const r = await api('suivi_plus2_write', {}, {method: 'POST', body: {op, ...body}}); return r?.result ?? r; }
    const undo = (msg, fn) => (A().undoToast ? A().undoToast(msg, {undo: async () => { try { await fn(); } catch (e) { toast(e.message || String(e), 'error'); } }}) : toast(msg, 'success'));
    const run = p => Promise.resolve(p).catch(e => toast(e?.message || String(e), 'error'));
    const mediaUrl = f => new URL(`media/${encodeURIComponent(f || '')}`, location.href).href;
    const kg = g => (g >= 2000 ? `${(Math.round(g / 100) / 10).toLocaleString('fr-FR')} kg` : `${Math.round(g)} g`);

    /* ═════════ Réglages (⚙️ Réglages des animaux) ═════════ */
    const SKEY = 'genealogie-suivi-plus2';
    const FEATURES = [
        ['hoof', '🐴 Maréchal-ferrant et parage', '✓ les chevaux et les chèvres · ✗ —'], ['groom', '✂️ Toilettage et tonte', '✓ la laine pesée · ✗ —'],
        ['bcs', '⚖️ Note d’état corporel', '✓ le poids seul ne dit pas tout · ✗ note qui dépend de l’œil'], ['travel', '🧳 Préparer un voyage', '✓ la liste et les dates · ✗ les règles changent : site officiel'],
        ['urgence', '🚑 La fiche urgence', '✓ tout sous la main · ✗ pas de conseils médicaux'], ['hatch', '🥚 Couveuse', '✓ mirage et éclosion rappelés · ✗ durées indicatives'],
        ['works', '🗓 Calendrier des travaux', '✓ rien n’est oublié d’une année à l’autre · ✗ —'], ['plan', '🏠 Plan des lieux', '✓ qui est où d’un coup d’œil · ✗ —'],
        ['foster', '🤝 Famille d’accueil', '✓ pour les refuges · ✗ —'], ['trap', '📷 Piège photo en lot', '✓ des centaines de photos en quelques minutes · ✗ —'],
        ['signs', '🐾 Indices de présence', '✓ comptés à part · ✗ —'], ['sound', '🎙 Le son d’une observation', '✓ rien n’est envoyé · ✗ —'],
        ['sketch', '✏️ Croquis de terrain', '✓ comme un carnet de naturaliste · ✗ —'], ['alert', '🌡 Alerte chaleur et gel', '✓ prévenu à l’avance · ✗ une connexion quand tu cliques'],
        ['family', '🕰 Les animaux de la famille à travers le temps', '✓ un lien avec la généalogie · ✗ —'], ['beasts', '📜 Les bêtes des ancêtres', '✓ la ferme d’autrefois · ✗ à saisir à la main'],
        ['compare', '⇆ Comparer deux animaux', '✓ choisir un reproducteur · ✗ —'], ['lots', '🐄 Les lots', '✓ gros gain de temps · ✗ —'],
        ['ident', '🔔 L’identification à jour', '✓ un animal perdu est retrouvé · ✗ —'], ['livret', '📖 Le livret de l’animal', '✓ tout en un document · ✗ —']];
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (_) { v = {}; }
        const num = (x, d, a, b) => { const n = Number(x); return Number.isFinite(n) && n >= a && n <= b ? n : d; };
        const on = {}; FEATURES.forEach(([k]) => { on[k] = v.on?.[k] !== false; });
        const incub = {}; Object.keys(INCUB).forEach(k => { const n = Number(v.incub?.[k]); if (n >= 10 && n <= 60) incub[k] = n; });
        return {on, hoofWeeks: num(v.hoofWeeks, 8, 1, 52), groomWeeks: num(v.groomWeeks, 8, 1, 52), trapGap: num(v.trapGap, 5, 0, 240), heat: num(v.heat, 30, 15, 50), frost: num(v.frost, 0, -30, 10), gapPct: num(v.gapPct, 10, 1, 100), incub, meteoPlace: num(v.meteoPlace, 0, 1, 1e12)};
    }
    const savePrefs = p => { try { localStorage.setItem(SKEY, JSON.stringify(p)); } catch (_) { toast(i18n('Réglages trop lourds pour être gardés.'), 'error'); } };
    const isOn = k => prefs().on[k] !== false;

    /* ═════════ L'espèce décide de ce qui s'affiche ═════════ */
    const textOf = d => `${d?.species || ''} ${d?.breed || ''} ${d?.variety || ''} ${d?.taxon_label || ''}`.toLowerCase();
    const isFerret = d => /furet/.test(textOf(d));
    const SHOW = {
        hoof: d => d.species === 'cheval' || (d.species === 'ferme' && !/poule|coq|canard|oie|dinde|lapin|cochon|porc/.test(textOf(d))) || /âne|ane |mule|chèvre|chevre|lama|alpaga/.test(textOf(d)),
        groom: d => ['chien', 'chat', 'lapin', 'cheval', 'rongeur'].includes(d.species) || isFerret(d),
        shear: d => d.species === 'ferme' && (/mouton|brebis|bélier|belier|agneau|alpaga|lama|angora/.test(textOf(d)) || !/vache|bœuf|boeuf|taureau|poule|canard|oie|cochon|porc|chèvre|chevre/.test(textOf(d))),
        bcs: d => ['chien', 'chat', 'cheval', 'ferme', 'lapin', 'rongeur'].includes(d.species) || isFerret(d),
        travel: d => ['chien', 'chat'].includes(d.species) || isFerret(d),
        ident: d => ['chien', 'chat', 'cheval'].includes(d.species) || isFerret(d),
        outdoor: d => !['poisson', 'marin', 'abeilles'].includes(d.species)};

    /* ═════════ Remplir les « porte-places » quand ils arrivent dans la page ═════════ */
    const FILL = {};
    let fillTimer = 0;
    function queueFill() { if (fillTimer) return; fillTimer = requestAnimationFrame(() => { fillTimer = 0; document.querySelectorAll('[data-sp2-fill]:not([data-sp2-done])').forEach(h => { if (!h.isConnected) return; h.dataset.sp2Done = '1'; const f = FILL[h.dataset.sp2Fill]; if (f) Promise.resolve().then(() => f(h)).catch(e => { console.error(e); h.innerHTML = empty(i18n('Ce bloc n’a pas pu être dessiné : {err}', {err: e.message || i18n('erreur')}), '⚠️'); }); }); decorate(); }); }
    const holder = (kind, id = 0, extra = '') => `<div class="sp2-holder" data-sp2-fill="${kind}" data-sp2-id="${Number(id) || 0}"${extra}><p class="muted">${window.LCNDA_UI.spinner(i18n('Chargement…'), {inline: true})}</p></div>`;
    const refill = sel => { document.querySelectorAll(sel || '[data-sp2-fill]').forEach(h => h.removeAttribute('data-sp2-done')); queueFill(); };

    /* ═════════ 🧰 La fiche de l'animal : « carnet pratique » ═════════ */
    const BLOCK = ['animal_care2', '🧰 Animal : carnet pratique'];
    const BEASTS = ['ancestor_beasts', '📜 Les bêtes de ses ancêtres'];
    function registerBlocks() {
        const app = A(); if (!app?.defaultPersonBlocks) return false;
        const B = app.defaultPersonBlocks;
        if (!B.some(b => b[0] === BLOCK[0])) { const at = B.findIndex(b => b[0] === 'animal_health'); B.splice(at < 0 ? B.length : at + 1, 0, BLOCK); }
        if (!B.some(b => b[0] === BEASTS[0])) { const at = B.findIndex(b => b[0] === 'acts'); B.splice(at < 0 ? B.length : at + 1, 0, BEASTS); }
        if (Array.isArray(app.ANIMAL_BLOCKS) && !app.ANIMAL_BLOCKS.includes(BLOCK[0])) app.ANIMAL_BLOCKS.push(BLOCK[0]);
        if (app.defaultPersonBlockSpans) { app.defaultPersonBlockSpans[BLOCK[0]] = '12'; app.defaultPersonBlockSpans[BEASTS[0]] = '12'; }
        return true;
    }
    if (!registerBlocks()) document.addEventListener('DOMContentLoaded', registerBlocks, {once: true});

    ext.personBlocks.animal_care2 = (index, detail) => {
        const a = detail?.heritage?.animal; if (detail?.person?.kind !== 'animal' || !a) return '';
        const d = a.data || {}, p = prefs().on;
        const parts = [p.hoof && SHOW.hoof(d), p.groom && (SHOW.groom(d) || SHOW.shear(d)), p.ident && SHOW.ident(d), p.travel && SHOW.travel(d), p.alert && SHOW.outdoor(d)].some(Boolean);
        const acts = [p.urgence ? `<button type="button" class="button small secondary" data-sp2-urgence="${a.id}">${esc(i18n('🚑 Fiche urgence'))}</button>` : '',
            p.livret ? `<button type="button" class="button small secondary" data-sp2-livret="${a.id}">${esc(i18n('📖 Livret'))}</button>` : '',
            p.compare ? `<button type="button" class="button small secondary" data-sp2-compare="${a.id}">${esc(i18n('⇆ Comparer'))}</button>` : ''].join('');
        if (!parts && !acts) return '';
        return A().card(index, i18n('🧰 Carnet pratique'), '', parts ? holder('care', a.id) : '', 'span-12 sp2-care-card', acts);
    };
    const careCache = new Map();
    const careOf = (id, fresh = false) => { if (fresh) careCache.delete(id); if (!careCache.has(id)) careCache.set(id, get('animal', {id}).catch(e => { careCache.delete(id); throw e; })); return careCache.get(id); };
    const petCache = new Map();
    const petOf = (id, fresh = false) => { if (fresh) petCache.delete(id); if (!petCache.has(id)) petCache.set(id, api('pet', {id}).catch(e => { petCache.delete(id); throw e; })); return petCache.get(id); };
    const lastOf = (care, kind) => care.filter(c => c.kind === kind).sort((x, y) => (y.iso || '').localeCompare(x.iso || ''))[0] || null;

    FILL.care = async h => {
        const id = Number(h.dataset.sp2Id), [pet, info] = await Promise.all([petOf(id, true), careOf(id, true)]), d = pet.data || {}, p = prefs(), ro = RO(), care = info.care || [], rem = info.reminders || {};
        const sec = [];
        const visitRow = c => `<li><b>${esc(dFr(c.iso))}</b> ${esc(c.data?.what ? i18n(c.data.what) : '')}${c.data?.who ? ` · ${esc(c.data.who)}` : ''}${c.kind === 'shear' && c.data?.wool_kg != null ? ` · 🧶 ${esc(String(c.data.wool_kg).replace('.', ','))} kg` : ''}${c.note ? ` <small class="muted">${esc(c.note)}</small>` : ''}${ro ? '' : ` <button type="button" class="icon-button small" data-sp2-care-del="${c.id}" data-sp2-pet="${id}" aria-label="${esc(i18n('Supprimer'))}" title="${esc(i18n('Supprimer'))}">🗑</button>`}</li>`;
        const nextLine = (kind, weeks, rkey) => { const l = lastOf(care, kind), r = rem[`${rkey}:${id}`]; const n = r?.due || (l ? nextDue(l.iso, l.data?.weeks || weeks) : ''); return n ? `<p class="sp2-next ${n < today() ? 'is-late' : ''}">${esc(i18n('Prochaine fois : {d}', {d: dFr(n)}))}${r ? ` <small>${esc(i18n('🔔 dans ⏰ Rappels'))}</small>` : ''}</p>` : ''; };
        if (p.on.hoof && SHOW.hoof(d)) {
            const list = care.filter(c => c.kind === 'hoof');
            sec.push(`<section class="sp2-sec"><h4>${esc(i18n('🐴 Sabots : maréchal-ferrant et parage'))}</h4>${nextLine('hoof', p.hoofWeeks, 'hoof')}${list.length ? `<ul class="sp2-list">${list.slice(0, 6).map(visitRow).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Aucune visite notée.'))}`}${ro ? '' : `<button type="button" class="button small" data-sp2-care-new="hoof" data-sp2-pet="${id}">${esc(i18n('＋ Visite des sabots'))}</button>`}</section>`);
        }
        if (p.on.groom && (SHOW.groom(d) || SHOW.shear(d))) {
            const list = care.filter(c => c.kind === 'groom' || c.kind === 'shear'), wool = care.filter(c => c.kind === 'shear' && c.data?.wool_kg != null);
            const byYear = {}; wool.forEach(c => { const y = (c.iso || '').slice(0, 4); byYear[y] = (byYear[y] || 0) + Number(c.data.wool_kg); });
            sec.push(`<section class="sp2-sec"><h4>${esc(SHOW.shear(d) ? i18n('✂️ Tonte et toilettage') : i18n('✂️ Toilettage'))}</h4>${nextLine(SHOW.shear(d) && !SHOW.groom(d) ? 'shear' : 'groom', p.groomWeeks, SHOW.shear(d) && !SHOW.groom(d) ? 'shear' : 'groom')}
                ${Object.keys(byYear).length ? `<p class="sp2-wool">🧶 ${Object.entries(byYear).sort().slice(-4).map(([y, k]) => `${esc(y)} : <b>${esc(String(Math.round(k * 10) / 10).replace('.', ','))} kg</b>`).join(' · ')}</p>` : ''}
                ${list.length ? `<ul class="sp2-list">${list.slice(0, 6).map(visitRow).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Aucune séance notée.'))}`}
                ${ro ? '' : `<div class="sp2-row">${SHOW.groom(d) ? `<button type="button" class="button small" data-sp2-care-new="groom" data-sp2-pet="${id}">${esc(i18n('＋ Toilettage'))}</button>` : ''}${SHOW.shear(d) ? `<button type="button" class="button small" data-sp2-care-new="shear" data-sp2-pet="${id}">${esc(i18n('＋ Tonte'))}</button>` : ''}</div>`}</section>`);
        }
        if (p.on.ident && SHOW.ident(d)) {
            const l = lastOf(care, 'idcheck'), n = l ? addDays(l.iso, 365) : '';
            const link = d.species === 'cheval' ? `<a href="https://www.ifce.fr/" target="_blank" rel="noopener noreferrer">↗ ${esc(i18n('IFCE (fichier SIRE des équidés)'))}</a>` : `<a href="https://www.i-cad.fr/" target="_blank" rel="noopener noreferrer">↗ ${esc(i18n('I-CAD (fichier des chiens, chats et furets)'))}</a>`;
            sec.push(`<section class="sp2-sec"><h4>${esc(i18n('🔔 L’identification à jour'))}</h4><p>${d.microchip || d.tattoo || d.ueln ? esc(i18n('Puce ou n° : {n}', {n: [d.microchip, d.tattoo, d.ueln].filter(Boolean).join(' · ')})) : `<span class="sp2-warn">${esc(i18n('Aucun n° d’identification sur la fiche.'))}</span>`}</p>
                <p class="muted">${esc(i18n('Une fois par an : ton adresse et ton téléphone sont-ils à jour dans le fichier d’identification ? La puce se lit-elle chez le vétérinaire ?'))} ${link}</p>
                <p class="sp2-next ${n && n < today() ? 'is-late' : ''}">${l ? esc(i18n('Vérifiée le {d} · prochaine fois : {n}', {d: dFr(l.iso), n: dFr(n)})) : esc(i18n('Jamais vérifiée dans l’app.'))}</p>
                ${ro ? '' : `<button type="button" class="button small" data-sp2-ident="${id}">${esc(i18n('✓ C’est vérifié aujourd’hui'))}</button>`}</section>`);
        }
        if (p.on.travel && SHOW.travel(d)) {
            const t = info.docs?.travel || {}, done = TRAVEL.filter(([k]) => t.check?.[k]).length;
            sec.push(`<section class="sp2-sec"><h4>${esc(i18n('🧳 Préparer un voyage'))}</h4><p>${t.country ? esc(i18n('{c}, départ le {d}', {c: t.country, d: t.go ? dFr(t.go) : '?'})) : esc(i18n('Aucun voyage en préparation.'))} <small class="muted">${esc(i18n('{n} sur {t} cochés', {n: done, t: TRAVEL.length}))}</small></p>
                <button type="button" class="button small secondary" data-sp2-travel="${id}">${esc(i18n('🧳 La liste du voyage'))}</button></section>`);
        }
        if (p.on.alert && SHOW.outdoor(d)) {
            const on = !!info.docs?.outdoor?.on;
            sec.push(`<section class="sp2-sec"><h4>${esc(i18n('🌡 Dehors'))}</h4>${ro ? `<p>${esc(on ? i18n('Vit dehors.') : i18n('Vit à l’abri.'))}</p>` : UI().toggleHtml ? UI().toggleHtml(i18n('Vit dehors (pour l’alerte chaleur et gel)'), {checked: on, attrs: `data-sp2-outdoor="${id}"`}) : `<label class="checkbox-line"><input type="checkbox" data-sp2-outdoor="${id}" ${on ? 'checked' : ''}> ${esc(i18n('Vit dehors (pour l’alerte chaleur et gel)'))}</label>`}${on ? `${ro ? '' : limitsHtml(id, info.docs.outdoor, p)}<div class="sp2-meteo" data-sp2-meteo-box></div>` : ''}</section>`);
        }
        h.innerHTML = sec.length ? `<div class="sp2-care">${sec.join('')}</div>` : empty(i18n('Rien à suivre ici pour cette espèce.'), '🐾');
        const box = h.querySelector('[data-sp2-meteo-box]');
        if (box) await meteoFill(box, [{id, name: '', ...info.docs.outdoor}]);
    };

    /** une visite des sabots, un toilettage, une tonte : date, ce qui a été fait, qui, rythme ; la prochaine date → ⏰ Rappels */
    async function careDialog(petId, kind) {
        if (RO()) return toast(i18n('Mode consultation : rien à modifier.'));
        const pet = await petOf(petId), p = prefs();
        const weeks = kind === 'hoof' ? p.hoofWeeks : p.groomWeeks;
        const WHAT = {hoof: [['Parage', 'Parage'], ['Ferrure', 'Ferrure (les 4 pieds)'], ['Ferrure avant', 'Ferrure avant'], ['Déferrage', 'Déferrage']], groom: [['Toilettage', 'Toilettage complet'], ['Bain', 'Bain'], ['Tonte', 'Tonte'], ['Griffes', 'Griffes coupées'], ['Épilation', 'Épilation']], shear: [['Tonte', 'Tonte']]}[kind];
        const title = {hoof: i18n('🐴 Visite des sabots'), groom: i18n('✂️ Toilettage'), shear: i18n('✂️ Tonte')}[kind];
        ext.openDialog({eyebrow: String(pet.title || '').toUpperCase(), title, body: `<div class="form-grid sp2-form">
            <label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frOf(today()))}"></label>
            <label>${esc(i18n('Ce qui a été fait'))}<select name="what">${WHAT.map(([k, l]) => `<option value="${esc(k)}">${esc(i18n(l))}</option>`).join('')}</select></label>
            <label>${esc(kind === 'hoof' ? i18n('Maréchal-ferrant ou pareur') : i18n('Toiletteur'))}<input name="who" maxlength="120"></label>
            ${kind === 'shear' ? `<label>${esc(i18n('Poids de la laine'))}<input name="wool" type="number" min="0" max="1000" step="0.1" inputmode="decimal" data-unit="kg"></label>` : ''}
            <label>${esc(i18n('Rythme habituel'))}<input name="weeks" type="number" min="1" max="52" value="${kind === 'shear' ? 52 : weeks}" data-unit="${esc(i18n('semaines'))}"></label>
            <label class="sp2-span2">${esc(i18n('Note'))}<textarea name="note" rows="2" maxlength="2000"></textarea></label>
            <div class="sp2-span2">${UI().toggleHtml ? UI().toggleHtml(i18n('🔔 Me rappeler la prochaine fois (⏰ Rappels)'), {checked: true, attrs: 'name="remind"'}) : `<label class="checkbox-line"><input type="checkbox" name="remind" checked> ${esc(i18n('🔔 Me rappeler la prochaine fois (⏰ Rappels)'))}</label>`}</div></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => {
                const v = new FormData(form), iso = toIso(String(v.get('date') || ''));
                if (!iso) { UI().fail?.(form.elements.date, i18n('Donne une date complète (ex. 05/03/2026).')); return false; }
                const w = Number(v.get('weeks')) || weeks, next = form.querySelector('[name="remind"]')?.checked ? nextDue(iso, w) : '';
                const r = await post('care_save', {pet_id: petId, kind, date: iso, data: {what: String(v.get('what') || ''), who: String(v.get('who') || '').trim(), weeks: w, ...(kind === 'shear' ? {wool_kg: v.get('wool')} : {})}, note: v.get('note'), next,
                    remind_title: {hoof: i18n('🐴 Sabots de {nm}', {nm: pet.title}), groom: i18n('✂️ Toilettage de {nm}', {nm: pet.title}), shear: i18n('✂️ Tonte de {nm}', {nm: pet.title})}[kind]});
                toast(next ? i18n('Enregistré. 🔔 Rappel le {d}.', {d: dFr(next)}) : i18n('Enregistré.'), 'success');
                void r; refill('[data-sp2-fill="care"]');
            }});
    }
    async function delWithUndo(type, id, label, after) {
        await post('delete', {type, id}); after?.();
        undo(label, async () => { await post('restore', {type, id}); after?.(); });
    }

    /* ═════════ ⚖️ La note d'état corporel, à côté de la courbe du poids ═════════ */
    /** un repère dessiné : une silhouette vue de dessus qui s'élargit avec la note (dessin simple à nous) */
    function bcsFigure(score, scale) {
        const r = Math.max(0, Math.min(1, (Number(score) - 1) / ((scale || 9) - 1))), waist = 14 + r * 30, belly = 20 + r * 34, z = bcsZone(score, scale);
        const col = z === 'ok' ? '#2f9e44' : z === 'low' ? '#e8590c' : '#c92a2a';
        const body = `M60 14 C ${60 + belly * .55} 18, ${60 + belly} 40, ${60 + waist} 62 C ${60 + belly * .9} 84, ${60 + belly * .7} 104, 60 112 C ${60 - belly * .7} 104, ${60 - belly * .9} 84, ${60 - waist} 62 C ${60 - belly} 40, ${60 - belly * .55} 18, 60 14 Z`;
        const ribs = r < 0.45 ? [40, 50, 60, 70].map(y => `<path d="M${60 - waist + 6} ${y} Q60 ${y + 4} ${60 + waist - 6} ${y}" stroke="currentColor" stroke-width="1.4" fill="none" opacity="${(0.45 - r) * 2}"/>`).join('') : '';
        return `<svg class="sp2-bcs-fig" viewBox="0 0 120 126" role="img" aria-label="${esc(i18n('Repère dessiné : la silhouette vue de dessus'))}"><path d="${body}" fill="${col}" fill-opacity=".22" stroke="currentColor" stroke-width="2"/>${ribs}<circle cx="60" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2"/><line x1="60" y1="112" x2="60" y2="123" stroke="currentColor" stroke-width="2"/></svg>`;
    }
    function bcsGauge(score, scale) {
        const cells = Array.from({length: scale}, (_, i) => { const v = i + 1, z = bcsZone(v, scale); return `<span class="sp2-g is-${z}${Math.round(score) === v ? ' is-on' : ''}" title="${v}">${v}</span>`; }).join('');
        return `<div class="sp2-gauge" role="img" aria-label="${esc(i18n('Note {s} sur {n}', {s: score, n: scale}))}">${cells}</div>`;
    }
    FILL.bcs = async h => {
        const id = Number(h.dataset.sp2Id), [pet, info] = await Promise.all([petOf(id), careOf(id)]), d = pet.data || {}, scale = bcsScale(d.species), ro = RO();
        const list = (info.care || []).filter(c => c.kind === 'bcs').sort((a, b) => (a.iso || '').localeCompare(b.iso || ''));
        const last = list[list.length - 1];
        const spark = list.length > 1 ? (() => { const W = 220, H = 50, x = i => 6 + i * (W - 12) / (list.length - 1), y = s => H - 6 - (Number(s) - 1) / ((c => c)(list[0].data?.scale || scale) - 1) * (H - 12); return `<svg class="sp2-bcs-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(i18n('Les notes dans le temps'))}"><path d="${list.map((c, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(c.data?.score).toFixed(1)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="2"/>${list.map((c, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(c.data?.score).toFixed(1)}" r="3"><title>${esc(`${frOf(c.iso)} : ${c.data?.score}`)}</title></circle>`).join('')}</svg>`; })() : '';
        h.innerHTML = `<div class="sp2-bcs"><h4>${esc(i18n('⚖️ Note d’état corporel'))}</h4>${last ? `<div class="sp2-bcs-main">${bcsFigure(last.data.score, last.data.scale || scale)}<div><p class="sp2-big"><b>${esc(String(last.data.score).replace('.', ','))}</b> / ${last.data.scale || scale}</p>${bcsGauge(last.data.score, last.data.scale || scale)}<p>${esc(i18n(bcsWords(last.data.score, last.data.scale || scale)))}</p><p class="muted">${esc(i18n('Le {d}', {d: dFr(last.iso)}))}</p></div></div>${spark}` : `${window.LCNDA_APP.empty(i18n('Pas encore de note. Elle dit ce que le poids ne dit pas : maigre, juste bien ou trop gras.'))}`}
            <p class="muted sp2-small">${esc(i18n('Échelle de 1 à {n} ; une note d’œil et de main, à refaire au même moment de l’année. Pas un avis vétérinaire.', {n: scale}))}</p>
            ${ro ? '' : `<button type="button" class="button small" data-sp2-bcs-new="${id}">${esc(i18n('＋ Noter l’état'))}</button>`}</div>`;
    };
    async function bcsDialog(petId) {
        if (RO()) return toast(i18n('Mode consultation : rien à modifier.'));
        const pet = await petOf(petId), scale = bcsScale(pet.data?.species);
        const dlg = ext.openDialog({eyebrow: String(pet.title || '').toUpperCase(), title: i18n('⚖️ Note d’état corporel'), body: `<div class="sp2-form">
            <label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frOf(today()))}"></label>
            <fieldset class="sp2-bcs-pick"><legend>${esc(i18n('La note, de 1 à {n}', {n: scale}))}</legend><div class="sp2-gauge is-pick">${Array.from({length: scale}, (_, i) => `<label class="sp2-g is-${bcsZone(i + 1, scale)}"><input type="radio" name="score" value="${i + 1}" ${i + 1 === Math.ceil(scale / 2) ? 'checked' : ''}><span>${i + 1}</span></label>`).join('')}</div></fieldset>
            <div class="sp2-bcs-main" data-sp2-bcs-prev></div><label>${esc(i18n('Note'))}<textarea name="note" rows="2" maxlength="2000"></textarea></label></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => {
                const v = new FormData(form), iso = toIso(String(v.get('date') || '')); if (!iso) { UI().fail?.(form.elements.date, i18n('Donne une date complète (ex. 05/03/2026).')); return false; }
                const r = await post('care_save', {pet_id: petId, kind: 'bcs', date: iso, data: {score: Number(v.get('score')), scale}, note: v.get('note')});
                careCache.delete(petId); refill('[data-sp2-fill="bcs"]');
                undo(i18n('Note enregistrée.'), async () => { await post('delete', {type: 'care', id: r.id}); careCache.delete(petId); refill('[data-sp2-fill="bcs"]'); });
            }});
        const prev = () => { const s = Number(dlg.querySelector('[name="score"]:checked')?.value) || 1; dlg.querySelector('[data-sp2-bcs-prev]').innerHTML = `${bcsFigure(s, scale)}<p>${esc(i18n(bcsWords(s, scale)))}</p>`; };
        dlg.addEventListener('change', prev); prev();
    }

    /* ═════════ 🧳 Préparer un voyage ═════════ */
    async function travelDialog(petId) {
        const [pet, info] = await Promise.all([petOf(petId), careOf(petId, true)]), t = info.docs?.travel || {}, ro = RO();
        const dis = ro ? 'disabled' : '';
        const dlg = ext.openDialog({eyebrow: String(pet.title || '').toUpperCase(), title: i18n('🧳 Préparer un voyage'), wide: true, body: `<div class="sp2-form">
            <div class="form-grid"><label>${esc(i18n('Pays d’arrivée'))}<input name="country" maxlength="80" value="${esc(t.country || '')}" ${dis}></label><label>${esc(i18n('Départ le'))}<input name="go" data-ui-date value="${esc(frOf(t.go))}" ${dis}></label>
            <label>${esc(i18n('Vaccin contre la rage fait le'))}<input name="rabies" data-ui-date value="${esc(frOf(t.rabies))}" ${dis}></label><label>${esc(i18n('Rappel de la rage le'))}<input name="rabies_next" data-ui-date value="${esc(frOf(t.rabies_next))}" ${dis}></label></div>
            <p class="sp2-warn" data-sp2-delay></p>
            <ul class="sp2-check">${TRAVEL.map(([k, l]) => `<li><label class="checkbox-line"><input type="checkbox" name="c_${k}" ${t.check?.[k] ? 'checked' : ''} ${dis}> ${esc(i18n(l))}</label></li>`).join('')}</ul>
            <p class="muted">${esc(i18n('Les règles changent et dépendent du pays : vérifie toujours sur le site officiel avant de partir. L’app ne donne pas d’avis.'))}</p>
            <p><a href="https://europa.eu/youreurope/citizens/travel/carry/animal-plant/index_fr.htm" target="_blank" rel="noopener noreferrer">↗ ${esc(i18n('L’Europe est à vous : voyager avec un animal de compagnie (site officiel de l’Union européenne)'))}</a></p>
            ${isFerret(pet.data) || ['chien', 'chat'].includes(pet.data?.species) ? `<p><a href="https://www.i-cad.fr/" target="_blank" rel="noopener noreferrer">↗ ${esc(i18n('I-CAD : l’identification des chiens, chats et furets'))}</a></p>` : ''}
            <label>${esc(i18n('Note'))}<textarea name="note" rows="2" maxlength="2000" ${dis}>${esc(t.note || '')}</textarea></label></div>`,
            submitLabel: ro ? i18n('Fermer') : i18n('Enregistrer'),
            onSubmit: ro ? () => true : async form => {
                const v = new FormData(form), data = {country: String(v.get('country') || '').trim(), go: toIso(String(v.get('go') || '')), rabies: toIso(String(v.get('rabies') || '')), rabies_next: toIso(String(v.get('rabies_next') || '')), note: String(v.get('note') || ''), check: Object.fromEntries(TRAVEL.map(([k]) => [k, !!v.get('c_' + k)]))};
                const r = await post('doc_save', {pet_id: petId, kind: 'travel', data});
                if (data.go) await post('remind', {key: `travel:${petId}:go`, due: addDays(data.go, -30), title: i18n('🧳 Voyage de {nm} dans un mois : la liste', {nm: pet.title})});
                if (data.rabies_next) await post('remind', {key: `travel:${petId}:rabies`, due: addDays(data.rabies_next, -21), title: i18n('💉 Rappel de la rage de {nm}', {nm: pet.title})});
                careCache.delete(petId); refill('[data-sp2-fill="care"]');
                undo(i18n('Voyage enregistré.'), async () => { await post('doc_save', {pet_id: petId, kind: 'travel', data: r.before || {}}); refill('[data-sp2-fill="care"]'); });
            }});
        const delay = () => { const f = dlg.querySelector('form'), r = toIso(f.elements.rabies.value), g = toIso(f.elements.go.value), box = dlg.querySelector('[data-sp2-delay]'); box.textContent = r && g && diffDays(r, g) < 21 ? i18n('⚠ Le départ arrive moins de 21 jours après le vaccin contre la rage : vérifie le délai demandé.') : ''; };
        dlg.addEventListener('input', delay); delay();
    }

    /* ═════════ 🚑 La fiche urgence et 📖 le livret (impression de l'app) ═════════ */
    const URG_KEY = 'emergency';
    async function urgenceDialog(petId) {
        const [pet, info] = await Promise.all([petOf(petId), careOf(petId, true)]), u = info.docs?.[URG_KEY] || {}, d = pet.data || {}, ro = RO(), dis = ro ? 'disabled' : '';
        ext.openDialog({eyebrow: String(pet.title || '').toUpperCase(), title: i18n('🚑 La fiche urgence'), wide: true, body: `<div class="sp2-form"><p class="muted">${esc(i18n('Des contacts et la fiche de l’animal, à coller sur le frigo. Aucun conseil médical : en cas de doute, appelle le vétérinaire.'))}</p>
            <div class="form-grid"><label>${esc(i18n('Mon vétérinaire'))}<input name="vet" maxlength="200" value="${esc(u.vet || d.vet || '')}" ${dis}></label><label>${esc(i18n('Son téléphone'))}<input name="vet_tel" maxlength="40" inputmode="tel" value="${esc(u.vet_tel || '')}" ${dis}></label>
            <label>${esc(i18n('Vétérinaire de garde'))}<input name="garde" maxlength="200" value="${esc(u.garde || '')}" ${dis}></label><label>${esc(i18n('Son téléphone'))}<input name="garde_tel" maxlength="40" inputmode="tel" value="${esc(u.garde_tel || '')}" ${dis}></label>
            <label class="sp2-span2">${esc(i18n('Centre antipoison vétérinaire (nom et numéro, à recopier depuis la source officielle)'))}<input name="poison" maxlength="200" value="${esc(u.poison || '')}" ${dis}></label>
            <label class="sp2-span2">${esc(i18n('À savoir (poids, caractère, comment le tenir)'))}<textarea name="note" rows="2" maxlength="2000" ${dis}>${esc(u.note || '')}</textarea></label></div>
            <p class="muted sp2-small">${esc(i18n('En France, il existe des centres antipoison vétérinaires (par exemple à Lyon et à Nantes, dans les écoles vétérinaires). L’app ne met pas de lien ni de numéro : recopie ceux de la source officielle.'))}</p></div>`,
            submitLabel: i18n('🖨 Imprimer'),
            onSubmit: async form => {
                const v = new FormData(form), data = ro ? u : Object.fromEntries(['vet', 'vet_tel', 'garde', 'garde_tel', 'poison', 'note'].map(k => [k, String(v.get(k) || '').trim()]));
                if (!ro) await post('doc_save', {pet_id: petId, kind: URG_KEY, data});
                printDoc(urgenceHtml(pet, data, info), i18n('Fiche urgence · {nm}', {nm: pet.title}));
            }});
    }
    const printCss = `@page{size:A4;margin:12mm}body{font:12.5px/1.45 Arial,Helvetica,sans-serif;color:#000;background:#fff}h1{font-size:22px;margin:0 0 6px}h2{font-size:15px;border-bottom:2px solid #000;margin:14px 0 6px;padding-bottom:2px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top}.big{font-size:18px;font-weight:700}.box{border:2px solid #000;padding:8px 10px;margin:8px 0}.muted{color:#555}.ph{display:flex;gap:8px;flex-wrap:wrap}.ph img{width:150px;height:150px;object-fit:cover;border:1px solid #999}`;
    const doc = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${printCss}</style></head><body>${body}</body></html>`;
    function printDoc(html, title) { if (UI().printDocument) return UI().printDocument(html, {title}); toast(i18n('L’impression n’est pas disponible ici.'), 'error'); }
    const row = (k, v) => (v ? `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>` : '');
    function urgenceHtml(pet, u, info) {
        const d = pet.data || {}, last = lastOf(info.care || [], 'bcs');
        return doc(i18n('Fiche urgence'), `<h1>🚑 ${esc(pet.title)}</h1><p class="muted">${esc([d.species && (ext.speciesLabel?.(d.species) || d.species), d.breed, d.sex === 'M' ? '♂' : d.sex === 'F' ? '♀' : '', d.birth_date && i18n('né(e) le {d}', {d: d.birth_date})].filter(Boolean).join(' · '))}</p>
            <div class="box"><p class="big">${esc(i18n('Vétérinaire'))} : ${esc(u.vet || '—')} ${u.vet_tel ? '· ☎ ' + esc(u.vet_tel) : ''}</p><p class="big">${esc(i18n('De garde'))} : ${esc(u.garde || '—')} ${u.garde_tel ? '· ☎ ' + esc(u.garde_tel) : ''}</p>${u.poison ? `<p class="big">${esc(i18n('Antipoison vétérinaire'))} : ${esc(u.poison)}</p>` : ''}</div>
            <h2>${esc(i18n('Identification'))}</h2><table>${row(i18n('Puce'), d.microchip)}${row(i18n('Tatouage'), d.tattoo)}${row(i18n('Passeport'), d.passport)}${row('UELN', d.ueln)}${row(i18n('Robe, couleur'), d.color)}</table>
            <h2>${esc(i18n('Santé'))}</h2><table>${row(i18n('Allergies'), d.allergies || '—')}${row(i18n('Traitements, santé'), d.medical)}${row(i18n('Poids'), d.weight)}${last ? row(i18n('Note d’état'), `${last.data.score} / ${last.data.scale}`) : ''}${row(i18n('Alimentation'), d.food)}</table>
            ${u.note ? `<h2>${esc(i18n('À savoir'))}</h2><p>${esc(u.note)}</p>` : ''}<p class="muted">${esc(i18n('Fiche faite avec LCNDA le {d}. Ce n’est pas un avis médical.', {d: frOf(today())}))}</p>`);
    }
    async function livretDialog(petId) {
        const pet = await petOf(petId);
        ext.openDialog({eyebrow: String(pet.title || '').toUpperCase(), title: i18n('📖 Le livret de l’animal'), body: `<div class="sp2-form"><p>${esc(i18n('Un document à imprimer ou à garder en PDF (🖨 puis « Enregistrer en PDF ») : identité, santé, pedigree, photos, habitudes. Pour un nouveau propriétaire ou le vétérinaire.'))}</p>
            <div>${UI().toggleHtml ? UI().toggleHtml(i18n('Mettre aussi les personnes vivantes (maîtres, éleveur, vétérinaire) : elles sont d’accord'), {checked: false, attrs: 'name="consent"', sub: i18n('✓ le livret complet · ✗ des noms de vivants sur le papier')}) : `<label class="checkbox-line"><input type="checkbox" name="consent"> ${esc(i18n('Mettre aussi les personnes vivantes (maîtres, éleveur, vétérinaire) : elles sont d’accord'))}</label>`}</div>
            <div>${UI().toggleHtml ? UI().toggleHtml(i18n('Avec les photos'), {checked: true, attrs: 'name="photos"'}) : ''}</div></div>`,
            submitLabel: i18n('🖨 Imprimer'),
            onSubmit: async form => {
                const sheet = await get('sheet', {id: petId}), consent = !!form.querySelector('[name="consent"]')?.checked, photos = form.querySelector('[name="photos"]')?.checked !== false;
                printDoc(livretHtml(livretModel(sheet, {consent}), sheet, photos), i18n('Livret · {nm}', {nm: pet.title}));
            }});
    }
    function livretHtml(m, sheet, photos) {
        const I = m.identity, H = m.health;
        const vacc = (H.vaccines || []).map(v => `<tr><td>${esc(v.date)}</td><td>${esc(v.vaccine)}</td><td>${esc(v.next)}</td></tr>`).join('');
        const ev = (H.events || []).map(e => `<tr><td>${esc(e.ev_date)}</td><td>${esc([e.what_text, e.care, e.meds].filter(Boolean).join(' · '))}</td><td>${e.weight_g != null ? esc(kg(Number(e.weight_g))) : ''}</td></tr>`).join('');
        const care = (sheet.care || []).filter(c => c.kind !== 'idcheck').slice(0, 12).map(c => `<tr><td>${esc(frOf(c.iso))}</td><td>${esc({hoof: i18n('Sabots'), groom: i18n('Toilettage'), shear: i18n('Tonte'), bcs: i18n('Note d’état')}[c.kind] || c.kind)}</td><td>${esc(c.kind === 'bcs' ? `${c.data?.score} / ${c.data?.scale}` : c.data?.what || '')}</td></tr>`).join('');
        const anc = Object.values(sheet.ancestors || {}).filter(a => a && a.id !== sheet.id).slice(0, 14).map(a => `<tr><td>${esc(a.title)}</td><td>${esc(a.registration || '')}</td><td>${esc(a.birth_date || '')}</td></tr>`).join('');
        const ph = photos ? (m.media || []).filter(x => /\.(jpe?g|png|webp|gif)$/i.test(x.thumbnail || x.filename || '')).slice(0, 6).map(x => `<img src="${esc(mediaUrl(x.thumbnail || x.filename))}" alt="">`).join('') : '';
        return doc(i18n('Livret de l’animal'), `<h1>📖 ${esc(m.title)}</h1>
            <h2>${esc(i18n('Identité'))}</h2><table>${row(i18n('Espèce'), ext.speciesLabel?.(I.species) || I.species)}${row(i18n('Race'), I.breed)}${row(i18n('Sexe'), I.sex === 'M' ? i18n('mâle') : I.sex === 'F' ? i18n('femelle') : '')}${row(i18n('Robe, couleur'), I.color)}${row(i18n('Naissance'), I.birth)}${row(i18n('Puce'), I.microchip)}${row(i18n('Tatouage'), I.tattoo)}${row(i18n('Passeport'), I.passport)}${row('UELN', I.ueln)}${row(i18n('Affixe'), m.people.affix)}${row(i18n('Éleveur'), m.people.breeder)}${row(i18n('Vétérinaire'), m.people.vet)}</table>
            ${m.owners.length || m.hiddenOwners ? `<h2>${esc(i18n('Ses maîtres'))}</h2>${m.owners.length ? `<table>${m.owners.map(o => `<tr><td>${esc(o.name)}</td><td>${esc(o.role)}</td><td>${esc([o.from, o.to].filter(Boolean).join(' – '))}</td></tr>`).join('')}</table>` : ''}${m.hiddenOwners ? `<p class="muted">${esc(i18n('{n} personne(s) vivante(s) non montrée(s).', {n: m.hiddenOwners}))}</p>` : ''}` : ''}
            <h2>${esc(i18n('Santé'))}</h2><table>${row(i18n('Allergies'), H.allergies)}${row(i18n('Santé'), H.medical)}</table>${vacc ? `<table><tr><th>${esc(i18n('Date'))}</th><th>${esc(i18n('Vaccin'))}</th><th>${esc(i18n('Rappel'))}</th></tr>${vacc}</table>` : ''}${ev ? `<table><tr><th>${esc(i18n('Date'))}</th><th>${esc(i18n('Soin'))}</th><th>${esc(i18n('Poids'))}</th></tr>${ev}</table>` : ''}${care ? `<table>${care}</table>` : ''}
            <h2>${esc(i18n('Pedigree'))}</h2><table>${row(i18n('Père'), m.pedigree.sire)}${row(i18n('Mère'), m.pedigree.dam)}</table>${anc ? `<table>${anc}</table>` : ''}
            <h2>${esc(i18n('Ses habitudes'))}</h2><table>${row(i18n('Alimentation'), m.habits.food)}${row(i18n('Habitudes, jeux'), m.habits.habits)}${row(i18n('Caractère', {ctx: 'temperament'}), m.habits.character)}</table>
            ${ph ? `<h2>${esc(i18n('Photos'))}</h2><div class="ph">${ph}</div>` : ''}<p class="muted">${esc(i18n('Livret fait avec LCNDA le {d}.', {d: frOf(today())}))}</p>`);
    }

    /* ═════════ 🔔 l'identification, 🌡 « dehors » ═════════ */
    async function identDone(petId) {
        const pet = await petOf(petId), r = await post('care_save', {pet_id: petId, kind: 'idcheck', date: today(), data: {}, next: addDays(today(), 365), remind_title: i18n('🔔 Identification de {nm} : adresse à jour, puce lisible ?', {nm: pet.title})});
        careCache.delete(petId); refill('[data-sp2-fill="care"]');
        undo(i18n('Noté : vérifiée aujourd’hui. 🔔 Rappel dans un an.'), async () => { await post('delete', {type: 'care', id: r.id}); careCache.delete(petId); refill('[data-sp2-fill="care"]'); });
    }
    /** « vit dehors » et les seuils de cet animal (vide : ceux des réglages) */
    async function saveOutdoor(id, patch, message) {
        const info = await careOf(id), before = info.docs?.outdoor || {on: false}, data = {...before, ...patch};
        Object.keys(data).forEach(k => { if (data[k] === null) delete data[k]; });
        await post('doc_save', {pet_id: id, kind: 'outdoor', data});
        careCache.delete(id); refill('[data-sp2-fill="care"]');
        undo(message, async () => { await post('doc_save', {pet_id: id, kind: 'outdoor', data: before}); careCache.delete(id); refill('[data-sp2-fill="care"]'); });
    }
    document.addEventListener('change', e => {
        const t = e.target.closest?.('[data-sp2-outdoor], [data-sp2-limit]'); if (!t || RO()) return;
        if (t.dataset.sp2Outdoor) { const on = !!t.checked; return run(saveOutdoor(Number(t.dataset.sp2Outdoor), {on}, on ? i18n('Noté : vit dehors.') : i18n('Noté : vit à l’abri.'))); }
        const n = Number(t.value), ok = t.value.trim() !== '' && Number.isFinite(n) && n >= Number(t.min) && n <= Number(t.max);
        run(saveOutdoor(Number(t.dataset.sp2Pet), {[t.dataset.sp2Limit]: ok ? n : null}, i18n('Réglage enregistré.')));
    });
    const limitsHtml = (id, doc, p) => `<div class="sp2-limits">
        <label>${esc(i18n('Sa chaleur : alerte à partir de (°C)'))}<input type="number" min="15" max="50" data-sp2-limit="heat" data-sp2-pet="${id}" value="${doc?.heat ?? ''}" placeholder="${p.heat}"></label>
        <label>${esc(i18n('Son froid : alerte en dessous de (°C)'))}<input type="number" min="-30" max="10" data-sp2-limit="frost" data-sp2-pet="${id}" value="${doc?.frost ?? ''}" placeholder="${p.frost}"></label></div>
        <p class="muted sp2-small">${esc(i18n('Vide : les seuils des réglages ({h} °C et {f} °C), à régler selon l’animal.', {h: p.heat, f: p.frost}))}</p>`;

    /* ═════════ 🌡 La météo des prochains jours (MET Norway, seulement au clic : lib/met_previsions.php) ═════════ */
    const hourOf = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    async function meteoFill(box, pets) {
        const p = prefs(), ro = RO(), r = await get('meteo', {place_id: p.meteoPlace || 0}), f = r.forecast, place = r.place;
        const days = f ? forecastDays(f.series) : [], lines = [];
        for (const pet of pets) {
            const a = await weatherAlerts({meteo: {forecast: async () => days}, outdoor: [pet.id], heat: pet.heat ?? p.heat, frost: pet.frost ?? p.frost});
            if (!a.alerts.length) continue;
            lines.push(`${pet.name ? `<li class="sp2-who"><b>${esc(pet.name)}</b></li>` : ''}${a.alerts.map(x => `<li class="is-${x.kind}">${esc(x.kind === 'heat' ? i18n('🥵 {d} : jusqu’à {t} °C. Eau fraîche, ombre.', {d: dFr(x.date), t: Math.round(x.t)}) : i18n('🥶 {d} : jusqu’à {t} °C. Abri, eau gelée à casser.', {d: dFr(x.date), t: Math.round(x.t)}))}</li>`).join('')}`);
        }
        const updated = f && f.updated ? new Date(f.updated) : null, asked = f ? new Date(f.fetched * 1000) : null;
        const result = !f ? `<p>${esc(i18n('Pas encore de prévisions gardées pour ce lieu.'))}</p>`
            : !days.length ? `<p>${esc(i18n('Les prévisions gardées sont trop anciennes.'))}</p>`
            : lines.length ? `<ul class="sp2-list sp2-alerts" role="status">${lines.join('')}</ul>`
            : `<p role="status">${esc(i18n('Rien à signaler aujourd’hui ni les deux jours suivants.'))}</p>`;
        box.innerHTML = `${ro ? '' : `<div class="sp2-row">${place?.located ? `<button type="button" class="button small" data-sp2-meteo>${esc(i18n('🌡 Regarder la météo des prochains jours ↗'))}</button>` : ''}<button type="button" class="button small secondary" data-sp2-place>${esc(place ? i18n('📍 Changer de lieu') : i18n('📍 Choisir le lieu'))}</button></div>
            <p class="muted sp2-small">${esc(!place ? i18n('Choisis d’abord le lieu des prévisions.') : !place.located ? i18n('Ce lieu n’a pas encore de position sur la carte : complète-le, ou choisis-en un autre.') : i18n('Ce qui part : seulement la position du lieu « {l} », arrondie à environ 1 km, vers MET Norway, quand tu cliques.', {l: place.name}))}</p>`}
            ${result}
            ${f ? `<p class="muted sp2-small">${updated ? esc(i18n('Prévisions de MET Norway du {d} à {h}.', {d: dFr(isoOf(updated)), h: hourOf(updated)})) : ''} ${esc(i18n('Demandées le {d} à {h}.', {d: dFr(isoOf(asked)), h: hourOf(asked)}))}</p>` : ''}
            ${f?.old_version ? `<p class="muted sp2-small">⚠️ ${esc(i18n('MET Norway annonce la fin de cette version de son service : une mise à jour de l’app sera nécessaire.'))}</p>` : ''}
            <p class="muted sp2-small">${esc(i18n('D’après les données de MET Norway (CC BY 4.0)'))} ${UI().extLink ? UI().extLink('https://api.met.no/doc/License', 'api.met.no') : '<a href="https://api.met.no/doc/License" target="_blank" rel="noopener noreferrer">↗ api.met.no</a>'}</p>`;
    }
    const refillMeteo = () => { refill('[data-sp2-fill="care"]'); refill('[data-sp2-fill="w-sv_alert2"]'); };
    async function meteoAsk(btn) {
        btn.disabled = true;
        try {
            const r = await post('meteo_refresh', {place_id: prefs().meteoPlace || 0});
            if (r.asked === false) toast(i18n('Ces prévisions sont encore à jour : MET Norway en donnera de nouvelles après {h}.', {h: hourOf(new Date(r.forecast.expires * 1000))}), 'success');
            refillMeteo();
        } finally { btn.disabled = false; }
    }
    function placeDialog() {
        ext.openDialog({eyebrow: i18n('🌡 Alerte chaleur et gel'), title: i18n('Le lieu des prévisions'), submitLabel: i18n('Enregistrer'),
            body: `<div class="sp2-form"><div><span class="pk-lab">${esc(i18n('Lieu'))}</span>${P().pickerField({name: 'place', kind: 'place', value: prefs().meteoPlace || null})}</div></div>`,
            onSubmit: form => {
                const id = Number(new FormData(form).get('place')) || 0, before = localStorage.getItem(SKEY);
                let v = {}; try { v = JSON.parse(before || '{}') || {}; } catch (_) {}
                savePrefs({...v, meteoPlace: id}); refillMeteo();
                undo(i18n('Réglage enregistré.'), () => { try { localStorage.setItem(SKEY, before || '{}'); } catch (_) {} refillMeteo(); });
                return true;
            }});
    }

    /* ═════════ 🐄 Les lots ═════════ */
    async function lotsDialog() {
        const ro = RO();
        const dlg = ext.openDialog({eyebrow: i18n('SUIVI DES ANIMAUX'), title: i18n('🐄 Les lots'), wide: true, body: `<div class="sp2-tool" data-sp2-lots>${holderNow()}</div>`, submitLabel: i18n('Fermer'), onSubmit: () => true});
        const box = dlg.querySelector('[data-sp2-lots]');
        const draw = async () => {
            const L = await get('lots'), pets = L.pets || {};
            box.innerHTML = `${ro ? '' : `<div class="sp2-row"><button type="button" class="button small" data-lot-new>${esc(i18n('＋ Nouveau lot'))}</button></div>`}
                ${L.lots.length ? L.lots.map(l => `<section class="sp2-lot"><header><b>${esc(l.name)}</b> <small class="muted">${esc(i18n('{n} animaux', {n: l.members.length}))}</small></header><p class="sp2-chips">${l.members.map(id => `<span class="sp2-chip">${esc(pets[id]?.title || '#' + id)}</span>`).join('')}</p>
                    ${ro ? '' : `<div class="sp2-row"><button type="button" class="button small secondary" data-lot-edit="${l.id}">✎ ${esc(i18n('Modifier'))}</button><button type="button" class="button small secondary" data-lot-care="${l.id}">${esc(i18n('🩺 Un soin à tous'))}</button><button type="button" class="button small secondary" data-lot-weigh="${l.id}">${esc(i18n('⚖️ Pesée en série'))}</button><button type="button" class="button small secondary" data-lot-move="${l.id}">${esc(i18n('🚚 Déplacer le lot'))}</button></div>`}</section>`).join('') : empty(i18n('Aucun lot. Un lot groupe des animaux (les agneaux 2026, les poules du fond) pour agir sur tous d’un coup.'), '🐄')}`;
            box.onclick = e => {
                const b = e.target.closest('button'); if (!b) return; const lot = L.lots.find(x => x.id === Number(b.dataset.lotEdit || b.dataset.lotCare || b.dataset.lotWeigh || b.dataset.lotMove));
                if (b.dataset.lotNew !== undefined) return run(lotEdit(null, draw));
                if (b.dataset.lotEdit) return run(lotEdit(lot, draw));
                if (b.dataset.lotCare) return run(lotCare(lot, draw));
                if (b.dataset.lotWeigh) return run(lotWeigh(lot, pets, L.last_weight || {}, draw));
                if (b.dataset.lotMove) return run(lotMove(lot, draw));
            };
        };
        run(draw());
    }
    const holderNow = () => `<p class="muted">${window.LCNDA_UI.spinner(i18n('Chargement…'), {inline: true})}</p>`;
    function lotEdit(lot, after) {
        ext.openDialog({eyebrow: i18n('LOT'), title: lot ? i18n('Le lot « {nm} »', {nm: lot.name}) : i18n('Nouveau lot'), body: `<div class="sp2-form"><label>${esc(i18n('Nom du lot'))}<input name="name" required maxlength="160" value="${esc(lot?.name || '')}" placeholder="${esc(i18n('Les agneaux 2026'))}"></label>
            <div><span class="pk-lab">${esc(i18n('Les animaux'))}</span>${P().pickerField({name: 'pets', kind: 'pet', multiple: true, value: lot?.members || []})}</div></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => {
                const v = new FormData(form), name = String(v.get('name') || '').trim(); if (!name) { UI().fail?.(form.elements.name, i18n('Donne un nom au lot.')); return false; }
                const ids = String(v.get('pets') || '').split(',').map(Number).filter(Boolean), before = lot?.members || [];
                const r = await post('lot_save', {id: lot?.id || 0, name, pet_ids: ids}); await after();
                undo(i18n('Lot enregistré.'), async () => { if (lot) await post('lot_save', {id: lot.id, name: lot.name, pet_ids: before}); else await api('suivi_write', {}, {method: 'POST', body: {op: 'delete', type: 'animal_group', id: r.id}}); await after(); });
            }});
    }
    const batchUndo = (msg, batch, after) => undo(msg, async () => { await post('batch_undo', {batch}); await after?.(); });
    function lotCare(lot, after) {
        ext.openDialog({eyebrow: i18n('LOT · {nm}', {nm: lot.name}).toUpperCase(), title: i18n('🩺 Un soin à tous'), body: `<div class="form-grid sp2-form"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frOf(today()))}"></label>
            <label>${esc(i18n('Le soin'))}<input name="what" required maxlength="300" placeholder="${esc(i18n('Vermifuge, vaccin, parage…'))}"></label><label class="sp2-span2">${esc(i18n('Produit, dose'))}<input name="meds" maxlength="1000"></label></div><p class="muted">${esc(i18n('Un événement de santé est ajouté à chacun des {n} animaux.', {n: lot.members.length}))}</p>`,
            submitLabel: i18n('Enregistrer pour tous'),
            onSubmit: async form => { const v = new FormData(form); const r = await post('lot_action', {action: 'care', pet_ids: lot.members, date: v.get('date'), what: v.get('what'), meds: v.get('meds')}); await after(); batchUndo(i18n('{n} soins notés.', {n: r.n}), r.batch, after); }});
    }
    function lotWeigh(lot, pets, last, after) {
        const p = prefs();
        const dlg = ext.openDialog({eyebrow: i18n('LOT · {nm}', {nm: lot.name}).toUpperCase(), title: i18n('⚖️ Pesée en série'), wide: true, body: `<div class="sp2-form"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frOf(today()))}"></label>
            <p class="muted">${esc(i18n('Écris le poids en kg et appuie sur Entrée : on passe au suivant. Un écart de plus de {p} % avec la dernière pesée est mis en avant.', {p: p.gapPct}))}</p>
            <div class="data-table-wrap"><table class="data-table sp2-weigh"><thead><tr><th>${esc(i18n('Animal'))}</th><th>${esc(i18n('Dernier poids'))}</th><th>${esc(i18n('Poids du jour'))}</th><th>${esc(i18n('Écart'))}</th></tr></thead><tbody>
            ${lot.members.map(id => `<tr data-w-pet="${id}" data-w-prev="${last[id]?.g || ''}"><td>${esc(pets[id]?.title || '#' + id)}</td><td>${last[id] ? esc(kg(last[id].g)) : '—'}</td><td><input type="number" min="0" step="0.1" inputmode="decimal" data-w-in aria-label="${esc(i18n('Poids en kg'))}" data-unit="kg"></td><td data-w-gap></td></tr>`).join('')}</tbody></table></div></div>`,
            submitLabel: i18n('Enregistrer les pesées'),
            onSubmit: async form => {
                const weights = [...form.querySelectorAll('[data-w-pet]')].map(tr => ({pet_id: Number(tr.dataset.wPet), g: Math.round(Number(String(tr.querySelector('[data-w-in]').value).replace(',', '.')) * 1000)})).filter(w => w.g > 0);
                if (!weights.length) { toast(i18n('Aucun poids écrit.'), 'error'); return false; }
                const r = await post('lot_action', {action: 'weigh', pet_ids: lot.members, date: form.elements.date.value, weights}); await after(); batchUndo(i18n('{n} pesées notées.', {n: r.n}), r.batch, after);
            }});
        dlg.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('[data-w-in]')) return; e.preventDefault(); const all = [...dlg.querySelectorAll('[data-w-in]')], i = all.indexOf(e.target); (all[i + 1] || dlg.querySelector('[type=submit]')).focus(); });
        dlg.addEventListener('input', e => { const tr = e.target.closest('[data-w-pet]'); if (!tr) return; const g = Number(String(e.target.value).replace(',', '.')) * 1000, gp = weighGap(Number(tr.dataset.wPrev), g, p.gapPct), cell = tr.querySelector('[data-w-gap]'); cell.textContent = gp ? `${gp.pct > 0 ? '+' : ''}${String(gp.pct).replace('.', ',')} %` : ''; tr.classList.toggle('is-gap', !!gp?.big); });
    }
    async function lotMove(lot, after) {
        const [plans, past] = await Promise.all([get('plans'), api('suivi', {op: 'plus_pastures'}).catch(() => ({parcels: []}))]);
        const opts = [...plans.plans.flatMap(pl => (pl.data?.cells || []).map(c => [`p:${pl.id}:${c.id}`, `🏠 ${pl.name} · ${c.name}`])), ...(past.parcels || []).map(s => [`s:${s.id}`, `🌾 ${s.name}`])];
        if (!opts.length) return toast(i18n('Dessine d’abord un plan des lieux ou une parcelle des pâtures.'), 'error');
        ext.openDialog({eyebrow: i18n('LOT · {nm}', {nm: lot.name}).toUpperCase(), title: i18n('🚚 Déplacer le lot'), body: `<div class="form-grid sp2-form"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frOf(today()))}"></label><label>${esc(i18n('Vers'))}<select name="to">${opts.map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join('')}</select></label></div>`,
            submitLabel: i18n('Déplacer'),
            onSubmit: async form => { const v = new FormData(form), to = String(v.get('to')).split(':'); const body = to[0] === 'p' ? {plan_id: Number(to[1]), cell: to[2]} : {site_id: Number(to[1])}; const r = await post('lot_action', {action: 'move', pet_ids: lot.members, date: v.get('date'), ...body}); await after(); batchUndo(i18n('Lot déplacé.'), r.batch, after); }});
    }

    /* ═════════ 🥚 Couveuse ═════════ */
    async function hatchDialog() {
        const ro = RO();
        const dlg = ext.openDialog({eyebrow: i18n('SUIVI DES ANIMAUX'), title: i18n('🥚 Couveuse'), wide: true, body: `<div class="sp2-tool" data-sp2-hatch>${holderNow()}</div>`, submitLabel: i18n('Fermer'), onSubmit: () => true});
        const box = dlg.querySelector('[data-sp2-hatch]');
        const draw = async () => {
            const H = await get('hatch'), own = prefs().incub, t = today();
            box.innerHTML = `<p class="muted">${esc(i18n('Durées indicatives : poule environ 21 j, caille environ 17 j, cane environ 28 j, oie environ 30 j. Elles se règlent dans ⚙️ Réglages des animaux.'))}</p>
                ${ro ? '' : `<div class="sp2-row"><button type="button" class="button small" data-h-new>${esc(i18n('＋ Mise en couveuse'))}</button></div>`}
                ${H.items.length ? H.items.map(h => { const pl = hatchPlan(h.species, h.start, {...own, [h.species]: h.days}), day = hatchDay(pl, t), sp = INCUB[h.species] || INCUB.autre, done = h.hatched != null;
                    const pct = Math.max(0, Math.min(100, 100 * day / pl.days));
                    return `<section class="sp2-hatch${done ? ' is-done' : ''}"><header><b>${esc(sp[1])} ${esc(i18n(sp[2]))}</b> · ${esc(i18n('mise le {d}', {d: dFr(h.start)}))}${h.eggs != null ? ` · ${esc(i18n('{n} œufs', {n: h.eggs}))}` : ''}</header>
                        ${done ? `<p class="sp2-big">🐣 ${esc(i18n('{n} éclos sur {t}', {n: h.hatched, t: h.eggs ?? '?'}))}</p>` : `<div class="spl2-bar" role="img" aria-label="${esc(i18n('Jour {d} sur {t}', {d: Math.max(0, day), t: pl.days}))}"><i style="width:${pct.toFixed(1)}%"></i></div><p>${esc(i18n('Jour {d} sur {t}', {d: Math.max(0, day), t: pl.days}))} · ${esc(i18n('éclosion prévue vers le {d} (indicatif)', {d: dFr(pl.due)}))}</p>
                        <ul class="sp2-steps"><li class="${t >= pl.candle1 ? 'is-past' : ''}">🔦 ${esc(i18n('1er mirage vers le {d}', {d: dFr(pl.candle1)}))}</li><li class="${t >= pl.candle2 ? 'is-past' : ''}">🔦 ${esc(i18n('2e mirage vers le {d}', {d: dFr(pl.candle2)}))}</li><li class="${t >= pl.stopTurn ? 'is-past' : ''}">✋ ${esc(i18n('Arrêter le retournement vers le {d}', {d: dFr(pl.stopTurn)}))}</li></ul>`}
                        ${h.data?.candle ? `<p class="muted">${esc(i18n('Mirage : {f} fécondés, {c} clairs', {f: h.data.candle.fertile ?? '?', c: h.data.candle.clear ?? '?'}))}</p>` : ''}${h.note ? `<p class="muted">${esc(h.note)}</p>` : ''}
                        ${ro ? '' : `<div class="sp2-row"><button type="button" class="button small secondary" data-h-edit="${h.id}">✎ ${esc(i18n('Modifier'))}</button>${done ? '' : `<button type="button" class="button small" data-h-born="${h.id}">${esc(i18n('🐣 Éclosion…'))}</button>`}<button type="button" class="icon-button small" data-h-del="${h.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button></div>`}</section>`; }).join('') : empty(i18n('Aucune couvée.'), '🥚')}`;
            box.onclick = e => {
                const b = e.target.closest('button'); if (!b) return;
                const h = H.items.find(x => x.id === Number(b.dataset.hEdit || b.dataset.hBorn || b.dataset.hDel));
                if (b.dataset.hNew !== undefined) return run(hatchEdit(null, draw));
                if (b.dataset.hEdit) return run(hatchEdit(h, draw));
                if (b.dataset.hBorn) return run(hatchEdit(h, draw, true));
                if (b.dataset.hDel) return run(delWithUndo('hatch', h.id, i18n('Couvée supprimée.'), () => run(draw())));
            };
        };
        run(draw());
    }
    function hatchEdit(h, after, born = false) {
        const own = prefs().incub;
        const dlg = ext.openDialog({eyebrow: i18n('COUVEUSE'), title: born ? i18n('🐣 Éclosion') : h ? i18n('Modifier la couvée') : i18n('Mise en couveuse'), body: `<div class="form-grid sp2-form">
            <label>${esc(i18n('Espèce'))}<select name="species">${Object.entries(INCUB).map(([k, [dd, ic, l]]) => `<option value="${k}" ${k === (h?.species || 'poule') ? 'selected' : ''}>${ic} ${esc(i18n(l))} (${esc(i18n('environ {n} j', {n: own[k] || dd}))})</option>`).join('')}</select></label>
            <label>${esc(i18n('Mise en couveuse le'))}<input name="start" data-ui-date required value="${esc(frOf(h?.start || today()))}"></label>
            <label>${esc(i18n('Nombre d’œufs'))}<input name="eggs" type="number" min="0" max="10000" value="${esc(h?.eggs ?? '')}"></label>
            <label>${esc(i18n('Retournement'))}<select name="turn"><option value="auto">${esc(i18n('automatique'))}</option><option value="hand" ${h?.data?.turn === 'hand' ? 'selected' : ''}>${esc(i18n('à la main (3 fois par jour)'))}</option></select></label>
            <label>${esc(i18n('Mirage : fécondés'))}<input name="fertile" type="number" min="0" max="10000" value="${esc(h?.data?.candle?.fertile ?? '')}"></label><label>${esc(i18n('Mirage : clairs'))}<input name="clear" type="number" min="0" max="10000" value="${esc(h?.data?.candle?.clear ?? '')}"></label>
            <label>${esc(i18n('Nombre d’éclos'))}<input name="hatched" type="number" min="0" max="10000" value="${esc(h?.hatched ?? '')}" ${born ? 'autofocus' : ''}></label>
            <div><span class="pk-lab">${esc(i18n('La mère (si elle couve)'))}</span>${P().pickerField({name: 'mother_id', kind: 'pet', value: h?.mother_id || null})}</div>
            <label class="sp2-span2">${esc(i18n('Note'))}<textarea name="note" rows="2" maxlength="2000">${esc(h?.note || '')}</textarea></label><p class="sp2-span2 sp2-preview" data-h-prev></p></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => {
                const v = new FormData(form), sp = String(v.get('species')), start = toIso(String(v.get('start') || '')); if (!start) { UI().fail?.(form.elements.start, i18n('Donne le jour de la mise en couveuse.')); return false; }
                const num = k => (String(v.get(k) ?? '') === '' ? null : Number(v.get(k)));
                const r = await post('hatch_save', {id: h?.id || 0, species: sp, start, days: own[sp] || INCUB[sp][0], eggs: num('eggs'), hatched: num('hatched'), mother_id: Number(v.get('mother_id')) || 0, note: v.get('note'), title: i18n('Couvée de {sp}', {sp: i18n(INCUB[sp][2]).toLowerCase()}),
                    data: {turn: String(v.get('turn')), candle: num('fertile') != null || num('clear') != null ? {fertile: num('fertile'), clear: num('clear')} : null}});
                await after(); refill('[data-sp2-fill^="w-hatch"]');
                if (!h) undo(i18n('Couvée notée. 🔔 Rappels du mirage et de l’éclosion.'), async () => { await post('delete', {type: 'hatch', id: r.id}); await after(); }); else toast(i18n('Enregistré.'), 'success');
            }});
        const prev = () => { const f = dlg.querySelector('form'), sp = f.elements.species.value, pl = hatchPlan(sp, f.elements.start.value, own); dlg.querySelector('[data-h-prev]').textContent = pl ? i18n('🐣 Éclosion prévue vers le {d} (indicatif).', {d: dFr(pl.due)}) : ''; };
        dlg.addEventListener('input', prev); dlg.addEventListener('change', prev); prev();
    }

    /* ═════════ 🗓 Calendrier des travaux de l'année ═════════ */
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const TPL_LABEL = {poules: '🐔 Poulailler', abeilles: '🐝 Rucher', moutons: '🐑 Moutons et pâtures', chevaux: '🐎 Chevaux', compagnie: '🐕 Chien et chat'};
    async function worksDialog() {
        const ro = RO();
        const dlg = ext.openDialog({eyebrow: i18n('SUIVI DES ANIMAUX'), title: i18n('🗓 Le calendrier des travaux'), wide: true, body: `<div class="sp2-tool" data-sp2-works>${holderNow()}</div>`, submitLabel: i18n('Fermer'), onSubmit: () => true});
        const box = dlg.querySelector('[data-sp2-works]');
        const draw = async () => {
            const T = await get('tasks'), rem = T.reminders || {};
            box.innerHTML = `${ro ? '' : `<div class="sp2-row"><button type="button" class="button small" data-t-new>${esc(i18n('＋ Tâche'))}</button><button type="button" class="button small secondary" data-t-tpl>${esc(i18n('📋 Modèles par espèce ▾'))}</button>${T.items.length ? `<button type="button" class="button small secondary" data-t-all>${esc(i18n('⏰ Rappels pour toutes'))}</button>` : ''}</div>`}
                ${T.items.length ? `<div class="sp2-months">${MONTHS.map((m, i) => { const list = T.items.filter(t => t.month === i + 1); return list.length ? `<section><h4>${esc(i18n(m))}</h4><ul class="sp2-list">${list.map(t => `<li><b>${t.day}</b> ${esc(t.title)}${rem['task:' + t.id] ? ` <small title="${esc(i18n('🔔 dans ⏰ Rappels'))}">🔔</small>` : ''}${ro ? '' : ` <button type="button" class="icon-button small" data-t-edit="${t.id}" aria-label="${esc(i18n('Modifier'))}">✎</button><button type="button" class="icon-button small" data-t-del="${t.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button>`}</li>`).join('')}</ul></section>` : ''; }).join('')}</div>` : empty(i18n('Aucune tâche. Pars d’un modèle (poulailler, rucher, moutons, chevaux…) et change-le comme tu veux.'), '🗓')}`;
            box.onclick = e => {
                const b = e.target.closest('button'); if (!b) return; const t = T.items.find(x => x.id === Number(b.dataset.tEdit || b.dataset.tDel));
                if (b.dataset.tNew !== undefined) return run(taskEdit(null, draw));
                if (b.dataset.tEdit) return run(taskEdit(t, draw));
                if (b.dataset.tDel) return run(delWithUndo('task', t.id, i18n('Tâche supprimée.'), () => run(draw())));
                if (b.dataset.tAll !== undefined) return run(post('task_remind_all', {ids: T.items.map(x => x.id)}).then(r => { toast(i18n('{n} rappels programmés dans ⏰ Rappels.', {n: r.n}), 'success'); return draw(); }));
                if (b.dataset.tTpl !== undefined) return UI().menuAt?.(b, Object.entries(TEMPLATES).map(([k, list]) => ({icon: '📋', label: i18n(TPL_LABEL[k]), run: () => run((async () => { const ids = []; for (const [title, month, day] of list) ids.push((await post('task_save', {title: i18n(title), month, day, species: k})).id); await draw(); undo(i18n('{n} tâches ajoutées.', {n: ids.length}), async () => { for (const id of ids) await post('delete', {type: 'task', id}); await draw(); }); })())})), {title: i18n('Modèles par espèce')});
            };
        };
        run(draw());
    }
    function taskEdit(t, after) {
        ext.openDialog({eyebrow: i18n('CALENDRIER DES TRAVAUX'), title: t ? i18n('Modifier la tâche') : i18n('Nouvelle tâche'), body: `<div class="form-grid sp2-form"><label class="sp2-span2">${esc(i18n('La tâche'))}<input name="title" required maxlength="200" value="${esc(t?.title || '')}"></label>
            <label>${esc(i18n('Mois'))}<select name="month">${MONTHS.map((m, i) => `<option value="${i + 1}" ${(t?.month || new Date().getMonth() + 1) === i + 1 ? 'selected' : ''}>${esc(i18n(m))}</option>`).join('')}</select></label><label>${esc(i18n('Jour'))}<input name="day" type="number" min="1" max="31" value="${t?.day || 1}"></label>
            <label class="sp2-span2">${esc(i18n('Note'))}<textarea name="note" rows="2" maxlength="2000">${esc(t?.note || '')}</textarea></label><div class="sp2-span2">${UI().toggleHtml ? UI().toggleHtml(i18n('🔔 Rappel pour la prochaine fois'), {checked: true, attrs: 'name="remind"'}) : ''}</div></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => { const v = new FormData(form); if (!String(v.get('title') || '').trim()) { UI().fail?.(form.elements.title, i18n('Dis ce qu’il faut faire.')); return false; } await post('task_save', {id: t?.id || 0, title: v.get('title'), month: Number(v.get('month')), day: Number(v.get('day')), note: v.get('note'), remind: !!form.querySelector('[name="remind"]')?.checked, species: t?.species || ''}); await after(); toast(i18n('Enregistré.'), 'success'); }});
    }

    /* ═════════ 🏠 Le plan des lieux ═════════ */
    const CELL_KINDS = [['box', '🐎 Box'], ['clapier', '🐇 Clapier'], ['enclos', '🐑 Enclos'], ['voliere', '🐦 Volière'], ['poulailler', '🐔 Poulailler'], ['parcelle', '🌾 Pâture'], ['autre', '▭ Autre']];
    async function planDialog() {
        const ro = RO();
        const dlg = ext.openDialog({eyebrow: i18n('SUIVI DES ANIMAUX'), title: i18n('🏠 Le plan des lieux'), wide: true, body: `<div class="sp2-tool sp2-plan-tool" data-sp2-plan>${holderNow()}</div>`, submitLabel: i18n('Fermer'), onSubmit: () => true});
        const box = dlg.querySelector('[data-sp2-plan]');
        let cur = 0, editing = false, plans = null, pets = [];
        const load = async () => { plans = await get('plans'); if (!pets.length) pets = await api('pets').then(r => r.pets || []).catch(() => []); if (!plans.plans.some(p => p.id === cur)) cur = plans.plans[0]?.id || 0; };
        let pastures = null;
        const draw = async (reload = true) => {
            if (reload) await load();
            const pl = plans.plans.find(p => p.id === cur), title = id => (plans.pets?.[id]?.title || pets.find(p => p.id === id)?.title || '#' + id);
            if (pl && !pastures && (pl.data?.cells || []).some(c => c.site_id)) pastures = await api('suivi', {op: 'plus_pastures'}).catch(() => ({moves: [], groups: []}));
            const open = plans.moves.filter(m => m.plan_id === cur && !m.end), here = id => open.filter(m => m.cell === id).map(m => m.pet_id);
            const placed = new Set(open.map(m => m.pet_id)), W = pl?.data?.w || 600, H = pl?.data?.h || 400;
            const chip = (id, x, y) => `<g class="sp2-pchip" data-sp2-chip="${id}" tabindex="0" role="button" aria-label="${esc(title(id))}"><rect x="${x}" y="${y}" width="100" height="18" rx="9"/><text x="${x + 8}" y="${y + 13}">${esc(title(id).slice(0, 14))}</text></g>`;
            const svg = pl ? `<svg class="sp2-plan-svg${editing ? ' is-edit' : ''}" viewBox="0 0 ${W} ${H}" data-sp2-svg role="group" aria-label="${esc(pl.name)}"><rect class="sp2-plan-bg" x="0" y="0" width="${W}" height="${H}"/>
                ${(pl.data.cells || []).map(c => { const ids = here(c.id), past = c.site_id && pastures ? (pastures.moves || []).filter(m => m.site_id === c.site_id && !m.end_iso && !m.end_date) : []; return `<g class="sp2-cell is-${esc(c.kind || 'autre')}" data-sp2-cell="${esc(c.id)}"><rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/><text class="sp2-cell-name" x="${c.x + 6}" y="${c.y + 15}">${esc((CELL_KINDS.find(k => k[0] === c.kind)?.[1] || '▭').split(' ')[0])} ${esc(c.name)}</text>
                    ${ids.slice(0, Math.max(1, Math.floor((c.h - 22) / 21))).map((id, i) => chip(id, c.x + 6, c.y + 22 + i * 21)).join('')}${ids.length > Math.floor((c.h - 22) / 21) ? `<text x="${c.x + c.w - 6}" y="${c.y + c.h - 6}" text-anchor="end" class="sp2-more">+${ids.length - Math.floor((c.h - 22) / 21)}</text>` : ''}${past.length ? `<text x="${c.x + 6}" y="${c.y + c.h - 6}" class="sp2-more">🌾 ${esc(i18n('{n} au pré', {n: past.length}))}</text>` : ''}</g>`; }).join('')}</svg>` : '';
            const tray = pets.filter(p => !p.deceased && !placed.has(p.id)).slice(0, 200);
            const hist = plans.moves.filter(m => m.plan_id === cur).slice(-8).reverse();
            box.innerHTML = `<div class="sp2-row">${plans.plans.length ? `<label>${esc(i18n('Plan'))} <select data-pl-sel>${plans.plans.map(p => `<option value="${p.id}" ${p.id === cur ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}
                ${ro ? '' : `<button type="button" class="button small secondary" data-pl-new>${esc(i18n('＋ Nouveau plan'))}</button>${pl ? `<button type="button" class="button small ${editing ? '' : 'secondary'}" data-pl-edit aria-pressed="${editing}">${esc(editing ? i18n('✓ Fini de dessiner') : i18n('✏️ Dessiner les cases'))}</button>` : ''}`}
                ${pl ? `<button type="button" class="link-button" data-pl-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>` : ''}</div>
                ${pl ? `<p class="muted sp2-small">${esc(editing ? i18n('Tire un rectangle sur le fond pour faire une case ; un clic sur une case la renomme, la change ou la supprime.') : ro ? i18n('Qui est où, aujourd’hui.') : i18n('Glisse un animal d’une case à l’autre (ou de la liste vers une case). Au clavier : Entrée sur un animal.'))}</p>${svg}` : empty(i18n('Aucun plan. Dessine les box, clapiers, enclos et volières, puis range les animaux.'), '🏠')}
                ${pl && !ro && !editing ? `<div class="sp2-tray" aria-label="${esc(i18n('Pas encore placés'))}"><b>${esc(i18n('Pas encore placés'))}</b> ${tray.map(p => `<span class="sp2-chip is-drag" data-sp2-chip="${p.id}" tabindex="0" role="button">${esc(p.title)}</span>`).join('') || `<small class="muted">${esc(i18n('tous placés'))}</small>`}</div>` : ''}
                ${hist.length ? `<details class="sp2-hist"><summary>${esc(i18n('Derniers déplacements'))}</summary><ul class="sp2-list">${hist.map(m => `<li>${esc(dFr(m.start))} · ${esc(title(m.pet_id))} → ${esc(pl?.data?.cells?.find(c => c.id === m.cell)?.name || m.cell)}${m.end ? ` <small class="muted">${esc(i18n('jusqu’au {d}', {d: dFr(m.end)}))}</small>` : ''}</li>`).join('')}</ul></details>` : ''}`;
            bindPlan(pl);
        };
        const svgPt = (svg, e) => { const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal; return {x: Math.round((e.clientX - r.left) / r.width * vb.width), y: Math.round((e.clientY - r.top) / r.height * vb.height)}; };
        const savePlan = async (pl, cells, msg) => { const before = JSON.parse(JSON.stringify(pl.data.cells || [])); await post('plan_save', {id: pl.id, name: pl.name, cells, w: pl.data.w || 600, h: pl.data.h || 400}); await draw(); undo(msg, async () => { await post('plan_save', {id: pl.id, name: pl.name, cells: before, w: pl.data.w || 600, h: pl.data.h || 400}); await draw(); }); };
        const moveTo = async (pl, petId, cell) => { const r = await post('place_move', {plan_id: pl.id, cell, pet_id: petId, date: today()}); if (!r.n) return; await draw(); batchUndo(i18n('Déplacé : {nm}.', {nm: plans.pets?.[petId]?.title || pets.find(p => p.id === petId)?.title || ''}), r.batch, () => draw()); };
        function bindPlan(pl) {
            box.querySelector('[data-pl-sel]')?.addEventListener('change', e => { cur = Number(e.target.value); pastures = null; run(draw(false)); });
            box.querySelector('[data-pl-new]')?.addEventListener('click', async () => { const n = await A().askText({title: i18n('Nouveau plan'), value: i18n('La ferme'), okLabel: i18n('Créer')}); if (!n?.trim()) return; const r = await post('plan_save', {name: n.trim(), cells: [], w: 600, h: 400}); cur = r.id; editing = true; await draw(); undo(i18n('Plan créé.'), async () => { await post('delete', {type: 'plan', id: r.id}); await draw(); }); });
            box.querySelector('[data-pl-edit]')?.addEventListener('click', () => { editing = !editing; run(draw(false)); });
            box.querySelector('[data-pl-layout]')?.addEventListener('click', () => { const s = box.querySelector('[data-sp2-svg]'); if (!s || !ext.suiviPlus?.toLayout) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); const c = s.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('font-family', 'Arial, Helvetica, sans-serif'); c.insertAdjacentHTML('afterbegin', '<style>.sp2-plan-bg{fill:#fff}.sp2-cell rect{fill:#eef3ff;stroke:#111;stroke-width:2}.sp2-pchip rect{fill:#055dff}.sp2-pchip text{fill:#fff;font-size:11px}.sp2-cell-name{font-size:12px;font-weight:700}.sp2-more{font-size:11px}</style>'); dlg.close(); run(ext.suiviPlus.toLayout(new XMLSerializer().serializeToString(c), pl.name, i18n('Plan des lieux au {d}', {d: dFr(today())}))); });
            const svg = box.querySelector('[data-sp2-svg]'); if (!svg || !pl || RO()) return;
            if (editing) {
                let start = null, ghost = null;
                svg.addEventListener('pointerdown', e => { if (e.target.closest('[data-sp2-cell]')) return; start = svgPt(svg, e); ghost = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); ghost.setAttribute('class', 'sp2-ghost'); svg.appendChild(ghost); svg.setPointerCapture(e.pointerId); });
                svg.addEventListener('pointermove', e => { if (!start) return; const p = svgPt(svg, e); ghost.setAttribute('x', Math.min(p.x, start.x)); ghost.setAttribute('y', Math.min(p.y, start.y)); ghost.setAttribute('width', Math.abs(p.x - start.x)); ghost.setAttribute('height', Math.abs(p.y - start.y)); });
                svg.addEventListener('pointerup', async e => { if (!start) return; const p = svgPt(svg, e), r = {x: Math.min(p.x, start.x), y: Math.min(p.y, start.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y)}; start = null; ghost?.remove();
                    if (r.w < 30 || r.h < 30) return; const name = await A().askText({title: i18n('Nom de la case'), value: i18n('Box {n}', {n: (pl.data.cells || []).length + 1}), okLabel: i18n('Ajouter')}); if (!name?.trim()) return;
                    run(savePlan(pl, [...(pl.data.cells || []), {id: 'c' + Date.now().toString(36), name: name.trim(), kind: 'box', ...r}], i18n('Case ajoutée.'))); });
                svg.addEventListener('click', e => { const g = e.target.closest('[data-sp2-cell]'); if (!g) return; const c = pl.data.cells.find(x => x.id === g.dataset.sp2Cell); if (!c) return;
                    UI().menuAt?.(g, [{icon: '✎', label: i18n('Renommer'), run: async () => { const n = await A().askText({title: i18n('Nom de la case'), value: c.name, okLabel: i18n('Enregistrer')}); if (n?.trim()) run(savePlan(pl, pl.data.cells.map(x => x.id === c.id ? {...x, name: n.trim()} : x), i18n('Case renommée.'))); }},
                        ...CELL_KINDS.map(([k, l]) => ({icon: l.split(' ')[0], label: i18n(l.slice(l.indexOf(' ') + 1)), run: () => run(savePlan(pl, pl.data.cells.map(x => x.id === c.id ? {...x, kind: k} : x), i18n('Case changée.')))})),
                        {icon: '🌾', label: i18n('Montrer une parcelle des pâtures…'), run: () => run(pickParcel(pl, c))},
                        '-', {icon: '🗑', label: i18n('Supprimer la case'), danger: true, run: () => run(savePlan(pl, pl.data.cells.filter(x => x.id !== c.id), i18n('Case supprimée.')))}], {title: c.name}); });
                return;
            }
            // glisser un animal (souris, doigt) ; Entrée : choisir la case dans un menu
            let drag = null;
            const down = e => { const ch = e.target.closest('[data-sp2-chip]'); if (!ch || e.button > 0) return; e.preventDefault(); drag = {id: Number(ch.dataset.sp2Chip), el: Object.assign(document.createElement('div'), {className: 'sp2-drag', textContent: ch.textContent.trim()})}; document.body.appendChild(drag.el); moveGhost(e); };
            const moveGhost = e => { if (!drag) return; drag.el.style.left = `${e.clientX + 8}px`; drag.el.style.top = `${e.clientY + 8}px`; box.querySelectorAll('[data-sp2-cell].is-over').forEach(x => x.classList.remove('is-over')); document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-sp2-cell]')?.classList.add('is-over'); };
            const up = e => { if (!drag) return; const d0 = drag; drag = null; d0.el.remove(); box.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-sp2-cell]'); if (cell) run(moveTo(pl, d0.id, cell.dataset.sp2Cell)); };
            box.addEventListener('pointerdown', down); window.addEventListener('pointermove', moveGhost); window.addEventListener('pointerup', up, {once: false});
            dlg.addEventListener('close', () => { window.removeEventListener('pointermove', moveGhost); window.removeEventListener('pointerup', up); });
            box.addEventListener('keydown', e => { const ch = e.target.closest?.('[data-sp2-chip]'); if (!ch || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); UI().menuAt?.(ch, (pl.data.cells || []).map(c => ({icon: '→', label: c.name, run: () => run(moveTo(pl, Number(ch.dataset.sp2Chip), c.id))})), {title: i18n('Vers quelle case ?')}); });
        }
        async function pickParcel(pl, c) {
            const past = await api('suivi', {op: 'plus_pastures'}).catch(() => ({parcels: []}));
            if (!(past.parcels || []).length) return toast(i18n('Aucune parcelle dans 🌾 Pâtures et transhumance.'), 'error');
            UI().menuAt?.(box, past.parcels.map(s => ({icon: '🌾', label: s.name, run: () => { pastures = null; run(savePlan(pl, pl.data.cells.map(x => x.id === c.id ? {...x, kind: 'parcelle', site_id: s.id} : x), i18n('La case montre la parcelle.'))); }})), {title: i18n('Quelle parcelle ?')});
        }
        run(draw());
    }

    /* ═════════ 🤝 Famille d'accueil et association ═════════ */
    const OUTCOMES = [['', '— en cours —'], ['adopte', 'Adopté'], ['retour', 'Retour à l’association'], ['transfert', 'Transféré'], ['deces', 'Décédé'], ['autre', 'Autre']];
    async function fosterDialog() {
        const ro = RO();
        const dlg = ext.openDialog({eyebrow: i18n('SUIVI DES ANIMAUX'), title: i18n('🤝 Famille d’accueil'), wide: true, body: `<div class="sp2-tool" data-sp2-foster>${holderNow()}</div>`, submitLabel: i18n('Fermer'), onSubmit: () => true});
        const box = dlg.querySelector('[data-sp2-foster]');
        const draw = async () => {
            const F = await get('fosters'), pets = F.pets || {}, t = today();
            const days = f => { const n = diffDays(f.arrival, f.departure || t); return Number.isFinite(n) ? n : ''; };
            box.innerHTML = `${ro ? '' : `<div class="sp2-row"><button type="button" class="button small" data-f-new>${esc(i18n('＋ Animal accueilli'))}</button>${F.items.length ? `<button type="button" class="button small secondary" data-f-csv>${esc(i18n('⤓ Exporter (CSV, sans l’adoptant)'))}</button>` : ''}</div>`}
                ${F.items.length ? `<div class="data-table-wrap"><table class="data-table sp2-ftable"><thead><tr><th>${esc(i18n('Animal'))}</th><th>${esc(i18n('Arrivée'))}</th><th>${esc(i18n('Durée'))}</th><th>${esc(i18n('Association'))}</th><th>${esc(i18n('Suite'))}</th><th></th></tr></thead><tbody>
                ${F.items.map(f => `<tr><td>${esc(f.pet_id ? pets[f.pet_id]?.title || f.name : f.name)}${f.species ? ` <small class="muted">${esc(f.species)}</small>` : ''}</td><td>${esc(frOf(f.arrival))}</td><td>${esc(i18n('{n} j', {n: days(f)}))}</td><td>${esc(f.assoc)}</td><td>${esc(i18n((OUTCOMES.find(o => o[0] === f.outcome) || OUTCOMES[0])[1]))}${f.departure ? ` <small class="muted">${esc(frOf(f.departure))}</small>` : ''}${f.has_private && !ro ? ' <span title="' + esc(i18n('Adoptant noté (privé)')) + '">🔒</span>' : ''}</td>
                    <td>${ro ? '' : `<button type="button" class="icon-button small" data-f-edit="${f.id}" aria-label="${esc(i18n('Modifier'))}">✎</button><button type="button" class="icon-button small" data-f-del="${f.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button>`}</td></tr>`).join('')}</tbody></table></div>` : empty(i18n('Aucun animal accueilli pour l’instant.'), '🤝')}
                <p class="muted sp2-small">${esc(i18n('🔒 Le nom de l’adoptant reste privé : jamais exporté, jamais montré en consultation, aux invités ni dans un colis.'))}</p>`;
            box.onclick = e => {
                const b = e.target.closest('button'); if (!b) return; const f = F.items.find(x => x.id === Number(b.dataset.fEdit || b.dataset.fDel));
                if (b.dataset.fNew !== undefined) return run(fosterEdit(null, draw));
                if (b.dataset.fEdit) return run(fosterEdit(f, draw));
                if (b.dataset.fDel) return run(delWithUndo('foster', f.id, i18n('Accueil supprimé.'), () => run(draw())));
                if (b.dataset.fCsv !== undefined) return run(get('foster_csv').then(/* cellules déjà protégées côté serveur : sp2_foster_csv, même règle que csvSafe */ r => { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([r.csv], {type: 'text/csv;charset=utf-8'})), download: r.filename}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }));
            };
        };
        run(draw());
    }
    function fosterEdit(f, after) {
        const dlg = ext.openDialog({eyebrow: i18n('FAMILLE D’ACCUEIL'), title: f ? i18n('Modifier l’accueil') : i18n('Animal accueilli'), body: `<div class="form-grid sp2-form">
            <div><span class="pk-lab">${esc(i18n('L’animal (s’il a une fiche)'))}</span>${P().pickerField({name: 'pet_id', kind: 'pet', value: f?.pet_id || null})}</div><label>${esc(i18n('Ou son nom'))}<input name="name" maxlength="120" value="${esc(f?.name || '')}"></label>
            <label>${esc(i18n('Espèce'))}<input name="species" maxlength="40" value="${esc(f?.species || '')}"></label><label>${esc(i18n('Association'))}<input name="assoc" maxlength="200" value="${esc(f?.assoc || '')}"></label>
            <label>${esc(i18n('Arrivée le'))}<input name="arrival" data-ui-date required value="${esc(frOf(f?.arrival || today()))}"></label><label>${esc(i18n('Départ le'))}<input name="departure" data-ui-date value="${esc(frOf(f?.departure))}"></label>
            <label>${esc(i18n('Suite'))}<select name="outcome">${OUTCOMES.map(([k, l]) => `<option value="${k}" ${k === (f?.outcome || '') ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            <label>🔒 ${esc(i18n('Adoptant (privé)'))}<input name="private_text" maxlength="300" autocomplete="off" ${f?.has_private ? `placeholder="•••••• ${esc(i18n('(noté, caché)'))}"` : ''}>${f?.has_private ? `<button type="button" class="link-button" data-f-show>👁 ${esc(i18n('Afficher'))}</button>` : ''}</label>
            <label class="sp2-span2">${esc(i18n('Soins pendant l’accueil'))}<textarea name="care" rows="3" maxlength="4000">${esc(f?.care || '')}</textarea></label></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => {
                const v = new FormData(form), body = {id: f?.id || 0, pet_id: Number(v.get('pet_id')) || 0, name: v.get('name'), species: v.get('species'), assoc: v.get('assoc'), arrival: v.get('arrival'), departure: v.get('departure'), outcome: v.get('outcome'), care: v.get('care')};
                const pv = String(v.get('private_text') || ''); if (!f || pv.trim() || form.elements.private_text.dataset.touched) body.private_text = pv;
                if (!body.pet_id && !String(body.name || '').trim()) { UI().fail?.(form.elements.name, i18n('Choisis l’animal ou écris son nom.')); return false; }
                await post('foster_save', body); await after(); toast(i18n('Enregistré.'), 'success');
            }});
        dlg.querySelector('[name="private_text"]')?.addEventListener('input', e => { e.target.dataset.touched = '1'; });
        dlg.querySelector('[data-f-show]')?.addEventListener('click', e => { e.preventDefault(); run(get('foster_private', {id: f.id}).then(r => { const i = dlg.querySelector('[name="private_text"]'); i.value = r.text; i.dataset.touched = '1'; e.target.remove(); })); });
    }

    /* ═════════ 📷 Les photos de piège photo en lot ═════════ */
    const isDesktop = () => !!root.lcnda || /Electron/i.test(navigator.userAgent || '');
    async function trapDialog() {
        if (RO()) return toast(i18n('Mode consultation : rien à modifier.'));
        const p = prefs(); let photos = [], groups = [];
        const dlg = ext.openDialog({eyebrow: i18n('SUIVI DES ANIMAUX'), title: i18n('📷 Photos de piège photo en lot'), wide: true, body: `<div class="sp2-form sp2-trap">
            <div class="sp2-row"><label class="button small">${esc(i18n('⤒ Choisir des photos'))}<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-t-files></label>${isDesktop() ? `<label class="button small secondary">${esc(i18n('📁 Choisir un dossier'))}<input type="file" webkitdirectory multiple hidden data-t-dir></label>` : ''}</div>
            <div class="form-grid"><label>${esc(i18n('Piège n°'))}<input name="camera" maxlength="120"></label><label>${esc(i18n('Écart entre deux passages'))}<input name="gap" type="number" min="0" max="240" value="${p.trapGap}" data-unit="min"></label>
            <div><span class="pk-lab">${esc(i18n('Site de suivi'))}</span>${P().pickerField({name: 'site_id', kind: 'tsite'})}</div><div><span class="pk-lab">${esc(i18n('Lieu'))}</span>${P().pickerField({name: 'place_id', kind: 'place'})}</div>
            <label>${esc(i18n('Photos gardées par passage'))}<select name="keep"><option value="all">${esc(i18n('toutes'))}</option><option value="1">${esc(i18n('la première seulement'))}</option><option value="3">${esc(i18n('les trois premières'))}</option></select></label></div>
            <p class="muted sp2-small">${esc(i18n('La date et l’heure sont lues dans les photos (EXIF), sur l’ordinateur. Les photos vont dans les médias de l’app ; rien ne part sur Internet.'))}</p>
            <div data-t-prev></div></div>`,
            submitLabel: i18n('Créer les observations'),
            onSubmit: async form => {
                if (!groups.length) { toast(i18n('Choisis d’abord des photos.'), 'error'); return false; }
                const v = new FormData(form), keep = String(v.get('keep')), items = [], prog = dlg.querySelector('[data-t-prog]');
                const chosen = groups.map((g, i) => ({g, sp: (form.querySelector(`[data-t-sp="${i}"]`)?.value || '').trim(), pet: Number(form.querySelector(`[data-t-pet="${i}"] input[type=hidden]`)?.value) || 0, n: Number(form.querySelector(`[data-t-n="${i}"]`)?.value) || null, skip: form.querySelector(`[data-t-skip="${i}"]`)?.checked}))
                    .filter(c => !c.skip);
                let done = 0; const total = chosen.reduce((s, c) => s + (keep === 'all' ? c.g.items.length : Math.min(Number(keep), c.g.items.length)), 0);
                for (const c of chosen) {
                    const mids = [];
                    for (const it of (keep === 'all' ? c.g.items : c.g.items.slice(0, Number(keep)))) { const m = await root.LCNDA_MEDIA_PICKER.importMediaFile(it.file, ['image']); mids.push(Number(m.id)); done++; if (prog) prog.textContent = i18n('Envoi des photos : {n} sur {t}…', {n: done, t: total}); }
                    const d0 = new Date(c.g.t0);
                    items.push({date: `${pad(d0.getDate())}/${pad(d0.getMonth() + 1)}/${d0.getFullYear()}`, time: `${pad(d0.getHours())}:${pad(d0.getMinutes())}`, pet_id: c.pet, count: c.n, media_ids: mids, camera: String(v.get('camera') || ''), site_id: Number(v.get('site_id')) || 0, place_id: Number(v.get('place_id')) || 0,
                        note: [c.sp ? `📷 ${c.sp}` : '📷', i18n('{n} photo(s), de {a} à {b}', {n: c.g.items.length, a: new Date(c.g.t0).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'}), b: new Date(c.g.t1).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'})})].join(' · ')});
                }
                if (!Number(v.get('site_id')) && !Number(v.get('place_id'))) items.forEach(it => { it.place_text = String(v.get('camera') || '') ? i18n('Piège {n}', {n: v.get('camera')}) : i18n('Piège photo'); });
                const r = await post('trap_import', {items});
                ext.suivi?.U?.invalidate?.(); A().renderDashboard?.();
                batchUndo(i18n('{n} observations créées (les photos restent dans les médias).', {n: r.ids.length}), r.batch, () => { ext.suivi?.U?.invalidate?.(); A().renderDashboard?.(); });
            }});
        const form = dlg.querySelector('form');
        const PM = root.LCNDA_PHOTOMETA;
        const readFiles = async files => {
            const list = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name)).slice(0, 3000);
            const prev = dlg.querySelector('[data-t-prev]'); prev.innerHTML = `<div data-t-prog>${window.LCNDA_UI.spinner(i18n('Lecture des dates : {n} photos…', {n: list.length}))}</div>`;
            photos = [];
            for (const f of list) { const u8 = new Uint8Array(await f.slice(0, 262144).arrayBuffer()); const t = exifTime(u8, PM); photos.push({file: f, name: f.name, t: t ?? f.lastModified, fromFile: t == null}); }
            regroup();
        };
        const regroup = () => {
            groups = groupPassages(photos, Number(form.elements.gap.value));
            const noExif = photos.filter(x => x.fromFile).length, prev = dlg.querySelector('[data-t-prev]');
            prev.innerHTML = `<p><b>${esc(i18n('{n} photos, {g} passages', {n: photos.length, g: groups.length}))}</b>${noExif ? ` · <span class="sp2-warn">${esc(i18n('{n} sans date dans la photo : date du fichier prise', {n: noExif}))}</span>` : ''}</p><p class="muted" data-t-prog></p>
                <div class="sp2-passages">${groups.map((g, i) => `<section class="sp2-pass"><header><b>${esc(passAt(g.t0))}</b> · ${esc(i18n('{n} photo(s)', {n: g.items.length}))} <label class="checkbox-line"><input type="checkbox" data-t-skip="${i}"> ${esc(i18n('ne pas garder'))}</label></header>
                    <div class="sp2-thumbs">${g.items.slice(0, 3).map(it => `<img alt="" data-t-thumb="${esc(it.name)}">`).join('')}${g.items.length > 3 ? `<span>+${g.items.length - 3}</span>` : ''}</div>
                    <div class="form-grid"><label>${esc(i18n('Espèce vue'))}<input data-t-sp="${i}" maxlength="80" list="sp2-trap-species" placeholder="${esc(i18n('Renard roux, chevreuil…'))}"></label><label>${esc(i18n('Combien'))}<input type="number" min="0" max="10000" data-t-n="${i}"></label><div data-t-pet="${i}"><span class="pk-lab">${esc(i18n('L’animal (s’il a une fiche)'))}</span>${P().pickerField({name: '', hiddenName: false, kind: 'pet'})}</div></div></section>`).join('')}</div>
                <datalist id="sp2-trap-species">${['Renard roux', 'Chevreuil', 'Sanglier', 'Blaireau', 'Fouine', 'Hérisson', 'Chat', 'Cerf élaphe', 'Lièvre', 'Écureuil roux'].map(s => `<option value="${esc(i18n(s))}">`).join('')}</datalist>`;
            const urls = []; prev.querySelectorAll('[data-t-thumb]').forEach(img => { const ph = photos.find(x => x.name === img.dataset.tThumb); if (ph) { const u = URL.createObjectURL(ph.file); urls.push(u); img.src = u; } });
            dlg.addEventListener('close', () => urls.forEach(u => URL.revokeObjectURL(u)), {once: true});
        };
        dlg.querySelector('[data-t-files]').addEventListener('change', e => run(readFiles(e.target.files)));
        dlg.querySelector('[data-t-dir]')?.addEventListener('change', e => run(readFiles(e.target.files)));
        form.elements.gap.addEventListener('change', () => photos.length && regroup());
    }

    /* ═════════ 🐾 indice, 🎙 son, ✏️ croquis : dans la fenêtre d'une observation ═════════ */
    const SIGNS = [['indice_empreinte', '🐾 Indice : empreinte'], ['indice_crotte', '💩 Indice : crotte'], ['indice_plume', '🪶 Indice : plume, poil'], ['indice_nid', '🪺 Indice : nid, terrier'], ['indice_cri', '👂 Indice : cri entendu'], ['indice_reste', '🦴 Indice : reste de repas']];
    const isSign = k => /^indice_/.test(String(k || ''));
    function labelSigns() { const C = SV(); if (C?.BEHAVIORS) SIGNS.forEach(([k, l]) => { C.BEHAVIORS[k] = i18n(l); }); }
    function decorateObsDialog(dlg) {
        const form = dlg.querySelector('form'), anchor = form?.querySelector('[data-sea]'); if (!anchor || form.querySelector('[data-sp2-obs]')) return;
        const p = prefs().on; if (!p.signs && !p.sound && !p.sketch) return;
        labelSigns();
        const fs = document.createElement('fieldset'); fs.className = 'sv-sea sp2-obsx'; fs.dataset.sp2Obs = '1';
        const curSign = () => [...form.querySelectorAll('[data-beh] [data-b].is-on')].map(b => b.dataset.b).find(isSign) || '';
        fs.innerHTML = `<legend>${esc(i18n('🐾 Indice · 🎙 Son · ✏️ Croquis'))}</legend>
            ${p.signs ? `<label>${esc(i18n('Sans voir l’animal : un indice'))}<select data-sp2-sign><option value="">${esc(i18n('— animal vu —'))}</option>${SIGNS.map(([k, l]) => `<option value="${k}" ${curSign() === k ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>` : ''}
            <div class="sp2-row">${p.sound ? `${root.MediaRecorder && navigator.mediaDevices?.getUserMedia ? `<button type="button" class="button small secondary" data-sp2-rec>${esc(i18n('🎙 Enregistrer'))}</button>` : ''}<label class="button small secondary">${esc(i18n('⤒ Joindre un son'))}<input type="file" accept="audio/*" hidden data-sp2-audio></label><button type="button" class="button small secondary" data-sp2-specall>${esc(i18n('📊 Spectrogramme'))}</button>` : ''}
            ${p.sketch ? `<button type="button" class="button small secondary" data-sp2-sketch>${esc(i18n('✏️ Croquis'))}</button>` : ''}</div><div data-sp2-spec></div>`;
        anchor.after(fs);
        const field = form.querySelector('[data-media-field]');
        const addMedia = id => { const MP = root.LCNDA_MEDIA_PICKER; if (!MP || !field) return; const cur = MP.mediaValue(field) || []; MP.mediaSet(field, [...cur, Number(id)]); };
        fs.addEventListener('change', e => {
            if (e.target.matches('[data-sp2-sign]')) { const was = curSign(), want = e.target.value; const tog = k => { const b = document.createElement('button'); b.type = 'button'; b.dataset.b = k; b.hidden = true; fs.appendChild(b); b.click(); b.remove(); }; if (was && was !== want) tog(was); if (want && want !== was) tog(want); return; }
            if (e.target.matches('[data-sp2-audio]') && e.target.files[0]) { const f = e.target.files[0]; run((async () => { const m = await root.LCNDA_MEDIA_PICKER.importMediaFile(f, ['audio']); addMedia(m.id); await specOf(f, fs.querySelector('[data-sp2-spec]')); })()); }
        });
        let rec = null;
        fs.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.sp2Rec !== undefined) {
                if (rec) { rec.stop(); return; }
                run((async () => { const stream = await navigator.mediaDevices.getUserMedia({audio: true}); const chunks = []; rec = new MediaRecorder(stream); rec.ondataavailable = ev => chunks.push(ev.data); b.textContent = i18n('⏹ Arrêter');
                    rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); b.textContent = i18n('🎙 Enregistrer'); const type = rec.mimeType || 'audio/webm'; rec = null; const f = new File([new Blob(chunks, {type})], `son-${Date.now()}.${/ogg/.test(type) ? 'ogg' : /mp4/.test(type) ? 'm4a' : 'webm'}`, {type: type.split(';')[0]}); run((async () => { const m = await root.LCNDA_MEDIA_PICKER.importMediaFile(f, ['audio']); addMedia(m.id); await specOf(f, fs.querySelector('[data-sp2-spec]')); })()); };
                    rec.start(); })());
                return;
            }
            if (b.dataset.sp2Specall !== undefined) return run(specOfField(field, fs.querySelector('[data-sp2-spec]')));
            if (b.dataset.sp2Sketch !== undefined) return run(sketchDialog().then(f => f && root.LCNDA_MEDIA_PICKER.importMediaFile(f, ['image']).then(m => addMedia(m.id))));
        });
    }
    /** 📊 le spectrogramme calculé ici (Web Audio + le moteur de l'enquête sur un son) : rien n'est envoyé */
    async function specOf(blobOrBuf, host) {
        const E = root.LCNDA_EPO, AC = root.AudioContext || root.webkitAudioContext; if (!E?.spectrogram || !AC || !host) { if (host) host.innerHTML = `<p class="muted">${esc(i18n('Le spectrogramme n’est pas disponible ici.'))}</p>`; return; }
        host.innerHTML = `<p class="muted">${window.LCNDA_UI.spinner(i18n('Calcul du spectrogramme…'), {inline: true})}</p>`;
        const buf = blobOrBuf instanceof ArrayBuffer ? blobOrBuf : await blobOrBuf.arrayBuffer(), ac = new AC();
        try {
            const ab = await ac.decodeAudioData(buf.slice(0)), n = Math.min(ab.length, Math.round(ab.sampleRate * 120)), x = new Float32Array(n);
            for (let c = 0; c < ab.numberOfChannels; c++) { const ch = ab.getChannelData(c); for (let i = 0; i < n; i++) x[i] += ch[i] / ab.numberOfChannels; }
            const sp = E.spectrogram(x, ab.sampleRate, {size: 1024, cols: 600}), H = Math.min(sp.bins, 200), W = sp.cols, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'sp2-spec'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', i18n('Spectrogramme'));
            const g = cv.getContext('2d'), img = g.createImageData(W, H); let mx = -200; for (let i = 0; i < sp.data.length; i++) if (sp.data[i] > mx) mx = sp.data[i];
            const lo = mx - 80; for (let xx = 0; xx < W; xx++) for (let y = 0; y < H; y++) { const b = Math.floor((H - 1 - y) / H * sp.bins), v = Math.max(0, Math.min(1, (sp.data[xx * sp.bins + b] - lo) / (mx - lo))), i = (y * W + xx) * 4; img.data[i] = Math.round(255 * Math.min(1, v * 1.5)); img.data[i + 1] = Math.round(255 * Math.max(0, v * 1.6 - 0.5)); img.data[i + 2] = Math.round(120 * (1 - v)); img.data[i + 3] = 255; }
            g.putImageData(img, 0, 0);
            host.innerHTML = ''; host.appendChild(cv); host.insertAdjacentHTML('beforeend', `<p class="muted sp2-small">${esc(i18n('Le temps de gauche à droite ({s} s), les graves en bas, les aigus en haut (jusqu’à {k} kHz). Calculé sur l’ordinateur.', {s: Math.round(n / ab.sampleRate * 10) / 10, k: Math.round(ab.sampleRate / 2000)}))}</p>`);
        } catch (_) { host.innerHTML = `<p class="muted">${esc(i18n('Ce son n’a pas pu être lu ici.'))}</p>`; }
        finally { try { ac.close(); } catch (_) {} }
    }
    async function specOfField(field, host) {
        const MP = root.LCNDA_MEDIA_PICKER, ids = MP?.mediaValue?.(field) || [];
        const items = ids.length && MP?.loadMedia ? await MP.loadMedia(ids) : [], au = items.find(m => m.media_type === 'audio');
        if (!au) { host.innerHTML = `${window.LCNDA_APP.empty(i18n('Aucun son dans cette observation.'))}`; return; }
        const r = await fetch(mediaUrl(au.filename)); if (!r.ok) { host.innerHTML = `<p class="muted">${esc(i18n('Ce son n’a pas pu être lu ici.'))}</p>`; return; }
        await specOf(await r.arrayBuffer(), host);
    }
    /** ✏️ un croquis rapide : crayon, gomme, couleurs, ↶ ; rendu en PNG */
    function sketchDialog() {
        return new Promise(resolve => {
            let out = null;
            const dlg = ext.openDialog({eyebrow: i18n('OBSERVATION'), title: i18n('✏️ Croquis de terrain'), wide: true, body: `<div class="sp2-sketch"><div class="sp2-row" role="toolbar">${['#111111', '#055dff', '#c92a2a', '#2f9e44', '#8a5a00'].map((c, i) => `<button type="button" class="sp2-sw${i ? '' : ' is-on'}" data-sk-col="${c}" style="background:${c}" aria-label="${esc(i18n('Couleur'))}"></button>`).join('')}<button type="button" class="button small secondary" data-sk-eraser>${esc(i18n('Gomme'))}</button><button type="button" class="button small secondary" data-sk-undo>${esc(i18n('↶ Annuler le trait'))}</button><label>${esc(i18n('Épaisseur'))} <input type="range" min="1" max="16" value="3" data-sk-w></label></div>
                <canvas width="900" height="600" class="sp2-canvas" data-sk-cv aria-label="${esc(i18n('Zone de dessin'))}"></canvas></div>`,
                submitLabel: i18n('Joindre le croquis'),
                onSubmit: async () => { const cv = dlg.querySelector('[data-sk-cv]'); out = await new Promise(r => cv.toBlob(b => r(b ? new File([b], `croquis-${Date.now()}.png`, {type: 'image/png'}) : null), 'image/png')); }});
            dlg.addEventListener('close', () => resolve(out), {once: true});
            const cv = dlg.querySelector('[data-sk-cv]'), g = cv.getContext('2d'), strokes = []; let col = '#111111', er = false, cur = null;
            const paint = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.lineCap = g.lineJoin = 'round'; strokes.forEach(s => { g.strokeStyle = s.c; g.lineWidth = s.w; g.beginPath(); s.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }); };
            const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
            cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); cur = {c: er ? '#ffffff' : col, w: Number(dlg.querySelector('[data-sk-w]').value) * (er ? 4 : 1), p: [pt(e)]}; strokes.push(cur); });
            cv.addEventListener('pointermove', e => { if (!cur) return; cur.p.push(pt(e)); paint(); });
            cv.addEventListener('pointerup', () => { cur = null; });
            dlg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.skCol) { col = b.dataset.skCol; er = false; dlg.querySelectorAll('[data-sk-col]').forEach(x => x.classList.toggle('is-on', x === b)); } if (b.dataset.skEraser !== undefined) er = !er; if (b.dataset.skUndo !== undefined) { strokes.pop(); paint(); } });
            paint();
        });
    }
    new MutationObserver(() => { document.querySelectorAll('dialog[open] .sv-obs').forEach(o => { const d = o.closest('dialog'); if (d && !d.querySelector('[data-sp2-obs]')) decorateObsDialog(d); }); }).observe(document.documentElement, {childList: true, subtree: true});

    /** 📊 les indices sont comptés à part dans le bloc « Chiffres » du suivi */
    function wrapStats() {
        const w = ext.dashboard.sv_stats; if (!w || w.sp2) return false;
        const orig = w.render;
        ext.dashboard.sv_stats = {...w, sp2: true, render: (index, widget, span, D) => {
            if (!D || !isOn('signs')) return orig(index, widget, span, D);
            const signs = (D.obs || D.observations || []).filter(o => (o.behaviors || []).some(isSign));
            if (!signs.length) return orig(index, widget, span, D);
            const D2 = {...D}; if (D.obs) D2.obs = D.obs.filter(o => !signs.includes(o)); if (D.observations) D2.observations = D.observations.filter(o => !signs.includes(o));
            return String(orig(index, widget, span, D2)).replace('<div class="sv-kpis">', `<div class="sv-kpis"><div class="sp2-kpi-signs"><small>${esc(i18n('Indices de présence'))}</small><b>${signs.length}</b></div>`);
        }};
        return true;
    }
    if (!wrapStats()) document.addEventListener('DOMContentLoaded', wrapStats, {once: true});

    /* ═════════ 🕰 Les animaux de la famille à travers le temps ═════════ */
    async function familyDialog() {
        const dlg = ext.openDialog({eyebrow: i18n('SUIVI DES ANIMAUX'), title: i18n('🕰 Les animaux de la famille à travers le temps'), wide: true, body: `<div class="sp2-tool" data-sp2-fam>${holderNow()}</div>`, submitLabel: i18n('Fermer'), onSubmit: () => true});
        const box = dlg.querySelector('[data-sp2-fam]'), F = await get('family_time');
        if (!F.pets.length) { box.innerHTML = empty(i18n('Aucun animal relié à une personne. Dans la fiche d’un animal, « Ses maîtres » le relie à quelqu’un.'), '🕰'); return; }
        const svg = familySvg(F);
        box.innerHTML = `${F.masked ? `<p class="muted">${esc(i18n('Les personnes vivantes sont masquées.'))}</p>` : ''}<div class="sp2-fam-scroll">${svg}</div><button type="button" class="link-button" data-fam-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>`;
        box.querySelector('[data-fam-layout]').addEventListener('click', () => { if (!ext.suiviPlus?.toLayout) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); dlg.close(); run(ext.suiviPlus.toLayout(svg, i18n('Les animaux de la famille à travers le temps'), '')); });
    }
    function familySvg(F) {
        const now = new Date().getFullYear(), owners = F.owners.slice().sort((a, b) => (a.b ?? 9999) - (b.b ?? 9999));
        const gen = o => (o.b ? Math.floor((o.b - 1800) / 25) : 99), bands = [...new Set(owners.map(gen))];
        const years = [...owners.flatMap(o => [o.b, o.d]), ...F.pets.flatMap(p => [p.b, p.d])].filter(Boolean), y0 = Math.min(now - 30, ...years) - 2, y1 = now + 2;
        const W = 900, L = 170, X = y => L + (y - y0) / (y1 - y0) * (W - L - 20); let y = 34; const rows = [];
        for (const b of bands) {
            rows.push(`<text x="8" y="${y + 4}" font-size="12" font-weight="700" fill="#055dff">${esc(b === 99 ? i18n('Sans date') : i18n('Génération née vers {a}', {a: 1800 + b * 25}))}</text>`); y += 16;
            for (const o of owners.filter(x => gen(x) === b)) {
                const ox0 = X(o.b || y0), ox1 = X(o.d || (o.masked ? y1 : now));
                rows.push(`<text x="8" y="${y + 11}" font-size="12" fill="#111">${esc(o.name)}</text><rect x="${ox0}" y="${y + 2}" width="${Math.max(2, ox1 - ox0)}" height="12" fill="#adb5bd" fill-opacity=".5" stroke="#111" stroke-width="1"/>`); y += 18;
                for (const p of F.pets.filter(pp => pp.owners.includes(o.key))) { const px0 = X(p.b || (o.b ? o.b + 20 : y0)), px1 = X(p.d || (p.b ? Math.min(now, p.b + 12) : px0 + 2)); rows.push(`<text x="22" y="${y + 10}" font-size="11" fill="#333">🐾 ${esc(p.title)}</text><rect x="${px0}" y="${y + 2}" width="${Math.max(3, px1 - px0)}" height="9" fill="#2f9e44"/>`); y += 14; }
                y += 4;
            }
            y += 6;
        }
        const ticks = []; for (let t = Math.ceil(y0 / 25) * 25; t <= y1; t += 25) ticks.push(`<line x1="${X(t)}" y1="22" x2="${X(t)}" y2="${y}" stroke="#ccc"/><text x="${X(t)}" y="16" font-size="11" text-anchor="middle" fill="#555">${t}</text>`);
        return `<svg xmlns="http://www.w3.org/2000/svg" class="sp2-fam" viewBox="0 0 ${W} ${y + 8}" width="${W}" height="${y + 8}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="${esc(i18n('Frise des animaux et de leurs maîtres'))}"><rect width="${W}" height="${y + 8}" fill="#fff"/>${ticks.join('')}${rows.join('')}</svg>`;
    }

    /* ═════════ 📜 Les bêtes des ancêtres (fiche d'une personne, et depuis l'acte) ═════════ */
    ext.personBlocks.ancestor_beasts = (index, detail) => {
        if (detail?.person?.kind === 'animal' || !isOn('beasts')) return '';
        const pid = Number(detail?.person?.id) || 0; if (!pid) return '';
        ext._sp2Acts = ext._sp2Acts || {}; ext._sp2Acts[pid] = (detail?.heritage?.acts || []).filter(a => a.act_id && a.state !== 'tolink').map(a => ({id: Number(a.act_id), title: a.title || ''}));
        return A().card(index, i18n('📜 Les bêtes de ses ancêtres'), '', holder('beasts', pid), 'span-12 sp2-beasts-card', RO() ? '' : `<button type="button" class="button small" data-sp2-beast-new="${pid}">${esc(i18n('＋ Relever des bêtes'))}</button>`);
    };
    FILL.beasts = async h => {
        const pid = Number(h.dataset.sp2Id), B = await get('beasts', {person_id: pid}), ro = RO();
        if (!B.items.length) { h.innerHTML = `${window.LCNDA_APP.empty(i18n('Aucune bête relevée. Dans un inventaire après décès, un contrat de mariage ou un recensement agricole, note les animaux cités : on voit la ferme à chaque époque.'))}`; return; }
        const by = {}; B.items.forEach(x => { const k = x.year ? String(x.year) : (x.date || '?'); (by[k] = by[k] || []).push(x); });
        h.innerHTML = `<div class="sp2-beasts">${Object.entries(by).sort(([a], [b]) => a.localeCompare(b)).map(([k, list]) => `<section><h4>${esc(k)}</h4><ul class="sp2-list">${list.map(x => `<li><b>${x.count ?? '?'}</b> ${esc(x.species)}${x.value ? ` · ${esc(x.value)}` : ''}${x.act_id ? ` · 📜 ${esc(B.acts?.[x.act_id] || i18n('acte'))}` : ''}${x.note ? ` <small class="muted">${esc(x.note)}</small>` : ''}${ro ? '' : ` <button type="button" class="icon-button small" data-sp2-beast-edit="${x.id}" data-sp2-person="${pid}" aria-label="${esc(i18n('Modifier'))}">✎</button><button type="button" class="icon-button small" data-sp2-beast-del="${x.id}" data-sp2-person="${pid}" aria-label="${esc(i18n('Supprimer'))}">🗑</button>`}</li>`).join('')}</ul></section>`).join('')}</div>`;
        h._items = B.items;
    };
    function beastDialog(pid, item = null, actId = 0) {
        if (RO()) return toast(i18n('Mode consultation : rien à modifier.'));
        const acts = ext._sp2Acts?.[pid] || [];
        ext.openDialog({eyebrow: i18n('LES BÊTES DES ANCÊTRES'), title: item ? i18n('Modifier le relevé') : i18n('Relever des bêtes'), body: `<div class="form-grid sp2-form">
            <label>${esc(i18n('Quelles bêtes'))}<input name="species" required maxlength="80" list="sp2-beast-list" value="${esc(item?.species || '')}" placeholder="${esc(i18n('vaches, brebis, cheval…'))}"><datalist id="sp2-beast-list">${['vaches', 'bœufs', 'brebis', 'moutons', 'chèvres', 'cochons', 'cheval', 'jument', 'âne', 'poules', 'ruches'].map(s => `<option value="${esc(i18n(s))}">`).join('')}</datalist></label>
            <label>${esc(i18n('Combien'))}<input name="count" type="number" min="0" max="1000000" value="${esc(item?.count ?? '')}"></label>
            <label>${esc(i18n('Date ou année de l’acte'))}<input name="date" maxlength="60" value="${esc(item?.date || (item?.year ?? ''))}" placeholder="1789"></label><label>${esc(i18n('Valeur (comme dans l’acte)'))}<input name="value" maxlength="120" value="${esc(item?.value || '')}" placeholder="${esc(i18n('120 livres'))}"></label>
            <label class="sp2-span2">${esc(i18n('L’acte'))}<select name="act_id"><option value="">${esc(i18n('— aucun —'))}</option>${acts.map(a => `<option value="${a.id}" ${(item?.act_id || actId) === a.id ? 'selected' : ''}>${esc(a.title)}</option>`).join('')}${actId && !acts.some(a => a.id === actId) ? `<option value="${actId}" selected>${esc(i18n('acte'))} n°${actId}</option>` : ''}</select></label>
            <label class="sp2-span2">${esc(i18n('Note'))}<textarea name="note" rows="2" maxlength="2000">${esc(item?.note || '')}</textarea></label></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => { const v = new FormData(form); if (!String(v.get('species') || '').trim()) { UI().fail?.(form.elements.species, i18n('Dis quelles bêtes (ex. vaches, brebis, cheval).')); return false; }
                const r = await post('beast_save', {id: item?.id || 0, person_id: pid, species: v.get('species'), count: v.get('count'), date: v.get('date'), value: v.get('value'), act_id: Number(v.get('act_id')) || 0, note: v.get('note')});
                refill('[data-sp2-fill="beasts"]'); if (!item) undo(i18n('Bêtes relevées.'), async () => { await post('delete', {type: 'beast', id: r.id}); refill('[data-sp2-fill="beasts"]'); }); else toast(i18n('Enregistré.'), 'success'); }});
    }

    /* ═════════ ⇆ Comparer deux animaux ═════════ */
    async function compareDialog(firstId = 0) {
        const dlg = ext.openDialog({eyebrow: i18n('SUIVI DES ANIMAUX'), title: i18n('⇆ Comparer deux animaux'), wide: true, body: `<div class="sp2-tool"><div class="form-grid"><div><span class="pk-lab">${esc(i18n('Le premier'))}</span>${P().pickerField({name: 'a', kind: 'pet', value: firstId || null})}</div><div><span class="pk-lab">${esc(i18n('Le second'))}</span>${P().pickerField({name: 'b', kind: 'pet'})}</div></div><div data-cmp></div></div>`, submitLabel: i18n('Fermer'), onSubmit: () => true});
        const box = dlg.querySelector('[data-cmp]');
        const draw = async () => {
            const f = dlg.querySelector('form'), ids = [Number(f.elements.a?.value) || 0, Number(f.elements.b?.value) || 0];
            if (!ids[0] || !ids[1]) { box.innerHTML = `<p class="muted">${esc(i18n('Choisis deux animaux.'))}</p>`; return; }
            const [p1, p2, sv] = await Promise.all([petOf(ids[0]), petOf(ids[1]), api('suivi').catch(() => ({animals: []}))]);
            const col = pet => { const d = pet.data || {}, a = (sv.animals || []).find(x => x.id === pet.id) || {}, w = (a.weights || []).slice(-1)[0];
                return `<section class="sp2-cmp-col"><h3>${esc(pet.title)}</h3><dl class="data-list">${[[i18n('Espèce'), ext.speciesLabel?.(d.species) || d.species], [i18n('Race'), d.breed], [i18n('Sexe'), d.sex === 'M' ? '♂' : d.sex === 'F' ? '♀' : ''], [i18n('Naissance'), d.birth_date],
                    [i18n('Poids'), w ? `${kg(w.g)} (${frOf(w.iso)})` : d.weight], [i18n('Santé'), a.health ? `${a.health.state || ''} ${a.health.what_text || ''}`.trim() : ''], [i18n('Soins notés'), a.health_count ?? ''], [i18n('Père'), d.sire_name || pet.ancestors?.[d.sire_id]?.title], [i18n('Mère'), d.dam_name || pet.ancestors?.[d.dam_id]?.title],
                    [i18n('Petits', {ctx: 'offspring'}), (pet.offspring || []).length], [i18n('Observations', {ctx: 'sightings'}), a.obs_count ?? 0], [i18n('Vu la dernière fois'), a.last_obs?.iso ? frOf(a.last_obs.iso) : '']].map(([k, v]) => `<div class="data-row"><dt>${esc(k)}</dt><dd>${esc(v ?? '') || '—'}</dd></div>`).join('')}</dl></section>`; };
            box.innerHTML = `<div class="sp2-cmp">${col(p1)}${col(p2)}</div>`;
        };
        dlg.addEventListener('picker-change', () => run(draw())); dlg.addEventListener('change', () => run(draw())); run(draw());
    }

    /* ═════════ 🧰 Le bouton « Outils » du Suivi ═════════ */
    const TOOLS = [['hatch', '🥚', 'Couveuse', () => hatchDialog()], ['works', '🗓', 'Calendrier des travaux', () => worksDialog()], ['plan', '🏠', 'Plan des lieux', () => planDialog()], ['lots', '🐄', 'Les lots', () => lotsDialog()],
        ['foster', '🤝', 'Famille d’accueil', () => fosterDialog()], ['trap', '📷', 'Photos de piège photo en lot', () => trapDialog(), true], ['family', '🕰', 'Les animaux de la famille à travers le temps', () => familyDialog()], ['compare', '⇆', 'Comparer deux animaux', () => compareDialog()]];
    function decorate() {
        document.querySelectorAll('.sv-pagebar:not([data-sp2-tools])').forEach(bar => {
            bar.dataset.sp2Tools = '1'; const list = TOOLS.filter(([k, , , , w]) => isOn(k) && !(w && RO())); if (!list.length) return;
            const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary sp2-tools-btn'; b.textContent = i18n('🧰 Outils ▾'); b.setAttribute('aria-haspopup', 'menu');
            b.addEventListener('click', () => UI().menuAt?.(b, list.map(([, ic, l, fn]) => ({icon: ic, label: i18n(l), run: () => run(fn())})), {title: i18n('Outils du suivi')}));
            bar.appendChild(b);
        });
        // 📜 « depuis l'acte » : un bouton 🐄 sur chaque acte relié de la fiche d'une personne
        if (isOn('beasts') && !RO()) document.querySelectorAll('[data-pacts-person] [data-pacts-row]:not([data-sp2-act])').forEach(li => {
            li.dataset.sp2Act = '1'; const r = ext._pacts?.all?.[Number(li.dataset.pactsRow)], pid = Number(li.closest('[data-pacts-person]').dataset.pactsPerson); if (!r?.act_id || r.state === 'tolink') return;
            li.querySelector('.h-pacts-acts')?.insertAdjacentHTML('afterbegin', `<button type="button" class="icon-button small" data-sp2-beast-new="${pid}" data-sp2-act="${Number(r.act_id)}" title="${esc(i18n('Relever les bêtes citées dans cet acte'))}" aria-label="${esc(i18n('Relever les bêtes citées dans cet acte'))}">🐄</button>`);
        });
        // ⚖️ la note d'état à côté de la courbe du poids
        if (isOn('bcs')) document.querySelectorAll('[data-pa-growth]:not([data-sp2-bcs-done])').forEach(g => {
            g.dataset.sp2BcsDone = '1'; const id = Number(g.dataset.paGrowth); if (!id) return;
            petOf(id).then(pet => { if (!SHOW.bcs(pet.data || {}) || !g.isConnected) return; const wrap = document.createElement('div'); wrap.className = 'sp2-growth-row'; g.parentNode.insertBefore(wrap, g); wrap.appendChild(g); wrap.insertAdjacentHTML('beforeend', holder('bcs', id)); queueFill(); }).catch(() => {});
        });
    }
    new MutationObserver(() => queueFill()).observe(document.documentElement, {childList: true, subtree: true});
    ext.afterPerson = ext.afterPerson || []; ext.afterPerson.push(() => { careCache.clear(); petCache.clear(); queueFill(); });

    /* ═════════ Les widgets (Suivi et tableau de bord) ═════════ */
    const WIDGETS = [['sv_hoof2', '🐴 Prochains sabots et toilettages', '🐴', '6', 'Les prochaines visites du maréchal-ferrant, du pareur et du toiletteur, les retards en rouge.', 'hoof'],
        ['sv_hatch2', '🥚 Couveuse en cours', '🥚', '4', 'Les couvées en cours : le jour, le mirage, l’éclosion prévue (indicatif).', 'hatch'],
        ['sv_alert2', '🌡 Alerte chaleur et gel', '🌡', '4', 'Pour les animaux qui vivent dehors : la météo des prochains jours, demandée au clic, et une alerte chaleur ou gel.', 'alert']];
    function registerWidgets() {
        const app = A(); if (!app?.defaultDashboardBlocks) return;
        WIDGETS.forEach(([k, l, , w, info]) => { if (!app.defaultDashboardBlocks.some(x => x[0] === k)) app.defaultDashboardBlocks.push([k, l]); if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[k] = w; if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[k] = info; });
        ext.widgetFamilies = Object.assign(ext.widgetFamilies || {}, Object.fromEntries(WIDGETS.map(x => [x[0], 'animals'])));
    }
    registerWidgets(); document.addEventListener('DOMContentLoaded', registerWidgets, {once: true});
    const wTitle = (w, d) => { const t = String(w?.config?.title || '').trim() || i18n(d); return A().state?.module === 'dashboard' ? `🐾 ${t}` : t; };
    WIDGETS.forEach(([k, l]) => { ext.dashboard[k] = {load: () => Promise.resolve(null), render: (index, widget, span) => A().card(index, wTitle(widget, l), '', holder('w-' + k, 0), span)}; });
    FILL['w-sv_hoof2'] = async h => {
        if (!isOn('hoof') && !isOn('groom')) { h.innerHTML = empty(i18n('Éteint dans ⚙️ Réglages des animaux.'), '🐴'); return; }
        const O = await get('overview'), p = prefs(), t = today();
        const rows = O.last.filter(c => ['hoof', 'groom', 'shear'].includes(c.kind)).map(c => ({...c, next: nextDue(c.iso, c.data?.weeks || (c.kind === 'hoof' ? p.hoofWeeks : c.kind === 'shear' ? 52 : p.groomWeeks))})).sort((a, b) => a.next.localeCompare(b.next)).slice(0, 8);
        h.innerHTML = rows.length ? `<ul class="sp2-list">${rows.map(c => `<li class="${c.next < t ? 'is-late' : ''}"><b>${esc(dFr(c.next))}</b> ${c.kind === 'hoof' ? '🐴' : '✂️'} ${esc(O.pets?.[c.pet_id]?.title || '')}</li>`).join('')}</ul>` : empty(i18n('Aucune visite notée. Note-les dans le carnet pratique de chaque animal.'), '🐴');
    };
    FILL['w-sv_hatch2'] = async h => {
        if (!isOn('hatch')) { h.innerHTML = empty(i18n('Éteint dans ⚙️ Réglages des animaux.'), '🥚'); return; }
        const O = await get('overview'), t = today();
        h.innerHTML = O.hatch.length ? `<ul class="sp2-list">${O.hatch.map(x => { const sp = INCUB[x.species] || INCUB.autre, d = diffDays(x.start, t); return `<li>${sp[1]} ${esc(i18n('Jour {d} sur {t}', {d: Math.max(0, d), t: x.days}))} · ${esc(i18n('éclosion vers le {d}', {d: dFr(x.due)}))}</li>`; }).join('')}</ul><button type="button" class="link-button" data-sp2-open-hatch>${esc(i18n('Ouvrir la couveuse'))}</button>` : empty(i18n('Aucune couvée en cours.'), '🥚');
    };
    FILL['w-sv_alert2'] = async h => {
        const p = prefs();
        if (!p.on.alert) { h.innerHTML = empty(i18n('Éteint dans ⚙️ Réglages des animaux.'), '🌡'); return; }
        const O = await get('overview');
        if (!O.outdoor.length) { h.innerHTML = empty(i18n('Aucun animal marqué « vit dehors ».'), '🌡'); return; }
        h.innerHTML = '<div class="sp2-meteo"></div>';
        await meteoFill(h.firstElementChild, O.outdoor.map(id => ({id, name: O.pets?.[id]?.title || '', ...(O.limits?.[id] || {})})));
    };

    /* ═════════ ⚙️ Réglages des animaux : ✓/✗ simple, puis ⚙️ Réglages avancés ▸ ═════════ */
    function settingsPanel(ws) {
        const cols = ws?.querySelector?.('.h-pp-cols'); if (!cols || ws.querySelector('[data-sp2-settings]')) return;
        const p = prefs(), tog = (k, l, sub) => (UI().toggleHtml ? UI().toggleHtml(i18n(l), {checked: p.on[k], attrs: `data-sp2-on="${k}"`, sub: i18n(sub)}) : `<label class="checkbox-line"><input type="checkbox" data-sp2-on="${k}" ${p.on[k] ? 'checked' : ''}> ${esc(i18n(l))} <small>${esc(i18n(sub))}</small></label>`);
        const sec = document.createElement('section'); sec.className = 'maintenance-panel sp2-settings'; sec.dataset.sp2Settings = '1';
        sec.innerHTML = `<h3>${esc(i18n('🧰 D’autres outils du suivi'))}</h3><p class="muted">${esc(i18n('Coche ceux que tu veux voir. Ils s’affichent selon l’espèce (pas de sabots pour un chat).'))}</p><div class="sp2-togs">${FEATURES.map(([k, l, s]) => tog(k, l, s)).join('')}</div>
            <details class="sp2-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><div class="form-grid">
            <label>${esc(i18n('Sabots : rythme habituel'))}<input type="number" min="1" max="52" data-sp2-n="hoofWeeks" value="${p.hoofWeeks}" data-unit="${esc(i18n('semaines'))}"></label>
            <label>${esc(i18n('Toilettage : rythme habituel'))}<input type="number" min="1" max="52" data-sp2-n="groomWeeks" value="${p.groomWeeks}" data-unit="${esc(i18n('semaines'))}"></label>
            <label>${esc(i18n('Piège photo : écart entre deux passages'))}<input type="number" min="0" max="240" data-sp2-n="trapGap" value="${p.trapGap}" data-unit="min"></label>
            <label>${esc(i18n('Pesée en série : écart mis en avant'))}<input type="number" min="1" max="100" data-sp2-n="gapPct" value="${p.gapPct}" data-unit="%"></label>
            <label>${esc(i18n('Alerte chaleur à partir de'))}<input type="number" min="15" max="50" data-sp2-n="heat" value="${p.heat}" data-unit="°C"></label>
            <label>${esc(i18n('Alerte gel en dessous de'))}<input type="number" min="-30" max="10" data-sp2-n="frost" value="${p.frost}" data-unit="°C"></label>
            ${Object.entries(INCUB).map(([k, [dd, ic, l]]) => `<label>${ic} ${esc(i18n('Incubation : {sp}', {sp: i18n(l).toLowerCase()}))}<input type="number" min="10" max="60" data-sp2-inc="${k}" value="${p.incub[k] || dd}" data-unit="${esc(i18n('jours'))}"></label>`).join('')}</div></details>`;
        cols.appendChild(sec);
        const collect = () => {
            let v = {}; try { v = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (_) {}
            v.on = Object.fromEntries([...sec.querySelectorAll('[data-sp2-on]')].map(i => [i.dataset.sp2On, i.checked]));
            sec.querySelectorAll('[data-sp2-n]').forEach(i => { v[i.dataset.sp2N] = Number(i.value); });
            v.incub = Object.fromEntries([...sec.querySelectorAll('[data-sp2-inc]')].filter(i => Number(i.value) !== INCUB[i.dataset.sp2Inc][0]).map(i => [i.dataset.sp2Inc, Number(i.value)]));
            savePrefs(v);
        };
        sec.addEventListener('change', e => { e.stopPropagation(); const before = localStorage.getItem(SKEY); collect(); if (e.target.matches('[data-sp2-on]')) undo(i18n('Réglage enregistré.'), () => { try { localStorage.setItem(SKEY, before || '{}'); } catch (_) {} sec.remove(); settingsPanel(ws); }); });
        sec.addEventListener('input', e => e.stopPropagation());
    }
    new MutationObserver(() => { const ws = document.querySelector('#workspace'); if (ws?.querySelector('.h-pp-cols') && !ws.querySelector('[data-sp2-settings]')) settingsPanel(ws); }).observe(document.documentElement, {childList: true, subtree: true});

    /* ═════════ Les clics ═════════ */
    document.addEventListener('click', e => {
        const t = e.target.closest?.('[data-sp2-care-new], [data-sp2-care-del], [data-sp2-ident], [data-sp2-travel], [data-sp2-urgence], [data-sp2-livret], [data-sp2-compare], [data-sp2-bcs-new], [data-sp2-beast-new], [data-sp2-beast-edit], [data-sp2-beast-del], [data-sp2-open-hatch], [data-sp2-meteo], [data-sp2-place]');
        if (!t || (t.dataset.sp2Meteo !== undefined && !t.matches('button'))) return;
        e.preventDefault(); e.stopPropagation();
        const d = t.dataset, pet = Number(d.sp2Pet) || 0;
        if (d.sp2CareNew) return run(careDialog(pet, d.sp2CareNew));
        if (d.sp2CareDel) return run(delWithUndo('care', Number(d.sp2CareDel), i18n('Visite supprimée.'), () => { careCache.delete(pet); refill('[data-sp2-fill="care"]'); }));
        if (d.sp2Ident) return run(identDone(Number(d.sp2Ident)));
        if (d.sp2Travel) return run(travelDialog(Number(d.sp2Travel)));
        if (d.sp2Urgence) return run(urgenceDialog(Number(d.sp2Urgence)));
        if (d.sp2Livret) return run(livretDialog(Number(d.sp2Livret)));
        if (d.sp2Compare) return run(compareDialog(Number(d.sp2Compare)));
        if (d.sp2BcsNew) return run(bcsDialog(Number(d.sp2BcsNew)));
        if (d.sp2BeastNew) return beastDialog(Number(d.sp2BeastNew), null, Number(d.sp2Act) || 0);
        if (d.sp2BeastEdit) { const h = t.closest('[data-sp2-fill="beasts"]'); return beastDialog(Number(d.sp2Person), (h?._items || []).find(x => x.id === Number(d.sp2BeastEdit))); }
        if (d.sp2BeastDel) return run(delWithUndo('beast', Number(d.sp2BeastDel), i18n('Relevé supprimé.'), () => refill('[data-sp2-fill="beasts"]')));
        if (d.sp2OpenHatch !== undefined) return run(hatchDialog());
        if (d.sp2Meteo !== undefined) return run(meteoAsk(t));
        if (d.sp2Place !== undefined) return placeDialog();
    }, true);

    ext.suiviPlus2 = {prefs, savePrefs, hatchDialog, worksDialog, planDialog, lotsDialog, fosterDialog, trapDialog, familyDialog, compareDialog, careDialog, bcsDialog, travelDialog, urgenceDialog, livretDialog, sketchDialog, specOf, queueFill, CORE};
})(typeof window !== 'undefined' ? window : null);
