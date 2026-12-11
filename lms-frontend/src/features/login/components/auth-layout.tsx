import { type ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page flex min-h-screen flex-col text-slate-900">
      <div aria-hidden="true" className="auth-background-shape" />
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <section className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-xl shadow-slate-900/10 sm:px-6 sm:py-6">
          <div className="mb-5 text-center">
            <div className="mx-auto grid size-10 place-items-center rounded-xl bg-brand-primary text-xl font-bold text-slate-950">
              P
            </div>
            <p className="mt-1 text-xl font-semibold tracking-tight text-slate-950">
              PeopleFlow
            </p>
            <p className="mt-0.5 text-caption font-semibold uppercase tracking-[0.55em] text-slate-500">
              People operations
            </p>
          </div>
          {children}
        </section>
      </div>
      <footer className="relative z-10 bg-white px-4 py-3 text-center text-sm text-slate-600">
        Copyright © {new Date().getFullYear()} PeopleFlow | All Rights Reserved
      </footer>
    </main>
  );
}
