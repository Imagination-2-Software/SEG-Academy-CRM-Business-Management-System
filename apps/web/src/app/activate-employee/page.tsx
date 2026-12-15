'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { organizationService } from '@/lib/api/organization';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SegLogo } from '@/components/ui/seg-logo';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ArrowRight,
  Clock,
} from 'lucide-react';

const PASSWORD_POLICY_REGEX = /(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])/;

function ActivateEmployeeContent() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activatedResult, setActivatedResult] = useState<{
    message: string;
    approvalStatus: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    if (!token.trim()) {
      setErrorMessage('Invitation token is required. Use the link provided by HR or an Administrator.');
      return;
    }
    if (password.length < 8 || !PASSWORD_POLICY_REGEX.test(password)) {
      setErrorMessage(
        'Password must be at least 8 characters and include uppercase, lowercase, and numeric characters.',
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await organizationService.activateEmployeeAccount(token, password);
      setActivatedResult({
        message: res.message,
        approvalStatus: res.approvalStatus,
      });
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          'Invalid, expired, or already-used invitation token. Contact HR or Admin for a fresh invite.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="w-full max-w-[460px] rounded-2xl border border-border/80 bg-card p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <SegLogo size={40} showText={false} />
          <div>
            <h1 className="text-lg font-black tracking-tight text-[#55225c] dark:text-white">
              SEG <span className="text-[#f37032]">ACADEMY</span>
            </h1>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Employee Account Activation
            </p>
          </div>
        </div>

        {activatedResult ? (
          <div className="space-y-5">
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2 dark:border-amber-900/50 dark:bg-amber-950/20">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-300">
                <Clock className="h-4 w-4 text-[#f37032]" />
                <span>Account Activated — Pending Approval</span>
              </div>
              <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                {activatedResult.message}
              </p>
            </div>

            <Link href="/login" className="block">
              <Button className="h-11 w-full bg-[#55225c] text-xs font-semibold text-white hover:bg-[#421948]">
                Go to Sign In
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-foreground">Set Your Account Password</h2>
              <p className="text-xs text-muted-foreground">
                Activate your SEG Academy employee profile. Once activated, Founder or Admin approval is required before your first sign-in.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="invite-token" className="block text-xs font-semibold text-foreground">
                Invitation Token
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="invite-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste single-use invitation token"
                  className="h-11 pl-10 font-mono text-xs"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-password" className="block text-xs font-semibold text-foreground">
                New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, upper, lower & number"
                  className="h-11 pl-10 pr-10 text-xs sm:text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="confirm-password" className="block text-xs font-semibold text-foreground">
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
                  className="h-11 pl-10 text-xs sm:text-sm"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-11 w-full bg-[#55225c] text-xs font-semibold text-white hover:bg-[#421948] sm:text-sm"
            >
              {isSubmitting ? (
                'Activating Account...'
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#FBB019]" />
                  Activate Account
                </span>
              )}
            </Button>

            <div className="pt-2 text-center">
              <Link href="/login" className="text-xs font-semibold text-[#f37032] hover:underline">
                Return to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ActivateEmployeePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#55225c] border-t-transparent" />
        </div>
      }
    >
      <ActivateEmployeeContent />
    </Suspense>
  );
}
