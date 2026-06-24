// @ts-check

import { scorer, task } from 'melusine';
import { OnboardingSession } from './onboarding-session.mjs';

export const catalog = {
  start: task(() => new OnboardingSession(), { as: 'session' }),

  collect: task(({ args, context }) => {
    context.session.collectEmail(args[0]);
  }, { requiredArgs: 1 }),

  verify: task(({ context }) => {
    context.session.verifyEmail();
  }),

  create: task(({ args, context }) => {
    context.session.createWorkspace(args[0]);
  }, { requiredArgs: 1 }),

  ready: scorer(({ context }) => ({
    pass: context.session.workspace === 'Analytical Engine' && context.session.verified === true,
    actual: { workspace: context.session.workspace, verified: context.session.verified },
    expected: { workspace: 'Analytical Engine', verified: true },
    message: 'workspace should be ready after verified onboarding',
  })),
};

export default catalog;
