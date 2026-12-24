/* LCNDA — 🧩 Des trouvailles, suite : « 📬 À vérifier » (les arrivages qui attendent), « 🗂 Ce qui est arrivé » (rangé mais pas encore vu
 * sur l'acte, puis l'historique : rouvrir, tout reprendre, retirer), « ⚙️ Réglages », et la marque « 🤖 à vérifier » sur la fiche.
 * Chargé avec heritage-trouvailles.js (groupe « trouvailles »). Rien ne part sur Internet d'ici. Essai : tests/test-trouvailles.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT, M = ext?.trouvailles; if (!M || M.views.wait) return;
    const {X, T, H, esc, pl, pc, get, post, say, oops, day} = M, UI = () => window.LCNDA_UI || {}, A = () => window.LCNDA_APP || {};
    const undo = (msg, fn) => A().undoToast?.(msg, {undo: fn});
    /** redessiner cette vue si elle est encore à l'écran (après un « ↶ Annuler », on est peut-être ailleurs) */
    const redo = k => { if (M.view() === k) M.go(k); else M.state(); };
    /** une vue prend la place : son propre cadre (ses clics partent avec lui), et on sait si elle est encore à l'écran */
    function frame(b, cls = '') { b.innerHTML = `<div class="trv-view ${cls}"></div>`; const w = b.firstElementChild; return {w, ok: () => w.isConnected, wait: () => { w.innerHTML = UI().spinner(T('Ouverture…')); }}; }
    const press = (w, map) => w.addEventListener('click', async e => {
        const b = e.target.closest('[data-tb]'); if (!b || !w.contains(b) || b.disabled) return; const f = map[b.dataset.tb]; if (!f) return; e.preventDefault(); b.disabled = true;
        try { await f(b, Number(b.dataset.id) || 0); } catch (x) { oops(x); } finally { b.disabled = false; }
    });
    const whoOf = l => `${X.WHO[l.who]?.[0] || '🤖'} ${esc(l.who_name || T(X.WHO[l.who]?.[1] || 'Une IA'))}`;
    const VIA = {coller: '', fichier: '📎 par un fichier', lien: '🔗 déposé par le lien', cle: '🔑 cherché avec ta clé'};
    const about = l => (l.person ? `<button type="button" class="trv-lk" data-tb="fiche" data-id="${l.person.id}">👤 ${esc(l.person.name)}</button>${l.person.years ? ` <small>${esc(l.person.years)}</small>` : ''}` : l.investigation ? `🕵️ ${esc(l.investigation.title)}` : `<i>${esc(T('Pas encore de fiche choisie'))}</i>`);
    const head = l => `<div><b>${whoOf(l)}</b> · ${about(l)}</div><div class="trv-nums"><span>📅 ${esc(day(l.date) || day(l.at))}</span>${VIA[l.via] ? `<span>${esc(T(VIA[l.via]))}</span>` : ''}`;
    const goFiche = (b, id) => M.openPerson(id);

    /* ═════════ 📬 à vérifier ═════════ */
    M.views.wait = async b => {
        const {w, ok, wait} = frame(b); wait(); const c = await M.state(); if (!ok()) return; const L = (c.list || []).filter(l => l.n.a_verifier > 0);
        w.innerHTML = L.length ? `<p class="trv-hint">${esc(T('Ces lignes attendent : rien n’est encore sur tes fiches.'))}</p>${L.map(l => `<article class="trv-lot">${head(l)}<span><b>${esc(pl(l.n.a_verifier, 'ligne à vérifier', 'lignes à vérifier'))}</b></span>${l.n.range ? `<span>${esc(pl(l.n.range, 'ligne déjà rangée', 'lignes déjà rangées'))}</span>` : ''}</div><div class="trv-line"><button type="button" class="button" data-tb="ouvrir" data-id="${l.id}">${esc(T('Vérifier ▸'))}</button><button type="button" class="button secondary small" data-tb="ecarter" data-id="${l.id}">${esc(T('Écarter le reste'))}</button></div></article>`).join('')}`
            : A().empty(T('Rien à vérifier.'), {icon: '📬', hint: T('Ce que tu gardes pour plus tard, et ce que le lien dépose, arrive ici.'), action: {label: T('＋ Coller une réponse'), attrs: 'data-tb="nouveau"'}});
        press(w, {fiche: goFiche, nouveau: () => M.go('new'), ouvrir: (_, id) => M.reopen(id), ecarter: async (_, id) => {
            const r = await get('trv_lot', {id}), ids = r.items.filter(x => x.state === 'a_verifier').map(x => x.id); if (!ids.length) return; await post('trv_write', {op: 'ecarter', ids, on: true}); await M.views.wait(b);
            undo(T('{n} : elles restent dans « 🗂 Ce qui est arrivé ».', {n: pl(ids.length, 'ligne écartée', 'lignes écartées')}), async () => { await post('trv_write', {op: 'ecarter', ids, on: false}); redo('wait'); }); }});
    };

    /* ═════════ 🗂 ce qui est arrivé ═════════ */
    const fromLine = i => { const s = M.srcLine(i.row.source || {}); return [i.who_name || (X.WHO[i.who] ? T(X.WHO[i.who][1]) : ''), day(i.date), s].filter(Boolean).join(' · '); };
    /** « Profession : Sabotier → Henri MAZAUD » ; sur sa propre fiche, le nom ne se répète pas */
    const titleOf = (i, name = '') => { const t = i.label || i.row.texte || M.named(i.row), end = ` → ${name}`; return name && t.endsWith(end) ? t.slice(0, -end.length) : t; };
    async function seen(ids, on) { await post('trv_write', {op: 'vu', ids, on}); M.state(); }
    M.views.log = async b => {
        const {w, ok, wait} = frame(b); wait(); let t, c; try { [t, c] = await Promise.all([get('trv_todo'), M.state()]); } catch (e) { if (ok()) w.innerHTML = UI().notice('error', e.message); return; } if (!ok()) return;
        const people = M.S().id.apporte ? t.people.filter(p => p.items.length) : [], lots = c.list || [], n = people.reduce((s, p) => s + p.items.length, 0);
        const card = p => `<article class="trv-lot"><div class="trv-line"><b>${p.person ? `<button type="button" class="trv-lk" data-tb="fiche" data-id="${p.person.id}">👤 ${esc(p.person.name)}</button>` : esc(T('Sans fiche'))}</b>${p.person?.years ? `<small>${esc(p.person.years)}</small>` : ''}${p.items.length > 1 ? `<button type="button" class="button secondary small" data-tb="tous" data-id="${p.person?.id || 0}">${esc(T('✓ Tout vu pour cette fiche'))}</button>` : ''}</div><ul class="trv-list">${p.items.map(i => `<li><span>${M.icon(i.row)} <b>${esc(titleOf(i, p.person?.name))}</b><br><small class="trv-d">${esc(fromLine(i))}</small></span><button type="button" class="button secondary small" data-tb="vu" data-id="${i.id}">${esc(T('✓ Vu sur l’acte'))}</button></li>`).join('')}</ul></article>`;
        const NAMES = [['range', 'rangée', 'rangées'], ['a_verifier', 'à vérifier', 'à vérifier'], ['deja', 'déjà connue', 'déjà connues'], ['ecarte', 'écartée', 'écartées']];
        w.innerHTML = `${M.S().id.apporte ? `<section class="trv-card"><h2>${esc(T('Pas encore vu sur l’acte'))}${n ? ` <b class="trv-n">${n}</b>` : ''}</h2><p class="trv-hint">${esc(T('C’est rangé sur tes fiches, avec la marque. Quand tu l’as relu sur l’acte lui-même, coche-le : la marque s’en va.'))}</p>${people.length ? people.map(card).join('') : `<p>${esc(T('Tout est vu.'))}</p>`}</section>` : ''}
            <section class="trv-card"><h2>${esc(T('Tous les arrivages'))}</h2>${lots.length ? lots.map(l => `<article class="trv-lot">${head(l)}${NAMES.filter(([k]) => l.n[k]).map(([k, un, des]) => `<span>${esc(pl(l.n[k], un, des))}</span>`).join('')}${l.medias ? `<span>${esc(pl(l.medias, 'image', 'images'))}</span>` : ''}</div><div class="trv-line"><button type="button" class="button secondary small" data-tb="ouvrir" data-id="${l.id}">${esc(T('Rouvrir ▸'))}</button>${l.raw ? `<button type="button" class="button secondary small" data-tb="texte" data-id="${l.id}">${esc(T('💬 Relire'))}</button>` : ''}${l.n.range ? `<button type="button" class="button secondary small" data-tb="reprendre" data-id="${l.id}">${esc(T('↶ Tout reprendre'))}</button>` : ''}<button type="button" class="button secondary small" data-tb="retirer" data-id="${l.id}">${esc(T('✕ Retirer de la liste'))}</button></div></article>`).join('') : `<p>${esc(T('Rien n’est encore arrivé.'))}</p>`}<p class="trv-hint">${esc(T('« Tout reprendre » enlève de tes fiches ce que cet arrivage y a mis. « Retirer de la liste » ne touche pas à tes fiches.'))}</p></section>`;
        const again = () => redo('log');
        press(w, {fiche: goFiche, ouvrir: (_, id) => M.reopen(id),
            vu: async (x, id) => { await seen([id], true); again(); undo(T('Vu sur l’acte : la marque est enlevée.'), async () => { await seen([id], false); again(); }); },
            tous: async (x, id) => { const ids = people.find(p => (p.person?.id || 0) === id)?.items.map(i => i.id) || []; await seen(ids, true); again(); undo(T('{n} sur l’acte.', {n: pl(ids.length, 'ligne vue', 'lignes vues')}), async () => { await seen(ids, false); again(); }); },
            reprendre: async (x, id) => { const l = lots.find(y => y.id === id); let r = null; await ask({title: T('Tout reprendre ?'), body: `<p>${H('À enlever de tes fiches : {n}, avec les personnes, les images et les sources créées à ce moment-là. Ce que tu as changé toi-même depuis reste.', {n: `<b>${esc(pl(l.n.range, 'ligne rangée', 'lignes rangées'))}</b>`})}</p><p>${esc(T('Les lignes retournent dans « 📬 À vérifier » : tu pourras les ranger à nouveau.'))}</p>`, ok: T('↶ Tout reprendre'), run: async () => { r = await M.back(id); again(); }}); if (r && !M.kept(r)) say(T('{n} : c’est comme avant.', {n: pl(r.undone, 'ligne reprise', 'lignes reprises')})); },
            retirer: async (x, id) => { await post('trv_write', {op: 'retirer', lot_id: id}); again(); M.state(); undo(T('Retiré de la liste. Tes fiches n’ont pas bougé.'), async () => { await post('trv_write', {op: 'remettre', lot_id: id}); again(); }); },
            texte: async (x, id) => { const r = await get('trv_lot', {id, raw: 1}); show({eyebrow: T('💬 La conversation'), title: `${r.lot.who_name || T(X.WHO[r.lot.who]?.[1] || 'Une IA')} · ${day(r.lot.date)}`, body: `<p class="trv-hint">${esc(T('🔒 Gardée pour toi : elle n’est jamais publiée ni donnée aux invités.'))}</p><textarea class="trv-code" rows="18" readonly>${esc(r.raw || '')}</textarea>`}); }});
    };
    const show = o => ext.openDialog({wide: true, submitLabel: T('Fermer'), onSubmit: async () => true, ...o, body: `<div class="trv-dlg">${o.body}</div>`});
    const ask = ({title, body, ok, run}) => new Promise(res => ext.openDialog({eyebrow: '🧩', title, body: `<div class="trv-dlg">${body}</div>`, submitLabel: ok, onSubmit: async () => { try { await run(); } catch (e) { oops(e); return false; } return true; }, onOpen: d => (d || document.querySelector('dialog[open]'))?.addEventListener('close', () => res(), {once: true})}) || res());

    /* ═════════ ⚙️ réglages ═════════ */
    const RADIOS = {
        ou: ['Où ranger les faits', [['fiche', '👤 Sur la fiche de la personne', 'tu les retrouves en ouvrant la fiche', 'mélangés à tes faits déjà vérifiés, avec une marque'], ['enq', '🕵️ Dans une enquête', 'la fiche ne change pas tant que tu cherches', 'à ranger plus tard'], ['deux', '👤🕵️ Aux deux endroits', 'la preuve dans l’enquête, le fait sur la fiche', 'deux endroits à relire']]],
        co: ['Ce qui est coché au départ', [['src', 'Ce qui a une source', 'prudent et rapide', 'le reste demande un clic'], ['rien', 'Rien', 'tu décides de tout', 'plus long'], ['tout', 'Tout ce qui est nouveau', 'un seul clic', 'des lignes sans preuve entrent aussi, marquées']]],
        cv: ['La conversation elle-même', [['ext', 'Garder seulement les phrases utiles', 'on sait d’où ça vient', 'le reste n’est pas gardé'], ['tout', 'La garder en entier', 'tout relire dans dix ans', 'plus lourd ; elle reste confidentielle, jamais publiée'], ['non', 'Ne rien garder', 'plus léger', 'tu ne sauras plus ce que l’IA a dit']]],
        df: ['Quand ce n’est pas pareil', [['ask', 'Me demander', 'rien n’est remplacé sans toi', 'un choix par ligne'], ['mine', 'Garder ce que j’ai, noter l’autre', 'ta fiche ne bouge pas', 'l’erreur était peut-être chez toi'], ['both', 'Garder les deux', 'chaque version avec sa source', 'deux dates sur la fiche']]]};
    const IDEAS = [['sait', '🔁 Donner à l’IA ce que tu sais déjà', 'l’IA ne refait pas ce qui est fait', 'à relire avant de coller ; jamais une personne vivante'], ['deux', '⚖️ Comparer deux IA', 'on voit ce qu’elles disent toutes les deux, et ce qu’une seule affirme', 'deux IA peuvent se tromper pareil'], ['liens', '🔗 Vérifier les liens', 'une adresse inventée se voit tout de suite', 'demande Internet'], ['journal', '📓 Une ligne dans le journal des recherches', 'tu sais ce que tu as déjà demandé', 'une ligne de plus par conversation'], ['apporte', '🗂 « Pas encore vu sur l’acte »', 'rien ne reste sans preuve par oubli', 'une liste de plus à regarder']];
    const GUARD = ['Une IA, comme un cousin, peut se tromper, et même inventer une cote. Chaque ligne garde la phrase lue et l’endroit où la relire.', '« Déduit » n’est jamais une preuve : la ligne va dans les pistes.', 'Rien n’est remplacé sans que tu le dises.', 'Une personne peut-être vivante : la ligne arrive décochée, avec un cadenas ; ni invité, ni export ne la voit.', 'La conversation est confidentielle, et n’est jamais publiée.', 'Coller et vérifier se font sans Internet. Un lien ne s’ouvre que si tu cliques.'];
    const LG = {'français': 'Français', anglais: 'Anglais', espagnol: 'Espagnol', allemand: 'Allemand', italien: 'Italien'};
    const radios = k => { const [t, L] = RADIOS[k], v = M.S()[k]; return `<fieldset class="trv-radios"><legend>${esc(T(t))}</legend>${L.map(([x, l, a, z]) => `<label><input type="radio" name="trv-${k}" value="${x}" ${v === x ? 'checked' : ''}><span><b>${esc(T(l))}</b>${pc(a, z)}</span></label>`).join('')}</fieldset>`; };
    const check = (attr, on, label, small = '') => `<label class="trv-cb"><input type="checkbox" ${attr} ${on ? 'checked' : ''}><span>${label}${small}</span></label>`;
    let advOpen = false;
    M.views.set = b => {
        const {w} = frame(b), S = M.S();
        w.innerHTML = `<section class="trv-card"><h2>${esc(T('⚙️ Réglages'))}</h2>${radios('ou')}${radios('co')}${radios('cv')}
            <details class="trv-adv" ${advOpen ? 'open' : ''}><summary>${esc(T('⚙️ Réglages avancés'))}</summary>
                <h3>${esc(T('La marque'))}</h3><div class="trv-ed"><label class="is-w">${esc(T('Les mots'))}<input type="text" maxlength="40" data-ts="mk" value="${esc(S.mk)}"></label><div class="trv-line is-w"><span>${esc(T('Couleur'))}</span><span data-ts-col></span><span data-ts-see></span></div>${check('data-ts="mkv"', S.mkv, esc(T('Montrer la marque sur la fiche')))}${check('data-ts="mkw"', S.mkw, esc(T('L’enlever quand je coche « Vu sur l’acte »')))}</div>
                <h3>${esc(T('Ce que j’accepte'))}</h3><div class="trv-cks">${X.KINDS.map(([k, l]) => check(`data-ts-ty="${k}"`, S.ty[k], esc(T(l)))).join('')}</div>
                ${radios('df')}
                <h3>${esc(T('La consigne'))}</h3><div class="trv-ed"><label>${esc(T('Langue de la réponse'))}<select data-ts="lg">${X.LANGS.map(l => `<option value="${esc(l)}" ${S.lg === l ? 'selected' : ''}>${esc(T(LG[l] || l))}</option>`).join('')}</select></label><label class="is-w">${esc(T('Une phrase en plus'))}<input type="text" maxlength="300" data-ts="pl" value="${esc(S.pl)}" placeholder="${esc(T('Ex. : ajoute aussi les noms des témoins'))}"></label></div>
            </details>
            <p><button type="button" class="button secondary small" data-tb="depart">${esc(T('↺ Remettre comme au départ'))}</button></p></section>
            <section class="trv-card"><h2>${esc(T('En plus'))}</h2><p class="trv-hint">${esc(T('Décoche ce que tu ne veux pas.'))}</p>${IDEAS.map(([k, l, a, z]) => check(`data-ts-id="${k}"`, S.id[k], `<b>${esc(T(l))}</b>`, pc(a, z))).join('')}</section>
            <section class="trv-card"><h2>${esc(T('Les garde-fous'))}</h2><ul class="trv-how">${GUARD.map(g => `<li>${esc(T(g))}</li>`).join('')}</ul></section>`;
        const see = () => { const o = w.querySelector('[data-ts-see]'), m = document.createElement('span'); M.markEl(m, 'ia'); o.replaceChildren(m); };
        const col = UI().colorField({name: 'trv-mkc', value: S.mkc}); w.querySelector('[data-ts-col]').replaceChildren(col); (col.input || col).addEventListener('input', () => { M.saveS({mkc: (col.input || col).value}); see(); }); (col.input || col).addEventListener('change', () => { M.saveS({mkc: (col.input || col).value}); see(); }); see();
        w.querySelector('.trv-adv').addEventListener('toggle', e => { advOpen = e.target.open; });
        w.addEventListener('input', e => { const k = e.target.dataset?.ts; if (k === 'mk' || k === 'pl') { M.saveS({[k]: e.target.value}); if (k === 'mk') see(); } });
        w.addEventListener('change', e => { const x = e.target, k = x.dataset?.ts, S0 = M.S();
            if (x.type === 'radio' && /^trv-(ou|co|cv|df)$/.test(x.name)) { M.saveS({[x.name.slice(4)]: x.value}); M.recheck(); }
            else if (x.dataset?.tsTy) { M.saveS({ty: {...S0.ty, [x.dataset.tsTy]: x.checked ? 1 : 0}}); M.recheck(); } else if (x.dataset?.tsId) { M.saveS({id: {...S0.id, [x.dataset.tsId]: x.checked ? 1 : 0}}); M.state(); }
            else if (k === 'mkv' || k === 'mkw') M.saveS({[k]: x.checked}); else if (k === 'lg') M.saveS({lg: x.value}); });
        press(w, {depart: () => { const old = JSON.parse(JSON.stringify(M.S())); M.saveS(JSON.parse(JSON.stringify(X.DEF))); M.recheck(); M.go('set'); undo(T('Les réglages sont comme au départ.'), async () => { M.saveS(old); M.recheck(); redo('set'); }); }});
    };

    /* ═════════ la marque sur la fiche ═════════ */
    const srcHtml = i => { const s = i.row.source || {}, L = [[T('Trouvé par'), i.who_name || T(X.WHO[i.who]?.[1] || 'Une IA')], [T('Le'), day(i.date)], [T('Où'), M.srcLine(s)], [T('Comment'), T(X.VU[i.row.vu || '']?.[1] || '')]].filter(x => x[1]);
        return `<p><b>${M.icon(i.row)} ${esc(titleOf(i))}</b></p>${L.map(([a, z]) => `<div class="trv-ev"><b>${esc(a)}</b><span>${esc(z)}</span></div>`).join('')}${i.row.citation ? `<p>${esc(T('La phrase lue :'))}</p><blockquote class="trv-q">« ${esc(i.row.citation)} »</blockquote>` : ''}${/^https?:\/\//i.test(s.adresse || '') ? `<p><a class="trv-lk" href="${esc(s.adresse)}" target="_blank" rel="noopener noreferrer nofollow">${esc(T('Ouvrir la page ↗'))}</a></p>` : ''}`; };
    const visible = d => { const S = M.S(); return (d.trouvailles || []).filter(m => !m.gone && (!m.seen || !S.mkw)); };
    async function setSeen(d, list, on) { await seen(list.map(m => m.id), on); list.forEach(m => { m.seen = on ? 1 : 0; }); mark(d); }
    function menu(el, d, m) {
        UI().menuAt(el, [
            m.seen ? {icon: '↺', label: T('Remettre « à vérifier »'), run: () => setSeen(d, [m], false).catch(oops)} : {icon: '✓', label: T('Je l’ai vu sur l’acte'), help: T('La marque s’en va.'), run: () => setSeen(d, [m], true).then(() => undo(T('Vu sur l’acte : la marque est enlevée.'), () => setSeen(d, [m], false))).catch(oops)},
            {icon: '📚', label: T('D’où ça vient'), run: () => show({eyebrow: T('🧩 D’où ça vient'), title: M.named(m.row), wide: false, body: srcHtml(m)})},
            {icon: '📬', label: T('Voir tout l’arrivage'), run: () => ext.rangerTrouve.open('trouvailles', {lot: m.lot})},
            {icon: '↶', label: T('L’enlever de la fiche'), help: T('La ligne retourne dans « 📬 À vérifier ».'), danger: true, run: async () => { try { const r = await post('trv_write', {op: 'annuler', lot_id: m.lot, ids: [m.id]}); if (r.still?.includes(m.id)) return say(T('Gardé : tu l’as changé toi-même sur la fiche.')); m.gone = 1; say(T('Enlevé de la fiche. La ligne est dans « 📬 À vérifier ».')); M.kept(r); A().state && (A().state.peopleDirty = true); A().selectPerson?.(Number(d.person.id)); } catch (e) { oops(e); } }}], {title: titleOf(m, nameOf(d))});
    }
    const nameOf = d => (d.trouvailles || []).nom || [d.person.first_name, d.person.last_name].filter(Boolean).join(' ');
    const markBtn = (d, m, short) => { const x = document.createElement('button'); x.type = 'button'; M.markEl(x, m.who, m.seen ? T('✓ vu sur l’acte') : ''); x.dataset.trvMark = m.id; x.title = titleOf(m, nameOf(d)); if (short) x.setAttribute('aria-label', `${x.textContent} : ${x.title}`); x.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); menu(x, d, m); }); return x; };
    /** décorer la fiche affichée : une marque sur chaque fait arrivé, et un bandeau qui compte et montre le reste */
    let listOpen = 0;
    function mark(d) {
        const page = document.querySelector('#workspace .person-page'), pid = Number(d?.person?.id) || 0; if (!page || !pid || Number(page.dataset.sheetId || pid) !== pid) return;
        M.readS && Object.assign(M.S(), M.readS()); const S = M.S(), L = S.mkv ? visible(d) : [], by = new Map(L.filter(m => m.event_id).map(m => [m.event_id, m]));
        const same = JSON.stringify([S.mk, S.mkc]), keep = (x, m) => m && x.dataset.trvMark === String(m.id) && x.dataset.sig === `${m.seen}${same}`;
        page.querySelectorAll('.event-row [data-trv-mark]').forEach(x => { if (!keep(x, by.get(Number(x.closest('.event-row').dataset.eventId)))) x.remove(); });
        page.querySelectorAll('.event-row[data-event-id]').forEach(r => { const m = by.get(Number(r.dataset.eventId)); if (!m || r.querySelector('[data-trv-mark]')) return; const at = r.querySelector('.item-title-row > strong') || r.querySelector('.event-content'); if (!at) return; const x = markBtn(d, m, true); x.dataset.sig = `${m.seen}${same}`; at.matches('strong') ? at.insertAdjacentElement('afterend', x) : at.prepend(x); });
        const todo = L.filter(m => !m.seen), had = page.querySelector('[data-trv-fiche]'), sig = JSON.stringify([todo.map(m => m.id), listOpen === pid, same]); if (had && todo.length && had.dataset.sig === sig) return; had?.remove(); if (!todo.length) return; // rappelée pour chaque bloc qui arrive en défilant : rien ne bouge si rien n’a changé
        const n = document.createElement('div'); n.className = 'trv-fiche'; n.dataset.trvFiche = pid; n.dataset.sig = sig; n.style.setProperty('--trv-mk', S.mkc);
        n.innerHTML = `<span>🧩 <b>${esc(todo.length > 1 ? T('{n} choses à vérifier sur cette fiche', {n: todo.length}) : T('1 chose à vérifier sur cette fiche'))}</b> <small>${esc(T('Trouvées par quelqu’un d’autre, pas encore vues sur l’acte.'))}</small></span><button type="button" class="button secondary small" data-tf="liste" aria-expanded="${listOpen === pid}">${esc(listOpen === pid ? T('Replier') : T('Les voir ▾'))}</button>${listOpen === pid ? `<ul>${todo.map(m => `<li><span>${M.icon(m.row)} ${esc(titleOf(m, nameOf(d)))}<br><small>${esc(fromLine(m))}</small></span><button type="button" class="button secondary small" data-tf="vu" data-id="${m.id}">${esc(T('✓ Vu sur l’acte'))}</button><button type="button" class="button secondary small" data-tf="plus" data-id="${m.id}" aria-label="${esc(T('Autres gestes'))}">⋯</button></li>`).join('')}${todo.length > 1 ? `<li><span></span><button type="button" class="button secondary small" data-tf="tous">${esc(T('✓ Tout est vu'))}</button></li>` : ''}</ul>` : ''}`;
        n.addEventListener('click', async e => { const b = e.target.closest('[data-tf]'); if (!b) return; const m = todo.find(x => x.id === Number(b.dataset.id)), k = b.dataset.tf;
            if (k === 'liste') { listOpen = listOpen === pid ? 0 : pid; mark(d); page.querySelector('[data-tf="liste"]')?.focus(); return; } if (k === 'plus') return menu(b, d, m);
            const list = k === 'tous' ? todo : [m]; b.disabled = true; try { await setSeen(d, list, true); undo(list.length > 1 ? T('{n} sur l’acte.', {n: pl(list.length, 'ligne vue', 'lignes vues')}) : T('Vu sur l’acte : la marque est enlevée.'), () => setSeen(d, list, false)); } catch (x) { b.disabled = false; oops(x); } });
        (page.querySelector('.pa-family-bar') || page.querySelector('.relations-strip') || page.querySelector('.person-hero'))?.insertAdjacentElement('afterend', n);
    }
    M.mark = mark; M.show = show; M.ask = ask; M.frame = frame; M.press = press; M.check = check;
    M.refreshMarks = () => { const st = A().state; if (st?.module === 'personnes' && st.currentPersonId) A().selectPerson?.(st.currentPersonId); };
})();
