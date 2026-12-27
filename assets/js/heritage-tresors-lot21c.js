/**
 * ✨ Trésors — lot 21 bis (3/3) (aides communes : ext.L21, heritage-tresors-lot21.js) :
 *  🌳 arbres plantés pour les naissances (registre, carte simplifiée, âge de l'arbre) · 📸 refaire une vieille photo aujourd'hui (même pose,
 *  photo fantôme par-dessus, avant / après) · 🧵 patron de patchwork (un carré par branche) · 🎭 saynète d'après un vrai acte ·
 *  🎯 bingo de la cousinade · 🔮 « Quel ancêtre es-tu ? » · 🎯 défis de la semaine · 🧊 médaillon ou arbre en 3D (fichier STL fait ici) ·
 *  🪧 plaque « Ici vécut… » · 🎄 calendrier de l'Avent de la famille · 🖍️ coloriage d'une photo (contours calculés dans le navigateur) ·
 *  🎙️ podcast de famille (les entretiens enregistrés mis bout à bout, chapitres, WAV fait ici ; aucune musique : l'app n'en livre pas) ·
 *  📅 « Devine l'année » (mode « photos » du jeu « La bonne date », app-jeu-timeline.js) · 🧳 le voyage d'un objet (propriétaires
 *  successifs d'un objet de famille, frise et carte ; bouton ajouté à l'inventaire des objets, heritage-tresors-jeux2.js).
 * Rien ne part sur Internet ; consultation : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const H = () => ext.L21;
    const C = ext.L21c = {}; // ce que ce fichier prête (et aux essais)
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const loadGames = async () => { const LZ = window.LCNDA_LAZY; if (LZ && !LZ.ready('jeux')) await LZ.load('jeux'); return window.LCNDA_JEUX_FAMILLE; };

    /* ═════════ 🌳 Les arbres plantés pour les naissances ═════════ */
    async function renderPlanted(host, T) {
        H().injectCss(); if (kiosk()) { host.innerHTML = T.empty(i18n('Pas en mode consultation : ce trésor parle des enfants d’aujourd’hui ou de secrets.'), {icon: '🔒'}); return; }
        const tr = await T.tree(), places = Object.entries(tr.places).filter(([, p]) => p.lat != null).sort((a, b) => a[1].name.localeCompare(b[1].name, 'fr'));
        const species = await T.api('esp_catalog', {kind: 'plante', cat: 'arbres'}).then(r => (r.rows || []).map(x => x.fr)).catch(() => []);
        const draw = async () => {
            const items = (await T.items('planted')).sort((a, b) => String(a.data?.date).localeCompare(String(b.data?.date))), y0 = new Date().getFullYear();
            const pts = items.map(x => { const p = tr.places[x.place_id]; return p ? {lat: p.lat, lng: p.lng, label: `${x.title} · ${x.data?.for || ''}`, color: '#1e6b2f'} : null; }).filter(Boolean);
            host.innerHTML = `${ro() ? '' : `<form class="h-l21-panel h-l21-form" data-pl-form><label>${esc(i18n('L’arbre'))}<input name="sp" maxlength="60" list="l21-sp" required placeholder="${esc(i18n('tilleul'))}"><datalist id="l21-sp">${species.map(s => `<option>${esc(s)}</option>`).join('')}</datalist></label><label>${esc(i18n('Pour la naissance de'))}<input name="for" maxlength="40" required placeholder="Lucie"></label><label>${esc(i18n('Planté le'))}<input type="date" name="date" value="${today()}"></label><label>${esc(i18n('Où'))}<select name="place"><option value="">—</option>${places.map(([id, p]) => `<option value="${id}">${esc(p.name)}</option>`).join('')}</select></label><label>${esc(i18n('Le coin exact'))}<input name="spot" maxlength="80" placeholder="${esc(i18n('au fond du jardin, près du puits'))}"></label><button class="button" type="submit">${esc(i18n('＋ Ajouter l’arbre'))}</button></form>`}
                ${items.length ? `<div class="h-l21-out"><ul class="h-l21-list" data-pl-list>${items.map(x => { const age = x.data?.date ? y0 - Number(String(x.data.date).slice(0, 4)) : null; return `<li><b>🌳 ${esc(x.title)}</b> · ${esc(i18n('pour {name}', {name: x.data?.for || '?'}))}<br><small>${esc(T.dateFr(x.data?.date))}${x.place_id ? ` · ${esc(T.place(tr, x.place_id))}` : ''}${x.data?.spot ? ` · ${esc(x.data.spot)}` : ''} · ${esc(age > 0 ? i18n('{n} ans', {n: String(age)}) : i18n('planté cette année'))}</small> ${ro() ? '' : `<button type="button" class="h-tr-link h-tr-noprint" data-pl-del="${x.id}">${esc(i18n('Supprimer'))}</button>`}</li>`; }).join('')}</ul>${pts.length ? `<div class="h-l21-sheet" data-pl-map>${H().mapSvg(pts)}</div>` : ''}</div>` : T.empty(i18n('Aucun arbre pour l’instant'), {icon: '🌳', hint: i18n('Un arbre planté pour chaque naissance : note l’essence, la date et le lieu, il grandira avec l’enfant.')})}`;
            T.actions(host, {print: items.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les arbres de nos naissances'), host.querySelector('.h-l21-out'), '.h-l21-out{display:block}.h-l21-sheet svg{width:100%;height:auto}')} : null});
        };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-pl-form]'); if (!f) return; e.preventDefault(); const el = f.elements;
            await T.save({kind: 'planted', title: el.sp.value.trim(), place_id: Number(el.place.value) || null, data: {for: el.for.value.trim(), date: el.date.value, spot: el.spot.value.trim()}}); T.toast(i18n('Arbre ajouté.'), 'success'); draw(); });
        host.addEventListener('click', e => { const d = e.target.closest('[data-pl-del]'); if (d) T.removeUndo(Number(d.dataset.plDel), {after: draw}); });
        await draw();
    }
    F.push({key: 'arbres-plantes', group: 'memoire', icon: '🌳', title: 'Les arbres plantés pour les naissances', desc: 'Un arbre pour chaque naissance : le registre (essence, date, lieu), la carte, et l’âge de chaque arbre, qui grandit avec l’enfant.', render: renderPlanted});

    /* ═════════ 📸 Refaire une vieille photo aujourd'hui ═════════ */
    /** les vieilles photos qu'on peut montrer : datées ou non, dont toutes les personnes repérées sont des personnes « à imprimer » */
    C.oldPhotos = async (T, tr) => {
        const d = await A().api('mode_simple_data').catch(() => null); if (!d) return [];
        return (d.media || []).filter(m => m && !m.doc && m.src && ((m.people || []).length ? m.people.every(id => H().safe(tr.byId.get(id))) : (m.date?.y && m.date.y < 1960))).map(m => ({id: m.id, src: m.src, thumb: m.thumb || m.src, title: m.title || i18n('Photo'), y: m.date?.y || null}));
    };
    const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(i18n('Image illisible.'))); i.src = src; });
    /** avant / après côte à côte (même hauteur) → canvas */
    C.beforeAfter = (a, b, {label1 = '', label2 = ''} = {}) => {
        const h = 900, wa = Math.round(a.width * h / a.height), wb = Math.round(b.width * h / b.height), cv = document.createElement('canvas'); cv.width = wa + wb + 30; cv.height = h + 80;
        const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(a, 10, 10, wa, h); x.drawImage(b, wa + 20, 10, wb, h);
        x.fillStyle = '#111'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.fillText(label1, 10 + wa / 2, h + 58); x.fillText(label2, wa + 20 + wb / 2, h + 58); return cv;
    };
    async function renderRephoto(host, T) {
        H().injectCss(); const tr = await T.tree(), photos = await C.oldPhotos(T, tr);
        if (!photos.length) { host.innerHTML = T.empty(i18n('Aucune vieille photo à refaire pour l’instant'), {icon: '📸', hint: i18n('Il faut une photo dans les médias, où ne paraissent que des personnes disparues.')}); return; }
        let stream = null, now = null, cur = photos[0], result = null;
        host.innerHTML = `<form class="h-l21-panel h-l21-form" data-rp-form data-lc-nosubmit><label>${esc(i18n('La vieille photo'))}<select name="ph">${photos.map(p => `<option value="${p.id}">${esc(p.title)}${p.y ? ` (${p.y})` : ''}</option>`).join('')}</select></label>
                <label>${esc(i18n('Transparence du fantôme'))}<input type="range" name="op" min="0" max="100" value="45"></label><button type="button" class="button secondary" data-rp-cam>${esc(i18n('📷 Ouvrir la caméra'))}</button><label class="button secondary">${esc(i18n('🖼️ Choisir la nouvelle photo'))}<input type="file" accept="image/*" data-rp-file hidden></label></form>
            <p class="h-l21-note">${esc(i18n('Placez-vous comme sur la vieille photo : elle s’affiche en fantôme par-dessus la caméra pour retrouver la même pose, le même cadrage. Rien ne quitte cet ordinateur.'))}</p>
            <div class="h-l21-out"><div class="h-l21-sheet" style="position:relative;aspect-ratio:4/3;overflow:hidden;background:#222" data-rp-stage><video data-rp-video playsinline muted style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" hidden></video><img data-rp-now alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" hidden><img data-rp-ghost alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.45;pointer-events:none"></div><div class="h-l21-sheet" data-rp-result><p class="h-l21-note" style="padding:8px">${esc(i18n('L’avant / après s’affiche ici.'))}</p></div></div>`;
        const $ = s => host.querySelector(s), form = $('[data-rp-form]'), ghost = $('[data-rp-ghost]');
        const setPhoto = () => { cur = photos.find(p => p.id === Number(form.elements.ph.value)) || photos[0]; ghost.src = cur.src; };
        const compose = async () => { if (!now) return; const old = await loadImg(cur.src), cv = C.beforeAfter(old, now, {label1: cur.y ? String(cur.y) : i18n('Avant'), label2: String(new Date().getFullYear())}); result = cv; cv.style.cssText = 'width:100%;height:auto;display:block'; cv.dataset.rpCanvas = ''; const box = $('[data-rp-result]'); box.innerHTML = ''; box.appendChild(cv); };
        form.addEventListener('change', e => { if (e.target.name === 'ph') { setPhoto(); compose(); } });
        form.addEventListener('input', e => { if (e.target.name === 'op') ghost.style.opacity = String(Number(e.target.value) / 100); });
        $('[data-rp-file]').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const url = URL.createObjectURL(f); now = await loadImg(url); const im = $('[data-rp-now]'); im.src = url; im.hidden = false; $('[data-rp-video]').hidden = true; await compose(); });
        $('[data-rp-cam]').addEventListener('click', async () => { try { stream = await navigator.mediaDevices.getUserMedia({video: true}); const v = $('[data-rp-video]'); v.srcObject = stream; v.hidden = false; await v.play(); } catch (_) { T.toast(i18n('La caméra n’est pas disponible : choisis plutôt une photo.'), 'error'); } });
        const snap = async () => { const v = $('[data-rp-video]'); if (!stream || v.hidden) return T.toast(i18n('Ouvre d’abord la caméra, ou choisis une photo.'), 'error'); const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0); now = await loadImg(cv.toDataURL('image/jpeg', 0.92)); await compose(); };
        const tick = setInterval(() => { if (!host.isConnected) { clearInterval(tick); stream?.getTracks().forEach(t => t.stop()); } }, 1000);
        setPhoto();
        T.actions(host, {primary: {label: i18n('📸 Prendre la photo'), attrs: 'data-rp-snap', run: snap},
            exports: [{icon: '🖼', label: i18n('Avant / après (PNG)'), name: 'avant-apres.png', make: () => (result ? T.canvasPng(result) : null)}], media: ro() ? null : {title: i18n('Avant / après'), make: async () => (result ? {blob: await T.canvasPng(result), name: 'avant-apres.png'} : null)},
            print: {attrs: 'data-l21-print', run: () => { if (!result) return T.toast(i18n('Ouvre d’abord la caméra, ou choisis une photo.'), 'error'); ext.tresorPrint(i18n('Avant / après'), '@page{size:A4 landscape;margin:8mm}img{width:100%;height:auto}', `<img src="${result.toDataURL('image/png')}" alt="">`); }}});
    }
    F.push({key: 'refaire-photo', group: 'creer', icon: '📸', title: 'Refaire une vieille photo aujourd’hui', desc: 'La même pose, au même endroit, des années plus tard : la vieille photo en fantôme par-dessus la caméra, puis l’avant / après côte à côte.', render: renderRephoto});

    /* ═════════ 🧵 Le patron de patchwork ═════════ */
    const BLOCKS = ['Triangles', 'Neuf carrés', 'Rails', 'Moulin à vent', 'Rondins', 'Damier', 'Chevrons', 'Losange'];
    C.block = (k, x, y, s, c1, c2) => { const h = s / 2, t = s / 3, R = (a, b, w, hh, c) => `<rect x="${H().r(a)}" y="${H().r(b)}" width="${H().r(w)}" height="${H().r(hh)}" fill="${c}"/>`, P = (pts, c) => `<polygon points="${pts.map(([a, b]) => `${H().r(a)},${H().r(b)}`).join(' ')}" fill="${c}"/>`;
        switch (k % 8) {
            case 0: return R(x, y, s, s, c2) + P([[x, y], [x + s, y], [x, y + s]], c1);
            case 1: { let o = ''; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o += R(x + i * t, y + j * t, t, t, (i + j) % 2 ? c2 : c1); return o; }
            case 2: return R(x, y, s, t, c1) + R(x, y + t, s, t, c2) + R(x, y + 2 * t, s, t, c1);
            case 3: return R(x, y, s, s, c2) + P([[x, y], [x + h, y], [x + h, y + h]], c1) + P([[x + s, y], [x + s, y + h], [x + h, y + h]], c1) + P([[x + s, y + s], [x + h, y + s], [x + h, y + h]], c1) + P([[x, y + s], [x, y + h], [x + h, y + h]], c1);
            case 4: return R(x, y, s, s, c1) + R(x + s * .2, y + s * .2, s * .6, s * .6, c2) + R(x + s * .4, y + s * .4, s * .2, s * .2, c1);
            case 5: return R(x, y, h, h, c1) + R(x + h, y, h, h, c2) + R(x, y + h, h, h, c2) + R(x + h, y + h, h, h, c1);
            case 6: return R(x, y, s, s, c2) + P([[x, y + s * .5], [x + h, y + s * .2], [x + s, y + s * .5], [x + s, y + s * .75], [x + h, y + s * .45], [x, y + s * .75]], c1);
            default: return R(x, y, s, s, c2) + P([[x + h, y], [x + s, y + h], [x + h, y + s], [x, y + h]], c1);
        } };
    const PAL = [['#c0392b', '#f5d0c5'], ['#2471a3', '#d0e4f5'], ['#1e8449', '#d4efd9'], ['#b9770e', '#f9e5bc'], ['#7d3c98', '#e6d5ee'], ['#117a65', '#cdeee6'], ['#a04000', '#f6dcc7'], ['#2e4053', '#d5dbe2'], ['#b03a2e', '#f2d7d5'], ['#1f618d', '#d4e6f1'], ['#196f3d', '#d4efdf'], ['#9a7d0a', '#f7ecc5'], ['#6c3483', '#e8daef'], ['#148f77', '#d0ece7'], ['#ba4a00', '#f6ddcc'], ['#283747', '#d6dbdf']];
    async function renderPatchwork(host, T) {
        const tr = await T.tree(), st = T.start(tr);
        if (!st) { H().injectCss(); host.innerHTML = T.empty(i18n('L’arbre est vide.'), {icon: '🧵'}); return; }
        H().creation(host, T, {controls: `<div><span class="pk-lab">${esc(i18n('Les branches'))}</span>${H().seg('g', [['2', i18n('4 grands-parents')], ['3', i18n('8 arrière-grands-parents')], ['4', i18n('16 branches')]], '3')}</div><label>${esc(i18n('Côté d’un carré (cm)'))}<input type="number" name="cm" min="10" max="50" value="25" style="width:80px"></label><label class="checkbox-line"><input type="checkbox" name="names" checked> ${esc(i18n('Le nom brodé dans chaque carré'))}</label>`,
            intro: `<p class="h-l21-note">${esc(i18n('Un carré par branche de la famille, chacun son motif et sa couleur ; le nom de la branche peut être brodé. Le patron donne les mesures et les tissus (marges de couture de 0,75 cm en plus).'))}</p>`,
            draw: form => {
                const g = Number(H().segVal(form, 'g')) || 3, n = 2 ** g, cm = Number(form.elements.cm.value) || 25, heads = []; let row = [st];
                for (let k = 0; k < g; k++) row = row.flatMap(p => [p ? tr.byId.get(p.father) : null, p ? tr.byId.get(p.mother) : null]);
                row.forEach((p, i) => heads.push({p, label: p && !p.priv && (H().safe(p) || !p.living) ? (p.last || '').toUpperCase() || T.name(p) : i18n('Branche {n}', {n: String(i + 1)})}));
                const cols = Math.sqrt(n) % 1 === 0 ? Math.sqrt(n) : n === 8 ? 4 : 4, rows = Math.ceil(n / cols), s = Math.min(170 / cols, 150 / rows); let svg = `<text x="105" y="16" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Le patchwork de la famille'))}</text>`;
                heads.forEach((h, i) => { const x = 20 + (i % cols) * s, y = 26 + Math.floor(i / cols) * s, [c1, c2] = PAL[i % PAL.length]; svg += `<g data-patch="${i}">${C.block(i, x, y, s, c1, c2)}<rect x="${H().r(x)}" y="${H().r(y)}" width="${H().r(s)}" height="${H().r(s)}" fill="none" stroke="#111" stroke-width="0.5"/>${form.elements.names.checked ? `<rect x="${H().r(x + s * .12)}" y="${H().r(y + s * .78)}" width="${H().r(s * .76)}" height="${H().r(s * .14)}" fill="#fff" opacity=".85"/><text x="${H().r(x + s / 2)}" y="${H().r(y + s * .88)}" text-anchor="middle" font-size="${H().r(Math.min(4.2, s / 10))}" font-weight="700">${H().x(h.label)}</text>` : ''}</g>`; });
                const ly = 34 + rows * s, total = `${cols * cm} × ${rows * cm} cm`;
                svg += H().lines(20, ly, [i18n('Taille finie : {size} ({n} carrés de {cm} cm)', {size: total, n: String(n), cm: String(cm)}), i18n('Coupe chaque carré à {cm} cm (marges de couture comprises).', {cm: String(cm + 1.5)}), ...heads.map((h, i) => `${i + 1}. ${h.label} — ${i18n(BLOCKS[i % 8])}`)], 3.6, 1.4);
                return {pages: [H().a4(svg)], title: i18n('Le patchwork de la famille'), name: 'patchwork'};
            }});
    }
    F.push({key: 'patchwork', group: 'creer', icon: '🧵', title: 'Le patron de patchwork', desc: 'Un carré de tissu par branche de la famille, chacun son motif et sa couleur, le nom brodé : le patron à imprimer, avec les mesures.', render: renderPatchwork});

    /* ═════════ 🎭 La saynète d'après un vrai acte ═════════ */
    C.play = (T, tr, f) => {
        const a = tr.byId.get(f.a), b = tr.byId.get(f.b), [he, she] = a?.gender === 'female' ? [b, a] : [a, b], place = T.place(tr, f.mplace) || i18n('la mairie'), when = T.dateFr(f.md, f.my);
        const age = p => (p?.by ? i18n('{n} ans', {n: String(f.my - p.by)}) : ''), job = p => p?.occ || '', par = p => [tr.byId.get(p?.father), tr.byId.get(p?.mother)].filter(x => H().safe(x));
        const cast = [[i18n('L’officier d’état civil'), i18n('le maire, ceint de son écharpe')], [T.name(he), [age(he), job(he)].filter(Boolean).join(', ')], [T.name(she), [age(she), job(she)].filter(Boolean).join(', ')], ...[...par(he), ...par(she)].map(p => [T.name(p), T.g(p, 'le père', 'la mère')]), [i18n('Les témoins'), i18n('deux voisins (leurs noms sont dans l’acte)')]];
        const lines = [['', i18n('La salle de la mairie de {place}, {when}. Les familles entrent et s’assoient.', {place, when})],
            [cast[0][0], i18n('Nous sommes réunis ce jour, à {place}, pour unir {a} et {b}.', {place, a: T.name(he), b: T.name(she)})],
            [cast[0][0], i18n('{name}, vous êtes né à {place} ? Et quel est votre métier ?', {name: he.first, place: T.place(tr, he.bplace) || '…'})], [T.name(he), job(he) ? i18n('Oui, monsieur le maire. Je suis {job}.', {job: job(he)}) : i18n('Oui, monsieur le maire.')],
            [cast[0][0], i18n('Et vous, {name} ?', {name: she.first})], [T.name(she), job(she) ? i18n('Je suis née à {place}, monsieur le maire. Je suis {job}.', {place: T.place(tr, she.bplace) || '…', job: job(she)}) : i18n('Je suis née à {place}, monsieur le maire.', {place: T.place(tr, she.bplace) || '…'})],
            ...par(he).concat(par(she)).slice(0, 2).map(p => [T.name(p), i18n('Je donne mon consentement à ce mariage.')]),
            [cast[0][0], i18n('{a}, voulez-vous prendre pour épouse {b} ?', {a: he.first, b: she.first})], [T.name(he), i18n('Oui.')], [cast[0][0], i18n('{b}, voulez-vous prendre pour époux {a} ?', {a: he.first, b: she.first})], [T.name(she), i18n('Oui.')],
            [cast[0][0], i18n('Au nom de la loi, je vous déclare unis par le mariage. Signez ici, puis les témoins.')], ['', i18n('Ils signent l’acte. Rideau.')]];
        return {title: i18n('Le mariage de {a} et {b}', {a: T.name(he), b: T.name(she)}), sub: i18n('Saynète en un acte, d’après l’acte de mariage du {date}', {date: when}), cast, lines};
    };
    async function renderPlay(host, T) {
        H().injectCss(); const tr = await T.tree(), fams = tr.families.filter(f => f.my && [f.a, f.b].every(id => H().safe(tr.byId.get(id)))).sort((a, b) => a.my - b.my);
        if (!fams.length) { host.innerHTML = T.empty(i18n('Il faut un mariage daté (entre deux personnes disparues) dans l’arbre.'), {icon: '🎭'}); return; }
        host.innerHTML = `<form class="h-l21-panel h-l21-form h-tr-noprint" data-play-form data-lc-nosubmit><label>${esc(i18n('L’acte'))}<select name="fam">${fams.map(f => `<option value="${f.id}">${esc(`${T.name(tr.byId.get(f.a))} & ${T.name(tr.byId.get(f.b))} (${f.my})`)}</option>`).join('')}</select></label></form><div class="h-l21-panel" data-play></div>`;
        const form = host.querySelector('[data-play-form]'), out = host.querySelector('[data-play]');
        const draw = () => { const s = C.play(T, tr, tr.families.find(x => x.id === Number(form.elements.fam.value)));
            out.innerHTML = `<h3>${esc(s.title)}</h3><p><i>${esc(s.sub)}</i></p><h4>${esc(i18n('Les personnages'))}</h4><ul>${s.cast.map(([n, d]) => `<li><b>${esc(n)}</b>${d ? ` — ${esc(d)}` : ''}</li>`).join('')}</ul><h4>${esc(i18n('La scène'))}</h4>${s.lines.map(([who, t]) => who ? `<p data-line><b>${esc(who.toUpperCase())}</b> — ${esc(t)}</p>` : `<p data-line><i>(${esc(t)})</i></p>`).join('')}
                <p class="h-l21-note">${esc(i18n('Les noms, les âges, les métiers, la date et le lieu viennent des fiches ; les paroles sont imaginées, à la manière des actes de l’époque.'))} ${H().src('https://fr.wikipedia.org/wiki/Mariage_civil', i18n('Le mariage civil (Wikipédia)'))}</p>`; };
        form.addEventListener('change', draw); draw();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Saynète'), out)}});
    }
    F.push({key: 'saynete', group: 'jouer', icon: '🎭', title: 'La saynète d’après un vrai acte', desc: 'Un mariage de l’arbre rejoué en famille : le maire, les mariés, les parents, les témoins, avec les vrais noms, âges, métiers, date et lieu de l’acte.', render: renderPlay});

    /* ═════════ 🎯 Le bingo de la cousinade ═════════ */
    const GENERIC = ['…est né(e) le même mois que toi', '…porte des lunettes', '…sait chanter une chanson ancienne', '…a déjà fait du pain', '…a le même prénom qu’un ancêtre', '…a vécu à l’étranger', '…joue d’un instrument', '…connaît un mot de patois', '…a déjà trait une vache', '…est l’aîné(e) de sa fratrie', '…a planté un arbre', '…sait faire une recette de mamie', '…a une photo de famille dans son portefeuille', '…sait siffler avec deux doigts', '…a déjà dormi sous une tente', '…connaît le nom de jeune fille de sa grand-mère'];
    C.bingoPrompts = (T, tr) => { const out = GENERIC.map(t => i18n(t)); tr.people.filter(H().play).forEach(p => { if (p.occ) out.push(i18n('…sait quel était le métier de {name}', {name: T.name(p)})); const bp = T.place(tr, p.bplace); if (bp) out.push(i18n('…sait où est né(e) {name}', {name: T.name(p)})); }); [...new Set(tr.people.filter(H().play).map(p => T.place(tr, p.bplace)).filter(Boolean))].forEach(pl => out.push(i18n('…est déjà allé(e) à {place}', {place: pl}))); return [...new Set(out)]; };
    C.bingoCard = (prompts, seed) => { const R = ext.tresors.T.rng(seed), l = prompts.slice().sort(() => R() - 0.5).slice(0, 24); l.splice(12, 0, i18n('★ Case libre')); return l; };
    async function renderBingo(host, T) {
        const tr = await T.tree(), prompts = C.bingoPrompts(T, tr);
        H().creation(host, T, {controls: `<label>${esc(i18n('Combien de cartes'))}<input type="number" name="n" min="1" max="60" value="6" style="width:80px"></label><label>${esc(i18n('Le titre'))}<input name="title" maxlength="40" value="${esc(i18n('Trouve quelqu’un qui…'))}"></label>`,
            intro: `<p class="h-l21-note">${esc(i18n('Chacun sa carte, toutes différentes : trouve un cousin qui correspond à une case et fais-lui signer. Une ligne complète : bingo !'))}</p>`,
            draw: form => {
                const n = Math.max(1, Math.min(60, Number(form.elements.n.value) || 6)), cards = Array.from({length: n}, (_, i) => C.bingoCard(prompts, 1000 + i)), pages = [];
                const one = (c, y) => `<text x="105" y="${y + 8}" text-anchor="middle" font-size="7" font-weight="800">${H().x(form.elements.title.value)}</text>${c.map((t, k) => { const x = 18 + (k % 5) * 35, yy = y + 13 + Math.floor(k / 5) * 25; return `<rect x="${x}" y="${yy}" width="35" height="25" fill="${k === 12 ? '#fff2b3' : '#fff'}" stroke="#111" stroke-width="0.5"/>${H().lines(x + 17.5, yy + 6, H().wrap(t, 17).slice(0, 4), 2.6, 1.25, 'text-anchor="middle"')}`; }).join('')}`;
                for (let i = 0; i < n; i += 2) pages.push(H().a4(one(cards[i], 6) + (cards[i + 1] ? one(cards[i + 1], 150) : '')));
                return {pages, title: form.elements.title.value, name: 'bingo-cousinade', cards};
            }});
    }
    F.push({key: 'bingo-cousinade', group: 'jouer', icon: '🎯', title: 'Le bingo de la cousinade', desc: '« Trouve quelqu’un qui… » : des cartes toutes différentes, avec des cases tirées de l’arbre (métiers, villages des ancêtres), pour faire connaissance.', render: renderBingo});

    /* ═════════ 🔮 Quel ancêtre es-tu ? ═════════ */
    const JOBS = {terre: /labour|cultiv|agricul|vigner|fermi|berger|jardin|meunier|paysan|journalier/i, artisan: /menuis|sabot|forger|coutur|tisser|tisser|boulang|mécan|maçon|charpent|cordonn|tailleur|repass|chapel/i, commerce: /march|commer|négoc|auberg|épic|cafet|boutiq/i, savoir: /institut|notaire|pharmac|ingén|médec|professeur|secrét|employ|cheminot|facteur/i};
    const QUIZ = [['Ton travail rêvé ?', [['terre', 'Dehors, avec les bêtes et les champs'], ['artisan', 'Fabriquer quelque chose de mes mains'], ['commerce', 'Vendre, discuter, rencontrer du monde'], ['savoir', 'Apprendre, compter, écrire']]],
        ['Les voyages ?', [['far', 'Partir loin, voir du pays'], ['home', 'Rester près des miens']]], ['Une grande famille ?', [['big', 'Oui, une tablée de cousins !'], ['small', 'Un petit cercle, c’est mieux']]], ['Ton secret pour vivre vieux ?', [['long', 'Le calme et la soupe'], ['short', 'Vivre à cent à l’heure']]]];
    C.match = (T, tr, ans) => {
        const pl = id => tr.places[id];
        return tr.people.filter(H().play).map(p => { let s = 0; const why = [];
            const job = Object.keys(JOBS).find(k => JOBS[k].test(p.occ || '')); if (job && job === ans[0]) { s += 3; why.push(i18n('le même goût pour le travail ({job})', {job: p.occ})); }
            const a = pl(p.bplace), b = pl(p.dplace), far = a && b && a.lat != null && b.lat != null && (Math.abs(a.lat - b.lat) + Math.abs(a.lng - b.lng)) > 0.8; if ((ans[1] === 'far') === !!far) { s += 2; why.push(far ? i18n('parti(e) loin de son village') : i18n('resté(e) au pays')); }
            const kids = new Set(tr.kids.get(p.id) || []).size; if ((ans[2] === 'big') === (kids >= 3)) { s += 1; why.push(i18n('{n} enfant(s)', {n: String(kids)})); }
            const age = p.by && p.dy ? p.dy - p.by : null; if (age != null && (ans[3] === 'long') === (age >= 70)) { s += 1; why.push(i18n('{n} ans de vie', {n: String(age)})); }
            return {p, s, why}; }).sort((x, y) => y.s - x.s || (x.p.by || 0) - (y.p.by || 0))[0] || null;
    };
    async function renderQuiz(host, T) {
        H().injectCss(); const tr = await T.tree();
        host.innerHTML = `<form class="h-l21-panel" data-quiz data-lc-nosubmit>${QUIZ.map(([q, opts], i) => `<fieldset style="border:0;padding:0;margin:0 0 10px"><legend><b>${esc(i18n(q))}</b></legend>${H().seg('q' + i, opts.map(([k, l]) => [k, i18n(l)]), opts[0][0])}</fieldset>`).join('')}</form><div data-quiz-out></div>`;
        const form = host.querySelector('[data-quiz]'), out = host.querySelector('[data-quiz-out]');
        const draw = () => { const ans = QUIZ.map((_, i) => H().segVal(form, 'q' + i)), m = C.match(T, tr, ans);
            out.innerHTML = m ? `<article class="h-l21-card" data-quiz-res style="display:flex;gap:14px;flex-wrap:wrap;align-items:center">${window.LCNDA_UI?.avatar ? window.LCNDA_UI.avatar({id: m.p.id, first_name: m.p.first, last_name: m.p.last, gender: m.p.gender, photo: T.portraitUrl(m.p), name: m.p.name}, 96, {noSosa: true}) : ''}<div style="min-width:0"><p>${esc(i18n('Tu es…'))}</p><p class="h-l21-big">${esc(T.name(m.p))}</p><p>${esc(T.life(m.p))}${m.p.occ ? ` · ${esc(m.p.occ)}` : ''}</p><p>${esc(i18n('Comme toi : {list}.', {list: T.and(m.why) || '…'}))}</p><button type="button" class="h-tr-link h-tr-noprint" data-quiz-open="${m.p.id}">↗ ${esc(i18n('La fiche de {name}', {name: T.name(m.p)}))}</button></div></article>` : T.empty(i18n('Il faut des ancêtres disparus dans l’arbre.'), {icon: '🔮'}); };
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
        out.addEventListener('click', e => { const b = e.target.closest('[data-quiz-open]'); if (b) T.openPerson(Number(b.dataset.quizOpen)); });
        draw(); T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Quel ancêtre es-tu ?'), out)}});
    }
    F.push({key: 'quiz-ancetre', group: 'jouer', icon: '🔮', title: 'Quel ancêtre es-tu ?', desc: 'Quatre questions sur tes goûts, et l’app trouve l’ancêtre qui te ressemble le plus d’après les vraies fiches : métier, voyages, famille, longévité.', render: renderQuiz});

    /* ═════════ 🎯 Les défis de la semaine ═════════ */
    C.week = (d = new Date()) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return `${t.getUTCFullYear()}-S${String(Math.ceil(((t - y0) / 86400000 + 1) / 7)).padStart(2, '0')}`; };
    C.challenges = (T, tr, week) => {
        const all = [], L = H().lineage(T, tr, 8).map(x => x.p);
        L.forEach(p => { if (!p.bd) all.push({k: 'bd' + p.id, t: i18n('Trouve la date exacte de naissance de {name}.', {name: T.name(p)}), pid: p.id}); if (!p.bplace) all.push({k: 'bp' + p.id, t: i18n('Trouve où est né(e) {name}.', {name: T.name(p)}), pid: p.id}); if (!p.portrait) all.push({k: 'ph' + p.id, t: i18n('Cherche une photo de {name} dans les albums de la famille.', {name: T.name(p)}), pid: p.id}); if (!p.occ) all.push({k: 'oc' + p.id, t: i18n('Quel était le métier de {name} ?', {name: T.name(p)}), pid: p.id}); });
        [i18n('Appelle un aîné de la famille et demande-lui son plus vieux souvenir.'), i18n('Écris une recette de famille avant qu’elle se perde.'), i18n('Range dix photos de famille avec leur date et les noms.'), i18n('Note une expression que disait un grand-parent.')].forEach((t, i) => all.push({k: 'g' + i, t}));
        const R = ext.tresors.T.rng(Number(week.replace(/\D/g, '')) || 1); return all.sort(() => R() - 0.5).slice(0, 3);
    };
    async function renderChallenges(host, T) {
        H().injectCss(); const tr = await T.tree(), wk = C.week();
        const draw = async () => {
            const done = new Set((await T.items('challenge').catch(() => [])).filter(x => x.data?.week === wk).map(x => x.data?.key)), list = C.challenges(T, tr, wk);
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Trois petits défis par semaine, tirés de ce qui manque dans l’arbre. Nouveaux défis chaque lundi.'))} <b>${esc(wk)}</b></p><ul class="h-l21-list" data-ch-list>${list.map(c => `<li data-ch="${esc(c.k)}">${done.has(c.k) ? '✅' : '⬜'} ${esc(c.t)} <span class="h-l21-acts">${c.pid ? `<button type="button" class="h-tr-link" data-ch-open="${c.pid}">↗ ${esc(i18n('La fiche'))}</button>` : ''}${ro() || done.has(c.k) ? '' : `<button type="button" class="button small" data-ch-done="${esc(c.k)}">${esc(i18n('✓ Fait !'))}</button>`}</span></li>`).join('')}</ul>`;
        };
        host.addEventListener('click', async e => { const o = e.target.closest('[data-ch-open]'); if (o) { T.openPerson(Number(o.dataset.chOpen)); return; }
            const d = e.target.closest('[data-ch-done]'); if (d && !ro()) { await T.save({kind: 'challenge', title: d.closest('li').textContent.trim().slice(2, 200), data: {week: wk, key: d.dataset.chDone}}); T.toast(i18n('Bravo !'), 'success'); draw(); } });
        await draw(); T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les défis de la semaine'), host)}});
    }
    F.push({key: 'defis-semaine', group: 'decouvrir', icon: '🏅', title: 'Les défis de la semaine', desc: 'Trois petits défis chaque semaine, tirés de ce qui manque dans l’arbre : une date à trouver, une photo à chercher, un aîné à appeler.', render: renderChallenges});

    /* ═════════ 🧊 Le médaillon ou l'arbre en 3D (STL) ═════════ */
    const FONT = {A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
        J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
        S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17], Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31]};
    /** un petit fabricant de STL : des triangles (sens direct vu de l'extérieur) → texte « solid … endsolid » */
    C.mesh = () => { const tris = [];
        const tri = (a, b, c) => tris.push([a, b, c]);
        const prism = (poly, z0, z1) => { const n = poly.length; for (let i = 1; i < n - 1; i++) { tri([...poly[0], z1], [...poly[i], z1], [...poly[i + 1], z1]); tri([...poly[0], z0], [...poly[i + 1], z0], [...poly[i], z0]); }
            for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; tri([...a, z0], [...b, z0], [...b, z1]); tri([...a, z0], [...b, z1], [...a, z1]); } };
        const box = (x0, y0, x1, y1, z0, z1) => prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1);
        const disc = (cx, cy, r, z0, z1, n = 64) => prism(Array.from({length: n}, (_, i) => [cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)]), z0, z1);
        const ring = (cx, cy, r0, r1, z0, z1, n = 48) => { for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, b = 2 * Math.PI * (i + 1) / n, P = (r, t) => [cx + r * Math.cos(t), cy + r * Math.sin(t)]; prism([P(r0, a), P(r1, a), P(r1, b), P(r0, b)], z0, z1); } };
        const bar = (x1, y1, x2, y2, w, z0, z1) => { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w / 2, ny = dx / L * w / 2; prism([[x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x2 - nx, y2 - ny], [x2 + nx, y2 + ny]], z0, z1); };
        const text = (s, cx, cy, h, z0, z1) => { const px = h / 7, w = s.length * 6 * px - px, x0 = cx - w / 2; [...s].forEach((ch, k) => { const g = FONT[ch]; if (!g) return; g.forEach((bits, r) => { let c = 0; while (c < 5) { if (bits & (16 >> c)) { let e = c; while (e + 1 < 5 && bits & (16 >> (e + 1))) e++; box(x0 + (k * 6 + c) * px, cy + h / 2 - (r + 1) * px, x0 + (k * 6 + e + 1) * px, cy + h / 2 - r * px, z0, z1); c = e + 1; } else c++; } }); }); };
        const stl = name => { const f = v => (Math.round(v * 1000) / 1000).toString(); let o = `solid ${name}\n`;
            tris.forEach(([a, b, c]) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
                o += ` facet normal ${f(n[0] / l)} ${f(n[1] / l)} ${f(n[2] / l)}\n  outer loop\n${[a, b, c].map(p => `   vertex ${f(p[0])} ${f(p[1])} ${f(p[2])}\n`).join('')}  endloop\n endfacet\n`; });
            return o + `endsolid ${name}\n`; };
        return {tris, prism, box, disc, ring, bar, text, stl}; };
    /** le modèle : {stl, svg (vu de dessus), triangles} */
    C.model3d = (T, tr, {kind = 'medal', d = 50, ini = 'F', gens = 3} = {}) => {
        const M = C.mesh(), r = d / 2, base = 3, relief = 1.6, svg = [`<circle cx="0" cy="0" r="${r}" fill="#ddd" stroke="#111" stroke-width="0.6"/>`];
        M.disc(0, 0, r, 0, base); M.ring(0, r + 3.5, 2, 4, 0, base); svg.push(`<circle cx="0" cy="${-(r + 3.5)}" r="4" fill="none" stroke="#111" stroke-width="2"/>`);
        M.ring(0, 0, r - 2.2, r - 0.6, base, base + relief); svg.push(`<circle cx="0" cy="0" r="${r - 1.4}" fill="none" stroke="#555" stroke-width="1.6"/>`);
        if (kind === 'medal') { const t = H().up(ini).slice(0, 3) || 'F', h = Math.min(r * 0.8, (2 * r * 0.75) / (t.length * 6 / 7)); M.text(t, 0, 0, h, base, base + relief); svg.push(`<text x="0" y="${H().r(h * 0.36)}" text-anchor="middle" font-size="${H().r(h)}" font-family="monospace" font-weight="900">${H().x(t)}</text>`); }
        else { const st = T.start(tr); M.bar(0, -r * 0.75, 0, -r * 0.2, 3.2, base, base + relief); svg.push(`<line x1="0" y1="${H().r(r * 0.75)}" x2="0" y2="${H().r(r * 0.2)}" stroke="#111" stroke-width="3.2"/>`);
            let row = [{p: st, x: 0, y: -r * 0.2}]; for (let g = 1; g <= gens; g++) { const n = 2 ** g, y = -r * 0.2 + (g * r * 0.85) / gens, nx = [];
                row.forEach((c, i) => [0, 1].forEach(k => { const j = i * 2 + k, x = -r * 0.8 + (r * 1.6 * (j + 0.5)) / n, yy = Math.min(y, Math.sqrt(Math.max(0, (r - 6) ** 2 - x * x))); const p = c.p ? tr.byId.get(k ? c.p.mother : c.p.father) : null;
                    M.bar(c.x, c.y, x, yy, Math.max(1, 2.6 - g * 0.4), base, base + relief); svg.push(`<line x1="${H().r(c.x)}" y1="${H().r(-c.y)}" x2="${H().r(x)}" y2="${H().r(-yy)}" stroke="#111" stroke-width="${H().r(Math.max(1, 2.6 - g * 0.4))}"/>`);
                    if (p) { M.disc(x, yy, Math.max(1.2, 3 - g * 0.4), base, base + relief * 1.3, 20); svg.push(`<circle cx="${H().r(x)}" cy="${H().r(-yy)}" r="${H().r(Math.max(1.2, 3 - g * 0.4))}" fill="#111"/>`); } nx.push({p, x, y: yy}); })); row = nx; } }
        return {stl: M.stl('lcnda_famille'), tris: M.tris.length, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-r - 8} ${-r - 12} ${2 * r + 16} ${2 * r + 20}" data-3d-top style="max-height:360px">${svg.join('')}</svg>`};
    };
    async function renderSTL(host, T) {
        H().injectCss(); const tr = await T.tree(), last = H().surname(T, tr);
        host.innerHTML = `<form class="h-l21-panel h-l21-form" data-3d-form data-lc-nosubmit><div><span class="pk-lab">${esc(i18n('Le modèle'))}</span>${H().seg('kind', [['medal', i18n('🔘 Médaillon aux initiales')], ['tree', i18n('🌳 Arbre des ancêtres en relief')]], 'medal')}</div>
            <label>${esc(i18n('Initiales'))}<input name="ini" maxlength="3" value="${esc((last[0] || 'F'))}" style="width:70px"></label><label>${esc(i18n('Diamètre (mm)'))}<input type="number" name="d" min="30" max="120" value="50" style="width:80px"></label><label>${esc(i18n('Générations (arbre)'))}<select name="g">${[2, 3, 4].map(n => `<option ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select></label></form>
            <div class="h-l21-out"><div class="h-l21-sheet" data-3d-prev></div><div class="h-l21-panel"><p data-3d-info></p><p class="h-l21-note">${esc(i18n('Le fichier STL est calculé ici, sur cet ordinateur : une base de 3 mm, un relief de 1,6 mm et un anneau pour l’accrocher. À ouvrir dans le logiciel de l’imprimante 3D (Cura, PrusaSlicer…).'))}</p></div></div>`;
        const form = host.querySelector('[data-3d-form]'); let cur = null;
        const draw = () => { const e = form.elements; cur = C.model3d(T, tr, {kind: H().segVal(form, 'kind'), d: Math.max(30, Math.min(120, Number(e.d.value) || 50)), ini: e.ini.value, gens: Number(e.g.value) || 3}); host.querySelector('[data-3d-prev]').innerHTML = cur.svg; host.querySelector('[data-3d-info]').textContent = i18n('{n} triangles · {kb} Ko', {n: String(cur.tris), kb: String(Math.round(cur.stl.length / 1024))}); };
        form.addEventListener('change', draw); form.addEventListener('input', draw); form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
        draw();
        T.actions(host, {primary: {label: i18n('⤓ Le fichier STL'), attrs: 'data-3d-stl', run: () => T.download(`${H().slug(last || 'famille')}-3d.stl`, new Blob([cur.stl], {type: 'model/stl'}))}});
    }
    F.push({key: 'medaillon-3d', group: 'creer', icon: '🧊', title: 'Le médaillon ou l’arbre en 3D', desc: 'Un médaillon aux initiales de la famille, ou l’arbre des ancêtres en relief, en fichier STL calculé sur l’ordinateur, pour une imprimante 3D.', render: renderSTL});

    /* ═════════ 🪧 La plaque « Ici vécut… » ═════════ */
    async function renderPlaque(host, T) {
        const tr = await T.tree(), list = tr.people.filter(H().safe);
        if (!list.length) { H().injectCss(); host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🪧'}); return; }
        const placesOf = p => [...new Set([...(tr.evBy.get('p' + p.id) || []).filter(e => e.tag === 'RESI' && e.place).map(e => e.place), p.dplace, p.bplace].filter(Boolean))];
        const def = list.find(p => placesOf(p).length) || list[0];
        H().creation(host, T, {controls: `<label>${esc(i18n('Qui'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label><label>${esc(i18n('Où'))}<select name="place"></select></label><div><span class="pk-lab">${esc(i18n('Le style'))}</span>${H().seg('style', [['email', i18n('Émail bleu')], ['pierre', i18n('Pierre gravée')], ['laiton', i18n('Laiton')]], 'email')}</div><label>${esc(i18n('Une ligne en plus'))}<input name="extra" maxlength="60"></label>`,
            intro: `<p class="h-l21-note">${esc(i18n('Une plaque souvenir pour la maison de famille (pas une plaque officielle) : à imprimer, encadrer, ou faire graver.'))}</p>`,
            draw: form => {
                const e = form.elements, p = tr.byId.get(Number(e.who.value)) || def, opts = placesOf(p);
                if (e.place.dataset.for !== String(p.id)) { e.place.innerHTML = opts.map(id => `<option value="${id}">${esc(T.place(tr, id))}</option>`).join('') || `<option value="">—</option>`; e.place.dataset.for = String(p.id); }
                const st = H().segVal(form, 'style'), [bg, ink, bd] = st === 'pierre' ? ['#c9c6bd', '#3a3a3a', '#8a877e'] : st === 'laiton' ? ['#c9a54a', '#3b2a05', '#7a5d14'] : ['#1f4f8a', '#ffffff', '#ffffff'], pl = T.place(tr, Number(e.place.value));
                const s = `<rect x="20" y="70" width="170" height="110" fill="${bg}" stroke="#111" stroke-width="1"/><rect x="26" y="76" width="158" height="98" fill="none" stroke="${bd}" stroke-width="1.6"/><text x="105" y="98" text-anchor="middle" font-size="9" fill="${ink}" font-style="italic">${H().x(i18n('Ici vécut'))}</text><text x="105" y="118" text-anchor="middle" font-size="${T.name(p).length > 24 ? 9 : 12}" font-weight="800" fill="${ink}">${H().x(T.name(p).toUpperCase())}</text><text x="105" y="132" text-anchor="middle" font-size="7" fill="${ink}">${H().x(T.life(p))}</text>${p.occ ? `<text x="105" y="144" text-anchor="middle" font-size="6" fill="${ink}">${H().x(p.occ)}</text>` : ''}<text x="105" y="160" text-anchor="middle" font-size="5" fill="${ink}">${H().x([pl, e.extra.value].filter(Boolean).join(' · '))}</text><text x="105" y="200" text-anchor="middle" font-size="3.2" fill="#777">${H().x(i18n('Plaque souvenir de la famille'))}</text>`;
                return {pages: [H().a4(s)], title: i18n('Ici vécut {name}', {name: T.name(p)}), name: `ici-vecut-${p.last || ''}`};
            }});
    }
    F.push({key: 'plaque-ici-vecut', group: 'creer', icon: '🪧', title: 'La plaque « Ici vécut… »', desc: 'Une plaque souvenir pour la maison où un ancêtre a vécu : son nom, ses dates, son métier, en émail bleu, pierre gravée ou laiton.', render: renderPlaque});

    /* ═════════ 🎄 Le calendrier de l'Avent de la famille ═════════ */
    const AV_KEY = 'lcnda-tresors-avent-ouvertes'; // les cases ouvertes, sur cet ordinateur (confort de chacun)
    C.adventDays = (T, tr) => { const L = H().lineage(T, tr, 10).map(x => x.p), pool = tr.people.filter(H().safe), list = [...L, ...pool.filter(p => !L.includes(p))], R = ext.tresors.T.rng(2412), days = [];
        for (let d = 1; d <= 24; d++) { const p = list[(d - 1) % Math.max(1, list.length)]; if (!p) { days.push({d, text: i18n('Raconte un souvenir de famille à quelqu’un aujourd’hui.')}); continue; } const s = T.story(tr, p); days.push({d, p, text: s.length ? s[Math.floor(R() * s.length)] : T.name(p)}); }
        return days; };
    async function renderAdvent(host, T) {
        H().injectCss(); const tr = await T.tree(), days = C.adventDays(T, tr), now = new Date(), dec = now.getMonth() === 11;
        let opened = []; try { opened = JSON.parse(localStorage.getItem(AV_KEY) || '[]'); } catch (_) { opened = []; }
        const canOpen = d => !dec || d <= now.getDate() || host.querySelector('[name=free]')?.checked;
        const draw = () => { host.innerHTML = `<p class="h-l21-note">${esc(dec ? i18n('Une case par jour jusqu’à Noël : un morceau de l’histoire de la famille.') : i18n('Ce n’est pas décembre : toutes les cases s’ouvrent.'))} <label class="checkbox-line"><input type="checkbox" name="free" ${host.dataset.free ? 'checked' : ''}> ${esc(i18n('Tout ouvrir (pour préparer)'))}</label></p>
            <div class="h-l21-grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr))" data-av>${days.map(x => { const o = opened.includes(x.d); return `<button type="button" class="h-l21-card" data-av-d="${x.d}" style="min-height:110px;text-align:left;cursor:pointer;font:inherit;color:inherit" ${!o && !canOpen(x.d) ? 'aria-disabled="true"' : ''}><b style="font-size:26px">${x.d}</b>${o ? `<br><small>${x.p ? `${esc(T.name(x.p))} — ` : ''}${esc(x.text)}</small>` : ''}</button>`; }).join('')}</div>`; };
        host.addEventListener('change', e => { if (e.target.name === 'free') { host.dataset.free = e.target.checked ? '1' : ''; draw(); } });
        host.addEventListener('click', e => { const b = e.target.closest('[data-av-d]'); if (!b) return; const d = Number(b.dataset.avD); if (!canOpen(d)) { T.toast(i18n('Patience : cette case s’ouvre le {n} décembre.', {n: String(d)})); return; } if (!opened.includes(d)) { opened.push(d); try { localStorage.setItem(AV_KEY, JSON.stringify(opened)); } catch (_) {} } draw(); });
        draw();
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les 24 cases à découper (recto : le numéro, verso : l’histoire)'), run: () => {
            const cell = (x, k, inner) => `<rect x="${12 + (k % 4) * 47}" y="${12 + Math.floor(k / 4) * 45}" width="45" height="43" fill="#fff" stroke="#111" stroke-width="0.4"/>${inner(12 + (k % 4) * 47, 12 + Math.floor(k / 4) * 45)}`;
            const front = H().a4(days.map((x, k) => cell(x, k, (a, b) => `<text x="${a + 22.5}" y="${b + 28}" text-anchor="middle" font-size="18" font-weight="800" fill="#9b1c1c">${x.d}</text>`)).join(''));
            const back = H().a4(days.map((x, k) => { const m = 4 * Math.floor(k / 4) + (3 - k % 4); return cell(x, m, (a, b) => H().lines(a + 2, b + 6, H().wrap(`${x.d}. ${x.p ? T.name(x.p) + ' — ' : ''}${x.text}`, 26).slice(0, 9), 2.6, 1.3)); }).join(''));
            H().print(i18n('Le calendrier de l’Avent de la famille'), [front, back]); }}});
    }
    F.push({key: 'calendrier-avent', group: 'jouer', icon: '🎄', title: 'Le calendrier de l’Avent de la famille', desc: '24 cases à ouvrir jusqu’à Noël, chacune avec un morceau de l’histoire de la famille ; et les 24 cartes à imprimer et cacher.', render: renderAdvent});

    /* ═════════ 🖍️ Le coloriage d'une photo ═════════ */
    /** une photo → un dessin au trait (gris, flou léger, contours de Sobel, seuil) ; noir sur blanc */
    C.lineArt = (img, {thr = 60, w = 1200, thick = 1} = {}) => {
        const k = Math.min(1, w / img.width), W = Math.max(1, Math.round(img.width * k)), Hh = Math.max(1, Math.round(img.height * k)), cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
        const x = cv.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0, W, Hh); const d = x.getImageData(0, 0, W, Hh), g = new Float32Array(W * Hh), b = new Float32Array(W * Hh);
        for (let i = 0; i < W * Hh; i++) g[i] = 0.299 * d.data[i * 4] + 0.587 * d.data[i * 4 + 1] + 0.114 * d.data[i * 4 + 2];
        for (let yy = 1; yy < Hh - 1; yy++) for (let xx = 1; xx < W - 1; xx++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += g[(yy + j) * W + xx + i]; b[yy * W + xx] = s / 9; }
        const out = x.createImageData(W, Hh); out.data.fill(255);
        for (let yy = 1; yy < Hh - 1; yy++) for (let xx = 1; xx < W - 1; xx++) { const p = (j, i) => b[(yy + j) * W + xx + i], gx = -p(-1, -1) - 2 * p(0, -1) - p(1, -1) + p(-1, 1) + 2 * p(0, 1) + p(1, 1), gy = -p(-1, -1) - 2 * p(-1, 0) - p(-1, 1) + p(1, -1) + 2 * p(1, 0) + p(1, 1);
            if (Math.hypot(gx, gy) > thr) for (let j = 0; j < thick; j++) for (let i = 0; i < thick; i++) { const o = ((Math.min(Hh - 1, yy + j)) * W + Math.min(W - 1, xx + i)) * 4; out.data[o] = out.data[o + 1] = out.data[o + 2] = 0; } }
        x.putImageData(out, 0, 0); return cv;
    };
    async function renderColoring(host, T) {
        H().injectCss(); const tr = await T.tree(), photos = [...tr.people.filter(p => H().safe(p) && p.portrait).map(p => ({src: T.portraitUrl(p), title: T.name(p)})), ...(await C.oldPhotos(T, tr)).map(p => ({src: p.src, title: p.title}))];
        const uniq = [...new Map(photos.map(p => [p.src, p])).values()];
        host.innerHTML = `<form class="h-l21-panel h-l21-form" data-col-form data-lc-nosubmit><label>${esc(i18n('La photo'))}<select name="src">${uniq.map((p, i) => `<option value="${i}">${esc(p.title)}</option>`).join('')}<option value="file">${esc(i18n('— une photo de l’ordinateur —'))}</option></select></label><input type="file" accept="image/*" data-col-file hidden>
            <label>${esc(i18n('Plus ou moins de traits'))}<input type="range" name="thr" min="15" max="200" value="60"></label><label>${esc(i18n('Épaisseur'))}<select name="th"><option value="1">${esc(i18n('Fine'))}</option><option value="2" selected>${esc(i18n('Moyenne', {ctx: 'medium'}))}</option><option value="3">${esc(i18n('Épaisse'))}</option></select></label>${ext.L31?.paintByNumber ? `<div><span class="pk-lab">${esc(i18n('Le dessin'))}</span>${H().seg('mode', [['trait', i18n('Au trait')], ['magique', i18n('Coloriage magique (numéros)')]], 'trait')}</div><label data-col-pbn hidden>${esc(i18n('Couleurs'))}<select name="k"><option value="5">5</option><option value="8" selected>8</option><option value="12">12</option></select></label><label data-col-pbn hidden>${esc(i18n('Les zones'))}<select name="big"><option value="1" selected>${esc(i18n('Grosses zones (petits)'))}</option><option value="0">${esc(i18n('Petites zones (grands)'))}</option></select></label>` : ''}</form>
            <div class="h-l21-out"><div class="h-l21-sheet" data-col-out></div></div><p class="h-l21-note">${esc(i18n('Les contours sont calculés dans le navigateur : la photo ne quitte pas l’ordinateur.'))}</p>`;
        const form = host.querySelector('[data-col-form]'), out = host.querySelector('[data-col-out]'); let img = null, cv = null;
        let pbn = null; const magic = () => H().segVal(form, 'mode') === 'magique' && !!ext.L31?.paintByNumber;
        const draw = () => { host.querySelectorAll('[data-col-pbn]').forEach(l => { l.hidden = !magic(); }); form.elements.thr.closest('label').hidden = form.elements.th.closest('label').hidden = magic(); pbn = null;
            if (!img) { out.innerHTML = T.empty(i18n('Choisis une photo.'), {icon: '🖍️'}); return; }
            if (magic()) { const Z = ext.L31; pbn = Z.paintByNumber(img, {k: Number(form.elements.k.value) || 8, big: form.elements.big.value === '1'}); cv = pbn.line; cv.dataset.colCanvas = ''; cv.style.cssText = 'width:100%;height:auto;display:block'; out.innerHTML = ''; out.appendChild(cv);
                out.insertAdjacentHTML('beforeend', `<p class="h-l21-note" data-col-legend>${pbn.legend.map(l => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:10px"><span style="width:14px;height:14px;border:1px solid #111;background:rgb(${l.rgb.join(',')})"></span><b>${l.n}</b> ${esc(l.name)}</span>`).join('')}</p>`); return; }
            cv = C.lineArt(img, {thr: Number(form.elements.thr.value), thick: Number(form.elements.th.value)}); cv.dataset.colCanvas = ''; cv.style.cssText = 'width:100%;height:auto;display:block'; out.innerHTML = ''; out.appendChild(cv); };
        const load = async () => { const v = form.elements.src.value; if (v === 'file') { host.querySelector('[data-col-file]').click(); return; } const p = uniq[Number(v)]; img = p ? await loadImg(p.src).catch(() => null) : null; draw(); };
        host.querySelector('[data-col-file]').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; img = await loadImg(URL.createObjectURL(f)).catch(() => null); draw(); });
        form.addEventListener('change', e => { if (e.target.name === 'src') load(); else draw(); });
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(q => q.setAttribute('aria-pressed', String(q === b))); draw(); });
        await load();
        T.actions(host, {exports: [{icon: '🖼', label: i18n('Le coloriage (PNG)'), name: 'coloriage.png', make: () => (cv ? T.canvasPng(cv) : null)}], media: ro() ? null : true,
            layout: () => (pbn ? ext.L31.layout(T, i18n('Coloriage magique'), ext.L31.pbnPages(pbn, i18n('Coloriage magique'))[0], {}) : cv ? T.toLayout(i18n('Coloriage'), cv.toDataURL('image/png'), {w: 190, h: Math.round(190 * cv.height / cv.width)}) : null),
            print: {attrs: 'data-l21-print', run: () => { if (pbn) return H().print(i18n('Coloriage magique'), ext.L31.pbnPages(pbn, i18n('Coloriage magique'))); if (cv) ext.tresorPrint(i18n('Coloriage'), '@page{size:A4;margin:10mm}img{width:100%;height:auto;max-height:270mm;object-fit:contain}', `<img src="${cv.toDataURL('image/png')}" alt="">`); }}});
    }
    F.push({key: 'coloriage-photo', group: 'creer', icon: '🖍️', title: 'Le coloriage d’une photo', desc: 'Un portrait ou une vieille photo de famille transformé en dessin au trait, à imprimer et à colorier. Calculé sur l’ordinateur.', render: renderColoring});

    /* ═════════ 🎙️ Le podcast de famille ═════════ */
    /** des sons (AudioBuffer) mis bout à bout, un petit carillon (généré, pas une musique) et une seconde de silence entre deux → {buffer, chapters} */
    C.assemble = async (buffers, {chime = true, titles = [], rate = 44100} = {}) => {
        const gap = 1, chimeLen = chime ? 1.2 : 0, len = buffers.reduce((s, b) => s + b.duration + gap + chimeLen, chimeLen), ctx = new OfflineAudioContext(1, Math.ceil(len * rate), rate), chapters = [];
        let t = 0; const ding = at => { [880, 1320].forEach((f, k) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, at + k * 0.35); g.gain.linearRampToValueAtTime(0.25, at + k * 0.35 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, at + k * 0.35 + 0.8); o.connect(g).connect(ctx.destination); o.start(at + k * 0.35); o.stop(at + k * 0.35 + 0.85); }); };
        if (chime) { ding(0); t = chimeLen; }
        buffers.forEach((b, i) => { chapters.push({t: Math.round(t * 10) / 10, title: titles[i] || i18n('Chapitre {n}', {n: String(i + 1)})}); const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(t); t += b.duration + gap; if (chime && i < buffers.length - 1) { ding(t); t += chimeLen; } });
        return {buffer: await ctx.startRendering(), chapters};
    };
    /** AudioBuffer → fichier WAV (16 bits) */
    C.wav = buf => { const n = buf.length, ch = buf.numberOfChannels, sr = buf.sampleRate, data = new DataView(new ArrayBuffer(44 + n * ch * 2)), w = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
        w(0, 'RIFF'); data.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true); data.setUint32(24, sr, true); data.setUint32(28, sr * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, n * ch * 2, true);
        let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, buf.getChannelData(c)[i])); data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
        return new Blob([data], {type: 'audio/wav'}); };
    async function renderPodcast(host, T) {
        H().injectCss(); const tr = await T.tree(), {list} = await ext.L21b.voiceSources(T);
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucun entretien enregistré pour l’instant'), {icon: '🎙️', hint: i18n('Enregistre d’abord un entretien guidé (🎙️ L’entretien) : ses réponses deviendront les chapitres du podcast.')}); return; }
        let result = null;
        host.innerHTML = `<form class="h-l21-panel h-l21-form" data-pod-form data-lc-nosubmit><label>${esc(i18n('Le titre de l’épisode'))}<input name="title" maxlength="80" value="${esc(i18n('Les voix de la famille {name}', {name: H().surname(T, tr) || 'LACOMBE'}))}"></label><label class="checkbox-line"><input type="checkbox" name="chime" checked> ${esc(i18n('Un petit carillon entre les chapitres (généré par l’app)'))}</label>
            <fieldset style="border:0;padding:0;margin:0;flex:1 1 100%"><legend class="pk-lab">${esc(i18n('Les chapitres, dans l’ordre du mur des voix'))}</legend>${list.map((x, i) => `<label class="checkbox-line"><input type="checkbox" name="ch" value="${i}" checked> ${esc(x.title)}</label>`).join('')}</fieldset></form>
            <p class="h-l21-note">${esc(i18n('Aucune musique : l’app n’en livre pas sous une licence libre, donc rien n’est ajouté. Tout est assemblé sur l’ordinateur ; l’ordre se règle dans « 🎧 Le mur des voix ».'))}</p><div data-pod-out></div>`;
        const form = host.querySelector('[data-pod-form]'), out = host.querySelector('[data-pod-out]');
        const build = async () => {
            const pick = [...form.querySelectorAll('[name=ch]:checked')].map(i => list[Number(i.value)]); if (!pick.length) return T.fail(form.querySelector('[name=ch]'), i18n('Choisis au moins un chapitre.'));
            out.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Assemblage…')) : '…';
            const AC = new (window.AudioContext || window.webkitAudioContext)(), bufs = [];
            for (const x of pick) { const ab = await fetch(`media/${encodeURIComponent(x.m.filename)}`).then(r => r.arrayBuffer()); bufs.push(await AC.decodeAudioData(ab)); } AC.close?.();
            const r = await C.assemble(bufs, {chime: form.elements.chime.checked, titles: pick.map(x => x.title)}), blob = C.wav(r.buffer), mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
            result = {blob, chapters: r.chapters, dur: r.buffer.duration, title: form.elements.title.value};
            out.innerHTML = `<div class="h-l21-panel" data-pod-ready><h3>🎙️ ${esc(result.title)}</h3><audio controls src="${URL.createObjectURL(blob)}" style="width:100%"></audio><ol>${r.chapters.map(c => `<li><b>${mm(c.t)}</b> ${esc(c.title)}</li>`).join('')}</ol><small>${esc(i18n('Durée : {d}', {d: mm(r.buffer.duration)}))}</small></div>`;
        };
        T.actions(host, {primary: {label: i18n('🎛 Assembler l’épisode'), attrs: 'data-pod-build', run: build},
            exports: [{icon: '🔊', label: i18n('L’épisode (WAV)'), name: () => `${H().slug(result?.title || 'podcast')}.wav`, make: () => result?.blob || null, media: false},
                {icon: '📑', label: i18n('Les chapitres (texte)'), name: () => `${H().slug(result?.title || 'podcast')}-chapitres.txt`, make: () => (result ? result.chapters.map(c => `${new Date(c.t * 1000).toISOString().slice(11, 19)} ${c.title}`).join('\n') : null), media: false}],
            media: ro() ? null : {title: () => result?.title || i18n('Podcast'), kind: 'audio', make: () => (result ? {blob: result.blob, name: 'podcast.wav'} : null)}});
    }
    F.push({key: 'podcast-famille', group: 'memoire', icon: '🎙️', title: 'Le podcast de famille', desc: 'Les entretiens enregistrés mis bout à bout en un épisode, avec ses chapitres : un fichier son à écouter en voiture ou à envoyer aux cousins. Fait sur l’ordinateur.', render: renderPodcast});

    /* ═════════ 📅 Devine l'année (mode « photos » de La bonne date) ═════════ */
    async function renderGuessYear(host, T) {
        H().injectCss(); const J = await loadGames(), L = window.LCNDA_JEUX_LOGIQUE;
        if (!J || !L) { host.innerHTML = T.empty(i18n('Les jeux de la famille ne sont pas disponibles ici.'), {icon: '⛔'}); return; }
        const {data, people} = await J.peopleFor({scope: {kind: 'all'}}), ev = L.timelineEvents(data, people, {kinds: ['photo']});
        host.innerHTML = ev.length >= 5 ? `<p class="h-l21-note">${esc(i18n('« La bonne date » avec les photos de famille datées : range chaque photo à sa place sur la frise, de la plus ancienne à la plus récente. L’année est cachée jusqu’à ce qu’on la pose.'))}</p><div class="h-l21-grid" data-gy-photos>${ev.slice(0, 12).map(e => `<figure class="h-l21-card" style="margin:0"><img src="${esc(e.img)}" alt="" style="width:100%;height:120px;object-fit:cover" loading="lazy"><figcaption>${esc(e.text)} · <b>?</b></figcaption></figure>`).join('')}</div>`
            : T.empty(i18n('Il faut au moins cinq photos datées (où ne paraissent que des personnes disparues) pour jouer.'), {icon: '📅', hint: i18n('Note la date des photos dans les médias, et qui est dessus.')});
        T.actions(host, {primary: ev.length >= 5 ? {label: i18n('▶ Jouer à « Devine l’année »'), attrs: 'data-gy-play', run: () => window.LCNDA_PARTS?.openFamilyGame?.('timeline', {kinds: ['photo'], gap: '0', cards: Math.max(6, Math.min(12, ev.length - 1)), lives: 3, scope: {kind: 'all'}})} : null});
    }
    F.push({key: 'devine-annee', group: 'jouer', icon: '📅', title: 'Devine l’année', desc: 'Les photos de famille datées, à ranger dans l’ordre sur une frise : le mode « photos » du jeu « La bonne date ».', render: renderGuessYear});

    /* ═════════ 🧳 Le voyage d'un objet ═════════ */
    C.trip = (T, tr, o) => {
        const who = (p, txt) => { if (p) { const q = tr.byId.get(Number(p.id)); if (!q || q.priv) return {name: i18n('une personne de la famille'), q: null}; return {name: H().safe(q) ? T.name(q) : q.first || i18n('une personne de la famille'), q}; } return {name: txt || '?', q: null}; };
        const home = q => { if (!q) return null; const e = (tr.evBy.get('p' + q.id) || []).filter(x => x.place && tr.places[x.place]?.lat != null).sort((a, b) => (b.y || 0) - (a.y || 0))[0]; return e ? tr.places[e.place] : null; };
        const steps = []; (o.transfers || []).forEach((t, i) => { if (!i) { const f = who(t.from_person, t.from_text); steps.push({...f, when: o.origin_text || '', how: i18n('le premier propriétaire connu')}); } const to = who(t.to_person, t.to_text); steps.push({...to, when: t.date_text || (t.year ? String(t.year) : ''), how: i18n('l’a reçu')}); });
        const h = who(o.holder_person, o.holder_text); if (h.name && h.name !== '?' && (!steps.length || steps.at(-1).name !== h.name)) steps.push({...h, when: i18n('aujourd’hui'), how: o.location_text || ''});
        return steps.map(s => ({...s, place: home(s.q)}));
    };
    async function renderObjectTrip(host, T, preset = null) {
        H().injectCss(); const tr = await T.tree(), objs = await T.api('family_objects').then(r => r.objects || []).catch(() => []);
        if (!objs.length) { host.innerHTML = T.empty(i18n('Aucun objet de famille pour l’instant'), {icon: '🧳'}); return; }
        const want = preset || C.pending; C.pending = null;
        host.innerHTML = `<form class="h-l21-panel h-l21-form" data-trip-form data-lc-nosubmit><label>${esc(i18n('L’objet'))}<select name="o">${objs.map(o => `<option value="${o.id}" ${Number(want) === Number(o.id) ? 'selected' : ''}>${esc(o.title)}</option>`).join('')}</select></label></form><div data-trip-out></div>`;
        const form = host.querySelector('[data-trip-form]'), out = host.querySelector('[data-trip-out]');
        const draw = () => { const o = objs.find(x => Number(x.id) === Number(form.elements.o.value)), steps = C.trip(T, tr, o);
            const pts = steps.filter(s => s.place).map(s => ({lat: s.place.lat, lng: s.place.lng, label: s.name}));
            out.innerHTML = steps.length ? `<div class="h-l21-out"><ol class="h-l21-list" data-trip-steps>${steps.map(s => `<li><b>${esc(s.name)}</b>${s.when ? ` · ${esc(s.when)}` : ''}${s.how ? `<br><small>${esc(s.how)}</small>` : ''}${s.place ? `<br><small>📍 ${esc(s.place.name)}</small>` : ''}</li>`).join('')}</ol>${pts.length ? `<div class="h-l21-sheet" data-trip-map>${H().mapSvg(pts, {lines: true})}</div>` : ''}</div><p class="h-l21-note">${esc(i18n('D’après les transmissions notées dans Listes › Objets de famille ; les lieux sont ceux où vivait chaque propriétaire (fiches).'))}</p>`
                : T.empty(i18n('Aucune transmission notée pour cet objet.'), {icon: '🧳', hint: i18n('Note de qui à qui il est passé dans Listes › Objets de famille.')}); };
        form.addEventListener('change', draw); draw();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Le voyage de « {title} »', {title: form.querySelector('option:checked').textContent}), out, '.h-l21-out{display:block}.h-l21-sheet svg{width:100%;height:auto}')}});
    }
    F.push({key: 'voyage-objet', group: 'memoire', icon: '🗺️', title: 'Le voyage d’un objet', desc: 'De main en main : les propriétaires successifs d’un objet de famille, sur une frise et une carte. Depuis l’inventaire des objets.', render: (h, T) => renderObjectTrip(h, T)});
    ext.tresorRelated['voyage-objet'] = [[i18n('🏺 L’inventaire des objets'), () => ext.tresors.open('objets-famille')]];
    /** depuis l'inventaire des objets (heritage-tresors-jeux2.js) : ouvrir le voyage de cet objet */
    ext.tresorObjectTrip = id => { C.pending = Number(id) || null; ext.tresors.open('voyage-objet'); };
})();
