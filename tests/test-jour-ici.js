'use strict';
/* « Aujourd'hui » se dit à l'heure de l'ordinateur, pas à celle de Londres (lib/date_ici.php).
 * Avant : le serveur comptait en temps universel, et beaucoup d'écrans aussi. En France, « aujourd'hui » restait hier jusqu'à
 * 1 h du matin (2 h l'été) ; au Québec il devenait demain dès 19 h ; « Version du 26/12 à 22:43 » avait une heure de retard.
 * L'essai se place dans un fuseau où le jour n'est PAS celui de Londres, quelle que soit l'heure à laquelle on le lance.
 *
 *   node -r <patient.js> tests/test-jour-ici.js      SANS_NAVIGATEUR=1 : sans l'app ouverte
 */
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..'), {findPhp, phpRuntimeArgs, PhpServer} = require('../electron/php-server.js'), php = findPhp(root);
let ko = 0; const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { ko++; console.log('✗ ' + nom + '\n  ' + String(e?.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const p2 = n => String(n).padStart(2, '0');
/** le jour et l'heure d'un fuseau, calculés par Node */
const la = (zone, d = new Date()) => { const o = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(d).map(x => [x.type, x.value])); return {jour: `${o.year}-${o.month}-${o.day}`, heure: `${o.hour}:${o.minute}`}; };
/** toujours un autre jour qu'à Londres : 14 h d'avance à partir de 10 h, 11 h de retard avant */
const ZONE = new Date().getUTCHours() >= 10 ? 'Pacific/Kiritimati' : 'Pacific/Pago_Pago';
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const run = (code, env = {}) => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, ...env}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };

(async () => {
    await t('le fuseau choisi donne bien un autre jour que Londres', () => assert.notEqual(la(ZONE).jour, new Date().toISOString().slice(0, 10)));

    await t('serveur : date_ici() dit le jour et l’heure du fuseau reçu d’Electron ; un nom inconnu ne casse rien', () => {
        for (const z of [ZONE, 'Europe/Paris', 'America/Montreal', 'Pacific/Tahiti', 'Indian/Reunion', 'Asia/Kolkata']) {
            const avant = la(z), [jour, heure, demain] = run('require "lib/date_ici.php"; echo date_ici("Y-m-d"), "|", date_ici("H:i"), "|", jour_ici()->modify("+1 day")->format("Y-m-d");', {LCNDA_FUSEAU: z}).split('|'), apres = la(z);
            assert.ok([avant.jour, apres.jour].includes(jour), `${z} : ${jour} au lieu de ${apres.jour}`); assert.ok([avant.heure, apres.heure].includes(heure), `${z} : ${heure} au lieu de ${apres.heure}`); assert.equal(demain, plus(jour, 1));
        }
        assert.match(run('require "lib/date_ici.php"; echo date_ici("Y-m-d");', {LCNDA_FUSEAU: 'Pays/Inconnu'}), /^\d{4}-\d\d-\d\d$/);
        assert.equal(run('require "lib/date_ici.php"; echo date_ici("d/m/Y H:i", 1782856800);', {LCNDA_FUSEAU: 'Europe/Paris'}), '01/07/2026 00:00', 'l’heure d’été compte');
    });

    /** ce qui est enregistré → ce qu'on lit à Montréal (5 h de retard) : le jour, puis l'heure */
    const NOTES = [['2026-12-27 01:43:10', '2026-12-26', '2026-12-26 20:43'], ['2026-12-27T01:43:10+00:00', '2026-12-26', '2026-12-26 20:43'], ['2026-12-27T01:43:10Z', '2026-12-26', '2026-12-26 20:43'],
        ['2026-12-27', '2026-12-27', '2026-12-27'], ['2026-12-27 01:43', '2026-12-27', '2026-12-27 01:43'], ['', '', '']];
    await t('serveur : une heure enregistrée se lit à l’heure d’ici ; un jour seul ou une heure tapée à la main ne bouge pas', () => {
        const lu = JSON.parse(run(`require "lib/date_ici.php"; echo json_encode(array_map(fn($x) => [$x, jour_note($x), heure_note($x)], json_decode('${JSON.stringify(NOTES.map(x => x[0]))}')));`, {LCNDA_FUSEAU: 'America/Montreal'})); assert.deepEqual(lu, NOTES);
    });

    await t('Electron donne le fuseau de l’ordinateur à PHP', () => {
        const s = fs.readFileSync(path.join(root, 'electron/php-server.js'), 'utf8'); assert.match(s, /LCNDA_FUSEAU: process\.env\.LCNDA_FUSEAU \|\| Intl\.DateTimeFormat\(\)\.resolvedOptions\(\)\.timeZone/);
        const env = Object.create(PhpServer.prototype); env.o = {}; const e = env._env(); assert.equal(e.LCNDA_FUSEAU, process.env.LCNDA_FUSEAU || Intl.DateTimeFormat().resolvedOptions().timeZone);
    });

    await t('plus aucun « aujourd’hui » à l’heure de Londres dans le code', () => {
        const code = String.raw`$mal = []; foreach (array_merge(glob('*.php'), glob('lib/*.php'), glob('lib/*/*.php')) as $f) { if (basename($f) === 'date_ici.php') continue; $t = token_get_all(file_get_contents($f)); $n = count($t);
            for ($i = 0; $i < $n; $i++) { if (!is_array($t[$i]) || $t[$i][0] !== T_STRING) continue; $av = $t[$i - 1] ?? ''; if (is_array($av) && in_array($av[0], [T_OBJECT_OPERATOR, T_DOUBLE_COLON], true)) continue;
                if (is_array($t[$i + 2] ?? null) && ($t[$i + 1] ?? '') === '(' && ($t[$i + 3] ?? '') === ')' && $t[$i + 2][0] === T_CONSTANT_ENCAPSED_STRING) { $k = trim($t[$i + 2][1], "'\"");
                    if ($t[$i][1] === 'date' && !preg_match('/^(c|U|His|Y-m-d H:i:s|Ymd-?His)$/', $k)) $mal[] = "$f:{$t[$i][2]} date('$k')";
                    if ($t[$i][1] === 'DateTimeImmutable' && preg_match('/^(today|tomorrow|yesterday)$/', $k)) $mal[] = "$f:{$t[$i][2]} DateTimeImmutable('$k')"; } } } echo json_encode($mal);`;
        const mal = JSON.parse(run(code));
        for (const f of fs.readdirSync(path.join(root, 'assets/js'))) { if (!f.endsWith('.js') || f.includes('.min.')) continue; const s = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'); let i = -1; while ((i = s.indexOf('new Date().toISOString().slice(0, 10)', i + 1)) >= 0 || (i = -1, false)) mal.push(`${f} : new Date().toISOString().slice(0, 10)`); }
        assert.deepEqual(mal, [], `écris date_ici('Y-m-d') côté serveur, et new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) côté écran`);
    });

    await t('plus aucune heure enregistrée recopiée telle quelle', () => {
        const C = '(?:created|updated|modified|saved|added|changed|sent|last_sent|checked|received|imported|captured|made)_at', mal = [];
        const cherche = (d, ext, re, sauf = []) => fs.readdirSync(path.join(root, d)).forEach(f => { if (!f.endsWith(ext) || sauf.includes(f)) return; for (const m of fs.readFileSync(path.join(root, d, f), 'utf8').matchAll(re)) mal.push(`${d}/${f} : ${m[0]}`); });
        cherche('lib', '.php', new RegExp(`(?<!mb_)substr\\((?:\\(string\\) ?)?\\$\\w+\\['${C}'\\](?: \\?\\? '')?, ?0, ?1[06]\\)`, 'g'), ['boards_plus_a.php', 'heritage_more.php']); // une clé de regroupement ; un nom de fichier
        cherche('assets/js', '.js', new RegExp(`\\.${C}(?: ?\\|\\| ?'')?\\)?\\.slice\\(0, ?1[06]\\)`, 'g'));
        assert.deepEqual(mal, [], 'écris jour_note() ou heure_note() côté serveur, LCNDA_I18N.jourIci() ou heureIci() côté écran');
    });

    if (!process.env.SANS_NAVIGATEUR) {
        const R = require('./robot-maladroit.js'), {jour} = la(ZONE), jm = d => `${d.slice(8)}/${d.slice(5, 7)}`;
        const B = await R.start({base: 'famille', w: 1400, h: 1000, env: {LCNDA_FUSEAU: ZONE}, context: {timezoneId: ZONE}, seed: `
            $naiss = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn();
            $n = $pdo->prepare("INSERT INTO persons(first_name, last_name, gender, living_status) VALUES(?,?,'male','deceased')"); $e = $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, date_text, year) VALUES('person',?,?,?,?)");
            foreach ([['Aubin', '${jm(jour)}', 1850], ['Benoît', '${jm(plus(jour, 5))}', 1851], ['Lazare', '${jm(plus(jour, -1))}', 1852], ['Clément', '${jm(plus(jour, 1))}', 1853]] as [$q, $d, $an]) { $n->execute([$q, 'VALOMBRE']); $e->execute([(int) $pdo->lastInsertId(), $naiss, "$d/$an", $an]); }`});
        const p = B.page;
        try {
            await t('tableau de bord : « Aujourd’hui » montre le jour d’ici, et « dans 5 jours » tombe juste', async () => {
                const u = (await B.api('dashboard')).upcoming || [], de = q => u.find(x => String(x.title).includes(q)), jours = q => de(q)?.days_until ?? null;
                assert.equal(jours('Aubin'), 0, `né un jour comme aujourd’hui : ${JSON.stringify(u).slice(0, 300)}`); assert.equal(jours('Clément'), 1); assert.equal(jours('Benoît'), 5); assert.equal(jours('Lazare'), null, 'hier n’est plus à venir');
                await B.go('#dashboard'); const bloc = async (id, re) => { const l = p.locator(`[data-dashboard-widget^="${id}"]`).first(); await l.waitFor({state: 'attached', timeout: 20000}); await l.scrollIntoViewIfNeeded(); let s = ''; for (let k = 0; k < 40 && !re.test(s); k++) { await p.waitForTimeout(250); s = (await l.innerText()).replace(/\s+/g, ' '); } assert.match(s, re, `${id} : ${s.slice(0, 260)}`); return s; };
                const fete = await bloc('today', /Aubin/); assert.ok(!/Lazare/.test(fete), `hier est encore montré : ${fete.slice(0, 260)}`);
                const mot = new Date(jour + 'T12:00:00Z').toLocaleDateString('fr', {day: 'numeric', month: 'long', timeZone: 'UTC'}).replace(/^1 /, '1(er)? '); await bloc('saint_day', new RegExp(mot));
            });
            await t('l’écran et le serveur sont d’accord sur le jour', async () => {
                assert.equal(await p.evaluate(() => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)), la(ZONE).jour);
                assert.equal(B.php(`require '${root}/lib/bootstrap.php'; require_once '${root}/lib/date_ici.php'; echo date_ici('Y-m-d');`), la(ZONE).jour);
            });
            await t('écran : un jour reste ce jour-là ; une heure enregistrée se lit à l’heure d’ici', async () => {
                assert.match(await p.evaluate(() => window.LCNDA_I18N.fmtDate('2026-12-27')), /27/, 'un jour seul n’est pas minuit à Londres');
                const d = new Date(), v = d.toISOString(), l = la(ZONE, d), lu = await p.evaluate(x => [LCNDA_I18N.jourIci(x), LCNDA_I18N.heureIci(x), LCNDA_I18N.heureIci(x.slice(0, 19).replace('T', ' ')), LCNDA_I18N.jourIci('2026-12-27'), LCNDA_I18N.heureIci('2026-12-27 01:43')], v);
                assert.deepEqual(lu, [l.jour, `${l.jour} ${l.heure}`, `${l.jour} ${l.heure}`, '2026-12-27', '2026-12-27 01:43']);
            });
            await t('un rappel pour aujourd’hui est dû aujourd’hui', async () => {
                await B.post('save_standalone_reminder', {title: 'Rappel d’ici', notes: '', reminder_mode: 'on', reminder_due_at: la(ZONE).jour}); const d = await B.api('due_reminders'), s = JSON.stringify(d); assert.ok(s.includes('Rappel d’ici'), s.slice(0, 300));
                const [a, m, j] = la(ZONE).jour.split('-'); assert.ok(s.includes(`${j}\\/${m}\\/${a}`) || s.includes(`${j}/${m}/${a}`), s.slice(0, 300));
            });
        } finally { await B.stop(); }
    }
    console.log(ko ? `\n✗ ${ko} en échec` : '\n✓ tout est bon'); process.exit(ko ? 1 : 0);
})();
