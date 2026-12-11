import { Link } from 'react-router-dom';

type FeatureComingSoonPageProps = {
  feature: string;
};

export default function FeatureComingSoonPage({
  feature,
}: FeatureComingSoonPageProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
        PeopleFlow workspace
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-slate-950">{feature}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
        This section is not connected yet because a holiday-management API has
        not been added. No sample holiday data is being shown.
      </p>
      <Link
        className="mt-6 inline-flex rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
        to="/"
      >
        Back to dashboard
      </Link>
    </section>
  );
}
