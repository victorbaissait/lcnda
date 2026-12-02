/* LCNDA — ⤓ Exporter la fiche d'une personne dans beaucoup de formats (la fiche, bouton « ⤓ » de l'en-tête, ou le bloc « Exports fiche »).
 * La fenêtre d'export commune (UI.openExportDialog) : 📄 PDF (aperçu d'impression de l'app), 🌐 page web, 📝 Markdown, Word (.docx),
 * LibreOffice (.odt), RTF, texte simple, 🧾 LaTeX, 🧩 JSON, 📱 ePub, 🌳 GEDCOM (cette personne seule, avec sa proche famille, ses ancêtres
 * ou ses descendants : l'export GEDCOM de l'app, lib/gedcom.php), 📊 ses événements en tableau (CSV, Excel), 📅 ses anniversaires (.ics),
 * et 📦 le « dossier complet » (.zip : la fiche en page web, Markdown et JSON, ses événements, ses sources, le GEDCOM et les fichiers des médias).
 * Les formats du traitement de texte viennent de app-texte-formats.js (LCNDA_TEXT.fromMarkdown → toDocx / toOdt / toRtf / toText),
 * le ZIP de app-tableur-engine.js (LCNDA_SHEET.makeZip).
 * 🔒 Vie privée : un événement confidentiel ne sort jamais (ni les sources ni les médias qui ne tiennent qu'à lui) ; « Vivants et fiches
 * confidentielles : masqués » remplace le nom des proches vivants (ou probablement vivants : moins de 100 ans, sans décès connu) et des
 * fiches confidentielles par « Personne vivante » / « Fiche confidentielle », sans dates. Mode consultation : toujours masqués, et ni
 * GEDCOM ni dossier complet (le serveur refuse ces exports en consultation).
 * Les fonctions qui fabriquent les fichiers n'ont pas besoin de la page : tests/test-fiche-exports.js les essaie dans Node.
 */
(function (root, factory) {
    const M = factory(root);
    root.LCNDA_FICHE_EXPORTS = M;
    if (typeof module === 'object' && module.exports) module.exports = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (G) {
    'use strict';
    const T = (k, v) => (G.LCNDA_I18N?.t ? G.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => (v && x in v ? v[x] : `{${x}}`)));
    const A = () => G.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const xe = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const num = v => Number(v) || 0;
    const clean = v => String(v ?? '').replace(/\r\n?/g, '\n').trim();

    /* ─────────── vie privée ─────────── */
    /** comme le serveur (export_person_allowed, api.php) : vivant, ou statut inconnu, né il y a moins de 100 ans, sans décès connu */
    function probablyLiving(p, now = new Date().getFullYear()) {
        if (!p) return false;
        if (p.living_status === 'living') return true;
        if (p.living_status === 'deceased') return false;
        const b = num(p.birth_year); return !!(b && b > now - 100 && !num(p.death_year) && !p.death_date);
    }
    const isHidden = (p, privacy, now) => privacy === 'hide' && !!p && (num(p.is_private) === 1 || !!p.private || probablyLiving(p, now));
    const nameOf = p => {
        if (!p) return '';
        if (typeof A().personName === 'function') { try { const n = A().personName(p); if (n) return String(n); } catch (_) {} }
        return [p.prefix, p.first_name, p.middle_name, p.last_name, p.suffix].map(x => String(x || '').trim()).filter(Boolean).join(' ') || String(p.name || p.title || '');
    };
    const lifeOf = p => { const b = p?.birth_year || '', d = p?.death_year || ''; return b || d ? `${b || '?'}–${d}` : ''; };
    const GENDER = {male: 'Homme', female: 'Femme', nonbinary: 'Non binaire', unknown: 'Inconnu'};
    const LIFE = {living: 'Vivant(e)', deceased: 'Décédé(e)', unknown: 'Inconnu'};
    const placeOf = e => [e?.place_name, e?.county, e?.state, e?.country].map(x => String(x || '').trim()).filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
    /** le texte d'une note, sans HTML (les notes peuvent venir de l'éditeur riche) */
    function plain(html) {
        return clean(String(html ?? '').replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<[^>]*>/g, '')
            .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')).replace(/\n{3,}/g, '\n\n');
    }

    /**
     * La fiche prête à écrire (le même contenu pour tous les formats), d'après la fiche ouverte (api.php?action=person).
     * privacy : 'hide' (les proches vivants et les fiches confidentielles sans nom) ou 'show'.
     */
    function buildModel(detail, {privacy = 'hide', now = new Date().getFullYear()} = {}) {
        const p = detail?.person || {};
        const events = (detail?.events || []).filter(e => !num(e.is_private));
        const privEv = new Set((detail?.events || []).filter(e => num(e.is_private)).map(e => num(e.id)));
        const rel = r => (isHidden(r, privacy, now) ? {id: 0, name: num(r.is_private) === 1 || r.private ? T('Fiche confidentielle') : T('Personne vivante'), life: '', hidden: true} : {id: num(r.id), name: nameOf(r) || T('(sans nom)'), life: lifeOf(r), hidden: false});
        const partnerOf = e => { const other = [num(e.partner1_id), num(e.partner2_id)].find(x => x && x !== num(p.id)); const r = other ? (detail.partners || []).find(x => num(x.id) === other) : null; return r ? rel(r).name : ''; };
        const evs = events.map(e => ({id: num(e.id), tag: String(e.gedcom_tag || ''), type: String(e.type_label || e.title || T('Événement')), date: String(e.date_text || (e.year ? String(e.year) : '')), year: e.year ? num(e.year) : null,
            place: placeOf(e), description: clean(e.description), with: e.scope === 'family' ? partnerOf(e) : ''}));
        const first = tags => evs.find(e => tags.includes(e.tag));
        const evText = e => (e ? [e.date, e.place ? T('à {x}', {x: e.place}) : ''].filter(Boolean).join(' ') : '');
        const facts = [[T('Sexe'), T(GENDER[p.gender] || GENDER.unknown)], [T('Statut'), T(LIFE[p.living_status] || LIFE.unknown)],
            [T('Naissance'), evText(first(['BIRT']))], [T('Baptême'), evText(first(['BAPM', 'CHR']))], [T('Mariage'), evText(first(['MARR']))],
            [T('Décès'), evText(first(['DEAT']))], [T('Inhumation'), evText(first(['BURI', 'CREM']))],
            [T('Profession'), [...new Set(evs.filter(e => e.tag === 'OCCU').map(e => e.description || e.type))].join(', ')],
            [T('Numéro de référence'), String(p.reference_number || '')]].filter(([, v]) => v && v !== T(LIFE.unknown) && v !== T(GENDER.unknown));
        // une source ou un média qui ne tient qu'à un événement confidentiel ne sort pas non plus
        const sources = (detail?.sources || []).filter(s => !(s.entity_type === 'event' && privEv.has(num(s.entity_id)))).map(s => ({title: String(s.title || T('Source sans titre')), author: String(s.author || ''), publication: String(s.publication || ''),
            agency: String(s.agency || ''), url: /^https?:\/\//i.test(String(s.url || '')) ? String(s.url) : '', page: String(s.page || ''), note: plain(s.note)}));
        const seenSrc = new Set(), srcs = sources.filter(s => { const k = [s.title, s.author, s.page].join('|'); if (seenSrc.has(k)) return false; seenSrc.add(k); return true; });
        const media = (detail?.media || []).filter(m => {
            const evIds = String(m.event_ids || '').split(',').map(num).filter(Boolean);
            return !(evIds.length && !num(m.direct_person_link) && !num(m.census_ids) && evIds.every(id => privEv.has(id)));
        }).map(m => ({id: num(m.id), title: String(m.title || m.filename || T('Média')), filename: String(m.filename || '').split(/[\\/]/).pop(), type: String(m.media_type || 'image'), date: String(m.date_text || ''), reference: String(m.document_reference || '')}));
        const notes = (detail?.notes || []).map(n => ({title: String(n.title || ''), body: plain(n.body)})).filter(n => n.title || n.body);
        let bio = typeof detail?.biography === 'string' ? plain(detail.biography) : '';
        // la biographie automatique nomme les proches : ceux qui sont masqués n'y sont plus nommés (nom complet, puis prénom seul)
        const hiddenRel = ['parents', 'partners', 'children', 'siblings'].flatMap(k => detail?.[k] || []).filter(r => isHidden(r, privacy, now));
        const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        hiddenRel.forEach(r => {
            const label = num(r.is_private) === 1 || r.private ? T('Fiche confidentielle') : T('Personne vivante');
            [nameOf(r), [r.first_name, r.last_name].filter(Boolean).join(' '), String(r.first_name || '').trim()].filter(n => n && n.length >= 3)
                .forEach(n => { bio = bio.replace(new RegExp(`(?<![\\p{L}\\p{N}])${reEsc(n)}(?![\\p{L}\\p{N}])`, 'gu'), label); });
        });
        return {id: num(p.id), name: nameOf(p) || T('(sans nom)'), life: lifeOf(p), living: probablyLiving(p, now), private: num(p.is_private) === 1, privacy,
            facts, events: evs, parents: (detail?.parents || []).map(rel), partners: (detail?.partners || []).map(rel), children: (detail?.children || []).map(rel), siblings: (detail?.siblings || []).map(rel),
            notes, sources: srcs, media, bio, exported: new Date().toISOString()};
    }

    /* ─────────── Markdown (base des formats du traitement de texte) ─────────── */
    const mdEsc = t => String(t ?? '').replace(/([\\`*_[\]#<>])/g, '\\$1');
    function toMarkdown(m) {
        const out = [`# ${mdEsc(m.name)}`, ''];
        if (m.life) out.push(`*${mdEsc(m.life)}*`, '');
        if (m.facts.length) { out.push(`## ${T('Identité')}`, ''); m.facts.forEach(([k, v]) => out.push(`- **${mdEsc(k)}** : ${mdEsc(v)}`)); out.push(''); }
        if (m.bio) out.push(`## ${T('Biographie')}`, '', ...m.bio.split('\n').map(mdEsc), '');
        if (m.events.length) {
            out.push(`## ${T('Événements')}`, '');
            m.events.forEach(e => out.push(`- **${mdEsc(e.type)}**${e.date ? ` — ${mdEsc(e.date)}` : ''}${e.place ? ` — ${mdEsc(e.place)}` : ''}${e.with ? ` — ${mdEsc(T('avec {x}', {x: e.with}))}` : ''}${e.description && e.tag !== 'OCCU' ? ` : ${mdEsc(e.description.replace(/\n+/g, ' '))}` : ''}`));
            out.push('');
        }
        const fam = [[T('Parents'), m.parents], [T('Conjoints'), m.partners], [T('Enfants'), m.children], [T('Frères et sœurs'), m.siblings]].filter(([, l]) => l.length);
        if (fam.length) { out.push(`## ${T('Famille')}`, ''); fam.forEach(([k, l]) => { out.push(`### ${k}`, ''); l.forEach(r => out.push(`- ${mdEsc(r.name)}${r.life ? ` (${mdEsc(r.life)})` : ''}`)); out.push(''); }); }
        if (m.notes.length) { out.push(`## ${T('Notes')}`, ''); m.notes.forEach(n => { if (n.title) out.push(`### ${mdEsc(n.title)}`, ''); if (n.body) out.push(...n.body.split('\n').map(mdEsc), ''); }); }
        if (m.sources.length) { out.push(`## ${T('Sources')}`, ''); m.sources.forEach((s, i) => out.push(`${i + 1}. ${citation(s, mdEsc)}`)); out.push(''); }
        if (m.media.length) { out.push(`## ${T('Médias')}`, ''); m.media.forEach(x => out.push(`- ${mdEsc(x.title)}${x.date ? ` (${mdEsc(x.date)})` : ''}${x.reference ? ` — ${mdEsc(x.reference)}` : ''}`)); out.push(''); }
        out.push('---', '', `*${mdEsc(T('Fiche exportée de LCNDA le {d}', {d: new Date(m.exported).toLocaleDateString('fr-FR')}))}*`, '');
        return out.join('\n');
    }
    const citation = (s, e = x => x) => [`**${e(s.title)}**`, s.author && e(s.author), s.publication && e(s.publication), s.agency && e(s.agency), s.page && e(s.page), s.url && e(s.url)].filter(Boolean).join(', ');

    /* ─────────── page web (aussi la page de l'ePub et du dossier complet) ─────────── */
    function bodyHtml(m, {xhtml = false, mediaHref = null} = {}) {
        const br = xhtml ? '<br/>' : '<br>', para = t => t.split(/\n{2,}/).map(x => `<p>${esc(x).replace(/\n/g, br)}</p>`).join('');
        const list = (l, f) => `<ul>${l.map(x => `<li>${f(x)}</li>`).join('')}</ul>`;
        const parts = [`<h1>${esc(m.name)}</h1>`, m.life ? `<p class="life">${esc(m.life)}</p>` : ''];
        if (m.facts.length) parts.push(`<h2>${esc(T('Identité'))}</h2><dl>${m.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`);
        if (m.bio) parts.push(`<h2>${esc(T('Biographie'))}</h2>${para(m.bio)}`);
        if (m.events.length) parts.push(`<h2>${esc(T('Événements'))}</h2><table><thead><tr><th>${esc(T('Événement'))}</th><th>${esc(T('Date'))}</th><th>${esc(T('Lieu'))}</th><th>${esc(T('Précisions'))}</th></tr></thead><tbody>${m.events.map(e => `<tr><td>${esc(e.type)}</td><td>${esc(e.date)}</td><td>${esc(e.place)}</td><td>${esc([e.with ? T('avec {x}', {x: e.with}) : '', e.description].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table>`);
        const fam = [[T('Parents'), m.parents], [T('Conjoints'), m.partners], [T('Enfants'), m.children], [T('Frères et sœurs'), m.siblings]].filter(([, l]) => l.length);
        if (fam.length) parts.push(`<h2>${esc(T('Famille'))}</h2>${fam.map(([k, l]) => `<h3>${esc(k)}</h3>${list(l, r => `${esc(r.name)}${r.life ? ` <small>(${esc(r.life)})</small>` : ''}`)}`).join('')}`);
        if (m.notes.length) parts.push(`<h2>${esc(T('Notes'))}</h2>${m.notes.map(n => `${n.title ? `<h3>${esc(n.title)}</h3>` : ''}${para(n.body)}`).join('')}`);
        if (m.sources.length) parts.push(`<h2>${esc(T('Sources'))}</h2><ol>${m.sources.map(s => `<li>${citation(s, esc).replace(/\*\*(.+?)\*\*/, '<b>$1</b>')}${s.note ? `${br}<small>${esc(s.note)}</small>` : ''}</li>`).join('')}</ol>`);
        if (m.media.length) parts.push(`<h2>${esc(T('Médias'))}</h2>${mediaHref ? `<div class="media">${m.media.map(x => { const h = mediaHref(x); return `<figure>${h && x.type === 'image' ? `<img src="${esc(h)}" alt="${esc(x.title)}"${xhtml ? '/' : ''}>` : h ? `<a href="${esc(h)}">📄 ${esc(x.title)}</a>` : ''}<figcaption>${esc(x.title)}${x.date ? ` (${esc(x.date)})` : ''}</figcaption></figure>`; }).join('')}</div>` : list(m.media, x => `${esc(x.title)}${x.date ? ` <small>(${esc(x.date)})</small>` : ''}`)}`);
        parts.push(`<footer><small>${esc(T('Fiche exportée de LCNDA le {d}', {d: new Date(m.exported).toLocaleDateString('fr-FR')}))}</small></footer>`);
        return parts.filter(Boolean).join('\n');
    }
    const CSS = 'body{font-family:Georgia,serif;max-width:860px;margin:2rem auto;padding:0 16px;color:#111;background:#fff;line-height:1.5}h1{margin-bottom:0}.life{color:#555;margin-top:.2rem}h2{border-bottom:2px solid #111;margin-top:2rem}dl{display:grid;grid-template-columns:max-content 1fr;gap:.2rem 1rem}dt{font-weight:bold}dd{margin:0}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}.media{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}figure{margin:0}img{max-width:100%}figcaption{font-size:.85em;color:#555}footer{margin-top:2rem;color:#666}@media (prefers-color-scheme:dark){body{background:#111;color:#eee}h2{border-color:#eee}.life,figcaption,footer{color:#aaa}th,td{border-color:#444}}@media (max-width:600px){table,thead,tbody,tr,td,th{display:block}thead{display:none}td{border:0;padding:2px 0}tr{border-bottom:1px solid #bbb;padding:6px 0}}';
    function toHtml(m, opts = {}) {
        return `<!doctype html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(m.name)}</title><style>${CSS}</style></head><body>\n${bodyHtml(m, opts)}\n</body></html>\n`;
    }

    /* ─────────── LaTeX ─────────── */
    function toLatex(m) {
        const ex = t => String(t ?? '').replace(/\\/g, '\u0000').replace(/([#$%&_{}])/g, '\\$1').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}').replace(/\u0000/g, '\\textbackslash{}');
        const out = [`\\title{${ex(m.name)}}`, `\\date{${ex(m.life)}}`, '\\maketitle'];
        const items = l => (l.length ? ['\\begin{itemize}', ...l.map(x => `  \\item ${x}`), '\\end{itemize}'] : []);
        if (m.facts.length) out.push(`\\section*{${ex(T('Identité'))}}`, ...items(m.facts.map(([k, v]) => `\\textbf{${ex(k)}} : ${ex(v)}`)));
        if (m.bio) out.push(`\\section*{${ex(T('Biographie'))}}`, ...m.bio.split(/\n{2,}/).map(x => ex(x) + '\n'));
        if (m.events.length) out.push(`\\section*{${ex(T('Événements'))}}`, ...items(m.events.map(e => `\\textbf{${ex(e.type)}}${e.date ? ` --- ${ex(e.date)}` : ''}${e.place ? ` --- ${ex(e.place)}` : ''}${e.with ? ` --- ${ex(T('avec {x}', {x: e.with}))}` : ''}${e.description && e.tag !== 'OCCU' ? ` : ${ex(e.description.replace(/\n+/g, ' '))}` : ''}`)));
        const fam = [[T('Parents'), m.parents], [T('Conjoints'), m.partners], [T('Enfants'), m.children], [T('Frères et sœurs'), m.siblings]].filter(([, l]) => l.length);
        if (fam.length) { out.push(`\\section*{${ex(T('Famille'))}}`); fam.forEach(([k, l]) => out.push(`\\subsection*{${ex(k)}}`, ...items(l.map(r => `${ex(r.name)}${r.life ? ` (${ex(r.life)})` : ''}`)))); }
        if (m.notes.length) { out.push(`\\section*{${ex(T('Notes'))}}`); m.notes.forEach(n => { if (n.title) out.push(`\\subsection*{${ex(n.title)}}`); if (n.body) out.push(...n.body.split(/\n{2,}/).map(x => ex(x) + '\n')); }); }
        if (m.sources.length) out.push(`\\section*{${ex(T('Sources'))}}`, '\\begin{enumerate}', ...m.sources.map(s => `  \\item \\textbf{${ex(s.title)}}${[s.author, s.publication, s.agency, s.page].filter(Boolean).map(x => ', ' + ex(x)).join('')}${s.url ? `, \\url{${s.url.replace(/([#%\\{}])/g, '\\$1')}}` : ''}`), '\\end{enumerate}');
        if (m.media.length) out.push(`\\section*{${ex(T('Médias'))}}`, ...items(m.media.map(x => `${ex(x.title)}${x.date ? ` (${ex(x.date)})` : ''}`)));
        return `\\documentclass[11pt]{article}\n\\usepackage[utf8]{inputenc}\n\\usepackage[T1]{fontenc}\n\\usepackage[french]{babel}\n\\usepackage{hyperref}\n\\begin{document}\n${out.join('\n')}\n\\end{document}\n`;
    }

    /* ─────────── JSON, tableau des événements, ePub ─────────── */
    function toJson(m, detail) {
        const keep = new Set(m.events.map(e => e.id));
        return JSON.stringify({format: 'lcnda-fiche-personne', version: 1, exported_at: m.exported, privacy: m.privacy,
            person: detail?.person || {id: m.id, name: m.name}, fiche: m, events: (detail?.events || []).filter(e => keep.has(num(e.id)))}, null, 2);
    }
    function eventRows(m) {
        return [[T('Événement'), T('Date'), T('Année'), T('Lieu'), T('Avec'), T('Précisions')], ...m.events.map(e => [e.type, e.date, e.year ?? '', e.place, e.with, e.description])];
    }
    /** une case de CSV : guillemets si besoin, et « ' » devant = + - @ (une formule ne s'exécute pas à l'ouverture dans un tableur) */
    function csvCell(v, sep = ';') {
        if (typeof A().csvCell === 'function') return A().csvCell(v, {sep});
        let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
        return t.includes(sep) || /["\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    }
    const toCsv = rows => '\ufeff' + rows.map(r => r.map(v => csvCell(v)).join(';')).join('\r\n');
    function epubFiles(m) {
        const title = m.name, id = 'lcnda-p' + m.id + '-' + Date.now().toString(36);
        const page = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="fr" lang="fr"><head><meta charset="utf-8"/><title>${xe(title)}</title><style>body{font-family:serif;line-height:1.5}h1,h2,h3{font-family:sans-serif}table{border-collapse:collapse}td,th{border:1px solid #999;padding:2px 4px}</style></head><body>${bodyHtml(m, {xhtml: true})}</body></html>`;
        const nav = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${xe(title)}</title></head><body><nav epub:type="toc"><ol><li><a href="fiche.xhtml">${xe(title)}</a></li></ol></nav></body></html>`;
        const opf = `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${id}</dc:identifier><dc:title>${xe(title)}</dc:title><dc:language>fr</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="p" href="fiche.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="p"/></spine></package>`;
        const container = '<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';
        return [{name: 'mimetype', data: 'application/epub+zip', store: true}, {name: 'META-INF/container.xml', data: container}, {name: 'OEBPS/content.opf', data: opf}, {name: 'OEBPS/nav.xhtml', data: nav}, {name: 'OEBPS/fiche.xhtml', data: page}];
    }
    /** le nom d'un fichier dans le ZIP : sans chemin, sans caractère interdit, unique */
    function zipName(title, ext, used) {
        const base = String(title || 'fichier').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 60) || 'fichier';
        let n = `${base}${ext}`, k = 2; while (used.has(n)) n = `${base}-${k++}${ext}`; used.add(n); return n;
    }
    /** l'adresse de l'export GEDCOM de l'app pour cette fiche (scope : person, famille, ascendants, descendants) */
    function gedcomUrl(id, {scope = 'person', privacy = 'hide', version = '5.5.1', base = (G.location?.href || 'http://localhost/')} = {}) {
        const u = new URL('api.php', base);
        const p = {action: 'export_gedcom', branch_mode: ['person', 'famille', 'ascendants', 'descendants'].includes(scope) ? scope : 'person', branch_person: String(num(id)), gedcom_version: version === '7' ? '7' : '5.5.1',
            share: privacy === 'show' ? '0' : '1', include_living: '1', include_media: '1', include_notes: '1', include_sources: '1', branch_spouses: '1'};
        Object.entries(p).forEach(([k, v]) => u.searchParams.set(k, v));
        if (typeof G.LCNDA_GENEALOGY === 'string') u.searchParams.set('g', G.LCNDA_GENEALOGY);
        return u.toString();
    }

    /* ─────────── dans la page ─────────── */
    const kiosk = () => !!G.document?.body?.classList.contains('is-kiosk');
    function save(blob, filename) {
        const a = G.document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
        G.document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    const text = (s, type) => new Blob([s], {type});
    async function fetchGedcom(id, opts) {
        const r = await fetch(gedcomUrl(id, opts), {credentials: 'same-origin', headers: typeof G.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': G.LCNDA_GENEALOGY} : {}});
        const body = await r.text();
        if (!r.ok || !/^\s*(\ufeff)?0 HEAD/.test(body)) { let msg = ''; try { msg = JSON.parse(body).error; } catch (_) {} throw new Error(msg || T('L’export GEDCOM a échoué.')); }
        return body;
    }
    async function docFromMarkdown(md) { const TX = G.LCNDA_TEXT; if (!TX?.fromMarkdown) throw new Error(T('Le traitement de texte n’est pas chargé : réessaie dans un instant.')); const r = TX.fromMarkdown(md); return r?.doc || r; }
    async function textFormat(fn, md, type) { const TX = G.LCNDA_TEXT; if (!TX?.[fn]) throw new Error(T('Ce format n’est pas disponible ici.')); const out = await TX[fn](await docFromMarkdown(md)); return out instanceof Blob ? out : new Blob([out], {type}); }

    /** 📦 le dossier complet : la fiche (page web avec ses images, Markdown, JSON), ses événements, ses sources, le GEDCOM et les médias */
    async function dossierZip(detail, m, {withMedia = true, withGedcom = true, privacy = 'hide', onProgress = null} = {}) {
        const Z = G.LCNDA_SHEET?.makeZip; if (!Z) throw new Error(T('Le ZIP n’est pas disponible ici.'));
        const files = [], used = new Set(['fiche.html', 'fiche.md', 'fiche.json', 'evenements.csv', 'sources.txt', 'fiche.ged', 'LISEZ-MOI.txt']), hrefs = new Map(), left = [];
        const MAX = 400 * 1048576; let total = 0, i = 0;
        if (withMedia) for (const x of m.media) {
            onProgress?.(++i, m.media.length);
            if (!x.filename || !/^[A-Za-z0-9._-]{1,200}$/.test(x.filename)) { left.push(`${x.title} : ${T('pas de fichier')}`); continue; }
            try {
                const r = await fetch(`media/${encodeURIComponent(x.filename)}`); if (!r.ok) throw new Error(String(r.status));
                const u8 = new Uint8Array(await r.arrayBuffer());
                if (total + u8.length > MAX) { left.push(`${x.title} : ${T('le dossier dépasserait 400 Mo')}`); continue; }
                total += u8.length;
                const name = 'medias/' + zipName(x.title, (x.filename.match(/\.[a-z0-9]{1,5}$/i) || [''])[0].toLowerCase(), used);
                files.push({name, data: u8, store: true}); hrefs.set(x.id, name);
            } catch (_) { left.push(`${x.title} : ${T('fichier absent')}`); }
        }
        files.unshift({name: 'fiche.html', data: toHtml(m, {mediaHref: x => hrefs.get(x.id) || ''})}, {name: 'fiche.md', data: toMarkdown(m)}, {name: 'fiche.json', data: toJson(m, detail)},
            {name: 'evenements.csv', data: toCsv(eventRows(m))}, {name: 'sources.txt', data: m.sources.map((s, k) => `${k + 1}. ${citation(s).replace(/\*\*/g, '')}${s.note ? `\n   ${s.note.replace(/\n/g, '\n   ')}` : ''}`).join('\n') || T('Aucune source.')});
        if (withGedcom) { try { files.push({name: 'fiche.ged', data: await fetchGedcom(m.id, {scope: 'famille', privacy})}); } catch (e) { left.push(`GEDCOM : ${e.message || e}`); } }
        files.push({name: 'LISEZ-MOI.txt', data: [T('Dossier de {nm}, exporté de LCNDA le {d}.', {nm: m.name, d: new Date().toLocaleDateString('fr-FR')}), '',
            T('fiche.html : la fiche à ouvrir dans un navigateur (avec les images).'), T('fiche.md, fiche.json : la même fiche en texte et en données.'), T('evenements.csv : ses événements, pour un tableur.'),
            T('sources.txt : ses sources.'), withGedcom ? T('fiche.ged : la personne et sa proche famille, pour un autre logiciel de généalogie.') : '', withMedia ? T('medias/ : les fichiers des médias.') : '',
            ...(left.length ? ['', T('Laissés de côté :'), ...left.map(x => '- ' + x)] : [])].filter(x => x !== '').join('\r\n')});
        return {blob: await Z(files), count: hrefs.size, left};
    }

    /** la fenêtre d'export (tous les formats) */
    function openDialog(detail, {print = null, defaultPrivacy = null} = {}) {
        const UI = G.LCNDA_UI; if (!UI?.openExportDialog || !detail?.person) return null;
        const ro = kiosk(), TX = G.LCNDA_TEXT, SH = G.LCNDA_SHEET;
        let pref = defaultPrivacy; if (!pref) { try { pref = JSON.parse(G.localStorage.getItem('genealogie-export-privacy') || '{}').enabled ? 'hide' : 'show'; } catch (_) { pref = 'show'; } }
        const model = o => buildModel(detail, {privacy: ro ? 'hide' : (o?.fields?.privacy || pref)});
        const done = ext => A().toast?.(T('Fiche exportée ({f}).', {f: ext}), 'success');
        const md = o => toMarkdown(model(o));
        const fmt = (id, label, hint, ext, run, more = {}) => ({id, label, hint, ext, quality: false, copy: false, run, ...more});
        const formats = [
            print && fmt('pdf', '📄 PDF', T('aperçu d’impression'), '', async () => print(), {goLabel: T('📄 Ouvrir l’aperçu (PDF)')}),
            fmt('html', T('🌐 Page web'), '.html', 'html', async o => { save(text(toHtml(model(o)), 'text/html;charset=utf-8'), o.filename); done('.html'); }),
            fmt('md', '📝 Markdown', '.md', 'md', async o => { save(text(md(o), 'text/markdown;charset=utf-8'), o.filename); done('.md'); }),
            TX?.toDocx && fmt('docx', '📄 Word', '.docx', 'docx', async o => { save(await textFormat('toDocx', md(o)), o.filename); done('.docx'); }),
            TX?.toOdt && fmt('odt', '📄 LibreOffice', '.odt', 'odt', async o => { save(await textFormat('toOdt', md(o)), o.filename); done('.odt'); }),
            TX?.toRtf && fmt('rtf', '📄 RTF', '.rtf', 'rtf', async o => { save(await textFormat('toRtf', md(o), 'application/rtf'), o.filename); done('.rtf'); }),
            fmt('txt', T('🗒 Texte simple'), '.txt', 'txt', async o => { save(TX?.toText ? await textFormat('toText', md(o), 'text/plain;charset=utf-8') : text(md(o), 'text/plain;charset=utf-8'), o.filename); done('.txt'); }),
            fmt('tex', '🧾 LaTeX', '.tex', 'tex', async o => { save(text(toLatex(model(o)), 'application/x-tex;charset=utf-8'), o.filename); done('.tex'); }),
            fmt('json', T('🧩 Données'), '.json', 'json', async o => { save(text(toJson(model(o), detail), 'application/json;charset=utf-8'), o.filename); done('.json'); }),
            SH?.makeZip && fmt('epub', '📱 ePub', T('liseuse, téléphone'), 'epub', async o => { save(await SH.makeZip(epubFiles(model(o)), 'application/epub+zip'), o.filename); done('.epub'); }),
            !ro && fmt('ged', '🌳 GEDCOM', T('autre logiciel de généalogie'), 'ged', async o => { save(text(await fetchGedcom(detail.person.id, {scope: o.fields.scope, version: o.fields.gver, privacy: o.fields.privacy || pref}), 'text/plain;charset=utf-8'), o.filename); done('.ged'); }),
            fmt('csv', T('📊 Ses événements'), T('tableau CSV'), 'csv', async o => { save(text(toCsv(eventRows(model(o))), 'text/csv;charset=utf-8'), o.filename); done('.csv'); }),
            SH?.toXlsx && fmt('xlsx', T('📊 Ses événements'), 'Excel', 'xlsx', async o => { const wb = SH.newWorkbook(); wb.sheets[0].name = T('Événements'); wb.sheets[0].cells = SH.rowsToCells(eventRows(model(o))); save(await SH.toXlsx(wb), o.filename); done('.xlsx'); }),
            A().ics?.build && fmt('ics', T('📅 Ses anniversaires'), T('agenda (.ics)'), 'ics', async o => {
                const p = detail.person, list = (detail.events || []).filter(e => !Number(e.is_private)).map(e => A().ics.eventEntry(p, e, {yearly: true, alarm: false})).filter(x => x && !x.why);
                if (!list.length) throw new Error(T('Aucun événement avec un jour précis : rien à mettre dans un agenda.'));
                save(text(A().ics.build(list, {name: model(o).name}), 'text/calendar;charset=utf-8'), o.filename); done('.ics');
            }),
            !ro && SH?.makeZip && fmt('zip', T('📦 Dossier complet'), T('fiche, médias, sources'), 'zip', async o => {
                const r = await dossierZip(detail, model(o), {withMedia: o.checks.media !== false, privacy: o.fields.privacy || pref});
                save(r.blob, o.filename); A().toast?.(T('Dossier complet exporté : {n}.', {n: A().plural ? A().plural(r.count, 'fichier de média', 'fichiers de médias') : String(r.count)}) + (r.left.length ? ' ' + T('{n} laissé(s) de côté (voir LISEZ-MOI.txt).', {n: String(r.left.length)}) : ''), r.left.length ? '' : 'success');
            }),
        ].filter(Boolean);
        const m0 = buildModel(detail, {privacy: 'show'});
        const info = [ro ? T('Mode consultation : les proches vivants et les fiches confidentielles sont masqués.') : '', T('Les événements 🔒 confidentiels ne sont jamais exportés.'),
            m0.living || m0.private ? T('Cette personne est vivante ou sa fiche est confidentielle : pense à sa vie privée avant de partager le fichier.') : ''].filter(Boolean).join(' ');
        return UI.openExportDialog({title: T('Fiche de {nm}', {nm: m0.name}), defaultName: m0.name, quality: false, info, value: G.localStorage ? (() => { try { return G.localStorage.getItem('lcnda-fiche-export-format') || 'docx'; } catch (_) { return 'docx'; } })() : 'docx', formats,
            onPick: id => { try { G.localStorage.setItem('lcnda-fiche-export-format', id); } catch (_) {} },
            fields: [...(ro ? [] : [{id: 'privacy', label: T('Proches vivants et fiches confidentielles'), value: pref, options: [['hide', T('Masqués (pour partager)')], ['show', T('Montrés (pour moi)')]], show: id => !['pdf', 'ics'].includes(id)}]),
                {id: 'scope', label: T('Dans le GEDCOM'), value: 'person', options: [['person', T('Cette personne seulement')], ['famille', T('Avec ses parents, conjoints et enfants')], ['ascendants', T('Avec ses ancêtres')], ['descendants', T('Avec ses descendants')]], show: id => id === 'ged'},
                {id: 'gver', label: T('Version'), value: '5.5.1', options: [['5.5.1', 'GEDCOM 5.5.1'], ['7', 'GEDCOM 7.0']], show: id => id === 'ged'}],
            checks: [{id: 'media', label: T('Avec les fichiers des médias (photos, actes…)'), checked: true, show: id => id === 'zip'}]});
    }

    /** le menu « ⤓ Exporter ▾ » de la fiche : PDF, « Tous les formats… », JSON, Personnaliser, Fiche familiale */
    function openMenu(anchor, detail, {print = null, json = null, customize = null, family = null} = {}) {
        const UI = G.LCNDA_UI; if (!detail?.person) return;
        const items = [print && {icon: '📄', label: T('PDF (aperçu d’impression)'), run: print},
            {icon: '⤓', label: T('Tous les formats… (Word, LibreOffice, page web, GEDCOM, ePub, dossier complet…)'), run: () => openDialog(detail, {print})},
            json && {icon: '🧾', label: T('Fiche en JSON'), run: json},
            customize && !kiosk() && {icon: '⚙️', label: T('Personnaliser l’export…'), run: customize},
            family && {icon: '👪', label: T('Fiche familiale…'), run: family}].filter(Boolean);
        if (UI?.menuAt) UI.menuAt(anchor || G.document.body, items, {title: T('⤓ Exporter')}); else openDialog(detail, {print});
    }

    return {buildModel, probablyLiving, toMarkdown, toHtml, toLatex, toJson, eventRows, toCsv, csvCell, epubFiles, zipName, gedcomUrl, dossierZip, openDialog, openMenu};
});
