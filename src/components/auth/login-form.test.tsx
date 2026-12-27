import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockSignInEmail = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    signIn: {
      email: (...args: unknown[]) => mockSignInEmail(...args),
      social: vi.fn(),
    },
  },
}));

import { LoginForm } from '@/components/auth/login-form';

describe('LoginForm', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockRefresh.mockReset();
    mockSignInEmail.mockReset();
  });

  it('validates email and password before calling Better Auth', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(mockSignInEmail).not.toHaveBeenCalled();
  });

  it('signs in and navigates to callbackUrl on success', async () => {
    mockSignInEmail.mockResolvedValueOnce({ data: { user: { id: '1' } }, error: null });
    const user = userEvent.setup();
    render(<LoginForm callbackUrl="/settings" />);

    await user.type(screen.getByLabelText(/email/i), 'demo@example.com');
    await user.type(screen.getByLabelText(/password/i), 'DemoPassword123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(mockSignInEmail).toHaveBeenCalledWith({
      email: 'demo@example.com',
      password: 'DemoPassword123!',
      callbackURL: '/settings',
    });
    expect(mockPush).toHaveBeenCalledWith('/settings');
  });

  it('asks for the second factor instead of navigating', async () => {
    mockSignInEmail.mockResolvedValueOnce({ data: { twoFactorRedirect: true }, error: null });
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), 'demo@example.com');
    await user.type(screen.getByLabelText(/password/i), 'DemoPassword123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByLabelText('Verification code')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('never redirects to another site', async () => {
    mockSignInEmail.mockResolvedValueOnce({ data: { user: { id: '1' } }, error: null });
    const user = userEvent.setup();
    render(<LoginForm callbackUrl="//evil.example" />);

    await user.type(screen.getByLabelText(/email/i), 'demo@example.com');
    await user.type(screen.getByLabelText(/password/i), 'DemoPassword123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(mockPush).toHaveBeenCalledWith('/dashboard');
  });
});
