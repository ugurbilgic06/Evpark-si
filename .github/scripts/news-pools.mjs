import { found, Q } from './fetch-news.mjs';
const T = ['Elektroauto Batterie Hersteller', 'Elektroauto Akku', 'Batteriezellen Elektroauto', 'Elektroauto Batterie Technologie', 'Batteriefabrik'];
Q.de = T; (await found('de')).forEach((r, i) => console.log('TRY', T[i], r.length, JSON.stringify(r.slice(0, 7).map(x => x.d.slice(5, 10) + ' ' + x.t))));
