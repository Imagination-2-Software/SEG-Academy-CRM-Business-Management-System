'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiClient, ApiClientError } from '@/lib/api';
import { SegLogo } from '@/components/ui/seg-logo';
import {
  Lock,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

interface ActivateStudentResponse {
  success: boolean;
  status: string;
  approvalStatus: string;
  message: string;
}

function ActivateStudentForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialToken && !token) {
      setToken(initialToken);
    }
  }, [initialToken, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || successMessage) return;

    setErrorMessage(null);

    if (!token.trim()) {
      setErrorMessage('Activation token is required. Use the activation link provided by your administrator.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])/.test(password)) {
      setErrorMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiClient.post<ActivateStudentResponse>(
        '/auth/student/activate',
        {
          token: token.trim(),
          password,
        },
        { requiresAuth: false },
      );

      if (response.success && response.data) {
        setSuccessMessage(
          response.data.message ||
            'Your student account is now active. You may sign in with your email and password.',
        );
      } else {
        setErrorMessage(response.message || 'Activation failed. Please verify your token.');
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to connect to the authentication server.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (successMessage) {
    return (
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-xl space-y-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-foreground">Account Activated</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">{successMessage}</p>
        </div>
        <Link href="/login" className="block">
          <Button className="w-full bg-[#55225c] hover:bg-[#421948] text-white">
            Sign In to Student Portal
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl space-y-6">
      <div className="space-y-2 text-center">
        <div className="mx-auto flex justify-center">
          <SegLogo size={40} showText={false} />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
          Activate Student Account
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          Set your password to activate your approved SEG Academy student account.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive sm:text-sm"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {!initialToken && (
          <div className="space-y-1.5">
            <label htmlFor="activation-token" className="block text-xs font-semibold text-foreground sm:text-sm">
              Activation Token
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="activation-token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your activation token"
                className="pl-10"
                required
              />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="new-password" className="block text-xs font-semibold text-foreground sm:text-sm">
            Create Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, uppercase, lowercase & number"
              className="pl-10 pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="confirm-password" className="block text-xs font-semibold text-foreground sm:text-sm">
            Confirm Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="pl-10"
              required
            />
          </div>
        </div>

        <Button
          type="submit"
          disabled={isLoading}
          className="h-11 w-full bg-[#55225c] hover:bg-[#421948] text-white font-semibold"
        >
          {isLoading ? 'Activating Account...' : 'Activate Account'}
        </Button>
      </form>

      <div className="flex items-center justify-center gap-2 border-t border-border/70 pt-4 text-[11px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-[#55225c]" />
        <span>Single-use encrypted activation link</span>
      </div>
    </div>
  );
}

export default function ActivateStudentPage() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <Suspense fallback={<div className="text-xs text-muted-foreground">Loading activation form...</div>}>
        <ActivateStudentForm />
      </Suspense>
    </div>
  );
}
