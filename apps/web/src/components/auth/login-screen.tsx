'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiClient, ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { AuthResponseData, StandardApiResponse } from '@/lib/api/types';
import {
  Lock,
  Mail,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  Users,
  Wallet,
  BarChart3,
} from 'lucide-react';
import { SegLogo } from '@/components/ui/seg-logo';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function sanitizeRedirect(target: string | null): string | null {
  if (!target || typeof target !== 'string') return null;
  const trimmed = target.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  if (/[\x00-\x1F\x7F\\:\s]/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function matchesRoutePrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function isRedirectAllowedForRole(roleCode: string | undefined, path: string): boolean {
  if (!roleCode) return false;
  if (roleCode === 'FOUNDER_SUPER_ADMIN' || roleCode === 'ADMIN') {
    return (
      !matchesRoutePrefix(path, '/faculty') &&
      !matchesRoutePrefix(path, '/student') &&
      !matchesRoutePrefix(path, '/employee')
    );
  }
  if (roleCode === 'STUDENT') return matchesRoutePrefix(path, '/student');
  if (roleCode === 'HR_MANAGER') {
    return path.startsWith('/hr') || path.startsWith('/employees') || path.startsWith('/departments');
  }
  if (roleCode === 'FINANCE_MANAGER') {
    return (
      path.startsWith('/finance') ||
      path.startsWith('/invoices') ||
      path.startsWith('/payments') ||
      path.startsWith('/refunds') ||
      path.startsWith('/credit-notes') ||
      path.startsWith('/reports')
    );
  }
  if (roleCode === 'TRAINER_FACULTY') {
    return path.startsWith('/faculty');
  }
  if (roleCode === 'LMS_MANAGER') {
    return (
      path.startsWith('/lms-manager') ||
      path.startsWith('/academics') ||
      path.startsWith('/courses') ||
      path.startsWith('/batches') ||
      path.startsWith('/students') ||
      path.startsWith('/reports') ||
      path.startsWith('/notifications') ||
      path.startsWith('/profile')
    );
  }
  if (['EMPLOYEE', 'EMPLOYEE_INTERN', 'TEAM_LEADER'].includes(roleCode)) {
    return path.startsWith('/employee') || path.startsWith('/tasks');
  }
  if (roleCode === 'ADMIN') {
    return !path.startsWith('/student') && !path.startsWith('/employee');
  }
  return false;
}

function resolveClientDestination(
  roleCode?: string,
  rawRedirect?: string | null,
  backendRedirectUrl?: string,
): string {
  const safeBackendUrl = sanitizeRedirect(backendRedirectUrl || null);
  if (safeBackendUrl && isRedirectAllowedForRole(roleCode, safeBackendUrl)) {
    return safeBackendUrl;
  }

  const safeQueryRedirect = sanitizeRedirect(rawRedirect || null);
  if (safeQueryRedirect && isRedirectAllowedForRole(roleCode, safeQueryRedirect)) {
    return safeQueryRedirect;
  }

  if (roleCode === 'STUDENT') return '/student/dashboard';
  if (roleCode === 'HR_MANAGER') return '/hr/dashboard';
  if (roleCode === 'FINANCE_MANAGER') return '/finance/dashboard';
  if (roleCode === 'TRAINER_FACULTY') return '/faculty/dashboard';
  if (roleCode === 'LMS_MANAGER') return '/lms-manager/dashboard';
  if (['EMPLOYEE', 'EMPLOYEE_INTERN', 'TEAM_LEADER'].includes(roleCode || '')) {
    return '/employee/dashboard';
  }
  if (roleCode === 'FOUNDER_SUPER_ADMIN' || roleCode === 'ADMIN') {
    return '/dashboard';
  }
  return '/login';
}

interface FieldErrors {
  email?: string;
  password?: string;
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading: isAuthLoading, login } = useAuth();

  const rawRedirect = searchParams.get('redirect');
  const safeInitialRedirect = sanitizeRedirect(rawRedirect);

  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  // Redirect already-authenticated sessions to their authoritative portal
  useEffect(() => {
    if (mounted && !isAuthLoading && isAuthenticated && user && !isSuccess) {
      const dest = resolveClientDestination(user.role?.code, rawRedirect);
      router.replace(dest);
    }
  }, [mounted, isAuthLoading, isAuthenticated, user, isSuccess, rawRedirect, router]);

  const validateForm = (): boolean => {
    const errors: FieldErrors = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage('Please correct the highlighted fields before signing in.');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isSuccess) return;

    setErrorMessage(null);
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const response: StandardApiResponse<AuthResponseData> = await apiClient.post(
        '/auth/login',
        {
          email: email.trim().toLowerCase(),
          password,
          ...(safeInitialRedirect ? { redirect: safeInitialRedirect } : {}),
        },
        { requiresAuth: false },
      );

      if (response.success && response.data) {
        const verifiedRoleCode = response.data.user?.role?.code;
        const destination = resolveClientDestination(
          verifiedRoleCode,
          rawRedirect,
          response.data.redirectUrl,
        );
        if (destination === '/login') {
          setErrorMessage(
            'Your account role is not authorized to access a portal. Please contact an administrator.',
          );
          return;
        }

        setIsSuccess(true);
        login(response.data);
        router.replace(destination);
      } else {
        setErrorMessage(response.message || 'Sign in failed. Please verify your credentials.');
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to connect to the authentication server. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!mounted || isAuthLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#55225c] border-t-transparent" />
          <p className="text-xs font-medium text-muted-foreground">
            Initializing secure session...
          </p>
        </div>
      </div>
    );
  }

  if (isAuthenticated && !isSuccess) {
    return (
      <div className="flex min-h-[420px] items-center justify-center p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#55225c] border-t-transparent" />
          <p className="text-xs font-medium text-muted-foreground">
            Redirecting to your workspace...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl border border-border/80 bg-card p-6 shadow-xl shadow-slate-900/5 sm:p-7 lg:p-8">
      {/* Header */}
      <div className="mb-5 space-y-1">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          Welcome Back!
        </h2>
        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Sign in with your SEG Academy credentials to continue.
        </p>
      </div>

      {/* Feedback Alerts */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive sm:text-sm"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isSuccess && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300 sm:text-sm"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Authentication verified! Redirecting to your portal dashboard...</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* 1. Email Address */}
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold tracking-tight text-foreground sm:text-sm"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-email"
              name="email"
              type="email"
              placeholder="name@segacademy.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              disabled={isLoading || isSuccess}
              autoComplete="email"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              className={`h-11 pl-10 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-[#55225c] sm:text-sm ${
                fieldErrors.email ? 'border-destructive focus-visible:ring-destructive' : ''
              }`}
              required
            />
          </div>
          {fieldErrors.email && (
            <p id="login-email-error" className="text-xs font-medium text-destructive">
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* 3. Password with Show/Hide Toggle */}
        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-xs font-semibold tracking-tight text-foreground sm:text-sm"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              disabled={isLoading || isSuccess}
              autoComplete="current-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              className={`h-11 pl-10 pr-11 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-[#55225c] sm:text-sm ${
                fieldErrors.password ? 'border-destructive focus-visible:ring-destructive' : ''
              }`}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isLoading || isSuccess}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55225c]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="login-password-error" className="text-xs font-medium text-destructive">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {/* 4. Forgot Password Link */}
        <div className="flex items-center justify-end pt-0.5">
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-[#f37032] transition-colors hover:text-[#d9591d] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f37032] rounded-sm"
          >
            Forgot Password?
          </Link>
        </div>

        {/* 5. Sign In Button */}
        <div className="pt-1">
          <Button
            type="submit"
            disabled={isLoading || isSuccess}
            className="h-11 w-full rounded-lg bg-[#55225c] text-xs font-semibold text-white shadow-md shadow-[#55225c]/20 transition-all duration-150 hover:bg-[#421948] focus-visible:ring-2 focus-visible:ring-[#FBB019] focus-visible:ring-offset-2 disabled:opacity-65 sm:text-sm"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Signing In...
              </span>
            ) : isSuccess ? (
              <span className="flex items-center justify-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#FBB019]" />
                Signed In
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                Sign In
                <ArrowRight className="h-4 w-4" />
              </span>
            )}
          </Button>
        </div>
      </form>

      {/* Subtle Security Assurance Footer inside Card */}
      <div className="mt-6 flex items-center justify-center gap-2 border-t border-border/70 pt-5 text-[11px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#55225c] dark:text-[#FBB019]" />
        <span>Role permissions are strictly verified against institutional records</span>
      </div>
    </div>
  );
}

const CRM_MODULES = [
  { label: 'Student Management', icon: GraduationCap },
  { label: 'Academic Management', icon: BookOpen },
  { label: 'HR & Employee Management', icon: Users },
  { label: 'Finance & Accounts', icon: Wallet },
  { label: 'Reports & Operations', icon: BarChart3 },
] as const;

export function LoginScreen() {
  return (
    <div className="relative flex min-h-screen w-full flex-col bg-slate-50 dark:bg-slate-950 lg:grid lg:h-screen lg:grid-cols-12 lg:overflow-hidden">
      {/* Left Brand Panel */}
      <aside className="relative flex flex-col justify-between bg-gradient-to-br from-[#55225c] via-[#4a1c51] to-[#34113a] px-6 py-6 text-white sm:px-8 sm:py-8 lg:col-span-5 lg:h-screen lg:px-10 lg:py-8">
        {/* Top Accent Rule */}
        <div
          aria-hidden="true"
          className="hidden h-1 w-14 rounded-full bg-gradient-to-r from-[#f37032] to-[#FBB019] lg:block"
        />

        {/* Core Brand Identity & Module Overview */}
        <div className="my-auto max-w-md space-y-5 lg:space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="shrink-0 rounded-xl bg-white/10 p-1.5 ring-1 ring-white/15">
              <SegLogo size={42} showText={false} />
            </div>
            <div className="leading-tight">
              <h1 className="text-xl font-black tracking-tight sm:text-2xl">
                <span className="text-white">SEG </span>
                <span className="text-[#f37032]">ACADEMY</span>
              </h1>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FBB019] sm:text-[11px]">
                CRM &amp; BUSINESS MANAGEMENT SYSTEM
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-purple-100/90 sm:text-sm">
            Manage students, academics, employees, HR and finance operations
            through one centralized platform.
          </p>

          <ul
            aria-label="CRM Modules"
            className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-white/15 pt-4 sm:gap-x-6 sm:gap-y-2.5 sm:pt-5 lg:flex lg:flex-col lg:space-y-3 lg:pt-6"
          >
            {CRM_MODULES.map(({ label, icon: Icon }) => (
              <li
                key={label}
                className="flex items-center gap-2 text-[11px] font-medium text-white/90 sm:gap-3 sm:text-xs lg:text-sm"
              >
                <Icon
                  className="h-3.5 w-3.5 shrink-0 text-[#FBB019] sm:h-4 sm:w-4"
                  aria-hidden="true"
                />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Subtle Institutional Footer */}
        <div className="hidden items-center justify-between border-t border-white/15 pt-6 text-xs text-purple-100/75 lg:flex">
          <span>&copy; 2026 SEG Academy</span>
          <span>Authorized Access Only</span>
        </div>
      </aside>

      {/* Right Sign-In Form Workspace */}
      <main className="flex flex-1 flex-col items-center justify-center p-4 sm:p-6 lg:col-span-7 lg:h-screen lg:overflow-y-auto lg:p-8">
        <div className="w-full max-w-[440px] space-y-6">
          <Suspense
            fallback={
              <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-border bg-card p-8 text-xs text-muted-foreground shadow-sm">
                Loading sign-in form...
              </div>
            }
          >
            <LoginFormContent />
          </Suspense>

          <footer className="text-center text-[11px] text-muted-foreground lg:hidden">
            &copy; 2026 SEG Academy &bull; Authorized Access Only
          </footer>
        </div>
      </main>
    </div>
  );
}
