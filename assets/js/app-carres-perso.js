/* LCNDA — « ＋ Créer un carré » et « Mes carrés » (maquette : docs/design/topbar-heures-monde.html, section 9).
 *  Un carré fait maison : une icône (emoji, ou un petit dessin SVG nettoyé), un nom, une bulle, des couleurs, une forme, une pastille
 *  (empruntée à un carré existant) et une action : ouvrir un écran, lancer une commande de l'app, ouvrir un autre carré, montrer un petit
 *  texte, ou une suite de commandes. Gardé dans « genealogie-carres-perso » (repris par « Réglages du site »).
 *  Partage : un fichier .lcnda-carre (JSON), un code à copier « LCNDA-CARRE-1:… » et son code QR (fabriqué ici). Tout ce qui entre est
 *  vérifié par une liste blanche : pas de script, pas d'adresse vers un site, SVG nettoyé, emoji et textes courts. Rien ne part en ligne.
 *  En consultation 🔒 et sur un appareil invité : les carrés marchent, mais on ne crée, ne modifie ni n'importe rien. */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = ext.carres; if (!C) return;
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const {T, esc, toast, undoToast, readOnly, RO_MSG, KEYS, ls, pop, elOf} = C;
    const MAX = 20, CODE = 'LCNDA-CARRE-1:';

    /* ═════════ la liste blanche ═════════ */
    const SCREENS = [['dashboard', 'Accueil'], ['personnes', 'Personnes'], ['graphiques', 'Graphiques'], ['carte', 'Carte'], ['listes', 'Listes'], ['chronologie', 'Chronologie'],
        ['recherche', 'Recherche'], ['enquetes', 'Enquêtes'], ['documents', 'Documents'], ['donnees', 'Données'], ['fiches', 'Fiches'], ['maintenance', 'Réglages']];
    const BADGES = [['', 'aucune'], ['anniv', '🎂 anniversaires du jour'], ['incoh', '⚠️ incohérences'], ['afaire', '✅ choses à faire'], ['rappels', '⏰ rappels à faire'], ['objectif', '🎯 objectif du jour']];
    const KINDS = [['screen', 'Ouvrir un écran'], ['cmd', 'Lancer une commande de l’app'], ['square', 'Ouvrir un autre carré'], ['panel', 'Montrer un petit texte'], ['seq', 'Une suite de commandes (5 au plus)']];
    const SHAPES = [['carre', 'carré'], ['arrondi', 'coins arrondis'], ['rond', 'rond']];
    const SIZES = [['s', 'petit'], ['m', 'moyen'], ['l', 'grand']];
    const hex = v => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : '');
    const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const cmdIds = () => (A().shortcutKit?.commands?.() || []).map(c => c.id);
    /** une icône : quelques caractères (emoji, lettre), pas de balise ni de lien */
    const cleanIcon = v => { if (/[<>]/.test(String(v ?? ''))) return ''; const s = txt(v, 40); if (!s || /(https?:|javascript:|data:|\/\/)/i.test(s)) return ''; return [...s].slice(0, 4).join(''); };
    /** un petit dessin SVG : seulement des formes et du texte ; aucun script, lien, image, style ni attribut « on… » */
    const SVG_EL = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'text', 'tspan', 'title']);
    const SVG_AT = new Set(['viewBox', 'xmlns', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
        'fill-rule', 'transform', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline']);
    function cleanSvg(src) {
        src = String(src || '').trim(); if (!src || src.length > 8000) return '';
        let doc; try { doc = new DOMParser().parseFromString(src, 'image/svg+xml'); } catch (_) { return ''; }
        const root = doc.documentElement; if (!root || root.nodeName !== 'svg' || doc.querySelector('parsererror')) return '';
        const walk = el => { [...el.children].forEach(c => { if (!SVG_EL.has(c.nodeName)) c.remove(); else walk(c); });
            [...el.attributes].forEach(a => { const v = a.value; if (!SVG_AT.has(a.name) || /url\s*\(|javascript:|data:|&#|expression|[<>]/i.test(v) || v.length > 4000) el.removeAttribute(a.name); }); };
        walk(root); root.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); if (!root.getAttribute('viewBox')) root.setAttribute('viewBox', '0 0 24 24');
        root.removeAttribute('width'); root.removeAttribute('height');
        const out = new XMLSerializer().serializeToString(root); return out.length <= 8000 ? out : '';
    }
    /** un carré lu d'ailleurs (fichier, code, réglages) → un carré sûr, ou null */
    function clean(o, ids = cmdIds()) {
        if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
        const label = txt(o.label, 40); if (!label) return null;
        const svg = cleanSvg(o.svg), icon = cleanIcon(o.icon) || (svg ? '' : '⭐');
        const a = o.action && typeof o.action === 'object' ? o.action : {}, kind = KINDS.some(k => k[0] === a.kind) ? a.kind : 'panel';
        let v = '';
        if (kind === 'screen') v = SCREENS.some(s => s[0] === a.v) ? a.v : 'dashboard';
        else if (kind === 'cmd') v = ids.includes(a.v) || /^[a-z][a-z0-9_]{1,40}$/.test(String(a.v || '')) ? String(a.v) : '';
        else if (kind === 'square') v = /^[a-z][a-z0-9_]{1,30}$/.test(String(a.v || '')) && !/^my_/.test(a.v) ? String(a.v) : '';
        else if (kind === 'seq') v = (Array.isArray(a.v) ? a.v : []).map(String).filter(x => /^[a-z][a-z0-9_]{1,40}$/.test(x)).slice(0, 5);
        else v = String(a.v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, '').replace(/(https?:\/\/|www\.)\S*/gi, '').slice(0, 1000);
        return {id: /^[a-z0-9]{4,12}$/.test(String(o.id || '')) ? String(o.id) : '', icon, svg, label, tip: txt(o.tip, 140),
            fg: hex(o.fg), bg: hex(o.bg), shape: SHAPES.some(s => s[0] === o.shape) ? o.shape : 'carre', size: SIZES.some(s => s[0] === o.size) ? o.size : 'm',
            bd: ['0', '1', '2', '3'].includes(String(o.bd)) ? String(o.bd) : '2', shadow: o.shadow !== false, badge: BADGES.some(b => b[0] === o.badge) ? o.badge : '', action: {kind, v}};
    }
    const nid = () => Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, 'x').padEnd(8, 'x');
    const list = () => { const v = ls.get(KEYS.perso, []); const ids = cmdIds(); const seen = new Set(); return (Array.isArray(v) ? v : []).map(o => clean(o, ids)).filter(o => o && o.id && !seen.has(o.id) && seen.add(o.id)).slice(0, MAX); };
    const save = l => ls.set(KEYS.perso, l.slice(0, MAX));
    const blank = () => ({id: nid(), icon: '⭐', svg: '', label: T('Mon carré'), tip: '', fg: '', bg: '', shape: 'carre', size: 'm', bd: '2', shadow: true, badge: '', action: {kind: 'screen', v: 'dashboard'}});

    /* ═════════ dessiner et lancer ═════════ */
    const iconHtml = o => (o.svg ? `<span class="lc-cr-svg" aria-hidden="true">${o.svg}</span>` : `<span aria-hidden="true">${esc(o.icon)}</span>`);
    const styleOf = o => [o.fg ? `color:${o.fg}` : '', o.bg ? `background:${o.bg}` : '', `border-width:${o.bd}px`, o.bd === '0' ? 'border-color:transparent' : '', o.shadow ? '' : 'box-shadow:none'].filter(Boolean).join(';');
    function paint(el, o) {
        if (!el) return; el.innerHTML = iconHtml(o); el.setAttribute('style', styleOf(o));
        el.classList.add('lc-cr-my'); ['carre', 'arrondi', 'rond'].forEach(s => el.classList.toggle('is-' + s, o.shape === s)); ['s', 'm', 'l'].forEach(s => el.classList.toggle('is-size-' + s, o.size === s));
        C.setTip(el, o.tip ? `${o.label} — ${o.tip}` : o.label);
    }
    async function act(o, anchor) {
        const a = o.action, K = A().shortcutKit;
        if (a.kind === 'screen') { if (a.v === 'listes') { const st = A().state; if (st) st.listType = st.listType || ''; } return A().setModule?.(a.v); }
        if (a.kind === 'cmd') { if (!a.v) return toast(T('Ce carré n’a pas encore d’action : ✎ pour la choisir.')); return K?.run?.(a.v); }
        if (a.kind === 'seq') { for (const id of a.v) { await K?.run?.(id); await new Promise(r => setTimeout(r, 400)); } return; }
        if (a.kind === 'square') { const t = C.byId(a.v); if (!t) return toast(T('Le carré choisi n’existe plus.')); return t.go(anchor, elOf(a.v) || anchor); }
        pop(anchor, {title: `${o.svg ? '' : esc(o.icon) + ' '}${esc(o.label)}`, body: `<p class="lc-cr-paneltxt">${esc(a.v || T('(vide)')).replace(/\n/g, '<br>')}</p>`});
    }
    C.extra.push(() => list().map(o => ({id: 'my_' + o.id, icon: o.svg ? '◆' : o.icon, label: o.label, tip: o.tip || o.label, group: 'Mes carrés', note: 'Fait maison', pop: o.action.kind === 'panel',
        mount: el => paint(el, o), go: anchor => act(o, anchor),
        badge: o.badge ? (f => C.byId(o.badge)?.badge?.(f)) : null})));
    const refreshBar = () => { window.LCNDA_APPARENCE?.applyTopbar?.(); const l = list(); l.forEach(o => paint(elOf('my_' + o.id), o));
        document.querySelectorAll('.topbar-meta > [id^="tb-go-act_my_"]').forEach(el => { if (!l.some(o => 'tb-go-act_my_' + o.id === el.id)) el.remove(); }); C.scheduleLayout(); C.refreshBadges(); };
    /** la page Réglages → Apparence redessinée (pour que la nouvelle ligne apparaisse), puis on revient sur le panneau */
    const redrawPanel = () => { const st = A().state; if (!document.getElementById('lc-topbar-buttons') || !st) return; const y = scrollY; A().setModule?.('maintenance'); setTimeout(() => { scrollTo(0, y); document.getElementById('lc-topbar-buttons')?.scrollIntoView({block: 'nearest'}); }, 120); };
    const setShown = (id, on) => { const k = 'act_my_' + id; window.LCNDA_APPARENCE?.topbarSetShown?.(k, on); };

    /* ═════════ l'éditeur ═════════ */
    const svgOf = o => { const s = 96, r = o.shape === 'rond' ? 48 : o.shape === 'arrondi' ? 14 : 0, fg = o.fg || '#111111', bg = o.bg || '#ffffff';
        const inner = o.svg ? o.svg.replace(/^<svg/, `<svg x="22" y="22" width="52" height="52"`) : `<text x="48" y="62" font-size="44" text-anchor="middle" fill="${fg}">${esc(o.icon)}</text>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s + 8} ${s + 8}">${o.shadow ? `<rect x="7" y="7" width="${s - 2}" height="${s - 2}" rx="${r}" fill="#055dff"/>` : ''}<rect x="1" y="1" width="${s - 2}" height="${s - 2}" rx="${r}" fill="${bg}" stroke="${o.bd === '0' ? 'none' : '#111111'}" stroke-width="${Number(o.bd) * 2}"/>${inner}</svg>`; };
    function openEditor(start = null) {
        if (readOnly()) return toast(RO_MSG());
        const isNew = !start, l = list();
        if (isNew && l.length >= MAX) return toast(T('{n} carrés faits maison au plus : retire-en un d’abord.', {n: MAX}), 'error');
        let o = clean(start || blank()) || blank(); if (!o.id) o.id = nid();
        let readNow = () => null;
        const cmds = A().shortcutKit?.commands?.() || [], squares = C.all().filter(x => !/^my_/.test(x.id));
        const opt = (arr, cur) => arr.map(([v, t]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(T(t))}</option>`).join('');
        const cmdOpt = cur => `<option value="">${esc(T('— choisir —'))}</option>` + cmds.map(c => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>${esc(T(c.label))}</option>`).join('');
        const body = `<div class="lc-cr-set"><div class="lc-cr-form" data-cr-mf>
            <fieldset><legend>${esc(T('Icône'))}</legend><div class="lc-cr-row"><button type="button" class="button small secondary" data-cr-icon>${esc(T('Choisir une icône'))}</button><input name="icon" maxlength="8" value="${esc(o.icon)}" aria-label="${esc(T('Icône'))}" class="lc-cr-iconin"></div>
                <details ${o.svg ? 'open' : ''}><summary>${esc(T('Ou un petit dessin SVG (formes et texte seulement)'))}</summary><textarea name="svg" rows="3" maxlength="8000" spellcheck="false">${esc(o.svg)}</textarea></details></fieldset>
            <fieldset><legend>${esc(T('Nom et bulle'))}</legend><label>${esc(T('Nom'))} <input name="label" maxlength="40" required value="${esc(o.label)}"></label><label>${esc(T('Bulle au survol'))} <input name="tip" maxlength="140" value="${esc(o.tip)}"></label></fieldset>
            <fieldset><legend>${esc(T('Allure'))}</legend><span class="lc-cr-col" data-cr-mcol="fg">${esc(T('Texte'))} </span><span class="lc-cr-col" data-cr-mcol="bg">${esc(T('Fond'))} </span>
                <label>${esc(T('Forme'))} <select name="shape">${opt(SHAPES, o.shape)}</select></label><label>${esc(T('Taille'))} <select name="size">${opt(SIZES, o.size)}</select></label>
                <label>${esc(T('Bordure'))} <select name="bd">${opt([['0', 'aucune'], ['1', 'fine'], ['2', 'normale'], ['3', 'épaisse']], o.bd)}</select></label><label class="lc-cr-check"><input type="checkbox" name="shadow" ${o.shadow ? 'checked' : ''}> ${esc(T('Ombre bleue'))}</label>
                <label>${esc(T('Pastille'))} <select name="badge">${opt(BADGES, o.badge)}</select></label></fieldset>
            <fieldset><legend>${esc(T('Un clic sur le carré'))}</legend><label>${esc(T('Action'))} <select name="kind">${opt(KINDS, o.action.kind)}</select></label>
                <label data-k="screen">${esc(T('Écran'))} <select name="v_screen">${opt(SCREENS, o.action.kind === 'screen' ? o.action.v : 'dashboard')}</select></label>
                <label data-k="cmd">${esc(SENS('Commande', 'command'))} <select name="v_cmd">${cmdOpt(o.action.kind === 'cmd' ? o.action.v : '')}</select></label>
                <label data-k="square">${esc(T('Carré'))} <select name="v_square">${squares.map(s => `<option value="${esc(s.id)}" ${o.action.kind === 'square' && o.action.v === s.id ? 'selected' : ''}>${esc(s.icon)} ${esc(T(s.label))}</option>`).join('')}</select></label>
                <label data-k="panel">${esc(T('Texte'))} <textarea name="v_panel" rows="3" maxlength="1000">${esc(o.action.kind === 'panel' ? o.action.v : '')}</textarea></label>
                <div data-k="seq">${[0, 1, 2, 3, 4].map(i => `<label>${i + 1}. <select name="v_seq${i}">${cmdOpt(o.action.kind === 'seq' ? (o.action.v[i] || '') : '')}</select></label>`).join('')}</div>
                <p class="lc-cr-note">${esc(T('Pas de lien vers un site : un carré reste dans l’app.'))}</p></fieldset>
        </div><div class="lc-cr-prevbox"><span class="lc-cr-lab">${esc(T('Aperçu en direct'))}</span><div class="lc-cr-prevbar"><span class="screen-tool" aria-hidden="true">📝</span><span class="screen-tool lc-cr-sq" data-cr-mprev></span><span class="screen-tool" aria-hidden="true">?</span></div>
            <div class="lc-cr-tip" data-cr-mtip></div><div class="lc-cr-row">${C.layoutBtn('data-cr-mlayout')}</div></div></div>`;
        ext.openDialog({eyebrow: T('MES CARRÉS'), title: isNew ? `＋ ${T('Créer un carré')}` : `✎ ${T('Modifier le carré')}`, wide: true, submitLabel: isNew ? T('Créer le carré') : T('Enregistrer'), body,
            onSubmit: () => {
                const v = readNow(); if (!v) { toast(T('Il faut un nom.'), 'error'); return false; }
                const cur = list(), i = cur.findIndex(x => x.id === v.id), before = cur.map(x => ({...x}));
                if (i >= 0) cur[i] = v; else cur.push(v);
                if (!save(cur)) return false;
                if (i < 0) setShown(v.id, true);
                refreshBar(); redrawPanel();
                undoToast(i >= 0 ? T('Carré « {n} » modifié', {n: v.label}) : T('Carré « {n} » créé', {n: v.label}), () => { save(before); refreshBar(); redrawPanel(); }, '＋');
                return true; },
            onOpen: dg => {
                dg.classList.add('lc-cr-dlg', 'lc-cr-mdlg');
                const f = dg.querySelector('[data-cr-mf]'), cols = {}, fx = new Proxy({}, {get: (_, n) => f.querySelector(`[name="${String(n)}"]`)});
                dg.querySelectorAll('[data-cr-mcol]').forEach(h => { const k = h.dataset.crMcol;
                    if (UI().colorField) { const cf = UI().colorField({value: o[k] || '', allowNone: true, compact: true}); cf.input.dataset.crMc = k; h.appendChild(cf); cols[k] = cf.input; }
                    else { const i = document.createElement('input'); i.type = 'color'; i.value = o[k] || '#ffffff'; i.dataset.crMc = k; h.appendChild(i); cols[k] = i; } });
                const kinds = () => { const k = fx.kind.value; f.querySelectorAll('[data-k]').forEach(x => { x.hidden = x.dataset.k !== k; }); };
                function readRaw() { const e = fx, k = e.kind.value;
                    const v = k === 'screen' ? e.v_screen.value : k === 'cmd' ? e.v_cmd.value : k === 'square' ? e.v_square.value : k === 'panel' ? e.v_panel.value : [0, 1, 2, 3, 4].map(i => e['v_seq' + i].value).filter(Boolean);
                    return {id: o.id, icon: e.icon.value, svg: e.svg.value, label: e.label.value, tip: e.tip.value, fg: cols.fg?.value || '', bg: cols.bg?.value || '', shape: e.shape.value, size: e.size.value, bd: e.bd.value, shadow: e.shadow.checked, badge: e.badge.value, action: {kind: k, v}}; }
                function read() { return clean(readRaw()); }
                readNow = read;
                const prev = () => { kinds(); const v = read() || {...o, label: '…'}; const el = dg.querySelector('[data-cr-mprev]'); paint(el, v); el.removeAttribute('title'); dg.querySelector('[data-cr-mtip]').innerHTML = `<b>${esc(T('Bulle au survol'))}</b>${esc(v.tip ? `${v.label} — ${v.tip}` : v.label)}`;
                    const raw = fx.svg.value.trim(); fx.svg.classList.toggle('is-invalid', !!raw && !v.svg); };
                f.addEventListener('input', prev); f.addEventListener('change', prev); dg.addEventListener('input', e => { if (e.target.dataset?.crMc) prev(); }); dg.addEventListener('change', e => { if (e.target.dataset?.crMc) prev(); });
                dg.addEventListener('click', e => {
                    const ib = e.target.closest('[data-cr-icon]');
                    if (ib) { if (UI().iconPicker) UI().iconPicker({anchor: ib, emoji: true, value: fx.icon.value, title: T('Choisir une icône'), onPick: v => { fx.icon.value = typeof v === 'string' ? v : (v?.emoji || v?.value || ''); fx.svg.value = ''; prev(); }}); else fx.icon.focus(); }
                    if (e.target.closest('[data-cr-mlayout]')) { const v = read(); if (v) C.toLayout(v.label, svgOf(v), v.tip ? [v.tip] : []); }
                });
                prev();
            }});
    }

    /* ═════════ partager ═════════ */
    const b64e = s => btoa(unescape(encodeURIComponent(s)));
    const b64d = s => decodeURIComponent(escape(atob(s)));
    const pack = o => { const {id, ...rest} = o; return {type: 'lcnda-carre', version: 1, carre: rest}; };
    /* le code à copier : court (pour tenir dans un code QR) — les valeurs de départ sont omises */
    const SHORT = [['label', 'l'], ['icon', 'i'], ['svg', 's'], ['tip', 't'], ['fg', 'f'], ['bg', 'b'], ['shape', 'h', 'carre'], ['size', 'z', 'm'], ['bd', 'd', '2'], ['badge', 'p']];
    const codeOf = o => { const c = {}; SHORT.forEach(([k, s, d = '']) => { if (o[k] && o[k] !== d) c[s] = o[k]; }); if (!o.shadow) c.o = 0; c.a = [o.action.kind, o.action.v]; return CODE + b64e(JSON.stringify(c)); };
    const fromShort = c => { const o = {}; SHORT.forEach(([k, s]) => { if (s in c) o[k] = c[s]; }); o.shadow = c.o !== 0; o.action = Array.isArray(c.a) ? {kind: c.a[0], v: c.a[1]} : {}; return {type: 'lcnda-carre', version: 1, carre: o}; };
    /** lire un fichier ou un code partagé → un carré sûr (ou une erreur claire) */
    function unpack(text) {
        text = String(text || '').trim(); if (!text) throw new Error(T('Rien à importer.'));
        if (text.length > 20000) throw new Error(T('Fichier trop gros pour un carré.'));
        if (text.startsWith(CODE)) { try { text = b64d(text.slice(CODE.length).replace(/\s+/g, '')); } catch (_) { throw new Error(T('Ce code n’est pas un carré LCNDA.')); } }
        let j; try { j = JSON.parse(text); } catch (_) { throw new Error(T('Ce fichier n’est pas un carré LCNDA.')); }
        if (j && typeof j === 'object' && !Array.isArray(j) && 'l' in j && !('type' in j)) j = fromShort(j);
        if (!j || j.type !== 'lcnda-carre' || Number(j.version) !== 1 || !j.carre) throw new Error(T('Ce fichier n’est pas un carré LCNDA.'));
        const o = clean({...j.carre, id: nid()}); if (!o) throw new Error(T('Ce carré est incomplet (il lui faut au moins un nom).'));
        const drop = [];
        if (j.carre.svg && !o.svg) drop.push(T('le dessin SVG (refusé)'));
        if (/(https?:\/\/|www\.)/i.test(JSON.stringify(j.carre))) drop.push(T('les adresses de sites (retirées)'));
        return {o, drop};
    }
    function openShare(o) {
        let code = codeOf(o), svg = ''; try { svg = ext.qr?.svg ? ext.qr.svg(code, {quiet: 4}).svg : ''; } catch (_) { svg = ''; }
        ext.openDialog({eyebrow: T('MES CARRÉS'), title: `📤 ${T('Partager « {n} »', {n: o.label})}`, wide: true, submitLabel: T('Fermer'), onSubmit: () => true,
            body: `<div class="lc-cr-share"><div>${svg ? `<div class="lc-cr-qr" role="img" aria-label="${esc(T('Code QR du carré'))}">${svg}</div>` : `<p class="lc-cr-note">${esc(T('Trop long pour un code QR : passe par le fichier.'))}</p>`}</div>
                <div><p>${esc(T('Un fichier à envoyer, ou ce code à copier. Le carré seul : aucune donnée de l’arbre.'))}</p><textarea readonly rows="4" data-cr-code>${esc(code)}</textarea>
                <div class="lc-cr-row"><button type="button" class="button small" data-cr-file>⤓ ${esc(T('Fichier .lcnda-carre'))}</button><button type="button" class="button small secondary" data-cr-copy>⧉ ${esc(T('Copier le code'))}</button></div></div></div>`,
            onOpen: dg => { dg.classList.add('lc-cr-dlg'); dg.addEventListener('click', async e => {
                if (e.target.closest('[data-cr-file]')) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(pack(o), null, 2)], {type: 'application/json'})); a.download = (o.label.normalize('NFD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'carre') + '.lcnda-carre'; document.body.appendChild(a); a.click(); a.remove(); }
                if (e.target.closest('[data-cr-copy]')) { try { await navigator.clipboard.writeText(code); } catch (_) { dg.querySelector('[data-cr-code]').select(); try { document.execCommand('copy'); } catch (__) {} } toast(T('Code copié.')); }
            }); }});
    }
    function openImport() {
        if (readOnly()) return toast(RO_MSG());
        let got = null;
        ext.openDialog({eyebrow: T('MES CARRÉS'), title: `⇣ ${T('Importer un carré')}`, wide: true, submitLabel: T('Ajouter ce carré'),
            body: `<p>${esc(T('Un fichier .lcnda-carre, ou un code « LCNDA-CARRE-1:… ». Tout est vérifié avant : pas de script, pas d’adresse de site.'))}</p>
                <div class="lc-cr-row"><label class="button small secondary">📂 ${esc(T('Choisir un fichier'))}<input type="file" accept=".lcnda-carre,.json,application/json" hidden data-cr-if></label></div>
                <textarea rows="3" data-cr-ic placeholder="LCNDA-CARRE-1:…" aria-label="${esc(T('Code du carré'))}"></textarea><div data-cr-iprev class="lc-cr-iprev"></div>`,
            onSubmit: () => {
                if (!got) { toast(T('Rien à importer.'), 'error'); return false; }
                const cur = list(); if (cur.length >= MAX) { toast(T('{n} carrés faits maison au plus : retire-en un d’abord.', {n: MAX}), 'error'); return false; }
                const before = cur.map(x => ({...x})); cur.push(got.o); if (!save(cur)) return false; setShown(got.o.id, true); refreshBar(); redrawPanel();
                undoToast(T('Carré « {n} » importé', {n: got.o.label}), () => { save(before); refreshBar(); redrawPanel(); }, '⇣'); return true; },
            onOpen: dg => { dg.classList.add('lc-cr-dlg');
                const show = text => { const pv = dg.querySelector('[data-cr-iprev]'); try { got = unpack(text);
                        pv.innerHTML = `<div class="lc-cr-prevbar"><span class="screen-tool lc-cr-sq" data-cr-ipsq></span><b>${esc(got.o.label)}</b><small>${esc(T(KINDS.find(k => k[0] === got.o.action.kind)[1]))}</small></div>${got.drop.length ? `<p class="lc-cr-note">⚠️ ${esc(T('Pas repris : {x}.', {x: got.drop.join(', ')}))}</p>` : ''}`;
                        paint(pv.querySelector('[data-cr-ipsq]'), got.o); }
                    catch (e) { got = null; pv.innerHTML = `<p class="lc-cr-note">⚠️ ${esc(e.message)}</p>`; } };
                dg.querySelector('[data-cr-ic]').addEventListener('input', e => show(e.target.value));
                dg.querySelector('[data-cr-if]').addEventListener('change', async e => { const fl = e.target.files?.[0]; if (!fl) return; if (fl.size > 20000) { got = null; dg.querySelector('[data-cr-iprev]').innerHTML = `<p class="lc-cr-note">⚠️ ${esc(T('Fichier trop gros pour un carré.'))}</p>`; return; } show(await fl.text()); });
            }});
    }

    /* ═════════ « Mes carrés » dans Réglages → Apparence → Boutons en haut à droite ═════════ */
    C.afterPanel.push((box, rows) => {
        if (box.querySelector('.lc-cr-mine')) return;
        const ro = readOnly(), sec = document.createElement('div'); sec.className = 'lc-cr-mine';
        const draw = () => { const l = list();
            sec.innerHTML = `<h4>${esc(T('Mes carrés'))} <small>${l.length} / ${MAX}</small></h4>
                <div class="lc-cr-row"><button type="button" class="button small" data-cr-new ${ro ? 'disabled' : ''}>＋ ${esc(T('Créer un carré'))}</button><button type="button" class="button small secondary" data-cr-imp ${ro ? 'disabled' : ''}>⇣ ${esc(T('Importer un carré…'))}</button></div>
                ${ro ? `<p class="lc-cr-note">🔒 ${esc(RO_MSG())}</p>` : ''}
                ${l.length ? `<ul class="lc-cr-mylist">${l.map(o => `<li data-cr-my="${esc(o.id)}"><span class="screen-tool lc-cr-sq" data-cr-myprev="${esc(o.id)}"></span><b>${esc(o.label)}</b><small>${esc(T(KINDS.find(k => k[0] === o.action.kind)[1]))}</small>
                    <span class="lc-cr-mini"><button type="button" data-cr-myed aria-label="${esc(T('Modifier'))}" title="${esc(T('Modifier'))}" ${ro ? 'disabled' : ''}>✎</button><button type="button" data-cr-mydup aria-label="${esc(T('Dupliquer'))}" title="${esc(T('Dupliquer'))}" ${ro ? 'disabled' : ''}>⧉</button><button type="button" data-cr-mysh aria-label="${esc(T('Partager'))}" title="${esc(T('Partager'))}">📤</button><button type="button" data-cr-myrm aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}" ${ro ? 'disabled' : ''}>×</button></span></li>`).join('')}</ul>`
                    : `<p class="lc-cr-note">${esc(T('Aucun carré fait maison pour l’instant.'))}</p>`}`;
            l.forEach(o => { const el = sec.querySelector(`[data-cr-myprev="${o.id}"]`); paint(el, o); el.removeAttribute('title'); el.setAttribute('aria-hidden', 'true'); }); };
        draw(); rows.after(sec);
        sec.addEventListener('click', e => {
            if (e.target.closest('[data-cr-new]')) return openEditor();
            if (e.target.closest('[data-cr-imp]')) return openImport();
            const li = e.target.closest('[data-cr-my]'); if (!li) return; const o = list().find(x => x.id === li.dataset.crMy); if (!o) return;
            if (e.target.closest('[data-cr-myed]')) return openEditor(o);
            if (e.target.closest('[data-cr-mysh]')) return openShare(o);
            if (readOnly()) return toast(RO_MSG());
            if (e.target.closest('[data-cr-mydup]')) { const cur = list(); if (cur.length >= MAX) return toast(T('{n} carrés faits maison au plus : retire-en un d’abord.', {n: MAX}), 'error');
                const before = cur.map(x => ({...x})), c = {...o, id: nid(), label: txt(T('{n} (copie)', {n: o.label}), 40)}; cur.splice(cur.indexOf(cur.find(x => x.id === o.id)) + 1, 0, c); save(cur); setShown(c.id, true); refreshBar(); redrawPanel();
                undoToast(T('Carré « {n} » dupliqué', {n: o.label}), () => { save(before); refreshBar(); redrawPanel(); }, '⧉'); return; }
            if (e.target.closest('[data-cr-myrm]')) { const before = list(); save(before.filter(x => x.id !== o.id)); refreshBar(); redrawPanel();
                undoToast(T('Carré « {n} » retiré', {n: o.label}), () => { save(before); setShown(o.id, true); refreshBar(); redrawPanel(); }, '✕'); }
        });
    });

    C.perso = {list, clean, cleanSvg, unpack, codeOf, pack, openEditor, openImport, openShare, MAX, CODE};
})();
