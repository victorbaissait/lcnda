/* LCNDA — ⏱ La fiche d'une personne se charge à mesure qu'on la lit (un seul mécanisme pour tous les blocs).
 *
 * Après le dessin de la fiche (app.js : renderPerson, une fois tout branché), chaque bloc [data-pblock] loin de l'écran est « mis en
 * attente » : son en-tête reste (le titre, la place, le sommaire), son contenu sort de la page le temps qu'il arrive à 600 px de l'écran
 * (IntersectionObserver). Les modules qui décorent les blocs (MutationObserver sur la page : 🌊 rivière, 🔎 Ce qui le concerne, lots…)
 * ne trouvent donc rien à remplir pour un bloc pas encore lu, et ne demandent rien au serveur ; à son retour, ils le voient arriver et le
 * remplissent comme d'habitude. Les blocs du premier écran ne sont jamais mis en attente.
 *
 * API : window.LCNDA_SHEET_LAZY = {
 *   place(id)           avant de redessiner la même fiche (app.js) : où on en est — à donner à veil
 *   veil(page, det, où)  après le dessin de la fiche (app.js)
 *   show(el)            ce bloc (ou tous ceux contenus dans el) tout de suite
 *   showAll()           toute la fiche (⌘F, imprimer, exporter, « Tout sur », aller à une section) — renvoie une promesse
 *   eager(key)          un bloc qui ne doit jamais attendre (un lot le déclare une fois)
 *   pending()           le nombre de blocs en attente
 *   here()              l'app vient d'aller à un bloc : c'est là qu'on est (rien à rattraper)
 *   holds(el)           el attend avec son bloc (sorti de la page, pas perdu : « if (!box.isConnected) return » le perdrait)
 *   steady(el)          quand ce bloc grandit, l'écran est déjà tenu en place ici : ne pas le compenser une deuxième fois }
 * Sans IntersectionObserver (ancien navigateur) ou dans un aperçu : rien n'est mis en attente.
 */
(function () {
    'use strict';
    const MARGIN = 300;
    /* ⏱ défilement (2026-12-10) : un bloc qui arrive revient AVANT d'être à l'écran (une hauteur d'écran d'avance, au-dessus comme
     * au-dessous), et les blocs reviennent l'un après l'autre, une image chacun (file « queue ») : jamais toute une rangée de blocs et leurs
     * décorations dans une seule longue tâche pendant qu'on défile — c'est ce qui laissait le haut de la fiche vide (le fond quadrillé) en
     * remontant : le navigateur défile sans pouvoir peindre tant que la page travaille. En attendant, le bloc garde son titre, sa hauteur
     * (mesurée, pas de saut) et un squelette gris (.is-lazy, app.css) : jamais une zone vide. Un bloc rendu reste rendu. */
    const AHEAD = () => Math.max(600, Math.round(innerHeight || 800));
    const queue = new Map(); // bloc → quand il a été demandé
    let pumping = false, lastScroll = 0, scrolled = false;
    // pendant qu'on défile, on laisse le navigateur défiler (et peindre) : les blocs reviennent dès qu'on s'arrête (120 ms), ou, si l'on
    // défile sans arrêt, ceux qui sont vraiment à l'écran depuis 400 ms. L'avance d'un écran ne compte qu'une fois qu'on a défilé : à
    // l'ouverture, seulement ce qui est à 300 px (autant de demandes au serveur qu'avant).
    document.addEventListener('scroll', e => {
        const sc = e.target === document ? document.scrollingElement : e.target, ours = spot ? spot.same() : own !== null && sheet?.isConnected && sc.contains(sheet) && Math.abs(sc.scrollTop - own) < 1;
        if (!ours) { lastScroll = performance.now(); scrolled = true; } // (la fiche remise à sa place : personne n'a défilé)
        if (!spot && sheet?.isConnected && sc.contains(sheet)) {
            own = null;
            // un grand saut (« aller à », le bas de la page) : on est ailleurs, rien à rattraper ; sinon ce qui a grandi entre deux images ne se voit pas
            if (!anc || Math.abs(sc.scrollTop - anc.y) > innerHeight * .9) aim(); else if (Math.abs(sc.scrollTop - anc.y) > 60) settle();
        }
        if (queue.size) pump();
    }, {capture: true, passive: true});
    addEventListener('resize', () => { if (queue.size) pump(); }, {passive: true});
    const inView = sec => { const r = sec.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    const within = (sec, m) => { const r = sec.getBoundingClientRect(); return r.bottom > -m && r.top < innerHeight + m && (r.width > 0 || r.height > 0); };
    /* ⏱ défilement rapide (2026-12-10, soir) : pendant qu'on défile, un bloc à l'écran revient tout de suite (son contenu : poser un
     * fragment, quelques ms) mais ses décorations (ext.afterPerson : en-tête, portrait, lectures au serveur… 50 à 250 ms) attendent qu'on
     * s'arrête, quelques blocs par tâche : le fil principal reste libre de repeindre ce qui arrive à l'écran (sinon : le fond quadrillé
     * seul, jusqu'à l'arrêt). Arrêté : comme avant, chaque bloc et ses décorations dans la même image. */
    const moving = () => performance.now() - lastScroll < 120;
    let afterT = 0;
    const afterLater = () => { if (afterT) return; afterT = setTimeout(function go() {
        afterT = 0; if (!batch?.size) return;
        if (moving()) { afterT = setTimeout(go, 120); return; }
        const all = [...batch], now = all.splice(0, 3); batch = new Set(now); after(); // (3 blocs à la fois : jamais une très longue tâche)
        if (all.length) { batch = new Set([...(batch || []), ...all]); afterT = setTimeout(go, 0); }
    }, 120); };
    function pump() {
        if (pumping) return; pumping = true;
        const step = () => {
            const t0 = performance.now();
            const mv = moving(), m = scrolled ? AHEAD() : MARGIN;
            const ready = x => within(x, m) && (!mv || inView(x));
            while (queue.size && performance.now() - t0 < (mv ? 6 : 10)) {
                const list = [...queue.keys()].filter(x => {
                    if (!x.isConnected || !held.has(x) || x.closest('[data-ws-snap]')) { queue.delete(x); return false; } // (dépassé : il attend dans la file, l'observateur l'en sort quand il est loin ; l'en sortir ici le perdait pour de bon si la fenêtre avait rétréci)
                    return ready(x); });
                if (!list.length) break;
                // le plus proche de ce qu'on regarde d'abord
                const mid = innerHeight / 2, dist = x => { const r = x.getBoundingClientRect(); return r.bottom < 0 ? -r.bottom : r.top > innerHeight ? r.top - innerHeight : Math.abs((r.top + r.bottom) / 2 - mid) - innerHeight; };
                list.sort((a, b) => dist(a) - dist(b));
                queue.delete(list[0]); restore(list[0]);
                if (batch?.size) { if (mv) afterLater(); else after(); } // arrêté : ses décorations tout de suite, dans la même image que lui
                settle(); // tout de suite : à l'image suivante, on aura peut-être défilé
            }
            // encore des blocs : à l'image suivante ; ceux qui attendent la fin du défilement : dans 120 ms ; les autres attendent un défilement
            if ([...queue.keys()].some(x => x.isConnected && held.has(x) && ready(x))) requestAnimationFrame(() => setTimeout(step, 0));
            else if (queue.size && mv) setTimeout(step, 120);
            else pumping = false;
        };
        requestAnimationFrame(() => setTimeout(step, 0));
    }
    // jamais en attente : l'identité et les événements (le cœur de la fiche, que d'autres outils décorent tout de suite : 🌦 météo des événements…)
    const EAGER = new Set(['identity', 'events']);
    const held = new Map(); // section → fragment
    const rides = new Map();
    const soon = []; // blocs cachés (« montré s'il a quelque chose ») tout près de l'écran : chargés juste après le premier écran // bloc visible → les blocs cachés (« montré s'il a quelque chose ») qui arrivent avec lui
    let io = null, detail = null, batch = null;

    /* ⚓ ce qu'on regarde ne bouge pas : un bloc qui se remplit, grandit ou se cache AU-DESSUS de l'écran pousse tout ce qui suit. On note donc ce
     * qui est en haut de l'écran et sa place dans la page (elle ne dépend pas du défilement) ; dès que la page change de hauteur, on défile
     * d'autant, avant que l'image soit peinte. L'ancrage du navigateur est éteint sur la fiche (app.css : .person-page) : sur un téléphone
     * les deux corrigeaient chacun leur tour, et la page partait plusieurs écrans plus loin (2026-12-25). */
    const heights = new WeakMap();
    const scroller = el => { for (let e = el.parentElement; e; e = e.parentElement) { if (e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) return e; } return document.scrollingElement; };
    const isPage = sc => sc === document.scrollingElement;
    // téléphone : la page entière défile, sous la barre du haut qui reste collée ; ce qu'on voit commence sous elle
    const lid = () => { const tb = document.querySelector('.topbar'); return tb && getComputedStyle(tb).position === 'sticky' ? Math.max(0, tb.getBoundingClientRect().bottom) : 0; };
    let sheet = null, anc = null, own = null, touched = null;
    ['click', 'input'].forEach(ev => document.addEventListener(ev, e => { const sec = e.target?.closest?.('#workspace [data-pblock]'); if (sec) touched = {sec, t: performance.now()}; }, {capture: true, passive: true}));
    const posOf = (el, sc) => { const r = el.getBoundingClientRect(); return el.isConnected && (r.width || r.height) ? r.top - (isPage(sc) ? 0 : sc.getBoundingClientRect().top) + sc.scrollTop : null; };
    /** noter ce qu'on regarde : le premier élément entier en haut de l'écran (au plus profond), son bloc, et le bloc suivant */
    function aim() {
        anc = null; if (spot || !sheet?.isConnected) return;
        const sc = scroller(sheet); if (!sc || sc.scrollTop < 2) return; // tout en haut : ce qui arrive se voit arriver
        const top = topOf(sc), end = isPage(sc) ? innerHeight : top + sc.clientHeight, seen = el => { const r = el.getBoundingClientRect(); return (r.width || r.height) && r.bottom > top + 1 ? r : null; };
        let el = sheet, deep = null, sec = null;
        for (let k = 0; k < 14; k++) {
            let hit = null, n = 0;
            for (const c of el.children) {
                if (++n > (sec ? 80 : 400)) break;
                const r = seen(c); if (!r) continue; if (r.top >= end) break;
                if (r.top < top - 1 && c.classList.contains('is-lazy')) continue; // pas encore rempli : il grandira vers le haut, ce qui suit ne bouge pas
                const cs = getComputedStyle(c); if (cs.position === 'sticky' || cs.position === 'fixed') continue; // (il suit l'écran)
                if (!/^inline/.test(cs.display) && !(c instanceof SVGElement)) hit = [c, r]; // un mot, un dessin, un rond qui tourne : on s'arrête à ce qui le porte
                break;
            }
            if (!hit) break;
            [el] = hit; deep = el; if (el.dataset.pblock) sec = el;
            if (hit[1].top >= top - 1) break; // entier : c'est lui
        }
        if (!deep) return;
        let next = null; // le premier bloc qui commence à l'écran, après celui-là
        for (let x = (sec || deep).nextElementSibling; x && !next; x = x.nextElementSibling) { const r = seen(x); if (r && r.top >= end) break; if (r && r.top >= top - 1) next = x; }
        const at = x => x && {el: x, pos: posOf(x, sc)};
        anc = {sc, y: sc.scrollTop, sec, h: sec ? sec.getBoundingClientRect().height : 0, deep: at(deep), block: at(sec), next: at(next)};
    }
    /** la page a changé (ou on défile) : ce qu'on regardait revient à sa place, puis on note ce qu'on regarde maintenant */
    function settle() {
        if (spot) return;
        if (anc && sheet?.isConnected && anc.sc.isConnected) {
            const {sc, sec, deep, block, next} = anc;
            // on vient de cliquer ou d'écrire dans ce bloc : il grandit sous le doigt, vers le bas ; sinon ce qu'on lisait reste, à défaut le bloc suivant
            const mine = sec && touched && touched.sec === sec && performance.now() - touched.t < 3000;
            const off = a => { const now = a && posOf(a.el, sc); return a && now !== null ? now - a.pos : null; }; // de combien il a bougé (null : il n'est plus là)
            // un élément qui a changé de place DANS son bloc (liste retriée, colonne refaite) n'est plus un repère : il a bougé plus que son bloc n'a grandi
            const kept = a => { const d = off(a); if (d === null || !sec) return d; const b = off(block); return b !== null && Math.abs(d - b) > Math.abs(sec.getBoundingClientRect().height - anc.h) + 1 ? null : d; };
            const d = mine ? off(block) ?? off(next) : kept(deep) ?? off(next) ?? off(block);
            if (d && Math.abs(d) >= 1) { sc.scrollTop += d; own = sc.scrollTop; }
        }
        aim();
    }
    /** l'app vient d'aller quelque part : c'est là qu'on est, rien à rattraper */
    const here = () => { const sc = sheet?.isConnected ? scroller(sheet) : null; if (sc) own = sc.scrollTop; scrolled = true; aim(); };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(es => { es.forEach(e => { if (heights.has(e.target)) heights.set(e.target, e.target.getBoundingClientRect().height); }); if (spot) spot.hold(); else settle(); if (queue.size) pump(); }) : null; // (un bloc du dessus raccourci ou caché : celui qui attendait arrive à l'écran sans qu'on ait défilé)
    const extra = new Set(); // suivis seulement pendant qu'on tient la place (📌 plus bas)
    const watch = (sec, h, forSpot) => { if (!ro || (forSpot && heights.has(sec))) return; if (forSpot) extra.add(sec); else extra.delete(sec); heights.set(sec, h ?? sec.getBoundingClientRect().height); ro.observe(sec); };

    /* 📌 la même fiche redessinée (après un enregistrement, un réglage, « ↶ Annuler ») : on reste devant le bloc qu'on regardait.
     * Les blocs qui se remplissent après coup (carte, arbre, lectures au serveur) sont d'abord tout petits : la page raccourcissait et
     * l'écran se retrouvait deux à quatre écrans plus loin. Chaque bloc garde donc un moment sa hauteur d'avant, et le bloc touché en
     * dernier (sinon le premier à l'écran) reste au même endroit pendant 9 s, ou jusqu'à ce qu'on défile, clique ou tape. */
    let spot = null, lastKey = '';
    const soft = new Map(); // bloc → {h : sa hauteur d'avant, until, seen et calm : sa vraie hauteur et depuis quand elle ne bouge plus}
    const WAITS = '.ui-spin, [aria-busy="true"]'; // (le rond qui tourne : ce bloc attend encore quelque chose)
    let softT = 0;
    ['pointerdown', 'keydown', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const sec = e.target?.closest?.('#workspace [data-pblock]'); if (sec) lastKey = sec.dataset.pblock; }, {capture: true, passive: true}));
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => leave(), {capture: true, passive: true}));
    const leave = () => {
        if (!spot) return; const {sc, page, seen} = spot; spot = null; seen?.disconnect();
        extra.forEach(x => { if (x !== sheet) ro?.unobserve(x); heights.delete(x); }); extra.clear(); // (la fiche elle-même reste suivie : un bloc du haut qui se remplit après coup ne pousse pas ce qu'on lit)
        sc.style.overflowAnchor = ''; page.style.removeProperty('min-height'); aim();
    };
    const topOf = sc => (isPage(sc) ? lid() : sc.getBoundingClientRect().top);
    function place(id) {
        leave();
        const page = document.querySelector('#workspace > .person-page'); if (!page || Number(page.dataset.sheetId) !== Number(id)) return null;
        const sc = scroller(page); if (!sc || sc.scrollTop < 2) return null;
        const top = topOf(sc), bottom = isPage(sc) ? innerHeight : top + sc.clientHeight, was = new Map(), vus = []; let first = null, mine = null;
        page.querySelectorAll('[data-pblock]').forEach(sec => {
            const r = sec.getBoundingClientRect(), key = sec.dataset.pblock; if (!r.height) return;
            was.set(key, r.height);
            if (r.bottom <= top + 1 || r.top >= bottom) return;
            const ici = {key, at: r.top - top}; vus.push(ici);
            if (!first) first = ici;
            if (key === lastKey) mine = ici;
        });
        const ref = mine || first;
        return {was, ref, vus: vus.sort((a, b) => (b === ref) - (a === ref)), y: sc.scrollTop, h: page.getBoundingClientRect().height};
    }
    function stay(page, where) {
        const sc = scroller(page) || document.getElementById('workspace'); if (!sc) return;
        // sa hauteur d'avant, le temps de se remplir (lire tout, puis écrire tout : une seule mise en page)
        const secs = [...page.querySelectorAll('[data-pblock]')].map(sec => [sec, sec.getBoundingClientRect().height, where.was.get(sec.dataset.pblock) || 0]);
        secs.forEach(([sec, h, old]) => { if (h && old > h + 1 && !(sec.dataset.pblock === where.ref?.key && where.ref.at >= 0)) keepTall(sec, old); });
        const t0 = performance.now(), end = t0 + 9000;
        // le repère, puis les autres blocs qu'on voyait : celui du haut peut rester caché le temps que sa réponse arrive
        const reperes = where.vus.map(v => ({at: v.at, el: page.querySelector(`[data-pblock="${CSS.escape(v.key)}"]`)}));
        let set = null;
        sc.style.overflowAnchor = 'none'; // (l'ancrage du navigateur bougerait la page en même temps que nous)
        // jamais plus courte qu'avant pendant ce temps : une page qui raccourcit un instant (un bloc vidé, puis rempli) ramène l'écran vers le haut
        page.style.minHeight = `${Math.round(where.h)}px`;
        // la fiche est devenue plus courte (sections repliées, blocs masqués, lignes supprimées) : sa hauteur d'avant laissait le quadrillage seul sous les yeux
        const vide = () => { let b = 0; for (const x of page.children) b = Math.max(b, x.getBoundingClientRect().bottom); return b < (isPage(sc) ? innerHeight : topOf(sc) + sc.clientHeight) - 160; };
        const me = spot = {sc, page,
            same: () => set !== null && Math.abs(sc.scrollTop - set) < 1,
            hold() {
                if (spot !== me) return;
                const now = performance.now(); if (!page.isConnected || now > end || (now - t0 > 650 && vide())) { leave(); return; }
                const cur = sc.scrollTop, max = sc.scrollHeight - sc.clientHeight;
                const r = reperes.find(x => x.el?.isConnected && x.el.offsetHeight), off = r ? r.el.getBoundingClientRect().top - topOf(sc) - r.at : where.y - cur;
                if (Math.abs(off) < 1) { set = cur; return; }
                if (set !== null && Math.abs(cur - set) > 2 && !(cur < set && cur >= max - 2)) { leave(); return; } // l'app (ou un « aller à ») a défilé ailleurs : on ne la contrarie pas
                sc.scrollTop = cur + off; set = sc.scrollTop;
            },
        };
        me.hold(); [page, ...page.children].forEach(x => watch(x, undefined, true)); secs.forEach(([sec, h]) => watch(sec, h, true)); // (chaque morceau qui grandit prévient)
        // un bandeau qui arrive au-dessus (réponse du serveur) : la fiche garde sa hauteur d'avant, rien ne « grandit » — il poussait l'écran jusqu'au rappel suivant
        me.seen = new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(x => { if (x.nodeType === 1) watch(x, undefined, true); })); me.hold(); }); me.seen.observe(page, {childList: true});
        [60, 250, 700, 1500, 3000, 4500, 6000, 7500, 9100].forEach(t => setTimeout(() => me.hold(), t));
    }
    function keepTall(sec, h) {
        sec.style.minHeight = `${Math.min(h, 8000)}px`; soft.set(sec, {h, until: performance.now() + 4000, seen: -1, calm: 0});
        if (!softT) softT = setTimeout(function go() {
            softT = 0; const list = [...soft].filter(([x]) => { if (x.isConnected && !held.has(x)) return true; soft.delete(x); return false; });
            // (la mesure raccourcit la page un instant : sans ces deux lignes, l'ancrage du navigateur prenait ce raccourci pour un vrai
            // changement et emmenait l'écran plusieurs écrans plus loin)
            const sc = list.length ? scroller(list[0][0]) : null, y = sc?.scrollTop; if (sc) sc.style.overflowAnchor = 'none';
            list.forEach(([x]) => x.style.removeProperty('min-height'));
            const now = list.map(([x]) => x.getBoundingClientRect().height);
            // rendue dès qu'il ne bouge plus et n'attend plus rien : un bloc vraiment raccourci (des lignes supprimées) laissait 4 s de vide
            const t = performance.now(), wait = list.map(([x]) => !!x.querySelector(WAITS));
            list.forEach(([x, o], i) => {
                if (wait[i] || Math.abs(now[i] - o.seen) > 1) { o.seen = now[i]; o.calm = t; }
                if (now[i] >= o.h - 2 || t > o.until || t - o.calm > 1000) soft.delete(x); else x.style.minHeight = `${Math.min(o.h, 8000)}px`;
            });
            if (sc) { if (Math.abs(sc.scrollTop - y) > 1) sc.scrollTop = y; requestAnimationFrame(() => { if (!spot) sc.style.overflowAnchor = ''; }); }
            if (soft.size) softT = setTimeout(go, 400);
        }, 400);
    }

    function restore(sec) {
        const frag = held.get(sec); if (!frag) return;
        held.delete(sec); queue.delete(sec); io?.unobserve(sec);
        const tall = parseFloat(sec.style.minHeight) || 0;
        sec.appendChild(frag); sec.classList.remove('is-lazy'); sec._lcNet = Date.now(); sec.style.removeProperty('min-height'); sec.removeAttribute('aria-busy');
        if (sec._lcTall && tall) { sec._lcTall = 0; keepTall(sec, tall); } // (fiche redessinée : il se remplit d'abord, puis reprend sa hauteur à lui)
        (batch ||= new Set()).add(sec);
        const r = rides.get(sec); if (r) { rides.delete(sec); r.forEach(restore); }
        if (batch.size === 1) queueMicrotask(() => { if (afterT || (scrolled && moving())) afterLater(); else after(); }); // (en défilant : plus tard, voir afterLater)
    }
    /* les modules qui remplissent leur bloc une fois la fiche dessinée (ext.afterPerson) : on les rappelle pour les blocs qui arrivent,
     * en ne leur montrant QUE ces blocs-là (le reste de la fiche, déjà rempli, ne repart pas au serveur) */
    const D = Document.prototype, E = Element.prototype, Q = {dqs: D.querySelector, dqa: D.querySelectorAll, eqs: E.querySelector, eqa: E.querySelectorAll};
    function after() {
        const set = [...(batch || [])].filter(x => x.isConnected); batch = null; if (!set.length || !detail) return;
        const ws = document.getElementById('workspace');
        const ok = el => !ws || !ws.contains(el) || set.some(sec => sec.contains(el) || el.contains(sec));
        const one = f => function (sel) { const el = f.call(this, sel); if (!el || ok(el)) return el; const all = [...(f === Q.dqs ? Q.dqa : Q.eqa).call(this, sel)].filter(ok); return all[0] || null; };
        const many = f => function (sel) { const list = [...f.call(this, sel)].filter(ok); return Object.assign(list, {item: i => list[i] || null}); };
        const scoped = run => { const keep = [D.querySelector, D.querySelectorAll, E.querySelector, E.querySelectorAll];
            D.querySelector = one(Q.dqs); D.querySelectorAll = many(Q.dqa); E.querySelector = one(Q.eqs); E.querySelectorAll = many(Q.eqa);
            try { return run(); } finally { [D.querySelector, D.querySelectorAll, E.querySelector, E.querySelectorAll] = keep; } };
        /* ⏱ ce qu'un module remet « juste après » (setTimeout de 0 : refaire l'en-tête, redécorer le portrait…) ne voit, lui aussi, que les
         * blocs qui arrivent : avant, chaque bloc arrivé en défilant refaisait tout l'en-tête de la fiche (≈ 250 changements de la page en
         * un défilement, et la centaine d'observateurs de page derrière : des tâches de 0,3 à 0,8 s pendant qu'on défile) */
        const ST = window.setTimeout;
        window.setTimeout = function (fn, ms, ...args) { if (typeof fn !== 'function' || Number(ms) > 50) return ST.call(window, fn, ms, ...args); return ST.call(window, (...a) => scoped(() => fn(...a)), ms, ...args); };
        try { scoped(() => { late.forEach(([fn, args]) => { try { fn(...args); } catch (e) { console.error(e); } }); (window.LCNDA_EXT?.afterPerson || []).forEach(fn => { try { fn(detail); } catch (e) { console.error(e); } }); }); }
        finally { if (window.setTimeout !== ST) window.setTimeout = ST; }
    }
    /* un bloc qui se branche « juste après son dessin » (setTimeout de 0 dans son rendu : chercher sa case, y poser les clics) ne trouve pas
     * sa case si elle attend : ces petits rappels sont notés pendant le dessin de la fiche et rejoués, comme ext.afterPerson, à son arrivée */
    let late = [], origST = null;
    function capture(on) {
        // seul un rappel qui a cherché quelque chose sans le trouver (sa case attendait) est gardé pour être rejoué : jamais un simple appel au serveur
        if (on) { late = []; if (origST) return; origST = window.setTimeout; window.setTimeout = function (fn, ms, ...args) {
            if (typeof fn !== 'function' || Number(ms) > 50) return origST.call(window, fn, ms, ...args);
            const run = (...a) => { let miss = false; const w = f => function (sel) { const r = f.call(this, sel); if (!r || (typeof r.length === 'number' && !r.length)) miss = true; return r; };
                const keep = [D.querySelector, D.querySelectorAll, E.querySelector, E.querySelectorAll];
                D.querySelector = w(keep[0]); D.querySelectorAll = w(keep[1]); E.querySelector = w(keep[2]); E.querySelectorAll = w(keep[3]);
                try { return fn(...a); } finally { [D.querySelector, D.querySelectorAll, E.querySelector, E.querySelectorAll] = keep; if (miss && held.size) late.push([fn, a]); } };
            return origST.call(window, run, ms, ...args); }; }
        else if (origST) { window.setTimeout = origST; origST = null; }
    }
    function show(el) {
        if (!el) return;
        if (held.has(el)) restore(el);
        el.querySelectorAll?.('[data-pblock].is-lazy').forEach(restore);
        const up = el.closest?.('[data-pblock].is-lazy'); if (up) restore(up);
    }
    // les décorations mises de côté pendant un défilement : maintenant (imprimer, exporter, chercher dans la page veulent tout)
    const flushAfter = () => { if (afterT) { clearTimeout(afterT); afterT = 0; } if (batch?.size) after(); };
    function showAll() { [...held.keys()].forEach(restore); flushAfter(); return new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0))); }
    const near = sec => { const r = sec.getBoundingClientRect(); return r.bottom > -MARGIN && r.top < innerHeight + MARGIN && (r.width > 0 || r.height > 0); };

    function veil(page, det = null, where = null) {
        held.forEach((_, sec) => { if (!sec.isConnected) { held.delete(sec); io?.unobserve(sec); } });
        rides.forEach((_, sec) => { if (!sec.isConnected) rides.delete(sec); });
        detail = det; scrolled = false;
        if (page && sheet !== page && !page.closest('.lcd-frame-doc, [data-fsec-live]')) { if (sheet) ro?.unobserve(sheet); sheet = page; anc = null; own = null; ro?.observe(page); } // (jamais un aperçu)
        if (page && where) stay(page, where); // la même fiche : les hauteurs d'avant, et le même bloc sous les yeux
        if (!page || typeof IntersectionObserver !== 'function' || page.closest('.lcd-frame-doc, [data-fsec-live]') || window.LCNDA_SHEET_LAZY_OFF) return;
        // (scrollMargin : sur un ordinateur, c'est #workspace qui défile, et il coupait l'avance de rootMargin — les blocs n'arrivaient qu'une fois à l'écran)
        if (!io) io = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting) { if (!queue.has(e.target)) queue.set(e.target, performance.now()); } else queue.delete(e.target); }); if (queue.size) pump(); }, {rootMargin: `${AHEAD()}px 0px`, scrollMargin: `${AHEAD()}px 0px`});
        // ⏱ toutes les places lues d'abord (une seule mise en page), puis les blocs vidés : lire après chaque bloc vidé refaisait la mise en
        // page de toute la fiche 80 fois (≈ 0,25 s avant que la fiche n'apparaisse)
        const secs = [...page.querySelectorAll('[data-pblock]')], rects = secs.map(sec => sec.getBoundingClientRect());
        secs.forEach((sec, i) => {
            const key = sec.dataset.pblock, r = rects[i];
            if (held.has(sec) || EAGER.has(key) || (r.bottom > -MARGIN && r.top < innerHeight + MARGIN && (r.width > 0 || r.height > 0))) return;
            const keep = sec.querySelector(':scope > header.card-head');
            const kids = [...sec.childNodes].filter(n => n !== keep); if (!kids.length) return;
            const h = r.height;
            const frag = document.createDocumentFragment(); kids.forEach(n => frag.appendChild(n));
            held.set(sec, frag); sec.classList.add('is-lazy'); sec.setAttribute('aria-busy', 'true'); if (soft.delete(sec)) sec._lcTall = 1;
            sec.style.minHeight = `${Math.max(96, Math.min(h || 0, 8000))}px`; // sa vraie hauteur : rien ne saute quand il revient
            io.observe(sec); // (un bloc caché ne croise jamais l'écran : il arrive avec son voisin, plus bas, ou dès qu'on le montre)
            watch(sec, Math.max(96, Math.min(h || 0, 8000)));
        });
        // un bloc caché tant qu'il n'a rien (il se montre une fois rempli) : il arrive avec le bloc visible juste avant lui (ou après)
        const all = [...page.querySelectorAll('[data-pblock]')];
        all.forEach((sec, i) => {
            if (!held.has(sec) || !sec.hidden) return;
            const nb = [...all.slice(0, i).reverse(), ...all.slice(i + 1)].find(x => !x.hidden && x.parentElement === sec.parentElement) || all.slice(0, i).reverse().find(x => !x.hidden);
            if (!nb || !held.has(nb)) { soon.push(sec); return; } // près de l'écran mais invisible tant qu'il est vide : juste après ce qui se voit
            if (!rides.has(nb)) rides.set(nb, []); rides.get(nb).push(sec);
        });
        batch = null;
        idleAll();
        // les blocs cachés près de l'écran : quand les lectures de ce qui se voit sont finies (0,5 s sans lecture), au plus 4 s après
        if (soon.length) { const list = soon.splice(0), t0 = performance.now(); let calm = 0;
            const tick = () => { if (!list.some(x => x.isConnected && held.has(x))) return; const busy = window.LCNDA_READS_BUSY?.() || 0; calm = busy ? 0 : calm || performance.now();
                if ((calm && performance.now() - calm > 500) || performance.now() - t0 > 4000) list.forEach(restore); else setTimeout(tick, 100); };
            setTimeout(tick, 100); }
    }

    // ce qui a besoin de toute la fiche : imprimer (le navigateur, ou le bouton de l'app) et la recherche dans la page
    window.addEventListener('beforeprint', () => { [...held.keys()].forEach(restore); flushAfter(); });
    // un clic (ou une touche) dans un bloc dont les décorations attendent la fin du défilement : elles d'abord (ses boutons branchés)
    ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, e => { if (afterT && batch?.size && [...batch].some(sec => sec.contains(e.target))) flushAfter(); }, {capture: true, passive: true}));
    document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.altKey && String(e.key).toLowerCase() === 'f' && held.size) [...held.keys()].forEach(restore); }, true);

    /* ♿ lecteurs d'écran et clavier : un bloc en attente ne reste pas « occupé » (aria-busy) pour qui ne défile pas.
     *  - un bloc qui reçoit le focus (Tab, ou le lecteur d'écran qui y entre) revient aussitôt ;
     *  - au clavier (Tab déjà utilisé) ou avec « 🦮 Lecteur d'écran → Décrire les images » (Réglages → Accessibilité) : une fois la fiche
     *    calme (plus de lecture au serveur, pas de défilement), les blocs en attente reviennent l'un après l'autre, un toutes les 150 ms.
     *  À la souris seule, rien ne change (les blocs arrivent en défilant, autant de demandes au serveur qu'avant). */
    let kb = false, idleT = 0;
    const a11yWants = () => kb || document.documentElement.classList.contains('a11y-alt');
    function idleAll(wait = 2500) {
        if (idleT || !held.size || !a11yWants()) return;
        idleT = setTimeout(function go() {
            idleT = 0; [...held.keys()].forEach(sec => { if (!sec.isConnected) { held.delete(sec); io?.unobserve(sec); } });
            if (!held.size) return;
            if (moving()) { idleT = setTimeout(go, 400); return; }
            if ((window.LCNDA_READS_BUSY?.() || 0) > 2) { idleT = setTimeout(go, 250); return; } // au plus 2 lectures au serveur à la fois
            const list = [...held.keys()], next = list.find(x => !x.hidden) || list[0];
            restore(next); idleT = setTimeout(go, 120);
        }, wait);
    }
    document.addEventListener('keydown', e => { if (e.key === 'Tab' && !kb) { kb = true; idleAll(600); } }, {capture: true, passive: true});
    document.addEventListener('focusin', e => { const sec = e.target.closest?.('[data-pblock].is-lazy'); if (sec && held.has(sec)) restore(sec); }, true);

    // un élément mis de côté avec son bloc (le temps qu'il arrive à l'écran) est toujours là : ce qui le remplit après une lecture le remplit quand même
    const holds = el => !!el && [...held.values()].some(f => f.contains(el));
    const steady = el => !!spot || (!!ro && !!sheet && sheet.isConnected && sheet.contains(el));
    window.LCNDA_SHEET_LAZY = {place, veil, capture, show, showAll, here, holds, steady, eager: key => { EAGER.add(String(key)); }, pending: () => held.size, MARGIN};
})();

/* LCNDA — 🔌 La fiche d'une personne ne demande rien à Internet toute seule.
 * Les lectures faites pendant qu'une fiche est à l'écran partent « sur place » (en-tête X-LCNDA-Local : lib/collections.php,
 * lcnda_net_guard) : ce qui est déjà gardé s'affiche ; sinon le bloc montre « 🔍 Chercher … ↗ », et la case « Chercher tout seul
 * à l'ouverture d'une fiche », éteinte au départ (réglage « genealogie-fiche-internet »). Essai : tests/test-choix-vie-privee.js */
(function () {
    'use strict';
    const KEY = 'genealogie-fiche-internet', BNF = 'genealogie-adn-livres';
    const BNF_BLOCK = 'adn_livres';
    // lecture → bloc de fiche, sites interrogés, mots du bouton
    const GO = '🔍 Chercher sur Internet ↗';
    const BLOCKS = {
        [BNF_BLOCK]: ['data.bnf.fr', '🔍 Chercher à la Bibliothèque nationale ↗'],
        cplus_cemeteries: ['OpenStreetMap', '🔍 Chercher les cimetières autour ↗'],
        cplus_newspapers: ['Library of Congress', '🔍 Chercher dans les vieux journaux ↗'],
        telech_d: ['Library of Congress'], lot10_objets_traces: ['OpenStreetMap, GBIF'], terre_gens: ['Géorisques, Géoplateforme (IGN)'],
        l10v_village: ['POP (ministère de la Culture), Géoplateforme (IGN)'], ta_village: ['Géoplateforme (IGN)'], commune_culture: ['Base Adresse Nationale, Wikimedia Commons'],
        terroir: ['Wiktionnaire, Wikimedia Commons'], terre_mots: ['Wikidata'], boussole_rues: ['Wikipédia'], mr_metier: ['Sandre (eaufrance)'],
        l8a_ciel: ['Wikimedia Commons'], terre_quotidien: ['Wikimedia Commons'], l8a_metier: ['Wikidata, Wikimedia Commons'], lot9_sons_enfance: ['GBIF, Wikimedia Commons'],
    };
    const ACTIONS = {adn_livres: BNF_BLOCK, cplus_cemeteries: 'cplus_cemeteries', cplus_newspapers: 'cplus_newspapers', td_loc: 'telech_d',
        l10o_plaques: 'lot10_objets_traces', l10o_herbier: 'lot10_objets_traces', l10t_risques: 'terre_gens', l10t_marche: 'terre_gens', l10v_pop: 'l10v_village', l10v_forets: 'l10v_village',
        telech_a_clc: 'ta_village', cc_rues: 'commune_culture', cc_credit: 'commune_culture', tr_nom: 'terroir', tr_credit: 'terroir',
        tm_homonymes: 'terre_mots', br_day: 'boussole_rues', mr_rivers: 'mr_metier', l8a_maps: 'l8a_metier', l9a_gbif: 'lot9_sons_enfance'};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const read = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
    const auto = b => (b === BNF_BLOCK ? read(BNF).auto === true : read(KEY)[b] === true);
    function setAuto(b, on) {
        const k = b === BNF_BLOCK ? BNF : KEY, s = read(k);
        if (b === BNF_BLOCK) s.auto = on; else s[b] = on;
        try { localStorage.setItem(k, JSON.stringify(s)); } catch (_) { /* rien */ }
    }
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.body.classList.contains('ms-on');
    // (quand des blocs en attente arrivent, la page ne montre qu'eux aux modules : after(), plus haut. Ici, il faut voir toute la fiche.)
    const dansPage = Document.prototype.querySelector, dansBloc = Element.prototype.querySelector;
    const sheet = () => dansPage.call(document, '#workspace > .person-page'), fenetre = () => dansPage.call(document, 'dialog[open]');
    const section = b => { const s = sheet(); return s ? dansBloc.call(s, `[data-pblock="${b}"]`) : null; };
    let pid = 0, clicked = 0;
    const allowed = new Set(), waiting = new Map(); // bloc cliqué · bloc → les lectures qui attendent le bouton
    const outils = new Set(), refus = new Set(); // les outils lancés d'un clic, en cours · les lectures refusées faute de clic
    const cle = (action, params) => action + JSON.stringify(params ?? null);
    /** Un outil lancé d'un clic (« ▸ plus », « Tout voir », 🧺 Données…) : ce qu'il demande est voulu, jusqu'à sa réponse. host : là où il l'écrit. */
    async function voulu(run, host) {
        const o = {host}, fin = () => { clearTimeout(o.t); outils.delete(o); };
        outils.add(o); o.t = setTimeout(fin, 90000);
        try { return await run(); } finally { fin(); }
    }
    /** Demandé par la fiche elle-même ? el : l'endroit où la réponse sera écrite (true : un bloc de la fiche). Ni une fenêtre, ni un outil lancé d'un clic. */
    const parking = el => !!el?.closest?.('.ts-parking'); // là où « Ce qui le concerne » lance ses sources
    const deLaFiche = el => el === true || (!!el && (!el.isConnected || sheet()?.contains(el) || parking(el)) && ![...outils].some(o => o.host?.contains(el))); // plus dans la page : la fiche que l'on vient de quitter
    function follow() {
        const now = Number(A().state?.currentPersonId) || 0;
        if (now === pid) return;
        pid = now; allowed.clear(); clicked = 0;
        const old = [...waiting.values()].flat(); waiting.clear();
        old.forEach(w => w.reject(new Error(T('Rien n’a été demandé sur Internet.'))));
    }
    /** Cette lecture reste-t-elle sur place ? Un bloc de la fiche dit d'où il demande : api(action, params, {bloc: el}). Il attend son bouton,
     *  même derrière une fenêtre ; ce que demande une fenêtre, ou un outil, on vient de le vouloir. */
    function local(action, el) {
        follow();
        const delle = deLaFiche(el);
        if (!sheet()) return delle; // la fiche d'avant est partie, la nouvelle n'est pas encore dessinée
        if (!delle && (outils.size || fenetre())) return false;
        const b = ACTIONS[action];
        if (b && section(b)) return !(auto(b) || allowed.has(b));
        return delle || Date.now() - clicked > 1500; // ailleurs sur la fiche : un bouton que l'on vient de toucher vaut demande
    }
    /** Un module redemande ce qu'il garde en mémoire ; vrai : il l'oublie et le refait. On le veut, cette fois : si un bloc de la fiche
     *  l'attendait, cette lecture-là part, pour les deux. Un bloc le veut et on l'avait refusé à une source : il pourra attendre son bouton.
     *  Une source essaie toute seule ce qu'un bloc attend : elle aura sa réponse (« il faudrait Internet ») sans attendre le bouton. */
    function encore(action, params, el) {
        const k = cle(action, params), b = ACTIONS[action], l = waiting.get(b) || [], mine = l.filter(w => w.k === k);
        if (local(action, el)) return parking(el) ? mine.length > 0 : refus.delete(k);
        if (mine.length) {
            const rest = l.filter(w => w.k !== k); if (rest.length) waiting.set(b, rest); else waiting.delete(b);
            mine.forEach(w => w.again().then(w.resolve, w.reject)); paint();
        }
        return refus.delete(k);
    }
    /** ce que la fiche essaie toute seule, source après source, attend un moment calme : ni fenêtre, ni outil, ni bouton que l'on vient de toucher */
    async function calme() { while (sheet() && (outils.size || fenetre() || Date.now() - clicked < 1600)) await new Promise(r => setTimeout(r, 400)); }
    /** il faudrait Internet : la lecture attend le bouton de son bloc (rien à faire si ce bloc n'est pas là, ni pour une source essayée toute seule) */
    function wait(action, again, params, el) {
        const b = ACTIONS[action], k = cle(action, params);
        if (!b || !sheet() || !section(b) || parking(el)) { refus.add(k); return null; }
        return new Promise((resolve, reject) => {
            if (!waiting.has(b)) waiting.set(b, []);
            waiting.get(b).push({resolve, reject, again, k});
            paint();
        });
    }
    function go(b) {
        allowed.add(b);
        const list = waiting.get(b) || []; waiting.delete(b);
        list.forEach(w => w.again().then(w.resolve, w.reject));
        paint();
    }
    /** une image d'Internet dans un bloc : son adresse attend le même bouton (dans une fenêtre, elle vient tout de suite : paint). Rend
     *  l'attribut à écrire. */
    function src(url, b) {
        follow();
        const later = !!sheet() && !auto(b) && !allowed.has(b);
        if (later) queueMicrotask(() => requestAnimationFrame(paint));
        return `${later ? 'data-net-src' : 'src'}="${esc(url)}"`;
    }
    const vient = i => { i.src = i.dataset.netSrc; delete i.dataset.netSrc; };
    function paint() {
        const page = sheet(); if (!page) return;
        document.querySelectorAll('dialog[open] img[data-net-src]').forEach(vient);
        for (const [b, [sites, label]] of Object.entries(BLOCKS)) {
            const box = page.querySelector(`[data-pblock="${b}"]`);
            if (!box || box.classList.contains('is-lazy')) continue; // pas encore lu : rien à y ajouter
            const imgs = box.querySelectorAll('img[data-net-src]');
            if (allowed.has(b) || auto(b)) imgs.forEach(vient);
            const asked = waiting.has(b), more = !asked && !!box.querySelector('img[data-net-src]');
            const want = kiosk() ? '' : asked ? 'wait' : more ? 'images' : auto(b) ? 'auto' : '';
            let bar = box.querySelector(':scope > .fiche-net');
            if (box.classList.contains('fiche-net-wait') !== (asked && !kiosk())) box.classList.toggle('fiche-net-wait', asked && !kiosk());
            if (!want) { bar?.remove(); continue; }
            if (asked && box.hidden) box.hidden = false;
            if (bar?.dataset.ficheNet === want) continue;
            bar?.remove();
            const check = UI().checkHtml ? UI().checkHtml(T('Chercher tout seul à l’ouverture d’une fiche'), {checked: auto(b), attrs: `data-fiche-net-auto="${b}"`})
                : `<label class="checkbox-line"><input type="checkbox" data-fiche-net-auto="${b}"${auto(b) ? ' checked' : ''}> ${esc(T('Chercher tout seul à l’ouverture d’une fiche'))}</label>`;
            box.insertAdjacentHTML('beforeend', `<div class="fiche-net" data-fiche-net="${want}">${want === 'auto' ? '' : `<p><button type="button" class="button small" data-fiche-net-go="${b}">${esc(T(label || GO))}</button></p>
                <p class="muted">${esc(T('Rien n’est envoyé tant que tu n’as pas cliqué. Sites : {s}.', {s: sites}))}</p>`}${check}</div>`);
        }
    }
    document.addEventListener('click', e => {
        const go1 = e.target.closest?.('[data-fiche-net-go]');
        if (go1) { e.preventDefault(); go(go1.dataset.ficheNetGo); return; }
        const btn = e.target.closest?.('button, summary, [role="button"], input');
        if (!btn || !sheet() || btn.closest('.fiche-net')) return;
        clicked = Date.now();
        const b = btn.closest('[data-pblock]')?.dataset.pblock; if (b) allowed.add(b);
    }, true);
    document.addEventListener('change', e => {
        const c = e.target.closest?.('[data-fiche-net-auto]'); if (!c) return;
        const b = c.dataset.ficheNetAuto; setAuto(b, c.checked);
        const bar = c.closest('.fiche-net'); if (bar) bar.dataset.ficheNet = '';
        if (c.checked) go(b); else paint();
    });
    let frame = 0;
    new MutationObserver(() => {
        if (frame) return;
        frame = requestAnimationFrame(() => { frame = 0; follow(); paint(); });
    }).observe(document.documentElement, {childList: true, subtree: true});
    window.LCNDA_FICHE_NET = {local, wait, encore, voulu, calme, src, paint, auto, setAuto, BLOCKS, ACTIONS};
})();
