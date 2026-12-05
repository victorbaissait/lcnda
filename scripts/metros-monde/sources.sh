#!/usr/bin/env bash
# 🚇 Métros, trams et gares du monde : prépare les sources OpenStreetMap d'UNE ville ou d'UN pays dans <dossier>/<id>/ (rien d'autre n'est écrit).
#   bash scripts/metros-monde/sources.sh ville <p> <dossier>     (ex. ville paris /tmp/src)
#   bash scripts/metros-monde/sources.sh pays <CC> <dossier>     (ex. pays FR /tmp/src)
# Le catalogue : scripts/metros-monde/villes.json (centre et rayon de la ville, chemin de l'extrait Geofabrik).
#  - Extrait OpenStreetMap de Geofabrik (https://download.geofabrik.de/<chemin>-latest.osm.pbf ; ODbL 1.0, « © les contributeurs
#    d'OpenStreetMap »). Gardé dans <dossier>/_extraits/ tant que le même chemin sert (plusieurs villes d'une même région).
#  - osmium-tool : la ville est découpée (cercle → carré autour du centre), puis seulement ce qui sert (tags-filter, avec les objets
#    référencés : les arrêts et les voies des lignes) ; les nœuds sont posés sur les chemins (add-locations-to-ways) ; le tout en
#    OPL (texte, une ligne par objet) → osm.opl, lu par build.js. osm-meta.json garde l'adresse et la date de l'extrait.
#  Ville : station=subway, railway=station|halt|tram_stop|subway_entrance, les lignes route=subway|light_rail|tram|trolleybus|
#          funicular|monorail (et leurs route_master), les anciennes voies de tram (disused:/abandoned:/razed:/historic:railway=tram).
#  Pays  : les gares et haltes (railway=station|halt, et les anciennes : disused:/abandoned:/razed:railway=station|halt,
#          historic=railway_station), les anciennes voies de tram.
# Essai sans réseau : LCNDA_METROS_LOCAL=<fichier .osm ou .osm.pbf> remplace le téléchargement (tests/test-metros.js).
# Requêtes polies : une à la fois, User-Agent descriptif, reprise (curl --retry). Aucune donnée personnelle n'est envoyée.
set -euo pipefail
KIND="${1:?ville ou pays}"; ID="${2:?la ville (p) ou le pays (CC)}"; OUT="${3:?dossier des sources}"
HERE="$(cd "$(dirname "$0")" && pwd)"
CAT="${LCNDA_METROS_CATALOGUE:-$HERE/villes.json}"
UA='LCNDA-metros-monde/1.0 (+https://github.com/victorbaissait/lcnda)'
get() { curl -fL --retry 4 --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "$1"; }
# un extrait OpenStreetMap (ODbL) : Geofabrik d'abord ; s'il refuse la connexion (vu depuis les machines GitHub en déc. 2026),
# le miroir des extraits d'OpenStreetMap France (mêmes données OSM, ODbL ; chemins avec « _ » au lieu de « - »)
getosm() {
  curl -fL --retry 4 --retry-all-errors --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "https://download.geofabrik.de/$1-latest.osm.pbf" && return 0
  echo "Geofabrik injoignable pour $1 : miroir OpenStreetMap France" >&2
  curl -fL --retry 4 --retry-all-errors --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "https://download.openstreetmap.fr/extracts/${1//-/_}-latest.osm.pbf"
}
case "$KIND" in
  ville) CONF="$(jq -c --arg p "$ID" '.villes[] | select(.p == $p)' "$CAT")";;
  pays) CONF="$(jq -c --arg c "$ID" '.pays[] | select(.c == $c)' "$CAT")";;
  *) echo "ville ou pays, pas : $KIND" >&2; exit 2;;
esac
[ -n "$CONF" ] || { echo "inconnu dans le catalogue : $KIND $ID" >&2; exit 2; }
G="$(jq -r .geofabrik <<<"$CONF")"
DIR="$OUT/$KIND-$ID"; mkdir -p "$DIR" "$OUT/_extraits"
URL="https://download.geofabrik.de/$G-latest.osm.pbf"
if [ -n "${LCNDA_METROS_LOCAL:-}" ]; then PBF="$LCNDA_METROS_LOCAL"; URL="(essai : $(basename "$PBF"))";
else
  PBF="$OUT/_extraits/$(echo "$G" | tr '/' '_').osm.pbf"
  [ -s "$PBF" ] || getosm "$G" "$PBF"
fi
DATE="$(osmium fileinfo -g header.option.osmosis_replication_timestamp "$PBF" 2>/dev/null || true)"
EXT=(--overwrite)
if [ "$KIND" = ville ]; then
  # le carré autour du centre (r km), en degrés : 1° de latitude ≈ 111 km
  BOX="$(jq -r '. as $v | ($v.r / 111.0) as $dl | ($v.r / (111.0 * ((($v.lat | fabs) * 3.14159265 / 180) | cos))) as $dw | "\($v.lon - $dw),\($v.lat - $dl),\($v.lon + $dw),\($v.lat + $dl)"' <<<"$CONF")"
  osmium extract "${EXT[@]}" -s smart -b "$BOX" "$PBF" -o "$DIR/zone.osm.pbf"
  SRC="$DIR/zone.osm.pbf"
  FILTERS=(nwr/railway=station,halt,tram_stop,subway_entrance nwr/station=subway,light_rail,monorail,funicular
    nwr/disused:railway=station,halt,tram_stop nwr/abandoned:railway=station,halt,tram_stop nwr/historic=railway_station
    r/route=subway,light_rail,tram,trolleybus,funicular,monorail r/route_master=subway,light_rail,tram,trolleybus,funicular,monorail
    w/disused:railway=tram w/abandoned:railway=tram w/razed:railway=tram w/historic:railway=tram)
else
  SRC="$PBF"
  FILTERS=(nwr/railway=station,halt nwr/disused:railway=station,halt nwr/abandoned:railway=station,halt nwr/razed:railway=station,halt
    nwr/historic=railway_station w/disused:railway=tram w/abandoned:railway=tram w/razed:railway=tram w/historic:railway=tram)
fi
osmium tags-filter "${EXT[@]}" "$SRC" "${FILTERS[@]}" -o "$DIR/filtre.osm.pbf"
osmium add-locations-to-ways "${EXT[@]}" "$DIR/filtre.osm.pbf" -o "$DIR/lieux.osm.pbf"
osmium cat "${EXT[@]}" "$DIR/lieux.osm.pbf" -f opl,add_metadata=false,locations_on_ways=true -o "$DIR/osm.opl"
rm -f "$DIR/zone.osm.pbf" "$DIR/filtre.osm.pbf" "$DIR/lieux.osm.pbf"
jq -n --arg url "$URL" --arg date "${DATE:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}" '{source: "OpenStreetMap (extrait Geofabrik)", url: $url, date: $date, licence: "ODbL 1.0"}' > "$DIR/osm-meta.json"
echo "$KIND $ID : OpenStreetMap ($G) : $(wc -l < "$DIR/osm.opl") objets"
