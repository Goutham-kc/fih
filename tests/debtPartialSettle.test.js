import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseNaturalLanguage } from '../lib/naturalParser.js';
import { parseCommand } from '../lib/commandParser.js';

describe('Debt Partial Settle & Parsing', () => {
  it('parses WhatsApp/natural payment and settlement phrases with amount', () => {
    const hananPaid = parseNaturalLanguage('Hanan paid 107');
    assert.equal(hananPaid.type, 'debt');
    assert.equal(hananPaid.action, 'settle');
    assert.equal(hananPaid.person, 'Hanan');
    assert.equal(hananPaid.amount, 107);

    const hananPaidMe = parseNaturalLanguage('Hanan paid me 107');
    assert.equal(hananPaidMe.action, 'settle');
    assert.equal(hananPaidMe.person, 'Hanan');
    assert.equal(hananPaidMe.amount, 107);

    const settleHanan = parseNaturalLanguage('settle Hanan 107');
    assert.equal(settleHanan.action, 'settle');
    assert.equal(settleHanan.person, 'Hanan');
    assert.equal(settleHanan.amount, 107);

    const clearWith = parseNaturalLanguage('clear 107 with Hanan');
    assert.equal(clearWith.action, 'settle');
    assert.equal(clearWith.person, 'Hanan');
    assert.equal(clearWith.amount, 107);

    const iPaidHanan = parseNaturalLanguage('I paid Hanan 107');
    assert.equal(iPaidHanan.action, 'settle');
    assert.equal(iPaidHanan.person, 'Hanan');
    assert.equal(iPaidHanan.amount, 107);
  });

  it('parses command settle with either person first or amount first', () => {
    const cmd1 = parseCommand('>debt settle Hanan 107');
    assert.deepEqual(cmd1, { type: 'debt', action: 'settle', person: 'Hanan', amount: 107 });

    const cmd2 = parseCommand('>debt settle 107 Hanan');
    assert.deepEqual(cmd2, { type: 'debt', action: 'settle', person: 'Hanan', amount: 107 });
  });

  it('preserves creation of new debts without misclassifying as settle', () => {
    const owe1 = parseNaturalLanguage('I owe Hanan 1500');
    assert.equal(owe1.action, 'owe');
    assert.equal(owe1.person, 'Hanan');
    assert.equal(owe1.amount, 1500);

    const owed1 = parseNaturalLanguage('Hanan owes me 1500');
    assert.equal(owed1.action, 'owed');
    assert.equal(owed1.person, 'Hanan');
    assert.equal(owed1.amount, 1500);
  });
});
