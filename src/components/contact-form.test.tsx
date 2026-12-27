import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const submitContact = vi.fn();

vi.mock('@/app/actions/contact', () => ({
  submitContactAction: (...args: unknown[]) => submitContact(...args),
}));

// The proof-of-work needs a browser and a server: covered by the E2E tests.
vi.mock('@/components/captcha', async () => {
  const { useImperativeHandle } = await import('react');
  return {
    Captcha: ({ ref }: { ref: React.Ref<unknown> }) => {
      useImperativeHandle(ref, () => ({ solve: async () => 'solved' }));
      return null;
    },
  };
});

import { ContactForm } from '@/components/contact-form';

describe('ContactForm', () => {
  beforeEach(() => {
    submitContact.mockReset().mockResolvedValue({ ok: true, data: {} });
  });

  it('shows validation errors for invalid input', async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.click(screen.getByRole('button', { name: /submit/i }));

    expect(await screen.findByText(/at least 2 characters/i)).toBeInTheDocument();
    expect(await screen.findByText(/enter a valid email/i)).toBeInTheDocument();
  });

  it('submits successfully with valid input', async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.type(screen.getByLabelText(/name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: /submit/i }));

    expect(await screen.findByTestId('form-success')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/name/i)).toHaveValue(''));
    expect(screen.getByLabelText(/email/i)).toHaveValue('');
    expect(submitContact).toHaveBeenCalledWith({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      captcha: 'solved',
    });
  });

  it('shows the error returned by the server', async () => {
    submitContact.mockResolvedValue({ ok: false, error: 'Too many attempts.' });
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.type(screen.getByLabelText(/name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: /submit/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts.');
  });

  it('clears the fields again on a second valid submit', async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    for (const name of ['Ada Lovelace', 'Grace Hopper']) {
      await user.type(screen.getByLabelText(/name/i), name);
      await user.type(screen.getByLabelText(/email/i), 'dev@example.com');
      await user.click(screen.getByRole('button', { name: /submit/i }));

      expect(await screen.findByTestId('form-success')).toBeInTheDocument();
      await waitFor(() => expect(screen.getByLabelText(/name/i)).toHaveValue(''));
      expect(screen.getByLabelText(/email/i)).toHaveValue('');
    }
  });
});
