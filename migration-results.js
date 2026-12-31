(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const data = JSON.parse(el('migration-data').textContent);
  const chart = el('annual-chart');
  const slider = el('trend-year');
  let direction = 0;
  let xStart, xEnd, selectedMarks;
  const series = ['inflow', 'outflow'];
  const x = i => xStart + i / (data.length - 1) * (xEnd - xStart);
  const y = n => 224 - n * .97;

  function drawTrend() {
    const width = Math.max(240, Math.round(chart.clientWidth));
    xStart = 33;
    xEnd = width - 25;
    chart.setAttribute('viewBox', '0 0 ' + width + ' 259');
    const marks = [];
    for (let v = 0; v <= 200; v += 50) {
      marks.push('<path class="gridline" d="M' + xStart + ' ' + y(v) + 'H' + xEnd + '"/>',
        '<text x="0" y="' + (y(v)+4) + '">' + v + '</text>');
    }
    data.forEach((r, i) => {
      marks.push('<path class="tick" d="M' + x(i) + ' 224v6"/>');
      if ([0, 7, 12, 18].includes(i))
        marks.push('<text x="' + x(i) + '" y="250" text-anchor="middle">' + r.year + '</text>');
    });
    for (const key of series) {
      const path = data.map((r,i) => (i ? 'L' : 'M') + x(i) + ' ' + y(r[key])).join(' ');
      marks.push('<g class="' + key + '"><path class="series-path" d="' + path + '"/>');
      data.forEach((r,i) => marks.push('<circle cx="' + x(i) + '" cy="' + y(r[key]) + '" r="3"/>'));
      marks.push('</g>');
    }
    chart.innerHTML = marks.join('') + '<g class="focus-marks"></g>';
    selectedMarks = chart.lastElementChild;
    showYear();
  }
  function showYear() {
    const i = Number(slider.value) - data[0].year;
    const r = data[i];
    el('year-display').value = r.year;
    el('read-in').textContent = r.inflow;
    el('read-out').textContent = r.outflow;
    el('read-share').textContent = r.share.toFixed(2) + '%';
    selectedMarks.innerHTML = '<path class="cursor" d="M' + x(i) + ' 13V224"/>' +
      series.map(key => '<g class="' + key + '"><circle cx="' + x(i) + '" cy="' + y(r[key]) + '" r="5.8"/></g>').join('');
  }
  function selectPlotYear(event) {
    const rect = chart.getBoundingClientRect();
    const i = Math.round((event.clientX - rect.left - xStart) / (xEnd-xStart) * (data.length-1));
    const next = data[Math.max(0,Math.min(data.length-1,i))].year;
    if (Number(slider.value) === next) return;
    slider.value = next;
    slider.dispatchEvent(new Event('input'));
  }
  slider.addEventListener('input',showYear);
  chart.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') selectPlotYear(e); });
  chart.addEventListener('click',selectPlotYear);
  drawTrend();
  new ResizeObserver(drawTrend).observe(chart);

  function showTiers() {
    const r = data[Number(el('density-year').value)];
    const baseline = data[0].tiers[direction];
    const selected = r.tiers[direction];
    el('end-key').textContent = '● ' + r.year;
    el('tiers').innerHTML = selected.map((v,i) => {
      const prev = baseline[i], a = prev/60*100, b = v/60*100;
      return '<div class="tier"><b>Tier ' + (i+1) + '</b><div class="tier-track" aria-hidden="true">' +
        '<i class="bridge" style="left:' + Math.min(a,b) + '%;width:' + Math.abs(a-b) + '%"></i>' +
        '<i class="start-dot" style="left:' + a + '%"></i><i class="end-dot" style="left:' + b + '%"></i></div>' +
        '<span class="pair"><span>' + prev.toFixed(2) + '%</span> / <strong>' + v.toFixed(2) + '%</strong></span></div>';
    }).join('');
  }
  const toggles = document.querySelectorAll('[data-dir]');
  for (const button of toggles) button.addEventListener('click', () => {
    direction = Number(button.dataset.dir);
    for (const other of toggles) other.setAttribute('aria-pressed',String(other===button));
    showTiers();
  });
  el('density-year').addEventListener('change',showTiers);
  showTiers();
})();
