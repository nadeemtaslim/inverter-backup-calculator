(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const text = (id, value) => { byId(id).textContent = value; };
  const number = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const units = (n, unit) => number(n) + ' ' + unit;
  const inputs = ['voltage', 'capacity', 'start', 'reserve', 'efficiency', 'overhead', 'target', 'powerFactor'];
  const examples = [
    ['Ceiling fan', 65, 2, true], ['LED bulb', 9, 4, true],
    ['Wi-Fi router', 12, 1, true], ['Laptop', 60, 1, false]
  ];
  const rows = byId('rows');
  const picker = byId('picker');
  const slider = byId('scrub');
  let plan = null;

  function addRow(label, watts, quantity, enabled) {
    const row = byId('load-row').content.firstElementChild.cloneNode(true);
    const [toggle, name, power, count] = row.querySelectorAll('input');
    const remove = row.querySelector('button');
    toggle.checked = enabled;
    name.value = label;
    power.value = watts;
    count.value = quantity;
    function setLabels() {
      const title = name.value.trim() || 'Appliance';
      toggle.setAttribute('aria-label', title);
      name.setAttribute('aria-label', title + ' name');
      power.setAttribute('aria-label', title + ' watts each');
      count.setAttribute('aria-label', title + ' quantity');
      remove.setAttribute('aria-label', 'Remove ' + title);
    }
    setLabels();
    name.addEventListener('input', setLabels);
    remove.addEventListener('click', () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      update();
      (next ? next.querySelector('input') : byId('add')).focus();
    });
    rows.append(row);
  }

  function readPlan() {
    const settings = Object.fromEntries(inputs.map(id => [id, byId(id).valueAsNumber]));
    settings.loads = Array.from(rows.children, row => {
      const [toggle, name, power, count] = row.querySelectorAll('input');
      const enabled = toggle.checked;
      const watts = power.valueAsNumber;
      const quantity = count.valueAsNumber;
      row.querySelector('.subtotal').textContent = !enabled ? 'Off' :
        power.validity.valid && count.validity.valid ? units(watts * quantity, 'W') : '—';
      return { name: name.value.trim() || 'Appliance', watts, quantity, enabled };
    });
    return settings;
  }

  function showTime(hours) {
    const label = Backup.duration(hours);
    const runtime = byId('runtime');
    runtime.classList.toggle('long', hours === null || label.length > 13);
    runtime.replaceChildren();
    for (const part of label.split(/(min|h\b)/)) {
      if (part === 'h' || part === 'min') {
        const unit = document.createElement('small');
        unit.textContent = part;
        runtime.append(unit);
      } else runtime.append(part);
    }
  }

  function chartMessage(message) {
    const hidden = Boolean(message);
    for (const selector of ['#graph', '.axis', 'figcaption']) {
      document.querySelector(selector).hidden = hidden;
    }
    byId('chart-note').hidden = !hidden;
    text('chart-note', message);
  }

  function inspectChart() {
    if (!plan || plan.hours === null) return;
    const fraction = slider.valueAsNumber / 100;
    const charge = plan.start - fraction * (plan.start - plan.reserve);
    const current = Backup.duration(plan.hours * fraction) + ' · ' + number(charge) + '%';
    slider.setAttribute('aria-valuetext', current);
    byId('cursor').style.left = slider.value + '%';
    byId('cursor').firstElementChild.style.top = slider.value + '%';
    byId('cursor').hidden = false;
    text('charge-label', current);
  }

  function chartOverview() {
    if (!plan || plan.hours === null) return;
    byId('cursor').hidden = true;
    text('charge-label', number(plan.start) + '% → ' + number(plan.reserve) + '%');
  }
  slider.addEventListener('focus', inspectChart);
  slider.addEventListener('input', inspectChart);
  slider.addEventListener('blur', chartOverview);
  slider.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || event.buttons) return;
    const rect = slider.getBoundingClientRect();
    slider.value = (event.clientX - rect.left) / rect.width * 100;
    inspectChart();
  });
  slider.addEventListener('pointerleave', () => {
    if (!slider.matches(':focus-visible')) chartOverview();
  });

  function update() {
    const settings = readPlan();
    byId('empty').hidden = settings.loads.length > 0;
    const conflict = settings.start <= settings.reserve;
    byId('reserve').setCustomValidity(conflict ? 'Reserve must be less than initial charge.' : '');
    try {
      plan = { ...settings, ...Backup.estimate(settings) };
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      plan = null;
      byId('error').hidden = false;
      text('error', error.message);
      for (const id of ['runtime', 'watts', 'usable', 'required', 'va']) text(id, '—');
      for (const id of ['status', 'math']) text(id, '');
      chartMessage('Check the highlighted values to see your estimate.');
      byId('download').disabled = true;
      return;
    }
    byId('download').disabled = false;
    byId('error').hidden = true;
    const { hours, watts, usableWh, dcWatts, requiredAh, runningVA, target, overhead } = plan;
    showTime(hours);
    text('watts', units(watts, 'W'));
    text('usable', units(usableWh, 'Wh'));
    text('required', units(requiredAh, 'Ah'));
    text('va', units(runningVA, 'VA'));
    byId('status').classList.toggle('short', hours !== null && hours < target);
    if (hours === null) {
      chartMessage('Switch on an appliance or enter a DC draw to estimate runtime.');
      text('status', 'No active load');
      text('math', 'With zero draw, this model has no finite discharge time.');
      return;
    }
    chartMessage('');
    slider.value = 0;
    slider.setAttribute('aria-valuetext', 'Start · ' + number(plan.start) + '%');
    chartOverview();
    text('now', 'Now');
    text('middle', Backup.duration(hours / 2));
    text('end', Backup.duration(hours));
    const gap = hours - target;
    let verdict = Math.abs(gap) < 1e-9 ? 'Target met' :
      Backup.duration(Math.abs(gap)) + (gap > 0 ? ' above target' : ' short of target');
    if (!watts && overhead) verdict = 'DC only · ' + verdict;
    text('status', verdict);
    text('math', units(usableWh, 'Wh') + ' usable ÷ ' + units(dcWatts, 'W') +
      ' battery draw ≈ ' + Backup.duration(hours) + '.');
  }

  function restore() {
    for (const id of inputs) byId(id).value = byId(id).defaultValue;
    rows.replaceChildren();
    for (const item of examples) addRow(...item);
    update();
  }
  byId('reset').addEventListener('click', () => byId('reset-dialog').showModal());
  byId('cancel').addEventListener('click', () => byId('reset-dialog').close());
  byId('restore').addEventListener('click', () => {
    byId('reset-dialog').close();
    restore();
  });

  for (const [label, watts] of [...examples, ['Television', 90], ['Desk lamp', 7]]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      byId('item-name').value = label;
      byId('item-name').setCustomValidity('');
      byId('item-watts').value = watts;
      byId('item-watts').focus();
    });
    byId('presets').append(button);
  }
  byId('add').addEventListener('click', () => {
    byId('new-item').reset();
    byId('item-name').setCustomValidity('');
    picker.showModal();
  });
  byId('dismiss').addEventListener('click', () => picker.close());
  byId('item-name').addEventListener('input', event => {
    event.target.setCustomValidity(event.target.value.trim() ? '' : 'Enter an appliance name.');
  });
  byId('new-item').addEventListener('submit', event => {
    event.preventDefault();
    addRow(byId('item-name').value.trim(), byId('item-watts').valueAsNumber,
           byId('item-qty').valueAsNumber, true);
    picker.close();
    update();
    rows.lastElementChild.querySelector('.each').focus();
  });

  function summary(p) {
    return [
      'Backup Planner', '',
      'Estimated runtime   ' + Backup.duration(p.hours),
      'AC load             ' + units(p.watts, 'W'),
      'Apparent load       ' + units(p.runningVA, 'VA') + ' at PF ' + p.powerFactor,
      'Battery draw        ' + units(p.dcWatts, 'W'),
      'Usable energy       ' + units(p.usableWh, 'Wh'),
      'Capacity for ' + p.target + ' h    ' + units(p.requiredAh, 'Ah') + ' total',
      '', 'Battery and inverter',
      p.voltage + ' V · ' + p.capacity + ' Ah · ' + p.start + '% start · ' + p.reserve + '% reserve',
      p.efficiency + '% efficiency · ' + p.overhead + ' W additional DC draw',
      '', 'Appliances',
      ...p.loads.map(load => (load.enabled ? '[on]  ' : '[off] ') + load.name +
        ' · ' + load.quantity + ' × ' + load.watts + ' W'),
      '', 'Steady-load estimate. Excludes startup surges, battery aging and rate effects.'
    ].join('\n');
  }
  byId('download').addEventListener('click', () => {
    if (!plan) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([summary(plan)], { type: 'text/plain;charset=utf-8' }));
    link.download = 'battery-plan.txt';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  document.querySelector('main').addEventListener('input', event => {
    if (event.target !== slider) update();
  });
  restore();
})();
