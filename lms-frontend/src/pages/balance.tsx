import { useLeaveBalanceQuery } from '@/features/leave/hooks/use-leave-queries';

const currentYear = new Date().getUTCFullYear();

const balanceFields = [
  { label: 'Yearly quota', key: 'quota' },
  { label: 'Opening balance', key: 'openingBalance' },
  { label: 'Used', key: 'used' },
  { label: 'Pending', key: 'pending' },
  { label: 'Available', key: 'closingBalance' },
] as const;

export default function BalancePage() {
  const balanceQuery = useLeaveBalanceQuery(currentYear);

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
          Employee workspace
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950">
          Leave balance
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Balance for {currentYear}, calculated from the leave ledger.
        </p>
      </header>

      {balanceQuery.isLoading ? (
        <p
          className="rounded-xl bg-white p-6 text-sm text-slate-600"
          role="status"
        >
          Loading your balance…
        </p>
      ) : balanceQuery.isError ? (
        <p
          className="rounded-xl bg-white p-6 text-sm text-red-700"
          role="alert"
        >
          {balanceQuery.error.message}
        </p>
      ) : !balanceQuery.data ? (
        <p className="rounded-xl bg-white p-6 text-sm text-slate-600">
          No balance is available for this year.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {balanceFields.map((field) => (
            <article
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              key={field.key}
            >
              <p className="text-sm font-medium text-slate-500">
                {field.label}
              </p>
              <p className="mt-3 text-3xl font-semibold text-slate-950">
                {balanceQuery.data[field.key]}
                <span className="ml-2 text-sm font-medium text-slate-500">
                  days
                </span>
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
