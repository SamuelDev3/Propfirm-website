(function () {
  'use strict';

  /* 1. Mobile Navigation Drawer */
  const toggleBtn = document.getElementById('mobile-menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  if (toggleBtn && drawer) {
    const closeDrawer = () => {
      drawer.classList.remove('is-open');
      toggleBtn.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    };
    toggleBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('is-open');
      toggleBtn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
    });
    drawer.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeDrawer));
  }

  /* 2. Accessible FAQ Accordion */
  document.querySelectorAll('.faq-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const isOpen = item.getAttribute('data-open') === 'true';
      item.setAttribute('data-open', String(!isOpen));
      btn.setAttribute('aria-expanded', String(!isOpen));
    });
  });

  /* 3. Interactive Prop Firm Challenge Package Estimator (Zero Login) */
  const estFirm = document.getElementById('est-firm');
  const estSize = document.getElementById('est-size');
  const estPhase = document.getElementById('est-phase');
  if (estFirm && estSize && estPhase) {
    const TIER_MAP = {
      '5000': { name: 'Starter (2K–10K)', fee: '$50', daily: '$250 (5%)', max: '$500 (10%)' },
      '10000': { name: 'Starter (2K–10K)', fee: '$50', daily: '$500 (5%)', max: '$1,000 (10%)' },
      '25000': { name: 'Basic (25K–50K)', fee: '$100', daily: '$1,250 (5%)', max: '$2,500 (10%)' },
      '50000': { name: 'Basic (25K–50K)', fee: '$100', daily: '$2,500 (5%)', max: '$5,000 (10%)' },
      '100000': { name: 'Professional (100K)', fee: '$200', daily: '$5,000 (5%)', max: '$10,000 (10%)' },
      '200000': { name: 'Advanced (200K–300K)', fee: '$350', daily: '$10,000 (5%)', max: '$20,000 (10%)' },
      '300000': { name: 'Advanced (200K–300K)', fee: '$350', daily: '$15,000 (5%)', max: '$30,000 (10%)' },
      '500000': { name: 'Premium (500K)', fee: '$800', daily: '$25,000 (5%)', max: '$50,000 (10%)' },
      '1000000': { name: 'Elite (1M)', fee: '$3,000', daily: '$50,000 (5%)', max: '$100,000 (10%)' }
    };

    const outPkg = document.getElementById('est-out-package');
    const outFee = document.getElementById('est-out-fee');
    const outDaily = document.getElementById('est-out-daily');
    const outMax = document.getElementById('est-out-max');
    const waLink = document.getElementById('est-wa-cta');
    const tgLink = document.getElementById('est-tg-cta');

    const updateEstimator = () => {
      const sizeKey = estSize.value;
      const info = TIER_MAP[sizeKey] || TIER_MAP['100000'];
      const firm = estFirm.value;
      const phase = estPhase.value;
      const sizeLabel = estSize.options[estSize.selectedIndex].text;

      if (outPkg) outPkg.textContent = info.name;
      if (outFee) outFee.textContent = info.fee + ' + 15% payout';
      if (outDaily) outDaily.textContent = info.daily;
      if (outMax) outMax.textContent = info.max;

      const msg = `Hello, I'm interested in the ${info.name} package (${info.fee}) for a ${sizeLabel} ${firm} (${phase}) prop firm challenge.`;
      if (waLink) waLink.href = `https://wa.me/447308310816?text=${encodeURIComponent(msg)}`;
      if (tgLink) tgLink.href = `https://t.me/mypropfirmpassingservice`;
    };

    [estFirm, estSize, estPhase].forEach((el) => el.addEventListener('change', updateEstimator));
    updateEstimator();
  }

  /* 4. Blog Index Pagination (?page=1 & ?page=2), Category Filter & Search */
  const blogGrid = document.getElementById('blog-posts-grid');
  if (blogGrid) {
    const PER_PAGE = 20;
    const allCards = Array.from(blogGrid.querySelectorAll('.blog-card'));
    const filterBtns = Array.from(document.querySelectorAll('.filter-btn'));
    const searchInput = document.getElementById('blog-search-input');
    const statusEl = document.getElementById('pagination-status');
    const linksEl = document.getElementById('pagination-links');

    let activeCategory = 'all';
    let searchTerm = '';
    let currentPage = Math.max(1, parseInt(new URLSearchParams(window.location.search).get('page') || '1', 10) || 1);

    const renderBlogView = (updateHistory) => {
      const matched = allCards.filter((card) => {
        const cat = (card.getAttribute('data-category') || '').toLowerCase();
        const text = (card.getAttribute('data-search') || '').toLowerCase();
        const catOk = activeCategory === 'all' || cat === activeCategory;
        const searchOk = !searchTerm || text.includes(searchTerm);
        return catOk && searchOk;
      });

      const total = matched.length;
      const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
      if (currentPage > totalPages) currentPage = totalPages;

      const startIdx = (currentPage - 1) * PER_PAGE;
      const endIdx = Math.min(startIdx + PER_PAGE, total);

      allCards.forEach((card) => card.classList.add('is-hidden'));
      matched.slice(startIdx, endIdx).forEach((card) => card.classList.remove('is-hidden'));

      if (statusEl) {
        statusEl.textContent = total === 0
          ? 'No articles match your filter.'
          : `Showing ${startIdx + 1} to ${endIdx} of ${total} articles`;
      }

      if (linksEl) {
        linksEl.innerHTML = '';
        if (totalPages > 1) {
          const prev = document.createElement('a');
          prev.className = 'page-btn';
          prev.href = currentPage > 1 ? (currentPage - 1 === 1 ? '/blogs' : `/blogs?page=${currentPage - 1}`) : '#';
          prev.textContent = 'Prev';
          if (currentPage <= 1) prev.setAttribute('aria-disabled', 'true');
          prev.addEventListener('click', (e) => {
            e.preventDefault();
            if (currentPage > 1) {
              currentPage -= 1;
              renderBlogView(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          });
          linksEl.appendChild(prev);

          for (let p = 1; p <= totalPages; p++) {
            const a = document.createElement('a');
            a.className = 'page-btn' + (p === currentPage ? ' is-active' : '');
            a.href = p === 1 ? '/blogs' : `/blogs?page=${p}`;
            a.textContent = String(p);
            if (p === currentPage) a.setAttribute('aria-current', 'page');
            a.addEventListener('click', (e) => {
              e.preventDefault();
              currentPage = p;
              renderBlogView(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
            linksEl.appendChild(a);
          }

          const next = document.createElement('a');
          next.className = 'page-btn';
          next.href = currentPage < totalPages ? `/blogs?page=${currentPage + 1}` : '#';
          next.textContent = 'Next';
          if (currentPage >= totalPages) next.setAttribute('aria-disabled', 'true');
          next.addEventListener('click', (e) => {
            e.preventDefault();
            if (currentPage < totalPages) {
              currentPage += 1;
              renderBlogView(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          });
          linksEl.appendChild(next);
        }
      }

      if (updateHistory && window.history && window.history.replaceState) {
        const nextUrl = currentPage === 1 ? '/blogs' : `/blogs?page=${currentPage}`;
        window.history.replaceState({}, '', nextUrl);
      }
    };

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterBtns.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        activeCategory = (btn.getAttribute('data-filter') || 'all').toLowerCase();
        currentPage = 1;
        renderBlogView(true);
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchTerm = searchInput.value.trim().toLowerCase();
        currentPage = 1;
        renderBlogView(false);
      });
    }

    renderBlogView(false);
  }

  /* 5. Reading Progress Bar & Active TOC Highlight */
  const progressBar = document.getElementById('reading-progress');
  const articleBody = document.querySelector('.prose');
  if (progressBar && articleBody) {
    const onScroll = () => {
      const rect = articleBody.getBoundingClientRect();
      const total = articleBody.offsetHeight - window.innerHeight * 0.6;
      const passed = -rect.top;
      const pct = Math.max(0, Math.min(100, (passed / Math.max(1, total)) * 100));
      progressBar.style.width = pct + '%';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  const tocLinks = Array.from(document.querySelectorAll('.toc-list a'));
  if (tocLinks.length > 0 && 'IntersectionObserver' in window) {
    const headings = tocLinks
      .map((a) => document.getElementById(a.getAttribute('href').slice(1)))
      .filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            tocLinks.forEach((l) => l.classList.remove('is-active'));
            const match = tocLinks.find((l) => l.getAttribute('href') === '#' + entry.target.id);
            if (match) match.classList.add('is-active');
          }
        });
      },
      { rootMargin: '-96px 0px -65% 0px' }
    );
    headings.forEach((h) => observer.observe(h));
  }

  /* 6. Direct Contact Form Dispatch (No Login / Instant WhatsApp or Email) */
  const contactForm = document.getElementById('direct-contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (document.getElementById('cf-name')?.value || '').trim();
      const email = (document.getElementById('cf-email')?.value || '').trim();
      const firm = (document.getElementById('cf-firm')?.value || '').trim();
      const size = (document.getElementById('cf-size')?.value || '').trim();
      const message = (document.getElementById('cf-message')?.value || '').trim();
      const status = document.getElementById('cf-status');

      const composed = `Prop Firm Challenge Inquiry\nName: ${name}\nEmail: ${email}\nFirm: ${firm}\nAccount Size: ${size}\nDetails: ${message}`;
      const waUrl = `https://wa.me/447308310816?text=${encodeURIComponent(composed)}`;
      const mailUrl = `mailto:Cityarts189@gmail.com?subject=${encodeURIComponent(`Challenge Support Inquiry — ${firm || 'Prop Firm'} (${size || 'Custom'})`)}&body=${encodeURIComponent(composed)}`;

      if (status) {
        status.innerHTML = `Your inquiry is ready — <a href="${waUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">send immediately on WhatsApp</a>, <a href="https://t.me/mypropfirmpassingservice" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">message us on Telegram</a>, or <a href="${mailUrl}" style="text-decoration:underline;font-weight:700;">open in your email app</a>.`;
        status.classList.add('is-visible');
      }
    });
  }
})();
