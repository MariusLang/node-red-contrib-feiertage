const assert = require('assert').strict;
const { EventEmitter } = require('events');
// The project's ESLint resolver predates the built-in Node test runner.
// eslint-disable-next-line import/no-unresolved
const { test } = require('node:test');
const register = require('../feiertage');

// Exercise the registered input handler with the real holiday calculations.
function createNode(t) {
  const node = new EventEmitter();
  const messages = [];
  node.send = (message) => messages.push(message);
  t.after(() => node.emit('close'));
  const config = {};
  for (let i = 1; i <= 10; i += 1) {
    config[`ownHoliday${i}Day`] = i;
    config[`ownHoliday${i}Month`] = i;
  }
  register({
    nodes: {
      createNode() {},
      registerType(type, init) {
        assert.equal(type, 'feiertage');
        init.call(node, config);
      },
    },
  });
  return () => {
    node.emit('input', { payload: 'isChristmasTime' });
    return messages.splice(0);
  };
}

// Date-times without a timezone describe the Node-RED host's local clock.
[
  ['2026-11-28T23:59:59.999', false],
  ['2026-11-29T00:00:00', true], // First Sunday of Advent
  ['2026-12-31T23:59:59.999', true],
  ['2027-01-01T00:00:00', true],
  ['2027-01-01T12:00:00', true],
  ['2027-01-06T23:59:59.999', true],
  ['2027-01-07T00:00:00', false],
].forEach(([time, expected]) => {
  test(`isChristmasTime at ${time}`, (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse(time) });
    const query = createNode(t);
    assert.deepEqual(query(), [{ payload: expected }]);
  });
});

test('uses the new year even before the next minute refresh', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-31T23:59:55') });
  const query = createNode(t);
  t.mock.timers.tick(10000);
  assert.deepEqual(query(), [{ payload: true }]);
});
