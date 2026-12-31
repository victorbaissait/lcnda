/* 📄 Des documents entièrement inventés, de formes différentes : un dossier (chapitres, tableaux, lettres, longue liste en colonnes), un livre, un article en deux colonnes, les notes d'un cousin.
 *   html(nom, version) → la page ; pdf(page, nom, fichier, version) → le PDF qu'un navigateur en fait ; pages(nom) → ce que le lecteur de l'app en a tiré (gardé en .json, pour les essais sans navigateur).
 * Après un changement du lecteur (app-lire-pdf.js) ou d'un document : node tests/lib/documents-inventes.js refait les .json */
'use strict';
const fs = require('fs'), path = require('path'), DIR = path.join(__dirname, '../fixtures/document-lu'), NOMS = ['rose', 'livre', 'article', 'cousin'];
const html = (nom, version = 3) => (nom === 'rose' ? require(path.join(DIR, 'rose.js')).doc(version) : fs.readFileSync(path.join(DIR, nom + '.html'), 'utf8'));
/** « sommaire » : le PDF garde la liste de ses titres (un dossier fait par un logiciel) ; un livre a son nom en haut de chaque page */
async function pdf(p, nom, fichier, version = 3, sommaire = nom === 'rose' || nom === 'livre') {
    await p.setContent(html(nom, version)); const tete = nom === 'livre', bande = t => `<div style="font-size:8px;width:100%;text-align:center">${t}</div>`;
    await p.pdf({path: fichier, preferCSSPageSize: true, outline: sommaire, tagged: sommaire, displayHeaderFooter: tete, headerTemplate: bande('Les Mazaud, meuniers de Montval'), footerTemplate: bande('<span class="pageNumber"></span>'), ...(tete ? {margin: {top: '18mm', bottom: '20mm', left: '15mm', right: '15mm'}} : {})});
    return fichier;
}
const pages = nom => JSON.parse(fs.readFileSync(path.join(DIR, nom + '.json'), 'utf8'));
module.exports = {NOMS, html, pdf, pages};

if (require.main === module) (async () => {
    const R = require('../robot-maladroit.js'), os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-doc-')), B = await R.start({base: 'vide', w: 1200, h: 900}), p = B.page, q = await p.context().newPage();
    const rond = o => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v)));
    try {
        await p.evaluate(() => window.LCNDA_EXT.rangerTrouve.open('document')); await p.waitForSelector('.dlu [data-z="in"]', {state: 'attached'}); await p.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'zz'; document.body.append(i); });
        for (const n of NOMS) {
            await p.setInputFiles('#zz', await pdf(q, n, path.join(tmp, n + '.pdf')));
            const j = await p.evaluate('(async () => { const r = await window.LCNDA_LIRE_PDF.lire(document.getElementById("zz").files[0], {alive: () => true, dire() {}}), o = {pages: r.pages, signets: r.signets}; r.lecteur.fermer(); return o; })()');
            fs.writeFileSync(path.join(DIR, n + '.json'), JSON.stringify(rond(j)) + '\n'); console.log(n, j.pages.length, 'pages,', j.signets.length, 'titres au sommaire');
        }
    } finally { await B.stop(); fs.rmSync(tmp, {recursive: true, force: true}); }
})().catch(e => { console.error('✗', String(e.stack || e).slice(0, 600)); process.exit(1); });
