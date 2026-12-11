/* LCNDA — ☢ Le bunker, extension A : l'écran (le moteur est dans heritage-bunker-plusA-moteur.js).
 * Branché sur les points d'accroche de l'écran (ext.bunkerUI : start, world, side) :
 *  - à l'accueil, six cases dans « ⚙️ Réglages de la partie » (cochées) ; dans l'onglet ⚙️ Réglages, six interrupteurs ;
 *  - au-dessus du bunker : le conseil du soir (voter oui ou non), l'humidité, la quarantaine ;
 *  - dans l'onglet 📦 Réserves, « 🏡 Vie au bunker » : conseil, humidité, quarantaine, potager (semer, récolter), bêtes, rêves.
 * Rien n'est envoyé au serveur : tout est dans la partie (localStorage « lcnda-bunker », comme le reste).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const B = () => window.LCNDA_BUNKER, A = () => window.LCNDA_BUNKER?.plusA;
    const UIX = () => ext.bunkerUI;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s));
    const lc = s => (window.LCNDA_I18N?.lang === 'de' ? String(s ?? '') : String(s ?? '').toLowerCase());
    const toast = (m, k) => window.LCNDA_APP?.toast?.(m, k);
    const bar = (v, cls = '') => `<span class="bk-bar ${cls}${v < 25 ? ' is-low' : ''}"><i style="width:${Math.max(0, Math.min(100, Math.round(v)))}%"></i></span>`;
    const DESC = {conseil: 'chaque soir, parfois, une décision à prendre (rationner, faire entrer un inconnu, sortir de nuit…) : chacun vote selon son caractère et son métier ; suivre l’avis du groupe fait plaisir, passer outre fâche',
        reves: 'chaque matin, quelqu’un raconte son rêve (son village, son métier, un souvenir de famille, l’époque) : un petit bonus ou un malus pour la journée',
        quarantaine: 'la fièvre se transmet au bunker ; une chambre de quarantaine (plan donné) isole les malades',
        humidite: 'la pluie, les étages et le monde font monter l’humidité : moisissure, vivres gâtés, toux ; on aère, on chauffe, on ventile',
        jardin: 'des graines à semer dans un carré de semis (plan donné), le potager, la serre : saisons, arrosage, récoltes, fumier',
        animaux: 'des lapins qui se multiplient, un cochon qui mange les épluchures, le fumier de toutes les bêtes ; un fermier passe une fois par jour'};
    const optName = k => { const o = A().OPTS.find(x => x[0] === k); return `${o[1]} ${i18n(o[2])}`; };

    /* ═════════ L'accueil : six cases dans les réglages de la partie ═════════ */
    function start(form) {
        const box = form.querySelector('.bk-setup'); if (!box || box.querySelector('[data-pa-setup]')) return;
        const html = `<div data-pa-setup class="pa-setup">${A().OPTS.map(([k]) => `<label class="checkbox-line"><input type="checkbox" name="bk_${k}" checked> ${esc(optName(k))} <small class="muted">(${esc(i18n(DESC[k]))})</small></label>`).join('')}</div>`;
        const last = box.querySelector(':scope > small.muted');
        if (last) last.insertAdjacentHTML('beforebegin', html); else box.insertAdjacentHTML('beforeend', html);
    }

    /* ═════════ Au-dessus du bunker : le conseil, l'humidité, la quarantaine ═════════ */
    function councilHtml(G, big) {
        const a = A(), s = a.state(G), c = s.council; if (!c) return '';
        const D = a.DECISIONS[c.k], m = a.majority(c);
        const votes = Object.entries(c.votes).map(([id, [v, why]]) => { const p = G.people.find(x => x.id === id); if (!p) return ''; const W = B().TRAITS[why] || B().SKILLS.find(x => x[0] === why);
            return `<span class="bk-chip pa-vote ${v ? 'is-yes' : 'is-no'}" title="${esc(W ? i18n('surtout : {what}', {what: B().TRAITS[why] ? W[1] : W[2]}) : '')}">${v ? '✅' : '❌'} ${esc(p.name.split(' ')[0])}${W ? ` ${B().TRAITS[why] ? W[0] : W[1]}` : ''}</span>`; }).join('');
        const btn = v => `<button type="button" class="button small${m && m !== v ? ' secondary' : ''}" data-pa="vote" data-v="${v}">${esc(v === 'oui' ? i18n('✅ Oui') : i18n('❌ Non'))}${m === v ? ` <small>${esc(i18n('(avis du groupe)'))}</small>` : ''}</button>`;
        return `<div class="pa-council${big ? ' is-big' : ''}"><b>${D[0]} ${esc(D[1])}</b><span class="bk-chips">${votes}</span><span class="pa-btns">${btn('oui')}${btn('non')}</span>${big ? `<small class="muted">${esc(m ? i18n('Suivre l’avis du groupe fait plaisir ; passer outre fâche ceux qui pensaient autrement.') : i18n('Le groupe est partagé : à toi de trancher.'))}</small>` : ''}</div>`;
    }
    function world(w, G) {
        if (!A() || !G?.opt) return;
        const a = A(), s = a.state ? (a.OPTS.some(([k]) => G.opt[k]) ? a.state(G) : null) : null; if (!s) return;
        const chips = [];
        if (G.opt.humidite) chips.push(`<span class="pa-hum${s.hum >= 70 ? ' is-bad' : ''}" title="${esc(i18n('Humidité {h} % · moisissure {m} %', {h: Math.round(s.hum), m: Math.round(s.mold)}))}">💧 ${Math.round(s.hum)} %${s.mold >= 10 ? ` · 🍄 ${Math.round(s.mold)} %` : ''}</span>`);
        if (G.opt.quarantaine && s.quar.length) chips.push(`<span title="${esc(i18n('En quarantaine : {who}', {who: s.quar.map(id => G.people.find(p => p.id === id)?.name).filter(Boolean).join(', ')}))}">🚪 ${s.quar.length}</span>`);
        if (G.opt.jardin) { const n = Object.values(a.beds(G)).filter(b => b.bed).length; if (n) chips.push(`<span title="${esc(i18n('{n} bac(s) semé(s)', {n}))}">🌱 ${n}</span>`); }
        const cc = G.opt.conseil ? councilHtml(G, false) : '';
        if (!chips.length && !cc) { refreshSec(G); return; }
        w.insertAdjacentHTML('afterbegin', `<div class="pa-world">${chips.length ? `<div class="pa-chips">${chips.join('')}</div>` : ''}${cc}</div>`);
        refreshSec(G);
    }

    /* ═════════ L'onglet 📦 Réserves : « 🏡 Vie au bunker » ═════════ */
    function secHtml(G) {
        const a = A(), o = G.opt || {}; if (!a.OPTS.some(([k]) => o[k])) return '';
        const s = a.state(G), out = [`<h4>${esc(i18n('🏡 Vie au bunker'))}</h4>`];
        if (o.conseil) {
            out.push(`<h5>${esc(optName('conseil'))}</h5>`);
            out.push(s.council ? councilHtml(G, true) : `<p class="muted">${esc(i18n('Pas de décision en attente. Le conseil se réunit parfois vers 19 h.'))}</p>`);
            if (s.past.length) out.push(`<ul class="pa-past">${s.past.slice(0, 3).map(x => `<li>${a.DECISIONS[x.k][0]} ${esc(i18n('Jour {d}', {d: x.d}))} : ${esc(a.DECISIONS[x.k][1])} → <b>${esc(x.c === 'oui' ? i18n('oui') : x.c === 'non' ? i18n('non') : i18n('rien décidé'))}</b>${x.c && x.m && x.m !== x.c ? ` <small class="muted">${esc(i18n('(contre l’avis du groupe)'))}</small>` : ''}</li>`).join('')}</ul>`);
        }
        if (o.humidite) {
            const f = a.humFactors(G), sum = f.reduce((n, x) => n + x[2], 0);
            out.push(`<h5>${esc(optName('humidite'))}</h5><div class="bk-res"><span>💧 ${esc(i18n('Humidité'))}</span><b>${Math.round(s.hum)} %</b>${bar(100 - s.hum, 'pa-inv')}<span>🍄 ${esc(i18n('Moisissure'))}</span><b>${Math.round(s.mold)} %</b>${bar(100 - s.mold, 'pa-inv')}</div>
                <p class="pa-factors">${f.map(([ico, l, v]) => `<span class="bk-chip${v > 0 ? ' is-bad' : ''}">${ico} ${esc(l)} ${v > 0 ? '+' : '−'}${a.fmt(Math.abs(v))}</span>`).join(' ')} <small class="muted">${esc(i18n('{n} par heure en tout', {n: `${sum >= 0 ? '+' : '−'}${a.fmt(Math.abs(sum))}`}))}</small></p>
                <p class="muted">${esc(i18n('Au-dessus de 70 % la moisissure gagne : elle gâte les vivres (des bocaux ou un garde-manger frais protègent), fait tousser et use la santé.'))}</p>
                <div class="pa-btns"><button type="button" class="button small secondary" data-pa="air">${esc(i18n('🚪 Ouvrir la trappe pour aérer'))}</button><button type="button" class="button small secondary" data-pa="dry" ${B().has(G, 'poele') || B().has(G, 'cheminee') ? '' : 'disabled'}>${esc(i18n('🔥 Allumer le poêle pour sécher (1 bois)'))}</button></div>`);
        }
        if (o.quarantaine) {
            const cap = a.quarCap(G), sick = G.people.filter(p => p.hp > 0 && p.where === 'base' && p.ill?.k === 'fievre' && !s.quar.includes(p.id));
            out.push(`<h5>${esc(optName('quarantaine'))}</h5><p>${esc(cap ? i18n('{n} place(s) d’isolement.', {n: cap}) : i18n('Pas encore de chambre de quarantaine : son plan est à l’atelier (🛠️).'))} ${esc(s.quar.length ? i18n('Isolé·e·s : {who}.', {who: s.quar.map(id => G.people.find(p => p.id === id)?.name).filter(Boolean).join(', ')}) : '')}</p>${sick.length ? `<p class="bk-miss">${esc(i18n('🤧 Fiévreux qui peuvent contaminer les autres : {who}.', {who: sick.map(p => p.name).join(', ')}))}</p>` : ''}`);
        }
        if (o.jardin) {
            const bs = Object.values(a.beds(G)), seeds = Object.entries(s.seeds).filter(([c, n]) => n > 0 && a.cropOk(G, c));
            const cropL = c => `${a.CROPS[c][0]} ${esc(a.CROPS[c][1])}`;
            out.push(`<h5>${esc(optName('jardin'))}</h5><p>${esc(i18n('Graines :'))} ${seeds.length ? seeds.map(([c, n]) => `<span class="bk-chip">${a.CROPS[c][0]} ${n}</span>`).join(' ') : esc(i18n('aucune'))} · 💩 ${esc(i18n('fumier : {n}', {n: a.fmt(s.fumier)}))}</p>`);
            out.push(bs.length ? `<div class="pa-beds">${bs.map(b => { const it = B().ITEMS[b.k], bed = b.bed;
                if (bed) { const C = a.CROPS[bed.c], k = a.seasonK(G, b.type, bed.c);
                    return `<div class="pa-bed"><b>${it.ico} ${esc(it.name)}</b><span>${cropL(bed.c)}${bed.f ? ' 💩' : ''} · ${esc(i18n('{a} / {b} jours', {a: a.fmt(bed.gr), b: C[2]}))}${k === 0 ? ` · <span class="bk-miss">${esc(i18n('hors saison : ne pousse pas'))}</span>` : k < 1 ? ` · ${esc(i18n('pousse lentement'))}` : ''}</span>${bar(100 * bed.gr / C[2])}<small class="muted">💧 ${Math.round(bed.w)} %</small><button type="button" class="button small secondary" data-pa="uproot" data-key="${b.key}">${esc(i18n('Arracher'))}</button></div>`; }
                return `<div class="pa-bed is-empty"><b>${it.ico} ${esc(it.name)}</b><span class="muted">${esc(i18n('Vide. Semer :'))}</span><span class="pa-btns">${seeds.length ? seeds.map(([c]) => `<button type="button" class="button small secondary" data-pa="sow" data-key="${b.key}" data-c="${c}" title="${esc(i18n('{days} jours ; saisons : {s}', {days: a.CROPS[c][2], s: a.CROPS[c][3].map(x => B().SEASONS.find(y => y[0] === x)[1]).join(' ')}))}">${cropL(c)}</button>`).join('') : `<small class="muted">${esc(i18n('plus de graines'))}</small>`}</span></div>`; }).join('')}</div>`
                : `<p class="muted">${esc(i18n('Construis un 🟫 carré de semis (plan donné, à l’atelier) : on y sème ses graines. Le potager sous lampe et la serre servent aussi de bacs.'))}</p>`);
            out.push(`<p class="muted">${esc(i18n('Chaque matin, on arrose (1 L d’eau de pluie, sinon d’eau potable). Sans eau deux jours, tout sèche. Le fumier des bêtes fait mieux pousser. Hors saison, rien ne pousse dehors ; sous verre, moitié moins.'))}</p>`);
            if (B().hasRadio(G)) out.push(`<p class="pa-btns"><small class="muted">${esc(i18n('Échanger avec les voisins (1 ration et 1 plante → 3 sachets, une fois par jour) :'))}</small> ${Object.keys(a.CROPS).filter(c => a.cropOk(G, c)).map(c => `<button type="button" class="button small secondary" data-pa="seeds" data-c="${c}">＋ ${cropL(c)}</button>`).join('')}</p>`);
        }
        if (o.animaux) {
            const pets = G.pets || [];
            out.push(`<h5>${esc(optName('animaux'))}</h5>${pets.length ? `<ul class="pa-pets">${pets.map(p => `<li>${B().PETS[p.k][0]} <b>${esc(p.name)}</b> ${esc(lc(B().PETS[p.k][1]))}${p.k === 'lapin' && s.lap[p.id] ? ` · ${esc(i18n('{n} lapins', {n: s.lap[p.id]}))}` : ''}${a.FUMIER[p.k] ? ` · 💩 ${a.fmt(a.FUMIER[p.k])}${esc(i18n('/jour'))}` : ''}${p.hungry ? ` · <span class="bk-miss">${esc(i18n('a faim'))}</span>` : ''}</li>`).join('')}</ul>` : `<p class="muted">${esc(i18n('Pas encore de bête.'))}</p>`}
                <p class="pa-btns"><small class="muted">${esc(i18n('🧑‍🌾 Un fermier passe à la trappe (une bête par jour) :'))}</small> ${Object.entries(a.ANIMAL_PRICE).map(([k, c]) => `<button type="button" class="button small secondary" data-pa="buy" data-k="${k}" title="${esc(B().PETS[k][3])}">${B().PETS[k][0]} ${esc(B().PETS[k][1])} <small>${esc(a.costTxt(G, c))}</small></button>`).join('')}</p>`);
        }
        if (o.reves) out.push(`<h5>${esc(optName('reves'))}</h5>${s.dreams.length ? `<ul class="pa-dreams">${s.dreams.slice(0, 4).map(d => `<li class="${d.good ? '' : 'is-bad'}"><small class="muted">${esc(i18n('Jour {d}', {d: d.d}))}</small> ${esc(d.txt)}</li>`).join('')}</ul>` : `<p class="muted">${esc(i18n('Personne n’a encore raconté de rêve. Ça vient au réveil, vers 6 h.'))}</p>`}`);
        return out.join('');
    }
    function refreshSec(G) {
        const el = document.querySelector('.bk-dlg [data-pa-sec]'); if (!el || !G) return;
        if (el.contains(document.activeElement) && document.activeElement.matches('select, input')) return;
        const h = secHtml(G); if (el.dataset.h === String(h.length) && el._h === h) return; el._h = h; el.dataset.h = String(h.length); el.innerHTML = h;
    }
    /** ⚙️ Réglages : six interrupteurs ; 📦 Réserves : la section */
    function side(el, tab, G) {
        if (!A() || !G) return;
        if (tab === 'regl') {
            const after = [...el.querySelectorAll('.bk-optl')].pop(); if (!after || el.querySelector('[data-pa-opts]')) return;
            const o = G.opt || {};
            after.insertAdjacentHTML('afterend', `<div data-pa-opts class="pa-opts">${A().OPTS.map(([k]) => `<div class="bk-optl"><label class="ui-toggle"><input type="checkbox" data-bk-opt="${k}" ${o[k] ? 'checked' : ''}><i></i>${esc(optName(k))}</label><p class="ui-hint">${esc(i18n(DESC[k]))}</p></div>`).join('')}</div>`);
        }
        if (tab === 'res' && !el.querySelector('[data-pa-sec]')) { el.insertAdjacentHTML('beforeend', '<section class="pa-sec" data-pa-sec></section>'); refreshSec(G); }
    }

    /* ═════════ Les clics ═════════ */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-pa]'); if (!b || !b.closest('.bk-dlg') || !A()) return;
        const G = UIX()?.game?.(); if (!G) return;
        const a = A(), k = b.dataset.pa, d = b.dataset;
        const r = k === 'vote' ? a.decide(G, d.v) : k === 'air' ? a.aerate(G) : k === 'dry' ? a.dry(G) : k === 'sow' ? a.sow(G, d.key, d.c) : k === 'uproot' ? a.uproot(G, d.key) : k === 'seeds' ? a.buySeeds(G, d.c) : k === 'buy' ? a.buyAnimal(G, d.k) : null;
        if (!r) return;
        e.preventDefault(); e.stopPropagation();
        if (!r.ok) toast(r.err, 'error'); else if (G.log[0]?.txt) toast(G.log[0].txt);
        UIX()?.redraw?.(); refreshSec(G);
    });

    const reg = () => { const U = UIX(); if (!U || !Array.isArray(U.start)) return false; if (!U.start.includes(start)) { U.start.push(start); U.world.push(world); U.side.push(side); } return true; };
    if (!reg()) { ext.bunkerUI = ext.bunkerUI || {}; ['start', 'more', 'world', 'side'].forEach(k => { ext.bunkerUI[k] = Array.isArray(ext.bunkerUI[k]) ? ext.bunkerUI[k] : []; }); reg(); }
})();
