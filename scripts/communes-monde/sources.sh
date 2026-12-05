#!/usr/bin/env bash
# 🏘 Communes du monde : télécharge les sources d'UN pays dans <dossier>/<CC>/ (rien d'autre n'est écrit).
#   bash scripts/communes-monde/sources.sh <CC> <dossier>
# Le pays est décrit dans scripts/communes-monde/pays.json :
#   - src = osm : extrait OpenStreetMap de Geofabrik (https://download.geofabrik.de/<chemin>-latest.osm.pbf, ODbL 1.0,
#     © les contributeurs d'OpenStreetMap), puis osmium-tool : seulement les relations boundary=administrative des niveaux voulus,
#     assemblées en polygones (osmium export) → osm.geojsonseq ; osm-meta.json garde l'adresse et la date de l'extrait.
#     Un pays en plusieurs extraits (geofabrik = us-states : les 50 États et Washington DC) : réunis dans osm.geojsonseq.
#   - src = officiel (Royaume-Uni, Irlande, Slovaquie, Slovénie) : licence pas encore lue → rien n'est téléchargé (sortie 5).
#   - src = gb : geoBoundaries gbOpen (https://www.geoboundaries.org, dépôt github.com/wmgeolab/geoBoundaries), le fichier déjà
#     simplifié et ses métadonnées (licence, source, année) → gb.geojson + gb-meta.json. Le contrôle de la licence est fait par build.js.
# Requêtes polies : une à la fois, User-Agent descriptif, reprise (curl --retry). Aucune donnée personnelle n'est envoyée.
# Outils : curl, jq, osmium (paquet osmium-tool) pour src = osm.
set -euo pipefail
CC="${1:?code du pays (DE, IT…)}"; OUT="${2:?dossier des sources}"
HERE="$(cd "$(dirname "$0")" && pwd)"
CONF="$(jq -c --arg c "$CC" '.countries[] | select(.c == $c)' "$HERE/pays.json")"
[ -n "$CONF" ] || { echo "pays inconnu dans pays.json : $CC" >&2; exit 2; }
UA='LCNDA-communes-monde/1.0 (+https://github.com/victorbaissait/lcnda)'
DIR="$OUT/$CC"; mkdir -p "$DIR"
get() { curl -fL --retry 4 --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "$1"; }
# un extrait OpenStreetMap (ODbL) : Geofabrik d'abord ; s'il refuse la connexion (vu depuis les machines GitHub en déc. 2026),
# le miroir des extraits d'OpenStreetMap France (mêmes données OSM, ODbL ; chemins avec « _ » au lieu de « - »)
getosm() {
  curl -fL --retry 4 --retry-all-errors --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "https://download.geofabrik.de/$1-latest.osm.pbf" && return 0
  echo "Geofabrik injoignable pour $1 : miroir OpenStreetMap France" >&2
  curl -fL --retry 4 --retry-all-errors --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "https://download.openstreetmap.fr/extracts/${1//-/_}-latest.osm.pbf"
}
SRC="$(jq -r .src <<<"$CONF")"
if [ "$SRC" = gb ]; then
  P="$(jq -r .gb <<<"$CONF")"; ISO3="${P%/*}"; ADM="${P#*/}"
  B="https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/$ISO3/$ADM"
  get "$B/geoBoundaries-$ISO3-$ADM-metaData.json" "$DIR/gb-meta.json"
  get "$B/geoBoundaries-$ISO3-${ADM}_simplified.geojson" "$DIR/gb.geojson"
  jq -e '.features | length > 0' "$DIR/gb.geojson" >/dev/null
  echo "$CC : geoBoundaries $ISO3 $ADM ($(jq -r .boundaryLicense "$DIR/gb-meta.json"))"
elif [ "$SRC" = osm ]; then
  G="$(jq -r .geofabrik <<<"$CONF")"; LV="$(jq -r '.levels | map(tostring) | join(",")' <<<"$CONF")"
  # un pays en un extrait, ou en plusieurs (États-Unis : un extrait par État, réunis ici ; build.js redécoupe par État)
  if [ "$G" = us-states ]; then
    PARTS="alabama alaska arizona arkansas california colorado connecticut delaware district-of-columbia florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada new-hampshire new-jersey new-mexico new-york north-carolina north-dakota ohio oklahoma oregon pennsylvania rhode-island south-carolina south-dakota tennessee texas utah vermont virginia washington west-virginia wisconsin wyoming"
    PARTS="$(for s in $PARTS; do echo "north-america/us/$s"; done)"; URL="https://download.geofabrik.de/north-america/us.html"
  else PARTS="$G"; URL="https://download.geofabrik.de/$G-latest.osm.pbf"; fi
  : > "$DIR/osm.geojsonseq"; DATE=""
  for P in $PARTS; do
    PBF="$DIR/extrait.osm.pbf"
    getosm "$P" "$PBF"
    # les limites administratives (relations et leurs chemins), puis seulement les niveaux voulus (deux filtres : « et »)
    osmium tags-filter --overwrite "$PBF" r/boundary=administrative -o "$DIR/adm.osm.pbf"
    osmium tags-filter --overwrite "$DIR/adm.osm.pbf" "r/admin_level=$LV" -o "$DIR/niv.osm.pbf"
    osmium export --overwrite "$DIR/niv.osm.pbf" -f geojsonseq --geometry-types=polygon -a type,id -o "$DIR/part.geojsonseq"
    cat "$DIR/part.geojsonseq" >> "$DIR/osm.geojsonseq" # une limite sur deux extraits : gardée une fois (build.js, par son numéro)
    [ -n "$DATE" ] || DATE="$(osmium fileinfo -g header.option.osmosis_replication_timestamp "$PBF" 2>/dev/null || true)"
    rm -f "$PBF" "$DIR/adm.osm.pbf" "$DIR/niv.osm.pbf" "$DIR/part.geojsonseq"
  done
  jq -n --arg url "$URL" --arg date "${DATE:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}" '{source: "OpenStreetMap (extrait Geofabrik)", url: $url, date: $date, licence: "ODbL 1.0"}' > "$DIR/osm-meta.json"
  echo "$CC : OpenStreetMap ($G, niveaux $LV) : $(wc -l < "$DIR/osm.geojsonseq") polygones"
elif [ "$SRC" = officiel ]; then
  # 🇬🇧 🇮🇪 🇸🇰 🇸🇮 sources officielles prévues (pays.json : plan), mais la licence n'a pas encore été lue : rien n'est téléchargé
  echo "$CC : mis de côté, licence $(jq -r '.licenceStatus // "à vérifier"' <<<"$CONF") ($(jq -r .plan <<<"$CONF"))" >&2; exit 5
else
  echo "source inconnue : $SRC" >&2; exit 2
fi
