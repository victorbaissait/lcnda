/* LCNDA — ☢ Le bunker, extension A (moteur sans écran, aussi dans Node : tests/test-bunker-plusA.js).
 * Six nouveautés, chacune avec son interrupteur dans les réglages de la partie (g.opt, ajoutées à OPT_KEYS ; une vieille partie : éteintes) :
 *  - 🗳️ le conseil du soir (conseil) : une décision à prendre, chacun vote selon son caractère et son métier ; suivre ou passer outre ;
 *  - 💭 les rêves et cauchemars (reves) : chaque matin, d'après le moral, les souvenirs (fiche de l'ancêtre, Mémoire familiale) et l'époque ;
 *  - 🚪 la chambre de quarantaine (quarantaine) : la fièvre se transmet au bunker ; un malade isolé ne la passe plus ;
 *  - 💧 l'humidité et la moisissure (humidite) : la pluie, les étages, le monde la font monter ; on aère, on chauffe, on ventile ;
 *  - 🌱 le potager en vrai (jardin) : graines, semis, saisons, arrosage, récoltes, dans les bacs, le potager, la serre, le champ, les simples ;
 *  - 🐇 plus d'animaux (animaux) : lapins, cochon (PETS), le fumier de toutes les bêtes pour le potager, un fermier qui passe.
 * Tout est rangé dans g.pa (une partie sans g.pa reçoit les valeurs de départ). Le hasard a son propre fil (g.pa.rng) : la partie de base
 * garde exactement le même tirage, que ces options soient allumées ou non.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const B = root.LCNDA_BUNKER; if (!B || typeof B.use !== 'function') return;
    const i18n = (s, v) => { const I = root.LCNDA_I18N; if (I && I.t) return I.t(s, v); return v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s; };
    const lc = s => { const I = root.LCNDA_I18N; return I && I.lang === 'de' ? String(s ?? '') : String(s ?? '').toLowerCase(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    /** un nombre à virgule dans la langue choisie (« 1,5 ») */
    const fmt = n => { const x = Math.round(Number(n) * 10) / 10, l = root.LCNDA_I18N?.lang || 'fr'; try { return x.toLocaleString(l); } catch (_) { return String(x); } };
    const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
    /** un texte d'une table lu dans la langue choisie (comme le moteur) */
    const live = (o, k) => { const I = root.LCNDA_I18N; if (!I || !I.t) return; let fr = o[k]; Object.defineProperty(o, k, {get: () => (I.lang && I.lang !== 'fr' ? I.t(fr) : fr), set: v => { fr = v; }, enumerable: true, configurable: true}); };

    /* ═════════ Les réglages ═════════ */
    const OPTS = [['conseil', '🗳️', 'Conseil du soir'], ['reves', '💭', 'Rêves et cauchemars'], ['quarantaine', '🚪', 'Chambre de quarantaine'], ['humidite', '💧', 'Humidité et moisissure'], ['jardin', '🌱', 'Potager en vrai'], ['animaux', '🐇', 'Plus d’animaux']];
    OPTS.forEach(([k]) => { if (!B.OPT_KEYS.includes(k)) B.OPT_KEYS.push(k); });
    const on = (g, k) => !!g?.opt?.[k];

    /* ═════════ Les tables ═════════ */
    // 🚪 la chambre de quarantaine, 🟫 le carré de semis (des plans donnés quand l'option est allumée)
    B.ITEMS.quarantaine = {ico: '🚪', name: 'Chambre de quarantaine', cost: {bois: 4, tissu: 3, clous: 2}, h: 3, desc: 'Un malade de la fièvre s’y isole : il ne la passe plus aux autres (option « quarantaine »). Deux lits, trois au niveau 2.'};
    B.ITEMS.carre = {ico: '🟫', name: 'Carré de semis', cost: {bois: 3, clous: 1}, h: 2, desc: 'Un bac de terre sous le puits de lumière : on y sème ses graines (option « potager en vrai »). Il suit les saisons.'};
    ['quarantaine', 'carre'].forEach(k => { live(B.ITEMS[k], 'name'); live(B.ITEMS[k], 'desc'); });
    const PLAN_OF = {quarantaine: 'quarantaine', jardin: 'carre'};
    // 🐇 🐖 les nouveaux animaux : [icône, nom, ce qu'ils mangent par jour, ce qu'ils apportent] (comme PETS)
    if (!B.PETS.lapin) B.PETS.lapin = ['🐇', 'Lapin', {plantes: 0.5}, 'ils se multiplient : des rations de temps en temps, et du fumier pour le potager'];
    if (!B.PETS.cochon) B.PETS.cochon = ['🐖', 'Cochon', {nourriture: 0.5, plantes: 1}, 'mange les épluchures (moins de rats) et donne beaucoup de fumier'];
    ['lapin', 'cochon'].forEach(k => { live(B.PETS[k], 1); live(B.PETS[k], 3); });
    /** 💩 le fumier par jour, pour une bête nourrie */
    const FUMIER = {poules: 0.5, chevre: 1, lapin: 0.5, cochon: 2, ane: 1, cheval: 1.5};
    const FUMIER_MAX = 40;
    /** 🧑‍🌾 ce que demande le fermier qui passe (une bête par jour au plus) */
    const ANIMAL_PRICE = {lapin: {nourriture: 3, plantes: 2}, poules: {nourriture: 3, plantes: 2}, chevre: {nourriture: 5, eau: 4}, cochon: {nourriture: 6, tissu: 2}};
    /** 🌱 les cultures : [icône, nom, jours de pousse, saisons, récolte, graines rendues] */
    const CROPS = {
        salade: ['🥬', 'Salades', 3, ['printemps', 'ete', 'automne', 'hiver'], {nourriture: 1.5, plantes: 1}, 2],
        carotte: ['🥕', 'Carottes', 5, ['printemps', 'ete', 'automne'], {nourriture: 3}, 2],
        pdt: ['🥔', 'Pommes de terre', 7, ['printemps', 'ete', 'automne'], {nourriture: 5}, 3],
        haricot: ['🫘', 'Haricots', 6, ['printemps', 'ete'], {nourriture: 4}, 3],
        tomate: ['🍅', 'Tomates', 6, ['ete'], {nourriture: 3, plantes: 1}, 2],
        chou: ['🥦', 'Choux', 6, ['automne', 'hiver'], {nourriture: 3}, 2],
        herbes: ['🌿', 'Herbes et simples', 4, ['printemps', 'ete', 'automne', 'hiver'], {plantes: 3}, 2]};
    Object.values(CROPS).forEach(c => live(c, 1));
    /** les bacs où l'on sème : dehors (le carré : les saisons comptent), sous verre (hors saison : moitié), sous la lampe (il faut l'électricité) */
    const BEDS = {carre: 'dehors', serre: 'verre', champ: 'verre', simples: 'verre', potager: 'lampe'};
    const SEED_START = {salade: 4, carotte: 3, pdt: 3, haricot: 2};
    /** 🗳️ les décisions du conseil : [icône, la question, quand elle se pose, ce que pèse chacun (caractère, métier)] */
    const DECISIONS = {
        rationner: ['🥫', 'Rationner la nourriture pendant un jour ?', g => g.res.nourriture < 4 * here(g).length, {gourmand: -3, optimiste: -1, peureux: 1, cuisiner: 1}, 0.5],
        inconnu: ['🚪', 'Quelqu’un frappe à la trappe, seul et affamé : le faire entrer ?', g => !g.visit && g.people.length < 10, {sociable: 2, peureux: -2, courageux: 1, solitaire: -1, soigner: 1, defendre: -1}, 0],
        nuit: ['🌙', 'Sortir fouiller les environs cette nuit ?', g => here(g).some(p => !p.ill && !p.child), {courageux: 2, peureux: -3, fouiller: 2, solitaire: 1, dormeur: -1}, -0.5],
        fete: ['🎉', 'Faire une petite fête ce soir ?', g => g.res.nourriture >= 3, {sociable: 2, optimiste: 1, ronchon: -1, gourmand: 2, solitaire: -1, cuisiner: 1, raconter: 1}, 0],
        partager: ['💧', 'Des voisins manquent d’eau : leur en donner 5 L ?', g => g.res.eau >= 10 && (g.groups || []).some(x => x.k !== 'bande' && x.rep > -50), {sociable: 1, soigner: 1, peureux: -1, ronchon: -1, gourmand: -1}, 0],
        menage: ['🧹', 'Grand ménage et aération demain matin ?', g => (on(g, 'humidite') && S(g).hum > 55) || g.pests >= 20, {propre: 3, bricoleur: 1, dormeur: -1, ronchon: -1}, 0],
        garde: ['🛡️', 'Monter la garde à tour de rôle cette nuit ?', () => true, {courageux: 2, peureux: 1, dormeur: -2, defendre: 2}, -0.5]};
    Object.values(DECISIONS).forEach(d => live(d, 1));
    /** 💭 les rêves : de quoi on rêve quand on n'a pas de souvenir à soi */
    const DREAMS_GOOD = ['du ciel bleu au-dessus d’un champ de blé', 'd’un grand repas de noces sous les tilleuls', 'de la mer, et d’un bain qui n’en finissait pas', 'd’un bal au village, avec l’accordéon', 'd’un jardin plein de cerises', 'de la maison d’avant, avec la lumière du matin'];
    const DREAMS_BAD = ['que la trappe s’effondrait', 'que l’eau montait dans le bunker', 'de pas dans le noir, juste derrière la porte', 'de se perdre en ville sans retrouver le chemin', 'que les réserves étaient vides', 'que personne ne répondait à la radio'];

    /* ═════════ Les aides ═════════ */
    const here = g => B.alive(g).filter(p => p.where === 'base' && !p.baby);
    const atBase = g => B.alive(g).filter(p => p.where === 'base');
    const trait = (p, k) => (p.traits || []).includes(k);
    const best = (g, k) => Math.max(1, ...here(g).filter(p => !p.ill).map(p => p.sk?.[k] || 1));
    const day = g => B.dayOf(g.t);
    function log(g, txt, kind = 'info') { g.log.unshift({t: g.t, txt, kind}); if (g.log.length > 250) g.log.length = 250; }
    function diary(g, p, txt) { if (!p || p.baby) return; p.diary = Array.isArray(p.diary) ? p.diary : []; p.diary.unshift({d: day(g), t: g.t, txt: String(txt).slice(0, 300)}); if (p.diary.length > 40) p.diary.length = 40; }
    const addRes = (g, r, n) => { const b = g.res[r] || 0; g.res[r] = clamp(b + n, 0, Math.max(b, B.cap(g, r))); return g.res[r] - b; };
    const mood = (p, n) => { p.mood = clamp((p.mood ?? 70) + n, 0, 100); };
    const resName = (g, r) => lc(B.resInfo(g, r)[2]);
    const costTxt = (g, c) => Object.entries(c).map(([r, n]) => `${n} ${resName(g, r)}`).join(', ');
    const lack = (g, c) => Object.entries(c).filter(([r, n]) => (g.res[r] || 0) < n);
    const pay = (g, c) => { const l = lack(g, c); if (l.length) return i18n('Il manque {what}.', {what: l.map(([r, n]) => `${Math.ceil(n - (g.res[r] || 0))} ${resName(g, r)}`).join(', ')}); Object.entries(c).forEach(([r, n]) => { g.res[r] -= n; }); return ''; };
    const relKey = (a, b) => [a.id, b.id].sort().join('|');
    const relAdd = (g, a, b, n) => { if (!a || !b || a === b) return; g.rel = g.rel || {}; const k = relKey(a, b); g.rel[k] = clamp((g.rel[k] || 0) + n, -50, 50); };
    const meOf = g => B.alive(g).find(p => p.me) || null;
    /** le hasard de l'extension : son propre fil, gardé dans la partie */
    function rnd(g) { const s = S(g); let a = (s.rng = (s.rng + 0x6D2B79F5) | 0); a = Math.imul(a ^ (a >>> 15), 1 | a); a ^= a + Math.imul(a ^ (a >>> 7), 61 | a); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }
    const pick = (g, l) => l[Math.floor(rnd(g) * l.length)];

    /* ═════════ L'état (g.pa), relu d'une partie enregistrée ═════════ */
    const seen = new WeakSet();
    const idOk = id => /^[\w-]{1,12}$/.test(String(id));
    function S(g) {
        if (g.pa && seen.has(g)) return g.pa;
        const o = g.pa && typeof g.pa === 'object' && !Array.isArray(g.pa) ? g.pa : {}, ids = new Set(g.people.map(p => p.id)), petIds = new Set((g.pets || []).map(a => a.id));
        const C = o.council, V = C && typeof C === 'object' && DECISIONS[C.k] ? C : null;
        g.pa = {rng: Number.isFinite(Number(o.rng)) ? Number(o.rng) | 0 : (Number(g.seed) ^ 0x5bd1e995) | 0,
            hum: clamp(num(o.hum, 35), 0, 100), mold: clamp(num(o.mold), 0, 100), aired: Math.max(-1e9, num(o.aired, -1e9)), stove: Math.max(0, num(o.stove)),
            council: V ? {k: V.k, d: Math.max(1, Math.round(num(V.d, 1))), until: num(V.until), votes: Object.fromEntries(Object.entries(V.votes && typeof V.votes === 'object' ? V.votes : {}).filter(([id]) => ids.has(id)).map(([id, x]) => [id, [Array.isArray(x) && x[0] ? 1 : 0, Array.isArray(x) ? String(x[1] || '').slice(0, 12) : '']]))} : null,
            past: (Array.isArray(o.past) ? o.past : []).filter(x => DECISIONS[x?.k]).slice(0, 10).map(x => ({k: x.k, d: Math.max(1, Math.round(num(x.d, 1))), c: x.c === 'oui' ? 'oui' : x.c === 'non' ? 'non' : '', m: x.m === 'oui' ? 'oui' : x.m === 'non' ? 'non' : ''})),
            dreams: (Array.isArray(o.dreams) ? o.dreams : []).slice(0, 12).map(x => ({d: Math.max(1, Math.round(num(x?.d, 1))), who: String(x?.who || '').slice(0, 80), txt: String(x?.txt || '').slice(0, 300), good: !!x?.good})).filter(x => x.txt),
            quar: (Array.isArray(o.quar) ? o.quar : []).map(String).filter(id => ids.has(id)).slice(0, 10),
            beds: Object.fromEntries(Object.entries(o.beds && typeof o.beds === 'object' ? o.beds : {}).filter(([k, b]) => /^\d,\d$/.test(k) && b && typeof b === 'object').slice(0, 40).map(([k, b]) => [k, CROPS[b.c] ? {c: b.c, gr: clamp(num(b.gr), 0, 30), w: clamp(num(b.w, 100), 0, 100), dry: clamp(Math.round(num(b.dry)), 0, 9), f: !!b.f, d0: Math.max(1, Math.round(num(b.d0, 1)))} : {c: ''}])),
            seeds: Object.fromEntries(Object.keys(CROPS).map(c => [c, clamp(Math.round(num(o.seeds?.[c])), 0, 99)])),
            fumier: clamp(num(o.fumier), 0, FUMIER_MAX), lap: Object.fromEntries(Object.entries(o.lap && typeof o.lap === 'object' ? o.lap : {}).filter(([id]) => petIds.has(id)).map(([id, n]) => [id, clamp(Math.round(num(n, 2)), 2, 12)])),
            bought: Math.max(0, Math.round(num(o.bought))), vis: Math.max(0, Math.round(num(o.vis))), fv: Math.max(0, Math.round(num(o.fv))), said: Object.fromEntries(Object.entries(o.said && typeof o.said === 'object' ? o.said : {}).filter(([k]) => idOk(k)).map(([k, v]) => [k, !!v]))};
        if (num(o.vis, -1) < 0) g.pa.vis = visits(g); // une partie qui n'avait pas l'extension : on compte à partir de maintenant
        if (num(o.fv, -1) < 0) g.pa.fv = fermeVisits(g);
        seen.add(g); return g.pa;
    }
    const visits = g => (g.city?.places || []).filter(pl => ['ferme', 'maison', 'maisonfam', 'supermarche'].includes(pl.kind)).reduce((n, pl) => n + (Number(pl.visits) || 0), 0);
    const fermeVisits = g => (g.city?.places || []).filter(pl => pl.kind === 'ferme').reduce((n, pl) => n + (Number(pl.visits) || 0), 0);
    /** les plans donnés par les options allumées */
    function plans(g) { Object.entries(PLAN_OF).forEach(([o, k]) => { if (on(g, o) && B.itemOk(g, k) && !g.plans.includes(k)) g.plans.push(k); }); }

    /* ═════════ 💧 L'humidité et la moisissure ═════════ */
    const heaterOn = g => (B.has(g, 'poele') || B.has(g, 'cheminee') || B.has(g, 'chaudiere')) && (B.seasonOf(g) === 'hiver' || g.event?.k === 'froid') && !g.cold;
    /** ce qui fait monter (+) ou baisser (−) l'humidité, par heure : [icône, ce que c'est, combien] */
    function humFactors(g) {
        const s = S(g), out = [], n = atBase(g).length;
        if (n) out.push(['👥', i18n('{n} au bunker', {n}), 0.1 * n]);
        if (g.floors.length > 1) out.push(['⛏️', i18n('{n} étages sous terre', {n: g.floors.length}), 0.15 * (g.floors.length - 1)]);
        if (g.weather?.rain) out.push(['🌧️', i18n('la pluie'), 0.8]);
        if (g.scen === 'inondation' || g.scen === 'h1910' || g.event?.k === 'inondation') out.push(['🌊', i18n('l’eau qui monte'), 0.5]);
        if (B.seasonOf(g) === 'ete') out.push(['☀️', i18n('l’été sec'), -0.3]);
        if (heaterOn(g)) out.push(['🔥', i18n('le chauffage'), -1]);
        if (g.t < s.stove) out.push(['🔥', i18n('le poêle allumé pour sécher'), -1.5]);
        ['ventilateur', 'purificateur'].forEach(k => { if (B.has(g, k) && B.working(g, k)) out.push([B.ITEMS[k].ico, lc(B.ITEMS[k].name), -0.6]); });
        if (atBase(g).some(p => p.act?.k === 'aerer')) out.push(['🌀', i18n('on nettoie le conduit'), -1.5]);
        out.push(['🌬️', i18n('l’air qui passe'), -0.012 * s.hum]);
        return out;
    }
    function humidity(g, hr) {
        const s = S(g); s.hum = clamp(s.hum + humFactors(g).reduce((n, x) => n + x[2], 0), 0, 100);
        s.mold = clamp(s.mold + (s.hum > 70 ? Math.min(1.5, (s.hum - 70) / 20) : s.hum < 50 ? -0.5 : 0), 0, 100);
        if (s.hum >= 70 && !s.said.hum) { s.said.hum = true; log(g, i18n('💧 L’humidité monte dans le bunker : les murs suintent. Il faut aérer (la trappe, le conduit), chauffer ou ventiler.'), 'alerte'); }
        if (s.hum < 55) s.said.hum = false;
        if (s.mold >= 30 && !s.said.mold) { s.said.mold = true; log(g, i18n('🍄 De la moisissure apparaît sur les murs et dans les réserves : les vivres s’abîment, on tousse.'), 'alerte'); }
        if (s.mold < 10 && s.said.mold) { s.said.mold = false; log(g, i18n('✨ La moisissure a disparu.')); }
        const ppl = atBase(g);
        if (s.hum > 75) ppl.forEach(p => { p.needs.hygiene = clamp(p.needs.hygiene - 0.5, 0, 100); });
        if (s.mold > 50) ppl.forEach(p => { if (p.hp > 10) p.hp = Math.max(10, p.hp - 0.05); mood(p, -0.05); });
        if (hr === 6 && s.mold >= 30) {
            const k = s.mold / 100 * 0.08 * (B.has(g, 'hermetique') ? 0.5 : 1) * (B.has(g, 'refrigerateur') ? 0.5 : 1);
            const lf = Math.floor(g.res.nourriture * k * 10) / 10, lp = Math.floor(g.res.plantes * k * 1.2 * 10) / 10;
            g.res.nourriture -= lf; g.res.plantes -= lp;
            if (lf + lp >= 0.5) log(g, i18n('🍄 La moisissure a gâté {a} rations et {b} plantes cette nuit.', {a: fmt(lf), b: fmt(lp)}), 'alerte');
            if (s.mold > 50) ppl.filter(p => !p.ill).forEach(p => { if (rnd(g) < 0.05) { p.ill = {k: 'fievre', left: 24, treated: false}; log(g, i18n('🤧 {name} tousse et a de la fièvre (l’air moisi).', {name: p.name}), 'alerte'); } });
        }
    }
    /** 🚪 ouvrir la trappe pour aérer (toutes les 4 h au plus) */
    function aerate(g) {
        const s = S(g); if (!on(g, 'humidite')) return {ok: false, err: i18n('L’option « humidité » est éteinte.')};
        if (g.t - s.aired < 240) return {ok: false, err: i18n('On vient d’aérer : encore {n} min.', {n: 240 - (g.t - s.aired)})};
        s.aired = g.t; s.hum = clamp(s.hum - 20, 0, 100); g.air = clamp((g.air ?? 100) + 15, 0, 100);
        const cold = B.seasonOf(g) === 'hiver' || g.event?.k === 'froid';
        if (cold) atBase(g).forEach(p => mood(p, -2));
        log(g, cold ? i18n('🚪 On ouvre grand la trappe un moment : l’air sec entre (humidité −20), mais quel froid !') : i18n('🚪 On ouvre grand la trappe un moment : l’air sec entre (humidité −20).'));
        return {ok: true};
    }
    /** 🔥 allumer le poêle pour sécher (1 bois, 6 h) */
    function dry(g) {
        const s = S(g); if (!on(g, 'humidite')) return {ok: false, err: i18n('L’option « humidité » est éteinte.')};
        if (!(B.has(g, 'poele') || B.has(g, 'cheminee'))) return {ok: false, err: i18n('Il faut un poêle à bois (ou la cheminée).')};
        if (g.t < s.stove) return {ok: false, err: i18n('Le poêle est déjà allumé.')};
        const err = pay(g, {bois: 1}); if (err) return {ok: false, err};
        s.stove = g.t + 360; log(g, i18n('🔥 On allume le poêle pour sécher le bunker (1 bois, 6 h).')); return {ok: true};
    }

    /* ═════════ 🚪 La quarantaine ═════════ */
    const quarCap = g => B.items(g).filter(x => x.k === 'quarantaine').reduce((n, x) => n + (x.lvl >= 2 ? 3 : 2), 0);
    function quarantine(g, hr) {
        const s = S(g), cap = quarCap(g), fev = p => p.ill?.k === 'fievre';
        // ceux qui sont guéris (ou partis, ou morts) sortent
        s.quar = s.quar.filter(id => { const p = g.people.find(x => x.id === id); const stay = p && p.hp > 0 && p.where === 'base' && fev(p); if (p && p.hp > 0 && !stay) log(g, i18n('🚪 {name} sort de la chambre de quarantaine.', {name: p.name})); return stay; });
        if (s.quar.length > cap) s.quar.length = cap;
        atBase(g).filter(p => fev(p) && !s.quar.includes(p.id)).forEach(p => { if (s.quar.length < cap) { s.quar.push(p.id); log(g, i18n('🚪 {name} s’isole dans la chambre de quarantaine : la fièvre ne passera pas aux autres.', {name: p.name})); diary(g, p, i18n('Je suis à l’isolement. C’est long, mais je ne veux contaminer personne.')); } });
        // l'isolement pèse (sauf aux solitaires), mais on s'y repose
        s.quar.forEach(id => { const p = g.people.find(x => x.id === id); if (!p) return; if (!trait(p, 'solitaire')) mood(p, -0.15); if (p.ill) p.ill.left -= 0.2; });
        // 🤧 la fièvre se transmet, de ceux qui ne sont pas isolés
        const sick = atBase(g).filter(p => fev(p) && !s.quar.includes(p.id));
        if (!sick.length) return;
        const k = 0.008 * sick.length * (on(g, 'humidite') && s.hum > 70 ? 1.3 : 1) * (B.has(g, 'infirmerie') ? 0.7 : 1) * (B.has(g, 'lavabo') ? 0.85 : 1);
        atBase(g).filter(p => !p.ill).forEach(p => {
            if (rnd(g) < k * (p.needs.hygiene < 30 ? 1.5 : 1) * (p.baby ? 1.3 : 1)) {
                const from = pick(g, sick); p.ill = {k: 'fievre', left: 24, treated: false};
                log(g, cap ? i18n('🤧 {name} a attrapé la fièvre de {from}.', {name: p.name, from: from.name}) : i18n('🤧 {name} a attrapé la fièvre de {from}. Une 🚪 chambre de quarantaine l’aurait évité.', {name: p.name, from: from.name}), 'alerte');
                diary(g, p, i18n('J’ai attrapé la fièvre de {name}.', {name: from.name}));
            }
        });
    }

    /* ═════════ 🗳️ Le conseil du soir ═════════ */
    const SK_L = k => B.SKILLS.find(x => x[0] === k);
    /** le vote d'un habitant : son caractère, son métier ; [oui (1) ou non (0), ce qui a le plus pesé] */
    function voteOf(g, p, k) {
        const W = DECISIONS[k][3]; let sc = DECISIONS[k][4], top = '', topW = 0;
        Object.entries(W).forEach(([x, w]) => { const has = B.TRAITS[x] ? trait(p, x) : (p.sk?.[x] || 1) >= 1.3; if (!has) return; sc += w; if (Math.abs(w) > Math.abs(topW)) { topW = w; top = x; } });
        if (k === 'rationner' && (p.needs?.faim ?? 80) < 40) sc -= 1;
        if (k === 'nuit' && p.hp < 50) sc -= 2;
        sc += rnd(g) * 2 - 1;
        return [sc > 0 ? 1 : 0, top];
    }
    function newCouncil(g) {
        const s = S(g), ppl = here(g).filter(p => !p.child); if (ppl.length < 2) return;
        const ks = Object.keys(DECISIONS).filter(k => DECISIONS[k][2](g) && !s.past.slice(0, 2).some(x => x.k === k)); if (!ks.length) return;
        const k = pick(g, ks);
        s.council = {k, d: day(g), until: g.t + 4 * 60, votes: Object.fromEntries(ppl.map(p => [p.id, voteOf(g, p, k)]))};
        const yes = ppl.filter(p => s.council.votes[p.id][0]).length;
        log(g, i18n('🗳️ Conseil du soir : {q} ({a} pour, {b} contre). À toi de trancher (onglet 🏡 Vie au bunker).', {q: DECISIONS[k][1], a: yes, b: ppl.length - yes}), 'alerte');
    }
    const majority = c => { const v = Object.values(c.votes), y = v.filter(x => x[0]).length, n = v.length - y; return y > n ? 'oui' : n > y ? 'non' : ''; };
    /** trancher : oui ou non ; suivre la majorité fait plaisir, passer outre fâche ceux qui pensaient autrement */
    function decide(g, choice) {
        const s = S(g), c = s.council; if (!c) return {ok: false, err: i18n('Pas de décision en attente.')};
        if (!['oui', 'non'].includes(choice)) return {ok: false, err: i18n('Choix inconnu.')};
        const m = majority(c), me = meOf(g), who = Object.keys(c.votes).map(id => g.people.find(p => p.id === id)).filter(p => p && p.hp > 0);
        const agree = who.filter(p => (c.votes[p.id][0] ? 'oui' : 'non') === choice), against = who.filter(p => !agree.includes(p));
        if (m && m !== choice) { against.forEach(p => { mood(p, -4); relAdd(g, p, me, -3); diary(g, p, i18n('Au conseil, on ne m’a pas écouté·e.')); }); log(g, i18n('🗳️ Tu passes outre l’avis du groupe : {who} le prennent mal.', {who: against.map(p => p.name).join(', ')}), 'alerte'); }
        else { agree.forEach(p => mood(p, 2)); log(g, m ? i18n('🗳️ Tu suis l’avis du groupe : chacun se sent écouté.') : i18n('🗳️ Le groupe était partagé : tu tranches.')); }
        const ok = (DECISIONS[c.k] && choice === 'oui' ? EFFECTS[c.k] : NOS[c.k])?.(g, who) ?? true;
        s.past.unshift({k: c.k, d: c.d, c: choice, m}); s.past.length = Math.min(s.past.length, 10); s.council = null;
        return {ok: true, follow: !m || m === choice, done: ok};
    }
    /** ce que fait un « oui » */
    const EFFECTS = {
        rationner: (g, who) => { const n = here(g).length * 0.6; addRes(g, 'nourriture', n); who.forEach(p => mood(p, trait(p, 'gourmand') ? -6 : -3)); log(g, i18n('🥫 Rationnement pour un jour : on économise {n} rations, mais les ventres gargouillent.', {n: fmt(n)})); },
        inconnu: g => { if (g.visit || g.people.length >= 10) { log(g, i18n('🚪 Trop tard : l’inconnu est reparti.')); return false; } const person = B.invent(g); g.visit = {k: 'voyageur', until: g.t + 60, person}; B.answerVisit(g, 'oui'); return true; },
        nuit: (g, who) => {
            const vol = here(g).filter(p => !p.ill && !p.child && p.hp >= 40).sort((a, b) => (trait(b, 'courageux') - trait(a, 'courageux')) || ((b.sk?.fouiller || 1) - (a.sk?.fouiller || 1)))[0];
            if (!vol) { log(g, i18n('🌙 Personne n’est en état de sortir cette nuit.')); return false; }
            const found = {}; const list = ['bois', 'metal', 'tissu', 'plantes', 'nourriture', 'eausale'].filter(r => B.resOk(g, r));
            for (let i = 0; i < 2; i++) { const r = pick(g, list); found[r] = (found[r] || 0) + 1 + Math.floor(rnd(g) * 3 * (vol.sk?.fouiller || 1)); }
            Object.entries(found).forEach(([r, n]) => addRes(g, r, n)); vol.needs.sommeil = clamp(vol.needs.sommeil - 30, 0, 100);
            const hurt = rnd(g) < (trait(vol, 'courageux') ? 0.1 : 0.2);
            if (hurt) { vol.hp = Math.max(5, vol.hp - 15); if (!vol.ill) vol.ill = {k: 'blessure', left: 36, treated: false}; }
            log(g, i18n(hurt ? '🌙 {name} sort fouiller les environs dans la nuit et rapporte {what}… mais se blesse en rentrant.' : '🌙 {name} sort fouiller les environs dans la nuit et rapporte {what}.', {name: vol.name, what: costTxt(g, found)}), hurt ? 'alerte' : 'info');
            diary(g, vol, i18n('Je suis sorti·e dans la nuit. Le silence, là-haut…'));
        },
        fete: (g, who) => { g.res.nourriture = Math.max(0, g.res.nourriture - 2); if (g.res.plantes >= 1) g.res.plantes -= 1; who.forEach(p => mood(p, 8)); who.forEach((a, i) => who.slice(i + 1).forEach(b => relAdd(g, a, b, 1))); log(g, i18n('🎉 Une petite fête ce soir : on chante, on rit (2 rations). Le moral remonte.'), 'histoire'); },
        partager: g => { const grp = (g.groups || []).filter(x => x.k !== 'bande' && x.rep > -50).sort((a, b) => a.rep - b.rep)[0]; g.res.eau = Math.max(0, g.res.eau - 5); if (grp) B.repAdd(g, grp, 6, i18n('vous avez partagé votre eau')); log(g, grp ? i18n('💧 On donne 5 L d’eau à {name}. Ils s’en souviendront.', {name: grp.name}) : i18n('💧 On donne 5 L d’eau aux voisins.')); },
        menage: g => { const s = S(g); s.hum = clamp(s.hum - 15, 0, 100); g.pests = clamp((g.pests || 0) - 10, 0, 100); atBase(g).forEach(p => { p.needs.hygiene = clamp(p.needs.hygiene + 10, 0, 100); p.needs.sommeil = clamp(p.needs.sommeil - 10, 0, 100); }); log(g, i18n('🧹 Grand ménage : on frotte, on aère, on chasse les rats. Le bunker sent le propre.')); },
        garde: (g, who) => { here(g).filter(p => !p.child).forEach(p => { p.needs.sommeil = clamp(p.needs.sommeil - 15, 0, 100); if (trait(p, 'peureux')) mood(p, 4); }); g.pests = clamp((g.pests || 0) - 15, 0, 100); log(g, i18n('🛡️ On monte la garde à tour de rôle : on dort moins, mais on est rassuré (et on attrape quelques rats).')); }};
    /** ce que fait un « non » (rien, la plupart du temps) */
    const NOS = {
        rationner: (g, who) => { who.filter(p => trait(p, 'gourmand')).forEach(p => mood(p, 2)); log(g, i18n('🥫 Pas de rationnement : on mange comme d’habitude.')); },
        partager: g => { const grp = (g.groups || []).filter(x => x.k !== 'bande' && x.rep > -50)[0]; if (grp) B.repAdd(g, grp, -2, i18n('vous avez refusé de partager')); log(g, i18n('💧 On garde notre eau.')); }};
    NOS.inconnu = g => { log(g, i18n('🚪 On n’ouvre pas. Les pas s’éloignent dans la nuit.')); };
    function councilHour(g, hr) {
        const s = S(g);
        if (s.council && g.t >= s.council.until) { log(g, i18n('🗳️ Personne n’a tranché : on en reste là.')); s.past.unshift({k: s.council.k, d: s.council.d, c: '', m: majority(s.council)}); s.past.length = Math.min(s.past.length, 10); s.council = null; }
        if (hr === 19 && !s.council && rnd(g) < 0.7) newCouncil(g);
    }

    /* ═════════ 💭 Les rêves ═════════ */
    function dreams(g) {
        const s = S(g), ppl = here(g).filter(p => !p.child || p.age >= 6); if (!ppl.length) return;
        const n = ppl.length > 3 && rnd(g) < 0.5 ? 2 : 1, used = new Set();
        for (let i = 0; i < n; i++) {
            const p = pick(g, ppl.filter(x => !used.has(x.id))); if (!p) break; used.add(p.id);
            const m = p.mood ?? 70, good = rnd(g) < (m >= 65 ? 0.75 : m < 35 ? 0.25 : 0.5) + (on(g, 'humidite') && s.mold > 40 ? -0.2 : 0);
            const H = B.histOf(g), dead = (g.stats?.deaths || []).map(d => d.name), lore = (g.lore || []).filter(x => x.title), mem = p.mem;
            const opts = [];
            if (good) {
                if (mem?.bplace) opts.push(() => i18n('{name} a rêvé de {place}, le pays de son enfance.', {name: p.name, place: mem.bplace}));
                if (mem?.occ) opts.push(() => i18n('{name} a rêvé de son métier d’autrefois ({occ}) : les gestes revenaient tout seuls.', {name: p.name, occ: mem.occ}));
                if (lore.length) opts.push(() => i18n('{name} a rêvé de « {title} », comme le racontait la famille.', {name: p.name, title: pick(g, lore).title}));
                if (H) opts.push(() => i18n('{name} a rêvé de {city} comme avant, les rues pleines de monde.', {name: p.name, city: H.city}));
                if (dead.length) opts.push(() => i18n('{name} a rêvé de {dead}, qui souriait.', {name: p.name, dead: pick(g, dead)}));
                opts.push(() => i18n('{name} a rêvé {what}.', {name: p.name, what: i18n(pick(g, DREAMS_GOOD))}));
            } else {
                if (on(g, 'humidite') && s.mold > 40) opts.push(() => i18n('{name} a rêvé que les murs suintaient et se refermaient.', {name: p.name}));
                if (dead.length) opts.push(() => i18n('{name} a rêvé de {dead}, qui l’appelait depuis la trappe.', {name: p.name, dead: pick(g, dead)}));
                if (g.cold) opts.push(() => i18n('{name} a rêvé d’un froid qui ne finissait jamais.', {name: p.name}));
                if (H) opts.push(() => i18n('{name} a rêvé de {city} en ruine.', {name: p.name, city: H.city}));
                opts.push(() => i18n('{name} a rêvé {what}.', {name: p.name, what: i18n(pick(g, DREAMS_BAD))}));
            }
            let txt = pick(g, opts)(), bonus;
            if (good) {
                mood(p, 6); const unseen = (g.city?.places || []).filter(pl => !pl.seen);
                if (unseen.length && rnd(g) < 0.25) { const pl = pick(g, unseen); pl.seen = true; bonus = i18n('Un rêve étrange : {place} lui est apparu en ville (marqué sur la carte).', {place: pl.name}); }
                else if (rnd(g) < 0.5) { p.needs.sommeil = clamp(p.needs.sommeil + 15, 0, 100); bonus = i18n('Bien reposé·e (sommeil +15, moral +6).'); }
                else { B.gainXp(g, p, pick(g, B.SKILL_KEYS), 3); bonus = i18n('Plein d’idées au réveil (moral +6, un peu d’expérience).'); }
            } else { mood(p, -5); p.needs.sommeil = clamp(p.needs.sommeil - 10, 0, 100); bonus = i18n('Mal dormi (sommeil −10, moral −5).'); }
            txt = `${good ? '💭' : '😱'} ${txt} ${bonus}`;
            log(g, txt, 'histoire'); diary(g, p, txt);
            s.dreams.unshift({d: day(g), who: p.name, txt, good}); s.dreams.length = Math.min(s.dreams.length, 12);
        }
    }

    /* ═════════ 🌱 Le potager ═════════ */
    const cropOk = (g, c) => !!CROPS[c] && !(B.eraOf(g) === B.ERAS.ancien && ['pdt', 'tomate'].includes(c)); // ni tomate ni pomme de terre dans les potagers de 1709-1720
    /** les bacs de la partie : {clé "étage,place": {k (l'objet), type, bed (ce qui y pousse)}} */
    function beds(g) {
        const s = S(g), out = {};
        B.items(g).filter(x => BEDS[x.k]).forEach(x => { const key = `${x.fi},${x.si}`; out[key] = {key, k: x.k, type: BEDS[x.k], bed: s.beds[key]?.c ? s.beds[key] : null}; });
        return out;
    }
    /** ce qu'apporte la saison à un bac : 1 (bien), 0,5 (moyen), 0 (rien ne pousse) */
    function seasonK(g, type, c) {
        const inSeason = CROPS[c][3].includes(B.seasonOf(g));
        if (type === 'lampe') return g.power ? 1 : 0.3;
        if (type === 'verre') return inSeason ? 1 : 0.5;
        return inSeason ? (g.cold ? 0.5 : 1) : 0;
    }
    function sow(g, key, c) {
        const s = S(g); if (!on(g, 'jardin')) return {ok: false, err: i18n('L’option « potager en vrai » est éteinte.')};
        const b = beds(g)[key]; if (!b) return {ok: false, err: i18n('Ce bac n’existe pas.')};
        if (b.bed) return {ok: false, err: i18n('Quelque chose pousse déjà ici.')};
        if (!cropOk(g, c)) return {ok: false, err: i18n('Ces graines n’existent pas à cette époque.')};
        if ((s.seeds[c] || 0) < 1) return {ok: false, err: i18n('Plus de graines de {crop}.', {crop: lc(CROPS[c][1])})};
        s.seeds[c]--; const f = s.fumier >= 2; if (f) s.fumier -= 2;
        s.beds[key] = {c, gr: 0, w: 100, dry: 0, f, d0: day(g)};
        log(g, f ? i18n('🌱 On sème des {crop} ({item}), avec du fumier : ça poussera mieux.', {crop: lc(CROPS[c][1]), item: lc(B.ITEMS[b.k].name)}) : i18n('🌱 On sème des {crop} ({item}).', {crop: lc(CROPS[c][1]), item: lc(B.ITEMS[b.k].name)}));
        if (seasonK(g, b.type, c) === 0) log(g, i18n('🌱 Ce n’est pas la saison des {crop} : rien ne poussera dehors avant qu’elle revienne.', {crop: lc(CROPS[c][1])}), 'alerte');
        return {ok: true};
    }
    function uproot(g, key) { const s = S(g); if (!s.beds[key]?.c) return {ok: false, err: i18n('Rien ne pousse ici.')}; s.beds[key] = {c: ''}; return {ok: true}; }
    /** des graines contre des vivres, avec les voisins (par la radio ou le crieur) */
    function buySeeds(g, c) {
        const s = S(g); if (!on(g, 'jardin')) return {ok: false, err: i18n('L’option « potager en vrai » est éteinte.')};
        if (!cropOk(g, c)) return {ok: false, err: i18n('Ces graines n’existent pas à cette époque.')};
        if (!B.hasRadio(g)) return {ok: false, err: i18n('Il faut la radio (ou le crieur) pour échanger avec les voisins.')};
        if (s.said['seed' + day(g)]) return {ok: false, err: i18n('Les voisins n’ont plus de graines aujourd’hui : demain.')};
        const err = pay(g, {nourriture: 1, plantes: 1}); if (err) return {ok: false, err};
        s.said['seed' + day(g)] = true; s.seeds[c] = Math.min(99, s.seeds[c] + 3);
        log(g, i18n('🌱 Les voisins échangent 3 sachets de graines de {crop} contre 1 ration et 1 plante.', {crop: lc(CROPS[c][1])})); return {ok: true};
    }
    function garden(g) {
        const s = S(g), all = beds(g);
        Object.keys(s.beds).forEach(k => { if (!all[k]) delete s.beds[k]; });
        const green = best(g, 'cultiver') >= 1.5, gardener = here(g).filter(p => !p.ill).sort((a, b) => (b.sk?.cultiver || 1) - (a.sk?.cultiver || 1))[0];
        Object.values(all).filter(b => b.bed).forEach(b => {
            const bed = b.bed, C = CROPS[bed.c];
            const water = g.res.eausale >= 1 ? (g.res.eausale -= 1, true) : g.res.eau >= 1 ? (g.res.eau -= 1, true) : false;
            if (water) { bed.w = 100; bed.dry = 0; } else { bed.w = Math.max(0, bed.w - 50); if (bed.w <= 0) bed.dry++; }
            if (bed.dry >= 2) { log(g, i18n('🥀 Les {crop} ont séché faute d’eau.', {crop: lc(C[1])}), 'alerte'); s.beds[b.key] = {c: ''}; return; }
            if (!water && bed.w < 50) { if (!s.said['thirst' + b.key]) { s.said['thirst' + b.key] = true; log(g, i18n('🌱 Pas d’eau pour arroser les {crop} : ils souffrent.', {crop: lc(C[1])}), 'alerte'); } return; }
            s.said['thirst' + b.key] = false;
            bed.gr += seasonK(g, b.type, bed.c) * (bed.f ? 1.3 : 1) * (green ? 1.25 : 1);
            if (bed.gr >= C[2]) {
                const k = (bed.f ? 1.25 : 1) * (green ? 1.2 : 1), got = Object.entries(C[4]).map(([r, n]) => [r, addRes(g, r, Math.round(n * k * 10) / 10)]);
                const back = C[5] + (rnd(g) < 0.5 ? 1 : 0); s.seeds[bed.c] = Math.min(99, s.seeds[bed.c] + back);
                if (gardener) B.gainXp(g, gardener, 'cultiver', 3);
                log(g, i18n('🧺 Récolte de {crop} : {what}, et {n} sachets de graines pour ressemer.', {crop: lc(C[1]), what: got.map(([r, n]) => `${fmt(n)} ${resName(g, r)}`).join(', '), n: back}), 'histoire');
                s.beds[b.key] = {c: ''};
            }
        });
    }
    /** en ville, on trouve parfois des sachets de graines (ferme, maisons, épicerie) */
    function seedFinds(g) {
        const s = S(g), v = visits(g); if (v <= s.vis) { s.vis = v; return; }
        const n = v - s.vis; s.vis = v;
        for (let i = 0; i < Math.min(3, n); i++) if (rnd(g) < 0.3) { const c = pick(g, Object.keys(CROPS).filter(x => cropOk(g, x))); const k = 2 + Math.floor(rnd(g) * 2); s.seeds[c] = Math.min(99, s.seeds[c] + k); log(g, i18n('🌱 Rapporté de la ville : {n} sachets de graines de {crop}.', {n: k, crop: lc(CROPS[c][1])})); }
    }

    /* ═════════ 🐇 Les animaux ═════════ */
    const fedPets = g => (g.pets || []).filter(a => !a.hungry && !a.hurt && !(g.convoys || []).some(c => (c.beasts || []).includes(a.id)));
    function animals(g) {
        const s = S(g); let fum = 0;
        fedPets(g).forEach(a => {
            fum += FUMIER[a.k] || 0;
            if (a.k === 'cochon') g.pests = clamp((g.pests || 0) - 8, 0, 100);
            if (a.k === 'lapin') {
                const n = s.lap[a.id] = s.lap[a.id] || 2, eat = 0.1 * n;
                if (g.res.plantes >= eat) { g.res.plantes -= eat; if (day(g) % 4 === 0 && n < 12) { const k = 1 + Math.floor(rnd(g) * 2); s.lap[a.id] = Math.min(12, n + k); log(g, i18n('🐇 Une portée : {name} et les siens sont maintenant {n} lapins.', {name: a.name, n: s.lap[a.id]}), 'histoire'); } if (n >= 4 && day(g) % 2 === 0) addRes(g, 'nourriture', Math.floor(n / 4)); }
            }
        });
        Object.keys(s.lap).forEach(id => { if (!(g.pets || []).some(a => a.id === id)) delete s.lap[id]; });
        if (fum) { if (on(g, 'jardin')) s.fumier = Math.min(FUMIER_MAX, s.fumier + fum); else { s.fumier = Math.min(FUMIER_MAX, s.fumier + fum); const n = Math.floor(s.fumier / 3); if (n) { s.fumier -= n * 3; addRes(g, 'plantes', n); } } }
        // une bête errante à la ferme
        const fv = fermeVisits(g); if (fv > s.fv && rnd(g) < 0.2 && (g.pets || []).length < B.PETS_MAX) { B.adopt(g, pick(g, ['lapin', 'cochon']), null); const a = g.pets[g.pets.length - 1]; if (a?.k === 'lapin') s.lap[a.id] = 2; }
        s.fv = fv;
    }
    /** 🧑‍🌾 un fermier passe à la trappe : une bête contre des vivres (une par jour au plus) */
    function buyAnimal(g, k) {
        const s = S(g); if (!on(g, 'animaux')) return {ok: false, err: i18n('L’option « plus d’animaux » est éteinte.')};
        if (!ANIMAL_PRICE[k] || !B.PETS[k]) return {ok: false, err: i18n('Animal inconnu.')};
        if ((g.pets || []).length >= B.PETS_MAX) return {ok: false, err: i18n('Plus de place pour un animal de plus ({n} au plus).', {n: B.PETS_MAX})};
        if (s.bought === day(g)) return {ok: false, err: i18n('Le fermier est déjà passé aujourd’hui : demain.')};
        const err = pay(g, ANIMAL_PRICE[k]); if (err) return {ok: false, err};
        s.bought = day(g); B.adopt(g, k, null); const a = g.pets[g.pets.length - 1]; if (a && k === 'lapin') s.lap[a.id] = 2;
        return {ok: true};
    }

    /* ═════════ Le temps qui passe ═════════ */
    function stepA(g) {
        if (!OPTS.some(([k]) => on(g, k))) return;
        S(g); plans(g);
        if (g.t % 60 !== 0) return;
        const hr = B.hourOf(g.t);
        if (on(g, 'humidite')) humidity(g, hr);
        if (on(g, 'quarantaine')) quarantine(g, hr);
        if (on(g, 'conseil')) councilHour(g, hr); else if (g.pa.council) g.pa.council = null;
        if (on(g, 'reves') && hr === 6) dreams(g);
        if (on(g, 'jardin') && hr === 7) garden(g);
        if (on(g, 'jardin') && hr === 21) seedFinds(g);
        if (on(g, 'animaux') && hr === 9) animals(g);
    }
    function newGameA(g) {
        if (!OPTS.some(([k]) => on(g, k))) return;
        const s = S(g); s.vis = visits(g);
        const more = (g.coffre || []).some(x => x.bonus === 'semence') ? 2 : 0; // 🌱 des graines dans le coffre de famille (extension C)
        if (on(g, 'jardin')) Object.entries(SEED_START).forEach(([c, n]) => { if (cropOk(g, c)) s.seeds[c] += n + more; else s.seeds.chou += n + more; });
        plans(g);
    }
    B.use({newGame: newGameA, step: stepA});

    B.plusA = {OPTS, CROPS, BEDS, DECISIONS, FUMIER, ANIMAL_PRICE, SEED_START, state: S, on, beds, seasonK, cropOk, sow, uproot, buySeeds, aerate, dry, humFactors, quarCap, decide, majority, voteOf, newCouncil, dreams, garden, animals, quarantine, humidity, buyAnimal, costTxt, fmt};
})();
