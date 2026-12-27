/**
 * ✨ Trésors — papiers et outils (lot 6) :
 *  - 🛂 Les passeports intérieurs (Garder la mémoire) : le passeport qu'il fallait pour voyager en France (1792-1860 environ), avec son
 *    signalement (taille, cheveux, yeux, nez, menton, teint, signes particuliers…) ; un portrait-robot dessiné d'après le signalement ;
 *    un bloc sur la fiche ; l'import d'un relevé (XML, tableur XML ou CSV — par exemple les passeports intérieurs de Saint-Brieuc
 *    1830-1839, Archives municipales, data.gouv.fr, licence CC BY-SA) et le rapprochement avec les fiches de l'arbre.
 *  - 👵 Grand-parent raconte (Outils) : un récit (dicté ou collé) ; l'application y repère naissances, mariages, décès, métiers,
 *    domiciles, les compare à l'arbre (« le récit dit 1878, l'arbre 1877 ») et propose d'ajouter ce qui manque, après accord.
 *  - ⚠️ La cohérence en direct (dans la fenêtre d'un événement) : en plus des vérifications de dates déjà faites par l'application,
 *    les frères et sœurs nés à moins de neuf mois d'écart, le mariage après la mort du conjoint, un lieu à plus de 300 km la même année.
 *  - 🔗 Le partage temporaire d'une branche (Outils) : un fichier HTML autonome (sans les vivants), protégé par un mot de passe
 *    (chiffrement AES) et qui refuse de s'ouvrir après la date choisie.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    const A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const T0 = () => ext.tresors?.T || {lang: () => window.LCNDA_I18N?.lang || 'fr'};
    const gx = (p, m, f, v) => i18n(p?.gender === 'female' ? f : m, v); // 🌐 une phrase par sexe
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

    /* ── 🛂 Les passeports intérieurs ── */
    const SIG = [['age', 'Âge'], ['taille', SENS('Taille', 'height')], ['cheveux', 'Cheveux'], ['sourcils', 'Sourcils'], ['front', 'Front'], ['yeux', 'Yeux'], ['nez', 'Nez'], ['bouche', 'Bouche'], ['barbe', 'Barbe'], ['menton', 'Menton'], ['visage', 'Visage'], ['teint', 'Teint'], ['signes', 'Signes particuliers']];
    /** la sorte : le passeport intérieur (voyager en France, avant 1860) ou le passeport pour l'étranger ; un passeport sans sorte est intérieur */
    const SORTES = [['interieur', 'Passeport intérieur', 'pour voyager d’un département à l’autre'], ['etranger', 'Passeport', 'pour aller à l’étranger']];
    const sorteOf = d => (d?.sorte === 'etranger' ? 'etranger' : 'interieur');
    const sorteLabel = d => i18n(SORTES.find(x => x[0] === sorteOf(d))[1]);
    const PAPER = [['date', 'Date de délivrance'], ['commune', 'Délivré à'], ['destination', 'Destination'], ['motif', 'Motif du voyage'], ['profession', 'Profession'], ['domicile', 'Domicile'], ['naissance', 'Lieu de naissance'], ['cote', 'Source, cote']];
    /** la taille en centimètres : « 1 m 65 », « 1,65 », « 1 mètre 650 millimètres », « 5 pieds 2 pouces » */
    function heightCm(s) {
        const t = fold(s).replace(',', '.'); let m;
        if ((m = t.match(/(\d)\s*pieds?\s*(\d{1,2})?\s*(?:pouces?)?\s*(\d{1,2})?/))) return Math.round(Number(m[1]) * 32.48 + Number(m[2] || 0) * 2.707 + Number(m[3] || 0) * 0.2256);
        if ((m = t.match(/(\d)\s*(?:m|metres?|mètres?)\.?\s*(\d{1,3})/))) { const r = m[2]; return Math.round(Number(m[1]) * 100 + (r.length === 3 ? Number(r) / 10 : r.length === 1 ? Number(r) * 10 : Number(r))); }
        if ((m = t.match(/\b(1[.]\d{1,2})\b/))) return Math.round(Number(m[1]) * 100);
        if ((m = t.match(/\b(1[3-9]\d)\b/))) return Number(m[1]);
        return null;
    }
    const pickCol = (t, map, def) => { for (const [re, v] of map) if (re.test(t)) return v; return def; };
    /** le portrait-robot d'après le signalement (un dessin, pas une ressemblance) */
    function robotSvg(d = {}) {
        const f = k => fold(d[k]);
        const hair = pickCol(f('cheveux'), [[/blanc/, '#e8e8e8'], [/gris/, '#9a9a9a'], [/roux|rouge/, '#b5532a'], [/blond/, '#d9b65c'], [/chatain clair/, '#8a6239'], [/chatain/, '#6b4626'], [/brun/, '#3f2a1a'], [/noir/, '#1a1a1a']], '#5a3d25');
        const brow = d.sourcils ? pickCol(f('sourcils'), [[/blanc/, '#d0d0d0'], [/gris/, '#888'], [/roux/, '#a0471f'], [/blond/, '#c9a650'], [/chatain/, '#5c3b20'], [/brun|noir/, '#1f150d']], hair) : hair;
        const eye = pickCol(f('yeux'), [[/bleu/, '#4a7fc0'], [/gris/, '#8a96a0'], [/vert/, '#5f8a4f'], [/roux|fauve/, '#8a5a2b'], [/brun|marron|chatain/, '#5a3a20'], [/noir/, '#1d1410']], '#6a5040');
        const skin = pickCol(f('teint'), [[/pale|blanc/, '#f6e2d2'], [/colore|rouge/, '#eab69c'], [/brun|basane|bistre/, '#c8946c'], [/clair/, '#f2d6c0']], '#ecc7ac');
        const vis = f('visage'), rx = /rond|plein/.test(vis) ? 62 : /long|maigre/.test(vis) ? 48 : /carre/.test(vis) ? 58 : 54, ry = /long/.test(vis) ? 80 : /rond/.test(vis) ? 66 : 72;
        const chin = f('menton'), chinPath = /pointu/.test(chin) ? `M${100 - rx * 0.5} 160 Q100 ${110 + ry + 12} ${100 + rx * 0.5} 160` : /carre/.test(chin) ? `M${100 - rx * 0.7} 150 L${100 - rx * 0.45} ${100 + ry} L${100 + rx * 0.45} ${100 + ry} L${100 + rx * 0.7} 150` : '';
        const nose = f('nez'), nosePath = /aquilin|busque/.test(nose) ? 'M100 92 Q110 112 104 124 Q100 128 95 125' : /retrousse/.test(nose) ? 'M99 96 Q102 116 108 120 Q101 126 94 122' : /gros|epate|large/.test(nose) ? 'M100 94 L101 116 Q112 124 100 128 Q88 124 99 116' : /long/.test(nose) ? 'M100 90 L102 128 Q100 132 95 129' : 'M100 96 L101 118 Q100 124 95 121';
        const mouth = f('bouche'), mw = /grande/.test(mouth) ? 22 : /petite/.test(mouth) ? 11 : 16;
        const beard = f('barbe'), hasBeard = beard && !/(^|\s)(sans|naissante|nulle|rase|imberbe|-)/.test(beard) && beard !== 'non', beardCol = hasBeard ? pickCol(beard, [[/blanc/, '#e0e0e0'], [/gris/, '#999'], [/roux/, '#a0471f'], [/blond/, '#c9a650'], [/chatain/, '#5c3b20'], [/brun|noir/, '#22170e']], hair) : null;
        const front = f('front'), top = /haut|decouvert|degarni/.test(front) ? 46 : /bas/.test(front) ? 60 : 52;
        const marks = f('signes'), scar = /cicatrice|balafre/.test(marks), mole = /grain|tache|verrue|signe/.test(marks), pox = /variol|petite verole|grele/.test(marks);
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 230" class="h-tr-robot"><rect width="200" height="230" fill="#f4ecd8"/>
            <path d="M${100 - rx - 6} 120 Q${100 - rx - 10} ${top - 30} 100 ${top - 34} Q${100 + rx + 10} ${top - 30} ${100 + rx + 6} 120 L${100 + rx} 96 Q100 ${top - 4} ${100 - rx} 96Z" fill="${hair}"/>
            <ellipse cx="100" cy="112" rx="${rx}" ry="${ry}" fill="${skin}" stroke="#7a5a40" stroke-width="1.2"/>${chinPath ? `<path d="${chinPath}" fill="none" stroke="#7a5a40" stroke-width="1.2"/>` : ''}
            <path d="M${100 - rx + 4} ${top + 18} Q100 ${top - 8} ${100 + rx - 4} ${top + 18} L${100 + rx + 2} ${top - 4} Q100 ${top - 36} ${100 - rx - 2} ${top - 4}Z" fill="${hair}"/>
            <path d="M74 86 q10 -6 20 0 M106 86 q10 -6 20 0" stroke="${brow}" stroke-width="4" fill="none" stroke-linecap="round"/>
            ${[84, 116].map(x => `<ellipse cx="${x}" cy="98" rx="9" ry="5.5" fill="#fff"/><circle cx="${x}" cy="98" r="3.8" fill="${eye}"/><circle cx="${x}" cy="98" r="1.5" fill="#111"/>`).join('')}
            <path d="${nosePath}" fill="none" stroke="#7a5a40" stroke-width="1.6" stroke-linecap="round"/>
            ${hasBeard ? `<path d="M${100 - rx + 2} 120 Q${100 - rx + 6} ${100 + ry + 18} 100 ${100 + ry + 22} Q${100 + rx - 6} ${100 + ry + 18} ${100 + rx - 2} 120 Q${100 + rx - 14} 150 ${100 + mw + 8} 136 Q100 132 ${100 - mw - 8} 136 Q${100 - rx + 14} 150 ${100 - rx + 2} 120Z" fill="${beardCol}" opacity=".92"/>` : ''}
            <path d="M${100 - mw} 142 Q100 ${148 + mw / 6} ${100 + mw} 142" fill="none" stroke="#9a4a3a" stroke-width="2.4" stroke-linecap="round"/>
            ${scar ? '<path d="M120 112 l14 14" stroke="#8a3a2a" stroke-width="2"/>' : ''}${mole ? '<circle cx="78" cy="128" r="2.6" fill="#4a2a1a"/>' : ''}${pox ? [[80, 116], [118, 124], [90, 132], [112, 108], [76, 106]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#b88870"/>`).join('') : ''}</svg>`;
    }
    const passportFields = (T, d = {}) => `<div class="form-grid"><label class="span-2">${i18n('Sorte')}<select name="sorte">${SORTES.map(([k, l, h]) => `<option value="${k}" ${sorteOf(d) === k ? 'selected' : ''}>${T.esc(i18n(l))} — ${T.esc(i18n(h))}</option>`).join('')}</select></label>${PAPER.map(([k, l]) => `<label${k === 'cote' ? ' class="span-2"' : ''}>${T.esc(i18n(l))}<input name="${k}" maxlength="200" value="${T.esc(d[k] || '')}"></label>`).join('')}
        <h4 class="span-2" style="margin:8px 0 0">${i18n('Le signalement')}</h4>${SIG.map(([k, l]) => `<label${k === 'signes' ? ' class="span-2"' : ''}>${T.esc(i18n(l))}<input name="${k}" maxlength="200" value="${T.esc(d[k] || '')}" placeholder="${T.esc(((v) => (v ? i18n(v, {ctx: 'signalement'}) : ''))({taille: '1 m 65', cheveux: 'châtains', yeux: 'gris', nez: 'aquilin', menton: 'rond', visage: 'ovale', teint: 'coloré', barbe: 'brune', signes: 'cicatrice au front'}[k]))}"></label>`).join('')}</div>`;
    function editPassport(T, it, pid, after, preset = null) {
        ext.openDialog({eyebrow: i18n('PASSEPORT'), title: it ? i18n('🛂 Le passeport') : i18n('🛂 Nouveau passeport'), wide: true, submitLabel: i18n('Enregistrer'),
            body: `<div class="h-tr-pp-edit"><div><div><span class="pk-lab">${i18n('Le voyageur')}</span>${T.personField('who', it?.person_id || pid || null)}</div>${passportFields(T, it?.data || preset || {})}</div><div data-pp-robot>${robotSvg(it?.data)}</div></div>`,
            onOpen: d => d.addEventListener('input', () => { const f = d.querySelector('form') || d, data = Object.fromEntries([...SIG, ...PAPER].map(([k]) => [k, f.querySelector(`[name=${k}]`)?.value || ''])); d.querySelector('[data-pp-robot]').innerHTML = robotSvg(data); }),
            onSubmit: async form => { const pidv = Number(form.elements.who.value) || 0; if (!pidv) return T.fail(form.elements.who, i18n('Choisis le voyageur.'));
                const data = {...(it?.data || {}), ...Object.fromEntries([...SIG, ...PAPER].map(([k]) => [k, form.elements[k].value.trim()])), sorte: sorteOf({sorte: form.elements.sorte?.value})}, tr = await T.tree();
                await T.save({id: it?.id, kind: 'passport', person_id: pidv, title: data.date ? i18n('{what} de {name} ({date})', {what: sorteLabel(data), name: T.name(tr.byId.get(pidv)), date: data.date}) : i18n('{what} de {name}', {what: sorteLabel(data), name: T.name(tr.byId.get(pidv))}), body: '', data}); T.toast(i18n('Passeport enregistré.'), 'success'); after?.(); }});
    }
    const passportCard = (T, tr, x) => { const d = x.data || {}, p = tr.byId.get(x.person_id), cm = heightCm(d.taille);
        return `<article class="h-tr-pp"><div class="h-tr-pp-robot">${robotSvg(d)}${cm ? `<small>${cm} cm</small>` : ''}</div><div class="h-tr-pp-txt"><span class="h-tr-pill">${T.esc(sorteLabel(d))}</span><b>🛂 ${T.esc(p ? T.name(p) : x.title)}</b>${d.date || d.commune ? `<small>${d.commune && d.date ? i18n('Délivré à {place} le {date}', {place: T.esc(d.commune), date: T.esc(d.date)}) : d.commune ? i18n('Délivré à {place}', {place: T.esc(d.commune)}) : i18n('Délivré le {date}', {date: T.esc(d.date)})}</small>` : ''}
            ${d.destination || d.motif ? `<p>${d.destination ? i18n('pour {place}', {place: `<b>${T.esc(d.destination)}</b>`}) : ''}${d.motif ? ` — ${T.esc(d.motif)}` : ''}</p>` : ''}<dl>${[...SIG, ['profession', 'Profession'], ['domicile', 'Domicile'], ['naissance', 'Né à']].filter(([k]) => d[k]).map(([k, l]) => `<dt>${T.esc(i18n(l))}</dt><dd>${T.esc(d[k])}</dd>`).join('')}</dl>${d.cote ? `<small class="h-tr-muted">${T.esc(d.cote)}</small>` : ''}</div></article>`; };

    /* l'import d'un relevé : XML (enregistrements répétés), tableur XML (Excel 2003) ou CSV */
    const COLS = [['nom', /^(nom|name|patronyme|surname)/], ['prenom', /^(pre ?noms?|first|given)/], ['age', /^age/], ['taille', /taille|stature/], ['cheveux', /cheveu/], ['sourcils', /sourcil/], ['front', /^front/], ['yeux', /^yeux|oeil|eye/], ['nez', /^nez/], ['bouche', /bouche/], ['barbe', /barbe/], ['menton', /menton/], ['visage', /visage|figure/], ['teint', /teint/],
        ['signes', /signe|marque|particul/], ['profession', /profess|metier|qualite|etat/], ['domicile', /domicil|demeur|resid/], ['naissance', /naissance|natif|ne a|origine|lieu ?de ?nais/], ['destination', /destin|allant|se rendant|pour aller/], ['motif', /motif|objet|raison/], ['date', /^date|delivr/], ['cote', /cote|numero|^n[o°]|^id$|reference/]];
    const colOf = h => { const t = fold(h).replace(/[_\-.]/g, ' '); const c = COLS.find(([, re]) => re.test(t)); return c ? c[0] : null; };
    function parseRecords(text, name = '') {
        const rows = [];
        if (/^\s*</.test(text)) {
            if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error(i18n('ce XML contient des déclarations (DOCTYPE ou ENTITY) : il est refusé par prudence'));
            const doc = new DOMParser().parseFromString(text, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error(i18n('le fichier XML est abîmé'));
            const xRows = [...doc.getElementsByTagNameNS('*', 'Row')];
            if (xRows.length > 1) { const cells = r => [...r.getElementsByTagNameNS('*', 'Cell')].map(c => c.textContent.trim()), head = cells(xRows[0]); xRows.slice(1).forEach(r => { const c = cells(r); rows.push(Object.fromEntries(head.map((h, i) => [h, c[i] || '']))); }); }
            else { const count = new Map(); doc.querySelectorAll('*').forEach(el => { if ([...el.children].length >= 3 && [...el.children].every(c => !c.children.length)) count.set(el.tagName, (count.get(el.tagName) || 0) + 1); });
                const tag = [...count].sort((a, b) => b[1] - a[1])[0]?.[0]; if (!tag) throw new Error(i18n('je ne trouve pas d’enregistrements répétés dans ce XML'));
                doc.querySelectorAll(tag).forEach(el => { const o = {}; [...el.attributes].forEach(a => { o[a.name] = a.value; }); [...el.children].forEach(c => { o[c.tagName] = (o[c.tagName] ? o[c.tagName] + ' ; ' : '') + c.textContent.trim(); }); rows.push(o); }); }
        } else {
            const lines = text.split(/\r?\n/).filter(l => l.trim()), sep = [';', '\t', ','].sort((a, b) => lines[0].split(b).length - lines[0].split(a).length)[0];
            const split = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
            const head = split(lines[0]); lines.slice(1).forEach(l => { const c = split(l); rows.push(Object.fromEntries(head.map((h, i) => [h, c[i] || '']))); });
        }
        const keys = [...new Set(rows.flatMap(r => Object.keys(r)))], map = Object.fromEntries(keys.map(k => [k, colOf(k)]));
        return {source: name, keys, map, records: rows.map(r => { const o = {autres: {}}; Object.entries(r).forEach(([k, v]) => { const c = map[k]; if (!v) return; if (c) o[c] = o[c] ? `${o[c]} ${v}` : v; else o.autres[k] = v; }); return o; }).filter(o => o.nom || o.prenom)};
    }
    /** les fiches de l'arbre qui peuvent correspondre à un relevé : même nom, même premier prénom, âge cohérent */
    function matches(T, tr, r) {
        const ln = fold(r.nom), fn = fold(r.prenom).split(/[\s,]+/)[0], yr = Number((String(r.date).match(/(1[6-9]\d\d)/) || [])[1]) || null, age = parseInt(r.age, 10) || null;
        return tr.people.filter(p => fold(p.last) === ln && (!fn || fold(p.first).split(/[\s,-]+/)[0] === fn)).map(p => ({p, ok: !(yr && age && p.by) || Math.abs(yr - age - p.by) <= 3})).sort((a, b) => b.ok - a.ok);
    }
    async function renderPassports(host, T) {
        const tr = await T.tree(); let imported = null, q = '';
        const draw = async () => {
            const list = await T.items('passport');
            host.innerHTML = `<div class="h-tr-row h-tr-noprint"><span class="h-tr-muted">${i18n(list.length > 1 ? '{n} passeports rattachés' : '{n} passeport rattaché', {n: String(list.length)})}</span></div>
                <p class="h-tr-muted">${i18n('De la Révolution au Second Empire, il fallait un passeport pour aller d’un département à l’autre ; il portait le <b>signalement</b> du voyageur, une description qui remplace souvent la photo qu’on n’a pas. Les relevés publiés (par exemple les passeports intérieurs de Saint-Brieuc, 1830-1839, sur data.gouv.fr) s’importent ici : télécharge le fichier, puis « Importer un relevé ».')}</p>
                ${imported ? `<div class="h-tr-panel"><div class="h-tr-row" style="justify-content:space-between"><b>📄 ${T.esc(imported.source)} : ${i18n('{n} passeports', {n: String(imported.records.length)})}</b><button type="button" class="h-tr-link" data-pp-close>${i18n('Fermer le relevé')}</button></div>
                    <p class="h-tr-muted">${i18n('Colonnes reconnues : {list}', {list: Object.entries(imported.map).filter(([, v]) => v).map(([k, v]) => `${T.esc(k)} → ${T.esc(v)}`).join(', ') || i18n('aucune')})}${Object.values(imported.map).some(v => !v) ? ` · ${i18n('gardées telles quelles : {list}', {list: Object.entries(imported.map).filter(([, v]) => !v).map(([k]) => T.esc(k)).join(', ')})}` : ''}</p>
                    <label class="h-tr-row">${i18n('Chercher')}<input type="search" data-pp-q value="${T.esc(q)}" placeholder="${i18n('un nom, une commune, un métier…')}"></label>${importTable(T, tr, imported, q)}</div>` : ''}
                <div class="h-tr-body">${list.length ? '' : T.empty(i18n('Aucun passeport pour l’instant'), {icon: '🛂', hint: i18n('« ＋ Ajouter un passeport », ou importe un relevé publié.')})}${list.map(x => `<div class="h-tr-panel">${passportCard(T, tr, x)}<p class="h-tr-noprint"><button type="button" class="h-tr-link" data-pp-edit="${x.id}">${i18n('Modifier')}</button> · <button type="button" class="h-tr-link" data-pp-del="${x.id}">${i18n('Supprimer')}</button></p></div>`).join('')}</div>`;
            host.querySelector('[data-pp-q]')?.addEventListener('input', e => { q = e.target.value; const box = host.querySelector('[data-pp-table]'); if (box) box.outerHTML = importTable(T, tr, imported, q); });
        };
        host.addEventListener('click', async e => {
            if (e.target.closest('[data-pp-close]')) { imported = null; return draw(); }
        });
        const importRecords = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xml,.csv,.tsv,.txt'; inp.onchange = async () => { const f = inp.files[0]; if (!f) return; if (f.size > 20e6) return T.toast(i18n('Ce relevé est trop gros (20 Mo au plus).'), 'error'); try { imported = parseRecords((window.LCNDA_SHEET?.decodeBytes ? window.LCNDA_SHEET.decodeBytes(await f.arrayBuffer()).text : await f.text()), f.name); ext.tresorPassports.last = imported; T.toast(i18n('{n} passeports lus.', {n: String(imported.records.length)}), 'success'); } catch (err) { T.toast(i18n('Import impossible : {err}', {err: err.message}), 'error'); } draw(); }; inp.click(); };
        T.actions(host, {primary: {label: i18n('＋ Ajouter un passeport'), attrs: 'data-pp-new', run: () => editPassport(T, null, null, draw)},
            more: [{label: i18n('⤒ Importer un relevé (XML, CSV)…'), attrs: 'data-pp-imp', title: i18n('Un relevé publié (par exemple sur data.gouv.fr)'), run: importRecords}]});
        host.addEventListener('click', async e => {
            const ed = e.target.closest('[data-pp-edit]'); if (ed) { const it = (await T.items('passport')).find(x => x.id === Number(ed.dataset.ppEdit)); return editPassport(T, it, null, draw); }
            const del = e.target.closest('[data-pp-del]'); if (del) { await T.removeUndo(Number(del.dataset.ppDel), {msg: i18n('Passeport supprimé.'), after: draw}); return; } // R7 : ↶ Annuler
            const at = e.target.closest('[data-pp-attach]'); if (at) { const [ri, pid] = at.dataset.ppAttach.split(':').map(Number), r = imported.records[ri], p = tr.byId.get(pid), {nom, prenom, autres, ...rest} = r;
                await T.save({kind: 'passport', person_id: pid, title: r.date ? i18n('{what} de {name} ({date})', {what: i18n('Passeport intérieur'), name: T.name(p), date: r.date}) : i18n('{what} de {name}', {what: i18n('Passeport intérieur'), name: T.name(p)}), body: '', data: {...rest, sorte: 'interieur', cote: [r.cote, imported.source].filter(Boolean).join(' · '), releve: `${nom || ''} ${prenom || ''}`.trim(), autres}});
                T.toast(i18n('Rattaché à {name}.', {name: T.name(p)}), 'success'); return draw(); }
        });
        await draw();
    }
    function importTable(T, tr, imp, q) {
        const s = fold(q), rows = imp.records.map((r, i) => ({r, i, m: matches(T, tr, r)})).filter(x => !s || fold(Object.values(x.r).join(' ')).includes(s)).sort((a, b) => b.m.length - a.m.length).slice(0, 200);
        return `<div data-pp-table><p class="h-tr-muted">${i18n(rows.filter(x => x.m.length).length > 1 ? '{n} correspondances possibles avec l’arbre (en tête)' : '{n} correspondance possible avec l’arbre (en tête)', {n: String(rows.filter(x => x.m.length).length)})} · ${i18n(rows.length > 1 ? '{n} affichés' : '{n} affiché', {n: String(rows.length)})}</p><div class="h-tr-pp-table"><table><thead><tr>${['Nom', 'Âge', 'Profession', 'Signalement', 'Pour', 'Dans l’arbre'].map(h => `<th>${i18n(h)}</th>`).join('')}</tr></thead><tbody>
            ${rows.map(({r, i, m}) => `<tr><td><b>${T.esc(r.nom || '')}</b> ${T.esc(r.prenom || '')}${r.date ? `<br><small>${T.esc(r.date)}</small>` : ''}</td><td>${T.esc(r.age || '')}</td><td>${T.esc(r.profession || '')}</td><td><small>${SIG.filter(([k]) => r[k] && k !== 'age').map(([k, l]) => `${l.toLowerCase()} ${T.esc(r[k])}`).join(', ')}</small></td><td>${T.esc(r.destination || '')}</td>
                <td>${m.map(x => `<button type="button" class="button small ${x.ok ? '' : 'secondary'}" data-pp-attach="${i}:${x.p.id}" title="${x.ok ? i18n('Le nom et l’âge concordent') : i18n('Le nom concorde, l’âge moins')}">→ ${T.esc(T.name(x.p))}${x.p.by ? ` (${x.p.by})` : ''}</button>`).join(' ') || '<small class="h-tr-muted">—</small>'}</td></tr>`).join('')}</tbody></table></div></div>`;
    }
    F.push({key: 'passeports', group: 'memoire', icon: '🛂', title: 'Les passeports', desc: 'Le passeport intérieur ou pour l’étranger d’un ancêtre voyageur, son signalement, son portrait-robot, et l’import des relevés publiés (Saint-Brieuc…).', render: renderPassports});
    ext.tresorPassports = {heightCm, robotSvg, parseRecords, matches};
    ext.personBlocks = ext.personBlocks || {};
    const readOnly = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    ext.personBlocks.passports = (index, detail, opts = {}) => { const pid = Number(detail?.person?.id); if (!pid || detail.person.kind === 'animal') return ''; return A().card(index, i18n('🛂 Passeports'), '', `<div data-pp-block="${pid}"></div>`, 'span-12', readOnly() || opts.isLocked ? '' : `<button type="button" class="button small secondary" data-pp-add="${pid}">${i18n('＋ Passeport')}</button>`); };
    const fillPP = async detail => { const pid = Number(detail?.person?.id), el = document.querySelector(`#workspace [data-pp-block="${pid}"]`); if (!el || !ext.tresors) return; const T = ext.tresors.T, [tr, list] = await Promise.all([T.tree(), T.items('passport', pid)]).catch(() => [null, []]);
        el.innerHTML = list.length ? list.map(x => passportCard(T, tr, x)).join('') : window.LCNDA_APP.emptyState({icon: '🛂', text: i18n('Aucun passeport pour l’instant.'), hint: i18n('Avant 1860, pour voyager en France, il fallait un passeport intérieur avec son signalement : s’il en existe un, ajoute-le ici.')}); };
    ext.afterPerson = ext.afterPerson || []; ext.afterPerson.push(detail => { fillPP(detail); });
    /* ── Listes › 🛂 Passeports : tous les passeports de la famille, intérieurs ou pour l'étranger ── */
    ext.lists = ext.lists || {};
    let ppFilter = 'tous';
    ext.lists.passports = async token => {
        const S = A().state, ok = () => token === S.workspaceToken && S.module === 'listes', ws = A().$('#workspace');
        if (!ext.tresors) { ws.innerHTML = `<section class="page">${A().empty(i18n('Les Trésors n’ont pas pu se charger.'))}</section>`; return; }
        const T = ext.tresors.T; let tr, list;
        try { [tr, list] = await Promise.all([T.tree(), T.items('passport')]); } catch (err) { if (ok()) ws.innerHTML = `<section class="page">${A().empty(err.message || i18n('Les passeports n’ont pas pu être lus.'))}</section>`; return; }
        if (!ok()) return;
        // H10 : 🔍 · Filtrer ▾ (Sorte, Voyageur, Délivré à, Période) · Trier ; les anciens boutons « Tous / Intérieurs / Étranger » deviennent la rubrique « Sorte »
        const U = window.LCNDA_UI, LM = U.listMatch, KEY = 'listes:passports';
        let bar = null;
        const chosenSorte = () => { const v = bar?.state.filters.sorte || []; return v.length === 1 ? v[0] : ''; };
        const paint = () => {
            const box = ws.querySelector('[data-pp-list]'); if (!box || !bar) return;
            const {q, filters: f, sort} = bar.state, who = x => { const p = tr.byId.get(x.person_id); return p ? T.name(p) : x.title; };
            let rows = list.filter(x => { const d = x.data || {}; return LM.text(q, who(x), d.destination, d.motif, d.profession, d.commune) && (!(f.sorte || []).length || f.sorte.includes(sorteOf(d)))
                && LM.pick(f.person, [x.person_id], []) && LM.pick(f.place, [x.place_id], [d.commune]) && LM.period(f.from, f.to, d.date || ''); });
            rows = sort === 'issued' ? [...rows].sort((a, b) => (LM.year(a.data?.date) || 9999) - (LM.year(b.data?.date) || 9999)) : U.sortItems(rows, sort, {name: who, date: x => x.updated_at || x.created_at || ''});
            bar.setCount(rows.length === list.length ? A().plural(list.length, 'passeport') : `${A().plural(rows.length, 'passeport')} sur ${list.length}`);
            const nb = ws.querySelector('[data-pp-new]'); if (nb) nb.textContent = chosenSorte() === 'interieur' ? i18n('＋ Nouveau passeport intérieur') : i18n('＋ Nouveau passeport');
            box.innerHTML = rows.length ? `<div class="data-table-wrap"><table class="data-table"><thead><tr>${['Voyageur', 'Sorte', 'Délivré', 'Destination', SENS('Motif', 'reason'), 'Profession', SENS('Taille', 'height'), 'Source'].map((h, i) => `<th><button data-sort-column="${i}" data-sort-key="${['who', '', 'issued'][i] || ''}">${i18n(h)}</button></th>`).join('')}<th><span class="visually-hidden">${i18n('Modifier')}</span></th></tr></thead><tbody>
                    ${rows.map(x => { const d = x.data || {}, p = tr.byId.get(x.person_id), cm = heightCm(d.taille); return `<tr><td data-sort-value="${T.esc((p ? T.name(p) : x.title).toLowerCase())}">${p ? `<button type="button" class="table-link" data-h-person="${p.id}">${T.esc(T.name(p))}</button>` : T.esc(x.title)}</td><td>${T.esc(sorteLabel(d))}</td><td data-sort-value="${LM.year(d.date) || 9999}">${T.esc([d.commune, d.date].filter(Boolean).join(', '))}</td><td>${T.esc(d.destination || '')}</td><td>${T.esc(d.motif || '')}</td><td>${T.esc(d.profession || '')}</td><td data-sort-value="${cm || 0}">${cm ? `${cm} cm` : T.esc(d.taille || '')}</td><td><small>${T.esc(d.cote || '')}</small></td><td><button type="button" class="button small secondary" data-pp-edit="${x.id}" title="${i18n('Modifier ce passeport')}">✎</button></td></tr>`; }).join('')}</tbody></table></div>`
                : A().emptyState({icon: '🔍', text: i18n('Aucun passeport ne correspond'), hint: i18n('Change les mots cherchés ou retire un filtre (« Tout effacer »).')});
            bar.sortColumns(box.querySelector('table'), {who: ['az', 'za'], issued: ['issued']});
            A().bindTableLinks?.();
        };
        const draw = () => {
            ws.innerHTML = `<section class="page collection-page h-pp-list">${U.pageHeader({icon: '🛂', title: i18n('Passeports'), help: i18n('Les passeports de la famille : le passeport intérieur (pour voyager d’un département à l’autre, jusque vers 1860) et le passeport pour l’étranger. Ils se saisissent sur la fiche (bloc 🛂 Passeports) ou dans ✨ Trésors.'),
                    primary: `<button type="button" class="button" data-pp-new>${i18n('＋ Nouveau passeport')}</button>`, more: [`<button type="button" class="button secondary" data-pp-go>${i18n('🛂 Ouvrir dans ✨ Trésors')}</button>`]})}
                ${list.length ? '<div data-pp-bar></div><div data-pp-list></div>' : A().emptyState({icon: '🛂', text: i18n('Aucun passeport pour l’instant'), hint: i18n('Ajoute-les sur la fiche d’une personne (bloc 🛂 Passeports) ou dans ✨ Trésors → Les passeports, où l’on peut aussi importer un relevé.'), action: {label: i18n('＋ Nouveau passeport'), attrs: 'data-empty-click="[data-pp-new]"'}})}</section>`;
            bar = null;
            const slot = ws.querySelector('[data-pp-bar]');
            if (slot) {
                const n = k => list.filter(x => sorteOf(x.data) === k).length;
                bar = U.listBar({key: KEY, search: {placeholder: i18n('Chercher… (voyageur, destination, motif, profession)')},
                    filters: [{id: 'sorte', label: i18n('Sorte'), type: 'check', value: ppFilter !== 'tous' ? [ppFilter] : [], options: SORTES.map(([k]) => [k, `${k === 'etranger' ? i18n('Passeport pour l’étranger') : i18n('Passeport intérieur')} (${n(k)})`, k === 'etranger' ? i18n('Pour l’étranger') : i18n('Intérieur', {ctx: 'domestic'})])},
                        {id: 'person', label: i18n('Voyageur'), type: 'person', chipPrefix: '👤', allowFree: false},
                        {id: 'place', label: i18n('Délivré à'), type: 'place', chipPrefix: i18n('📍 Délivré à')},
                        {id: 'from', group: i18n('Période'), label: i18n('À partir de'), type: 'date', placeholder: '« 1820 »', chipPrefix: i18n('Depuis')}, {id: 'to', group: i18n('Période'), label: i18n('Jusqu’à'), type: 'date', placeholder: '« 1860 »', chipPrefix: i18n('Jusqu’à')}],
                    sort: {options: [['recent', i18n('Les plus récents')], ['old', i18n('Les plus anciens')], ['az', 'A → Z'], ['za', 'Z → A'], ['issued', i18n('Date de délivrance')]], value: 'recent'},
                    onChange: () => paint()});
                slot.replaceWith(bar); ppFilter = 'tous'; paint();
            }
        };
        draw();
        ws.onclick = e => {
            if (!ws.querySelector('.h-pp-list')) { ws.onclick = null; return; } // on a quitté la liste
            if (e.target.closest('[data-pp-go]')) ext.tresors.open('passeports');
            // ＋ un passeport saisi d'ici (la sorte cochée dans Filtrer est déjà choisie) ; ✎ modifier une ligne
            const reload = async () => { list = await T.items('passport'); if (ok()) draw(); };
            if (e.target.closest('[data-pp-new]')) { const so = chosenSorte(); editPassport(T, null, 0, reload, so ? {sorte: so} : null); return; }
            const ed = e.target.closest('[data-pp-edit]'); if (ed) { const it = list.find(x => String(x.id) === ed.dataset.ppEdit); if (it) editPassport(T, it, it.person_id, reload); }
        };
    };
    document.addEventListener('click', e => { const b = e.target.closest('[data-pp-add]'); if (b && ext.tresors) editPassport(ext.tresors.T, null, Number(b.dataset.ppAdd), () => { const d = {person: {id: Number(b.dataset.ppAdd)}}; fillPP(d); }); });

    /* ── 👵 Grand-parent raconte ── */
    const MONTHS_RE = 'janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre';
    const MONTHS_L = MONTHS_RE.split('|');
    function dateIn(s) { const t = fold(s); let m;
        if ((m = t.match(new RegExp(`\\b(\\d{1,2})(?:er)? (${MONTHS_RE}) (\\d{4})\\b`)))) return {y: Number(m[3]), d: `${m[3]}-${String(MONTHS_L.indexOf(m[2]) + 1).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`, text: `${m[1]} ${m[2]} ${m[3]}`};
        if ((m = t.match(/\b(?:en|vers|annee|l'an) (\d{4})\b/) || t.match(/\b(1[6-9]\d\d|20[0-2]\d)\b/))) return {y: Number(m[1]), d: null, text: (t.includes('vers ' + m[1]) ? 'vers ' : '') + m[1]};
        return null; }
    const placeIn = s => { const m = s.match(/(?:^|\s)(?:à|a|au|en|de|dans) ((?:[A-ZÉÈÂÎ][\p{L}'’-]+)(?:[ -](?:sur|sous|en|la|le|les|de|du|des|d’|d')?[ -]?[A-ZÉÈ][\p{L}'’-]+)*)/u); return m && !/^(Noël|Pâques|Dieu|Monsieur|Madame)$/.test(m[1]) ? m[1].trim() : null; };
    /** les faits d'un récit : [{who: [ids], kin, tag, date, place, what, sentence}] */
    function storyFacts(T, tr, narratorId, text) {
        const me = tr.byId.get(narratorId), out = []; if (!me) return out;
        const gps = (g) => T.ancestors(tr, me.id, 2).filter(a => a.gen === 2).map(a => tr.byId.get(a.id)).filter(p => p && (!g || p.gender === g));
        const sib = () => [...new Set([me.father, me.mother].filter(Boolean).flatMap(x => tr.kids.get(x) || []))].filter(x => x !== me.id).map(x => tr.byId.get(x)).filter(Boolean);
        const spouses = () => (tr.fams.get(me.id) || []).map(f => tr.byId.get(f.a === me.id ? f.b : f.a)).filter(Boolean), kids = () => [...new Set(tr.kids.get(me.id) || [])].map(x => tr.byId.get(x)).filter(Boolean);
        const KIN = [[/\bmon (?:grand-pere|grand pere|pepe|papi)/, () => gps('male'), 'son grand-père'], [/\bma (?:grand-mere|grand mere|meme|mamie|memee)/, () => gps('female'), 'sa grand-mère'], [/\bmon pere|\bpapa\b/, () => [tr.byId.get(me.father)].filter(Boolean), 'son père'], [/\bma mere|\bmaman\b/, () => [tr.byId.get(me.mother)].filter(Boolean), 'sa mère'],
            [/\bmon (?:mari|epoux)|\bma (?:femme|epouse)/, spouses, 'son conjoint'], [/\bmon frere|\bma soeur/, sib, 'un frère ou une sœur'], [/\bmon fils|\bma fille/, kids, 'un enfant'], [/(^|\s)(je|j'|moi|on s'est|nous nous sommes)\b/, () => [me], 'le narrateur']];
        const family = [me, ...T.ancestors(tr, me.id, 4).map(a => tr.byId.get(a.id)), ...sib(), ...spouses(), ...kids()].filter(Boolean);
        text.split(/(?<=[.!?;\n])\s*/).map(s => s.trim()).filter(s => s.length > 6).forEach(sent => {
            const f = fold(sent).replace(/[’]/g, "'"); let who = null, kin = '';
            for (const [re, get, label] of KIN) if (re.test(f)) { who = get(); kin = label; break; }
            const named = family.filter(p => { const w = fold(p.first).replace(/^[^\p{L}\p{N}]+/u, '').split(/[\s-]/)[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return w && new RegExp(`\\b${w}\\b`).test(f); }); // « ? », « (Marie » : un prénom n'est pas une expression
            if (named.length && (!who || who.length > 1)) { who = who?.length ? who.filter(p => named.includes(p)) : named; if (!who.length) who = named; if (!kin) kin = 'nommé'; }
            if (!who?.length) return; const date = dateIn(sent), place = placeIn(sent), push = (tag, extra = {}) => out.push({who: who.map(p => p.id), kin, tag, date, place, sentence: sent, ...extra});
            if (/\b(ne|nee|naquit|suis ne|est ne)\b/.test(f) && !/\bne (pas|plus|jamais)\b/.test(f)) push('BIRT');
            if (/\b(mort|morte|decede|decedee|deces|disparu|disparue|parti trop tot)\b/.test(f)) push('DEAT');
            if (/\b(marie|mariee|maries|mariees|epouse|epouser|noces|mariage)\b/.test(f)) push('MARR');
            const occ = f.match(/\b(?:etait|travaillait comme|faisait le metier de|metier de|profession de|est devenu|etait devenue?)\s+(?:un |une |le |la )?([a-z][a-z' -]{2,28}?)(?=[,.;!?]| a | au | chez | dans | en | et | pendant | toute|$)/);
            if (occ && !/^(ne|nee|mort|morte|marie|mariee|tres|plus|toujours|la|tres|content|contente|malade|petit|petite|jeune|vieux|vieille|seul|seule|fier|fiere)\b/.test(occ[1])) push('OCCU', {what: sent.substr(f.indexOf(occ[1], occ.index), occ[1].length).trim()}); // le texte d'origine, avec ses accents (fold garde les longueurs)
            if (/\b(habitait|habitions|habitaient|vivait|vivions|vivaient|demeurait|on vivait|on habitait|a vecu|avons vecu)\b/.test(f) && place) push('RESI');
        });
        return out;
    }
    /** ce que dit l'arbre sur un fait : {state: 'ok'|'diff'|'new', note} */
    function compare(T, tr, fact) {
        const p = tr.byId.get(fact.who[0]); if (!p) return {state: 'new', note: ''};
        if (fact.tag === 'BIRT' || fact.tag === 'DEAT') { const y = fact.tag === 'BIRT' ? p.by : p.dy, pl = T.place(tr, fact.tag === 'BIRT' ? p.bplace : p.dplace);
            if (!y) return {state: 'new', note: i18n('pas encore dans l’arbre')}; const dy = fact.date && fact.date.y !== y, dp = fact.place && pl && !fold(pl).includes(fold(fact.place)) && !fold(fact.place).includes(fold(pl));
            return dy || dp ? {state: 'diff', note: i18n('l’arbre dit {what}', {what: dy && dp ? i18n('{y}, à {place}', {y: String(y), place: pl}) : dy ? String(y) : pl})} : {state: 'ok', note: i18n('concorde avec l’arbre ({what})', {what: `${y}${pl ? `, ${pl}` : ''}`})}; }
        if (fact.tag === 'MARR') { const fams = (tr.fams.get(p.id) || []).filter(f => f.my); if (!fams.length) return {state: 'new', note: i18n('mariage pas encore daté dans l’arbre')}; const hit = fams.find(f => !fact.date || f.my === fact.date.y); return hit ? {state: 'ok', note: i18n('concorde ({what})', {what: String(hit.my)})} : {state: 'diff', note: i18n('l’arbre dit {what}', {what: fams.map(f => f.my).join(' ' + i18n('ou') + ' ')})}; }
        if (fact.tag === 'OCCU') return p.occ ? (fold(p.occ).includes(fold(fact.what)) || fold(fact.what).includes(fold(p.occ)) ? {state: 'ok', note: i18n('concorde ({what})', {what: p.occ})} : {state: 'diff', note: i18n('l’arbre dit {what}', {what: p.occ})}) : {state: 'new', note: i18n('pas de métier dans l’arbre')};
        if (fact.tag === 'RESI') { const known = (tr.evBy.get('p' + p.id) || []).some(e => e.place && fold(T.place(tr, e.place)).includes(fold(fact.place))); return known ? {state: 'ok', note: i18n('ce lieu est déjà dans l’arbre')} : {state: 'new', note: i18n('ce lieu n’est pas encore sur la fiche')}; }
        return {state: 'new', note: ''};
    }
    const TAG_LABEL = {BIRT: '👶 Naissance', DEAT: '🕯️ Décès', MARR: '💍 Mariage', OCCU: '🔨 Métier', RESI: '🏠 Domicile'};
    async function addFromStory(T, tr, fact, narrator) {
        const types = A().state?.bootstrap?.eventTypes || [], type = types.find(t => t.gedcom_tag === fact.tag); if (!type) throw new Error(i18n('sorte d’événement introuvable'));
        if (fact.tag === 'MARR') throw new Error(i18n('un mariage s’ajoute depuis la fiche du couple'));
        await T.post('add_event', {person_id: fact.who[0], event_type_id: type.id, date_text: fact.date ? fact.date.text : '', place_name: fact.place || '', title: fact.what || '', description: i18n('D’après le récit de {name} : « {text} »', {name: T.name(narrator), text: fact.sentence})});
        await T.tree(true);
    }
    async function renderRaconte(host, T) {
        let tr = await T.tree(); const st = T.start(tr), older = tr.people.filter(p => p.living && p.by && p.by < 1960).sort((a, b) => a.by - b.by)[0] || st;
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        host.innerHTML = `<div class="h-tr-panel"><div class="h-tr-row"><div style="min-width:260px"><span class="pk-lab">${i18n('Qui raconte')}</span>${T.personField('who', older?.id)}</div>${SR ? `<button type="button" class="button secondary" data-rc-mic>${i18n('🎤 Dicter')}</button>` : ''}<button type="button" class="button secondary" data-rc-go>${i18n('🔍 Repérer les faits')}</button></div>
            ${T.lang() !== 'fr' ? `<p class="h-tr-muted">${i18n('Le repérage des faits lit les récits écrits en français.')}</p>` : ''}<label style="display:grid;margin-top:8px">${i18n('Le récit (dicté, collé, ou recopié d’un enregistrement)')}<textarea data-rc-txt rows="8" placeholder="Mon père était cheminot, il est né le 12 mars 1877 à Naves. On s’est mariés en 1960 à Tulle. Ma grand-mère Louise était institutrice…" data-i18n-off></textarea></label></div><div data-rc-out></div>`;
        const txt = host.querySelector('[data-rc-txt]'), out = host.querySelector('[data-rc-out]'); let facts = [], rec = null;
        const draw = () => { const nid = Number(host.querySelector('[name=who]').value); facts = storyFacts(T, tr, nid, txt.value);
            out.innerHTML = facts.length ? `<h3>${i18n(facts.length > 1 ? '{n} faits repérés' : '{n} fait repéré', {n: String(facts.length)})}</h3><ul class="h-tr-list">${facts.map((f, i) => { const c = compare(T, tr, f), ps = f.who.map(id => tr.byId.get(id));
                return `<li class="h-tr-item h-tr-rc-${c.state}"><span class="h-tr-ic">${c.state === 'ok' ? '✅' : c.state === 'diff' ? '⚠️' : '✨'}</span><div class="h-tr-grow"><b>${i18n(TAG_LABEL[f.tag])}</b> — ${T.esc(ps.map(p => T.name(p)).join(' ' + i18n('ou') + ' '))} <small>(${T.esc(i18n(f.kin))})</small>${f.what ? ` : <b>${T.esc(f.what)}</b>` : ''}${f.date ? ` · ${T.esc(f.date.text)}` : ''}${f.place ? ` · ${T.esc(f.place)}` : ''}<br><small>${T.esc(c.note)}</small><br><small class="h-tr-muted">« ${T.esc(f.sentence)} »</small></div>
                    ${c.state !== 'ok' && f.who.length === 1 && f.tag !== 'MARR' && !readOnly() ? `<button type="button" class="button small secondary" data-rc-add="${i}">${i18n('＋ Ajouter à la fiche')}</button>` : ''}</li>`; }).join('')}</ul><p class="h-tr-muted">${i18n('Rien n’est changé sans ton accord : « Ajouter à la fiche » crée un événement avec la phrase du récit comme source.')}</p>` : txt.value.trim() ? T.empty(i18n('Aucun fait repéré'), {hint: i18n('Essaie des phrases comme « Mon père était boulanger », « Ma mère est née en 1932 à Tulle ».')}) : ''; };
        host.addEventListener('click', async e => {
            if (e.target.closest('[data-rc-go]')) { clearTimeout(txt._t); return draw(); } // la frappe en attente ne redessine pas une deuxième fois
            const ad = e.target.closest('[data-rc-add]'); if (ad) { try { await addFromStory(T, tr, facts[Number(ad.dataset.rcAdd)], tr.byId.get(Number(host.querySelector('[name=who]').value))); tr = await T.tree(); T.toast(i18n('Ajouté à la fiche.'), 'success'); draw(); } catch (err) { T.toast(i18n('Ajout impossible : {err}', {err: err.message}), 'error'); } return; }
            if (e.target.closest('[data-rc-mic]')) { if (rec) { rec.stop(); rec = null; e.target.closest('[data-rc-mic]').textContent = i18n('🎤 Dicter'); return; }
                rec = new SR(); rec.lang = 'fr-FR'; rec.continuous = true; rec.interimResults = false; rec.onresult = ev => { for (let k = ev.resultIndex; k < ev.results.length; k++) if (ev.results[k].isFinal) txt.value += (txt.value && !/\s$/.test(txt.value) ? ' ' : '') + ev.results[k][0].transcript.trim() + '. '; };
                rec.onerror = ev => T.toast(i18n('Dictée : {err}', {err: ev.error}), 'error'); rec.onend = () => { if (rec) { try { rec.start(); } catch (_) {} } }; rec.start(); e.target.closest('[data-rc-mic]').textContent = i18n('⏹ Arrêter la dictée'); }
        });
        txt.addEventListener('input', () => { clearTimeout(txt._t); txt._t = setTimeout(draw, 500); }); host.querySelector('[name=who]').addEventListener('change', draw);
        T.actions(host, {primary: {label: i18n('💾 Enregistrer le récit'), attrs: 'data-rc-keep', title: i18n('Rangé dans le bloc ✨ Trésors de la fiche'), run: async () => { const nid = Number(host.querySelector('[name=who]').value); if (!txt.value.trim()) return T.fail(txt, i18n('Le récit est vide : dicte-le, colle-le ou recopie-le.'));
            await T.save({kind: 'story', person_id: nid || null, title: i18n('Le récit de {name} ({date})', {name: T.name(tr.byId.get(nid)), date: new Date().toLocaleDateString(T.lang() !== 'fr' ? window.LCNDA_I18N.locale() : 'fr-FR')}), body: txt.value, data: {facts: facts.length}}); T.toast(i18n('Récit enregistré (bloc ✨ Trésors de la fiche).'), 'success'); }}});
    }
    F.push({key: 'raconte', group: 'outils', icon: '👵', title: 'Grand-parent raconte', desc: 'Un récit dicté ou collé : les naissances, mariages, métiers et domiciles repérés, comparés à l’arbre, à ajouter en un clic.', render: renderRaconte});
    ext.tresorStory = {storyFacts, compare, dateIn, placeIn};

    /* ── ⚠️ La cohérence en direct : un complément dans la fenêtre d'un événement ── */
    const kmBetween = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
    /** les vérifications de plus : [texte] */
    function extraChecks(T, tr, {personId, familyId, tag, iso, year, placeId, eventId}) {
        const out = [], p = tr.byId.get(personId), md = s => (s ? new Date(s + 'T12:00:00Z') : null);
        if (tag === 'BIRT' && p && iso) [...new Set([p.father, p.mother].filter(Boolean).flatMap(x => tr.kids.get(x) || []))].filter(x => x !== p.id).map(x => tr.byId.get(x)).forEach(s => { if (!s?.bd || s.bd === iso) return; const days = Math.abs(md(s.bd) - md(iso)) / 86400000; if (days < 270) out.push(gx(s, '{name}, son frère, est né {when} : moins de neuf mois d’écart (des jumeaux auraient la même date).', '{name}, sa sœur, est née {when} : moins de neuf mois d’écart (des jumeaux auraient la même date).', {name: s.first || T.name(s), when: T.on(s.bd)})); });
        if (['MARR', 'MRCI', 'MRRE', 'ENGA'].includes(tag) && year) { const f = tr.families.find(x => x.id === familyId), who = f ? [f.a, f.b] : (tr.fams.get(personId) || []).map(x => (x.a === personId ? x.b : x.a)); who.map(x => tr.byId.get(x)).filter(Boolean).forEach(q => { if (q.dy && q.dy < year) out.push(gx(q, '{name} est mort {when}, avant ce mariage.', '{name} est morte {when}, avant ce mariage.', {name: T.name(q), when: T.on(null, q.dy)})); }); }
        const g = placeId && tr.places[placeId]; if (p && g?.lat != null && year) (tr.evBy.get('p' + p.id) || []).forEach(e => { if (!e.y || Math.abs(e.y - year) > 0 || e.place === placeId) return; const h = tr.places[e.place]; if (h?.lat == null) return; const k = kmBetween(g, h); if (k > 300) out.push(i18n('La même année, {label} à {place}, à {km} km : possible, mais à vérifier.', {label: e.label.toLowerCase(), place: h.name, km: String(Math.round(k))})); });
        if (tag === 'OCCU' && p?.by && year && year - p.by < 10) out.push(i18n('Un métier à {n} ans : c’est jeune.', {n: String(year - p.by)}));
        void eventId; return out;
    }
    ext.tresorChecks = {extraChecks};
    document.addEventListener('input', e => liveCheck(e), true); document.addEventListener('change', e => liveCheck(e), true);
    function liveCheck(e) {
        const form = e.target?.closest?.('#event-form'); if (!form || !e.target.matches('[name="date_text"],[name="event_type_id"],[name="place_id"],[name="place_name"],.date-picker-hidden') || !ext.tresors) return;
        clearTimeout(form._trChk); form._trChk = setTimeout(async () => {
            const T = ext.tresors.T, tr = await T.tree().catch(() => null); if (!tr) return;
            const el = n => form.elements[n]?.value || '', type = (A().state?.bootstrap?.eventTypes || []).find(t => Number(t.id) === Number(el('event_type_id'))), iso = A().freeDateToIso ? A().freeDateToIso(el('date_text')) : '';
            const y = Number((String(iso || el('date_text')).match(/(\d{4})/) || [])[1]) || null;
            const w = extraChecks(T, tr, {personId: Number(el('person_id')), familyId: Number(el('family_id')), tag: type?.gedcom_tag || '', iso: /^\d{4}-\d\d-\d\d$/.test(iso || '') ? iso : null, year: y, placeId: Number(el('place_id')) || null});
            let box = form.querySelector('#event-check-plus'); if (!box) { box = document.createElement('div'); box.id = 'event-check-plus'; box.className = 'span-2 event-date-check'; box.setAttribute('role', 'status'); const at = form.querySelector('#event-date-check') || form.elements.date_text?.closest('label, .date-text-wrap'); if (at) at.after(box); else form.appendChild(box); }
            box.hidden = !w.length; box.innerHTML = w.length ? `<strong>${i18n('🔎 À regarder aussi')}</strong><ul>${w.map(x => `<li>${T.esc(x)}</li>`).join('')}</ul>` : '';
        }, 250);
    }

    /* ── 🔗 Le partage temporaire d'une branche ── */
    const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const KDF_ROUNDS = 600000; // PBKDF2-SHA256 : le minimum conseillé aujourd'hui (OWASP)
    /** un mot de passe facile à dicter au téléphone : 4 mots + 2 chiffres (≈ 50 bits) */
    function makePassword() {
        const W = ['abeille', 'barque', 'cerise', 'dune', 'etoile', 'falaise', 'grenier', 'hirondelle', 'ivoire', 'jardin', 'lanterne', 'moulin', 'noisette', 'olivier', 'prairie', 'quenouille', 'riviere', 'sapin', 'tilleul', 'verger', 'violette', 'brioche', 'chaudron', 'faucille', 'galet', 'horloge', 'lavoir', 'marelle', 'pigeon', 'rouet', 'sabot', 'tonneau', 'chapelle', 'clocher', 'fontaine', 'grange', 'lessive', 'meule', 'pressoir', 'charrette', 'buisson', 'colline', 'ruisseau', 'bruyere', 'plume', 'encrier', 'boussole', 'cerf-volant', 'girouette', 'lucarne', 'mouette', 'phare', 'roseau', 'tuile', 'vendange', 'bourgeon', 'citrouille', 'framboise', 'myrtille', 'pervenche', 'muguet', 'coquelicot', 'tournesol', 'marronnier'];
        const r = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
        return [0, 1, 2, 3].map(() => W[r(W.length)]).join('-') + '-' + String(r(90) + 10);
    }
    /** la force d'un mot de passe, en mots simples */
    function strength(pw) {
        if (!pw) return ['', ''];
        const sets = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter(re => re.test(pw)).length, bits = pw.length * Math.log2([0, 26, 52, 62, 90][sets] || 26);
        return bits < 40 ? ['faible', i18n('Trop court : quelqu’un d’obstiné pourrait le deviner en essayant beaucoup de mots de passe sur le fichier.')] : bits < 60 ? ['correct', i18n('Correct pour un partage de quelques semaines.')] : ['solide', i18n('Solide.')];
    }
    async function encrypt(json, password) {
        const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
        const key = await crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations: KDF_ROUNDS, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt']);
        return {it: KDF_ROUNDS, salt: b64(salt), iv: b64(iv), data: b64(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(json)))};
    }
    /** la branche à partager, sans les vivants (ni ceux nés il y a moins de cent ans sans date de décès) */
    function branchData(T, tr, rootId, scope, gens) {
        const now = new Date().getFullYear(), ids = new Set([rootId, ...(scope !== 'desc' ? T.ancestors(tr, rootId, gens).map(a => a.id) : []), ...(scope !== 'asc' ? T.descendants(tr, [rootId], gens).map(a => a.id) : [])]);
        const keep = p => p && !p.living && !p.priv && !p.sh && !(p.by && now - p.by < 100 && !p.dy), people = [...ids].map(i => tr.byId.get(i)).filter(keep), kept = new Set(people.map(p => p.id));
        // une phrase qui nomme une personne retirée (conjoint vivant, fiche confidentielle) ne part pas non plus
        const banned = tr.people.filter(q => !keep(q)).map(q => T.name(q)).filter(n => n && n !== 'Sans nom'), clean = list => list.filter(x => !banned.some(n => x.includes(n)));
        // des numéros neufs (1, 2, 3…) : les numéros de fiche de la base ne sortent pas
        people.sort((a, b) => (a.by || 9999) - (b.by || 9999)); const nid = new Map(people.map((p, i) => [p.id, i + 1]));
        return {people: people.map(p => ({id: nid.get(p.id), n: T.name(p), l: T.life(p), o: p.occ || '', s: clean((st => st.filter(x => x !== st.kids))(T.story(tr, p))), par: [p.father, p.mother].filter(x => kept.has(x)).map(x => nid.get(x)), kids: [...new Set(tr.kids.get(p.id) || [])].filter(x => kept.has(x)).map(x => nid.get(x))})), hidden: ids.size - people.length};
    }
    function shareHtml(title, exp, payload, locked) {
        const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
        // fichier protégé : même le titre (le nom de famille) est dans la partie chiffrée ; aucune connexion possible depuis le fichier (CSP)
        const outer = locked ? i18n('Une branche de famille partagée') : title, lng = T0().lang(), loc = lng === 'fr' ? 'fr-FR' : window.LCNDA_I18N.locale();
        // 🌐 les textes du fichier, dans la langue choisie au moment où il est fabriqué
        const L = {expired: i18n('⏳ Ce partage a expiré.'), parents: i18n('Parents :'), kids: i18n('Enfants :'), search: i18n('Chercher un nom…'), people: i18n('{n} personnes'), locked: i18n('🔒 Ce partage est protégé.'), pw: i18n('Mot de passe'), open: i18n('Ouvrir'), wrong: i18n('Mot de passe incorrect.')};
        return `<!doctype html><html lang="${lng}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><title>${esc(outer)}</title><style>body{margin:0;font-family:Georgia,serif;background:#f6f1e3;color:#2a2016}main{max-width:760px;margin:0 auto;padding:24px 16px}h1{font-weight:normal;font-style:italic}input,button{font:inherit;padding:8px 12px;border-radius:8px;border:1px solid #b9a77f}button{background:#8a6b3a;color:#fff;border:0;cursor:pointer}.p{background:#fffaf0;border:1px solid #e3d6b8;border-radius:10px;padding:12px 16px;margin:10px 0}.p small{color:#7a6a50}.p a{color:#8a4b1a;cursor:pointer}.muted{color:#7a6a50}</style></head><body><main id="m"><h1 id="h">${esc(outer)}</h1><p class="muted">${esc(i18n('Partage valable jusqu’au {date}. Les personnes vivantes ne sont pas incluses.', {date: new Date(String(exp).length === 10 ? exp + 'T12:00:00' : exp).toLocaleDateString(loc)}))}</p><div id="z"></div></main>
<script>const L=${JSON.stringify(L).replace(/</g, '\\u003c')},EXP=${Number(exp)},LOCKED=${locked ? 'true' : 'false'},PAYLOAD=${JSON.stringify(payload).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')};
const z=document.getElementById('z'),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function show(d){if(Date.now()>d.exp){z.innerHTML='<p>'+esc(L.expired)+'</p>';return;}if(d.title){document.getElementById('h').textContent=d.title;document.title=d.title;}const by=new Map(d.people.map(p=>[p.id,p]));const card=p=>'<div class="p" id="p'+p.id+'"><b>'+esc(p.n)+'</b> <small>'+esc(p.l)+(p.o?' · '+esc(p.o):'')+'</small><p>'+esc(p.s.join(' '))+'</p>'+(p.par.length?'<small>'+esc(L.parents)+' '+p.par.map(i=>'<a href="#p'+i+'">'+esc(by.get(i).n)+'</a>').join(', ')+'</small><br>':'')+(p.kids.length?'<small>'+esc(L.kids)+' '+p.kids.map(i=>'<a href="#p'+i+'">'+esc(by.get(i).n)+'</a>').join(', ')+'</small>':'')+'</div>';
z.innerHTML='<input id="q" placeholder="'+esc(L.search)+'" style="width:100%;box-sizing:border-box"><p class="muted">'+esc(L.people.replace('{n}',d.people.length))+'</p><div id="l"></div>';const draw=()=>{const s=document.getElementById('q').value.toLowerCase();document.getElementById('l').innerHTML=d.people.filter(p=>!s||p.n.toLowerCase().includes(s)).map(card).join('');};document.getElementById('q').oninput=draw;draw();}
async function open(pw){const u=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:u(PAYLOAD.salt),iterations:PAYLOAD.it||150000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u(PAYLOAD.iv)},key,u(PAYLOAD.data))));}
if(Date.now()>EXP)z.innerHTML='<p>'+esc(L.expired)+'</p>';else if(!LOCKED)show(PAYLOAD);else{z.innerHTML='<p>'+esc(L.locked)+'</p><form id="f"><input type="password" id="pw" placeholder="'+esc(L.pw)+'" autofocus> <button>'+esc(L.open)+'</button></form><p id="e" class="muted"></p>';document.getElementById('f').onsubmit=async e=>{e.preventDefault();try{show(await open(document.getElementById('pw').value));}catch(_){document.getElementById('e').textContent=L.wrong;}};}
<\/script></body></html>`;
    }
    async function renderShare(host, T) {
        const tr = await T.tree(), st = T.start(tr), inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
        host.innerHTML = `<form class="h-tr-panel" data-sh><div class="form-grid"><div><span class="pk-lab">${i18n('La branche de')}</span>${T.personField('root', st?.id)}</div><label>${i18n('Qui')}<select name="scope"><option value="asc">${i18n('ses ancêtres')}</option><option value="desc">${i18n('ses descendants')}</option><option value="both">${i18n('les deux')}</option></select></label>
            <label>${i18n('Générations')}<input type="number" name="gens" min="1" max="15" value="6"></label><label>${i18n('Valable jusqu’au')}<input type="date" name="exp" value="${inDays(7)}" min="${inDays(1)}"></label>
            <div class="span-2"><label for="sh-pw">${i18n('Mot de passe (le fichier est chiffré, illisible sans lui)')}</label>
                <div class="h-tr-row"><input id="sh-pw" type="password" name="pw" autocomplete="new-password" spellcheck="false" placeholder="${i18n('à donner à part, par téléphone par exemple')}" style="flex:1;min-width:12em"><button type="button" class="button small secondary" data-sh-eye aria-pressed="false" title="${i18n('Montrer ou cacher le mot de passe')}">👁</button><button type="button" class="button small secondary" data-sh-gen title="${i18n('Quatre mots et un nombre, faciles à dicter')}">${i18n('🎲 En proposer un')}</button><button type="button" class="button small secondary" data-sh-copy title="${i18n('Copier le mot de passe')}">📋</button></div>
                <small class="h-tr-muted" data-sh-force aria-live="polite"></small>
                <label class="checkbox-line"><input type="checkbox" name="nopw"> ${i18n('Sans mot de passe (déconseillé : quiconque reçoit le fichier peut le lire, et la date limite ne protège plus rien)')}</label></div></div>
            <p class="h-tr-row"><span class="h-tr-muted" data-sh-n></span></p>
            <p class="h-tr-muted">${i18n('Un seul fichier HTML, qui s’ouvre dans n’importe quel navigateur, sans l’application : à envoyer par courriel ou à déposer sur un nuage. Retirées, avec les phrases qui les nomment : les personnes vivantes ou probablement vivantes (même règle que l’export GEDCOM « Pour partager »), les fiches confidentielles. Les numéros de fiche ne sortent pas.')}</p>
            <details class="h-tr-muted"><summary>${i18n('🔐 Ce que protège ce fichier, et ce qu’il ne protège pas')}</summary><ul>
                <li>${i18n('Chiffrement AES-256-GCM, clé tirée du mot de passe (PBKDF2, {n} tours) : sans le mot de passe, le contenu (noms compris, titre compris) est illisible.', {n: KDF_ROUNDS.toLocaleString(T.lang() !== 'fr' ? window.LCNDA_I18N.locale() : 'fr-FR')})}</li>
                <li>${i18n('Le fichier ne se connecte à rien (aucune adresse internet n’est appelée, ce que le navigateur fait respecter).')}</li>
                <li>${i18n('La date limite est vérifiée à l’ouverture, mais quelqu’un qui a le mot de passe et recule l’horloge de son ordinateur peut la contourner, ou recopier ce qu’il voit : un partage ne se reprend pas. Ne partage que ce que tu acceptes de voir circuler.')}</li>
                <li>${i18n('Envoie le mot de passe par un autre chemin que le fichier (téléphone, SMS) : les deux ensemble dans le même courriel ne protègent rien.')}</li></ul></details></form>`;
        const form = host.querySelector('[data-sh]'), count = () => { const d = branchData(T, tr, Number(form.elements.root.value) || st.id, form.elements.scope.value, Number(form.elements.gens.value) || 6); host.querySelector('[data-sh-n]').textContent = `${i18n(d.people.length > 1 ? '{n} personnes partagées' : '{n} personne partagée', {n: String(d.people.length)})}${d.hidden ? ` · ${i18n(d.hidden > 1 ? '{n} retirées (vivantes ou récentes)' : '{n} retirée (vivantes ou récentes)', {n: String(d.hidden)})}` : ''}`; return d; };
        form.addEventListener('change', count); count();
        T.actions(host, {primary: {label: i18n('🔗 Fabriquer le fichier à partager'), attrs: 'data-sh-go', run: () => form.requestSubmit()}});
        const pwI = form.elements.pw, force = () => { const [w, txt] = strength(pwI.value); host.querySelector('[data-sh-force]').textContent = w ? i18n('Force : {w}. {txt}', {w: i18n(w, {ctx: 'force'}), txt}) : ''; pwI.disabled = form.elements.nopw.checked; };
        pwI.addEventListener('input', force); form.elements.nopw.addEventListener('change', force);
        host.addEventListener('click', e => {
            if (e.target.closest('[data-sh-gen]')) { pwI.value = makePassword(); pwI.type = 'text'; host.querySelector('[data-sh-eye]').setAttribute('aria-pressed', 'true'); form.elements.nopw.checked = false; force(); }
            const eye = e.target.closest('[data-sh-eye]'); if (eye) { const on = pwI.type === 'password'; pwI.type = on ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(on)); }
            if (e.target.closest('[data-sh-copy]') && pwI.value) navigator.clipboard?.writeText(pwI.value).then(() => T.toast(i18n('Mot de passe copié.')), () => {});
        });
        form.addEventListener('submit', async e => { e.preventDefault(); const d = count(); if (!d.people.length) return T.fail(form.elements.root, i18n('Personne à partager dans cette branche.'));
            if (!form.elements.nopw.checked && !pwI.value) return T.fail(pwI, i18n('Choisis un mot de passe (ou « 🎲 En proposer un »), ou coche « Sans mot de passe ».'));
            if (!form.elements.nopw.checked && strength(pwI.value)[0] === 'faible' && !await A().confirmBox(i18n('Ce mot de passe est court : quelqu’un d’obstiné pourrait le trouver en essayant beaucoup de mots de passe. Fabriquer le fichier quand même ?'), {title: i18n('Mot de passe faible'), okLabel: i18n('Oui, quand même')})) return;
            if (!form.elements.exp.value) return window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(form.elements.exp, i18n('Choisis jusqu’à quand le partage est valable.')) : T.toast(i18n('Choisis jusqu’à quand le partage est valable.'), 'error');
            const root = tr.byId.get(Number(form.elements.root.value)), hiddenRoot = !root || root.living || root.priv || root.sh; // une racine vivante ou confidentielle : son nom ne sort pas
            const exp = new Date(form.elements.exp.value + 'T23:59:59').getTime(), title = hiddenRoot ? i18n('Une branche de la famille — partagée par la famille') : i18n('La branche {name} — partagée par la famille', {name: root.last || T.name(root)}), pw = form.elements.nopw.checked ? '' : pwI.value;
            const body = {exp, title, people: ext.tresorShareClean ? ext.tresorShareClean('people', d.people) : d.people} /* ⚙ « Ce qui part au partage » */, html = shareHtml(title, exp, pw ? await encrypt(JSON.stringify(body), pw) : body, !!pw);
            T.download(`partage-${pw || hiddenRoot ? 'branche' : (root.last || 'branche').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}-jusqu-au-${form.elements.exp.value}.html`, new Blob([html], {type: 'text/html'})); ext.tresorShare.last = html;
            await T.save({kind: 'share', person_id: root?.id || null, title, open_at: form.elements.exp.value, data: {people: d.people.length, locked: !!pw}}); T.toast(i18n('Fichier prêt : envoie-le, et donne le mot de passe à part.'), 'success'); });
    }
    F.push({key: 'partage', group: 'outils', icon: '🔗', title: 'Partager une branche (pour un temps)', desc: 'Un fichier à envoyer à un cousin : la branche sans les vivants, protégée par un mot de passe, qui expire à la date choisie.', render: renderShare});
    ext.tresorShare = {branchData, shareHtml, encrypt, makePassword, strength};
})();
