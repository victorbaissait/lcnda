/* LCNDA — Les autres carrés de la barre du haut (maquette : docs/design/topbar-heures-monde.html, sections 6, 7, 8 et 10).
 *  Tous cachés au départ ; on les coche dans Réglages → Apparence → « Boutons en haut à droite ». Le socle : app-carres.js.
 *  La plupart sont des raccourcis vers ce qui existait déjà (le dire dans la ligne) : sauvegarde (⌘⇧B), thème et taille du texte
 *  (genealogie-design), signets ★ et fiches récentes, journal et ⌘Z, anniversaires, dictée et lecture à voix haute (app-access.js),
 *  langue (app-i18n.js), convertisseur d'autrefois et aide à la lecture (heritage-lecture-autrefois.js), lien de parenté, contrôle
 *  de la base, fusion de doublons, designs, import, historique des écrans (Alt + ←), Sosa 1, agenda, rapport de sauvegarde,
 *  caractères spéciaux (Traitement de texte), générateur de codes QR (heritage-qr.js), impression, rappels, envoi d'un mémo vocal.
 *  Rien n'est envoyé en ligne. En consultation 🔒 et sur un appareil invité, ce qui modifie quelque chose ne fait rien. */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = ext.carres; if (!C) return;
    const A = () => window.LCNDA_APP || {};
    const {T, esc, fold, toast, undoToast, pop, reg, setBadge, setTip, elOf, readOnly, RO_MSG, data, setData, locale} = C;
    const S = () => A().state || {};
    const sk = id => { const k = A().shortcutKit; if (k?.run) return k.run(id); toast(T('Pas disponible ici.'), 'error'); };
    const go = (module, set = {}) => { Object.assign(S(), set); return A().setModule?.(module); };
    const openList = type => go('listes', {listType: type, precisePlaceKey: ''});
    const openTab = tab => go('maintenance', {maintenanceTab: tab});
    const personOpen = () => (S().module === 'personnes' && Number(S().currentPersonId)) || 0;
    const nameOf = p => A().personName ? A().personName(p) : [p?.first_name, p?.last_name].filter(Boolean).join(' ');
    const yearsOf = p => { try { const y = A().years ? String(A().years(p) || '') : ''; return /\d/.test(y) ? y : ''; } catch (_) { return ''; } };
    const rel = iso => { const t = Date.parse(iso || ''); if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); if (m < 1) return T('à l’instant'); if (m < 60) return T('il y a {n} min', {n: m}); const d = new Date(t), now = new Date(); if (d.toDateString() === now.toDateString()) return new Intl.DateTimeFormat(locale(), {hour: '2-digit', minute: '2-digit'}).format(d); return new Intl.DateTimeFormat(locale(), {day: 'numeric', month: 'short'}).format(d); };
    const empty = s => `<p class="lc-cr-empty">${esc(s)}</p>`;
    const personList = rows => rows.length ? `<ul class="lc-cr-list">${rows.map(r => `<li><button type="button" class="lc-cr-li" data-open-p="${Number(r.id) || 0}"><b>${esc(r.name)}</b><small>${esc(r.sub || '')}</small></button></li>`).join('')}</ul>` : '';
    const bindPersons = el => el.addEventListener('click', e => { const b = e.target.closest('[data-open-p]'); if (b && Number(b.dataset.openP)) { C.closePop(false); A().openPersonById?.(Number(b.dataset.openP)); } });
    /* le tableau de bord (signets, anniversaires, journal, rappels…) : lu une fois par minute au plus */
    let dashAt = 0, dashP = null;
    const dash = (fresh = false) => { if (!fresh && dashP && Date.now() - dashAt < 60000) return dashP; dashAt = Date.now(); dashP = A().api ? A().api('dashboard', {seed: Date.now() % 100000}).catch(e => { dashAt = 0; throw e; }) : Promise.reject(new Error('api')); return dashP; };
    let dayAt = 0, dayP = null;
    const day = (fresh = false) => { if (!fresh && dayP && Date.now() - dayAt < 30000) return dayP; dayAt = Date.now(); dayP = A().api('carres_jour').catch(e => { dayAt = 0; throw e; }); return dayP; };
    const loading = `<p class="lc-cr-empty">${esc(T('Chargement…'))}</p>`;
    async function popAsync(anchor, opts, fill) { const p = pop(anchor, {...opts, body: loading}); try { await fill(p); } catch (e) { p.set(empty(e?.message || String(e))); } return p; }
    const copy = async (text, msg) => { try { await navigator.clipboard.writeText(text); } catch (_) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (__) {} t.remove(); } toast(msg || T('Copié.')); };
    const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
    /* envoyer un fichier dans les médias d'une fiche (upload.php : mêmes contrôles que les Médias ; refusé en consultation) */
    async function toMedia(blob, name, {pid = 0, title = '', audio = false} = {}) {
        const st = S(); pid = pid || personOpen();
        if (!pid) throw new Error(T('Ouvre d’abord la fiche de la personne.'));
        const fd = new FormData(); fd.append('person_id', String(pid)); fd.append('csrf', st.csrf || ''); if (title) fd.append('title', title); if (audio) fd.append('audio_only', '1');
        fd.append('files[]', blob, name);
        const r = await fetch('upload.php', {method: 'POST', body: fd, headers: {'X-CSRF-Token': st.csrf || '', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
        const j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
        if (!r.ok || j.error) throw new Error(j.error || T('Envoi impossible'));
        const id = Number((j.media || [])[0]?.id || (j.media || [])[0]) || 0;
        return id;
    }
    const undoMedia = (msg, id) => undoToast(msg, async () => { if (id) await A().api('delete_media', {}, {method: 'POST', body: {media_id: id}}); }, '🗂');
    /** choisir une fiche (récentes) quand aucune n'est ouverte */
    const pickPersonHtml = () => { const rows = (A().dashboardRecentPeople?.() || []).slice(0, 12); return rows.length ? `<label>${esc(T('Pour la fiche'))} <select data-cr-pid>${rows.map(r => `<option value="${Number(r.id)}">${esc([r.name, r.years].filter(Boolean).join(' '))}</option>`).join('')}</select></label>` : `<p class="lc-cr-note">${esc(T('Ouvre d’abord la fiche de la personne.'))}</p>`; };

    /* ═══════════════════ Affichage ═══════════════════ */
    const isDark = () => document.documentElement.dataset.theme === 'dark';
    const design = () => A().readDesignSettings?.() || {};
    // (Réglages → Thème et couleurs ouvert : ses champs suivent, sinon ils remettaient l'ancien thème au clic suivant)
    const setDesign = d => { try { localStorage.setItem('genealogie-design', JSON.stringify(d)); } catch (_) {} A().syncDesignForm?.(['preset', 'themeMode', 'fontScale']); A().applyDesign?.(); };
    const paintTheme = () => { const el = elOf('theme'); if (!el) return; el.innerHTML = `<span aria-hidden="true">${isDark() ? '🌙' : '☀️'}</span>`; setTip(el, isDark() ? T('Thème : 🌙 Sombre (clic : ☀️ Clair)') : T('Thème : ☀️ Clair (clic : 🌙 Sombre)')); };
    reg({id: 'theme', icon: '🌓', label: 'Clair / sombre', tip: 'Thème clair ou sombre (le même réglage que Réglages → Thème et couleurs ; existait déjà)', group: 'Affichage', mobile: true,
        mount: () => setTimeout(paintTheme, 0),
        go: () => { const before = design(), dark = isDark();
            // 🌗 « Suivre l'ordinateur » : un clic ici choisit à la main (Mon thème, toujours), sinon l'ordinateur reprendrait la main
            if (dark) setDesign({...before, themeMode: 'fixe', preset: data().lightPreset && data().lightPreset !== 'dark' ? data().lightPreset : (before.preset && before.preset !== 'dark' && before.themeMode === 'auto' ? before.preset : 'portfolio')});
            else { setData('lightPreset', before.preset || 'portfolio'); setDesign({...before, themeMode: 'fixe', preset: 'dark'}); }
            paintTheme(); undoToast(dark ? T('☀️ Thème clair') : T('🌙 Thème sombre'), () => { setDesign(before); paintTheme(); }, '🌓'); }});
    new MutationObserver(paintTheme).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
    const SCALES = ['0.82', '0.88', '0.94', '1', '1.06', '1.13', '1.19', '1.25', '1.38', '1.5', '1.63', '1.75', '2'];
    reg({id: 'texte', icon: '🔠', label: 'Taille du texte', tip: 'Taille du texte de toute l’app (A− / A+ ; le même réglage que Réglages → Thème et couleurs ; existait déjà)', group: 'Affichage', pop: true,
        go: a => { const cur = () => { const v = String(design().fontScale || '1'); return SCALES.includes(v) ? v : '1'; };
            const body = () => `<div class="lc-cr-row lc-cr-big"><button type="button" class="button secondary" data-cr-ts="-1" aria-label="${esc(T('Plus petit'))}">A−</button><output>${Math.round(Number(cur()) * 100)} %</output><button type="button" class="button secondary" data-cr-ts="1" aria-label="${esc(T('Plus grand'))}">A+</button><button type="button" class="button small secondary" data-cr-ts="0">↺ 100 %</button></div>`;
            const p = pop(a, {title: `🔠 ${esc(T('Taille du texte'))}`, body: body(), onOpen: el => el.addEventListener('click', e => { const b = e.target.closest('[data-cr-ts]'); if (!b) return; const d = Number(b.dataset.crTs), before = design();
                const i = SCALES.indexOf(cur()), next = d === 0 ? '1' : SCALES[Math.max(0, Math.min(SCALES.length - 1, i + d))];
                setDesign({...before, fontScale: next}); p.set(body()); p.el.querySelector(`[data-cr-ts="${d}"]`)?.focus();
                undoToast(T('Taille du texte : {n} %', {n: Math.round(Number(next) * 100)}), () => setDesign(before), '🔠'); })}); }});
    const fsOn = () => !!document.fullscreenElement;
    reg({id: 'plein', icon: '⛶', label: 'Plein écran', tip: 'Plein écran (F11 ou Échap pour sortir)', group: 'Affichage',
        mount: el => window.LCNDA_PERF.tantQue(el, document, 'fullscreenchange', () => { setTip(el, fsOn() ? T('Quitter le plein écran') : T('Plein écran (F11 ou Échap pour sortir)')); el.classList.toggle('is-on', fsOn()); }),
        go: async () => { try { if (fsOn()) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch (_) { toast(T('Le plein écran n’est pas permis ici.'), 'error'); } }});
    reg({id: 'langue', icon: '🌐', label: 'Langue de l’app', tip: 'Langue de l’app (le même choix que dans les Réglages ; existait déjà)', group: 'Affichage', pop: true,
        go: a => { const I = window.LCNDA_I18N; if (!I) return; const cur = I.getLang?.() || 'fr';
            pop(a, {title: `🌐 ${esc(T('Langue de l’app'))}`, body: `<ul class="lc-cr-list">${(I.LANGS || []).map(l => `<li><button type="button" class="lc-cr-li${l.code === cur ? ' is-on' : ''}" data-cr-lang="${esc(l.code)}" lang="${esc(l.code)}"><b>${l.code === cur ? '✓ ' : ''}${esc(l.name)}</b><small>${esc(l.code.toUpperCase())}</small></button></li>`).join('')}</ul>`,
                onOpen: el => el.addEventListener('click', e => { const b = e.target.closest('[data-cr-lang]'); if (!b) return; C.closePop(true); const before = I.getLang?.() || 'fr'; I.setLang(b.dataset.crLang); undoToast(T('Langue changée.'), () => I.setLang(before), '🌐'); })}); }});

    /* ═══════════════════ Fiches ═══════════════════ */
    reg({id: 'signets', icon: '🔖', label: 'Mes signets', tip: 'Mes signets ★ (Ctrl + D sur une fiche ; existait déjà)', group: 'Fiches', pop: true,
        go: a => popAsync(a, {title: `🔖 ${esc(T('Mes signets'))}`}, async p => { const d = await dash(true), rows = (d.favorites || []).map(x => ({id: x.id, name: '★ ' + nameOf(x), sub: yearsOf(x)}));
            p.set(rows.length ? `<input type="search" class="lc-cr-search" data-cr-filter placeholder="${esc(T('Chercher'))}" aria-label="${esc(T('Chercher'))}">${personList(rows)}` : empty(T('Aucun signet : ★ « Ajouter aux signets » sur une fiche (Ctrl + D).')));
            bindPersons(p.el); p.el.querySelector('[data-cr-filter]')?.addEventListener('input', e => { const q = fold(e.target.value); p.el.querySelectorAll('.lc-cr-list li').forEach(li => { li.hidden = !!q && !fold(li.textContent).includes(q); }); }); })});
    reg({id: 'recents', icon: '🕘', label: 'Dernières fiches ouvertes', tip: 'Les 10 dernières fiches ouvertes (comme le widget « Fiches récentes » ; existait déjà)', group: 'Fiches', pop: true,
        go: a => { const rows = (A().dashboardRecentPeople?.() || []).slice(0, 10).map(r => ({id: r.id, name: r.name, sub: [/\d/.test(r.years || '') ? r.years : '', rel(r.seen_at)].filter(Boolean).join(' · ')}));
            const p = pop(a, {title: `🕘 ${esc(T('Dernières fiches ouvertes'))}`, body: rows.length ? personList(rows) : empty(T('Aucune fiche ouverte pour l’instant.'))}); bindPersons(p.el); }});
    reg({id: 'journal', icon: '↶', label: 'Dernières modifications', tip: 'Dernières modifications (Ctrl + Z annule la dernière ; existait déjà)', group: 'Fiches', pop: true, ro: true,
        go: a => popAsync(a, {title: `↶ ${esc(T('Dernières modifications'))}`, foot: `<button type="button" class="button small" data-cr-undo>↶ ${esc(T('Annuler la dernière'))}</button><button type="button" class="link-button" data-cr-all>${esc(T('Tout le journal ↗'))}</button>`}, async p => {
            const d = await dash(true), rows = (d.recent_changes || []).slice(0, 8);
            p.set(rows.length ? `<ul class="lc-cr-list">${rows.map(r => `<li class="lc-cr-li is-static"><b>${esc(r.summary || r.entity_label || '')}</b><small>${esc(rel(String(r.created_at || '').replace(' ', 'T') + 'Z'))}</small></li>`).join('')}</ul>` : empty(T('Rien de modifié pour l’instant.')));
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cr-undo]')) { p.close(); sk('undo'); } if (e.target.closest('[data-cr-all]')) { p.close(); openTab('changes'); } }); })});
    const todayRows = d => (d.today || (d.upcoming || []).filter(x => Number(x.days_until) === 0));
    reg({id: 'anniv', icon: '🎂', label: 'Anniversaires du jour', tip: 'Anniversaires du jour (comme le widget du tableau de bord ; existait déjà)', group: 'Fiches', pop: true,
        badge: async () => todayRows(await dash()).length,
        go: a => popAsync(a, {title: `🎂 ${esc(T('Anniversaires du jour'))}`}, async p => { const rows = todayRows(await dash(true)).map(r => ({id: r.person_id, name: r.title, sub: r.when_label || r.date_label || ''}));
            p.set(rows.length ? personList(rows) : empty(T('Aucun anniversaire aujourd’hui.'))); bindPersons(p.el); })});
    reg({id: 'hasard', icon: '🎲', label: 'Une fiche au hasard', tip: 'Ouvrir une fiche au hasard (comme le widget « Personne au hasard » ; existait déjà)', group: 'Découvrir',
        go: async () => { const d = await dash(true), r = d.random_person; if (!r?.id) return toast(T('Aucune fiche pour l’instant.'));
            A().openPersonById?.(Number(r.id)); toast(T('🎲 {n}', {n: nameOf(r)}), '', {action: {label: T('🎲 Encore ?'), run: () => C.byId('hasard').go()}}); }});
    reg({id: 'cejour', icon: '📅', label: 'Ce jour-là dans la famille', tip: 'Ce jour-là dans la famille : les événements d’un jour comme aujourd’hui, toutes années (existait déjà)', group: 'Découvrir', pop: true,
        badge: async () => todayRows(await dash()).length,
        go: a => popAsync(a, {title: `📅 ${esc(T('Ce jour-là dans la famille'))}`, sub: esc(new Intl.DateTimeFormat(locale(), {day: 'numeric', month: 'long'}).format(new Date()))}, async p => {
            const rows = todayRows(await dash(true)).map(r => ({id: r.person_id, name: r.title, sub: [r.date_label, r.when_label].filter(Boolean).join(' · ')}));
            p.set((rows.length ? personList(rows) : empty(T('Rien ce jour-là dans la famille.'))) + (window.LCNDA_CE_JOUR?.seeAlso ? window.LCNDA_CE_JOUR.seeAlso('famille') : '')); bindPersons(p.el); p.el.addEventListener('click', e => { if (e.target.closest('[data-cjl-go]')) setTimeout(() => C.closePop(false), 0); }); })});

    /* ═══════════════════ Outils ═══════════════════ */
    const backupLast = () => { const v = C.ls.get('genealogie-auto-backup-settings', {}) || {}; return Number(v.lastRun) || 0; };
    reg({id: 'sauver', icon: '💾', label: 'Sauvegarder maintenant', tip: () => { const t = backupLast(); return t ? T('Sauvegarder maintenant — dernière copie : {d}', {d: new Intl.DateTimeFormat(locale(), {dateStyle: 'medium', timeStyle: 'short'}).format(t)}) : 'Sauvegarder maintenant (⌘⇧B ; existait déjà)'; },
        group: 'Outils', ro: true, badge: async () => (Date.now() - backupLast() > 7 * 864e5 ? {n: 1, kind: 'dot'} : 0),
        go: async () => { await sk('backup_now'); setTimeout(() => C.refreshBadges(), 3000); }});
    reg({id: 'dictee', icon: '🎤', label: 'Dictée', tip: 'Dicter dans la case où est le curseur (Réglages → Accessibilité ; existait déjà)', group: 'Outils', mobile: true, pop: true, ro: true,
        go: a => { const X = ext.access; if (!X) return toast(T('Pas disponible ici.'), 'error'); const why = X.dictationWhy?.();
            const body = () => { const on = !!X.get().dictate; return `${why ? `<p class="lc-cr-note">⚠️ ${esc(why)}</p>` : ''}<p>${on ? esc(T('🎤 La dictée est allumée : clique dans une case de texte, puis 🎤 ou Ctrl + Maj + Espace.')) : esc(T('La dictée est éteinte.'))}</p><div class="lc-cr-row"><button type="button" class="button small" data-cr-dict ${why ? 'disabled' : ''}>${on ? esc(T('■ Éteindre la dictée')) : esc(T('🎤 Allumer la dictée'))}</button></div>`; };
            const p = pop(a, {title: `🎤 ${esc(T('Dictée'))}`, body: body(), onOpen: el => el.addEventListener('click', e => { if (!e.target.closest('[data-cr-dict]')) return; const was = !!X.get().dictate; X.set('dictate', !was); p.set(body()); undoToast(was ? T('Dictée éteinte.') : T('Dictée allumée.'), () => X.set('dictate', was), '🎤'); })}); }});
    reg({id: 'lire', icon: '🔊', label: 'Lire à voix haute', tip: 'Lire à voix haute la sélection, ou la fiche ouverte (voix de l’ordinateur ; existait déjà)', group: 'Outils', pop: true,
        go: a => { const X = ext.access; const sel = String(getSelection?.() || '').trim();
            pop(a, {title: `🔊 ${esc(T('Lire à voix haute'))}`, body: `<div class="lc-cr-row"><button type="button" class="button small" data-cr-say>▶ ${esc(SENS('Lire', 'play'))}</button><button type="button" class="button small secondary" data-cr-stop>■ ${esc(T('Arrêter'))}</button></div><p class="lc-cr-note">${esc(sel ? T('La sélection sera lue.') : T('La fiche ouverte sera lue.'))}</p>`,
                onOpen: el => el.addEventListener('click', e => { if (e.target.closest('[data-cr-say]')) { const t = sel || X?.personPageText?.() || ''; if (!t || !X?.speak?.(t)) toast(T('Rien à lire ici.')); } if (e.target.closest('[data-cr-stop]')) X?.stop?.(); })}); }});
    const calLine = () => { const t = Date.now(), L = locale(); const out = [];
        try { out.push(`${T('hébraïque')} : ${new Intl.DateTimeFormat(L + '-u-ca-hebrew', {day: 'numeric', month: 'long', year: 'numeric'}).format(t)}`); } catch (_) {}
        try { out.push(`${T('hégirien')} : ${new Intl.DateTimeFormat(L + '-u-ca-islamic-umalqura', {day: 'numeric', month: 'long', year: 'numeric'}).format(t)}`); } catch (_) {}
        return out; };
    reg({id: 'dates', icon: '📅', label: 'Convertisseur de dates', tip: 'Convertir une date : républicain ↔ grégorien, et aujourd’hui en julien, hébraïque, hégirien (existait déjà)', group: 'Outils', pop: true,
        go: a => pop(a, {title: `📅 ${esc(T('Convertisseur de dates'))}`, wide: true, body: `<ul class="lc-cr-list">${[C.clock.rectInner({...C.clock.RECT_DEF, time: false, cal: 'julian'}).long.split(' · ').pop(), ...calLine()].map(l => `<li class="lc-cr-li is-static"><span>${esc(l)}</span></li>`).join('')}</ul><div data-cr-af></div>`,
            onOpen: el => { const h = el.querySelector('[data-cr-af]'); if (ext.autrefois?.mount) ext.autrefois.mount(h, {tab: 'calendrier'}); else h.innerHTML = empty(T('Pas disponible ici.')); }})});
    reg({id: 'parente', icon: '🧬', label: 'Lien de parenté rapide', tip: 'Quel lien entre la personne de départ et la fiche ouverte ? (le calcul de Graphiques → Parenté ; existait déjà)', group: 'Outils',
        go: async () => { const id = personOpen(); if (!id) return toast(T('Ouvre une fiche d’abord.')); const d = await A().api('person', {id}); if (A().openKinPathDialog) A().openKinPathDialog(d.person || d); else go('graphiques'); }});
    /* ⏱ le minuteur de recherche : 25 min de travail / 5 min de pause. C'est LE Pomodoro de l'app (app-pomodoro.js, ext.pomodoro) :
     *  le même compte à rebours et le même réglage que le widget « ⏳ Minuteur » de l'Atelier en mode Pomodoro ; le temps de travail
     *  du jour est repris par ⏱ Temps de recherche. */
    const PM = () => ext.pomodoro;
    const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    function tmPaint() { const el = elOf('minuteur'), pm = PM(); if (!el || !pm) return; const on = pm.started(), st = pm.state(); el.classList.toggle('lc-cr-mobile', on); el.classList.toggle('is-on', on);
        const h = on ? `<span aria-hidden="true">⏱</span><span class="lc-cr-tiny">${mmss(pm.left())}</span>` : '<span aria-hidden="true">⏱</span>'; if (el.dataset.crHtml !== h) { const b = el.querySelector('.lc-cr-badge'); el.innerHTML = h; if (b) el.appendChild(b); el.dataset.crHtml = h; el.classList.toggle('is-wide', on); C.scheduleLayout(); }
        const dayMin = Math.round(pm.todayMs() / 60000);
        setTip(el, on ? T('Minuteur : {t} ({k}) · aujourd’hui {m} min', {t: mmss(pm.left()), k: st.brk ? T('pause') : T('travail'), m: dayMin}) : T('Minuteur de recherche : 25 min de travail, 5 min de pause')); }
    setInterval(() => { if (PM()?.started()) tmPaint(); }, 1000);
    window.addEventListener('lcnda-pomodoro', () => tmPaint());
    reg({id: 'minuteur', icon: '⏱', label: 'Minuteur de recherche', tip: 'Minuteur de recherche : 25 min de travail, 5 min de pause', group: 'Outils', pop: true,
        mount: () => setTimeout(tmPaint, 0),
        go: a => { const pm = PM(); if (!pm) return toast(T('Pas disponible ici.'), 'error');
            const body = () => { const c = pm.cfg(), st = pm.state(); return `<p class="lc-cr-bigtime">${mmss(pm.left())} <small>${esc(st.brk ? T('pause') : T('travail'))}</small></p><div class="lc-cr-row"><button type="button" class="button small" data-cr-tm="go">${pm.running() ? '⏸' : '▶'} ${esc(pm.running() ? T('Pause') : T('Démarrer'))}</button><button type="button" class="button small secondary" data-cr-tm="reset">↺ ${esc(T('Remettre'))}</button></div>
                <div class="lc-cr-row"><label>${esc(T('Travail'))} <input type="number" min="5" max="120" data-cr-tmw value="${c.work}" data-unit="min"></label><label>${esc(T('Pause'))} <input type="number" min="1" max="60" data-cr-tmp value="${c.pause}" data-unit="min"></label></div>
                <p class="lc-cr-note" data-cr-tmshared>🍅 ${esc(T('Le même Pomodoro que dans l’Atelier (widget ⏳ Minuteur, mode Pomodoro).'))}</p>`; };
            const p = pop(a, {title: `⏱ ${esc(T('Minuteur de recherche'))}`, body: body(), onOpen: el => {
                el.addEventListener('click', e => { const b = e.target.closest('[data-cr-tm]'); if (!b) return;
                    if (b.dataset.crTm === 'go') pm.toggle(); else pm.reset();
                    tmPaint(); p.set(body()); });
                el.addEventListener('change', e => { if (e.target.matches('[data-cr-tmw], [data-cr-tmp]')) pm.setCfg({work: Math.max(5, Math.min(120, Number(el.querySelector('[data-cr-tmw]').value) || 25)), pause: Math.max(1, Math.min(60, Number(el.querySelector('[data-cr-tmp]').value) || 5))}); });
                const iv = setInterval(() => { if (!el.isConnected) return clearInterval(iv); const o = el.querySelector('.lc-cr-bigtime'); if (o && pm.started()) o.innerHTML = `${mmss(pm.left())} <small>${esc(pm.state().brk ? T('pause') : T('travail'))}</small>`; }, 1000); }}); }});
    /* 📸 capture d'écran : le navigateur demande l'autorisation ; rien n'est envoyé ; rangée dans les médias de la fiche ouverte (ou choisie) */
    reg({id: 'capture', icon: '📸', label: 'Capture d’écran', tip: 'Capturer l’écran et le ranger dans les médias (rien n’est envoyé en ligne)', group: 'Outils', pop: true, ro: true,
        go: a => { const p = pop(a, {title: `📸 ${esc(T('Capture d’écran'))}`, wide: true, body: `<div class="lc-cr-row"><button type="button" class="button small" data-cr-cap>▭ ${esc(T('Cette page'))}</button></div><p class="lc-cr-note">${esc(T('Le navigateur demande l’autorisation de capturer. Puis glisse sur l’image pour n’en garder qu’une zone.'))}</p><div data-cr-shot></div>`,
            onOpen: el => el.addEventListener('click', async e => {
                if (e.target.closest('[data-cr-cap]')) {
                    if (!navigator.mediaDevices?.getDisplayMedia) return toast(T('Ce navigateur ne sait pas capturer l’écran.'), 'error');
                    let stream; try { stream = await navigator.mediaDevices.getDisplayMedia({video: true, audio: false, preferCurrentTab: true}); } catch (_) { return toast(T('Capture refusée.')); }
                    const v = document.createElement('video'); v.srcObject = stream; v.muted = true; await v.play().catch(() => {}); await new Promise(r => setTimeout(r, 300));
                    const cv = document.createElement('canvas'); cv.width = v.videoWidth || 1280; cv.height = v.videoHeight || 720; cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height); stream.getTracks().forEach(t => t.stop());
                    shotUi(el.querySelector('[data-cr-shot]'), cv); p.place();
                }
            })}); }});
    function shotUi(host, cv) {
        let crop = null; host.innerHTML = `<div class="lc-cr-shot"><img alt="${esc(T('Capture'))}" src="${cv.toDataURL('image/png')}"><i hidden></i></div><div class="lc-cr-row"><label>${esc(T('Nom'))} <input data-cr-nm value="${esc(T('Capture'))} ${esc(new Date().toLocaleString(locale()))}"></label>${personOpen() ? '' : pickPersonHtml()}<button type="button" class="button small" data-cr-keep>🗂 ${esc(T('Ranger dans les médias'))}</button></div>`;
        const box = host.querySelector('.lc-cr-shot'), sel = box.querySelector('i'); let st = null;
        const at = e => { const r = box.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
        box.addEventListener('pointerdown', e => { st = at(e); box.setPointerCapture?.(e.pointerId); });
        box.addEventListener('pointermove', e => { if (!st) return; const b = at(e); crop = [Math.min(st[0], b[0]), Math.min(st[1], b[1]), Math.abs(b[0] - st[0]), Math.abs(b[1] - st[1])]; Object.assign(sel.style, {left: crop[0] * 100 + '%', top: crop[1] * 100 + '%', width: crop[2] * 100 + '%', height: crop[3] * 100 + '%'}); sel.hidden = false; });
        box.addEventListener('pointerup', () => { st = null; if (crop && (crop[2] < .02 || crop[3] < .02)) { crop = null; sel.hidden = true; } });
        host.querySelector('[data-cr-keep]').addEventListener('click', async () => {
            let out = cv; if (crop) { out = document.createElement('canvas'); out.width = Math.round(cv.width * crop[2]); out.height = Math.round(cv.height * crop[3]); out.getContext('2d').drawImage(cv, cv.width * crop[0], cv.height * crop[1], out.width, out.height, 0, 0, out.width, out.height); }
            const blob = await new Promise(r => out.toBlob(r, 'image/png')), nm = host.querySelector('[data-cr-nm]').value.trim() || T('Capture');
            try { const id = await toMedia(blob, 'capture.png', {pid: Number(host.querySelector('[data-cr-pid]')?.value) || 0, title: nm}); C.closePop(true); undoMedia(T('Capture rangée dans les médias.'), id); } catch (e) { toast(e.message, 'error'); }
        });
    }
    reg({id: 'mots', icon: '📖', label: 'Mots anciens', tip: 'Chercher un mot ancien, une abréviation, un métier d’autrefois (Aide à la lecture des actes ; existait déjà)', group: 'Découvrir', mobile: true, pop: true,
        go: a => pop(a, {title: `📖 ${esc(T('Mots anciens'))}`, wide: true, body: '<div data-cr-la></div>', onOpen: el => { const h = el.querySelector('[data-cr-la]'); if (ext.readingAid?.mount) ext.readingAid.mount(h, {}); else h.innerHTML = empty(T('Pas disponible ici.')); }})});
    reg({id: 'design', icon: '🎨', label: 'Changer de design', tip: 'Changer de design (les designs de l’app ; existait déjà)', group: 'Affichage', pop: true,
        go: a => { const all = window.LCNDA_ALL_DESIGN_PRESETS?.() || {}, cur = design().preset || 'portfolio';
            const names = (window.LCNDA_DESIGN_PRESET_LIST?.() || Object.keys(all).map(id => ({id, label: id}))).filter(x => !x.hidden && all[x.id]);
            pop(a, {title: `🎨 ${esc(T('Changer de design'))}`, body: `<ul class="lc-cr-list">${names.slice(0, 60).map(({id: k, label}) => [k, all[k], label]).map(([k, v, label]) => `<li><button type="button" class="lc-cr-li${k === cur ? ' is-on' : ''}" data-cr-ds="${esc(k)}"><b>${k === cur ? '✓ ' : ''}${esc(T(label))}</b><i class="lc-cr-sw" style="background:${esc(/^#[0-9a-f]{3,8}$/i.test(v?.blue || '') ? v.blue : 'transparent')}"></i></button></li>`).join('')}</ul>`,
                onOpen: el => el.addEventListener('click', e => { const b = e.target.closest('[data-cr-ds]'); if (!b) return; const before = design(); setDesign({...before, preset: b.dataset.crDs, ...(all[b.dataset.crDs]?.blue ? {blue: all[b.dataset.crDs].blue} : {})}); C.closePop(true); undoToast(T('Design changé.'), () => setDesign(before), '🎨'); })}); }});
    reg({id: 'import', icon: '📥', label: 'Importer vite', tip: 'Déposer ici une photo, un PDF (médias de la fiche ouverte) ou ouvrir l’import (GEDCOM… ; existait déjà)', group: 'Outils', ro: true,
        mount: el => { el.addEventListener('dragover', e => { if (readOnly()) return; e.preventDefault(); el.classList.add('is-over'); }); el.addEventListener('dragleave', () => el.classList.remove('is-over'));
            el.addEventListener('drop', async e => { el.classList.remove('is-over'); if (readOnly()) return; const f = e.dataTransfer?.files?.[0]; if (!f) return; e.preventDefault();
                if (/^(image\/|application\/pdf|audio\/)/.test(f.type) && personOpen()) { try { const id = await toMedia(f, f.name, {title: f.name.replace(/\.[^.]+$/, '')}); undoMedia(T('« {f} » rangé dans les médias.', {f: f.name}), id); } catch (err) { toast(err.message, 'error'); } }
                else { openTab('import'); toast(T('Choisis le fichier dans l’import (avec son aperçu avant).')); } }); },
        go: () => openTab('import')});
    reg({id: 'lien', icon: '🔗', label: 'Copier le lien de l’écran', tip: 'Copier le lien de cet écran (seulement l’adresse : aucune donnée n’est envoyée)', group: 'Outils',
        go: () => copy(location.href, T('Lien copié.'))});
    const tips = () => { const K = A().shortcutKit; const l = (K?.commands?.() || []).map(c => { const k = K.comboOf?.(c.id) || ''; return {l: c.label, k: k && K.comboLabel ? K.comboLabel(k) : k}; }).filter(x => x.k); return l.length ? l : [{l: T('Recherche rapide'), k: '⌘K'}]; };
    const tipIdx = () => { const d = new Date(), n = Math.floor(d.getTime() / 864e5), l = tips().length; return ((data().tipShift || 0) + n) % l; };
    reg({id: 'astuce', icon: '💡', label: 'L’astuce du jour', tip: 'L’astuce du jour (une par jour ; tirée des raccourcis de l’app)', group: 'Découvrir', pop: true,
        badge: async () => (data().tipRead === new Date().toDateString() ? 0 : {n: 1, kind: 'blue'}),
        go: a => { const body = () => { const t = tips()[tipIdx()]; return `<p class="lc-cr-tipday"><kbd>${esc(t.k)}</kbd> ${esc(T(t.l))}</p><div class="lc-cr-row"><button type="button" class="button small secondary" data-cr-next>${esc(T('Suivante ›'))}</button><button type="button" class="link-button" data-cr-keys>${esc(T('Tous les raccourcis ↗'))}</button></div>`; };
            setData('tipRead', new Date().toDateString()); setBadge(elOf('astuce'), 0);
            const p = pop(a, {title: `💡 ${esc(T('L’astuce du jour'))}`, body: body(), onOpen: el => el.addEventListener('click', e => { if (e.target.closest('[data-cr-next]')) { setData('tipShift', (data().tipShift || 0) + 1); p.set(body()); } if (e.target.closest('[data-cr-keys]')) { p.close(); openTab('raccourcis'); } })}); }});

    /* ═══════════════════ Échéances et alertes ═══════════════════ */
    reg({id: 'incoh', icon: '⚠️', label: 'Incohérences', tip: 'À vérifier : dates, âges, parents (le ✅ Contrôle de la base ; existait déjà)', group: 'Échéances et alertes',
        badge: async () => Number((await A().api('controle_summary'))?.total) || 0, go: () => openTab('controle')});
    reg({id: 'doublons', icon: '🧹', label: 'Doublons à vérifier', tip: 'Doublons probables : comparer et fusionner (la fusion de doublons ; existait déjà)', group: 'Échéances et alertes', ro: true, go: () => openTab('duplicates')});
    reg({id: 'pistes', icon: '📌', label: 'Mes pistes à suivre', tip: 'Mes pistes à suivre (Enquêtes → Pistes ; existait déjà)', group: 'Échéances et alertes', go: () => go('enquetes', {enquetesTab: 'pistes', currentInvestigationId: 0})});

    /* ═══════════════════ Fiche ouverte ═══════════════════ */
    const needPerson = el => { const on = !!personOpen(); el.classList.toggle('is-off', !on); el.setAttribute('aria-disabled', String(!on)); };
    const watchPerson = el => { needPerson(el); const on = window.LCNDA_PERF.tantQue; on(el, window, 'hashchange', () => setTimeout(() => needPerson(el), 300)); on(el, document, 'click', () => setTimeout(() => needPerson(el), 400)); };
    const box = (p, cls = '') => p ? `<button type="button" class="lc-cr-tree-box ${cls}" data-open-p="${Number(p.id)}"><b>${esc(nameOf(p))}</b><small>${esc(yearsOf(p))}</small></button>` : `<span class="lc-cr-tree-box is-none ${cls}">?</span>`;
    reg({id: 'miniarbre', icon: '🌳', label: 'Mini-arbre de la fiche ouverte', tip: 'Mini-arbre de la fiche ouverte : parents, grands-parents, enfants (grisé sans fiche ouverte)', group: 'Fiche ouverte', pop: true, mount: watchPerson,
        go: a => { const id = personOpen(); if (!id) return toast(T('Ouvre une fiche d’abord.'));
            return popAsync(a, {title: `🌳 ${esc(T('Mini-arbre'))}`, wide: true}, async p => { const d = await A().api('person', {id}), me = d.person, par = (d.parents || []).slice(0, 2);
                const gp = await Promise.all(par.map(x => A().api('person', {id: x.id}).then(r => (r.parents || []).slice(0, 2)).catch(() => [])));
                p.set(`<div class="lc-cr-tree"><div class="lc-cr-tree-row">${[0, 1].map(i => [0, 1].map(j => box(gp[i]?.[j], 'is-small')).join('')).join('')}</div><div class="lc-cr-tree-row">${box(par[0])}${box(par[1])}</div><div class="lc-cr-tree-row">${box(me, 'is-me')}</div><div class="lc-cr-tree-row">${(d.children || []).slice(0, 6).map(c => box(c, 'is-small')).join('') || ''}</div></div>`); bindPersons(p.el); }); }});
    reg({id: 'minicarte', icon: '🗺', label: 'Mini-carte des lieux de la fiche', tip: 'Les lieux de la fiche ouverte, sur un petit dessin (rien n’est chargé d’Internet)', group: 'Fiche ouverte', pop: true, mount: watchPerson,
        go: a => { const id = personOpen(); if (!id) return toast(T('Ouvre une fiche d’abord.'));
            return popAsync(a, {title: `🗺 ${esc(T('Mini-carte des lieux'))}`, wide: true, foot: `<button type="button" class="link-button" data-cr-map>${esc(T('Ouvrir la carte ↗'))}</button>`}, async p => {
                const d = await A().api('person', {id}), seen = new Map();
                (d.events || []).forEach(e => { const la = Number(e.latitude), lo = Number(e.longitude); if (e.place_name && Number.isFinite(la) && Number.isFinite(lo) && (la || lo) && !seen.has(e.place_name)) seen.set(e.place_name, [la, lo, e.year || '']); });
                const pts = [...seen.entries()];
                if (!pts.length) { p.set(empty(T('Aucun lieu placé sur la carte pour cette fiche.'))); }
                else { const las = pts.map(x => x[1][0]), los = pts.map(x => x[1][1]), [a0, a1, o0, o1] = [Math.min(...las), Math.max(...las), Math.min(...los), Math.max(...los)], dx = Math.max(o1 - o0, .5), dy = Math.max(a1 - a0, .5);
                    const X = lo => 20 + (lo - o0) / dx * 280, Y = la => 180 - (la - a0) / dy * 160;
                    p.set(`<svg class="lc-cr-map" viewBox="0 0 320 200" role="img" aria-label="${esc(T('Les lieux de la fiche'))}"><rect x="1" y="1" width="318" height="198" fill="none" stroke="currentColor" stroke-dasharray="3 3"/>${pts.map(([n, [la, lo]], i) => `<circle cx="${X(lo).toFixed(1)}" cy="${Y(la).toFixed(1)}" r="5" fill="var(--blue, #055dff)" stroke="currentColor"/><text x="${(X(lo) + 7).toFixed(1)}" y="${(Y(la) + 4).toFixed(1)}" font-size="10" fill="currentColor">${i + 1}</text>`).join('')}</svg><ol class="lc-cr-places">${pts.map(([n, [, , y]]) => `<li>${esc(n)}${y ? ` <small>${esc(y)}</small>` : ''}</li>`).join('')}</ol>`); }
                p.el.addEventListener('click', e => { if (e.target.closest('[data-cr-map]')) { p.close(); go('carte'); } }); }); }});

    /* ═══════════════════ Mon travail ═══════════════════ */
    const GOALS = {sourced: ['sourcer {n} fiches', 'sources'], created: ['créer {n} fiches', 'created'], modified: ['modifier {n} fiches', 'modified'], media: ['ranger {n} médias', 'media']};
    const goal = () => { const g = data().goal || {}; return {kind: GOALS[g.kind] ? g.kind : 'modified', n: Math.max(1, Math.min(500, Number(g.n) || 10))}; };
    reg({id: 'objectif', icon: '🎯', label: 'Objectif du jour', tip: 'Objectif du jour : compté depuis le journal des modifications', group: 'Mon travail', pop: true,
        badge: async () => Number((await day())[GOALS[goal().kind][1]]) || 0,
        go: a => popAsync(a, {title: `🎯 ${esc(T('Objectif du jour'))}`}, async p => { const draw = async () => { const g = goal(), d = await day(true), v = Number(d[GOALS[g.kind][1]]) || 0, pc = Math.min(100, Math.round(v * 100 / g.n));
            p.set(`<p><b>${esc(T(GOALS[g.kind][0], {n: g.n}))}</b> · ${v} / ${g.n}${v >= g.n ? ` · 🎉 ${esc(T('atteint'))}` : ''}</p><div class="lc-cr-bar" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pc}%"></i></div>
                <div class="lc-cr-row"><select data-cr-gk aria-label="${esc(T('Objectif'))}">${Object.entries(GOALS).map(([k, [l]]) => `<option value="${k}" ${k === g.kind ? 'selected' : ''}>${esc(T(l, {n: 'N'}))}</option>`).join('')}</select><label>N <input type="number" min="1" max="500" data-cr-gn value="${g.n}"></label></div>`); };
            await draw(); p.el.addEventListener('change', e => { if (e.target.matches('[data-cr-gk], [data-cr-gn]')) { setData('goal', {kind: p.el.querySelector('[data-cr-gk]').value, n: Number(p.el.querySelector('[data-cr-gn]').value) || 10}); draw(); C.refreshBadges(); } }); })});
    reg({id: 'journee', icon: '📈', label: 'Ma journée', tip: 'Aujourd’hui : fiches créées, modifiées, sources (calculé depuis le journal ; rien n’est envoyé)', group: 'Mon travail', pop: true,
        go: a => popAsync(a, {title: `📈 ${esc(T('Ma journée'))}`}, async p => { const d = await day(true);
            p.set(`<ul class="lc-cr-stats"><li><b>${d.created}</b> ${esc(T('fiches créées'))}</li><li><b>${d.modified}</b> ${esc(T('modifiées'))}</li><li><b>${d.sources}</b> ${esc(T('sources'))}</li><li><b>${d.media}</b> ${esc(T('médias'))}</li></ul>`); })});
    /* ✅ Ma liste à faire : ses tâches SONT des ⏰ Rappels (catégorie « À faire », date facultative ; lib/taches_carre.php) : elles sont
     *  dans les Rappels, le Calendrier (avec une date) et Tout chercher. Ajouter, cocher, retirer : les actions des Rappels (↶ Annuler).
     *  Les tâches notées avant dans le carré (réglage genealogie-carres-donnees → todo) sont recopiées UNE fois, par un POST, la première
     *  fois qu'on ouvre le carré (todoMoved ensuite ; le serveur garde aussi sa marque : un 2e envoi ne recopie rien ; la vieille liste
     *  n'est pas effacée). « 📋 Il y a aussi des tâches dans : … » : les autres listes de tâches, seulement signalées. Consultation : lecture seule. */
    const todoOld = () => (Array.isArray(data().todo) ? data().todo : []).filter(x => x && typeof x.t === 'string').slice(0, 100);
    let tdAt = 0, tdP = null, tdMove = null;
    const tasks = (fresh = false) => { if (!fresh && tdP && Date.now() - tdAt < 15000) return tdP; tdAt = Date.now(); tdP = A().api('carre_taches').catch(e => { tdAt = 0; throw e; }); return tdP; };
    const todoMove = () => { if (readOnly() || data().todoMoved || !todoOld().length) return Promise.resolve(null);
        tdMove = tdMove || A().api('carre_taches_write', {}, {method: 'POST', body: {op: 'migrate', items: todoOld()}}).then(r => { setData('todoMoved', new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)); tdAt = 0; return r; }).finally(() => { tdMove = null; });
        return tdMove; };
    const dueLabel = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return T('sans date'); const d = new Date(+m[1], +m[2] - 1, +m[3], 12); try { return new Intl.DateTimeFormat(locale(), {weekday: 'short', day: 'numeric', month: 'short'}).format(d); } catch (_) { return iso; } };
    reg({id: 'afaire', icon: '✅', label: 'Ma liste à faire', tip: 'Ma liste à faire : des cases à cocher, rangées dans les ⏰ Rappels (catégorie « À faire »)', group: 'Mon travail', pop: true,
        badge: async () => { const d = await tasks(); return d.items.filter(x => !x.done).length + (data().todoMoved ? 0 : todoOld().filter(x => !x.done).length); },
        go: a => popAsync(a, {title: `✅ ${esc(T('Ma liste à faire'))}`, sub: `<button type="button" class="lc-cr-chip" data-cr-tdrem title="${esc(T('Ouvrir les ⏰ Rappels'))}">⏰ ${esc(T('dans les Rappels'))} · « ${esc(T('À faire'))} »</button>`}, async p => {
            const ro = readOnly();
            try { const r = await todoMove(); if (r?.moved) toast(T('{n} tâche(s) de la liste recopiée(s) dans les Rappels.', {n: r.moved})); } catch (e) { toast(e?.message || String(e), 'error'); }
            let d = await tasks(true);
            const where = {person: x => T('fiche de {x}', {x: x.label}), atelier: () => T('Atelier'), cousinade: () => T('cousinade')};
            const body = () => { const l = d.items, o = d.elsewhere || [];
                return `${l.length ? `<ul class="lc-cr-todo">${l.map(x => `<li><label><input type="checkbox" data-cr-td="${x.id}" ${x.done ? 'checked' : ''} ${ro ? 'disabled' : ''}> <span class="${x.done ? 'is-done' : ''}">${esc(x.t)}</span> <small>${esc(dueLabel(x.due))}</small></label>${ro ? '' : `<button type="button" class="lc-cr-x is-small" data-cr-tdx="${x.id}" aria-label="${esc(T('Retirer'))}">✕</button>`}</li>`).join('')}</ul>` : empty(T('Rien à faire pour l’instant.'))}
                ${ro ? '' : `<form class="lc-cr-row" data-cr-tdf><input data-cr-tdt maxlength="140" placeholder="${esc(T('Une chose à faire…'))}" aria-label="${esc(T('Une chose à faire'))}"><input type="date" data-cr-tdd aria-label="${esc(T('Pour le (facultatif)'))}" title="${esc(T('Pour le (facultatif)'))}"><button type="submit" class="button small">＋ ${esc(T('Ajouter'))}</button></form>`}
                ${o.length ? `<p class="lc-cr-ban" data-cr-tdban>📋 ${esc(T('Il y a aussi des tâches dans :'))} ${o.map((x, i) => `<button type="button" class="link-button" data-cr-tdgo="${i}">${esc(where[x.k] ? where[x.k](x) : x.k)} (${Number(x.n) || 0}) ↗</button>`).join(' · ')}</p>` : ''}`; };
            const redraw = async () => { d = await tasks(true); if (p.el.isConnected) p.set(body()); C.refreshBadges(); };
            p.set(body());
            p.el.addEventListener('submit', async e => { e.preventDefault(); if (ro) return; const t = p.el.querySelector('[data-cr-tdt]').value.trim(); if (!t) return;
                try { await todoMove(); await A().api('save_standalone_reminder', {}, {method: 'POST', body: {title: t.slice(0, 140), reminder_due_at: p.el.querySelector('[data-cr-tdd]').value || '', reminder_mode: 'on', reminder_category: 'a_faire', notes: ''}}); await redraw(); p.el.querySelector('[data-cr-tdt]')?.focus(); } catch (er) { toast(er?.message || String(er), 'error'); } });
            p.el.addEventListener('change', async e => { const c = e.target.closest('[data-cr-td]'); if (!c || ro) return;
                try { await A().api('set_reminder_done', {}, {method: 'POST', body: {id: Number(c.dataset.crTd), done: c.checked ? 1 : 0, source_type: 'standalone'}}); await redraw(); } catch (er) { c.checked = !c.checked; toast(er?.message || String(er), 'error'); } });
            p.el.addEventListener('click', async e => {
                const x = e.target.closest('[data-cr-tdx]');
                if (x && !ro) { const id = Number(x.dataset.crTdx), gone = d.items.find(y => y.id === id), del = () => A().api('delete_standalone_reminder', {}, {method: 'POST', body: {id}});
                    try { await del(); A().undoDelete?.({type: 'standalone_reminder', id, message: T('« {t} » retiré', {t: gone?.t || ''}), redo: del, after: redraw}); await redraw(); } catch (er) { toast(er?.message || String(er), 'error'); } return; }
                const g = e.target.closest('[data-cr-tdgo]'); if (g) { const w = (d.elsewhere || [])[Number(g.dataset.crTdgo)]; if (!w) return; C.closePop(false);
                    if (w.k === 'person') return A().openPersonById?.(Number(w.id));
                    if (w.k === 'atelier') return go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0});
                    return openList('cousinades'); }
            });
            p.el.querySelector('[data-cr-tdrem]')?.addEventListener('click', () => { C.closePop(false); openList('reminders'); });
        })});
    reg({id: 'calendrier', icon: '🗓', label: 'Mini-calendrier du mois', tip: 'Le mois en cours : anniversaires soulignés (le widget « Agenda » et Mon agenda ; existait déjà)', group: 'Mon travail', pop: true,
        go: a => popAsync(a, {title: `🗓 ${esc(new Intl.DateTimeFormat(locale(), {month: 'long', year: 'numeric'}).format(new Date()))}`, foot: `<button type="button" class="link-button" data-cr-agenda>${esc(T('Mon agenda ↗'))}</button>`}, async p => {
            const d = await dash(), now = new Date(), y = now.getFullYear(), m = now.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
            const marks = {}; (d.upcoming || []).forEach(u => { const dd = new Date(Date.now() + Number(u.days_until) * 864e5); if (dd.getMonth() === m) (marks[dd.getDate()] = marks[dd.getDate()] || []).push(u); });
            const wd = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(locale(), {weekday: 'narrow'}).format(new Date(2024, 0, 1 + i)));
            p.set(`<div class="lc-cr-cal">${wd.map(w => `<b>${esc(w)}</b>`).join('')}${'<span></span>'.repeat(first)}${[...Array(n)].map((_, i) => `<button type="button" class="${marks[i + 1] ? 'is-mark' : ''}${i + 1 === now.getDate() ? ' is-today' : ''}" data-cr-day="${i + 1}" ${marks[i + 1] ? '' : 'tabindex="-1"'}>${i + 1}</button>`).join('')}</div><div data-cr-dayl></div>`);
            p.el.addEventListener('click', e => { const b = e.target.closest('[data-cr-day]'); if (b) { const l = (marks[b.dataset.crDay] || []).map(r => ({id: r.person_id, name: r.title, sub: r.date_label || ''})); p.el.querySelector('[data-cr-dayl]').innerHTML = l.length ? personList(l) : empty(T('Rien ce jour-là.')); } if (e.target.closest('[data-cr-agenda]')) { p.close(); openList('my_calendar'); } });
            bindPersons(p.el); })});
    reg({id: 'source', icon: '📚', label: 'Dernière source utilisée', tip: 'Les dernières sources : en ajouter une à la fiche ouverte (grisé sans fiche ouverte)', group: 'Mon travail', pop: true, ro: true,
        go: a => popAsync(a, {title: `📚 ${esc(T('Dernières sources'))}`}, async p => { const d = await day(true), l = d.last_sources || [];
            p.set(`${l.length ? `<ul class="lc-cr-list">${l.map(s => `<li class="lc-cr-li is-static"><b>${esc(s.title || T('Source sans titre'))}</b></li>`).join('')}</ul>` : empty(T('Aucune source touchée pour l’instant.'))}<div class="lc-cr-row"><button type="button" class="button small" data-cr-addsrc ${personOpen() ? '' : 'disabled'}>＋ ${esc(T('Une source à la fiche ouverte'))}</button></div>`);
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cr-addsrc]')) { p.close(); sk('add_source'); } }); })});

    /* ═══════════════════ Aller vite ═══════════════════ */
    reg({id: 'retour', icon: '⬅️', label: 'Écran précédent', tip: 'Écran précédent (Alt + ← ; existait déjà)', group: 'Aller vite', mobile: true, go: () => sk('back')});
    reg({id: 'avance', icon: '➡️', label: 'Écran suivant', tip: 'Écran suivant (Alt + → ; existait déjà)', group: 'Aller vite', go: () => sk('forward')});
    reg({id: 'mafiche', icon: '🏠', label: 'Ma fiche', tip: 'Ma fiche : la personne de départ (Sosa 1 ; existait déjà)', group: 'Aller vite', go: () => sk('go_root')});
    const favs = () => (Array.isArray(data().favs) ? data().favs : []).filter(f => f && typeof f.h === 'string' && /^#[^<>"]{0,200}$/.test(f.h)).slice(0, 30);
    const screenTitle = () => (document.querySelector('#workspace .page-header h1, #workspace .page-header h2, #sidebar-title')?.textContent || document.title).replace(/\s+/g, ' ').trim().slice(0, 80);
    reg({id: 'favoris', icon: '🗂', label: 'Mes écrans favoris', tip: 'Mes écrans favoris (« ☆ Épingler cet écran »)', group: 'Aller vite', pop: true,
        go: a => { const body = () => { const l = favs(); return `<div class="lc-cr-row"><button type="button" class="button small" data-cr-pin ${readOnly() ? 'disabled' : ''}>☆ ${esc(T('Épingler cet écran'))}</button></div>${l.length ? `<ul class="lc-cr-list">${l.map((f, i) => `<li class="lc-cr-favrow"><button type="button" class="lc-cr-li" data-cr-fav="${i}"><b>${esc(f.t)}</b></button><span class="lc-cr-mini"><button type="button" data-cr-fmv="${i}" data-d="-1" aria-label="${esc(T('Monter'))}">↑</button><button type="button" data-cr-fmv="${i}" data-d="1" aria-label="${esc(T('Descendre'))}">↓</button><button type="button" data-cr-fx="${i}" aria-label="${esc(T('Retirer'))}">✕</button></span></li>`).join('')}</ul>` : empty(T('Aucun écran épinglé.'))}`; };
            const p = pop(a, {title: `🗂 ${esc(T('Mes écrans favoris'))}`, body: body(), onOpen: el => el.addEventListener('click', e => {
                const save = l => { setData('favs', l); p.set(body()); };
                if (e.target.closest('[data-cr-pin]')) { const l = favs(); if (l.some(f => f.h === location.hash)) return toast(T('Déjà épinglé.')); save([...l, {h: location.hash || '#dashboard', t: screenTitle()}]); return; }
                const f = e.target.closest('[data-cr-fav]'); if (f) { const x = favs()[Number(f.dataset.crFav)]; p.close(); if (x) location.hash = x.h; return; }
                const mv = e.target.closest('[data-cr-fmv]'); if (mv) { const l = favs(), i = Number(mv.dataset.crFmv), j = i + Number(mv.dataset.d); if (j < 0 || j >= l.length) return; l.splice(j, 0, l.splice(i, 1)[0]); save(l); return; }
                const x = e.target.closest('[data-cr-fx]'); if (x) { const before = favs(), l = favs(), gone = l.splice(Number(x.dataset.crFx), 1)[0]; save(l); undoToast(T('« {t} » retiré', {t: gone.t}), () => { setData('favs', before); if (el.isConnected) p.set(body()); }, '🗂'); }
            })}); }});
    /* 📋 ce qu'on copie dans l'app, gardé jusqu'à la fermeture (sessionStorage) */
    const CLIP = 'lcnda-carres-presse-papiers';
    const clips = () => { try { const v = JSON.parse(sessionStorage.getItem(CLIP) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 10) : []; } catch (_) { return []; } };
    const setClips = l => { try { sessionStorage.setItem(CLIP, JSON.stringify(l.slice(0, 10))); } catch (_) {} };
    document.addEventListener('copy', () => setTimeout(() => { const t = String(getSelection?.() || '').trim(); if (t && t.length <= 2000) setClips([t, ...clips().filter(x => x !== t)]); }, 0));
    reg({id: 'presse', icon: '📋', label: 'Presse-papiers de l’app', tip: 'Les 10 dernières choses copiées dans l’app (gardées jusqu’à la fermeture)', group: 'Aller vite', pop: true, ro: true,
        go: a => { const body = () => { const l = clips(); return l.length ? `<ul class="lc-cr-list">${l.map((t, i) => `<li class="lc-cr-favrow"><button type="button" class="lc-cr-li" data-cr-clip="${i}"><span>${esc(t.slice(0, 120))}</span></button><span class="lc-cr-mini"><button type="button" data-cr-clx="${i}" aria-label="${esc(T('Oublier'))}">✕</button></span></li>`).join('')}</ul><div class="lc-cr-row"><button type="button" class="button small secondary" data-cr-clall>${esc(T('Tout effacer'))}</button></div>` : empty(T('Rien de copié dans l’app pour l’instant.')); };
            const p = pop(a, {title: `📋 ${esc(T('Presse-papiers de l’app'))}`, body: body(), onOpen: el => el.addEventListener('click', e => {
                const c = e.target.closest('[data-cr-clip]'); if (c) return copy(clips()[Number(c.dataset.crClip)] || '', T('Recopié.'));
                const x = e.target.closest('[data-cr-clx]'); if (x) { const l = clips(); l.splice(Number(x.dataset.crClx), 1); setClips(l); p.set(body()); return; }
                if (e.target.closest('[data-cr-clall]')) { const before = clips(); setClips([]); p.set(body()); undoToast(T('Presse-papiers effacé'), () => { setClips(before); if (el.isConnected) p.set(body()); }, '📋'); }
            })}); }});

    /* ═══════════════════ Petits outils ═══════════════════ */
    const parseD = s => { s = String(s || '').trim(); const approx = /^(vers|env\.?|~|circa|ca\.?)\s*/i.test(s); s = s.replace(/^(vers|env\.?|~|circa|ca\.?)\s*/i, '');
        let m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{3,4})$/.exec(s); if (m) return {d: new Date(+m[3], +m[2] - 1, +m[1]), approx};
        m = /^(\d{3,4})-(\d{1,2})-(\d{1,2})$/.exec(s); if (m) return {d: new Date(+m[1], +m[2] - 1, +m[3]), approx};
        m = /^(\d{3,4})$/.exec(s); if (m) return {d: new Date(+m[1], 6, 1), approx: true}; return null; };
    const ageTxt = (a, b) => { if (!a || !b) return ''; let [x, y] = a.d <= b.d ? [a.d, b.d] : [b.d, a.d]; let yy = y.getFullYear() - x.getFullYear(), mm = y.getMonth() - x.getMonth(), dd = y.getDate() - x.getDate();
        if (dd < 0) { mm--; dd += new Date(y.getFullYear(), y.getMonth(), 0).getDate(); } if (mm < 0) { yy--; mm += 12; }
        return a.approx || b.approx ? T('environ {y} ans', {y: yy}) : T('{y} ans, {m} mois, {d} jours', {y: yy, m: mm, d: dd}); };
    reg({id: 'age', icon: '🔢', label: 'Âge rapide', tip: 'Âge rapide : entre deux dates (« vers 1870 » compris)', group: 'Petits outils', pop: true,
        go: a => { const p = pop(a, {title: `🔢 ${esc(T('Âge rapide'))}`, body: `<div class="lc-cr-row"><label>${esc(T('De'))} <input data-cr-a1 placeholder="12/03/1872"></label><label>${esc(T('À'))} <input data-cr-a2 placeholder="${esc(new Date().toLocaleDateString('fr-FR'))}"></label></div><p class="lc-cr-bigtime" data-cr-ar aria-live="polite"></p><p class="lc-cr-note">${esc(T('Formats : 12/03/1872, 1872-03-12, 1872, vers 1870.'))}</p>`,
            onOpen: el => el.addEventListener('input', () => { const d1 = parseD(el.querySelector('[data-cr-a1]').value), v2 = el.querySelector('[data-cr-a2]').value.trim(), d2 = v2 ? parseD(v2) : {d: new Date(), approx: false};
                el.querySelector('[data-cr-ar]').textContent = d1 && d2 ? '→ ' + ageTxt(d1, d2) : ''; })}); p.el.querySelector('[data-cr-a1]')?.focus(); }});
    /* 🔍 la loupe : grossit ce qui est sous la souris (Échap pour sortir) */
    let loupeK = 0, loupeEl = null;
    const loupeOff = () => { loupeK = 0; document.documentElement.classList.remove('lc-cr-loupe'); if (loupeEl) { loupeEl.style.transform = ''; loupeEl.classList.remove('lc-cr-loupe-on'); loupeEl = null; } elOf('loupe')?.classList.remove('is-on'); };
    document.addEventListener('mousemove', e => { if (!loupeK) return; const t = e.target.closest?.('p, li, td, th, h1, h2, h3, h4, label, img, figure, .person-name, span, a, b'); if (!t || t.closest('.lc-cr-pop, .topbar')) return;
        if (t !== loupeEl) { if (loupeEl) { loupeEl.style.transform = ''; loupeEl.classList.remove('lc-cr-loupe-on'); } loupeEl = t; t.classList.add('lc-cr-loupe-on'); }
        const r = t.getBoundingClientRect(); t.style.transformOrigin = `${e.clientX - r.left}px ${e.clientY - r.top}px`; t.style.transform = `scale(${loupeK})`; }, {passive: true});
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && loupeK) loupeOff(); });
    reg({id: 'loupe', icon: '🔍', label: 'Loupe d’écran', tip: 'Loupe : grossir ce qui est sous la souris (Échap pour sortir)', group: 'Petits outils', mobile: true, pop: true,
        go: a => { const p = pop(a, {title: `🔍 ${esc(T('Loupe d’écran'))}`, body: `<div class="lc-cr-row">${[2, 3, 4].map(k => `<button type="button" class="button small ${loupeK === k ? '' : 'secondary'}" data-cr-lk="${k}">× ${k}</button>`).join('')}<button type="button" class="button small secondary" data-cr-lk="0">${esc(T('Arrêter'))}</button></div><p class="lc-cr-note">${esc(T('Pour lire un acte ou une petite date. Échap pour sortir.'))}</p>`,
            onOpen: el => el.addEventListener('click', e => { const b = e.target.closest('[data-cr-lk]'); if (!b) return; const k = Number(b.dataset.crLk); if (!k) loupeOff(); else { loupeK = k; document.documentElement.classList.add('lc-cr-loupe'); elOf('loupe')?.classList.add('is-on'); } p.close(); })}); }});
    const fsize = n => { n = Number(n) || 0; return n > 1e9 ? `${(n / 1e9).toFixed(1)} Go` : n > 1e6 ? `${Math.round(n / 1e6)} Mo` : `${Math.round(n / 1e3)} ko`; };
    reg({id: 'sante', icon: '💽', label: 'Santé de la base', tip: 'Taille de la base, dernière copie (les chiffres du rapport de sauvegarde ; existait déjà)', group: 'Petits outils', pop: true,
        go: a => popAsync(a, {title: `💽 ${esc(T('Santé de la base'))}`, foot: `<button type="button" class="link-button" data-cr-safe>${esc(T('Entretien ↗'))}</button>`}, async p => {
            const s = C.ls.get('genealogie-auto-backup-settings', {}) || {}, r = await A().api('backup_sqlite_status', {dir: s.dir || 'data/backups', max_files: s.maxFiles || 10}), lb = r.last_backup, last = backupLast();
            p.set(`<ul class="lc-cr-stats is-col"><li>${esc(T('Taille'))} <b>${esc(fsize(r.db_size))}</b></li><li>${esc(T('Copies gardées'))} <b>${Number(r.count) || 0}</b></li><li>${esc(T('Dernière copie'))} <b>${esc(last ? new Intl.DateTimeFormat(locale(), {dateStyle: 'medium', timeStyle: 'short'}).format(last) : (lb?.name || lb?.file || T('aucune')))}</b></li><li>${esc(T('Dossier'))} <b>${r.writable ? '✓' : '⚠️'}</b></li></ul>`);
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cr-safe]')) { p.close(); openTab('entretien'); } }); })});
    /* 🎵 la musique de l'ordinateur (fichiers choisis ; aucun site) */
    const MU = {list: [], i: 0, audio: null};
    const muPaint = () => { const el = elOf('musique'); if (!el) return; const on = !!MU.audio && !MU.audio.paused; el.classList.toggle('lc-cr-mobile', on); el.classList.toggle('is-on', on); setTip(el, MU.list.length ? T('Musique : {t} ({i} / {n})', {t: MU.list[MU.i]?.name || '', i: MU.i + 1, n: MU.list.length}) : T('Musique pendant le travail (fichiers de l’ordinateur)')); };
    const muPlay = i => { if (!MU.list.length) return; MU.i = (i + MU.list.length) % MU.list.length; if (!MU.audio) { MU.audio = new Audio(); MU.audio.addEventListener('ended', () => muPlay(MU.i + 1)); MU.audio.addEventListener('play', muPaint); MU.audio.addEventListener('pause', muPaint); } if (MU.audio.src) URL.revokeObjectURL(MU.audio.src); MU.audio.src = URL.createObjectURL(MU.list[MU.i]); MU.audio.play().catch(() => {}); muPaint(); };
    reg({id: 'musique', icon: '🎵', label: 'Musique pendant le travail', tip: 'Musique pendant le travail (fichiers de l’ordinateur)', group: 'Petits outils', pop: true,
        go: a => { const body = () => `<div class="lc-cr-row"><label class="button small secondary">📂 ${esc(T('Choisir des fichiers son'))}<input type="file" accept="audio/*" multiple hidden data-cr-mf></label></div>${MU.list.length ? `<p><b>${esc(MU.list[MU.i]?.name || '')}</b> <small>${MU.i + 1} / ${MU.list.length}</small></p><div class="lc-cr-row lc-cr-big"><button type="button" class="button secondary" data-cr-mu="-1" aria-label="${esc(T('Précédent'))}">⏮</button><button type="button" class="button" data-cr-mu="0" aria-label="${esc(T('Lecture / pause'))}">${MU.audio && !MU.audio.paused ? '⏸' : '▶'}</button><button type="button" class="button secondary" data-cr-mu="1" aria-label="${esc(T('Suivant'))}">⏭</button></div>` : empty(T('Aucun morceau choisi.'))}`;
            const p = pop(a, {title: `🎵 ${esc(T('Musique pendant le travail'))}`, body: body(), onOpen: el => {
                el.addEventListener('change', e => { if (!e.target.matches('[data-cr-mf]')) return; MU.list = [...e.target.files].filter(f => /^audio\//.test(f.type)).slice(0, 200); muPlay(0); p.set(body()); });
                el.addEventListener('click', e => { const b = e.target.closest('[data-cr-mu]'); if (!b) return; const d = Number(b.dataset.crMu); if (!d) { if (MU.audio?.paused) MU.audio.play().catch(() => {}); else MU.audio?.pause(); } else muPlay(MU.i + d); setTimeout(() => p.set(body()), 50); }); }}); }});

    /* ═══════════════════ Section 10 : huit carrés de plus ═══════════════════ */
    reg({id: 'mesures', icon: '📏', label: 'Mesures anciennes', tip: 'Convertir une mesure ancienne : aune, toise, arpent, setier… (🪙 Convertisseur d’autrefois ; existait déjà)', group: 'Petits outils', pop: true,
        go: a => pop(a, {title: `📏 ${esc(T('Mesures anciennes'))}`, wide: true, cls: 'lc-cr-p-mesures', body: '<div data-cr-af></div>', onOpen: el => { const h = el.querySelector('[data-cr-af]'); if (ext.autrefois?.mount) ext.autrefois.mount(h, {tab: 'mesures'}); else h.innerHTML = empty(T('Pas disponible ici.')); }})});
    const NO_RELIG = new Set(['✝', '✞', '✡', '☪', '☦', '☩', '♰', '♱']);
    /* Ω les familles viennent de app-glyphes.js (LCNDA_GLYPHES, une seule liste avec le Studio et le traitement de texte) ; en « Simple (comme avant) », les mêmes qu'avant */
    const GLY = () => window.LCNDA_GLYPHES;
    const LEGACY_GS = new Set(['fr', 'genea', 'old', 'acc', 'greek', 'cyr', 'money', 'sym', 'math']);
    const glyphs = () => { const l = GLY()?.sets?.('carre') || ext.glyphSets?.() || [['genea', 'Généalogie', '° ⚭ ∞ ⚮ ⚯ † ♂ ♀ ⚥ ~ ≈ ?'.split(' ')], ['fr', 'Typographie française', '« » “ ” ‘ ’ — – … · • § № ° ᵉ ʳ'.split(' ')], ['old', 'Lettres et abréviations anciennes', 'ſ ꝑ ꝓ ꝗ ꝯ ⁊ þ ð æ Æ œ Œ'.split(' ')]];
        return l.map(([k, n, cs]) => [k, n, cs.filter(c => c && (c.trim() || !LEGACY_GS.has(k)) && !NO_RELIG.has(c))]); };
    let lastField = null;
    document.addEventListener('focusin', e => { const t = e.target; if (t.matches?.('input[type=text], input[type=search], input:not([type]), textarea, [contenteditable="true"]') && !t.closest('.lc-cr-pop')) lastField = t; });
    const insertChar = ch => { const f = lastField; if (f && f.isConnected && !readOnly()) { f.focus(); if (f.isContentEditable) document.execCommand('insertText', false, ch); else { const s = f.selectionStart ?? f.value.length, e2 = f.selectionEnd ?? s; f.setRangeText(ch, s, e2, 'end'); f.dispatchEvent(new Event('input', {bubbles: true})); } toast(T('« {c} » tapé.', {c: ch})); return; } copy(ch, T('« {c} » copié.', {c: ch})); };
    reg({id: 'caracteres', icon: 'Ω', label: 'Caractères spéciaux', tip: 'Copier un caractère spécial : ⚭ † ° ſ « » … (les jeux du Traitement de texte ; existait déjà)', group: 'Petits outils', pop: true,
        go: a => { const G = GLY(), full = () => G?.mode() === 'complet'; let sets = glyphs(), cur = data().glyphSet && sets.some(s => s[0] === data().glyphSet) ? data().glyphSet : (sets.find(s => s[0] === 'genea') || sets[0])[0];
            const key = (k, c) => (LEGACY_GS.has(k) || !G ? `<button type="button" data-cr-ch="${esc(c)}" aria-label="${esc(c)}">${esc(c)}</button>` : G.keyHtml(c, {attr: 'data-cr-ch'})); // une famille ajoutée (⚙️ Réglages avancés) : les espaces portent leur nom
            const body = () => (full() ? '<div data-cr-glh></div>' : `<select data-cr-gs aria-label="${esc(T('Groupe'))}">${sets.map(([k, n]) => `<option value="${esc(k)}" ${k === cur ? 'selected' : ''}>${esc(T(n))}</option>`).join('')}</select><div class="lc-cr-glyphs">${(sets.find(s => s[0] === cur) || sets[0])[2].map(c => key(cur, c)).join('')}</div><p class="lc-cr-note">${esc(T('Clic : tapé dans la case où était le curseur, sinon copié.'))}${G ? ` <button type="button" class="lc-cr-glcfg" data-cr-glcfg>${esc(T('⚙️ Présentation'))}</button>` : ''}</p>`);
            const after = () => { const h = p.el.querySelector('[data-cr-glh]'); if (h && full()) G.mount(h, {place: 'carre', insert: insertChar, skip: NO_RELIG, onChange: redraw}); p.place(); };
            const redraw = () => { sets = glyphs(); if (!sets.some(s => s[0] === cur)) cur = (sets.find(s => s[0] === 'genea') || sets[0])[0]; p.set(body()); after(); };
            const p = pop(a, {title: `Ω ${esc(T('Caractères spéciaux'))}`, body: body(), cls: 'lc-cr-p-chars', onOpen: el => {
                el.addEventListener('change', e => { if (e.target.matches('[data-cr-gs]')) { cur = e.target.value; setData('glyphSet', cur); p.set(body()); p.el.querySelector('[data-cr-gs]')?.focus(); } });
                el.addEventListener('click', e => { if (e.target.closest('[data-cr-glcfg]')) { p.set('<div data-cr-glh></div>'); G.settings(p.el.querySelector('[data-cr-glh]'), {done: redraw}); return; } const b = e.target.closest('[data-cr-ch]'); if (b) insertChar(b.dataset.crCh); }); }});
            after(); }});
    /* ▦ le code QR de l'adresse de l'écran : fabriqué ici (heritage-qr.js), rien n'est envoyé en ligne */
    const qrSvg = text => { try { return ext.qr?.svg ? ext.qr.svg(text, {quiet: 4}).svg : ''; } catch (_) { return ''; } };
    reg({id: 'qr', icon: '▦', label: 'QR code de l’écran', tip: 'Le code QR de cet écran, pour le rouvrir sur un appareil de la maison (fabriqué ici : rien n’est envoyé)', group: 'Petits outils', pop: true,
        go: a => { const url = location.href, svg = qrSvg(url);
            const p = pop(a, {title: `▦ ${esc(T('QR code de l’écran'))}`, cls: 'lc-cr-p-qr', body: `${svg ? `<div class="lc-cr-qr" role="img" aria-label="${esc(T('Code QR : {x}', {x: url}))}">${svg}</div>` : empty(T('Le générateur de codes QR de l’app n’est pas chargé.'))}<p class="lc-cr-url">${esc(url)}</p><p class="lc-cr-note">${esc(T('Seulement l’adresse de l’écran : aucune donnée de l’arbre. Fabriqué sur cet ordinateur.'))}</p>
                <div class="lc-cr-row"><button type="button" class="button small secondary" data-cr-qrp ${svg ? '' : 'disabled'}>🖨 ${esc(T('Imprimer'))}</button><button type="button" class="button small secondary" data-cr-qrs ${svg ? '' : 'disabled'}>⤓ SVG</button>${C.layoutBtn(`data-cr-qrl ${svg ? '' : 'disabled'}`)}</div>`,
                onOpen: el => el.addEventListener('click', e => {
                    if (e.target.closest('[data-cr-qrs]')) dl(new Blob([svg], {type: 'image/svg+xml'}), 'qr-ecran.svg');
                    if (e.target.closest('[data-cr-qrl]')) { p.close(); C.toLayout(T('QR code de l’écran'), svg, [url]); }
                    if (e.target.closest('[data-cr-qrp]')) { p.close(); const doc = `<!doctype html><meta charset="utf-8"><title>QR</title><style>body{font:12pt Georgia,serif;text-align:center;margin:20mm}svg{width:70mm;height:70mm}</style>${svg}<p>${esc(screenTitle())}</p>`; /* 🖨 la fenêtre d'impression commune (K13) */ if (window.LCNDA_UI?.printDocument) window.LCNDA_UI.printDocument(doc, {title: T('QR code de l’écran')}); }
                })}); }});
    reg({id: 'imprimer', icon: '🖨', label: 'Imprimer cet écran', tip: 'Imprimer cet écran (⌘ P : « Imprimer la fiche ou l’écran » ; existait déjà)', group: 'Petits outils', go: () => sk('print')});
    /* ☕ le rappel de pause : un message doux toutes les N minutes (muet avec 🔕) */
    const pauseCfg = () => ({on: false, min: 50, ...(data().pause || {})});
    let pauseNext = 0;
    const pauseArm = () => { const c = pauseCfg(); pauseNext = c.on ? Date.now() + c.min * 60000 : 0; pausePaint(); };
    const pausePaint = () => { const el = elOf('pause'); if (!el) return; const c = pauseCfg(); el.classList.toggle('is-on', !!c.on);
        setTip(el, c.on && pauseNext ? T('Rappel de pause : toutes les {n} min (prochaine à {h})', {n: c.min, h: new Intl.DateTimeFormat(locale(), {hour: '2-digit', minute: '2-digit'}).format(pauseNext)}) : T('Rappel de pause : éteint')); };
    setInterval(() => { if (!pauseNext || Date.now() < pauseNext) return; pauseArm(); if (!document.documentElement.classList.contains('lc-cr-dnd')) toast(T('☕ Une petite pause ?')); }, 15000);
    reg({id: 'pause', icon: '☕', label: 'Rappel de pause', tip: 'Rappel de pause : un message doux toutes les 50 min', group: 'Mon rythme', pop: true,
        mount: () => setTimeout(() => { if (pauseCfg().on && !pauseNext) pauseArm(); else pausePaint(); }, 0),
        go: a => { const c = pauseCfg();
            pop(a, {title: `☕ ${esc(T('Rappel de pause'))}`, cls: 'lc-cr-p-pause', body: `<label class="lc-cr-check"><input type="checkbox" data-cr-pon ${c.on ? 'checked' : ''}> ${esc(T('Me rappeler de faire une pause'))}</label><div class="lc-cr-row"><label>${esc(T('Toutes les'))} <select data-cr-pmin>${[20, 30, 45, 50, 60, 90, 120].map(n => `<option value="${n}" ${n === c.min ? 'selected' : ''}>${n} min</option>`).join('')}</select></label><button type="button" class="button small secondary" data-cr-pnow>☕ ${esc(T('Je fais une pause'))}</button></div><p class="lc-cr-note">${esc(T('Sans son ; muet si 🔕 Ne pas déranger est allumé. Le compte repart à chaque pause.'))}</p>`,
                onOpen: el => { el.addEventListener('change', () => { setData('pause', {on: el.querySelector('[data-cr-pon]').checked, min: Number(el.querySelector('[data-cr-pmin]').value) || 50}); pauseArm(); });
                    el.addEventListener('click', e => { if (e.target.closest('[data-cr-pnow]')) { pauseArm(); toast(T('Bonne pause !')); } }); }}); }});
    /* ◎ le mode concentration : la colonne et le menu se cachent ; « ◎ Sortir » ou Échap */
    const focusOn = () => document.documentElement.classList.contains('lc-cr-focus');
    function setFocus(on) {
        document.documentElement.classList.toggle('lc-cr-focus', on); elOf('concentration')?.classList.toggle('is-on', on);
        let b = document.getElementById('lc-cr-focus-out');
        if (on && !b) { b = document.createElement('button'); b.type = 'button'; b.id = 'lc-cr-focus-out'; b.className = 'button small'; b.textContent = '◎ ' + T('Sortir'); b.title = T('Sortir du mode concentration (Échap)'); b.addEventListener('click', () => setFocus(false)); document.body.appendChild(b); }
        if (!on) b?.remove();
        window.dispatchEvent(new Event('resize'));
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && focusOn() && !document.querySelector('dialog[open], .lc-cr-pop')) setFocus(false); });
    reg({id: 'concentration', icon: '◎', label: 'Mode concentration', tip: 'Mode concentration : seulement l’écran ouvert (Échap pour sortir)', group: 'Mon rythme',
        go: () => { setFocus(!focusOn()); if (focusOn()) toast(T('◎ Mode concentration : Échap pour sortir.')); }});
    const remDue = r => { const m = /(\d{4}-\d{2}-\d{2})/.exec(r.date_label || ''); return m ? m[1] <= new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : false; };
    reg({id: 'rappels', icon: '⏰', label: 'Mes rappels', tip: 'Mes rappels à faire (Listes → Rappels ; existait déjà)', group: 'Mon rythme', pop: true,
        badge: async () => ((await dash()).reminders || []).filter(remDue).length,
        go: a => popAsync(a, {title: `⏰ ${esc(T('Mes rappels'))}`, cls: 'lc-cr-p-rappels', foot: `<button type="button" class="link-button" data-cr-rall>${esc(T('Tous les rappels ↗'))}</button>`}, async p => {
            const l = ((await dash(true)).reminders || []).slice(0, 8);
            p.set(l.length ? `<ul class="lc-cr-list">${l.map(r => `<li><button type="button" class="lc-cr-li" data-open-p="${Number(r.person_id) || 0}"><b>${esc(r.title)}</b><small>${esc(window.LCNDA_APP.reminderWhen?.(r) || r.date_label || '')}${remDue(r) ? ' · ' + esc(T('à faire')) : ''}</small></button></li>`).join('')}</ul>` : empty(T('Aucun rappel à faire.')));
            bindPersons(p.el); p.el.addEventListener('click', e => { if (e.target.closest('[data-cr-rall]')) { p.close(); openList('reminders'); } }); })});
    /* 🎙 la note vocale : enregistrée ici, rangée dans les médias de la fiche (comme un mémo vocal) */
    const VO = {rec: null, chunks: [], t0: 0, iv: 0, blob: null};
    reg({id: 'vocale', icon: '🎙', label: 'Note vocale', tip: 'Enregistrer une note vocale, gardée dans les médias de la fiche', group: 'Mon rythme', pop: true, ro: true,
        go: a => { const body = () => `<div class="lc-cr-row lc-cr-big"><button type="button" class="button" data-cr-vrec ${VO.rec ? 'disabled' : ''}>● ${esc(T('Enregistrer'))}</button><output data-cr-vt>00:00</output><button type="button" class="button secondary" data-cr-vstop ${VO.rec ? '' : 'disabled'}>■ ${esc(T('Arrêter'))}</button></div>
                ${VO.blob ? `<audio controls src="${URL.createObjectURL(VO.blob)}"></audio><div class="lc-cr-row"><label>${esc(T('Nom'))} <input data-cr-vnm value="${esc(T('Note vocale'))} ${esc(new Date().toLocaleString(locale()))}"></label>${personOpen() ? '' : pickPersonHtml()}<button type="button" class="button small" data-cr-vkeep>🗂 ${esc(T('Ranger dans les médias'))}</button></div>` : ''}
                <p class="lc-cr-note">${esc(T('Le micro de l’ordinateur, enregistré ici ; rien n’est envoyé en ligne.'))}</p>`;
            const p = pop(a, {title: `🎙 ${esc(T('Note vocale'))}`, cls: 'lc-cr-p-vocale', body: body(), onClose: () => { if (VO.rec) VO.rec.stop(); }, onOpen: el => el.addEventListener('click', async e => {
                if (e.target.closest('[data-cr-vrec]')) {
                    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return toast(T('Ce navigateur ne sait pas enregistrer le son.'), 'error');
                    let stream; try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (_) { return toast(T('Micro refusé.')); }
                    VO.chunks = []; VO.blob = null; VO.rec = new MediaRecorder(stream); VO.rec.ondataavailable = ev => { if (ev.data?.size) VO.chunks.push(ev.data); };
                    VO.rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); clearInterval(VO.iv); VO.blob = new Blob(VO.chunks, {type: VO.rec?.mimeType || 'audio/webm'}); VO.rec = null; if (el.isConnected) { p.set(body()); } };
                    VO.rec.start(); VO.t0 = Date.now(); p.set(body()); VO.iv = setInterval(() => { const o = el.querySelector('[data-cr-vt]'); if (o) o.textContent = mmss(Date.now() - VO.t0); }, 500); return;
                }
                if (e.target.closest('[data-cr-vstop]')) { VO.rec?.stop(); return; }
                if (e.target.closest('[data-cr-vkeep]') && VO.blob) {
                    const ext2 = /ogg/.test(VO.blob.type) ? 'ogg' : 'webm', nm = el.querySelector('[data-cr-vnm]').value.trim() || T('Note vocale');
                    try { const id = await toMedia(VO.blob, `note-vocale.${ext2}`, {pid: Number(el.querySelector('[data-cr-pid]')?.value) || 0, title: nm, audio: true}); VO.blob = null; C.closePop(true); undoMedia(T('Note vocale rangée dans les médias.'), id); } catch (err) { toast(err.message, 'error'); }
                }
            })}); }});
    /* 🔕 Ne pas déranger : sons et messages qui s'ouvrent seuls coupés jusqu'à la fermeture (les erreurs restent montrées) */
    const DND = 'lcnda-carres-ne-pas-deranger';
    const dndOn = () => { try { return sessionStorage.getItem(DND) === '1'; } catch (_) { return false; } };
    const dndApply = () => { const on = dndOn(); document.documentElement.classList.toggle('lc-cr-dnd', on); const el = elOf('dnd'); if (el) { el.classList.toggle('is-on', on); el.classList.toggle('lc-cr-mobile', on); setTip(el, on ? T('Ne pas déranger : allumé jusqu’à la fermeture (clic : éteindre)') : T('Ne pas déranger : sons et messages coupés jusqu’à la fermeture')); } };
    reg({id: 'dnd', icon: '🔕', label: 'Ne pas déranger', tip: 'Ne pas déranger : sons et messages coupés jusqu’à la fermeture', group: 'Mon rythme',
        mount: () => setTimeout(dndApply, 0),
        go: () => { const was = dndOn(); try { sessionStorage.setItem(DND, was ? '0' : '1'); } catch (_) {} dndApply(); if (was) toast(T('🔔 Messages rallumés.')); }});
    dndApply();

    /* pour les essais */
    C.plus = {toMedia, parseD, ageTxt, setFocus, dash, day, glyphs, qrSvg, insertChar, VO, loupeOff,
        get TM() { const v = PM()?.state() || {}; return {end: v.end || 0, brk: !!v.brk, paused: v.left || 0}; }}; // ⏱ l'état du minuteur, lu dans le Pomodoro commun (app-pomodoro.js)
})();
