/* LCNDA — 🂡 Jeux de cartes à plusieurs, septième série : 🌍 les cartes des pays de la famille — 😉 Mus, 🇮🇹 Briscola, 🇩🇪 Skat, 🪵 Cribbage, 🇪🇸 Tute.
 * Les règles sont dans app-jeu-cartes-regles7.js et 7b.js (sans écran, testées dans Node). Ici, en quatre parties qui ne se mélangent pas :
 *  1. l'allure choisie (LOOK) et ce qu'une carte doit montrer (carteDe) ;
 *  2. les dessins, à plat : la carte est celle de tous les jeux de l'app (.pc-card, jeux-patience.css), seuls les signes du pays sont à elle ; la planche du cribbage ;
 *  3. les réglages, avec un aperçu (« la main se distribue »), et les phrases qui guident la personne (aide, rangees : sans écran, testées dans Node) ;
 *  4. la table : même cadre que les autres jeux de cartes (app-jeu-cartes.js passe la main : def.ui.table).
 * Les figures peuvent porter la photo ou les initiales des ancêtres (jamais un vivant ni une fiche confidentielle). window.LCNDA_CARTES7 : pour les essais.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const C = () => root.LCNDA_CARTES, J = () => root.LCNDA_JEUX_FAMILLE, Pl = () => root.LCNDA_JEUX_PLATEAU;
    if (!C() || !C().serie7) return;
    const S7 = C().serie7, KEYS = S7.KEYS.filter(k => C().get(k));
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : S7.i18n(s, v)), escH = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));

    /* ═════ 1. L'allure : tapis et cartes (les réglages c7… de la partie) ═════ */
    const MOTIFS = [['uni', 'Uni'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['points', 'Points'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['damier', 'Damier'], ['ondes', 'Ondes']], VERT = '#198754';
    const un = (v, list) => (list.includes(v) ? v : list[0]);
    /** l'allure des cartes du jeu k. « Quatre teintes » : oui au départ pour les cartes du pays (comme l'aluette et la scopa), non pour les françaises (rouges et noires, comme partout) */
    const LOOK = (c, k) => {
        const fr = k === 'cribbage' || c.c7Suits === 'fr';
        return {mat: un(c.c7Mat, ['page', 'mien']), matc: /^#[0-9a-f]{6}$/i.test(c.c7MatC || '') ? c.c7MatC : VERT, motif: un(c.c7Motif, MOTIFS.map(x => x[0])), big: !!c.c7Big, form: un(c.c7Form, ['hautes', 'larges']), coin: un(c.c7Corner, ['ronds', 'droits']),
            quatre: fr ? !!c.c7FourF : c.c7Four !== false, pays: !!c.c7Names, fr, bouge: c.c7Move !== 'rien'};
    };
    const RATIO = {hautes: 1.4, larges: 1.2}; // 1.4 : la forme de toutes les cartes de l'app
    /** la couleur d'une enseigne : les classes des cartes de l'app (is-red ; cx6-s0 or, s1 rouge, s2 bleu, s3 vert), '' pour le noir */
    const TEINTES = {es: ['cx6-s0', 'cx6-s1', 'cx6-s2', 'cx6-s3'], de: ['is-red', 'cx6-s0', 'cx6-s3', ''], fr: ['is-red', 'cx6-s2', '', 'cx6-s3']}, teinte = (e, L) => (L.quatre ? TEINTES[e.jeu][e.k] : e.k < 2 ? 'is-red' : '');
    /** la clé du portrait d'une figure dans g.faces (« 14-0 » : Roi de la première couleur), ou '' */
    function cleFace(st, c) {
        const role = S7.role(st, c), rang = (C().get(st.k)?.tarotFaces ? {R: 14, D: 13, O: 12, C: 12, V: 11} : {R: 13, D: 12, V: 11})[role]; return rang ? `${rang}-${c.s}` : '';
    }
    /** ce que la carte c doit montrer : son enseigne e {jeu, k}, sa teinte (une classe), sa marque mk (« 7 », « R »), et pour une figure son nom
     *  (« Roi », ou « Rey » dans la langue du pays) et l'ancêtre qui la porte (who) */
    function carteDe(st, c, L, faces) {
        const cle = cleFace(st, c), e = S7.enseigne(st, c.s);
        return {e, teinte: teinte(e, L), mk: S7.marque(st, c), nom: cle ? S7.valeur(st, c) : '', who: (cle && faces?.[cle]) || null};
    }

    /* ═════ 2. Les dessins, à plat ═════ */
    /** les signes des pays : deux ou trois formes, une couleur (celle de la carte) et le noir ; ils se lisent à 12 px */
    const APLAT = 'fill="currentColor" stroke="#111" stroke-width="1.3"', NOIR = 'fill="#111"', SIGNES = {
        es: [`<circle cx="8" cy="8" r="6.7" ${APLAT}/><circle cx="8" cy="8" r="3.4" fill="none" stroke="#111" stroke-width="1.3"/>`,
            `<path d="M2.4 1.7h11.2v3a5.6 5.6 0 0 1-11.2 0z" ${APLAT}/><path d="M7 10h2v3h3.4v2.3H3.6V13H7z" ${NOIR}/>`,
            `<path d="M8 1l1.9 2.6v6.6H6.1V3.6z" ${APLAT}/><path d="M2.8 9.4h10.4v2h-4v3.9H6.8v-3.9h-4z" ${NOIR}/>`,
            `<path d="M10.2 4.2l3-1.9 1 1.7-3.6 2.2zM5.6 8.6L2.4 6.7l1-1.7 2.6 1.5z" ${NOIR}/><path d="M5 1.4h6L9.9 14.6H6.1z" ${APLAT}/>`],
        de: [`<path d="M8 14.4C3.6 11 1.3 8.4 1.3 5.4 1.3 3.2 2.9 1.8 4.7 1.8c1.4 0 2.6.8 3.3 2.2.7-1.4 1.9-2.2 3.3-2.2 1.8 0 3.4 1.4 3.4 3.6 0 3-2.3 5.6-6.7 9z" ${APLAT}/>`,
            `<path d="M6.4.5h3.2v3H6.4z" ${NOIR}/><circle cx="8" cy="9" r="5.9" ${APLAT}/><path d="M2.2 7.6h11.6v1.7H9v5.4H7V9.3H2.2z" ${NOIR}/>`,
            `<path d="M8 1.2c3.4 2.9 6 5 6 7.8 0 1.9-1.4 3.1-3 3.1-1.3 0-2.3-.6-3-1.6-.7 1-1.7 1.6-3 1.6-1.6 0-3-1.2-3-3.1 0-2.8 2.6-4.9 6-7.8z" ${APLAT}/><path d="M7.2 5h1.6v10.4H7.2z" ${NOIR}/>`,
            `<path d="M3.4 8h9.2c0 3.4-1.9 5.6-4.6 7-2.7-1.4-4.6-3.6-4.6-7z" ${APLAT}/><path d="M1.8 6.7C1.8 4.1 4.2 2.7 7.1 2.6V.6h1.8v2c2.9.1 5.3 1.5 5.3 4.1z" ${NOIR}/>`]}, SUIT = ['♥', '♦', '♠', '♣'];
    const signe = e => (e.jeu === 'fr' ? SUIT[e.k] : `<svg class="cx7-s" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${SIGNES[e.jeu][e.k]}</svg>`);
    /** l'intérieur d'une carte, avec les morceaux des autres jeux (.pc-c, .pc-mid, .cx-por) ; portrait(who) : la photo ou les initiales.
     *  Un ancêtre prend tout le bas de la carte, avec son prénom : la marque d'en bas lui laisse la place */
    function face({e, mk, nom, who}, portrait) {
        const s = signe(e), coin = `${escH(mk)}<i>${s}</i>`;
        return `<span class="pc-c">${coin}</span>${nom ? `<em class="cx7-role">${escH(nom)}</em>` : ''}${who ? `<span class="pc-mid cx7-fig"><span class="cx-por">${portrait ? portrait(who) : ''}<small>${escH(who.first || who.name || '')}</small></span></span>` : `<span class="pc-mid">${nom ? `<b>${escH(mk)}</b>` : s}</span><span class="pc-c pc-c2">${coin}</span>`}`;
    }
    /** la planche du cribbage, w de large : deux pistes de petits ronds qui serpentent, un repère tous les 10 ; deux pions ronds par joueur : le petit où il était, le grand où il est */
    function planche(w, {but, fiches, couleurs}) {
        const rangs = but > 61 ? 3 : 2, par = (but - 1) / rangs, dx = (w - 26) / (par + 2.4), bord = 13 + 1.7 * dx, r = Math.max(2, Math.min(4, dx * .3)), R = Math.max(5.5, Math.min(9, dx * .62)), e = 2 * R + 4, lig = e + 2 * R + 17, h = Math.round(rangs * lig + 8), f = x => Math.round(x * 10) / 10;
        const haut = q => R + 18 + q * lig, fin = rangs % 2 ? w - bord + dx * 1.7 : bord - dx * 1.7, col = n => { const q = Math.floor((n - 1) / par), x = bord + dx * ((n - 1) % par); return q % 2 ? w - x : x; };
        /** la piste du dehors passe dedans au rang suivant : elles ne se croisent jamais */
        const y = (p, q) => haut(q) + e * ((p + q) % 2), ou = (p, n) => (n >= but ? [fin, haut(rangs - 1) + e / 2] : n <= 0 ? [bord - dx * 1.7, y(p, 0)] : [col(n), y(p, Math.floor((n - 1) / par))]);
        let out = '';
        for (const p of [0, 1]) { // le chemin de chacun, à sa couleur
            let d = `M${f(bord - dx * 1.7)} ${f(y(p, 0))}`; for (let q = 0; q < rangs - 1; q++) { const x = q % 2 ? bord - dx * ((p + q) % 2 ? .8 : 1.7) : w - bord + dx * ((p + q) % 2 ? .8 : 1.7); d += `H${f(x)}V${f(y(p, q + 1))}`; }
            out += `<path d="${d}H${f(fin)}V${f(haut(rangs - 1) + e / 2)}" fill="none" stroke="${couleurs[p]}" stroke-width="2"/>`;
            for (let q = 0; q < rangs; q++) for (const [cls, k] of [['cx7-tn', 2 * r], ['cx7-tb', 2 * r - 2]]) out += `<path class="${cls}" d="M${f(bord)} ${f(y(p, q))}h${f(dx * (par - 1) + .4)}" stroke-width="${f(k)}" stroke-dasharray="0 ${dx.toFixed(4)}"/>`;
            out += `<circle class="cx7-tv" cx="${f(bord - dx * 1.7)}" cy="${f(y(p, 0))}" r="${f(r)}"/>`;
        }
        for (let n = 10; n < but; n += 10) { const q = Math.floor((n - 1) / par); out += [0, 1].map(p => `<circle class="cx7-tp" cx="${f(col(n))}" cy="${f(y(p, q))}" r="${f(r)}"/>`).join(''); if (n < but - 1) out += `<text class="cx7-n" x="${f(col(n))}" y="${f(haut(q) - R - 4)}">${n}</text>`; }
        out += `<circle class="cx7-tv" cx="${f(fin)}" cy="${f(haut(rangs - 1) + e / 2)}" r="${f(r * 1.7)}"/><text class="cx7-n ${rangs % 2 ? 'is-fin' : 'is-debut'}" x="${rangs % 2 ? f(w - 5) : 5}" y="${f(haut(rangs - 1) - R - 4)}">${but}</text>`;
        for (const p of [0, 1]) { const [avant, la] = fiches[p], pion = (n, k, ombre) => { const [x, yy] = ou(p, n); return `${ombre ? `<circle class="cx7-om" cx="${f(x + k * .3)}" cy="${f(yy + k * .3)}" r="${f(k)}"/>` : ''}<circle class="cx7-pion" cx="${f(x)}" cy="${f(yy)}" r="${f(k)}" fill="${couleurs[p]}"/>`; }; if (avant !== la) out += pion(avant, R * .66); out += pion(la, R, true); }
        return `<svg viewBox="0 0 ${Math.round(w)} ${h}" width="${Math.round(w)}" height="${h}" aria-hidden="true" focusable="false">${out}</svg>`;
    }

    /* ═════ 3. Les réglages ═════ */
    /** les règles de chaque jeu : f le réglage, o l'option du moteur, d la valeur de départ, liste [[valeur, nom, avantage, inconvénient]…] */
    const REGLES = {
        mus: [
            {f: 'c7MusR', o: 'variante', titre: 'Les rois', d: 4, liste: [[4, 'Quatre rois', 'Comme au Pays basque', 'Moins de paires'], [8, 'Huit rois', 'Les trois valent des rois et les deux valent des as : plus de paires', 'Une habitude à prendre']]},
            {f: 'c7MusT', o: 'target', titre: 'La partie en', d: 40, liste: [[40, '40 points', 'La partie du Pays basque', 'Plus longue'], [30, '30 points', 'Plus courte, comme souvent ailleurs en Espagne', 'Moins de temps pour remonter']]}],
        briscola: [
            {f: 'c7BrR', o: 'variante', titre: 'Le 7 d’atout', d: 0, liste: [[0, 'Il ne s’échange pas', 'La briscola d’Italie, toute simple', 'Une ruse de moins'], [7, 'Il s’échange contre la carte retournée', 'Comme la brisca d’Espagne', 'Une règle de plus à retenir']]},
            {f: 'c7BrT', o: 'target', titre: 'La partie en', d: 2, liste: [[1, 'Une seule donne', 'Vite finie', 'Plus de hasard'], [2, 'Deux donnes gagnées', 'La partie habituelle', 'Parfois une donne de plus pour se départager'], [3, 'Trois donnes gagnées', 'Moins de hasard', 'Plus longue']]}],
        skat: [
            {f: 'c7SkR', o: 'variante', titre: 'Quand tout le monde passe', d: 0, liste: [[0, 'On redonne', 'Il y a toujours un joueur seul contre deux', 'Des cartes données pour rien'], [1, 'On joue le Ramsch, chacun pour soi', 'Comme à la maison : on joue à chaque donne', 'Une règle de plus à apprendre']]},
            {f: 'c7SkT', o: 'target', titre: 'La partie en', d: 9, liste: [[3, '3 donnes', 'Courte : chacun donne une fois', 'Plus de hasard'], [9, '9 donnes', 'La partie habituelle', 'Plus longue'], [18, '18 donnes', 'Moins de hasard', 'Très longue']]}],
        cribbage: [
            {f: 'c7CrR', o: 'variante', titre: 'Les cartes données', d: 6, liste: [[6, 'Six cartes chacun', 'La règle d’aujourd’hui', 'Plus de cartes à compter'], [5, 'Cinq cartes chacun', 'L’ancienne règle anglaise, plus rapide', 'De plus petites mains, moins de points']]},
            {f: 'c7CrT', o: 'target', titre: 'La partie en', d: 121, liste: [[121, '121 points', 'La partie habituelle', 'Plus longue'], [61, '61 points', 'Deux fois plus courte', 'Une belle main peut tout décider']]}],
        tute: [
            {f: 'c7TuR', o: 'variante', titre: 'L’annonce « Tute ! »', d: 1, liste: [[1, 'Quatre rois ou quatre cavaliers gagnent la partie', 'Le plus beau coup du jeu', 'Une partie peut finir d’un coup'], [0, 'On joue sans', 'Pas de fin surprise', 'Moins de suspense']]},
            {f: 'c7TuT', o: 'target', titre: 'La partie en', d: 101, liste: [[101, '101 points', 'La partie habituelle', 'Souvent une ou deux donnes seulement'], [202, '202 points', 'Plus de temps pour remonter', 'Plus longue'], [303, '303 points', 'Moins de hasard', 'Très longue']]}],
    };
    const nb = (v, liste, d) => (v != null && v !== '' && liste.includes(Number(v)) ? Number(v) : d);
    const regle = (c, r) => nb(c[r.f], r.liste.map(x => x[0]), r.d);
    const propre = k => c => {
        const L = LOOK(c), o = {c7Mat: L.mat, c7MatC: L.matc, c7Motif: L.motif, c7Big: L.big, c7Form: L.form, c7Corner: L.coin, c7Four: c.c7Four !== false, c7FourF: !!c.c7FourF, c7Names: L.pays, c7Suits: L.fr ? 'fr' : 'pays', c7Move: L.bouge ? 'glissent' : 'rien'};
        for (const r of REGLES[k]) o[r.f] = regle(c, r);
        return o;
    };
    /** les options du moteur */
    const options = k => c => { const o = {pays: !!c.c7Names, fr: c.c7Suits === 'fr'}; for (const r of REGLES[k]) o[r.o] = regle(c, r); return o; };
    /** trois noms de figures du pays, pour montrer ce que le réglage change (des noms propres, jamais traduits) */
    const exemples = (k, fr) => (k === 'skat' || k === 'cribbage' ? [11, 12, 13] : [10, 11, 12]).map(r => S7.valeur({k, opts: {pays: true, fr}}, {r, s: 0})).join(', ');
    /** les quatre signes d'une sorte de cartes, en petit : le dessin du choix */
    const quatuor = (jeu, quatre) => `<span class="cx7-signes" aria-hidden="true">${[0, 1, 2, 3].map(k => `<i class="cx7-ico ${teinte({jeu, k}, {quatre})}">${signe({jeu, k})}</i>`).join('')}</span>`;
    const radios = (h, r, val) => `<fieldset class="cx6-radios cx7-radios"><legend>${h.esc(i18n(r.titre))}</legend>${r.liste.map(([v, nom, plus, moins, vig = '']) => `<label class="cx6-radio"><input type="radio" name="${r.f}" value="${v}" data-cx7-opt="${r.f}" ${String(v) === String(val) ? 'checked' : ''}><span><b>${h.esc(i18n(nom))}</b>${vig}<small><span class="cx6-pro">✓&nbsp;${h.esc(i18n(plus))}</span> · <span class="cx6-con">✗&nbsp;${h.esc(i18n(moins))}</span></small></span></label>`).join('')}</fieldset>`;
    const CARTES = {f: 'c7Suits', titre: 'Les cartes', liste: [['pays', 'Les cartes du pays', 'Deniers, coupes, épées et bâtons, comme là-bas', 'Des couleurs à apprendre', quatuor('es', true)], ['fr', 'Des cartes françaises', 'Cœur, carreau, pique et trèfle, que tout le monde connaît', 'On voyage moins', quatuor('fr', false)]]};
    const CARTES_DE = {...CARTES, liste: [['pays', 'Les cartes du pays', 'Cœurs, grelots, feuilles et glands, comme là-bas', 'Des couleurs à apprendre', quatuor('de', true)], CARTES.liste[1]]};
    /** les réglages d'un jeu : les simples d'abord (le tapis, la taille des chiffres), puis « ⚙️ Réglages avancés ▸ ». data-cx7-si : montré seulement quand il sert */
    const reglages = k => (c, h) => {
        const L = LOOK(c, k), e = h.esc, groupe = (t, html) => `<fieldset class="cx6-radios" data-cx7-grp><legend>${e(i18n(t))}</legend>${html}</fieldset>`, si = (x, vrai) => ` data-cx7-si="${x}"${vrai ? '' : ' hidden'}`;
        const seg = (t, f, list, v, cls) => `<div class="jf-row"><span class="jf-lab">${e(i18n(t))}</span>${h.seg(f, list.map(([a, x, vig = '']) => [a, vig + e(i18n(x))]), v, cls)}</div>`, oui = (f, v, t, att = '', vig = '') => `<div class="jf-checks"${att}>${h.toggle(`data-cx7-tog="${f}"`, v, i18n(t))}${vig}</div>`, carte = cls => `<i class="cx7-vc ${cls}" aria-hidden="true"></i>`, teintes = 'Quatre teintes : chaque couleur de cartes a la sienne';
        return `<div data-cx7-prev></div><button type="button" class="button small secondary" data-cx7-autre>${e(i18n('🃏 Autre main'))}</button>
            ${seg('Le tapis', 'c7Mat', [['page', 'Comme la page'], ['mien', 'À ma couleur']], L.mat)}<label class="jfb-color"${si('mien', L.mat === 'mien')}>${e(i18n('La couleur du tapis'))} <input type="color" value="${e(L.matc)}" data-cx7-col="c7MatC"></label>${oui('c7Big', L.big, 'Gros chiffres, faciles à lire')}
            <details class="cx6-adv"><summary>${e(i18n('⚙️ Réglages avancés'))} ▸</summary>
            ${k === 'cribbage' ? '' : radios(h, k === 'skat' ? CARTES_DE : CARTES, L.fr ? 'fr' : 'pays')}
            ${groupe('Règles', REGLES[k].map(r => radios(h, r, regle(c, r))).join(''))}
            ${groupe('Forme', seg('Les cartes sont', 'c7Form', [['hautes', 'Hautes', carte('is-hautes')], ['larges', 'Larges', carte('is-larges')]], L.form) + seg('Leurs coins sont', 'c7Corner', [['ronds', 'Ronds', carte('is-ronds')], ['droits', SENS('Droits', 'straight'), carte('is-droits')]], L.coin))}
            ${groupe('Couleurs', oui('c7Four', c.c7Four !== false, teintes, si('pays', !L.fr), quatuor(k === 'skat' ? 'de' : 'es', true)) + oui('c7FourF', !!c.c7FourF, teintes, si('fr', L.fr), quatuor('fr', true)))}
            ${groupe('Textes', oui('c7Names', L.pays, 'Les figures portent leur nom dans la langue du pays') + `<p class="muted jf-small" data-cx7-ex>${e(i18n('Par exemple : {list}.', {list: exemples(k, L.fr)}))}</p>`)}
            ${groupe('Fond', seg('Le motif du tapis', 'c7Motif', MOTIFS.map(([a, x]) => [a, x, `<i class="cx7-vig" data-cx7-motif="${a}" aria-hidden="true"></i>`]), L.motif, 'cx7-motifs'))}
            ${groupe('Mouvement', seg('Quand on joue', 'c7Move', [['glissent', 'Les cartes glissent'], ['rien', 'Rien ne bouge']], L.bouge ? 'glissent' : 'rien'))}</details>`;
    };
    const jeu = k => ({game: C().get(k).name});
    const notes = {
        mus: () => i18n('{game} : 4 joueurs, toi et Nord contre Ouest et Est. Une seule personne à la table : les autres sont l’ordinateur.', jeu('mus')),
        briscola: () => i18n('{game} : de 2 à 4 joueurs. À 4, toi et Nord jouez contre Ouest et Est. Une seule personne à la table : les autres sont l’ordinateur.', jeu('briscola')),
        tute: () => i18n('{game} : de 2 à 4 joueurs. À 4, toi et Nord jouez contre Ouest et Est. Une seule personne à la table : les autres sont l’ordinateur.', jeu('tute')),
    };

    /* ═════ Les phrases qui guident la personne, et ses boutons (sans écran) ═════ */
    const moi = 0, fini = st => st.over || st.phase === 'end', E7 = st => C().get(st.k).E, nom = (st, p) => S7.nm(st, p), points = n => S7.plur(n, 'point', 'points');
    /** les cartes à choisir avant le bouton : {min, max}, ou rien quand une carte se joue seule */
    const aChoisir = st => (st.phase === 'jeter' ? {min: 1, max: 4} : st.phase === 'ecart' || st.phase === 'crib' ? {min: 2, max: 2} : null);
    /** ce qu'on attend de la personne, en une phrase */
    function aide(st) {
        if (st.over) return ''; if (st.phase === 'end') return i18n('La donne est finie. Regarde les points, puis « Donne suivante ».');
        const p = st.turn, m = st.mise, G = E7(st); if (p !== moi) return '';
        if (st.k === 'mus') {
            if (st.phase === 'mus') return i18n('Dis « mus » pour changer des cartes : il faut que les quatre joueurs soient d’accord. Si ta main te plaît, dis « on joue ».');
            if (st.phase === 'jeter') return i18n('Choisis de une à quatre cartes à changer, puis le bouton.');
            const V = {name: m.by >= 0 ? nom(st, m.by) : '', ami: nom(st, 2), n: String(m.prop), points: points(Math.max(1, m.acc))}, deux = m.prop && m.file.length > 1; // le partenaire peut encore tenir
            if (m.ord) return deux ? i18n('{name} joue toute la partie sur cette comparaison. Tu tiens, ou tu refuses ? Si {ami} refuse aussi, l’autre équipe marque {points}.', V) : i18n('{name} joue toute la partie sur cette comparaison. Tu tiens, ou tu refuses ? Si tu refuses, l’autre équipe marque {points}.', V);
            if (m.prop) return deux ? i18n('{name} mise {n} points. Tu tiens, tu relances ou tu refuses ? Si {ami} refuse aussi, l’autre équipe marque tout de suite {points}.', V) : i18n('{name} mise {n} points. Tu tiens, tu relances ou tu refuses ? Si tu refuses, l’autre équipe marque tout de suite {points}.', V);
            return [i18n('La grande : les plus grandes cartes gagnent. Tu passes, ou tu mises.'), i18n('La petite : les plus petites cartes gagnent. Tu passes, ou tu mises.'), i18n('Les paires : une paire, trois cartes pareilles ou une double paire. Tu passes, ou tu mises.'),
                i18n('Le jeu : 31 est le meilleur, puis 32, 40, 37, 36, 35, 34 et 33. Tu passes, ou tu mises.'), i18n('Le point : le total le plus proche de 30 gagne. Tu passes, ou tu mises.')][st.lance];
        }
        if (st.k === 'skat') {
            const N = st.ench, j = st.jeu, ami = 3 - moi - st.decl;
            if (st.phase === 'bid') return N.attend ? i18n('{name} demande {n}. Dis « oui » si tu veux jouer seul pour au moins {n} points, sinon passe.', {name: nom(st, N.demande), n: String(N.val)}) : N.tour === 2 ? i18n('Personne n’a rien dit. Tu peux jouer seul à 18, ou passer.') : i18n('Dis une valeur si tu crois gagner seul contre les deux autres. Sinon, passe.');
            if (st.phase === 'skat') return i18n('Tu joues seul contre les deux autres. Prends les deux cartes cachées, ou joue à la main : ton jeu vaudra plus.');
            if (st.phase === 'ecart') return i18n('Choisis deux cartes à mettre de côté : leurs points sont pour toi.');
            if (st.phase === 'jeu') return i18n('Choisis ton jeu : il doit valoir au moins {n}, ton enchère.', {n: String(N.val)});
            if (j.g === G.RAMSCH) return i18n('Ramsch : chacun pour soi. Ramasse le moins de points possible.');
            if (st.decl === moi) return j.g === G.NUL ? i18n('Tu joues le null : ne ramasse aucun pli.') : j.an > 1 ? i18n('Tu joues seul : il te faut tous les plis.') : j.an ? i18n('Tu joues seul : il te faut 90 points.') : i18n('Tu joues seul : il te faut 61 points.');
            const V = {ami: nom(st, ami), name: nom(st, st.decl)};
            return j.g === G.NUL ? i18n('Avec {ami}, fais ramasser un pli à {name}.', V) : j.an > 1 ? i18n('Avec {ami}, prends au moins un pli à {name}.', V) : j.an ? i18n('Avec {ami}, empêche {name} d’arriver à 90 points.', V) : i18n('Avec {ami}, empêche {name} d’arriver à 61 points.', V);
        }
        if (st.k === 'cribbage') {
            if (st.phase === 'crib') return st.dealer === moi ? i18n('Choisis deux cartes pour le crib : il sera compté pour toi.') : i18n('Choisis deux cartes pour le crib : il sera compté pour {name}.', {name: nom(st, st.dealer)});
            return i18n('Pose une carte sans dépasser 31. Un total de 15 ou de 31, une paire ou une suite : tu marques.');
        }
        if (!st.trick.length) return i18n('À toi d’entamer : joue la carte que tu veux.');
        return st.k === 'tute' && G.dur(st) ? i18n('Fournis la couleur demandée, et joue plus fort si tu peux. Sinon, coupe.') : i18n('Joue la carte que tu veux : pas besoin de fournir la couleur.');
    }
    /**
     * Les boutons de la personne, par rangées : [{titre, liste: [{a: le coup (ou null : pas encore prêt), texte, note, libelle, fort, an, choisi}], choix}].
     * choix : vrai quand la rangée est une liste à dérouler (les hautes enchères du skat). ui = {sel: les cartes choisies, an: l'annonce du skat}
     */
    function rangees(st, {sel = [], an = 0} = {}) {
        if (fini(st) || st.turn !== moi) return [];
        const G = E7(st), L = C().legal(st), de = (...t) => L.filter(a => t.includes(a.t)), b = (a, o) => ({a, texte: G.label(st, a), ...o}), out = [], R = (liste, o) => { if (liste.length) out.push({titre: '', liste, ...o}); };
        const choix = aChoisir(st), pret = choix && sel.length >= choix.min && sel.length <= choix.max;
        if (choix) {
            const texte = st.k === 'mus' ? (sel.length > 1 ? i18n('Changer {n} cartes', {n: String(sel.length)}) : sel.length ? i18n('Changer une carte') : i18n('Changer des cartes')) : st.k === 'skat' ? i18n('Mettre ces deux cartes de côté') : i18n('Mettre ces deux cartes au crib');
            R([{a: pret ? {t: 'discard', cards: sel.slice()} : null, texte, fort: true}]);
        } else if (st.k === 'mus') {
            R(de('mus', 'cut', 'yes', 'no', 'pass').map((a, k) => b(a, {fort: !k})));
            R(de('bet').map(a => b(a, {texte: String(a.v), libelle: G.label(st, a)})), {titre: st.mise?.prop ? i18n('Relancer à') : i18n('Miser')});
            R(de('ordago').map(a => b(a)));
        } else if (st.k === 'skat' && st.phase === 'bid') {
            const M = de('bid'); R([...de('oui').map(a => b(a, {fort: true})), ...M.slice(0, 1).map(a => b(a, {fort: true})), ...de('pass').map(a => b(a))]);
            if (M.length > 1) R(M.slice(1).map(a => b(a)), {titre: i18n('Dire plus haut'), choix: true});
        } else if (st.k === 'skat' && st.phase === 'jeu') {
            const main = st.vuTalon < 0, tout = [...st.hands[moi], ...(st.vuTalon === moi ? st.talon : [])], vaut = a => { const v = G.valeurJeu(tout, a.g, {main, an: a.an}).val; return v < st.ench.val ? i18n('Vaut {n} : moins que ton enchère', {n: String(v)}) : i18n('Vaut {n}', {n: String(v)}); };
            if (main) R([i18n('Rien de plus'), i18n('Au moins 90 points'), i18n('Tous les plis'), i18n('Tous les plis, cartes sur table')].map((texte, k) => ({an: k, texte, choisi: k === an})), {titre: i18n('Annoncer en plus : ton jeu vaut plus, mais il faut tenir parole')});
            R([0, 1, 2, 3, G.GRAND].map(g => L.find(a => a.g === g && a.an === (main ? an : 0))).map(a => b(a, {note: vaut(a)})), {titre: i18n('Ton jeu')});
            R(L.filter(a => a.g === G.NUL).map(a => b(a, {note: vaut(a)})), {titre: i18n('Ou sans atout, et sans prendre un seul pli')});
        } else R(de('prendre', 'main', 'tute', 'chante', 'echange').map((a, k) => b(a, {fort: !k})));
        if (st.k === 'mus') R(de('sign').map(a => b(a)), {titre: i18n('Faire un signe à {name}', {name: nom(st, 2)})});
        return out;
    }
    /** les quatre comparaisons du mus, en mots : [{nom, texte, ici}] */
    function comparaisons(st) {
        const N = E7(st).NOMS, fin = st.detail?.lignes || [], point = st.lances.some(x => x.k === 4);
        return (point ? [0, 1, 2, 4] : [0, 1, 2, 3]).map(k => {
            const x = st.lances.find(l => l.k === k), f = fin.find(l => l.k === k), ici = st.phase === 'miser' && st.lance === k, m = st.mise, camp = t => S7.campName(st, t); let texte = '…';
            if (f && x.how !== 'refus') texte = i18n('{points} pour {name}', {points: points(f.v), name: camp(f.t)});
            else if (x?.how === 'refus') texte = i18n('Mise refusée : {points} pour {name}', {points: points(x.v), name: camp(x.t)});
            else if (x?.how === 'tenu') texte = i18n('Mise tenue : {points}', {points: points(x.v)});
            else if (x?.how === 'passe') texte = i18n('Tout le monde a passé'); else if (x?.how === 'seul') texte = i18n('Une seule équipe en a'); else if (x?.how === 'vide') texte = i18n('Personne n’en a');
            else if (ici) texte = m.ord ? i18n('Hordago !') : m.prop ? i18n('Mise : {points}', {points: points(m.prop)}) : i18n('On parle');
            return {nom: i18n(N[k], {ctx: 'mus'}), texte, ici};
        });
    }
    /** ce que Nord montre à la personne (des signes toujours vrais) */
    const signesDe = (st, p) => (st.signes?.[p] || []).map(k => `${E7(st).SIGNES[k][0]} ${i18n(E7(st).SIGNES[k][1])}`);
    /** la taille des cartes d'une main de n, sur W de large : jusqu'à huit, elles tiennent côte à côte, même sur un téléphone ; au-delà, elles se recouvrent */
    const serre = (n, W, max) => { const w = Math.max(n > 8 ? 48 : 40, Math.min(max, Math.floor((W - (n > 6 ? 2 : 6) * (n - 1)) / Math.max(1, n)))), ov = Math.min(6, Math.floor((W - n * w) / Math.max(1, n - 1))); return {w, ov, cls: (ov < 0 ? ' is-serre' : '') + (w < 48 ? ' is-mini' : '')}; };
    root.LCNDA_CARTES7 = {face, serre, planche, signe, SIGNES, MOTIFS, LOOK, RATIO, carteDe, cleFace, REGLES, propre, options, reglages, aide, rangees, aChoisir, comparaisons, signesDe};
    if (!J() || !root.document) return;

    /* ═════ 4. La table ═════ */
    const DELAY = {lent: 1000, normal: 560, rapide: 180};
    const calme = () => !!Pl()?.calm?.() || !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    /** les cartes à l'écran : un bouton (ou une image) qui porte son nom en toutes lettres */
    function pinceau(L, faces, portrait) {
        const nomDe = (st, c) => { const p = faces()?.[cleFace(st, c)]; return E7(st).cardName(st, c) + (p ? ` (${p.name})` : ''); };
        return {
            nomDe,
            carte(st, c, {bouton = false, cls = '', p = -1} = {}) {
                const o = carteDe(st, c, L, faces());
                return `<${bouton ? `button type="button" data-c="${c.i}"` : 'span role="img"'} class="pc-card cxj-card cx7-card ${o.teinte}${cls}" data-k="${c.i}"${p < 0 ? '' : ` data-p="${p}"`} aria-label="${escH(nomDe(st, c))}">${face(o, portrait)}</${bouton ? 'button' : 'span'}>`;
            },
            dos: (nom, cls = '') => `<span class="pc-card cxj-card is-back${cls}" role="img" aria-label="${escH(nom)}"></span>`,
            enseigne: (st, s) => { const e = S7.enseigne(st, s); return `<i class="cx7-ico ${teinte(e, L)}" aria-hidden="true">${signe(e)}</i>`; },
        };
    }
    /** le tapis : rien (comme la page), ou une couleur et un motif ; les mots posés dessus sont alors dans une boîte blanche. cls et att vont au cadre de la table */
    const clair = h => [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [.3, .59, .11][k], 0) > 140, coul = L => (L.mat === 'mien' ? `--cx7-mat:${L.matc};--cx7-sur:${clair(L.matc) ? '#080808' : '#ffffff'}` : '');
    const tapis = L => (L.mat === 'mien' || L.motif !== 'uni' ? {cls: ' is-mat', att: ` data-cx7-motif="${L.motif}" style="${coul(L)}"`} : {cls: '', att: ''}), attrs = L => `data-cx7-coins="${L.coin}" data-cx7-form="${L.form}" data-cx7-big="${L.big ? 1 : 0}"`;
    /** la photo d'un ancêtre, ou ses initiales, comme partout dans l'app */
    const portrait = p => { const UI = root.LCNDA_UI, G = root.LCNDA_JEUX_LOGIQUE; return UI?.avatar && G?.avatarOf ? UI.avatar(G.avatarOf(p), 48, {noSosa: true}) : ''; };
    /** « les cartes glissent » : chaque carte part de l'endroit où elle était (ou de la pioche, ou de la place du joueur) */
    const ou = el => { const b = el.getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width}; };
    const places = boite => new Map([...boite.querySelectorAll('.cx7-card')].map(el => [el.dataset.k, ou(el)]));
    function glisse(boite, avant) {
        const pioche = boite.querySelector('[data-cx7-pioche]'); let n = 0;
        boite.querySelectorAll('.cx7-card').forEach(el => {
            const seat = el.dataset.p != null ? boite.querySelector(`[data-seat="${el.dataset.p}"]`) : null, a = avant.get(el.dataset.k) || (seat || pioche ? ou(seat || pioche) : null), b = ou(el); if (!a || !b.w || !el.animate) return;
            const x = a.x - b.x, y = a.y - b.y; if (Math.abs(x) + Math.abs(y) < 5) return;
            el.animate([{transform: `translate(${x}px, ${y}px)`}, {transform: getComputedStyle(el).transform}], {duration: 260, delay: avant.has(el.dataset.k) ? 0 : Math.min(600, 45 * n++), easing: 'ease-out', fill: 'backwards'});
        });
    }

    function table(host, g, api, kit) {
        const {esc} = api, c = g.cfg, CC = C(), K = g.st.k, def = CC.get(K), E = def.E, PL = Pl(), L = LOOK(c, K), tap = tapis(L), hist = [];
        const st = () => g.st; let botT = 0, msg = '', lastMsg = '', hintA = null, pause = null, sel = [], an = 0, rang = [], avant = null, rend = null;
        const pin = pinceau(L, () => g.faces, p => (api.avatar || portrait)(p, 48)), pions = [g.colors?.[0] || '#d93636', g.colors?.[1] || '#2878c8'].map(esc);
        const delay = () => (PL?.calm?.() ? 120 : DELAY[c.speed] || 560), bouge = () => L.bouge && !calme();
        const name = p => nom(st(), p), label = p => (p === moi ? esc(name(p)) : `🤖 ${esc(name(p))}`), badge = (t, k) => (api.UI?.badge ? api.UI.badge(t, k) : `<b>${esc(t)}</b>`);
        const fmt = ms => (PL?.fmt ? PL.fmt(ms) : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
        if (g.hintsLeft == null) g.hintsLeft = c.hints ?? 5;
        const sh = PL?.shell ? PL.shell(host, g, api, {
            game: 'cartes', title: def.name, rulesHtml: kit.rulesHtml, canUndo: () => hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
            onPause: on => { clearTimeout(botT); api.save(); on ? draw() : pump(); }, keys: onKey,
            menu: () => [st().lastTrick ? {icon: '👁', label: i18n('Revoir le dernier pli'), run: () => { pause = {trick: st().lastTrick, look: true}; draw(); clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, 2600); }} : null,
                st().over ? null : {icon: '🏳', label: i18n('Abandonner la partie'), danger: true, run: resign}].filter(Boolean),
        }) : null;
        const paused = () => !!sh?.paused, myTurn = () => !fini(st()) && st().turn === moi && !pause && !paused(), legal = () => (myTurn() ? CC.legal(st()) : []);
        let cw = 64, larg = 560; // la largeur d'une carte, et celle du milieu de la table
        const vue = (x, o) => pin.carte(st(), x, o), dit = t => `<p class="cx-say">${esc(t)}</p>`, tas = (nomTas, html, n) => `<span class="cx6-pile"><small>${esc(nomTas)}</small><span class="cx7-tas">${html}${n ? `<em class="pc-count">${n}</em>` : ''}</span></span>`;
        const lot = (nomLot, cartes, w) => `<div class="cx6-melds"><small>${esc(nomLot)}</small><div class="cx6-mlist" style="--cw:${w}px;--ch:${Math.round(w * RATIO[L.form])}px">${cartes.map(x => vue(x)).join('')}</div></div>`;

        /* ── les places ── */
        function seatHtml(p) {
            const S = st(), n = S.hands[p]?.length ?? 0, on = !fini(S) && S.turn === p, parle = S.dit?.[p];
            return `<div class="cx2-seat${on ? ' is-turn' : ''}" data-seat="${p}"><span class="cx-name"><i class="cx-dot" style="--pc:${esc(g.colors?.[p] || '#000')}" aria-hidden="true"></i>${label(p)}</span><small>${esc(api.plural(n, 'carte'))}</small>${p === moi ? '' : `<span class="cx-mini" aria-hidden="true">${Array.from({length: Math.min(4, n)}, () => '<i></i>').join('')}</span>`}<span class="cx-tags">${E.badges(S, p).map(b => badge(b.text, b.kind)).join('')}${parle ? badge(parle, 'yellow') : ''}</span></div>`;
        }
        /* ── le milieu ── */
        const pliHtml = (cartes, gagnant) => `<div class="cx6-trick" data-cx7-pli>${cartes.map(x => `<figure class="cx6-tp${gagnant === x.p ? ' is-win' : ''}">${vue(x.c, {p: x.p})}<figcaption>${esc(name(x.p))}</figcaption></figure>`).join('')}</div>`;
        const dernier = p => (p === moi ? i18n('Le dernier pli est pour toi.') : i18n('Le dernier pli est pour {name}.', {name: name(p)}));
        function pli() {
            const S = st(), w = pause?.trick;
            if (w) return pliHtml(w.cards, w.winner) + dit(w.look ? dernier(w.winner) : w.winner === moi ? i18n('Tu ramasses') : i18n('{name} ramasse', {name: name(w.winner)}));
            if (fini(S)) return S.lastTrick ? pliHtml(S.lastTrick.cards, S.lastTrick.winner) + dit(dernier(S.lastTrick.winner)) : '';
            return S.trick?.length ? pliHtml(S.trick, -1) : S.turn === moi ? '' : dit(i18n('{name} entame.', {name: name(S.turn)}));
        }
        const milieux = {
            latin() {
                const S = st(), n = S.stock.length + (S.retourne ? 1 : 0);
                return `<div class="cx-piles cx6-piles">${n ? tas(i18n('La pioche'), `<span data-cx7-pioche>${pin.dos(i18n('La pioche'))}</span>`, n) : ''}${S.retourne ? tas(i18n('La carte retournée'), vue(S.retourne)) : ''}</div><p class="cx3-trump cx6-badge">${pin.enseigne(S, S.at)} <b>${esc(i18n('Atout : {suit}', {suit: S7.couleur(S, S.at)}))}</b></p>${pli()}`;
            },
            mus() {
                const S = st(), q = S.opts?.variante !== 8, Q = S.lances.length || fini(S) ? `<div class="cx7-box"><table class="cx-score">${comparaisons(S).map(x => `<tr${x.ici ? ' class="is-now"' : ''}><th>${x.ici ? '▶ ' : ''}${esc(x.nom)}</th><td>${esc(x.texte)}</td></tr>`).join('')}</table></div>` : '', signes = signesDe(S, 2);
                if (fini(S)) return Q + S.hands.map((h, p) => (h.length ? lot(i18n('{name} : total {n}', {name: name(p), n: String(E.lit(h, q).tot)}), h, Math.min(cw, 56)) : '')).join('');
                return `${S.stock.length ? `<div class="cx-piles">${tas(i18n('La pioche'), `<span data-cx7-pioche>${pin.dos(i18n('La pioche'))}</span>`, S.stock.length)}</div>` : ''}${Q}${signes.length ? `<p class="cx6-note">${esc(i18n('{name} te fait signe : {list}', {name: name(2), list: signes.join(' · ')}))}</p>` : ''}`;
            },
            skat() {
                const S = st(), N = S.ench, cache = S.talon.length && S.vuTalon !== moi && !fini(S), voit = S.talon.length && (S.vuTalon === moi || fini(S)), ouvert = S.jeu?.an === 3 && S.decl > 0 && !fini(S);
                return `<div class="cx-piles cx6-piles">${cache ? tas(S.vuTalon < 0 ? i18n('Les deux cartes cachées') : i18n('Ses deux cartes de côté'), `<span data-cx7-pioche>${pin.dos(i18n('Carte cachée')) + pin.dos(i18n('Carte cachée'))}</span>`) : ''}${voit ? tas(S.vuTalon === moi ? i18n('Tes deux cartes de côté') : i18n('Les deux cartes cachées'), S.talon.map(x => vue(x)).join('')) : ''}</div>
                    ${S.phase === 'bid' ? dit(N.val ? i18n('Enchère : {n}', {n: String(N.val)}) : i18n('Personne n’a encore rien dit.')) : S.decl >= 0 && S.jeu ? dit(S.decl === moi ? i18n('Tu joues seul : {jeu}', {jeu: E.nomJeu(S)}) : i18n('{name} joue seul : {jeu}', {name: name(S.decl), jeu: E.nomJeu(S)})) : S.jeu ? dit(i18n('Ramsch : chacun pour soi')) : dit(S.decl === moi ? i18n('Tu joues seul, ton enchère est de {n}.', {n: String(N.val)}) : i18n('{name} joue seul, son enchère est de {n}.', {name: name(S.decl), n: String(N.val)}))}
                    ${['bid', 'skat', 'ecart'].includes(S.phase) && myTurn() ? `<p class="cx6-note">${esc(i18n('Ce que vaudrait ton jeu, avec cette main : {list}.', {list: E.valeurs(S, moi).map(x => `${x.nom} ${x.val}`).join(' · ')}))}</p>` : ''}
                    ${ouvert ? lot(i18n('Le jeu de {name}, sur la table', {name: name(S.decl)}), S.hands[S.decl], Math.min(cw, 52)) : ''}${S.phase === 'play' || fini(S) ? pli() : ''}`;
            },
            cribbage() {
                const S = st(), B = E.target(S), rangs = `<div class="cx7-planche" role="img" aria-label="${esc(i18n('La planche à trous : {a} est à {x}, {b} est à {y}, sur {n}.', {a: name(0), x: String(Math.min(B, S.marque[0])), b: name(1), y: String(Math.min(B, S.marque[1])), n: String(B)}))}">${planche(larg, {but: B, fiches: S.fiches, couleurs: pions})}</div>`;
                const tasHtml = `<div class="cx-piles cx6-piles">${S.retourne ? tas(i18n('La carte retournée'), vue(S.retourne)) : tas(i18n('La pioche'), `<span data-cx7-pioche>${pin.dos(i18n('La pioche'))}</span>`)}${S.crib.length && !S.detail ? tas(S.dealer === moi ? i18n('Ton crib') : i18n('Le crib de {name}', {name: name(S.dealer)}), pin.dos(i18n('Carte cachée')), S.crib.length) : ''}</div>`;
                if (S.detail) return rangs + tasHtml + S.detail.mains.map(m => lot(E.nomMain(S, m), m.cartes, Math.min(cw, 56)) + (m.lignes.length ? `<ul class="cx6-bids">${m.lignes.map(x => `<li>${esc(i18n(E.LIGNES[x.k]))} <b>${x.v}</b></li>`).join('')}</ul>` : '')).join('');
                const l = S.rangee.length ? S.rangee : S.anciennes || [];
                return rangs + tasHtml + (S.phase === 'play' ? `<p class="cx6-ptext">${esc(i18n('Total : {n}', {n: String(S.compte)}))}</p>${l.length ? pliHtml(l, -1) : ''}${!S.rangee.length && l.length ? dit(i18n('On repart de zéro.')) : ''}` : '');
            },
        };
        const milieu = () => (milieux[K] || milieux.latin)();
        function handHtml() {
            const S = st(), ok = new Set(legal().filter(a => a.t === 'play').map(a => a.c)), libre = !!aChoisir(S), hs = new Set(hintA?.cards || (hintA?.c != null ? [hintA.c] : [])), neuf = new Set(S.neuf || []);
            return S.hands[moi].map(x => vue(x, {bouton: true, cls: `${sel.includes(x.i) ? ' is-sel' : ''}${hs.has(x.i) ? ' is-hint' : ''}${myTurn() && !libre && ok.size && !ok.has(x.i) ? ' is-off' : ''}${neuf.has(x.i) ? ' is-new' : ''}`})).join('');
        }
        function actionsHtml() {
            const S = st(); if (S.over) return ''; if (S.phase === 'end') return `<button type="button" class="button small" data-cx-act="next" data-shortcut="Entrée">${esc(i18n('▶ Donne suivante'))}</button>`;
            rang = myTurn() ? rangees(S, {sel, an}) : [];
            const but = (x, i, j) => `<button type="button" class="button small${x.fort || x.choisi ? '' : ' secondary'}" data-cx7-b="${i}.${j}" ${x.a || x.an != null ? '' : 'disabled'} ${x.libelle ? `aria-label="${esc(x.libelle)}"` : ''} ${x.an != null ? `aria-pressed="${!!x.choisi}"` : ''}>${esc(x.texte)}${x.note ? ` <small>${esc(x.note)}</small>` : ''}</button>`;
            return rang.map((r, i) => `${r.titre ? `<p class="jf-small"><b>${esc(r.titre)}</b></p>` : ''}<div class="cx6-choice">${r.choix ? `<select data-cx7-haut="${i}" aria-label="${esc(r.titre)}">${r.liste.map((x, j) => `<option value="${j}">${esc(x.texte)}</option>`).join('')}</select><button type="button" class="button small secondary" data-cx7-dire="${i}">${esc(i18n('Annoncer'))}</button>` : r.liste.map((x, j) => but(x, i, j)).join('')}</div>`).join('') + (sel.length ? `<button type="button" class="button small secondary" data-cx-act="clear">${esc(i18n('Tout désélectionner'))}</button>` : '');
        }
        /* ── les scores, l'état, la fin ── */
        const rows = () => E.scoreRows(st()), myRow = () => rows().findIndex(r => r.name.includes(moi)), iWon = () => st().winner === myRow(), quiGagne = () => { const l = rows()[st().winner]?.name.map(name) || ['']; return l.length > 1 ? i18n('{a} et {b} gagnent la partie.', {a: l[0], b: l[1]}) : i18n('{name} gagne la partie.', {name: l[0]}); };
        const scoreHtml = () => `<table class="cx-score">${rows().map(r => `<tr><th>${r.name.map(label).join(' + ')}</th><td>${r.v}</td>${r.d != null ? `<td class="muted">${r.d > 0 ? '+' : ''}${r.d}</td>` : ''}</tr>`).join('')}</table><p class="muted jf-small">${esc(E.goal(st()))}</p>`;
        function statusText() {
            const S = st(); if (paused()) return i18n('⏸ En pause'); if (S.over) return iWon() ? i18n('🏆 Tu gagnes la partie !') : quiGagne();
            if (S.phase === 'end') return i18n('Fin de la donne'); if (msg) return msg;
            return myTurn() ? i18n('À toi de jouer') : pause?.trick ? (pause.trick.winner === moi ? i18n('Tu ramasses le pli') : i18n('{name} ramasse le pli', {name: name(pause.trick.winner)})) : i18n('🤖 {name} réfléchit…', {name: name(S.turn)});
        }
        const barPlayers = () => { const S = st(), R = rows(); return Array.from({length: S.n}, (_, p) => ({name: name(p), color: g.colors?.[p] || '#000', ai: p === moi ? '' : S.levels?.[p] || S.level, score: R.find(r => r.name.includes(p))?.v ?? 0, on: !fini(S) && S.turn === p})); };
        function render() {
            const S = st(), W = host.clientWidth || 900, wide = W >= 900, tw = (wide ? W - 340 : W - 16) - 24 - (tap.cls ? 28 : 0), n = Math.max(1, S.hands[moi].length), help = myTurn() || S.phase === 'end' ? aide(S) : '';
            cw = Math.max(40, Math.min(78, Math.floor(tw / 7.5))); larg = Math.max(260, Math.min(640, tw - 4)); const m = serre(n, tw, wide ? 98 : 82), haut = w => Math.round(w * RATIO[L.form]);
            host.innerHTML = `${sh ? sh.bar(barPlayers()) : ''}<div class="goose-game-layout jfp cx cx2 cx3 cx6 cx7 cx7-${esc(K)}${wide ? '' : ' is-stacked'}" data-back="${esc(J().cardBack.key(c))}" ${attrs(L)} style="--cw:${cw}px;--ch:${haut(cw)}px">
                <div class="goose-board-wrap jp-wrap">${sh ? sh.pauseHtml() : ''}<div class="cx-board cx2-board cx7-board${tap.cls}${paused() ? ' jp-hide' : ''}"${tap.att} role="application" aria-label="${esc(i18n('La table : {name}', {name: def.name}))}">
                  <div class="cx2-opps">${Array.from({length: S.n - 1}, (_, p) => seatHtml(p + 1)).join('')}</div>
                  <div class="cx2-center cx6-center cx7-center${cw < 48 ? ' is-mini' : ''}" aria-live="polite">${milieu()}</div>
                  <div class="cx-me">${seatHtml(moi)}<div class="cx-hand cx6-hand${m.cls}" role="group" aria-label="${esc(i18n('Ta main'))}" style="--cw:${m.w}px;--ch:${haut(m.w)}px;--ov:${m.ov}px">${handHtml()}</div></div>
                </div>${wide || paused() ? '' : `<div class="cx7-bas">${help ? `<p class="cx6-note">${esc(help)}</p>` : ''}<div class="jfp-tools cxj-acts cx7-acts">${actionsHtml()}</div></div>`}</div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(statusText())}</p>${lastMsg && S.over ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                  ${wide ? `${help ? `<p class="cx6-note">${esc(help)}</p>` : ''}<div class="jfp-tools cxj-acts cx7-acts">${actionsHtml()}</div>` : ''}
                  ${fini(S) ? `<div class="cx-end">${E.endLines(S).map(l => `<p class="jf-small">${esc(l)}</p>`).join('')}</div>` : ''}<div class="cx-scorebox">${scoreHtml()}</div>
                  ${S.over ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche avec les mêmes réglages.'))}</p>` : ''}${PL?.records ? PL.records.html('cartes', K, def.name) : ''}
                  <details class="cx-log"><summary>${esc(i18n('📜 Ce qui s’est passé'))}</summary><ol>${S.log.slice(-8).map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>
                  <p class="muted jf-small">${esc(i18n('Clic ou toucher : une carte de ta main (plusieurs quand il faut en choisir), puis le bouton. Clavier : ← → puis Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
            sh?.bind(); bind(); if (avant && bouge()) glisse(host, avant); avant = null;
        }
        /* ── jouer ── */
        const fail = m => { msg = '⛔ ' + (m || i18n('Ce coup n’est pas permis.')); draw(); }, vide = () => { sel = []; hintA = null; msg = ''; an = 0; };
        function human(a) {
            if (!myTurn() || !a) return; const s0 = JSON.stringify(g.st), plis = st().tricks, r = CC.play(st(), a); if (!r.ok) return fail(r.msg);
            hist.push(s0); if (hist.length > 300) hist.shift(); vide(); afterMove(plis);
        }
        /** un pli vient d'être ramassé : il reste un moment sur la table, puis part vers celui qui le gagne */
        function afterMove(plis) {
            const S = st(); avant = places(host);
            if (S.lastTrick && S.tricks !== plis && S.phase === 'play') { pause = {trick: S.lastTrick}; clearTimeout(botT); botT = setTimeout(() => ramasse(() => { pause = null; pump(); }), delay() * 1.8 + 300); }
            save(); pause ? draw() : pump();
        }
        function ramasse(suite) {
            const but = host.querySelector(`[data-seat="${pause?.trick?.winner}"]`); if (!but || !bouge() || paused()) return suite();
            const b = ou(but); host.querySelectorAll('[data-cx7-pli] .cx7-card').forEach(el => { const a = ou(el); el.animate?.([{transform: 'none'}, {transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(.4)`, opacity: .2}], {duration: 220, easing: 'ease-in', fill: 'forwards'}); }); botT = setTimeout(suite, 220);
        }
        function save() {
            const S = st();
            if (S.over && !g.recorded) {
                g.recorded = true; g.finished = true; sh?.settle(); const won = iWon(), r = PL?.records?.add('cartes', K, won ? 'w' : 'l', won ? {v: Math.round(g.ms / 1000), label: i18n('gagné en {time}', {time: fmt(g.ms)}), low: true} : null);
                if (r?.newBest) lastMsg = i18n('🏆 Nouveau record !'); api.toast?.(won ? i18n('🏆 {name} : tu gagnes !', {name: def.name}) : i18n('{name} : partie finie.', {name: def.name})); api.sidebar();
            }
            g.status = S.over ? (iWon() ? '🏆 Gagné' : 'Perdu') : i18n('Donne {n}', {n: String(S.manche)}); api.save();
        }
        /** l'ordinateur joue, un coup à la fois, jusqu'au tour de la personne */
        function pump() {
            clearTimeout(botT); draw(); const S = st(); if (fini(S) || pause || paused()) return; if (S.turn === moi) return focusHand();
            botT = setTimeout(() => {
                if (!host.isConnected || paused()) return; const plis = st().tricks, a = CC.ai(st()); if (!a) return;
                const r = CC.play(st(), a); if (!r.ok) { console.warn('Coup de l’ordinateur refusé', a, r); return; } afterMove(plis);
            }, delay());
        }
        function undo() { const s = hist.pop(); if (!s) return; clearTimeout(botT); g.st = JSON.parse(s); pause = null; vide(); g.recorded = false; g.finished = false; api.save(); pump(); }
        function resign() {
            const S = st(); if (S.over) return; const R = rows(), mine = myRow(), best = R.map((r, k) => [r.v, k]).filter(x => x[1] !== mine).sort((a, b) => b[0] - a[0])[0][1];
            S.over = true; S.phase = 'over'; S.winner = best; S.winTeam = S.n === 4 ? best : null; S.log.push(i18n('{name} abandonne la partie.', {name: name(moi)})); clearTimeout(botT); pause = null; vide(); save(); draw();
        }
        function giveHint() {
            if (!myTurn() || (c.hints && g.hintsLeft <= 0)) return; const a = CC.hint(st()); hintA = a; if (!a) { msg = i18n('Aucun conseil pour l’instant.'); return draw(); }
            if (c.hints) g.hintsLeft--; if (a.cards) sel = a.cards.slice(); if (a.t === 'jeu') an = a.an; msg = i18n('💡 Conseil : {what}.', {what: E.label(st(), a)}); api.save(); draw();
        }
        function clickCard(i) {
            if (!myTurn()) return; const S = st(), choix = aChoisir(S);
            if (choix) { if (sel.includes(i)) sel = sel.filter(x => x !== i); else if (sel.length >= choix.max) return fail(i18n('Tu en as déjà choisi {n}.', {n: String(choix.max)})); else sel = [...sel, i]; msg = ''; hintA = null; return draw(); }
            if (S.phase !== 'play') return fail(i18n('Choisis d’abord avec les boutons.'));
            const a = CC.legal(S).find(x => x.t === 'play' && x.c === i); return a ? human(a) : fail(CC.play(JSON.parse(JSON.stringify(S)), {t: 'play', c: i}).msg);
        }
        function act(x) { if (x === 'clear') { sel = []; hintA = null; return draw(); } if (x === 'next' && CC.next(st())) { hist.length = 0; vide(); g.hintsLeft = c.hints ?? 5; avant = new Map(); save(); pump(); } }
        function onKey(e) {
            if (e.key === 'Escape' && (msg || hintA || sel.length)) { vide(); draw(); return true; }
            if (e.key === 'Enter' && st().phase === 'end' && !e.target.closest?.('button, a, select, summary')) { e.preventDefault(); act('next'); return true; } return false;
        }
        const GARDE = '[data-c], [data-cx7-b], [data-cx7-haut], [data-cx7-dire], [data-cx-act], [data-jp-undo], [data-jp-hint], [data-jp-pause], [data-jp-rules], [data-jp-more], summary';
        const focusHand = () => { const f = document.activeElement; if (f && f !== document.body && (!host.contains(f) || f.matches(GARDE))) return; (host.querySelector('.cx-hand button[data-c]:not(.is-off)') || host.querySelector('.cxj-acts button:not([disabled])'))?.focus({preventScroll: true}); };
        let ctl = null;
        function bind() {
            ctl?.abort(); ctl = new AbortController(); const sig = {signal: api.signal && AbortSignal.any ? AbortSignal.any([api.signal, ctl.signal]) : (api.signal || ctl.signal)}, board = host.querySelector('.cx7'); if (!board) return;
            board.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !board.contains(b) || b.disabled) return;
                if (b.dataset.c != null) return clickCard(Number(b.dataset.c)); if (b.dataset.cxAct) return act(b.dataset.cxAct);
                if (b.dataset.cx7Dire != null) { const i = Number(b.dataset.cx7Dire); return human(rang[i]?.liste[Number(host.querySelector(`[data-cx7-haut="${i}"]`)?.value)]?.a); }
                if (b.dataset.cx7B) { const [i, j] = b.dataset.cx7B.split('.').map(Number), x = rang[i]?.liste[j]; if (!x) return; if (x.an != null) { an = x.an; return draw(); } return human(x.a); }
            }, sig);
            const z = host.querySelector('.cx-hand'); z?.addEventListener('keydown', e => {
                const list = [...z.querySelectorAll('button[data-c]')], i = list.indexOf(document.activeElement), d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (i < 0) return;
                if (d) { e.preventDefault(); list[(i + d + list.length) % list.length].focus(); } if (e.key === 'Home') { e.preventDefault(); list[0].focus(); } if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
            }, sig);
        }
        const cle = f => (f.dataset.c != null ? `[data-c="${f.dataset.c}"]` : f.dataset.cx7B ? `[data-cx7-b="${f.dataset.cx7B}"]` : f.dataset.cx7Haut != null ? `[data-cx7-haut="${f.dataset.cx7Haut}"]` : f.dataset.cxAct ? `[data-cx-act="${f.dataset.cxAct}"]` : null);
        const draw = () => {
            const f = document.activeElement, k = f && host.contains(f) ? cle(f) : null, v = host.querySelector('[data-cx7-haut]')?.value, log = host.querySelector('.cx-log')?.open;
            render(); const s = host.querySelector('[data-cx7-haut]'); if (s && v && s.options[v]) s.value = v; if (log) host.querySelector('.cx-log').open = true; if (k) (host.querySelector(k) || host.querySelector('.cx-hand button[data-c]'))?.focus({preventScroll: true});
        };
        root.addEventListener('resize', () => { clearTimeout(rend); rend = setTimeout(() => { if (host.isConnected) draw(); }, 150); }, {signal: api.signal});
        api.sub(`${def.icon} ${def.name} · ${api.plural(st().n, 'joueur')}${g.faces ? ` · ${i18n('figures aux portraits des ancêtres')}` : ''}`);
        api.onCleanup(() => { clearTimeout(botT); clearTimeout(rend); sh?.settle(); sh?.stop(); api.save(); });
        avant = new Map(); pump();
    }

    /* ═════ La préparation : les réglages de chaque jeu, et l'aperçu ═════ */
    const change = {
        onOpt(t, c) { const k = t.dataset?.cx7Opt, b = t.dataset?.cx7Tog, m = t.dataset?.cx7Col; if (m) { c[m] = t.value; return true; } if (k) { c[k] = k === 'c7Suits' ? t.value : Number(t.value); return true; } if (b) { c[b] = t.checked; return true; } return false; },
        onSeg(name, v, c) { if (!name.startsWith('c7')) return false; c[name] = v; return true; },
    };
    KEYS.forEach(k => { C().get(k).ui = {table, clean: propre(k), optsHtml: reglages(k), opts: options(k), ...change, ...(notes[k] ? {note: notes[k]} : {})}; });

    /** « la main se distribue » : ta main du jeu choisi, avec les réglages du moment ; « 🃏 Autre main » en donne une nouvelle */
    (root.LCNDA_CARTES_SETUP = root.LCNDA_CARTES_SETUP || []).push((form, c) => {
        const hasard = () => Math.random().toString(36).slice(2, 10); let graine = hasard(), T = 0, faces = null, dernier = '';
        const montre = neuve => {
            const box = form.querySelector('[data-cx7-prev]'); if (!box || !KEYS.includes(c.game)) { dernier = ''; return; }
            const G = C().get(c.game), n = G.players.includes(c.players?.length) ? c.players.length : G.def, st = C().create(c.game, {n, seed: graine, levels: Array(n).fill('facile'), names: [], opts: options(c.game)(c)}), L = LOOK(c, c.game), tap = tapis(L), h = st.hands[moi];
            const m = serre(h.length, Math.min(520, box.clientWidth || 340) - (tap.cls ? 28 : 0), 84), pin = pinceau(L, () => (c.portraits === false ? null : faces), portrait);
            box.innerHTML = `<div class="jfp cx cx7" data-back="${escH(J().cardBack.key(c))}" ${attrs(L)} style="--cw:${m.w}px;--ch:${Math.round(m.w * RATIO[L.form])}px;--ov:${m.ov}px"><p class="muted jf-small">${escH(i18n('Ta main, pour voir :'))}</p><div class="cx7-board cx7-essai${tap.cls}"${tap.att}><div class="cx-hand${m.cls}" data-cx7-pioche>${h.map(x => pin.carte(st, x)).join('')}</div></div></div>`;
            form.querySelectorAll('[data-cx7-si]').forEach(el => { const x = el.dataset.cx7Si; el.hidden = x === 'mien' ? L.mat !== 'mien' : (x === 'fr') !== L.fr; });
            const ex = form.querySelector('[data-cx7-ex]'), mo = form.querySelector('.cx7-motifs'); if (ex) ex.textContent = i18n('Par exemple : {list}.', {list: exemples(c.game, L.fr)}); if (mo) mo.style.cssText = coul(L); // les petits dessins des motifs, à la couleur du tapis
            if ((neuve || dernier !== c.game) && L.bouge && !calme()) glisse(box, new Map()); dernier = c.game;
        };
        const bientot = () => { clearTimeout(T); T = setTimeout(() => { if (form.isConnected) montre(false); }, 0); };
        form.addEventListener('click', e => { if (e.target.closest?.('[data-cx7-autre]')) { e.preventDefault(); graine = hasard(); montre(true); } else bientot(); });
        form.addEventListener('change', bientot); montre(true);
        // les portraits : les plus anciens hommes pour les Rois, puis les Cavaliers ; des femmes pour les Dames ; les plus jeunes hommes pour les Valets
        Promise.resolve(J().peopleFor?.(c)).then(r => {
            const age = (a, b) => (b.gen || 0) - (a.gen || 0) || (a.by || 9999) - (b.by || 9999), H = (r?.people || []).filter(p => p.g === 'm').sort(age), F = (r?.people || []).filter(p => p.g === 'f').sort(age), out = {}, mets = (k, l) => l.forEach((p, s) => { out[`${k}-${s}`] = p; });
            mets(14, H.slice(0, 4)); mets(13, F.slice(0, 4)); mets(12, H.slice(4, 8)); mets(11, H.slice(8).slice(-4)); faces = out; bientot();
        }).catch(() => {});
    });
})();
