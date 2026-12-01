const mongoose = require('mongoose');

/**
 * Offline mentor payout ledger.
 * Each record = one transfer the admin made (with proof screenshot).
 * Multiple records can exist in the same calendar month (e.g. biweekly).
 */
const MentorPayoutSchema = new mongoose.Schema(
  {
    mentor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    mentorProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MentorProfile',
      required: true,
    },
    /** Calendar month key for grouping UI, e.g. "2026-03" */
    periodKey: {
      type: String,
      required: true,
      index: true,
    },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    currency: {
      type: String,
      enum: ['USD', 'PKR'],
      required: true,
    },
    proofImageUrl: {
      type: String,
      required: true,
    },
    note: {
      type: String,
      default: '',
      maxlength: 500,
    },
    paidAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

MentorPayoutSchema.index({ mentor: 1, paidAt: -1 });
MentorPayoutSchema.index({ mentor: 1, periodKey: -1, paidAt: -1 });

module.exports = mongoose.model('MentorPayout', MentorPayoutSchema);
