// Constant-load energy model. No DOM access or external dependencies.
const Backup = (() => {
  'use strict';

  function checkNumber(name, value, min, max, integer = false) {
    if (!Number.isFinite(value) || value < min || value > max ||
        (integer && !Number.isInteger(value))) {
      throw new RangeError(`${name} must be ${integer ? 'a whole number ' : ''}between ${min} and ${max}.`);
    }
  }

  // Voltage and amp-hours refer to the entire battery bank, not one cell.
  function estimate({ voltage, capacity, start, reserve, efficiency, overhead,
                      powerFactor, target, loads }) {
    checkNumber('Bank voltage', voltage, 1, 1000);
    checkNumber('Bank capacity', capacity, 0.1, 100000);
    checkNumber('Initial charge', start, 1, 100);
    checkNumber('Reserve', reserve, 0, 99);
    if (start <= reserve) throw new RangeError('Initial charge must be above the reserve.');
    checkNumber('Inverter efficiency', efficiency, 1, 100);
    checkNumber('Extra DC draw', overhead, 0, 10000);
    checkNumber('Load power factor', powerFactor, 0.01, 1);
    checkNumber('Target hours', target, 0.1, 720);
    if (!Array.isArray(loads)) throw new TypeError('Expected a list of appliances.');

    let watts = 0;
    for (const item of loads) {
      if (typeof item.enabled !== 'boolean') throw new TypeError('Set each appliance on or off.');
      checkNumber('Appliance watts', item.watts, 0.1, 100000);
      checkNumber('Quantity', item.quantity, 1, 999, true);
      if (item.enabled) watts += item.watts * item.quantity;
    }
    const nominalWh = voltage * capacity;
    const fraction = (start - reserve) / 100;
    const usableWh = nominalWh * fraction;
    // Only add draw that was not already included in the efficiency figure.
    const dcWatts = watts / (efficiency / 100) + overhead;
    const hours = dcWatts === 0 ? null : usableWh / dcWatts;
    const requiredAh = (dcWatts * target) / (voltage * fraction);
    const runningVA = watts / powerFactor;
    return { nominalWh, usableWh, watts, dcWatts, hours, requiredAh, runningVA };
  }

  function duration(hours) {
    if (hours === null) return 'No draw';
    if (!Number.isFinite(hours) || hours < 0) throw new RangeError('Invalid duration.');
    if (hours === 0) return '0 min';
    if (hours < 1 / 60) return '<1 min';
    const total = Math.round(hours * 60);
    const h = Math.floor(total / 60);
    const m = total % 60;
    return [h ? h.toLocaleString('en-US') + ' h' : '', m ? m + ' min' : ''].filter(Boolean).join(' ');
  }

  return { estimate, duration };
})();

if (typeof module !== 'undefined') module.exports = Backup;
