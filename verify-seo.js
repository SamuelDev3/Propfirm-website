#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const ORIGIN = 'https://mypropfirmpassingservice.com';

const EXPECTED_BLOG_SLUGS = [
  'best-prop-firm-passing-service-in-2026-how-to-choose-the-right-trading-assistance-provider',
  'how-to-pass-a-forex-prop-firm-challenge-in-2026-strategies-risk-management-and-expert-guidance',
  'prop-firm-passing-service-in-2026-a-complete-guide-to-passing-your-funded-trading-challenge',
  'prop-firm-passing-service-guide-december-2026',
  'prop-firm-passing-service-december-2026',
  'end-of-november-trading-strategy-how-to-approach-your-next-prop-firm-challenge-with-confidence',
  'november-trading-review-preparing-for-your-next-prop-firm-challenge-before-december',
  'how-to-pass-a-prop-firm-challenge-a-practical-guide-to-risk-management-and-trading-discipline',
  'prop-firm-passing-service-a-complete-guide-to-prop-firm-challenges-and-funded-accounts',
  'how-to-pass-a-prop-firm-challenge-strategies-risk-management-and-expert-support',
  'funded-trading-accounts-everything-you-need-to-know-before-getting-started',
  'how-to-choose-the-best-prop-firm-for-your-trading-goals',
  'prop-firm-risk-management-how-to-protect-your-funded-trading-account',
  'how-to-pass-a-prop-firm-challenge-a-complete-guide-to-trading-rules-risk-management-and-funded-accounts',
  'prop-firm-passing-service-a-complete-guide-to-prop-firm-challenges-risk-management-and-funded-accounts',
  'prop-firm-account-management-a-complete-guide-to-funded-trading-accounts-and-professional-support',
  'prop-firm-passing-service-the-complete-guide-to-passing-trading-challenges-in-2026',
  'professional-prop-firm-passing-service-in-2026-from-trading-challenges-to-funded-accounts',
  'prop-firm-passing-services-in-2026-what-traders-need-to-know-before-paying',
  'prop-firm-ea-the-ultimate-guide-to-passing-prop-firm-challenges-with-an-expert-advisor',
  'prop-firm-passing-service-a-complete-guide-for-traders-in-2026',
  'prop-firm-passing-service-complete-guide-to-passing-funded-trading-challenges-in-2026',
  'can-a-prop-firm-passing-service-increase-your-chances-of-getting-funded',
  'how-does-a-prop-firm-passing-service-work-a-complete-step-by-step-guide',
  'prop-firm-passing-service-the-complete-guide-to-passing-prop-firm-challenges-in-2026',
  'prop-firm-passing-service-the-complete-guide-to-prop-firm-challenge-passing',
  'how-long-does-it-take-to-pass-a-prop-firm-challenge',
  'prop-firm-account-management',
  'how-to-pass-a-prop-firm-challenge',
  'best-prop-firms-beginners-2026',
  'blogsprop-firm-daily-drawdown-rules',
  'prop-firm-trading-rules-explained',
  'blogsprop-firm-challenge-passing-service-guide',
  'ftmo-vs-other-prop-firms-2026-comparison'
];

const EXPECTED_POLICY_SLUGS = [
  'professional-prop-firm-passing-service-your-guide-to-funded-trading-challenges',
  'prop-firm-passing-service-a-smarter-approach-to-funded-trading-challenges'
];

function walkHtml(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, results);
    else if (entry.name.endsWith('.html')) results.push(full);
  }
  return results.sort();
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function resolveInternalPath(href) {
  const clean = href.split('#')[0].split('?')[0];
  if (!clean || clean === '/') return fs.existsSync(path.join(ROOT, 'index.html'));
  const direct = path.join(ROOT, clean.replace(/^\//, ''));
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return true;
  if (fs.existsSync(direct + '.html') && fs.statSync(direct + '.html').isFile()) return true;
  if (fs.existsSync(path.join(direct, 'index.html'))) return true;
  return false;
}

const errors = [];
const htmlFiles = walkHtml(ROOT);
const titles = new Map();
const descriptions = new Map();
const indexableCanonicals = new Set();

// 1. Check all 34 blog pages exist
for (const slug of EXPECTED_BLOG_SLUGS) {
  const p = path.join(ROOT, 'blog', slug, 'index.html');
  if (!fs.existsSync(p)) errors.push(`Missing blog HTML: /blog/${slug}/index.html`);
}

// 2. Check both policy pages exist
for (const slug of EXPECTED_POLICY_SLUGS) {
  const p = path.join(ROOT, 'policy', slug, 'index.html');
  if (!fs.existsSync(p)) errors.push(`Missing policy HTML: /policy/${slug}/index.html`);
}

// 3. Load sitemap.xml URLs for parity verification
const sitemap = fs.existsSync(path.join(ROOT, 'sitemap.xml'))
  ? fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8')
  : '';
const sitemapUrls = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()));

// 4. Audit every HTML file
for (const file of htmlFiles) {
  const rel = path.relative(ROOT, file);
  const html = fs.readFileSync(file, 'utf8');

  // Single H1
  const h1Matches = html.match(/<h1[\s>]/gi) || [];
  if (h1Matches.length !== 1) errors.push(`${rel}: expected 1 <h1>, found ${h1Matches.length}`);

  // Semantic heading hierarchy (no skipped levels like H1 -> H3 inside <main>)
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const mainHtml = mainMatch ? mainMatch[1] : html;
  const headingLevels = [...mainHtml.matchAll(/<h([1-6])\b[^>]*>/gi)].map((m) => Number(m[1]));
  for (let i = 1; i < headingLevels.length; i++) {
    if (headingLevels[i] - headingLevels[i - 1] > 1) {
      errors.push(`${rel}: heading level skip H${headingLevels[i - 1]} -> H${headingLevels[i]}`);
      break;
    }
  }

  // Title uniqueness
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  if (!titleMatch) {
    errors.push(`${rel}: missing <title>`);
  } else {
    const t = decodeEntities(titleMatch[1].trim());
    if (titles.has(t)) errors.push(`${rel}: duplicate <title> "${t}" (also in ${titles.get(t)})`);
    else titles.set(t, rel);
  }

  // Meta description uniqueness & optimal 130-160 char window
  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
  if (!descMatch) {
    errors.push(`${rel}: missing meta description`);
  } else {
    const d = decodeEntities(descMatch[1].trim());
    if (d.length < 130 || d.length > 160) {
      errors.push(`${rel}: meta description length ${d.length} outside optimal 130-160 chars`);
    }
    if (descriptions.has(d)) errors.push(`${rel}: duplicate meta description (also in ${descriptions.get(d)})`);
    else descriptions.set(d, rel);
  }

  // Canonical + robots + og:url parity
  const canonMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
  const canon = canonMatch ? canonMatch[1].trim() : '';
  if (!canon.startsWith(ORIGIN)) {
    errors.push(`${rel}: missing or invalid canonical URL`);
  }
  const robotsMatch = html.match(/<meta\s+name="robots"\s+content="([^"]+)"/i);
  const robots = robotsMatch ? robotsMatch[1] : '';
  if (!robots.includes('noindex') && canon) {
    indexableCanonicals.add(canon);
    if (!sitemapUrls.has(canon)) {
      errors.push(`${rel}: indexable canonical "${canon}" missing from sitemap.xml`);
    }
  }

  const ogUrlMatch = html.match(/<meta\s+property="og:url"\s+content="([^"]+)"/i);
  if (!ogUrlMatch || ogUrlMatch[1].trim() !== canon) {
    errors.push(`${rel}: og:url does not match canonical "${canon}"`);
  }

  // Open Graph & Twitter Card image integrity
  const ogImgMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
  if (!ogImgMatch) {
    errors.push(`${rel}: missing og:image`);
  } else if (ogImgMatch[1].startsWith(ORIGIN + '/')) {
    const disk = path.join(ROOT, ogImgMatch[1].slice(ORIGIN.length + 1));
    if (!fs.existsSync(disk)) errors.push(`${rel}: og:image file missing on disk (${ogImgMatch[1]})`);
  }
  if (!/<meta\s+name="twitter:image:alt"\s+content="[^"]+"/i.test(html)) {
    errors.push(`${rel}: missing twitter:image:alt`);
  }

  // JSON-LD validity & required fields
  const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  if (ldMatches.length === 0) errors.push(`${rel}: missing JSON-LD`);
  for (const m of ldMatches) {
    try {
      const parsed = JSON.parse(m[1]);
      const nodes = parsed['@graph'] || [parsed];
      for (const node of nodes) {
        const imgList = node.image ? (Array.isArray(node.image) ? node.image : [node.image]) : [];
        for (const imgObj of imgList) {
          const url = typeof imgObj === 'string' ? imgObj : imgObj && imgObj.url;
          if (typeof url === 'string' && url.startsWith(ORIGIN + '/')) {
            const disk = path.join(ROOT, url.slice(ORIGIN.length + 1));
            if (!fs.existsSync(disk)) errors.push(`${rel}: JSON-LD image missing on disk (${url})`);
          }
        }
        if (node['@type'] === 'BlogPosting' || node['@type'] === 'Article') {
          if (!node.headline || !node.datePublished || !node.dateModified || !node.author || !node.publisher) {
            errors.push(`${rel}: incomplete ${node['@type']} JSON-LD schema`);
          }
          if (node.datePublished > node.dateModified) {
            errors.push(`${rel}: JSON-LD datePublished (${node.datePublished}) > dateModified (${node.dateModified})`);
          }
        }
      }
    } catch (e) {
      errors.push(`${rel}: invalid JSON-LD (${e.message})`);
    }
  }

  // Image CLS & Accessibility checks
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\bwidth=/.test(tag) || !/\bheight=/.test(tag)) {
      errors.push(`${rel}: <img> missing explicit width/height (${tag.slice(0, 90)})`);
    }
    if (!/\balt="/.test(tag)) {
      errors.push(`${rel}: <img> missing alt attribute (${tag.slice(0, 90)})`);
    }
  }

  // Security: target="_blank" must include rel="noopener"
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
    if (!/rel="[^"]*noopener[^"]*"/i.test(m[0])) {
      errors.push(`${rel}: target="_blank" missing rel="noopener" (${m[0].slice(0, 90)})`);
    }
  }

  // Mixed content http:// check
  for (const m of html.matchAll(/(?:src|href)="(http:\/\/[^"]+)"/gi)) {
    if (!m[1].includes('schema.org') && !m[1].includes('w3.org')) {
      errors.push(`${rel}: mixed-content HTTP link "${m[1]}"`);
    }
  }

  // Forbidden login/signup links or forms
  if (/\/user\/login|\/user\/register|Create Account|Please login before buy/i.test(html)) {
    errors.push(`${rel}: contains forbidden login/signup reference`);
  }

  // Internal href & asset src integrity
  for (const m of html.matchAll(/(?:href|src|srcset)="(\/[^"]*)"/g)) {
    const target = m[1];
    if (!resolveInternalPath(target)) {
      errors.push(`${rel}: broken internal asset/link "${target}"`);
    }
  }
}

// 5. Verify sitemap.xml 1:1 parity, robots.txt, rss.xml
for (const slug of EXPECTED_BLOG_SLUGS) {
  if (!sitemapUrls.has(`${ORIGIN}/blog/${slug}`)) errors.push(`sitemap.xml missing /blog/${slug}`);
}
for (const slug of EXPECTED_POLICY_SLUGS) {
  if (!sitemapUrls.has(`${ORIGIN}/policy/${slug}`)) errors.push(`sitemap.xml missing /policy/${slug}`);
}
for (const u of sitemapUrls) {
  if (!indexableCanonicals.has(u)) errors.push(`sitemap.xml URL "${u}" has no matching indexable canonical HTML page`);
}
if (!fs.existsSync(path.join(ROOT, 'robots.txt'))) errors.push('Missing robots.txt');
if (!fs.existsSync(path.join(ROOT, 'rss.xml'))) errors.push('Missing rss.xml');

if (errors.length > 0) {
  console.error(`Technical SEO Verification FAILED (${errors.length} issues):`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}

console.log(`Technical SEO Verification PASSED 100% across all ${htmlFiles.length} HTML pages!`);
console.log(`  - Unique titles: ${titles.size} | Unique meta descriptions (130-160 chars): ${descriptions.size}`);
console.log(`  - Exact 1:1 Sitemap <-> Canonical parity: ${sitemapUrls.size} / ${indexableCanonicals.size} URLs`);
console.log(`  - Zero heading-level skips, zero missing img dimensions/alt, twitter:image:alt & ImageObject JSON-LD verified`);
console.log(`  - Zero broken internal links, zero mixed content, zero login/signup links`);
