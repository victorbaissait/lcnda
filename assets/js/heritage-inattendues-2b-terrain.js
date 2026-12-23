/* LCNDA — Idées inattendues, suite : les aides communes (ext.I2B) et « Sur le terrain » (11 à 14).
 * Chargé à la demande (LCNDA_LAZY « inattendues2b », app-inattendues-2b.js). Maquette VALIDÉE : docs/design/idees-inattendues-2.html.
 *  🏷️ Étiquettes QR des archives : les boîtes = les endroits notés dans « Où » (Papiers de famille, storage_location) et « Où est-il »
 *     (objets de famille, location_text) ; une étiquette par boîte, le code ouvre la boîte dans l'app (ou contient la liste) ;
 *     le générateur de l'app (ext.qr) ; le lecteur de l'app (📷 ext.outilsB.openLireQr, jsQR) pour relire une étiquette.
 *  🗺️ Balade avec la carte ancienne : les cartes anciennes calées (old_maps, même transformation que la Carte, heritage.js) + la position
 *     suivie (watchPosition, comme 🚶 La promenade guidée) + les lieux de la famille ; fond : rien, la carte hors ligne de l'app, ou celle
 *     de la Carte (tuiles déjà utilisées ; jamais pour un invité).
 *  🧭 Jeu de piste dans le village : les énigmes de 🗝️ La chasse au trésor (ext.tresorHunt.huntPlan) + des étapes à valider par un code
 *     QR posé ou par la position ; la partie se joue sur un téléphone (même invité : rien n'est écrit, la progression reste dans l'onglet).
 *  🌐 Visite à 360° : une photo équirectangulaire des médias dans une sphère (Three.js, assets/vendor/three.module.js, MIT), des points
 *     qui mènent aux fiches ou à une autre photo.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ; consultation et invités : lecture seule ; ↶ Annuler ; 📐.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = window.LCNDA_I2B_CORE; if (!C) return;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const t = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const xesc = v => esc(v).replace(/&#39;/g, '&apos;');
    /** coupe un texte aux mots en lignes d’au plus n signes (un mot trop long est coupé avec « … ») */
    const wrapAt = (str, n) => { const out = []; let cur = ''; String(str).split(/\s+/).filter(Boolean).forEach(w => { if (w.length > n) w = w.slice(0, n - 1) + '…'; if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }); if (cur) out.push(cur); return out; };
    /** au plus deux lignes ; la seconde finit par « … » si le texte est plus long */
    const twoLines = (str, n) => { const a = wrapAt(str, n); if (a.length > 2) a[1] = a[1].slice(0, n - 1) + '…'; return a.slice(0, 2); };

    /* ═════════ les aides communes (ext.I2B) ═════════ */
    const GUEST = () => !!window.LCNDA_GUEST || document.body.classList.contains('is-lan-guest');
    const RO = () => GUEST() || document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const P_KEY = 'genealogie-inattendues-2b';
    const pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    const setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = {...(o[k] || {}), ...v}; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) { /* navigation privée */ } };
    /** des choix en cases empilées, « ✓ avantage · ✗ inconvénient » dessous */
    const radios = (name, list, cur, label = '') => `<fieldset class="i2b-radios" role="radiogroup"${label ? ` aria-label="${esc(t(label))}"` : ''}>${label ? `<legend>${esc(t(label))}</legend>` : ''}${list.map(([v, title, pc]) => `<label><input type="radio" name="${esc(name)}" value="${esc(v)}" ${String(v) === String(cur) ? 'checked' : ''}><span><b>${esc(t(title))}</b>${pc ? `<small>${esc(t(pc))}</small>` : ''}</span></label>`).join('')}</fieldset>`;
    const radioVal = (root, name) => root.querySelector(`input[name="${name}"]:checked`)?.value ?? '';
    const adv = (inner, open = false) => `<details class="i2b-adv"${open ? ' open' : ''}><summary>${esc(t('⚙️ Réglages avancés ▸'))}</summary><div class="i2b-adv-in">${inner}</div></details>`;
    /** une couleur (UI.colorField) posée dans un emplacement <span data-i2b-color="nom"> */
    const colorSlot = (name, label, def) => `<label class="i2b-col"><span>${esc(t(label))}</span><span data-i2b-color="${esc(name)}" data-def="${esc(def)}"></span></label>`;
    function mountColors(root, saved = {}) {
        root.querySelectorAll('[data-i2b-color]').forEach(sl => {
            const n = sl.dataset.i2bColor, v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (UI().colorField) { const f = UI().colorField({name: n, value: v, compact: true}); sl.replaceWith(f); } else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`;
        });
    }
    const colorOf = (root, name, def) => { const el = root.querySelector(`[name="${name}"]`); const v = el?.value || ''; return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    const toast = (m, k) => A().toast?.(m, k);
    const undo = (msg, fn) => { if (A().undoToast) A().undoToast(msg, {undo: fn}); else toast(msg); };
    const svgData = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    /** 🖨 des pages SVG (en mm), chacune sur sa feuille */
    const printSvgs = (title, svgs, css = '') => ext.tresorPrint?.(esc(title), `.pg{page-break-after:always;break-after:page;display:block;margin:0 auto}.pg:last-child{page-break-after:auto}${css}`, svgs.map(s => `<div class="pg">${s}</div>`).join(''));
    /** 📐 une page SVG dans l'atelier de mise en page */
    const toLayout = (T, name, svg, w = 210, h = 297) => T.toLayout(name, svgData(svg), {w, h});
    /** une page de texte en SVG (A4) : titre et lignes (pour 📐) */
    function textSvg(title, lines, {w = 210, h = 297} = {}) {
        const wrap = (s, n) => { const out = []; let cur = ''; String(s).split(/\s+/).forEach(x => { if ((cur + ' ' + x).trim().length > n) { if (cur) out.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); }); if (cur) out.push(cur); return out; };
        let y = 24, body = `<text x="15" y="${y}" font-size="8" font-weight="700" font-family="Georgia, serif">${xesc(title)}</text>`; y += 10;
        lines.forEach(l => { wrap(l, 95).forEach(x => { if (y > h - 12) return; body += `<text x="15" y="${y}" font-size="4.2" font-family="Georgia, serif">${xesc(x)}</text>`; y += 6; }); y += 1.5; });
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}mm" height="${h}mm"><rect width="${w}" height="${h}" fill="#fff"/>${body}</svg>`;
    }
    const safe = p => !!p && !p.living && !p.priv && !p.sh;
    const placeOpts = (tr, cur, withCoords = false) => Object.entries(tr.places || {}).filter(([, p]) => p.name && (!withCoords || (p.lat != null && p.lng != null))).sort((a, b) => a[1].name.localeCompare(b[1].name, 'fr')).map(([id, p]) => `<option value="${id}" ${String(id) === String(cur) ? 'selected' : ''}>${esc(p.name)}${p.county ? ` (${esc(p.county)})` : ''}</option>`).join('');
    /** Three.js (assets/vendor/three.module.js, licence MIT), chargé une fois */
    let threeP = null;
    const three = () => (threeP ??= import('../vendor/three.module.js').catch(e => { threeP = null; throw e; }));
    const webgl = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; } };
    const I2B = ext.I2B = {views: {}, C, t, esc, xesc, GUEST, RO, pref, setPref, radios, radioVal, adv, colorSlot, mountColors, colorOf, toast, undo, svgData, printSvgs, toLayout, textSvg, safe, placeOpts, three, webgl};

    /* ═════════ 🏷️ 11. Étiquettes QR des archives ═════════ */
    const FMT = {boite: {w: 99, h: 67, cols: 2, rows: 4, q: 40, lines: 6}, dos: {w: 48, h: 190, cols: 4, rows: 1, q: 36, lines: 14}, petite: {w: 63.5, h: 38.1, cols: 3, rows: 7, q: 30, lines: 0}};
    function qrPath(text, x, y, w, dark) { const q = ext.qr.encode(text, {maxVersion: 40, ecc: 'M'}), n = q.size + 2, k = w / n; let d = '';
        q.modules.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${(x + (c + 1) * k).toFixed(3)} ${(y + (r + 1) * k).toFixed(3)}h${k.toFixed(3)}v${k.toFixed(3)}h-${k.toFixed(3)}z`; }));
        return `<rect x="${x}" y="${y}" width="${w}" height="${w}" fill="#fff"/><path d="${d}" fill="${dark}"/>`; }
    async function viewLabels(host, T) {
        const tr = await T.tree(), ro = RO();
        const [pp, oo] = await Promise.all([T.api('family_papers').catch(() => ({papers: []})), T.api('family_objects').catch(() => ({objects: []}))]);
        // 🔒 consultation / invité du réseau : un papier ou un objet lié à une fiche absente de l’arbre montré (vivant, confidentiel)
        // n’apparaît pas du tout : son titre la nomme souvent (« Carnet de Jeanne »)
        const shown = id => !Number(id) || tr.byId.has(Number(id));
        const papers = (pp.papers || []).filter(p => !ro || (p.people_ids || (p.people || []).map(x => x.id)).every(shown));
        const objects = (oo.objects || []).filter(o => !ro || [o.holder_person_id, ...(o.transfers || []).flatMap(x => [x.from_person_id, x.to_person_id])].every(shown));
        const all = C.boxes(papers, objects), pr = pref('labels');
        const peopleOf = b => b.people.map(p => tr.byId.get(Number(p.id))).filter(Boolean);
        const asked = (() => { const m = location.hash.match(/[?&]boite=([^&#]+)/); try { return m ? decodeURIComponent(m[1]) : ''; } catch (_) { return ''; } })();
        const detail = name => { const b = all.find(x => C.fold(x.name) === C.fold(name)); if (!b) return UI().notice ? UI().notice('warn', t('Aucune boîte « {name} » dans la base.', {name})) : '';
            const ppl = peopleOf(b);
            return `<section class="i2b-card i2b-box" data-i2b-box><h3>📦 ${esc(b.name)}</h3>
                ${b.papers.length ? `<h4>${esc(t('📜 Papiers'))}</h4><ul>${b.papers.map(p => `<li>${esc(p.title)}</li>`).join('')}</ul>` : ''}
                ${b.objects.length ? `<h4>${esc(t('🏺 Objets'))}</h4><ul>${b.objects.map(o => `<li>${esc(o.title)}</li>`).join('')}</ul>` : ''}
                ${ppl.length ? `<h4>${esc(t('👤 Fiches liées'))}</h4><p class="i2b-chips">${ppl.map(p => `<button type="button" class="button small secondary" data-i2b-person="${p.id}">${esc(T.name(p))}</button>`).join('')}</p>` : ''}
                <p class="i2b-row"><button type="button" class="button small secondary" data-i2b-list="family_papers">${esc(t('📜 Ouvrir les papiers de famille'))}</button></p></section>`; };
        if (!all.length) {
            host.innerHTML = `<p class="i2b-note">${esc(t('Chaque boîte, classeur ou carton est un endroit noté dans « Où » d’un papier de famille, ou « Où est-il » d’un objet de famille. Note-le, puis reviens : une étiquette par endroit.'))}</p>${T.empty(t('Aucun endroit de rangement noté pour l’instant.'), {icon: '🏷️'})}
                <p class="i2b-row"><button type="button" class="button secondary" data-i2b-list="family_papers">${esc(t('📜 Ouvrir les papiers de famille'))}</button><button type="button" class="button secondary" data-i2b-list="family_objects">${esc(t('🏺 Ouvrir les objets de famille'))}</button></p>`;
            host.addEventListener('click', e => { const l = e.target.closest('[data-i2b-list]'); if (l) A().setModule?.('listes').then?.(() => A().state && (A().state.listType = l.dataset.i2bList)); });
            return;
        }
        const chosen = new Set(Array.isArray(pr.chosen) ? pr.chosen.filter(n => all.some(b => b.name === n)) : all.map(b => b.name));
        if (!chosen.size) all.forEach(b => chosen.add(b.name));
        host.innerHTML = `<p class="i2b-note">${esc(t('Une étiquette par boîte, classeur ou carton (les endroits notés dans « Où » des papiers de famille et « Où est-il » des objets). Le code QR ouvre la liste de ce qu’il contient et les fiches liées.'))}</p>
            ${asked ? detail(asked) : ''}
            <form class="i2b-panel" data-i2b-lab data-lc-nosubmit>
              <div class="i2b-boxes">${all.map(b => `<label class="i2b-boxpick"><input type="checkbox" name="box" value="${esc(b.name)}" ${chosen.has(b.name) ? 'checked' : ''}><span><b>📦 ${esc(b.name)}</b><small>${esc(t('{p} papiers · {o} objets · {n} fiches', {p: b.papers.length, o: b.objects.length, n: peopleOf(b).length}))}</small></span></label>`).join('')}</div>
              ${radios('mode', [['app', 'Le code ouvre la boîte dans l’app', '✓ la liste toujours à jour, avec les fiches · ✗ il faut l’app sur le réseau de la maison'], ['texte', 'Le code contient la liste', '✓ se lit avec n’importe quel téléphone, sans réseau · ✗ la liste du jour de l’impression']], pr.mode || 'app', 'Ce que le code ouvre')}
              ${radios('fmt', [['boite', 'Étiquette de boîte (8 par page A4)', '✓ le contenu se lit sur l’étiquette · ✗ assez grande'], ['dos', 'Dos de classeur (4 bandes par page)', '✓ se colle sur la tranche · ✗ étroite'], ['petite', 'Petite étiquette (21 par page)', '✓ pour un carton ou une pochette · ✗ seulement le nom et le code']], pr.fmt || 'boite', 'Le format')}
              ${adv(`<label class="i2b-field">${esc(t('Adresse de l’app vue d’un téléphone (facultatif)'))}<input type="url" name="base" value="${esc(pr.base || '')}" placeholder="http://192.168.1.20:8080/"></label>
                <label class="checkbox-line"><input type="checkbox" name="people" ${pr.people === false ? '' : 'checked'}> ${esc(t('Les noms des fiches liées (jamais une personne vivante)'))}</label>
                <div class="i2b-cols">${colorSlot('ink', 'Couleur du titre', '#1f4e9a')}${colorSlot('dark', 'Couleur du code', '#111111')}</div>`)}
              <div class="i2b-row"><button type="button" class="button secondary" data-i2b-scan>${esc(t('📷 Lire une étiquette'))}</button></div>
            </form>
            <div class="i2b-preview" data-i2b-prev></div>`;
        const form = host.querySelector('[data-i2b-lab]'), prev = host.querySelector('[data-i2b-prev]');
        mountColors(form, pr);
        let pages = [];
        const draw = () => {
            const sel = all.filter(b => [...form.querySelectorAll('[name=box]:checked')].some(x => x.value === b.name)), mode = radioVal(form, 'mode') || 'app', fmt = FMT[radioVal(form, 'fmt')] || FMT.boite;
            const ink = colorOf(form, 'ink', '#1f4e9a'), dark = colorOf(form, 'dark', '#111111'), withPeople = form.elements.people.checked, base = /^https?:\/\//i.test(form.elements.base.value.trim()) ? form.elements.base.value.trim() : location.href;
            setPref('labels', {mode, fmt: radioVal(form, 'fmt') || 'boite', base: form.elements.base.value.trim(), people: withPeople, ink, dark, chosen: sel.map(b => b.name)});
            const per = fmt.cols * fmt.rows, ox = (210 - fmt.cols * fmt.w) / 2, oy = (297 - fmt.rows * fmt.h) / 2; pages = [];
            for (let i = 0; i < sel.length; i += per) {
                let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm" font-family="system-ui, sans-serif"><rect width="210" height="297" fill="#fff"/>`;
                sel.slice(i, i + per).forEach((b, k) => {
                    const x = ox + (k % fmt.cols) * fmt.w, y = oy + Math.floor(k / fmt.cols) * fmt.h, names = withPeople ? peopleOf(b).filter(safe).map(p => T.name(p)) : [];
                    const lines = [...b.papers.map(p => p.title), ...b.objects.map(o => o.title)];
                    const pl = C.boxPayload({name: b.name, items: [...lines, ...names.map(n => `👤 ${n}`)], base, mode});
                    s += `<rect x="${x + 1}" y="${y + 1}" width="${fmt.w - 2}" height="${fmt.h - 2}" fill="none" stroke="#999" stroke-width="0.3" stroke-dasharray="1.5 1.5"/>`;
                    if (fmt === FMT.dos) {
                        s += qrPath(pl.text, x + (fmt.w - fmt.q) / 2, y + 6, fmt.q, dark) + `<text x="${x + fmt.w / 2}" y="${y + fmt.q + 14}" text-anchor="middle" font-size="5.5" font-weight="800" fill="${ink}">${xesc(b.name.slice(0, 22))}</text>`;
                        lines.flatMap(l => twoLines('• ' + l, 24).map((x, k) => k ? '   ' + x : x)).slice(0, fmt.lines).forEach((l, j) => { s += `<text x="${x + 4}" y="${y + fmt.q + 24 + j * 6.5}" font-size="3.4" fill="#222" xml:space="preserve">${xesc(l)}</text>`; });
                        if (names.length) s += `<text x="${x + 4}" y="${y + fmt.h - 6}" font-size="3" fill="#555">${xesc('👤 ' + names.slice(0, 3).join(', ').slice(0, 40))}</text>`;
                    } else if (fmt === FMT.petite) {
                        s += qrPath(pl.text, x + 3, y + (fmt.h - fmt.q) / 2, fmt.q, dark) + `<text x="${x + fmt.q + 6}" y="${y + fmt.h / 2}" font-size="4" font-weight="800" fill="${ink}">${xesc(b.name.slice(0, 14))}</text><text x="${x + fmt.q + 6}" y="${y + fmt.h / 2 + 5}" font-size="2.8" fill="#555">${xesc(t('{n} éléments', {n: lines.length}))}</text>`;
                    } else {
                        s += qrPath(pl.text, x + 4, y + 4, fmt.q, dark) + `<text x="${x + fmt.q + 8}" y="${y + 11}" font-size="6" font-weight="800" fill="${ink}">${xesc(b.name.slice(0, 18))}</text>`;
                        // un titre long passe sur deux lignes (coupé aux mots) au lieu d’être tronqué
                        const rows = []; let shown = 0;
                        for (const l of lines) { const w = twoLines('• ' + l, 27); if (rows.length + w.length > fmt.lines) break; rows.push(...w.map((x, k) => k ? '   ' + x : x)); shown++; }
                        rows.forEach((r, j) => { s += `<text x="${x + fmt.q + 8}" y="${y + 18 + j * 4.6}" font-size="3.3" fill="#222" xml:space="preserve">${xesc(r)}</text>`; });
                        if (lines.length > shown) s += `<text x="${x + fmt.q + 8}" y="${y + 18 + fmt.lines * 4.6}" font-size="3" fill="#555">${xesc(t('… et {n} de plus', {n: lines.length - shown}))}</text>`;
                        if (names.length) s += `<text x="${x + 4}" y="${y + fmt.h - 7}" font-size="3.2" fill="#555">${xesc('👤 ' + names.slice(0, 4).join(', ').slice(0, 70))}</text>`;
                    }
                });
                pages.push(s + '</svg>');
            }
            prev.innerHTML = pages.length ? `<div class="i2b-sheet">${pages[0]}</div>${pages.length > 1 ? `<p class="i2b-note">${esc(t('{n} pages', {n: pages.length}))}</p>` : ''}` : T.empty(t('Coche au moins une boîte.'), {icon: '📦'});
        };
        form.addEventListener('change', draw); form.addEventListener('input', e => { if (e.target.name === 'base' || e.target.type === 'hidden') draw(); });
        host.addEventListener('click', e => {
            const p = e.target.closest('[data-i2b-person]'); if (p) { T.openPerson(Number(p.dataset.i2bPerson)); return; }
            const l = e.target.closest('[data-i2b-list]'); if (l) { const st = A().state; if (st) st.listType = l.dataset.i2bList; A().setModule?.('listes'); return; }
            if (e.target.closest('[data-i2b-scan]')) {
                if (!ext.outilsB?.openLireQr) { toast(t('Le lecteur de codes de l’app n’est pas chargé.'), 'error'); return; }
                ext.outilsB.openLireQr({useLabel: t('Ouvrir cette boîte'), onText: txt => { const n = C.boxFromText(txt) || (txt.match(/^📦 (.+)$/m) || [])[1] || ''; const old = host.querySelector('[data-i2b-box]'); const html = detail(n); if (old) old.outerHTML = html; else host.querySelector('[data-i2b-lab]').insertAdjacentHTML('beforebegin', html); }});
            }
        });
        draw();
        T.actions(host, {print: {title: t('Aperçu, A4, ⤓ PDF'), run: () => printSvgs(t('Étiquettes QR des archives'), pages, '.pg svg{width:210mm;height:297mm}')},
            layout: async () => toLayout(T, t('Étiquettes QR des archives'), pages[0] || textSvg(t('Étiquettes QR des archives'), [])),
            exports: [{icon: '🖼', label: t('Les étiquettes (SVG)'), name: 'etiquettes-archives.svg', make: () => pages[0] || ''}]});
        void ro;
    }
    I2B.views['etiquettes-archives'] = viewLabels;

    /* ═════════ 🗺️ 12. Balade avec la carte ancienne ═════════ */
    async function viewWalk(host, T) {
        const tr = await T.tree(), maps = ((await T.api('old_maps').catch(() => ({maps: []}))).maps || []).filter(m => Array.isArray(m.transform) && m.transform.length === 6 && m.filename);
        if (!maps.length) { host.innerHTML = `<p class="i2b-note">${esc(t('Il faut d’abord une carte ancienne calée : Listes → 🗺 Cartes anciennes → ＋, l’image de la carte (Cassini, état-major, cadastre), puis au moins trois points de calage.'))}</p>${T.empty(t('Aucune carte ancienne calée pour l’instant.'), {icon: '🗺️'})}`; return; }
        const pr = pref('walk'), guest = GUEST();
        let map = maps.find(m => Number(m.id) === Number(pr.map)) || maps[0];
        host.innerHTML = `<form class="i2b-panel i2b-walkbar" data-i2b-walk data-lc-nosubmit>
              <label class="i2b-field">${esc(t('La carte ancienne'))}<select name="map">${maps.map(m => `<option value="${m.id}" ${m === map ? 'selected' : ''}>${esc(m.title || t('Carte ancienne'))}${m.year_text ? ` (${esc(m.year_text)})` : ''}</option>`).join('')}</select></label>
              <label class="i2b-field">${esc(t('Transparence'))}<input type="range" name="op" min="20" max="100" value="${Number(pr.op) || 85}"></label>
              <div class="i2b-row"><button type="button" class="button" data-i2b-follow>${esc(t('📍 Me suivre'))}</button><button type="button" class="button secondary" data-i2b-center>${esc(t('⌖ Toute la carte'))}</button><button type="button" class="button secondary" data-i2b-zoom="1" aria-label="${esc(t('Zoomer'))}">＋</button><button type="button" class="button secondary" data-i2b-zoom="-1" aria-label="${esc(t('Dézoomer'))}">−</button></div>
              ${adv(`${radios('bg', [['none', 'La carte ancienne seule', '✓ rien n’est demandé à Internet · ✗ pas de repère d’aujourd’hui'], ['offline', 'Sur le fond hors ligne de l’app', '✓ rien n’est demandé à Internet · ✗ peu détaillé'], ...(guest ? [] : [['map', 'Sur le fond de la Carte', '✓ les rues d’aujourd’hui · ✗ les tuiles sont chargées en ligne']])], pr.bg && (pr.bg !== 'map' || !guest) ? pr.bg : 'none', 'Le fond')}
                <label class="checkbox-line"><input type="checkbox" name="places" ${pr.places === false ? '' : 'checked'}> ${esc(t('Les lieux de la famille'))}</label>`)}
            </form>
            <div class="i2b-stage" data-i2b-stage tabindex="0" aria-label="${esc(t('La carte ancienne'))}"><div class="i2b-tiles" data-i2b-tiles></div><img class="i2b-oldmap" data-i2b-old alt="" draggable="false"><div class="i2b-pins" data-i2b-pins></div><div class="i2b-me" data-i2b-me hidden><i></i></div></div>
            <p class="i2b-note" data-i2b-pos aria-live="polite">${esc(t('Appuie sur « 📍 Me suivre » : ta position s’affiche sur la carte de l’époque. Elle n’est jamais envoyée ni gardée.'))}</p>`;
        const form = host.querySelector('[data-i2b-walk]'), stage = host.querySelector('[data-i2b-stage]'), img = host.querySelector('[data-i2b-old]'), tiles = host.querySelector('[data-i2b-tiles]'), pins = host.querySelector('[data-i2b-pins]'), me = host.querySelector('[data-i2b-me]'), posEl = host.querySelector('[data-i2b-pos]');
        const view = {x: 128, y: 128, z: 12}; let pos = null, watch = null, follow = false;
        const corners = m => [[0, 0], [m.img_w, 0], [0, m.img_h], [m.img_w, m.img_h]].map(([u, v]) => C.applyT(m.transform, u, v));
        const fit = () => { const c = corners(map), xs = c.map(p => p[0]), ys = c.map(p => p[1]), w = stage.clientWidth || 360, h = stage.clientHeight || 420;
            view.x = (Math.min(...xs) + Math.max(...xs)) / 2; view.y = (Math.min(...ys) + Math.max(...ys)) / 2;
            view.z = Math.max(1, Math.min(19, Math.log2(Math.min(w / Math.max(1e-9, Math.max(...xs) - Math.min(...xs)), h / Math.max(1e-9, Math.max(...ys) - Math.min(...ys)))) - 0.1)); };
        const famPlaces = () => Object.entries(tr.places || {}).filter(([, p]) => p.lat != null && p.lng != null).map(([id, p]) => ({id, ...p}));
        const draw = () => {
            const w = stage.clientWidth || 360, h = stage.clientHeight || 420, sc = 2 ** view.z, left = view.x * sc - w / 2, top = view.y * sc - h / 2, tm = map.transform;
            img.style.cssText = `width:${map.img_w}px;height:${map.img_h}px;opacity:${(Number(form.elements.op.value) || 85) / 100};transform:matrix(${tm[0] * sc},${tm[1] * sc},${tm[2] * sc},${tm[3] * sc},${tm[4] * sc - left},${tm[5] * sc - top})`;
            const bg = radioVal(form, 'bg') || 'none';
            if (bg === 'none') tiles.innerHTML = '';
            else { const z = Math.max(0, Math.min(19, Math.round(view.z))), k = 2 ** (view.z - z), ts = 256 * k, s2 = 2 ** z, x0 = Math.floor(left / ts), y0 = Math.floor(top / ts), out = [];
                const design = A().readDesignSettings?.() || {}, src = (x, y) => (bg === 'offline' || guest ? A().offlineTileUrl?.(z, x, y) : A().mapTileUrl?.(design.mapBackground || 'osm', z, x, y)) || '';
                for (let x = x0; x * ts < left + w; x++) for (let y = y0; y * ts < top + h; y++) { if (y < 0 || y >= s2) continue; const xx = ((x % s2) + s2) % s2, u = src(xx, y); if (u) out.push(`<img src="${esc(u)}" alt="" draggable="false" style="left:${x * ts - left}px;top:${y * ts - top}px;width:${ts}px;height:${ts}px">`); }
                tiles.innerHTML = out.join(''); }
            pins.innerHTML = form.elements.places.checked ? famPlaces().map(p => { const px = C.lngToX(p.lng) * sc - left, py = C.latToY(p.lat) * sc - top; return px < -20 || py < -20 || px > w + 20 || py > h + 20 ? '' : `<span class="i2b-pin" style="left:${px}px;top:${py}px" title="${esc(p.name)}">●<b>${esc(p.name)}</b></span>`; }).join('') : '';
            if (pos) { me.hidden = false; me.style.left = `${C.lngToX(pos.lng) * sc - left}px`; me.style.top = `${C.latToY(pos.lat) * sc - top}px`; const r = Math.max(6, pos.acc / (40075016 / (256 * sc)) ); me.querySelector('i').style.cssText = `width:${2 * r}px;height:${2 * r}px`; }
        };
        fit(); requestAnimationFrame(draw);
        form.addEventListener('change', e => { if (e.target.name === 'map') { map = maps.find(m => String(m.id) === e.target.value) || map; fit(); }
            setPref('walk', {map: map.id, op: Number(form.elements.op.value), bg: radioVal(form, 'bg'), places: form.elements.places.checked}); draw(); });
        form.elements.op.addEventListener('input', draw);
        // glisser pour se déplacer, molette ou ＋ − pour zoomer
        let drag = null;
        stage.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY, vx: view.x, vy: view.y}; stage.setPointerCapture?.(e.pointerId); follow = false; });
        stage.addEventListener('pointermove', e => { if (!drag) return; const sc = 2 ** view.z; view.x = drag.vx - (e.clientX - drag.x) / sc; view.y = drag.vy - (e.clientY - drag.y) / sc; draw(); });
        stage.addEventListener('pointerup', () => { drag = null; }); stage.addEventListener('pointercancel', () => { drag = null; });
        stage.addEventListener('wheel', e => { e.preventDefault(); view.z = Math.max(1, Math.min(20, view.z - Math.sign(e.deltaY) * 0.5)); draw(); }, {passive: false});
        stage.addEventListener('keydown', e => { const sc = 2 ** view.z, d = 60 / sc; if (e.key === 'ArrowLeft') view.x -= d; else if (e.key === 'ArrowRight') view.x += d; else if (e.key === 'ArrowUp') view.y -= d; else if (e.key === 'ArrowDown') view.y += d; else if (e.key === '+') view.z = Math.min(20, view.z + 0.5); else if (e.key === '-') view.z = Math.max(1, view.z - 0.5); else return; e.preventDefault(); draw(); });
        const stop = () => { if (watch != null) navigator.geolocation?.clearWatch(watch); watch = null; };
        host.addEventListener('click', e => {
            const z = e.target.closest('[data-i2b-zoom]'); if (z) { view.z = Math.max(1, Math.min(20, view.z + Number(z.dataset.i2bZoom) * 0.5)); draw(); return; }
            if (e.target.closest('[data-i2b-center]')) { fit(); draw(); return; }
            const b = e.target.closest('[data-i2b-follow]'); if (!b) return;
            if (watch != null) { stop(); b.textContent = t('📍 Me suivre'); return; }
            if (!navigator.geolocation) { posEl.textContent = t('Ce navigateur ne donne pas la position.'); return; }
            follow = true; b.textContent = t('⏹ Arrêter de me suivre');
            watch = navigator.geolocation.watchPosition(p => {
                if (!host.isConnected) { stop(); return; } // page quittée : on ne suit plus
                pos = {lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy || 20};
                if (follow) { view.x = C.lngToX(pos.lng); view.y = C.latToY(pos.lat); if (view.z < 15) view.z = 16; }
                const uv = C.onOldMap(map.transform, pos.lat, pos.lng), inside = uv && uv[0] >= 0 && uv[1] >= 0 && uv[0] <= map.img_w && uv[1] <= map.img_h;
                const near = famPlaces().map(x => ({x, d: C.dist(pos.lat, pos.lng, x.lat, x.lng)})).sort((a, c) => a.d - c.d)[0];
                posEl.textContent = (inside ? t('Tu es sur la carte de l’époque.') : t('Tu es en dehors de cette carte ancienne.')) + (near ? ' ' + t('Le lieu de la famille le plus proche : {name}, à {m} m.', {name: near.x.name, m: Math.round(near.d)}) : '');
                draw();
            }, err => { posEl.textContent = t('Position introuvable : {err}', {err: err.message || err.code}); stop(); b.textContent = t('📍 Me suivre'); }, {enableHighAccuracy: true, maximumAge: 5000, timeout: 30000});
        });
        const ro2 = new ResizeObserver(() => { if (!host.isConnected) { ro2.disconnect(); stop(); return; } draw(); }); ro2.observe(stage);
    }
    I2B.views['balade-carte-ancienne'] = viewWalk;

    /* ═════════ 🧭 13. Jeu de piste dans le village ═════════ */
    const PLAY_KEY = 'lcnda-i2b-piste'; // la progression d'une partie : dans cet onglet seulement
    const playState = id => { try { const o = JSON.parse(sessionStorage.getItem(PLAY_KEY) || '{}'); return o[id] || {k: 0, done: []}; } catch (_) { return {k: 0, done: []}; } };
    const savePlay = (id, st) => { try { const o = JSON.parse(sessionStorage.getItem(PLAY_KEY) || '{}'); o[id] = st; sessionStorage.setItem(PLAY_KEY, JSON.stringify(o)); } catch (_) { /* navigation privée */ } };
    async function viewTrail(host, T) {
        const tr = await T.tree(), ro = RO();
        const H = ext.tresorHunt;
        const draw = async () => {
            const trails = await T.items('trail').catch(() => []);
            host.innerHTML = `<p class="i2b-note">${esc(t('Chaque étape : un endroit du village, une énigme sur un ancêtre. On valide l’étape en lisant le code QR posé là (ou en tapant son code), ou en y arrivant (la position du téléphone). La bonne réponse donne l’étape suivante.'))}</p>
                ${ro ? '' : `<form class="i2b-panel" data-i2b-trail data-lc-nosubmit>
                  <label class="i2b-field i2b-wide">${esc(t('Le nom du parcours'))}<input name="title" maxlength="120" value="${esc(t('Le jeu de piste de {name}', {name: T.place(tr, T.start(tr)?.bplace) || t('notre village')}))}"></label>
                  <label class="i2b-field i2b-wide">${esc(t('Les étapes, dans l’ordre (une par ligne : la fontaine, le lavoir, l’église…)'))}<textarea name="spots" rows="5" placeholder="${esc([t('la fontaine'), t('le lavoir'), t('le monument aux morts'), t('le porche de l’église')].join('\n'))}"></textarea></label>
                  ${radios('how', [['qr', 'Un code QR posé à chaque étape', '✓ marche partout, même sans réseau · ✗ il faut imprimer et poser les codes'], ['gps', 'La position du téléphone', '✓ rien à poser · ✗ il faut placer chaque étape et un téléphone qui capte'], ['both', 'Les deux (le code, ou la position)', '✓ le plus souple · ✗ un peu plus à préparer']], 'qr', 'Comment on valide une étape')}
                  <label class="i2b-field">${esc(t('Le trésor (à la fin)'))}<input name="treasure" maxlength="160" placeholder="${esc(t('le goûter sous le tilleul'))}"></label>
                  ${adv(`<label class="i2b-field">${esc(t('Rayon autour d’une étape (mètres)'))}<input type="number" name="radius" min="10" max="300" value="40"></label>`)}
                  <div class="i2b-row"><button type="submit" class="button">${esc(t('🧭 Préparer le parcours'))}</button></div></form>`}
                ${trails.length ? `<h3>${esc(t('Les parcours'))}</h3><ul class="i2b-list">${trails.map(x => `<li class="i2b-item"><span>🧭</span><div class="i2b-grow"><b>${esc(x.title)}</b><br><small>${esc(t('{n} étapes', {n: (x.data?.steps || []).length}))}${x.data?.treasure ? ` · ${esc(x.data.treasure)}` : ''}</small></div>
                    <button type="button" class="button small" data-i2b-play="${x.id}">${esc(t('▶ Jouer'))}</button>${ro ? '' : `<button type="button" class="button small secondary" data-i2b-edit="${x.id}">${esc(t('📍 Placer les étapes'))}</button><button type="button" class="button small secondary" data-i2b-print="${x.id}">${esc(t('🖨 Les codes et la feuille'))}</button><button type="button" class="link-button" data-i2b-del="${x.id}">${esc(t('Supprimer'))}</button>`}</li>`).join('')}</ul>`
                    : T.empty(ro ? t('Aucun parcours pour l’instant.') : t('Aucun parcours : écris les étapes ci-dessus.'), {icon: '🧭'})}
                <div data-i2b-out></div>`;
            const f = host.querySelector('[data-i2b-trail]');
            f?.addEventListener('submit', async ev => { ev.preventDefault();
                const spots = f.elements.spots.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 30);
                if (spots.length < 2) return T.fail(f.elements.spots, t('Donne au moins deux étapes.'));
                const seed = Date.now() % 100000;
                // 🔒 un parcours s’imprime et se joue dehors : aucune énigme ne nomme un vivant ni une fiche confidentielle
                const hidden = tr.people.filter(p => !safe(p)).map(p => T.name(p)).filter(n => n && n.length > 2), clean = st => !hidden.some(n => JSON.stringify(st).includes(n));
                const pub = {...tr, people: tr.people.filter(safe)}, pad = [...spots, ...spots.map((s, k) => s + ' ' + k), ...spots.map((s, k) => s + ' +' + k)];
                const plan = (H?.huntPlan ? H.huntPlan(T, pub, pad, seed) : []).filter(clean).slice(0, spots.length);
                if (plan.length < spots.length) return T.fail(f.elements.spots, t('L’arbre ne donne que {n} énigmes : enlève des étapes.', {n: plan.length}));
                const how = radioVal(f, 'how') || 'qr', radius = Math.max(10, Math.min(300, Number(f.elements.radius.value) || 40));
                const steps = plan.map((st, k) => ({spot: spots[k], how, radius, q: st.q, options: st.options.map(o => o.o), answer: st.options.findIndex(o => o.to), why: st.why || ''}));
                const r = await T.save({kind: 'trail', title: f.elements.title.value.trim() || t('Jeu de piste'), data: {seed, steps, treasure: f.elements.treasure.value.trim()}});
                const id = r?.result?.id || r?.id;
                await draw(); undo(t('Parcours prêt : place les étapes, puis imprime les codes.'), async () => { if (id) { await T.post('tresor_write', {op: 'delete', id}); await draw(); } });
            });
        };
        const out = () => host.querySelector('[data-i2b-out]');
        async function edit(x) {
            const steps = x.data.steps || [], placed = steps.map(s => s.lat != null);
            out().innerHTML = `<section class="i2b-card"><h3>📍 ${esc(x.title)}</h3><p class="i2b-note">${esc(t('Sur place, « 📍 Ici » prend la position du téléphone ; sinon choisis un lieu de la famille déjà placé.'))}</p>
                <ol class="i2b-steps">${steps.map((s, k) => `<li data-k="${k}"><b>${esc(s.spot)}</b> <small>${s.lat != null ? esc(`${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`) : esc(t('pas encore placée'))}</small>
                    <div class="i2b-row"><button type="button" class="button small secondary" data-i2b-here="${k}">${esc(t('📍 Ici'))}</button><select data-i2b-place="${k}" aria-label="${esc(t('Un lieu de la famille'))}"><option value="">${esc(t('— un lieu de la famille —'))}</option>${placeOpts(tr, '', true)}</select></div></li>`).join('')}</ol></section>`;
            const save = async (k, lat, lon) => { const old = {...steps[k]}; steps[k] = {...steps[k], lat, lon}; await T.save({...x, data: {...x.data, steps}}); await edit(x);
                undo(t('Étape placée : « {s} ».', {s: steps[k].spot}), async () => { steps[k] = old; await T.save({...x, data: {...x.data, steps}}); await edit(x); }); };
            out().onclick = null;
            out().querySelectorAll('[data-i2b-here]').forEach(b => b.addEventListener('click', () => { const k = Number(b.dataset.i2bHere); navigator.geolocation?.getCurrentPosition(p => save(k, p.coords.latitude, p.coords.longitude), err => toast(t('Position introuvable : {err}', {err: err.message || err.code}), 'error'), {enableHighAccuracy: true, timeout: 20000}); }));
            out().querySelectorAll('[data-i2b-place]').forEach(s => s.addEventListener('change', () => { const p = tr.places[s.value]; if (p) save(Number(s.dataset.i2bPlace), p.lat, p.lng); }));
            void placed;
        }
        const cardsSvg = x => { const steps = x.data.steps || [], pages = [];
            for (let i = 0; i < steps.length; i += 6) { let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm" font-family="system-ui, sans-serif"><rect width="210" height="297" fill="#fff"/>';
                steps.slice(i, i + 6).forEach((st, j) => { const k = i + j, cx = 10 + (j % 2) * 97, cy = 10 + Math.floor(j / 2) * 92, code = C.stepCode(x.id, k, x.data.seed);
                    s += `<rect x="${cx}" y="${cy}" width="93" height="88" fill="none" stroke="#111" stroke-width="0.5"/><text x="${cx + 46.5}" y="${cy + 9}" text-anchor="middle" font-size="5" font-weight="800">${xesc(t('Étape {n}', {n: k + 1}))} · ${xesc(st.spot.slice(0, 30))}</text>`
                        + qrPath(C.stepPayload(x.id, k, x.data.seed), cx + 21.5, cy + 13, 50, '#111') + `<text x="${cx + 46.5}" y="${cy + 72}" text-anchor="middle" font-size="7" font-weight="800" letter-spacing="1.5">${code}</text><text x="${cx + 46.5}" y="${cy + 80}" text-anchor="middle" font-size="3.2" fill="#555">${xesc(t('Lis ce code avec le jeu de piste (📷), ou tape-le.'))}</text>`; });
                pages.push(s + '</svg>'); }
            return pages; };
        const sheet = x => textSvg(x.title, [t('Pour l’organisateur : pose chaque code à son étape (ou place les étapes sur la carte), puis donne le téléphone aux joueurs, ▶ Jouer.'), ...(x.data.steps || []).map((s, k) => `${k + 1}. ${s.spot} — ${s.q} → ${s.options?.[s.answer] || ''} (${C.stepCode(x.id, k, x.data.seed)})`), x.data.treasure ? t('Le trésor : {x}', {x: x.data.treasure}) : '']);
        function play(x) {
            const steps = x.data.steps || []; let st = playState(x.id), watch = null;
            const stopW = () => { if (watch != null) navigator.geolocation?.clearWatch(watch); watch = null; };
            const render = () => {
                stopW();
                if (st.k >= steps.length) { out().innerHTML = `<section class="i2b-card i2b-play"><h3>🏆 ${esc(t('Bravo, le parcours est fini !'))}</h3>${x.data.treasure ? `<p class="i2b-big">${esc(t('Le trésor : {x}', {x: x.data.treasure}))}</p>` : ''}<button type="button" class="button secondary" data-i2b-restart>${esc(t('↺ Recommencer'))}</button></section>`; return; }
                const s = steps[st.k], unlocked = st.unlocked === st.k;
                out().innerHTML = `<section class="i2b-card i2b-play" data-i2b-playing><p class="i2b-prog">${esc(t('Étape {n} sur {m}', {n: st.k + 1, m: steps.length}))}</p><h3>🧭 ${esc(t('Va à : {spot}', {spot: s.spot}))}</h3>
                    ${unlocked ? `<p class="i2b-q">${esc(s.q)}</p><div class="i2b-choices">${(s.options || []).map((o, j) => `<button type="button" class="button secondary" data-i2b-ans="${j}">${esc(o)}</button>`).join('')}</div>`
                    : `<div class="i2b-row">${s.how !== 'gps' ? `<button type="button" class="button" data-i2b-scan>${esc(t('📷 Lire le code de l’étape'))}</button>` : ''}${s.how !== 'qr' && s.lat != null ? `<button type="button" class="button secondary" data-i2b-gps>${esc(t('📍 Je suis arrivé'))}</button>` : ''}</div>
                      ${s.how !== 'gps' ? `<form class="i2b-row" data-i2b-code data-lc-nosubmit><input name="code" maxlength="20" autocomplete="off" aria-label="${esc(t('Le code écrit sous le QR'))}" placeholder="${esc(t('ou tape le code'))}"><button type="submit" class="button small">${esc(t('Valider'))}</button></form>` : ''}<p class="i2b-note" data-i2b-gpsinfo aria-live="polite"></p>`}</section>`;
            };
            const unlock = () => { st = {...st, unlocked: st.k}; savePlay(x.id, st); render(); };
            out().onclick = e => {
                if (e.target.closest('[data-i2b-restart]')) { st = {k: 0, done: []}; savePlay(x.id, st); render(); return; }
                const a = e.target.closest('[data-i2b-ans]'); if (a) { const s = steps[st.k];
                    if (Number(a.dataset.i2bAns) === s.answer) { st = {k: st.k + 1, done: [...st.done, st.k]}; savePlay(x.id, st); toast(t('Bonne réponse !'), 'success'); render(); }
                    else { a.disabled = true; a.classList.add('is-wrong'); toast(t('Ce n’est pas ça : essaie encore.')); } return; }
                if (e.target.closest('[data-i2b-scan]')) { ext.outilsB?.openLireQr?.({useLabel: t('Valider l’étape'), onText: txt => { if (C.stepMatch(txt, x.id, st.k, x.data.seed)) unlock(); else toast(t('Ce n’est pas le code de cette étape.'), 'error'); }}); return; }
                if (e.target.closest('[data-i2b-gps]')) { const s = steps[st.k], info = out().querySelector('[data-i2b-gpsinfo]');
                    if (!navigator.geolocation) { info.textContent = t('Ce navigateur ne donne pas la position.'); return; }
                    watch = navigator.geolocation.watchPosition(p => { if (!host.isConnected) { stopW(); return; } const d = C.dist(p.coords.latitude, p.coords.longitude, s.lat, s.lon);
                        if (d <= (s.radius || 40) + Math.min(40, p.coords.accuracy || 0)) unlock(); else info.textContent = t('Encore {m} m environ.', {m: Math.round(d)}); }, err => { info.textContent = t('Position introuvable : {err}', {err: err.message || err.code}); stopW(); }, {enableHighAccuracy: true, maximumAge: 3000, timeout: 30000}); }
            };
            out().onsubmit = e => { const f = e.target.closest('[data-i2b-code]'); if (!f) return; e.preventDefault(); if (C.stepMatch(f.elements.code.value, x.id, st.k, x.data.seed)) unlock(); else T.fail(f.elements.code, t('Ce n’est pas le code de cette étape.')); };
            render(); out().scrollIntoView?.({block: 'nearest'});
        }
        host.addEventListener('click', async e => {
            const id = Number(e.target.closest('[data-i2b-play],[data-i2b-edit],[data-i2b-print],[data-i2b-del]')?.dataset.i2bPlay || e.target.closest('[data-i2b-edit]')?.dataset.i2bEdit || e.target.closest('[data-i2b-print]')?.dataset.i2bPrint || e.target.closest('[data-i2b-del]')?.dataset.i2bDel || 0); if (!id) return;
            const x = (await T.items('trail').catch(() => [])).find(y => y.id === id); if (!x) return;
            if (e.target.closest('[data-i2b-play]')) return play(x);
            if (e.target.closest('[data-i2b-edit]')) return edit(x);
            if (e.target.closest('[data-i2b-print]')) { const pages = [...cardsSvg(x), sheet(x)]; host._i2bPages = pages; return printSvgs(x.title, pages, '.pg svg{width:210mm;height:297mm}'); }
            if (e.target.closest('[data-i2b-del]')) return T.removeUndo(id, {label: x.title, after: draw});
        });
        await draw();
        T.actions(host, {layout: async () => { const x = (await T.items('trail').catch(() => []))[0]; return toLayout(T, t('Jeu de piste dans le village'), x ? cardsSvg(x)[0] : textSvg(t('Jeu de piste dans le village'), [])); }});
    }
    I2B.views['jeu-de-piste'] = viewTrail;

    /* ═════════ 🌐 14. Visite à 360° ═════════ */
    async function viewPano(host, T) {
        const tr = await T.tree(), ro = RO();
        let list = await T.items('pano').catch(() => []), cur = null, viewer = null;
        const draw = () => {
            host.innerHTML = `<p class="i2b-note">${esc(t('Une photo sphérique (prise avec le mode 360° ou « photosphère » d’un téléphone : une image deux fois plus large que haute). On tourne dans l’image en la glissant ; les points mènent aux fiches ou à une autre photo.'))}</p>
                ${ro ? '' : `<div class="i2b-row"><button type="button" class="button" data-i2b-add>${esc(t('＋ Ajouter une photo à 360°'))}</button></div>`}
                ${list.length ? `<ul class="i2b-list">${list.map(x => `<li class="i2b-item${cur && cur.id === x.id ? ' is-cur' : ''}"><span>🌐</span><div class="i2b-grow"><b>${esc(x.title)}</b><br><small>${esc(t('{n} points', {n: (x.data?.spots || []).length}))}</small></div><button type="button" class="button small" data-i2b-view="${x.id}">${esc(t('Visiter'))}</button>${ro ? '' : `<button type="button" class="link-button" data-i2b-del="${x.id}">${esc(t('Supprimer'))}</button>`}</li>`).join('')}</ul>` : T.empty(t('Aucune photo à 360° pour l’instant.'), {icon: '🌐'})}
                <div data-i2b-pano></div>`;
        };
        const spotOk = s => !s.person_id || tr.byId.has(Number(s.person_id)); // un point vers une fiche absente de l'arbre montré (vivant en consultation) : caché
        async function show(x) {
            cur = x; draw(); const box = host.querySelector('[data-i2b-pano]');
            viewer?.stop?.(); viewer = null;
            box.innerHTML = `<section class="i2b-card"><h3>🌐 ${esc(x.title)}</h3><div class="i2b-sphere" data-i2b-sphere tabindex="0" aria-label="${esc(t('Glisse pour tourner ; flèches du clavier'))}"><div class="i2b-spots" data-i2b-spots></div></div>
                <div class="i2b-row">${ro ? '' : `<button type="button" class="button small" data-i2b-spot>${esc(t('＋ Un point ici (au centre)'))}</button>`}<button type="button" class="button small secondary" data-i2b-gyro>${esc(t('📱 Bouger le téléphone'))}</button><button type="button" class="button small secondary" data-i2b-full>${esc(t('⛶ Plein écran'))}</button></div></section>`;
            const sph = box.querySelector('[data-i2b-sphere]'), spotsEl = box.querySelector('[data-i2b-spots]'), src = `media/${encodeURIComponent(x.data.file || '')}`;
            const st = {yaw: 0, pitch: 0, fov: 75};
            const place = proj => { spotsEl.innerHTML = (x.data.spots || []).filter(spotOk).map((s, i) => { const p = proj(s); return p ? `<button type="button" class="i2b-hot" data-i2b-hot="${i}" style="left:${p[0]}px;top:${p[1]}px">${s.to ? '➜' : '●'} <b>${esc(s.label || (s.person_id ? T.name(tr.byId.get(Number(s.person_id))) : ''))}</b></button>` : ''; }).join(''); };
            if (webgl()) {
                try {
                    const THREE = await three(), w = () => sph.clientWidth || 360, h = () => sph.clientHeight || 300;
                    const renderer = new THREE.WebGLRenderer({antialias: true}); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w(), h()); sph.prepend(renderer.domElement);
                    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(st.fov, w() / h(), 0.1, 1100), geo = new THREE.SphereGeometry(500, 60, 40); geo.scale(-1, 1, 1);
                    const tex = new THREE.TextureLoader().load(src, () => frame()); tex.colorSpace = THREE.SRGBColorSpace;
                    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex})));
                    const v3 = new THREE.Vector3();
                    const frame = () => { if (!sph.isConnected) return; cam.fov = st.fov; cam.aspect = w() / h(); cam.updateProjectionMatrix(); const [a, b, c] = C.dirToXyz(st.yaw, st.pitch, 1); cam.lookAt(a, b, c); renderer.setSize(w(), h()); renderer.render(scene, cam);
                        place(s => { const [px, py, pz] = C.dirToXyz(s.yaw, s.pitch, 100); v3.set(px, py, pz).project(cam); return v3.z < 1 && Math.abs(v3.x) <= 1.1 && Math.abs(v3.y) <= 1.1 ? [(v3.x + 1) / 2 * w(), (1 - v3.y) / 2 * h()] : null; }); };
                    viewer = {frame, stop: () => { renderer.dispose(); geo.dispose(); tex.dispose(); }};
                    frame();
                } catch (err) { viewer = null; console.warn(err); }
            }
            if (!viewer) { // sans 3D : l'image à plat, qu'on fait défiler
                sph.classList.add('is-flat'); sph.insertAdjacentHTML('afterbegin', `<img src="${esc(src)}" alt="${esc(x.title)}" draggable="false">`);
                const im = sph.querySelector('img');
                viewer = {frame: () => { const W = im.clientWidth || 720, off = ((st.yaw / 360) * W); im.style.transform = `translateX(${-off}px)`; place(s => { const [u, v] = C.dirToUv(s.yaw, s.pitch), xx = u * W - W / 2 - off + (sph.clientWidth || 360) / 2; return [xx, v * (im.clientHeight || 360)]; }); }, stop: () => {}};
                im.addEventListener('load', () => viewer.frame()); viewer.frame();
            }
            let drag = null;
            sph.addEventListener('pointerdown', e => { if (e.target.closest('[data-i2b-hot]')) return; drag = {x: e.clientX, y: e.clientY, yaw: st.yaw, pitch: st.pitch}; sph.setPointerCapture?.(e.pointerId); });
            sph.addEventListener('pointermove', e => { if (!drag) return; const k = st.fov / (sph.clientHeight || 300); st.yaw = drag.yaw - (e.clientX - drag.x) * k; st.pitch = Math.max(-85, Math.min(85, drag.pitch + (e.clientY - drag.y) * k)); viewer.frame(); });
            sph.addEventListener('pointerup', () => { drag = null; }); sph.addEventListener('pointercancel', () => { drag = null; });
            sph.addEventListener('wheel', e => { e.preventDefault(); st.fov = Math.max(30, Math.min(100, st.fov + Math.sign(e.deltaY) * 5)); viewer.frame(); }, {passive: false});
            sph.addEventListener('keydown', e => { const d = {ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5]}[e.key]; if (!d) return; e.preventDefault(); st.yaw += d[0]; st.pitch = Math.max(-85, Math.min(85, st.pitch + d[1])); viewer.frame(); });
            const ro3 = new ResizeObserver(() => { if (!sph.isConnected) { ro3.disconnect(); viewer?.stop?.(); return; } viewer?.frame(); }); ro3.observe(sph);
            let gyro = null;
            box.addEventListener('click', async e => {
                const hot = e.target.closest('[data-i2b-hot]'); if (hot) { const s = x.data.spots[Number(hot.dataset.i2bHot)]; if (s?.to) { const nx = list.find(y => y.id === Number(s.to)); if (nx) show(nx); } else if (s?.person_id) T.openPerson(Number(s.person_id)); return; }
                if (e.target.closest('[data-i2b-full]')) { try { if (document.fullscreenElement) document.exitFullscreen(); else await sph.requestFullscreen?.(); } catch (_) { /* refusé */ } return; }
                if (e.target.closest('[data-i2b-gyro]')) {
                    if (gyro) { window.removeEventListener('deviceorientation', gyro); gyro = null; return; }
                    try { if (typeof window.DeviceOrientationEvent?.requestPermission === 'function' && await window.DeviceOrientationEvent.requestPermission() !== 'granted') return; } catch (_) { return; }
                    gyro = ev => { if (!sph.isConnected) { window.removeEventListener('deviceorientation', gyro); return; } if (ev.alpha == null) return; st.yaw = -ev.alpha; st.pitch = Math.max(-85, Math.min(85, (ev.beta || 90) - 90)); viewer.frame(); };
                    window.addEventListener('deviceorientation', gyro); return;
                }
                if (e.target.closest('[data-i2b-spot]')) {
                    const others = list.filter(y => y.id !== x.id);
                    ext.openDialog?.({eyebrow: t('VISITE À 360°'), title: t('Un point dans la photo'), submitLabel: t('Ajouter'),
                        body: `<div class="form-grid"><label class="span-2">${esc(t('Ce qu’on voit là'))}<input name="label" maxlength="80" placeholder="${esc(t('la chambre de grand-mère'))}"></label>
                            <div class="span-2"><span class="pk-lab">${esc(t('Mène à la fiche (facultatif)'))}</span>${T.personField('pid')}</div>
                            ${others.length ? `<label class="span-2">${esc(t('Ou mène à une autre photo'))}<select name="to"><option value="">—</option>${others.map(y => `<option value="${y.id}">${esc(y.title)}</option>`).join('')}</select></label>` : ''}</div>`,
                        onSubmit: async form => { const s = {yaw: Math.round(st.yaw * 10) / 10, pitch: Math.round(st.pitch * 10) / 10, label: form.elements.label.value.trim().slice(0, 80), person_id: Number(form.elements.pid?.value) || null, to: Number(form.elements.to?.value) || null};
                            if (!s.label && !s.person_id && !s.to) { T.fail(form.elements.label, t('Donne un nom, une fiche ou une autre photo.')); return false; }
                            const before = [...(x.data.spots || [])]; x.data.spots = [...before, s]; await T.save(x); list = await T.items('pano').catch(() => list); viewer.frame();
                            undo(t('Point ajouté.'), async () => { x.data.spots = before; await T.save(x); list = await T.items('pano').catch(() => list); viewer.frame(); }); }});
                }
            });
        }
        host.addEventListener('click', async e => {
            if (e.target.closest('[data-i2b-add]')) {
                const m = await window.LCNDA_PICKER?.openMediaPicker?.({types: ['image']}); if (!m) return;
                const file = m.filename || m.file || '', title = m.title || file;
                const ok = await new Promise(res => { const im = new Image(); im.onload = () => res(Math.abs(im.naturalWidth / Math.max(1, im.naturalHeight) - 2) < 0.15); im.onerror = () => res(true); im.src = `media/${encodeURIComponent(file)}`; });
                if (!ok) toast(t('Cette image n’est pas deux fois plus large que haute : elle sera déformée (une photo à 360° l’est toujours).'));
                const r = await T.save({kind: 'pano', title: String(title).slice(0, 200), data: {media_id: Number(m.id) || null, file, spots: []}}); const id = r?.result?.id || r?.id;
                list = await T.items('pano').catch(() => list); draw(); const x = list.find(y => y.id === id); if (x) show(x);
                undo(t('Photo à 360° ajoutée.'), async () => { if (id) { await T.post('tresor_write', {op: 'delete', id}); list = await T.items('pano').catch(() => list); cur = null; draw(); } }); return;
            }
            const v = e.target.closest('[data-i2b-view]'); if (v) { const x = list.find(y => y.id === Number(v.dataset.i2bView)); if (x) show(x); return; }
            const d = e.target.closest('[data-i2b-del]'); if (d) { const x = list.find(y => y.id === Number(d.dataset.i2bDel)); await T.removeUndo(Number(d.dataset.i2bDel), {label: x?.title || '', after: async () => { list = await T.items('pano').catch(() => []); if (cur && !list.some(y => y.id === cur.id)) cur = null; draw(); if (cur) show(list.find(y => y.id === cur.id)); }}); }
        });
        draw(); if (list.length) show(list[0]);
    }
    I2B.views['visite-360'] = viewPano;
})();
