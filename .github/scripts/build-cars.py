# Reads the OpenEV Data layered JSON files (data only; none of the repository's code is run) and writes a compact cars.json.
import json, os, sys, glob, copy
src = sys.argv[1]; out = sys.argv[2]
def load(p):
    try: return json.load(open(p, encoding='utf-8'))
    except Exception: return {}
def merge(a, b):
    r = copy.deepcopy(a)
    for k, v in b.items():
        r[k] = merge(r[k], v) if isinstance(v, dict) and isinstance(r.get(k), dict) else copy.deepcopy(v)
    return r
# Range corrections, checked 21.12.2026. OpenEV Data gives the Tesla Model Y Long Range AWD (2024, 2025) a "wltp" range of 719 km,
# which is the Chinese CLTC figure. WLTP is 533 km for the 2022-2025 car (ev-database.org, 19-inch wheels) and 586 km for the new 2025 car.
# Checked 21.12.2026 on ev-database.org: OpenEV Data gives the Toyota Urban Cruiser 500 km and 100 kW (WLTP 426 km, 70 kW, 59.8 kWh usable),
# the Lexus ES 350e 600 km and 66 kWh (WLTP 581 km, 72 kWh usable) and the ES 500e 600 km and 66 kWh (WLTP 529 km, 71 kWh usable).
FIX = {('Tesla', 'Model Y Long Range', '2024'): 533, ('Tesla', 'Model Y Long Range', '2025'): 586,
       ('Toyota', 'Urban Cruiser', '2025'): {'km': 426, 'dc': 70, 'kwh': 59.8},
       ('Lexus', 'ES 350e', '2025'): {'km': 581, 'kwh': 72.0}, ('Lexus', 'ES 500e', '2025'): {'km': 529, 'kwh': 71.0}}
cars = {}
for make in sorted(os.listdir(src)):
    mdir = os.path.join(src, make)
    if not os.path.isdir(mdir): continue
    for model in sorted(os.listdir(mdir)):
        d = os.path.join(mdir, model)
        if not os.path.isdir(d): continue
        base = load(os.path.join(d, 'base.json'))
        years = sorted(y for y in os.listdir(d) if y.isdigit())
        for year in years:
          ydir = os.path.join(d, year)
          ybase = load(os.path.join(ydir, model + '.json'))
          for f in sorted(glob.glob(os.path.join(ydir, '*.json'))):
              v = merge(merge(base, ybase), load(f))
              if v.get('vehicle_type') not in (None, 'passenger_car', 'suv', 'pickup', 'van'): pass
              bat = v.get('battery') or {}
              kwh = bat.get('pack_capacity_kwh_net') or bat.get('pack_capacity_kwh_gross')
              rated = (v.get('range') or {}).get('rated') or []
              byc = {r.get('cycle'): r.get('range_km') for r in rated if r.get('range_km')}
              cyc = next((c for c in ('wltp', 'epa', 'cltc', 'nedc') if c in byc), None)
              if not kwh or not cyc: continue
              if byc.get(cyc) and kwh / byc[cyc] * 100 < 6: continue  # under 6 kWh/100 km is a range-extender total, not electric range
              mk = (v.get('make') or {}).get('name'); mo = (v.get('model') or {}).get('name')
              if not mk or not mo: continue
              trim = (v.get('trim') or {}).get('name') or (v.get('variant') or {}).get('name') or ''
              ch = v.get('charging') or {}
              dc = (ch.get('dc') or {}).get('max_power_kw') or 0; ac = (ch.get('ac') or {}).get('max_power_kw') or 0
              name = mo if not trim or trim.lower() in ('base', 'standard') else mo + ' ' + trim
              km = byc[cyc]
              fx = FIX.get((mk, name, year))
              if fx is not None:
                  if not isinstance(fx, dict): fx = {'km': fx}
                  km, cyc, kwh, dc = fx['km'], 'wltp', fx.get('kwh', kwh), fx.get('dc', dc)
              cars.setdefault(mk, {}).setdefault(name, {})[year] = [round(float(kwh), 1), int(round(km)), cyc, int(round(dc)), round(float(ac), 1)]
# Togg is not in OpenEV Data. Added by hand from Togg's published figures (checked 15.12.2026); dropped when the data set adds the make.
# The 4More (AWD) trims are left out for now.
if 'Togg' not in cars:
    cars['Togg'] = {n: {y: [kwh, km, 'wltp', 180, ac] for y in ys} for n, kwh, km, ac, ys in (
        ('T10X Standard Range', 52.4, 314, 11.0, ('2023', '2024', '2025')),
        ('T10X Long Range', 88.5, 523, 11.0, ('2023', '2024', '2025')),
        ('T10F Standard Range', 52.4, 335, 11.0, ('2025',)),
        ('T10F Long Range', 88.5, 623, 11.0, ('2025',)))}
# Each car: [name, newest year's kWh, range, cycle, DC kW, AC kW, {year: [kWh, range, cycle, DC kW, AC kW]}]
res = {'source': 'OpenEV Data (CDLA-Permissive-2.0)', 'makes': [[mk, [[n] + ys[max(ys)] + [ys] for n, ys in sorted(ms.items())]] for mk, ms in sorted(cars.items()) if ms]}
json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(res['makes']), 'makes', sum(len(m[1]) for m in res['makes']), 'cars', os.path.getsize(out), 'bytes')
from collections import Counter
print(Counter(len(c[6]) for m in res['makes'] for c in m[1]), 'cars by number of model years')
for mk in ('Tesla', 'BMW', 'Togg', 'Renault'):
    for m in res['makes']:
        if m[0] == mk: print(mk, m[1][:6])
