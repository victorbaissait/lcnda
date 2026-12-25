/**
 * ✨ Trésors — lot 22 (2/2) : 💌 Les lettres retrouvées (les médias marqués « Correspondance », en petit livret avec enveloppes et dates),
 * 🏫 L'atlas des écoles (le bloc 🎓 Diplômes et formation, et les événements Formation / Diplôme, sur une carte et dans le temps),
 * 💃 Le carnet de bal (mariages, notes qui parlent de bal ou de fête, et les rencontres qu'on raconte), 📖 Le livre d'or de la maison
 * de famille (un souvenir et une photo par personne, gardés dans la base, ↶ Annuler), 🗺 « Qui habitait là ? » (placer les ancêtres
 * dans la bonne maison : résidences, recensements, adresses, maisons de l'outil Maison), 🛣 Les rues à notre nom (Base Adresse
 * Nationale des communes déjà lues, packs « Lieux-dits » de l'IGN installés, DicoTopo livré avec l'app : jamais de collecte sur un
 * site), 🌿 Les remèdes de grand-mère (avec l'avertissement « à ne pas suivre comme un conseil médical »).
 * Aides communes : ext.L22 (heritage-tresors-lot22.js), ext.L21, ext.L21t. Mêmes règles que le reste du lot.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = () => ext.L22;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const YEAR = new Date().getFullYear();

    /* ═════════ 💌 3. Les lettres retrouvées ═════════ */
    const LTYPE = {lettre: N('Lettre'), carte_postale: N('Carte postale'), telegramme: N('Télégramme'), carte_voeux: N('Carte de vœux'), faire_part: N('Faire-part'), autre: N('Autre correspondance')};
    async function renderLetters(host, T) {
        X().css(); host.classList.add('h-l22'); const tr = await T.tree(), rows = (await X().get(T, 'letters').catch(() => null))?.rows || [];
        // une lettre s'imprime si toutes les fiches qu'elle touche peuvent s'imprimer ; un correspondant sans fiche n'est nommé que pour une lettre de plus de 100 ans
        const letters = rows.filter(l => [...l.people, ...l.corr.map(c => c.id).filter(Boolean)].every(id => H().safe(tr.byId.get(id))))
            .map(l => ({...l, who: l.people.map(id => T.name(tr.byId.get(id))), with: l.corr.map(c => (c.id ? T.name(tr.byId.get(c.id)) : l.year && l.year < YEAR - 100 ? c.name : i18n('un correspondant'))).filter(Boolean)}));
        if (!letters.length) { host.innerHTML = T.empty(i18n('Aucune lettre pour l’instant'), {icon: '💌', hint: i18n('Dans les médias, une lettre, une carte postale ou un télégramme devient une correspondance avec « Correspondance » : elle arrive ici, avec ses dates et ses correspondants.')}); return; }
        const fam = (T.start(tr)?.last || '').toUpperCase();
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('La correspondance de la famille en petit livret : une enveloppe datée par lettre, puis son texte (la transcription). Seulement les lettres qui ne touchent ni un vivant ni une fiche confidentielle.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="60" value="${esc(i18n('Les lettres retrouvées de la famille {name}', {name: fam}))}"></label>
                <div><span class="pk-lab">${esc(i18n('L’ordre'))}</span>${H().seg('order', [['date', i18n('Par date')], ['corr', i18n('Par correspondant')]], 'date')}</div>
                <label class="checkbox-line"><input type="checkbox" name="text" checked> ${esc(i18n('Le texte de chaque lettre'))}</label><label class="checkbox-line"><input type="checkbox" name="img" checked> ${esc(i18n('L’image de la lettre'))}</label>
                ${X().colorSlot('ink', i18n('La couleur de l’encre'), '#1f3a6b')}${X().colorSlot('paper', i18n('Le papier'), '#f6efe0')}`,
            draw: form => {
                const ink = X().color(form, 'ink', '#1f3a6b'), paper = X().color(form, 'paper', '#f6efe0'), r = H().r, x = H().x, title = form.elements.title.value.trim() || i18n('Les lettres retrouvées');
                const list = letters.slice().sort(H().segVal(form, 'order') === 'corr' ? (a, b) => String(a.with[0] || a.who[0] || '').localeCompare(String(b.with[0] || b.who[0] || ''), 'fr') || (a.year || 9999) - (b.year || 9999) : (a, b) => (a.year || 9999) - (b.year || 9999) || a.id - b.id);
                const ys = list.map(l => l.year).filter(Boolean);
                const cover = H().a4(`<rect width="210" height="297" fill="${paper}"/><rect x="12" y="12" width="186" height="273" fill="none" stroke="${ink}" stroke-width="0.8"/>
                    <path d="M45,110 L105,150 L165,110 M45,110 L45,190 L165,190 L165,110 Z" fill="#fff" stroke="${ink}" stroke-width="1.2"/><text x="105" y="80" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${x(title)}</text>
                    <text x="105" y="215" text-anchor="middle" font-size="5" fill="${ink}">${x(T.pl(list.length, i18n('lettre'), i18n('lettres')) + (ys.length ? ` · ${Math.min(...ys)}${Math.max(...ys) > Math.min(...ys) ? ` – ${Math.max(...ys)}` : ''}` : ''))}</text>`);
                const half = (l, oy, idx) => { const lines = form.elements.text.checked ? H().wrap(l.text || '', 64).slice(0, l.image && form.elements.img.checked ? 13 : 20) : [], typ = i18n(LTYPE[l.type] || (String(l.type).startsWith('custom:') ? l.type.slice(7) : N('Lettre')));
                    let s = `<rect x="15" y="${oy + 6}" width="120" height="58" fill="#fff" stroke="${ink}" stroke-width="0.8"/><path d="M15,${oy + 6} L75,${oy + 38} L135,${oy + 6}" fill="none" stroke="${ink}" stroke-width="0.5"/>
                        <rect x="113" y="${oy + 10}" width="17" height="20" fill="none" stroke="${ink}" stroke-width="0.5" stroke-dasharray="1 0.7"/><text x="121.5" y="${oy + 23}" text-anchor="middle" font-size="4" fill="${ink}">${x(l.year || '?')}</text>
                        <circle cx="100" cy="${oy + 20}" r="9" fill="none" stroke="${ink}" stroke-width="0.4"/><text x="100" y="${oy + 21.4}" text-anchor="middle" font-size="2.6" fill="${ink}">${x(H().wrap(l.date || String(l.year || ''), 12)[0] || '')}</text>
                        <text x="22" y="${oy + 50}" font-size="4.2" font-style="italic" fill="${ink}">${x(Q(l.with.length ? i18n('Correspondance avec {list}', {list: T.and(l.with)}) : typ, 56))}</text><text x="22" y="${oy + 57}" font-size="3.4" fill="#555">${x(Q(l.who.length ? i18n('Sur la fiche de {list}', {list: T.and(l.who)}) : '', 66))}</text>
                        <text x="142" y="${oy + 14}" font-size="3.6" font-weight="700" fill="#111">${x(i18n('N° {n}', {n: String(idx + 1)}))}</text>${H().lines(142, oy + 22, H().wrap(`${typ} · ${l.title || ''}`, 26).slice(0, 5), 3.4, 1.3, 'fill="#111"')}`;
                    if (l.image && form.elements.img.checked && l.thumb) s += `<image href="media/${encodeURIComponent(l.thumb)}" x="142" y="${oy + 42}" width="52" height="44" preserveAspectRatio="xMidYMid meet"/><rect x="142" y="${oy + 42}" width="52" height="44" fill="none" stroke="#999" stroke-width="0.3"/>`;
                    s += H().lines(18, oy + 74, lines, 3.5, 1.35, `fill="${ink}" font-style="italic"`);
                    return s; };
                const pages = [cover]; for (let i = 0; i < list.length; i += 2) pages.push(H().a4(`<rect width="210" height="297" fill="${paper}"/><line x1="10" y1="148.5" x2="200" y2="148.5" stroke="#bbb" stroke-width="0.3" stroke-dasharray="2 1.5"/>${half(list[i], 0, i)}${list[i + 1] ? half(list[i + 1], 148.5, i + 1) : ''}<text x="105" y="292" text-anchor="middle" font-size="3" fill="#777">${pages.length}</text>`));
                return {pages, title, name: 'lettres-retrouvees'};
            }});
        X().setup(c.form, 'lettres');
    }
    const Q = (t, max) => (String(t).length > max ? String(t).slice(0, Math.max(3, max - 1)) + '…' : String(t));
    F.push({key: 'lettres-retrouvees', group: 'memoire', icon: '💌', title: 'Les lettres retrouvées', desc: 'La correspondance de la famille (lettres, cartes, télégrammes des médias) en petit livret : une enveloppe datée par lettre, puis son texte.', render: renderLetters});
    ext.tresorRelated['lettres-retrouvees'] = [[i18n('✉️ Lettres aux descendants'), () => ext.tresors.open('lettres')], [i18n('✍️ La galerie des écritures'), () => ext.tresors.open('galerie-ecritures')]];

    /* ═════════ 🏫 6. L'atlas des écoles ═════════ */
    const STYPE = {ecole: ['🏫', '#1f4e9a'], college: ['📘', '#1f4e9a'], lycee: ['🎒', '#1f4e9a'], superieur: ['🎓', '#6a1b4d'], apprentissage: ['🛠', '#a87b12'], compagnonnage: ['🧭', '#a87b12'], militaire: ['🎖', '#555'], formation: ['📚', '#1e6b3a'], autre: ['✦', '#555']};
    async function renderSchools(host, T) {
        X().css(); host.classList.add('h-l22'); const tr = await T.tree();
        const all = ((await X().get(T, 'schools').catch(() => null))?.rows || []).filter(r => H().safe(tr.byId.get(r.pid)))
            .map(r => { const pl = r.place_id ? tr.places[r.place_id] : null; return {...r, p: tr.byId.get(r.pid), plName: pl?.name || r.place || '', lat: pl?.lat, lng: pl?.lng}; });
        if (!all.length) { host.innerHTML = T.empty(i18n('Aucune école notée pour l’instant'), {icon: '🏫', hint: i18n('Sur la fiche d’une personne, le bloc « 🎓 Diplômes et formation » : l’école du village, le collège, l’apprentissage, le certificat d’études… Ils arrivent ici, sur la carte et dans le temps.')}); return; }
        const people = [...new Set(all.map(r => r.p))];
        const pr = X().pref('atlas-ecoles');
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Où chacun est allé à l’école, d’après le bloc « 🎓 Diplômes et formation » des fiches et les événements Formation et Diplôme : sur une carte, puis dans le temps.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-sc-form data-lc-nosubmit><label>${esc(i18n('Qui'))}<select name="who"><option value="">${esc(i18n('Toute la famille'))}</option>${H().personOptions(T, people, pr.who)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Quoi'))}</span>${H().seg('kind', [['all', i18n('Tout')], ['school_step', i18n('🏫 Les écoles')], ['diploma', i18n('🎓 Les diplômes')]], pr.kind || 'all')}</div></form><div data-sc-out></div>`;
        const form = host.querySelector('[data-sc-form]'), out = host.querySelector('[data-sc-out]');
        const pick = () => { const who = Number(form.elements.who.value) || 0, k = H().segVal(form, 'kind') || 'all'; X().setPref('atlas-ecoles', {who, kind: k}); return all.filter(r => (!who || r.pid === who) && (k === 'all' || r.kind === k)); };
        const frise = list => { const rows = [...new Set(list.map(r => r.pid))].map(pid => [tr.byId.get(pid), list.filter(r => r.pid === pid && r.from)]).filter(x => x[1].length); if (!rows.length) return '';
            const y0 = Math.floor(Math.min(...rows.flatMap(x => x[1].map(r => r.from))) / 10) * 10, y1 = Math.ceil(Math.max(...rows.flatMap(x => x[1].map(r => r.to || r.from))) / 10) * 10 + 5, W = 900, L = 190, sx = (W - L - 20) / Math.max(10, y1 - y0), Hh = 34 + rows.length * 34, xx = H().x;
            const ticks = []; for (let y = Math.ceil(y0 / 10) * 10; y <= y1; y += (y1 - y0 > 80 ? 20 : 10)) ticks.push(`<line x1="${H().r(L + (y - y0) * sx)}" y1="18" x2="${H().r(L + (y - y0) * sx)}" y2="${Hh - 4}" stroke="#ddd"/><text x="${H().r(L + (y - y0) * sx)}" y="13" font-size="11" text-anchor="middle" fill="#777">${y}</text>`);
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" font-family="system-ui,sans-serif" role="img" aria-label="${esc(i18n('Les écoles dans le temps'))}"><rect width="${W}" height="${Hh}" fill="#fff"/>${ticks.join('')}${rows.map(([p, l], i) => { const y = 26 + i * 34;
                return `<text x="${L - 8}" y="${y + 13}" font-size="12.5" text-anchor="end" fill="#111">${xx(Q(T.name(p), 26))}</text>${l.map(r => { const st = STYPE[r.stype] || (r.kind === 'diploma' ? ['🎓', '#6a1b4d'] : STYPE.autre), w = Math.max(8, ((r.to || r.from) - r.from + (r.kind === 'diploma' ? 0 : 1)) * sx);
                    return `<rect x="${H().r(L + (r.from - y0) * sx)}" y="${y}" width="${H().r(w)}" height="18" fill="${st[1]}" stroke="#111" stroke-width="1.2"><title>${xx(`${r.title}${r.plName ? ' · ' + r.plName : ''} · ${r.from}${r.to && r.to !== r.from ? '–' + r.to : ''}`)}</title></rect>${w > 60 ? `<text x="${H().r(L + (r.from - y0) * sx + 4)}" y="${y + 13}" font-size="10.5" fill="#fff">${xx(Q(r.title || r.school, Math.floor(w / 6)))}</text>` : ''}`; }).join('')}`; }).join('')}</svg>`; };
        const draw = () => { const list = pick(), pts = new Map();
            list.forEach(r => { if (!Number.isFinite(r.lat)) return; const k = `${r.lat},${r.lng}`; if (!pts.has(k)) pts.set(k, {lat: r.lat, lng: r.lng, label: r.plName, n: 0}); pts.get(k).n++; });
            const map = pts.size ? H().mapSvg([...pts.values()].map(p => ({...p, label: `${p.label} (${p.n})`}))) : '';
            out.innerHTML = list.length ? `${map ? `<div class="h-l22-svg" data-sc-map>${map}</div>` : `<p class="h-l21-note">${esc(i18n('Pas de carte : les lieux de ces écoles n’ont pas encore de position (latitude, longitude).'))}</p>`}
                ${frise(list) ? `<div class="h-l22-svg" data-sc-frise>${frise(list)}</div>` : ''}
                <table class="h-l22-table" data-sc-table><thead><tr><th>${esc(i18n('Qui'))}</th><th>${esc(i18n('École ou diplôme'))}</th><th>${esc(i18n('Où'))}</th><th>${esc(i18n('Quand'))}</th></tr></thead><tbody>${list.slice().sort((a, b) => (a.from || 9999) - (b.from || 9999)).map(r => `<tr><td>${esc(T.name(r.p))}</td><td>${esc((STYPE[r.stype] || [r.kind === 'diploma' ? '🎓' : '🏫'])[0])} ${esc(r.title || r.school)}${r.school && r.title && r.school !== r.title ? `<br><small>${esc(r.school)}</small>` : ''}${r.level ? `<br><small>${esc(r.level)}</small>` : ''}</td><td>${esc(r.plName)}</td><td>${esc(r.date || (r.from ? `${r.from}${r.to && r.to !== r.from ? ' – ' + r.to : ''}` : ''))}</td></tr>`).join('')}</tbody></table>`
                : T.empty(i18n('Rien avec ces choix.'), {icon: '🏫'}); };
        form.addEventListener('change', draw); form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(z => z.setAttribute('aria-pressed', String(z === b))); draw(); });
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('L’atlas des écoles'), out, '.h-l22-svg svg{width:100%;height:auto;max-height:120mm}.h-l22-table{border-collapse:collapse;width:100%}.h-l22-table td,.h-l22-table th{border:1px solid #999;padding:1mm 2mm;text-align:left;font-size:9pt}')},
            exports: [{icon: '⤓', label: i18n('La carte (SVG)'), name: 'atlas-des-ecoles.svg', make: async () => { const s = out.querySelector('[data-sc-map] svg'); return s ? new XMLSerializer().serializeToString(s) : null; }, media: false},
                {icon: '⤓', label: i18n('La frise (SVG)'), name: 'ecoles-dans-le-temps.svg', make: async () => { const s = out.querySelector('[data-sc-frise] svg'); return s ? new XMLSerializer().serializeToString(s) : null; }, media: false},
                {icon: '📊', label: i18n('Tableau (CSV)'), name: 'ecoles.csv', make: () => X().csv([[i18n('Qui'), i18n('École ou diplôme'), i18n('Où'), i18n('Quand')], ...pick().map(r => [T.name(r.p), r.title || r.school, r.plName, r.date || r.from || ''])])}]});
        draw();
    }
    F.push({key: 'atlas-ecoles', group: 'lieux', icon: '🏫', title: 'L’atlas des écoles', desc: 'Où chacun est allé à l’école, d’après « 🎓 Diplômes et formation » : sur une carte et dans le temps, de l’école du village au diplôme.', render: renderSchools});

    /* ═════════ 💃 7. Le carnet de bal ═════════ */
    const DANCES = [N('Valse'), N('Polka'), N('Java'), N('Bourrée'), N('Mazurka'), N('Quadrille'), N('Scottish'), N('Tango'), N('Paso doble'), N('Charleston'), N('Fox-trot'), N(SENS('Rock', 'rock-n-roll')), N('Slow'), N('Twist')];
    const BAL_STYLE = {noces: N('Bal de noces'), guinguette: N('Guinguette'), salon: N('Bal du samedi soir')};
    async function renderBall(host, T) {
        X().css(); host.classList.add('h-l22'); const tr = await T.tree(), ro = X().ro();
        const fams = tr.families.filter(f => H().safe(tr.byId.get(f.a)) && H().safe(tr.byId.get(f.b)));
        const famName = f => T.and([tr.byId.get(f.a), tr.byId.get(f.b)].map(p => T.name(p)));
        const [notes, mine] = await Promise.all([X().get(T, 'notes').then(r => r.rows || []).catch(() => []), T.items('ball').catch(() => [])]);
        const couples = () => fams.map(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b), evs = (tr.evBy.get('f' + f.id) || []).filter(e => e.what);
            const nt = notes.filter(n => (n.type === 'family' && n.id === f.id) || (n.type === 'person' && (n.id === f.a || n.id === f.b)));
            const kept = mine.filter(m => Number(m.data?.fam) === f.id);
            return {f, a, b, evs, nt, kept}; }).filter(c => c.f.my || c.evs.length || c.nt.length || c.kept.length).sort((x, y) => (x.f.my || 9999) - (y.f.my || 9999));
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Les bals, les fêtes et les noces où les couples se sont rencontrés ou mariés, en carnet de bal à l’ancienne : la date, le lieu, la danse, et ce qu’on en raconte (notes des fiches, et ce que tu ajoutes ici). Seulement des couples disparus.'))}</p>
            ${ro || !fams.length ? '' : `<form class="h-l21-panel h-l21-form h-tr-noprint" data-bal-form><label>${esc(i18n('Le couple'))}<select name="fam" required><option value="">${esc(i18n('(couple)'))}</option>${fams.map(f => `<option value="${f.id}">${esc(famName(f))}${f.my ? ` (${f.my})` : ''}</option>`).join('')}</select></label>
                <label>${esc(i18n('Où'))}<input name="where" maxlength="80" placeholder="${esc(i18n('Au bal de la fête du village'))}"></label><label>${esc(i18n('Quand'))}<input name="when" maxlength="40" placeholder="${esc(i18n('été 1922'))}"></label>
                <label>${esc(i18n('La danse'))}<input name="dance" maxlength="40" list="l22-dances"><datalist id="l22-dances">${DANCES.map(d => `<option>${esc(i18n(d))}</option>`).join('')}</datalist></label>
                <label class="h-l21t-wide">${esc(i18n('Ce qu’on raconte'))}<textarea name="story" rows="2" maxlength="800" required placeholder="${esc(i18n('Il l’a invitée trois fois avant qu’elle accepte…'))}"></textarea></label><button class="button" type="submit">${esc(i18n('＋ Ajouter au carnet'))}</button></form>`}
            <div data-bal-kept></div>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le style'))}</span>${H().seg('style', Object.entries(BAL_STYLE).map(([k, l]) => [k, i18n(l)]), 'noces')}</div>
                <label class="checkbox-line"><input type="checkbox" name="told"> ${esc(i18n('Seulement les couples avec une histoire'))}</label>${X().colorSlot('ink', i18n('La couleur'), '#8a1c3b')}`,
            draw: form => {
                const ink = X().color(form, 'ink', '#8a1c3b'), style = H().segVal(form, 'style') || 'noces', r = H().r, x = H().x;
                const list = couples().filter(cp => !form.elements.told.checked || cp.nt.length || cp.kept.length || cp.evs.length);
                if (!list.length) return {empty: T.empty(i18n('Aucun couple à mettre dans le carnet'), {icon: '💃', hint: i18n('Il faut des couples disparus avec une date de mariage, une note ou une histoire ajoutée ici.')})};
                const card = cp => (cx, cy) => { const k = cp.kept[0]?.data || {}, place = T.place(tr, cp.f.mplace), story = [cp.kept.map(m => m.body).join(' '), ...cp.nt.map(n => n.text || n.title), ...cp.evs.map(e => e.what)].filter(Boolean).join(' · ');
                    const head = style === 'guinguette' ? '♪ ' + i18n('Guinguette') + ' ♪' : style === 'salon' ? i18n('Bal du samedi soir') : i18n('Carnet de bal');
                    return `<g><rect x="${cx}" y="${cy}" width="95" height="136" fill="#fffdf7" stroke="${ink}" stroke-width="0.8"/><rect x="${r(cx + 3)}" y="${r(cy + 3)}" width="89" height="130" fill="none" stroke="${ink}" stroke-width="0.3" stroke-dasharray="${style === 'guinguette' ? '1.5 1' : 'none'}"/>
                        <text x="${r(cx + 47.5)}" y="${r(cy + 14)}" text-anchor="middle" font-size="6" font-style="italic" fill="${ink}">${x(head)}</text><line x1="${r(cx + 20)}" y1="${r(cy + 18)}" x2="${r(cx + 75)}" y2="${r(cy + 18)}" stroke="${ink}" stroke-width="0.3"/>
                        ${H().lines(r(cx + 47.5), r(cy + 28), H().wrap(T.name(cp.a), 30).slice(0, 2), 4.4, 1.2, 'text-anchor="middle" font-weight="700" fill="#111"')}<text x="${r(cx + 47.5)}" y="${r(cy + 41)}" text-anchor="middle" font-size="4" fill="${ink}">&amp;</text>
                        ${H().lines(r(cx + 47.5), r(cy + 48), H().wrap(T.name(cp.b), 30).slice(0, 2), 4.4, 1.2, 'text-anchor="middle" font-weight="700" fill="#111"')}
                        <text x="${r(cx + 8)}" y="${r(cy + 64)}" font-size="3.5" fill="#333">${x(Q(`${i18n('Où')} : ${k.where || place || '…'}`, 46))}</text><text x="${r(cx + 8)}" y="${r(cy + 70)}" font-size="3.5" fill="#333">${x(Q(`${i18n('Quand')} : ${k.when || T.dateFr(cp.f.md, cp.f.my) || '…'}`, 46))}</text>
                        <text x="${r(cx + 8)}" y="${r(cy + 76)}" font-size="3.5" fill="#333">${x(Q(`${i18n('La danse')} : ${k.dance || '…'}`, 46))}</text>
                        ${H().lines(r(cx + 8), r(cy + 85), H().wrap(story || i18n('Les noces de {names}.', {names: T.and([X().first(cp.a), X().first(cp.b)])}), 46).slice(0, 9), 3.3, 1.3, `font-style="italic" fill="${ink}"`)}
                        <text x="${r(cx + 47.5)}" y="${r(cy + 131)}" text-anchor="middle" font-size="2.8" fill="#777">${x(cp.f.my ? String(cp.f.my) : '')}</text></g>`; };
                return {pages: X().sheet(list.map(card), 2, 2, 95, 136), title: i18n('Le carnet de bal de la famille'), name: 'carnet-de-bal'};
            }});
        const keptEl = host.querySelector('[data-bal-kept]');
        const drawKept = () => { keptEl.innerHTML = mine.length ? `<ul class="h-l21-list h-tr-noprint">${mine.map(m => { const f = fams.find(z => z.id === Number(m.data?.fam)); return f ? `<li>💃 <b>${esc(famName(f))}</b> · ${esc([m.data?.where, m.data?.when, m.data?.dance].filter(Boolean).join(' · '))}<br><small>${esc(m.body)}</small>${ro ? '' : ` <button type="button" class="h-tr-link" data-bal-del="${m.id}">${esc(i18n('Supprimer'))}</button>`}</li>` : ''; }).join('')}</ul>` : ''; };
        const reload = async () => { mine.splice(0, mine.length, ...(await T.items('ball').catch(() => []))); drawKept(); await c.redraw(); };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-bal-form]'); if (!f) return; e.preventDefault(); const el = f.elements, fam = fams.find(z => z.id === Number(el.fam.value));
            if (!fam) return T.fail(el.fam, i18n('Choisis le couple.')); if (!el.story.value.trim()) return T.fail(el.story, i18n('Ce champ est à remplir.'));
            await T.save({kind: 'ball', title: famName(fam).slice(0, 290), body: el.story.value.trim(), person_id: fam.a, data: {fam: fam.id, where: el.where.value.trim(), when: el.when.value.trim(), dance: el.dance.value.trim()}});
            f.reset(); T.toast(i18n('Gardé.'), 'success'); await reload(); });
        host.addEventListener('click', e => { const d = e.target.closest('[data-bal-del]'); if (d) T.removeUndo(Number(d.dataset.balDel), {after: reload}); });
        drawKept(); X().setup(c.form, 'carnet-bal');
    }
    F.push({key: 'carnet-bal', group: 'memoire', icon: '💃', title: 'Le carnet de bal', desc: 'Les bals, les fêtes et les noces où les couples se sont rencontrés : la date, le lieu, la danse et ce qu’on en raconte, en carnet à l’ancienne.', render: renderBall});

    /* ═════════ 📖 8. Le livre d'or de la maison de famille ═════════ */
    async function renderGuestbook(host, T) {
        X().css(); host.classList.add('h-l22');
        if (X().kiosk()) return ext.L21t.noKiosk(host, T);
        const tr = await T.tree(), houses = (await T.api('houses').catch(() => null))?.items || [], ro = X().ro(), people = tr.people.filter(H().safe);
        const pr = X().pref('livre-or'), hName = h => h.name || i18n('Maison de famille');
        const draw = async () => {
            const items = await T.items('guestbook').catch(() => []), cur = String(X().pref('livre-or').house ?? pr.house ?? (houses[0] ? houses[0].id : 'free'));
            const curName = cur === 'free' ? (X().pref('livre-or').free || i18n('La maison de famille')) : hName(houses.find(h => String(h.id) === cur) || {});
            const list = items.filter(x => String(x.data?.house ?? 'free') === cur && (cur !== 'free' || (x.data?.house_name || '') === curName)).sort((a, b) => String(a.data?.when || a.created_at).localeCompare(String(b.data?.when || b.created_at)));
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Chacun écrit un souvenir de la maison de famille, avec une photo s’il en a une : les vacances, les odeurs, les repas, les bêtises. Tout est gardé dans la base ; une page supprimée revient avec ↶ Annuler.'))}</p>
                <div class="h-l21-panel h-l21-form h-tr-noprint"><label>${esc(i18n('La maison'))}<select data-gb-house>${houses.map(h => `<option value="${h.id}"${String(h.id) === cur ? ' selected' : ''}>${esc(hName(h))}${h.place ? ` — ${esc(h.place)}` : ''}</option>`).join('')}<option value="free"${cur === 'free' ? ' selected' : ''}>${esc(i18n('Une maison sans fiche Maison…'))}</option></select></label>
                    ${cur === 'free' ? `<label>${esc(i18n('Son nom'))}<input data-gb-free maxlength="80" value="${esc(curName)}"></label>` : ''}</div>
                ${ro ? '' : `<form class="h-l21-panel h-l21-form h-tr-noprint" data-gb-form><label>${esc(i18n('Écrit par'))}<input name="author" maxlength="60" required placeholder="${esc(i18n('Ton prénom'))}"></label><label>${esc(i18n('L’époque du souvenir'))}<input name="when" maxlength="40" placeholder="${esc(i18n('les étés 1975'))}"></label>
                    <label>${esc(i18n('Un souvenir de (facultatif)'))}<select name="person"><option value="">${esc(i18n('(personne)'))}</option>${H().personOptions(T, people, null)}</select></label>
                    <label class="h-l21t-wide">${esc(i18n('Le souvenir'))}<textarea name="text" rows="3" maxlength="3000" required placeholder="${esc(i18n('L’odeur des confitures dans la cuisine…'))}"></textarea></label><label>${esc(i18n('Une photo (facultatif)'))}<input type="file" name="file" accept="image/*"></label><button class="button" type="submit">${esc(i18n('＋ Signer le livre d’or'))}</button></form>`}
                <div data-gb-book>${list.length ? `<h3>📖 ${esc(i18n('Le livre d’or de « {name} »', {name: curName}))}</h3><div class="h-l22-cards">${list.map(x => { const p = tr.byId.get(x.person_id);
                    return `<figure class="h-l22-card" style="margin:0;background:#fffaf0;color:#111" data-gb="${x.id}">${x.data?.file ? `<img src="media/${encodeURIComponent(x.data.file)}" alt="${esc(x.data?.when || '')}" style="width:100%;max-height:180px;object-fit:cover;display:block;border:2px solid #111" loading="lazy">` : ''}
                        <blockquote style="margin:8px 0;font-family:Georgia,serif;font-style:italic">${esc(x.body)}</blockquote><figcaption>— ${esc(x.data?.author || '')}${x.data?.when ? `, ${esc(x.data.when)}` : ''}${p && H().safe(p) ? `<br><small>${esc(i18n('Un souvenir de {name}', {name: T.name(p)}))}</small>` : ''}</figcaption>${ro ? '' : ` <button type="button" class="h-tr-link h-tr-noprint" data-gb-del="${x.id}">${esc(i18n('Supprimer'))}</button>`}</figure>`; }).join('')}</div>`
                    : T.empty(i18n('Le livre d’or est encore vide'), {icon: '📖', hint: i18n('Écris le premier souvenir de cette maison.')})}</div>`;
            const book = host.querySelector('[data-gb-book]');
            T.actions(host, {print: list.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Le livre d’or de « {name} »', {name: curName}), book, '.h-l22-cards{display:grid;grid-template-columns:1fr 1fr;gap:5mm}figure{margin:0;border:1px solid #999;padding:4mm;break-inside:avoid;background:#fffaf0}figure img{width:100%;max-height:60mm;object-fit:cover}')} : null});
            return {cur, curName};
        };
        let state = await draw();
        host.addEventListener('change', async e => { if (e.target.matches('[data-gb-house]')) { X().setPref('livre-or', {...X().pref('livre-or'), house: e.target.value}); state = await draw(); } else if (e.target.matches('[data-gb-free]')) { X().setPref('livre-or', {...X().pref('livre-or'), free: e.target.value.trim()}); state = await draw(); } });
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-gb-form]'); if (!f) return; e.preventDefault(); const el = f.elements, file = el.file.files[0];
            if (!el.author.value.trim()) return T.fail(el.author, i18n('Ce champ est à remplir.')); if (!el.text.value.trim()) return T.fail(el.text, i18n('Ce champ est à remplir.'));
            const btn = f.querySelector('[type=submit]'); btn.disabled = true;
            try {
                let m = null; if (file) m = await T.upload(file, 'image', i18n('Le livre d’or de « {name} »', {name: state.curName}), file.name || 'photo.jpg');
                await T.save({kind: 'guestbook', title: `${state.curName} — ${el.author.value.trim()}`.slice(0, 290), body: el.text.value.trim(), person_id: Number(el.person.value) || null,
                    data: {house: state.cur === 'free' ? 'free' : Number(state.cur), house_name: state.curName, author: el.author.value.trim(), when: el.when.value.trim(), media_id: m?.media_id || null, file: m?.filename || ''}});
                T.toast(i18n('Merci : le souvenir est dans le livre d’or.'), 'success'); state = await draw();
            } catch (err) { btn.disabled = false; T.toast(err.message || String(err), 'error'); } });
        host.addEventListener('click', e => { const d = e.target.closest('[data-gb-del]'); if (d) T.removeUndo(Number(d.dataset.gbDel), {msg: i18n('Page retirée du livre d’or (la photo reste dans les médias).'), after: async () => { state = await draw(); }}); });
    }
    F.push({key: 'livre-or-maison', group: 'memoire', icon: '📖', title: 'Le livre d’or de la maison de famille', desc: 'Chacun écrit un souvenir de la maison, avec une photo : un livre d’or gardé dans la base, à imprimer pour la prochaine réunion.', render: renderGuestbook});
    ext.tresorRelated['livre-or-maison'] = [[i18n('🏠 La maison de famille'), () => ext.tresors.open('maison-famille')]];

    /* ═════════ 🗺 9. « Qui habitait là ? » ═════════ */
    /** les villages à jouer : {id, name, houses: [{key, label, street, people: Set}]} — adresses des résidences, maisons de l'outil Maison */
    const villages = (T, tr, homes, houses) => {
        const by = new Map(), get = id => { if (!by.has(id)) by.set(id, {id, name: T.place(tr, id) || i18n('Le village'), houses: new Map()}); return by.get(id); };
        const put = (plId, label, pid) => { const p = tr.byId.get(pid); if (!H().play(p)) return; const v = get(plId), k = X().norm(label) || 'x'; if (!v.houses.has(k)) v.houses.set(k, {key: k, label, street: label.replace(/^\s*\d+\s*(bis|ter)?\s*,?\s*/i, '').trim(), people: new Set()}); v.houses.get(k).people.add(pid); };
        homes.forEach(h => { if (h.place_id && h.address) put(h.place_id, h.address, h.pid); });
        houses.forEach(h => { if (h.place_id) (h.links?.people || []).forEach(x => put(h.place_id, h.name || i18n('Maison de famille'), Number(x.id))); });
        const out = [...by.values()].map(v => ({...v, houses: [...v.houses.values()]})).filter(v => v.houses.length >= 2);
        if (out.length) return out;
        // pas assez d'adresses : les communes de la famille deviennent les « maisons » (la carte de la région)
        const com = new Map(); homes.concat(tr.people.filter(H().play).map(p => ({pid: p.id, place_id: p.bplace}))).forEach(h => { const p = tr.byId.get(h.pid), pl = tr.places[h.place_id]; if (!H().play(p) || !pl) return; if (!com.has(h.place_id)) com.set(h.place_id, {key: 'c' + h.place_id, label: pl.name, street: '', lat: pl.lat, lng: pl.lng, people: new Set()}); com.get(h.place_id).people.add(p.id); });
        const hs = [...com.values()].sort((a, b) => b.people.size - a.people.size).slice(0, 8);
        return hs.length >= 2 ? [{id: 0, name: i18n('Les communes de la famille'), houses: hs, region: true}] : [];
    };
    async function renderWhoLived(host, T) {
        X().css(); host.classList.add('h-l22'); const tr = await T.tree();
        const [homes, houses] = await Promise.all([X().get(T, 'homes').then(r => r.rows || []).catch(() => []), T.api('houses').then(r => r.items || []).catch(() => [])]);
        const vs = villages(T, tr, homes, houses);
        if (!vs.length) { host.innerHTML = T.empty(i18n('Pas encore assez d’adresses pour jouer'), {icon: '🗺', hint: i18n('Il faut des résidences ou des recensements avec une adresse, ou des maisons de l’outil Maison avec leurs habitants.')}); return; }
        let cur = vs.find(v => String(v.id) === String(X().pref('qui-habitait').village)) || vs[0], round = [], placed = new Map(), sel = null, checked = false, seed = Date.now() % 100000;
        const newRound = () => { const R = T.rng(seed), all = []; cur.houses.forEach(h => [...h.people].slice(0, 3).forEach(pid => all.push(pid))); round = [...new Set(all)].map(id => ({id, r: R()})).sort((a, b) => a.r - b.r).slice(0, 12).map(z => tr.byId.get(z.id)); placed = new Map(); sel = null; checked = false; };
        const ok = (pid, hk) => cur.houses.find(h => h.key === hk)?.people.has(pid);
        const planSvg = (forPrint = false) => { const hs = cur.houses.slice(0, 16), W = 900, x = H().x;
            const pos = cur.region && hs.every(h => Number.isFinite(h.lat)) ? (() => { const la = hs.map(h => h.lat), lo = hs.map(h => h.lng), a = Math.min(...la), b = Math.max(...la), c = Math.min(...lo), d = Math.max(...lo); return hs.map(h => [80 + (d > c ? (h.lng - c) / (d - c) : 0.5) * (W - 260), 60 + (b > a ? (b - h.lat) / (b - a) : 0.5) * 300]); })()
                : hs.map((h, i) => [40 + (i % 4) * 215, 40 + Math.floor(i / 4) * 150 + (i % 2) * 18]);
            const Hh = Math.max(...pos.map(p => p[1])) + 150;
            let s = cur.region ? '' : [...new Set(hs.map(h => h.street))].length ? `<rect x="0" y="${H().r(Hh / 2 - 6)}" width="${W}" height="12" fill="#ddd"/>` : '';
            hs.forEach((h, i) => { const [hx, hy] = pos[i], names = forPrint ? [] : [...placed].filter(([, k]) => k === h.key).map(([pid]) => tr.byId.get(pid)), good = checked && names.length && names.every(p => ok(p.id, h.key));
                s += `<g data-qh-house="${esc(h.key)}" role="button" tabindex="0" style="cursor:pointer" aria-label="${esc(h.label)}"><path d="M${hx},${hy + 40} L${hx + 85},${hy} L${hx + 170},${hy + 40} Z" fill="#b3261e" stroke="#111" stroke-width="2"/><rect x="${hx + 12}" y="${hy + 40}" width="146" height="82" fill="${checked && names.length ? (good ? '#dff3e3' : '#fde2e2') : '#fffaf0'}" stroke="#111" stroke-width="2"/>
                    <text x="${hx + 85}" y="${hy + 32}" text-anchor="middle" font-size="12" fill="#fff" font-weight="700">${x(Q(h.label, 24))}</text>${names.map((p, k) => `<text x="${hx + 85}" y="${hy + 60 + k * 16}" text-anchor="middle" font-size="12.5" fill="#111">${x(Q(T.name(p), 24))}</text>`).join('')}${forPrint ? `<rect x="${hx + 22}" y="${hy + 58}" width="126" height="50" fill="none" stroke="#999" stroke-dasharray="4 3"/>` : ''}</g>`; });
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" font-family="system-ui,sans-serif" role="img" aria-label="${esc(cur.name)}"><rect width="${W}" height="${Hh}" fill="#eef4e4"/>${s}<text x="${W - 10}" y="${Hh - 10}" text-anchor="end" font-size="12" fill="#555">${x(cur.region ? i18n('Plan simplifié (position des communes)') : i18n('Plan imaginaire : les maisons d’après leurs adresses'))}</text></svg>`; };
        const draw = () => { const nOk = [...placed].filter(([pid, k]) => ok(pid, k)).length;
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les ancêtres ont habité ces maisons (d’après les résidences, les recensements, les adresses et l’outil Maison). Choisis un nom, puis la maison où il ou elle a vécu. Ensuite : ✓ Vérifier.'))}</p>
                <div class="h-l21-panel h-l21-form h-tr-noprint">${vs.length > 1 ? `<label>${esc(i18n('Le village'))}<select data-qh-village>${vs.map(v => `<option value="${v.id}"${v === cur ? ' selected' : ''}>${esc(v.name)} (${v.houses.length})</option>`).join('')}</select></label>` : `<b>${esc(cur.name)}</b>`}</div>
                <div class="h-l22-chips" data-qh-chips>${round.map(p => `<button type="button" class="h-l22-chip" data-qh-chip="${p.id}" aria-pressed="${sel === p.id}">${placed.has(p.id) ? '📍 ' : ''}${esc(T.name(p))} <small>${esc(T.life(p))}</small></button>`).join('')}</div>
                <div class="h-l22-svg" data-qh-plan>${planSvg()}</div>
                ${checked ? `<p class="h-l21-big" data-qh-score>${esc(i18n('{n} sur {total} bien placés', {n: String(nOk), total: String(round.length)}))}</p>` : ''}
                <div class="h-l22-row h-tr-noprint"><button type="button" class="button" data-qh-check${placed.size ? '' : ' disabled'}>${esc(i18n('✓ Vérifier'))}</button><button type="button" class="button secondary" data-qh-reset>${esc(i18n('↺ Recommencer'))}</button></div>`; };
        const printPages = () => { const x = H().x, r = H().r, svg = planSvg(true);
            const plan = H().a4(`<text x="148" y="14" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Qui habitait là ? — {name}', {name: cur.name}))}</text>${svg.replace('<svg ', '<svg x="10" y="20" width="277" height="180" ')}`, true);
            const tags = round.map((p, i) => { const cx = 14 + (i % 4) * 68, cy = 26 + Math.floor(i / 4) * 24; return `<rect x="${cx}" y="${cy}" width="64" height="20" fill="#fff" stroke="#111" stroke-width="0.4" stroke-dasharray="1.5 1"/><text x="${r(cx + 32)}" y="${r(cy + 9)}" text-anchor="middle" font-size="3.8" font-weight="700">${x(Q(T.name(p), 32))}</text><text x="${r(cx + 32)}" y="${r(cy + 15.5)}" text-anchor="middle" font-size="3" fill="#555">${x(T.life(p))}</text>`; }).join('');
            const sol = round.map((p, i) => `<text x="14" y="${r(110 + i * 7)}" font-size="3.4">${x(Q(`${T.name(p)} → ${cur.houses.filter(h => h.people.has(p.id)).map(h => h.label).join(' / ')}`, 150))}</text>`).join('');
            return [plan, H().a4(`<text x="148" y="16" text-anchor="middle" font-size="6" font-weight="700">${x(i18n('Les étiquettes à découper'))}</text>${tags}<text x="14" y="102" font-size="4.2" font-weight="700">${x(i18n('La solution (à plier en dessous)'))}</text><line x1="10" y1="96" x2="287" y2="96" stroke="#999" stroke-dasharray="2 1.5" stroke-width="0.3"/>${sol}`, true)]; };
        host.addEventListener('change', e => { if (!e.target.matches('[data-qh-village]')) return; cur = vs.find(v => String(v.id) === e.target.value) || vs[0]; X().setPref('qui-habitait', {village: cur.id}); newRound(); draw(); });
        const pickHouse = g => { if (!sel || checked) return; placed.set(sel, g.dataset.qhHouse); sel = null; draw(); };
        host.addEventListener('click', e => { const ch = e.target.closest('[data-qh-chip]'); if (ch) { if (checked) return; sel = sel === Number(ch.dataset.qhChip) ? null : Number(ch.dataset.qhChip); draw(); return; }
            const g = e.target.closest('[data-qh-house]'); if (g) return pickHouse(g);
            if (e.target.closest('[data-qh-check]')) { checked = true; draw(); return; }
            if (e.target.closest('[data-qh-reset]')) { seed = Date.now() % 100000; newRound(); draw(); } });
        host.addEventListener('keydown', e => { const g = e.target.closest?.('[data-qh-house]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickHouse(g); } });
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Le plan, les étiquettes à découper et la solution'), run: () => H().print(i18n('Qui habitait là ?'), printPages(), true)},
            exports: [{icon: '⤓', label: i18n('Le plan (SVG)'), name: 'qui-habitait-la.svg', make: async () => planSvg(true), media: false}]});
        newRound(); draw();
    }
    ext.L22bVillages = villages; // 🛣 lot 31 : le tapis de jeu du village reprend ce même plan simplifié (jamais un fond de carte)
    F.push({key: 'qui-habitait', group: 'jouer', icon: '🗺', title: '« Qui habitait là ? »', desc: 'Un jeu sur le plan du village : place chaque ancêtre dans la bonne maison, d’après les résidences, les recensements et les adresses.', render: renderWhoLived});
    ext.tresorRelated['qui-habitait'] = [[i18n('🏡 Les maisons dans le temps'), () => ext.tresors.open('maisons')]];

    /* ═════════ 🛣 10. Les rues à notre nom ═════════ */
    const SRC = {ban: ['🏘', N('Base Adresse Nationale'), 'https://adresse.data.gouv.fr', N('Licence Ouverte 2.0 (Etalab)')], addr: ['📝', N('Anciens noms de rues notés à la main'), '', ''],
        bdtopo: ['🏘️', N('IGN — BD TOPO® (lieux-dits)'), 'https://www.data.gouv.fr/datasets/bd-topo-r', N('Licence Ouverte Etalab 2.0')], dicotopo: ['📜', N('DicoTopo — Dictionnaire topographique de la France'), 'https://dicotopo.cths.fr', N('Licence Ouverte 2.0')]};
    const KIND = {rue: N('Rue'), 'ancienne rue': N('Ancienne rue'), 'lieu-dit': N('Lieu-dit'), 'lieu ancien': N('Ancien nom de lieu')};
    async function renderStreets(host, T) {
        X().css(); host.classList.add('h-l22'); host.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture…')) : '…';
        const d = await X().get(T, 'streets').catch(err => ({error: err.message})), rows = d?.rows || [], have = d?.have || {ban: 0, lieuxdits: [], dicotopo: []};
        const src = k => { const [ic, l, url, lic] = SRC[k]; return `${ic} ${esc(i18n(l))}${url ? ` ${H().src(url, lic ? i18n(lic) : url.replace(/^https:\/\//, ''))}` : ''}`; };
        const status = `<div class="h-l21-panel h-tr-noprint" data-rn-status><h3 style="margin:0 0 6px">${esc(i18n('Où l’app a cherché (données déjà installées, rien n’est demandé à un site)'))}</h3><ul class="h-l21-list">
            <li>${src('ban')} — ${have.ban ? esc(i18n('{n} communes lues', {n: String(have.ban)})) : esc(i18n('aucune commune lue pour l’instant : les rues d’une commune sont lues depuis 🗺️ Plan des adresses (Listes › Dépouillements), une commune à la fois.'))}</li>
            <li>${src('bdtopo')} — ${have.lieuxdits?.length ? esc(i18n('installés : {list}', {list: have.lieuxdits.join(', ')})) : `<span data-rn-noinstall>${esc(i18n('pas installés.'))}</span> ${ext.lieuxPatrimoine?.openSettings ? `<button type="button" class="button small" data-rn-install>${esc(i18n('📦 Installer les packs « Lieux-dits »'))}</button>` : ''}`}</li>
            <li>${src('dicotopo')} — ${have.dicotopo?.length ? esc(i18n('départements de la famille couverts : {list}', {list: have.dicotopo.join(', ')})) : esc(i18n('aucun département de la famille n’est couvert'))}</li></ul>
            ${d?.surnames?.length ? `<p class="h-l21-note">${esc(i18n('Noms cherchés : {list}', {list: d.surnames.slice(0, 20).join(', ')}))}</p>` : ''}</div>`;
        const pr = X().pref('rues-nom');
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les rues, les lieux-dits et les anciens noms de lieux qui portent un nom de la famille. Une rue « MAZAUD » ne veut pas dire qu’elle a été nommée pour un ancêtre : c’est une piste à vérifier.'))}</p>${status}
            ${rows.length ? `<div class="h-l21-panel h-tr-noprint">${H().seg('kind', [['all', i18n('Tout ({n})', {n: String(rows.length)})], ...Object.entries(KIND).filter(([k]) => rows.some(r => r.kind === k)).map(([k, l]) => [k, `${i18n(l)} (${rows.filter(r => r.kind === k).length})`])], pr.kind || 'all')}</div>` : ''}
            <div data-rn-out></div>`;
        const out = host.querySelector('[data-rn-out]');
        const pick = () => { const k = host.querySelector('[data-seg="kind"] [aria-pressed="true"]')?.dataset.v || 'all'; return rows.filter(r => k === 'all' || r.kind === k); };
        const draw = () => { const list = pick(), pts = list.filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lon)).slice(0, 60);
            out.innerHTML = list.length ? `${pts.length ? `<div class="h-l22-svg" data-rn-map>${H().mapSvg(pts.map(r => ({lat: r.lat, lng: r.lon, label: Q(r.name, 28)})))}</div>` : ''}
                <table class="h-l22-table" data-rn-table><thead><tr><th>${esc(i18n('Le nom'))}</th><th>${esc(i18n('Sorte'))}</th><th>${esc(i18n('Commune'))}</th><th>${esc(i18n('Source'))}</th></tr></thead><tbody>${list.map(r => `<tr><td><b>${esc(r.name)}</b><br><small>${esc(i18n('nom {name}', {name: r.surname}))}</small>${r.desc ? `<br><small>${esc(r.desc)}</small>` : ''}</td><td>${esc(i18n(KIND[r.kind] || r.kind))}</td><td>${esc(r.commune)}${r.dep ? ` (${esc(r.dep)})` : ''}</td><td>${esc(SRC[r.src]?.[0] || '')} ${r.url ? H().src(r.url, i18n(SRC[r.src]?.[1] || '')) : esc(i18n(SRC[r.src]?.[1] || ''))}</td></tr>`).join('')}</tbody></table>
                <p class="h-l21-note">${['ban', 'bdtopo', 'dicotopo'].filter(k => list.some(r => r.src === k)).map(src).join(' · ')}</p>`
                : T.empty(d?.error ? i18n('Impossible de lire : {err}', {err: d.error}) : i18n('Aucune rue ni aucun lieu à un nom de la famille dans les données installées'), {icon: '🛣', hint: i18n('Installe les packs « Lieux-dits » des départements de la famille, ou lis les rues d’une commune dans 🗺️ Plan des adresses.')});
            T.actions(host, {print: list.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les rues à notre nom'), out, '.h-l22-svg svg{width:100%;height:auto;max-height:110mm}.h-l22-table{border-collapse:collapse;width:100%}.h-l22-table td,.h-l22-table th{border:1px solid #999;padding:1mm 2mm;text-align:left;font-size:9pt}')} : null,
                exports: list.length ? [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'rues-a-notre-nom.csv', make: () => X().csv([[i18n('Le nom'), i18n('Sorte'), i18n('Commune'), i18n('Source'), 'lat', 'lon', ''], ...list.map(r => [r.name, i18n(KIND[r.kind] || r.kind), r.commune, i18n(SRC[r.src]?.[1] || ''), r.lat ?? '', r.lon ?? '', r.url || SRC[r.src]?.[2] || ''])])}] : []}); };
        host.addEventListener('click', e => { if (e.target.closest('[data-rn-install]')) { ext.lieuxPatrimoine.openSettings(); return; }
            const b = e.target.closest('[data-seg="kind"] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(z => z.setAttribute('aria-pressed', String(z === b))); X().setPref('rues-nom', {kind: b.dataset.v}); draw(); });
        draw();
    }
    F.push({key: 'rues-nom', group: 'lieux', icon: '🛣', title: 'Les rues à notre nom', desc: 'Les rues, les lieux-dits et les anciens noms de lieux qui portent un nom de la famille, dans les données déjà installées (sources ↗).', render: renderStreets});

    /* ═════════ 🌿 11. Les remèdes de grand-mère ═════════ */
    const WARN = N('⚠️ À ne pas suivre comme un conseil médical. Ces remèdes sont des souvenirs de famille, notés pour l’histoire : certaines plantes sont toxiques, et ce qui se faisait autrefois peut être dangereux. Pour se soigner, on demande à un médecin ou à un pharmacien.');
    async function renderRemedies(host, T) {
        X().css(); host.classList.add('h-l22'); const tr = await T.tree(), ro = X().ro(), people = tr.people.filter(H().safe);
        const draw = async () => {
            const [mine, fiche] = await Promise.all([T.items('remedy').catch(() => []), X().get(T, 'remedies').then(r => r.rows || []).catch(() => [])]);
            const all = [...mine.filter(m => !m.person_id || H().safe(tr.byId.get(m.person_id))).map(m => ({id: m.id, mine: true, name: m.title, pid: m.person_id, forwhat: m.data?.forwhat || '', ingredients: m.data?.ingredients || '', steps: m.body, region: m.data?.region || '', story: m.data?.story || ''})),
                ...fiche.filter(f => H().safe(tr.byId.get(f.pid))).map(f => ({...f, mine: false, forwhat: '', story: ''}))].sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr'));
            host.innerHTML = `<div class="h-l22-warn" role="note" data-remede-warn>${esc(i18n(WARN))}</div>
                <p class="h-l21-note">${esc(i18n('Le carnet des remèdes de la famille : ceux que tu notes ici, et ceux des fiches (bloc « 🍽 Recettes et savoir-faire », sorte « remède de grand-mère »).'))}</p>
                ${ro ? '' : `<form class="h-l21-panel h-l21-form h-tr-noprint" data-rem-form><label>${esc(i18n('Le remède'))}<input name="name" maxlength="80" required placeholder="${esc(i18n('Le grog de mémé'))}"></label><label>${esc(i18n('Contre quoi'))}<input name="forwhat" maxlength="80" placeholder="${esc(i18n('le rhume'))}"></label>
                    <label>${esc(i18n('Qui le faisait'))}<select name="person"><option value="">${esc(i18n('(personne)'))}</option>${H().personOptions(T, people, null)}</select></label><label>${esc(i18n('Région'))}<input name="region" maxlength="60"></label>
                    <label class="h-l21t-wide">${esc(i18n('Ingrédients'))}<textarea name="ingredients" rows="2" maxlength="1500"></textarea></label><label class="h-l21t-wide">${esc(i18n('Comment on le préparait'))}<textarea name="steps" rows="3" maxlength="3000" required></textarea></label>
                    <label class="h-l21t-wide">${esc(i18n('Le souvenir qui va avec'))}<textarea name="story" rows="2" maxlength="1500"></textarea></label><button class="button" type="submit">${esc(i18n('＋ Noter le remède'))}</button></form>`}
                <div data-rem-book>${all.length ? `<div class="h-l22-warn" data-remede-warn-print style="display:none">${esc(i18n(WARN))}</div><div class="h-l22-cards">${all.map(r => { const p = tr.byId.get(r.pid);
                    return `<article class="h-l22-card" style="background:#fbf7ea;color:#111" data-rem="${r.id}"><h4>🌿 ${esc(r.name || i18n('Remède'))}${r.forwhat ? ` <small>· ${esc(i18n('contre {what}', {what: r.forwhat}))}</small>` : ''}</h4>
                        ${p ? `<p style="margin:2px 0"><small>${esc(i18n('Le remède de {name}', {name: T.name(p)}))}${r.region ? ` · ${esc(r.region)}` : ''}</small></p>` : ''}${r.ingredients ? `<p style="margin:4px 0"><b>${esc(i18n('Ingrédients'))}</b> : ${esc(r.ingredients)}</p>` : ''}${r.steps ? `<p style="margin:4px 0;white-space:pre-line">${esc(r.steps)}</p>` : ''}${r.story ? `<p style="margin:4px 0;font-style:italic">${esc(r.story)}</p>` : ''}
                        <small class="h-l22-tag">${esc(r.mine ? i18n('Noté ici') : i18n('Sur la fiche'))}</small>${r.mine && !ro ? ` <button type="button" class="h-tr-link h-tr-noprint" data-rem-del="${r.id}">${esc(i18n('Supprimer'))}</button>` : ''}</article>`; }).join('')}</div>`
                    : T.empty(i18n('Aucun remède noté pour l’instant'), {icon: '🌿', hint: i18n('La tisane de tilleul, le cataplasme de moutarde, le miel au citron… comme on les racontait, pour s’en souvenir.')})}</div>`;
            const book = host.querySelector('[data-rem-book]');
            T.actions(host, {print: all.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les remèdes de grand-mère'), book, '.h-l22-warn{display:block!important;border:2px solid #111;padding:3mm;font-weight:700;margin:0 0 5mm}.h-l22-cards{display:grid;grid-template-columns:1fr 1fr;gap:4mm}article{border:1px solid #999;padding:3mm;break-inside:avoid}.h-l22-tag{font-size:8pt;color:#555}')} : null,
                exports: all.length ? [{icon: '📄', label: i18n('Texte (TXT)'), name: 'remedes-de-grand-mere.txt', make: () => new Blob([[i18n(WARN), '', ...all.map(r => [r.name, r.forwhat, r.ingredients, r.steps, r.story].filter(Boolean).join('\n'))].join('\n\n')], {type: 'text/plain;charset=utf-8'})}] : []});
        };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-rem-form]'); if (!f) return; e.preventDefault(); const el = f.elements;
            if (!el.name.value.trim()) return T.fail(el.name, i18n('Ce champ est à remplir.')); if (!el.steps.value.trim()) return T.fail(el.steps, i18n('Ce champ est à remplir.'));
            await T.save({kind: 'remedy', title: el.name.value.trim(), body: el.steps.value.trim(), person_id: Number(el.person.value) || null, data: {forwhat: el.forwhat.value.trim(), ingredients: el.ingredients.value.trim(), region: el.region.value.trim(), story: el.story.value.trim()}});
            T.toast(i18n('Gardé.'), 'success'); await draw(); });
        host.addEventListener('click', e => { const d = e.target.closest('[data-rem-del]'); if (d) T.removeUndo(Number(d.dataset.remDel), {after: draw}); });
        await draw();
    }
    F.push({key: 'remedes', group: 'memoire', icon: '🌿', title: 'Les remèdes de grand-mère', desc: 'Le carnet des remèdes d’autrefois, comme on les racontait, pour la mémoire : à ne pas suivre comme un conseil médical.', render: renderRemedies});
    ext.tresorRelated.remedes = [[i18n('🥘 Le livre de recettes'), () => ext.tresors.open('recettes')]];
})();
