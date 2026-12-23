/* LCNDA — 🧭 Carte à dessiner : PROJECTIONS À SOI et REPÈRES COMMUNS (maquette validée : docs/design/cartes-separees-qgis.html, fonction 40).
 *  · un code EPSG ou un nom (« Lambert », « Suisse », « 27572 »), cherché dans la table livrée avec l'app (assets/data/carte-epsg.json.gz : rien n'est demandé
 *    sur Internet), ou une définition PROJ collée (« +proj=lcc … ») ; la carte garde la définition : elle s'ouvre partout ;
 *  · repères : des cadrages nommés, les mêmes dans toutes les cartes (genealogie-carte-libre → reperes).
 *  Table : EPSG Geodetic Parameter Dataset, © IOGP (conditions : epsg.org/terms-of-use.html) ; calcul : proj4js (MIT, assets/vendor/proj4).
 *  API : window.LCNDA_EXT.carteSortiesProj = {proj(outil), reperes(outil), search(table, texte), table()}
 *  Essai : tests/test-carte-styles-sorties.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const S = () => ext.carteSorties, O = () => ext.carteLibreOutils, A = () => root.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    let tabP = null;
    /** la table : [[code, nom, définition, [ouest, sud, est, nord]], …] ; lue une fois */
    const table = () => tabP || (tabP = (async () => {
        const r = await fetch('assets/data/carte-epsg.json.gz?v=1'); if (!r.ok) throw new Error(T('La table des projections est introuvable.')); const b = new Uint8Array(await r.arrayBuffer());
        const txt = b[0] === 0x1f && b[1] === 0x8b ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(b); return JSON.parse(txt).rows;
    })().catch(e => { tabP = null; throw e; }));
    const inBox = (b, c) => c[1] >= b[1] && c[1] <= b[3] && (b[0] <= b[2] ? c[0] >= b[0] && c[0] <= b[2] : c[0] >= b[0] || c[0] <= b[2]);
    /** un code exact d'abord, puis les noms qui ont tous les mots ; près du centre de la carte avant les autres. Le tableau rendu a `total` : le nombre avant la coupe */
    function search(rows, q, center = null, max = 40) {
        const top = l => Object.assign(l.slice(0, max), {total: l.length}), t = fold(q).replace(/^epsg\s*:?\s*/, '').trim(), near = center ? r => inBox(r[3], center) : () => false; if (!t) return center ? top(rows.filter(near).sort((a, b) => size(a) - size(b))) : top([]);
        if (/^\d+$/.test(t)) return top(rows.filter(r => String(r[0]).startsWith(t)).sort((a, b) => (String(b[0]) === t) - (String(a[0]) === t) || a[0] - b[0]));
        const w = t.split(/\s+/); return top(rows.filter(r => { const n = fold(r[1]); return w.every(x => n.includes(x)); }).sort((a, b) => near(b) - near(a) || a[1].length - b[1].length || a[0] - b[0]));
    }
    const size = r => { const b = r[3]; return ((b[2] - b[0] + 360) % 360 || 360) * (b[3] - b[1]); };
    const midOf = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

    function setProj(tool, str) { const before = tool.spec().view.projection; tool.mutate(s => { s.view.projection = str; }); A().undoToast?.(T('Projection changée'), {undo: () => tool.mutate(s => { s.view.projection = before; })}); }
    function proj(tool) {
        if (!tool || tool.ro) return null; const cur = S().projOf(tool.spec().view.projection); let pick = cur ? {code: cur.code, def: cur.def, name: '', box: null} : null;
        const d = O().dlg(T('🌐 Projection à soi'), `<p>${esc(T('Tape un code EPSG ou un nom. La carte garde la définition : elle se dessine pareil partout.'))}</p>
            <label><b>${esc(T('Chercher'))}</b><input type="search" data-cso-q maxlength="80" placeholder="${esc(T('27572, Lambert, Suisse, UTM 31…'))}" value="${cur?.code || ''}"></label><p class="cl-mini" data-cso-n aria-live="polite"></p><ul class="clo-lists" data-cso-list></ul>
            <details${cur && !cur.code ? ' open' : ''}><summary><b>⚙️ ${esc(T('Réglages avancés'))}</b> <span class="cso-arr" aria-hidden="true">▸</span> ${esc(T('coller une définition PROJ'))}</summary><textarea rows="3" data-cso-def spellcheck="false" maxlength="500" placeholder="+proj=lcc +lat_1=49 +lat_2=44 +lat_0=46.5 +lon_0=3 +x_0=700000 +y_0=6600000 +ellps=GRS80 +units=m" aria-label="${esc(T('Définition PROJ'))}">${esc(cur?.def || '')}</textarea></details>
            <p data-cso-test aria-live="polite"></p><p class="cl-mini">${esc(T('Les fonds en ligne (tuiles) ne suivent que la projection du web : ailleurs, ils sont cachés.'))}<br>${esc(T('Codes : EPSG Geodetic Parameter Dataset, © IOGP'))} <a href="https://epsg.org/terms-of-use.html" target="_blank" rel="noopener noreferrer">↗</a></p>`, {ok: T('Prendre cette projection'), wide: true, onOk: el => {
            if (!pick || !test(el)) throw new Error(T('Choisis une projection dans la liste, ou colle une définition.')); setProj(tool, S().projString(pick.code, pick.def)); }}), el = d.el, $ = s => el.querySelector(s), mid = midOf(tool.spec().view.bbox);
        const test = () => { const o = $('[data-cso-test]'); if (!pick) { o.textContent = ''; return false; } if (!S().DEF_OK.test(pick.def)) { o.textContent = '⚠ ' + T('Définition non comprise : elle commence par « +proj= » et ne contient que des « +nom=valeur ».'); return false; } const c = S().conv(pick.def); let q = null, r = null; try { q = c?.fwd(mid[0], mid[1]); r = q && c.inv(q[0], q[1]); } catch (_) {}
            const ok = q?.every(Number.isFinite) && r?.every(Number.isFinite) && Math.abs(r[0] - mid[0]) < .01 && Math.abs(r[1] - mid[1]) < .01; const far = pick.box && !inBox(pick.box, mid);
            o.innerHTML = ok ? `✓ <b>${esc(pick.name || (pick.code ? `EPSG:${pick.code}` : T('Ma définition')))}</b> · ${esc(T('centre de la carte : X {x} · Y {y}', {x: Math.round(q[0]).toLocaleString('fr-FR'), y: Math.round(q[1]).toLocaleString('fr-FR')}))}${far ? `<br>⚠ ${esc(T('Cette projection est faite pour un autre endroit : la carte peut être très déformée.'))}` : ''}` : `⚠ ${esc(T('Cette projection ne sait pas dessiner cet endroit.'))}`; return !!ok; };
        const list = async () => { const n = $('[data-cso-n]'), ul = $('[data-cso-list]'), q = $('[data-cso-q]').value; try { const rows = await table(), hit = search(rows, q, mid); const cut = hit.total > hit.length ? T('{n} réponses, les {m} premières montrées : précise ta recherche.', {n: hit.total, m: hit.length}) : ''; n.textContent = q.trim() ? cut || T('{n} réponse(s) (40 au plus)', {n: hit.length}) : `${T('Faites pour l’endroit de ta carte :')} ${cut}`.trim(); ul.innerHTML = hit.map(r => `<li><button type="button" class="clo-li${pick?.code === r[0] ? ' is-sel' : ''}" data-code="${r[0]}"><b>EPSG:${r[0]}</b> ${inBox(r[3], mid) ? '📍' : ''}<small>${esc(r[1])}</small></button></li>`).join(''); } catch (e) { n.textContent = e.message; } };
        let tm = 0; $('[data-cso-q]').addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(list, 160); }); $('[data-cso-q]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-cso-list] button')?.click(); } });
        $('[data-cso-list]').addEventListener('click', async e => { const b = e.target.closest('[data-code]'); if (!b) return; const r = (await table()).find(x => x[0] === Number(b.dataset.code)); pick = {code: r[0], name: r[1], def: r[2], box: r[3]}; $('[data-cso-def]').value = r[2]; el.querySelectorAll('.clo-li').forEach(x => x.classList.toggle('is-sel', x === b)); test(); });
        $('[data-cso-def]').addEventListener('input', e => { const v = e.target.value.trim().replace(/\s+\+(type=crs|no_defs)\b/g, ''); pick = v ? {code: 0, name: '', def: v, box: null} : null; test(); });
        S().loadLib().then(ok => { if (!ok) O().msg(el, T('Module pas chargé : réessaie dans un instant.'), true); test(); list(); });
        return d;
    }
    function reperes(tool) {
        if (!tool) return null; const d = O().dlg(T('🔖 Repères communs à mes cartes'), `<p>${esc(T('Un repère garde un endroit et sa taille. Tu le retrouves dans toutes tes cartes, sur cet appareil.'))}</p><div class="clo-row"><input type="text" data-cso-name maxlength="60" placeholder="${esc(T('Nom du repère'))}" aria-label="${esc(T('Nom du repère'))}"><button type="button" class="cl-tb cl-pri" data-cso-add>＋ ${esc(T('Garder le cadre actuel'))}</button></div><ul class="cst-lost cso-reps" data-cso-list></ul>`), el = d.el, ul = el.querySelector('[data-cso-list]');
        const paint = () => { const l = S().reperes(); ul.innerHTML = l.length ? l.map((r, i) => `<li><button type="button" class="cl-tb" data-go="${i}">🔖 ${esc(r.name)}</button><button type="button" class="cl-tb" data-del="${i}" aria-label="${esc(T('Supprimer le repère {n}', {n: r.name}))}">🗑</button></li>`).join('') : `<li class="cl-mini">${esc(T('Aucun repère pour l’instant.'))}</li>`; };
        const add = () => { const i = el.querySelector('[data-cso-name]'), l = S().reperes(); if (l.length >= 100) return O().msg(el, T('100 repères au plus.'), true); l.push({name: i.value.trim() || T('Repère {n}', {n: l.length + 1}), bbox: tool.spec().view.bbox.map(Number)}); S().setReperes(l); i.value = ''; paint(); O().msg(el, T('Repère gardé.')); };
        el.addEventListener('click', e => { if (e.target.closest('[data-cso-add]')) return add(); const g = e.target.closest('[data-go]'), x = e.target.closest('[data-del]'); if (g) { const r = S().reperes()[Number(g.dataset.go)]; if (r) { tool.mutate(s => { s.view.bbox = r.bbox.slice(); }); d.close(); } } if (x) { const l = S().reperes(), before = l.slice(); l.splice(Number(x.dataset.del), 1); S().setReperes(l); paint(); A().undoToast?.(T('Repère supprimé.'), {undo: () => { S().setReperes(before); if (el.isConnected) paint(); }}); } });
        el.querySelector('[data-cso-name]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }); paint(); return d;
    }
    const api = {proj, reperes, search, table, inBox};
    ext.carteSortiesProj = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
