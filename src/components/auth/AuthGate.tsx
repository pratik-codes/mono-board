import React, { useCallback, useEffect, useState } from 'react';
import { fetchCurrentUser, type AuthUser } from '../../auth/api';
import { AUTH_PATH, consumeReturnPath, navigate, rememberReturnPath } from '../../routing/paths';
import { Button, MonoBoardMark } from '../ui/primitives';
import { AuthScreen } from './AuthScreen';

export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkSession = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void fetchCurrentUser()
      .then((next) => {
        if (!cancelled) setUser(next);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to reach the workspace server.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => checkSession(), [checkSession]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      rememberReturnPath();
      navigate(AUTH_PATH, true);
      return;
    }
    if (window.location.pathname === AUTH_PATH || window.location.pathname === '/') {
      navigate(consumeReturnPath(), true);
    }
  }, [loading, user]);

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-bg text-text-primary">
        <div className="flex flex-col items-center gap-3">
          <MonoBoardMark />
          <div className="text-[12px] text-text-tertiary">Checking your session…</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-bg px-6 text-text-primary">
        <div className="max-w-sm text-center">
          <MonoBoardMark />
          <p className="mt-4 text-[14px] font-medium">Could not open the workspace</p>
          <p className="mt-1 text-[12.5px] text-text-secondary">{error}</p>
          <Button variant="primary" className="mt-4" onClick={() => checkSession()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={() => {
          window.location.assign(consumeReturnPath());
        }}
      />
    );
  }

  return <>{children}</>;
};
