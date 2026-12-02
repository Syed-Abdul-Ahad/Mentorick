import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  HiOutlineX,
  HiOutlineUser,
  HiOutlinePhone,
  HiOutlineMail,
  HiOutlineDuplicate,
  HiOutlineLibrary,
  HiOutlineCash,
  HiOutlinePhotograph,
} from 'react-icons/hi';
import { payoutService } from '../../api';
import Button from '../shared/Button';
import PayoutHistory, { formatMoney } from './PayoutHistory';

const currentPeriodKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const copyText = async (label, value) => {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error('Could not copy');
  }
};

/**
 * mentor = row from admin list (includes bankDetails / whatsapp).
 * Overview uses that immediately; payout ledger loads only on the Payouts tab.
 */
const MentorPayoutModal = ({ mentor: mentorSummary, isOpen, onClose, onPayoutSaved }) => {
  const mentorId = mentorSummary?.mentorId;
  const [tab, setTab] = useState('overview'); // overview | payouts
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [periodKey, setPeriodKey] = useState(currentPeriodKey());
  const [form, setForm] = useState({
    amount: '',
    currency: 'USD',
    note: '',
    paidAt: new Date().toISOString().slice(0, 10),
  });
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadPayoutDetail = async (mentor, period) => {
    setPayoutLoading(true);
    try {
      const data = await payoutService.getMentorDetail(mentor, { periodKey: period });
      setDetail(data);
    } catch (error) {
      toast.error(error.message || 'Failed to load payout details');
      setDetail(null);
    } finally {
      setPayoutLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !mentorId) return;
    setTab('overview');
    setDetail(null);
    setPeriodKey(currentPeriodKey());
    setForm({
      amount: '',
      currency: 'USD',
      note: '',
      paidAt: new Date().toISOString().slice(0, 10),
    });
    setProofFile(null);
    setProofPreview(null);
  }, [isOpen, mentorId]);

  // Fetch earnings + payout history only when Payouts tab is active
  useEffect(() => {
    if (!isOpen || !mentorId || tab !== 'payouts' || !periodKey) return;
    loadPayoutDetail(mentorId, periodKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mentorId, tab, periodKey]);

  const mentor = useMemo(
    () => ({
      ...mentorSummary,
      ...(detail?.mentor || {}),
      bankDetails: detail?.mentor?.bankDetails || mentorSummary?.bankDetails || null,
      whatsappNumber:
        detail?.mentor?.whatsappNumber || mentorSummary?.whatsappNumber || '',
    }),
    [mentorSummary, detail]
  );
  const bank = mentor?.bankDetails || {};

  const suggestedAmount = useMemo(() => {
    const row = (detail?.periodEarnings || []).find((e) => e.currency === form.currency);
    return row?.mentorShare ?? null;
  }, [detail, form.currency]);

  const handleProofChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { compressProofImage } = await import('../../utils/compressImage');
      const compressed = await compressProofImage(file);
      setProofFile(compressed);
      setProofPreview(URL.createObjectURL(compressed));
    } catch {
      setProofFile(file);
      setProofPreview(URL.createObjectURL(file));
    }
  };

  const handleRecordPayout = async (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter a valid payout amount');
      return;
    }
    if (!proofFile) {
      toast.error('Attach the payout transfer screenshot');
      return;
    }

    setSaving(true);
    try {
      await payoutService.createPayout(mentorId, {
        amount,
        currency: form.currency,
        periodKey,
        note: form.note,
        paidAt: form.paidAt ? new Date(form.paidAt).toISOString() : undefined,
        proofFile,
      });
      toast.success('Payout recorded');
      setForm((f) => ({ ...f, amount: '', note: '' }));
      setProofFile(null);
      setProofPreview(null);
      onPayoutSaved?.(mentorId);
      await loadPayoutDetail(mentorId, periodKey);
    } catch (error) {
      toast.error(error.message || 'Failed to record payout');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !mentorSummary) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-2xl max-h-[92vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-gray-100 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-10 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100"
          aria-label="Close"
        >
          <HiOutlineX className="w-5 h-5" />
        </button>

        <div className="bg-gradient-to-r from-primary-600 to-emerald-600 px-6 pt-6 pb-5 text-white">
          <div className="flex items-center gap-4 pr-8">
            <div className="w-16 h-16 rounded-full overflow-hidden bg-white/20 ring-2 ring-white/40 shrink-0">
              {mentor?.headshot ? (
                <img src={mentor.headshot} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-2xl font-bold">
                  {(mentor?.fullName || 'M').charAt(0)}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80">Mentor</p>
              <h2 className="text-xl font-bold truncate">{mentor?.fullName}</h2>
              <p className="text-sm text-white/85 truncate">{mentor?.title || '—'}</p>
            </div>
          </div>
        </div>

        <div className="flex border-b border-gray-200 px-2">
          {[
            { id: 'overview', label: 'Profile & bank' },
            { id: 'payouts', label: 'Payouts' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-primary-500 text-primary-700'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-gray-200 p-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                    <HiOutlineMail className="w-4 h-4" /> Email
                  </p>
                  <p className="text-sm text-gray-900 break-all">{mentor?.email || '—'}</p>
                </div>
                <div className="rounded-xl border border-gray-200 p-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                    <HiOutlinePhone className="w-4 h-4" /> WhatsApp
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-gray-900">{mentor?.whatsappNumber || 'Not provided'}</p>
                    {mentor?.whatsappNumber ? (
                      <a
                        href={`https://wa.me/${String(mentor.whatsappNumber).replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-primary-600 hover:underline"
                      >
                        Open
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <p className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <HiOutlineLibrary className="w-5 h-5 text-primary-500" />
                  Bank account
                </p>
                {!bank?.accountTitle && !bank?.iban && !bank?.accountNumber ? (
                  <p className="text-sm text-gray-500">No bank details on file yet.</p>
                ) : (
                  <dl className="space-y-2.5 text-sm">
                    {[
                      ['Account title', bank.accountTitle],
                      ['Bank name', bank.bankName],
                      ['Account number', bank.accountNumber],
                      ['IBAN', bank.iban],
                      ['Branch', bank.branch],
                    ].map(([label, value]) =>
                      value ? (
                        <div key={label} className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <dt className="text-xs text-gray-500">{label}</dt>
                            <dd className="font-medium text-gray-900 break-all">{value}</dd>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(label, value)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                            title="Copy"
                          >
                            <HiOutlineDuplicate className="w-4 h-4" />
                          </button>
                        </div>
                      ) : null
                    )}
                  </dl>
                )}
              </div>
            </div>
          )}

          {tab === 'payouts' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-gray-200 p-4 bg-gray-50/80">
                <div className="flex flex-wrap items-end gap-3 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Payout month
                    </label>
                    <input
                      type="month"
                      value={periodKey}
                      onChange={(e) => setPeriodKey(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  {suggestedAmount != null && (
                    <p className="text-xs text-gray-600 pb-2">
                      Mentor share from paid bookings this month:{' '}
                      <span className="font-semibold text-gray-900">
                        {formatMoney(suggestedAmount, form.currency)}
                      </span>
                      <button
                        type="button"
                        className="ml-2 text-primary-600 font-semibold hover:underline"
                        onClick={() =>
                          setForm((f) => ({ ...f, amount: String(suggestedAmount) }))
                        }
                      >
                        Use amount
                      </button>
                    </p>
                  )}
                </div>

                <form onSubmit={handleRecordPayout} className="space-y-3">
                  <p className="text-sm font-semibold text-gray-900">Record a transfer</p>
                  <p className="text-xs text-gray-500">
                    After you send money to the mentor, attach the bank transfer screenshot here.
                    You can add multiple transfers in the same month (e.g. biweekly).
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Amount</label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        value={form.amount}
                        onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Currency</label>
                      <select
                        value={form.currency}
                        onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="USD">USD</option>
                        <option value="PKR">PKR</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Paid on</label>
                    <input
                      type="date"
                      value={form.paidAt}
                      onChange={(e) => setForm((f) => ({ ...f, paidAt: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Note (optional)
                    </label>
                    <input
                      type="text"
                      value={form.note}
                      onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                      placeholder="e.g. Biweekly payout #1"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Transfer screenshot
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer rounded-lg border border-dashed border-gray-300 bg-white px-3 py-3 hover:border-primary-400">
                      <HiOutlinePhotograph className="w-5 h-5 text-gray-400" />
                      <span className="text-sm text-gray-600">
                        {proofFile ? proofFile.name : 'Choose image'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleProofChange}
                      />
                    </label>
                    {proofPreview && (
                      <img
                        src={proofPreview}
                        alt="Proof preview"
                        className="mt-2 h-24 rounded-lg object-cover border border-gray-200"
                      />
                    )}
                  </div>
                  <Button type="submit" disabled={saving} className="w-full">
                    {saving ? 'Saving…' : 'Save payout with proof'}
                  </Button>
                </form>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <HiOutlineUser className="w-4 h-4 text-primary-500" />
                  Payout history
                </h3>
                {payoutLoading && !detail ? (
                  <div className="flex justify-center py-10">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
                  </div>
                ) : (
                  <PayoutHistory
                    groups={detail?.payoutGroups || []}
                    emptyMessage="No payouts recorded for this mentor yet."
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MentorPayoutModal;
