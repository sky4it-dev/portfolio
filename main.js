// Page behaviour that works with or without the 3D scene.
const $ = id => document.getElementById(id);
const viewer = $('viewer');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function openProject(i) {
  const p = projects[i];
  if (p.soon) { goTo($('r-work'), +i); $('work').scrollIntoView(); return; }
  $('v-name').textContent = p.name;
  $('v-link').href = p.url;
  $('v-img').src = p.full;
  $('v-img').alt = `Full page of the ${p.name} website`;
  viewer.showModal();
  $('v-page').scrollTop = 0;
  $('v-page').focus();
}
function showList(on) {
  $('grid').hidden = !on;
  $('all').setAttribute('aria-expanded', on);
  $('all').textContent = on ? 'Hide the list' : 'See all as a list';
}

$('r-work').innerHTML = projects.map((p, i) => `
  <article>
    <h3>${p.name}</h3>
    ${p.now ? `<p class="now">${p.soon ? 'Ongoing project' : 'Current work'} at 2Creative Solutions</p>` : ''}
    <p>${p.desc}</p>
    <p class="stack">${p.stack.join(', ')}</p>
    ${p.soon ? '' : `<p class="acts"><button type="button" class="button" data-open="${i}">View full page</button>
      <a href="${p.url}" target="_blank" rel="noopener">Visit site</a></p>`}
  </article>`).join('');

$('grid').innerHTML = projects.map((p, i) => `
  <button type="button" class="shot" data-open="${i}">
    <span><img src="images/card/${p.id}.webp" alt="" width="760" height="${Math.round(760 * p.ratio)}" loading="lazy"></span>
    ${p.name}${p.soon ? ' (ongoing)' : ''}
  </button>`).join('');

document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]');
  if (o) openProject(o.dataset.open);
  const s = e.target.closest('[data-step]');
  if (s) goTo($(s.dataset.row), Math.round(place($(s.dataset.row))) + +s.dataset.step);
});
$('all').addEventListener('click', () => showList($('grid').hidden));
$('v-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => $('v-img').removeAttribute('src'));

// A row is a native side scroller with one card per view. Its scroll position drives the 3D.
function place(row) { return row.scrollLeft / (row.clientWidth || 1); }
function goTo(row, i) {
  i = Math.max(0, Math.min(row.children.length - 1, i));
  row.scrollTo({ left: i * row.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });
}
for (const [r, n] of [['r-work', 'n-work'], ['r-jobs', 'n-jobs']]) {
  const row = $(r);
  const say = () => {
    const i = Math.round(place(row));
    $(n).textContent = `${i + 1} of ${row.children.length}`;
    document.querySelector(`[data-row=${r}][data-step="-1"]`).disabled = i === 0;
    document.querySelector(`[data-row=${r}][data-step="1"]`).disabled = i === row.children.length - 1;
  };
  row.addEventListener('scroll', say, { passive: true });
  say();
}

$('copy').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('sanjayk4it@gmail.com'); b.textContent = 'Email copied'; }
  catch { b.textContent = 'Select the address to copy'; }
  setTimeout(() => b.textContent = 'Copy email', 2500);
});
