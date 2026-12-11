/* LCNDA — 🧩 Sortes de champs « 📋 Choix » (11 à 16) pour les blocs faits soi-même, déclarées dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus_choix.php).
 *   11 ❔ Oui / Non / Je ne sais pas · 12 ✅ Choix multiples · 13 🏷️ Étiquettes libres avec propositions · 14 🎯 Degré de certitude
 *   15 🎨 Couleur (UI.colorField seulement, jamais la fenêtre du système) · 16 🗣️ Langue (la liste de l'app, LCNDA_FORMATS.LANGS, et les
 *   langues régionales). Essais : tests/test-champs-plus-1.js */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, fold, arr} = F;
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const radios = (c, list, cur) => `<span class="h-fx-seg" role="radiogroup">${list.map(([k, l, ic]) => `<label class="h-fx-segbtn"><input type="radio" name="${c.name}" value="${k}" ${cur === k ? 'checked' : ''}${c.req}><span>${ic ? `${ic} ` : ''}${esc(T(l))}</span></label>`).join('')}</span>`;
    const readRadio = (box, f, c) => { const all = box.querySelectorAll(`[name="${c.name}"]`); if (!all.length) return undefined; return [...all].find(x => x.checked)?.value || ''; };
    const chips = list => `<span class="h-fx-chips">${list.map(x => `<span class="h-fx-chip">${esc(x)}</span>`).join('')}</span>`;
    const splitList = s => String(s || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean);

    /* 11 ❔ Oui / Non / Je ne sais pas */
    const YN = [['oui', 'Oui', '✅'], ['non', 'Non', '❌'], ['nsp', 'Je ne sais pas', '❔']];
    const ynOf = s => { const x = fold(s); return x === 'oui' || x === 'yes' ? 'oui' : x === 'non' || x === 'no' ? 'non' : /^(nsp|je ne sais pas|\?)$/.test(x) ? 'nsp' : ''; };
    F.register({type: 'yesno', icon: '❔', label: 'Oui / Non / Je ne sais pas', help: 'Trois réponses : oui, non, ou je ne sais pas encore', cat: 'choix', defaultable: true, dfltHint: 'oui, non ou nsp',
        valueEditorHtml: (f, v, c) => radios(c, YN, ynOf(v)),
        readValue: readRadio, fromDefault: (f, s) => ynOf(s),
        renderHtml: (f, v) => { const x = YN.find(y => y[0] === ynOf(v)); return x ? `<span class="h-fx-yn is-${x[0]}">${x[2]} ${esc(T(x[1]))}</span>` : ''; },
        toText: (f, v) => { const x = YN.find(y => y[0] === ynOf(v)); return x ? T(x[1]) : ''; }});

    /* 12 ✅ Choix multiples */
    const optionsEditor = (f, lab) => `<label class="span-2">${esc(T(lab))} <small>(${esc(T('un par ligne'))})</small><textarea rows="3" data-be="options">${esc(arr(f.options).join('\n'))}</textarea></label>`;
    F.register({type: 'multi', icon: '✅', label: 'Choix multiples', help: 'Cocher plusieurs réponses parmi celles que tu écris', cat: 'choix', defaultable: true, dfltHint: 'Choix 1, Choix 2', full: true,
        defaults: () => ({options: ['Choix 1', 'Choix 2', 'Choix 3']}),
        editorHtml: f => optionsEditor(f, 'Les choix'),
        valueEditorHtml: (f, v, c) => { const cur = new Set(arr(v)); const opts = arr(f.options); return opts.length ? `<span class="h-fx-multi">${opts.map(o => `<label class="checkbox-line"><input type="checkbox" name="${c.name}" value="${esc(o)}" ${cur.has(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</span>` : `<small class="muted">${esc(T('Aucun choix : écris-les dans l’Éditeur de blocs.'))}</small>`; },
        readValue: (box, f, c) => [...box.querySelectorAll(`[name="${c.name}"]`)].filter(x => x.checked).map(x => x.value),
        fromDefault: (f, s) => splitList(s).filter(x => arr(f.options).includes(x)),
        renderHtml: (f, v) => (arr(v).length ? chips(arr(v)) : ''),
        toText: (f, v) => arr(v).join(', ')});

    /* 13 🏷️ Étiquettes libres avec propositions */
    F.register({type: 'tags', icon: '🏷️', label: 'Étiquettes libres', help: 'Des mots-clés à toi, avec des propositions', cat: 'choix', defaultable: true, dfltHint: 'meunier, moulin', full: true,
        defaults: () => ({options: []}),
        editorHtml: f => optionsEditor(f, 'Étiquettes proposées'),
        valueEditorHtml: (f, v, c) => { const list = arr(v), dl = `dl-${c.name}-${Math.random().toString(36).slice(2, 6)}`;
            return `<span class="h-fx-tags" data-fx-tags><input type="hidden" name="${c.name}" value="${esc(JSON.stringify(list))}"><span class="h-fx-chips" data-fx-tagchips>${list.map(x => `<span class="h-fx-chip">${esc(x)} <button type="button" class="h-fx-chip-x" data-fx-tagdel="${esc(x)}" aria-label="${esc(T('Retirer « {n} »', {n: x}))}">×</button></span>`).join('')}</span>
                <input data-fx-tagin list="${dl}" placeholder="${esc(T('Écris puis Entrée…'))}" aria-label="${esc(T('Ajouter une étiquette'))}"><datalist id="${dl}">${arr(f.options).map(o => `<option value="${esc(o)}">`).join('')}</datalist>
                ${arr(f.options).length ? `<span class="h-fx-sugg">${arr(f.options).map(o => `<button type="button" class="button small secondary" data-fx-tagadd="${esc(o)}">＋ ${esc(o)}</button>`).join('')}</span>` : ''}</span>`; },
        bind: (box, f, c) => {
            const hid = val(box, c.name), inp = box.querySelector('[data-fx-tagin]'), chipsBox = box.querySelector('[data-fx-tagchips]'); if (!hid || !inp) return;
            const get = () => { try { return arr(JSON.parse(hid.value || '[]')); } catch (_) { return []; } };
            const set = list => { hid.value = JSON.stringify(list); chipsBox.innerHTML = list.map(x => `<span class="h-fx-chip">${esc(x)} <button type="button" class="h-fx-chip-x" data-fx-tagdel="${esc(x)}" aria-label="${esc(T('Retirer « {n} »', {n: x}))}">×</button></span>`).join(''); hid.dispatchEvent(new Event('input', {bubbles: true})); };
            const add = s => { const list = get(); splitList(s).forEach(x => { const t = x.slice(0, 40); if (t && !list.some(y => fold(y) === fold(t)) && list.length < 30) list.push(t); }); set(list); inp.value = ''; };
            inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(inp.value); } else if (e.key === 'Backspace' && !inp.value) { const l = get(); l.pop(); set(l); } });
            inp.addEventListener('change', () => { if (inp.value.trim()) add(inp.value); });
            box.addEventListener('click', e => { const d = e.target.closest('[data-fx-tagdel]'), a = e.target.closest('[data-fx-tagadd]'); if (d) set(get().filter(x => x !== d.dataset.fxTagdel)); if (a) add(a.dataset.fxTagadd); });
        },
        readValue: (box, f, c) => { const hid = val(box, c.name); if (!hid) return undefined; let l = []; try { l = arr(JSON.parse(hid.value || '[]')); } catch (_) {} const pending = box.querySelector('[data-fx-tagin]')?.value.trim(); if (pending && !l.includes(pending)) l = [...l, pending.slice(0, 40)]; return l; },
        fromDefault: (f, s) => splitList(s),
        renderHtml: (f, v) => (arr(v).length ? `<span class="h-fx-chips">${arr(v).map(x => `<span class="h-fx-chip">🏷️ ${esc(x)}</span>`).join('')}</span>` : ''),
        toText: (f, v) => arr(v).join(', ')});

    /* 14 🎯 Degré de certitude */
    const CERT = [['sure', 'Certain', '🟢'], ['probable', 'Probable', '🟡'], ['possible', 'Possible', '🟠'], ['doubt', 'Douteux', '🔴']];
    const certOf = s => { const x = fold(s); const c = CERT.find(y => y[0] === x || fold(y[1]) === x || fold(T(y[1])) === x); return c ? c[0] : ''; };
    F.register({type: 'certainty', icon: '🎯', label: 'Degré de certitude', help: 'Certain, probable, possible ou douteux', cat: 'choix', defaultable: true, dfltHint: 'probable', full: true,
        valueEditorHtml: (f, v, c) => radios(c, CERT, certOf(v)),
        readValue: readRadio, fromDefault: (f, s) => certOf(s),
        renderHtml: (f, v) => { const x = CERT.find(y => y[0] === certOf(v)); return x ? `<span class="h-fx-cert is-${x[0]}">${x[2]} ${esc(T(x[1]))}</span>` : ''; },
        toText: (f, v) => { const x = CERT.find(y => y[0] === certOf(v)); return x ? T(x[1]) : ''; }});

    /* 15 🎨 Couleur (UI.colorField) */
    const hex = s => (/^#[0-9a-f]{6}$/i.test(String(s || '')) ? String(s).toLowerCase() : '');
    F.register({type: 'color', icon: '🎨', label: 'Couleur', help: 'Une couleur : celle d’un blason, d’une branche…', cat: 'choix', defaultable: true, dfltHint: '#0066cc',
        valueEditorHtml: (f, v, c) => `<span class="h-fx-color" data-fx-color><input type="hidden" name="${c.name}" value="${esc(hex(v))}"><span class="h-fx-swatch" style="background:${hex(v) || 'transparent'}"></span></span>`,
        bind: (box, f, c) => {
            const slot = box.querySelector('[data-fx-color]'), old = val(box, c.name); const UI = window.LCNDA_UI; if (!slot || !old || !UI?.colorField) return;
            const w = UI.colorField({name: c.name, value: old.value || '', allowNone: true}); slot.innerHTML = ''; slot.appendChild(w);
        },
        fromDefault: (f, s) => hex(s),
        readValue: (box, f, c) => { const el = val(box, c.name); return el ? hex(el.value) : undefined; },
        renderHtml: (f, v) => (hex(v) ? `<span class="h-fx-swatch" style="background:${hex(v)}" aria-hidden="true"></span> <code>${esc(hex(v))}</code>` : ''),
        toText: (f, v) => hex(v)});

    /* 16 🗣️ Langue */
    const MORE_LANGS = [['gsw', 'Alsacien'], ['vls', 'Flamand'], ['pcd', 'Picard'], ['wa', 'Wallon'], ['gsc', 'Gascon'], ['frp', 'Francoprovençal'], ['lor', 'Lorrain (francique)'], ['yi', 'Yiddish'], ['he', 'Hébreu'], ['ru', 'Russe'], ['hy', 'Arménien'], ['el', 'Grec'], ['ro', 'Roumain'], ['tr', 'Turc'], ['vi', 'Vietnamien'], ['zh', 'Chinois'], ['kab', 'Kabyle'], ['cr', 'Créole']];
    const langs = () => { const base = arr(window.LCNDA_FORMATS?.LANGS); const seen = new Set(base.map(x => x[0])); return [...base, ...MORE_LANGS.filter(x => !seen.has(x[0]))]; };
    const langOf = s => { const x = fold(s); if (!x) return ''; const l = langs().find(y => y[0] === x || fold(y[1]) === x || fold(T(y[1])) === x); return l ? l[0] : String(s).trim().slice(0, 40); };
    const langLabel = v => { const l = langs().find(y => y[0] === v); return l ? T(l[1]) : String(v || ''); };
    F.register({type: 'lang', icon: '🗣️', label: 'Langue', help: 'Une langue parlée ou écrite : occitan, breton, latin…', cat: 'choix', defaultable: true, dfltHint: 'Occitan',
        valueEditorHtml: (f, v, c) => { const cur = langOf(v), known = langs().some(y => y[0] === cur); return `<span class="h-fx-pair"><select name="${c.name}" aria-label="${esc(f.label)}"${c.req}><option value="">—</option>${langs().slice().sort((a, b) => T(a[1]).localeCompare(T(b[1]))).map(([k, l]) => `<option value="${esc(k)}" ${cur === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}<option value="_" ${cur && !known ? 'selected' : ''}>${esc(T('Autre…'))}</option></select><input name="${c.name}_other" value="${esc(cur && !known ? cur : '')}" placeholder="${esc(T('Autre langue'))}" aria-label="${esc(T('Autre langue'))}" ${cur && !known ? '' : 'hidden'}></span>`; },
        bind: (box, f, c) => { const s = val(box, c.name), o = val(box, `${c.name}_other`); s?.addEventListener('change', () => { if (o) { o.hidden = s.value !== '_'; if (!o.hidden) o.focus(); } }); },
        readValue: (box, f, c) => { const s = val(box, c.name); if (!s) return undefined; return s.value === '_' ? (val(box, `${c.name}_other`)?.value || '').trim().slice(0, 40) : s.value; },
        fromDefault: (f, s) => langOf(s),
        toText: (f, v) => (v ? langLabel(v) : '')});
})();
