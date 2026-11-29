// Çeyiz App – güncel fiyat aracı (Cloudflare Worker, ücretsiz plan)
// Kullanım: GET /?q=ürün adı  → Akakçe aramasındaki ilk ürünler ve en ucuz (stoktaki) fiyatları
//           GET /?q=ürün adı&pr=123 → aynı ürün kimliğini (pr) arar
const IZINLI = ['https://turguttepik-trip.github.io'];
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function parse(html) {
  const out = [];
  const re = /<li data-pr="(\d+)"[^>]*>([\s\S]*?)<\/li>/g;
  let m;
  while ((m = re.exec(html)) && out.length < 8) {
    const b = m[2];
    const ad = (b.match(/<h3 class="pn_v8">([\s\S]*?)<\/h3>/) || [])[1];
    const pt = (b.match(/<span class="pt_v9">([\s\S]*?)<span>/) || [])[1];
    const url = (b.match(/<a href="(https:\/\/www\.akakce\.com\/[^"]+\.html)"/) || [])[1];
    const img = (b.match(/<img[^>]*src="(https:\/\/cdn\.akakce\.com\/[^"]+)"/) || [])[1];
    if (!ad || !pt) continue;
    const t = pt.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '').replace(/TL/, '').replace(/\s/g, '');
    const fiyat = parseFloat(t.replace(/\./g, '').replace(',', '.'));
    if (!isFinite(fiyat)) continue;
    const dec = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
    out.push({ pr: m[1], ad: dec(ad), fiyat, url, img });
  }
  return out;
}

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': IZINLI.includes(origin) ? origin : IZINLI[0],
      'Access-Control-Allow-Methods': 'GET',
      'Content-Type': 'application/json; charset=utf-8',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const u = new URL(req.url);
    const q = (u.searchParams.get('q') || '').trim().slice(0, 120);
    const pr = u.searchParams.get('pr');
    if (!q) return new Response(JSON.stringify({ hata: 'q gerekli' }), { status: 400, headers: cors });

    // 12 saatlik önbellek: aynı aramayı tekrar tekrar yapmamak için
    const cache = caches.default;
    const key = new Request('https://cache.ceyiz/' + encodeURIComponent(q.toLowerCase()));
    let sonuc;
    const hit = await cache.match(key);
    if (hit) sonuc = await hit.json();
    else {
      const r = await fetch('https://www.akakce.com/arama/?q=' + encodeURIComponent(q), {
        headers: { 'User-Agent': UA, 'Accept-Language': 'tr-TR,tr;q=0.9' },
      });
      if (!r.ok) return new Response(JSON.stringify({ hata: 'kaynak ' + r.status }), { status: 502, headers: cors });
      sonuc = parse(await r.text());
      ctx.waitUntil(cache.put(key, new Response(JSON.stringify(sonuc), { headers: { 'Cache-Control': 'max-age=43200' } })));
    }
    const urunler = pr ? sonuc.filter(x => x.pr === pr) : sonuc;
    return new Response(JSON.stringify({ urunler, zaman: Date.now() }), { headers: cors });
  },
};
