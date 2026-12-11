/* LCNDA — ☢ Le bunker, extension C : le moteur (sans écran, aussi dans Node : tests/test-bunker-plusC.js).
 * S'inscrit avec LCNDA_BUNKER.use({newGame, step, day}) ; tout ce qu'elle garde est dans g.plusC (une vieille partie sans g.plusC se charge : valeurs de départ).
 *  📖 journal de bord : une page par jour écrite toute seule (faits marquants, qui a fait quoi, morts et naissances, météo) — option « journal » ;
 *  🧱 arranger son bunker : agrandir un étage (jusqu'à 3 places de plus, avec un coût qui monte) — option « agrandir » ;
 *  🏘️ le grand départ : quand on est prêt (jours tenus, adultes, provisions, outils, graines), quitter l'abri pour fonder un village — option « depart » ;
 *  🌙 mode tranquille : une difficulté de plus (DIFFS.tranquille, calm) — ni pillards ni incendie ni mort violente, des petits bonheurs ;
 *  🎁 héritage entre parties : une chose (objet, plan, savoir, objet du coffre) gardée pour la partie suivante — option « heritage » ;
 *     le coffre de famille (HEIRLOOMS) gagne deux sortes : 🌱 graines et 🎻 instrument de musique ;
 *  👨‍👩‍👧 plusieurs générations : les enfants apprennent des aînés, prennent la relève, la lignée du bunker est gardée — option « lignee ».
 * Les parties restent en localStorage « lcnda-bunker* » (jamais en base) ; l'héritage : « lcnda-bunker-heritage » (géré par l'écran).
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const B = root.LCNDA_BUNKER; if (!B || B.plusC) return;
    const i18n = (s, v) => { const I = root.LCNDA_I18N; if (I && I.t) return I.t(s, v); return v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s; };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
    const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
    const log = (g, txt, kind = 'info') => { g.log.unshift({t: g.t, txt, kind}); if (g.log.length > 250) g.log.length = 250; };
    const opt = (g, k) => !!g.opt?.[k];
    const C = B.plusC = {};

    /* ═════════ Les réglages : 5 interrupteurs de plus (absents = éteints : une vieille partie ne change pas) ═════════ */
    const KEYS = ['journal', 'agrandir', 'depart', 'lignee', 'heritage'];
    KEYS.forEach(k => { if (!B.OPT_KEYS.includes(k)) B.OPT_KEYS.push(k); });
    C.KEYS = KEYS;

    /* ═════════ 🌙 Le mode tranquille : la première des difficultés ═════════ */
    if (!B.DIFFS.tranquille) {
        const old = Object.entries(B.DIFFS); old.forEach(([k]) => { delete B.DIFFS[k]; });
        const T = {decay: 0.7, start: 1.6, raid: 0, wear: 0.4, regen: 1.4, calm: true}; Object.defineProperty(T, 'l', {get: () => i18n('🌙 Tranquille'), enumerable: true});
        B.DIFFS.tranquille = T; old.forEach(([k, v]) => { B.DIFFS[k] = v; });
    }
    const calm = g => !!B.DIFFS[g.diff]?.calm;
    C.calm = calm;
    const SOFT = [['🐦 Un merle chante près du conduit d’aération : tout le monde sourit.', {mood: 4}], ['🌈 Un arc-en-ciel au-dessus de la trappe : on le regarde longtemps.', {mood: 5}],
        ['🧺 Quelqu’un a laissé un panier devant la trappe : 3 rations.', {nourriture: 3}], ['🎶 Ce soir, on chante les vieilles chansons de la famille.', {mood: 4}],
        ['🌼 Des fleurs sauvages poussent près de la trappe : on en cueille.', {plantes: 1, mood: 2}], ['🫖 Une bonne tisane, une partie de cartes : la journée passe doucement.', {mood: 3}]];

    /* ═════════ 🎁 Le coffre de famille : deux sortes d'objets de plus (avant « souvenir », qui prend tout le reste) ═════════ */
    const H = B.HEIRLOOMS;
    [['semence', /graine|semence|sachet|herbier|bouture|potager/, '🌱 le potager donne une plante de plus chaque jour'],
        ['instrument', /violon|accordéon|accordeon|harmonica|flûte|flute|piano|guitare|harpe|mandoline|clarinette|trompette|tambour/, '🎻 la musique remonte le moral chaque jour']].forEach(([k, re, d]) => {
        if (H.some(h => h[0] === k)) return; const row = [k, re]; Object.defineProperty(row, 2, {get: () => i18n(d), enumerable: true}); H.splice(Math.max(0, H.length - 1), 0, row);
    });
    const heirHas = (g, k) => (g.coffre || []).some(x => x.bonus === k);

    /* ═════════ Ce que l'extension garde dans la partie ═════════ */
    const ACTS = ['ville', 'convoi', 'creuser', 'construire', 'recycler', 'pedaler', 'garde', 'malade'];
    const ids = l => (Array.isArray(l) ? l : []).map(x => str(x, 12)).filter(Boolean).slice(0, 4);
    function cleanPage(p) {
        if (!p || typeof p !== 'object') return null;
        return {d: clamp(Math.round(num(p.d, 1)), 1, 1e5), date: str(p.date, 40), season: str(p.season, 12), rain: clamp(Math.round(num(p.rain)), 0, 24), ev: (Array.isArray(p.ev) ? p.ev : []).map(x => str(x, 16)).filter(x => B.EVENTS[x]).slice(0, 4),
            pop: clamp(Math.round(num(p.pop)), 0, 99), mood: clamp(Math.round(num(p.mood)), 0, 100), facts: (Array.isArray(p.facts) ? p.facts : []).map(x => str(x, 160)).filter(Boolean).slice(0, 5),
            who: (Array.isArray(p.who) ? p.who : []).filter(w => Array.isArray(w) && ACTS.includes(w[1])).slice(0, 7).map(w => [str(w[0], 80), w[1], clamp(Math.round(num(w[2])), 0, 24)]),
            deaths: (Array.isArray(p.deaths) ? p.deaths : []).map(x => str(x, 80)).filter(Boolean).slice(0, 10), births: (Array.isArray(p.births) ? p.births : []).map(x => str(x, 80)).filter(Boolean).slice(0, 10), ...(p.end ? {end: str(p.end, 16)} : {})};
    }
    function cleanLine(o) {
        const out = {}; Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 80).forEach(([id, x]) => { if (!/^[\w-]{1,12}$/.test(id) || !x || typeof x !== 'object') return;
            out[id] = {n: str(x.n, 80) || i18n('Sans nom'), s: str(x.s, 10), gen: clamp(Math.round(num(x.gen, 1)), 1, 20), pa: ids(x.pa).slice(0, 2), b: clamp(Math.round(num(x.b)), 0, 1e5), x: clamp(Math.round(num(x.x)), 0, 1e5), a: clamp(Math.round(num(x.a)), 0, 130), ...(x.j ? {j: true} : {})}; });
        return out;
    }
    const HKINDS = ['objet', 'plan', 'savoir', 'coffre'];
    C.cleanHeritage = h => (h && typeof h === 'object' && HKINDS.includes(h.kind) ? {kind: h.kind, k: str(h.k, 30), title: str(h.title, 80), from: str(h.from, 80), d: clamp(Math.round(num(h.d)), 0, 1e5), ...(h.who ? {who: str(h.who, 80)} : {})} : null);
    /** g.plusC : relu et nettoyé (un fichier abîmé ne casse rien) */
    function ensure(g) {
        const c = g.plusC && typeof g.plusC === 'object' && !Array.isArray(g.plusC) ? g.plusC : (g.plusC = {});
        if (!c.ok) {
            c.pages = (Array.isArray(c.pages) ? c.pages : []).map(cleanPage).filter(Boolean).slice(-200);
            c.tally = Object.fromEntries(Object.entries(c.tally && typeof c.tally === 'object' ? c.tally : {}).slice(0, 20).map(([id, o]) => [str(id, 12), Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => ACTS.includes(k)).map(([k, v]) => [k, clamp(num(v), 0, 1440)]))]));
            c.wx = {rain: clamp(num(c.wx?.rain), 0, 1440), ev: (Array.isArray(c.wx?.ev) ? c.wx.ev : []).filter(x => B.EVENTS[x]).slice(0, 4)};
            c.line = cleanLine(c.line); c.chief = /^[\w-]{1,12}$/.test(String(c.chief || '')) ? String(c.chief) : '';
            c.gone = (Array.isArray(c.gone) ? c.gone : []).map(n => clamp(Math.round(num(n)), 1, 20)).slice(0, 20);
            c.grown = clamp(Math.round(num(c.grown)), 0, 99); c.saidReady = !!c.saidReady;
            c.heritage = C.cleanHeritage(c.heritage);
            const D = c.depart; c.depart = D && typeof D === 'object' ? {d: clamp(Math.round(num(D.d, 1)), 1, 1e5), name: str(D.name, 60) || 'Bonne-Espérance', pop: clamp(Math.round(num(D.pop)), 0, 99), who: (Array.isArray(D.who) ? D.who : []).map(x => str(x, 80)).slice(0, 12),
                born: clamp(Math.round(num(D.born)), 0, 999), dead: clamp(Math.round(num(D.dead)), 0, 999), built: clamp(Math.round(num(D.built)), 0, 9999), tools: clamp(Math.round(num(D.tools)), 0, 99), plans: clamp(Math.round(num(D.plans)), 0, 999),
                food: clamp(Math.round(num(D.food)), 0, 9999), water: clamp(Math.round(num(D.water)), 0, 9999), gens: clamp(Math.round(num(D.gens, 1)), 1, 20), city: str(D.city, 80)} : null;
            c.kept = !!c.kept;
            Object.defineProperty(c, 'ok', {value: true, enumerable: false, configurable: true}); // relu une fois (pas enregistré)
        }
        return c;
    }
    C.ensure = ensure;
    // une partie relue (fichier, partie gardée) : on nettoie aussi ce qui est à nous
    const check0 = B.check; B.check = raw => { const g = check0(raw); if (g.plusC) { delete g.plusC.ok; ensure(g); } return g; };

    /* ═════════ 📖 Le journal de bord ═════════ */
    const actOf = p => (p.where === 'dehors' ? 'ville' : p.where === 'convoi' ? 'convoi' : p.ill ? 'malade' : ACTS.includes(p.doing) ? p.doing : '');
    C.ACT_L = {ville: '🏙️ est parti·e en ville', convoi: '🧭 était en convoi', creuser: '⛏️ a creusé', construire: '🔨 a construit', recycler: '♻️ a démonté du bric-à-brac', pedaler: '🚲 a pédalé pour le courant', garde: '🛡️ a monté la garde', malade: '🤒 était malade'};
    function writePage(g, d, end = '') {
        const c = ensure(g); if (c.pages.some(p => p.d === d)) return null;
        const t0 = (d - 1) * 1440, t1 = d * 1440, al = B.alive(g);
        const facts = g.log.filter(l => l.t >= t0 && l.t < t1 && ['alerte', 'histoire', 'visite'].includes(l.kind) && !/^📘/.test(l.txt)).reverse().map(l => str(l.txt, 160));
        const who = g.people.filter(p => c.tally[p.id]).map(p => { const e = Object.entries(c.tally[p.id]).sort((a, b) => b[1] - a[1])[0]; return e ? [p.name, e[0], Math.round(e[1] / 60)] : null; }).filter(w => w && (w[2] >= 1 || w[1] === 'ville'));
        const page = cleanPage({d, date: B.dateOf(g, t0 + 720), season: B.seasonOf({scen: g.scen, season0: g.season0, t: t0 + 720}), rain: Math.round(c.wx.rain / 60), ev: c.wx.ev,
            pop: al.length, mood: al.length ? al.reduce((a, p) => a + (p.mood ?? 70), 0) / al.length : 0, facts: [...new Set(facts)].slice(0, 5), who,
            deaths: (g.stats?.deaths || []).filter(x => x.day === d).map(x => x.name), births: (g.births || []).filter(x => x.day === d).map(x => x.name), end});
        c.pages.push(page); c.tally = {}; c.wx = {rain: 0, ev: g.event ? [g.event.k] : []};
        // les vieilles pages se tassent (la partie gardée reste légère) : au-delà de 40 jours, deux faits et trois habitants ; 200 pages au plus
        if (c.pages.length > 40) { const o = c.pages[c.pages.length - 41]; o.facts = o.facts.slice(0, 2); o.who = o.who.slice(0, 3); }
        if (c.pages.length > 200) c.pages.splice(0, c.pages.length - 200);
        return page;
    }
    C.writePage = writePage;
    /** la page d'un jour (ou null) ; les pages dans l'ordre */
    C.pages = g => ensure(g).pages;

    /* ═════════ 🧱 Agrandir un étage ═════════ */
    C.GROW_MAX = 3;
    const growRes = g => ({bois: 6, metal: 4, clous: 4, ...(B.resOk(g, 'colle') ? {colle: 1} : {})});
    C.growCost = (g, fi) => { const f = g.floors[fi]; if (!f) return null; const n = f.slots.length - B.SLOTS + 1; return Object.fromEntries(Object.entries(growRes(g)).filter(([r]) => B.resOk(g, r)).map(([r, q]) => [r, q * n])); };
    C.canGrow = (g, fi) => { const f = g.floors[fi]; if (!opt(g, 'agrandir')) return i18n('Option « Agrandir le bunker » éteinte (⚙️ Réglages).'); if (!f) return i18n('Cette place n’existe pas.');
        if (f.slots.length >= B.SLOTS + C.GROW_MAX) return i18n('Cet étage ne peut plus s’agrandir.'); const miss = Object.entries(C.growCost(g, fi)).filter(([r, q]) => (g.res[r] || 0) < q); return miss.length ? i18n('Pas assez de matériaux.') : ''; };
    C.grow = (g, fi) => {
        const err = g.over ? i18n('La partie est finie.') : C.canGrow(g, fi); if (err) return {ok: false, err};
        const cost = C.growCost(g, fi); Object.entries(cost).forEach(([r, q]) => { g.res[r] -= q; }); g.floors[fi].slots.push(null);
        log(g, i18n('🧱 L’étage −{f} est agrandi : une place de plus.', {f: fi + 1}), 'alerte'); return {ok: true, cost};
    };
    /** ↶ défaire un agrandissement : la dernière place, si elle est restée vide, et les matériaux reviennent */
    C.ungrow = (g, fi, cost) => { const f = g.floors[fi], si = f ? f.slots.length - 1 : -1; if (!f || f.slots.length <= B.SLOTS || f.slots[si] || g.builds.some(b => b.fi === fi && b.si === si)) return false;
        f.slots.pop(); Object.entries(cost || {}).forEach(([r, q]) => { g.res[r] = Math.min(B.cap(g, r), (g.res[r] || 0) + q); }); return true; };
    /** ↔ déplacer d'une case (clavier) : gauche / droite sur l'étage, haut / bas d'un étage à l'autre → {ok, to:[fi, si]} */
    C.nudge = (g, fi, si, dir) => {
        let fj = fi, sj = si; if (dir === 'left') sj--; else if (dir === 'right') sj++; else if (dir === 'up') fj--; else if (dir === 'down') fj++;
        if (!g.floors[fj]) return {ok: false, err: i18n('Cette place n’existe pas.')}; sj = clamp(sj, 0, g.floors[fj].slots.length - 1); if (fj === fi && sj === si) return {ok: false, err: i18n('Cette place n’existe pas.')};
        const r = B.moveItem(g, fi, si, fj, sj); return r.ok ? {ok: true, to: [fj, sj]} : r;
    };

    /* ═════════ 🏘️ Le grand départ ═════════ */
    C.DEPART_DAYS = 20;
    /** ce qu'il faut pour partir : [{k, ico, label, have, need, ok}] */
    C.departNeeds = g => {
        const al = B.alive(g), n = Math.max(1, al.length), adults = al.filter(p => !p.baby && !p.child).length;
        return [['jours', '📅', 'Avoir tenu {n} jours', B.dayOf(g.t) - 1, C.DEPART_DAYS], ['gens', '🧑‍🌾', 'Au moins {n} adultes pour bâtir', adults, 3], ['nourriture', '🥫', '{n} rations pour la route et le premier hiver', g.res.nourriture, 8 * n],
            ['eau', '💧', '{n} L d’eau potable', g.res.eau, 5 * n], ['outils', '🧰', '{n} outils', (g.tools || []).length, 3], ['plantes', '🌿', '{n} plantes à semer', g.res.plantes, 4], ['ici', '🏠', 'Tout le monde rentré au bunker', al.filter(p => p.where === 'base').length, al.length]]
            .map(([k, ico, label, have, need]) => ({k, ico, label: i18n(label, {n: need}), have: Math.floor(have), need, ok: have >= need}));
    };
    C.departReady = g => C.departNeeds(g).every(x => x.ok);
    const VILLAGES = ['Bonne-Espérance', 'Les Sources', 'Clairefontaine', 'Beaulieu', 'Champ-Neuf', 'Belle-Rive', 'Les Tilleuls', 'Bel-Air', 'Le Renouveau', 'Val-Joli'];
    C.villageName = g => VILLAGES[Math.abs(Number(g.seed) || 0) % VILLAGES.length];
    C.depart = (g, name = '') => {
        if (!opt(g, 'depart')) return {ok: false, err: i18n('Option « Le grand départ » éteinte (⚙️ Réglages).')};
        if (g.over) return {ok: false, err: i18n('La partie est finie.')};
        const miss = C.departNeeds(g).filter(x => !x.ok); if (miss.length) return {ok: false, err: i18n('Pas encore prêts : {list}.', {list: miss.map(x => `${x.ico} ${x.label}`).join(' ; ')})};
        const c = ensure(g), al = B.alive(g), d = B.dayOf(g.t), gens = new Set(al.map(p => genOf(g, p))).size;
        c.depart = {d, name: str(name, 60) || C.villageName(g), pop: al.length, who: al.map(p => p.name).slice(0, 12), born: (g.births || []).length, dead: (g.stats?.deaths || []).length, built: g.stats?.built || 0,
            tools: (g.tools || []).length, plans: (g.plans || []).length, food: Math.floor(g.res.nourriture), water: Math.floor(g.res.eau), gens: Math.max(1, gens), city: str(g.city?.name, 80)};
        log(g, i18n('🏘️ Jour {d} : la trappe s’ouvre une dernière fois. {n} habitants remontent à la lumière pour fonder le village de {name}.', {d, n: al.length, name: c.depart.name}), 'alerte');
        if (opt(g, 'journal')) writePage(g, d, 'depart');
        g.over = true; g.speed = 0; return {ok: true, depart: c.depart};
    };
    /** le récit de la fin (des phrases, dans la langue choisie) */
    C.departStory = g => {
        const D = ensure(g).depart; if (!D) return [];
        const out = [i18n('Au matin du jour {d}, la trappe s’ouvre une dernière fois. Dehors, l’air est froid et clair.', {d: D.d}),
            D.pop > 1 ? i18n('{who} remontent, chargés de {food} rations, de {water} L d’eau, de {tools} outils et de graines.', {who: D.who.join(', '), food: D.food, water: D.water, tools: D.tools}) : i18n('{who} remonte, chargé·e de {food} rations, de {water} L d’eau, de {tools} outils et de graines.', {who: D.who.join(', '), food: D.food, water: D.water, tools: D.tools}),
            i18n('On marche jusqu’à un vallon près de {city}, avec une source et de la bonne terre. On y bâtit les premières maisons : c’est le village de {name}.', {city: D.city || i18n('la ville'), name: D.name})];
        if (D.born) out.push(i18n('Les enfants nés sous terre voient le ciel pour la première fois.'));
        if (D.dead) out.push(i18n('On plante un arbre pour chacun de ceux qui sont restés en bas.'));
        if (D.gens > 1) out.push(i18n('{n} générations du bunker vivront au village.', {n: D.gens}));
        return out;
    };

    /* ═════════ 🎁 L'héritage ═════════ */
    /** ce qu'on peut garder pour la partie suivante : [{kind, k, title, who?}] */
    C.heritageChoices = g => {
        const out = [], seen = new Set(), push = x => { const key = x.kind + ':' + x.k + ':' + x.title; if (!seen.has(key)) { seen.add(key); out.push(x); } };
        (g.coffre || []).forEach(c => push({kind: 'coffre', k: c.bonus, title: c.title}));
        [...new Set(B.items(g).map(x => x.k))].filter(k => B.ITEMS[k] && !B.ITEMS[k].fixed).forEach(k => push({kind: 'objet', k, title: B.ITEMS[k].name}));
        (g.plans || []).filter(k => B.ITEMS[k] && !B.BASE_PLANS.includes(k)).forEach(k => push({kind: 'plan', k, title: B.ITEMS[k].name}));
        B.SKILLS.forEach(([k, , label]) => { const best = B.alive(g).filter(p => !p.baby).sort((a, b) => (b.sk?.[k] || 1) - (a.sk?.[k] || 1))[0]; if (best && (best.sk?.[k] || 1) >= 1.25) push({kind: 'savoir', k, title: label, who: best.name}); });
        return out.slice(0, 60);
    };
    /** une chose de la partie d'avant, posée dans la nouvelle partie → texte du journal, ou '' si rien n'a pu servir */
    C.heritageApply = (g, h0) => {
        const h = C.cleanHeritage(h0); if (!h) return ''; const c = ensure(g), me = g.people.find(p => p.me) || g.people[0]; let txt = '';
        if (h.kind === 'objet' && B.ITEMS[h.k] && !B.ITEMS[h.k].fixed) {
            if (B.itemOk(g, h.k)) { const fl = g.floors[0], si = fl.slots.findIndex(x => !x); if (si >= 0) { fl.slots[si] = h.k; txt = i18n('🎁 Héritage : « {name} » de la partie d’avant est déjà installé·e au bunker.', {name: B.ITEMS[h.k].name}); } }
            if (!txt) { if (!g.plans.includes(h.k) && B.itemOk(g, h.k)) g.plans.push(h.k); txt = B.itemOk(g, h.k) ? i18n('🎁 Héritage : on connaît le plan de « {name} ».', {name: B.ITEMS[h.k].name}) : ''; }
        } else if (h.kind === 'plan' && B.ITEMS[h.k] && B.itemOk(g, h.k)) { if (!g.plans.includes(h.k)) g.plans.push(h.k); txt = i18n('🎁 Héritage : le plan de « {name} », retrouvé dans les papiers de la partie d’avant.', {name: B.ITEMS[h.k].name}); }
        else if (h.kind === 'savoir' && B.SKILL_KEYS.includes(h.k) && me) { me.sk[h.k] = clamp((me.sk[h.k] || 1) + 0.35, 0.5, 2.5); const S = B.SKILLS.find(s => s[0] === h.k); txt = i18n('🎁 Héritage : {name} a appris de la partie d’avant à {skill} (×{v}).', {name: me.name, skill: String(S?.[2] || h.k).toLowerCase(), v: me.sk[h.k].toFixed(2).replace('.', ',')}); }
        else if (h.kind === 'coffre' && H.some(x => x[0] === h.k)) {
            if ((g.coffre || []).length < 6) { g.coffre.push({title: h.title || i18n('Un objet de famille'), bonus: h.k}); if (h.k === 'textile') g.res.tissu += 3; if (h.k === 'souvenir') g.people.forEach(p => { p.mood = clamp((p.mood ?? 70) + 10, 0, 100); }); if (h.k === 'semence') g.res.plantes += 4;
                txt = i18n('🎁 Héritage : « {title} » rejoint le coffre de famille.', {title: h.title}); }
        }
        if (!txt) return ''; c.heritage = h; log(g, txt, 'histoire'); return txt;
    };

    /* ═════════ 👨‍👩‍👧 Les générations ═════════ */
    /** la génération d'un habitant : 1 pour ceux du départ et ceux qui arrivent ; un enfant né au bunker = celle de ses parents + 1 */
    function genOf(g, p, depth = 0) {
        if (!p || depth > 20) return 1; const c = ensure(g), pa = (p.parents || p.pa || []);
        if (!pa.length) return c.line[p.id]?.gen || 1;
        return 1 + Math.max(...pa.map(id => { const q = g.people.find(x => x.id === id); return q ? genOf(g, q, depth + 1) : c.line[id]?.gen || 1; }));
    }
    C.genOf = genOf;
    function lineUpdate(g) {
        const c = ensure(g), d = B.dayOf(g.t);
        g.people.forEach(p => { const o = c.line[p.id], gen = genOf(g, p);
            c.line[p.id] = {n: p.name, s: p.gender || '', gen, pa: (p.parents || []).slice(0, 2), b: o ? o.b : (p.baby ? d : 0), x: p.hp > 0 ? 0 : (o?.x || (g.stats?.deaths || []).find(x => x.name === p.name)?.day || d), a: Math.round(p.age || 0), ...(o?.j || (!p.baby && d > 1 && !o) ? {j: true} : {})}; });
        const keys = Object.keys(c.line); if (keys.length > 80) keys.filter(id => c.line[id].x).slice(0, keys.length - 80).forEach(id => { delete c.line[id]; });
    }
    C.lineUpdate = lineUpdate;
    /** le chef du bunker (celui qui prend la relève) ; s'il est mort : un de ses enfants, sinon le plus jeune adulte de la plus jeune génération, sinon le plus âgé */
    function relay(g) {
        const c = ensure(g), al = B.alive(g); if (!al.length) return;
        const cur = g.people.find(p => p.id === c.chief); if (cur && cur.hp > 0) return;
        if (!c.chief) { c.chief = (al.find(p => p.me) || al[0]).id; return; }
        const kids = al.filter(p => (p.parents || []).includes(c.chief)), adults = al.filter(p => !p.baby && !p.child), pool = (kids.filter(p => !p.baby && !p.child).length ? kids.filter(p => !p.baby && !p.child) : adults.length ? adults : al);
        const next = pool.slice().sort((a, b) => genOf(g, b) - genOf(g, a) || (b.age || 0) - (a.age || 0))[0];
        const old = cur?.name || c.line[c.chief]?.n || ''; c.chief = next.id;
        log(g, old ? i18n('👑 {old} n’est plus : {name} prend la relève à la tête du bunker.', {old, name: next.name}) : i18n('👑 {name} prend la tête du bunker.', {name: next.name}), 'alerte');
    }
    C.chief = g => g.people.find(p => p.id === ensure(g).chief) || null;
    /** les enfants apprennent : chaque jour, un peu de la meilleure compétence d'un parent (ou d'un aîné) au bunker */
    function learn(g) {
        const at = B.alive(g).filter(p => p.where === 'base'), adults = at.filter(p => !p.baby && !p.child && !p.ill);
        at.filter(p => !p.baby && (p.child || (p.age || 30) < 18)).forEach(kid => {
            const par = adults.filter(a => (kid.parents || []).includes(a.id)), t = (par.length ? par : adults).slice().sort((a, b) => Math.max(...B.SKILL_KEYS.map(k => b.sk[k] || 1)) - Math.max(...B.SKILL_KEYS.map(k => a.sk[k] || 1)))[0]; if (!t) return;
            const k = B.SKILL_KEYS.filter(s => (t.sk[s] || 1) > (kid.sk[s] || 1)).sort((a, b) => ((t.sk[b] || 1) - (kid.sk[b] || 1)) - ((t.sk[a] || 1) - (kid.sk[a] || 1)))[0]; if (!k) return;
            const before = kid.sk[k] || 1; kid.sk[k] = clamp(Math.min(t.sk[k], before + 0.04), 0.5, 2.5);
            if (Math.floor(before * 10) !== Math.floor(kid.sk[k] * 10)) { const S = B.SKILLS.find(s => s[0] === k); log(g, i18n('📚 {kid} apprend à {skill} avec {who}.', {kid: kid.name, skill: String(S?.[2] || k).toLowerCase(), who: t.name}), 'histoire'); }
        });
    }
    C.learn = learn;
    /** les générations encore en vie ; quand une génération s'éteint et qu'une autre tient, le journal le dit */
    function gensDay(g) {
        const c = ensure(g), al = B.alive(g), now = new Set(al.map(p => genOf(g, p))), all = new Set(Object.values(c.line).map(x => x.gen));
        all.forEach(n => { if (!now.has(n) && now.size && !c.gone.includes(n)) { c.gone.push(n); log(g, i18n('🌱 La génération {n} s’est éteinte ; la génération {m} tient le bunker.', {n, m: Math.max(...now)}), 'alerte'); } });
        const top = Math.max(1, ...now); if (top > (c.grown || 1)) { if (c.grown) log(g, i18n('🌳 Une {n}ᵉ génération au bunker !', {n: top}), 'histoire'); c.grown = top; }
    }
    /** les morts sortent de la liste des habitants quand elle devient longue (10 au plus dans une partie gardée) : ils restent dans la lignée */
    function prune(g) {
        if (g.people.length < 8) return; const busy = JSON.stringify(g.convoys || []);
        const dead = g.people.filter(p => p.hp <= 0 && p.where === 'base' && !p.me && !busy.includes(`"${p.id}"`)); if (!dead.length) return;
        lineUpdate(g); const out = new Set(dead.slice(0, g.people.length - 7).map(p => p.id)); if (!out.size) return;
        g.people = g.people.filter(p => !out.has(p.id));
    }
    C.prune = prune;

    /* ═════════ Les points d'accroche ═════════ */
    B.use({
        newGame(g, _B, opts) {
            const c = ensure(g); c.chief = (g.people.find(p => p.me) || g.people[0])?.id || '';
            if (opt(g, 'lignee')) lineUpdate(g);
            if (heirHas(g, 'semence')) g.res.plantes += 4;
            if (opt(g, 'heritage')) { const h = opts && 'heritage' in opts ? opts.heritage : typeof C.pending === 'function' ? C.pending() : null; if (h && C.heritageApply(g, h) && typeof C.consumed === 'function') C.consumed(h); }
            if (calm(g)) log(g, i18n('🌙 Mode tranquille : pas de pillards ni d’incendie, personne ne meurt de mort violente. Prenez votre temps.'), 'info');
        },
        step(g) {
            const c = ensure(g), al = B.alive(g);
            if (opt(g, 'journal')) {
                al.forEach(p => { const a = actOf(p); if (!a) return; const o = c.tally[p.id] || (c.tally[p.id] = {}); o[a] = (o[a] || 0) + 10; });
                if (g.weather?.rain) c.wx.rain += 10; if (g.event && !c.wx.ev.includes(g.event.k) && c.wx.ev.length < 4) c.wx.ev.push(g.event.k);
                if (!al.length) writePage(g, B.dayOf(g.t), 'fin'); // la dernière page : le moteur termine la partie juste après
            }
            if (opt(g, 'lignee')) relay(g);
            if (calm(g) && B.hourOf(g.t) === 15 && g.t % 60 === 0 && al.length && Math.abs(Math.sin(g.t * 12.9898 + (g.seed | 0)) * 43758.5453) % 1 < 0.3) { // un petit bonheur, au hasard (sans toucher au tirage du moteur)
                const [txt, eff] = SOFT[Math.floor(Math.abs(Math.sin(g.t * 78.233) * 43758.5453) % 1 * SOFT.length)];
                Object.entries(eff).forEach(([r, n]) => { if (r === 'mood') al.filter(p => p.where === 'base').forEach(p => { p.mood = clamp((p.mood ?? 70) + n, 0, 100); }); else g.res[r] = Math.min(B.cap(g, r), (g.res[r] || 0) + n); });
                log(g, i18n(txt), 'histoire');
            }
        },
        day(g) {
            const c = ensure(g), d = B.dayOf(g.t);
            if (opt(g, 'journal')) writePage(g, d - 1);
            if (opt(g, 'lignee')) { learn(g); lineUpdate(g); gensDay(g); prune(g); }
            if (heirHas(g, 'semence')) g.res.plantes = Math.min(B.cap(g, 'plantes'), g.res.plantes + 1);
            if (heirHas(g, 'instrument')) B.alive(g).filter(p => p.where === 'base').forEach(p => { p.mood = clamp((p.mood ?? 70) + 3, 0, 100); });
            if (opt(g, 'depart') && !c.saidReady && C.departReady(g)) { c.saidReady = true; log(g, i18n('🏘️ Vous êtes prêts : vous pourriez quitter le bunker pour fonder un village (⋯ → Le grand départ).'), 'alerte'); }
        }
    });
    if (typeof module !== 'undefined' && module.exports) module.exports = C;
})();
