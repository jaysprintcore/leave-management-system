type ProfileGateProps = {
  isLoading: boolean;
  error?: Error | null;
  onRetry: () => void;
  onSignOut: () => void;
};

export default function ProfileGate({
  isLoading,
  error,
  onRetry,
  onSignOut,
}: ProfileGateProps) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-4">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        {isLoading ? (
          <p className="text-sm text-slate-600" role="status">
            Checking your account…
          </p>
        ) : (
          <>
            <h1 className="text-lg font-semibold text-slate-950">
              Could not verify your account
            </h1>
            <p className="mt-2 text-sm leading-6 text-red-700" role="alert">
              {error?.message ?? 'The profile response was incomplete.'}
            </p>
            <div className="mt-6 flex gap-3">
              <button
                className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
                onClick={onRetry}
                type="button"
              >
                Retry
              </button>
              <button
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={onSignOut}
                type="button"
              >
                Sign out
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
