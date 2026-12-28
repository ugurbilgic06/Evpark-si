import {networks} from '../../fiyat/core.js';

// Bundle only ranges accepted by the phone. The car still reads the latest
// tariffs.json and uses a range only if the current DC price matches an end
// or its explicit reference price. No additional network request.
export function carDC(flags, tariffs, feed) {
  if (flags.ucuzdc !== 1) return null;
  const ranges = {};
  for (const country of Object.keys(tariffs.countries)) {
    for (const {name,dc} of networks(tariffs,feed,country)) {
      if (!dc) continue;
      const [low,high] = dc.prices;
      if (low === high) continue;
      const ref = feed.networks[country][name].dcRef;
      const pair = [low,high];
      if (Number.isFinite(ref) && low < ref && ref < high) pair.push(ref);
      (ranges[country] ??= {})[name] = pair;
    }
  }
  return {ucuzdc:1,ranges};
}
