/* LCNDA — 🧾 « La mort vue par le fisc » : la ligne d'un mort dans la table des décès (avant 1825) ou des successions et absences
 *  (à partir de 1825) du bureau de l'enregistrement. Maquette validée : docs/design/la-mort-vue-par-le-fisc.html.
 *  1. Un bloc d'enquête (sorte « fisc », heritage-blocs-communs.js add()) : l'image de la ligne, ce qui est écrit, la référence, les pistes que
 *     ça ferme et celles que ça ouvre, la pièce numérotée. Une seule fenêtre ✎ à quatre onglets : La ligne · D'où vient la faute ? · La pièce ·
 *     Réglages, avec l'aperçu à côté ; chaque enregistrement « ↶ Annuler ».
 *  2. Un bloc de la fiche d'une personne (« 🧾 La mort vue par le fisc ») : les lignes écrites dans une enquête et montrées ici aussi, et
 *     celles qui ne tiennent qu'à la fiche.
 *  3. 🗃 Un dépouillement « Succession » → « 🧾 En faire une pièce » (fromDigest).
 *  4. 🗂 Les pièces de l'enquête (ses images, ses blocs fisc) ont un numéro : P1, P2… « P9 » écrit dans un texte devient un lien (mapRefs, textHtml :
 *     heritage-enquete-perso.js, app-enquetes.js) ; le rapport finit par la liste des pièces (listHtml).
 *  5. 🗑 Une piste fermée se lit aussi dans « Ce que j'ai écarté et pourquoi » (closedRows, appelé par heritage-blocs-enquetes-2b.js).
 *  Le cœur (les phrases, les pistes, l'origine de la faute, les numéros) n'a pas besoin de navigateur : require() dans tests/test-fisc-deces.js.
 *  « Néant » veut dire : rien de déclaré ni de taxé dans CE bureau. L'app ne dit jamais « il n'avait rien » : un testament, un contrat chez
 *  un notaire ou une terre dans un autre canton peuvent exister ; chaque piste fermée a son « sauf si » et son « ↩ Rouvrir ».
 *  Serveur : lib/fisc_deces.php. Rien ne part sur Internet. En consultation : lecture seule, rien d'une personne vivante ou confidentielle. */
(root => {
    'use strict';
    const doc = root.document || null;
    const I = () => root.LCNDA_I18N || (typeof module === 'object' && typeof require === 'function' ? require('./app-i18n.js') : null);
    const T = (s, v) => { const i = I(); return i ? i.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); }; // 🌐 app-i18n.js
    const plural = (n, one, many) => { const i = I(); return i?.plural ? i.plural(n, one, many) : `${n} ${n < 2 ? one : many}`; };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    /** la typographie, à l'écran et dans le rapport : « ? ! : ; » et les guillemets ne passent jamais seuls à la ligne. nt : un texte ; nb : du HTML (les mots seulement : ni les attributs, ni ce qui est tapé dans un champ) */
    const nt = s => String(s ?? '').replace(/ (?=[:;?!»])/g, '\u00a0').replace(/([«✓]|\p{Extended_Pictographic}\uFE0F?) /gu, '$1\u00a0');
    const nb = html => String(html).replace(/<textarea[\s\S]*?<\/textarea>|<[^>]*>|[^<]+/g, m => (m[0] === '<' ? m : nt(m)));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

    /* ═════════════════════ LE CŒUR : ce que la ligne dit, ce qu'elle ferme, ce qu'elle ouvre ═════════════════════ */
    const COLOR = '#055dff', CLOSE = ['succ', 'inv', 'test'], SHOW = ['img', 'ref', 'txt', 'nom', 'pis', 'sauf'];
    const TEXTS = ['arch', 'tab', 'bureau', 'cote', 'img', 'yrs', 'lu', 'cert', 'par', 'ddecl', 'num', 'val', 'mot', 'veuf', 'her', 'test', 'scel', 'tut', 'age', 'acte', 'liste', 'index', 'ptitre', 'dit', 'concl'];
    const all = (keys, v) => Object.fromEntries(keys.map(k => [k, v]));
    /** un bloc neuf : rien n'est dit, rien n'est fermé */
    const blank = () => ({st: '', ...all(TEXTS, ''), p: {id: 0, n: ''}, mid: 0, f: '', iw: 0, ih: 0, crop: null, ou: 'enq', coul: '', fer: 'seul', typ: 'lecture', show: all(SHOW, true), cl: all(CLOSE, true), re: {}, vid: 0, nid: 0, dig: 0, bin: false, xv: [], ind: {}});
    /** le bloc tel que l'app s'en sert (PHP rend un objet vide en []) */
    const norm = c => { const b = blank(), x = obj(c); return {...b, ...x, show: {...b.show, ...obj(x.show)}, cl: {...b.cl, ...obj(x.cl)}, re: {...obj(x.re)}, xv: arr(x.xv), ind: {...obj(x.ind)}, p: {...b.p, ...obj(x.p)}}; };

    /* les noms : ce qui est écrit comparé au nom de la fiche */
    const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^\p{L}\p{N}]+/gu, '');
    /** les façons justes d'écrire son nom : celui de la fiche, et chaque moitié de « MAZAUD dit LACOMBE » */
    const names = who => { const l = String(who?.last || '').trim(); return [...new Set([l, ...l.split(/\s+(?:dit|dite|alias|ou|vel)\s+|\s*[/(),]\s*/i)].map(plat).filter(Boolean))]; };
    /** le nom de famille dans ce qui est écrit : sans les prénoms de la personne (« Mazand Pierre » → « Mazand ») */
    function famOf(v, who) {
        const w = String(v ?? '').trim().split(/[\s,]+/).filter(Boolean); if (w.length < 2) return w.join('');
        const mine = names(who), given = new Set(String(who?.given || who?.first || '').split(/[\s,-]+/).map(plat).filter(Boolean));
        return w.find(x => mine.includes(plat(x)) && w.every(y => y === x || given.has(plat(y)))) || w.filter(x => !given.has(plat(x))).join(' ') || w[0];
    }
    /** 'nv' pas vu · 'ok' juste · 'ko' faute */
    const etat = (v, who) => { if (!plat(v)) return 'nv'; const mine = names(who); return !mine.length || mine.includes(plat(v)) || mine.includes(plat(famOf(v, who))) ? 'ok' : 'ko'; };
    const wrong = (c, who) => c.st !== 'abs' && etat(c.lu, who) === 'ko';

    /* les dates : ce que l'utilisateur a tapé reste tel quel, sauf si on sait l'écrire mieux */
    const yearIn = v => { const m = String(v ?? '').match(/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/); return m ? Number(m[1]) : 0; };
    /** {kind : 'd' un jour, 'm' un mois, 'y' une année, '' autre chose, y, m, t : les mots} */
    function dateOf(raw) {
        const s = String(raw ?? '').trim(); if (!s) return {kind: '', y: 0, m: 0, t: ''};
        const r = root.LCNDA_UI?.readDate?.(s), y = yearIn(s);
        if (!r?.ok || !Number.isFinite(r.k) || /^(vers|avant|après|entre)\s/.test(r.label)) return {kind: /^\d{4}$/.test(s) ? 'y' : '', y: Number(r?.y) || y, m: 0, t: s};
        const d = r.k % 100, m = Math.floor(r.k / 100) % 100, kind = d ? 'd' : m ? 'm' : 'y', i = I();
        const t = i && i.lang !== 'fr' && kind !== 'y' && !/\ban [IVX]+$/.test(r.label) ? i.fmtDate(new Date(Date.UTC(r.y, m - 1, d || 1, 12)), {...(d ? {day: 'numeric'} : {}), month: 'long', year: 'numeric', timeZone: 'UTC'}) : r.label;
        return {kind, y: r.y, m, t};
    }
    const dyOf = (c, who) => Number(who?.dy) || yearIn(who?.dt) || (c.st === 'abs' ? yearIn(c.yrs) : 0) || yearIn(c.cert) || yearIn(c.ddecl) || yearIn(c.yrs) || 0;
    /** l'année de la ligne (certificat, déclaration), sinon celle de la mort */
    const lineYear = (c, who) => yearIn(c.st === 'decl' ? c.ddecl : c.st === 'neant' ? c.cert : c.yrs) || dyOf(c, who);
    const table = (c, who) => c.tab || ((c.st === 'abs' && yearIn(c.yrs)) || dyOf(c, who)) >= 1825 ? c.tab || T('table des successions et absences') : T('table des décès');
    const G = who => (who?.gender === 'male' ? 0 : who?.gender === 'female' ? 1 : 2);
    /** la phrase au masculin, au féminin, ou quand on ne sait pas */
    const say = (who, m, f, u) => [m, f, u][G(who)];
    const firstOf = who => who?.first || who?.last || who?.n || T('cette personne');

    /** « Archives départementales, 3 Q 145, bureau de Villeneuve, table des décès, image 27 » */
    function ref(c, who) {
        const img = String(c.img || '').trim();
        return [c.arch || T('Archives départementales'), c.cote, c.bureau ? T('bureau de {b}', {b: c.bureau}) : '', table(c, who), img ? (/^\d+$/.test(img) ? T('image {num}', {num: img}) : img) : ''].filter(Boolean).join(', ');
    }
    /** ce qui est écrit au bout de la ligne, en phrases (sauf si l'utilisateur l'a réécrit) */
    function autoDit(c, who) {
        const p = firstOf(who);
        if (c.st === 'abs') return T('{p} n’est pas dans cette table.', {p});
        if (c.st === 'neant') {
            const d = dateOf(c.cert), par = c.par;
            const line = par && d.kind === 'd' ? T('En face de {p}, il écrit un certificat d’indigence donné par {par} le {d}, puis « néant ».', {p, par, d: d.t})
                : par && d.t ? T('En face de {p}, il écrit un certificat d’indigence donné par {par} ({d}), puis « néant ».', {p, par, d: d.t})
                : par ? T('En face de {p}, il écrit un certificat d’indigence donné par {par}, puis « néant ».', {p, par})
                : d.kind === 'd' ? T('En face de {p}, il écrit un certificat d’indigence du {d}, puis « néant ».', {p, d: d.t})
                : d.t ? T('En face de {p}, il écrit un certificat d’indigence ({d}), puis « néant ».', {p, d: d.t})
                : T('En face de {p}, il écrit « néant » : rien à réclamer.', {p});
            return `${T('Le bureau notait chaque mort pour savoir s’il y avait des droits à payer.')} ${line}`;
        }
        if (c.st !== 'decl') return '';
        const d = dateOf(c.ddecl), y = dyOf(c, who), x = [d.t, c.num ? T('n° {n}', {n: c.num}) : '', c.val].filter(Boolean).join(', ');
        const line = d.kind === 'd' && c.num && c.val ? T('En face de {p}, le bureau écrit une déclaration de succession : le {d}, n° {num}, pour {v}.', {p, d: d.t, num: c.num, v: c.val})
            : x ? T('En face de {p}, le bureau écrit une déclaration de succession : {x}.', {p, x}) : T('En face de {p}, le bureau écrit une déclaration de succession.', {p});
        return line + (c.val && y <= 1900 ? ` ${T('Avant 1901, les dettes n’étaient pas retirées : ce n’est pas ce que la famille a reçu.')}` : '');
    }
    const dit = (c, who) => c.dit || autoDit(c, who);
    /** ce qu'on en conclut : ce qui est sûr, pas plus */
    function autoConcl(c, who) {
        if (c.st === 'decl') return c.num ? T('Il y a bien une succession. Le registre des déclarations, au n° {num}, donne les héritiers et les biens.', {num: c.num}) : T('Il y a bien une succession. Le registre des déclarations donne les héritiers et les biens.');
        if (c.st === 'abs') return say(who, T('Ce n’est pas la preuve qu’il ne laissait rien : il faut chercher ailleurs.'), T('Ce n’est pas la preuve qu’elle ne laissait rien : il faut chercher ailleurs.'), T('Ce n’est pas la preuve qu’il n’y avait rien : il faut chercher ailleurs.'));
        if (c.st !== 'neant') return '';
        const pv = poor(c, who); if (pv?.score > 0) return pv.phrase;
        return `${say(who, T('Il ne laissait rien à déclarer dans ce bureau.'), T('Elle ne laissait rien à déclarer dans ce bureau.'), T('Il n’y avait rien à déclarer dans ce bureau.'))} ${closed(c).length === CLOSE.length ? T('Succession, inventaire et testament : sans doute rien à chercher, sauf preuve d’un bien ailleurs.') : T('Un bien ailleurs, un inventaire ou un testament restent possibles.')}`;
    }
    const concl = (c, who) => c.concl || autoConcl(c, who);

    /* ── les pistes ── */
    /** la même règle que fd_closed (lib/fisc_deces.php) */
    const isClosed = (c, k) => c.st === 'neant' && c.fer !== 'non' && (Number(obj(c.re)[k]) === 2 || (Number(obj(c.re)[k]) !== 1 && c.fer !== 'prop' && obj(c.cl)[k] !== false));
    const closed = c => CLOSE.filter(k => isClosed(c, k));
    /** 'off' fermée · 'ask' à toi de dire · 'todo' à faire */
    const stateOf = (c, k) => (isClosed(c, k) ? 'off' : c.st === 'neant' && c.fer === 'prop' && !Number(obj(c.re)[k]) ? 'ask' : 'todo');
    const word = c => c.mot || T('sans doute rien à chercher');
    /** les trois pistes que « néant » peut fermer : {k, t le nom, why la raison, but « sauf si »} */
    function closable(c, who) {
        const y = dyOf(c, who);
        const land = y > 1900 ? `${say(who, T('Sauf s’il habitait un autre canton.'), T('Sauf si elle habitait un autre canton.'), T('Sauf si le domicile était dans un autre canton.'))} ${T('Depuis 1901, tout se déclare au bureau du domicile.')}`
            : `${say(who, T('Sauf s’il avait une terre dans un autre canton.'), T('Sauf si elle avait une terre dans un autre canton.'), T('Sauf s’il y avait une terre dans un autre canton.'))} ${T('Avant 1901, une terre se déclarait au bureau de l’endroit où elle se trouvait.')}`;
        return [
            {k: 'succ', t: T('Déclaration de succession'), why: T('La table dit « néant » : aucun bien déclaré dans ce bureau.'), but: land},
            {k: 'inv', t: T('Inventaire après décès'), why: T('Un notaire coûtait cher : sans bien, la famille s’en passait presque toujours.'),
                but: `${say(who, T('Sauf s’il laissait des enfants mineurs ou des dettes.'), T('Sauf si elle laissait des enfants mineurs ou des dettes.'), T('Sauf s’il y avait des enfants mineurs ou des dettes.'))} ${T('Un petit inventaire a pu être fait.')}`},
            {k: 'test', t: T('Testament'), why: T('Rien à léguer : un testament est peu probable.'),
                but: `${say(who, T('Sauf s’il l’a écrit plus tôt, quand il avait encore un bien.'), T('Sauf si elle l’a écrit plus tôt, quand elle avait encore un bien.'), T('Sauf s’il a été écrit plus tôt, quand il y avait encore un bien.'))} ${y > 1865 ? T('Après 1865, c’est le répertoire général du même bureau qui le dit.') : T('La table des testaments du même bureau le dira vite.')}`},
        ];
    }
    // les recensements où chercher la famille après une mort (tous les cinq ans de 1836 à 1936, sauf 1916 ; 1872 au lieu de 1871)
    const CENSUS = [1836, 1841, 1846, 1851, 1856, 1861, 1866, 1872, 1876, 1881, 1886, 1891, 1896, 1901, 1906, 1911, 1921, 1926, 1931, 1936];

    /* ═════════ 🗓 après 1825 : les autres cases de la ligne ═════════ */
    const CASES = [['veuf', 'Le conjoint', 'Ex. veuve de Durand Antoine'], ['her', 'Les héritiers', 'Ex. ses 3 enfants'], ['test', 'Testament', 'Ex. testé le 2 juin 1829'], ['scel', 'Scellés', 'Ex. 6 mars 1831'], ['tut', 'Tuteur', 'Ex. Lacombe Jean'], ['age', 'Âge écrit', 'Ex. 58 ans']];
    const stored = k => { try { return obj(JSON.parse(root.localStorage?.getItem(k) || '{}')); } catch (_) { return {}; } };
    const bkey = c => plat(c?.bureau) || '_';
    /** le modèle de page d'un bureau : {order, off, own: [{n, p}], abr, mv: 'prop'|'seul'} ; rien de gardé pour lui : le modèle « _ » */
    function model(c, saved = stored('genealogie-fisc-cases')) {
        const b = obj(saved.b), x = obj(b[bkey(c)] || b._), keys = CASES.map(k => k[0]), order = arr(x.order).filter(k => keys.includes(k));
        return {order: [...new Set([...order, ...keys])], off: arr(x.off).filter(k => keys.includes(k)), own: arr(x.own).filter(o => o && String(o.n || '').trim()).slice(0, 20), abr: String(x.abr || ''), mv: x.mv === 'seul' ? 'seul' : 'prop'};
    }
    const after1825 = (c, who) => Math.max(lineYear(c, who), dyOf(c, who)) >= 1825 || CASES.some(([k]) => String(c[k] || '').trim()) || arr(c.xv).some(x => x.v);
    const NUMS = ['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
    const countIn = v => { const m = String(v ?? '').match(/\d+/); if (m) return Number(m[0]); const w = String(v ?? '').toLowerCase().split(/[^\p{L}]+/u); const i = NUMS.findIndex(n => w.includes(n)); return i >= 0 ? i + 1 : 0; };
    /** l'époux nommé dans « veuve de Durand Antoine » parmi ceux de la fiche */
    const spouseOf = (v, who) => { const w = String(v ?? '').split(/[^\p{L}-]+/u).map(plat).filter(Boolean), sp = arr(who?.sp); return sp.find(x => String(x.n).split(/\s+/).map(plat).filter(n => w.includes(n)).length > 1) || (sp.length === 1 ? sp[0] : null); };
    /** ce que chaque case cochée ouvre : [{k, t, d, evt?: {person_id, tag, date, label}, lire?}] dans l'ordre du modèle */
    function cases(c, who, m = model(c)) {
        if (!c.st || c.st === 'abs' || !after1825(c, who)) return [];
        const y = dyOf(c, who), dd = dateOf(who?.dt), mois = dd.kind === 'd' || dd.kind === 'm' ? dd.t.replace(/^\d{1,2}(er)?\s+/, '') : y ? String(y) : '', out = [], val = k => String(c[k] || '').trim();
        for (const k of m.order) {
            const v = val(k); if (!v || m.off.includes(k)) continue;
            if (k === 'veuf') {
                const s = spouseOf(v, who), widow = /^\s*veuve?\b|^\s*vve\b/i.test(v), male = s ? s.gender === 'male' : who?.gender === 'female', t = !widow ? T('Le conjoint : {v}', {v}) : male ? T('Son mari est mort avant elle') : T('Sa femme est morte avant lui');
                const n = s?.n || v.replace(/^\s*(veuve?|vve)\s+(de\s+|d’|d')?/i, ''), sy = Number(s?.dy) || 0;
                if (!widow) out.push({k, t, d: T('La case ne parle pas de veuvage : cette personne vivait sans doute encore. À vérifier.')});
                else if (sy && y && sy > y) out.push({k, t, d: T('La case dit veuvage, mais ta fiche fait mourir {n} en {a}. L’une des deux se trompe.', {n, a: String(sy)})});
                else out.push({k, t, d: sy ? T('{n} : décès en {a} dans ta fiche, le compte y est.', {n, a: String(sy)}) : mois ? T('{n} : décès avant {d}.', {n, d: mois}) : T('{n} : la date du décès est à chercher.', {n}), evt: s && !sy && mois ? {person_id: s.id, tag: 'DEAT', date: `avant ${mois}`, label: T('Décès avant {d} : {n}', {d: mois, n})} : null});
            } else if (k === 'her') {
                const n = countIn(v), kids = arr(who?.kids).filter(x => !x.by || !y || x.by <= y), alive = kids.filter(x => !(Number(x.dy) && y && x.dy < y)).length;
                const t = n ? plural(n, 'héritier en vie ou représenté', 'héritiers en vie ou représentés') : T('Les héritiers : {v}', {v});
                const d = !n ? T('Compare les noms avec ceux de ton arbre.') : !kids.length ? T('Ton arbre ne montre aucun enfant : ils sont à chercher.') : alive > n && !y ? T('Ton arbre en montre {a} : compare les noms.', {a: alive}) : alive > n ? T('Ton arbre en montre {a} : {m} décès à chercher avant {y}.', {a: alive, m: alive - n, y: String(y)}) : alive < n ? T('Ton arbre en montre {a} : il en manque.', {a: alive}) : T('Ton arbre en montre {a} : le compte y est.', {a: alive});
                out.push({k, t, d});
            } else if (k === 'test') out.push({k, t: T('Un testament : {v}', {v}), d: T('Il est chez un notaire. S’il n’est pas nommé ici, la table des testaments le nomme.')});
            else if (k === 'scel') out.push({k, t: T('Des scellés : {v}', {v}), d: T('Justice de paix (série U). Le juge a fermé la maison : le procès-verbal dit souvent qui y vivait.')});
            else if (k === 'tut') out.push({k, t: T('Un tuteur : {v}', {v}), d: y ? T('Un des héritiers est sans doute mineur : naissance après {a}. Le conseil de famille nomme souvent les oncles (justice de paix).', {a: String(y - 21)}) : T('Un des héritiers est sans doute mineur. Le conseil de famille nomme souvent les oncles (justice de paix).'), lire: 'conseil'});
            else if (k === 'age') { const n = countIn(v); if (n && n < 130 && y) out.push({k, t: T('Naissance vers {a}', {a: String(y - n)}), d: T('D’après l’âge écrit sur la ligne. C’est approché : vérifie avec l’acte de naissance.'), evt: who?.id && !Number(who.by) ? {person_id: who.id, tag: 'BIRT', date: `vers ${y - n}`, label: T('Naissance vers {a}', {a: String(y - n)})} : null}); }
        }
        for (const x of arr(c.xv)) if (x.v) out.push({k: 'x', t: `${x.n} : ${x.v}`, d: x.p || T('Ta case : à toi de voir où la suivre.')});
        return out;
    }

    /* ═════════ 🪙 « néant » ne veut pas dire pauvre ═════════ */
    const IND = [['don', 'Une donation à ses enfants', ''], ['autre', 'Une terre dans un autre canton', 'succ'], ['test', 'Son nom dans la table des testaments', 'test'], ['vend', 'Une vente dans les dix dernières années', ''], ['fem', 'Sa veuve laisse une maison, plus tard', 'inv']];
    /** les réglages : {off: [clés], poids: {}, annees: 10, mot: '', rouvre: true, own: [{id, n, w, piste}]} */
    function indSettings(saved = stored('genealogie-fisc-neant')) {
        const x = obj(saved);
        return {off: arr(x.off), poids: obj(x.poids), annees: Math.max(1, Math.min(60, Number(x.annees) || 10)), mot: String(x.mot || '').slice(0, 60), rouvre: x.rouvre !== false, own: arr(x.own).filter(o => o && /^u_[a-z0-9]{1,20}$/.test(o.id) && String(o.n || '').trim()).slice(0, 20)};
    }
    const indLabel = (k, who, R) => k === 'vend' ? (R.annees === 10 ? T('Une vente dans les dix dernières années') : T('Une vente dans les {n} dernières années', {n: R.annees}))
        : k === 'fem' ? say(who, T('Sa veuve laisse une maison, plus tard'), T('Son veuf laisse une maison, plus tard'), T('L’autre époux laisse une maison, plus tard')) : T(IND.find(x => x[0] === k)?.[1] || k);
    /** null si la ligne ne dit pas « néant » ; sinon {n, score, t, d, list, reopen, phrase} */
    function poor(c, who, R = indSettings()) {
        if (c.st !== 'neant') return null;
        const ind = obj(c.ind), on = k => ind[k] && ind[k] !== '0', an = yearIn(ind.don), y = lineYear(c, who), mot = R.mot || T('pauvre');
        const list = [], reopen = new Set(); let score = 0;
        const put = (k, t, d, w, piste) => { list.push({k, t, d}); score += w; if (piste) reopen.add(piste); };
        for (const [k, , piste] of IND) { if (R.off.includes(k) || !on(k)) continue; const w = Number(R.poids[k] ?? 1);
            if (k === 'don') put(k, an ? T('Tout était donné depuis {a}', {a: String(an)}) : T('Des biens donnés de son vivant'), `${an && y > an ? `${plural(y - an, 'an avant le décès.', 'ans avant le décès.')} ` : ''}${T('L’acte de donation nomme les enfants, les terres, et souvent chez qui la personne vivait.')}`, w, piste);
            else if (k === 'autre') put(k, T('Une terre déclarée ailleurs'), T('Avant 1901, elle se déclarait souvent au bureau de l’endroit où elle se trouvait. Ouvre la table de l’autre bureau.'), w, piste);
            else if (k === 'test') put(k, T('Il y a un testament'), T('« Néant » parle des biens, pas du testament. Il est chez le notaire nommé dans la table.'), w, piste);
            else if (k === 'vend') put(k, T('Où est passé l’argent ?'), T('La table des vendeurs donne l’acheteur et la date. Regarde les dots et les dettes de ces années-là.'), w, piste);
            else put(k, say(who, T('La maison venait d’elle'), T('La maison venait de lui'), T('La maison venait de l’autre époux')), T('Les biens étaient sans doute à l’autre époux, par ses parents ou sa dot. Relis leur contrat de mariage.'), w, piste);
        }
        for (const o of R.own) if (on(o.id)) put(o.id, o.n, T('Ton indice.'), Number(o.w ?? 1), ['succ', 'inv', 'test'].includes(o.piste) ? o.piste : '');
        const said = {don: an ? T('les biens avaient été donnés en {a}', {a: String(an)}) : T('des biens avaient été donnés'), autre: T('il y avait une terre dans un autre canton'), test: T('il y a un testament'), vend: T('une terre avait été vendue peu avant'), fem: T('la maison était à l’autre époux')};
        const nom = who?.n || T('cette personne'), extra = list.map(x => said[x.k] || x.t), yy = y ? String(y) : '?';
        const phrase = extra.length ? T('Au bureau de {b}, rien n’est à déclarer pour {n} en {y} ; {x}.', {b: c.bureau || '?', n: nom, y: yy, x: extra.join(', ')}) : T('Au bureau de {b}, rien n’est à déclarer pour {n} en {y}, et aucun autre acte ne montre un bien.', {b: c.bureau || '?', n: nom, y: yy});
        return {n: list.length, score, list, reopen: [...reopen], phrase,
            t: score > 0 ? say(who, T('Il n’était pas forcément « {m} »', {m: mot}), T('Elle n’était pas forcément « {m} »', {m: mot}), T('Ce n’était pas forcément « {m} »', {m: mot})) : T('Rien ne dit le contraire'),
            d: score > 0 ? plural(list.length, 'indice contre l’idée qu’il n’y avait rien.', 'indices contre l’idée qu’il n’y avait rien.') : say(who, T('Il ne laissait sans doute rien.'), T('Elle ne laissait sans doute rien.'), T('Sans doute rien à laisser.'))};
    }

    /** les quatre pistes que la ligne ouvre, puis celles des autres cases : [{t, d}] */
    function opened(c, who) {
        const more = cases(c, who), said = more.some(x => x.k === 'test'); // la ligne nomme déjà le testament : « s'il y en a un » n'a plus de sens
        return [...(tooSoon(c, who) ? [{t: T('Déclarée avant la mort ?'), d: T('Une des deux dates est mal lue.')}] : []), ...openedBase(c, who).filter(x => !(said && x.k === 'test')), ...more];
    }
    /** une déclaration datée d'avant la mort écrite sur la fiche (une date sûre, pas « vers » ni « avant ») */
    function tooSoon(c, who) {
        if (c.st !== 'decl') return false;
        const a = dateOf(c.ddecl), b = dateOf(who?.dt); if (!a.kind || !b.kind) return false;
        return a.y !== b.y ? a.y < b.y : a.m > 0 && b.m > 0 && a.m < b.m;
    }
    function openedBase(c, who) {
        const y = dyOf(c, who), sp = arr(who?.sp);
        if (c.st === 'neant') {
            const cen = y ? CENSUS.find(x => x > y) || 0 : 0, alone = sp.length > 0 && y > 0 && sp.every(s => Number(s.dy) > 0 && Number(s.dy) < y); // tous morts avant : il ne reste que les enfants
            const left = say(who, T('S’il en laissait :'), T('Si elle en laissait :'), T('S’il y en avait :'));
            const where = !cen ? T('cherche-les dans les recensements. Chez qui vivent-ils ?') : y < 1836 ? T('recensement de 1836, ou plus tôt si la commune en garde un. Chez qui vivent-ils ?') : T('recensement de {y}. Chez qui vivent-ils ?', {y: String(cen)});
            const s = sp.find(x => Number(x.dy) > y) || sp.find(x => Number(x.dy)) || null, sy = Number(s?.dy) || 0;
            const both = s ? [T('{n} est mort en {y} : cherche aussi sa ligne.', {n: s.n, y: String(sy)}), T('{n} est morte en {y} : cherche aussi sa ligne.', {n: s.n, y: String(sy)}), T('{n}, décès en {y} : cherche aussi sa ligne.', {n: s.n, y: String(sy)})][G(s)]
                : say(who, T('Si elle est morte après lui, elle a pu laisser quelque chose.'), T('S’il est mort après elle, il a pu laisser quelque chose.'), T('Si l’autre époux est mort après, il a pu laisser quelque chose.'));
            return [
                {t: T('Les secours aux pauvres'), d: T('Bureau de bienfaisance : archives de la commune (série Q) ou Archives départementales (série X). Des listes avec l’âge et la famille.')},
                {t: alone ? T('Ses enfants') : say(who, T('Sa veuve et ses enfants'), T('Son veuf et ses enfants'), T('L’autre époux et leurs enfants')), d: `${left} ${where}`},
                {t: T('La tutelle des enfants'), d: T('Justice de paix (série U) : s’ils étaient mineurs, le conseil de famille nomme des oncles et des proches.')},
                {t: say(who, T('Sa femme, au même bureau'), T('Son mari, au même bureau'), T('L’autre époux, au même bureau')), d: both + (y < 1825 && (!sy || sy >= 1825) ? ` ${T('À partir de 1825, cherche dans les « successions et absences ».')}` : '')},
            ];
        }
        if (c.st === 'decl') {
            const d = dateOf(c.ddecl), n = c.num, rest = T('Les héritiers, leur métier, leur adresse et les biens un par un. À lire en premier.');
            return [
                {t: T('Le registre des déclarations'), d: n && d.kind === 'd' ? T('Au n° {num}, le {d} : les héritiers, leur métier, leur adresse et les biens un par un. À lire en premier.', {num: n, d: d.t}) : n ? `${T('Cherche le n° {num}.', {num: n})} ${rest}` : d.t ? `${T('Cherche la date : {d}.', {d: d.t})} ${rest}` : rest},
                {t: T('Inventaire après décès'), d: T('S’il existe, la déclaration le cite souvent, avec le notaire et la date.')},
                {k: 'test', t: T('Testament'), d: T('S’il y en a un, la déclaration le dit.')},
                {t: T('Ses biens'), d: say(who, T('Une maison ou une terre : le cadastre dit où, et qui l’a eue après lui.'), T('Une maison ou une terre : le cadastre dit où, et qui l’a eue après elle.'), T('Une maison ou une terre : le cadastre dit où, et qui l’a eue ensuite.'))},
            ];
        }
        if (c.st !== 'abs') return [];
        return [
            {t: T('Les années d’après'), d: T('Le bureau recopiait les morts quand la liste arrivait : parfois des mois plus tard.')},
            {t: T('Une autre écriture du nom'), d: T('Certaines tables suivent la première lettre, d’autres les dates : lis toute la page.')},
            {t: T('Le bureau d’à côté'), d: T('Chaque bureau couvrait un ou plusieurs cantons, et les limites ont changé.')},
            y >= 1825 ? {t: T('Le bureau de ses terres'), d: y > 1900 ? T('Depuis 1901, tout se déclare au bureau du domicile : vérifie sa dernière adresse.') : T('Avant 1901, une terre se déclarait aussi là où elle se trouvait : cherche dans ce bureau-là.')}
                : {t: T('L’autre table'), d: T('Avant 1825, un même bureau tenait souvent deux tables : les décès, et les successions payées.')},
        ];
    }
    /** {off, ask, todo} : combien de pistes fermées, à décider, ouvertes */
    function counts(c, who) {
        const s = c.st === 'neant' ? CLOSE.map(k => stateOf(c, k)) : [];
        return {off: s.filter(x => x === 'off').length, ask: s.filter(x => x === 'ask').length, todo: s.filter(x => x === 'todo').length + opened(c, who).length};
    }

    /* ── d'où vient la faute ? ── */
    /** les quatre fois où son nom a été écrit : {k, i, t le papier, d la date, w qui, v ce qu'on lit, e juste / faute / pas vu} */
    function steps(c, who) {
        const dd = dateOf(who?.dt), y = dyOf(c, who), ly = lineYear(c, who); let when = '';
        if (dd.m && y >= 1799) { // la mairie envoyait sa liste au début du trimestre suivant : janvier, avril, juillet, octobre (loi du 22 frimaire an VII)
            const q = Math.floor((dd.m - 1) / 3) * 3 + 4, i = I(), at = new Date(Date.UTC(dd.y + (q > 12 ? 1 : 0), (q - 1) % 12, 1, 12));
            try { when = i?.fmtDate ? i.fmtDate(at, {month: 'long', year: 'numeric', timeZone: 'UTC'}) : `${q > 12 ? 1 : q}/${at.getUTCFullYear()}`; } catch (_) { when = String(at.getUTCFullYear()); }
        }
        return [
            {k: 'acte', i: '📜', t: T('L’acte de décès'), d: dd.t || (y ? String(y) : ''), w: T('écrit par la mairie'), kind: dd.kind || (y ? 'y' : '')},
            {k: 'liste', i: '✉️', t: T('La liste envoyée au bureau'), d: when, w: T('la mairie, tous les trois mois'), kind: when ? 'm' : ''},
            {k: 'lu', i: '🧾', t: T('La table du bureau'), d: ly ? String(ly) : '', w: T('recopiée par un commis'), kind: ly ? 'y' : ''},
            {k: 'index', i: '🌐', t: T('L’index en ligne'), d: T('aujourd’hui'), w: T('lu par quelqu’un d’autre'), kind: ''},
        ].map(s => { const v = s.k === 'lu' && c.st === 'abs' ? '' : c[s.k]; return {...s, v, e: etat(v, who)}; });
    }
    /** {E les étapes, f la première faute (-1 : aucune), dit la phrase} */
    function fault(c, who, E = steps(c, who)) { // E : d'autres étapes (naissance, mariage : heritage-greffes.js) ; faute : [avec la date, sans], pasvu : la phrase
        const f = E.findIndex(s => s.e === 'ko');
        if (f < 0) return {E, f, dit: E.some(s => s.e === 'ok') ? T('Aucune faute : le nom est juste partout où tu l’as lu.') : T('Écris ce que tu lis à chaque étape : l’app dira où la faute commence.')};
        let j = f - 1; while (j >= 0 && E[j].e === 'nv') j--;
        const av = E.slice(j + 1, f), s = E[f], mot = famOf(s.v, who), out = [];
        if (s.faute) out.push(s.d ? T(s.faute[0], {mot, d: s.d}) : T(s.faute[1], {mot}));
        else if (s.k === 'index') { out.push(T('La faute « {mot} » n’est que dans l’index en ligne.', {mot})); if (E.slice(0, 3).some(x => x.e === 'ok')) out.push(T('Les papiers d’époque que tu as lus sont justes.')); }
        else if (s.k === 'acte') out.push(s.kind === 'd' ? T('La faute « {mot} » est déjà dans l’acte de décès, le {d}.', {mot, d: s.d}) : s.d ? T('La faute « {mot} » est déjà dans l’acte de décès ({d}).', {mot, d: s.d}) : T('La faute « {mot} » est déjà dans l’acte de décès.', {mot}));
        else if (s.k === 'liste') out.push(s.d ? T('La faute « {mot} » est déjà dans la liste envoyée au bureau, en {d}.', {mot, d: s.d}) : T('La faute « {mot} » est déjà dans la liste envoyée au bureau.', {mot}));
        else out.push(s.d ? T('La faute « {mot} » est déjà dans la table du bureau, en {d}.', {mot, d: s.d}) : T('La faute « {mot} » est déjà dans la table du bureau.', {mot}));
        if (av.length === 1 && av[0].pasvu) out.push(T(av[0].pasvu));
        else if (av.length === 1) out.push({acte: T('Elle a pu naître juste avant : l’acte de décès n’a pas été vu.'), liste: T('Elle a pu naître juste avant : la liste envoyée au bureau n’a pas été vue.'), lu: T('Elle a pu naître juste avant : la table du bureau n’a pas été vue.')}[av[0].k]);
        else if (av.length) out.push(T('Elle a pu naître avant : {n} étapes n’ont pas été vues.', {n: av.length}));
        if (f < 3 && E[3].e === 'ko') out.push(E.slice(0, 3).some(x => x.e === 'ko' && plat(famOf(x.v, who)) === plat(famOf(E[3].v, who))) ? T('L’index d’aujourd’hui n’a rien inventé : il a recopié.') : T('L’index d’aujourd’hui a encore changé le nom : « {mot} ».', {mot: famOf(E[3].v, who)}));
        return {E, f, dit: out.filter(Boolean).join(' ')};
    }
    const typWord = c => (c.typ === 'autre' ? T('autre nom porté') : T('mauvaise lecture'));
    /** la note gardée avec la variante : « table des décès, 1824 » */
    const varNote = (c, who) => { const y = lineYear(c, who); return y ? `${table(c, who)}, ${y}` : table(c, who); };
    /** les écritures fautives de son nom (table, index, acte, liste), une fois chacune : [{k, w}] */
    function badWords(c, who) {
        const seen = new Set();
        return ['lu', 'index', 'acte', 'liste'].filter(k => !(k === 'lu' && c.st === 'abs') && etat(c[k], who) === 'ko').map(k => ({k, w: famOf(c[k], who)})).filter(x => { const p = plat(x.w); return p && !seen.has(p) && seen.add(p); });
    }
    /** d'où vient cette écriture : « table des décès, 1824 », « index en ligne »… */
    const noteOf = (k, c, who) => { const y = dyOf(c, who); return k === 'lu' ? varNote(c, who) : k === 'index' ? T('index en ligne') : [k === 'acte' ? T('acte de décès') : T('liste envoyée au bureau'), y || ''].filter(Boolean).join(', '); };

    /* ── le numéro des pièces ── */
    const numLabel = (st, n) => (!Number(n) ? '' : st === 'L' ? T('Pièce {num}', {num: String(n), ctx: 'enquête'}) : st === 'N' ? T('n° {n}', {n: String(n)}) : `P${n}`);
    const numOf = (P, k) => Number(arr(P?.list).find(x => x.k === k)?.n) || 0;
    /** le numéro qu'aura la prochaine pièce : un numéro déjà donné ne sert pas deux fois */
    const nextNum = P => (Number(P?.fix ?? 1) ? Math.max(0, ...arr(P?.list).map(x => Number(x.n) || 0), ...Object.values(obj(P?.nums)).map(n => Number(n) || 0)) : arr(P?.list).length) + 1;
    /** « P9 », « pièce 9 », « pièce n° 9 » dans un texte, seulement si cette pièce existe : [{at, len, n, s}] */
    const REF_RE = /(?<![\p{L}\p{N}/.,°-])(?:P\.? ?|[Pp]i[eè]ces? (?:n[°o] ?)?)(\d{1,3})(?![\p{L}\p{N}°/]|[.,-]\d)/gu;
    const pieceRefs = (text, P) => { const have = new Set(arr(P?.list).map(x => Number(x.n))); return [...String(text ?? '').matchAll(REF_RE)].filter(m => have.has(Number(m[1]))).map(m => ({at: m.index, len: m[0].length, n: Number(m[1]), s: m[0]})); };
    /** « P9 » dans un texte : un lien vers la pièce (P.on : cette enquête se sert des numéros) ; fn(m) rend ce qui le remplace */
    const mapRefs = (text, P, fn) => { const s = String(text ?? ''); if (!Number(P?.on)) return s; let out = '', at = 0; pieceRefs(s, P).forEach(m => { out += s.slice(at, m.at) + fn(m); at = m.at + m.len; }); return out + s.slice(at); };
    const refHtml = (m, plain) => (plain ? `<a class="enq-piece" href="#piece-${m.n}">${esc(m.s)}</a>` : `<button type="button" class="enq-piece" data-enq-piece="${m.n}" title="${esc(T('Voir la pièce'))}">${esc(m.s)}</button>`);
    /** un texte simple (conclusion, note d'une piste) sans danger dans la page, avec ses « P9 » cliquables */
    const textHtml = (text, P, plain = false) => { const ph = [], s = mapRefs(text, P, m => `\u0002${ph.push(refHtml(m, plain)) - 1}\u0003`); return esc(s).replace(/\u0002(\d+)\u0003/g, (m, i) => ph[Number(i)] || ''); };
    /** le numéro d'une image de l'enquête : « P3 » ('' quand les numéros ne servent pas) */
    const mediaNum = (P, id) => (Number(P?.on) ? numLabel(P.st, numOf(P, `m:${Number(id)}`)) : '');
    const mediaBadge = (P, id) => { const n = mediaNum(P, id); return n ? `<span class="fisc-num is-mini">${esc(n)}</span> ` : ''; };
    /** blanc ou noir sur cette couleur */
    const ink = hex => { const n = parseInt(String(hex || COLOR).slice(1), 16) || 0, f = v => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) > .36 ? '#111111' : '#ffffff'; };
    const color = c => (/^#[0-9a-f]{6}$/i.test(String(c.coul || '')) ? c.coul : COLOR);

    /** 🗃 un dépouillement « Succession » → une ligne : ce qu'on a trouvé dit déjà le bout de la ligne */
    function fromRow(r) {
        const txt = `${r?.found || ''} ${r?.notes || ''}`, m = arr(r?.media).find(x => String(x.media_type || 'image') === 'image' || /\.(jpe?g|png|webp|gif|avif)$/i.test(String(x.filename || '')));
        const st = /n[ée]ant|indigen/i.test(txt) ? 'neant' : /\b(?:pas|rien|absent|aucune?)\b/i.test(txt) && !/\bd[ée]clar[ée]/i.test(txt) ? 'abs' : /d[ée]clar|\bfrancs?\b|h[ée]ritier/i.test(txt) ? 'decl' : '';
        return {...blank(), st, arch: String(r?.archive_service || '').slice(0, 120), cote: String(r?.archive_reference || '').slice(0, 120), img: String(r?.page_number || arr(r?.pages)[0]?.number || '').slice(0, 60), num: st === 'decl' ? String(r?.act_number || '').slice(0, 40) : '', yrs: String(r?.year_text || '').slice(0, 40),
            mid: Number(m?.id) || 0, f: String(m?.filename || ''), dig: Number(r?.id) || 0};
    }
    const core = {CASES, IND, model, after1825, cases, spouseOf, countIn, indSettings, indLabel, poor, COLOR, CLOSE, SHOW, TEXTS, blank, norm, plat, names, famOf, etat, wrong, yearIn, dateOf, dyOf, lineYear, table, ref, autoDit, dit, autoConcl, concl, isClosed, closed, stateOf, word, closable, opened, counts, steps, fault, typWord, varNote, badWords, noteOf, numLabel, numOf, nextNum, pieceRefs, mapRefs, refHtml, textHtml, mediaNum, mediaBadge, ink, color, fromRow};
    if (typeof module === 'object' && module.exports) module.exports = core;
    if (!doc) return;

    /* ═════════════════════ L'ÉCRAN ═════════════════════ */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI || {}, P = () => root.LCNDA_PICKER || {};
    const res = r => (r && r.result !== undefined ? r.result : r);
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q}).then(res);
    const postA = (action, body = {}) => A().api(action, {}, {method: 'POST', body}).then(res);
    const post = (op, body = {}) => postA('enquetes_plus', {op, ...body});
    const kiosk = () => doc.body?.classList.contains('is-kiosk') || !!root.LCNDA_GUEST;
    const toast = (m, t) => A().toast?.(m, t);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const btn = (attrs, html, cls = 'button small secondary') => `<button type="button" class="${cls}" ${attrs}>${html}</button>`;
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(nt(text))}</span></p>`;
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const cap = s => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
    const TITLE = () => T('La mort vue par le fisc');
    const keep = (k, v) => { try { root.localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const grf = (action, body) => A().api(action, {}, {method: 'POST', body}).then(res);
    /** écrire un événement proposé par une case (lib/ranger_dest.php), avec ↶ */
    async function writeEvt(evt, source, quiet = false) {
        const body = {items: [{dest: 'evt', person_id: evt.person_id, event: {tag: evt.tag, date: evt.date}}], source};
        let r = await grf('grf_do', body); const back = async () => { await grf('grf_undo', {rid: r.rid}); await ext.refreshView?.(); }, again = async () => { r = await grf('grf_do', body); await ext.refreshView?.(); };
        await ext.refreshView?.(); if (!quiet) undoToast(r.already ? T('« {t} » : déjà rangé.', {t: evt.label}) : T('« {t} » est écrit dans son arbre.', {t: evt.label}), {undo: back, redo: again});
        return {undo: back, redo: again};
    }

    /* ── la personne de la ligne : gardée d'un dessin à l'autre, relue une fois à chaque page (pas de « Chargement… » à chaque clic) ── */
    const WHO = new Map(), OLD = new Set(), busy = new Map();
    function loadWho(pid) {
        pid = Number(pid) || 0; if (!pid) return Promise.resolve(null);
        if (!busy.has(pid)) busy.set(pid, get('fisc', {pid}).then(r => r?.who || null, () => null).then(w => { WHO.set(pid, w); OLD.delete(pid); busy.delete(pid); return w; }));
        return busy.get(pid);
    }
    const whoNow = pid => (WHO.has(Number(pid)) && !OLD.has(Number(pid)) ? Promise.resolve(WHO.get(Number(pid))) : loadWho(pid));
    /** la personne de la ligne ; plain : dans un rapport (l'enquête imprimée n'est pas toujours celle qui est ouverte) */
    const pidOf = (c, H, plain) => Number(c.p?.id) || Number(plain && H?.rpt?.() ? H.rpt().inv.person_id : obj(H?.ctx?.()).personId) || 0;
    const kindFisc = c => !!c && c.kind === 'fisc';

    /** cette écriture déjà rangée dans ses variantes de nom ; mine : rangée par ce bloc (il peut la retirer) */
    const varOf = (w, who) => arr(who?.vars).find(v => plat(v.last) === plat(w)) || null;
    const mineOf = (x, c, who) => { const v = varOf(x.w, who); return v && (Number(v.id) === Number(c.vid) || (v.s && v.s === noteOf(x.k, c, who))) ? v : null; };

    /* ── ce qui se dessine ── */
    const style = c => `--fdc:${color(c)};--fdi:${ink(color(c))}`;
    const badge = (c, num) => (num && c.st !== 'abs' && c.st ? `<span class="fisc-num" style="${style(c)}">${esc(num)}</span>` : '');
    /** la ligne découpée dans l'image (sinon l'image entière) */
    function lineImg(c) {
        const label = T('La ligne dans le registre');
        return c.crop && ext.blocsCommuns4?.cropSvg ? ext.blocsCommuns4.cropSvg({f: c.f, iw: c.iw, ih: c.ih}, c.crop, label) : `<img src="${esc(mediaSrc(c.f))}" alt="${esc(label)}" loading="lazy">`;
    }
    const countText = n => `<b>${n.off ? esc(plural(n.off, 'piste fermée', 'pistes fermées')) : esc(T('Aucune piste fermée'))}</b>${n.ask ? `, ${esc(plural(n.ask, 'piste à décider', 'pistes à décider'))}` : ''}, ${esc(plural(n.todo, 'piste ouverte', 'pistes ouvertes'))}`;
    /** les pistes : à gauche ce que ça ferme, à droite ce que ça ouvre ; o : {ro, inv : dans une enquête, items : les pistes déjà au journal, add} */
    function leadsHtml(c, who, o) {
        const n = c.st === 'neant';
        const lead = (x, st, more = '') => `<li class="fisc-lead is-${st}"><p class="fisc-lead-h"><b>${esc(x.t)}</b> <span class="fisc-st is-${st}">${esc(st === 'off' ? word(c) : st === 'ask' ? T('à toi de dire') : T('à faire'))}</span></p><p>${esc(x.why || x.d)}</p>${more}</li>`;
        const acts = (k, st) => { if (o.ro) return ''; const fe = btn(`data-fd-fe="${k}"`, esc(T('Fermer', {ctx: 'piste'}))); return st === 'off' ? btn(`data-fd-re="${k}"`, `↩ ${esc(T('Rouvrir'))}`) : st === 'ask' ? fe + btn(`data-fd-ga="${k}"`, esc(T('Garder ouverte'))) : c.fer === 'non' ? '' : fe; };
        const left = n ? `<ul class="fisc-leads">${closable(c, who).map(x => { const st = stateOf(c, x.k), a = acts(x.k, st); return lead(x, st, `${c.show.sauf ? `<p class="fisc-but">${esc(x.but)}</p>` : ''}${a ? `<p class="fisc-acts">${a}</p>` : ''}`); }).join('')}</ul>
                <p class="fisc-note">${esc(T('« Néant » veut dire : rien de déclaré ni de taxé dans ce bureau. Un testament ou un contrat chez un notaire peut exister quand même.'))}</p>
                ${c.fer === 'non' ? `<p class="fisc-pc">${esc(T('Réglage « Ne jamais fermer » : tout reste à faire.'))}</p>` : o.inv ? `<p class="fisc-pc">${esc(T('Une piste fermée va dans « 🗑 Ce que j’ai écarté et pourquoi », avec sa raison et le numéro de la pièce.'))}</p>` : ''}`
            : `<p class="fisc-note">${esc(c.st === 'decl' ? T('Au contraire : les pistes « Succession », « Inventaire après décès » et « Testament » passent en tête.')
                : !o.inv ? T('Mets cette ligne dans une enquête : la recherche sera notée dans « 🚫 Recherches sans résultat ». Les pistes restent à faire.')
                : c.cote || c.bureau ? T('La recherche est notée toute seule dans « 🚫 Recherches sans résultat », avec la cote et les années. Les pistes restent à faire.') : T('Écris la cote ou le bureau : la recherche sera notée toute seule dans « 🚫 Recherches sans résultat ». Les pistes restent à faire.'))}</p>`;
        const have = new Set(arr(o.items).map(i => plat(i.title)));
        const right = opened(c, who).map((x, i) => lead(x, 'todo', o.ro || !o.add ? '' : `<p class="fisc-acts">${have.has(plat(x.t)) ? `<span class="fisc-pc">✓ ${esc(T('dans tes pistes'))}</span>` : btn(`data-fd-add="${i}"`, `＋ ${esc(T('Dans mes pistes'))}`)}</p>`)).join('');
        return `<div class="fisc-two"><div><h4>${esc(n ? T('Ce que ça ferme') : T('Rien ne se ferme'))}</h4>${left}</div><div><h4>${esc(T('Ce que ça ouvre'))}</h4><ul class="fisc-leads">${right}</ul></div></div>`;
    }
    const OPEN = new Set(); // « Voir les pistes » reste ouvert quand la page se redessine
    const casesHtml = (c, who, o) => {
        const l = cases(c, who); if (!l.length) return '';
        const acts = o.ro || o.see ? '' : l.map((x, i) => `${x.evt ? btn(`data-fd-evt="${i}"`, `＋ ${esc(x.evt.label)}`, 'button small') : ''}${x.lire && ext.archivesParlent?.open ? btn(`data-fd-lire="${x.lire}"`, `🗃 ${esc(T('Lire le conseil de famille'))}`) : ''}`).join('');
        return `<div class="fisc-cases"><p><b>${esc(T('Les autres cases de la ligne'))}</b></p><ul>${l.map(x => `<li><b>${esc(x.t)}</b> <span class="fisc-pc">${esc(x.d)}</span></li>`).join('')}</ul>${acts ? `<p class="fisc-acts">${acts}</p>` : ''}</div>`;
    };
    const poorHtml = (c, who, o) => {
        const p = poor(c, who); if (!p) return '';
        return `<div class="fisc-note fisc-poor"><p><b>${esc(p.t)}</b> : ${esc(p.d)}</p>${p.list.length ? `<ul>${p.list.map(x => `<li><b>${esc(x.t)}</b> ${esc(x.d)}</li>`).join('')}</ul>` : ''}<p class="fisc-pc">${esc(p.phrase)}</p>
            ${o.see ? '' : `<p class="fisc-acts">${btn('data-fd-copy', `📋 ${esc(T('Copier la phrase'))}`)}${btn('data-fd-village', `⚖ ${esc(T('Comparer avec les autres morts de l’année'))}`)}</p><div data-fd-vill role="status"></div>`}</div>`;
    };
    async function village(own, host) {
        const c = own.c, y = lineYear(c, own.who);
        if (!c.bureau || !y) { host.textContent = T('Il faut le bureau et l’année du certificat pour comparer.'); return; }
        host.textContent = T('Chargement…');
        try {
            const r = res(await A().api('grf_village', {bureau: c.bureau, annee: y, pid: own.pid || 0})), rows = arr(r.rows), n = rows.filter(x => x.st === 'neant').length;
            host.innerHTML = nb(!rows.length ? `<p class="fisc-pc">${esc(T('Aucune autre ligne du bureau de {b} pour {y} dans ta base. Saisis-en d’autres pour comparer.', {b: c.bureau, y: String(y)}))}</p>`
                : `<p>${esc(T('Bureau de {b}, {y} : {n} « néant » sur {t} lignes que tu as saisies, celle-ci comprise.', {b: c.bureau, y: String(y), n: n + (c.st === 'neant' ? 1 : 0), t: rows.length + 1}))}</p><ul>${rows.map(x => `<li>${esc(x.n)} : ${esc(x.st === 'neant' ? T('néant') : x.val || T('une déclaration'))}</li>`).join('')}</ul>`);
        } catch (e) { host.textContent = e.message; }
    }

    /** le bloc : l'image, ce qui est écrit, la référence, l'écriture du nom, les pistes ; o : {ro, see (aperçu), key, num, inv, items, add} */
    function blockBody(c, who, o) {
        const S = c.show, img = S.img && c.st !== 'abs' && c.f, bad = badWords(c, who), x = c.st === 'abs' ? null : bad.find(b => b.k === 'lu') || bad.find(b => b.k === 'index');
        const there = x && varOf(x.w, who), range = !x || o.ro || !who?.id ? '' : there ? ` <span class="fisc-pc">✓ ${esc(T('rangé dans ses variantes de nom'))}</span>` : ` ${btn(`data-fd-var="${esc(plat(x.w))}"`, `＋ ${esc(T('Ranger « {mot} » dans ses variantes', {mot: x.w}))}`)}`;
        const n = counts(c, who), sum = S.pis ? `${countText(n)}. ` : '';
        return nb(`${img ? (o.see ? `<div class="fisc-line">${lineImg(c)}</div>` : `<button type="button" class="fisc-line" data-fd-zoom title="${esc(T('Voir l’image entière'))}" aria-label="${esc(T('Voir l’image entière'))}">${lineImg(c)}</button>`) : ''}
            ${S.txt ? `<p>${esc(cap(dit(c, who)))}</p>` : ''}${S.ref ? `<p class="fisc-pc">${esc(ref(c, who))}</p>` : ''}
            ${S.nom && x ? `<p class="fisc-nom"><span>${esc(x.k === 'lu' ? T('Écrit « {mot} » :', {mot: x.w}) : T('L’index en ligne écrit « {mot} » :', {mot: x.w}))} <b>${esc(typWord(c))}</b>.</span>${range}</p>` : ''}
            ${casesHtml(c, who, o)}${poorHtml(c, who, o)}
            ${o.see ? (S.pis ? `<p>${sum}<u>${esc(T('Voir les pistes'))}</u></p>` : '') : `<details class="fisc-det" data-fd-det="${esc(o.key || '')}"${OPEN.has(o.key) ? ' open' : ''}><summary>${sum}<u>${esc(T('Voir les pistes'))}</u></summary>${leadsHtml(c, who, o)}</details>`}`);
    }
    const TOOLS = [['ligne', '✎', 'La ligne'], ['faute', '🔤', 'D’où vient la faute ?'], ['piece', '🧾', 'La pièce'], ['regl', '⚙️', 'Réglages']];
    const toolsHtml = (c, more = '') => `<div class="enq-k-tools fisc-tools">${TOOLS.filter(([k]) => k === 'ligne' || c.st).map(([k, ic, t]) => btn(`data-fd-tab="${k}"`, `${ic} ${esc(T(t))}`)).join('')}${more}</div>`;

    /** 🧾 la pièce : son numéro, son titre, sa référence, ce qu'elle dit, le nom, ce qu'on en conclut (l'aperçu et le rapport) */
    function pieceHtml(c, who, {num = '', title = '', id = '', img = true} = {}) {
        const F = fault(c, who);
        return nb(`<section class="fisc-piece"${id ? ` id="${esc(id)}"` : ''}><div class="fisc-k${num.length > 5 ? ' is-long' : ''}" style="${style(c)}">${esc(num || '🧾')}</div><div class="fisc-b"><h3>${esc(c.ptitre || title || TITLE())}</h3><p class="fisc-rf">${esc(ref(c, who))}.</p>
            ${img && c.show.img && c.f ? `<div class="fisc-line">${lineImg(c)}</div>` : ''}<p><b>${esc(T('Ce qu’elle dit.'))}</b> ${esc(cap(dit(c, who)))}</p>${cases(c, who).length ? `<p><b>${esc(T('Les autres cases.'))}</b> ${esc(cases(c, who).map(x => x.t).join(' ; '))}.</p>` : ''}${F.f >= 0 ? `<p><b>${esc(T('Le nom.'))}</b> ${esc(F.dit)}</p>` : ''}<p><b>${esc(T('Ce qu’on en conclut.'))}</b> ${esc(concl(c, who))}</p></div></section>`);
    }
    /** dans le rapport d'enquête : la pièce ; « pas dans la table » : ce qu'on a cherché, sans numéro */
    function reportHtml(c, who, num, title) {
        if (!c.st) return '';
        if (who?.living || who?.private) return nb(`<p>🔒 ${esc(T('« {t} » : pas dans le rapport, la fiche est vivante ou confidentielle.', {t: title || TITLE()}))}</p>`);
        if (c.st === 'abs') return nb(`<h2>🧾 ${esc(title || TITLE())}</h2><p>${esc(cap(dit(c, who)))} <small>${esc(ref(c, who))}.</small></p><p>${esc(concl(c, who))}</p>`);
        return pieceHtml(c, who, {num, title, id: num ? `piece-${num.replace(/\D/g, '')}` : ''});
    }

    /* ── le bloc dans l'enquête ── */
    function enqBody(c0, o, H, key) {
        if (c0.hid) return o.plain ? '' : empty('🔒', T('Masqué en consultation.'));
        const c = norm(c0), pid = pidOf(c, H, o.plain), ro = o.ro || o.plain;
        if (pid && !WHO.has(pid)) return o.plain ? '' : `<p class="muted enq-k-wait" data-fd-load="${pid}">⏳ ${esc(T('Chargement…'))}</p>`;
        const who = pid ? WHO.get(pid) : null, Pz = (o.plain && H.rpt?.() ? H.rpt().pieces : H.pieces?.()) || null, num = numLabel(Pz?.st, numOf(Pz, `c:${c0.id}`));
        if (o.plain) return reportHtml(c, who, num, c0.title);
        if (who?.hid) return empty('🔒', T('Masqué en consultation.'));
        const other = c.p.id ? `<p class="fisc-pc">👤 ${esc(T('La ligne de {n}', {n: c.p.n || who?.n || ''}))}</p>` : '';
        if (!c.st) return `${empty('🧾', T('Recopie la ligne de la table des décès : l’app ferme les pistes inutiles, en ouvre d’autres et prépare la pièce du rapport.'))}${other}${ro ? '' : `<div class="enq-k-tools">${btn('data-fd-tab="ligne"', `✎ ${esc(T('Remplir', {ctx: 'champ'}))}`, 'button small')}</div>`}`;
        if (c.ou === 'fiche') return `<p>👤 ${esc(who?.n ? T('Ce bloc se lit sur la fiche de {n}.', {n: who.n}) : T('Ce bloc se lit sur la fiche de la personne.'))} <span class="fisc-pc">${esc(ref(c, who))}</span></p><div class="enq-k-tools">${who?.id ? btn(`data-fd-person="${Number(who.id)}"`, `👤 ${esc(T('Ouvrir la fiche'))}`) : ''}${ro ? '' : btn('data-fd-tab="regl"', `⚙️ ${esc(T('Réglages'))}`)}</div>`;
        return `${other}${blockBody(c, who, {ro, key: `inv:${H.invId?.() || 0}:${key}`, num, inv: true, add: true, items: obj(H.ctx?.()).items})}${ro ? '' : toolsHtml(c)}`;
    }

    /* ═════════ une ligne et l'endroit où elle vit : le bloc d'une enquête (sa page, ou la fiche) ou la fiche seule ═════════ */
    const FIELDS = Object.keys(blank()), only = c => Object.fromEntries(FIELDS.map(k => [k, c[k]]));
    /** sur la page de l'enquête : gardé avec elle (H.saveAll), un seul « ↶ Annuler » */
    function ownPage(H, key) {
        const c0 = H.getC(key); if (!kindFisc(c0) || c0.hid) return null;
        const c = norm(c0), pid = pidOf(c, H), Pz = H.pieces?.() || {st: 'P', fix: 1, list: [], nums: {}};
        return {kind: 'inv', page: true, H, inv: H.invId(), id: c0.id, c, title: c0.title || '', pid, who: WHO.get(pid) || null, person: Number(obj(H.ctx?.()).personId) || 0, P: Pz, num: numOf(Pz, `c:${c0.id}`),
            write: (next, msg, also, pz) => H.saveAll(p => {
                const x = arr(H.own(p, 'custom')).find(y => y.id === key); if (!x) return;
                Object.assign(x, only(next), next.title !== undefined ? {title: String(next.title).slice(0, 80)} : {});
                // le numéro choisi : les autres pièces gardent celui qu'elles ont à l'écran
                if (pz) p.pieces = {st: pz.st, fix: pz.fix, nums: {...Object.fromEntries(arr(Pz.list).map(y => [y.k, y.n])), ...obj(obj(p.pieces).nums), ...(pz.n ? {[`c:${key}`]: pz.n} : {})}};
            }, msg, {also})};
    }
    /** sur la fiche : la ligne d'une enquête (écrite une fois, montrée deux fois) ou celle de la fiche seule ; id 0 : une ligne neuve */
    function ownSheet(who, x) {
        const c = norm(x.c), pid = Number(who?.id) || 0, base = {id: x.id, c, title: x.c?.title || '', pid, who, person: pid, num: Number(x.n) || 0, P: {st: x.st || 'P', fix: 1, list: [], nums: {}}};
        const draw = async () => { OLD.add(pid); await ext.refreshView?.(); };
        if (x.src === 'inv') return {...base, kind: 'inv', page: false, inv: x.inv, write: async (next, msg, also) => {
            const data = {...only(next), title: next.title ?? x.c.title}, put = (d, bin = '') => post('fisc_block', {investigation_id: x.inv, block: x.id, data: d, bin});
            let r = await put(data); const was = r.before; await draw();
            undoToast(msg, {undo: async () => { await also?.undo?.(); await put(was, r.bin); await draw(); }, redo: async () => { await also?.redo?.(); r = await put(data); await draw(); }}); return true; }};
        return {...base, kind: 'row', page: false, inv: 0, write: async (next, msg, also) => {
            const data = {...only(next), title: next.title ?? x.c?.title ?? '', icon: '🧾'}, r = await post('fisc_save', x.id ? {id: x.id, data} : {person_id: pid, data}); let gone = null; await draw();
            undoToast(msg, {undo: async () => { await also?.undo?.(); if (r.before) await post('fisc_save', {id: r.id, data: r.before}); else gone = (await post('fisc_delete', {id: r.id})).row; await draw(); },
                redo: async () => { await also?.redo?.(); await (gone ? post('fisc_restore', {row: gone}) : post('fisc_save', {id: r.id, data})); await draw(); }}); return true; }};
    }
    /** ranger ou retirer ses écritures fautives ; rg : {écriture : vrai / faux}, null = on n'a rien demandé (ce qui est rangé le reste, et suit la sorte choisie) */
    async function varChange(own, next, rg) {
        const who = own.who, pid = Number(who?.id) || 0; if (!pid) return null;
        const type = next.typ === 'autre' ? 'variant' : 'misread', out = [], add = [];
        const before = badWords(own.c, who).map(x => ({...x, v: mineOf(x, own.c, who)})).filter(x => x.v), now = badWords(next, who);
        for (const x of now) {
            const v = varOf(x.w, who), mine = before.find(b => plat(b.w) === plat(x.w)), want = rg && plat(x.w) in rg ? rg[plat(x.w)] : !!mine;
            if (v && !mine) continue; // déjà écrite à la main : à elle de choisir
            if (mine && (!want || mine.v.type !== type)) out.push(mine.v);
            if (want && (!mine || mine.v.type !== type)) add.push({person_id: pid, type, last_name: x.w, date_text: x.k === 'lu' ? String(lineYear(next, who) || '') : '', source_note: noteOf(x.k, next, who)});
        }
        before.filter(b => !now.some(x => plat(x.w) === plat(b.w))).forEach(b => out.push(b.v)); // l'écriture a été corrigée : l'ancienne s'en va
        const keep = before.find(b => !out.includes(b.v)); if (!out.length && !add.length) return keep ? {vid: keep.v.id} : {vid: 0};
        const again = out.map(v => ({person_id: pid, type: v.type, first_name: v.first || '', last_name: v.last, date_text: v.d || '', source_note: v.s || ''}));
        let gone = out.map(v => v.id), made = [];
        const drop = async ids => { for (const id of ids) if (id) await postA('delete_variant', {id}); }, put = async list => { const ids = []; for (const b of list) ids.push(Number((await postA('add_variant', b)).id) || 0); return ids; };
        const redo = async () => { await drop(gone); gone = []; made = await put(add); }, undo = async () => { await drop(made); made = []; gone = await put(again); };
        await redo(); await loadWho(pid);
        return {vid: made[0] || keep?.v.id || 0, undo: async () => { await undo(); await loadWho(pid); }, redo: async () => { await redo(); await loadWho(pid); }};
    }
    /** deux gestes qui se défont ensemble */
    const both = (a, b) => (a && b ? {undo: async () => { await b.undo(); await a.undo(); }, redo: async () => { await a.redo(); await b.redo(); }} : a || b || null);
    /** enregistrer la ligne (et sa variante de nom, si elle change) : un seul « ↶ Annuler » */
    async function store(own, next, {rg = null, msg = '', pz = null} = {}) {
        if (kiosk()) { toast(T('Mode consultation : rien ne peut être modifié.'), 'error'); return false; }
        let also = null;
        try {
            if (own.who0 && Number(own.who0.id) !== Number(own.who?.id)) { const v0 = await varChange({...own, who: own.who0}, {...next, lu: '', index: '', acte: '', liste: ''}, {}); if (v0?.undo) also = v0; } // la ligne parle d'une autre personne : l'écriture s'en va de la première fiche
            const v = await varChange(own, next, rg); if (v) { next = {...next, vid: v.vid}; if (v.undo) also = both(also, v); }
            if (await own.write(next, msg, also, pz) === false) { await also?.undo(); return false; }
            return true;
        } catch (error) { try { await also?.undo(); } catch (_) {} toast(error.message, 'error'); return false; }
    }
    /** un bouton d'une piste : ↩ Rouvrir (re), Fermer (fe), Garder ouverte (ga) */
    function leadAct(own, k, what) {
        const c = own.c, re = {...obj(c.re)}, x = closable(c, own.who).find(y => y.k === k); if (!x) return null;
        if (what !== 'fe') re[k] = 1; else if (c.fer === 'seul' && c.cl[k] !== false) delete re[k]; else re[k] = 2;
        return store(own, {...c, re}, {msg: what === 're' ? T('La piste « {t} » est de nouveau à faire.', {t: x.t}) : what === 'fe' ? T('La piste « {t} » est fermée.', {t: x.t}) : T('La piste « {t} » reste à faire.', {t: x.t})});
    }
    /** les gestes communs à l'enquête et à la fiche ; rend vrai si le clic était pour nous */
    function onClick(t, own) {
        const d = t.dataset;
        if (d.fdZoom !== undefined) { if (own.c.f) A().openLightbox?.([{id: own.c.mid, filename: own.c.f, thumbnail: '', title: own.title || TITLE(), media_type: 'image'}], 0, kiosk()); return true; }
        if (d.fdCopy !== undefined) { const p = poor(own.c, own.who); if (p) root.navigator?.clipboard?.writeText(p.phrase).then(() => toast(T('Phrase copiée.')), () => toast(p.phrase)); return true; }
        if (d.fdVillage !== undefined) { const h = t.closest('.fisc-poor')?.querySelector('[data-fd-vill]'); if (h) village(own, h); return true; }
        if (kiosk()) return false;
        if (d.fdEvt !== undefined) { const x = cases(own.c, own.who)[Number(d.fdEvt)]; if (x?.evt) { t.disabled = true; writeEvt(x.evt, ref(own.c, own.who)).catch(e => { t.disabled = false; toast(e.message, 'error'); }); } return true; }
        if (d.fdLire) { ext.archivesParlent.open({cle: d.fdLire, person: own.pid || own.person}); return true; }
        if (d.fdTab) { openDialog(own, d.fdTab); return true; }
        for (const w of ['re', 'fe', 'ga']) { const k = d[`fd${cap(w)}`]; if (k) { t.disabled = true; Promise.resolve(leadAct(own, k, w)).then(ok => { if (!ok) t.disabled = false; }); return true; } }
        if (d.fdVar) { const x = badWords(own.c, own.who).find(y => plat(y.w) === d.fdVar); if (x) { t.disabled = true; store(own, {...own.c}, {rg: {[d.fdVar]: true}, msg: T('« {mot} » est rangé dans ses variantes.', {mot: x.w})}).then(ok => { if (!ok) t.disabled = false; }); } return true; }
        return false;
    }
    doc.addEventListener('toggle', ev => { const el = ev.target; if (!el?.matches?.('details[data-fd-det]')) return; if (el.open) OPEN.add(el.dataset.fdDet); else OPEN.delete(el.dataset.fdDet); }, true);

    /* ═════════════════════ LA FENÊTRE ✎ : quatre onglets, l'aperçu à côté, un seul « Enregistrer » ═════════════════════ */
    const MAX = {arch: 120, tab: 120, bureau: 120, cote: 120, img: 60, yrs: 40, lu: 120, cert: 80, par: 120, ddecl: 80, num: 40, val: 80, mot: 80, acte: 120, liste: 120, index: 120, ptitre: 160, veuf: 160, her: 120, test: 80, scel: 80, tut: 160, age: 20, dit: 3000, concl: 3000};
    const SHOWN = [['img', 'L’image de la ligne'], ['ref', 'La référence'], ['txt', 'Ce qui est écrit'], ['nom', 'L’écriture du nom'], ['pis', 'Le compte des pistes'], ['sauf', 'Les « sauf si »']];
    const natural = f => new Promise(ok => { const im = new Image(); im.onload = () => ok([im.naturalWidth || 0, im.naturalHeight || 0]); im.onerror = () => ok([0, 0]); im.src = mediaSrc(f); });
    const radio = (name, v, cur, t, s) => `<label class="fisc-radio"><input type="radio" name="${name}" value="${v}"${cur === v ? ' checked' : ''}><span><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span></label>`;
    const group = (legend, inner, cls = '') => `<fieldset class="fisc-radios ${cls}"><legend>${esc(legend)}</legend>${inner}</fieldset>`;
    /** own : ownPage() ou ownSheet() ; tab : l'onglet montré */
    function openDialog(own, tab = 'ligne') {
        const kit = own.H || ext.enqPerso?.hostKit?.(); if (!kit?.dialog || kiosk()) return null;
        const D = {...JSON.parse(JSON.stringify(own.c)), title: own.title || TITLE()};
        const st = {who: own.who, rg: {}, n: own.num || (own.page ? nextNum(own.P) : 0), nst: own.P?.st || 'P', fix: Number(own.P?.fix ?? 1) ? 1 : 0};
        const dlg = kit.dialog('fisc-dlg', own.kind === 'row' ? T('FICHE', {ctx: 'record'}) : T('ENQUÊTE'), `🧾 ${TITLE()}`, '<div data-fd-ed></div>'), form = dlg.querySelector('form'), box = dlg.querySelector('[data-fd-ed]');
        const field = (k, label, o = {}) => `<label${o.wide ? ' class="span-2"' : ''}>${esc(label)}<input name="${k}" maxlength="${MAX[k]}" value="${esc(D[k])}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.date ? ' data-ui-date="nocal"' : ''} autocomplete="off"></label>`;
        const area = (k, label, rows = 3) => `<div class="fisc-auto span-2"><label>${esc(label)}${k === 'ptitre' ? `<input name="${k}" maxlength="${MAX[k]}" autocomplete="off">` : `<textarea name="${k}" rows="${rows}" maxlength="${MAX[k]}"></textarea>`}</label>${btn(`data-fd-auto="${k}" hidden`, `↺ ${esc(T('Remettre le texte automatique'))}`)}</div>`;
        const AUTO = {dit: () => cap(autoDit(D, st.who)), concl: () => autoConcl(D, st.who), ptitre: () => String(D.title || TITLE())};
        const numNow = () => (own.page ? (D.st === 'abs' ? '' : numLabel(st.nst, st.n)) : numLabel(own.P?.st, own.num));

        const paneLigne = () => { const w = st.who; return `
            <p class="fisc-pc">${esc(T('L’image, c’est la tienne : une photo ou une vue des archives.'))}</p>
            <div class="enq-k-tools fisc-imgs">${btn('data-fd-img', `🖼 <span data-fd-img-t></span>`)}${btn('data-fd-crop', `✂ ${esc(T('Découper la ligne'))}`)}${btn('data-fd-noimg', `× ${esc(T('Retirer l’image'))}`)}</div>
            <div class="form-grid fisc-grid">${field('bureau', T('Bureau', {ctx: 'fisc'}), {ph: T('Ex. Villeneuve')})}${field('cote', T('Cote', {ctx: 'archives'}), {ph: T('Ex. 3 Q 145')})}${field('img', T('Image ou page'))}${field('lu', T('Le nom, écrit comme sur la page'))}</div>
            ${group(T('Au bout de la ligne, il est écrit :'), radio('fd-st', 'neant', D.st, T('« Néant », avec un certificat d’indigence'), say(w, T('Le maire certifie qu’il ne laissait rien.'), T('Le maire certifie qu’elle ne laissait rien.'), T('Le maire certifie qu’il n’y avait rien.')))
                + radio('fd-st', 'decl', D.st, T('Une déclaration, avec sa date et son numéro'), T('Quelqu’un a déclaré ses biens : on sait où aller.'))
                + radio('fd-st', 'abs', D.st, say(w, T('Il n’est pas dans la table'), T('Elle n’est pas dans la table'), T('Le nom n’est pas dans la table')), T('On ne peut encore rien conclure.')))}
            <div class="form-grid fisc-grid" data-fd-if="neant">${field('cert', T('Certificat du'), {date: 1, ph: T('Ex. 20 septembre 1824')})}${field('par', T('Donné par', {ctx: 'fisc'}), {ph: T('Ex. le maire')})}</div>
            <div class="form-grid fisc-grid" data-fd-if="decl">${field('ddecl', T('Déclaration du'), {date: 1, ph: T('Ex. 3 juin 1824')})}${field('num', T('Numéro'))}${field('val', T('Valeur écrite'), {ph: T('Ex. 640 francs')})}</div>
            <div class="form-grid fisc-grid" data-fd-if="abs">${field('yrs', T('Années lues', {ctx: 'fisc'}), {ph: T('Ex. 1824-1826')})}</div>
            <div data-fd-ifnot="abs">${pane25()}</div><div data-fd-if="neant">${paneNeant()}</div>
            <details class="fisc-more"><summary>${esc(T('Plus de détails'))}</summary><div class="form-grid fisc-grid">${field('arch', T('Archives'), {ph: T('Archives départementales')})}${field('tab', T('Le registre'), {ph: table({...D, tab: ''}, w)})}
                ${own.kind === 'inv' && own.page && P().pickerField ? `<div class="span-2"><span class="fisc-lab">${esc(T('La ligne parle de quelqu’un d’autre ? Choisis la personne.'))}</span>${P().pickerField({name: 'fd-p', hiddenName: false, kind: 'person', animals: false, inline: true, value: D.p.id ? {id: D.p.id, title: D.p.n, kind: 'person'} : null})}</div>` : ''}</div></details>`; };
        /* 🗓 après 1825 : les cases, et le modèle de page du bureau */
        const pane25 = () => { const m = model(D), lab = Object.fromEntries(CASES.map(k => [k[0], k])), shown = m.order.filter(k => !m.off.includes(k));
            const xv = n => arr(D.xv).find(x => x.n === n)?.v || '';
            return `<details class="fisc-more" data-fd-25${after1825(D, st.who) ? ' open' : ''}><summary>🗓 ${esc(T('Après 1825 : les autres cases'))}</summary>
                <div class="form-grid fisc-grid">${shown.map(k => field(k, T(lab[k][1]), {ph: T(lab[k][2])})).join('')}${m.own.map(o => `<label>${esc(o.n)}<input data-fd-xv="${esc(o.n)}" maxlength="160" value="${esc(xv(o.n))}" autocomplete="off"></label>`).join('')}</div>
                ${m.abr.trim() ? `<p class="fisc-pc">${esc(T('Abréviations de ce bureau :'))} ${esc(m.abr.split(/\n+/).filter(Boolean).join(' ; '))}</p>` : ''}
                <details class="fisc-more" data-fd-model><summary>⚙️ ${esc(D.bureau ? T('La page du bureau de {b}', {b: D.bureau}) : T('La page de tes bureaux'))}</summary>
                    <ol class="fisc-order">${m.order.map((k, i) => `<li><label class="checkbox-line"><input type="checkbox" data-fd-on="${k}"${m.off.includes(k) ? '' : ' checked'}> ${esc(T(lab[k][1]))}</label><span>${btn(`data-fd-up="${k}"${i ? '' : ' disabled'} aria-label="${esc(T('Monter'))}"`, '↑')}${btn(`data-fd-down="${k}"${i < m.order.length - 1 ? '' : ' disabled'} aria-label="${esc(T('Descendre'))}"`, '↓')}</span></li>`).join('')}</ol>
                    <h4>${esc(T('Tes cases à toi'))}</h4>${m.own.map((o, i) => `<p class="fisc-own"><span><b>${esc(o.n)}</b> ${esc(o.p)}</span>${btn(`data-fd-unown="${i}"`, `✕ ${esc(T('Retirer'))}`)}</p>`).join('')}
                    <div class="form-grid fisc-grid"><label>${esc(T('Nom de la case'))}<input data-fd-on-n maxlength="60" autocomplete="off"></label><label>${esc(T('La piste qu’elle ouvre'))}<input data-fd-on-p maxlength="300" autocomplete="off"></label></div>${btn('data-fd-addown', `＋ ${esc(T('Ajouter ma case'))}`)}
                    <div class="form-grid fisc-grid"><label class="span-2">${esc(T('Les abréviations de ce bureau (une par ligne)'))}<textarea data-fd-abr rows="3" maxlength="1000">${esc(m.abr)}</textarea></label></div>
                    ${group(T('« Décès avant … » pour le conjoint'), radio('fd-mv', 'prop', m.mv, T('Me le proposer'), T('✓ tu vérifies avant · ✗ un clic de plus')) + radio('fd-mv', 'seul', m.mv, T('L’écrire tout seul'), T('✓ rien à faire, ↶ pour reprendre · ✗ écrit sans que tu relises')))}
                    <p class="fisc-pc">${esc(T('Gardé pour la prochaine fois que tu ouvres une ligne de ce bureau.'))}</p>${btn('data-fd-model0', `↺ ${esc(T('Remettre comme au départ'))}`)}
                </details></details>`; };
        /* 🪙 « néant » : les indices */
        const paneNeant = () => { const R = indSettings(), w = st.who, rows = [...IND.filter(x => !R.off.includes(x[0])).map(x => [x[0], indLabel(x[0], w, R)]), ...R.own.map(o => [o.id, o.n])];
            const found = k => arr(st.found).filter(f => f.k === k);
            return `<details class="fisc-more" data-fd-ind open><summary>🪙 ${esc(T('« Néant » ne veut pas dire pauvre'))}</summary>
                <p class="fisc-pc">${esc(T('Coche les indices que tu as. L’app a d’abord regardé ce que ta base sait déjà.'))}</p>
                <div class="fisc-ck">${rows.map(([k, t]) => `<div><label class="checkbox-line"><input type="checkbox" name="fd-ind" value="${k}"${D.ind[k] && D.ind[k] !== '0' ? ' checked' : ''}> ${esc(t)}</label>${found(k).map(f => `<small class="fisc-pc">✓ ${esc(T('dans ta base : {x}', {x: [f.quoi, f.an || ''].filter(Boolean).join(', ')}))}</small>`).join('')}</div>`).join('')}</div>
                <div class="form-grid fisc-grid"><label>${esc(T('Année de la donation'))}<input name="fd-an" inputmode="numeric" maxlength="4" value="${esc(yearIn(D.ind.don) || '')}" autocomplete="off"></label></div>
                <details class="fisc-more" data-fd-inds><summary>⚙️ ${esc(T('Les indices surveillés'))}</summary>
                    <ul class="fisc-order">${[...IND.map(x => [x[0], indLabel(x[0], w, R)]), ...R.own.map(o => [o.id, o.n])].map(([k, t]) => `<li><label class="checkbox-line"><input type="checkbox" data-fd-watch="${k}"${R.off.includes(k) ? '' : ' checked'}> ${esc(t)}</label><span><input type="number" min="0" max="9" data-fd-poids="${k}" value="${Number(R.own.find(o => o.id === k)?.w ?? R.poids[k] ?? 1)}" aria-label="${esc(T('Poids de « {t} »', {t}))}">${R.own.some(o => o.id === k) ? btn(`data-fd-unind="${k}"`, `✕ ${esc(T('Retirer'))}`) : ''}</span></li>`).join('')}</ul>
                    <p class="fisc-pc">${esc(T('Poids 0 : l’indice est montré, sans rien changer à la conclusion.'))}</p>
                    <div class="form-grid fisc-grid"><label>${esc(T('Ton indice'))}<input data-fd-indn maxlength="80" autocomplete="off"></label><label>${esc(T('Il rouvre la piste'))}<select data-fd-indp><option value="">${esc(T('aucune'))}</option>${closable(D, w).map(x => `<option value="${x.k}">${esc(x.t)}</option>`).join('')}</select></label></div>${btn('data-fd-addind', `＋ ${esc(T('Ajouter mon indice'))}`)}
                    <div class="form-grid fisc-grid"><label>${esc(T('Une vente compte pendant (années)'))}<input type="number" min="1" max="60" data-fd-annees value="${R.annees}"></label><label>${esc(T('Le mot affiché'))}<input data-fd-mot list="fisc-mots" maxlength="60" value="${esc(R.mot)}" placeholder="${esc(T('pauvre'))}"><datalist id="fisc-mots"><option value="${esc(T('pauvre'))}"></option><option value="${esc(T('sans bien ici'))}"></option></datalist></label></div>
                    <label class="checkbox-line"><input type="checkbox" data-fd-rouvre${R.rouvre ? ' checked' : ''}> ${esc(T('Rouvrir toute seule les pistes qui vont avec un indice'))}</label>
                    <div class="enq-k-tools">${btn('data-fd-ind0', `↺ ${esc(T('Remettre comme au départ'))}`)}</div>
                </details></details>`; };
        /** les indices déjà dans la base : cochés tout seuls, sauf ceux que tu as décochés */
        const seek = async () => {
            const w = st.who; if (D.st !== 'neant' || !w?.id || st.sought === w.id) return; st.sought = w.id;
            try { const R = indSettings(), r = res(await A().api('grf_indices', {pid: w.id, annee: dyOf(D, w) || 0, ans: R.annees})); st.found = arr(r.found); st.found.forEach(f => { if (D.ind[f.k] === undefined && !R.off.includes(f.k)) D.ind[f.k] = f.k === 'don' && f.an ? String(f.an) : '1'; }); if (dlg.isConnected) build(); } catch (_) {}
        };
        /* les réglages du bureau et des indices : gardés tout de suite */
        const setModel = fn => { const all = stored('genealogie-fisc-cases'), b = obj(all.b), m = model(D, all); fn(m); b[bkey(D)] = m; if (!b._) b._ = m; keep('genealogie-fisc-cases', {b}); build(); };
        const setInd = fn => { const R = indSettings(); fn(R); keep('genealogie-fisc-neant', R); build(); };
        const paneFaute = () => { const w = st.who; return `
            <p>${esc(T('Son nom a été recopié plusieurs fois. Écris ce que tu lis à chaque étape (vide = pas vu). L’app montre où la faute commence.'))}</p>
            <ol class="fisc-chain">${steps(D, w).map(s => `<li data-fd-step="${s.k}"><b>${s.i} ${esc(s.t)}</b><small>${esc([s.d, s.w].filter(Boolean).join(' · '))}</small><input ${s.k === 'lu' ? 'data-fd-lu2' : `name="${s.k}"`} maxlength="120" value="${esc(D[s.k])}" placeholder="${esc(T('pas vu'))}" aria-label="${esc(T('Le nom lu : {t}', {t: s.t}))}" autocomplete="off"><span class="fisc-r"></span><span class="fisc-flag" hidden>${esc(T('première fois'))}</span></li>`).join('')}</ol>
            <p class="fisc-note" data-fd-dit role="status"></p>
            <div class="fisc-two"><div data-fd-typs></div><div><h4>${esc(T('Sur sa fiche : « Variantes de nom »'))}</h4><div class="fisc-vars" data-fd-vars></div><h4>${esc(T('Les recherches essaient'))}</h4><p class="fisc-chips" data-fd-chips></p>
                <p class="fisc-pc">${esc(w?.last ? T('Dans la base, dans les relevés et dans les liens vers les archives en ligne. Son nom reste {nom} partout.', {nom: w.last}) : T('Dans la base, dans les relevés et dans les liens vers les archives en ligne.'))}</p></div></div>`; };
        const panePiece = () => `
            <div data-fd-ifnot="abs"><p>${esc(T('Le texte est fait tout seul avec tes champs. Tu peux le réécrire avant d’imprimer.'))}</p>
            <div class="form-grid fisc-grid">${area('ptitre', T('Titre de la pièce'))}${area('dit', T('Ce qu’elle dit'), 5)}${area('concl', T('Ce qu’on en conclut'), 4)}</div>
            <p class="fisc-note" data-fd-pnote></p></div>
            <p class="fisc-note" data-fd-if="abs">${esc(own.page ? T('Pas de pièce cette fois : le nom n’est pas dans la table. La recherche va dans « 🚫 Recherches sans résultat », et « {num} » attend la prochaine.', {num: numLabel(st.nst, st.n)}) : T('Pas de pièce cette fois : le nom n’est pas dans la table.'))}</p>`;
        const paneRegl = () => `
            ${own.kind === 'inv' ? group(T('Où le montrer'), radio('fd-ou', 'enq', D.ou, T('Dans l’enquête', {ctx: 'endroit'}), T('✓ à côté des pistes · ✗ pas vu depuis la fiche'))
                + radio('fd-ou', 'fiche', D.ou, T('Sur la fiche de la personne'), T('✓ on le retrouve en ouvrant la fiche · ✗ une fiche plus longue')) + radio('fd-ou', 'deux', D.ou, T('Aux deux endroits'), T('✓ écrit une fois, montré deux fois · ✗ la fiche s’allonge aussi'))) : ''}
            <div class="form-grid fisc-grid"><label>${esc(T('Le titre du bloc'))}<input name="title" maxlength="80" value="${esc(D.title)}" autocomplete="off"></label><div><span class="fisc-lab">${esc(own.kind === 'inv' ? T('Couleur du numéro') : T('Couleur de la pièce'))}</span><span data-fd-coul></span></div></div>
            <details class="fisc-more" data-fd-adv><summary>⚙️ ${esc(T('Réglages avancés'))}</summary>
                <h4>${esc(T('Ce qu’on montre'))}</h4><div class="fisc-ck">${SHOWN.map(([k, t]) => `<label class="checkbox-line"><input type="checkbox" name="fd-show" value="${k}"${D.show[k] ? ' checked' : ''}> ${esc(T(t))}</label>`).join('')}</div>
                ${group(T('Quand la ligne dit « néant »'), radio('fd-fer', 'seul', D.fer, T('Fermer les pistes toutes seules'), T('✓ rien à faire, un clic pour rouvrir · ✗ il faut lire le « sauf si »'))
                    + radio('fd-fer', 'prop', D.fer, T('Me le proposer'), T('✓ tu décides piste par piste · ✗ un clic de plus à chaque fois')) + radio('fd-fer', 'non', D.fer, T('Ne jamais fermer'), T('✓ rien ne bouge · ✗ les pistes inutiles restent à faire')))}
                <div data-fd-cls><h4>${esc(T('Les pistes à fermer'))}</h4><div class="fisc-ck">${closable(D, st.who).map(x => `<label class="checkbox-line"><input type="checkbox" name="fd-cl" value="${x.k}"${D.cl[x.k] ? ' checked' : ''}> ${esc(x.t)}</label>`).join('')}</div></div>
                <div class="form-grid fisc-grid"><label class="span-2">${esc(T('Les mots d’une piste fermée'))}<input name="mot" maxlength="80" value="${esc(D.mot)}" placeholder="${esc(T('sans doute rien à chercher'))}" autocomplete="off"></label></div>
                ${own.page ? `<h4>${esc(T('Le numéro des pièces'))}</h4><div class="form-grid fisc-grid"><label>${esc(T('Écrit comme'))}<select name="fd-nst">${['P', 'L', 'N'].map(k => `<option value="${k}"${st.nst === k ? ' selected' : ''}>${esc(numLabel(k, st.n || 1))}</option>`).join('')}</select></label><label>${esc(T('Numéro'))}<input name="fd-n" type="number" inputmode="numeric" min="1" max="999" step="1" value="${Number(st.n) || 1}"></label></div>
                ${group(T('Si une pièce est retirée'), radio('fd-fix', '1', String(st.fix), T('Un numéro donné ne change plus'), T('✓ les renvois restent justes · ✗ un trou si une pièce est retirée')) + radio('fd-fix', '0', String(st.fix), T('Toujours 1, 2, 3 sans trou'), T('✓ une liste nette · ✗ les renvois déjà imprimés deviennent faux')))}
                <p class="fisc-pc">${esc(T('Ces réglages valent pour toutes les pièces de l’enquête.'))}</p>` : own.kind === 'inv' ? `<p class="fisc-pc">${esc(T('Le numéro de la pièce se règle dans l’enquête.'))}</p>` : ''}
            </details><div class="enq-k-tools">${btn('data-fd-reset', `↺ ${esc(T('Remettre comme au départ'))}`)}</div>`;

        /** toute la fenêtre (au départ, après « ↺ », ou quand la personne change) */
        let opened25 = [];
        function build() {
            opened25 = ['data-fd-model', 'data-fd-inds'].filter(a => box.querySelector(`[${a}]`)?.open);
            const adv = !!box.querySelector('[data-fd-adv]')?.open;
            box.innerHTML = nb(`${UI().segmented ? UI().segmented({cls: 'fisc-tabs', label: T('Les parties de la ligne'), items: TOOLS.map(([k, ic, t]) => ({on: k === tab, attrs: `data-fd-go="${k}"`, html: `${ic} ${esc(T(t))}`}))}) : ''}
                <div class="fisc-cols"><div class="fisc-form">${[['ligne', paneLigne], ['faute', paneFaute], ['piece', panePiece], ['regl', paneRegl]].map(([k, f]) => `<div data-fd-pane="${k}">${f()}</div>`).join('')}</div>
                <aside class="fisc-see" aria-label="${esc(T('Ce que tu vois'))}"><h4>${esc(T('Ce que tu vois'))}</h4><div data-fd-see></div></aside></div>`);
            const d = box.querySelector('[data-fd-adv]'); if (d) d.open = adv;
            opened25.forEach(a => { const el = box.querySelector(`[${a}]`); if (el) el.open = true; });
            const cw = box.querySelector('[data-fd-coul]'), cf = UI().colorField?.({name: 'coul', value: color(D), compact: false});
            if (cw && cf) { cw.append(cf); cf.input.addEventListener('input', () => { D.coul = cf.input.value === COLOR ? '' : cf.input.value; paint(); }); }
            show(tab);
        }
        function show(k) {
            tab = k; box.querySelectorAll('[data-fd-pane]').forEach(p => { p.hidden = p.dataset.fdPane !== k; });
            box.querySelector('.fisc-see').hidden = k === 'faute'; box.querySelector('.fisc-cols').classList.toggle('is-wide', k === 'faute');
            const b = box.querySelector(`[data-fd-go="${k}"]`); if (b) UI().segPick?.(b); paint();
        }
        /** ce qui suit la frappe : l'aperçu, l'origine de la faute, les textes automatiques */
        function paint() {
            const w = st.who, on = doc.activeElement, F = fault(D, w), num = numNow(), bad = badWords(D, w), q = s => box.querySelector(s);
            box.querySelectorAll('[data-fd-if]').forEach(el => { el.hidden = el.dataset.fdIf !== D.st; }); box.querySelectorAll('[data-fd-ifnot]').forEach(el => { el.hidden = el.dataset.fdIfnot === D.st; });
            q('[data-fd-img-t]').textContent = D.f ? T('Changer d’image…') : T('Choisir l’image…'); q('[data-fd-crop]').hidden = q('[data-fd-noimg]').hidden = !D.f;
            [['lu', 'input[name=lu]'], ['lu', '[data-fd-lu2]']].forEach(([k, s]) => { const el = q(s); if (el && el !== on && el.value !== D[k]) el.value = D[k]; });
            Object.entries(AUTO).forEach(([k, f]) => { const el = q(`[name=${k}]`); if (el && el !== on) el.value = D[k] || f(); const b = q(`[data-fd-auto=${k}]`); if (b) b.hidden = !D[k]; });
            F.E.forEach((s, j) => { const li = q(`[data-fd-step=${s.k}]`), r = li.querySelector('.fisc-r'); li.className = `${s.e === 'ko' ? 'is-ko' : ''}${j === F.f ? ' is-first' : ''}`; r.className = `fisc-r is-${s.e}`; r.textContent = s.e === 'ok' ? `✓ ${T('juste')}` : s.e === 'ko' ? `✗ ${T('faute')}` : `? ${T('pas vu')}`; li.querySelector('.fisc-flag').hidden = j !== F.f; });
            q('[data-fd-dit]').textContent = nt(w?.last ? F.dit : T('Choisis d’abord la personne : l’app compare avec le nom de sa fiche.'));
            // l'écriture fautive : mauvaise lecture ou autre nom porté, rangée ou non dans ses variantes
            const inVar = x => (plat(x.w) in st.rg ? st.rg[plat(x.w)] : !!varOf(x.w, w)), hand = x => varOf(x.w, w) && !mineOf(x, own.c, w), typs = q('[data-fd-typs]');
            const key = JSON.stringify([bad, bad.map(inVar), !!w?.id]); if (typs.dataset.key !== key) { typs.dataset.key = key;
                typs.innerHTML = nb(!bad.length ? `<p class="fisc-pc">${esc(T('Pas de faute à ranger pour l’instant.'))}</p>` : `${group(bad.length === 1 ? T('« {mot} », c’est quoi ?', {mot: bad[0].w}) : T('{mots} : c’est quoi ?', {mots: bad.map(x => `« ${x.w} »`).join(', ')}), radio('fd-typ', 'lecture', D.typ, T('Une mauvaise lecture'), T('✓ les recherches l’essaient · ✗ jamais montrée comme un nom porté'))
                    + radio('fd-typ', 'autre', D.typ, say(w, T('Un autre nom qu’il a porté'), T('Un autre nom qu’elle a porté'), T('Un autre nom porté')), say(w, T('✓ peut s’afficher dans l’arbre · ✗ seulement s’il s’en servait vraiment'), T('✓ peut s’afficher dans l’arbre · ✗ seulement si elle s’en servait vraiment'), T('✓ peut s’afficher dans l’arbre · ✗ seulement si ce nom servait vraiment'))))}
                    ${w?.id ? `<div class="enq-k-tools">${bad.map(x => (hand(x) ? `<span class="fisc-pc">✓ ${esc(T('« {mot} » est déjà dans ses variantes de nom.', {mot: x.w}))}</span>` : btn(`data-fd-rg="${esc(plat(x.w))}"`, esc(inVar(x) ? `↩ ${T('Retirer « {mot} » de ses variantes', {mot: x.w})}` : `＋ ${T('Ranger « {mot} » dans ses variantes', {mot: x.w})}`), `button small${inVar(x) ? ' secondary' : ''}`))).join('')}</div>` : ''}`); }
            const put = bad.filter(inVar), other = arr(w?.vars).filter(v => plat(v.last) && plat(v.last) !== plat(w?.last) && !bad.some(x => plat(x.w) === plat(v.last)));
            q('[data-fd-vars]').innerHTML = (w?.last ? `<p><b>${esc(w.last)}</b> <span class="fisc-st is-todo">${esc(T('son nom'))}</span></p>` : '') + put.map(x => `<p><b>${esc(x.w)}</b> <span class="fisc-st is-ask">${esc(typWord(D))}</span> <span class="fisc-pc">${esc([noteOf(x.k, D, w), x.k === 'lu' ? num : ''].filter(Boolean).join(' · '))}</span></p>`).join('') + other.slice(0, 6).map(v => `<p><b>${esc(v.last)}</b> <span class="fisc-st is-off">${esc(v.type === 'misread' ? T('mauvaise lecture') : T('autre nom', {ctx: 'personne'}))}</span></p>`).join('');
            q('[data-fd-chips]').innerHTML = [...(w?.last ? [[w.last, 0]] : []), ...put.map(x => [x.w, 1]), ...other.slice(0, 6).map(v => [v.last, 0]), ...arr(w?.same).map(x => [x, 0])].map(([x, n]) => `<span${n ? ' class="is-new"' : ''}>${esc(x)}</span>`).join('');
            const pn = q('[data-fd-pnote]'); pn.textContent = nt(own.kind === 'inv' ? T('Dans le texte de l’enquête, tu écris {num} : c’est un lien vers la pièce. À la fin du rapport, la liste des pièces se fait toute seule, dans l’ordre.', {num: num || 'P1'}) : T('Dans une enquête, cette pièce reçoit un numéro (P1, P2…) et va dans le rapport.'));
            q('[data-fd-cls]').hidden = D.fer !== 'seul'; const nf = q('[name="fd-n"]'); if (nf) nf.disabled = !st.fix || D.st === 'abs';
            const see = q('[data-fd-see]'), line = see.querySelector('.fisc-line'); // l'image déjà là est gardée : elle ne clignote pas pendant qu'on écrit
            see.innerHTML = !D.st ? empty('🧾', T('Dis ce qu’il y a au bout de la ligne : le bloc se dessine ici.')) : tab === 'piece' && D.st !== 'abs' ? pieceHtml(D, w, {num, title: D.title}) : `<div class="fisc-card"><p class="fisc-card-h"><b>🧾 ${esc(D.title || TITLE())}</b>${badge(D, num)}</p>${blockBody(D, w, {ro: true, see: true})}</div>`;
            const now = see.querySelector('.fisc-line'); if (line && now && line.outerHTML === now.outerHTML) now.replaceWith(line);
        }
        build(); seek();
        /* 🏛 le bureau se remplit tout seul, s'il est écrit pour la commune de son décès (« Quel bureau pour quelle commune ? ») */
        const fillBur = async () => {
            if (D.bureau || !st.who?.id || !ext.greffes?.ensureBur) return;
            try {
                const u = await ext.greffes.ensureBur(), all = await u.load(), me = all.people.find(x => x.id === Number(st.who.id)), pl = me && all.places[me.place]; if (!pl) return;
                const r = u.find('enr', pl.name, me.y); if (r.state !== 'ok' || D.bureau || !dlg.isConnected) return;
                D.bureau = r.list[0].office.alias || r.list[0].office.name; if (!D.cote) D.cote = r.list[0].office.cote || ''; build();
                box.querySelector('[name="bureau"]')?.closest('label')?.insertAdjacentHTML('beforeend', `<small class="fisc-pc">${esc(T('Repris de « Quel bureau pour quelle commune ? » ({c}).', {c: pl.name}))}</small>`);
            } catch (_) {}
        };
        fillBur();

        box.addEventListener('input', ev => {
            const t = ev.target, k = t.dataset.fdLu2 !== undefined ? 'lu' : t.name;
            if (t.dataset.fdXv !== undefined) { const o = model(D).own.find(x => x.n === t.dataset.fdXv); D.xv = [...arr(D.xv).filter(x => x.n !== t.dataset.fdXv), ...(t.value.trim() ? [{n: t.dataset.fdXv, p: o?.p || '', v: t.value}] : [])]; return paint(); }
            if (t.name === 'fd-an') { const y = yearIn(t.value); if (y) D.ind.don = String(y); return paint(); }
            if (k in AUTO) { const v = t.value.trim(); D[k] = v === AUTO[k]().trim() ? '' : t.value.slice(0, MAX[k]); paint(); }
            else if (k === 'title') { D.title = t.value; paint(); }
            else if (k === 'fd-n') { st.n = Math.max(0, Math.round(Number(t.value)) || 0); paint(); }
            else if (k in MAX) { D[k] = t.value; paint(); }
        });
        box.addEventListener('change', ev => {
            const t = ev.target, d = t.dataset;
            if (d.fdOn) return setModel(m => { m.off = t.checked ? m.off.filter(k => k !== d.fdOn) : [...m.off, d.fdOn]; });
            if (d.fdAbr !== undefined) return setModel(m => { m.abr = t.value; });
            if (t.name === 'fd-mv') return setModel(m => { m.mv = t.value; });
            if (t.name === 'bureau') return build();
            if (d.fdWatch) return setInd(R => { R.off = t.checked ? R.off.filter(k => k !== d.fdWatch) : [...R.off, d.fdWatch]; });
            if (d.fdPoids) return setInd(R => { const n = Math.max(0, Math.min(9, Number(t.value) || 0)), o = R.own.find(x => x.id === d.fdPoids); if (o) o.w = n; else R.poids[d.fdPoids] = n; });
            if (d.fdAnnees !== undefined) return setInd(R => { R.annees = Number(t.value) || 10; });
            if (d.fdMot !== undefined) return setInd(R => { R.mot = t.value.trim(); });
            if (d.fdRouvre !== undefined) return setInd(R => { R.rouvre = t.checked; });
            if (t.name === 'fd-ind') { D.ind[t.value] = t.checked ? (t.value === 'don' && yearIn(D.ind.don) ? D.ind.don : '1') : '0'; return paint(); }
            if (t.name === 'fd-st') { D.st = t.value; D.concl = ''; D.dit = ''; } else if (t.name === 'fd-ou') D.ou = t.value; else if (t.name === 'fd-fer') { D.fer = t.value; D.re = {}; } else if (t.name === 'fd-typ') D.typ = t.value;
            else if (t.name === 'fd-show') D.show[t.value] = t.checked; else if (t.name === 'fd-cl') { D.cl[t.value] = t.checked; delete D.re[t.value]; }
            else if (t.name === 'fd-nst') st.nst = t.value; else if (t.name === 'fd-fix') { st.fix = Number(t.value); if (!st.fix) { st.n = own.num || arr(own.P?.list).length + 1; box.querySelector('[name="fd-n"]').value = st.n; } }
            else return; paint(); if (t.name === 'fd-st') seek();
        });
        box.addEventListener('picker-change', async ev => {
            if (ev.detail?.name !== 'fd-p') return; const it = ev.detail.item, id = Number(it?.id) || 0;
            D.p = id && id !== own.person ? {id, n: String(it.title || it.name || '').slice(0, 120)} : {id: 0, n: ''}; st.who = await whoNow(D.p.id || own.person); st.rg = {}; build();
        });
        box.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t) return; const d = t.dataset;
            if (d.fdGo) return show(d.fdGo);
            const move = d.fdUp || d.fdDown;
            if (move) return setModel(m => { const i = m.order.indexOf(move), j = i + (d.fdUp ? -1 : 1); if (j >= 0 && j < m.order.length) [m.order[i], m.order[j]] = [m.order[j], m.order[i]]; });
            if (d.fdAddown !== undefined) { const n = box.querySelector('[data-fd-on-n]').value.trim(), p = box.querySelector('[data-fd-on-p]').value.trim(); if (!n) return UI().fail?.(box.querySelector('[data-fd-on-n]'), T('Donne un nom à ta case.')); return setModel(m => { m.own = [...m.own.filter(o => o.n !== n), {n, p}]; }); }
            if (d.fdUnown !== undefined) return setModel(m => { m.own.splice(Number(d.fdUnown), 1); });
            if (d.fdModel0 !== undefined) { const all = stored('genealogie-fisc-cases'), b = obj(all.b); delete b[bkey(D)]; delete b._; keep('genealogie-fisc-cases', {b}); return build(); }
            if (d.fdAddind !== undefined) { const n = box.querySelector('[data-fd-indn]').value.trim(), piste = box.querySelector('[data-fd-indp]').value; if (!n) return UI().fail?.(box.querySelector('[data-fd-indn]'), T('Donne un nom à ton indice.')); return setInd(R => { R.own.push({id: `u_${Date.now().toString(36)}`, n, w: 1, piste}); }); }
            if (d.fdUnind) return setInd(R => { R.own = R.own.filter(o => o.id !== d.fdUnind); });
            if (d.fdInd0 !== undefined) { keep('genealogie-fisc-neant', {}); return build(); }
            if (d.fdAuto) { D[d.fdAuto] = ''; return paint(); }
            if (d.fdRg) { const x = badWords(D, st.who).find(y => plat(y.w) === d.fdRg); if (x) { st.rg[d.fdRg] = !(d.fdRg in st.rg ? st.rg[d.fdRg] : !!varOf(x.w, st.who)); paint(); box.querySelector(`[data-fd-rg="${CSS.escape(d.fdRg)}"]`)?.focus(); } return; }
            if (d.fdNoimg !== undefined) { Object.assign(D, {mid: 0, f: '', iw: 0, ih: 0, crop: null}); return paint(); }
            if (d.fdImg !== undefined) {
                const pick = P().openMediaPicker || A().openMediaPicker; if (!pick) return toast(T('Le choix des médias n’est pas disponible.'), 'error');
                const it = await pick({types: ['image'], title: T('L’image de la ligne')}); if (!it || !Number(it.id)) return;
                const f = String(it.filename || it.f || ''), [iw, ih] = f ? await natural(f) : [0, 0]; Object.assign(D, {mid: Number(it.id), f, iw, ih, crop: null}); return paint();
            }
            if (d.fdCrop !== undefined) {
                if (!D.iw || !D.ih) { const [iw, ih] = await natural(D.f); D.iw = iw; D.ih = ih; }
                return ext.blocsCommuns4?.rectDialog?.(kit, {f: D.f}, {eyebrow: T('L’IMAGE'), title: `✂ ${T('Découper la ligne')}`, rect: D.crop || [0, .4, 1, .2], ok: r => { D.crop = r; paint(); }});
            }
            if (d.fdReset !== undefined) { const b = blank(); Object.assign(D, {title: TITLE(), ou: own.kind === 'inv' ? 'enq' : 'fiche', coul: '', fer: b.fer, re: {}, cl: b.cl, mot: '', show: b.show, typ: b.typ, ptitre: '', dit: '', concl: ''}); if (own.page) { st.nst = 'P'; st.fix = 1; } build(); return toast(T('Tout est remis comme au départ : enregistre pour le garder.')); }
            return undefined;
        });
        let going = false;
        form.addEventListener('submit', async ev => {
            ev.preventDefault(); if (going) return;
            if (!D.st) { show('ligne'); return UI().fail?.(box.querySelector('[name="fd-st"]'), T('Dis ce qu’il y a au bout de la ligne.')); }
            let pz = null;
            if (own.page) {
                const had = own.num || 0, piece = D.st !== 'abs', used = arr(own.P.list).find(x => Number(x.n) === st.n && x.k !== `c:${own.id}`);
                if (piece && st.fix && (!(st.n >= 1 && st.n <= 999) || used)) { show('regl'); box.querySelector('[data-fd-adv]').open = true; return UI().fail?.(box.querySelector('[name="fd-n"]'), used ? T('Une autre pièce a déjà ce numéro.') : T('Un numéro entre 1 et 999.')); }
                if (st.nst !== own.P.st || st.fix !== (Number(own.P.fix) ? 1 : 0) || (piece && st.fix && st.n !== (had || nextNum(own.P)))) pz = {st: st.nst, fix: st.fix, n: piece && st.fix ? st.n : 0};
            }
            const pv = poor(D, st.who); if (pv?.score > 0 && indSettings().rouvre) pv.reopen.forEach(k => { if (isClosed(D, k)) D.re[k] = 1; });
            const next = {...D, title: String(D.title || '').trim() || TITLE()}; ['veuf', 'her', 'test', 'scel', 'tut', 'age', 'lu', 'bureau', 'cote', 'img', 'cert', 'par', 'ddecl', 'num', 'val', 'yrs', 'arch', 'tab', 'mot', 'acte', 'liste', 'index', 'ptitre', 'dit', 'concl'].forEach(k => { next[k] = String(next[k] || '').trim(); });
            going = true; const ok = form.querySelector('[data-ok]'); if (ok) ok.disabled = true;
            const done = await store({...own, who: st.who, who0: own.who, pid: Number(st.who?.id) || 0}, next, {rg: st.rg, pz, msg: T('« {t} » enregistré', {t: next.title})});
            going = false; if (ok) ok.disabled = false; if (done) dlg.close();
            const auto = done && model(next).mv === 'seul' ? cases(next, st.who).find(x => x.k === 'veuf' && x.evt) : null;
            if (auto) writeEvt(auto.evt, ref(next, st.who)).catch(e => toast(e.message, 'error'));
        });
        return dlg;
    }

    /* ═════════════════════ LES BRANCHEMENTS ═════════════════════ */
    const KINDS = {fisc: ['🧾', 'La mort vue par le fisc']};
    const LIB = [['fisc', 'La table des décès du bureau : les pistes qu’elle ferme, celles qu’elle ouvre, et la pièce du rapport']];
    /** 🗂 dans un modèle : les réglages du bloc, pas la ligne (comme fd_model, lib/fisc_deces.php) */
    const skeleton = c => { const x = norm(c), b = blank(); ['ou', 'coul', 'fer', 'typ', 'show', 'cl', 'mot'].forEach(k => { b[k] = x[k]; }); return b; };

    /** le clic sur « P9 » : l'image en grand, ou le bloc de la pièce (la pièce dans une fenêtre s'il est caché ou plié) */
    function goPiece(page, H, n) {
        const Pz = H.pieces?.() || {}, k = String(arr(Pz.list).find(x => Number(x.n) === n)?.k || ''), key = k.slice(2);
        if (k[0] === 'm') { const m = arr(H.media?.()).find(x => Number(x.id) === Number(key)); if (m) A().openLightbox?.([m], 0, kiosk()); return; }
        const c0 = H.getC(key), ap = c0?.kind === 'archive'; if ((!kindFisc(c0) && !ap) || c0.hid) return; // 🗃 ap : une archive qui parle, elle aussi une pièce (app-archives-parlent.js)
        const blk = page.querySelector(`[data-enq-blk="${CSS.escape(key)}"]`);
        if (blk && (ap || (!blk.closest('[hidden], .is-folded') && norm(c0).ou !== 'fiche'))) { blk.scrollIntoView({block: 'start', behavior: 'smooth'}); blk.classList.add('enq-flash'); setTimeout(() => blk.classList.remove('enq-flash'), 1600); return; } if (ap) return;
        const c = norm(c0); H.dialog('fisc-dlg', T('ENQUÊTE'), `🧾 ${T('La pièce')}`, pieceHtml(c, WHO.get(pidOf(c, H)) || null, {num: numLabel(Pz.st, n), title: c0.title}), {okLabel: ''});
    }

    /* ── 🕵️ la page de l'enquête ── */
    function bind(page, H, {rerender, refOf, ro}) {
        if (H.host !== 'enquete') return;
        const asked = new Set(), refs = () => [...page.querySelectorAll('[data-enq-cbody]')].map(el => el.dataset.enqCbody).filter(r => kindFisc(H.getC(r)));
        const hydrate = () => refs().forEach(ref => {
            const c0 = H.getC(ref), c = norm(c0), pid = pidOf(c, H), Pz = H.pieces?.() || {}, h = page.querySelector(`[data-enq-blk="${CSS.escape(ref)}"] .enq-blk-head h3`);
            if (h) { h.querySelector('.fisc-num')?.remove(); h.insertAdjacentHTML('beforeend', badge(c, numLabel(Pz.st, numOf(Pz, `c:${ref}`)))); }
            if (!pid || asked.has(pid)) return; asked.add(pid); // relue une fois à chaque page ; redessinée seulement si quelque chose a changé
            const had = WHO.has(pid), was = JSON.stringify(WHO.get(pid) ?? null);
            loadWho(pid).then(w => { if (page.isConnected && (!had || JSON.stringify(w) !== was)) refs().filter(r => pidOf(norm(H.getC(r)), H) === pid).forEach(rerender); });
        });
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        page.addEventListener('click', ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return; const d = t.dataset;
            if (d.enqPiece) { ev.preventDefault(); return goPiece(page, H, Number(d.enqPiece)); }
            const ref = refOf(t); if (!ref || !kindFisc(H.getC(ref))) return;
            if (d.fdPerson) { ev.preventDefault(); return A().openPersonById?.(Number(d.fdPerson)); }
            const own = ownPage(H, ref); if (!own) return;
            if (d.fdAdd !== undefined) { ev.preventDefault(); const x = opened(own.c, own.who)[Number(d.fdAdd)]; if (x && !ro()) { t.disabled = true; H.addPiste?.({kind: 'lead', title: x.t, url: '', notes: x.d}); } return; }
            if (onClick(t, own)) ev.preventDefault();
        });
    }
    /** avant d'écrire le rapport : les personnes de ces blocs, relues */
    const prep = (list, H) => Promise.all(arr(list).filter(kindFisc).map(c => loadWho(pidOf(norm(c), H, true))));

    /* ── 🗑 14 · 🧭 1 · 🤲 16 : ce que les autres blocs de l'enquête y lisent (heritage-blocs-enquetes-2.js et 2b.js) ── */
    const fiscOf = (H, plain) => arr((plain && H?.rpt?.()) ? H.rpt().custom : obj(H?.ctx?.()).custom).filter(c => kindFisc(c) && !c.hid && c.st);
    /** les pistes fermées par une ligne « néant » : [{what, why, num, title}] */
    const closedRows = (H, plain = false) => fiscOf(H, plain).flatMap(c0 => { const c = norm(c0), Pz = (plain && H.rpt?.() ? H.rpt().pieces : H.pieces?.()) || {}; return closable(c, null).filter(x => isClosed(c, x.k)).map(x => ({what: x.t, why: x.why, num: numLabel(Pz.st, numOf(Pz, `c:${c0.id}`)), title: c0.title || TITLE()})); });
    /** les pistes qu'une ligne ouvre, pas encore dans le journal : [texte] */
    const openRows = H => { const have = new Set(arr(obj(H?.ctx?.()).items).map(i => plat(i.title))); return fiscOf(H).flatMap(c0 => { const c = norm(c0); return opened(c, WHO.get(pidOf(c, H)) || null).filter(x => !have.has(plat(x.t))).map(x => `${x.t} : ${x.d}`); }); };

    /* ── 🗂 la liste des pièces, à la fin du rapport (order : les blocs imprimés ; une pièce qui ne l'est pas reste dans la liste, sans lien) ── */
    async function listHtml(Pz, media, custom, pid, order = null) {
        const has = k => !order || order.includes(k); await Promise.all([...new Set(arr(custom).filter(kindFisc).map(c => Number(c.p?.id) || Number(pid) || 0))].map(loadWho));
        const rows = arr(Pz?.list).map(x => {
            const id = String(x.k).slice(2), num = numLabel(Pz.st, x.n);
            if (String(x.k)[0] === 'm') { const m = arr(media).find(y => Number(y.id) === Number(id)); return m ? [x.n, num, m.title || m.filename, '', has('pieces')] : null; }
            const c0 = arr(custom).find(y => y && y.id === id), ap = c0?.kind === 'archive' && !c0.hid ? ext.archivesParlent?.pieceOf?.(c0) : null; if (ap) return [x.n, num, ap.title, ap.ref, has(id)]; /* 🗃 une archive qui parle (app-archives-parlent.js) */ if (!kindFisc(c0) || c0.hid) return null;
            const c = norm(c0), who = WHO.get(Number(c.p.id) || Number(pid) || 0) || null; return who?.living || who?.private ? null : [x.n, num, c.ptitre || c0.title || TITLE(), ref(c, who), has(id)];
        }).filter(Boolean);
        return rows.length ? `<h2>🗂 ${esc(T('Liste des pièces'))}</h2><ul class="fisc-list">${rows.map(([n, num, t, s, on]) => `<li>${on ? `<a class="enq-piece" href="#piece-${Number(n)}">${esc(num)}</a>` : `<b>${esc(num)}</b>`} <b>${esc(t)}</b>${s ? ` <small>${esc(s)}</small>` : ''}</li>`).join('')}</ul>` : '';
    }
    const reportCss = '.fisc-piece{display:flex;gap:10pt;border:1.5pt solid #111;padding:7pt 9pt;margin:8pt 0;break-inside:avoid}.fisc-k{flex:none;align-self:flex-start;min-width:26pt;padding:3pt 5pt;text-align:center;font:bold 17pt/1.2 sans-serif;color:var(--fdi,#fff);background:var(--fdc,#055dff);-webkit-print-color-adjust:exact;print-color-adjust:exact}.fisc-k.is-long{font-size:12pt}.fisc-b{flex:1;min-width:0}.fisc-b h3{margin:0 0 2pt;font-size:12.5pt}.fisc-rf{font-size:9pt;color:#444}'
        + '.fisc-line{margin:4pt 0}.fisc-line .enq-k-crop,.fisc-line img{display:block;max-width:100%;max-height:45mm;border:1px solid #111}.fisc-line .enq-k-crop{width:100%}.fisc-list{list-style:none;margin:4pt 0;padding:0}.fisc-list li{margin:2pt 0}.enq-piece{color:#0645ad;font-weight:bold;text-decoration:none}.fisc-num{display:inline-block;padding:0 4pt;font:bold 8.5pt sans-serif;color:#fff;background:#055dff;-webkit-print-color-adjust:exact;print-color-adjust:exact}';

    const X = ext.blocsCommuns;
    if (X?.add) X.add({KINDS, HOSTS: {fisc: ['enquete']}, GROUP: {fisc: 'sourcer'}, ENQ_GROUP: {fisc: 'search'}, LIB, NOPART: ['fisc'], NOHEAD: ['fisc'], WIDE: ['fisc'], fresh: blank, skeleton, body: enqBody, bind, prep, reportCss});

    /* ═════════════════════ 👤 LA FICHE ═════════════════════ */
    const KEY = 'fisc', SHEET = new Map(); // ce que chaque fiche dessinée montre (la fiche ouverte, ou un encart du tableau de bord)
    const sheetList = detail => arr(detail?.fisc?.list).filter(x => Number(x.on) === 1);
    /** une fiche de personne décédée (ou « à vérifier »), pas verrouillée, pas en consultation */
    const canAdd = d => !!Number(d?.person?.id) && d.person.kind !== 'animal' && d.person.living_status !== 'living' && !Number(d.person.is_locked) && !kiosk();
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks[KEY] = (index, detail, {isLocked = false} = {}) => {
        const who = detail?.fisc?.who, list = sheetList(detail); if (!who || !list.length) return '';
        const pid = Number(who.id), ro = kiosk() || isLocked; SHEET.set(pid, {who, list}); WHO.set(pid, who); OLD.delete(pid);
        const one = x => {
            const c = norm(x.c), num = x.src === 'inv' ? numLabel(x.st, x.n) : '', title = x.c.title || TITLE();
            const head = `${list.length > 1 || title !== TITLE() ? `<h4>${esc(x.c.icon || '🧾')} ${esc(title)}</h4>` : ''}${badge(c, num)}${x.src === 'inv' ? `<button type="button" class="table-link" data-fd-inv="${Number(x.inv)}">🕵️ ${esc(T('De l’enquête « {t} »', {t: x.title}))}</button>` : ''}`;
            const more = ro || x.src !== 'row' ? '' : btn('data-fd-toinv', `🕵️ ${esc(T('Mettre dans une enquête…'))}`) + btn('data-fd-del', `× ${esc(T('Retirer', {ctx: 'fiche'}))}`);
            return nb(`<article class="fisc-one" data-fd-one="${esc(`${x.src}:${x.inv}:${x.id}`)}" data-fd-pid="${pid}">${head ? `<header class="fisc-one-h">${head}</header>` : ''}${blockBody(c, who, {ro, key: `fiche:${x.src}:${x.id}`, num, inv: x.src === 'inv'})}${ro ? '' : toolsHtml(c, more)}</article>`);
        };
        return A().card(index, `🧾 ${TITLE()}`, list.length > 1 ? list.length : '', list.map(one).join(''), 'span-12', canAdd(detail) ? btn('data-fd-new', `＋ ${esc(T('Une ligne'))}`) : '');
    };
    /** 🪪 « Variantes de nom » du bloc Identité (app.js) : son nom, puis ce que le fisc ou un index a mal lu, et d'où ça vient */
    function variantsHtml(detail) {
        const last = String(detail?.person?.last_name || '').trim(), list = arr(obj(detail?.fisc).list), from = v => list.find(x => Number(obj(x.c).vid) === Number(v.id));
        const rows = arr(detail?.variants).filter(v => (v.type === 'misread' || from(v)) && String(v.last_name || '').trim()); if (!last || !rows.length) return '';
        const row = (w, cls, tag, note = '') => `<article class="identity-variant-item"><strong>${esc(w)}</strong><small><span class="fisc-st ${cls}">${esc(tag)}</span>${esc(note)}</small></article>`;
        const bad = rows.filter(v => v.type === 'misread');
        return nb(row(last, 'is-todo', T('son nom')) + rows.map(v => { const x = from(v); return row(String(v.last_name).trim(), 'is-ask', v.type === 'misread' ? T('mauvaise lecture') : T('autre nom porté'), [v.source_note || v.date_text, x ? numLabel(x.st, x.n) : ''].filter(Boolean).join(' · ')); }).join('')
            + (bad.length ? `<p class="fisc-pc">${esc(T('Les recherches essaient aussi {mots}. Son nom reste {nom} partout.', {mots: bad.map(v => `« ${v.last_name} »`).join(', '), nom: last}))}</p>` : ''));
    }
    const addBlock = () => { const B = A().defaultPersonBlocks; if (!Array.isArray(B) || B.some(b => b[0] === KEY)) return; const i = B.findIndex(b => b[0] === 'probate'); B.splice(i < 0 ? B.length : i + 1, 0, [KEY, '🧾 La mort vue par le fisc']); const sp = A().defaultPersonBlockSpans; if (sp && typeof sp === 'object') sp[KEY] ||= '12'; };
    addBlock(); doc.addEventListener('DOMContentLoaded', addBlock, {once: true});
    const goInv = id => { const st = A().state; if (!st || !Number(id)) return; st.enquetesTab = 'enquetes'; st.currentInvestigationId = Number(id); st.investigationFolderId = 0; A().setModule?.('enquetes'); };
    doc.addEventListener('click', async ev => {
        const t = ev.target.closest?.('[data-fd-one] button, [data-fd-new]'); if (!t) return; const d = t.dataset;
        if (d.fdNew !== undefined) { ev.preventDefault(); const p = A().state?.currentPerson; if (canAdd(p)) openAdd({id: Number(p.person.id)}); return; }
        const el = t.closest('[data-fd-one]'), S = SHEET.get(Number(el.dataset.fdPid)), x = arr(S?.list).find(y => `${y.src}:${y.inv}:${y.id}` === el.dataset.fdOne); if (!x) return;
        if (d.fdInv) { ev.preventDefault(); return goInv(d.fdInv); }
        const own = ownSheet(S.who, x);
        if (d.fdToinv !== undefined && !kiosk()) { ev.preventDefault(); return placeDialog({pid: own.pid, name: S.who.n, row: x.id, base: own.c}); }
        if (d.fdDel !== undefined && !kiosk()) {
            ev.preventDefault(); t.disabled = true; let gone = null;
            const del = async () => { gone = (await post('fisc_delete', {id: x.id})).row; await ext.refreshView?.(); };
            try { await del(); undoToast(T('« {t} » retiré de la fiche', {t: own.title || TITLE()}), {undo: async () => { await post('fisc_restore', {row: gone}); await ext.refreshView?.(); }, redo: del}); } catch (error) { t.disabled = false; toast(error.message, 'error'); }
            return;
        }
        if (onClick(t, own)) ev.preventDefault();
    });
    /** ＋ une ligne sur cette fiche (« ＋ Bloc », app-fiche-blocs-direct.js) ; onAdd, onUndo : montrer ou recacher le bloc */
    async function openAdd({id, onAdd = null, onUndo = null} = {}) {
        if (kiosk()) return null; const who = await loadWho(id); if (!who?.id) { toast(T('Personne introuvable : la fiche a peut-être été supprimée.'), 'error'); return null; }
        const own = ownSheet(who, {src: 'row', id: 0, c: {...blank(), ou: 'fiche'}}), write = own.write;
        own.write = async (next, msg, also) => { onAdd?.(); const ok = await write(next, msg, {undo: async () => { await also?.undo?.(); onUndo?.(); }, redo: async () => { await also?.redo?.(); onAdd?.(); }}); return ok; };
        return openDialog(own, 'ligne');
    }

    /* ═════════════════════ 🗃 UN DÉPOUILLEMENT « SUCCESSION » → 🧾 UNE PIÈCE ; 👤 une ligne de la fiche → une enquête ═════════════════════ */
    /** o : {base la ligne, pid et name (personne déjà choisie), folk [{id, n}] les personnes du dépouillement, row la ligne de la fiche qui s'en va} */
    function placeDialog(o) {
        const kit = ext.enqPerso?.hostKit?.(); if (!kit?.dialog || kiosk()) return null;
        const folk = arr(o.folk).slice(0, 8), st = {pid: Number(o.pid) || folk[0]?.id || 0, n: o.name || folk[0]?.n || '', list: null, end: o.base.st, inv: ''};
        const dlg = kit.dialog('fisc-dlg fisc-place', o.row ? T('FICHE', {ctx: 'record'}) : T('DÉPOUILLEMENT'), `🧾 ${o.row ? T('Mettre dans une enquête') : T('En faire une pièce')}`, '<div data-fd-pl></div>', {okLabel: T('Ajouter')}), form = dlg.querySelector('form'), box = dlg.querySelector('[data-fd-pl]');
        const newName = () => (st.n ? T('Que laissait {n} ?', {n: st.n}) : T('Que dit le fisc ?')).slice(0, 200);
        const draw = () => {
            const mine = arr(st.list).filter(i => Number(i.person_id) === st.pid), rest = arr(st.list).filter(i => Number(i.person_id) !== st.pid), opt = i => `<option value="${Number(i.id)}"${String(st.inv) === String(i.id) ? ' selected' : ''}>🕵️ ${esc(i.title)}</option>`;
            if (st.inv === '' && st.list) st.inv = mine[0] ? String(mine[0].id) : '0';
            box.innerHTML = nb(`${o.row || o.pid ? '' : group(T('De qui parle cette ligne ?'), folk.map(f => radio('fd-who', String(f.id), String(st.pid), f.n)).join('') + `<div class="fisc-pick">${P().pickerField ? P().pickerField({name: 'fd-pl-p', hiddenName: false, kind: 'person', animals: false, inline: true, placeholder: T('Une autre personne…'), value: st.pid && !folk.some(f => f.id === st.pid) ? {id: st.pid, title: st.n, kind: 'person'} : null}) : ''}</div>`)}
                ${o.row ? '' : group(T('Au bout de la ligne, il est écrit :'), radio('fd-end', 'neant', st.end, T('« Néant », avec un certificat d’indigence')) + radio('fd-end', 'decl', st.end, T('Une déclaration, avec sa date et son numéro')) + radio('fd-end', 'abs', st.end, T('Le nom n’est pas dans la table')))}
                ${st.pid ? `<label>${esc(T('Où la mettre ?'))}<select name="fd-inv"${st.list ? '' : ' disabled'}>${mine.map(opt).join('')}<option value="0"${st.inv === '0' ? ' selected' : ''}>＋ ${esc(T('Une nouvelle enquête'))}</option>${o.row ? '' : `<option value="fiche"${st.inv === 'fiche' ? ' selected' : ''}>👤 ${esc(T('Seulement sur la fiche de la personne'))}</option>`}${rest.length ? `<optgroup label="${esc(T('Les autres enquêtes'))}">${rest.slice(0, 300).map(opt).join('')}</optgroup>` : ''}</select></label>
                <label data-fd-new-t${st.inv === '0' ? '' : ' hidden'}>${esc(T('Titre de la nouvelle enquête'))}<input name="fd-title" maxlength="200" value="${esc(st.title ?? newName())}" autocomplete="off"></label>` : ''}
                <p class="fisc-pc">${esc(o.row ? T('Elle reste sur la fiche, et l’enquête lui donne un numéro de pièce.') : T('La cote, la page, l’image et le numéro de l’acte sont repris du dépouillement. Tu complètes ensuite avec « ✎ La ligne ».'))}</p>`);
        };
        draw();
        A().api('investigations', {status: 'all'}).then(r => { st.list = arr(r?.investigations); }, () => { st.list = []; }).then(() => { if (dlg.isConnected) draw(); });
        const setWho = (id, n) => { st.pid = Number(id) || 0; st.n = n || ''; st.inv = ''; st.title = undefined; draw(); box.querySelector('[name="fd-who"]:checked')?.focus(); };
        box.addEventListener('change', ev => { const t = ev.target; if (t.name === 'fd-who') setWho(t.value, folk.find(f => String(f.id) === t.value)?.n); else if (t.name === 'fd-end') st.end = t.value; else if (t.name === 'fd-inv') { st.inv = t.value; draw(); box.querySelector('[name="fd-inv"]')?.focus(); } });
        box.addEventListener('input', ev => { if (ev.target.name === 'fd-title') st.title = ev.target.value; });
        box.addEventListener('picker-change', ev => { if (ev.detail?.name !== 'fd-pl-p') return; const it = ev.detail.item; if (Number(it?.id)) setWho(it.id, it.title || it.name); else if (folk[0]) setWho(folk[0].id, folk[0].n); });
        let going = false;
        form.addEventListener('submit', async ev => {
            ev.preventDefault(); if (going) return; const fail = (sel, m) => UI().fail?.(box.querySelector(sel), m) ?? toast(m, 'error');
            if (!st.pid) return fail('input', T('Choisis la personne de cette ligne.'));
            if (!st.end) return fail('[name="fd-end"]', T('Dis ce qu’il y a au bout de la ligne.'));
            if (!st.list) return undefined; const title = String(st.title ?? newName()).trim(); if (st.inv === '0' && !title) return fail('[name="fd-title"]', T('Donne un titre à l’enquête.'));
            const data = {...only(o.base), st: st.end, title: TITLE(), icon: '🧾'}; if (st.end !== 'decl') data.num = '';
            going = true; const ok = form.querySelector('[data-ok]'); if (ok) ok.disabled = true;
            try {
                if (st.inv === 'fiche') {
                    let id = 0, row = null; const pid = st.pid; id = (await post('fisc_save', {person_id: pid, data: {...data, ou: 'fiche'}})).id; dlg.close(); OLD.add(pid); A().openPersonById?.(pid);
                    return undoToast(T('« {t} » ajouté sur la fiche de {n}', {t: TITLE(), n: st.n}), {undo: async () => { row = (await post('fisc_delete', {id})).row; await ext.refreshView?.(); }, redo: async () => { await post('fisc_restore', {row}); await ext.refreshView?.(); }});
                }
                const send = () => post('fisc_add', {investigation_id: Number(st.inv), title, question: st.n ? T('Que laissait {n} à sa mort ?', {n: st.n}) : '', person_id: st.pid, ...(o.row ? {row: o.row} : {data})});
                let r = await send(); dlg.close(); goInv(r.investigation_id);
                const back = async () => { const was = r; await post('fisc_drop', {investigation_id: r.investigation_id, block: r.block, created: r.created, row: r.row || null, bin: r.bin}); const s = A().state; if (was.created && s && Number(s.currentInvestigationId) === Number(was.investigation_id)) { s.currentInvestigationId = 0; } await A().refreshScreen?.(); };
                return undoToast(T('« {t} » ajouté à l’enquête', {t: TITLE()}), {undo: back, redo: async () => { r = await send(); goInv(r.investigation_id); }});
            } catch (error) { going = false; if (ok) ok.disabled = false; toast(error.message, 'error'); return undefined; }
        });
        return dlg;
    }
    /** 🧾 « En faire une pièce » (Recherches → Dépouillements, app-recherche.js) */
    async function fromDigest(row) {
        if (kiosk() || !row) return null; const seen = new Set();
        const folk = [...arr(row.people).map(p => ({id: Number(p.person_id), n: p.person_name})), ...arr(row.sought).map(p => ({id: Number(p.id), n: p.title || [p.first_name, p.last_name].filter(Boolean).join(' ')}))].filter(p => p.id && !seen.has(p.id) && seen.add(p.id));
        const base = fromRow(row); if (base.f) [base.iw, base.ih] = await natural(base.f);
        return placeDialog({folk, base});
    }

    ext.fiscDeces = {...core, KINDS, LIB, closedRows, openRows, listHtml, pieceHtml, reportCss, variantsHtml, canAdd, openAdd, openDialog, ownSheet, fromDigest, placeDialog};
})(typeof window !== 'undefined' ? window : globalThis);
