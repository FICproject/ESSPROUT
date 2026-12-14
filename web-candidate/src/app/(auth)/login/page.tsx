'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function CandidateLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('Signing in...');
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      setStatus(data.success ? 'Login successful!' : data.message || 'Login failed');
    } catch {
      setStatus('Unable to reach API server.');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-8 shadow-sm">
        <h1 className="font-serif text-2xl font-bold text-[#151515]">Candidate Login</h1>
        <p className="mt-1 text-sm text-[#5C6460]">Sign in to track your applications and interviews.</p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#151515]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#151515]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
            />
          </div>
          {status && <p className="text-xs font-medium text-[#079B55]">{status}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-[#079B55] py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
          >
            Sign In
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-[#5C6460]">
          New to ESSPROUT? <Link href="/register" className="font-semibold text-[#079B55]">Create free account</Link>
        </p>
      </div>
    </div>
  );
}
