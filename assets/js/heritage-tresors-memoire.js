/**
 * ✨ Trésors — 🕯️ Garder la mémoire :
 *  - ✉️ Lettres aux descendants (capsule temporelle) : un texte, un son ou une vidéo qui ne s'ouvre qu'à une date — choisie,
 *    ou « aux N ans de » quelqu'un. Scellée, la lettre ne montre que pour qui, de qui et quand (le serveur garde le texte).
 *    Une lettre qu'on vient de sceller s'annule avec ↶ ; en consultation, les lettres scellées sont invisibles et rien ne se modifie.
 *  - 👃 Souvenirs des sens, 🥘 livre de recettes, 🎶 chansons de la famille : une collection commune (formulaire, filtre, recherche),
 *    les deux derniers s'impriment en livre (couverture, sommaire, une page chacun).
 *  - 🎙️ L'entretien guidé : questions par thème lues à voix haute, enregistrement au micro rangé sur la fiche, un repère par question.
 *  - 🕯️ La veillée : en plein écran, les vies d'une branche racontées à voix haute, musique douce synthétisée.
 *  - 🎞 Une vie : le diaporama d'une seule personne (portrait, étapes datées, photos, carte, musique).
 *    « 🎬 Petit film (Studio) » : le même contenu en projet du Studio d'animation (ext.tresorLifeFilm, heritage-tresors-creer2.js).
 *  - 📮 Questionnaire aux anciens : préparer et télécharger un questionnaire, le suivre, importer les réponses (lib/questions_proches.php).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    const P = () => window.LCNDA_PICKER;
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const daysTo = d => Math.ceil((new Date(d + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000);
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const humanWait = n => n <= 0 ? i18n('aujourd’hui') : n < 60 ? (n > 1 ? i18n('dans {n} jours', {n: String(n)}) : i18n('dans {n} jour', {n: String(n)})) : n < 730 ? i18n('dans {n} mois', {n: String(Math.round(n / 30.4))}) : i18n('dans {n} ans', {n: String(Math.round(n / 365.25))});

    /* ── ✉️ Lettres aux descendants ── */
    async function mediaHtml(T, ids) {
        if (!ids?.length) return '';
        const r = await T.api('tresor_media', {ids: ids.join(',')}).catch(() => ({media: []}));
        return (r.media || []).map(m => { const src = `media/${encodeURIComponent(m.filename)}`, t = m.media_type;
            return t === 'audio' ? `<audio controls preload="none" src="${src}"></audio>` : t === 'video' ? `<video controls preload="none" src="${src}" style="max-width:100%"></video>` : `<img src="${src}" alt="${T.esc(m.title || '')}" style="max-width:100%;border-radius:8px">`; }).join('');
    }
    function letterForm(T, it, tr) {
        const d = it?.data || {};
        return `<div class="form-grid">
            <div class="span-2"><span class="pk-lab">${i18n('De la part de (une fiche, ou un nom)')}</span>${P().pickerField({name: 'from', kind: 'person', allowFree: true, value: d.from ?? null})}</div>
            <label class="span-2">${i18n('Pour (ex. « Léa », « mes petits-enfants », « celui qui reprendra la maison »)')}<input name="to" maxlength="200" value="${T.esc(d.to || '')}"></label>
            <label>${i18n('S’ouvre')}<select name="when"><option value="date" ${d.when !== 'age' ? 'selected' : ''}>${i18n('à une date')}</option><option value="age" ${d.when === 'age' ? 'selected' : ''}>${i18n('à un anniversaire')}</option></select></label>
            <label data-w="date">${i18n('Le', {ctx: 'date'})}<input type="date" name="open_at" value="${T.esc(it?.open_at || '')}" min="${today()}"></label>
            <div class="span-2" data-w="age"><span class="pk-lab">${i18n('L’anniversaire de')}</span>${P().pickerField({name: 'for_person', kind: 'person', value: d.for_person ?? null})}</div>
            <label data-w="age">${i18n('À ses')}<input type="number" name="age" min="1" max="120" value="${T.esc(d.age || 18)}" data-unit="ans"></label>
            <label class="span-2">${i18n('Titre')}<input name="title" maxlength="200" value="${T.esc(it?.title || '')}" placeholder="${T.esc(i18n('Pour tes 18 ans'))}"></label>
            <label class="span-2">${i18n('La lettre')}<textarea name="body" rows="10" placeholder="${T.esc(it?.sealed ? i18n('Scellée : laisse vide pour garder le texte d’origine') : i18n('Écris ici…'))}">${it?.sealed ? '' : T.esc(it?.body || '')}</textarea></label>
            <div class="span-2"><span class="pk-lab">${i18n('Un son, une vidéo ou une photo (facultatif)')}</span>${P().mediaField({name: 'media_ids', multiple: true, value: d.media || []})}</div>
        </div>`;
        void tr;
    }
    /** la date d'ouverture « aux N ans de » quelqu'un : son anniversaire cette année-là */
    const ageDate = (p, age) => { if (!p?.by) return ''; const md = p.bd ? p.bd.slice(4) : '-01-01'; return `${String(p.by + age).padStart(4, '0')}${md}`; };
    function editLetter(T, it, after) {
        T.tree().then(tr => ext.openDialog({eyebrow: i18n('LETTRE AUX DESCENDANTS'), title: it ? i18n('✉️ La lettre') : i18n('✉️ Nouvelle lettre'), wide: true, submitLabel: it ? i18n('Enregistrer') : i18n('🔒 Sceller la lettre'), body: letterForm(T, it, tr),
            onOpen: dl => { const sync = () => { const w = dl.querySelector('[name=when]').value; dl.querySelectorAll('[data-w]').forEach(x => { x.hidden = x.dataset.w !== w; }); }; dl.querySelector('[name=when]').addEventListener('change', sync); sync(); },
            onSubmit: async form => {
                const v = k => form.elements[k]?.value || '', when = v('when');
                let open = v('open_at');
                if (when === 'age') { const p = tr.byId.get(Number(v('for_person'))); if (!p?.by) return T.fail(form.elements.for_person, i18n('Choisis une personne dont on connaît la naissance.')); open = ageDate(p, Number(v('age')) || 18); }
                if (!open) return T.fail(form.elements.open_at, i18n('Choisis le jour où la lettre s’ouvrira.'));
                if (!it && open <= today()) return T.fail(when === 'age' ? form.elements.age : form.elements.open_at, i18n('La date doit être dans le futur (sinon ce n’est plus une surprise).'));
                if (!it && !v('body').trim() && !v('media_ids')) return T.fail(form.elements.body, i18n('Écris quelque chose ou joins un son, une vidéo ou une photo.'));
                const from = v('from'), media = v('media_ids') ? v('media_ids').split(',').map(Number).filter(Boolean) : [];
                const pid = /^\d+$/.test(from) ? Number(from) : (when === 'age' ? Number(v('for_person')) : 0);
                const saved = await T.save({id: it?.id, kind: 'letter', person_id: pid || null, title: v('title') || (when === 'age' ? i18n('Pour ses {n} ans', {n: v('age')}) : i18n('Lettre')), body: v('body'), open_at: open,
                    data: {from, to: v('to'), when, for_person: Number(v('for_person')) || null, age: Number(v('age')) || null, media, occasion: when === 'age' ? i18n('à ses {n} ans', {n: v('age')}) : ''}});
                const nid = Number((saved?.result || saved)?.id) || 0, A = window.LCNDA_APP;
                // capsule temporelle : une lettre qu'on vient de sceller s'annule avec ↶ (sans question), elle est simplement retirée
                if (!it && nid && A?.undoToast) A.undoToast(i18n('🔒 Lettre scellée : elle s’ouvrira le {date}.', {date: T.dateFr(open)}), {undo: async () => { await T.post('tresor_write', {op: 'delete', id: nid}); after(); }});
                else T.toast(it ? i18n('Lettre enregistrée.') : i18n('🔒 Lettre scellée : elle s’ouvrira le {date}.', {date: T.dateFr(open)}), 'success');
                after();
            }}));
    }
    async function renderLetters(host, T) {
        const tr = await T.tree();
        const draw = async () => {
            const list = await T.items('letter'), who = v => (/^\d+$/.test(String(v || '')) ? T.name(tr.byId.get(Number(v))) : String(v || '').replace(/^txt:/, '')) || i18n('Quelqu’un');
            // 64 ↗ la fiche de celle qui écrit (si c'est une fiche de l'arbre, et qu'on peut la montrer)
            const whoL = v => { const id = /^\d+$/.test(String(v || '')) ? Number(v) : 0, p = id ? tr.byId.get(id) : null, nm = p ? T.name(p) : ''; return nm ? `<button type="button" class="link-button" data-lio2-open="person:${id}" title="${T.esc(i18n('Ouvrir la fiche'))}">${T.esc(nm)} ↗</button>` : T.esc(who(v)); };
            const ro = document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST; // consultation : lecture seule, les lettres scellées restent invisibles
            const open = list.filter(x => !x.sealed), sealed = ro ? [] : list.filter(x => x.sealed).sort((a, b) => a.open_at.localeCompare(b.open_at));
            host.innerHTML = `<div class="h-tr-row h-tr-noprint"><span class="h-tr-muted">${sealed.length > 1 ? i18n('{n} scellées', {n: String(sealed.length)}) : i18n('{n} scellée', {n: String(sealed.length)})} · ${open.length > 1 ? i18n('{n} ouvertes', {n: String(open.length)}) : i18n('{n} ouverte', {n: String(open.length)})}</span></div>
                ${sealed.length ? `<h3>${i18n('🔒 En attente')}</h3><div class="h-tr-cards">${sealed.map(x => `<div class="h-tr-sealed"><span style="font-size:34px">✉️</span><b>${T.esc(x.title)}</b><small>${x.data?.to ? i18n('De {from} pour {to}', {from: whoL(x.data?.from), to: T.esc(x.data.to)}) : i18n('De {from}', {from: whoL(x.data?.from)})}</small><span class="h-tr-pill">${i18n('🔒 scellée jusqu’au {date}', {date: T.esc(T.dateFr(x.open_at))})} · ${humanWait(daysTo(x.open_at))}</span><span><button type="button" class="h-tr-link" data-l-edit="${x.id}">${i18n('Modifier')}</button> · <button type="button" class="h-tr-link" data-l-del="${x.id}">${i18n('Supprimer')}</button></span></div>`).join('')}</div>` : ''}
                <h3>${i18n('📬 Ouvertes')}</h3>${open.length ? (await Promise.all(open.map(async x => `<article class="h-tr-panel h-tr-print"><div class="h-tr-row" style="justify-content:space-between"><div><b>${T.esc(x.title)}</b><br><small class="h-tr-muted">${i18n('De {from}', {from: whoL(x.data?.from)})}${x.data?.to ? ` · ${i18n('pour {nm}', {nm: T.esc(x.data.to)})}` : ''} · ${T.when(x.created_at, {label: i18n('écrite')})}${x.open_at ? ` · ${i18n('ouverte le {date}', {date: T.esc(T.dateFr(x.open_at))})}` : ''}</small></div>${ro ? '' : `<span class="h-tr-noprint"><button type="button" class="h-tr-link" data-l-edit="${x.id}">${i18n('Modifier')}</button> · <button type="button" class="h-tr-link" data-l-del="${x.id}">${i18n('Supprimer')}</button></span>`}</div>${x.body ? `<div class="h-tr-letter">${T.esc(x.body)}</div>` : ''}${await mediaHtml(T, x.data?.media)}</article>`))).join('') : T.empty(i18n('Aucune lettre ouverte pour l’instant'), {icon: '📬', hint: i18n('Une lettre scellée s’ouvre toute seule le jour venu.')})}`;
        };
        host.addEventListener('click', async e => {
            const ed = e.target.closest('[data-l-edit]'); if (ed) { const it = (await T.items('letter')).find(x => x.id === Number(ed.dataset.lEdit)); return editLetter(T, it, draw); }
            const del = e.target.closest('[data-l-del]'); if (del) await T.removeUndo(Number(del.dataset.lDel), {msg: i18n('Lettre supprimée.'), after: draw}); // R7 : ↶ Annuler (le serveur la garde de côté, scellée)
        });
        if (!(document.body.classList.contains('is-kiosk') || window.LCNDA_GUEST)) T.actions(host, {primary: {label: i18n('✉️ Écrire une lettre'), attrs: 'data-l-new', run: () => editLetter(T, null, draw)}});
        await draw();
    }
    F.push({key: 'lettres', group: 'memoire', icon: '✉️', title: 'Lettres aux descendants', desc: 'La capsule temporelle : un texte, un son, une vidéo ou une photo, scellés jusqu’à une date (« pour les 18 ans de Léa », « en 2050 »).', render: renderLetters});
    ext.tresorLetters = {ageDate, editLetter};

    /* ── Une collection d'éléments gardés (souvenirs des sens, recettes, chansons) : le formulaire, la liste, le livre ── */
    const A = () => window.LCNDA_APP;
    const who = (T, tr, v) => (/^\d+$/.test(String(v ?? '')) ? T.name(tr.byId.get(Number(v))) : String(v || '').replace(/^txt:/, ''));
    function fieldHtml(T, f, it) {
        const d = it?.data || {}, val = f.k === 'title' ? it?.title : f.k === 'body' ? it?.body : d[f.k], cls = f.wide ? 'span-2' : '';
        if (f.type === 'person') return `<div class="${cls}"><span class="pk-lab">${T.esc(i18n(f.label))}</span>${P().pickerField({name: f.k, kind: 'person', allowFree: true, value: val ?? null})}</div>`;
        if (f.type === 'media') return `<div class="span-2"><span class="pk-lab">${T.esc(i18n(f.label))}</span>${P().mediaField({name: f.k, multiple: true, value: val || []})}</div>`;
        if (f.type === 'select') return `<label class="${cls}">${T.esc(i18n(f.label))}<select name="${f.k}">${f.options.map(([v, l]) => `<option value="${v}" ${String(val ?? f.options[0][0]) === v ? 'selected' : ''}>${T.esc(i18n(l))}</option>`).join('')}</select></label>`;
        if (f.type === 'textarea') return `<label class="span-2">${T.esc(i18n(f.label))}<textarea name="${f.k}" rows="${f.rows || 5}" placeholder="${T.esc(f.ph ? f.ph.split('\n').map(x => i18n(x)).join('\n') : '')}">${T.esc(val || '')}</textarea></label>`;
        return `<label class="${cls}">${T.esc(i18n(f.label))}<input name="${f.k}" maxlength="300" value="${T.esc(val ?? '')}" placeholder="${T.esc(f.ph ? i18n(f.ph) : '')}"></label>`;
    }
    /** où sont rangés les éléments : la Mémoire familiale pour les recettes, chansons et souvenirs (cfg.mem), sinon les Trésors */
    const store = (T, cfg) => cfg.mem ? {items: () => T.api('tresor_memories', {kind: cfg.kind}).then(r => r.items || []), save: item => T.post('tresor_memory_write', {op: 'save', item}), remove: id => T.post('tresor_memory_write', {op: 'delete', id})}
        : {items: () => T.items(cfg.kind), save: item => T.save(item), remove: id => T.remove(id)};
    function editItem(T, cfg, it, after) {
        ext.openDialog({eyebrow: i18n(cfg.eyebrow), title: it ? `${cfg.icon} ${it.title}` : `${cfg.icon} ${i18n(cfg.newLabel)}`, wide: true, submitLabel: i18n('Enregistrer'),
            body: `<div class="form-grid">${cfg.fields.map(f => fieldHtml(T, f, it)).join('')}</div>`,
            onSubmit: async form => {
                const v = k => form.elements[k]?.value ?? '', data = {...(it?.data || {})};
                if (!v('title').trim()) return T.fail(form.elements.title, i18n(cfg.needTitle || 'Donne-lui un titre.'));
                cfg.fields.forEach(f => { if (f.k !== 'title' && f.k !== 'body') data[f.k] = f.type === 'media' ? (v(f.k) ? v(f.k).split(',').map(Number).filter(Boolean) : []) : v(f.k); });
                const pv = String(data[cfg.personKey || 'from'] || '');
                await store(T, cfg).save({id: it?.id, kind: cfg.kind, person_id: /^\d+$/.test(pv) ? Number(pv) : null, title: v('title').trim(), body: v('body'), data});
                T.toast(i18n('Enregistré.'), 'success'); after();
            }});
    }
    async function renderCollection(host, T, cfg) {
        const tr = await T.tree(); let q = '', filt = '', all = [];
        host.innerHTML = `<div class="h-tr-row h-tr-noprint"><label>${i18n('Chercher')}<input type="search" data-c-q placeholder="${T.esc(i18n('un mot, un nom…'))}"></label>
            ${cfg.filter ? `<label>${T.esc(i18n(cfg.filter.label))}<select data-c-f><option value="">${i18n('Tous')}</option>${cfg.filter.options.map(([v, l]) => `<option value="${v}">${T.esc(i18n(l))}</option>`).join('')}</select></label>` : ''}
            <span class="h-tr-muted" data-c-n></span></div>
            ${cfg.intro ? `<p class="h-tr-muted h-tr-noprint">${i18n(cfg.intro)}</p>` : ''}<div class="h-tr-body" data-c-list></div>`;
        const list = host.querySelector('[data-c-list]');
        const paint = async () => {
            const vis = all.filter(x => (!filt || x.data?.[cfg.filter.key] === filt) && (!q || (window.LCNDA_UI?.listMatch?.text || ((q, ...h) => h.join(' ').toLowerCase().includes(String(q).toLowerCase())))(q, x.title, x.body, Object.values(x.data || {}), who(T, tr, x.data?.[cfg.personKey || 'from']))));
            host.querySelector('[data-c-n]').textContent = i18n('{n} sur {total}', {n: String(vis.length), total: String(all.length)});
            list.innerHTML = vis.length ? (await Promise.all(vis.map(async x => `<article class="h-tr-panel h-tr-print" data-c-id="${x.id}">${cfg.card(T, tr, x)}${await mediaHtml(T, x.data?.media)}<p class="h-tr-noprint" style="margin:8px 0 0"><button type="button" class="h-tr-link" data-c-edit="${x.id}">${i18n('Modifier')}</button> · <button type="button" class="h-tr-link" data-c-del="${x.id}">${i18n('Supprimer')}</button></p></article>`))).join('') : T.empty(i18n(all.length ? 'Rien ne correspond à ta recherche' : cfg.empty), {icon: cfg.icon});
        };
        /** « 🖨 Imprimer » le livre : grisé (C8) tant qu'il n'y a rien à mettre dedans */
        const bookState = () => { const bk = host.closest('.h-tr-page')?.querySelector('[data-c-book]'); if (!bk) return; bk.disabled = !all.length; bk.setAttribute('aria-disabled', String(!all.length)); bk.title = all.length ? i18n('{label} : couverture, sommaire, une page chacun', {label: i18n(cfg.book.label)}) : i18n('Rien à mettre dans le livre pour l’instant : commence par « ＋ {what} ».', {what: i18n(cfg.newLabel)}); };
        const load = async () => { all = await store(T, cfg).items(); await paint(); if (cfg.book) bookState(); };
        host.querySelector('[data-c-q]').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); paint(); });
        host.querySelector('[data-c-f]')?.addEventListener('change', e => { filt = e.target.value; paint(); });
        host.addEventListener('click', async e => {
            const ed = e.target.closest('[data-c-edit]'); if (ed) return editItem(T, cfg, all.find(x => String(x.id) === ed.dataset.cEdit), load);
            const del = e.target.closest('[data-c-del]'); if (del) await T.removeUndo(cfg.mem ? del.dataset.cDel : Number(del.dataset.cDel), {mem: !!cfg.mem, msg: i18n('Élément supprimé.'), after: load}); // R7
        });
        T.actions(host, {primary: {label: `＋ ${i18n(cfg.newLabel)}`, attrs: 'data-c-new', run: () => editItem(T, cfg, null, load)},
            print: cfg.book ? {label: i18n(cfg.book.label), attrs: 'data-c-book', title: i18n('{label} : couverture, sommaire, une page chacun', {label: i18n(cfg.book.label)}), run: async () => { if (!all.length) return T.toast(i18n('Rien à mettre dans le livre pour l’instant.')); await cfg.book.print(T, tr, all); }} : null,
            more: cfg.mem ? [{label: i18n('📋 Voir dans Listes › Mémoire familiale'), attrs: 'data-c-memlist', title: i18n('Rangé avec les expressions, surnoms, traditions et témoignages'), run: () => { A().state.listType = 'family_memories'; A().setModule('listes'); }}] : []});
        await load();
    }
    /** un livre à imprimer (recettes, chansons) : couverture, sommaire par rubrique, une page par élément */
    async function printBook(T, tr, items, {title, sub, group, groups, page}) {
        const ids = [...new Set(items.flatMap(x => x.data?.media || []))], media = new Map();
        if (ids.length) ((await T.api('tresor_media', {ids: ids.join(',')}).catch(() => ({}))).media || []).forEach(m => media.set(Number(m.id), m));
        const img = x => (x.data?.media || []).map(id => media.get(Number(id))).filter(m => m?.media_type === 'image').slice(0, 1).map(m => `<img src="media/${encodeURIComponent(m.filename)}" alt="">`).join('');
        const by = groups.map(([k, l]) => [l, items.filter(x => (x.data?.[group] || groups[groups.length - 1][0]) === k)]).filter(([, l]) => l.length);
        const st = T.start(tr), fam = st?.last ? i18n('de la famille {name}', {name: st.last}) : i18n('de la famille');
        title = i18n(title);
        ext.tresorPrint(title, `.pg{width:190mm;min-height:270mm;margin:10mm auto;padding:16mm;box-sizing:border-box;background:#fffdf7;color:#2a2016;font-family:Georgia,serif;page-break-after:always;box-shadow:0 2px 12px #0004}.cover{display:flex;flex-direction:column;justify-content:center;text-align:center;border:3px double #8a6b3a}.cover h1{font-size:34pt;margin:0 0 8mm}.toc li{margin:2mm 0}h2{font-size:20pt;border-bottom:1px solid #c9b48a;padding-bottom:2mm}h3{color:#8a6b3a;font-size:11pt;text-transform:uppercase;letter-spacing:.08em}.pg img{max-width:100%;max-height:80mm;display:block;margin:4mm auto;border-radius:3mm}.txt{white-space:pre-wrap;line-height:1.6}.story{font-style:italic;color:#5a4a33;border-left:3px solid #c9b48a;padding-left:4mm}ul.ing{columns:2}@media print{.pg{margin:0;box-shadow:none}}`,
            `<section class="pg cover"><h1>${T.esc(title)}</h1><p style="font-size:16pt">${T.esc(fam)}</p><p>${T.esc(sub)}</p><p style="margin-top:20mm">${new Date().getFullYear()}</p></section>
             <section class="pg"><h2>${i18n('Sommaire')}</h2>${by.map(([l, list]) => `<h3>${T.esc(i18n(l))}</h3><ol class="toc">${list.map(x => `<li>${T.esc(x.title)}${who(T, tr, x.data?.from) ? ` — ${T.esc(who(T, tr, x.data.from))}` : ''}</li>`).join('')}</ol>`).join('')}</section>
             ${by.map(([l, list]) => list.map(x => `<section class="pg"><h3>${T.esc(i18n(l))}</h3><h2>${T.esc(x.title)}</h2>${img(x)}${page(T, tr, x)}</section>`).join('')).join('')}`);
    }

    /* ── 👃 Souvenirs des sens ── */
    const SENSES = [['odeur', '👃 Une odeur'], ['son', '👂 Un son'], ['gout', '👅 Un goût'], ['toucher', '✋ Au toucher'], ['image', '👁 Une image']];
    const senseCfg = {kind: 'sense', mem: true, icon: '👃', eyebrow: 'SOUVENIR DES SENS', newLabel: 'Noter un souvenir', personKey: 'from', empty: 'Aucun souvenir noté pour l’instant : l’odeur de la cire dans l’escalier, le bruit du moulin, le goût des confitures de Mémé…',
        intro: 'Les souvenirs qui ne tiennent dans aucun acte : une odeur, un bruit, un goût. Joins-y un son enregistré ou une photo si tu en as.',
        filter: {key: 'sense', label: 'Le sens', options: SENSES},
        fields: [{k: 'sense', type: 'select', label: 'Le sens', options: SENSES}, {k: 'title', label: 'Le souvenir en quelques mots', ph: 'L’odeur de la cire dans l’escalier', wide: true},
            {k: 'from', type: 'person', label: 'Ça rappelle (une fiche, ou un nom)'}, {k: 'place', label: 'Où', ph: 'la maison de Naves'}, {k: 'when', label: 'Quand', ph: 'vers 1950, l’été'},
            {k: 'body', type: 'textarea', label: 'Raconte', ph: 'Chaque samedi, elle cirait les marches…'}, {k: 'media', type: 'media', label: 'Un son, une photo (facultatif)'}],
        card: (T, tr, x) => { const s = SENSES.find(z => z[0] === x.data?.sense) || SENSES[0], meta = [who(T, tr, x.data?.from) && i18n('ça rappelle {who}', {who: who(T, tr, x.data.from)}), x.data?.place, x.data?.when].filter(Boolean);
            return `<div class="h-tr-row" style="justify-content:space-between"><b style="font-size:17px">${s[1].split(' ')[0]} ${T.esc(x.title)}</b><span class="h-tr-pill">${T.esc(i18n(s[1]).replace(/^\S+\s/, ''))}</span></div>${meta.length ? `<small class="h-tr-muted">${T.esc(meta.join(' · '))}</small>` : ''}${x.body ? `<div class="h-tr-letter" style="margin-top:8px">${T.esc(x.body)}</div>` : ''}`; }};
    F.push({key: 'sens', group: 'memoire', icon: '👃', title: 'Souvenirs des sens', desc: 'L’odeur de la cire, le bruit du moulin, le goût des confitures : ce qu’aucun acte ne garde.', render: (h, T) => renderCollection(h, T, senseCfg)});

    /* ── 🥘 Le livre de recettes ── */
    const DISHES = [['entree', 'Entrées et soupes'], ['plat', 'Plats'], ['dessert', 'Desserts et gâteaux'], ['conserve', 'Confitures et conserves'], ['boisson', 'Boissons'], ['autre', 'Autres']];
    const lines = s => String(s || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
    const recipePage = (T, tr, x) => `${who(T, tr, x.data?.from) ? `<p><b>${i18n('La recette de {who}', {who: T.esc(who(T, tr, x.data.from))})}</b>${x.data?.serves ? ` · ${T.esc(x.data.serves)}` : ''}</p>` : x.data?.serves ? `<p>${T.esc(x.data.serves)}</p>` : ''}
        ${lines(x.data?.ingredients).length ? `<h3>${i18n('Ingrédients')}</h3><ul class="ing">${lines(x.data.ingredients).map(i => `<li>${T.esc(i)}</li>`).join('')}</ul>` : ''}${x.body ? `<h3>${i18n('Préparation')}</h3><div class="txt">${T.esc(x.body)}</div>` : ''}${x.data?.story ? `<h3>${i18n('Son histoire')}</h3><p class="story">${T.esc(x.data.story)}</p>` : ''}`;
    const recipeCfg = {kind: 'recipe', mem: true, icon: '🥘', eyebrow: 'LIVRE DE RECETTES', newLabel: 'Ajouter une recette', personKey: 'from', empty: 'Aucune recette pour l’instant : le far de Mamie, la soupe aux choux du dimanche…',
        filter: {key: 'dish', label: 'Rubrique', options: DISHES},
        fields: [{k: 'title', label: 'Le nom de la recette', ph: 'Le clafoutis de Rose', wide: true}, {k: 'from', type: 'person', label: 'La recette de (une fiche, ou un nom)'}, {k: 'dish', type: 'select', label: 'Rubrique', options: DISHES},
            {k: 'serves', label: 'Pour combien', ph: 'pour 6'}, {k: 'ingredients', type: 'textarea', label: 'Les ingrédients (un par ligne)', rows: 6, ph: '500 g de cerises noires\n3 œufs'},
            {k: 'body', type: 'textarea', label: 'La préparation', rows: 8}, {k: 'story', type: 'textarea', label: 'Son histoire (d’où elle vient, quand on la faisait)', rows: 3}, {k: 'media', type: 'media', label: 'Une photo du plat ou de la fiche écrite à la main'}],
        card: (T, tr, x) => `<h3 style="margin:0">${T.esc(x.title)}</h3>${recipePage(T, tr, x).replace(/<h3>/g, '<h4 style="margin:10px 0 4px">').replace(/<\/h3>/g, '</h4>').replace('class="txt"', 'class="h-tr-letter"')}`,
        book: {label: 'Imprimer le livre', print: (T, tr, all) => printBook(T, tr, all, {title: 'Le livre de recettes', sub: all.length > 1 ? i18n('{n} recettes transmises', {n: String(all.length)}) : i18n('{n} recette transmise', {n: String(all.length)}), group: 'dish', groups: DISHES, page: recipePage})}};
    F.push({key: 'recettes', group: 'memoire', icon: '🥘', title: 'Le livre de recettes', desc: 'Les recettes de la famille, avec qui les faisait et leur histoire, puis un vrai livre à imprimer.', render: (h, T) => renderCollection(h, T, recipeCfg)});

    /* ── 🎶 Les chansons de la famille ── */
    const SONG = [['berceuse', 'Berceuses'], ['fete', 'Chansons de fête et de repas'], ['mariage', 'Mariages'], ['travail', 'Chansons de travail'], ['conscrits', 'Conscrits et soldats'], ['noel', 'Noël'], ['patois', 'En patois'], ['autre', 'Autres']];
    const songPage = (T, tr, x) => `<p>${[who(T, tr, x.data?.from) && i18n('Chantée par {who}', {who: `<b>${T.esc(who(T, tr, x.data.from))}</b>`}), x.data?.tune && i18n('sur l’air de « {tune} »', {tune: T.esc(x.data.tune)})].filter(Boolean).join(', ')}</p>${x.body ? `<div class="txt" style="font-size:13pt">${T.esc(x.body)}</div>` : ''}${x.data?.story ? `<p class="story">${T.esc(x.data.story)}</p>` : ''}`;
    const songCfg = {kind: 'song', mem: true, icon: '🎶', eyebrow: 'CHANSONS DE LA FAMILLE', newLabel: 'Ajouter une chanson', personKey: 'from', empty: 'Aucune chanson pour l’instant : la berceuse de Mémé, la chanson des fins de banquet…',
        intro: 'Les paroles, l’air, qui la chantait — et, si tu peux, l’enregistrement (un son choisi dans les médias).', filter: {key: 'occasion', label: 'Sorte', options: SONG},
        fields: [{k: 'title', label: 'Le titre (ou le premier vers)', wide: true}, {k: 'from', type: 'person', label: 'Chantée par (une fiche, ou un nom)'}, {k: 'occasion', type: 'select', label: 'Sorte', options: SONG},
            {k: 'tune', label: 'Sur l’air de', ph: 'Cadet Rousselle'}, {k: 'body', type: 'textarea', label: 'Les paroles', rows: 10}, {k: 'story', type: 'textarea', label: 'Quand on la chantait', rows: 3}, {k: 'media', type: 'media', label: 'L’enregistrement (son ou vidéo)'}],
        card: (T, tr, x) => `<h3 style="margin:0">🎶 ${T.esc(x.title)}</h3>${songPage(T, tr, x).replace('class="txt" style="font-size:13pt"', 'class="h-tr-letter"').replace('class="story"', 'class="h-tr-muted"')}`,
        book: {label: 'Imprimer le carnet', print: (T, tr, all) => printBook(T, tr, all, {title: 'Le carnet de chansons', sub: all.length > 1 ? i18n('{n} chansons de la famille', {n: String(all.length)}) : i18n('{n} chanson de la famille', {n: String(all.length)}), group: 'occasion', groups: SONG, page: songPage})}};
    F.push({key: 'chansons', group: 'memoire', icon: '🎶', title: 'Les chansons de la famille', desc: 'Berceuses, chansons de banquet, de conscrits : paroles, air, qui la chantait, l’enregistrement, et un carnet à imprimer.', render: (h, T) => renderCollection(h, T, songCfg)});
    ext.tresorCollections = {renderCollection, senseCfg, recipeCfg, songCfg};

    /* ── 🎙️ L'entretien guidé ── */
    const THEMES = {
        enfance: ['Où es-tu né·e, et dans quelle maison as-tu grandi ?', 'Raconte-moi une journée ordinaire quand tu avais dix ans.', 'À quoi jouais-tu, et avec qui ?', 'Quelle odeur ou quel bruit te ramène tout de suite à ton enfance ?', 'Qui était la personne la plus importante pour toi, petit·e ?'],
        ecole: ['Comment allais-tu à l’école ?', 'Te souviens-tu de ton maître ou de ta maîtresse ?', 'Qu’est-ce qu’on apprenait par cœur ?', 'Jusqu’à quel âge es-tu allé·e à l’école, et pourquoi ?'],
        famille: ['Que sais-tu de tes grands-parents ?', 'Y avait-il des histoires qu’on se racontait toujours dans la famille ?', 'Quels étaient les métiers de tes parents ?', 'Y a-t-il un secret ou une brouille dont on parlait à voix basse ?', 'Quels prénoms revenaient dans la famille, et pourquoi ?'],
        travail: ['Quel a été ton premier travail, et combien gagnais-tu ?', 'Raconte une journée de travail.', 'De quoi es-tu le plus fier ou la plus fière dans ton métier ?', 'Quel outil ou quel geste te reste dans les mains ?'],
        amour: ['Comment as-tu rencontré ton mari, ta femme, ton amour ?', 'Comment s’est passé le mariage ?', 'Où avez-vous habité au début ?'],
        guerre: ['Où étais-tu pendant la guerre ?', 'Qu’est-ce qui manquait le plus ?', 'Qui est parti, et qui est revenu ?', 'Y a-t-il un jour que tu n’as jamais oublié ?'],
        maison: ['Décris-moi la maison : les pièces, la cuisine, le jardin.', 'Comment se chauffait-on, comment s’éclairait-on ?', 'Qu’est-ce qu’on mangeait le dimanche ?'],
        fetes: ['Comment fêtait-on Noël ?', 'Quelles étaient les fêtes du village ?', 'Quelle chanson chantait-on à la fin des repas ?'],
        conseils: ['Qu’est-ce que tu aimerais que tes arrière-petits-enfants sachent de toi ?', 'Quel conseil donnerais-tu à quelqu’un de vingt ans ?', 'Qu’est-ce qui a le plus changé dans ta vie ?']};
    const THEME_LABEL = {enfance: '🧒 L’enfance', ecole: '✏️ L’école', famille: '👪 La famille', travail: '🔨 Le travail', amour: '💞 L’amour', guerre: '🪖 La guerre', maison: '🏡 La maison', fetes: '🎉 Les fêtes', conseils: '💬 Pour plus tard'};
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    async function renderInterview(host, T) {
        const tr = await T.tree();
        host.innerHTML = `<form class="h-tr-panel" data-iv-form><p class="h-tr-muted">${i18n('Les questions s’affichent en grand (et peuvent être lues à voix haute) ; l’entretien s’enregistre au micro, chaque question est marquée dans l’enregistrement, puis le son est rangé dans les médias de la fiche.')}</p>
            <div class="h-tr-row"><div style="min-width:260px"><span class="pk-lab">${i18n('La personne interrogée')}</span>${T.personField('who', null)}</div>
            <label class="checkbox-line"><input type="checkbox" name="speak" checked> ${i18n('Lire les questions à voix haute')}</label><label class="checkbox-line"><input type="checkbox" name="rec" checked> ${i18n('Enregistrer au micro')}</label></div>
            <fieldset style="margin-top:8px"><legend><b>${i18n('Les thèmes')}</b></legend><div class="h-tr-row">${Object.keys(THEMES).map((k, i) => `<label class="checkbox-line"><input type="checkbox" name="th" value="${k}" ${i < 3 ? 'checked' : ''}> ${i18n(THEME_LABEL[k])} <small class="h-tr-muted">(${THEMES[k].length})</small></label>`).join('')}</div></fieldset>
</form>
            <div data-iv-live></div><h3>${i18n('Les entretiens enregistrés')}</h3><div data-iv-list></div>`;
        const form = host.querySelector('[data-iv-form]'), live = host.querySelector('[data-iv-live]'), listEl = host.querySelector('[data-iv-list]');
        const questions = () => { const p = tr.byId.get(Number(form.elements.who.value)), fem = p?.gender === 'female'; return [...form.querySelectorAll('[name=th]:checked')].flatMap(i => THEMES[i.value].map(q => ({th: i.value, q: i18n(q.replace(/·e/g, fem ? 'e' : '').replace(/ ou la plus fière/, ''))}))); }; // 🌐 une clé par question et par sexe
        const drawList = async () => {
            const its = await T.items('interview');
            listEl.innerHTML = its.length ? (await Promise.all(its.map(async x => { const m = x.data?.media_id ? ((await T.api('tresor_media', {ids: x.data.media_id}).catch(() => ({}))).media || [])[0] : null;
                return `<article class="h-tr-panel" data-iv-item="${x.id}"><div class="h-tr-row" style="justify-content:space-between"><b>🎙️ ${T.esc(x.title)}</b><small class="h-tr-muted">${T.when(x.created_at)}${x.data?.duration ? ` · ${mmss(x.data.duration)}` : ''}</small></div>
                    ${m ? `<audio controls preload="metadata" src="media/${encodeURIComponent(m.filename)}" style="width:100%;margin:8px 0"></audio>` : T.empty(i18n('Sans enregistrement'), {icon: '🔇'})}
                    <ol class="h-tr-chap">${(x.data?.chapters || []).map(c => `<li><button type="button" class="h-tr-link" data-iv-seek="${Number(c.t) || 0}">${mmss(Number(c.t) || 0)}</button> ${T.esc(c.q)}${c.note ? `<br><small class="h-tr-muted">${T.esc(c.note)}</small>` : ''}</li>`).join('')}</ol>
                    <button type="button" class="h-tr-link" data-iv-del="${x.id}">${i18n('Supprimer la fiche de l’entretien')}</button> <small class="h-tr-muted">${i18n('(le son reste dans les médias)')}</small></article>`; }))).join('') : T.empty(i18n('Aucun entretien pour l’instant'), {icon: '🎙️', hint: i18n('Choisis la personne et les thèmes, puis « 🎙️ Commencer l’entretien ».')});
        };
        host.addEventListener('click', async e => {
            const sk = e.target.closest('[data-iv-seek]'); if (sk) { const au = sk.closest('[data-iv-item]').querySelector('audio'); if (au) { au.currentTime = Number(sk.dataset.ivSeek); au.play().catch(() => {}); } return; }
            const del = e.target.closest('[data-iv-del]'); if (del) { await T.removeUndo(Number(del.dataset.ivDel), {msg: i18n('Entretien supprimé (le son reste dans les médias).'), after: drawList}); return; } // R7
        });
        const paper = () => { const qs = questions(), p = tr.byId.get(Number(form.elements.who.value));
                const dayL = new Date().toLocaleDateString(T.lang() !== 'fr' && window.LCNDA_I18N?.locale ? window.LCNDA_I18N.locale() : 'fr-FR');
                ext.tresorPrint(i18n('Entretien', {ctx: 'interview'}), 'section{max-width:180mm;margin:10mm auto;background:#fff;padding:14mm;font-family:Georgia,serif}li{margin:0 0 22mm}h2{font-size:13pt;color:#8a6b3a;text-transform:uppercase}', `<section><h1>${p ? i18n('Entretien avec {name}', {name: T.esc(T.name(p))}) : i18n('Entretien', {ctx: 'interview'})}</h1><p>${i18n('Le {date}', {date: dayL})}</p>${Object.keys(THEMES).filter(k => qs.some(q => q.th === k)).map(k => `<h2>${i18n(THEME_LABEL[k])}</h2><ol>${qs.filter(q => q.th === k).map(q => `<li>${T.esc(q.q)}</li>`).join('')}</ol>`).join('')}</section>`); };
        T.actions(host, {primary: {label: i18n('🎙️ Commencer l’entretien'), attrs: 'data-iv-go', run: () => { if (!form.hidden) form.requestSubmit(); }}, print: {attrs: 'data-iv-paper', title: i18n('Les questions sur papier, avec la place pour noter les réponses'), run: paper}});
        form.addEventListener('submit', async e => {
            e.preventDefault(); const qs = questions(), pid = Number(form.elements.who.value) || 0, p = tr.byId.get(pid);
            if (!qs.length) return T.fail(form.querySelector('[name=th]'), i18n('Choisis au moins un thème.'));
            let rec = null, chunks = [], stream = null, t0 = Date.now(), paused = 0, pauseAt = 0, i = 0;
            const notes = qs.map(() => ''), marks = qs.map(() => null), now = () => (Date.now() - t0 - paused - (pauseAt ? Date.now() - pauseAt : 0)) / 1000;
            if (form.elements.rec.checked) {
                try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); rec = new MediaRecorder(stream); rec.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data); }; rec.start(1000); }
                catch (err) { T.toast(i18n('Le micro n’est pas disponible : l’entretien continue sans enregistrement (note les réponses).'), 'error'); rec = null; }
            }
            form.hidden = true; t0 = Date.now();
            const tick = setInterval(() => { if (!host.isConnected) { clearInterval(tick); T.hush(); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (_) {} stream?.getTracks().forEach(t => t.stop()); return; } // page quittée : micro coupé
                const el = live.querySelector('[data-iv-time]'); if (el) el.textContent = mmss(now()); }, 500);
            const show = () => { marks[i] ??= now(); live.innerHTML = `<div class="h-tr-panel h-tr-iv"><div class="h-tr-row" style="justify-content:space-between"><span class="h-tr-pill">${i18n(THEME_LABEL[qs[i].th])} · ${i18n('question {n} sur {total}', {n: String(i + 1), total: String(qs.length)})}</span><span>${rec ? '🔴 ' : ''}<b data-iv-time>${mmss(now())}</b></span></div>
                <p class="h-tr-ivq">${T.esc(qs[i].q)}</p><label style="display:grid">${i18n('Notes rapides (facultatif)')}<textarea data-iv-note rows="2">${T.esc(notes[i])}</textarea></label>
                <p class="h-tr-row"><button type="button" class="button secondary" data-iv-prev ${i ? '' : 'disabled'}>${i18n('← Précédente')}</button><button type="button" class="button" data-iv-next>${i < qs.length - 1 ? i18n('Question suivante →') : i18n('Dernière question : terminer')}</button><button type="button" class="button secondary" data-iv-skip>${i18n('Passer')}</button><button type="button" class="button secondary" data-iv-again>${i18n('🔊 Relire')}</button>${rec ? `<button type="button" class="button secondary" data-iv-pause>${pauseAt ? i18n('▶ Reprendre') : i18n('⏸ Pause')}</button>` : ''}<button type="button" class="button danger" data-iv-stop>${i18n('⏹ Terminer')}</button></p></div>`;
                if (form.elements.speak.checked) { T.hush(); T.say(qs[i].q); } };
            const finish = async () => {
                clearInterval(tick); T.hush(); const dur = now();
                const chapters = qs.map((q, k) => ({q: q.q, t: Math.round((marks[k] ?? 0) * 10) / 10, note: notes[k]})).filter((c, k) => marks[k] != null);
                live.innerHTML = `<p class="h-tr-muted">${i18n('J’enregistre l’entretien…')}</p>`;
                let media = null;
                try {
                    if (rec) { await new Promise(r => { rec.onstop = r; rec.stop(); }); stream.getTracks().forEach(t => t.stop());
                        const blob = new Blob(chunks, {type: rec.mimeType || 'audio/webm'}), title = `${p ? i18n('Entretien avec {name}', {name: T.name(p)}) : i18n('Entretien', {ctx: 'interview'})} — ${new Date().toLocaleDateString(T.lang() !== 'fr' && window.LCNDA_I18N?.locale ? window.LCNDA_I18N.locale() : 'fr-FR')}`;
                        if (blob.size) { media = await T.upload(blob, 'audio', title, /ogg/.test(blob.type) ? 'entretien.ogg' : 'entretien.webm'); if (pid) await T.post('tresor_write', {op: 'link_media', media_id: media.media_id, person_id: pid}); } }
                    await T.save({kind: 'interview', person_id: pid || null, title: p ? i18n('Entretien avec {name}', {name: T.name(p)}) : i18n('Entretien', {ctx: 'interview'}), body: chapters.filter(c => c.note).map(c => `${c.q}\n${c.note}`).join('\n\n'), data: {media_id: media?.media_id || null, chapters, duration: Math.round(dur)}});
                    T.toast(media ? i18n('Entretien enregistré : le son est dans les médias de la fiche.') : i18n('Entretien gardé (sans son).'), 'success');
                } catch (err) { T.toast(i18n('L’entretien n’a pas pu être enregistré : {err}', {err: err.message}), 'error'); }
                live.innerHTML = ''; form.hidden = false; drawList();
            };
            live.onclick = ev => {
                const nt = live.querySelector('[data-iv-note]'); if (nt) notes[i] = nt.value;
                if (ev.target.closest('[data-iv-next]')) { if (i < qs.length - 1) { i++; show(); } else finish(); }
                else if (ev.target.closest('[data-iv-skip]')) { marks[i] = null; if (i < qs.length - 1) { i++; show(); } else finish(); }
                else if (ev.target.closest('[data-iv-prev]') && i > 0) { i--; show(); }
                else if (ev.target.closest('[data-iv-again]')) { T.hush(); T.say(qs[i].q); }
                else if (ev.target.closest('[data-iv-pause]')) { if (pauseAt) { paused += Date.now() - pauseAt; pauseAt = 0; rec?.resume(); } else { pauseAt = Date.now(); rec?.pause(); } show(); }
                else if (ev.target.closest('[data-iv-stop]')) finish();
            };
            show();
        });
        drawList();
    }
    F.push({key: 'entretien', group: 'memoire', icon: '🎙️', title: 'L’entretien guidé', desc: 'Les bonnes questions à poser à un grand-parent, lues à voix haute ; l’enregistrement est rangé sur sa fiche, avec un repère par question.', render: renderInterview});
    ext.tresorInterview = {THEMES};

    /* ── 🕯️ La veillée en un clic ── */
    function veilleeSlides(T, tr, rootId, scope, gens) {
        const root = tr.byId.get(rootId); if (!root) return [];
        const ids = [...(scope !== 'desc' ? T.ancestors(tr, rootId, gens) : []), ...(scope !== 'asc' ? T.descendants(tr, [rootId], gens).map(d => ({...d, gen: -d.gen})) : [])];
        const people = ids.map(({id, gen}) => ({p: tr.byId.get(id), gen})).filter(x => x.p && !x.p.living).sort((a, b) => (a.p.by || 9999) - (b.p.by || 9999));
        const kin = ext.tresorKin?.kinBare, fam = root.last || T.name(root);
        return [{intro: true, title: i18n('La veillée de la famille {name}', {name: fam}), text: people.length > 1 ? i18n('Ce soir, on raconte {n} vies de la famille de {name}.', {n: String(people.length), name: T.name(root)}) : i18n('Ce soir, on raconte {n} vie de la famille de {name}.', {n: String(people.length), name: T.name(root)})},
            ...people.map(({p, gen}) => ({p, title: T.name(p), sub: [T.life(p), gen > 0 && kin ? i18n('{kin} de {name}', {kin: kin(gen, p.gender), name: root.first || T.name(root)}) : ''].filter(Boolean).join(' · '), text: T.story(tr, p).join(' ')})),
            {intro: true, title: i18n('Bonne nuit'), text: i18n('Et maintenant, à vous de raconter ce dont vous vous souvenez.')}];
    }
    /** une musique douce de veillée (des accords lents, synthétisés) → stop() */
    function softMusic() {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return () => {};
        const ac = new AC(), out = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; out.gain.value = 0.0; out.connect(lp); lp.connect(ac.destination);
        out.gain.linearRampToValueAtTime(0.06, ac.currentTime + 3);
        const chords = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 329.6]]; let k = 0, oscs = [];
        const play = () => { const t = ac.currentTime; oscs.forEach(o => { o.g.gain.setTargetAtTime(0, t, 1.2); o.o.stop(t + 5); }); oscs = chords[k++ % chords.length].map(f => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = 0; g.gain.setTargetAtTime(0.33, t, 1.5); o.connect(g); g.connect(out); o.start(t); return {o, g}; }); };
        play(); const iv = setInterval(play, 6000);
        return () => { clearInterval(iv); out.gain.setTargetAtTime(0, ac.currentTime, 0.4); setTimeout(() => ac.close().catch(() => {}), 1500); };
    }
    async function renderVeillee(host, T) {
        const tr = await T.tree(), st = T.start(tr);
        host.innerHTML = `<form class="h-tr-panel h-tr-row" data-vl-form><div style="min-width:260px"><span class="pk-lab">${i18n('Autour de')}</span>${T.personField('root', st?.id)}</div>
            <label>${i18n('Qui')}<select name="scope"><option value="asc">${i18n('ses ancêtres')}</option><option value="desc">${i18n('ses descendants')}</option><option value="both">${i18n('les deux')}</option></select></label>
            <label>${i18n('Générations')}<input type="number" name="gens" min="1" max="12" value="4" style="width:5em"></label><label>${i18n('Secondes par vie')}<input type="number" name="sec" min="4" max="60" value="12" style="width:5em"></label>
            <label class="checkbox-line"><input type="checkbox" name="voice" checked> ${i18n('Raconter à voix haute')}</label><label class="checkbox-line"><input type="checkbox" name="music" checked> ${i18n('Musique douce')}</label>
</form><p class="h-tr-muted">${i18n('En plein écran : les portraits défilent, chaque vie est racontée. Espace = pause, flèches = avant / après, Échap = fin.')}</p><div data-vl-prev></div>`;
        const form = host.querySelector('[data-vl-form]'), prev = host.querySelector('[data-vl-prev]');
        const slides = () => veilleeSlides(T, tr, Number(form.elements.root.value) || st?.id, form.elements.scope.value, Number(form.elements.gens.value) || 4);
        const preview = () => { const s = slides(); prev.innerHTML = `<p>${s.length > 3 ? i18n('{n} vies à raconter : {list}', {n: `<b>${s.length - 2}</b>`, list: T.esc(s.filter(x => x.p).map(x => x.p.first || x.title).join(', '))}) : i18n('{n} vie à raconter : {list}', {n: `<b>${s.length - 2}</b>`, list: T.esc(s.filter(x => x.p).map(x => x.p.first || x.title).join(', '))})}</p>`; };
        form.addEventListener('change', preview); preview();
        T.actions(host, {primary: {label: i18n('🕯️ Lancer la veillée'), attrs: 'data-vl-go', run: () => form.requestSubmit()}});
        form.addEventListener('submit', e => {
            e.preventDefault(); const s = slides(); if (s.length < 3) return T.toast(i18n('Personne à raconter de ce côté-là.'), 'error');
            const sec = Math.max(4, Number(form.elements.sec.value) || 12), voice = form.elements.voice.checked, stopMusic = form.elements.music.checked ? softMusic() : () => {};
            const ov = document.createElement('div'); ov.className = 'h-tr-veillee'; ov.tabIndex = 0; document.body.appendChild(ov);
            let i = 0, timer = null, pausedV = false, alive = true, turn = 0;
            const close = () => { if (!alive) return; alive = false; clearTimeout(timer); T.hush(); stopMusic(); document.removeEventListener('keydown', key, true); document.removeEventListener('fullscreenchange', fsc); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); ov.remove(); };
            const go = n => { i = Math.max(0, Math.min(s.length - 1, n)); draw(); };
            const draw = async () => {
                clearTimeout(timer); T.hush(); const x = s[i], my = ++turn, url = x.p ? T.portraitUrl(x.p) : '';
                ov.innerHTML = `<div class="h-tr-vl-slide">${x.p ? (url ? `<img src="${url}" alt="">` : window.LCNDA_UI?.avatar ? `<div class="h-tr-vl-av">${window.LCNDA_UI.avatar({id: x.p.id, first_name: x.p.first, last_name: x.p.last, gender: x.p.gender, name: x.p.name}, 88, {noSosa: true})}</div>` : `<div class="h-tr-vl-ini">${T.esc((x.p.first || '?')[0])}${T.esc((x.p.last || '')[0] || '')}</div>`) : '<div class="h-tr-vl-ini">🕯️</div>'}
                    <h2>${T.esc(x.title)}</h2>${x.sub ? `<p class="h-tr-vl-sub">${T.esc(x.sub)}</p>` : ''}<p class="h-tr-vl-text">${T.esc(x.text)}</p></div>
                    <div class="h-tr-vl-bar"><span>${i + 1} / ${s.length}</span><button type="button" data-vl="prev">◀</button><button type="button" data-vl="pause">${pausedV ? '▶' : '⏸'}</button><button type="button" data-vl="next">▶▶</button><button type="button" data-vl="close">${i18n('✕ Fin')}</button></div>`;
                if (pausedV) return;
                const t0 = Date.now(); if (voice) await T.say(`${x.title}. ${x.text}`);
                if (my !== turn || !alive || pausedV) return;
                timer = setTimeout(() => { if (i < s.length - 1) go(i + 1); else close(); }, Math.max(1500, sec * 1000 - (Date.now() - t0)));
            };
            const key = e => { if (!alive) return; if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); else if (e.key === ' ') { e.preventDefault(); pausedV = !pausedV; draw(); } };
            document.addEventListener('keydown', key, true);
            ov.addEventListener('click', ev => { const b = ev.target.closest('[data-vl]'); if (!b) return; const a = b.dataset.vl; if (a === 'close') close(); else if (a === 'prev') go(i - 1); else if (a === 'next') go(i + 1); else { pausedV = !pausedV; draw(); } });
            const fsc = () => { if (!document.fullscreenElement && alive && ov.dataset.fs) close(); }; document.addEventListener('fullscreenchange', fsc);
            ov.requestFullscreen?.().then(() => { ov.dataset.fs = '1'; }).catch(() => {});
            draw();
        });
    }
    F.push({key: 'veillee', group: 'memoire', icon: '🕯️', title: 'La veillée en un clic', desc: 'En plein écran, les portraits d’une branche défilent, chaque vie est racontée à voix haute, avec une musique douce.', render: renderVeillee});
    ext.tresorVeillee = {slides: veilleeSlides};

    /* ═════════ 🎞 Une vie : une personne → un diaporama prêt (portrait, dates, photos, carte, musique) ═════════ */
    function vieSlides(T, tr, p, photos) {
        const evs = [...(tr.evBy.get('p' + p.id) || []), ...((tr.fams.get(p.id) || []).flatMap(f => tr.evBy.get('f' + f.id) || []))].filter(e => e.y || e.d).sort((a, b) => (a.d || String(a.y)).localeCompare(b.d || String(b.y)));
        const age = e => { const a = T.ageAt?.(p, e.d, e.y); return a != null && a >= 0 && e.tag !== 'BIRT' ? i18n('à {n} ans', {n: String(a)}) : ''; };
        const slides = [{kind: 'intro', title: T.name(p), sub: T.life(p), text: (T.story(tr, p) || []).slice(0, 2).join(' '), img: T.portraitUrl(p)}];
        evs.forEach(e => { const pl = T.place(tr, e.place); slides.push({kind: 'event', title: e.label, sub: [T.on(e.d, e.y), pl ? T.at(pl) : '', age(e)].filter(Boolean).join(' · '), text: e.what || ''}); });
        photos.slice(0, 12).forEach(m => slides.push({kind: 'photo', title: m.title || '', img: `media/${encodeURIComponent(m.filename)}`}));
        const pts = evs.map(e => tr.places?.[e.place]).filter(x => x && x.lat != null && x.lng != null);
        if (pts.length) slides.push({kind: 'map', title: i18n('Les lieux de sa vie'), pts: pts.map(x => ({lat: x.lat, lng: x.lng, name: x.name}))});
        slides.push({kind: 'intro', title: i18n('Fin'), text: i18n('Et toi, que sais-tu encore de {name} ?', {name: p.first || T.name(p)})});
        return slides;
    }
    function vieMapSvg(T, pts) {
        const W = 800, H = 500, lats = pts.map(x => x.lat), lngs = pts.map(x => x.lng);
        const [a0, a1, b0, b1] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)], sa = Math.max(0.5, a1 - a0), sb = Math.max(0.5, b1 - b0);
        const X = g => 60 + (W - 120) * (g - b0 + (sb - (b1 - b0)) / 2) / sb, Y = a => H - 60 - (H - 120) * (a - a0 + (sa - (a1 - a0)) / 2) / sa;
        const seen = new Set();
        return `<svg class="h-tr-uv-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T.esc(i18n('Les lieux de sa vie'))}"><rect width="${W}" height="${H}" rx="16" fill="#f3efe6"/><polyline fill="none" stroke="#b08d57" stroke-width="3" stroke-dasharray="8 6" points="${pts.map(x => `${X(x.lng).toFixed(0)},${Y(x.lat).toFixed(0)}`).join(' ')}"/>
            ${pts.map((x, i) => { const k = x.name + x.lat; const label = seen.has(k) ? '' : `<text x="${X(x.lng) + 12}" y="${Y(x.lat) + 5}" font-size="20" fill="#3b2a14">${T.esc(x.name)}</text>`; seen.add(k); return `<circle cx="${X(x.lng).toFixed(0)}" cy="${Y(x.lat).toFixed(0)}" r="${i === 0 ? 10 : 7}" fill="#8a3b12"/>${label}`; }).join('')}</svg>`;
    }
    function vieMusic() {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return () => {};
        const ac = new AC(), out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination); out.gain.linearRampToValueAtTime(0.05, ac.currentTime + 3);
        const notes = [261.6, 329.6, 392, 329.6, 293.7, 349.2, 440, 349.2]; let k = 0;
        const play = () => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'sine'; o.frequency.value = notes[k++ % notes.length]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.4); g.gain.linearRampToValueAtTime(0, t + 2.2); o.connect(g); g.connect(out); o.start(t); o.stop(t + 2.4); };
        play(); const iv = setInterval(play, 1500);
        return () => { clearInterval(iv); out.gain.setTargetAtTime(0, ac.currentTime, 0.3); setTimeout(() => ac.close().catch(() => {}), 1200); };
    }
    async function renderUneVie(host, T) {
        const tr = await T.tree(), st = T.start(tr);
        host.innerHTML = `<form class="h-tr-panel h-tr-row" data-uv-form><div style="min-width:260px"><span class="pk-lab">${i18n('La vie de')}</span>${T.personField('who', st?.id)}</div>
            <label>${i18n('Secondes par image')}<input type="number" name="sec" min="3" max="60" value="6" style="width:5em"></label>
            <label class="checkbox-line"><input type="checkbox" name="voice"> ${i18n('Raconter à voix haute')}</label><label class="checkbox-line"><input type="checkbox" name="music" checked> ${i18n('Musique douce')}</label></form>
            <p class="h-tr-muted">${i18n('En plein écran : le portrait, chaque étape avec sa date et son lieu, les photos, la carte. Espace = pause, flèches = avant / après, Échap = fin.')}</p><div data-uv-prev></div>`;
        const form = host.querySelector('[data-uv-form]'), prev = host.querySelector('[data-uv-prev]');
        let slides = [], cur = null;
        const load = async () => {
            const id = Number(form.elements.who.value) || st?.id, p = tr.byId.get(id); cur = p || null;
            if (!p) { slides = []; prev.innerHTML = T.empty(i18n('Choisis une personne.'), {icon: '🎞'}); return; }
            const photos = await T.api('tresor_photos', {person_id: p.id}).then(r => r.photos || []).catch(() => []);
            slides = vieSlides(T, tr, p, photos);
            const n = k => slides.filter(s => s.kind === k).length;
            prev.innerHTML = `<p data-uv-count>${T.esc(i18n('{n} images : {e} étapes, {ph} photos{map}.', {n: String(slides.length), e: String(n('event')), ph: String(n('photo')), map: n('map') ? i18n(', une carte') : ''}))}</p><ol class="h-tr-uv-list">${slides.filter(s => s.kind === 'event').map(s => `<li><b>${T.esc(s.title)}</b> <small class="h-tr-muted">${T.esc(s.sub)}</small></li>`).join('')}</ol>`;
        };
        form.addEventListener('change', load);
        form.addEventListener('submit', e => e.preventDefault());
        await load();
        T.actions(host, {primary: {label: i18n('🎞 Lancer le diaporama'), attrs: 'data-uv-go', run: () => play()},
            more: document.body.classList.contains('is-kiosk') || window.LCNDA_GUEST || !ext.openAnimStudio ? [] : [{label: i18n('🎬 Petit film (Studio)'), attrs: 'data-uv-film', title: i18n('Le petit film de l’ancêtre : un projet du Studio d’animation fait tout seul, à retoucher'), run: () => ext.tresorLifeFilm?.dialog(T, Number(form.elements.who.value) || 0)}]});
        function play() {
            if (slides.length < 2) return T.toast(i18n('Pas assez d’éléments pour un diaporama.'), 'error');
            const sec = Math.max(3, Number(form.elements.sec.value) || 6), voice = form.elements.voice.checked, stopMusic = form.elements.music.checked ? vieMusic() : () => {};
            const ov = document.createElement('div'); ov.className = 'h-tr-veillee h-tr-unevie'; ov.tabIndex = 0; ov.dataset.uvShow = '1'; document.body.appendChild(ov);
            let i = 0, timer = null, paused = false, alive = true, turn = 0;
            const close = () => { if (!alive) return; alive = false; clearTimeout(timer); T.hush(); stopMusic(); document.removeEventListener('keydown', key, true); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); ov.remove(); };
            const go = n => { i = Math.max(0, Math.min(slides.length - 1, n)); draw(); };
            const draw = async () => {
                clearTimeout(timer); T.hush(); const x = slides[i], my = ++turn;
                const pic = x.kind === 'map' ? vieMapSvg(T, x.pts) : x.img ? `<img src="${x.img}" alt="">` : `<div class="h-tr-vl-ini">${x.kind === 'event' ? '📍' : T.esc(((cur?.first || '?')[0] || '') + ((cur?.last || '')[0] || ''))}</div>`;
                ov.innerHTML = `<div class="h-tr-vl-slide is-${x.kind}">${pic}<h2>${T.esc(x.title)}</h2>${x.sub ? `<p class="h-tr-vl-sub">${T.esc(x.sub)}</p>` : ''}${x.text ? `<p class="h-tr-vl-text">${T.esc(x.text)}</p>` : ''}</div>
                    <div class="h-tr-vl-bar"><span>${i + 1} / ${slides.length}</span><button type="button" data-uv="prev" aria-label="${T.esc(i18n('Avant'))}">◀</button><button type="button" data-uv="pause" aria-label="${T.esc(i18n('Pause'))}">${paused ? '▶' : '⏸'}</button><button type="button" data-uv="next" aria-label="${T.esc(i18n('Après'))}">▶▶</button><button type="button" data-uv="close">${T.esc(i18n('✕ Fin'))}</button></div>`;
                if (paused) return;
                const t0 = Date.now(); if (voice && x.kind !== 'map') await T.say([x.title, x.sub, x.text].filter(Boolean).join('. '));
                if (my !== turn || !alive || paused) return;
                timer = setTimeout(() => { if (i < slides.length - 1) go(i + 1); else close(); }, Math.max(1200, sec * 1000 - (Date.now() - t0)));
            };
            const key = e => { if (!alive) return; if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); else if (e.key === ' ') { e.preventDefault(); paused = !paused; draw(); } };
            document.addEventListener('keydown', key, true);
            ov.addEventListener('click', ev => { const b = ev.target.closest('[data-uv]'); if (!b) return; const a = b.dataset.uv; if (a === 'close') close(); else if (a === 'prev') go(i - 1); else if (a === 'next') go(i + 1); else { paused = !paused; draw(); } });
            ov.requestFullscreen?.().catch(() => {});
            draw();
        }
    }
    F.push({key: 'une-vie', group: 'memoire', icon: '🎞', title: 'Une vie en diaporama', desc: 'Une personne, et le diaporama est prêt : son portrait, chaque étape avec sa date et son lieu, ses photos, la carte de sa vie ; ou 🎬 un petit film à retoucher dans le Studio.', render: renderUneVie});

    /* ═════════ 📮 Questionnaire aux anciens : préparer, télécharger, suivre, recevoir les réponses (lib/questions_proches.php) ═════════ */
    const QP_WORD = {prepared: ['À faire', 'yellow'], sent: ['En cours', 'blue'], answered: ['Terminé', 'green'], filed: ['Terminé', 'grey']};
    const QP_INTRO = 'Je fais l’histoire de notre famille et tes souvenirs comptent beaucoup. Réponds à ce que tu veux, avec tes mots : une phrase suffit, et tu peux en écrire autant que tu veux.';
    async function renderQuestionnaire(host, T) {
        const tr = await T.tree(), st = T.start(tr), ro = document.body.classList.contains('is-kiosk');
        const qp = (op, body = {}) => T.post('qp_write', {op, ...body}).then(r => r?.result || r);
        let tpl = null;
        try { tpl = (await T.api('qp_templates')).themes || []; } catch (_) { tpl = []; }
        const theme = tpl.find(t => t.key === 'personne') || tpl[0] || {questions: []};
        host.innerHTML = `${ro ? '' : `<form class="h-tr-panel h-tr-qp-new" data-qpn-form>
            <label>${i18n('Pour qui (le proche qui répond)')}<input name="to" required maxlength="160" placeholder="${T.esc(i18n('Tante Lucie'))}"></label>
            <div><span class="pk-lab">${i18n('Sur quel ancêtre ?')}</span>${T.personField('about', st?.id)}</div>
            <fieldset class="h-tr-qp-qs"><legend>${i18n('Les questions')}</legend>${(theme.questions || []).slice(0, 10).map((q, i) => `<label class="checkbox-line"><input type="checkbox" name="q" value="${i}" ${i < 5 ? 'checked' : ''}> ${T.esc(String(q.text || ''))}</label>`).join('')}
                <label>${i18n('Une question à toi')}<input name="mine" maxlength="500" placeholder="${T.esc(i18n('Te souviens-tu de sa maison ?'))}"></label></fieldset>
            <div class="h-tr-row"><button type="submit" class="button">${i18n('📮 Préparer et télécharger')}</button><span class="h-tr-muted">${i18n('Un seul fichier à envoyer par e-mail ; il le remplit chez lui et te renvoie ses réponses.')}</span></div></form>`}
            <h3>${i18n('Mes questionnaires')}</h3><div data-qpn-list>${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture…')) : ''}</div>`;
        const list = host.querySelector('[data-qpn-list]');
        const draw = async () => {
            let rows = [];
            try { rows = (await T.api('qp_list')).questionnaires || []; } catch (err) { list.innerHTML = T.empty(i18n('Les questionnaires n’ont pas pu être lus.'), {icon: '⚠️'}); return; }
            list.innerHTML = rows.length ? `<ul class="h-tr-qp-list">${rows.map(r => { const [w, c] = QP_WORD[r.status] || QP_WORD.prepared;
                return `<li class="h-tr-qp-row" data-qpn-row="${r.id}"><div><b>${T.esc(r.title)}</b> ${window.LCNDA_UI?.badge ? window.LCNDA_UI.badge(i18n(w), c) : T.esc(i18n(w))}<br><small class="h-tr-muted">${T.esc([r.recipient_name, i18n('{n} questions', {n: String(r.question_count)}), r.answer_count ? i18n('{n} réponses', {n: String(r.answer_count)}) : ''].filter(Boolean).join(' · '))}</small></div>
                    ${ro ? '' : `<div class="h-tr-qp-acts"><button type="button" class="button small secondary" data-qpn-dl="${r.id}">${i18n('⤓ Télécharger')}</button>${r.status === 'prepared' ? `<button type="button" class="button small secondary" data-qpn-sent="${r.id}">${i18n('✉ Envoyé')}</button>` : ''}<button type="button" class="button small secondary" data-qpn-import>${i18n('⤒ Importer les réponses')}</button><button type="button" class="icon-action" data-qpn-more="${r.id}" title="${T.esc(i18n('Plus d’actions'))}" aria-label="${T.esc(i18n('Plus d’actions'))}">⋯</button></div>`}</li>`; }).join('')}</ul>`
                : T.empty(i18n('Aucun questionnaire pour l’instant'), {icon: '📮', hint: i18n('Prépare-en un ci-dessus : il part en un seul fichier, les réponses reviennent dans les fiches.')});
            list._rows = rows;
        };
        const download = async id => { const r = await qp('render', {id, mode: 'file'}); T.download(r.filename || 'questionnaire.html', new Blob([r.html], {type: 'text/html;charset=utf-8'})); T.toast(i18n('Questionnaire téléchargé : joins-le à un e-mail.')); };
        const remove = async id => { const r = (list._rows || []).find(x => x.id === id); await qp('delete', {id}); await draw(); A().undoToast?.(i18n('Questionnaire « {nm} » supprimé', {nm: r?.title || ''}), {undo: async () => { await qp('restore', {id}); await draw(); }}); };
        host.querySelector('[data-qpn-form]')?.addEventListener('submit', async e => {
            e.preventDefault(); const f = e.currentTarget, to = f.elements.to.value.trim(), pid = Number(f.elements.about.value) || 0, p = tr.byId.get(pid);
            if (!to) return T.fail(f.elements.to, i18n('Écris le nom du proche.'));
            const picked = [...f.querySelectorAll('input[name=q]:checked')].map(x => theme.questions[Number(x.value)]).filter(Boolean);
            const qs = [...picked.map(q => ({text: q.text, kind: q.kind || 'text', theme: q.theme || theme.key || '', person_id: pid})), ...(f.elements.mine.value.trim() ? [{text: f.elements.mine.value.trim(), kind: 'text', theme: '', person_id: pid}] : [])];
            if (!qs.length) return T.fail(f.elements.mine, i18n('Choisis au moins une question.'));
            try {
                const r = await qp('save', {title: p ? i18n('Tes souvenirs de {nm}', {nm: p.first || T.name(p)}) : i18n('Tes souvenirs de famille'), intro: i18n(QP_INTRO), recipient: 'txt:' + to, person_id: pid, questions: qs});
                const id = r?.questionnaire?.id; await draw(); if (id) await download(id);
                f.elements.to.value = ''; f.elements.mine.value = '';
            } catch (err) { T.toast(err.message || String(err), 'error'); }
        });
        list.addEventListener('click', async e => {
            const t = e.target.closest('[data-qpn-dl], [data-qpn-sent], [data-qpn-import], [data-qpn-more]'); if (!t) return;
            try {
                if (t.dataset.qpnDl) await download(Number(t.dataset.qpnDl));
                else if (t.dataset.qpnSent) { const id = Number(t.dataset.qpnSent); await qp('status', {id, status: 'sent'}); await draw(); A().undoToast?.(i18n('Questionnaire noté comme envoyé.'), {undo: async () => { await qp('status', {id, status: 'prepared'}); await draw(); }}); }
                else if (t.hasAttribute('data-qpn-import')) { if (window.LCNDA_QUESTIONS?.importAnswers) window.LCNDA_QUESTIONS.importAnswers({after: draw}); else T.toast(i18n('L’import des réponses n’est pas encore prêt.'), 'error'); }
                else if (t.dataset.qpnMore) { const id = Number(t.dataset.qpnMore); window.LCNDA_UI?.menuAt?.(t, [{icon: '⤓', label: i18n('Télécharger'), run: () => download(id)}, '-', {icon: '🗑', label: i18n('Supprimer'), danger: true, run: () => remove(id)}], {title: i18n('Questionnaire')}); }
            } catch (err) { T.toast(err.message || String(err), 'error'); }
        });
        list.addEventListener('contextmenu', e => { const row = e.target.closest('[data-qpn-row]'); if (!row || ro || e.shiftKey) return; const id = Number(row.dataset.qpnRow); window.LCNDA_UI?.contextMenu?.(e, [{icon: '⤓', label: i18n('Télécharger'), run: () => download(id)}, '-', {icon: '🗑', label: i18n('Supprimer'), danger: true, run: () => remove(id)}], {title: i18n('Questionnaire')}); });
        await draw();
    }
    F.push({key: 'questionnaire', group: 'memoire', icon: '📮', title: 'Questionnaire aux anciens', desc: 'Des questions sur un ancêtre envoyées en un fichier à un proche ; ses réponses reviennent dans les fiches.', render: renderQuestionnaire});
})();
