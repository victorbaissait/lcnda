/**
 * 🗣 Les textes dessinés par l'ordinateur, hors de la page : barre de menus, clic droit, « Partir sans enregistrer ? », choix d'un dossier…
 * La page les traduit avec ses propres dictionnaires (assets/js/app-mots-systeme.js) et les renvoie dans la langue de l'app ; ils sont gardés
 * dans la configuration pour le prochain lancement. En français, rien n'est renvoyé et rien ne change.
 * Chaque texte est écrit une fois ici, puis demandé par mot('…') dans electron/*.js : l'essai tests/test-menus-langue.js compare les deux.
 * « contexte|texte » : un mot qui a plusieurs sens en français (menu|Réduire = mettre la fenêtre de côté) ; seul le texte s'affiche.
 */
const MOTS = [
  // barre de menus
  'Fichier', 'Édition', 'menu|Affichage', 'menu|Aller', 'Fiche', 'Fenêtre', 'Aide',
  'À propos de LCNDA', 'Rechercher une mise à jour…', 'Réglages…', 'Masquer LCNDA', 'Masquer les autres', 'Tout afficher', 'Quitter LCNDA',
  'Nouvelle fenêtre', 'Nouvelle personne…', 'Importer un arbre', 'Fusionner un arbre', 'Exporter en GEDCOM', 'Recherche rapide…', 'Chercher dans l’écran…', 'Calculette…', 'Sauvegarder maintenant', 'Imprimer…', 'Réglages (Apparence)',
  'Ouvrir le dossier des données', 'Ouvrir le dossier des médias', 'Afficher le journal technique (PHP)', 'Notifications des rappels', 'Fermer la fenêtre', 'Quitter',
  'menu|Annuler', 'Rétablir', 'Couper', 'Copier', 'Coller', 'Tout sélectionner', 'Annuler la dernière modification d’une fiche…',
  'Diviser l’écran en deux', 'Écran divisé : côte à côte / haut et bas', 'Passer à l’autre moitié de l’écran', 'Recharger', 'Forcer le rechargement', 'Taille réelle', 'Zoom avant', 'Zoom arrière', 'Plein écran',
  'Écran précédent', 'Écran suivant', 'De cujus (personne de départ)',
  'Modifier la fiche', 'Ajouter aux signets / retirer', 'Copier la référence', 'Ajouter un événement…', 'Ajouter un média…', 'Ajouter une source…', 'Créer un rappel…',
  'menu|Réduire', 'menu|Agrandir', 'Tout ramener au premier plan',
  'Raccourcis clavier', 'Personnaliser les raccourcis…', '📜 Crédits et licences', '🐞 Signaler un problème…',
  // clic droit sur un widget posé sur le bureau
  'Toujours au-dessus', '📌 Toujours au-dessus', 'Remettre à jour', 'Ouvrir LCNDA', 'Retirer ce widget du bureau', '↻ Actualiser', 'Taille', 'Petite', 'medium|Moyenne', 'Grande', '↗ Ouvrir dans l’app', '✕ Retirer du bureau',
  // clic droit sur un mot souligné (electron/spellcheck.js)
  'Aucune suggestion', 'Ajouter « {word} » au dictionnaire',
  // petites fenêtres du système
  'Choisir un dossier', 'Choisir', 'Importer un dossier (avec ses sous-dossiers)', 'Importer ce dossier', 'Enregistrer en PDF/A (archivage)', 'Enregistrer en PDF accessible', 'Enregistrer',
  'Importer une généalogie', 'Importer', 'Tous les fichiers',
  'Partir sans enregistrer ?', 'Ce que tu as tapé dans cette page n’est pas encore enregistré.', 'Rester', 'Partir sans enregistrer',
  // rappels
  'Rappel', '{n} rappels à faire',
  // autres fenêtres
  'Recherche',
];
let traduits = {};
/** Le texte dans la langue de l'app (le français tant que la page n'a rien envoyé) ; valeurs : {n: 3} remplace « {n} » */
function mot(cle, valeurs) {
  const t = Object.prototype.hasOwnProperty.call(traduits, cle) ? traduits[cle] : String(cle).replace(/^[a-z]+\|/, '');
  return valeurs ? t.replace(/\{([a-z]+)\}/g, (m, k) => (k in valeurs ? String(valeurs[k]) : m)) : t;
}
/** Ne garde que les textes connus, courts et sans retour à la ligne ; rend ce qui a été gardé */
function regle(recus) {
  const propre = {};
  if (recus && typeof recus === 'object') {
    for (const cle of MOTS) {
      const v = Object.prototype.hasOwnProperty.call(recus, cle) ? recus[cle] : null;
      if (typeof v === 'string' && v.trim() && v.length <= 160 && !/[\u0000-\u001f]/.test(v)) propre[cle] = v;
    }
  }
  traduits = propre;
  return propre;
}

/* ── Avant que la page n'existe (écran de démarrage, boîte d'erreur du lancement) : ses dictionnaires ne sont pas encore là. En français,
 *    sinon en anglais, avec le détail français dessous pour qui aidera. ── */
let francais = true;
/** La langue de l'app gardée au lancement d'avant, à défaut celle de l'ordinateur */
function langueDepart(code) { francais = !code || /^fr/i.test(code); }
const ANGLAIS = {
  'Démarrage en cours…': 'Starting…',
  'Premier lancement : l’ordinateur vérifie les fichiers de l’application (antivirus, macOS). Cela peut prendre une minute…': 'First launch: the computer is checking the app’s files (antivirus, macOS). This can take a minute…',
  'Préparation de la base de données… Après une mise à jour de l’application, une copie de sécurité est faite d’abord : cela peut prendre une minute. Ne ferme pas l’application.': 'Preparing the database… After an update of the app, a backup is made first: this can take a minute. Don’t close the app.',
  'La base de données met du temps à s’ouvrir : une mise à jour est en cours, ou elle est occupée par un autre programme (synchronisation OneDrive, Dropbox, iCloud…). Ne ferme pas l’application.': 'The database is taking a while to open: an update is under way, or another program is using it (OneDrive, Dropbox, iCloud…). Don’t close the app.',
  'Quitter': 'Quit', 'Afficher le journal': 'Show the log', 'Journal technique : ': 'Technical log: ',
  'Installer le composant Microsoft': 'Install the Microsoft component', 'Ouvrir le dossier des données': 'Open the data folder',
};
function depart(texte) { return francais ? texte : ANGLAIS[texte] || texte; }
const PANNES = {
  'PHP est introuvable': ['A file of the app is missing', 'A program that comes with the app can’t be found: the antivirus may have quarantined it.\n\nRestore it from the antivirus quarantine, or reinstall the app, then open it again.'],
  'Démarrage trop lent': ['The app is taking too long to start', 'On first launch, the antivirus or macOS often checks the app’s files: wait a minute, then open the app again.\n\nIf it happens again, add the app’s folder to the antivirus exclusions, or restart the computer.'],
  'composant Microsoft': ['A Microsoft component is missing or too old', 'The app needs the Microsoft Visual C++ Redistributable 2015-2022 (x64).\n\nInstall it with the button below (or from https://aka.ms/vs/17/release/vc_redist.x64.exe), then open the app again.'],
  'PHP incomplet': ['A part of the app doesn’t work here', 'Reinstall the app, then open it again.'],
  'PHP ne démarre pas': ['A part of the app doesn’t start', 'The antivirus or the computer may be blocking it.\n\nAllow the app in the antivirus, or reinstall it, then open it again.'],
  'Le serveur de l’application s’est arrêté': ['A part of the app has stopped', 'Open the app again.'],
  'Dossier des données inutilisable': ['The data folder can’t be used', 'Check that its disk is plugged in, that it isn’t full, and that you’re allowed to write in this folder.'],
  'Démarrage impossible': ['The app can’t start', 'Open it again. If it happens again, send the technical log.'],
  'La base de données n’a pas pu être ouverte': ['The database couldn’t be opened', 'Another program may be using it (another copy of the app, OneDrive, Dropbox, iCloud…), the disk may be full or unplugged, or the file may be damaged.\n\nYour backups are in the “backups” folder of the data.'],
  'L’interface ne s’affiche pas': ['The app’s page didn’t load', 'Open the app again.'],
};
/** Une panne du lancement : {titre, detail} à montrer ; cle : un autre conseil que celui du titre */
function panne(titre, detail, cle = titre) {
  const p = francais ? null : PANNES[cle] || PANNES[titre] || PANNES['Démarrage impossible'];
  return p ? { titre: p[0], detail: `${p[1]}\n\n—————\n${titre} : ${detail}` } : { titre, detail };
}
module.exports = { MOTS, mot, regle, langueDepart, depart, panne, PANNES, ANGLAIS };
