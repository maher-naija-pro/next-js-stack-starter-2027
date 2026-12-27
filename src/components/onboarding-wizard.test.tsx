import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { OnboardingWizard } from '@/components/onboarding-wizard';
import { onboardingStore } from '@/stores/onboarding-store';

describe('OnboardingWizard', () => {
  beforeEach(() => {
    onboardingStore.trigger.reset();
  });

  it('steps through the flow and completes via @xstate/store', async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);

    expect(screen.getByTestId('wizard-status')).toHaveTextContent('Current step: Configure');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('wizard-status')).toHaveTextContent('Current step: Authenticate');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('wizard-status')).toHaveTextContent('Current step: Ship');

    await user.click(screen.getByRole('button', { name: 'Finish' }));
    expect(screen.getByTestId('wizard-status')).toHaveTextContent('All steps completed');

    await user.click(screen.getByRole('button', { name: 'Restart' }));
    expect(screen.getByTestId('wizard-status')).toHaveTextContent('Current step: Configure');
  });
});
