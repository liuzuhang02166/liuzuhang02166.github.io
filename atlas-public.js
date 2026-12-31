(() => {
  'use strict';
  const plate = document.querySelector('.paper-plate');
  const project = plate.dataset.project;
  const fire = project === 'fire';
  const heat = project === 'heat';
  const migration = project === 'migration';
  const data = window.mapClasses;
  if (!data || (!fire && !window.researchAreas)) return;

  const get = id => document.getElementById(id);
  const find = selector => plate.querySelector(selector);
  const view = find('.atlas-view');
  const yearInput = get('atlas-year');
  const jump = get('atlas-jump');
  const play = get('atlas-play');
  const migrationCounts = migration ? JSON.parse(get('migration-data').textContent) : [];
  const scenarios = ['Small', 'Medium', 'Large'];
  const colors = Array.from(plate.querySelectorAll('.map-scale i'), node => node.style.background);
  const keys = Array.from(plate.querySelectorAll('.map-scale span'));
  const categories = keys.map(node => node.textContent);
  if (heat) colors.push('#929fa1');

  const shape = (name, props) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key,value] of Object.entries(props)) node.setAttribute(key, value);
    return node;
  };
  const svg = shape('svg', {viewBox:'0 0 1000 560', role:'img', tabindex:'0'});
  const viewport = shape('g', {});
  const land = shape('g', {transform:'scale(.05)', 'fill-rule':'evenodd'});
  const overlay = shape('g', {'pointer-events':'none'});
  const places = [];
  const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const addPlace = (node, name, id, index) => {
    node.dataset.place = places.length;
    node.classList.add('atlas-place');
    places.push({node, name, id, index, match:normalize(name + ' ' + id)});
  };

  if (fire) {
    land.classList.add('atlas-world');
    for (const d of data.land) land.append(shape('path', {d,fill:'#dfe5dc',stroke:'#fafbf6','stroke-width':13}));
    viewport.append(land);
    data.cities.forEach(([name,country,x,y],i) => {
      const dot = shape('circle', {cx:x,cy:y,r:3.85,stroke:'#704232','stroke-width':.45});
      addPlace(dot,name+', '+country,'',i);
      viewport.append(dot);
    });
    const labels = [['Pacific Ocean',125,354],['Atlantic Ocean',399,229],['Indian Ocean',718,423]];
    for (const [name,x,y] of labels) {
      const text = shape('text',{x,y,'text-anchor':'middle',class:'ocean-label'});
      text.textContent = name;
      overlay.append(text);
    }
  } else {
    const {areas,borders} = window.researchAreas;
    areas.forEach(([id,name,state,path],i) => {
      if (heat && !data.bins[id]) return;
      const node = shape('path',{d:path,'stroke-width':6,'stroke-linejoin':'round'});
      addPlace(node,name+', '+state,id,heat ? id : i);
      land.append(node);
    });
    viewport.append(land);
    const lines = shape('g',{transform:'scale(.05)',fill:'none',stroke:'#68877e','stroke-width':12});
    lines.classList.add('atlas-borders');
    for (const [region,d] of Object.entries(borders)) {
      if (heat && region !== 'lower') continue;
      lines.append(shape('path',{d}));
    }
    overlay.append(lines);
    if (migration) {
      for (const [label,x,y] of [['ALASKA',113,543],['HAWAII',230,534]]) {
        const text=shape('text',{x,y,'text-anchor':'middle',class:'inset-label'});
        text.textContent=label;
        overlay.append(text);
      }
    }
  }
  viewport.append(overlay);
  svg.append(viewport);
  view.append(svg);
  let year = 2023;
  let mean = heat;
  let scenario = 2;
  let timer = null;
  let hovered = null;
  let pinned = null;
  let outlined = null;
  let zoom = 1;
  let tx = 0;
  let ty = 0;
  const index = () => fire ? scenario : mean ? 19 : year-2005;
  const period = () => fire ? scenarios[scenario]+' fire' : mean ? '2005–2023 mean' : String(year);
  const signed = n => (n > 0 ? '+' : '') + n.toFixed(2).replace('-', '−');
  const location = get('atlas-location');
  const metric = get('atlas-value');
  const clear = get('atlas-clear');
  const tip = find('.atlas-tip');
  let focusBin = null;
  const keyButtons = keys.map((key,i)=>{
    const button=document.createElement('button');
    button.title='Highlight '+categories[i]+'. Click again to show all.';
    button.setAttribute('aria-pressed','false');
    const label=document.createElement('span');
    label.textContent=categories[i];
    button.append(key.querySelector('i'),label);
    key.replaceWith(button);
    button.addEventListener('click',()=>highlight(i===focusBin?null:i));
    return button;
  });
  function highlight(next) {
    focusBin=next;
    keyButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===focusBin)));
    for(const place of places)
      place.node.classList.toggle('dim',focusBin!==null && place.bin!==focusBin);
    countHighlighted();
  }
  function countHighlighted() {
    const label=get('atlas-highlight');
    if(focusBin===null) {
      label.textContent='Select a colour to highlight';
      return;
    }
    const count=places.filter(p=>p.bin===focusBin).length;
    label.textContent=count.toLocaleString('en-US')+(fire?' cities':' areas')+' · Select again to clear';
  }
  function details(place) {
    const bin = data.bins[place.index][index()];
    const category = categories[bin];
    let detail = category;
    if (heat) detail = bin === 5 ? 'Incomplete coverage' : category + ' days per incoming move';
    if (fire) detail = category + ' at levels 3–4';
    return period() + ' · ' + detail;
  }

  function updateReadout() {
    const place = pinned || hovered;
    if (outlined !== place) {
      overlay.querySelector('.selection')?.remove();
      if (place) {
        const outline = place.node.cloneNode(false);
        outline.removeAttribute('data-place');
        outline.setAttribute('class','selection');
        if (!fire) outline.setAttribute('transform','scale(.05)');
        overlay.append(outline);
      }
      outlined = place;
    }
    clear.hidden = !pinned;
    tip.hidden=!hovered;
    if(hovered){
      tip.firstElementChild.textContent=hovered.name;
      tip.lastElementChild.textContent=details(hovered);
    }
    if (pinned) {
      location.textContent = pinned.name;
      metric.textContent = details(pinned);
      return;
    }
    if (migration) {
      const record=migrationCounts[index()];
      location.textContent = year + ' · ' + record.total + ' areas with a shock';
      metric.textContent = record.inflow + ' inflow  /  ' + record.outflow + ' outflow';
    } else if (heat) {
      location.textContent = mean ? '2005–2023 · Mean of annual estimates' : year + ' · US mean per move';
      metric.textContent = mean ? data.coverage[19].toLocaleString('en-US') + ' areas with full coverage' :
        signed(data.national[index()]) + ' extreme heat days';
    } else {
      location.textContent = period() + ' · Median across 999 urban centres';
      metric.textContent = data.medians[scenario].toFixed(2) + '% at levels 3–4';
    }
  }

  function render() {
    const i = index();
    for (const place of places) {
      const bin = data.bins[place.index][i];
      if (place.bin === bin) continue;
      place.bin = bin;
      place.node.setAttribute('fill',colors[bin]);
      if(focusBin!==null)place.node.classList.toggle('dim',bin!==focusBin);
      if (!fire) place.node.setAttribute('stroke',colors[bin]);
    }
    countHighlighted();
    svg.setAttribute('aria-label',find('h2').textContent + ', ' + period() + '. Use Find to inspect a location.');
    const panel = get('map-panel-id');
    if (fire) {
      panel.textContent = scenario === 2 ? 'Figure 1a' : 'Scenario comparison';
      for (const btn of plate.querySelectorAll('[data-scenario]'))
        btn.setAttribute('aria-pressed',String(Number(btn.dataset.scenario) === scenario));
    } else {
      jump.value=year;
      yearInput.value=year;
      yearInput.style.setProperty('--played', (year-2005)/18*100+'%');
      if (migration) {
        panel.textContent = ({2005:'Figure 2c',2023:'Figure 2d'})[year] || 'Suppl. Fig. 3';
      } else {
        panel.textContent=mean ? 'Figure 2d' : 'Annual';
        for (const btn of plate.querySelectorAll('[data-period]'))
          btn.setAttribute('aria-pressed',String((btn.dataset.period === 'mean') === mean));
        find('.atlas-time').classList.toggle('show-mean',mean);
        yearInput.setAttribute('aria-valuetext',mean ? '19-year mean. Select a year to switch to annual data.' : String(year));
        jump.value=mean ? 'mean' : year;
      }
    }
    const caption = find('figcaption');
    caption.textContent = caption.dataset.guide + (!fire && !mean && year===2020 ? ' The 2020 ACS used experimental weights.' : '');
    updateReadout();
  }

  function pause() {
    if (timer === null) return;
    clearInterval(timer);
    timer=null;
    play.setAttribute('aria-pressed','false');
    play.setAttribute('aria-label','Play years');
    play.title='Play years';
  }
  function setYear(next, automatic=false) {
    if (!automatic) pause();
    mean=next==='mean';
    if (!mean) year=Number(next);
    render();
    if (migration) {
      const trend=get('trend-year');
      if (Number(trend.value)!==year) {
        trend.value=year;
        trend.dispatchEvent(new Event('input'));
      }
      const tiers=get('density-year');
      if (Number(tiers.value)!==year-2005) {
        tiers.value=year-2005;
        tiers.dispatchEvent(new Event('change'));
      }
    }
  }
  if (!fire) {
    if (heat) {
      jump.prepend(new Option('Mean','mean'));
      for(const button of plate.querySelectorAll('[data-period]'))
        button.addEventListener('click',()=>setYear(button.dataset.period==='mean' ? 'mean' : year));
    }
    if (migration) {
      get('trend-year').addEventListener('input', e => {
        if (year!==Number(e.target.value)) setYear(e.target.value);
      });
      get('density-year').addEventListener('change', e => {
        const selected = 2005+Number(e.target.value);
        if (selected!==year) setYear(selected);
      });
    }
    yearInput.addEventListener('input',()=>setYear(yearInput.value));
    yearInput.addEventListener('change',()=>setYear(yearInput.value));
    yearInput.addEventListener('pointerup',()=>{if(mean) setYear(yearInput.value);});
    jump.addEventListener('change',()=>setYear(jump.value));
    play.addEventListener('click',()=>{
      if(timer!==null){pause();return;}
      if(mean || year===2023) setYear(2005);
      play.setAttribute('aria-pressed','true');
      play.setAttribute('aria-label','Pause years');
      play.title='Pause years';
      timer=setInterval(()=>{
        setYear(year+1,true);
        if(year===2023)pause();
      },1050);
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    window.addEventListener('pagehide',pause);
  }
  for (const btn of plate.querySelectorAll('[data-scenario]')) {
    btn.addEventListener('click',()=>{scenario=Number(btn.dataset.scenario);render();});
  }

  function select(place) {
    hovered=null;
    pinned=place;
    updateReadout();
  }
  clear.addEventListener('click',()=>select(null));
  const placeAt = node => places[node?.dataset?.place] || null;
  function hoverAt(e){
    if (e.pointerType!=='mouse'||pinned||drag) return;
    const place=placeAt(e.target);
    if(hovered!==place){
      hovered=place;
      updateReadout();
    }
    if(!hovered)return;
    const r=view.getBoundingClientRect();
    const x=e.clientX-r.left;
    const y=e.clientY-r.top;
    const w=tip.offsetWidth;
    const h=tip.offsetHeight;
    tip.style.left=Math.max(0,Math.min(r.width-w,x+16+w>r.width?x-16-w:x+16))+'px';
    tip.style.top=Math.max(0,Math.min(r.height-h,y-14-h<0?y+14:y-14-h))+'px';
  }
  svg.addEventListener('pointerover',hoverAt);
  svg.addEventListener('pointerleave',()=>{hovered=null;updateReadout();});

  const zoomIn=find('[data-zoom="in"]');
  const zoomOut=find('[data-zoom="out"]');
  function transform(k,x,y) {
    zoom=Math.max(1,Math.min(48,k));
    tx=Math.min(0,Math.max(1000*(1-zoom),x));
    ty=Math.min(0,Math.max(560*(1-zoom),y));
    viewport.setAttribute('transform','translate('+tx+' '+ty+') scale('+zoom+')');
    view.classList.toggle('zoomed',zoom>1);
    zoomIn.disabled=zoom>=48;
    zoomOut.disabled=zoom<=1;
    if (fire) {
      for(const p of places) p.node.setAttribute('r',3.85/Math.pow(zoom,.79));
      if(outlined) overlay.querySelector('.selection').setAttribute('r',outlined.node.getAttribute('r'));
    }
  }
  function scaleBy(factor,x=500,y=280) {
    const next=Math.max(1,Math.min(48,zoom*factor));
    transform(next,x-(x-tx)*next/zoom,y-(y-ty)*next/zoom);
  }
  zoomIn.addEventListener('click',()=>scaleBy(1.8));
  zoomOut.addEventListener('click',()=>scaleBy(1/1.8));
  find('[data-zoom="reset"]').addEventListener('click',()=>{transform(1,0,0);select(null);highlight(null);});
  function coords(e) {
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }
  let drag=null;
  svg.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    if(hovered){hovered=null;updateReadout();}
    drag={x:tx,y:ty,start:coords(e),place:placeAt(e.target),moved:false};
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove',e=>{
    if(!drag){hoverAt(e);return;}
    if(!e.isPrimary)return;
    const point=coords(e),dx=point.x-drag.start.x,dy=point.y-drag.start.y;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    if(drag.moved && zoom>1) transform(zoom,drag.x+dx,drag.y+dy);
  });
  svg.addEventListener('pointerup',e=>{
    if(!drag||!e.isPrimary)return;
    if(!drag.moved)select(drag.place===pinned?null:drag.place);
    drag=null;
  });
  svg.addEventListener('lostpointercapture',()=>{drag=null;});
  svg.addEventListener('dblclick',e=>{
    const p=coords(e);
    scaleBy(2,p.x,p.y);
  });
  svg.addEventListener('keydown',e=>{
    if(e.key==='+'||e.key==='=')scaleBy(1.8);
    else if(e.key==='-')scaleBy(1/1.8);
    else if(e.key==='0')transform(1,0,0);
    else if(e.key==='Escape')select(null);
    else if(e.key.startsWith('Arrow')){
      const x={ArrowLeft:75,ArrowRight:-75}[e.key]||0;
      const y={ArrowUp:75,ArrowDown:-75}[e.key]||0;
      transform(zoom,tx+x,ty+y);
    }else return;
    e.preventDefault();
  });

  const search=find('.find-place');
  const query=get('atlas-query');
  const results=get('atlas-matches');
  const box=get('atlas-lookup-box');
  function hideSearch(){
    box.hidden=true;
    search.setAttribute('aria-expanded','false');
  }
  function focusPlace(place){
    hideSearch();
    select(place);
    const box=place.node.getBBox();
    const unit=fire?1:20;
    const k=fire ? 6 : Math.min(25,Math.max(2.5,220*unit/Math.max(box.width,box.height)));
    transform(k,500-(box.x+box.width/2)*k/unit,280-(box.y+box.height/2)*k/unit);
    search.focus({preventScroll:true});
  }
  function listPlaces() {
    const term=normalize(query.value.trim());
    results.replaceChildren();
    if(!term)return;
    const found=places.filter(p=>p.match.includes(term)).sort((a,b)=>a.match.indexOf(term)-b.match.indexOf(term));
    for(const p of found.slice(0,10)){
      const btn=document.createElement('button');
      btn.textContent=p.name+(p.id ? ' · '+p.id : '');
      btn.addEventListener('click',()=>focusPlace(p));
      results.append(btn);
    }
    if(!found.length)results.textContent='No matching locations';
  }
  search.addEventListener('click',()=>{
    if(!box.hidden){hideSearch();return;}
    box.hidden=false;
    search.setAttribute('aria-expanded','true');
    query.value='';
    listPlaces();
    query.focus({preventScroll:true});
  });
  query.addEventListener('input',listPlaces);
  query.addEventListener('keydown',e=>{
    if(e.key==='Enter')results.firstElementChild?.click();
    if(e.key==='ArrowDown')results.firstElementChild?.focus();
  });
  box.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();hideSearch();search.focus();}
  });
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.atlas-lookup'))hideSearch();});

  const dialog=document.querySelector('.atlas-dialog');
  const home=plate.parentElement;
  const expand=find('.map-expand');
  const close=find('.atlas-close');
  expand.addEventListener('click',e=>{
    e.preventDefault();
    home.style.height=plate.offsetHeight+'px';
    close.hidden=false;
    dialog.append(plate);
    dialog.showModal();
    close.focus({preventScroll:true});
  });
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    pause();
    home.append(plate);
    home.style.height='';
    close.hidden=true;
    expand.focus({preventScroll:true});
  });
  find('.full-figure').addEventListener('click',pause);
  transform(1,0,0);
  render();
  find('picture').hidden=true;
  for(const node of plate.querySelectorAll('.atlas-view,.atlas-controls,.atlas-readout,.atlas-time,#atlas-highlight'))
    node.hidden=false;
  plate.classList.add('interactive');
})();
