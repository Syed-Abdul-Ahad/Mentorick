import { useState } from 'react';
import {
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlinePhotograph,
  HiOutlineCash,
  HiOutlineCalendar,
} from 'react-icons/hi';

const formatPeriodLabel = (periodKey) => {
  const [y, m] = String(periodKey || '').split('-');
  if (!y || !m) return periodKey || '—';
  const date = new Date(Number(y), Number(m) - 1, 1);
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

const formatMoney = (amount, currency) =>
  `${Number(amount || 0).toFixed(2)} ${currency || 'USD'}`;

/**
 * Month-grouped payout history — expands one month at a time to avoid screenshot clutter.
 */
const PayoutHistory = ({ groups = [], emptyMessage = 'No payouts recorded yet.' }) => {
  const [openKey, setOpenKey] = useState(groups[0]?.periodKey || null);
  const [previewUrl, setPreviewUrl] = useState(null);

  if (!groups.length) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-10 text-center text-sm text-gray-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {groups.map((group) => {
          const isOpen = openKey === group.periodKey;
          const totalBits = Object.entries(group.totalsByCurrency || {}).map(
            ([cur, amt]) => formatMoney(amt, cur)
          );

          return (
            <div
              key={group.periodKey}
              className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm"
            >
              <button
                type="button"
                onClick={() => setOpenKey(isOpen ? null : group.periodKey)}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-gray-50 transition-colors"
              >
                {isOpen ? (
                  <HiOutlineChevronDown className="w-5 h-5 text-gray-400 shrink-0" />
                ) : (
                  <HiOutlineChevronRight className="w-5 h-5 text-gray-400 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-gray-900 flex items-center gap-2">
                    <HiOutlineCalendar className="w-4 h-4 text-primary-500" />
                    {formatPeriodLabel(group.periodKey)}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {group.payouts.length} payout{group.payouts.length === 1 ? '' : 's'}
                    {totalBits.length > 0 ? ` · ${totalBits.join(' · ')}` : ''}
                  </p>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full">
                  Paid
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-gray-100 bg-gray-50/60 px-4 py-3 space-y-3">
                  {group.payouts.map((payout) => (
                    <div
                      key={payout._id}
                      className="flex gap-3 items-start rounded-lg bg-white border border-gray-100 p-3"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewUrl(payout.proofImageUrl)}
                        className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0 hover:ring-2 hover:ring-primary-300 transition"
                        title="View proof"
                      >
                        {payout.proofImageUrl ? (
                          <img
                            src={payout.proofImageUrl}
                            alt="Payout proof"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <HiOutlinePhotograph className="w-6 h-6 text-gray-300" />
                          </div>
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-gray-900 flex items-center gap-1.5">
                          <HiOutlineCash className="w-4 h-4 text-primary-500" />
                          {formatMoney(payout.amount, payout.currency)}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Paid{' '}
                          {payout.paidAt
                            ? new Date(payout.paidAt).toLocaleString(undefined, {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })
                            : '—'}
                        </p>
                        {payout.note ? (
                          <p className="text-xs text-gray-600 mt-1.5 line-clamp-2">{payout.note}</p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {previewUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setPreviewUrl(null)}
        >
          <img
            src={previewUrl}
            alt="Payout proof full size"
            className="max-h-[85vh] max-w-full rounded-xl shadow-2xl border border-white/20"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
};

export default PayoutHistory;
export { formatPeriodLabel, formatMoney };
