import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { HiOutlineCash } from 'react-icons/hi';
import { HiOutlineBanknotes, HiOutlineWallet } from 'react-icons/hi2';
import { payoutService } from '../api';
import MainLayout from '../components/layout/MainLayout';
import Seo from '../components/seo/Seo';
import PayoutHistory, { formatMoney } from '../components/payouts/PayoutHistory';

/** Decorative payout art — same layout language as Bookings / Payments banners */
const PayoutsBannerArt = () => (
  <svg
    viewBox="0 0 280 160"
    className="h-full w-full max-h-40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <ellipse cx="190" cy="118" rx="78" ry="18" fill="#86efac" opacity="0.35" />
    <path
      d="M40 108c28-22 56-18 84-6 30 12 58 8 86-10"
      stroke="#4ade80"
      strokeWidth="10"
      strokeLinecap="round"
      opacity="0.35"
    />
    <path
      d="M28 128c36-16 70-8 104 4 34 12 68 6 100-14"
      stroke="#22c55e"
      strokeWidth="8"
      strokeLinecap="round"
      opacity="0.25"
    />
    {/* Banknote stack */}
    <g transform="translate(108 34) rotate(-12 70 40)">
      <rect x="8" y="12" width="132" height="72" rx="12" fill="#166534" />
      <rect x="0" y="0" width="132" height="72" rx="12" fill="#0A3A24" />
      <rect x="12" y="14" width="108" height="44" rx="8" fill="#15803d" opacity="0.55" />
      <circle cx="66" cy="36" r="14" fill="#86efac" opacity="0.9" />
      <rect x="18" y="58" width="40" height="6" rx="3" fill="#bbf7d0" opacity="0.75" />
      <rect x="66" y="58" width="28" height="6" rx="3" fill="#86efac" opacity="0.55" />
    </g>
    {/* Coin chip */}
    <g transform="translate(64 52) rotate(10 28 28)">
      <circle cx="28" cy="28" r="26" fill="#22c55e" />
      <circle cx="28" cy="28" r="18" fill="#dcfce7" opacity="0.95" />
      <path
        d="M28 16v24M22 22c2-3 6-4 10-2s6 6 4 10-6 6-10 4"
        stroke="#0A3A24"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  </svg>
);

const PayoutsHeroBanner = () => (
  <section className="relative overflow-hidden rounded-2xl border border-primary-100 bg-gradient-to-r from-primary-50 via-primary-50/90 to-emerald-100/80">
    <div
      className="pointer-events-none absolute inset-0 opacity-40"
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 20%, rgba(74,222,128,0.35), transparent 42%), radial-gradient(circle at 88% 30%, rgba(34,197,94,0.22), transparent 40%)',
      }}
    />
    <div className="relative flex items-center gap-4 sm:gap-6 px-5 sm:px-8 py-6 sm:py-7">
      <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-primary-500 text-white shadow-sm shadow-primary-500/25">
        <HiOutlineBanknotes className="h-7 w-7 sm:h-8 sm:w-8" strokeWidth={1.5} />
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">My Payouts</h1>
        <p className="mt-1.5 text-sm sm:text-[15px] text-gray-600 max-w-xl leading-relaxed">
          Track Mentorick transfers and proof screenshots, grouped by month so your history stays clear.
        </p>
      </div>
      <div className="hidden md:block w-52 lg:w-64 shrink-0 self-stretch">
        <PayoutsBannerArt />
      </div>
    </div>
  </section>
);

const MentorPayouts = () => {
  const { user } = useSelector((state) => state.auth);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await payoutService.getMyPayouts();
        setData(res);
      } catch (error) {
        toast.error(error.message || 'Failed to load payouts');
        setData(null);
      } finally {
        setLoading(false);
      }
    };
    if (user?.role === 'mentor') load();
  }, [user?.role]);

  if (user?.role !== 'mentor') {
    return (
      <MainLayout>
        <Seo title="Payouts | Mentorick" canonical="/payouts" noindex />
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h1>
          <p className="text-gray-600">This page is for mentors only.</p>
        </div>
      </MainLayout>
    );
  }

  const paidEntries = Object.entries(data?.paidTotalsByCurrency || {});

  return (
    <MainLayout>
      <Seo
        title="My Payouts | Mentorick"
        description="View Mentorick payout history and transfer proofs."
        canonical="/payouts"
        noindex
      />
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="mb-6 sm:mb-8">
          <PayoutsHeroBanner />
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 mb-6 sm:mb-8">
              <div className="rounded-2xl bg-primary-500 p-5 sm:p-6 shadow-sm shadow-primary-500/20">
                <p className="text-xs font-semibold uppercase tracking-wide text-white/80 mb-2 flex items-center gap-1.5">
                  <HiOutlineWallet className="w-4 h-4" />
                  Total paid to you
                </p>
                {paidEntries.length === 0 ? (
                  <p className="text-lg font-bold text-white">—</p>
                ) : (
                  <div className="space-y-1">
                    {paidEntries.map(([cur, amt]) => (
                      <p
                        key={cur}
                        className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2"
                      >
                        <HiOutlineCash className="w-5 h-5 shrink-0 text-white/90" />
                        {formatMoney(amt, cur)}
                      </p>
                    ))}
                  </div>
                )}
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                  Lifetime mentor share (bookings)
                </p>
                {(data?.lifetimeEarnings || []).length === 0 ? (
                  <p className="text-lg font-bold text-gray-900">No paid bookings yet</p>
                ) : (
                  <div className="space-y-1">
                    {data.lifetimeEarnings.map((row) => (
                      <p key={row.currency} className="text-lg sm:text-xl font-bold text-gray-900">
                        {formatMoney(row.mentorShare, row.currency)}
                        <span className="text-xs font-normal text-gray-500 ml-2">
                          {row.bookingCount} bookings
                        </span>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">
              Transfer history
            </h2>
            <PayoutHistory
              groups={data?.payoutGroups || []}
              emptyMessage="No payouts yet. When Mentorick sends a transfer, it will show up here by month."
            />
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default MentorPayouts;
