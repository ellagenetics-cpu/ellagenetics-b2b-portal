import { useState, useEffect } from 'react';
import { X, User, Calendar, Activity, Ruler, Weight, AlertCircle } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { selfDecodeAPI, CreateProfileResponse } from '../../services/selfdecode';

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

interface ProfileEditModalProps {
  profile: CreateProfileResponse;
  onClose: () => void;
  onSave: () => void;
}

export function ProfileEditModal({ profile, onClose, onSave }: ProfileEditModalProps) {
  const { showSuccess, showError } = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: profile.name || '',
    email: profile.email || '',
    sex: (profile.sex || '') as 'Male' | 'Female' | '',
    birth_year: profile.birth_year || new Date().getFullYear() - 30,
    birth_month: profile.birth_month,
    birth_day: profile.birth_day,
    ethnicity: profile.ethnicity || '',
    secondary_ethnicity: profile.secondary_ethnicity || '',
    height: profile.height,
    weight: profile.weight,
  });

  useEffect(() => {
    setFormData({
      name: profile.name || '',
      email: profile.email || '',
      sex: (profile.sex || '') as 'Male' | 'Female' | '',
      birth_year: profile.birth_year || new Date().getFullYear() - 30,
      birth_month: profile.birth_month,
      birth_day: profile.birth_day,
      ethnicity: profile.ethnicity || '',
      secondary_ethnicity: profile.secondary_ethnicity || '',
      height: profile.height,
      weight: profile.weight,
    });
  }, [profile]);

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

      const updateData: any = {
        name: formData.name,
        email: formData.email,
        sex: formData.sex,
        birth_year: formData.birth_year,
      };

      if (formData.birth_month !== undefined) updateData.birth_month = formData.birth_month;
      if (formData.birth_day !== undefined) updateData.birth_day = formData.birth_day;
      if (formData.ethnicity && formData.ethnicity.trim()) {
        updateData.ethnicity = formData.ethnicity.trim();
      } else {
        updateData.ethnicity = null;
      }
      if (formData.secondary_ethnicity && formData.secondary_ethnicity.trim()) {
        updateData.secondary_ethnicity = formData.secondary_ethnicity.trim();
      } else {
        updateData.secondary_ethnicity = null;
      }
      if (formData.height !== undefined) updateData.height = formData.height;
      if (formData.weight !== undefined) updateData.weight = formData.weight;

      console.log('Updating profile:', profile.id, updateData);

      await selfDecodeAPI.updateProfile(profile.id, updateData);

      showSuccess('Profile updated successfully!');
      onSave();
    } catch (err) {
      console.error('Profile update error:', err);

      let errorMessage = 'Failed to update profile';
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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Edit Profile</h2>
              <p className="text-sm text-gray-500">Update profile information</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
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

          <div className="flex space-x-4 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 bg-primary hover:bg-primary-dark text-white rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
