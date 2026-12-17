#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📧 Ranger un mail reçu — node tests/test-ranger-mail.js (navigateur : flock …/browser.lock node tests/test-ranger-mail.js)
 *  Node (assets/js/app-ranger-mail-lire.js) : .eml avec mots codés (RFC 2047), quoted-printable, base64, iso-8859-1, parties multiples
 *   avec pièce jointe, nom RFC 2231 ; .msg (tests/fixtures/ranger-mail/reponse-mairie.msg, lu par assets/vendor/msgreader) ; mails
 *   collés en français et en anglais ; dates ; « ressemble à un mail » prudent ; limites.
 *  Navigateur : la fenêtre (1440, 390, sombre) ; 🎯 le courrier reconnu (et pourquoi) → statut « Réponse reçue », date de réponse =
 *   date du mail, relance annulée ; pièces jointes rangées et liées, source ; confidentiel d'office, absent des exports et du partage ;
 *   le fil du courrier ; ↶ remet tout ; GET n'écrit rien ; collé sur l'accueil → nouvelle demande suivie ; un mail lâché n'importe où ;
 *   les zones de dépôt existantes gardent leur fichier (👁 Regarder) ; .msg (lecteur chargé seulement à ce moment) ; HTML jamais
 *   exécuté ni chargé ; enquête : le .eml joint est lu ; consultation : lecture seule, rien de confidentiel ; aucune requête externe ;
 *   aucune erreur ; les questions de la FAQ. Noms fictifs : MAZAUD, LACOMBE, DURAND, VALOMBRE ; domaines *.example.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-ranger-mail-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
let failed = 0, count = 0;
const t = async (name, fn) => { if (process.env.RM_ONLY && !new RegExp(process.env.RM_ONLY).test(name)) return; try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n   ', e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n    ') : e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ═════ les mails d'essai ═════ */
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\ntrailer<< /Root 1 0 R >>\n%%EOF\n');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const b64 = (b, w = 76) => Buffer.from(b).toString('base64').replace(new RegExp(`(.{${w}})`, 'g'), '$1\r\n');
const SUBJ = 'RE: Demande de copie intégrale — acte de naissance MAZAUD';
const EML = [
    'Return-Path: <etat-civil@mairie-valombre.example>',
    'From: =?iso-8859-1?Q?Mairie_de_Valombre_=E9tat_civil?= <etat-civil@mairie-valombre.example>',
    'To: Pierre LACOMBE <pierre.lacombe@exemple.example>',
    `Subject: =?utf-8?B?${Buffer.from(SUBJ.slice(0, 30)).toString('base64')}?=`,
    ` =?utf-8?B?${Buffer.from(SUBJ.slice(30)).toString('base64')}?=`,
    'Date: Tue, 15 Dec 2026 10:42:00 +0100',
    'Message-ID: <rep-1902@mairie-valombre.example>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="=_xx"',
    '',
    'Ceci est un message en plusieurs parties.',
    '--=_xx',
    'Content-Type: multipart/alternative; boundary="=_yy"',
    '',
    '--=_yy',
    'Content-Type: text/plain; charset=iso-8859-1',
    'Content-Transfer-Encoding: quoted-printable',
    '',
    'Madame, Monsieur,',
    '',
    'Suite =E0 votre demande du 3 novembre, vous trouverez ci-joint la copie int=',
    '=E9grale de l\'acte de naissance de Jean MAZAUD (1902).',
    '',
    'Cordialement,',
    'Le service de l\'=E9tat civil',
    '--=_yy',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64('<html><body><p>Version HTML <script>window.__pwned=1</script></p></body></html>'),
    '--=_yy--',
    '--=_xx',
    'Content-Type: application/pdf',
    "Content-Disposition: attachment; filename*0*=utf-8''acte-naissance-MAZAUD%20; filename*1*=%C3%A9t%C3%A9.pdf",
    'Content-Transfer-Encoding: base64',
    '',
    b64(PDF),
    '--=_xx',
    'Content-Type: image/png; name="logo.png"',
    'Content-Disposition: inline; filename="logo.png"',
    'Content-ID: <logo1@mairie>',
    'Content-Transfer-Encoding: base64',
    '',
    b64(PNG),
    '--=_xx--',
    ''].join('\r\n');
const EML_HTML = [
    'From: "Archives VALOMBRE" <contact@archives-valombre.example>',
    'Subject: =?utf-8?Q?Votre_recherche_DURAND_=E2=80=94_r=C3=A9ponse?=',
    'Date: Mon, 7 Dec 2026 08:05:00 +0000',
    'Message-ID: <html-only@archives-valombre.example>',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    '<html><head><style>p{color:red}</style><script>window.__pwned=2</script></head><body><p>Bonjour,</p><p>Nous avons trouvé le mariage DURAND.<img src="http://tracker.example/pixel.png" onerror="window.__pwned=3"></p><iframe src="http://tracker.example/"></iframe></body></html>',
    ''].join('\r\n');
const PASTE_FR = `Re: Recherche famille VALOMBRE\nBoîte de réception\n\nMaître Louise DURAND <etude.durand@notaires-valombre.example>\nmer. 9 déc. 2026, 14:05\nÀ moi\n\nBonjour,\nJe vous confirme que l'acte de notoriété de la famille VALOMBRE est dans nos minutes.\nBien à vous,\nMe DURAND`;
const PASTE_EN = `From: Paul LACOMBE <paul.lacombe@lacombe-family.example>\nSent: Thursday, December 10, 2026 3:12 PM\nTo: Pierre LACOMBE\nSubject: Old photos of the MAZAUD farm\n\nHi Pierre,\nAttached are the scans.\nPaul`;

(async () => {
    /* ═════ Node : la lecture ═════ */
    const L = require('../assets/js/app-ranger-mail-lire.js');
    const now = new Date('2026-12-17T10:00:00');
    await t('.eml : mots codés (RFC 2047, coupés en deux), quoted-printable iso-8859-1, parties multiples, pièce jointe, nom RFC 2231', () => {
        const m = L.parseEml(Buffer.from(EML, 'latin1'), { now });
        assert.equal(m.from.name, 'Mairie de Valombre état civil'); assert.equal(m.from.addr, 'etat-civil@mairie-valombre.example');
        assert.equal(m.subject, SUBJ); assert.deepEqual([m.date.iso, m.date.time], ['2026-12-15', '10:42']);
        assert.equal(m.messageId, 'rep-1902@mairie-valombre.example');
        assert.match(m.text, /Suite à votre demande du 3 novembre, vous trouverez ci-joint la copie intégrale de l'acte de naissance de Jean MAZAUD \(1902\)\./);
        assert.match(m.text, /Le service de l'état civil/); assert.ok(!/script|pwned/.test(m.text), 'le texte simple d’abord, jamais le HTML');
        assert.equal(m.attachments.length, 2);
        const [pdf, logo] = m.attachments;
        assert.equal(pdf.name, 'acte-naissance-MAZAUD été.pdf'); assert.equal(Buffer.from(pdf.bytes).toString('latin1'), PDF.toString('latin1')); assert.equal(pdf.inline, false);
        assert.equal(logo.name, 'logo.png'); assert.equal(logo.inline, true); assert.equal(logo.size, PNG.length);
        assert.match(m.headersText, /^De : Mairie de Valombre état civil <etat-civil@mairie-valombre\.example>/);
    });
    await t('.eml : base64 utf-8, mbox « From », BOM ; un texte qui n’est pas un mail est refusé ; trop gros refusé', () => {
        const raw = '\ufeffFrom MAILER-DAEMON Tue Dec 15 10:42:00 2026\nFrom: =?UTF-8?B?w4lsaXNl?= DURAND <elise@durand.example>\nSubject: =?ISO-8859-1?Q?Acte_de_d=E9c=E8s?=\nDate: 3 Dec 2026 17:00:00 -0500\nContent-Type: text/plain; charset="utf-8"\nContent-Transfer-Encoding: base64\n\n' + b64('Voilà l’acte de décès — Jean MAZAUD.');
        const m = L.parseEml(raw, { now });
        assert.equal(L.addrText(m.from), 'Élise DURAND <elise@durand.example>'); assert.equal(m.subject, 'Acte de décès'); assert.equal(m.text, 'Voilà l’acte de décès — Jean MAZAUD.');
        assert.deepEqual([m.date.iso, m.date.time], ['2026-12-03', '17:00']);
        assert.throws(() => L.parseEml('Bonjour, rien d’autre'), /pas un mail/);
        assert.throws(() => L.parseEml(new Uint8Array(L.LIMITS.MAX_BYTES + 1)), /trop gros/);
        assert.equal(L.decodeWords('=?windows-1252?Q?=93Valombre=94?='), '“Valombre”');
        assert.equal(L.parseParams("attachment; filename*=iso-8859-1'fr'acte%20d%E9c%E8s.pdf").params.filename, 'acte décès.pdf');
    });
    await t('.msg d’Outlook (msgreader, Apache-2.0) : expéditeur, date, objet, texte, pièce jointe', async () => {
        require('../assets/vendor/msgreader/msgreader.min.js');
        assert.equal(typeof globalThis.MsgReader, 'function');
        const bytes = fs.readFileSync(path.join(__dirname, 'fixtures/ranger-mail/reponse-mairie.msg'));
        const m = await L.parseMsg(new Uint8Array(bytes), { Reader: globalThis.MsgReader, now });
        assert.equal(m.origin, 'msg'); assert.equal(m.from.addr, 'etat-civil@mairie-valombre.example'); assert.equal(m.from.name, 'Mairie de Valombre');
        assert.equal(m.subject, 'RE: Demande de copie intégrale — acte de naissance MAZAUD'); assert.equal(m.date.iso, '2026-12-15');
        assert.match(m.text, /Jean MAZAUD/); assert.match(m.to, /pierre\.lacombe@exemple\.example/);
        assert.equal(m.attachments.length, 1); assert.equal(m.attachments[0].name, 'acte-naissance-MAZAUD.pdf'); assert.ok(Buffer.from(m.attachments[0].bytes).toString('latin1').startsWith('%PDF-1.4'));
        await assert.rejects(() => L.parseMsg(Buffer.from(EML), { Reader: globalThis.MsgReader }), /pas un mail d’Outlook/);
    });
    await t('collé : Gmail sur le web (français), Outlook (anglais) ; « ressemble à un mail » reste prudent', () => {
        const a = L.parsePasted(PASTE_FR, { now });
        assert.equal(a.from.addr, 'etude.durand@notaires-valombre.example'); assert.equal(a.from.name, 'Maître Louise DURAND');
        assert.equal(a.subject, 'Re: Recherche famille VALOMBRE'); assert.deepEqual([a.date.iso, a.date.time], ['2026-12-09', '14:05']);
        assert.match(a.text, /^Bonjour,\nJe vous confirme/); assert.ok(!/À moi|Boîte de réception/.test(a.text));
        const b = L.parsePasted(PASTE_EN, { now });
        assert.equal(b.from.addr, 'paul.lacombe@lacombe-family.example'); assert.equal(b.subject, 'Old photos of the MAZAUD farm');
        assert.deepEqual([b.date.iso, b.date.time], ['2026-12-10', '15:12']); assert.match(b.text, /^Hi Pierre,/);
        assert.ok(L.looksLikeMail(PASTE_FR) && L.looksLikeMail(PASTE_EN));
        for (const no of ['Jean MAZAUD né le 3 mai 1902 à Valombre', 'https://archives.example/registre', 'De : moi', 'Objet : rien\nBonjour']) assert.equal(L.looksLikeMail(no), false, no);
    });
    await t('dates : français, anglais, sans année, « il y a 2 jours », jj/mm et mm/jj', () => {
        const d = s => { const x = L.parseDate(s, { now }); return x ? `${x.iso}${x.time ? ' ' + x.time : ''}` : null; };
        assert.equal(d('mardi 15 décembre 2026 10:42'), '2026-12-15 10:42');
        assert.equal(d('Le 3 nov. 2026 à 09:05'), '2026-11-03 09:05');
        assert.equal(d('Tuesday, December 15, 2026 at 9:42 AM'), '2026-12-15 09:42');
        assert.equal(d('15/12/2026 18:30'), '2026-12-15 18:30');
        assert.equal(d('9 déc.'), '2026-12-09');
        assert.equal(d('il y a 2 jours'), '2026-12-15');
        assert.equal(d('pas une date'), null);
    });

    /* ═════ Navigateur ═════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const q = sql => JSON.parse(php(`require 'lib/bootstrap.php'; echo json_encode(db()->query(base64_decode('${Buffer.from(sql).toString('base64')}'))->fetchAll(PDO::FETCH_ASSOC));`));
    const ID = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
require_once 'lib/courriers_actes.php'; cl_schema($pdo); compl_schema($pdo);
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status) VALUES(1,'Jean','MAZAUD','male',0,'deceased'),(2,'Paul','LACOMBE','male',1,'deceased'),(3,'Louise','DURAND','female',0,'deceased'),(4,'Anne','VALOMBRE','female',0,'deceased')");
$bt = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' ORDER BY id LIMIT 1")->fetchColumn();
$pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text) VALUES('person',1,?,1902,'1902')")->execute([$bt]); $ev = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO courriers(organisme,destinataire,objet,date_envoi,statut,relance_delai_jours,relance_date,fait,notes,person_id,event_id,letter_json) VALUES('mairie','Mairie de Valombre','Demande de copie intégrale — naissance de Jean MAZAUD','2026-11-03','en_attente',45,'2026-12-18',0,'',1,?,?)")->execute([$ev, json_encode(['recipient_email' => 'etat-civil@mairie-valombre.example'])]); $c1 = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO courriers(organisme,destinataire,objet,date_envoi,statut,relance_delai_jours,relance_date,fait,notes) VALUES('archives','Archives départementales','Registre matricule LACOMBE','2026-10-01','en_attente',30,'2026-10-31',0,'')"); $c2 = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO investigations(person_id,title,status) VALUES(1,'Origines MAZAUD','open')"); $inv = (int) $pdo->lastInsertId();
echo json_encode(['ev' => $ev, 'c1' => $c1, 'c2' => $c2, 'inv' => $inv]);`).trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [], natives = [];
    const newPage = async ({ width = 1440, height = 950, dark = false } = {}) => {
        const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light' });
        await ctx.addInitScript(dk => { try { if (dk) { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({ ...cur, preset: 'dark' })); } } catch (_) {} }, dark);
        await ctx.route(u => !u.toString().startsWith(base), r => r.abort());
        const page = await ctx.newPage(); page.setDefaultTimeout(12000);
        page.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`));
        page.on('dialog', d => { natives.push(d.type()); d.dismiss().catch(() => {}); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/([a-c]\.)?(tile\.openstreetmap\.(org|fr)|server\.arcgisonline\.com)\//.test(u)) outside.push(u); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.rangerMail && window.LCNDA_MAIL && window.LCNDA_EXT?.openDialog && window.LCNDA_PICKER, null, { timeout: 30000 });
        if (dark) await page.evaluate(() => window.LCNDA_APP.applyDesign?.());
        return page;
    };
    const dlg = '.rm-dlg[open]';
    const closeAll = p => p.evaluate(() => [...document.querySelectorAll('dialog[open]')].forEach(d => d.close())).then(() => sleep(150));
    const openEml = (p, text, name = 'reponse.eml', o = {}) => p.evaluate(([b, n, oo]) => window.LCNDA_EXT.rangerMail.openFile(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], n, { type: 'message/rfc822' }), oo), [Buffer.from(text, 'utf8').toString('base64'), name, o]);
    const fits = page => page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1), b = d.getBoundingClientRect(); const over = [...d.querySelectorAll('input, select, button, label, p, table, textarea, small, b')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > b.right + 1 && !e.closest('.rm-tw, .ob-seg'); }).map(e => e.outerHTML.slice(0, 90));
        return { right: b.right, vw: innerWidth, sw: d.scrollWidth, cw: d.clientWidth, over, page: document.documentElement.scrollWidth, bg: getComputedStyle(d).backgroundColor }; });
    const toasts = p => p.evaluate(() => [...document.querySelectorAll('.ui-toast, .toast')].map(x => x.textContent).join(' | '));
    try {
        const page = await newPage();
        const api = (a, qq = {}) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y).catch(e => ({ error: e.message })), [a, qq]);
        const post = (a, b) => page.evaluate(async ([x, y]) => { try { return await window.LCNDA_APP.api(x, {}, { method: 'POST', body: y }); } catch (e) { return { error: e.message }; } }, [a, b]);

        await t('GET n’écrit rien : rm_courriers, rm_thread, rm_counts ne créent pas la table', async () => {
            const c = await api('rm_courriers', { message_id: 'rep-1902@mairie-valombre.example' });
            assert.ok(c.courriers.some(x => x.id === ID.c1 && x.emails.includes('etat-civil@mairie-valombre.example') && x.person === 'Jean MAZAUD'), JSON.stringify(c).slice(0, 400));
            assert.equal(c.already, null);
            assert.ok(!(await api('rm_thread', { courrier_id: ID.c1 })).error); assert.ok(!(await api('rm_counts')).error);
            assert.deepEqual(q("SELECT name FROM sqlite_master WHERE name='mails_recus'"), []);
        });

        let saved = null;
        await t('fenêtre : trouvé (De, Date, Objet), 🎯 le courrier reconnu et pourquoi, logo décoché, fiche proposée, 🔒 d’office', async () => {
            await openEml(page, EML); await page.waitForSelector(`${dlg} [data-rm-match]`);
            const s = await page.evaluate(sel => { const d = document.querySelector(sel); return { found: d.querySelectorAll('.rm-found').length, from: d.querySelector('[name=rm_from]').value, date: d.querySelector('[name=rm_date]').value, time: d.querySelector('[name=rm_time]').value, subj: d.querySelector('[name=rm_subject]').value,
                match: d.querySelector('[data-rm-match]').textContent, atts: [...d.querySelectorAll('[data-rm-att]')].map(c => [c.closest('label').textContent.trim().slice(0, 40), c.checked]), conf: d.querySelector('[data-rm-conf="1"]').getAttribute('aria-pressed'),
                person: d.querySelector('[name=person_id]')?.value, text: d.querySelector('[name=rm_text]').value, html: d.innerHTML }; }, dlg);
            assert.equal(s.found, 3); assert.equal(s.from, 'Mairie de Valombre état civil <etat-civil@mairie-valombre.example>'); assert.equal(s.date, '2026-12-15'); assert.equal(s.time, '10:42'); assert.equal(s.subj, SUBJ);
            assert.match(s.match, /Ça ressemble à la réponse de/); assert.match(s.match, /Demande de copie intégrale — naissance de Jean MAZAUD/); assert.match(s.match, /trouvé par l’adresse de l’expéditeur et l’objet/);
            assert.match(s.atts[0][0], /acte-naissance-MAZAUD été\.pdf/); assert.equal(s.atts[0][1], true); assert.match(s.atts[1][0], /logo\.png/); assert.equal(s.atts[1][1], false, 'petite image de signature décochée');
            assert.equal(s.conf, 'true'); assert.equal(s.person, '1'); assert.match(s.text, /Jean MAZAUD \(1902\)/);
            assert.ok(!/Personne #|fiche n°|#\d/.test(s.html.replace(/#[0-9a-f]{3,8}\b|href="#|&#\d+;/gi, '')), 'aucun numéro interne');
            assert.ok((s.html.match(/✓ [^<]+ · ✗ /g) || []).length >= 2, 'les choix ont leur ligne ✓ · ✗');
            assert.equal(await page.evaluate(() => window.__pwned), undefined);
        });
        await t('📧 Ranger : courrier répondu (date du mail, relance annulée), pièce jointe rangée et liée, source de la naissance, confidentiel', async () => {
            await page.click(`${dlg} [data-rm-src="0"]`);
            await page.click(`${dlg} button[type=submit]`);
            await page.waitForFunction(() => !document.querySelector('.rm-dlg[open]'));
            await page.waitForFunction(() => [...document.querySelectorAll('.ui-toast, .toast')].some(x => /Mail rangé/.test(x.textContent)));
            const c = q(`SELECT statut, recu_le, relance_date FROM courriers WHERE id=${ID.c1}`)[0];
            assert.deepEqual(c, { statut: 'reponse_recue', recu_le: '2026-12-15', relance_date: '' });
            saved = q('SELECT * FROM mails_recus')[0];
            assert.equal(saved.courrier_id, ID.c1); assert.equal(saved.message_id, 'rep-1902@mairie-valombre.example'); assert.equal(saved.mail_date, '2026-12-15');
            const n = q(`SELECT entity_type, entity_id, title, body FROM notes WHERE id=${saved.note_id}`)[0];
            assert.equal(n.entity_type, 'person'); assert.equal(n.entity_id, 1); assert.equal(n.title, `📧 ${SUBJ}`); assert.match(n.body, /^De : Mairie de Valombre état civil <etat-civil@mairie-valombre\.example>\nDate : 2026-12-15 10:42/); assert.match(n.body, /copie intégrale/);
            const media = JSON.parse(saved.media_json); assert.equal(media.length, 1);
            const m = q(`SELECT title, filename, media_type FROM media WHERE id=${media[0].id}`)[0]; assert.equal(m.title, 'acte-naissance-MAZAUD été');
            assert.ok(fs.readFileSync(path.join(tmp, 'media', m.filename)).toString('latin1').startsWith('%PDF-1.4'), 'le fichier est dans media/');
            const links = q(`SELECT entity_type, entity_id FROM media_links WHERE media_id=${media[0].id} ORDER BY entity_type`);
            assert.equal(links[0].entity_type, 'person'); assert.equal(links[0].entity_id, 1); assert.equal(links[1].entity_type, 'source');
            const sl = q(`SELECT entity_type, entity_id FROM source_links WHERE source_record_id=${links[1].entity_id}`)[0]; assert.deepEqual(sl, { entity_type: 'event', entity_id: ID.ev });
            const vis = q(`SELECT entity_type, confidential FROM element_visibility WHERE (entity_type='note' AND entity_id=${saved.note_id}) OR (entity_type='media' AND entity_id=${media[0].id}) ORDER BY entity_type`);
            assert.deepEqual(vis, [{ entity_type: 'media', confidential: 1 }, { entity_type: 'note', confidential: 1 }]);
            assert.deepEqual(q(`SELECT confidential FROM element_visibility WHERE entity_type='source' AND entity_id=${links[1].entity_id}`), [{ confidential: 1 }], 'la source faite de la pièce jointe suit le mail');
            assert.equal(q("SELECT count(*) AS n FROM courriers")[0].n, 2, 'aucun courrier en plus');
        });
        await t('confidentiel : absent des exports GEDCOM, JSON et du partage avec la famille', async () => {
            const get = async qq => Buffer.from(await (await fetch(base + 'api.php?' + new URLSearchParams(qq))).arrayBuffer());
            for (const a of ['export_gedcom', 'export_json']) { const s = (await get({ action: a })).toString('utf8'); assert.match(s, /MAZAUD/, a); const leak = /copie intégrale de l|etat-civil@|acte-naissance-MAZAUD/.exec(s); assert.equal(leak, null, `${a} : ${leak ? JSON.stringify(s.slice(Math.max(0, leak.index - 200), leak.index + 80)) : ''}`); }
            await api('family_share_preview', {});
            const z = await get({ action: 'family_share_export' }); const f = path.join(tmp, 'p.zip'); fs.writeFileSync(f, z);
            const u = spawnSync('unzip', ['-p', f], { encoding: 'latin1', maxBuffer: 1 << 28 }); const all = Buffer.from(u.stdout || '', 'latin1').toString('utf8');
            assert.ok(all.length > 100, 'partage lisible'); assert.ok(!/copie intégrale de l|etat-civil@|%PDF-1.4\n1 0 obj<< \/Type \/Catalog/.test(all), 'rien du mail dans le partage');
        });
        await t('Registre : « 📧 Ajouter la réponse reçue », 🧵 le fil (envoyée → relance annulée → réponse), un mail déjà rangé est signalé', async () => {
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'courriers'; A.setModule('listes'); });
            await page.waitForSelector(`[data-rm-thread="${ID.c1}"]`); await page.waitForSelector(`[data-rm-reply="${ID.c2}"]`); assert.ok(await page.$('[data-rm-new-mail]'));
            await page.click(`[data-rm-thread="${ID.c1}"]`); await page.waitForSelector(`${dlg} .rm-thread`);
            const th = await page.textContent(`${dlg} .rm-thread`);
            assert.match(th, /Lettre envoyée\s*3 novembre 2026/); assert.match(th, /Relance prévue\s*18 décembre 2026 → annulée tout seul/); assert.match(th, /Réponse reçue\s*15 décembre 2026/); assert.match(th, /acte-naissance-MAZAUD été\.pdf/);
            assert.match(await page.textContent(dlg), /Statut : ✓ Répondu/);
            await closeAll(page);
            await openEml(page, EML); await page.waitForSelector(`${dlg} [data-rm-match]`);
            assert.match(await page.textContent(dlg), /Ce mail est déjà rangé/); await closeAll(page);
        });
        await t('↶ Annuler remet tout : courrier, relance, note, média et son fichier, source, visibilité', async () => {
            const media = JSON.parse(saved.media_json), fname = q(`SELECT filename FROM media WHERE id=${media[0].id}`)[0].filename;
            const srcId = q(`SELECT entity_id FROM media_links WHERE media_id=${media[0].id} AND entity_type='source'`)[0].entity_id;
            await page.evaluate(() => { const A = window.LCNDA_APP; A.setModule('dashboard'); });
            const r = await post('rm_write', { op: 'undo', id: saved.id }); assert.ok(r.ok, JSON.stringify(r));
            assert.deepEqual(q(`SELECT statut, recu_le, relance_date FROM courriers WHERE id=${ID.c1}`)[0], { statut: 'en_attente', recu_le: '', relance_date: '2026-12-18' });
            assert.deepEqual(q(`SELECT id FROM notes WHERE id=${saved.note_id}`), []); assert.deepEqual(q(`SELECT id FROM media WHERE id=${media[0].id}`), []);
            assert.deepEqual(q(`SELECT id FROM media_links WHERE media_id=${media[0].id}`), []); assert.deepEqual(q(`SELECT id FROM sources WHERE id=${srcId}`), []);
            assert.deepEqual(q(`SELECT * FROM element_visibility WHERE (entity_type='note' AND entity_id=${saved.note_id}) OR (entity_type='media' AND entity_id=${media[0].id})`), []);
            assert.deepEqual(q('SELECT id FROM mails_recus'), []); assert.ok(!fs.existsSync(path.join(tmp, 'media', fname)), 'le fichier est retiré');
            assert.ok((await post('rm_write', { op: 'undo', id: saved.id })).already, 'deuxième ↶ : déjà remis');
        });
        await t('accueil : « 📋 Coller un mail » ; Ctrl+V d’un mail → 📮 nouvelle demande suivie (sans fiche : « Mail reçu »), ↶ la retire', async () => {
            await page.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await page.waitForSelector('#workspace [data-rm-paste-home]');
            await page.evaluate(() => document.activeElement?.blur?.());
            // un texte ordinaire ne déclenche rien
            await page.evaluate(() => { const dt = new DataTransfer(); dt.setData('text/plain', 'Jean MAZAUD né en 1902'); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
            await sleep(400); assert.equal(await page.$(dlg), null);
            await page.evaluate(t0 => { const dt = new DataTransfer(); dt.setData('text/plain', t0); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, PASTE_FR);
            await page.waitForSelector(`${dlg} [data-rm-match]`);
            assert.match(await page.textContent(`${dlg} [data-rm-match]`), /Aucune demande suivie ne ressemble à ce mail/);
            assert.match(await page.textContent(dlg), /Les pièces jointes ne suivent pas un copier-coller/);
            await page.click(`${dlg} [data-rm-new]`); await page.waitForSelector(`${dlg} [data-ob-seg="suivi"]`);
            assert.match(await page.textContent(`${dlg} [data-rm-match]`), /✓ une relance est prévue dans 30 jours/);
            await page.click(`${dlg} button[type=submit]`); await page.waitForFunction(() => !document.querySelector('.rm-dlg[open]'));
            await page.waitForFunction(() => [...document.querySelectorAll('.ui-toast, .toast')].some(x => /nouvelle demande suivie/.test(x.textContent)));
            const row = q('SELECT * FROM mails_recus')[0]; assert.ok(row.courrier_id > ID.c2);
            const c = q(`SELECT destinataire, objet, statut, date_envoi, relance_date FROM courriers WHERE id=${row.courrier_id}`)[0];
            assert.deepEqual(c, { destinataire: 'Maître Louise DURAND', objet: 'Re: Recherche famille VALOMBRE', statut: 'en_attente', date_envoi: '2026-12-09', relance_date: '2027-01-08' });
            assert.equal(q(`SELECT entity_type FROM notes WHERE id=${row.note_id}`)[0].entity_type, 'mail');
            const notes = await api('lp_notes', {}); const nr = (notes.rows || []).find(x => x.id === row.note_id);
            if (nr) assert.equal(nr.label, '📧 Mail reçu', 'liste des notes : pas de numéro');
            // ↶ par le bouton du message
            await page.evaluate(() => [...document.querySelectorAll('.ui-toast, .toast')].reverse().find(x => /nouvelle demande suivie/.test(x.textContent) && x.querySelector('button')).querySelector('button').click());
            for (let i = 0; i < 50 && q('SELECT id FROM mails_recus').length; i++) await sleep(200);
            assert.deepEqual(q('SELECT id FROM mails_recus'), []); assert.deepEqual(q(`SELECT id FROM courriers WHERE id=${row.courrier_id}`), []); assert.deepEqual(q(`SELECT id FROM notes WHERE id=${row.note_id}`), []);
        });
        await t('🖱 un .eml lâché n’importe où s’ouvre ; une zone de dépôt existante (👁 Regarder) garde son fichier et propose « 📧 Ranger ce mail »', async () => {
            await page.evaluate(t0 => { const f = new File([Uint8Array.from(t0, c => c.charCodeAt(0) & 255)], 'mairie.eml', { type: 'message/rfc822' }); const dt = new DataTransfer(); dt.items.add(f);
                const o = document.querySelector('#workspace') || document.body; const ov = new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }); o.dispatchEvent(ov); window.__ovPrevented = ov.defaultPrevented;
                o.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }, EML);
            assert.equal(await page.evaluate(() => window.__ovPrevented), true);
            await page.waitForSelector(`${dlg} [data-rm-match]`); assert.equal(await page.inputValue(`${dlg} [name=rm_subject]`), SUBJ); await closeAll(page);
            // une image lâchée : rien
            await page.evaluate(() => { const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(4)], 'photo.png', { type: 'image/png' })); const ov = new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }); document.body.dispatchEvent(ov); window.__ovImg = ov.defaultPrevented; });
            assert.equal(await page.evaluate(() => window.__ovImg), false, 'une image n’est pas prise pour un mail');
            await page.evaluate(() => window.LCNDA_EXT.outilsB.openRegarder()); await page.waitForSelector('.ob-dlg[open] .ui-drop input[type=file]', { state: 'attached' });
            await page.setInputFiles('.ob-dlg[open] .ui-drop input[type=file]', { name: 'mairie.eml', mimeType: 'message/rfc822', buffer: Buffer.from(EML, 'latin1') });
            await page.waitForSelector('.ob-dlg[open] .ob-mail'); assert.match(await page.textContent('.ob-dlg[open] .ob-mail'), /Mairie de Valombre état civil/);
            assert.equal(await page.$(dlg), null, 'la zone de 👁 Regarder a gardé son fichier');
            await page.click('.ob-dlg[open] [data-ob-act="mail"]'); await page.waitForSelector(`${dlg} [data-rm-match]`); await closeAll(page);
        });
        await t('.msg : le lecteur (msgreader) se charge seulement à ce moment, puis la fenêtre ; un mail HTML seul : son texte, rien n’est chargé ni exécuté', async () => {
            assert.equal(await page.evaluate(() => typeof window.MsgReader), 'undefined');
            const buf = fs.readFileSync(path.join(__dirname, 'fixtures/ranger-mail/reponse-mairie.msg'));
            await page.evaluate(b => window.LCNDA_EXT.rangerMail.openFile(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'reponse.msg', { type: '' })), buf.toString('base64'));
            await page.waitForSelector(`${dlg} [data-rm-match]`); assert.equal(await page.evaluate(() => typeof window.MsgReader), 'function');
            assert.equal(await page.inputValue(`${dlg} [name=rm_subject]`), 'RE: Demande de copie intégrale — acte de naissance MAZAUD');
            assert.match(await page.textContent(`${dlg} [data-rm-match]`), /trouvé par l’adresse de l’expéditeur/); await closeAll(page);
            await openEml(page, EML_HTML, 'archives.eml'); await page.waitForSelector(`${dlg} [data-rm-match]`);
            const txt = await page.inputValue(`${dlg} [name=rm_text]`); assert.match(txt, /Nous avons trouvé le mariage DURAND\./); assert.ok(!/script|pwned|color:red/.test(txt), txt);
            assert.match(await page.textContent(dlg), /seul son texte est gardé/);
            await sleep(300); assert.equal(await page.evaluate(() => window.__pwned), undefined); await closeAll(page);
        });
        await t('enquête : un .eml joint est lu (date, expéditeur, objet) et « 📧 Ranger ce mail » l’ouvre', async () => {
            const r = await post('enquetes_plus', { op: 'perso_save', investigation_id: ID.inv, perso: { custom: [{ id: 'c_files', kind: 'files', title: '' }] } }); assert.ok(!r.error, JSON.stringify(r));
            await page.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, ID.inv);
            const inp = '#workspace [data-enq-cbody="c_files"] [data-enq-k-fi-input]';
            await page.waitForSelector(inp, { state: 'attached', timeout: 20000 });
            await page.setInputFiles(inp, { name: 'reponse-mairie.eml', mimeType: 'message/rfc822', buffer: Buffer.from(EML, 'latin1') });
            await page.waitForSelector('#workspace .enq-k-mail', { timeout: 15000 });
            assert.match(await page.textContent('#workspace .enq-k-mail'), /15 décembre 2026 · Mairie de Valombre état civil <etat-civil@mairie-valombre\.example> · « RE: Demande de copie intégrale/);
            const perso = (await api('enquetes_plus', { op: 'detail', id: ID.inv })).extras.perso; const f = perso.custom.find(c => c.id === 'c_files').files[0];
            assert.deepEqual(f.mail, { le: '2026-12-15', de: 'Mairie de Valombre état civil <etat-civil@mairie-valombre.example>', objet: SUBJ });
            await page.click('#workspace [data-enq-k-fi-mail]'); await page.waitForSelector(`${dlg} [data-rm-match]`);
            assert.equal(await page.inputValue(`${dlg} [name=rm_subject]`), SUBJ); await closeAll(page);
        });
        await t('🧰 Petits outils : « Ranger un mail reçu » (porte d’entrée : glisser, coller, fichier, chacun ✓ · ✗) ; ❔ le tuto retient la messagerie', async () => {
            const tool = await page.evaluate(() => { const h = window.LCNDA_EXT.petitsOutils; const all = h.list?.() || h.tools?.() || h._pending || []; const x = (Array.isArray(all) ? all : Object.values(all)).find(o => o.key === 'ranger_mail'); return x ? { group: x.group, guest: x.guest, ro: x.ro } : null; });
            if (tool) assert.deepEqual(tool, { group: 'fichiers', guest: false, ro: true });
            await page.evaluate(() => window.LCNDA_EXT.rangerMail.openStart()); await page.waitForSelector(`${dlg} .rm-ways`);
            const html = await page.innerHTML(`${dlg} .rm-ways`); assert.equal((html.match(/class="ob-pc">✓ /g) || []).length, 3);
            await page.click(`${dlg} [data-rm-tuto-open]`); await page.waitForSelector(`${dlg} .rm-tuto`);
            assert.match(await page.textContent(`${dlg} .rm-tuto`), /« Télécharger le message »/);
            await page.click(`${dlg} [data-rm-client="outlook"]`);
            const tx = await page.textContent(`${dlg} .rm-tuto`); assert.match(tx, /nouvel Outlook/); assert.match(tx, /fichier \.msg/);
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-ranger-mail'))).client, 'outlook');
            assert.match(await page.evaluate(() => [...document.querySelectorAll('.rm-dlg[open]')].at(-1).textContent), /le plan B marche/); await closeAll(page);
            // collé dans la porte d'entrée
            await page.evaluate(() => window.LCNDA_EXT.rangerMail.openStart()); await page.waitForSelector(`${dlg} [data-rm-paste]`);
            await page.fill(`${dlg} [data-rm-paste]`, PASTE_EN); await page.click(`${dlg} [data-rm-read]`);
            await page.waitForSelector(`${dlg} [name=rm_subject]`); assert.equal(await page.inputValue(`${dlg} [name=rm_subject]`), 'Old photos of the MAZAUD farm'); await closeAll(page);
        });
        await t('FAQ : comment ranger un mail, pourquoi pas de boîte mail, une question par messagerie', async () => {
            const src = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-more.js'), 'utf8');
            for (const qn of ['Comment ranger un mail reçu dans l’app ?', 'Pourquoi l’app n’a pas de boîte mail ?', 'Gmail', 'Outlook', 'Apple Mail', 'Thunderbird', 'téléphone']) assert.ok(src.includes(qn), qn);
            assert.ok(/\['Comment ranger un mail reçu dans l’app \?'/.test(src));
        });
        await page.context().close();

        /* ─── 1440 / 390, clair et sombre ─── */
        for (const [w, h, dark] of [[1440, 950, false], [390, 844, false], [390, 844, true], [1440, 950, true]]) {
            await t(`${w} px${dark ? ', sombre' : ', clair'} : la fenêtre, la porte d’entrée et le tuto tiennent dans l’écran`, async () => {
                const p = await newPage({ width: w, height: h, dark });
                for (const open of [() => openEml(p, EML), () => p.evaluate(() => window.LCNDA_EXT.rangerMail.openStart()), () => p.evaluate(() => window.LCNDA_EXT.rangerMail.openTuto())]) {
                    await open(); await p.waitForSelector(dlg); await sleep(150);
                    const f = await fits(p); assert.ok(f.right <= f.vw + 1 && f.sw <= f.cw + 1 && !f.over.length && f.page <= f.vw + 1, JSON.stringify(f));
                    if (dark) assert.notEqual(f.bg, 'rgb(255, 255, 255)', 'fond sombre');
                    await closeAll(p);
                }
                await p.context().close();
            });
        }

        /* ─── consultation ─── */
        await t('consultation : rien ne s’écrit, aucun bouton, le mail confidentiel n’est pas lu', async () => {
            const p = await newPage();
            const postp = (a, b) => p.evaluate(async ([x, y]) => { try { return await window.LCNDA_APP.api(x, {}, { method: 'POST', body: y }); } catch (e) { return { error: e.message }; } }, [a, b]);
            // un mail rangé (confidentiel) avant d'entrer en consultation
            await openEml(p, EML); await p.waitForSelector(`${dlg} [data-rm-match]`); await p.click(`${dlg} button[type=submit]`); await p.waitForFunction(() => !document.querySelector('.rm-dlg[open]'));
            for (let i = 0; i < 50 && !q('SELECT id FROM mails_recus').length; i++) await sleep(100);
            assert.equal(q('SELECT id FROM mails_recus').length, 1);
            assert.ok(!(await postp('kiosk_enter', { password: '1234' })).error);
            await p.goto(base); await p.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.rangerMail, null, { timeout: 20000 });
            const th = await p.evaluate(id => window.LCNDA_APP.api('rm_thread', { courrier_id: id }), ID.c1); assert.deepEqual(th.mails, [], 'le mail confidentiel n’est pas lu');
            const rc = await p.evaluate(() => window.LCNDA_APP.api('rm_courriers', { message_id: 'rep-1902@mairie-valombre.example' })); assert.equal(rc.already, null);
            assert.ok((await postp('rm_write', { op: 'undo', id: 1 })).error, 'écriture refusée');
            await p.evaluate(() => window.LCNDA_EXT.rangerMail.openStart()); await sleep(300); assert.equal(await p.$(dlg), null);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'courriers'; A.setModule('listes'); }); await sleep(1500);
            assert.equal(await p.$('[data-rm-reply], [data-rm-new-mail], [data-rm-thread]'), null);
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await sleep(1200); assert.equal(await p.$('[data-rm-paste-home]'), null);
            await p.evaluate(async () => { await fetch('api.php?action=kiosk_exit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf }, body: JSON.stringify({ password: '1234', csrf: window.LCNDA_APP.state.csrf }) }); });
            await p.context().close();
        });
        await t('aucune requête hors de l’app', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page, jamais de confirm() / alert() / prompt()', () => { assert.deepEqual(errors, []); assert.deepEqual(natives, []); });
    } finally { await browser.close(); srv.kill(); }
    finish();
})().catch(e => { console.error(e); failed++; finish(); });
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} ranger un mail reçu : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
