'use strict';

(() => {
  const scenes = {
    auto: ['自动跟随天气', 'cloud-sun'], clear: ['香溪晴岚', 'sun'],
    mist: ['空山云雾', 'cloud-fog'], rain: ['峡江烟雨', 'cloud-rain'],
    snow: ['群峰落雪', 'snowflake'], dusk: ['橘园晚霞', 'sunset'], night: ['月照香溪', 'moon']
  };
  const panel = byId('scenePanel');
  const button = byId('sceneButton');
  const motion = byId('motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const body = document.body;
  let mode = 'auto', automatic = 'clear', dark = false, paused = reduced.matches;
  panel.innerHTML = Object.entries(scenes).map(([id,[label,symbol]]) =>
    `<button data-scene="${id}">${icon(symbol)}${label}${icon('check')}</button>`).join('');

  const canvas = byId('air');
  const ctx = canvas.getContext('2d');
  const painting = document.querySelector('.painting');
  let board;
  let width, height, drops, scene, visible = true, frame, last = 0, clock = 0;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const area = canvas.getBoundingClientRect();
    const art = painting.getBoundingClientRect();
    board = {left:art.left-area.left,top:art.top-area.top,width:art.width,height:art.height};
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    drops = Array.from({length: Math.min(540, Math.ceil(width * height / 2350))}, () => ({
      x: Math.random(), y: Math.random(), depth: .35 + .65 * Math.random(), phase: Math.random() * 6.28
    }));
    draw();
  }
  function draw() {
    ctx.clearRect(0,0,width,height);
    if (scene === 'rain' || scene === 'snow') {
      const snow = scene === 'snow';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#f6ffff';
      for (const drop of drops) {
        const {depth, phase} = drop;
        const y = (drop.y * (height + 30) + clock * (snow ? 42 : 725) * depth) % (height + 30) - 20;
        const x = drop.x * (width + 120) - 60 + (snow ? Math.sin(clock + phase) * 24 : (.5 - y / height) * 116);
        ctx.globalAlpha = depth * (snow ? .95 : .56);
        ctx.beginPath();
        if (snow) {
          ctx.arc(x,y,2.4 * depth,0,Math.PI * 2);
          ctx.fill();
        } else {
          ctx.lineWidth = depth * 1.3;
          ctx.moveTo(x,y);
          ctx.lineTo(x - 3 * depth,y + 16 * depth);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (scene === 'clear' || scene === 'dusk') {
      // Short ripples along the painted reflection, below the far bank.
      ctx.strokeStyle = '#fff9d8';
      for (const {x,y,depth,phase} of drops.slice(0,55)) {
        const py = board.top + board.height * (.69 + y * .21);
        const px = board.left + board.width * (.555 + .087 * x - y * .04) + Math.sin(clock + phase) * 4;
        ctx.globalAlpha = .38 * (1 + Math.cos(phase + clock * 1.7));
        ctx.lineWidth = 1.6 * depth;
        ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(px + depth * 15,py); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  function tick(now) {
    if (now - last >= 1000 / (scene === 'rain' ? 45 : 24)) {
      clock += Math.min(80,now - last) / 1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    cancelAnimationFrame(frame);
    const still = paused || !visible || document.hidden;
    body.classList.toggle('still',still);
    if (!still && scene !== 'mist' && scene !== 'night') frame = requestAnimationFrame(tick);
  }
  function setMotion(value) {
    paused = value;
    setButton(motion,paused ? '继续动画' : '暂停动画',paused ? 'play' : 'pause',paused);
    play();
  }
  function setScene() {
    scene = mode === 'auto' ? automatic : mode;
    body.dataset.sky = scene;
    body.classList.toggle('night',scene === 'night' || (mode === 'auto' && dark));
    for (const item of panel.children) item.setAttribute('aria-pressed',item.dataset.scene === mode);
    byId('sceneName').textContent = scenes[scene][0];
    button.title = (mode === 'auto' ? '自动跟随天气' : '场景预览') + ' · ' + scenes[scene][0];
    draw();
    play();
  }
  panel.onclick = e => {
    const selected = e.target.closest('button');
    if (!selected) return;
    mode = selected.dataset.scene;
    setScene();
    panel.hidden = true;
    button.setAttribute('aria-expanded','false');
    button.focus({preventScroll:true});
  };
  motion.onclick = () => setMotion(!paused);
  reduced.addEventListener('change',e => setMotion(e.matches));
  document.addEventListener('visibilitychange',play);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  resize();
  setScene();
  setMotion(paused);

  // Open-Meteo uses WMO codes and returns local times for the requested timezone.
  function weather(code, day = true) {
    if (code === 0 || code === 1) return [code ? '少云' : '晴', day ? 'sun' : 'moon',day ? 'clear' : 'night'];
    if (code === 2) return ['多云',day ? 'cloud-sun' : 'cloud-moon','mist'];
    if (code === 3) return ['阴','cloud','mist'];
    if (code === 45 || code === 48) return ['雾','cloud-fog','mist'];
    if (code >= 95) return ['雷雨','cloud-lightning','rain'];
    if ([71,73,75,77,85,86].includes(code)) return ['降雪','cloud-snow','snow'];
    if ([56,57,66,67].includes(code)) return ['冻雨','cloud-rain','rain'];
    if (code >= 80) return ['阵雨','cloud-rain','rain'];
    if (code >= 61) return [code === 61 ? '小雨' : code === 63 ? '中雨' : '大雨','cloud-rain','rain'];
    if (code >= 51) return ['细雨','cloud-drizzle','rain'];
    return ['暂无描述','cloud','mist'];
  }
  const endpoint = 'https://api.open-meteo.com/v1/forecast?latitude=31.08&longitude=110.70&current=temperature_2m,weather_code,is_day,relative_humidity_2m,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=Asia%2FShanghai&forecast_days=3';
  const forecast = byId('forecast'), now = byId('weatherNow'), refresh = byId('refresh');
  const cacheKey = 'quyuan-weather-v1';
  const interval = 20 * 60 * 1000;
  let saved;
  function valid(data) {
    const c = data?.current, d = data?.daily;
    return c && d && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(c.time) &&
      [c.temperature_2m,c.weather_code,c.is_day,c.relative_humidity_2m,c.wind_speed_10m].every(Number.isFinite) &&
      ['weather_code','temperature_2m_min','temperature_2m_max'].every(key =>
        Array.isArray(d[key]) && d[key].length === 3 && d[key].every(Number.isFinite));
  }
  function recent() {
    if (!saved || !valid(saved.data)) return false;
    const age = Date.now() - saved.at;
    const date = new Date(Date.now() + 8 * 3600000).toISOString().slice(0,10);
    return age >= 0 && age < interval * 3 && saved.data.current.time.startsWith(date);
  }
  function display(cached) {
    const {current:c,daily:d} = saved.data;
    dark = !c.is_day;
    const [label,symbol,sky] = weather(c.weather_code,!dark);
    const sunset = Date.parse(d.sunset?.[0] + '+08:00') - Date.parse(c.time + '+08:00');
    automatic = sky === 'clear' && sunset >= 0 && sunset <= 45 * 60000 ? 'dusk' : sky;
    const temp = Math.round(c.temperature_2m);
    now.innerHTML = `${icon(symbol)}${temp}°C<span>${label}</span>`;
    byId('weatherButton').setAttribute('aria-label',`屈原村周边天气：${temp}摄氏度，${label}${cached ? '，缓存' : ''}`);
    forecast.innerHTML = `<div class="current-temp">${temp}°C<small>${label} · ${c.time.slice(11)} ${cached ? '缓存' : '更新'}</small></div>
      相对湿度 ${Math.round(c.relative_humidity_2m)}%　风速 ${Math.round(c.wind_speed_10m)} km/h
      <div class="forecast-days">${['今天','明天','后天'].map((day,i) => {
        const [text,sym] = weather(d.weather_code[i]);
        return `<div>${day}${icon(sym)}<span>${text}</span><span>${Math.round(d.temperature_2m_min[i])}° / ${Math.round(d.temperature_2m_max[i])}°</span></div>`;
      }).join('')}</div>`;
    renderIcons();
    setScene();
  }
  async function update() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),8500);
    try {
      const response = await fetch(endpoint,{signal:controller.signal,cache:'no-store',referrerPolicy:'no-referrer'});
      if (!response.ok) throw new Error('Weather unavailable');
      const data = await response.json();
      if (!valid(data)) throw new Error('Incomplete forecast');
      saved = {at:Date.now(),data};
      display(false);
      try { localStorage.setItem(cacheKey,JSON.stringify(saved)); } catch {}
    } catch {
      if (recent()) display(true);
      else {
        saved = null;
        now.innerHTML = `${icon('cloud-off')}今日天气`;
        byId('weatherButton').setAttribute('aria-label','屈原村周边天气暂不可用');
        forecast.textContent = '暂时无法获取天气，请稍后刷新。';
        automatic = 'clear';
        dark = false;
        setScene();
        renderIcons();
      }
    } finally {
      clearTimeout(timeout);
      refresh.disabled = false;
    }
  }
  function sync() {
    if (!document.hidden && (!recent() || Date.now() - saved.at >= interval)) update();
  }
  refresh.onclick = update;
  try { saved = JSON.parse(localStorage.getItem(cacheKey)); } catch {}
  if (recent()) display(true);
  sync();
  setInterval(sync,interval);
  addEventListener('online',sync);
  document.addEventListener('visibilitychange',sync);
})();
