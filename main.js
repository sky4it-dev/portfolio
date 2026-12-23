// Page behaviour that works with or without the 3D scene.
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const viewer = $('viewer');
const featured = projects.filter(p => p.now);
// Shared with scene.js
const state = { service: 0, group: 0 };

const services = [
  { tab: 'A new website', shape: 'gem', title: 'A new site, true to the design',
    when: 'You have a design in Figma, XD or Photoshop, or an old site that no longer looks like your business.',
    what: 'I build it as a custom WordPress theme or in Elementor, Gutenberg, Kadence or Bricks, whichever suits the people who will edit it.',
    get: 'A responsive site that matches the design on every screen, with pages your team can change themselves.' },
  { tab: 'More speed', shape: 'ring', title: 'Pages that open before people give up',
    when: 'Your site feels heavy, visitors leave early, or Google keeps flagging Core Web Vitals.',
    what: 'I find what is slowing it down, then work through caching, images, scripts and unused plugins.',
    get: 'A quicker site. On past projects load times fell by 30 to 60 percent and PageSpeed typically rose from about 50 to 85 or more.' },
  { tab: 'A rescue', shape: 'shield', title: 'Your hacked or broken site, recovered',
    when: 'Strange redirects, unknown admin users, a browser warning, or a site that has simply stopped working.',
    what: 'I remove the malware, restore clean files and reset passwords and keys. I’ve recovered three compromised client sites this way.',
    get: 'A clean site with Sucuri security, two-factor sign-in and regular audits to help keep it that way.' },
  { tab: 'An online store', shape: 'box', title: 'A shop that is easy to buy from',
    when: 'You want to sell online, or your current checkout is losing people halfway through.',
    what: 'I build WooCommerce stores with custom checkouts, product templates and the integrations you need. I also work with Shopify.',
    get: 'A store where adding products is simple for you and paying is simple for customers.' },
  { tab: 'A property website', shape: 'house', title: 'Listings, neighbourhoods and leads in one place',
    when: 'You’re an agent or a team who needs live listings and pages that people find in local search.',
    what: 'I connect myRealPage listings, build community pages at scale and add mortgage, tax and affordability calculators.',
    get: 'A site like the seven property sites I look after today, one of them with more than 200 community pages.' },
  { tab: 'Ongoing care', shape: 'planet', title: 'Someone to look after it with you',
    when: 'The site is live, but updates pile up and nobody is quite responsible for it.',
    what: 'I handle WordPress, theme and plugin updates, backups, security audits and search fixes. Updates are tried on a private copy first.',
    get: 'A site that stays current, with a way back if an update goes wrong.' }
];
const groups = [
  { name: 'WordPress', tags: ['Custom themes', 'Custom plugins', 'Block themes', 'Multisite', 'REST API'], say: 'The core of what I do: themes and plugins written for the job, block themes, multilingual sites and networks of sites.' },
  { name: 'Page builders', tags: ['Elementor Pro', 'Gutenberg', 'Kadence', 'Bricks', 'Divi', 'Oxygen'], say: 'I pick the editor that suits your team. I also work with Beaver Builder and WPBakery when a site already uses them.' },
  { name: 'Stores and content', tags: ['WooCommerce', 'Shopify', 'Webflow', 'ACF'], say: 'Shops with custom checkouts, and structured content with Advanced Custom Fields so editing stays simple.' },
  { name: 'Speed and search', tags: ['Core Web Vitals', 'Semrush', 'Schema', 'CDN'], say: 'Caching, image work and lighter code for speed. Redirects, sitemaps, schema markup and clean titles for search.' },
  { name: 'Security', tags: ['Sucuri', 'Two-factor', 'Backups', 'Staging'], say: 'Malware removal and recovery, then the habits that help stop it happening again: audits, backups and tested updates.' },
  { name: 'Code and design', tags: ['PHP', 'JavaScript', 'Sass', 'MySQL', 'Git', 'Figma'], say: 'PHP, JavaScript, HTML and CSS, tracked in Git and built from Figma, XD, Photoshop or Sketch files.' },
  { name: 'AI tools', tags: ['Claude', 'MCP servers', 'ChatGPT', 'Lovable'], say: 'AI agents connected to WordPress and Elementor for repetitive work, with my own review before anything goes live.' }
];
const kinds = { all: 'Everything', property: 'Property', business: 'Business', store: 'Online stores', creative: 'Travel, arts and causes' };

/* ---------- Words that arrive ---------- */
function split(el, cls) {
  el.innerHTML = el.textContent.trim().split(/\s+/).map((w, i) => `<span class="${cls}" style="--i:${i}">${w}</span>`).join(' ');
  return [...el.children];
}
split(document.querySelector('h1'), 'w');
const said = split($('say'), 's');

/* ---------- Services ---------- */
$('tabs').innerHTML = services.map((s, i) => `<button type="button" class="chip" role="tab" id="t${i}" aria-controls="panel">${s.tab}</button>`).join('');
const tabs = [...$('tabs').children];
function pick(i, focus) {
  state.service = i;
  const s = services[i];
  tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
  $('panel').setAttribute('aria-labelledby', 't' + i);
  $('panel').innerHTML = `<h3>${s.title}</h3><dl>
    <div><dt>When you need it</dt><dd>${s.when}</dd></div>
    <div><dt>What I do</dt><dd>${s.what}</dd></div>
    <div><dt>What you end up with</dt><dd>${s.get}</dd></div></dl>`;
  const row = $('tabs'), t = tabs[i];
  row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
  if (focus) t.focus({ preventScroll: true });
}
tabs.forEach((t, i) => t.addEventListener('click', () => pick(i)));
$('tabs').addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d) { e.preventDefault(); pick((state.service + d + tabs.length) % tabs.length, true); }
});
pick(0);

/* ---------- Case studies: a native side scroller that also drives the 3D ---------- */
const cases = $('cases');
cases.innerHTML = featured.map(p => `<article>
  <img src="images/plate/${p.id}.webp" alt="" loading="lazy">
  <p class="site">${p.name}</p><h3>${p.title}</h3>
  <p>${p.story}</p><ul>${p.points.map(x => `<li>${x}</li>`).join('')}</ul>
  <p class="acts"><button type="button" class="btn solid" data-open="${projects.indexOf(p)}">View full page</button><a class="btn glass" href="${p.url}" target="_blank" rel="noopener">Visit site</a></p>
</article>`).join('');
const place = () => cases.scrollLeft / (cases.clientWidth || 1);
function goTo(i) {
  i = Math.max(0, Math.min(featured.length - 1, i));
  cases.scrollTo({ left: i * cases.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });
}
function count() {
  const i = Math.round(place());
  $('count').textContent = `${i + 1} of ${featured.length}`;
  $('prev').disabled = i === 0; $('next').disabled = i === featured.length - 1;
}
cases.addEventListener('scroll', count, { passive: true });
$('prev').onclick = () => goTo(Math.round(place()) - 1);
$('next').onclick = () => goTo(Math.round(place()) + 1);
count();

/* ---------- All sites ---------- */
$('filters').innerHTML = Object.entries(kinds).map(([k, n]) => `<button type="button" class="chip" data-kind="${k}" aria-pressed="${k === 'all'}">${n}</button>`).join('');
$('grid').innerHTML = projects.map((p, i) => `<button type="button" class="tile" data-open="${i}" data-is="${p.kind}">
  <span><img src="images/thumb/${p.id}.webp" alt="" width="560" height="644" loading="lazy"></span><b>${p.name}</b><em>${p.desc}</em></button>`).join('');
const tiles = [...$('grid').children], FIRST = 12;
let kind = 'all', whole = false;
function showTiles() {
  const fit = tiles.filter(t => kind === 'all' || t.dataset.is === kind);
  for (const t of tiles) t.hidden = !fit.includes(t) || (!whole && fit.indexOf(t) >= FIRST);
  $('more').parentNode.hidden = whole || fit.length <= FIRST;
}
showTiles();
$('more').onclick = () => {
  const next = tiles.find(t => t.hidden && (kind === 'all' || t.dataset.is === kind));
  whole = true; showTiles();
  next?.focus({ preventScroll: true });
};
$('filters').addEventListener('click', e => {
  const k = e.target.dataset.kind;
  if (!k) return;
  const run = () => {
    for (const b of $('filters').children) b.setAttribute('aria-pressed', b === e.target);
    kind = k; whole = false; showTiles();
  };
  if (!document.startViewTransition || calm.matches) return run();
  // Named only while filtering, so tiles glide to their new places
  tiles.forEach((t, i) => t.style.viewTransitionName = 'tile' + i);
  document.startViewTransition(run).finished.finally(() => tiles.forEach(t => t.style.viewTransitionName = ''));
});
if (matchMedia('(hover: hover)').matches && !calm.matches) for (const t of tiles) {
  t.addEventListener('pointermove', e => {
    const r = t.firstElementChild.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    for (const [k, v] of [['--ry', `${(x - .5) * 18}deg`], ['--rx', `${(.5 - y) * 14}deg`], ['--mx', `${x * 100}%`], ['--my', `${y * 100}%`]]) t.style.setProperty(k, v);
  });
  t.addEventListener('pointerleave', () => { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); });
}

/* ---------- Tools ---------- */
const tags = groups.flatMap((g, i) => g.tags.map(text => {
  const el = document.createElement('span');
  el.className = 'tag'; el.textContent = text; el.setAttribute('aria-hidden', 'true');
  $('s-tools').append(el);
  return { el, g: i };
}));
$('groups').innerHTML = groups.map(g => `<button type="button" class="chip">${g.name}</button>`).join('');
const groupBtns = [...$('groups').children];
function light(i) {
  state.group = i;
  groupBtns.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  tags.forEach(t => t.el.classList.toggle('on', t.g === i));
  $('groupsay').textContent = groups[i].say;
}
groupBtns.forEach((b, i) => b.addEventListener('click', () => light(i)));
light(0);

/* ---------- Full page viewer ---------- */
function openProject(i) {
  const p = projects[i];
  $('v-name').textContent = p.name; $('v-link').href = p.url;
  $('v-img').src = p.full; $('v-img').alt = `Full page of the ${p.name} website`;
  viewer.showModal();
  $('v-page').scrollTop = 0; $('v-page').focus();
}
document.addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) openProject(o.dataset.open); });
$('v-close').onclick = () => viewer.close();
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => $('v-img').removeAttribute('src'));

/* ---------- Contact ---------- */
$('needs').innerHTML = services.map(s => `<label class="chip"><input type="checkbox" name="need" value="${s.tab}">${s.tab}</label>`).join('');
// Messages are delivered by Web3Forms. This key only allows sending to the inbox it was made for, so it can be public.
const FORM_KEY = '2237d96d-7243-4213-8a05-363d08c3236b';
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, f = new FormData(form), btn = form.querySelector('button'), sent = $('sent');
  btn.disabled = true; btn.textContent = 'Sending'; sent.textContent = '';
  try {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: FORM_KEY, subject: `Portfolio message from ${f.get('name')}`, from_name: 'Portfolio website',
        name: f.get('name'), email: f.get('email'), 'needs help with': f.getAll('need').join(', ') || 'Not chosen',
        message: f.get('msg'), botcheck: f.has('botcheck')
      })
    });
    if (!(await res.json()).success) throw new Error('refused');
    form.reset();
    sent.textContent = 'Message sent. Thank you, I’ll reply by email.';
  } catch {
    sent.innerHTML = 'Your message wasn’t sent, but it’s still here. Try again, or <a href="https://www.linkedin.com/in/sanjay-wpdev/" target="_blank" rel="noopener">message me on LinkedIn</a>.';
  }
  btn.disabled = false; btn.textContent = 'Send message';
});

/* ---------- Scroll: header, dock, lit words, steps ---------- */
const marks = [...document.querySelectorAll('.dock a')].map(a => ({ a, el: $(a.hash.slice(1)) }));
const steps = [...$('steps').children], bar = document.querySelector('.top');
let last = 0, queued = false;
function onScroll() {
  queued = false;
  const y = scrollY, h = innerHeight;
  if (Math.abs(y - last) > 4) { bar.classList.toggle('away', y > last && y > 200); last = y; }
  let cur = marks[0];
  for (const m of marks) if (m.el.getBoundingClientRect().top < h * .5) cur = m;
  for (const m of marks) m === cur ? m.a.setAttribute('aria-current', 'true') : m.a.removeAttribute('aria-current');
  const r = $('say').getBoundingClientRect(), k = (h * .85 - r.top) / (r.height + h * .35);
  said.forEach((s, i) => s.classList.toggle('lit', calm.matches || i / said.length < k));
  for (const s of steps) { const b = s.getBoundingClientRect(); s.classList.toggle('on', b.top < h * .55 && b.bottom > h * .45); }
  if (!calm.matches) $('sky').style.transform = `translate(${Math.sin(y / 1400) * 5}%, ${Math.cos(y / 1100) * 5}%) scale(1.1)`;
}
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();
