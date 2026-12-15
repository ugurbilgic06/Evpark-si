# Fills empty restaurant and café lists in guide/cats-*.json from Overture Maps places (CDLA-Permissive-2.0),
# for when the OpenStreetMap servers do not answer. Places with the highest Overture confidence come first.
import glob, json, sys
import boto3, duckdb
from botocore import UNSIGNED
from botocore.config import Config

s3 = boto3.client('s3', region_name='us-west-2', config=Config(signature_version=UNSIGNED))
rels = [p['Prefix'] for p in s3.list_objects_v2(Bucket='overturemaps-us-west-2', Prefix='release/', Delimiter='/').get('CommonPrefixes', [])]
rel = sorted(r for r in rels if r[8:9].isdigit())[-1]
print('overture', rel)
db = duckdb.connect(); db.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
SRC = f"read_parquet('s3://overturemaps-us-west-2/{rel}theme=places/type=place/*', hive_partitioning=1)"
cols = {r[0] for r in db.execute(f"DESCRIBE SELECT * FROM {SRC} LIMIT 0").fetchall()}
CAT = 'categories.primary' if 'categories' in cols else 'basic_category'
KIND = {'food': "('restaurant')", 'cafe': "('cafe','coffee_shop')"}
D = .035
for f in sorted(glob.glob('guide/cats-*.json')):
    j = json.load(open(f, encoding='utf-8')); changed = False
    for c in j['cities']:
        for k, cats in KIND.items():
            if c['c'].get(k):
                continue
            la, lo = c['la'], c['lo']
            q = f"""SELECT names.primary AS n, ST_Y(geometry) AS la, ST_X(geometry) AS lo FROM {SRC}
                   WHERE bbox.xmin BETWEEN {lo - D} AND {lo + D} AND bbox.ymin BETWEEN {la - D} AND {la + D}
                   AND {CAT} IN {cats} AND names.primary IS NOT NULL AND confidence >= .8
                   ORDER BY confidence DESC LIMIT 12"""
            try:
                db.execute("INSTALL spatial; LOAD spatial;")
                rows = db.execute(q).fetchall()
            except Exception as e:
                print(' ', f, c['n'], k, 'failed:', str(e)[:160]); continue
            c['c'][k] = [[str(n)[:60], round(a, 5), round(b, 5), ''] for n, a, b in rows]
            changed = changed or bool(rows); print(' ', f, c['n'], k, len(rows))
    if changed:
        json.dump(j, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
