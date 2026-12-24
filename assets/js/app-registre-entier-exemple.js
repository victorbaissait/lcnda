/* LCNDA — 📚 « Tout un registre » : l'exemple inventé de « 🧪 Essayer avec un exemple » (chargé seulement quand on le demande).
 * Un petit dénombrement dessiné ici même (huit photos), et le relevé que quelqu'un en aurait fait, avec ses fautes : tout est inventé,
 * les noms comme les lieux. Rien n'est rangé dans la base. Le même que dans la maquette validée. */
(function () {
    'use strict';
    window.LCNDA_REGISTRE_EXEMPLE = (() => {
        const V = [ // ce qui est vraiment écrit sur les feuilles : n°, nom, prénom, métier, âge
            ['1 Mazaud Jean|laboureur|52', '2 Lacombe Marie|sa femme|47', '3 Mazaud Étienne|tisserand|24', '4 Mazaud Jeanne|fileuse|19', '5 Valombre Pierre|meunier|61', '6 Durand Anne|sa femme|55', '7 Valombre Jacques|garçon meunier|22', '8 Rochebrune Antoine|maçon|38', '9 Durand Catherine|sa femme|36', '10 Rochebrune Jean|écolier|11', '11 Fontclair Louis|sabotier|44', '12 Lacombe Françoise|veuve|70', '13 Fontclair Marie|servante|26', '14 Montredon Jean|berger|17'],
            ['15 Montredon Pierre|laboureur|49', '16 Mazaud Catherine|sa femme|45', '17 Montredon Jean|laboureur|23', '18 Grandval Blaise|forgeron|40', '19 Valombre Marie|sa femme|37', '20 Grandval Antoine|apprenti|14', '21 Durand Jean|charron|33', '22 Lacombe Anne|lingère|29', '23 Durand Pierre|enfant|3', '24 Boisredon Simon|tailleur|58', '25 Boisredon Louise|couturière|31', '26 Mazaud Blaise|tisserand|35', '27 Fontclair Jeanne|sa femme|30', '28 Mazaud Louis|enfant|6'],
            ['29 Lacombe François|vigneron|46', '30 Grandval Marie|sa femme|43', '31 Lacombe Jean|vigneron|21', '32 Lacombe Antoinette|fileuse|18', '33 Rochebrune Gabriel|tonnelier|39', '34 Boisredon Anne|sa femme|34', '35 Rochebrune Marie|enfant|8', '36 Valombre Étienne|journalier|28', '37 Montredon Françoise|sa femme|27', '38 Durand Guillaume|cordonnier|62', '39 Durand Jeanne|fileuse|25', '40 Fontclair Jean|journalier|30', '41 Mazaud Pierre|journalier|20'],
            ['42 Grandval Louis|bûcheron|51', '43 Lacombe Jeanne|sa femme|48', '44 Grandval Pierre|bûcheron|24', '45 Boisredon Marie|servante|21', '46 Durand Antoine|charbonnier|57'],
        ].map(p => p.map(l => { const [a, m, g] = l.split('|'), w = a.split(' '); return {n: Number(w[0]), nom: w[1], prenom: w[2], metier: m, age: g}; }));
        const Q = ['Le Bourg', 'Le Moulin', 'La Côte', 'La Forêt'], FOLIO = ['f° 1 recto', 'f° 1 verso', 'f° 2 recto', 'f° 2 verso'];
        // les photos : feuille, agrandissement, ce qu'on voit de la feuille (centre), angle ; « flou » : ratée
        const PH = {
            2101: {t: 1}, 2102: {p: 0, k: .94, cx: 450, cy: 600, a: -.4}, 2103: {p: 0, k: 1.62, cx: 415, cy: 860, a: 1.6}, 2104: {p: 1, k: .94, cx: 450, cy: 600, a: .7},
            2105: {p: 1, k: .98, cx: 480, cy: 620, a: 3, flou: 1}, 2106: {p: 2, k: .94, cx: 450, cy: 600, a: -1.4}, 2107: {p: 2, k: 1.55, cx: 420, cy: 410, a: 2.4}, 2108: {p: 3, k: .94, cx: 450, cy: 600, a: .5},
        };
        const HAND = '"Snell Roundhand","Apple Chancery","Segoe Script","URW Chancery L","Z003","Comic Sans MS",cursive';
        const X = {n: 70, nom: 138, prenom: 350, metier: 545, age: 790}, y0 = 214, dy = 64, cache = new Map(), zones = {};
        function sheet(c, p) {
            c.fillStyle = '#f7f1e2'; c.fillRect(20, 20, 860, 1160); c.strokeStyle = '#080808'; c.lineWidth = 2; c.strokeRect(20, 20, 860, 1160);
            c.fillStyle = '#2a2a4a'; c.textBaseline = 'alphabetic'; c.font = '30px ' + HAND; c.fillText(Q[p], 70, 84); c.textAlign = 'right'; c.fillText(FOLIO[p], 830, 84); c.textAlign = 'left';
            c.strokeStyle = '#8a8372'; c.lineWidth = 1.2; c.beginPath(); for (const x of [122, 334, 530, 770]) { c.moveTo(x, 118); c.lineTo(x, 1130); } c.moveTo(50, 152); c.lineTo(850, 152); c.stroke();
            c.font = '20px ' + HAND; for (const [t, x] of [['N°', 70], ['Nom', 138], ['Prénom', 350], ['Métier', 545], ['Âge', 785]]) c.fillText(t, x, 142);
            V[p].forEach((l, i) => {
                const y = y0 + i * dy, w = Math.sin(i * 7.3) * 5; c.font = (32 + (i % 3)) + 'px ' + HAND;
                c.fillText(l.n, X.n, y); c.fillText(l.nom, X.nom + w, y); c.fillText(l.prenom, X.prenom + w / 2, y); c.font = '27px ' + HAND; c.fillText(l.metier, X.metier, y, 215); c.fillText(l.age, X.age, y);
                c.strokeStyle = '#d5ccb5'; c.beginPath(); c.moveTo(50, y + 19); c.lineTo(850, y + 19); c.stroke();
                if (l.n === 38) { c.fillStyle = '#2a2a4a'; c.beginPath(); c.arc(248, y - 12, 13, 0, 7); c.arc(262, y - 2, 8, 0, 7); c.fill(); }
                if (l.n === 32) { c.fillStyle = '#f7f1e2'; c.fillRect(398, y - 30, 40, 40); c.fillStyle = '#2a2a4a'; }
            });
        }
        /** la photo dessinée, et la place de chaque nom : quatre points au milieu de l'écriture */
        function photo(id) {
            if (cache.has(id)) return cache.get(id);
            const f = PH[id], cv = document.createElement('canvas'); cv.width = 900; cv.height = 1200; const c = cv.getContext('2d'); c.fillStyle = '#4a4d55'; c.fillRect(0, 0, 900, 1200);
            if (f.t) { c.fillStyle = '#e4d8bb'; c.fillRect(70, 60, 760, 1080); c.strokeStyle = '#080808'; c.lineWidth = 3; c.strokeRect(70, 60, 760, 1080); c.fillStyle = '#2a2a4a'; c.textAlign = 'center'; [['Dénombrement', 74, 420], ['des habitants', 50, 500], ['de Valombre', 66, 590], ['1793', 58, 700]].forEach(([t, s, y]) => { c.font = s + 'px ' + HAND; c.fillText(t, 450, y); }); }
            else { if (f.flou) c.filter = 'blur(11px)'; c.translate(450, 600); c.rotate(f.a * Math.PI / 180); c.scale(f.k, f.k); c.translate(-f.cx, -f.cy); sheet(c, f.p); }
            cache.set(id, cv); return cv;
        }
        function zone(id, i) { // la ligne i de la feuille, sur cette photo (null si elle n'y est pas en entier)
            const f = PH[id], a = f.a * Math.PI / 180, l = V[f.p][i], y = y0 + i * dy - 11, x1 = X.nom - 6, x2 = X.prenom + 24 + l.prenom.length * 15, q = [];
            for (let k = 0; k < 4; k++) { const x = (x1 + (x2 - x1) * k / 3 - f.cx) * f.k, yy = (y - f.cy) * f.k; q.push(Math.round(450 + x * Math.cos(a) - yy * Math.sin(a)), Math.round(600 + x * Math.sin(a) + yy * Math.cos(a))); }
            return q.some((v, k) => v < 0 || v > (k % 2 ? 1175 : 900)) ? null : [Math.round(25 * f.k), ...q];
        }
        const TITRES = ['N°', 'Nom lu', 'Prénom lu', 'Métier', 'Âge', 'Photo(s)', 'Quartier', 'Lecture', 'À noter'];
        /** le tableau rendu par l'IA ; v2 : le même, relu plus tard */
        function table(v2) {
            const rows = [], pos = {};
            V.forEach((p, k) => p.forEach((l, i) => {
                if (!v2 && (k === 3 || l.n === 23)) return;
                const x = {...l, lu: 'nette', note: ''}, ids = Object.keys(PH).filter(id => PH[id].p === k && !PH[id].flou && zone(id, i));
                if (l.n === 3 && !v2) Object.assign(x, {nom: 'Mazand?', lu: 'douteuse', note: 'Fin du nom mal formée'});
                if (l.n === 18 && !v2) Object.assign(x, {nom: 'Grandvel?', lu: 'douteuse'});
                if (l.n === 32 && !v2) Object.assign(x, {prenom: 'An…nette', lu: 'incomplète', note: 'Papier déchiré au milieu du prénom'});
                if (l.n === 38 && !v2) Object.assign(x, {lu: 'douteuse', nom: 'Durand?', note: 'Tache d’encre'});
                if (l.n === 8 && !v2) x.age = '88'; if (l.n === 14 && !v2) x.prenom = 'Jehan'; if (l.n === 36) x.nom = v2 ? 'Valombré' : 'Valombra';
                const add = () => { rows.push([x.n, x.nom, x.prenom, x.metier, Number(x.age), ids.join(', '), Q[k], x.lu, x.note]); for (const id of ids) (pos[id] = pos[id] || []).push([rows.length, ...zone(id, i)]); };
                add(); if (l.n === 12 && !v2) add();
            }));
            return {pos, sheets: [{name: 'Noms', rows: [TITRES, ...rows]},
                {name: 'Les photos', rows: [['Photo', 'Ce que c’est', 'Ce que montre la photo', 'Autres photos de la même page', 'Netteté'], ['IMG_2101.JPG', 'Page de titre', 'La couverture du cahier', '', 'nette'], ['IMG_2102.JPG', 'Liste de noms', 'f° 1 recto, en entier', '2103', 'nette'], ['IMG_2103.JPG', 'Liste de noms', 'f° 1 recto, le bas de plus près', '2102', 'nette'], ['IMG_2104.JPG', 'Liste de noms', 'f° 1 verso, en entier', '2105', 'nette'], ['IMG_2105.JPG', 'Photo ratée', 'f° 1 verso, floue', '2104', 'floue'], ['IMG_2106.JPG', 'Liste de noms', 'f° 2 recto, en entier', '2107', 'nette'], ['IMG_2107.JPG', 'Liste de noms', 'f° 2 recto, le haut de plus près', '2106', 'nette'], ['IMG_2108.JPG', 'Liste de noms', 'f° 2 verso, en entier', '', 'nette']]},
                {name: 'Mode d’emploi', rows: [['Rubrique', 'Ce que cela veut dire'], ['Lecture', '« douteuse » : une lettre au moins n’est pas sûre.'], ['Photo(s)', 'Le numéro du fichier. Plusieurs numéros : la même page, photographiée plusieurs fois.']]}]};
        }
        return {V, files: Object.keys(PH).map(id => 'IMG_' + id + '.JPG'), photo, table, fichier: 'denombrement-valombre.xlsx', fichier2: 'denombrement-valombre-relu.xlsx', titre: 'Dénombrement de Valombre, 1793', cote: 'cote inventée',
            qui: {q: 'gens', nom: 'Simon Boisredon', titre: 'Relevé du dénombrement de Valombre', an: '1987'}, faute: ['Valombra', 'Valombre']}; // une correction déjà faite : on voit qu'une mise à jour la garde
    })();
})();
