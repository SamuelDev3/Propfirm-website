/* ==========================================================================
   PropFirmPass — Dynamic Pages CMS Blog Index & Markdown Post Reader
   Zero-dependency runtime for /blog (blog.html) and /post.html?slug=<slug>
   ========================================================================== */

(function () {
  'use strict';

  const SITE_ORIGIN = 'https://mypropfirmpassingservice.com';

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(isoDate) {
    if (!isoDate) return '';
    const d = new Date(isoDate + 'T12:00:00Z');
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    });
  }

  function slugifyHeading(str) {
    return (
      String(str || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'section'
    );
  }

  function unquote(val) {
    const v = val.trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
    }
    return v;
  }

  function parseFrontmatter(raw) {
    const normalized = String(raw || '').replace(/\r\n/g, '\n');
    if (!normalized.startsWith('---\n')) {
      return { meta: {}, body: normalized.trim() };
    }
    const endIdx = normalized.indexOf('\n---\n', 4);
    if (endIdx === -1) {
      return { meta: {}, body: normalized.trim() };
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
      meta[key] = unquote(trimmed.slice(colon + 1));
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
      const isExternal = /^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith(SITE_ORIGIN);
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
    const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    const html = [];
    const toc = [];
    const usedIds = new Set();

    const makeUniqueId = (text) => {
      const base = slugifyHeading(text);
      let candidate = base;
      let n = 2;
      while (usedIds.has(candidate)) candidate = `${base}-${n++}`;
      usedIds.add(candidate);
      return candidate;
    };

    let i = 0;
    while (i < lines.length) {
      const trimmed = lines[i].trim();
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

      // Headings (## to ####)
      const hMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        const rawTitle = hMatch[2].replace(/\*\*/g, '').trim();
        const id = makeUniqueId(rawTitle);
        if (level === 2) toc.push({ id, title: rawTitle });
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
        i += 2;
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

      // Unordered list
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

      // Paragraph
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

  function renderCardHtml(post, linkToReader, headingTag) {
    const tag = headingTag || (linkToReader ? 'h3' : 'h2');
    const href = linkToReader ? `/post.html?slug=${encodeURIComponent(post.slug)}` : post.url || `/blog/${post.slug}`;
    const excerpt = post.excerpt || post.description || '';
    const img = post.cover_image || post.image || '/assets/images/blog/blog-challenge-guide.jpg';
    return `<article class="blog-card" data-category="${escHtml((post.category || '').toLowerCase())}">
      <a class="blog-card-thumb" href="${escHtml(href)}">
        <img src="${escHtml(img)}" alt="${escHtml(post.imageAlt || post.title)}" width="1344" height="756" loading="lazy" decoding="async">
      </a>
      <div class="blog-card-content">
        <div class="blog-meta">
          <span class="blog-cat">${escHtml(post.category || 'Prop Firm Passing')}</span>
          <span>&middot;</span>
          <time datetime="${escHtml(post.date)}">${escHtml(formatDate(post.date))}</time>
          <span>&middot;</span>
          <span>${escHtml(post.readTime || '8 min read')}</span>
        </div>
        <${tag}><a href="${escHtml(href)}">${escHtml(post.title)}</a></${tag}>
        <p class="blog-excerpt">${escHtml(excerpt)}</p>
        <a class="text-link" href="${escHtml(href)}">Read More &rarr;</a>
      </div>
    </article>`;
  }

  /* ------------------------------------------------------------------------
     1. /blog (blog.html) — Dynamic posts.json Card Grid, Filters & Pagination
     ------------------------------------------------------------------------ */
  async function initBlogIndex() {
    const grid = document.getElementById('dynamic-blog-grid');
    if (!grid) return;

    const filterWrap = document.getElementById('dynamic-filter-pills');
    const searchInput = document.getElementById('dynamic-blog-search');
    const statusEl = document.getElementById('dynamic-pagination-status');
    const linksEl = document.getElementById('dynamic-pagination-links');
    const countEl = document.getElementById('dynamic-post-count');
    const PER_PAGE = 20;

    try {
      const res = await fetch('/posts.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('Unable to load posts.json');
      const posts = await res.json();

      if (countEl) countEl.textContent = String(posts.length);

      const categories = ['All', ...Array.from(new Set(posts.map((p) => p.category).filter(Boolean)))];
      let activeCategory = 'all';
      let query = '';
      const params = new URLSearchParams(window.location.search);
      let currentPage = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);

      if (filterWrap) {
        filterWrap.innerHTML = categories
          .map((cat) => {
            const val = cat === 'All' ? 'all' : cat.toLowerCase();
            return `<button type="button" class="filter-btn${val === 'all' ? ' is-active' : ''}" data-cat="${escHtml(val)}">${escHtml(cat)}</button>`;
          })
          .join('');
        filterWrap.querySelectorAll('.filter-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeCategory = btn.getAttribute('data-cat') || 'all';
            currentPage = 1;
            filterWrap.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
            render();
          });
        });
      }

      if (searchInput) {
        searchInput.addEventListener('input', () => {
          query = searchInput.value.trim().toLowerCase();
          currentPage = 1;
          render();
        });
      }

      function render() {
        const filtered = posts.filter((p) => {
          const catMatch = activeCategory === 'all' || (p.category || '').toLowerCase() === activeCategory;
          if (!catMatch) return false;
          if (!query) return true;
          const hay = `${p.title} ${p.description} ${p.category} ${p.keywords || ''}`.toLowerCase();
          return hay.includes(query);
        });

        const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
        if (currentPage > totalPages) currentPage = totalPages;
        const start = (currentPage - 1) * PER_PAGE;
        const slice = filtered.slice(start, start + PER_PAGE);

        if (slice.length === 0) {
          grid.innerHTML =
            '<div class="callout-box" style="grid-column:1/-1;"><p>No articles match your current filter or search. Try clearing the search box or switching back to <strong>All</strong>.</p></div>';
        } else {
          grid.innerHTML = slice.map((p) => renderCardHtml(p, false)).join('\n');
        }

        if (statusEl) {
          const shownStart = filtered.length === 0 ? 0 : start + 1;
          const shownEnd = Math.min(filtered.length, start + PER_PAGE);
          statusEl.textContent = `Showing ${shownStart}–${shownEnd} of ${filtered.length} articles (Page ${currentPage} of ${totalPages})`;
        }

        if (linksEl) {
          let html = `<button type="button" class="page-btn" data-page="${currentPage - 1}"${currentPage <= 1 ? ' aria-disabled="true"' : ''}>&larr; Prev</button>`;
          for (let p = 1; p <= totalPages; p++) {
            html += `<button type="button" class="page-btn${p === currentPage ? ' is-active' : ''}" data-page="${p}"${p === currentPage ? ' aria-current="page"' : ''}>${p}</button>`;
          }
          html += `<button type="button" class="page-btn" data-page="${currentPage + 1}"${currentPage >= totalPages ? ' aria-disabled="true"' : ''}>Next &rarr;</button>`;
          linksEl.innerHTML = html;
          linksEl.querySelectorAll('.page-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
              const target = parseInt(btn.getAttribute('data-page') || '1', 10);
              if (target >= 1 && target <= totalPages && target !== currentPage) {
                currentPage = target;
                const url = new URL(window.location.href);
                if (currentPage === 1) url.searchParams.delete('page');
                else url.searchParams.set('page', String(currentPage));
                window.history.replaceState({}, '', url.toString());
                render();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            });
          });
        }
      }

      render();
    } catch (err) {
      grid.innerHTML =
        '<div class="callout-box" style="grid-column:1/-1;"><p>Could not load blog posts right now. Visit <a href="/blogs">our pre-rendered blog archive</a>.</p></div>';
    }
  }

  /* ------------------------------------------------------------------------
     2. /post.html?slug=<slug> — Dynamic Markdown Post Reader
     ------------------------------------------------------------------------ */
  async function initMarkdownReader() {
    const bodyEl = document.getElementById('md-post-body');
    if (!bodyEl) return;

    const params = new URLSearchParams(window.location.search);
    let slug = (params.get('slug') || window.location.hash.replace(/^#/, '') || '').trim();

    try {
      const manifestRes = await fetch('/posts.json', { cache: 'no-cache' });
      const posts = manifestRes.ok ? await manifestRes.json() : [];

      if (!slug && posts.length > 0) {
        slug = posts[0].slug;
      }
      if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
        throw new Error('Invalid article slug');
      }

      const idx = posts.findIndex((p) => p.slug === slug);
      const manifestEntry = idx !== -1 ? posts[idx] : null;
      const mdPath = (manifestEntry && manifestEntry.file) || `/content/posts/${slug}.md`;

      const mdRes = await fetch(mdPath, { cache: 'no-cache' });
      if (!mdRes.ok) throw new Error('Markdown post not found');
      const rawMd = await mdRes.text();

      const { meta, body } = parseFrontmatter(rawMd);
      const words = body.split(/\s+/).filter(Boolean).length;

      const title = meta.title || (manifestEntry && manifestEntry.title) || slug;
      const description =
        meta.excerpt || meta.description || (manifestEntry && (manifestEntry.excerpt || manifestEntry.description)) || '';
      const category = meta.category || (manifestEntry && manifestEntry.category) || 'Prop Firm Passing';
      const date = meta.date || (manifestEntry && manifestEntry.date) || '2026-12-28';
      const updated = meta.updated || (manifestEntry && manifestEntry.updated) || date;
      const image =
        meta.cover_image ||
        meta.image ||
        (manifestEntry && (manifestEntry.cover_image || manifestEntry.image)) ||
        '/assets/images/blog/blog-challenge-guide.jpg';
      const imageAlt = meta.imageAlt || (manifestEntry && manifestEntry.imageAlt) || title;
      const readTime =
        meta.readTime || (manifestEntry && manifestEntry.readTime) || `${Math.max(4, Math.round(words / 215))} min read`;

      let renderedHtml = '';
      let toc = [];

      if (window.marked && typeof window.marked.parse === 'function') {
        const rawHtml = window.marked.parse(body, { gfm: true, breaks: false });
        renderedHtml =
          window.DOMPurify && typeof window.DOMPurify.sanitize === 'function'
            ? window.DOMPurify.sanitize(rawHtml, { USE_PROFILES: { html: true } })
            : rawHtml;
      } else {
        const fallback = parseMarkdown(body);
        renderedHtml = fallback.html;
        toc = fallback.toc;
      }

      // Update SEO metadata dynamically
      document.title = `${title} | Prop Firm Passing Service`;
      const descMeta = document.querySelector('meta[name="description"]');
      if (descMeta && description) descMeta.setAttribute('content', description);
      const canonLink = document.querySelector('link[rel="canonical"]');
      if (canonLink) canonLink.setAttribute('href', `${SITE_ORIGIN}/blog/${slug}`);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', `${title} | Prop Firm Passing Service`);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc && description) ogDesc.setAttribute('content', description);
      const ogImg = document.querySelector('meta[property="og:image"]');
      if (ogImg) ogImg.setAttribute('content', image.startsWith('http') ? image : `${SITE_ORIGIN}${image}`);

      // Inject BlogPosting JSON-LD
      const ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: title,
        description,
        image: image.startsWith('http') ? image : `${SITE_ORIGIN}${image}`,
        datePublished: date,
        dateModified: updated,
        wordCount: words,
        articleSection: category,
        author: { '@type': 'Organization', name: 'Prop Firm Passing Service' },
        publisher: { '@type': 'Organization', name: 'Prop Firm Passing Service', url: SITE_ORIGIN },
        mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_ORIGIN}/blog/${slug}` }
      });
      document.head.appendChild(ld);

      // Populate Hero & Breadcrumbs
      const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      setText('md-post-crumb', title.length > 48 ? `${title.slice(0, 48)}…` : title);
      setText('md-post-eyebrow', `${category} · ${formatDate(date)} · ${readTime}`);
      setText('md-post-title', title);
      setText('md-post-lead', description);
      setText('md-post-published', formatDate(date));
      setText('md-post-updated', formatDate(updated));
      setText('md-post-readtime', readTime);

      const coverImg = document.getElementById('md-post-cover');
      if (coverImg) {
        coverImg.src = image;
        coverImg.alt = imageAlt;
      }

      bodyEl.innerHTML = renderedHtml;

      // Post-process rendered Markdown DOM for TOC anchors, responsive tables, images & disclaimers
      if (window.marked) {
        const usedIds = new Set();
        toc = [];
        bodyEl.querySelectorAll('h2, h3, h4').forEach((heading) => {
          const text = heading.textContent.trim();
          const base = slugifyHeading(text);
          let id = base;
          let n = 2;
          while (usedIds.has(id)) id = `${base}-${n++}`;
          usedIds.add(id);
          heading.id = id;
          if (heading.tagName === 'H2') toc.push({ id, title: text });
        });
        bodyEl.querySelectorAll('table').forEach((table) => {
          if (!table.parentElement || !table.parentElement.classList.contains('table-scroll')) {
            const wrap = document.createElement('div');
            wrap.className = 'table-scroll';
            table.parentNode.insertBefore(wrap, table);
            wrap.appendChild(table);
          }
        });
        bodyEl.querySelectorAll('img').forEach((img) => {
          img.loading = 'lazy';
          img.decoding = 'async';
          img.classList.add('prose-inline-img');
        });
        bodyEl.querySelectorAll('a[href^="http"]').forEach((a) => {
          if (!a.href.startsWith(SITE_ORIGIN)) {
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
          }
        });
        bodyEl.querySelectorAll('p').forEach((p) => {
          if (/^(Risk Disclaimer|Disclaimer):/i.test(p.textContent.trim())) {
            const box = document.createElement('div');
            box.className = 'callout-box callout-box--disclaimer';
            p.parentNode.insertBefore(box, p);
            box.appendChild(p);
          }
        });
      }

      // Populate Sticky Table of Contents
      const tocBox = document.getElementById('md-toc-box');
      const tocList = document.getElementById('md-toc-list');
      if (tocBox && tocList) {
        if (toc.length > 0) {
          tocList.innerHTML = toc.map((h) => `<li><a href="#${escHtml(h.id)}">${escHtml(h.title)}</a></li>`).join('');
          tocBox.style.display = '';
        } else {
          tocBox.style.display = 'none';
        }
      }

      // Prev / Next links
      const navEl = document.getElementById('md-adjacent-nav');
      if (navEl && idx !== -1) {
        const prev = idx > 0 ? posts[idx - 1] : null;
        const next = idx < posts.length - 1 ? posts[idx + 1] : null;
        navEl.innerHTML =
          (prev
            ? `<a class="text-link" href="/post.html?slug=${encodeURIComponent(prev.slug)}">&larr; ${escHtml(prev.title.slice(0, 52))}${prev.title.length > 52 ? '…' : ''}</a>`
            : '<span></span>') +
          (next
            ? `<a class="text-link" href="/post.html?slug=${encodeURIComponent(next.slug)}">${escHtml(next.title.slice(0, 52))}${next.title.length > 52 ? '…' : ''} &rarr;</a>`
            : '<span></span>');
      }

      // Related posts
      const relGrid = document.getElementById('md-related-grid');
      if (relGrid && posts.length > 1) {
        const related = posts
          .filter((p) => p.slug !== slug)
          .sort((a, b) => (a.category === category ? -1 : 1) - (b.category === category ? -1 : 1))
          .slice(0, 3);
        relGrid.innerHTML = related.map((p) => renderCardHtml(p, true)).join('\n');
      }
    } catch (err) {
      bodyEl.innerHTML =
        '<div class="callout-box"><p>We could not find that Markdown article. Browse all published articles on the <a href="/blog">Blog Archive</a>.</p></div>';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initBlogIndex();
    initMarkdownReader();
  });
})();
