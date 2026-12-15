'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { apiClient, ApiClientError } from '@/lib/api';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { SegLogo } from '@/components/ui/seg-logo';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);

    try {
      await apiClient.post(
        '/auth/forgot-password',
        { email: trimmedEmail.toLowerCase() },
        { requiresAuth: false },
      );
      setSubmitted(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to send password reset request. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 sm:p-6 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <SegLogo size={46} showText={false} />
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#55225c] dark:text-white">
              Password Recovery
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Request a single-use secure reset link for your SEG Academy account
            </p>
          </div>
        </div>

        <Card className="border-border/70 shadow-lg">
          {submitted ? (
            <CardContent className="space-y-4 pt-6 pb-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-foreground">
                Check Your Inbox
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                If an account with <strong className="text-foreground">{email.trim()}</strong> exists in SEG Academy CRM,
                a secure single-use password reset link has been generated (valid for 15 minutes).
              </p>
              <div className="pt-2">
                <Link href="/">
                  <Button variant="outline" className="w-full h-10 border-[#55225c]/30 hover:bg-[#55225c]/5">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Sign In
                  </Button>
                </Link>
              </div>
            </CardContent>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <CardHeader className="space-y-1 pb-4">
                <CardTitle className="text-xl font-bold">Forgot Password</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Enter your registered email address to receive reset instructions
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs sm:text-sm text-destructive"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="forgot-email" className="text-xs sm:text-sm font-semibold text-foreground">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="forgot-email"
                      type="email"
                      placeholder="name@segacademy.com"
                      className="h-11 pl-10 focus-visible:ring-2 focus-visible:ring-[#55225c]"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isLoading}
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex flex-col gap-3 pt-2 pb-6">
                <Button
                  type="submit"
                  className="h-11 w-full bg-[#55225c] text-white hover:bg-[#421948] font-semibold focus-visible:ring-2 focus-visible:ring-[#FBB019]"
                  disabled={isLoading}
                >
                  {isLoading ? 'Sending reset link...' : 'Send Reset Link'}
                </Button>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f37032] hover:underline text-center"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Remember your password? Sign In
                </Link>
              </CardFooter>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
