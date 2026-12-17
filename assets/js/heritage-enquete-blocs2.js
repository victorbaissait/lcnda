/* LCNDA — 🧱 15 blocs de plus pour la page d'une enquête (« 08 Enquêtes » → une enquête → ＋ Ajouter un bloc → BIBLIOTHÈQUE DES BLOCS).
 * Chargé AVANT heritage-enquete-perso.js, qui les range dans sa bibliothèque (MORE, rubriques Sur la personne, Pour chercher,
 * Pour s'organiser, Pour conclure) et leur passe ses outils (host H : saveBx, personBtn, linkHtml, addPiste…).
 *  - automatiques (calculés dans le MÊME appel que les autres, lib/enquete_blocs2.php) : 👨‍👩‍👧 Frères, sœurs et oncles, 🏘 L'entourage,
 *    🌦 La journée de l'acte, 🔤 Variantes du nom, 📍 Lieux à identifier, 📜 Les notaires du coin, 🗃 Registres vus et à voir,
 *    📝 Où j'en suis, ⚖️ Contradictions entre sources, ✍️ Signatures comparées ;
 *  - à remplir (perso.bx, ↶ Annuler comme les autres) : 🧭 La méthode pas à pas, 🎲 Hypothèses en %, 📌 Mur d'enquête (fiches et fils
 *    rouges, dessiné en SVG), 🖼 Comparer deux images (côte à côte ou avec un curseur), et les parties « à toi » des registres et
 *    des contradictions ; 📆 Convertisseur de dates (républicain, julien, âge → naissance, écart entre deux dates ; rien de gardé ; aussi le bloc « 🧮 Calcul de dates » des Fiches).
 * Rien ne part en ligne : les liens ↗ s'ouvrent dans le navigateur ; la météo et la lune viennent des données installées
 * (app-lot-o-vie.js, bulletinLines) ; rien pour une personne vivante ou une fiche confidentielle. Mode consultation : on lit, rien ne change.
 * Essais : tests/test-enquete-blocs2.js */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const lang = () => document.documentElement.lang || 'fr-FR';

    // clé, icône, nom, aide, largeur de départ, rubrique
    const MORE = [
        ['kin', '👨‍👩‍👧', 'Frères, sœurs et oncles', 'Ses frères et sœurs, ses oncles et tantes, avec leurs actes', '12', 'person'],
        ['fan', '🏘', 'L’entourage', 'Témoins, parrains, voisins des recensements : qui revient souvent (principe FAN)', '6', 'person'],
        ['day', '🌦', 'La journée de l’acte', 'Ce jour-là : le jour de la semaine, la lune, le temps si installé', '6', 'person'],
        ['variants', '🔤', 'Variantes du nom à essayer', 'Écritures au même son, noms voisins, forme latine du prénom', '6', 'search'],
        ['places_id', '📍', 'Lieux à identifier', 'Lieux sans coordonnées ou sans département, et les propositions de DicoTopo', '6', 'search'],
        ['notaries', '📜', 'Les notaires du coin', 'Notaires et études de ses départements, cotes des minutes', '6', 'search'],
        ['dates', '📆', 'Convertisseur de dates', 'Calendrier républicain, julien, et l’âge qui donne l’année de naissance', '4', 'search'],
        ['registers', '🗃', 'Registres vus et à voir', 'Une frise des années, registre par registre', '12', 'search'],
        ['method', '🧭', 'La méthode pas à pas', 'Les étapes pour cette question, à cocher', '6', 'organize'],
        ['wall', '📌', 'Mur d’enquête', 'Des fiches épinglées et des fils rouges entre elles', '12', 'organize'],
        ['summary', '📝', 'Où j’en suis', 'Un résumé fait tout seul à partir des blocs', '6', 'conclude'],
        ['contradictions', '⚖️', 'Contradictions entre sources', 'Ce que les actes disent de différent', '6', 'conclude'],
        ['hypo', '🎲', 'Hypothèses en %', 'Chaque hypothèse avec sa probabilité et une barre', '6', 'conclude'],
        ['signatures', '✍️', 'Signatures comparées', 'Les signatures repérées dans les actes, côte à côte', '12', 'conclude'],
        ['compare', '🖼', 'Comparer deux images', 'Côte à côte, ou l’une sur l’autre avec un curseur', '12', 'conclude'],
    ];
    const AUTO = ['kin', 'fan', 'day', 'variants', 'places_id', 'notaries', 'registers', 'summary', 'contradictions', 'signatures'];
    const KEYS = MORE.map(m => m[0]);
    const WP = {rep: 'https://fr.wikipedia.org/wiki/Calendrier_r%C3%A9publicain', jul: 'https://fr.wikipedia.org/wiki/Calendrier_julien', greg: 'https://fr.wikipedia.org/wiki/Calendrier_gr%C3%A9gorien'};
    const FAN_URL = 'https://www.evidenceexplained.com/content/quicklesson-11-identity-problems-fan-principle';
    const GPS_URL = 'https://bcgcertification.org/ethics-standards/';
    const NOTARY_URL = 'https://francearchives.gouv.fr/fr/search?q=minutes%20notariales';
    const wait = () => `<p class="muted enq-xb-wait">⏳ ${esc(T('Chargement…'))}</p>`;
    const src = (H, url, label) => `<p class="eb2-src muted">${esc(T('Source'))} : ${H.linkHtml(url, label)} ↗</p>`;
    const h4 = s => `<h4 class="eb2-h">${esc(s)}</h4>`;

    /* ═════════ 👨‍👩‍👧 Frères, sœurs et oncles ═════════ */
    const actsHtml = acts => (acts.length ? `<ul class="eb2-acts">${acts.map(a => `<li>${esc(a.label)}${a.date ? ` <b>${esc(a.date)}</b>` : ''}${a.place ? ` · ${esc(a.place)}` : ''}</li>`).join('')}</ul>` : `<p class="muted eb2-none">${esc(T('Aucun acte dans la base.'))}</p>`);
    function kinRow(H, o, x) {
        const name = x.id ? H.personBtn(o, x) : `<span>${esc(x.name)}</span>`;
        const piste = o.ro || o.plain || !x.id ? '' : `<button type="button" class="button small secondary eb2-mini" data-eb2-kpiste="${esc(x.name)}">＋ ${esc(T('piste'))}</button>`;
        return `<li class="eb2-kin-i">${name}${x.half ? ` <small class="muted">(${esc(T('demi'))})</small>` : ''}${piste}${actsHtml(arr(x.acts))}</li>`;
    }
    function kinHtml(H, d, o) {
        if (!d.parents?.father && !d.parents?.mother) return H.emptyLine('👨‍👩‍👧', T('Ses parents ne sont pas encore dans la base : ses frères, sœurs, oncles et tantes viendront avec eux.'));
        const sib = arr(d.siblings), un = arr(d.uncles);
        const side = s => un.filter(x => x.side === s);
        return `<p class="muted eb2-lead">${esc(T('Leurs actes donnent souvent les parents, un lieu, des témoins : une piste quand le sien manque.'))}</p>
            ${h4(T('Frères et sœurs ({n})', {n: sib.length}))}${sib.length ? `<ul class="eb2-kin">${sib.map(x => kinRow(H, o, x)).join('')}</ul>` : `<p class="muted eb2-none">${esc(T('Aucun pour l’instant.'))}</p>`}
            ${['father', 'mother'].map(s => (side(s).length ? h4(s === 'father' ? T('Oncles et tantes, côté du père') : T('Oncles et tantes, côté de la mère')) + `<ul class="eb2-kin">${side(s).map(x => kinRow(H, o, x)).join('')}</ul>` : '')).join('')}
            ${un.length ? '' : `<p class="muted eb2-none">${esc(T('Aucun oncle ni tante dans la base.'))}</p>`}`;
    }

    /* ═════════ 🏘 L'entourage (FAN) ═════════ */
    function roleText(r) {
        const [k, a, b] = String(r).split('|');
        if (k === 'witness') return T('témoin : {w} {d}', {w: a, d: b}).trim();
        if (k === 'witnessed') return T('il ou elle est témoin : {w} {d}', {w: a, d: b}).trim();
        if (k === 'house') return T('même maison ({y})', {y: a});
        if (k === 'neighbour') return T('voisin ({y})', {y: a});
        if (k === 'rel') return a === 'parrain' ? T('parrain ou marraine') : a === 'filleul' ? T('filleul ou filleule') : a;
        return k;
    }
    function fanHtml(H, d, o) {
        const l = arr(d.list);
        if (!l.length) return H.emptyLine('🏘', T('Personne autour de lui pour l’instant : ajoute des témoins à ses actes, ses parrains, ses recensements.')) + src(H, FAN_URL, 'Evidence Explained (FAN)');
        return `<p class="muted eb2-lead">${esc(T('Qui revient le plus souvent autour de lui : témoins, parrains, voisins. Ils mènent souvent à l’acte qui manque.'))}</p>
            <ul class="eb2-fan">${l.map(x => `<li><span class="eb2-n" title="${esc(T('Nombre de fois'))}">×${Number(x.n)}</span>${x.id ? H.personBtn(o, x) : `<span>${esc(x.name)}</span>`}<small class="muted">${esc(arr(x.roles).map(roleText).join(' · '))}</small></li>`).join('')}</ul>
            ${d.more ? `<p class="muted">${esc(T('… et {n} autres.', {n: d.more}))}</p>` : ''}${src(H, FAN_URL, 'Evidence Explained (FAN)')}`;
    }

    /* ═════════ 🌦 La journée de l'acte ═════════ */
    function dayParts(iso) {
        const [y, m, dd] = iso.split('-').map(Number), out = [];
        try { out.push(new Date(Date.UTC(y, m - 1, dd, 12)).toLocaleDateString(lang(), {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'})); } catch (_) { out.push(iso); }
        const P = A();
        if (P.gregorianToJdn && P.jdnToRepublican && P.formatRepublicanDate) { const r = P.jdnToRepublican(P.gregorianToJdn(y, m, dd)); if (r) out.push(T('Calendrier républicain : {d}', {d: P.formatRepublicanDate(r)})); }
        return out;
    }
    function dayHtml(H, d, e, o) {
        if (d.blocked) return H.emptyLine('🔒', T('Rien pour une personne vivante, ni pour une fiche confidentielle.'));
        const l = arr(d.list);
        if (!l.length) return H.emptyLine('🌦', T('Aucun acte daté au jour près pour cette personne.'));
        const pick = Number(obj(e.bx.day).ev) || 0, ev = l.find(x => Number(x.id) === pick) || l[0];
        const sel = o.plain ? `<p><b>${esc(ev.label)}</b> · ${esc(ev.date)}${ev.place ? ` · ${esc(ev.place)}` : ''}</p>`
            : `<label class="eb2-row">${esc(T('L’acte'))} <select data-eb2-dayev>${l.map(x => `<option value="${Number(x.id)}"${x === ev ? ' selected' : ''}>${esc(`${x.label} · ${x.date}${x.place ? ' · ' + x.place : ''}`)}</option>`).join('')}</select></label>`;
        const place = ev.lat != null ? {lat: ev.lat, lon: ev.lon, name: ev.place, country: ev.country} : null;
        return `${sel}<ul class="eb2-day">${dayParts(ev.iso).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            ${o.plain ? '' : `<div class="eb2-day-more" data-eb2-day="${esc(ev.iso)}" data-eb2-place="${esc(JSON.stringify(place || {}))}"></div>`}
            ${src(H, WP.rep, 'Wikipédia')}`;
    }
    const RUB_ICON = {jour: '☀️', temps: '🌦', lune: '🌙', saint: '✝️', annee: '🗞', pain: '🥖', chome: '⛪'};
    async function dayMount(box) {
        if (box.dataset.eb2Done) return; box.dataset.eb2Done = '1';
        const V = ext.lotOVie; if (!V?.bulletinLines) return;
        let place = null; try { place = JSON.parse(box.dataset.eb2Place || '{}'); } catch (_) { place = null; }
        if (!place || place.lat == null) place = null;
        try {
            const lines = (await V.bulletinLines({family: []}, box.dataset.eb2Day, place)).filter(([k]) => k !== 'famille');
            if (lines.length) box.innerHTML = `<ul class="eb2-day">${lines.map(([k, html]) => `<li><span aria-hidden="true">${RUB_ICON[k] || '•'}</span> ${html}</li>`).join('')}</ul>`;
        } catch (_) { /* rien de plus */ }
    }

    /* ═════════ 🔤 Variantes du nom ═════════ */
    const chips = (H, o, l, attr = true) => (l.length ? `<div class="eb2-chips">${l.map(v => (o.ro || o.plain || !attr ? `<span class="eb2-chip">${esc(v)}</span>` : `<button type="button" class="eb2-chip" data-eb2-vpiste="${esc(v)}" title="${esc(T('En faire une piste'))}">${esc(v)}</button>`)).join('')}</div>` : `<p class="muted eb2-none">—</p>`);
    function variantsHtml(H, d, o) {
        const g = obj(d.given), near = arr(d.near);
        return `${o.ro || o.plain ? '' : `<p class="muted eb2-lead">${esc(T('Clique une écriture pour en faire une piste.'))}</p>`}
            ${h4(T('Déjà notées dans la base'))}${chips(H, o, arr(d.db))}
            ${h4(T('Écritures au même son, à essayer'))}${chips(H, o, [...arr(d.forms), ...arr(d.spell)])}
            ${h4(T('Noms proches dans ta base'))}${near.length ? `<div class="eb2-chips">${near.map(x => (o.ro || o.plain ? `<span class="eb2-chip">${esc(x.name)} <small>×${Number(x.n)}</small></span>` : `<button type="button" class="eb2-chip" data-eb2-vpiste="${esc(x.name)}">${esc(x.name)} <small>×${Number(x.n)}</small></button>`)).join('')}</div>` : `<p class="muted eb2-none">—</p>`}
            ${g.fr ? `${h4(T('Le prénom {p}', {p: g.fr}))}<dl class="eb2-dl">${[['latin', T('En latin')], ['abr', T('Abrégé dans les actes')], ['dim', T('Diminutifs')]].map(([k, l]) => (arr(g[k]).length ? `<dt>${esc(l)}</dt><dd>${esc(arr(g[k]).join(', '))}</dd>` : '')).join('')}</dl>` : ''}
            <p class="eb2-src muted">${esc(T('D’après ta base et la table « recherche à la française » de l’app (même son : {k}).', {k: d.phon || '—'}))}</p>`;
    }

    /* ═════════ ✍️ Signatures comparées ═════════ */
    function sigHtml(H, d, o) {
        const l = arr(d.list).slice().sort((a, b) => (a.year || 9999) - (b.year || 9999));
        if (!l.length) return H.emptyLine('✍️', T('Aucune signature repérée : ouvre un acte dans la visionneuse, puis « ＋ Identifier une signature ».'));
        return `<div class="eb2-sigs">${l.map(s => `<figure class="eb2-sig${s.self ? ' is-self' : ''}">${o.plain ? `<img src="media/${encodeURIComponent(s.filename)}" alt="">` : `<span class="eb2-sig-crop" data-eb2-crop="media/${encodeURIComponent(s.filename)}" data-x="${Number(s.x)}" data-y="${Number(s.y)}" data-w="${Number(s.w)}" data-h="${Number(s.h)}"></span>`}
            <figcaption><b>${esc(s.name)}</b>${s.year ? ` · ${Number(s.year)}` : ''}<small class="muted">${esc(s.title || s.date || '')}</small></figcaption></figure>`).join('')}</div>`;
    }
    function cropMount(el) {
        if (el.dataset.eb2Done) return; el.dataset.eb2Done = '1';
        const img = new Image();
        img.onload = () => {
            const x = Number(el.dataset.x) / 100 * img.naturalWidth, y = Number(el.dataset.y) / 100 * img.naturalHeight, w = Math.max(1, Number(el.dataset.w) / 100 * img.naturalWidth), h = Math.max(1, Number(el.dataset.h) / 100 * img.naturalHeight);
            const H = 80, W = Math.max(1, Math.round(w * H / h)), c = document.createElement('canvas');
            c.width = Math.min(W, 600); c.height = H; c.className = 'eb2-sig-canvas';
            c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
            el.replaceChildren(c);
        };
        img.src = el.dataset.eb2Crop;
    }

    /* ═════════ 📍 Lieux à identifier ═════════ */
    function placesHtml(H, d, o) {
        const l = arr(d.list);
        const hint = d.installed ? '' : `<p class="muted eb2-lead">${esc(T('Installe DicoTopo ou les lieux-dits (Réglages → Lieux-dits et patrimoine) pour avoir des propositions.'))}</p>`;
        if (!l.length) return H.emptyLine('📍', T('Tous ses lieux ont leurs coordonnées et leur département ({n}).', {n: d.ok || 0}));
        return `${hint}<ul class="eb2-places">${l.map(p => `<li><b>${esc(p.name)}</b> ${p.no_coord ? `<span class="eb2-tag">${esc(T('sans coordonnées'))}</span>` : ''}${p.no_dep ? `<span class="eb2-tag">${esc(T('sans département'))}</span>` : ''}
            ${arr(p.guesses).length ? `<ul class="eb2-guess">${p.guesses.map(g => `<li>${g.source === 'dicotopo' ? '📜 DicoTopo' : '🏘️ ' + esc(T('Lieux-dits (IGN)'))} : ${esc(g.name)}${g.old ? ` <i>« ${esc(g.old)} »${g.date ? ` ${esc(g.date)}` : ''}</i>` : ''} <small class="muted">${esc([g.commune, g.dep].filter(Boolean).join(', '))}</small>${g.url ? ` ${H.linkHtml(g.url, 'DicoTopo', o.plain)} ↗` : ''}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>
            ${o.ro || o.plain ? '' : `<p><button type="button" class="button small secondary" data-enq-place="1">🗺 ${esc(T('Ouvrir la liste des lieux'))}</button></p>`}`;
    }

    /* ═════════ 📜 Les notaires du coin ═════════ */
    function notariesHtml(H, d, o) {
        const deps = arr(d.deps), people = arr(d.people), studies = arr(d.studies), sources = arr(d.sources);
        const none = !people.length && !studies.length && !sources.length;
        return `${deps.length ? `<ul class="eb2-xl">${deps.map(x => `<li>🏛 ${esc(T('Archives départementales : {n}', {n: `${x.name || ''} (${x.code})`.trim()}))}${x.site ? ` ${H.linkHtml(x.site, T('site officiel'), o.plain)} ↗` : ''}</li>`).join('')}</ul>` : `<p class="muted eb2-none">${esc(T('Aucun département connu pour ses lieux.'))}</p>`}
            ${people.length ? h4(T('Notaires dans ta base')) + `<ul class="eb2-xl">${people.map(x => `<li>${H.personBtn(o, x)}${x.place ? ` <small class="muted">${esc(x.place)}</small>` : ''}</li>`).join('')}</ul>` : ''}
            ${studies.length ? h4(T('Études de notaire')) + `<ul class="eb2-xl">${studies.map(x => `<li>${esc(x.name)}${x.city ? ` <small class="muted">${esc(x.city)}</small>` : ''}${x.url ? ` ${H.linkHtml(x.url, T('site'), o.plain)} ↗` : ''}</li>`).join('')}</ul>` : ''}
            ${sources.length ? h4(T('Minutes déjà notées (cotes)')) + `<ul class="eb2-xl">${sources.map(x => `<li>${esc(x.title)} <span class="eb2-tag">${esc(x.cote)}</span></li>`).join('')}</ul>` : ''}
            ${none ? `<p class="muted eb2-none">${esc(T('Rien dans ta base pour l’instant.'))}</p>${o.ro || o.plain ? '' : `<p><button type="button" class="button small secondary" data-enq-ouc-open>🌍 ${esc(T('Où chercher ?'))}</button></p>`}` : ''}
            <p class="eb2-src muted">${esc(T('Les minutes des notaires sont le plus souvent aux Archives départementales, en série E (sous-série 3 E).'))} ${H.linkHtml(NOTARY_URL, 'FranceArchives', o.plain)} ↗</p>`;
    }

    /* ═════════ 📆 Convertisseur de dates ═════════ */
    function datesHtml(H, o) {
        const P = A(), months = arr(P.republicanMonths?.length ? P.republicanMonths : null);
        if (o.plain) return `<p class="muted">${esc(T('Un outil de calcul : rien à imprimer.'))}</p>`;
        return `<div class="eb2-dates" data-eb2-dates>
            <fieldset><legend>${esc(T('Date républicaine → grégorienne'))}</legend><div class="eb2-row">
                <input type="number" min="1" max="30" value="1" data-eb2-dt="rd" aria-label="${esc(T('Jour'))}">
                <select data-eb2-dt="rm" aria-label="${esc(T('Mois'))}">${months.map((m, i) => `<option value="${i + 1}">${esc(m)}</option>`).join('')}</select>
                <label>${esc(T('an'))} <input type="number" min="1" max="14" value="2" data-eb2-dt="ry" aria-label="${esc(T('Année républicaine'))}"></label></div>
                <output data-eb2-out="rep"></output></fieldset>
            <fieldset><legend>${esc(T('Date grégorienne → républicaine et julienne'))}</legend><input type="date" value="1794-03-21" data-eb2-dt="gd" aria-label="${esc(T('Date'))}">
                <output data-eb2-out="greg"></output></fieldset>
            <fieldset><legend>${esc(T('Âge → année de naissance'))}</legend><div class="eb2-row">
                <label>${esc(T('Âge'))} <input type="number" min="0" max="120" value="30" data-eb2-dt="age"></label>
                <label>${esc(T('à la date du'))} <input type="date" value="1850-06-15" data-eb2-dt="ad"></label></div>
                <output data-eb2-out="age"></output></fieldset>
            <fieldset><legend>${esc(T('Écart entre deux dates'))}</legend><div class="eb2-row">
                <label>${esc(T('du'))} <input type="date" value="1802-04-12" data-eb2-dt="d1"></label>
                <label>${esc(T('au'))} <input type="date" value="1871-11-03" data-eb2-dt="d2"></label></div>
                <output data-eb2-out="gap"></output></fieldset>
            ${src(H, WP.rep, 'Wikipédia')}</div>`;
    }
    const fmtG = g => { try { return new Date(Date.UTC(g.year, g.month - 1, g.day, 12)).toLocaleDateString(lang(), {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}); } catch (_) { return `${g.day}/${g.month}/${g.year}`; } };
    function datesCalc(box) {
        const P = A(), v = k => box.querySelector(`[data-eb2-dt="${k}"]`)?.value || '', out = k => box.querySelector(`[data-eb2-out="${k}"]`);
        if (!P.republicanToJdn || !P.jdnToGregorian) return;
        const rd = Number(v('rd')), rm = Number(v('rm')), ry = Number(v('ry'));
        const okR = rd >= 1 && rd <= 30 && rm >= 1 && rm <= 13 && ry >= 1 && ry <= 14 && !(rm === 13 && rd > 6);
        if (out('rep')) out('rep').textContent = okR ? `= ${fmtG(P.jdnToGregorian(P.republicanToJdn(ry, rm, rd)))}` : T('Date républicaine impossible.');
        const gd = v('gd').split('-').map(Number);
        if (out('greg')) {
            if (gd.length === 3 && gd[0] && P.gregorianToJdn) {
                const j = P.gregorianToJdn(gd[0], gd[1], gd[2]), r = P.jdnToRepublican?.(j), ju = P.jdnToJulian?.(j);
                out('greg').textContent = [r ? T('Républicain : {d}', {d: P.formatRepublicanDate(r)}) : T('Hors du calendrier républicain (1792-1805).'), ju ? T('Julien : {d}', {d: `${ju.day}/${String(ju.month).padStart(2, '0')}/${ju.year}`}) : ''].filter(Boolean).join(' · ');
            } else out('greg').textContent = '';
        }
        const age = Number(v('age')), ad = v('ad').split('-').map(Number);
        if (out('age')) {
            if (Number.isFinite(age) && ad.length === 3 && ad[0]) {
                const to = {year: ad[0] - age, month: ad[1], day: ad[2]}, from = P.jdnToGregorian(P.gregorianToJdn(ad[0] - age - 1, ad[1], ad[2]) + 1);
                out('age').textContent = T('Né(e) entre le {a} et le {b} (vers {y}).', {a: fmtG(from), b: fmtG(to), y: String(ad[0] - age)});
            } else out('age').textContent = '';
        }
        // ⇔ l'écart entre deux dates : années, mois, jours (l'âge au décès, la durée d'un mariage…)
        const d1 = v('d1').split('-').map(Number), d2 = v('d2').split('-').map(Number);
        if (out('gap')) out('gap').textContent = d1.length === 3 && d1[0] && d2.length === 3 && d2[0] ? gapText(d1, d2) : '';
    }
    /** [a, m, j] → [a, m, j] : « 69 ans, 6 mois et 22 jours (25 407 jours) » */
    function gapText(a, b) {
        const P = A(); let x = a, y = b; const ja = P.gregorianToJdn ? P.gregorianToJdn(x[0], x[1], x[2]) : null, jb = P.gregorianToJdn ? P.gregorianToJdn(y[0], y[1], y[2]) : null;
        if (ja !== null && jb !== null && jb < ja) [x, y] = [y, x];
        let yy = y[0] - x[0], mm = y[1] - x[1], dd = y[2] - x[2];
        if (dd < 0) { mm -= 1; dd += new Date(Date.UTC(y[0], y[1] - 1, 0)).getUTCDate(); }
        if (mm < 0) { yy -= 1; mm += 12; }
        const days = ja !== null && jb !== null ? Math.abs(jb - ja) : null;
        return T('{y} an(s), {m} mois et {d} jour(s)', {y: yy, m: mm, d: dd}) + (days !== null ? ` · ${T('{n} jours', {n: days.toLocaleString(lang())})}` : '');
    }

    /* ═════════ 🗃 Registres vus et à voir ═════════ */
    const REG_KIND = {none: ['eb2-k-none', 'vu, rien trouvé'], found: ['eb2-k-found', 'trouvé'], seen: ['eb2-k-seen', 'vu'], todo: ['eb2-k-todo', 'à voir']};
    function registersHtml(H, d, e, o) {
        const own = arr(e.bx.regs);
        const rows = [...arr(d.list).map(r => ({name: [r.name, r.cote].filter(Boolean).join(' · ') || T('Registre'), where: r.where || '', spans: arr(r.spans)})),
            ...own.map(r => ({id: r.id, name: r.name, where: T('à voir'), spans: [{from: Number(r.from), to: Number(r.to) || Number(r.from), kind: 'todo'}]}))];
        const life = obj(d.life);
        const ys = rows.flatMap(r => r.spans.flatMap(s => [s.from, s.to])).concat([life.from, life.to]).map(Number).filter(y => y > 1000);
        const form = o.ro || o.plain ? '' : `<form class="enq-bx-form eb2-form" data-eb2-add="regs"><input name="name" maxlength="120" placeholder="${esc(T('Registre à voir'))}" aria-label="${esc(T('Registre à voir'))}"><input name="from" type="number" min="1000" max="2100" placeholder="${esc(T('de'))}" aria-label="${esc(T('de'))}"><input name="to" type="number" min="1000" max="2100" placeholder="${esc(T('à'))}" aria-label="${esc(T('à'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        if (!rows.length) return H.emptyLine('🗃', T('Aucun registre vu pour l’instant : les recherches sans résultat et le journal des recherches viennent ici.')) + form;
        const a = Math.floor(Math.min(...ys) / 10) * 10, b = Math.ceil((Math.max(...ys) + 1) / 10) * 10, span = Math.max(10, b - a);
        const pct = y => ((y - a) / span * 100).toFixed(2);
        const step = span > 120 ? 50 : span > 50 ? 20 : 10, ticks = [];
        for (let y = a; y <= b; y += step) ticks.push(y);
        const lifeBand = life.from ? `<span class="eb2-life" style="left:${pct(life.from)}%;width:${Math.max(.5, pct((life.to || life.from + 1)) - pct(life.from))}%" title="${esc(T('Sa vie'))}"></span>` : '';
        return `<div class="eb2-regs" role="list">
            <div class="eb2-reg eb2-axis" aria-hidden="true"><span class="eb2-reg-n"></span><span class="eb2-track">${ticks.map(y => `<span class="eb2-tick" style="left:${pct(y)}%">${y}</span>`).join('')}</span></div>
            ${rows.map(r => `<div class="eb2-reg" role="listitem"><span class="eb2-reg-n">${esc(r.name)}${r.where ? `<small class="muted">${esc(r.where)}</small>` : ''}${r.id ? H.delBtn(o, `data-eb2-del="regs:${esc(r.id)}"`) : ''}</span>
                <span class="eb2-track">${lifeBand}${r.spans.map(s => `<span class="eb2-seg ${REG_KIND[s.kind]?.[0] || ''}" style="left:${pct(s.from)}%;width:${Math.max(.8, pct(s.to + 1) - pct(s.from))}%" title="${esc(`${s.from}–${s.to} : ${T(REG_KIND[s.kind]?.[1] || '')}`)}"></span>`).join('')}</span></div>`).join('')}</div>
            <p class="eb2-legend">${Object.entries(REG_KIND).map(([, [c, l]]) => `<span><i class="eb2-seg ${c}"></i>${esc(T(l))}</span>`).join('')}<span><i class="eb2-life"></i>${esc(T('Sa vie'))}</span></p>${form}`;
    }

    /* ═════════ 🧭 La méthode pas à pas ═════════ */
    const STEPS = {
        base: [['q', 'Écrire la question en une phrase'], ['known', 'Noter ce que la base sait déjà (dates, lieux, sources)']],
        birth: [['b1', 'Chercher l’acte de baptême ou de naissance dans la paroisse du mariage des parents'], ['b2', 'Regarder les tables décennales (après 1792)'], ['b3', 'Lire les actes des frères et sœurs']],
        marriage: [['m1', 'Chercher l’acte de mariage dans la paroisse de l’épouse'], ['m2', 'Chercher le contrat de mariage chez les notaires du coin'], ['m3', 'Lire les bans et les dispenses']],
        death: [['d1', 'Chercher l’acte de décès ou de sépulture au dernier lieu connu'], ['d2', 'Regarder les successions et les tables des décès'], ['d3', 'Chercher un remariage du conjoint (il donne souvent le décès)']],
        parents: [['p1', 'Retrouver son acte de mariage : il nomme les parents'], ['p2', 'Lire les actes des frères et sœurs'], ['p3', 'Noter l’entourage : témoins, parrains, voisins']],
        military: [['s1', 'Calculer sa classe (année de naissance + 20)'], ['s2', 'Chercher son registre matricule aux Archives départementales'], ['s3', 'Regarder Mémoire des hommes']],
        end: [['src', 'Noter chaque source, même quand on ne trouve rien'], ['contra', 'Régler les contradictions entre les sources'], ['concl', 'Écrire la conclusion et pourquoi on y croit']],
    };
    function steps(e, ctx) {
        const q = `${ctx?.inv?.question || ''} ${ctx?.inv?.title || ''}`.toLowerCase();
        const topics = [];
        if (/naiss|baptê|bapte|\bné\b|\bnée\b|born/.test(q)) topics.push('birth');
        if (/mari|époux|épouse|noces/.test(q)) topics.push('marriage');
        if (/décè|deces|mort|sépult|sepult|inhum/.test(q)) topics.push('death');
        if (/parent|père|pere|mère|mere|origine|ascend/.test(q)) topics.push('parents');
        if (/milit|soldat|guerre|matricul|conscri|régiment/.test(q)) topics.push('military');
        if (!topics.length) topics.push('parents');
        const out = [...STEPS.base, ...topics.flatMap(t => STEPS[t]), ...STEPS.end].map(([id, t]) => ({id, t: T(t)}));
        arr(obj(e.bx.method).extra).forEach(x => out.splice(out.length - 1, 0, {id: x.id, t: x.t, own: true}));
        return out;
    }
    function methodHtml(H, e, ctx, o) {
        const m = obj(e.bx.method), done = obj(m.done), l = steps(e, ctx), n = l.filter(s => done[s.id]).length;
        return `<p class="eb2-prog"><b>${esc(T('{n} étape(s) sur {t}', {n, t: l.length}))}</b><span class="eb2-bar"><i style="width:${Math.round(n / l.length * 100)}%"></i></span></p>
            <ol class="eb2-steps">${l.map(s => `<li class="${done[s.id] ? 'is-done' : ''}"><label><input type="checkbox" data-eb2-mdone="${esc(s.id)}"${done[s.id] ? ' checked' : ''}${o.ro || o.plain ? ' disabled' : ''}> ${esc(s.t)}</label>${s.own ? H.delBtn(o, `data-eb2-mdel="${esc(s.id)}"`) : ''}</li>`).join('')}</ol>
            ${o.ro || o.plain ? '' : `<form class="enq-bx-form eb2-form" data-eb2-add="method"><input name="t" maxlength="200" placeholder="${esc(T('Une étape à toi…'))}" aria-label="${esc(T('Une étape à toi…'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`}
            ${src(H, GPS_URL, 'BCG')}`;
    }
    const nextStep = (e, ctx) => { const done = obj(obj(e.bx.method).done); return steps(e, ctx).find(s => !done[s.id]); };

    /* ═════════ 📌 Mur d'enquête ═════════ */
    const WALL_W = 1000, WALL_H = 560, CARD_W = 200, CARD_H = 96;
    const WALL_COLORS = [['#fff7b0', 'Jaune'], ['#ffd6e0', 'Rose'], ['#d7f5d0', 'Vert'], ['#d6e8ff', 'Bleu']];
    const wrap = (t, n = 24, max = 4) => { const words = String(t).split(/\s+/), out = []; let line = ''; for (const w of words) { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); if (out.length >= max) break; } if (line && out.length < max) out.push(line); return out; };
    function wallHtml(H, e, ctx, o) {
        const w = obj(e.bx.wall), cards = arr(w.cards), links = arr(w.links), by = id => cards.find(c => c.id === id);
        const svg = `<svg class="eb2-wall-svg" viewBox="0 0 ${WALL_W} ${WALL_H}" role="img" aria-label="${esc(T('Mur d’enquête : {n} fiche(s)', {n: cards.length}))}" data-eb2-wall>
            <rect x="0" y="0" width="${WALL_W}" height="${WALL_H}" class="eb2-wall-bg"/>
            ${links.map(l => { const a = by(l.a), b = by(l.b); return a && b ? `<line class="eb2-string" x1="${a.x + CARD_W / 2}" y1="${a.y + 10}" x2="${b.x + CARD_W / 2}" y2="${b.y + 10}"/>` : ''; }).join('')}
            ${cards.map(c => `<g class="eb2-card" data-eb2-card="${esc(c.id)}" transform="translate(${Number(c.x) || 0} ${Number(c.y) || 0})" tabindex="${o.ro || o.plain ? -1 : 0}"><rect width="${CARD_W}" height="${CARD_H}" fill="${esc(WALL_COLORS.some(x => x[0] === c.c) ? c.c : WALL_COLORS[0][0])}" class="eb2-card-r"/>
                <circle cx="${CARD_W / 2}" cy="10" r="7" class="eb2-pin"/>${wrap(c.t).map((ln, i) => `<text x="10" y="${36 + i * 17}" class="eb2-card-t">${esc(ln)}</text>`).join('')}</g>`).join('')}
            ${cards.length ? '' : `<text x="${WALL_W / 2}" y="${WALL_H / 2}" text-anchor="middle" class="eb2-wall-empty">${esc(T('Épingle une fiche : une personne, un indice, une question.'))}</text>`}</svg>`;
        if (o.ro || o.plain) return `<div class="eb2-wall">${svg}</div>`;
        const items = arr(ctx?.data?.items);
        return `<div class="eb2-wall">${svg}</div>
            <div class="eb2-wall-tools"><button type="button" class="button small secondary" data-eb2-wlink aria-pressed="false">🧵 ${esc(T('Relier deux fiches'))}</button><button type="button" class="button small secondary" data-eb2-wdel disabled>× ${esc(T('Retirer la fiche choisie'))}</button><span class="muted" data-eb2-whint>${esc(T('Glisse une fiche pour la déplacer.'))}</span></div>
            <form class="enq-bx-form eb2-form" data-eb2-add="wall"><input name="t" maxlength="120" placeholder="${esc(T('Texte de la fiche'))}" aria-label="${esc(T('Texte de la fiche'))}">
                ${items.length ? `<select name="piste" aria-label="${esc(T('ou une piste'))}"><option value="">${esc(T('ou une piste…'))}</option>${items.map(it => `<option value="${Number(it.id)}">${esc(String(it.title || '').slice(0, 80))}</option>`).join('')}</select>` : ''}
                <select name="c" aria-label="${esc(T('Couleur'))}">${WALL_COLORS.map(([v, l]) => `<option value="${v}">${esc(T(l))}</option>`).join('')}</select><button type="submit" class="button small secondary">📌 ${esc(T('Épingler'))}</button></form>`;
    }

    /* ═════════ 🎲 Hypothèses en % ═════════ */
    function hypoHtml(H, e, o, ctx) {
        const l = arr(e.bx.hypo), sum = l.reduce((s, x) => s + (Number(x.p) || 0), 0);
        const rows = l.length ? `<ul class="eb2-hypo">${l.map(x => `<li><div class="eb2-hypo-t"><span>${esc(x.t)}</span><b data-eb2-hpv="${esc(x.id)}">${Number(x.p) || 0} %</b>${H.delBtn(o, `data-eb2-del="hypo:${esc(x.id)}"`)}</div>
            <span class="eb2-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, Number(x.p) || 0))}%"></i></span>${o.ro || o.plain ? '' : `<input type="range" min="0" max="100" step="5" value="${Number(x.p) || 0}" data-eb2-hp="${esc(x.id)}" aria-label="${esc(T('Probabilité de « {h} »', {h: x.t}))}">`}</li>`).join('')}</ul>
            <p class="eb2-sum${sum > 100 ? ' is-over' : ''}">${esc(T('Total : {n} %', {n: sum}))}${sum > 100 ? ` — ${esc(T('si elles s’excluent, le total devrait faire 100 %.'))}` : ''}</p>` : H.emptyLine('🎲', T('Aucune hypothèse : ajoute-en une, avec ta probabilité.'));
        const form = o.ro || o.plain ? '' : `<form class="enq-bx-form eb2-form" data-eb2-add="hypo"><input name="t" maxlength="200" placeholder="${esc(T('Une hypothèse…'))}" aria-label="${esc(T('Hypothèse'))}"><input name="p" type="number" min="0" max="100" step="5" value="50" aria-label="%"><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        // 🤔 Voir aussi : les autres endroits qui pèsent des hypothèses pour la même personne (app-liens-outils.js, seulement s'il y en a)
        const inv = Number(ctx?.inv?.id || ctx?.id) || 0, also = !o.plain && inv ? (window.LCNDA_EXT?.liensOutils?.hypoAlso?.({investigation_id: inv}) || '') : '';
        return rows + form + also;
    }

    /* ═════════ ⚖️ Contradictions entre sources ═════════ */
    function contraText(c) {
        const v = {w: c.what || '', a: c.a, b: c.b, c: c.c, d: c.d};
        switch (c.code) {
            case 'two': return T('Deux dates pour « {w} » : {a} et {b}.', v);
            case 'bapt_before': return T('Baptême en {b}, avant la naissance ({a}).', v);
            case 'before_birth': return T('« {w} » en {a}, avant sa naissance ({b}).', v);
            case 'after_death': return T('« {w} » en {a}, après son décès ({b}).', v);
            case 'young_marr': return T('Marié(e) à {a} ans : à vérifier.', v);
            case 'death_age': return T('L’acte de décès dit {a} ans, soit une naissance vers {b} ; la base dit {c}.', v);
            case 'census_age': return T('Recensement de {a} : {b} ans, soit une naissance vers {c} ; la base dit {d}.', v);
            case 'mother_age': return T('Sa mère avait {a} ans à sa naissance : à vérifier.', v);
            case 'father_age': return T('Son père avait {a} ans à sa naissance : à vérifier.', v);
            case 'parent_dead': return c.what === 'mother' ? T('Sa mère est morte en {a}, avant sa naissance ({b}).', v) : T('Son père est mort en {a}, avant sa naissance ({b}).', v);
        }
        return c.code;
    }
    function contraHtml(H, d, e, o) {
        const auto = arr(d.list), own = arr(e.bx.contra);
        const a = auto.length ? `<ul class="eb2-xl eb2-contra">${auto.map(c => `<li>⚠️ ${esc(contraText(c))}</li>`).join('')}</ul>` : `<p class="muted eb2-none">${esc(T('Rien de contradictoire dans la base.'))}</p>`;
        const b = own.length ? `${h4(T('Notées par toi'))}<ul class="enq-clist">${own.map(x => `<li class="${x.done ? 'is-done' : ''}"><input type="checkbox" data-eb2-cdone="${esc(x.id)}"${x.done ? ' checked' : ''}${o.ro || o.plain ? ' disabled' : ''} aria-label="${esc(T('Réglée'))}"><span class="enq-ci-t">${esc(x.a)} <b>≠</b> ${esc(x.b)}</span>${H.delBtn(o, `data-eb2-del="contra:${esc(x.id)}"`)}</li>`).join('')}</ul>` : '';
        const form = o.ro || o.plain ? '' : `<form class="enq-bx-form eb2-form" data-eb2-add="contra"><input name="a" maxlength="200" placeholder="${esc(T('Une source dit…'))}" aria-label="${esc(T('Une source dit…'))}"><input name="b" maxlength="200" placeholder="${esc(T('l’autre dit…'))}" aria-label="${esc(T('l’autre dit…'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        return a + b + form;
    }

    /* ═════════ 📝 Où j'en suis ═════════ */
    function summaryLines(d, e, ctx) {
        const items = arr(ctx?.data?.items), todo = items.filter(i => ['to_explore', 'todo', ''].includes(String(i.status || ''))).length;
        const out = [];
        if (ctx?.inv?.question) out.push(T('La question : {q}', {q: String(ctx.inv.question).trim()}));
        const fact = (k, l) => (d[k] ? T('{l} : connue', {l}) : T('{l} : à trouver', {l}));
        out.push([fact('birth', T('Naissance')), fact('marriage', T('Mariage')), fact('death', T('Décès'))].join(' · '));
        out.push(T('{n} piste(s), dont {a} encore à explorer.', {n: items.length, a: todo}));
        out.push(T('{s} source(s) rangée(s) ; {r} registre(s) vu(s) sans rien trouver.', {s: d.sources || 0, r: d.negatives || 0}));
        const hy = arr(e.bx.hypo).slice().sort((x, y) => (Number(y.p) || 0) - (Number(x.p) || 0))[0];
        if (hy) out.push(T('Hypothèse la plus probable : {h} ({p} %).', {h: hy.t, p: Number(hy.p) || 0}));
        const open = arr(e.bx.contra).filter(x => !x.done).length;
        if (open) out.push(T('{n} contradiction(s) à régler.', {n: open}));
        const nx = nextStep(e, ctx);
        out.push(nx ? T('Prochaine étape : {s}', {s: nx.t}) : T('Toutes les étapes de la méthode sont faites.'));
        return out;
    }
    function summaryHtml(H, d, e, ctx, o) {
        const l = summaryLines(d, e, ctx);
        return `<ul class="eb2-summary">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            ${o.ro || o.plain ? '' : `<p><button type="button" class="button small secondary" data-eb2-copy>📋 ${esc(T('Copier le résumé'))}</button></p>`}
            <p class="eb2-src muted">${esc(T('Fait tout seul à partir des blocs, sur cet ordinateur : rien n’est envoyé.'))}</p>`;
    }

    /* ═════════ 🖼 Comparer deux images ═════════ */
    function compareHtml(H, e, ctx, o) {
        const imgs = H.galleryImgs(ctx?.data);
        if (imgs.length < 2) return H.emptyLine('🖼', T('Il faut au moins deux images dans les pièces de l’enquête.'));
        const c = obj(e.bx.compare), pick = (id, i) => imgs.find(m => Number(m.id) === Number(id)) || imgs[i];
        const a = pick(c.a, 0), b = pick(c.b, 1), mode = c.mode === 'slider' ? 'slider' : 'side';
        const src = m => `media/${encodeURIComponent(m.filename)}`, name = m => m.title || m.filename;
        if (o.plain) return `<div class="eb2-cmp is-side"><figure><img src="${src(a)}" alt=""><figcaption>${esc(name(a))}</figcaption></figure><figure><img src="${src(b)}" alt=""><figcaption>${esc(name(b))}</figcaption></figure></div>`;
        const sel = (k, cur) => `<select data-eb2-csel="${k}" aria-label="${esc(k === 'a' ? T('Image de gauche') : T('Image de droite'))}"${o.ro ? ' disabled' : ''}>${imgs.map(m => `<option value="${Number(m.id)}"${m === cur ? ' selected' : ''}>${esc(name(m))}</option>`).join('')}</select>`;
        const seg = `<span class="eb2-seg-btns" role="group" aria-label="${esc(T('Affichage'))}">${[['side', T('Côte à côte')], ['slider', T('Avec un curseur')]].map(([k, l]) => `<button type="button" class="button small ${mode === k ? '' : 'secondary'}" data-eb2-cmode="${k}" aria-pressed="${mode === k}">${esc(l)}</button>`).join('')}</span>`;
        const view = mode === 'side'
            ? `<div class="eb2-cmp is-side"><figure><img src="${src(a)}" alt="${esc(name(a))}"></figure><figure><img src="${src(b)}" alt="${esc(name(b))}"></figure></div>`
            : `<div class="eb2-cmp is-slider" data-eb2-cmp style="--eb2-pos:50%"><img src="${src(a)}" alt="${esc(name(a))}"><img class="eb2-cmp-top" src="${src(b)}" alt="${esc(name(b))}"><span class="eb2-cmp-line" aria-hidden="true"></span></div>
               <input type="range" min="0" max="100" value="50" data-eb2-slide aria-label="${esc(T('Curseur entre les deux images'))}">`;
        return `<div class="eb2-row eb2-cmp-tools">${sel('a', a)}${sel('b', b)}${seg}</div>${view}`;
    }

    /* ═════════ le corps d'un bloc (null : pas un des miens) ═════════ */
    function body(key, e, ctx, o, auto, H) {
        if (!KEYS.includes(key)) return null;
        e = {...e, bx: obj(e.bx)};
        switch (key) {
            case 'dates': return datesHtml(H, o);
            case 'method': return methodHtml(H, e, ctx, o);
            case 'wall': return wallHtml(H, e, ctx, o);
            case 'hypo': return hypoHtml(H, e, o, ctx);
            case 'compare': return compareHtml(H, e, ctx, o);
        }
        if (!auto) return wait();
        const d = auto[key];
        if (d && d.error) return H.emptyLine('⚠️', d.error);
        if (!d) return H.emptyLine('👤', T('Cette enquête n’a pas de personne principale.'));
        switch (key) {
            case 'kin': return kinHtml(H, d, o);
            case 'fan': return fanHtml(H, d, o);
            case 'day': return dayHtml(H, d, e, o);
            case 'variants': return variantsHtml(H, d, o);
            case 'places_id': return placesHtml(H, d, o);
            case 'notaries': return notariesHtml(H, d, o);
            case 'registers': return registersHtml(H, d, e, o);
            case 'summary': return summaryHtml(H, d, e, ctx, o);
            case 'contradictions': return contraHtml(H, d, e, o);
            case 'signatures': return sigHtml(H, d, o);
        }
        return '';
    }

    /** après chaque dessin : les signatures découpées, la journée (météo, lune…), le convertisseur */
    function mount(page) {
        page.querySelectorAll('[data-eb2-crop]').forEach(cropMount);
        page.querySelectorAll('[data-eb2-day]').forEach(dayMount);
        page.querySelectorAll('[data-eb2-dates]').forEach(datesCalc);
    }

    /* ═════════ les gestes ═════════ */
    function bind(page, ctx, H) {
        const ro = H.kiosk(), E = () => ({...H.E(), bx: obj(H.E().bx)});
        mount(page);
        page.addEventListener('enq-auto-done', () => mount(page));
        let linkFrom = null, selected = null, linkMode = false;
        const wallEl = () => page.querySelector('[data-eb2-wall]');
        const markSel = () => { wallEl()?.querySelectorAll('[data-eb2-card]').forEach(g => g.classList.toggle('is-sel', g.dataset.eb2Card === selected || g.dataset.eb2Card === linkFrom)); const del = page.querySelector('[data-eb2-wdel]'); if (del) del.disabled = !selected; };
        page.addEventListener('click', ev => {
            const t = ev.target.closest('button, [data-eb2-card]'); if (!t || !page.contains(t)) return;
            const d = t.dataset;
            if (d.eb2Copy !== undefined) {
                const txt = [...(t.closest('[data-enq-xb]')?.querySelectorAll('.eb2-summary li') || [])].map(li => '• ' + li.textContent).join('\n');
                navigator.clipboard?.writeText(txt).then(() => H.toast(T('Résumé copié.'))).catch(() => H.toast(T('Impossible de copier.'), 'error'));
                return;
            }
            if (ro) return;
            if (d.eb2Vpiste) return H.addPiste({kind: 'lead', title: T('Chercher sous l’écriture « {n} »', {n: d.eb2Vpiste})});
            if (d.eb2Kpiste) return H.addPiste({kind: 'lead', title: T('Chercher les actes de {n}', {n: d.eb2Kpiste})});
            if (d.eb2Del) { const [k, id] = d.eb2Del.split(':'); return H.saveBx(k, v => arr(v).filter(x => String(x.id) !== id), T('Ligne retirée')); }
            if (d.eb2Mdel) { const id = d.eb2Mdel; return H.saveBx('method', v => { const m = obj(v); m.extra = arr(m.extra).filter(x => x.id !== id); if (m.done) delete m.done[id]; return m; }, T('Étape retirée')); }
            if (d.eb2Cmode) return H.saveBx('compare', v => ({...obj(v), mode: d.eb2Cmode}), T('Affichage changé'), {quiet: true});
            if (d.eb2Wlink !== undefined) { linkMode = !linkMode; linkFrom = null; t.setAttribute('aria-pressed', String(linkMode)); const h = page.querySelector('[data-eb2-whint]'); if (h) h.textContent = linkMode ? T('Clique deux fiches pour les relier (ou les délier).') : T('Glisse une fiche pour la déplacer.'); markSel(); return; }
            if (d.eb2Wdel !== undefined && selected) { const id = selected; selected = null; return H.saveBx('wall', v => { const w = obj(v); w.cards = arr(w.cards).filter(c => c.id !== id); w.links = arr(w.links).filter(l => l.a !== id && l.b !== id); return w; }, T('Fiche retirée')); }
            if (d.eb2Card) {
                if (moved) { moved = false; return; }
                const id = d.eb2Card;
                if (linkMode) {
                    if (!linkFrom) { linkFrom = id; markSel(); return; }
                    if (linkFrom === id) { linkFrom = null; markSel(); return; }
                    const a = linkFrom; linkFrom = null;
                    return H.saveBx('wall', v => { const w = obj(v); const l = arr(w.links), i = l.findIndex(x => (x.a === a && x.b === id) || (x.a === id && x.b === a)); w.links = i >= 0 ? l.filter((_, j) => j !== i) : [...l, {a, b: id}]; return w; }, T('Fil rouge changé'));
                }
                selected = selected === id ? null : id; markSel();
            }
        });
        page.addEventListener('change', ev => {
            const t = ev.target; if (ro) return;
            if (t.matches('[data-eb2-mdone]')) { const id = t.dataset.eb2Mdone, on = t.checked; return H.saveBx('method', v => { const m = obj(v); m.done = {...obj(m.done)}; if (on) m.done[id] = true; else delete m.done[id]; return m; }, on ? T('Étape faite') : T('Étape à refaire')); }
            if (t.matches('[data-eb2-cdone]')) { const id = t.dataset.eb2Cdone, on = t.checked; return H.saveBx('contra', v => arr(v).map(x => (x.id === id ? {...x, done: on} : x)), on ? T('Contradiction réglée') : T('Contradiction à régler')); }
            if (t.matches('[data-eb2-hp]')) { const id = t.dataset.eb2Hp, p = Math.max(0, Math.min(100, Number(t.value) || 0)); return H.saveBx('hypo', v => arr(v).map(x => (x.id === id ? {...x, p} : x)), T('Probabilité : {p} %', {p})); }
            if (t.matches('[data-eb2-dayev]')) return H.saveBx('day', v => ({...obj(v), ev: Number(t.value) || 0}), T('Acte choisi'), {quiet: true});
            if (t.matches('[data-eb2-csel]')) { const k = t.dataset.eb2Csel; return H.saveBx('compare', v => ({...obj(v), [k]: Number(t.value) || 0}), T('Image choisie'), {quiet: true}); }
        });
        page.addEventListener('input', ev => {
            const t = ev.target;
            if (t.matches('[data-eb2-dt]')) return datesCalc(t.closest('[data-eb2-dates]'));
            if (t.matches('[data-eb2-slide]')) { const box = t.closest('[data-enq-xb]')?.querySelector('[data-eb2-cmp]'); if (box) box.style.setProperty('--eb2-pos', `${Number(t.value)}%`); return; }
            if (t.matches('[data-eb2-hp]')) { const li = t.closest('li'); const v = Number(t.value) || 0; const bar = li?.querySelector('.eb2-bar i'); if (bar) bar.style.width = `${v}%`; const b = li?.querySelector('[data-eb2-hpv]'); if (b) b.textContent = `${v} %`; }
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('form[data-eb2-add]'); if (!f) return;
            ev.preventDefault(); if (ro) return;
            const v = n => (f.elements[n] ? String(f.elements[n].value || '').trim() : '');
            const fail = (n, m) => { const el = f.elements[n]; if (window.LCNDA_UI?.fail && el) window.LCNDA_UI.fail(el, m); else H.toast(m, 'error'); };
            const kind = f.dataset.eb2Add;
            if (kind === 'hypo') { const t = v('t'); if (!t) return fail('t', T('Écris l’hypothèse.')); const p = Math.max(0, Math.min(100, Number(v('p')) || 0)); return H.saveBx('hypo', l => [...arr(l), {id: uid('h'), t: t.slice(0, 200), p}], T('Hypothèse ajoutée')); }
            if (kind === 'contra') { const a = v('a'), b = v('b'); if (!a || !b) return fail(a ? 'b' : 'a', T('Écris ce que dit chaque source.')); return H.saveBx('contra', l => [...arr(l), {id: uid('c'), a: a.slice(0, 200), b: b.slice(0, 200), done: false}], T('Contradiction ajoutée')); }
            if (kind === 'method') { const t = v('t'); if (!t) return fail('t', T('Écris l’étape.')); return H.saveBx('method', m => { m = obj(m); m.extra = [...arr(m.extra), {id: uid('s'), t: t.slice(0, 200)}]; return m; }, T('Étape ajoutée')); }
            if (kind === 'regs') {
                const name = v('name'), a = Number(v('from')), b = Number(v('to')) || a;
                if (!name) return fail('name', T('Écris le nom du registre.'));
                if (!(a >= 1000 && a <= 2100) || !(b >= 1000 && b <= 2100)) return fail('from', T('Des années entre 1000 et 2100.'));
                return H.saveBx('regs', l => [...arr(l), {id: uid('r'), name: name.slice(0, 120), from: Math.min(a, b), to: Math.max(a, b)}], T('Registre à voir ajouté'));
            }
            if (kind === 'wall') {
                const sel = f.elements.namedItem('piste'), iid = Number(sel?.value) || 0, it = iid && sel ? {id: iid, title: sel.selectedOptions[0]?.textContent || ''} : null;
                const t = v('t') || (it ? String(it.title || '') : '');
                if (!t) return fail('t', T('Écris le texte de la fiche, ou choisis une piste.'));
                const n = arr(obj(E().bx.wall).cards).length;
                const c = {id: uid('w'), t: t.slice(0, 120), c: v('c') || WALL_COLORS[0][0], x: 20 + (n % 4) * 240, y: 20 + Math.floor(n / 4) % 4 * 130, ...(it ? {item: Number(it.id)} : {})};
                return H.saveBx('wall', w => { w = obj(w); w.cards = [...arr(w.cards), c]; w.links = arr(w.links); return w; }, T('Fiche épinglée'));
            }
        });
        /* glisser une fiche du mur (souris, doigt) : enregistrée au lâcher, avec ↶ Annuler */
        let drag = null, moved = false;
        page.addEventListener('pointerdown', ev => {
            if (ro || linkMode) return;
            const g = ev.target.closest('[data-eb2-card]'), svg = g?.closest('[data-eb2-wall]'); if (!g || !svg) return;
            const pt = toSvg(svg, ev), m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(g.getAttribute('transform') || '') || [0, 0, 0];
            drag = {g, svg, id: g.dataset.eb2Card, dx: pt.x - Number(m[1]), dy: pt.y - Number(m[2]), x: Number(m[1]), y: Number(m[2]), x0: Number(m[1]), y0: Number(m[2])};
            moved = false;
            try { g.setPointerCapture(ev.pointerId); } catch (_) {}
        });
        page.addEventListener('pointermove', ev => {
            if (!drag) return;
            const pt = toSvg(drag.svg, ev);
            drag.x = Math.round(Math.max(0, Math.min(WALL_W - CARD_W, pt.x - drag.dx))); drag.y = Math.round(Math.max(0, Math.min(WALL_H - CARD_H, pt.y - drag.dy)));
            if (Math.abs(drag.x - drag.x0) + Math.abs(drag.y - drag.y0) > 3) moved = true;
            drag.g.setAttribute('transform', `translate(${drag.x} ${drag.y})`);
            drag.svg.querySelectorAll('.eb2-string').forEach(l => l.remove());
        });
        const end = () => {
            if (!drag) return; const dd = drag; drag = null;
            if (!moved) return;
            H.saveBx('wall', w => { w = obj(w); w.cards = arr(w.cards).map(c => (c.id === dd.id ? {...c, x: dd.x, y: dd.y} : c)); return w; }, T('Fiche déplacée'));
        };
        page.addEventListener('pointerup', end);
        page.addEventListener('pointercancel', end);
    }
    function toSvg(svg, ev) {
        const r = svg.getBoundingClientRect();
        return {x: (ev.clientX - r.left) / Math.max(1, r.width) * WALL_W, y: (ev.clientY - r.top) / Math.max(1, r.height) * WALL_H};
    }

    ext.enqBlocs2 = {MORE, AUTO, KEYS, body, bind, mount, contraText, summaryLines, steps, datesHtml, datesCalc, gapText}; // 📆 datesHtml / datesCalc : aussi le bloc « 🧮 Calcul de dates » des Fiches (heritage-blocs-communs3.js)
})();
