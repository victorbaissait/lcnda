msgreader 1.29.0 (@kenjiuno/msgreader, HiraokaHyperTools / kenjiuno, https://github.com/HiraokaHyperTools/msgreader)
Licence Apache-2.0 : fichier LICENSE ci-joint, lu dans le paquet npm @kenjiuno/msgreader-1.29.0 (champ « license » : Apache-2.0).

Ce qu'il fait ici : lire un courriel d'Outlook (.msg) déposé dans « 📧 Ranger un mail reçu » (assets/js/app-ranger-mail.js) :
expéditeur, destinataires, date, objet, texte et pièces jointes. Rien n'est envoyé : le fichier est lu sur l'ordinateur.
Chargé seulement quand on dépose un .msg (jamais au démarrage de l'app).

Fabrication de msgreader.min.js (un seul fichier, sans dépendance) :
  npm pack @kenjiuno/msgreader@1.29.0, puis esbuild 0.24 (--bundle --minify --format=iife --platform=browser) sur
  lib/index.js, qui pose window.MsgReader. Le code de msgreader n'est pas modifié.
  Sa dépendance iconv-lite (MIT) n'est PAS incluse : elle est remplacée par une petite cale de 5 lignes qui décode avec
  TextDecoder (déjà dans le navigateur) — utf-16le, utf-8, windows-125x, iso-8859-x. La dépendance @kenjiuno/decompressrtf
  n'est pas utilisée par ce code (corps RTF seuls non lus : l'app prend le texte simple ou le HTML du mail).
