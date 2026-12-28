// One AC point serves whole cars in turn. Energy at the meter includes
// the same 8% overhead as bqCalc. The 8 h window is the overnight sim3 case.
export const hours = 8, nights = 30, acFactor = 1.08;

function decimal(raw, whole, places) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const s = String(raw).trim().replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16)
    .replace(/[,٫]/g,'.').replace(/^\./,'0.');
  const [a,b=''] = s.split('.');
  return /^\d+(\.\d+)?$/.test(s) && a.length<=whole && b.length<=places ? +s : null;
}

export function calculate(raw, powers, digits) {
  const values = {
    flats:decimal(raw.flats,5,0) || null,
    cars:decimal(raw.cars,5,0) || null,
    capacity:decimal(raw.capacity,6,2) || null,
    night:decimal(raw.night,6,2),
    power:decimal(raw.power,2,1),
    energy:decimal(raw.energy,3,2) || null,
    rate:decimal(raw.rate,4,4)
  };
  const {flats,cars,capacity,night,power,energy,rate} = values;
  if (!powers.includes(power) || !(power>0 && power<=22)) values.power = null;
  const invalid = Object.keys(values).filter(k=>values[k]===null);
  if (invalid.length) return {invalid};

  // Integer hundredths of kW and ten-thousandths of kWh keep the two
  // boundaries (one more complete charge / exactly enough power) exact.
  const kw = Math.round(power*100);
  const meter = Math.round(energy*100)*Math.round(acFactor*100);
  const perPoint = Math.floor(kw*100*hours/meter);
  if (!perPoint) return {invalid:['energy'], maxEnergy:Math.floor(kw*100*hours/Math.round(acFactor*100))/100};
  const units = Math.ceil(cars/perPoint);
  const charging = units*kw;
  const total = Math.round(night*100)+charging;
  // Aggregate kW only. Neither the phase allocation nor the per-phase current limits are inputs.
  const margin = Math.round(capacity*100)-total;
  const monthly = cars*meter*nights;
  // Round the equal share only once, including for currencies without cents.
  const numerator = BigInt(monthly)*BigInt(Math.round(rate*10000))*BigInt(10**digits);
  const denominator = BigInt(flats)*100000000n;
  const cost = Number((numerator+denominator/2n)/denominator)/10**digits;
  return {...values, perPoint, units, grid:meter/10000, charging:charging/100,
    total:total/100, margin:margin/100, share:monthly/(10000*flats), cost};
}
