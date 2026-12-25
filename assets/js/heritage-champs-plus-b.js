/* LCNDA — 🧩 Sortes de champs du lot B (15 à 23) pour les blocs faits soi-même, déclarées dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus_b.php, qui relit les noms et calcule ce qui est « calculé »).
 *   15 👫 Couple / famille : un couple de la base (ceux de la fiche, ou ceux d'une autre personne choisie) → les deux, le mariage, les enfants
 *   16-17 🧬 Parenté calculée : degré (civil et canonique, « la cousine germaine ») et / ou chemin de parenté entre deux fiches —
 *      une seule sorte avec le réglage « Montrer » (pas de doublon)
 *   18 📇 Contact d'aujourd'hui 🔒 : privé exactement comme la note privée (33) : jamais imprimé, exporté, partagé, ni en consultation ;
 *      se prend dans le 📇 Répertoire des vivants (existait déjà) ou s'écrit à la main
 *   19 Identifiant sur un autre site : pas de sorte à part (« 🔗 Lien internet » et le modèle « Références externes » existaient déjà)
 *   20+23 🏛 Lieu ancien / actuel et rattachements à une date : commune à la date et aujourd'hui (communes fusionnées), département,
 *      canton… et avant 1790 province, généralité, diocèse, bailliage — calculés par le serveur avec les données déjà livrées (INSEE,
 *      Atlas d'Ancien Régime), chaque source avec son ↗ ; des lignes à la main en plus (paroisse, seigneurie…)
 *   21 ✏️ Zone dessinée sur la carte (la petite carte de l'app, ext.miniMap) : points cliqués, surface calculée
 *   22 ▦ Parcelle cadastrale : section, numéro, lieu-dit, nature, surface, année du cadastre ; ou une parcelle du ▦ Cadastre de l'app
 *   24 Maison / bâtiment : pas de sorte à part (adresse + photos + habitants : un modèle « tout fait » plus tard)
 * 🔒 En consultation (kiosque, invité, site) le serveur cache les personnes vivantes et les fiches confidentielles ; le contact n'arrive
 * jamais dans la page. Essais : tests/test-champs-plus-b.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, obj, arr} = F;
    const A = () => window.LCNDA_APP || {};
    const ext = () => window.LCNDA_EXT || {};
    const P = () => window.LCNDA_PICKER || null;
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const num = v => Number(v) || 0;
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const json = (s, d = null) => { try { return JSON.parse(s || 'null') ?? d; } catch (_) { return d; } };
    const pickHtml = o => (P()?.pickerField ? P().pickerField(o) : `<input type="hidden" name="${esc(o.name || '')}" value=""><small class="muted">${esc(T('Le menu de choix n’est pas chargé.'))}</small>`);
    const sub = t => `<span class="pk-lab h-fx-sublab">${esc(T(t))}</span>`;
    const inp = (name, value, label, ph = '', extra = '') => `<label class="h-fx-sub">${esc(T(label))}<input name="${esc(name)}" value="${esc(value ?? '')}" placeholder="${esc(ph ? T(ph) : '')}"${extra}></label>`;
    const httpOk = u => /^https?:\/\/[^\s<>"]+$/i.test(String(u || ''));
    const undo = (msg, back) => { if (A().undoToast) A().undoToast(msg, {undo: back}); else A().toast?.(msg); };
    const pidOf = c => num(c?.entry?.person_id) || num(A().state?.currentPersonId) || num(A().state?.currentPerson?.person?.id) || 0;

    /* le peu de style propre à ces sortes (le reste : champs-plus.css, champs-plus-3.css) */
    if (!document.getElementById('h-fxb-css')) {
        const st = document.createElement('style'); st.id = 'h-fxb-css';
        st.textContent = `.h-fxb-in{display:grid;gap:4px;min-width:0}.h-fxb-in .pk,.h-fxb-in .h-place,.h-fxb-in select,.h-fxb-in textarea,.h-fxb-in input{min-width:0;max-width:100%;box-sizing:border-box}
.h-fxb-in .h-fx-pair>label{flex:1 1 110px;min-width:0}.h-fxb-in .h-fx-pair input,.h-fxb-in .h-fx-pair select{width:100%}
.h-fxb-v{display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}.h-fxb-chip{display:inline-block;border:2px solid var(--ink);padding:0 6px;font-size:.88em;margin:2px 4px 0 0}
.h-fxb-path{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:2px}.h-fxb-path li{overflow-wrap:anywhere}.h-fxb-rel{display:block;padding-left:1.2em;font-style:italic;color:var(--muted)}
.h-fxb-dl{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr);gap:2px 10px;margin:4px 0 0}.h-fxb-dl dt{font-weight:600}.h-fxb-dl dd{margin:0;min-width:0}
.h-fxb-src{font-size:.85em}.h-fxb-src a{overflow-wrap:anywhere}.h-fxb-rows{display:grid;gap:4px}.h-fxb-row{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.h-fxb-row input{flex:1 1 120px;min-width:0}.h-fxb-bar{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 0}.h-fxb-contact a{overflow-wrap:anywhere}
@media (max-width:480px){.h-fxb-dl{grid-template-columns:minmax(0,1fr)}.h-fxb-dl dd{padding-left:8px}}`;
        document.head.appendChild(st);
    }

    /* ═════════ une personne relue par le serveur : {id, n, y} · {txt} · {id: 0, n, hid | gone} ═════════ */
    const refEmpty = r => { const o = obj(r); return !(num(o.id) > 0 || o.txt || o.n); };
    function refHtml(r) {
        const o = obj(r);
        if (o.hid || o.gone) return `<span class="h-fx-hid">${o.hid ? '🔒' : '⚠'} ${esc(T(o.n || 'Personne vivante'))}</span>`;
        if (num(o.id) > 0) return `<button type="button" class="table-link" data-h-person="${num(o.id)}">${esc(o.n || T('une fiche de la base'))}</button>${o.y ? ` <small class="muted">(${esc(o.y)})</small>` : ''}`;
        if (o.txt) return `${esc(o.txt)} <small class="muted">(${esc(T('sans fiche'))})</small>`;
        return '';
    }
    function refText(r) {
        const o = obj(r);
        if (o.hid || o.gone) return T(o.n || 'Personne vivante');
        if (num(o.id) > 0) return `${o.n || T('une fiche de la base')}${o.y ? ` (${o.y})` : ''}`;
        return o.txt || '';
    }
    const refPick = r => { const o = obj(r); return num(o.id) > 0 ? (o.n && !o.hid ? {id: num(o.id), title: o.n, kind: 'person', short: o.y || ''} : num(o.id)) : null; };
    const hidHtml = o => `<span class="h-fx-hid">${o.hid ? '🔒' : '⚠'} ${esc(T(o.n || 'Personne vivante'))}</span>`;

    /* ═════════ 15 👫 Couple / famille ═════════ */
    const meName = d => ndName(d?.person || {}, [d?.person?.first_name, d?.person?.last_name].filter(Boolean).join(' ')) || T('Sans nom');
    const famOpts = d => arr(d?.families).map(f => [num(f.id), `${meName(d)} ${T('et')} ${f.other_partner_name || '?'}${f.marriage_year ? ` (${f.marriage_year})` : ''}`]);
    async function personFams(id) {
        const cur = A().state?.currentPerson; if (num(cur?.person?.id) === id) return famOpts(cur);
        try { return famOpts(await A().api('person', {id})); } catch (_) { return []; }
    }
    F.register({type: 'couple', icon: '👫', label: 'Couple ou famille', help: 'Un couple de la base : les deux, leur mariage et leurs enfants, relus tout seuls', cat: 'people', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), cur = num(o.id) > 0 && !o.hid ? `<option value="${num(o.id)}" selected>${esc([refText(o.a), refText(o.b)].filter(Boolean).join(` ${T('et')} `) || T('Couple'))}</option>` : '';
            return `<div class="h-fxb-in h-fxb-cpl"><select name="${c.name}" aria-label="${esc(T('Le couple'))}"${c.req}><option value="">${esc(T('— choisir un couple —'))}</option>${cur}</select>
                <small class="muted" data-fxb-cplnone hidden>${esc(T('Cette fiche n’a pas encore de couple : choisis une autre personne.'))}</small>
                ${sub('Ou les couples d’une autre personne')}${pickHtml({name: '', hiddenName: false, kind: 'person', allowCreate: false})}</div>`;
        },
        bind: (box, f, c) => {
            const sel = val(box, c.name); if (!sel) return;
            const add = (list, group) => {
                const have = new Set([...sel.options].map(x => num(x.value)));
                const fresh = list.filter(([id]) => id && !have.has(id)); if (!fresh.length) return 0;
                const g = document.createElement('optgroup'); g.label = group;
                fresh.forEach(([id, l]) => g.appendChild(new Option(l, String(id)))); sel.appendChild(g); return fresh[0][0];
            };
            const pid = pidOf(c);
            if (pid) personFams(pid).then(list => { add(list, T('Les couples de la fiche')); const n = box.querySelector('[data-fxb-cplnone]'); if (n) n.hidden = !!list.length || sel.options.length > 1; });
            box.addEventListener('picker-change', async e => { const it = e.detail?.item; if (!num(it?.id)) return; const first = add(await personFams(num(it.id)), it.title || T('Une autre personne')); if (first) { sel.value = String(first); fire(sel); } });
        },
        readValue: (box, f, c) => { const s = val(box, c.name); return s ? {id: num(s.value) || ''} : undefined; },
        isEmpty: (f, v) => !(num(obj(v).id) > 0 || obj(v).n),
        renderHtml: (f, v) => {
            const o = obj(v); if (o.hid || o.gone) return hidHtml(o); if (!(num(o.id) > 0)) return '';
            const kids = arr(o.kids);
            return `<div class="h-fxb-v h-fxb-couple"><span>👫 ${refHtml(o.a) || '?'} ${esc(T('et'))} ${refHtml(o.b) || '?'}</span>
                ${o.m || o.mp ? `<span>💍 ${esc(T('Mariage'))} : ${esc([o.m, o.mp].filter(Boolean).join(', '))}</span>` : ''}
                ${kids.length ? `<span>👶 ${esc(T('Enfants'))} (${num(o.nk) || kids.length}) : ${kids.map(refHtml).join(', ')}</span>` : ''}</div>`;
        },
        toText: (f, v) => {
            const o = obj(v); if (o.hid || o.gone) return T(o.n || ''); if (!(num(o.id) > 0)) return '';
            const kids = arr(o.kids).map(refText).filter(Boolean);
            return [`${[refText(o.a), refText(o.b)].filter(Boolean).join(` ${T('et')} `)}${o.m || o.mp ? `, ${T('Mariage').toLowerCase()} : ${[o.m, o.mp].filter(Boolean).join(', ')}` : ''}`, kids.length ? `${T('Enfants')} : ${kids.join(', ')}` : ''].filter(Boolean).join(' ; ');
        }});

    /* ═════════ 16-17 🧬 Parenté calculée : degré et / ou chemin ═════════ */
    const SHOW = [['both', 'Le degré et le chemin'], ['degree', 'Le degré seulement'], ['path', 'Le chemin seulement']];
    const LAWS = [['both', 'Civil et canonique'], ['civil', 'Civil seulement'], ['canon', 'Canonique seulement']];
    const degC = n => (num(n) === 1 ? T('1er degré civil') : T('{n}e degré civil', {n})), degK = n => (num(n) === 1 ? T('1er degré canonique') : T('{n}e degré canonique', {n}));
    function degreeHtml(f, o) {
        if (o.same) return `<span>${esc(T('La même personne.'))}</span>`;
        if (o.none) return `<span class="muted">${esc(T('Aucun lien de parenté trouvé dans la base.'))}</span>`;
        if (!o.label) return '';
        const law = f.law || 'both', chips = [];
        if (!o.spouse && law !== 'canon') chips.push(degC(o.civil));
        if (!o.spouse && law !== 'civil') chips.push(degK(o.canon));
        const anc = arr(o.anc).length ? `<small class="muted">${esc(T('Ancêtre commun'))} : ${arr(o.anc).map(refHtml).join(` ${esc(T('et'))} `)}</small>` : '';
        return `<span>${refHtml(o.b)} ${esc(T('est'))} <strong>${esc(T(o.label))}</strong> ${esc(T('de'))} ${refHtml(o.a)}</span>${chips.length ? `<span>${chips.map(x => `<span class="h-fxb-chip">${esc(x)}</span>`).join('')}</span>` : ''}${anc}`;
    }
    function pathHtml(o) {
        const st = arr(o.steps); if (o.same) return '';
        if (!st.length) return o.how === 'none' || (o.a && o.b) ? `<span class="muted">${esc(T('Aucun chemin trouvé dans la base.'))}</span>` : '';
        return `<span class="muted">${esc(o.how === 'any' ? T('Chemin par les alliances ({n} étapes)', {n: st.length - 1}) : T('Chemin de parenté ({n} étapes)', {n: st.length - 1}))}</span>
            <ol class="h-fxb-path">${st.map(s => `<li>${refHtml(s.p)}${s.rel ? `<span class="h-fxb-rel">↓ ${esc(T(s.rel))}</span>` : ''}</li>`).join('')}</ol>`;
    }
    F.register({type: 'kinship', icon: '🧬', label: 'Parenté calculée', help: 'Le degré de parenté (civil et canonique) et le chemin entre deux fiches, calculés par l’app', cat: 'people', full: true,
        defaults: () => ({show: 'both', law: 'both', alliances: true}),
        editorHtml: f => `<label>${esc(T('Montrer'))}<select data-be="show">${SHOW.map(([k, l]) => `<option value="${k}" ${(f.show || 'both') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
            <label>${esc(T('Degrés'))}<select data-be="law">${LAWS.map(([k, l]) => `<option value="${k}" ${(f.law || 'both') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
            <label class="checkbox-line"><input type="checkbox" data-be="alliances" ${f.alliances === false ? '' : 'checked'}> ${esc(T('Sans lien de sang, chercher un chemin par les alliances'))}</label>`,
        valueEditorHtml: (f, v, c) => { const o = obj(v), pid = pidOf(c), a = refPick(o.a) ?? (pid || null);
            return `<div class="h-fxb-in">${sub('Première personne (la fiche, au départ)')}${pickHtml({name: `${c.name}_a`, kind: 'person', allowCreate: false, value: a})}
                ${sub('Deuxième personne')}${pickHtml({name: `${c.name}_b`, kind: 'person', allowCreate: false, value: refPick(o.b)})}<small class="muted">${esc(T('Le lien est recalculé à chaque affichage : il suit les changements de l’arbre.'))}</small></div>`; },
        readValue: (box, f, c) => { const a = val(box, `${c.name}_a`); if (!a) return undefined; const id = el => { const x = num(el?.value); return x > 0 ? {id: x} : null; }; return {a: id(a), b: id(val(box, `${c.name}_b`))}; },
        isEmpty: (f, v) => refEmpty(obj(v).a) || refEmpty(obj(v).b),
        renderHtml: (f, v) => {
            const o = obj(v); if (refEmpty(o.a) || refEmpty(o.b)) return '';
            if (o.hid) return `<span class="h-fx-hid">🔒 ${esc(T('Lien caché'))}</span>`;
            if (o.gone) return `<span class="h-fx-hid">⚠ ${esc(T('Fiche supprimée'))}</span>`;
            const show = f.show || 'both';
            return `<div class="h-fxb-v h-fxb-kin">${show !== 'path' ? degreeHtml(f, o) : ''}${show !== 'degree' ? pathHtml(o) : ''}</div>`;
        },
        toText: (f, v) => {
            const o = obj(v); if (refEmpty(o.a) || refEmpty(o.b)) return ''; if (o.hid) return T('Lien caché');
            const show = f.show || 'both', out = [];
            if (show !== 'path') {
                if (o.same) out.push(T('La même personne.'));
                else if (o.none) out.push(`${refText(o.b)} — ${refText(o.a)} : ${T('Aucun lien de parenté trouvé dans la base.')}`);
                else if (o.label) { const law = f.law || 'both', d = []; if (!o.spouse && law !== 'canon') d.push(degC(o.civil)); if (!o.spouse && law !== 'civil') d.push(degK(o.canon)); out.push(`${refText(o.b)} ${T('est')} ${T(o.label)} ${T('de')} ${refText(o.a)}${d.length ? ` (${d.join(', ')})` : ''}`); }
            }
            if (show !== 'degree' && arr(o.steps).length) out.push(arr(o.steps).map(s => `${refText(s.p)}${s.rel ? ` → ${T(s.rel)} →` : ''}`).join(' '));
            return out.join(' ; ');
        }});

    /* ═════════ 18 📇 Contact d'aujourd'hui 🔒 (comme la note privée 33) ═════════ */
    const CKEYS = ['name', 'rel', 'phone', 'email', 'addr', 'note'];
    const contactOf = (v, ctx, f) => obj(v ?? ctx?.entry?.private_notes?.[f.key]);
    F.register({type: 'contact', icon: '📇', label: 'Contact d’aujourd’hui', help: 'Un cousin, une mairie, un archiviste à joindre : seulement pour toi, jamais imprimé ni partagé', cat: 'people', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = contactOf(v, c, f), g = k => o[k] || '';
            return `<div class="h-fx-privbox h-fxb-in"><p class="h-fx-privwarn">🔒 ${esc(T('Seulement pour toi : jamais imprimé, exporté ni partagé, ni montré sur le site familial, en consultation ou aux invités.'))}</p>
                ${sub('📇 Prendre dans le Répertoire des vivants')}${pickHtml({name: '', hiddenName: false, kind: 'contact', allowCreate: false, value: num(o.cid) || null})}
                <input type="hidden" name="${c.name}_cid" value="${num(o.cid) || ''}">
                <span class="h-fx-pair">${inp(`${c.name}_name`, g('name'), 'Nom', 'Marie DURAND', c.req)}${inp(`${c.name}_rel`, g('rel'), 'Qui est-ce ?', 'cousine, mairie, archiviste…')}</span>
                <span class="h-fx-pair">${inp(`${c.name}_phone`, g('phone'), 'Téléphone', '05 55 00 00 00', ' type="tel" inputmode="tel"')}${inp(`${c.name}_email`, g('email'), 'E-mail', 'nom@exemple.fr', ' type="email"')}</span>
                <label class="h-fx-sub">${esc(T('Adresse'))}<textarea name="${c.name}_addr" rows="2">${esc(g('addr'))}</textarea></label>
                <label class="h-fx-sub">${esc(T('Note'))}<textarea name="${c.name}_note" rows="2" placeholder="${esc(T('Appeler le soir ; a les photos de la ferme VALOMBRE'))}">${esc(g('note'))}</textarea></label></div>`;
        },
        bind: (box, f, c) => box.addEventListener('picker-change', e => {
            const it = e.detail?.item, set = (k, x) => { const el = val(box, `${c.name}_${k}`); if (el && x && !el.value.trim()) el.value = x; };
            const cid = val(box, `${c.name}_cid`); if (cid) cid.value = it ? num(it.id) || '' : '';
            if (it) { set('name', it.title); set('rel', it.short); set('email', it.email); }
            fire(cid);
        }),
        readValue: (box, f, c) => {
            const n = val(box, `${c.name}_name`); if (!n) return undefined;
            const o = {}; CKEYS.forEach(k => { const x = (val(box, `${c.name}_${k}`)?.value || '').trim(); if (x) o[k] = x; });
            const cid = num(val(box, `${c.name}_cid`)?.value); if (cid) o.cid = cid;
            return Object.keys(o).length ? o : '';
        },
        isEmpty: (f, v) => !CKEYS.some(k => String(obj(v)[k] || '').trim()) && !num(obj(v).cid),
        renderHtml: (f, v, ctx) => {
            if (F.readOnly()) return ''; // 🔒 jamais en consultation (le serveur ne l'envoie même pas)
            const o = contactOf(v, ctx, f); if (!CKEYS.some(k => o[k])) return '';
            const tel = String(o.phone || '').replace(/[^+0-9]/g, ''), mail = /^[^\s@<>"]+@[^\s@<>"]+$/.test(o.email || '') ? o.email : '';
            return `<div class="h-fx-priv h-fxb-contact no-print no-export" data-fx-private><small>🔒 ${esc(T('Contact privé : seulement pour toi'))}</small>
                <p>${o.name ? `<strong>${esc(o.name)}</strong>` : ''}${o.rel ? ` <span class="h-fx-role">${esc(o.rel)}</span>` : ''}</p>
                ${o.phone ? `<p>📞 ${tel ? `<a href="tel:${esc(tel)}">${esc(o.phone)}</a>` : esc(o.phone)}</p>` : ''}${o.email ? `<p>✉️ ${mail ? `<a href="mailto:${esc(mail)}">${esc(o.email)}</a>` : esc(o.email)}</p>` : ''}
                ${o.addr ? `<p>🏠 ${esc(o.addr).replace(/\n/g, '<br>')}</p>` : ''}${o.note ? `<p>📝 ${esc(o.note).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
        },
        toText: () => ''}); // 🔒 jamais dans l'impression, l'export, la recherche, une enquête ou un trésor

    /* ═════════ 20+23 🏛 Lieu ancien / actuel et rattachements à une date ═════════ */
    const crd = v => (v === null || v === undefined || String(v).trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));
    const okPt = (lat, lon) => crd(lat) !== null && crd(lon) !== null && Math.abs(crd(lat)) <= 90 && Math.abs(crd(lon)) <= 180;
    const placeIn = (name, o) => (ext().placeField ? ext().placeField(name, o.place || '', crd(o.lat) ?? '', crd(o.lon) ?? '', T('Ville, village, paroisse…'))
        : `<input name="${esc(name)}" value="${esc(o.place || '')}"><input type="hidden" name="${esc(name)}_lat" value="${esc(crd(o.lat) ?? '')}"><input type="hidden" name="${esc(name)}_lon" value="${esc(crd(o.lon) ?? '')}">`);
    const rowHtml = (c, x = {}) => `<span class="h-fxb-row" data-fxb-xrow><input data-fxb-xk value="${esc(x.k || '')}" placeholder="${esc(T('Paroisse, seigneurie…'))}" aria-label="${esc(SENS('Rattachement', 'jurisdiction'))}" maxlength="40"><input data-fxb-xv value="${esc(x.v || '')}" placeholder="Saint-Pierre" aria-label="${esc(T('Valeur'))}" maxlength="120"><button type="button" class="icon-button" data-fxb-xdel title="${esc(T('Retirer'))}" aria-label="${esc(T('Retirer'))}">✕</button></span>`;
    const lineLab = (l, y) => T(l[0], {year: y || ''});
    F.register({type: 'placeat', icon: '🏛', label: 'Lieu ancien et rattachements', help: 'Un lieu et une date : la commune d’alors et d’aujourd’hui (communes fusionnées), le département, et avant 1790 la province, la généralité, le diocèse…', cat: 'places', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v);
            return `<div class="h-fxb-in">${sub('Lieu (le nom ancien convient : « Brivezac (19) »)')}${placeIn(`${c.name}_place`, o)}
                ${inp(`${c.name}_date`, o.date, 'À la date du', '12 mai 1885, 1750…')}
                <small class="muted">${esc(T('La commune, le département, le canton (et avant 1790 la province, la généralité, le diocèse, le bailliage) sont trouvés tout seuls à l’enregistrement.'))}</small>
                ${sub('Autres rattachements écrits à la main')}<div class="h-fxb-rows" data-fxb-xrows>${arr(o.extra).map(x => rowHtml(c, x)).join('')}</div>
                <p class="h-fxb-bar"><button type="button" class="button small secondary" data-fxb-xadd>＋ ${esc(T('Ajouter un rattachement'))}</button></p></div>`;
        },
        bind: (box, f, c) => {
            const rows = box.querySelector('[data-fxb-xrows]'); if (!rows) return;
            box.addEventListener('click', e => {
                if (e.target.closest('[data-fxb-xadd]')) { rows.insertAdjacentHTML('beforeend', rowHtml(c)); rows.lastElementChild.querySelector('input')?.focus(); return; }
                const del = e.target.closest('[data-fxb-xdel]'); if (!del) return;
                const row = del.closest('[data-fxb-xrow]'), next = row.nextElementSibling; row.remove(); fire(rows.querySelector('input') || box.querySelector('input'));
                undo(T('Rattachement retiré'), () => { if (next && next.parentNode === rows) rows.insertBefore(row, next); else rows.appendChild(row); });
            });
        },
        readValue: (box, f, c) => {
            const t = val(box, `${c.name}_place`); if (!t) return undefined;
            const lat = crd(val(box, `${c.name}_place_lat`)?.value), lon = crd(val(box, `${c.name}_place_lon`)?.value), ok = okPt(lat, lon);
            const extra = [...box.querySelectorAll('[data-fxb-xrow]')].map(r => ({k: r.querySelector('[data-fxb-xk]').value.trim().slice(0, 40), v: r.querySelector('[data-fxb-xv]').value.trim().slice(0, 120)})).filter(x => x.v);
            return {place: t.value.trim().slice(0, 200), lat: ok ? lat : null, lon: ok ? lon : null, date: (val(box, `${c.name}_date`)?.value || '').trim().slice(0, 60), extra};
        },
        isEmpty: (f, v) => !obj(v).place && !arr(obj(v).extra).length,
        renderHtml: (f, v) => {
            const o = obj(v); if (!o.place && !arr(o.extra).length) return '';
            const cl = obj(o.calc), lines = arr(cl.lines), srcs = arr(cl.srcs), sup = i => (srcs.length > 1 ? `<sup>${i + 1}</sup>` : '');
            const dl = [...lines.map(l => `<dt>${esc(lineLab(l, cl.y))}</dt><dd>${esc(l[1])}${sup(l[2])}</dd>`), ...arr(o.extra).map(x => `<dt>${esc(x.k || SENS('Rattachement', 'jurisdiction'))}</dt><dd>${esc(x.v)}</dd>`)].join('');
            const none = o.calc && !lines.length ? `<small class="muted">${esc(T('Commune pas trouvée dans l’historique de l’INSEE : écris son nom avec le département, « Brivezac (19) ».'))}</small>` : '';
            const src = srcs.length ? `<div class="h-fxb-src muted">${srcs.map((s, i) => `${srcs.length > 1 ? `${i + 1}. ` : ''}${httpOk(s.u) ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">${esc(s.l)} ↗</a>` : esc(s.l)}${s.lic ? ` (${esc(s.lic)})` : ''}`).join(' · ')}${httpOk(cl.insee) ? ` · <a href="${esc(cl.insee)}" target="_blank" rel="noopener noreferrer">${esc(T('La commune à l’INSEE'))} ↗</a>` : ''}</div>` : '';
            return `<div class="h-fxb-v h-fxb-placeat"><span>🏛 <strong>${esc(o.place || '')}</strong>${o.date ? ` — ${esc(o.date)}` : ''}</span>${dl ? `<dl class="h-fxb-dl">${dl}</dl>` : ''}${none}${src}</div>`;
        },
        toText: (f, v) => {
            const o = obj(v); if (!o.place) return ''; const cl = obj(o.calc);
            const parts = [...arr(cl.lines).map(l => `${lineLab(l, cl.y)} : ${l[1]}`), ...arr(o.extra).map(x => `${x.k ? `${x.k} : ` : ''}${x.v}`)];
            return `${o.place}${o.date ? ` (${o.date})` : ''}${parts.length ? ` — ${parts.join(' ; ')}` : ''}`;
        }});

    /* ═════════ 21 ✏️ Zone dessinée sur la carte ═════════ */
    const FR = [46.6, 2.5];
    const area = pts => { if (pts.length < 3) return 0; const R = 6371008.8, r = Math.PI / 180; let s = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; s += (q[1] - p[1]) * r * (2 + Math.sin(p[0] * r) + Math.sin(q[0] * r)); }); return Math.abs(s * R * R / 2); };
    const areaText = m2 => (m2 <= 0 ? '' : m2 < 1e4 ? `${F.nf(m2, 0)} m²` : m2 < 1e7 ? `${F.nf(m2 / 1e4, 2)} ha` : `${F.nf(m2 / 1e6, 1)} km²`);
    const hex = s => (/^#[0-9a-f]{6}$/i.test(String(s || '')) ? String(s).toLowerCase() : '');
    const okPts = v => arr(v).filter(p => Array.isArray(p) && okPt(p[0], p[1])).map(p => [Number(p[0]), Number(p[1])]);
    function zoneMap(pts, color, {pick = false, view = null, height = 380} = {}) {
        if (!ext().miniMap) return '';
        const col = hex(color) || '#cc0014';
        const path = pts.length >= 2 ? [{coords: [...pts, ...(pts.length >= 3 ? [pts[0]] : [])], color: col, width: 3}] : [];
        const dots = pick ? pts.map((p, i) => ({lat: p[0], lon: p[1], label: String(i + 1), color: col})) : [];
        if (!pts.length && !pick) return '';
        const blank = !path.length ? [{coords: [pts[0] || FR, pts[0] || FR], color: 'transparent'}] : [];
        const c = pts.length ? [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length] : FR;
        return ext().miniMap(dots.length ? dots : (pts.length ? [{lat: c[0], lon: c[1], label: '', color: 'transparent'}] : []), [...path, ...blank], {height, view: view || (pick && !pts.length ? {lat: FR[0], lon: FR[1], zoom: 5} : null)});
    }
    F.register({type: 'zone', icon: '✏️', label: 'Zone dessinée sur la carte', help: 'Un domaine, un hameau, des terres : clique les coins sur la carte, la surface est calculée', cat: 'places', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), pts = okPts(o.pts);
            return `<div class="h-fxb-in h-fxb-zone">${inp(`${c.name}_name`, o.name, 'Nom de la zone', 'les terres du moulin')}
                <span class="h-fx-sub">${esc(T('Couleur'))}<span data-fxb-color><input type="hidden" name="${c.name}_color" value="${esc(hex(o.color) || '#cc0014')}"></span></span>
                <input type="hidden" name="${c.name}" value="${esc(JSON.stringify(pts))}">
                <small class="muted h-fx-maphelp">${esc(T('Clique sur la carte pour poser chaque coin de la zone (glisse pour te déplacer, molette ou + − pour zoomer).'))}</small>
                <div class="h-fx-map" data-fxb-map>${zoneMap(pts, o.color, {pick: true})}</div>
                <p class="h-fxb-bar"><button type="button" class="button small secondary" data-fxb-zback>↶ ${esc(T('Retirer le dernier point'))}</button><button type="button" class="button small secondary" data-fxb-zclear>🗑 ${esc(T('Tout effacer'))}</button></p>
                <output class="h-fx-out muted" data-fxb-zout></output></div>`;
        },
        bind: (box, f, c) => {
            const h = val(box, c.name), slot = box.querySelector('[data-fxb-map]'); if (!h || !slot) return;
            const UI = window.LCNDA_UI, cs = box.querySelector('[data-fxb-color]'), old = val(box, `${c.name}_color`);
            if (UI?.colorField && cs && old) { const w = UI.colorField({name: `${c.name}_color`, value: old.value || '#cc0014'}); cs.innerHTML = ''; cs.appendChild(w); }
            const get = () => okPts(json(h.value, [])), color = () => val(box, `${c.name}_color`)?.value || '#cc0014';
            const view = () => { const el = slot.querySelector('.h-map'); return (el && ext().miniMapOf?.(el)?.getView?.()) || null; };
            const set = (pts, keep = true) => { const vw = keep ? view() : null; h.value = JSON.stringify(pts); slot.innerHTML = zoneMap(pts, color(), {pick: true, view: vw}); fire(h); };
            slot.addEventListener('click', e => {
                if (e.target.closest('.mm-ctl, .h-map-cluster, a, button')) return;
                const el = slot.querySelector('.h-map'), ctl = el && ext().miniMapOf?.(el), v = ctl?.view; if (!v || !ctl.w) return;
                const r = el.getBoundingClientRect(), k = (r.width / (el.offsetWidth || r.width)) || 1;
                const x = (e.clientX - r.left) / k - el.clientLeft, y = (e.clientY - r.top) / k - el.clientTop, S = 256 * 2 ** v.z;
                const nx = v.cx + (x - ctl.w / 2) / S, ny = v.cy + (y - ctl.h / 2) / S;
                const lon = Math.round(((((nx % 1) + 1) % 1) * 360 - 180) * 1e6) / 1e6, lat = Math.round(Math.atan(Math.sinh(Math.PI * (1 - 2 * ny))) * 180 / Math.PI * 1e6) / 1e6;
                if (!okPt(lat, lon)) return; const pts = get(); if (pts.length >= 300) return; set([...pts, [lat, lon]]);
            });
            box.querySelector('[data-fxb-zback]')?.addEventListener('click', () => { const pts = get(); if (pts.length) set(pts.slice(0, -1)); });
            box.querySelector('[data-fxb-zclear]')?.addEventListener('click', () => { const before = get(); if (!before.length) return; set([], false); undo(T('Zone effacée'), () => set(before, false)); });
            box.addEventListener('change', e => { if (e.target.name === `${c.name}_color`) set(get()); });
        },
        readValue: (box, f, c) => { const h = val(box, c.name); if (!h) return undefined; const pts = okPts(json(h.value, [])); return {name: (val(box, `${c.name}_name`)?.value || '').trim().slice(0, 80), pts, color: hex(val(box, `${c.name}_color`)?.value)}; },
        live: (box, f, data) => { const o = obj(data[f.key]), pts = okPts(o.pts), out = box.querySelector('[data-fxb-zout]'); if (out) out.textContent = pts.length ? `${T('{n} points', {n: pts.length})}${pts.length >= 3 ? ` · ${T('environ')} ${areaText(area(pts))}` : ''}` : ''; },
        isEmpty: (f, v) => okPts(obj(v).pts).length < 3,
        renderHtml: (f, v) => {
            const o = obj(v), pts = okPts(o.pts); if (pts.length < 3) return o.name ? esc(o.name) : '';
            return `<div class="h-fxb-v">✏️ ${o.name ? `<strong>${esc(o.name)}</strong> — ` : ''}${esc(T('environ'))} ${esc(areaText(area(pts)))}<div class="h-fx-map is-ro">${zoneMap(pts, o.color, {height: 340})}</div></div>`;
        },
        toText: (f, v) => { const o = obj(v), pts = okPts(o.pts); if (pts.length < 3) return o.name || ''; return `${o.name ? `${o.name} : ` : ''}${T('{n} points', {n: pts.length})}, ${T('environ')} ${areaText(area(pts))}`; }});

    /* ═════════ 22 ▦ Parcelle cadastrale ═════════ */
    const UNITS = [['m2', 'm²'], ['a', 'ares'], ['ha', 'hectares']];
    const parcelText = o => {
        const p = obj(o.p), unit = (UNITS.find(u => u[0] === (o.unit || 'm2')) || UNITS[0])[1];
        const secnum = [o.section ? `${T('section')} ${o.section}` : '', o.num ? `n° ${o.num}` : ''].filter(Boolean).join(' ');
        return [o.commune || p.c || '', o.year ? `${T('cadastre de')} ${o.year}` : '', secnum, o.lieudit ? `« ${o.lieudit} »` : '', o.nature || '', o.surf !== '' && o.surf != null ? `${F.nf(o.surf, 4)} ${unit === 'm²' ? unit : T(unit)}` : ''].filter(Boolean).join(', ');
    };
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fxb-parcel]'); if (!b) return; e.preventDefault(); const id = num(b.dataset.fxbParcel); if (id && ext().cadastre?.open) ext().cadastre.open(id, {dialog: true}); else A().toast?.(T('Ouvre-le depuis son onglet.')); });
    F.register({type: 'parcel', icon: '▦', label: 'Parcelle cadastrale', help: 'Section, numéro, lieu-dit, nature et surface d’une parcelle (cadastre ancien ou d’aujourd’hui)', cat: 'places', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), p = obj(o.p), cur = num(o.id) > 0 ? (p.t ? {id: num(o.id), title: `${p.t}${p.c ? ` · ${p.c}` : ''}`, kind: 'parcel'} : num(o.id)) : null;
            return `<div class="h-fxb-in">${sub('Une parcelle du ▦ Cadastre de l’app (facultatif)')}${pickHtml({name: `${c.name}_id`, kind: 'parcel', value: cur, allowCreate: false})}
                <span class="h-fx-pair">${inp(`${c.name}_commune`, o.commune, 'Commune', 'Tulle')}${inp(`${c.name}_year`, o.year, 'Cadastre de (année)', '1830', ' inputmode="numeric"')}</span>
                <span class="h-fx-pair">${inp(`${c.name}_section`, o.section, 'Section', 'B')}${inp(`${c.name}_num`, o.num, 'Numéro', '245')}</span>
                <span class="h-fx-pair">${inp(`${c.name}_lieudit`, o.lieudit, 'Lieu-dit', 'Les Combes')}${inp(`${c.name}_nature`, o.nature, 'Nature', 'pré, vigne, terre, bois, maison…')}</span>
                <span class="h-fx-pair">${inp(`${c.name}_surf`, o.surf, 'Surface', '12,5', ' inputmode="decimal"')}<label class="h-fx-sub">${esc(T('Unité'))}<select name="${c.name}_unit">${UNITS.map(([k, l]) => `<option value="${k}" ${(o.unit || 'm2') === k ? 'selected' : ''}>${esc(l === 'm²' ? l : T(l))}</option>`).join('')}</select></label></span>
                ${inp(`${c.name}_url`, o.url, 'Lien vers le plan ou la matrice (facultatif)', 'https://', ' type="url"')}</div>`;
        },
        readValue: (box, f, c) => {
            const s = val(box, `${c.name}_section`); if (!s) return undefined;
            const g = k => (val(box, `${c.name}_${k}`)?.value || '').trim(), surf = g('surf').replace(/\s/g, '').replace(',', '.'), url = g('url');
            return {id: num(g('id')) || '', commune: g('commune'), year: num(g('year')) || '', section: g('section'), num: g('num'), lieudit: g('lieudit'), nature: g('nature'),
                surf: surf !== '' && Number.isFinite(Number(surf)) ? Number(surf) : '', unit: g('unit') || 'm2', url: httpOk(url) ? url : ''};
        },
        isEmpty: (f, v) => { const o = obj(v); return !(num(o.id) > 0) && !['commune', 'year', 'section', 'num', 'lieudit', 'nature', 'surf', 'url'].some(k => o[k] !== '' && o[k] != null); },
        renderHtml: (f, v) => {
            const o = obj(v), p = obj(o.p), t = parcelText(o); if (!t && !(num(o.id) > 0)) return '';
            const today = p.gone ? hidHtml(p) : num(p.id) > 0 ? `<button type="button" class="table-link" data-fxb-parcel="${num(p.id)}">▦ ${esc(p.t || T('Parcelle'))}${p.c ? ` · ${esc(p.c)}` : ''}</button> <small class="muted">${esc(T('dans le Cadastre de l’app'))}</small>` : '';
            return `<div class="h-fxb-v">${t ? `<span>▦ ${esc(t)}</span>` : ''}${today ? `<span>${today}</span>` : ''}${httpOk(o.url) ? `<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(T('Le plan ou la matrice'))} ↗</a>` : ''}</div>`;
        },
        toText: (f, v) => { const o = obj(v), p = obj(o.p); return [parcelText(o), num(p.id) > 0 && p.t ? `${T('aujourd’hui')} ${p.t}` : '', httpOk(o.url) ? o.url : ''].filter(Boolean).join(', '); }});
})();
