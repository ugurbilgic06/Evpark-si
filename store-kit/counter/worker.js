// Evpark app counter: five actions, counted per day, platform and phone region. No ID, no IP, nothing else is stored.
// Deployed as the Cloudflare Worker "evpark-count" at https://evpark-count.vardan.systems (workers.dev off),
// with the D1 database "evpark-count-db" bound as DB. Table: schema.sql. The app sends POST /c {"e","p","r"}.
const EV = new Set(['onb', 'loc', 'route', 'nav', 'plus']);
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method !== 'POST' || url.pathname !== '/c') return new Response('Not found', { status: 404 });
    const t = await req.text();
    if (t.length > 200) return new Response(null, { status: 413 });
    let b; try { b = JSON.parse(t); } catch (e) { return new Response(null, { status: 400 }); }
    const e = String(b && b.e || ''), p = b && (b.p === 'ios' || b.p === 'android') ? b.p : '', r = /^[A-Z]{2}$/.test(String(b && b.r || '')) ? b.r : 'XX';
    if (!EV.has(e) || !p) return new Response(null, { status: 400 });
    const day = new Date().toISOString().slice(0, 10);
    await env.DB.prepare('INSERT INTO counts (day, event, platform, region, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (day, event, platform, region) DO UPDATE SET n = n + 1').bind(day, e, p, r).run();
    return new Response(null, { status: 204 });
  }
};
