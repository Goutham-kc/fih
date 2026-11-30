import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { inferExpenseCategory, extractExpenseTag } from '../lib/expenseCategorizer.js';
import { parseCommand } from '../lib/commandParser.js';
import { parseNaturalLanguage } from '../lib/naturalParser.js';

describe('Expense Tracker & Categorizer Tests', () => {
  it('correctly auto-infers categories from descriptions', () => {
    assert.equal(inferExpenseCategory('Lunch at canteen'), 'Food & Dining');
    assert.equal(inferExpenseCategory('Bought groceries from blinkit'), 'Groceries');
    assert.equal(inferExpenseCategory('Uber cab to office'), 'Transportation');
    assert.equal(inferExpenseCategory('Electricity bill payment'), 'Utilities & Bills');
    assert.equal(inferExpenseCategory('New sneakers from nike'), 'Shopping');
    assert.equal(inferExpenseCategory('Movie tickets at PVR'), 'Entertainment');
    assert.equal(inferExpenseCategory('Gym monthly subscription'), 'Health & Fitness');
    assert.equal(inferExpenseCategory('Hotel stay in Goa'), 'Travel');
    assert.equal(inferExpenseCategory('Haircut at salon'), 'Personal');
    assert.equal(inferExpenseCategory('Random miscellaneous gadget'), 'Shopping');
  });

  it('parses >expense commands correctly', () => {
    const cmd1 = parseCommand('>expense 250 lunch with friends');
    assert.equal(cmd1.type, 'expense');
    assert.equal(cmd1.amount, 250);
    assert.equal(cmd1.description, 'lunch with friends');

    const cmd2 = parseCommand('>expense add 1200 groceries');
    assert.equal(cmd2.type, 'expense');
    assert.equal(cmd2.amount, 1200);
    assert.equal(cmd2.description, 'groceries');

    const cmd3 = parseCommand('>list expense');
    assert.equal(cmd3.type, 'list');
    assert.equal(cmd3.module, 'expense');

    const cmd4 = parseCommand('>expense list');
    assert.equal(cmd4.type, 'list');
    assert.equal(cmd4.module, 'expense');
  });

  it('parses natural language expense additions', () => {
    const p1 = parseNaturalLanguage('Spent 250 on lunch');
    assert.equal(p1.type, 'expense');
    assert.equal(p1.amount, 250);
    assert.equal(p1.description, 'lunch');
    assert.equal(p1.category, 'Food & Dining');

    const p2 = parseNaturalLanguage('Spent 1200 on groceries');
    assert.equal(p2.type, 'expense');
    assert.equal(p2.amount, 1200);
    assert.equal(p2.description, 'groceries');
    assert.equal(p2.category, 'Groceries');

    const p3 = parseNaturalLanguage('Bought shoes for 2499');
    assert.equal(p3.type, 'expense');
    assert.equal(p3.amount, 2499);
    assert.equal(p3.description, 'shoes');
    assert.equal(p3.category, 'Shopping');

    const p4 = parseNaturalLanguage('Paid 1500 for electricity bill');
    assert.equal(p4.type, 'expense');
    assert.equal(p4.amount, 1500);
    assert.equal(p4.description, 'electricity bill');
    assert.equal(p4.category, 'Utilities & Bills');
  });

  it('parses expense queries', () => {
    const q1 = parseNaturalLanguage('my expenses');
    assert.equal(q1.type, 'list');
    assert.equal(q1.module, 'expense');

    const q2 = parseNaturalLanguage('show expenses');
    assert.equal(q2.type, 'list');
    assert.equal(q2.module, 'expense');
  });

  it('does not confuse person debts with expenses', () => {
    const d1 = parseNaturalLanguage('I owe Hanan 1500');
    assert.equal(d1.type, 'debt');
    assert.equal(d1.action, 'owe');
    assert.equal(d1.person, 'Hanan');

    const d2 = parseNaturalLanguage('Hanan paid 107');
    assert.equal(d2.type, 'debt');
    assert.equal(d2.action, 'settle');
    assert.equal(d2.person, 'Hanan');
  });

  it('correctly extracts tags and trip groupings', () => {
    assert.equal(extractExpenseTag('Spent 1500 for hotel on trip'), 'trip');
    assert.equal(extractExpenseTag('Spent 450 on snacks #goa-trip'), 'goa-trip');
    assert.equal(extractExpenseTag('Coffee with client tag:office'), 'office');
    assert.equal(extractExpenseTag('Train tickets [vacation]'), 'vacation');
    assert.equal(extractExpenseTag('Regular lunch at office'), '');

    const cmd = parseCommand('>expense 450 lunch with team #work');
    assert.equal(cmd.type, 'expense');
    assert.equal(cmd.amount, 450);
    assert.equal(cmd.tag, 'work');

    const nat = parseNaturalLanguage('Spent 1200 on fuel for trip');
    assert.equal(nat.type, 'expense');
    assert.equal(nat.amount, 1200);
    assert.equal(nat.tag, 'trip');
  });
});
