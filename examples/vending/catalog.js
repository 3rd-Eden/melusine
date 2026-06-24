// @ts-check

import { scorer, task } from 'melusine';
import { VendingMachine } from './vending-machine.mjs';

export const catalog = {
  start: task(() => new VendingMachine(), { as: 'machine' }),

  insert: task(({ args, context }) => {
    context.machine.insert(args[0]);
  }, { requiredArgs: 1 }),

  enough: scorer(({ context }) => context.machine.credit >= 125),

  dispense: task(({ args, context }) => {
    context.machine.dispense(args[0]);
  }, { requiredArgs: 1 }),

  gotCola: scorer(({ context }) => ({
    pass: context.machine.lastDispensed === 'cola',
    actual: context.machine.lastDispensed,
    expected: 'cola',
    message: 'machine should dispense cola',
  })),

  fail: scorer(() => ({
    pass: false,
    message: 'expected enough credit for cola',
  })),
};

export default catalog;
