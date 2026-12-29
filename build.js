#!/usr/bin/env node
/**
 * MyPropFirmPassingService.com — Zero-Dependency Technical SEO Static Site Builder
 *
 * Generates:
 *  - Core pages: /, /about, /packages, /faq, /review, /contact, /policy, /blogs
 *  - Pillar Policy Guides:
 *      /policy/professional-prop-firm-passing-service-your-guide-to-funded-trading-challenges
 *      /policy/prop-firm-passing-service-a-smarter-approach-to-funded-trading-challenges
 *  - All 34+ Markdown blog articles at /blog/<slug>/index.html
 *  - Technical SEO outputs: sitemap.xml, robots.txt, rss.xml, posts.json
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { SITE, PACKAGES, FAQS, TESTIMONIALS, POLICY_GUIDES } = require('./data/site-data');

const ROOT = __dirname;
const POSTS_DIR = path.join(ROOT, 'content', 'posts');

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */
function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writePage(relPath, content) {
  const fullPath = path.join(ROOT, relPath);
  ensureDir(path.dirname(fullPath));
  fs.writeFileSync(fullPath, content, 'utf8');
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function slugifyHeading(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

function formatDateReadable(isoDate) {
  const d = new Date(isoDate + 'T12:00:00Z');
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

function formatRssDate(isoDate) {
  const d = new Date(isoDate + 'T12:00:00Z');
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

function renderPicture(imgPath, alt, { width = 1344, height = 756, priority = false, className = '' } = {}) {
  const loadingAttr = priority ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const cls = className ? ` class="${escHtml(className)}"` : '';
  const hasJpgExt = /\.(jpe?g|png)$/i.test(imgPath);
  const webpPath = hasJpgExt ? imgPath.replace(/\.(jpe?g|png)$/i, '.webp') : '';
  const webpDisk = webpPath ? path.join(ROOT, webpPath.replace(/^\//, '')) : '';
  const sourceHtml = webpPath && fs.existsSync(webpDisk)
    ? `\n  <source srcset="${escHtml(webpPath)}" type="image/webp">`
    : '';
  return `<picture>${sourceHtml}
  <img src="${escHtml(imgPath)}" alt="${escHtml(alt)}" width="${width}" height="${height}" ${loadingAttr} decoding="async"${cls}>
</picture>`;
}

function waPackageLink(pkg) {
  const text = `Hello, I would like to start the ${pkg.name} (${pkg.sizeRange}, ${pkg.price}) for my prop firm challenge.`;
  return `${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}

/* --------------------------------------------------------------------------
   Markdown + Frontmatter Parser (Zero Dependencies)
   -------------------------------------------------------------------------- */
function unquote(val) {
  const v = val.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
  }
  return v;
}

function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { meta: {}, body: normalized };
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    return { meta: {}, body: normalized };
  }
  const fmBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const meta = {};
  for (const line of fmBlock.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colon = trimmed.indexOf(':');
    if (colon === -1) continue;
    const key = trimmed.slice(0, colon).trim();
    const val = unquote(trimmed.slice(colon + 1));
    meta[key] = val;
  }
  return { meta, body };
}

function renderInline(text) {
  let out = escHtml(text);
  // Inline images ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    const cleanUrl = url.replace(/&amp;/g, '&').trim();
    return `<img src="${escHtml(cleanUrl)}" alt="${escHtml(alt)}" loading="lazy" decoding="async" class="prose-inline-img">`;
  });
  // Inline code
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Markdown links [label](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const cleanUrl = url.replace(/&amp;/g, '&').trim();
    const isExternal = /^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith(SITE.origin);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escHtml(cleanUrl)}"${attrs}>${label}</a>`;
  });
  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  return out;
}

function parseMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const toc = [];
  const usedIds = new Set();

  const makeUniqueId = (text) => {
    let base = slugifyHeading(text);
    let candidate = base;
    let i = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}-${i++}`;
    }
    usedIds.add(candidate);
    return candidate;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      html.push('<hr>');
      i++;
      continue;
    }

    // Standalone image figure ![alt](url)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const alt = imgMatch[1].trim();
      const src = imgMatch[2].trim();
      html.push(
        `<figure class="prose-figure"><img src="${escHtml(src)}" alt="${escHtml(alt)}" loading="lazy" decoding="async">${
          alt ? `<figcaption>${escHtml(alt)}</figcaption>` : ''
        }</figure>`
      );
      i++;
      continue;
    }

    // Headings (## and ###)
    const hMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const rawTitle = hMatch[2].replace(/\*\*/g, '').trim();
      const id = makeUniqueId(rawTitle);
      if (level === 2) {
        toc.push({ id, title: rawTitle });
      }
      html.push(`<h${level} id="${id}">${renderInline(rawTitle)}</h${level}>`);
      i++;
      continue;
    }

    // Markdown Table
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|\s*[-:]+/.test(lines[i + 1].trim())) {
      const parseRow = (rowStr) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2; // skip header + separator
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((cell) => `<td>${renderInline(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      html.push(`<div class="table-scroll"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      html.push(`<blockquote><p>${renderInline(quoteLines.join(' '))}</p></blockquote>`);
      continue;
    }

    // Unordered list (including task checklists - [ ] / - [x])
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        const rawItem = lines[i].trim().replace(/^[-*]\s+/, '');
        if (/^\[[ xX]\]\s+/.test(rawItem)) {
          const checked = /^\[[xX]\]/.test(rawItem);
          const text = rawItem.replace(/^\[[ xX]\]\s+/, '');
          items.push(`<li class="checklist-item">${checked ? '&#9745;' : '&#9744;'} ${renderInline(text)}</li>`);
        } else {
          items.push(`<li>${renderInline(rawItem)}</li>`);
        }
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (gather contiguous text lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{2,4}\s+|[-*]\s+|\d+\.\s+|>|\||!\[|([-*_])\1{2,}$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    const paraText = paraLines.join(' ');
    if (/^(Risk Disclaimer|Disclaimer):/i.test(paraText.replace(/\*\*/g, ''))) {
      html.push(`<div class="callout-box callout-box--disclaimer"><p>${renderInline(paraText)}</p></div>`);
    } else {
      html.push(`<p>${renderInline(paraText)}</p>`);
    }
  }

  return { html: html.join('\n'), toc };
}

/* --------------------------------------------------------------------------
   Load & Sort All Markdown Blog Posts
   -------------------------------------------------------------------------- */
function loadPosts() {
  if (!fs.existsSync(POSTS_DIR)) return [];
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md'));
  const posts = files.map((file) => {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    const slug = meta.slug || file.replace(/\.md$/, '');
    const { html, toc } = parseMarkdown(body);
    const words = body.split(/\s+/).filter(Boolean).length;
    const readMinutes = Math.max(4, Math.round(words / 215));
    const description = meta.excerpt || meta.description || '';
    const coverImage = meta.cover_image || meta.image || '/assets/images/blog/blog-challenge-guide.jpg';
    return {
      title: meta.title || slug,
      slug,
      file: `/content/posts/${file}`,
      url: `/blog/${slug}`,
      readerUrl: `/post.html?slug=${slug}`,
      canonicalUrl: `${SITE.origin}/blog/${slug}`,
      date: meta.date || '2026-11-17',
      updated: meta.updated || '2026-12-28',
      category: meta.category || 'Prop Firm Passing',
      description,
      excerpt: description,
      keywords: meta.keywords || 'prop firm passing service, funded trading challenge',
      cover_image: coverImage,
      image: coverImage,
      imageAlt: meta.imageAlt || meta.title || 'Prop firm trading analysis',
      readTime: meta.readTime || `${readMinutes} min read`,
      wordCount: words,
      html,
      toc
    };
  });

  // Sort newest first; deterministic tie-break by title
  posts.sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date);
    return a.title.localeCompare(b.title);
  });

  return posts;
}

/* --------------------------------------------------------------------------
   Shared Layout Shell (Zero Login / Zero Sign-Up)
   -------------------------------------------------------------------------- */
const NAV_ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/packages', label: 'Packages' },
  { href: '/policy', label: 'Policy Guides' },
  { href: '/review', label: 'Reviews' },
  { href: '/faq', label: 'FAQ' },
  { href: '/blog.html', label: 'Blog' },
  { href: '/contact', label: 'Contact' }
];

function formatSeoTitle(rawTitle) {
  const clean = String(rawTitle || '').trim();
  if (!clean) return 'PropFirmPass | Prop Firm Passing Service';
  if (clean.includes('|')) return clean;
  return clean.length <= 50 ? `${clean} | PropFirmPass` : clean;
}

function organizationSchema() {
  return {
    '@type': 'ProfessionalService',
    '@id': `${SITE.origin}/#organization`,
    name: SITE.name,
    url: SITE.origin,
    email: SITE.email,
    telephone: '+447308310816',
    image: {
      '@type': 'ImageObject',
      url: `${SITE.origin}${SITE.defaultOgImage}`,
      width: 1200,
      height: 630
    },
    logo: {
      '@type': 'ImageObject',
      url: `${SITE.origin}/assets/images/favicon.svg`,
      width: 64,
      height: 64
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'London',
      addressCountry: 'GB'
    },
    areaServed: 'Worldwide',
    priceRange: '$50 - $3,000',
    sameAs: [SITE.telegram, SITE.whatsapp],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        telephone: '+447308310816',
        email: SITE.email,
        availableLanguage: ['English']
      }
    ]
  };
}

function websiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE.origin}/#website`,
    url: SITE.origin,
    name: SITE.name,
    description:
      'Professional prop firm passing service for FTMO, FundedNext, The5ers, and FundingPips. Disciplined 1-phase and 2-phase challenge support with strict risk management.',
    publisher: { '@id': `${SITE.origin}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE.origin}/blogs?q={search_term_string}`,
      'query-input': 'required name=search_term_string'
    }
  };
}

function breadcrumbSchema(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.href.startsWith('http') ? item.href : `${SITE.origin}${item.href}`
    }))
  };
}

function faqSchema(faqs) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a
      }
    }))
  };
}

function renderBreadcrumbs(items) {
  return `<nav aria-label="Breadcrumb">
  <ol class="breadcrumbs">
    ${items
      .map((item, idx) =>
        idx === items.length - 1
          ? `<li aria-current="page">${escHtml(item.name)}</li>`
          : `<li><a href="${escHtml(item.href)}">${escHtml(item.name)}</a></li>`
      )
      .join('')}
  </ol>
</nav>`;
}

function renderLayout({
  title,
  description,
  keywords,
  canonicalPath,
  activeNav,
  ogType = 'website',
  ogImage = SITE.defaultOgImage,
  ogImageAlt = 'Prop Firm Passing Service — London Institutional Trading Desk',
  schemaGraph = [],
  showProgressBar = false,
  robotsMeta = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  extraScripts = '',
  bodyHtml
}) {
  const canonicalUrl = canonicalPath === '/' ? `${SITE.origin}/` : `${SITE.origin}${canonicalPath}`;
  const absOgImage = ogImage.startsWith('http') ? ogImage : `${SITE.origin}${ogImage}`;
  const isOgCover = ogImage.includes('og-cover');
  const ogW = isOgCover ? 1200 : 1344;
  const ogH = isOgCover ? 630 : 756;
  const fullGraph = [organizationSchema(), websiteSchema(), ...schemaGraph];
  const jsonLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': fullGraph });

  const navLinksHtml = NAV_ITEMS.map((item) => {
    const isCurrent = item.href === activeNav;
    return `<a href="${item.href}"${isCurrent ? ' aria-current="page"' : ''}>${escHtml(item.label)}</a>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}">
  <meta name="keywords" content="${escHtml(keywords || 'prop firm passing service, FTMO challenge passing, FundedNext, The5ers, FundingPips, funded trading account')}">
  <meta name="robots" content="${escHtml(robotsMeta)}">
  <meta name="theme-color" content="#060709">
  <link rel="canonical" href="${escHtml(canonicalUrl)}">
  <link rel="alternate" type="application/rss+xml" title="Prop Firm Passing Service — Trading Insights RSS" href="${SITE.origin}/rss.xml">
  <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
  <link rel="manifest" href="/manifest.webmanifest">

  <!-- Open Graph -->
  <meta property="og:locale" content="en_GB">
  <meta property="og:type" content="${escHtml(ogType)}">
  <meta property="og:site_name" content="${escHtml(SITE.name)}">
  <meta property="og:title" content="${escHtml(title)}">
  <meta property="og:description" content="${escHtml(description)}">
  <meta property="og:url" content="${escHtml(canonicalUrl)}">
  <meta property="og:image" content="${escHtml(absOgImage)}">
  <meta property="og:image:width" content="${ogW}">
  <meta property="og:image:height" content="${ogH}">
  <meta property="og:image:alt" content="${escHtml(ogImageAlt)}">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escHtml(title)}">
  <meta name="twitter:description" content="${escHtml(description)}">
  <meta name="twitter:image" content="${escHtml(absOgImage)}">
  <meta name="twitter:image:alt" content="${escHtml(ogImageAlt)}">

  <!-- Institutional Typography -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="/assets/css/styles.css">
  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  ${showProgressBar ? '<div class="reading-progress" id="reading-progress" aria-hidden="true"></div>' : ''}

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand-logo" href="/" aria-label="PropFirmPass — Prop Firm Passing Service Home">
        <span class="brand-mark" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 64 64" fill="none">
            <rect x="13" y="38" width="6" height="14" rx="1.8" fill="#E0B93E"/>
            <rect x="23" y="31" width="6" height="21" rx="1.8" fill="#E0B93E"/>
            <rect x="33" y="25" width="6" height="27" rx="1.8" fill="#E0B93E"/>
            <rect x="43" y="18" width="6" height="34" rx="1.8" fill="#E0B93E"/>
            <path d="M13 31L27 22L35 25.5L49 12" stroke="#F5DC86" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M40.5 12H49V20.5" stroke="#F5DC86" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
        <span class="brand-text">
          <span class="brand-name">PropFirmPass</span>
          <span class="brand-sub">PROP FIRM PASSING</span>
        </span>
      </a>

      <nav class="primary-nav" aria-label="Main Navigation">
        ${navLinksHtml}
      </nav>

      <div class="header-actions">
        <a class="btn btn--outline btn--sm btn--telegram-hdr" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Telegram</a>
        <a class="btn btn--primary btn--sm btn--whatsapp-hdr" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">WhatsApp Us</a>
        <button class="mobile-toggle" id="mobile-menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-drawer">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <div class="mobile-drawer" id="mobile-drawer" aria-label="Mobile Navigation">
    <nav>${navLinksHtml}</nav>
    <div class="mobile-drawer-ctas">
      <a class="btn btn--primary btn--block" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text us on WhatsApp</a>
      <a class="btn btn--outline btn--block" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text us on Telegram</a>
    </div>
  </div>

  <main id="main-content">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand">
          <a class="brand-logo" href="/" aria-label="PropFirmPass — MyPropFirmPassingService.com">
            <span class="brand-mark" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 64 64" fill="none">
                <rect x="13" y="38" width="6" height="14" rx="1.8" fill="#E0B93E"/>
                <rect x="23" y="31" width="6" height="21" rx="1.8" fill="#E0B93E"/>
                <rect x="33" y="25" width="6" height="27" rx="1.8" fill="#E0B93E"/>
                <rect x="43" y="18" width="6" height="34" rx="1.8" fill="#E0B93E"/>
                <path d="M13 31L27 22L35 25.5L49 12" stroke="#F5DC86" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M40.5 12H49V20.5" stroke="#F5DC86" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </span>
            <span class="brand-text">
              <span class="brand-name">PropFirmPass</span>
              <span class="brand-sub">LONDON, UK</span>
            </span>
          </a>
          <div class="footer-direct-row">
            <a href="mailto:${SITE.email}">${escHtml(SITE.email)}</a>
            <a href="${SITE.phoneHref}">${escHtml(SITE.phoneDisplay)}</a>
            <a href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">@mypropfirmpassingservice</a>
          </div>
          <p>Disciplined 1-phase and 2-phase proprietary trading challenge support for FTMO, FundedNext, The5ers, FundingPips, and leading firms. Zero public login or sign-up required.</p>
        </div>

        <div class="footer-col">
          <h3>Navigation</h3>
          <ul class="footer-links">
            <li><a href="/">Home</a></li>
            <li><a href="/about">About Our Desk</a></li>
            <li><a href="/packages">Challenge Packages</a></li>
            <li><a href="/review">Client Reviews</a></li>
            <li><a href="/faq">Frequently Asked Questions</a></li>
            <li><a href="/blogs">Trading Insights &amp; Blogs</a></li>
            <li><a href="/contact">Contact Us</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>Pillar Policy Guides</h3>
          <ul class="footer-links">
            <li><a href="/policy">Policy &amp; Compliance Hub</a></li>
            <li><a href="${SITE.policyGuide1Path}">${escHtml(SITE.policyGuide1Title)}</a></li>
            <li><a href="${SITE.policyGuide2Path}">${escHtml(SITE.policyGuide2Title)}</a></li>
            <li><a href="/rss.xml">RSS Feed</a></li>
            <li><a href="/sitemap.xml">XML Sitemap</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>Direct Desk Contact</h3>
          <ul class="footer-links">
            <li><a href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">WhatsApp: ${escHtml(SITE.phoneDisplay)}</a></li>
            <li><a href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Telegram: @mypropfirmpassingservice</a></li>
            <li><a href="mailto:${SITE.email}">${escHtml(SITE.email)}</a></li>
            <li><span>${escHtml(SITE.location)}</span></li>
          </ul>
        </div>
      </div>

      <div class="footer-disclaimer">
        <strong>Risk Disclaimer:</strong> ${escHtml(SITE.disclaimer.replace(/^Risk Disclaimer:\s*/i, ''))} <strong>Zero public login or sign-up required.</strong>
      </div>

      <div class="footer-bottom">
        <span>&copy; 2026 MyPropFirmPassingService.com — All rights reserved.</span>
        <span>London, United Kingdom · Direct Consultation · Zero Login Required</span>
      </div>
    </div>
  </footer>

  <script src="/assets/js/main.js" defer></script>
  ${extraScripts}
  <!--Start of Tawk.to Script-->
  <script type="text/javascript">
  var Tawk_API=Tawk_API||{}, Tawk_LoadStart=new Date();
  (function(){
  var s1=document.createElement("script"),s0=document.getElementsByTagName("script")[0];
  s1.async=true;
  s1.src='https://embed.tawk.to/6a5564fcf9a2241d47e6e561/default';
  s1.charset='UTF-8';
  s1.setAttribute('crossorigin','*');
  s0.parentNode.insertBefore(s1,s0);
  })();
  </script>
  <!--End of Tawk.to Script-->
</body>
</html>`;
}

/* --------------------------------------------------------------------------
   Reusable UI Components
   -------------------------------------------------------------------------- */
function renderPackageCards(pkgs) {
  return `<div class="packages-grid">
  ${pkgs
    .map(
      (pkg) => `<article class="package-card${pkg.featured ? ' package-card--featured' : ''}" id="pkg-${pkg.id}">
    <span class="package-tier">${escHtml(pkg.tier)}</span>
    <h3>${escHtml(pkg.name)}</h3>
    <p class="package-sub">${escHtml(pkg.subtitle)}</p>
    <div class="package-price-row">
      <span class="package-price">${escHtml(pkg.price)}</span>
      <span class="package-unit">/ Package · ${escHtml(pkg.sizeRange)}</span>
    </div>
    <ul class="package-features">
      ${pkg.features.map((f) => `<li>${escHtml(f)}</li>`).join('')}
    </ul>
    <div class="package-actions">
      <a class="btn ${pkg.featured ? 'btn--brass' : 'btn--primary'} btn--block" href="${escHtml(waPackageLink(pkg))}" target="_blank" rel="noopener noreferrer">Start via WhatsApp</a>
      <a class="btn ${pkg.featured ? 'btn--ghost-light' : 'btn--outline'} btn--block" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Message on Telegram</a>
    </div>
  </article>`
    )
    .join('\n')}
</div>`;
}

function renderEstimator() {
  return `<div class="estimator-panel" id="challenge-estimator">
  <div class="estimator-grid">
    <div>
      <span class="eyebrow">Instant Evaluation Planner · Zero Sign-Up</span>
      <h3 style="font-size:1.6rem;margin-bottom:0.5rem;">Calculate Your Risk Cushion &amp; Package</h3>
      <p>Select your target proprietary firm, evaluation account size, and challenge model to preview standard daily/max drawdown ceilings and message our desk directly.</p>
      <div class="estimator-controls">
        <div class="field-group">
          <label for="est-firm">Proprietary Firm</label>
          <select id="est-firm" class="field-select">
            <option value="FTMO">FTMO</option>
            <option value="FundedNext">FundedNext</option>
            <option value="The5ers">The5ers</option>
            <option value="FundingPips">FundingPips</option>
            <option value="Other Leading Firm">Other Leading Firm</option>
          </select>
        </div>
        <div class="field-group">
          <label for="est-size">Evaluation Account Size</label>
          <select id="est-size" class="field-select">
            <option value="5000">$5,000</option>
            <option value="10000">$10,000</option>
            <option value="25000">$25,000</option>
            <option value="50000">$50,000</option>
            <option value="100000" selected>$100,000</option>
            <option value="200000">$200,000</option>
            <option value="300000">$300,000</option>
            <option value="500000">$500,000</option>
            <option value="1000000">$1,000,000</option>
          </select>
        </div>
        <div class="field-group" style="grid-column: 1 / -1;">
          <label for="est-phase">Challenge Format</label>
          <select id="est-phase" class="field-select">
            <option value="2-Phase Evaluation">2-Phase Standard Evaluation (8–10% + 5%)</option>
            <option value="1-Phase Evaluation">1-Phase Single-Step Evaluation (10%)</option>
          </select>
        </div>
      </div>
    </div>
    <div class="estimator-summary">
      <div class="estimator-summary-grid">
        <div>
          <div class="est-stat-label">Recommended Tier</div>
          <div class="est-stat-val" id="est-out-package">Professional (100K)</div>
        </div>
        <div>
          <div class="est-stat-label">Transparent Pricing</div>
          <div class="est-stat-val" id="est-out-fee">$200 + 15% payout</div>
        </div>
        <div>
          <div class="est-stat-label">Typical Daily Buffer</div>
          <div class="est-stat-val" id="est-out-daily">$5,000 (5%)</div>
        </div>
        <div>
          <div class="est-stat-label">Typical Max Drawdown</div>
          <div class="est-stat-val" id="est-out-max">$10,000 (10%)</div>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:0.75rem;">
        <a id="est-wa-cta" class="btn btn--brass" style="flex:1;" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Send Plan on WhatsApp</a>
        <a id="est-tg-cta" class="btn btn--ghost-light" style="flex:1;" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Open Telegram Desk</a>
      </div>
    </div>
  </div>
</div>`;
}

function renderPolicyGuidesSection(headingLevel = 'h2') {
  const Tag = headingLevel;
  return `<div class="guide-feature-grid">
  ${POLICY_GUIDES.map(
    (g, idx) => `<article class="guide-card">
    <a class="guide-card-media" href="${g.path}">
      ${renderPicture(g.image, g.imageAlt, { width: 1344, height: 756 })}
    </a>
    <div class="guide-card-body">
      <span class="eyebrow">Pillar Guide 0${idx + 1} · ${escHtml(g.readTime)}</span>
      <${Tag === 'h2' ? 'h3' : 'h2'}><a href="${g.path}">${escHtml(g.title)}</a></${Tag === 'h2' ? 'h3' : 'h2'}>
      <p>${escHtml(g.summary)}</p>
      <a class="text-link" href="${g.path}">Read full guide &rarr;</a>
    </div>
  </article>`
  ).join('\n')}
</div>`;
}

function renderFaqList(items, openFirst = true) {
  return `<div class="faq-list">
  ${items
    .map(
      (item, idx) => `<div class="faq-item" data-open="${openFirst && idx === 0 ? 'true' : 'false'}">
    <button class="faq-trigger" type="button" aria-expanded="${openFirst && idx === 0 ? 'true' : 'false'}" id="faq-q-${idx + 1}">
      <span>${escHtml(item.q)}</span>
      <span class="faq-icon" aria-hidden="true">+</span>
    </button>
    <div class="faq-panel" role="region" aria-labelledby="faq-q-${idx + 1}">
      <p>${escHtml(item.a)}</p>
    </div>
  </div>`
    )
    .join('\n')}
</div>`;
}

function renderCtaBand() {
  return `<section class="section">
  <div class="container">
    <div class="cta-band">
      <div>
        <span class="eyebrow">Direct London Support · Zero Sign-Up Required</span>
        <h2>Ready to Approach Your Next Prop Firm Challenge With Discipline?</h2>
        <p>Share your chosen proprietary firm (FTMO, FundedNext, The5ers, FundingPips) and account size directly with our specialists. Transparent pricing, strict drawdown control, and immediate human replies.</p>
      </div>
      <div class="cta-actions">
        <a class="btn btn--primary btn--lg" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text us on WhatsApp</a>
        <a class="btn btn--outline btn--lg" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text us on Telegram</a>
      </div>
    </div>
  </div>
</section>`;
}

function renderBlogCard(post, headingTag = 'h3') {
  const searchBlob = `${post.title} ${post.description} ${post.category} ${post.keywords}`.toLowerCase();
  return `<article class="blog-card" data-category="${escHtml(post.category.toLowerCase())}" data-search="${escHtml(searchBlob)}">
  <a class="blog-card-thumb" href="${post.url}">
    ${renderPicture(post.image, post.imageAlt, { width: 1344, height: 756 })}
  </a>
  <div class="blog-card-content">
    <div class="blog-meta">
      <span class="blog-cat">${escHtml(post.category)}</span>
      <span>&middot;</span>
      <time datetime="${escHtml(post.date)}">${escHtml(formatDateReadable(post.date))}</time>
      <span>&middot;</span>
      <span>${escHtml(post.readTime)}</span>
    </div>
    <${headingTag}><a href="${post.url}">${escHtml(post.title)}</a></${headingTag}>
    <p class="blog-excerpt">${escHtml(post.description)}</p>
    <a class="text-link" href="${post.url}">Read full article &rarr;</a>
  </div>
</article>`;
}

/* --------------------------------------------------------------------------
   Build Core Pages
   -------------------------------------------------------------------------- */
function buildHomePage(posts) {
  const featuredPackages = PACKAGES.slice(0, 3);
  const latestPosts = posts.slice(0, 6);
  const featuredTestimonials = TESTIMONIALS.slice(0, 3);

  const offerCatalogSchema = {
    '@type': 'Service',
    name: 'Professional Prop Firm Challenge Passing Service',
    provider: { '@id': `${SITE.origin}/#organization` },
    serviceType: 'Proprietary Trading Evaluation Support',
    areaServed: 'Worldwide',
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Prop Firm Passing Service Packages',
      itemListElement: PACKAGES.map((p) => ({
        '@type': 'Offer',
        name: `${p.name} (${p.sizeRange})`,
        price: p.priceNumeric,
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        url: `${SITE.origin}/packages#pkg-${p.id}`
      }))
    }
  };

  const bodyHtml = `
<section class="hero">
  <div class="hero-backdrop" aria-hidden="true">
    <img src="/assets/images/hero-trading-desk.webp" alt="" width="1344" height="756" loading="eager" decoding="async">
  </div>
  <div class="container hero-grid">
    <div>
      <span class="hero-eyebrow">FTMO &nbsp;&middot;&nbsp; FUNDEDNEXT &nbsp;&middot;&nbsp; THE5ERS &nbsp;&middot;&nbsp; FUNDINGPIPS</span>
      <h1 class="hero-title">Professional Prop Firm Passing Service</h1>
      <p class="hero-lead">Disciplined 1-phase and 2-phase challenge support backed by strict drawdown control, structured execution, and direct human communication. Zero login or sign-up required.</p>
      <div class="hero-ctas">
        <a class="btn btn--primary btn--lg" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text us on WhatsApp</a>
        <a class="btn btn--outline btn--lg" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text us on Telegram</a>
      </div>
      <div class="hero-meta-strip">
        <span class="hero-meta-item">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="20 6 9 17 4 12"/></svg>
          Zero Login or Sign-Up
        </span>
        <span class="hero-meta-item">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="20 6 9 17 4 12"/></svg>
          $2K to $1M Allocations
        </span>
        <span class="hero-meta-item">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="20 6 9 17 4 12"/></svg>
          Strict Drawdown Control
        </span>
      </div>
    </div>
    <div class="hero-media">
      <div class="hero-frame">
        ${renderPicture('/assets/images/hero-trading-desk.jpg', 'London proprietary trading desk overlooking City of London skyline with dual monitors displaying disciplined market structure and steady equity curves', { width: 1344, height: 756, priority: true })}
        <div class="hero-caption-bar">
          <span>London Risk Desk · Direct Support</span>
          <strong>$50–$3,000 · 15% Split</strong>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="metrics-band" aria-label="Service track record">
  <div class="container metrics-grid">
    <div class="metric-item">
      <div class="metric-value">5+</div>
      <div class="metric-label">Years Trading Experience</div>
    </div>
    <div class="metric-item">
      <div class="metric-value">15+</div>
      <div class="metric-label">Prop Firms Supported</div>
    </div>
    <div class="metric-item">
      <div class="metric-value">350+</div>
      <div class="metric-label">Funded Accounts Supported</div>
    </div>
    <div class="metric-item">
      <div class="metric-value">200+</div>
      <div class="metric-label">Successful Challenges</div>
    </div>
  </div>
</section>

<section class="firms-strip" aria-label="Supported proprietary trading firms">
  <div class="container firms-inner">
    <span class="firms-label">Supported Firms</span>
    <ul class="firms-list">
      <li>FTMO</li>
      <li>FundedNext</li>
      <li>The5ers</li>
      <li>FundingPips</li>
      <li>Alpha Capital</li>
      <li>E8 Markets</li>
    </ul>
  </div>
</section>

<section class="section">
  <div class="container split-grid">
    <div>
      <span class="eyebrow">About Our Service</span>
      <h2 class="section-title">Built for Consistency, Not Gambling</h2>
      <p class="section-lead">We help traders navigate 1-phase and 2-phase proprietary trading evaluations with calm, rule-compliant execution. Every plan begins with your firm’s daily drawdown ceiling, news restrictions, and minimum trading days.</p>
      <div class="pillars-grid">
        <div class="pillar-card">
          <span class="pillar-num">01</span>
          <h3>1-Phase &amp; 2-Phase Structure</h3>
          <p>Tailored risk calibration for single-step trailing and two-step static evaluations.</p>
        </div>
        <div class="pillar-card">
          <span class="pillar-num">02</span>
          <h3>Drawdown Discipline</h3>
          <p>Daily &amp; max loss buffers monitored continuously across balance and floating equity.</p>
        </div>
        <div class="pillar-card">
          <span class="pillar-num">03</span>
          <h3>Multi-Firm Rule Expertise</h3>
          <p>Up-to-date compliance across FTMO, FundedNext, The5ers, FundingPips &amp; leading desks.</p>
        </div>
        <div class="pillar-card">
          <span class="pillar-num">04</span>
          <h3>Zero-Login Direct Desk</h3>
          <p>No sign-up walls or portals—direct human support on WhatsApp, Telegram &amp; email.</p>
        </div>
      </div>
      <div style="margin-top:1.85rem;display:flex;flex-wrap:wrap;gap:0.85rem;">
        <a class="btn btn--primary" href="/about">Explore Our Methodology</a>
        <a class="btn btn--outline" href="${SITE.policyGuide1Path}">Read Full Pillar Guide</a>
      </div>
    </div>
    <div class="editorial-photo">
      ${renderPicture('/assets/images/about-risk-strategy.jpg', 'Senior London trading strategist auditing prop firm drawdown metrics and candlestick market structure', { width: 1152, height: 864 })}
    </div>
  </div>
</section>

<section class="section section--surface" id="packages-preview">
  <div class="container">
    <div class="section-header section-header--split">
      <div>
        <span class="eyebrow">Transparent Pricing · Zero Login Friction</span>
        <h2 class="section-title">Prop Firm Passing Service Packages</h2>
        <p class="section-lead">Start directly via WhatsApp or Telegram without creating a website account. Upfront fee plus 15% commission aligned with funded payouts.</p>
      </div>
      <a class="btn btn--outline" href="/packages">View All 6 Tiers ($2K – $1M) &rarr;</a>
    </div>
    ${renderPackageCards(featuredPackages)}
    ${renderEstimator()}
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-header section-header--split">
      <div>
        <span class="eyebrow">Essential Policy &amp; Strategy Handbooks</span>
        <h2 class="section-title">In-Depth Guides to Funded Trading Challenges</h2>
        <p class="section-lead">Review our two cornerstone guides covering prop firm evaluation rules, drawdown preservation, capital sizing, and responsible compliance before beginning.</p>
      </div>
      <a class="btn btn--outline" href="/policy">Open Policy Hub &rarr;</a>
    </div>
    ${renderPolicyGuidesSection('h2')}
  </div>
</section>

<section class="section section--subtle">
  <div class="container">
    <div class="section-header section-header--center">
      <span class="eyebrow">Why Traders Choose Our London Desk</span>
      <h2 class="section-title">Six Institutional Standards That Protect Your Evaluation</h2>
      <p class="section-lead">Passing a challenge is only meaningful if the trading habits behind it respect firm terms and preserve long-term funded payout eligibility.</p>
    </div>
    <div class="grid-3">
      <article class="feature-card">
        <span class="feature-num">01 · EXPERIENCE</span>
        <h3>Experienced Trading Team</h3>
        <p>Over 5 years navigating live FX majors, Gold (XAU/USD), and equity indices inside strict prop firm drawdown structures.</p>
      </article>
      <article class="feature-card">
        <span class="feature-num">02 · RISK CONTROL</span>
        <h3>Drawdown-First Sizing</h3>
        <p>Position size is derived strictly from daily loss limits and ATR volatility so a normal losing streak never breaches your account.</p>
      </article>
      <article class="feature-card">
        <span class="feature-num">03 · COMPLIANCE</span>
        <h3>Zero Banned HFT Bots</h3>
        <p>We avoid prohibited latency arbitrage, tick scalping, and toxic grid systems that trigger payout rejections during firm audits.</p>
      </article>
      <article class="feature-card">
        <span class="feature-num">04 · COVERAGE</span>
        <h3>FTMO, FundedNext &amp; More</h3>
        <p>Dedicated rule checklists for 15+ proprietary trading firms across MT4, MT5, cTrader, and Match-Trader environments.</p>
      </article>
      <article class="feature-card">
        <span class="feature-num">05 · ACCESSIBILITY</span>
        <h3>Direct Messaging Support</h3>
        <p>Instant onboarding and clear progress updates directly on Telegram or WhatsApp—zero login accounts or ticket queues.</p>
      </article>
      <article class="feature-card">
        <span class="feature-num">06 · HONESTY</span>
        <h3>Realistic Expectations</h3>
        <p>We never promise guaranteed funding or guaranteed payouts. Every client receives honest risk disclosure from day one.</p>
      </article>
    </div>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header section-header--split">
      <div>
        <span class="eyebrow">Client Feedback</span>
        <h2 class="section-title">What Traders Say About Our Support</h2>
        <p class="section-lead">Verified feedback highlighting communication clarity, structured risk budgeting, and disciplined evaluation execution.</p>
      </div>
      <a class="btn btn--outline" href="/review">Read All Reviews &rarr;</a>
    </div>
    <div class="testimonial-grid">
      ${featuredTestimonials
        .map(
          (t) => `<article class="testimonial-card">
        <div class="stars" aria-label="5 out of 5 stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
        <p class="testimonial-quote">&ldquo;${escHtml(t.quote)}&rdquo;</p>
        <div class="testimonial-author">
          <span class="author-avatar" aria-hidden="true">${escHtml(t.initials)}</span>
          <div>
            <div class="author-name">${escHtml(t.name)} — ${escHtml(t.location)}</div>
            <div class="author-role">${escHtml(t.role)}</div>
          </div>
        </div>
      </article>`
        )
        .join('\n')}
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-header section-header--center">
      <span class="eyebrow">Questions &amp; Answers</span>
      <h2 class="section-title">Frequently Asked Questions</h2>
      <p class="section-lead">Clear answers on supported firms, challenge timelines, daily drawdown protection, pricing, and direct zero-login onboarding.</p>
    </div>
    ${renderFaqList(FAQS.slice(0, 8), true)}
    <div style="text-align:center;margin-top:2rem;">
      <a class="btn btn--outline" href="/faq">View All Frequently Asked Questions &rarr;</a>
    </div>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header section-header--split">
      <div>
        <span class="eyebrow">Prop Firm Trading Insights · 34 In-Depth Articles</span>
        <h2 class="section-title">Latest Prop Firm Challenge Guides &amp; Analysis</h2>
        <p class="section-lead">Actionable articles covering FTMO vs. FundedNext comparisons, daily drawdown formulas, Expert Advisor rules, and 2026 challenge blueprints.</p>
      </div>
      <a class="btn btn--primary" href="/blogs">Browse All ${posts.length} Blogs &rarr;</a>
    </div>
    <div class="blog-grid">
      ${latestPosts.map((p) => renderBlogCard(p, 'h3')).join('\n')}
    </div>
  </div>
</section>

${renderCtaBand()}
`;

  writePage(
    'index.html',
    renderLayout({
      title: 'Prop Firm Passing Service | FTMO, FundedNext & The5ers Challenge Support',
      description:
        'Professional prop firm passing service for FTMO, FundedNext, The5ers & FundingPips. Disciplined 1-phase & 2-phase challenge support with strict risk control.',
      keywords:
        'prop firm passing service, pass prop firm challenge, FTMO passing service, FundedNext challenge support, The5ers, FundingPips, funded trading account',
      canonicalPath: '/',
      activeNav: '/',
      schemaGraph: [offerCatalogSchema, faqSchema(FAQS.slice(0, 8))],
      bodyHtml
    })
  );
}

function buildAboutPage() {
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'About', href: '/about' }
  ];
  const bodyHtml = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(crumbs)}
    <span class="eyebrow">About Our London Trading Desk</span>
    <h1>Disciplined Proprietary Trading Challenge Support for Traders Worldwide</h1>
    <p class="section-lead">We specialise in structured, risk-managed evaluation support across leading proprietary trading firms—combining 5+ years of institutional market discipline with transparent communication and zero account-portal friction.</p>
  </div>
</section>

<section class="section">
  <div class="container split-grid">
    <div>
      <span class="eyebrow">Our Philosophy</span>
      <h2 class="section-title">Capital Preservation Comes Before Profit Targets</h2>
      <p>Most traders who struggle with proprietary trading challenges do not lack technical analysis—they struggle under the mathematical asymmetry of a 4%–5% daily drawdown ceiling paired with an 8%–10% profit target.</p>
      <p>Our approach flips that equation. Before any trade is considered, we map the firm’s exact server reset rules, drawdown type (static balance vs. equity trailing), restricted economic releases, and consistency thresholds. Risk is sized conservatively so natural variance never jeopardises the evaluation.</p>
      <p>Whether you are preparing for a $10,000 Starter challenge or a $500,000 capital allocation, we communicate directly via Telegram, WhatsApp, and email—with honest risk disclosures and zero false guarantees.</p>
      <div style="margin-top:1.75rem;display:flex;flex-wrap:wrap;gap:0.85rem;">
        <a class="btn btn--primary" href="/packages">Explore Service Packages</a>
        <a class="btn btn--outline" href="${SITE.policyGuide2Path}">Read Smarter Approach Guide</a>
      </div>
    </div>
    <div class="editorial-photo">
      ${renderPicture('/assets/images/about-risk-strategy.jpg', 'London proprietary trading advisor reviewing risk parameters and chart execution metrics', { width: 1152, height: 864, priority: true })}
    </div>
  </div>
</section>

<section class="metrics-band">
  <div class="container metrics-grid">
    <div class="metric-item">
      <div class="metric-value">5+</div>
      <div class="metric-label">Years Market Experience</div>
    </div>
    <div class="metric-item">
      <div class="metric-value">15+</div>
      <div class="metric-label">Prop Firms Supported</div>
    </div>
    <div class="metric-item">
      <div class="metric-value">350+</div>
      <div class="metric-label">Funded Accounts Supported</div>
    </div>
    <div class="metric-item">
      <div class="metric-value">200+</div>
      <div class="metric-label">Completed Evaluations</div>
    </div>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header">
      <span class="eyebrow">Governance &amp; Further Reading</span>
      <h2 class="section-title">Read Our Core Policy &amp; Strategy Guides</h2>
    </div>
    ${renderPolicyGuidesSection('h2')}
  </div>
</section>
${renderCtaBand()}`;

  writePage(
    'about/index.html',
    renderLayout({
      title: 'About Our Prop Firm Passing Service | London Risk Desk',
      description:
        'Learn how PropFirmPass supports FTMO, FundedNext, The5ers & FundingPips challenges with 5+ years institutional discipline, drawdown control & transparency.',
      canonicalPath: '/about',
      activeNav: '/about',
      schemaGraph: [
        { '@type': 'AboutPage', name: 'About Prop Firm Passing Service', url: `${SITE.origin}/about` },
        breadcrumbSchema(crumbs)
      ],
      bodyHtml
    })
  );
}

function buildPackagesPage() {
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'Packages', href: '/packages' }
  ];
  const offerSchema = {
    '@type': 'OfferCatalog',
    name: 'Prop Firm Passing Service Packages',
    itemListElement: PACKAGES.map((p) => ({
      '@type': 'Offer',
      name: `${p.name} (${p.sizeRange})`,
      description: p.subtitle,
      price: p.priceNumeric,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${SITE.origin}/packages#pkg-${p.id}`
    }))
  };

  const bodyHtml = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(crumbs)}
    <span class="eyebrow">Transparent Pricing · Direct Onboarding · Zero Login</span>
    <h1>Prop Firm Passing Service Packages ($2K – $1M)</h1>
    <p class="section-lead">Choose the package aligned with your evaluation capital size. No website registration or login is required—click WhatsApp or Telegram on any tier to confirm firm rules and start immediately.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <h2 class="sr-only">All Six Challenge Packages and Evaluation Risk Planner</h2>
    ${renderPackageCards(PACKAGES)}
    ${renderEstimator()}
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header">
      <span class="eyebrow">Clear Comparison</span>
      <h2 class="section-title">Account Size, Risk Parameters &amp; Commission Matrix</h2>
      <p class="section-lead">All packages include firm-specific drawdown compliance checks, 1-phase or 2-phase support, and a flat 15% commission on realised funded payouts.</p>
    </div>
    <div class="table-scroll prose">
      <table>
        <thead>
          <tr>
            <th>Package Tier</th>
            <th>Account Capital</th>
            <th>Upfront Fee</th>
            <th>Payout Commission</th>
            <th>Supported Phases</th>
            <th>Onboarding</th>
          </tr>
        </thead>
        <tbody>
          ${PACKAGES.map(
            (p) => `<tr>
            <td><strong>${escHtml(p.name)}</strong></td>
            <td>${escHtml(p.sizeRange)}</td>
            <td><strong>${escHtml(p.price)}</strong></td>
            <td>15% on funded payouts</td>
            <td>1-Phase &amp; 2-Phase</td>
            <td><a href="${escHtml(waPackageLink(p))}" target="_blank" rel="noopener noreferrer">Direct WhatsApp</a></td>
          </tr>`
          ).join('')}
        </tbody>
      </table>
    </div>
    <div class="callout-box callout-box--disclaimer">
      <p>${escHtml(SITE.disclaimer)}</p>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-header">
      <span class="eyebrow">Before You Choose a Tier</span>
      <h2 class="section-title">Review Our Essential Funded Challenge Guides</h2>
    </div>
    ${renderPolicyGuidesSection('h2')}
  </div>
</section>`;

  writePage(
    'packages/index.html',
    renderLayout({
      title: 'Prop Firm Passing Packages ($50–$3,000) | 2K–1M Support',
      description:
        'Transparent prop firm passing packages from $50 (Starter 2K–10K) to $3,000 (Elite 1M) plus 15% payout split. Start directly via WhatsApp—zero login needed.',
      canonicalPath: '/packages',
      activeNav: '/packages',
      schemaGraph: [offerSchema, breadcrumbSchema(crumbs)],
      bodyHtml
    })
  );
}

function buildFaqPage() {
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'FAQ', href: '/faq' }
  ];
  const bodyHtml = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(crumbs)}
    <span class="eyebrow">Frequently Asked Questions</span>
    <h1>Everything You Need to Know Before Starting Your Prop Firm Challenge</h1>
    <p class="section-lead">Straightforward, transparent answers covering supported prop firms, realistic challenge timelines, drawdown protection, pricing, and zero-login onboarding.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    ${renderFaqList(FAQS, true)}
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header">
      <span class="eyebrow">Deep-Dive Documentation</span>
      <h2 class="section-title">Explore Our Pillar Policy &amp; Strategy Guides</h2>
    </div>
    ${renderPolicyGuidesSection('h2')}
  </div>
</section>
${renderCtaBand()}`;

  writePage(
    'faq/index.html',
    renderLayout({
      title: 'Prop Firm Passing Service FAQ & Risk Answers | PropFirmPass',
      description:
        'Clear answers to common prop firm passing questions: FTMO & FundedNext rules, realistic timelines, daily drawdown risk limits, pricing, and zero-login setup.',
      canonicalPath: '/faq',
      activeNav: '/faq',
      schemaGraph: [faqSchema(FAQS), breadcrumbSchema(crumbs)],
      bodyHtml
    })
  );
}

function buildReviewPage() {
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'Reviews', href: '/review' }
  ];
  const bodyHtml = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(crumbs)}
    <span class="eyebrow">Client Reviews &amp; Experience</span>
    <h1>What Funded Traders Say About Our Prop Firm Support</h1>
    <p class="section-lead">Independent client perspectives focused on what actually matters in proprietary trading: clear communication, realistic risk management, and disciplined adherence to firm rules.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="testimonial-grid">
      ${TESTIMONIALS.map(
        (t) => `<article class="testimonial-card">
        <div class="stars" aria-label="5 out of 5 stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
        <p class="testimonial-quote">&ldquo;${escHtml(t.quote)}&rdquo;</p>
        <div class="testimonial-author">
          <span class="author-avatar" aria-hidden="true">${escHtml(t.initials)}</span>
          <div>
            <div class="author-name">${escHtml(t.name)} — ${escHtml(t.location)}</div>
            <div class="author-role">${escHtml(t.role)}</div>
          </div>
        </div>
      </article>`
      ).join('\n')}
    </div>
    <div class="callout-box callout-box--disclaimer" style="margin-top:2.5rem;">
      <p><strong>Client Feedback Notice:</strong> Individual trading experiences reflect each trader’s account conditions, firm rules, and prevailing market volatility. Past results do not guarantee future evaluation outcomes or payouts.</p>
    </div>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header section-header--center">
      <span class="eyebrow">Common Questions</span>
      <h2 class="section-title">Quick Answers for Prospective Clients</h2>
    </div>
    ${renderFaqList(FAQS.slice(0, 6), false)}
  </div>
</section>
${renderCtaBand()}`;

  writePage(
    'review/index.html',
    renderLayout({
      title: 'Client Reviews & Testimonials | Prop Firm Passing Service',
      description:
        'Read verified client testimonials from FTMO, FundedNext, The5ers, and FundingPips traders who worked with our London prop firm challenge support desk.',
      canonicalPath: '/review',
      activeNav: '/review',
      schemaGraph: [breadcrumbSchema(crumbs)],
      bodyHtml
    })
  );
}

function buildContactPage() {
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'Contact', href: '/contact' }
  ];
  const bodyHtml = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(crumbs)}
    <span class="eyebrow">Direct London Support Desk · Zero Account Needed</span>
    <h1>Contact Our Prop Firm Passing Service Team</h1>
    <p class="section-lead">Reach a trading specialist directly on Telegram, WhatsApp, phone, or email. Share your preferred proprietary firm and account size—no website login or sign-up required.</p>
  </div>
</section>

<section class="section">
  <div class="container contact-grid">
    <div class="contact-card">
      <span class="eyebrow">Direct Channels</span>
      <h2 style="font-size:1.65rem;margin-bottom:0.5rem;">Speak With Us Directly</h2>
      <p>Average response time on Telegram and WhatsApp is under 15 minutes during London and New York trading hours.</p>
      <ul class="contact-list">
        <li>
          <span class="contact-label">Telegram (Fastest)</span>
          <a class="contact-value" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">@mypropfirmpassingservice</a>
        </li>
        <li>
          <span class="contact-label">WhatsApp &amp; Direct Phone</span>
          <a class="contact-value" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">${escHtml(SITE.phoneDisplay)}</a>
        </li>
        <li>
          <span class="contact-label">Email Desk</span>
          <a class="contact-value" href="mailto:${SITE.email}">${escHtml(SITE.email)}</a>
        </li>
        <li>
          <span class="contact-label">Office Location</span>
          <span class="contact-value">${escHtml(SITE.location)}</span>
        </li>
      </ul>
      <div style="display:flex;flex-direction:column;gap:0.65rem;margin-top:1.75rem;">
        <a class="btn btn--primary btn--block" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Open Telegram Chat</a>
        <a class="btn btn--brass btn--block" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Open WhatsApp Chat</a>
      </div>
    </div>

    <div class="form-card">
      <span class="eyebrow">Direct Inquiry Builder</span>
      <h2 style="font-size:1.65rem;margin-bottom:0.5rem;">Prepare Your Challenge Brief</h2>
      <p style="margin-bottom:1.35rem;">Fill out your challenge details below to generate a pre-formatted message ready to send via WhatsApp, Telegram, or Email—no registration required.</p>
      <form id="direct-contact-form" class="form-stack">
        <div class="form-row-2">
          <div class="field-group">
            <label for="cf-name">Your Name</label>
            <input id="cf-name" class="field-input" type="text" placeholder="e.g. Alex Morgan" required>
          </div>
          <div class="field-group">
            <label for="cf-email">Email Address</label>
            <input id="cf-email" class="field-input" type="email" placeholder="you@example.com" required>
          </div>
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label for="cf-firm">Prop Firm</label>
            <select id="cf-firm" class="field-select">
              <option value="FTMO">FTMO</option>
              <option value="FundedNext">FundedNext</option>
              <option value="The5ers">The5ers</option>
              <option value="FundingPips">FundingPips</option>
              <option value="Other Prop Firm">Other Prop Firm</option>
            </select>
          </div>
          <div class="field-group">
            <label for="cf-size">Account Size</label>
            <select id="cf-size" class="field-select">
              <option value="$5K - $10K (Starter)">$5K – $10K (Starter · $50)</option>
              <option value="$25K - $50K (Basic)">$25K – $50K (Basic · $100)</option>
              <option value="$100K (Professional)" selected>$100K (Professional · $200)</option>
              <option value="$200K - $300K (Advanced)">$200K – $300K (Advanced · $350)</option>
              <option value="$500K (Premium)">$500K (Premium · $800)</option>
              <option value="$1M (Elite)">$1M (Elite · $3,000)</option>
            </select>
          </div>
        </div>
        <div class="field-group">
          <label for="cf-message">Challenge Details (1-Phase / 2-Phase, Platform, Questions)</label>
          <textarea id="cf-message" class="field-textarea" rows="4" placeholder="Share your trading platform (MT4, MT5, cTrader), evaluation phase, and any specific questions..." required></textarea>
        </div>
        <button class="btn btn--primary btn--lg" type="submit">Prepare Direct Inquiry</button>
        <div id="cf-status" class="form-status" role="status" aria-live="polite"></div>
      </form>
    </div>
  </div>
</section>`;

  writePage(
    'contact/index.html',
    renderLayout({
      title: 'Contact Us — Telegram, WhatsApp & London Desk | Prop Firm Passing Service',
      description:
        'Contact MyPropFirmPassingService.com directly via Telegram, WhatsApp (+44 7308 310816), or email (Cityarts189@gmail.com) in London, UK. Zero sign-up required.',
      canonicalPath: '/contact',
      activeNav: '/contact',
      schemaGraph: [
        { '@type': 'ContactPage', name: 'Contact Prop Firm Passing Service', url: `${SITE.origin}/contact` },
        breadcrumbSchema(crumbs)
      ],
      bodyHtml
    })
  );
}

/* --------------------------------------------------------------------------
   Build Policy Hub & BOTH Pillar Policy Guide Pages
   -------------------------------------------------------------------------- */
function buildPolicyPages(posts) {
  // 1. /policy hub
  const hubCrumbs = [
    { name: 'Home', href: '/' },
    { name: 'Policy Guides', href: '/policy' }
  ];
  const hubBody = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(hubCrumbs)}
    <span class="eyebrow">Policy, Compliance &amp; Pillar Handbooks</span>
    <h1>Proprietary Trading Policies, Risk Standards &amp; Pillar Guides</h1>
    <p class="section-lead">Complete documentation covering our risk management standards, firm-compliance expectations, and both in-depth funded trading challenge guides.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-header">
      <span class="eyebrow">Featured Pillar Resources</span>
      <h2 class="section-title">Official Funded Trading Challenge Guides</h2>
    </div>
    ${renderPolicyGuidesSection('h2')}
  </div>
</section>

<section class="section section--surface">
  <div class="container container--narrow prose">
    <span class="eyebrow">Governance &amp; Transparency</span>
    <h2>Service Standards &amp; Risk Disclosure</h2>
    <p>MyPropFirmPassingService.com operates on strict transparency regarding financial risk, fee structure, and proprietary trading firm compliance:</p>
    <ul>
      <li><strong>No Guaranteed Outcomes:</strong> Financial markets carry inherent volatility. No trading service can guarantee passing an evaluation, obtaining funding, generating profits, or receiving withdrawals.</li>
      <li><strong>Firm Terms Verification:</strong> Every proprietary firm maintains independent terms of service covering drawdown calculations, news trading, weekend holding, and third-party assistance. Clients are responsible for reviewing their chosen firm’s current official rules.</li>
      <li><strong>Zero Login / Data Minimisation:</strong> We do not maintain public sign-up portals or store unnecessary personal account profiles on this website. All consultations take place directly over Telegram, WhatsApp, or email.</li>
      <li><strong>Clear Fee Disclosure:</strong> Service fees ($50 to $3,000 by capital tier) and the 15% funded payout commission are disclosed openly on our <a href="/packages">Packages page</a> prior to any commitment.</li>
    </ul>
    <div class="callout-box callout-box--disclaimer">
      <p>${escHtml(SITE.disclaimer)}</p>
    </div>
  </div>
</section>
${renderCtaBand()}`;

  writePage(
    'policy/index.html',
    renderLayout({
      title: 'Policy, Compliance & Funded Challenge Guides | Prop Firm Passing Service',
      description:
        'Read our risk disclosure, prop firm compliance standards, and both complete pillar guides to passing funded trading challenges responsibly.',
      canonicalPath: '/policy',
      activeNav: '/policy',
      schemaGraph: [breadcrumbSchema(hubCrumbs)],
      bodyHtml: hubBody
    })
  );

  // 2. Both Pillar Guide Pages at EXACT required URLs
  POLICY_GUIDES.forEach((guide, idx) => {
    const otherGuide = POLICY_GUIDES[idx === 0 ? 1 : 0];
    const { html, toc } = parseMarkdown(guide.markdown);
    const crumbs = [
      { name: 'Home', href: '/' },
      { name: 'Policy Guides', href: '/policy' },
      { name: guide.shortTitle, href: guide.path }
    ];
    const relatedBlogs = posts.slice(idx * 3, idx * 3 + 3);

    const articleSchema = {
      '@type': 'Article',
      headline: guide.title,
      description: guide.description,
      image: `${SITE.origin}${guide.image}`,
      datePublished: guide.datePublished,
      dateModified: guide.dateModified,
      author: { '@type': 'Organization', name: SITE.name, url: SITE.origin },
      publisher: { '@id': `${SITE.origin}/#organization` },
      mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE.origin}${guide.path}` }
    };

    const bodyHtml = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(crumbs)}
    <span class="eyebrow">Pillar Policy Guide · Updated 28 Dec 2026 · ${escHtml(guide.readTime)}</span>
    <h1>${escHtml(guide.title)}</h1>
    <p class="section-lead">${escHtml(guide.summary)}</p>
  </div>
</section>

<section class="section">
  <div class="container article-layout">
    <article>
      <div class="article-cover">
        ${renderPicture(guide.image, guide.imageAlt, { width: 1344, height: 756, priority: true })}
      </div>
      <div class="article-byline">
        <span><strong>Published by:</strong> Prop Firm Passing Service Editorial Desk (London, UK)</span>
        <span><strong>Updated:</strong> <time datetime="${guide.dateModified}">28 Dec 2026</time></span>
        <span><strong>Reading Time:</strong> ${escHtml(guide.readTime)}</span>
      </div>
      <div class="prose">
        ${html}
        <div class="callout-box callout-box--disclaimer">
          <p>${escHtml(SITE.disclaimer)}</p>
        </div>
      </div>

      <div class="callout-box" style="margin-top:2.5rem;">
        <span class="eyebrow" style="margin-bottom:0.4rem;">Companion Pillar Guide</span>
        <h3 style="font-size:1.25rem;margin-bottom:0.45rem;"><a href="${otherGuide.path}">${escHtml(otherGuide.title)}</a></h3>
        <p style="margin-bottom:0.75rem;">${escHtml(otherGuide.summary)}</p>
        <a class="text-link" href="${otherGuide.path}">Read Companion Guide &rarr;</a>
      </div>
    </article>

    <aside class="article-sidebar" aria-label="Guide navigation and consultation">
      <div class="toc-box">
        <div class="toc-title">On This Page</div>
        <ul class="toc-list">
          ${toc.map((h) => `<li><a href="#${h.id}">${escHtml(h.title)}</a></li>`).join('')}
        </ul>
      </div>
      <div class="sidebar-cta">
        <h3>Discuss Your Challenge</h3>
        <p>Zero login needed. Share your firm and account size directly with our London desk.</p>
        <div style="display:flex;flex-direction:column;gap:0.55rem;">
          <a class="btn btn--brass btn--sm btn--block" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text on Telegram</a>
          <a class="btn btn--ghost-light btn--sm btn--block" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text on WhatsApp</a>
          <a class="btn btn--ghost-light btn--sm btn--block" href="/packages">View Packages</a>
        </div>
      </div>
    </aside>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header section-header--split">
      <div>
        <span class="eyebrow">Related Insights</span>
        <h2 class="section-title">Further Reading From Our Blog</h2>
      </div>
      <a class="btn btn--outline" href="/blogs">View All ${posts.length} Blogs &rarr;</a>
    </div>
    <div class="blog-grid">
      ${relatedBlogs.map((p) => renderBlogCard(p, 'h3')).join('\n')}
    </div>
  </div>
</section>`;

    writePage(
      `policy/${guide.slug}/index.html`,
      renderLayout({
        title: formatSeoTitle(guide.metaTitle),
        description: guide.description,
        keywords: guide.keywords,
        canonicalPath: guide.path,
        activeNav: '/policy',
        ogType: 'article',
        ogImage: guide.image,
        ogImageAlt: guide.imageAlt,
        showProgressBar: true,
        schemaGraph: [articleSchema, breadcrumbSchema(crumbs)],
        bodyHtml
      })
    );
  });
}

/* --------------------------------------------------------------------------
   Build Blogs Index (/blogs with ?page=2 support) & All 34 Blog Detail Pages
   -------------------------------------------------------------------------- */
function buildBlogPages(posts) {
  const categories = Array.from(new Set(posts.map((p) => p.category))).sort();
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'Blogs', href: '/blogs' }
  ];

  const blogListSchema = {
    '@type': 'Blog',
    '@id': `${SITE.origin}/blogs#blog`,
    name: 'Prop Firm Trading Insights & Expert Guides',
    url: `${SITE.origin}/blogs`,
    description:
      'Complete library of 34 in-depth articles on prop firm passing services, FTMO & FundedNext rules, daily drawdown math, Expert Advisors, and funded account management.',
    publisher: { '@id': `${SITE.origin}/#organization` },
    blogPost: posts.map((p) => ({
      '@type': 'BlogPosting',
      headline: p.title,
      url: p.canonicalUrl,
      datePublished: p.date,
      dateModified: p.updated,
      image: `${SITE.origin}${p.image}`
    }))
  };

  const indexBody = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(crumbs)}
    <span class="eyebrow">Prop Firm Knowledge Library · ${posts.length} Expert Articles</span>
    <h1>Prop Firm Trading Insights &amp; Expert Guides</h1>
    <p class="section-lead">Comprehensive, research-backed guides on passing 1-phase and 2-phase evaluations, FTMO vs. FundedNext comparisons, daily drawdown rules, Expert Advisors, and disciplined risk management.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="blog-controls">
      <div class="filter-pills" role="group" aria-label="Filter articles by topic">
        <button class="filter-btn is-active" type="button" data-filter="all">All (${posts.length})</button>
        ${categories
          .map((cat) => `<button class="filter-btn" type="button" data-filter="${escHtml(cat.toLowerCase())}">${escHtml(cat)}</button>`)
          .join('')}
      </div>
      <div class="blog-search-wrap">
        <label for="blog-search-input" class="skip-link">Search blog articles</label>
        <input id="blog-search-input" class="field-input" type="search" placeholder="Search guides (FTMO, drawdown, EA)...">
      </div>
    </div>

    <div class="blog-grid" id="blog-posts-grid">
      ${posts.map((p) => renderBlogCard(p, 'h2')).join('\n')}
    </div>

    <nav class="pagination" aria-label="Blog pagination">
      <span class="pagination-status" id="pagination-status">Showing 1 to ${Math.min(20, posts.length)} of ${posts.length} articles</span>
      <div class="pagination-links" id="pagination-links">
        <a class="page-btn is-active" href="/blogs" aria-current="page">1</a>
        <a class="page-btn" href="/blogs?page=2">2</a>
      </div>
    </nav>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header">
      <span class="eyebrow">Cornerstone Policy Handbooks</span>
      <h2 class="section-title">Start With Our Two Essential Funded Challenge Guides</h2>
    </div>
    ${renderPolicyGuidesSection('h2')}
  </div>
</section>
${renderCtaBand()}`;

  writePage(
    'blogs/index.html',
    renderLayout({
      title: 'Prop Firm Trading Blogs & Challenge Guides (2026) | PropFirmPass',
      description:
        'Read all 34 prop firm trading guides: FTMO & FundedNext comparisons, daily drawdown rules, Expert Advisors, risk frameworks, and funded account strategies.',
      keywords:
        'prop firm blogs, how to pass prop firm challenge, FTMO guide 2026, prop firm daily drawdown rules, prop firm EA, funded trading guides',
      canonicalPath: '/blogs',
      activeNav: '/blog.html',
      schemaGraph: [blogListSchema, breadcrumbSchema(crumbs)],
      bodyHtml: indexBody
    })
  );

  // Individual Blog Detail Pages (/blog/<slug>/index.html)
  posts.forEach((post, index) => {
    const postCrumbs = [
      { name: 'Home', href: '/' },
      { name: 'Blogs', href: '/blogs' },
      { name: post.title, href: post.url }
    ];

    // Pick 3 related posts (prefer same category, then adjacent index)
    const sameCat = posts.filter((p) => p.slug !== post.slug && p.category === post.category);
    const others = posts.filter((p) => p.slug !== post.slug && p.category !== post.category);
    const related = [...sameCat, ...others].slice(0, 3);
    const prevPost = index > 0 ? posts[index - 1] : null;
    const nextPost = index < posts.length - 1 ? posts[index + 1] : null;

    const postingSchema = {
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      image: {
        '@type': 'ImageObject',
        url: `${SITE.origin}${post.image}`,
        width: 1344,
        height: 756
      },
      datePublished: post.date,
      dateModified: post.updated,
      wordCount: post.wordCount,
      articleSection: post.category,
      keywords: post.keywords,
      author: { '@type': 'Organization', name: `${SITE.name} Editorial Team`, url: SITE.origin },
      publisher: { '@id': `${SITE.origin}/#organization` },
      mainEntityOfPage: { '@type': 'WebPage', '@id': post.canonicalUrl }
    };

    const bodyHtml = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(postCrumbs)}
    <span class="eyebrow">${escHtml(post.category)} · ${escHtml(formatDateReadable(post.date))} · ${escHtml(post.readTime)}</span>
    <h1>${escHtml(post.title)}</h1>
    <p class="section-lead">${escHtml(post.description)}</p>
  </div>
</section>

<section class="section">
  <div class="container article-layout">
    <article>
      <div class="article-cover">
        ${renderPicture(post.image, post.imageAlt, { width: 1344, height: 756, priority: true })}
      </div>

      <div class="article-byline">
        <span><strong>Author:</strong> London Trading Research Desk</span>
        <span><strong>Published:</strong> <time datetime="${escHtml(post.date)}">${escHtml(formatDateReadable(post.date))}</time></span>
        <span><strong>Updated:</strong> <time datetime="${escHtml(post.updated)}">${escHtml(formatDateReadable(post.updated))}</time></span>
        <span><strong>Read Time:</strong> ${escHtml(post.readTime)}</span>
      </div>

      <div class="prose">
        ${post.html}
      </div>

      <div class="callout-box" style="margin-top:2.25rem;">
        <span class="eyebrow" style="margin-bottom:0.45rem;">Essential Policy &amp; Strategy Handbooks</span>
        <p style="margin-bottom:0.65rem;">Continue your preparation with our two flagship institutional guides:</p>
        <ul style="margin-left:1.2rem;display:flex;flex-direction:column;gap:0.45rem;">
          <li><a href="${SITE.policyGuide1Path}" style="font-weight:700;text-decoration:underline;color:var(--gold-400);">${escHtml(SITE.policyGuide1Title)}</a></li>
          <li><a href="${SITE.policyGuide2Path}" style="font-weight:700;text-decoration:underline;color:var(--gold-400);">${escHtml(SITE.policyGuide2Title)}</a></li>
        </ul>
      </div>

      <nav style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;margin-top:2rem;padding-top:1.5rem;border-top:1px solid var(--border-hairline);" aria-label="Adjacent articles">
        ${prevPost ? `<a class="text-link" href="${prevPost.url}">&larr; ${escHtml(prevPost.title.slice(0, 52))}${prevPost.title.length > 52 ? '…' : ''}</a>` : '<span></span>'}
        ${nextPost ? `<a class="text-link" href="${nextPost.url}">${escHtml(nextPost.title.slice(0, 52))}${nextPost.title.length > 52 ? '…' : ''} &rarr;</a>` : '<span></span>'}
      </nav>
    </article>

    <aside class="article-sidebar" aria-label="Article table of contents and consultation">
      ${
        post.toc.length > 0
          ? `<div class="toc-box">
        <div class="toc-title">Table of Contents</div>
        <ul class="toc-list">
          ${post.toc.map((h) => `<li><a href="#${h.id}">${escHtml(h.title)}</a></li>`).join('')}
        </ul>
      </div>`
          : ''
      }
      <div class="sidebar-cta">
        <h3>Need Structured Challenge Support?</h3>
        <p>Zero login or sign-up. Message our London desk directly with your firm and account tier.</p>
        <div style="display:flex;flex-direction:column;gap:0.55rem;">
          <a class="btn btn--brass btn--sm btn--block" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text on Telegram</a>
          <a class="btn btn--ghost-light btn--sm btn--block" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text on WhatsApp</a>
          <a class="btn btn--ghost-light btn--sm btn--block" href="/packages">View Packages ($50–$3K)</a>
        </div>
      </div>
    </aside>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header section-header--split">
      <div>
        <span class="eyebrow">Related Guides</span>
        <h2 class="section-title">Keep Reading</h2>
      </div>
      <a class="btn btn--outline" href="/blogs">Browse All ${posts.length} Articles &rarr;</a>
    </div>
    <div class="blog-grid">
      ${related.map((p) => renderBlogCard(p, 'h3')).join('\n')}
    </div>
  </div>
</section>`;

    writePage(
      `blog/${post.slug}/index.html`,
      renderLayout({
        title: formatSeoTitle(post.title),
        description: post.description,
        keywords: post.keywords,
        canonicalPath: post.url,
        activeNav: '/blog.html',
        ogType: 'article',
        ogImage: post.image,
        ogImageAlt: post.imageAlt,
        showProgressBar: true,
        schemaGraph: [postingSchema, breadcrumbSchema(postCrumbs)],
        bodyHtml
      })
    );
  });
}

/* --------------------------------------------------------------------------
   Technical SEO Outputs: robots.txt, sitemap.xml, rss.xml, posts.json
   -------------------------------------------------------------------------- */
function buildTechnicalSeoFiles(posts) {
  // 1. robots.txt
  const robotsTxt = `User-agent: *
Allow: /
Disallow: /user/

Sitemap: ${SITE.origin}/sitemap.xml
`;
  writePage('robots.txt', robotsTxt);

  // 2. sitemap.xml (All core pages + both policy guides + all 34 blog posts)
  const today = '2026-12-29';
  const staticUrls = [
    { loc: `${SITE.origin}/`, lastmod: today, changefreq: 'weekly', priority: '1.0' },
    { loc: `${SITE.origin}/packages`, lastmod: today, changefreq: 'weekly', priority: '0.95' },
    { loc: `${SITE.origin}/blogs`, lastmod: today, changefreq: 'daily', priority: '0.90' },
    { loc: `${SITE.origin}${SITE.policyGuide1Path}`, lastmod: today, changefreq: 'monthly', priority: '0.90' },
    { loc: `${SITE.origin}${SITE.policyGuide2Path}`, lastmod: today, changefreq: 'monthly', priority: '0.90' },
    { loc: `${SITE.origin}/policy`, lastmod: today, changefreq: 'monthly', priority: '0.80' },
    { loc: `${SITE.origin}/about`, lastmod: today, changefreq: 'monthly', priority: '0.80' },
    { loc: `${SITE.origin}/faq`, lastmod: today, changefreq: 'monthly', priority: '0.80' },
    { loc: `${SITE.origin}/review`, lastmod: today, changefreq: 'monthly', priority: '0.75' },
    { loc: `${SITE.origin}/contact`, lastmod: today, changefreq: 'monthly', priority: '0.80' }
  ];

  const blogUrls = posts.map((p) => ({
    loc: p.canonicalUrl,
    lastmod: p.updated || p.date,
    changefreq: 'monthly',
    priority: '0.85'
  }));

  const allUrls = [...staticUrls, ...blogUrls];
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
  .map(
    (u) => `  <url>
    <loc>${escXml(u.loc)}</loc>
    <lastmod>${escXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
  writePage('sitemap.xml', sitemapXml);

  // 3. rss.xml
  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escXml(SITE.name)} — Trading Insights &amp; Guides</title>
    <link>${SITE.origin}/blogs</link>
    <description>In-depth guides on prop firm passing services, FTMO, FundedNext, The5ers, FundingPips, daily drawdown protection, and funded trading strategies.</description>
    <language>en-gb</language>
    <lastBuildDate>${escXml(new Date().toUTCString())}</lastBuildDate>
    <atom:link href="${SITE.origin}/rss.xml" rel="self" type="application/rss+xml"/>
${posts
  .map(
    (p) => `    <item>
      <title>${escXml(p.title)}</title>
      <link>${escXml(p.canonicalUrl)}</link>
      <guid isPermaLink="true">${escXml(p.canonicalUrl)}</guid>
      <pubDate>${escXml(formatRssDate(p.date))}</pubDate>
      <category>${escXml(p.category)}</category>
      <description>${escXml(p.description)}</description>
    </item>`
  )
  .join('\n')}
  </channel>
</rss>
`;
  writePage('rss.xml', rssXml);

  // 4. posts.json
  const manifest = posts.map(({ html, toc, ...rest }) => rest);
  writePage('posts.json', JSON.stringify(manifest, null, 2) + '\n');

  return allUrls.length;
}

/* --------------------------------------------------------------------------
   Pages CMS + Cloudflare Pages Dynamic Templates (blog.html & post.html)
   -------------------------------------------------------------------------- */
function buildPagesCmsTemplates(posts) {
  const latest = posts[0];

  // 1. /blog (blog.html) — Dynamic posts.json card grid with SSR fallback
  const blogCrumbs = [
    { name: 'Home', href: '/' },
    { name: 'Blog', href: '/blog' }
  ];
  const blogCollectionSchema = {
    '@type': 'CollectionPage',
    name: 'PropFirmPass Blog — Prop Firm Challenge Guides & Risk Management',
    url: `${SITE.origin}/blog`,
    description:
      'Explore all prop firm passing guides, daily drawdown breakdowns, and 2026 firm comparisons dynamically powered by Markdown and Pages CMS.'
  };

  const blogHtmlBody = `
<section class="page-hero">
  <div class="container">
    ${renderBreadcrumbs(blogCrumbs)}
    <span class="eyebrow">Pages CMS Markdown Blog · <span id="dynamic-post-count">${posts.length}</span> Published Articles</span>
    <h1>Prop Firm Passing Blog &amp; Trading Insights</h1>
    <p class="section-lead">Browse our complete library of prop firm challenge strategies, daily drawdown playbooks, and 2026 firm comparisons—automatically updated from Markdown posts on every Cloudflare Pages deploy.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="blog-controls">
      <div class="filter-pills" id="dynamic-filter-pills" role="group" aria-label="Filter articles by category"></div>
      <div class="blog-search-wrap">
        <label for="dynamic-blog-search" class="skip-link">Search blog articles</label>
        <input type="search" id="dynamic-blog-search" class="field-input" placeholder="Search FTMO, drawdown, EA, FundedNext..." aria-label="Search blog articles">
      </div>
    </div>

    <div class="blog-grid" id="dynamic-blog-grid">
      ${posts
        .slice(0, 6)
        .map(
          (p) => `<article class="blog-card">
        <a class="blog-card-thumb" href="${p.url}">
          ${renderPicture(p.image, p.imageAlt, { width: 1344, height: 756 })}
        </a>
        <div class="blog-card-content">
          <div class="blog-meta">
            <span class="blog-cat">${escHtml(p.category)}</span>
            <span>&middot;</span>
            <time datetime="${escHtml(p.date)}">${escHtml(formatDateReadable(p.date))}</time>
            <span>&middot;</span>
            <span>${escHtml(p.readTime)}</span>
          </div>
          <h2><a href="${p.url}">${escHtml(p.title)}</a></h2>
          <p class="blog-excerpt">${escHtml(p.description)}</p>
          <a class="text-link" href="${p.url}">Read More &rarr;</a>
        </div>
      </article>`
        )
        .join('\n')}
    </div>

    <nav class="pagination" aria-label="Blog pagination">
      <span class="pagination-status" id="dynamic-pagination-status">Showing 1–${Math.min(20, posts.length)} of ${posts.length} articles</span>
      <div class="pagination-links" id="dynamic-pagination-links"></div>
    </nav>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header section-header--split">
      <div>
        <span class="eyebrow">Featured Pillar Handbooks</span>
        <h2 class="section-title">Essential Funded Challenge Guides</h2>
      </div>
      <a class="btn btn--outline" href="/policy">View Policy Hub &rarr;</a>
    </div>
    ${renderPolicyGuidesSection('h2')}
  </div>
</section>
${renderCtaBand()}`;

  writePage(
    'blog.html',
    renderLayout({
      title: 'Blog Archive — Prop Firm Passing Guides & Strategy | PropFirmPass',
      description:
        'Browse all prop firm passing guides, daily drawdown breakdowns, and 2026 firm comparisons dynamically powered by Markdown & Pages CMS on PropFirmPass.',
      keywords:
        'prop firm passing blog, FTMO challenge guides, FundedNext tips, The5ers evaluation, prop firm risk management articles',
      canonicalPath: '/blogs',
      activeNav: '/blog.html',
      schemaGraph: [blogCollectionSchema, breadcrumbSchema(blogCrumbs)],
      extraScripts: '<script src="/assets/js/blog-reader.js" defer></script>',
      bodyHtml: blogHtmlBody
    })
  );

  // 2. /post.html — Dynamic Markdown Article Reader Template
  const postCrumbs = [
    { name: 'Home', href: '/' },
    { name: 'Blog', href: '/blog.html' },
    { name: latest ? latest.title.slice(0, 48) + (latest.title.length > 48 ? '…' : '') : 'Article', href: '/post.html' }
  ];
  const postReaderHtml = `
<section class="page-hero">
  <div class="container">
    <nav aria-label="Breadcrumb">
      <ol class="breadcrumbs">
        <li><a href="/">Home</a></li>
        <li><a href="/blog.html">Blog</a></li>
        <li aria-current="page" id="md-post-crumb">${escHtml(postCrumbs[2].name)}</li>
      </ol>
    </nav>
    <span class="eyebrow" id="md-post-eyebrow">${escHtml(latest ? `${latest.category} · ${formatDateReadable(latest.date)} · ${latest.readTime}` : 'Prop Firm Passing Insights')}</span>
    <h1 id="md-post-title">${escHtml(latest ? latest.title : 'Prop Firm Trading Article')}</h1>
    <p class="section-lead" id="md-post-lead">${escHtml(latest ? latest.description : 'Loading Markdown article from content/posts/...')}</p>
  </div>
</section>

<section class="section">
  <div class="container article-layout">
    <article>
      <div class="article-cover">
        <img id="md-post-cover" src="${escHtml(latest ? latest.image : '/assets/images/blog/blog-challenge-guide.jpg')}" alt="${escHtml(latest ? latest.imageAlt : 'Prop firm trading analysis')}" width="1344" height="756" loading="eager" decoding="async">
      </div>

      <div class="article-byline">
        <span><strong>Author:</strong> London Trading Research Desk</span>
        <span><strong>Published:</strong> <time id="md-post-published">${escHtml(latest ? formatDateReadable(latest.date) : '')}</time></span>
        <span><strong>Updated:</strong> <time id="md-post-updated">${escHtml(latest ? formatDateReadable(latest.updated) : '')}</time></span>
        <span><strong>Read Time:</strong> <span id="md-post-readtime">${escHtml(latest ? latest.readTime : '')}</span></span>
      </div>

      <h2 class="sr-only">Article Overview</h2>
      <div class="prose" id="md-post-body">
        <p>Loading Markdown article&hellip;</p>
      </div>

      <div class="callout-box" style="margin-top:2.25rem;">
        <span class="eyebrow" style="margin-bottom:0.45rem;">Essential Policy &amp; Strategy Handbooks</span>
        <p style="margin-bottom:0.65rem;">Continue your preparation with our two flagship institutional guides:</p>
        <ul style="margin-left:1.2rem;display:flex;flex-direction:column;gap:0.45rem;">
          <li><a href="${SITE.policyGuide1Path}" style="font-weight:700;text-decoration:underline;color:var(--gold-400);">${escHtml(SITE.policyGuide1Title)}</a></li>
          <li><a href="${SITE.policyGuide2Path}" style="font-weight:700;text-decoration:underline;color:var(--gold-400);">${escHtml(SITE.policyGuide2Title)}</a></li>
        </ul>
      </div>

      <nav id="md-adjacent-nav" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;margin-top:2rem;padding-top:1.5rem;border-top:1px solid var(--border-hairline);" aria-label="Adjacent articles"></nav>
    </article>

    <aside class="article-sidebar" aria-label="Article table of contents and consultation">
      <div class="toc-box" id="md-toc-box">
        <div class="toc-title">Table of Contents</div>
        <ul class="toc-list" id="md-toc-list"></ul>
      </div>
      <div class="sidebar-cta">
        <h3>Need Structured Challenge Support?</h3>
        <p>Zero login or sign-up. Message our London desk directly with your firm and account tier.</p>
        <div style="display:flex;flex-direction:column;gap:0.55rem;">
          <a class="btn btn--primary btn--sm btn--block" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text us on WhatsApp</a>
          <a class="btn btn--outline btn--sm btn--block" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text us on Telegram</a>
          <a class="btn btn--outline btn--sm btn--block" href="/packages">View Packages ($50–$3K)</a>
        </div>
      </div>
    </aside>
  </div>
</section>

<section class="section section--surface">
  <div class="container">
    <div class="section-header section-header--split">
      <div>
        <span class="eyebrow">Related Guides</span>
        <h2 class="section-title">Keep Reading</h2>
      </div>
      <a class="btn btn--outline" href="/blog.html">Browse All ${posts.length} Articles &rarr;</a>
    </div>
    <div class="blog-grid" id="md-related-grid"></div>
  </div>
</section>`;

  writePage(
    'post.html',
    renderLayout({
      title: 'Markdown Article Reader — Prop Firm Insights | PropFirmPass',
      description:
        'Read full-length Markdown prop firm challenge guides, drawdown playbooks, and funded trading strategies cleanly formatted with TOC and dynamic SEO metadata.',
      keywords: 'prop firm passing guide, funded trading article, Markdown blog reader, FTMO strategy',
      canonicalPath: '/post.html',
      activeNav: '/blog.html',
      ogType: 'article',
      showProgressBar: true,
      robotsMeta: 'noindex, follow',
      schemaGraph: [breadcrumbSchema(postCrumbs)],
      extraScripts:
        '<script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js" defer></script>\n  <script src="https://cdn.jsdelivr.net/npm/dompurify/dist/purify.min.js" defer></script>\n  <script src="/assets/js/blog-reader.js" defer></script>',
      bodyHtml: postReaderHtml
    })
  );
}

/* --------------------------------------------------------------------------
   Run Build
   -------------------------------------------------------------------------- */
function main() {
  const posts = loadPosts();
  buildHomePage(posts);
  buildAboutPage();
  buildPackagesPage();
  buildFaqPage();
  buildReviewPage();
  buildContactPage();
  buildPolicyPages(posts);
  buildBlogPages(posts);
  buildPagesCmsTemplates(posts);
  const sitemapCount = buildTechnicalSeoFiles(posts);

  console.log(`Built MyPropFirmPassingService.com successfully:`);
  console.log(`  - Core pages: 8 (/, /about, /packages, /faq, /review, /contact, /policy, /blogs)`);
  console.log(`  - Pages CMS dynamic templates: 2 (/blog -> blog.html, /post.html?slug=...)`);
  console.log(`  - Policy pillar guides: ${POLICY_GUIDES.length}`);
  console.log(`  - Blog articles pre-rendered: ${posts.length}`);
  console.log(`  - Sitemap URLs: ${sitemapCount}`);
}

main();
