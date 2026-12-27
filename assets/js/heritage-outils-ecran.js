/**
 * 🛠️ Écran « Outils de modification » et outils en double (maquette validée : maquette-outils-ecran.html, points 1 à 6 et A à F).
 * Ce fichier apporte à heritage-edittools.js (chargé avant) :
 *  - 🗂 les familles d'onglets (Image, Son et vidéo, Texte et pages, Cartes et arbres, Données, Famille et événements) ;
 *    « Tous à plat (comme avant) » reste possible (genealogie-edittools-display) ; un outil peut changer de famille (⚙️ Ranger) ;
 *  - ⭐ favoris, 🏷 étiquettes colorées, 🕘 dernière ouverture (dans la base : lib/outils_ecran.php, routes oe_*) ;
 *  - 🔎 « Chercher dans tous mes projets » : la liste standard sous une barre (LCNDA_PICKER.pickerSuggest) ;
 *  - ⧉ Dupliquer, ⤓ Exporter le projet (.lcnda-projet), ⤒ Importer un projet — pour chaque outil qui a des projets ;
 *  - D 🎬 « Faire une vidéo » (6 cartes qui orientent) et la boîte commune « ⤓ Exporter la vidéo » (genealogie-video-export) ;
 *  - E 📖 « Récit d'une vie » : un seul générateur (qui, longueur, ton, aperçu) — le texte est celui de la biographie de l'app
 *    (lib/biographie.php, mêmes règles pour les vivants et le confidentiel) — puis Diaporama, Traitement de texte ou Film ;
 *  - C 🎧 Son : Rapide / Simple / Studio (soundModeSeg, soundMode) ;
 *  - B ↗ Carte ⇄ Cartes à dessiner (une copie : mêmes lieux, même cadrage, même fond) et la liste commune des fonds de carte.
 * Essai : tests/test-outils-ecran.js
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A()?.toast?.(...a);
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const ls = {get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }};
    const kiosk = () => !!(A()?.state?.kiosk || document.documentElement.dataset.kiosk === '1' || document.body?.classList.contains('kiosk-mode'));

    /* ═════════ 🗂 Les familles d'onglets ═════════ */
    const DISPLAY_KEY = 'genealogie-edittools-display';
    const FAMILIES = [
        {key: 'img', icon: '🖼️', label: 'Image', tools: ['retouch', 'vector', 'collage', 'photocmp', 'enquete_photo', 'scanner', 'revealer', 'measure', 'seals']},
        {key: 'av', icon: '🎬', label: 'Son et vidéo', tools: ['_video', 'audio', 'montage', 'slideshow', 'anim']},
        {key: 'txt', icon: '📝', label: 'Texte et pages', tools: ['textdoc', 'layout', 'pdf', 'acts', 'ecriture', 'website']},
        {key: 'map', icon: '🗺️', label: 'Cartes et arbres', tools: ['maps', 'cartelibre', 'decortree', 'house']},
        {key: 'data', icon: '📊', label: 'Données', tools: ['sheet', 'boards', 'rapports', 'traitements', 'lot', 'convertisseur']}, // 🔄 Convertisseur : app-convertir.js
        {key: 'fam', icon: '🎉', label: 'Famille et événements', tools: ['cousinade', 'cards']},
    ];
    const OTHER = {key: 'other', icon: '🧩', label: 'Autres outils'};
    const CROSS = [{key: '_recent', icon: '🕘', label: 'Récents', title: 'Récents (tous les outils)'}, {key: '_fav', icon: '⭐', label: 'Favoris', title: 'Favoris (tous les outils)'}];
    const display = () => (ls.get(DISPLAY_KEY, 'fam') === 'flat' ? 'flat' : 'fam');
    const setDisplay = v => ls.set(DISPLAY_KEY, v === 'flat' ? 'flat' : 'fam');
    const defaultFam = key => FAMILIES.find(f => f.tools.includes(key))?.key || 'other';
    /** la famille d'un outil (⚙️ Ranger peut le déplacer : prefs.fam = {clé: famille}) */
    const famOf = (key, prefs = {}) => { const f = prefs?.fam?.[key]; return f && (FAMILIES.some(x => x.key === f) || f === 'other') ? f : defaultFam(key); };
    /** les familles dans l'ordre choisi (⚙️ Ranger les outils : prefs.famOrder = [clé, …]) ; celles qui n'y sont pas gardent leur place d'origine, après */
    const famList = (prefs = {}) => { const all = [...FAMILIES, OTHER], o = Array.isArray(prefs?.famOrder) ? prefs.famOrder : []; return [...o.map(k => all.find(f => f.key === k)).filter((f, i, a) => f && a.indexOf(f) === i), ...all.filter(f => !o.includes(f.key))]; };

    /* ═════════ 🎬 la page « Faire une vidéo » (un onglet sans projets) ═════════ */
    const HUB = [
        {q: '📽️ Faire défiler des photos avec de la musique', d: 'Effet zoom doux, titres, musique qui baisse quand on parle.', go: 'Diaporama', k: 'slideshow'},
        {q: '📖 Raconter la vie d’un ancêtre', d: 'Un film fait à partir de sa fiche : naissance, mariage, métiers, lieux.', go: 'Récit d’une vie', k: 'recit'},
        {q: '✂️ Couper et assembler des vidéos', d: 'Films de famille, interviews, cassettes numérisées.', go: 'Montage vidéo', k: 'montage'},
        {q: '🪄 Animer une carte, un arbre, un graphique', d: 'Les migrations des DURAND qui se dessinent, l’arbre qui pousse.', go: 'Studio d’animation', k: 'anim'},
        {q: '🏠 Visiter une maison de famille', d: 'Une promenade filmée dans le plan 3D.', go: 'Maison', k: 'house'},
        {q: '🎤 Une présentation pour la cousinade', d: 'Des diapos que tu fais défiler en parlant, ou enregistrées avec ta voix.', go: 'Présentation (Keynote)', k: 'keynote'},
    ];
    const VIDEO_TOOL = {key: '_video', icon: '🎬', label: 'Faire une vidéo', hub: true, what: 'vidéo', createLabel: '＋ Faire une vidéo', load: async () => []};
    function hubHtml() {
        return `<div class="h-oe-hub"><p class="muted">${esc(i18n('Que veux-tu faire ?'))}</p><div class="h-oe-hubcards">${HUB.map(c => `<div class="h-oe-hubcard"><span class="h-oe-q">${esc(i18n(c.q))}</span><span class="muted small">${esc(i18n(c.d))}</span><button type="button" class="button small secondary h-oe-go" data-oe-hub="${c.k}">${esc(i18n(c.go))} →</button></div>`).join('')}</div>
            <div class="h-oe-hubfoot"><button type="button" class="button small secondary" data-oe-vexport>⤓ ${esc(i18n('Exporter la vidéo : réglages communs'))}</button><span class="muted small">${esc(i18n('Les 5 outils vidéo gardent leurs frises, leurs projets et leurs exports ; ces réglages sont proposés d’office là où c’est possible.'))}</span></div></div>`;
    }
    async function hubGo(k, again) {
        if (k === 'slideshow') return ext.openSlideshow ? ext.openSlideshow({onSaved: again, onClose: again}) : toast(i18n('Le diaporama n’est pas chargé.'), 'error');
        if (k === 'keynote') return ext.newPresentation ? ext.newPresentation({onSaved: again, onClose: again}) : toast(i18n('La présentation n’est pas chargée.'), 'error');
        if (k === 'recit') return lifeStory.open({target: 'film'});
        if (k === 'montage') return ext.newMontage ? ext.newMontage(again) : toast(i18n('Le montage vidéo n’est pas chargé.'), 'error');
        if (k === 'anim') return ext.openAnimStudio ? ext.openAnimStudio({template: 'grandfilm', onClose: again}) : toast(i18n('Le Studio d’animation n’est pas chargé.'), 'error');
        if (k === 'house') return ext.openEditToolTab?.('house');
    }
    ext.openVideoHub = () => ext.openEditToolTab?.('_video');

    /* ── ⤓ Exporter la vidéo : la boîte commune (format, taille, sous-titres, musique sous la voix) ── */
    const VKEY = 'genealogie-video-export';
    const VFMT = ['mp4', 'gif', 'mp3', 'webm', 'webm-av1', 'webp-anim', 'apng', 'png-zip', 'ogg', 'wav', 'flac']; // 🔄 les formats de plus : app-convertir.js (ext.videoFinish)
    const videoPrefs = () => { try { const v = JSON.parse(ls.get(VKEY, '{}')); return v && typeof v === 'object' ? {format: VFMT.includes(v.format) ? v.format : 'mp4', size: [480, 720, 1080, 2160].includes(Number(v.size)) ? Number(v.size) : 1080, subs: ['file', 'burn', 'none'].includes(v.subs) ? v.subs : 'file', duck: v.duck !== false, saved: true} : null; } catch (_) { return null; } };
    /** ⚙️ les réglages avancés gardés à part (images par seconde, qualité, débit du son) : {fps, quality, akbps} */
    const videoAdv = () => { try { const a = JSON.parse(ls.get(VKEY, '{}'))?.adv || {}; return {fps: [0, 24, 25, 30, 60].includes(Number(a.fps)) ? Number(a.fps) : 0, quality: Math.min(10, Math.max(1, Number(a.quality) || 5)), akbps: [0, 96, 128, 192].includes(Number(a.akbps)) ? Number(a.akbps) : 128, open: !!a.open}; } catch (_) { return {fps: 0, quality: 5, akbps: 128, open: false}; } };
    const VDEF = {format: 'mp4', size: 1080, subs: 'file', duck: true};
    /** la ligne « ✓ avantage · ✗ inconvénient » d'un format (le catalogue de app-convertir-formats.js) */
    const proCon = id => { const CV = window.LCNDA_CONVERT, f = CV?.OUT.video.find(x => x.id === id); return f ? CV.proCon(f) : ''; };
    /** videoExportBox({title, eyebrow, formats, save, all}) → Promise<{format, size, subs, duck, fps, quality, akbps}|null> ; save : retenir comme réglage commun ;
     *  all : tous les formats (WebM AV1, WebP animé, APNG, images, son seul Opus / WAV / FLAC) — l'outil fabrique alors une vidéo, puis ext.videoFinish(blob, choix) */
    function videoExportBox({title = '', eyebrow = '', formats = ['mp4', 'gif', 'mp3'], save = true, okLabel = '', all = false} = {}) {
        const p = {...VDEF, ...(videoPrefs() || {})}, adv = videoAdv();
        if (all) formats = VFMT.slice();
        const F = {mp4: i18n('Vidéo MP4'), webm: 'WebM', gif: i18n('GIF animé'), mp3: i18n('Son seul (MP3)'), 'webm-av1': 'WebM (AV1)', 'webp-anim': i18n('WebP animé'), apng: i18n('APNG (PNG animé)'), 'png-zip': i18n('Images PNG (une par seconde)'), ogg: i18n('Son seul : Opus (.ogg)'), wav: i18n('Son seul : WAV'), flac: i18n('Son seul : FLAC')};
        return new Promise(res => { let done = false;
            ext.openDialog({eyebrow: eyebrow || i18n('LES 5 OUTILS VIDÉO'), title: `⤓ ${i18n('Exporter la vidéo')}${title ? ` · ${title}` : ''}`, submitLabel: okLabel || i18n('Exporter'),
                body: `<div class="h-oe-grid3"><label class="h-oe-f"><span>${esc(i18n('Format'))}</span><select name="format">${formats.map(f => `<option value="${f}" ${p.format === f ? 'selected' : ''}>${esc(F[f] || f)}</option>`).join('')}</select><small class="muted h-oe-pc" data-oe-pc></small></label>
                    <label class="h-oe-f"><span>${esc(i18n('Taille'))}</span><select name="size"><option value="1080" ${p.size === 1080 ? 'selected' : ''}>${esc(i18n('Pour la télé (1080p)'))}</option><option value="720" ${p.size === 720 ? 'selected' : ''}>${esc(i18n('Pour envoyer (720p)'))}</option><option value="480" ${p.size === 480 ? 'selected' : ''}>${esc(i18n('Pour un téléphone (480p)'))}</option><option value="2160" ${p.size === 2160 ? 'selected' : ''}>${esc(i18n('4K (2160p, si la source le permet)'))}</option></select></label>
                    <label class="h-oe-f"><span>${esc(i18n('Sous-titres'))}</span><select name="subs"><option value="file" ${p.subs === 'file' ? 'selected' : ''}>${esc(i18n('Dans un fichier à part'))}</option><option value="burn" ${p.subs === 'burn' ? 'selected' : ''}>${esc(i18n('Incrustés'))}</option><option value="none" ${p.subs === 'none' ? 'selected' : ''}>${esc(i18n('Aucun'))}</option></select></label></div>
                    <label class="checkbox-line"><input type="checkbox" name="duck" ${p.duck ? 'checked' : ''}> ${esc(i18n('Baisser la musique quand quelqu’un parle (réglage commun)'))}</label>
                    <details class="h-oe-vadv" ${adv.open ? 'open' : ''}><summary>⚙️ ${esc(i18n('Réglages avancés'))}</summary><div class="h-oe-grid3">
                        <label class="h-oe-f"><span>${esc(i18n('Images par seconde'))}</span><select name="fps">${[[0, i18n('Comme l’outil')], [24, '24'], [25, '25'], [30, '30'], [60, '60']].map(([v, l]) => `<option value="${v}" ${adv.fps === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><small class="muted">${esc(i18n('25 ou 30 : un film normal. 60 : plus fluide, deux fois plus lourd.'))}</small></label>
                        <label class="h-oe-f"><span>${esc(i18n('Qualité'))} <output>${adv.quality}</output></span><input type="range" name="quality" min="1" max="10" value="${adv.quality}"><small class="muted">${esc(i18n('1 : très léger, flou. 10 : très fidèle, lourd. 5 convient presque toujours.'))}</small></label>
                        <label class="h-oe-f"><span>${esc(i18n('Son'))}</span><select name="akbps">${[[0, i18n('Sans son')], [96, '96 kb/s'], [128, '128 kb/s'], [192, '192 kb/s']].map(([v, l]) => `<option value="${v}" ${adv.akbps === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><small class="muted">${esc(i18n('Le débit du son : 128 kb/s pour la musique, 96 pour une voix.'))}</small></label></div></details>`,
                onOpen: dg => { dg.classList.add('h-oe-vexp'); dg.addEventListener('close', () => { if (!done) res(null); }, {once: true});
                    const sel = dg.querySelector('[name="format"]'), pc = dg.querySelector('[data-oe-pc]'), show = () => { pc.textContent = proCon(sel.value); }; sel.addEventListener('change', show); show();
                    dg.querySelector('[name="quality"]').addEventListener('input', e => { e.target.parentElement.querySelector('output').textContent = e.target.value; }); },
                onSubmit: f => { const o = {format: f.elements.format.value, size: Number(f.elements.size.value), subs: f.elements.subs.value, duck: f.elements.duck.checked};
                    const a = {fps: Number(f.elements.fps.value) || 0, quality: Number(f.elements.quality.value) || 5, akbps: Number(f.elements.akbps.value), open: !!f.querySelector('.h-oe-vadv')?.open};
                    if (save) ls.set(VKEY, JSON.stringify({...o, adv: a})); done = true; res({...o, fps: a.fps, quality: a.quality, akbps: a.akbps}); }}); });
    }
    ext.videoExportBox = videoExportBox;
    ext.videoExportAdv = () => videoAdv();
    /** une vidéo déjà fabriquée par un outil (WebM ou MP4) → le format choisi dans la boîte (app-convertir.js) : {blob, name} */
    ext.videoFinish = async (blob, choice = {}, name = 'video') => {
        const ext0 = /mp4/.test(blob.type) ? 'mp4' : 'webm', fmt = choice.format || 'mp4';
        if (fmt === ext0 || (fmt === 'webm' && ext0 === 'webm')) return {blob, name: `${name}.${ext0}`};
        if (!ext.convert) throw new Error(i18n('Le convertisseur n’est pas chargé.'));
        const it = ext.convert.fromBlob(blob, `${name}.${ext0}`, 'tool'); await ext.convert.probe(it);
        const CV = window.LCNDA_CONVERT, s = CV.settings('video', {mode: 'format', out: fmt, info: {...it.info, bytes: it.bytes}, caps: await ext.convert.caps(), advOpen: true, adv: {height: Math.min(choice.size || 0, it.info.h || 0) || 0, fps: choice.fps || 0, quality: choice.quality || 5, akbps: choice.akbps ?? 128}});
        const notes = [], out = await ext.convert.run.video(it, s, notes, {stop: false, progress: choice.onProgress || null});
        notes.forEach(n => toast(n));
        return out[0];
    };
    ext.videoExportPrefs = () => videoPrefs(); // null tant que rien n'a été choisi dans la boîte : les outils gardent alors leurs réglages à eux

    /* ═════════ ⭐ 🏷 🕘 : les données de la base ═════════ */
    let META = null, metaP = null;
    const mkey = (tool, pid) => `${tool}:${Number(pid)}`;
    async function loadMeta(force = false) {
        if (META && !force) return META;
        if (!metaP || force) metaP = api('oe_meta').then(r => { META = {items: new Map((r.items || []).map(x => [mkey(x.tool, x.pid), x])), tags: r.tags || []}; return META; }).catch(() => { META = {items: new Map(), tags: []}; return META; }).finally(() => { metaP = null; });
        return metaP;
    }
    const metaOf = (tool, pid) => META?.items.get(mkey(tool, pid)) || {fav: false, tags: [], opened_at: ''};
    const tagColor = name => META?.tags.find(t => t.name === name)?.color || '#0066cc';
    const setLocal = (list, fn) => list.forEach(({tool, pid}) => { const k = mkey(tool, pid), m = {...metaOf(tool, pid), tool, pid}; fn(m); META.items.set(k, m); });
    async function setFav(list, on) { await loadMeta(); await post('oe_write', {op: 'fav', items: list, fav: !!on}); setLocal(list, m => { m.fav = !!on; }); }
    async function tag(list, {add = '', remove = '', color = ''} = {}) {
        await loadMeta(); const r = await post('oe_write', {op: 'tag', items: list, add, remove, color});
        if (add && !META.tags.some(t => t.name === add)) META.tags.push({name: add, color: color || '#0066cc'});
        setLocal(list, m => { m.tags = (m.tags || []).filter(t => t !== remove); if (add && !m.tags.includes(add)) m.tags.push(add); });
        return r;
    }
    async function opened(tool, pid) { try { await loadMeta(); await post('oe_write', {op: 'opened', tool, pid}); setLocal([{tool, pid}], m => { m.opened_at = new Date().toISOString().slice(0, 19).replace('T', ' '); }); } catch (_) {} }
    async function deleteTag(name) {
        const r = await post('oe_write', {op: 'tagdel', name}); await loadMeta(true);
        A().undoToast ? A().undoToast(i18n('Étiquette « {name} » retirée', {name}), {icon: '🏷', undo: async () => { await post('oe_write', {op: 'tagback', name, color: r.color, items: r.items}); await loadMeta(true); ext.refreshEditTools?.(); }}) : toast(i18n('Étiquette retirée.'));
    }

    /** ＋ Nouvelle étiquette (sans projet coché) : son nom et sa couleur */
    function newTag(onDone) {
        const U = UI();
        ext.openDialog({eyebrow: i18n('ÉTIQUETTES'), title: `＋ ${i18n('Nouvelle étiquette')}`, submitLabel: i18n('Créer'),
            body: `<div class="h-oe-newtag"><label class="h-oe-f"><span>${esc(i18n('Nom'))}</span><input name="newtag" maxlength="40" required placeholder="${esc(i18n('ex. : À finir'))}"></label><span class="h-oe-f"><span>${esc(i18n('Couleur'))}</span><span data-oe-color></span></span></div><p class="muted small">${esc(i18n('Ensuite : coche des projets, puis « 🏷 Étiqueter ».'))}</p>`,
            onOpen: dg => { const slot = dg.querySelector('[data-oe-color]'), cf = U?.colorField ? U.colorField({name: 'tagcolor', value: ['#c0392b', '#1e8449', '#7d3c98', '#0066cc', '#b35c00'][(META?.tags.length || 0) % 5], compact: true}) : null; if (cf) slot.appendChild(cf); else slot.innerHTML = '<input type="color" name="tagcolor" value="#0066cc">'; },
            onSubmit: async f => { const name = f.elements.newtag.value.trim(); if (!name) return UI()?.fail ? UI().fail(f.elements.newtag, i18n('Écris le nom de l’étiquette.')) : false;
                await loadMeta(); const color = f.querySelector('[name=tagcolor]')?.value || '#0066cc'; await post('oe_write', {op: 'tagdef', name, color});
                if (!META.tags.some(t => t.name === name)) META.tags.push({name, color}); toast(i18n('Étiquette « {name} » créée.', {name})); onDone?.(); }});
    }
    /** 🏷 Étiqueter : choisir une étiquette (ou en créer une, avec sa couleur), l'ajouter ou la retirer */
    async function tagDialog(list, onDone) {
        await loadMeta();
        const all = META.tags, U = UI(), on = new Set(all.filter(t => list.every(x => metaOf(x.tool, x.pid).tags.includes(t.name))).map(t => t.name));
        ext.openDialog({eyebrow: i18n('ÉTIQUETTES'), title: `🏷 ${i18n('Étiqueter')} · ${A().plural(list.length, 'projet')}`, submitLabel: i18n('Enregistrer'),
            body: `<p class="muted">${esc(i18n('De petits mots à toi (« Cousinade 2027 », « À finir », « Pour Mamie ») pour retrouver tes projets.'))}</p>
                <div class="h-oe-taglist" data-oe-tl>${all.length ? all.map(t => `<label class="h-oe-tagline"><input type="checkbox" value="${esc(t.name)}" ${on.has(t.name) ? 'checked' : ''}><span class="h-oe-tag" style="--tc:${esc(t.color)}">${esc(t.name)}</span><button type="button" class="icon-button small" data-oe-tagdel="${esc(t.name)}" title="${esc(i18n('Retirer cette étiquette partout'))}" aria-label="${esc(i18n('Retirer cette étiquette partout'))}">🗑</button></label>`).join('') : `<p class="muted small">${esc(i18n('Pas encore d’étiquette : crée la première ci-dessous.'))}</p>`}</div>
                <div class="h-oe-newtag"><label class="h-oe-f"><span>${esc(i18n('Nouvelle étiquette'))}</span><input name="newtag" maxlength="40" placeholder="${esc(i18n('ex. : À finir'))}"></label><span class="h-oe-f"><span>${esc(i18n('Couleur'))}</span><span data-oe-color></span></span></div>`,
            onOpen: dg => {
                const cf = U?.colorField ? U.colorField({name: 'tagcolor', value: ['#c0392b', '#1e8449', '#7d3c98', '#0066cc', '#b35c00'][all.length % 5], compact: true}) : null;
                const slot = dg.querySelector('[data-oe-color]'); if (cf) slot.appendChild(cf); else slot.innerHTML = '<input type="color" name="tagcolor" value="#0066cc">';
                dg.addEventListener('click', async e => { const b = e.target.closest('[data-oe-tagdel]'); if (!b) return; e.preventDefault(); dg.close(); await deleteTag(b.dataset.oeTagdel); onDone?.(); });
            },
            onSubmit: async f => {
                const nt = f.elements.newtag.value.trim(), color = f.querySelector('[name=tagcolor]')?.value || '#0066cc';
                const want = new Set([...f.querySelectorAll('[data-oe-tl] input:checked')].map(x => x.value)); if (nt) want.add(nt);
                for (const t of all) { if (on.has(t.name) && !want.has(t.name)) await tag(list, {remove: t.name}); }
                for (const t of want) { if (!on.has(t)) await tag(list, {add: t, color: t === nt ? color : tagColor(t)}); }
                onDone?.();
            }});
    }

    /* ═════════ tous les projets de tous les outils (Récents, Favoris, recherche) ═════════ */
    let ALL = null, allAt = 0;
    async function loadAll(tools, force = false) {
        if (ALL && !force && Date.now() - allAt < 20000) return ALL;
        await loadMeta();
        const parts = await Promise.all(tools.filter(t => !t.hub).map(t => Promise.resolve().then(() => t.load()).then(rows => (rows || []).map(r => ({...r, tool: t.key}))).catch(() => [])));
        ALL = parts.flat(); allAt = Date.now(); return ALL;
    }
    const forgetAll = () => { ALL = null; };

    /** 🔎 « Chercher dans tous mes projets » : la liste standard (pickerSuggest), groupes « Outils » et « Projets » */
    function attachGlobalSearch(input, {tools, onTool, onProject}) {
        const P = window.LCNDA_PICKER; if (!P?.pickerSuggest || !input) return null;
        const fold = s => String(s ?? '').toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '');
        const sg = P.pickerSuggest(input, {
            ask: () => { const q = input.value.trim(); return q ? {kind: 'editproject', q, min: 1} : null; },
            fetch: async ask => {
                const list = tools(), all = await loadAll(list), words = fold(ask.q).split(/\s+/).filter(Boolean);
                const byKey = Object.fromEntries(list.map(t => [t.key, t]));
                const hitT = list.filter(t => words.every(w => fold(`${i18n(t.label)} ${t.label} ${t.aka || ''} ${t.aka ? i18n(t.aka) : ''}`).includes(w))).slice(0, 6).map(t => ({kind: 'edittool', id: t.key, title: i18n(t.label), icon: t.icon, meta: t.subtitle ? i18n(t.subtitle) : '', group: 'tools', tool: t.key}));
                const hitP = all.filter(r => { const m = metaOf(r.tool, r.id), t = byKey[r.tool]; return words.every(w => fold(`${r.name} ${r.info || ''} ${t ? i18n(t.label) : ''} ${(m.tags || []).join(' ')}`).includes(w)); })
                    .slice(0, 30).map(r => { const t = byKey[r.tool]; return {kind: 'editproject', id: mkey(r.tool, r.id), title: r.name, icon: t?.icon || '🗂️', meta: [t ? i18n(t.label) : '', r.info || ''].filter(Boolean).join(' · '), badge: metaOf(r.tool, r.id).fav ? '⭐' : '', group: 'projects', tool: r.tool, pid: r.id}; });
                const groups = [];
                if (hitT.length) groups.push({kind: 'edittool', key: 'tools', label: i18n('Outils'), total: hitT.length, items: hitT});
                if (hitP.length) groups.push({kind: 'editproject', key: 'projects', label: i18n('Projets'), total: hitP.length, items: hitP});
                if (!groups.length) groups.push({kind: 'editproject', key: 'none', label: '', total: 1, items: [{kind: 'editproject', id: '_none', title: i18n('Aucun projet pour « {q} »', {q: ask.q}), icon: '🔎', meta: i18n('Vérifie l’orthographe, ou cherche un autre mot.'), none: true}]});
                return {groups, head: i18n('{n} trouvés', {n: String(hitT.length + hitP.length)})};
            },
            onPick: it => { if (it.none) return; input.value = ''; if (it.kind === 'edittool') onTool?.(it.tool); else onProject?.(it.tool, it.pid); },
        });
        input.addEventListener('input', () => sg.refresh());
        input.addEventListener('focus', () => { if (input.value.trim()) sg.refresh(); loadAll(tools()).catch(() => {}); });
        return sg;
    }

    /* ═════════ ⧉ Dupliquer, ⤓ Exporter, ⤒ Importer ═════════ */
    const SERVER_DUP = new Set(['montage', 'audio', 'retouch', 'vector', 'maps', 'decortree', 'cards', 'seals', 'layout', 'house', 'slideshow', 'sheet', 'photocmp', 'collage', 'ecriture',
        'scanner', 'revealer', 'measure', 'pdf', 'textdoc', 'website', 'anim', 'acts', 'cartelibre', 'boards', 'cousinade', 'rapports', 'traitements']);
    const LOT_KEY = 'genealogie-traitements-lot';
    const lotList = () => { try { const v = JSON.parse(localStorage.getItem(LOT_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
    const lotSave = v => { try { localStorage.setItem(LOT_KEY, JSON.stringify(v.slice(0, 80))); return true; } catch (_) { return false; } };
    /** ce que l'outil sait faire de ses projets : '' = oui ; sinon l'explication (bouton grisé) */
    function canDup(t) { if (!t || t.hub) return i18n('Pas de projets ici.'); if (typeof t.duplicate === 'function' || SERVER_DUP.has(t.key) || t.key === 'lot') return ''; return i18n('Cet outil ne range pas encore ses projets d’une façon que l’app sait copier.'); }
    function canExport(t) { if (kiosk()) return i18n('Mode consultation : les projets ne sortent pas de l’app.'); return canDup(t); }
    const slug = s => String(s || 'projet').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'projet';
    const download = (text, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };
    async function duplicate(t, row) {
        const why = canDup(t); if (why) throw new Error(why);
        if (typeof t.duplicate === 'function') return t.duplicate(row);
        if (t.key === 'lot') { const l = lotList(), x = l[row.id - 1]; if (!x) throw new Error(i18n('Projet introuvable.')); l.splice(row.id, 0, {...JSON.parse(JSON.stringify(x)), name: `${x.name} (${i18n('copie')})`.slice(0, 60), date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}); lotSave(l); return {id: row.id + 1, name: l[row.id].name}; }
        return post('oe_dup', {tool: t.key, id: row.id});
    }
    async function exportProject(t, row) {
        const why = canExport(t); if (why) throw new Error(why);
        if (t.key === 'rapports' || t.key === 'traitements') { const pkg = await api('rt_export', {id: row.id}); download(JSON.stringify(pkg, null, 1), `${slug(pkg.name)}.lcnda-rapport`); return; } // existait déjà (heritage-rapports.js)
        if (t.key === 'lot') { const x = lotList()[row.id - 1]; if (!x) throw new Error(i18n('Projet introuvable.')); download(JSON.stringify({format: 'lcnda-projet', version: 1, tool: 'lot', name: x.name, row: {name: x.name, recipe: x.recipe}}, null, 1), `${slug(x.name)}.lcnda-projet`); return; }
        const pkg = await api('oe_export', {tool: t.key, id: row.id});
        download(JSON.stringify(pkg), `${slug(pkg.name || row.name)}.lcnda-projet`);
        if (pkg.private_note) toast(i18n('« {name} » : ce fichier contient les adresses, téléphones ou e-mails de personnes vivantes. Ne le partage pas.', {name: pkg.name || row.name}), 'error'); // 🔒 prévenir (lib/outils_ecran.php)
    }
    async function exportMany(tools, rows) {
        let n = 0; const skipped = [];
        for (const r of rows) { const t = tools.find(x => x.key === r.tool); try { await exportProject(t, r); n++; } catch (e) { skipped.push(`${r.name} : ${e.message}`); } }
        if (n) toast(i18n('{what} : un fichier par projet, à réimporter avec « ⤒ Importer un projet ».', {what: A().plural(n, 'projet exporté', 'projets exportés')}));
        if (skipped.length) toast(skipped.slice(0, 3).join(' · '), 'error');
    }
    /** ⤒ un ou plusieurs fichiers .lcnda-projet (ou .lcnda-rapport) → de nouveaux projets */
    function importProjects(onDone) {
        const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = '.lcnda-projet,.lcnda-rapport,application/json';
        inp.addEventListener('change', async () => {
            const made = [];
            for (const f of inp.files) {
                try {
                    if (f.size > 40e6) throw new Error(i18n('fichier trop gros'));
                    const text = await f.text();
                    if (/\.lcnda-rapport$/i.test(f.name)) { const r = await post('rt_import', {json: text}); made.push({tool: r.kind === 'recipe' ? 'traitements' : 'rapports', id: r.id, name: f.name}); continue; }
                    let j = null; try { j = JSON.parse(text); } catch (_) {} // pas du JSON : le serveur le dit avec des mots
                    if (j?.format === 'lcnda-projet' && j.tool === 'lot') { if (!j.row?.recipe || typeof j.row.name !== 'string') throw new Error(i18n('recette illisible')); const l = lotList(); l.push({name: j.row.name.slice(0, 60), date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), recipe: j.row.recipe}); lotSave(l); made.push({tool: 'lot', id: l.length, name: j.row.name}); continue; }
                    const r = await post('oe_import', {json: text}); made.push({tool: r.tool, id: r.id, name: r.name});
                } catch (e) { toast(`${f.name} : ${e.message}`, 'error'); }
            }
            if (made.length) { forgetAll(); toast(i18n('{what} : « {name} »', {what: A().plural(made.length, 'projet importé', 'projets importés'), name: made.map(m => m.name).join('», «')})); onDone?.(made); }
        });
        inp.click();
    }

    /* ═════════ A 🧰 « Voir aussi » : les autres endroits qui corrigent des fiches ═════════ */
    const seeAlsoFiches = () => `<span class="h-oe-see">${esc(i18n('Voir aussi :'))} <button type="button" class="link-button" data-oe-goto="bulk">${esc(i18n('Réglages → Modifications groupées : « Corriger plusieurs fiches »'))}</button> · <button type="button" class="link-button" data-oe-goto="harmonize">${esc(i18n('Harmoniser les variantes'))}</button> · <button type="button" class="link-button" data-oe-goto="places">${esc(i18n('Fusionner les lieux en double'))}</button></span>`;
    ext.seeAlsoFiches = seeAlsoFiches;
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-oe-goto]'); if (!b || !A()) return; e.preventDefault();
        const k = b.dataset.oeGoto; A().state.maintenanceTab = k === 'harmonize' ? 'harmonize' : 'bulk'; A().setModule('maintenance');
        if (k === 'places') setTimeout(() => document.querySelector('#workspace [data-lieux-doublons], #workspace .lieux-doublons, #workspace [id*="doublon"]')?.scrollIntoView({behavior: 'smooth', block: 'start'}), 900); });

    /* ═════════ E 📖 Récit d'une vie : un seul générateur ═════════ */
    const RKEY = 'genealogie-recit-vie';
    const lifeStory = {
        prefs() { try { const v = JSON.parse(ls.get(RKEY, '{}')); return {length: ['short', 'normal', 'long'].includes(v?.length) ? v.length : 'normal', tone: ['neutral', 'warm'].includes(v?.tone) ? v.tone : 'neutral'}; } catch (_) { return {length: 'normal', tone: 'neutral'}; } },
        /** le texte (celui de l'app, mêmes règles pour les vivants et le confidentiel) : {text, paragraphs, own} */
        async text(pid, o = lifeStory.prefs()) { const r = await api('biography', {id: pid, length: o.length, tone: o.tone}); const clean = s => String(s || '').split(/\n\s*Notes :/)[0].trim(); return {text: clean(r.generated), own: clean(r.own), paragraphs: (r.paragraphs || []).map(p => (typeof p === 'string' ? p : p?.text || '')).filter(Boolean)}; },
        /** 🔒 sans les phrases tirées d'un événement confidentiel (comme bio_strip_private de lib/biographie.php) : pour ce qui sort de la fiche (film, copie) */
        strip: t => String(t || '').replace(/🔒[^\n]*?(?:\.(?=\s|$)|(?=\n)|$)[ \t]*/gu, '').replace(/[ \t]+\n/g, '\n').trim(),
        /** la fenêtre : qui, longueur, ton, aperçu, puis « Utiliser dans » */
        open({personId = 0, target = ''} = {}) {
            const P = window.LCNDA_PICKER || A(), o = lifeStory.prefs(), cp = Number(personId || A()?.state?.currentPersonId) || 0;
            let pid = cp, seq = 0, last = null;
            ext.openDialog({eyebrow: i18n('UN SEUL GÉNÉRATEUR'), title: `📖 ${i18n('Récit d’une vie')}`, submitLabel: i18n('Fermer'), wide: true,
                body: `<div class="h-oe-recit"><div class="h-pk-solo"><span class="pk-lab">${esc(i18n('Pour qui ?'))}</span>${P.pickerField({name: 'oe_recit_pk', kind: 'person', value: cp || null})}</div>
                    <div class="h-oe-grid3"><label class="h-oe-f"><span>${esc(i18n('Longueur'))}</span><select name="length"><option value="short" ${o.length === 'short' ? 'selected' : ''}>${esc(i18n('Courte (un paragraphe)'))}</option><option value="normal" ${o.length === 'normal' ? 'selected' : ''}>${esc(i18n('Moyenne'))}</option><option value="long" ${o.length === 'long' ? 'selected' : ''}>${esc(i18n('Longue (avec le contexte)'))}</option></select></label>
                    <label class="h-oe-f"><span>${esc(i18n('Ton'))}</span><select name="tone"><option value="neutral" ${o.tone === 'neutral' ? 'selected' : ''}>${esc(i18n('Simple'))}</option><option value="warm" ${o.tone === 'warm' ? 'selected' : ''}>${esc(i18n('Comme un livre'))}</option></select></label></div>
                    <div class="h-oe-out" data-oe-recit-out aria-live="polite"><span class="muted">${esc(i18n('Choisis une personne : son récit s’écrit ici.'))}</span></div>
                    <p class="muted small" data-oe-recit-own hidden>${esc(i18n('Tu as déjà écrit ta version dans la fiche (bloc 📖 Biographie) : c’est elle qui sert partout. L’aperçu montre le texte de l’app.'))}</p>
                    <div class="h-oe-use"${kiosk() ? ' hidden' : ''}><span class="muted small">${esc(i18n('Utiliser dans :'))}</span><button type="button" class="button small secondary" data-oe-use="slideshow">📽️ ${esc(i18n('Diaporama'))}</button><button type="button" class="button small secondary" data-oe-use="text">📝 ${esc(i18n('Texte'))}</button><button type="button" class="button small secondary" data-oe-use="film">🪄 ${esc(i18n('Film'))}</button><button type="button" class="button small secondary" data-oe-use="copy">📋 ${esc(i18n('Copier'))}</button></div>
                    <p class="muted small">${esc(i18n('Le texte vient de la fiche, sans rien inventer : une correction (une date, un métier) se voit partout. Les personnes vivantes et le confidentiel suivent les règles de l’app.'))}</p></div>`,
                onOpen: dg => {
                    dg.classList.add('h-oe-recitdlg'); if (target) dg.querySelector(`[data-oe-use="${target}"]`)?.classList.add('is-suggested');
                    const out = dg.querySelector('[data-oe-recit-out]'), own = dg.querySelector('[data-oe-recit-own]');
                    const opts = () => ({length: dg.querySelector('[name=length]').value, tone: dg.querySelector('[name=tone]').value});
                    const draw = async () => {
                        ls.set(RKEY, JSON.stringify(opts()));
                        if (!pid) { out.innerHTML = `<span class="muted">${esc(i18n('Choisis une personne : son récit s’écrit ici.'))}</span>`; last = null; return; }
                        const my = ++seq; out.innerHTML = `<span class="muted">${esc(i18n('Écriture du récit…'))}</span>`;
                        try { const r = await lifeStory.text(pid, opts()); if (my !== seq) return; last = r; own.hidden = !r.own;
                            out.innerHTML = r.text ? r.text.split(/\n{2,}|\n/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('') : `<span class="muted">${esc(i18n('Rien à raconter pour cette personne.'))}</span>`; }
                        catch (e) { if (my === seq) out.innerHTML = `<span class="muted">${esc(e.message)}</span>`; }
                    };
                    dg.querySelector('[data-oe-recit-pk], .pk')?.closest('.h-pk-solo')?.addEventListener('picker-change', e => { pid = Number(e.detail?.item?.id) || 0; draw(); });
                    dg.addEventListener('change', e => { if (e.target.matches('[name=length], [name=tone]')) draw(); });
                    dg.addEventListener('click', async e => {
                        const b = e.target.closest('[data-oe-use]'); if (!b) return; e.preventDefault();
                        if (!pid) return UI()?.fail ? UI().fail(dg.querySelector('.pk'), i18n('Choisis une personne.')) : toast(i18n('Choisis une personne.'), 'error');
                        const k = b.dataset.oeUse;
                        if (k === 'copy') { const t = lifeStory.strip(last?.own || last?.text || ''); try { await navigator.clipboard.writeText(t); toast(i18n('Récit copié.')); } catch (_) { toast(i18n('Copie impossible : sélectionne le texte à la main.'), 'error'); } return; }
                        dg.close(); await lifeStory.use(k, pid, opts());
                    });
                    if (pid) draw();
                }, onSubmit: () => true});
        },
        /** la suite dans un outil (les anciens boutons restent : ils font la même chose) */
        async use(k, pid, o = lifeStory.prefs()) {
            if (k === 'slideshow') return ext.storyThenOpen ? ext.storyThenOpen({personId: pid}) : toast(i18n('Le diaporama n’est pas chargé.'), 'error');
            if (k === 'text') return ext.textDocTools?.writeAbout ? ext.textDocTools.writeAbout(pid) : toast(i18n('Le traitement de texte n’est pas chargé.'), 'error');
            if (k === 'film') {
                if (!ext.openAnimStudio) return toast(i18n('Le Studio d’animation n’est pas chargé.'), 'error');
                let who = '', secret = false; try { const p = (await api('person', {id: pid})).person; who = A().personName ? A().personName(p) : `${p.first_name || ''} ${p.last_name || ''}`.trim(); secret = p.living_status === 'living' || Number(p.is_private) === 1; } catch (_) {}
                const r = await lifeStory.text(pid, o), S = lifeStory.strip, txt = S(r.own || r.text);
                if (!txt) return toast(i18n('Rien à raconter pour cette personne.'), 'error');
                if (secret) toast(i18n('Personne vivante ou fiche confidentielle : garde ce film pour toi, ne le partage pas sans son accord.'), 'error'); // 🔒 prévenir avant un export
                return ext.openAnimStudio({recit: {title: who || i18n('Récit d’une vie'), paragraphs: (r.own ? S(r.own).split(/\n{2,}|\n/) : (r.paragraphs.length ? r.paragraphs.map(S) : txt.split(/\n{2,}|\n/))).filter(Boolean)}});
            }
        },
    };
    ext.lifeStory = lifeStory;
    // 📖 sur la fiche d'une personne : « Raconter sa vie » (sans toucher app.js)
    ext.afterPerson = ext.afterPerson || [];
    ext.afterPerson.push(detail => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal') return;
        const row = document.querySelector('#workspace .person-hero-actions'); if (!row || row.querySelector('[data-oe-recit-person]')) return;
        row.insertAdjacentHTML('afterbegin', `<button type="button" class="icon-action" data-oe-recit-person="${Number(p.id)}" title="${esc(i18n('📖 Raconter sa vie : un récit tiré de la fiche, pour un diaporama, un texte ou un film'))}" aria-label="${esc(i18n('Raconter sa vie'))}">📖</button>`);
    });
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-oe-recit-person]'); if (!b) return; e.preventDefault(); lifeStory.open({personId: Number(b.dataset.oeRecitPerson)}); });

    /* ═════════ C 🎧 Son : Rapide / Simple / Studio ═════════ */
    const SON = [['rapide', '⚡', 'Rapide', 'Pour nettoyer un son en deux clics : couper le début et la fin, enlever le souffle, monter le volume.'],
        ['simple', '🎧', 'Simple', 'Une seule piste, avec la forme du son : couper, fondu, égaliseur, réduire le bruit.'],
        ['studio', '🎚️', 'Studio', 'Plusieurs pistes (voix, musique, ambiance), effets, mixage, export en qualité archive.']];
    /** le mode qui s'ouvre d'office (le dernier utilisé) */
    function soundMode() { const m = ls.get('genealogie-audio-mode', ''), d = ls.get('genealogie-audio-quick-design', ''); return m === 'studio' ? 'studio' : d === 'new' ? 'rapide' : 'simple'; }
    function setSoundMode(m) {
        if (m === 'studio') ls.set('genealogie-audio-mode', 'studio');
        else { ls.set('genealogie-audio-mode', 'quick'); ls.set('genealogie-audio-quick-design', m === 'rapide' ? 'new' : 'classic'); }
    }
    /** le sélecteur posé en haut des trois éditeurs (cur : 'rapide' | 'simple' | 'studio') ; compact : le mode ouvert avec son nom, les autres en icône (nom au survol) ; full : tous avec leur nom (la liste des projets) */
    const soundModeSeg = (cur, full = false) => `<div class="segmented h-oe-sonseg" role="group" aria-label="${esc(i18n('Mode du son'))}">${SON.map(([k, ic, l]) => `<button type="button" class="${k === cur ? 'is-active' : ''}" data-oe-sonmode="${k}" aria-pressed="${k === cur}" aria-label="${esc(i18n(l))}" title="${esc(k === cur ? i18n('Le mode ouvert') : i18n('Passer en mode {m} sans perdre le travail', {m: i18n(l)}))}">${ic}${k === cur || full ? ` ${esc(i18n(l))}` : ''}</button>`).join('')}</div>`;
    const modeLabel = m => { const x = SON.find(s => s[0] === m); return x ? `${x[1]} ${i18n(x[2])}` : ''; };
    ext.soundModes = {SON, current: soundMode, set: setSoundMode, seg: soundModeSeg, label: modeLabel};

    /* ═════════ B 🗺️ Carte ⇄ 🖌 Cartes à dessiner ═════════ */
    const mercY = lat => Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, lat)) * Math.PI / 360));
    const latOf = y => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180 / Math.PI;
    const walk = (objs, fn) => (objs || []).forEach(o => { fn(o); if (Array.isArray(o.children)) walk(o.children, fn); });
    /** une Carte (document du dessin vectoriel) → une carte libre : même cadrage, mêmes lieux posés, même fond */
    async function mapDocToSpec(doc, name) {
        const CL = ext.carteLibre; if (!CL?.newSpec) throw new Error(i18n('Cartes à dessiner n’est pas chargé.'));
        const g = doc?.map?.geo; if (!g || !Number.isFinite(g.w) || !Number.isFinite(g.n)) throw new Error(i18n('Cette carte n’est pas encore située : pose d’abord un fond de carte d’un lieu.'));
        const W = Number(doc.w) || 1000, H = Number(doc.h) || 700, yN = mercY(g.n), yS = mercY(g.s);
        const points = []; walk(doc.objs, o => { if (o.type !== 'msym') return; const cx = (Number(o.x) || 0) + (Number(o.w) || 0) / 2, cy = (Number(o.y) || 0) + (Number(o.h) || 0);
            points.push({lat: +latOf(yN - cy / H * (yN - yS)).toFixed(6), lon: +(g.w + cx / W * (g.e - g.w)).toFixed(6), label: String(o.map?.name || o.name || ''), n: 1}); });
        const spec = CL.newSpec({bbox: [g.w, g.s, g.e, g.n], title: name || '', points: points.length ? points : null});
        spec.view.width = Math.max(400, Math.min(1600, Math.round(W))); spec.view.height = Math.max(300, Math.min(1200, Math.round(H)));
        // le même fond quand c'est une vieille carte de l'app (état-major, Cassini, IGN 1950…) : la liste des fonds est commune
        const bg = doc.map?.bm?.bg, VP = ext.carteLibreSources?.defs?.vieux_plan;
        if (bg && VP?.choices?.[bg] && VP.imageLayers) {
            try { const imgs = await VP.imageLayers([g.w, g.s, g.e, g.n], {bg, width: spec.view.width, opacity: .8}) || [];
                imgs.forEach((L, i) => { L.name = i ? `${i18n(VP.choices[bg].label)} (${i + 1})` : i18n(VP.choices[bg].label); L.meta = {...(L.meta || {}), oldmap: bg}; });
                spec.layers.unshift(...imgs); } catch (_) {}
        }
        return CL.normalize ? CL.normalize(spec) : spec;
    }
    /** une carte libre → une Carte : même cadrage, ses points posés en symboles, le fond à reposer d'un clic */
    function specToMapDoc(spec) {
        const b = spec?.view?.bbox; if (!Array.isArray(b) || b.length !== 4) throw new Error(i18n('Cette carte n’a pas de cadrage.'));
        const [w, s, e, n] = b.map(Number), W = 1587, H = Math.max(400, Math.min(2245, Math.round(W * (mercY(n) - mercY(s)) / ((e - w) * Math.PI / 180) || 1123)));
        const lat = (n + s) / 2, lon = (w + e) / 2, km = Math.max(.2, Math.round((e - w) * 111.32 * Math.cos(lat * Math.PI / 180) * 10) / 10);
        const objs = [], yN = mercY(n), yS = mercY(s), uid = () => `oe${Math.random().toString(36).slice(2, 9)}`;
        (spec.layers || []).forEach(L => { (L.params?.points || []).forEach(p => { const la = Number(p.lat), lo = Number(p.lon); if (!Number.isFinite(la) || !Number.isFinite(lo)) return;
            const x = (lo - w) / (e - w) * W, y = (yN - mercY(la)) / (yN - yS) * H, sz = 20; objs.push({id: uid(), type: 'msym', name: String(p.label || '').slice(0, 40), x: x - sz / 2, y: y - sz, w: sz, h: sz, map: {k: 'pin', name: String(p.label || '').slice(0, 80), label: true, lpos: 'right', ls: 11}}); }); });
        const bg = (spec.layers || []).find(L => L.meta?.oldmap)?.meta.oldmap || (spec.layers || []).find(L => L.meta?.extract?.from === 'vieux_plan') && 'etatmajor' || 'osm';
        return {w: W, h: H, bg: '#ffffff', objs, kind: 'map', map: {on: true, style: 'modern', auto: true, geo: {n, s, w, e, lat, lon, name: spec.title || ''}, bm: {lat, lon, km, bg, name: spec.title || '', place_id: 0}, askGeo: true}};
    }
    const mapBridge = {
        mapDocToSpec, specToMapDoc,
        /** ↗ Ouvrir dans Cartes à dessiner (une copie ; l'original ne bouge pas) */
        async toDraw({doc = null, id = 0, name = ''} = {}) {
            if (!doc && id) { const r = await api('vector_doc', {id}); doc = r.doc || r.document || r; name = name || r.name || ''; }
            const spec = await mapDocToSpec(doc, name);
            ext.carteLibre.open(spec, {name: `${name || i18n('Ma carte')} (${i18n('copie')})`.slice(0, 120), from: {kind: 'tool'}, onClose: () => ext.refreshEditTools?.()});
            toast(i18n('Copie ouverte dans Cartes à dessiner : mêmes lieux, même cadrage. L’original ne bouge pas.'));
        },
        /** ↗ Ouvrir dans Carte (une copie) */
        async toMap({spec = null, id = 0, name = ''} = {}) {
            if (!spec && id) { const r = await api('diagrams'); const d = (r.diagrams || []).find(x => Number(x.id) === Number(id)); if (!d) throw new Error(i18n('Carte introuvable.')); spec = d.spec; name = name || d.name; }
            if (!ext.openVectorEditor) throw new Error(i18n('La Carte n’est pas chargée.'));
            ext.openVectorEditor({doc: specToMapDoc(spec), name: `${name || i18n('Ma carte')} (${i18n('copie')})`, tab: 'map'});
            toast(i18n('Copie ouverte dans Carte : les lieux sont posés ; le fond de carte se repose d’un clic. L’original ne bouge pas.'));
        },
        /** 🗺 la liste des fonds de carte, commune aux deux outils (et à toutes les cartes de l'app) */
        basemaps() {
            const cats = A()?.orderedTileCategories?.(true) || [];
            let hidden = []; try { hidden = JSON.parse(localStorage.getItem('genealogie-tile-hidden') || '[]'); if (!Array.isArray(hidden)) hidden = []; } catch (_) { hidden = []; }
            ext.openDialog({eyebrow: i18n('CARTE · CARTES À DESSINER'), title: `🗺 ${i18n('Fonds de carte (communs aux deux outils)')}`, submitLabel: i18n('Enregistrer'), wide: true,
                body: `<p class="muted">${esc(i18n('Une seule liste pour toutes les cartes de l’app : un fond coché ou ajouté ici sert dans la Carte, dans Cartes à dessiner et partout ailleurs.'))}</p>
                    <div class="h-oe-bm">${cats.map(c => `<fieldset class="h-oe-bmcat"><legend>${esc(c.label)}</legend>${c.items.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" value="${esc(k)}" ${hidden.includes(k) ? '' : 'checked'}> ${esc(l)}</label>`).join('')}</fieldset>`).join('') || `<p class="muted">${esc(i18n('La liste des fonds n’est pas encore chargée.'))}</p>`}</div>
                    ${ext.userTiles?.open ? `<button type="button" class="button small secondary" data-oe-addtile>＋ ${esc(i18n('Ajouter un fond de carte'))}</button>` : ''}`,
                onOpen: dg => dg.addEventListener('click', e => { if (e.target.closest('[data-oe-addtile]')) { e.preventDefault(); dg.close(); ext.userTiles.open({onDone: () => mapBridge.basemaps()}); } }),
                onSubmit: f => { const off = [...f.querySelectorAll('.h-oe-bm input[type=checkbox]')].filter(x => !x.checked).map(x => x.value);
                    try { localStorage.setItem('genealogie-tile-hidden', JSON.stringify(off)); } catch (_) {} toast(i18n('Fonds de carte rangés : les deux outils les montrent pareil.')); }});
        },
    };
    ext.mapBridge = mapBridge;
    // 🖌 dans Cartes à dessiner : « ↗ Ouvrir dans Carte » et « 🗺 Fonds de carte (communs) » parmi ses outils
    const hookCarteLibre = () => { const CL = ext.carteLibre; if (!CL?.registerTool || CL.tools?.['oe-tomap']) return;
        CL.registerTool('oe-tomap', {label: 'Ouvrir dans Carte', icon: '↗', hint: 'une copie, avec les mêmes lieux et le même cadrage', run: spec => { mapBridge.toMap({spec, name: spec?.title || ''}).catch(e => toast(e.message, 'error')); return null; }});
        CL.registerTool('oe-fonds', {label: 'Fonds de carte (communs aux deux outils)', icon: '🗺', hint: 'la même liste que la Carte', run: () => { mapBridge.basemaps(); return null; }}); };
    hookCarteLibre();

    /* ═════════ le style ═════════ */
    const css = `
.h-oe-gsearch{display:flex;flex-direction:column;gap:4px;margin:4px 0 12px;min-width:0}
.h-oe-gsearch>label{font-size:13px;font-weight:700}
.h-oe-gsearch input{width:100%;min-width:0;max-width:100%;box-sizing:border-box}
.h-oe-disp{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px}
.h-oe-seg{display:inline-flex;border:var(--line);margin:0}
.h-oe-seg button{border:0;background:var(--white);color:var(--ink);font:inherit;font-size:13px;padding:5px 9px;cursor:pointer;min-height:30px}
.h-oe-seg button+button{border-left:var(--line)}
.h-oe-seg button.is-active{background:var(--ink);color:var(--paper)}
.h-et-fams{display:flex;overflow-x:auto;border:var(--line);background:var(--card-bg);scrollbar-width:thin;width:fit-content;max-width:100%}
.h-et-fams button{flex:0 0 auto;border:0;border-right:var(--line);background:none;color:var(--ink);font:inherit;font-size:14px;font-weight:700;padding:8px 12px;white-space:nowrap;cursor:pointer}
.h-et-fams button:last-child{border-right:0}
.h-et-fams button.is-active{background:var(--ink);color:var(--paper)}
.h-et-fams .h-oe-n{font-size:11px;opacity:.75;margin-left:4px;font-weight:400}
.h-et-subtabs{display:flex;flex-wrap:wrap;gap:6px;padding:10px 0;min-width:0}
.h-et-subtabs button{font:inherit;font-size:13px;padding:5px 9px;border:var(--line);background:var(--white);color:var(--ink);cursor:pointer;border-radius:0;max-width:100%;overflow-wrap:anywhere;text-align:left}
.h-et-subtabs button.is-active{background:var(--blue-soft);border-color:var(--blue-bright);box-shadow:var(--shadow-small)}
.h-et-subtabs .h-oe-hint{font-size:13px;color:var(--muted);align-self:center}
.h-oe-sub{margin:2px 0 10px;font-size:13px;color:var(--muted)}
.h-oe-sub a,.h-oe-sub .link-button{font-size:13px}
.h-oe-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px;align-items:center}
.h-oe-chip{font:inherit;font-size:12px;padding:3px 8px;border:1.5px solid var(--ink);background:var(--white);color:var(--ink);cursor:pointer;border-radius:0}
.h-oe-chip[data-oe-tagf]:not([data-oe-tagf=""]){border-left:6px solid var(--tc,#0066cc)}
.h-oe-chip.is-active{background:var(--blue-soft);border-color:var(--blue-bright)}
.h-oe-tag{display:inline-block;font-size:11px;padding:0 6px;margin:3px 4px 0 0;border:1.5px solid var(--tc,#0066cc);border-left-width:5px;background:var(--white);color:var(--ink)}
.h-oe-batch{display:none;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 12px;border:var(--line);background:var(--blue-soft);margin:0 0 8px;position:sticky;top:0;z-index:3}
.h-oe-batch.is-on{display:flex}
.h-oe-batch .danger{color:#b00020;border-color:#b00020}
.h-oe-star{border:0;background:none;padding:0 2px;font-size:18px;line-height:1;color:var(--muted);cursor:pointer}
.h-oe-star.is-on{color:#e0a800}
.h-et-table td.h-oe-ck,.h-et-table th.h-oe-ck{width:28px;padding-right:0}
.h-oe-ck input{width:18px;height:18px;margin:0;accent-color:var(--blue-bright)}
.h-et-table tr.is-sel{background:var(--blue-soft)}
.h-et-act{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.h-oe-hub{border:var(--line);background:var(--paper);padding:12px;margin:8px 0}
.h-oe-hubcards{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
.h-oe-hubcard{border:var(--line);padding:12px;background:var(--white);display:flex;flex-direction:column;gap:6px;min-width:0}
.h-oe-q{font-weight:700;overflow-wrap:anywhere}
.h-oe-go{margin-top:auto;align-self:flex-start}
.h-oe-hubfoot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}
.h-oe-grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:0 0 10px}
.h-oe-f{display:flex;flex-direction:column;gap:4px;min-width:0}
.h-oe-f>span:first-child{font-size:13px;font-weight:700}
.h-oe-out{border:var(--line);padding:10px 12px;background:var(--paper);margin:10px 0;max-height:40vh;overflow:auto;overflow-wrap:anywhere}
.h-oe-out p{margin:0 0 8px}
.h-oe-use{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.h-oe-use .is-suggested{box-shadow:var(--shadow-small);border-color:var(--blue-bright)}
.h-oe-taglist{display:flex;flex-direction:column;gap:4px;margin:8px 0;border:var(--line);padding:8px 12px;max-height:40vh;overflow:auto}
.h-oe-tagline{display:flex;gap:8px;align-items:center;min-width:0}
.h-oe-tagline .h-oe-tag{flex:1;min-width:0;overflow-wrap:anywhere;margin:0}
.h-oe-newtag{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
.h-oe-newtag .h-oe-f{flex:1 1 160px}
.h-oe-sonseg{display:inline-flex !important;grid-template-columns:none !important;margin:0 6px !important;flex:0 0 auto;border:var(--line)}
.h-oe-sonseg button{min-height:28px !important;padding:2px 8px;font-size:12px;border:0 !important;margin:0 !important}
.h-oe-sonseg button+button{border-left:var(--line) !important}
.h-oe-sonseg button.is-active{background:var(--ink);color:var(--paper)}
.h-oe-sonpick{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px}
.h-oe-sonpick .h-oe-desc{flex:1 1 220px;font-size:13px;color:var(--muted)}
.h-oe-bm{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;max-height:50vh;overflow:auto}
.h-oe-bmcat{border:var(--line);padding:6px 10px;margin:0;min-width:0}
.h-oe-bmcat legend{font-weight:700;font-size:13px;padding:0 4px}
.h-oe-arr-fam{font-weight:700;background:var(--card-head-bg);padding:6px 10px;border-bottom:1px solid var(--line-color);display:flex;gap:8px;align-items:center}
.h-oe-arr-fam select{margin-left:auto}
.h-oe-arr-fam [data-fup]{margin-left:auto}
.h-pet-lrow select.h-oe-famsel{max-width:9.5em;font-size:12px}
@media (max-width:560px){.h-et-table .h-et-thumb{display:none}.h-et-table td:nth-child(5),.h-et-table th:nth-child(5){display:none}.h-oe-sonseg button{padding:2px 5px}}
`;
    function ensureCss() { if (document.getElementById('h-oe-css')) return; const st = document.createElement('style'); st.id = 'h-oe-css'; st.textContent = css; document.head.appendChild(st); }
    if (document.head) ensureCss(); else document.addEventListener('DOMContentLoaded', ensureCss);

    ext.outilsEcran = {FAMILIES, OTHER, CROSS, famOf, famList, defaultFam, display, setDisplay, VIDEO_TOOL, hubHtml, hubGo, loadMeta, metaOf, tagColor, tags: () => META?.tags || [], setFav, tag, tagDialog, newTag, opened, deleteTag,
        loadAll, forgetAll, attachGlobalSearch, canDup, canExport, duplicate, exportProject, exportMany, importProjects, ensureCss, kiosk};
})();
