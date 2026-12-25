/* LCNDA — Idées inattendues, suite : 🌳 L'arbre en 3D, 🎼 Noter un air fredonné, 📰 Ce jour-là dans la commune (18 à 20).
 * Chargé à la demande après heritage-inattendues-2b-terrain.js (ext.I2B).
 *  🌳 L'arbre en 3D : Three.js (assets/vendor/three.module.js, MIT) ; les ancêtres en étages au-dessus, ou les descendants en dessous ;
 *     tourner (glisser), zoomer (molette), « se promener » (un clic sur une personne y amène la caméra). Les vivants : prénom seulement,
 *     nom complet ou cachés (propriétaire) ; en consultation et pour un invité, le serveur ne les envoie pas (tresor_tree).
 *  🎼 Noter un air fredonné : micro ou fichier son, lu SUR CET ORDINATEUR (rien n'est envoyé) ; hauteur par YIN (app-inattendues-2b-core.js),
 *     partition simple dessinée en SVG (aucune police), à corriger note par note ; ▶ écouter (Web Audio) ; ⤓ MusicXML et MIDI ; gardé dans
 *     la base (tresor_items, sorte « tune ») ; « 🎻 Mettre dans Instruments et répertoire » (Carnets de la vie, carnets_vie_write).
 *  📰 Ce jour-là dans la commune : une date et un village → des liens ↗ seulement (Gallica, RetroNews, Europeana, le site des Archives du
 *     département), faits par les constructeurs d'adresses de l'app (LCNDA_SOURCES_OUVERTES), ouverts d'un clic. Rien n'est lu ni copié.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const I = ext.I2B; if (!I) return;
    const {C, t, esc, xesc, RO, GUEST, pref, setPref, radios, radioVal, adv, colorSlot, mountColors, colorOf, toast, undo, svgData, printSvgs, toLayout, textSvg, safe, placeOpts, three, webgl} = I;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};

    /* ═════════ 🌳 18. L'arbre en 3D ═════════ */
    async function viewTree3d(host, T) {
        const tr = await T.tree(), pr = pref('tree3d'), guest = RO(), start = T.start(tr);
        const root0 = Number(pr.root) && tr.byId.has(Number(pr.root)) ? Number(pr.root) : start?.id;
        if (!root0) { host.innerHTML = T.empty(t('L’arbre est vide.'), {icon: '🌳'}); return; }
        host.innerHTML = `<form class="i2b-panel" data-i2b-t3 data-lc-nosubmit><div class="i2b-field"><span class="pk-lab">${esc(t('La personne du centre'))}</span>${T.personField('root', root0)}</div>
              ${radios('mode', [['up', 'Ses ancêtres (au-dessus)', '✓ toutes les branches d’où l’on vient · ✗ s’élargit vite'], ['down', 'Ses descendants (en dessous)', '✓ toute la famille d’aujourd’hui · ✗ beaucoup de monde pour un ancêtre lointain']], pr.mode || 'up', 'Ce que montre l’arbre')}
              ${adv(`<label class="i2b-field">${esc(t('Générations'))}<input type="range" name="gens" min="2" max="12" value="${Number(pr.gens) || 6}"></label>
                ${guest ? '' : radios('living', [['first', 'Les vivants : prénom seulement', '✓ discret sur grand écran · ✗ —'], ['full', 'Les vivants : nom complet', '✓ tout se lit · ✗ à éviter devant des invités'], ['hide', 'Les vivants : cachés', '✓ seulement les ancêtres disparus · ✗ des trous dans l’arbre']], pr.living || 'first', 'Les personnes vivantes')}
                <label class="checkbox-line"><input type="checkbox" name="spin" ${pr.spin === false ? '' : 'checked'}> ${esc(t('Tourne tout seul'))}</label>
                <div class="i2b-cols">${colorSlot('cm', 'Hommes', '#3b7dd8')}${colorSlot('cf', 'Femmes', '#d8577a')}${colorSlot('bg', 'Fond', '#0e1116')}</div>`)}</form>
            <div class="i2b-3d" data-i2b-3d tabindex="0" aria-label="${esc(t('L’arbre en 3D : glisse pour tourner, molette pour zoomer, clique une personne pour y aller'))}"></div>
            <div class="i2b-row"><button type="button" class="button secondary" data-i2b-home>${esc(t('↺ Recentrer'))}</button><button type="button" class="button secondary" data-i2b-full>${esc(t('⛶ Plein écran'))}</button></div>
            <div class="i2b-card" data-i2b-info hidden></div>`;
        const form = host.querySelector('[data-i2b-t3]'), box = host.querySelector('[data-i2b-3d]'), info = host.querySelector('[data-i2b-info]'); mountColors(form, pr);
        if (!webgl()) { box.innerHTML = T.empty(t('Cet ordinateur ne sait pas dessiner en 3D (WebGL) : essaie un navigateur à jour.'), {icon: '🌳'}); return; }
        let THREE; try { THREE = await three(); } catch (err) { box.innerHTML = T.empty(t('La 3D n’a pas pu se charger.'), {icon: '⛔'}); return; }
        const W = () => box.clientWidth || 360, H = () => box.clientHeight || 420;
        const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); box.appendChild(renderer.domElement);
        const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, W() / H(), 0.1, 2000), group = new THREE.Group(); scene.add(group);
        scene.add(new THREE.AmbientLight(0xffffff, 0.75)); const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(30, 60, 40); scene.add(sun);
        const orbit = {theta: 0.6, phi: 1.1, r: 60, target: new THREE.Vector3(0, 0, 0)}, goal = {target: null, r: null};
        const nameOf = p => { if (!p) return ''; const mode = guest ? 'full' : radioVal(form, 'living') || 'first'; if (p.living && mode === 'first') return p.first || T.name(p).split(' ')[0]; return T.name(p); };
        const label = (text, sub) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 122);
            g.fillStyle = '#111'; g.font = '700 44px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(text.slice(0, 22), 256, 62); g.font = '32px system-ui, sans-serif'; g.fillStyle = '#444'; g.fillText(sub.slice(0, 26), 256, 108);
            const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tx, depthWrite: false})); sp.scale.set(8, 2, 1); return sp; };
        let nodes = [], meshes = [];
        const build = () => {
            group.children.slice().forEach(o => { group.remove(o); o.geometry?.dispose?.(); if (o.material) { o.material.map?.dispose?.(); o.material.dispose?.(); } });
            const root = Number(form.elements.root?.value) || root0, hideLiving = !guest && radioVal(form, 'living') === 'hide';
            const byId = new Map([...tr.byId].filter(([, p]) => !(hideLiving && p.living) && !p.priv));
            nodes = C.layout3d(byId, tr.kids, byId.has(root) ? root : root0, {mode: radioVal(form, 'mode') || 'up', maxGen: Number(form.elements.gens.value) || 6, max: 500});
            const cm = new THREE.Color(colorOf(form, 'cm', '#3b7dd8')), cf = new THREE.Color(colorOf(form, 'cf', '#d8577a')), cu = new THREE.Color('#999999');
            const geo = new THREE.SphereGeometry(1, 20, 14); meshes = [];
            const pos = new Map(nodes.map(n => [n.id, n])), lines = [];
            nodes.forEach(n => { const p = tr.byId.get(n.id); if (!p) return;
                const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: p.gender === 'male' ? cm : p.gender === 'female' ? cf : cu, roughness: 0.5})); m.position.set(n.x, n.y, n.z); m.userData.id = n.id; group.add(m); meshes.push(m);
                const sp = label(nameOf(p), T.life(p) || ''); sp.position.set(n.x, n.y + 2.4, n.z); group.add(sp);
                const par = n.parent != null ? pos.get(n.parent) : null; if (par) lines.push(n.x, n.y, n.z, par.x, par.y, par.z); });
            const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({color: 0x8a6b3a})));
            const span = Math.max(10, ...nodes.map(n => Math.hypot(n.x, n.y, n.z))); orbit.r = span * 1.9; orbit.target.set(0, (radioVal(form, 'mode') === 'down' ? -1 : 1) * span * 0.35, 0); goal.target = null;
            scene.background = new THREE.Color(colorOf(form, 'bg', '#0e1116'));
            setPref('tree3d', {root, mode: radioVal(form, 'mode'), gens: Number(form.elements.gens.value), living: radioVal(form, 'living'), spin: form.elements.spin.checked, cm: colorOf(form, 'cm', '#3b7dd8'), cf: colorOf(form, 'cf', '#d8577a'), bg: colorOf(form, 'bg', '#0e1116')});
        };
        let raf = 0, last = performance.now(), idle = 0;
        const frame = now => { if (!box.isConnected) { cancelAnimationFrame(raf); renderer.dispose(); return; } raf = requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now;
            if (form.elements.spin.checked && (idle += dt) > 2) orbit.theta += dt * 0.15;
            if (goal.target) { orbit.target.lerp(goal.target, Math.min(1, dt * 3)); orbit.r += (goal.r - orbit.r) * Math.min(1, dt * 3); if (orbit.target.distanceTo(goal.target) < 0.05) goal.target = null; }
            const w = W(), h = H(); if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio())) renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
            cam.position.set(orbit.target.x + orbit.r * Math.sin(orbit.phi) * Math.cos(orbit.theta), orbit.target.y + orbit.r * Math.cos(orbit.phi), orbit.target.z + orbit.r * Math.sin(orbit.phi) * Math.sin(orbit.theta)); cam.lookAt(orbit.target);
            renderer.render(scene, cam); };
        renderer.setSize(W(), H()); build(); raf = requestAnimationFrame(frame);
        let drag = null; const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
        box.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY, th: orbit.theta, ph: orbit.phi, moved: false}; idle = 0; box.setPointerCapture?.(e.pointerId); });
        box.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; orbit.theta = drag.th + dx * 0.008; orbit.phi = Math.max(0.15, Math.min(2.9, drag.ph - dy * 0.008)); idle = 0; });
        box.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.moved) return; const r = box.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
            const hit = ray.intersectObjects(meshes)[0]; if (!hit) return; const id = hit.object.userData.id, p = tr.byId.get(id); goal.target = hit.object.position.clone(); goal.r = 14; idle = 0;
            info.hidden = false; info.innerHTML = `<b>${esc(nameOf(p))}</b> <span class="i2b-life">${esc(T.life(p))}</span> <button type="button" class="button small secondary" data-i2b-open="${id}">${esc(t('👤 Ouvrir la fiche'))}</button>`; });
        box.addEventListener('wheel', e => { e.preventDefault(); orbit.r = Math.max(5, Math.min(800, orbit.r * (e.deltaY > 0 ? 1.12 : 0.89))); idle = 0; }, {passive: false});
        box.addEventListener('keydown', e => { const k = {ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08]}[e.key]; if (k) { e.preventDefault(); orbit.theta += k[0]; orbit.phi = Math.max(0.15, Math.min(2.9, orbit.phi + k[1])); idle = 0; } else if (e.key === '+' || e.key === '-') { orbit.r *= e.key === '+' ? 0.85 : 1.15; idle = 0; } });
        form.addEventListener('change', build); form.elements.gens.addEventListener('input', () => {});
        host.addEventListener('click', async e => { if (e.target.closest('[data-i2b-home]')) { build(); return; } if (e.target.closest('[data-i2b-full]')) { try { if (document.fullscreenElement) await document.exitFullscreen(); else await box.requestFullscreen?.(); } catch (_) { /* refusé */ } return; }
            const o = e.target.closest('[data-i2b-open]'); if (o) T.openPerson(Number(o.dataset.i2bOpen)); });
        const png = () => renderer.domElement.toDataURL('image/png');
        T.actions(host, {print: {title: t('L’image de l’arbre tel qu’il est à l’écran'), run: () => ext.tresorPrint?.(t('L’arbre en 3D'), 'img{max-width:100%;display:block;margin:auto}', `<img src="${png()}" alt="">`)},
            layout: async () => T.toLayout(t('L’arbre en 3D'), png(), {w: 297, h: 210}), exports: guest ? [] : [{icon: '🖼', label: t('L’image (PNG)'), name: 'arbre-3d.png', make: () => new Promise(r => renderer.domElement.toBlob(r, 'image/png'))}]});
    }
    I.views['arbre-3d'] = viewTree3d;

    /* ═════════ 🎼 19. Noter un air fredonné ═════════ */
    const DUR = [[1, 'double croche'], [2, 'croche'], [3, 'croche pointée'], [4, SENS('noire', 'crotchet')], [6, 'noire pointée'], [8, SENS('blanche', 'half-note')], [12, 'blanche pointée'], [16, 'ronde']];
    let actx = null;
    const ac = () => (actx ||= new (window.AudioContext || window.webkitAudioContext)());
    async function decode(blobOrBuf) { const buf = blobOrBuf instanceof ArrayBuffer ? blobOrBuf : await blobOrBuf.arrayBuffer(); const a = await ac().decodeAudioData(buf.slice(0)); const ch = a.getChannelData(0); return {data: ch, sr: a.sampleRate}; }
    function playScore(sc, from = 0) { const c = ac(), beat = 60 / (sc.bpm || 90), u = beat / 4; let tm = c.currentTime + 0.05; const out = [];
        sc.notes.slice(from).forEach(n => { const d = n.d * u; if (n.m != null) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = C.m2f(n.m); g.gain.setValueAtTime(0, tm); g.gain.linearRampToValueAtTime(0.25, tm + 0.02); g.gain.setTargetAtTime(0, tm + d * 0.85, 0.03); o.connect(g).connect(c.destination); o.start(tm); o.stop(tm + d + 0.1); out.push(o); } tm += d; });
        return () => out.forEach(o => { try { o.stop(); } catch (_) { /* déjà fini */ } }); }
    async function viewHum(host, T) {
        const tr = await T.tree(), ro = RO();
        let list = await T.items('tune').catch(() => []), sc = null, sel = 0, cur = null, hist = [], stopPlay = null, rec = null;
        const pr = pref('hum');
        host.innerHTML = `<p class="i2b-note">${esc(t('Chante, fredonne ou siffle un air (une note à la fois) : l’app propose les notes et une partition simple, que tu corriges. Le son est lu sur cet ordinateur : rien n’est envoyé.'))}</p>
            ${ro ? '' : `<form class="i2b-panel" data-i2b-hum data-lc-nosubmit><div class="i2b-row"><button type="button" class="button" data-i2b-rec>${esc(t('🎙 Enregistrer'))}</button><label class="button secondary i2b-file">${esc(t('⤒ Un fichier son'))}<input type="file" accept="audio/*" data-i2b-file hidden></label><button type="button" class="button secondary" data-i2b-media>${esc(t('🎵 Un son des médias'))}</button></div>
              ${radios('tempo', [['auto', 'Trouver le tempo tout seul', '✓ rien à régler · ✗ peut doubler ou diviser par deux'], ['fixe', 'Je donne le tempo', '✓ un rythme juste · ✗ il faut le connaître']], pr.tempo || 'auto', 'Le rythme')}
              ${adv(`<label class="i2b-field">${esc(t('Tempo (noires par minute)'))}<input type="number" name="bpm" min="30" max="240" value="${Number(pr.bpm) || 90}"></label><label class="i2b-field">${esc(t('Mesure'))}<select name="beats">${[2, 3, 4, 6].map(b => `<option value="${b}" ${(Number(pr.beats) || 4) === b ? 'selected' : ''}>${b}/4</option>`).join('')}</select></label>
                <label class="i2b-field">${esc(t('Transposer (demi-tons)'))}<input type="number" name="tr" min="-24" max="24" value="${Number(pr.tr) || 0}"></label>`)}<p class="i2b-note" data-i2b-st aria-live="polite"></p></form>`}
            <section class="i2b-card" data-i2b-ed hidden><div class="i2b-row"><label class="i2b-field">${esc(t('Le titre'))}<input name="title" maxlength="160" data-i2b-title></label><div class="i2b-field"><span class="pk-lab">${esc(t('Qui le chantait (facultatif)'))}</span>${T.personField('who')}</div></div>
              <div class="i2b-tools" role="toolbar" aria-label="${esc(t('Corriger la note choisie'))}"><button type="button" class="button small secondary" data-i2b-n="prev" aria-label="${esc(t('Note précédente'))}">◀</button><button type="button" class="button small secondary" data-i2b-n="next" aria-label="${esc(t('Note suivante'))}">▶</button><button type="button" class="button small secondary" data-i2b-n="up" aria-label="${esc(t('Un demi-ton plus haut'))}">▲</button><button type="button" class="button small secondary" data-i2b-n="down" aria-label="${esc(t('Un demi-ton plus bas'))}">▼</button>
                <select data-i2b-dur aria-label="${esc(t('Durée'))}">${DUR.map(([d, l]) => `<option value="${d}">${esc(t(l))}</option>`).join('')}</select><button type="button" class="button small secondary" data-i2b-n="rest">${esc(t('𝄽 Silence / note'))}</button><button type="button" class="button small secondary" data-i2b-n="add">${esc(t('＋ Note après'))}</button><button type="button" class="button small secondary" data-i2b-n="del">${esc(t('🗑 Enlever'))}</button><button type="button" class="button small secondary" data-i2b-n="undo">${esc(t('↶ Annuler'))}</button><button type="button" class="button small" data-i2b-n="play">${esc(t('▶ Écouter'))}</button></div>
              <p class="i2b-note" data-i2b-cur aria-live="polite"></p><div class="i2b-score" data-i2b-score></div>
              ${ro ? '' : `<div class="i2b-row"><button type="button" class="button" data-i2b-save>${esc(t('💾 Garder cet air'))}</button><button type="button" class="button secondary" data-i2b-carnet>${esc(t('🎻 Mettre dans « Instruments et répertoire »'))}</button><button type="button" class="button secondary" data-i2b-songs>${esc(t('🎶 Le carnet de chansons'))}</button></div>`}</section>
            <section class="i2b-card"><h3>🎼 ${esc(t('Les airs gardés'))}</h3><div data-i2b-tunes></div></section>`;
        const ed = host.querySelector('[data-i2b-ed]'), scoreEl = host.querySelector('[data-i2b-score]'), stEl = host.querySelector('[data-i2b-st]'), curEl = host.querySelector('[data-i2b-cur]'), form = host.querySelector('[data-i2b-hum]'), tunesEl = host.querySelector('[data-i2b-tunes]');
        const ink = () => getComputedStyle(scoreEl).color || '#111';
        const drawScore = () => { if (!sc) return; scoreEl.innerHTML = C.scoreSvg(sc, {width: Math.max(320, Math.min(980, scoreEl.clientWidth || 760)), sel, ink: '#111111'}); const n = sc.notes[sel];
            curEl.textContent = n ? t('Note {i} sur {n} : {name}, {dur}', {i: sel + 1, n: sc.notes.length, name: n.m == null ? t('silence') : C.noteNameFr(n.m), dur: t((DUR.find(d => d[0] === n.d) || [0, `${n.d}/16`])[1])}) : '';
            const ds = host.querySelector('[data-i2b-dur]'); if (n && ds) ds.value = [...ds.options].some(o => Number(o.value) === n.d) ? String(n.d) : ''; void ink; };
        const openScore = (s, item = null) => { sc = s; sel = 0; cur = item; hist = []; ed.hidden = false; ed.querySelector('[data-i2b-title]').value = item?.title || pref('hum').lastTitle || t('Air de la famille'); const w = ed.querySelector('[name=who]'); if (w && item?.person_id) { w.value = String(item.person_id); } drawScore(); ed.scrollIntoView?.({block: 'nearest'}); };
        const snap = () => { hist.push(JSON.stringify(sc)); if (hist.length > 100) hist.shift(); };
        const drawTunes = () => { tunesEl.innerHTML = list.length ? `<ul class="i2b-list">${list.map(x => `<li class="i2b-item"><span>🎼</span><div class="i2b-grow"><b>${esc(x.title)}</b>${x.person_id && tr.byId.get(x.person_id) ? `<br><small>${esc(T.name(tr.byId.get(x.person_id)))}</small>` : ''}</div><button type="button" class="button small secondary" data-i2b-load="${x.id}">${esc(t('Ouvrir'))}</button>${ro ? '' : `<button type="button" class="link-button" data-i2b-del="${x.id}">${esc(t('Supprimer'))}</button>`}</li>`).join('')}</ul>` : T.empty(t('Aucun air gardé pour l’instant.'), {icon: '🎼'}); };
        const status = s => { if (stEl) stEl.textContent = s; };
        const analyse = async src => {
            status(t('Écoute de l’air…'));
            try { const {data, sr} = await decode(src), fixed = form && radioVal(form, 'tempo') === 'fixe', o = {bpm: fixed ? Number(form.elements.bpm.value) || 90 : 0, beats: Number(form?.elements.beats.value) || 4, transpose: Number(form?.elements.tr.value) || 0};
                setPref('hum', {tempo: form ? radioVal(form, 'tempo') : 'auto', bpm: Number(form?.elements.bpm.value) || 90, beats: o.beats, tr: o.transpose});
                await new Promise(r => setTimeout(r, 0)); const r = C.transcribe(data, sr, o);
                if (!r.score.notes.some(n => n.m != null)) { status(t('Aucune note entendue : chante plus fort, plus près, une note à la fois.')); return; }
                status(t('{n} notes trouvées. Corrige-les si besoin : clique une note, puis ▲ ▼ ou la durée.', {n: r.notes.length})); openScore(r.score);
            } catch (err) { status(t('Ce son ne se lit pas ici : {err}', {err: err.message || err})); }
        };
        host.addEventListener('change', e => { const f = e.target.closest('[data-i2b-file]'); if (f && f.files[0]) analyse(f.files[0]);
            const d = e.target.closest('[data-i2b-dur]'); if (d && sc?.notes[sel] && Number(d.value)) { snap(); sc.notes[sel].d = Number(d.value); drawScore(); } });
        scoreEl.addEventListener('click', e => { const g = e.target.closest('[data-n]'); if (!g) return; sel = Number(g.dataset.n); drawScore(); if (sc.notes[sel]?.m != null) { stopPlay?.(); stopPlay = playScore({...sc, notes: [sc.notes[sel]]}); } });
        host.addEventListener('click', async e => {
            if (e.target.closest('[data-i2b-rec]')) { const b = e.target.closest('[data-i2b-rec]');
                if (rec) { rec.stop(); return; }
                if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { status(t('Ce navigateur ne peut pas enregistrer le micro : choisis un fichier son.')); return; }
                try { const stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: true}}), chunks = [];
                    rec = new MediaRecorder(stream); rec.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data); };
                    rec.onstop = () => { stream.getTracks().forEach(x => x.stop()); rec = null; b.textContent = t('🎙 Enregistrer'); if (chunks.length) analyse(new Blob(chunks, {type: chunks[0].type})); };
                    rec.start(); b.textContent = t('⏹ Arrêter'); status(t('J’écoute… chante l’air, puis ⏹ Arrêter.'));
                } catch (err) { status(t('Le micro n’est pas disponible : {err}', {err: err.message || err})); } return; }
            if (e.target.closest('[data-i2b-media]')) { const m = await window.LCNDA_PICKER?.openMediaPicker?.({types: ['audio', 'video']}); if (!m?.filename) return; try { analyse(await (await fetch(`media/${encodeURIComponent(m.filename)}`)).arrayBuffer()); } catch (err) { status(String(err.message || err)); } return; }
            const n = e.target.closest('[data-i2b-n]')?.dataset.i2bN;
            if (n && sc) {
                const note = sc.notes[sel];
                if (n === 'prev') sel = Math.max(0, sel - 1); else if (n === 'next') sel = Math.min(sc.notes.length - 1, sel + 1);
                else if (n === 'up' || n === 'down') { if (note && note.m != null) { snap(); note.m = Math.max(21, Math.min(108, note.m + (n === 'up' ? 1 : -1))); stopPlay?.(); stopPlay = playScore({...sc, notes: [note]}); } }
                else if (n === 'rest') { if (note) { snap(); note.m = note.m == null ? (sc.notes.slice(0, sel).reverse().find(x => x.m != null)?.m ?? 67) : null; } }
                else if (n === 'add') { snap(); sc.notes.splice(sel + 1, 0, {m: note?.m ?? 67, d: note?.d || 4}); sel++; }
                else if (n === 'del') { if (note && sc.notes.length > 1) { snap(); const i = sel, x = sc.notes.splice(i, 1)[0]; sel = Math.min(sel, sc.notes.length - 1); undo(t('Note enlevée.'), () => { sc.notes.splice(i, 0, x); sel = i; drawScore(); }); } }
                else if (n === 'undo') { const h = hist.pop(); if (h) sc = JSON.parse(h); }
                else if (n === 'play') { stopPlay?.(); stopPlay = playScore(sc); }
                drawScore(); return;
            }
            if (e.target.closest('[data-i2b-save]') && sc) { const title = ed.querySelector('[data-i2b-title]').value.trim() || t('Air de la famille'), pid = Number(ed.querySelector('[name=who]')?.value) || null;
                const item = {...(cur || {}), kind: 'tune', title, person_id: pid, data: {score: C.toText(sc), bpm: sc.bpm, beats: sc.beats}};
                const r = await T.save(item); const id = cur?.id || r?.id; setPref('hum', {lastTitle: title});
                list = await T.items('tune').catch(() => list); cur = list.find(x => x.id === id) || cur; drawTunes();
                if (!item.id) undo(t('« {title} » est gardé.', {title}), async () => { await T.post('tresor_write', {op: 'delete', id}); list = await T.items('tune').catch(() => []); cur = null; drawTunes(); }); else toast(t('Enregistré.'), 'success'); return; }
            const note = e.target.closest('[data-i2b-carnet]');
            if (note && sc) { if (note._busy) return; note._busy = true; const title = ed.querySelector('[data-i2b-title]').value.trim() || t('Air de la famille');
                try { const r = await A().api('carnets_vie_write', {}, {method: 'POST', body: {op: 'save', carnet: 'instruments', kind: 'rec', title, data: {t: 'air', score: t('🎼 Noté dans ✨ Trésors › Noter un air fredonné'), note: `${t('Les notes')} : ${sc.notes.map(x => (x.m == null ? '—' : C.noteNameFr(x.m))).join(' ')}`.slice(0, 1900)}}});
                    const id = r?.result?.id ?? r?.id; undo(t('L’air est dans « Instruments et répertoire ».'), async () => { if (id) await A().api('carnets_vie_write', {}, {method: 'POST', body: {op: 'delete', id}}); }); } catch (err) { toast(err.message || String(err), 'error'); } finally { note._busy = false; } return; }
            if (e.target.closest('[data-i2b-songs]')) { ext.tresors?.open('chansons'); return; }
            const l = e.target.closest('[data-i2b-load]'); if (l) { const x = list.find(y => y.id === Number(l.dataset.i2bLoad)); if (x) openScore({bpm: Number(x.data?.bpm) || 90, beats: Number(x.data?.beats) || 4, notes: C.fromText(x.data?.score)}, x); return; }
            const d = e.target.closest('[data-i2b-del]'); if (d) await T.removeUndo(Number(d.dataset.i2bDel), {after: async () => { list = await T.items('tune').catch(() => []); drawTunes(); }});
        });
        drawTunes();
        const title = () => ed.querySelector('[data-i2b-title]')?.value.trim() || t('Air de la famille');
        const svgPage = () => { const s = C.scoreSvg(sc || {bpm: 90, beats: 4, notes: []}, {width: 760, title: title()}); return s; };
        T.actions(host, {print: {title: t('La partition (aperçu, ⤓ PDF)'), run: () => sc && ext.tresorPrint?.(title(), 'svg{width:100%;height:auto}', svgPage())},
            layout: async () => sc && T.toLayout(title(), svgData(svgPage()), {w: 210, h: 297, title: ''}),
            exports: [{icon: '🎼', label: t('MusicXML (format ouvert, pour les logiciels de partition)'), name: () => `${title().replace(/[^\w\- ]+/g, '').trim() || 'air'}.musicxml`, make: () => (sc ? new Blob([C.musicXml(sc, {title: title()})], {type: 'application/vnd.recordare.musicxml+xml'}) : null)},
                {icon: '🎹', label: t('MIDI'), name: () => `${title().replace(/[^\w\- ]+/g, '').trim() || 'air'}.mid`, make: () => (sc ? new Blob([C.midiFile(sc)], {type: 'audio/midi'}) : null)},
                {icon: '🖼', label: t('La partition (SVG)'), name: 'partition.svg', make: () => (sc ? svgPage() : null)}]});
        ext.I2B.hum = {get score() { return sc; }, open: openScore, analyse}; // pour les essais
    }
    I.views['air-fredonne'] = viewHum;

    /* ═════════ 📰 20. Ce jour-là dans la commune ═════════ */
    async function viewPress(host, T) {
        const tr = await T.tree(), SO = window.LCNDA_SOURCES_OUVERTES, pr = pref('presse'), guest = GUEST();
        const depts = ((await T.api('so_context', {person_id: 0}).catch(() => null))?.depts) || [];
        host.innerHTML = `<p class="i2b-note">${esc(t('Pour une date et un village, les liens ↗ vers la presse ancienne numérisée, avec la commune et la date déjà remplies. Rien n’est lu ni copié : la lecture se fait sur le site, quand tu cliques.'))}</p>
            <form class="i2b-panel i2b-grid2" data-i2b-pr data-lc-nosubmit>
              <label class="i2b-field">${esc(t('La commune'))}<select name="place"><option value="">${esc(t('— un lieu de la famille —'))}</option>${placeOpts(tr, pr.place || '')}</select></label>
              <label class="i2b-field">${esc(t('Ou tape son nom'))}<input name="free" maxlength="80" value="${esc(pr.free || '')}"></label>
              <label class="i2b-field">${esc(t('La date'))}<input type="date" name="date" value="${esc(pr.date || '')}"></label>
              <div class="i2b-field"><span class="pk-lab">${esc(t('Ou un événement d’une fiche'))}</span>${T.personField('who', Number(pr.who) || null)}</div>
              <div class="i2b-wide" data-i2b-evs></div>
              ${radios('win', [['jour', 'Le jour même', '✓ précis · ✗ souvent rien ce jour-là'], ['semaine', 'La semaine qui suit', '✓ les journaux parlent souvent d’un fait quelques jours après · ✗ plus de résultats à trier'], ['mois', 'Le mois', '✓ le contexte du moment · ✗ beaucoup de résultats'], ['annee', 'L’année', '✓ quand on n’a que l’année · ✗ très large']], pr.win || 'semaine', 'Quand')}
              ${adv(`<label class="i2b-field">${esc(t('Un mot en plus (facultatif)'))}<input name="extra" maxlength="60" value="${esc(pr.extra || '')}" placeholder="${esc(t('incendie, foire, conseil municipal…'))}"></label>`)}
            </form><section class="i2b-card" data-i2b-links aria-live="polite"></section><section class="i2b-card" data-i2b-fam></section>`;
        const form = host.querySelector('[data-i2b-pr]'), linksEl = host.querySelector('[data-i2b-links]'), famEl = host.querySelector('[data-i2b-fam]'), evsEl = host.querySelector('[data-i2b-evs]');
        const evName = e => e.label || e.type || e.tag || '';
        const drawEvs = () => { const pid = Number(form.elements.who?.value) || 0, p = tr.byId.get(pid); if (!p) { evsEl.innerHTML = ''; return; }
            const evs = (tr.evBy.get('p' + pid) || []).concat(...(tr.fams.get(pid) || []).map(f => tr.evBy.get('f' + f.id) || [])).filter(e => e.d || e.y);
            evsEl.innerHTML = evs.length ? `<div class="i2b-chips">${evs.map(e => `<button type="button" class="button small secondary" data-i2b-ev="${esc(e.d || e.y)}" data-i2b-evp="${esc(e.place || '')}">${esc(evName(e))} · ${esc(T.dateFr(e.d, e.y))}${e.place && tr.places[e.place] ? ` · ${esc(tr.places[e.place].name)}` : ''}</button>`).join('')}</div>` : `<p class="i2b-note">${esc(t('Pas d’événement daté sur cette fiche.'))}</p>`; };
        const draw = () => {
            const plId = form.elements.place.value, pl = tr.places[plId], commune = form.elements.free.value.trim() || pl?.name || '', iso = form.elements.date.value, win = radioVal(form, 'win') || 'semaine';
            setPref('presse', {place: plId, free: form.elements.free.value.trim(), date: iso, win, who: Number(form.elements.who?.value) || 0, extra: form.elements.extra.value.trim()});
            if (!commune) { linksEl.innerHTML = T.empty(t('Choisis une commune et une date.'), {icon: '📰'}); famEl.innerHTML = ''; return; }
            const links = C.pressLinks(SO, {commune, iso, win, dept: C.deptOf(depts, pl?.county || ''), extra: form.elements.extra.value.trim()}), w = C.dateWindow(iso, win);
            linksEl.innerHTML = `<h3>📰 ${esc(commune)}${w ? ` · ${esc(w.from === w.to ? w.from : `${w.from} → ${w.to}`)}` : ''}</h3>${guest ? `<p class="i2b-note">${esc(t('Sur un appareil invité, les liens ne s’ouvrent pas d’ici : recopie l’adresse si tu veux.'))}</p>` : ''}
                <ul class="i2b-links">${links.map(l => `<li>${l.icon} ${guest ? `<b>${esc(l.label)}</b><br><code>${esc(l.url)}</code>` : `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)} ↗</a>`}${l.paid ? ` <small>${esc(t('(en partie payant)'))}</small>` : ''}${l.ad ? ` <small>${esc(t('(le site des Archives : cherche « presse » ou « journaux »)'))}</small>` : ''}</li>`).join('')}</ul>
                <p class="i2b-note">${esc(t('Les recherches s’ouvrent sur le site, dans un nouvel onglet. L’app ne lit ni ne recopie rien.'))}</p>`;
            // ce que la famille vivait là, ces jours-là (rien en ligne : l'arbre)
            const fromY = w ? Number(w.from.slice(0, 4)) : 0, f = w ? w.from.replace(/\//g, '-') : '', to = w ? w.to.replace(/\//g, '-') : '';
            const evs = w ? tr.events.filter(e => (plId ? String(e.place) === String(plId) : C.fold(tr.places[e.place]?.name || '') === C.fold(commune)) && (e.d ? e.d >= f && e.d <= to : e.y === fromY)) : [];
            const who = e => { if (e.p) { const p = tr.byId.get(e.p); return p ? T.name(p) : ''; } const fa = tr.families?.find?.(x => x.id === e.f); return fa ? [tr.byId.get(fa.a), tr.byId.get(fa.b)].filter(Boolean).map(p => T.name(p)).join(' & ') : ''; };
            famEl.innerHTML = evs.length ? `<h3>🌳 ${esc(t('Dans la famille, ces jours-là'))}</h3><ul>${evs.slice(0, 20).map(e => `<li>${esc(evName(e))} · ${esc(T.dateFr(e.d, e.y))} · ${esc(who(e))}</li>`).join('')}</ul>` : '';
            host._i2bLinks = links;
        };
        form.addEventListener('change', e => { if (e.target.name === 'who') drawEvs(); if (e.target.name === 'place' && e.target.value) form.elements.free.value = ''; draw(); });
        form.addEventListener('input', e => { if (['free', 'extra'].includes(e.target.name)) draw(); });
        host.addEventListener('click', e => { const b = e.target.closest('[data-i2b-ev]'); if (!b) return; const v = b.dataset.i2bEv; form.elements.date.value = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : `${v}-01-01`; if (/^\d{4}$/.test(v)) form.querySelector('input[name=win][value=annee]').checked = true; if (b.dataset.i2bEvp && tr.places[b.dataset.i2bEvp]) { form.elements.place.value = b.dataset.i2bEvp; form.elements.free.value = ''; } draw(); });
        drawEvs(); draw();
        const page = () => textSvg(t('Ce jour-là dans la commune'), [`${form.elements.free.value.trim() || tr.places[form.elements.place.value]?.name || ''} — ${form.elements.date.value}`, ...(host._i2bLinks || []).map(l => `${l.label} : ${l.url}`)]);
        T.actions(host, {print: {title: t('La fiche de recherche, avec les adresses'), run: () => printSvgs(t('Ce jour-là dans la commune'), [page()], '.pg svg{width:210mm;height:297mm}')}, layout: async () => toLayout(T, t('Ce jour-là dans la commune'), page())});
    }
    I.views['ce-jour-la-commune'] = viewPress;
})();
