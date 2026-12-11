/* LCNDA — ☢ Le bunker, extension B : le moteur (sans écran ; aussi dans Node, tests/test-bunker-plusB.js). S'inscrit avec LCNDA_BUNKER.use().
 *  - 🎉 les fêtes du calendrier selon l'époque (civiles et saisonnières, rien de religieux ni de politique) : les fêter coûte des vivres et remonte le moral ;
 *  - 📡 des messages en morse (radio, ou télégraphe avant la radio, jamais avant 1850) : décoder un message reçu, coder un appel ;
 *  - 🏪 le marché de la région (enrichit marketDay) : les prix suivent la saison, les pénuries, la réputation du groupe qui propose ;
 *  - 🕊️ des lettres par pigeon (avec le pigeonnier) : écrire aux groupes de la région, en recevoir ; délais et pigeons perdus ;
 *  - 📜 quatre scénarios historiques de plus (famine de 1693-1694, choléra de 1832, grand hiver de 1879-1880, crue du Tarn en 1930) ;
 *  - 📅 le défi du jour : une graine tirée de la date (la même partie pour tous ce jour-là).
 * Tout ce qui est propre à l'extension est rangé dans g.bkb (une vieille partie sans g.bkb reçoit les valeurs de départ : fix).
 * Le hasard de l'extension a son propre fil (g.bkb.rng) : il ne change jamais le tirage du moteur.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const B = root.LCNDA_BUNKER; if (!B || typeof B.use !== 'function') return;
    const i18n = (s, v) => { const I = root.LCNDA_I18N; if (I && I.t) return I.t(s, v); return v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s; };
    const lc = s => { const I = root.LCNDA_I18N; return I && I.lang === 'de' ? String(s ?? '') : String(s ?? '').toLowerCase(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
    const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
    const cap1 = s => (s ? `${s[0].toUpperCase()}${s.slice(1)}` : s);

    /* ═════════ ⚙️ Les options (réglages de la partie) : chaque nouveauté se coupe ═════════ */
    const OPTS = ['fetes', 'morse', 'marche', 'pigeons'];
    OPTS.forEach(k => { if (!B.OPT_KEYS.includes(k)) B.OPT_KEYS.push(k); });
    const on = (g, k) => !!g.opt?.[k];

    /* ═════════ L'état de l'extension, et le hasard à part ═════════ */
    const TODAY = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const isoOk = s => /^\d{4}-\d\d-\d\d$/.test(String(s || '')) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
    function fix(g) {
        const o = g.bkb && typeof g.bkb === 'object' ? g.bkb : {};
        const P = o.pig && typeof o.pig === 'object' ? o.pig : {}, M = o.mkt && typeof o.mkt === 'object' ? o.mkt : {}, gids = new Set((g.groups || []).map(x => x.id));
        const resOk = r => B.RES_KEYS.includes(r);
        g.bkb = {
            rng: Number.isInteger(o.rng) ? o.rng : ((num(g.seed) ^ 0x5bd1e995) | 0) || 1,
            cal0: isoOk(o.cal0) ? o.cal0 : (() => { const d = new Date(Date.parse(`${TODAY()}T00:00:00Z`) - (B.dayOf(g.t) - 1) * 864e5); return d.toISOString().slice(0, 10); })(),
            defi: isoOk(o.defi) ? o.defi : '',
            fete: o.fete && FETES.some(f => f[0] === o.fete.k) ? {k: o.fete.k, d: Math.max(1, Math.round(num(o.fete.d, 1))), done: !!o.fete.done} : null,
            fetes: clamp(Math.round(num(o.fetes)), 0, 1e4),
            morse: o.morse && INCOMING[o.morse.w] ? {w: o.morse.w, d: Math.max(1, Math.round(num(o.morse.d, 1))), until: num(o.morse.until), tries: clamp(Math.round(num(o.morse.tries)), 0, 3)} : null,
            msent: Math.max(0, Math.round(num(o.msent))), mok: clamp(Math.round(num(o.mok)), 0, 1e4),
            pig: {n: clamp(Math.round(num(P.n)), 0, PIG_MAX), init: !!P.init, born: Math.max(0, Math.round(num(P.born))),
                out: (Array.isArray(P.out) ? P.out : []).filter(x => gids.has(x?.g) && LETTERS[x.k]).slice(0, PIG_MAX).map(x => ({g: x.g, k: x.k, t: num(x.t), lost: !!x.lost})),
                inbox: (Array.isArray(P.inbox) ? P.inbox : []).slice(0, 12).map(x => ({t: num(x?.t), from: str(x?.from, 60), txt: str(x?.txt, 300)})).filter(x => x.txt), sent: clamp(Math.round(num(P.sent)), 0, 1e4)},
            mkt: {d: Math.max(0, Math.round(num(M.d))), short: M.short && resOk(M.short.r) ? {r: M.short.r, until: Math.round(num(M.short.until))} : null,
                trend: Object.fromEntries(Object.entries(M.trend && typeof M.trend === 'object' ? M.trend : {}).filter(([r]) => resOk(r)).map(([r, v]) => [r, {f: clamp(num(v?.f, 1), 0.3, 3), why: (Array.isArray(v?.why) ? v.why : []).map(x => str(x, 12)).filter(x => WHY[x]).slice(0, 4)}])),
                notes: Object.fromEntries(Object.entries(M.notes && typeof M.notes === 'object' ? M.notes : {}).slice(0, 8).map(([id, l]) => [str(id, 20), (Array.isArray(l) ? l : []).map(x => str(x, 12)).filter(x => WHY[x]).slice(0, 4)]))}};
        return g.bkb;
    }
    /** le hasard de l'extension (mulberry32 sur son propre fil) */
    function rnd(g) { const s = g.bkb; let a = (s.rng = (s.rng + 0x6D2B79F5) | 0); a = Math.imul(a ^ (a >>> 15), 1 | a); a ^= a + Math.imul(a ^ (a >>> 7), 61 | a); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }
    const rint = (g, a, b) => a + Math.floor(rnd(g) * (b - a + 1));
    const pickOne = (g, l) => l[Math.floor(rnd(g) * l.length)];
    const resName = (g, r) => lc(B.resInfo(g, r)[2]);
    const what = (g, r, n) => `${n} ${resName(g, r)}`;
    const atBase = g => B.alive(g).filter(p => p.where === 'base');
    const friends = g => (g.groups || []).filter(x => !B.hostile(x) && x.rep > -15);
    /** un messager qui apporte quelque chose plus tard (la file du marché du moteur : il arrive tout seul) */
    const deliver = (g, r, n, who, hours) => { g.market.deals.push({t: g.t + hours * 60, r, n, who, ok: true}); };

    /* ═════════ 📅 Le calendrier de la partie ═════════ */
    /** l'année : celle du scénario historique, sinon celle du premier jour de la partie */
    const yearOf = g => (B.HIST[g.scen] ? B.HIST[g.scen].date[0] : Number(String(fix0(g).cal0).slice(0, 4)) || new Date().getFullYear());
    const fix0 = g => (g.bkb && g.bkb.cal0 ? g.bkb : fix(g));
    /** la date du jour de jeu (Date UTC) : la vraie date d'un scénario historique, sinon le jour où la partie a commencé */
    function calDate(g, t = g.t) {
        const H = B.HIST[g.scen], day = B.dayOf(t) - 1;
        if (H) { const d = new Date(Date.UTC(2000, H.date[1] - 1, H.date[2] + day)); d.setUTCFullYear(H.date[0] + (d.getUTCFullYear() - 2000)); return d; }
        return new Date(Date.parse(`${fix0(g).cal0}T00:00:00Z`) + day * 864e5);
    }
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    function calStr(d) {
        const I = root.LCNDA_I18N; if (I && I.lang && I.lang !== 'fr' && I.fmtDate) return I.fmtDate(d, {day: 'numeric', month: 'long', timeZone: 'UTC'});
        return `${d.getUTCDate() === 1 ? '1er' : d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
    }
    /** Pâques (calendrier grégorien) : pour placer le carnaval (mardi gras, 47 jours avant) */
    function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), gg = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - gg + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return [mo, da]; }

    /* ═════════ 🎉 Les fêtes du calendrier (civiles et saisonnières) ═════════ */
    /** [clé, icône, nom, ce qu'on fait, (année) → [mois, jour] ou null (pas encore à cette époque), ce que ça coûte en plus] */
    const FETES = [
        ['nouvelan', '🎆', 'Le Nouvel An', 'On se souhaite une bonne année autour d’un bon repas.', () => [1, 1]],
        ['carnaval', '🎭', 'Le carnaval', 'Masques en carton, déguisements de bric et de broc, et des beignets.', y => { const [m, d] = easter(y), t = new Date(0); t.setUTCFullYear(y, m - 1, d - 47); return [t.getUTCMonth() + 1, t.getUTCDate()]; }],
        ['mai', '🌳', 'L’arbre de mai', 'On dresse un jeune arbre orné de rubans pour fêter le retour des beaux jours.', () => [5, 1]],
        ['feux', '🔥', 'Les feux de l’été', 'Un grand feu pour les nuits les plus courtes : on chante et on danse autour.', y => (y < 1982 ? [6, 23] : null), {bois: 3}],
        ['musique', '🎶', 'La fête de la musique', 'Chacun joue ce qu’il peut : casseroles, harmonica, chansons à plusieurs voix.', y => (y >= 1982 ? [6, 21] : null)],
        ['juillet', '🎇', 'Le 14 Juillet', 'Bal, lampions et feu d’artifice : la fête nationale (depuis 1880).', y => (y >= 1880 ? [7, 14] : null)],
        ['moisson', '🌾', 'La fête de la moisson', 'La dernière gerbe est rentrée : on la décore et on partage un grand repas.', () => [8, 20]],
        ['vendanges', '🍇', 'La fête des vendanges', 'Le raisin est cueilli : on chante en foulant la vendange.', () => [10, 1]]];
    const FETE_MOOD = 18;
    FETES.forEach(f => { const fr = [f[2], f[3]]; [2, 3].forEach((i, j) => Object.defineProperty(f, i, {get: () => i18n(fr[j]), enumerable: true})); });
    // (les noms ci-dessus passent par i18n à la lecture ; les mêmes phrases pour l'extraction des traductions :)
    void [i18n('Le Nouvel An'), i18n('Le carnaval'), i18n('L’arbre de mai'), i18n('Les feux de l’été'), i18n('La fête de la musique'), i18n('Le 14 Juillet'), i18n('La fête de la moisson'), i18n('La fête des vendanges'),
        i18n('On se souhaite une bonne année autour d’un bon repas.'), i18n('Masques en carton, déguisements de bric et de broc, et des beignets.'), i18n('On dresse un jeune arbre orné de rubans pour fêter le retour des beaux jours.'),
        i18n('Un grand feu pour les nuits les plus courtes : on chante et on danse autour.'), i18n('Chacun joue ce qu’il peut : casseroles, harmonica, chansons à plusieurs voix.'), i18n('Bal, lampions et feu d’artifice : la fête nationale (depuis 1880).'),
        i18n('La dernière gerbe est rentrée : on la décore et on partage un grand repas.'), i18n('Le raisin est cueilli : on chante en foulant la vendange.')];
    /** la fête d'une date (Date UTC), ou null */
    const feteOn = d => FETES.find(f => { const md = f[4](d.getUTCFullYear()); return md && md[0] === d.getUTCMonth() + 1 && md[1] === d.getUTCDate(); }) || null;
    const feteCost = (g, f) => ({nourriture: Math.max(2, Math.ceil(atBase(g).filter(p => !p.baby).length * 0.75)), ...(f?.[5] || {})});
    /** les prochaines fêtes (dans les 400 jours) : [{f, day, date}] */
    function fetesNext(g, n = 3) {
        const out = [], d0 = B.dayOf(g.t);
        for (let i = 0; i < 400 && out.length < n; i++) { const t = g.t + i * 1440, f = feteOn(calDate(g, t)); if (f) out.push({f, day: d0 + i, in: i, date: calStr(calDate(g, t))}); }
        return out;
    }
    /** la fête d'aujourd'hui, si elle n'est pas encore fêtée → {f, cost} ou null */
    function feteToday(g) { fix(g); const F = g.bkb.fete; if (!F || F.d !== B.dayOf(g.t)) return null; const f = FETES.find(x => x[0] === F.k); return f ? {f, done: F.done, cost: feteCost(g, f)} : null; }
    /** 🎉 fêter ça : on paie les vivres, le moral de tous ceux du bunker remonte → {ok, err} */
    function celebrate(g) {
        fix(g); const T = feteToday(g); if (!T) return {ok: false, err: i18n('Pas de fête aujourd’hui.')}; if (T.done) return {ok: false, err: i18n('C’est déjà fêté !')};
        if (!on(g, 'fetes')) return {ok: false, err: i18n('Les fêtes sont désactivées (réglages).')};
        const ppl = atBase(g).filter(p => !p.baby); if (!ppl.length) return {ok: false, err: i18n('Personne au bunker pour faire la fête.')};
        const miss = Object.entries(T.cost).filter(([r, n]) => (g.res[r] || 0) < n);
        if (miss.length) return {ok: false, err: i18n('Il manque : {list}.', {list: miss.map(([r, n]) => what(g, r, Math.ceil(n - (g.res[r] || 0)))).join(', ')})};
        Object.entries(T.cost).forEach(([r, n]) => { g.res[r] -= n; });
        ppl.forEach(p => { p.mood = clamp((p.mood ?? 70) + FETE_MOOD, 0, 100); p.diary = Array.isArray(p.diary) ? p.diary : []; p.diary.unshift({d: B.dayOf(g.t), t: g.t, txt: i18n('{ico} {name} : on a fait la fête, pour une fois. Ça fait du bien.', {ico: T.f[1], name: T.f[2]})}); if (p.diary.length > 40) p.diary.length = 40; });
        g.bkb.fete.done = true; g.bkb.fetes++;
        g.log.unshift({t: g.t, txt: i18n('{ico} {name} au bunker : {list} — tout le monde a le cœur plus léger (moral +{n}).', {ico: T.f[1], name: T.f[2], list: Object.entries(T.cost).map(([r, n]) => what(g, r, n)).join(', '), n: FETE_MOOD}), kind: 'histoire'});
        return {ok: true};
    }
    function fetesDay(g) {
        if (!on(g, 'fetes')) { g.bkb.fete = null; return; }
        const f = feteOn(calDate(g)), day = B.dayOf(g.t);
        if (f) { g.bkb.fete = {k: f[0], d: day, done: false}; push(g, i18n('{ico} Aujourd’hui, {date} : {name} ! {desc} La fêter coûte {cost} et remonte le moral (bouton ✨ en haut).', {ico: f[1], date: calStr(calDate(g)), name: f[2], desc: f[3], cost: Object.entries(feteCost(g, f)).map(([r, n]) => what(g, r, n)).join(', ')}), 'alerte'); return; }
        g.bkb.fete = null;
        const t = feteOn(calDate(g, g.t + 1440)); if (t) push(g, i18n('{ico} Demain, c’est {name} : gardez de quoi faire la fête.', {ico: t[1], name: lc(t[2])}), 'info');
    }
    const push = (g, txt, kind = 'info') => { g.log.unshift({t: g.t, txt, kind}); if (g.log.length > 250) g.log.length = 250; };

    /* ═════════ 📡 Le morse ═════════ */
    const MORSE = {A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
        0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.'};
    const plain = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const encode = w => plain(w).split('').map(c => MORSE[c]).join(' ');
    /** ce qu'on tape (points, tirets, espaces entre les lettres) → la forme comparable */
    const normCode = s => String(s || '').replace(/[·•∙*]/g, '.').replace(/[—–_−]/g, '-').replace(/[^.\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
    /** les messages qui arrivent : le mot, ce qu'il apporte */
    const INCOMING = {EAU: 'eau', VIVRES: 'vivres', PLAN: 'plan', SOINS: 'soins', AMIS: 'amis'};
    /** les appels qu'on peut lancer : le mot → ce qu'on demande */
    const SEND = {SOS: 'sos', EAU: 'eau', VIVRES: 'nourriture'};
    /** la radio (et l'électricité), ou le télégraphe du bureau de poste avant la radio ; pas avant 1850, ni pendant le siège de 1870 (lignes coupées) */
    const morseVia = g => (B.itemOk(g, 'radio') ? 'radio' : 'telegraphe');
    function morseOk(g) {
        if (yearOf(g) < 1850 || g.scen === 'h1870') return false;
        return morseVia(g) === 'radio' ? B.has(g, 'radio') && !!g.power : B.hasRadio(g);
    }
    function morseWhy(g) {
        if (yearOf(g) < 1850) return i18n('Le morse n’existe pas encore à cette époque (le télégraphe électrique arrive en France vers 1850).');
        if (g.scen === 'h1870') return i18n('Les lignes du télégraphe sont coupées pendant le siège : il reste les pigeons.');
        return morseVia(g) === 'radio' ? i18n('Il faut la radio et de l’électricité.') : i18n('Il faut le crieur (il porte les télégrammes du bureau de poste).');
    }
    function morseStep(g) {
        const M = g.bkb.morse;
        if (M && g.t > M.until) { g.bkb.morse = null; push(g, i18n('📡 Le message en morse n’a pas été décodé à temps : il est perdu.'), 'radio'); }
        if (B.hourOf(g.t) !== 9 || B.hourOf(g.t - 10) === 9 || g.bkb.morse || !morseOk(g) || rnd(g) >= 0.5) return;
        const w = pickOne(g, Object.keys(INCOMING));
        g.bkb.morse = {w, d: B.dayOf(g.t), until: g.t + 18 * 60, tries: 0};
        push(g, i18n(morseVia(g) === 'radio' ? '📡 Un message en morse à la radio : « {code} ». À décoder avant ce soir (bouton ✨ en haut : la table du morse).' : '📡 Un télégramme en morse du bureau de poste : « {code} ». À décoder avant ce soir (bouton ✨ en haut : la table du morse).', {code: encode(w)}), 'radio');
    }
    /** décoder le message reçu : le bon mot donne une aide ou une information → {ok, err, txt} */
    function decode(g, txt) {
        fix(g); const M = g.bkb.morse; if (!M) return {ok: false, err: i18n('Aucun message à décoder.')};
        if (plain(txt) !== M.w) {
            M.tries++; if (M.tries >= 3) { g.bkb.morse = null; push(g, i18n('📡 Message mal décodé : c’était « {w} ». Tant pis.', {w: M.w}), 'radio'); return {ok: false, err: i18n('Raté : c’était « {w} ».', {w: M.w}), over: true}; }
            return {ok: false, err: i18n('Ce n’est pas ça : encore {n} essai(s).', {n: 3 - M.tries})};
        }
        g.bkb.morse = null; g.bkb.mok++; const out = reward(g, INCOMING[M.w]); push(g, i18n('📡 Message décodé : « {w} ». {txt}', {w: M.w, txt: out}), 'radio'); return {ok: true, txt: out};
    }
    function reward(g, k) {
        const grp = pickOne(g, friends(g)), who = grp ? grp.name : i18n('un opérateur inconnu');
        if (k === 'eau') { const pl = (g.city?.places || []).filter(p => (p.stock?.eau || 0) > 0).sort((a, b) => b.stock.eau - a.stock.eau)[0];
            if (pl) { pl.seen = true; return i18n('Il reste de l’eau à {place} : le lieu est marqué sur le plan de la ville.', {place: pl.name}); } }
        if (k === 'plan') { const pl = pickOne(g, (g.city?.places || []).filter(p => !p.home)); if (pl) { pl.plans = (pl.plans || 0) + 1; pl.seen = true; return i18n('Un carnet de plans a été laissé à {place}.', {place: pl.name}); } }
        if (k === 'amis' && grp) { B.repAdd(g, grp, 6, 'un message amical'); return i18n('{name} vous saluent : la confiance monte.', {name: cap1(grp.name)}); }
        if (k === 'soins' && B.resOk(g, 'medic')) { const n = rint(g, 1, 2); deliver(g, 'medic', n, who, rint(g, 3, 6)); return i18n('{name} vous envoient {what} par messager.', {name: cap1(who), what: what(g, 'medic', n)}); }
        const r = k === 'eau' ? 'eau' : k === 'soins' ? 'plantes' : 'nourriture', n = rint(g, 4, 8); deliver(g, r, n, who, rint(g, 3, 6));
        return i18n('{name} vous envoient {what} par messager.', {name: cap1(who), what: what(g, r, n)});
    }
    /** coder et envoyer un appel (un par jour) : le bon code → un groupe ami répond le plus souvent → {ok, err, txt} */
    function morseSend(g, word, code) {
        fix(g); const w = plain(word); if (!SEND[w]) return {ok: false, err: i18n('Message inconnu.')};
        if (!on(g, 'morse')) return {ok: false, err: i18n('Le morse est désactivé (réglages).')};
        if (!morseOk(g)) return {ok: false, err: morseWhy(g)};
        if (g.bkb.msent === B.dayOf(g.t)) return {ok: false, err: i18n('Un seul appel par jour : réessaie demain.')};
        if (normCode(code) !== encode(w)) return {ok: false, err: i18n('Le message est brouillé : vérifie le code de chaque lettre (un espace entre deux lettres).')};
        g.bkb.msent = B.dayOf(g.t);
        const grp = pickOne(g, friends(g));
        if (!grp || rnd(g) < 0.25) { push(g, i18n('📡 « {w} » envoyé… Personne ne répond aujourd’hui.', {w}), 'radio'); return {ok: true, txt: i18n('Personne ne répond aujourd’hui.')}; }
        const al = atBase(g).length || 1;
        const r = SEND[w] === 'sos' ? (g.res.nourriture < 1.5 * al ? 'nourriture' : g.res.eau + g.res.eausale < 2 * al ? 'eau' : atBase(g).some(p => p.ill) && B.resOk(g, 'medic') ? 'medic' : 'nourriture') : SEND[w];
        const n = r === 'medic' ? rint(g, 1, 3) : rint(g, 3, 7); deliver(g, r, n, grp.name, rint(g, 4, 9)); if (SEND[w] === 'sos') B.repAdd(g, grp, -1);
        const txt = i18n('{name} ont entendu « {w} » : ils envoient {what} par messager.', {name: cap1(grp.name), w, what: what(g, r, n)}); push(g, `📡 ${txt}`, 'radio'); return {ok: true, txt};
    }

    /* ═════════ 🕊️ Les lettres par pigeon ═════════ */
    const PIG_MAX = 6;
    const LETTERS = {nouvelles: ['📰', 'Demander des nouvelles'], aide: ['🤲', 'Demander de l’aide'], paix: ['🕊️', 'Proposer la paix']};
    Object.values(LETTERS).forEach(l => { const fr = l[1]; Object.defineProperty(l, 1, {get: () => i18n(fr), enumerable: true}); });
    void [i18n('Demander des nouvelles'), i18n('Demander de l’aide'), i18n('Proposer la paix')];
    const pigOk = g => B.has(g, 'pigeonnier');
    const NEWS = ['Ils ont vu des bêtes sauvages du côté de {place}.', 'Les routes vers {place} sont praticables en ce moment.', 'On dit qu’il reste des vivres à {place}.', 'Un groupe s’est installé près de {place}.'];
    void [i18n('Ils ont vu des bêtes sauvages du côté de {place}.'), i18n('Les routes vers {place} sont praticables en ce moment.'), i18n('On dit qu’il reste des vivres à {place}.'), i18n('Un groupe s’est installé près de {place}.')];
    /** combien d'heures de vol jusqu'à un groupe (selon la carte de la région) */
    function flightHours(g, grp) { const a = B.nodeOf(g, 'home'), b = B.nodeOf(g, grp.at) || a; return Math.max(1, Math.round(1 + Math.hypot(a.x - b.x, a.y - b.y) / 12)); }
    function inbox(g, from, txt) { g.bkb.pig.inbox.unshift({t: g.t, from: str(from, 60), txt: str(txt, 300)}); if (g.bkb.pig.inbox.length > 12) g.bkb.pig.inbox.length = 12; }
    /** 🕊️ envoyer une lettre à un groupe : 'nouvelles', 'aide' ou 'paix' → {ok, err} */
    function sendLetter(g, gid, k) {
        fix(g); const grp = (g.groups || []).find(x => x.id === gid), P = g.bkb.pig;
        if (!on(g, 'pigeons')) return {ok: false, err: i18n('Les lettres par pigeon sont désactivées (réglages).')};
        if (!pigOk(g)) return {ok: false, err: i18n('Il faut un pigeonnier (à construire à l’atelier).')};
        if (!grp) return {ok: false, err: i18n('Groupe inconnu.')}; if (!LETTERS[k]) return {ok: false, err: i18n('Lettre inconnue.')};
        if (P.n < 1) return {ok: false, err: i18n('Plus de pigeon au pigeonnier : il faut attendre qu’ils reviennent (ou que les petits grandissent).')};
        if (P.out.some(x => x.g === gid)) return {ok: false, err: i18n('Un pigeon est déjà en route vers eux.')};
        const h = flightHours(g, grp), risk = 0.08 + (['tempete', 'orage'].includes(g.event?.k) ? 0.15 : 0) + (B.hostile(grp) ? 0.12 : 0) + (B.isNight(g.t) ? 0.05 : 0);
        P.n--; P.sent++; P.out.push({g: gid, k, t: g.t + h * 2 * 60 + rint(g, 0, 3) * 60, lost: rnd(g) < risk});
        push(g, i18n('🕊️ Un pigeon s’envole vers {name} ({what}) : la réponse dans {n} h environ.', {name: grp.name, what: lc(LETTERS[k][1]), n: h * 2}), 'info');
        return {ok: true};
    }
    function pigStep(g) {
        const P = g.bkb.pig;
        if (pigOk(g) && !P.init) { P.init = true; P.n = Math.max(P.n, 4); P.born = B.dayOf(g.t); push(g, i18n('🕊️ Quatre pigeons voyageurs s’installent au pigeonnier : on peut écrire aux groupes de la région (bouton ✨ en haut).'), 'histoire'); }
        P.out.filter(x => g.t >= x.t).forEach(x => {
            const grp = (g.groups || []).find(y => y.id === x.g); if (!grp) return;
            if (x.lost) { push(g, i18n('🕊️ Le pigeon envoyé à {name} n’est jamais revenu (un rapace, l’orage ?).', {name: grp.name}), 'alerte'); return; }
            P.n = Math.min(PIG_MAX, P.n + 1); let txt;
            if (x.k === 'nouvelles') { const nd = pickOne(g, (g.region?.nodes || []).filter(n => !n.seen)) || pickOne(g, g.region?.nodes || []); if (nd) nd.seen = true; B.repAdd(g, grp, 2);
                txt = nd ? `${i18n(pickOne(g, NEWS), {place: nd.name})} ${i18n('(Le lieu est marqué sur la carte de la région.)')}` : i18n('Rien de neuf par ici, merci d’avoir écrit.'); }
            else if (x.k === 'aide') {
                if (!B.hostile(grp) && grp.rep >= 10) { const r = pickOne(g, ['nourriture', 'eau', ...(B.resOk(g, 'medic') ? ['medic'] : [])]), n = r === 'medic' ? rint(g, 1, 2) : rint(g, 3, 6); deliver(g, r, n, grp.name, rint(g, 4, 10)); B.repAdd(g, grp, -2);
                    txt = i18n('Nous vous envoyons {what} par messager. Tenez bon.', {what: what(g, r, n)}); }
                else txt = i18n('Nous ne vous connaissons pas assez pour vous aider. Désolés.'); }
            else { B.repAdd(g, grp, B.hostile(grp) ? 8 : 4, 'votre lettre'); if (B.hostile(grp)) grp.calm = Math.max(grp.calm || 0, g.t + 1440); txt = i18n('Votre lettre nous a touchés. Restons en paix.'); }
            inbox(g, grp.name, txt); push(g, i18n('🕊️ Le pigeon revient de chez {name} avec une lettre : « {txt} »', {name: grp.name, txt}), 'histoire');
        });
        P.out = P.out.filter(x => g.t < x.t);
    }
    function pigDay(g) {
        const P = g.bkb.pig, day = B.dayOf(g.t); if (!pigOk(g)) return;
        if (P.n + P.out.length < PIG_MAX && day - P.born >= 3) { P.n++; P.born = day; push(g, i18n('🐣 Un jeune pigeon est prêt à voler : {n} au pigeonnier.', {n: P.n}), 'info'); }
        // une lettre qui arrive d'elle-même (des nouvelles, ou une demande d'aide : réponse dans l'onglet 🗺️ Région)
        const grp = pickOne(g, friends(g)); if (!grp || rnd(g) >= 0.3) return;
        if (rnd(g) < 0.5 && (g.asks || []).length < 2 && !(g.asks || []).some(a => a.g === grp.id)) {
            const r = pickOne(g, ['nourriture', 'eau', 'bois', 'tissu', ...(B.resOk(g, 'medic') ? ['medic'] : [])]), n = r === 'medic' ? rint(g, 1, 2) : rint(g, 3, 6);
            g.asks = g.asks || []; g.asks.push({id: 'k' + (g.nextId++), g: grp.id, r, n, until: g.t + 36 * 60});
            const txt = i18n('Pourriez-vous nous aider ? Il nous faudrait {what}. (Réponse dans l’onglet 🗺️ Région.)', {what: what(g, r, n)}); inbox(g, grp.name, txt); push(g, i18n('🕊️ Un pigeon de {name} se pose au pigeonnier : « {txt} »', {name: grp.name, txt}), 'alerte'); return;
        }
        const nd = pickOne(g, g.region?.nodes || []); if (!nd) return;
        const txt = i18n(pickOne(g, NEWS), {place: nd.name}); inbox(g, grp.name, txt); push(g, i18n('🕊️ Un pigeon de {name} se pose au pigeonnier : « {txt} »', {name: grp.name, txt}), 'info');
    }

    /* ═════════ 🏪 Le marché de la région : les prix ═════════ */
    /** pourquoi un prix bouge : [icône, mot] */
    const WHY = {hiver: ['❄️', 'l’hiver'], ete: ['☀️', 'l’été'], recolte: ['🍂', 'les récoltes'], printemps: ['🌸', 'le printemps'], penurie: ['📉', 'pénurie'], scen: ['📜', 'les temps sont durs'], ami: ['🤝', 'prix d’ami'], mefiant: ['😒', 'méfiance']};
    Object.values(WHY).forEach(l => { const fr = l[1]; Object.defineProperty(l, 1, {get: () => i18n(fr), enumerable: true}); });
    void [i18n('l’hiver'), i18n('l’été'), i18n('les récoltes'), i18n('le printemps'), i18n('pénurie'), i18n('les temps sont durs'), i18n('prix d’ami'), i18n('méfiance')];
    const SEASON_K = {hiver: {bois: 1.4, charbon: 1.4, nourriture: 1.15, tissu: 1.15}, ete: {eau: 1.3, plantes: 0.85}, automne: {nourriture: 0.8, plantes: 0.85, bois: 1.1}, printemps: {plantes: 0.8, eau: 0.9}};
    const SEASON_W = {hiver: 'hiver', ete: 'ete', automne: 'recolte', printemps: 'printemps'};
    const FOOD = ['nourriture'];
    /** le facteur de prix d'une ressource aujourd'hui, et pourquoi */
    function priceK(g, r) {
        let f = 1; const why = [], s = B.seasonOf(g), k = SEASON_K[s]?.[r];
        if (k) { f *= k; why.push(SEASON_W[s]); }
        const S = g.bkb.mkt.short; if (S && S.r === r && S.until >= B.dayOf(g.t)) { f *= 1.6; why.push('penurie'); }
        if ((['penurie', 'h1870', 'h1693'].includes(g.scen) && FOOD.includes(r)) || (g.scen === 'h1879' && ['bois', 'charbon'].includes(r)) || (g.scen === 'h1832' && r === 'medic')) { f *= 1.5; why.push('scen'); }
        return {f: clamp(f, 0.4, 2.5), why};
    }
    /** une fois par marché (chaque matin) : les prix et les offres suivent la saison, les pénuries et la réputation */
    function adjustMarket(g) {
        const m = g.market, K = g.bkb.mkt; if (!m || !m.d || K.d === m.d) return;
        K.d = m.d; const day = m.d, goods = Object.keys(m.price || {}).filter(r => B.resOk(g, r));
        if (K.short && K.short.until < day) K.short = null;
        if (!K.short && day > 1 && rnd(g) < 0.3 && goods.length) { const r = pickOne(g, goods); K.short = {r, until: day + rint(g, 1, 3)}; push(g, i18n('🏪 Pénurie de {res} dans la région : les prix montent pour quelques jours.', {res: resName(g, r)}), 'info'); }
        K.trend = {}; goods.forEach(r => { const p = priceK(g, r); if (p.f !== 1) K.trend[r] = {f: Math.round(p.f * 100) / 100, why: p.why}; m.price[r] = clamp(Math.round(m.price[r] * p.f * 100) / 100, 0.5, 2); });
        K.notes = {};
        (m.offers || []).forEach(o => {
            const a = priceK(g, o.give.r), b = priceK(g, o.want.r), grp = (g.groups || []).find(x => x.id === o.g), rk = grp ? (grp.rep >= 50 ? 0.85 : grp.rep < 0 ? 1.15 : 1) : 1;
            o.want.n = clamp(Math.round(o.want.n * a.f / b.f * rk), 1, 99);
            const why = [...new Set([...a.why, ...b.why, ...(rk < 1 ? ['ami'] : rk > 1 ? ['mefiant'] : [])])]; if (why.length) K.notes[o.id] = why.slice(0, 4);
        });
    }
    /** pour l'écran : les ressources dont le prix bouge → [{r, f, why: [[ico, mot]]}] */
    const marketTrend = g => Object.entries(fix(g).mkt.trend).map(([r, v]) => ({r, f: v.f, why: v.why.map(w => WHY[w])})).sort((a, b) => b.f - a.f);

    /* ═════════ 📜 Quatre scénarios historiques de plus ═════════ */
    const NEW_SCEN = {
        h1693: ['🌾', 'La grande famine de 1693-1694', 'Mars 1694 : après des étés froids et pourris, les récoltes ont manqué ; le pain coûte une fortune et les greniers sont vides. Plus d’un million de morts en France. Ni électricité ni radio : le crieur.',
            {date: [1694, 3, 1], era: 'ancien', city: 'Paris', region: 'en France', keys: [], season0: 0, famine: true, end: '🌾 Le blé de la nouvelle récolte lève bien : le pire de la famine est passé. Vous avez tenu !'}, 21],
        h1832: ['🦠', 'Le choléra de 1832', 'Avril 1832 : le choléra arrive à Paris et emporte des milliers de gens en quelques mois. On ne sait pas encore qu’il passe par l’eau souillée : ici, filtrer l’eau protège. Ni électricité ni radio.',
            {date: [1832, 4, 1], era: 'ancien', city: 'Paris', region: 'en Île-de-France', keys: ['paris', 'seine et oise', 'seine et marne', 'versailles', 'saint denis', 'sceaux', 'ile de france', '75', '77', '78', '91', '92', '93', '94', '95'], season0: 0, epi: true, end: '🌤️ L’épidémie recule enfin : on peut sortir de l’abri. Vous avez tenu !'}, 21],
        h1879: ['❄️', 'Le grand hiver de 1879-1880', 'Décembre 1879 : un froid terrible s’abat sur la France, la Seine gèle à Paris. Du bois et du charbon, beaucoup ; le gaz, pas l’électricité ; le télégraphe marche encore.',
            {date: [1879, 12, 1], era: 'e1870', city: 'Paris', region: 'en Île-de-France', keys: ['paris', 'seine et oise', 'seine et marne', 'versailles', 'saint denis', 'sceaux', 'ile de france', '75', '77', '78', '91', '92', '93', '94', '95'], season0: 3, winter: true, end: '🌤️ Le redoux arrive : vous avez passé le grand hiver de 1879 !'}, 21],
        h1930: ['🌊', 'La crue du Tarn, 1930', 'Mars 1930 : après des pluies diluviennes sur la neige fondue, le Tarn et la Garonne débordent ; Moissac et Montauban sont dévastés. La radio (TSF), l’électricité quand elle tient.',
            {date: [1930, 3, 1], era: 'e1940', city: 'Moissac', region: 'dans le Midi', keys: ['moissac', 'montauban', 'tarn', 'tarn et garonne', 'castres', 'albi', 'toulouse', 'garonne', 'agen', 'villemur', '82', '81', '31', '47'], season0: 0, flood: true, end: '🌤️ Le Tarn rentre dans son lit : la crue est passée. Vous avez tenu !'}, 14]};
    void [i18n('La grande famine de 1693-1694'), i18n('Le choléra de 1832'), i18n('Le grand hiver de 1879-1880'), i18n('La crue du Tarn, 1930'),
        i18n('Mars 1694 : après des étés froids et pourris, les récoltes ont manqué ; le pain coûte une fortune et les greniers sont vides. Plus d’un million de morts en France. Ni électricité ni radio : le crieur.'),
        i18n('Avril 1832 : le choléra arrive à Paris et emporte des milliers de gens en quelques mois. On ne sait pas encore qu’il passe par l’eau souillée : ici, filtrer l’eau protège. Ni électricité ni radio.'),
        i18n('Décembre 1879 : un froid terrible s’abat sur la France, la Seine gèle à Paris. Du bois et du charbon, beaucoup ; le gaz, pas l’électricité ; le télégraphe marche encore.'),
        i18n('Mars 1930 : après des pluies diluviennes sur la neige fondue, le Tarn et la Garonne débordent ; Moissac et Montauban sont dévastés. La radio (TSF), l’électricité quand elle tient.'),
        i18n('🌾 Le blé de la nouvelle récolte lève bien : le pire de la famine est passé. Vous avez tenu !'), i18n('🌤️ L’épidémie recule enfin : on peut sortir de l’abri. Vous avez tenu !'),
        i18n('🌤️ Le redoux arrive : vous avez passé le grand hiver de 1879 !'), i18n('🌤️ Le Tarn rentre dans son lit : la crue est passée. Vous avez tenu !'), i18n('dans le Midi')];
    /** ↗ Wikipédia (seulement des pages vérifiées) */
    const SRC = {h1693: 'https://fr.wikipedia.org/wiki/Grande_famine_de_1693-1694', h1930: 'https://fr.wikipedia.org/wiki/Crue_du_Tarn_en_1930'};
    const live = (o, k, fr) => Object.defineProperty(o, k, {get: () => i18n(fr), set: v => { fr = v; }, enumerable: true, configurable: true});
    Object.entries(NEW_SCEN).forEach(([k, [ico, name, desc, H, goal]]) => {
        if (B.SCENARIOS[k]) return;
        const a = [ico, name, desc]; live(a, 1, name); live(a, 2, desc); B.SCENARIOS[k] = a;
        const h = {...H}; live(h, 'end', H.end); live(h, 'region', H.region); B.HIST[k] = h; B.SCEN_GOAL[k] = goal;
        if (!B.ACH.some(x => x[0] === 'scen_' + k)) { const ach = ['scen_' + k, ico, '', '', false, g => g.scen === k && !!g.won];
            Object.defineProperty(ach, 2, {get: () => i18n('Gagné : {scen}', {scen: B.SCENARIOS[k][1]}), enumerable: true}); Object.defineProperty(ach, 3, {get: () => i18n('Tenir {n} jours dans le scénario « {scen} ».', {n: B.SCEN_GOAL[k], scen: B.SCENARIOS[k][1]}), enumerable: true}); B.ACH.push(ach); }
    });
    // les scénarios historiques rangés par date (le menu de la nouvelle partie suit cet ordre)
    Object.keys(B.HIST).sort((a, b) => B.HIST[a].date[0] - B.HIST[b].date[0]).forEach(k => { const v = B.SCENARIOS[k]; if (!v) return; delete B.SCENARIOS[k]; B.SCENARIOS[k] = v; });
    function scenStart(g) {
        const FOOD_ALL = ['nourriture', 'farine', 'ble'], places = g.city?.places || [];
        if (g.scen === 'h1693') { g.res.nourriture = Math.round(g.res.nourriture * 0.6); places.forEach(pl => FOOD_ALL.forEach(r => { if (pl.stock[r]) pl.stock[r] = Math.round(pl.stock[r] * 0.35); })); }
        if (g.scen === 'h1832') { g.res.medic += 1; g.res.plantes += 3; push(g, i18n('💧 En 1832, personne ne sait d’où vient le choléra (on le comprendra plus tard : l’eau souillée). Ici, boire de l’eau filtrée protège.'), 'info'); }
        if (g.scen === 'h1879') { g.res.bois += 20; g.res.charbon += 4; if (on(g, 'chaines')) g.res.vetements += 2; }
        if (g.scen === 'h1930') g.res.eausale += 20;
    }
    function scenDay(g) {
        // 🌾 1693 : les accapareurs vident les étals ; ce qui reste de vivres en ville fond chaque nuit
        if (g.scen === 'h1693') (g.city?.places || []).forEach(pl => ['nourriture', 'farine', 'ble'].forEach(r => { if (pl.stock[r] > 1) pl.stock[r] = Math.floor(pl.stock[r] * 0.75); }));
    }

    /* ═════════ 📅 Le défi du jour ═════════ */
    const DEFI_SCEN = ['classique', 'hiver', 'epidemie', 'inondation', 'penurie', 'invasion'];
    /** la graine d'une date (FNV-1a) : la même pour tous ce jour-là */
    function defiSeed(iso) { let h = 0x811c9dc5; for (const c of `lcnda-defi-${iso}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); } return (h >>> 1) || 1; }
    /** le défi d'un jour : {date, seed, scen, diff, size} (date : 'AAAA-MM-JJ', aujourd'hui par défaut) */
    function defiOf(iso = TODAY()) { const date = isoOk(iso) ? iso : TODAY(), seed = defiSeed(date); return {date, seed, scen: DEFI_SCEN[seed % DEFI_SCEN.length], diff: 'normal', size: 'moyenne'}; }
    /** le score d'une partie de défi : jours tenus, habitants en vie */
    const defiScore = g => ({days: Math.max(0, B.dayOf(g.t) - 1), pop: B.alive(g).length, tot: g.people.length});

    // les tables sans prototype : un fichier de partie piégé (« toString », « __proto__ ») ne trouve rien dedans
    [INCOMING, SEND, LETTERS, WHY, SEASON_K, SEASON_W, NEW_SCEN, SRC].forEach(o => Object.setPrototypeOf(o, null));

    /* ═════════ 🔌 L'inscription ═════════ */
    B.use({
        newGame(g, _B, opts = {}) {
            fix(g); const D = isoOk(opts.defi) ? opts.defi : '';
            if (D) { g.bkb.defi = D; g.bkb.cal0 = D; } else if (isoOk(opts.cal0)) g.bkb.cal0 = opts.cal0;
            scenStart(g);
            if (on(g, 'marche')) adjustMarket(g);
            if (D) push(g, i18n('📅 Défi du jour ({date}) : la même graine pour tous aujourd’hui. Tiens le plus longtemps possible !', {date: calStr(calDate(g))}), 'alerte');
            if (on(g, 'fetes')) { const f = feteOn(calDate(g)); if (f) { g.bkb.fete = {k: f[0], d: 1, done: false}; push(g, i18n('{ico} Aujourd’hui, {date} : {name} ! {desc} La fêter coûte {cost} et remonte le moral (bouton ✨ en haut).', {ico: f[1], date: calStr(calDate(g)), name: f[2], desc: f[3], cost: Object.entries(feteCost(g, f)).map(([r, n]) => what(g, r, n)).join(', ')}), 'alerte'); } }
        },
        step(g) {
            fix(g);
            if (on(g, 'marche')) adjustMarket(g);
            if (on(g, 'morse')) morseStep(g); else g.bkb.morse = null;
            if (on(g, 'pigeons')) pigStep(g);
        },
        day(g) {
            fix(g); scenDay(g); fetesDay(g);
            if (on(g, 'pigeons')) pigDay(g);
        }
    });
    B.plusB = {OPTS, FETES, FETE_MOOD, MORSE, INCOMING, SEND, LETTERS, PIG_MAX, WHY, NEW_SCEN, SRC, DEFI_SCEN, fix, yearOf, calDate, calStr, easter, feteOn, fetesNext, feteToday, feteCost, celebrate,
        encode, normCode, plain, morseOk, morseWhy, morseVia, decode, morseSend, pigOk, flightHours, sendLetter, priceK, adjustMarket, marketTrend, defiSeed, defiOf, defiScore, today: TODAY};
})();
