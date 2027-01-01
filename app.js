/* 知序：无框架、无远程依赖的静态学习网站。 */
(() => {
  'use strict';
  const D = window.ATLAS_DATA;
  const main = document.querySelector('#main');
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const events = new Map(D.events.map(e => [e.id, e]));
  const concepts = new Map(D.concepts.map(c => [c.id, c]));
  const sources = new Map(D.sources.map(s => [s.id, s]));
  const allIds = new Set([...events.keys(), ...concepts.keys()]);
  const KEY = 'zhixu-atlas-v1';
  const ERAS = [
    {id:'background', label:'近代背景', period:'1840—1919', note:'社会性质与革命任务'},
    {id:'revolution', label:'新民主主义革命', period:'1919—1949', note:'民族独立与人民解放'},
    {id:'transition', label:'社会主义过渡', period:'1949—1956', note:'从建国到制度确立'},
    {id:'construction', label:'建设道路探索', period:'1956—1978', note:'成就、曲折与经验'},
    {id:'reform', label:'改革开放新时期', period:'1978—2012', note:'建设和发展中国特色社会主义'},
    {id:'newera', label:'中国特色社会主义新时代', period:'2012 至今', note:'现代化与民族复兴'},
    {id:'future', label:'未来目标', period:'2035 · 中叶', note:'目标节点，尚未完成'}
  ];
  const MODULES = ['全部','思法','毛概','习概','会议','时政'];
  const moduleNames = {'思法':'思想道德与法治','毛概':'毛泽东思想和中国特色社会主义理论体系概论','习概':'习近平新时代中国特色社会主义思想概论','会议':'党的二十大与年度全会专题','时政':'时事政治'};
  const nav = [
    ['timeline','历史时间线','M4 5h16M4 12h16M4 19h16M7 3v4M14 10v4M9 17v4',D.events.length],
    ['graph','全科知识图谱','M12 3v6m-7 4 7-4 7 4M5 13v6m14-6v6M2 19h6M16 19h6',D.concepts.length],
    ['chains','专题串联','M4 5h6v5H4zM14 14h6v5h-6zM10 7h7v7',D.chains.length],
    ['review','自测复习','M5 3h14v18H5zM8 8h8M8 12h8M8 16h4',D.quiz.length],
    ['sources','来源与版本','M5 3h14v18H5zM9 7h6M9 11h6M9 15h4','']
  ];
  let storageWorks = true;
  let toastTimer;
  let saved;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { storageWorks = false; }
  const progress = normalize(saved);
  let activeEra = 'revolution';
  let activeKind = 'all';
  let selectedEvent = 'h1919';
  let selectedConcept = 'sinicization';
  let selectedChain = 'path';
  let selectedModule = '全部';
  let currentView = '';
  let reviewMode = 'quiz';
  let questionPool = D.quiz.map((_, i) => i);
  let questionIndex = 0;
  let revealedQuiz = false;
  let flashPool = [...allIds];
  let flashIndex = 0;
  let flashRevealed = false;
  let orderChain = D.chains[0];
  let orderItems = shuffled(orderChain.events);
  let orderChecked = false;
  let timelineScroll = 0;

  function normalize(input) {
    const clean = {version:1, mastered:[], notes:{}, answers:{}, theme:'light', large:false};
    if (!input || typeof input !== 'object') return clean;
    if (Array.isArray(input.mastered)) clean.mastered = [...new Set(input.mastered.filter(id => allIds.has(id)))];
    if (input.notes && typeof input.notes === 'object' && !Array.isArray(input.notes)) {
      for (const [id, text] of Object.entries(input.notes)) if (allIds.has(id) && typeof text === 'string') clean.notes[id] = text;
    }
    if (input.answers && typeof input.answers === 'object' && !Array.isArray(input.answers)) {
      for (const [index, answer] of Object.entries(input.answers)) {
        if (/^\d+$/.test(index) && D.quiz[Number(index)] && Number.isInteger(answer) && answer >= 0 && answer < D.quiz[Number(index)].options.length) clean.answers[index] = answer;
      }
    }
    if (input.theme === 'dark') clean.theme = 'dark';
    clean.large = input.large === true;
    return clean;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(progress)); storageWorks = true; return true; }
    catch { if (storageWorks) toast('浏览器无法保存记录；请导出备份，避免关闭后丢失。'); storageWorks = false; return false; }
  }
  function toast(message) {
    const box = $('#toast');
    box.textContent = message;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), 3200);
  }
  function shuffled(array) {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
    if (result.length > 1 && result.every((x, i) => x === array[i])) [result[0], result[1]] = [result[1], result[0]];
    return result;
  }
  function setRoute(view, id = '') {
    const hash = '#' + view + (id ? '/' + encodeURIComponent(id) : '');
    if (location.hash === hash) render(); else location.hash = hash;
  }
  function mobile() { return matchMedia('(max-width: 720px)').matches; }
  function sourceLink(id) {
    const source = sources.get(id);
    return source ? `<a class="detail-source" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">核对来源：${esc(source.title)} ↗</a>` : '';
  }
  function chip(id) {
    const c = concepts.get(id);
    return c ? `<a class="concept-link" href="#graph/${esc(id)}">${esc(c.title)} ↗</a>` : '';
  }
  function noteBlock(id) {
    return `<div class="detail-separator"></div><label class="note-label"><span>用自己的话，写一句理解</span><span class="save-status">${storageWorks ? '自动保存在本机' : '暂存内存，请导出'}</span></label><textarea class="personal-note" data-note="${esc(id)}" aria-label="${esc((events.get(id) || concepts.get(id)).title)}的个人笔记" maxlength="20000" placeholder="这个知识点为什么重要？它和前后有什么联系？">${esc(progress.notes[id] || '')}</textarea>`;
  }
  function masteryButton(id) {
    const done = progress.mastered.includes(id);
    return `<button class="button ${done ? 'done' : 'primary'}" data-action="master" data-id="${esc(id)}" aria-pressed="${done}" style="width:100%">${done ? '✓ 已掌握 · 点击撤销标记' : '标记为已掌握'}</button>`;
  }
  function intro(code, title, copy, stats = true) {
    return `<section class="intro"><div><div class="section-code">${esc(code)}</div><h1>${esc(title)}</h1><p class="subcopy">${copy}</p></div>${stats ? `<div class="intro-stats"><div class="stat"><strong>${D.events.length}</strong><small>历史与目标节点</small></div><div class="stat"><strong>${D.concepts.length}</strong><small>核心知识入口</small></div><div class="stat"><strong>${D.chains.length}</strong><small>专题串联路径</small></div></div>` : ''}</section>`;
  }
  function notice() {
    return `<div class="notice"><b>2027 备考说明</b><span>核心学习地图；大纲依据两家转载暂编，待省考试院原文复核。年度全会专题与时政资料仍待补齐。</span><a href="#sources">查看来源与覆盖 ↗</a></div>`;
  }
  function empty(title, description, action = '') {
    return `<div class="empty-state"><h3>${esc(title)}</h3><p>${esc(description)}</p>${action}</div>`;
  }
  function updateProgress() {
    $('#progress-count').textContent = progress.mastered.length + ' / ' + allIds.size;
    $('#progress-bar').style.width = (progress.mastered.length / allIds.size * 100) + '%';
  }
  function applyPreferences() {
    document.body.classList.toggle('dark', progress.theme === 'dark');
    document.body.classList.toggle('large-type', progress.large);
    $('#theme-toggle').setAttribute('aria-label', progress.theme === 'dark' ? '切换浅色模式' : '切换深色模式');
    $('#theme-toggle').setAttribute('aria-pressed', progress.theme === 'dark');
  }

  function filteredEvents() {
    return D.events.filter(e => (activeEra === 'all' || e.era === activeEra)
      && (activeKind === 'all' || activeKind === 'meeting' && e.kind === '会议'
        || activeKind === 'theory' && ['理论','制度'].includes(e.kind)
        || activeKind === 'future' && e.era === 'future'
        || activeKind === 'unmastered' && !progress.mastered.includes(e.id)));
  }
  function eventCard(e) {
    return `<button class="event-card ${selectedEvent === e.id ? 'selected' : ''}" data-action="event" data-id="${e.id}" aria-pressed="${selectedEvent === e.id}"><div class="event-meta"><time datetime="${esc(e.date)}">${esc(e.label)}</time><span class="kind">${e.era === 'future' ? '未来目标' : esc(e.kind)}</span></div><div class="event-title">${esc(e.title)}<span aria-hidden="true">↗</span></div><p class="event-sub">${esc(e.headline)}</p><div class="event-tags">${e.concepts.slice(0, 2).map(id => `<span>${esc(concepts.get(id).title)}</span>`).join('')}${progress.mastered.includes(e.id) ? '<span class="mastery-mark">✓ 已掌握</span>' : ''}</div></button>`;
  }
  function eventDetail(e) {
    const next = events.get(e.next);
    const previous = D.events[D.events.indexOf(e) - 1];
    const year = e.id === 'h2050' ? '本世纪中叶' : e.date.slice(0, 4);
    return `<div class="detail-topline"><span>${e.era === 'future' ? '未来目标 · 尚未完成' : '当前知识坐标'}</span><span>${String(D.events.indexOf(e) + 1).padStart(2, '0')} / ${D.events.length}</span></div><div class="detail-date" ${year.length > 4 ? 'style="font-size:30px"' : ''}>${esc(year)}</div><h2 class="detail-title">${esc(e.title)}</h2><div class="detail-headline">${esc(e.headline)}</div><p class="detail-body">${esc(e.summary)}</p><div class="logic-box"><span class="detail-label">${next ? '怎样连到下一步' : '放回整条主线'}</span>${esc(e.bridge)}${next ? `<br><a href="#timeline/${next.id}"><strong>${esc(e.label)} → ${esc(next.label)} ${esc(next.title)} ↗</strong></a>` : ''}</div><span class="detail-label">连到理论知识</span><div class="concept-links">${e.concepts.map(chip).join('')}</div><div class="confusion-box"><span class="detail-label">易混提醒</span>${esc(e.confusion)}</div>${masteryButton(e.id)}${noteBlock(e.id)}${sourceLink(e.source)}<div class="detail-navigation">${previous ? `<a class="button small" href="#timeline/${previous.id}">← 上一节点</a>` : ''}${next ? `<a class="button small" href="#timeline/${next.id}">下一节点 →</a>` : ''}</div>`;
  }
  function timeline() {
    const list = filteredEvents();
    if (!list.some(e => e.id === selectedEvent) && list.length) selectedEvent = list[0].id;
    const selected = list.find(e => e.id === selectedEvent);
    const filters = [['all','全部节点'],['meeting','重要会议'],['theory','理论与制度'],['future','未来目标'],['unmastered','未掌握']];
    return intro('01 / HISTORY IN CONTEXT', '把历史，连成一条线。', '不只记住年份，更理解事件、理论与时代的关系。<br>从一个时间坐标，找到一个知识入口。')
      + notice()
      + `<div class="era-overview"><div class="overview-header"><strong>先看全局，再走进每个时代</strong><small>按阶段分段 · 间距不代表实际年数</small></div><div class="era-map">${ERAS.map(era => `<button class="era-point ${era.id === activeEra ? 'active' : ''} ${era.id === 'future' ? 'future' : ''}" data-action="era" data-id="${era.id}" title="${esc(era.note)}" aria-pressed="${era.id === activeEra}"><span class="period">${esc(era.period)}</span><i class="point" aria-hidden="true"></i><span>${esc(era.label)}</span></button>`).join('')}</div></div>`
      + `<div class="timeline-toolbar"><div class="tabs" aria-label="节点类型筛选">${filters.map(([id, label]) => `<button class="tab ${activeKind === id ? 'active' : ''}" data-action="kind" data-id="${id}" aria-pressed="${activeKind === id}">${label}</button>`).join('')}</div><select id="era-select" class="select" aria-label="按历史阶段筛选"><option value="all" ${activeEra === 'all' ? 'selected' : ''}>全部历史阶段</option>${ERAS.map(e => `<option value="${e.id}" ${activeEra === e.id ? 'selected' : ''}>${esc(e.label)}</option>`).join('')}</select></div>`
      + `<div class="study-grid"><div><div class="timeline-list">${list.length ? ERAS.map(era => { const entries = list.filter(e => e.era === era.id); return entries.length ? `<section class="timeline-group era-end"><div class="timeline-group-heading"><h3>${esc(era.label)}</h3><span>${esc(era.period)}</span></div>${entries.map(eventCard).join('')}</section>` : ''; }).join('') : empty('这个筛选下没有节点', '可以切换类型，或恢复全部历史阶段。', '<button class="button" data-action="reset-filters">显示全部节点</button>')}</div><div class="legend"><span><i></i>历史与知识节点</span><span><i class="future-dot"></i>未来目标</span><span>共显示 ${list.length} 项</span></div></div><aside class="detail-panel" aria-label="当前事件详情">${selected ? eventDetail(selected) : '<p class="detail-body">选择左侧节点，查看它的历史位置与知识联系。</p>'}</aside></div>`;
  }

  function conceptEvents(c) {
    const ids = new Set([...c.events, ...D.events.filter(e => e.concepts.includes(c.id)).map(e => e.id)]);
    return D.events.filter(e => ids.has(e.id));
  }
  function relatedConcepts(c) {
    return [...new Set([...c.related, ...D.concepts.filter(x => x.id !== c.id && x.related.includes(c.id)).map(x => x.id)])];
  }
  function conceptDetail(c) {
    const timelineEvents = conceptEvents(c);
    const sourceId = c.id === 'xi' ? 'xiframework' : timelineEvents[0]?.source || 'outline27';
    return `<div class="detail-topline"><span>${esc(c.module)} · 核心知识提要</span><span>${progress.mastered.includes(c.id) ? '✓ 已掌握' : '待复习'}</span></div><div class="eyebrow">CONNECTED KNOWLEDGE</div><h2 class="detail-title">${esc(c.title)}</h2><div class="detail-headline">${esc(c.lead)}</div><p class="detail-body">${esc(c.summary)}</p><div class="confusion-box"><span class="detail-label">理解与辨析</span>${esc(c.confusion)}</div><span class="detail-label">历史坐标</span><div class="concept-links">${timelineEvents.length ? timelineEvents.map(e => `<a class="concept-link" href="#timeline/${e.id}">${esc(e.label)} · ${esc(e.title)} ↗</a>`).join('') : '<span class="tiny-label">这个知识点主要按概念结构学习，不强行绑定单一年份。</span>'}</div><div class="detail-separator"></div><span class="detail-label">继续连接</span><div class="concept-links">${relatedConcepts(c).map(chip).join('')}</div><div class="detail-separator"></div>${masteryButton(c.id)}${noteBlock(c.id)}${sourceLink(sourceId)}`;
  }
  function svgText(text, x, y, max = 11) {
    const chars = Array.from(text);
    const lines = [];
    for (let i = 0; i < chars.length; i += max) lines.push(chars.slice(i, i + max).join(''));
    const shift = (lines.length - 1) * 7.5;
    return `<text x="${x}" y="${y - shift}" text-anchor="middle" dominant-baseline="middle">${lines.map((line, i) => `<tspan x="${x}" dy="${i ? 15 : 0}">${esc(line)}</tspan>`).join('')}</text>`;
  }
  function graphSvg(c) {
    const related = relatedConcepts(c).slice(0, 5).map(id => ({id, title:concepts.get(id).title, type:'concept'}));
    const historical = conceptEvents(c).slice(0, 3).map(e => ({id:e.id, title:e.label+' '+e.title, type:'event'}));
    const neighbors = [...related, ...historical];
    const positions = neighbors.map((n, i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / neighbors.length; return {...n, x:320+214*Math.cos(a), y:250+181*Math.sin(a)}; });
    const edges = positions.map(n => `<path class="graph-edge active" ${n.type === 'event' ? 'stroke-dasharray="5 5"' : ''} d="M320 250 L${n.x.toFixed(1)} ${n.y.toFixed(1)}"/>`).join('');
    const nodes = positions.map(n => `<a class="graph-node" href="#${n.type === 'event' ? 'timeline' : 'graph'}/${n.id}" aria-label="${esc(n.type === 'event' ? '查看历史事件：' : '查看关联知识：')}${esc(n.title)}"><title>${esc(n.title)}</title><rect x="${n.x-79}" y="${n.y-30}" width="158" height="60" rx="9" ${n.type === 'event' ? 'stroke-dasharray="4 3"' : ''}/>${svgText(n.title, n.x, n.y, 11)}</a>`).join('');
    return `<svg viewBox="0 0 640 500" role="group" aria-label="以${esc(c.title)}为中心的知识关联图">${edges}${nodes}<g class="graph-node selected"><rect x="227" y="216" width="186" height="68" rx="11"/>${svgText(c.title, 320, 250, 12)}</g></svg>`;
  }
  function graph() {
    const c = concepts.get(selectedConcept);
    const directory = D.concepts.filter(c => selectedModule === '全部' || c.module === selectedModule);
    return intro('02 / KNOWLEDGE CONNECTIONS', '知识不是孤立的点。', '以一个概念为中心，看看它从哪里来，又通向哪里。<br>点击关联节点，继续探索；点击历史坐标，返回时间线。')
      + notice()
      + `<div class="tabs module-tabs" aria-label="知识模块筛选">${MODULES.map(m => `<button class="tab ${selectedModule === m ? 'active' : ''}" data-action="module" data-id="${m}" aria-pressed="${selectedModule === m}">${m === '全部' ? '全科核心' : esc(m === '会议' ? '会议专题' : m)}</button>`).join('')}</div>`
      + `<div class="graph-layout"><div><div class="graph-board"><div class="section-heading"><h2>围绕「${esc(c.title)}」</h2><small>${relatedConcepts(c).length} 个知识联系</small></div><div class="graph-scroll">${graphSvg(c)}</div><div class="graph-caption"><span>实线：知识联系　虚线：历史坐标</span><span>学习联系不表示直接因果</span></div></div><p class="module-caption">${selectedModule === '全部' ? '全科核心知识目录。图中展示当前概念的部分联系，完整关联见知识详情。' : esc(moduleNames[selectedModule])+' · 核心学习入口。'}</p><div class="section-heading"><h2>选择下一个知识入口</h2><small>当前 ${directory.length} 项</small></div><div class="concept-directory">${directory.map(x => `<a class="directory-link ${c.id === x.id ? 'selected' : ''}" href="#graph/${x.id}"><span>${esc(x.title)}</span><small>${progress.mastered.includes(x.id) ? '✓ ' : ''}${esc(x.module)} ↗</small></a>`).join('')}</div></div><aside class="detail-panel" aria-label="当前知识点详情">${conceptDetail(c)}</aside></div>`;
  }

  function chains() {
    const chain = D.chains.find(c => c.id === selectedChain) || D.chains[0];
    return intro('03 / FOLLOW THE THREAD', '沿着问题，走一遍历史。', '每条线只回答一个问题。读完后，试着不用提示复述它。<br>串联语是理解提示，正式答题请使用教材中的规范表述。')
      + `<div class="chains-grid">${D.chains.map((c, i) => `<a href="#chains/${c.id}" class="chain-card ${chain.id === c.id ? 'active' : ''}"><span class="chain-number">0${i+1}</span><h2>${esc(c.title)}</h2><p>${esc(c.subtitle)}</p><small>${c.events.length} 个节点 · ${esc(events.get(c.events[0]).label)}—${esc(events.get(c.events.at(-1)).label)}　↗</small></a>`).join('')}</div>`
      + `<div class="study-grid"><section><div class="section-heading"><h2>${esc(chain.title)}</h2><button class="button small" data-action="order-start" data-id="${chain.id}">试试时间排序 →</button></div><div class="chain-flow">${chain.events.map((id, i) => { const e = events.get(id); return `<article class="flow-step"><div class="flow-number">${String(i+1).padStart(2, '0')}</div><div class="flow-card"><span class="tiny-label">${esc(e.label)} · ${esc(e.kind)}</span><h3>${esc(e.title)}</h3><p>${esc(e.summary)}</p>${i < chain.events.length - 1 ? `<div class="logic-box"><span class="detail-label">联系到下一节点</span>${esc(e.bridge)}</div>` : ''}<a class="text-button" href="#timeline/${id}">回到时间线查看 ↗</a></div></article>`; }).join('')}</div></section><aside class="detail-panel"><div class="eyebrow">TAKE A STEP BACK</div><h2 class="detail-title">${esc(concepts.get(chain.concept).title)}</h2><p class="detail-body">${esc(concepts.get(chain.concept).summary)}</p><div class="confusion-box"><span class="detail-label">这一条线，最容易混在哪里？</span>${esc(concepts.get(chain.concept).confusion)}</div><a class="button primary" href="#graph/${chain.concept}">连接完整知识提要 ↗</a><div class="detail-separator"></div><span class="detail-label">三个自问</span><p class="detail-body">1. 当时面临什么问题？<br>2. 实践与认识发生什么变化？<br>3. 后一节点怎样承接前一节点？</p><button class="button" data-action="order-start" data-id="${chain.id}">合上答案，排一次顺序 →</button></aside></div>`;
  }

  const comparisons = [
    ['1919 与 1921','1919 年：五四运动，新民主主义革命的开端。1921 年：中国共产党成立，革命有了新的领导核心。',['h1919','h1921']],
    ['三湾改编与古田会议','1927 年三湾改编：组织上加强党对军队的领导。1929 年古田会议：着重思想建党、政治建军。',['h1927c','h1929']],
    ['1949 与 1956','1949 年新中国成立，开始向社会主义过渡；1956 年社会主义改造基本完成，社会主义基本制度确立。',['h1949b','h1956c']],
    ['两次工作重心、重点转移','1949 年七届二中全会：乡村转向城市。1978 年十一届三中全会：以经济建设为中心、改革开放。',['h1949a','h1978b']],
    ['十四大与十五大','1992 年十四大：社会主义市场经济体制改革目标，确立相关理论指导地位；1997 年十五大：“邓小平理论”以这一名称写入党章。',['h1992b','h1997']],
    ['科学发展观的两个时间','2007 年十七大：写入党章。2012 年十八大：确立为党的指导思想。不要把两种表述混成一个时间。',['h2007','h2012']],
    ['主要矛盾变化与基本国情','新时代主要矛盾发生变化，但我国仍处于并将长期处于社会主义初级阶段。判断对象不同，两者同时成立。',['h1987','h2017']],
    ['2035 与本世纪中叶','2035 年：基本实现社会主义现代化。本世纪中叶：建成社会主义现代化强国。两者都是未来目标。',['h2035','h2050']]
  ];
  function wrongIndices() { return Object.entries(progress.answers).filter(([i, a]) => D.quiz[Number(i)].answer !== a).map(([i]) => Number(i)); }
  function reviewStats() {
    const total = Object.keys(progress.answers).length;
    const wrong = wrongIndices();
    return `<aside class="review-side"><h3>理解，比熟悉更重要。</h3><p>这些题目为自主编写的学习练习，不是历年真题或考试预测。每次先独立作答，再读解释。</p><div class="review-score"><div><strong>${total}</strong><span>已作答题目</span></div><div><strong>${total-wrong.length}</strong><span>最近一次答对</span></div><div><strong>${wrong.length}</strong><span>待复习错题</span></div></div><button class="button" data-action="wrong-mode" ${wrong.length ? '' : 'disabled'}>只练错题${wrong.length ? ' · '+wrong.length+' 题' : ''}</button><div class="detail-separator"></div><span class="detail-label">错题入口</span><div class="mistake-list">${wrong.length ? wrong.map(i => `<button data-action="question" data-id="${i}">${i+1}. ${esc(D.quiz[i].question)}</button>`).join('') : '<p>目前没有待复习错题。答错后会出现在这里，重新答对后移出。</p>'}</div></aside>`;
  }
  function quiz() {
    if (!questionPool.length) return empty('错题已全部复习完成', '可以回到完整练习，再检查一次理解。', '<button class="button" data-action="all-quiz">开始完整练习</button>');
    questionIndex = Math.min(questionIndex, questionPool.length-1);
    const index = questionPool[questionIndex];
    const q = D.quiz[index];
    const chosen = progress.answers[index];
    const done = revealedQuiz && Number.isInteger(chosen);
    const correct = chosen === q.answer;
    const target = events.has(q.target) ? '#timeline/'+q.target : '#graph/'+q.target;
    return `<div class="review-layout"><section class="quiz-panel"><div class="quiz-meta"><span>自主练习 · 单项选择</span><span>${questionIndex+1} / ${questionPool.length}</span></div><div class="progress-track"><span style="width:${(questionIndex+1)/questionPool.length*100}%"></span></div><h2>${esc(q.question)}</h2><div class="quiz-options">${q.options.map((o, i) => `<button class="quiz-option ${done && i === q.answer ? 'correct' : ''} ${done && i === chosen && !correct ? 'wrong' : ''}" data-action="answer" data-id="${i}" ${done ? 'disabled' : ''}><span class="option-key">${'ABCD'[i]}</span><span>${esc(o)}${done && i === q.answer ? '　✓ 正确答案' : ''}${done && i === chosen && !correct ? '　× 你的选择' : ''}</span></button>`).join('')}</div>${done ? `<div class="quiz-explanation ${correct ? '' : 'wrong'}" role="status"><strong>${correct ? '回答正确。' : '再看一眼这组区别。'}</strong><p>${esc(q.explanation)}</p><a class="text-button" href="${target}">回到对应知识点 ↗</a></div>` : '<p class="tiny-label" style="margin-top:18px">选择后显示答案与解释。重新作答会更新错题记录。</p>'}<div class="quiz-footer"><button class="button" data-action="prev-question" ${questionIndex === 0 ? 'disabled' : ''}>← 上一题</button><button class="button primary" data-action="next-question" ${done ? '' : 'disabled'}>${questionIndex === questionPool.length-1 ? '回到本组第一题 ↻' : '下一题 →'}</button></div></section>${reviewStats()}</div>`;
  }
  function flashcards() {
    const id = flashPool[flashIndex];
    if (!id) return empty('没有未掌握的知识点了', '可以把所有知识点再复习一轮。', '<button class="button" data-action="flash-all">复习全部知识</button>');
    const item = events.get(id) || concepts.get(id);
    const isEvent = events.has(id);
    return `<div class="review-layout"><section><div class="section-heading"><h2>先想，再翻开答案</h2><small>${flashIndex+1} / ${flashPool.length}</small></div><div class="flashcard"><span class="eyebrow">${isEvent ? esc(item.label) : esc(item.module)+' · 概念卡'}</span><h2>${esc(item.title)}</h2><p class="tiny-label">${isEvent ? '它的历史位置、主要意义和后续联系分别是什么？' : '用自己的话解释它，再说出一个容易混淆的地方。'}</p>${flashRevealed ? `<div class="answer"><p>${esc(item.summary)}</p><div class="confusion-box">${esc(item.confusion)}</div><a class="text-button" href="#${isEvent ? 'timeline' : 'graph'}/${id}">查看完整知识联系 ↗</a></div><div class="button-row"><button class="button" data-action="flash-next">还需复习 →</button><button class="button primary" data-action="flash-master" data-id="${id}">已掌握，下一张 →</button></div>` : '<button class="button primary" data-action="flash-reveal" style="margin-top:26px">翻开答案</button>'}</div></section><aside class="review-side"><h3>主动回忆的三个动作</h3><p>看标题，先在脑海里作答。<br>翻答案，找出遗漏与混淆。<br>用自己的语言重说一遍。</p><div class="detail-separator"></div><div class="button-row"><button class="button" data-action="flash-unmastered">只看未掌握</button><button class="button" data-action="flash-all">全部知识点</button></div><p style="margin-top:18px">掌握标记只表示你自己的复习判断，不代表实际考试掌握度。</p></aside></div>`;
  }
  function ordering() {
    const isCorrect = orderItems.every((id, i) => id === orderChain.events[i]);
    return `<div class="review-layout"><section class="quiz-panel"><div class="section-heading"><h2 style="margin:0;font-size:20px">把事件排回时间线</h2><select class="select" id="order-chain" aria-label="选择排序专题">${D.chains.map(c => `<option value="${c.id}" ${c.id === orderChain.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select></div><p class="tiny-label">使用上下箭头，按从早到晚排列。年份将在检查答案后显示。</p><div class="order-list">${orderItems.map((id, i) => `<div class="order-item"><span class="tiny-label">${i+1}</span><strong>${esc(events.get(id).title)}${orderChecked ? `<small class="tiny-label" style="display:block">${esc(events.get(id).label)}</small>` : ''}</strong><button data-action="order-up" data-id="${i}" aria-label="上移${esc(events.get(id).title)}" ${i === 0 ? 'disabled' : ''}>↑</button><button data-action="order-down" data-id="${i}" aria-label="下移${esc(events.get(id).title)}" ${i === orderItems.length-1 ? 'disabled' : ''}>↓</button></div>`).join('')}</div>${orderChecked ? `<div class="quiz-explanation ${isCorrect ? '' : 'wrong'}" role="status"><strong>${isCorrect ? '顺序正确，已经连成一条线。' : '还有顺序需要调整。'}</strong><p>${isCorrect ? '再试着解释每个节点怎样承接前一个节点。' : '参考显示的日期再排一次；也可以回到专题串联理解。'}</p><a href="#chains/${orderChain.id}" class="text-button">回看完整专题 ↗</a></div>` : ''}<div class="button-row"><button class="button primary" data-action="order-check">检查顺序</button><button class="button" data-action="order-shuffle">重新打乱</button></div></section><aside class="review-side"><h3>先建立相对顺序</h3><p>先判断谁在前、谁在后，再记住关键年份。同一年内的事件还要注意月份。未来目标也要与已发生的事实分开。</p><div class="detail-separator"></div><p>当前专题：${esc(orderChain.title)}</p><a class="text-button" href="#graph/${orderChain.concept}">连接理论提要 ↗</a></aside></div>`;
  }
  function review() {
    return intro('04 / LEARN BY RECALLING', '合上答案，才知道记住了多少。', '从熟悉到理解，再到能够独立讲出来。<br>练习、自问与时间排序，帮助你发现知识之间的断点。', false)
      + `<div class="tabs module-tabs" aria-label="复习方式">${[['quiz','原创练习'],['flash','知识闪卡'],['order','时间排序'],['compare','易混对照']].map(([id, name]) => `<button class="tab ${reviewMode === id ? 'active' : ''}" data-action="review-mode" data-id="${id}" aria-pressed="${reviewMode === id}">${name}</button>`).join('')}</div>`
      + (reviewMode === 'quiz' ? quiz() : reviewMode === 'flash' ? flashcards() : reviewMode === 'order' ? ordering() : `<div class="comparison-grid">${comparisons.map(([title, description, ids]) => `<article class="comparison-card"><h3>${esc(title)}</h3><p>${esc(description)}</p><div class="button-row">${ids.map(id => `<a class="button small" href="#timeline/${id}">${esc(events.get(id).label)} ↗</a>`).join('')}</div></article>`).join('')}</div>`);
  }

  function sourcePage() {
    return intro('05 / SOURCES & EDITION', '每一个知识点，都有来处。', '资料要可核对，版本要有边界。<br>先看适用范围，再决定怎样把它放进自己的复习计划。', false)
      + `<section class="source-status"><h2>2027 备考版 · 大纲待官方复核</h2><p>${esc(D.meta.notice)}</p><p style="margin-top:10px">资料核对日期：${D.meta.reviewed}。转载所列时政窗口为 2026-05-01 至 2027-02-28，当前窗口尚未结束。年度全会名称、最终范围与时政窗口，请以省考试院正式文件为准。</p><a class="text-button" href="https://www.jxeea.cn/" target="_blank" rel="noopener noreferrer">前往江西省教育考试院 ↗</a></section>`
      + `<div class="section-heading"><h2>五大模块，当前整理到哪里</h2><a class="text-button" href="./syllabus-map.md" target="_blank">查看覆盖说明 ↗</a></div><div class="syllabus-grid"><article class="syllabus-card"><h3>01 · 思想道德与法治</h3><p>提供人生、理想、中国精神、价值观、道德、法治和宪法等核心提要；需继续按教材核对全部要求。</p></article><article class="syllabus-card"><h3>02 · 毛概</h3><p>以历史时间线和理论成果为重点，整理革命、改造、建设探索及中国特色社会主义理论发展。</p></article><article class="syllabus-card"><h3>03 · 习概</h3><p>提供现代化、发展、改革、民主、法治、文化、民生、生态、安全等核心结构入口。</p></article><article class="syllabus-card"><h3>04 · 二十大与年度全会</h3><p>二十大核心联系已整理；2027 转载点名的二十届五中全会专题，待正式原文核验后补齐。</p></article><article class="syllabus-card"><h3>05 · 时事政治</h3><p>目前提供整理框架与理论关联。未编造新闻清单，也不宣称已覆盖完整时政窗口。</p></article><article class="syllabus-card"><h3>历史背景与未来目标</h3><p>历史背景用于理解，不代表官方逐一列为考点。2035 与本世纪中叶用未来目标标记。</p></article></div>`
      + `<div class="section-heading"><h2>资料索引</h2><small>${D.sources.length} 个核对入口 · 点击访问原文</small></div><div class="sources-grid">${D.sources.map((s, i) => `<article class="source-card"><small>${String(i+1).padStart(2, '0')} / ${esc(s.type)}</small><h3>${esc(s.title)}</h3><p>${esc(s.note)}</p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">访问原文 ↗</a></article>`).join('')}</div>`
      + `<section class="settings-box"><h3>把复习记录带走</h3><p>记录仅保存在当前浏览器，不会上传。换电脑、换浏览器或从本地切换到网站时，可导出后导入。导入采用合并方式，已有笔记保留，冲突内容追加在后。</p><div class="button-row"><button class="button" data-action="export">导出学习记录 JSON</button><button class="button" data-action="import">导入学习记录</button><button class="button" data-action="export-notes">导出笔记 Markdown</button><button class="button" data-action="print">打印当前页面</button></div><input type="file" id="backup-input" accept="application/json,.json" hidden></section>`
      + `<section class="settings-box"><h3>阅读设置</h3><div class="reading-controls"><button class="button" data-action="large" aria-pressed="${progress.large}">${progress.large ? '恢复标准字号' : '开启大字阅读'}</button><button class="button" data-action="theme">${progress.theme === 'dark' ? '切换浅色模式' : '切换深色模式'}</button><span class="tiny-label">设置会保存在当前浏览器</span></div></section>`;
  }

  function render() {
    const oldList = $('.timeline-list');
    if (oldList) timelineScroll = oldList.scrollTop;
    let parts;
    try { parts = decodeURIComponent(location.hash.slice(1)).split('/'); } catch { parts = ['timeline']; }
    const view = nav.some(n => n[0] === parts[0]) ? parts[0] : 'timeline';
    const targetId = parts[1];
    const changed = currentView !== view;
    if (view === 'timeline' && events.has(targetId)) {
      selectedEvent = targetId;
      if (!filteredEvents().some(e => e.id === targetId)) { activeEra = events.get(targetId).era; activeKind = 'all'; timelineScroll = 0; }
    }
    if (view === 'graph' && concepts.has(targetId)) selectedConcept = targetId;
    if (view === 'chains' && D.chains.some(c => c.id === targetId)) selectedChain = targetId;
    if (changed && $('#mobile-detail').open) $('#mobile-detail').close();
    currentView = view;
    $('#breadcrumb').textContent = nav.find(n => n[0] === view)[1];
    $('#nav').innerHTML = nav.map(([id, title, path, count]) => `<a href="#${id}" class="nav-link ${id === view ? 'active' : ''}" ${id === view ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${path}"/></svg><span>${title}</span><span class="nav-count">${count}</span></a>`).join('');
    main.innerHTML = ({timeline,graph,chains,review,sources:sourcePage})[view]();
    updateProgress();
    applyPreferences();
    document.title = nav.find(n => n[0] === view)[1] + ' · 知序 · 江西专升本政治';
    const list = $('.timeline-list');
    if (list) {
      list.scrollTop = timelineScroll;
      if (!mobile()) {
        const card = $('.event-card.selected', list);
        if (card) {
          const box = list.getBoundingClientRect(), item = card.getBoundingClientRect();
          if (item.top < box.top || item.bottom > box.bottom) list.scrollTop += item.top - box.top - 30;
        }
      }
    }
    if (changed) window.scrollTo({top:0, behavior:'instant'});
    if (mobile() && targetId && ((view === 'timeline' && events.has(targetId)) || (view === 'graph' && concepts.has(targetId)))) openMobileDetail();
    else if ($('#mobile-detail').open) openMobileDetail();
  }
  function openMobileDetail() {
    if (!mobile() || !['timeline','graph'].includes(currentView)) return;
    $('#mobile-detail-content').innerHTML = currentView === 'timeline' ? eventDetail(events.get(selectedEvent)) : conceptDetail(concepts.get(selectedConcept));
    const dialog = $('#mobile-detail');
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function resetTimeline() { activeEra = 'all'; activeKind = 'all'; timelineScroll = 0; history.replaceState(null, '', '#timeline'); render(); }
  function openEvent(id) {
    if (!events.has(id)) return;
    selectedEvent = id;
    setRoute('timeline', id);
  }
  function beginOrder(id) {
    orderChain = D.chains.find(c => c.id === id) || orderChain;
    orderItems = shuffled(orderChain.events); orderChecked = false; reviewMode = 'order'; setRoute('review');
  }
  function showQuestion(index) {
    if (!D.quiz[index]) return;
    if (!questionPool.includes(index)) questionPool = D.quiz.map((_, i) => i);
    questionIndex = questionPool.indexOf(index); revealedQuiz = false; reviewMode = 'quiz'; render();
  }
  function download(name, content, mime) {
    const url = URL.createObjectURL(new Blob([content], {type:mime}));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportBackup() {
    download('知序-学习记录-'+new Date().toISOString().slice(0,10)+'.json', JSON.stringify({app:'zhixu-atlas',version:1,exportedAt:new Date().toISOString(),data:progress},null,2),'application/json;charset=utf-8');
    toast('学习记录已导出，请妥善保存。');
  }
  function exportNotes() {
    const lines = ['# 知序 · 我的政治复习笔记','', '> 自主学习记录；考试范围以官方说明为准。',''];
    for (const id of allIds) {
      const text = progress.notes[id];
      if (!text?.trim()) continue;
      const item = events.get(id) || concepts.get(id);
      lines.push('## '+item.title, '', events.has(id) ? item.label : item.module, '', text, '');
    }
    if (lines.length === 4) lines.push('暂未填写个人笔记。');
    lines.push('## 已标记掌握', '', ...progress.mastered.map(id => '- '+(events.get(id) || concepts.get(id)).title));
    download('知序-我的复习笔记.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  }
  async function importBackup(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast('文件超过 10 MB，请选择本应用导出的学习记录。'); return; }
    try {
      const raw = JSON.parse(await file.text());
      if (raw.app !== 'zhixu-atlas' || raw.version !== 1 || !raw.data || typeof raw.data !== 'object' || Array.isArray(raw.data)) throw new Error('invalid backup');
      const incoming = normalize(raw.data);
      progress.mastered = [...new Set([...progress.mastered,...incoming.mastered])];
      for (const [id, note] of Object.entries(incoming.notes)) {
        if (!note.trim()) continue;
        const existing = progress.notes[id] || '';
        if (!existing) progress.notes[id] = note;
        else if (existing !== note && !existing.includes(note)) progress.notes[id] = existing + '\n\n—— 导入的笔记 ——\n' + note;
      }
      for (const [id, value] of Object.entries(incoming.answers)) if (!Object.hasOwn(progress.answers, id)) progress.answers[id] = value;
      save(); render(); toast('已合并学习记录，原有笔记和作答记录已保留。');
    } catch { toast('无法识别文件，请选择知序导出的有效 JSON 学习记录。'); }
  }

  const actions = {
    event:id => openEvent(id),
    era:id => { if (!ERAS.some(e => e.id === id)) return; activeEra = id; activeKind = 'all'; timelineScroll = 0; history.replaceState(null, '', '#timeline'); render(); },
    kind:id => { activeKind = id; if (id === 'future') activeEra = 'future'; timelineScroll = 0; history.replaceState(null, '', '#timeline'); render(); },
    'reset-filters':resetTimeline,
    module:id => { if (!MODULES.includes(id)) return; selectedModule = id; if (id !== '全部' && concepts.get(selectedConcept).module !== id) selectedConcept = D.concepts.find(c => c.module === id).id; setRoute('graph', selectedConcept); },
    master:id => { if (!allIds.has(id)) return; const index = progress.mastered.indexOf(id); if (index >= 0) progress.mastered.splice(index,1); else progress.mastered.push(id); if(currentView==='timeline'&&activeKind==='unmastered')history.replaceState(null,'','#timeline'); save(); render(); toast(index >= 0 ? '已撤销掌握标记。' : '已标记掌握，继续连接下一个知识点。'); },
    'review-mode':id => { if (['quiz','flash','order','compare'].includes(id)) {reviewMode = id; render();} },
    answer:id => { const i=questionPool[questionIndex], answer=Number(id); if (revealedQuiz || !D.quiz[i] || !Number.isInteger(answer) || answer<0 || answer>=D.quiz[i].options.length) return; progress.answers[i]=answer; revealedQuiz=true; save(); render(); },
    'prev-question':() => { questionIndex=Math.max(0,questionIndex-1); revealedQuiz=false; render(); },
    'next-question':() => { if (!revealedQuiz) return; questionIndex=(questionIndex+1)%questionPool.length; revealedQuiz=false; render(); },
    'wrong-mode':() => { const wrong=wrongIndices(); if (!wrong.length) return; questionPool=wrong; questionIndex=0; revealedQuiz=false; reviewMode='quiz'; render(); },
    'all-quiz':() => { questionPool=D.quiz.map((_,i)=>i); questionIndex=0; revealedQuiz=false; render(); },
    question:id => showQuestion(Number(id)),
    'flash-reveal':() => { flashRevealed=true; render(); },
    'flash-next':() => { flashIndex=(flashIndex+1)%flashPool.length; flashRevealed=false; render(); },
    'flash-master':id => { if (allIds.has(id) && !progress.mastered.includes(id)) progress.mastered.push(id); save(); flashIndex=(flashIndex+1)%flashPool.length; flashRevealed=false; render(); },
    'flash-unmastered':() => { flashPool=shuffled([...allIds].filter(id=>!progress.mastered.includes(id))); flashIndex=0; flashRevealed=false; render(); },
    'flash-all':() => { flashPool=shuffled([...allIds]); flashIndex=0; flashRevealed=false; render(); },
    'order-start':beginOrder,
    'order-up':id => { const i=Number(id); if (i>0&&i<orderItems.length) { [orderItems[i-1],orderItems[i]]=[orderItems[i],orderItems[i-1]]; orderChecked=false; render(); } },
    'order-down':id => { const i=Number(id); if (i>=0&&i<orderItems.length-1) { [orderItems[i+1],orderItems[i]]=[orderItems[i],orderItems[i+1]]; orderChecked=false; render(); } },
    'order-check':() => { orderChecked=true; render(); },
    'order-shuffle':() => { orderItems=shuffled(orderChain.events); orderChecked=false; render(); },
    export:exportBackup,
    import:() => $('#backup-input')?.click(),
    'export-notes':exportNotes,
    print:() => window.print(),
    theme:() => { progress.theme=progress.theme==='dark'?'light':'dark'; save(); applyPreferences(); if (currentView==='sources') render(); },
    large:() => { progress.large=!progress.large; save(); applyPreferences(); render(); }
  };
  document.addEventListener('click', event => {
    const close = event.target.closest('[data-close]');
    if (close) { $('#'+close.dataset.close)?.close(); return; }
    const button = event.target.closest('[data-action]');
    if (button && !button.disabled) { event.preventDefault(); actions[button.dataset.action]?.(button.dataset.id); }
    const link = event.target.closest('a[href^="#"]');
    if (link && $('#search-dialog').open) $('#search-dialog').close();
    if (link && $('#mobile-detail').open && !link.closest('#mobile-detail') && !link.href.includes('#timeline/') && !link.href.includes('#graph/')) $('#mobile-detail').close();
  });
  document.addEventListener('input', event => {
    const id = event.target.dataset.note;
    if (!allIds.has(id)) return;
    progress.notes[id] = event.target.value;
    const ok = save();
    const status = event.target.previousElementSibling?.querySelector('.save-status');
    if (status) status.textContent = ok ? '已保存在本机' : '暂存内存，请导出';
    document.querySelectorAll('[data-note="'+id+'"]').forEach(note => { if (note !== event.target) note.value=progress.notes[id]; });
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'era-select') { activeEra = event.target.value; activeKind='all'; timelineScroll=0; history.replaceState(null,'','#timeline'); render(); }
    if (event.target.id === 'order-chain') beginOrder(event.target.value);
    if (event.target.id === 'backup-input') importBackup(event.target.files[0]);
  });
  function search(query) {
    const term=query.trim().toLowerCase();
    if (!term) { $('#search-results').innerHTML='<p class="tiny-label" style="padding:12px">输入年份、事件或概念名称。也可以搜索“市场”“三湾”“矛盾”。</p>'; return; }
    const results = [...D.events.map(e=>({...e,type:'timeline',tag:e.label+' · '+(e.era==='future'?'未来目标':e.kind)})),...D.concepts.map(c=>({...c,type:'graph',tag:c.module+' · 核心知识'}))]
      .map(item=>({...item,rank:item.title.toLowerCase().includes(term)?3:(item.label||'').includes(term)?2:(item.summary+' '+item.confusion+' '+(item.headline||'')).toLowerCase().includes(term)?1:0}))
      .filter(item=>item.rank>0).sort((a,b)=>b.rank-a.rank).slice(0,40);
    $('#search-results').innerHTML=results.length?results.map(item=>`<a class="search-result" href="#${item.type}/${item.id}"><span>${esc(item.tag)}</span><strong>${esc(item.title)}</strong><p>${esc((item.summary||'').slice(0,80))}${item.summary.length>80?'…':''}</p></a>`).join(''):empty('没有找到相关知识点','换一个年份、事件名称或较短的关键词试试。');
  }
  function openSearch() { if (!$('#search-dialog').open) $('#search-dialog').showModal(); search($('#search-input').value); $('#search-input').focus(); }
  $('#search-trigger').addEventListener('click',openSearch);
  $('#search-input').addEventListener('input',event=>search(event.target.value));
  $('#theme-toggle').addEventListener('click',actions.theme);
  $('#export-backup').addEventListener('click',exportBackup);
  document.addEventListener('keydown',event=> {
    const typing=event.target.matches('input,textarea,select,[contenteditable="true"]');
    if ((event.key==='/'&&!typing)||(event.key.toLowerCase()==='k'&&(event.ctrlKey||event.metaKey))) {event.preventDefault();openSearch();}
  });
  ['search-dialog','mobile-detail'].forEach(id=> { const dialog=$('#'+id); dialog.addEventListener('click',event=> { if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();} }); });
  window.addEventListener('hashchange',render);
  matchMedia('(max-width: 720px)').addEventListener('change',event=>{if(!event.matches&&$('#mobile-detail').open)$('#mobile-detail').close();});
  render();
  if(!storageWorks) toast('当前浏览器无法读取本地记录，新记录请导出备份。');
})();
