'use client';

import { useSyncExternalStore } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { onboardingStore, WIZARD_STEPS } from '@/stores/onboarding-store';

const subscribe = (listener: () => void) => {
  const subscription = onboardingStore.subscribe(listener);
  return () => subscription.unsubscribe();
};

const getSnapshot = () => onboardingStore.getSnapshot();

export function OnboardingWizard() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const { step, completed } = snapshot.context;
  const { messages } = useI18n();
  const t = messages.wizard;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {WIZARD_STEPS.map((name, index) => (
          <Badge
            key={name}
            variant={completed || index <= step ? 'default' : 'outline'}
            data-testid={`wizard-step-${index}`}
          >
            {index + 1}. {t[`step${name}`]}
          </Badge>
        ))}
      </div>
      <p className="text-sm text-muted-foreground" data-testid="wizard-status">
        {completed
          ? t.completed
          : format(t.current, { step: t[`step${WIZARD_STEPS[step] ?? 'Configure'}`] })}
      </p>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={step === 0 && !completed}
          onClick={() => onboardingStore.trigger.prev()}
        >
          {messages.common.back}
        </Button>
        {completed ? (
          <Button size="sm" variant="secondary" onClick={() => onboardingStore.trigger.reset()}>
            {t.restart}
          </Button>
        ) : (
          <Button size="sm" onClick={() => onboardingStore.trigger.next()}>
            {step === WIZARD_STEPS.length - 1 ? t.finish : t.next}
          </Button>
        )}
      </div>
    </div>
  );
}
