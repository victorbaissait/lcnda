/**
 * ✨ Trésors — lot « époque » : la vie des ancêtres replacée dans son temps, avec les données déjà dans l'app (rien d'inventé,
 * chaque chiffre dit sa source ↗, et une donnée absente est dite comme absente, avec le chemin pour l'installer).
 *  - 🌦️ Le temps qu'il faisait : un événement d'une personne → la météo de ce jour-là (🌦 Météo d'autrefois, lib/meteo.php :
 *    meteo_person, meteo_event), et une carte à télécharger (PNG). Données pas installées : on le dit, bouton vers les réglages.
 *  - 🗞️ La une du jour : un événement → ce qui se passait ce jour-là / cette année-là dans le monde, en France et au pays
 *    (🌍 Le monde autour : world_around + jours exacts l8c-dates ; 🎡 Expositions l8c-expos ; 🗳 élections de la commune
 *    elections_place ; 🏘 histoire du lieu hist_place ; journaux du jour sur Gallica ; la famille ce jour-là), façon une de journal.
 *  - 🧺 Le prix des choses : une année (ou une personne) → le salaire d'un journalier, le pain, le blé, le beurre, le vin…
 *    (Allen-Unger : assets/data/prix-europe.json ; 🪙 Convertisseur d'autrefois : LCNDA_AUTREFOIS, journalierWageSols ;
 *    prix et salaires de référence : assets/data/prix-reference.json ; budgets Le Play : assets/data/l8a-leplay.json.gz),
 *    avec l'équivalent d'aujourd'hui (le même calcul que « 💰 Le pouvoir d'achat »).
 *  - 🗿 Le monument aux morts de la famille : une stèle (SVG) avec les membres de l'arbre « Morts pour la France » (fiche) ou
 *    morts à la guerre (cause du décès), rangés par conflit (assets/data/monde-autour.json) ; « à vérifier » à part. PNG, PDF.
 *  - 🛠️ Les métiers de la lignée : les métiers des ancêtres, génération par génération, par famille de métiers
 *    (assets/data/metiers-anciens.json), avec le nombre et la fiche de chaque métier (ext.oldTrade).
 *  - 🧳 Le carnet de route des migrations : de village en village le long d'une lignée (de père en père, de mère en mère ou
 *    celle qui a le plus voyagé), les kilomètres, une mini-carte, à imprimer ou en image ; « 🗺 Voir sur la carte » de l'app.
 * Rien ne s'écrit dans la base ; en consultation (body.is-kiosk), pas de copie dans les médias. Essai : tests/test-tresors-epoque.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    const A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const LOC = () => window.LCNDA_I18N?.locale?.() || 'fr-FR';
    const nf = (n, d = 0) => Number(n).toLocaleString(LOC(), {maximumFractionDigits: d, minimumFractionDigits: 0});
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, "'");
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const link = (url, label) => (window.LCNDA_UI?.extLink ? window.LCNDA_UI.extLink(url, label) : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`);
    const km = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dg = (b.lng - a.lng) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
    const fmtKmOnly = n => `${nf(n < 10 ? Math.round(n * 10) / 10 : Math.round(n), n < 10 ? 1 : 0)} km`;
    const fmtKm = n => (globalThis.LCNDA_DIST && Number.isFinite(n) ? globalThis.LCNDA_DIST.wrap(n, fmtKmOnly(n)) : fmtKmOnly(n)); // 📏 km, miles ou les deux (app-distances.js)
    const geo = (tr, id) => { const p = id && tr.places[id]; return p && p.lat != null && p.lng != null ? {lat: p.lat, lng: p.lng, name: p.name, id} : null; };
    const related = (key, list) => { ext.tresorRelated = ext.tresorRelated || {}; ext.tresorRelated[key] = list; };
    const relOpen = k => () => ext.tresors?.open(k);

    /* ── les données livrées avec l'app (lues une fois, à la demande) ── */
    const cache = {};
    async function readMaybeGz(r) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') throw new Error(i18n('Ce navigateur ne sait pas ouvrir les fichiers compressés.'));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    const data = file => (cache[file] = cache[file] || fetch(`assets/data/${file}`, {credentials: 'same-origin'}).then(r => (r.ok ? readMaybeGz(r) : null)).catch(() => { delete cache[file]; return null; }));
    const soft = p => Promise.resolve(p).catch(() => null);

    /* ── le dessin (SVG) : le texte coupé en lignes, à peu près au nombre de lettres ── */
    function wrap(text, max) {
        const out = []; let line = '';
        String(text || '').split(/\s+/).filter(Boolean).forEach(w => { if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); });
        if (line) out.push(line); return out;
    }
    const svgText = (lines, x, y, lh, attrs) => lines.map((l, k) => `<text x="${x}" y="${y + k * lh}" ${attrs}>${esc(l)}</text>`).join('');

    /* ── le style (une seule fois) : bords noirs 2 px, coins carrés, ombre bleue décalée ; rien ne dépasse à 390 px ── */
    if (!document.getElementById('tr-ep-css')) {
        const st = document.createElement('style'); st.id = 'tr-ep-css';
        st.textContent = `.tr-ep{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0}.tr-ep *{box-sizing:border-box}.tr-ep .h-tr-row>label,.tr-ep .h-tr-row>div{min-width:0;max-width:100%}
.tr-ep-form{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:end;padding:16px 20px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #4a7dff)}
.tr-ep-form>*{min-width:0;max-width:100%}.tr-ep-form>label{display:grid;gap:3px;font-size:13px}.tr-ep-form .tr-ep-who{flex:1 1 240px}.tr-ep-form select{max-width:100%}
.tr-ep-note{padding:16px 20px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #4a7dff)}
.tr-ep-src{font-size:12px;color:var(--muted,#667)}.tr-ep-src a{word-break:break-word}
.tr-ep-svg{display:block;width:100%;max-width:640px;height:auto;border:2px solid var(--ink,#111);box-shadow:var(--shadow-small,4px 4px 0 #4a7dff);background:#fff}
.tr-ep-wx{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}@media(min-width:900px){.tr-ep-wx{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
.tr-ep-wx-card{padding:16px 20px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #4a7dff);display:grid;gap:6px;min-width:0;align-content:start;align-self:start}
.tr-ep-wx-ic{font-size:54px;line-height:1}.tr-ep-wx-t{font-size:22px;font-weight:800}
.tr-ep-paper{background:#f4eedd;color:#1c1912;border:2px solid #111;box-shadow:var(--shadow-small,4px 4px 0 #4a7dff);padding:16px 20px;font-family:Georgia,"Times New Roman",serif;min-width:0;overflow-wrap:anywhere}
.tr-ep-paper a{color:#14396e}.tr-ep-paper .tr-ep-src{color:#5a5242}
.tr-ep-mast{text-align:center;border-bottom:3px double #1c1912;padding-bottom:6px}.tr-ep-mast h3{font-size:clamp(24px,6vw,40px);margin:4px 0;font-weight:900;letter-spacing:.01em;color:#1c1912}
.tr-ep-dl{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;font-size:12px;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid #1c1912;padding:4px 0}
.tr-ep-head{font-size:clamp(20px,4.5vw,30px);font-weight:800;text-align:center;margin:10px 0 4px;line-height:1.15;color:#1c1912}
.tr-ep-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:12px 20px;margin-top:8px}@media(min-width:760px){.tr-ep-cols{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:1150px){.tr-ep-cols{grid-template-columns:repeat(3,minmax(0,1fr))}}
.tr-ep-cols section{min-width:0;border-top:2px solid #1c1912;padding-top:6px}.tr-ep-cols h4{margin:0 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#1c1912}
.tr-ep-cols p{margin:0 0 8px;line-height:1.4}.tr-ep-cols .tr-ep-day{display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;border:1px solid #1c1912;padding:0 4px;margin-right:4px}
.tr-ep-goods{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:10px}
.tr-ep-good{padding:12px 14px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);display:grid;gap:3px;min-width:0}.tr-ep-good b{font-size:18px}
.tr-ep-stele{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}@media(min-width:980px){.tr-ep-stele{grid-template-columns:minmax(0,560px) minmax(0,1fr)}}
.tr-ep-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}.tr-ep-list li{padding:10px 14px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);min-width:0;overflow-wrap:anywhere}
.tr-ep-bars{display:grid;gap:6px}.tr-ep-bars div{display:grid;grid-template-columns:minmax(0,190px) minmax(0,1fr) auto;gap:8px;align-items:center;font-size:13px}.tr-ep-bars i{display:block;height:14px;border:1px solid var(--ink,#111)}
@media(max-width:520px){.tr-ep-bars div{grid-template-columns:minmax(0,1fr) auto}.tr-ep-bars i{grid-column:1/-1}}
[data-mt-out]{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;min-width:0}
.tr-ep-gens{display:grid;gap:14px}.tr-ep-gen{display:grid;grid-template-columns:minmax(0,170px) minmax(0,1fr);gap:10px 16px;align-items:start;padding:14px 18px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #4a7dff)}.tr-ep-gen>b{padding-top:4px}
@media(max-width:520px){.tr-ep-gen{grid-template-columns:minmax(0,1fr)}}
.tr-ep-chips{display:flex;flex-wrap:wrap;gap:8px 10px;min-width:0}.tr-ep-chip{display:inline-flex;gap:6px;align-items:center;max-width:100%;padding:5px 10px;line-height:1.3;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;font:inherit;font-size:13px;cursor:pointer;text-align:left;overflow-wrap:anywhere}
.tr-ep-chip small{color:var(--muted,#667)}.tr-ep-chip i{display:inline-block;width:10px;height:10px;flex:none;border:1px solid #111}
.tr-ep-carnet{background:#f7f1e1;color:#231d12;border:2px solid #111;box-shadow:var(--shadow-small,4px 4px 0 #4a7dff);padding:16px 20px;font-family:Georgia,serif;display:grid;gap:12px;min-width:0}
.tr-ep-carnet h3{margin:0;font-size:clamp(20px,5vw,28px);color:#231d12}.tr-ep-carnet .tr-ep-src{color:#5a4d36}
.tr-ep-steps{list-style:none;margin:0;padding:0;display:grid;gap:10px}.tr-ep-steps li{border-left:4px dashed #8a6b3a;padding:4px 0 4px 12px;min-width:0;overflow-wrap:anywhere}.tr-ep-steps b{color:#231d12}
.tr-ep-map{width:100%;max-width:520px;height:auto;border:2px solid #111;background:#eef0e6}`;
        document.head.appendChild(st);
    }

    /* ── une personne et ses événements datés (les siens et ceux de ses couples) ── */
    function lifeEvents(tr, p) {
        const out = [];
        (tr.evBy.get('p' + p.id) || []).forEach(e => { if (e.y) out.push({...e, who: [p.id]}); });
        (tr.fams.get(p.id) || []).forEach(f => (tr.evBy.get('f' + f.id) || []).forEach(e => { if (e.y) out.push({...e, who: [f.a, f.b].filter(Boolean)}); }));
        return out.sort((a, b) => String(a.d || a.y).localeCompare(String(b.d || b.y)));
    }
    const evLabel = (T, tr, e) => `${e.label} — ${T.dateFr(e.d, e.y)}${e.place ? ' — ' + T.place(tr, e.place) : ''}`;
    const goodDefault = (tr, T) => tr.people.find(p => !p.living && p.bd && p.bplace) || tr.people.find(p => p.by) || T.start(tr);

    /* ═════════ 🌦️ Le temps qu'il faisait ═════════ */
    const WHY = {nodata: 'Les données météo ne sont pas installées sur cet ordinateur.', date: 'La date n’est pas connue au jour près : il faut le jour exact pour la météo.', place: 'Le lieu n’est pas placé sur la carte (latitude et longitude) : la météo ne sait pas où chercher.',
        out: 'Pas de météo pour ce lieu : aucune station connue à moins de 150 km dans les données installées.'};
    function wxWhy(r) {
        if (r.why === 'far' && r.first) return i18n('Pas de relevé connu près d’ici avant {year} (première station : {name}).', {year: String(r.first.year), name: r.first.name});
        if (r.why === 'far') return i18n('Pas de relevé connu près d’ici à cette date dans les données installées.');
        return i18n(WHY[r.why] || 'Pas de météo pour ce jour-là.');
    }
    const wxLook = r => (ext.meteo?.look ? ext.meteo.look(r) : {icon: '🌡️', title: i18n('Le temps du jour'), desc: ''});
    const relText = r => ({measured: i18n('Mesuré (station à moins de 15 km)'), station: i18n('Station à {n} km', {n: String(Math.round(r.station?.km || 0))}), estimated: i18n('Estimé (carreau ≈ 30 km)'), coarse: i18n('Reconstitution grossière (≈ 100 km)')}[r.reliability] || '');
    const srcLinks = r => (r.sources || []).map(x => (x.url ? link(x.url, x.mention || x.nom || x.id) : esc(x.mention || x.nom || x.id))).join(' · ');
    const srcText = r => (r.sources || []).map(x => x.mention || x.nom || x.id).join(' · ');
    function wxNormal(r) {
        const n = r.normal; if (!n || n.anomaly == null) return '';
        const a = Math.abs(n.anomaly), mo = T_month(n.month);
        if (a < 1) return i18n('Un temps de saison pour un mois de {m} (normale {p}).', {m: mo, p: n.period});
        return i18n(n.anomaly > 0 ? '{d} °C plus chaud que la normale d’un mois de {m} ({p}).' : '{d} °C plus froid que la normale d’un mois de {m} ({p}).', {d: nf(a, 1), m: mo, p: n.period});
    }
    let T_month = m => String(m);
    function wxCardSvg(T, o) {
        const {r, who, what, when, where} = o, lk = wxLook(r), W = 1080, H = 1350;
        const pal = /🌨|❄/.test(lk.icon) ? ['#e8f0f8', '#2c4a6b'] : /🌧|⛈|🌦/.test(lk.icon) ? ['#dfe7ee', '#1f3b57'] : /☀/.test(lk.icon) ? ['#fbf1d6', '#6b4a12'] : /🌫/.test(lk.icon) ? ['#ecebe7', '#45443f'] : ['#eceff2', '#2d3440'];
        const d = r.day || {}, temp = [d.tn != null ? `${Math.round(d.tn)} °C` : '', d.tx != null ? `${Math.round(d.tx)} °C` : ''].filter(Boolean).join('  →  ');
        const desc = wrap(lk.desc, 44), norm = wrap(wxNormal(r), 52), src = wrap(i18n('Source : {s}', {s: srcText(r)}), 80);
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${pal[0]}"/><rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="none" stroke="#111" stroke-width="4"/>
<text x="${W / 2}" y="140" text-anchor="middle" font-family="Georgia,serif" font-size="44" fill="${pal[1]}" letter-spacing="2">${esc(i18n('Le temps qu’il faisait').toUpperCase())}</text>
<text x="${W / 2}" y="215" text-anchor="middle" font-family="Georgia,serif" font-size="56" font-weight="700" fill="#111">${esc(who)}</text>
<text x="${W / 2}" y="275" text-anchor="middle" font-family="Georgia,serif" font-size="34" fill="#333">${esc(`${what} · ${when}`)}</text>
<text x="${W / 2}" y="320" text-anchor="middle" font-family="Georgia,serif" font-size="30" fill="#333">${esc(where)}</text>
<text x="${W / 2}" y="560" text-anchor="middle" font-size="220">${lk.icon}</text>
<text x="${W / 2}" y="690" text-anchor="middle" font-family="Georgia,serif" font-size="60" font-weight="700" fill="${pal[1]}">${esc(lk.title)}</text>
<text x="${W / 2}" y="780" text-anchor="middle" font-family="Georgia,serif" font-size="64" fill="#111">${esc(temp)}</text>
${svgText(desc, W / 2, 860, 46, 'text-anchor="middle" font-family="Georgia,serif" font-size="36" fill="#222"')}
${svgText(norm, W / 2, 860 + desc.length * 46 + 30, 40, 'text-anchor="middle" font-family="Georgia,serif" font-size="30" font-style="italic" fill="#444"')}
<text x="${W / 2}" y="${H - 150}" text-anchor="middle" font-family="Georgia,serif" font-size="28" fill="#333">${esc(relText(r) + (r.station?.name ? ' — ' + r.station.name : ''))}</text>
${svgText(src, W / 2, H - 105, 28, 'text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="#555"')}</svg>`;
    }
    async function renderMeteo(host, T) {
        T_month = m => T.month(Number(m) || 1);
        const tr = await T.tree(), p0 = goodDefault(tr, T);
        host.innerHTML = `<div class="tr-ep"><form class="tr-ep-form h-tr-noprint" data-wx-form><div class="tr-ep-who"><span class="pk-lab">${i18n('La personne')}</span>${T.personField('who', p0?.id)}</div>
            <label>${i18n('Le jour de')}<select name="ev" data-wx-ev></select></label></form><div data-wx-out></div></div>`;
        const form = host.querySelector('[data-wx-form]'), sel = host.querySelector('[data-wx-ev]'), out = host.querySelector('[data-wx-out]');
        let cur = null, rows = [];
        const notInstalled = () => { out.innerHTML = `<div class="tr-ep-note"><p><b>🌦 ${esc(i18n('Les données météo ne sont pas installées sur cet ordinateur.'))}</b></p><p>${esc(i18n('La météo d’autrefois vient de fichiers à part (Météo-France, MétéoSuisse, ERA5…), à installer une fois, sans rien changer à ta généalogie.'))}</p>
            <p><button type="button" class="button" data-wx-install>${esc(i18n('🌦 Installer les données météo…'))}</button></p></div>`; T.actions(host, {}); };
        const draw = () => {
            const r = rows.find(x => String(x.event_id) === sel.value); cur = null;
            if (!r) { out.innerHTML = T.empty(i18n('Aucun événement daté au jour près pour cette personne')); T.actions(host, {}); return; }
            const p = tr.byId.get(Number(form.elements.who.value)), base = {who: p ? T.name(p) : (r.who || ''), what: r.type || '', when: r.date ? T.dateFr(r.date) : '', where: r.place || ''};
            if (!r.ok) { out.innerHTML = `<div class="tr-ep-note"><p>${esc(wxWhy(r))}</p>${r.why === 'nodata' ? `<p><button type="button" class="button" data-wx-install>${esc(i18n('🌦 Installer les données météo…'))}</button></p>` : ''}</div>`; T.actions(host, {}); return; }
            cur = {...base, r}; const lk = wxLook(r), d = r.day || {};
            out.innerHTML = `<div class="tr-ep-wx"><div class="tr-ep-wx-card" data-wx-card><small class="h-tr-muted">${esc(`${base.what} · ${base.when}${base.where ? ' · ' + base.where : ''}`)}</small>
                <div class="tr-ep-wx-ic" aria-hidden="true">${lk.icon}</div><div class="tr-ep-wx-t" data-wx-title>${esc(lk.title)}</div><p>${esc(lk.desc)}</p>
                ${d.tn != null || d.tx != null ? `<p><b>${esc(i18n('Températures'))}</b> : ${d.tn != null ? esc(i18n('{t} au plus bas', {t: `${nf(d.tn, 1)} °C`})) : ''}${d.tn != null && d.tx != null ? ' · ' : ''}${d.tx != null ? esc(i18n('{t} au plus haut', {t: `${nf(d.tx, 1)} °C`})) : ''}</p>` : ''}
                ${wxNormal(r) ? `<p>${esc(wxNormal(r))}</p>` : ''}<p>${ext.meteo?.badge ? ext.meteo.badge(r) : esc(relText(r))}${r.station?.name ? ` <small class="h-tr-muted">${esc(r.station.name)}</small>` : ''}</p>
                <p class="tr-ep-src">${esc(i18n('Source'))} : ${srcLinks(r) || esc(i18n('fichiers de la Météo d’autrefois installés'))}</p>
                <p class="h-tr-noprint"><button type="button" class="link-button" data-wx-day>${esc(i18n('🌦 Le détail heure par heure et les jours autour'))}</button></p></div>
                <img class="tr-ep-svg" data-wx-img alt="${esc(i18n('La carte du temps qu’il faisait'))}"></div>`;
            out.querySelector('[data-wx-img]').src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(wxCardSvg(T, cur));
            const name = `meteo-${fold(base.who).replace(/[^a-z0-9]+/g, '-')}-${r.date || ''}.png`;
            T.actions(host, {exports: [{icon: '🖼', label: i18n('La carte (PNG)'), name, make: () => T.svgPng(wxCardSvg(T, cur), 1080)}, {icon: '⤓', label: i18n('La carte (SVG)'), name: name.replace(/png$/, 'svg'), make: () => wxCardSvg(T, cur), media: false}],
                media: kiosk() ? null : {title: i18n('Le temps qu’il faisait — {who}, {when}', {who: base.who, when: base.when}), person: () => Number(form.elements.who.value) || 0, make: async () => ({blob: await T.svgPng(wxCardSvg(T, cur), 1080), name})},
                print: {run: () => T.printNode(i18n('Le temps qu’il faisait'), out.querySelector('[data-wx-card]'))}});
        };
        const load = async () => {
            const pid = Number(form.elements.who.value) || 0; if (!pid) { out.innerHTML = T.empty(i18n('Choisis une personne')); return; }
            out.innerHTML = `<p class="h-tr-muted">${esc(i18n('Lecture des relevés…'))}</p>`;
            let res; try { res = await T.api('meteo_person', {id: pid}); } catch (err) { out.innerHTML = T.empty(i18n('Impossible de lire la météo : {err}', {err: err.message || err}), {icon: '⚠️'}); return; }
            if (!res?.installed) { sel.innerHTML = ''; notInstalled(); return; }
            rows = (res.events || []).filter(x => x.date);
            sel.innerHTML = rows.map(x => `<option value="${x.event_id}">${esc(`${x.type || x.tag} — ${T.dateFr(x.date)}${x.place ? ' — ' + x.place : ''}`)}</option>`).join('');
            const best = rows.find(x => x.ok && x.tag === 'BIRT') || rows.find(x => x.ok) || rows[0]; if (best) sel.value = String(best.event_id);
            // le détail complet (normale, jours autour) de l'événement choisi
            await detail();
        };
        const detail = async () => {
            const id = Number(sel.value); if (id) { try { const d = await T.api('meteo_event', {id}); const k = rows.findIndex(x => x.event_id === id); if (k >= 0 && d?.result) rows[k] = {...rows[k], ...d.result}; } catch (_) {} }
            draw();
        };
        form.addEventListener('change', e => { if (e.target === sel) detail(); else load(); });
        host.addEventListener('click', e => {
            if (e.target.closest('[data-wx-install]')) { e.preventDefault(); ext.meteo?.openSettings ? ext.meteo.openSettings() : T.toast(i18n('Réglages → 🌦 Météo d’autrefois')); }
            if (e.target.closest('[data-wx-day]') && cur) { e.preventDefault(); ext.meteo?.openDay?.(Number(cur.r.event_id)); }
        });
        await load();
    }
    F.push({key: 'meteo-jour', group: 'decouvrir', icon: '🌦️', title: 'Le temps qu’il faisait', desc: 'Une personne, un jour de sa vie (naissance, mariage…) : le temps qu’il faisait ce jour-là d’après les relevés installés, et une jolie carte à télécharger.', render: (h, Tr) => (window.LCNDA_CE_JOUR?.after ? window.LCNDA_CE_JOUR.after('meteo', renderMeteo)(h, Tr) : renderMeteo(h, Tr))});

    /* ═════════ 🗞️ La une du jour ═════════ */
    const WORLD_SECTIONS = [['monde', 'Dans le monde'], ['france', 'En France'], ['local', 'Au pays']];
    async function uneData(T, tr, p, e) {
        const Y = e.y, d = e.d, pl = e.place || p.bplace || null;
        const [world, dates, expos, elec, hist] = await Promise.all([soft(T.api('world_around', {id: p.id, from: Y, to: Y, level: 2})), data('l8c-dates.json.gz'), data('l8c-expos.json.gz'),
            pl ? soft(T.api('elections_place', {id: pl, from: Y, to: Y})) : null, pl ? soft(T.api('hist_place', {id: pl, from: Y, to: Y})) : null]);
        const exact = new Map((dates?.rows || []).map(x => [x.id, x]));
        const items = (world?.events || []).map(w => { const x = exact.get(w.id), same = x && d && x.d === d, month = x && d && x.d.slice(0, 7) === d.slice(0, 7);
            return {...w, exact: x || null, same, month, rank: (same ? 0 : month ? 1 : 2) * 10 + (Number(w.level) || 2) + (w.from === Y && w.to === Y ? 0 : 3)}; }).sort((a, b) => a.rank - b.rank);
        const expo = (expos?.rows || []).filter(x => x.y <= Y && (x.y2 || x.y) >= Y);
        const fam = tr.events.filter(x => x.y === Y && !(x.tag === e.tag && x.d === e.d && x.p === e.p && x.f === e.f)).map(x => ({...x, same: d && x.d === d})).sort((a, b) => (b.same ? 1 : 0) - (a.same ? 1 : 0) || String(a.d || '').localeCompare(String(b.d || ''))).slice(0, 8);
        return {Y, d, pl, items, expo, elec, hist, fam, datesSrc: dates, exposSrc: expos};
    }
    function uneHeadline(T, tr, p, e) {
        const nm = id => T.name(tr.byId.get(id));
        if (e.tag === 'MARR' && e.who.length === 2) return i18n('Mariage de {a} et de {b}', {a: nm(e.who[0]), b: nm(e.who[1])});
        if (e.tag === 'BIRT') return i18n('Naissance de {name}', {name: T.name(p)});
        if (e.tag === 'DEAT') return i18n('Décès de {name}', {name: T.name(p)});
        return `${T.name(p)} : ${e.label.toLowerCase()}`;
    }
    const pressUrl = d => `https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=${encodeURIComponent(`dc.type all "fascicule" and gallicapublication_date>="${d.replace(/-/g, '/')}" and gallicapublication_date<="${d.replace(/-/g, '/')}"`)}`;
    function uneParts(T, tr, p, e, D) {
        const plName = D.pl ? T.place(tr, D.pl) : '', parts = [];
        WORLD_SECTIONS.forEach(([hit, title]) => {
            const l = D.items.filter(w => w.hit === hit).slice(0, 5);
            parts.push({key: hit, title: hit === 'local' && plName ? i18n('Au pays ({place})', {place: plName}) : i18n(title), rows: l.map(w => ({tag: w.same ? i18n('Le jour même') : w.month ? i18n('Ce mois-là') : w.from === w.to ? String(w.from) : `${w.from}–${w.to}`,
                text: `${w.title}${w.exact?.d && !w.same ? ` (${T.dateFr(w.exact.d)})` : ''} — ${w.desc || ''}`.trim(), src: w.src || '', url: w.url || '', srcDay: w.exact ? `Wikidata ${w.exact.q}` : '', urlDay: w.exact ? `https://www.wikidata.org/wiki/${w.exact.q}` : ''}))});
        });
        const vill = [];
        if (D.expo.length) D.expo.forEach(x => vill.push({tag: '🎡', text: `${x.n}${x.city ? ` (${x.city})` : ''}${x.when ? `, ${x.when}` : ''}. ${x.visitors_sentence || ''} ${x.highlight || ''}`.trim(), src: D.exposSrc?.mention || 'Wikipédia', url: x.url || ''}));
        if (D.elec?.installed) (D.elec.elections || []).slice(0, 3).forEach(el => { const g = (el.groups || [])[0]; if (g) vill.push({tag: '🗳', text: i18n('{label} à {c} : en tête, {g} ({p} %).', {label: el.label, c: el.commune?.name || plName, g: g.label, p: nf(g.pct, 1)}), src: D.elec.citation || 'Cagé et Piketty, Une histoire du conflit politique', url: 'https://unehistoireduconflitpolitique.fr'}); });
        const H = D.hist?.installed ? D.hist : null, ser = H?.commune?.series || {}, ys = Object.keys(ser).map(Number).sort((a, b) => a - b), near = ys.length ? ys.reduce((a, y) => (Math.abs(y - D.Y) < Math.abs(a - D.Y) ? y : a), ys[0]) : null;
        if (near != null && Math.abs(near - D.Y) <= 10) vill.push({tag: '👥', text: i18n('{c} compte {n} habitants au recensement de {y}.', {c: H.commune.nom, n: nf(ser[near]), y: String(near)}), src: i18n('Insee, recensements de la population'), url: 'https://www.insee.fr/'});
        const tf = H?.train?.first; if (tf?.ouverture) vill.push({tag: '🚂', text: Number(tf.ouverture) <= D.Y ? i18n('Le train dessert déjà {g} depuis {y}.', {g: tf.nom, y: String(tf.ouverture)}) : i18n('Pas encore de train : la gare de {g} n’ouvrira qu’en {y}.', {g: tf.nom, y: String(tf.ouverture)}), src: i18n('Wikidata (dates d’ouverture, incomplètes) · Un siècle de gares, R. Jeansoulin (ODbL)'), url: 'https://www.wikidata.org/'});
        parts.push({key: 'village', title: i18n('Au village et autour'), rows: vill, notes: [D.pl && !D.elec?.installed ? 'elec' : '', D.pl && !D.hist?.installed ? 'hist' : ''].filter(Boolean)});
        parts.push({key: 'famille', title: i18n('Dans la famille, cette année-là'), rows: D.fam.map(x => { const who = x.p ? T.name(tr.byId.get(x.p)) : (() => { const f = tr.families.find(ff => ff.id === x.f); return f ? T.and([f.a, f.b].filter(Boolean).map(id => T.name(tr.byId.get(id)))) : ''; })();
            return {tag: x.same ? i18n('Le jour même') : x.d ? T.dateFr(x.d) : String(x.y), text: `${who} : ${x.label.toLowerCase()}${x.place ? ' ' + T.at(T.place(tr, x.place)) : ''}`, src: i18n('ton arbre'), url: ''}; })});
        if (D.d && D.Y <= 1950) parts.push({key: 'presse', title: i18n('Les journaux de ce jour'), rows: [{tag: '📰', text: i18n('Les journaux parus le {date}, numérisés par la BnF.', {date: T.dateFr(D.d)}), src: 'Gallica (BnF)', url: pressUrl(D.d)}]});
        return parts;
    }
    function uneHtml(T, tr, p, e, D, title) {
        const parts = uneParts(T, tr, p, e, D), price = D.Y < 1870 ? i18n('1 sou') : D.Y < 1914 ? i18n('5 centimes') : '';
        const row = r => `<p>${r.tag ? `<span class="tr-ep-day">${esc(r.tag)}</span>` : ''}${esc(r.text)}${r.url || r.src ? ` <span class="tr-ep-src">${r.url ? link(r.url, r.src || 'source') : `(${esc(r.src)})`}${r.urlDay ? ' · ' + link(r.urlDay, r.srcDay) : ''}</span>` : ''}</p>`;
        const note = n => (n === 'elec' ? `<p class="tr-ep-src">🗳 ${esc(i18n('Les résultats des élections ne sont pas installés.'))} <button type="button" class="link-button h-tr-noprint" data-une-elec>${esc(i18n('Installer…'))}</button></p>`
            : `<p class="tr-ep-src">🏘 ${esc(i18n('L’histoire des lieux (population, train) n’est pas installée.'))} <button type="button" class="link-button h-tr-noprint" data-une-hist>${esc(i18n('Installer…'))}</button></p>`);
        return `<article class="tr-ep-paper" data-une-paper><header class="tr-ep-mast"><div class="tr-ep-dl"><span>${esc(i18n('Édition spéciale'))}</span>${price ? `<span>${esc(price)}</span>` : ''}</div><h3>${esc(title)}</h3>
            <div class="tr-ep-dl"><span>${esc(e.d ? T.dateFr(e.d) : String(e.y))}</span><span>${esc(D.pl ? T.place(tr, D.pl) : '')}</span></div></header>
            <div class="tr-ep-head">${esc(uneHeadline(T, tr, p, e))}</div><p style="text-align:center;margin:0 0 6px">${esc(`${e.label} ${T.on(e.d, e.y)}${e.place ? ' ' + T.at(T.place(tr, e.place)) : ''}.`)}</p>
            <div class="tr-ep-cols">${parts.map(s => `<section data-une-sec="${s.key}"><h4>${esc(s.title)}</h4>${s.rows.length ? s.rows.map(row).join('') : `<p class="tr-ep-src">${esc(i18n('Rien de noté dans les données de l’app.'))}</p>`}${(s.notes || []).map(note).join('')}</section>`).join('')}</div>
            <p class="tr-ep-src" style="margin-top:10px">${esc(i18n('Composée par LCNDA à partir de l’arbre et des données de l’app ; chaque nouvelle dit sa source.'))}</p></article>`;
    }
    function uneSvg(T, tr, p, e, D, title) {
        const parts = uneParts(T, tr, p, e, D), W = 1240, M = 70, cw = 98; let y = 0; const body = [];
        const put = (lines, size, lh, attrs = '') => { lines.forEach(l => { y += lh; body.push(`<text x="${M}" y="${y}" font-family="Georgia,serif" font-size="${size}" ${attrs}>${esc(l)}</text>`); }); };
        y = 70; body.push(`<text x="${W / 2}" y="${y + 40}" text-anchor="middle" font-family="Georgia,serif" font-size="66" font-weight="900" fill="#1c1912">${esc(title)}</text>`); y += 70;
        body.push(`<line x1="${M}" y1="${y}" x2="${W - M}" y2="${y}" stroke="#1c1912" stroke-width="4"/><text x="${M}" y="${y + 30}" font-family="Georgia,serif" font-size="22" fill="#1c1912">${esc((e.d ? T.dateFr(e.d) : String(e.y)).toUpperCase())}</text><text x="${W - M}" y="${y + 30}" text-anchor="end" font-family="Georgia,serif" font-size="22" fill="#1c1912">${esc((D.pl ? T.place(tr, D.pl) : '').toUpperCase())}</text><line x1="${M}" y1="${y + 44}" x2="${W - M}" y2="${y + 44}" stroke="#1c1912" stroke-width="1.5"/>`); y += 60;
        put(wrap(uneHeadline(T, tr, p, e), 40), 46, 56, 'font-weight="800" fill="#1c1912"'); y += 10;
        parts.forEach(s => { y += 26; body.push(`<line x1="${M}" y1="${y}" x2="${W - M}" y2="${y}" stroke="#1c1912" stroke-width="2"/>`); put([s.title.toUpperCase()], 24, 34, 'font-weight="700" letter-spacing="2" fill="#1c1912"');
            (s.rows.length ? s.rows : [{text: i18n('Rien de noté dans les données de l’app.')}]).forEach(r => { put(wrap(`${r.tag ? r.tag + ' — ' : ''}${r.text}`, cw), 22, 30, 'fill="#1c1912"'); if (r.src) put(wrap(i18n('Source : {s}', {s: r.src}), 120), 16, 22, 'font-style="italic" fill="#5a5242"'); y += 6; }); });
        y += 50; put(wrap(i18n('Composée par LCNDA à partir de l’arbre et des données de l’app ; chaque nouvelle dit sa source.'), 120), 16, 22, 'fill="#5a5242"'); y += 40;
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}" viewBox="0 0 ${W} ${y}"><rect width="${W}" height="${y}" fill="#f4eedd"/><rect x="20" y="20" width="${W - 40}" height="${y - 40}" fill="none" stroke="#1c1912" stroke-width="3"/>${body.join('')}</svg>`;
    }
    async function renderUne(host, T) {
        const tr = await T.tree(), p0 = goodDefault(tr, T);
        host.innerHTML = `<div class="tr-ep"><form class="tr-ep-form h-tr-noprint" data-une-form><div class="tr-ep-who"><span class="pk-lab">${i18n('La personne')}</span>${T.personField('who', p0?.id)}</div>
            <label>${i18n('L’événement')}<select name="ev"></select></label><label>${i18n('Le nom du journal')}<input name="title" maxlength="50" placeholder="${esc(i18n('L’Écho de la famille'))}"></label></form><div data-une-out></div></div>`;
        const form = host.querySelector('[data-une-form]'), out = host.querySelector('[data-une-out]');
        let evs = [], p = null, D = null, tok = 0;
        const title = () => form.elements.title.value.trim() || i18n('L’Écho de la famille');
        const fill = () => { p = tr.byId.get(Number(form.elements.who.value)); evs = p ? lifeEvents(tr, p) : [];
            form.elements.ev.innerHTML = evs.map((e, k) => `<option value="${k}">${esc(evLabel(T, tr, e))}</option>`).join(''); const b = evs.findIndex(e => e.tag === 'MARR'); if (b >= 0) form.elements.ev.value = String(b); };
        const draw = async () => {
            const e = evs[Number(form.elements.ev.value)]; if (!p || !e) { out.innerHTML = T.empty(i18n('Choisis une personne qui a au moins un événement daté')); T.actions(host, {}); return; }
            const my = ++tok; out.innerHTML = `<p class="h-tr-muted">${esc(i18n('La une se compose…'))}</p>`;
            const d = await uneData(T, tr, p, e); if (my !== tok || !host.isConnected) return; D = d;
            out.innerHTML = uneHtml(T, tr, p, e, D, title());
            const name = `une-${e.d || e.y}.png`, svg = () => uneSvg(T, tr, p, e, D, title());
            T.actions(host, {exports: [{icon: '🖼', label: i18n('La une (PNG)'), name, make: () => T.svgPng(svg(), 1240)}, {icon: '⤓', label: i18n('La une (SVG)'), name: name.replace(/png$/, 'svg'), make: svg, media: false}],
                media: kiosk() ? null : {title: i18n('La une du {date}', {date: T.dateFr(e.d, e.y)}), person: () => p?.id || 0, make: async () => ({blob: await T.svgPng(svg(), 1240), name})},
                print: {run: () => ext.tresorPrint(title(), `.tr-ep-paper{max-width:190mm;margin:8mm auto;padding:8mm;background:#f4eedd;color:#1c1912;font-family:Georgia,serif}.tr-ep-mast{text-align:center;border-bottom:3px double #1c1912}.tr-ep-dl{display:flex;justify-content:space-between;font-size:9pt;text-transform:uppercase}.tr-ep-head{font-size:20pt;font-weight:800;text-align:center;margin:3mm 0}.tr-ep-cols{columns:2;column-gap:8mm}.tr-ep-cols section{break-inside:avoid;border-top:1.5pt solid #1c1912;margin-bottom:3mm}.tr-ep-cols h4{text-transform:uppercase;font-size:9pt;letter-spacing:.08em}.tr-ep-day{font-weight:700;margin-right:2mm}.tr-ep-src{font-size:8pt;color:#5a5242}.h-tr-noprint{display:none}`, out.innerHTML)}});
        };
        form.addEventListener('change', e => { if (e.target.name === 'who') fill(); draw(); });
        form.elements.title.addEventListener('input', () => { const h = out.querySelector('.tr-ep-mast h3'); if (h) h.textContent = title(); });
        host.addEventListener('click', e => { if (e.target.closest('[data-une-elec]')) ext.elections?.openSettings?.(); if (e.target.closest('[data-une-hist]')) ext.histoire?.openSettings?.(); });
        fill(); await draw();
    }
    F.push({key: 'une-du-jour', group: 'decouvrir', icon: '🗞️', title: 'La une du jour', desc: 'Un événement de la famille, et ce qui se passait ce jour-là ou cette année-là dans le monde, en France et au village : guerres, crises, élections, Expositions, journaux… tout est sourcé.', render: (h, Tr) => (window.LCNDA_CE_JOUR?.after ? window.LCNDA_CE_JOUR.after('monde', renderUne)(h, Tr) : renderUne(h, Tr))});
    related('une-du-jour', [[i18n('📰 La gazette de l’année'), relOpen('gazette')], [i18n('📅 Ce jour-là'), relOpen('ce-jour-la')]]);

    /* ═════════ 🧺 Le prix des choses ═════════ */
    const GOODS = [['pain', '🥖'], ['ble', '🌾'], ['farine', '🌾'], ['lait', '🥛'], ['beurre', '🧈'], ['fromage', '🧀'], ['oeufs', '🥚'], ['boeuf', '🥩'], ['porc', '🥓'], ['vin', '🍷'], ['biere', '🍺'], ['sel', '🧂'], ['sucre', '🍬'], ['chandelles', '🕯️'], ['savon', '🧼'], ['riz', '🍚'], ['pois', '🫛'], ['cafe', '☕']];
    const near5 = (pts, y) => { let best = null; for (const [yy, v] of pts || []) { const d = Math.abs(yy - y); if (d <= 5 && (!best || d < Math.abs(best.y - y))) best = {y: yy, v}; } return best; };
    const interp = (rows, y) => { if (y <= rows[0][0]) return rows[0][1]; for (let k = 1; k < rows.length; k++) if (y <= rows[k][0]) { const [a, va] = rows[k - 1], [b, vb] = rows[k]; return va + (vb - va) * (y - a) / (b - a); } return rows.at(-1)[1]; };
    function moneyOf(y, v) { // une somme dans la monnaie de l'année → {text, euros} (le calcul du 🪙 Convertisseur d'autrefois)
        const W = window.LCNDA_AUTREFOIS?.worth?.({ok: true, kind: 'plain', value: v}, y); return W ? {text: W.nativeText, euros: W.euros, era: W.era} : {text: nf(v, 2), euros: null, era: ''};
    }
    const eurText = n => (n == null ? '' : window.LCNDA_AUTREFOIS?.euroText ? window.LCNDA_AUTREFOIS.euroText(n) : `≈ ${nf(n, 2)} €`);
    async function prixData(T, y, occ) {
        const [P, R, LP] = await Promise.all([data('prix-europe.json'), data('prix-reference.json'), data('l8a-leplay.json.gz')]), AF = window.LCNDA_AUTREFOIS;
        const wageSols = A().journalierWageSols ? A().journalierWageSols(Math.min(y, 2001)) : null;
        const wage = wageSols == null || y > 2001 ? null : y < 1960 ? wageSols / 20 : wageSols / 20 / 100; // en livres / francs / nouveaux francs
        const goods = [], paris = P?.c?.Paris, rate = paris ? (paris.m || []).map(m => near5(m.g, y)).find(Boolean) : null;
        if (paris && rate) for (const [g, ic] of GOODS) { const pr = near5(paris.g?.[g], y); if (!pr) continue; const v = pr.v / rate.v, mo = moneyOf(y, v);
            goods.push({g, ic, name: P.goods[g].n, unit: P.goods[g].u, y: pr.y, native: v, text: mo.text, euros: mo.euros, days: wage ? v / wage : null, src: `${P.src} — Paris`, url: P.url}); }
        if (!goods.some(x => x.g === 'pain') && AF?.BREAD && y >= 1600 && y <= 2025) { const v = interp(AF.BREAD, y), mo = moneyOf(y, v);
            goods.unshift({g: 'pain', ic: '🥖', name: i18n('pain ordinaire'), unit: 'kg', y, native: v, text: mo.text, euros: mo.euros, days: wage ? v / wage : null, src: i18n('ordre de grandeur du 🪙 Convertisseur d’autrefois'), url: '', approx: true}); }
        const ref = (R?.items || []).filter(x => Number(x.from.slice(0, 4)) <= y && Number(x.to.slice(0, 4)) >= y);
        let lp = null; if (LP?.rows) { const f = fold(occ); lp = LP.rows.map(r => { let job = false; try { job = !!f && new RegExp(r.jobs, 'i').test(f); } catch (_) {} return {r, job, dy: Math.abs(r.year - y)}; }).filter(x => x.dy <= (x.job ? 40 : 15)).sort((a, b) => (b.job - a.job) || a.dy - b.dy)[0] || null; }
        const wageMo = wage != null ? moneyOf(y, wage) : null;
        return {y, goods, wage, wageMo, ref, lp, LP, P, lacks: GOODS.filter(([g]) => !goods.some(x => x.g === g)).map(([g]) => P?.goods?.[g]?.n || g)};
    }
    function prixSvg(T, D, who) {
        const W = 1080, rows = D.goods.slice(0, 14), H = 300 + rows.length * 64 + 160; let y = 250;
        const lines = rows.map(g => { const t = `<text x="80" y="${y}" font-size="34" font-family="Georgia,serif" fill="#111">${g.ic} ${esc(g.name)} (${esc(g.unit)})</text><text x="${W - 80}" y="${y}" text-anchor="end" font-size="34" font-family="Georgia,serif" fill="#111">${esc(g.text)}${g.euros != null ? esc('  ' + eurText(g.euros)) : ''}</text><line x1="80" y1="${y + 18}" x2="${W - 80}" y2="${y + 18}" stroke="#bbb"/>`; y += 64; return t; }).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#f6f1e3"/><rect x="30" y="30" width="${W - 60}" height="${H - 60}" fill="none" stroke="#111" stroke-width="4"/>
<text x="${W / 2}" y="120" text-anchor="middle" font-family="Georgia,serif" font-size="56" font-weight="800" fill="#111">${esc(i18n('Le prix des choses en {y}', {y: String(D.y)}))}</text>
<text x="${W / 2}" y="175" text-anchor="middle" font-family="Georgia,serif" font-size="30" fill="#333">${esc(who || '')}${D.wageMo ? esc(`${who ? ' · ' : ''}${i18n('une journée de journalier : {m}', {m: D.wageMo.text})}`) : ''}</text>${lines}
<text x="${W / 2}" y="${H - 70}" text-anchor="middle" font-family="Georgia,serif" font-size="20" fill="#555">${esc(i18n('Sources : Allen et Unger (IISG, CC BY-SA 4.0) ; 🪙 Convertisseur d’autrefois (INSEE après 1901)'))}</text></svg>`;
    }
    async function renderPrix(host, T) {
        const tr = await T.tree(), p0 = tr.people.find(p => !p.living && p.by && p.occ) || goodDefault(tr, T);
        host.innerHTML = `<div class="tr-ep"><form class="tr-ep-form h-tr-noprint" data-px-form><div class="tr-ep-who"><span class="pk-lab">${i18n('À l’époque de')}</span>${T.personField('who', p0?.id)}</div>
            <label>${i18n('L’année')}<input name="y" type="number" min="1500" max="2025" style="width:7em"></label></form><div data-px-out></div></div>`;
        const form = host.querySelector('[data-px-form]'), out = host.querySelector('[data-px-out]'); let tok = 0, D = null, who = '';
        const yearOf = p => (p?.by ? Math.min(p.dy || 9999, p.by + 30, 2025) : p?.dy || 1900);
        const draw = async () => {
            const p = tr.byId.get(Number(form.elements.who.value)), y = Math.max(1500, Math.min(2025, Math.round(Number(form.elements.y.value) || yearOf(p)))), my = ++tok;
            who = p ? `${T.name(p)}${p.occ ? `, ${p.occ}` : ''}` : '';
            out.innerHTML = `<p class="h-tr-muted">${esc(i18n('Lecture des prix…'))}</p>`; const d = await prixData(T, y, p?.occ || ''); if (my !== tok || !host.isConnected) return; D = d;
            const lp = D.lp, AF = window.LCNDA_AUTREFOIS;
            out.innerHTML = `<div class="tr-ep-note" data-px-head><p class="h-tr-big">🧺 ${esc(i18n('Le prix des choses en {y}', {y: String(y)}))}</p>${p && p.by && y >= p.by && !(p.dy && y > p.dy) ? `<p>${esc(i18n('{name} a alors {n} ans.', {name: T.name(p), n: String(y - (p.by || y))}))}</p>` : ''}
                ${D.wageMo ? `<p>🔨 ${esc(i18n('Un journalier (manœuvre agricole de province) gagne environ {m} par jour', {m: D.wageMo.text}))}${D.wageMo.euros != null ? ` (${esc(eurText(D.wageMo.euros))} ${esc(i18n('d’aujourd’hui'))})` : ''}.</p><p class="tr-ep-src">${esc(i18n('Ordre de grandeur de l’app (les salaires variaient selon la région, la saison et le métier).'))} <button type="button" class="link-button" data-px-conv>${esc(i18n('🪙 Le calcul dans le Convertisseur d’autrefois'))}</button></p>` : ''}
                ${D.ref.map(x => `<p>📌 ${esc(x.text)} <span class="tr-ep-src">(${esc(x.source)})</span></p>`).join('')}
                ${lp ? `<p>💰 ${esc(lp.job ? i18n('Une famille de {job} ({place}, {y}) : {tot} F de recettes dans l’année, dont {pct} % pour se nourrir.', {job: lp.r.job, place: lp.r.place, y: String(lp.r.year), tot: nf(lp.r.total), pct: nf(lp.r.food_pct, 1)}) : i18n('Une famille ouvrière observée à l’époque ({job}, {place}, {y}) : {tot} F de recettes dans l’année, dont {pct} % pour se nourrir.', {job: lp.r.job, place: lp.r.place, y: String(lp.r.year), tot: nf(lp.r.total), pct: nf(lp.r.food_pct, 1)}))}
                    <span class="tr-ep-src">${link(lp.r.page, i18n('Cheysson et Toqué, budgets des monographies de Le Play (1890)'))}</span></p>` : ''}</div>
                ${D.goods.length ? `<div class="tr-ep-goods" data-px-goods>${D.goods.map(g => `<div class="tr-ep-good"><small>${g.ic} ${esc(i18n('{good}, le {unit}', {good: g.name, unit: g.unit === 'kg' ? 'kilo' : g.unit === 'L' ? i18n('litre') : i18n('pièce', {ctx: 'unite'})}))}</small><b>${esc(g.text)}</b>
                    ${g.euros != null ? `<small>${esc(i18n('{eur} d’aujourd’hui', {eur: eurText(g.euros)}))}</small>` : ''}${g.days != null ? `<small>${esc(g.days >= 1 ? i18n('{n} journées de travail', {n: nf(g.days, 1)}) : i18n('{n} % d’une journée de travail', {n: nf(g.days * 100)}))}</small>` : ''}
                    <small class="tr-ep-src">${g.y !== y ? esc(i18n('prix de {y}', {y: String(g.y)})) + ' · ' : ''}${g.url ? link(g.url, g.src) : esc(g.src)}</small></div>`).join('')}</div>`
                : T.empty(i18n('Aucun prix de marché connu pour {y} dans les données de l’app', {y: String(y)}), {hint: i18n('Les prix d’Allen et Unger pour Paris vont de 1431 à 1870 ; le prix du pain du Convertisseur d’autrefois, de 1600 à 2025.')})}
                ${D.lacks.length ? `<p class="tr-ep-src">${esc(i18n('Pas de prix connu à Paris pour {y} dans les données de l’app : {list}. Rien n’est inventé.', {y: String(y), list: D.lacks.join(', ')}))}</p>` : ''}
                <p class="tr-ep-src">${esc(i18n('« D’aujourd’hui » : le même calcul que le 🪙 Convertisseur d’autrefois — indice des prix de l’INSEE à partir de 1901, ordre de grandeur avant.'))} ${AF?.SOURCE_URL ? link(AF.SOURCE_URL, 'INSEE') : ''} · ${D.P?.url ? link(D.P.url, 'Allen-Unger (IISG)') : ''}</p>`;
            const name = `prix-des-choses-${y}.png`;
            T.actions(host, {exports: [{icon: '🖼', label: i18n('Le tableau (PNG)'), name, make: () => T.svgPng(prixSvg(T, D, who), 1080)}], media: kiosk() ? null : {title: i18n('Le prix des choses en {y}', {y: String(y)}), person: () => p?.id || 0, make: async () => ({blob: await T.svgPng(prixSvg(T, D, who), 1080), name})},
                print: {run: () => T.printNode(i18n('Le prix des choses en {y}', {y: String(y)}), out, '.tr-ep-goods{display:grid;grid-template-columns:1fr 1fr;gap:3mm}.tr-ep-good{border:1px solid #999;padding:2mm;display:grid}')}});
        };
        form.addEventListener('change', e => { if (e.target.name === 'who') form.elements.y.value = yearOf(tr.byId.get(Number(form.elements.who.value))); draw(); });
        host.addEventListener('click', e => { if (e.target.closest('[data-px-conv]')) ext.autrefois?.open?.({tab: 'argent', year: D?.y}); });
        form.elements.y.value = yearOf(p0); await draw();
    }
    F.push({key: 'prix-des-choses', group: 'decouvrir', icon: '🧺', title: 'Le prix des choses', desc: 'Pour une personne ou une année : ce que gagnait un journalier, ce que coûtaient le pain, le blé, le beurre ou le vin, et l’équivalent d’aujourd’hui. Chaque chiffre dit sa source.', render: renderPrix});
    related('prix-des-choses', [[i18n('💰 Le pouvoir d’achat d’autrefois'), relOpen('pouvoir-achat')]]);

    /* ═════════ 🗿 Le monument aux morts de la famille ═════════ */
    const WAR_RE = /mort pour la france|tu[ée]e? (à|a) l.ennemi|au combat|au front|blessures de guerre|disparu au front|mort au champ|champ d.honneur|bombardement|fusill[ée]|d[ée]port[ée]|mort en d[ée]portation|tu[ée]e? (à|a) la guerre/i;
    async function monumentData(T, tr) {
        const MA = await data('monde-autour.json');
        const wars = (MA?.events || []).filter(w => w.cat === 'guerre' && Number(w.level) === 1 && w.to > w.from && w.from >= 1789 && /^(france|europe|monde)$/i.test(w.scope || '')).sort((a, b) => (a.to - a.from) - (b.to - b.from));
        const warOf = (y, mpf) => wars.find(w => y >= w.from && y <= w.to + (mpf ? 3 : 0)) || null;
        const sure = [], maybe = [];
        tr.people.forEach(p => {
            if (p.living || (!p.dy && !p.mpf)) return; // seulement des personnes décédées
            const dev = (tr.evBy.get('p' + p.id) || []).filter(e => e.tag === 'DEAT' || e.tag === 'BURI'), cause = dev.map(e => [e.cause, e.what].filter(Boolean).join(' ')).find(t => WAR_RE.test(t)) || '';
            const war = p.dy ? warOf(p.dy, p.mpf) : null, age = p.by && p.dy ? p.dy - p.by : null;
            if (p.mpf || cause) sure.push({p, war, why: p.mpf ? i18n('« Mort pour la France », noté sur sa fiche') : i18n('Cause du décès notée : {c}', {c: cause}), mpf: !!p.mpf});
            else if (war && p.gender !== 'female' && age != null && age >= 17 && age <= 50 && /^(france)$/i.test(war.scope)) maybe.push({p, war, why: i18n('Mort à {n} ans pendant « {w} » : à vérifier (registres matricules, Mémoire des hommes)', {n: String(age), w: war.title})});
        });
        const key = x => (x.war ? x.war.from : 9999) * 10000 + (x.p.dy || 0);
        return {sure: sure.sort((a, b) => key(a) - key(b)), maybe: maybe.sort((a, b) => key(a) - key(b)), MA};
    }
    function steleSvg(T, tr, list, o) {
        const W = 900, groups = []; list.forEach(x => { const k = x.war ? `${x.war.from} – ${x.war.to}` : i18n('Autres guerres'); let g = groups.find(z => z.k === k); if (!g) groups.push(g = {k, l: []}); g.l.push(x); });
        let y = 330; const body = [];
        groups.forEach(g => { y += 30; body.push(`<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-size="34" font-weight="700" fill="#2b2b2b" letter-spacing="3">${esc(g.k)}</text><line x1="${W / 2 - 120}" y1="${y + 16}" x2="${W / 2 + 120}" y2="${y + 16}" stroke="#555" stroke-width="2"/>`); y += 30;
            g.l.forEach(x => { y += 44; const p = x.p, nm = `${(p.last || '').toUpperCase()} ${p.first || ''}`.trim() || T.name(p), sub = [p.dy, p.dplace ? T.place(tr, p.dplace) : ''].filter(Boolean).join(' · ');
                body.push(`<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-size="30" fill="#1f1f1f" letter-spacing="1">${esc(nm)}</text>${sub ? `<text x="${W / 2}" y="${y + 24}" text-anchor="middle" font-family="Georgia,serif" font-size="18" fill="#4a4a4a">${esc(sub)}</text>` : ''}`); y += 14; }); });
        if (!list.length) { y += 60; body.push(`<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-size="24" fill="#4a4a4a">${esc(i18n('Aucun nom pour l’instant'))}</text>`); }
        const H = Math.max(900, y + 170), top = 120;
        const leaf = (x, s) => [0, 1, 2, 3, 4].map(k => `<ellipse cx="${x + s * (12 + k * 16)}" cy="${302 - k * 9}" rx="10" ry="5" transform="rotate(${s * -30} ${x + s * (12 + k * 16)} ${302 - k * 9})" fill="#5d6b52"/>`).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + 40}" viewBox="0 0 ${W} ${H + 40}"><rect width="${W}" height="${H + 40}" fill="#f2f2ef"/>
<path d="M90 ${H} L90 ${top + 60} Q${W / 2} ${top - 70} ${W - 90} ${top + 60} L${W - 90} ${H} Z" fill="#d9d7d0" stroke="#4a4a4a" stroke-width="4"/>
<path d="M120 ${H - 30} L120 ${top + 80} Q${W / 2} ${top - 30} ${W - 120} ${top + 80} L${W - 120} ${H - 30} Z" fill="none" stroke="#8a877d" stroke-width="2"/>
<rect x="50" y="${H}" width="${W - 100}" height="34" fill="#c9c6bd" stroke="#4a4a4a" stroke-width="3"/>
<text x="${W / 2}" y="${top + 85}" text-anchor="middle" font-family="Georgia,serif" font-size="40" font-weight="700" fill="#262626" letter-spacing="6">${esc(o.title.toUpperCase())}</text>
<text x="${W / 2}" y="${top + 135}" text-anchor="middle" font-family="Georgia,serif" font-size="28" fill="#333" letter-spacing="4">${esc(o.sub.toUpperCase())}</text>
<g>${leaf(W / 2 - 14, -1)}${leaf(W / 2 + 14, 1)}<circle cx="${W / 2}" cy="304" r="6" fill="#5d6b52"/></g>${body.join('')}</svg>`;
    }
    async function renderMonument(host, T) {
        const tr = await T.tree(), D = await monumentData(T, tr), fam = T.start(tr)?.last || '';
        host.innerHTML = `<div class="tr-ep"><form class="tr-ep-form h-tr-noprint" data-mo-form><label>${i18n('L’inscription')}<input name="title" maxlength="30" value="${esc(i18n('À nos morts'))}"></label>
            <label>${i18n('En dessous')}<input name="sub" maxlength="40" value="${esc(fam ? i18n('Famille {name}', {name: fam}) : '')}"></label>
            ${D.maybe.length ? `<label class="checkbox-line"><input type="checkbox" name="maybe"> ${esc(i18n('Graver aussi les noms « à vérifier »'))}</label>` : ''}</form>
            <div class="tr-ep-stele"><div><img class="tr-ep-svg" data-mo-img alt="${esc(i18n('La stèle'))}"></div><div data-mo-list></div></div></div>`;
        const form = host.querySelector('[data-mo-form]'), img = host.querySelector('[data-mo-img]'), lst = host.querySelector('[data-mo-list]');
        const opts = () => ({title: form.elements.title.value.trim() || i18n('À nos morts'), sub: form.elements.sub.value.trim()});
        const chosen = () => (form.elements.maybe?.checked ? [...D.sure, ...D.maybe].sort((a, b) => ((a.war?.from || 9999) - (b.war?.from || 9999)) || ((a.p.dy || 0) - (b.p.dy || 0))) : D.sure);
        const item = x => `<li><b>${esc(T.name(x.p))}</b> <small class="h-tr-muted">${esc(T.life(x.p))}${x.p.dplace ? ' · ' + esc(T.place(tr, x.p.dplace)) : ''}</small><br><small>${esc(x.why)}</small>
            ${x.war ? `<br><span class="tr-ep-src">⚔️ ${esc(x.war.title)} (${x.war.from}–${x.war.to}) ${x.war.url ? link(x.war.url, x.war.src || 'Wikipédia') : ''}</span>` : ''}<br><button type="button" class="link-button h-tr-noprint" data-mo-open="${x.p.id}">${esc(i18n('Ouvrir la fiche'))}</button></li>`;
        const draw = () => {
            const svg = steleSvg(T, tr, chosen(), opts()); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
            lst.innerHTML = `<h3>${esc(i18n('Les noms gravés ({n})', {n: String(chosen().length)}))}</h3>${D.sure.length ? `<ul class="tr-ep-list" data-mo-sure>${D.sure.map(item).join('')}</ul>` : T.empty(i18n('Personne n’est noté « Mort pour la France » ni mort à la guerre dans l’arbre'), {icon: '🗿', hint: i18n('Sur la fiche d’un soldat : coche « Mort pour la France », ou écris la cause du décès (« tué à l’ennemi »…).')})}
                ${D.maybe.length ? `<h3>${esc(i18n('À vérifier ({n})', {n: String(D.maybe.length)}))}</h3><p class="tr-ep-src">${esc(i18n('Des hommes de l’arbre morts jeunes pendant une guerre : rien ne dit encore qu’ils sont morts au combat. Vérifie dans les registres matricules ou sur Mémoire des hommes, puis note-le sur la fiche.'))} ${link('https://www.memoiredeshommes.sga.defense.gouv.fr/', 'Mémoire des hommes')}</p><ul class="tr-ep-list" data-mo-maybe>${D.maybe.map(item).join('')}</ul>` : ''}
                <p class="tr-ep-src">${esc(i18n('Les conflits et leurs dates : 🌍 Le monde autour ({src}).', {src: D.MA?.credit || 'Wikipédia'}))}</p>`;
            const name = `monument-aux-morts${fam ? '-' + fold(fam).replace(/[^a-z0-9]+/g, '-') : ''}.png`;
            T.actions(host, {exports: [{icon: '🖼', label: i18n('La stèle (PNG)'), name, make: () => T.svgPng(steleSvg(T, tr, chosen(), opts()), 1800)}, {icon: '⤓', label: i18n('La stèle (SVG)'), name: name.replace(/png$/, 'svg'), make: () => steleSvg(T, tr, chosen(), opts()), media: false}],
                media: kiosk() ? null : true, print: {title: i18n('Aperçu, A4 ou A5, ⤓ PDF'), run: () => ext.tresorPrint(opts().title, '.pg{max-width:180mm;margin:8mm auto;text-align:center}.pg img{width:100%;max-height:260mm;object-fit:contain}', `<main class="pg"><img alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(steleSvg(T, tr, chosen(), opts()))}"></main>`)}});
        };
        form.addEventListener('input', draw); form.addEventListener('change', draw);
        host.addEventListener('click', e => { const b = e.target.closest('[data-mo-open]'); if (b) T.openPerson(Number(b.dataset.moOpen)); });
        draw();
    }
    F.push({key: 'monument-famille', group: 'memoire', icon: '🗿', title: 'Le monument aux morts de la famille', desc: 'Une stèle sobre avec les noms des membres de l’arbre morts pour la France ou à la guerre, rangés par conflit : à imprimer, en PDF ou en image.', render: renderMonument});
    related('monument-famille', [[i18n('🕯️ Allumer une bougie'), relOpen('bougie')]]);

    /* ═════════ 🛠️ Les métiers de la lignée ═════════ */
    const DOM_COLORS = {T: '#7aa64a', F: '#8a5a2b', M: '#6b7380', X: '#b3589a', C: '#a0522d', B: '#c08a3e', A: '#d4a017', E: '#3d7fb8', G: '#7d4b8a', S: '#2f6f4f', V: '#c0392b', '?': '#9aa0a6'};
    const domColor = (k, i) => DOM_COLORS[k] || `hsl(${(i * 53) % 360} 45% 50%)`;
    function tradeIndex(M) {
        const list = []; (M?.trades || []).forEach(t => [t.name, t.fem, ...(t.variants || []), t.key].filter(Boolean).forEach(w => list.push([fold(w), t]))); return list.sort((a, b) => b[0].length - a[0].length);
    }
    function classify(idx, occ) { const f = fold(occ); if (!f) return null; for (const [w, t] of idx) if (w.length > 2 && new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`).test(f)) return t; return null; }
    async function metiersData(T, tr, pid, side) {
        const M = await data('metiers-anciens.json'), idx = tradeIndex(M), p = tr.byId.get(pid); if (!p) return null;
        let anc = [{id: pid, gen: 0}];
        if (side === 'pat' || side === 'mat') { const root = side === 'pat' ? p.father : p.mother; if (root) anc.push({id: root, gen: 1}, ...T.ancestors(tr, root, 30).map(a => ({id: a.id, gen: a.gen + 1}))); }
        else anc.push(...T.ancestors(tr, pid, 30));
        const rows = [], counts = new Map();
        anc.forEach(a => { const q = tr.byId.get(a.id); if (!q) return;
            const occs = [...new Set([q.occ, ...(tr.evBy.get('p' + q.id) || []).filter(e => e.tag === 'OCCU').map(e => e.what)].map(x => String(x || '').trim()).filter(Boolean).map(x => x.charAt(0).toLowerCase() + x.slice(1)))];
            occs.forEach(o => { const t = classify(idx, o), dom = t?.domain || '?'; rows.push({gen: a.gen, q, occ: o, trade: t, dom}); const c = counts.get(dom) || {n: 0, people: new Set()}; c.n++; c.people.add(q.id); counts.set(dom, c); }); });
        const doms = M?.domains || {};
        return {p, rows, counts: [...counts].map(([k, c], i) => ({k, n: c.n, people: c.people.size, icon: doms[k]?.icon || '❔', label: doms[k]?.label || i18n('Autres métiers'), color: domColor(k, i)})).sort((a, b) => b.n - a.n), anc: anc.length, M};
    }
    function metiersSvg(T, D) {
        const gens = [...new Set(D.rows.map(r => r.gen))].sort((a, b) => a - b), W = 1200, rowH = 74, H = 170 + gens.length * rowH + 60 + D.counts.length * 30, col = Object.fromEntries(D.counts.map(c => [c.k, c.color]));
        let y = 150; const body = [];
        gens.forEach(g => { const l = D.rows.filter(r => r.gen === g); body.push(`<text x="40" y="${y + 30}" font-family="Georgia,serif" font-size="22" font-weight="700" fill="#222">${esc(genName(g))}</text>`); let x = 260;
            l.forEach(r => { const t = `${r.occ} (${r.q.first || ''})`, w = Math.min(420, 16 + t.length * 11); if (x + w > W - 30) return; body.push(`<rect x="${x}" y="${y + 8}" width="${w}" height="34" fill="${col[r.dom] || '#999'}" fill-opacity=".22" stroke="${col[r.dom] || '#999'}" stroke-width="2"/><text x="${x + 8}" y="${y + 31}" font-family="Georgia,serif" font-size="18" fill="#111">${esc(t)}</text>`); x += w + 10; });
            y += rowH; });
        y += 20; D.counts.forEach(c => { body.push(`<rect x="40" y="${y}" width="18" height="18" fill="${c.color}"/><text x="68" y="${y + 15}" font-family="Georgia,serif" font-size="18" fill="#222">${esc(`${c.label} : ${c.n}`)}</text>`); y += 30; });
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fbfaf6"/><text x="40" y="80" font-family="Georgia,serif" font-size="44" font-weight="800" fill="#111">${esc(i18n('Les métiers de la lignée de {name}', {name: T.name(D.p)}))}</text>${body.join('')}</svg>`;
    }
    let genName = g => String(g);
    async function renderMetiers(host, T) {
        genName = g => (g === 0 ? i18n('Lui ou elle') : g === 1 ? i18n('Les parents') : g === 2 ? i18n('Les grands-parents') : i18n('Génération {n}', {n: String(g + 1)}));
        const tr = await T.tree(), st = T.start(tr), p0 = st && T.ancestors(tr, st.id, 3).length ? st : tr.people.find(p => p.father || p.mother) || st;
        host.innerHTML = `<div class="tr-ep"><form class="tr-ep-form h-tr-noprint" data-mt-form><div class="tr-ep-who"><span class="pk-lab">${i18n('La lignée de')}</span>${T.personField('who', p0?.id)}</div>
            <label>${i18n('Le côté')}<select name="side"><option value="all">${i18n('tous les ancêtres')}</option><option value="pat">${i18n('côté du père')}</option><option value="mat">${i18n('côté de la mère')}</option></select></label></form><div data-mt-out></div></div>`;
        const form = host.querySelector('[data-mt-form]'), out = host.querySelector('[data-mt-out]'); let D = null;
        const draw = async () => {
            D = await metiersData(T, tr, Number(form.elements.who.value), form.elements.side.value); if (!host.isConnected) return;
            if (!D || !D.rows.length) { out.innerHTML = T.empty(i18n('Aucun métier noté chez ces ancêtres'), {icon: '🛠️', hint: i18n('Le métier se note sur la fiche (Identité → « Métier / activité ») ou par un événement « Profession ».')}); T.actions(host, {}); return; }
            const max = Math.max(...D.counts.map(c => c.n)), gens = [...new Set(D.rows.map(r => r.gen))].sort((a, b) => a - b), col = Object.fromEntries(D.counts.map(c => [c.k, c.color]));
            out.innerHTML = `<div class="tr-ep-note"><p class="h-tr-big">🛠️ ${esc(i18n('{n} métiers notés chez {m} personnes', {n: String(D.rows.length), m: String(new Set(D.rows.map(r => r.q.id)).size)}))}</p>
                <div class="tr-ep-bars" data-mt-bars>${D.counts.map(c => `<div><span>${esc(`${c.icon} ${c.label}`)}</span><i style="width:${Math.max(4, c.n / max * 100)}%;background:${c.color}"></i><b>${c.n}</b></div>`).join('')}</div>
                <p class="tr-ep-src">${esc(i18n('Familles de métiers : {src}.', {src: D.M?.title || i18n('Dictionnaire des métiers anciens')}))} ${(D.M?.sources || []).slice(0, 2).map(([l, u]) => link(u, l.split(',')[0])).join(' · ')}</p></div>
                <div class="tr-ep-gens" data-mt-gens>${gens.map(g => `<div class="tr-ep-gen"><b>${esc(genName(g))}</b><div class="tr-ep-chips">${D.rows.filter(r => r.gen === g).map(r => `<button type="button" class="tr-ep-chip" data-mt-trade="${esc(r.trade ? r.trade.key : r.occ)}" data-mt-key="${r.trade ? 1 : 0}" title="${esc(i18n('La fiche du métier'))}"><i style="background:${col[r.dom]}"></i>${esc(r.occ)} <small>${esc(T.name(r.q))}</small></button>`).join('')}</div></div>`).join('')}</div>`;
            const name = `metiers-${fold(T.name(D.p)).replace(/[^a-z0-9]+/g, '-')}.png`;
            T.actions(host, {exports: [{icon: '🖼', label: i18n('La frise (PNG)'), name, make: () => T.svgPng(metiersSvg(T, D), 1600)}, {icon: '⤓', label: i18n('La frise (SVG)'), name: name.replace(/png$/, 'svg'), make: () => metiersSvg(T, D), media: false}],
                media: kiosk() ? null : true, print: {run: () => T.printNode(i18n('Les métiers de la lignée de {name}', {name: T.name(D.p)}), out, '.tr-ep-gen{display:grid;grid-template-columns:40mm 1fr;border-bottom:1px solid #ccc;padding:2mm 0}.tr-ep-chip{display:inline-block;margin:0 2mm 1mm 0}.tr-ep-bars div{display:grid;grid-template-columns:60mm 1fr 10mm}.tr-ep-bars i{display:block;height:3mm}')}});
        };
        form.addEventListener('change', draw);
        host.addEventListener('click', e => { const b = e.target.closest('[data-mt-trade]'); if (!b) return; if (!ext.oldTrade?.open) return T.toast(i18n('La fiche des métiers anciens n’est pas disponible ici.'), 'error'); ext.oldTrade.open(b.dataset.mtTrade, b.dataset.mtKey === '1' ? {key: b.dataset.mtTrade} : {}); });
        await draw();
    }
    F.push({key: 'metiers-lignee', group: 'decouvrir', icon: '🛠️', title: 'Les métiers de la lignée', desc: 'Génération après génération, les métiers des ancêtres rangés par famille (la terre, le bois, le fer, le tissu…), combien de fois, et la fiche de chaque métier.', render: renderMetiers});

    /* ═════════ 🧳 Le carnet de route des migrations ═════════ */
    const placeOfLife = (tr, q) => geo(tr, q.bplace) || (() => { const e = (tr.evBy.get('p' + q.id) || []).find(x => x.place && geo(tr, x.place)); return e ? geo(tr, e.place) : null; })() || geo(tr, (tr.fams.get(q.id) || []).find(f => geo(tr, f.mplace))?.mplace) || geo(tr, q.dplace);
    function routeLine(T, tr, pid, mode) {
        const chain = []; let cur = tr.byId.get(pid);
        if (mode === 'long') { // la lignée qui a le plus voyagé : la plus longue suite de kilomètres, de parent en enfant
            const memo = new Map(), best = (q, depth = 0) => { if (!q || depth > 40) return {d: 0, path: [q]}; if (memo.has(q.id)) return memo.get(q.id); const here = placeOfLife(tr, q); let r = {d: 0, path: [q]};
                [q.father, q.mother].map(x => tr.byId.get(x)).filter(Boolean).forEach(par => { const b = best(par, depth + 1), pp = placeOfLife(tr, par), add = here && pp ? km(pp, here) : 0; if (b.d + add > r.d || (r.path.length === 1 && b.path.length)) r = {d: b.d + add, path: [...b.path, q]}; });
                memo.set(q.id, r); return r; };
            return best(cur).path.filter(Boolean);
        }
        while (cur && chain.length < 40) { chain.unshift(cur); cur = tr.byId.get(mode === 'mat' ? cur.mother : cur.father); }
        return chain;
    }
    function routeSteps(T, tr, pid, mode) {
        const steps = []; routeLine(T, tr, pid, mode).forEach((q, k, all) => { const g = placeOfLife(tr, q); if (!g) return; const prev = steps.at(-1);
            steps.push({q, g, gen: all.length - 1 - k, km: prev ? km(prev.g, g) : 0, same: prev && prev.g.name === g.name}); });
        return steps;
    }
    function miniMap(steps, W = 520, H = 360) {
        if (!steps.length) return '';
        const la = steps.map(s => s.g.lat), lo = steps.map(s => s.g.lng), pad = 0.15;
        let a0 = Math.min(...la), a1 = Math.max(...la), o0 = Math.min(...lo), o1 = Math.max(...lo); const da = Math.max(0.2, a1 - a0), dLo = Math.max(0.2, o1 - o0);
        a0 -= da * pad; a1 += da * pad; o0 -= dLo * pad; o1 += dLo * pad; const kx = Math.cos((a0 + a1) / 2 * Math.PI / 180), sx = (W - 40) / ((o1 - o0) * kx), sy = (H - 40) / (a1 - a0), s = Math.min(sx, sy);
        const P = g => [20 + ((g.lng - o0) * kx * s) + ((W - 40) - (o1 - o0) * kx * s) / 2, 20 + (a1 - g.lat) * s + ((H - 40) - (a1 - a0) * s) / 2];
        const pts = steps.map(st => P(st.g)), grid = [];
        for (let k = 1; k < 4; k++) grid.push(`<line x1="${W * k / 4}" y1="0" x2="${W * k / 4}" y2="${H}" stroke="#c9cdbb"/><line x1="0" y1="${H * k / 4}" x2="${W}" y2="${H * k / 4}" stroke="#c9cdbb"/>`);
        const seen = new Set();
        return `<svg xmlns="http://www.w3.org/2000/svg" class="tr-ep-map" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#eef0e6"/>${grid.join('')}<polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#8a3b1e" stroke-width="3" stroke-dasharray="8 6"/>
            ${pts.map((p, k) => { const nm = steps[k].g.name, lab = !seen.has(nm); seen.add(nm); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="11" fill="#fff" stroke="#111" stroke-width="2"/><text x="${p[0].toFixed(1)}" y="${(p[1] + 5).toFixed(1)}" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#111">${k + 1}</text>${lab ? `<text x="${(p[0] + 15).toFixed(1)}" y="${(p[1] - 10).toFixed(1)}" font-family="Georgia,serif" font-size="14" fill="#231d12">${esc(nm)}</text>` : ''}`; }).join('')}</svg>`;
    }
    const MODES = [['pat', 'de père en père'], ['mat', 'de mère en mère'], ['long', 'la lignée qui a le plus voyagé']];
    function stepText(T, tr, s) {
        const q = s.q, v = {name: T.name(q), when: q.by ? T.on(q.bd, q.by) : '', where: s.g.name};
        return q.bplace && s.g.id === q.bplace ? T.g(q, '{name} naît {when} à {where}.', '{name} naît {when} à {where}.', v) : T.g(q, '{name} vit à {where}.', '{name} vit à {where}.', v);
    }
    function carnetSvg(T, tr, steps, title) {
        const W = 1100, map = miniMap(steps, 1000, 640).replace('class="tr-ep-map" ', ''), top = 140; let y = top + 680; const body = [];
        steps.forEach((s, k) => { y += 10; body.push(`<text x="60" y="${y += 34}" font-family="Georgia,serif" font-size="28" font-weight="700" fill="#231d12">${esc(`${i18n('Étape {n}', {n: String(k + 1)})} — ${s.q.by || '?'} — ${s.g.name}`)}</text>`);
            wrap(`${stepText(T, tr, s)} ${k ? (s.same ? i18n('Même lieu que l’étape d’avant.') : i18n('{km} depuis l’étape d’avant.', {km: fmtKm(s.km)})) : i18n('Le départ du voyage.')}`, 80).forEach(l => body.push(`<text x="60" y="${y += 30}" font-family="Georgia,serif" font-size="22" fill="#231d12">${esc(l)}</text>`)); });
        const total = steps.reduce((n, s) => n + s.km, 0), H = y + 110;
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#f7f1e1"/><rect x="20" y="20" width="${W - 40}" height="${H - 40}" fill="none" stroke="#111" stroke-width="3" stroke-dasharray="14 8"/>
<text x="60" y="95" font-family="Georgia,serif" font-size="46" font-weight="800" fill="#231d12">${esc(title)}</text><g transform="translate(50 ${top})">${map.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>${body.join('')}
<text x="60" y="${H - 50}" font-family="Georgia,serif" font-size="24" fill="#231d12">${esc(i18n('{n} étapes, {km} à vol d’oiseau.', {n: String(steps.length), km: fmtKm(total)}))}</text></svg>`;
    }
    async function renderCarnet(host, T) {
        const tr = await T.tree(), st = T.start(tr);
        host.innerHTML = `<div class="tr-ep"><form class="tr-ep-form h-tr-noprint" data-cr-form><div class="tr-ep-who"><span class="pk-lab">${i18n('Le voyage jusqu’à')}</span>${T.personField('who', st?.id)}</div>
            <label>${i18n('La lignée')}<select name="mode">${MODES.map(([v, l]) => `<option value="${v}">${esc(i18n(l))}</option>`).join('')}</select></label></form><div data-cr-out></div></div>`;
        const form = host.querySelector('[data-cr-form]'), out = host.querySelector('[data-cr-out]'); let steps = [];
        const title = () => { const p = tr.byId.get(Number(form.elements.who.value)); return i18n('Le carnet de route de la famille {name}', {name: p?.last || T.name(p)}); };
        const draw = () => {
            steps = routeSteps(T, tr, Number(form.elements.who.value), form.elements.mode.value);
            if (steps.length < 2) { out.innerHTML = T.empty(i18n('Il faut au moins deux générations avec un lieu placé sur la carte'), {icon: '🧳', hint: i18n('Essaie une autre lignée, ou place les villages sur la carte (latitude et longitude).')}); T.actions(host, {}); return; }
            const total = steps.reduce((n, s) => n + s.km, 0), far = steps.reduce((a, s) => (s.km > a.km ? s : a), steps[0]);
            out.innerHTML = `<article class="tr-ep-carnet" data-cr-book><h3>🧳 ${esc(title())}</h3><p><b>${esc(i18n('{n} étapes, {km} à vol d’oiseau.', {n: String(steps.length), km: fmtKm(total)}))}</b>${far.km ? ' ' + esc(i18n('Le plus grand saut : {km}, jusqu’à {place}.', {km: fmtKm(far.km), place: far.g.name})) : ''}</p>
                ${miniMap(steps)}<ol class="tr-ep-steps" data-cr-steps>${steps.map((s, k) => `<li><b>${esc(i18n('Étape {n}', {n: String(k + 1)}))} — ${esc(String(s.q.by || '?'))} — ${esc(s.g.name)}</b><br>${esc(stepText(T, tr, s))} <small>${esc(k ? (s.same ? i18n('Même lieu que l’étape d’avant.') : i18n('{km} depuis l’étape d’avant.', {km: fmtKm(s.km)})) : i18n('Le départ du voyage.'))}</small>
                    <br><button type="button" class="link-button h-tr-noprint" data-cr-open="${s.q.id}">${esc(i18n('Ouvrir la fiche'))}</button></li>`).join('')}</ol>
                <p class="tr-ep-src">${esc(i18n('Distances à vol d’oiseau entre les lieux de l’arbre (latitude et longitude des fiches de lieux), le même calcul que « 🌍 Le tour du monde des ancêtres ».'))}</p></article>`;
            const name = 'carnet-de-route.png';
            T.actions(host, {exports: [{icon: '🖼', label: i18n('Le carnet (PNG)'), name, make: () => T.svgPng(carnetSvg(T, tr, steps, title()), 1100)}, {icon: '⤓', label: i18n('Le carnet (SVG)'), name: 'carnet-de-route.svg', make: () => carnetSvg(T, tr, steps, title()), media: false}],
                media: kiosk() ? null : true, print: {run: () => T.printNode(title(), out.querySelector('[data-cr-book]'), '.tr-ep-map{width:120mm;height:auto;border:1px solid #333}.tr-ep-steps{list-style:none;padding:0}.tr-ep-steps li{border-left:1mm dashed #8a6b3a;padding-left:3mm;margin-bottom:3mm}')},
                more: [{label: i18n('🗺 Voir sur la carte'), attrs: 'data-cr-map', run: () => { const s = A().state, g = steps[0].g; if (!s || !A().setModule) return; s.mapCenter = {lat: g.lat, lon: g.lng}; s.mapZoom = 7; s.mapTag = 'all'; s.mapDisplay = 'markers'; s.mapKeepCenter = true; A().setModule('carte'); }}]});
        };
        form.addEventListener('change', draw);
        host.addEventListener('click', e => { const b = e.target.closest('[data-cr-open]'); if (b) T.openPerson(Number(b.dataset.crOpen)); });
        draw();
    }
    F.push({key: 'carnet-route', group: 'lieux', icon: '🧳', title: 'Le carnet de route des migrations', desc: 'Le voyage de la famille de village en village, génération après génération : chaque étape, sa date, les kilomètres, une mini-carte — un carnet à imprimer ou à garder en image.', render: renderCarnet});
    related('carnet-route', [[i18n('🎞️ Le film des migrations'), relOpen('film-migrations')], [i18n('🌍 Le tour du monde des ancêtres'), relOpen('tour-du-monde')]]);

    ext.tresorEpoque = {lifeEvents, uneParts, prixData, prixSvg, monumentData, steleSvg, metiersData, metiersSvg, routeSteps, carnetSvg, wxCardSvg};
})();
