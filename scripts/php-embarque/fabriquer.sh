#!/usr/bin/env bash
# Fabrique le PHP livré avec l'app (macOS, Linux) d'après recette.json :
#   bash scripts/php-embarque/fabriquer.sh <linux-x64|linux-arm64|darwin-arm64|darwin-x64> <dossier de sortie>
# → php-<version>-<système>.tar.gz (le programme « php » et LICENCES/, les licences de tout ce qu'il contient) et son empreinte .sha256.
# Linux : à lancer dans Alpine (voir .github/workflows/php-embarque.yml), pour un programme qui marche sur toutes les distributions.
set -euo pipefail
cle="${1:?système attendu, ex. linux-x64}"
sortie="${2:?dossier de sortie attendu}"
ici=$(cd "$(dirname "$0")" && pwd)
recette="$ici/recette.json"
mkdir -p "$sortie"; sortie=$(cd "$sortie" && pwd)

case "$cle" in
  linux-x64)    s=linux-x86_64 ;;
  linux-arm64)  s=linux-aarch64 ;;
  darwin-arm64) s=macos-aarch64 ;;
  darwin-x64)   s=macos-x86_64 ;;
  *) echo "Système inconnu : $cle"; exit 2 ;;
esac
empreinte() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }

PHP=$(jq -r .php "$recette")
EXT=$(jq -r '.extensions | join(",")' "$recette")
url=$(jq -r .outil.url "$recette"); url="${url/\%s/$s}"
attendu=$(jq -r --arg s "$s" '.outil.sha256[$s]' "$recette")

travail=$(mktemp -d); cd "$travail"
echo "== L'outil : $url"
curl -fsSL --retry 4 -o spc.tar.gz "$url"
obtenu=$(empreinte spc.tar.gz)
if [ "$obtenu" != "$attendu" ]; then
  echo "::error::L'outil de fabrication de PHP a changé (attendu $attendu, obtenu $obtenu) : le relire, puis mettre à jour recette.json"; exit 1
fi
tar -xzf spc.tar.gz; chmod +x spc

echo "== Préparation de la machine"
./spc doctor --auto-fix --no-interaction --no-motd

echo "== Sources de PHP $PHP"
./spc download --with-php="${PHP%.*}" --custom-url="php-src:https://www.php.net/distributions/php-$PHP.tar.xz" \
  --for-extensions="$EXT" --prefer-pre-built --retry=4 --no-interaction --no-motd
# l'empreinte publiée par php.net pour cette version
publie=$(curl -fsSL --retry 4 "https://www.php.net/releases/index.php?json&version=$PHP" | jq -r --arg f "php-$PHP.tar.xz" '.source[] | select(.filename == $f) | .sha256')
recu=$(empreinte "downloads/php-$PHP.tar.xz")
if [ -z "$publie" ] || [ "$recu" != "$publie" ]; then echo "::error::Source de PHP $PHP : empreinte différente de celle de php.net ($recu / $publie)"; exit 1; fi
echo "  ✓ source de PHP $PHP : $recu"

echo "== Compilation"
./spc build "$EXT" --build-cli --with-suggested-libs --no-interaction --no-motd

echo "== Licences"
libs=$(jq -r 'join(",")' buildroot/build-libraries.json 2>/dev/null || true)
./spc dump-license --for-extensions="$EXT" ${libs:+--for-libs="$libs"} --dump-dir="$travail/LICENCES" --no-interaction --no-motd

mkdir -p paquet
cp buildroot/bin/php paquet/php; chmod 755 paquet/php
cp -R LICENCES paquet/LICENCES
[ "$(find paquet/LICENCES -type f | wc -l)" -ge 20 ] || { echo "::error::Il manque des licences"; exit 1; }
printf 'PHP %s, fabriqué avec %s %s (%s)\nExtensions : %s\n' "$PHP" "$(jq -r .outil.nom "$recette")" "$(jq -r .outil.version "$recette")" "$cle" "$EXT" > paquet/LICENCES/LISEZ-MOI.txt

if [ "${cle%%-*}" = darwin ]; then
  mini=$(otool -l paquet/php | awk '/LC_BUILD_VERSION/{b=1} b&&/minos/{print $2; exit}')
  maxi=$(jq -r .macos_au_plus "$recette")
  echo "  macOS demandé : $mini (au plus $maxi)"
  if [ "$(printf '%s\n%s\n' "$mini" "$maxi" | sort -t. -k1,1n -k2,2n | tail -1)" != "$maxi" ]; then echo "::error::Ce PHP demande macOS $mini"; exit 1; fi
  autres=$(otool -L paquet/php | tail -n +2 | awk '{print $1}' | grep -v '^/usr/lib/\|^/System/Library/' || true)
  if [ -n "$autres" ]; then echo "::error::Ce PHP dépend d'autres fichiers : $autres"; exit 1; fi
fi

echo "== Contrôle"
paquet/php -n "$ici/verifier.php" --recette

archive="php-$PHP-$cle.tar.gz"
tar -czf "$sortie/$archive" -C paquet php LICENCES
(cd "$sortie" && printf '%s  %s\n' "$(empreinte "$archive")" "$archive" > "$archive.sha256" && cat "$archive.sha256" && ls -l "$archive")
