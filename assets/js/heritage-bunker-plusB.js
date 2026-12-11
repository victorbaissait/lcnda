/* LCNDA — ☢ Le bunker, extension B : l'écran (le moteur : heritage-bunker-plusB-moteur.js).
 * Branché sur les points d'accroche de l'écran (ext.bunkerUI : start, more, world, side, overlay) :
 *  - à l'accueil : quatre cases dans les réglages de la partie, et « 📅 Défi du jour » (graine de la date, record sur cet ordinateur) ;
 *  - en haut de la partie, le bouton ✨ (aussi dans le menu ⋯) : le panneau 🎉 fêtes · 📡 morse · 🕊️ pigeons · 🏪 prix du marché ;
 *  - dans les onglets : la fête du jour et le message en morse (👥 Habitants), les prix (📻 Radio), les lettres (🗺️ Région), les interrupteurs (⚙️ Réglages).
 * Le record du défi reste sur cet ordinateur (localStorage « lcnda-bunker-defi », jamais en base).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const B = () => window.LCNDA_BUNKER;
    const X = () => window.LCNDA_BUNKER?.plusB;
    const UIX = () => ext.bunkerUI;
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s));
    const lc = s => (window.LCNDA_I18N?.lang === 'de' ? String(s ?? '') : String(s ?? '').toLowerCase());
    const toast = (m, k) => A()?.toast?.(m, k);
    const plural = (n, w, m) => (A()?.plural ? A().plural(n, w, m) : `${n} ${w}${n > 1 ? 's' : ''}`);
    const resN = (G, r) => B().resInfo(G, r);
    const pigs = n => (n === 1 ? i18n('🕊️ Au pigeonnier : 1 pigeon.') : n ? i18n('🕊️ Au pigeonnier : {n} pigeons.', {n}) : i18n('🕊️ Plus aucun pigeon au pigeonnier pour l’instant.'));
    const OPTL = {fetes: ['🎉', 'Fêtes du calendrier', 'Nouvel An, carnaval, 14 Juillet (après 1880), moisson, vendanges… les fêter coûte des vivres et remonte le moral'],
        morse: ['📡', 'Messages en morse', 'à la radio, ou par le télégraphe avant la radio (jamais avant 1850) : décoder un message, coder un appel'],
        marche: ['🏪', 'Prix du marché', 'les prix suivent la saison, les pénuries et la réputation de ceux qui proposent'],
        pigeons: ['🕊️', 'Lettres par pigeon', 'avec le pigeonnier : écrire aux groupes de la région, en recevoir ; des délais, et des pigeons perdus']};
    void [i18n('Fêtes du calendrier'), i18n('Messages en morse'), i18n('Prix du marché'), i18n('Lettres par pigeon'),
        i18n('Nouvel An, carnaval, 14 Juillet (après 1880), moisson, vendanges… les fêter coûte des vivres et remonte le moral'), i18n('à la radio, ou par le télégraphe avant la radio (jamais avant 1850) : décoder un message, coder un appel'),
        i18n('les prix suivent la saison, les pénuries et la réputation de ceux qui proposent'), i18n('avec le pigeonnier : écrire aux groupes de la région, en recevoir ; des délais, et des pigeons perdus')];

    /* ═════════ 📅 Le défi du jour : le record sur cet ordinateur ═════════ */
    const DKEY = 'lcnda-bunker-defi'; // « lcnda- » : jamais recopiée dans la base (les clés « genealogie-… » le sont)
    const drecs = () => { try { const o = JSON.parse(localStorage.getItem(DKEY) || '{}'); return {days: o.days && typeof o.days === 'object' && !Array.isArray(o.days) ? o.days : {}}; } catch (_) { return {days: {}}; } };
    let lastRec = '';
    function noteDefi(G) {
        const D = G?.bkb?.defi; if (!D) return; const s = X().defiScore(G), sig = `${D}:${s.days}:${s.pop}`; if (sig === lastRec) return; lastRec = sig;
        const r = drecs(), old = r.days[D];
        if (old && (old.days > s.days || (old.days === s.days && old.pop >= s.pop))) return;
        r.days[D] = {days: s.days, pop: s.pop, tot: s.tot, name: (G.people.find(p => p.me) || G.people[0])?.name || '', at: new Date().toISOString()};
        r.days = Object.fromEntries(Object.entries(r.days).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 60));
        try { localStorage.setItem(DKEY, JSON.stringify(r)); } catch (_) { /* tant pis : la partie continue */ }
    }
    const recTxt = rec => (rec ? i18n('Ton record du jour : {n} tenus, {a} sur {b} en vie.', {n: plural(rec.days, 'jour'), a: rec.pop, b: rec.tot}) : i18n('Pas encore de record aujourd’hui.'));
    /** pour begin() de l'écran : la graine et le défi, seulement si le scénario et la difficulté du défi sont gardés */
    ext.bunkerNewOpts = form => {
        const date = form?.dataset?.bkbDefi; if (!date || !X()) return {};
        const D = X().defiOf(date); if (form.elements.bk_scen?.value !== D.scen || (form.elements.bk_diff?.value || 'normal') !== D.diff) { delete form.dataset.bkbDefi; return {}; }
        delete form.dataset.bkbDefi; return {seed: D.seed, defi: D.date};
    };

    /* ═════════ L'accueil ═════════ */
    function start(form) {
        if (!X()) return;
        const box = form.querySelector('.bk-setup');
        if (box && !box.querySelector('[data-bkb-setup]')) {
            const html = `<div data-bkb-setup class="bkb-setup">${X().OPTS.map(k => `<label class="checkbox-line"><input type="checkbox" name="bk_${k}" checked> ${OPTL[k][0]} ${esc(i18n(OPTL[k][1]))} <small class="muted">(${esc(i18n(OPTL[k][2]))})</small></label>`).join('')}</div>`;
            const last = box.querySelector(':scope > small.muted'); if (last) last.insertAdjacentHTML('beforebegin', html); else box.insertAdjacentHTML('beforeend', html);
        }
        const act = form.querySelector('.bk-actions');
        if (act && !form.querySelector('[data-bkb-defi]')) {
            const D = X().defiOf(), S = B().SCENARIOS[D.scen], rec = drecs().days[D.date];
            act.insertAdjacentHTML('beforebegin', `<div class="bk-field bkb-defi" data-bkb-defi><span class="pk-lab">📅 ${esc(i18n('Défi du jour'))}</span>
                <p class="ui-hint">${esc(i18n('Aujourd’hui, la même graine pour tout le monde : {scen}, difficulté normale, ville moyenne. Choisis qui tu incarnes, puis relève le défi.', {scen: `${S[0]} ${S[1]}`}))}</p>
                <div class="bkb-row"><button type="button" class="button small" data-bkb="defi">📅 ${esc(i18n('Relever le défi du jour'))}</button><small class="muted">${esc(recTxt(rec))}</small></div></div>`);
        }
    }
    function startDefi(form) {
        const D = X().defiOf(), sel = form.elements.bk_scen; if (!sel) return;
        sel.value = D.scen; sel.dispatchEvent(new Event('change', {bubbles: true}));
        const pick = (n, v) => { const r = form.querySelector(`input[name="${n}"][value="${v}"]`); if (r) r.checked = true; };
        pick('bk_diff', D.diff); pick('bk_size', D.size);
        form.dataset.bkbDefi = D.date;
        if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event('submit', {cancelable: true}));
    }

    /* ═════════ Le panneau ✨ ═════════ */
    const gz = () => document.querySelector('.bk-dlg [data-bk-gz]');
    function morseTable() { return `<div class="bkb-table" aria-label="${esc(i18n('La table du morse'))}">${Object.entries(X().MORSE).map(([c, m]) => `<span><b>${c}</b><code>${m}</code></span>`).join('')}</div>`; }
    function fetesHtml(G) {
        const x = X(), T = x.feteToday(G), N = x.fetesNext(G, 4).filter(n => n.in > 0).slice(0, 3);
        if (!G.opt?.fetes) return `<p class="muted">${esc(i18n('Les fêtes sont désactivées : onglet ⚙️ Réglages.'))}</p>`;
        return `${T ? `<div class="bkb-fete${T.done ? ' is-done' : ''}"><span class="bkb-big">${T.f[1]}</span><div><b>${esc(T.f[2])}</b><small>${esc(T.f[3])}</small></div>${T.done ? `<span class="bk-chip">${esc(i18n('✓ Fêté'))}</span>` : `<button type="button" class="button small" data-bkb="fete">${esc(i18n('🎉 Fêter ça ({cost})', {cost: Object.entries(T.cost).map(([r, n]) => `${resN(G, r)[1]} ${n}`).join(' ')}))}</button>`}</div>` : `<p class="muted">${esc(i18n('Pas de fête aujourd’hui ({date}).', {date: x.calStr(x.calDate(G))}))}</p>`}
            ${N.length ? `<ul class="bkb-list">${N.map(n => `<li>${n.f[1]} <b>${esc(n.f[2])}</b> — ${esc(n.date)} <small class="muted">${esc(i18n('dans {n}', {n: plural(n.in, 'jour')}))}</small></li>`).join('')}</ul>` : ''}
            <p class="muted">${esc(i18n('Fêter coûte des vivres (et du bois pour un feu) ; tout le monde au bunker gagne +{n} de moral. Déjà fêtées dans cette partie : {k}.', {n: x.FETE_MOOD, k: G.bkb.fetes}))}</p>`;
    }
    function morseHtml(G) {
        const x = X(); if (!G.opt?.morse) return `<p class="muted">${esc(i18n('Le morse est désactivé : onglet ⚙️ Réglages.'))}</p>`;
        const ok = x.morseOk(G), M = G.bkb.morse, sent = G.bkb.msent === B().dayOf(G.t);
        return `${ok ? '' : `<p class="ui-notice">${esc(x.morseWhy(G))}</p>`}
            ${M ? `<div class="bkb-msg"><span class="pk-lab">${esc(i18n('Message reçu (à décoder avant {time}) :', {time: B().clock(M.until)}))}</span><code class="bkb-code">${esc(x.encode(M.w))}</code>
                <form class="bkb-row" data-bkb-form="decode"><label class="bkb-lab">${esc(i18n('Le mot en clair'))} <input name="w" maxlength="12" autocomplete="off" spellcheck="false" placeholder="${esc(i18n('le mot'))}"></label><button type="submit" class="button small">${esc(i18n('📡 Décoder'))}</button><small class="muted">${esc(i18n('encore {n} essai(s)', {n: 3 - M.tries}))}</small></form></div>`
                : `<p class="muted">${esc(i18n('Pas de message en attente : il en arrive parfois le matin vers 9 h.'))}</p>`}
            <form class="bkb-row bkb-send" data-bkb-form="send"><label class="bkb-lab">${esc(i18n('Appel à lancer'))} <select name="w">${Object.keys(x.SEND).map(w => `<option value="${w}">${w}</option>`).join('')}</select></label>
                <label class="bkb-lab bkb-grow">${esc(i18n('Le code (un espace entre deux lettres)'))} <input name="c" maxlength="60" autocomplete="off" spellcheck="false" placeholder="... --- ..."></label><button type="submit" class="button small secondary" ${ok && !sent ? '' : 'disabled'}>${esc(i18n('📡 Envoyer'))}</button></form>
            <p class="muted">${esc(sent ? i18n('Appel du jour déjà lancé : réessaie demain.') : i18n('Un appel par jour : un groupe ami répond le plus souvent (SOS : ce qui manque le plus).'))} ${esc(i18n('Messages décodés : {n}.', {n: G.bkb.mok}))}</p>
            <details class="bkb-det"${M ? ' open' : ''}><summary>${esc(i18n('La table du morse'))}</summary>${morseTable()}</details>`;
    }
    function pigeonsHtml(G) {
        const x = X(); if (!G.opt?.pigeons) return `<p class="muted">${esc(i18n('Les lettres par pigeon sont désactivées : onglet ⚙️ Réglages.'))}</p>`;
        if (!x.pigOk(G)) return `<p class="muted">${esc(i18n('Il faut un pigeonnier (un plan rare, à trouver à la gare, dans une maison de famille ou à la ferme, puis à construire à l’atelier).'))}</p>`;
        const P = G.bkb.pig, grps = G.groups || [], name = id => grps.find(y => y.id === id)?.name || '';
        return `<p>${esc(pigs(P.n))}${P.out.length ? ` ${esc(i18n('En vol : {list}.', {list: P.out.map(o => i18n('vers {name} (retour vers {time})', {name: name(o.g), time: B().clock(o.t)})).join(', ')}))}` : ''}</p>
            ${grps.length ? `<form class="bkb-row" data-bkb-form="letter"><label class="bkb-lab bkb-grow">${esc(i18n('Destinataire'))} <select name="g">${grps.map(y => `<option value="${esc(y.id)}" ${P.out.some(o => o.g === y.id) ? 'disabled' : ''}>${B().GROUP_KINDS[y.k]?.[0] || '🤝'} ${esc(y.name)} (${esc(String(y.rep))})</option>`).join('')}</select></label>
                <label class="bkb-lab bkb-grow">${esc(i18n('Objet de la lettre'))} <select name="k">${Object.entries(x.LETTERS).map(([k, [ico, l]]) => `<option value="${k}">${ico} ${esc(l)}</option>`).join('')}</select></label><button type="submit" class="button small" ${P.n ? '' : 'disabled'}>${esc(i18n('🕊️ Envoyer la lettre'))}</button></form>` : `<p class="muted">${esc(i18n('Aucun groupe dans la région.'))}</p>`}
            <p class="muted">${esc(i18n('Un pigeon peut se perdre (orage, rapace, bande hostile). Un jeune est prêt à voler tous les trois jours.'))}</p>
            ${P.inbox.length ? `<h4>${esc(i18n('📬 Lettres reçues'))}</h4><ol class="bk-log bkb-inbox">${P.inbox.map(l => `<li><span class="bk-t">${esc(i18n('J{n}', {n: B().dayOf(l.t)}))} ${B().clock(l.t)}</span> <b>${esc(l.from)}</b> : ${esc(l.txt)}</li>`).join('')}</ol>` : ''}`;
    }
    function trendHtml(G, short = false) {
        const x = X(); if (!G.opt?.marche) return short ? '' : `<p class="muted">${esc(i18n('Les prix du marché sont désactivés : onglet ⚙️ Réglages.'))}</p>`;
        const L = x.marketTrend(G); if (!L.length) return short ? '' : `<p class="muted">${esc(i18n('Des prix ordinaires aujourd’hui.'))}</p>`;
        const row = t => `<span class="bkb-price ${t.f > 1 ? 'is-up' : 'is-down'}">${resN(G, t.r)[1]} ${esc(lc(resN(G, t.r)[2]))} ${t.f > 1 ? '↑' : '↓'} <small>${esc(t.why.map(w => `${w[0]} ${w[1]}`).join(', '))}</small></span>`;
        return `<div class="bkb-prices"${short ? ' data-bkb-x' : ''}>${short ? `<b>🏪 ${esc(i18n('Prix du jour'))}</b>` : ''}${L.map(row).join('')}</div>${short ? '' : `<p class="muted">${esc(i18n('Les offres de l’onglet 📻 Radio suivent ces prix ; ceux qui vous apprécient (réputation 50 et plus) font un prix d’ami.'))}</p>`}`;
    }
    function panelHtml(G) {
        const x = X(); x.fix(G); const H = x.NEW_SCEN[G.scen], src = x.SRC[G.scen];
        return `<div class="bk-gz-paper bk-panel bkb-panel"><button type="button" class="icon-button bk-gz-close" data-bk="gzclose" aria-label="${esc(i18n('Fermer'))}">×</button>
            <h2>✨ ${esc(i18n('Fêtes, morse, pigeons et marché'))}</h2><p class="muted">${esc(i18n('Jour {n} · {date}', {n: B().dayOf(G.t), date: B().dateOf(G) || x.calStr(x.calDate(G))}))}${G.bkb.defi ? ` · 📅 ${esc(i18n('Défi du jour'))}` : ''}</p>
            ${G.bkb.defi ? `<p class="bkb-note">📅 ${esc(recTxt(drecs().days[G.bkb.defi]))}</p>` : ''}
            ${H ? `<p class="bkb-note">${H[0]} <b>${esc(B().SCENARIOS[G.scen][1])}</b>${src ? ` · <a href="${esc(src)}" target="_blank" rel="noopener">${esc(i18n('En savoir plus'))} ↗</a> <small class="muted">(Wikipédia)</small>` : ''}</p>` : ''}
            <section class="bkb-sec" data-bkb-sec="fetes"><h3>🎉 ${esc(i18n('Fêtes du calendrier'))}</h3>${fetesHtml(G)}</section>
            <section class="bkb-sec" data-bkb-sec="morse"><h3>📡 ${esc(i18n('Messages en morse'))}</h3>${morseHtml(G)}</section>
            <section class="bkb-sec" data-bkb-sec="pigeons"><h3>🕊️ ${esc(i18n('Lettres par pigeon'))}</h3>${pigeonsHtml(G)}</section>
            <section class="bkb-sec" data-bkb-sec="marche"><h3>🏪 ${esc(i18n('Le marché de la région'))}</h3>${trendHtml(G)}</section>
            <footer class="bk-gz-foot"><button type="button" class="button secondary" data-bk="gzclose">${esc(i18n('Fermer'))}</button></footer></div>`;
    }
    function showPanel(sec) {
        const U = UIX(), G = U?.game?.(); if (!G || !X()) return;
        U.overlay(panelHtml(G));
        if (sec) gz()?.querySelector(`[data-bkb-sec="${sec}"]`)?.scrollIntoView?.({block: 'start'});
    }
    function refresh() { const G = UIX()?.game?.(), z = gz(); if (!G || !z || z.hidden || !z.querySelector('.bkb-panel')) return; const k = z.firstElementChild?.scrollTop || 0; z.innerHTML = panelHtml(G); if (z.firstElementChild) z.firstElementChild.scrollTop = k; }

    /* ═════════ Dans la partie : le bouton ✨, les onglets ═════════ */
    function world(el, G) {
        if (!X()) return; X().fix(G); noteDefi(G);
        const top = el.closest('.bk-dlg')?.querySelector('.bk-top');
        if (top && !top.querySelector('[data-bkb="open"]')) { const g = top.querySelector('[data-bk="gazette"]'); const h = `<button type="button" class="button small secondary" data-bkb="open" title="${esc(i18n('Fêtes, morse, pigeons et marché'))}">✨</button>`; if (g) g.insertAdjacentHTML('beforebegin', h); else top.insertAdjacentHTML('beforeend', h); }
        const b = top?.querySelector('[data-bkb="open"]'); if (b) { const hot = !!(X().feteToday(G) && !X().feteToday(G).done && G.opt?.fetes) || !!G.bkb.morse; b.classList.toggle('is-hot', hot); }
    }
    function side(el, tab, G) {
        if (!X()) return; const x = X(); x.fix(G); el.querySelectorAll('[data-bkb-x]').forEach(n => n.remove());
        if (tab === 'gens') {
            const T = G.opt?.fetes ? x.feteToday(G) : null, M = G.opt?.morse ? G.bkb.morse : null; if (!(T && !T.done) && !M) return;
            el.insertAdjacentHTML('afterbegin', `<div class="bkb-banner" data-bkb-x>${T && !T.done ? `<span>${T.f[1]} <b>${esc(T.f[2])}</b> ${esc(i18n('aujourd’hui !'))}</span><button type="button" class="button small" data-bkb="fete">${esc(i18n('🎉 Fêter ça ({cost})', {cost: Object.entries(T.cost).map(([r, n]) => `${resN(G, r)[1]} ${n}`).join(' ')}))}</button>` : ''}
                ${M ? `<span>📡 ${esc(i18n('Un message en morse attend :'))} <code>${esc(x.encode(M.w))}</code></span><button type="button" class="button small secondary" data-bkb="open" data-sec="morse">${esc(i18n('Décoder…'))}</button>` : ''}</div>`);
        }
        if (tab === 'radio') { const h = trendHtml(G, true); const m = [...el.querySelectorAll('h4')].find(x2 => /📻|📯/.test(x2.textContent) && x2.nextElementSibling); if (h && m) m.insertAdjacentHTML('afterend', h); }
        if (tab === 'region' && G.opt?.pigeons && x.pigOk(G)) el.insertAdjacentHTML('beforeend', `<div class="bkb-region" data-bkb-x><h4>🕊️ ${esc(i18n('Lettres par pigeon'))}</h4><p class="muted">${esc(pigs(G.bkb.pig.n))}</p><p><button type="button" class="button small secondary" data-bkb="open" data-sec="pigeons">${esc(i18n('🕊️ Écrire à un groupe…'))}</button></p></div>`);
        if (tab === 'regl') {
            const o = G.opt || {}, h4 = [...el.querySelectorAll('h4')].find(x2 => /🔊/.test(x2.textContent));
            const html = `<div data-bkb-regl data-bkb-x class="bkb-regl">${x.OPTS.map(k => `<div class="bk-optl"><label class="ui-toggle"><input type="checkbox" data-bk-opt="${k}" ${o[k] ? 'checked' : ''}><i></i>${OPTL[k][0]} ${esc(i18n(OPTL[k][1]))}</label><p class="ui-hint">${esc(i18n(OPTL[k][2]))}</p></div>`).join('')}</div>`;
            if (h4) h4.insertAdjacentHTML('beforebegin', html); else el.insertAdjacentHTML('beforeend', html);
        }
    }
    /** après une action : les ajouts du panneau de droite suivent tout de suite (même si l'écran ne le redessine pas) */
    function resync(G) { const el = document.querySelector('.bk-dlg [data-bk-side]'), t = document.querySelector('.bk-dlg [data-bk="tab"].is-active')?.dataset.v; if (el && t) side(el, t, G); }
    const more = () => [{icon: '✨', label: i18n('Fêtes, morse, pigeons et marché'), run: () => showPanel()}];

    /* ═════════ Les clics et les formulaires ═════════ */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-bkb]'); if (!b || !b.closest('.bk-dlg')) return;
        const k = b.dataset.bkb;
        if (k === 'defi') { const form = b.closest('form'); if (form) startDefi(form); return; }
        const U = UIX(), G = U?.game?.(); if (!G || !X()) return;
        if (k === 'open') { showPanel(b.dataset.sec || ''); return; }
        if (k === 'fete') { const r = X().celebrate(G); if (!r.ok) { toast(r.err, 'error'); return; } toast(i18n('🎉 On a fait la fête !')); U.redraw(); resync(G); refresh(); }
    });
    document.addEventListener('submit', e => {
        const f = e.target.closest?.('[data-bkb-form]'); if (!f || !f.closest('.bk-dlg')) return; e.preventDefault();
        const U = UIX(), G = U?.game?.(); if (!G || !X()) return; const k = f.dataset.bkbForm; let r;
        if (k === 'decode') r = X().decode(G, f.elements.w.value);
        if (k === 'send') r = X().morseSend(G, f.elements.w.value, f.elements.c.value);
        if (k === 'letter') r = X().sendLetter(G, f.elements.g.value, f.elements.k.value);
        if (!r) return; if (!r.ok) toast(r.err, 'error'); else toast(r.txt || i18n('✓ C’est parti.'));
        U.redraw(); resync(G); refresh();
        const again = gz()?.querySelector(`[data-bkb-form="${k}"] input`); if (again && !r.ok && !r.over) again.focus();
    }, true);

    /* ═════════ L'inscription ═════════ */
    const reg = () => { const U = UIX(); if (!U || !Array.isArray(U.start)) return false; if (!U.start.includes(start)) { U.start.push(start); U.more.push(more); U.world.push(world); U.side.push(side); } return true; };
    if (!reg()) { ext.bunkerUI = ext.bunkerUI || {}; ['start', 'more', 'world', 'side'].forEach(k => { ext.bunkerUI[k] = Array.isArray(ext.bunkerUI[k]) ? ext.bunkerUI[k] : []; }); reg(); }
})();
