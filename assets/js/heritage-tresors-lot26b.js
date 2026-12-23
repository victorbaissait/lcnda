/**
 * ✨ Trésors — lot 26 (2/3), avec les aides de heritage-tresors-lot26.js (ext.L26).
 * Ici : ⏳ « À combien de vies de… » (1789, 1500…, en comptant les vraies générations de l'arbre), 🤱 « Qui a pu tenir qui dans ses
 * bras ? », 💞 La distance de l'amour, 🥾 En jours de marche, 🧭 La boussole des origines, 🗓 L'année de travail de l'ancêtre,
 * 🥕 Le potager d'autrefois, 📝 La dictée du certificat d'études (textes du domaine public, sources ↗, lus par la voix de l'ordinateur),
 * 🧮 Le calcul à l'ancienne (sous, livres, aunes : les calculs du 🪙 Convertisseur d'autrefois, LCNDA_AUTREFOIS).
 * Règles : comme le lot (H.safe dans ce qui s'imprime ou s'exporte, H.play dans les jeux ; consultation : lecture seule ; réglages
 * sous « genealogie-tresors-lot26 »). Les repères des métiers et du potager sont des repères généraux, sans chiffre inventé.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26;
    if (!X) return;
    const {i18n, esc, N} = X;
    const yearNow = () => new Date().getFullYear();
    const startOf = (T, tr) => T.start(tr) || H().startSafe(T, tr);
    /** le nom d'une personne, ou « toi » si on ne peut pas la montrer (la personne de départ vivante) */
    const nameOr = (T, p) => (H().safe(p) ? T.name(p) : i18n('toi'));

    /* ═════════ ⏳ 42. « À combien de vies de… » ═════════ */
    /** le plus court chemin de vies (de parent en parent) jusqu'à un ancêtre vivant l'année y → [personnes] ou null */
    X.livesTo = (tr, root, y) => { const prev = new Map([[root.id, null]]); let cur = [root];
        const alive = p => p.by && p.by <= y && (p.dy ? p.dy >= y : p.by > y - 90);
        for (let g = 0; g < 40 && cur.length; g++) { const hit = cur.find(alive); if (hit && hit !== root) { const out = []; for (let q = hit; q; q = prev.get(q.id)) out.unshift(q); return out; }
            if (hit === root) return [root];
            const nx = []; cur.forEach(p => [p.father, p.mother].forEach(id => { const a = tr.byId.get(id); if (a && !prev.has(a.id)) { prev.set(a.id, p); nx.push(a); } })); cur = nx; }
        return null; };
    async function renderLives(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), root = startOf(T, tr);
        if (!root) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '⏳'}); return; }
        const pref = X.pref('vies-de'), PRESETS = [1500, 1610, 1715, 1789, 1870, 1914];
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Combien de vies, mises bout à bout, te séparent d’une date ? On remonte de parent en parent, avec les vraies dates de l’arbre, jusqu’au premier ancêtre qui était en vie cette année-là.'))}</p>
            <form class="h-l26-row h-l21-panel h-tr-noprint" data-lv-form data-lc-nosubmit><label>${esc(i18n('L’année'))}<input type="number" name="y" min="1000" max="${yearNow()}" value="${esc(pref.y || 1789)}" style="width:6em"></label>
            <div class="h-l21-seg" role="group">${PRESETS.map(y => `<button type="button" data-lv-y="${y}" aria-pressed="false">${y}</button>`).join('')}</div></form><div data-lv-out></div><div data-lv-table></div>`;
        const form = host.querySelector('[data-lv-form]'), out = host.querySelector('[data-lv-out]');
        const draw = () => { const y = Math.max(1000, Math.min(yearNow(), Number(form.elements.y.value) || 1789)); X.setPref('vies-de', {y}); const ch = X.livesTo(tr, root, y);
            form.querySelectorAll('[data-lv-y]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.lvY) === y)));
            if (!ch) { out.innerHTML = T.empty(i18n('L’arbre ne remonte pas encore jusqu’en {year}.', {year: String(y)}), {icon: '⏳'}); return; }
            const last = ch[ch.length - 1], age = last.by ? y - last.by : null;
            out.innerHTML = `<div class="h-l26-card" data-lv-n><p class="h-l26-big">${esc(ch.length > 1 ? i18n('{n} vies', {n: String(ch.length)}) : i18n('1 vie'))}</p><p>${esc(i18n('{n} générations te séparent de {year} : {name} était en vie cette année-là.', {n: String(ch.length - 1), year: String(y), name: nameOr(T, last)}))}${age != null && H().safe(last) ? ' ' + esc(T.g(last, 'Il avait {n} ans.', 'Elle avait {n} ans.', {n: String(age)})) : ''}</p></div>
                <ol class="h-l26-chain">${ch.map((p, i) => `<li><b>${esc(nameOr(T, p))}</b>${H().safe(p) && T.life(p) ? ` · ${esc(T.life(p))}` : ''}${i ? ` <span class="h-l26-muted">${esc(i18n('génération {n}', {n: String(i + 1)}))}</span>` : ''}</li>`).join('')}</ol>`;
        };
        host.querySelector('[data-lv-table]').innerHTML = `<table class="h-l24-table" data-lv-all><thead><tr><th>${esc(i18n('L’année'))}</th><th>${esc(i18n('Vies'))}</th><th>${esc(i18n('Jusqu’à'))}</th></tr></thead><tbody>${PRESETS.map(y => { const ch = X.livesTo(tr, root, y); return `<tr><td>${y}</td><td>${ch ? ch.length : '—'}</td><td>${ch ? esc(nameOr(T, ch[ch.length - 1])) : esc(i18n('pas encore dans l’arbre'))}</td></tr>`; }).join('')}</tbody></table>`;
        form.addEventListener('input', draw); form.addEventListener('click', e => { const b = e.target.closest('[data-lv-y]'); if (b) { form.elements.y.value = b.dataset.lvY; draw(); } });
        T.actions(host, {print: {title: i18n('Aperçu, A4, ⤓ PDF'), run: () => T.printNode(i18n('À combien de vies de…'), host)}}); draw();
    }
    F.push({key: 'vies-de', group: 'decouvrir', icon: '⏳', title: '« À combien de vies de… »', desc: '1789, 1500, 1914 : combien de vies mises bout à bout te séparent de ces dates, en comptant les vraies générations de l’arbre.', render: renderLives});

    /* ═════════ 🤱 43. « Qui a pu tenir qui dans ses bras ? » ═════════ */
    const KIN = [null, null, ['petit-fils', 'petite-fille'], ['arrière-petit-fils', 'arrière-petite-fille'], ['arrière-arrière-petit-fils', 'arrière-arrière-petite-fille']];
    X.arms = (T, tr) => { const out = [];
        tr.people.filter(p => H().safe(p) && p.by).forEach(b => T.ancestors(tr, b.id, 6).filter(a => a.gen >= 2).forEach(({id, gen}) => { const a = tr.byId.get(id);
            if (!H().safe(a) || !a.by || !a.dy || a.dy < b.by || a.by >= b.by) return; out.push({a, b, gen, age: b.by - a.by, left: a.dy - b.by}); }));
        return out.sort((x, y) => y.gen - x.gen || y.age - x.age); };
    async function renderArms(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), all = X.arms(T, tr);
        if (!all.length) { host.innerHTML = T.empty(i18n('Aucun grand-parent disparu n’a encore connu un petit-enfant disparu (il faut les années de naissance et de décès).'), {icon: '🤱'}); return; }
        const kin = (o) => { const k = KIN[o.gen]; return k ? i18n(o.b.gender === 'female' ? k[1] : k[0]) : i18n('descendant à la {n}e génération', {n: String(o.gen)}); };
        const best = all[0];
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les vies qui se sont croisées : chaque fois qu’un ancêtre était encore en vie à la naissance d’un petit-enfant ou d’un arrière-petit-enfant, il a pu le tenir dans ses bras.'))}</p>
            <div class="h-l26-card" data-arms-best><p class="h-l24-big">${esc(T.g(best.a, '{a} a pu tenir dans ses bras {b}, son {kin} : il avait {age} ans.', '{a} a pu tenir dans ses bras {b}, son {kin} : elle avait {age} ans.', {a: T.name(best.a), b: T.name(best.b), kin: kin(best), age: String(best.age)}))}</p></div>
            <ul class="h-l26-chain" data-arms>${all.slice(0, 80).map(o => `<li><b>${esc(T.name(o.a))}</b> → <b>${esc(T.name(o.b))}</b> <span class="h-l26-muted">(${esc(kin(o))})</span><br>${esc(i18n('{age} ans d’écart, et encore {left} ans à vivre ensemble', {age: String(o.age), left: String(o.left)}))}</li>`).join('')}</ul>`;
        T.actions(host, {print: {title: i18n('Aperçu, A4, ⤓ PDF'), run: () => T.printNode(i18n('Qui a pu tenir qui dans ses bras ?'), host)},
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'vies-croisees.csv', make: () => X.csv([[i18n('Ancêtre'), i18n('Descendant'), i18n('Génération'), i18n('Âge')], ...all.map(o => [T.name(o.a), T.name(o.b), o.gen, o.age])])}]});
    }
    F.push({key: 'bras-croises', group: 'decouvrir', icon: '🤱', title: '« Qui a pu tenir qui dans ses bras ? »', desc: 'Les vies qui se sont croisées : les grands-parents et arrière-grands-parents encore en vie à la naissance de leurs descendants.', render: renderArms});

    /* ═════════ 💞 44. La distance de l'amour ═════════ */
    X.loves = (T, tr) => tr.families.map(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); if (!a || !b || !H().safe(a) || !H().safe(b)) return null;
        const pa = X.ll(tr, a.bplace), pb = X.ll(tr, b.bplace); return pa && pb ? {a, b, pa, pb, km: X.km(pa, pb), y: f.my || Math.max(a.by || 0, b.by || 0) + 25 || null} : null; }).filter(Boolean).sort((x, y) => (x.y || 0) - (y.y || 0));
    async function renderLove(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), list = X.loves(T, tr);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut des couples dont les deux lieux de naissance ont une latitude et une longitude.'), {icon: '💞'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Combien de kilomètres séparaient les lieux de naissance des futurs mariés ? Autrefois, on se mariait souvent avec quelqu’un du village d’à côté.'))}</p>`,
            controls: `${X.colorSlot('ink', i18n('La couleur'), '#c2185b')}`,
            draw: form => {
                const ink = X.color(form, 'ink', '#c2185b'), r = H().r, x = H().x, kms = list.map(o => o.km), avg = kms.reduce((a, b) => a + b, 0) / kms.length, kmS = kms.slice().sort((a, b) => a - b), med = (kmS[(kmS.length - 1) >> 1] + kmS[kmS.length >> 1]) / 2, max = Math.max(1, ...kms);
                let s = `<text x="105" y="18" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${x(i18n('La distance de l’amour'))}</text><text x="105" y="27" text-anchor="middle" font-size="4.2">${x(i18n('En moyenne {a} km, la moitié à moins de {m} km', {a: String(Math.round(avg)), m: String(Math.round(med))}))}</text>`;
                list.slice(0, 26).forEach((o, i) => { const y = 38 + i * 9.6, w = Math.max(0.8, o.km / max * 70);
                    s += `<text x="12" y="${r(y)}" font-size="3.3" font-weight="700">${x(`${T.name(o.a)} ♥ ${T.name(o.b)}`.slice(0, 58))}</text><text x="12" y="${r(y + 3.6)}" font-size="2.7" fill="#555">${x(`${o.y || '?'} · ${o.pa.name} — ${o.pb.name}`.slice(0, 70))}</text>`;
                    s += `<rect x="124" y="${r(y - 3)}" width="${r(w)}" height="4.2" fill="${ink}"/><text x="${r(126 + w)}" y="${r(y + 0.4)}" font-size="3.2">${Math.round(o.km)} km</text>`; });
                return {pages: [H().a4(s)], title: i18n('La distance de l’amour'), name: 'distance-de-l-amour'};
            }});
        X.setup(c.form, 'distance-amour');
        X.acts(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'distance-amour.csv', make: () => X.csv([[i18n('Couple'), i18n('Année'), i18n('Lieux'), 'km'], ...list.map(o => [`${T.name(o.a)} & ${T.name(o.b)}`, o.y || '', `${o.pa.name} — ${o.pb.name}`, Math.round(o.km)])])}]);
    }
    F.push({key: 'distance-amour', group: 'lieux', icon: '💞', title: 'La distance de l’amour', desc: 'Combien de kilomètres séparaient les villages des futurs mariés : couple par couple, la moyenne, et le plus long trajet pour se trouver.', render: renderLove});

    /* ═════════ 🥾 45. En jours de marche ═════════ */
    const WALK_KM = 30, ROAD = 1.25; // une journée de marche (environ 30 km) ; les chemins font un détour d'environ un quart
    async function renderWalk(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), pl = X.places(T, tr).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        if (pl.length < 2) { host.innerHTML = T.empty(i18n('Il faut au moins deux lieux de la famille avec une latitude et une longitude.'), {icon: '🥾'}); return; }
        const root = startOf(T, tr), home = X.ll(tr, root?.bplace) || pl[0];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Avant le train, on allait d’un village à l’autre à pied : environ 30 km par jour sur les chemins. Combien de jours de marche entre les lieux de la famille ?'))}</p>`,
            controls: `<label>${esc(i18n('Au départ de'))}<select name="from">${pl.map(p => `<option value="${p.id}" ${p.id === home.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>${X.colorSlot('ink', i18n('La couleur'), '#2d6a4f')}`,
            draw: form => {
                const a = pl.find(p => p.id === Number(form.elements.from.value)) || pl[0], ink = X.color(form, 'ink', '#2d6a4f'), r = H().r, x = H().x;
                const rows = pl.filter(p => p.id !== a.id).map(p => { const road = X.km(a, p) * ROAD; return {p, road, days: road / WALK_KM, hours: road / 4}; }).sort((m, n) => m.road - n.road);
                let s = `<text x="105" y="18" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(i18n('En jours de marche depuis {place}', {place: a.name}))}</text><text x="105" y="26" text-anchor="middle" font-size="3.4" fill="#555">${x(i18n('Environ 30 km par jour, 4 km à l’heure, par les chemins (un quart de plus qu’à vol d’oiseau).'))}</text>`;
                rows.slice(0, 28).forEach((o, i) => { const y = 38 + i * 9, d = o.days < 1 ? i18n('{h} h de marche', {h: String(Math.max(1, Math.round(o.hours)))}) : i18n('{n} jours de marche', {n: String(Math.round(o.days * 2) / 2).replace('.', ',')});
                    s += `<text x="14" y="${y}" font-size="4" font-weight="700">${x(o.p.name)}</text><text x="100" y="${y}" font-size="3.6">${Math.round(o.road)} km</text><text x="130" y="${y}" font-size="3.8" fill="${ink}" font-weight="700">${x(d)}</text>`;
                    for (let k = 0; k < Math.min(12, Math.ceil(o.days)); k++) s += `<text x="${r(14 + k * 4.2)}" y="${r(y + 4)}" font-size="3">🥾</text>`; });
                return {pages: [H().a4(s)], title: i18n('En jours de marche'), name: 'jours-de-marche', rows};
            }});
        X.setup(c.form, 'jours-marche');
        X.acts(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'jours-de-marche.csv', make: () => X.csv([[i18n('Lieu'), 'km', i18n('Jours')], ...(c.last?.rows || []).map(o => [o.p.name, Math.round(o.road), Math.round(o.days * 10) / 10])])}]);
    }
    F.push({key: 'jours-marche', group: 'lieux', icon: '🥾', title: 'En jours de marche', desc: 'La distance entre les villages de la famille, comptée comme autrefois : en heures et en jours de marche à pied.', render: renderWalk});
    ext.tresorRelated['jours-marche'] = [[i18n('🚶 La promenade guidée'), () => ext.tresors.open('promenade')]];

    /* ═════════ 🧭 46. La boussole des origines ═════════ */
    async function renderCompass(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), pl = X.places(T, tr).sort((a, b) => a.name.localeCompare(b.name, 'fr')), root = startOf(T, tr);
        if (pl.length < 2 || !root) { host.innerHTML = T.empty(i18n('Il faut au moins deux lieux de la famille avec une latitude et une longitude.'), {icon: '🧭'}); return; }
        const home = X.ll(tr, root.bplace) || pl[0];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Dans quelle direction sont nés tes ancêtres, vus depuis chez toi ? Chaque point est un ancêtre disparu : plus il est loin du centre, plus il est né loin.'))}</p>`,
            controls: `<label>${esc(i18n('Le centre'))}<select name="from">${pl.map(p => `<option value="${p.id}" ${p.id === home.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
                <label>${esc(i18n('Générations'))}<input type="number" name="gens" min="2" max="12" value="8" style="width:5em"></label>${X.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}`,
            draw: form => {
                const a = pl.find(p => p.id === Number(form.elements.from.value)) || home, gens = Math.max(2, Math.min(12, Number(form.elements.gens.value) || 8)), ink = X.color(form, 'ink', '#1f4e9a'), r = H().r, x = H().x;
                const anc = X.tree(T, tr, root, gens).filter(o => o.gen && H().safe(o.p)).map(o => ({p: o.p, ll: X.ll(tr, o.p.bplace)})).filter(o => o.ll).map(o => ({...o, km: X.km(a, o.ll), deg: X.bearing(a, o.ll)}));
                const far = anc.filter(o => o.km >= 2), sect = Array(8).fill(0); far.forEach(o => sect[Math.round(o.deg / 45) % 8]++);
                const top = sect.indexOf(Math.max(...sect)), cx = 105, cy = 140, R = 80, maxKm = Math.max(10, ...anc.map(o => o.km)), rad = km => Math.log10(1 + km) / Math.log10(1 + maxKm) * R;
                let s = `<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(i18n('La boussole des origines'))}</text><text x="105" y="29" text-anchor="middle" font-size="3.8">${x(i18n('Vue depuis {place}', {place: a.name}))}</text>`;
                [0.33, 0.66, 1].forEach(k => { s += `<circle cx="${cx}" cy="${cy}" r="${r(R * k)}" fill="none" stroke="#bbb" stroke-width="0.3"/>`; });
                sect.forEach((n, i) => { if (!n) return; const a0 = (i * 45 - 22.5 - 90) * Math.PI / 180, a1 = (i * 45 + 22.5 - 90) * Math.PI / 180, rr = R * (0.15 + 0.85 * n / Math.max(...sect));
                    s += `<path d="M${cx},${cy} L${r(cx + rr * Math.cos(a0))},${r(cy + rr * Math.sin(a0))} A${r(rr)},${r(rr)} 0 0 1 ${r(cx + rr * Math.cos(a1))},${r(cy + rr * Math.sin(a1))}z" fill="${ink}" opacity="0.18"/>`; });
                ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'].forEach((d, i) => { const an = (i * 45 - 90) * Math.PI / 180; s += `<text x="${r(cx + (R + 7) * Math.cos(an))}" y="${r(cy + (R + 7) * Math.sin(an) + 1.6)}" text-anchor="middle" font-size="4.5" font-weight="700">${d}</text>`; });
                anc.forEach(o => { const an = (o.deg - 90) * Math.PI / 180, d = rad(o.km); s += `<circle cx="${r(cx + d * Math.cos(an))}" cy="${r(cy + d * Math.sin(an))}" r="1.3" fill="${o.p.gender === 'female' ? '#c2185b' : ink}" stroke="#111" stroke-width="0.2"/>`; });
                s += `<circle cx="${cx}" cy="${cy}" r="2" fill="#111"/><text x="105" y="240" text-anchor="middle" font-size="4.6">${x(far.length ? i18n('La plupart de tes ancêtres sont nés {dir} ({n} sur {m}).', {dir: i18n(X.DIRS[top]), n: String(sect[top]), m: String(far.length)}) : i18n('Tous tes ancêtres sont nés tout près d’ici.'))}</text>`;
                s += `<text x="105" y="250" text-anchor="middle" font-size="3.2" fill="#555">${x(i18n('{n} ancêtres placés · le plus loin à {km} km', {n: String(anc.length), km: String(Math.round(maxKm))}))}</text>`;
                return {pages: [H().a4(s)], title: i18n('La boussole des origines'), name: 'boussole-des-origines'};
            }});
        X.setup(c.form, 'boussole-origines'); X.acts(host, T, c);
    }
    F.push({key: 'boussole-origines', group: 'lieux', icon: '🧭', title: 'La boussole des origines', desc: 'Une rose des vents : dans quelle direction, et à quelle distance, sont nés tes ancêtres vus depuis chez toi.', render: renderCompass});

    /* ═════════ 🗓 41. L'année de travail de l'ancêtre ═════════ */
    /** des repères généraux, mois par mois (janvier → décembre), selon le métier */
    const WORK = [
        {re: /cultiv|labour|agricult|fermier|m[ée]tayer|m[ée]nager|paysan|propri[ée]taire|journali|valet|bouvier/i, label: N('La ferme'), m: [N('Battre le grain au fléau, couper le bois, réparer les outils.'), N('Tailler les haies, porter le fumier aux champs.'), N('Labourer, semer l’avoine et l’orge.'), N('Herser, planter les pommes de terre, semer le chanvre.'), N('Sarcler, mener les bêtes au pré.'), N('Faucher et faner les foins.'), N('Moissonner le seigle et le blé.'), N('Finir la moisson, battre, glaner.'), N('Labourer de nouveau, semer le seigle.'), N('Semer le blé, ramasser les pommes de terre, faire le cidre.'), N('Rentrer les bêtes à l’étable, couper le bois.'), N('Tuer le cochon, veiller au coin du feu, réparer.')]},
        {re: /vign|tonneli/i, label: N('La vigne'), m: [N('Tailler la vigne.'), N('Finir la taille, préparer les échalas.'), N('Labourer entre les rangs.'), N('Attacher les sarments, greffer.'), N('Ébourgeonner.'), N('Relever et lier la vigne, la traiter.'), N('Rogner, biner.'), N('Surveiller le raisin, préparer les cuves.'), N('Les vendanges.'), N('Presser le raisin, faire le vin.'), N('Soutirer le vin, fumer la vigne.'), N('Soigner les tonneaux, vendre le vin.')]},
        {re: /berger|p[âa]tre|chevrier|porcher/i, label: N('Les bêtes'), m: [N('Garder le troupeau à la bergerie.'), N('Les premiers agneaux naissent.'), N('Les agnelages, soigner les petits.'), N('Ressortir le troupeau aux champs.'), N('La tonte des moutons.'), N('Monter aux pâturages d’été.'), N('Garder le troupeau dans les hauts pâturages.'), N('Garder le troupeau dans les hauts pâturages.'), N('Redescendre au village.'), N('Les foires : vendre et acheter des bêtes.'), N('Rentrer le troupeau, préparer le foin.'), N('La bergerie, les veillées.')]},
        {re: /meuni|minot/i, label: N('Le moulin'), m: [N('Rhabiller les meules pendant les gelées.'), N('Moudre pour les clients, curer le bief.'), N('Les hautes eaux : moudre sans arrêt.'), N('Moudre, réparer la roue.'), N('Moudre le grain des clients.'), N('Moudre, surveiller le niveau de l’eau.'), N('Les basses eaux : le moulin ralentit.'), N('Les basses eaux, préparer la saison.'), N('Le nouveau grain arrive de partout.'), N('Le plus gros travail de l’année.'), N('Moudre pour l’hiver.'), N('Moudre la farine des fêtes, entretenir le moulin.')]},
        {re: /forge|mar[ée]chal|serrur|taillandi|charron/i, label: N('La forge'), m: [N('Ferrer les chevaux et les bœufs, réparer.'), N('Préparer les socs des charrues.'), N('Réparer les charrues pour les labours.'), N('Ferrer, réparer les herses.'), N('Ferrer les bêtes de trait.'), N('Battre et réparer les faux.'), N('Réparer faux et faucilles pendant la moisson.'), N('Réparer les outils de la moisson.'), N('Préparer les outils des labours d’automne.'), N('Les socs et les cercles des tonneaux.'), N('Ferrer pour l’hiver, fabriquer des outils.'), N('Fabriquer et réparer pour le printemps.')]},
        {re: /tiss|fileu|tisser|drapier|cardeu|peigneu/i, label: N('Le métier à tisser'), m: [N('Tisser la toile tout le jour.'), N('Tisser, la longue saison d’hiver.'), N('Tisser, finir les pièces commandées.'), N('Blanchir les toiles au pré.'), N('Livrer les pièces, aider aux champs.'), N('Aider aux foins.'), N('Aider à la moisson.'), N('Aider à la moisson.'), N('Faire rouir le chanvre ou le lin.'), N('Teiller et peigner le chanvre.'), N('Filer pour l’hiver, remonter le métier.'), N('Tisser au coin du feu.')]},
        {re: /marin|p[êe]ch|matelot|batel|navig/i, label: N('La mer et l’eau'), m: [N('Réparer les filets et les bateaux.'), N('Préparer la saison, réparer les voiles.'), N('Les premières sorties en mer.'), N('La pêche reprend.'), N('La pêche à pleines journées.'), N('La pêche, ou un long voyage.'), N('La pêche, ou un long voyage.'), N('La pêche, ou un long voyage.'), N('Le retour des bateaux.'), N('Les dernières sorties avant l’hiver.'), N('Tirer les bateaux à terre.'), N('Réparer, attendre le printemps.')]},
        {re: /institu|ma[îi]tre d.[ée]cole|r[ée]gent|enseign/i, label: N('L’école'), m: [N('La classe, les bûches pour le poêle.'), N('La classe, les leçons par cœur.'), N('La classe, les cahiers du mois.'), N('La classe, les élèves partent aux champs.'), N('La classe se vide pour les travaux.'), N('Préparer le certificat d’études.'), N('Le certificat d’études, la distribution des prix.'), N('Les vacances.'), N('Les vacances, préparer la rentrée.'), N('La rentrée des classes.'), N('La classe, les jours raccourcissent.'), N('La classe, les fêtes de fin d’année.')]},
        {re: /couturi|ling[èe]re|tailleu|modiste|brodeu/i, label: N('L’aiguille'), m: [N('Coudre les trousseaux des mariages de l’hiver.'), N('Les robes de noce.'), N('Les habits de printemps.'), N('Les habits de printemps, raccommoder.'), N('Coudre pour les fêtes du village.'), N('Coudre et raccommoder.'), N('Moins de travail : on aide aux champs.'), N('Moins de travail : on aide aux champs.'), N('Les habits de la rentrée.'), N('Les habits d’hiver.'), N('Les manteaux et les capes.'), N('Les habits des fêtes de fin d’année.')]},
        {re: /boulang|p[âa]tissi|fournier/i, label: N('Le fournil'), m: [N('Pétrir et cuire chaque nuit.'), N('Pétrir et cuire chaque nuit.'), N('Pétrir et cuire chaque nuit.'), N('Pétrir et cuire chaque nuit.'), N('Pétrir et cuire chaque nuit.'), N('La chaleur du four en été.'), N('La chaleur du four en été.'), N('La farine de la nouvelle récolte arrive.'), N('Pétrir et cuire chaque nuit.'), N('Pétrir et cuire chaque nuit.'), N('Pétrir et cuire chaque nuit.'), N('Les pains et gâteaux des fêtes.')]},
    ];
    X.work = occ => WORK.find(w => w.re.test(String(occ || ''))) || null;
    async function renderWorkYear(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), list = tr.people.filter(p => H().safe(p) && p.occ);
        const st = list.find(p => X.work(p.occ)) || list[0];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Douze mois dans la vie de travail d’un ancêtre, selon son métier : des repères généraux, qui changeaient d’une région à l’autre et d’une époque à l’autre.'))}</p>`,
            controls: `${list.length ? `<label>${esc(i18n('L’ancêtre'))}<select name="who"><option value="">${esc(i18n('Un métier seulement'))}</option>${H().personOptions(T, list, st?.id)}</select></label>` : ''}
                <label>${esc(i18n('Ou le métier'))}<select name="job">${WORK.map((w, i) => `<option value="${i}">${esc(i18n(w.label))}</option>`).join('')}</select></label>${X.colorSlot('ink', i18n('La couleur'), '#7f5539')}`,
            one: true,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who?.value)), w = (p && X.work(p.occ)) || WORK[Number(form.elements.job.value) || 0], ink = X.color(form, 'ink', '#7f5539'), r = H().r, x = H().x;
                let s = `<text x="148.5" y="16" text-anchor="middle" font-size="7.5" font-weight="700" fill="${ink}">${x(p ? i18n('L’année de travail de {name}', {name: T.name(p)}) : i18n('L’année de travail : {job}', {job: i18n(w.label)}))}</text>`;
                if (p) s += `<text x="148.5" y="24" text-anchor="middle" font-size="3.8">${x([p.occ, T.place(tr, p.bplace), T.life(p)].filter(Boolean).join(' · '))}${p && !X.work(p.occ) ? x(' — ' + i18n('métier pris le plus proche : {job}', {job: i18n(w.label)})) : ''}</text>`;
                w.m.forEach((t, i) => { const cx = 12 + (i % 4) * 69, cy = 32 + Math.floor(i / 4) * 56;
                    s += `<rect x="${cx}" y="${cy}" width="66" height="52" fill="#fffaf0" stroke="${ink}" stroke-width="0.5"/><rect x="${cx}" y="${cy}" width="66" height="9" fill="${ink}"/><text x="${cx + 33}" y="${cy + 6.4}" text-anchor="middle" font-size="4.4" font-weight="700" fill="#fff">${x(T.month(i + 1))}</text>`;
                    s += H().lines(r(cx + 4), r(cy + 17), H().wrap(i18n(t), 30).slice(0, 7), 3.8, 1.35); });
                s += `<text x="148.5" y="204" text-anchor="middle" font-size="2.8" fill="#777">${x(i18n('Des repères généraux : le travail variait selon la région, l’époque et la ferme.'))}</text>`;
                return {pages: [H().a4(s, true)], land: true, title: i18n('L’année de travail'), name: 'annee-de-travail'};
            }});
        X.setup(c.form, 'annee-travail'); X.acts(host, T, c);
    }
    F.push({key: 'annee-travail', group: 'decouvrir', icon: '🗓', title: 'L’année de travail de l’ancêtre', desc: 'Douze mois de travail selon le métier de l’ancêtre : la ferme, la vigne, le moulin, la forge, l’école, l’aiguille…', render: renderWorkYear});
    ext.tresorRelated['annee-travail'] = [[i18n('📆 « Une année dans la vie de… »'), () => ext.tresors.open('annee-vie')], [i18n('🕰️ Les métiers disparus de la famille'), () => ext.tresors.open('metiers-disparus')]];

    /* ═════════ 🥕 40. Le potager d'autrefois ═════════ */
    // [légume, depuis environ (dans les jardins de France), mois de semis ou de plantation au nord (1–12) ; au sud : un mois plus tôt]
    const VEG = [[N('le chou'), 0, [3, 4, 7]], [N('le poireau'), 0, [3, 4]], [N('le navet'), 0, [7, 8]], [N('la fève'), 0, [2, 3, 11]], [N('le pois'), 0, [2, 3, 4]], [N('l’oignon'), 0, [2, 3, 9]], [N('l’ail'), 0, [10, 11, 2]],
        [N('la lentille'), 0, [3, 4]], [N('la carotte'), 0, [3, 4, 5]], [N('le panais'), 0, [3, 4]], [N('la laitue'), 0, [3, 4, 5, 8]], [N('l’épinard'), 0, [3, 9]], [N('la citrouille'), 0, [5]], [N('le radis'), 0, [3, 4, 5, 6, 9]],
        [N('l’artichaut'), 1550, [4]], [N('le haricot'), 1600, [5, 6]], [N('le topinambour'), 1650, [3, 4]], [N('le chou-fleur'), 1650, [4, 5]], [N('la betterave'), 1750, [4, 5]], [N('la pomme de terre'), 1780, [3, 4]], [N('la tomate'), 1850, [4, 5]], [N('l’endive'), 1880, [5, 6]]];
    async function renderGarden(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), list = tr.people.filter(p => H().safe(p) && p.by), st = H().startSafe(T, tr);
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Ce qui poussait sans doute dans le potager d’un ancêtre, et quand le semer : la pomme de terre ne s’est répandue qu’à la fin du XVIIIe siècle, la tomate au XIXe. Des repères généraux ; au sud, on sème environ un mois plus tôt.'))}</p>
            <p class="h-l21-note">${H().src('https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=%28gallica%20all%20%22bon%20jardinier%22%29', i18n('Les almanachs « Le Bon Jardinier » sur Gallica'))} · ${H().src('https://fr.wikipedia.org/wiki/Potager', i18n('Le potager (Wikipédia)'))}</p>`,
            controls: `${list.length ? `<label>${esc(i18n('L’ancêtre'))}<select name="who">${H().personOptions(T, list, (list.includes(st) ? st : list[0]).id)}</select></label>` : ''}
                <label>${esc(i18n('Ou l’année'))}<input type="number" name="y" min="1500" max="${yearNow()}" value="" placeholder="1850" style="width:6em"></label>
                <div><span class="pk-lab">${esc(i18n('La région'))}</span>${H().seg('reg', [['auto', i18n('Selon le lieu')], ['n', i18n('Nord')], ['s', i18n('Sud')]], 'auto')}</div>${X.colorSlot('ink', i18n('La couleur'), '#3a7d44')}`,
            one: true,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who?.value)), yIn = Number(form.elements.y.value) || 0, year = yIn || (p?.by ? p.by + 30 : 1850), ll = p ? X.ll(tr, p.bplace) : null, regSel = H().segVal(form, 'reg');
                const south = regSel === 's' || (regSel === 'auto' && ll && ll.lat < 45.5), ink = X.color(form, 'ink', '#3a7d44'), r = H().r, x = H().x, veg = VEG.filter(v => v[1] <= year), sh = m => ((m - (south ? 1 : 0) + 11) % 12) + 1;
                let s = `<text x="148.5" y="15" text-anchor="middle" font-size="7.5" font-weight="700" fill="${ink}">${x(p && !yIn ? i18n('Le potager de {name}, vers {year}', {name: T.name(p), year: String(year)}) : i18n('Le potager vers {year}', {year: String(year)}))}</text>`;
                s += `<text x="148.5" y="22" text-anchor="middle" font-size="3.4">${x(south ? i18n('Au sud : on sème environ un mois plus tôt.') : i18n('Au nord et au centre.'))}</text>`;
                for (let m = 1; m <= 12; m++) s += `<text x="${r(82 + (m - 0.5) * 16.5)}" y="32" text-anchor="middle" font-size="3.2" font-weight="700">${x(T.month(m).slice(0, 4))}</text>`;
                veg.forEach((v, i) => { const y = 38 + i * 7.4; s += `<text x="12" y="${r(y + 3.6)}" font-size="3.8">${x(i18n(v[0]))}</text>`;
                    for (let m = 1; m <= 12; m++) { const on = v[2].map(sh).includes(m); s += `<rect x="${r(82 + (m - 1) * 16.5)}" y="${r(y)}" width="15.5" height="5.6" fill="${on ? ink : '#f1f1f1'}" stroke="#ccc" stroke-width="0.2"/>`; } });
                const later = VEG.filter(v => v[1] > year).map(v => i18n(v[0]));
                if (later.length) s += H().lines(12, r(46 + veg.length * 7.4), H().wrap(i18n('Pas encore dans les jardins : {list}.', {list: later.join(', ')}), 120), 3.2, 1.3, 'fill="#777"');
                return {pages: [H().a4(s, true)], land: true, title: i18n('Le potager d’autrefois'), name: 'potager-d-autrefois'};
            }});
        X.setup(c.form, 'potager-autrefois'); X.acts(host, T, c);
    }
    F.push({key: 'potager-autrefois', group: 'decouvrir', icon: '🥕', title: 'Le potager d’autrefois', desc: 'Ce qui poussait dans le potager d’un ancêtre selon son époque et sa région, et le calendrier des semis, mois par mois.', render: renderGarden});
    ext.tresorRelated['potager-autrefois'] = [[i18n('🌿 L’herbier de la famille'), () => ext.tresors.open('herbier')]];

    /* ═════════ 📝 37. La dictée du certificat d'études ═════════ */
    // des textes du domaine public (auteurs morts depuis plus de 70 ans), à dicter en français : ils ne se traduisent pas
    const WS = q => `https://fr.wikisource.org/w/index.php?search=${encodeURIComponent(q)}`;
    const DICTEES = [
        {id: 'seguin', t: 'La chèvre de M. Seguin', author: 'Alphonse Daudet', book: 'Lettres de mon moulin', year: 1869, url: WS('La Chèvre de monsieur Seguin Daudet'),
            text: 'M. Seguin n’avait jamais eu de bonheur avec ses chèvres. Il les perdait toutes de la même façon : un beau matin, elles cassaient leur corde, s’en allaient dans la montagne, et là-haut le loup les mangeait. Ni les caresses de leur maître, ni la peur du loup, rien ne les retenait.'},
        {id: 'classe', t: 'La dernière classe', author: 'Alphonse Daudet', book: 'Contes du lundi', year: 1873, url: WS('La Dernière Classe Daudet'),
            text: 'Ce matin-là j’étais très en retard pour aller à l’école, et j’avais grand’peur d’être grondé, d’autant que M. Hamel nous avait dit qu’il nous interrogerait sur les participes, et je n’en savais pas le premier mot.'},
        {id: 'demain', t: 'Demain, dès l’aube…', author: 'Victor Hugo', book: 'Les Contemplations', year: 1856, url: WS('Demain, dès l’aube Hugo Contemplations'),
            text: 'Demain, dès l’aube, à l’heure où blanchit la campagne,\nJe partirai. Vois-tu, je sais que tu m’attends.\nJ’irai par la forêt, j’irai par la montagne.\nJe ne puis demeurer loin de toi plus longtemps.'},
        {id: 'cigale', t: 'La Cigale et la Fourmi', author: 'Jean de La Fontaine', book: 'Fables', year: 1668, url: WS('La Cigale et la Fourmi La Fontaine'),
            text: 'La Cigale, ayant chanté\nTout l’été,\nSe trouva fort dépourvue\nQuand la bise fut venue :\nPas un seul petit morceau\nDe mouche ou de vermisseau.'}];
    const words = t => String(t).replace(/[’']/g, '’').split(/\s+/).filter(Boolean);
    /** corriger mot par mot (la plus longue suite commune) → {html, faults} */
    X.correct = (model, typed) => { const a = words(model), b = words(typed), L = Array.from({length: a.length + 1}, () => new Uint16Array(b.length + 1));
        for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
        let i = 0, j = 0, miss = 0, extra = 0; const out = [];
        while (i < a.length && j < b.length) {
            if (a[i] === b[j]) { out.push(esc(a[i])); i++; j++; }
            else if (L[i + 1][j] >= L[i][j + 1]) { out.push(`<span class="h-l26-fix">${esc(a[i])}</span>`); miss++; i++; }
            else { out.push(`<span class="h-l26-bad">${esc(b[j])}</span>`); extra++; j++; } }
        for (; i < a.length; i++) { out.push(`<span class="h-l26-fix">${esc(a[i])}</span>`); miss++; }
        for (; j < b.length; j++) { out.push(`<span class="h-l26-bad">${esc(b[j])}</span>`); extra++; }
        const faults = Math.max(miss, extra);
        return {html: out.join(' '), faults, total: a.length}; };
    async function renderDictation(host, T) {
        X.css(); host.classList.add('h-l24'); const pref = X.pref('dictee'); let cur = DICTEES.find(d => d.id === pref.id) || DICTEES[0];
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Une dictée comme au certificat d’études : de vrais textes anciens, tombés dans le domaine public. L’ordinateur les lit à voix haute, lentement ; écris, puis corrige. Rien de ce que tu écris n’est gardé.'))}</p>
            <div class="h-l21-panel h-tr-noprint"><div class="h-l21-seg" role="group" data-dc-pick>${DICTEES.map(d => `<button type="button" data-v="${d.id}" aria-pressed="${d === cur}" data-i18n-off>${esc(d.t)}</button>`).join('')}</div>
            <div class="h-l26-row" style="margin-top:10px"><button type="button" class="button" data-dc-say>${esc(i18n('▶ Lire la dictée'))}</button><button type="button" class="button secondary" data-dc-hush>${esc(i18n('⏹ Arrêter'))}</button>
            <label>${esc(i18n('La vitesse'))}<select data-dc-rate><option value="0.6">${esc(i18n('très lente'))}</option><option value="0.75" selected>${esc(i18n('lente'))}</option><option value="0.9">${esc(i18n('normale'))}</option></select></label></div></div>
            <div data-dc-src></div><label class="h-tr-noprint" style="display:grid;gap:5px">${esc(i18n('Écris ici ce que tu entends'))}<textarea class="h-l26-ta" data-dc-typed spellcheck="false" autocomplete="off"></textarea></label>
            <div class="h-l26-row h-tr-noprint" style="margin-top:8px"><button type="button" class="button" data-dc-check>${esc(i18n('✓ Corriger'))}</button><button type="button" class="button secondary" data-dc-show>${esc(i18n('Voir le texte'))}</button></div><div data-dc-out></div>`;
        const $ = s => host.querySelector(s), out = $('[data-dc-out]');
        const src = () => { $('[data-dc-src]').innerHTML = `<p class="h-l26-muted" data-dc-source>${esc(i18n('« {title} », {author}, {book} ({year}) — domaine public.', {title: cur.t, author: cur.author, book: cur.book, year: String(cur.year)}))} ${H().src(cur.url, i18n('Le texte sur Wikisource'))}</p>`; out.innerHTML = ''; };
        const sentences = () => cur.text.replace(/\n/g, ' ').split(/(?<=[.:;,!?])\s+/).filter(Boolean);
        $('[data-dc-pick]').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; cur = DICTEES.find(d => d.id === b.dataset.v) || cur; X.setPref('dictee', {id: cur.id}); $('[data-dc-pick]').querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); T.hush(); $('[data-dc-typed]').value = ''; src(); });
        let reading = 0;
        $('[data-dc-say]').addEventListener('click', async () => { if (!window.speechSynthesis) { T.toast(i18n('Ce navigateur ne sait pas lire à voix haute.'), 'error'); return; } T.hush(); const me = ++reading, rate = Number($('[data-dc-rate]').value) || 0.75;
            for (const s of sentences()) { if (me !== reading) return; await T.say(s, {rate}); await new Promise(r => setTimeout(r, 1800)); } });
        $('[data-dc-hush]').addEventListener('click', () => { reading++; T.hush(); });
        $('[data-dc-check]').addEventListener('click', () => { const typed = $('[data-dc-typed]').value.trim(); if (!typed) { T.fail($('[data-dc-typed]'), i18n('Écris d’abord la dictée.')); return; } const r = X.correct(cur.text, typed);
            out.innerHTML = `<div class="h-l26-card" data-dc-result><h4>${esc(r.faults > 1 ? i18n('{n} fautes', {n: String(r.faults)}) : r.faults ? i18n('1 faute') : i18n('Aucune faute : bravo !'))}</h4><p class="h-l26-muted">${esc(i18n('En vert : ce qu’il fallait écrire. Barré : ce qui était en trop ou mal écrit.'))}</p><p class="h-l24-big">${r.html}</p></div>`; });
        $('[data-dc-show]').addEventListener('click', () => { out.innerHTML = `<div class="h-l26-card"><p class="h-l24-big" style="white-space:pre-line">${esc(cur.text)}</p></div>`; });
        const obs = new MutationObserver(() => { if (!host.isConnected) { reading++; T.hush(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
        T.actions(host, {print: {title: i18n('La dictée et des lignes pour l’écrire (aperçu, ⤓ PDF)'), run: () => { const x = H().x; let s = `<text x="105" y="22" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('Dictée'))}</text><text x="105" y="30" text-anchor="middle" font-size="3.6">${x(`« ${cur.t} », ${cur.author} (${cur.year})`)}</text>`;
            for (let y = 44; y < 280; y += 9) s += `<line x1="18" y1="${y}" x2="192" y2="${y}" stroke="#9fb3d9" stroke-width="0.3"/>`;
            const p2 = H().a4(`<text x="105" y="22" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Le texte, pour corriger'))}</text>${H().lines(20, 40, H().wrap(cur.text, 70), 5, 1.5)}<text x="20" y="280" font-size="3">${x(cur.url)}</text>`);
            H().print(i18n('Dictée'), [H().a4(s), p2]); }}});
        src();
    }
    F.push({key: 'dictee-certificat', group: 'jouer', icon: '📝', title: 'La dictée du certificat d’études', desc: 'De vrais textes anciens du domaine public, avec leur source ↗, lus à voix haute par l’ordinateur : écris, puis corrige mot à mot.', render: renderDictation});

    /* ═════════ 🧮 38. Le calcul à l'ancienne ═════════ */
    const AF = () => window.LCNDA_AUTREFOIS;
    const lsd = den => (AF()?.lsdText ? AF().lsdText(den) : `${Math.floor(den / 240)} livres ${Math.floor((den % 240) / 12)} sous ${den % 12} deniers`);
    const aune = () => { try { const m = AF()?.readMeasure?.('1 aune', 'paris'); if (m?.ok && m.base > 0.5 && m.base < 2) return m.base; } catch (_) {} return 1.188; };
    /** des problèmes tirés au sort (graine) : [{q, a, check(texte) → vrai/faux}] */
    X.problems = (names, seed, n) => { let s = seed % 2147483647 || 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, pick = l => l[Math.floor(rnd() * l.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), out = [];
        const num = t => Number(String(t).replace(',', '.').replace(/[^\d.]/g, '')), lsdOk = (t, den) => { const m = String(t).match(/\d+/g)?.map(Number) || []; const L = Math.floor(den / 240), S = Math.floor((den % 240) / 12), D = den % 12; return m[0] === L && (m[1] || 0) === S && (m[2] || 0) === D; };
        const K = [
            () => { const nm = pick(names), q = int(3, 12), p = int(8, 35), den = q * p * 12; return {q: i18n('{name} achète {q} aunes de toile à {p} sous l’aune. Combien paie-t-on ? (en livres, sous et deniers)', {name: nm, q: String(q), p: String(p)}), a: lsd(den), check: t => lsdOk(t, den), sum: `${Math.floor(den / 240)} livres ${Math.floor((den % 240) / 12)} sous`}; },
            () => { const L = int(2, 15), S = int(1, 19), den = L * 240 + S * 12; return {q: i18n('Une livre vaut 20 sous, et un sou 12 deniers. Combien de deniers font {l} livres et {s} sous ?', {l: String(L), s: String(S)}), a: String(den), check: t => num(t) === den}; },
            () => { const q = int(2, 20), m = Math.round(q * aune() * 10) / 10; return {q: i18n('Une aune de Paris mesure environ 1,19 m. Combien de mètres de drap font {q} aunes ? (au dixième près)', {q: String(q)}), a: `${String(m).replace('.', ',')} m`, check: t => Math.abs(num(t) - m) <= 0.15}; },
            () => { const nm = pick(names), so = int(10, 25), d = int(6, 30), den = so * d * 12; return {q: i18n('{name} gagne {s} sous par jour. Combien gagne-t-on en {d} jours ? (en livres et sous)', {name: nm, s: String(so), d: String(d)}), a: lsd(den), check: t => lsdOk(t, den), sum: `${Math.floor(den / 240)} livres ${Math.floor((den % 240) / 12)} sous`}; },
            () => { const nm = pick(names), e = int(2, 9), L = e * 3 + int(1, 20); return {q: i18n('{name} doit {l} livres et paie avec {e} écus de 3 livres. Combien reste-t-il à payer, en livres ?', {name: nm, l: String(L), e: String(e)}), a: i18n('{n} livres', {n: String(L - e * 3), ctx: 'monnaie'}), check: t => num(t) === L - e * 3}; }];
        for (let i = 0; i < n; i++) out.push(K[i % K.length]()); return out; };
    async function renderCalc(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), names = [...new Set(tr.people.filter(H().play).map(X.first).filter(Boolean))].slice(0, 40), pref = X.pref('calcul-ancien');
        const NAMES = names.length ? names : ['Pierre', 'Marie', 'Jean'];
        let seed = Number(pref.seed) || 1789, year = Number(pref.year) || 1780, probs = [];
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Des problèmes comme dans les cahiers d’autrefois, en livres, sous, deniers et aunes, avec les prénoms de la famille. 1 livre = 20 sous = 240 deniers. Le résultat se vérifie, et la somme se convertit en euros d’aujourd’hui avec le convertisseur de l’app.'))}</p>
            <div class="h-l26-row h-l21-panel h-tr-noprint"><button type="button" class="button" data-cc-new>${esc(i18n('🎲 D’autres problèmes'))}</button><label>${esc(i18n('L’année du problème'))}<input type="number" data-cc-year min="1500" max="1795" value="${year}" style="width:6em"></label>
            ${ext.autrefois ? `<button type="button" class="button secondary" data-autrefois-open="argent">${esc(i18n('🪙 Convertisseur d’autrefois'))}</button>` : ''}</div><ol class="h-l26-chain" data-cc-list></ol>`;
        const list = host.querySelector('[data-cc-list]');
        const draw = () => { probs = X.problems(NAMES, seed, 8);
            list.innerHTML = probs.map((p, i) => `<li data-cc="${i}"><p>${esc(p.q)}</p><div class="h-l26-row h-tr-noprint" style="margin:6px 0 0"><input data-cc-in aria-label="${esc(i18n('Ta réponse'))}" autocomplete="off" style="max-width:16em"><button type="button" class="button small secondary" data-cc-check>${esc(i18n('✓ Vérifier'))}</button></div><p data-cc-res class="h-l26-muted"></p></li>`).join(''); };
        list.addEventListener('click', e => { const b = e.target.closest('[data-cc-check]'); if (!b) return; const li = b.closest('[data-cc]'), p = probs[Number(li.dataset.cc)], ok = p.check(li.querySelector('[data-cc-in]').value);
            let extra = ''; if (ok && p.sum && AF()?.worth) { const w = AF().worth(AF().readSum(p.sum), year); if (w && Number.isFinite(w.euros)) extra = ' ' + i18n('En {year}, cela ferait aujourd’hui {euros} (ordre de grandeur).', {year: String(year), euros: AF().euroText(w.euros)}); }
            li.querySelector('[data-cc-res]').textContent = ok ? i18n('Juste ! {a}', {a: p.a}) + extra : i18n('Pas tout à fait. La réponse : {a}', {a: p.a}); });
        host.querySelector('[data-cc-new]').addEventListener('click', () => { seed = Math.floor(Math.random() * 1e6) + 1; X.setPref('calcul-ancien', {seed, year}); draw(); });
        host.querySelector('[data-cc-year]').addEventListener('change', e => { year = Math.max(1500, Math.min(1795, Number(e.target.value) || 1780)); X.setPref('calcul-ancien', {seed, year}); });
        T.actions(host, {print: {title: i18n('Les problèmes, puis les réponses (aperçu, ⤓ PDF)'), run: () => { const x = H().x;
            const p1 = H().a4(`<text x="105" y="22" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('Calcul à l’ancienne'))}</text><text x="105" y="30" text-anchor="middle" font-size="3.6">${x(i18n('1 livre = 20 sous = 240 deniers'))}</text>${probs.map((p, i) => H().lines(18, 44 + i * 30, H().wrap(`${i + 1}. ${p.q}`, 80), 4.2, 1.35)).join('')}`);
            const p2 = H().a4(`<text x="105" y="22" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Les réponses'))}</text>${probs.map((p, i) => `<text x="18" y="${40 + i * 10}" font-size="4.4">${x(`${i + 1}. ${p.a}`)}</text>`).join('')}`);
            H().print(i18n('Calcul à l’ancienne'), [p1, p2]); }}});
        draw();
    }
    F.push({key: 'calcul-ancien', group: 'jouer', icon: '🧮', title: 'Le calcul à l’ancienne', desc: 'Des problèmes comme autrefois, en livres, sous, deniers et aunes, avec les prénoms de la famille : à résoudre, vérifier, et à imprimer.', render: renderCalc});
    ext.tresorRelated['calcul-ancien'] = [[i18n('💰 Le pouvoir d’achat d’autrefois'), () => ext.tresors.open('pouvoir-achat')]];
})();
