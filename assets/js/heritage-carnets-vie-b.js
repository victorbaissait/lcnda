/* LCNDA — 📒 Carnets de la vie : ce qui est propre à chaque carnet (les vues en plus des onglets 📋 Fiches · 🗓 Journal · ⏰ Rappels du
 * moteur commun heritage-carnets-vie.js). Chaque vue : LCNDA_EXT.carnetsVieViews[clé] = {icon, label, render(host, ctx)} ;
 * « rec_<carnet> » : ce qu'une fiche de ce carnet montre ou propose en plus (button(fiche, ctx), render(host, ctx)).
 *  🏠 conso (courbe de consommation des compteurs) · 🚗 km · 🫙 finir (à consommer avant, − 1) · 🔁 dehors (prêts pas rendus, rappel doux) ·
 *  🏕️ rangement (où c'est rangé, 🔁 Prêter) · 📦 cartons (compte à rebours, contenu cherché, 🏁 le déménagement est fait → domiciles) ·
 *  🏖️ planning (qui est là, chevauchements) et frais (qui doit quoi) · 💶 equilibre (le moins de remboursements possible ; aucun virement) ·
 *  👶 semaine · 🤝 semaine_aidant (« cette semaine c'est … ») · 🎲 champions · 🏅 records · 🎓 annees · 🥕 plan (plan du jardin),
 *  pluie (pluviomètre et thermomètre à côté de la normale de la 🌦 météo d'autrefois installée : aucun appel en ligne), rendements ·
 *  🪴 arroser · 🎣 saison et coins (au clic, sur une carte SANS fond : rien ne part sur Internet ; jamais en consultation) ·
 *  🥾 carte_rando et profile (profil d'altitude) · ⛵ milles · 🪵 stock (stères qui sèchent) · 🪙 manque · 🧶 auteurs ·
 *  ✈️ carte_voyages et chrono · 🎪 membres · 📔 un_an (« il y a un an aujourd'hui ») et humeur.
 * Chaque dessin imprimable propose « 📐 Améliorer dans l'atelier de mise en page ». */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const K = window.LCNDA_CARNETS_CORE; if (!K) return;
    const V = ext.carnetsVieViews = ext.carnetsVieViews || {};
    const P = () => window.LCNDA_PICKER || window.LCNDA_APP || {};
    const svgs = new Map(); let svgN = 0;
    /** un dessin avec son bouton 📐 */
    const drawn = (c, svg, title) => { if (!svg) return ''; const id = 'cvs' + (++svgN); svgs.set(id, {svg, title}); return `<figure class="cv-figchart">${svg}<figcaption class="cv-acts">${c.U.layoutBtn(`data-cvb-layout="${id}"`)}</figcaption></figure>`; };
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-cvb-layout]'); if (!b) return; const s = svgs.get(b.dataset.cvbLayout); if (s) ext.carnetsVieUI?.U.toLayout(s.title, s.svg); });
    const sec = (c, icon, title, body) => `<section class="cv-sec"><h3>${icon} ${c.U.esc(c.U.T(title))}</h3>${body}</section>`;
    const tTypeRecs = (c, t) => c.recs.filter(r => r.data?.t === t || (!r.data?.t && c.def.types?.[0]?.k === t));
    const ents = (c, e) => c.items.filter(i => i.kind === 'ent' && i.data?.e === e);
    const row = cells => `<tr>${cells.map(x => `<td>${x}</td>`).join('')}</tr>`;
    const table = (c, heads, rows) => rows.length ? `<div class="cv-tablewrap"><table class="cv-table"><thead><tr>${heads.map(h => `<th>${c.U.esc(c.U.T(h))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '';
    const open = (c, r) => `<button type="button" class="link-button" data-cv-rec-open="${r.id}">${c.U.esc(r.title || c.U.T('sans titre'))}</button>`;
    const monthLabels = c => c.U.MONTHS.map(m => c.U.T(m).slice(0, 3));
    const names = (c, v) => c.U.ids(v).map(i => c.U.personName(i)).filter(Boolean).join(', ');
    const split = s => String(s || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean);

    /* ═════════ 🏠 la consommation des compteurs ═════════ */
    V.conso = {icon: '📈', label: 'Consommation', render(host, c) {
        const L = tTypeRecs(c, 'compteur');
        host.innerHTML = L.length ? L.map(r => { const rd = K.consumption(c.entsOf(r.id).filter(e => e.data?.e === 'releve').map(e => ({date: e.date, value: e.data.value}))), u = r.data?.unit || '';
            const pts = rd.filter(x => x.perDay != null).map(x => [new Date(x.date).getTime() / 864e5, x.perDay]);
            return sec(c, '🔢', r.title, pts.length ? `${drawn(c, c.U.chart([{label: c.U.T('par jour'), points: pts}], {title: c.U.T('{t} : consommation par jour', {t: r.title}), unit: u ? ` ${u}` : ''}), c.U.T('{t} : consommation par jour', {t: r.title}))}${table(c, ['Date', 'Index', 'Consommé', 'Par jour'], rd.slice().reverse().slice(0, 12).map(x => row([c.U.esc(c.U.dFr(x.date)), c.U.esc(String(x.value).replace('.', ',')), x.delta == null ? '—' : c.U.esc(`${String(x.delta).replace('.', ',')} ${u}`), x.perDay == null ? '—' : c.U.esc(`${String(x.perDay).replace('.', ',')} ${u}`)])))}` : c.U.empty('Au moins deux relevés pour voir la courbe : ouvre le compteur, ＋ Relevé.', '🔢'));
        }).join('') : c.U.empty('Ajoute un compteur (eau, électricité, gaz…) puis ses relevés.', '🔢');
    }};
    /* ═════════ 🚗 le kilométrage ═════════ */
    V.km = {icon: '📈', label: 'Kilométrage', render(host, c) {
        const L = c.recs.map(r => ({r, pts: c.entsOf(r.id).filter(e => K.num(e.data?.km) > 0).map(e => [new Date(e.date).getTime() / 864e5, K.num(e.data.km)]).sort((a, b) => a[0] - b[0])})).filter(x => x.pts.length);
        host.innerHTML = L.length ? drawn(c, c.U.chart(L.map(x => ({label: x.r.title, points: x.pts})), {title: c.U.T('Le kilométrage au fil des entretiens'), unit: ' km'}), c.U.T('Le kilométrage au fil des entretiens')) : c.U.empty('Note le kilométrage dans les entretiens pour voir la courbe.', '🚗');
    }};
    /* ═════════ 🫙 à finir ═════════ */
    V.finir = {icon: '⏳', label: 'À finir', render(host, c) {
        const L = c.recs.filter(r => K.num(r.data?.qty ?? 1) > 0).sort((a, b) => (a.data?.before || '9999').localeCompare(b.data?.before || '9999'));
        const tot = {}; L.forEach(r => { const s = r.data?.sort || 'autre'; tot[s] = (tot[s] || 0) + K.num(r.data?.qty ?? 0); });
        host.innerHTML = L.length ? `<p class="muted">${c.U.esc(Object.entries(tot).map(([k, n]) => `${c.U.T(c.def.types[0].fields.find(f => f.k === 'sort').o.find(o => o[0] === k)?.[1] || 'Autre')} : ${n}`).join(' · '))}</p>${table(c, ['Nom', 'Quantité', 'À consommer avant', 'Emplacement', ''], L.map(r => { const late = r.data?.before && r.data.before < c.today; return row([open(c, r), c.U.esc(String(r.data?.qty ?? '')), `<span class="${late ? 'cv-late' : ''}">${c.U.esc(c.U.dFr(r.data?.before || ''))}</span>`, c.U.esc(r.data?.where || ''), c.ro ? '' : c.U.btn('− 1', `data-cvb-minus="${r.id}"`)]); }))}`
            : c.U.empty('Rien en stock pour l’instant.', '🫙');
        host.onclick = async e => { const b = e.target.closest('[data-cvb-minus]'); if (b && !c.ro) { try { await minus(c, Number(b.dataset.cvbMinus)); } catch (err) { c.U.toast(err.message, 'error'); } } };
    }};
    async function minus(c, id) {
        const r = c.byId(id); if (!r) return;
        await c.U.save({carnet: 'cave', kind: 'ent', parent_id: id, date: c.today, title: '', data: {e: 'sortie', delta: -1, _p: [], _pl: [], _h: []}}, 'Une de moins.');
        await c.U.post('save', {id, title: r.title, date: r.date, data: {...r.data, qty: Math.max(0, K.num(r.data?.qty) - 1)}});
        await c.U.reload();
    }
    V.rec_cave = {button: (r, c) => (c.ro ? '' : c.U.btn('− 1', `data-cvb-minus1="${r.id}"`))};
    /* ═════════ 🔁 les prêts ═════════ */
    V.dehors = {icon: '📤', label: 'Pas encore rendus', render(host, c) {
        const L = c.recs.map(r => ({r, s: K.loanState(r.data || {}, c.today)})).filter(x => x.s.state === 'late' || x.s.state === 'out').sort((a, b) => (a.s.due || '').localeCompare(b.s.due || ''));
        const back = c.recs.filter(r => r.data?.back_on).sort((a, b) => b.data.back_on.localeCompare(a.data.back_on)).slice(0, 10);
        const who = r => [names(c, r.data?.to), r.data?.to_text].filter(Boolean).join(', ');
        host.innerHTML = `${L.length ? table(c, ['Quoi', 'Prêté à', 'Depuis', ''], L.map(({r, s}) => row([`${s.state === 'late' ? '🔔 ' : ''}${open(c, r)}`, c.U.esc(who(r)), `<span class="${s.state === 'late' ? 'cv-late' : ''}">${c.U.esc(c.U.T('{n} jours', {n: String(s.days)}))}</span>`, c.ro ? '' : c.U.btn(`✓ ${c.U.T('Rendu', {ctx: 'pret'})}`, `data-cvb-back="${r.id}"`)])))
            : c.U.empty('Tout est rentré. 🎉', '🔁')}${back.length ? sec(c, '✅', 'Rendus récemment', `<ul class="cv-list">${back.map(r => `<li>${open(c, r)} <small class="muted">${c.U.esc(c.U.dFr(r.data.back_on))}</small></li>`).join('')}</ul>`) : ''}
            <p class="ui-hint">${c.U.esc(c.U.T('Un rappel doux arrive au tableau de bord au bout de 30 jours (ou du délai choisi dans la fiche).'))}</p>`;
        host.onclick = async e => { const b = e.target.closest('[data-cvb-back]'); if (b && !c.ro) { try { await giveBack(c, Number(b.dataset.cvbBack)); } catch (err) { c.U.toast(err.message, 'error'); } } };
    }};
    async function giveBack(c, id) { const r = c.byId(id); if (!r) return; await c.U.save({id, title: r.title, date: r.date, data: {...r.data, back_on: c.today}}, '', 'Noté comme rendu.'); await c.U.reload(); }
    V.rec_prets = {button: (r, c) => (c.ro || r.data?.back_on ? '' : c.U.btn(`✓ ${c.U.T('Rendu aujourd’hui')}`, `data-cvb-back1="${r.id}"`))};
    /* ═════════ 🏕️ le rangement, 🔁 prêter ═════════ */
    V.rangement = {icon: '🗄️', label: 'Où c’est rangé', render(host, c) {
        const by = Object.create(null); c.recs.forEach(r => { const k = r.data?.where || c.U.T('Sans emplacement'); (by[k] = by[k] || []).push(r); });
        const stOpt = c.def.types[0].fields.find(f => f.k === 'state').o;
        host.innerHTML = Object.keys(by).length ? Object.entries(by).sort((a, b) => a[0].localeCompare(b[0])).map(([k, L]) => sec(c, '📍', k, `<ul class="cv-list">${L.map(r => `<li>${open(c, r)}${r.data?.state ? ` <small class="cv-badge cv-st-${c.U.esc(r.data.state)}">${c.U.esc(c.U.T(stOpt.find(o => o[0] === r.data.state)?.[1] || ''))}</small>` : ''}</li>`).join('')}</ul>`)).join('') : c.U.empty('Aucun matériel noté.', '🏕️');
    }};
    V.rec_materiel = {button: (r, c) => (c.ro ? '' : c.U.btn(`🔁 ${c.U.T('Prêter')}`, `data-cvb-lend="${r.id}"`))};
    function lendDialog(c, r) {
        return ext.openDialog?.({eyebrow: '🔁 ' + c.U.T(SENS('PRÊT', 'loan')), title: c.U.T('Prêter « {t} »', {t: r.title}),
            body: `<div class="cv-form"><div class="cv-field"><span class="pk-lab">${c.U.esc(c.U.T('Prêté à'))}</span>${P().pickerField ? P().pickerField({name: 'to', kind: 'person', multiple: true, animals: false, allowCreate: false}) : ''}</div><label>${c.U.esc(c.U.T('Ou son nom (sans fiche)'))}<input name="to_text" maxlength="200"></label><label>${c.U.esc(c.U.T('Le'))}<input type="date" name="on" value="${c.today}"></label></div>`,
            onSubmit: async form => {
                const to = c.U.ids(form.querySelector('[name=to]')?.value), txt = form.querySelector('[name=to_text]').value.trim();
                const res = await c.U.post('save', {carnet: 'prets', kind: 'rec', title: r.title, date: form.querySelector('[name=on]').value, data: {t: 'pret', sort: 'materiel', to, to_text: txt, lent_on: form.querySelector('[name=on]').value, from_materiel: r.id, _p: to, _pl: [], _h: []}});
                c.U.undo(c.U.T('Prêt noté dans 🔁 Les prêts.'), async () => { await c.U.post('delete', {id: res.id}); });
            }});
    }
    document.addEventListener('click', async e => {
        const t = e.target; const U = ext.carnetsVieUI?.U; if (!U || !t.closest) return;
        const c = () => ({U, today: U.today(), ro: false, byId: id => (U.S.D?.items || []).find(i => i.id === id)});
        try {
            let b;
            if ((b = t.closest('[data-cvb-minus1]'))) return minus(c(), Number(b.dataset.cvbMinus1));
            if ((b = t.closest('[data-cvb-back1]'))) return giveBack(c(), Number(b.dataset.cvbBack1));
            if ((b = t.closest('[data-cvb-lend]'))) { const r = c().byId(Number(b.dataset.cvbLend)); return r && lendDialog(c(), r); }
            if ((b = t.closest('[data-cvb-moved]'))) { const r = c().byId(Number(b.dataset.cvbMoved)); return r && moveDialog(c(), r); }
            if ((b = t.closest('[data-cvb-unmove]'))) { const r = c().byId(Number(b.dataset.cvbUnmove)); if (!r) return; const ev = U.ids(r.data?.done_events); const x = await U.post('move_undo', {id: r.id, events: ev}); U.toast(U.T('{n} domicile(s) retiré(s) des fiches.', {n: String(x.removed.length)}), 'success'); return U.reload(); }
        } catch (err) { U.toast(err?.message || String(err), 'error'); }
    });
    /* ═════════ 📦 le déménagement ═════════ */
    V.cartons = {icon: '📦', label: 'Cartons', render(host, c) {
        const moves = tTypeRecs(c, 'move').sort((a, b) => (a.data?.day || '').localeCompare(b.data?.day || '')), next = moves.find(m => !m.data?.moved) || moves[0];
        const boxes = tTypeRecs(c, 'carton'), dem = tTypeRecs(c, 'demarche');
        const cd = next?.data?.day ? K.countdown(next.data.day, c.today) : null;
        const head = next ? `<div class="cv-big">${cd == null ? '' : cd > 0 ? c.U.esc(c.U.T('J − {n}', {n: String(cd)})) : cd === 0 ? c.U.esc(c.U.T('C’est aujourd’hui !')) : c.U.esc(c.U.T('Fait il y a {n} jours', {n: String(-cd)}))} · ${open(c, next)}</div>` : c.U.empty('＋ Déménagement : la date, la nouvelle adresse, qui déménage.', '🚚');
        const done = dem.filter(r => r.data?.done).length;
        const draw = q => { const L = boxes.filter(b => K.matches(b, q)); const by = Object.create(null); L.forEach(b => { const k = b.data?.to_room || c.U.T('Pièce d’arrivée à choisir'); (by[k] = by[k] || []).push(b); });
            return Object.keys(by).length ? Object.entries(by).sort((a, b) => a[0].localeCompare(b[0])).map(([k, l]) => sec(c, '🚪', k, `<ul class="cv-list">${l.map(b => `<li>${b.data?.opened ? '✅' : '📦'} ${open(c, b)}${b.data?.fragile ? ` <small class="cv-badge">${c.U.esc(c.U.T('Fragile'))}</small>` : ''} <small class="muted">${c.U.esc(String(b.data?.content || '').slice(0, 140))}</small></li>`).join('')}</ul>`)).join('') : c.U.empty(q ? 'Aucun carton ne contient ça.' : 'Aucun carton noté.', '📦'); };
        host.innerHTML = `${head}${dem.length ? `<p>✉️ ${c.U.esc(c.U.T('Changements d’adresse : {d} faits sur {n}', {d: String(done), n: String(dem.length)}))}</p>` : ''}
            <label class="cv-filter"><span class="sr-only">${c.U.esc(c.U.T('Quel carton ?'))}</span><input type="search" data-cvb-boxq placeholder="${c.U.esc(c.U.T('🔍 Quel carton contient… (papiers, câbles)'))}"></label><div data-cvb-boxes>${draw('')}</div>`;
        host.querySelector('[data-cvb-boxq]').addEventListener('input', e => { host.querySelector('[data-cvb-boxes]').innerHTML = draw(e.target.value); });
    }};
    V.rec_demenagement = {button: (r, c) => (c.ro || r.data?.t !== 'move' ? '' : r.data?.moved ? c.U.btn(`↶ ${c.U.T('Retirer les domiciles ajoutés')}`, `data-cvb-unmove="${r.id}"`) : c.U.btn(`🏁 ${c.U.T('Le déménagement est fait')}`, `data-cvb-moved="${r.id}"`, ''))};
    function moveDialog(c, r) {
        const U = c.U;
        return ext.openDialog?.({eyebrow: '📦 ' + U.T('DÉMÉNAGEMENT'), title: U.T('Le déménagement est fait'),
            body: `<div class="cv-form"><p>${U.esc(U.T('La nouvelle adresse s’ajoute aux domiciles successifs (un événement « Résidence ») de chaque personne choisie. Rien n’est fait sans ce bouton, et ↶ Annuler retire ce qui a été ajouté.'))}</p>
                <div class="cv-field"><span class="pk-lab">${U.esc(U.T('Qui déménage'))}</span>${P().pickerField ? P().pickerField({name: 'who', kind: 'person', multiple: true, animals: false, allowCreate: false, value: U.ids(r.data?.who)}) : ''}</div>
                <label>${U.esc(U.T('Nouvelle adresse'))}<textarea name="address" rows="2">${U.esc(r.data?.address || '')}</textarea></label><label>${U.esc(U.T('Le'))}<input type="date" name="date" value="${U.esc(r.data?.day || U.today())}"></label></div>`,
            submitLabel: U.T('Ajouter le domicile'),
            onSubmit: async form => {
                const persons = U.ids(form.querySelector('[name=who]')?.value);
                const x = await U.post('move_done', {id: r.id, persons, address: form.querySelector('[name=address]').value, date: form.querySelector('[name=date]').value, place_id: U.ids(r.data?.place)[0] || 0});
                U.undo(U.T('Domicile ajouté à {n} fiche(s).', {n: String(x.events.length)}), async () => { await U.post('move_undo', {id: r.id, events: x.events}); await U.reload(); });
                await U.reload();
            }});
    }
    /* ═════════ 🏖️ la maison de vacances ═════════ */
    function strip(c, list, label) {
        // les 12 mois qui viennent : une ligne de jours par mois où quelqu'un est là
        const start = c.today.slice(0, 7) + '-01', out = [];
        for (let m = 0; m < 12; m++) {
            const first = K.addMonths(start, m), y = Number(first.slice(0, 4)), mo = Number(first.slice(5, 7)), nd = new Date(y, mo, 0).getDate(), last = `${first.slice(0, 8)}${String(nd).padStart(2, '0')}`;
            const here = list.filter(s => K.okIso(s.from) && s.from <= last && (K.okIso(s.to) ? s.to : s.from) >= first); if (!here.length) continue;
            out.push(`<div class="cv-month"><b>${c.U.esc(c.U.T(c.U.MONTHS[mo - 1]))} ${y}</b>${here.map((s, si) => `<div class="cv-days" role="img" aria-label="${c.U.esc(`${s.title} : ${c.U.dFr(s.from)} → ${c.U.dFr(s.to || s.from)}`)}"><span class="cv-dl">${c.U.esc(s.title)}</span><span class="cv-dg">${Array.from({length: nd}, (_, d) => { const iso = `${first.slice(0, 8)}${String(d + 1).padStart(2, '0')}`; return `<i class="${iso >= s.from && iso <= (s.to || s.from) ? `on c${si % 4}` : ''}"></i>`; }).join('')}</span></div>`).join('')}</div>`);
        }
        return out.length ? out.join('') : c.U.empty(label, '🗓️');
    }
    V.planning = {icon: '🗓️', label: 'Planning', render(host, c) {
        const L = tTypeRecs(c, 'sejour').map(r => ({id: r.id, title: r.title, from: r.data?.from, to: r.data?.to}));
        const ov = K.overlaps(L);
        host.innerHTML = `${ov.length ? c.U.notice('warning', c.U.T('⚠️ Des dates se chevauchent : {l}.', {l: ov.map(([a, b]) => `${a.title} / ${b.title}`).join(' ; ')})) : ''}${strip(c, L, 'Aucun séjour dans les 12 mois qui viennent : ＋ Séjour.')}`;
    }};
    function balanceHtml(c, expenses, members) {
        const bal = K.balances(expenses, members), tr = K.transfers(bal), U = c.U;
        const rows = Object.entries(bal).sort((a, b) => b[1] - a[1]).map(([n, v]) => row([U.esc(n), `<span class="${v < 0 ? 'cv-late' : ''}">${U.esc(U.euro(v / 100))}</span>`]));
        const svg = tr.length ? (() => { const h = 30 + tr.length * 34; return `<svg class="cv-chart" viewBox="0 0 520 ${h}" role="img" aria-label="${U.esc(U.T('Qui rembourse qui'))}" xmlns="http://www.w3.org/2000/svg"><title>${U.esc(U.T('Qui rembourse qui'))}</title>${tr.map((t, i) => { const y = 24 + i * 34; return `<text class="cv-ax" x="10" y="${y}">${U.esc(t.from)}</text><line class="cv-s1 cv-line" x1="150" y1="${y - 4}" x2="360" y2="${y - 4}"/><polygon class="cv-s1" points="360,${y - 9} 372,${y - 4} 360,${y + 1}"/><text class="cv-ax" x="255" y="${y - 10}" text-anchor="middle">${U.esc(U.euro(t.amount))}</text><text class="cv-ax" x="380" y="${y}">${U.esc(t.to)}</text>`; }).join('')}</svg>`; })() : '';
        return `${table(c, ['Qui', 'Solde'], rows)}${tr.length ? `<h4>🤝 ${U.esc(U.T('Le moins de remboursements possible'))}</h4><ul class="cv-list">${tr.map(t => `<li>${U.esc(U.T('{from} donne {amount} à {to}', {from: t.from, to: t.to, amount: U.euro(t.amount)}))}</li>`).join('')}</ul>${drawn(c, svg, U.T('Qui rembourse qui'))}` : `<p>${U.esc(U.T('Tout est équilibré.'))}</p>`}
            <p class="ui-hint">💶 ${U.esc(U.T('Un calcul seulement : aucun virement n’est jamais fait d’ici.'))}</p>`;
    }
    V.frais = {icon: '💶', label: 'Qui doit quoi', render(host, c) {
        const L = tTypeRecs(c, 'frais').map(r => ({amount: r.data?.amount, payer: r.data?.payer, for: split(r.data?.for)}));
        const members = [...new Set([...L.map(x => x.payer).filter(Boolean), ...L.flatMap(x => x.for)].map(x => String(x).trim()))];
        host.innerHTML = L.length ? balanceHtml(c, L, members) : c.U.empty('＋ Frais : quoi, combien, payé par qui.', '💶');
    }};
    /* ═════════ 💶 les comptes partagés ═════════ */
    const acct = (c, r) => ({members: split(r.data?.members), expenses: c.entsOf(r.id).filter(e => e.data?.e === 'depense').map(e => ({amount: e.data.amount, payer: String(e.data.payer || '').trim(), for: split(e.data.for)}))});
    V.equilibre = {icon: '⚖️', label: 'Équilibrer', render(host, c) {
        host.innerHTML = c.recs.length ? c.recs.map(r => { const a = acct(c, r); return sec(c, '💶', r.title, a.expenses.length ? balanceHtml(c, a.expenses, a.members) : c.U.empty('Aucune dépense : ouvre le compte, ＋ Dépense.', '🧾')); }).join('') : c.U.empty('＋ Compte : un nom et les participants.', '💶');
    }};
    V.rec_comptes = {render(host, c) { const a = acct(c, c.rec); host.innerHTML = sec(c, '⚖️', 'Équilibrer', a.expenses.length ? balanceHtml(c, a.expenses, a.members) : c.U.empty('Aucune dépense.', '🧾')); }};
    /* ═════════ 👶 la semaine de la famille ═════════ */
    V.semaine = {icon: '📅', label: 'Les 14 jours', render(host, c) {
        const spans = c.recs.filter(r => ['garde', 'jour'].includes(r.data?.t)).map(r => ({id: r.id, title: r.title, from: r.data?.from, to: r.data?.to || r.data?.from, kids: r.data?.kids, t: r.data?.t}));
        const trips = tTypeRecs(c, 'trajet');
        const days = Array.from({length: 14}, (_, i) => K.addDays(c.today, i));
        const ov = K.overlaps(spans.filter(s => s.t === 'garde'));
        host.innerHTML = `${ov.length ? c.U.notice('warning', c.U.T('⚠️ Deux gardes en même temps : {l}.', {l: ov.map(([a, b]) => `${a.title} / ${b.title}`).join(' ; ')})) : ''}<ul class="cv-days14">${days.map(d => { const dow = new Date(d + 'T12:00').getDay(); const s = spans.filter(x => K.okIso(x.from) && d >= x.from && d <= x.to), tr = trips.filter(t => String(t.data?.dow) === String(dow));
            return `<li${s.length || tr.length ? '' : ' class="is-empty"'}><b>${c.U.esc(c.U.dFr(d))}</b>${s.map(x => ` <span class="cv-chip">${x.t === 'garde' ? '👶' : '👵'} ${c.U.esc(x.title)}${x.kids ? ` (${c.U.esc(x.kids)})` : ''}</span>`).join('')}${tr.map(t => ` <span class="cv-chip">🚸 ${c.U.esc(t.title)} ${c.U.esc(t.data?.time || '')} · ${c.U.esc(t.data?.driver || '?')}</span>`).join('')}</li>`; }).join('')}</ul>`;
    }};
    /* ═════════ 🤝 l'aidant ═════════ */
    V.semaine_aidant = {icon: '🤝', label: 'Cette semaine', render(host, c) {
        const rel = ents(c, 'relais').filter(e => e.date <= c.today && (!e.data?.to || e.data.to >= c.today)).sort((a, b) => b.date.localeCompare(a.date))[0];
        const meds = tTypeRecs(c, 'medic').filter(r => !r.data?.until || r.data.until >= c.today);
        const rdv = tTypeRecs(c, 'rdv').filter(r => (r.data?.day || '') >= c.today).sort((a, b) => a.data.day.localeCompare(b.data.day)).slice(0, 8);
        const pros = [...tTypeRecs(c, 'pro'), ...tTypeRecs(c, 'numero')];
        host.innerHTML = `<div class="cv-big">🤝 ${rel ? c.U.esc(c.U.T('Cette semaine, c’est {n}.', {n: rel.title})) : c.U.esc(c.U.T('Personne n’est noté pour le relais : 🗓 Journal → ＋ Relais.'))}</div>${rel?.data?.text ? `<p class="cv-text">${c.U.esc(rel.data.text)}</p>` : ''}
            ${sec(c, '💊', 'Médicaments', meds.length ? table(c, ['Nom', 'Dose', 'Horaires'], meds.map(r => row([open(c, r), c.U.esc(r.data?.dose || ''), c.U.esc(r.data?.hours || '')]))) : c.U.empty('Aucun médicament noté.', '💊'))}
            ${sec(c, '🩺', 'Rendez-vous à venir', rdv.length ? `<ul class="cv-list">${rdv.map(r => `<li>${c.U.esc(c.U.dFr(r.data.day))} ${c.U.esc(r.data?.time || '')} · ${open(c, r)}${r.data?.who_goes ? ` · ${c.U.esc(c.U.T('avec {n}', {n: r.data.who_goes}))}` : ''}</li>`).join('')}</ul>` : c.U.empty('Aucun rendez-vous à venir.', '🩺'))}
            ${sec(c, '☎️', 'Intervenants et numéros', pros.length ? `<ul class="cv-list">${pros.map(r => `<li>${open(c, r)} ${c.U.esc([r.data?.role, r.data?.phone, r.data?.days].filter(Boolean).join(' · '))}</li>`).join('')}</ul>` : c.U.empty('Aucun numéro noté.', '☎️'))}`;
    }};
    /* ═════════ 🎲 les champions ═════════ */
    V.champions = {icon: '🏆', label: 'Champions', render(host, c) {
        host.innerHTML = c.recs.length ? c.recs.map(r => { const ch = K.champions(c.entsOf(r.id).map(e => ({date: e.date, occasion: e.data?.occasion, text: e.data?.scores})), !!r.data?.low_wins);
            return sec(c, '🎲', r.title, ch.length ? table(c, ['Année', 'Champion'], ch.map(x => row([c.U.esc(x.year + (x.noel ? ` · 🎄 ${c.U.T('Noël')}` : '')), `🏆 ${c.U.esc(x.champions.join(', ') || '—')}`]))) : c.U.empty('＋ Partie : les scores, un par ligne (Anne : 12).', '🃏')); }).join('') : c.U.empty('＋ Jeu : son nom et ses règles maison.', '🎲');
    }};
    /* ═════════ 🏅 les records ═════════ */
    V.records = {icon: '🥇', label: 'Records', render(host, c) {
        const all = c.recs.flatMap(r => c.entsOf(r.id).map(e => ({event: e.title, value: e.data?.value, better: e.data?.better || 'low', who: r.title, date: e.date})));
        const b = K.bests(all);
        host.innerHTML = Object.keys(b).length ? table(c, ['Épreuve', 'Record', 'Qui', 'Date'], Object.entries(b).sort((x, y) => x[0].localeCompare(y[0])).map(([k, v]) => row([c.U.esc(k), `🥇 ${c.U.esc(v.value)}`, c.U.esc(v.who), c.U.esc(c.U.dFr(v.date))]))) : c.U.empty('＋ Sportif, puis ses résultats.', '🏅');
    }};
    /* ═════════ 🎓 les années ═════════ */
    V.annees = {icon: '🧒', label: 'Par enfant', render(host, c) {
        const by = Object.create(null); c.recs.forEach(r => { const k = names(c, r.data?.child) || r.data?.child_text || c.U.T('Sans prénom'); (by[k] = by[k] || []).push(r); });
        host.innerHTML = Object.keys(by).length ? Object.entries(by).map(([k, L]) => sec(c, '🧒', k, `<ol class="cv-timeline">${L.sort((a, b) => String(a.title).localeCompare(String(b.title))).map(r => { const e = c.entsOf(r.id); return `<li><b>${open(c, r)}</b> ${c.U.esc([r.data?.school, r.data?.grade, r.data?.teacher].filter(Boolean).join(' · '))} <small class="muted">${c.U.esc(c.U.T('{b} bulletins · {d} diplômes', {b: String(e.filter(x => x.data?.e === 'bulletin').length), d: String(e.filter(x => x.data?.e === 'diplome').length)}))}</small></li>`; }).join('')}</ol>`)).join('') : c.U.empty('＋ Année scolaire : l’enfant, l’école, la classe.', '🎓');
    }};
    /* ═════════ 🥕 le plan du jardin ═════════ */
    V.plan = {icon: '🗺️', label: 'Plan du jardin', render(host, c) {
        const g = tTypeRecs(c, 'jardin')[0], cols = Math.max(4, Math.min(40, K.num(g?.data?.cols) || 12)), rows = Math.max(3, Math.min(30, K.num(g?.data?.rows) || 8));
        const P0 = tTypeRecs(c, 'parcelle'), placed = P0.filter(p => K.num(p.data?.x) > 0 && K.num(p.data?.y) > 0), un = P0.filter(p => !placed.includes(p));
        const cs = 40, W = cols * cs, H = rows * cs, U = c.U;
        const grid = Array.from({length: cols + 1}, (_, i) => `<line class="cv-grid" x1="${i * cs}" y1="0" x2="${i * cs}" y2="${H}"/>`).join('') + Array.from({length: rows + 1}, (_, i) => `<line class="cv-grid" x1="0" y1="${i * cs}" x2="${W}" y2="${i * cs}"/>`).join('');
        const beds = placed.map((p, i) => { const x = (K.num(p.data.x) - 1) * cs, y = (K.num(p.data.y) - 1) * cs, w = Math.max(1, K.num(p.data.w) || 1) * cs, h = Math.max(1, K.num(p.data.h) || 1) * cs, who = names(c, p.data?.by);
            return `<g><rect class="cv-bed c${i % 4}" x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}"><title>${U.esc([p.title, p.data?.plant, who].filter(Boolean).join(' · '))}</title></rect><text class="cv-bedt" x="${x + 6}" y="${y + 16}">${U.esc(p.title.slice(0, Math.max(4, Math.floor(w / 8))))}</text>${p.data?.plant ? `<text class="cv-bedt cv-small" x="${x + 6}" y="${y + 30}">${U.esc(String(p.data.plant).slice(0, Math.max(4, Math.floor(w / 7))))}</text>` : ''}</g>`; }).join('');
        const svg = `<svg class="cv-plan" viewBox="0 0 ${W} ${H}" role="img" aria-label="${U.esc(U.T('Plan du jardin'))}" xmlns="http://www.w3.org/2000/svg"><title>${U.esc(g?.title || U.T('Plan du jardin'))}</title><rect class="cv-soil" x="0" y="0" width="${W}" height="${H}"/>${grid}${beds}</svg>`;
        host.innerHTML = `${g ? '' : U.notice('info', 'Ajoute d’abord une fiche « Jardin » (sa commune sert à la météo d’autrefois, sa taille au plan).')}${drawn(c, svg, U.T('Plan du jardin'))}${un.length ? `<p class="ui-hint">${U.esc(U.T('À placer (colonne et ligne dans « Réglages avancés » de la planche) : {l}', {l: un.map(p => p.title).join(', ')}))}</p>` : ''}
            ${P0.length ? table(c, ['Planche ou arbre', 'Ce qui y pousse', 'Planté par'], P0.map(p => row([open(c, p), U.esc(p.data?.plant || ''), U.esc(names(c, p.data?.by))]))) : ''}`;
    }};
    /* ═════════ 🥕 le pluviomètre et le thermomètre, à côté de la météo d'autrefois ═════════ */
    V.pluie = {icon: '🌧️', label: 'Pluie et températures', render(host, c) {
        const U = c.U, years = [...new Set(ents(c, 'meteo').map(e => e.date.slice(0, 4)))].sort().reverse(); const y = U.S.potYear && years.includes(U.S.potYear) ? U.S.potYear : (years[0] || c.today.slice(0, 4));
        const g = tTypeRecs(c, 'jardin')[0], place = U.ids(g?.data?.place)[0] || 0;
        const M = K.rainMonths(ents(c, 'meteo').map(e => ({date: e.date, rain: e.data?.rain, tmin: e.data?.tmin, tmax: e.data?.tmax})), y);
        host.innerHTML = `<label class="cv-inline">${U.esc(U.T('Année'))} <select data-cvb-year>${(years.length ? years : [y]).map(x => `<option${x === y ? ' selected' : ''}>${x}</option>`).join('')}</select></label><div data-cvb-rain>${U.empty('Lecture…', '🌧️')}</div>`;
        host.querySelector('[data-cvb-year]').addEventListener('change', e => { U.S.potYear = e.target.value; V.pluie.render(host, c); });
        (async () => {
            let N = null;
            if (place) { try { N = await U.get('meteo', {place_id: place, year: y}); } catch (_) { N = null; } }
            const box = host.querySelector('[data-cvb-rain]'); if (!box) return;
            const lab = monthLabels(c), norm = m => N?.months?.[m + 1] || null;
            const rain = [{label: U.T('Mon pluviomètre'), bar: true, points: M.map((x, i) => [i, x.n ? x.rain : NaN])}];
            if (N?.installed) rain.push({label: U.T('Normale d’autrefois'), bar: true, points: M.map((x, i) => [i, norm(i)?.rr ?? NaN])});
            const temp = [{label: U.T('Mini'), points: M.map((x, i) => [i, x.tn ?? NaN])}, {label: U.T('Maxi'), points: M.map((x, i) => [i, x.tx ?? NaN])}];
            if (N?.installed) { temp.push({label: U.T('Mini d’autrefois'), points: M.map((x, i) => [i, norm(i)?.tn ?? NaN])}, {label: U.T('Maxi d’autrefois'), points: M.map((x, i) => [i, norm(i)?.tx ?? NaN])}); }
            const info = !place ? U.notice('info', 'Choisis la commune du jardin (fiche « Jardin ») pour comparer à la météo d’autrefois.') : !N?.installed ? U.notice('info', N?.no_coords ? 'La commune du jardin n’a pas de position : place-la sur la carte.' : 'La météo d’autrefois n’est pas installée sur cet ordinateur : Réglages → 🌦 Météo d’autrefois. Rien n’est cherché en ligne.') : `<p class="muted">${U.esc(U.T('Normale {p} à {l}, d’après les relevés installés sur cet ordinateur.', {p: norm(0)?.period || '', l: N.place || ''}))}</p>`;
            const hasAny = M.some(x => x.n);
            box.innerHTML = `${info}${hasAny || N?.installed ? `${drawn(c, U.chart(rain, {xLabels: lab, unit: ' mm', title: U.T('Pluie par mois ({y})', {y})}), U.T('Pluie par mois ({y})', {y}))}${drawn(c, U.chart(temp, {xLabels: lab, unit: ' °C', title: U.T('Températures par mois ({y})', {y}), yMin: Math.min(-5, ...temp.flatMap(s => s.points.map(p => p[1]).filter(Number.isFinite)))}), U.T('Températures par mois ({y})', {y}))}` : U.empty('🗓 Journal → ＋ Relevé météo : la pluie du pluviomètre, le mini et le maxi du thermomètre.', '🌧️')}`;
        })();
    }};
    V.rendements = {icon: '🧺', label: 'Récoltes', render(host, c) {
        const by = {}; ents(c, 'recolte').forEach(e => { const y = e.date.slice(0, 4), k = String(e.title || '').trim().toLowerCase() || '—'; by[y] = by[y] || {}; by[y][k] = (by[y][k] || 0) + K.num(e.data?.kg); });
        const ys = Object.keys(by).sort();
        host.innerHTML = ys.length ? `${drawn(c, c.U.chart([{label: c.U.T('kg récoltés'), bar: true, points: ys.map((y, i) => [i, Object.values(by[y]).reduce((s, x) => s + x, 0)])}], {xLabels: ys, unit: ' kg', title: c.U.T('Les récoltes par année')}), c.U.T('Les récoltes par année'))}${ys.slice().reverse().map(y => sec(c, '🧺', y, table(c, ['Quoi', 'Poids'], Object.entries(by[y]).sort((a, b) => b[1] - a[1]).map(([k, v]) => row([c.U.esc(k), c.U.esc(`${String(Math.round(v * 10) / 10).replace('.', ',')} kg`)]))))).join('')}` : c.U.empty('Ouvre une planche, ＋ Récolte : quoi et combien.', '🧺');
    }};
    /* ═════════ 🪴 à arroser ═════════ */
    V.arroser = {icon: '💧', label: 'À arroser', render(host, c) {
        const L = c.recs.map(r => ({r, due: K.waterDue(r.data || {}, c.today)})).filter(x => x.due).sort((a, b) => a.due.localeCompare(b.due));
        host.innerHTML = L.length ? table(c, ['Plante', 'Pièce', 'Prochain arrosage', ''], L.map(({r, due}) => row([open(c, r), c.U.esc(r.data?.room || ''), `<span class="${due <= c.today ? 'cv-late' : ''}">${c.U.esc(due <= c.today ? c.U.T('aujourd’hui') : c.U.dFr(due))}</span>`, c.ro ? '' : c.U.btn(`💧 ${c.U.T('Arrosée')}`, `data-cvb-water="${r.id}"`)])))
            : c.U.empty('Note « Arroser tous les … jours » et le dernier arrosage dans la fiche de chaque plante.', '🪴');
        host.onclick = async e => { const b = e.target.closest('[data-cvb-water]'); if (!b || c.ro) return; try { const r = c.byId(Number(b.dataset.cvbWater)); await c.U.save({id: r.id, title: r.title, date: r.date, data: {...r.data, watered: c.today}}, '', 'Arrosée aujourd’hui.'); await c.U.reload(); } catch (err) { c.U.toast(err.message, 'error'); } };
    }};
    /* ═════════ 🎣 la saison, les coins (secrets) ═════════ */
    V.saison = {icon: '📊', label: 'Saison', render(host, c) {
        const E = ents(c, 'sortie'); const m = K.byMonth(E.map(e => ({date: e.date, n: K.num(e.data?.count) || 1})), 'n');
        host.innerHTML = E.length ? drawn(c, c.U.chart([{label: c.U.T('Prises'), bar: true, points: m.map((v, i) => [i, v])}], {xLabels: monthLabels(c), title: c.U.T('Les prises, mois par mois')}), c.U.T('Les prises, mois par mois')) : c.U.empty('Ouvre un coin, ＋ Sortie : les prises du jour.', '🎣');
    }};
    V.coins = {icon: '🤫', label: 'Coins secrets', render(host, c) {
        const U = c.U, L = c.recs.filter(r => r.has_spot);
        if (c.ro) { host.innerHTML = U.notice('info', '🔒 Les coins secrets ne se montrent jamais en consultation ni aux invités.'); return; }
        host.innerHTML = `<p class="muted">${U.esc(U.T('Les positions restent chiffrées sur cet ordinateur. La carte n’a pas de fond (rien ne part sur Internet) et s’efface quand tu quittes la page.'))}</p>${L.length ? U.btn(`👁 ${U.T('Montrer mes {n} coins (sur cet écran seulement)', {n: String(L.length)})}`, 'data-cvb-spots', '') : U.empty('Aucun coin n’a de position : ouvre un coin, ✎ Modifier.', '📍')}<div data-cvb-spotmap></div>`;
        host.onclick = async e => {
            if (!e.target.closest('[data-cvb-spots]')) return;
            const pts = []; for (const r of L) { try { const s = (await U.get('spot', {id: r.id})).spot; if (s) pts.push({lat: s.lat, lon: s.lon, label: r.title, color: '#1a7f37'}); } catch (_) {} }
            host.querySelector('[data-cvb-spotmap]').innerHTML = U.mapHtml(pts, [], {height: 360, nb: true, bg: 'offline'});
        };
    }};
    /* ═════════ 🥾 les randonnées ═════════ */
    V.carte_rando = {icon: '🗺️', label: 'Carte', render(host, c) {
        const L = c.recs.filter(r => Array.isArray(r.data?.track) && r.data.track.length > 1), cols = ['#c2410c', '#055dff', '#1a7f37', '#9c36b5'];
        const by = {}; c.recs.forEach(r => { const y = (r.data?.day || r.date || '').slice(0, 4) || '—'; by[y] = by[y] || {n: 0, km: 0, up: 0}; by[y].n++; by[y].km += K.num(r.data?.km); by[y].up += K.num(r.data?.up); });
        host.innerHTML = `${L.length ? c.U.mapHtml(L.map(r => ({lat: r.data.track[0][0], lon: r.data.track[0][1], label: r.title})), L.map((r, i) => ({coords: r.data.track.map(p => [p[0], p[1]]), color: cols[i % 4]})), {height: 420}) : c.U.empty('⤒ Importer une trace GPX : elle est lue sur cet ordinateur.', '🥾')}
            ${Object.keys(by).length ? table(c, ['Année', 'Randonnées', 'Distance', 'D+'], Object.entries(by).sort((a, b) => b[0].localeCompare(a[0])).map(([y, v]) => row([c.U.esc(y), String(v.n), c.U.esc(`${String(Math.round(v.km * 10) / 10).replace('.', ',')} km`), c.U.esc(`${Math.round(v.up)} m`)]))) : ''}`;
    }};
    V.profile = {render(host, c) {
        const pr = K.profile(c.rec.data.track).filter(x => Number.isFinite(x.e)); if (pr.length < 2) { host.innerHTML = ''; return; }
        const step = Math.max(1, Math.floor(pr.length / 600)), pts = pr.filter((_, i) => i % step === 0).map(x => [x.d, x.e]);
        host.innerHTML = drawn(c, c.U.chart([{label: c.U.T('Altitude'), points: pts}], {title: c.U.T('Profil d’altitude : {t}', {t: c.rec.title}), unit: ' m', yMin: Math.min(...pts.map(p => p[1])) - 20}), c.U.T('Profil d’altitude : {t}', {t: c.rec.title}));
    }};
    /* ═════════ ⛵ les milles ═════════ */
    V.milles = {icon: '🧭', label: 'Navigations', render(host, c) {
        const by = {}; ents(c, 'sortie').forEach(e => { const y = e.date.slice(0, 4); by[y] = by[y] || {n: 0, m: 0}; by[y].n++; by[y].m += K.num(e.data?.miles); });
        const ys = Object.keys(by).sort();
        host.innerHTML = ys.length ? `${drawn(c, c.U.chart([{label: c.U.T('milles'), bar: true, points: ys.map((y, i) => [i, by[y].m])}], {xLabels: ys, title: c.U.T('Les milles par année')}), c.U.T('Les milles par année'))}${table(c, ['Année', SENS('Sorties', 'outings'), 'Distance'], ys.slice().reverse().map(y => row([y, String(by[y].n), c.U.esc(`${Math.round(by[y].m)} ${c.U.T('milles')}`)])))}` : c.U.empty('Ouvre le bateau, ＋ Sortie.', '⛵');
    }};
    /* ═════════ 🪵 le bois qui sèche ═════════ */
    V.stock = {icon: '🪵', label: 'Bois de chauffage', render(host, c) {
        const cuts = c.recs.flatMap(r => c.entsOf(r.id).filter(e => e.data?.e === 'coupe').map(e => ({date: e.date, steres: e.data?.steres, used: e.data?.used, months: e.data?.months, who: e.data?.split_by, from: r.title})));
        const S0 = K.woodStock(cuts, c.today);
        host.innerHTML = cuts.length ? `<div class="cv-big">🔥 ${c.U.esc(c.U.T('{a} stères secs · {b} stères qui sèchent', {a: String(S0.dry).replace('.', ','), b: String(S0.drying).replace('.', ',')}))}</div>${table(c, ['Coupe', 'Parcelle', 'Reste', 'Fendu par', 'Sec le'], S0.list.sort((a, b) => b.date.localeCompare(a.date)).map(x => row([c.U.esc(c.U.dFr(x.date)), c.U.esc(x.from), c.U.esc(`${String(x.left).replace('.', ',')} st`), c.U.esc(x.who || ''), `${x.isDry ? '✅ ' : '⏳ '}${c.U.esc(c.U.dFr(x.dryOn))}`])))}` : c.U.empty('Ouvre une parcelle, ＋ Coupe : les stères et qui a fendu.', '🪵');
    }};
    /* ═════════ 🪙 ce qui manque ═════════ */
    V.manque = {icon: '🧩', label: 'Ce qui manque', render(host, c) {
        host.innerHTML = c.recs.length ? table(c, ['Collection', SENS('Pièces', 'pieces'), 'Commencée par', 'Ce qui manque'], c.recs.map(r => row([open(c, r), String(c.entsOf(r.id).length), c.U.esc(names(c, r.data?.started_by)), `<span class="cv-text">${c.U.esc(r.data?.missing || '')}</span>`]))) : c.U.empty('＋ Collection, puis ses pièces.', '🪙');
    }};
    /* ═════════ 🧶 par auteur ═════════ */
    V.auteurs = {icon: '🧑‍🎨', label: 'Par auteur', render(host, c) {
        const by = Object.create(null); tTypeRecs(c, 'ouvrage').forEach(r => { const k = names(c, r.data?.who) || c.U.T('Auteur à noter'); (by[k] = by[k] || []).push(r); });
        host.innerHTML = Object.keys(by).length ? Object.entries(by).map(([k, L]) => sec(c, '🧶', k, `<ul class="cv-list">${L.map(r => `<li>${open(c, r)} <small class="muted">${c.U.esc([r.data?.year, names(c, r.data?.for) ? c.U.T('pour {n}', {n: names(c, r.data.for)}) : ''].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>`)).join('') : c.U.empty('＋ Ouvrage : ce qui a été fait, par qui, pour qui.', '🧶');
    }};
    /* ═════════ ✈️ les voyages ═════════ */
    V.carte_voyages = {icon: '🗺️', label: 'Carte', render(host, c) {
        const pl = id => c.D.places?.[id]; const cols = ['#055dff', '#c2410c', '#1a7f37', '#9c36b5'];
        const L = c.recs.map(r => ({r, stops: c.U.ids(r.data?.stops).map(pl).filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon))})).filter(x => x.stops.length);
        host.innerHTML = L.length ? `${c.U.mapHtml(L.flatMap(x => x.stops.map(p => ({lat: p.lat, lon: p.lon, label: `${p.name} · ${x.r.title}`}))), L.filter(x => x.stops.length > 1).map((x, i) => ({coords: x.stops.map(p => [p.lat, p.lon]), color: cols[i % 4]})), {height: 420})}` : c.U.empty('Ajoute les étapes (des lieux placés sur la carte) à chaque voyage.', '✈️');
    }};
    V.chrono = {icon: '⏳', label: 'Chronologie', render(host, c) {
        const L = c.recs.slice().sort((a, b) => (a.data?.from || a.date || '').localeCompare(b.data?.from || b.date || ''));
        const by = {}; L.forEach(r => { const y = (r.data?.from || r.date || '').slice(0, 4) || '—'; (by[y] = by[y] || []).push(r); });
        host.innerHTML = L.length ? `<ol class="cv-timeline">${Object.entries(by).map(([y, l]) => `<li><b>${c.U.esc(y)}</b> ${l.map(r => `${open(c, r)} <small class="muted">${c.U.esc([c.U.dFr(r.data?.from), names(c, r.data?.who)].filter(Boolean).join(' · '))}</small>`).join(' · ')}</li>`).join('')}</ol>` : c.U.empty('＋ Voyage : où, quand, avec qui.', '✈️');
    }};
    /* ═════════ 🎪 les membres ═════════ */
    V.membres = {icon: '🙋', label: 'Membres et fêtes', render(host, c) {
        const M = tTypeRecs(c, 'asso').flatMap(r => c.entsOf(r.id).filter(e => e.data?.e === 'membre').map(e => ({r, e})));
        const F0 = tTypeRecs(c, 'fete');
        host.innerHTML = `${M.length ? table(c, ['Association', 'Qui', 'Rôle', 'Années'], M.map(({r, e}) => row([open(c, r), c.U.esc(names(c, e.data?.who)), c.U.esc(e.data?.role || ''), c.U.esc([e.data?.from_y, e.data?.to_y].filter(Boolean).join(' – '))]))) : c.U.empty('Ouvre une association, ＋ Membre.', '🙋')}${F0.length ? sec(c, '🎪', 'Les fêtes du village', `<ul class="cv-list">${F0.map(r => `<li>${open(c, r)} <small class="muted">${c.U.esc(r.data?.when || '')}</small></li>`).join('')}</ul>`) : ''}`;
    }};
    /* ═════════ 📔 mon journal ═════════ */
    V.un_an = {icon: '🕰️', label: 'Il y a un an', render(host, c) {
        const L = K.yearAgo(ents(c, 'jour').map(e => ({...e})), c.today);
        host.innerHTML = L.length ? L.map(e => sec(c, '🕰️', c.U.T('Le {d}', {d: c.U.dFr(e.date)}), `${e.data?.word ? `<p class="cv-big">« ${c.U.esc(e.data.word)} »</p>` : ''}${e.data?.text ? `<p class="cv-text">${c.U.esc(e.data.text)}</p>` : ''}${e.data?.grateful ? `<p class="cv-text">🙏 ${c.U.esc(e.data.grateful)}</p>` : ''}`)).join('') : `<p class="cv-empty muted"><span aria-hidden="true">🕰️</span> ${c.U.esc(c.U.T('Rien écrit un {d} les années d’avant. La mémoire de demain commence aujourd’hui.', {d: c.U.dFr(c.today).replace(/ \d{4}$/, '')}))}</p>`;
    }};
    V.humeur = {icon: '🌤️', label: 'Humeur', render(host, c) {
        const from = K.addDays(c.today, -90), L = ents(c, 'jour').filter(e => e.date >= from && K.num(e.data?.mood) > 0).sort((a, b) => a.date.localeCompare(b.date));
        host.innerHTML = L.length > 1 ? drawn(c, c.U.chart([{label: c.U.T('Humeur'), points: L.map(e => [new Date(e.date).getTime() / 864e5, K.num(e.data.mood)])}], {title: c.U.T('Mon humeur, 90 jours'), yMin: 0}), c.U.T('Mon humeur, 90 jours')) : c.U.empty('Note ton humeur (★) dans la page du jour pour voir la courbe.', '🌤️');
    }};
})();
