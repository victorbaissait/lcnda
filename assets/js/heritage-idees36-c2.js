/* LCNDA — 💡 Idées par onglet (docs/design/idees-par-onglet.html), lot « c », 2/2 : Carte et Jeux.
 *  - 🕰 n° 11 Le fond qui suit l'année : en mode « C Animation » de la Carte, la case « 🕰 Le fond suit l'année » (gardée avec les options
 *    de la carte, genealogie-map-options → bgYear) : Cassini avant 1815, état-major de 1815 à 1900, puis le fond habituel. Seulement des fonds
 *    déjà dans l'app (app.js, mapTileUrl). « ▶ » fait défiler les années. Crochets : app-carte.js (ext.mapBgByYear).
 *  - 🥾 n° 12 La carte de mes sorties : « K 🥾 Mes sorties » dans la colonne de la Carte ; les visites d'archives « ✓ Faites le… » et les
 *    étapes faites des Circuits, sur une carte, avec la date et ce qu'on y a trouvé (lib/idees36_c.php, op=sorties). Rien en consultation.
 *  - 🏆 n° 32 Le palmarès de la famille : chacun choisit sa fiche avant de jouer (« Qui joue ? ») ; chaque victoire comptée par les records
 *    des jeux (app-jeu-plateau.js) va aussi à ce joueur. Gardé sur cet ordinateur seulement (genealogie-jeux-palmares : jamais envoyé à la
 *    base, ni dans un ensemble de réglages, ni montré en consultation).
 *    Dessous, « 📋 Le tableau des points » par personne, par branche, par cousinade (app-jeu-trad-points.js).
 *  - 🎲 n° 33 Quel jeu ce soir ? : combien de joueurs, de quel âge à quel âge, combien de temps → 3 jeux de l'onglet qui conviennent.
 * Crochets : app-jeu.js (ext.jeuxSide, dans la colonne des Jeux). Essais : tests/test-idees36-c.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {}, P = () => window.LCNDA_PICKER;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const toast = (m, k) => A()?.toast?.(m, k);
    const undoToast = (m, o) => (A()?.undoToast ? A().undoToast(m, o) : toast(m));
    const I36 = ext.idees36c = ext.idees36c || {};
    const layoutBtn = attr => (I36.layoutBtn ? I36.layoutBtn(attr) : '');
    const loc = () => window.LCNDA_I18N?.locale?.() || 'fr-FR';
    const dayFr = iso => (/^\d{4}-\d{2}-\d{2}/.test(String(iso || '')) ? new Date(String(iso).slice(0, 10) + 'T12:00:00').toLocaleDateString(loc(), {day: 'numeric', month: 'long', year: 'numeric'}) : String(iso || ''));
    const dialog = (cls, eyebrow, title, body) => {
        const dlg = document.createElement('dialog'); dlg.className = `modal ${cls}`;
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button" data-i36-x aria-label="${esc(i18n('Fermer'))}">×</button></div><div class="i36-dlg-body">${body}</div>`;
        document.body.appendChild(dlg); dlg.addEventListener('click', e => { if (e.target.closest('[data-i36-x]')) dlg.close(); }); dlg.addEventListener('close', () => dlg.remove()); dlg.showModal(); return dlg;
    };

    /* ═════════ 🕰 n° 11 Le fond qui suit l'année ═════════ */
    const OPT = 'genealogie-map-options';
    const opts = () => { try { const v = JSON.parse(localStorage.getItem(OPT) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const bgYearOn = () => !!opts().bgYear;
    /** le fond de l'année (seuils conseillés : avant 1815 Cassini, 1815 – 1900 état-major, ensuite le fond habituel) */
    I36.bgForYear = (y, bg) => (!y ? bg : y < 1815 ? 'cassini' : y <= 1900 ? 'etatmajor' : bg);
    const BG_NAME = {cassini: 'Carte de Cassini (18e s.)', etatmajor: 'Carte d’état-major (1820-1866)'};
    ext.mapBgByYear = bg => { const st = A()?.state; if (!st || st.mapMode !== 'timeline' || !bgYearOn()) return bg; return I36.bgForYear(Number(st.mapTimelineYear) || 0, bg); };
    const bgLabel = () => { const st = A()?.state, y = Number(st?.mapTimelineYear) || 0; if (!bgYearOn() || !y) return ''; const b = I36.bgForYear(y, ''); return b ? `📍 ${i18n(BG_NAME[b])}` : `📍 ${i18n('Ton fond habituel')}`; };
    ext.mapBgByYear.control = () => `<span class="i36-bgyear" data-i36-bgyear-box><label class="ui-toggle"><input type="checkbox" data-i36-bgyear ${bgYearOn() ? 'checked' : ''}><i></i>🕰 ${esc(i18n('Le fond suit l’année'))}</label>
        <button type="button" class="button small secondary" data-i36-bgplay aria-label="${esc(i18n('Faire défiler les années'))}" title="${esc(i18n('Faire défiler les années'))}">▶</button><small class="i36-bglab" data-i36-bglab>${esc(bgLabel())}</small>
        <small class="muted i36-bgrule">${esc(i18n('avant 1815 : Cassini · 1815 – 1900 : état-major · après : ton fond'))}</small></span>`;
    let playT = 0;
    const redraw = () => { try { A()?.drawMap?.(); } catch (_) {} document.querySelectorAll('[data-i36-bglab]').forEach(x => { x.textContent = bgLabel(); }); };
    document.addEventListener('change', e => { if (!e.target.matches?.('[data-i36-bgyear]')) return; const o = opts(); o.bgYear = !!e.target.checked; try { localStorage.setItem(OPT, JSON.stringify(o)); } catch (_) {} redraw(); });
    document.addEventListener('input', e => { if (e.target.id === 'map-time-year') document.querySelectorAll('[data-i36-bglab]').forEach(x => { x.textContent = bgLabel(); }); });
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-i36-bgplay]'); if (!b) return;
        const r = document.getElementById('map-time-year'); if (!r) return;
        if (playT) { clearInterval(playT); playT = 0; b.textContent = '▶'; return; }
        const min = Number(r.min), max = Number(r.max), step = Math.max(1, Math.round((max - min) / 60));
        if (Number(r.value) >= max) r.value = String(min);
        b.textContent = '⏸';
        playT = setInterval(() => { if (!r.isConnected) { clearInterval(playT); playT = 0; return; } const v = Math.min(max, Number(r.value) + step); r.value = String(v); r.dispatchEvent(new Event('input', {bubbles: true})); if (v >= max) { clearInterval(playT); playT = 0; b.textContent = '▶'; } }, 350);
    });

    /* ═════════ 🥾 n° 12 La carte de mes sorties ═════════ */
    const KIND = {archives: ['🏛', 'Centres d’archives', '#0066cc'], mairie: ['⛪', 'Mairies', '#8f6bd9'], cimetiere: ['✝', 'Cimetières', '#555555'], eglise: ['⛪', 'Églises', '#c79a00'], autre: ['📍', 'Autres étapes', '#1a8a3a']};
    const resultOf = r => {
        if (r.from === 'visit') { if (r.found) return i18n(r.found > 1 ? '{n} cotes trouvées' : '{n} cote trouvée', {n: String(r.found)}) + (r.partial ? ` · ${i18n('{n} en partie', {n: String(r.partial)})}` : ''); if (r.partial) return i18n('{n} en partie', {n: String(r.partial)}); if (r.nothing) return i18n('rien trouvé'); return r.n ? i18n('{n} cotes à noter', {n: String(r.n)}) : ''; }
        return r.note || '';
    };
    ext.sorties = {open: async () => {
        if (kiosk()) return toast(i18n('Pas en mode consultation : ce sont les déplacements de quelqu’un.'), 'error');
        let data; try { data = await A().api('i36c', {op: 'sorties'}); } catch (e) { return toast(e.message, 'error'); }
        const rows = data.rows || [], on = new Set(Object.keys(KIND));
        const dlg = dialog('i36-sorties-dlg', `🗺 ${i18n('CARTE')}`, i18n('🥾 Mes sorties'), `<p class="muted">${esc(i18n('Les centres d’archives, mairies et cimetières où tu es vraiment allé, avec la date et ce que tu y as trouvé : un souvenir, et une aide pour ne pas refaire deux fois le même registre.'))}</p>
            <div class="i36-chips" data-i36-kinds>${Object.entries(KIND).filter(([k]) => rows.some(r => r.kind === k)).map(([k, [ic, lab]]) => `<button type="button" class="i36-chip" aria-pressed="true" data-i36-kind="${k}">${ic} ${esc(i18n(lab))} <small>${rows.filter(r => r.kind === k).length}</small></button>`).join('')}</div>
            <div class="i36-sorties-map" data-i36-map></div><ol class="i36-sorties-list" data-i36-list></ol>
            <div class="page-actions"><button type="button" class="button small secondary" data-i36-sprint>🖨 ${esc(i18n('Imprimer'))}</button>${layoutBtn('data-i36-slayout')}</div>`);
        const shown = () => rows.filter(r => on.has(r.kind));
        const paint = () => {
            const list = shown(), pts = list.filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lon));
            dlg.querySelector('[data-i36-map]').innerHTML = !rows.length ? A().empty(i18n('Aucune sortie pour l’instant : dans le Planificateur de visite d’archives, « ✓ Fait le… » ; dans un Circuit sur le terrain, coche les étapes faites.'), {icon: '🥾'})
                : ext.miniMap ? ext.miniMap(pts.map(r => ({lat: r.lat, lon: r.lon, label: `${KIND[r.kind]?.[0] || '📍'} ${r.title} · ${dayFr(r.date)}`, color: KIND[r.kind]?.[2] || '#0066cc'})), [], {height: 380, emptyText: i18n('Aucune de ces sorties n’a encore de position.'), interactive: true}) : '';
            dlg.querySelector('[data-i36-list]').innerHTML = list.map(r => `<li data-i36-sortie="${esc(r.key)}"><span class="i36-sk" aria-hidden="true">${KIND[r.kind]?.[0] || '📍'}</span><span><b>${esc(r.title)}</b>${r.trip ? ` <small class="muted">· 🚗 ${esc(r.trip)}</small>` : ''}<br><small>${esc([dayFr(r.date) || i18n('date à préciser'), resultOf(r)].filter(Boolean).join(' · '))}${Number.isFinite(r.lat) ? '' : ` · <em>${esc(i18n('pas encore placé sur la carte'))}</em>`}</small></span></li>`).join('');
        };
        dlg.addEventListener('click', e => {
            const c = e.target.closest('[data-i36-kind]'); if (c) { const k = c.dataset.i36Kind; on.has(k) ? on.delete(k) : on.add(k); c.setAttribute('aria-pressed', String(on.has(k))); paint(); return; }
            if (e.target.closest('[data-i36-sprint]')) { const list = shown(); UI().printDocument?.(`<!doctype html><html lang="${esc(window.LCNDA_I18N?.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(i18n('Mes sorties'))}</title><style>body{font:12px/1.4 system-ui,sans-serif;margin:0}h1{font-size:18px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top}</style></head><body><h1>🥾 ${esc(i18n('Mes sorties'))}</h1><table><thead><tr><th></th><th>${esc(i18n('Où'))}</th><th>${esc(i18n('Date'))}</th><th>${esc(i18n('Ce que j’y ai trouvé'))}</th></tr></thead><tbody>${list.map(r => `<tr><td>${KIND[r.kind]?.[0] || ''}</td><td>${esc(r.title)}${r.trip ? `<br><small>${esc(r.trip)}</small>` : ''}</td><td>${esc(dayFr(r.date))}</td><td>${esc(resultOf(r))}</td></tr>`).join('')}</tbody></table></body></html>`, {key: 'idees36-sorties'}); return; }
            if (e.target.closest('[data-i36-slayout]')) { const list = shown(); if (!list.length || !I36.toLayout) return; I36.toLayout(i18n('Mes sorties'), sortiesSvg(list)); }
        });
        paint(); I36._sorties = {dlg, rows}; return dlg;
    }};
    function sortiesSvg(list) {
        const pts = list.filter(r => Number.isFinite(r.lat)), W = 800, MAPH = pts.length ? 420 : 0, lines = list.slice(0, 30);
        let la0 = Math.min(...pts.map(p => p.lat)), la1 = Math.max(...pts.map(p => p.lat)), lo0 = Math.min(...pts.map(p => p.lon)), lo1 = Math.max(...pts.map(p => p.lon));
        if (la1 - la0 < 0.2) { la0 -= 0.1; la1 += 0.1; } if (lo1 - lo0 < 0.2) { lo0 -= 0.1; lo1 += 0.1; }
        const X = v => 40 + (v - lo0) / (lo1 - lo0) * (W - 80), Y = v => 50 + (la1 - v) / (la1 - la0) * (MAPH - 60);
        const H = 60 + MAPH + lines.length * 24 + 20;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="system-ui,sans-serif"><rect width="${W}" height="${H}" fill="#fff"/><text x="40" y="34" font-size="22" font-weight="700">🥾 ${esc(i18n('Mes sorties'))}</text>
            ${MAPH ? `<rect x="30" y="44" width="${W - 60}" height="${MAPH - 40}" fill="#f4f1ea" stroke="#000"/>${pts.map(p => `<circle cx="${X(p.lon).toFixed(1)}" cy="${Y(p.lat).toFixed(1)}" r="7" fill="${KIND[p.kind]?.[2] || '#0066cc'}" stroke="#fff" stroke-width="2"/><text x="${(X(p.lon) + 10).toFixed(1)}" y="${(Y(p.lat) + 4).toFixed(1)}" font-size="12">${esc(p.title.slice(0, 40))}</text>`).join('')}` : ''}
            ${lines.map((r, i) => `<text x="40" y="${60 + MAPH + i * 24}" font-size="14">${KIND[r.kind]?.[0] || '📍'} ${esc(r.title)} · ${esc(dayFr(r.date))}${resultOf(r) ? ` · ${esc(resultOf(r))}` : ''}</text>`).join('')}</svg>`;
    }
    document.addEventListener('click', e => { if (e.target.closest?.('[data-open-sorties]')) { e.preventDefault(); ext.sorties.open(); } });

    /* ═════════ 🏆 n° 32 Le palmarès de la famille ═════════ */
    const PK = 'genealogie-jeux-palmares'; // sur cet ordinateur seulement : LOCAL_ONLY (app.js), APP_SETTINGS_LOCAL_ONLY (lib/settings.php), ALL_SKIP (heritage-studio.js)
    const pal = () => { try { const v = JSON.parse(localStorage.getItem(PK) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? {cur: Number(v.cur) || 0, players: v.players && typeof v.players === 'object' ? v.players : {}, wins: v.wins && typeof v.wins === 'object' ? v.wins : {}} : {cur: 0, players: {}, wins: {}}; } catch (_) { return {cur: 0, players: {}, wins: {}}; } };
    const palSet = v => { try { localStorage.setItem(PK, JSON.stringify(v)); } catch (_) {} };
    I36.palmares = pal;
    const gameName = k => { const v = (window.LCNDA_JEUX_FAMILLE?.VARIANTS || []).find(x => x[0] === k); return v ? v[1] : (GAMES.find(g => g.k === k)?.label ? i18n(GAMES.find(g => g.k === k).label) : k); };
    /** une victoire comptée par les records des jeux → au joueur choisi (jamais en consultation) */
    I36.credit = game => { if (kiosk()) return false; const p = pal(); if (!p.cur || !p.players[p.cur]) return false; const w = p.wins[p.cur] = p.wins[p.cur] || {}; w[game] = (Number(w[game]) || 0) + 1; palSet(p); return true; };
    function wrapRecords() {
        const JP = window.LCNDA_JEUX_PLATEAU; if (!JP?.records || JP.records.__i36) return;
        const add0 = JP.records.add.bind(JP.records);
        JP.records.add = (game, k, res, best = null, once = null) => {
            const seen = !!(once?.g?._rec && once.g._rec[once.id || 'r']);
            const r = add0(game, k, res, best, once);
            if (res === 'w' && !seen) I36.credit(game);
            return r;
        };
        JP.records.__i36 = true;
    }
    I36.wrapRecords = wrapRecords;
    const curName = () => { const p = pal(); return p.cur && p.players[p.cur] ? p.players[p.cur] : ''; };
    I36.openPalmares = () => {
        if (kiosk()) return toast(i18n('Le palmarès reste sur cet ordinateur : caché en consultation.'), 'error');
        wrapRecords();
        const dlg = dialog('i36-pal-dlg', `🎲 ${i18n('JEUX')}`, i18n('🏆 Le palmarès de la famille'), `<div class="i36-pal-who"><span>${esc(i18n('Qui joue en ce moment ?'))}</span> <b data-i36-cur></b> <button type="button" class="button small" data-i36-pick>👤 ${esc(i18n('Choisir sa fiche'))}</button><button type="button" class="button small secondary" data-i36-nobody>${esc(i18n('Personne (pas compté)'))}</button></div>
            <div data-i36-table></div><p class="muted i36-small">🔒 ${esc(i18n('Sur cet ordinateur seulement. Caché en consultation, jamais envoyé ailleurs. Les victoires comptées sont celles des jeux qui gardent un record (casse-tête, plateaux, cartes…).'))}</p>
            <div class="page-actions">${layoutBtn('data-i36-pal-layout')}</div><div data-jtp></div>`);
        window.LCNDA_JEUX_POINTS?.fill(dlg.querySelector('[data-jtp]')); // 📋 les points des jeux traditionnels (app-jeu-trad-points.js)
        const rank = () => { const p = pal(); return Object.keys(p.players).map(id => { const w = p.wins[id] || {}, tot = Object.values(w).reduce((a, b) => a + (Number(b) || 0), 0), best = Object.entries(w).sort((a, b) => b[1] - a[1])[0]; return {id, name: p.players[id], tot, best: best ? gameName(best[0]) : ''}; }).sort((a, b) => b.tot - a.tot || a.name.localeCompare(b.name, 'fr')); };
        const MED = ['🥇', '🥈', '🥉'];
        const paint = () => {
            dlg.querySelector('[data-i36-cur]').textContent = curName() || i18n('personne');
            const rs = rank();
            dlg.querySelector('[data-i36-table]').innerHTML = rs.length ? `<div class="data-table-wrap"><table class="data-table i36-pal" data-i36-pal><thead><tr><th></th><th>${esc(i18n('Joueur'))}</th><th>${esc(i18n('Victoires'))}</th><th>${esc(i18n('Meilleur jeu'))}</th><th></th></tr></thead><tbody>${rs.map((r, i) => `<tr><td>${MED[i] || i + 1}</td><td>${esc(r.name)}</td><td><b>${r.tot}</b></td><td>${esc(r.best || '—')}</td><td><button type="button" class="icon-button small danger" data-i36-pdel="${esc(r.id)}" aria-label="${esc(i18n('Retirer du palmarès'))}">🗑</button></td></tr>`).join('')}</tbody></table></div>`
                : A().empty(i18n('Personne au palmarès : « 👤 Choisir sa fiche », puis joue. Chaque victoire s’ajoute ici.'), {icon: '🏆'});
        };
        dlg.addEventListener('click', async e => {
            if (e.target.closest('[data-i36-pick]')) { const it = await P()?.openPicker?.({kind: 'person', title: i18n('Qui joue ?')}); if (!it?.id) return; const p = pal(); p.players[it.id] = String(it.name || it.label || it.title || it.text || i18n('Joueur')); p.cur = Number(it.id); palSet(p); paint(); return; }
            if (e.target.closest('[data-i36-nobody]')) { const p = pal(); p.cur = 0; palSet(p); paint(); return; }
            const d = e.target.closest('[data-i36-pdel]'); if (d) { const before = pal(), p = JSON.parse(JSON.stringify(before)), id = d.dataset.i36Pdel, nm = p.players[id]; delete p.players[id]; delete p.wins[id]; if (Number(p.cur) === Number(id)) p.cur = 0; palSet(p); paint(); undoToast(i18n('{nm} retiré du palmarès', {nm}), {undo: () => { palSet(before); if (dlg.isConnected) paint(); }}); return; }
            if (e.target.closest('[data-i36-pal-layout]') && I36.toLayout) { const rs = rank(); I36.toLayout(i18n('Le palmarès de la famille'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 ${100 + rs.length * 40}" font-family="system-ui,sans-serif"><rect width="700" height="${100 + rs.length * 40}" fill="#fff"/><text x="40" y="50" font-size="28" font-weight="700">🏆 ${esc(i18n('Le palmarès de la famille'))}</text>${rs.map((r, i) => `<text x="40" y="${100 + i * 40}" font-size="20">${MED[i] || i + 1} ${esc(r.name)} — ${r.tot} · ${esc(r.best)}</text>`).join('')}</svg>`); }
        });
        paint(); I36._pal = dlg; return dlg;
    };

    /* ═════════ 🎲 n° 33 Quel jeu ce soir ? ═════════ */
    // joueurs : ceux de chaque jeu (players: {min, max} des app-jeu-*.js) ; âge conseillé et durée d'une partie : ajoutés ici (estimations)
    const GAMES = [
        {k: 'horses', label: 'Petits chevaux', min: 2, max: 4, age: 5, t: 30, fam: 1}, {k: 'goose', label: 'Jeu de l’oie', min: 2, max: 10, age: 5, t: 25, fam: 1}, {k: 'snakes', label: 'Serpents et échelles', min: 2, max: 10, age: 5, t: 20, fam: 1},
        {k: 'memory', label: '🃏 Memory des portraits', min: 1, max: 4, age: 5, t: 15, fam: 1}, {k: 'quiz', label: '🕵️ Qui est-ce ? des ancêtres', min: 1, max: 2, age: 7, t: 15, fam: 1},
        {k: 'septfamilles', label: '🃏 Jeu des 7 familles des ancêtres', min: 2, max: 4, age: 6, t: 20, fam: 1}, {k: 'lotoancetres', label: '🎱 Loto des ancêtres', min: 1, max: 4, age: 5, t: 20, fam: 1},
        {k: 'timeline', label: '📅 La bonne date', min: 1, max: 4, age: 9, t: 15, fam: 1}, {k: 'ounaissance', label: '📍 Où est-il né ?', min: 1, max: 4, age: 9, t: 15, fam: 1},
        {k: 'plusvieux', label: '⚖️ Plus vieux ou plus jeune ?', min: 1, max: 4, age: 8, t: 10, fam: 1}, {k: 'quellien', label: '🧬 Quel lien de parenté ?', min: 1, max: 4, age: 10, t: 15, fam: 1},
        {k: 'prenomepoque', label: '👶 Le prénom de quelle époque ?', min: 1, max: 4, age: 10, t: 10, fam: 1}, {k: 'bonmetier', label: '🛠 Le bon métier', min: 1, max: 4, age: 8, t: 10, fam: 1},
        {k: 'yams', label: '🎲 Yams', min: 1, max: 4, age: 8, t: 30}, {k: 'q421', label: '⚂ 421', min: 2, max: 6, age: 8, t: 20}, {k: 'dixmille', label: '⚅ Dix mille', min: 2, max: 6, age: 8, t: 30},
        {k: 'petitbac', label: '🅰️ Petit bac des ancêtres', min: 1, max: 6, age: 8, t: 20, fam: 1}, {k: 'papiers', label: '📝 Petits papiers', min: 2, max: 4, age: 8, t: 20}, {k: 'cartes', label: '🂡 Jeux de cartes à plusieurs', min: 2, max: 8, age: 8, t: 30},
        {k: 'dominos', label: '🁫 Dominos', min: 2, max: 4, age: 6, t: 20}, {k: 'morpion', label: '❌ Morpion à règles libres', min: 2, max: 6, age: 5, t: 10}, {k: 'halma', label: '✡ Dames chinoises', min: 2, max: 6, age: 7, t: 30},
        {k: 'barricades', label: '🚧 Course à barricades', min: 2, max: 4, age: 7, t: 30}, {k: 'motsgrille', label: '🔠 Mots sur la grille', min: 2, max: 4, age: 9, t: 30}, {k: 'motlong', label: '🔤 Le mot le plus long', min: 1, max: 4, age: 9, t: 15},
        {k: 'charades', label: '🧩 Charades des noms et des villages', min: 1, max: 4, age: 8, t: 15}, {k: 'rebus', label: '🔣 Rébus des noms et des villages', min: 1, max: 4, age: 8, t: 15}, {k: 'tangram', label: '📐 Tangram', min: 1, max: 4, age: 6, t: 15},
        {k: 'echecs', label: '♟️ Échecs', min: 2, max: 2, age: 8, t: 45}, {k: 'dames', label: '⛀ Dames', min: 2, max: 2, age: 7, t: 30}, {k: 'backgammon', label: '🟤 Backgammon', min: 2, max: 2, age: 8, t: 30},
        {k: 'awale', label: '🌰 Awalé', min: 2, max: 2, age: 7, t: 20}, {k: 'moulin', label: '🔳 Jeu du moulin', min: 2, max: 2, age: 7, t: 15}, {k: 'naval', label: '⚓ Bataille navale', min: 2, max: 2, age: 7, t: 20},
        {k: 'reversi', label: '⚫ Reversi', min: 2, max: 2, age: 7, t: 20}, {k: 'nim', label: '🔥 Nim et Marienbad (allumettes)', min: 2, max: 2, age: 7, t: 10},
        {k: 'sudoku', label: '🧮 Sudoku', min: 1, max: 1, age: 9, t: 20}, {k: 'patience', label: '🂠 Patiences (jeux de cartes)', min: 1, max: 1, age: 8, t: 15}, {k: 'mahjong', label: '🀄 Le mahjong des ancêtres', min: 1, max: 1, age: 8, t: 15}, {k: 'troistuiles', label: '🀄 Jeu des trois tuiles', min: 1, max: 1, age: 6, t: 10},
        // les jeux traditionnels (app-jeu-trad*.js)
        {k: 'surakarta', label: '🐚 Surakarta, le jeu aux huit boucles', min: 2, max: 2, age: 8, t: 15}, {k: 'konane', label: '🌋 Konane, les dames d’Hawaï', min: 2, max: 2, age: 7, t: 10}, {k: 'lievre', label: '🐇 Le lièvre et les trois chiens', min: 2, max: 2, age: 6, t: 3},
        {k: 'sable', label: '🏝 Cinq jeux tracés dans le sable', min: 2, max: 2, age: 5, t: 10}, {k: 'pachisi', label: '🏁 Pachisi, la course en croix', min: 2, max: 4, age: 6, t: 30, fam: 1}, {k: 'mancala4', label: '🌱 Le mancala à quatre rangées', min: 2, max: 2, age: 7, t: 10},
        {k: 'jonchets', label: '🥢 Les jonchets', min: 1, max: 6, age: 5, t: 5, fam: 1}, {k: 'quillier', label: '🎳 Le quillier', min: 1, max: 8, age: 4, t: 5, fam: 1}, {k: 'tonneau', label: '🐸 Le jeu du tonneau', min: 1, max: 6, age: 6, t: 3, fam: 1},
        {k: 'cible', label: '🎯 La cible des ancêtres', min: 1, max: 6, age: 6, t: 5, fam: 1}, {k: 'boules', label: '🟤 Boules, palets et billes', min: 2, max: 2, age: 5, t: 5, fam: 1}, {k: 'billard', label: '🎱 Le billard à trois billes', min: 1, max: 2, age: 9, t: 10, fam: 1},
        {k: 'echecsdavant', label: '⭕ Les échecs d’avant, dont les échecs ronds', min: 2, max: 2, age: 10, t: 30}, {k: 'nombres', label: '🔢 Le combat des nombres', min: 1, max: 2, age: 9, t: 10},
        {k: 'champ', label: '🌾 Le partage du champ', min: 1, max: 1, age: 8, t: 10, fam: 1}, {k: 'acte', label: '📜 L’acte déchiré', min: 1, max: 2, age: 7, t: 10, fam: 1}, {k: 'village', label: '🏘 L’énigme du village', min: 1, max: 2, age: 10, t: 15, fam: 1},
        {k: 'colporteur', label: '🎒 La tournée du colporteur', min: 1, max: 1, age: 9, t: 10, fam: 1}, {k: 'echellemots', label: '🪜 L’échelle de mots', min: 1, max: 2, age: 8, t: 3, fam: 1}, {k: 'petitscarres', label: '✏️ Les petits carrés', min: 2, max: 4, age: 6, t: 5, fam: 1},
        {k: 'croix5', label: '✳️ La croix des cinq points', min: 1, max: 1, age: 9, t: 20, fam: 1}, {k: 'armoire', label: '🚪 L’armoire à sortir', min: 1, max: 1, age: 7, t: 15, fam: 1}, {k: 'carreaux', label: '🟦 Les carreaux de la cuisine', min: 1, max: 1, age: 5, t: 5},
        {k: 'riviere', label: '🛶 Le passage de la rivière', min: 1, max: 6, age: 6, t: 5, fam: 1}, {k: 'coucou', label: '🐦 Le coucou, l’as qui court', min: 4, max: 20, age: 5, t: 10, fam: 1}, {k: 'toton', label: '🌀 Le toton', min: 2, max: 6, age: 4, t: 5, fam: 1},
        {k: 'cubes', label: '🧊 Les cubes aux six images', min: 1, max: 2, age: 3, t: 3, fam: 1}, {k: 'cour', label: '🏃 Jeux de cour, vus de haut', min: 6, max: 30, age: 5, t: 10, fam: 1},
        {k: 'puzzle', label: '🧩 Puzzle', min: 1, max: 4, age: 4, t: 30, fam: 1}, {k: 'laby', label: '🌀 Labyrinthe', min: 1, max: 1, age: 5, t: 10}];
    I36.GAMES = GAMES;
    const FAMOK = k => (window.LCNDA_JEUX_FAMILLE?.KEYS || []).includes(k);
    /** 3 jeux qui conviennent : joueurs dans les bornes, le plus jeune assez grand, une partie qui tient dans le temps */
    I36.suggest = ({n = 2, young = 8, old = 70, time = 30} = {}) => {
        const ok = GAMES.filter(g => n >= g.min && n <= g.max && young >= g.age && g.t <= time);
        const score = g => (g.fam ? 3 : 0) + (n >= 3 && g.max >= 3 ? 2 : 0) - Math.abs(time - g.t) / 15 + (old - young >= 30 && g.age <= 7 ? 1 : 0);
        return ok.sort((a, b) => score(b) - score(a) || a.t - b.t).slice(0, 3);
    };
    const KEY_Q = 'genealogie-jeux-quel-jeu'; // le dernier choix (joueurs, âges, temps) : un réglage, sans nom
    const lastQ = () => { try { const v = JSON.parse(localStorage.getItem(KEY_Q) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    async function launch(k) {
        if (window.LCNDA_PARTS?.openFamilyGame && FAMOK(k)) { if (await window.LCNDA_PARTS.openFamilyGame(k)) return; }
        if (A().state.module !== 'jeu') await A().setModule('jeu');
        document.querySelector('[data-goose-new]')?.click();
        // le formulaire « ＋ Nouvelle partie » peut se redessiner : on choisit le jeu jusqu'à ce qu'il reste choisi
        for (let i = 0, ok = 0; i < 30 && ok < 3; i++) { await new Promise(r => setTimeout(r, 150)); const sel = document.querySelector('select[name="variant"]'); if (!sel || ![...sel.options].some(o => o.value === k)) continue;
            if (sel.value === k) { ok++; continue; } ok = 0; sel.value = k; sel.dispatchEvent(new Event('change', {bubbles: true})); }
    }
    I36.launch = launch;
    I36.openQuelJeu = () => {
        const q = {n: 4, young: 7, old: 75, time: 30, ...lastQ()};
        const dlg = dialog('i36-quel-dlg', `🎲 ${i18n('JEUX')}`, i18n('🎲 Quel jeu ce soir ?'), `<form class="i36-quel-form" data-i36-quel data-lc-nosubmit>
            <label>👥 ${esc(i18n('Joueurs'))}<input type="number" name="n" min="1" max="30" value="${q.n}"></label>
            <label>🧒 ${esc(i18n('Le plus jeune (ans)'))}<input type="number" name="young" min="3" max="99" value="${q.young}"></label>
            <label>👵 ${esc(i18n('Le plus âgé (ans)'))}<input type="number" name="old" min="3" max="110" value="${q.old}"></label>
            <label>⏱ ${esc(i18n('Le temps qu’on a'))}<select name="time">${[10, 20, 30, 45, 60].map(m => `<option value="${m}" ${Number(q.time) === m ? 'selected' : ''}>${esc(i18n('{n} min', {n: String(m)}))}</option>`).join('')}</select></label></form>
            <div class="i36-quel-out" data-i36-quel-out></div><p class="muted i36-small">${esc(i18n('L’âge et la durée sont des repères : à vous de voir.'))}</p>`);
        const paint = () => {
            const f = dlg.querySelector('[data-i36-quel]'), v = {n: Math.max(1, Number(f.n.value) || 1), young: Math.max(3, Number(f.young.value) || 3), old: Math.max(3, Number(f.old.value) || 3), time: Number(f.time.value) || 30};
            try { localStorage.setItem(KEY_Q, JSON.stringify(v)); } catch (_) {}
            const s = I36.suggest(v);
            dlg.querySelector('[data-i36-quel-out]').innerHTML = s.length ? `<div class="i36-quel-cards">${s.map(g => `<article class="i36-quel-card" data-i36-game="${esc(g.k)}"><h3>${esc(i18n(g.label))}</h3><p>${esc(g.min === g.max ? i18n('{n} joueurs', {n: String(g.min)}) : i18n('{a} à {b} joueurs', {a: String(g.min), b: String(g.max)}))} · ${esc(i18n('dès {n} ans', {n: String(g.age)}))} · ${esc(i18n('≈ {n} min', {n: String(g.t)}))}</p><button type="button" class="button small" data-i36-play-game="${esc(g.k)}">▶ ${esc(i18n('Jouer'))}</button></article>`).join('')}</div>`
                : A().empty(i18n('Aucun jeu ne colle : un peu plus de temps, ou moins de joueurs ?'), {icon: '🎲'});
        };
        dlg.addEventListener('input', e => { if (e.target.closest('[data-i36-quel]')) paint(); }); // (pas « change » : il redessinerait les cartes sous le clic)
        dlg.addEventListener('click', e => { const b = e.target.closest('[data-i36-play-game]'); if (b) { dlg.close(); launch(b.dataset.i36PlayGame).catch(err => toast(err.message, 'error')); } });
        paint(); return dlg;
    };

    /* la colonne des Jeux : deux boutons sous « ＋ Nouvelle partie » (crochet dans app-jeu.js) */
    ext.jeuxSide = () => { wrapRecords(); return `<button class="side-button i36-side" type="button" data-i36-quel-open><strong>🎲 ${esc(i18n('Quel jeu ce soir ?'))}</strong><small>${esc(i18n('3 jeux pour vous'))}</small></button>${kiosk() ? '' : `<button class="side-button i36-side" type="button" data-i36-pal-open><strong>🏆 ${esc(i18n('Palmarès', {ctx: 'scores'}))}</strong><small>${esc(curName() ? i18n('Joue : {nm}', {nm: curName()}) : i18n('Qui joue ?'))}</small></button>`}`; };
    document.addEventListener('click', e => {
        if (e.target.closest?.('[data-i36-quel-open]')) { e.preventDefault(); I36.openQuelJeu(); }
        else if (e.target.closest?.('[data-i36-pal-open]')) { e.preventDefault(); I36.openPalmares(); }
    });
    document.addEventListener('lcnda:lazy-loaded', wrapRecords);
})();
