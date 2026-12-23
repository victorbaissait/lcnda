/* LCNDA — 🧭 La projection des cartes des diagrammes, choisie dans « ⚙️ Personnaliser » (toutes les cartes géographiques de
 * Graphiques → Cartes : carte colorée, migrations, ronds, points, hexagones, cartogramme, carte qui raconte, patronymes, ADN,
 * métiers, lignées, mariages, frontières, anamorphoses…).
 *  · 123 projections rangées en 5 groupes (Monde, Pays et régions, Globe et vues, Historiques, ✨ Surprenantes), chacune avec une phrase simple :
 *    ce qu'elle garde juste (surfaces, angles, distances…) et quand la prendre. Les calculs (aller et retour, coupure à la ligne
 *    opposée au centre, face cachée du globe) sont dans heritage-diagram-cartes.js (makeProj, fitProj, projOf) ;
 *  · le centre de la carte : automatique (le milieu du cadrage), sur un lieu (« Tulle », « Tulle 45.27, 1.77 », un lieu de
 *    l'arbre déjà placé), ou des valeurs (longitude, latitude) ; la rotation des vues de globe ;
 *  · ✨ Surprenantes (maquette docs/design/projections-fleuves.html) : Spilhaus (Adams), Fuller, Waterman, Goode, Berghaus, Peirce,
 *    Bertin 1953, Nicolosi, Lee — calculées par d3 (assets/vendor/d3-geo), chargé seulement quand on en choisit une ;
 *  · ⬆ Nord en haut / ⬇ Sud en haut (o.projSouth) pour toutes : la carte tournée de 180°, les textes droits, une rose des vents ;
 *  · gardé DANS le diagramme (spec.o.proj, projCentre, projLon, projLat, projPlace, projRot, projSouth) : chaque diagramme a la sienne.
 *    « Automatique » = comme avant (rien ne change pour les diagrammes déjà faits).
 * La carte en grille (tilegrid) n'a pas de projection : ses carrés sont abstraits. Les anamorphoses partent des formes projetées :
 * elles suivent la projection choisie. Mode consultation : le panneau se lit, rien ne se change.
 *  · 🔤 chercher une projection par son nom, même ancien (« Sanson-Flamsteed » → la sinusoïdale ; G.projFind) ;
 *  · 🌐 Fuseaux pour fabriquer un globe : la planche des 12 fuseaux à imprimer (fuseaux()), comme celle du dé (planche()).
 * Test : tests/test-diagramme-projections.js, tests/test-projections-encore.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP;
    const R = () => ext.diagramRender;
    const GC = () => ext.diagramCartes;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const NO_PROJ = new Set(['tilegrid', 'azimuthal', 'globe']); // la carte en grille : des carrés abstraits, sans fond ni projection ; le monde vu de mon village et le globe : leur projection est la leur (heritage-diagram-plus40b.js)
    const isGeo = s => R()?.KINDS?.[s?.kind]?.group === 'Cartes' && !NO_PROJ.has(s?.kind) && !!GC()?.PROJS;
    const KEYS = ['proj', 'projCentre', 'projLon', 'projLat', 'projPlace', 'projRot', 'projSouth', 'projPts', 'projThree', 'projTilt', 'projAlt', 'projZoom', 'projRoute', 'projWidth', 'projTo', 'projMix', 'projShape', 'projVar', 'projWagner', 'projSheet'];
    const fmt = v => (Math.round(v * 100) / 100).toLocaleString('fr-FR');
    const numOf = v => { if (v === '' || v == null) return NaN; const x = Number(String(v).replace(',', '.').trim()); return Number.isFinite(x) ? x : NaN; };

    function html(s) {
        const o = s.o || {}, G = GC(), ro = kiosk() ? ' disabled' : '';
        const cur = G.PROJS.find(p => p[0] === o.proj), mode = ['place', 'values'].includes(o.projCentre) ? o.projCentre : '';
        const opt = (v, l, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(l)}</option>`;
        const menu = G.projChoices().map(([g, ch]) => `<optgroup label="${esc(g)}">${ch.map(([k, l]) => opt(k, l, (cur ? cur[0] : '') === k)).join('')}</optgroup>`).join('');
        const hint = cur ? i18n(cur[3]) : i18n('Automatique : Equal Earth pour le monde, Lambert pour un pays, une région ou l’Europe (comme avant).');
        const hintHtml = cur && G.projHintHtml ? G.projHintHtml(cur[0]) : `<small class="ui-hint">${esc(hint)}</small>`;
        const south = G.isSouth ? G.isSouth(o) : !!o.projSouth;
        const comp = cur && cur[0] === 'usa'; // 🇺🇸 trois cartes en une : ni rotation ni Sud en haut
        const segBtn = (v, on, label) => `<button type="button" data-prj-south="${v}" aria-pressed="${on}"${on ? ' class="is-active"' : ''}${ro || (comp ? ' disabled' : '')}>${esc(i18n(label))}</button>`;
        const orient = `<div class="h-dgp-row h-prj-orient"><span>${esc(i18n('Orientation'))}</span><span class="segmented" role="group" aria-label="${esc(i18n('Orientation'))}">${segBtn('', !south, '⬆ Nord en haut')}${segBtn('1', south, '⬇ Sud en haut')}</span></div>
            <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n(south ? 'un autre regard sur le monde, comme certaines cartes anciennes' : 'la carte comme on a l’habitude de la lire'))} · <b class="h-prj-ko">✗</b> ${esc(i18n(south ? 'déroutant au premier coup d’œil ; les textes restent droits' : 'une habitude, pas une vérité : la Terre n’a pas de haut'))}</p>`;
        const fixed = cur && (cur[0] === 'lambert93' || comp), globe = cur && G.GLOBE.has(cur[0]);
        const lon = numOf(o.projLon), lat = numOf(o.projLat), rot = numOf(o.projRot);
        const at = Number.isFinite(lon) && Number.isFinite(lat) ? i18n('Centre : {place}{lat} N, {lon} E', {place: o.projPlace ? `${o.projPlace} · ` : '', lat: fmt(lat), lon: fmt(lon)}) : '';
        return `<div class="h-prj" data-prj>
            <label class="h-dgp-row"><span>${esc(i18n('Projection'))}</span><select data-prj-proj data-i18n-off${ro}>${menu}</select></label>
            ${G.projFind ? `<div class="h-dgp-row h-prj-find"><input type="search" data-prj-find maxlength="60" autocomplete="off"${ro} placeholder="${esc(i18n('🔤 Chercher, même par un ancien nom : Sanson-Flamsteed, carte plate…'))}" aria-label="${esc(i18n('Chercher une projection, même par son ancien nom'))}"></div>
            <div class="h-prj-found" data-prj-found role="status" aria-live="polite"></div>` : ''}
            <div data-prj-hint>${hintHtml}</div>
            ${orient}
            ${fixed ? '' : `<label class="h-dgp-row"><span>${esc(i18n('Centre de la carte'))}</span><select data-prj-centre${ro}>${[['', 'Automatique (le milieu du cadrage)'], ['place', 'Sur un lieu'], ['values', 'Des valeurs (longitude, latitude)']].map(([k, l]) => opt(k, i18n(l), mode === k)).join('')}</select></label>`}
            ${!fixed && mode === 'place' ? `<div class="h-dgp-row h-prj-place"><input type="text" data-prj-place maxlength="80" value="${esc(o.projPlace || '')}" placeholder="${esc(i18n('Un lieu : Tulle, ou Tulle 45.27, 1.77'))}" aria-label="${esc(i18n('Lieu au centre de la carte'))}"${ro}><button type="button" class="button small secondary" data-prj-go${ro}>${esc(i18n('Centrer ici'))}</button></div>
                <p class="ui-hint" data-prj-msg>${esc(at)}</p>` : ''}
            ${!fixed && mode === 'values' ? `<div class="h-dgp-row h-prj-xy"><label><span>${esc(i18n('Longitude'))}</span><input type="number" min="-180" max="180" step="0.01" inputmode="decimal" data-prj-lon value="${Number.isFinite(lon) ? esc(lon) : ''}" placeholder="2.35"${ro}></label><label><span>${esc(i18n('Latitude'))}</span><input type="number" min="-90" max="90" step="0.01" inputmode="decimal" data-prj-lat value="${Number.isFinite(lat) ? esc(lat) : ''}" placeholder="48.85"${ro}></label></div>
                <p class="ui-hint">${esc(i18n('En degrés : longitude de -180 (ouest) à 180 (est), latitude de -90 (sud) à 90 (nord).'))}</p>` : ''}
            ${cur ? extraHtml(cur[0], o, ro, mode) : ''}
            ${cur && G.MORPH?.has(cur[0]) ? morphHtml(cur[0], o, ro) : ''}
            ${globe ? `<label class="h-dgp-row"><span>${esc(i18n('Rotation du globe'))}</span><span class="h-fdc-op"><input type="range" min="-180" max="180" step="5" data-prj-rot value="${Number.isFinite(rot) ? rot : 0}"${ro}><output>${Number.isFinite(rot) ? rot : 0}°</output></span></label>` : ''}
            ${ext.carteOutils ? ext.carteOutils.html(o, ro) : ''}
            ${ext.villesCarte && !ro ? `<p><button type="button" class="button small secondary" data-prj-villes>🏙 ${esc(i18n('Villes affichées…'))}</button> <small class="ui-hint">${esc(i18n(ext.villesCarte.active(o.mapCities) ? 'des villes sont écrites sur cette carte' : 'aucune ville écrite pour l’instant'))}</small></p>` : ''}
            ${KEYS.some(k => o[k] !== undefined && o[k] !== '') && !ro ? `<p><button type="button" class="link-button" data-prj-reset>${esc(i18n('↺ Projection automatique'))}</button></p>` : ''}
        </div>`;
    }
    /* ✨ les réglages en plus de quelques projections surprenantes : les lieux (équidistante à deux points, Chamberlin à trois),
     *    la vue de satellite (altitude, pente, cap), le grossissement du village ; le centre : « Centre de la carte » → Sur un lieu */
    const ALTS = [[500, '500 km (très bas)'], [1500, '1 500 km'], [2500, '2 500 km'], [6000, '6 000 km'], [20000, '20 000 km (très haut)']];
    const ptsOf = o => (Array.isArray(o.projPts) ? o.projPts : []).slice(0, 3);
    function extraHtml(k, o, ro, mode) {
        const needCtr = ['village', 'satellite', 'loximuthal', 'planet', 'retro', 'airy', 'complexlog', 'roussilhe', 'geostat', 'schoolconic', 'imw'].includes(k) && mode !== 'place' && mode !== 'values'
            ? `<p class="ui-hint">${esc(i18n('Choisis le lieu au centre : « Centre de la carte » → « Sur un lieu ».'))}</p>` : '';
        if (k === 'twopoint' || k === 'trimetric' || k === 'twopointaz') { // 📐 la trimétrique : toujours trois lieux ; 📍 l'azimutale : toujours deux
            const tri = k === 'trimetric', az = k === 'twopointaz', P = ptsOf(o), n = tri || (o.projThree && !az) ? 3 : 2;
            const row = i => `<div class="h-dgp-row h-prj-place"><input type="text" data-prj-pt="${i}" maxlength="80" value="${esc(P[i]?.name || '')}" placeholder="${esc(i18n(i === 0 ? 'Premier lieu : Tulle' : i === 1 ? 'Deuxième lieu : Montréal' : 'Troisième lieu : Alger'))}" aria-label="${esc(i18n('Lieu n° {n}', {n: String(i + 1)}))}"${ro}><button type="button" class="button small secondary" data-prj-ptgo="${i}"${ro}>${esc(i18n('Prendre ce lieu'))}</button></div>`;
            return `<fieldset class="h-prj-extra"><legend>${esc(i18n('Les lieux'))}</legend>${Array.from({length: n}, (_, i) => row(i)).join('')}
                ${tri ? `<p class="ui-hint">${esc(i18n('Choisis 3 lieux de ta famille : la carte se cadre sur la région qu’ils entourent.'))}</p>` : az ? '' : `<label class="checkbox-line"><input type="checkbox" data-prj-three${o.projThree ? ' checked' : ''}${ro}> ${esc(i18n('À trois lieux (Chamberlin)'))}</label>`}
                ${az ? `<p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('les directions justes depuis les deux lieux (le village de naissance et celui de décès, par exemple)'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('seulement la moitié du monde autour d’eux'))}</p>`
                    : `<p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n(o.projThree ? 'les distances à peu près justes depuis trois lieux' : 'les distances justes depuis les deux lieux'))} · <b class="h-prj-ko">✗</b> ${esc(i18n(o.projThree ? 'plus aucune distance tout à fait exacte' : 'un seul trajet à la fois'))}</p>`}
                <p><button type="button" class="button small secondary" data-prj-fam${ro}>👪 ${esc(i18n('Mes lieux : la première naissance et le lieu le plus loin'))}</button></p>
                <p class="ui-hint" data-prj-ptmsg role="status"></p></fieldset>`;
        }
        if (k === 'satellite') {
            const alt = Number(o.projAlt) || 2500, tilt = Number.isFinite(numOf(o.projTilt)) ? numOf(o.projTilt) : 25, rot = Number.isFinite(numOf(o.projRot)) ? numOf(o.projRot) : 0;
            return `${needCtr}<fieldset class="h-prj-extra"><legend>${esc(i18n('La vue'))}</legend>
                <label class="h-dgp-row"><span>${esc(i18n('Altitude'))}</span><select data-prj-alt${ro}>${ALTS.map(([v, l]) => `<option value="${v}"${v === alt ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                <label class="h-dgp-row"><span>${esc(i18n('Pente de la vue'))}</span><span class="h-fdc-op"><input type="range" min="0" max="60" step="5" data-prj-tilt value="${tilt}"${ro}><output>${tilt}°</output></span></label>
                <label class="h-dgp-row"><span>${esc(i18n('Direction regardée (cap)'))}</span><span class="h-fdc-op"><input type="range" min="-180" max="180" step="5" data-prj-rot value="${rot}"${ro}><output>${rot}°</output></span></label>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('plus bas et plus penché : comme depuis un hublot'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('on voit moins de pays ; la pente est réduite si le satellite est très bas'))}</p></fieldset>`;
        }
        if (k === 'village') {
            const z = Number.isFinite(numOf(o.projZoom)) ? numOf(o.projZoom) : 30;
            return `${needCtr}<label class="h-dgp-row"><span>${esc(i18n('Grossissement du centre'))}</span><span class="h-fdc-op"><input type="range" min="5" max="200" step="5" data-prj-zoom value="${z}"${ro}><output>× ${z}</output></span></label>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('fort : les hameaux autour du village se lisent'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('le reste du monde devient un mince anneau'))}</p>`;
        }
        if (k === 'qsc' || k === 'rhealpix') return `<p><button type="button" class="button small secondary" data-prj-planche="${k}"${ro}>🖨 ${esc(i18n('Planche à découper', {ctx: 'papier'}))}</button></p>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n(k === 'qsc' ? 'le dé à surfaces justes, à imprimer, découper, plier et coller' : 'six carrés seulement, plus simples à découper'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('il faut des ciseaux et de la colle'))}</p>`;
        if (k === 'geostat') return `${needCtr}<p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('le satellite est à 35 786 km au-dessus de l’équateur, à la longitude du centre choisi'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('les pôles et l’autre moitié de la Terre restent cachés'))}</p>`;
        if (k === 'imw') { const sh = String(o.projSheet || '').slice(0, 8);
            return `${needCtr}<fieldset class="h-prj-extra"><legend>${esc(i18n('La feuille'))}</legend>
                <label class="h-dgp-row"><span>${esc(i18n('Feuille (par exemple NL-31)'))}</span><input type="text" data-prj-sheet maxlength="6" value="${esc(sh)}" placeholder="NL-31" autocomplete="off"${ro}></label>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('vide : la feuille qui contient le centre de la carte'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('N ou S, une lettre de A à V (4° de latitude), puis un fuseau de 1 à 60 (6° de longitude)'))}</p></fieldset>`; }
        const G = GC(), V = G.PROJ_VARS?.[k];
        if (V) { const cur = V.find(v => v[0] === String(o.projVar)) || V[0];
            return `<fieldset class="h-prj-extra"><legend>${esc(i18n('Variante'))}</legend>${V.map(([v, l, a, b]) => `<label class="checkbox-line"><input type="radio" name="prj-var" data-prj-var value="${esc(v)}"${v === cur[0] ? ' checked' : ''}${ro}> <b>${esc(i18n(l))}</b></label><p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n(a))} · <b class="h-prj-ko">✗</b> ${esc(i18n(b))}</p>`).join('')}</fieldset>`; }
        if (k === 'wagner') { const w = o.projWagner && typeof o.projWagner === 'object' ? o.projWagner : {};
            return `<fieldset class="h-prj-extra"><legend>🎛 ${esc(i18n('Ta projection'))}</legend>${(G.WAGNER_PARAMS || []).map(([key, l, mn, mx, st, d]) => { const v = Number.isFinite(numOf(w[key])) ? numOf(w[key]) : d;
                return `<label class="h-dgp-row"><span>${esc(i18n(l))}</span><span class="h-fdc-op"><input type="range" min="${mn}" max="${mx}" step="${st}" data-prj-wg="${key}" value="${v}"${ro}><output>${v}</output></span></label>`; }).join('')}
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('du rond au rectangle, gardé avec la carte'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('ni surfaces ni angles exacts, sauf réglages précis'))}</p>
                ${Object.keys(w).length && !ro ? `<p><button type="button" class="link-button" data-prj-wgreset>${esc(i18n('↺ Réglages de départ'))}</button></p>` : ''}</fieldset>`; }
        if (k === 'usa') return `<p class="ui-hint">${esc(i18n('Trois cartes en une (les 48 États, l’Alaska et Hawaï en encart) : on ne peut ni la faire tourner ni mettre le Sud en haut.'))}</p>`;
        if (k === 'bottomley') { // 💗 la forme du cœur (geoBottomley : fraction)
            const z = Number.isFinite(numOf(o.projShape)) ? numOf(o.projShape) : 50;
            return `<label class="h-dgp-row"><span>${esc(i18n('Forme du cœur'))}</span><span class="h-fdc-op"><input type="range" min="5" max="100" step="5" data-prj-shape value="${z}"${ro}><output>${z} %</output></span></label>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('faible : un cœur bien marqué ; fort : presque une sinusoïdale'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('les bords se déforment davantage avec un cœur marqué'))}</p>`;
        }
        if (k === 'hufnagel' || k === 'hyperelliptical') { // 🎚 🔵 un curseur de forme (o.projShape, 5 à 100 %)
            const hy = k === 'hyperelliptical', z = Number.isFinite(numOf(o.projShape)) ? numOf(o.projShape) : hy ? 5 : 50;
            return `<label class="h-dgp-row"><span>${esc(i18n('Forme du monde'))}</span><span class="h-fdc-op"><input type="range" min="5" max="100" step="5" data-prj-shape value="${z}"${ro}><output>${z} %</output></span></label>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n(hy ? 'faible : une ellipse ; fort : presque un rectangle, surfaces toujours justes' : 'faible : en pointe ; au milieu : une lentille ; fort : presque un rectangle, surfaces toujours justes'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('les bords s’étirent davantage vers le rectangle'))}</p>`;
        }
        if (k === 'gores') return `<p class="h-prj-btns"><button type="button" class="button small secondary" data-prj-gores${ro}>🖨 ${esc(i18n('Planche à découper', {ctx: 'papier'}))}</button> <button type="button" class="button small secondary" data-prj-goreslayout${ro}>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></p>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('12 fuseaux avec les lieux de la famille, à coller sur une balle'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('demande de la patience pour le collage'))}</p>
                <p class="ui-hint" data-prj-goresmsg role="status"></p>`;
        if (k === 'retro') return `${needCtr}<p class="ui-hint">${esc(i18n('Cette projection se replie sur elle-même au-delà d’un quart de tour de Terre : seule la moitié lisible, autour du lieu choisi, est dessinée.'))}</p>`;
        if (k === 'cube') return `<p><button type="button" class="button small secondary" data-prj-planche>🖨 ${esc(i18n('Planche à découper', {ctx: 'papier'}))}</button></p>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('le dé à imprimer, découper, plier et coller, avec ses languettes'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('il faut des ciseaux et de la colle'))}</p>`;
        if (k === 'ribbon') {
            const R = Array.isArray(o.projRoute) ? o.projRoute.slice(0, 30) : [], w = Number.isFinite(numOf(o.projWidth)) ? numOf(o.projWidth) : 300;
            const list = R.length ? `<ol class="h-prj-route">${R.map((p, i) => `<li>${esc(p?.name || '')}${ro ? '' : ` <button type="button" class="link-button" data-prj-rdel="${i}" aria-label="${esc(i18n('Retirer {place} du trajet', {place: String(p?.name || '')}))}">✕</button>`}</li>`).join('')}</ol>`
                : `<p class="ui-hint">${esc(i18n('Pas encore de trajet : la bande suit le centre de la carte.'))}</p>`;
            return `<fieldset class="h-prj-extra"><legend>${esc(i18n('Le trajet'))}</legend>${list}
                <div class="h-dgp-row h-prj-place"><input type="text" data-prj-radd maxlength="80" placeholder="${esc(i18n('Ajouter une étape : Tulle'))}" aria-label="${esc(i18n('Ajouter une étape au trajet'))}"${ro}><button type="button" class="button small secondary" data-prj-raddgo${ro}>${esc(i18n('Ajouter'))}</button></div>
                <p><button type="button" class="button small secondary" data-prj-life${ro}>👤 ${esc(i18n('La vie de la personne de départ'))}</button>${R.length && !ro ? ` <button type="button" class="link-button" data-prj-rclear>${esc(i18n('Vider le trajet'))}</button>` : ''}</p>
                <p class="ui-hint" data-prj-ptmsg role="status"></p>
                <details class="h-prj-adv"><summary>⚙️ ${esc(i18n('Réglages avancés'))}</summary>
                <label class="h-dgp-row"><span>${esc(i18n('Largeur de la bande'))}</span><span class="h-fdc-op"><input type="range" min="40" max="3000" step="20" data-prj-width value="${w}"${ro}><output>${w} km</output></span></label>
                <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('étroite : on suit le chemin de près'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('les détours sortent de la bande'))}</p></details></fieldset>`;
        }
        return needCtr;
    }
    /** 🎞 passer en douceur de la projection choisie à une autre (projections du monde) : l'aperçu, ▶ Voir le passage, et le film dans le Studio d'animation */
    function morphHtml(k, o, ro) {
        const G = GC(), to = G.MORPH.has(String(o.projTo || '')) && o.projTo !== k ? o.projTo : '', m = Number.isFinite(numOf(o.projMix)) ? Math.max(0, Math.min(100, numOf(o.projMix))) : 0;
        const opts = [['', i18n('— (aucune)')], ...G.PROJS.filter(p => G.MORPH.has(p[0]) && p[0] !== k).map(p => [p[0], i18n(p[1])])];
        return `<details class="h-prj-adv h-prj-morph"${to ? ' open' : ''}><summary>🎞 ${esc(i18n('Passer d’une projection à l’autre en douceur'))}</summary>
            <label class="h-dgp-row"><span>${esc(i18n('Vers'))}</span><select data-prj-to${ro}>${opts.map(([v, l]) => `<option value="${esc(v)}"${v === to ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
            ${to ? `<label class="h-dgp-row"><span>${esc(i18n('Passage'))}</span><span class="h-fdc-op"><input type="range" min="0" max="100" step="1" data-prj-mix value="${m}"${ro}><output>${m} %</output></span></label>
            <p><button type="button" class="button small secondary" data-prj-play${ro}>▶ ${esc(i18n('Voir le passage'))}</button></p>
            <p class="ui-hint">${esc(i18n('Pour un film (GIF, vidéo) : 🎞 Studio d’animation → cette carte → le réglage « Passage d’une projection à l’autre » ◆.'))}</p>` : ''}
            <p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n('magnifique en présentation'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('surtout pour montrer'))}</p>
            <p class="ui-hint" data-prj-playmsg role="status"></p></details>`;
    }
    /** 👤 le trajet de la vie d'une personne : ses lieux dans l'ordre des dates (jamais un vivant ni une fiche confidentielle : filtré par le serveur) */
    async function lifeRoute() {
        const root = Number(A()?.state?.bootstrap?.startPersonId) || 0; if (!root) return null;
        const r = await A().api('cartes_plus9', {what: 'life', root}); if (r?.error) throw new Error(r.error);
        const st = (r.steps || []).map((q, i) => ({y: Number(q[2]) || 0, plc: q[4], i})).filter(q => q.plc != null).sort((a, b) => (a.y || 99999) - (b.y || 99999) || a.i - b.i);
        const out = []; st.forEach(q => { const p = r.places?.[q.plc]; if (!p || p[1] === null || !Number.isFinite(Number(p[1])) || !Number.isFinite(Number(p[2]))) return;
            const e = {lon: Math.round(Number(p[2]) * 1e4) / 1e4, lat: Math.round(Number(p[1]) * 1e4) / 1e4, name: String(p[0] || '').slice(0, 80)}; const l = out[out.length - 1];
            if (!l || l.lon !== e.lon || l.lat !== e.lat) out.push(e); });
        return out.length >= 2 ? {name: String(r.name || ''), pts: out.slice(0, 30)} : null;
    }
    /** 👪 les lieux par défaut : la première naissance datée et le lieu de la famille le plus loin d'elle (jamais un vivant : filtré par le serveur) */
    async function famPair() {
        const r = await A().api('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences'}); if (r?.error) throw new Error(r.error);
        const P = r.places || {}, ll = id => { const p = P[id]; return p && Number.isFinite(Number(p[2])) && Number.isFinite(Number(p[3])) && !(Number(p[2]) === 0 && Number(p[3]) === 0) ? {lon: Number(p[3]), lat: Number(p[2]), name: String(p[0] || '').slice(0, 80)} : null; };
        let first = null, fy = Infinity;
        (r.rows || []).forEach(([, plc, d, tag]) => { if (!/^(BIRT|CHR|BAPM)$/.test(String(tag))) return; const y = parseInt(String(d || '').match(/\d{4}/)?.[0] || '', 10), p = ll(plc); if (p && Number.isFinite(y) && y < fy) { fy = y; first = p; } });
        if (!first) first = Object.keys(P).map(ll).find(Boolean) || null; if (!first) return null;
        const R0 = Math.PI / 180, dist = q => Math.acos(Math.max(-1, Math.min(1, Math.sin(first.lat * R0) * Math.sin(q.lat * R0) + Math.cos(first.lat * R0) * Math.cos(q.lat * R0) * Math.cos((q.lon - first.lon) * R0))));
        let far = null, fd = 0; Object.keys(P).forEach(id => { const q = ll(id); if (q) { const d = dist(q); if (d > fd) { fd = d; far = q; } } });
        return far && fd > 1e-4 ? [first, far] : null;
    }
    /** un lieu → [longitude, latitude, nom] : coordonnées tapées, lieux déjà placés du diagramme, communes, départements, pays */
    async function findPlace(spec, text) {
        const G = GC(); let hit = G.placeOf(spec, text, []); if (hit) return hit;
        const ids = ['fr-departements', 'monde-50m', 'fr-communes'];
        for (const id of ids) {
            let b = G.loaded(id); if (!b) { try { b = await G.load(id); } catch (_) { b = null; } }
            hit = b ? G.placeOf(spec, text, [b]) : null; if (hit) return hit;
        }
        return null;
    }
    function bind(el, api, sig) {
        let sheetBusy = false; // 🗺 voir [data-prj-sheet] plus bas
        const edit = (fn, msg) => {
            if (kiosk()) return;
            const s = api.spec(); s.o = s.o || {}; const before = Object.fromEntries(KEYS.map(k => [k, s.o[k]]));
            fn(s.o); KEYS.forEach(k => { if (s.o[k] === '' || s.o[k] == null) delete s.o[k]; });
            api.changed();
            if (msg) A()?.undoToast?.(msg, {undo: () => { const o = api.spec().o = api.spec().o || {}; KEYS.forEach(k => { if (before[k] === undefined) delete o[k]; else o[k] = before[k]; }); api.changed(); }});
        };
        // 🧰 les outils de la carte (heritage-carte-outils.js) : leurs clés à eux, le même ↶ Annuler
        const TK = ext.carteOutils?.KEYS || [];
        const editT = (fn, msg) => {
            if (kiosk()) return;
            const s = api.spec(); s.o = s.o || {}; const before = Object.fromEntries(TK.map(k => [k, s.o[k]]));
            fn(s.o); TK.forEach(k => { if (s.o[k] === '' || s.o[k] == null) delete s.o[k]; });
            api.changed();
            if (msg) A()?.undoToast?.(msg, {undo: () => { const o = api.spec().o = api.spec().o || {}; TK.forEach(k => { if (before[k] === undefined) delete o[k]; else o[k] = before[k]; }); api.changed(); }});
        };
        if (ext.carteOutils) ext.carteOutils.bind(el, api, sig, editT, findPlace);
        const go = async () => {
            const box = el.querySelector('[data-prj]'), inp = box?.querySelector('[data-prj-place]'), msg = box?.querySelector('[data-prj-msg]'); if (!inp || kiosk()) return;
            const text = String(inp.value || '').trim().slice(0, 80); if (!text) return;
            if (msg) msg.textContent = i18n('Je cherche ce lieu…');
            let hit = null; try { hit = await findPlace(api.spec(), text); } catch (_) { hit = null; }
            if (!hit) { if (msg) msg.textContent = i18n('Lieu introuvable : écris par exemple « Tulle » ou « Tulle 45.27, 1.77 ».'); return; }
            edit(o => { o.projCentre = 'place'; o.projLon = Math.round(hit[0] * 1e4) / 1e4; o.projLat = Math.round(hit[1] * 1e4) / 1e4; o.projPlace = String(hit[2] || text).slice(0, 80); }, i18n('Carte centrée sur {place}', {place: String(hit[2] || text).slice(0, 80)}));
        };
        el.addEventListener('change', e => {
            const t = e.target; if (!t.closest?.('[data-prj]')) return;
            if (t.matches('[data-prj-proj]')) { if (GC().D3P?.has(t.value)) GC().loadD3Proj?.().catch(() => {}); return edit(o => { o.proj = t.value; if (!GC().GLOBE.has(t.value) && t.value !== 'satellite') delete o.projRot; }, i18n('Projection changée')); } // ✨ d3 se charge pendant que l'aperçu attend
            if (t.matches('[data-prj-centre]')) return edit(o => { o.projCentre = t.value; if (!t.value) { delete o.projLon; delete o.projLat; delete o.projPlace; } });
            if (t.matches('[data-prj-lon], [data-prj-lat]')) return edit(o => {
                const box = t.closest('[data-prj]'), lo = numOf(box.querySelector('[data-prj-lon]')?.value), la = numOf(box.querySelector('[data-prj-lat]')?.value);
                o.projCentre = 'values'; o.projLon = Number.isFinite(lo) ? Math.max(-180, Math.min(180, lo)) : ''; o.projLat = Number.isFinite(la) ? Math.max(-90, Math.min(90, la)) : ''; delete o.projPlace;
            });
            if (t.matches('[data-prj-rot]')) return edit(o => { const r = numOf(t.value); o.projRot = Number.isFinite(r) && r !== 0 ? Math.max(-180, Math.min(180, r)) : ''; });
            if (t.matches('[data-prj-three]')) return edit(o => { o.projThree = t.checked ? 1 : ''; }, i18n(t.checked ? 'À trois lieux (Chamberlin)' : 'À deux lieux'));
            if (t.matches('[data-prj-alt]')) return edit(o => { o.projAlt = Math.max(200, Math.min(60000, Number(t.value) || 2500)); });
            if (t.matches('[data-prj-tilt]')) return edit(o => { const v = numOf(t.value); o.projTilt = Number.isFinite(v) ? Math.max(0, Math.min(60, v)) : ''; });
            if (t.matches('[data-prj-var]')) return edit(o => { o.projVar = t.value; }, i18n('Variante choisie'));
            // 🗺 la feuille : le panneau redessiné enlève la case qui a le focus, et le « change » qu'elle lance en le perdant ne doit pas redessiner pendant ce temps
            if (t.matches('[data-prj-sheet]')) { if (sheetBusy) return; const v = String(t.value || '').trim().toUpperCase().replace(/^([NS][A-V])(\d)/, '$1-$2'); sheetBusy = true;
                try { return edit(o => { o.projSheet = /^[NS][A-V]-\d{1,2}$/.test(v) && Number(v.split('-')[1]) >= 1 && Number(v.split('-')[1]) <= 60 ? v : ''; }, i18n('Feuille choisie')); } finally { sheetBusy = false; } }
            if (t.matches('[data-prj-wg]')) return edit(o => { const v = numOf(t.value), w = {...(o.projWagner && typeof o.projWagner === 'object' ? o.projWagner : {})}; if (Number.isFinite(v)) w[t.dataset.prjWg] = v; o.projWagner = w; });
            if (t.matches('[data-prj-shape]')) return edit(o => { const v = numOf(t.value); o.projShape = Number.isFinite(v) ? Math.max(5, Math.min(100, v)) : ''; });
            if (t.matches('[data-prj-zoom]')) return edit(o => { const v = numOf(t.value); o.projZoom = Number.isFinite(v) ? Math.max(2, Math.min(400, v)) : ''; });
            if (t.matches('[data-prj-to]')) { if (t.value) GC().loadD3Proj?.().catch(() => {}); return edit(o => { o.projTo = t.value; if (!t.value) o.projMix = ''; else if (!Number.isFinite(numOf(o.projMix))) o.projMix = 50; }, i18n(t.value ? 'Projection d’arrivée choisie' : 'Plus de passage d’une projection à l’autre')); }
            if (t.matches('[data-prj-mix]')) return edit(o => { const v = numOf(t.value); o.projMix = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : ''; });
            if (t.matches('[data-prj-width]')) return edit(o => { const v = numOf(t.value); o.projWidth = Number.isFinite(v) ? Math.max(40, Math.min(3000, v)) : ''; });
        }, sig);
        const ptMsg = m => { const x = el.querySelector('[data-prj-ptmsg]'); if (x) x.textContent = m; };
        const takePt = async i => {
            const inp = el.querySelector(`[data-prj-pt="${i}"]`); if (!inp || kiosk()) return;
            const text = String(inp.value || '').trim().slice(0, 80); if (!text) return;
            ptMsg(i18n('Je cherche ce lieu…'));
            let hit = null; try { hit = await findPlace(api.spec(), text); } catch (_) { hit = null; }
            if (!hit) { ptMsg(i18n('Lieu introuvable : écris par exemple « Tulle » ou « Tulle 45.27, 1.77 ».')); return; }
            const name = String(hit[2] || text).slice(0, 80);
            edit(o => { const P = ptsOf(o).slice(); while (P.length < i) P.push(null); P[i] = {lon: Math.round(hit[0] * 1e4) / 1e4, lat: Math.round(hit[1] * 1e4) / 1e4, name}; o.projPts = P; }, i18n('Lieu n° {n} : {place}', {n: String(i + 1), place: name}));
        };
        const famPts = async () => {
            if (kiosk()) return; ptMsg(i18n('Je cherche les lieux de la famille…'));
            let pair = null; try { pair = await famPair(); } catch (e) { ptMsg('⚠ ' + (e?.message || e)); return; }
            if (!pair) { ptMsg(i18n('Pas assez de lieux placés dans la base pour choisir.')); return; }
            edit(o => { const P = ptsOf(o).slice(); P[0] = pair[0]; P[1] = pair[1]; o.projPts = P.filter(Boolean); }, i18n('{a} ↔ {b}', {a: pair[0].name, b: pair[1].name}));
        };
        const routeOf = o => (Array.isArray(o.projRoute) ? o.projRoute : []).slice(0, 30);
        const addStep = async () => {
            const inp = el.querySelector('[data-prj-radd]'); if (!inp || kiosk()) return;
            const text = String(inp.value || '').trim().slice(0, 80); if (!text) return;
            ptMsg(i18n('Je cherche ce lieu…'));
            let hit = null; try { hit = await findPlace(api.spec(), text); } catch (_) { hit = null; }
            if (!hit) { ptMsg(i18n('Lieu introuvable : écris par exemple « Tulle » ou « Tulle 45.27, 1.77 ».')); return; }
            const name = String(hit[2] || text).slice(0, 80);
            if (routeOf(api.spec().o || {}).length >= 30) { ptMsg(i18n('30 étapes au plus.')); return; }
            edit(o => { o.projRoute = routeOf(o).concat({lon: Math.round(hit[0] * 1e4) / 1e4, lat: Math.round(hit[1] * 1e4) / 1e4, name}); }, i18n('Étape ajoutée : {place}', {place: name}));
        };
        const lifePts = async () => {
            if (kiosk()) return; ptMsg(i18n('Je cherche les lieux de la famille…'));
            let L = null; try { L = await lifeRoute(); } catch (e) { ptMsg('⚠ ' + (e?.message || e)); return; }
            if (!L) { ptMsg(i18n('Pas assez de lieux placés dans la vie de cette personne.')); return; }
            edit(o => { o.projRoute = L.pts; }, i18n('Le trajet de {name}', {name: L.name || i18n('la personne de départ')}));
        };
        // ▶ Voir le passage : de 0 à 100 % en deux secondes environ ; avec « animations réduites » (réglage de l'appareil) : d'un coup
        let playing = false;
        const play = async () => {
            if (kiosk() || playing) return; const s = api.spec(); s.o = s.o || {}; const before = s.o.projMix, msg = m => { const x = el.querySelector('[data-prj-playmsg]'); if (x) x.textContent = m; };
            const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
            playing = true;
            try {
                if (reduce) { s.o.projMix = 100; api.changed(); msg(i18n('Animations réduites sur cet appareil : le passage est montré d’un coup.')); }
                else { for (let v = 0; v <= 100; v += 5) { api.spec().o.projMix = v; api.changed(); await new Promise(r => setTimeout(r, 90)); } }
            } finally { playing = false; }
            A()?.undoToast?.(i18n('Passage montré'), {undo: () => { const o = api.spec().o = api.spec().o || {}; if (before === undefined) delete o.projMix; else o.projMix = before; api.changed(); }});
        };
        // 🔤 chercher par nom ou ancien nom : la liste des projections trouvées, un clic la choisit
        el.addEventListener('input', e => { const t = e.target; if (!t.matches?.('[data-prj-find]')) return; const box = t.closest('[data-prj]')?.querySelector('[data-prj-found]'); if (!box) return;
            const q = String(t.value || '').slice(0, 60), hits = GC().projFind ? GC().projFind(q, 10) : [];
            box.innerHTML = q.trim().length < 2 ? '' : hits.length ? `<ul class="h-prj-foundlist">${hits.map(([key, name, al]) => `<li><button type="button" class="link-button" data-prj-pick="${esc(key)}">${esc(i18n(name))}</button>${al ? ` <small class="ui-hint">${esc(i18n('ancien nom : {name}', {name: al}))}</small>` : ''}</li>`).join('')}</ul>`
                : `<p class="ui-hint">${esc(i18n('Aucune projection de ce nom.'))}</p>`; }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-prj-mix]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = `${t.value} %`; } }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-prj-wg]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = t.value; } }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-prj-shape]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = `${t.value} %`; } }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-prj-width]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = `${t.value} km`; } }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-prj-tilt], [data-prj-zoom]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = t.matches('[data-prj-zoom]') ? `× ${t.value}` : `${t.value}°`; } }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-prj-rot]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = `${t.value}°`; } }, sig);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-prj-place]')) { e.preventDefault(); go(); } if (e.key === 'Enter' && e.target.matches?.('[data-prj-pt]')) { e.preventDefault(); takePt(Number(e.target.dataset.prjPt) || 0); } if (e.key === 'Enter' && e.target.matches?.('[data-prj-radd]')) { e.preventDefault(); addStep(); } }, sig);
        el.addEventListener('click', e => {
            if (e.target.closest?.('[data-prj-go]')) return go();
            const pk = e.target.closest?.('[data-prj-pick]'); if (pk) { const v = pk.dataset.prjPick; if (!GC().PROJS.some(p => p[0] === v)) return; if (GC().D3P?.has(v)) GC().loadD3Proj?.().catch(() => {}); return edit(o => { o.proj = v; if (!GC().GLOBE.has(v) && v !== 'satellite') delete o.projRot; }, i18n('Projection changée')); }
            if (e.target.closest?.('[data-prj-gores], [data-prj-goreslayout]')) { const o = api.spec()?.o || {}, lay = !!e.target.closest('[data-prj-goreslayout]'), m = el.querySelector('[data-prj-goresmsg]'); if (m) m.textContent = i18n('Je prépare les fuseaux…');
                return fuseaux(Number.isFinite(numOf(o.projLon)) && o.projCentre ? numOf(o.projLon) : 0, {layout: lay}).then(() => { if (m) m.textContent = ''; }).catch(err => { if (m) m.textContent = ''; A()?.toast?.('⚠ ' + (err?.message || err), 'error'); }); }
            const pg = e.target.closest?.('[data-prj-ptgo]'); if (pg) return takePt(Number(pg.dataset.prjPtgo) || 0);
            if (e.target.closest?.('[data-prj-fam]')) return famPts();
            if (e.target.closest?.('[data-prj-play]')) return play();
            if (e.target.closest?.('[data-prj-villes]')) return ext.villesCarte?.openDiagram?.({spec: api.spec, changed: api.changed}, (() => { const m = (el.closest?.('dialog') || document).querySelector('[data-geo-map]'); return m ? m.parentElement : null; })());
            if (e.target.closest?.('[data-prj-wgreset]')) return edit(o => { delete o.projWagner; }, i18n('Réglages de départ'));
            if (e.target.closest?.('[data-prj-planche]')) { const o = api.spec()?.o || {}; return planche(Number.isFinite(numOf(o.projLon)) && o.projCentre ? numOf(o.projLon) : 0, {kind: e.target.closest('[data-prj-planche]').dataset.prjPlanche || 'cube'}).catch(err => A()?.toast?.('⚠ ' + (err?.message || err), 'error')); }
            if (e.target.closest?.('[data-prj-raddgo]')) return addStep();
            if (e.target.closest?.('[data-prj-life]')) return lifePts();
            if (e.target.closest?.('[data-prj-rclear]')) return edit(o => { delete o.projRoute; }, i18n('Trajet vidé'));
            const rd = e.target.closest?.('[data-prj-rdel]'); if (rd) { const i = Number(rd.dataset.prjRdel); return edit(o => { const R = routeOf(o).slice(); R.splice(i, 1); o.projRoute = R.length ? R : ''; }, i18n('Étape retirée')); }
            const sb = e.target.closest?.('[data-prj-south]'); if (sb && sb.closest('[data-prj]')) { const v = sb.dataset.prjSouth === '1'; return edit(o => { o.projSouth = v ? '1' : ''; }, i18n(v ? '⬇ Sud en haut' : '⬆ Nord en haut')); }
            if (e.target.closest?.('[data-prj-reset]')) return edit(o => { KEYS.forEach(k => delete o[k]); }, i18n('Projection remise en automatique'));
        }, sig);
    }
    /** 🖨 🎲 la planche à découper du dé : le monde (contours de l'app, monde-110m) sur le patron du dé, les traits de coupe pleins, les plis
     *  en pointillés, une languette de collage sur un bord de chaque paire (calculées par cubeNet, heritage-projections-surprenantes.js) */
    async function planche(lon0 = 0, opts = {}) {
        const G = GC(); if (!G) return null;
        if (!G.d3Ready?.()) await G.loadD3Proj();
        // 🧊 le cube sphérique quadrillé se plie comme le dé ; 🏰 rHEALPix : six carrés (heritage-projections-reserve.js)
        const kind = opts.kind === 'qsc' || opts.kind === 'rhealpix' ? opts.kind : 'cube', R = ext.projReserve;
        if (kind !== 'cube' && !R) throw new Error(i18n('Cette projection n’est pas chargée.'));
        const S = ext.projSurprenantes, RAD = Math.PI / 180, P = S.make(kind, lon0 * RAD, 0), net = kind === 'rhealpix' ? R.rhealpixNet(lon0 * RAD) : S.cubeNet(lon0 * RAD, kind === 'qsc' ? R.qscProjection() : null);
        const TITLE = {cube: 'Le monde sur un dé', qsc: 'Le monde sur un dé à surfaces justes', rhealpix: 'Le monde en damier à six carrés'}[kind];
        let world = G.loaded?.('monde-110m'); if (!world) { try { world = await G.load('monde-110m'); } catch (_) { world = null; } }
        const side = Math.hypot(net.faces[0][1][0] - net.faces[0][0][0], net.faces[0][1][1] - net.faces[0][0][1]), tabH = side * .16, tabIn = side * .14;
        const tabs = [];
        net.edges.filter(e => e.tab).forEach(e => { const F = net.faces[e.fi], c = [F.reduce((t, q) => t + q[0], 0) / 4, F.reduce((t, q) => t + q[1], 0) / 4];
            const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L; let nx = -uy, ny = ux;
            const mx = (e.a[0] + e.b[0]) / 2, my = (e.a[1] + e.b[1]) / 2; if ((mx - c[0]) * nx + (my - c[1]) * ny < 0) { nx = -nx; ny = -ny; }
            tabs.push([e.a, [e.a[0] + ux * tabIn + nx * tabH, e.a[1] + uy * tabIn + ny * tabH], [e.b[0] - ux * tabIn + nx * tabH, e.b[1] - uy * tabIn + ny * tabH], e.b]); });
        const all = net.faces.flat().concat(tabs.flat()), x0 = Math.min(...all.map(q => q[0])), x1 = Math.max(...all.map(q => q[0])), y0 = Math.min(...all.map(q => q[1])), y1 = Math.max(...all.map(q => q[1]));
        const W = 1000, k = W / (x1 - x0), H = Math.round((y1 - y0) * k), X = x => ((x - x0) * k).toFixed(1), Y = y => ((y1 - y) * k).toFixed(1);
        const poly = pts => 'M' + pts.map(q => `${X(q[0])} ${Y(q[1])}`).join('L') + 'Z';
        const pieces = a => { let d = ''; for (let i = 0; i + 1 < a.length; i += 2) d += (i ? 'L' : 'M') + X(a[i]) + ' ' + Y(a[i + 1]); return d + 'Z'; };
        let land = ''; (world?.zones || []).forEach(z => (z.polys || []).forEach(pl => { const r = pl[0]; if (r) P.cut(Float64Array.from(r)).forEach(a => { land += pieces(a); }); }));
        let grat = ''; for (let lo = -180; lo < 180; lo += 30) { const a = []; for (let la = -90; la <= 90; la += 2) a.push(lo, la); P.cutLine(a).forEach(b => { let d = ''; for (let i = 0; i + 1 < b.length; i += 2) d += (i ? 'L' : 'M') + X(b[i]) + ' ' + Y(b[i + 1]); grat += d; }); }
        for (let la = -60; la <= 60; la += 30) { const a = []; for (let lo = -180; lo <= 180; lo += 2) a.push(lo, la); P.cutLine(a).forEach(b => { let d = ''; for (let i = 0; i + 1 < b.length; i += 2) d += (i ? 'L' : 'M') + X(b[i]) + ' ' + Y(b[i + 1]); grat += d; }); }
        const seg = (a, b) => `M${X(a[0])} ${Y(a[1])}L${X(b[0])} ${Y(b[1])}`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 ${W + 40} ${H + 40}" width="100%" data-planche-de="1" data-planche-kind="${kind}" role="img" aria-label="${esc(i18n('{title} : planche à découper', {title: i18n(TITLE)}))}">
            ${tabs.map(t => `<path d="${poly(t)}" fill="#eeeeee" stroke="#111" stroke-width="1.2" data-languette="1"/>`).join('')}
            ${net.faces.map(F => `<path d="${poly(F)}" fill="#d6e9f8"/>`).join('')}
            <path d="${land}" fill="#c9b98f" stroke="#6b5a2e" stroke-width=".5"/>
            <path d="${grat}" fill="none" stroke="#5b7fa6" stroke-width=".4" opacity=".6"/>
            <path d="${net.edges.filter(e => e.fold).map(e => seg(e.a, e.b)).join('')}" stroke="#111" stroke-width="1" stroke-dasharray="6 4" fill="none" data-pli="1"/>
            <path d="${net.edges.filter(e => !e.fold && !e.tab).map(e => seg(e.a, e.b)).join('')}" stroke="#111" stroke-width="1.6" fill="none" data-coupe="1"/>
            </svg>`;
        if (opts.svgOnly) return svg;
        const help = i18n('✂ Découpe sur les traits pleins (autour des languettes grises aussi), plie sur les pointillés, puis colle chaque languette sous le bord qui la rejoint.');
        const doc = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(i18n(TITLE))}</title><style>@page{size:A4 landscape;margin:10mm}body{font:12pt system-ui,sans-serif;margin:0}svg{max-height:170mm}</style></head><body><h1 style="font-size:16pt;margin:0 0 4mm">${kind === 'rhealpix' ? '🏰' : '🎲'} ${esc(i18n(TITLE))}</h1><p style="margin:0 0 4mm">${esc(help)}</p>${svg}</body></html>`;
        const UI = root.LCNDA_UI;
        if (UI?.openPrintDialog) UI.openPrintDialog({title: i18n(TITLE), icon: '🖨', key: kind === 'cube' ? 'planche-de' : `planche-${kind}`, html: doc, photos: false, orientation: 'landscape'});
        else A()?.toast?.(i18n('La fenêtre « Imprimer » n’est pas chargée.'), 'error');
        return svg;
    }
    /** 👪 les lieux placés de la famille (naissances, mariages, décès, résidences ; jamais un vivant ni une fiche confidentielle : filtré par le serveur) */
    async function famPlaces() {
        const r = await A()?.api?.('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences'}); if (!r || r.error) return [];
        return Object.values(r.places || {}).map(p => [Number(p?.[3]), Number(p?.[2]), String(p?.[0] || '').slice(0, 80)]).filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[1]) <= 90 && Math.abs(q[0]) <= 180 && !(q[0] === 0 && q[1] === 0)).slice(0, 3000);
    }
    /** 🌐 la planche des 12 fuseaux pour fabriquer un globe (polyconique par fuseau de 30°, heritage-projections-surprenantes.js) : les terres
     *  (monde-110m), le quadrillage, les lieux de la famille ; chaque fuseau un contour de coupe (data-fuseau), attachés par l'équateur.
     *  opts : {svgOnly, places: [[lon, lat, nom]…] (sinon lus dans la base), layout: vers 📐 l'atelier de mise en page} */
    async function fuseaux(lon0 = 0, opts = {}) {
        const G = GC(); if (!G) return null;
        if (!G.d3Ready?.()) await G.loadD3Proj();
        const S = ext.projSurprenantes, RAD = Math.PI / 180, P = S.make('gores', lon0 * RAD, 0);
        let world = G.loaded?.('monde-110m'); if (!world) { try { world = await G.load('monde-110m'); } catch (_) { world = null; } }
        const places = Array.isArray(opts.places) ? opts.places : await famPlaces().catch(() => []);
        const W = 1200, k = W / (2 * Math.PI), H = Math.round(Math.PI * k), X = x => ((x + Math.PI) * k).toFixed(1), Y = y => ((Math.PI / 2 - y) * k).toFixed(1);
        const path = (a, close) => { let d = ''; for (let i = 0; i + 1 < a.length; i += 2) d += (i ? 'L' : 'M') + X(a[i]) + ' ' + Y(a[i + 1]); return d + (close ? 'Z' : ''); };
        const gores = []; for (let i = 0; i < 12; i++) { const a = -180 + 30 * i + lon0, e = 1e-3, ring = [];
            for (let la = -89.9; la <= 89.9; la += 1) ring.push(a + e, la); for (let la = 89.9; la >= -89.9; la -= 1) ring.push(a + 30 - e, la);
            gores.push(P.cut(Float64Array.from(ring)).map(r => path(r, true)).join('')); }
        let land = ''; (world?.zones || []).forEach(z => (z.polys || []).forEach(pl => { const r = pl[0]; if (r) P.cut(Float64Array.from(r)).forEach(a => { land += path(a, true); }); }));
        let grat = ''; for (let lo = -180; lo < 180; lo += 15) { const a = []; for (let la = -90; la <= 90; la += 2) a.push(lo, la); P.cutLine(a).forEach(b => { grat += path(b); }); }
        for (let la = -75; la <= 75; la += 15) { const a = []; for (let lo = -180; lo <= 180; lo += 1) a.push(lo, la); P.cutLine(a).forEach(b => { grat += path(b); }); }
        const dots = places.map(([lo, la, n]) => { const q = P.f(lo * RAD, la * RAD); return Number.isFinite(q[0]) && Number.isFinite(q[1]) ? `<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="3" fill="#c62828" stroke="#fff" stroke-width=".8" data-fuseau-lieu="1"><title>${esc(n)}</title></circle>` : ''; }).join('');
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 ${W + 20} ${H + 20}" width="100%" data-planche-fuseaux="1" role="img" aria-label="${esc(i18n('Le monde en 12 fuseaux : planche à découper'))}">
            ${gores.map((d, i) => `<path d="${d}" fill="#d6e9f8" data-fuseau="${i + 1}"/>`).join('')}
            <path d="${land}" fill="#c9b98f" stroke="#6b5a2e" stroke-width=".5"/>
            <path d="${grat}" fill="none" stroke="#5b7fa6" stroke-width=".4" opacity=".6"/>
            ${dots}
            <path d="${gores.join('')}" fill="none" stroke="#111" stroke-width="1.2" data-coupe="1"/>
            </svg>`;
        if (opts.svgOnly) return svg;
        const title = i18n('Fuseaux pour fabriquer un globe'), help = i18n('✂ Découpe le tour de chaque fuseau (ils restent attachés par l’équateur), enroule la bande sur une balle et colle les pointes une à une jusqu’aux pôles (A4 : balle d’environ 9 cm, A3 : 13 cm).');
        const count = places.length ? i18n('{n} lieux de la famille en rouge.', {n: String(places.length)}) : '';
        if (opts.layout) { await toLayout(title, svg, [help, count].filter(Boolean).join(' ')); return svg; }
        const doc = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 landscape;margin:8mm}body{font:11pt system-ui,sans-serif;margin:0}svg{max-height:165mm}</style></head><body><h1 style="font-size:15pt;margin:0 0 3mm">🌐 ${esc(title)}</h1><p style="margin:0 0 3mm">${esc(help)} ${esc(count)}</p>${svg}</body></html>`;
        const UI = root.LCNDA_UI;
        if (UI?.openPrintDialog) UI.openPrintDialog({title, icon: '🖨', key: 'planche-fuseaux', html: doc, photos: false, orientation: 'landscape'});
        else A()?.toast?.(i18n('La fenêtre « Imprimer » n’est pas chargée.'), 'error');
        return svg;
    }
    /** 📐 un dessin (SVG) vers l'atelier de mise en page : titre, dessin, légende */
    async function toLayout(title, svg, caption = '') {
        const KL = ext.layoutKit; if (!KL?.openEditor) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
        const th = (KL.THEMES || [])[0], doc = KL.themeDoc(th, ''); doc.title = title;
        const m = /viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/.exec(svg) || [0, 100, 50], ratio = Number(m[2]) / Number(m[1]) || .5, w = 150, h = Math.min(200, w * ratio), x = 30;
        const b64 = t => btoa(unescape(encodeURIComponent(t)));
        const items = [KL.textItem({x, y: 25, w, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: i18n('Titre')}),
            KL.shapeItem('frame', {x, y: 45, w, h, src: `data:image/svg+xml;base64,${b64(svg)}`, srcName: title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Dessin')})];
        if (caption) items.push(KL.textItem({x, y: 50 + h, w, h: 18, html: `<p data-ps="ps-body">${esc(caption)}</p>`, name: i18n('Légende')}));
        doc.pages = [{id: KL.nid ? KL.nid('p') : 'p1', master: doc.masters?.[0]?.id || 'A', items}];
        await KL.openEditor({id: 0, name: title, doc});
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'projection', title: `🧭 ${esc(i18n('Projection'))}`, when: isGeo,
        hint: esc(i18n('La façon d’aplatir la Terre sur la carte : surfaces justes, angles justes, distances justes depuis un lieu, globe vu de l’espace, cartes anciennes… Avec son centre et, pour un globe, sa rotation. Gardée avec ce diagramme, et dans ses exports.')),
        html, bind,
    });
    ext.diagramProjections = {isGeo, NO_PROJ, KEYS, findPlace, planche, fuseaux};
})();
