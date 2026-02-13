import { useState } from 'react';
import { User, Calendar, Activity, Ruler, Weight, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import { selfDecodeAPI } from '../../services/selfdecode';

const ETHNICITY_OPTIONS = [
  { value: '', label: 'Select ethnicity (optional)' },
  { value: 'East Asian', label: 'East Asian' },
  { value: 'African American', label: 'African American' },
  { value: 'Latino (e.g. Mexican, Peruvian, Colombian)', label: 'Latino (e.g. Mexican, Peruvian, Colombian)' },
  { value: 'White or European', label: 'White or European' },
  { value: 'Native American', label: 'Native American' },
  { value: 'Other', label: 'Other' },
  { value: 'Sub-Saharan African', label: 'Sub-Saharan African' },
  { value: 'Ashkenazi Jewish', label: 'Ashkenazi Jewish' },
  { value: 'Middle Eastern (eg. Arab, Turkish, Persian, or Non-Ashkenazi Jewish)', label: 'Middle Eastern (eg. Arab, Turkish, Persian, or Non-Ashkenazi Jewish)' },
  { value: 'Central Asian (e.g. Kazakh, Kyrgyz, Afghan)', label: 'Central Asian (e.g. Kazakh, Kyrgyz, Afghan)' },
  { value: 'South Asian (e.g. Indian, Pakistani, Bangladeshi, Nepali)', label: 'South Asian (e.g. Indian, Pakistani, Bangladeshi, Nepali)' },
  { value: 'Southeast Asian (e.g. Indonesian, Thai, Khmer)', label: 'Southeast Asian (e.g. Indonesian, Thai, Khmer)' },
  { value: 'Filipino, Polynesian (including Hawaiian), or Malagasy', label: 'Filipino, Polynesian (including Hawaiian), or Malagasy' },
  { value: 'Melanesian (e.g. Indigenous Australian, Papuan, Fijian)', label: 'Melanesian (e.g. Indigenous Australian, Papuan, Fijian)' },
];

interface ProfileSetupFormProps {
  onComplete: () => void;
}

export function ProfileSetupForm({ onComplete }: ProfileSetupFormProps) {
  const { user, userProfile } = useAuth();
  const { showSuccess, showError } = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  console.log('ProfileSetupForm - Environment check:', {
    hasSupabaseUrl: !!import.meta.env.VITE_SUPABASE_URL,
    hasSupabaseKey: !!import.meta.env.VITE_SUPABASE_ANON_KEY,
    hasSelfDecodeUrl: !!import.meta.env.VITE_SELFDECODE_API_BASE_URL,
    hasSelfDecodeClientId: !!import.meta.env.VITE_SELFDECODE_CLIENT_ID,
    hasSelfDecodeSecret: !!import.meta.env.VITE_SELFDECODE_CLIENT_SECRET,
    selfDecodeUrl: import.meta.env.VITE_SELFDECODE_API_BASE_URL,
  });

  const [formData, setFormData] = useState({
    name: userProfile?.full_name || '',
    email: userProfile?.email || user?.email || '',
    sex: '' as 'Male' | 'Female' | '',
    birth_year: new Date().getFullYear() - 30,
    birth_month: undefined as number | undefined,
    birth_day: undefined as number | undefined,
    ethnicity: '',
    secondary_ethnicity: '',
    height: undefined as number | undefined,
    weight: undefined as number | undefined,
  });

  const handleChange = (field: string, value: string | number | undefined) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.sex) {
      setError('Please select your biological sex');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const profileData: any = {
        name: formData.name,
        email: formData.email,
        sex: formData.sex,
        birth_year: formData.birth_year,
      };

      if (formData.birth_month) profileData.birth_month = formData.birth_month;
      if (formData.birth_day) profileData.birth_day = formData.birth_day;
      if (formData.ethnicity && formData.ethnicity.trim()) profileData.ethnicity = formData.ethnicity.trim();
      if (formData.secondary_ethnicity && formData.secondary_ethnicity.trim()) profileData.secondary_ethnicity = formData.secondary_ethnicity.trim();
      if (formData.height) profileData.height = formData.height;
      if (formData.weight) profileData.weight = formData.weight;

      console.log('Submitting profile data:', profileData);
      console.log('User ID:', user?.id);

      const apiResponse = await selfDecodeAPI.createProfile(profileData);
      console.log('Received API response:', apiResponse);

      await supabase.from('selfdecode_profiles').insert({
        user_id: user!.id,
        selfdecode_profile_id: apiResponse.id,
        name: formData.name,
        email: formData.email,
        sex: formData.sex,
        birth_year: formData.birth_year,
        birth_month: formData.birth_month,
        birth_day: formData.birth_day,
        ethnicity: formData.ethnicity || null,
        secondary_ethnicity: formData.secondary_ethnicity || null,
        height: formData.height,
        weight: formData.weight,
      });

      showSuccess('Profile created successfully!');
      onComplete();
    } catch (err) {
      console.error('Profile creation error (full details):', err);

      let errorMessage = 'Failed to create profile';
      if (err instanceof Error) {
        errorMessage = err.message;
      }

      setError(errorMessage);
      showError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 126 }, (_, i) => currentYear - i);
  const months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];
  const days = Array.from({ length: 31 }, (_, i) => i + 1);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Create Your Genetic Profile
          </h2>
          <p className="text-gray-600 font-extralight">
            This information helps provide accurate genetic analysis results
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="Enter your name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email *
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="Enter your email"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Biological Sex *
            </label>
            <div className="flex space-x-4">
              <button
                type="button"
                onClick={() => handleChange('sex', 'Male')}
                className={`flex-1 py-3 px-4 rounded-lg border-2 transition ${
                  formData.sex === 'Male'
                    ? 'border-primary bg-primary bg-opacity-10 text-primary'
                    : 'border-gray-300 text-gray-700 hover:border-gray-400'
                }`}
              >
                Male
              </button>
              <button
                type="button"
                onClick={() => handleChange('sex', 'Female')}
                className={`flex-1 py-3 px-4 rounded-lg border-2 transition ${
                  formData.sex === 'Female'
                    ? 'border-primary bg-primary bg-opacity-10 text-primary'
                    : 'border-gray-300 text-gray-700 hover:border-gray-400'
                }`}
              >
                Female
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Calendar className="w-4 h-4 inline mr-1" />
              Date of Birth *
            </label>
            <div className="grid grid-cols-3 gap-4">
              <select
                required
                value={formData.birth_year}
                onChange={(e) => handleChange('birth_year', parseInt(e.target.value))}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>

              <select
                value={formData.birth_month || ''}
                onChange={(e) =>
                  handleChange('birth_month', e.target.value ? parseInt(e.target.value) : undefined)
                }
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="">Month</option>
                {months.map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </select>

              <select
                value={formData.birth_day || ''}
                onChange={(e) =>
                  handleChange('birth_day', e.target.value ? parseInt(e.target.value) : undefined)
                }
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="">Day</option>
                {days.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Ruler className="w-4 h-4 inline mr-1" />
                Height (cm)
              </label>
              <input
                type="number"
                min="0"
                max="300"
                value={formData.height || ''}
                onChange={(e) =>
                  handleChange('height', e.target.value ? parseFloat(e.target.value) : undefined)
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="Enter height in cm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Weight className="w-4 h-4 inline mr-1" />
                Weight (kg)
              </label>
              <input
                type="number"
                min="0"
                max="650"
                value={formData.weight || ''}
                onChange={(e) =>
                  handleChange('weight', e.target.value ? parseFloat(e.target.value) : undefined)
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="Enter weight in kg"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Activity className="w-4 h-4 inline mr-1" />
              Primary Ethnicity
            </label>
            <select
              value={formData.ethnicity}
              onChange={(e) => handleChange('ethnicity', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              {ETHNICITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">Optional - Helps provide more accurate genetic analysis</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Secondary Ethnicity
            </label>
            <select
              value={formData.secondary_ethnicity}
              onChange={(e) => handleChange('secondary_ethnicity', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              {ETHNICITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">Optional - Select if you have mixed ethnicity</p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-900">Error</p>
                <p className="text-sm text-red-700 mt-1">{error}</p>
              </div>
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-900 font-medium mb-1">Privacy Note</p>
            <p className="text-xs text-blue-700">
              Your profile information is securely stored and used only to provide accurate
              genetic analysis. We take your privacy seriously and never share your data without
              permission.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-primary hover:bg-primary-dark text-white rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creating Profile...' : 'Create Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
