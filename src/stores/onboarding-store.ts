import { createStore } from '@xstate/store';

export const WIZARD_STEPS = ['Configure', 'Authenticate', 'Ship'] as const;
export type WizardStepIndex = 0 | 1 | 2;

export const onboardingStore = createStore({
  context: {
    step: 0 as number,
    completed: false,
  },
  on: {
    next: (context) => {
      if (context.step >= WIZARD_STEPS.length - 1) {
        return { ...context, completed: true };
      }
      return { ...context, step: context.step + 1 };
    },
    prev: (context) => ({
      ...context,
      completed: false,
      step: Math.max(0, context.step - 1),
    }),
    reset: () => ({
      step: 0,
      completed: false,
    }),
  },
});
