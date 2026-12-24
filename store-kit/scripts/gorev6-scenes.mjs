import {origin,stop,response} from './check-browser.mjs';

export async function withPlaces(page){
  await page.evaluate(p=>{
    const home={...fixture.target(p,'Ihlamur, Beşiktaş'),c:'tr'};
    const work={...fixture.target([29.0238,41.0696],'Levent, İstanbul'),c:'tr'};
    localStorage.setItem('evpark-places',JSON.stringify({home,work}));
    fixture.ui.routeFavourites();
  },stop);
}

// Deterministic routing fixture. The three ways share their first stretch.
export function alternatives(points){
  const reply=response(points);
  const [base]=reply.routes;
  for(const [side,extra] of [[1,60],[-1.4,180]]){
    const r=structuredClone(base), co=r.geometry.coordinates;
    for(let i=1;i<co.length-1;i++){
      const t=i/(co.length-1);
      if(t>.2) co[i][0]+=side*.022*Math.sin((t-.2)*Math.PI/.8);
    }
    const leg=r.legs[0];
    leg.steps[1].maneuver.location=co[(co.length-1)/2];
    leg.steps[1].duration+=extra;
    leg.duration+=extra;
    reply.routes.push(r);
  }
  return reply;
}

export async function preview({net,page}){
  net.routeReply=alternatives;
  await page.waitForFunction(()=>fixture.map?.getLayer('st-pt'));
  await page.evaluate(origin=>fixture.routeTo({...fixture.target([29.047,41.168],'Sarıyer'),me:origin.slice().reverse()}),origin);
  await page.waitForFunction(()=>fixture.plan?.alts?.length===3 && fixture.map?.getLayer('rt-alt-ln') &&
    document.querySelectorAll('#rt-ways button').length===3 && document.querySelector('#ev-route-level:not([hidden])'));
}
export async function driving(page){
  await page.click('#rt-go');
  await page.waitForFunction(()=>fixture.state?.r && !fixture.state.busy);
  await page.evaluate(p=>{fixture.fix(p);fixture.fix(p,1000);},origin);
  await page.waitForSelector('#ev-drive-energy');
}
