import React, { useEffect, useState, useRef } from 'react';
import apiClient from '../../api/axiosConfig';
import Button from '../../components/shared/Button';
// import FormInput from '../../components/shared/FormInput';
import { useSelector } from 'react-redux';
import { FaLinkedin, FaTwitter, FaInstagram } from 'react-icons/fa';
import { HiOutlineBriefcase, HiOutlineClock, HiOutlineUsers, HiOutlineHeart, HiOutlineChatBubbleBottomCenterText, HiOutlineBuildingLibrary, HiOutlinePhone } from 'react-icons/hi2';
import { CiGlobe } from "react-icons/ci";
import toast from 'react-hot-toast';
import Toast from '../../components/shared/Toast';
import { bookingService, paymentService } from '../../api';
import Seo from '../../components/seo/Seo';
import MainLayout from '../../components/layout/MainLayout';
import { normalizeIban, validateIban } from '../../utils/iban';

const formatSupportWhatsAppDisplay = (raw) => {
  const digits = String(raw || '923196943953').replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length >= 12) {
    return `+${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return digits ? `+${digits}` : '+92 319 6943953';
};

const initialBankDetails = {
  accountTitle: '',
  bankName: '',
  accountNumber: '',
  iban: '',
  branch: '',
};

const initialState = {
  fullName: '',
  title: '',
  about: '',
  idealMentee: '',
  topics: [''],
  sessionDurations: [],
  languages: [],
  donationInfo: '',
  funFact: '',
  headshot: '',
  socialLinks: { linkedin: '', twitter: '', instagram: '' },
  bankDetails: { ...initialBankDetails },
  whatsappNumber: '',
};

const RequiredMark = () => <span className="text-red-500 ml-0.5" aria-hidden="true">*</span>;

const currencyOptions = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
];

const languageOptions = [
  'English',
  'Urdu',
  'Hindi',
  'Punjabi',
  'Sindhi',
  'Pashto',
  'Balochi',
  'Saraiki',
  'Kashmiri',
  'Arabic',
  'Persian (Farsi)',
  'Turkish',
  'Chinese (Mandarin)',
  'Bengali',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Gujarati',
  'Marathi',
  'French',
  'German',
  'Spanish',
  'Russian',
  'Japanese',
  'Korean',
  'Malay',
  'Indonesian',
  'Portuguese',
  'Italian',
  'Other'
];

const MentorProfileForm = () => {
  const [form, setForm] = useState(initialState);
  const [sessionOptions, setSessionOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [selectedLanguages, setSelectedLanguages] = useState([]);
  const [supportWhatsApp, setSupportWhatsApp] = useState('923196943953');
  const fileInputRef = useRef();
  const { user } = useSelector(state => state.auth);

  useEffect(() => {
    const fetchDurationOptions = async () => {
      try {
        const response = await bookingService.getDurationOptions();
        const options = (response.durations || []).map((entry) => ({
          duration: entry.label,
          label: entry.label,
        }));
        setSessionOptions(options);
      } catch {
        setSessionOptions([]);
      }
    };

    const fetchSupportContact = async () => {
      try {
        const response = await paymentService.getBankDetails();
        const number = response?.bankDetails?.whatsappSupportNumber;
        if (number) setSupportWhatsApp(String(number).replace(/\D/g, ''));
      } catch {
        // keep fallback used elsewhere in the app
      }
    };

    fetchDurationOptions();
    fetchSupportContact();
  }, []);

  useEffect(() => {
    // Prefill form
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get('/mentor/my-profile');
        if (res.data && res.data.data) {
          const profileData = res.data.data;
          
          // Convert API sessionDurations format to form format
          const formattedSessionDurations = profileData.sessionDurations?.map(session => ({
            duration: session.duration,
            price: session.priceUSD?.toString() || '',
            currency: 'USD'
          })) || [];
          
          setForm({ 
            ...initialState, 
            ...profileData, 
            topics: profileData.topics?.length ? profileData.topics : [''],
            sessionDurations: formattedSessionDurations,
            socialLinks: {
              ...initialState.socialLinks,
              ...(profileData.socialLinks || {}),
            },
            bankDetails: {
              ...initialBankDetails,
              ...(profileData.bankDetails || {}),
            },
            whatsappNumber: profileData.whatsappNumber || '',
          });
          setImagePreview(profileData.headshot);
          setSelectedLanguages(profileData.languages || []);
        }
      } catch (e) {
        toast.error('Could not load profile');
      } finally {
        setLoading(false);
      }
    };
    if (user?.role === 'mentor') fetchProfile();
  }, [user]);

  const handleChange = e => {
    const { name, value } = e.target;
    if (name.startsWith('socialLinks.')) {
      setForm(f => ({ ...f, socialLinks: { ...f.socialLinks, [name.split('.')[1]]: value } }));
    } else if (name.startsWith('bankDetails.')) {
      setForm(f => ({ ...f, bankDetails: { ...f.bankDetails, [name.split('.')[1]]: value } }));
    } else {
      setForm(f => ({ ...f, [name]: value }));
    }
  };

  const hasProfilePicture = () => {
    if (form.headshot instanceof File) return true;
    if (typeof form.headshot === 'string' && form.headshot.trim()) return true;
    if (imagePreview && typeof imagePreview === 'string' && imagePreview.trim()) return true;
    return false;
  };

  const validateMandatoryFields = () => {
    if (!hasProfilePicture()) {
      return 'Profile Picture is mandatory';
    }

    if (!form.sessionDurations.length) {
      return 'Session Details is mandatory';
    }

    for (const session of form.sessionDurations) {
      const price = Number(session.price);
      if (!Number.isFinite(price) || price <= 0) {
        return `Session price for ${session.duration} is mandatory`;
      }
      if (!session.currency) {
        return `Session currency for ${session.duration} is mandatory`;
      }
    }

    const bank = form.bankDetails || {};
    if (!String(bank.accountTitle || '').trim()) {
      return 'Account Title is mandatory';
    }
    if (!String(bank.bankName || '').trim()) {
      return 'Bank Name is mandatory';
    }
    if (!String(bank.accountNumber || '').trim()) {
      return 'Account Number is mandatory';
    }
    const ibanCheck = validateIban(bank.iban);
    if (!ibanCheck.valid) {
      return ibanCheck.reason || 'Invalid IBAN number';
    }

    const whatsappDigits = String(form.whatsappNumber || '').replace(/\D/g, '');
    if (!whatsappDigits || whatsappDigits.length < 10 || whatsappDigits.length > 15) {
      return 'WhatsApp Number is mandatory';
    }

    return null;
  };

  const handleTopicChange = (idx, value) => {
    setForm(f => {
      const topics = [...f.topics];
      topics[idx] = value;
      return { ...f, topics };
    });
  };

  const addTopic = () => {
    if (form.topics.length < 8) setForm(f => ({ ...f, topics: [...f.topics, ''] }));
  };
  const removeTopic = idx => {
    if (form.topics.length > 1) setForm(f => ({ ...f, topics: f.topics.filter((_, i) => i !== idx) }));
  };

const handleSessionChange = (duration, checked) => {
  setForm(prev => {
    let sessions = [...prev.sessionDurations];

    if (checked) {
      if (!sessions.some(s => s.duration === duration)) {
        sessions.push({
          duration,
          price: '',
          currency: 'USD'
        });
      }
    } else {
      sessions = sessions.filter(s => s.duration !== duration);
    }

    return { ...prev, sessionDurations: sessions };
  });
};


const handleSessionPrice = (duration, field, value) => {
  setForm(prev => ({
    ...prev,
    sessionDurations: prev.sessionDurations.map(session =>
      session.duration === duration
        ? { ...session, [field]: value }
        : session
    ),
  }));
};



  const handleLanguages = e => {
    const opts = Array.from(e.target.selectedOptions).map(o => o.value);
    setForm(f => ({ ...f, languages: opts }));
  };

  const handleLanguageToggle = (language) => {
    setSelectedLanguages(prev => prev.filter(l => l !== language));
    setForm(f => ({ ...f, languages: f.languages.filter(l => l !== language) }));
  };

  const handleImage = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const { compressHeadshot } = await import('../../utils/compressImage');
      const compressed = await compressHeadshot(file);
      setForm(f => ({ ...f, headshot: compressed }));
      setImagePreview(URL.createObjectURL(compressed));
    } catch {
      setForm(f => ({ ...f, headshot: file }));
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (form.about.split(' ').length > 120) {
      toast.error('About section must be 120 words or less');
      return;
    }

    const mandatoryError = validateMandatoryFields();
    if (mandatoryError) {
      toast.error(mandatoryError);
      return;
    }
    
    const loadingToast = toast.loading('Saving profile...');
    
    try {
      setLoading(true);
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'topics' || k === 'languages') {
          v.forEach(val => fd.append(k, val));
        } else if (k === 'sessionDurations') {
          fd.append('sessionDurations', JSON.stringify(v));
        } else if (k === 'bankDetails') {
          const bankPayload = {
            ...(v || initialBankDetails),
            iban: normalizeIban(v?.iban),
          };
          fd.append('bankDetails', JSON.stringify(bankPayload));
        } else if (k === 'socialLinks') {
          Object.entries(v).forEach(([sk, sv]) => fd.append(`socialLinks[${sk}]`, sv));
        } else if (k === 'headshot' && v instanceof File) {
          fd.append('headshot', v);
        } else if (k === 'headshot' && typeof v === 'string' && v) {
          fd.append('headshot', v);
        } else if (k !== 'headshot') {
          fd.append(k, v);
        }
      });
      await apiClient.post('/mentor/profile', fd, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      toast.success('Profile saved successfully!', { id: loadingToast });
    } catch (e) {
      const apiMessage = e.response?.data?.message || e.message;
      toast.error(apiMessage || 'Could not save profile. Please try again.', { id: loadingToast });
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <Seo
        title="Mentor Profile Settings | Mentorick"
        description="Edit your public mentor profile on Mentorick."
        canonical="/profile/edit"
        noindex
      />
      <Toast />
      <div className="w-full px-8 py-6">
        <h1 className="text-2xl font-bold text-primary-500 mb-1">Profile Settings</h1>
        <p className="text-gray-500 mb-8">Please fill in the details below. This is what mentees will see on your public mentor profile.</p>
        
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Profile Picture and Basic Info Section */}
          <div className="flex gap-8 items-start">
            {/* Profile Picture */}
            <div className="flex flex-col items-center">
              <p className="text-sm font-medium text-gray-700 mb-2">
                Profile Picture
                <RequiredMark />
              </p>
              <div className="relative w-40 h-40 rounded-full overflow-hidden bg-gray-100 mb-4">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-purple-400 to-blue-500 flex items-center justify-center">
                    <span className="text-white text-3xl font-bold">
                      {form.fullName ? form.fullName.charAt(0).toUpperCase() : 'U'}
                    </span>
                  </div>
                )}
                {/* <div className="absolute bottom-3 right-3 w-8 h-8 bg-green-500 rounded-full border-3 border-white flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div> */}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-sm text-primary-600 hover:text-primary-700 mb-1"
              >
                Choose File
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImage}
                accept="image/*"
                className="hidden"
              />
              <button
                type="button"
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Preview
              </button>
            </div>

            {/* Basic Info and About Section */}
            <div className="flex-1 space-y-6">
              {/* Name and Title */}
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
                  <input
                    type="text"
                    name="fullName"
                    value={form.fullName}
                    onChange={handleChange}
                    className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter your full name"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Professional Title</label>
                  <input
                    type="text"
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="(E.g. Serial Entrepreneur | CEO XYZ  | Brand Strategist | Ex-Google | 3x Founder)"
                    required
                  />
                </div>
              </div>

              {/* About Section */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  About You <span className="text-gray-400 text-xs">(max 120 words)</span>
                </label>
                <textarea
                  name="about"
                  value={form.about}
                  onChange={handleChange}
                  rows={4}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                  placeholder="World already knows but would be awesome to write here about who you are, what you've built, achieved, or are known for. Include credibility points — e.g. companies founded, investments, exits, awards, publications, etc. Add something human at the end if you like (e.g. what drives you, what excites you, or something personal)"
                  maxLength={120 * 8}
                  required
                />
              </div>
            </div>
          </div>

          {/* Two Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Column */}
            <div className="space-y-8">
              {/* Areas of Expertise */}
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-2 mb-4">
                  <HiOutlineBriefcase className="w-5 h-5 text-primary-500" />
                  <h3 className="text-lg font-semibold text-gray-900">Areas of Expertise</h3>
                </div>
                <div className="space-y-3">
                  <input
                    type="text"
                    placeholder="Please list 4–8 topics you are open to mentoring on"
                    className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && e.target.value.trim()) {
                        e.preventDefault();
                        const newTopic = e.target.value.trim();
                        if (!form.topics.includes(newTopic) && form.topics.length < 8) {
                          setForm(f => ({ ...f, topics: [...f.topics.filter(t => t), newTopic] }));
                        }
                        e.target.value = '';
                      }
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    {form.topics.filter(topic => topic.trim()).map((topic, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 bg-primary-100 text-primary-700 px-3 py-1 rounded-full text-sm"
                      >
                        {topic}
                        <button
                          type="button"
                          onClick={() => removeTopic(idx)}
                          className="text-primary-500 hover:text-primary-700 ml-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Session Details */}
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-2 mb-4">
                  <HiOutlineClock className="w-5 h-5 text-primary-500" />
                  <h3 className="text-lg font-semibold text-gray-900">
                    Session Details
                    <RequiredMark />
                  </h3>
                </div>
                <p className="text-xs text-gray-500 mb-3">
                  Select at least one duration and set a price for each selected option.
                </p>
                <div className="space-y-3">
                  {sessionOptions.map(option => {
                    const isSelected = form.sessionDurations.some(s => s.duration === option.duration);
                    const session = form.sessionDurations.find(s => s.duration === option.duration) || {};
                    
                    return (
                      <div key={option.duration} className="flex items-center gap-4">
                        <label className="flex items-center gap-2 cursor-pointer min-w-[80px]">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => handleSessionChange(option.duration, e.target.checked)}
                            className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                          />
                          <span className="text-gray-700">{option.label}</span>
                        </label>
                        {isSelected && (
                          <div className="flex items-center gap-2">
                            <select 
                              className="border border-gray-300 rounded px-3 py-1 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                              value={session.currency || 'USD'}
                              onChange={(e) => handleSessionPrice(option.duration, 'currency', e.target.value)}
                            >
                              {currencyOptions.map(currency => (
                                <option key={currency.code} value={currency.code}>
                                  {currency.code}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              placeholder="Amount"
                              value={session.price || ''}
                              onChange={(e) => handleSessionPrice(option.duration, 'price', e.target.value)}
                              className="border border-gray-300 rounded px-3 py-1 w-24 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                              min="0.01"
                              step="0.01"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Languages */}
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-2 mb-4">
                  <CiGlobe className="w-5 h-5 text-primary-500" />
                  <h3 className="text-lg font-semibold text-gray-900">Languages</h3>
                </div>
                <div className="space-y-3">
                  <select
                    className="w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value && !selectedLanguages.includes(e.target.value)) {
                        const newLanguages = [...selectedLanguages, e.target.value];
                        setSelectedLanguages(newLanguages);
                        setForm(f => ({ ...f, languages: newLanguages }));
                      }
                    }}
                  >
                    <option value="" disabled>Select languages you speak</option>
                    {languageOptions.map(lang => (
                      <option key={lang} value={lang}>{lang}</option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-2">
                    {selectedLanguages.map((language, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 bg-primary-100 text-primary-700 px-3 py-1 rounded-full text-sm"
                      >
                        {language}
                        <button
                          type="button"
                          onClick={() => handleLanguageToggle(language)}
                          className="text-primary-500 hover:text-primary-700 ml-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-8">
              {/* Who You Work Best With */}
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-2 mb-4">
                  <HiOutlineUsers className="w-5 h-5 text-primary-500" />
                  <h3 className="text-lg font-semibold text-gray-900">Who You Work Best With</h3>
                </div>
                <textarea
                  name="idealMentee"
                  value={form.idealMentee}
                  onChange={handleChange}
                  rows={3}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                  placeholder="Describe your ideal mentee (e.g. early-stage founders, solopreneurs scaling past 1 crore, creatives building global agencies, etc.)"
                />
              </div>

              {/* For the Greater Good */}
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-2 mb-4">
                  <HiOutlineHeart className="w-5 h-5 text-primary-500" />
                  <h3 className="text-lg font-semibold text-gray-900">For the Greater Good</h3>
                </div>
                <textarea
                  name="donationInfo"
                  value={form.donationInfo}
                  onChange={handleChange}
                  rows={3}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                  placeholder="This entails whether you’ll be donating some share of your session earnings to any charitable causes. (e.g., 30% of the proceeds will be donated to The Citizens Foundation)"
                />
              </div>

              {/* Fun Fact / Quote */}
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-2 mb-4">
                  <HiOutlineChatBubbleBottomCenterText className="w-5 h-5 text-primary-500" />
                  <h3 className="text-lg font-semibold text-gray-900">Fun Fact / Quote</h3>
                </div>
                <textarea
                  name="funFact"
                  value={form.funFact}
                  onChange={handleChange}
                  rows={3}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                  placeholder="Something human or unique that gives your profile personality."
                />
              </div>
            </div>
          </div>

          {/* Bank Account Details — full width so it doesn’t leave a dead column */}
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center gap-2 mb-2">
              <HiOutlineBuildingLibrary className="w-5 h-5 text-primary-500" />
              <h3 className="text-lg font-semibold text-gray-900">
                Bank Account Details
                <RequiredMark />
              </h3>
            </div>
            <p className="text-xs text-gray-500 mb-4">
              Used for offline mentor payouts. Not shown on your public profile.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Account Title
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  name="bankDetails.accountTitle"
                  value={form.bankDetails?.accountTitle || ''}
                  onChange={handleChange}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Name on the bank account"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Bank Name
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  name="bankDetails.bankName"
                  value={form.bankDetails?.bankName || ''}
                  onChange={handleChange}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="e.g. HBL, Meezan, Chase"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Account Number
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  name="bankDetails.accountNumber"
                  value={form.bankDetails?.accountNumber || ''}
                  onChange={handleChange}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Bank account number"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Branch
                </label>
                <input
                  type="text"
                  name="bankDetails.branch"
                  value={form.bankDetails?.branch || ''}
                  onChange={handleChange}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Branch name or code (optional)"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  IBAN
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  name="bankDetails.iban"
                  value={form.bankDetails?.iban || ''}
                  onChange={handleChange}
                  onBlur={(e) => {
                    const normalized = normalizeIban(e.target.value);
                    if (normalized !== e.target.value) {
                      setForm((f) => ({
                        ...f,
                        bankDetails: { ...f.bankDetails, iban: normalized },
                      }));
                    }
                  }}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="e.g. PK36SCBL0000001123456702"
                  autoComplete="off"
                  spellCheck={false}
                />
                <p className="mt-1.5 text-xs text-gray-500">
                  Enter a valid IBAN (spaces are fine).
                </p>
              </div>
            </div>
            <div className="mt-5 rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900 leading-relaxed">
              <p className="font-medium mb-1">Important</p>
              <p>
                If you need to change or edit your bank account number/details, you must inform
                Mentorick at least <span className="font-semibold">30 days in advance</span> via{' '}
                <a
                  href="mailto:contact@mentorick.com"
                  className="font-medium text-primary-700 hover:underline"
                >
                  contact@mentorick.com
                </a>
                {' '}or WhatsApp{' '}
                <a
                  href={`https://wa.me/${supportWhatsApp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary-700 hover:underline"
                >
                  {formatSupportWhatsAppDisplay(supportWhatsApp)}
                </a>
                .
              </p>
            </div>
          </div>

          {/* Private WhatsApp for Mentorick support */}
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center gap-2 mb-2">
              <HiOutlinePhone className="w-5 h-5 text-primary-500" />
              <h3 className="text-lg font-semibold text-gray-900">
                WhatsApp Number
                <RequiredMark />
              </h3>
            </div>
            <p className="text-xs text-gray-500 mb-4">
              Private contact for Mentorick support (payment screenshots and payout follow-ups).
              Not shown on your public profile.
            </p>
            <div className="max-w-md">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Personal WhatsApp
                <RequiredMark />
              </label>
              <input
                type="tel"
                name="whatsappNumber"
                value={form.whatsappNumber || ''}
                onChange={handleChange}
                className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="e.g. +92 300 1234567"
                autoComplete="tel"
              />
            </div>
          </div>

          {/* Social Links */}
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Social Links</h3>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <FaLinkedin className="w-6 h-6 text-primary-500" />
                <input
                  type="url"
                  name="socialLinks.linkedin"
                  value={form.socialLinks.linkedin}
                  onChange={handleChange}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="LinkedIn profile URL"
                />
              </div>
              <div className="flex items-center gap-3">
                <FaTwitter className="w-6 h-6 text-primary-500" />
                <input
                  type="url"
                  name="socialLinks.twitter"
                  value={form.socialLinks.twitter}
                  onChange={handleChange}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Twitter profile URL"
                />
              </div>
              <div className="flex items-center gap-3">
                <FaInstagram className="w-6 h-6 text-primary-500" />
                <input
                  type="url"
                  name="socialLinks.instagram"
                  value={form.socialLinks.instagram}
                  onChange={handleChange}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Instagram profile URL"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 pt-6 border-t border-gray-200">
            <Button
              type="submit"
              loading={loading}
              className="bg-primary-500 hover:bg-primary-600 text-white font-medium py-3 px-8 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save Profile'}
            </Button>
            <button
              type="button"
              className="px-6 py-3 text-gray-600 font-medium hover:text-gray-800 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </MainLayout>
  );
};

export default MentorProfileForm;
