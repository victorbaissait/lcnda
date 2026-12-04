/* LCNDA — 🐾 Espèces animales : chercher une espèce (nom français ou latin) et voir sa fiche — noms, classification, description,
 * taille, poids, longévité, statut UICN, domestication, photos libres (auteur, licence, ↗) et carte des observations (GBIF).
 *  - Données : lib/especes_animales.php (Wikidata CC0, Wikipédia CC BY-SA 4.0, Commons CC0 / PD / CC BY / CC BY-SA, GBIF CC0 / CC BY 4.0),
 *    en ligne à la demande puis gardé sur l'ordinateur ; sans Internet : ce qui est gardé, et un message honnête.
 *  - Où : 🧰 Données → 🌾 Champs, bêtes et plantes (une carte « lien » de LCNDA_EXT.dataLists), et le bouton « 🐾 L'espèce » de la fiche
 *    d'un animal (heritage-pets.js : ext.especes.petButton) : il ouvre la fiche de l'espèce, ou la fait choisir (↶ Annuler).
 *  - Rien sur la famille ne part : seulement le nom tapé ou le numéro de l'espèce. Consultation et appareils invités : rien ne part.
 *  API : LCNDA_EXT.especes = {openSearch(texte, {petId, petName}), openCard(qid, opts), petButton(data, petId), renderCard(card)}.
 *  Style : assets/css/especes-animales.css. Licences : docs/especes-animales.md. Essai : tests/test-especes-animales.js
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
    if (typeof module !== 'undefined' && module.exports) { module.exports = {fmtFact, iucnCode, SPECIES_Q}; }
    if (typeof window === 'undefined') return;

    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const toast = (m, k) => A().toast?.(m, k);
    const noNet = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const api = (a, q = {}) => A().api(a, q);
    const imgUrl = f => 'api.php?action=esp_img&f=' + encodeURIComponent(f);
    const srcOf = ph => (ph.file ? imgUrl(ph.file) : noNet() ? '' : ph.thumb);
    const ext_ = (url, label) => url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : esc(label);
    const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

    /* ═════════ la fiche d'une espèce ═════════ */
    function photosHtml(list, cls = '') {
        return list.map(ph => { const src = srcOf(ph); return `<figure class="esp-fig ${cls}">${src ? `<a href="${esc(ph.page)}" target="_blank" rel="noopener noreferrer"><img src="${esc(src)}" alt="${esc(ph.desc || ph.title)}" loading="lazy" referrerpolicy="no-referrer"></a>` : `<div class="esp-noimg">${esc(T('Image pas encore gardée sur cet ordinateur.'))}</div>`}
            <figcaption><span class="esp-auth">© ${esc(ph.author)}</span> · ${ph.licence_url ? ext_(ph.licence_url, ph.licence) : esc(ph.licence)} · ${ext_(ph.page, 'Commons')}</figcaption></figure>`; }).join('');
    }
    function renderCard(c, opts = {}) {
        const n = c.names || {}, st = c.status, code = st ? iucnCode(st.qid) : '';
        const facts = (c.facts || []).map(f => `<div><dt>${esc(T(f.label))}${f.sex ? ` <small class="muted">(${esc(f.sex)})</small>` : ''}</dt><dd>${esc(fmtFact(f))}</dd></div>`).join('');
        const cls = (c.classification || []).map(x => `<li><span class="muted">${esc(T(x.rank))}</span> ${x.key ? ext_('https://www.gbif.org/species/' + x.key, x.name) : esc(x.name)}</li>`).join('');
        const wp = c.wikipedia;
        const srcs = Object.values(c.sources || {}).map(s => `<li>${ext_(s.url, s.label)} — ${esc(s.licence)}</li>`).join('');
        const pet = opts.petId ? `<div class="esp-petbar"><button type="button" class="button" data-esp-setpet="${esc(c.qid)}" data-esp-label="${esc(n.fr || n.la)}">✓ ${esc(T('C’est l’espèce de {nm}', {nm: opts.petName || T('cet animal')}))}</button></div>` : '';
        return `<article class="esp-card" data-esp-card="${esc(c.qid)}">
            <header class="esp-head"><div><h3>${esc(cap(n.fr || n.la || c.qid))}</h3>${n.la ? `<p class="esp-latin"><i>${esc(n.la)}</i>${c.rank ? ` · ${esc(c.rank)}` : ''}</p>` : ''}
                ${n.other?.length ? `<p class="esp-other"><span class="muted">${esc(T('Aussi appelé'))} :</span> ${esc(n.other.join(', '))}</p>` : ''}</div>
                <div class="esp-badges">${st ? `<span class="esp-iucn esp-iucn-${esc(code || 'x')}" title="${esc(T('Statut de conservation UICN, d’après Wikidata'))}">${code ? `<b>${esc(code)}</b> ` : ''}${esc(st.label)}</span>` : ''}
                ${c.domestic ? `<span class="esp-tag">🏠 ${esc(T('animal domestique'))}</span>` : ''}${c.animal === false ? `<span class="esp-tag is-warn">${esc(T('Pas un animal (règne : {k})', {k: c.kingdom}))}</span>` : ''}</div></header>
            ${pet}
            ${c.partial?.length ? `<p class="esp-off">${esc(T('Pas tout chargé ({s} : site très demandé ou pas de connexion) — réessaie plus tard avec « ↻ Mettre à jour ».', {s: c.partial.join(', ')}))}</p>` : ''}
            ${c.photos?.length ? `<div class="esp-photos">${photosHtml(c.photos)}</div>` : `<p class="muted">${esc(T('Pas de photo sous licence libre trouvée (CC0, domaine public, CC BY, CC BY-SA).'))}</p>`}
            <div class="esp-grid">
              <section class="esp-sec"><h4>📖 ${esc(T('Description'))}</h4>${c.desc ? `<p>${esc(cap(c.desc))}. <small class="muted">${ext_('https://www.wikidata.org/wiki/' + c.qid, 'Wikidata')}</small></p>` : ''}
                ${wp?.text ? `<div class="esp-wp">${wp.text.split('\n').map(p => `<p>${esc(p)}</p>`).join('')}<p class="esp-src">— ${ext_(wp.url, T('Wikipédia : « {t} »', {t: wp.title}))}, ${ext_('https://creativecommons.org/licenses/by-sa/4.0/deed.fr', 'CC BY-SA 4.0')}</p></div>` : ''}</section>
              ${facts ? `<section class="esp-sec"><h4>📏 ${esc(T('Taille, poids, longévité'))}</h4><dl class="esp-dl">${facts}</dl><p class="esp-src">${ext_('https://www.wikidata.org/wiki/' + c.qid, 'Wikidata')} (CC0)</p></section>` : ''}
              ${cls ? `<section class="esp-sec"><h4>🧬 ${esc(T('Classification'))}</h4><ul class="esp-cls">${cls}</ul><p class="esp-src">${ext_('https://doi.org/10.15468/39omei', 'GBIF Backbone Taxonomy')} (CC BY 4.0)</p></section>` : ''}
              <section class="esp-sec"><h4>🏠 ${esc(T('Domestication'))}</h4><p>${c.domestic ? esc(T('Espèce domestiquée.')) : esc(T('Pas notée comme domestiquée sur Wikidata.'))}</p>
                ${c.kinds?.length ? `<p><span class="muted">${esc(T('Nature'))} :</span> ${esc(c.kinds.join(', '))}</p>` : ''}${c.uses?.length ? `<p><span class="muted">${esc(T('Usages'))} :</span> ${esc(c.uses.join(', '))}</p>` : ''}
                ${st ? `<p><span class="muted">${esc(T('Statut UICN'))} :</span> ${esc(st.label)}${c.iucn_id ? ' · ' + ext_('https://www.iucnredlist.org/species/' + c.iucn_id, T('Liste rouge UICN')) : ''}</p>` : ''}</section>
            </div>
            <section class="esp-sec esp-mapsec"><h4>🗺 ${esc(T('Où la trouver'))}</h4>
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
            — ${ext_(r.url, T('GBIF.org ({d}), recherche d’observations', {d: r.date || ''}))}${r.cached ? ` · <span class="muted">${esc(T('déjà gardée'))}</span>` : ''}</p>`;
    }
    function stamp(host, r) {
        const w = host.querySelector('[data-esp-when]'); if (!w) return;
        const d = r.fetched_at ? new Date(r.fetched_at * 1000).toLocaleDateString('fr-FR') : '';
        w.innerHTML = `${esc(r.stale ? T('Hors ligne : fiche gardée le {d} (peut-être ancienne).', {d}) : r.cached ? T('Fiche gardée sur cet ordinateur le {d}.', {d}) : T('Fiche chargée le {d} et gardée sur cet ordinateur.', {d}))}${noNet() ? '' : ` <button type="button" class="button small secondary" data-esp-fresh="${esc(host.querySelector('[data-esp-card]')?.dataset.espCard || '')}">↻ ${esc(T('Mettre à jour'))}</button>`}`;
    }

    /* ═════════ la fenêtre : chercher, la liste, la fiche ═════════ */
    let cur = null; // {dlg, opts}
    const listHtml = (rows, opts) => rows.length ? `<ul class="esp-results">${rows.map(r => `<li><button type="button" class="esp-hit" data-esp-hit="${esc(r.qid)}">${r.img ? `<img src="${esc(imgUrl(r.img))}" alt="" loading="lazy">` : '<span class="esp-hit-ic" aria-hidden="true">🐾</span>'}<span><b>${esc(cap(r.fr || r.la || r.qid))}</b>${r.la && r.la !== r.fr ? ` <i>${esc(r.la)}</i>` : ''}<small class="muted">${esc(r.desc || '')}</small></span>${r.cached ? `<span class="esp-tag">${esc(T('déjà gardée'))}</span>` : ''}</button>${opts.petId ? `<button type="button" class="button small secondary" data-esp-setpet="${esc(r.qid)}" data-esp-label="${esc(r.fr || r.la)}">${esc(T('Choisir'))}</button>` : ''}</li>`).join('')}</ul>` : '';
    async function runSearch(text) {
        if (!cur) return; const body = cur.dlg.querySelector('[data-esp-body]'), note = cur.dlg.querySelector('[data-esp-note]');
        body.innerHTML = `<p class="muted">${esc(T('Recherche…'))}</p>`; note.textContent = '';
        let r; try { r = await api(text.trim().length >= 2 ? 'esp_search' : 'esp_cached', {q: text}); } catch (e) { r = {ok: false, rows: [], message: e.message}; }
        if (!cur) return;
        const rows = r.rows || [];
        if (r.offline || r.no_net) note.textContent = r.no_net ? T('Mode consultation : rien n’est demandé sur Internet, seulement les espèces déjà gardées sur cet ordinateur.') : T('Hors ligne : seulement les espèces déjà gardées sur cet ordinateur.') + (r.message ? ' (' + r.message + ')' : '');
        body.innerHTML = listHtml(rows, cur.opts) || `<p class="muted">${esc(text.trim().length >= 2 ? T('Aucune espèce animale trouvée pour « {q} ».', {q: text.trim()}) : T('Tape le nom d’un animal, en français ou en latin (ex. renard roux, Vulpes vulpes).'))}</p>`;
    }
    async function showCard(qid, fresh = false) {
        if (!cur) return; const body = cur.dlg.querySelector('[data-esp-body]'), note = cur.dlg.querySelector('[data-esp-note]');
        body.innerHTML = `<p class="muted">${esc(T('Chargement de la fiche…'))}</p>`; note.textContent = '';
        let r; try { r = await api('esp_card', {qid, ...(fresh ? {fresh: 1} : {})}); } catch (e) { r = {ok: false, message: e.message}; }
        if (!cur) return;
        const back = `<button type="button" class="button small secondary esp-back" data-esp-back>← ${esc(T('Chercher une autre espèce'))}</button>`;
        if (!r.ok || !r.card) { body.innerHTML = `${back}<p class="esp-off">${esc(r.no_net || r.kiosk ? T('Cette espèce n’est pas encore gardée sur cet ordinateur, et rien n’est demandé sur Internet en mode consultation.') : T('Fiche indisponible : {m}', {m: r.message || T('pas de connexion à Internet')}))}</p>`; return; }
        body.innerHTML = back + renderCard(r.card, cur.opts);
        stamp(body, r); loadMap(body, qid);
    }
    function openSearch(text = '', opts = {}) {
        const o = ext.openDialog || A().openDialog; if (!o) return;
        const dlg = o({eyebrow: T('🧰 Données'), title: T('🐾 Espèces animales'), wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="esp-search" data-esp-form role="search"><input type="search" data-esp-q value="${esc(text)}" placeholder="${esc(T('Renard roux, Vulpes vulpes, chouette…'))}" aria-label="${esc(T('Nom de l’espèce'))}" autocomplete="off"><button type="button" class="button" data-esp-go>${esc(T('Chercher'))}</button></div>
                ${opts.petId ? `<p class="esp-forpet">${esc(T('Choisir l’espèce de {nm}', {nm: opts.petName || T('cet animal')}))}</p>` : ''}
                <p class="esp-note muted" data-esp-note aria-live="polite"></p><div class="esp-body" data-esp-body></div>
                <p class="esp-privacy muted">${esc(T('Seul le nom tapé part sur Internet (Wikidata, Wikimedia Commons, Wikipédia, GBIF) : rien sur ta famille ni sur tes animaux. Ce qui est trouvé est gardé sur cet ordinateur.'))}</p>`});
        dlg.classList.add('esp-dialog');
        cur = {dlg, opts};
        dlg.addEventListener('close', () => { if (cur?.dlg === dlg) cur = null; });
        const input = dlg.querySelector('[data-esp-q]');
        // pas le formulaire de la fenêtre : la recherche a son propre « Chercher » (Entrée)
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runSearch(input.value); } });
        dlg.addEventListener('click', async e => {
            const hit = e.target.closest('[data-esp-hit]'); if (hit) { showCard(hit.dataset.espHit); return; }
            if (e.target.closest('[data-esp-go]')) { runSearch(input.value); return; }
            if (e.target.closest('[data-esp-back]')) { runSearch(input.value); return; }
            const fr = e.target.closest('[data-esp-fresh]'); if (fr) { showCard(fr.dataset.espFresh, true); return; }
            const sp = e.target.closest('[data-esp-setpet]'); if (sp && cur?.opts.petId) { await setPet(cur.opts.petId, sp.dataset.espSetpet, sp.dataset.espLabel, cur.opts.petName); dlg.close(); }
        });
        if (opts.qid) showCard(opts.qid); else runSearch(text);
        setTimeout(() => { if (!opts.qid) input.focus(); }, 30);
        return dlg;
    }
    const openCard = (qid, opts = {}) => openSearch(opts.q || '', {...opts, qid});

    /* ═════════ l'animal de la base : son espèce (↶ Annuler) ═════════ */
    async function setPet(petId, qid, label, petName) {
        if (noNet()) { toast(T('Mode consultation : rien n’est modifié.')); return; }
        const post = (q, l) => A().api('esp_pet_set', {}, {method: 'POST', body: {pet_id: Number(petId), qid: q, label: l}});
        try {
            const r0 = await post(qid, label), r = r0.result || r0;
            await ext.refreshView?.();
            const msg = qid ? T('Espèce de {nm} : {sp}.', {nm: petName || T('l’animal'), sp: label || qid}) : T('Espèce retirée.');
            A().undoToast ? A().undoToast(msg, {undo: async () => { await post(r.before?.qid || '', r.before?.label || ''); await ext.refreshView?.(); }}) : toast(msg);
        } catch (e) { toast(e.message, 'error'); }
    }
    /** le bouton de la fiche d'un animal (heritage-pets.js, partie 🪪 Identité) */
    function petButton(d, petId) {
        if (!d) return '';
        const name = d.name || d.call_name || d.registered_name || '';
        if (d.taxon_qid) return `<span class="esp-petbtns"><button type="button" class="button small secondary" data-esp-open="${esc(d.taxon_qid)}" data-esp-pet="${Number(petId) || 0}" data-esp-petname="${esc(name)}">🐾 ${esc(T('L’espèce'))} : ${esc(d.taxon_label || d.taxon_qid)}</button>${noNet() ? '' : `<button type="button" class="button small secondary" data-esp-choose="${Number(petId) || 0}" data-esp-q="" data-esp-petname="${esc(name)}" title="${esc(T('Choisir une autre espèce'))}">✎</button>`}</span>`;
        if (noNet()) return '';
        return `<button type="button" class="button small secondary" data-esp-choose="${Number(petId) || 0}" data-esp-q="${esc(SPECIES_Q[d.species] || '')}" data-esp-petname="${esc(name)}">🐾 ${esc(T('L’espèce'))}…</button>`;
    }
    document.addEventListener('click', e => {
        const o = e.target.closest?.('[data-esp-open]'); if (o && !o.closest('.esp-dialog')) { e.preventDefault(); openCard(o.dataset.espOpen, {petId: Number(o.dataset.espPet) || 0, petName: o.dataset.espPetname || ''}); return; }
        const c = e.target.closest?.('[data-esp-choose]'); if (c) { e.preventDefault(); openSearch(c.dataset.espQ || '', {petId: Number(c.dataset.espChoose) || 0, petName: c.dataset.espPetname || ''}); }
    });

    ext.especes = {openSearch, openCard, petButton, renderCard, setPet, fmtFact, iucnCode};
    // 🧰 Données → 🌾 Champs, bêtes et plantes : une carte « lien » (la fenêtre a sa propre recherche)
    (ext.dataLists = ext.dataLists || []).push({id: 'link_especes_animales', icon: '🐾', label: 'Espèces animales', group: 'Le monde', theme: 'terre', online: true,
        source: 'Wikidata, Wikimedia Commons, GBIF', sourceUrl: 'https://www.wikidata.org/', link: () => openSearch('')});
})();
