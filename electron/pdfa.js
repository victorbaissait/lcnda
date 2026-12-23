'use strict';
/**
 * 🗄 « PDF/A pour l'archivage » (fenêtre « Imprimer » commune, assets/js/app-actions.js → electron/main.js, lcnda:save-pdf) :
 * le PDF balisé fait par Chromium (electron/pdf-balise.js) est REPRIS ici pour viser PDF/A-2b (ISO 19005-2, niveau B) :
 *  - métadonnées XMP « pdfaid:part 2 / conformance B », identiques au dictionnaire d'informations (titre, auteur, dates…) ;
 *  - OutputIntent sRGB (profil ICC fabriqué par l'app elle-même : heritage-layout-pdfa.js → icc(), aucun fichier d'un tiers) ;
 *  - identifiant du fichier (/ID), en-tête %PDF-1.7 ;
 *  - rien qui exécute ou qui va chercher dehors : JavaScript, actions « Launch », sons, films, fichiers joints, /AA… retirés ;
 *  - annotations (liens) marquées « imprimables », images sans /Interpolate, groupes de transparence avec leur espace de couleur.
 * Les polices : Chromium met dans le PDF celles qu'il emploie (celles de l'app sont sous licence SIL OFL, assets/fonts/*\/OFL.txt) ;
 * check() vérifie qu'aucune n'est seulement nommée. Un PDF chiffré est refusé.
 * check(bytes) : les vérifications de l'app (structure, pas un validateur officiel comme veraPDF) → {ok, issues: [{code, msg}]}.
 * Pur : pdf-lib (assets/vendor/pdf-lib, MIT) et le profil sont donnés par l'appelant ; essayé par tests/test-pdfa.js.
 */

const FORBIDDEN_ACTIONS = new Set(['JavaScript', 'Launch', 'Sound', 'Movie', 'ResetForm', 'ImportData', 'Hide', 'SetOCGState', 'Rendition', 'Trans', 'GoTo3DView']);
const FORBIDDEN_ANNOTS = new Set(['3D', 'Sound', 'Screen', 'Movie', 'FileAttachment', 'RichMedia']);

const xmlEsc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** la date à la seconde, en UTC : « D:20261222103000Z » (PDF) et « 2026-12-22T10:30:00Z » (XMP) — les deux disent la même chose */
const pdfDate = (d) => `D:${d.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`;
const xmpDate = (d) => d.toISOString().replace(/\.\d+Z$/, 'Z');
function randomHex(n) {
  const a = new Uint8Array(n);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') globalThis.crypto.getRandomValues(a);
  else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
  return [...a].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Les métadonnées XMP (UTF-8, sans filtre) : mêmes valeurs que le dictionnaire d'informations. */
function xmpPacket(m) {
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
<pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance>
<dc:format>application/pdf</dc:format>
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(m.title)}</rdf:li></rdf:Alt></dc:title>
${m.author ? `<dc:creator><rdf:Seq><rdf:li>${xmlEsc(m.author)}</rdf:li></rdf:Seq></dc:creator>\n` : ''}${m.subject ? `<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(m.subject)}</rdf:li></rdf:Alt></dc:description>\n` : ''}<dc:language><rdf:Bag><rdf:li>${xmlEsc(m.lang)}</rdf:li></rdf:Bag></dc:language>
<xmp:CreateDate>${xmpDate(m.date)}</xmp:CreateDate><xmp:ModifyDate>${xmpDate(m.date)}</xmp:ModifyDate><xmp:MetadataDate>${xmpDate(m.date)}</xmp:MetadataDate><xmp:CreatorTool>${xmlEsc(m.creator)}</xmp:CreatorTool>
<pdf:Producer>${xmlEsc(m.producer)}</pdf:Producer>${m.keywords ? `<pdf:Keywords>${xmlEsc(m.keywords)}</pdf:Keywords>` : ''}
</rdf:Description></rdf:RDF></x:xmpmeta>
${' '.repeat(2000)}
<?xpacket end="w"?>`;
}

/** le nom d'un PDFName (« /GoTo » → « GoTo ») ; '' pour autre chose (pdf-lib minifié : pas de nom de classe fiable) */
const nameOf = (v) => (v && typeof v.encodedName === 'string' ? v.encodedName.replace(/^\//, '') : '');

/** Une chaîne PDF lisible (PDFString ou PDFHexString) ; '' sinon. */
function textOf(L, v) {
  try { if (v instanceof L.PDFString || v instanceof L.PDFHexString) return v.decodeText(); } catch { /* illisible */ }
  return '';
}

/** Tous les dictionnaires du fichier (objets indirects, dictionnaires de flux, et ceux qu'ils contiennent directement). */
function allDicts(L, ctx) {
  const out = [], seen = new Set();
  const visit = (o, depth) => {
    if (!o || depth > 40 || seen.has(o)) return;
    if (o instanceof L.PDFDict) { seen.add(o); out.push(o); for (const [, v] of o.entries()) visit(v, depth + 1); }
    else if (o instanceof L.PDFArray) { seen.add(o); for (let i = 0; i < o.size(); i++) visit(o.get(i), depth + 1); }
    else if (o instanceof L.PDFStream) { seen.add(o); visit(o.dict, depth + 1); }
  };
  for (const [, obj] of ctx.enumerateIndirectObjects()) visit(obj, 0);
  return out;
}

/**
 * bytes (le PDF de Chromium) → Uint8Array du PDF repris pour PDF/A-2b.
 * deps : {PDFLib, icc: Uint8Array (profil sRGB), meta: {title, author, subject, keywords, lang, date}}
 */
async function toPdfA(bytes, { PDFLib: L, icc, meta = {} } = {}) {
  if (!L || !L.PDFDocument) throw new Error('pdf-lib manque');
  if (!(icc instanceof Uint8Array) || icc.length < 132) throw new Error('profil de couleur sRGB manquant');
  let doc;
  try { doc = await L.PDFDocument.load(bytes, { updateMetadata: false }); }
  catch (e) { throw new Error(/encrypt/i.test(String(e && e.message)) ? 'PDF chiffré : impossible d’en faire un PDF/A' : 'PDF illisible : ' + (e && e.message)); }
  if (doc.isEncrypted) throw new Error('PDF chiffré : impossible d’en faire un PDF/A');
  const ctx = doc.context, cat = doc.catalog, N = (s) => L.PDFName.of(s);
  const info0 = ctx.lookup(ctx.trailerInfo.Info);
  const fromInfo = (k) => (info0 instanceof L.PDFDict ? textOf(L, info0.lookup(N(k))) : '');
  const m = {
    title: clean(meta.title || fromInfo('Title') || 'Document', 300),
    author: clean(meta.author || fromInfo('Author'), 200),
    subject: clean(meta.subject || fromInfo('Subject'), 500),
    keywords: clean(meta.keywords || fromInfo('Keywords'), 500),
    lang: /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(meta.lang || '') ? meta.lang : (textOf(L, cat.lookup(N('Lang'))) || 'fr').slice(0, 12),
    creator: 'LCNDA (Carnet numérique des ancêtres)',
    producer: 'LCNDA, PDF/A-2b ; Chromium',
    date: meta.date instanceof Date && !Number.isNaN(meta.date.getTime()) ? meta.date : new Date(),
  };
  if (!/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(m.lang)) m.lang = 'fr';

  // ── rien qui s'exécute, rien de joint ──
  for (const k of ['AA', 'OpenAction', 'AcroForm']) {
    const v = cat.lookup(N(k));
    if (k === 'OpenAction' && v instanceof L.PDFDict && !FORBIDDEN_ACTIONS.has(nameOf(v.get(N('S'))))) continue; // un simple « aller à la page » reste
    if (k === 'AcroForm' && !(v instanceof L.PDFDict && v.lookup(N('XFA')))) { if (v instanceof L.PDFDict) v.delete(N('NeedAppearances')); continue; }
    cat.delete(N(k));
  }
  const names = cat.lookup(N('Names'));
  if (names instanceof L.PDFDict) { names.delete(N('JavaScript')); names.delete(N('EmbeddedFiles')); }
  for (const d of allDicts(L, ctx)) {
    d.delete(N('AA')); d.delete(N('JS'));
    const a = d.lookup(N('A'));
    if (a instanceof L.PDFDict && FORBIDDEN_ACTIONS.has(nameOf(a.get(N('S'))))) d.delete(N('A'));
    if (nameOf(d.get(N('Type'))) === 'Action' && FORBIDDEN_ACTIONS.has(nameOf(d.get(N('S'))))) { d.set(N('S'), N('GoTo')); d.delete(N('JS')); }
    const next = d.lookup(N('Next'));
    if (next instanceof L.PDFDict && FORBIDDEN_ACTIONS.has(nameOf(next.get(N('S'))))) d.delete(N('Next'));
    // images : pas d'interpolation, pas d'images de remplacement, pas d'OPI
    if (nameOf(d.get(N('Subtype'))) === 'Image') { d.delete(N('Interpolate')); d.delete(N('Alternates')); d.delete(N('OPI')); }
    if (d.get(N('Interpolate'))) d.delete(N('Interpolate'));
    // états graphiques : ni fonction de transfert, ni trame
    if (nameOf(d.get(N('Type'))) === 'ExtGState' || d.get(N('TR')) || d.get(N('HTP'))) {
      d.delete(N('TR')); d.delete(N('HTP'));
      const tr2 = d.get(N('TR2')); if (tr2 && nameOf(tr2) !== 'Default') d.set(N('TR2'), N('Default'));
    }
  }
  // ── les pages : annotations imprimables, transparence avec son espace de couleur ──
  for (const page of doc.getPages()) {
    const node = page.node;
    node.delete(N('AA'));
    const g = node.lookup(N('Group'));
    if (g instanceof L.PDFDict && nameOf(g.get(N('S'))) === 'Transparency' && !g.get(N('CS'))) g.set(N('CS'), N('DeviceRGB'));
    const annots = node.lookup(N('Annots'));
    if (!(annots instanceof L.PDFArray)) continue;
    const keep = [];
    for (let i = 0; i < annots.size(); i++) {
      const raw = annots.get(i), an = ctx.lookup(raw);
      if (!(an instanceof L.PDFDict) || FORBIDDEN_ANNOTS.has(nameOf(an.get(N('Subtype'))))) { if (raw instanceof L.PDFRef) ctx.delete(raw); continue; } // retirée du fichier, pas seulement de la page
      const f = an.lookup(N('F')), fv = f instanceof L.PDFNumber ? f.asNumber() : 0;
      an.set(N('F'), L.PDFNumber.of((fv | 4) & ~(1 | 2 | 32))); // Print ; ni Invisible, ni Hidden, ni NoView
      keep.push(raw);
    }
    node.set(N('Annots'), ctx.obj(keep));
  }
  // ── métadonnées : XMP (sans filtre) et informations, identiques ──
  const xmp = new TextEncoder().encode(xmpPacket(m));
  const metaRef = ctx.register(ctx.stream(xmp, { Type: 'Metadata', Subtype: 'XML' }));
  cat.set(N('Metadata'), metaRef);
  const iccRef = ctx.register(ctx.stream(icc, { N: 3 }));
  const intent = ctx.obj({ Type: 'OutputIntent', S: 'GTS_PDFA1', OutputConditionIdentifier: L.PDFString.of('sRGB IEC61966-2.1'), Info: L.PDFString.of('sRGB IEC61966-2.1'), RegistryName: L.PDFString.of('http://www.color.org'), DestOutputProfile: iccRef });
  cat.set(N('OutputIntents'), ctx.obj([ctx.register(intent)]));
  if (!cat.get(N('Lang'))) cat.set(N('Lang'), L.PDFString.of(m.lang));
  const str = (s) => (/^[\x20-\x7e]*$/.test(s) ? L.PDFString.of(s.replace(/[\\()]/g, '\\$&')) : L.PDFHexString.fromText(s));
  const info = { Title: str(m.title), Creator: str(m.creator), Producer: str(m.producer), CreationDate: L.PDFString.of(pdfDate(m.date)), ModDate: L.PDFString.of(pdfDate(m.date)) };
  if (m.author) info.Author = str(m.author);
  if (m.subject) info.Subject = str(m.subject);
  if (m.keywords) info.Keywords = str(m.keywords);
  ctx.trailerInfo.Info = ctx.register(ctx.obj(info));
  const id = randomHex(16);
  ctx.trailerInfo.ID = ctx.obj([L.PDFHexString.of(id), L.PDFHexString.of(id)]);
  delete ctx.trailerInfo.Encrypt;
  ctx.header = L.PDFHeader.forVersion(1, 7);
  return doc.save({ useObjectStreams: false, updateFieldAppearances: false, addDefaultPage: false });
}

/**
 * Les vérifications de l'app (pas un validateur officiel) : → {ok, issues: [{code, msg}]}.
 * Ce qui est vu : en-tête et commentaire binaire, fin %%EOF, pas de chiffrement, XMP pdfaid 2/B sans filtre et d'accord avec
 * les informations, OutputIntent GTS_PDFA1 avec un profil ICC RGB, /ID, polices toutes intégrées, ni JavaScript ni action
 * interdite, annotations imprimables, ni fichier joint, ni /Interpolate, ni fonction de transfert, ni CMYK sans profil CMYK.
 */
async function check(bytes, { PDFLib: L } = {}) {
  const issues = [], add = (code, msg) => issues.push({ code, msg });
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const head = Buffer.from(u8.subarray(0, 32)).toString('latin1');
  if (!/^%PDF-1\.[0-7]\r?\n?/.test(head)) add('header', 'en-tête %PDF-1.x absent');
  const line2 = /^%PDF-1\.\d\r?\n(%[^\r\n]{4,})/.exec(head);
  if (!line2 || [...line2[1].slice(1, 5)].some((c) => c.charCodeAt(0) < 128)) add('binary', 'commentaire binaire (4 octets > 127) absent après l’en-tête');
  const tail = Buffer.from(u8.subarray(Math.max(0, u8.length - 32))).toString('latin1');
  if (!/%%EOF(\r\n|\r|\n)?$/.test(tail)) add('eof', 'des octets après %%EOF');
  let doc;
  try { doc = await L.PDFDocument.load(u8, { updateMetadata: false, ignoreEncryption: true }); } catch (e) { add('parse', 'illisible : ' + (e && e.message)); return { ok: false, issues }; }
  const ctx = doc.context, cat = doc.catalog, N = (s) => L.PDFName.of(s);
  if (doc.isEncrypted || ctx.trailerInfo.Encrypt) add('encrypt', 'fichier chiffré');
  const idArr = ctx.lookup(ctx.trailerInfo.ID);
  if (!(idArr instanceof L.PDFArray) || idArr.size() !== 2) add('id', 'identifiant /ID absent');
  // XMP
  const md = cat.lookup(N('Metadata'));
  let xmp = '';
  if (!(md instanceof L.PDFRawStream)) add('xmp', 'métadonnées XMP absentes');
  else {
    if (md.dict.get(N('Filter'))) add('xmp-filter', 'les métadonnées XMP ne doivent pas être compressées');
    xmp = Buffer.from(md.contents).toString('utf8');
    if (!/<pdfaid:part>2<\/pdfaid:part>/.test(xmp) || !/<pdfaid:conformance>B<\/pdfaid:conformance>/.test(xmp)) add('pdfaid', 'pdfaid:part 2 / conformance B absent du XMP');
  }
  const info = ctx.lookup(ctx.trailerInfo.Info);
  if (info instanceof L.PDFDict && xmp) {
    const unx = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    const pairs = [['Title', /<dc:title><rdf:Alt><rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/], ['Author', /<dc:creator><rdf:Seq><rdf:li>([\s\S]*?)<\/rdf:li>/], ['Subject', /<dc:description><rdf:Alt><rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/], ['Keywords', /<pdf:Keywords>([\s\S]*?)<\/pdf:Keywords>/], ['Producer', /<pdf:Producer>([\s\S]*?)<\/pdf:Producer>/], ['Creator', /<xmp:CreatorTool>([\s\S]*?)<\/xmp:CreatorTool>/]];
    for (const [k, re] of pairs) {
      const iv = info.get(N(k)) ? textOf(L, info.lookup(N(k))).replace(/\\([\\()])/g, '$1') : null, xm = re.exec(xmp);
      if (iv === null && !xm) continue;
      if (iv === null || !xm || unx(xm[1]) !== iv) add('info-xmp', `« ${k} » diffère entre les informations et le XMP`);
    }
    for (const [k, tag] of [['CreationDate', 'CreateDate'], ['ModDate', 'ModifyDate']]) {
      const iv = info.get(N(k)) ? textOf(L, info.lookup(N(k))) : '', xm = new RegExp(`<xmp:${tag}>([^<]+)</xmp:${tag}>`).exec(xmp);
      if (!iv && !xm) continue;
      const pd = /^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z/.exec(iv);
      if (!pd || !xm || `${pd[1]}-${pd[2]}-${pd[3]}T${pd[4]}:${pd[5]}:${pd[6]}Z` !== xm[1]) add('info-xmp', `« ${k} » diffère entre les informations et le XMP`);
    }
  }
  // OutputIntent
  const ois = cat.lookup(N('OutputIntents'));
  let rgbIntent = false, cmykIntent = false;
  if (ois instanceof L.PDFArray) {
    for (let i = 0; i < ois.size(); i++) {
      const oi = ctx.lookup(ois.get(i));
      if (!(oi instanceof L.PDFDict) || nameOf(oi.get(N('S'))) !== 'GTS_PDFA1') continue;
      const prof = oi.lookup(N('DestOutputProfile'));
      if (!(prof instanceof L.PDFRawStream)) continue;
      const p = Buffer.from(prof.contents);
      if (p.length < 132 || p.toString('latin1', 36, 40) !== 'acsp') { add('icc', 'profil ICC illisible'); continue; }
      const cs = p.toString('latin1', 16, 20), cls = p.toString('latin1', 12, 16);
      if (!['mntr', 'prtr', 'scnr', 'spac'].includes(cls)) add('icc', 'profil ICC d’une classe non admise');
      if (cs === 'RGB ') rgbIntent = true; if (cs === 'CMYK') cmykIntent = true;
    }
  }
  if (!rgbIntent && !cmykIntent) add('outputintent', 'pas d’OutputIntent GTS_PDFA1 avec un profil ICC');
  // tout le reste
  const names = cat.lookup(N('Names'));
  if (names instanceof L.PDFDict && names.get(N('JavaScript'))) add('js', 'JavaScript dans le document');
  if (names instanceof L.PDFDict && names.get(N('EmbeddedFiles'))) add('embedded', 'fichiers joints');
  const fontsBad = new Set();
  let cmyk = false;
  for (const d of allDicts(L, ctx)) {
    if (d.get(N('JS')) || nameOf(d.get(N('S'))) === 'JavaScript') add('js', 'JavaScript dans le document');
    else if (FORBIDDEN_ACTIONS.has(nameOf(d.get(N('S')))) && (d.get(N('Type')) === undefined || nameOf(d.get(N('Type'))) === 'Action')) add('action', 'action interdite : ' + nameOf(d.get(N('S'))));
    if (d.get(N('AA'))) add('aa', 'actions automatiques (/AA)');
    const type = nameOf(d.get(N('Type'))), sub = nameOf(d.get(N('Subtype')));
    if (d.get(N('Interpolate')) && String(d.get(N('Interpolate'))) === 'true') add('interpolate', 'image avec /Interpolate true');
    if (d.get(N('TR')) || (d.get(N('TR2')) && nameOf(d.get(N('TR2'))) !== 'Default')) add('transfer', 'fonction de transfert');
    if (type === 'Font' && sub && sub !== 'Type0' && sub !== 'Type3') {
      const fd = d.lookup(N('FontDescriptor'));
      if (!(fd instanceof L.PDFDict) || !(fd.get(N('FontFile')) || fd.get(N('FontFile2')) || fd.get(N('FontFile3')))) fontsBad.add(nameOf(d.get(N('BaseFont'))) || sub);
    }
    if (type === 'Annot' || (sub && d.get(N('Rect')) && d.get(N('P')))) {
      if (FORBIDDEN_ANNOTS.has(sub)) add('annot', 'annotation interdite : ' + sub);
      const f = d.lookup(N('F')), fv = f instanceof L.PDFNumber ? f.asNumber() : 0;
      if (type === 'Annot' && sub !== 'Popup' && ((fv & 4) === 0 || (fv & (1 | 2 | 32)))) add('annot-flag', 'annotation non imprimable (' + sub + ')');
      if (type === 'Annot' && !['Link', 'Popup'].includes(sub) && !d.get(N('AP'))) add('annot-ap', 'annotation sans apparence (' + sub + ')');
    }
    for (const [, v] of d.entries()) if (nameOf(v) === 'DeviceCMYK') cmyk = true;
  }
  if (fontsBad.size) add('fonts', 'police non intégrée : ' + [...fontsBad].slice(0, 5).join(', '));
  if (cmyk && !cmykIntent) add('cmyk', 'couleurs CMYK sans profil CMYK');
  const seen = new Set();
  return { ok: issues.length === 0, issues: issues.filter((i) => { const k = i.code + i.msg; if (seen.has(k)) return false; seen.add(k); return true; }) };
}

module.exports = { toPdfA, check, xmpPacket, pdfDate, xmpDate, FORBIDDEN_ACTIONS };
