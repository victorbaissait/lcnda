exifr 7.1.3 (Mike Kovařík, Mutiny.cz, https://github.com/MikeKovarik/exifr)
Licence MIT : fichier LICENSE ci-joint, lu dans le paquet npm exifr-7.1.3 (champ « license » : MIT).

Ce qu'il fait ici : lire toutes les informations cachées d'une image pour « ℹ️ Infos du fichier » (assets/js/app-infos-fichier-lire.js,
assets/js/app-infos-fichier.js) : EXIF (IFD0, EXIF, interop, IFD1 et sa vignette, MakerNote), GPS, IPTC, XMP (tous les espaces de noms),
profil de couleur ICC, JFIF, en-tête et textes PNG, dans les JPEG, PNG, TIFF (et les RAW faits sur TIFF), HEIC et AVIF.
WebP et GIF, qu'exifr ne lit pas, sont découpés par app-infos-fichier-lire.js, qui passe ensuite leur EXIF, XMP et ICC à exifr.
Rien n'est envoyé : le fichier est lu sur l'ordinateur. exifr ne reçoit que des octets, jamais une adresse (il irait la télécharger).
Chargé seulement quand on ouvre le volet ou « 🔎 Tout voir » (jamais au démarrage de l'app).

exifr.full.umd.js : le fichier dist/full.umd.js du paquet npm (npm pack exifr@7.1.3), copié tel quel, sans modification.
