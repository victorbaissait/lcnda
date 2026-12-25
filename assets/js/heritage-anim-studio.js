/* LCNDA — 🎞 Studio d'animation : l'écran (maquette docs/design/studio-animation.html).
 * Un petit logiciel de montage : les scènes à gauche, l'aperçu au milieu (lecture, curseur, caméra à la souris), les réglages à droite
 * (la scène choisie, ou le film : musique, voix, textes, police), la ligne de temps en bas (le film entier ; et pour la scène : temps,
 * caméra ◆, légendes, images ; pour un diagramme dont la sorte déclare des « animParams », une piste 🎚 par réglage qui bouge :
 * points ◆ à poser, glisser, régler, enlever, scene.params = {clé: [{t, v, e}]}, contrat en tête de heritage-anim-render.js).
 * Chaque changement : ↶ Annuler / ↷ Rétablir, enregistrement tout seul. Export : heritage-anim-export.js.
 * Ouvrir : Listes → 🛠️ Outils de modification → 🎞 Studio d'animation ; « 🎞 Animer » sous un diagramme daté ; le 🎬 Film de la famille.
 *   ext.openAnimStudio({id, diagram: {spec, name}, template: 'migrations' | 'grandfilm' | …, image: {id, filename, title}, audio: {id, filename, title},
 *                       vectormap: {docId, doc, name} (🗺️ une carte : le curseur du temps), house: {id, name, level} (🏠 une maison par époques)})
 * Serveur : lib/anim_studio.php. Essai : tests/test-anim-studio-ui.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const T = (k, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? ''));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RN = () => ext.animRender, EX = () => ext.animExport, FX = () => ext.animFx, AE = () => ext.audioEngine;
    const secOpen = new Set(); // les parties repliables ouvertes (restent ouvertes quand le panneau se redessine)
    const secTag = (id, on = false) => `<details class="an-sec" data-an-sec="${id}"${on || secOpen.has(id) ? ' open' : ''}>`;
    let kfClip = null; // 📋 les images clés copiées (d'un élément, d'un film à l'autre)
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const uid = () => Math.random().toString(36).slice(2, 9);
    const fmtT = s => { s = Math.max(0, s); const m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
    const get = (o, path) => path.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
    const set = (o, path, v) => { const ks = path.split('.'); let x = o; ks.slice(0, -1).forEach(k => { if (!x[k] || typeof x[k] !== 'object') x[k] = {}; x = x[k]; }); x[ks[ks.length - 1]] = v; };

    /* ═════ réglages par défaut (⚙️ Réglages par défaut des nouveaux films) — valeurs recommandées ═════ */
    const DEF_KEY = 'genealogie-anim-defaults';
    const RECO = {format: '16:9', quality: 1080, fps: 30, font: 'system', bg: '#111111', trans: 'fade', transDur: .8, smooth: true, colorBy: 'surname', camMode: 'follow', maxZoom: 3,
        autoCap: true, capKinds: ['depart', 'mariage'], capMax: 10, slow: true, basemap: 'osmfr', trails: true, fadeDead: true, life: 25, dot: 6, captionStyle: 'dark', yearPos: 'tr', legend: 'br', exportFormat: 'mp4', srt: true, toMedia: false};
    const defs = () => { try { return {...RECO, ...(JSON.parse(localStorage.getItem(DEF_KEY) || '{}') || {})}; } catch (_) { return {...RECO}; } };
    const saveDefs = d => { try { localStorage.setItem(DEF_KEY, JSON.stringify(d)); } catch (_) {} };

    /* ═════ les sortes de scènes : un nom, une icône, une scène neuve ═════ */
    const TYPES = {
        title: {icon: '🎬', label: 'Titre', make: d => ({dur: 4, title: T('Notre famille'), subtitle: '', bg: '#141414', color: '#ffffff', align: 'center', size: 1})},
        image: {icon: '🖼', label: 'Photo', make: d => ({dur: 5, media: null, z0: 1, z1: 1.15, x0: .5, y0: .5, x1: .5, y1: .5, fit: 'cover', text: ''})},
        diagram: {icon: '📊', label: 'Diagramme', make: d => ({dur: 20, spec: null, smooth: d.smooth, cam: {mode: 'fit', keys: []}, ease: 'linear'})},
        migrations: {icon: '🧭', label: 'Migrations de la famille', make: d => ({dur: 40, title: T('La famille au fil des siècles'), who: 'all', root: 0, surname: '', colorBy: d.colorBy, colors: {}, maxKeys: 8, otherColor: '#8a8f99', basemap: d.basemap, dim: .18, tone: '', trails: d.trails, trailStay: false, fadeDead: d.fadeDead, life: d.life, dot: d.dot, shape: 'circle', labels: 'places',
            cam: {mode: d.camMode, maxZoom: d.maxZoom, keys: []}, autoCap: {on: d.autoCap, kinds: d.capKinds, max: d.capMax}, slow: d.slow, ease: 'linear'})},
        race: {icon: '🏁', label: 'Course des noms et prénoms', make: d => ({dur: 25, title: T('Les noms de la famille, décennie après décennie'), what: 'surname', mode: 'decade', window: 20, top: 10, colors: {}, fixedScale: false, bg: '#ffffff', ease: 'linear'})},
        pyramid: {icon: '👥', label: 'La pyramide qui vit', make: d => ({dur: 20, title: T('Qui vivait, année après année'), step: 5, maxAge: 100, colors: {m: '#2a6a9a', f: '#c0392b'}, fixedScale: true, bg: '#ffffff', ease: 'linear'})},
        line: {icon: '📈', label: 'La courbe qui se dessine', make: d => ({dur: 15, title: T('Les naissances dans la famille'), what: 'births', per: 'year', cumulative: false, color: '#2a6a9a', fill: true, bg: '#ffffff', ease: 'linear'})},
        borders: {icon: '🏛', label: 'Les frontières qui changent', make: d => ({dur: 30, title: T('La France et ses frontières, 1760-1925'), from: 1760, to: 1925, view: 'napoleon', color: '#2a5fa8', sea: '#dfe8ee', land: '#f1eee6', events: true, ease: 'linear'})},
        tree: {icon: '🌳', label: 'L’arbre qui pousse', make: d => ({dur: 15, title: T('Nos ancêtres, génération après génération'), root: 0, gens: 7, colorBy: 'branch', color: '#c9b48a', names: true, bg: '#ffffff'})},
        vectormap: {icon: '🗺️', label: 'Carte', make: d => ({dur: 20, docId: 0, docName: '', title: '', showTitle: true, smooth: true, cam: {mode: 'fit', keys: []}, bg: '#ffffff', ease: 'linear'})},
        house: {icon: '🏠', label: 'Maison par époques', make: d => ({dur: 12, houseId: 0, houseName: '', level: 0, floors: [], title: '', showTitle: true, fade: .3, labels: true, bg: '#ffffff'})},
    };
    function newScene(type, extra = {}) {
        const d = defs();
        return {id: uid(), type, name: T(TYPES[type].label), trans: d.trans, transDur: d.transDur, captions: [], pics: [], ...TYPES[type].make(d), ...extra};
    }
    function newProject(scenes = []) {
        const d = defs();
        return {v: 1, format: d.format, quality: d.quality, fps: d.fps, font: d.font, bg: d.bg, watermark: '', overlays: {year: d.yearPos, legend: d.legend, caption: 'bottom', captionStyle: d.captionStyle, yearSize: 1, captionSize: 1, titleSize: .042},
            music: null, voices: [], scenes};
    }
    const TEMPLATES = {
        migrations: () => [newScene('title', {title: T('La famille au fil des siècles'), dur: 4}), newScene('migrations')],
        race: () => [newScene('race')], pyramid: () => [newScene('pyramid')], line: () => [newScene('line')], tree: () => [newScene('tree')], borders: () => [newScene('borders')],
        life: () => [newScene('migrations', {who: 'desc', title: T('Une vie en 60 secondes'), dur: 60})],
        grandfilm: () => [newScene('title', {title: T('Le grand film de la famille'), subtitle: '', dur: 5}), newScene('migrations'), newScene('race', {trans: 'black'}), newScene('pyramid'), newScene('tree'), newScene('title', {title: T('Fin'), subtitle: T('Sources : les actes et les archives de la famille'), dur: 5, trans: 'black'})],
    };
    // 🧩 les sortes de scènes ajoutées par d'autres fichiers (ext.animSceneTypes, ex. heritage-anim-cartes.js) : dans « ＋ Scène » et les modèles
    const addXT = () => Object.entries(ext.animSceneTypes || {}).forEach(([k, v]) => { if (!v?.make) return; if (!TYPES[k]) TYPES[k] = v; if (!TEMPLATES[k]) TEMPLATES[k] = () => [newScene(k)]; }) || Object.entries(ext.animSceneTemplates || {}).forEach(([k, v]) => { if (v?.make && !TEMPLATES[k]) TEMPLATES[k] = () => v.make(newScene); }); // 🧩 + les modèles ajoutés (ext.animSceneTemplates, ex. 📺 le film muet)
    addXT();

    /* ═════ ouvrir le Studio ═════ */
    async function open({id = 0, diagram = null, template = '', onClose = null, toMontage = null, remake = false, image = null, audio = null, vectormap = null, house = null, recit = null, scene = null} = {}) {
        addXT();
        if (!RN() || !EX()) return A().toast(T('Le Studio d’animation n’est pas encore chargé : réessaie dans un instant.'), 'error');
        let P = {id: 0, title: T('Mon film'), data: newProject()};
        if (id) { try { const r = await A().api('anim_project', {id}); P = {id: r.project.id, rev: r.project.rev || '', title: r.project.title, data: {...newProject(), ...(r.project.data || {})}}; P.data.scenes = (Array.isArray(P.data.scenes) ? P.data.scenes : []).filter(s => s && typeof s === 'object'); } catch (e) { return A().toast(e.message, 'error'); } }
        else if (diagram?.spec) { P.title = diagram.name || T('Mon diagramme animé'); P.data.scenes = [newScene('diagram', {spec: diagram.spec, name: diagram.name || T('Diagramme'), title: diagram.name || '', ...((ext.diagramAnime || ext.animeConstruit)?.sceneParams?.(diagram.spec) || {}), ...(Number(diagram.id) > 0 ? {dgId: Number(diagram.id), follow: true} : {})})]; }
        else if (scene?.type && TYPES[scene.type]) { P.title = scene.title || T(TYPES[scene.type].label); P.data.scenes = [newScene(scene.type, scene)]; } // 🧩 une scène toute faite (« 🎞 Animer » d'un diagramme de heritage-diagram-cartes-anim.js)
        else if (template && TEMPLATES[template]) { P.data.scenes = TEMPLATES[template](); P.title = P.data.scenes.find(s => s.title)?.title || P.title; }
        else if (image?.filename) { P.title = image.title || T('Mon film'); P.data.scenes = []; }
        else if (vectormap && (vectormap.docId || vectormap.doc)) { P.title = vectormap.name || T('Ma carte animée'); P.data.scenes = []; }
        else if (house?.id) { P.title = house.name || T('La maison au fil du temps'); P.data.scenes = []; }
        // 📖 Récit d'une vie (heritage-outils-ecran.js, un seul générateur) : un titre puis une scène de texte par paragraphe
        else if (recit?.paragraphs?.length) { P.title = String(recit.title || T('Récit d’une vie')).slice(0, 120);
            const parts = []; recit.paragraphs.forEach(par => { let cur = ''; (String(par).match(/[^.!?…]+[.!?…]*\s*/g) || [String(par)]).forEach(x => { if (cur && (cur + x).length > 220) { parts.push(cur.trim()); cur = ''; } cur += x; }); if (cur.trim()) parts.push(cur.trim()); });
            P.data.scenes = [newScene('title', {title: P.title, subtitle: T('Récit d’une vie'), dur: 4}), ...parts.slice(0, 40).map(x => newScene('title', {title: x, size: .45, dur: Math.max(5, Math.min(16, Math.round(x.split(/\s+/).length / 2.5)))}))]; P.dirtyFromSend = 'scene'; }
        else P.data.scenes = [newScene('title', {title: audio?.title || T('Mon film')})];
        if (audio?.filename && !id) P.title = audio.title || P.title;
        // 📤 une image envoyée par le vectoriel ou la retouche (heritage-envoyer.js) : une scène « photo » à la fin, zoom doux
        if (image?.filename) { P.data.scenes.push(newScene('image', {media: {id: image.id, filename: image.filename, title: image.title}, name: image.title || T('Photo')})); P.dirtyFromSend = 'scene'; }
        // 🗺️ une carte du Dessin vectoriel : une scène « carte » dont le curseur du temps avance tout seul
        if (vectormap && (vectormap.docId || vectormap.doc)) { P.data.scenes.push(mapScene(vectormap)); P.dirtyFromSend = 'scene'; }
        // 🏠 une maison et ses époques : une scène « maison par époques »
        if (house?.id) { P.data.scenes.push(await houseScene(house)); P.dirtyFromSend = 'scene'; }
        // 🎧 un son envoyé par le Studio son (heritage-envoyer.js) : la voix du film, dès le début (« 🎵 En faire la musique » dans l'onglet Film)
        if (audio?.filename) { P.data.voices = [...(P.data.voices || []), {media: {id: Number(audio.id), filename: audio.filename, title: audio.title || ''}, at: 0, vol: 1, len: Math.round((await audioLen(audio)) * 10) / 10}]; P.dirtyFromSend = P.dirtyFromSend || 'audio'; }
        // ⛓ « Suit les données » : une scène tirée d'un diagramme enregistré relit ce diagramme à chaque ouverture (ses données et ses réglages du jour)
        Object.values(ext.animSceneTypes || {}).forEach(x => { try { x.refresh?.(P.data.scenes); } catch (_) {} }); // 🧩 relues d'après la base à chaque ouverture (leurs réglages gardés)
        try { const n = await followScenes(P.data.scenes); if (n && id) A().toast?.(T('⛓ {n} scène(s) remise(s) à jour d’après les diagrammes enregistrés.', {n: String(n)})); } catch (_) {}
        studio(P, onClose, toMontage, remake);
    }
    ext.openAnimStudio = open;
    /** ⛓ les scènes « diagramme » qui suivent les données (follow, vrai par défaut) reprennent le diagramme enregistré dgId tel qu'il est aujourd'hui ;
     *  un diagramme supprimé laisse la scène telle quelle (sa dernière copie). → le nombre de scènes remises à jour */
    async function followScenes(scenes) {
        const I = ext.diagramsInternals; if (!I?.get || !Array.isArray(scenes)) return 0;
        if (scenes.some(s => s?.type === 'diagram' && Number(s.dgId) > 0 && s.follow !== false)) { try { await I.list?.(true); } catch (_) {} } // relire, pas le cache
        let n = 0;
        for (const s of scenes) {
            if (s?.type !== 'diagram' || !(Number(s.dgId) > 0) || s.follow === false) continue;
            try { const d = await I.get(Number(s.dgId)); if (!d) continue; const spec = I.specOf ? I.specOf(d) : {...JSON.parse(JSON.stringify(d.spec || {})), kind: d.kind}; if (JSON.stringify(spec) !== JSON.stringify(s.spec)) { s.spec = spec; n++; } } catch (_) {}
        }
        return n;
    }
    ext.animFollow = followScenes;
    /** la durée d'un son des médias (secondes ; 5 si on ne sait pas) */
    function audioLen(m) {
        return new Promise(res => { try { const a = new Audio(); let done = false; const end = v => { if (!done) { done = true; res(v); } }; a.preload = 'metadata'; a.onloadedmetadata = () => end(Number.isFinite(a.duration) && a.duration > 0 ? a.duration : 5); a.onerror = () => end(5); setTimeout(() => end(5), 4000); a.src = `media/${encodeURIComponent(m.filename)}`; } catch (_) { res(5); } });
    }
    /** une scène « 🗺️ Carte » : docId (la carte enregistrée, relue à chaque ouverture) ou doc (une copie, pour une carte pas encore enregistrée) */
    function mapScene({docId = 0, doc = null, name = ''} = {}) {
        const extra = {docId: Number(docId) || 0, docName: String(name || ''), name: name || T('Carte'), title: name || ''};
        if (!extra.docId && doc) { extra.doc = doc; extra.docRev = uid(); }
        return newScene('vectormap', extra);
    }
    /** une scène « 🏠 Maison par époques » : 3 secondes par époque ; les étages pour le choix */
    async function houseScene({id, name = '', level = 0} = {}) {
        let floors = [], n = 0;
        try { const r = await A().api('house', {id}); name = name || r.name || ''; const h = r.house || {}; floors = (h.floors || []).map(f => [Number(f.level) || 0, String(f.name || '')]).sort((a, b) => a[0] - b[0]); n = (h.versions || []).length; } catch (_) {}
        return newScene('house', {houseId: Number(id), houseName: name, name: name || T('Maison par époques'), title: name || '', level: Number(level) || 0, floors, dur: Math.max(4, Math.min(120, (n || 1) * 3))});
    }

    /* ═════ l'écran ═════ */
    let openings = 0; // combien de fois le Studio a été ouvert dans cette page
    function studio(P, onClose, toMontage = null, remake = false) { // toMontage(media, {animId}) : ouvert depuis le 🎬 Montage vidéo, le film y retourne ; remake : « ✎ Modifier l'animation » d'un morceau du montage (au retour il est refait)
        const ro = kiosk(), D = () => P.data, me = ++openings;
        let sel = 0, t = 0, playing = false, raf = 0, hist = [], hpos = -1, dirty = false, saveT = 0, tab = 'scene', liveCam = null, drawing = false, again = false, lastPrevW = 0, pq = 540;
        let aSel = '', durs = {}, peaksOf = {}, aSrc = null, aKey = '', aBuf = null, openSnap = ''; // 🔊 le son choisi, les durées et ondes des sons, la lecture du son
        (P.data.voices || []).forEach(v => { if (v && !v.id) v.id = uid(); }); (P.data.scenes || []).forEach(sc => (sc.pics || []).forEach(pc => { if (pc && !pc.id) pc.id = uid(); }));
        let elOpen = false, elSel = '', elSt = null, lastInfo = null; // ✎ personnaliser chaque élément : ouvert ou non, l'élément choisi, la préparation de la scène, la dernière image (ses cadres)
        const dlg = document.createElement('dialog'); dlg.className = 'modal an-dlg'; dlg.dataset.ownClose = '1';
        dlg.innerHTML = `<div class="an">
            <header class="an-top"><span class="an-logo" aria-hidden="true">🎞</span><input class="an-name" data-an-name value="${esc(P.title)}" maxlength="200" aria-label="${esc(T('Nom du film'))}" ${ro ? 'readonly' : ''}>
                <span class="segmented an-fmt" role="radiogroup" aria-label="${esc(T('Format'))}" data-an-fmt></span>
                <span class="an-hist"><button type="button" class="icon-button small" data-an="undo" title="${esc(T('Annuler'))}" aria-label="${esc(T('Annuler'))}">↶</button><button type="button" class="icon-button small" data-an="redo" title="${esc(T('Rétablir'))}" aria-label="${esc(T('Rétablir'))}">↷</button></span>
                <span class="spacer"></span><span class="ui-status" data-ui-status></span>
                <button type="button" class="button small secondary" data-an="playall">▶ ${esc(T('Tout regarder'))}</button>
                ${toMontage && remake && !ro ? `<button type="button" class="button small" data-an="backmontage" title="${esc(T('Le film est refait puis remplace le morceau dans le Montage vidéo.'))}">🎬 ${esc(T('Mettre à jour dans le montage'))}</button>` : ''}<button type="button" class="button small${toMontage && remake ? ' secondary' : ''}" data-an="export">⤓ ${esc(T('Exporter…'))}</button>
                <button type="button" class="icon-button small" data-an="more" title="${esc(T('Plus'))}" aria-label="${esc(T('Plus'))}">⋯</button>
                ${ext.fullButton ? ext.fullButton('anim') : ''}<button type="button" class="icon-button" data-an="close" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></header>
            <div class="an-main">
                <aside class="an-scenes"><div data-an-list data-ord-off></div><button type="button" class="button small secondary an-add" data-an="add" ${ro ? 'hidden' : ''}>＋ ${esc(T('Scène', {ctx: 'film'}))}</button></aside>
                <section class="an-stage"><div class="an-view" data-an-view><canvas data-an-cv></canvas><div class="an-camhint" data-an-camhint hidden></div><div class="an-elsel" data-an-elsel hidden></div><svg class="an-path" data-an-path hidden aria-hidden="true"></svg><svg class="an-guides" data-an-guides aria-hidden="true"></svg><div class="an-wait" data-an-wait hidden>⏳ ${esc(T('Préparation (données, fond de carte)…'))}</div></div>
                    <div class="an-ctl"><button type="button" class="icon-button small" data-an="prev" title="${esc(T('Scène d’avant'))}" aria-label="${esc(T('Scène d’avant'))}">⏮</button><button type="button" class="button small an-play" data-an="play" aria-label="${esc(T('Lire'))}">▶</button><button type="button" class="icon-button small" data-an="next" title="${esc(T('Scène suivante'))}" aria-label="${esc(T('Scène suivante'))}">⏭</button><button type="button" class="icon-button small" data-an="viewmenu" title="${esc(T('Cadres de sécurité, règles, repères d’alignement'))}" aria-label="${esc(T('Cadres de sécurité, règles, repères d’alignement'))}">📐</button>
                        <input type="range" class="an-scrub" data-an-scrub data-ui-done="1" min="0" max="1000" step="1" value="0" aria-label="${esc(T('Moment du film'))}"><span class="an-time" data-an-time></span><span class="an-cambar" data-an-cambar></span></div></section>
                <aside class="an-side"><nav class="segmented an-tabs"><button type="button" data-an-tab="scene">${esc(T('Scène', {ctx: 'film'}))}</button><button type="button" data-an-tab="son">🔊 ${esc(T('Son'))}</button><button type="button" data-an-tab="film">${esc(T('Film'))}</button></nav><div class="an-pane" data-an-pane></div></aside>
            </div>
            <footer class="an-time-area"><div data-an-tl></div></footer></div>`;
        document.body.appendChild(dlg); ext.fullInit?.(dlg, 'anim', true); dlg.showModal();
        const $ = s => dlg.querySelector(s), cv = $('[data-an-cv]'), g = cv.getContext('2d');
        const S = () => D().scenes[sel] || null;
        const total = () => RN().totalDur(D());
        const sceneStart = i => D().scenes.slice(0, i).reduce((a, s) => a + RN().durOf(s), 0);
        const status = st => { const el = $('[data-ui-status]'); if (!el) return; if (UI().savedStatus) UI().savedStatus(el, st); else el.textContent = {saved: T('✓ Enregistré'), dirty: T('• modifié'), saving: T('Enregistrement…'), error: T('⚠️ Pas enregistré')}[st] || ''; };

        /* ── historique et enregistrement ── */
        const snap = () => JSON.stringify({title: P.title, data: P.data});
        const pushHist = () => { hist = hist.slice(0, hpos + 1); hist.push(snap()); if (hist.length > 120) hist.shift(); hpos = hist.length - 1; };
        pushHist();
        function changed({redraw = true, list = true, pane = false, tl = true} = {}) {
            if (ro) return;
            pushHist(); dirty = true; status('dirty'); clearTimeout(saveT); saveT = setTimeout(autoSave, 1500);
            if (list) paintList(); if (pane) paintPane(); if (tl) paintTimeline(); if (redraw) draw();
        }
        let savingP = null, closing = false; // deux enregistrements à la fois : le second attend le premier et réutilise l'id créé (jamais deux films)
        const lu = A().versionLue(P.rev); // 🔁 le même film dans deux fenêtres
        const autoSave = () => save(true);
        async function save(auto) {
            auto = auto === true;
            while (savingP) await savingP;
            if (ro || !dirty) return; clearTimeout(saveT); status('saving'); dirty = false; // un changement fait pendant l'envoi la remet à vrai : il sera enregistré à son tour
            savingP = (async () => {
                try { const r = await lu.save({auto, id: () => P.id, name: () => P.title, send: (i, n, more) => A().api('save_anim_project', {}, {method: 'POST', body: {id: i, title: n, data: P.data, ...more}}), adopt: (i, n) => { P.id = i; P.title = n; $('[data-an-name]').value = n; }, reopen: () => { dirty = false; const again = P.id; close(true).then(() => open({id: again, onClose, toMontage})); }});
                    if (!r) { dirty = true; status('dirty'); return; } P.id = (r.result || r).id || P.id; status(dirty ? 'dirty' : 'saved'); }
                catch (e) { dirty = true; status('error'); A().toast(e.message, 'error'); }
            })();
            await savingP; savingP = null;
        }
        const restore = s => { const o = JSON.parse(s); P.title = o.title; P.data = o.data; $('[data-an-name]').value = P.title; sel = clamp(sel, 0, Math.max(0, D().scenes.length - 1)); dirty = true; status('dirty'); clearTimeout(saveT); saveT = setTimeout(autoSave, 1500); paintAll(); };
        const undo = () => { if (hpos > 0) { hpos--; restore(hist[hpos]); } };
        const redo = () => { if (hpos < hist.length - 1) { hpos++; restore(hist[hpos]); } };
        /* « ↶ Annuler » d'un message : ce que ⌘Z a déjà remis n'est pas remis deux fois ({already}), et un film rouvert depuis n'est jamais réécrit par une fenêtre refermée */
        const undoMsg = (msg, fn) => A().undoToast?.(msg, {undo: () => { if (!dlg.isConnected && openings !== me) throw new Error(T('L’outil est fermé.')); return fn(); }});
        const later = () => new Error(T('d’autres changements ont suivi : utilise ↶ dans la barre de l’outil'));
        const back = (list, i, x) => { if (list.some(y => (x.id ? y?.id === x.id : JSON.stringify(y) === JSON.stringify(x)))) return false; list.splice(i, 0, x); return true; };
        const sceneNow = s0 => { const s1 = D().scenes.includes(s0) ? s0 : s0.id ? D().scenes.find(x => x.id === s0.id) : null; if (!s1) throw later(); return s1; }; // après ⌘Z, la scène est un nouvel objet
        const soundNow = () => JSON.stringify([D().tracks, D().voices, D().music]);

        /* ── l'aperçu ── */
        function sizePreview() {
            // net à l'écran : l'aperçu est dessiné à sa taille affichée × la densité de l'écran (devicePixelRatio), par paliers
            // (360, 540, 720, 1080, 1440 lignes : chaque palier garde sa préparation), jamais plus fin que la vidéo
            const view = $('[data-an-view]'), [a0, b0] = RN().sizeOf(D().format, 1000), bw = view.clientWidth || 640, bh = view.clientHeight || 360;
            const cssK = Math.min(bw / a0, bh / b0), need = Math.min(a0, b0) * cssK * Math.min(3, Math.max(1, window.devicePixelRatio || 1)) / 1000 * 1000;
            pq = [360, 540, 720, 1080, 1440].find(q => q >= need * .92) || 1440; pq = Math.min(pq, Math.max(540, Number(D().quality) || 1080));
            const [W, H] = RN().sizeOf(D().format, pq);
            if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
            const k = Math.min(bw / W, bh / H);
            cv.style.width = Math.round(W * k) + 'px'; cv.style.height = Math.round(H * k) + 'px'; lastPrevW = W * k;
        }
        async function draw() {
            if (drawing) { again = true; return; }
            drawing = true; const busy = setTimeout(() => { const w = $('[data-an-wait]'); if (w) w.hidden = false; }, 350);
            try {
                sizePreview();
                let proj = D();
                if (liveCam && S()) { proj = {...proj, scenes: proj.scenes.map((s, i) => (i === sel ? {...s, cam: {...(s.cam || {}), mode: 'keys', keys: [{t: 0, ...liveCam}]}} : s))}; }
                const info = await RN().drawFrame(g, proj, t, cv.width, cv.height, {preview: true});
                lastInfo = info; paintElSel();
                const tot = total(), at = RN().scenesAt(D(), t);
                $('[data-an-time]').textContent = `${fmtT(t)} / ${fmtT(tot)}${Number.isFinite(info?.year) ? ` · ${Math.floor(info.year + 1e-6)}` : ''}`;
                if (!playing) $('[data-an-scrub]').value = String(tot ? Math.round(t / tot * 1000) : 0);
                if (at && at.i !== sel && playing) { sel = at.i; paintList(); }
                paintPlayhead();
            } catch (e) { console.error(e); }
            clearTimeout(busy); const w = $('[data-an-wait]'); if (w) w.hidden = true;
            drawing = false;
            if (again) { again = false; draw(); }
        }
        function play(from = null) {
            if (playing) return stopPlay();
            playing = true; $('[data-an="play"]').textContent = '⏸'; const tot = total();
            if (from !== null) t = from; else if (t >= tot - .05) t = 0;
            let last = performance.now();
            const step = async now => { if (!playing || !dlg.isConnected) return; t += (now - last) / 1000; last = now; if (t >= tot) { t = tot; stopPlay(); draw(); return; } $('[data-an-scrub]').value = String(Math.round(t / tot * 1000)); await draw(); raf = requestAnimationFrame(step); };
            raf = requestAnimationFrame(step); startAudio();
        }
        function stopPlay() { playing = false; cancelAnimationFrame(raf); stopAudio(); const b = $('[data-an="play"]'); if (b) b.textContent = '▶'; }
        /* 🔊 le son pendant la lecture : toutes les pistes mélangées (le même mélange que l'export), parti au moment où on en est */
        async function startAudio() {
            try {
                const key = JSON.stringify([D().music, D().voices, D().tracks, Math.round(total() * 10)]);
                if (key !== aKey) { aKey = key; aBuf = null; aBuf = await EX().mixAudio(D(), total()); }
                if (!aBuf || !playing || aSrc) return;
                const ctx = AE()?.ctx ? AE().ctx() : new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
                if (!playing) return; aSrc = ctx.createBufferSource(); aSrc.buffer = aBuf; aSrc.connect(ctx.destination); aSrc.start(0, clamp(t, 0, Math.max(0, aBuf.duration - .01)));
            } catch (_) { aSrc = null; }
        }
        function stopAudio() { try { aSrc?.stop(); } catch (_) {} try { aSrc?.disconnect(); } catch (_) {} aSrc = null; }
        const goScene = i => { sel = clamp(i, 0, D().scenes.length - 1); t = sceneStart(sel) + .01; liveCam = null; elSel = ''; paintAll(); };

        /* ── les scènes ── */
        function paintList() {
            const L = $('[data-an-list]');
            L.innerHTML = D().scenes.map((s, i) => `<div class="an-sc${i === sel ? ' is-on' : ''}" data-an-sc="${i}" role="button" tabindex="0" aria-pressed="${i === sel}"><span class="an-sc-ico" aria-hidden="true">${TYPES[s.type]?.icon || '•'}</span><span class="an-sc-txt"><b>${i + 1} · ${esc(s.name || T(TYPES[s.type]?.label || ''))}</b><small>${esc(T('{s} s', {s: String(Math.round(RN().durOf(s) * 10) / 10)}))}${s.type !== 'title' && s.type !== 'image' && (s.from || s._from) ? ` · ${esc(String(s.from || s._from || ''))} → ${esc(String(s.to || s._to || ''))}` : ''}</small></span>
                ${ro ? '' : `<span class="an-sc-act"><button type="button" class="icon-button small" data-an-mv="${i}|-1" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter'))}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="icon-button small" data-an-mv="${i}|1" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre'))}" ${i < D().scenes.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="icon-button small" data-an-scm="${i}" title="${esc(T('Plus'))}" aria-label="${esc(T('Plus'))}">⋯</button></span>`}</div>`).join('')
                || `${window.LCNDA_APP.empty(T('Aucune scène : « ＋ Scène ».'))}`;
        }
        function addMenu(btn) {
            // les photos et les vidéos se montent dans le 🎬 Montage vidéo (pas de doublon) : ici, ce qui s'anime à partir de la base
            const items = Object.entries(TYPES).filter(([k]) => k !== 'image').map(([k, v]) => ({icon: v.icon, label: T(v.label), run: () => addScene(k)}));
            if (ext.openAvEditor) items.push('-', {icon: '🎬', label: T('Photos et vidéos : dans le Montage vidéo (⤓ Exporter → Continuer dans le Montage)'), run: () => exportDialog()});
            items.push('-', {icon: '🎬', label: T('Modèle : le grand film de la famille'), run: () => { const list = TEMPLATES.grandfilm(); D().scenes.splice(sel + 1, 0, ...list); sel = sel + 1; changed({pane: true}); }});
            Object.entries(ext.animSceneTemplates || {}).forEach(([k, v]) => { if (TEMPLATES[k]) items.push({icon: v.icon || '🎬', label: T(v.label || k), run: () => { const list = TEMPLATES[k](); D().scenes.splice(sel + 1, 0, ...list); sel = sel + 1; changed({pane: true}); }}); }); // 🧩 les modèles ajoutés
            UI().menuAt?.(btn, items, {title: T('Ajouter une scène')});
        }
        async function addScene(type) {
            const extra = {};
            if (type === 'image') { const m = await pickImage(); if (!m) return; extra.media = m; extra.name = m.title || T('Photo'); }
            if (type === 'diagram') { const d = await pickDiagram(); if (!d) return; Object.assign(extra, d); }
            if (type === 'vectormap') { const m = await pickMap(); if (!m) return; D().scenes.splice(sel + 1, 0, mapScene(m)); sel = Math.min(sel + 1, D().scenes.length - 1); t = sceneStart(sel) + .01; tab = 'scene'; changed({pane: true}); return; }
            if (type === 'house') { const h = await pickHouse(); if (!h) return; D().scenes.splice(sel + 1, 0, await houseScene(h)); sel = Math.min(sel + 1, D().scenes.length - 1); t = sceneStart(sel) + .01; tab = 'scene'; changed({pane: true}); return; }
            D().scenes.splice(sel + 1, 0, newScene(type, extra)); sel = Math.min(sel + 1, D().scenes.length - 1); t = sceneStart(sel) + .01; tab = 'scene'; changed({pane: true});
        }
        async function pickImage() {
            const P2 = window.LCNDA_MEDIA_PICKER || window.LCNDA_PICKER; if (!P2?.openMediaPicker) { A().toast(T('La fenêtre des images n’est pas chargée.'), 'error'); return null; }
            const it = await P2.openMediaPicker({types: ['image']}); return it && it.filename ? {id: Number(it.id), filename: it.filename, title: it.title || ''} : null;
        }
        async function pickVideo() {
            const P2 = window.LCNDA_MEDIA_PICKER || window.LCNDA_PICKER; if (!P2?.openMediaPicker) { A().toast(T('La fenêtre des médias n’est pas chargée.'), 'error'); return null; }
            const it = await P2.openMediaPicker({types: ['video']}); return it && it.filename ? {id: Number(it.id), filename: it.filename, title: it.title || ''} : null;
        }
        const vidDur = m => new Promise(res => { const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; const to = setTimeout(() => res(0), 8000); v.onloadedmetadata = () => { clearTimeout(to); res(Number.isFinite(v.duration) ? Math.round(v.duration * 100) / 100 : 0); }; v.onerror = () => { clearTimeout(to); res(0); }; v.src = `media/${encodeURIComponent(m.filename)}`; });
        async function pickAudio() {
            const P2 = window.LCNDA_MEDIA_PICKER || window.LCNDA_PICKER; if (!P2?.openMediaPicker) { A().toast(T('La fenêtre des médias n’est pas chargée.'), 'error'); return null; }
            const it = await P2.openMediaPicker({types: ['audio']}); return it && it.filename ? {id: Number(it.id), filename: it.filename, title: it.title || ''} : null;
        }
        /** une liste à choisir (cartes, maisons) : [{id, name, sub}] → l'élément choisi, ou null */
        function pickFrom(list, {title, help = '', search = ''}) {
            return new Promise(res => {
                const dg = document.createElement('dialog'); dg.className = 'modal an-pick';
                dg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">🎞 ${esc(T('Studio d’animation'))}</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
                    ${help ? `<p class="muted">${esc(help)}</p>` : ''}<input type="search" data-q placeholder="${esc(search)}" aria-label="${esc(search)}"><div class="an-pick-list" data-l></div></form>`;
                document.body.appendChild(dg); dg.showModal();
                const paint = q => { dg.querySelector('[data-l]').innerHTML = list.filter(d => !q || (window.LCNDA_UI?.listMatch?.text || ((q, ...h) => h.join(' ').toLowerCase().includes(String(q).toLowerCase())))(q, d.name, d.sub)).map(d => `<button type="button" class="an-pick-it" data-id="${d.id}"><b>${esc(d.name)}</b><small class="muted">${esc(d.sub || '')}</small></button>`).join(''); };
                paint('');
                const done = v => { dg.close(); dg.remove(); res(v); };
                dg.querySelector('[data-q]').addEventListener('input', e => paint(e.target.value));
                dg.querySelector('[data-x]').addEventListener('click', () => done(null));
                dg.addEventListener('cancel', () => done(null));
                dg.querySelector('[data-l]').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) done(list.find(x => String(x.id) === b.dataset.id) || null); });
            });
        }
        async function pickMap() {
            let list = []; try { list = ((await A().api('vector_docs')).docs || []).filter(d => d.kind === 'map'); } catch (e) { A().toast(e.message, 'error'); return null; }
            if (!list.length) { A().toast(T('Aucune carte enregistrée : fais-en une dans Outils de modification → 🗺️ Carte.'), 'error'); return null; }
            const d = await pickFrom(list.map(x => ({id: x.id, name: x.name, sub: T('{n} objets', {n: String(x.objects ?? '')})})), {title: T('Choisir une carte'), help: T('Les objets qui ont des années (onglet Propriétés de la carte) apparaissent à leur date.'), search: T('Chercher une carte…')});
            return d ? {docId: d.id, name: d.name} : null;
        }
        async function pickHouse() {
            let list = []; try { list = (await A().api('houses')).items || []; } catch (e) { A().toast(e.message, 'error'); return null; }
            if (!list.length) { A().toast(T('Aucune maison enregistrée : dessine-en une dans Outils de modification → 🏠 Maison.'), 'error'); return null; }
            const d = await pickFrom(list.map(h => ({id: h.id, name: h.name, sub: T('{n} époques', {n: String((h.links?.versions || []).length)})})), {title: T('Choisir une maison'), help: T('Chaque époque de la maison (🕰) devient un plan, l’un après l’autre, en fondu.'), search: T('Chercher une maison…')});
            return d ? {id: d.id, name: d.name} : null;
        }
        async function pickDiagram() {
            let list = []; try { list = (await A().api('diagrams')).diagrams || []; } catch (e) { A().toast(e.message, 'error'); return null; }
            if (!list.length) { A().toast(T('Aucun diagramme enregistré : fais-en un dans Graphiques → Diagrammes, puis « 🎞 Animer ».'), 'error'); return null; }
            const timed = d => !!ext.diagramPerso?.timeInfo?.({...(d.spec || {}), kind: d.kind});
            return new Promise(res => {
                const dg = document.createElement('dialog'); dg.className = 'modal an-pick';
                dg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">🎞 ${esc(T('Studio d’animation'))}</span><h2>${esc(T('Choisir un diagramme'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
                    <p class="muted">${esc(T('Ceux qui ont des dates (⏱) bougent dans le temps ; les autres restent fixes (la caméra peut quand même bouger).'))}</p>
                    <input type="search" data-q placeholder="${esc(T('Chercher un diagramme…'))}" aria-label="${esc(T('Chercher un diagramme'))}"><div class="an-pick-list" data-l></div></form>`;
                document.body.appendChild(dg); dg.showModal();
                const paint = q => { dg.querySelector('[data-l]').innerHTML = list.filter(d => !q || (window.LCNDA_UI?.listMatch?.text || ((q, ...h) => h.join(' ').toLowerCase().includes(String(q).toLowerCase())))(q, d.name, d.kind)).map(d => `<button type="button" class="an-pick-it" data-id="${d.id}"><b>${timed(d) ? '⏱ ' : ''}${esc(d.name)}</b><small class="muted">${esc(d.kind)}</small></button>`).join(''); };
                paint('');
                const done = v => { dg.close(); dg.remove(); res(v); };
                dg.querySelector('[data-q]').addEventListener('input', e => paint(e.target.value));
                dg.querySelector('[data-x]').addEventListener('click', () => done(null));
                dg.addEventListener('cancel', () => done(null));
                dg.querySelector('[data-l]').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; const d = list.find(x => x.id === Number(b.dataset.id)); done({spec: {...(d.spec || {}), kind: d.kind}, name: d.name, title: d.name, dgId: d.id, follow: true, ...((ext.diagramAnime || ext.animeConstruit)?.sceneParams?.({...(d.spec || {}), kind: d.kind}) || {})}); });
            });
        }
        function sceneMenu(btn, i) {
            const s = D().scenes[i];
            UI().menuAt?.(btn, [
                {icon: '⧉', label: T('Dupliquer'), run: () => { D().scenes.splice(i + 1, 0, {...JSON.parse(JSON.stringify(s)), id: uid(), name: T('{n} (copie)', {n: s.name || ''})}); sel = i + 1; changed({pane: true}); }},
                {icon: '✎', label: T('Renommer'), run: async () => { const n = await A().askText({title: T('Nom de la scène'), value: s.name || '', okLabel: T('Renommer')}); if (n?.trim()) { s.name = n.trim().slice(0, 120); changed({pane: true}); } }},
                '-', {icon: '🗑', label: T('Supprimer la scène'), danger: true, run: () => { const copy = D().scenes.splice(i, 1)[0]; sel = clamp(sel, 0, Math.max(0, D().scenes.length - 1)); changed({pane: true}); undoMsg(T('Scène supprimée.'), () => { if (!back(D().scenes, i, copy)) return {already: true}; sel = i; changed({pane: true}); }); }},
            ], {title: s.name || ''});
        }

        /* ── les réglages ── */
        const SEL = (k, opts) => ({k, type: 'select', opts});
        const NUM = (k, min, max, st = 1) => ({k, type: 'number', min, max, st});
        const TOG = (k, dflt = false) => ({k, type: 'toggle', dflt});
        const COL = k => ({k, type: 'color'});
        const TXT = k => ({k, type: 'text'});
        const BASEMAPS = () => { const html = A()?.mapBackgroundSelectHtml ? A().mapBackgroundSelectHtml('') : ''; const opts = [...html.matchAll(/<option value="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map(m => [m[1], m[2]]); return [['none', T('Sans fond (couleur)')], ['offline', T('Fond hors ligne')], ...opts.filter(([v]) => v && v !== 'offline' && v !== 'grid')]; };
        function fieldsFor(s) {
            const common = [['Nom de la scène', TXT('name')], ['Durée (secondes)', NUM('dur', .5, 600, .5)], ['Passage depuis la scène d’avant', SEL('trans', [['fade', 'Fondu'], ['black', 'Par le noir'], ['cut', 'Coupe nette'], ...(ext.animV3a?.TRANS || [])])], ['Durée du passage (s)', NUM('transDur', 0, 5, .1)]];
            const titled = [['Titre en haut', TXT('title')], ['Montrer le titre', TOG('showTitle', true)]];
            const timeF = [['Première année (vide : la première des données)', NUM('from', -3000, 3000)], ['Dernière année (vide : la dernière)', NUM('to', -3000, 3000)], ['Vitesse dans le temps', SEL('ease', [['linear', 'Régulière'], ['inout', 'Lente au début et à la fin'], ['out', 'Rapide puis lente']])]];
            const by = {
                title: [['Titre', TXT('title')], ['Sous-titre', TXT('subtitle')], ['Couleur du fond', COL('bg')], ['Couleur du texte', COL('color')], ['Taille du titre', NUM('size', .4, 2.5, .1)], ['Alignement', SEL('align', [['center', 'Centré'], ['left', 'À gauche']])]],
                image: [['Texte sous la photo', TXT('text')], ['Zoom au début', NUM('z0', 1, 4, .05)], ['Zoom à la fin', NUM('z1', 1, 4, .05)], ['Remplir l’image', SEL('fit', [['cover', 'Oui (bords coupés)'], ['contain', 'Non (photo entière)']])]],
                diagram: [...titled, ...(Number(s.dgId) > 0 ? [['⛓ Suit les données (relit le diagramme enregistré à chaque ouverture)', TOG('follow', true)]] : []), ...timeF, ['Passer d’une année à l’autre', SEL('smooth', [[true, 'En douceur (fondu)'], [false, 'Par sauts']])], ...(ext.diagramAnime ? [['Entrée en scène', SEL('entree.how', [['', 'Comme dans le diagramme'], ['none', 'Aucune'], ...ext.diagramAnime.HOWS.map(h => [h, ext.diagramAnime.HOW_LABEL[h]])])]] : []), ['Petits textes (légende, note, source) : au moins', SEL('minText', [['', '2,2 % de la hauteur (conseillé)'], ['0.03', '3 % (gros)'], ['0.016', '1,6 % (petit)'], ['0', 'Comme dans le diagramme']])], ['Caméra', SEL('cam.mode', [['fit', 'Tout le diagramme'], ['keys', 'Points de caméra ◆'], ['kenburns', 'Avance doucement']])], ['Fond', COL('bg')]],
                migrations: [...titled, ...timeF, ['Qui', SEL('who', [['all', 'Toute la base'], ['desc', 'Descendants de la personne de départ'], ['asc', 'Ancêtres de la personne de départ']])], ['Personne de départ (n° de fiche, vide : celle de la base)', NUM('root', 0, 1e9)], ['Un seul nom de famille (facultatif)', TXT('surname')],
                    ['Couleurs selon', SEL('colorBy', [['surname', 'Le nom de famille'], ['event', 'La sorte d’événement'], ['gender', 'Homme ou femme'], ['one', 'Une seule couleur']])], ['Nombre de couleurs', NUM('maxKeys', 1, 16)], ['Couleur des autres', COL('otherColor')],
                    ['Fond de carte', SEL('basemap', BASEMAPS())], ['Éclaircir le fond (0 à 0,9)', NUM('dim', 0, .9, .05)], ['Teinte du fond', SEL('tone', [['', 'Naturelle'], ['sepia', 'Sépia'], ['grey', 'Noir et blanc']])], ['Couleur de la mer (sans fond)', COL('sea')],
                    ['Taille des points', NUM('dot', 1, 30)], ['Forme des points', SEL('shape', [['circle', 'Ronds'], ['square', 'Carrés']])], ['Chemins (une personne qui change de lieu)', TOG('trails', true)], ['Les chemins restent', TOG('trailStay')], ['Effacer peu à peu les anciens événements', TOG('fadeDead', true)], ['Durée de vie d’un point (années)', NUM('life', 1, 200)], ['Noms des lieux', SEL('labels', [['places', 'Oui, au moment de l’événement'], ['off', 'Non']])],
                    ['Caméra', SEL('cam.mode', [['follow', 'Suit la famille'], ['fit', 'Toute la carte, fixe'], ['keys', 'Points de caméra ◆'], ['kenburns', 'Avance doucement']])], ['Zoom maximum de la caméra', NUM('cam.maxZoom', 1, 8, .5)],
                    ['Ralentir là où il se passe beaucoup', TOG('slow', true)], ['Légendes faites seules', TOG('autoCap.on', true)], ['Nombre de légendes', NUM('autoCap.max', 1, 60)]],
                race: [...titled, ...timeF, ['Quoi', SEL('what', [['surname', 'Les noms de famille'], ['first', 'Les prénoms'], ['firstm', 'Les prénoms des garçons'], ['firstf', 'Les prénoms des filles'], ['place', 'Les lieux de naissance']])], ['Compter', SEL('mode', [['decade', 'Les naissances des dernières années'], ['cumulative', 'Toutes les naissances jusque-là'], ['alive', 'Ceux qui vivent']])], ['Sur combien d’années', NUM('window', 1, 100)], ['Nombre de barres', NUM('top', 3, 30)], ['Échelle fixe (toute la durée)', TOG('fixedScale')], ['Fond', COL('bg')]],
                pyramid: [...titled, ...timeF, ['Tranches d’âge (années)', NUM('step', 1, 20)], ['Âge maximum', NUM('maxAge', 50, 120)], ['Couleur des hommes', COL('colors.m')], ['Couleur des femmes', COL('colors.f')], ['Échelle fixe (toute la durée)', TOG('fixedScale')], ['Fond', COL('bg')]],
                line: [...titled, ...timeF, ['Quoi', SEL('what', [['births', 'Les naissances'], ['deaths', 'Les décès'], ['marriages', 'Les mariages'], ['alive', 'Les vivants'], ['agedeath', 'L’âge moyen au décès']])], ['Par', SEL('per', [['year', 'Année'], ['decade', 'Décennie']])], ['En cumulé', TOG('cumulative')], ['Couleur', COL('color')], ['Remplir sous la courbe', TOG('fill', true)], ['Fond', COL('bg')]],
                borders: [...titled, ...timeF, ['Cadrage', SEL('view', [['france', 'La France'], ['napoleon', 'La France et ses voisins'], ['europe', 'L’Europe de l’Ouest'], ...(/^box:/.test(String(s.view || '')) ? [[s.view, '🌍 ' + (String(s.view).split('|')[1] || T('Ma zone'))]] : [])])], ['Couleur de la France', COL('color')], ['Couleur des autres pays', COL('land')], ['Couleur de la mer', COL('sea')], ['Les dates qui comptent', TOG('events', true)]],
                vectormap: [...titled, ...timeF, ['Apparition des objets', SEL('smooth', [[true, 'En douceur (fondu)'], [false, 'D’un coup']])], ['Caméra', SEL('cam.mode', [['fit', 'Toute la carte'], ['keys', 'Points de caméra ◆'], ['kenburns', 'Avance doucement']])], ['Fond', COL('bg')]],
                house: [...titled, ...(s.floors?.length > 1 ? [['Étage', SEL('level', s.floors.map(([l, n]) => [l, n || String(l)]))]] : []), ['Fondu d’une époque à l’autre (0 à 0,9)', NUM('fade', 0, .9, .05)], ['L’année et le nom de l’époque en légende', TOG('labels', true)], ['Fond', COL('bg')]],
                tree: [...titled, ['Personne de départ (n° de fiche, vide : celle de la base)', NUM('root', 0, 1e9)], ['Générations', NUM('gens', 2, 10)], ['Couleurs', SEL('colorBy', [['branch', 'Côté du père / de la mère'], ['gen', 'Par génération'], ['one', 'Une seule']])], ['Couleur (une seule)', COL('color')], ['Noms', TOG('names', true)], ['Fond', COL('bg')]],
            };
            return [...common, ...(by[s.type] || TYPES[s.type]?.fields?.(s, {SEL, NUM, TOG, COL, TXT, BASEMAPS}) || [])];
        }
        const filmFields = () => [['Police', {k: 'font', type: 'font'}], ['Fond entre les scènes', COL('bg')], ['Signature en bas à droite', TXT('watermark')],
            ['Grande année', SEL('overlays.year', [['tr', 'En haut à droite'], ['tl', 'En haut à gauche'], ['br', 'En bas à droite'], ['bl', 'En bas à gauche'], ['off', 'Cachée']])], ['Taille de l’année', NUM('overlays.yearSize', .3, 3, .1)], ['Couleur de l’année', COL('overlays.yearColor')],
            ['Légende des couleurs', SEL('overlays.legend', [['br', 'En bas à droite'], ['bl', 'En bas à gauche'], ['tr', 'En haut à droite'], ['tl', 'En haut à gauche'], ['off', 'Cachée']])],
            ['Légendes de texte', SEL('overlays.caption', [['bottom', 'En bas'], ['top', 'En haut'], ['off', 'Cachées']])], ['Style des légendes', SEL('overlays.captionStyle', [['dark', 'Cadre sombre'], ['light', 'Cadre clair'], ['band', 'Bande sur toute la largeur']])], ['Taille des légendes', NUM('overlays.captionSize', .5, 2.5, .1)],
            ['Taille des titres', NUM('overlays.titleSize', .02, .1, .002)], ['Couleur des titres', COL('overlays.titleColor')]];
        function fieldHtml(obj, [label, f]) { // obj : la scène (ou le film) ; ses années trouvées (_from, _to) en exemple
            const v = get(obj, f.k), id = 'an-f-' + f.k.replace(/\W/g, '-');
            if (f.type === 'toggle') return `<label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-f="${esc(f.k)}" ${(v === undefined || v === null || v === '' ? f.dflt : v !== false) ? 'checked' : ''} ${ro ? 'disabled' : ''}><i></i>${esc(T(label))}</label>`;
            const ctl = f.type === 'font' ? `<select id="${id}" data-an-f="${esc(f.k)}" ${ro ? 'disabled' : ''}>${fontOpts(v || 'system', null)}</select>`
                : f.type === 'select' ? `<select id="${id}" data-an-f="${esc(f.k)}" ${ro ? 'disabled' : ''}>${f.opts.map(([k, l]) => `<option value="${esc(String(k))}" ${String(v) === String(k) ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`
                : f.type === 'number' ? `<input id="${id}" type="number" data-an-f="${esc(f.k)}" value="${esc(v ?? '')}" min="${f.min}" max="${f.max}" step="${f.st}" ${(f.k === 'from' || f.k === 'to') && obj['_' + f.k] != null ? `placeholder="${esc(String(obj['_' + f.k]))}"` : ''} ${ro ? 'readonly' : ''}>`
                : f.type === 'color' ? `<input id="${id}" type="color" data-an-f="${esc(f.k)}" value="${esc(/^#[0-9a-f]{6}$/i.test(v || '') ? v : '#888888')}" ${ro ? 'disabled' : ''}>`
                : `<input id="${id}" type="text" data-an-f="${esc(f.k)}" value="${esc(v ?? '')}" maxlength="300" ${ro ? 'readonly' : ''}>`;
            return `<label class="an-f" for="${id}"><span>${esc(T(label))}</span>${ctl}</label>`;
        }
        function paintPane() {
            dlg.querySelectorAll('[data-an-tab]').forEach(b => { const on = b.dataset.anTab === tab; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
            const pane = $('[data-an-pane]'), s = S();
            if (tab === 'film') {
                const mus = D().music, vs = D().voices || [];
                pane.innerHTML = `<h4>🎵 ${esc(T('Musique'))}</h4>${mus?.media ? `<p class="an-media">🎵 ${esc(mus.media.title || mus.media.filename)} <button type="button" class="link-button" data-an="musdel">${esc(T('Retirer'))}</button></p>
                        ${[['Volume (0 à 1,5)', NUM('music.vol', 0, 1.5, .05)], ['Fondu au début (s)', NUM('music.fadeIn', 0, 30, .5)], ['Fondu à la fin (s)', NUM('music.fadeOut', 0, 30, .5)], ['Commencer la musique à (s)', NUM('music.start', 0, 3600, 1)], ['En boucle si elle est trop courte', TOG('music.loop', true)], ['Plus bas quand une voix parle', TOG('music.duck', true)], ['Volume sous la voix (0 à 1)', NUM('music.duckLevel', 0, 1, .05)]].map(x => fieldHtml(D(), x)).join('')}`
                    : `<p class="muted">${esc(T('Une musique à toi (un son des médias, ou importé de l’ordinateur).'))}</p>`}${ro ? '' : `<button type="button" class="button small secondary" data-an="mus">🎵 ${esc(mus?.media ? T('Changer la musique…') : T('Choisir une musique…'))}</button>`}
                    <h4>🎙 ${esc(T('Voix'))}</h4>${vs.map((v, i) => `<div class="an-voice"><span>🎙 ${esc(v.media?.title || T('Voix {n}', {n: String(i + 1)}))} · ${esc(fmtT(v.at || 0))}</span><label>${esc(T('Volume'))}<input type="number" min="0" max="2" step=".1" value="${esc(v.vol ?? 1)}" data-an-vvol="${i}" ${ro ? 'readonly' : ''}></label>${ro ? '' : `<button type="button" class="link-button" data-an-vmus="${i}" title="${esc(T('Ce son passe en musique de fond, pour tout le film'))}">🎵 ${esc(T('En faire la musique'))}</button><button type="button" class="link-button" data-an-vdel="${i}">${esc(T('Retirer'))}</button>`}</div>`).join('') || `<p class="muted">${esc(T('Enregistre ta voix en regardant le film : la musique baisse quand tu parles.'))}</p>`}
                    ${ro ? '' : `<div class="an-row"><button type="button" class="button small secondary" data-an="rec">🎙 ${esc(T('Enregistrer ma voix d’ici'))}</button><button type="button" class="button small secondary" data-an="voicepick">＋ ${esc(T('Un son des médias'))}</button></div>`}
                    <button type="button" class="link-button" data-an-tab="son">🔊 ${esc(T('Les pistes son : couper, fondus, courbe de volume, bruitages…'))}</button>
                    <h4>🔤 ${esc(T('Textes et apparence'))}</h4>${filmFields().map(x => fieldHtml(D(), x)).join('')}
                    <h4>⚙️ ${esc(T('Réglages par défaut'))}</h4><p class="muted">${esc(T('Les nouveaux films et les nouvelles scènes partent de ces réglages.'))}</p><button type="button" class="button small secondary" data-an="defaults">${esc(T('Réglages par défaut des nouveaux films…'))}</button>`;
                return;
            }
            if (tab === 'son') { const top0 = pane.scrollTop; pane.innerHTML = sonPane(); pane.scrollTop = top0; return; }
            if (!s) { pane.innerHTML = `<p class="muted">${esc(T('Ajoute une scène : « ＋ Scène ».'))}</p>`; return; }
            if (elOpen) { const top0 = pane.scrollTop; pane.innerHTML = `<h4>${TYPES[s.type]?.icon || ''} ${esc(s.name || T(TYPES[s.type]?.label || ''))}</h4>${elsHtml(s)}`; ext.animV3a?.mount(pane, {ro, changed, draw, cv, S, layer: () => (S()?.layers || []).find(x => 'L:' + x.id === elSel), pNow: () => pNow()}); pane.scrollTop = top0; loadElSt(); return; } // 🧰 v3a : les pastilles de couleur communes
            const mediaRow = s.type === 'image' ? `<p class="an-media">🖼 ${esc(s.media?.title || s.media?.filename || T('Aucune photo'))} ${ro ? '' : `<button type="button" class="link-button" data-an="imgpick">${esc(T('Changer…'))}</button>`}</p>` : '';
            const mapRow = s.type === 'vectormap' ? `<p class="an-media">🗺️ ${esc(s.docName || s.name || '')}${!s.docId && s.doc ? ` <small class="muted">${esc(T('(une copie de la carte)'))}</small>` : ''} ${ro ? '' : `<button type="button" class="link-button" data-an="mappick">${esc(T('Changer…'))}</button>`}</p>` : '';
            const houseRow = s.type === 'house' ? `<p class="an-media">🏠 ${esc(s.houseName || s.name || '')} ${ro ? '' : `<button type="button" class="link-button" data-an="housepick">${esc(T('Changer…'))}</button>`}${s.houseId && ext.openHouse ? ` <button type="button" class="link-button" data-an="houseopen">${esc(T('Ouvrir la maison'))}</button>` : ''}</p>` : '';
            const diaRow = s.type === 'diagram' ? `<p class="an-media">📊 ${esc(s.title || s.name || '')} ${ro ? '' : `<button type="button" class="link-button" data-an="diapick">${esc(T('Changer…'))}</button>`}</p>` : '';
            const colorRows = (s.type === 'migrations' && (s.colorBy || 'surname') !== 'one') || s.type === 'race' || TYPES[s.type]?.colorKeys ? `<h4>🎨 ${esc(T('Couleurs'))}</h4><div class="an-colors" data-an-colors></div>` : '';
            const prm = paramsOf(s), prmRows = prm.length ? `<h4>🎚 ${esc(T('Réglages qui bougent'))}</h4><p class="muted">${esc(T('Mets le curseur du temps où tu veux, puis règle la valeur : un point ◆ se pose à ce moment. Entre deux points, la valeur glisse.'))}</p>
                ${prm.map(P => { const v = pvNow(s, P), id = 'an-pv-' + P.key.replace(/\W/g, '-'); return `<label class="an-f an-pf" for="${id}"><span>${esc(T(P.label))}</span><span class="an-pv"><input id="${id}" type="range" data-an-pv="${esc(P.key)}" min="${P.min}" max="${P.max}" step="${P.step}" value="${v}" ${ro ? 'disabled' : ''}><output data-an-pvo="${esc(P.key)}">${esc(fmtPv(P, v))}</output></span></label>`; }).join('')}` : '';
            pane.innerHTML = `<h4>${TYPES[s.type]?.icon || ''} ${esc(T(TYPES[s.type]?.label || ''))}</h4><button type="button" class="button small secondary an-elbtn" data-an="els" title="${esc(T('Régler à part le titre, l’année, la légende, les textes du dessin… : taille, couleur, police, place'))}">✎ ${esc(T('Personnaliser chaque élément'))}${(RN().elementsOf(s, null) || []).some(el => elMod(s, el)) ? ' ●' : ''}</button>${mediaRow}${diaRow}${mapRow}${houseRow}${fieldsFor(s).map(x => fieldHtml(s, x)).join('')}${TYPES[s.type]?.pane ? '<div class="an-xt" data-an-xt></div>' : ''}${sceneFxHtml(s)}${ro ? '' : `<button type="button" class="button small secondary an-elbtn" data-an="layeradd">＋ ${esc(T('Élément : texte, forme, film, ajustement'))}</button>`}${['migrations', 'race', 'pyramid', 'line'].includes(s.type) && ext.criteria ? `<h4>${esc(T('Seulement les personnes…'))}</h4><div data-an-crit></div>` : ''}${colorRows}${prmRows}
                ${['migrations', 'diagram', 'image', 'vectormap'].includes(s.type) || TYPES[s.type]?.cam ? `<h4>📷 ${esc(T('Caméra'))}</h4><p class="muted">${esc(T('« Points de caméra ◆ » : sur l’aperçu, glisse pour déplacer, molette pour zoomer, puis « 📷 Garder ce cadrage ici ». Entre deux points, la caméra glisse.'))}</p>` : ''}`;
            if (colorRows) paintColors();
            if (TYPES[s.type]?.pane && $('[data-an-xt]')) TYPES[s.type].pane($('[data-an-xt]'), s, {fieldHtml: x => fieldHtml(s, x), ro, changed, draw, proj: D, H: {SEL, NUM, TOG, COL, TXT, BASEMAPS}}); // 🧩 réglages simples, ⚙️ avancés, ↻ refaire
            // « ＋ Ajouter un critère » : les personnes de la scène (course, pyramide, courbe, migrations) ; ↶ : l'historique du film
            const ch = $('[data-an-crit]');
            if (ch && ext.criteria) ext.criteria.mount(ch, {value: s.crit || {match: 'all', rules: []}, onChange: v => { if (ro) return; s.crit = v.rules.some(r => ext.criteria.useful(r)) ? v : undefined; clearTimeout(critT); critT = setTimeout(() => changed({list: false, tl: false}), 400); }});
        }
        let critT = 0;
        async function paintColors() {
            const s = S(), box = $('[data-an-colors]'); if (!box) return;
            const [W, H] = RN().sizeOf(D().format, pq), st = await RN().prepare(s, W, H);
            const keys = s.type === 'race' ? (st.R ? st.R.keys.slice(0, 30) : []) : st.keys || [];
            if (!$('[data-an-colors]')) return;
            box.innerHTML = keys.map((k, i) => `<label class="an-col"><input type="color" value="${esc(s.colors?.[k] || st.colOf?.(k) || RN().PALETTE[i % RN().PALETTE.length])}" data-an-color="${esc(k)}" ${ro ? 'disabled' : ''}><span>${esc(st.keyLabel?.(k) || k)}</span></label>`).join('') || `<p class="muted">${esc(T('Les couleurs apparaissent quand les données sont lues.'))}</p>`;
        }

        /* ── ✎ personnaliser chaque élément (scene.els, contrat elementsOf en tête de heritage-anim-render.js) : replié, s'ouvre sur demande ── */
        // 🔤 la liste commune des polices de l'app (app-fonts.js) ; « Classique », « Arrondie », « Machine à écrire » des anciens films : gardées si choisies
        const FONTS_OLD = [['serif', 'Classique (empattements)'], ['rounded', 'Arrondie'], ['mono', 'Machine à écrire']];
        function fontOpts(v, first) { v = String(v || ''); const F = window.LCNDA_FONTS; const old = FONTS_OLD.filter(x => x[0] === v); return F ? F.options(v, {first: first === null ? null : first, extra: old}) : `<option value="${esc(v)}" selected>${esc(v)}</option>`; }
        const WEIGHTS_EL = [['', 'Comme au départ'], ['400', 'Normale'], ['600', 'Demi-grasse'], ['700', 'Grasse'], ['800', 'Très grasse']];
        const POS_EL = [['tl', 'En haut à gauche'], ['tc', 'En haut au milieu'], ['tr', 'En haut à droite'], ['ml', 'Au milieu à gauche'], ['mc', 'Au milieu'], ['mr', 'Au milieu à droite'], ['bl', 'En bas à gauche'], ['bc', 'En bas au milieu'], ['br', 'En bas à droite']];
        const elCfg = (s, k) => { const c = s?.els?.[k]; return c && typeof c === 'object' ? c : {}; };
        const elHidden = (s, el) => !!elCfg(s, el.key).hide || (el.hideField ? s[el.hideField] === false : false);
        const elMod = (s, el) => Object.keys(elCfg(s, el.key)).length > 0 || (el.hideField ? s[el.hideField] === false : false) || (el.props?.includes('fpos') && !!s.footPos);
        const elsNow = () => { const s = S(); return s ? RN().elementsOf(s, elSt && elSt.id === s.id ? elSt.st : null, {all: true}) : []; };
        /** un réglage d'un élément (sans historique : changed() ensuite) ; une valeur « comme au départ » s'efface */
        function setEl(s, el, prop, v) {
            if (prop === 'text' && el.field) { s[el.field] = String(v).slice(0, 300); return; }
            if (prop === 'fpos') { if (['below', 'above', 'left', 'right'].includes(v)) s.footPos = v; else delete s.footPos; return; } // une place pour les trois (le rendu commun les pose ensemble)
            if (prop === 'hide' && el.hideField) { s[el.hideField] = !v; if (s.els?.[el.key]) delete s.els[el.key].hide; return; }
            s.els = s.els && typeof s.els === 'object' ? s.els : {};
            const c = {...(s.els[el.key] || {})};
            const dflt = v === '' || v === null || v === undefined || (prop === 'size' && Number(v) === 1) || (prop === 'op' && Number(v) === 1) || (prop === 'box' && v === true) || (prop === 'hide' && !v) || ((prop === 'dx' || prop === 'dy') && !Number(v));
            if (dflt) delete c[prop]; else c[prop] = v;
            if (Object.keys(c).length) s.els[el.key] = c; else delete s.els[el.key];
            if (!Object.keys(s.els).length) delete s.els;
        }
        function resetEl(s, el) { if (s.els) { delete s.els[el.key]; if (!Object.keys(s.els).length) delete s.els; } if (el.hideField) s[el.hideField] = true; if (el.props?.includes('fpos')) delete s.footPos; }
        const pct = v => `${Math.round(v * 100)} %`;
        function elControls(s, el) {
            const c = elCfg(s, el.key), id = p => `an-e-${el.key.replace(/\W/g, '-')}-${p}`, dis = ro ? 'disabled' : '', P = el.props, out = [];
            const row = (p, label, ctl) => `<label class="an-f" for="${id(p)}"><span>${esc(T(label))}</span>${ctl}</label>`;
            const range = (p, min, max, st, v, txt) => `<span class="an-pv"><input id="${id(p)}" type="range" data-an-ep="${p}" min="${min}" max="${max}" step="${st}" value="${v}" ${dis}><output data-an-epo="${p}">${esc(txt)}</output></span>`;
            if (P.includes('hide')) out.push(`<label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-ep="hide" ${elHidden(s, el) ? '' : 'checked'} ${dis}><i></i>${esc(T('Afficher'))}</label>`);
            if (el.hint) out.push(`<p class="muted an-el-hint">${esc(T(el.hint))}</p>`);
            if (P.includes('text')) {
                const v = el.field ? s[el.field] ?? '' : c.text ?? '', ph = (el.okey ? String(s.spec?.o?.[el.okey] ?? '') : '') || el.ph || '';
                out.push(row('text', 'Texte', `<input id="${id('text')}" type="text" data-an-ep="text" value="${esc(v)}" placeholder="${esc(ph)}" maxlength="300" ${ro ? 'readonly' : ''}>`));
            }
            if (P.includes('size')) { const v = Number(c.size) || 1; out.push(row('size', 'Taille', range('size', .3, 4, .05, v, `× ${v.toLocaleString(document.documentElement.lang || 'fr', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`))); }
            if (P.includes('color')) out.push(row('color', el.colorLabel || 'Couleur', `<span class="an-el-col"><input id="${id('color')}" type="color" data-an-ep="color" value="${esc(/^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : '#888888')}" ${dis}><small class="muted">${esc(c.color ? '' : T('comme au départ'))}</small></span>`));
            if (P.includes('stroke')) out.push(row('stroke', 'Contour', `<span class="an-el-col"><input id="${id('stroke')}" type="color" data-an-ep="stroke" value="${esc(/^#[0-9a-f]{6}$/i.test(c.stroke || '') ? c.stroke : '#c8c3b8')}" ${dis}><small class="muted">${esc(c.stroke ? '' : T('comme au départ'))}</small></span>`));
            if (P.includes('font')) out.push(row('font', 'Police', `<select id="${id('font')}" data-an-ep="font" ${dis}>${fontOpts(c.font, T('Comme le film'))}</select>`));
            if (P.includes('weight')) out.push(row('weight', 'Graisse', `<select id="${id('weight')}" data-an-ep="weight" ${dis}>${WEIGHTS_EL.map(([k, l]) => `<option value="${k}" ${String(c.weight || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`));
            if (P.includes('fpos')) out.push(row('fpos', 'Place (groupes, note et source)', `<select id="${id('fpos')}" data-an-ep="fpos" ${dis}>${[['', 'Comme au départ'], ['below', 'Sous le dessin'], ['above', 'Au-dessus du dessin'], ['left', 'À gauche du dessin'], ['right', 'À droite du dessin']].map(([k, l]) => `<option value="${k}" ${String(s.footPos || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`));
            if (P.includes('align')) out.push(row('align', 'Alignement', `<select id="${id('align')}" data-an-ep="align" ${dis}>${[['', 'Comme au départ'], ['center', 'Centré'], ['left', 'À gauche'], ...(el.tx ? [['right', 'À droite']] : [])].map(([k, l]) => `<option value="${k}" ${String(c.align || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`));
            (Array.isArray(el.opts) ? el.opts : []).forEach(o => { if (o && /^\w{1,20}$/.test(o.p || '') && Array.isArray(o.list)) out.push(row(o.p, o.label || o.p, `<select id="${id(o.p)}" data-an-ep="${o.p}" ${dis}>${o.list.map(([k, l]) => `<option value="${esc(k)}" ${String(c[o.p] ?? '') === String(k) ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`)); }); // 🧩 les choix propres d'un élément (forme, trait, coins, italique, alignement : heritage-anim-scenes12.js)
            if (P.includes('pos')) out.push(`<div class="an-f an-el-posrow"><span>${esc(T('Place'))}</span><span class="an-el-pos" role="group" aria-label="${esc(T('Place'))}">${POS_EL.map(([k, l]) => `<button type="button" data-an-epos="${k}" class="${c.pos === k ? 'is-on' : ''}" title="${esc(T(l))}" aria-label="${esc(T(l))}" aria-pressed="${c.pos === k}" ${dis}></button>`).join('')}</span><button type="button" class="link-button an-el-posdef" data-an-epos="" ${dis} aria-pressed="${!c.pos}">${esc(T('Comme au départ'))}</button></div>`);
            if (P.includes('move')) {
                const dx = Number(c.dx) || 0, dy = Number(c.dy) || 0;
                out.push(row('dx', '← Décalage →', range('dx', -.5, .5, .005, dx, pct(dx))), row('dy', '↑ Décalage ↓', range('dy', -.5, .5, .005, dy, pct(dy))));
            }
            if (P.includes('op')) { const v = c.op === undefined ? 1 : Number(c.op); out.push(row('op', 'Opacité', range('op', 0, 1, .05, v, pct(v)))); }
            if (P.includes('box')) out.push(`<label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-ep="box" ${c.box === false ? '' : 'checked'} ${dis}><i></i>${esc(T('Cadre derrière le texte'))}</label>`);
            if (el.layer) out.push(layerPanelHtml(s, el));
            out.push(kfPanelHtml(s, el));
            if (!ro) out.push(`<button type="button" class="button small secondary an-el-reset" data-an="elreset" ${elMod(s, el) ? '' : 'disabled'}>↺ ${esc(T('Remettre comme au départ'))}</button>`);
            return out.join('');
        }
        function elsHtml(s) {
            const L = elsNow(); if (L.length && !L.some(e => e.key === elSel)) elSel = '';
            return `<div class="an-els" data-an-els><div class="an-els-top"><button type="button" class="link-button" data-an="elsclose">← ${esc(T('Réglages de la scène'))}</button></div>
                <h4>✎ ${esc(T('Chaque élément'))}${ro ? '' : ` <button type="button" class="link-button an-addel" data-an="layeradd">＋ ${esc(T('Élément'))}</button>`}</h4><p class="muted">${esc(T('Clique un élément dans l’aperçu pour le choisir, glisse-le pour le déplacer. ↶ Annuler défait chaque changement.'))}</p>
                <div class="an-els-list">${L.map(el => { const on = el.key === elSel, mod = elMod(s, el), hid = elHidden(s, el);
                    return `<div class="an-el${on ? ' is-on' : ''}${hid ? ' is-hid' : ''}" data-an-elrow="${esc(el.key)}"><button type="button" class="an-el-h" data-an-el="${esc(el.key)}" aria-expanded="${on}"><span aria-hidden="true">${el.icon || '•'}</span><span class="an-el-n">${esc(T(el.label))}</span>${hid ? `<small class="muted">${esc(T('caché'))}</small>` : ''}${mod ? `<span class="an-el-mod" title="${esc(T('Modifié'))}" aria-label="${esc(T('Modifié'))}">●</span>` : ''}</button>
                        ${on ? `<div class="an-el-b">${elControls(s, el)}</div>` : ''}</div>`; }).join('')}</div>
                ${ro ? '' : `<button type="button" class="button small secondary an-el-resetall" data-an="elresetall" title="${esc(T('Tout remettre comme au départ'))}" ${L.some(el => elMod(s, el)) ? '' : 'disabled'}>${esc(T('↺ Remettre comme au départ'))}</button>`}</div>`;
        }
        /** la préparation de la scène (pour ne lister que ce qui est dans le dessin), puis le panneau */
        async function loadElSt() {
            const s = S(); if (!s) return;
            const [W, H] = RN().sizeOf(D().format, pq), st = await RN().prepare(s, W, H);
            if (S() !== s) return; const fresh = !elSt || elSt.id !== s.id || elSt.st !== st; elSt = {id: s.id, st}; if (fresh && elOpen && tab === 'scene') paintPane();
        }
        /** l'élément sous la souris (cadres rendus par drawFrame ; ceux du SVG d'un diagramme mesurés une fois par image) */
        const dgBoxCache = new WeakMap();
        function elBoxes() {
            const info = lastInfo, s = S(); if (!info || !s || info.i !== sel) return [];
            const out = (info.boxes || []).map(b => ({...b}));
            const put = info.put; if (put?.r?.svg) {
                const items = RN().elementsOf(s, null).filter(e => e.sel);
                let bx = dgBoxCache.get(put.r); if (!bx) { bx = RN().svgBoxes(put.r.svg, items); dgBoxCache.set(put.r, bx); }
                const kx = put.w / put.sw, ky = put.h / put.sh;
                Object.entries(bx).forEach(([key, b]) => out.push({key, svg: true, x: put.x + (b.x - put.sx) * kx, y: put.y + (b.y - put.sy) * ky, w: b.w * kx, h: b.h * ky}));
            }
            return out;
        }
        function hitAt(cx, cy) {
            const r = cv.getBoundingClientRect(); if (!r.width) return null;
            const x = (cx - r.left) * cv.width / r.width, y = (cy - r.top) * cv.height / r.height, inB = b => x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3;
            const all = elBoxes(), known = new Set(RN().elementsOf(S(), null, {all: true}).map(e => e.key));
            const over = all.filter(b => !b.svg && b.key !== 'picture' && known.has(b.key) && inB(b)).pop(); if (over) return over;
            const inside = all.filter(b => b.svg && known.has(b.key) && inB(b)).sort((a, b) => a.w * a.h - b.w * b.h)[0]; if (inside) return inside;
            return all.find(b => b.key === 'picture' && known.has('picture') && inB(b)) || null;
        }
        /** le cadre de l'élément choisi, par-dessus l'aperçu (pas dans la vidéo) */
        function paintElSel() {
            const box = $('[data-an-elsel]'); if (!box) return;
            const b = elOpen && elSel ? elBoxes().find(x => x.key === elSel) : null;
            if (!b) { box.hidden = true; paintPath(); return; }
            const r = cv.getBoundingClientRect(), v = view.getBoundingClientRect(), k = r.width / cv.width;
            Object.assign(box.style, {left: `${r.left - v.left + b.x * k}px`, top: `${r.top - v.top + b.y * k}px`, width: `${Math.max(4, b.w * k)}px`, height: `${Math.max(4, b.h * k)}px`}); box.hidden = false;
            paintPath();
        }
        function openEls(key = '') { elOpen = true; if (key) elSel = key; tab = 'scene'; paintPane(); paintElSel(); if (key) $(`[data-an-elrow="${CSS.escape(key)}"]`)?.scrollIntoView({block: 'nearest'}); }

        /* ── la ligne de temps ── */
        const pOfScene = () => { const s = S(); if (!s) return 0; const d = RN().durOf(s); return clamp((t - sceneStart(sel)) / d, 0, 1); };
        /* ── 🎚 les réglages qui bougent (diagramme dont la sorte déclare animParams) ── */
        const paramsOf = s => (RN().sceneParamsOf ? RN().sceneParamsOf(s) : s?.type === 'diagram' && s.spec && RN().animParamsOf ? RN().animParamsOf(s.spec) : []);
        const localOf = () => { const s = S(); return s ? clamp(t - sceneStart(sel), 0, RN().durOf(s)) : 0; };
        /** la valeur d'un réglage maintenant : celle des points ◆, sinon celle du diagramme, sinon sa valeur de départ */
        const pvNow = (s, P) => { const v = RN().paramValue(P, s.params?.[P.key], pOfScene(), localOf()); if (Number.isFinite(v)) return v; const g0 = Number(P.get(s.spec)); return Number.isFinite(g0) ? clamp(g0, P.min, P.max) : P.default; };
        const fmtPv = (P, v) => `${Number(v).toLocaleString(document.documentElement.lang || 'fr', {maximumFractionDigits: P.step < .1 ? 2 : P.step < 1 ? 1 : 0})}${P.unit ? ' ' + (P.unit.length > 2 ? T(P.unit) : P.unit) : ''}`; // « % », « ° », « km » : tels quels
        /** un point ◆ à l'avancement p (remplace celui qui était au même moment) */
        function setPKey(s, key, p, v) {
            const P = paramsOf(s).find(x => x.key === key); if (!P || !Number.isFinite(v)) return;
            s.params = s.params && typeof s.params === 'object' ? s.params : {};
            const old = (s.params[key] || []).find(k => Math.abs(k.t - p) <= .005), L = (s.params[key] || []).filter(k => Math.abs(k.t - p) > .005);
            L.push({t: Math.round(p * 1000) / 1000, v: Math.round(clamp(v, P.min, P.max) * 1e6) / 1e6, e: old?.e === 'ease' ? 'ease' : 'linear'}); L.sort((a, b) => a.t - b.t);
            s.params[key] = L; changed();
        }
        function pkeyMenu(el, key, i) {
            const s = S(), P = paramsOf(s).find(x => x.key === key), k = s?.params?.[key]?.[i]; if (!P || !k) return;
            UI().menuAt?.(el, [
                {icon: '⏱', label: T('Aller à ce point'), run: () => { t = sceneStart(sel) + k.t * RN().durOf(s); stopPlay(); draw(); }},
                {icon: '✎', label: T('Changer la valeur…'), run: async () => { const n = await A().askText({title: T(P.label), message: T('De {a} à {b}.', {a: fmtPv(P, P.min), b: fmtPv(P, P.max)}), value: String(k.v), okLabel: T('Valider')}); if (n === null || n === undefined || !String(n).trim()) return; const v = Number(String(n).replace(',', '.').replace(/[^\d.+-]/g, '')); if (!Number.isFinite(v)) return; k.v = Math.round(clamp(v, P.min, P.max) * 1e6) / 1e6; changed({pane: true}); }},
                '-', {icon: k.e !== 'ease' ? '✓' : '', label: T('Jusqu’au point suivant : régulier'), run: () => { k.e = 'linear'; changed(); }},
                {icon: k.e === 'ease' ? '✓' : '', label: T('Jusqu’au point suivant : en douceur'), run: () => { k.e = 'ease'; changed(); }},
                '-', {icon: '🗑', label: T('Enlever le point'), danger: true, run: () => { s.params[key].splice(i, 1); changed({pane: true}); }},
            ], {title: `${T(P.label)} · ${fmtPv(P, Number(k.v))}`});
        }
        async function yearToP(s, y) { const [W, H] = RN().sizeOf(D().format, pq), st = await RN().prepare(s, W, H), rg = RN().range(s); for (let j = 0; j <= 300; j++) if (RN().yearAt(rg, j / 300, st.warp) >= y) return j / 300; return 1; }
        async function paintTimeline() {
            const box = $('[data-an-tl]'), s = S(), tot = total() || 1;
            const film = `<div class="an-trk-row"><b>🎞 ${esc(T('Film'))}</b><div class="an-trk an-film" data-an-film>${D().scenes.map((x, i) => `<button type="button" class="an-blk${i === sel ? ' is-on' : ''}" style="left:${sceneStart(i) / tot * 100}%;width:${RN().durOf(x) / tot * 100}%" data-an-go="${i}" title="${esc(x.name || '')}">${TYPES[x.type]?.icon || ''} ${esc(x.name || '')}</button>`).join('')}<span class="an-head" data-an-head></span></div></div>
                ${markersHtml()}${tracksHtml()}`;
            let scene = '';
            if (s) {
                const [W, H] = RN().sizeOf(D().format, pq), st = await RN().prepare(s, W, H), rg = RN().range(s), dated = Number.isFinite(Number(rg.from)) && Number.isFinite(Number(rg.to)) && rg.to > rg.from;
                const ticks = dated ? Array.from({length: 5}, (_, j) => Math.round(rg.from + (rg.to - rg.from) * j / 4)) : Array.from({length: 5}, (_, j) => fmtT(RN().durOf(s) * j / 4));
                const capPos = async c => (Number.isFinite(c.year) ? await yearToP(s, c.year) : Number(c.t) || 0);
                const caps = await Promise.all((s.captions || []).map(async (c, i) => `<span class="an-blk v" style="left:${(await capPos(c)) * 100}%;width:${Math.max(4, (Number(c.dur) || 3.5) / RN().durOf(s) * 100)}%" data-an-cap="${i}" title="${esc(T('Glisser : changer le moment · double-clic : écrire'))}">${esc(c.text || '…')}</span>`));
                const autos = await Promise.all((st.caps || []).map(async c => `<span class="an-blk v is-auto${(s.hiddenAuto || []).includes(c.text) ? ' is-off' : ''}" style="left:${(await capPos(c)) * 100}%;width:${Math.max(4, 3.5 / RN().durOf(s) * 100)}%" data-an-acap="${esc(c.text)}" title="${esc(T('Légende faite seule : clic pour la cacher ou la montrer, double-clic pour l’écrire à ta façon'))}">${esc(c.text)}</span>`));
                const keys = (s.cam?.keys || []).map((k, i) => `<span class="an-key" style="left:${k.t * 100}%" data-an-key="${i}" title="${esc(T('Point de caméra : clic pour y aller, glisser pour le déplacer, double-clic pour l’enlever'))}"></span>`).join('');
                const pics = (s.pics || []).map((pc, i) => `<span class="an-blk g" style="left:${(Number(pc.t) || 0) * 100}%;width:${Math.max(4, (Number(pc.dur) || 3) / RN().durOf(s) * 100)}%" data-an-pic="${i}" title="${esc(T('Glisser : changer le moment · clic : réglages'))}">🖼 ${esc(pc.media?.title || '')}</span>`).join('');
                scene = `<div class="an-tl-head"><b>${TYPES[s.type]?.icon || ''} ${esc(s.name || '')}</b><span class="an-ticks">${ticks.map(x => `<span>${esc(String(x))}</span>`).join('')}</span></div>
                    ${dated ? `<div class="an-trk-row"><b>📅 ${esc(T('Temps'))}</b><div class="an-trk"><span class="an-blk" style="left:0;width:100%">${esc(String(rg.from))} → ${esc(String(rg.to))}${s.slow !== false && s.type === 'migrations' ? ` · ${esc(T('ralenti là où il se passe beaucoup'))}` : ''}</span><span class="an-head" data-an-shead></span></div></div>` : ''}
                    ${['migrations', 'diagram', 'vectormap'].includes(s.type) || TYPES[s.type]?.cam ? `<div class="an-trk-row"><b>📷 ${esc(T('Caméra'))}</b><div class="an-trk" data-an-keys>${keys}<span class="an-head" data-an-shead></span></div>${ro ? '' : `<button type="button" class="link-button" data-an="camkey">📷 ${esc(T('Garder ce cadrage ici'))}</button>`}</div>` : ''}
                    ${paramsOf(s).map(P => `<div class="an-trk-row an-prow"><b title="${esc(T(P.label))}">🎚 ${esc(T(P.label))}</b><div class="an-trk" data-an-ptrk="${esc(P.key)}">${(s.params?.[P.key] || []).map((k, i) => `<span class="an-key an-pkey${k.e === 'ease' ? ' is-ease' : ''}" style="left:${clamp(Number(k.t) || 0, 0, 1) * 100}%" data-an-pkey="${esc(P.key)}|${i}" title="${esc(`${T(P.label)} : ${fmtPv(P, Number(k.v))} — ${T('clic : réglages · glisser : déplacer · double-clic : enlever')}`)}"></span>`).join('')}<span class="an-head" data-an-shead></span></div><span class="an-pact"><output data-an-pvo="${esc(P.key)}">${esc(fmtPv(P, pvNow(s, P)))}</output>${ro ? '' : `<button type="button" class="link-button" data-an="pkey" data-an-k="${esc(P.key)}">◆ ${esc(T('Point ici'))}</button>`}</span></div>`).join('')}
                    <div class="an-trk-row"><b>💬 ${esc(T('Légendes'))}</b><div class="an-trk" data-an-caps>${autos.join('')}${caps.join('')}<span class="an-head" data-an-shead></span></div>${ro ? '' : `<button type="button" class="link-button" data-an="capadd">＋ ${esc(T('Légende ici'))}</button>`}</div>
                    ${s.type !== 'title' ? `<div class="an-trk-row"><b>🖼 ${esc(T('Images'))}</b><div class="an-trk" data-an-pics>${pics}<span class="an-head" data-an-shead></span></div>${ro ? '' : `<button type="button" class="link-button" data-an="picadd">＋ ${esc(T('Image ici'))}</button>`}</div>` : ''}`;
                scene += layersRowHtml(s) + kfRowsHtml(s);
            }
            box.innerHTML = `<div class="an-tl">${film}${scene}</div>`;
            paintWaves(); loadDurs().then(fresh => { if (fresh && dlg.isConnected) paintTimeline(); });
            paintPlayhead();
        }
        function paintPlayhead() {
            const tot = total() || 1;
            dlg.querySelectorAll('[data-an-head]').forEach(h => { h.style.left = (t / tot * 100) + '%'; });
            const p = pOfScene(); dlg.querySelectorAll('[data-an-shead]').forEach(h => { h.style.left = (p * 100) + '%'; });
            const s = S(), cb = $('[data-an-cambar]');
            if (cb) cb.innerHTML = s && s.cam?.mode === 'keys' && !ro ? `<button type="button" class="link-button" data-an="camkey">📷 ${esc(T('Garder ce cadrage ici'))}</button>${liveCam ? ` <button type="button" class="link-button" data-an="camreset">${esc(T('Annuler le cadrage'))}</button>` : ''}` : '';
            const hint = $('[data-an-camhint]'); if (hint) { hint.hidden = !(s && s.cam?.mode === 'keys'); hint.textContent = T('Glisser : déplacer · molette : zoomer'); }
            paramsOf(s).forEach(P => { const v = pvNow(s, P), k = CSS.escape(P.key); dlg.querySelectorAll(`[data-an-pvo="${k}"]`).forEach(o => { o.textContent = fmtPv(P, v); }); const r = $(`[data-an-pv="${k}"]`); if (r && document.activeElement !== r) r.value = String(v); });
        }
        const paintFmt = () => { $('[data-an-fmt]').innerHTML = [['16:9', '16:9'], ['1:1', T('Carré')], ['9:16', T('Vertical')], ['4:3', '4:3']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${D().format === k}" class="${D().format === k ? 'is-active' : ''}" data-an-fmtv="${k}" ${ro ? 'disabled' : ''}>${esc(l)}</button>`).join(''); };
        function paintAll() { paintFmt(); paintList(); paintPane(); paintTimeline(); draw(); }

        /* ═════ 🔊 les pistes son (comme le Montage vidéo : plusieurs pistes, sons déplaçables et coupables, onde, fondus, courbe de volume, muet / solo) ═════
         * Données (contrat en tête de heritage-anim-fx.js) : D().tracks (absentes : Musique, Voix, Bruitages), D().music (la musique de fond),
         * D().voices (les sons posés : {id, track, media, at, in, len, vol, fadeIn, fadeOut, loop, env}). Le mélange : le moteur son commun. */
        const tracks = () => FX().tracksOf(D());
        const ownTracks = () => { if (!Array.isArray(D().tracks) || !D().tracks.length) D().tracks = FX().TRACKS0(); return D().tracks; };
        const planNow = () => FX().audioPlan(D(), total() || 1, durs);
        const clipById = id => (id === 'bg' ? (D().music?.media ? D().music : null) : (D().voices || []).find(v => v.id === id) || null);
        const planClip = id => { for (const x of planNow()) { const c = x.clips.find(c => c.id === id); if (c) return {...c, track: x.track}; } return null; };
        const ck = (id, k) => (id === 'bg' && k === 'in' ? 'start' : k);
        const srcDur = m => durs[m?.filename] || 0;
        /** la musique de fond devient des sons posés sur sa piste (pour la couper, la déplacer…) ; sa baisse sous la voix passe à la piste */
        function bgToClips() {
            const mc = planClip('bg'); if (!mc) return null; const m = D().music, L = ownTracks(), tr = L.find(x => x.id === mc.track.id);
            if (tr) { tr.duck = m.duck !== false; tr.duckLevel = Number(m.duckLevel ?? .3); }
            const v = {id: uid(), track: mc.track.id, media: m.media, at: mc.at, in: mc.in, len: Math.round(mc.len * 100) / 100, vol: mc.vol, fadeIn: mc.fadeIn, fadeOut: mc.fadeOut, loop: mc.loop, env: (m.env || []).slice()};
            D().voices = D().voices || []; D().voices.push(v); D().music = null; if (aSel === 'bg') aSel = v.id; return v;
        }
        /** la durée de chaque son (lue une fois) : pour l'onde, la longueur d'un son qui ne boucle pas */
        async function loadDurs() {
            const files = new Map(); planNow().forEach(x => x.clips.forEach(c => files.set(c.media.filename, c.media))); let fresh = false;
            for (const [fn, m] of files) { if (durs[fn] !== undefined) continue; durs[fn] = 0; const b = await EX().decodeKept?.(m); if (b) { durs[fn] = b.duration; peaksOf[fn] = AE()?.peaks ? AE().peaks(b, Math.max(64, Math.round(b.length / 4000))) : null; fresh = true; } }
            return fresh;
        }
        /* ── 🔖 repères de la ligne de temps (nommés, colorés) + 🥁 temps forts de la musique ; 🧲 aimantation ── */
        const MK_COLORS = [['#e8590c', 'Orange'], ['#055dff', 'Bleu'], ['#2b8a3e', 'Vert'], ['#c2255c', 'Rose'], ['#7048e8', 'Violet'], ['#111111', 'Noir']];
        const markers = () => (Array.isArray(D().markers) ? D().markers : []);
        function markersHtml() {
            const tot = total() || 1, beats = Array.isArray(D().beats) ? D().beats : [], on = D().snapBeats !== false;
            return `<div class="an-trk-row an-mkrow"><b>🔖 ${esc(T('Repères', {ctx: 'markers'}))}</b><div class="an-trk an-mktrk" data-an-mktrk>${beats.filter(b => b <= tot).slice(0, 3000).map(b => `<i class="an-beat" style="left:${b / tot * 100}%"></i>`).join('')}${markers().map(m => `<span class="an-mk" style="left:${clamp(Number(m.t) || 0, 0, tot) / tot * 100}%;--mk:${esc(/^#[0-9a-f]{6}$/i.test(m.color || '') ? m.color : '#e8590c')}" data-an-mk="${esc(m.id)}" title="${esc(`${m.name || T('Repère')} · ${fmtT(Number(m.t) || 0)} — ${T('glisser : déplacer · clic : menu · double-clic : renommer')}`)}"><em>${esc(m.name || '')}</em></span>`).join('')}<span class="an-head" data-an-head></span></div>${ro ? '' : `<span class="an-tact"><button type="button" class="link-button" data-an="mkadd">＋ ${esc(T('Repère ici'))}</button><button type="button" class="link-button" data-an="beats" title="${esc(T('Trouver les temps forts de la musique : les éléments glissés s’y collent'))}">🥁 ${esc(beats.length ? T('Temps : {n}', {n: String(beats.length)}) : T('Temps de la musique'))}</button>${beats.length ? `<label class="an-snapb"><input type="checkbox" data-an-snapbeats ${on ? 'checked' : ''}> 🧲</label>` : ''}</span>`}</div>`;
        }
        /** 🧲 un moment du film (s) collé au repère, au temps fort, à la tête de lecture ou au début de scène le plus proche (à 8 pixels près) ; Alt : sans aimant */
        function snapT(tt, pxPerSec, ev = null) {
            if (ev?.altKey || !(pxPerSec > 0)) return tt;
            const tol = 8 / pxPerSec, c = [t, ...markers().map(m => Number(m.t) || 0), ...D().scenes.map((_, i) => sceneStart(i))];
            if (D().snapBeats !== false && Array.isArray(D().beats)) c.push(...D().beats);
            let best = tt, bd = tol; c.forEach(x => { const dd = Math.abs(x - tt); if (dd < bd) { bd = dd; best = x; } }); return best;
        }
        function markerMenu(btn, m) {
            UI().menuAt?.(btn, [
                {icon: '⏱', label: T('Aller à ce repère'), run: () => { t = clamp(Number(m.t) || 0, 0, total()); stopPlay(); const at = RN().scenesAt(D(), t); if (at && at.i !== sel) { sel = at.i; paintList(); paintPane(); paintTimeline(); } paintPlayhead(); draw(); }},
                {icon: '✎', label: T('Renommer…'), run: () => renameMarker(m)},
                '-', ...MK_COLORS.map(([c, l]) => ({icon: m.color === c ? '✓' : '●', label: T(l), run: () => { m.color = c; changed({redraw: false}); }})),
                '-', {icon: '🗑', label: T('Enlever le repère'), danger: true, run: () => { const L = markers(), i = L.indexOf(m); if (i < 0) return; L.splice(i, 1); changed({redraw: false}); undoMsg(T('Repère enlevé.'), () => { if (!back(D().markers = markers(), i, m)) return {already: true}; changed({redraw: false}); }); }},
            ], {title: `🔖 ${m.name || T('Repère')} · ${fmtT(Number(m.t) || 0)}`});
        }
        async function renameMarker(m) { const n = await A().askText({title: T('Nom du repère'), value: m.name || '', okLabel: T('Valider')}); if (n == null) return; m.name = String(n).trim().slice(0, 60); changed({redraw: false}); }
        /** 🥁 les temps forts de la musique (piste Musique, ou à défaut tout le son), en secondes du film */
        async function findBeats() {
            const plan = planNow(), tr = plan.find(x => x.track.kind === 'music' && x.clips.length) || plan.find(x => x.clips.length);
            if (!tr) { A().toast(T('Pose d’abord une musique (onglet 🔊 Son).'), 'error'); return; }
            A().toast(T('Écoute de la musique…'));
            const out = [];
            for (const c of tr.clips) {
                const b = await EX().decodeKept?.(c.media); if (!b) continue;
                const n = b.length, x = new Float32Array(n); for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) x[i] += d[i] / b.numberOfChannels; }
                const res = ext._montage?.beatsOf ? await ext._montage.beatsOf(x, b.sampleRate) : {beats: FX().beatsSimple(x, b.sampleRate)};
                const sd = b.duration; let pos = 0, off = c.in || 0, guard = 0;
                while (pos < c.len - 1e-3 && guard++ < 200) { const seg = Math.min(sd - off, c.len - pos); (res.beats || []).forEach(bt => { if (bt >= off && bt < off + seg) out.push(Math.round((c.at + pos + bt - off) * 1000) / 1000); }); pos += seg; off = 0; if (!c.loop) break; }
            }
            if (!out.length) { A().toast(T('Aucun temps net dans ce son (il n’a peut-être pas de rythme marqué).'), 'error'); return; }
            D().beats = [...new Set(out)].sort((a, b) => a - b).slice(0, 5000); changed({redraw: false}); A().toast(T('{n} temps trouvés : les éléments glissés s’y collent (🧲, Alt pour s’en passer).', {n: String(D().beats.length)}));
        }
        function tracksHtml() {
            const tot = total() || 1, solo = tracks().some(t => t.solo);
            return planNow().map(({track: tr, clips}) => { const K = FX().TRACK_KINDS[tr.kind] || FX().TRACK_KINDS.sfx, off = tr.mute || (solo && !tr.solo);
                return `<div class="an-trk-row an-arow${off ? ' is-off' : ''}"><b class="an-tname" title="${esc(tr.name)}">${K.icon} ${esc(T(tr.name))}</b><div class="an-trk an-atrk" data-an-atrk="${esc(tr.id)}">${clips.map(c => `<div class="an-clip${aSel === c.id ? ' is-on' : ''}${c.bg ? ' is-bg' : ''}" style="left:${c.at / tot * 100}%;width:${Math.max(.4, Math.min(c.len, tot - c.at) / tot * 100)}%" data-an-clip="${esc(c.id)}" title="${esc(`${c.media.title || c.media.filename} · ${fmtT(c.at)} → ${fmtT(c.at + c.len)} — ${T('glisser : déplacer (ou changer de piste) · bords : raccourcir · clic : réglages')}`)}"><canvas data-an-wave="${esc(c.id)}" aria-hidden="true"></canvas><span class="an-clip-n">${c.loop ? '🔁 ' : ''}${esc(c.media.title || c.media.filename)}</span>${ro ? '' : '<i class="an-trim l" data-an-trim="l"></i><i class="an-trim r" data-an-trim="r"></i>'}</div>`).join('')}<span class="an-head" data-an-head></span></div>
                    <span class="an-tact">${ro ? '' : `<button type="button" class="an-tb${tr.mute ? ' is-on' : ''}" data-an-tmute="${esc(tr.id)}" aria-pressed="${!!tr.mute}" title="${esc(T('Muet'))}" aria-label="${esc(T('Muet'))}">M</button><button type="button" class="an-tb${tr.solo ? ' is-on' : ''}" data-an-tsolo="${esc(tr.id)}" aria-pressed="${!!tr.solo}" title="${esc(T('Solo : seulement cette piste'))}" aria-label="${esc(T('Solo'))}">S</button><button type="button" class="an-tb" data-an-trec="${esc(tr.id)}" title="${esc(T('Enregistrer ma voix sur cette piste, d’ici'))}" aria-label="${esc(T('Enregistrer'))}">🎙</button><button type="button" class="an-tb" data-an-timp="${esc(tr.id)}" title="${esc(T('Importer un son sur cette piste, ici'))}" aria-label="${esc(T('Importer un son'))}">＋</button>`}</span></div>`; }).join('')
                + (ro ? '' : `<div class="an-trk-row an-arow-add"><b></b><span><button type="button" class="link-button" data-an="trackadd">＋ ${esc(T('Piste son'))}</button></span></div>`);
        }
        /** les ondes des sons sur la ligne de temps : le son, ses fondus (en clair), sa courbe de volume */
        function paintWaves() {
            dlg.querySelectorAll('[data-an-wave]').forEach(cv2 => {
                const c = planClip(cv2.dataset.anWave); if (!c) return; const box = cv2.parentElement, w = Math.max(2, Math.round(box.clientWidth)), h = Math.max(2, Math.round(box.clientHeight));
                cv2.width = w; cv2.height = h; const g2 = cv2.getContext('2d'), pk = peaksOf[c.media.filename], sd = srcDur(c.media), dark = document.documentElement.dataset.theme === 'dark';
                g2.clearRect(0, 0, w, h); g2.fillStyle = dark ? 'rgba(140,200,255,.7)' : 'rgba(26,61,143,.55)';
                if (pk && sd) for (let x = 0; x < w; x++) { let tt = c.in + x / w * c.len; if (c.loop) tt %= sd; if (tt > sd) break; const i = Math.min(pk.mn.length - 1, Math.floor(tt / sd * pk.mn.length)), a = (pk.mx[i] - pk.mn[i]) / 2 * c.vol * FX().envAt(c.env, x / w * c.len); g2.fillRect(x, h / 2 - a * h * .9 / 2 - .5, 1, Math.max(1, a * h * .9)); }
                const fi = c.fadeIn / c.len * w, fo = c.fadeOut / c.len * w; g2.fillStyle = 'rgba(255,255,255,.55)';
                if (fi > 1) { g2.beginPath(); g2.moveTo(0, 0); g2.lineTo(fi, 0); g2.lineTo(0, h); g2.fill(); }
                if (fo > 1) { g2.beginPath(); g2.moveTo(w, 0); g2.lineTo(w - fo, 0); g2.lineTo(w, h); g2.fill(); }
                if (c.env?.length) { g2.strokeStyle = '#e0861a'; g2.lineWidth = 1.5; g2.beginPath(); for (let x = 0; x <= w; x += 2) { const v = FX().envAt(c.env, x / w * c.len); g2[x ? 'lineTo' : 'moveTo'](x, h - clamp(v / 2, 0, 1) * h); } g2.stroke(); }
            });
        }
        /** un son sur la ligne de temps : glisser (et changer de piste), tirer un bord ; clic : le choisir */
        function clipDrag(e, el) {
            const id = el.dataset.anClip, trim = e.target.closest('[data-an-trim]')?.dataset.anTrim || '', c0 = planClip(id); if (!c0) return;
            const trk = el.parentElement, r = trk.getBoundingClientRect(), tot = total() || 1, x0 = e.clientX; let moved = false, d = 0;
            const sd = srcDur(c0.media);
            const mv = ev => { if (!moved && Math.abs(ev.clientX - x0) < 3) return; moved = true; d = (ev.clientX - x0) / r.width * tot;
                const pps = r.width / tot; if (trim === 'r') d = snapT(c0.at + c0.len + d, pps, ev) - c0.at - c0.len; else { const a = snapT(c0.at + d, pps, ev); const e2 = c0.at + c0.len + d, b2 = trim ? e2 : snapT(e2, pps, ev); d = Math.abs(a - c0.at - d) > 1e-9 ? a - c0.at : b2 - c0.at - c0.len; }
                if (trim === 'l') { d = clamp(d, -Math.min(c0.at, c0.in), c0.len - .1); el.style.left = (c0.at + d) / tot * 100 + '%'; el.style.width = (c0.len - d) / tot * 100 + '%'; }
                else if (trim === 'r') { const mx = c0.loop || !sd ? tot - c0.at : Math.min(tot - c0.at, sd - c0.in); d = clamp(d, .1 - c0.len, mx - c0.len); el.style.width = (c0.len + d) / tot * 100 + '%'; }
                else { d = clamp(d, -c0.at, tot - c0.at - .05); el.style.left = (c0.at + d) / tot * 100 + '%'; } };
            const up = ev => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
                if (!moved) { aSel = id; tab = 'son'; paintPane(); dlg.querySelectorAll('.an-clip').forEach(b => b.classList.toggle('is-on', b.dataset.anClip === aSel)); return; }
                const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-an-atrk]'), toTrack = over && over.dataset.anAtrk !== c0.track.id ? over.dataset.anAtrk : '';
                let v = clipById(id); if (!v) return;
                if (id === 'bg' && (trim || toTrack || Math.abs(d) > 1e-3)) { v = bgToClips(); if (!v) return; }
                const r2 = x => Math.round(x * 100) / 100;
                if (trim === 'l') { v.at = r2(c0.at + d); v[ck(v.id || id, 'in')] = r2(c0.in + d); v.len = r2(c0.len - d); if (Array.isArray(v.env)) v.env = v.env.map(k => ({...k, t: r2(k.t - d)})); }
                else if (trim === 'r') v.len = r2(c0.len + d);
                else v.at = r2(c0.at + d);
                if (toTrack && v.id) v.track = toTrack;
                aSel = v.id || id; changed({pane: tab === 'son'});
            };
            window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        }
        /** ✂ couper le son choisi à la tête de lecture : deux sons */
        function cutClip(id) {
            let c = planClip(id); if (!c || t <= c.at + .05 || t >= c.at + c.len - .05) { A().toast(T('Mets la tête de lecture sur le son pour le couper.'), 'error'); return; }
            let v = clipById(id); if (id === 'bg') { v = bgToClips(); c = {...c, id: v.id}; }
            const k = Math.round((t - c.at) * 100) / 100, b = {...JSON.parse(JSON.stringify(v)), id: uid(), at: Math.round((c.at + k) * 100) / 100, in: Math.round((c.in + k) * 100) / 100, len: Math.round((c.len - k) * 100) / 100, fadeIn: 0, env: (v.env || []).filter(x => x.t >= k).map(x => ({...x, t: Math.round((x.t - k) * 100) / 100}))};
            v.len = k; v.fadeOut = 0; v.env = (v.env || []).filter(x => x.t <= k); D().voices.splice(D().voices.indexOf(v) + 1, 0, b); aSel = b.id; changed({pane: true});
        }
        function removeClip(id) {
            if (id === 'bg') { const old = D().music; D().music = null; aSel = ''; changed({pane: true}); undoMsg(T('Musique retirée.'), () => { if (D().music === old) return {already: true}; if (D().music) throw later(); D().music = old; changed({pane: true}); }); return; }
            const i = (D().voices || []).findIndex(v => v.id === id); if (i < 0) return; const old = D().voices.splice(i, 1)[0]; aSel = ''; changed({pane: true});
            undoMsg(T('Son retiré.'), () => { if (!back(D().voices = D().voices || [], i, old)) return {already: true}; changed({pane: true}); });
        }
        /** un son posé sur une piste, à la tête de lecture (sa durée lue) */
        async function placeSound(m, trackId) {
            const tr = tracks().find(x => x.id === trackId) || tracks().find(x => x.kind === 'voice') || tracks()[0];
            const b = await EX().decodeKept?.(m).catch(() => null), len = b ? b.duration : 5; if (b) durs[m.filename] = b.duration;
            const at = Math.round(clamp(t, 0, Math.max(0, total() - .1)) * 10) / 10, v = {id: uid(), track: tr.id, media: m, at, in: 0, len: Math.round(Math.min(len, Math.max(.5, total() - at) + (tr.kind === 'music' ? 0 : len)) * 100) / 100, vol: tr.kind === 'music' ? .7 : 1, fadeIn: tr.kind === 'music' ? 1 : 0, fadeOut: tr.kind === 'music' ? 2 : .1};
            if (tr.id !== 'voice' || D().tracks) ownTracks(); D().voices = D().voices || []; D().voices.push(v); aSel = v.id; tab = 'son'; changed({pane: true});
        }
        async function importSound(trackId, fromPc = false) {
            if (!fromPc) { const m = await pickAudio(); if (m) await placeSound(m, trackId); return; }
            const inp = Object.assign(document.createElement('input'), {type: 'file', accept: 'audio/*,.mp3,.wav,.ogg,.m4a,.flac,.opus,.webm'}); inp.hidden = true; document.body.appendChild(inp);
            inp.addEventListener('change', async () => { const f = inp.files?.[0]; inp.remove(); if (!f) return; try { const it = await window.LCNDA_MEDIA_PICKER.importMediaFile(f, ['audio']); await placeSound({id: Number(it.id), filename: it.filename, title: it.title || f.name}, trackId); A().toast(T('Son importé (il est aussi dans les Médias).')); } catch (err) { A().toast(err.message, 'error'); } }, {once: true});
            inp.click();
        }
        function trackMenu(btn) {
            UI().menuAt?.(btn, Object.entries(FX().TRACK_KINDS).map(([k, d]) => ({icon: d.icon, label: T('Piste : {n}', {n: T(d.label)}), run: () => { const L = ownTracks(), n = L.filter(x => x.kind === k).length + 1; L.push({id: uid(), name: n > 1 ? `${T(d.label)} ${n}` : T(d.label), kind: k}); changed({pane: true}); }})), {title: T('Ajouter une piste son')});
        }
        function sonPane() {
            const L = tracks(), c = aSel ? planClip(aSel) : null, v = c ? clipById(aSel) : null;
            const tRow = tr => `<div class="an-tk"><div class="an-tk-h">${FX().TRACK_KINDS[tr.kind]?.icon || '🔔'} <input type="text" value="${esc(T(tr.name))}" data-an-tf="${esc(tr.id)}|name" maxlength="40" aria-label="${esc(T('Nom de la piste'))}" ${ro ? 'readonly' : ''}>
                    <button type="button" class="an-tb${tr.mute ? ' is-on' : ''}" data-an-tmute="${esc(tr.id)}" aria-pressed="${!!tr.mute}" title="${esc(T('Muet'))}" ${ro ? 'disabled' : ''}>M</button><button type="button" class="an-tb${tr.solo ? ' is-on' : ''}" data-an-tsolo="${esc(tr.id)}" aria-pressed="${!!tr.solo}" title="${esc(T('Solo : seulement cette piste'))}" ${ro ? 'disabled' : ''}>S</button>${ro ? '' : `<button type="button" class="an-tb" data-an-tdel="${esc(tr.id)}" title="${esc(T('Supprimer la piste'))}" aria-label="${esc(T('Supprimer la piste'))}">🗑</button>`}</div>
                    <label class="an-f"><span>${esc(T('Volume de la piste'))}</span><span class="an-pv"><input type="range" min="0" max="2" step=".05" value="${esc(tr.vol ?? 1)}" data-an-tf="${esc(tr.id)}|vol" ${ro ? 'disabled' : ''}><output>${Math.round((tr.vol ?? 1) * 100)} %</output></span></label>
                    ${tr.kind === 'music' ? `<label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-tf="${esc(tr.id)}|duck" ${tr.duck !== false && (tr.duck !== undefined || D().music?.duck !== false) ? 'checked' : ''} ${ro ? 'disabled' : ''}><i></i>${esc(T('Plus bas quand une voix parle'))}</label>` : ''}</div>`;
            let clipH = `<p class="muted">${esc(T('Clique un son sur la ligne de temps pour le régler : glisse-le, tire ses bords, ✂ coupe-le à la tête de lecture.'))}</p>`;
            if (c && v) {
                const f = (k, label, min, max, st, val) => `<label class="an-f"><span>${esc(T(label))}</span><input type="number" min="${min}" max="${max}" step="${st}" value="${esc(String(Math.round(Number(val) * 100) / 100))}" data-an-cf="${k}" ${ro ? 'readonly' : ''}></label>`;
                const envList = (c.env || []).map((k, i) => `<span class="an-envpt">${esc(fmtT(c.at + Number(k.t)))} · ${Math.round(Number(k.v) * 100)} %${ro ? '' : ` <button type="button" class="link-button" data-an-envdel="${i}" aria-label="${esc(T('Enlever le point'))}">×</button>`}</span>`).join('');
                clipH = `<p class="an-media">${FX().TRACK_KINDS[c.track.kind]?.icon || '🔔'} <b>${esc(c.media.title || c.media.filename)}</b>${c.bg ? ` <small class="muted">${esc(T('(musique de fond)'))}</small>` : ''}</p>
                    ${c.bg ? '' : `<label class="an-f"><span>${esc(T('Piste'))}</span><select data-an-cf="track" ${ro ? 'disabled' : ''}>${L.map(tr => `<option value="${esc(tr.id)}" ${tr.id === c.track.id ? 'selected' : ''}>${esc(T(tr.name))}</option>`).join('')}</select></label>`}
                    ${f('at', 'Commence à (s dans le film)', 0, 36000, .1, c.at)}${f('in', 'Part du son à (s)', 0, 36000, .1, c.in)}${f('len', 'Durée (s)', .1, 36000, .1, c.len)}
                    <label class="an-f"><span>${esc(T('Volume'))}</span><span class="an-pv"><input type="range" min="0" max="2" step=".05" value="${esc(c.vol)}" data-an-cf="vol" ${ro ? 'disabled' : ''}><output>${Math.round(c.vol * 100)} %</output></span></label>
                    ${f('fadeIn', 'Fondu au début (s)', 0, 30, .1, c.fadeIn)}${f('fadeOut', 'Fondu à la fin (s)', 0, 30, .1, c.fadeOut)}
                    <label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-cf="loop" ${c.loop ? 'checked' : ''} ${ro ? 'disabled' : ''}><i></i>${esc(T('En boucle (le son recommence)'))}</label>
                    <h4>📈 ${esc(T('Courbe de volume'))}</h4><p class="muted">${esc(T('Mets la tête de lecture sur le son, choisis le volume, « ◆ Point ici ». Entre deux points, le volume glisse.'))}</p>
                    <div class="an-envlist">${envList || `${window.LCNDA_APP.empty(T('Aucun point : le volume reste le même.'))}`}</div>
                    ${ro ? '' : `<div class="an-row"><select data-an-envv aria-label="${esc(T('Volume du point'))}">${[0, .25, .5, .75, 1, 1.25, 1.5].map(x => `<option value="${x}" ${x === 1 ? 'selected' : ''}>${Math.round(x * 100)} %</option>`).join('')}</select><button type="button" class="button small secondary" data-an="envadd">◆ ${esc(T('Point ici'))}</button></div>
                    <div class="an-row an-cbtns"><button type="button" class="button small secondary" data-an="clipcut">✂ ${esc(T('Couper ici'))}</button><button type="button" class="button small secondary" data-an="clipdup">⧉ ${esc(T('Dupliquer'))}</button><button type="button" class="button small secondary" data-an="clipdel">🗑 ${esc(T('Retirer'))}</button></div>`}`;
            }
            return `<h4>🔊 ${esc(T('Pistes son'))}</h4><p class="muted">${esc(T('Comme dans le Montage vidéo : plusieurs pistes (musique, voix, bruitages), muet / solo, la musique baisse toute seule sous la voix.'))}</p>${L.map(tRow).join('')}
                ${ro ? '' : `<button type="button" class="button small secondary" data-an="trackadd">＋ ${esc(T('Piste son'))}</button>
                <h4>＋ ${esc(T('Ajouter un son ici'))}</h4><div class="an-row"><button type="button" class="button small secondary" data-an="rec">🎙 ${esc(T('Enregistrer ma voix d’ici'))}</button><button type="button" class="button small secondary" data-an="sndmedia">＋ ${esc(T('Un son des médias'))}</button><button type="button" class="button small secondary" data-an="sndpc">⤒ ${esc(T('Un son de l’ordinateur'))}</button></div>`}
                <h4>🎚 ${esc(T('Le son choisi'))}</h4>${clipH}`;
        }
        /* ═════ ◆ images clés façon After Effects (scene.kf, contrat en tête de heritage-anim-fx.js) ═════
         * Chaque élément (titre, année, légendes, le dessin entier, images, textes et formes ajoutés…) : position, échelle, rotation, opacité,
         * couleur, flou, ombre ; losanges ◆ sur la ligne de temps (glisser, clic : menu, double-clic : enlever), courbes, copier-coller,
         * chemin de mouvement sur l'aperçu, parent, masques, effets, préréglages. Tout ↶ annulable, enregistré dans la scène. */
        const noKf = key => /^(dg|k:)/.test(key);
        const kfTargets = s => RN().elementsOf(s, elSt && elSt.id === s?.id ? elSt.st : null, {all: true}).filter(el => !noKf(el.key) && el.kind !== 'adjust');
        const kfProps = el => ['x', 'y', 'scale', 'rot', 'op', ...(el.props?.includes('color') || el.kind === 'shape' ? ['color'] : []), 'blur', 'shadow', ...(el.kind === 'shape' ? ['trim'] : []), ...(el.kind === 'video' ? ['vt'] : []), 'reveal'];
        const PROPX = () => FX().PROPS;
        const PL = prop => PROPX()[prop] || FX().PROPS.x;
        const keysOf = (s, key, prop) => (Array.isArray(s?.kf?.[key]?.[prop]) ? s.kf[key][prop] : []);
        const pNow = () => Math.round(pOfScene() * 1000) / 1000;
        const durS = () => RN().durOf(S());
        /** la valeur d'une propriété maintenant (images clés, sinon le réglage de l'élément, sinon la valeur de départ) */
        function curVal(s, key, prop) { const c = FX().effAt(s, key, pOfScene(), durS()), P = PL(prop); let v = c[P.el]; if (prop === 'vt' && v === undefined) { const L = (s.layers || []).find(x => 'L:' + x.id === key); if (L) v = Math.round(RN().videoTime(s, L, pOfScene(), durS()) * 100) / 100; } if (P.type === 'color') return /^#[0-9a-f]{6}$/i.test(v || '') ? v : P.def; const n = Number(v); return v === undefined || v === '' || !Number.isFinite(n) ? P.def : n; }
        const fmtProp = (prop, v) => { const P = PL(prop); if (P.type === 'color') return v; if (P.pct) return `${Math.round(v * 100)} %`; if (P.mul) return `× ${Number(v).toLocaleString(document.documentElement.lang || 'fr', {maximumFractionDigits: 2})}`; return `${Math.round(v * 10) / 10}${P.unit ? ' ' + P.unit : ''}`; };
        /** pose (ou remplace) une image clé ; sans historique (changed() ensuite) */
        function setKey(s, key, prop, p, v, e = null) {
            s.kf = s.kf && typeof s.kf === 'object' ? s.kf : {}; s.kf[key] = s.kf[key] && typeof s.kf[key] === 'object' ? s.kf[key] : {};
            const L = keysOf(s, key, prop).slice(), i = L.findIndex(k => Math.abs(k.t - p) <= .004), P = PL(prop);
            const val = P.type === 'color' ? v : Math.round(clamp(Number(v), P.min, P.max) * 10000) / 10000, old = i >= 0 ? L[i] : null;
            const k = {t: Math.round(clamp(p, 0, 1) * 1000) / 1000, v: val, e: e || old?.e || (L.length ? L[L.length - 1].e : '') || 'ease'}; if (old?.b) k.b = old.b;
            if (i >= 0) L[i] = k; else L.push(k); L.sort((a, b) => a.t - b.t); s.kf[key][prop] = L;
        }
        function cleanKf(s, key) { if (!s.kf?.[key]) return; Object.keys(s.kf[key]).forEach(pr => { if (!s.kf[key][pr]?.length) delete s.kf[key][pr]; }); if (!Object.keys(s.kf[key]).length) delete s.kf[key]; if (s.kf && !Object.keys(s.kf).length) delete s.kf; }
        /** un réglage fixe d'élément (sans image clé) : dans scene.els, la valeur de départ s'efface */
        function setStatic(s, key, elProp, v, dflt) {
            s.els = s.els && typeof s.els === 'object' ? s.els : {}; const c = {...(s.els[key] || {})};
            if (v === dflt || v === '' || v === null || v === undefined || (typeof v === 'number' && typeof dflt === 'number' && Math.abs(v - dflt) < 1e-9)) delete c[elProp]; else c[elProp] = v;
            if (Object.keys(c).length) s.els[key] = c; else delete s.els[key]; if (!Object.keys(s.els).length) delete s.els;
        }
        /** une valeur changée dans le panneau : une image clé à cet instant si la propriété est animée, sinon le réglage fixe */
        function propInput(s, key, prop, v) {
            const P = PL(prop);
            if (keysOf(s, key, prop).length) setKey(s, key, prop, pNow(), v);
            else setStatic(s, key, P.el, P.type === 'color' ? v : Number(v), P.def);
        }
        const timesOf = (s, key) => [...new Set(Object.values(s?.kf?.[key] || {}).flatMap(L => (Array.isArray(L) ? L.map(k => Math.round(k.t * 1000) / 1000) : [])))].sort((a, b) => a - b);
        const keyClass = k => (k?.e === 'hold' ? ' is-hold' : ['ease', 'in', 'out', 'bez'].includes(k?.e) ? ' is-ease' : ['bounce', 'elastic', 'back'].includes(k?.e) ? ' is-spring' : '');
        /** la ligne de temps : une ligne ◆ par élément animé (tous ses moments) ; pour l'élément choisi, une ligne par propriété */
        function kfRowsHtml(s) {
            const els = kfTargets(s).filter(el => FX().hasKf(s, el.key) || el.key === elSel); if (!els.length) return '';
            return `<div class="an-tl-sub">◆ ${esc(T('Images clés'))}${ro ? '' : ` <button type="button" class="link-button" data-an="kfhelp">${esc(T('Comment faire ?'))}</button>`}</div>` + els.map(el => {
                const ts = timesOf(s, el.key), on = el.key === elSel;
                const main = `<div class="an-trk-row an-kfr${on ? ' is-on' : ''}"><b title="${esc(T(el.label))}"><button type="button" class="link-button" data-an-kfel="${esc(el.key)}">${el.icon || '◆'} ${esc(T(el.label))}</button></b><div class="an-trk" data-an-kftrk="${esc(el.key)}">${ts.map(tt => { const k = Object.values(s.kf?.[el.key] || {}).flatMap(L => L).find(x => Math.abs(x.t - tt) < .0006); return `<span class="an-key an-kfd${keyClass(k)}" style="left:${tt * 100}%" data-an-kd="${esc(el.key)}|${tt}" title="${esc(T('Image clé : clic pour le menu (courbe, copier…), glisser pour la déplacer, double-clic pour l’enlever'))}"></span>`; }).join('')}<span class="an-head" data-an-shead></span></div>${ro ? '<span></span>' : `<span class="an-pact"><button type="button" class="link-button" data-an="kfall" data-an-k="${esc(el.key)}">◆ ${esc(T('Tout ici'))}</button></span>`}</div>`;
                const sub = on ? Object.keys(s.kf?.[el.key] || {}).filter(pr => keysOf(s, el.key, pr).length).map(pr => `<div class="an-trk-row an-kfp"><b>${esc(T(PL(pr).label))}</b><div class="an-trk">${keysOf(s, el.key, pr).map((k, i) => `<span class="an-key an-kfd an-kfd-p${keyClass(k)}" style="left:${clamp(k.t, 0, 1) * 100}%" data-an-kp="${esc(el.key)}|${pr}|${i}" title="${esc(`${T(PL(pr).label)} : ${fmtProp(pr, k.v)}`)}"></span>`).join('')}<span class="an-head" data-an-shead></span></div><span class="an-pact"><output>${esc(fmtProp(pr, curVal(s, el.key, pr)))}</output></span></div>`).join('') : '';
                return main + sub;
            }).join('');
        }
        /** ＋ les éléments ajoutés : une barre chacun (glisser : le moment ; bord droit : la durée ; clic : ses réglages) */
        function layersRowHtml(s) {
            const L = Array.isArray(s.layers) ? s.layers : [], d = RN().durOf(s), ic = {text: '🅣', shape: '⬟', film: '🎞', adjust: '🎛'};
            return `<div class="an-trk-row"><b>＋ ${esc(T('Éléments'))}</b><div class="an-trk an-lyrtrk" data-an-lyrs>${L.map(l => { const t0 = clamp(Number(l.t) || 0, 0, 1), w = clamp((Number(l.dur) > 0 ? Number(l.dur) / d : 1 - t0), .01, 1 - t0); return `<span class="an-blk an-lyr${elSel === 'L:' + l.id ? ' is-on' : ''}" style="left:${t0 * 100}%;width:${w * 100}%" data-an-lyr="${esc(l.id)}" title="${esc(T('Glisser : changer le moment · bord droit : la durée · clic : réglages'))}">${ic[l.kind] || '•'} ${esc(l.name || (l.kind === 'text' ? String(l.text || '').split('\n')[0] : T(RN().LAYER_EL[l.kind]?.label || '')))}<i class="an-trim r" data-an-trim="r"></i></span>`; }).join('')}<span class="an-head" data-an-shead></span></div>${ro ? '<span></span>' : `<span class="an-pact"><button type="button" class="link-button" data-an="layeradd">＋ ${esc(T('Élément ici'))}</button></span>`}</div>`;
        }
        function kfMenu(btn, key, tt, prop = '', idx = -1) {
            const s = S(); if (!s) return; const props = prop ? [prop] : Object.keys(s.kf?.[key] || {});
            const at = pr => keysOf(s, key, pr).filter(k => Math.abs(k.t - tt) < .0006);
            const setE = (e, b = null) => { props.forEach(pr => at(pr).forEach(k => { k.e = e; if (b) k.b = b; else delete k.b; })); changed({pane: true}); };
            UI().menuAt?.(btn, [
                {icon: '⏱', label: T('Aller à cette image clé'), run: () => { t = sceneStart(sel) + tt * durS(); elSel = key; elOpen = true; stopPlay(); paintPane(); draw(); }},
                '-', ...FX().EASE_LIST.map(([e, l]) => ({icon: props.some(pr => at(pr).some(k => (k.e || 'linear') === e)) ? '✓' : '', label: T('Vers la suivante : {c}', {c: T(l)}), run: async () => {
                    if (e !== 'bez') return setE(e);
                    const cur = props.flatMap(at).find(k => Array.isArray(k.b))?.b || [.25, .1, .25, 1];
                    const n = await A().askText({title: T('Courbe personnalisée (Bézier)'), message: T('Quatre nombres x1, y1, x2, y2 (de 0 à 1 pour x) : « 0.42, 0, 0.58, 1 » = douce, « 0.3, 1.6, 0.6, 1 » = dépasse.'), value: cur.join(', '), okLabel: T('Valider')});
                    if (!n) return; const b = String(n).split(/[,;\s]+/).map(x => Number(x.replace(',', '.'))).filter(Number.isFinite); if (b.length !== 4) return A().toast(T('Il faut quatre nombres.'), 'error');
                    setE('bez', [clamp(b[0], 0, 1), clamp(b[1], -2, 3), clamp(b[2], 0, 1), clamp(b[3], -2, 3)]);
                }})),
                '-', {icon: '📋', label: T('Copier cette image clé'), run: () => { kfClip = {t0: tt, props: Object.fromEntries(props.map(pr => [pr, at(pr).map(k => ({...k}))]).filter(([, L]) => L.length))}; A().toast(T('Image clé copiée : choisis un élément et un moment, puis « Coller ».')); }},
                {icon: '🗑', label: T('Enlever'), danger: true, run: () => { props.forEach(pr => { if (s.kf?.[key]?.[pr]) s.kf[key][pr] = s.kf[key][pr].filter(k => Math.abs(k.t - tt) >= .0006); }); cleanKf(s, key); changed({pane: true}); }},
            ], {title: prop ? T(PL(prop).label) : T('Image clé à {t}', {t: fmtT(tt * durS())})});
        }
        function kfCopy(s, key) { const K = s.kf?.[key]; if (!K) return A().toast(T('Cet élément n’a pas d’images clés.'), 'error'); const ts = timesOf(s, key); kfClip = {t0: ts[0] || 0, props: JSON.parse(JSON.stringify(K))}; A().toast(T('Images clés copiées.')); }
        function kfPaste(s, key) {
            if (!kfClip) return A().toast(T('Rien à coller : copie d’abord des images clés.'), 'error');
            const sh = pNow() - kfClip.t0; Object.entries(kfClip.props).forEach(([pr, L]) => L.forEach(k => setKey(s, key, pr, clamp(k.t + sh, 0, 1), k.v, k.e)));
            changed({pane: true}); A().toast(T('Images clés collées à partir d’ici.'));
        }
        const BLEND_SEL = c => FX().BLENDS.map(([k, l]) => `<option value="${k}" ${String(c.blend || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('');
        /* ── 📈 éditeur de courbes : la valeur d'une propriété dans le temps ; ◆ glisser (moment, valeur) ; ○ poignées de Bézier de chaque passage ── */
        let graphProp = '';
        const BEZ0 = {linear: [1 / 3, 1 / 3, 2 / 3, 2 / 3], ease: [.42, 0, .58, 1], in: [.42, 0, 1, 1], out: [0, 0, .58, 1]};
        const GW = 300, GH = 150, GP = 12;
        function graphGeo(L) {
            const vs = L.map(k => Number(k.v)), lo0 = Math.min(...vs), hi0 = Math.max(...vs), pad = (hi0 - lo0) * .25 || Math.max(.1, Math.abs(hi0) * .25 || 1);
            const lo = lo0 - pad, hi = hi0 + pad, X = tt => GP + tt * (GW - 2 * GP), Y = v => GH - GP - (v - lo) / (hi - lo) * (GH - 2 * GP);
            return {lo, hi, X, Y, iX: x => (x - GP) / (GW - 2 * GP), iY: y => lo + (GH - GP - y) / (GH - 2 * GP) * (hi - lo)};
        }
        function graphHtml(s, key) {
            const props = Object.keys(s.kf?.[key] || {}).filter(pr => PL(pr).type !== 'color' && keysOf(s, key, pr).length >= 2);
            if (!props.length) return '';
            if (!props.includes(graphProp)) graphProp = props[0];
            const L = keysOf(s, key, graphProp).slice().sort((a, b) => a.t - b.t), g = graphGeo(L), pr = graphProp;
            const pts = Array.from({length: 121}, (_, i) => i / 120).map(q => `${g.X(q).toFixed(1)},${g.Y(Number(FX().valueAt(L, q, pr))).toFixed(1)}`).join(' ');
            const sp = Array.from({length: 120}, (_, i) => (i + .5) / 120).map(q => Math.abs(Number(FX().valueAt(L, q + .004, pr)) - Number(FX().valueAt(L, q - .004, pr)))), mx = Math.max(...sp) || 1;
            const speed = sp.map((v, i) => `${g.X((i + .5) / 120).toFixed(1)},${(GH - GP - v / mx * (GH - 2 * GP) * .45).toFixed(1)}`).join(' ');
            let hs = '';
            for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], bz = a.e === 'bez' && Array.isArray(a.b) ? a.b : BEZ0[a.e || 'linear']; if (!bz) continue;
                const dt = b.t - a.t, dv = Number(b.v) - Number(a.v), h1 = [g.X(a.t + bz[0] * dt), g.Y(Number(a.v) + bz[1] * dv)], h2 = [g.X(a.t + bz[2] * dt), g.Y(Number(a.v) + bz[3] * dv)];
                hs += `<line x1="${g.X(a.t)}" y1="${g.Y(Number(a.v))}" x2="${h1[0]}" y2="${h1[1]}" stroke="#7048e8"/><line x1="${g.X(b.t)}" y1="${g.Y(Number(b.v))}" x2="${h2[0]}" y2="${h2[1]}" stroke="#7048e8"/><circle cx="${h1[0]}" cy="${h1[1]}" r="4" fill="#fff" stroke="#7048e8" stroke-width="1.5" data-an-gh="${i}|1" style="cursor:move"/><circle cx="${h2[0]}" cy="${h2[1]}" r="4" fill="#fff" stroke="#7048e8" stroke-width="1.5" data-an-gh="${i}|2" style="cursor:move"/>`; }
            const now = pOfScene();
            return `${secTag('graph', true)}<summary>📈 ${esc(T('Éditeur de courbes'))}</summary>
                <label class="an-f"><span>${esc(T('Propriété'))}</span><select data-an-gprop>${props.map(x => `<option value="${x}" ${x === pr ? 'selected' : ''}>${esc(T(PL(x).label))}</option>`).join('')}</select></label>
                <svg class="an-graph" data-an-graph viewBox="0 0 ${GW} ${GH}" preserveAspectRatio="none" role="img" aria-label="${esc(T('Courbe de {p}', {p: T(PL(pr).label)}))}">
                    <g style="pointer-events:none"><line x1="${g.X(now)}" y1="0" x2="${g.X(now)}" y2="${GH}" stroke="#e03131" stroke-width="1"/>
                    <polyline points="${speed}" fill="none" stroke="#9aa0aa" stroke-width="1" stroke-dasharray="3 3"/>
                    <polyline points="${pts}" fill="none" stroke="#055dff" stroke-width="2" data-an-gcurve/></g>
                    ${hs}${L.map((k, i) => `<rect x="${g.X(k.t) - 5}" y="${g.Y(Number(k.v)) - 5}" width="10" height="10" transform="rotate(45 ${g.X(k.t)} ${g.Y(Number(k.v))})" fill="#f0a400" stroke="#111" stroke-width="1.5" data-an-gk="${i}" style="cursor:grab"/>`).join('')}
                    <text x="2" y="10">${esc(fmtProp(pr, g.hi))}</text><text x="2" y="${GH - 2}">${esc(fmtProp(pr, g.lo))}</text></svg>
                <p class="muted">${esc(T('◆ glisser : moment et valeur · ○ poignées : la forme du passage (Bézier) · pointillés : la vitesse'))}</p></details>`;
        }
        function graphDrag(e) {
            const s = S(), key = elSel, svg = e.target.closest('[data-an-graph]'), gk = e.target.closest('[data-an-gk]'), gh = e.target.closest('[data-an-gh]'); if (!s || !svg || ro || (!gk && !gh)) return;
            e.preventDefault(); e.stopPropagation();
            const all = s.kf[key][graphProp], L = all.slice().sort((a, b) => a.t - b.t), g = graphGeo(L), r = svg.getBoundingClientRect();
            const toV = ev => [(ev.clientX - r.left) / r.width * GW, (ev.clientY - r.top) / r.height * GH];
            let moved = false;
            const mv = ev => { moved = true; const [x, y] = toV(ev);
                if (gk) { const k = L[Number(gk.dataset.anGk)], i = L.indexOf(k), lo = i > 0 ? L[i - 1].t + .005 : 0, hi = i < L.length - 1 ? L[i + 1].t - .005 : 1, P = PL(graphProp);
                    k.t = Math.round(clamp(g.iX(x), lo, hi) * 1000) / 1000; let v = g.iY(y); if (P.min !== undefined) v = clamp(v, P.min, P.max); k.v = Math.round(v / (P.step || .001)) * (P.step || .001); k.v = Math.round(k.v * 10000) / 10000; }
                else { const [si, hn] = gh.dataset.anGh.split('|').map(Number), a = L[si], b = L[si + 1], dt = b.t - a.t || 1, dv = Number(b.v) - Number(a.v) || 1e-9; const bz = a.e === 'bez' && Array.isArray(a.b) ? a.b.slice() : (BEZ0[a.e || 'linear'] || BEZ0.linear).slice();
                    const fx = clamp((g.iX(x) - a.t) / dt, 0, 1), fy = clamp((g.iY(y) - Number(a.v)) / dv, -2, 3); if (hn === 1) { bz[0] = fx; bz[1] = fy; } else { bz[2] = fx; bz[3] = fy; } a.e = 'bez'; a.b = bz.map(z => Math.round(z * 1000) / 1000); }
                draw(); const box = svg.closest('details'); if (box) { const tmp = document.createElement('div'); tmp.innerHTML = graphHtml(s, key); const ns = tmp.querySelector('[data-an-graph]'); svg.innerHTML = ns.innerHTML; } };
            const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (moved) { all.sort((a, b) => a.t - b.t); changed({pane: true}); } };
            window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        }
        /** le panneau ◆ Animer d'un élément (dans « ✎ chaque élément ») */
        function kfPanelHtml(s, el) {
            if (noKf(el.key) || el.kind === 'adjust') return '';
            const key = el.key, c = s.els?.[key] || {}, dis = ro ? 'disabled' : '', others = kfTargets(s).filter(x => x.key !== key);
            const rows = kfProps(el).filter(pr => pr !== 'reveal' || c.revealDir).map(pr => {
                const P = pr === 'vt' ? {...PL(pr), max: Math.max(1, Math.ceil(Number((s.layers || []).find(x => 'L:' + x.id === key)?.vdur) || 60))} : PL(pr), v = curVal(s, key, pr), L = keysOf(s, key, pr), here = L.some(k => Math.abs(k.t - pOfScene()) <= .004);
                const ctl = P.type === 'color' ? `<input type="color" value="${esc(v)}" data-an-kv="${pr}" ${dis}>` : `<input type="range" min="${P.min}" max="${P.max}" step="${P.step}" value="${v}" data-an-kv="${pr}" ${dis}>`;
                return `<div class="an-kfrow${P.type === 'color' ? ' is-color' : ''}"><button type="button" class="an-kfbtn${L.length ? ' has' : ''}${here ? ' is-on' : ''}" data-an-kfk="${pr}" aria-pressed="${here}" title="${esc(here ? T('Enlever l’image clé de ce moment') : T('Poser une image clé à ce moment (la valeur d’ici)'))}" aria-label="${esc(T('Image clé : {p}', {p: T(P.label)}))}" ${dis}>◆</button><span class="an-kfl">${esc(T(P.label))}</span>${ctl}${P.type === 'color' ? '' : `<output data-an-kvo="${pr}">${esc(fmtProp(pr, v))}</output>`}</div>`;
            }).join('');
            const sel2 = (attr, opts, v, label) => `<label class="an-f"><span>${esc(T(label))}</span><select ${attr} ${dis}>${opts.map(([k, l]) => `<option value="${esc(String(k))}" ${String(v ?? '') === String(k) ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
            const rng = (attr, min, max, st, v, label, out) => `<label class="an-f"><span>${esc(T(label))}</span><span class="an-pv"><input type="range" ${attr} min="${min}" max="${max}" step="${st}" value="${v}" ${dis}><output>${esc(out)}</output></span></label>`;
            const ts = timesOf(s, key), m = c.mask || {}, w = c.wiggle || {}, fo = c.follow || {};
            return `<div class="an-kf" data-an-kfbox><h5>◆ ${esc(T('Animer (images clés)'))}</h5><p class="muted">${esc(T('Mets la tête de lecture, change une valeur : une image clé ◆ se pose (dès qu’une propriété en a une). Entre deux images clés, la valeur glisse.'))}</p>
                <div class="an-kfnav"><button type="button" class="button small secondary" data-an-kfgo="-1" ${ts.some(x => x < pOfScene() - .004) ? '' : 'disabled'}>◀ ◆</button><span class="muted">${esc(T('Moments : {n}', {n: String(ts.length)}))}</span><button type="button" class="button small secondary" data-an-kfgo="1" ${ts.some(x => x > pOfScene() + .004) ? '' : 'disabled'}>◆ ▶</button></div>
                ${rows}
                ${graphHtml(s, key)}
                ${ro ? '' : `<div class="an-row an-kfacts"><button type="button" class="button small secondary" data-an="kfcopy">📋 ${esc(T('Copier'))}</button><button type="button" class="button small secondary" data-an="kfpaste" ${kfClip ? '' : 'disabled'}>📋 ${esc(T('Coller ici'))}</button><button type="button" class="button small secondary" data-an="kfclear" ${ts.length ? '' : 'disabled'}>🗑 ${esc(T('Tout enlever'))}</button></div>`}
                ${ts.length ? sel2('data-an-kfease', [['', '—'], ...FX().EASE_LIST.filter(x => x[0] !== 'bez')], '', 'Courbe de toutes ses images clés') : ''}
                ${secTag('preset')}<summary>🪄 ${esc(T('Préréglages d’animation'))}</summary>
                    ${sel2('data-an-preset', [['', '—'], ...Object.entries(FX().PRESETS).map(([k, d]) => [k, d.label])], '', 'Préréglage')}${sel2('data-an-presetd', [['.5', '0,5 s'], ['1', '1 s'], ['2', '2 s'], ['3', '3 s']], '1', 'Durée')}
                    ${ro ? '' : `<button type="button" class="button small secondary" data-an="preset">🪄 ${esc(T('Appliquer à partir d’ici'))}</button>`}</details>
                ${secTag('expr')}<summary>🔗 ${esc(T('Suivre, trembler, boucler'))}</summary>
                    ${sel2('data-an-ex="parent"', [['', 'Aucun'], ...others.map(o => [o.key, o.label])], c.parent || '', 'Suit les mouvements de (parent)')}
                    ${sel2('data-an-ex="follow"', [['', 'Aucun'], ...others.map(o => [o.key, o.label])], fo.key || '', 'Suit avec retard')}${fo.key ? rng('data-an-ex="followDelay"', 0, 3, .05, Number(fo.delay) || .3, 'Retard (s)', `${Number(fo.delay ?? .3).toFixed(2)} s`) : ''}
                    ${rng('data-an-ex="wiggleAmp"', 0, .2, .005, Number(w.amp) || 0, 'Tremble : force', `${Math.round((Number(w.amp) || 0) * 100)} %`)}${Number(w.amp) > 0 ? rng('data-an-ex="wiggleFreq"', .2, 12, .1, Number(w.freq) || 2, 'Tremble : par seconde', `${Number(w.freq || 2).toFixed(1)}`) + rng('data-an-ex="wiggleRot"', 0, 45, 1, Number(w.rot) || 0, 'Tremble : rotation', `${Number(w.rot) || 0}°`) : ''}
                    ${sel2('data-an-ex="loop"', [['', 'Non'], ['cycle', 'Recommence (cycle)'], ['pingpong', 'Aller-retour']], c.loop || '', 'Après la dernière image clé')}</details>
                ${secTag('mask')}<summary>✂ ${esc(T('Masque et révélation'))}</summary>
                    ${sel2('data-an-ex="maskShape"', [['', 'Aucun'], ['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['diamond', 'Losange']], m.shape || '', 'Masque')}
                    ${m.shape ? rng('data-an-ex="maskInset"', 0, .45, .01, Number(m.inset) || 0, 'Rentré', `${Math.round((Number(m.inset) || 0) * 100)} %`) + rng('data-an-ex="maskFeather"', 0, 5, .1, Number(m.feather) || 0, 'Bords adoucis', `${Number(m.feather) || 0} %`) + `<label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-ex="maskInvert" ${m.invert ? 'checked' : ''} ${dis}><i></i>${esc(T('Inverser (cacher l’intérieur)'))}</label>` : ''}
                    ${sel2('data-an-ex="revealDir"', [['', 'Aucune'], ['left', 'De gauche à droite'], ['right', 'De droite à gauche'], ['down', 'De haut en bas'], ['up', 'De bas en haut'], ['circle', 'En cercle']], c.revealDir || '', 'Révélation (anime « Révélation » ◆)')}
                    ${el.layer ? sel2('data-an-ex="matte"', [['', 'Aucun'], ...others.filter(o => o.layer).map(o => [o.key, o.label])], c.matte?.key || '', 'Masque de cache : se voit à travers') + (c.matte?.key ? sel2('data-an-ex="matteMode"', [['alpha', 'La forme (alpha)'], ['inverse', 'Hors de la forme (alpha inversé)'], ['luma', 'La clarté (luminance)']], c.matte.mode || 'alpha', 'Façon') : '') : ''}</details>
                ${secTag('fx')}<summary>✨ ${esc(T('Effets'))}</summary>
                    ${rng('data-an-ex="glow"', 0, 1, .05, Number(c.glow) || 0, 'Lueur', `${Math.round((Number(c.glow) || 0) * 100)} %`)}${Number(c.glow) > 0 ? `<label class="an-f"><span>${esc(T('Couleur de la lueur'))}</span><input type="color" data-an-ex="glowColor" value="${esc(/^#[0-9a-f]{6}$/i.test(c.glowColor || '') ? c.glowColor : '#ffffff')}" ${dis}></label>` : ''}
                    <label class="an-f"><span>${esc(T('Teinte'))}</span><input type="color" data-an-ex="tint" value="${esc(/^#[0-9a-f]{6}$/i.test(c.tint || '') ? c.tint : '#888888')}" ${dis}></label>${c.tint ? rng('data-an-ex="tintAmt"', 0, 1, .05, Number(c.tintAmt ?? .5), 'Force de la teinte', `${Math.round(Number(c.tintAmt ?? .5) * 100)} %`) : ''}
                    ${sel2('data-an-ex="blend"', FX().BLENDS, c.blend || '', 'Mode de fusion')}
                    <label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-ex="mblur" ${c.mblur ? 'checked' : ''} ${dis}><i></i>${esc(T('Flou de mouvement'))}</label></details></div>`;
        }
        /** les réglages propres d'un élément ajouté (texte, forme, film, calque d'ajustement) */
        function layerPanelHtml(s, el) {
            const L = (s.layers || []).find(x => x.id === el.layer); if (!L) return ''; const dis = ro ? 'disabled' : '';
            const row = (k, label, ctl) => `<label class="an-f"><span>${esc(T(label))}</span>${ctl}</label>`;
            const num = (k, min, max, st, v) => `<input type="number" data-an-lf="${k}" min="${min}" max="${max}" step="${st}" value="${esc(String(v))}" ${ro ? 'readonly' : ''}>`;
            const sel2 = (k, opts, v) => `<select data-an-lf="${k}" ${dis}>${opts.map(([a, b]) => `<option value="${esc(String(a))}" ${String(v ?? '') === String(a) ? 'selected' : ''}>${esc(T(b))}</option>`).join('')}</select>`;
            const tog = (k, label, v) => `<label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-lf="${k}" ${v ? 'checked' : ''} ${dis}><i></i>${esc(T(label))}</label>`;
            const col = (k, v, d) => `<input type="color" data-an-lf="${k}" value="${esc(/^#[0-9a-f]{6}$/i.test(v || '') ? v : d)}" ${dis}>`;
            const d = RN().durOf(s), out = [row('name', 'Nom', `<input type="text" data-an-lf="name" value="${esc(L.name || '')}" maxlength="60" ${ro ? 'readonly' : ''}>`), row('t', 'Apparaît à (s dans la scène)', num('t', 0, 3600, .1, Math.round((Number(L.t) || 0) * d * 10) / 10)), row('dur', 'Durée (s, vide : jusqu’à la fin)', num('dur', 0, 3600, .1, L.dur ?? ''))];
            if (L.kind === 'text') out.push(`<label class="an-f an-f-wide"><span>${esc(T('Texte'))}</span><textarea data-an-lf="text" rows="2" maxlength="500" ${ro ? 'readonly' : ''}>${esc(L.text || '')}</textarea></label>`,
                row('font', 'Police', `<select data-an-lf="font" ${dis}>${fontOpts(L.font || '', T('Comme le film'))}</select>`), row('size', 'Taille (part de la hauteur)', num('size', .01, .5, .005, L.size ?? .07)), row('color', 'Couleur', col('color', L.color, '#ffffff')),
                row('align', 'Alignement', sel2('align', [['center', 'Centré'], ['left', 'À gauche'], ['right', 'À droite']], L.align || 'center')), tog('box', 'Cadre derrière le texte', L.box), row('stroke', 'Contour des lettres', col('stroke', L.stroke, '#000000')),
                row('anim', 'Animateur de texte', sel2('anim', FX().TEXT_ANIMS, L.anim || 'none')), ...(L.anim && L.anim !== 'none' ? [row('animDur', 'Durée de l’animateur (s)', num('animDur', .1, 60, .1, L.animDur ?? 1.5))] : []));
            if (L.kind === 'shape') out.push(row('shape', 'Forme', sel2('shape', [['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['star', 'Étoile'], ['line', 'Ligne']], L.shape || 'rect')), row('w', 'Largeur (part de l’image)', num('w', .005, 3, .01, L.w ?? .25)), row('h', 'Hauteur (part de l’image)', num('h', .005, 3, .01, L.h ?? .25)),
                row('color', 'Couleur', col('color', L.color, '#ffd84a')), tog('fill', 'Remplie', L.fill !== false), row('stroke', 'Contour', col('stroke', L.stroke, '#000000')), row('strokeW', 'Épaisseur du trait (%)', num('strokeW', 0, 10, .1, L.strokeW ?? .8)),
                row('repMode', 'Répétiteur', sel2('repMode', [['', 'Aucun'], ['line', 'En ligne'], ['circle', 'En cercle'], ['grid', 'En grille']], L.repeat?.mode || '')), ...(L.repeat?.mode ? [row('repN', 'Nombre de copies', num('repN', 1, 60, 1, L.repeat.n ?? 5)), row('repGap', 'Écart (part de la largeur)', num('repGap', 0, 1, .01, L.repeat.gap ?? .08)), ...(L.repeat.mode === 'circle' ? [row('repR', 'Rayon (part de l’image)', num('repR', .02, 1, .01, L.repeat.r ?? .25))] : [])] : []),
                `<p class="muted an-el-hint">${esc(T('« Tracé (progressif) » ◆ dessine le contour peu à peu (de 0 à 100 %).'))}</p>`);
            if (L.kind === 'film') out.push(`<p class="an-media">🎞 ${esc(L.title || '')} ${ro ? '' : `<button type="button" class="link-button" data-an="filmpick">${esc(T('Changer…'))}</button> <button type="button" class="link-button" data-an="filmedit">✎ ${esc(T('Modifier ce film'))}</button>`}</p>`,
                row('size', 'Taille (part de l’image)', num('size', .05, 2, .05, L.size ?? .5)), row('in', 'Commence à (s dans ce film)', num('in', 0, 36000, .1, L.in ?? 0)), row('speed', 'Vitesse', num('speed', .1, 10, .05, L.speed ?? 1)), tog('loop', 'En boucle', L.loop), tog('border', 'Bord blanc', L.border !== false));
            if (L.kind === 'video') out.push(`<p class="an-media">📹 ${esc(L.media?.title || '')} ${ro ? '' : `<button type="button" class="link-button" data-an="vidpick">${esc(T('Changer…'))}</button>`}</p>`,
                row('size', 'Taille (part de l’image)', num('size', .05, 2, .05, L.size ?? .5)), row('in', 'Commence à (s dans la vidéo)', num('in', 0, 36000, .1, L.in ?? 0)), row('speed', 'Vitesse (sans remappage)', num('speed', .1, 10, .05, L.speed ?? 1)), tog('border', 'Bord blanc', L.border),
                `<p class="muted an-el-hint">⏱ ${esc(T('Remappage temporel : ◆ « Temps de la vidéo (s) » dit quel moment de la vidéo se voit. Une pente forte = accéléré, faible = ralenti, deux valeurs égales = image figée (📈 éditeur de courbes pour la vitesse).'))}</p>`,
                ro ? '' : `<div class="an-row"><button type="button" class="button small secondary" data-an="vidfreeze">❄ ${esc(T('Figer l’image ici (1 s)'))}</button><button type="button" class="button small secondary" data-an="vidslow">🐢 ${esc(T('Ralenti × 0,5 d’ici (2 s)'))}</button></div>`);
            if (L.kind === 'adjust') out.push(`<p class="muted an-el-hint">${esc(T('Un calque d’ajustement change tout ce qui est dessous, pendant sa durée.'))}</p>`, ...FX().ADJ.map(([k, l, mn, mx, st]) => row('fx.' + k, l, `<span class="an-pv"><input type="range" data-an-lf="fx.${k}" min="${mn}" max="${mx}" step="${st}" value="${Number(L.fx?.[k]) || 0}" ${dis}><output>${Math.round((Number(L.fx?.[k]) || 0) * 100) / 100}</output></span>`)), row('fx.tint', 'Teinte', col('fx.tint', L.fx?.tint, '#c08040')), row('fx.tintAmt', 'Force de la teinte', num('fx.tintAmt', 0, 1, .05, L.fx?.tintAmt ?? 0)));
            if (ext.animV3a) out.push(ext.animV3a.panelHtml(L, {ro, row, num, sel2, tog, d})); // 🧰 v3a (heritage-anim-v3a.js)
            if (!ro) out.push(`<div class="an-row"><button type="button" class="button small secondary" data-an="layerup">↑ ${esc(T('Devant'))}</button><button type="button" class="button small secondary" data-an="layerdown">↓ ${esc(T('Derrière'))}</button><button type="button" class="button small secondary" data-an="layerdup">⧉ ${esc(T('Dupliquer'))}</button><button type="button" class="button small secondary" data-an="layerdel">🗑 ${esc(T('Supprimer'))}</button></div>`);
            return `<div class="an-lyrbox">${out.join('')}</div>`;
        }
        /** ＋ un élément : texte, forme, calque d'ajustement, autre film du Studio (précomposition) */
        function addLayerMenu(btn) {
            const s = S(); if (!s || ro) return; const p0 = pOfScene() < .02 ? 0 : pNow();
            const add = L => { s.layers = Array.isArray(s.layers) ? s.layers : []; L.id = uid(); L.t = p0; s.layers.push(L); elOpen = true; elSel = 'L:' + L.id; tab = 'scene'; changed({pane: true}); };
            UI().menuAt?.(btn, [
                {icon: '🅣', label: T('Texte'), run: async () => { const n = await A().askText({title: T('Nouveau texte'), message: T('Pour plusieurs lignes : ajoute-les ensuite dans ses réglages (case Texte).'), value: T('Texte'), okLabel: T('Ajouter')}); if (!n?.trim()) return; add({kind: 'text', text: n.trim().replace(/\\n/g, '\n').slice(0, 500), x: .5, y: .5, size: .07, color: '#ffffff', box: true, anim: 'none'}); }},
                {icon: '⬛', label: T('Forme : rectangle'), run: () => add({kind: 'shape', shape: 'rect', x: .5, y: .5, w: .3, h: .2, color: '#ffd84a'})},
                {icon: '⚪', label: T('Forme : ellipse'), run: () => add({kind: 'shape', shape: 'ellipse', x: .5, y: .5, w: .2, h: .2 * 16 / 9, color: '#ffd84a'})},
                {icon: '⭐', label: T('Forme : étoile'), run: () => add({kind: 'shape', shape: 'star', x: .5, y: .5, w: .18, h: .32, color: '#ffd84a'})},
                {icon: '➖', label: T('Forme : ligne'), run: () => add({kind: 'shape', shape: 'line', x: .5, y: .5, w: .4, h: .02, color: '#ffd84a', strokeW: .8})},
                '-', {icon: '🎛', label: T('Calque d’ajustement (effets sur ce qui est dessous)'), run: () => add({kind: 'adjust', fx: {sat: -1}})},
                {icon: '📹', label: T('Une vidéo des médias (remappage temporel)…'), run: async () => { const m = await pickVideo(); if (m) add({kind: 'video', media: m, x: .5, y: .5, size: .5, speed: 1, vdur: await vidDur(m)}); }},
                {icon: '🎞', label: T('Un autre film du Studio (modifiable)…'), run: async () => { const f = await pickFilm(); if (f) add({kind: 'film', projectId: f.id, title: f.name, x: .5, y: .5, size: .5, loop: true}); }},
                ...(ext.animV3a ? ['-', ...ext.animV3a.menuItems({add, pickImage, s, ro})] : []), // 🧰 v3a : relief, particules, texte sur tracé, globe, bandeau nom
            ], {title: T('Ajouter un élément')});
        }
        async function pickFilm() {
            let list = []; try { list = ((await A().api('anim_projects')).projects || []).filter(x => Number(x.id) !== Number(P.id)); } catch (e) { A().toast(e.message, 'error'); return null; }
            if (!list.length) { A().toast(T('Aucun autre film enregistré dans le Studio d’animation.'), 'error'); return null; }
            const d = await pickFrom(list.map(x => ({id: x.id, name: x.title, sub: [T('{n} scènes', {n: String(x.scenes)}), fmtT(x.seconds)].join(' · ')})), {title: T('Choisir un film'), help: T('Il devient un élément de cette scène : tu peux le déplacer, l’animer ◆ et le rouvrir pour le modifier.'), search: T('Chercher un film…')});
            return d ? {id: Number(d.id), name: d.name} : null;
        }
        /** ✎ le chemin de mouvement de l'élément choisi sur l'aperçu : la ligne qu'il suit, une poignée par image clé (glisser : la déplacer) */
        /* ── 📐 cadres de sécurité (titre 80 %, action 90 %), règles, repères d'alignement déplaçables (sur l'aperçu seulement, pas dans la vidéo) ── */
        const VIEW = () => (D().view && typeof D().view === 'object' ? D().view : {});
        const guides = () => { const g = D().guides && typeof D().guides === 'object' ? D().guides : {}; return {x: Array.isArray(g.x) ? g.x : [], y: Array.isArray(g.y) ? g.y : []}; };
        let snapLines = [];
        function paintGuides() {
            const svg = $('[data-an-guides]'); if (!svg) return;
            const V = VIEW(), G = guides(), r = cv.getBoundingClientRect(), v = view.getBoundingClientRect(); if (!r.width) return;
            const ox = r.left - v.left, oy = r.top - v.top, w = r.width, h = r.height, RS = 14;
            svg.setAttribute('width', v.width); svg.setAttribute('height', v.height); svg.setAttribute('viewBox', `0 0 ${v.width} ${v.height}`);
            const rect = (k, col, lab) => `<rect x="${ox + w * (1 - k) / 2}" y="${oy + h * (1 - k) / 2}" width="${w * k}" height="${h * k}" fill="none" stroke="${col}" stroke-width="1" stroke-dasharray="6 4"/><text x="${ox + w * (1 - k) / 2 + 4}" y="${oy + h * (1 - k) / 2 + 11}" fill="${col}" font-size="10">${esc(lab)}</text>`;
            let out = V.safe ? rect(.9, '#4dd0ff', T('Action')) + rect(.8, '#ffd84a', T('Titre')) + `<line x1="${ox + w / 2 - 8}" y1="${oy + h / 2}" x2="${ox + w / 2 + 8}" y2="${oy + h / 2}" stroke="#4dd0ff"/><line x1="${ox + w / 2}" y1="${oy + h / 2 - 8}" x2="${ox + w / 2}" y2="${oy + h / 2 + 8}" stroke="#4dd0ff"/>` : '';
            out += G.x.map((g, i) => `<line class="an-gl" data-an-g="x|${i}" x1="${ox + g * w}" y1="${oy}" x2="${ox + g * w}" y2="${oy + h}" stroke="#00e5ff" stroke-width="1.5"/><line class="an-gl" data-an-g="x|${i}" x1="${ox + g * w}" y1="${oy}" x2="${ox + g * w}" y2="${oy + h}" stroke="transparent" stroke-width="9"/>`).join('');
            out += G.y.map((g, i) => `<line class="an-gl h" data-an-g="y|${i}" x1="${ox}" y1="${oy + g * h}" x2="${ox + w}" y2="${oy + g * h}" stroke="#00e5ff" stroke-width="1.5"/><line class="an-gl h" data-an-g="y|${i}" x1="${ox}" y1="${oy + g * h}" x2="${ox + w}" y2="${oy + g * h}" stroke="transparent" stroke-width="9"/>`).join('');
            out += snapLines.map(([ax, f]) => (ax === 'x' ? `<line x1="${ox + f * w}" y1="${oy}" x2="${ox + f * w}" y2="${oy + h}" stroke="#ff2bd6" stroke-width="1" data-an-snapl/>` : `<line x1="${ox}" y1="${oy + f * h}" x2="${ox + w}" y2="${oy + f * h}" stroke="#ff2bd6" stroke-width="1" data-an-snapl/>`)).join('');
            if (V.rulers) {
                const tick = (n, ax) => Array.from({length: n + 1}, (_, i) => i / n).map(f => (ax === 'x' ? `<line x1="${ox + f * w}" y1="${oy}" x2="${ox + f * w}" y2="${oy + (i10(f) ? RS : RS / 2)}" stroke="#555" style="pointer-events:none"/>` : `<line x1="${ox}" y1="${oy + f * h}" x2="${ox + (i10(f) ? RS : RS / 2)}" y2="${oy + f * h}" stroke="#555" style="pointer-events:none"/>`)).join('');
                out += `<g class="an-rulerg" style="color:#888"><rect data-an-ruler="x" x="${ox}" y="${oy}" width="${w}" height="${RS}" fill="rgba(255,255,255,.88)" stroke="#111" style="pointer-events:auto;cursor:copy"/><rect data-an-ruler="y" x="${ox}" y="${oy}" width="${RS}" height="${h}" fill="rgba(255,255,255,.88)" stroke="#111" style="pointer-events:auto;cursor:copy"/>${tick(20, 'x')}${tick(20, 'y')}</g>`;
            }
            svg.innerHTML = out; svg.toggleAttribute('hidden', !out);
        }
        const i10 = f => Math.abs(f * 10 - Math.round(f * 10)) < 1e-6;
        function viewMenu(btn) {
            const V = VIEW(), set = (k, v) => { D().view = {...VIEW(), [k]: v}; if (!v) delete D().view[k]; changed({redraw: false, list: false, tl: false}); paintGuides(); };
            UI().menuAt?.(btn, [
                {icon: V.safe ? '✓' : '', label: T('Cadres de sécurité (titre, action)'), run: () => set('safe', !V.safe)},
                {icon: V.rulers ? '✓' : '', label: T('Règles (clic ou glisser depuis une règle : un repère)'), run: () => set('rulers', !V.rulers)},
                {icon: V.nosnap ? '' : '✓', label: T('Aimant d’alignement (centre, bords, repères, autres éléments)'), run: () => set('nosnap', !V.nosnap)},
                '-', {icon: '＋', label: T('Repère vertical au milieu'), run: () => addGuide('x', .5)}, {icon: '＋', label: T('Repère horizontal au milieu'), run: () => addGuide('y', .5)},
                {icon: '🗑', label: T('Enlever tous les repères d’alignement'), danger: true, disabled: !guides().x.length && !guides().y.length, run: () => { delete D().guides; changed({redraw: false, list: false, tl: false}); paintGuides(); }},
            ], {title: `📐 ${T('Aperçu')}`});
        }
        function addGuide(ax, f) { const G = guides(); G[ax].push(Math.round(clamp(f, 0, 1) * 1000) / 1000); D().guides = G; changed({redraw: false, list: false, tl: false}); paintGuides(); return G[ax].length - 1; }
        /** glisser un repère (le sortir de l'image : il s'en va) */
        function guideDrag(e, ax, i) {
            const r = cv.getBoundingClientRect(); e.preventDefault(); e.stopPropagation();
            const at = ev => (ax === 'x' ? (ev.clientX - r.left) / r.width : (ev.clientY - r.top) / r.height);
            const mv = ev => { const G = guides(); G[ax][i] = Math.round(at(ev) * 1000) / 1000; D().guides = G; paintGuides(); };
            const up = ev => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); const G = guides(), f = at(ev); if (f < -.01 || f > 1.01) G[ax].splice(i, 1); else G[ax][i] = Math.round(f * 1000) / 1000; D().guides = G; if (!G.x.length && !G.y.length) delete D().guides; changed({redraw: false, list: false, tl: false}); paintGuides(); };
            window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        }
        /** 🧲 l'aimant d'alignement d'un élément glissé : ses bords et son centre vont au centre / aux bords de l'image, aux repères, aux autres éléments (6 pixels d'écran) */
        function alignSnap(b, ddx, ddy, ev, skip) {
            snapLines = []; if (ev?.altKey || VIEW().nosnap || !b) return [ddx, ddy];
            const r = cv.getBoundingClientRect(), tx = 6 * cv.width / r.width, ty = 6 * cv.height / r.height, W = cv.width, H = cv.height, G = guides();
            const others = elBoxes().filter(o => o.key !== skip && !o.svg && o.key !== 'picture');
            const cxs = [0, W / 2, W, ...G.x.map(g => g * W), ...others.flatMap(o => [o.x, o.x + o.w / 2, o.x + o.w])], cys = [0, H / 2, H, ...G.y.map(g => g * H), ...others.flatMap(o => [o.y, o.y + o.h / 2, o.y + o.h])];
            const best = (pts, cands, tol) => { let bd = tol, out = null; pts.forEach(p => cands.forEach(c => { const d = Math.abs(c - p); if (d < bd) { bd = d; out = [c - p, c]; } })); return out; };
            const nx = b.x + ddx, ny = b.y + ddy, sx = best([nx, nx + b.w / 2, nx + b.w], cxs, tx), sy = best([ny, ny + b.h / 2, ny + b.h], cys, ty);
            if (sx) { ddx += sx[0]; snapLines.push(['x', sx[1] / W]); } if (sy) { ddy += sy[0]; snapLines.push(['y', sy[1] / H]); }
            return [ddx, ddy];
        }
        function paintPath() {
            paintGuides();
            const svg = $('[data-an-path]'), s = S(); if (!svg) return;
            const key = elOpen && elSel && s && !noKf(elSel) && (keysOf(s, elSel, 'x').length || keysOf(s, elSel, 'y').length) ? elSel : '';
            const b = key ? elBoxes().find(x => x.key === key) : null; if (!b) { svg.setAttribute('hidden', ''); svg.innerHTML = ''; return; }
            const r = cv.getBoundingClientRect(), v = view.getBoundingClientRect(), k = r.width / cv.width, ox = r.left - v.left, oy = r.top - v.top, d = durS();
            const now = FX().effAt(s, key, pOfScene(), d), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
            const at = q => { const c = FX().effAt(s, key, q, d); return [ox + (cx + ((Number(c.dx) || 0) - (Number(now.dx) || 0)) * cv.width) * k, oy + (cy + ((Number(c.dy) || 0) - (Number(now.dy) || 0)) * cv.height) * k]; };
            const pts = Array.from({length: 61}, (_, i) => at(i / 60)), ts = [...new Set([...keysOf(s, key, 'x'), ...keysOf(s, key, 'y')].map(q => Math.round(q.t * 1000) / 1000))];
            svg.setAttribute('width', v.width); svg.setAttribute('height', v.height); svg.setAttribute('viewBox', `0 0 ${v.width} ${v.height}`);
            svg.innerHTML = `<polyline points="${pts.map(q => q.map(z => Math.round(z * 10) / 10).join(',')).join(' ')}" fill="none" stroke="#ffd84a" stroke-width="2" stroke-dasharray="5 4"/>${pts.filter((_, i) => i % 6 === 0).map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="2" fill="#ffd84a"/>`).join('')}${ts.map(q => { const [x, y] = at(q); return `<rect x="${x - 6}" y="${y - 6}" width="12" height="12" transform="rotate(45 ${x} ${y})" fill="#ffd84a" stroke="#111" stroke-width="2" data-an-pathk="${q}" style="cursor:grab;pointer-events:auto"><title>${esc(T('Image clé à {t} : glisser pour la déplacer', {t: fmtT(q * d)}))}</title></rect>`; }).join('')}`;
            svg.removeAttribute('hidden'); // (un <svg> n'a pas la propriété .hidden des éléments HTML)
        }
        svgDrag: {
            const svg = $('[data-an-path]');
            svg.addEventListener('pointerdown', e => {
                const h = e.target.closest('[data-an-pathk]'), s = S(); if (!h || ro || !s) return; e.preventDefault(); e.stopPropagation();
                const q = Number(h.dataset.anPathk), key = elSel, r = cv.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, d = durS(), c0 = FX().effAt(s, key, q, d), dx0 = Number(c0.dx) || 0, dy0 = Number(c0.dy) || 0; let moved = false;
                const mv = ev => { moved = true; setKey(s, key, 'x', q, dx0 + (ev.clientX - x0) / r.width); setKey(s, key, 'y', q, dy0 + (ev.clientY - y0) / r.height); draw(); };
                const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (moved) changed({pane: true, list: false}); };
                window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
            });
        }
        /** ⏩ vitesse, à l'envers, effets de toute la scène */
        function sceneFxHtml(s) {
            const fxx = s.fx || {}, dis = ro ? 'disabled' : '', on = s.speed && Number(s.speed) !== 1 || s.reverse || FX().adjActive(fxx);
            return `${secTag('scenefx', on)}<summary>⏩ ${esc(T('Vitesse et effets de la scène'))}</summary>
                <label class="an-f"><span>${esc(T('Vitesse (la scène dure moins ou plus)'))}</span><select data-an-f="speed" ${dis}>${[[.25, '× 0,25'], [.5, '× 0,5'], [.75, '× 0,75'], [1, '× 1'], [1.5, '× 1,5'], [2, '× 2'], [3, '× 3'], [4, '× 4']].map(([k, l]) => `<option value="${k}" ${Number(s.speed || 1) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
                <label class="ui-toggle an-f an-ftog"><input type="checkbox" data-an-f="reverse" ${s.reverse ? 'checked' : ''} ${dis}><i></i>${esc(T('À l’envers (le temps recule)'))}</label>
                ${FX().ADJ.map(([k, l, mn, mx, st]) => `<label class="an-f"><span>${esc(T(l))}</span><span class="an-pv"><input type="range" data-an-sfx="${k}" min="${mn}" max="${mx}" step="${st}" value="${Number(fxx[k]) || 0}" ${dis}><output>${Math.round((Number(fxx[k]) || 0) * 100) / 100}</output></span></label>`).join('')}
                <label class="an-f"><span>${esc(T('Teinte de toute la scène'))}</span><input type="color" data-an-sfx="tint" value="${esc(/^#[0-9a-f]{6}$/i.test(fxx.tint || '') ? fxx.tint : '#c08040')}" ${dis}></label>
                <label class="an-f"><span>${esc(T('Force de la teinte'))}</span><span class="an-pv"><input type="range" data-an-sfx="tintAmt" min="0" max="1" step=".05" value="${Number(fxx.tintAmt) || 0}" ${dis}><output>${Math.round((Number(fxx.tintAmt) || 0) * 100)} %</output></span></label></details>`;
        }
        /* ── glisser sur la ligne de temps ── */
        function dragOn(track, el, onMove, onEnd) {
            const r = track.getBoundingClientRect(); let moved = false;
            const mv = e => { moved = true; onMove(clamp((e.clientX - r.left) / r.width, 0, 1)); };
            const up = e => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); onEnd(moved, clamp((e.clientX - r.left) / r.width, 0, 1)); };
            window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        }
        $('[data-an-tl]').addEventListener('pointerdown', async e => {
            if (ro) return;
            const s = S(), key = e.target.closest('[data-an-key]'), cap = e.target.closest('[data-an-cap]'), pic = e.target.closest('[data-an-pic]'), voice = e.target.closest('[data-an-voice]');
            const pk = e.target.closest('[data-an-pkey]');
            if (pk) { e.preventDefault(); const [k, i0] = pk.dataset.anPkey.split('|'), i = Number(i0), K = s.params?.[k]?.[i]; if (!K) return;
                dragOn(pk.parentElement, pk, p => { K.t = Math.round(p * 1000) / 1000; pk.style.left = p * 100 + '%'; }, moved => { if (moved) { s.params[k].sort((a, b) => a.t - b.t); changed(); } else pkeyMenu(pk, k, i); }); return; }
            if (key) { e.preventDefault(); const i = Number(key.dataset.anKey); dragOn(key.parentElement, key, p => { s.cam.keys[i].t = p; key.style.left = p * 100 + '%'; }, moved => { if (moved) changed({tl: true}); else { t = sceneStart(sel) + s.cam.keys[i].t * RN().durOf(s); liveCam = null; draw(); } }); return; }
            if (cap) { e.preventDefault(); const i = Number(cap.dataset.anCap), c = s.captions[i], startL = parseFloat(cap.style.left) / 100, r = cap.parentElement.getBoundingClientRect(), off = (e.clientX - r.left) / r.width - startL;
                dragOn(cap.parentElement, cap, p => { cap.style.left = clamp(p - off, 0, 1) * 100 + '%'; }, async (moved, p) => { if (!moved) return; const np = clamp(p - off, 0, 1); if (Number.isFinite(c.year)) { const rg = RN().range(s), [W, H] = RN().sizeOf(D().format, pq), st = await RN().prepare(s, W, H); c.year = Math.round(RN().yearAt(rg, np, st.warp)); } else c.t = np; changed(); }); return; }
            if (pic) { e.preventDefault(); const i = Number(pic.dataset.anPic), pc = s.pics[i], r = pic.parentElement.getBoundingClientRect(), off = (e.clientX - r.left) / r.width - (Number(pc.t) || 0);
                dragOn(pic.parentElement, pic, p => { pic.style.left = clamp(p - off, 0, 1) * 100 + '%'; }, (moved, p) => { if (moved) { pc.t = clamp(p - off, 0, 1); changed(); } else picMenu(pic, i); }); return; }
            if (voice) { e.preventDefault(); const i = Number(voice.dataset.anVoice), v = D().voices[i], tot = total() || 1, r = voice.parentElement.getBoundingClientRect(), off = (e.clientX - r.left) / r.width - (Number(v.at) || 0) / tot;
                dragOn(voice.parentElement, voice, p => { voice.style.left = clamp(p - off, 0, 1) * 100 + '%'; }, (moved, p) => { if (moved) { v.at = Math.round(clamp(p - off, 0, 1) * tot * 10) / 10; changed({pane: true}); } }); return; }
        });
        $('[data-an-tl]').addEventListener('click', e => {
            const go = e.target.closest('[data-an-go]'); if (go) { goScene(Number(go.dataset.anGo)); return; }
            const ac = e.target.closest('[data-an-acap]'); if (ac && !ro) { const s = S(), k = ac.dataset.anAcap; s.hiddenAuto = s.hiddenAuto || []; const i = s.hiddenAuto.indexOf(k); if (i >= 0) s.hiddenAuto.splice(i, 1); else s.hiddenAuto.push(k); changed(); return; }
            const tr = e.target.closest('.an-trk'); if (tr && !e.target.closest('.an-blk, .an-key')) { const r = tr.getBoundingClientRect(), p = clamp((e.clientX - r.left) / r.width, 0, 1); if (tr.matches('[data-an-film], [data-an-voices]') || tr.closest('.an-trk-row')?.querySelector('[data-an-head]')) t = p * total(); else t = sceneStart(sel) + p * RN().durOf(S()); liveCam = null; stopPlay(); draw(); }
        });
        $('[data-an-tl]').addEventListener('dblclick', async e => {
            if (ro) return; const s = S();
            const pk = e.target.closest('[data-an-pkey]'); if (pk) { const [k, i] = pk.dataset.anPkey.split('|'); if (s.params?.[k]?.[Number(i)]) { s.params[k].splice(Number(i), 1); changed({pane: true}); } return; }
            const key = e.target.closest('[data-an-key]'); if (key) { s.cam.keys.splice(Number(key.dataset.anKey), 1); changed(); return; }
            const cap = e.target.closest('[data-an-cap]'); if (cap) { const c = s.captions[Number(cap.dataset.anCap)]; const n = await A().askText({title: T('Légende'), message: T('Vide : enlever la légende.'), value: c.text || '', okLabel: T('Valider')}); if (n === null || n === undefined) return; if (!n.trim()) s.captions.splice(Number(cap.dataset.anCap), 1); else c.text = n.trim().slice(0, 300); changed(); return; }
            const ac = e.target.closest('[data-an-acap]'); if (ac) { const [W, H] = RN().sizeOf(D().format, pq), st = await RN().prepare(s, W, H), c = (st.caps || []).find(x => x.text === ac.dataset.anAcap); if (!c) return; const n = await A().askText({title: T('Légende'), value: c.text, okLabel: T('Valider')}); if (!n?.trim()) return; s.hiddenAuto = [...new Set([...(s.hiddenAuto || []), c.text])]; s.captions.push({year: c.year, text: n.trim().slice(0, 300), dur: 3.5}); changed(); }
        });
        function picMenu(btn, i) {
            const s = S(), pc = s.pics[i];
            UI().menuAt?.(btn, [
                ...[['tl', 'En haut à gauche'], ['tr', 'En haut à droite'], ['bl', 'En bas à gauche'], ['br', 'En bas à droite'], ['center', 'Au milieu']].map(([k, l]) => ({icon: (pc.pos || 'tr') === k ? '✓' : '', label: T(l), run: () => { pc.pos = k; changed(); }})),
                '-', ...[[.2, 'Petite'], [.3, SENS('Moyenne', 'medium')], [.45, 'Grande']].map(([k, l]) => ({icon: Math.abs((pc.size || .28) - k) < .06 ? '✓' : '', label: T(l), run: () => { pc.size = k; changed(); }})),
                '-', ...[[2, '2 s'], [3, '3 s'], [5, '5 s'], [8, '8 s']].map(([k, l]) => ({icon: (pc.dur || 3) === k ? '✓' : '', label: l, run: () => { pc.dur = k; changed(); }})),
                '-', {icon: '🗑', label: T('Enlever l’image'), danger: true, run: () => { s.pics.splice(i, 1); changed(); }},
            ], {title: pc.media?.title || T('Image')});
        }

        /* ── 🔊 ◆ ＋ les gestes des pistes son, des images clés et des éléments ajoutés ── */
        $('[data-an-tl]').addEventListener('pointerdown', e => {
            if (ro || e.button) return; const s = S();
            const mk = e.target.closest('[data-an-mk]');
            if (mk) { e.preventDefault(); e.stopPropagation(); const m = markers().find(x => x.id === mk.dataset.anMk); if (!m) return; const r = mk.parentElement.getBoundingClientRect(), tot = total() || 1, x0 = e.clientX, t0 = Number(m.t) || 0; let moved = false, nt = t0;
                const mv = ev => { if (!moved && Math.abs(ev.clientX - x0) < 3) return; moved = true; nt = clamp(snapT(t0 + (ev.clientX - x0) / r.width * tot, r.width / tot, ev), 0, tot); mk.style.left = nt / tot * 100 + '%'; };
                const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (!moved) return markerMenu(mk, m); m.t = Math.round(nt * 1000) / 1000; markers().sort((a, b) => a.t - b.t); changed({redraw: false}); };
                window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); return; }
            const clip = e.target.closest('[data-an-clip]'); if (clip) { e.preventDefault(); e.stopPropagation(); clipDrag(e, clip); return; }
            const lyr = e.target.closest('[data-an-lyr]');
            if (lyr && s) { e.preventDefault(); e.stopPropagation(); const L = (s.layers || []).find(x => x.id === lyr.dataset.anLyr); if (!L) return; const trim = !!e.target.closest('[data-an-trim]'), r = lyr.parentElement.getBoundingClientRect(), x0 = e.clientX, d = RN().durOf(s), t0 = Number(L.t) || 0, w0 = Number(L.dur) > 0 ? Number(L.dur) / d : 1 - t0; let moved = false, dd = 0;
                const mv = ev => { if (!moved && Math.abs(ev.clientX - x0) < 3) return; moved = true; dd = (ev.clientX - x0) / r.width; if (trim) lyr.style.width = clamp(w0 + dd, .01, 1 - t0) * 100 + '%'; else { const st0 = sceneStart(sel); dd = (snapT(st0 + (t0 + dd) * d, r.width / d, ev) - st0) / d - t0; lyr.style.left = clamp(t0 + dd, 0, .99) * 100 + '%'; } };
                const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (!moved) { openEls('L:' + L.id); return; } if (trim) L.dur = Math.round(clamp(w0 + dd, .01, 1 - t0) * d * 10) / 10; else L.t = Math.round(clamp(t0 + dd, 0, .99) * 1000) / 1000; changed({pane: true}); };
                window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); return; }
            const kd = e.target.closest('[data-an-kd], [data-an-kp]');
            if (kd && s) { e.preventDefault(); e.stopPropagation();
                let key, tt, prop = '', idx = -1; if (kd.dataset.anKd) { const i = kd.dataset.anKd.lastIndexOf('|'); key = kd.dataset.anKd.slice(0, i); tt = Number(kd.dataset.anKd.slice(i + 1)); } else { const q = kd.dataset.anKp.split('|'); idx = Number(q.pop()); prop = q.pop(); key = q.join('|'); tt = keysOf(s, key, prop)[idx]?.t ?? 0; }
                const props = prop ? [prop] : Object.keys(s.kf?.[key] || {}), moving = props.flatMap(pr => keysOf(s, key, pr).filter(k => Math.abs(k.t - tt) < .0006));
                const r = kd.parentElement.getBoundingClientRect(), x0 = e.clientX; let moved = false, np = tt;
                const mv = ev => { if (!moved && Math.abs(ev.clientX - x0) < 3) return; moved = true; const st0 = sceneStart(sel), dd = durS(); np = clamp((snapT(st0 + (tt + (ev.clientX - x0) / r.width) * dd, r.width / dd, ev) - st0) / dd, 0, 1); kd.style.left = np * 100 + '%'; };
                const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
                    if (!moved) { elSel = key; return kfMenu(kd, key, tt, prop, idx); }
                    moving.forEach(k => { k.t = Math.round(np * 1000) / 1000; }); props.forEach(pr => s.kf[key][pr].sort((a, b) => a.t - b.t)); changed({pane: true}); };
                window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); return; }
        }, true);
        $('[data-an-tl]').addEventListener('dblclick', e => { const mk = e.target.closest('[data-an-mk]'); if (mk && !ro) { e.stopPropagation(); const m = markers().find(x => x.id === mk.dataset.anMk); if (m) renameMarker(m); } }, true);
        $('[data-an-tl]').addEventListener('dblclick', e => {
            if (ro) return; const s = S(), kd = e.target.closest('[data-an-kd], [data-an-kp]'); if (!kd || !s) return; e.stopPropagation();
            if (kd.dataset.anKd) { const i = kd.dataset.anKd.lastIndexOf('|'), key = kd.dataset.anKd.slice(0, i), tt = Number(kd.dataset.anKd.slice(i + 1)); Object.keys(s.kf?.[key] || {}).forEach(pr => { s.kf[key][pr] = s.kf[key][pr].filter(k => Math.abs(k.t - tt) >= .0006); }); cleanKf(s, key); }
            else { const q = kd.dataset.anKp.split('|'), idx = Number(q.pop()), pr = q.pop(), key = q.join('|'); s.kf?.[key]?.[pr]?.splice(idx, 1); cleanKf(s, key); }
            changed({pane: true});
        }, true);
        dlg.addEventListener('dblclick', e => { const c = e.target.closest('[data-an-clip]'); if (c && !ro) { aSel = c.dataset.anClip; tab = 'son'; paintPane(); } });
        /** le panneau : les gestes (clic) */
        async function aeClick(e) {
            const s = S(), b = e.target.closest('[data-an]'), d = b?.dataset.an;
            const tm = e.target.closest('[data-an-tmute], [data-an-tsolo]');
            if (tm && !ro) { const id = tm.dataset.anTmute || tm.dataset.anTsolo, tr = ownTracks().find(x => x.id === id); if (!tr) return true; const k = tm.dataset.anTmute ? 'mute' : 'solo'; tr[k] = !tr[k]; if (!tr[k]) delete tr[k]; changed({pane: tab === 'son'}); return true; }
            const trec = e.target.closest('[data-an-trec]'); if (trec && !ro) { recordVoice(trec.dataset.anTrec); return true; }
            const timp = e.target.closest('[data-an-timp]'); if (timp && !ro) { UI().menuAt?.(timp, [{icon: '🗂', label: T('Un son des médias'), run: () => importSound(timp.dataset.anTimp)}, {icon: '⤒', label: T('Un son de l’ordinateur'), run: () => importSound(timp.dataset.anTimp, true)}], {title: T('Importer un son')}); return true; }
            const tdel = e.target.closest('[data-an-tdel]'); if (tdel && !ro) { const L = ownTracks(), i = L.findIndex(x => x.id === tdel.dataset.anTdel); if (i < 0 || L.length < 2) return true; const was = soundNow(), old = JSON.parse(JSON.stringify({tracks: D().tracks, voices: D().voices, music: D().music})); const tr = L.splice(i, 1)[0]; D().voices = (D().voices || []).filter(v => FX().trackOfClip({...D(), tracks: [...L, tr]}, v).id !== tr.id); if (D().music && !L.some(x => x.kind === 'music') && tr.kind === 'music') D().music = null; changed({pane: true}); const gone = soundNow(); undoMsg(T('Piste supprimée.'), () => { if (soundNow() === was) return {already: true}; if (soundNow() !== gone) throw later(); Object.assign(D(), old); changed({pane: true}); }); return true; }
            const envdel = e.target.closest('[data-an-envdel]'); if (envdel && !ro) { const v = clipById(aSel); if (v?.env) { v.env.splice(Number(envdel.dataset.anEnvdel), 1); changed({pane: true}); } return true; }
            const kfel = e.target.closest('[data-an-kfel]'); if (kfel) { openEls(kfel.dataset.anKfel); paintTimeline(); return true; }
            const kfk = e.target.closest('[data-an-kfk]'); if (kfk && !ro && s) { const key = elSel, pr = kfk.dataset.anKfk, L = keysOf(s, key, pr), i = L.findIndex(k => Math.abs(k.t - pOfScene()) <= .004);
                if (i >= 0) { L.splice(i, 1); cleanKf(s, key); } else setKey(s, key, pr, pNow(), curVal(s, key, pr)); changed({pane: true}); return true; }
            const kfgo = e.target.closest('[data-an-kfgo]'); if (kfgo && s) { const ts = timesOf(s, elSel), p0 = pOfScene(), nx = Number(kfgo.dataset.anKfgo) > 0 ? ts.find(x => x > p0 + .004) : [...ts].reverse().find(x => x < p0 - .004); if (nx !== undefined) { t = sceneStart(sel) + nx * durS() + 1e-4; stopPlay(); paintPane(); paintPlayhead(); draw(); } return true; }
            if (!d) return false;
            const layer = () => (s?.layers || []).find(x => 'L:' + x.id === elSel);
            switch (d) {
                case 'trackadd': trackMenu(b); return true;
                case 'sndmedia': importSound(tracks().find(x => x.id === (planClip(aSel)?.track.id))?.id || 'voice'); return true;
                case 'sndpc': importSound(tracks().find(x => x.id === (planClip(aSel)?.track.id))?.id || 'voice', true); return true;
                case 'envadd': { const c = planClip(aSel); if (!c || t < c.at || t > c.at + c.len) { A().toast(T('Mets la tête de lecture sur le son choisi.'), 'error'); return true; } let v = clipById(aSel); if (aSel === 'bg') v = D().music; const val = Number($('[data-an-envv]')?.value ?? 1), tt = Math.round((t - c.at) * 100) / 100; v.env = (v.env || []).filter(k => Math.abs(k.t - tt) > .05); v.env.push({t: tt, v: val}); v.env.sort((a, b) => a.t - b.t); changed({pane: true}); return true; }
                case 'clipcut': cutClip(aSel); return true;
                case 'clipdup': { let v = clipById(aSel); if (!v) return true; if (aSel === 'bg') v = bgToClips(); const c = planClip(v.id), n = {...JSON.parse(JSON.stringify(v)), id: uid(), at: Math.round(Math.min(total() - .1, c.at + c.len) * 100) / 100}; D().voices.push(n); aSel = n.id; changed({pane: true}); return true; }
                case 'clipdel': removeClip(aSel); return true;
                case 'kfhelp': A().toast(T('◆ Choisis un élément (✎ ou clic sur l’aperçu), mets la tête de lecture, change une valeur avec son ◆ : une image clé se pose. Va plus loin, change encore : l’élément glisse de l’une à l’autre.')); return true;
                case 'kfall': { const key = b.dataset.anK, el = kfTargets(s).find(x => x.key === key); if (!el) return true; ['x', 'y', 'scale', 'rot', 'op'].forEach(pr => setKey(s, key, pr, pNow(), curVal(s, key, pr))); elSel = key; elOpen = true; changed({pane: true}); return true; }
                case 'kfcopy': kfCopy(s, elSel); return true;
                case 'kfpaste': kfPaste(s, elSel); return true;
                case 'kfclear': { const old = JSON.parse(JSON.stringify(s.kf?.[elSel] || {})), key = elSel; if (s.kf) delete s.kf[key]; cleanKf(s, key); changed({pane: true}); undoMsg(T('Images clés enlevées.'), () => { const s1 = sceneNow(s); if (s1.kf?.[key]) return {already: true}; s1.kf = s1.kf || {}; s1.kf[key] = old; changed({pane: true}); }); return true; }
                case 'preset': { const name = $('[data-an-preset]')?.value, dd = Number($('[data-an-presetd]')?.value || 1); if (!name) { A().toast(T('Choisis un préréglage.'), 'error'); return true; } FX().applyPreset(s, elSel, name, pOfScene(), dd / durS()); changed({pane: true}); return true; }
                case 'layeradd': addLayerMenu(b); return true;
                case 'vidpick': { const L = layer(), m = await pickVideo(); if (L && m) { L.media = m; L.vdur = await vidDur(m); changed({pane: true}); } return true; }
                case 'vidfreeze': case 'vidslow': { const L = layer(); if (!L) return true; const key = 'L:' + L.id, dd = durS(), p0 = pNow(), RNv = q => Math.round(RN().videoTime(FX().applyKf(s, q, dd), L, q, dd) * 100) / 100, L0 = keysOf(s, key, 'vt');
                    const t1 = Math.round(clamp(p0 + (d === 'vidfreeze' ? 1 : 2) / dd, 0, 1) * 1000) / 1000, cur = RNv(p0), sp = clamp(Number(L.speed) || 1, .1, 10), r0 = RNv(0), r1 = RNv(1), after = RNv(t1);
                    if (!L0.length) { setKey(s, key, 'vt', 0, r0, 'linear'); setKey(s, key, 'vt', 1, r1, 'linear'); }
                    const v1 = d === 'vidfreeze' ? cur : Math.round((cur + (t1 - p0) * dd * sp * .5) * 100) / 100; // ❄ la même image ; 🐢 la moitié de la vitesse
                    const shift = v1 - after; keysOf(s, key, 'vt').forEach(k => { if (k.t > t1 + 1e-6) k.v = Math.max(0, Math.round((Number(k.v) + shift) * 100) / 100); }); // la suite reprend à la vitesse d'avant, décalée
                    setKey(s, key, 'vt', p0, cur, 'linear'); setKey(s, key, 'vt', t1, v1, 'linear');
                    changed({pane: true}); return true; }
                case 'mkadd': { D().markers = markers(); const m = {id: uid(), t: Math.round(t * 1000) / 1000, name: T('Repère {n}', {n: String(markers().length + 1)}), color: MK_COLORS[markers().length % MK_COLORS.length][0]}; D().markers.push(m); D().markers.sort((a, b) => a.t - b.t); changed({redraw: false}); return true; }
                case 'beats': findBeats(); return true;
                case 'viewmenu': viewMenu(b); return true;
                case 'layerup': case 'layerdown': { const L = s.layers || [], i = L.findIndex(x => 'L:' + x.id === elSel), j = i + (d === 'layerup' ? 1 : -1); if (i < 0 || j < 0 || j >= L.length) return true; [L[i], L[j]] = [L[j], L[i]]; changed({pane: true}); return true; }
                case 'layerdup': { const L = layer(); if (!L) return true; const n = {...JSON.parse(JSON.stringify(L)), id: uid(), name: L.name ? T('{n} (copie)', {n: L.name}) : ''}; if (n.kind !== 'adjust') { n.x = clamp((Number(L.x ?? .5)) + .04, -1, 2); n.y = clamp((Number(L.y ?? .5)) + .04, -1, 2); } s.layers.splice(s.layers.indexOf(L) + 1, 0, n); const k0 = 'L:' + L.id, k1 = 'L:' + n.id; if (s.kf?.[k0]) s.kf[k1] = JSON.parse(JSON.stringify(s.kf[k0])); if (s.els?.[k0]) s.els[k1] = JSON.parse(JSON.stringify(s.els[k0])); elSel = k1; changed({pane: true}); return true; }
                case 'layerdel': { const L = layer(); if (!L) return true; const i = s.layers.indexOf(L), k = 'L:' + L.id, kf0 = s.kf?.[k], els0 = s.els?.[k]; s.layers.splice(i, 1); if (s.kf) delete s.kf[k]; if (s.els) delete s.els[k]; cleanKf(s, k); elSel = ''; changed({pane: true}); undoMsg(T('Élément supprimé.'), () => { const s1 = sceneNow(s); if (!back(s1.layers = s1.layers || [], i, L)) return {already: true}; if (kf0) { s1.kf = s1.kf || {}; s1.kf[k] = kf0; } if (els0) { s1.els = s1.els || {}; s1.els[k] = els0; } elSel = k; changed({pane: true}); }); return true; }
                case 'filmpick': { const L = layer(), f = await pickFilm(); if (L && f) { L.projectId = f.id; L.title = f.name; RN().clearCache(false); changed({pane: true}); } return true; }
                case 'filmedit': { const L = layer(); if (!L?.projectId) return true; await save(); open({id: L.projectId, onClose: () => { RN().clearCache(false); draw(); }}); return true; }
                case 'backmontage': sendToMontage().catch(e => A().toast(e.name === 'AbortError' ? T('Arrêté.') : T('Pas réussi : {e}', {e: e.message}), 'error')); return true;
            }
            return false;
        }
        /** le panneau : les valeurs (input : en direct ; change : dans l'historique) */
        function aeInput(e, commit) {
            const s = S(), x = e.target;
            const kv = x.closest('[data-an-kv]'); if (kv && s && !ro) { const pr = kv.dataset.anKv; propInput(s, elSel, pr, PL(pr).type === 'color' ? kv.value : Number(kv.value)); const o = kv.parentElement.querySelector(`[data-an-kvo="${pr}"]`); if (o) o.textContent = fmtProp(pr, PL(pr).type === 'color' ? kv.value : Number(kv.value)); if (commit) changed({pane: true}); else { draw(); } return true; }
            const ex = x.closest('[data-an-ex]'); if (ex && s && !ro) {
                const k = ex.dataset.anEx, key = elSel, c = {...(s.els?.[key] || {})}, v = ex.type === 'checkbox' ? ex.checked : ex.value, n = Number(v), o = ex.parentElement.querySelector('output');
                if (o && ex.type === 'range') o.textContent = ['wiggleAmp', 'glow', 'tintAmt', 'maskInset'].includes(k) ? `${Math.round(n * 100)} %` : String(Math.round(n * 100) / 100);
                if (!commit && ex.type !== 'range') return true;
                const put = (prop, val, dflt) => setStatic(s, key, prop, val, dflt);
                if (k === 'parent' || k === 'loop' || k === 'revealDir' || k === 'blend' || k === 'glowColor' || k === 'tint') put(k, v || '', '');
                else if (k === 'glow' || k === 'tintAmt') put(k, n, k === 'tintAmt' ? -1 : 0);
                else if (k === 'mblur') put(k, !!v, false);
                else if (k === 'follow') put('follow', v ? {key: v, delay: Number(c.follow?.delay ?? .3)} : '', '');
                else if (k === 'followDelay') put('follow', {...(c.follow || {}), delay: n}, '');
                else if (k.startsWith('wiggle')) { const w = {...(c.wiggle || {})}; w[k === 'wiggleAmp' ? 'amp' : k === 'wiggleFreq' ? 'freq' : 'rot'] = n; put('wiggle', Number(w.amp) > 0 ? w : '', ''); }
                else if (k.startsWith('mask')) { const m = {...(c.mask || {})}; if (k === 'maskShape') { if (!v) { put('mask', '', ''); } else { m.shape = v; put('mask', m, ''); } } else { m[k === 'maskInset' ? 'inset' : k === 'maskFeather' ? 'feather' : 'invert'] = k === 'maskInvert' ? !!v : n; put('mask', m, ''); } }
                else if (k === 'matte') put('matte', v ? {key: v, mode: c.matte?.mode || 'alpha'} : '', '');
                else if (k === 'matteMode') put('matte', {...(c.matte || {}), mode: v}, '');
                if (k === 'revealDir' && v && !keysOf(s, key, 'reveal').length) { setKey(s, key, 'reveal', pNow(), 0); setKey(s, key, 'reveal', clamp(pNow() + 1 / durS(), 0, 1), 1); }
                if (commit) changed({pane: true, list: false}); else draw(); return true;
            }
            const lf = x.closest('[data-an-lf]'); if (lf && s && !ro) {
                const L = (s.layers || []).find(q => 'L:' + q.id === elSel); if (!L) return true; const k = lf.dataset.anLf, v = lf.type === 'checkbox' ? lf.checked : lf.value, n = Number(v), d = RN().durOf(s);
                if (lf.type === 'range') { const o = lf.parentElement.querySelector('output'); if (o) o.textContent = String(Math.round(n * 100) / 100); }
                if (k === 't') L.t = clamp(n / d, 0, .99); else if (k === 'dur') { if (v === '' || !(n > 0)) delete L.dur; else L.dur = n; }
                else if (k.startsWith('fx.')) { L.fx = {...(L.fx || {})}; L.fx[k.slice(3)] = k === 'fx.tint' ? v : n; }
                else if (k.startsWith('rep')) { if (k === 'repMode') { if (v) L.repeat = {n: 5, gap: .08, ...(L.repeat || {}), mode: v}; else delete L.repeat; } else { L.repeat = {...(L.repeat || {})}; L.repeat[{repN: 'n', repGap: 'gap', repR: 'r'}[k]] = n; } }
                else if (['size', 'w', 'h', 'animDur', 'in', 'speed', 'strokeW'].includes(k)) L[k] = n;
                else if (['box', 'fill', 'loop', 'border'].includes(k)) L[k] = !!v;
                else if (ext.animV3a?.setField(L, k, v)) { /* 🧰 v3a : ses réglages (nombres, couleurs, listes) */ }
                else L[k] = typeof v === 'string' ? v.slice(0, 500) : v;
                if (commit) changed({pane: !['text', 'name'].includes(k) || k === 'name', list: false}); else draw(); return true;
            }
            const sfx = x.closest('[data-an-sfx]'); if (sfx && s && !ro) { const k = sfx.dataset.anSfx, o = sfx.parentElement.querySelector('output'); s.fx = {...(s.fx || {})}; s.fx[k] = k === 'tint' ? sfx.value : Number(sfx.value); if (o) o.textContent = k === 'tintAmt' ? `${Math.round(Number(sfx.value) * 100)} %` : String(Math.round(Number(sfx.value) * 100) / 100); if (!FX().adjActive(s.fx) && !s.fx.tint) delete s.fx; if (commit) changed({list: false}); else draw(); return true; }
            const tf = x.closest('[data-an-tf]'); if (tf && !ro) { if (!commit && tf.type !== 'range') return true; const [id, k] = tf.dataset.anTf.split('|'), tr = ownTracks().find(q => q.id === id); if (!tr) return true; if (k === 'name') tr.name = tf.value.trim().slice(0, 40) || tr.name; else if (k === 'vol') { tr.vol = Number(tf.value); const o = tf.parentElement.querySelector('output'); if (o) o.textContent = `${Math.round(tr.vol * 100)} %`; } else if (k === 'duck') { tr.duck = tf.checked; if (D().music && tr.kind === 'music') D().music.duck = tf.checked; } if (commit) changed({pane: false}); return true; }
            const cf = x.closest('[data-an-cf]'); if (cf && !ro) {
                if (!commit && cf.type !== 'range') return true; let v = clipById(aSel); if (!v) return true; const k = cf.dataset.anCf;
                if (aSel === 'bg' && ['track', 'at', 'in', 'len', 'loop'].includes(k) && k !== 'in') { if (k !== 'loop') { v = bgToClips(); } }
                const val = cf.type === 'checkbox' ? cf.checked : k === 'track' ? cf.value : Number(cf.value);
                if (k === 'vol') { const o = cf.parentElement.querySelector('output'); if (o) o.textContent = `${Math.round(val * 100)} %`; }
                v[ck(v.id ? v.id : aSel, k)] = k === 'track' || typeof val === 'boolean' ? val : Math.max(0, val); if (k === 'len' && !(v.len > 0)) v.len = .1;
                if (commit) changed({pane: k === 'track' || k === 'loop'}); return true;
            }
            const ke = x.closest('[data-an-kfease]'); if (ke && commit && s && !ro && ke.value) { Object.values(s.kf?.[elSel] || {}).forEach(L => L.forEach(k => { k.e = ke.value; delete k.b; })); changed({pane: true}); return true; }
            return false;
        }
        dlg.addEventListener('input', e => { aeInput(e, false); });
        dlg.addEventListener('change', e => { const sb = e.target.closest('[data-an-snapbeats]'); if (sb && !ro) { if (sb.checked) delete D().snapBeats; else D().snapBeats = false; changed({redraw: false}); } });
        dlg.addEventListener('toggle', e => { const d = e.target; if (d?.dataset?.anSec) { if (d.open) secOpen.add(d.dataset.anSec); else secOpen.delete(d.dataset.anSec); } }, true);
        /** 🎬 refait le film et le renvoie au Montage vidéo (le morceau garde le lien vers ce film : « ✎ Modifier l'animation ») */
        let making = null; // le film en fabrication pour le montage : un seul à la fois, et fermer le studio l'arrête
        async function sendToMontage({q = Number(D().quality) || 1080, fps = Number(D().fps) || 30, fmt = '', onProgress = null, signal = null, keepOpen = false} = {}) {
            if ((!toMontage && !ext.openAvEditor) || making) return;
            const ctl = making = new AbortController(); signal?.addEventListener('abort', () => ctl.abort());
            try { return await makeForMontage({q, fps, fmt, onProgress, signal: ctl.signal, keepOpen}); } finally { making = null; }
        }
        async function makeForMontage({q, fps, fmt, onProgress, signal, keepOpen}) {
            await save(); const [W, H] = RN().sizeOf(D().format, q);
            if (!fmt) { const cap = await EX().capabilities(W, H); fmt = cap.webcodecs && cap.avc ? 'mp4' : cap.webcodecs && (cap.vp9 || cap.vp8) ? 'webm' : 'mp4'; } // le plus rapide que sait cet ordinateur
            let bar = null; if (!onProgress) { bar = document.createElement('div'); bar.className = 'an-recbar an-mkbar'; bar.innerHTML = `⏳ <span>${esc(T('Le film est refait pour le montage…'))}</span>`; $('.an-stage').prepend(bar); onProgress = (k, m) => { const sp = bar.querySelector('span'); if (sp) sp.textContent = `${T('Le film est refait pour le montage…')} ${Math.round(k * 100)} %`; }; }
            try {
                const out = await EX().makeVideo(D(), {format: fmt === 'webm' ? 'webm' : 'mp4', W, H, fps, onProgress, signal});
                const it = await window.LCNDA_MEDIA_PICKER.importMediaFile(new File([out.blob], `${P.title}.${out.ext}`, {type: out.blob.type}), ['video']);
                const media = {...it, id: Number(it.id), media_type: 'video', anim: {id: P.id, title: P.title}};
                openSnap = snap(); if (!keepOpen) await close(true);
                if (toMontage) await toMontage(media, {animId: P.id, title: P.title}); else ext.openAvEditor(media);
                return media;
            } finally { bar?.remove(); }
        }
        /* ── la caméra à la souris, sur l'aperçu ── */
        const view = $('[data-an-view]');
        dlg.addEventListener('pointerdown', e => { if (e.target.closest?.('[data-an-graph]')) graphDrag(e); }, true);
        dlg.addEventListener('change', e => { const gp = e.target.closest('[data-an-gprop]'); if (gp) { graphProp = gp.value; paintPane(); } });
        $('[data-an-guides]').addEventListener('pointerdown', e => {
            if (ro || e.button) return; const g = e.target.closest('[data-an-g]'), ru = e.target.closest('[data-an-ruler]');
            if (g) { const [ax, i] = g.dataset.anG.split('|'); guideDrag(e, ax, Number(i)); return; }
            if (ru) { const ax = ru.dataset.anRuler, r = cv.getBoundingClientRect(), i = addGuide(ax, ax === 'x' ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height); guideDrag(e, ax, i); }
        });
        view.addEventListener('pointerdown', e => {
            const s = S(); if (!s) return;
            const hit = elOpen || s.cam?.mode !== 'keys' || ro ? hitAt(e.clientX, e.clientY) : null, el = hit && RN().elementsOf(s, null).find(x => x.key === hit.key);
            if (el) { // ✎ un élément sous la souris : choisi (le panneau s'ouvre), et glissé pour le déplacer
                e.preventDefault(); stopPlay(); openEls(el.key);
                if (ro || !el.props.includes('move')) return;
                const c0 = elCfg(s, el.key), dx0 = Number(c0.dx) || 0, dy0 = Number(c0.dy) || 0, r = cv.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, put = lastInfo?.put;
                // une part de l'image (le Studio) ; une part du dessin du diagramme (ses éléments)
                const fx = hit.svg && put ? (cv.width / r.width) * (put.sw / put.w) / put.r.w : 1 / r.width, fy = hit.svg && put ? (cv.height / r.height) * (put.sh / put.h) / put.r.h : 1 / r.height;
                let moved = false;
                const b0 = hit.svg ? null : elBoxes().find(x => x.key === el.key);
                const mv = ev => { if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return; moved = true; let ddx = (ev.clientX - x0) * cv.width / r.width, ddy = (ev.clientY - y0) * cv.height / r.height; if (b0) [ddx, ddy] = alignSnap(b0, ddx, ddy, ev, el.key); const mx = hit.svg ? (ev.clientX - x0) * fx : ddx / cv.width, my = hit.svg ? (ev.clientY - y0) * fy : ddy / cv.height; setEl(s, el, 'dx', Math.round(clamp(dx0 + mx, -1, 1) * 1000) / 1000); setEl(s, el, 'dy', Math.round(clamp(dy0 + my, -1, 1) * 1000) / 1000); draw(); };
                const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); snapLines = []; paintGuides(); if (moved) changed({pane: true, list: false, tl: false}); };
                window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
                return;
            }
            if (ro || s.cam?.mode !== 'keys') return;
            e.preventDefault();
            const base = liveCam || RN().camAt(s.cam, pOfScene()), r = cv.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
            const mv = ev => { liveCam = {x: clamp(base.x - (ev.clientX - x0) / r.width / base.z, 0, 1), y: clamp(base.y - (ev.clientY - y0) / r.height / base.z, 0, 1), z: base.z}; draw(); };
            const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); paintPlayhead(); };
            window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        });
        view.addEventListener('wheel', e => { const s = S(); if (ro || !s || s.cam?.mode !== 'keys') return; e.preventDefault(); const base = liveCam || RN().camAt(s.cam, pOfScene()); liveCam = {...base, z: clamp(base.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), 1, 12)}; draw(); paintPlayhead(); }, {passive: false});

        /* ── les boutons ── */
        dlg.addEventListener('click', async e => {
            if (await aeClick(e)) return;
            const b = e.target.closest('[data-an]'), d = b?.dataset.an;
            const sc = e.target.closest('[data-an-sc]'), mvb = e.target.closest('[data-an-mv]'), scm = e.target.closest('[data-an-scm]'), tb = e.target.closest('[data-an-tab]'), fm = e.target.closest('[data-an-fmtv]');
            if (mvb) { const [i, dir] = mvb.dataset.anMv.split('|').map(Number), j = i + dir; if (j < 0 || j >= D().scenes.length) return; const L = D().scenes; [L[i], L[j]] = [L[j], L[i]]; sel = j; changed(); return; }
            if (scm) { sceneMenu(scm, Number(scm.dataset.anScm)); return; }
            const vdel = e.target.closest('[data-an-vdel]'), vmus = e.target.closest('[data-an-vmus]');
            if (vdel && !ro) { const i = Number(vdel.dataset.anVdel), old = D().voices.splice(i, 1)[0]; if (!old) return; changed({pane: true}); undoMsg(T('Voix retirée.'), () => { if (!back(D().voices = D().voices || [], i, old)) return {already: true}; changed({pane: true}); }); return; }
            if (vmus && !ro) { // 🎵 une voix (un son envoyé, par exemple) devient la musique du film ; l'ancienne musique revient avec ↶ Annuler
                const i = Number(vmus.dataset.anVmus), v = D().voices[i]; if (!v) return; const oldMus = D().music, oldV = D().voices.slice(), was = soundNow();
                D().music = {vol: .7, fadeIn: 2, fadeOut: 3, loop: true, duck: true, duckLevel: .3, start: 0, ...(oldMus || {}), media: v.media}; D().voices.splice(i, 1); changed({pane: true}); const gone = soundNow();
                undoMsg(T('Le son est maintenant la musique du film.'), () => { if (soundNow() === was) return {already: true}; if (soundNow() !== gone) throw later(); D().music = oldMus; D().voices = oldV; changed({pane: true}); }); return; }
            if (sc && !b) { goScene(Number(sc.dataset.anSc)); return; }
            const elb = e.target.closest('[data-an-el]'), epos = e.target.closest('[data-an-epos]');
            if (elb) { elSel = elSel === elb.dataset.anEl ? '' : elb.dataset.anEl; paintPane(); paintElSel(); return; }
            if (epos && !ro) { const s = S(), el = elsNow().find(x => x.key === elSel); if (!s || !el) return; setEl(s, el, 'pos', epos.dataset.anEpos); if (epos.dataset.anEpos) { setEl(s, el, 'dx', 0); setEl(s, el, 'dy', 0); } changed({pane: true, list: false, tl: false}); return; }
            if (tb) { tab = tb.dataset.anTab; paintPane(); return; }
            if (fm && !ro) { D().format = fm.dataset.anFmtv; RN().clearCache(); changed({pane: false}); paintFmt(); return; }
            const s = S();
            switch (d) {
                case 'close': return close();
                case 'els': return openEls();
                case 'elsclose': elOpen = false; paintPane(); paintElSel(); return;
                case 'elreset': { const el = elsNow().find(x => x.key === elSel); if (!s || !el || ro) return; resetEl(s, el); changed({pane: true, list: false, tl: false}); return; }
                case 'elresetall': { if (!s || ro) return; elsNow().forEach(el => resetEl(s, el)); delete s.els; changed({pane: true, list: false, tl: false}); return; }
                case 'undo': return undo();
                case 'redo': return redo();
                case 'play': return play();
                case 'playall': return play(0);
                case 'prev': return goScene(sel - (t - sceneStart(sel) > .5 ? 0 : 1));
                case 'next': return goScene(sel + 1);
                case 'add': return addMenu(b);
                case 'export': return exportDialog();
                case 'more': return moreMenu(b);
                case 'imgpick': { const m = await pickImage(); if (m) { s.media = m; changed({pane: true}); } return; }
                case 'mappick': { const m = await pickMap(); if (m) { s.docId = m.docId; s.docName = m.name; delete s.doc; delete s.docRev; RN().clearCache(false); changed({pane: true}); } return; }
                case 'housepick': { const h = await pickHouse(); if (h) { const n = await houseScene(h); Object.assign(s, {houseId: n.houseId, houseName: n.houseName, floors: n.floors, level: n.level}); RN().clearCache(false); changed({pane: true}); } return; }
                case 'houseopen': return ext.openHouse?.({id: s.houseId, onClose: () => { RN().clearCache(false); draw(); }});
                case 'diapick': { const x = await pickDiagram(); if (x) { Object.assign(s, x); RN().clearCache(); changed({pane: true}); } return; }
                case 'camkey': { const c = liveCam || RN().camAt(s.cam, pOfScene()); s.cam = {...(s.cam || {}), mode: 'keys'}; s.cam.keys = (s.cam.keys || []).filter(k => Math.abs(k.t - pOfScene()) > .01); s.cam.keys.push({t: Math.round(pOfScene() * 1000) / 1000, x: c.x, y: c.y, z: c.z}); liveCam = null; changed(); return; }
                case 'camreset': liveCam = null; draw(); paintPlayhead(); return;
                case 'pkey': { const P = paramsOf(s).find(x => x.key === b.dataset.anK); if (P) setPKey(s, P.key, pOfScene(), pvNow(s, P)); return; }
                case 'capadd': { const n = await A().askText({title: T('Nouvelle légende'), message: T('Elle s’affiche à ce moment-là, quelques secondes.'), okLabel: T('Ajouter')}); if (!n?.trim()) return; const [W, H] = RN().sizeOf(D().format, pq), st = await RN().prepare(s, W, H), rg = RN().range(s), y = RN().yearAt(rg, pOfScene(), st.warp);
                    s.captions.push(Number.isFinite(y) ? {year: Math.round(y), text: n.trim().slice(0, 300), dur: 3.5} : {t: pOfScene(), text: n.trim().slice(0, 300), dur: 3.5}); changed(); return; }
                case 'picadd': { const m = await pickImage(); if (!m) return; s.pics.push({media: m, t: pOfScene(), dur: 3, pos: 'tr', size: .28}); changed(); return; }
                case 'mus': { const m = await pickAudio(); if (!m) return; D().music = {media: m, vol: .7, fadeIn: 2, fadeOut: 3, loop: true, duck: true, duckLevel: .3, start: 0, ...(D().music || {}), media: m}; changed({pane: true}); return; }
                case 'musdel': { const old = D().music; D().music = null; changed({pane: true}); undoMsg(T('Musique retirée.'), () => { if (D().music === old) return {already: true}; if (D().music) throw later(); D().music = old; changed({pane: true}); }); return; }
                case 'voicepick': { const m = await pickAudio(); if (!m) return; await placeSound(m, 'voice'); return; }
                case 'rec': return recordVoice();
                case 'defaults': return defaultsDialog();
            }
        });
        /** ✎ un réglage d'élément : en direct pendant qu'on glisse (input), dans l'historique quand on lâche (change) */
        function elInput(inp, commit) {
            const s = S(), el = elsNow().find(x => x.key === elSel); if (!s || !el || ro) return;
            const p = inp.dataset.anEp; let v = inp.type === 'checkbox' ? inp.checked : inp.value;
            if (p === 'hide') v = !inp.checked;
            if (['size', 'op', 'dx', 'dy'].includes(p)) v = Number(v);
            if (p === 'weight') v = v ? Number(v) : '';
            setEl(s, el, p, v);
            const o = inp.closest('.an-el-b')?.querySelector(`[data-an-epo="${p}"]`);
            if (o) o.textContent = p === 'size' ? `× ${Number(v).toLocaleString(document.documentElement.lang || 'fr', {minimumFractionDigits: 2, maximumFractionDigits: 2})}` : pct(Number(v));
            if (commit) changed({pane: p !== 'text', list: el.field === 'name', tl: false}); else draw();
        }
        dlg.addEventListener('input', e => { const ep = e.target.closest('[data-an-ep]'); if (ep && ep.type !== 'checkbox' && ep.tagName !== 'SELECT') elInput(ep, false); });
        dlg.addEventListener('change', e => {
            if (aeInput(e, true)) return;
            const ep = e.target.closest('[data-an-ep]'); if (ep) { elInput(ep, true); return; }
            const f = e.target.closest('[data-an-f]'), col = e.target.closest('[data-an-color]'), vv = e.target.closest('[data-an-vvol]');
            if (vv) { D().voices[Number(vv.dataset.anVvol)].vol = clamp(Number(vv.value) || 0, 0, 2); changed({pane: false}); return; }
            const pv = e.target.closest('[data-an-pv]'); if (pv) { if (!ro && S()) setPKey(S(), pv.dataset.anPv, pOfScene(), Number(pv.value)); return; }
            if (col) { const s = S(); s.colors = {...(s.colors || {}), [col.dataset.anColor]: col.value}; changed(); return; }
            if (!f || ro) return;
            const k = f.dataset.anF, onFilm = tab === 'film', obj = onFilm ? D() : S(); if (!obj) return;
            let v = f.type === 'checkbox' ? f.checked : f.type === 'number' ? (f.value === '' ? '' : Number(f.value)) : f.value;
            if (f.tagName === 'SELECT' && (v === 'true' || v === 'false')) v = v === 'true';
            set(obj, k, v);
            if (k === 'cam.mode' && v === 'keys' && !(obj.cam.keys || []).length) obj.cam.keys = [{t: 0, x: .5, y: .5, z: 1}];
                        changed({pane: ['colorBy', 'cam.mode', 'type', 'what'].includes(k)});
        });
        dlg.addEventListener('input', e => { const pv = e.target.closest('[data-an-pv]'), s = S(); if (!pv || !s) return; const P = paramsOf(s).find(x => x.key === pv.dataset.anPv); if (P) dlg.querySelectorAll(`[data-an-pvo="${CSS.escape(P.key)}"]`).forEach(o => { o.textContent = fmtPv(P, Number(pv.value)); }); });
        $('[data-an-name]').addEventListener('change', e => { P.title = e.target.value.trim().slice(0, 200) || T('Mon film'); changed({list: false, tl: false, redraw: false}); });
        $('[data-an-scrub]').addEventListener('input', e => { stopPlay(); t = Number(e.target.value) / 1000 * total(); liveCam = null; const at = RN().scenesAt(D(), t); if (at && at.i !== sel) { sel = at.i; paintList(); paintPane(); paintTimeline(); } draw(); });
        const onKey = e => {
            if (e.target.closest('input, select, textarea')) return;
            if (e.key === ' ') { e.preventDefault(); play(); }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
        };
        // le bouton cliqué est parti avec sa ligne (scène ou élément supprimé) : la touche arrive au document, plus à la fenêtre ; ⌘Z marche encore
        const lostKey = e => { if (e.target === document.body && [...document.querySelectorAll('dialog[open]')].at(-1) === dlg) onKey(e); };
        dlg.addEventListener('keydown', onKey); document.addEventListener('keydown', lostKey);
        dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
        const ro2 = new ResizeObserver(() => { sizePreview(); }); ro2.observe(view);
        async function close(skipRemake = false) {
            // ✎ ouvert depuis un morceau du Montage vidéo : au retour, le film changé est refait et remplace le morceau
            if (!skipRemake && remake && toMontage && !ro && snap() !== openSnap) { try { await sendToMontage(); } catch (e) { openSnap = snap(); A().toast(T('Pas réussi : {e}', {e: e.message}), 'error'); } return; }
            if (closing) return; closing = true; stopPlay();
            try { await save(); if (dirty && !ro && !await A().confirmBox('Les dernières modifications seront perdues.', {title: 'Fermer sans enregistrer ?', okLabel: 'Fermer sans enregistrer', danger: true})) return; } finally { closing = false; } // pas enregistré (serveur arrêté…) : on ne perd rien sans le dire
            if (!dlg.isConnected) return;
            document.removeEventListener('keydown', lostKey); ro2.disconnect(); dlg.close(); dlg.remove(); making?.abort(); onClose?.();
        }
        function moreMenu(btn) {
            UI().menuAt?.(btn, [
                {icon: '💾', label: T('Enregistrer maintenant'), run: save},
                {icon: '⧉', label: T('Dupliquer le film'), run: async () => { await save(); P.id = 0; P.title = T('{n} (copie)', {n: P.title}); $('[data-an-name]').value = P.title; dirty = true; await save(); A().toast(T('Copie faite : tu travailles maintenant sur la copie.')); }},
                {icon: '🎬', label: T('Ajouter les scènes du grand film de la famille'), run: () => { D().scenes.push(...TEMPLATES.grandfilm()); changed({pane: true}); }},
                {icon: '🔄', label: T('Relire la base (nouvelles fiches)'), run: () => { RN().clearCache(); draw(); paintTimeline(); }},
                {icon: '⚙️', label: T('Réglages par défaut des nouveaux films…'), run: defaultsDialog},
            ], {title: P.title});
        }
        /* ── 🎙 enregistrer sa voix en regardant le film ── */
        async function recordVoice(trackId = '') {
            const tr = tracks().find(x => x.id === trackId) || tracks().find(x => x.kind === 'voice') || tracks()[0];
            const at = t, E = AE(); let take = null, stream = null, rec = null; const chunks = [];
            if (E?.recordMic) { try { take = await E.recordMic({name: 'voix'}); } catch (err) { return A().toast(T('Le micro n’est pas autorisé.'), 'error'); } }
            else {
                if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return A().toast(T('Cet ordinateur ne sait pas enregistrer le son.'), 'error');
                try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (_) { return A().toast(T('Le micro n’est pas autorisé.'), 'error'); }
                rec = new MediaRecorder(stream); rec.ondataavailable = ev => { if (ev.data?.size) chunks.push(ev.data); }; rec.start();
            }
            const bar = document.createElement('div'); bar.className = 'an-recbar'; bar.innerHTML = `<span class="an-recdot"></span>${esc(T('Enregistrement… parle en regardant le film.'))} <small>${esc(T('Piste : {n}', {n: T(tr.name)}))}</small> <button type="button" class="button small">■ ${esc(T('Arrêter'))}</button>`; $('.an-stage').prepend(bar);
            play(at);
            await new Promise(r => { bar.querySelector('button').addEventListener('click', r, {once: true}); const iv = setInterval(() => { if (!playing) { clearInterval(iv); r(); } }, 300); });
            stopPlay(); const len = Math.max(.5, t - at);
            let file;
            try {
                if (take) file = (await take.stop()).file;
                else { const stopped = new Promise(r => { rec.onstop = r; }); rec.stop(); stream.getTracks().forEach(x => x.stop()); await stopped; const blob = new Blob(chunks, {type: rec.mimeType || 'audio/webm'}); file = new File([blob], 'voix.webm', {type: blob.type}); }
            } catch (err) { bar.remove(); return A().toast(err.message, 'error'); }
            bar.remove();
            try {
                const P2 = window.LCNDA_MEDIA_PICKER, ext0 = (file.name.match(/\.(\w+)$/) || [, 'webm'])[1], f2 = new File([file], `${T('Voix')} ${P.title} ${new Date().toISOString().slice(0, 16).replace('T', ' ')}.${ext0}`, {type: file.type});
                const it = await P2.importMediaFile(f2, ['audio']); if (D().tracks || tr.id !== 'voice') ownTracks();
                const v = {id: uid(), track: tr.id, media: {id: Number(it.id), filename: it.filename, title: it.title}, at: Math.round(at * 10) / 10, in: 0, vol: 1, len: Math.round(len * 10) / 10, fadeIn: 0, fadeOut: .1};
                D().voices = D().voices || []; D().voices.push(v); aSel = v.id; tab = 'son'; changed({pane: true}); A().toast(T('Voix enregistrée (elle est aussi dans les Médias).'));
            } catch (err) { A().toast(err.message, 'error'); }
        }
        /* ── ⚙️ les réglages par défaut ── */
        function defaultsDialog() {
            const d = defs(), F = [['format', 'Format', [['16:9', '16:9'], ['1:1', 'Carré'], ['9:16', 'Vertical'], ['4:3', '4:3']]], ['quality', 'Qualité', [[720, '720p'], [1080, '1080p'], [2160, '4K']]], ['fps', 'Images par seconde', [[24, '24'], [30, '30'], [60, '60']]], ['trans', 'Passage entre les scènes', [['fade', 'Fondu'], ['black', 'Par le noir'], ['cut', 'Coupe nette'], ...(ext.animV3a?.TRANS || [])]], ['smooth', 'D’une année à l’autre', [[true, 'En douceur'], [false, 'Par sauts']]], ['camMode', 'Caméra des cartes', [['follow', 'Suit la famille'], ['fit', 'Toute la carte'], ['keys', 'Points de caméra']]], ['colorBy', 'Couleurs des cartes', [['surname', 'Nom de famille'], ['event', 'Sorte d’événement'], ['gender', 'Homme ou femme'], ['one', 'Une seule']]], ['autoCap', 'Légendes faites seules', [[true, 'Oui'], [false, 'Non']]], ['slow', 'Ralentir où il se passe beaucoup', [[true, 'Oui'], [false, 'Non']]], ['captionStyle', 'Style des légendes', [['dark', 'Cadre sombre'], ['light', 'Cadre clair'], ['band', 'Bande']]], ['exportFormat', 'Export', [['mp4', 'MP4'], ['webm', 'WebM'], ['gif', 'GIF']]]];
            ext.openDialog?.({eyebrow: '🎞 ' + T('Studio d’animation'), title: T('Réglages par défaut des nouveaux films'), submitLabel: T('Enregistrer'),
                body: `<div class="form-grid">${F.map(([k, l, o]) => `<label>${esc(T(l))}<select name="${k}">${o.map(([v, x]) => `<option value="${esc(String(v))}" ${String(d[k]) === String(v) ? 'selected' : ''}>${esc(T(x))}${String(RECO[k]) === String(v) ? ' ' + esc(T('(recommandé)')) : ''}</option>`).join('')}</select></label>`).join('')}</div><p class="muted">${esc(T('Les films déjà faits ne changent pas.'))}</p><button type="button" class="link-button" data-reco>${esc(T('Revenir aux réglages recommandés'))}</button>`,
                onOpen: f => f.querySelector('[data-reco]')?.addEventListener('click', () => F.forEach(([k]) => { f.querySelector(`[name="${k}"]`).value = String(RECO[k]); })),
                onSubmit: f => { const v = {...d}; F.forEach(([k]) => { const x = f.querySelector(`[name="${k}"]`).value; v[k] = x === 'true' ? true : x === 'false' ? false : /^\d+$/.test(x) ? Number(x) : x; }); saveDefs(v); A().toast(T('Réglages par défaut enregistrés.')); return true; }});
        }
        /* ── ⤓ exporter ── */
        async function exportDialog() {
            stopPlay(); if (dirty) save();
            const d = {...defs()}, [W0, H0] = RN().sizeOf(D().format, D().quality || 1080), cap = await EX().capabilities(W0, H0);
            // ⤓ les réglages communs des outils vidéo (🎬 Faire une vidéo → « Exporter la vidéo », heritage-outils-ecran.js), seulement s'ils ont été choisis
            const vp = ext.videoExportPrefs?.(); if (vp) { if (['mp4', 'webm', 'gif'].includes(vp.format)) d.exportFormat = vp.format; d.srt = vp.subs === 'file'; }
            const fastTxt = fmt => (fmt === 'gif' || fmt === 'png' ? '' : (fmt === 'mp4' ? cap.avc : cap.vp9 || cap.vp8) && cap.webcodecs ? T('⚡ Rapide : image par image, plus vite que le temps réel.') : T('⏱ En temps réel : cet ordinateur fabrique la vidéo pendant qu’elle se joue ({s}).', {s: fmtT(total())}));
            const dg = document.createElement('dialog'); dg.className = 'modal an-exp';
            dg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">🎞 ${esc(P.title)}</span><h2>⤓ ${esc(T('Exporter le film'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="an-exp-body"><div class="segmented an-expfmt" data-fmt role="radiogroup" aria-label="${esc(T('Format'))}">${[['mp4', 'Vidéo MP4'], ['webm', 'WebM'], ['gif', 'GIF'], ['png', 'Images (une par seconde)']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${k === d.exportFormat}" data-v="${k}" class="${k === d.exportFormat ? 'is-active' : ''}">${esc(T(l))}</button>`).join('')}</div>
                <div class="an-exp-grid"><label class="an-exp-f"><span>${esc(T('Qualité'))}</span><select data-q>${[[720, '720p'], [1080, '1080p'], [2160, '4K']].map(([k, l]) => `<option value="${k}" ${Number(vp?.size || D().quality || 1080) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
                <label class="an-exp-f"><span>${esc(T('Images par seconde'))}</span><select data-fps>${[24, 30, 60].map(k => `<option value="${k}" ${Number(D().fps || 30) === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
                <div class="an-exp-togs"><label class="ui-toggle"><input type="checkbox" data-srt ${d.srt ? 'checked' : ''}><i></i>${esc(T('Sous-titres à part (.srt)'))}</label><label class="ui-toggle"><input type="checkbox" data-media ${d.toMedia ? 'checked' : ''}><i></i>${esc(T('Ranger aussi dans les médias'))}</label></div>
                <p class="muted" data-how></p><div class="h-progress" data-bar hidden><span></span></div><p class="muted" data-st></p></div>
                <div class="modal-actions"><button type="button" class="button secondary" data-stop hidden>■ ${esc(T('Arrêter'))}</button>${(toMontage || ext.openAvEditor) && !ro ? `<button type="button" class="button ${toMontage ? '' : 'secondary'}" data-montage title="${esc(T('La vidéo est rangée dans les médias puis ouverte dans le Montage vidéo : tu y ajoutes tes photos, tes vidéos, des titres, et tu coupes.'))}">🎬 ${esc(toMontage ? T('Ajouter au montage') : T('Continuer dans le Montage vidéo'))}</button>` : ''}<button type="button" class="button" data-go>⤓ ${esc(T('Fabriquer'))}</button></div></form>`;
            document.body.appendChild(dg); dg.showModal();
            let fmt = d.exportFormat, ctrl = null;
            const how = () => { dg.querySelector('[data-how]').textContent = fastTxt(fmt) + (fmt === 'gif' ? T(' GIF : sans son, 640 pixels de large, 10 images par seconde.') : ''); };
            how();
            const done = () => { ctrl?.abort(); dg.close(); dg.remove(); };
            dg.querySelector('[data-x]').addEventListener('click', done); dg.addEventListener('cancel', e => { e.preventDefault(); done(); });
            dg.querySelector('[data-fmt]').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; fmt = b.dataset.v; dg.querySelectorAll('[data-fmt] [data-v]').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-checked', String(x === b)); }); how(); });
            dg.querySelector('[data-stop]').addEventListener('click', () => ctrl?.abort());
            /* 🎬 la suite dans le Montage vidéo : le film fabriqué (MP4, sinon WebM) devient une vidéo des médias, ouverte dans le montage */
            dg.querySelector('[data-montage]')?.addEventListener('click', async () => {
                const q = Number(dg.querySelector('[data-q]').value), fps = Number(dg.querySelector('[data-fps]').value), bar = dg.querySelector('[data-bar]'), st = dg.querySelector('[data-st]');
                bar.hidden = false; dg.querySelectorAll('[data-go], [data-montage]').forEach(b => { b.disabled = true; }); dg.querySelector('[data-stop]').hidden = false; ctrl = new AbortController();
                try {
                    const c0 = ctrl; ctrl = null; done(); ctrl = c0; // la fenêtre d'export se ferme pendant la fabrication (le Studio montre l'avancement)
                    await sendToMontage({q, fps, fmt: fmt === 'webm' ? 'webm' : 'mp4', signal: c0.signal});
                } catch (e) { A().toast(e.name === 'AbortError' ? T('Arrêté.') : T('Pas réussi : {e}', {e: e.message}), 'error'); }
                ctrl = null;
            });
            dg.querySelector('[data-go]').addEventListener('click', async () => {
                const q = Number(dg.querySelector('[data-q]').value), fps = Number(dg.querySelector('[data-fps]').value), srtOn = dg.querySelector('[data-srt]').checked, toMedia = dg.querySelector('[data-media]').checked;
                if (!ro) { D().quality = q; D().fps = fps; changed({list: false, tl: false, redraw: false}); }
                saveDefs({...defs(), exportFormat: fmt, srt: srtOn, toMedia});
                const [W, H] = RN().sizeOf(D().format, fmt === 'gif' ? Math.min(360, q) : q), bar = dg.querySelector('[data-bar]'), st = dg.querySelector('[data-st]');
                bar.hidden = false; dg.querySelector('[data-go]').disabled = true; dg.querySelector('[data-stop]').hidden = false; ctrl = new AbortController();
                const onProgress = (k, m) => { bar.firstElementChild.style.width = Math.round(k * 100) + '%'; st.textContent = m || ''; };
                try {
                    const out = fmt === 'gif' ? await EX().makeGif(D(), {W, H, fps: 10, onProgress, signal: ctrl.signal}) : fmt === 'png' ? await EX().makePngZip(D(), {W, H, every: 1, onProgress, signal: ctrl.signal}) : await EX().makeVideo(D(), {format: fmt, W, H, fps, onProgress, signal: ctrl.signal});
                    const base = (A().safeExportFilename ? A().safeExportFilename(P.title) : P.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim()) || 'film';
                    download(out.blob, `${base}.${out.ext}`);
                    if (srtOn && fmt !== 'png') { const cues = await EX().cues(D(), W, H); if (cues.length) download(new Blob([EX().srt(cues)], {type: 'text/plain'}), `${base}.srt`); }
                    if (toMedia && (out.ext === 'mp4' || out.ext === 'webm' || out.ext === 'gif')) { try { await window.LCNDA_MEDIA_PICKER.importMediaFile(new File([out.blob], `${base}.${out.ext}`, {type: out.blob.type}), out.ext === 'gif' ? ['image'] : ['video']); st.textContent = T('Fini : téléchargé et rangé dans les médias.'); } catch (e2) { st.textContent = T('Téléchargé, mais pas rangé dans les médias : {e}', {e: e2.message}); } }
                    else st.textContent = out.realtime ? T('Fini (fait en temps réel).') : T('Fini.');
                } catch (e) { st.textContent = e.name === 'AbortError' ? T('Arrêté.') : T('Pas réussi : {e}', {e: e.message}); console.error(e); }
                dg.querySelector('[data-go]').disabled = false; dg.querySelector('[data-stop]').hidden = true; ctrl = null;
            });
        }
        const download = (blob, name) => { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: name}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };

        // 📤 ce qu'un autre outil a envoyé : la scène ajoutée est choisie ; le son ouvre l'onglet Film ; tout est enregistré tout de suite
        if (P.dirtyFromSend === 'scene' && D().scenes.length) { sel = D().scenes.length - 1; t = sceneStart(sel) + .01; }
        if (P.dirtyFromSend === 'audio') { tab = 'film'; A().toast(T('Le son est la voix du film (onglet Film). « 🎵 En faire la musique » pour le mettre en fond.')); }
        if (ro) status(null); else status(P.id && !P.dirtyFromSend ? 'saved' : 'dirty');
        if ((!P.id || P.dirtyFromSend) && !ro) { dirty = true; save(); }
        paintAll();
        openSnap = snap();
        ext.__anim = {P, draw, get t() { return t; }, set t(v) { t = v; }, save, changed, sel: () => sel, boxes: () => elBoxes(), close, openEls, mix: () => EX().mixAudio(D(), total()), get aSel() { return aSel; }, set aSel(v) { aSel = v; }, paintPane, paintTimeline, tab: v => { tab = v; paintPane(); }}; // pour les essais
    }

    /* ═════ dans Listes → 🛠️ Outils de modification ═════ */
    ext.editToolsExtra = ext.editToolsExtra || [];
    ext.editToolsExtra.push({key: 'anim', icon: '🪄', label: 'Studio d’animation (cartes et graphiques qui bougent)', what: 'film',
        load: async () => ((await A().api('anim_projects')).projects || []).map(p => ({id: p.id, name: p.title, date: p.updated_at, thumb: '<span class="h-et-ico">🎞</span>', info: [T('{n} scènes', {n: String(p.scenes)}), fmtT(p.seconds), p.format].join(' · ')})),
        open: (id, again) => open({id, onClose: again}), create: again => open({onClose: again}),
        rename: (id, name) => A().api('rename_anim_project', {}, {method: 'POST', body: {id, title: name}}),
        remove: async id => { const r = await A().api('delete_anim_project', {}, {method: 'POST', body: {id}}), row = (r.result || r).row; return {undo: () => A().api('restore_anim_project', {}, {method: 'POST', body: {row}})}; }, undo: true,
        createLabel: '＋ Nouveau film',
        get extra() { return ['migrations', 'grandfilm', 'race', 'pyramid', 'line', 'tree', 'borders'].map(k => `<button type="button" class="button secondary" data-an-tpl="${k}">${esc({migrations: '🧭 ' + T('Migrations de la famille'), grandfilm: '🎬 ' + T('Le grand film de la famille'), race: '🏁 ' + T('Course des noms'), pyramid: '👥 ' + T('Pyramide qui vit'), line: '📈 ' + T('Courbe qui se dessine'), tree: '🌳 ' + T('Arbre qui pousse'), borders: '🏛 ' + T('Frontières qui changent')}[k])}</button>`).join(''); }});
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-an-tpl]'); if (b) { e.preventDefault(); open({template: b.dataset.anTpl}); } });
})();
