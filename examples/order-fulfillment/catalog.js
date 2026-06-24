// @ts-check

import { scorer, task } from 'melusine';
import { OrderWorkflow } from './order-workflow.mjs';

const expectedExpressEvents = 'reserved,paid,express';
const expectedStandardEvents = 'reserved,paid,standard';

export const catalog = {
  start: task(({ args }) => new OrderWorkflow(args[0]), { as: 'order', requiredArgs: 1 }),

  stock: scorer(({ context }) => context.order.hasStock()),

  reserve: task(({ args, context }) => {
    context.order.reserve(args[0]);
  }, { requiredArgs: 1 }),

  outOfStock: scorer(() => ({
    pass: false,
    message: 'expected stock for SKU-42',
  })),

  payment: scorer(({ context }) => context.order.isPaymentApproved()),

  capture: task(({ context }) => {
    context.order.capturePayment();
  }),

  paymentDeclined: scorer(() => ({
    pass: false,
    message: 'expected approved payment',
  })),

  expedite: scorer(({ context }) => context.order.needsExpedite()),

  express: task(({ context }) => {
    context.order.scheduleExpress();
  }),

  expressReady: scorer(({ context }) => ({
    pass: context.order.fulfillment === 'express' && context.order.events.join(',') === expectedExpressEvents,
    actual: { fulfillment: context.order.fulfillment, events: context.order.events.join(',') },
    expected: { fulfillment: 'express', events: expectedExpressEvents },
    message: 'express fulfillment should be ready',
  })),

  standard: task(({ context }) => {
    context.order.scheduleStandard();
  }),

  standardReady: scorer(({ context }) => ({
    pass: context.order.fulfillment === 'standard' && context.order.events.join(',') === expectedStandardEvents,
    actual: { fulfillment: context.order.fulfillment, events: context.order.events.join(',') },
    expected: { fulfillment: 'standard', events: expectedStandardEvents },
    message: 'standard fulfillment should be ready',
  })),
};

export default catalog;
