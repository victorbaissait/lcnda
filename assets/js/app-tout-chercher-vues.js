/* LCNDA — 🔎 Tout chercher : les nouvelles façons de voir les résultats (maquette-tout-chercher-complet.html, « Résultats : nouvelles façons de voir »).
 *  · Voir : ☰ Liste · 📅 Frise (par décennies) · 📊 Compter (par métier, lieu, année, nom, type ; un clic sur une valeur l'ajoute à la barre).
 *  · Grouper la liste par : partie (comme avant), année, nom, lieu, type.
 *  · ⚖ Comparer avec… une recherche enregistrée ou celle d'avant : « N dans A et pas dans B », dans les deux, dans B seulement.
 *  · 🔔 Me prévenir : une alerte (genealogie-tout-chercher : alerts) ; à l'ouverture de Tout chercher, chaque alerte est refaite en fond
 *    et dit ses nouveaux résultats ; « Voir » les montre et les marque vus. ↶ Annuler partout.
 *  · Rien trouvé ? Des essais d'un clic : sans guillemets, sons proches, accents, sans les critères, partout, « Vouliez-vous dire … ? »
 *    (api tout_chercher_suggest k=proche : les noms de la base qui se prononcent ou s'écrivent presque pareil).
 *  Le texte des résultats est toujours échappé (itemHtml / esc). Les noms des personnes, jamais leurs numéros.
 *  API : LCNDA_EXT.tcVues = {barHtml, bodyHtml, emptyHtml, compareHtml, alertsHtml, compareMenu, addAlert, checkAlerts, seeAlert, delAlert, didYouMean, keyOf}
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const nf = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr');
    const toast = (m, k) => A().toast?.(m, k);

    const VIEWS = [['list', '☰', 'Liste'], ['frise', '📅', 'Frise'], ['count', '📊', 'Compter']];
    VIEWS.push(['map', '🗺', 'Carte']); // 🔎 « work » : les lieux des personnes trouvées (mapHtml)
    const GROUPS = [['part', 'partie'], ['year', 'année'], ['name', 'nom'], ['place', 'lieu'], ['type', 'type']];
    const COUNTS = [['metier', 'métier'], ['place', 'lieu'], ['year', 'année'], ['name', 'nom'], ['type', 'type']];
    const NONE = {year: 'sans date', name: 'pas une personne', place: 'sans lieu', type: '—', metier: 'sans métier'};

    /** la clé d'un résultat (pour comparer) : sa sorte et son numéro, ou son titre */
    const keyOf = it => (it.k === 'data' ? `data:${it.src}:${it.t}` : it.id != null && it.id !== '' ? `${it.k}:${it.id}` : `${it.k}:${fold(it.t)}`);
    const decade = y => (y == null || !Number.isFinite(Number(y)) ? null : Math.floor(Number(y) / 10) * 10);
    const typeOf = it => (it.k === 'person' ? T('personne') : it.k === 'media' ? String(it.l || '').split(' · ')[0] : it.k === 'data' ? T('Données') : String(it.l || ''));
    /** la valeur d'un résultat pour grouper ou compter */
    function valueOf(it, by, g) {
        switch (by) {
            case 'part': return g.label;
            case 'year': { const d = decade(it.y); return d == null ? null : `${d}–${d + 9}`; }
            case 'name': return it.ln || null;
            case 'place': return it.pl || null;
            case 'metier': return it.m ? String(it.m).trim().toLowerCase() : null;
            case 'type': return typeOf(it) || null;
        }
        return null;
    }
    /** les résultats rangés : [{label, n, items: [{it, ref}]}] ; « sans … » à la fin ; les années dans l'ordre */
    function buckets(groups, by, sorted) {
        const map = new Map(), none = [];
        groups.forEach(g => sorted(g.items || []).forEach(it => {
            const ref = `${g.key}:${(g.items || []).indexOf(it)}`, v = valueOf(it, by, g);
            if (v == null || v === '') { none.push({it, ref}); return; }
            if (!map.has(v)) map.set(v, []);
            map.get(v).push({it, ref});
        }));
        let out = [...map.entries()].map(([label, items]) => ({label, n: items.length, items}));
        if (by === 'year') out.sort((a, b) => parseInt(a.label, 10) - parseInt(b.label, 10));
        else out.sort((a, b) => b.n - a.n || String(a.label).localeCompare(String(b.label), 'fr', {sensitivity: 'base'}));
        if (none.length) out.push({label: T(NONE[by] || '—'), n: none.length, items: none, none: true});
        return out;
    }

    /* ═════ la barre « Voir » ═════ */
    function barHtml(st) {
        const sel = (attr, list, v, lab) => `<label class="tc-vsel">${esc(T(lab))} <select ${attr}>${list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
        return `<div class="tc-views" role="group" aria-label="${esc(T('Façon de voir les résultats'))}"><span class="tc-note">${esc(T('Voir :'))}</span>
            ${VIEWS.map(([k, i, l]) => `<button type="button" class="tc-vbtn${st.view === k ? ' on' : ''}" data-tc-view="${k}" aria-pressed="${st.view === k}">${i} ${esc(T(l))}</button>`).join('')}
            ${st.view === 'list' ? sel('data-tc-groupby', GROUPS, st.group, 'Grouper par :') : st.view === 'count' ? sel('data-tc-countby', COUNTS, st.countBy, 'Compter par :') : ''}</div>`;
    }

    /* ═════ le corps, selon la vue (h = {sorted, itemHtml, rx, closed, more, SHOW}) ═════ */
    function bodyHtml(groups, st, h) {
        if (st.view === 'frise') return friseHtml(groups, h);
        if (st.view === 'count') return countHtml(groups, st.countBy, h);
        if (st.view === 'map') return mapHtml(groups, h);
        return listHtml(groups, st.group, h);
    }
    function listHtml(groups, by, h) {
        return buckets(groups, by, h.sorted).map(b => {
            const key = `g:${by}:${b.label}`, open = !h.closed.has(key), shown = h.more.has(key) ? b.items : b.items.slice(0, h.SHOW), rest = b.items.length - shown.length;
            return `<section class="tc-group tc-grp" data-tc-g="${esc(b.label)}"><h3><button type="button" class="tc-toggle" data-tc-toggle="${esc(key)}" aria-expanded="${open}"><span class="tc-caret" aria-hidden="true">${open ? '▾' : '▸'}</span> ${esc(b.label)} <span class="tc-count">(${nf(b.n)})</span></button></h3>
                <div class="tc-body"${open ? '' : ' hidden'}><ul class="tc-list">${shown.map(x => h.itemHtml(x.it, x.ref, h.rx)).join('')}</ul>
                ${rest > 0 ? `<button type="button" class="button small secondary" data-tc-more="${esc(key)}">${esc(T('Voir les {n} autres', {n: nf(rest)}))}</button>` : ''}</div></section>`;
        }).join('');
    }
    function friseHtml(groups, h) {
        const bs = buckets(groups, 'year', h.sorted), dated = bs.filter(b => !b.none), none = bs.find(b => b.none);
        if (!dated.length) return `<p class="tc-note">${esc(T('Aucun de ces résultats n’a de date : la frise est vide.'))}</p>`;
        const max = Math.max(...dated.map(b => b.n));
        return `<ol class="tc-frise" aria-label="${esc(T('Frise par décennies'))}">${dated.map(b => `<li class="tc-fr-d"><span class="tc-fr-y">${esc(b.label)}</span><span class="tc-fr-bar" aria-hidden="true"><span style="width:${Math.max(4, Math.round(b.n / max * 100))}%"></span></span><span class="tc-count">${nf(b.n)}</span>
            <span class="tc-fr-its">${b.items.slice(0, 8).map(x => `<button type="button" class="tc-open" data-tc-open="${esc(x.ref)}">${esc(x.it.t)}${x.it.y != null ? ` <span class="tc-sub">${esc(x.it.y)}</span>` : ''}</button>`).join(' · ')}${b.items.length > 8 ? ` <span class="tc-sub">${esc(T('et {n} autres', {n: nf(b.items.length - 8)}))}</span>` : ''}</span></li>`).join('')}</ol>
            ${none ? `<p class="tc-note">${esc(T('{n} résultats sans date ne sont pas sur la frise.', {n: nf(none.n)}))}</p>` : ''}`;
    }
    // un clic sur une valeur comptée : elle va dans la barre (« métier:meunier »…)
    const COUNT_KEY = {metier: 'metier', name: 'nom', place: 'lieu', year: 'annee'};
    function countHtml(groups, by, h) {
        const bs = buckets(groups, by, h.sorted), max = Math.max(1, ...bs.map(b => b.n)), total = bs.reduce((n, b) => n + b.n, 0);
        if (!bs.length) return '';
        return `<p class="tc-note">${esc(T('{n} résultats chargés, comptés par {x}. Clique une valeur : elle s’ajoute à la barre.', {n: nf(total), x: T((COUNTS.find(c => c[0] === by) || ['', ''])[1])}))}</p>
            <div class="tc-table-wrap"><table class="tc-table tc-ctable"><thead><tr><th>${esc(T((COUNTS.find(c => c[0] === by) || ['', ''])[1]))}</th><th>${esc(T('Nombre'))}</th></tr></thead><tbody>
            ${bs.slice(0, 60).map(b => { const v = by === 'year' && !b.none ? b.label.replace('–', '..') : b.label;
                return `<tr><td>${COUNT_KEY[by] && !b.none ? `<button type="button" class="tc-ex" data-tc-countv="${esc(COUNT_KEY[by])}" data-tc-v="${esc(v)}">${esc(b.label)}</button>` : esc(b.label)}</td><td class="tc-cnum"><span class="tc-fr-bar" aria-hidden="true"><span style="width:${Math.max(4, Math.round(b.n / max * 100))}%"></span></span> ${nf(b.n)}</td></tr>`; }).join('')}</tbody></table></div>`;
    }

    /* ═════ 🗺 Carte : les lieux des personnes trouvées (api diagram_geo, what=people, dg_pop=people : les mêmes comptes que les Cartes) ═════ */
    const mapMem = new Map(); // « ids » → promesse des lieux (cette séance)
    function mapHtml(groups, h) {
        const ids = [...new Set(groups.flatMap(g => (g.items || []).filter(it => it.k === 'person' && it.id).map(it => Number(it.id))))].slice(0, 500);
        if (!ids.length) return `<p class="tc-note">${esc(T('La carte montre les lieux des personnes trouvées : il n’y a pas de personne dans ces résultats.'))}</p>`;
        const key = ids.join(',');
        if (!mapMem.has(key)) { mapMem.set(key, A().api('diagram_geo', {what: 'people', dg_pop: 'people', dg_ids: key}).then(r => r?.places || [], e => { mapMem.delete(key); throw e; })); if (mapMem.size > 12) mapMem.delete(mapMem.keys().next().value); }
        mapMem.get(key).then(places => fillMap(key, places), e => fillMap(key, null, e));
        return `<div class="tc-map" data-tc-map="${esc(key)}"><p class="tc-note">⏳ ${esc(T('Les lieux de {n} personnes…', {n: nf(ids.length)}))}</p></div>`;
    }
    function fillMap(key, places, err) {
        const box = [...document.querySelectorAll('.tc-page .tc-map[data-tc-map]')].find(b => b.dataset.tcMap === key);
        if (!box) return;
        if (err) { box.innerHTML = `<p class="tc-note">${esc(err.message || String(err))}</p>`; return; }
        const ok = (places || []).filter(p => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)) && p.lat !== null && p.lon !== null && Number(p.n) > 0);
        const vague = (places || []).filter(p => !ok.includes(p) && Number(p.n) > 0);
        if (!ok.length && !vague.length) { box.innerHTML = `<p class="tc-note">${esc(T('Aucun lieu connu pour ces personnes.'))}</p>`; return; }
        const W = 600, H = 400, pad = 24, lats = ok.map(p => Number(p.lat)), lons = ok.map(p => Number(p.lon));
        let la1 = Math.min(...lats), la2 = Math.max(...lats), lo1 = Math.min(...lons), lo2 = Math.max(...lons);
        if (la2 - la1 < 0.2) { la1 -= 0.1; la2 += 0.1; } if (lo2 - lo1 < 0.2) { lo1 -= 0.1; lo2 += 0.1; }
        const kx = Math.cos(((la1 + la2) / 2) * Math.PI / 180), sc = Math.min((W - 2 * pad) / ((lo2 - lo1) * kx), (H - 2 * pad) / (la2 - la1));
        const x = lon => pad + (lon - lo1) * kx * sc + ((W - 2 * pad) - (lo2 - lo1) * kx * sc) / 2, y = lat => pad + (la2 - lat) * sc + ((H - 2 * pad) - (la2 - la1) * sc) / 2;
        const max = Math.max(1, ...ok.map(p => Number(p.n))), r = n => 4 + 14 * Math.sqrt(Number(n) / max);
        const label = p => `${p.name}${p.county ? ` (${p.county})` : ''}`;
        box.innerHTML = `<p class="tc-note">${esc(T('{n} lieux. Clique un lieu : il s’ajoute à la barre.', {n: nf(ok.length + vague.length)}))}</p>
            <svg class="tc-map-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Carte des lieux des personnes trouvées'))}">
            ${ok.slice().sort((a, b) => b.n - a.n).map(p => `<circle cx="${x(Number(p.lon)).toFixed(1)}" cy="${y(Number(p.lat)).toFixed(1)}" r="${r(p.n).toFixed(1)}"><title>${esc(label(p))} : ${esc(T('{n} personnes', {n: nf(p.n)}))}</title></circle>`).join('')}</svg>
            <ul class="tc-map-list">${[...ok, ...vague].slice(0, 80).map(p => `<li><button type="button" class="tc-ex" data-tc-countv="lieu" data-tc-v="${esc(p.name)}">📍 ${esc(label(p))}</button> <span class="tc-count">${esc(nf(p.n))}</span>${ok.includes(p) ? '' : ` <span class="tc-sub">${esc(T('sans coordonnées'))}</span>`}</li>`).join('')}</ul>`;
    }

    /* ═════ rien trouvé : des essais d'un clic ═════ */
    function emptyHtml(st) {
        const tries = [];
        if (/["«»“”]/.test(st.q)) tries.push(['noquote', 'Essayer sans guillemets']);
        if (!st.o.phon) tries.push(['phon', 'Avec les sons proches']);
        if (!st.o.accents) tries.push(['accents', 'Sans tenir compte des accents']);
        if (st.o.word) tries.push(['word', 'Pas seulement le mot entier']);
        if (st.hasFields) tries.push(['nocrit', 'Sans les critères']);
        if (st.fewParts) tries.push(['all', 'Chercher dans toutes les parties']);
        return `<div class="tc-empty-box"><p class="tc-empty">${esc(T('Rien ne correspond. Essaie moins de mots, « Sons proches », ou retire un critère.'))}</p>
            <p class="tc-tries" data-tc-tries>${tries.length ? `<span class="tc-note">${esc(T('Essayer :'))}</span> ${tries.map(([k, l]) => `<button type="button" class="tc-chip tc-chip-add" data-tc-try="${k}">${esc(T(l))}</button>`).join(' ')}` : ''}<span data-tc-dym></span></p></div>`;
    }
    /** « Vouliez-vous dire … ? » : pour chaque mot de la barre (hors critères), le nom de la base le plus proche */
    async function didYouMean(words, box) {
        const out = [];
        for (const w of words.slice(0, 3)) {
            let r; try { r = await A().api('tout_chercher_suggest', {k: 'proche', q: w}); } catch (_) { continue; }
            const it = (r?.groups?.[0]?.items || [])[0];
            if (it?.title && fold(it.title) !== fold(w)) out.push([w, it.title]);
        }
        if (!out.length || !box.isConnected) return;
        box.innerHTML = out.map(([w, v]) => ` <button type="button" class="tc-chip tc-chip-add" data-tc-dym-w="${esc(w)}" data-tc-dym-v="${esc(v)}">${esc(T('Vouliez-vous dire {x} ?', {x: v}))}</button>`).join('');
    }

    /* ═════ ⚖ Comparer ═════ */
    /** tous les résultats d'une recherche (q, o), partie par partie (ctx.fetchAll) → la comparaison avec ce qui est montré */
    async function compareWith(b, ctx) {
        const cur = ctx.cur();
        if (!cur.res) return;
        cur.cmp = {name: b.name, busy: true, show: 'a'}; ctx.redraw();
        let other; try { other = await ctx.fetchAll(b.q, b.o); } catch (e) { cur.cmp = null; ctx.redraw(); return toast(e.message, 'error'); }
        const mine = ctx.items(), mk = new Set(mine.map(keyOf)), ok = new Set(other.map(keyOf));
        cur.cmp = {name: b.name, show: 'a', onlyA: mine.filter(x => !ok.has(keyOf(x))), both: mine.filter(x => ok.has(keyOf(x))), onlyB: other.filter(x => !mk.has(keyOf(x)))};
        ctx.redraw();
    }
    /** le petit menu : la recherche d'avant, puis les recherches enregistrées */
    function compareMenu(btn, ctx) {
        const cur = ctx.cur(), items = [];
        if (cur.prev && (cur.prev.q !== cur.q || JSON.stringify(cur.prev.o) !== JSON.stringify(cur.o))) items.push({icon: '↶', label: T('La recherche d’avant : « {q} »', {q: cur.prev.q || T('critères')}), run: () => compareWith({...cur.prev, name: cur.prev.q || T('la recherche d’avant')}, ctx)});
        ctx.saved().forEach(s => items.push({icon: '💾', label: s.name, run: () => compareWith({q: s.q || '', o: s.o || {}, name: s.name}, ctx)}));
        if (!items.length) return toast(T('Fais d’abord une autre recherche, ou enregistre-en une (💾), pour comparer.'));
        if (UI().menuAt) UI().menuAt(btn, items, {title: T('Comparer avec…')}); else items[0].run();
    }
    function compareHtml(cmp, h) {
        if (!cmp) return '';
        if (cmp.busy) return `<div class="tc-cmp"><p class="tc-note">⏳ ${esc(T('Comparaison avec « {n} »…', {n: cmp.name}))}</p></div>`;
        const tabs = [['a', 'dans A et pas dans B', cmp.onlyA], ['both', 'dans les deux', cmp.both], ['b', 'dans B et pas dans A', cmp.onlyB]];
        const list = (tabs.find(t => t[0] === cmp.show) || tabs[0])[2];
        return `<div class="tc-cmp" data-tc-cmp><h3>⚖ ${esc(T('A : cette recherche · B : « {n} »', {n: cmp.name}))} <button type="button" class="tc-chip-x" data-tc-cmpclose aria-label="${esc(T('Fermer la comparaison'))}">✕</button></h3>
            <div class="tc-cmp-tabs">${tabs.map(([k, l, xs]) => `<button type="button" class="tc-vbtn${cmp.show === k ? ' on' : ''}" data-tc-cmpshow="${k}" aria-pressed="${cmp.show === k}"><b>${nf(xs.length)}</b> ${esc(T(l))}</button>`).join('')}</div>
            <ul class="tc-list">${list.slice(0, 100).map((it, i) => `<li class="tc-it">${it.g ? `<span class="tc-lbl">${esc(it.g)}</span>` : ''}<button type="button" class="tc-open" data-tc-cmpopen="${esc(cmp.show)}:${i}">${esc(it.t)}</button>${it.s ? ` <span class="tc-sub">${esc(it.s)}</span>` : ''}</li>`).join('')}</ul>
            ${list.length > 100 ? `<p class="tc-note">${esc(T('Les {n} premiers seulement.', {n: 100}))}</p>` : ''}
            <p class="tc-note">${esc(T('Sur les résultats chargés de chaque recherche (voir « max: » pour en charger plus).'))}</p></div>`;
    }
    const cmpItem = (cmp, ref) => { const [k, i] = String(ref).split(':'); return ({a: cmp?.onlyA, both: cmp?.both, b: cmp?.onlyB}[k] || [])[Number(i)] || null; };

    /* ═════ 🔔 les alertes (genealogie-tout-chercher : alerts [{id, name, q, o, seen: [clés], at}]) ═════ */
    const alertList = ctx => (Array.isArray(ctx.readK().alerts) ? ctx.readK().alerts : []).filter(x => x && typeof x === 'object' && x.id);
    async function addAlert(ctx) {
        const cur = ctx.cur();
        if (ctx.kiosk()) return;
        if (!cur.res) return toast(T('Fais d’abord une recherche.'));
        const name = await A().askText?.({title: T('🔔 Me prévenir'), message: T('À chaque ouverture de « Tout chercher », l’app refait cette recherche et dit s’il y a de nouveaux résultats.'), value: (cur.q || T('Mes critères')).slice(0, 80), okLabel: T('Me prévenir')});
        if (!name || !String(name).trim()) return;
        const item = {id: `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: String(name).trim().slice(0, 80), q: cur.q, o: JSON.parse(JSON.stringify(cur.o)), seen: ctx.items().map(keyOf).slice(0, 3000), at: new Date().toISOString().slice(0, 10)};
        const add = () => { ctx.writeK(v => { v.alerts = [...alertList(ctx).filter(x => x.id !== item.id), item]; }); ctx.drawAlerts(); };
        const del = () => { ctx.writeK(v => { v.alerts = alertList(ctx).filter(x => x.id !== item.id); }); ctx.drawAlerts(); };
        add();
        A().undoToast?.(T('🔔 Alerte « {n} » créée', {n: item.name}), {undo: del, redo: add});
    }
    /** à l'ouverture : chaque alerte refaite en fond (8 au plus) ; hits[id] = nouveaux résultats */
    async function checkAlerts(ctx) {
        const cur = ctx.cur(), list = alertList(ctx).slice(0, 8);
        for (const a of list) {
            let items; try { items = await ctx.fetchAll(a.q || '', a.o || {}); } catch (_) { continue; }
            const seen = new Set(a.seen || []);
            cur.alertHits[a.id] = items.filter(x => !seen.has(keyOf(x)));
            ctx.drawAlerts();
        }
    }
    function seeAlert(id, ctx) {
        const a = alertList(ctx).find(x => x.id === id); if (!a) return;
        const cur = ctx.cur(), hits = cur.alertHits[id] || [];
        const before = a.seen || [], after = [...new Set([...before, ...hits.map(keyOf)])].slice(-3000);
        ctx.writeK(v => { v.alerts = alertList(ctx).map(x => (x.id === id ? {...x, seen: after} : x)); });
        cur.alertHits[id] = []; // vus : « rien de nouveau »
        ctx.drawAlerts();
        ctx.runSearch(a.q || '', a.o || {});
    }
    function delAlert(id, ctx) {
        const list = alertList(ctx), a = list.find(x => x.id === id), at = list.indexOf(a); if (!a) return;
        const del = () => { ctx.writeK(v => { v.alerts = alertList(ctx).filter(x => x.id !== id); }); ctx.drawAlerts(); };
        del();
        A().undoToast?.(T('Alerte « {n} » supprimée', {n: a.name}), {undo: () => { const now = alertList(ctx); now.splice(Math.min(at, now.length), 0, a); ctx.writeK(v => { v.alerts = now; }); ctx.drawAlerts(); }, redo: del});
    }
    function alertsHtml(ctx) {
        const list = alertList(ctx), hits = ctx.cur().alertHits, ro = ctx.kiosk();
        if (!list.length) return '';
        return `<details class="tc-box tc-saved tc-alerts" open><summary><b>🔔 ${esc(T('Mes alertes'))}</b> <span class="tc-count">(${nf(list.length)})</span></summary>
            <ul class="tc-saved-list">${list.map(a => { const n = hits[a.id] ? hits[a.id].length : null;
                return `<li data-tc-alert="${esc(a.id)}"><button type="button" class="tc-open" data-tc-alert-see="${esc(a.id)}">▶ ${esc(a.name)}</button>${a.q ? ` <code class="tc-q">${esc(a.q)}</code>` : ''}
                    <span class="tc-alert-n${n ? ' is-new' : ''}">${n == null ? esc(T('vérification…')) : n ? esc(T('🔔 {n} nouveaux', {n: nf(n)})) : esc(T('rien de nouveau'))}</span>${ro ? '' : ` <button type="button" class="tc-chip-x" data-tc-alert-del="${esc(a.id)}" aria-label="${esc(T('Supprimer « {n} »', {n: a.name}))}">✕</button>`}</li>`; }).join('')}</ul></details>`;
    }

    ext.tcVues = {VIEWS, GROUPS, COUNTS, barHtml, bodyHtml, emptyHtml, didYouMean, compareMenu, compareHtml, cmpItem, addAlert, checkAlerts, seeAlert, delAlert, alertsHtml, alertList, keyOf, buckets};
})();
