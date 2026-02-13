import { useState } from 'react';
import { X, User, Upload } from 'lucide-react';
import { selfDecodeAPI } from '../../services/selfdecode';

interface ProfileModalProps {
  onClose: () => void;
  onProfileCreated: () => void;
}

const ethnicities = [
  'East Asian',
  'African American',
  'Latino (e.g. Mexican, Peruvian, Colombian)',
  'White or European',
  'Native American',
  'Other',
  'Sub-Saharan African',
  'Ashkenazi Jewish',
  'Middle Eastern (eg. Arab, Turkish, Persian, or Non-Ashkenazi Jewish)',
  'Central Asian (e.g. Kazakh, Kyrgyz, Afghan)',
  'South Asian (e.g. Indian, Pakistani, Bangladeshi, Nepali)',
  'Southeast Asian (e.g. Indonesian, Thai, Khmer)',
  'Filipino, Polynesian (including Hawaiian), or Malagasy',
  'Melanesian (e.g. Indigenous Australian, Papuan, Fijian)',
];

export function ProfileModal({ onClose, onProfileCreated }: ProfileModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    sex: 'Male' as 'Male' | 'Female',
    birth_year: new Date().getFullYear() - 30,
    birth_month: undefined as number | undefined,
    birth_day: undefined as number | undefined,
    ethnicity: '',
    secondary_ethnicity: '',
    height: undefined as number | undefined,
    weight: undefined as number | undefined,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const profileData: any = {
        name: formData.name,
        email: formData.email,
        sex: formData.sex,
        birth_year: formData.birth_year,
      };

      if (formData.birth_month) profileData.birth_month = formData.birth_month;
      if (formData.birth_day) profileData.birth_day = formData.birth_day;
      if (formData.ethnicity) profileData.ethnicity = formData.ethnicity;
      if (formData.secondary_ethnicity) profileData.secondary_ethnicity = formData.secondary_ethnicity;
      if (formData.height) profileData.height = formData.height;
      if (formData.weight) profileData.weight = formData.weight;

      await selfDecodeAPI.createProfile(profileData);
      setSuccess(true);

      setTimeout(() => {
        onProfileCreated();
        onClose();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Create New Profile</h2>
              <p className="text-sm text-gray-500">Add a profile to SelfDecode</p>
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
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
              Profile created successfully!
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sex <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.sex}
                onChange={(e) => setFormData({ ...formData, sex: e.target.value as 'Male' | 'Female' })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Birth Year <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1900}
                max={new Date().getFullYear()}
                value={formData.birth_year}
                onChange={(e) => setFormData({ ...formData, birth_year: parseInt(e.target.value) })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Birth Month
              </label>
              <input
                type="number"
                min={1}
                max={12}
                placeholder="Optional"
                value={formData.birth_month || ''}
                onChange={(e) => setFormData({ ...formData, birth_month: e.target.value ? parseInt(e.target.value) : undefined })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Birth Day
              </label>
              <input
                type="number"
                min={1}
                max={31}
                placeholder="Optional"
                value={formData.birth_day || ''}
                onChange={(e) => setFormData({ ...formData, birth_day: e.target.value ? parseInt(e.target.value) : undefined })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Primary Ethnicity
              </label>
              <select
                value={formData.ethnicity}
                onChange={(e) => setFormData({ ...formData, ethnicity: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="">Select ethnicity (optional)</option>
                {ethnicities.map((ethnicity) => (
                  <option key={ethnicity} value={ethnicity}>
                    {ethnicity}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Secondary Ethnicity
              </label>
              <select
                value={formData.secondary_ethnicity}
                onChange={(e) => setFormData({ ...formData, secondary_ethnicity: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="">Select secondary ethnicity (optional)</option>
                {ethnicities.map((ethnicity) => (
                  <option key={ethnicity} value={ethnicity}>
                    {ethnicity}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Height (cm)
              </label>
              <input
                type="number"
                min={0}
                max={300}
                placeholder="Optional"
                value={formData.height || ''}
                onChange={(e) => setFormData({ ...formData, height: e.target.value ? parseFloat(e.target.value) : undefined })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Weight (kg)
              </label>
              <input
                type="number"
                min={0}
                max={650}
                placeholder="Optional"
                value={formData.weight || ''}
                onChange={(e) => setFormData({ ...formData, weight: e.target.value ? parseFloat(e.target.value) : undefined })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>
          </div>

          <div className="border-t border-gray-200 pt-6 mt-6">
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <div className="flex items-start space-x-3">
                <Upload className="w-5 h-5 text-gray-400 mt-0.5" />
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-1">
                    Genome File Upload
                  </h4>
                  <p className="text-sm text-gray-500">
                    Upload functionality coming soon. You'll be able to upload genome files after creating the profile.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex space-x-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || success}
              className="flex-1 bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating Profile...' : success ? 'Profile Created!' : 'Create Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
