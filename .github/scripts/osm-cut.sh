#!/bin/bash
# Cuts three small files out of a country's OpenStreetMap file: the charging stations, the streets and sites next to them, the towns.
# bash .github/scripts/osm-cut.sh LANG country.osm.pbf DIR -> DIR/st.geojsonseq (needed), near.geojsonseq and places.geojsonseq (for the names)
set -euo pipefail
L=$1 C=$2 D=$3
lines() { osmium export "$1" -f geojsonseq --add-unique-id=type_id --geometry-types="$3" -o "$2" --overwrite; }
osmium tags-filter "$C" nwr/amenity=charging_station n/place=city,town,village,hamlet,suburb,quarter,neighbourhood -o "$D/both.osm.pbf" --overwrite
osmium tags-filter "$D/both.osm.pbf" nwr/amenity=charging_station -o "$D/f.osm.pbf" --overwrite
case $L in ar) B=51.5,22.6,56.4,26.1 ;; sg) B=103.6,1.15,104.1,1.48 ;; *) B= ;; esac
if [ -n "$B" ]; then osmium extract -b $B "$D/f.osm.pbf" -o "$D/g.osm.pbf" --overwrite && mv "$D/g.osm.pbf" "$D/f.osm.pbf"; fi
lines "$D/f.osm.pbf" "$D/st.geojsonseq" point,linestring,polygon
near() {
  node .github/scripts/fetch-stations.mjs --spots "$D/st.geojsonseq" "$D/spots.geojson" &&
  osmium extract -p "$D/spots.geojson" -s complete_ways "$C" -o "$D/n.osm.pbf" --overwrite &&
  osmium tags-filter "$D/n.osm.pbf" w/highway nwr/highway=services,rest_area nwr/amenity=parking,fuel nwr/shop=mall,supermarket,department_store nwr/landuse=retail nwr/tourism=hotel,motel nwr/aeroway=aerodrome -o "$D/m.osm.pbf" --overwrite &&
  lines "$D/m.osm.pbf" "$D/near.geojsonseq" point,linestring,polygon &&
  osmium tags-filter "$D/both.osm.pbf" n/place -o "$D/p.osm.pbf" --overwrite && lines "$D/p.osm.pbf" "$D/places.geojsonseq" point
}
# Without the surroundings the stations keep the names they have
near || { echo "::warning::$L: no streets and towns"; rm -f "$D/near.geojsonseq" "$D/places.geojsonseq"; }
wc -lc "$D"/*.geojsonseq; rm -f "$D"/*.osm.pbf
