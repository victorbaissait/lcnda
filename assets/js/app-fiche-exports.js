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
 * ⚙ « Choisir ce qu'on prend (facultatif) » : les parties de la fiche (identité, photo, biographie, événements, chronologie, métiers, lieux,
 * famille, arbre, notes, sources, médias, recensements, enquêtes liées), leur ordre, les sortes d'événements et la période, les images ;
 * sans choix, la sortie est exactement celle d'avant. La vie privée passe toujours avant le choix.
 * 📤 « Ou l'envoyer dans un outil de l'app » : Traitement de texte, Présentation, Mise en page, Tableur, Livre de famille, Fiche thématique,
 * Mon site, Studio d'animation, Montage, Panier, Tableau, et « Un autre outil… » (le menu « 📤 Envoyer vers… » commun, heritage-envoyer.js).
 * Ces deux parties servent à TOUTES les fenêtres d'export : UI.openExportDialog({…, content}) → window.LCNDA_EXPORT_PLUS.augment (plus bas).
 * Les fonctions qui fabriquent les fichiers n'ont pas besoin de la page : tests/test-fiche-exports.js les essaie dans Node,
 * tests/test-export-commun.js essaie la fenêtre commune sur les autres écrans.
 */
(function (root, factory) {
    const M = factory(root);
    root.LCNDA_FICHE_EXPORTS = M;
    root.LCNDA_EXPORT_PLUS = M.exportPlus; // la fenêtre d'export commune, en plus (⚙ ce qu'on prend, 📤 vers un outil) : app-ui.js
    if (typeof module === 'object' && module.exports) module.exports = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (G) {
    'use strict';
    const ndDate = (t, cal) => (globalThis.LCNDA_NOMS_DATES?.formatDate && t ? globalThis.LCNDA_NOMS_DATES.formatDate(t, {calendar: cal || ''}) : (t ?? '')); // 📅 Noms et dates : sans réglage (en français), la date comme tapée
    const T = (k, v) => (G.LCNDA_I18N?.t ? G.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => (v && x in v ? v[x] : `{${x}}`)));
    const A = () => G.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const xe = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const num = v => Number(v) || 0;
    /** ♿ le texte « alt » d'une image : la description écrite pour les lecteurs d'écran (app-access.js ; filtrée pour un invité), sinon son titre */
    const altOf = x => String(G.LCNDA_EXT?.access?.mediaAlt?.(x?.id) || x?.title || '');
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
        // une particule (de, d', van…) va devant le nom ; un titre (Dr, Abbé…) devant le prénom (comme app.js personName)
        const pre = String(p.prefix || '').trim(), last = String(p.last_name || '').trim(), part = pre && /^(?:de|d['’]|du|des|de la|de l['’]|le|la|les|l['’]|van|van der|van den|van de|von|von der|von und zu|zu|di|da|del|della|dello|dos|das|do|ter|ten|af|av|y)$/i.test(pre);
        const lastFull = part && last ? (/['’]$/.test(pre) ? pre + last : `${pre} ${last}`) : (last || (part ? pre : ''));
        return [part ? '' : pre, p.first_name, p.middle_name, lastFull, p.suffix].map(x => String(x || '').trim()).filter(Boolean).join(' ') || String(p.name || p.title || '');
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

    /* ─────────── ⚙ ce qu'on prend : les parties de la fiche (les blocs de la fiche personne, app.js defaultPersonBlocks) ─────────── */
    /** [clé, libellé, bloc de la fiche, en plus ?] — « en plus » : pas pris d'habitude (sans choix, la sortie reste celle d'avant) */
    const PARTS = [['identity', 'Identité', 'identity'], ['photo', 'Photo', 'identity', true], ['bio', 'Biographie', 'bio'], ['events', 'Événements', 'events'],
        ['chronology', 'Chronologie', 'events', true], ['occupations', 'Métiers', 'events', true], ['places', 'Lieux', 'event_map', true], ['family', 'Famille', 'identity'],
        ['tree', 'Arbre (parents, conjoints, enfants)', 'ascendants', true], ['notes', 'Notes', 'notes'], ['sources', 'Sources et citations', 'sources'], ['media', 'Médias', 'media'],
        ['census', 'Recensements', 'census', true], ['investigations', 'Enquêtes liées', 'investigations', true]];
    const FAMILY_SUB = [['parents', 'Parents'], ['partners', 'Conjoints'], ['children', 'Enfants'], ['siblings', 'Frères et sœurs']];
    const PART_KEYS = PARTS.map(p => p[0]);
    /** une partie est-elle prise ? (sans choix : les parties d'habitude) */
    function partOn(pick, k) {
        const top = k.split('.')[0], def = PARTS.find(p => p[0] === top);
        const v = pick?.on?.[k];
        if (k.includes('.')) return v !== false;
        return def && def[3] ? v === true : v !== false;
    }
    /** le choix vaut-il « comme d'habitude » ? (alors la sortie est exactement celle d'avant) */
    function pickIsDefault(pick) {
        if (!pick) return true;
        if (pick.ev && (pick.ev.tags || pick.ev.from != null || pick.ev.to != null)) return false;
        if (pick.media && ((pick.media.images && pick.media.images !== 'auto') || (pick.media.size && pick.media.size !== 'm'))) return false;
        if (Object.entries(pick.on || {}).some(([k, v]) => v !== partOn(null, k))) return false;
        const ord = (pick.order || []).filter(k => PART_KEYS.includes(k));
        const ref = PART_KEYS.filter(k => ord.includes(k));
        return ord.join() === ref.join();
    }

    /**
     * La fiche prête à écrire (le même contenu pour tous les formats), d'après la fiche ouverte (api.php?action=person).
     * privacy : 'hide' (les proches vivants et les fiches confidentielles sans nom) ou 'show'.
     * pick (facultatif) : ⚙ ce qu'on prend — {on: {partie: bool, 'family.parents': bool…}, order: [parties], ev: {tags, from, to}, media: {images, size}}.
     *   La vie privée passe toujours avant : ce qui est masqué le reste, quel que soit le choix.
     */
    function buildModel(detail, {privacy = 'hide', now = new Date().getFullYear(), pick = null} = {}) {
        const p = detail?.person || {};
        const events = (detail?.events || []).filter(e => !num(e.is_private));
        const privEv = new Set((detail?.events || []).filter(e => num(e.is_private)).map(e => num(e.id)));
        const rel = r => (isHidden(r, privacy, now) ? {id: 0, name: num(r.is_private) === 1 || r.private ? T('Fiche confidentielle') : T('Personne vivante'), life: '', hidden: true} : {id: num(r.id), name: nameOf(r) || T('(sans nom)'), life: lifeOf(r), hidden: false});
        const partnerOf = e => { const other = [num(e.partner1_id), num(e.partner2_id)].find(x => x && x !== num(p.id)); const r = other ? (detail.partners || []).find(x => num(x.id) === other) : null; return r ? rel(r).name : ''; };
        const evs = events.map(e => ({id: num(e.id), tag: String(e.gedcom_tag || ''), type: String(e.type_label || e.title || T('Événement')), date: String(ndDate(e.date_text, e.date_calendar) || (e.year ? String(e.year) : '')), year: e.year ? num(e.year) : null,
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
        }).map(m => ({id: num(m.id), title: String(m.title || m.filename || T('Média')), filename: String(m.filename || '').split(/[\\/]/).pop(), type: String(m.media_type || 'image'), date: String(ndDate(m.date_text) || ''), reference: String(m.document_reference || '')}));
        const notes = (detail?.notes || []).map(n => ({title: String(n.title || ''), body: plain(n.body)})).filter(n => n.title || n.body);
        // la biographie automatique nomme les proches : ceux qui sont masqués n'y sont plus nommés (nom complet, puis prénom seul)
        const hiddenRel = ['parents', 'partners', 'children', 'siblings'].flatMap(k => detail?.[k] || []).filter(r => isHidden(r, privacy, now));
        const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const scrub = txt => {
            let out = txt;
            hiddenRel.forEach(r => {
                const label = num(r.is_private) === 1 || r.private ? T('Fiche confidentielle') : T('Personne vivante');
                [nameOf(r), [r.first_name, r.last_name].filter(Boolean).join(' '), String(r.first_name || '').trim()].filter(n => n && n.length >= 3)
                    .forEach(n => { out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${reEsc(n)}(?![\\p{L}\\p{N}])`, 'gu'), label); });
            });
            return out;
        };
        const bio = scrub(typeof detail?.biography === 'string' ? plain(detail.biography) : '');
        const m = {id: num(p.id), name: nameOf(p) || T('(sans nom)'), life: lifeOf(p), living: probablyLiving(p, now), private: num(p.is_private) === 1, privacy,
            facts, events: evs, parents: (detail?.parents || []).map(rel), partners: (detail?.partners || []).map(rel), children: (detail?.children || []).map(rel), siblings: (detail?.siblings || []).map(rel),
            notes, sources: srcs, media, bio, exported: new Date().toISOString()};
        if (pickIsDefault(pick)) return m;

        /* ⚙ le choix : ce qui n'est pas pris disparaît ; les parties « en plus » arrivent seulement si elles sont cochées */
        const on = k => partOn(pick, k), ev = pick.ev || {};
        const tags = Array.isArray(ev.tags) ? new Set(ev.tags) : null, from = ev.from == null || ev.from === '' ? null : num(ev.from), to = ev.to == null || ev.to === '' ? null : num(ev.to);
        const evOk = e => (!tags || tags.has(e.tag || '?')) && (from == null || (e.year != null && e.year >= from)) && (to == null || (e.year != null && e.year <= to));
        const evsF = evs.filter(evOk), full = {parents: m.parents, partners: m.partners, children: m.children};
        if (!on('identity')) m.facts = [];
        if (!on('bio')) m.bio = '';
        m.events = on('events') ? evsF : [];
        FAMILY_SUB.forEach(([k]) => { if (!on('family') || !on('family.' + k)) m[k] = []; });
        if (!on('notes')) m.notes = [];
        if (!on('sources')) m.sources = [];
        if (!on('media')) m.media = [];
        const born = num(p.birth_year) || first(['BIRT'])?.year || null;
        const arr = v => (Array.isArray(v) ? v : Array.isArray(v?.records) ? v.records : []), census = arr(detail?.census); // api.php : census = {official_years, records}
        if (on('photo')) { const ph = media.find(x => x.type === 'image' && x.filename); if (ph) m.photo = {id: ph.id, title: ph.title, filename: ph.filename, type: 'image'}; }
        if (on('chronology')) m.chronology = evsF.filter(e => e.year != null).sort((a, b) => a.year - b.year).map(e => ({year: e.year, date: e.date, type: e.type, place: e.place, age: born && e.year >= born ? e.year - born : null}));
        if (on('occupations')) {
            const occ = [...evsF.filter(e => e.tag === 'OCCU').map(e => [e.description || e.type, e.year]), ...census.filter(c => c.occupation).map(c => [String(c.occupation), num(c.year) || null])];
            const seen = new Map(); occ.forEach(([w, y]) => { const k = String(w).trim(); if (!k) return; const o = seen.get(k) || {name: k, years: []}; if (y) o.years.push(y); seen.set(k, o); });
            m.occupations = [...seen.values()].map(o => ({name: o.name, from: o.years.length ? Math.min(...o.years) : null, to: o.years.length ? Math.max(...o.years) : null}));
        }
        if (on('places')) {
            const seen = new Map(); evsF.filter(e => e.place).forEach(e => { const o = seen.get(e.place) || {name: e.place, what: [], years: []}; if (!o.what.includes(e.type)) o.what.push(e.type); if (e.year) o.years.push(e.year); seen.set(e.place, o); });
            m.places = [...seen.values()].map(o => ({name: o.name, what: o.what.join(', '), from: o.years.length ? Math.min(...o.years) : null, to: o.years.length ? Math.max(...o.years) : null}));
        }
        if (on('tree')) m.tree = {parents: full.parents, self: {name: m.name, life: m.life}, partners: full.partners, children: full.children};
        if (on('census')) m.census = census.map(c => ({year: c.year ? num(c.year) : null, place: placeOf(c), age: String(c.age_text || ''), occupation: String(c.occupation || ''), position: String(c.household_position || '')}));
        if (on('investigations')) m.investigations = arr(detail?.investigations).filter(i => !num(i.is_private)).map(i => ({title: scrub(String(i.title || T('Enquête'))), status: String(i.status || ''), question: scrub(plain(i.question))}));
        const order = [...(pick.order || []).filter(k => PART_KEYS.includes(k)), ...PART_KEYS.filter(k => !(pick.order || []).includes(k))];
        Object.defineProperty(m, 'order', {value: order, enumerable: false});
        Object.defineProperty(m, 'pick', {value: pick, enumerable: false});
        Object.defineProperty(m, 'mediaSize', {value: pick.media?.size || 'm', enumerable: false});
        Object.defineProperty(m, 'mediaImages', {value: pick.media?.images || 'auto', enumerable: false});
        return m;
    }
    const orderOf = m => m.order || PART_KEYS;
    const STATUS_INV = {open: 'En cours', active: 'En cours', paused: 'En pause', closed: 'Terminée'};
    const span = (a, b) => (a && b && a !== b ? `${a}–${b}` : a ? String(a) : '');

    /* ─────────── Markdown (base des formats du traitement de texte) ─────────── */
    const mdEsc = t => String(t ?? '').replace(/([\\`*_[\]#<>])/g, '\\$1');
    function toMarkdown(m) {
        const out = [`# ${mdEsc(m.name)}`, ''];
        if (m.life) out.push(`*${mdEsc(m.life)}*`, '');
        const S = {
            identity: () => { if (m.facts.length) { out.push(`## ${T('Identité')}`, ''); m.facts.forEach(([k, v]) => out.push(`- **${mdEsc(k)}** : ${mdEsc(v)}`)); out.push(''); } },
            photo: () => { if (m.photo) out.push(`## ${T('Photo')}`, '', `*${mdEsc(m.photo.title)}*`, ''); },
            bio: () => { if (m.bio) out.push(`## ${T('Biographie')}`, '', ...m.bio.split('\n').map(mdEsc), ''); },
            events: () => {
                if (!m.events.length) return;
                out.push(`## ${T('Événements')}`, '');
                m.events.forEach(e => out.push(`- **${mdEsc(e.type)}**${e.date ? ` — ${mdEsc(e.date)}` : ''}${e.place ? ` — ${mdEsc(e.place)}` : ''}${e.with ? ` — ${mdEsc(T('avec {x}', {x: e.with}))}` : ''}${e.description && e.tag !== 'OCCU' ? ` : ${mdEsc(e.description.replace(/\n+/g, ' '))}` : ''}`));
                out.push('');
            },
            chronology: () => { if (m.chronology?.length) { out.push(`## ${T('Chronologie')}`, ''); m.chronology.forEach(c => out.push(`- **${c.year}** — ${mdEsc(c.type)}${c.place ? ` — ${mdEsc(c.place)}` : ''}${c.age != null ? ` (${mdEsc(T('{n} ans', {n: String(c.age)}))})` : ''}`)); out.push(''); } },
            occupations: () => { if (m.occupations?.length) { out.push(`## ${T('Métiers')}`, ''); m.occupations.forEach(o => out.push(`- ${mdEsc(o.name)}${o.from ? ` (${span(o.from, o.to)})` : ''}`)); out.push(''); } },
            places: () => { if (m.places?.length) { out.push(`## ${T('Lieux')}`, ''); m.places.forEach(o => out.push(`- **${mdEsc(o.name)}** — ${mdEsc(o.what)}${o.from ? ` (${span(o.from, o.to)})` : ''}`)); out.push(''); } },
            family: () => {
                const fam = [[T('Parents'), m.parents], [T('Conjoints'), m.partners], [T('Enfants'), m.children], [T('Frères et sœurs'), m.siblings]].filter(([, l]) => l.length);
                if (fam.length) { out.push(`## ${T('Famille')}`, ''); fam.forEach(([k, l]) => { out.push(`### ${k}`, ''); l.forEach(r => out.push(`- ${mdEsc(r.name)}${r.life ? ` (${mdEsc(r.life)})` : ''}`)); out.push(''); }); }
            },
            tree: () => {
                if (!m.tree) return; const n = r => `${mdEsc(r.name)}${r.life ? ` (${mdEsc(r.life)})` : ''}`;
                out.push(`## ${T('Arbre')}`, '');
                if (m.tree.parents.length) out.push(`- ${m.tree.parents.map(n).join(' × ')}`);
                out.push(`${m.tree.parents.length ? '  ' : ''}- **${n(m.tree.self)}**${m.tree.partners.length ? ` × ${m.tree.partners.map(n).join(', ')}` : ''}`);
                m.tree.children.forEach(c => out.push(`${m.tree.parents.length ? '    ' : '  '}- ${n(c)}`));
                out.push('');
            },
            notes: () => { if (m.notes.length) { out.push(`## ${T('Notes')}`, ''); m.notes.forEach(n => { if (n.title) out.push(`### ${mdEsc(n.title)}`, ''); if (n.body) out.push(...n.body.split('\n').map(mdEsc), ''); }); } },
            sources: () => { if (m.sources.length) { out.push(`## ${T('Sources')}`, ''); m.sources.forEach((s, i) => out.push(`${i + 1}. ${citation(s, mdEsc)}`)); out.push(''); } },
            media: () => { if (m.media.length) { out.push(`## ${T('Médias')}`, ''); m.media.forEach(x => out.push(`- ${mdEsc(x.title)}${x.date ? ` (${mdEsc(x.date)})` : ''}${x.reference ? ` — ${mdEsc(x.reference)}` : ''}`)); out.push(''); } },
            census: () => { if (m.census?.length) { out.push(`## ${T('Recensements')}`, ''); m.census.forEach(c => out.push(`- **${c.year || '?'}**${c.place ? ` — ${mdEsc(c.place)}` : ''}${c.age ? ` — ${mdEsc(c.age)}` : ''}${c.occupation ? ` — ${mdEsc(c.occupation)}` : ''}${c.position ? ` — ${mdEsc(c.position)}` : ''}`)); out.push(''); } },
            investigations: () => { if (m.investigations?.length) { out.push(`## ${T('Enquêtes liées')}`, ''); m.investigations.forEach(i => out.push(`- **${mdEsc(i.title)}**${i.status ? ` — ${mdEsc(T(STATUS_INV[i.status] || i.status))}` : ''}${i.question ? ` : ${mdEsc(i.question.replace(/\n+/g, ' '))}` : ''}`)); out.push(''); } },
        };
        orderOf(m).forEach(k => S[k]?.());
        out.push('---', '', `*${mdEsc(T('Fiche exportée de LCNDA le {d}', {d: new Date(m.exported).toLocaleDateString('fr-FR')}))}*`, '');
        return out.join('\n');
    }
    const citation = (s, e = x => x) => [`**${e(s.title)}**`, s.author && e(s.author), s.publication && e(s.publication), s.agency && e(s.agency), s.page && e(s.page), s.url && e(s.url)].filter(Boolean).join(', ');

    /* ─────────── page web (aussi la page de l'ePub et du dossier complet) ─────────── */
    function bodyHtml(m, {xhtml = false, mediaHref = null} = {}) {
        const br = xhtml ? '<br/>' : '<br>', para = t => t.split(/\n{2,}/).map(x => `<p>${esc(x).replace(/\n/g, br)}</p>`).join('');
        const list = (l, f) => `<ul>${l.map(x => `<li>${f(x)}</li>`).join('')}</ul>`;
        const noImg = m.mediaImages === 'no';
        const parts = [`<h1>${esc(m.name)}</h1>`, m.life ? `<p class="life">${esc(m.life)}</p>` : ''];
        const S = {
            identity: () => { if (m.facts.length) parts.push(`<h2>${esc(T('Identité'))}</h2><dl>${m.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`); },
            photo: () => { if (!m.photo) return; const h = !noImg && mediaHref ? mediaHref(m.photo) : ''; parts.push(`<h2>${esc(T('Photo'))}</h2><figure class="photo">${h ? `<img src="${esc(h)}" alt="${esc(altOf(m.photo))}"${xhtml ? '/' : ''}>` : ''}<figcaption>${esc(m.photo.title)}</figcaption></figure>`); },
            bio: () => { if (m.bio) parts.push(`<h2>${esc(T('Biographie'))}</h2>${para(m.bio)}`); },
            events: () => { if (m.events.length) parts.push(`<h2>${esc(T('Événements'))}</h2><table><thead><tr><th>${esc(T('Événement'))}</th><th>${esc(T('Date'))}</th><th>${esc(T('Lieu'))}</th><th>${esc(T('Précisions'))}</th></tr></thead><tbody>${m.events.map(e => `<tr><td>${esc(e.type)}</td><td>${esc(e.date)}</td><td>${esc(e.place)}</td><td>${esc([e.with ? T('avec {x}', {x: e.with}) : '', e.description].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table>`); },
            chronology: () => { if (m.chronology?.length) parts.push(`<h2>${esc(T('Chronologie'))}</h2>${list(m.chronology, c => `<b>${c.year}</b> — ${esc(c.type)}${c.place ? ` — ${esc(c.place)}` : ''}${c.age != null ? ` <small>(${esc(T('{n} ans', {n: String(c.age)}))})</small>` : ''}`)}`); },
            occupations: () => { if (m.occupations?.length) parts.push(`<h2>${esc(T('Métiers'))}</h2>${list(m.occupations, o => `${esc(o.name)}${o.from ? ` <small>(${span(o.from, o.to)})</small>` : ''}`)}`); },
            places: () => { if (m.places?.length) parts.push(`<h2>${esc(T('Lieux'))}</h2>${list(m.places, o => `<b>${esc(o.name)}</b> — ${esc(o.what)}${o.from ? ` <small>(${span(o.from, o.to)})</small>` : ''}`)}`); },
            family: () => {
                const fam = [[T('Parents'), m.parents], [T('Conjoints'), m.partners], [T('Enfants'), m.children], [T('Frères et sœurs'), m.siblings]].filter(([, l]) => l.length);
                if (fam.length) parts.push(`<h2>${esc(T('Famille'))}</h2>${fam.map(([k, l]) => `<h3>${esc(k)}</h3>${list(l, r => `${esc(r.name)}${r.life ? ` <small>(${esc(r.life)})</small>` : ''}`)}`).join('')}`);
            },
            tree: () => {
                if (!m.tree) return; const n = r => `${esc(r.name)}${r.life ? ` <small>(${esc(r.life)})</small>` : ''}`;
                const self = `<b>${n(m.tree.self)}</b>${m.tree.partners.length ? ` × ${m.tree.partners.map(n).join(', ')}` : ''}${m.tree.children.length ? list(m.tree.children, n) : ''}`;
                parts.push(`<h2>${esc(T('Arbre'))}</h2><div class="tree">${m.tree.parents.length ? `<ul><li>${m.tree.parents.map(n).join(' × ')}<ul><li>${self}</li></ul></li></ul>` : `<ul><li>${self}</li></ul>`}</div>`);
            },
            notes: () => { if (m.notes.length) parts.push(`<h2>${esc(T('Notes'))}</h2>${m.notes.map(n => `${n.title ? `<h3>${esc(n.title)}</h3>` : ''}${para(n.body)}`).join('')}`); },
            sources: () => { if (m.sources.length) parts.push(`<h2>${esc(T('Sources'))}</h2><ol>${m.sources.map(s => `<li>${citation(s, esc).replace(/\*\*(.+?)\*\*/, '<b>$1</b>')}${s.note ? `${br}<small>${esc(s.note)}</small>` : ''}</li>`).join('')}</ol>`); },
            media: () => { if (m.media.length) parts.push(`<h2>${esc(T('Médias'))}</h2>${mediaHref && !noImg ? `<div class="media">${m.media.map(x => { const h = mediaHref(x); return `<figure>${h && x.type === 'image' ? `<img src="${esc(h)}" alt="${esc(altOf(x))}"${xhtml ? '/' : ''}>` : h ? `<a href="${esc(h)}">📄 ${esc(x.title)}</a>` : ''}<figcaption>${esc(x.title)}${x.date ? ` (${esc(x.date)})` : ''}</figcaption></figure>`; }).join('')}</div>` : list(m.media, x => `${esc(x.title)}${x.date ? ` <small>(${esc(x.date)})</small>` : ''}`)}`); },
            census: () => { if (m.census?.length) parts.push(`<h2>${esc(T('Recensements'))}</h2><table><thead><tr><th>${esc(T('Année'))}</th><th>${esc(T('Lieu'))}</th><th>${esc(T('Âge'))}</th><th>${esc(T('Profession'))}</th></tr></thead><tbody>${m.census.map(c => `<tr><td>${esc(c.year || '')}</td><td>${esc(c.place)}</td><td>${esc(c.age)}</td><td>${esc([c.occupation, c.position].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table>`); },
            investigations: () => { if (m.investigations?.length) parts.push(`<h2>${esc(T('Enquêtes liées'))}</h2>${list(m.investigations, i => `<b>${esc(i.title)}</b>${i.status ? ` <small>(${esc(T(STATUS_INV[i.status] || i.status))})</small>` : ''}${i.question ? `${br}${esc(i.question)}` : ''}`)}`); },
        };
        orderOf(m).forEach(k => S[k]?.());
        parts.push(`<footer><small>${esc(T('Fiche exportée de LCNDA le {d}', {d: new Date(m.exported).toLocaleDateString('fr-FR')}))}</small></footer>`);
        return parts.filter(Boolean).join('\n');
    }
    const CSS = 'body{font-family:Georgia,serif;max-width:860px;margin:2rem auto;padding:0 16px;color:#111;background:#fff;line-height:1.5}h1{margin-bottom:0}.life{color:#555;margin-top:.2rem}h2{border-bottom:2px solid #111;margin-top:2rem}dl{display:grid;grid-template-columns:max-content 1fr;gap:.2rem 1rem}dt{font-weight:bold}dd{margin:0}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}.media{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}figure{margin:0}img{max-width:100%}figcaption{font-size:.85em;color:#555}footer{margin-top:2rem;color:#666}@media (prefers-color-scheme:dark){body{background:#111;color:#eee}h2{border-color:#eee}.life,figcaption,footer{color:#aaa}th,td{border-color:#444}}@media (max-width:600px){table,thead,tbody,tr,td,th{display:block}thead{display:none}td{border:0;padding:2px 0}tr{border-bottom:1px solid #bbb;padding:6px 0}}';
    const SIZE_PX = {s: 110, m: 160, l: 280};
    const cssOf = m => (m.mediaSize && m.mediaSize !== 'm' ? CSS.replace('minmax(160px', `minmax(${SIZE_PX[m.mediaSize] || 160}px`) + `.photo img{max-width:${(SIZE_PX[m.mediaSize] || 160) * 1.6}px}` : CSS);
    function toHtml(m, opts = {}) {
        return `<!doctype html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(m.name)}</title><style>${cssOf(m)}</style></head><body>\n${bodyHtml(m, opts)}\n</body></html>\n`;
    }

    /* ─────────── LaTeX ─────────── */
    const texEsc = t => String(t ?? '').replace(/\\/g, '\u0000').replace(/([#$%&_{}])/g, '\\$1').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}').replace(/\u0000/g, '\\textbackslash{}');
    const TEX_HEAD = '\\documentclass[11pt]{article}\n\\usepackage[utf8]{inputenc}\n\\usepackage[T1]{fontenc}\n\\usepackage[french]{babel}\n\\usepackage{hyperref}\n\\begin{document}\n';
    function toLatex(m) {
        const ex = texEsc;
        const out = [`\\title{${ex(m.name)}}`, `\\date{${ex(m.life)}}`, '\\maketitle'];
        const items = l => (l.length ? ['\\begin{itemize}', ...l.map(x => `  \\item ${x}`), '\\end{itemize}'] : []);
        const S = {
            identity: () => { if (m.facts.length) out.push(`\\section*{${ex(T('Identité'))}}`, ...items(m.facts.map(([k, v]) => `\\textbf{${ex(k)}} : ${ex(v)}`))); },
            photo: () => { if (m.photo) out.push(`\\section*{${ex(T('Photo'))}}`, `\\emph{${ex(m.photo.title)}}\n`); },
            bio: () => { if (m.bio) out.push(`\\section*{${ex(T('Biographie'))}}`, ...m.bio.split(/\n{2,}/).map(x => ex(x) + '\n')); },
            events: () => { if (m.events.length) out.push(`\\section*{${ex(T('Événements'))}}`, ...items(m.events.map(e => `\\textbf{${ex(e.type)}}${e.date ? ` --- ${ex(e.date)}` : ''}${e.place ? ` --- ${ex(e.place)}` : ''}${e.with ? ` --- ${ex(T('avec {x}', {x: e.with}))}` : ''}${e.description && e.tag !== 'OCCU' ? ` : ${ex(e.description.replace(/\n+/g, ' '))}` : ''}`))); },
            chronology: () => { if (m.chronology?.length) out.push(`\\section*{${ex(T('Chronologie'))}}`, ...items(m.chronology.map(c => `\\textbf{${c.year}} --- ${ex(c.type)}${c.place ? ` --- ${ex(c.place)}` : ''}${c.age != null ? ` (${ex(T('{n} ans', {n: String(c.age)}))})` : ''}`))); },
            occupations: () => { if (m.occupations?.length) out.push(`\\section*{${ex(T('Métiers'))}}`, ...items(m.occupations.map(o => `${ex(o.name)}${o.from ? ` (${span(o.from, o.to)})` : ''}`))); },
            places: () => { if (m.places?.length) out.push(`\\section*{${ex(T('Lieux'))}}`, ...items(m.places.map(o => `\\textbf{${ex(o.name)}} --- ${ex(o.what)}${o.from ? ` (${span(o.from, o.to)})` : ''}`))); },
            family: () => {
                const fam = [[T('Parents'), m.parents], [T('Conjoints'), m.partners], [T('Enfants'), m.children], [T('Frères et sœurs'), m.siblings]].filter(([, l]) => l.length);
                if (fam.length) { out.push(`\\section*{${ex(T('Famille'))}}`); fam.forEach(([k, l]) => out.push(`\\subsection*{${ex(k)}}`, ...items(l.map(r => `${ex(r.name)}${r.life ? ` (${ex(r.life)})` : ''}`)))); }
            },
            tree: () => { if (m.tree) { const n = r => `${ex(r.name)}${r.life ? ` (${ex(r.life)})` : ''}`; out.push(`\\section*{${ex(T('Arbre'))}}`, ...items([...(m.tree.parents.length ? [`${T('Parents')} : ${m.tree.parents.map(n).join(' $\\times$ ')}`] : []), `\\textbf{${n(m.tree.self)}}${m.tree.partners.length ? ` $\\times$ ${m.tree.partners.map(n).join(', ')}` : ''}`, ...m.tree.children.map(c => `${ex(T('Enfant'))} : ${n(c)}`)])); } },
            notes: () => { if (m.notes.length) { out.push(`\\section*{${ex(T('Notes'))}}`); m.notes.forEach(n => { if (n.title) out.push(`\\subsection*{${ex(n.title)}}`); if (n.body) out.push(...n.body.split(/\n{2,}/).map(x => ex(x) + '\n')); }); } },
            sources: () => { if (m.sources.length) out.push(`\\section*{${ex(T('Sources'))}}`, '\\begin{enumerate}', ...m.sources.map(s => `  \\item \\textbf{${ex(s.title)}}${[s.author, s.publication, s.agency, s.page].filter(Boolean).map(x => ', ' + ex(x)).join('')}${s.url ? `, \\url{${s.url.replace(/([#%\\{}])/g, '\\$1')}}` : ''}`), '\\end{enumerate}'); },
            media: () => { if (m.media.length) out.push(`\\section*{${ex(T('Médias'))}}`, ...items(m.media.map(x => `${ex(x.title)}${x.date ? ` (${ex(x.date)})` : ''}`))); },
            census: () => { if (m.census?.length) out.push(`\\section*{${ex(T('Recensements'))}}`, ...items(m.census.map(c => `\\textbf{${c.year || '?'}}${[c.place, c.age, c.occupation, c.position].filter(Boolean).map(x => ' --- ' + ex(x)).join('')}`))); },
            investigations: () => { if (m.investigations?.length) out.push(`\\section*{${ex(T('Enquêtes liées'))}}`, ...items(m.investigations.map(i => `\\textbf{${ex(i.title)}}${i.question ? ` : ${ex(i.question.replace(/\n+/g, ' '))}` : ''}`))); },
        };
        orderOf(m).forEach(k => S[k]?.());
        return `${TEX_HEAD}${out.join('\n')}\n\\end{document}\n`;
    }

    /* ─────────── JSON, tableau des événements, ePub ─────────── */
    function toJson(m, detail) {
        const keep = new Set(m.events.map(e => e.id));
        let fiche = m;
        if (m.pick) { // ⚙ ce qui n'est pas pris n'est pas dans le fichier (pas même vide)
            fiche = {...m}; const off = k => !partOn(m.pick, k);
            if (off('identity')) delete fiche.facts; if (off('bio')) delete fiche.bio; if (off('events')) delete fiche.events;
            FAMILY_SUB.forEach(([k]) => { if (off('family') || off('family.' + k)) delete fiche[k]; });
            ['notes', 'sources', 'media'].forEach(k => { if (off(k)) delete fiche[k]; });
        }
        return JSON.stringify({format: 'lcnda-fiche-personne', version: 1, exported_at: m.exported, privacy: m.privacy,
            person: detail?.person || {id: m.id, name: m.name}, fiche, events: (detail?.events || []).filter(e => keep.has(num(e.id)))}, null, 2);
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
    /** un livre ePub d'une seule page XHTML (la fiche, un rapport…) ; images : [{file, type, data}] rangées dans OEBPS/ */
    function epubBook(title, bodyXhtml, {id = 'lcnda-' + Date.now().toString(36), images = [], css = 'body{font-family:serif;line-height:1.5}h1,h2,h3{font-family:sans-serif}table{border-collapse:collapse}td,th{border:1px solid #999;padding:2px 4px}img{max-width:100%}'} = {}) {
        const page = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="fr" lang="fr"><head><meta charset="utf-8"/><title>${xe(title)}</title><style>${css}</style></head><body>${bodyXhtml}</body></html>`;
        const nav = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${xe(title)}</title></head><body><nav epub:type="toc"><ol><li><a href="fiche.xhtml">${xe(title)}</a></li></ol></nav></body></html>`;
        const imgItems = images.map((im, i) => `<item id="im${i}" href="${xe(im.file)}" media-type="${xe(im.type)}"/>`).join('');
        const opf = `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${id}</dc:identifier><dc:title>${xe(title)}</dc:title><dc:language>fr</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="p" href="fiche.xhtml" media-type="application/xhtml+xml"/>${imgItems}</manifest><spine><itemref idref="p"/></spine></package>`;
        const container = '<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';
        return [{name: 'mimetype', data: 'application/epub+zip', store: true}, {name: 'META-INF/container.xml', data: container}, {name: 'OEBPS/content.opf', data: opf}, {name: 'OEBPS/nav.xhtml', data: nav}, {name: 'OEBPS/fiche.xhtml', data: page},
            ...images.map(im => ({name: 'OEBPS/' + im.file, data: im.data, store: true}))];
    }
    /** images : Map id → {file, type, data} (les images choisies, déjà lues) */
    function epubFiles(m, {images = null} = {}) {
        const list = images ? [...images.values()] : [];
        return epubBook(m.name, bodyHtml(m, {xhtml: true, mediaHref: images ? x => images.get(x.id)?.file || '' : null}), {id: 'lcnda-p' + m.id + '-' + Date.now().toString(36), images: list});
    }
    /** le nom d'un fichier dans le ZIP : sans chemin, sans caractère interdit, unique */
    function zipName(title, ext, used) {
        const base = String(title || 'fichier').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 60) || 'fichier';
        let n = `${base}${ext}`, k = 2; while (used.has(n)) n = `${base}-${k++}${ext}`; used.add(n); return n;
    }
    /** l'adresse de l'export GEDCOM de l'app pour cette fiche (scope : person, famille, ascendants, descendants) ; notes, sources, médias : ⚙ ce qu'on prend */
    function gedcomUrl(id, {scope = 'person', privacy = 'hide', version = '5.5.1', base = (G.location?.href || 'http://localhost/'), notes = true, sources = true, media = true} = {}) {
        const u = new URL('api.php', base);
        const p = {action: 'export_gedcom', branch_mode: ['person', 'famille', 'ascendants', 'descendants'].includes(scope) ? scope : 'person', branch_person: String(num(id)), gedcom_version: version === '7' ? '7' : '5.5.1',
            share: privacy === 'show' ? '0' : '1', include_living: '1', include_media: media ? '1' : '0', include_notes: notes ? '1' : '0', include_sources: sources ? '1' : '0', branch_spouses: '1'};
        Object.entries(p).forEach(([k, v]) => u.searchParams.set(k, v));
        if (typeof G.LCNDA_GENEALOGY === 'string') u.searchParams.set('g', G.LCNDA_GENEALOGY);
        return u.toString();
    }

    /* ─────────── d'un HTML quelconque vers Markdown, LaTeX, XHTML (la fenêtre d'export commune : rapports, fiches thématiques, listes…) ─────────── */
    const decode = t => String(t).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
    function mdTable(rows) {
        if (!rows.length) return '';
        const n = Math.max(...rows.map(r => r.length)), cell = c => String(c ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ');
        const line = r => `| ${Array.from({length: n}, (_, i) => cell(r[i])).join(' | ')} |`;
        return [line(rows[0]), `| ${Array.from({length: n}, () => '---').join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
    }
    /** HTML → Markdown (titres, paragraphes, gras, italique, listes, tableaux, liens http) ; le reste devient du texte. Rien n'est exécuté. */
    function htmlToMd(html) {
        const src = String(html ?? '').replace(/<(script|style|head|title|template|iframe)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
        let out = '', cell = null, row = null, table = null, href = null; const lists = [];
        const emit = s => { if (cell !== null) cell += s; else if (!table) out += s; };
        for (const tk of src.split(/(<[^>]*>)/)) {
            if (!tk) continue;
            if (tk[0] !== '<') { const t = decode(tk).replace(/\s+/g, ' '); if (t.trim() || (cell !== null ? /\S$/.test(cell) : /\S$/.test(out))) emit(mdEsc(t)); continue; }
            const mm = /^<\s*(\/?)\s*([a-z0-9]+)([^>]*)>/i.exec(tk); if (!mm) continue;
            const close = !!mm[1], tag = mm[2].toLowerCase(), attrs = mm[3];
            if (/^h[1-6]$/.test(tag)) { emit(close ? '\n\n' : `\n\n${'#'.repeat(Number(tag[1]))} `); continue; }
            switch (tag) {
                case 'p': case 'div': case 'section': case 'article': case 'figure': case 'dl': case 'footer': case 'header': case 'blockquote': case 'figcaption': emit(cell !== null ? ' ' : '\n\n'); break;
                case 'br': emit(cell !== null ? ' ' : '\n'); break;
                case 'b': case 'strong': emit('**'); break;
                case 'i': case 'em': emit('*'); break;
                case 'ul': case 'ol': if (close) { lists.pop(); emit('\n'); } else { lists.push({ol: tag === 'ol', n: 0}); emit('\n'); } break;
                case 'li': if (!close) { const l = lists[lists.length - 1] || {ol: false, n: 0}; l.n++; emit(`\n${'  '.repeat(Math.max(0, lists.length - 1))}${l.ol ? `${l.n}. ` : '- '}`); } break;
                case 'dt': emit(close ? '**' : '\n- **'); break;
                case 'dd': if (!close) emit(' : '); break;
                case 'table': if (!close) table = []; else if (table) { const t = table; table = null; out += `\n\n${mdTable(t)}\n\n`; } break;
                case 'tr': if (table) { if (!close) row = []; else { if (row && row.length) table.push(row); row = null; } } break;
                case 'td': case 'th': if (row) { if (!close) cell = ''; else { row.push(cell.replace(/\s+/g, ' ').trim()); cell = null; } } break;
                case 'a': if (!close) { const h = (/href\s*=\s*"([^"]*)"/i.exec(attrs) || [])[1]; href = h && /^https?:/i.test(decode(h)) ? decode(h) : null; if (href) emit('['); } else if (href) { emit(`](${href})`); href = null; } break;
                case 'img': { const a = (/alt\s*=\s*"([^"]*)"/i.exec(attrs) || [])[1]; if (a) emit(`*${mdEsc(decode(a))}*`); break; }
                case 'hr': emit('\n\n---\n\n'); break;
                default: break;
            }
        }
        return out.split('\n').map(l => l.replace(/[ \t]+$/, '')).join('\n').replace(/\*\*\s*\*\*/g, '').replace(/\n{3,}/g, '\n\n').trim() + '\n';
    }
    /** Markdown → LaTeX (titres, listes, tableaux en lignes, gras, italique, liens) */
    function mdToLatex(md, title = '') {
        const inl = t => texEsc(String(t).replace(/\\([\\`*_[\]#<>|])/g, (_, c) => (c === '*' ? '\u0001' : c === '_' ? '_' : c)))
            .replace(/\*\*(.+?)\*\*/g, '\\textbf{$1}').replace(/\*(.+?)\*/g, '\\emph{$1}').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (m0, a, u) => `\\href{${u.replace(/\\([#$%&_{}])/g, '$1').replace(/([#%\\{}])/g, '\\$1')}}{${a}}`).replace(/\u0001/g, '*');
        const out = []; let env = '';
        const end = () => { if (env) out.push(`\\end{${env}}`); env = ''; };
        const begin = e => { if (env !== e) { end(); out.push(`\\begin{${e}}`); env = e; } };
        if (title) out.push(`\\title{${texEsc(title)}}`, '\\date{}', '\\maketitle');
        for (const line of String(md).split('\n')) {
            const h = /^(#{1,6})\s+(.*)$/.exec(line), li = /^\s*[-*]\s+(.*)$/.exec(line), ol = /^\s*\d+\.\s+(.*)$/.exec(line), tr = /^\|(.*)\|\s*$/.exec(line);
            if (h) { end(); const lv = h[1].length; if (lv === 1 && !title) out.push(`\\section*{${inl(h[2])}}`); else out.push(`\\${['section', 'subsection', 'subsubsection'][Math.min(2, Math.max(0, lv - 2))]}*{${inl(h[2])}}`); }
            else if (li) { begin('itemize'); out.push(`  \\item ${inl(li[1])}`); }
            else if (ol) { begin('enumerate'); out.push(`  \\item ${inl(ol[1])}`); }
            else if (tr) { if (/^[\s|:-]+$/.test(tr[1])) continue; begin('itemize'); out.push(`  \\item ${tr[1].split(/(?<!\\)\|/).map(c => inl(c.trim())).filter(Boolean).join(' --- ')}`); }
            else if (/^---+$/.test(line.trim())) { end(); out.push('\\medskip\\hrule\\medskip'); }
            else { end(); out.push(line.trim() ? inl(line) : ''); }
        }
        end();
        return `${TEX_HEAD}${out.join('\n')}\n\\end{document}\n`;
    }
    /** un morceau de HTML en XHTML (pour l'ePub) : balises vides fermées, entités nommées en nombres, rien d'actif */
    const toXhtml = html => String(html ?? '').replace(/<(script|style|iframe|object|embed|form|button)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/<(br|hr|img|input|meta|col|wbr|source)\b([^>]*?)\s*\/?>/gi, '<$1$2/>').replace(/&nbsp;/g, '&#160;').replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/gi, '&amp;');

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
        if (!r.ok || !/^\s*(﻿)?0 HEAD/.test(body)) { let msg = ''; try { msg = JSON.parse(body).error; } catch (_) {} throw new Error(msg || T('L’export GEDCOM a échoué.')); }
        return body;
    }
    async function docFromMarkdown(md) { const TX = G.LCNDA_TEXT; if (!TX?.fromMarkdown) throw new Error(T('Le traitement de texte n’est pas chargé : réessaie dans un instant.')); const r = TX.fromMarkdown(md); return r?.doc || r; }
    async function textFormat(fn, md, type) { const TX = G.LCNDA_TEXT; if (!TX?.[fn]) throw new Error(T('Ce format n’est pas disponible ici.')); const out = await TX[fn](await docFromMarkdown(md)); return out instanceof Blob ? out : new Blob([out], {type}); }
    /** les images choisies, lues une fois (pour la page web et l'ePub) : Map id → {file, type, data, url} ; 40 images, 30 Mo au plus */
    async function readImages(list, share = false) {
        const out = new Map(); let total = 0;
        for (const x of list.slice(0, 40)) {
            if (!x?.filename || x.type !== 'image' || !/^[A-Za-z0-9._-]{1,200}$/.test(x.filename) || out.has(x.id)) continue;
            try {
                const r = await fetch(`media/${encodeURIComponent(x.filename)}`); if (!r.ok) continue;
                const blob = await r.blob(); if (!/^image\/(png|jpeg|gif|webp)$/.test(blob.type) || total + blob.size > 30 * 1048576) continue;
                total += blob.size; let data = new Uint8Array(await blob.arrayBuffer()); if (share) data = G.LCNDA_BATCH.noMeta(data); // 🔒 sans le lieu GPS, l'appareil ni la date de prise
                let bin = ''; for (let i = 0; i < data.length; i += 32768) bin += String.fromCharCode.apply(null, data.subarray(i, i + 32768));
                out.set(x.id, {file: `images/i${x.id}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`, type: blob.type, data, url: `data:${blob.type};base64,${btoa(bin)}`});
            } catch (_) {}
        }
        return out;
    }
    const wantsImages = m => m.mediaImages !== 'no' && (!!m.photo || m.mediaImages === 'yes');
    const imagesOf = m => [...(m.photo ? [m.photo] : []), ...(m.mediaImages === 'yes' ? m.media : [])];

    /** 📦 le dossier complet : la fiche (page web avec ses images, Markdown, JSON), ses événements, ses sources, le GEDCOM et les médias */
    async function dossierZip(detail, m, {withMedia = true, withGedcom = true, privacy = 'hide', onProgress = null} = {}) {
        const Z = G.LCNDA_SHEET?.makeZip; if (!Z) throw new Error(T('Le ZIP n’est pas disponible ici.'));
        const files = [], used = new Set(['fiche.html', 'fiche.md', 'fiche.json', 'evenements.csv', 'sources.txt', 'fiche.ged', 'LISEZ-MOI.txt']), hrefs = new Map(), left = [];
        const MAX = 400 * 1048576; let total = 0, i = 0;
        const all = [...(m.photo && !m.media.some(x => x.id === m.photo.id) ? [m.photo] : []), ...m.media];
        if (withMedia && m.mediaImages !== 'no') for (const x of all) {
            onProgress?.(++i, all.length);
            if (!x.filename || !/^[A-Za-z0-9._-]{1,200}$/.test(x.filename)) { left.push(`${x.title} : ${T('pas de fichier')}`); continue; }
            try {
                const r = await fetch(`media/${encodeURIComponent(x.filename)}`); if (!r.ok) throw new Error(String(r.status));
                let u8 = new Uint8Array(await r.arrayBuffer()); if (m.privacy !== 'show') u8 = G.LCNDA_BATCH.noMeta(u8);
                if (total + u8.length > MAX) { left.push(`${x.title} : ${T('le dossier dépasserait 400 Mo')}`); continue; }
                total += u8.length;
                const name = 'medias/' + zipName(x.title, (x.filename.match(/\.[a-z0-9]{1,5}$/i) || [''])[0].toLowerCase(), used);
                files.push({name, data: u8, store: true}); hrefs.set(x.id, name);
            } catch (_) { left.push(`${x.title} : ${T('fichier absent')}`); }
        }
        files.unshift({name: 'fiche.html', data: toHtml(m, {mediaHref: x => hrefs.get(x.id) || ''})}, {name: 'fiche.md', data: toMarkdown(m)}, {name: 'fiche.json', data: toJson(m, detail)},
            {name: 'evenements.csv', data: toCsv(eventRows(m))}, {name: 'sources.txt', data: m.sources.map((s, k) => `${k + 1}. ${citation(s).replace(/\*\*/g, '')}${s.note ? `\n   ${s.note.replace(/\n/g, '\n   ')}` : ''}`).join('\n') || T('Aucune source.')});
        if (withGedcom) { try { files.push({name: 'fiche.ged', data: await fetchGedcom(m.id, {scope: 'famille', privacy, ...(m.pick ? {notes: partOn(m.pick, 'notes'), sources: partOn(m.pick, 'sources'), media: partOn(m.pick, 'media')} : {})})}); } catch (e) { left.push(`GEDCOM : ${e.message || e}`); } }
        files.push({name: 'LISEZ-MOI.txt', data: [T('Dossier de {nm}, exporté de LCNDA le {d}.', {nm: m.name, d: new Date().toLocaleDateString('fr-FR')}), '',
            T('fiche.html : la fiche à ouvrir dans un navigateur (avec les images).'), T('fiche.md, fiche.json : la même fiche en texte et en données.'), T('evenements.csv : ses événements, pour un tableur.'),
            T('sources.txt : ses sources.'), withGedcom ? T('fiche.ged : la personne et sa proche famille, pour un autre logiciel de généalogie.') : '', withMedia ? T('medias/ : les fichiers des médias.') : '',
            ...(left.length ? ['', T('Laissés de côté :'), ...left.map(x => '- ' + x)] : [])].filter(x => x !== '').join('\r\n')});
        return {blob: await Z(files), count: hrefs.size, left};
    }

    /** ⚙ « Comme la fiche affichée » : les parties dont le bloc est visible sur la fiche, dans l'ordre de la fiche (app.js personBlockSettings) */
    function asShownPick(personId) {
        let s = null; try { s = A().personBlockSettings?.(Number(personId) || 0); } catch (_) {}
        if (!s) return null;
        const hidden = new Set(s.hidden || []), order = s.order || [];
        const on = {}; PARTS.forEach(([k, , block]) => { on[k] = !hidden.has(block); });
        const rank = k => { const b = PARTS.find(p => p[0] === k)[2], i = order.indexOf(b); return i < 0 ? 999 : i; };
        return {on, order: PART_KEYS.map((k, i) => [k, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]).filter(k => on[k])};
    }

    /** la fenêtre d'export (tous les formats) */
    function openDialog(detail, {print = null, defaultPrivacy = null} = {}) {
        const UI = G.LCNDA_UI; if (!UI?.openExportDialog || !detail?.person) return null;
        const ro = kiosk(), TX = G.LCNDA_TEXT, SH = G.LCNDA_SHEET;
        let pref = defaultPrivacy; if (!pref) { try { pref = JSON.parse(G.localStorage.getItem('genealogie-export-privacy') || '{}').enabled ? 'hide' : 'show'; } catch (_) { pref = 'show'; } }
        const content = personContent(detail);
        const pick = () => { const p = content.current?.(); return pickIsDefault(p) ? null : p; };
        const pv = f => (ro ? 'hide' : (f?.privacy || pref));
        // 🔒 « Masqués (pour partager) » : la fiche relue sans ses éléments confidentiels ni le nom d'une personne cachée dans un texte (lib/noms_caches.php fiche_a_partager)
        let shared = null; const detailOf = async f => (ro || pv(f) === 'show' ? detail : shared || (shared = await A().api('person', {id: detail.person.id, share: 1})));
        const model = async o => buildModel(await detailOf(o?.fields), {privacy: pv(o?.fields), pick: pick()});
        const done = ext => A().toast?.(T('Fiche exportée ({f}).', {f: ext}), 'success');
        const md = async o => toMarkdown(await model(o));
        const fmt = (id, label, hint, ext, run, more = {}) => ({id, label, hint, ext, quality: false, copy: false, run, ...more});
        const withImages = async m => (wantsImages(m) ? readImages(imagesOf(m), m.privacy !== 'show') : null);
        const formats = [
            print && fmt('pdf', '📄 PDF', T('aperçu d’impression'), '', async o => {
                const m = await model(o); if (!m.pick) return print(); // sans choix : l'aperçu d'impression de la fiche, comme avant
                const imgs = await withImages(m), html = toHtml(m, imgs ? {mediaHref: x => imgs.get(x.id)?.url || ''} : {});
                if (UI.openPrintDialog) UI.openPrintDialog({title: m.name, icon: '📄', key: 'fiche-export-choix', html, photos: false, pdf: true}); else print();
            }, {goLabel: T('📄 Ouvrir l’aperçu (PDF)')}),
            fmt('html', T('🌐 Page web'), '.html', 'html', async o => { const m = await model(o), imgs = await withImages(m); save(text(toHtml(m, imgs ? {mediaHref: x => imgs.get(x.id)?.url || ''} : {}), 'text/html;charset=utf-8'), o.filename); done('.html'); }),
            fmt('md', '📝 Markdown', '.md', 'md', async o => { save(text(await md(o), 'text/markdown;charset=utf-8'), o.filename); done('.md'); }),
            TX?.toDocx && fmt('docx', '📄 Word', '.docx', 'docx', async o => { save(await textFormat('toDocx', await md(o)), o.filename); done('.docx'); }),
            TX?.toOdt && fmt('odt', '📄 LibreOffice', '.odt', 'odt', async o => { save(await textFormat('toOdt', await md(o)), o.filename); done('.odt'); }),
            TX?.toRtf && fmt('rtf', '📄 RTF', '.rtf', 'rtf', async o => { save(await textFormat('toRtf', await md(o), 'application/rtf'), o.filename); done('.rtf'); }),
            fmt('txt', T('🗒 Texte simple'), '.txt', 'txt', async o => { save(TX?.toText ? await textFormat('toText', await md(o), 'text/plain;charset=utf-8') : text(await md(o), 'text/plain;charset=utf-8'), o.filename); done('.txt'); }),
            fmt('tex', '🧾 LaTeX', '.tex', 'tex', async o => { save(text(toLatex(await model(o)), 'application/x-tex;charset=utf-8'), o.filename); done('.tex'); }),
            fmt('json', T('🧩 Données'), '.json', 'json', async o => { save(text(toJson(await model(o), await detailOf(o?.fields)), 'application/json;charset=utf-8'), o.filename); done('.json'); }),
            SH?.makeZip && fmt('epub', '📱 ePub', T('liseuse, téléphone'), 'epub', async o => { const m = await model(o), imgs = await withImages(m); save(await SH.makeZip(epubFiles(m, {images: imgs}), 'application/epub+zip'), o.filename); done('.epub'); }),
            !ro && fmt('ged', '🌳 GEDCOM', T('autre logiciel de généalogie'), 'ged', async o => { const p = pick(); save(text(await fetchGedcom(detail.person.id, {scope: o.fields.scope, version: o.fields.gver, privacy: o.fields.privacy || pref, ...(p ? {notes: partOn(p, 'notes'), sources: partOn(p, 'sources'), media: partOn(p, 'media')} : {})}), 'text/plain;charset=utf-8'), o.filename); done('.ged'); }),
            fmt('csv', T('📊 Ses événements'), T('tableau CSV'), 'csv', async o => { save(text(toCsv(eventRows(eventsModel(await detailOf(o?.fields), o, ro, pref, pick()))), 'text/csv;charset=utf-8'), o.filename); done('.csv'); }),
            SH?.toXlsx && fmt('xlsx', T('📊 Ses événements'), 'Excel', 'xlsx', async o => { const wb = SH.newWorkbook(); wb.sheets[0].name = T('Événements'); wb.sheets[0].cells = SH.rowsToCells(eventRows(eventsModel(await detailOf(o?.fields), o, ro, pref, pick()))); save(await SH.toXlsx(wb), o.filename); done('.xlsx'); }),
            A().ics?.build && fmt('ics', T('📅 Ses anniversaires'), T('agenda (.ics)'), 'ics', async o => {
                const p = detail.person, keep = pick() ? new Set(eventsModel(detail, o, ro, pref, pick()).events.map(e => e.id)) : null;
                const list = (detail.events || []).filter(e => !Number(e.is_private) && (!keep || keep.has(num(e.id)))).map(e => A().ics.eventEntry(p, e, {yearly: true, alarm: false})).filter(x => x && !x.why);
                if (!list.length) throw new Error(T('Aucun événement avec un jour précis : rien à mettre dans un agenda.'));
                save(text(A().ics.build(list, {name: (await model(o)).name}), 'text/calendar;charset=utf-8'), o.filename); done('.ics');
            }),
            !ro && SH?.makeZip && fmt('zip', T('📦 Dossier complet'), T('fiche, médias, sources'), 'zip', async o => {
                const r = await dossierZip(await detailOf(o.fields), await model(o), {withMedia: o.checks.media !== false, privacy: o.fields.privacy || pref});
                save(r.blob, o.filename); A().toast?.(T('Dossier complet exporté : {n}.', {n: A().plural ? A().plural(r.count, 'fichier de média', 'fichiers de médias') : String(r.count)}) + (r.left.length ? ' ' + T('{n} laissé(s) de côté (voir LISEZ-MOI.txt).', {n: String(r.left.length)}) : ''), r.left.length ? '' : 'success');
            }),
        ].filter(Boolean);
        const m0 = buildModel(detail, {privacy: 'show'});
        const info = [ro ? T('Mode consultation : les proches vivants et les fiches confidentielles sont masqués.') : '', T('Les événements 🔒 confidentiels ne sont jamais exportés.'),
            m0.living || m0.private ? T('Cette personne est vivante ou sa fiche est confidentielle : pense à sa vie privée avant de partager le fichier.') : ''].filter(Boolean).join(' ');
        // ⚙ et 📤 : la privacy choisie dans la fenêtre vaut aussi pour l'envoi dans un outil
        content.get = async (p, {fields = {}} = {}) => {
            const m = buildModel(await detailOf(fields), {privacy: pv(fields), pick: pickIsDefault(p) ? null : p});
            return {title: m.name, html: bodyHtml(m), md: toMarkdown(m), rows: eventRows(m), medias: [...(m.photo ? [m.photo] : []), ...m.media].filter(x => x.type === 'image' && x.filename)};
        };
        return UI.openExportDialog({title: T('Fiche de {nm}', {nm: m0.name}), defaultName: m0.name, quality: false, info, value: G.localStorage ? (() => { try { return G.localStorage.getItem('lcnda-fiche-export-format') || 'docx'; } catch (_) { return 'docx'; } })() : 'docx', formats,
            onPick: id => { try { G.localStorage.setItem('lcnda-fiche-export-format', id); } catch (_) {} },
            fields: [...(ro ? [] : [{id: 'privacy', label: T('Proches vivants et fiches confidentielles'), value: pref, options: [['hide', T('Masqués (pour partager)')], ['show', T('Montrés (pour moi)')]], show: id => !['pdf', 'ics'].includes(id)}]),
                {id: 'scope', label: T('Dans le GEDCOM'), value: 'person', options: [['person', T('Cette personne seulement')], ['famille', T('Avec ses parents, conjoints et enfants')], ['ascendants', T('Avec ses ancêtres')], ['descendants', T('Avec ses descendants')]], show: id => id === 'ged'},
                {id: 'gver', label: T('Version'), value: '5.5.1', options: [['5.5.1', 'GEDCOM 5.5.1'], ['7', 'GEDCOM 7.0']], show: id => id === 'ged'}],
            checks: [{id: 'media', label: T('Avec les fichiers des médias (photos, actes…)'), checked: true, show: id => id === 'zip'}], content});
    }
    /** les événements pour un tableau ou un agenda : seulement les sortes et la période (les autres parties n'y ont pas de sens) */
    function eventsModel(detail, o, ro, pref, p) {
        const ev = p ? {on: {events: true}, ev: p.ev} : null;
        return buildModel(detail, {privacy: ro ? 'hide' : (o?.fields?.privacy || pref), pick: ev && !pickIsDefault(ev) ? ev : null});
    }
    /** ⚙ la description des parties de la fiche pour la fenêtre commune (le panneau « Choisir ce qu'on prend ») */
    function personContent(detail) {
        const tags = []; (detail?.events || []).filter(e => !num(e.is_private)).forEach(e => { const t = String(e.gedcom_tag || '?'); if (!tags.some(x => x[0] === t)) tags.push([t, String(e.type_label || e.title || t)]); });
        const DOC = ['pdf', 'html', 'md', 'docx', 'odt', 'rtf', 'txt', 'tex', 'json', 'epub', 'zip'];
        return {key: 'fiche-personne', parts: PARTS.map(([k, l, , extra]) => ({key: k, label: T(l), extra: !!extra, sub: k === 'family' ? FAMILY_SUB.map(([s, sl]) => ({key: s, label: T(sl)})) : null})),
            events: tags.length ? {tags} : null, media: true, asShown: () => asShownPick(detail?.person?.id), asShownLabel: T('Comme la fiche affichée'),
            scope: id => (DOC.includes(id) ? {parts: true, order: id !== 'json', events: true, media: ['pdf', 'html', 'epub', 'zip'].includes(id)}
                : id === 'ged' ? {parts: ['notes', 'sources', 'media'], order: false} : ['csv', 'xlsx', 'ics'].includes(id) ? {parts: false, events: true} : null),
            formats: false, rows: true, images: (detail?.media || []).some(x => String(x.media_type || 'image') === 'image' && x.filename), tools: true};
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

    /* ═════════════ La fenêtre d'export commune, en plus (UI.openExportDialog({…, content})) ═════════════
     * Toute fenêtre d'export qui donne `content` reçoit :
     *   - les formats d'un document (PDF, Imprimer, page web, Markdown, Word, LibreOffice, RTF, texte, LaTeX, JSON, ePub ; CSV et Excel s'il y a des lignes),
     *     sauf ceux qu'elle a déjà (les siens gardent la main) ; content.formats === false : seulement les siens ;
     *   - « ⚙ Choisir ce qu'on prend (facultatif) » : ses parties (cases, ordre ↑↓ ou glisser, Tout / Rien / ↺ Tout, retenu), et pour la fiche
     *     d'une personne les sortes d'événements, la période et les images ;
     *   - « 📤 Ou l'envoyer dans un outil de l'app » : des cartes (Traitement de texte, Présentation, Mise en page, Tableur, Livre de famille,
     *     Fiche thématique, Mon site, Studio d'animation, Montage, Panier, Tableau, et « Un autre outil… » : le menu « 📤 Envoyer vers… » commun).
     * content = {key, title?, parts: [{key, label, extra?, sub?: [{key, label}]}], events?: {tags: [[tag, libellé]]}, media?: bool,
     *            asShown?: () => {on, order}, scope?: formatId => {parts: true|false|[clés], order, events, media} | null,
     *            rows?: bool, privacy?: bool (ajoute « Vivants et fiches confidentielles »), tools?: true|false|[clés],
     *            get: async (choix, {format, fields}) => {title, html, md?, rows?, medias?, css?}} — choix : {on, order, ev, media}.
     * Le contenu respecte la vie privée : c'est `get` qui la fait, avec le choix « privacy » de la fenêtre (fields.privacy). */
    const DOC_IDS = ['pdf', 'print', 'html', 'md', 'docx', 'odt', 'rtf', 'txt', 'tex', 'json', 'epub', 'csv', 'xlsx'];
    const store = {get: k => { try { return JSON.parse(G.localStorage.getItem(k) || 'null'); } catch (_) { return null; } }, set: (k, v) => { try { if (v == null) G.localStorage.removeItem(k); else G.localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }};
    const fileBase = n => (A().safeExportFilename ? A().safeExportFilename(n, 'export') : String(n || 'export').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'export');
    const pageOf = (title, body, css = '') => `<!doctype html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${CSS}${css || ''}</style></head><body>\n${body}\n</body></html>\n`;
    const mdPlain = md => String(md || '').replace(/^#{1,6}\s+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/(^|[^\\])\*(.+?)\*/g, '$1$2').replace(/\\([\\`*_[\]#<>|])/g, '$1').replace(/\n{3,}/g, '\n\n').trim();

    /** les formats d'un document (ceux qui manquent à la fenêtre) */
    function docFormats(c, getC, title) {
        const TX = G.LCNDA_TEXT, SH = G.LCNDA_SHEET, UI = G.LCNDA_UI;
        const fmt = (id, label, hint, ext, run, more = {}) => ({id, label, hint, ext, quality: false, copy: false, run, ...more});
        const ok = f => A().toast?.(T('Exporté ({f}).', {f: f}), 'success');
        const printIt = async o => { const r = await getC(o, 'pdf'); const html = pageOf(r.title || title, r.html, r.css); if (UI?.openPrintDialog) return UI.openPrintDialog({title: r.title || title, icon: '📄', key: 'export-' + (c.key || 'doc'), html, photos: false, pdf: true}); const w = G.open('', '_blank'); w?.document.write(html); w?.document.close(); w?.print(); return null; };
        const md = async (o, f) => (await getC(o, f)).md;
        const rows = async (o, f) => { const r = await getC(o, f); if (!r.rows || r.rows.length < 1) throw new Error(T('Rien à mettre dans un tableau.')); return r.rows; };
        return [
            fmt('pdf', '📄 PDF', T('aperçu d’impression'), '', printIt, {goLabel: T('📄 Ouvrir l’aperçu (PDF)')}),
            fmt('print', T('🖨 Imprimer'), T('tout de suite'), '', printIt),
            fmt('html', T('🌐 Page web'), '.html', 'html', async o => { const r = await getC(o, 'html'); save(text(pageOf(r.title || title, r.html, r.css), 'text/html;charset=utf-8'), o.filename); ok('.html'); }),
            fmt('md', '📝 Markdown', '.md', 'md', async o => { save(text(await md(o, 'md'), 'text/markdown;charset=utf-8'), o.filename); ok('.md'); }),
            TX?.toDocx && fmt('docx', '📄 Word', '.docx', 'docx', async o => { save(await textFormat('toDocx', await md(o, 'docx')), o.filename); ok('.docx'); }),
            TX?.toOdt && fmt('odt', '📄 LibreOffice', '.odt', 'odt', async o => { save(await textFormat('toOdt', await md(o, 'odt')), o.filename); ok('.odt'); }),
            TX?.toRtf && fmt('rtf', '📄 RTF', '.rtf', 'rtf', async o => { save(await textFormat('toRtf', await md(o, 'rtf'), 'application/rtf'), o.filename); ok('.rtf'); }),
            fmt('txt', T('🗒 Texte simple'), '.txt', 'txt', async o => { const m = await md(o, 'txt'); save(TX?.toText ? await textFormat('toText', m, 'text/plain;charset=utf-8') : text(mdPlain(m), 'text/plain;charset=utf-8'), o.filename); ok('.txt'); }),
            fmt('tex', '🧾 LaTeX', '.tex', 'tex', async o => { const r = await getC(o, 'tex'); save(text(mdToLatex(r.md.replace(/^# .*\n+/, ''), r.title || title), 'application/x-tex;charset=utf-8'), o.filename); ok('.tex'); }),
            fmt('json', T('🧩 Données'), '.json', 'json', async o => { const r = await getC(o, 'json'); save(text(JSON.stringify(r.json || {format: 'lcnda-export', version: 1, kind: c.key || '', title: r.title || title, exported_at: new Date().toISOString(), parts: r.parts || null, text: r.md, rows: r.rows || undefined}, null, 2), 'application/json;charset=utf-8'), o.filename); ok('.json'); }),
            SH?.makeZip && fmt('epub', '📱 ePub', T('liseuse, téléphone'), 'epub', async o => { const r = await getC(o, 'epub'); save(await SH.makeZip(epubBook(r.title || title, toXhtml(r.html)), 'application/epub+zip'), o.filename); ok('.epub'); }),
            c.rows && fmt('csv', '📊 CSV', T('tableur'), 'csv', async o => { save(text(toCsv(await rows(o, 'csv')), 'text/csv;charset=utf-8'), o.filename); ok('.csv'); }),
            c.rows && SH?.toXlsx && fmt('xlsx', '📊 Excel', '.xlsx', 'xlsx', async o => { const wb = SH.newWorkbook(); wb.sheets[0].name = SH.cleanSheetName ? SH.cleanSheetName(title, []) : 'Feuille'; wb.sheets[0].cells = SH.rowsToCells(await rows(o, 'xlsx')); save(await SH.toXlsx(wb), o.filename); ok('.xlsx'); }),
        ].filter(Boolean);
    }

    /* 📤 les outils de l'app qui reçoivent le contenu (le registre « 📤 Envoyer vers… » commun, heritage-envoyer.js, et « 📍 Mettre dans… », heritage-connexions.js) */
    const EXT = () => G.LCNDA_EXT || {};
    const sendOk = key => !!(EXT().sendTargets || []).find(t => t.key === key)?.ready?.();
    const dropT = id => (EXT().dropTargets || []).find(t => t.id === id && (!t.enabled || t.enabled() !== false));
    const cxItems = r => [{kind: 'text', title: String(r.title || '').slice(0, 200), value: mdPlain(r.md).slice(0, 20000), origin: EXT().connexions?.screenOrigin?.() || null}];
    const viaDrop = id => async (r, {anchor}) => { const t = dropT(id); if (!t || !EXT().connexions?.deliver) throw new Error(T('Cet outil n’est pas chargé.')); return EXT().connexions.deliver(t, cxItems(r), {anchor}); };
    /** 📐 Mise en page : un nouveau livre (non enregistré) avec le texte, titres en chapitres */
    function toLayout(r) {
        const K = EXT().layoutKit; if (!K?.openEditor) throw new Error(T('La mise en page n’est pas chargée.'));
        const th = (K.THEMES || [])[0], doc = K.themeDoc(th, ''); doc.title = r.title; doc.pages = [];
        K.baseStyles?.({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 11}).forEach(s => { if (!doc.paraStyles.some(x => x.id === s.id)) doc.paraStyles.push(s); });
        const pg = {id: K.nid('p'), master: 'A', items: []}; doc.pages.push(pg);
        const paras = [];
        String(r.md || '').split('\n').forEach(l => {
            const h = /^(#{1,6})\s+(.*)$/.exec(l), li = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(l), t = mdPlain(h ? h[2] : li ? li[1] : l);
            if (!t.trim() || /^[|\s:-]+$/.test(l) && !/\w/.test(l)) return;
            paras.push({ps: h ? (h[1].length === 1 ? 'ps-chapter' : 'ps-head') : li ? 'ps-list' : 'ps-body', text: t.replace(/^\|\s*|\s*\|$/g, '').replace(/\s*\|\s*/g, ' · '), ...(li ? {lead: '•'} : {})});
        });
        K.flow(doc, paras, {first: pg});
        K.openEditor({id: 0, name: r.title, doc});
        A().toast?.(T('Posé dans un nouveau livre de la Mise en page : vérifie, puis enregistre-le.'));
    }
    /** 📒 une nouvelle fiche thématique : un bloc « Texte » par partie (son Markdown) ; ↶ Annuler la supprime */
    async function toTopicSheet(r) {
        const api = A().api; if (!api || !EXT().fiches) throw new Error(T('Les fiches thématiques ne sont pas chargées.'));
        const blocks = [], md = String(r.md || '').replace(/^# .*\n+/, '');
        let cur = {title: '', text: []};
        const push = () => { const t = cur.text.join('\n').trim(); if (t || cur.title) blocks.push({id: 'b' + Math.random().toString(36).slice(2, 9), type: 'text', title: cur.title, width: '12', text: t}); };
        md.split('\n').forEach(l => { const h = /^##\s+(.*)$/.exec(l); if (h) { push(); cur = {title: mdPlain(h[1]), text: []}; } else cur.text.push(l); });
        push();
        const res = await api('save_topic_sheet', {}, {method: 'POST', body: {title: String(r.title || T('Nouvelle fiche')).slice(0, 200), subtitle: '', icon: '📒', color: '', blocks}});
        const id = Number(res?.result?.id || res?.id); if (!id) throw new Error(T('La fiche n’a pas pu être créée.'));
        const S = A().state || {}; S.ficheId = id; A().setModule?.('fiches');
        A().undoToast?.(T('📒 Fiche thématique « {nm} » créée.', {nm: r.title}), {undo: async () => { await api('delete_topic_sheet', {}, {method: 'POST', body: {id}}); if (S.ficheId === id) { S.ficheId = 0; A().setModule?.('fiches'); } }});
    }
    const TOOLS = [
        {key: 'textdoc', icon: '📝', label: 'Traitement de texte', hint: 'en texte riche', ready: () => sendOk('textdoc'), run: r => EXT().sendTo('text', {html: r.html, name: r.title}, {to: 'textdoc', title: r.title})},
        {key: 'keynote', icon: '🎞️', get label() { return T('Présentation', {ctx: 'forme'}); }, hint: 'des diapositives', ready: () => sendOk('keynote'), run: r => EXT().sendTo('text', {html: r.html, name: r.title}, {to: 'keynote', title: r.title})},
        {key: 'layout', icon: '📐', label: 'Mise en page', hint: 'un nouveau livre', ready: () => !!EXT().layoutKit?.openEditor, run: r => toLayout(r)},
        {key: 'sheet', icon: '🧾', label: 'Tableur', hint: 'les lignes', needs: 'rows', ready: () => sendOk('sheet'), run: r => EXT().sendTo('rows', {rows: r.rows.map(x => x.map(v => (typeof v === 'string' && /^\s*[=+\-@]/.test(v) ? "'" + v : v))), name: r.title}, {to: 'sheet', title: r.title})},
        {key: 'book', icon: '📖', label: 'Livre de famille', hint: 'à la fin du livre', ready: () => !!dropT('book') && !!EXT().connexions?.deliver, run: viaDrop('book')},
        {key: 'fiche', icon: '📒', label: 'Fiche thématique', hint: 'une nouvelle fiche', ready: () => !!EXT().fiches && !!A().api, run: r => toTopicSheet(r)},
        {key: 'site', icon: '🌐', label: 'Mon site web', hint: 'une page', ready: () => sendOk('site'), run: (r, {anchor}) => EXT().sendTo('text', {html: r.html, name: r.title}, {to: 'site', title: r.title, anchor})},
        {key: 'anim', icon: '🎞', label: 'Studio d’animation', hint: 'avec sa photo', needs: 'image', ready: () => sendOk('anim-new'), run: r => EXT().sendTo('image', {media: r.medias[0]}, {to: 'anim-new', title: r.title})},
        {key: 'montage', icon: '🎬', label: 'Montage vidéo', hint: 'ses images', needs: 'image', ready: () => sendOk('montage-new'), run: r => EXT().sendTo('images', {medias: r.medias}, {to: 'montage-new', title: r.title})},
        {key: 'basket', icon: '🧺', label: 'Panier', hint: 'pour plus tard', ready: () => !!dropT('basket') && !!EXT().connexions?.deliver, run: viaDrop('basket')},
        {key: 'board', icon: '🧩', get label() { return T('Tableau', {ctx: 'enquete'}); }, hint: 'posé sur un tableau', ready: () => !!dropT('board') && !!EXT().connexions?.deliver, run: viaDrop('board')},
        {key: 'other', icon: '📤', label: 'Un autre outil…', hint: 'Envoyer vers…', ready: () => !!EXT().sendTo, run: (r, {anchor}) => EXT().sendTo('text', {html: r.html, name: r.title}, {anchor, title: r.title, exclude: ['textdoc', 'keynote', 'site']})},
    ];

    /** 🖼 les formats d'une image (content.image(mime, choix) → Blob) : PNG, JPG, WebP, et PDF par l'aperçu d'impression */
    function imageFormats(c, title) {
        const UI = G.LCNDA_UI;
        const img = (mime, ext) => async o => { const b = await c.image(mime, o); if (!b) throw new Error(T('Rien à exporter.')); save(b, o.filename); A().toast?.(T('Exporté ({f}).', {f: '.' + ext}), 'success'); };
        const dataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
        return [{id: 'png', label: '🖼 PNG', hint: T('net, transparent'), ext: 'png', run: img('image/png', 'png')}, {id: 'jpg', label: '📷 JPG', hint: T('léger'), ext: 'jpg', run: img('image/jpeg', 'jpg')},
            {id: 'webp', label: '🌅 WebP', hint: T('léger, moderne'), ext: 'webp', run: img('image/webp', 'webp')},
            {id: 'pdf', label: '📄 PDF', hint: T('aperçu d’impression'), ext: '', quality: false, copy: false, goLabel: T('📄 Ouvrir l’aperçu (PDF)'), run: async o => {
                const u = await dataUrl(await c.image('image/png', o)), html = pageOf(title, `<h1>${esc(title)}</h1><p><img src="${u}" alt="${esc(title)}" style="max-width:100%"></p>`);
                if (UI?.openPrintDialog) return UI.openPrintDialog({title, icon: '🖼', key: 'export-image', html, photos: false, pdf: true}); const w = G.open('', '_blank'); w?.document.write(html); w?.document.close(); return null; }}];
    }
    /** ⚙ le choix de départ : tout ce qu'on prend d'habitude, dans l'ordre */
    const defaultPick = c => ({on: {}, order: (c.parts || []).map(p => p.key), ev: {tags: null, from: null, to: null}, media: {images: 'auto', size: 'm'}});
    /** une partie cochée ? (les parties « en plus » : seulement si on les coche) */
    const isOn = (c, st, k) => { const v = st.on[k]; if (v !== undefined) return v; const top = (c.parts || []).find(p => p.key === k); return !(top && top.extra); };
    const isDefaultFor = (c, st) => {
        if (st.ev.tags || st.ev.from != null || st.ev.to != null || st.media.images !== 'auto' || st.media.size !== 'm') return false;
        if (Object.entries(st.on).some(([k, v]) => { const top = (c.parts || []).find(p => p.key === k); return v !== (k.includes('.') ? true : !(top && top.extra)); })) return false;
        return st.order.join() === (c.parts || []).map(p => p.key).join();
    };
    /** le choix passé à content.get : {on, order, ev, media, keys: [parties prises, dans l'ordre], isDefault} */
    const pickOf = (c, st) => {
        const on = {}; (c.parts || []).forEach(p => { on[p.key] = isOn(c, st, p.key); (p.sub || []).forEach(s => { on[`${p.key}.${s.key}`] = isOn(c, st, `${p.key}.${s.key}`); }); });
        return {on, order: [...st.order], ev: {...st.ev}, media: {...st.media}, keys: st.order.filter(k => on[k]), isDefault: isDefaultFor(c, st)};
    };

    function augment(o) {
        const c = o?.content; if (!c || !G.document) return o;
        // 🖼 une image (content.image(mime, choix) → Blob) : sans get, c'est elle qu'on envoie
        if (typeof c.get !== 'function' && typeof c.image === 'function') c.get = async (sel, {format} = {}) => ({title: c.title || o.title, payload: {blob: await c.image(c.sendMime || 'image/png', {format, quality: null})}});
        if (typeof c.get !== 'function') return o;
        const ro = kiosk(), title = c.title || o.title || 'Export';
        const memKey = c.key ? 'lcnda-export-choix-' + c.key : '';
        const st = defaultPick(c);
        const saved = memKey ? store.get(memKey) : null;
        if (saved && typeof saved === 'object') { // le dernier choix utilisé (les parties qui n'existent plus sont oubliées)
            const keys = (c.parts || []).map(p => p.key);
            Object.entries(saved.on || {}).forEach(([k, v]) => { if (keys.includes(k.split('.')[0])) st.on[k] = !!v; });
            if (Array.isArray(saved.order)) st.order = [...saved.order.filter(k => keys.includes(k)), ...keys.filter(k => !saved.order.includes(k))];
            if (saved.ev) st.ev = {tags: Array.isArray(saved.ev.tags) ? saved.ev.tags.filter(t => (c.events?.tags || []).some(x => x[0] === t)) : null, from: saved.ev.from ?? null, to: saved.ev.to ?? null};
            if (saved.media) st.media = {images: ['auto', 'yes', 'no'].includes(saved.media.images) ? saved.media.images : 'auto', size: ['s', 'm', 'l'].includes(saved.media.size) ? saved.media.size : 'm'};
        }
        let dlg = null, curFmt = '';
        const fields = () => Object.fromEntries([...(dlg?.querySelectorAll('[data-ui-fsel]') || [])].map(s => [s.dataset.uiFsel, s.value]));
        const remember = () => { if (memKey) store.set(memKey, isDefaultFor(c, st) ? null : {on: st.on, order: st.order, ev: st.ev, media: st.media}); };
        c.current = () => pickOf(c, st);
        const getC = async (opts, format) => {
            const r = {...(await c.get(pickOf(c, st), {format, fields: opts?.fields || fields()}) || {})};
            r.title = r.title || title; r.html = r.html || ''; if (r.md == null) r.md = htmlToMd(r.html);
            return r;
        };
        // les formats : ceux de la fenêtre gardent la main ; les autres formats d'un document s'ajoutent (dans l'ordre commun)
        const own = (o.formats || []).filter(Boolean);
        let formats = own;
        if (c.formats !== false && (!['image', 'images', 'video', 'audio', 'svg'].includes(c.kind) || c.docs)) { // une image, un son… : pas les formats d'un document (sauf content.docs)
            const std = docFormats(c, getC, title).filter(f => !(c.skip || []).includes(f.id)), have = new Map(own.map(f => [f.id, f])); // skip : un format que la fenêtre a déjà sous un autre nom
            formats = c.ownFirst ? [...own, ...std.filter(f => !have.has(f.id))] // une liste : ses formats d'abord (CSV, tableur, Excel), puis ceux d'un document
                : [...DOC_IDS.map(id => have.get(id) || std.find(f => f.id === id)).filter(Boolean), ...own.filter(f => !DOC_IDS.includes(f.id))];
            if (c.privacy && !ro && !(o.fields || []).some(f => f.id === 'privacy')) {
                let pref = 'hide'; try { pref = JSON.parse(G.localStorage.getItem('genealogie-export-privacy') || '{}').enabled === false ? 'show' : 'hide'; } catch (_) {}
                o = {...o, fields: [{id: 'privacy', label: T('Proches vivants et fiches confidentielles'), value: pref, options: [['hide', T('Masqués (pour partager)')], ['show', T('Montrés (pour moi)')]], show: id => !['png', 'jpg', 'svg'].includes(id)}, ...(o.fields || [])]};
            }
        }
        const MEDIA = ['image', 'images', 'video', 'audio', 'svg'].includes(c.kind) ? c.kind : '';
        if (typeof c.image === 'function') { const have = new Set(formats.map(f => f.id)); formats = [...formats, ...imageFormats(c, title).filter(f => !have.has(f.id))]; } // 🖼 PNG, JPG, WebP, PDF : ceux qui manquent
        formats = formats.map(f => ({...f, run: async opts => { remember(); return f.run(opts); }}));
        const scopeOf = id => { if (c.scope) return c.scope(id); return DOC_IDS.includes(id) ? {parts: true, order: !['json', 'csv', 'xlsx'].includes(id), events: true, media: true} : null; };

        /* ⚙ le repli « Choisir ce qu'on prend » */
        const partsHtml = () => st.order.map(k => (c.parts || []).find(p => p.key === k)).filter(Boolean).map(p => `<li class="ui-xp-part${p.extra ? ' is-extra' : ''}" data-xp-key="${esc(p.key)}">
            <label class="checkbox-line"><input type="checkbox" data-xp-on="${esc(p.key)}"${isOn(c, st, p.key) ? ' checked' : ''}> <span>${esc(p.label)}</span>${p.extra ? ` <small class="ui-xp-tag">${esc(T('en plus'))}</small>` : ''}</label>
            <span class="ui-xp-move" data-xp-move><button type="button" class="icon-button small" data-xp-up aria-label="${esc(T('Monter « {x} »', {x: p.label}))}" title="${esc(T('Monter'))}">↑</button><button type="button" class="icon-button small" data-xp-down aria-label="${esc(T('Descendre « {x} »', {x: p.label}))}" title="${esc(T('Descendre'))}">↓</button></span>
            ${p.sub ? `<div class="ui-xp-sub">${p.sub.map(s => `<label class="checkbox-line"><input type="checkbox" data-xp-on="${esc(p.key)}.${esc(s.key)}"${isOn(c, st, `${p.key}.${s.key}`) ? ' checked' : ''}> ${esc(s.label)}</label>`).join('')}</div>` : ''}</li>`).join('');
        const evHtml = () => (c.events ? `<fieldset class="ui-xp-set" data-xp-ev><legend>${esc(T('Les événements : sortes et période'))}</legend>
            <div class="ui-xp-tags">${c.events.tags.map(([t, l]) => `<label class="checkbox-line"><input type="checkbox" data-xp-tag="${esc(t)}"${!st.ev.tags || st.ev.tags.includes(t) ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div>
            <div class="ui-xp-years"><label>${esc(T('De l’année'))} <input type="number" inputmode="numeric" min="0" max="3000" data-xp-from value="${st.ev.from ?? ''}" placeholder="1700"></label><label>${esc(T('à l’année'))} <input type="number" inputmode="numeric" min="0" max="3000" data-xp-to value="${st.ev.to ?? ''}" placeholder="${new Date().getFullYear()}"></label></div></fieldset>` : '');
        const mediaHtml = () => (c.media ? `<fieldset class="ui-xp-set" data-xp-media><legend>${esc(T('Les médias'))}</legend><div class="ui-xp-years">
            <label>${esc(T('Les images'))} <select data-xp-img><option value="auto"${st.media.images === 'auto' ? ' selected' : ''}>${esc(T('Comme d’habitude'))}</option><option value="yes"${st.media.images === 'yes' ? ' selected' : ''}>${esc(T('Avec les images'))}</option><option value="no"${st.media.images === 'no' ? ' selected' : ''}>${esc(T('Sans les images'))}</option></select></label>
            <label>${esc(T('Taille'))} <select data-xp-size><option value="s"${st.media.size === 's' ? ' selected' : ''}>${esc(T('Petites'))}</option><option value="m"${st.media.size === 'm' ? ' selected' : ''}>${esc(T('Moyennes'))}</option><option value="l"${st.media.size === 'l' ? ' selected' : ''}>${esc(T('Grandes'))}</option></select></label></div></fieldset>` : '');
        const summary = () => { const p = pickOf(c, st); return p.isDefault ? T('tout, comme d’habitude') : T('{n} sur {all}', {n: String(p.keys.length), all: String((c.parts || []).length)}); };
        function paint() {
            const box = dlg.querySelector('[data-ui-xp]'); if (!box) return;
            box.querySelector('[data-xp-list]').innerHTML = partsHtml();
            const ev = box.querySelector('[data-xp-evbox]'); if (ev) ev.innerHTML = evHtml();
            const md = box.querySelector('[data-xp-mediabox]'); if (md) md.innerHTML = mediaHtml();
            box.querySelector('[data-xp-sum]').textContent = summary();
            scopeUi();
        }
        function scopeUi() {
            const box = dlg?.querySelector('[data-ui-xp]'); if (!box) return;
            const s = scopeOf(curFmt) || {};
            const partsOk = s.parts !== false && s.parts != null && (c.parts || []).length;
            const any = partsOk || (s.events && c.events) || (s.media && c.media);
            box.hidden = !any;
            box.querySelectorAll('[data-xp-key]').forEach(li => { li.hidden = !partsOk || (Array.isArray(s.parts) && !s.parts.includes(li.dataset.xpKey)); });
            box.querySelectorAll('[data-xp-move] button').forEach(x => { x.disabled = !s.order; }); // ⠿ ↑ ↓ (la poignée et Alt+↑↓ : heritage-dnd.js) : seulement si le format garde un ordre
            box.querySelector('[data-xp-list]').classList.toggle('is-fixed', !s.order);
            box.querySelector('[data-xp-list]').hidden = !partsOk;
            box.querySelectorAll('[data-xp-quick] [data-xp-all], [data-xp-quick] [data-xp-none], [data-xp-quick] [data-xp-shown]').forEach(b => { b.hidden = !partsOk; });
            const ev = box.querySelector('[data-xp-ev]'); if (ev) ev.hidden = !s.events;
            const md = box.querySelector('[data-xp-media]'); if (md) md.hidden = !s.media;
        }
        const move = (k, d) => { // la ligne change de place sans être redessinée : le focus (clavier) reste dessus
            const i = st.order.indexOf(k), j = i + d; if (i < 0 || j < 0 || j >= st.order.length) return; st.order.splice(i, 1); st.order.splice(j, 0, k);
            const li = dlg.querySelector(`[data-xp-key="${G.CSS?.escape ? G.CSS.escape(k) : k}"]`), sib = li && (d < 0 ? li.previousElementSibling : li.nextElementSibling);
            if (sib) { if (d < 0) sib.before(li); else sib.after(li); } else paint();
            dlg.querySelector('[data-xp-sum]').textContent = summary(); };
        function mount() {
            const anchor = dlg.querySelector('[data-ui-namerow]'); if (!anchor) return;
            const box = G.document.createElement('details'); box.className = 'ui-xp'; box.dataset.uiXp = '';
            box.innerHTML = `<summary>${esc(T('⚙ Choisir ce qu’on prend'))} <small>${esc(T('(facultatif)'))}</small> <span class="ui-xp-sum" data-xp-sum></span></summary>
                <div class="ui-xp-body"><div class="ui-xp-quick" data-xp-quick role="group" aria-label="${esc(T('Raccourcis'))}"><button type="button" class="button small secondary" data-xp-all>${esc(T('Tout'))}</button><button type="button" class="button small secondary" data-xp-none>${esc(T('Rien'))}</button>${c.asShown ? `<button type="button" class="button small secondary" data-xp-shown>${esc(c.asShownLabel || T('Comme l’écran affiché'))}</button>` : ''}<button type="button" class="button small secondary" data-xp-reset title="${esc(T('Revenir au départ : tout, comme d’habitude'))}">${esc(T('↺ Tout'))}</button></div>
                <ol class="ui-xp-list" data-xp-list aria-label="${esc(T('Les parties, dans l’ordre'))}"></ol><div data-xp-evbox></div><div data-xp-mediabox></div>
                <small class="ui-xp-note">${esc(T('Les règles de vie privée passent avant : ce qui est masqué le reste.'))}</small></div>`;
            anchor.before(box);
            const syncFromInputs = () => {
                box.querySelectorAll('[data-xp-on]').forEach(i => { st.on[i.dataset.xpOn] = i.checked; });
                if (c.events) { const all = [...box.querySelectorAll('[data-xp-tag]')], onT = all.filter(i => i.checked).map(i => i.dataset.xpTag); st.ev.tags = onT.length === all.length ? null : onT;
                    const y = s => { const v = String(box.querySelector(s)?.value || '').trim(); return /^\d{1,4}$/.test(v) ? Number(v) : null; }; st.ev.from = y('[data-xp-from]'); st.ev.to = y('[data-xp-to]'); }
                if (c.media) { st.media.images = box.querySelector('[data-xp-img]')?.value || 'auto'; st.media.size = box.querySelector('[data-xp-size]')?.value || 'm'; }
                box.querySelector('[data-xp-sum]').textContent = summary();
            };
            box.addEventListener('change', syncFromInputs);
            box.addEventListener('input', e => { if (e.target.matches('[data-xp-from], [data-xp-to]')) syncFromInputs(); });
            box.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b) return;
                const li = b.closest('[data-xp-key]');
                if (b.matches('[data-xp-up]')) return move(li.dataset.xpKey, -1);
                if (b.matches('[data-xp-down]')) return move(li.dataset.xpKey, 1);
                const allKeys = (c.parts || []).flatMap(p => [p.key, ...(p.sub || []).map(s => `${p.key}.${s.key}`)]);
                if (b.matches('[data-xp-all]')) allKeys.forEach(k => { st.on[k] = true; });
                else if (b.matches('[data-xp-none]')) allKeys.forEach(k => { st.on[k] = false; });
                else if (b.matches('[data-xp-shown]')) { const s = c.asShown?.(); if (!s) return; Object.assign(st, {on: {...s.on}, order: [...s.order, ...st.order.filter(k => !s.order.includes(k))]}); }
                else if (b.matches('[data-xp-reset]')) { Object.assign(st, defaultPick(c)); if (memKey) store.set(memKey, null); }
                else return;
                paint();
            });
            // ⠿ glisser une partie, ou Alt+↑ / Alt+↓ : la poignée commune de l'app (heritage-dnd.js) presse ces flèches ↑ ↓

            /* 📤 les cartes des outils */
            // une image, un son, une vidéo, un dessin : les destinations du registre « 📤 Envoyer vers… » qui savent les recevoir (sans l'outil d'où l'on vient)
            const want = c.tools === false ? [] : MEDIA ? (EXT().sendTargetsFor?.(MEDIA, c.exclude || []) || []).map(t => ({key: 'r-' + t.key, icon: t.icon, label: t.label, hint: t.group || '', ready: () => true,
                run: r => { if (!r.payload) throw new Error(T('Rien à envoyer.')); return EXT().sendTo(MEDIA, r.payload, {to: t.key, title: r.title}); }}))
                : (Array.isArray(c.tools) ? TOOLS.filter(t => c.tools.includes(t.key)) : TOOLS).filter(t => (t.needs !== 'rows' || c.rows) && (t.needs !== 'image' || c.images));
            if (!ro && want.length) {
                const send = G.document.createElement('div'); send.className = 'ui-xp-send'; send.dataset.uiXpsend = '';
                const tools = want.filter(t => { try { return t.ready(); } catch (_) { return false; } });
                send.innerHTML = `<span class="ui-export-lab">${esc(T('📤 Ou l’envoyer dans un outil de l’app'))}</span><div class="ui-xp-cards" role="list">${tools.map(t => `<button type="button" role="listitem" class="ui-xp-card" data-xp-tool="${t.key}"><span class="ui-xp-ico" aria-hidden="true">${t.icon}</span><b>${esc(T(t.label))}</b><small>${esc(T(t.hint))}</small></button>`).join('')}</div>`;
                if (tools.length) (dlg.querySelector('[data-ui-err]') || anchor).before(send);
                send.addEventListener('click', async e => {
                    const b = e.target.closest('[data-xp-tool]'); if (!b || b.disabled) return;
                    const t = want.find(x => x.key === b.dataset.xpTool); if (!t) return; b.disabled = true; b.classList.add('is-busy');
                    try {
                        const r = await getC({fields: fields()}, 'send:' + t.key);
                        if (t.needs === 'rows' && !(r.rows || []).length) throw new Error(T('Rien à mettre dans un tableau.'));
                        if (t.needs === 'image' && !(r.medias || []).length) throw new Error(T('Aucune image à envoyer.'));
                        remember();
                        const anchorEl = G.document.body; dlg.close();
                        await t.run(r, {anchor: anchorEl});
                    } catch (x) { A().toast?.(x?.message || String(x), 'error'); b.disabled = false; b.classList.remove('is-busy'); }
                });
            }
            paint();
        }
        const onPick0 = o.onPick;
        return {...o, formats, onPick: (id, d) => { curFmt = id; if (!dlg && d) { dlg = d; mount(); } else scopeUi(); return onPick0?.(id, d); }};
    }

    /** la fenêtre commune pour un contenu quelconque : XP.open({title, defaultName, info, content, formats?: [en plus], fields?, checks?}) */
    function open(o = {}) {
        const UI = G.LCNDA_UI; if (!UI?.openExportDialog) return null;
        return UI.openExportDialog({quality: false, defaultName: o.title, ...o, formats: o.formats || []});
    }

    const exportPlus = {augment, open, docFormats, htmlToMd, mdToLatex, toXhtml, epubBook, pageOf, TOOLS};
    return {buildModel, probablyLiving, toMarkdown, toHtml, toLatex, toJson, eventRows, toCsv, csvCell, epubFiles, zipName, gedcomUrl, dossierZip, openDialog, openMenu,
        PARTS, partOn, pickIsDefault, asShownPick, personContent, htmlToMd, mdToLatex, toXhtml, epubBook, exportPlus};
});
