import React, { useState } from 'react';
import { AuthRequestError, loginWithPassword, signupWithPassword } from '../../auth/api';
import { Button, Input, MonoBoardMark } from '../ui/primitives';

type AuthMode = 'signin' | 'signup';

export const AuthScreen: React.FC<{ onAuthenticated: () => void }> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === 'signup';

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (isSignup && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) await signupWithPassword(email, password);
      else await loginWithPassword(email, password);
      onAuthenticated();
    } catch (err) {
      setError(
        err instanceof AuthRequestError
          ? err.message
          : isSignup
            ? 'Unable to create an account.'
            : 'Unable to sign in.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-bg px-6 text-text-primary">
      <div className="w-full max-w-[360px] rounded-xl border border-border bg-surface p-6 shadow-card">
        <div className="mb-5 flex flex-col items-center text-center">
          <MonoBoardMark />
          <p className="mt-3 text-[13px] text-text-secondary">
            {isSignup ? 'Create an account with an invited email.' : 'Sign in to your workspace.'}
          </p>
        </div>

        <div className="mb-4 flex rounded-md border border-border bg-surface-hover p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`h-7 flex-1 rounded-sm text-[12px] font-medium transition-colors duration-micro ${
              mode === 'signin' ? 'bg-surface text-text-primary shadow-control' : 'text-text-secondary'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`h-7 flex-1 rounded-sm text-[12px] font-medium transition-colors duration-micro ${
              mode === 'signup' ? 'bg-surface text-text-primary shadow-control' : 'text-text-secondary'
            }`}
          >
            Create account
          </button>
        </div>

        <form className="space-y-3" onSubmit={(e) => void onSubmit(e)}>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-medium text-text-secondary">Email</span>
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-medium text-text-secondary">Password</span>
            <Input
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={isSignup ? 8 : 1}
            />
          </label>
          {isSignup && (
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-medium text-text-secondary">Confirm password</span>
              <Input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
              />
            </label>
          )}

          {error && <p className="text-[12px] text-danger">{error}</p>}

          <Button variant="primary" type="submit" disabled={submitting} className="w-full">
            {submitting ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
          </Button>
        </form>
      </div>
    </div>
  );
};
