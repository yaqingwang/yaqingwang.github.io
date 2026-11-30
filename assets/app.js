(function () {
  'use strict';

  const DATA_URL = './data/publications.json';
  const DEFAULT_NEWS_LIMIT = 5;
  const COPY_FEEDBACK_MS = 1400;
  const YEAR_ORDER = [
    '2026', '2025', '2024', '2023', '2022',
    '2021', '2020', '2019', '2018', '2017',
  ];
  const ALLOWED_TOPICS = new Set(['rl', 'llm', 'multimodal', 'data']);
  const BADGE_CLASS_BY_TOPIC = {
    rl: 'badge-rl',
    llm: 'badge-llm',
    multimodal: 'badge-multimodal',
    data: 'badge-data',
  };

  function isSafeUrl(url) {
    if (typeof url !== 'string') return false;
    const trimmed = url.trim();
    return (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('./')
    );
  }

  function buildAuthorNodes(authorsStr) {
    const frag = document.createDocumentFragment();
    const parts = String(authorsStr || '').split(/(Yaqing Wang\*?)/g);
    parts.forEach((part) => {
      if (part.startsWith('Yaqing Wang')) {
        const strong = document.createElement('strong');
        strong.textContent = part;
        frag.appendChild(strong);
      } else {
        frag.appendChild(document.createTextNode(part));
      }
    });
    return frag;
  }

  function generateBibtex(paper) {
    const isPreprint =
      paper.venueShort.startsWith('arXiv') || paper.venueShort === 'Tech Report';
    const isThesis = paper.venueShort === 'Ph.D. Thesis';
    const entryType = isThesis ? 'phdthesis' : isPreprint ? 'article' : 'inproceedings';
    const venueField = isThesis ? 'school' : isPreprint ? 'journal' : 'booktitle';
    return (
      '@' + entryType + '{wang' + paper.year + paper.id + ',\n' +
      '  title={' + paper.title + '},\n' +
      '  author={' + paper.authors.replace(/\*/g, '') + '},\n' +
      '  ' + venueField + '={' + paper.venueFull + '},\n' +
      '  year={' + paper.year + '}\n' +
      '}'
    );
  }

  function initThemeToggle() {
    const bodyEl = document.body;
    const themeBtn = document.getElementById('theme-toggle');
    if (!themeBtn) return;

    let isDark = false;
    themeBtn.addEventListener('click', () => {
      isDark = !isDark;
      bodyEl.classList.toggle('fx-dark', isDark);
      bodyEl.classList.toggle('fx-light', !isDark);
      themeBtn.textContent = isDark ? '\u2600' : '\u263E';
      themeBtn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }

  function initPortraitFallback() {
    const portraitImg = document.getElementById('portrait-img');
    if (!portraitImg) return;
    portraitImg.addEventListener('error', () => {
      portraitImg.classList.add('hidden');
    });
  }

  function renderErrorState(container, message) {
    container.replaceChildren();
    const div = document.createElement('div');
    div.className = 'error-state';
    div.textContent = message;
    container.appendChild(div);
  }

  function initNews(newsItems) {
    const newsListEl = document.getElementById('news-list');
    const toggleBtn = document.getElementById('toggle-news-btn');
    if (!newsListEl || !toggleBtn) return;

    let showAllNews = false;

    function renderNews() {
      newsListEl.replaceChildren();
      const visible = showAllNews ? newsItems : newsItems.slice(0, DEFAULT_NEWS_LIMIT);
      visible.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'news-row';

        const dt = document.createElement('span');
        dt.className = 'news-date';
        dt.textContent = item.date;

        const txt = document.createElement('span');
        txt.className = 'news-text';
        txt.textContent = item.text;

        row.appendChild(dt);
        row.appendChild(txt);
        newsListEl.appendChild(row);
      });

      if (newsItems.length <= DEFAULT_NEWS_LIMIT) {
        toggleBtn.classList.add('hidden');
      } else {
        toggleBtn.textContent = showAllNews
          ? 'Collapse \u2191'
          : 'Show all ' + newsItems.length + ' items \u2193';
      }
    }

    toggleBtn.addEventListener('click', () => {
      showAllNews = !showAllNews;
      renderNews();
    });

    renderNews();
  }

  function initPublications(publications) {
    const pubContainer = document.getElementById('pub-container');
    const pubCountEl = document.getElementById('pub-count');
    const searchInput = document.getElementById('pub-search');
    const scopeBtns = document.querySelectorAll('.scope-btn');
    const topicBtns = document.querySelectorAll('.topic-btn');
    const allScopeBtn = document.querySelector('.scope-btn[data-scope="all"]');

    if (!pubContainer || !pubCountEl || !searchInput) return;

    if (allScopeBtn) {
      allScopeBtn.textContent = 'All (' + publications.length + ')';
    }

    let activeScope = 'selected';
    let activeTopic = 'all';
    let searchQuery = '';

    function renderPublications() {
      pubContainer.replaceChildren();
      const q = searchQuery.trim().toLowerCase();

      const filtered = publications.filter((p) => {
        if (activeScope === 'selected' && !p.selected) return false;
        if (activeScope === 'first' && !p.first) return false;
        if (activeTopic !== 'all') {
          const tags = Array.isArray(p.topics) ? p.topics : [p.topic];
          if (!tags.includes(activeTopic)) return false;
        }
        if (q) {
          const hay = (
            p.title + ' ' + p.authors + ' ' + p.venueShort + ' ' + p.venueFull + ' ' + p.year
          ).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      pubCountEl.textContent = 'Showing ' + filtered.length + ' of ' + publications.length;

      if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent =
          'No matching publications. Try clearing the search or switching to All.';
        pubContainer.appendChild(empty);
        return;
      }

      YEAR_ORDER.forEach((yr) => {
        const group = filtered.filter((p) => p.year === yr);
        if (group.length === 0) return;

        const section = document.createElement('div');
        section.className = 'pub-year-group';

        const yrHeader = document.createElement('div');
        yrHeader.className = 'pub-year-heading';
        yrHeader.textContent = yr;
        section.appendChild(yrHeader);

        group.forEach((p) => {
          const topicKey = ALLOWED_TOPICS.has(p.topic) ? p.topic : 'data';
          const row = document.createElement('article');
          row.className = 'pub-row';

          const left = document.createElement('div');
          const badge = document.createElement('span');
          badge.className = 'venue-badge ' + BADGE_CLASS_BY_TOPIC[topicKey];
          badge.textContent = p.venueShort;
          left.appendChild(badge);

          const right = document.createElement('div');
          right.className = 'pub-main';

          const titleLine = document.createElement('div');
          titleLine.className = 'pub-title';
          titleLine.textContent = p.title;

          if (p.award) {
            const awardPill = document.createElement('span');
            awardPill.className = 'award-pill';
            awardPill.textContent = '\u2605 ' + p.award;
            titleLine.appendChild(awardPill);
          }

          const authorsLine = document.createElement('div');
          authorsLine.className = 'pub-authors';
          authorsLine.appendChild(buildAuthorNodes(p.authors));

          const actionLine = document.createElement('div');
          actionLine.className = 'pub-actions';

          const appendSeparator = () => {
            if (actionLine.childElementCount === 0) return;
            const sep = document.createElement('span');
            sep.className = 'action-sep';
            sep.setAttribute('aria-hidden', 'true');
            sep.textContent = '\u00B7';
            actionLine.appendChild(sep);
          };

          (Array.isArray(p.links) ? p.links : []).forEach((lk) => {
            if (!lk || !isSafeUrl(lk.url)) return;
            appendSeparator();
            const a = document.createElement('a');
            a.className = 'fx-link';
            a.setAttribute('href', lk.url);
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener noreferrer');
            a.textContent = lk.label;
            actionLine.appendChild(a);
          });

          appendSeparator();
          const bibBtn = document.createElement('button');
          bibBtn.type = 'button';
          bibBtn.className = 'bib-toggle';
          bibBtn.textContent = 'BibTeX';
          actionLine.appendChild(bibBtn);

          const bibBox = document.createElement('div');
          bibBox.className = 'bib-drawer hidden';
          const bibText = generateBibtex(p);
          const pre = document.createElement('div');
          pre.textContent = bibText;

          const copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.className = 'bib-copy-btn';
          copyBtn.textContent = 'Copy BibTeX';
          copyBtn.addEventListener('click', () => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(bibText).then(() => {
                copyBtn.textContent = 'Copied \u2713';
                window.setTimeout(() => {
                  copyBtn.textContent = 'Copy BibTeX';
                }, COPY_FEEDBACK_MS);
              });
            }
          });

          bibBox.appendChild(pre);
          bibBox.appendChild(copyBtn);

          bibBtn.addEventListener('click', () => {
            bibBox.classList.toggle('hidden');
          });

          right.appendChild(titleLine);
          right.appendChild(authorsLine);
          right.appendChild(actionLine);
          right.appendChild(bibBox);

          row.appendChild(left);
          row.appendChild(right);
          section.appendChild(row);
        });

        pubContainer.appendChild(section);
      });
    }

    function setScope(scope) {
      activeScope = scope;
      scopeBtns.forEach((b) => {
        const on = b.getAttribute('data-scope') === scope;
        b.classList.toggle('pill-active', on);
        b.classList.toggle('pill-idle', !on);
      });
      renderPublications();
    }

    function setTopic(topic) {
      activeTopic = topic;
      topicBtns.forEach((b) => {
        const on = b.getAttribute('data-topic') === topic;
        b.classList.toggle('topic-active', on);
      });
      renderPublications();
    }

    scopeBtns.forEach((b) => {
      b.addEventListener('click', () => setScope(b.getAttribute('data-scope')));
    });

    topicBtns.forEach((b) => {
      b.addEventListener('click', () => setTopic(b.getAttribute('data-topic')));
    });

    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      if (searchQuery.trim() && activeScope === 'selected') {
        setScope('all');
      } else {
        renderPublications();
      }
    });

    renderPublications();
  }

  function loadData() {
    const pubContainer = document.getElementById('pub-container');
    const newsListEl = document.getElementById('news-list');

    fetch(DATA_URL)
      .then((resp) => {
        if (!resp.ok) {
          throw new Error('HTTP ' + resp.status);
        }
        return resp.json();
      })
      .then((data) => {
        if (!data || !Array.isArray(data.publications) || !Array.isArray(data.news)) {
          throw new Error('Malformed data schema');
        }
        initNews(data.news);
        initPublications(data.publications);
      })
      .catch(() => {
        if (newsListEl) {
          renderErrorState(newsListEl, 'Unable to load news data.');
        }
        if (pubContainer) {
          renderErrorState(
            pubContainer,
            'Unable to load publications data. Please visit Google Scholar.'
          );
        }
      });
  }

  initThemeToggle();
  initPortraitFallback();
  loadData();
})();
