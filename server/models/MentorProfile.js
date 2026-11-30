const mongoose = require('mongoose');


const HourSlotSchema = new mongoose.Schema({
  hour: {
    type: Number,
    required: true,
    min: 0,
    max: 23
  }
}, { _id: false });


const WeeklyAvailabilitySchema = new mongoose.Schema({
  dayOfWeek: {
    type: Number,
    required: true,
    min: 0, // Sunday
    max: 6  // Saturday
  },
  slots: {
    type: [HourSlotSchema],
    validate: v => v.length > 0
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { _id: false });


const DateAvailabilitySchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true
  },
  slots: {
    type: [HourSlotSchema],
    validate: v => v.length > 0
  }
}, { _id: false });


const UnavailabilitySchema = new mongoose.Schema({
  from: {
    type: Date,
    required: true
  },
  to: {
    type: Date,
    required: true
  },
  reason: {
    type: String
  }
}, { _id: false });

const MentorProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  fullName: { type: String, required: true },
  title: { type: String, required: true },
  about: { type: String, required: true, maxlength: 120 * 8 }, // 120 words max (approx)
  idealMentee: { type: String },
  topics: [{ type: String, required: true }], // 4-8 items
  sessionDurations: [
    {
      duration: { type: String, required: true },
      priceUSD: { type: Number, required: true },
      pricePKR: { type: Number, required: true }
    }
  ],
  languages: [{ type: String, required: true }],
  donationInfo: { type: String },
  funFact: { type: String },
  headshot: { type: String }, // image file path or URL
  socialLinks: {
    linkedin: { type: String },
    twitter: { type: String },
    instagram: { type: String }
  },

  /** Mentor payout bank details (private — strip from public profile responses) */
  bankDetails: {
    accountTitle: { type: String, default: '' },
    bankName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    iban: { type: String, default: '' },
    branch: { type: String, default: '' },
  },

  /** Private WhatsApp for Mentorick support (payout SS / ops) — not on public profile */
  whatsappNumber: {
    type: String,
    default: '',
  },

  timezone: {
    type: String,
    required: true,
    default: 'Asia/Karachi'
  },

  availability: {
    weekly: {
      type: [WeeklyAvailabilitySchema],
      default: []
    },
    specificDates: {
      type: [DateAvailabilitySchema],
      default: []
    },
    unavailability: {
      type: [UnavailabilitySchema],
      default: []
    }
  },

  isAvailableForBooking: {
    type: Boolean,
    default: true
  },

  averageRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
  },
  reviewCount: {
    type: Number,
    default: 0,
    min: 0,
  },

  /** Admin-curated homepage / mentors slider (max 10 enforced in controller) */
  isFeatured: {
    type: Boolean,
    default: false,
    index: true,
  },
  featuredAt: {
    type: Date,
    default: null,
  },

}, { timestamps: true });


module.exports = mongoose.model('MentorProfile', MentorProfileSchema);
