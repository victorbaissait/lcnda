/* LCNDA — ☢ Le bunker, extension C : l'écran (le moteur est dans heritage-bunker-plusC-moteur.js ; style : assets/css/bunker-plusC.css).
 * Branché sur les points d'accroche de l'écran du bunker (ext.bunkerUI : start, more, world, side) :
 *  📖 le journal de bord (page par page, ← →), le livret à imprimer et « 📐 Améliorer dans l'atelier de mise en page » (ext.layoutKit) ;
 *  🧱 arranger : agrandir un étage (＋ au bout de l'étage, « ↶ Annuler »), déplacer au clavier (Alt + flèches sur une installation) ;
 *  🏘️ le grand départ : la liste de ce qu'il faut, puis l'écran de fin (récit et bilan) ;
 *  🎁 l'héritage : à la fin d'une partie, garder une chose pour la suivante (localStorage « lcnda-bunker-heritage », jamais en base) ;
 *  👨‍👩‍👧 la lignée du bunker : l'arbre des générations, le chef qui a pris la relève.
 */
(() => {
    'use strict';
    const B = () => window.LCNDA_BUNKER, C = () => window.LCNDA_BUNKER?.plusC;
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    if (!B() || !C() || C().ui) return;
    C().ui = true;
    const X = ext.bunkerUI = ext.bunkerUI || {}; ['start', 'more', 'world', 'side'].forEach(k => { X[k] = Array.isArray(X[k]) ? X[k] : []; });
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s);
    const toast = (m, k, o) => A()?.toast?.(m, k, o);
    const G = () => X.game?.();
    const redraw = () => X.redraw?.();
    const meOf = g => g.people.find(p => p.me) || g.people[0];

    /* ═════════ 🎁 L'héritage, gardé sur cet ordinateur ═════════ */
    const HKEY = 'lcnda-bunker-heritage'; // « lcnda- » comme les parties : jamais recopié dans la base
    const hRead = () => { try { const o = JSON.parse(localStorage.getItem(HKEY) || '{}'); return {keep: C().cleanHeritage(o.keep), past: (Array.isArray(o.past) ? o.past : []).map(C().cleanHeritage).filter(Boolean).slice(-10)}; } catch (_) { return {keep: null, past: []}; } };
    const hWrite = o => { try { localStorage.setItem(HKEY, JSON.stringify(o)); return true; } catch (_) { return false; } };
    C().pending = () => hRead().keep;
    C().consumed = () => { const o = hRead(); if (o.keep) { o.past.push(o.keep); o.keep = null; hWrite(o); } };
    const KIND_L = {objet: '🛠️ Un objet', plan: '📐 Un plan', savoir: '🎓 Un savoir', coffre: '🧳 Un objet du coffre'};
    const hTxt = h => `${i18n(KIND_L[h.kind] || '')} : « ${h.title} »${h.who ? ` (${h.who})` : ''}`;

    /* ═════════ L'accueil : les interrupteurs de la nouvelle partie ═════════ */
    const OPTS = [['journal', '📖 Journal de bord', 'une page par jour écrite toute seule, à lire et imprimer'], ['agrandir', '🧱 Agrandir le bunker', 'jusqu’à 3 places de plus par étage, contre des matériaux'],
        ['depart', '🏘️ Le grand départ', 'une fin possible : quitter l’abri pour fonder un village, quand on est prêt'], ['lignee', '👨‍👩‍👧 Plusieurs générations', 'les enfants apprennent et prennent la relève ; l’arbre de la lignée (avec 🧓 Vieillir, ils grandissent)'],
        ['heritage', '🎁 Héritage', 'garder une chose d’une partie pour la suivante']];
    X.start.push(form => {
        const tu = form.querySelector('input[name="bk_tuto"]')?.closest('label'); if (!tu || form.querySelector('[data-bkc-start]')) return;
        const k = hRead().keep;
        tu.insertAdjacentHTML('afterend', `<div data-bkc-start>${OPTS.map(([o, l, d]) => `<label class="checkbox-line"><input type="checkbox" name="bk_${o}" checked> ${esc(i18n(l))} <small class="muted">(${esc(i18n(d))})</small></label>`).join('')}
            ${k ? `<p class="bkc-heirline">${esc(i18n('🎁 De la partie d’avant ({from}) : {what}. Elle servira dans cette partie si « Héritage » est coché.', {from: k.from || '…', what: hTxt(k)}))}</p>` : ''}</div>`);
    });

    /* ═════════ Le menu ⋯ ═════════ */
    X.more.push(g => {
        const o = g.opt || {}, out = [];
        out.push({icon: '📖', label: i18n('Journal de bord'), help: o.journal ? i18n('{n} pages', {n: C().pages(g).length}) : i18n('option éteinte (⚙️ Réglages)'), run: () => openJournal(-1)});
        out.push({icon: '🧱', label: i18n('Arranger le bunker'), help: i18n('déplacer, agrandir un étage'), run: () => X.overlay(arrangeHtml())});
        if (o.depart && !g.over) out.push({icon: '🏘️', label: i18n('Le grand départ…'), help: C().departReady(g) ? i18n('vous êtes prêts') : i18n('ce qu’il faut pour partir'), run: () => X.overlay(departHtml())});
        if (o.lignee) out.push({icon: '🌳', label: i18n('La lignée du bunker'), help: i18n('les générations, qui a pris la relève'), run: () => X.overlay(lineHtml())});
        if (o.heritage && g.over) out.push({icon: '🎁', label: i18n('Garder une chose pour la prochaine partie…'), run: () => X.overlay(heirHtml())});
        if (C().ensure(g).depart) out.push({icon: '📜', label: i18n('Le récit du départ'), run: () => X.overlay(endHtml())});
        return out;
    });

    /* ═════════ Le dessin du bunker : ＋ au bout des étages, la fin de partie ═════════ */
    let lastSlot = null; // [fi, si] : l'installation qui avait le focus (le bunker se redessine sans cesse : on le lui rend)
    X.world.push((w, g) => {
        const grow = g.opt?.agrandir && !g.over;
        w.querySelectorAll('.bk-floor').forEach((fl, fi) => {
            const sl = fl.querySelector('.bk-slots'), f = g.floors[fi]; if (!sl || !f) return;
            const more = grow && f.slots.length < B().SLOTS + C().GROW_MAX, n = f.slots.length + (more ? 1 : 0);
            if (n > B().SLOTS) { sl.classList.add('bkc-wide'); sl.style.setProperty('--bkc-n', String(n)); }
            if (more) {
                const err = C().canGrow(g, fi), txt = costTxt(g, C().growCost(g, fi));
                sl.insertAdjacentHTML('beforeend', `<button type="button" class="bk-slot bkc-grow${err ? ' is-off' : ''}" data-bkc="grow" data-f="${fi}" title="${esc(i18n('Agrandir l’étage −{f} : une place de plus ({cost})', {f: fi + 1, cost: txt}))}${err ? ` — ${esc(err)}` : ''}" aria-label="${esc(i18n('Agrandir l’étage −{f}', {f: fi + 1}))}"><span class="bk-ico">🧱</span><span class="bk-name">${esc(i18n('＋ une place'))}</span></button>`);
            }
        });
        if (g.over) {
            const ov = w.querySelector('.bk-over'), c = C().ensure(g);
            if (ov && c.depart) ov.innerHTML = `<b>${esc(i18n('🏘️ Le village de {name}', {name: c.depart.name}))}</b><p>${esc(i18n('{n} habitants ont quitté le bunker le jour {d} pour fonder un village.', {n: c.depart.pop, d: c.depart.d}))}</p>
                <button type="button" class="button" data-bkc="end">${esc(i18n('📜 Le récit et le bilan'))}</button>${g.opt?.journal ? `<button type="button" class="button secondary" data-bkc="journal">${esc(i18n('📖 Journal de bord'))}</button>` : ''}<button type="button" class="button secondary" data-bk="gazette">📰 ${esc(i18n('Lire la gazette'))}</button><button type="button" class="button secondary" data-bk="menu">${esc(i18n('↩ Revenir aux parties'))}</button>`;
            if (ov && g.opt?.heritage && !ov.querySelector('[data-bkc="heir"]')) ov.insertAdjacentHTML('beforeend', `<button type="button" class="button${c.kept ? ' secondary' : ''}" data-bkc="heir">${esc(c.kept ? i18n('🎁 Héritage gardé') : i18n('🎁 Garder une chose pour la prochaine partie…'))}</button>`);
            if (ov && !c.depart && g.opt?.journal && !ov.querySelector('[data-bkc="journal"]')) ov.insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-bkc="journal">${esc(i18n('📖 Journal de bord'))}</button>`);
        }
        // le focus du clavier reste sur l'installation (Alt + flèches pour la déplacer)
        const ae = document.activeElement;
        if (lastSlot && (!ae || ae === document.body || ae.matches?.('dialog.bk-dlg'))) w.querySelector(`[data-bk="slot"][data-f="${lastSlot[0]}"][data-s="${lastSlot[1]}"]`)?.focus({preventScroll: true});
    });
    const costTxt = (g, cost) => Object.entries(cost || {}).map(([r, q]) => `${B().resInfo(g, r)[1]} ${q}`).join(' ');

    /* ═════════ Le panneau de droite : les interrupteurs (⚙️ Réglages), la lignée et le journal (🌳 Famille) ═════════ */
    X.side.push((s, tab, g) => {
        if (tab === 'regl') {
            const at = s.querySelector('[data-bk-opt="souvenirs"]')?.closest('.bk-optl'); if (!at) return;
            at.insertAdjacentHTML('afterend', OPTS.map(([k, l, d]) => `<div class="bk-optl"><label class="ui-toggle"><input type="checkbox" data-bk-opt="${k}" ${g.opt?.[k] ? 'checked' : ''}><i></i>${esc(i18n(l))}</label><p class="ui-hint">${esc(i18n(d))}</p></div>`).join('')
                + (C().calm(g) ? `<p class="ui-hint">${esc(i18n('🌙 Mode tranquille : pas de pillards ni d’incendie, personne ne meurt de mort violente, des petits bonheurs.'))}</p>` : ''));
        }
        if (tab === 'famille' && (g.opt?.lignee || g.opt?.journal)) s.insertAdjacentHTML('afterbegin', `<div class="bkc-famtools">${g.opt?.lignee ? `<button type="button" class="button small secondary" data-bkc="line">${esc(i18n('🌳 La lignée du bunker'))}</button>` : ''}${g.opt?.journal ? `<button type="button" class="button small secondary" data-bkc="journal">${esc(i18n('📖 Journal de bord'))}</button>` : ''}</div>`);
    });

    /* ═════════ 📖 Le journal de bord ═════════ */
    let jIdx = -1;
    const seasonL = k => { const S = B().SEASONS.find(x => x[0] === k); return S ? `${S[1]} ${S[2]}` : ''; };
    function pageHtml(g, p) {
        const ev = p.ev.map(k => `${B().EVENTS[k][0]} ${B().EVENTS[k][1]}`).join(', ');
        const wx = [seasonL(p.season), p.rain ? i18n('🌧️ Pluie : {n} h', {n: p.rain}) : i18n('☀️ Pas de pluie'), ev].filter(Boolean).join(' · ');
        return `<article class="bkc-page"><header><b>${esc(i18n('Jour {n}', {n: p.d}))}</b>${p.date ? ` <small>${esc(p.date)}</small>` : ''}${p.end === 'depart' ? ` <small>${esc(i18n('· le départ'))}</small>` : p.end === 'fin' ? ` <small>${esc(i18n('· la fin'))}</small>` : ''}</header>
            <p class="bkc-wx">${esc(wx)}</p><p class="bkc-pop">${esc(i18n('👥 {n} au bunker · moral {m} %', {n: p.pop, m: p.mood}))}</p>
            ${p.births.length ? `<p class="bkc-birth">${esc(i18n('👶 Naissance : {list}', {list: p.births.join(', ')}))}</p>` : ''}${p.deaths.length ? `<p class="bkc-death">${esc(i18n('🕯️ Nous a quittés : {list}', {list: p.deaths.join(', ')}))}</p>` : ''}
            <h4>${esc(i18n('Les faits du jour'))}</h4>${p.facts.length ? `<ul>${p.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : `<p class="muted">${esc(i18n('Une journée calme.'))}</p>`}
            ${p.who.length ? `<h4>${esc(i18n('Qui a fait quoi'))}</h4><ul>${p.who.map(([n, a, h]) => `<li><b>${esc(n)}</b> ${esc(i18n(C().ACT_L[a]))}${h ? ` (${esc(i18n('{n} h', {n: h}))})` : ''}</li>`).join('')}</ul>` : ''}</article>`;
    }
    function journalHtml() {
        const g = G(), pages = C().pages(g); if (jIdx < 0 || jIdx >= pages.length) jIdx = pages.length - 1;
        const p = pages[jIdx], kit = !!ext.layoutKit?.openEditor;
        return `<div class="bk-gz-paper bk-panel bkc-journal"><button type="button" class="icon-button bk-gz-close" data-bk="gzclose" aria-label="${esc(i18n('Fermer'))}">×</button>
            <h2>${esc(i18n('📖 Journal de bord'))}</h2><p class="muted">${esc(i18n('Le bunker de {name} · une page par jour, écrite chaque nuit à minuit.', {name: meOf(g).name}))}</p>
            ${g.opt?.journal ? '' : `<p class="bkc-note">${esc(i18n('L’option « 📖 Journal de bord » est éteinte : allume-la dans ⚙️ Réglages pour que les pages s’écrivent.'))}</p>`}
            ${p ? `<nav class="bkc-pager" aria-label="${esc(i18n('Pages'))}"><button type="button" class="button small secondary" data-bkc="jprev" ${jIdx <= 0 ? 'disabled' : ''} aria-label="${esc(i18n('Page précédente'))}">←</button>
                <select data-bkc-jsel aria-label="${esc(i18n('Aller au jour'))}">${pages.map((x, i) => `<option value="${i}" ${i === jIdx ? 'selected' : ''}>${esc(i18n('Jour {n}', {n: x.d}))}</option>`).join('')}</select>
                <span class="bkc-pnum">${esc(i18n('page {a} sur {b}', {a: jIdx + 1, b: pages.length}))}</span>
                <button type="button" class="button small secondary" data-bkc="jnext" ${jIdx >= pages.length - 1 ? 'disabled' : ''} aria-label="${esc(i18n('Page suivante'))}">→</button></nav>${pageHtml(g, p)}`
            : `<p class="muted">${esc(i18n('Pas encore de page : la première s’écrit cette nuit, à minuit.'))}</p>`}
            ${p ? `<footer class="bk-gz-foot"><button type="button" class="button small secondary" data-bkc="jprint">${esc(i18n('🖨 Imprimer le livret'))}</button>${kit ? `<button type="button" class="button small secondary" data-bkc="jlayout">${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button>` : ''}</footer>` : ''}</div>`;
    }
    function openJournal(i) { jIdx = i; X.overlay(journalHtml()); }
    const bookTitle = g => i18n('Journal de bord du bunker de {name}', {name: meOf(g).name});
    const pageLines = p => ({head: [i18n('Jour {n}', {n: p.d}), p.date].filter(Boolean).join(' — '), wx: [seasonL(p.season), p.rain ? i18n('🌧️ Pluie : {n} h', {n: p.rain}) : i18n('☀️ Pas de pluie'), p.ev.map(k => B().EVENTS[k][1]).join(', ')].filter(Boolean).join(' · '),
        lines: [...p.births.map(n => i18n('👶 Naissance : {list}', {list: n})), ...p.deaths.map(n => i18n('🕯️ Nous a quittés : {list}', {list: n})), ...p.facts], who: p.who.map(([n, a, h]) => `${n} ${i18n(C().ACT_L[a])}${h ? ` (${i18n('{n} h', {n: h})})` : ''}`)});
    function bookletDoc() {
        const g = G(), pages = C().pages(g), t = bookTitle(g);
        return `<!doctype html><html lang="${esc(window.LCNDA_I18N?.lang || 'fr')}"><meta charset="utf-8"><title>${esc(t)}</title><style>body{font:13px/1.45 Georgia,serif;color:#111;background:#fff;margin:0 auto;max-width:720px;padding:16px}h1{font-size:28px;text-align:center;border-top:3px double #111;border-bottom:3px double #111;padding:8px 0;margin:0 0 4px}.sub{text-align:center;margin:0 0 18px}section{break-inside:avoid;border-bottom:1px solid #999;padding:8px 0}h2{font-size:15px;margin:0 0 2px}.wx{font-style:italic;margin:0 0 4px}ul{margin:2px 0 2px 18px;padding:0}</style>
            <h1>${esc(t)}</h1><p class="sub">${esc(`${g.city.name} · ${i18n('{n} pages', {n: pages.length})}`)}</p>
            ${pages.map(p => { const L = pageLines(p); return `<section><h2>${esc(L.head)}</h2><p class="wx">${esc(L.wx)}</p>${L.lines.length ? `<ul>${L.lines.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(i18n('Une journée calme.'))}</p>`}${L.who.length ? `<p><small>${esc(L.who.join(' · '))}</small></p>` : ''}</section>`; }).join('')}</html>`;
    }
    /** 📐 le livret dans l'atelier de mise en page : du texte en blocs modifiables (titres, paragraphes, listes) */
    function toLayout() {
        const Kit = ext.layoutKit, g = G(); if (!Kit?.openEditor) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
        const th = (Kit.THEMES || [])[0], doc = Kit.themeDoc(th, ''), t = bookTitle(g); doc.title = t; doc.pages = [];
        Kit.baseStyles({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 11}).forEach(s => { if (!doc.paraStyles.some(x => x.id === s.id)) doc.paraStyles.push(s); });
        const pg = {id: Kit.nid('p'), master: 'A', items: []}; doc.pages.push(pg);
        const P = (ps, text) => ({ps, text, html: esc(text)}), paras = [P('ps-chapter', t), P('ps-subtitle', g.city.name)];
        C().pages(g).forEach(p => { const L = pageLines(p); paras.push(P('ps-head', L.head), P('ps-body', L.wx)); L.lines.forEach(x => paras.push({ps: 'ps-list', lead: '•', text: x, html: esc(x)})); if (L.who.length) paras.push(P('ps-body', L.who.join(' · '))); });
        document.querySelector('dialog.bk-dlg')?.close(); // la partie s'enregistre en fermant ; l'atelier s'ouvre par-dessus l'app
        Kit.flow(doc, paras, {first: pg}); Promise.resolve(Kit.openEditor({id: 0, name: t.slice(0, 160), doc})).catch(e => toast(e.message, 'error'));
        toast(i18n('Le journal est posé dans un nouveau livre : vérifie, puis enregistre-le.'));
    }

    /* ═════════ 🧱 Arranger ═════════ */
    function arrangeHtml() {
        const g = G(), on = g.opt?.agrandir;
        return `<div class="bk-gz-paper bk-panel bkc-arrange"><button type="button" class="icon-button bk-gz-close" data-bk="gzclose" aria-label="${esc(i18n('Fermer'))}">×</button><h2>${esc(i18n('🧱 Arranger le bunker'))}</h2>
            <h3>${esc(i18n('Déplacer'))}</h3><ul class="bkc-help"><li>${esc(i18n('Glisse une installation sur une autre place (une place prise : les deux s’échangent).'))}</li><li>${esc(i18n('Ou clique dessus → « ↔ Déplacer », puis sur la nouvelle place.'))}</li>
            <li>${esc(i18n('Au clavier : Tab jusqu’à l’installation, puis Alt + ← → pour la changer de place sur l’étage, Alt + ↑ ↓ pour changer d’étage.'))}</li><li>${esc(i18n('Déplacer ne coûte rien.'))}</li></ul>
            <h3>${esc(i18n('Agrandir'))}</h3>${on ? `<ul class="bkc-grows">${g.floors.map((f, fi) => { const full = f.slots.length >= B().SLOTS + C().GROW_MAX, err = full ? '' : C().canGrow(g, fi);
                return `<li><b>${esc(i18n('Étage −{f}', {f: fi + 1}))}</b> <small>${esc(i18n('{n} places', {n: f.slots.length}))}</small>${full ? ` <span class="muted">${esc(i18n('(le plus grand possible)'))}</span>` : `<button type="button" class="button small${err ? ' secondary' : ''}" data-bkc="grow" data-f="${fi}" ${err ? 'disabled' : ''}>${esc(i18n('＋ une place'))} · ${esc(costTxt(g, C().growCost(g, fi)))}</button>${err ? ` <small class="muted">${esc(err)}</small>` : ''}`}</li>`; }).join('')}</ul>`
            : `<p class="bkc-note">${esc(i18n('Allume « 🧱 Agrandir le bunker » dans ⚙️ Réglages pour ajouter des places aux étages.'))}</p>`}</div>`;
    }
    function grow(fi) {
        const g = G(), r = C().grow(g, fi); if (!r.ok) { toast(r.err, 'error'); return; } redraw();
        const gz = document.querySelector('.bk-dlg [data-bk-gz]'); if (gz && !gz.hidden && gz.querySelector('.bkc-arrange')) gz.innerHTML = arrangeHtml();
        const msg = i18n('🧱 Étage −{f} agrandi.', {f: fi + 1});
        if (A()?.undoToast) A().undoToast(msg, {undo: () => { if (G() === g && C().ungrow(g, fi, r.cost)) redraw(); }}); else toast(msg);
    }
    function nudge(sl, dir) {
        const g = G(); if (!g || g.over) return; const fi = Number(sl.dataset.f), si = Number(sl.dataset.s), r = C().nudge(g, fi, si, dir);
        if (!r.ok) { toast(r.err, 'error'); return; } lastSlot = r.to; redraw();
        document.querySelector(`.bk-dlg [data-bk="slot"][data-f="${r.to[0]}"][data-s="${r.to[1]}"]`)?.focus({preventScroll: false});
    }

    /* ═════════ 🏘️ Le grand départ ═════════ */
    let villageName = '';
    function departHtml() {
        const g = G(), need = C().departNeeds(g), ok = need.every(x => x.ok); villageName = villageName || C().villageName(g);
        return `<div class="bk-gz-paper bk-panel bkc-depart"><button type="button" class="icon-button bk-gz-close" data-bk="gzclose" aria-label="${esc(i18n('Fermer'))}">×</button><h2>${esc(i18n('🏘️ Le grand départ'))}</h2>
            <p>${esc(i18n('Un jour, il faudra remonter : quitter le bunker avec tout le monde pour fonder un village. C’est une fin de partie heureuse ; on ne revient pas en arrière.'))}</p>
            <ul class="bkc-needs">${need.map(x => `<li class="${x.ok ? 'is-ok' : 'is-miss'}"><span aria-hidden="true">${x.ok ? '✓' : '✗'}</span> ${x.ico} ${esc(x.label)} <small>${esc(i18n('({a} sur {b})', {a: x.have, b: x.need}))}</small></li>`).join('')}</ul>
            <label class="bkc-vname">${esc(i18n('Le nom du village'))} <input data-bkc-vname maxlength="60" value="${esc(villageName)}"></label>
            <footer class="bk-gz-foot"><button type="button" class="button" data-bkc="departgo" ${ok ? '' : 'disabled'}>${esc(i18n('🏘️ Partir fonder le village'))}</button>${ok ? '' : `<small class="muted">${esc(i18n('Pas encore prêts : il manque ce qui est marqué ✗.'))}</small>`}</footer></div>`;
    }
    function departGo() {
        const g = G(), snap = JSON.stringify(g), speed = g.speed || 1, r = C().depart(g, villageName); if (!r.ok) { toast(r.err, 'error'); return; }
        X.save(); redraw(); X.overlay(endHtml());
        if (A()?.undoToast) A().undoToast(i18n('🏘️ Vous êtes partis fonder {name}.', {name: r.depart.name}), {undo: () => { if (G() !== g) return; const back = B().check(JSON.parse(snap)); Object.keys(g).forEach(k => { delete g[k]; }); Object.assign(g, back); g.speed = speed; const gz = document.querySelector('.bk-dlg [data-bk-gz]'); if (gz) gz.hidden = true; X.save(); redraw(); }});
    }
    function endHtml() {
        const g = G(), D = C().ensure(g).depart; if (!D) return departHtml();
        const rows = [['📅', 'Jours sous terre', D.d - 1], ['🧑‍🌾', 'Habitants partis', D.pop], ['👶', 'Naissances', D.born], ['🕯️', 'Morts', D.dead], ['🔨', 'Installations construites', D.built], ['🧰', 'Outils', D.tools], ['📐', 'Plans connus', D.plans], ['🌳', 'Générations', D.gens]];
        return `<div class="bk-gz-paper bkc-end"><button type="button" class="icon-button bk-gz-close" data-bk="gzclose" aria-label="${esc(i18n('Fermer'))}">×</button>
            <header class="bk-gz-mast"><small>${esc(i18n('Le bunker de {name}', {name: meOf(g).name}))}</small><h2>${esc(i18n('🏘️ Le village de {name}', {name: D.name}))}</h2></header>
            ${C().departStory(g).map(t => `<p>${esc(t)}</p>`).join('')}
            <h3>${esc(i18n('Le bilan'))}</h3><dl class="bkc-bilan">${rows.map(([ico, l, v]) => `<div><dt>${ico} ${esc(i18n(l))}</dt><dd>${esc(String(v))}</dd></div>`).join('')}</dl>
            <footer class="bk-gz-foot">${g.opt?.heritage ? `<button type="button" class="button small" data-bkc="heir">${esc(i18n('🎁 Garder une chose pour la prochaine partie…'))}</button>` : ''}${g.opt?.journal ? `<button type="button" class="button small secondary" data-bkc="journal">${esc(i18n('📖 Journal de bord'))}</button>` : ''}<button type="button" class="button small secondary" data-bkc="endprint">${esc(i18n('🖨 Imprimer'))}</button></footer></div>`;
    }
    const endDoc = () => { const g = G(), D = C().ensure(g).depart; return `<!doctype html><html lang="${esc(window.LCNDA_I18N?.lang || 'fr')}"><meta charset="utf-8"><title>${esc(i18n('🏘️ Le village de {name}', {name: D.name}))}</title><style>body{font:16px/1.5 Georgia,serif;max-width:700px;margin:24px auto;padding:0 16px;color:#111;background:#fff}h1{text-align:center;border-top:3px double #111;border-bottom:3px double #111;padding:6px 0}</style><h1>${esc(i18n('🏘️ Le village de {name}', {name: D.name}))}</h1>${C().departStory(g).map(t => `<p>${esc(t)}</p>`).join('')}</html>`; };

    /* ═════════ 🎁 Garder une chose pour la prochaine partie ═════════ */
    function heirHtml() {
        const g = G(), list = C().heritageChoices(g), cur = hRead().keep, kinds = ['coffre', 'objet', 'plan', 'savoir'];
        return `<div class="bk-gz-paper bk-panel bkc-heir"><button type="button" class="icon-button bk-gz-close" data-bk="gzclose" aria-label="${esc(i18n('Fermer'))}">×</button><h2>${esc(i18n('🎁 Garder une chose pour la prochaine partie'))}</h2>
            <p class="muted">${esc(i18n('Une seule chose passe d’une partie à l’autre : elle sera là au début de la prochaine (si « Héritage » est coché). Gardé sur cet ordinateur, jamais dans la base.'))}</p>
            ${cur ? `<p class="bkc-heirline">${esc(i18n('Déjà gardé : {what}. Choisir autre chose le remplace.', {what: hTxt(cur)}))}</p>` : ''}
            ${list.length ? kinds.filter(k => list.some(x => x.kind === k)).map(k => `<h3>${esc(i18n(KIND_L[k]))}</h3><ul class="bkc-choices">${list.map((x, i) => [x, i]).filter(([x]) => x.kind === k).map(([x, i]) => `<li><span>${esc(x.title)}${x.who ? ` <small>(${esc(x.who)})</small>` : ''}${x.kind === 'coffre' ? ` <small class="muted">${esc(B().HEIRLOOMS.find(h => h[0] === x.k)?.[2] || '')}</small>` : ''}</span><button type="button" class="button small secondary" data-bkc="heirpick" data-i="${i}">${esc(i18n('Garder'))}</button></li>`).join('')}</ul>`).join('')
                : `<p>${esc(i18n('Rien à transmettre dans cette partie.'))}</p>`}</div>`;
    }
    function heirPick(i) {
        const g = G(), x = C().heritageChoices(g)[i]; if (!x) return; const before = hRead(), c = C().ensure(g);
        const h = C().cleanHeritage({...x, from: i18n('le bunker de {name}', {name: meOf(g).name}), d: B().dayOf(g.t)});
        if (!hWrite({...before, keep: h})) { toast(i18n('Pas assez de place sur cet ordinateur.'), 'error'); return; }
        const wasKept = c.kept; c.kept = true; X.save(); redraw(); const gz = document.querySelector('.bk-dlg [data-bk-gz]'); if (gz) gz.innerHTML = heirHtml();
        const msg = i18n('🎁 Gardé pour la prochaine partie : {what}.', {what: hTxt(h)});
        if (A()?.undoToast) A().undoToast(msg, {undo: () => { hWrite(before); c.kept = wasKept; X.save(); redraw(); }}); else toast(msg);
    }

    /* ═════════ 🌳 La lignée du bunker ═════════ */
    function lineHtml() {
        const g = G(), c = C().ensure(g); C().lineUpdate(g);
        const L = c.line, ids = Object.keys(L), kids = id => ids.filter(k => L[k].pa[0] === id || (L[k].pa[1] === id && !L[L[k].pa[0]])), chief = c.chief;
        const node = (id, depth) => { const x = L[id], p = g.people.find(q => q.id === id), dead = !p || p.hp <= 0;
            const tags = [id === chief && !dead ? i18n('👑 mène le bunker') : '', x.b ? i18n('né·e au bunker le jour {n}', {n: x.b}) : x.j ? i18n('venu·e d’ailleurs') : '', dead ? (x.x ? i18n('† jour {n}', {n: x.x}) : '†') : g.opt?.age ? i18n('{n} ans', {n: p.age || x.a}) : ''].filter(Boolean).join(' · ');
            const ch = depth < 12 ? kids(id) : [];
            return `<li><span class="bkc-node${dead ? ' is-dead' : ''}${id === chief && !dead ? ' is-chief' : ''}"><b>${esc(x.n)}</b>${tags ? ` <small>${esc(tags)}</small>` : ''}</span>${ch.length ? `<ul>${ch.map(k => node(k, depth + 1)).join('')}</ul>` : ''}</li>`; };
        const roots = ids.filter(id => !L[id].pa.some(p => L[p]));
        const gens = [...new Set(ids.map(id => L[id].gen))].sort((a, b) => a - b), aliveG = new Set(B().alive(g).map(p => C().genOf(g, p)));
        return `<div class="bk-gz-paper bk-panel bkc-line"><button type="button" class="icon-button bk-gz-close" data-bk="gzclose" aria-label="${esc(i18n('Fermer'))}">×</button><h2>${esc(i18n('🌳 La lignée du bunker'))}</h2>
            <p class="muted">${esc(i18n('Ceux qui sont descendus, et ceux qui sont nés sous terre. Quand le chef meurt, un de ses enfants (ou un autre adulte) prend la relève ; la partie continue tant qu’une génération tient.'))}</p>
            <p class="bkc-gens">${gens.map(n => `<span class="bkc-gen${aliveG.has(n) ? '' : ' is-gone'}">${esc(i18n('Génération {n}', {n}))}${aliveG.has(n) ? '' : ' †'}</span>`).join('')}</p>
            ${ids.length ? `<ul class="bkc-tree">${roots.map(id => node(id, 0)).join('')}</ul>` : `<p>${esc(i18n('Allume « 👨‍👩‍👧 Plusieurs générations » dans ⚙️ Réglages.'))}</p>`}
            ${g.opt?.age ? '' : `<p class="bkc-note">${esc(i18n('Avec « 🧓 Vieillir » (⚙️ Réglages), les enfants grandissent : un jour = un an.'))}</p>`}</div>`;
    }

    /* ═════════ Les clics et le clavier ═════════ */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('.bk-dlg [data-bkc]'); if (!b || b.disabled || !G()) return; const k = b.dataset.bkc;
        if (k === 'grow') { if (b.classList.contains('is-off')) { toast(C().canGrow(G(), Number(b.dataset.f)) || i18n('Impossible ici.'), 'error'); return; } grow(Number(b.dataset.f)); }
        else if (k === 'journal') openJournal(-1);
        else if (k === 'jprev' || k === 'jnext') { jIdx += k === 'jprev' ? -1 : 1; X.overlay(journalHtml()); }
        else if (k === 'jprint') X.print(bookTitle(G()), bookletDoc());
        else if (k === 'jlayout') toLayout();
        else if (k === 'line') X.overlay(lineHtml());
        else if (k === 'departgo') departGo();
        else if (k === 'end') X.overlay(endHtml());
        else if (k === 'endprint') X.print(i18n('🏘️ Le village de {name}', {name: C().ensure(G()).depart?.name || ''}), endDoc());
        else if (k === 'heir') X.overlay(heirHtml());
        else if (k === 'heirpick') heirPick(Number(b.dataset.i));
    });
    document.addEventListener('change', e => { const s = e.target.closest?.('.bk-dlg [data-bkc-jsel]'); if (s) { jIdx = Number(s.value) || 0; X.overlay(journalHtml()); } });
    document.addEventListener('input', e => { if (e.target.matches?.('.bk-dlg [data-bkc-vname]')) villageName = e.target.value; });
    document.addEventListener('focusin', e => { if (!e.target.closest?.('.bk-dlg')) return; const sl = e.target.closest('[data-bk="slot"]'); lastSlot = sl ? [Number(sl.dataset.f), Number(sl.dataset.s)] : null; });
    const DIRS = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'};
    document.addEventListener('keydown', e => {
        if (!document.querySelector('.bk-dlg')) return;
        // ← → pour tourner les pages du journal
        const jr = document.querySelector('.bk-dlg [data-bk-gz]:not([hidden]) .bkc-journal');
        if (jr && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.altKey && !e.target.closest?.('input, select, textarea')) { const btn = jr.querySelector(`[data-bkc="${e.key === 'ArrowLeft' ? 'jprev' : 'jnext'}"]`); if (btn && !btn.disabled) { e.preventDefault(); btn.click(); } return; }
        // Alt + flèches sur une installation : la déplacer d'une place
        const sl = e.target.closest?.('.bk-dlg [data-bk="slot"]'); if (!sl || !e.altKey || !DIRS[e.key]) return;
        e.preventDefault(); if (!sl.matches('[draggable]')) { toast(i18n('Rien à déplacer ici.'), 'error'); return; } nudge(sl, DIRS[e.key]);
    }, true);
})();
