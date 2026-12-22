{
  const $ = id => document.getElementById(id);
  const viewer = $('viewer');

  $('rail').innerHTML = projects.map((p, i) => `
    <button type="button" data-open="${i}" style="--i:${i}" aria-label="View ${p.name}">
      <img src="images/rail/${p.id}.webp" alt="" width="220" height="${Math.round(220 * p.ratio)}">
      <span>${p.name}</span>
    </button>`).join('');

  $('grid').innerHTML = projects.map((p, i) => `
    <article data-kind="${p.kind.join(' ')}">
      <button type="button" class="shot" data-open="${i}" aria-label="View the full ${p.name} page">
        <img src="images/card/${p.id}.webp" alt="" width="760" height="${Math.round(760 * p.ratio)}" loading="lazy" style="--t:${(p.ratio * 1.1).toFixed(1)}s">
      </button>
      <h3><a href="${p.url}" target="_blank" rel="noopener">${p.name}</a></h3>
      <p>${p.desc}</p>
      <p class="stack">${p.stack.join(', ')}</p>
    </article>`).join('');

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-open]');
    if (!b) return;
    const p = projects[b.dataset.open];
    $('v-name').textContent = p.name;
    $('v-link').href = p.url;
    $('v-img').src = p.full;
    $('v-img').alt = `Full page of the ${p.name} website`;
    viewer.showModal();
    $('v-page').scrollTop = 0;
    $('v-page').focus();
  });
  $('v-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('close', () => $('v-img').removeAttribute('src'));

  $('filters').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const x of $('filters').children) x.setAttribute('aria-pressed', x === b);
    for (const a of $('grid').children)
      a.hidden = b.dataset.kind !== 'all' && !a.dataset.kind.split(' ').includes(b.dataset.kind);
  });

  $('copy').addEventListener('click', async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText('sanjayk4it@gmail.com'); b.textContent = 'Email copied'; }
    catch { b.textContent = 'Select the address to copy'; }
    setTimeout(() => b.textContent = 'Copy email', 2500);
  });
}
