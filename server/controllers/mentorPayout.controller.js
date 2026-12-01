const mongoose = require('mongoose');
const MentorProfile = require('../models/MentorProfile');
const MentorPayout = require('../models/MentorPayout');
const Booking = require('../models/Booking');
const { getPlatformFeeRate } = require('../utils/paymentConfig');

const periodBoundsFromKey = (periodKey) => {
  // periodKey = YYYY-MM
  const match = /^(\d{4})-(\d{2})$/.exec(String(periodKey || ''));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!year || month < 1 || month > 12) return null;
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end, periodKey: `${year}-${String(month).padStart(2, '0')}` };
};

const groupPayoutsByPeriod = (payouts) => {
  const map = new Map();
  for (const p of payouts) {
    const key = p.periodKey;
    if (!map.has(key)) {
      map.set(key, {
        periodKey: key,
        periodStart: p.periodStart,
        periodEnd: p.periodEnd,
        payouts: [],
        totalsByCurrency: {},
      });
    }
    const bucket = map.get(key);
    bucket.payouts.push(p);
    const cur = p.currency || 'USD';
    bucket.totalsByCurrency[cur] = (bucket.totalsByCurrency[cur] || 0) + Number(p.amount || 0);
  }
  return Array.from(map.values()).sort((a, b) => (a.periodKey < b.periodKey ? 1 : -1));
};

const earningsForMentor = async (mentorId, periodStart, periodEnd) => {
  const feeRate = getPlatformFeeRate();
  const mentorRate = 1 - feeRate;
  const match = {
    mentor: new mongoose.Types.ObjectId(mentorId),
    mentee: { $ne: null },
    isMegaSession: { $ne: true },
    'payment.status': 'paid',
    status: { $in: ['confirmed', 'completed'] },
  };
  const pipeline = [{ $match: match }];

  if (periodStart && periodEnd) {
    pipeline.push({
      $addFields: {
        _earnAt: { $ifNull: ['$payment.verifiedAt', '$updatedAt'] },
      },
    });
    pipeline.push({
      $match: {
        _earnAt: { $gte: periodStart, $lte: periodEnd },
      },
    });
  }

  pipeline.push({
    $group: {
      _id: { $ifNull: ['$payment.currency', '$price.currency'] },
      gross: { $sum: { $ifNull: ['$payment.amount', '$price.amount'] } },
      mentorShare: {
        $sum: {
          $ifNull: [
            '$payment.mentorPayoutAmount',
            { $multiply: [{ $ifNull: ['$payment.amount', '$price.amount'] }, mentorRate] },
          ],
        },
      },
      platformFees: {
        $sum: {
          $ifNull: [
            '$payment.platformFee',
            { $multiply: [{ $ifNull: ['$payment.amount', '$price.amount'] }, feeRate] },
          ],
        },
      },
      bookingCount: { $sum: 1 },
    },
  });

  const rows = await Booking.aggregate(pipeline);

  return rows.map((r) => ({
    currency: r._id || 'USD',
    gross: Math.round((r.gross || 0) * 100) / 100,
    mentorShare: Math.round((r.mentorShare || 0) * 100) / 100,
    platformFees: Math.round((r.platformFees || 0) * 100) / 100,
    bookingCount: r.bookingCount || 0,
  }));
};

/** Admin: list mentors for payout management */
exports.listMentorsForPayouts = async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const profiles = await MentorProfile.find({})
      .populate('user', 'email role firstName lastName')
      .sort({ fullName: 1 })
      .lean();

    const mentorIds = profiles.map((p) => p.user?._id).filter(Boolean);
    const payoutAgg = await MentorPayout.aggregate([
      { $match: { mentor: { $in: mentorIds } } },
      {
        $group: {
          _id: '$mentor',
          totalPaidRecords: { $sum: 1 },
          lastPaidAt: { $max: '$paidAt' },
        },
      },
    ]);
    const payoutByMentor = Object.fromEntries(
      payoutAgg.map((r) => [String(r._id), r])
    );

    let rows = profiles
      .filter((p) => p.user && p.user.role === 'mentor')
      .map((p) => {
        const stats = payoutByMentor[String(p.user._id)] || {};
        const bankDetails = p.bankDetails || null;
        return {
          profileId: p._id,
          mentorId: p.user._id,
          fullName: p.fullName,
          title: p.title,
          headshot: p.headshot || null,
          email: p.user.email,
          whatsappNumber: p.whatsappNumber || '',
          bankDetails,
          hasBankDetails: Boolean(
            bankDetails?.accountNumber || bankDetails?.iban || bankDetails?.accountTitle
          ),
          lastPaidAt: stats.lastPaidAt || null,
          payoutCount: stats.totalPaidRecords || 0,
        };
      });

    if (q) {
      rows = rows.filter((r) => {
        const hay = `${r.fullName} ${r.title || ''} ${r.email || ''}`.toLowerCase();
        return hay.includes(q);
      });
    }

    res.json({ success: true, mentors: rows, total: rows.length });
  } catch (err) {
    next(err);
  }
};

/** Admin: mentor detail + bank + whatsapp + earnings helpers */
exports.getMentorPayoutDetail = async (req, res, next) => {
  try {
    const { mentorId } = req.params;
    const profile = await MentorProfile.findOne({ user: mentorId })
      .populate('user', 'email role firstName lastName')
      .lean();

    if (!profile || profile.user?.role !== 'mentor') {
      return res.status(404).json({ success: false, message: 'Mentor not found' });
    }

    const periodKey = req.query.periodKey;
    const bounds = periodKey ? periodBoundsFromKey(periodKey) : null;
    const lifetimeEarnings = await earningsForMentor(mentorId);
    const periodEarnings = bounds
      ? await earningsForMentor(mentorId, bounds.start, bounds.end)
      : [];

    const payouts = await MentorPayout.find({ mentor: mentorId })
      .sort({ paidAt: -1 })
      .limit(200)
      .lean();

    const paidTotals = {};
    for (const p of payouts) {
      const cur = p.currency || 'USD';
      paidTotals[cur] = (paidTotals[cur] || 0) + Number(p.amount || 0);
    }

    res.json({
      success: true,
      mentor: {
        profileId: profile._id,
        mentorId: profile.user._id,
        fullName: profile.fullName,
        title: profile.title,
        about: profile.about,
        headshot: profile.headshot || null,
        email: profile.user.email,
        whatsappNumber: profile.whatsappNumber || '',
        bankDetails: profile.bankDetails || null,
      },
      lifetimeEarnings,
      periodEarnings,
      periodKey: bounds?.periodKey || null,
      paidTotalsByCurrency: paidTotals,
      payoutGroups: groupPayoutsByPeriod(payouts),
      payoutCount: payouts.length,
    });
  } catch (err) {
    next(err);
  }
};

/** Admin: record a payout with proof screenshot */
exports.createMentorPayout = async (req, res, next) => {
  try {
    const { mentorId } = req.params;
    const { amount, currency, periodKey, note, paidAt } = req.body;

    const profile = await MentorProfile.findOne({ user: mentorId });
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Mentor not found' });
    }

    const bounds = periodBoundsFromKey(periodKey);
    if (!bounds) {
      return res.status(400).json({
        success: false,
        message: 'A valid payout month (YYYY-MM) is required',
      });
    }

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'A valid payout amount is required' });
    }

    if (!['USD', 'PKR'].includes(currency)) {
      return res.status(400).json({ success: false, message: 'Currency must be USD or PKR' });
    }

    const proofImageUrl = req.file?.cloudinaryUrl;
    if (!proofImageUrl) {
      return res.status(400).json({
        success: false,
        message: 'Payout proof screenshot is required',
      });
    }

    let paidAtDate = paidAt ? new Date(paidAt) : new Date();
    if (Number.isNaN(paidAtDate.getTime())) paidAtDate = new Date();

    const payout = await MentorPayout.create({
      mentor: mentorId,
      mentorProfile: profile._id,
      periodKey: bounds.periodKey,
      periodStart: bounds.start,
      periodEnd: bounds.end,
      amount: Math.round(parsedAmount * 100) / 100,
      currency,
      proofImageUrl,
      note: String(note || '').trim().slice(0, 500),
      paidAt: paidAtDate,
      createdBy: req.user._id || req.user.id,
    });

    res.status(201).json({ success: true, payout });
  } catch (err) {
    next(err);
  }
};

/** Mentor: own payout history */
exports.getMyPayouts = async (req, res, next) => {
  try {
    const mentorId = req.user._id || req.user.id;
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ success: false, message: 'Mentors only' });
    }

    const profile = await MentorProfile.findOne({ user: mentorId }).lean();
    const payouts = await MentorPayout.find({ mentor: mentorId })
      .sort({ paidAt: -1 })
      .limit(200)
      .lean();

    const paidTotals = {};
    for (const p of payouts) {
      const cur = p.currency || 'USD';
      paidTotals[cur] = (paidTotals[cur] || 0) + Number(p.amount || 0);
    }

    const lifetimeEarnings = await earningsForMentor(mentorId);

    res.json({
      success: true,
      mentor: profile
        ? {
            fullName: profile.fullName,
            headshot: profile.headshot || null,
            title: profile.title,
          }
        : null,
      lifetimeEarnings,
      paidTotalsByCurrency: paidTotals,
      payoutGroups: groupPayoutsByPeriod(payouts),
      payoutCount: payouts.length,
    });
  } catch (err) {
    next(err);
  }
};
