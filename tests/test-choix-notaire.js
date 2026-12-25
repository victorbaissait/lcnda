'use strict';
/**
 * ⚖️ « À faire confirmer par un notaire » : une seule branche d'héritiers, un héritier des deux côtés, le conjoint qui partage
 * avec un père ou une mère. La mention est là à l'écran, à l'impression et dans les exports ; les parts ne changent pas.
 *   node tests/test-choix-notaire.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../assets/js/heritage-successoral-core.js');
let failed = 0;
const t = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { failed++; console.log('✗', name, String(e.message).replace(/\s+/g, ' ').slice(0, 220)); } };

function fam() {
    const g = {persons: {}, parents: [], unions: []};
    const api = {
        g,
        P(id, first, gender, birth, death = null) {
            g.persons[id] = {id, first, last: 'MAZAUD', gender: gender === 'f' ? 'female' : 'male', birth: {date: String(birth), year: birth},
                death: death ? {date: String(death), year: Number(String(death).slice(0, 4))} : null, status: death ? 'deceased' : 'living', dead_event: !!death, children_status: ''};
            return api;
        },
        kid(child, ...parents) { parents.forEach(p => g.parents.push({child, parent: p, rel: 'biological'})); return api; },
        union(id, a, b) { g.unions.push({id, a, b, married: true, marriage: {date: ''}, divorced: false, divorce: {date: ''}}); return api; },
    };
    return api;
}
const run = (f, dead) => S.compute(f.g, {deceasedId: dead, deathDate: '2026-03-03'});
const parts = r => Object.fromEntries(r.rows.filter(x => x.role !== 'out' && x.role !== 'souche' && x.share !== '0').map(x => [x.id, x.share]));
const said = (r, word) => (r.confirm || []).filter(x => x.startsWith('À faire confirmer par un notaire') && x.includes(word)).length;
/* défunt 1 ; père 2, mère 3 (morts) */
const base = () => fam().P(1, 'Jean', 'm', 1950, '2026-03-03').P(2, 'Louis', 'm', 1920, '1990-01-01').P(3, 'Marie', 'f', 1925, '1995-01-01').kid(1, 2, 3);

const cases = {
    // seule la branche paternelle a un héritier (la grand-mère du père)
    oneBranch: () => base().P(4, 'Rose', 'f', 1900).kid(2, 4),
    twoBranches: () => base().P(4, 'Rose', 'f', 1900).P(5, 'Anne', 'f', 1901).kid(2, 4).kid(3, 5),
    // double cousin : les pères sont frères, les mères sœurs
    bothSides: () => base().P(10, 'Paul', 'm', 1890, '1960').P(11, 'Lucie', 'f', 1892, '1961').P(12, 'Hugo', 'm', 1893, '1962').P(13, 'Claire', 'f', 1894, '1963')
        .P(14, 'Pierre', 'm', 1915, '2000').P(15, 'Anne', 'f', 1918, '2001').P(16, 'Louise', 'f', 1952)
        .kid(2, 10, 11).kid(14, 10, 11).kid(3, 12, 13).kid(15, 12, 13).kid(16, 14, 15),
    spouseParent: () => base().P(2, 'Louis', 'm', 1920).P(6, 'Lucie', 'f', 1952).union(1, 1, 6),
    spouseKids: () => base().P(2, 'Louis', 'm', 1920).P(6, 'Lucie', 'f', 1952).P(7, 'Paul', 'm', 1980).union(1, 1, 6).kid(7, 1, 6),
    spouseOnly: () => base().P(6, 'Lucie', 'f', 1952).union(1, 1, 6),
};
const R = Object.fromEntries(Object.entries(cases).map(([k, f]) => [k, run(f(), 1)]));
t('une seule branche', () => { assert.deepEqual(parts(R.oneBranch), {4: '1'}); assert.equal(said(R.oneBranch, 'une seule branche'), 1); });
t('deux branches : rien à dire', () => assert.deepEqual(R.twoBranches.confirm, []));
t('un héritier des deux côtés', () => { assert.equal(parts(R.bothSides)[16], '1'); assert.equal(said(R.bothSides, 'des deux côtés'), 1); });
t('le conjoint partage avec un parent', () => { assert.deepEqual(parts(R.spouseParent), {2: '1/4', 6: '3/4'}); assert.equal(said(R.spouseParent, 'le conjoint partage'), 1); });
t('conjoint et enfants, conjoint seul : rien', () => { assert.deepEqual(R.spouseKids.confirm, []); assert.deepEqual(R.spouseOnly.confirm, []); });
t('pages à imprimer et fichiers : le même encadré, texte échappé', () => {
    assert.match(S.confirmBlock(R.spouseParent), /class="succ-confirm"[^>]*>⚖️ À faire confirmer par un notaire/);
    assert.equal(S.confirmBlock({confirm: ['<b>']}).includes('<b>'), false);
    assert.equal(S.confirmBlock(R.spouseKids), '');
});
t('le calcul ne change pas', () => {
    const old = process.env.CHOIX_ANCIEN_MOTEUR; if (!old) return;
    const O = require(old);
    for (const [k, f] of Object.entries(cases)) assert.deepEqual(parts(O.compute(f().g, {deceasedId: 1, deathDate: '2026-03-03'})), parts(R[k]), k);
});
t('la copie anonymisée et le brouillon la portent', () => {
    const P8 = require('../assets/js/heritage-successoral-plus8-core.js');
    const D = {deceased_id: 1, graph: cases.spouseParent().g, number: 'X1', deceased: 'Jean MAZAUD', acts: {}, p4: {}, p3: {}};
    const M = P8.anonModel(D, R.spouseParent, {list: []}, {});
    assert.match(P8.anonHtml(M), /À faire confirmer par un notaire/);
    const P4 = require('../assets/js/heritage-successoral-plus4-core.js');
    assert.match(JSON.stringify(P4.form2705(D, R.spouseParent).rows), /À faire confirmer par un notaire/);
});
t('écran, impression, dessin, exports : la mention est branchée', () => {
    const uses = {'': 6, '-audit': 1, '-droit': 2, '-outils': 2, '-plus2': 1, '-plus7': 4, '-plus8': 3, '-plus8-core': 2, '-plus9': 2, '-plus4-core': 1};
    for (const [f, n] of Object.entries(uses)) {
        const s = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', `heritage-successoral${f}.js`), 'utf8');
        const found = (s.match(/confirmBlock\??\.?\(R2?\)|\.confirm \|\| \[\]|R\?\.confirm|R\.confirm\?\.|M\.confirm|[^.]said\.map/g) || []).length;
        assert.ok(found >= n, `${f || 'principal'} : ${found} < ${n}`);
    }
});
process.exitCode = failed ? 1 : 0;
