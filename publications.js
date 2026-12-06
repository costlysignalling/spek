async function loadPublications() {
  const selected = document.getElementById('selected-publications');
  const all = document.getElementById('all-publications');
  const order = document.getElementById('publication-order');
  const topics = document.querySelectorAll('[data-topic-publications]');
  const sections = [selected, all, ...topics];

  function byYear(a, b) {
    return b.year - a.year || (a.scholarRank ?? Infinity) - (b.scholarRank ?? Infinity)
      || (b.date ?? '').localeCompare(a.date ?? '') || a.title.localeCompare(b.title);
  }

  function render(target, entries, message = 'No publications listed yet.') {
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'publication-empty';
      empty.textContent = message;
      target.replaceChildren(empty);
      return;
    }

    const list = document.createElement('ul');
    list.className = 'publications';
    for (const paper of entries) {
      const item = document.createElement('li');
      const year = document.createElement('span');
      year.className = 'year';
      year.textContent = paper.year ?? '';
      const citation = document.createElement('div');
      const title = document.createElement(paper.url ? 'a' : 'strong');
      if (paper.url) title.href = paper.url;
      title.textContent = paper.title;
      const credit = document.createElement('p');
      credit.textContent = [paper.authors, paper.venue].filter(Boolean).join(' · ');
      citation.append(title);
      if (paper.kind === 'preprint') {
        const badge = document.createElement('span');
        badge.className = 'preprint-label';
        badge.textContent = 'Preprint';
        citation.append(badge);
      }
      citation.append(credit);

      const files = document.createElement('div');
      files.className = 'paper-files';
      for (const file of paper.files ?? []) {
        const link = document.createElement('a');
        link.href = file.url;
        if (file.url.startsWith('_review/files/') || file.url.startsWith('assets/papers/')) link.download = '';
        const label = file.label ?? (file.kind === 'supplement' ? 'Supplement' : 'PDF');
        link.textContent = label;
        link.setAttribute('aria-label', `${label} — ${paper.title}`);
        files.append(link);
      }
      if (files.childElementCount) citation.append(files);
      item.append(year, citation);
      list.append(item);
    }
    target.replaceChildren(list);
  }

  async function loadLocalDownloads() {
    if (location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') return {};
    try {
      const response = await fetch('_review/preview-downloads.json', { cache: 'no-cache' });
      return response.ok ? await response.json() : {};
    } catch {
      return {};
    }
  }

  try {
    const [response, localDownloads] = await Promise.all([
      fetch('publications.json', { cache: 'no-cache' }),
      loadLocalDownloads(),
    ]);
    if (!response.ok) throw new Error('Publication list unavailable');
    const approved = (await response.json())
      .filter(paper => paper.spek && !paper.personal && !paper.discarded)
      .map(paper => ({ ...paper, files: localDownloads[paper.id] ?? paper.files }))
      .sort(byYear);
    render(selected, approved.filter(paper => paper.featured));
    for (const topic of topics) {
      render(topic, approved.filter(paper => paper.categories.includes(topic.dataset.topicPublications)));
    }
    const renderAll = () => {
      const papers = [...approved];
      if (order.value === 'love') papers.sort((a, b) => a.loveRank - b.loveRank || byYear(a, b));
      render(all, papers);
    };
    order.addEventListener('change', renderAll);
    renderAll();
  } catch {
    for (const section of sections) render(section, [], 'The publication list could not be loaded.');
  }
}

loadPublications();
