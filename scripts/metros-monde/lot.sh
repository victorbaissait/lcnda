#!/usr/bin/env bash
# 🚇 Métros, trams et gares du monde : fabrique les packs d'UN lot de l'atelier (plan.js lots → lots.json), extrait par extrait.
#   bash scripts/metros-monde/lot.sh <lots.json> <n> <sommaire en ligne> <dossier des sources> <sortie>
# Pour chaque extrait Geofabrik du lot :
#  1. s'il est connu, la date de l'extrait (download.geofabrik.de/<chemin>-updates/state.txt, quelques octets) : si tous ses packs
#     déposés sont déjà faits de cette date et de la même version de fabrication, l'extrait n'est même pas téléchargé ;
#  2. sinon l'extrait est téléchargé UNE fois (sources.sh extrait) ; les packs déjà faits de sa date sont passés (plan.js frais) ;
#  3. les pays d'abord (tout l'extrait), puis toutes les villes découpées en une seule lecture (sources.sh decoupe) ; l'extrait part ;
#  4. chaque ville : Wikidata + Commons (wikidata.js), puis le pack (build.js) ; une ville ratée est reprise une fois.
# Arrêt propre avant la limite de GitHub : après LCNDA_METROS_MAX_S secondes (4 h 50 par défaut), plus rien n'est commencé ; ce qui
# manque est fait au lancement suivant (« nouvelles », ou la même liste : ce qui est fait n'est pas refait).
# Sortie : <sortie>/tu-*.json.gz et <sortie>/parts/*.json (plan.js fusion) ; <sortie>/lot.txt (fait, passé, raté, pas commencé).
set -uo pipefail
LOTS="${1:?lots.json}"; N="${2:?numéro du lot}"; MAN="${3:?sommaire}"; SRC="${4:?dossier des sources}"; OUT="${5:?sortie}"
HERE="$(cd "$(dirname "$0")" && pwd)"
UA='LCNDA-metros-monde/1.0 (+https://github.com/victorbaissait/lcnda)'
MAX_S="${LCNDA_METROS_MAX_S:-17400}"; T0="$(date +%s)"
mkdir -p "$SRC" "$OUT"; : > "$OUT/lot.txt"
note() { echo "$1" >> "$OUT/lot.txt"; echo "$1"; }
fresh() { node "$HERE/plan.js" frais "$MAN" "$1" "$2" "$3"; }
# (essai sans réseau : LCNDA_METROS_WIKIDATA = un script qui pose wd.json et img.json à la place de wikidata.js)
WD="${LCNDA_METROS_WIKIDATA:-$HERE/wikidata.js}"
one() { # kind id : sources (si pas déjà prêtes), Wikidata, pack
  [ -s "$SRC/$1-$2/osm.opl" ] || bash "$HERE/sources.sh" "$1" "$2" "$SRC" || return 1
  node "$WD" "$1" "$2" "$SRC" && node "$HERE/build.js" "$1" "$2" "$SRC" "$OUT"
}
# journal de la mémoire toutes les 15 s (pour comprendre un arrêt brutal de la machine GitHub, vu sur europe/ukraine)
( while sleep 15; do free -m 2>/dev/null | awk -v t="$(date +%H:%M:%S)" '/^Mem/{m=$3" Mo utilisés, "$7" Mo dispo"} /^Swap/{s=$3" Mo"} END{print "  · " t " mémoire : " m ", échange " s}'; done ) &
MEMLOG=$!; trap 'kill $MEMLOG 2>/dev/null' EXIT
mapfile -t LINES < <(node "$HERE/plan.js" lot "$LOTS" "$N")
[ "${#LINES[@]}" -gt 0 ] || { echo "lot $N vide ou inconnu" >&2; exit 1; }
mapfile -t GS < <(printf '%s\n' "${LINES[@]}" | awk '{print $1}' | awk '!seen[$0]++')
for G in "${GS[@]}"; do
  mapfile -t ITS < <(printf '%s\n' "${LINES[@]}" | awk -v g="$G" '$1 == g {print $2 " " $3}')
  if [ $(( $(date +%s) - T0 )) -gt "$MAX_S" ]; then for x in "${ITS[@]}"; do note "pas commencé (temps) : $x"; done; continue; fi
  echo "::group::$G (${#ITS[@]})"
  echo "mémoire libre : $(free -m 2>/dev/null | awk '/^Mem/{print $7 " Mo"}') · disque libre : $(df -h "$SRC" 2>/dev/null | awk 'NR==2{print $4}')"
  # 1. la date de l'extrait sans le télécharger
  TS=""; [ -z "${LCNDA_METROS_LOCAL:-}" ] && TS="$(curl -fsS --max-time 30 -A "$UA" "https://download.geofabrik.de/$G-updates/state.txt" 2>/dev/null | sed -n 's/^timestamp=//p' | tr -d '\\\r')"
  TODO=()
  for x in "${ITS[@]}"; do set -- $x; if [ -n "$TS" ] && fresh "$1" "$2" "$TS"; then note "déjà à jour ($TS) : $x"; else TODO+=("$x"); fi; done
  if [ "${#TODO[@]}" -eq 0 ]; then echo "::endgroup::"; continue; fi
  # 2. l'extrait, une fois
  PBF="$(bash "$HERE/sources.sh" extrait "$G" "$SRC")" || { for x in "${TODO[@]}"; do note "raté (extrait $G) : $x"; done; echo "::endgroup::"; continue; }
  echo "  · $(date +%H:%M:%S) extrait prêt : $(du -h "$PBF" 2>/dev/null | cut -f1)"
  D="$(osmium fileinfo -g header.option.osmosis_replication_timestamp "$PBF" 2>/dev/null || true)"
  VS=(); PS=()
  for x in "${TODO[@]}"; do set -- $x
    if [ -n "$D" ] && fresh "$1" "$2" "$D"; then note "déjà à jour ($D) : $x"; elif [ "$1" = ville ]; then VS+=("$2"); else PS+=("$2"); fi
  done
  # 3. les pays (tout l'extrait), puis les villes en une seule lecture
  for c in "${PS[@]}"; do if bash "$HERE/sources.sh" pays "$c" "$SRC"; then :; else note "raté (sources) : pays $c"; fi; done
  echo "  · $(date +%H:%M:%S) découpage de ${#VS[@]} villes"
  if [ "${#VS[@]}" -gt 0 ]; then bash "$HERE/sources.sh" decoupe "$G" "$SRC" "${VS[@]}" || echo "::warning::découpage raté pour $G : chaque ville relira l'extrait"; fi
  for c in "${PS[@]}"; do
    if [ -s "$SRC/pays-$c/osm.opl" ] && { one pays "$c" || one pays "$c"; }; then note "fait : pays $c"; else note "raté : pays $c"; fi
    rm -rf "$SRC/pays-$c"
  done
  for p in "${VS[@]}"; do bash "$HERE/sources.sh" ville "$p" "$SRC" >/dev/null 2>&1 || true; done
  [ -z "${LCNDA_METROS_LOCAL:-}" ] && rm -f "$PBF"
  # 4. chaque ville
  for p in "${VS[@]}"; do
    if [ $(( $(date +%s) - T0 )) -gt "$MAX_S" ]; then note "pas commencé (temps) : ville $p"; rm -rf "$SRC/ville-$p"; continue; fi
    if one ville "$p" || { sleep 30; one ville "$p"; }; then note "fait : ville $p"; else note "raté : ville $p"; echo "::warning::pack raté : ville $p"; fi
    rm -rf "$SRC/ville-$p"
  done
  echo "::endgroup::"
done
echo "lot $N : $(grep -c '^fait' "$OUT/lot.txt") faits, $(grep -c '^déjà' "$OUT/lot.txt") déjà à jour, $(grep -c '^raté' "$OUT/lot.txt") ratés, $(grep -c '^pas commencé' "$OUT/lot.txt") pas commencés"
exit 0
