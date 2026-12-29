#!/usr/bin/env node
/**
 * Builds a 100% self-contained, HD Black & Gold interactive live preview HTML
 * embedding:
 *  - Full production Black & Gold CSS
 *  - All 6 bespoke HD Black & Gold WebP photographs as inline data URIs
 *  - All 34 COMPLETE rendered blog article HTML bodies + TOCs (zero summaries)
 *  - Both COMPLETE pillar policy guides
 *  - Working navigation across Home, About, Packages + Estimator, Policy, Reviews, FAQ, Blogs (Page 1 & 2), Contact
 *  - Desktop / Mobile 390px toggle + live Technical SEO Inspector
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { SITE, PACKAGES, FAQS, TESTIMONIALS, POLICY_GUIDES } = require('./data/site-data');

const ROOT = __dirname;
const ARTIFACT_PREVIEW =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/5a772e70-8b67-4250-bf9e-f5b38aff8c85/mypropfirmpassingservice_live_preview.html';

/* 1. Extract rendered main HTML and metadata from each pre-built page */
function extractProseAndToc(htmlPath) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const proseStart = html.indexOf('<div class="prose">');
  let proseHtml = '';
  if (proseStart !== -1) {
    // Capture inner prose up to closing before companion/callout wrapper or </article>
    const afterProse = html.slice(proseStart + '<div class="prose">'.length);
    // Find matching closing </div> using depth counter
    let depth = 1;
    let idx = 0;
    const tagRe = /<\/?div\b[^>]*>/gi;
    let match;
    while ((match = tagRe.exec(afterProse)) !== null) {
      if (match[0].startsWith('</')) depth--;
      else depth++;
      if (depth === 0) {
        idx = match.index;
        break;
      }
    }
    proseHtml = afterProse.slice(0, idx).trim();
  }

  const toc = [];
  const tocRe = /<h2 id="([^"]+)">([\s\S]*?)<\/h2>/gi;
  let tm;
  while ((tm = tocRe.exec(proseHtml)) !== null) {
    toc.push({ id: tm[1], title: tm[2].replace(/<[^>]+>/g, '').trim() });
  }
  return { proseHtml, toc };
}

/* 2. Encode all HD Black & Gold core & blog images at 960px WebP */
function encodePreviewImages() {
  const py = `
import base64, io, json, os
from PIL import Image

img_dir = ${JSON.stringify(path.join(ROOT, 'assets', 'images'))}
rel_paths = [
  'hero-trading-desk.jpg',
  'about-risk-strategy.jpg',
  'policy-guide-cover.jpg',
  'policy-smarter-cover.jpg',
  'blog/blog-challenge-guide.jpg',
  'blog/blog-prop-firms.jpg',
  'blog/blog-risk-management.jpg',
  'blog/blog-ea-execution.jpg',
  'blog/policy-guide-cover.jpg',
]
out = {}
for n in rel_paths:
    p = os.path.join(img_dir, n)
    im = Image.open(p)
    w, h = im.size
    if w > 960:
        im = im.resize((960, int(h * 960 / w)), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format='WEBP', quality=78, method=6)
    b64 = base64.b64encode(buf.getvalue()).decode('ascii')
    out['/assets/images/' + n] = 'data:image/webp;base64,' + b64
print(json.dumps(out))
`;
  const raw = execFileSync('python3', ['-c', py], { maxBuffer: 20 * 1024 * 1024 }).toString('utf8');
  return JSON.parse(raw);
}

/* 3. Load all 34 blog posts with their COMPLETE HTML bodies */
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'posts.json'), 'utf8'));
const fullPosts = manifest.map((p) => {
  const htmlPath = path.join(ROOT, 'blog', p.slug, 'index.html');
  const { proseHtml, toc } = extractProseAndToc(htmlPath);
  return {
    title: p.title,
    slug: p.slug,
    date: p.date,
    updated: p.updated,
    category: p.category,
    description: p.description,
    image: p.image,
    imageAlt: p.imageAlt,
    readTime: p.readTime,
    wordCount: p.wordCount,
    toc,
    bodyHtml: proseHtml
  };
});

/* 4. Load both full policy pillar guides */
const fullPolicies = POLICY_GUIDES.map((g) => {
  const htmlPath = path.join(ROOT, 'policy', g.slug, 'index.html');
  const { proseHtml, toc } = extractProseAndToc(htmlPath);
  return {
    slug: g.slug,
    path: g.path,
    title: g.title,
    shortTitle: g.shortTitle,
    description: g.description,
    summary: g.summary,
    image: g.image,
    imageAlt: g.imageAlt,
    readTime: g.readTime,
    dateModified: g.dateModified,
    toc,
    bodyHtml: proseHtml
  };
});

const IMG_MAP = encodePreviewImages();
const prodCss = fs.readFileSync(path.join(ROOT, 'assets', 'css', 'styles.css'), 'utf8');

// Safely embed JSON inside <script> (escape </script>)
function safeJson(obj) {
  return JSON.stringify(obj).replace(/<\/script/gi, '<\\/script');
}

const previewHtml = `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Live HD Preview — PropFirmPass | MyPropFirmPassingService.com</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%230B0D11'/%3E%3Crect x='2' y='2' width='60' height='60' rx='14' stroke='%23E0B93E' stroke-width='2' fill='none'/%3E%3Crect x='16' y='37' width='5' height='12' rx='1.5' fill='%23E0B93E'/%3E%3Crect x='25' y='31' width='5' height='18' rx='1.5' fill='%23E0B93E'/%3E%3Crect x='34' y='26' width='5' height='23' rx='1.5' fill='%23E0B93E'/%3E%3Crect x='43' y='20' width='5' height='29' rx='1.5' fill='%23E0B93E'/%3E%3Cpath d='M16 32L28 24L35 27L48 15' stroke='%23F4D775' stroke-width='3.2' stroke-linecap='round' fill='none'/%3E%3C/svg%3E">
<style>
${prodCss}

/* Sleek Mobile-First Preview Chrome */
.preview-bar {
  position: sticky;
  top: 0;
  z-index: 1300;
  background: #040507;
  color: #FFFFFF;
  border-bottom: 1px solid rgba(224, 185, 62, 0.28);
  padding: 0.65rem 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  font-size: 12px;
}
.preview-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
}
.preview-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.24rem 0.62rem;
  border-radius: 6px;
  border: 1px solid rgba(224, 185, 62, 0.42);
  background: rgba(224, 185, 62, 0.08);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: #EBC95B;
  text-transform: uppercase;
}
.preview-url {
  flex: 1 1 220px;
  background: #0D0F14;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 0.3rem 0.7rem;
  color: #B4BCC8;
  font-family: var(--font-mono);
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.preview-tabs {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 2px;
}
.preview-tabs::-webkit-scrollbar { display: none; }
.ptab {
  background: transparent;
  color: #A7B0BD;
  border: 1px solid transparent;
  border-radius: 8px;
  padding: 0.38rem 0.72rem;
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
}
.ptab:hover { color: #FFFFFF; background: rgba(255, 255, 255, 0.05); }
.ptab.is-active {
  background: #171A22;
  color: #FFFFFF;
  border-color: rgba(255, 255, 255, 0.16);
}
.preview-controls { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
.pbtn {
  background: #11141A;
  color: #E4E7EE;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 8px;
  padding: 0.35rem 0.75rem;
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.pbtn:hover { border-color: rgba(224, 185, 62, 0.5); color: #F5DC86; }
.pbtn.is-active {
  background: #E0B93E;
  border-color: #E0B93E;
  color: #060709;
}
.seo-drawer {
  display: none;
  background: #0A0C10;
  border-bottom: 1px solid rgba(224, 185, 62, 0.32);
  padding: 0.9rem 1.15rem;
  font-size: 12.5px;
}
.seo-drawer.is-open { display: block; }
.seo-grid {
  max-width: 1200px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.75rem;
}
.seo-card {
  background: #11141A;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 10px;
  padding: 0.75rem;
}
.seo-k { color: #E0B93E; font-family: var(--font-mono); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; font-size: 10.5px; margin-bottom: 0.25rem; }
.seo-v { color: #FFFFFF; word-break: break-word; line-height: 1.45; }

.site-header { position: relative; top: 0; }
.viewport-shell { margin: 0 auto; transition: max-width 240ms ease; background: var(--bg-canvas); }
.viewport-shell.is-mobile {
  max-width: 390px;
  border-inline: 1px solid rgba(224, 185, 62, 0.24);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.88);
}
.viewport-shell.is-mobile .primary-nav,
.viewport-shell.is-mobile .header-actions .btn--telegram-hdr { display: none !important; }
.viewport-shell.is-mobile .mobile-toggle { display: inline-flex !important; }
.viewport-shell.is-mobile .header-actions .btn--whatsapp-hdr { padding: 0.48rem 0.95rem; font-size: 0.8rem; }
.viewport-shell.is-mobile .hero-title { font-size: 2.25rem; }
.viewport-shell.is-mobile .hero-grid,
.viewport-shell.is-mobile .split-grid,
.viewport-shell.is-mobile .packages-grid,
.viewport-shell.is-mobile .blog-grid,
.viewport-shell.is-mobile .grid-3,
.viewport-shell.is-mobile .guide-feature-grid,
.viewport-shell.is-mobile .estimator-grid,
.viewport-shell.is-mobile .article-layout,
.viewport-shell.is-mobile .contact-grid,
.viewport-shell.is-mobile .footer-grid,
.viewport-shell.is-mobile .pillars-grid,
.viewport-shell.is-mobile .testimonial-grid,
.viewport-shell.is-mobile .cta-band { grid-template-columns: 1fr !important; }
.viewport-shell.is-mobile .metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
.viewport-shell.is-mobile .metric-item { padding: 1.5rem 1rem; border-left: none; border-bottom: 1px solid var(--border-hairline); }
.viewport-shell.is-mobile .metric-item:nth-child(odd) { padding-left: 0; border-right: 1px solid var(--border-hairline); }
.viewport-shell.is-mobile .metric-item:nth-child(n + 3) { border-bottom: none; }
.viewport-shell.is-mobile .hero-ctas .btn,
.viewport-shell.is-mobile .cta-actions .btn { width: 100%; }
.mobile-drawer { position: static; inset: auto; }
@media (max-width: 680px) {
  .preview-url { display: none; }
}

/* Tawk.to Live Chat Preview Widget (auto-hides when live Tawk.to script loads) */
.tawk-preview-wrap {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 1400;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}
.tawk-preview-wrap.is-live-loaded { display: none !important; }
.tawk-preview-panel {
  display: none;
  width: min(340px, calc(100vw - 32px));
  background: #0D0F14;
  border: 1px solid rgba(224, 185, 62, 0.38);
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.82);
}
.tawk-preview-panel.is-open { display: block; }
.tawk-preview-head {
  background: linear-gradient(135deg, #1E1A0F 0%, #11141A 100%);
  border-bottom: 1px solid rgba(224, 185, 62, 0.25);
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.tawk-preview-title {
  display: flex;
  align-items: center;
  gap: 10px;
}
.tawk-online-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #22C55E;
  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2);
  flex-shrink: 0;
}
.tawk-preview-title strong { display: block; color: #FFFFFF; font-size: 13.5px; line-height: 1.2; }
.tawk-preview-title span { display: block; color: #E0B93E; font-family: var(--font-mono); font-size: 10.5px; letter-spacing: 0.06em; text-transform: uppercase; margin-top: 2px; }
.tawk-close-btn {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #E4E7EE;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.tawk-preview-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 240px;
  overflow-y: auto;
  background: #08090C;
}
.tawk-msg {
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.5;
  max-width: 90%;
}
.tawk-msg--agent {
  background: #141820;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #E4E7EE;
  align-self: flex-start;
}
.tawk-msg--user {
  background: linear-gradient(180deg, #E8C54F 0%, #D3A82E 100%);
  color: #060709;
  font-weight: 600;
  align-self: flex-end;
}
.tawk-preview-foot {
  padding: 10px 12px;
  background: #0D0F14;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  gap: 8px;
}
.tawk-preview-foot input {
  flex: 1;
  min-width: 0;
  background: #060709;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 9999px;
  padding: 8px 12px;
  color: #FFFFFF;
  font-size: 12.5px;
  font-family: var(--font-sans);
}
.tawk-preview-foot input:focus { outline: none; border-color: #E0B93E; }
.tawk-preview-foot button {
  background: #E0B93E;
  color: #060709;
  border: none;
  border-radius: 9999px;
  padding: 8px 14px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}
.tawk-preview-meta {
  padding: 6px 14px 10px;
  background: #0D0F14;
  font-size: 11px;
  color: #7C8594;
  text-align: center;
}
.tawk-fab {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 11px 16px;
  border-radius: 9999px;
  border: 1px solid rgba(247, 224, 146, 0.6);
  background: linear-gradient(180deg, #E8C54F 0%, #D3A82E 100%);
  color: #060709;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.65), 0 6px 20px rgba(224, 185, 62, 0.3);
}
.tawk-fab:hover { transform: translateY(-2px); }
</style>
</head>
<body>

<div class="preview-bar">
  <div class="preview-top-row">
    <span class="preview-badge">Live Preview</span>
    <div class="preview-url" id="preview-url">https://mypropfirmpassingservice.com/</div>
    <div class="preview-controls">
      <button class="pbtn is-active" id="vp-desktop" type="button">Desktop</button>
      <button class="pbtn" id="vp-mobile" type="button">Mobile</button>
      <button class="pbtn" id="seo-toggle" type="button">SEO</button>
    </div>
  </div>
  <div class="preview-tabs" id="preview-tabs" role="navigation" aria-label="Preview Pages">
    <button class="ptab is-active" data-route="/" type="button">Home</button>
    <button class="ptab" data-route="/about" type="button">About</button>
    <button class="ptab" data-route="/packages" type="button">Packages (6)</button>
    <button class="ptab" data-route="/policy" type="button">Policy (2)</button>
    <button class="ptab" data-route="/blogs" type="button">Blogs (34)</button>
    <button class="ptab" data-route="/faq" type="button">FAQ</button>
    <button class="ptab" data-route="/review" type="button">Reviews</button>
    <button class="ptab" data-route="/contact" type="button">Contact</button>
  </div>
</div>

<div class="seo-drawer" id="seo-drawer">
  <div class="seo-grid">
    <div class="seo-card"><div class="seo-k">&lt;title&gt; Tag</div><div class="seo-v" id="seo-title"></div></div>
    <div class="seo-card"><div class="seo-k">Meta Description</div><div class="seo-v" id="seo-desc"></div></div>
    <div class="seo-card"><div class="seo-k">Canonical URL</div><div class="seo-v" id="seo-canon" style="font-family:var(--font-mono);"></div></div>
    <div class="seo-card"><div class="seo-k">Structured Data &amp; Audit</div><div class="seo-v" id="seo-schema"></div></div>
  </div>
</div>

<div class="viewport-shell" id="viewport-shell">
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand-logo" href="/" data-route="/">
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

      <nav class="primary-nav" id="primary-nav" aria-label="Main Navigation">
        <a href="/" data-route="/">Home</a>
        <a href="/about" data-route="/about">About</a>
        <a href="/packages" data-route="/packages">Packages</a>
        <a href="/policy" data-route="/policy">Policy Guides</a>
        <a href="/review" data-route="/review">Reviews</a>
        <a href="/faq" data-route="/faq">FAQ</a>
        <a href="/blogs" data-route="/blogs">Blogs (34)</a>
        <a href="/contact" data-route="/contact">Contact</a>
      </nav>

      <div class="header-actions">
        <a class="btn btn--outline btn--sm btn--telegram-hdr" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Telegram</a>
        <a class="btn btn--primary btn--sm btn--whatsapp-hdr" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">WhatsApp Us</a>
        <button class="mobile-toggle" id="mobile-toggle" type="button" aria-label="Open menu">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
      </div>
    </div>
  </header>

  <div class="mobile-drawer" id="mobile-drawer">
    <nav>
      <a href="/" data-route="/">Home</a>
      <a href="/about" data-route="/about">About</a>
      <a href="/packages" data-route="/packages">Packages</a>
      <a href="/policy" data-route="/policy">Policy Guides</a>
      <a href="/review" data-route="/review">Reviews</a>
      <a href="/faq" data-route="/faq">FAQ</a>
      <a href="/blogs" data-route="/blogs">Blogs (34)</a>
      <a href="/contact" data-route="/contact">Contact</a>
    </nav>
    <div class="mobile-drawer-ctas">
      <a class="btn btn--primary btn--block" href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text us on WhatsApp</a>
      <a class="btn btn--outline btn--block" href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text us on Telegram</a>
    </div>
  </div>

  <main id="app-root"></main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand">
          <a class="brand-logo" href="/" data-route="/">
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
            <a href="mailto:${SITE.email}">${SITE.email}</a>
            <a href="${SITE.phoneHref}">${SITE.phoneDisplay}</a>
            <a href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">@mypropfirmpassingservice</a>
          </div>
          <p>Disciplined 1-phase and 2-phase proprietary trading challenge support for FTMO, FundedNext, The5ers, FundingPips, and leading firms. Zero public login or sign-up required.</p>
        </div>

        <div class="footer-col">
          <h3>Navigation</h3>
          <ul class="footer-links">
            <li><a href="/" data-route="/">Home</a></li>
            <li><a href="/about" data-route="/about">About Our Desk</a></li>
            <li><a href="/packages" data-route="/packages">Challenge Packages</a></li>
            <li><a href="/review" data-route="/review">Client Reviews</a></li>
            <li><a href="/faq" data-route="/faq">Frequently Asked Questions</a></li>
            <li><a href="/blogs" data-route="/blogs">All 34 Blogs</a></li>
            <li><a href="/contact" data-route="/contact">Contact Us</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>Pillar Policy Guides</h3>
          <ul class="footer-links">
            <li><a href="/policy" data-route="/policy">Policy &amp; Compliance Hub</a></li>
            <li><a href="${SITE.policyGuide1Path}" data-route="${SITE.policyGuide1Path}">${SITE.policyGuide1Title}</a></li>
            <li><a href="${SITE.policyGuide2Path}" data-route="${SITE.policyGuide2Path}">${SITE.policyGuide2Title}</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>Direct Desk Contact</h3>
          <ul class="footer-links">
            <li><a href="${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">WhatsApp: ${SITE.phoneDisplay}</a></li>
            <li><a href="${SITE.telegram}" target="_blank" rel="noopener noreferrer">Telegram: @mypropfirmpassingservice</a></li>
            <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
            <li><span>${SITE.location}</span></li>
          </ul>
        </div>
      </div>

      <div class="footer-disclaimer"><strong>Risk Disclaimer:</strong> ${SITE.disclaimer.replace(/^Risk Disclaimer:\s*/i, '')} <strong>Zero public login or sign-up required.</strong></div>

      <div class="footer-bottom">
        <span>&copy; 2026 MyPropFirmPassingService.com — All rights reserved.</span>
        <span>London, United Kingdom · Direct Consultation · Zero Login Required</span>
      </div>
    </div>
  </footer>
</div>

<script>
(function(){
  const SITE = ${safeJson(SITE)};
  const PACKAGES = ${safeJson(PACKAGES)};
  const FAQS = ${safeJson(FAQS)};
  const TESTIMONIALS = ${safeJson(TESTIMONIALS)};
  const POLICIES = ${safeJson(fullPolicies)};
  const POSTS = ${safeJson(fullPosts)};
  const IMGS = ${safeJson(IMG_MAP)};

  function imgSrc(p) { return IMGS[p] || IMGS['/assets/images/hero-trading-desk.jpg']; }
  function fmtDate(iso) {
    const d = new Date(iso + 'T12:00:00Z');
    return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric', timeZone:'UTC' });
  }
  function waPkg(pkg) {
    return SITE.whatsapp + '?text=' + encodeURIComponent('Hello, I would like to start the ' + pkg.name + ' (' + pkg.sizeRange + ', ' + pkg.price + ') for my prop firm challenge.');
  }

  let blogPage = 1;
  let blogFilter = 'all';
  let blogQuery = '';

  function renderPackages(list) {
    return '<div class="packages-grid">' + list.map(p => \`
      <article class="package-card\${p.featured ? ' package-card--featured' : ''}">
        <span class="package-tier">\${p.tier}</span>
        <h3>\${p.name}</h3>
        <p class="package-sub">\${p.subtitle}</p>
        <div class="package-price-row">
          <span class="package-price">\${p.price}</span>
          <span class="package-unit">/ Package · \${p.sizeRange}</span>
        </div>
        <ul class="package-features">\${p.features.map(f => '<li>' + f + '</li>').join('')}</ul>
        <div class="package-actions">
          <a class="btn btn--primary btn--block" href="\${waPkg(p)}" target="_blank" rel="noopener noreferrer">Start via WhatsApp</a>
          <a class="btn btn--outline btn--block" href="\${SITE.telegram}" target="_blank" rel="noopener noreferrer">Message on Telegram</a>
        </div>
      </article>\`).join('') + '</div>';
  }

  function renderEstimator() {
    return \`<div class="estimator-panel">
      <div class="estimator-grid">
        <div>
          <span class="eyebrow">Instant Evaluation Planner · Zero Sign-Up</span>
          <h3 style="font-size:1.55rem;margin-bottom:0.5rem;">Calculate Your Risk Cushion &amp; Package</h3>
          <p>Select your target proprietary firm, account size, and challenge format to preview standard daily/max drawdown ceilings and message our desk directly.</p>
          <div class="estimator-controls">
            <div class="field-group">
              <label for="e-firm">Proprietary Firm</label>
              <select id="e-firm" class="field-select"><option>FTMO</option><option>FundedNext</option><option>The5ers</option><option>FundingPips</option><option>Other Leading Firm</option></select>
            </div>
            <div class="field-group">
              <label for="e-size">Account Size</label>
              <select id="e-size" class="field-select">
                <option value="5000">$5,000</option><option value="10000">$10,000</option><option value="25000">$25,000</option>
                <option value="50000">$50,000</option><option value="100000" selected>$100,000</option><option value="200000">$200,000</option>
                <option value="300000">$300,000</option><option value="500000">$500,000</option><option value="1000000">$1,000,000</option>
              </select>
            </div>
            <div class="field-group" style="grid-column:1 / -1;">
              <label for="e-phase">Challenge Format</label>
              <select id="e-phase" class="field-select">
                <option>2-Phase Standard Evaluation (8–10% + 5%)</option>
                <option>1-Phase Single-Step Evaluation (10%)</option>
              </select>
            </div>
          </div>
        </div>
        <div class="estimator-summary">
          <div class="estimator-summary-grid">
            <div><div class="est-stat-label">Recommended Tier</div><div class="est-stat-val" id="eo-pkg">Professional (100K)</div></div>
            <div><div class="est-stat-label">Transparent Pricing</div><div class="est-stat-val" id="eo-fee">$200 + 15% payout</div></div>
            <div><div class="est-stat-label">Typical Daily Buffer</div><div class="est-stat-val" id="eo-day">$5,000 (5%)</div></div>
            <div><div class="est-stat-label">Typical Max Drawdown</div><div class="est-stat-val" id="eo-max">$10,000 (10%)</div></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.75rem;">
            <a id="eo-wa" class="btn btn--primary" style="flex:1;" href="\${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Send Plan on WhatsApp</a>
            <a class="btn btn--outline" style="flex:1;" href="\${SITE.telegram}" target="_blank" rel="noopener noreferrer">Open Telegram Desk</a>
          </div>
        </div>
      </div>
    </div>\`;
  }

  function renderPolicyCards() {
    return '<div class="guide-feature-grid">' + POLICIES.map((g, i) => \`
      <article class="guide-card">
        <a class="guide-card-media" href="\${g.path}" data-route="\${g.path}"><img src="\${imgSrc(g.image)}" alt="\${g.imageAlt}"></a>
        <div class="guide-card-body">
          <span class="eyebrow">Pillar Guide 0\${i+1} · \${g.readTime}</span>
          <h3><a href="\${g.path}" data-route="\${g.path}">\${g.title}</a></h3>
          <p>\${g.summary}</p>
          <a class="text-link" href="\${g.path}" data-route="\${g.path}">Read full guide &rarr;</a>
        </div>
      </article>\`).join('') + '</div>';
  }

  function renderBlogCard(p) {
    return \`<article class="blog-card">
      <a class="blog-card-thumb" href="/blog/\${p.slug}" data-route="/blog/\${p.slug}"><img src="\${imgSrc(p.image)}" alt="\${p.imageAlt}"></a>
      <div class="blog-card-content">
        <div class="blog-meta"><span class="blog-cat">\${p.category}</span><span>&middot;</span><span>\${fmtDate(p.date)}</span><span>&middot;</span><span>\${p.readTime}</span></div>
        <h3><a href="/blog/\${p.slug}" data-route="/blog/\${p.slug}">\${p.title}</a></h3>
        <p class="blog-excerpt">\${p.description}</p>
        <a class="text-link" href="/blog/\${p.slug}" data-route="/blog/\${p.slug}">Read full article (\${p.wordCount} words) &rarr;</a>
      </div>
    </article>\`;
  }

  function renderFaqs(list) {
    return '<div class="faq-list">' + list.map((f, i) => \`
      <div class="faq-item" data-open="\${i === 0 ? 'true' : 'false'}">
        <button class="faq-trigger" type="button" aria-expanded="\${i === 0 ? 'true' : 'false'}"><span>\${f.q}</span><span class="faq-icon">+</span></button>
        <div class="faq-panel"><p>\${f.a}</p></div>
      </div>\`).join('') + '</div>';
  }

  function renderCta() {
    return \`<section class="section"><div class="container"><div class="cta-band">
      <div>
        <span class="eyebrow">Direct London Support · Zero Sign-Up Required</span>
        <h2>Ready to Approach Your Next Prop Firm Challenge With Discipline?</h2>
        <p>Share your chosen proprietary firm (FTMO, FundedNext, The5ers, FundingPips) and account size directly with our specialists. Transparent pricing, strict drawdown control, and immediate human replies.</p>
      </div>
      <div class="cta-actions">
        <a class="btn btn--primary btn--lg" href="\${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text us on WhatsApp</a>
        <a class="btn btn--outline btn--lg" href="\${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text us on Telegram</a>
      </div>
    </div></div></section>\`;
  }

  function updateSeo(m) {
    document.getElementById('preview-url').textContent = SITE.origin + m.url;
    document.getElementById('seo-title').textContent = m.title;
    document.getElementById('seo-desc').textContent = m.desc + ' (' + m.desc.length + ' chars)';
    document.getElementById('seo-canon').textContent = SITE.origin + m.canon;
    document.getElementById('seo-schema').textContent = m.schema + ' · 1 <h1> · 0 Login/Sign-Up Links';
  }

  function navigate(route) {
    const root = document.getElementById('app-root');
    document.getElementById('mobile-drawer').classList.remove('is-open');

    const baseNav = route.startsWith('/blog') ? '/blogs' : (route.startsWith('/policy') ? '/policy' : route);
    document.querySelectorAll('#primary-nav a').forEach(a => {
      if (a.getAttribute('data-route') === baseNav) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('#preview-tabs .ptab').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-route') === baseNav);
    });

    if (route === '/') {
      updateSeo({
        url: '/', canon: '/',
        title: 'Prop Firm Passing Service | FTMO, FundedNext & The5ers Challenge Support',
        desc: 'Professional prop firm passing service for FTMO, FundedNext, The5ers & FundingPips. Disciplined 1-phase & 2-phase challenge support with strict risk control.',
        schema: 'ProfessionalService + WebSite + OfferCatalog + FAQPage'
      });
      root.innerHTML = \`
        <section class="hero">
          <div class="hero-backdrop" aria-hidden="true"><img src="\${imgSrc('/assets/images/hero-trading-desk.jpg')}" alt=""></div>
          <div class="container hero-grid">
            <div>
              <span class="hero-eyebrow">FTMO &nbsp;&middot;&nbsp; FUNDEDNEXT &nbsp;&middot;&nbsp; THE5ERS &nbsp;&middot;&nbsp; FUNDINGPIPS</span>
              <h1 class="hero-title">Professional Prop Firm Passing Service</h1>
              <p class="hero-lead">Disciplined 1-phase and 2-phase challenge support backed by strict drawdown control, structured execution, and direct human communication. Zero login or sign-up required.</p>
              <div class="hero-ctas">
                <a class="btn btn--primary btn--lg" href="\${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text us on WhatsApp</a>
                <a class="btn btn--outline btn--lg" href="\${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text us on Telegram</a>
              </div>
              <div class="hero-meta-strip">
                <span class="hero-meta-item">✓ Zero Login or Sign-Up</span>
                <span class="hero-meta-item">✓ $2K to $1M Allocations</span>
                <span class="hero-meta-item">✓ Strict Drawdown Control</span>
              </div>
            </div>
            <div class="hero-media">
              <div class="hero-frame">
                <img src="\${imgSrc('/assets/images/hero-trading-desk.jpg')}" alt="London black and gold proprietary trading desk">
                <div class="hero-caption-bar"><span>London Risk Desk · Direct Support</span><strong>$50–$3,000 · 15% Split</strong></div>
              </div>
            </div>
          </div>
        </section>
        <section class="metrics-band"><div class="container metrics-grid">
          <div class="metric-item"><div class="metric-value">5+</div><div class="metric-label">Years Trading Experience</div></div>
          <div class="metric-item"><div class="metric-value">15+</div><div class="metric-label">Prop Firms Supported</div></div>
          <div class="metric-item"><div class="metric-value">350+</div><div class="metric-label">Funded Accounts Supported</div></div>
          <div class="metric-item"><div class="metric-value">200+</div><div class="metric-label">Successful Challenges</div></div>
        </div></section>
        <section class="firms-strip"><div class="container firms-inner">
          <span class="firms-label">Supported Firms</span>
          <ul class="firms-list"><li>FTMO</li><li>FundedNext</li><li>The5ers</li><li>FundingPips</li><li>Alpha Capital</li><li>E8 Markets</li></ul>
        </div></section>
        <section class="section"><div class="container split-grid">
          <div>
            <span class="eyebrow">About Our Service</span>
            <h2 class="section-title">Built for Consistency, Not Gambling</h2>
            <p class="section-lead">We help traders navigate 1-phase and 2-phase proprietary evaluations with calm, rule-compliant execution calibrated to your firm’s exact daily drawdown ceiling and trading rules.</p>
            <div class="pillars-grid">
              <div class="pillar-card"><span class="pillar-num">01</span><h3>1-Phase &amp; 2-Phase Structure</h3><p>Tailored risk calibration for single-step trailing and two-step static evaluations.</p></div>
              <div class="pillar-card"><span class="pillar-num">02</span><h3>Drawdown Discipline</h3><p>Daily &amp; max loss buffers monitored continuously across balance and floating equity.</p></div>
              <div class="pillar-card"><span class="pillar-num">03</span><h3>Multi-Firm Rule Expertise</h3><p>Up-to-date compliance across FTMO, FundedNext, The5ers, FundingPips &amp; leading desks.</p></div>
              <div class="pillar-card"><span class="pillar-num">04</span><h3>Zero-Login Direct Desk</h3><p>No sign-up walls or portals—direct human support on WhatsApp, Telegram &amp; email.</p></div>
            </div>
            <div style="margin-top:1.85rem;display:flex;flex-wrap:wrap;gap:0.85rem;">
              <a class="btn btn--primary" href="/about" data-route="/about">Explore Our Methodology</a>
              <a class="btn btn--outline" href="\${SITE.policyGuide1Path}" data-route="\${SITE.policyGuide1Path}">Read Full Pillar Guide</a>
            </div>
          </div>
          <div class="editorial-photo"><img src="\${imgSrc('/assets/images/about-risk-strategy.jpg')}" alt="London trading strategist"></div>
        </div></section>
        <section class="section section--surface"><div class="container">
          <div class="section-header section-header--split">
            <div><span class="eyebrow">Transparent Pricing · Zero Login Friction</span><h2 class="section-title">Prop Firm Passing Service Packages</h2><p class="section-lead">Start directly via WhatsApp or Telegram without creating a website account.</p></div>
            <a class="btn btn--outline" href="/packages" data-route="/packages">View All 6 Tiers ($2K – $1M) &rarr;</a>
          </div>
          \${renderPackages(PACKAGES.slice(0,3))}
          \${renderEstimator()}
        </div></section>
        <section class="section"><div class="container">
          <div class="section-header section-header--split">
            <div><span class="eyebrow">Essential Policy &amp; Strategy Handbooks</span><h2 class="section-title">In-Depth Guides to Funded Trading Challenges</h2></div>
            <a class="btn btn--outline" href="/policy" data-route="/policy">Open Policy Hub &rarr;</a>
          </div>
          \${renderPolicyCards()}
        </div></section>
        <section class="section section--surface"><div class="container">
          <div class="section-header section-header--split">
            <div><span class="eyebrow">Client Feedback</span><h2 class="section-title">What Traders Say About Our Support</h2></div>
            <a class="btn btn--outline" href="/review" data-route="/review">All Reviews &rarr;</a>
          </div>
          <div class="testimonial-grid">\${TESTIMONIALS.slice(0,3).map(t => \`
            <article class="testimonial-card">
              <div class="stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
              <p class="testimonial-quote">&ldquo;\${t.quote}&rdquo;</p>
              <div class="testimonial-author"><span class="author-avatar">\${t.initials}</span><div><div class="author-name">\${t.name} — \${t.location}</div><div class="author-role">\${t.role}</div></div></div>
            </article>\`).join('')}</div>
        </div></section>
        <section class="section"><div class="container">
          <div class="section-header section-header--center"><span class="eyebrow">Questions &amp; Answers</span><h2 class="section-title">Frequently Asked Questions</h2></div>
          \${renderFaqs(FAQS.slice(0,8))}
        </div></section>
        <section class="section section--surface"><div class="container">
          <div class="section-header section-header--split">
            <div><span class="eyebrow">Prop Firm Trading Insights · All 34 Complete Articles</span><h2 class="section-title">Latest Prop Firm Challenge Guides &amp; Analysis</h2></div>
            <a class="btn btn--primary" href="/blogs" data-route="/blogs">Browse All 34 Blogs &rarr;</a>
          </div>
          <div class="blog-grid">\${POSTS.slice(0,6).map(renderBlogCard).join('')}</div>
        </div></section>
        \${renderCta()}\`;
    } else if (route === '/about') {
      updateSeo({ url:'/about', canon:'/about', title:'About Our Prop Firm Passing Service | London Risk Management Desk', desc:'Learn how MyPropFirmPassingService.com supports FTMO, FundedNext, The5ers, and FundingPips evaluations with disciplined risk management.', schema:'AboutPage + BreadcrumbList' });
      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li>About</li></ol>
          <span class="eyebrow">About Our London Trading Desk</span>
          <h1>Disciplined Proprietary Trading Challenge Support for Traders Worldwide</h1>
          <p class="section-lead">We combine 5+ years of institutional market discipline with transparent communication and zero account-portal friction.</p>
        </div></section>
        <section class="section"><div class="container split-grid">
          <div>
            <span class="eyebrow">Our Philosophy</span>
            <h2 class="section-title">Capital Preservation Comes Before Profit Targets</h2>
            <p>Most traders who struggle with proprietary trading challenges face the mathematical asymmetry of a 4%–5% daily loss cap paired with an 8%–10% profit target.</p>
            <p>Before placing any trade, we audit your firm’s server reset rules, static vs. equity-trailing drawdown calculation, restricted news releases, and consistency thresholds—calibrating risk to 0.5%–1% per setup.</p>
            <div style="margin-top:1.5rem;display:flex;gap:0.75rem;flex-wrap:wrap;">
              <a class="btn btn--primary" href="/packages" data-route="/packages">Explore Service Packages</a>
              <a class="btn btn--outline" href="\${SITE.policyGuide2Path}" data-route="\${SITE.policyGuide2Path}">Read Smarter Approach Guide</a>
            </div>
          </div>
          <div class="editorial-photo"><img src="\${imgSrc('/assets/images/about-risk-strategy.jpg')}" alt="London risk management desk"></div>
        </div></section>
        <section class="section section--surface"><div class="container"><h2 class="section-title" style="margin-bottom:1.5rem;">Read Our Core Policy &amp; Strategy Guides</h2>\${renderPolicyCards()}</div></section>
        \${renderCta()}\`;
    } else if (route === '/packages') {
      updateSeo({ url:'/packages', canon:'/packages', title:'Prop Firm Passing Packages ($50 – $3,000) | 2K to 1M Account Support', desc:'Explore transparent prop firm passing service packages from $50 (Starter 2K-10K) to $3,000 (Elite 1M) with 15% payout commission and zero login.', schema:'OfferCatalog + 6 Offer Entities + BreadcrumbList' });
      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li>Packages</li></ol>
          <span class="eyebrow">Transparent Pricing · Direct Onboarding · Zero Login</span>
          <h1>Prop Firm Passing Service Packages ($2K – $1M)</h1>
          <p class="section-lead">Choose your capital tier and start directly via WhatsApp or Telegram with zero sign-up barriers.</p>
        </div></section>
        <section class="section"><div class="container">\${renderPackages(PACKAGES)}\${renderEstimator()}</div></section>
        <section class="section section--surface"><div class="container"><h2 class="section-title" style="margin-bottom:1.5rem;">Review Our Essential Funded Challenge Guides</h2>\${renderPolicyCards()}</div></section>\`;
    } else if (route === '/policy') {
      updateSeo({ url:'/policy', canon:'/policy', title:'Policy, Compliance & Funded Challenge Guides | Prop Firm Passing Service', desc:'Read our risk disclosure, prop firm compliance standards, and both complete pillar guides to passing funded trading challenges responsibly.', schema:'WebPage + BreadcrumbList' });
      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li>Policy Guides</li></ol>
          <span class="eyebrow">Policy, Compliance &amp; Pillar Handbooks</span>
          <h1>Proprietary Trading Policies, Risk Standards &amp; Pillar Guides</h1>
          <p class="section-lead">Complete documentation covering risk disclosure, compliance expectations, and both flagship funded challenge guides.</p>
        </div></section>
        <section class="section"><div class="container">\${renderPolicyCards()}</div></section>\${renderCta()}\`;
    } else if (route.startsWith('/policy/')) {
      const g = POLICIES.find(x => x.path === route) || POLICIES[0];
      const other = POLICIES.find(x => x.path !== g.path);
      updateSeo({ url:g.path, canon:g.path, title:g.title + ' | Prop Firm Passing Service', desc:g.description, schema:'Article + BreadcrumbList' });
      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li><a href="/policy" data-route="/policy">Policy Guides</a></li><li>\${g.shortTitle}</li></ol>
          <span class="eyebrow">Pillar Policy Guide · Updated 28 Dec 2026 · \${g.readTime}</span>
          <h1>\${g.title}</h1>
          <p class="section-lead">\${g.summary}</p>
        </div></section>
        <section class="section"><div class="container article-layout">
          <article>
            <div class="article-cover"><img src="\${imgSrc(g.image)}" alt="\${g.imageAlt}"></div>
            <div class="prose">\${g.bodyHtml}</div>
            <div class="callout-box" style="margin-top:2rem;">
              <span class="eyebrow" style="margin-bottom:0.35rem;">Companion Pillar Guide</span>
              <h3 style="margin-bottom:0.4rem;"><a href="\${other.path}" data-route="\${other.path}">\${other.title}</a></h3>
              <a class="text-link" href="\${other.path}" data-route="\${other.path}">Read Companion Guide &rarr;</a>
            </div>
          </article>
          <aside class="article-sidebar">
            <div class="toc-box"><div class="toc-title">On This Page</div><ul class="toc-list">\${g.toc.map(h => '<li><a href="#' + h.id + '">' + h.title + '</a></li>').join('')}</ul></div>
            <div class="sidebar-cta">
              <h3>Discuss Your Challenge</h3>
              <p>Zero login needed. Share your firm and account size directly with our London desk.</p>
              <div style="display:flex;flex-direction:column;gap:0.5rem;">
                <a class="btn btn--primary btn--sm btn--block" href="\${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text on Telegram</a>
                <a class="btn btn--outline btn--sm btn--block" href="\${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text on WhatsApp</a>
                <a class="btn btn--ghost-light btn--sm btn--block" href="/packages" data-route="/packages">View Packages</a>
              </div>
            </div>
          </aside>
        </div></section>\`;
    } else if (route === '/review') {
      updateSeo({ url:'/review', canon:'/review', title:'Client Reviews & Testimonials | Prop Firm Passing Service', desc:'Read verified client testimonials from FTMO, FundedNext, The5ers, and FundingPips traders who worked with our London support desk.', schema:'WebPage + BreadcrumbList' });
      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li>Reviews</li></ol>
          <span class="eyebrow">Client Reviews &amp; Experience</span>
          <h1>What Funded Traders Say About Our Prop Firm Support</h1>
          <p class="section-lead">Verified feedback highlighting communication clarity, realistic risk management, and disciplined execution.</p>
        </div></section>
        <section class="section"><div class="container">
          <div class="testimonial-grid">\${TESTIMONIALS.map(t => \`
            <article class="testimonial-card">
              <div class="stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
              <p class="testimonial-quote">&ldquo;\${t.quote}&rdquo;</p>
              <div class="testimonial-author"><span class="author-avatar">\${t.initials}</span><div><div class="author-name">\${t.name} — \${t.location}</div><div class="author-role">\${t.role}</div></div></div>
            </article>\`).join('')}</div>
        </div></section>\${renderCta()}\`;
    } else if (route === '/faq') {
      updateSeo({ url:'/faq', canon:'/faq', title:'FAQ — Prop Firm Passing Service Questions & Risk Management Answers', desc:'Answers to the most common questions about prop firm passing services, FTMO & FundedNext support, challenge timelines, daily drawdown risk control, and pricing.', schema:'FAQPage (10 Questions) + BreadcrumbList' });
      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li>FAQ</li></ol>
          <span class="eyebrow">Frequently Asked Questions</span>
          <h1>Everything You Need to Know Before Starting Your Prop Firm Challenge</h1>
        </div></section>
        <section class="section"><div class="container">\${renderFaqs(FAQS)}</div></section>\${renderCta()}\`;
    } else if (route === '/contact') {
      updateSeo({ url:'/contact', canon:'/contact', title:'Contact Us — Telegram, WhatsApp & London Desk | Prop Firm Passing Service', desc:'Contact MyPropFirmPassingService.com directly via Telegram, WhatsApp (+44 7308 310816), or email (Cityarts189@gmail.com) in London, UK.', schema:'ContactPage + BreadcrumbList' });
      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li>Contact</li></ol>
          <span class="eyebrow">Direct London Support Desk · Zero Account Needed</span>
          <h1>Contact Our Prop Firm Passing Service Team</h1>
        </div></section>
        <section class="section"><div class="container contact-grid">
          <div class="contact-card">
            <span class="eyebrow">Direct Channels</span>
            <h2 style="font-size:1.6rem;margin-bottom:0.5rem;">Speak With Us Directly</h2>
            <ul class="contact-list">
              <li><span class="contact-label">Telegram</span><a class="contact-value" href="\${SITE.telegram}" target="_blank" rel="noopener noreferrer">@mypropfirmpassingservice</a></li>
              <li><span class="contact-label">WhatsApp &amp; Phone</span><a class="contact-value" href="\${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">\${SITE.phoneDisplay}</a></li>
              <li><span class="contact-label">Email</span><a class="contact-value" href="mailto:\${SITE.email}">\${SITE.email}</a></li>
              <li><span class="contact-label">Office</span><span class="contact-value">\${SITE.location}</span></li>
            </ul>
          </div>
          <div class="form-card">
            <span class="eyebrow">Direct Inquiry Builder</span>
            <h2 style="font-size:1.6rem;margin-bottom:1rem;">Prepare Your Challenge Brief</h2>
            <form id="c-form" class="form-stack">
              <div class="field-group"><label for="c-name">Your Name</label><input id="c-name" class="field-input" required placeholder="Alex Morgan"></div>
              <div class="field-group"><label for="c-firm">Prop Firm &amp; Size</label><input id="c-firm" class="field-input" required placeholder="FTMO $100K 2-Phase"></div>
              <div class="field-group"><label for="c-msg">Details</label><textarea id="c-msg" class="field-textarea" rows="3" required placeholder="Trading platform and questions..."></textarea></div>
              <button class="btn btn--primary" type="submit">Prepare Direct Inquiry</button>
              <div id="c-out" class="form-status"></div>
            </form>
          </div>
        </div></section>\`;
    } else if (route === '/blogs' || route.startsWith('/blogs?page=')) {
      if (route.includes('page=2')) blogPage = 2;
      else if (route === '/blogs' && !blogQuery && blogFilter === 'all') blogPage = 1;
      const cats = ['all', ...Array.from(new Set(POSTS.map(p => p.category))).sort()];
      const filtered = POSTS.filter(p => {
        const cOk = blogFilter === 'all' || p.category === blogFilter;
        const qOk = !blogQuery || (p.title + ' ' + p.description + ' ' + p.category).toLowerCase().includes(blogQuery);
        return cOk && qOk;
      });
      const perPage = 20;
      const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
      if (blogPage > totalPages) blogPage = totalPages;
      const start = (blogPage - 1) * perPage;
      const slice = filtered.slice(start, start + perPage);

      updateSeo({
        url: blogPage === 2 ? '/blogs?page=2' : '/blogs', canon: '/blogs',
        title: 'Prop Firm Trading Blogs & Funded Challenge Guides (2026) | Prop Firm Passing Service',
        desc: 'Read all 34 complete prop firm trading articles: FTMO & FundedNext guides, daily drawdown rules, Expert Advisors, risk management frameworks, and funded strategies.',
        schema: 'Blog + 34 Complete BlogPosting Articles + BreadcrumbList'
      });

      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li>Blogs\${blogPage === 2 ? ' (Page 2)' : ''}</li></ol>
          <span class="eyebrow">Prop Firm Knowledge Library · All 34 Complete Articles</span>
          <h1>Prop Firm Trading Insights &amp; Expert Guides</h1>
          <p class="section-lead">Click any of the 34 articles across Page 1 (1–20) and Page 2 (21–34) to read the complete, full-body SEO article with data tables, checklists, and policy links.</p>
        </div></section>
        <section class="section"><div class="container">
          <div class="blog-controls">
            <div class="filter-pills">\${cats.map(c => '<button class="filter-btn' + (blogFilter === c ? ' is-active' : '') + '" data-cat="' + c + '" type="button">' + (c === 'all' ? 'All (' + POSTS.length + ')' : c) + '</button>').join('')}</div>
            <div class="blog-search-wrap"><input id="b-search" class="field-input" type="search" value="\${blogQuery}" placeholder="Search guides (FTMO, drawdown, EA)..."></div>
          </div>
          <div class="blog-grid">\${slice.map(renderBlogCard).join('')}</div>
          <div class="pagination">
            <span class="pagination-status">Showing \${filtered.length ? start + 1 : 0} to \${Math.min(start + perPage, filtered.length)} of \${filtered.length} articles</span>
            <div class="pagination-links">
              <button class="page-btn\${blogPage === 1 ? ' is-active' : ''}" data-bpage="1" type="button">1</button>
              \${totalPages > 1 ? '<button class="page-btn' + (blogPage === 2 ? ' is-active' : '') + '" data-bpage="2" type="button">2</button>' : ''}
            </div>
          </div>
        </div></section>
        <section class="section section--surface"><div class="container"><h2 class="section-title" style="margin-bottom:1.5rem;">Cornerstone Policy Handbooks</h2>\${renderPolicyCards()}</div></section>\`;
    } else if (route.startsWith('/blog/')) {
      const slug = route.replace('/blog/', '');
      const post = POSTS.find(p => p.slug === slug) || POSTS[0];
      const related = POSTS.filter(p => p.slug !== post.slug && p.category === post.category).concat(POSTS.filter(p => p.slug !== post.slug && p.category !== post.category)).slice(0, 3);
      updateSeo({
        url: '/blog/' + post.slug, canon: '/blog/' + post.slug,
        title: post.title + ' | Prop Firm Passing Service',
        desc: post.description,
        schema: 'BlogPosting (' + post.wordCount + ' words) + BreadcrumbList'
      });
      root.innerHTML = \`
        <section class="page-hero"><div class="container">
          <ol class="breadcrumbs"><li><a href="/" data-route="/">Home</a></li><li><a href="/blogs" data-route="/blogs">Blogs</a></li><li>\${post.category}</li></ol>
          <span class="eyebrow">\${post.category} · \${fmtDate(post.date)} · \${post.readTime} · \${post.wordCount} Words</span>
          <h1>\${post.title}</h1>
          <p class="section-lead">\${post.description}</p>
        </div></section>
        <section class="section"><div class="container article-layout">
          <article>
            <div class="article-cover"><img src="\${imgSrc(post.image)}" alt="\${post.imageAlt}"></div>
            <div class="article-byline">
              <span><strong>Author:</strong> London Trading Research Desk</span>
              <span><strong>Published:</strong> \${fmtDate(post.date)}</span>
              <span><strong>Updated:</strong> \${fmtDate(post.updated)}</span>
              <span><strong>Length:</strong> \${post.wordCount} words (\${post.readTime})</span>
            </div>
            <div class="prose">\${post.bodyHtml}</div>
            <div class="callout-box" style="margin-top:2.25rem;">
              <span class="eyebrow" style="margin-bottom:0.4rem;">Essential Policy &amp; Strategy Handbooks</span>
              <ul style="margin-left:1.2rem;display:flex;flex-direction:column;gap:0.45rem;">
                <li><a href="\${SITE.policyGuide1Path}" data-route="\${SITE.policyGuide1Path}" style="color:var(--gold-400);font-weight:700;text-decoration:underline;">\${SITE.policyGuide1Title}</a></li>
                <li><a href="\${SITE.policyGuide2Path}" data-route="\${SITE.policyGuide2Path}" style="color:var(--gold-400);font-weight:700;text-decoration:underline;">\${SITE.policyGuide2Title}</a></li>
              </ul>
            </div>
          </article>
          <aside class="article-sidebar">
            \${post.toc.length ? '<div class="toc-box"><div class="toc-title">Table of Contents</div><ul class="toc-list">' + post.toc.map(h => '<li><a href="#' + h.id + '">' + h.title + '</a></li>').join('') + '</ul></div>' : ''}
            <div class="sidebar-cta">
              <h3>Need Challenge Support?</h3>
              <p>Zero login or sign-up. Message our London desk directly with your firm and account tier.</p>
              <div style="display:flex;flex-direction:column;gap:0.55rem;">
                <a class="btn btn--primary btn--sm btn--block" href="\${SITE.telegram}" target="_blank" rel="noopener noreferrer">Text on Telegram</a>
                <a class="btn btn--outline btn--sm btn--block" href="\${SITE.whatsapp}" target="_blank" rel="noopener noreferrer">Text on WhatsApp</a>
                <a class="btn btn--ghost-light btn--sm btn--block" href="/packages" data-route="/packages">View Packages ($50–$3K)</a>
              </div>
            </div>
          </aside>
        </div></section>
        <section class="section section--surface"><div class="container">
          <div class="section-header section-header--split"><h2 class="section-title">Related Articles</h2><a class="btn btn--outline" href="/blogs" data-route="/blogs">Back to All 34 Blogs &rarr;</a></div>
          <div class="blog-grid">\${related.map(renderBlogCard).join('')}</div>
        </div></section>\`;
    }

    bindEvents();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Global delegated click routing for ALL internal links (nav, cards, footer, and inline links inside all 34 full blog bodies)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    const target = a.getAttribute('data-route') || a.getAttribute('href');
    if (!target) return;
    if (target.startsWith('#')) return;
    if (target.startsWith('/')) {
      e.preventDefault();
      navigate(target);
    } else if (target.startsWith(SITE.origin + '/')) {
      e.preventDefault();
      navigate(target.slice(SITE.origin.length));
    }
  });

  function bindEvents() {

    document.querySelectorAll('.faq-trigger').forEach(btn => {
      btn.onclick = () => {
        const item = btn.closest('.faq-item');
        const next = item.getAttribute('data-open') !== 'true';
        item.setAttribute('data-open', String(next));
        btn.setAttribute('aria-expanded', String(next));
      };
    });

    const ef = document.getElementById('e-firm'), es = document.getElementById('e-size'), ep = document.getElementById('e-phase');
    if (ef && es && ep) {
      const MAP = {
        '5000':['Starter (2K–10K)','$50','$250 (5%)','$500 (10%)'],
        '10000':['Starter (2K–10K)','$50','$500 (5%)','$1,000 (10%)'],
        '25000':['Basic (25K–50K)','$100','$1,250 (5%)','$2,500 (10%)'],
        '50000':['Basic (25K–50K)','$100','$2,500 (5%)','$5,000 (10%)'],
        '100000':['Professional (100K)','$200','$5,000 (5%)','$10,000 (10%)'],
        '200000':['Advanced (200K–300K)','$350','$10,000 (5%)','$20,000 (10%)'],
        '300000':['Advanced (200K–300K)','$350','$15,000 (5%)','$30,000 (10%)'],
        '500000':['Premium (500K)','$800','$25,000 (5%)','$50,000 (10%)'],
        '1000000':['Elite (1M)','$3,000','$50,000 (5%)','$100,000 (10%)']
      };
      const sync = () => {
        const d = MAP[es.value] || MAP['100000'];
        document.getElementById('eo-pkg').textContent = d[0];
        document.getElementById('eo-fee').textContent = d[1] + ' + 15% payout';
        document.getElementById('eo-day').textContent = d[2];
        document.getElementById('eo-max').textContent = d[3];
        const msg = 'Hello, I am interested in the ' + d[0] + ' package (' + d[1] + ') for a ' + es.options[es.selectedIndex].text + ' ' + ef.value + ' (' + ep.value + ') challenge.';
        document.getElementById('eo-wa').href = SITE.whatsapp + '?text=' + encodeURIComponent(msg);
      };
      [ef, es, ep].forEach(x => x.onchange = sync);
      sync();
    }

    document.querySelectorAll('[data-cat]').forEach(b => {
      b.onclick = () => { blogFilter = b.getAttribute('data-cat'); blogPage = 1; navigate('/blogs'); };
    });
    document.querySelectorAll('[data-bpage]').forEach(b => {
      b.onclick = () => { blogPage = parseInt(b.getAttribute('data-bpage'), 10); navigate(blogPage === 2 ? '/blogs?page=2' : '/blogs'); };
    });
    const bs = document.getElementById('b-search');
    if (bs) {
      bs.oninput = () => {
        blogQuery = bs.value.trim().toLowerCase();
        blogPage = 1;
        const pos = bs.selectionStart;
        navigate('/blogs');
        const nextBs = document.getElementById('b-search');
        if (nextBs) { nextBs.focus(); nextBs.setSelectionRange(pos, pos); }
      };
    }

    const cf = document.getElementById('c-form');
    if (cf) {
      cf.onsubmit = (e) => {
        e.preventDefault();
        const txt = 'Prop Firm Inquiry\\nName: ' + document.getElementById('c-name').value + '\\nChallenge: ' + document.getElementById('c-firm').value + '\\nDetails: ' + document.getElementById('c-msg').value;
        const out = document.getElementById('c-out');
        out.classList.add('is-visible');
        out.innerHTML = 'Ready to send — <a href="' + SITE.whatsapp + '?text=' + encodeURIComponent(txt) + '" target="_blank" style="text-decoration:underline;font-weight:700;">Open in WhatsApp</a> or <a href="' + SITE.telegram + '" target="_blank" style="text-decoration:underline;font-weight:700;">Message on Telegram</a>.';
      };
    }
  }

  document.getElementById('mobile-toggle').onclick = () => document.getElementById('mobile-drawer').classList.toggle('is-open');
  document.getElementById('seo-toggle').onclick = (e) => {
    document.getElementById('seo-drawer').classList.toggle('is-open');
    e.target.classList.toggle('is-active');
  };
  document.getElementById('vp-desktop').onclick = () => {
    document.getElementById('viewport-shell').classList.remove('is-mobile');
    document.getElementById('vp-desktop').classList.add('is-active');
    document.getElementById('vp-mobile').classList.remove('is-active');
  };
  document.getElementById('vp-mobile').onclick = () => {
    document.getElementById('viewport-shell').classList.add('is-mobile');
    document.getElementById('vp-mobile').classList.add('is-active');
    document.getElementById('vp-desktop').classList.remove('is-active');
  };

  document.querySelectorAll('#preview-tabs .ptab').forEach(btn => {
    btn.onclick = () => {
      const target = btn.getAttribute('data-route');
      if (target) navigate(target);
    };
  });

  navigate('/');

  const tawkFab = document.getElementById('tawk-fab');
  const tawkPanel = document.getElementById('tawk-panel');
  const tawkClose = document.getElementById('tawk-close');
  const tawkForm = document.getElementById('tawk-form');
  const tawkInput = document.getElementById('tawk-input');
  const tawkBody = document.getElementById('tawk-body');
  if (tawkFab && tawkPanel) {
    tawkFab.onclick = () => tawkPanel.classList.toggle('is-open');
    tawkClose.onclick = () => tawkPanel.classList.remove('is-open');
    tawkForm.onsubmit = (e) => {
      e.preventDefault();
      const val = tawkInput.value.trim();
      if (!val) return;
      const u = document.createElement('div');
      u.className = 'tawk-msg tawk-msg--user';
      u.textContent = val;
      tawkBody.appendChild(u);
      tawkInput.value = '';
      setTimeout(() => {
        const a = document.createElement('div');
        a.className = 'tawk-msg tawk-msg--agent';
        a.innerHTML = 'Thanks! On your live domain this connects straight to your Tawk.to dashboard (<code>6a5564fcf9a2241d47e6e561</code>). You can also reach us instantly on <a href="' + SITE.whatsapp + '" target="_blank" style="color:#E0B93E;text-decoration:underline;font-weight:700;">WhatsApp</a>.';
        tawkBody.appendChild(a);
        tawkBody.scrollTop = tawkBody.scrollHeight;
      }, 320);
      tawkBody.scrollTop = tawkBody.scrollHeight;
    };
  }
})();
</script>

<div class="tawk-preview-wrap" id="tawk-preview-wrap" aria-label="Tawk.to Live Chat">
  <div class="tawk-preview-panel" id="tawk-panel" role="dialog" aria-label="Live Support Chat">
    <div class="tawk-preview-head">
      <div class="tawk-preview-title">
        <span class="tawk-online-dot" aria-hidden="true"></span>
        <div>
          <strong>PropFirmPass Live Support</strong>
          <span>Tawk.to Connected · Online</span>
        </div>
      </div>
      <button class="tawk-close-btn" id="tawk-close" type="button" aria-label="Close chat">&times;</button>
    </div>
    <div class="tawk-preview-body" id="tawk-body">
      <div class="tawk-msg tawk-msg--agent">Welcome to PropFirmPass! Share your prop firm (FTMO, FundedNext, The5ers, FundingPips) and account size to get started—zero sign-up required.</div>
    </div>
    <form class="tawk-preview-foot" id="tawk-form">
      <input id="tawk-input" type="text" placeholder="Type a message..." autocomplete="off">
      <button type="submit">Send</button>
    </form>
    <div class="tawk-preview-meta">Powered by Tawk.to · Embedded live across all 44 site pages</div>
  </div>
  <button class="tawk-fab" id="tawk-fab" type="button">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
    <span>Live Chat</span>
  </button>
</div>

<!--Start of Tawk.to Script-->
<script type="text/javascript">
var Tawk_API=Tawk_API||{}, Tawk_LoadStart=new Date();
Tawk_API.onLoad = function(){
  var w = document.getElementById('tawk-preview-wrap');
  if (w) w.classList.add('is-live-loaded');
};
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

fs.writeFileSync(ARTIFACT_PREVIEW, previewHtml, 'utf8');

const totalWords = fullPosts.reduce((sum, p) => sum + p.wordCount, 0);
console.log(`Built HD Black & Gold self-contained preview (${Math.round(Buffer.byteLength(previewHtml) / 1024)} KB):`);
console.log(`  - Embedded HD Black & Gold WebP photos: ${Object.keys(IMG_MAP).length}`);
console.log(`  - Complete full-body blogs embedded: ${fullPosts.length} (${totalWords.toLocaleString()} total words)`);
console.log(`  - Complete pillar policy guides embedded: ${fullPolicies.length}`);
