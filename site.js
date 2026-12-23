'use strict';

const byId = id => document.getElementById(id);
const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
const renderIcons = () => lucide.createIcons({nameAttr: 'data-lucide', attrs: {'aria-hidden':'true'}});
const setButton = (button, label, symbol, pressed) => {
  button.title = label;
  button.setAttribute('aria-label', label);
  if (pressed !== undefined) button.setAttribute('aria-pressed', String(pressed));
  button.innerHTML = icon(symbol);
  renderIcons();
};

(() => {
  const {intro, stories, docs, events} = villageContent;
  const articles = new Map([intro,...stories,...docs,...events].map(item => [item.id,item]));
  const reader = byId('reader');
  const headline = byId('headline');
  const news = [events[0],docs[0],events[1],events[2]];
  let current = 0;
  function showNews(step) {
    current = (current + step + news.length) % news.length;
    const item = news[current];
    headline.dataset.read = item.id;
    headline.innerHTML = `<span>${item.title}</span><time datetime="${item.date}">${item.date.replaceAll('-','.')}</time>`;
  }
  showNews(0);
  byId('prevNews').onclick = () => showNews(-1);
  byId('nextNews').onclick = () => showNews(1);

  byId('storiesList').innerHTML = stories.map(item => `
    <button class="story" data-read="${item.id}">
      <span class="story-art" aria-hidden="true">${item.glyph}</span>
      <span class="story-tag">${item.tag}${icon('arrow-up-right')}</span>
      <strong>${item.title}</strong><span class="lead">${item.lead}</span>
    </button>`).join('');
  byId('timeline').innerHTML = events.map(item => `
    <li><button data-read="${item.id}"><time datetime="${item.date}">${item.date.replaceAll('-','.')}</time>
      <span>${item.title}</span>${icon('arrow-up-right')}</button></li>`).join('');

  const filters = byId('filters');
  const categories = ['全部','工作报告','村情资料','往年告示'];
  filters.innerHTML = categories.map(tag => `<button>${tag}</button>`).join('');
  function filterDocs(tag) {
    for (const button of filters.children) button.setAttribute('aria-pressed', button.textContent === tag);
    byId('docsList').innerHTML = docs.filter(item => tag === '全部' || item.tag === tag).map(item => `
      <button class="doc" data-read="${item.id}"><span class="category">${item.tag}</span>
        <span>${item.title}</span><time>${item.date}</time>${icon('chevron-right')}</button>`).join('');
    renderIcons();
  }
  filters.onclick = e => { if (e.target.matches('button')) filterDocs(e.target.textContent); };
  filterDocs('全部');

  function read(item) {
    const date = item.date ? ` · ${events.includes(item) ? '报道' : '发布'}于 ${item.date}` : '';
    byId('article').innerHTML = `
      <div class="kicker">${item.tag}${date}</div><h2 id="articleTitle">${item.title}</h2>
      ${item.body.map(p => `<p>${p}</p>`).join('')}
      <div class="sources"><h3>资料原文</h3>${item.refs.map(([label,url]) =>
        `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}${icon('external-link')}</a>`).join('')}</div>`;
    renderIcons();
    reader.showModal();
    byId('article').scrollTop = 0;
  }
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-read]');
    if (trigger) read(articles.get(trigger.dataset.read));
  });
  reader.querySelector('.close').onclick = () => reader.close();
  reader.onclick = e => { if (e.target === reader) reader.close(); };

  const nav = byId('navigation');
  const links = Array.from(nav.querySelectorAll('a'));
  const sections = links.map(a => document.querySelector(a.hash));
  const header = byId('header');
  const menu = byId('menu');
  const toggles = [menu, byId('weatherButton'), byId('sceneButton')];
  const panelFor = button => byId(button.getAttribute('aria-controls'));
  function toggle(button, expanded) {
    button.setAttribute('aria-expanded', expanded);
    if (button === menu) {
      nav.classList.toggle('open', expanded);
      setButton(menu, expanded ? '收起导航' : '展开导航', expanded ? 'x' : 'menu');
    } else panelFor(button).hidden = !expanded;
  }
  for (const button of toggles) {
    button.onclick = () => toggle(button, button.getAttribute('aria-expanded') !== 'true');
  }
  document.addEventListener('click', e => {
    for (const button of toggles) {
      if (button.getAttribute('aria-expanded') !== 'true' || e.composedPath().includes(button)) continue;
      if (button === menu || !e.composedPath().includes(panelFor(button))) toggle(button,false);
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    for (const button of toggles) {
      if (button.getAttribute('aria-expanded') === 'true') {
        toggle(button,false);
        button.focus({preventScroll:true});
      }
    }
  });
  const mobile = matchMedia('(max-width: 990px)');
  mobile.addEventListener('change', () => toggle(menu,false));
  function updateNav() {
    header.classList.toggle('solid', scrollY > 24);
    const edge = header.offsetHeight + 45;
    let index = 0;
    sections.forEach((s,i) => { if (s.getBoundingClientRect().top <= edge) index = i; });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 3) index = sections.length - 1;
    if (links[index].hasAttribute('aria-current')) return;
    links.forEach(a => a.removeAttribute('aria-current'));
    links[index].setAttribute('aria-current','location');
  }
  addEventListener('scroll', updateNav, {passive:true});
  addEventListener('resize', updateNav);
  updateNav();
})();

// A quiet pentatonic melody, only started on explicit request.
(() => {
  const button = byId('sound');
  const notes = [0,7,12,16,14,null,7,9,4,2,0,null,4,7,9,14,12,9,7,null,4,2,0,null];
  let audio, timer, cursor = 0;
  function playNote() {
    const note = notes[cursor++ % notes.length];
    if (note === null) return;
    const start = audio.currentTime;
    [1,2.003,3.01].forEach((partial,i) => {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = 196 * 2 ** (note / 12) * partial;
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime([.084,.025,.009][i],start+.026);
      gain.gain.exponentialRampToValueAtTime(.0001,start+3.8/(i+1));
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start+4);
    });
  }
  button.onclick = async () => {
    button.disabled = true;
    try {
      if (timer) {
        clearInterval(timer);
        timer = 0;
        await audio.suspend();
        setButton(button,'播放山水琴音','music-2',false);
      } else {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        await audio.resume();
        playNote();
        timer = setInterval(playNote,1050);
        setButton(button,'暂停山水琴音','audio-lines',true);
      }
    } catch {
      setButton(button,'音频暂不可用，点击重试','volume-x',false);
    } finally { button.disabled = false; }
  };
})();
