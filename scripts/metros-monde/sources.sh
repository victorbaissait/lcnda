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
#          funicular|monorail|train (et leurs route_master ; train : build.js ne garde que les trains de banlieue — RER, Transilien,
#          S-Bahn… —, coupés au carré de la ville), les lignes et stations futures (construction:/proposed:route, construction:/
#          proposed:railway=station…, railway=construction|proposed : stations ET voies, dont build.js fait les lignes futures qui
#          n'ont pas de relation ; construction:/proposed:railway=subway|light_rail|tram|monorail|rail), les anciennes voies de tram (disused:/abandoned:/razed:/historic:railway=tram).
#  Pays  : les gares et haltes (railway=station|halt, et les anciennes : disused:/abandoned:/razed:railway=station|halt,
#          historic=railway_station), les anciennes voies de tram.
#   bash scripts/metros-monde/sources.sh extrait <chemin geofabrik> <dossier>        (télécharge l'extrait dans <dossier>/_extraits)
#   bash scripts/metros-monde/sources.sh decoupe <chemin geofabrik> <dossier> <p>…   (plusieurs villes d'un même extrait, en UNE lecture :
#     tags-filter une fois sur tout l'extrait, puis osmium extract -c avec le carré de chaque ville → <dossier>/ville-<p>/zone.osm.pbf ;
#     ensuite « sources.sh ville <p> » reprend ce découpage au lieu de relire l'extrait ; plan.js et lot.sh, l'atelier en lots)
# Essai sans réseau : LCNDA_METROS_LOCAL=<fichier .osm ou .osm.pbf> remplace le téléchargement (tests/test-metros.js).
# Requêtes polies : une à la fois, User-Agent descriptif, reprise (curl --retry). Aucune donnée personnelle n'est envoyée.
set -euo pipefail
KIND="${1:?ville, pays, extrait ou decoupe}"; ID="${2:?la ville (p), le pays (CC) ou le chemin d’extrait}"; OUT="${3:?dossier des sources}"
HERE="$(cd "$(dirname "$0")" && pwd)"
CAT="${LCNDA_METROS_CATALOGUE:-$HERE/villes.json}"
UA='LCNDA-metros-monde/1.0 (+https://github.com/victorbaissait/lcnda)'
get() { curl -fL --retry 4 --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "$1"; }
# un extrait OpenStreetMap (ODbL) : Geofabrik d'abord ; s'il refuse la connexion (vu depuis les machines GitHub en déc. 2026),
# le miroir de Geofabrik au GWDG, puis celui des extraits d'OpenStreetMap France (mêmes données OSM, ODbL ; chemins avec « _ » au lieu de « - »)
getosm() {
  curl -fL --retry 4 --retry-all-errors --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "https://download.geofabrik.de/$1-latest.osm.pbf" && return 0
  # 1er miroir : la copie complète de download.geofabrik.de tenue par le GWDG (centre de calcul de Göttingen), mêmes fichiers
  echo "Geofabrik injoignable pour $1 : miroir du GWDG" >&2
  curl -fL --retry 3 --retry-all-errors --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "https://ftp5.gwdg.de/pub/misc/openstreetmap/download.geofabrik.de/$1-latest.osm.pbf" && { echo "extrait pris sur le miroir du GWDG : $1" >&2; return 0; }
  echo "miroir du GWDG sans $1 : miroir OpenStreetMap France" >&2
  local m="$1" b="${1##*/}" d="${1%/*}"
  # le miroir n'a pas le dernier niveau répété de Geofabrik (europe/ukraine/ukraine → europe/ukraine)
  if [ "${d##*/}" = "$b" ]; then m="$d"; fi
  curl -fL --retry 4 --retry-all-errors --retry-delay 20 --connect-timeout 30 -A "$UA" -o "$2" "https://download.openstreetmap.fr/extracts/${m//-/_}-latest.osm.pbf" && return 0
  # dernier essai sur Geofabrik, plus tard (refus passagers depuis les machines GitHub)
  echo "miroir introuvable pour $1 : Geofabrik encore une fois dans 3 min" >&2; sleep 180
  curl -fL --retry 6 --retry-all-errors --retry-delay 60 --connect-timeout 30 -A "$UA" -o "$2" "https://download.geofabrik.de/$1-latest.osm.pbf"
}
pbfname() { echo "$OUT/_extraits/$(echo "$1" | tr '/' '_').osm.pbf"; }
osmdate() { osmium fileinfo -g header.option.osmosis_replication_timestamp "$1" 2>/dev/null || true; }
# shellcheck disable=SC2054 # (des virgules dans les filtres d’osmium, pas des séparateurs)
VILLE_FILTERS=(nwr/railway=station,halt,tram_stop,subway_entrance nwr/station=subway,light_rail,monorail,funicular
  nwr/disused:railway=station,halt,tram_stop nwr/abandoned:railway=station,halt,tram_stop nwr/historic=railway_station
  r/route=subway,light_rail,tram,trolleybus,funicular,monorail,train r/route_master=subway,light_rail,tram,trolleybus,funicular,monorail,train
  r/construction:route=subway,light_rail,tram,monorail,train r/proposed:route=subway,light_rail,tram,monorail,train
  nwr/construction:railway=station,halt,tram_stop nwr/proposed:railway=station,halt,tram_stop nwr/railway=construction,proposed
  w/construction:railway=subway,light_rail,tram,monorail,rail w/proposed:railway=subway,light_rail,tram,monorail,rail
  w/disused:railway=tram w/abandoned:railway=tram w/razed:railway=tram w/historic:railway=tram)
# le carré autour du centre (r km), en degrés : 1° de latitude ≈ 111 km
BOXJQ='. as $v | ($v.r / 111.0) as $dl | ($v.r / (111.0 * ((($v.lat | fabs) * 3.14159265 / 180) | cos))) as $dw'
if [ "$KIND" = extrait ] || [ "$KIND" = decoupe ]; then
  G="$ID"; GRE='^[a-z0-9-]+(/[a-z0-9-]+)*$'; [[ "$G" =~ $GRE ]] || { echo "chemin d'extrait refusé : $G" >&2; exit 2; }
  mkdir -p "$OUT/_extraits"
  if [ -n "${LCNDA_METROS_LOCAL:-}" ]; then PBF="$LCNDA_METROS_LOCAL"; else PBF="$(pbfname "$G")"; [ -s "$PBF" ] || getosm "$G" "$PBF"; fi
  if [ "$KIND" = extrait ]; then echo "$PBF"; exit 0; fi
  shift 3; [ "$#" -gt 0 ] || { echo "aucune ville à découper" >&2; exit 2; }
  DATE="$(osmdate "$PBF")"; FILT="$OUT/_extraits/$(echo "$G" | tr '/' '_').filtre.osm.pbf"
  osmium tags-filter --overwrite "$PBF" "${VILLE_FILTERS[@]}" -o "$FILT"
  CONFJ="$OUT/_extraits/decoupe.json"; EXTS='[]'
  for P in "$@"; do
    V="$(jq -c --arg p "$P" '.villes[] | select(.p == $p)' "$CAT")"; [ -n "$V" ] || { echo "inconnue : $P" >&2; continue; }
    mkdir -p "$OUT/ville-$P"; echo "${DATE:-}" > "$OUT/ville-$P/osm-date.txt"; echo "$G" > "$OUT/ville-$P/osm-extrait.txt"
    ADD=". + [{output: \$o, bbox: (\$v | $BOXJQ | [\$v.lon - \$dw, \$v.lat - \$dl, \$v.lon + \$dw, \$v.lat + \$dl])}]"
    EXTS="$(jq -c --argjson v "$V" --arg o "ville-$P/zone.osm.pbf" "$ADD" <<<"$EXTS")"
  done
  # par petits groupes : osmium garde des ensembles d'identifiants par ville, et 18 villes d'un coup
  # (Ukraine, déc. 2026) remplissaient les 16 Go de la machine GitHub → « shutdown signal »
  PAR="${LCNDA_DECOUPE_PAR:-3}"; NB="$(jq length <<<"$EXTS")"
  for ((i = 0; i < NB; i += PAR)); do
    jq -n --arg d "$OUT" --argjson e "$EXTS" --argjson i "$i" --argjson n "$PAR" '{directory: $d, extracts: $e[$i:$i + $n]}' > "$CONFJ"
    osmium extract --overwrite -s smart -c "$CONFJ" "$FILT"
  done
  rm -f "$FILT" "$CONFJ"
  echo "découpé : $G → $(jq length <<<"$EXTS") villes"
  exit 0
fi
case "$KIND" in
  ville) CONF="$(jq -c --arg p "$ID" '.villes[] | select(.p == $p)' "$CAT")";;
  pays) CONF="$(jq -c --arg c "$ID" '.pays[] | select(.c == $c)' "$CAT")";;
  *) echo "ville, pays, extrait ou decoupe, pas : $KIND" >&2; exit 2;;
esac
[ -n "$CONF" ] || { echo "inconnu dans le catalogue : $KIND $ID" >&2; exit 2; }
G="$(jq -r .geofabrik <<<"$CONF")"
DIR="$OUT/$KIND-$ID"; mkdir -p "$DIR" "$OUT/_extraits"
URL="https://download.geofabrik.de/$G-latest.osm.pbf"
EXT=(--overwrite)
if [ "$KIND" = ville ] && [ -s "$DIR/zone.osm.pbf" ] && [ -f "$DIR/osm-date.txt" ]; then
  # déjà découpée avec les autres villes de son extrait (sources.sh decoupe)
  DATE="$(cat "$DIR/osm-date.txt")"; [ -n "${LCNDA_METROS_LOCAL:-}" ] && URL="(essai : $(basename "$LCNDA_METROS_LOCAL"))"
  [ -f "$DIR/osm-extrait.txt" ] && [ -z "${LCNDA_METROS_LOCAL:-}" ] && URL="https://download.geofabrik.de/$(cat "$DIR/osm-extrait.txt")-latest.osm.pbf"
  SRC="$DIR/zone.osm.pbf"; FILTERS=("${VILLE_FILTERS[@]}")
else
if [ -n "${LCNDA_METROS_LOCAL:-}" ]; then PBF="$LCNDA_METROS_LOCAL"; URL="(essai : $(basename "$PBF"))";
else
  PBF="$(pbfname "$G")"
  [ -s "$PBF" ] || getosm "$G" "$PBF"
fi
DATE="$(osmdate "$PBF")"
if [ "$KIND" = ville ]; then
  BOX="$(jq -r "$BOXJQ"' | "\($v.lon - $dw),\($v.lat - $dl),\($v.lon + $dw),\($v.lat + $dl)"' <<<"$CONF")"
  osmium extract "${EXT[@]}" -s smart -b "$BOX" "$PBF" -o "$DIR/zone.osm.pbf"
  SRC="$DIR/zone.osm.pbf"
  FILTERS=("${VILLE_FILTERS[@]}")
else
  SRC="$PBF"
  # shellcheck disable=SC2054
  FILTERS=(nwr/railway=station,halt nwr/disused:railway=station,halt nwr/abandoned:railway=station,halt nwr/razed:railway=station,halt
    nwr/historic=railway_station w/disused:railway=tram w/abandoned:railway=tram w/razed:railway=tram w/historic:railway=tram)
fi
fi
osmium tags-filter "${EXT[@]}" "$SRC" "${FILTERS[@]}" -o "$DIR/filtre.osm.pbf"
osmium add-locations-to-ways "${EXT[@]}" "$DIR/filtre.osm.pbf" -o "$DIR/lieux.osm.pbf"
osmium cat "${EXT[@]}" "$DIR/lieux.osm.pbf" -f opl,add_metadata=false,locations_on_ways=true -o "$DIR/osm.opl"
rm -f "$DIR/zone.osm.pbf" "$DIR/filtre.osm.pbf" "$DIR/lieux.osm.pbf" "$DIR/osm-date.txt" "$DIR/osm-extrait.txt"
jq -n --arg url "$URL" --arg date "${DATE:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}" '{source: "OpenStreetMap (extrait Geofabrik)", url: $url, date: $date, licence: "ODbL 1.0"}' > "$DIR/osm-meta.json"
echo "$KIND $ID : OpenStreetMap ($G) : $(wc -l < "$DIR/osm.opl") objets"
