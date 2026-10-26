import { expect, test } from "@playwright/test";

/**
 * Crawlers must get complete HTML without running JavaScript: title,
 * description, one H1, JSON-LD, canonical and hreflang alternates.
 */
const PAGES = [
  { path: "/ar/area/october", jsonLd: "ItemList" },
  { path: "/en/cuisine/koshary", jsonLd: "ItemList" },
  { path: "/ar/area/dokki/pizza", jsonLd: "BreadcrumbList" },
  { path: "/ar/r/koshary-beit-el-omda", jsonLd: "Restaurant" },
  { path: "/en/r/corner-pizza", jsonLd: "Menu" },
];

const CRAWLER = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

for (const { path, jsonLd } of PAGES) {
  test(`server HTML is complete for ${path}`, async ({ request }) => {
    const res = await request.get(path, { headers: { "user-agent": CRAWLER } });
    expect(res.status()).toBe(200);
    const html = await res.text();

    const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
    expect(title.length, "title").toBeGreaterThan(10);
    expect(html).toMatch(/<meta name="description" content="[^"]{40,}"/);
    expect(html.match(/<h1[\s>]/g)?.length ?? 0, "exactly one h1").toBe(1);
    expect(html).toContain('type="application/ld+json"');
    expect(html).toContain(`"@type":"${jsonLd}"`);
    expect(html).toMatch(new RegExp(`<link rel="canonical" href="[^"]*${path}"`));
    expect(html).toMatch(/<link rel="alternate" hrefLang="ar"/i);
    expect(html).toMatch(/<link rel="alternate" hrefLang="en"/i);
  });
}

test("sitemap lists landing pages with hreflang alternates", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("/ar/area/october</loc>");
  expect(xml).toContain("/en/r/koshary-beit-el-omda</loc>");
  expect(xml).toContain('hreflang="en"');
});

test("robots keeps private sections out of the index", async ({ request }) => {
  const txt = await (await request.get("/robots.txt")).text();
  for (const p of ["/ar/checkout", "/ar/partner", "/en/courier", "/en/admin"])
    expect(txt).toContain(`Disallow: ${p}`);
  expect(txt).toMatch(/Sitemap: .*\/sitemap\.xml/);
});
