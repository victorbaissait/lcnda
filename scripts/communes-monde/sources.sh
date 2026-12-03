#!/usr/bin/env bash
# 🏘 Communes du monde : télécharge les sources d'UN pays dans <dossier>/<CC>/ (rien d'autre n'est écrit).
#   bash scripts/communes-monde/sources.sh <CC> <dossier>
# Le pays est décrit dans scripts/communes-monde/pays.json :
#   - src = osm : extrait OpenStreetMap de Geofabrik (https://download.geofabrik.de/<chemin>-latest.osm.pbf, ODbL 1.0,
#     © les contributeurs d'OpenStreetMap), puis osmium-tool : seulement les relations boundary=administrative des niveaux voulus,
#     assemblées en polygones (osmium export) → osm.geojsonseq ; osm-meta.json garde l'adresse et la date de l'extrait.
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
  URL="https://download.geofabrik.de/$G-latest.osm.pbf"
  PBF="$DIR/extrait.osm.pbf"
  [ -s "$PBF" ] || get "$URL" "$PBF"
  # les limites administratives (relations et leurs chemins), puis seulement les niveaux voulus (deux filtres : « et »)
  osmium tags-filter --overwrite "$PBF" r/boundary=administrative -o "$DIR/adm.osm.pbf"
  osmium tags-filter --overwrite "$DIR/adm.osm.pbf" "r/admin_level=$LV" -o "$DIR/niv.osm.pbf"
  osmium export --overwrite "$DIR/niv.osm.pbf" -f geojsonseq --geometry-types=polygon -a type,id -o "$DIR/osm.geojsonseq"
  DATE="$(osmium fileinfo -g header.option.osmosis_replication_timestamp "$PBF" 2>/dev/null || true)"
  jq -n --arg url "$URL" --arg date "${DATE:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}" '{source: "OpenStreetMap (extrait Geofabrik)", url: $url, date: $date, licence: "ODbL 1.0"}' > "$DIR/osm-meta.json"
  rm -f "$PBF" "$DIR/adm.osm.pbf" "$DIR/niv.osm.pbf"
  echo "$CC : OpenStreetMap ($G, niveaux $LV) : $(wc -l < "$DIR/osm.geojsonseq") polygones"
else
  echo "source inconnue : $SRC" >&2; exit 2
fi
