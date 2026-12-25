/**
 * LCNDA — 📦 Les grands packs des lots K, L, V et W (🏘 communes du monde : heritage-communes-monde.js), installés à la demande (lib/grands_packs.php, scripts/grands-packs.js).
 * Ils ne sont pas livrés avec l'app (trop gros) : les biens protégés par pays (tk-patrimoine_<pays>), les cimetières du monde
 * (tl-cimetieres), les mines du monde (tl-mines)… Ils se téléchargent une fois (Réglages → 🗂 Données, ou le bouton
 * « 📦 Installer (≈ N Mo) » de Réglages → 🌍 Le monde à côté et → 🌐 Les équivalents d'ailleurs), puis ils sont lus sans Internet,
 * à l'adresse habituelle assets/data/<pack>.json.gz (le routeur les sert). Rien en mode consultation.
 * Rien n'est demandé à Internet avant un clic : la taille « ≈ » est celle connue de l'app ; le sommaire en ligne est lu au clic.
 * 🖼 Les galeries (tv-*) en deux tailles : « Petites images » (120 px, léger) ou « Grandes images » (330 px, ≈ 4 à 5 fois plus lourd), quand
 *   le sommaire en ligne a les grandes (« variants »: {"grand": …}, lib/grands_packs.php). Au clic sur « 📦 Installer », une petite fenêtre
 *   donne les deux choix avec leur poids (lu dans le sommaire, au clic) ; sans grandes en ligne : installé tout de suite, comme avant.
 *   Installé : un badge « Petites images » / « Grandes images » et « ↔ Changer la taille » (réinstaller dans l'autre taille ; ↶ possible).
 * 🌊 Les rivières d'OpenStreetMap par pays (tl-fleuves_osm_<pays>, ODbL 1.0) : FLEUVES_OSM (nom du pays, poids estimé), lu par heritage-diagram-fleuves.js.
 * window.LCNDA_EXT.grandsPacks = {status, info, installed, install, choose, remove, offerHtml, removeHtml, sizeHtml, nameOf, approx, approxRows, FAMILY, FLEUVES_OSM}
 */
(function (root) {
    'use strict';
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const A = () => root.LCNDA_APP || {};
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const esc = v => (A().escapeHtml ? A().escapeHtml(String(v ?? '')) : String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])));
    const api = (a, q = {}) => A().api(a, q);
    const post = async (a, body = {}) => { const r = await A().api(a, {}, {method: 'POST', body}); return r && typeof r === 'object' && r.result && typeof r.result === 'object' ? r.result : r; };
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => !!(root.document?.body?.classList.contains('is-kiosk') || root.LCNDA_GUEST);
    const fmtSize = b => { b = Number(b) || 0; return b >= 1e6 ? `${(Math.round(b / 1e5) / 10).toLocaleString('fr-FR')} ${T('Mo')}` : `${Math.max(1, Math.round(b / 1e3))} ${T('Ko')}`; };
    const ID_RE = /^t[kluvwy]-[a-z]+(_[a-z]{2,8}){0,2}$/; // u : 🚇 métros, trams et gares du monde (heritage-metros.js) ; v : 🖼 les galeries d'images de l'Enquête photo (heritage-enquete-photo-galeries.js) ; w : 🏘 les communes du monde (heritage-communes-monde.js)

    /* les packs connus de l'app et leur poids (≈, la dernière fabrication) : le bouton le dit sans rien demander à Internet */
    const PAYS = {gb: 'Royaume-Uni', ie: 'Irlande', nl: 'Pays-Bas', be: 'Belgique', lu: 'Luxembourg', de: 'Allemagne', ch: 'Suisse', at: 'Autriche', it: 'Italie', es: 'Espagne',
        pt: 'Portugal', dk: 'Danemark', no: 'Norvège', se: 'Suède', fi: 'Finlande', is: 'Islande', ee: 'Estonie', lv: 'Lettonie', lt: 'Lituanie', pl: 'Pologne',
        cz: 'Tchéquie', sk: 'Slovaquie', hu: 'Hongrie', si: 'Slovénie', hr: 'Croatie', ro: 'Roumanie', bg: 'Bulgarie', gr: 'Grèce', mt: 'Malte', mc: 'Monaco',
        ad: 'Andorre', li: 'Liechtenstein', ca: 'Canada', us: 'États-Unis'};
    const SIZE = {ad: 3772, at: 1094138, be: 214082, bg: 6546, ch: 580016, cz: 1417818, de: 10077769, dk: 451860, ee: 173314, es: 1793916, fi: 306587, gb: 16193959, gr: 120645, hr: 24315,
        hu: 8400, ie: 19208, is: 991, it: 1469981, li: 2147, lt: 1558, lu: 4345, lv: 49834, mc: 661, mt: 17248, nl: 1647793, no: 352386, pl: 2255011, pt: 393550, ro: 85426, se: 5756362,
        si: 73909, sk: 57539, 'tl-cimetieres': 4279325, 'tl-mines': 3590188,
        // 🌊 estimés (pas encore fabriqués, décembre 2026 : essai de scripts/fleuves-bassins/build.py sur un coin de Corrèze, ≈ 500 cours d'eau
        //    pour 53 Ko, × ≈ 60 000 cours d'eau de 2 km et plus en France ; Natural Earth 1:10 m, rivières + Europe ≈ 1,5 Mo)
        'tl-fleuves_fr': 8e6, 'tl-fleuves_monde': 1.5e6,
        // 🚩 lot V : tv-flags mesuré (novembre 2026) ; les packs par partie du monde estimés (fichiers Commons distincts des éléments avec un drapeau
        //    sur Wikidata, novembre 2026, × ≈ 5,6 Ko par image dans tv-flags)
        'tv-flags': 49471713, 'tv-flags_europe_west': 47e6, 'tv-flags_europe_north': 32e6, 'tv-flags_europe_central': 67e6, 'tv-flags_europe_south': 16e6,
        'tv-flags_europe_east': 50e6, 'tv-flags_americas': 54e6, 'tv-flags_asia': 31e6, 'tv-flags_africa': 3.5e6, 'tv-flags_oceania': 1.2e6,
        // 🚲 estimés (éléments avec une image sur Wikidata en décembre 2026, ≈ 90 % de licence libre, ≈ 6 Ko par vignette de 120 px)
        'tv-vehicles': 38e6, 'tv-vehicles_cars': 47e6, 'tv-vehicles_other': 44e6,
        // 🏡 estimé (pas encore fabriqué, décembre 2026) : ≈ 410 sortes + ≈ 2 000 exemples localisés, ≈ 6 Ko par vignette
        'tv-houses': 14e6,
        // 🚘 estimé (pas encore fabriqué, décembre 2026) : ≈ 1 500 photos de plaques de Commons (licence libre) × ≈ 6 Ko + ≈ 32 000 codes de lieu (Wikidata P395)
        'tv-plates': 10e6,
        // 🐾🌱 estimé (pas encore fabriqué, décembre 2026) : ≈ 180 / 200 espèces × (photo WebP 320 px ≈ 15 Ko + carte ≈ 12 Ko pour une sur trois) + observations
        'tv-especes_animaux': 4.5e6, 'tv-especes_plantes': 4.5e6,
        // 🌍 le catalogue complet des espèces du monde (scripts/especes/catalogue-monde.py --full, espèces de 6 articles ou plus ; estimé
        //    d'après la fabrication de décembre 2026 : 62 820 espèces de 9 articles ou plus = 2,4 Mo)
        'tv-especes_monde': 3.5e6};
    const OTHER = {'tl-cimetieres': '✝️ Cimetières du monde (Wikidata)', 'tl-mines': '⛏ Mines du monde (USGS MRDS)',
        // 🌊 Fleuves et bassins (heritage-diagram-fleuves.js ; .github/workflows/fleuves-bassins.yml)
        'tl-fleuves_fr': '🌊 Rivières de France et leurs six bassins (BD TOPAGE, IGN, OFB)', 'tl-fleuves_monde': '🌊 Grands fleuves du monde (Natural Earth)',
        // 🖼 lot V : une galerie d'images par famille (Wikidata CC0 + Wikimedia Commons, licence de chaque image dans le pack)
        'tv-flags': '🚩 Galerie : drapeaux', 'tv-decorations': '🎖 Galerie : décorations', 'tv-processes': '🖼 Galerie : procédés photo', 'tv-vehicles': '🚲 Galerie : véhicules',
        'tv-coiffes': '👒 Galerie : coiffes et costumes', 'tv-uniforms': '🎩 Galerie : uniformes et grades', 'tv-churches': '⛪ Galerie : églises et calvaires', 'tv-buildings': '🏛 Galerie : bâtiments',
        'tv-tools': '🔨 Galerie : outils', 'tv-household': '🛋 Galerie : objets de la maison', 'tv-signs': '🪧 Galerie : plaques émaillées', 'tv-stamps': '📮 Galerie : timbres-poste', 'tv-arms': '🛡 Galerie : blasons', 'tv-houses': '🏡 Galerie : maisons traditionnelles', 'tv-plates': '🚘 Galerie : plaques d’immatriculation',
        // 🚩 tous les drapeaux de Wikidata, un pack par partie du monde (heritage-enquete-photo-galeries.js : réunis dans la galerie des drapeaux)
        'tv-flags_europe_west': '🚩 Galerie : drapeaux d’Europe de l’Ouest', 'tv-flags_europe_north': '🚩 Galerie : drapeaux d’Europe du Nord',
        'tv-flags_europe_central': '🚩 Galerie : drapeaux d’Europe centrale', 'tv-flags_europe_south': '🚩 Galerie : drapeaux d’Europe du Sud et des Balkans',
        'tv-flags_europe_east': '🚩 Galerie : drapeaux d’Europe de l’Est', 'tv-flags_americas': '🚩 Galerie : drapeaux des Amériques', 'tv-flags_asia': '🚩 Galerie : drapeaux d’Asie',
        'tv-flags_africa': '🚩 Galerie : drapeaux d’Afrique', 'tv-flags_oceania': '🚩 Galerie : drapeaux d’Océanie',
        // 🚲 les véhicules en plus (réunis dans la galerie des véhicules)
        'tv-vehicles_cars': '🚗 Galerie : automobiles (jusqu’en 1990)', 'tv-vehicles_other': '🚂 Galerie : locomotives, avions et bateaux',
        // 🐾🌱 espèces : photos et aires de répartition (heritage-especes-animales.js, lib/especes_pack.php ; .github/workflows/especes-packs.yml)
        'tv-especes_animaux': '🐾 Espèces animales : photos et aires de répartition', 'tv-especes_plantes': '🌱 Plantes : photos et aires de répartition',
        'tv-especes_monde': '🌍 Espèces du monde : toutes les espèces, races et variétés (Wikidata)'};
    /* le nombre d'images connu de quelques packs (la dernière fabrication : sommaire telech-v-donnees, décembre 2026) : « 📦 Installer (N images, ≈ X Mo) »
     *  sans rien demander à Internet ; les autres : seulement la taille */
    const ROWS = {'tv-vehicles': 6547, 'tv-vehicles_cars': 9062, 'tv-vehicles_other': 7977};
    const approxRows = id => ROWS[id] || 0;
    // 🏘 lot W : les communes d'un pays (tw-communes_<pays>) — nom et poids lus dans le petit index livré (heritage-communes-monde.js)
    const CMW = () => ext.communesMonde || null;
    const nameOf = id => { const m = String(id).match(/^tk-patrimoine_([a-z]{2})$/); if (m) return `🏛 ${T('Biens protégés')} · ${T(PAYS[m[1]] || m[1].toUpperCase())}`;
        const cc = osmCc(id); if (cc) return `🌊 ${T('Rivières')} · ${MONDE() ? MONDE().nom(cc, FLEUVES_OSM[cc]?.[0]) : T(FLEUVES_OSM[cc]?.[0] || cc.toUpperCase())} (OpenStreetMap)`; // 🌊 ODbL 1.0
        if (/^tu-/.test(String(id))) return `🚇 ${ext.metros?.packName?.(id) || String(id).slice(3)}`; // 🚇 lot U : le nom et le poids lus dans le petit index livré (heritage-metros.js)
        const w = String(id).match(/^tw-communes_([a-z]{2})(?:_([a-z]{2,8}))?$/); if (w) return `🏘 ${T('Communes')} · ${CMW()?.packName?.(id) || [w[1].toUpperCase(), w[2] ? w[2].toUpperCase() : ''].filter(Boolean).join(' · ')}`;
        const y = String(id).match(/^ty-bdnb_d([a-jxy]{2,3})$/); if (y) return `🏠 ${T('Âge des maisons')} · ${T('département {d}', {d: y[1].replace(/[a-jxy]/g, c => (c === 'x' ? 'A' : c === 'y' ? 'B' : String(c.charCodeAt(0) - 97)))})} (BDNB)`; // 🏠 lot Y : heritage-donnees-ouvertes-plus.js
        return T(OTHER[id] || id); };
    const approx = id => { const m = String(id).match(/^tk-patrimoine_([a-z]{2})$/); if (m) return SIZE[m[1]] || 0; if (osmCc(id)) return FLEUVES_OSM[osmCc(id)]?.[1] || 0; if (/^tw-/.test(String(id))) return CMW()?.approx?.(id) || 0; if (/^tu-/.test(String(id))) return ext.metros?.approx?.(id) || 0; return SIZE[id] || 0; };
    /* 🌊 les rivières d'OpenStreetMap, un pack par pays (tl-fleuves_osm_<pays> ; ODbL 1.0 ; .github/workflows/fleuves-bassins.yml « quoi : osm »,
     *  scripts/fleuves-bassins/osm.py) : le nom du pays et le poids du fichier déposé (25 décembre 2026 ; les ruisseaux comptent, sauf us, ca, br, au, ru)
     *  — heritage-diagram-fleuves.js les propose */
    const FLEUVES_OSM = {be: ['Belgique', 750000], ch: ['Suisse', 1300000], lu: ['Luxembourg', 110000], it: ['Italie', 4400000], es: ['Espagne', 4100000], de: ['Allemagne', 6400000],
        pt: ['Portugal', 1200000], nl: ['Pays-Bas', 570000], gb: ['Royaume-Uni', 4600000], ie: ['Irlande', 760000], ca: ['Canada', 4500000], dz: ['Algérie', 1100000], ma: ['Maroc', 1200000],
        tn: ['Tunisie', 140000], ar: ['Argentine', 3600000], us: ['États-Unis', 10000000], pl: ['Pologne', 3300000], at: ['Autriche', 2500000], cz: ['Tchéquie', 2200000], hu: ['Hongrie', 430000],
        ro: ['Roumanie', 990000], ua: ['Ukraine', 2300000], gr: ['Grèce', 590000], tr: ['Turquie', 1600000], am: ['Arménie', 230000], lb: ['Liban', 23000], vn: ['Viêt Nam', 960000],
        sn: ['Sénégal et Gambie', 400000], mg: ['Madagascar', 2500000], br: ['Brésil', 7200000], cl: ['Chili', 1600000], mx: ['Mexique', 3100000], au: ['Australie', 2300000],
        // toute l'Europe (Saint-Marin et le Vatican : dans le pack de l'Italie ; la Russie : seulement sa partie d'Europe, sans les ruisseaux)
        al: ['Albanie', 150000], ad: ['Andorre', 8100], by: ['Biélorussie', 1100000], ba: ['Bosnie-Herzégovine', 190000], bg: ['Bulgarie', 580000], hr: ['Croatie', 240000],
        cy: ['Chypre', 150000], dk: ['Danemark', 380000], ee: ['Estonie', 190000], fo: ['Îles Féroé', 86000], fi: ['Finlande', 1500000], is: ['Islande', 580000], im: ['Île de Man', 11000],
        xk: ['Kosovo', 70000], lv: ['Lettonie', 330000], li: ['Liechtenstein', 5500], lt: ['Lituanie', 470000], mt: ['Malte', 1900], md: ['Moldavie', 120000], mc: ['Monaco', 1000],
        me: ['Monténégro', 80000], mk: ['Macédoine du Nord', 72000], no: ['Norvège', 9200000], rs: ['Serbie', 330000], sk: ['Slovaquie', 1000000], si: ['Slovénie', 230000],
        se: ['Suède', 1900000], ge: ['Géorgie', 560000], az: ['Azerbaïdjan', 220000], ru: ['Russie d’Europe', 13000000]};
    // 🌍 le reste du monde : la table est dans heritage-diagram-fleuves.js (chargé avant)
    const MONDE = () => ext.fleuvesMonde;
    Object.entries(MONDE()?.neufs || {}).forEach(([cc, n]) => { FLEUVES_OSM[cc] = [n.nom, n.poids]; });
    const osmCc = id => (String(id).match(/^tl-fleuves_osm_([a-z]{2})$/) || [])[1] || '';
    const KNOWN = [...Object.keys(PAYS).map(c => `tk-patrimoine_${c}`), ...Object.keys(OTHER), ...Object.keys(FLEUVES_OSM).map(c => `tl-fleuves_osm_${c}`)];

    /* ─────────── l'état (local) et le sommaire en ligne (au clic seulement) ─────────── */
    let statusP = null, infoP = null, infoLu = null;
    const status = (fresh = false) => { if (fresh || !statusP) statusP = api('gp_status').catch(e => { statusP = null; throw e; }); return statusP; };
    const info = (fresh = false) => { if (fresh || !infoP) infoP = api('gp_dl_info').catch(() => ({packs: {}, offline: true})).then(r => (infoLu = r)); return infoP; };
    /** le sommaire déjà lu (au clic), sans rien demander à Internet ; null sinon */
    const known = () => (infoLu && !infoLu.offline ? infoLu : null);
    /** les packs installés (re : seulement ceux-là) */
    const installed = async (re = null) => Object.keys((await status().catch(() => null))?.packs || {}).filter(id => ID_RE.test(id) && (!re || re.test(id)));
    const changed = () => { statusP = null; try { root.dispatchEvent?.(new Event('lcnda:installs-changed')); } catch (_) {} redraw(); };
    root.addEventListener?.('lcnda:installs-changed', () => { statusP = null; });
    /* la page ouverte se redessine (chaque lot range sa page dans ext.maintenance) */
    const redraw = () => { const tab = A().state?.maintenanceTab; if (A().state?.module === 'maintenance' && tab && ext.maintenance?.[tab]) { try { ext.maintenance[tab](); } catch (_) {} } };

    /* ─────────── 📦 installer (un pack à la fois ; ↶ Annuler) ─────────── */
    let running = null;
    const progress = (id, txt) => root.document?.querySelectorAll(`[data-gp-progress="${id}"]`).forEach(el => { el.textContent = txt; });
    async function install(ids, {quiet = false, taille = 'petit'} = {}) {
        const grand = taille === 'grand';
        if (kiosk()) { toast(T('Mode consultation : rien ne se télécharge.'), 'error'); return false; }
        if (running) { toast(T('Un téléchargement est déjà en cours.')); return false; }
        const list = [].concat(ids).filter(id => ID_RE.test(id));
        const done = [];
        running = list;
        try {
            const on = await info(true);
            // 🌊 un pays pas encore fabriqué : on le dit, ce n’est pas une panne
            if (on && !on.offline && list.length && list.every(id => osmCc(id) && !on.packs?.[id])) { toast(T('« {name} » n’est pas encore en ligne.', {name: nameOf(list[0])})); return false; }
            for (const id of list) {
                if (!on?.packs?.[id]) throw new Error(on?.offline ? (on.error || T('Pas de connexion aux données en ligne.')) : T('« {name} » n’est pas encore en ligne.', {name: nameOf(id)}));
                if (grand && !on.packs[id].variants?.grand) throw new Error(T('Les grandes images de ce pack ne sont pas encore en ligne : réessaie plus tard.'));
                progress(id, '0 %');
                const s = await post('gp_dl_start', grand ? {id, taille} : {id}); if (s?.error) throw new Error(s.error);
                for (let fails = 0; ;) {
                    try { const r = await post('gp_dl_step', {id: s.id}); fails = 0; progress(id, `${Math.round(100 * r.received / Math.max(1, r.size))} %`); if (r.done) break; }
                    catch (e) { if (++fails >= 4) { await post('gp_dl_cancel', {id: s.id}).catch(() => {}); throw e; } await new Promise(res => setTimeout(res, 1500 * fails)); }
                }
                const f = await post('gp_dl_finish', {id: s.id}); if (f?.error) throw new Error(f.error);
                done.push(id);
            }
        } catch (e) { toast(T('L’installation n’a pas marché : {e}', {e: e?.message || String(e)}), 'error'); }
        finally { running = null; list.forEach(id => progress(id, '')); changed(); }
        if (done.length && !quiet) {
            const undo = async () => { for (const id of done.slice().reverse()) await post('gp_pack_undo', {id}).catch(() => {}); changed(); };
            const msg = done.length === 1 ? T('⤓ {name} installé.', {name: nameOf(done[0])}) : T('⤓ {n} packs installés.', {n: done.length});
            A().undoToast ? A().undoToast(msg, {undo, icon: '📦'}) : toast(msg, 'success');
        }
        return done.length === list.length;
    }
    /** « 🔎 Voir lesquels sont prêts » : lire le sommaire en ligne (au clic) */
    async function check() {
        const on = await info(true);
        if (on?.offline) toast(on.error || T('Pas de connexion aux données en ligne.'), 'error');
    }
    /** « 📦 Tout ce continent » : seulement les packs déjà en ligne et pas encore installés */
    async function installReady(ids) {
        if (kiosk()) { toast(T('Mode consultation : rien ne se télécharge.'), 'error'); return false; }
        const [on, have] = await Promise.all([info(true), installed()]);
        if (on?.offline) { toast(on.error || T('Pas de connexion aux données en ligne.'), 'error'); return false; }
        const want = ids.filter(id => ID_RE.test(id) && !have.includes(id)), ready = want.filter(id => on?.packs?.[id]);
        if (!ready.length) { toast(T('Aucun pays de ce continent n’est encore en ligne.')); return false; }
        const ok = await install(ready);
        if (ok && want.length > ready.length) toast(T('{n} pays pas encore en ligne : ils sont laissés de côté.', {n: want.length - ready.length}));
        return ok;
    }
    async function remove(id) {
        if (kiosk()) return;
        try { await post('gp_pack_remove', {id}); } catch (e) { toast(e.message, 'error'); return; }
        changed();
        const undo = async () => { await post('gp_pack_restore', {id}); changed(); };
        const msg = T('🗑 {name} retiré.', {name: nameOf(id)});
        A().undoToast ? A().undoToast(msg, {undo, redo: () => remove(id), icon: '🗑'}) : toast(msg);
    }
    /* ─────────── 🖼 les galeries : petites ou grandes images (le choix, au clic ; le sommaire en ligne n'est lu qu'à ce moment) ─────────── */
    const isGallery = id => /^tv-/.test(String(id)) && !/^tv-especes_/.test(String(id)); // 🐾🌱 les packs des espèces : une seule taille (320 px)
    const UI = () => root.LCNDA_UI || {};
    const seg = items => (UI().segmented ? UI().segmented({items, label: T('Taille des images')}) : `<span class="segmented" role="group" aria-label="${esc(T('Taille des images'))}">${items.map(i => `<button type="button"${i.on ? ' class="is-active"' : ''} ${i.attrs} aria-pressed="${i.on}"${i.disabled ? ' disabled' : ''}>${i.html}</button>`).join('')}</span>`);
    const segPick = b => (UI().segPick ? UI().segPick(b) : b.closest('.segmented')?.querySelectorAll('button').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); }));
    const TAILLE_LABEL = {petit: 'Petites images', grand: 'Grandes images'};
    /** 📦 installer une galerie : la fenêtre des deux tailles (ou tout de suite s'il n'y a que les petites) → true si installé */
    async function choose(id) {
        if (kiosk()) { toast(T('Mode consultation : rien ne se télécharge.'), 'error'); return false; }
        if (!isGallery(id)) return install(id);
        const [on, st] = await Promise.all([info(true), status(true).catch(() => null)]);
        const p = on?.packs?.[id], g = p?.variants?.grand, cur = st?.packs?.[id] ? (st.packs[id].taille || 'petit') : '';
        if (!p || !g || !ext.openDialog) {
            if (cur === 'petit' && p) { toast(T('Les grandes images de ce pack ne sont pas encore en ligne : réessaie plus tard.')); return false; }
            return install(id);
        }
        let pick = cur === 'petit' ? 'grand' : 'petit';
        const item = (t, size, rows) => ({on: pick === t, attrs: `data-gp-taille-pick="${t}"`,
            html: `${esc(T(TAILLE_LABEL[t]))} · ${esc(fmtSize(size))}${cur === t ? ` · ${esc(T('installé'))}` : ''}`, title: rows ? T('{n} images', {n: Number(rows).toLocaleString('fr-FR')}) : ''});
        return new Promise(resolve => {
            let started = false;
            const dg = ext.openDialog({eyebrow: T('📦 INSTALLER'), title: nameOf(id), submitLabel: T('Installer'),
                body: `<p class="ui-hint">${esc(T('Choisis la taille des images (tu pourras changer plus tard : il suffit de réinstaller dans l’autre taille).'))}</p>
                    <div data-gp-choice="${esc(id)}">${seg([item('petit', p.size, p.rows), item('grand', g.size, g.rows)])}</div>
                    <p class="muted"><small>${esc(T('Petites images : léger, pour reconnaître d’un coup d’œil. Grandes images : environ 4 à 5 fois plus lourd, pour voir les détails.'))}</small></p>`,
                onSubmit: () => { started = true; install(id, {taille: pick}).then(resolve, () => resolve(false)); return true; },
                onOpen: d => {
                    d.dataset.gpChoice = id;
                    d.addEventListener('click', e => { const b = e.target.closest('[data-gp-taille-pick]'); if (!b) return; e.preventDefault(); pick = b.dataset.gpTaillePick; segPick(b); });
                    d.addEventListener('close', () => { if (!started) resolve(false); });
                }});
            if (!dg) resolve(install(id));
        });
    }
    /** l'état d'une galerie installée : le badge de sa taille et « ↔ Changer la taille » (rempli dès que l'état local est lu) */
    const fillSizes = () => status().then(st => root.document?.querySelectorAll('[data-gp-taille]').forEach(el => {
        const t = st?.packs?.[el.dataset.gpTaille]?.taille; if (!t) return;
        el.textContent = T(TAILLE_LABEL[t] || TAILLE_LABEL.petit); el.hidden = false;
    })).catch(() => {});
    function sizeHtml(id) {
        if (!isGallery(id)) return '';
        setTimeout(fillSizes, 0);
        return `<span class="ui-badge" data-gp-taille="${esc(id)}" hidden></span>${kiosk() ? '' : ` <button type="button" class="button small secondary" data-gp-switch="${esc(id)}" title="${esc(T('Réinstaller ce pack en petites ou en grandes images'))}">↔ ${esc(T('Changer la taille'))}</button> <span class="muted" data-gp-progress="${esc(id)}"></span>`}`;
    }

    /** le bouton « 📦 Installer (≈ N Mo) » d'un ou de plusieurs packs ; rien en mode consultation */
    function offerHtml(ids, {label = ''} = {}) {
        const list = [].concat(ids).filter(id => ID_RE.test(id)); if (!list.length || kiosk()) return '';
        const size = list.reduce((n, id) => n + ((osmCc(id) && known()?.packs?.[id]?.size) || approx(id)), 0);
        const txt = label || (size ? T('Installer (≈ {s})', {s: fmtSize(size)}) : T('Installer'));
        return `<button type="button" class="button small secondary" data-gp-install="${esc(list.join(','))}">📦 ${esc(txt)}</button> <span class="muted" data-gp-progress="${esc(list[0])}"></span>`;
    }
    // 🖼 une galerie installée : sa taille d'images et « ↔ Changer la taille » avant le 🗑 (sizeHtml)
    const removeHtml = id => (kiosk() ? '' : `${isGallery(id) ? sizeHtml(id) + ' ' : ''}<button type="button" class="btn-link" data-gp-remove="${esc(id)}" title="${esc(T('Retirer ce pack'))}">🗑</button>`);
    if (root.document) root.document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-gp-install]'); if (b) { e.preventDefault(); b.disabled = true; const ids = b.dataset.gpInstall.split(',');
            (ids.length === 1 && isGallery(ids[0]) ? choose(ids[0]) : install(ids)).finally(() => { if (b.isConnected) b.disabled = false; }); return; }
        const w = e.target.closest?.('[data-gp-switch]'); if (w) { e.preventDefault(); w.disabled = true; choose(w.dataset.gpSwitch).finally(() => { if (w.isConnected) w.disabled = false; }); return; }
        const r = e.target.closest?.('[data-gp-remove]'); if (r) { e.preventDefault(); remove(r.dataset.gpRemove); }
    });

    /* ─────────── 🗂 Réglages → Données : la famille « gp » (app-listes-maj.js : file, pause, ↶, 🗑) ─────────── */
    const FAMILY = {id: 'gp', icon: '📦', theme: 'Lieux et histoire', tab: '', status: 'gp_status', info: 'gp_dl_info', pre: 'gp', finish: 'gp_dl_finish', body: k => ({id: k}), multi: true,
        source: 'Wikidata ; USGS ; BD TOPAGE (IGN, OFB) ; Natural Earth ; © les contributeurs d’OpenStreetMap (voir chaque pack)', licence: 'CC0 1.0, domaine public, Licence Ouverte 2.0, ODbL 1.0', url: 'https://github.com/victorbaissait/lcnda/releases',
        installed: (s, k) => !!s?.packs?.[k], built: (s, k) => s?.packs?.[k]?.built || '', size: (s, k) => s?.packs?.[k]?.size || 0, online: (i, k) => i?.packs?.[k],
        // 🏘 les communes du monde (des centaines de packs) : seulement celles qui sont installées ; les autres se choisissent dans « 🌍 Tous les pays… »
        itemsOf: (s, i) => [...new Set([...KNOWN, ...Object.keys(s?.packs || {}), ...Object.keys(i?.packs || {})])].filter(id => ID_RE.test(id) && (!/^tw-/.test(id) || !!s?.packs?.[id])
            // 🌍 les rivières du reste du monde (≈ 130 packs) : seulement celles installées ou déjà en ligne
            && (!MONDE()?.neufs?.[osmCc(id)] || !!s?.packs?.[id] || !!i?.packs?.[id]))
            .map(k => ({k, name: nameOf(k), what: [i?.packs?.[k]?.rows ? T('{n} lignes', {n: Number(i.packs[k].rows).toLocaleString('fr-FR')}) : '', s?.packs?.[k]?.taille ? T(TAILLE_LABEL[s.packs[k].taille] || TAILLE_LABEL.petit) : ''].filter(Boolean).join(' · '), approx: approx(k), licence: s?.packs?.[k]?.licence || i?.packs?.[k]?.licence || ''}))};
    function addFamily() { const M = ext.listesMaj; if (!M?.families || M.families.some(f => f.id === FAMILY.id)) return !!M?.families; M.families.push(FAMILY); return true; }
    if (root.document && !addFamily()) root.document.addEventListener('DOMContentLoaded', () => { if (!addFamily()) setTimeout(addFamily, 500); }, {once: true});

    ext.grandsPacks = {status, info, known, check, installReady, installed, install, choose, remove, offerHtml, removeHtml, sizeHtml, nameOf, approx, approxRows, fmtSize, FAMILY, KNOWN, ID_RE, FLEUVES_OSM};
})(typeof window !== 'undefined' ? window : globalThis);
