/* LCNDA — 💡 Idées inattendues 3, les écrans (2/2), chargés à la demande (LCNDA_LAZY « inattendues3 ») :
 *  📊 Mes chiffres de recherche · 🎯 Le défi du jour · 🏅 Les médailles (éteintes au départ) · 🏆 Le concours des cousins ·
 *  Réglages → 🖥️ Sauvegarde vers un autre ordinateur (de la maison) ; les cartes du tableau de bord.
 *  Outils communs : ext.I3.H (heritage-inattendues3.js) ; calculs : LCNDA_I3_CORE ; serveur : lib/inattendues3.php.
 *  🔒 Rien ne part sur Internet : la sauvegarde va seulement vers une adresse du réseau de la maison (vérifiée ici ET par le serveur),
 *  déjà chiffrée. Consultation et invités du réseau : ces pages ne s'ouvrent pas (le serveur ne rend rien).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const I3 = ext.I3; if (!I3?.H) return;
    const {i18n, esc, get, post, toast, undo, ro, notice, spin, today, frDate, slug, prefs, setPrefs, radios, locked, toLayout} = I3.H;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, C = () => window.LCNDA_I3_CORE, TT = () => ext.tresors?.T;
    const V = I3.views, W = I3.widgets;
    const n0 = v => Number(v) || 0;
    const nf = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr');

    /* ═════════ 📊 Mes chiffres de recherche ═════════ */
    /** le temps du ⏱ chronomètre de recherche (réglage « genealogie-research-clock » : days → sujet → secondes), par jour */
    function clockDays() {
        const out = {};
        try { const v = JSON.parse(localStorage.getItem('genealogie-research-clock') || '{}'); Object.entries(v?.days || {}).forEach(([d, x]) => { const s = Object.values(x || {}).reduce((a, b) => a + n0(b), 0); if (s > 0) out[d] = s; }); } catch (_) {}
        return out;
    }
    async function statsData() {
        const d = await get('stats'); if (d.locked) return d;
        const sec = clockDays(), months = {...d.months}, days = {...d.days};
        Object.entries(sec).forEach(([day, s]) => { const m = day.slice(0, 7); months[m] = {...(months[m] || {}), seconds: n0(months[m]?.seconds) + s}; days[day] = {...(days[day] || {}), seconds: n0(days[day]?.seconds) + s}; });
        let tx = null; try { tx = await A().api('txaid_progress'); } catch (_) {}
        (tx?.months || []).forEach(x => { if (months[x.month]) months[x.month].unsure = x.words ? Math.round(100 * n0(x.unsure) / Math.max(1, n0(x.words))) : null; });
        return {...d, months, days, hours: Object.values(sec).reduce((a, b) => a + b, 0) / 3600};
    }
    const METRICS = [['minutes', '⏱', 'Temps (minutes)'], ['acts', '📜', 'Actes'], ['persons', '👤', SENS('Fiches', 'records')], ['sources', '📚', 'Sources'], ['events', '📅', 'Événements'], ['media', '🖼', 'Médias'], ['visits', '🏛', 'Visites aux archives']];
    const val = (row, k) => (k === 'minutes' ? Math.round(n0(row.seconds) / 60) : n0(row[k]));
    function bars(list, k) {
        const max = Math.max(1, ...list.map(r => val(r, k))), w = 100 / list.length;
        return `<svg class="i3-bars" viewBox="0 0 100 44" preserveAspectRatio="none" role="img" aria-label="${esc(i18n('Mois par mois'))}">${list.map((r, i) => { const h = 36 * val(r, k) / max; return `<rect x="${(i * w + w * .15).toFixed(2)}" y="${(38 - h).toFixed(2)}" width="${(w * .7).toFixed(2)}" height="${Math.max(h, .3).toFixed(2)}" class="i3-bar"><title>${esc(`${r.month} : ${nf(val(r, k))}`)}</title></rect>`; }).join('')}<line x1="0" y1="38" x2="100" y2="38" class="i3-axis"/></svg>
            <div class="i3-barlab">${list.map(r => `<span>${esc(r.month.slice(5))}</span>`).join('')}</div>`;
    }
    V['mes-chiffres'] = async (host, T) => {
        if (ro()) return locked(host);
        host.innerHTML = spin();
        let d; try { d = await statsData(); } catch (e) { host.innerHTML = notice('error', e.message); return; }
        if (d.locked) return locked(host);
        let n = Number(prefs().chiffres?.months) || 12, metric = prefs().chiffres?.metric || 'acts';
        const draw = () => {
            const list = C().lastMonths(d.months, n, today()), best = C().bestWeek(d.days), cur = list[list.length - 1] || {}, prev = list[list.length - 2] || {};
            const tot = k => list.reduce((s, r) => s + val(r, k), 0);
            host.innerHTML = `<div class="i3-tiles">${METRICS.map(([k, ic, l]) => `<div class="i3-tile"><b>${nf(tot(k))}</b><span>${ic} ${esc(i18n(l))}</span><small>${esc(i18n('ce mois-ci : {a} · le mois d’avant : {b}', {a: nf(val(cur, k)), b: nf(val(prev, k))}))}</small></div>`).join('')}</div>
                <section class="i3-panel"><h3>${esc(i18n('Mois par mois'))}</h3><div class="i3-seg" role="group" aria-label="${esc(i18n('Ce qui est compté'))}">${METRICS.map(([k, ic, l]) => `<button type="button" class="i3-tab${k === metric ? ' is-on' : ''}" data-i3-metric="${k}" aria-pressed="${k === metric}">${ic} ${esc(i18n(l))}</button>`).join('')}</div>${bars(list, metric)}
                <details class="i3-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary>${radios('i3-n', [[6, '6 derniers mois', 'lisible', ''], [12, '12 derniers mois', 'conseillé', ''], [24, '24 derniers mois', 'toute l’évolution', 'barres plus fines']], n)}</details></section>
                <section class="i3-panel"><h3>🏆 ${esc(i18n('Ta meilleure semaine'))}</h3>${best ? `<p>${esc(i18n('La semaine du {d} : {list}.', {d: frDate(best.week), list: Object.entries(best.totals).filter(([, v]) => v > 0).map(([k, v]) => `${nf(v)} ${i18n((METRICS.find(m => m[0] === k) || [0, 0, k])[2]).toLowerCase()}`).join(', ')}))}</p>` : `<p class="i3-small">${esc(i18n('Pas encore assez de travail noté.'))}</p>`}</section>
                <table class="i3-table"><thead><tr><th scope="col">${esc(i18n('Mois'))}</th>${METRICS.map(([, ic, l]) => `<th scope="col" title="${esc(i18n(l))}">${ic}</th>`).join('')}<th scope="col" title="${esc(i18n('Part de mots douteux dans les transcriptions'))}">❓</th></tr></thead>
                <tbody>${list.slice().reverse().map(r => `<tr><th scope="row">${esc(r.month)}</th>${METRICS.map(([k]) => `<td>${nf(val(r, k))}</td>`).join('')}<td>${r.unsure != null ? r.unsure + ' %' : '—'}</td></tr>`).join('')}</tbody></table>
                <p class="i3-small">${esc(i18n('Compté à partir des dates d’ajout dans la base et du ⏱ chronomètre de recherche. Tout reste sur l’ordinateur.'))}</p>`;
            T.actions(host, {exports: [{icon: '📊', label: i18n('Le tableau (CSV)'), run: () => T.download('mes-chiffres.csv', new Blob(['\ufeff' + [['mois', ...METRICS.map(m => m[0])], ...list.map(r => [r.month, ...METRICS.map(([k]) => val(r, k))])].map(r => r.map(v => (window.LCNDA_APP?.csvCell ? window.LCNDA_APP.csvCell(v) : v)).join(';')).join('\n')], {type: 'text/csv;charset=utf-8'}))}]});
        };
        host.addEventListener('click', e => { const b = e.target.closest('[data-i3-metric]'); if (b) { metric = b.dataset.i3Metric; setPrefs({chiffres: {...(prefs().chiffres || {}), metric}}); draw(); } });
        host.addEventListener('change', e => { if (e.target.name === 'i3-n') { n = Number(e.target.value) || 12; setPrefs({chiffres: {...(prefs().chiffres || {}), months: n}}); draw(); } });
        draw();
    };
    W.mes_chiffres = async box => {
        if (ro()) { box.innerHTML = `<p class="muted">${esc(i18n('🔒 Pas en consultation.'))}</p>`; return; }
        const d = await statsData(); if (d.locked) { box.innerHTML = ''; return; }
        const list = C().lastMonths(d.months, 6, today()), cur = list[5] || {};
        box.innerHTML = `${bars(list, 'acts')}<p class="i3-small">${esc(i18n('Ce mois-ci : {a} actes, {p} fiches, {s} sources, {m} min.', {a: val(cur, 'acts'), p: val(cur, 'persons'), s: val(cur, 'sources'), m: val(cur, 'minutes')}))}</p><p><button type="button" class="link-button" data-i3-open="mes-chiffres">📊 ${esc(i18n('Voir le détail'))}</button></p>`;
    };

    /* ═════════ 🎯 Le défi du jour ═════════ */
    const DEFI_TXT = {marriage: 'Trouver la date du mariage de {a} et {b}', photo: 'Trouver une photo ou un portrait de {a}', source: 'Ajouter une source (un acte) à la fiche de {a}',
        birth: 'Trouver l’année de naissance de {a}', death: 'Trouver la date du décès de {a}', parents: 'Trouver les parents de {a}', occupation: 'Trouver le métier de {a}'};
    const DEFI_ICON = {marriage: '💍', photo: '📷', source: '📜', birth: '👶', death: '✝', parents: '👪', occupation: '🔨'};
    const dState = () => { const p = prefs().defi || {}; return {off: !!p.off, day: p.day || '', skips: Array.isArray(p.skips) ? p.skips : [], done: Array.isArray(p.done) ? p.done.slice(-400) : [], kinds: Array.isArray(p.kinds) && p.kinds.length ? p.kinds : C().KINDS}; };
    const dSave = s => setPrefs({defi: s});
    async function defiNow() {
        const T = TT(); if (!T) throw new Error(i18n('Les Trésors ne sont pas prêts : recharge la page.'));
        const s = dState(), day = today(); if (s.day !== day) { s.day = day; s.skips = []; }
        const [tr, u] = await Promise.all([T.tree(), get('defi').catch(() => ({unsourced: []}))]);
        if (u.locked) return {locked: true};
        const start = T.start(tr), pref = start ? [start.id, ...T.ancestors(tr, start.id, 12).map(x => x.id)] : [];
        const cands = C().defiCandidates(tr, {unsourced: u.unsourced || [], kinds: s.kinds}), c = C().defiOfDay(cands, day, {skips: s.skips, done: s.done.map(x => x.k), prefer: pref});
        const doneToday = s.done.filter(x => x.d === day).length;
        let streak = 0; for (let k = 0; k < 400; k++) { const dd = new Date(); dd.setDate(dd.getDate() - k); const iso = C().isoDay(dd); if (s.done.some(x => x.d === iso)) streak++; else if (k > 0) break; }
        return {s, c, tr, T, n: cands.length, doneToday, streak};
    }
    const defiText = (c, tr, T) => i18n(DEFI_TXT[c.kind], {a: T.name(tr.byId.get(c.id)), b: c.other ? T.name(tr.byId.get(c.other)) : ''});
    async function defiBox(box, {big = false} = {}) {
        if (ro()) { box.innerHTML = `<p class="muted">${esc(i18n('🔒 Pas en consultation.'))}</p>`; return; }
        const st = dState();
        if (st.off) { box.innerHTML = `<p class="muted">${esc(i18n('Le défi du jour est coupé.'))}</p><p><button type="button" class="link-button" data-i3-open="defi-du-jour">🎯 ${esc(i18n('Le rallumer'))}</button></p>`; return; }
        box.innerHTML = spin();
        const r = await defiNow(); if (r.locked) { box.innerHTML = ''; return; }
        const {c, tr, T, s, doneToday, streak} = r;
        const head = `${streak ? `<p class="i3-small">🔥 ${esc(i18n('{n} jour(s) de suite', {n: streak}))}${doneToday ? ' · ' + esc(i18n('{n} fait(s) aujourd’hui', {n: doneToday})) : ''}</p>` : ''}`;
        if (!c) { box.innerHTML = `${head}<p>${esc(i18n('Plus de défi pour aujourd’hui : reviens demain !'))}</p>`; return; }
        box.innerHTML = `${head}<p class="${big ? 'i3-defi-big' : 'i3-defi'}">${DEFI_ICON[c.kind] || '🎯'} ${esc(defiText(c, tr, T))}</p>
            <p class="i3-acts"><button type="button" class="button small" data-i3-dgo="${c.id}">${esc(i18n('Ouvrir la fiche'))}</button> <button type="button" class="button small secondary" data-i3-ddone>✓ ${esc(i18n('C’est fait'))}</button> <button type="button" class="button small secondary" data-i3-dskip>↷ ${esc(i18n('Un autre'))}</button></p>`;
        box.onclick = async e => {
            if (e.target.closest('[data-i3-dgo]')) { T.openPerson(c.id); return; }
            if (e.target.closest('[data-i3-ddone]')) { const prev = JSON.parse(JSON.stringify(s)); s.done.push({k: c.key, d: today()}); dSave(s); toast(i18n('Bravo ! Défi réussi.'), 'success'); undo(i18n('Défi marqué comme fait.'), () => { dSave(prev); defiBox(box, {big}); }); defiBox(box, {big}); return; }
            if (e.target.closest('[data-i3-dskip]')) { s.skips.push(c.key); dSave(s); defiBox(box, {big}); }
        };
    }
    V['defi-du-jour'] = async (host, T) => {
        if (ro()) return locked(host);
        const draw = () => { const st = dState();
            host.innerHTML = `<section class="i3-panel i3-defibox" data-i3-defi></section>
                <section class="i3-panel"><h3>${esc(i18n('Le défi du jour'))}</h3>${radios('i3-don', [['on', 'Allumé', 'une petite tâche chaque jour, dix minutes', ''], ['off', i18n('Coupé', {ctx: 'eteint'}), 'rien ne s’affiche', 'pas de rappel']], st.off ? 'off' : 'on')}
                <details class="i3-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><p class="i3-small">${esc(i18n('Les sortes de défis :'))}</p>${C().KINDS.map(k => `<label class="checkbox-line"><input type="checkbox" name="i3-dk" value="${k}"${st.kinds.includes(k) ? ' checked' : ''}> ${DEFI_ICON[k]} ${esc(i18n(DEFI_TXT[k], {a: '…', b: '…'}))}</label>`).join('')}</details>
                <p class="i3-small">${esc(i18n('Jamais une personne vivante ni une fiche confidentielle. Les ancêtres de la personne de départ passent d’abord.'))}</p></section>`;
            defiBox(host.querySelector('[data-i3-defi]'), {big: true}).catch(e => { host.querySelector('[data-i3-defi]').innerHTML = notice('error', e.message); }); };
        host.addEventListener('change', e => {
            const st = dState();
            if (e.target.name === 'i3-don') { st.off = e.target.value === 'off'; dSave(st); draw(); }
            if (e.target.name === 'i3-dk') { const k = [...host.querySelectorAll('[name=i3-dk]:checked')].map(x => x.value); if (!k.length) { e.target.checked = true; return toast(i18n('Garde au moins une sorte de défi.'), 'error'); } st.kinds = k; dSave(st); draw(); }
        });
        draw();
    };
    W.defi_du_jour = box => defiBox(box);

    /* ═════════ 🏅 Les médailles ═════════ */
    async function medalFacts() {
        const T = TT(), [tr, d] = await Promise.all([T.tree(), get('stats')]); if (d.locked) return null;
        const start = T.start(tr), anc = start ? T.ancestors(tr, start.id, 30) : [];
        const years = anc.map(x => tr.byId.get(x.id)?.by).filter(Boolean);
        const sec = Object.values(clockDays()).reduce((a, b) => a + b, 0);
        return {...d.facts, ancestors: anc.length, fullGens: start ? C().fullGens(tr.byId, start.id) : 0, oldest: years.length ? Math.min(...years) : null, hours: sec / 3600};
    }
    function medalGrid(list, got) {
        return `<ul class="i3-medals">${list.map(m => `<li class="i3-medal${m.got ? ' is-got' : ''}"><span class="i3-mi" aria-hidden="true">${m.got ? m.icon : '🔒'}</span><b>${esc(i18n(m.title))}</b><small>${m.got ? esc(got[m.key] ? i18n('depuis le {d}', {d: frDate(got[m.key])}) : i18n('obtenue')) : esc(i18n('pas encore'))}</small></li>`).join('')}</ul>`;
    }
    async function medalsNow() {
        const f = await medalFacts(); if (!f) return null;
        const list = C().medals(f), mp = prefs().medals || {}, got = {...(mp.got || {})}; let fresh = [];
        list.forEach(m => { if (m.got && !got[m.key]) { got[m.key] = today(); fresh.push(m); } });
        if (fresh.length) setPrefs({medals: {...mp, got}});
        return {list, got, fresh, f};
    }
    V.medailles = async (host, T) => {
        if (ro()) return locked(host);
        const draw = async () => {
            const on = !!prefs().medals?.on;
            host.innerHTML = `<section class="i3-panel">${radios('i3-mon', [['off', 'Éteintes', 'aucune distraction', ''], ['on', 'Allumées', 'un petit plaisir à chaque étape', 'on peut vouloir courir après']], on ? 'on' : 'off')}
                <p class="i3-small">${esc(i18n('Tout est calculé sur cet ordinateur : rien n’est envoyé, rien n’est comparé à d’autres.'))}</p></section><div data-i3-mg></div>`;
            const g = host.querySelector('[data-i3-mg]');
            if (!on) { g.innerHTML = notice('info', i18n('Les médailles sont éteintes. Allume-les pour voir les étapes franchies.')); return; }
            g.innerHTML = spin();
            const r = await medalsNow(); if (!r) return locked(g);
            g.innerHTML = `<p>${esc(i18n('{a} médaille(s) sur {b}', {a: r.list.filter(m => m.got).length, b: r.list.length}))}</p>${medalGrid(r.list, r.got)}`;
            r.fresh.forEach(m => toast(`${m.icon} ${i18n('Nouvelle médaille : {t}', {t: i18n(m.title)})}`, 'success'));
        };
        host.addEventListener('change', e => { if (e.target.name === 'i3-mon') { const was = prefs().medals || {}; setPrefs({medals: {...was, on: e.target.value === 'on'}}); draw(); } });
        draw();
    };
    W.medailles = async box => {
        if (ro()) { box.innerHTML = `<p class="muted">${esc(i18n('🔒 Pas en consultation.'))}</p>`; return; }
        if (!prefs().medals?.on) { box.innerHTML = `<p class="muted">${esc(i18n('Les médailles sont éteintes.'))}</p><p><button type="button" class="link-button" data-i3-open="medailles">🏅 ${esc(i18n('Les allumer'))}</button></p>`; return; }
        const r = await medalsNow(); if (!r) { box.innerHTML = ''; return; }
        const got = r.list.filter(m => m.got), next = r.list.find(m => !m.got);
        box.innerHTML = `<p class="i3-mrow">${got.map(m => `<span title="${esc(i18n(m.title))}">${m.icon}</span>`).join(' ') || '—'}</p><p class="i3-small">${esc(i18n('{a} médaille(s) sur {b}', {a: got.length, b: r.list.length}))}${next ? ' · ' + esc(i18n('prochaine : {t}', {t: i18n(next.title)})) : ''}</p>`;
    };

    /* ═════════ 🏆 Le concours des cousins ═════════ */
    async function sendEntry(contestId, cousin, file) {
        const fd = new FormData(); fd.append('op', 'entry_file'); fd.append('contest_id', String(contestId)); fd.append('cousin', cousin); fd.append('file', file, file.name); fd.append('csrf', A().state?.csrf || '');
        const r = await fetch('api.php?action=inat3_write', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state?.csrf || '', Accept: 'application/json'}, credentials: 'same-origin'}).then(x => x.json());
        if (!r?.ok) throw new Error(r?.error || i18n('Envoi impossible.'));
        return r.result;
    }
    V['concours-cousins'] = async (host, T) => {
        if (ro()) return locked(host);
        let cur = Number(prefs().concours?.id) || 0, data = null;
        const load = async () => { data = await get('contest'); if (data.locked) return false; if (!data.contests.some(c => c.id === cur)) cur = data.contests[0]?.id || 0; return true; };
        const draw = async () => {
            host.innerHTML = spin(); if (!(await load())) return locked(host);
            const c = data.contests.find(x => x.id === cur), entries = data.entries.filter(e => e.contest_id === cur), board = C().leaderboard(entries), open = c && C().contestOpen(c, today());
            host.innerHTML = `${data.contests.length > 1 ? `<section class="i3-panel"><h3>${esc(i18n('Les concours'))}</h3>${radios('i3-cc', data.contests.map(x => [x.id, x.name, x.start || x.end ? [x.start && frDate(x.start), x.end && frDate(x.end)].filter(Boolean).join(' → ') : '', '']), cur)}</section>` : ''}
                ${c ? `<section class="i3-panel"><h3>🏆 ${esc(c.name)}</h3><p class="i3-small">${esc([c.start && i18n('du {d}', {d: frDate(c.start)}), c.end && i18n('au {d}', {d: frDate(c.end)})].filter(Boolean).join(' ') || i18n('Sans date de fin'))}${c.prize ? ' · 🎁 ' + esc(c.prize) : ''} · ${open ? esc(i18n('ouvert')) : esc(i18n('fermé'))}</p>
                    <p class="i3-small">${esc(i18n('Points : un acte ou une source = {a}, un ancêtre nouveau = {b}, une photo = {c}, un fait qui complète une fiche = {d}.', {a: C().POINTS.acts, b: C().POINTS.ancestors, c: C().POINTS.photos, d: C().POINTS.facts}))}</p>
                    <form class="i3-row" data-i3-entry data-lc-nosubmit><label class="i3-f">${esc(i18n('Le cousin ou la cousine'))}<input name="cousin" maxlength="80" required placeholder="Paul LACOMBE"></label>
                        <label class="i3-f">${esc(i18n('Son fichier (GEDCOM, branche .zip, colis)'))}<input type="file" name="file" accept=".ged,.gedcom,.zip,.lcnda-colis"></label>
                        <button type="submit" class="button">${esc(i18n('Compter ses trouvailles'))}</button></form>
                    <p class="i3-small">${esc(i18n('Le fichier est comparé à ta base dans une copie temporaire, puis effacé : seuls les nombres sont gardés, rien n’est ajouté à ta généalogie. Pour garder ses trouvailles : 🔀 Fusionner.'))}</p></section>
                    <section class="i3-panel" data-i3-board><h3>${esc(i18n('Le classement'))}</h3>${board.length ? `<table class="i3-table"><thead><tr><th scope="col">#</th><th scope="col">${esc(i18n('Cousin'))}</th><th scope="col">📜</th><th scope="col">👤</th><th scope="col">📷</th><th scope="col">✚</th><th scope="col">${esc(SENS('Points', 'points'))}</th></tr></thead>
                        <tbody>${board.map(b => `<tr${b.rank === 1 ? ' class="is-first"' : ''}><td>${b.rank === 1 ? '🥇' : b.rank === 2 ? '🥈' : b.rank === 3 ? '🥉' : b.rank}</td><th scope="row">${esc(b.cousin)}</th><td>${nf(b.acts)}</td><td>${nf(b.ancestors)}</td><td>${nf(b.photos)}</td><td>${nf(b.facts)}</td><td><b>${nf(b.points)}</b></td></tr>`).join('')}</tbody></table>`
                        : `<p class="i3-small">${esc(i18n('Personne n’a encore envoyé ses trouvailles.'))}</p>`}
                        ${entries.length ? `<details class="i3-more"><summary>${esc(i18n('Les envois ({n})', {n: entries.length}))}</summary><ul class="i3-wlist">${entries.map(e => `<li>${esc(e.cousin)} · ${esc(e.file || i18n('à la main'))} <small class="muted">${esc(frDate(window.LCNDA_I18N.jourIci(e.created_at)))}</small> <button type="button" class="icon-button small" data-i3-edel="${e.id}" aria-label="${esc(i18n('Retirer cet envoi'))}" title="${esc(i18n('Retirer cet envoi'))}">×</button></li>`).join('')}</ul></details>` : ''}</section>`
                    : T.empty(i18n('Aucun concours pour l’instant'), {icon: '🏆', hint: i18n('Lance-en un : chaque cousin t’enverra ses trouvailles, l’app fait le classement.')})}`;
            T.actions(host, {primary: {label: i18n('＋ Nouveau concours'), run: newContest},
                print: c ? {run: () => palmares(c, board)} : null,
                exports: c ? [{icon: '🗑', label: i18n('Supprimer ce concours'), run: async () => { await post('contest_delete', {id: c.id}); undo(i18n('Concours « {t} » supprimé.', {t: c.name}), async () => { await post('contest_restore', {id: c.id}); draw(); }); draw(); }}] : [],
                layout: c ? () => toLayout(i18n('Palmarès : {t}', {t: c.name}), [{text: c.prize ? i18n('À gagner : {p}', {p: c.prize}) : ''}, ...board.map(b => ({text: `${b.rank}. ${b.cousin} — ${i18n('{n} points', {n: b.points})}`}))]) : null});
        };
        function palmares(c, board) {
            const el = document.createElement('div'); el.className = 'i3-palm';
            el.innerHTML = `<h1>🏆 ${esc(i18n('Palmarès', {ctx: 'gagnants'}))}</h1><h2>${esc(c.name)}</h2>${c.prize ? `<p>🎁 ${esc(c.prize)}</p>` : ''}<ol>${board.map(b => `<li><b>${b.rank === 1 ? '🥇' : b.rank === 2 ? '🥈' : b.rank === 3 ? '🥉' : ''} ${esc(b.cousin)}</b> — ${esc(i18n('{n} points', {n: b.points}))} <small>(${esc(i18n('{a} actes, {b} ancêtres, {c} photos, {d} faits', {a: b.acts, b: b.ancestors, c: b.photos, d: b.facts}))})</small></li>`).join('')}</ol>`;
            T.printNode(i18n('Palmarès : {t}', {t: c.name}), el, 'h1{text-align:center;font-size:28pt}h2{text-align:center}ol{list-style:none;padding:0}li{font-size:14pt;margin:3mm 0}');
        }
        function newContest() {
            ext.openDialog?.({eyebrow: i18n('CONCOURS DES COUSINS'), title: i18n('Nouveau concours'), submitLabel: i18n('Créer'),
                body: `<div class="form-grid"><label class="span-2">${esc(i18n('Nom'))}<input name="name" maxlength="120" value="${esc(i18n('Concours des cousins {y}', {y: new Date().getFullYear()}))}"></label><label>${esc(i18n('Début'))}<input type="date" name="start" value="${today()}"></label><label>${esc(i18n('Fin'))}<input type="date" name="end"></label><label class="span-2">${esc(i18n('À gagner (facultatif)'))}<input name="prize" maxlength="300" placeholder="${esc(i18n('ex. le gâteau de la cousinade'))}"></label></div>`,
                onSubmit: async f => { try { const r = await post('contest_save', {name: f.elements.name.value, start: f.elements.start.value, end: f.elements.end.value, prize: f.elements.prize.value}); cur = r.id; setPrefs({concours: {id: cur}}); draw(); return true; } catch (e) { toast(e.message, 'error'); return false; } }});
        }
        host.addEventListener('change', e => { if (e.target.name === 'i3-cc') { cur = Number(e.target.value); setPrefs({concours: {id: cur}}); draw(); } });
        host.addEventListener('submit', async e => {
            const f = e.target.closest('[data-i3-entry]'); if (!f) return; e.preventDefault();
            const cousin = f.elements.cousin.value.trim(), file = f.elements.file.files?.[0];
            if (!cousin) return T.fail(f.elements.cousin, i18n('Le nom du cousin manque.'));
            if (!file) return T.fail(f.elements.file, i18n('Choisis son fichier.'));
            const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = i18n('Comparaison…');
            try { const r = await sendEntry(cur, cousin, file); toast(i18n('{c} : {a} actes, {b} ancêtres, {p} photos, {d} faits nouveaux.', {c: cousin, a: r.acts, b: r.ancestors, p: r.photos, d: r.facts}), 'success'); draw(); }
            catch (err) { toast(err.message, 'error'); btn.disabled = false; btn.textContent = i18n('Compter ses trouvailles'); }
        });
        host.addEventListener('click', async e => { const d = e.target.closest('[data-i3-edel]'); if (!d) return; const id = Number(d.dataset.i3Edel); await post('entry_delete', {id}); undo(i18n('Envoi retiré du classement.'), async () => { await post('entry_restore', {id}); draw(); }); draw(); });
        draw();
    };

    /* ═════════ 🖥️ Réglages → Sauvegarde vers un autre ordinateur (de la maison) ═════════ */
    let pollT = 0, pushing = false, restoring = false;
    I3.settings = async (ws, token) => {
        const S = A().state || {};
        const head = UI().pageHeader ? UI().pageHeader({where: i18n('Réglages · 📦 Données'), icon: '🖥️', title: i18n('Sauvegarde vers un autre ordinateur'), help: esc(i18n('Une copie chiffrée de ta généalogie, envoyée à un autre ordinateur de la maison qui a l’app (par le wifi ou le câble), jamais par Internet.'))}) : `<h2>🖥️ ${esc(i18n('Sauvegarde vers un autre ordinateur'))}</h2>`;
        if (ro()) { ws.innerHTML = `<section class="page i3-page">${head}${notice('info', i18n('En mode consultation, cette page ne s’ouvre pas.'))}</section>`; return; }
        ws.innerHTML = `<section class="page i3-page" data-i3-lan>${head}<div data-i3-lanbody>${spin()}</div></section>`;
        const body = ws.querySelector('[data-i3-lanbody]');
        const alive = () => body.isConnected && (token === undefined || S.workspaceToken === undefined || token === S.workspaceToken);
        const mb = b => (b >= 1073741824 ? `${(b / 1073741824).toFixed(1)} Go` : b >= 1048576 ? `${(b / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);
        const desk = () => typeof window.lcnda?.chooseFolder === 'function';
        let last = null;
        const copyRow = (c, acts) => `<li class="i3-copy"><span>${esc(frDate(window.LCNDA_I18N.jourIci(c.at)))} · ${esc(i18n('{n} fichiers', {n: nf(c.files)}))} · ${esc(mb(c.size))}</span> ${acts}</li>`;
        const draw = async () => {
            clearTimeout(pollT);
            let d; try { d = await get('lan'); } catch (e) { body.innerHTML = notice('error', e.message); return; }
            if (!alive()) return; if (d.locked) return locked(body);
            last = d; const s = d.send, rx = d.receive, est = d.estimate || {db: 0, media: 0, files: 0};
            const all = est.db + est.media;
            setTimeout(() => ext.carnetsSecours?.place(body), 0); // 🔒 carnets confidentiels (app-carnets-vie.js)
            body.innerHTML = `<section class="i3-panel"><h3>⤴ ${esc(i18n('Envoyer ma sauvegarde à un autre ordinateur'))}</h3>
                ${s.target ? `<p>✓ ${esc(i18n('Relié à « {n} » ({h})', {n: s.target.name, h: `${s.target.host}:${s.target.port}`}))}</p>
                    <p class="i3-small">${esc(i18n('Que mettre dans la copie ?'))}</p>
                    ${radios('i3-scope', [['all', 'Tout (généalogie, photos, documents)', i18n('tout revient d’un coup, environ {n}', {n: mb(all)}), 'la première copie est longue et prend de la place là-bas'], ['db', 'La généalogie seule', i18n('rapide et petite, environ {n}', {n: mb(est.db)}), 'sans les photos ni les documents']], s.scope)}
                    ${s.scope === 'db' ? notice('warn', i18n('Cette copie contient toute ta généalogie, mais pas les photos ni les documents : garde aussi une sauvegarde complète.'))
                        : notice('info', i18n('Chaque copie contient la généalogie, les photos et les documents ({n} fichiers). Seuls les fichiers nouveaux ou modifiés partent ; chacun est chiffré ici avant de partir : l’autre ordinateur ne voit ni leurs noms ni leur contenu.', {n: nf(est.files)}))}
                    <div data-csec="ligne" hidden></div>
                    <p class="i3-small">${esc(s.last_ok ? i18n('Dernière copie envoyée : {d}.', {d: frDate(s.last_ok.slice(0, 10))}) : i18n('Aucune copie envoyée pour l’instant.'))}</p>
                    ${s.last_error ? notice('warn', s.last_error) : ''}
                    <div class="i3-prog" data-i3-prog hidden><div class="i3-progbar"><i data-i3-progi></i></div><small data-i3-progt></small></div>
                    <p class="i3-acts"><button type="button" class="button" data-i3-push>${s.upload ? '⏯ ' + esc(i18n('Reprendre l’envoi')) : '⤴ ' + esc(i18n('Envoyer une copie maintenant'))}</button> <button type="button" class="button secondary" data-i3-key>🔑 ${esc(i18n('Voir et imprimer la clé de secours'))}</button></p>
                    <details class="i3-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><p class="i3-small">${esc(i18n('Combien de copies l’autre ordinateur garde-t-il ?'))}</p>${radios('i3-keep', [[3, '3 copies', 'peu de place', 'moins de choix pour revenir en arrière'], [5, '5 copies', 'conseillé', ''], [10, '10 copies', 'on remonte loin', 'plus de place prise']], s.keep)}
                    <p class="i3-small">${esc(i18n('Une photo présente dans plusieurs copies n’est gardée qu’une fois là-bas.'))}</p>
                    <p class="i3-acts"><button type="button" class="button small secondary" data-i3-forget>${esc(i18n('Oublier cet ordinateur'))}</button></p></details>
                    ${s.history?.length ? `<details class="i3-more"><summary>${esc(i18n('Les derniers envois'))}</summary><ul class="i3-wlist">${s.history.map(h => `<li>${esc(frDate(window.LCNDA_I18N.jourIci(h.at)))} · ${esc(h.scope === 'db' ? i18n('La généalogie seule') : i18n('{n} fichiers', {n: nf(h.files || 0)}))} · ${esc(i18n('{n} envoyés', {n: mb(h.size)}))}</li>`).join('')}</ul></details>` : ''}`
                : s.pending ? `<p class="i3-code">${esc(s.pending.code)}</p><p>${esc(i18n('Vérifie que ce même code s’affiche sur l’autre ordinateur ({h}), puis accepte-le là-bas en choisissant « 🖥️ Dépose sa sauvegarde ».', {h: `${s.pending.host}:${s.pending.port}`}))}</p><p class="i3-small" data-i3-wait>${esc(i18n('En attente de l’autre ordinateur…'))}</p><p class="i3-acts"><button type="button" class="button small secondary" data-i3-forget>${esc(i18n('Abandonner'))}</button></p>`
                : `<ol class="i3-steps"><li>${esc(i18n('Sur l’autre ordinateur : ouvre l’app, Réglages → 🖧 Plusieurs ordinateurs, allume le partage, et note son adresse et le code d’invitation.'))}</li><li>${esc(i18n('Sur l’autre ordinateur : Réglages → 🖥️ Sauvegarde vers un autre ordinateur → coche « Recevoir les sauvegardes ».'))}</li><li>${esc(i18n('Ici : écris son adresse et le code, puis « Relier ».'))}</li></ol>
                    <form class="i3-row" data-i3-pair data-lc-nosubmit><label class="i3-f">${esc(i18n('Adresse de l’autre ordinateur'))}<input name="host" maxlength="60" placeholder="192.168.1.20:8787" inputmode="url" spellcheck="false" autocomplete="off"></label><label class="i3-f">${esc(i18n('Code d’invitation'))}<input name="invite" maxlength="20" autocomplete="off" spellcheck="false"></label><button type="submit" class="button">${esc(i18n('Relier'))}</button></form>
                    <p class="i3-small">${esc(i18n('Seulement une adresse du réseau de la maison (192.168…, 10…, 172.16…) : une adresse d’Internet est refusée.'))}</p>`}</section>
                <section class="i3-panel" data-i3-restore><h3>↩ ${esc(i18n('Revenir à une copie'))}</h3>
                    <p>${esc(i18n('La copie choisie devient une NOUVELLE généalogie (dans 🌳 Mes généalogies) : rien de ce qui existe n’est remplacé. Chaque fichier est vérifié ; ce qui manque est listé.'))}</p>
                    ${d.restore ? notice('warn', i18n('Un retour à une copie n’est pas fini ({a} sur {b} fichiers).', {a: nf(d.restore.i), b: nf(d.restore.n)})) + `<p class="i3-acts"><button type="button" class="button" data-i3-rgo>⏯ ${esc(i18n('Continuer'))}</button> <button type="button" class="button secondary" data-i3-rstop>${esc(i18n('Arrêter là'))}</button></p>` : ''}
                    <div data-i3-rprog></div>
                    <p class="i3-acts">${s.target ? `<button type="button" class="button secondary" data-i3-rlist="remote">🖥️ ${esc(i18n('Les copies gardées sur « {n} »', {n: s.target.name}))}</button> ` : ''}<button type="button" class="button secondary" data-i3-rfolder>📁 ${esc(i18n('Depuis un dossier (clé USB)…'))}</button></p>
                    <div data-i3-rcopies></div></section>
                <section class="i3-panel"><h3>⤵ ${esc(i18n('Recevoir les sauvegardes d’un autre ordinateur'))}</h3>
                    ${radios('i3-rx', [['off', 'Ne rien recevoir', 'rien ne peut être déposé ici', ''], ['on', 'Recevoir les sauvegardes', 'cet ordinateur garde une copie de l’autre', 'prend de la place ; seulement les appareils que tu as acceptés']], rx.on ? 'on' : 'off')}
                    ${rx.on ? notice('warn', i18n('Réception allumée : un ordinateur accepté dans 🖧 Plusieurs ordinateurs (sorte « 🖥️ Dépose sa sauvegarde ») peut déposer ici sa copie chiffrée. Il ne voit rien de ta généalogie. Coupe-la quand tu n’en as plus besoin.')) : ''}
                    <p class="i3-small">${esc(i18n('Place prise par les copies reçues : {a} sur {b}.', {a: mb(rx.used || 0), b: `${nf(rx.quota_gb)} Go`}))}</p>
                    <details class="i3-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><p class="i3-small">${esc(i18n('Place gardée pour les copies reçues'))}</p>${radios('i3-quota', [[10, '10 Go', 'laisse le disque libre', 'peu de photos'], [50, '50 Go', 'conseillé', ''], [200, '200 Go', 'beaucoup de photos et de vidéos', 'prend beaucoup de place']], rx.quota_gb)}</details>
                    ${d.export ? notice('warn', i18n('Une copie vers un dossier n’est pas finie ({a} sur {b}).', {a: nf(d.export.i), b: nf(d.export.n)})) + `<p class="i3-acts"><button type="button" class="button" data-i3-xgo>⏯ ${esc(i18n('Continuer'))}</button></p>` : ''}
                    ${d.received.length ? `<h4>${esc(i18n('Copies reçues'))}</h4><ul class="i3-wlist">${d.received.map(x => copyRow(x, `<span class="i3-copyfrom">${esc(x.device_name || '')}</span> <button type="button" class="button small secondary" data-i3-rpick="${esc(x.name)}" data-i3-src="local" data-i3-dev="${esc(x.device)}">↩ ${esc(i18n('Revenir à cette copie'))}</button> <button type="button" class="button small secondary" data-i3-usb="${esc(x.name)}" data-i3-dev="${esc(x.device)}">💾 ${esc(i18n('Copier sur une clé USB'))}</button>`)).join('')}</ul>
                        <p class="i3-small">${esc(i18n('Ces copies restent chiffrées : pour les ouvrir, il faut la clé de secours de l’ordinateur qui les a envoyées.'))}</p>` : ''}</section>`;
            if (s.pending) poll();
        };
        const poll = () => { clearTimeout(pollT); pollT = setTimeout(async () => { if (!alive()) return; try { const r = await post('lan_pair_poll'); if (r.state === 'accepte') { toast(i18n('✓ Les deux ordinateurs sont reliés.'), 'success'); if (r.key) showKey(r.key); draw(); return; } if (r.state === 'refuse' || r.state === 'inconnu') { toast(i18n('L’autre ordinateur a refusé, ou la demande a expiré.'), 'error'); draw(); return; } } catch (e) { const w = body.querySelector('[data-i3-wait]'); if (w) w.textContent = e.message; } poll(); }, 2500); };
        function showKey(key) {
            ext.openDialog?.({eyebrow: i18n('SAUVEGARDE'), title: i18n('🔑 La clé de secours'), submitLabel: i18n('🖨 Imprimer'),
                body: `<p>${esc(i18n('Les copies sont chiffrées avec cette clé. Sans elle, personne ne peut les ouvrir, ni toi : imprime-la et range-la (pas sur l’ordinateur).'))}</p><p class="i3-code">${esc(key)}</p>`,
                onSubmit: () => { const el = document.createElement('div'); el.innerHTML = `<h1>🔑 ${esc(i18n('Clé de secours de la sauvegarde'))}</h1><p class="i3-code">${esc(key)}</p><p>${esc(i18n('Pour revenir à une copie : Réglages → 🖥️ Sauvegarde vers un autre ordinateur → « Revenir à une copie », puis taper cette clé.'))}</p><p>${esc(frDate(today()))}</p>`; TT()?.printNode ? TT().printNode(i18n('Clé de secours'), el, '.i3-code{font:700 20pt monospace;letter-spacing:.1em}') : window.print(); /* // secours */ return true; }});
        }
        async function push() {
            if (pushing) return; pushing = true;
            const pr = body.querySelector('[data-i3-prog]'), bar = body.querySelector('[data-i3-progi]'), txt = body.querySelector('[data-i3-progt]'), btn = body.querySelector('[data-i3-push]');
            if (pr) pr.hidden = false; if (btn) btn.disabled = true;
            try {
                for (let k = 0; k < 100000 && alive(); k++) {
                    if (txt && !k) txt.textContent = i18n('Préparation de la copie chiffrée…');
                    const r = await post('lan_push', {fresh: false});
                    const pc = r.scan ? 100 * r.scan[0] / Math.max(1, r.scan[1]) : 100 * r.sent / Math.max(1, r.size);
                    if (bar) bar.style.width = `${Math.round(pc)}%`;
                    if (txt) txt.textContent = r.scan ? i18n('Empreintes des fichiers : {a} sur {b}', {a: nf(r.scan[0]), b: nf(r.scan[1])}) : i18n('{a} sur {b}', {a: mb(r.sent), b: mb(r.size)});
                    if (r.done) { toast(i18n('✓ Copie envoyée à l’autre ordinateur.'), 'success'); if (r.changed?.length) toast(i18n('{n} fichier(s) modifié(s) pendant l’envoi : ils partiront avec la prochaine copie.', {n: r.changed.length}), 'info'); break; }
                }
            } catch (e) { toast(e.message, 'error'); }
            pushing = false; if (alive()) draw();
        }
        /** une barre de progression (largeur posée par le script : aucun style écrit dans la page) */
        function progress(box, a, n, label) {
            if (!box) return;
            if (!box.querySelector('.i3-prog')) box.innerHTML = '<div class="i3-prog"><div class="i3-progbar"><i></i></div><small></small></div>';
            box.querySelector('.i3-progbar i').style.width = `${Math.round(100 * a / Math.max(1, n))}%`; box.querySelector('.i3-prog small').textContent = label;
        }
        /* ↩ revenir à une copie */
        const rbox = () => body.querySelector('[data-i3-rcopies]');
        async function listCopies(src) {
            const box = rbox(); if (!box) return; box.innerHTML = spin();
            try {
                const r = await post('lan_restore_list', src);
                box.innerHTML = r.copies.length ? `<ul class="i3-wlist">${r.copies.map(c => copyRow(c, `<button type="button" class="button small secondary" data-i3-rpick="${esc(c.name)}" data-i3-src="${esc(src.source)}" data-i3-dev="${esc(src.device || '')}" data-i3-dir="${esc(src.dir || r.dir || '')}">↩ ${esc(i18n('Revenir à cette copie'))}</button>`)).join('')}</ul>` : notice('info', i18n('Aucune copie gardée là.'));
            } catch (e) { box.innerHTML = notice('error', e.message); }
        }
        async function chooseDir(title) {
            if (desk()) { try { const r = await window.lcnda.chooseFolder(); return r && !r.canceled && r.dir ? String(r.dir) : ''; } catch (e) { toast(e.message, 'error'); return ''; } }
            return new Promise(res => { ext.openDialog?.({eyebrow: i18n('SAUVEGARDE'), title, submitLabel: i18n('Choisir'), body: `<label class="i3-f">${esc(i18n('Chemin du dossier'))}<input name="dir" maxlength="400" spellcheck="false" autocomplete="off" placeholder="/media/CLE-USB"></label>`, onSubmit: f => { res(f.elements.dir.value.trim()); return true; }}); });
        }
        function askKey(src, name) {
            const mine = src.source === 'remote';
            ext.openDialog?.({eyebrow: i18n('SAUVEGARDE'), title: i18n('↩ Revenir à une copie'), submitLabel: i18n('Revenir à cette copie'),
                body: `<p>${esc(i18n('La copie deviendra une nouvelle généalogie : celle qui est ouverte ne change pas.'))}</p><label class="i3-f">${esc(i18n('Clé de secours'))}<input name="key" maxlength="40" spellcheck="false" autocomplete="off" placeholder="ABCD-EFGH-…"></label>${mine ? `<p class="i3-small">${esc(i18n('Laisse vide pour utiliser la clé de cet ordinateur.'))}</p>` : ''}`,
                onSubmit: async f => {
                    const key = f.elements.key.value.trim();
                    if (!key && !mine) { TT()?.fail ? TT().fail(f.elements.key, i18n('La clé de secours manque.')) : toast(i18n('La clé de secours manque.'), 'error'); return false; }
                    const r = await post('lan_restore_start', {...src, name, key});
                    restore(key, r); return true;
                }});
        }
        async function restore(key, first) {
            if (restoring) return; restoring = true;
            const box = body.querySelector('[data-i3-rprog]'); let r = first;
            const paint = x => progress(box, x.i, x.n, i18n('{a} sur {b} fichiers', {a: nf(x.i), b: nf(x.n)}));
            try {
                while (r && !r.done && alive()) { paint(r); r = await post('lan_restore_step', {key}); }
                if (r?.done && box) {
                    const list = (k, title, n) => (n ? `<details class="i3-more"${k === 'damaged' ? ' open' : ''}><summary>${esc(title)} (${nf(n)})</summary><ul class="i3-wlist">${r[k].map(p => `<li>${esc(p)}</li>`).join('')}</ul></details>` : '');
                    box.innerHTML = `${notice(r.n_missing || r.n_damaged ? 'warn' : 'success', i18n('✓ Nouvelle généalogie « {g} » : {p} personnes, {n} fichiers remis.', {g: r.gname, p: nf(r.persons), n: nf(r.restored)}))}
                        ${r.carnets_fermes ? notice('info', '🔒 ' + i18n('Tes carnets confidentiels y sont fermés : ton mot de passe de secours, ou ta feuille, les ouvrira.')) : r.sealed_unreadable ? notice('info', '🔒 ' + i18n('Éléments chiffrés sur un autre ordinateur (carnets confidentiels, coins secrets, « Préparer l’après ») : {n}. Ils sont gardés tels quels, mais ne se lisent que là-bas : leur clé n’est jamais dans une sauvegarde.', {n: nf(r.sealed_unreadable)})) : ''}
                        ${(r.notes || []).map(n => notice('info', String(n).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`))).join('')}
                        ${list('missing', i18n('Fichiers absents de la copie'), r.n_missing)}${list('damaged', i18n('Fichiers abîmés (non remis)'), r.n_damaged)}${list('skipped', i18n('Fichiers laissés de côté'), r.n_skipped)}
                        <p class="i3-acts"><button type="button" class="button" data-i3-open="${esc(r.gid)}"${r.carnets_fermes ? ' data-i3-fermes' : ''}>🌳 ${esc(i18n('Ouvrir la nouvelle généalogie'))}</button></p>`;
                }
            } catch (e) { toast(e.message, 'error'); }
            restoring = false;
        }
        async function exportUsb(start) {
            const box = rbox();
            try {
                let r = await post('lan_rx_export', start || {});
                while (!r.done && alive()) { progress(box, r.i, r.n, i18n('{a} sur {b}', {a: nf(r.i), b: nf(r.n)})); r = await post('lan_rx_export', {}); }
                if (r.done) { toast(i18n('✓ Copie écrite dans « {d} ». Sur le nouvel ordinateur : « Revenir à une copie » → « Depuis un dossier (clé USB) ».', {d: r.dest}), 'success'); await draw(); const b2 = rbox(); if (r.missing && b2) b2.innerHTML = notice('warn', i18n('Cette copie n’est pas entière. Morceaux absents de cet ordinateur : {n} sur {t}. Refais une copie depuis l’autre ordinateur, puis recommence ici.', {n: nf(r.missing), t: nf(r.n)})); }
            } catch (e) { toast(e.message, 'error'); }
        }
        body.addEventListener('submit', async e => {
            const f = e.target.closest('[data-i3-pair]'); if (!f) return; e.preventDefault();
            const h = f.elements.host.value.trim(), host = h.replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
            if (!C().lanHost(host)) return TT()?.fail ? TT().fail(f.elements.host, i18n('Seulement une adresse du réseau de la maison (192.168…, 10…, 172.16…) : jamais Internet.')) : toast(i18n('Adresse refusée.'), 'error');
            if (!/:\d{2,5}$/.test(h)) return TT()?.fail ? TT().fail(f.elements.host, i18n('Le numéro après les deux-points (le port) manque.')) : null;
            try { await post('lan_pair_start', {host: h, invite: f.elements.invite.value.trim()}); draw(); } catch (err) { toast(err.message, 'error'); }
        });
        body.addEventListener('change', async e => {
            if (e.target.name === 'i3-keep') { try { await post('lan_settings', {keep: Number(e.target.value)}); toast(i18n('✓ Gardé')); } catch (err) { toast(err.message, 'error'); } }
            if (e.target.name === 'i3-scope') { const prev = last?.send?.scope; try { await post('lan_settings', {scope: e.target.value}); draw(); undo(i18n('Contenu de la copie changé.'), async () => { await post('lan_settings', {scope: prev}); draw(); }); } catch (err) { toast(err.message, 'error'); } }
            if (e.target.name === 'i3-quota') { const prev = last?.receive?.quota_gb; try { await post('lan_receiver', {quota_gb: Number(e.target.value)}); draw(); undo(i18n('Place changée.'), async () => { await post('lan_receiver', {quota_gb: prev}); draw(); }); } catch (err) { toast(err.message, 'error'); } }
            if (e.target.name === 'i3-rx') { try { const r = await post('lan_receiver', {on: e.target.value === 'on'}); draw(); undo(e.target.value === 'on' ? i18n('Réception des sauvegardes allumée.') : i18n('Réception des sauvegardes coupée.'), async () => { await post('lan_receiver', {on: !!r.prev?.on}); draw(); }); } catch (err) { toast(err.message, 'error'); } }
        });
        body.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-i3-push]')) return push();
            if (b.matches('[data-i3-key]')) { try { const r = await post('lan_key'); showKey(r.key); } catch (err) { toast(err.message, 'error'); } return; }
            if (b.matches('[data-i3-forget]')) { try { const r = await post('lan_forget'); draw(); if (r.prev) undo(i18n('Ordinateur oublié.'), async () => { await post('lan_unforget'); draw(); }); } catch (err) { toast(err.message, 'error'); } return; }
            if (b.matches('[data-i3-rlist]')) return listCopies({source: 'remote'});
            if (b.matches('[data-i3-rfolder]')) { const dir = await chooseDir(i18n('📁 Depuis un dossier (clé USB)…')); if (dir) listCopies({source: 'folder', dir}); return; }
            if (b.matches('[data-i3-rpick]')) { const src = {source: b.dataset.i3Src}; if (b.dataset.i3Dev) src.device = b.dataset.i3Dev; if (b.dataset.i3Dir) src.dir = b.dataset.i3Dir; return askKey(src, b.dataset.i3Rpick); }
            if (b.matches('[data-i3-rgo]')) {
                ext.openDialog?.({eyebrow: i18n('SAUVEGARDE'), title: i18n('↩ Revenir à une copie'), submitLabel: i18n('Continuer'), body: `<label class="i3-f">${esc(i18n('Clé de secours'))}<input name="key" maxlength="40" spellcheck="false" autocomplete="off"></label>`, onSubmit: f => { restore(f.elements.key.value.trim(), {done: false, i: last?.restore?.i || 0, n: last?.restore?.n || 0}); return true; }});
                return;
            }
            if (b.matches('[data-i3-rstop]')) { try { await post('lan_restore_cancel'); draw(); } catch (err) { toast(err.message, 'error'); } return; }
            if (b.matches('[data-i3-usb]')) { const dir = await chooseDir(i18n('💾 Copier sur une clé USB')); if (dir) exportUsb({start: true, device: b.dataset.i3Dev, name: b.dataset.i3Usb, dir}); return; }
            if (b.matches('[data-i3-xgo]')) return exportUsb(null);
            if (b.matches('[data-i3-open]')) {
                if (b.matches('[data-i3-fermes]')) ext.carnetsSecours?.apresImport({carnets_fermes: true});
                const id = b.dataset.i3Open; if (ext.switchGenealogy) return ext.switchGenealogy(id);
                try { await window.LCNDA_SETTINGS_DETACH?.(); await A().api('genealogy_switch', {}, {method: 'POST', body: {id}}); location.href = location.pathname; } catch (err) { toast(err.message, 'error'); }
            }
        });
        draw();
    };

    I3.ready = !!I3.views['guide-matricule'] && !!I3.settings;
})();
