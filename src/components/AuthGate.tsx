import React, {useEffect, useState} from 'react';
import {apiRequest, setMemoryAuthToken} from '../lib/api';
import {AuthUser, SiteBranding, UserRole} from '../types';

interface AuthGateProps {
  branding: SiteBranding;
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({branding, onAuthenticated}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [staffPasscode, setStaffPasscode] = useState('');
  const [bootstrap, setBootstrap] = useState<{staffExists: boolean; passcodeRequired: boolean}>({
    staffExists: false,
    passcodeRequired: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{staffExists: boolean; passcodeRequired: boolean}>('/api/auth/bootstrap-status')
      .then((res) => setBootstrap(res))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{user: AuthUser; token: string}>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({email, password}),
        });
        setMemoryAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiRequest<{user: AuthUser; token: string}>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            fullName,
            password,
            role,
            staffPasscode: role === 'staff' ? staffPasscode : undefined,
          }),
        });
        setMemoryAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative z-10">
      <div className="w-full max-w-md rounded-2xl mirror-card p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-container text-on-primary flex items-center justify-center shadow-sm font-extrabold text-title-md tracking-tight">
            CB
          </div>
          <div>
            <h1 className="text-headline-sm font-bold text-primary leading-none">{branding.name}</h1>
            <p className="text-label-sm text-on-surface-variant mt-1">{branding.tagline}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-container-low mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 rounded-lg text-label-md font-bold transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-primary-container text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 rounded-lg text-label-md font-bold transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-primary-container text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-error-container text-on-error-container text-body-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-label-md font-semibold text-on-surface mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your real name"
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          )}

          <div>
            <label className="block text-label-md font-semibold text-on-surface mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div>
            <label className="block text-label-md font-semibold text-on-surface mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-label-md font-semibold text-on-surface mb-1.5">
                Account Role
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['student', 'staff'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-2 px-3 rounded-lg text-label-md font-semibold capitalize transition-all cursor-pointer ${
                      role === r
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'register' && role === 'staff' && (
            <div className="p-3 rounded-lg bg-surface-container-low/90 space-y-2">
              {bootstrap.passcodeRequired ? (
                <>
                  <label className="block text-label-sm font-bold text-on-surface">
                    Staff Authorization Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={staffPasscode}
                    onChange={(e) => setStaffPasscode(e.target.value)}
                    placeholder="Enter server STAFF_PASSCODE"
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest text-body-sm"
                  />
                </>
              ) : !bootstrap.staffExists ? (
                <p className="text-label-sm text-secondary font-semibold">
                  First-run setup: This account will claim initial Staff access for Lost &amp;
                  Found verification.
                </p>
              ) : (
                <p className="text-label-sm text-error">
                  An initial staff account already exists. Configure STAFF_PASSCODE in server env
                  to register additional staff.
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-lg font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
