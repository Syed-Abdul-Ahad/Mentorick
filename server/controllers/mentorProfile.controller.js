const MentorProfile = require('../models/MentorProfile');
const { normalizeIban, validateIban } = require('../utils/iban');
const User = require('../models/User');

const {
  isValidDuration,
  formatDurationLabel,
  parseDurationMinutes,
  ALL_DURATIONS,
} = require('../utils/booking');

// Currency conversion function using real-time rates
async function convertCurrency(amount, fromCurrency, toCurrency) {
  try {
    // Use a free exchange rate API
    const response = await fetch(`https://api.exchangerate-api.com/v4/latest/${fromCurrency}`);
    
    if (!response.ok) {
      throw new Error('Failed to fetch exchange rates');
    }
    
    const data = await response.json();
    const rate = data.rates[toCurrency];
    
    if (!rate) {
      throw new Error(`Exchange rate not found for ${fromCurrency} to ${toCurrency}`);
    }
    
    return parseFloat((amount * rate).toFixed(2));
  } catch (error) {
    console.error('Currency conversion error:', error);
    
    // Fallback conversion rates (approximate)
    const fallbackRates = {
      'USD-PKR': 280,
      'PKR-USD': 0.0036,
      'EUR-USD': 1.18,
      'USD-EUR': 0.85,
      'EUR-PKR': 330,
      'PKR-EUR': 0.003
    };
    
    const rateKey = `${fromCurrency}-${toCurrency}`;
    const fallbackRate = fallbackRates[rateKey];
    
    if (fallbackRate) {
      return parseFloat((amount * fallbackRate).toFixed(2));
    }
    
    return amount; // Return original amount if no conversion available
  }
}

// Get both USD and PKR prices from any currency
async function getBothCurrencies(amount, originalCurrency) {
  let usdAmount, pkrAmount;

  if (originalCurrency === 'USD') {
    usdAmount = parseFloat(amount);
    pkrAmount = await convertCurrency(amount, 'USD', 'PKR');
  } else if (originalCurrency === 'PKR') {
    pkrAmount = parseFloat(amount);
    usdAmount = await convertCurrency(amount, 'PKR', 'USD');
  } else {
    // Convert from other currency to both USD and PKR
    usdAmount = await convertCurrency(amount, originalCurrency, 'USD');
    pkrAmount = await convertCurrency(amount, originalCurrency, 'PKR');
  }

  return {
    usd: Math.round(usdAmount * 100) / 100, // Round to 2 decimal places
    pkr: Math.round(pkrAmount)
  };
}

// Create or update mentor profile
exports.createOrUpdateMentorProfile = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const data = req.body;
    let headshotUrl = req.body.headshot;
    if (req.file?.cloudinaryUrl) {
      headshotUrl = req.file.cloudinaryUrl;
    }

    // Process session durations with real-time currency conversion
    let processedSessionDurations = [];
    if (data.sessionDurations) {
      const sessionData = typeof data.sessionDurations === 'string'
        ? JSON.parse(data.sessionDurations)
        : data.sessionDurations;
      
      // Convert each session duration to both USD and PKR
      for (const session of sessionData) {
        const durationMinutes = parseDurationMinutes(session.duration);
        if (!isValidDuration(durationMinutes)) {
          return res.status(400).json({
            message: `Invalid session duration: ${session.duration}. Supported durations are ${ALL_DURATIONS.join(', ')} minutes.`,
          });
        }

        const convertedPrices = await getBothCurrencies(session.price, session.currency);
        processedSessionDurations.push({
          duration: formatDurationLabel(durationMinutes),
          priceUSD: convertedPrices.usd,
          pricePKR: convertedPrices.pkr
        });
      }
    }

    if (!processedSessionDurations.length) {
      return res.status(400).json({ message: 'Session Details is mandatory' });
    }

    let bankDetails = data.bankDetails;
    if (typeof bankDetails === 'string') {
      try {
        bankDetails = JSON.parse(bankDetails);
      } catch {
        bankDetails = {};
      }
    }
    bankDetails = bankDetails && typeof bankDetails === 'object' ? bankDetails : {};
    const ibanCheck = validateIban(bankDetails.iban);
    if (!ibanCheck.valid) {
      return res.status(400).json({ message: ibanCheck.reason || 'Invalid IBAN number' });
    }

    const normalizedBank = {
      accountTitle: String(bankDetails.accountTitle || '').trim(),
      bankName: String(bankDetails.bankName || '').trim(),
      accountNumber: String(bankDetails.accountNumber || '').trim(),
      iban: ibanCheck.normalized || normalizeIban(bankDetails.iban),
      branch: String(bankDetails.branch || '').trim(),
    };

    if (!normalizedBank.accountTitle) {
      return res.status(400).json({ message: 'Account Title is mandatory' });
    }
    if (!normalizedBank.bankName) {
      return res.status(400).json({ message: 'Bank Name is mandatory' });
    }
    if (!normalizedBank.accountNumber) {
      return res.status(400).json({ message: 'Account Number is mandatory' });
    }

    const whatsappNumber = String(data.whatsappNumber || '').trim();
    const whatsappDigits = whatsappNumber.replace(/\D/g, '');
    if (!whatsappDigits || whatsappDigits.length < 10 || whatsappDigits.length > 15) {
      return res.status(400).json({ message: 'WhatsApp Number is mandatory' });
    }

    // Keep existing headshot when no new upload / URL provided
    const existingProfile = await MentorProfile.findOne({ user: userId }).select('headshot');
    if (!headshotUrl && existingProfile?.headshot) {
      headshotUrl = existingProfile.headshot;
    }
    if (!headshotUrl) {
      return res.status(400).json({ message: 'Profile Picture is mandatory' });
    }

    // Safely destructure only allowed fields - EXPLICITLY EXCLUDE availability
    const {
      fullName,
      title,
      about,
      idealMentee,
      topics,
      languages,
      donationInfo,
      funFact,
      socialLinks,
      timezone
    } = data;

    const profileData = {
      user: userId,
      headshot: headshotUrl,
      fullName,
      title,
      about,
      idealMentee,
      topics: Array.isArray(topics) ? topics : (topics ? [topics] : []),
      languages: Array.isArray(languages) ? languages : (languages ? [languages] : []),
      sessionDurations: processedSessionDurations,
      donationInfo,
      funFact,
      socialLinks,
      timezone,
      bankDetails: normalizedBank,
      whatsappNumber,
      // availability is NEVER included here - managed by dedicated endpoints
    };
    
    let profile = await MentorProfile.findOneAndUpdate(
      { user: userId },
      profileData,
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
};

const toPublicMentorProfile = (profile) => {
  if (!profile) return profile;
  const obj = profile.toObject ? profile.toObject() : { ...profile };
  delete obj.bankDetails;
  delete obj.whatsappNumber;
  return obj;
};

// Get mentor profile by ID (public)
exports.getMentorProfileById = async (req, res, next) => {
  try {
    const profile = await MentorProfile.findOne({ user: req.params.id }).populate('user', 'role');
    if (!profile) return res.status(404).json({ success: false, message: 'Mentor profile not found' });
    res.json({ success: true, data: toPublicMentorProfile(profile) });
  } catch (err) {
    next(err);
  }
};

// Get logged-in mentor's profile
exports.getMyMentorProfile = async (req, res, next) => {
  try {
    const profile = await MentorProfile.findOne({ user: req.user._id });
    if (!profile) return res.status(404).json({ success: false, message: 'Profile not found' });

    res.json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
};

const MAX_FEATURED_MENTORS = 10;

// Get all mentor profiles (public). Optional ?featured=true for admin-curated list.
exports.getAllMentorProfiles = async (req, res, next) => {
  try {
    const featuredOnly = req.query.featured === 'true' || req.query.featured === '1';
    const filter = featuredOnly ? { isFeatured: true } : {};
    const sort = featuredOnly
      ? { featuredAt: -1, createdAt: -1 }
      : { createdAt: -1 };

    const profiles = await MentorProfile.find(filter)
      .select('-bankDetails -whatsappNumber')
      .populate('user', 'role')
      .sort(sort);

    res.json({ success: true, data: profiles });
  } catch (err) {
    next(err);
  }
};

// Admin: toggle featured flag (max MAX_FEATURED_MENTORS)
exports.setMentorFeatured = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isFeatured } = req.body;

    if (typeof isFeatured !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isFeatured (boolean) is required',
      });
    }

    const profile = await MentorProfile.findById(id);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Mentor profile not found' });
    }

    if (isFeatured && !profile.isFeatured) {
      const featuredCount = await MentorProfile.countDocuments({ isFeatured: true });
      if (featuredCount >= MAX_FEATURED_MENTORS) {
        return res.status(400).json({
          success: false,
          message: `You can feature at most ${MAX_FEATURED_MENTORS} mentors. Unfeature one first.`,
        });
      }
      profile.isFeatured = true;
      profile.featuredAt = new Date();
    } else if (!isFeatured && profile.isFeatured) {
      profile.isFeatured = false;
      profile.featuredAt = null;
    }

    await profile.save();
    await profile.populate('user', 'role');

    const featuredCount = await MentorProfile.countDocuments({ isFeatured: true });

    res.json({
      success: true,
      data: profile,
      featuredCount,
      maxFeatured: MAX_FEATURED_MENTORS,
    });
  } catch (err) {
    next(err);
  }
};
