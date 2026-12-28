import {networks} from '../../fiyat/core.js';

// Bundle only ranges accepted by the phone. The car still reads the latest
// tariffs.json and uses a range only if the current DC price matches an end
// or its explicit reference price. No additional network request.
export function carDC(flags, tariffs, feed) {
  if (flags.ucuzdc !== 1) return null;
  const ranges = {};
  // Same exceptions in both cars. Require the host at the start of the
  // station name, optionally after the operator, not in a street address.
  const rules = {
    au:{'Ampol AmpCharge':{alias:'AmpCharge'}},
    // The two ends of this range are quoted for exactly 50 and 75 kW.
    en:{'Pod Point (Tesco)':{
      site:'^(?:pod ?point\\s*[,–-]\\s*)?tesco(?: (?:extra|superstore|express))?(?: (?:car park|service station))?\\s*(?:$|[,–-])',
      powers:[50,75]
    }},
    // France also explicitly quotes the low end for Allego up to 50 kW.
    fr:{Allego:{lowThrough:50}}
  };
  for (const country of Object.keys(tariffs.countries)) {
    for (const {name,ac,dc} of networks(tariffs,feed,country)) {
      if (!dc) continue;
      // tariffs.json, France: TotalEnergies' first price column is the
      // <=50 kW band, including DC. This interpretation is specific to it.
      if (country==='fr' && name==='TotalEnergies')
        rules.fr.TotalEnergies = {through:50, prices:ac?.prices ?? []};
      const [low,high] = dc.prices;
      if (low === high) continue;
      const ref = feed.networks[country][name].dcRef;
      const pair = [low,high];
      if (Number.isFinite(ref) && low < ref && ref < high) pair.push(ref);
      (ranges[country] ??= {})[name] = pair;
    }
  }
  return {ucuzdc:1,ranges,rules};
}
