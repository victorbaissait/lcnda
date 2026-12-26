/**
 * ✨ Trésors — lot 27 (4/4), avec les aides de heritage-tresors-lot27c.js (ext.L27b) et ce que lit lib/tresors_lot27b.php (tresor27b).
 * Ici : 🧶 La chaîne des savoir-faire (qui a appris quoi à qui, gardé dans la base, ↶ Annuler, dessiné comme un arbre), 🪦 Le carnet de
 * visite au cimetière (les sépultures déjà notées, « fleuri le… », la photo à prendre ; ↶ Annuler), 🩺 L'arbre des antécédents de santé
 * (les ancêtres disparus seulement, à montrer à son médecin ; jamais en consultation ni pour un invité, et seulement quand « 🩺 Santé de
 * la famille » est montrée dans les Réglages), 🕰 « Qui était là ? » (un grand moment de l'Histoire, ou une date libre), 🔍 Le jeu des
 * objets mystère (la photo d'un objet en très gros plan qui se dézoome), 🏃 Le relais des générations (jeu d'équipe, chrono, score).
 * Règles : comme le lot (H.safe dans ce qui s'imprime ou s'exporte, H.play dans les jeux ; consultation : lecture seule ; réglages sous
 * « genealogie-tresors-lot27 »).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Y = ext.L27b, A = () => window.LCNDA_APP;
    if (!X || !Y) return;
    const {i18n, esc, N} = Y;
    const shuffle = (arr, rnd = Math.random) => arr.map(v => [rnd(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
    const undoToast = (msg, undo) => { if (A().undoToast) A().undoToast(msg, {undo}); else A().toast(msg); };

    /* ═════════ 🧶 18. La chaîne des savoir-faire ═════════ */
    const SAVOIRS = [N('le tricot'), N('la pêche'), N('la cuisine'), N('la menuiserie'), N('la couture'), N('le jardinage'), N('la broderie'), N('le chant'), N('la vannerie'), N('les confitures'), N('la mécanique'), N('le crochet')];
    /** les maillons d'un savoir-faire rangés par étages (le maître tout en haut) → [[clé…]…] */
    Y.levels = rows => { const keys = new Set(), parents = new Map(); rows.forEach(r => { keys.add(r.a); keys.add(r.b); if (!parents.has(r.b)) parents.set(r.b, []); parents.get(r.b).push(r.a); });
        const depth = new Map(), d = (k, seen = new Set()) => { if (depth.has(k)) return depth.get(k); if (seen.has(k)) return 0; seen.add(k); const v = Math.max(-1, ...(parents.get(k) || []).map(p => d(p, seen))) + 1; depth.set(k, v); return v; };
        keys.forEach(k => d(k)); const out = []; depth.forEach((v, k) => { (out[v] = out[v] || []).push(k); }); return out.filter(Boolean); };
    Y.skillSvg = (skill, rows, label, ink) => { const x = H().x, lv = Y.levels(rows), W = 297, bw = 56, bh = 13, pos = new Map(), gap = Math.min(30, 160 / Math.max(1, lv.length));
        lv.forEach((l, i) => l.forEach((k, j) => pos.set(k, {x: (W / (l.length + 1)) * (j + 1), y: 28 + i * gap}))); let s = `<text x="148.5" y="16" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(i18n('Qui a appris {skill} à qui', {skill}))}</text>`;
        rows.forEach(r => { const a = pos.get(r.a), b = pos.get(r.b); if (!a || !b) return; s += `<path d="M${H().r(a.x)},${H().r(a.y + bh)} C${H().r(a.x)},${H().r(a.y + bh + 8)} ${H().r(b.x)},${H().r(b.y - 8)} ${H().r(b.x)},${H().r(b.y)}" fill="none" stroke="${ink}" stroke-width="0.6"/><path d="M${H().r(b.x - 2)},${H().r(b.y - 3)} L${H().r(b.x)},${H().r(b.y)} L${H().r(b.x + 2)},${H().r(b.y - 3)}" fill="none" stroke="${ink}" stroke-width="0.6"/>`; });
        pos.forEach((o, k) => { const t = label(k); s += `<rect x="${H().r(o.x - bw / 2)}" y="${H().r(o.y)}" width="${bw}" height="${bh}" fill="#fff" stroke="${ink}" stroke-width="0.6"/><text x="${H().r(o.x)}" y="${H().r(o.y + 5.6)}" text-anchor="middle" font-size="3.2" font-weight="700">${x(H().wrap(t[0], 32)[0])}</text><text x="${H().r(o.x)}" y="${H().r(o.y + 10)}" text-anchor="middle" font-size="2.6" fill="#555">${x(t[1] || '')}</text>`; });
        return H().a4(s, true); };
    async function renderSkills(host, T) {
        Y.css(); H().injectCss(); host.classList.add('h-l24'); const tr = await T.tree(), ro = X.ro(), P = window.LCNDA_PICKER; let rows = [];
        const load = async () => { rows = (await Y.get(T, 'skills')).rows || []; draw(); };
        const key = (id, txt) => (id ? `p${id}` : `t${H().fold(txt)}`);
        /** le nom à l'écran ; print : ce qui s'imprime (une fiche vivante ou un nom tapé n'y est pas nommé) */
        const label = (r, side, print) => { const id = r[side + '_id'], p = id ? tr.byId.get(id) : null; if (p && H().safe(p)) return [T.name(p), T.life(p)]; if (print) return [i18n('une personne de la famille'), '']; return [p ? T.name(p) : r[side + '_text'] || '?', ''];};
        const edges = (list, print) => { const lab = new Map(); const e = list.map(r => { const a = key(r.from_id, r.from_text), b = key(r.to_id, r.to_text); lab.set(a, label(r, 'from', print)); lab.set(b, label(r, 'to', print)); return {a, b, r}; }); return {e, lab}; };
        const skills = () => [...new Map(rows.map(r => [H().fold(r.skill), r.skill])).values()].sort((a, b) => a.localeCompare(b, 'fr'));
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Qui a appris quoi à qui : le tricot de la grand-mère, la pêche du grand-père, la menuiserie de l’oncle… Chaque maillon s’ajoute ici, et la chaîne se dessine comme un arbre. Les personnes d’aujourd’hui ne sont pas nommées sur ce qui s’imprime.'))}</p>
            ${ro ? '' : `<form class="h-l21-panel h-tr-noprint" data-sk-form data-lc-nosubmit><div class="h-l26-row"><label>${esc(i18n('Le savoir-faire'))}<input name="skill" maxlength="80" list="l27b-savoirs" autocomplete="off" required></label><datalist id="l27b-savoirs">${SAVOIRS.map(s => `<option value="${esc(i18n(s))}">`).join('')}</datalist>
                <div style="min-width:min(100%,240px)"><span class="pk-lab">${esc(i18n('Qui l’a appris (une fiche, ou un nom)'))}</span>${P ? P.pickerField({name: 'from', kind: 'person', allowFree: true}) : '<input name="from">'}</div>
                <div style="min-width:min(100%,240px)"><span class="pk-lab">${esc(i18n('À qui (une fiche, ou un nom)'))}</span>${P ? P.pickerField({name: 'to', kind: 'person', allowFree: true}) : '<input name="to">'}</div>
                <label>${esc(i18n('Vers l’année'))}<input type="number" name="year" min="1000" max="2100" style="width:6em"></label><label style="flex:1 1 220px">${esc(i18n('Un souvenir'))}<input name="note" maxlength="300"></label></div>
                <button type="submit" class="button" data-sk-add>${esc(i18n('＋ Ajouter ce maillon'))}</button></form>`}
            <form class="h-l26-row h-tr-noprint" data-sk-pf data-lc-nosubmit><label>${esc(i18n('Le savoir-faire à dessiner'))}<select data-sk-which></select></label>${Y.colorSlot('ink', i18n('La couleur'), '#2d6a4f')}</form>
            <div data-sk-out></div>`;
        const pf = host.querySelector('[data-sk-pf]'); Y.setup(pf, 'savoir-faire'); const ink = () => Y.color(pf, 'ink', '#2d6a4f');
        const draw = () => { const sel = host.querySelector('[data-sk-which]'), cur = sel.value || Y.pref('savoir-faire').which || '', list = skills();
            sel.innerHTML = list.map(s => `<option value="${esc(H().fold(s))}">${esc(s)}</option>`).join(''); if (list.some(s => H().fold(s) === cur)) sel.value = cur;
            const out = host.querySelector('[data-sk-out]'); if (!rows.length) { out.innerHTML = T.empty(i18n('Aucun maillon pour l’instant : ajoute le premier.'), {icon: '🧶'}); return; }
            const one = rows.filter(r => H().fold(r.skill) === sel.value), {e, lab} = edges(one, false);
            out.innerHTML = `<div class="h-l26-svg" data-sk-svg>${Y.skillSvg(one[0]?.skill || '', e, k => lab.get(k), ink())}</div>
                <ul class="h-l26-chain" data-sk-list>${rows.map(r => `<li data-sk="${r.id}"><b>${esc(r.skill)}</b> : ${esc(label(r, 'from')[0])} → ${esc(label(r, 'to')[0])}${r.year ? ` · ${r.year}` : ''}${r.note ? ` <span class="h-l26-muted">— ${esc(r.note)}</span>` : ''}${ro ? '' : ` <button type="button" class="button small secondary" data-sk-del>${esc(i18n('✕ Retirer'))}</button>`}</li>`).join('')}</ul>`; };
        host.querySelector('[data-sk-which]').addEventListener('change', e => { Y.setPref('savoir-faire', {...Y.pref('savoir-faire'), which: e.target.value}); draw(); });
        pf.addEventListener('change', e => { if (!e.target.matches('[data-sk-which]')) draw(); });
        const form = host.querySelector('[data-sk-form]');
        if (form) form.addEventListener('submit', async () => { const f = form.elements, v = n => { const raw = String(f[n]?.value || ''); return /^\d+$/.test(raw) ? {id: Number(raw), text: ''} : {id: 0, text: raw.replace(/^txt:/, '').trim()}; };
            const a = v('from'), b = v('to'), skill = f.skill.value.trim();
            if (!skill) return T.fail(f.skill, i18n('Écris le savoir-faire.')); if (!a.id && !a.text) return T.toast(i18n('Choisis qui l’a appris.'), 'error'); if (!b.id && !b.text) return T.toast(i18n('Choisis à qui.'), 'error');
            try { await Y.write(T, {op: 'skill_save', row: {skill, from_id: a.id, from_text: a.text, to_id: b.id, to_text: b.text, year: f.year.value, note: f.note.value.trim()}});
                Y.setPref('savoir-faire', {...Y.pref('savoir-faire'), which: H().fold(skill)}); host.querySelector('[data-sk-which]').value = H().fold(skill); f.note.value = ''; T.toast(i18n('Enregistré.'), 'success'); await load(); } catch (err) { T.toast(err.message || String(err), 'error'); } });
        host.querySelector('[data-sk-out]').addEventListener('click', async e => { const li = e.target.closest('[data-sk]'); if (!li || !e.target.closest('[data-sk-del]')) return; const r = rows.find(x => x.id === Number(li.dataset.sk));
            try { const res = await Y.write(T, {op: 'delete', id: r.id}); await load(); undoToast(i18n('« {title} » retiré.', {title: r.skill}), async () => { await Y.write(T, {op: 'restore', undo: res.undo}); await load(); }); } catch (err) { T.toast(err.message || String(err), 'error'); } });
        const pages = () => skills().map(s => { const {e, lab} = edges(rows.filter(r => H().fold(r.skill) === H().fold(s)), true); return Y.skillSvg(s, e, k => lab.get(k), ink()); });
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Une page par savoir-faire (aperçu, ⤓ PDF)'), run: () => { const p = pages(); if (p.length) H().print(i18n('La chaîne des savoir-faire'), p, true); else T.toast(i18n('Rien à imprimer pour l’instant.')); }},
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'savoir-faire.csv', media: false, make: async () => X.csv([[i18n('Le savoir-faire'), i18n('Qui l’a appris'), i18n('À qui'), i18n('Vers l’année')], ...rows.map(r => [r.skill, label(r, 'from', true)[0], label(r, 'to', true)[0], r.year || ''])])}]});
        await load();
    }
    F.push({key: 'savoir-faire', group: 'memoire', icon: '🧶', title: 'La chaîne des savoir-faire', desc: 'Qui a appris quoi à qui : le tricot, la pêche, la cuisine, la menuiserie… chaque maillon ajouté, et la chaîne dessinée comme un arbre.', render: renderSkills});
    ext.tresorRelated['savoir-faire'] = [[i18n('🌳 L’arbre des talents'), () => ext.tresors.open('arbre-talents')]];

    /* ═════════ 🪦 21. Le carnet de visite au cimetière ═════════ */
    const STATE = {bon: N('en bon état'), moyen: N('état moyen'), mauvais: N('en mauvais état'), a_restaurer: N('à restaurer'), disparu: N('disparue'), inconnu: N('état inconnu')};
    /** les sépultures connues : celles du module Cimetière, puis les inhumations notées (événement « Inhumation » avec un lieu) */
    Y.graves = (T, tr, rows) => { const out = [], inGrave = new Set();
        rows.forEach(g => { const who = g.persons.map(id => tr.byId.get(id)).filter(H().safe); if (!who.length) return; who.forEach(p => inGrave.add(p.id));
            out.push({key: `g${g.id}`, who, where: [g.cemetery, g.city].filter(Boolean).join(' — '), plan: g.plan, state: i18n(STATE[g.state] || STATE.inconnu), photo: g.photo, exists: g.exists}); });
        tr.events.filter(e => e.tag === 'BURI' && e.p && e.place).forEach(e => { const p = tr.byId.get(e.p); if (!H().safe(p) || inGrave.has(p.id)) return; inGrave.add(p.id);
            out.push({key: `b${p.id}`, who: [p], where: [e.what, T.place(tr, e.place)].filter(Boolean).join(' — '), plan: '', state: '', photo: '', exists: true, y: e.y}); });
        return out; };
    async function renderGraves(host, T) {
        Y.css(); H().injectCss(); host.classList.add('h-l24'); const ro = X.ro();
        const [tr, g] = await Promise.all([T.tree(), Y.get(T, 'graves')]), list = Y.graves(T, tr, g.rows || []); let visits = new Map();
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucune sépulture connue pour un ancêtre disparu.'), {icon: '🪦', hint: i18n('Note les tombes dans le module Cimetière, ou ajoute une inhumation avec son lieu sur la fiche.')}); return; }
        const load = async () => { visits = new Map(((ro ? {} : await Y.get(T, 'visits')).rows || []).map(v => [v.grave_key, v])); draw(); };
        const STEP = 60; let shown = STEP; // un très grand arbre a des milliers de tombes : la suite à la demande (le carnet à imprimer et le tableau les ont toutes)
        const draw = () => { const left = list.length - shown, more = host.querySelector('[data-tr-suite]'); more.hidden = left <= 0; more.textContent = i18n('Montrer la suite ({n})', {n: String(Math.max(0, left))});
            host.querySelector('[data-gv-list]').innerHTML = list.slice(0, shown).map(o => { const v = visits.get(o.key) || {};
            return `<article class="h-l26-card" data-gv="${o.key}"><h4>${esc(o.who.map(p => T.name(p)).join(', '))}</h4><p class="h-l26-muted">${esc(o.who.map(p => T.life(p)).join(' · '))}</p>
                <p>📍 ${esc(o.where || i18n('lieu à préciser'))}${o.plan ? ` · ${esc(i18n('emplacement {ref}', {ref: o.plan}))}` : ''}${o.state ? ` · ${esc(o.state)}` : ''}</p>
                ${o.photo ? `<img src="${esc(o.photo)}" alt="" loading="lazy" style="max-width:100%;max-height:140px;border:2px solid var(--ink,#111)">` : `<p class="h-l26-muted">${esc(i18n('📷 Pas encore de photo de la tombe'))}</p>`}
                ${ro ? '' : `<div class="h-l26-row h-tr-noprint" style="margin:8px 0 0"><label class="checkbox-line"><input type="checkbox" data-gv-photo ${v.photo ? 'checked' : ''}> ${esc(i18n('Photo prise'))}</label>
                    <label>${esc(i18n('Fleuri le'))}<input type="date" data-gv-date value="${esc(v.flowered || '')}"></label><label style="flex:1 1 180px">${esc(i18n('Une note'))}<input data-gv-note maxlength="300" value="${esc(v.note || '')}"></label>
                    ${v.id ? `<button type="button" class="button small secondary" data-gv-clear>${esc(i18n('✕ Effacer la visite'))}</button>` : ''}</div>`}
                ${!ro && v.flowered ? `<p data-gv-done>🌷 ${esc(i18n('Fleuri le {date}', {date: T.dateFr(v.flowered)}))}</p>` : ''}</article>`; }).join(''); };
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les sépultures connues de la famille, à emporter le jour de la visite : le cimetière, l’emplacement, l’état de la tombe, la photo qui manque. Note quand tu l’as fleurie : c’est gardé.'))}</p><div class="h-l26-cards" data-gv-list></div><p class="h-tr-noprint"><button type="button" class="button secondary" data-tr-suite hidden></button></p>`;
        const suite = host.querySelector('[data-tr-suite]'); suite.addEventListener('click', () => { shown += STEP; draw(); }); suite.addEventListener('tr:suite', () => { shown = list.length; draw(); });
        const save = async art => { const k = art.dataset.gv, v = visits.get(k) || {};
            try { await Y.write(T, {op: 'visit_save', row: {id: v.id || 0, grave_key: k, flowered: art.querySelector('[data-gv-date]').value, photo: art.querySelector('[data-gv-photo]').checked, note: art.querySelector('[data-gv-note]').value.trim()}}); await load(); T.toast(i18n('Enregistré.'), 'success'); } catch (err) { T.toast(err.message || String(err), 'error'); } };
        const L = host.querySelector('[data-gv-list]');
        L.addEventListener('change', e => { const art = e.target.closest('[data-gv]'); if (art && e.target.matches('[data-gv-date],[data-gv-photo],[data-gv-note]')) save(art); });
        L.addEventListener('click', async e => { const art = e.target.closest('[data-gv]'); if (!art || !e.target.closest('[data-gv-clear]')) return; const v = visits.get(art.dataset.gv); if (!v) return;
            try { const r = await Y.write(T, {op: 'delete', id: v.id}); await load(); undoToast(i18n('Visite effacée.'), async () => { await Y.write(T, {op: 'restore', undo: r.undo}); await load(); }); } catch (err) { T.toast(err.message || String(err), 'error'); } });
        const pages = () => { const x = H().x, out = []; for (let i = 0; i < list.length; i += 6) { let s = `<text x="105" y="18" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('Le carnet de visite au cimetière'))}</text>`;
            list.slice(i, i + 6).forEach((o, k) => { const y = 28 + k * 44; s += `<rect x="14" y="${y}" width="182" height="40" fill="#fff" stroke="#111" stroke-width="0.5"/><text x="18" y="${y + 7}" font-size="4.4" font-weight="700">${x(H().wrap(o.who.map(p => `${T.name(p)} (${T.life(p)})`).join(', '), 80)[0])}</text>`;
                s += `<text x="18" y="${y + 13}" font-size="3.4">${x(H().wrap(`${o.where || ''}${o.plan ? ' · ' + i18n('emplacement {ref}', {ref: o.plan}) : ''}${o.state ? ' · ' + o.state : ''}`, 100)[0])}</text>`;
                s += `<rect x="18" y="${y + 18}" width="3.4" height="3.4" fill="none" stroke="#111" stroke-width="0.4"/><text x="23" y="${y + 21}" font-size="3.4">${x(o.photo ? i18n('Photo déjà prise') : i18n('Photo à prendre'))}</text><text x="18" y="${y + 29}" font-size="3.4">${x(i18n('Fleuri le : ________________'))}</text><text x="18" y="${y + 36}" font-size="3.4">${x(i18n('État de la tombe : ________________'))}</text>`; });
            out.push(H().a4(s)); } return out; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Le carnet à emporter (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Le carnet de visite au cimetière'), pages())},
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'carnet-cimetiere.csv', media: false, make: async () => X.csv([[i18n('Qui'), i18n('Où'), SENS('Emplacement', 'plot'), i18n('État'), ...(ro ? [] : [i18n('Fleuri le')])], ...list.map(o => [o.who.map(p => T.name(p)).join(', '), o.where, o.plan, o.state, ...(ro ? [] : [visits.get(o.key)?.flowered || ''])])])}]});
        await load();
    }
    F.push({key: 'carnet-cimetiere', group: 'lieux', icon: '🪦', title: 'Le carnet de visite au cimetière', desc: 'Les sépultures connues de la famille : le cimetière, l’emplacement, l’état, la photo à prendre, et la date où tu l’as fleurie.', render: renderGraves});
    ext.tresorRelated['carnet-cimetiere'] = [[i18n('🪦 Le monument aux morts de la famille'), () => ext.tresors.open('monument-famille')]];

    /* ═════════ 🩺 22. L'arbre des antécédents de santé ═════════ */
    async function renderHealth(host, T) {
        Y.css(); H().injectCss(); host.classList.add('h-l24');
        if (Y.kiosk()) { host.innerHTML = T.empty(i18n('La santé de la famille reste privée : elle ne se montre pas en consultation ni à un invité.'), {icon: '🩺'}); return; }
        const [tr, d] = await Promise.all([T.tree(), T.api('sante', {op: 'list'}).catch(() => ({}))]);
        if (!d.visible) { host.innerHTML = T.empty(i18n('« 🩺 Santé de la famille » est cachée : montre-la d’abord dans Réglages → Données.'), {icon: '🩺'}); return; }
        const st = T.start(tr), byP = new Map(); (d.rows || []).forEach(r => { const p = tr.byId.get(r.person_id); if (!p || !H().safe(p) || p.living) return; if (!byP.has(p.id)) byP.set(p.id, []); if (!byP.get(p.id).some(x => H().fold(x.label) === H().fold(r.label))) byP.get(p.id).push(r); });
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🩺'}); return; }
        const pg = Y.page(host, T, {key: 'sante-ancetres', intro: `<p class="h-l21-warn">${esc(i18n('⚠ À lire avec prudence : ce sont des souvenirs et des actes anciens, pas un diagnostic. Les causes de décès d’autrefois ne correspondent pas toujours aux maladies d’aujourd’hui. Montre cette page à ton médecin : lui seul peut dire ce qui compte pour toi.'))}</p>
            <p class="h-l21-note">${esc(i18n('Les maladies et causes de décès notées chez les ancêtres disparus (rien sur les vivants). Cette page ne part nulle part : elle s’imprime seulement.'))}</p>`,
            controls: `<label>${esc(i18n('Les ancêtres de'))}<select name="who"><option value="">${esc(i18n('La personne de départ'))}</option>${H().personOptions(T, tr.people.filter(H().safe).filter(p => p.id !== st.id), 0)}</select></label>
                <label>${esc(i18n('Générations'))}<input type="number" name="g" min="2" max="8" value="4" style="width:5em"></label>`,
            draw: form => { const root = tr.byId.get(Number(form.elements.who.value)) || st, gens = Math.max(2, Math.min(8, Number(form.elements.g.value) || 4));
                const list = X.tree(T, tr, root, gens).filter(a => a.gen > 0 && H().safe(a.p) && byP.has(a.p.id)).sort((a, b) => a.sosa - b.sosa).map(a => ({...a, rel: Y.rel(a.sosa, a.p.gender === 'female'), rs: byP.get(a.p.id)}));
                const html = list.length ? `<table class="h-l21-table" data-hl-table><thead><tr><th>${esc(i18n('Lien'))}</th><th>${esc(i18n('Ancêtre'))}</th><th>${esc(i18n('Ce qui est noté'))}</th></tr></thead><tbody>${list.map(o => `<tr><td>${esc(o.rel)}</td><td>${esc(T.name(o.p))}<br><span class="h-l26-muted">${esc(T.life(o.p))}${o.p.by && o.p.dy ? ' · ' + esc(i18n('{n} ans', {n: String(o.p.dy - o.p.by)})) : ''}</span></td><td>${o.rs.map(r => `${esc(r.label)}${r.year ? ` (${r.year})` : ''}${r.origin === 'acte' ? ` <span class="h-l26-muted">${esc(i18n('d’après l’acte'))}</span>` : ''}`).join('<br>')}</td></tr>`).join('')}</tbody></table>`
                    : T.empty(i18n('Rien de noté pour les ancêtres de cette personne.'), {icon: '🩺', hint: i18n('Les causes de décès se notent sur l’événement « Décès » ; les maladies dans 🩺 Santé de la famille.')});
                return {html, list, root}; }});
        const pages = () => { const r = pg.last; if (!r?.list?.length) return []; return Y.textPages(i18n('Antécédents familiaux à montrer à mon médecin'), [
            {t: 'src', s: i18n('⚠ À lire avec prudence : ce sont des souvenirs et des actes anciens, pas un diagnostic. Les causes de décès d’autrefois ne correspondent pas toujours aux maladies d’aujourd’hui. Montre cette page à ton médecin : lui seul peut dire ce qui compte pour toi.')},
            ...r.list.flatMap(o => [{t: 'q', s: `${o.rel} — ${T.name(o.p)} (${T.life(o.p)})`}, {t: 'a', s: o.rs.map(x => `${x.label}${x.year ? ` (${x.year})` : ''}`).join(' ; ')}])], {sub: i18n('Pour : ______________________ · le ____ / ____ / ________')}); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('La page pour le médecin (aperçu, ⤓ PDF)'), run: () => { const p = pages(); if (p.length) H().print(i18n('Antécédents familiaux'), p); else T.toast(i18n('Rien à imprimer pour l’instant.')); }}});
    }
    F.push({key: 'sante-ancetres', group: 'decouvrir', icon: '🩺', title: 'L’arbre des antécédents de santé', desc: 'Les maladies et causes de décès notées chez les ancêtres disparus, rangées par lien de parenté : une page à montrer à son médecin, avec prudence.', render: renderHealth});

    /* ═════════ 🕰 23. « Qui était là ? » ═════════ */
    const MOMENTS = [['1889-03-31', N('L’inauguration de la tour Eiffel')], ['1895-12-28', N('La première séance de cinéma')], ['1900-01-01', N('Le 1er janvier 1900')], ['1903-12-17', N('Le premier vol d’un avion à moteur')],
        ['1918-11-11', N('L’armistice de 1918')], ['1927-05-21', N('La première traversée de l’Atlantique en avion sans escale')], ['1945-05-08', N('La fin de la guerre en Europe')], ['1969-07-21', N('Le premier pas sur la Lune')],
        ['1999-08-11', N('La dernière éclipse totale de soleil vue en France au XXe siècle')], ['2000-01-01', N('Le passage à l’an 2000')]];
    /** les ancêtres disparus (montrables) vivants à une date, avec leur âge */
    Y.aliveAt = (T, tr, iso) => { const y = Number(iso.slice(0, 4)), t = iso; return tr.people.filter(H().safe).filter(p => { if (!p.by) return false; const born = p.bd ? p.bd <= t : p.by < y; if (!born) return false;
        if (p.dd) return p.dd >= t; if (p.dy) return p.dy > y; return false; }).map(p => ({p, age: T.ageAt(p, iso, y)})).sort((a, b) => b.age - a.age); };
    async function renderWhoThere(host, T) {
        Y.css(); const tr = await T.tree();
        if (!tr.people.some(p => H().safe(p) && p.by && p.dy)) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu avec ses dates.'), {icon: '🕰'}); return; }
        const pg = Y.page(host, T, {key: 'qui-etait-la', intro: `<p class="h-l21-note">${esc(i18n('Choisis un grand moment de l’Histoire, ou une date à toi : voici les ancêtres qui étaient vivants ce jour-là, et l’âge qu’ils avaient.'))}</p>`,
            controls: `<label>${esc(i18n('Le moment'))}<select name="m">${MOMENTS.map(([d, l]) => `<option value="${d}">${esc(i18n(l))} (${d.slice(0, 4)})</option>`).join('')}<option value="free">${esc(i18n('Une autre date…'))}</option></select></label>
                <label>${esc(i18n('La date'))}<input type="date" name="d" min="1000-01-01" max="2100-12-31"></label>`,
            draw: form => { const m = form.elements.m.value, iso = m === 'free' ? form.elements.d.value : m; if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return {html: T.empty(i18n('Choisis une date.'), {icon: '🕰'})};
                const lab = m === 'free' ? T.dateFr(iso) : i18n(MOMENTS.find(x => x[0] === m)[1]), list = Y.aliveAt(T, tr, iso);
                return {iso, lab, list, html: `<h3 data-wt-title>${esc(lab)} · ${esc(T.dateFr(iso))}</h3><p class="h-l24-big" data-wt-n>${esc(list.length ? i18n('{n} ancêtres étaient là', {n: String(list.length)}) : i18n('Aucun ancêtre connu n’était en vie ce jour-là.'))}</p>
                    <div class="h-l26-cards" data-wt-list>${list.map(o => `<article class="h-l26-card"><h4>${esc(T.name(o.p))}</h4><p class="h-l26-big">${esc(o.age === 0 ? i18n('bébé') : i18n('{n} ans', {n: String(o.age)}))}</p><p class="h-l26-muted">${esc(T.life(o.p))}${o.p.bplace ? ' · ' + esc(T.place(tr, o.p.bplace)) : ''}${o.p.occ ? ' · ' + esc(o.p.occ) : ''}</p></article>`).join('')}</div>`}; }});
        const blocks = () => { const r = pg.last; if (!r?.list) return []; return [{t: 'h', s: `${r.lab} · ${T.dateFr(r.iso)}`}, {t: 'p', s: r.list.length ? i18n('{n} ancêtres étaient là', {n: String(r.list.length)}) : i18n('Aucun ancêtre connu n’était en vie ce jour-là.')}, ...r.list.map(o => ({t: 'a', s: `${T.name(o.p)} — ${o.age === 0 ? i18n('bébé') : i18n('{n} ans', {n: String(o.age)})} (${T.life(o.p)})`}))]; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => H().print(i18n('Qui était là ?'), Y.textPages(i18n('Qui était là ?'), blocks()))},
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'qui-etait-la.csv', media: false, make: async () => X.csv([[i18n('Nom'), i18n('Âge'), i18n('Dates')], ...(pg.last?.list || []).map(o => [T.name(o.p), o.age, T.life(o.p)])])}]});
    }
    F.push({key: 'qui-etait-la', group: 'decouvrir', icon: '🕰', title: '« Qui était là ? »', desc: 'Un grand moment de l’Histoire (1900, l’armistice, le premier pas sur la Lune, l’an 2000…) ou une date à toi : quels ancêtres étaient vivants, et à quel âge.', render: renderWhoThere});
    ext.tresorRelated['qui-etait-la'] = [[i18n('📅 Ce jour-là'), () => ext.tresors.open('ce-jour-la')]];

    /* ═════════ 🔍 24. Le jeu des objets mystère ═════════ */
    async function renderMystery(host, T) {
        Y.css(); H().injectCss(); host.classList.add('h-l24');
        const [tr, d] = await Promise.all([T.tree(), Y.get(T, 'mystery')]), objs = (d.rows || []).map(o => ({...o, who: o.owners.map(id => tr.byId.get(id)).filter(H().play)}));
        if (objs.length < 2) { host.innerHTML = T.empty(i18n('Il faut au moins deux objets de famille avec une photo.'), {icon: '🔍', hint: i18n('Ajoute des photos aux objets dans 🏺 L’inventaire des objets de famille.')}); return; }
        const pref = Y.pref('objets-mystere'), people = tr.people.filter(H().play); let deck = [], i = 0, score = 0, t0 = 0, raf = 0, phase = '';
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Une photo d’objet de famille en très gros plan, qui se dézoome petit à petit : devine ce que c’est, puis à qui il a appartenu. Plus tu trouves vite, plus tu gagnes de points.'))}</p>
            <div class="h-l26-row h-tr-noprint"><div><span class="pk-lab">${esc(i18n('Le dézoom dure'))}</span>${H().seg('dur', [['10', i18n('10 s')], ['20', i18n('20 s')], ['30', i18n('30 s')]], pref.dur || '20')}</div><button type="button" class="button" data-om-start>${esc(i18n('▶ Nouvelle partie'))}</button><span class="h-l24-big" data-om-score></span></div>
            <div data-om-play></div>`;
        const segEl = host.querySelector('[data-seg="dur"]'); segEl.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; segEl.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); Y.setPref('objets-mystere', {dur: b.dataset.v}); });
        const dur = () => Number(H().segVal(host, 'dur')) || 20, play = host.querySelector('[data-om-play]');
        const stop = () => { cancelAnimationFrame(raf); raf = 0; };
        const zoom = img => { const z = 9, fx = img.dataset.fx, fy = img.dataset.fy; img.style.transformOrigin = `${fx}% ${fy}%`; const tick = () => { const k = Math.min(1, (performance.now() - t0) / (dur() * 1000)); img.style.transform = `scale(${(z - (z - 1) * k).toFixed(3)})`; if (k < 1 && phase === 'what') raf = requestAnimationFrame(tick); }; tick(); };
        const showScore = () => { host.querySelector('[data-om-score]').textContent = i18n('{n} points', {n: String(score)}); };
        const turn = () => { stop(); const o = deck[i]; if (!o) { phase = 'end'; play.innerHTML = `<p class="h-l24-big" data-om-end>${esc(i18n('Bravo ! {n} points sur {m} objets.', {n: String(score), m: String(deck.length)}))}</p>`; return; }
            phase = 'what'; const rnd = T.rng(o.object_id * 7 + i), choices = shuffle([o, ...shuffle(objs.filter(x => x !== o && H().fold(x.title) !== H().fold(o.title)), rnd).slice(0, 3)], rnd);
            play.innerHTML = `<p class="h-l26-muted">${esc(i18n('Objet {n} sur {m}', {n: String(i + 1), m: String(deck.length)}))}</p><div class="h-l27b-stage" data-om-stage><img src="${esc(o.src)}" alt="" data-fx="${Math.round(25 + rnd() * 50)}" data-fy="${Math.round(25 + rnd() * 50)}"></div>
                <p class="h-l27b-q">${esc(i18n('Quel est cet objet ?'))}</p><div class="h-l27b-choices" data-om-what>${choices.map(c => `<button type="button" class="button secondary" data-om-c="${c.object_id}">${esc(c.title)}</button>`).join('')}</div><div data-om-who></div>`;
            t0 = performance.now(); zoom(play.querySelector('[data-om-stage] img')); };
        const owner = o => { phase = 'who'; const box = play.querySelector('[data-om-who]'), real = o.who; if (!real.length) { box.innerHTML = `<button type="button" class="button" data-om-next>${esc(i18n('Objet suivant →'))}</button>`; return; }
            const rnd = T.rng(o.object_id * 13), decoys = shuffle(people.filter(p => !real.includes(p)), rnd).slice(0, 3), ch = shuffle([real[0], ...decoys], rnd);
            box.innerHTML = `<p class="h-l27b-q">${esc(i18n('À qui a-t-il appartenu ?'))}</p><div class="h-l27b-choices">${ch.map(p => `<button type="button" class="button secondary" data-om-p="${p.id}">${esc(T.name(p))}</button>`).join('')}</div>`; };
        play.addEventListener('click', e => { const o = deck[i]; if (!o) return; const c = e.target.closest('[data-om-c]'), pp = e.target.closest('[data-om-p]');
            if (c && phase === 'what') { stop(); const img = play.querySelector('[data-om-stage] img'); img.style.transform = 'scale(1)'; const ok = Number(c.dataset.omC) === o.object_id, left = Math.max(0, 1 - (performance.now() - t0) / (dur() * 1000));
                if (ok) score += 5 + Math.round(left * 10); play.querySelectorAll('[data-om-c]').forEach(b => { b.disabled = true; if (Number(b.dataset.omC) === o.object_id) b.classList.add('h-l27b-ok'); else if (b === c) b.classList.add('h-l27b-no'); });
                showScore(); owner(o); return; }
            if (pp && phase === 'who') { const ok = o.who.some(p => p.id === Number(pp.dataset.omP)); if (ok) score += 5; play.querySelectorAll('[data-om-p]').forEach(b => { b.disabled = true; if (o.who.some(p => p.id === Number(b.dataset.omP))) b.classList.add('h-l27b-ok'); else if (b === pp) b.classList.add('h-l27b-no'); });
                showScore(); play.querySelector('[data-om-who]').insertAdjacentHTML('beforeend', `<button type="button" class="button" data-om-next>${esc(i18n('Objet suivant →'))}</button>`); phase = 'next'; return; }
            if (e.target.closest('[data-om-next]')) { i++; turn(); } });
        host.querySelector('[data-om-start]').addEventListener('click', () => { deck = shuffle(objs).slice(0, 10); i = 0; score = 0; showScore(); turn(); });
        const obs = new MutationObserver(() => { if (!host.isConnected) { stop(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
        /** les cartes mystère à imprimer : le gros plan, des lignes pour la réponse, et la solution à l'envers */
        const cards = () => { const x = H().x, out = []; for (let k = 0; k < objs.length; k += 6) { let s = `<text x="105" y="14" text-anchor="middle" font-size="6" font-weight="700">${x(i18n('Les objets mystère'))}</text>`;
            objs.slice(k, k + 6).forEach((o, j) => { const cx = 14 + (j % 2) * 94, cy = 22 + Math.floor(j / 2) * 90, rnd = T.rng(o.object_id * 7), fx = 0.25 + rnd() * 0.5, fy = 0.25 + rnd() * 0.5;
                s += `<rect x="${cx}" y="${cy}" width="88" height="84" fill="#fff" stroke="#111" stroke-width="0.5" stroke-dasharray="1.6 1"/><svg x="${cx + 14}" y="${cy + 4}" width="60" height="45" viewBox="${H().r(fx * 100 - 8)} ${H().r(fy * 75 - 6)} 16 12" preserveAspectRatio="xMidYMid slice"><image href="${esc(o.src)}" width="100" height="75" preserveAspectRatio="xMidYMid meet"/></svg><rect x="${cx + 14}" y="${cy + 4}" width="60" height="45" fill="none" stroke="#111" stroke-width="0.4"/>`;
                s += `<text x="${cx + 4}" y="${cy + 58}" font-size="3.4">${x(i18n('Qu’est-ce que c’est ? ____________'))}</text><text x="${cx + 4}" y="${cy + 66}" font-size="3.4">${x(i18n('À qui était-il ? ______________'))}</text>`;
                s += `<text transform="translate(${cx + 84} ${cy + 79}) rotate(180)" font-size="3" fill="#555">${x(`${o.title}${o.who.length ? ' — ' + T.name(o.who[0]) : ''}`.slice(0, 52))}</text>`; });
            out.push(H().a4(s)); } return out; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les cartes mystère (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Les objets mystère'), cards())}});
    }
    F.push({key: 'objets-mystere', group: 'jouer', icon: '🔍', title: 'Le jeu des objets mystère', desc: 'La photo d’un objet de famille en très gros plan qui se dézoome peu à peu : devine ce que c’est, et à qui il a appartenu.', render: renderMystery});
    ext.tresorRelated['objets-mystere'] = [[i18n('🏺 L’inventaire des objets de famille'), () => ext.tresors.open('objets-famille')]];

    /* ═════════ 🏃 25. Le relais des générations ═════════ */
    const TEAM_COL = ['#e63946', '#1d3557', '#2a9d8f', '#f4a261'];
    async function renderRelay(host, T) {
        Y.css(); H().injectCss(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr), people = tr.people.filter(H().play);
        const parentsOf = p => [p?.father, p?.mother].map(id => tr.byId.get(id)).filter(H().play);
        const starts = people.filter(p => parentsOf(p).length);
        if (!st || !starts.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dont les parents sont connus.'), {icon: '🏃'}); return; }
        const def = starts.includes(st) ? st : starts[0]; let game = null, timer = 0;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Un jeu d’équipe : en partant d’une personne, chaque joueur de l’équipe doit trouver un parent de la personne d’avant, le plus vite possible, pour remonter le plus loin dans l’arbre. Une erreur ou le temps écoulé, et c’est au tour de l’équipe suivante.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-rl-form data-lc-nosubmit><label>${esc(i18n('On part de'))}<select name="who">${H().personOptions(T, starts, def.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Les équipes'))}</span>${H().seg('n', [['2', '2'], ['3', '3'], ['4', '4']], '2')}</div>
                <div><span class="pk-lab">${esc(i18n('Temps par joueur'))}</span>${H().seg('sec', [['10', i18n('10 s')], ['20', i18n('20 s')], ['30', i18n('30 s')]], '20')}</div>
                ${[0, 1, 2, 3].map(k => `<label data-rl-team="${k}">${esc(i18n('Équipe {n}', {n: String(k + 1)}))}<input name="t${k}" maxlength="30" value="${esc(i18n('Équipe {n}', {n: String(k + 1)}))}"></label>`).join('')}
                <button type="button" class="button" data-rl-go>${esc(i18n('▶ Commencer le relais'))}</button></form><div data-rl-play></div>`;
        const form = host.querySelector('[data-rl-form]'), play = host.querySelector('[data-rl-play]'); Y.setup(form, 'relais-generations');
        const nTeams = () => Number(H().segVal(form, 'n')) || 2, teamsShow = () => form.querySelectorAll('[data-rl-team]').forEach(l => { l.hidden = Number(l.dataset.rlTeam) >= nTeams(); });
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (b) { b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); teamsShow(); } }); teamsShow();
        const stop = () => { clearInterval(timer); timer = 0; };
        const board = () => `<ol class="h-l26-chain" data-rl-board>${game.teams.map((t, k) => `<li style="border-left:10px solid ${TEAM_COL[k]}"><b>${esc(t.name)}</b> : ${esc(i18n('{n} générations', {n: String(t.score)}))}${t.done ? '' : ` <span class="h-l26-muted">${esc(i18n('(à jouer)'))}</span>`}</li>`).join('')}</ol>`;
        const end = why => { stop(); const best = Math.max(...game.teams.map(t => t.score)), win = game.teams.filter(t => t.score === best);
            play.innerHTML = `<p data-rl-msg>${esc(why)}</p><p class="h-l24-big" data-rl-win>🏆 ${esc(win.length > 1 ? i18n('Égalité : {list} !', {list: T.and(win.map(t => t.name))}) : i18n('{team} gagne le relais !', {team: win[0].name}))}</p>${board()}`; };
        const next = why => { stop(); game.teams[game.k].done = true; game.k++; if (game.k >= game.teams.length) { end(why); return; }
            play.innerHTML = `<p class="h-l24-big" data-rl-msg>${esc(why)}</p>${board()}<button type="button" class="button" data-rl-next>${esc(i18n('▶ Équipe suivante : {team}', {team: game.teams[game.k].name}))}</button>`; };
        const turn = fresh => { stop(); const t = game.teams[game.k]; if (fresh) { t.cur = game.root; t.path = [game.root]; }
            const real = parentsOf(t.cur); if (!real.length) { t.score += 1; next(i18n('Bout de la branche connue : 1 point en plus !')); return; }
            const rnd = T.rng(t.cur.id * 17 + game.k), age = t.cur.by || 1900, near = shuffle(people.filter(p => !real.includes(p) && p !== t.cur && (!p.by || Math.abs(p.by - (age - 28)) < 40)), rnd).slice(0, 4 - Math.min(2, real.length)), ch = shuffle([...real.slice(0, 2), ...near], rnd);
            let left = game.sec;
            play.innerHTML = `<div class="h-l26-card" style="border-top:10px solid ${TEAM_COL[game.k]};margin:0 0 12px"><h4>${esc(i18n('À {team} de jouer', {team: t.name}))} · ${esc(i18n('{n} générations', {n: String(t.score)}))}</h4>
                <p class="h-l27b-q" data-rl-q>${esc(i18n('Qui est un parent de {name} ?', {name: T.name(t.cur)}))}</p><p class="h-l27b-clock" data-rl-clock>${left}</p></div>
                <div class="h-l27b-choices" data-rl-ch>${ch.map(p => `<button type="button" class="button secondary" data-rl-p="${p.id}">${esc(T.name(p))}<br><small>${esc(T.life(p))}</small></button>`).join('')}</div>
                <p class="h-l26-muted" data-rl-path>${esc(t.path.map(p => X.first(p) || T.name(p)).join(' → '))}</p>${board()}`;
            timer = setInterval(() => { left--; const c = play.querySelector('[data-rl-clock]'); if (c) c.textContent = String(Math.max(0, left)); if (left <= 0) { T.toast(i18n('Temps écoulé !')); next(i18n('Temps écoulé !')); } }, 1000); };
        play.addEventListener('click', e => { if (e.target.closest('[data-rl-next]')) { turn(true); return; } const b = e.target.closest('[data-rl-p]'); if (!b || !game || game.k >= game.teams.length) return; const t = game.teams[game.k], p = tr.byId.get(Number(b.dataset.rlP));
            if (parentsOf(t.cur).includes(p)) { t.score++; t.cur = p; t.path.push(p); turn(false); } else { b.classList.add('h-l27b-no'); T.toast(i18n('Raté : ce n’est pas un parent de {name}.', {name: T.name(t.cur)}), 'error'); next(i18n('Raté !')); } });
        host.querySelector('[data-rl-go]').addEventListener('click', () => { const root = tr.byId.get(Number(form.elements.who.value)) || def;
            game = {root, k: 0, sec: Number(H().segVal(form, 'sec')) || 20, teams: Array.from({length: nTeams()}, (_, k) => ({name: form.elements[`t${k}`].value.trim() || i18n('Équipe {n}', {n: String(k + 1)}), score: 0, path: [], done: false}))}; turn(true); });
        const obs = new MutationObserver(() => { if (!host.isConnected) { stop(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
        const sheet = () => { const x = H().x, n = game ? game.teams.length : nTeams(); let s = `<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('Le relais des générations'))}</text><text x="105" y="28" text-anchor="middle" font-size="4">${x(i18n('On part de {name}', {name: T.name(game?.root || tr.byId.get(Number(form.elements.who.value)) || def)}))}</text>`;
            for (let k = 0; k < n; k++) { const t = game?.teams[k], y = 40 + k * 60, name = t?.name || form.elements[`t${k}`].value || i18n('Équipe {n}', {n: String(k + 1)});
                s += `<rect x="14" y="${y}" width="182" height="54" fill="#fff" stroke="${TEAM_COL[k]}" stroke-width="0.8"/><text x="18" y="${y + 8}" font-size="5" font-weight="700" fill="${TEAM_COL[k]}">${x(name)}</text><text x="192" y="${y + 8}" text-anchor="end" font-size="5" font-weight="700">${x(t ? i18n('{n} générations', {n: String(t.score)}) : i18n('Score : ____'))}</text>`;
                s += H().lines(18, y + 16, H().wrap(t?.path?.length ? t.path.map(p => T.name(p)).join(' → ') : '______________________________________________', 90).slice(0, 7), 3.4, 1.35); }
            return [H().a4(s)]; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('La feuille de score (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Le relais des générations'), sheet())}});
    }
    F.push({key: 'relais-generations', group: 'jouer', icon: '🏃', title: 'Le relais des générations', desc: 'Un jeu d’équipe : chaque joueur nomme un parent de la personne d’avant pour remonter le plus loin possible, avec un chrono et un score.', render: renderRelay});
    ext.tresorRelated['relais-generations'] = [[i18n('🎲 Devine le lien de parenté'), () => ext.tresors.open('devine-lien')]];
})();
