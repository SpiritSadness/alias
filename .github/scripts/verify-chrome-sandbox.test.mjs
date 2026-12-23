import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyRows } from './verify-chrome-sandbox.mjs';

const rows = [['Layer 1 Sandbox', 'Namespace'], ['PID namespaces', 'Yes'], ['Seccomp-BPF sandbox', 'Yes']];
test('accepts the three distinct Chrome properties independently of DOM row order', () => {
  verifyRows([['Network namespaces', 'Yes'], ...rows.toReversed()]);
});
for (const [index, [label, value]] of rows.entries()) {
  test('fails closed for missing, disabled or contradictory ' + label, () => {
    const other = rows.filter(r => r[0] !== label);
    const bad = [label, index === 0 ? 'None' : 'No'];
    for (const invalid of [other, [...other, bad], [...rows, bad], [...rows, [label, value]],
      [...other, [label + ' supports TSYNC', value]]]) {
      assert.throws(() => verifyRows(invalid), { name: 'AssertionError' });
    }
  });
}
