import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import {
  HiOutlineSearch,
  HiOutlineCash,
  HiOutlinePhone,
  HiOutlineCheckCircle,
  HiOutlineExclamation,
} from 'react-icons/hi';
import { payoutService } from '../../api';
import MainLayout from '../../components/layout/MainLayout';
import Seo from '../../components/seo/Seo';
import MentorPayoutModal from '../../components/payouts/MentorPayoutModal';

const AdminMentorPayouts = () => {
  const { user } = useSelector((state) => state.auth);
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedMentor, setSelectedMentor] = useState(null);

  const loadMentors = async (q = '', { silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await payoutService.listMentors(q ? { q } : {});
      setMentors(data.mentors || []);
    } catch (error) {
      toast.error(error.message || 'Failed to load mentors');
      setMentors([]);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Single fetch path: initial load + debounced search (avoids double mount fetch)
  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    const t = setTimeout(() => loadMentors(search.trim()), search ? 300 : 0);
    return () => clearTimeout(t);
  }, [search, user?.role]);

  const handlePayoutSaved = (mentorId) => {
    setMentors((prev) =>
      prev.map((m) =>
        String(m.mentorId) === String(mentorId)
          ? {
              ...m,
              payoutCount: (m.payoutCount || 0) + 1,
              lastPaidAt: new Date().toISOString(),
            }
          : m
      )
    );
  };

  if (user?.role !== 'admin') {
    return (
      <MainLayout>
        <Seo title="Admin | Mentorick" canonical="/admin/mentor-payouts" noindex />
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h1>
          <p className="text-gray-600">Admin privileges required.</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <Seo
        title="Manage Mentors & Payouts | Mentorick"
        description="Admin tools for mentor bank details and offline payouts."
        canonical="/admin/mentor-payouts"
        noindex
      />
      <div className="max-w-5xl mx-auto p-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Manage mentors and payouts</h1>
          <p className="text-gray-600 max-w-2xl">
            Open a mentor to view bank details and WhatsApp, then record each offline transfer with a
            screenshot. History is grouped by month so long-term proofs stay easy to scan.
          </p>
        </div>

        <div className="relative mb-6">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mentors by name, title, or email…"
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white shadow-sm"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
          </div>
        ) : mentors.length === 0 ? (
          <div className="text-center py-16 text-gray-500">No mentors found.</div>
        ) : (
          <ul className="space-y-3">
            {mentors.map((m) => (
              <li key={m.mentorId}>
                <button
                  type="button"
                  onClick={() => setSelectedMentor(m)}
                  className="w-full flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm hover:border-primary-200 hover:shadow-md transition"
                >
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-100 shrink-0">
                    {m.headshot ? (
                      <img src={m.headshot} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-gray-400">
                        {(m.fullName || 'M').charAt(0)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-gray-900 truncate">{m.fullName}</p>
                    <p className="text-sm text-gray-500 truncate">{m.title || m.email}</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {m.hasBankDetails ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          <HiOutlineCheckCircle className="w-3 h-3" /> Bank on file
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                          <HiOutlineExclamation className="w-3 h-3" /> No bank
                        </span>
                      )}
                      {m.whatsappNumber ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">
                          <HiOutlinePhone className="w-3 h-3" /> WhatsApp
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">
                        <HiOutlineCash className="w-3 h-3" />
                        {m.payoutCount} payout{m.payoutCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 hidden sm:block">
                    <p className="text-xs text-gray-400">Last payout</p>
                    <p className="text-sm font-medium text-gray-800">
                      {m.lastPaidAt
                        ? new Date(m.lastPaidAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : '—'}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <MentorPayoutModal
        mentor={selectedMentor}
        isOpen={Boolean(selectedMentor)}
        onClose={() => setSelectedMentor(null)}
        onPayoutSaved={handlePayoutSaved}
      />
    </MainLayout>
  );
};

export default AdminMentorPayouts;
