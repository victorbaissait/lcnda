/* LCNDA — 🐾 Espèces animales et 🌱 Plantes : chercher une espèce (nom français ou latin, ou dans le catalogue livré, par catégorie)
 * et voir sa fiche — noms, classification, description, taille, poids, longévité, statut UICN, domestication, photos libres (auteur,
 * licence, ↗) et carte des observations (GBIF).
 *  - Données : lib/especes_animales.php (Wikidata CC0, Wikipédia CC BY-SA 4.0, Commons CC0 / PD / CC BY / CC BY-SA, GBIF CC0 / CC BY 4.0),
 *    en ligne à la demande puis gardé sur l'ordinateur ; sans Internet : ce qui est gardé, et un message honnête.
 *  - Le catalogue livré (lib/especes-catalogue.json, lib/especes_pack.php) : ≈ 180 animaux (compagnie, ferme, basse-cour, races de France,
 *    faune, oiseaux, rivière et mer) et ≈ 200 plantes (potager, aromatiques, verger et vigne, cultures d'autrefois, arbres, fleurs,
 *    plantes d'intérieur, variétés anciennes et cépages) : on cherche et on choisit sans Internet.
 *  - 🌍 Le catalogue du monde (lib/especes_monde.php, assets/data/especes-monde.json.gz ; complet : pack tv-especes_monde) : faune sauvage,
 *    races domestiques de tous les pays (espèce, pays d'origine), plantes, variétés et cépages — Wikidata (CC0 ↗). On y cherche en tapant
 *    (sans accents ; français, latin, anglais, espagnol, allemand, italien, portugais, polonais, néerlandais), on filtre par groupe et par pays.
 *  - 📦 Le pack facultatif « photos et aires de répartition » (tv-especes_animaux, tv-especes_plantes : 📦 grands packs, app-grands-packs.js) :
 *    sans lui, la fiche montre textes et liens ↗ ; avec lui, une photo et la carte de répartition de chaque espèce (auteur, licence, ↗),
 *    et les observations GBIF — sans rien demander à Internet.
 *  - Où : 🧰 Données → 🌾 Champs, bêtes et plantes (deux cartes « lien » de LCNDA_EXT.dataLists), le bouton « 🐾 L'espèce » de la fiche
 *    d'un animal (heritage-pets.js : ext.especes.petButton), le bloc « 🌱 Plantes » de la fiche d'une personne et « 🌱 Relier une plante »
 *    de son menu ⋯ (lib/especes_plantes.php : une plante reliée à une personne, un lieu, une maison, un jardin ; ↶ Annuler).
 *  - Rien sur la famille ne part : seulement le nom tapé ou le numéro de l'espèce. Consultation et appareils invités : rien ne part.
 *  API : LCNDA_EXT.especes = {openSearch(texte, {petId, petName, kind, cat, personId}), openCard(qid, opts), petButton(data, petId), renderCard(card, opts)} ;
 *        LCNDA_EXT.plantes = {openSearch(texte, opts), openCard(qid, opts), openFamily()} (la même fenêtre, kind « plante »).
 *  Style : assets/css/especes-animales.css. Licences : docs/especes-animales.md. Essais : tests/test-especes-animales.js, tests/test-especes-plantes.js
 */
(() => {
    'use strict';
    const T = (s, v) => (typeof window !== 'undefined' && window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = (n, d = 2) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString('fr-FR', {maximumFractionDigits: d}) : '');
    /** UICN : le code de la catégorie (élément Wikidata du statut) */
    const IUCN = {Q211005: 'LC', Q719675: 'NT', Q278113: 'VU', Q11394: 'EN', Q219127: 'CR', Q239509: 'EW', Q237350: 'EX', Q3245245: 'DD', Q3350324: 'NE'};
    const iucnCode = qid => IUCN[qid] || '';
    /** une mesure : « 0,35 – 0,5 m (moy. 0,43) » */
    function fmtFact(f) {
        const u = f.unit && f.unit !== '?' ? ' ' + f.unit : '';
        if (f.lo != null && f.hi != null && f.lo !== f.hi) return `${num(f.lo)} – ${num(f.hi)}${u}` + (f.v != null && f.v !== f.lo && f.v !== f.hi ? ` (${T('moy.')} ${num(f.v)})` : '');
        return `${num(f.v)}${u}`;
    }
    const SPECIES_Q = {chien: 'chien', chat: 'chat', cheval: 'cheval', lapin: 'lapin', rongeur: 'cochon d’Inde', oiseau: '', poisson: '', reptile: '', ferme: '', sauvage: '', marin: '', autre: ''};
    /** l'espèce d'un animal de la base (heritage-pets.js) → la catégorie du catalogue montrée d'abord */
    const PET_CAT = {chien: 'compagnie', chat: 'compagnie', cheval: 'ferme', lapin: 'compagnie', rongeur: 'compagnie', oiseau: 'oiseaux', poisson: 'eau', reptile: 'sauvage', ferme: 'ferme', sauvage: 'sauvage', marin: 'eau'};
    const KIND = {
        animal: {icon: '🐾', title: '🐾 Espèces animales', ph: 'Renard roux, Vulpes vulpes, chouette…', pack: 'tv-especes_animaux',
            empty: 'Aucune espèce animale trouvée pour « {q} ».', hint: 'Tape le nom d’un animal, en français ou en latin (ex. renard roux, Vulpes vulpes).'},
        plante: {icon: '🌱', title: '🌱 Plantes', ph: 'Pommier, Malus domestica, tilleul…', pack: 'tv-especes_plantes',
            empty: 'Aucune plante trouvée pour « {q} ».', hint: 'Tape le nom d’une plante, en français ou en latin (ex. tilleul, Tilia cordata).'},
    };
    const kindOf = k => (k === 'plante' ? 'plante' : 'animal');
    /** filtre local d'une liste du catalogue (pour les essais et la recherche hors ligne) */
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const filterCatalog = (rows, q = '', cat = '') => rows.filter(r => (!cat || r.cat === cat) && (!fold(q) || fold(`${r.fr} ${r.la}`).includes(fold(q))));
    /** 🌍 le drapeau d'un pays (code ISO) */
    const flag = cc => (/^[A-Z]{2}$/.test(String(cc || '')) ? String.fromCodePoint(...[...cc].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : '');
    let dnCache = null;
    const countryName = (cc, lang) => { try { if (!dnCache || dnCache.lang !== lang) dnCache = {lang, dn: new Intl.DisplayNames([lang || 'fr'], {type: 'region'})}; return dnCache.dn.of(cc) || cc; } catch (_) { return cc; } };
    /** 🌍 une ligne du catalogue du monde : « 🐕 Races domestiques · chien · 🇫🇷 France » */
    const mondeBits = (r, groups = [], lang = 'fr') => {
        const g = (groups || []).find(x => x[0] === r.g);
        return [g ? `${g[1]} ${T(g[2])}` : '', r.esp ? T(r.esp) : '', ...(r.pays || []).slice(0, 3).map(cc => `${flag(cc)} ${countryName(cc, lang)}`)].filter(Boolean);
    };
    /** les autres noms d'une ligne qui contiennent ce qu'on a tapé (« Red fox » pour « red fox ») */
    const matchedName = (r, q) => { const f = fold(q); if (!f) return ''; if (fold(`${r.fr} ${r.la}`).includes(f)) return ''; return [...Object.values(r.names || {}), ...(r.alt || []), r.w || ''].find(n => n && fold(n).includes(f)) || ''; };
    if (typeof module !== 'undefined' && module.exports) { module.exports = {fmtFact, iucnCode, SPECIES_Q, PET_CAT, KIND, filterCatalog, fold, flag, countryName, mondeBits, matchedName}; }
    if (typeof window === 'undefined') return;

    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const toast = (m, k) => A().toast?.(m, k);
    const noNet = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const api = (a, q = {}) => A().api(a, q);
    const post = async (a, body) => { const r = await A().api(a, {}, {method: 'POST', body}); return r && r.result && typeof r.result === 'object' ? r.result : r; };
    const imgUrl = f => 'api.php?action=esp_img&f=' + encodeURIComponent(f);
    const pimgUrl = (k, f) => `api.php?action=esp_pimg&k=${encodeURIComponent(k)}&f=${encodeURIComponent(f)}`;
    const srcOf = ph => (ph.pfile ? pimgUrl(ph.pack, ph.pfile) : ph.file ? imgUrl(ph.file) : noNet() ? '' : ph.thumb);
    const ext_ = (url, label) => url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : esc(label);
    const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

    /* ═════════ la fiche d'une espèce ═════════ */
    function photosHtml(list, cls = '') {
        return list.map(ph => { const src = srcOf(ph); return `<figure class="esp-fig ${cls}${ph.pfile ? ' is-pack' : ''}">${src ? `${ph.page ? `<a href="${esc(ph.page)}" target="_blank" rel="noopener noreferrer">` : ''}<img src="${esc(src)}" alt="${esc(ph.desc || ph.title)}" loading="lazy" referrerpolicy="no-referrer">${ph.page ? '</a>' : ''}` : `<div class="esp-noimg">${esc(T('Image pas encore gardée sur cet ordinateur.'))}</div>`}
            <figcaption><span class="esp-auth">© ${esc(ph.author)}</span> · ${ph.licence_url ? ext_(ph.licence_url, ph.licence) : esc(ph.licence)}${ph.page ? ' · ' + ext_(ph.page, 'Commons') : ''}${ph.pfile ? ` <span class="esp-tag" title="${esc(T('Image du pack « photos et aires de répartition », sur cet ordinateur'))}">📦</span>` : ''}</figcaption></figure>`; }).join('');
    }
    function renderCard(c, opts = {}) {
        const kind = kindOf(c.catalog?.kind || opts.kind || (c.kingdom === 'Plantae' ? 'plante' : 'animal'));
        const n = c.names || {}, st = c.status, code = st ? iucnCode(st.qid) : '';
        const facts = (c.facts || []).map(f => `<div><dt>${esc(T(f.label))}${f.sex ? ` <small class="muted">(${esc(f.sex)})</small>` : ''}</dt><dd>${esc(fmtFact(f))}</dd></div>`).join('');
        const cls = (c.classification || []).map(x => `<li><span class="muted">${esc(T(x.rank))}</span> ${x.key ? ext_('https://www.gbif.org/species/' + x.key, x.name) : esc(x.name)}</li>`).join('');
        const wp = c.wikipedia;
        const srcs = Object.values(c.sources || {}).map(s => `<li>${ext_(s.url, s.label)} — ${esc(s.licence)}</li>`).join('');
        const pet = opts.petId && kind === 'animal' ? `<div class="esp-petbar"><button type="button" class="button" data-esp-setpet="${esc(c.qid)}" data-esp-label="${esc(n.fr || n.la)}">✓ ${esc(T('C’est l’espèce de {nm}', {nm: opts.petName || T('cet animal')}))}</button></div>` : '';
        const link = kind === 'plante' && !noNet() ? `<div class="esp-petbar"><button type="button" class="button" data-esp-linkplant="${esc(c.qid)}" data-esp-label="${esc(n.fr || n.la)}" data-esp-la="${esc(n.la || '')}">🌱 ${esc(opts.personName ? T('Relier à {nm}', {nm: opts.personName}) : T('Relier cette plante…'))}</button></div>` : '';
        const notAnimal = kind === 'animal' && c.animal === false, notPlant = kind === 'plante' && c.kingdom && c.kingdom !== 'Plantae';
        const noPhoto = kind === 'plante' ? T('Pas de photo de cette plante sur l’ordinateur.') : T('Pas de photo sous licence libre trouvée (CC0, domaine public, CC BY, CC BY-SA).');
        const packHint = c.minimal && !c.pack?.photo ? `<p class="muted esp-packhint">${esc(T('Les photos et les aires de répartition viennent avec le pack « photos et aires de répartition » (facultatif).'))}</p>` : '';
        return `<article class="esp-card${c.minimal ? ' is-minimal' : ''}" data-esp-card="${esc(c.qid)}" data-esp-kind="${kind}">
            <header class="esp-head"><div><h3>${esc(cap(n.fr || n.la || c.qid))}</h3>${n.la ? `<p class="esp-latin"><i>${esc(n.la)}</i>${c.rank ? ` · ${esc(c.rank)}` : ''}</p>` : ''}
                ${n.other?.length ? `<p class="esp-other"><span class="muted">${esc(T('Aussi appelé'))} :</span> ${esc(n.other.join(', '))}</p>` : ''}</div>
                <div class="esp-badges">${st ? `<span class="esp-iucn esp-iucn-${esc(code || 'x')}" title="${esc(T('Statut de conservation UICN, d’après Wikidata'))}">${code ? `<b>${esc(code)}</b> ` : ''}${esc(st.label)}</span>` : ''}
                ${c.domestic ? `<span class="esp-tag">🏠 ${esc(T('animal domestique'))}</span>` : ''}${c.sorte === 'race' || c.catalog?.sorte === 'race' ? `<span class="esp-tag">${esc(T('race'))}</span>` : ''}${c.catalog?.sorte === 'variete' ? `<span class="esp-tag">${esc(T('variété'))}</span>` : ''}${(c.catalog?.g || c.catalog?.pays?.length ? mondeBits(c.catalog, MONDE[kind]?.groups || [], uiLang()) : []).map(b => `<span class="esp-tag is-monde">${esc(b)}</span>`).join('')}
                ${notAnimal ? `<span class="esp-tag is-warn">${esc(T('Pas un animal (règne : {k})', {k: c.kingdom}))}</span>` : ''}${notPlant ? `<span class="esp-tag is-warn">${esc(T('Pas une plante (règne : {k})', {k: c.kingdom}))}</span>` : ''}</div></header>
            ${pet}${link}
            ${c.minimal ? `<p class="esp-off" data-esp-minimal>${esc(T('Fiche courte (catalogue de l’app) : la fiche complète se charge quand l’ordinateur est connecté à Internet.'))}</p>` : ''}
            ${c.partial?.length ? `<p class="esp-off">${esc(T('Pas tout chargé ({s} : site très demandé ou pas de connexion) — réessaie plus tard avec « ↻ Mettre à jour ».', {s: c.partial.join(', ')}))}</p>` : ''}
            ${c.photos?.length ? `<div class="esp-photos">${photosHtml(c.photos)}</div>` : c.minimal ? packHint : `<p class="muted">${esc(noPhoto)}</p>`}
            <div class="esp-grid">
              <section class="esp-sec"><h4>📖 ${esc(T('Description'))}</h4>${c.desc ? `<p>${esc(cap(c.desc))}. <small class="muted">${c.minimal ? esc(T('catalogue de l’app')) : ext_('https://www.wikidata.org/wiki/' + c.qid, 'Wikidata')}</small></p>` : ''}
                ${wp?.text ? `<div class="esp-wp">${wp.text.split('\n').map(p => `<p>${esc(p)}</p>`).join('')}<p class="esp-src">— ${ext_(wp.url, T('Wikipédia : « {t} »', {t: wp.title}))}, ${ext_('https://creativecommons.org/licenses/by-sa/4.0/deed.fr', 'CC BY-SA 4.0')}</p></div>` : ''}
                ${c.minimal ? `<p class="muted">${esc(T('Pour en savoir plus : les liens en bas de la fiche.'))}</p>` : ''}</section>
              ${facts ? `<section class="esp-sec"><h4>📏 ${esc(T('Taille, poids, longévité'))}</h4><dl class="esp-dl">${facts}</dl><p class="esp-src">${ext_('https://www.wikidata.org/wiki/' + c.qid, 'Wikidata')} (CC0)</p></section>` : ''}
              ${cls ? `<section class="esp-sec"><h4>🧬 ${esc(T('Classification'))}</h4><ul class="esp-cls">${cls}</ul><p class="esp-src">${ext_('https://doi.org/10.15468/39omei', 'GBIF Backbone Taxonomy')} (CC BY 4.0)</p></section>` : ''}
              ${kind === 'animal' && !c.minimal ? `<section class="esp-sec"><h4>🏠 ${esc(T('Domestication'))}</h4><p>${c.domestic ? esc(T('Espèce domestiquée.')) : esc(T('Pas notée comme domestiquée sur Wikidata.'))}</p>
                ${c.kinds?.length ? `<p><span class="muted">${esc(T('Nature'))} :</span> ${esc(c.kinds.join(', '))}</p>` : ''}${c.uses?.length ? `<p><span class="muted">${esc(T('Usages'))} :</span> ${esc(c.uses.join(', '))}</p>` : ''}
                ${st ? `<p><span class="muted">${esc(T('Statut UICN'))} :</span> ${esc(st.label)}${c.iucn_id ? ' · ' + ext_('https://www.iucnredlist.org/species/' + c.iucn_id, T('Liste rouge UICN')) : ''}</p>` : ''}</section>` : ''}
              ${kind === 'plante' && (c.kinds?.length || c.uses?.length || st) ? `<section class="esp-sec"><h4>🌱 ${esc(T('Nature et usages'))}</h4>
                ${c.kinds?.length ? `<p><span class="muted">${esc(T('Nature'))} :</span> ${esc(c.kinds.join(', '))}</p>` : ''}${c.uses?.length ? `<p><span class="muted">${esc(T('Usages'))} :</span> ${esc(c.uses.join(', '))}</p>` : ''}
                ${st ? `<p><span class="muted">${esc(T('Statut UICN'))} :</span> ${esc(st.label)}</p>` : ''}</section>` : ''}
            </div>
            <section class="esp-sec esp-mapsec"><h4>🗺 ${esc(kind === 'plante' ? T('Où elle pousse') : T('Où la trouver'))}</h4>
              ${c.range?.length ? `<div class="esp-range">${photosHtml(c.range, 'is-range')}</div>` : ''}
              <div class="esp-map" data-esp-map="${esc(c.qid)}"><p class="muted">${esc(T('Carte des observations…'))}</p></div></section>
            <footer class="esp-foot"><p class="esp-links">${(c.links || []).map(l => ext_(l.url, l.label)).join(' · ')}</p>
              <details class="esp-sources"><summary>${esc(T('Sources et licences'))}</summary><ul>${srcs}</ul>${c.refused ? `<p class="muted">${esc(T('{n} image(s) écartée(s) : licence non libre ou inconnue.', {n: c.refused}))}</p>` : ''}</details>
              <p class="muted esp-when" data-esp-when></p></footer></article>`;
    }
    async function loadMap(host, qid) {
        const box = host.querySelector(`[data-esp-map="${CSS.escape(qid)}"]`); if (!box) return;
        let r; try { r = await api('esp_map', {qid}); } catch (e) { r = {ok: false, message: e.message}; }
        if (!r.ok) { box.innerHTML = `<p class="muted">${esc(r.nokey ? T('Pas d’observations connues pour cette espèce.') : r.message || T('Carte indisponible.'))}</p>`; return; }
        const pts = (r.points || []).map(p => ({lat: p.lat, lon: p.lon, n: p.n > 1 ? p.n : '', label: T('{n} observation(s)', {n: p.n})}));
        const map = pts.length && ext.miniMap ? ext.miniMap(pts, [], {height: window.innerWidth < 600 ? 640 : 340, ...(noNet() ? {bg: 'offline'} : {})}) : `<p class="muted">${esc(T('Aucune observation sous licence CC0 ou CC BY.'))}</p>`;
        let dn = null; try { dn = new Intl.DisplayNames([document.documentElement.lang || 'fr'], {type: 'region'}); } catch (_) {}
        const top = (r.countries || []).slice(0, 8).map(([cc, n]) => `${dn?.of(cc) || cc} (${num(n, 0)})`).join(', ');
        const lic = Object.entries(r.licences || {}).map(([k, v]) => `${k} : ${num(v, 0)}`).join(' · ');
        box.innerHTML = `${map}<p class="esp-src">${esc(T('{s} observations montrées (sur {t} sous CC0 ou CC BY 4.0), {c} pays, {d} jeux de données.', {s: num(r.shown, 0), t: num(r.total, 0), c: (r.countries || []).length, d: r.datasets || 0}))} ${lic ? `(${esc(lic)})` : ''}${top ? `<br>${esc(T('Surtout'))} : ${esc(top)}.` : ''}
            — ${ext_(r.url, T('GBIF.org ({d}), recherche d’observations', {d: r.date || ''}))}${r.from_pack ? ` · <span class="muted">📦 ${esc(T('du pack, sur cet ordinateur'))}</span>` : r.cached ? ` · <span class="muted">${esc(T('déjà gardée'))}</span>` : ''}</p>`;
    }
    function stamp(host, r) {
        const w = host.querySelector('[data-esp-when]'); if (!w) return;
        if (r.minimal) { w.textContent = ''; return; }
        const d = r.fetched_at ? new Date(r.fetched_at * 1000).toLocaleDateString('fr-FR') : '';
        w.innerHTML = `${esc(r.stale ? T('Hors ligne : fiche gardée le {d} (peut-être ancienne).', {d}) : r.cached ? T('Fiche gardée sur cet ordinateur le {d}.', {d}) : T('Fiche chargée le {d} et gardée sur cet ordinateur.', {d}))}${noNet() ? '' : ` <button type="button" class="button small secondary" data-esp-fresh="${esc(host.querySelector('[data-esp-card]')?.dataset.espCard || '')}">↻ ${esc(T('Mettre à jour'))}</button>`}`;
    }

    /* ═════════ la fenêtre : chercher, le catalogue, la fiche ═════════ */
    let cur = null; // {dlg, opts, kind, cat, tab}
    const thumbOf = (r, kind) => (r.pimg ? `<img src="${esc(pimgUrl(kind, r.pimg))}" alt="" loading="lazy">` : r.img ? `<img src="${esc(imgUrl(r.img))}" alt="" loading="lazy">` : `<span class="esp-hit-ic" aria-hidden="true">${KIND[kind].icon}</span>`);
    const listHtml = (rows, opts, kind) => rows.length ? `<ul class="esp-results">${rows.map(r => `<li><button type="button" class="esp-hit" data-esp-hit="${esc(r.qid)}">${thumbOf(r, kind)}<span><b>${esc(cap(r.fr || r.la || r.qid))}</b>${r.la && r.la !== r.fr ? ` <i>${esc(r.la)}</i>` : ''}<small class="muted">${esc(r.desc || catLabel(kind, r.cat) || '')}</small>${monHtml(r)}</span>${r.cached ? `<span class="esp-tag">${esc(T('déjà gardée'))}</span>` : ''}${r.sorte === 'race' ? `<span class="esp-tag">${esc(T('race'))}</span>` : r.sorte === 'variete' ? `<span class="esp-tag">${esc(T('variété'))}</span>` : ''}</button>${opts.petId && kind === 'animal' ? `<button type="button" class="button small secondary" data-esp-setpet="${esc(r.qid)}" data-esp-label="${esc(r.fr || r.la)}">${esc(T('Choisir'))}</button>` : ''}</li>`).join('')}</ul>` : '';
    let CATS = {animal: [], plante: []};
    let MONDE = {animal: null, plante: null};
    const uiLang = () => document.documentElement.lang || 'fr';
    const monHtml = r => { const bits = r.g || r.pays?.length ? mondeBits(r, MONDE[cur?.kind || 'animal']?.groups || [], uiLang()) : []; const alt = cur?.q ? matchedName(r, cur.q) : '';
        return bits.length || alt ? `<small class="esp-meta">${bits.map(b => `<span>${esc(b)}</span>`).join('')}${alt ? `<span class="esp-alt">« ${esc(alt)} »</span>` : ''}</small>` : ''; };
    /** 🌍 la barre du catalogue du monde : groupe, pays (races et variétés), nombre, source ↗ */
    function paintMonde(info) {
        if (!cur) return; if (info) MONDE[cur.kind] = info;
        const box = cur.dlg.querySelector('[data-esp-filters]'), m = MONDE[cur.kind]; if (!box) return;
        if (!m?.ok) { box.innerHTML = ''; return; }
        const lang = uiLang(), n = v => Number(v || 0).toLocaleString(lang);
        const pays = (m.pays || []).map(([cc, k]) => ({cc, k, name: countryName(cc, lang)})).sort((a, b) => a.name.localeCompare(b.name, lang));
        box.innerHTML = `<label class="esp-flt"><span>${esc(T('Groupe'))}</span><select data-esp-g><option value="">${esc(T('Tous les groupes'))}</option>${(m.groups || []).map(([k, ic, l, c]) => `<option value="${esc(k)}"${cur.g === k ? ' selected' : ''}>${ic} ${esc(T(l))} (${n(c)})</option>`).join('')}</select></label>
            ${pays.length ? `<label class="esp-flt"><span>${esc(T('Pays d’origine'))}</span><select data-esp-pays><option value="">${esc(T('Tous les pays'))}</option>${pays.map(p => `<option value="${esc(p.cc)}"${cur.pays === p.cc ? ' selected' : ''}>${flag(p.cc)} ${esc(p.name)} (${n(p.k)})</option>`).join('')}</select></label>` : ''}
            <p class="esp-mondesrc muted">🌍 ${esc(T('{n} espèces, races et variétés du monde', {n: n(m.rows)}))}${m.full ? '' : ` (${esc(T('les plus connues'))})`} · Wikidata <a href="${esc(m.source?.url || 'https://www.wikidata.org/wiki/Wikidata:Licensing')}" target="_blank" rel="noopener noreferrer">${esc(m.source?.licence || 'CC0 1.0')} ↗</a>${m.built ? ` · ${esc(m.built)}` : ''}${!m.full && !noNet() && ext.grandsPacks?.offerHtml ? ` · ${ext.grandsPacks.offerHtml(m.pack || 'tv-especes_monde', {label: T('Installer toutes les espèces')})}` : ''}</p>`;
    }
    const catLabel = (kind, cat) => { const c = (CATS[kind] || []).find(x => x[0] === cat); return c ? T(c[2]) : ''; };
    const catsHtml = (kind, on) => `<div class="esp-cats" role="group" aria-label="${esc(T('Catégories'))}"><button type="button" class="esp-cat${on ? '' : ' is-on'}" data-esp-cat="" aria-pressed="${!on}">${esc(T('Tout'))}</button>${(CATS[kind] || []).map(([k, ic, l]) => `<button type="button" class="esp-cat${on === k ? ' is-on' : ''}" data-esp-cat="${esc(k)}" aria-pressed="${on === k}">${ic} ${esc(T(l))}</button>`).join('')}</div>`;
    async function paintPack() {
        if (!cur) return; const box = cur.dlg.querySelector('[data-esp-packbar]'); if (!box) return;
        let r; try { r = await api('esp_pack_info'); } catch (_) { r = null; }
        if (!cur || !box.isConnected) return;
        const p = r?.packs?.[cur.kind], gp = ext.grandsPacks;
        if (p?.installed) {
            box.innerHTML = `📦 ${esc(T('Photos et aires de répartition installées ({d}) : {n} photos, {m} cartes.', {d: p.built || '?', n: p.photos || 0, m: p.ranges || 0}))}${!noNet() && gp?.removeHtml ? ' ' + gp.removeHtml(p.id) : ''}`;
            box.classList.add('is-on');
        } else {
            box.classList.remove('is-on');
            box.innerHTML = `${esc(T('Sans le pack, les fiches montrent les textes et les liens ↗.'))} ${noNet() ? `<span class="muted">${esc(T('Mode consultation : rien ne se télécharge.'))}</span>` : (gp?.offerHtml ? gp.offerHtml(p?.id || KIND[cur.kind].pack, {label: gp.approx?.(KIND[cur.kind].pack) ? T('Installer les photos et aires de répartition (≈ {s})', {s: gp.fmtSize(gp.approx(KIND[cur.kind].pack))}) : T('Installer les photos et aires de répartition')}) : '')}`;
        }
    }
    /** les catégories du catalogue (une fois) ; une recherche tapée vaut pour « Tout » */
    function paintCats(cats) {
        if (!cur) return; if (cats) CATS[cur.kind] = cats;
        const c = cur.dlg.querySelector('[data-esp-cats]'); if (c && (CATS[cur.kind] || []).length) c.innerHTML = catsHtml(cur.kind, cur.cat);
    }
    /** en tapant : seulement les catalogues de l'ordinateur (rapide, sans Internet) ; « Chercher » (Entrée) demande aussi Wikidata */
    let liveT = 0, liveN = 0;
    function liveSearch(text) {
        clearTimeout(liveT);
        liveT = setTimeout(() => runSearch(text, {local: true}), 220);
    }
    async function runSearch(text, {local = false} = {}) {
        if (!cur) return;
        const my = ++liveN;
        cur.q = text.trim();
        if (text.trim().length >= 2 && cur.cat) { cur.cat = ''; paintCats(); }
        const body = cur.dlg.querySelector('[data-esp-body]'), note = cur.dlg.querySelector('[data-esp-note]'), kind = cur.kind;
        cur.tab = 'search'; paintTabs();
        body.innerHTML = `<p class="muted">${esc(T('Recherche…'))}</p>`; note.textContent = '';
        const long = text.trim().length >= 2, flt = {...(cur.g ? {g: cur.g} : {}), ...(cur.pays ? {pays: cur.pays} : {})};
        const online = long && !local && !cur.g && !cur.pays;
        let r; try { r = await api(online ? 'esp_search' : 'esp_catalog', online ? {q: text, kind} : {kind, cat: long || cur.g || cur.pays ? '' : cur.cat || '', ...(long ? {q: text} : {}), ...flt}); } catch (e) { r = {ok: false, rows: [], message: e.message}; }
        if (!cur || my !== liveN) return;
        if (r.cats) paintCats(r.cats);
        if (r.monde && !MONDE[kind]) paintMonde(r.monde);
        const rows = r.rows || [];
        if (online && (r.offline || r.no_net)) note.textContent = r.no_net ? T('Mode consultation : rien n’est demandé sur Internet, seulement le catalogue et les espèces déjà gardées sur cet ordinateur.') : T('Hors ligne : seulement le catalogue et les espèces déjà gardées sur cet ordinateur.') + (r.message ? ' (' + r.message + ')' : '');
        body.innerHTML = listHtml(rows, cur.opts, kind) || `<p class="muted">${esc(long ? T(KIND[kind].empty, {q: text.trim()}) : T(KIND[kind].hint))}</p>`;
    }
    async function showCard(qid, fresh = false) {
        if (!cur) return; clearTimeout(liveT); liveN++; const body = cur.dlg.querySelector('[data-esp-body]'), note = cur.dlg.querySelector('[data-esp-note]');
        body.innerHTML = `<p class="muted">${esc(T('Chargement de la fiche…'))}</p>`; note.textContent = '';
        let r; try { r = await api('esp_card', {qid, kind: cur.kind, ...(fresh ? {fresh: 1} : {})}); } catch (e) { r = {ok: false, message: e.message}; }
        if (!cur) return;
        const back = `<button type="button" class="button small secondary esp-back" data-esp-back>← ${esc(cur.kind === 'plante' ? T('Chercher une autre plante') : T('Chercher une autre espèce'))}</button>`;
        const card = r.ok ? r.card : r.fallback;
        if (!card) { body.innerHTML = `${back}<p class="esp-off">${esc(r.no_net || r.kiosk ? T('Cette espèce n’est pas encore gardée sur cet ordinateur, et rien n’est demandé sur Internet en mode consultation.') : T('Fiche indisponible : {m}', {m: r.message || T('pas de connexion à Internet')}))}</p>`; return; }
        if (!r.ok) note.textContent = r.no_net || r.kiosk ? T('Mode consultation : rien n’est demandé sur Internet, seulement le catalogue et ce qui est déjà sur cet ordinateur.') : T('Hors ligne : la fiche courte du catalogue.') + (r.message ? ' (' + r.message + ')' : '');
        body.innerHTML = back + renderCard({...card, minimal: card.minimal || !r.ok}, {...cur.opts, kind: cur.kind});
        stamp(body, r.ok ? r : {minimal: true}); loadMap(body, qid);
    }
    /* 🌱 les plantes de la famille (onglet de la fenêtre des plantes) */
    const placeOf = r => [r.person_name ? `👤 ${r.person_id ? `<button type="button" class="table-link" data-h-person="${Number(r.person_id)}">${esc(r.person_name)}</button>` : esc(r.person_name)}` : '', r.place_name ? `📍 ${esc(r.place_name)}` : '', r.house_name ? `🏠 ${esc(r.house_name)}` : '', r.garden ? `🌿 ${esc(r.garden)}` : ''].filter(Boolean).join(' · ');
    const familyHtml = rows => rows.length ? `<ul class="esp-results esp-family">${rows.map(r => `<li data-esp-plantrow="${r.id}"><button type="button" class="esp-hit" data-esp-hit="${esc(r.qid)}"><span class="esp-hit-ic" aria-hidden="true">🌱</span><span><b>${esc(cap(r.label || r.qid))}</b>${r.la ? ` <i>${esc(r.la)}</i>` : ''}<small class="muted">${esc([r.since ? T('depuis {d}', {d: r.since}) : '', r.note].filter(Boolean).join(' — '))}</small></span></button><span class="esp-plantwhere">${placeOf(r)}</span>${noNet() ? '' : `<button type="button" class="icon-button small" data-esp-plantdel="${r.id}" title="${esc(T('Retirer ce lien'))}" aria-label="${esc(T('Retirer ce lien'))}">🗑</button>`}</li>`).join('')}</ul>`
        : `<p class="muted">${esc(T('Aucune plante reliée pour l’instant : ouvre la fiche d’une plante, puis « 🌱 Relier cette plante… ».'))}</p>`;
    async function showFamily() {
        if (!cur) return; cur.tab = 'family'; paintTabs();
        const body = cur.dlg.querySelector('[data-esp-body]');
        let r; try { r = await api('esp_plants', cur.opts.personId ? {person_id: cur.opts.personId} : {}); } catch (e) { r = {rows: [], error: e.message}; }
        if (!cur) return;
        body.innerHTML = r.error ? `<p class="esp-off">${esc(r.error)}</p>` : familyHtml(r.rows || []);
    }
    function paintTabs() {
        if (!cur) return;
        cur.dlg.querySelectorAll('[data-esp-tab]').forEach(b => { const on = b.dataset.espTab === (cur.tab || 'search'); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    }
    function openSearch(text = '', opts = {}) {
        const o = ext.openDialog || A().openDialog; if (!o) return;
        const kind = kindOf(opts.kind), K = KIND[kind];
        const forWho = opts.petId && kind === 'animal' ? `<p class="esp-forpet">${esc(T('Choisir l’espèce de {nm}', {nm: opts.petName || T('cet animal')}))}</p>` : opts.personId && kind === 'plante' ? `<p class="esp-forpet">${esc(T('Une plante pour {nm}', {nm: opts.personName || T('cette personne')}))}</p>` : '';
        const dlg = o({eyebrow: T('🧰 Données'), title: T(K.title), wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="esp-search" data-esp-form role="search"><input type="search" data-esp-q value="${esc(text)}" placeholder="${esc(T(K.ph))}" aria-label="${esc(T('Nom de l’espèce'))}" autocomplete="off"><button type="button" class="button" data-esp-go>${esc(T('Chercher'))}</button></div>
                ${forWho}${kind === 'plante' ? `<div class="esp-tabs" role="group"><button type="button" class="esp-cat is-on" data-esp-tab="search" aria-pressed="true">📚 ${esc(T('Catalogue'))}</button><button type="button" class="esp-cat" data-esp-tab="family" aria-pressed="false">🌱 ${esc(opts.personId ? T('Ses plantes') : T('Plantes de la famille'))}</button></div>` : ''}
                <div data-esp-cats></div><div class="esp-filters" data-esp-filters></div><p class="esp-packbar" data-esp-packbar aria-live="polite"></p>
                <p class="esp-note muted" data-esp-note aria-live="polite"></p><div class="esp-body" data-esp-body></div>
                <p class="esp-privacy muted">${esc(T('Seul le nom tapé part sur Internet (Wikidata, Wikimedia Commons, Wikipédia, GBIF) : rien sur ta famille ni sur tes animaux. Ce qui est trouvé est gardé sur cet ordinateur.'))}</p>`});
        dlg.classList.add('esp-dialog');
        cur = {dlg, opts, kind, cat: opts.cat || (opts.petSpecies ? PET_CAT[opts.petSpecies] || '' : ''), tab: 'search', g: opts.g || '', pays: opts.pays || '', q: ''};
        const onInstall = () => { if (cur?.dlg === dlg) { paintPack(); const card = dlg.querySelector('[data-esp-card]'); if (card) showCard(card.dataset.espCard); else if (cur.tab === 'search') runSearch(input.value); } };
        window.addEventListener('lcnda:installs-changed', onInstall);
        dlg.addEventListener('close', () => { window.removeEventListener('lcnda:installs-changed', onInstall); if (cur?.dlg === dlg) cur = null; });
        const input = dlg.querySelector('[data-esp-q]');
        // pas le formulaire de la fenêtre : la recherche a son propre « Chercher » (Entrée)
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(liveT); runSearch(input.value); } });
        input.addEventListener('input', () => { if (cur?.dlg === dlg && (input.value.trim().length >= 2 || !input.value.trim())) liveSearch(input.value); });
        dlg.addEventListener('change', e => {
            const sg = e.target.closest?.('[data-esp-g]'), sp = e.target.closest?.('[data-esp-pays]'); if (!sg && !sp) return;
            if (sg) cur.g = sg.value; if (sp) cur.pays = sp.value;
            if (cur.cat && (cur.g || cur.pays)) { cur.cat = ''; paintCats(); }
            runSearch(input.value, {local: true});
        });
        dlg.addEventListener('click', async e => {
            const hit = e.target.closest('[data-esp-hit]'); if (hit) { showCard(hit.dataset.espHit); return; }
            if (e.target.closest('[data-esp-go]')) { runSearch(input.value); return; }
            if (e.target.closest('[data-esp-back]')) { runSearch(input.value); return; }
            const ct = e.target.closest('[data-esp-cat]'); if (ct) { cur.cat = ct.dataset.espCat; if (cur.cat && (cur.g || cur.pays)) { cur.g = ''; cur.pays = ''; paintMonde(); } dlg.querySelectorAll('[data-esp-cat]').forEach(b => { const on = b === ct; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); }); runSearch(input.value); return; }
            const tb = e.target.closest('[data-esp-tab]'); if (tb) { if (tb.dataset.espTab === 'family') showFamily(); else runSearch(input.value); return; }
            const fr = e.target.closest('[data-esp-fresh]'); if (fr) { showCard(fr.dataset.espFresh, true); return; }
            const lp = e.target.closest('[data-esp-linkplant]'); if (lp) { linkPlant({qid: lp.dataset.espLinkplant, label: lp.dataset.espLabel, la: lp.dataset.espLa}, cur?.opts || {}); return; }
            const pd = e.target.closest('[data-esp-plantdel]'); if (pd) { removePlant(Number(pd.dataset.espPlantdel)); return; }
            const sp = e.target.closest('[data-esp-setpet]'); if (sp && cur?.opts.petId) { await setPet(cur.opts.petId, sp.dataset.espSetpet, sp.dataset.espLabel, cur.opts.petName); dlg.close(); }
        });
        paintPack();
        if (CATS[kind]?.length && MONDE[kind]) { paintCats(); paintMonde(); } else api('esp_catalog', {kind, cat: '-'}).then(r => { if (cur?.dlg === dlg) { if (r.cats) paintCats(r.cats); if (r.monde) paintMonde(r.monde); } }).catch(() => {});
        if (opts.qid) showCard(opts.qid); else if (opts.tab === 'family') showFamily(); else runSearch(text);
        setTimeout(() => { if (!opts.qid) input.focus(); }, 30);
        return dlg;
    }
    const openCard = (qid, opts = {}) => openSearch(opts.q || '', {...opts, qid});

    /* ═════════ l'animal de la base : son espèce (↶ Annuler) ═════════ */
    async function setPet(petId, qid, label, petName) {
        if (noNet()) { toast(T('Mode consultation : rien n’est modifié.')); return; }
        const post0 = (q, l) => A().api('esp_pet_set', {}, {method: 'POST', body: {pet_id: Number(petId), qid: q, label: l}});
        try {
            const r0 = await post0(qid, label), r = r0.result || r0;
            await ext.refreshView?.();
            const msg = qid ? T('Espèce de {nm} : {sp}.', {nm: petName || T('l’animal'), sp: label || qid}) : T('Espèce retirée.');
            A().undoToast ? A().undoToast(msg, {undo: async () => { await post0(r.before?.qid || '', r.before?.label || ''); await ext.refreshView?.(); }}) : toast(msg);
        } catch (e) { toast(e.message, 'error'); }
    }
    /** le bouton de la fiche d'un animal (heritage-pets.js, partie 🪪 Identité) */
    function petButton(d, petId) {
        if (!d) return '';
        const name = d.name || d.call_name || d.registered_name || '';
        if (d.taxon_qid) return `<span class="esp-petbtns"><button type="button" class="button small secondary" data-esp-open="${esc(d.taxon_qid)}" data-esp-pet="${Number(petId) || 0}" data-esp-petname="${esc(name)}">🐾 ${esc(T('L’espèce'))} : ${esc(d.taxon_label || d.taxon_qid)}</button>${noNet() ? '' : `<button type="button" class="button small secondary" data-esp-choose="${Number(petId) || 0}" data-esp-q="" data-esp-species="${esc(d.species || '')}" data-esp-petname="${esc(name)}" title="${esc(T('Choisir une autre espèce'))}">✎</button>`}</span>`;
        if (noNet()) return '';
        return `<button type="button" class="button small secondary" data-esp-choose="${Number(petId) || 0}" data-esp-q="${esc(SPECIES_Q[d.species] || '')}" data-esp-species="${esc(d.species || '')}" data-esp-petname="${esc(name)}">🐾 ${esc(T('L’espèce'))}…</button>`;
    }

    /* ═════════ 🌱 une plante reliée à une personne, un lieu, une maison, un jardin (↶ Annuler) ═════════ */
    const PK = () => window.LCNDA_PICKER || A();
    function linkPlant(plant, opts = {}) {
        if (noNet()) { toast(T('Mode consultation : rien n’est modifié.')); return; }
        const P = PK(); const o = ext.openDialog || A().openDialog; if (!o) return;
        const field = (name, kind, value) => (P.pickerField ? P.pickerField({name, kind, value: value || null}) : `<input type="number" name="${name}" value="${esc(value?.id || value || '')}">`);
        o({eyebrow: T('🌱 Plantes'), title: T('Relier : {nm}', {nm: cap(plant.label || plant.qid)}), submitLabel: T('Relier'),
            body: `<p class="muted">${esc(T('Une personne, un lieu, une maison de famille ou un jardin (au moins un) : le tilleul planté à une naissance, le rosier de la grand-mère, la vigne du grand-père…'))}</p>
                <div class="form-grid esp-linkform"><div class="span-2"><span class="pk-lab">${esc(T('Personne'))}</span>${field('person_id', 'person', opts.personId ? {id: Number(opts.personId), title: opts.personName || '', kind: 'person'} : null)}</div>
                <div class="span-2"><span class="pk-lab">${esc(T('Lieu'))}</span>${field('place_id', 'place')}</div>
                <div class="span-2"><span class="pk-lab">${esc(T('Maison de famille'))}</span>${field('house_id', 'house')}</div>
                <label class="span-2">${esc(T('Jardin, verger, champ'))}<input type="text" name="garden" maxlength="300" placeholder="${esc(T('Le potager de la Borie, le verger derrière la grange…'))}"></label>
                <label>${esc(T('Depuis'))}<input type="text" name="since" maxlength="60" placeholder="${esc(T('1952, une naissance…'))}"></label>
                <label class="span-2">${esc(T('Note'))}<textarea name="note" rows="2" maxlength="2000"></textarea></label></div>`,
            onSubmit: async form => {
                const v = n => form.querySelector(`[name="${n}"]`)?.value || '';
                const body = {qid: plant.qid, label: plant.label || '', la: plant.la || '', person_id: Number(v('person_id')) || null, place_id: Number(v('place_id')) || null, house_id: Number(v('house_id')) || null,
                    garden: v('garden').trim(), since: v('since').trim(), note: v('note').trim()};
                if (!body.person_id && !body.place_id && !body.house_id && !body.garden) { toast(T('Choisis une personne, un lieu, une maison ou un jardin.'), 'error'); return false; }
                const r = await post('esp_plant_save', body); if (r?.error) throw new Error(r.error);
                const id = r.row?.id;
                afterPlantChange();
                const msg = T('🌱 {nm} reliée.', {nm: cap(plant.label || plant.qid)});
                A().undoToast ? A().undoToast(msg, {undo: async () => { await post('esp_plant_delete', {id}); afterPlantChange(); }, icon: '🌱'}) : toast(msg, 'success');
                return true;
            }});
    }
    async function removePlant(id) {
        if (noNet() || !id) return;
        let r; try { r = await post('esp_plant_delete', {id}); if (r?.error) throw new Error(r.error); } catch (e) { toast(e.message, 'error'); return; }
        afterPlantChange();
        const msg = T('🗑 {nm} : lien retiré.', {nm: cap(r.row?.label || r.row?.qid || '')});
        A().undoToast ? A().undoToast(msg, {undo: async () => { await post('esp_plant_restore', {row: r.row}); afterPlantChange(); }, icon: '🗑'}) : toast(msg);
    }
    function afterPlantChange() {
        if (cur?.tab === 'family') showFamily();
        document.querySelectorAll('#workspace [data-esp-plants-person]').forEach(el => fillPersonPlants(el));
    }
    /* le bloc « 🌱 Plantes » de la fiche d'une personne : rempli après coup ; caché s'il n'y a rien */
    async function fillPersonPlants(el) {
        const pid = Number(el.dataset.espPlantsPerson); if (!pid) return;
        let r; try { r = await api('esp_plants', {person_id: pid}); } catch (_) { return; }
        const card = el.closest('.card, section, article') || el;
        const rows = r.rows || [];
        card.hidden = !rows.length;
        el.innerHTML = rows.map(x => `<button type="button" class="esp-mini" data-esp-open-plant="${esc(x.qid)}">🌱 <b>${esc(cap(x.label || x.qid))}</b>${x.since ? ` <small class="muted">${esc(T('depuis {d}', {d: x.since}))}</small>` : ''}${x.garden || x.place_name || x.house_name ? ` <small class="muted">· ${esc([x.garden, x.house_name, x.place_name].filter(Boolean).join(', '))}</small>` : ''}</button>`).join('');
    }
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks.plants = (index, detail) => {
        const pid = Number(detail?.person?.id); if (!pid || detail.person.kind === 'animal' || !A().card) return '';
        return A().card(index, T('🌱 Plantes'), '', `<div class="esp-person-plants" data-esp-plants-person="${pid}"></div>`, 'span-6', noNet() ? '' : `<button type="button" class="button small secondary" data-esp-plant-for="${pid}">＋ ${esc(T('Une plante'))}</button>`);
    };
    (ext.afterPerson = ext.afterPerson || []).push(detail => { const pid = Number(detail?.person?.id); document.querySelectorAll(`#workspace [data-esp-plants-person="${pid}"]`).forEach(el => fillPersonPlants(el)); });
    (ext.personMoreItems = ext.personMoreItems || []).push(detail => { const p = detail?.person; if (!p?.id || p.kind === 'animal' || noNet()) return null; return {key: 'esp-plant', icon: '🌱', label: T('Relier une plante'), run: () => openSearch('', {kind: 'plante', personId: Number(p.id), personName: A().personName?.(p) || ''})}; });

    document.addEventListener('click', e => {
        const o = e.target.closest?.('[data-esp-open]'); if (o && !o.closest('.esp-dialog')) { e.preventDefault(); openCard(o.dataset.espOpen, {petId: Number(o.dataset.espPet) || 0, petName: o.dataset.espPetname || ''}); return; }
        const c = e.target.closest?.('[data-esp-choose]'); if (c) { e.preventDefault(); openSearch(c.dataset.espQ || '', {petId: Number(c.dataset.espChoose) || 0, petName: c.dataset.espPetname || '', petSpecies: c.dataset.espSpecies || ''}); return; }
        const op = e.target.closest?.('[data-esp-open-plant]'); if (op) { e.preventDefault(); openCard(op.dataset.espOpenPlant, {kind: 'plante'}); return; }
        const pf = e.target.closest?.('[data-esp-plant-for]'); if (pf) { e.preventDefault(); const pid = Number(pf.dataset.espPlantFor); let nm = ''; try { nm = A().personName?.(A().state?.currentPerson?.person) || ''; } catch (_) {} openSearch('', {kind: 'plante', personId: pid, personName: nm}); }
    });

    ext.especes = {openSearch, openCard, petButton, renderCard, setPet, fmtFact, iucnCode, linkPlant};
    ext.plantes = {openSearch: (t = '', o = {}) => openSearch(t, {...o, kind: 'plante'}), openCard: (q, o = {}) => openCard(q, {...o, kind: 'plante'}), openFamily: (o = {}) => openSearch('', {...o, kind: 'plante', tab: 'family'}), link: linkPlant};
    // 🧰 Données → 🌾 Champs, bêtes et plantes : deux cartes « lien » (la fenêtre a sa propre recherche)
    (ext.dataLists = ext.dataLists || []).push({id: 'link_especes_animales', icon: '🐾', label: 'Espèces animales', group: 'Le monde', theme: 'terre', online: true,
        source: 'Wikidata, Wikimedia Commons, GBIF', sourceUrl: 'https://www.wikidata.org/', link: () => openSearch('')},
    {id: 'link_especes_plantes', icon: '🌱', label: 'Plantes', group: 'Le monde', theme: 'terre', online: true,
        source: 'Wikidata, Wikimedia Commons, GBIF', sourceUrl: 'https://www.wikidata.org/', link: () => openSearch('', {kind: 'plante'})});
})();
