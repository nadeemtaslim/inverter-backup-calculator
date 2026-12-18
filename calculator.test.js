const test = require('node:test');
const assert = require('node:assert/strict');
const { estimate, duration } = require('./calculator.js');

const bank = {
  voltage: 12, capacity: 150, start: 100, reserve: 50,
  efficiency: 90, overhead: 0, powerFactor: 0.8, target: 4,
  loads: [
    { enabled: true, watts: 65, quantity: 2 },
    { enabled: true, watts: 9, quantity: 4 },
    { enabled: true, watts: 12, quantity: 1 },
    { enabled: false, watts: 60, quantity: 1 }
  ]
};
const run = changes => estimate({ ...bank, ...changes });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' ≠ ' + expected);

test('default example counts quantities and ignores switched-off devices', () => {
  const r = run();
  assert.equal(r.nominalWh, 1800);
  assert.equal(r.usableWh, 900);
  assert.equal(r.watts, 178);
  near(r.dcWatts, 178 / 0.9);
  near(r.hours, 810 / 178);
  near(r.runningVA, 222.5);
  near(r.requiredAh, 131.85185185185185);
  assert.equal(duration(r.hours), '4 h 33 min');
});

test('accounts for a partial charge and a reserve independently', () => {
  near(run({ start: 75 }).hours, run().hours / 2);
  near(run({ start: 75, reserve: 25 }).hours, run().hours);
  near(run({ reserve: 0 }).hours, run().hours * 2);
});

test('capacity, voltage and inverter efficiency scale runtime linearly', () => {
  near(run({ capacity: 300 }).hours, run().hours * 2);
  near(run({ voltage: 24 }).hours, run().hours * 2);
  near(run({ efficiency: 45 }).hours, run().hours / 2);
});

test('DC overhead applies after the AC to DC conversion', () => {
  const r = run({ overhead: 10, loads: [{ watts: 81, quantity: 1, enabled: true }] });
  near(r.dcWatts, 100);
  near(r.hours, 9);
});

test('the reverse calculation reproduces the target runtime', () => {
  for (const target of [0.5, 2, 5.5, 24]) {
    const settings = { target, start: 82, reserve: 23, overhead: 5, efficiency: 83, voltage: 25.6 };
    const { requiredAh } = run(settings);
    near(run({ ...settings, capacity: requiredAh }).hours, target);
  }
});

test('power factor changes VA only', () => {
  const r = run({ powerFactor: 0.5 });
  near(r.hours, run().hours);
  near(r.runningVA, 356);
});

test('zero draw has no finite runtime, DC-only draw does', () => {
  assert.equal(run({ loads: [] }).hours, null);
  assert.equal(run({ loads: bank.loads.map(x => ({ ...x, enabled: false })) }).requiredAh, 0);
  near(run({ loads: [], overhead: 10 }).hours, 90);
});

test('duration handles rounding, zero and very short periods', () => {
  assert.equal(duration(1.999), '2 h');
  assert.equal(duration(0.5), '30 min');
  assert.equal(duration(0.005), '<1 min');
  assert.equal(duration(0), '0 min');
  assert.equal(duration(null), 'No draw');
  assert.throws(() => duration(Infinity), RangeError);
});

test('rejects invalid bank and planning inputs', () => {
  for (const change of [
    { voltage: 0 }, { capacity: NaN }, { voltage: '12' }, { capacity: -10 },
    { start: 101 }, { start: 50 }, { start: 40 }, { reserve: -1 },
    { efficiency: 0 }, { efficiency: 100.1 }, { overhead: -1 },
    { powerFactor: 0 }, { powerFactor: 1.01 }, { target: Infinity }, { target: 0 }
  ]) assert.throws(() => run(change), RangeError);
});

test('rejects malformed appliance data', () => {
  assert.throws(() => run({ loads: null }), TypeError);
  for (const field of [{ watts: NaN }, { quantity: 1.5 }, { quantity: 0 }, { watts: -1 }]) {
    assert.throws(() => run({ loads: [{ ...bank.loads[0], ...field }] }), RangeError);
  }
  assert.throws(() => run({ loads: [{ watts: 9, quantity: 1 }] }), TypeError);
});
