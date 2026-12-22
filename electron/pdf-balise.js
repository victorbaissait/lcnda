'use strict';
/**
 * ♿📄 « Enregistrer en PDF accessible » (fenêtre « Imprimer » commune, assets/js/app-actions.js) : la page donne seulement
 * le document à imprimer (du HTML, sans script) et trois réglages ; le processus principal le met dans une fenêtre cachée
 * (sans pont, sans JavaScript, même session : les images de l'application arrivent avec le secret) et en fait un PDF
 * BALISÉ par Chromium lui-même (printToPDF, generateTaggedPDF + generateDocumentOutline) : titres, paragraphes, listes,
 * tableaux et le texte « alt » des images (les descriptions écrites pour les lecteurs d'écran) arrivent dans le PDF, avec
 * la langue (<html lang>), le titre (<title>) et un sommaire (signets) fait des titres h1–h6.
 * Le chemin vient TOUJOURS de la fenêtre système « Enregistrer » (jamais de la page) ; il est revérifié ici (absolu, .pdf).
 * Le module electron n'est pas chargé ici : les parties pures sont testées sans Electron (tests/test-pdf-balise.js).
 */
const fs = require('node:fs');
const path = require('node:path');

const MAX_HTML = 200 * 1024 * 1024; // polices et dessins mis dedans (data:) : large, mais pas sans fin
const PAPERS = { A3: 'A3', A4: 'A4', A5: 'A5', Lettre: 'Letter', Letter: 'Letter' };

/** Les réglages de Chromium pour un PDF accessible (le format écrit dans la page, @page, passe avant pageSize). */
function pdfOptions(o = {}) {
  const landscape = o.orientation === 'landscape';
  let pageSize = PAPERS[o.paper] || 'A4';
  if (Array.isArray(o.size) && o.size.length === 2 && o.size.every((v) => Number.isFinite(Number(v)) && Number(v) >= 20 && Number(v) <= 2000)) {
    const [w, h] = o.size.map(Number).sort((a, b) => a - b);
    pageSize = { width: Math.round((w / 25.4) * 1000) / 1000, height: Math.round((h / 25.4) * 1000) / 1000 }; // en pouces
  }
  return { landscape, pageSize, printBackground: true, preferCSSPageSize: true, generateTaggedPDF: true, generateDocumentOutline: true };
}

/** Ce que la page envoie, nettoyé : {html, title, paper, orientation, size, pdfa} ou {error}. */
function cleanRequest(html, opts) {
  if (typeof html !== 'string' || !html.trim()) return { error: 'Document vide.' };
  if (html.length > MAX_HTML) return { error: 'Document trop gros pour un PDF.' };
  const o = opts && typeof opts === 'object' ? opts : {};
  const size = Array.isArray(o.size) ? o.size.slice(0, 2).map(Number) : null;
  return {
    html: html.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '').replace(/\sloading\s*=\s*(["']?)lazy\1/gi, ''), // rien à exécuter ; toutes les images chargées avant le PDF
    title: String(o.title || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 150),
    paper: Object.prototype.hasOwnProperty.call(PAPERS, o.paper) ? o.paper : (o.paper === 'custom' ? 'custom' : 'A4'),
    orientation: o.orientation === 'landscape' ? 'landscape' : 'portrait',
    size: size && size.every(Number.isFinite) ? size : null,
    pdfa: o.pdfa === true, // 🗄 PDF/A pour l'archivage : le PDF balisé est repris par electron/pdfa.js
  };
}

/** Un nom de fichier proposé dans la fenêtre « Enregistrer » (jamais de / \ : * ? " < > |, ni de nom réservé). */
function safeFileName(title) {
  let n = String(title || '').normalize('NFC').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.]+/, '').slice(0, 120).replace(/[\s.]+$/, '');
  if (!n || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n)) n = 'Document';
  return n + '.pdf';
}

/** Le chemin rendu par la fenêtre « Enregistrer » : absolu, terminé par .pdf, pas un dossier ; sinon ''. */
function pdfTarget(filePath, exists = (f) => { try { return fs.statSync(f); } catch { return null; } }) {
  const f = typeof filePath === 'string' ? filePath : '';
  if (!f || f.includes('\0') || !path.isAbsolute(f)) return '';
  const out = /\.pdf$/i.test(f) ? f : f + '.pdf';
  const st = exists(out);
  if (st && typeof st.isDirectory === 'function' && st.isDirectory()) return '';
  const dir = exists(path.dirname(out));
  if (!dir || (typeof dir.isDirectory === 'function' && !dir.isDirectory())) return '';
  return out;
}

/** Le <title> du document (le titre du PDF, lu par les lecteurs d'écran) et sa langue : ajoutés s'ils manquent. */
function withTitleAndLang(html, title, lang = 'fr') {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let doc = String(html);
  if (!/<html[\s>]/i.test(doc)) doc = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"></head><body>${doc}</body></html>`;
  if (!/<html\b[^>]*\slang\s*=/i.test(doc)) doc = doc.replace(/<html\b/i, `<html lang="${lang}"`);
  const t = doc.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!t || !t[1].trim()) {
    const tag = `<title>${esc(title || 'Document')}</title>`;
    doc = t ? doc.replace(/<title[^>]*>[\s\S]*?<\/title>/i, tag) : /<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, (m) => m + tag) : doc.replace(/<html\b[^>]*>/i, (m) => `${m}<head>${tag}</head>`);
  }
  if (!/<meta[^>]+charset/i.test(doc)) doc = doc.replace(/<head[^>]*>/i, (m) => m + '<meta charset="utf-8">');
  return doc;
}

/**
 * Le PDF balisé d'un document : fenêtre cachée (même session que l'application, sans pont, sans JavaScript, sans réseau
 * ailleurs que les adresses que le document cite), fichier temporaire effacé ensuite. → Buffer
 * deps : {BrowserWindow, tmpDir, baseUrl}
 */
async function renderTaggedPdf(req, { BrowserWindow, tmpDir, baseUrl }) {
  const dir = fs.mkdtempSync(path.join(tmpDir, 'lcnda-pdf-'));
  const file = path.join(dir, 'document.html');
  let w = null;
  try {
    let doc = withTitleAndLang(req.html, req.title);
    if (baseUrl && !/<base\s/i.test(doc)) doc = doc.replace(/<head[^>]*>/i, (m) => `${m}<base href="${String(baseUrl).replace(/"/g, '&quot;')}">`);
    fs.writeFileSync(file, doc, 'utf8');
    w = new BrowserWindow({ show: false, width: 1000, height: 1400, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, javascript: false, spellcheck: false, preload: undefined, backgroundThrottling: false } });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', (event) => event.preventDefault());
    await w.loadFile(file);
    return await w.webContents.printToPDF(pdfOptions(req));
  } finally {
    if (w && !w.isDestroyed()) w.destroy();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* effacé plus tard par le système */ }
  }
}

module.exports = { pdfOptions, cleanRequest, safeFileName, pdfTarget, withTitleAndLang, renderTaggedPdf, MAX_HTML };
