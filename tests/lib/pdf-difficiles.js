/* Des PDF difficiles, fabriqués à la main (tout est inventé) : abîmés, protégés, scannés, tournés, sans alphabet, très longs, avec une page qui bloque le lecteur…
 *   const {fabrique, PDF} = require('./lib/pdf-difficiles.js') ; PDF.coupe() → Buffer
 * Pas de bibliothèque : un PDF, ce sont des objets numérotés et la table de leurs places. */
'use strict';
const crypto = require('crypto');
const L1 = s => Buffer.from(String(s).replace(/[’‘]/g, '\x92').replace(/[“]/g, '\x93').replace(/[”]/g, '\x94').replace(/œ/g, '\x9c').replace(/–/g, '\x96').replace(/…/g, '\x85').replace(/•/g, '\x95'), 'latin1');
const txt = s => '(' + String(s).replace(/[\\()]/g, '\\$&') + ')';
/** un crayon : du texte posé à x, y (depuis le haut de la page) ; t : la matrice du texte quand il est écrit tourné */
const ecrit = (x, y, corps, s, {h = 842, gras = false, t = null} = {}) => (t ? `BT /${gras ? 'F2' : 'F1'} ${corps} Tf ${t.join(' ')} ${x} ${h - y} Tm ${txt(s)} Tj ET\n` : `BT /${gras ? 'F2' : 'F1'} ${corps} Tf ${x} ${h - y} Td ${txt(s)} Tj ET\n`);
/** pages : [{c (le dessin), w, h, rot, res (ressources en plus), an (annotations)}] ; o : {objets (objets en plus, à partir du n° 10), racine, avant, info} → Buffer */
function fabrique(pages, o = {}) {
    const O = new Map(), sup = o.objets || {}, n0 = 1000; O.set(1, `<< /Type /Catalog /Pages 2 0 R ${o.racine || ''} >>`);
    O.set(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); O.set(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'); O.set(5, `<< /Producer (LCNDA essais) ${o.info || ''} >>`);
    for (const [k, v] of Object.entries(sup)) O.set(+k, v); const kids = [];
    pages.forEach((p, i) => { const a = n0 + i * 2, w = p.w ?? 595, h = p.h ?? 842; kids.push(`${a} 0 R`); O.set(a, `<< /Type /Page /Parent 2 0 R /MediaBox [${p.boite || `0 0 ${w} ${h}`}]${p.rot ? ` /Rotate ${p.rot}` : ''} /Resources << /Font << /F1 3 0 R /F2 4 0 R ${p.fontes || ''} >> ${p.res || ''} >>${p.c === null ? '' : ` /Contents ${a + 1} 0 R`}${p.an ? ` /Annots [${p.an}]` : ''} >>`); if (p.c !== null) O.set(a + 1, flux(p.c, p.dico)); });
    O.set(2, `<< /Type /Pages /Count ${o.compte ?? pages.length} /Kids [${kids.join(' ')}] >>`);
    const cle = o.cle || null, L = [L1((o.avant || '') + '%PDF-1.6\n%\xe2\xe3\xcf\xd3\n')], place = new Map(); let at = L[0].length; const put = b => { b = Buffer.isBuffer(b) ? b : L1(b); L.push(b); at += b.length; };
    for (const k of [...O.keys()].sort((a, b) => a - b)) { place.set(k, at); let v = O.get(k); if (typeof v === 'object' && !Buffer.isBuffer(v)) { const corps = cle ? cle.chiffre(k, v.corps) : v.corps; put(`${k} 0 obj\n<< ${v.dico} /Length ${corps.length} >>\nstream\n`); put(corps); put('\nendstream\nendobj\n'); } else put(`${k} 0 obj\n${v}\nendobj\n`); }
    let extra = ''; if (cle) { const k = 9; place.set(k, at); put(`${k} 0 obj\n${cle.objet}\nendobj\n`); extra = ` /Encrypt ${k} 0 R /ID [<${cle.id}> <${cle.id}>]`; }
    const x0 = at, max = Math.max(...place.keys()); let x = `xref\n0 ${max + 1}\n0000000000 65535 f \n`; const l = []; for (let k = 1; k <= max; k++) l.push(place.has(k) ? `${String(place.get(k) + (o.decale || 0)).padStart(10, '0')} 00000 n \n` : '0000000000 00000 f \n'); x += l.join('');
    put(`${x}trailer\n<< /Size ${max + 1} /Root 1 0 R /Info 5 0 R${extra} >>\nstartxref\n${x0 + (o.decale || 0)}\n%%EOF\n`); return Buffer.concat(L);
}
const flux = (c, dico = '') => ({corps: Buffer.isBuffer(c) ? c : L1(c), dico});

/* le chiffrement d'origine des PDF (RC4, 40 bits) : le mot de passe de lecture, et celui du propriétaire */
const PAD = Buffer.from('28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A', 'hex'), md5 = b => crypto.createHash('md5').update(b).digest();
const rc4 = (cle, d) => { const S = Uint8Array.from({length: 256}, (_, i) => i), o = Buffer.alloc(d.length); let j = 0; for (let i = 0; i < 256; i++) { j = (j + S[i] + cle[i % cle.length]) & 255; [S[i], S[j]] = [S[j], S[i]]; } for (let k = 0, i = 0, q = 0; k < d.length; k++) { i = (i + 1) & 255; q = (q + S[i]) & 255; [S[i], S[q]] = [S[q], S[i]]; o[k] = d[k] ^ S[(S[i] + S[q]) & 255]; } return o; };
function serrure(lecture, proprietaire) {
    const bourre = s => Buffer.concat([L1(s), PAD]).subarray(0, 32), id = 'a1b2c3d4e5f60718293a4b5c6d7e8f90', P = -44, O = rc4(md5(bourre(proprietaire || lecture)).subarray(0, 5), bourre(lecture)), p4 = Buffer.alloc(4); p4.writeInt32LE(P);
    const K = md5(Buffer.concat([bourre(lecture), O, p4, Buffer.from(id, 'hex')])).subarray(0, 5), U = rc4(K, PAD), hex = b => `<${b.toString('hex')}>`;
    return {id, objet: `<< /Filter /Standard /V 1 /R 2 /O ${hex(O)} /U ${hex(U)} /P ${P} >>`, chiffre: (n, d) => rc4(md5(Buffer.concat([K, Buffer.from([n & 255, n >> 8 & 255, n >> 16 & 255, 0, 0])])).subarray(0, 10), d)};
}

/* ═════════ le texte d'un petit rapport inventé ═════════ */
const TITRE = 'Étienne Mazaud, sabotier de Montval', X0 = 60;
/** une page de rapport : un titre, deux phrases, un tableau (Question, Ce qu'on peut dire, Degré, Preuve) */
function rapport(n, sur = {}) {
    const e = (x, y, c, s, g) => ecrit(x, y, c, s, {h: sur.h || 842, gras: g}); let c = '';
    if (n === 1) c += e(X0, 90, 24, TITRE, 1) + e(X0, 118, 11, 'Version 2, 4 mai 2024') + e(X0, 150, 11, 'Ce rapport rassemble ce que les archives disent de lui, page par page.');
    c += e(X0, 200, 16, `${n}. Ce que l’on sait, partie ${n}`, 1) + e(X0, 230, 11, `Étienne Mazaud naît à Montval le ${n % 27 + 1} mars 1801. Il épouse Jeanne Lacombe le 12 mai 1828.`) + e(X0, 246, 11, 'Il est sabotier à Valombre, où il meurt en 1871, chez son fils Pierre.');
    const y0 = 290, col = [X0, 150, 380, 450], T = [['Question', 'Ce que l’on peut dire', 'Degré', 'Preuve'], ['Métier', 'Sabotier à Valombre', 'Établi', 'acte 12'], ['Mariage', '12 mai 1828 à Montval', 'Établi', 'acte 14'], ['Enfants', 'Pierre et Marie Mazaud', 'Probable', 'acte 21']];
    T.forEach((l, i) => l.forEach((s, k) => { c += e(col[k], y0 + i * 22, 10, s, i === 0); })); return c + e(290, 815, 9, String(n));
}
const long = n => Array.from({length: n}, (_, i) => ({c: rapport(i + 1)}));
/** une image d'une page scannée (gris, deux points de large) : aucun texte */
const IMAGE = {10: flux(Buffer.from([0xe8, 0xd0, 0xd0, 0xe8]), '/Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceGray /BitsPerComponent 8')}, scan = {c: 'q 500 0 0 740 47 50 cm /Im1 Do Q\n', res: '/XObject << /Im1 10 0 R >>'};
/** des dessins qui s'appellent deux fois l'un l'autre, sur beaucoup d'étages : des milliards de dessins, le lecteur n'en sort jamais */
function etages(n, fin, premier = 20) { const O = {}; for (let i = 0; i < n; i++) O[premier + i] = flux(i === n - 1 ? fin : '/X Do /X Do\n', `/Type /XObject /Subtype /Form /BBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >>${i === n - 1 ? '' : ` /XObject << /X ${premier + i + 1} 0 R >>`} >>`); return O; }

const PDF = {
    /** rien de difficile : pour comparer */
    normal: (n = 3) => fabrique(long(n)),
    /** le téléchargement s'est arrêté avant la fin */
    coupe: () => { const b = fabrique(long(12)); return b.subarray(0, Math.round(b.length * .55)); },
    /** la table des places est fausse */
    places: () => fabrique(long(4), {decale: 37}),
    /** l'en-tête d'un PDF, et rien de bon derrière */
    casse: () => Buffer.concat([L1('%PDF-1.7\n'), Buffer.from(Array.from({length: 6000}, (_, i) => (i * 7919 + (i >> 3)) & 255))]),
    /** d'autres octets avant le PDF (une pièce jointe mal détachée) */
    avant: () => fabrique(long(2), {avant: 'Content-Type: application/pdf\r\n\r\n'}),
    protege: (mdp = 'valombre', n = 0) => fabrique(long(2), {cle: serrure(mdp, 'maître'), info: n ? `/Numero ${n}` : ''}), // n : un autre fichier, au même mot de passe
    /** le propriétaire interdit la copie, mais le PDF s'ouvre sans rien demander */
    interdit: () => fabrique(long(2), {cle: serrure('', 'maître')}),
    scan: (n = 3) => fabrique(Array.from({length: n}, () => scan), {objets: IMAGE}),
    mixte: () => fabrique([{c: rapport(1)}, scan, {c: rapport(3)}, {c: null}, {c: rapport(5)}], {objets: IMAGE}),
    blanches: () => fabrique([{c: null}, {c: ''}]),
    pied: () => fabrique([{c: rapport(1)}, {c: ecrit(290, 815, 9, '2')}, {c: rapport(3)}]),
    zeroPage: () => fabrique([]),
    /** le fichier annonce plus de pages qu'il n'en a */
    compte: () => fabrique(long(2), {compte: 5}),
    /** la page affichée tournée (/Rotate) : le texte reste droit à l'écran */
    tourne: rot => fabrique([{c: rapport(1), rot}, {c: rapport(2)}]),
    /** un tableau couché : le texte est écrit de bas en haut (270) ou de haut en bas (90) dans une page droite */
    couche: (sens = 270) => fabrique([{c: rapport(1)}, {c: couche(sens)}]),
    marge: () => fabrique(Array.from({length: 5}, (_, i) => ({c: rapport(i + 1) + ecrit(24, 600, 8, 'Reproduction interdite', {t: [0, 1, -1, 0]}) + (i === 2 ? ecrit(575, 700, 9, 'Vu aux archives le 3 juin 1990', {t: [0, 1, -1, 0]}) : '')}))),
    boite: () => fabrique([{c: rapport(1), boite: '0 0 0 0'}, {c: rapport(2), boite: '-100 -50 495 792'}, {c: rapport(3), boite: '595 842 0 0'}]),
    geante: () => fabrique([{c: rapport(1, {h: 14400}), w: 14400, h: 14400}]),
    /** les lettres dessinées n'ont pas d'alphabet : le texte copié n'a pas de sens */
    alphabet: () => fabrique([{c: rapport(1)}, {c: rapport(2).replace(/\(([^)]*)\) Tj/g, (_, s) => `(${[...s].map(c => (/[a-zàéè’]/i.test(c) ? 'bcdfghjklmnpqrstvwxz'[c.charCodeAt(0) * 7 % 20] : c)).join('')}) Tj`)}]),
    formulaire: () => fabrique([{c: ecrit(X0, 90, 18, 'Fiche de famille', {gras: 1}) + ecrit(X0, 140, 11, 'Nom et prénom :') + ecrit(X0, 170, 11, 'Né le :') + ecrit(X0, 200, 11, 'Cette fiche se remplit à l’écran, puis se garde avec les autres papiers.'), an: '30 0 R 31 0 R'}], {racine: '/AcroForm << /Fields [30 0 R 31 0 R] /DA (/F1 11 Tf 0 g) /DR << /Font << /F1 3 0 R >> >> >>', objets: {30: `<< /Type /Annot /Subtype /Widget /FT /Tx /T (nom) /V ${txt('Jeanne Lacombe')} /Rect [170 696 420 712] /F 4 /DA (/F1 11 Tf 0 g) >>`, 31: `<< /Type /Annot /Subtype /Widget /FT /Tx /T (date) /V ${txt('14 juin 1804')} /Rect [170 666 420 682] /F 4 /DA (/F1 11 Tf 0 g) >>`}}),
    notes: () => fabrique([{c: rapport(1), an: '30 0 R 31 0 R'}], {objets: {30: `<< /Type /Annot /Subtype /FreeText /Rect [60 380 400 420] /Contents ${txt('Vu le 3 juin 1990 : Pierre Mazaud signe avec son père.')} /DA (/F1 11 Tf 0 g) /F 4 >>`, 31: `<< /Type /Annot /Subtype /Text /Rect [500 500 520 520] /Contents ${txt('À revoir : la date du mariage.')} /F 4 >>`}}),
    joints: () => fabrique(long(1), {racine: '/Names << /EmbeddedFiles << /Names [(relevé.csv) 30 0 R] >> >>', objets: {30: '<< /Type /Filespec /F (relevé.csv) /EF << /F 31 0 R >> >>', 31: flux('nom;date\nMazaud;1801\n', '/Type /EmbeddedFile')}}),
    ancienFormulaire: () => fabrique([{c: ecrit(X0, 90, 12, 'Please wait... If this message is not eventually replaced with the proper contents of the document, your PDF viewer may not be able to display this type of document.')}], {racine: '/AcroForm << /Fields [] /XFA 30 0 R >>', objets: {30: flux('<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"><template xmlns="http://www.xfa.org/schema/xfa-template/3.0/"></template></xdp:xdp>')}}),
    /** des points de conduite, des lignes de chiffres, des traits d'union à n'en plus finir */
    points: () => fabrique([{c: rapport(1)}, {c: Array.from({length: 40}, (_, i) => ecrit(X0, 80 + i * 17, 9, ['Chapitre ' + (i + 1) + ' ' + '. '.repeat(90) + (i + 3), '1847-'.repeat(24), 'A-'.repeat(60) + '!', 'Mazaud '.repeat(16), '_'.repeat(110)][i % 5])).join('')}]),
    /** un tableau sur trois pages, dont la première ligne d'une page n'est pas une ligne à elle : ce qui faisait tomber toute la lecture */
    tableau3: () => { const col = [X0, 150, 330, 450], l = (y, t, g) => t.map((s, k) => (s ? ecrit(col[k], y, 10, s, {gras: g}) : '')).join(''), pg = (n, deb) => ({c: (n === 1 ? ecrit(X0, 80, 18, 'Les gens du registre de Montval', {gras: 1}) + l(120, ['N°', 'Nom', 'Ce qu’il dit', 'Page'], 1) : deb) + Array.from({length: 28}, (_, i) => l((n === 1 ? 144 : 100) + i * 24, [`${n}${String(i + 1).padStart(2, '0')}`, ['Pierre Mazaud', 'Jeanne Lacombe', 'Louis Durand', 'Marie Valombre'][i % 4], ['maçon à Montval', 'fileuse', 'tailleur de pierres', 'servante'][i % 4], String(i + 3)])).join('')}); return fabrique([pg(1), pg(2, ecrit(X0, 60, 10, 'suite du registre, sans son en-tête, sur toute la largeur de la page')), pg(3, ecrit(330, 76, 10, 'et sa femme'))]); },
    /** une ligne à deux morceaux puis un titre : le tableau de la page d'avant croit continuer (la vraie panne) */
    suite: () => { const l = (y, a, b) => ecrit(X0, y, 10, a) + ecrit(110, y, 10, b); return fabrique([{c: ecrit(X0, 90, 18, 'Ce qu’il reste à faire', {gras: 1}) + ecrit(X0, 600, 11, 'Dans l’ordre, avec ce que chaque piste peut donner pour la suite des recherches.') + [0, 1, 2, 3].map(i => l(690 + i * 24, `${i + 1}.`, ['Relire le registre de Montval', 'Demander l’acte de Valombre', 'Chercher le contrat de 1828', 'Voir la matrice cadastrale'][i])).join('')}, {c: ecrit(X0, 70, 9, 'Chapitre 2') + ecrit(110, 70, 9, 'Les voisins') + ecrit(X0, 110, 20, 'Les voisins de Montval', {gras: 1}) + ecrit(X0, 150, 11, 'Louis Durand et Marie Valombre habitent la maison d’à côté en 1836.')}]); },
    /** une page de 70 000 morceaux de texte : un plan écrit lettre à lettre */
    lettres: (n = 70000) => { const L = []; for (let i = 0; i < n; i++) L.push(`BT /F1 3 Tf ${20 + i % 270 * 2} ${820 - Math.floor(i / 270) * 3} Td (${'abcdeilnorstu'[i % 13]}) Tj ET`); return fabrique([{c: rapport(1)}, {c: L.join('\n')}, {c: rapport(3)}]); },
    /** une page qui bloque le lecteur pour toujours, entre deux pages ordinaires */
    bloque: (combien = 1) => fabrique([{c: rapport(1)}, ...Array.from({length: combien}, () => ({c: '/X Do\n', res: '/XObject << /X 20 0 R >>'})), {c: rapport(3)}], {objets: etages(40, ecrit(X0, 90, 11, 'jamais'))}),
    /** le texte se lit, mais le dessin de la page ne finit jamais (un motif sans fin) */
    dessin: () => fabrique([{c: rapport(1)}, {c: '/Pattern cs /M scn 50 50 495 200 re f\n' + rapport(2), res: '/Pattern << /M 15 0 R >>'}, {c: rapport(3)}], {objets: {15: flux('/X Do\n', '/Type /Pattern /PatternType 1 /PaintType 1 /TilingType 1 /BBox [0 0 400 400] /XStep 400 /YStep 400 /Resources << /XObject << /X 20 0 R >> >>'), ...etages(40, '0 0 10 10 re f\n')}}),
    /** une page dont le dessin est abîmé : ce n'est pas du texte compressé, comme le fichier le dit */
    page: () => fabrique([{c: rapport(1)}, {c: Buffer.from(Array.from({length: 900}, (_, i) => (i * 131 + 17) & 255)), dico: '/Filter /FlateDecode'}, {c: rapport(3)}]),
    /** une page qui manque dans le fichier */
    manque: () => { const b = fabrique(long(3)).toString('latin1'); return Buffer.from(b.replace('1002 0 obj\n<< /Type /Page ', '1002 0 obj\n<< /Type /Pagf '), 'latin1'); },
    grand: (n = 1200) => fabrique(long(n)),
    /** ce qui se dit « .pdf » et n'en est pas un */
    faux: k => ({web: L1('<!DOCTYPE html><html><body>Page introuvable</body></html>'), image: Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), zip: Buffer.concat([L1('PK\x03\x04'), Buffer.alloc(200, 1)]), zero: Buffer.alloc(5000), texte: L1('Un texte, tout simplement.')}[k]),
};
function couche(sens) { // le même tableau, écrit tourné d'un quart de tour
    const t = sens === 90 ? [0, -1, 1, 0] : [0, 1, -1, 0], P = (x, y) => (sens === 90 ? [595 - y, x] : [y, 842 - x]), e = (x, y, c, s, g) => { const [a, b] = P(x, y); return ecrit(a, b, c, s, {gras: g, t}); }; let c = e(60, 70, 16, 'Le tableau couché des enfants', 1); const col = [60, 220, 430, 620];
    [['Question', 'Ce que l’on peut dire', 'Degré', 'Preuve'], ['Naissance de Pierre', '3 avril 1830 à Montval', 'Établi', 'acte 31'], ['Naissance de Marie', '9 juin 1833 à Montval', 'Établi', 'acte 32'], ['Mort de Louis', '2 août 1840 à Valombre', 'Probable', 'acte 33']].forEach((l, i) => l.forEach((s, k) => { c += e(col[k], 120 + i * 22, 10, s, i === 0); })); return c + e(60, 260, 11, 'Pierre Mazaud est le premier enfant du couple, et le seul qui signe les actes.');
}
module.exports = {fabrique, ecrit, rapport, flux, serrure, etages, PDF};
