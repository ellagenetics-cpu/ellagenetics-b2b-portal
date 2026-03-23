import { useEffect, useState } from 'react';
import { X, User, Mail, Calendar, Ruler, Weight, Globe, Activity, FileText, Trash2 } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import { selfDecodeAPI, CreateProfileResponse, GenomeFile } from '../../services/selfdecode';
import { GenomeFileJobStatus } from '../../types/database';
import { formatDistanceToNow } from '../../utils/date';

interface ProfileViewModalProps {
  profileId: string;
  onClose: () => void;
  onDelete?: () => void;
  job?: GenomeFileJobStatus | null;
  /** When SelfDecode lists a genome file but no genome-file-job row, status is derived from here. */
  genomeFile?: GenomeFile | null;
}

export function ProfileViewModal({
  profileId,
  onClose,
  onDelete,
  job,
  genomeFile,
}: ProfileViewModalProps) {
  const { showSuccess, showError } = useToast();
  const [profile, setProfile] = useState<CreateProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, [profileId]);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const profileData = await selfDecodeAPI.getProfile(profileId);
      setProfile(profileData);
    } catch (err) {
      console.error('Error fetching profile:', err);
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to permanently delete this profile? This action cannot be undone and will remove all associated data.')) {
      return;
    }

    try {
      setDeleting(true);

      await selfDecodeAPI.deleteProfile(profileId);

      await supabase
        .from('selfdecode_profiles')
        .delete()
        .eq('selfdecode_profile_id', profileId);

      showSuccess('Profile deleted successfully!');

      if (onDelete) {
        onDelete();
      }

      onClose();
    } catch (err) {
      console.error('Error deleting profile:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete profile';
      showError(errorMessage);
    } finally {
      setDeleting(false);
    }
  };

  const formatBirthDate = () => {
    if (!profile) return 'N/A';
    const parts = [];
    if (profile.birth_month) {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      parts.push(monthNames[profile.birth_month - 1]);
    }
    if (profile.birth_day) {
      parts.push(profile.birth_day);
    }
    parts.push(profile.birth_year);
    return parts.join(' ');
  };

  const getJobStatusBadge = () => {
    if (job) {
      const statusConfig = {
        file_processed: { bg: 'bg-green-100', text: 'text-green-800', label: 'Processed' },
        waiting_file_processing: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Processing' },
        failed_file_processing: { bg: 'bg-red-100', text: 'text-red-800', label: 'Failed' },
      };
      const config = statusConfig[job.status];
      return (
        <div className="flex flex-col gap-1">
          <div className="flex items-center space-x-2">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${config.bg} ${config.text}`}>
              {config.label}
            </span>
            {job.file_chipset && (
              <span className="text-sm text-gray-600">({job.file_chipset})</span>
            )}
          </div>
          <span className="text-xs text-gray-500">Processing job</span>
        </div>
      );
    }

    if (genomeFile) {
      const done = genomeFile.status === 'COMPLETED';
      const failed = genomeFile.status === 'UPLOAD_ERROR' || genomeFile.status === 'ERROR';
      const label = done ? 'Processed' : failed ? 'Failed' : 'Processing';
      const bg = done ? 'bg-green-100' : failed ? 'bg-red-100' : 'bg-yellow-100';
      const text = done ? 'text-green-800' : failed ? 'text-red-800' : 'text-yellow-800';
      return (
        <div className="flex flex-col gap-1">
          <div className="flex items-center space-x-2">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${bg} ${text}`}>
              {label}
            </span>
            <span className="text-xs font-mono text-gray-500">{genomeFile.status}</span>
          </div>
          <span className="text-xs text-gray-500">
            Genome file on file — processing job may no longer appear in the jobs list after completion.
          </span>
        </div>
      );
    }

    return <span className="text-sm text-gray-500">No genome file uploaded</span>;
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full p-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading profile...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full p-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <X className="w-8 h-8 text-red-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Error Loading Profile</h3>
            <p className="text-gray-600 mb-6">{error || 'Profile not found'}</p>
            <button
              onClick={onClose}
              className="bg-gray-800 hover:bg-gray-900 text-white px-6 py-2 rounded-lg transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center">
              <User className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{profile.name}</h2>
              <p className="text-sm text-gray-500">Profile Details</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Personal Information</h3>

              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Full Name</p>
                  <p className="text-base font-medium text-gray-900">{profile.name}</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Mail className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="text-base font-medium text-gray-900">{profile.email}</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Activity className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Sex</p>
                  <p className="text-base font-medium text-gray-900">{profile.sex}</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Birth Date</p>
                  <p className="text-base font-medium text-gray-900">{formatBirthDate()}</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Physical & Genetic Info</h3>

              {profile.height && (
                <div className="flex items-start space-x-3">
                  <div className="w-10 h-10 bg-cyan-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Ruler className="w-5 h-5 text-cyan-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Height</p>
                    <p className="text-base font-medium text-gray-900">{profile.height} cm</p>
                  </div>
                </div>
              )}

              {profile.weight && (
                <div className="flex items-start space-x-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Weight className="w-5 h-5 text-orange-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Weight</p>
                    <p className="text-base font-medium text-gray-900">{profile.weight} kg</p>
                  </div>
                </div>
              )}

              {profile.ethnicity && (
                <div className="flex items-start space-x-3">
                  <div className="w-10 h-10 bg-pink-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Globe className="w-5 h-5 text-pink-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Primary Ethnicity</p>
                    <p className="text-base font-medium text-gray-900">{profile.ethnicity}</p>
                  </div>
                </div>
              )}

              {profile.secondary_ethnicity && (
                <div className="flex items-start space-x-3">
                  <div className="w-10 h-10 bg-pink-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Globe className="w-5 h-5 text-pink-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Secondary Ethnicity</p>
                    <p className="text-base font-medium text-gray-900">{profile.secondary_ethnicity}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Genome File Status</h3>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-gray-200 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5 text-gray-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-gray-500 mb-2">Processing Status</p>
                  {getJobStatusBadge()}
                  {job?.error ? (
                    <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-3">
                      <p className="text-sm text-red-700">{job.error}</p>
                    </div>
                  ) : null}
                  {job?.finished_at ? (
                    <p className="text-sm text-gray-500 mt-2">
                      Completed {formatDistanceToNow(job.finished_at)}
                    </p>
                  ) : null}
                  {genomeFile ? (
                    <p className="text-sm text-gray-500 mt-2">
                      File record updated {formatDistanceToNow(genomeFile.created_at)}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-4">
            <p className="text-sm text-gray-500">
              Profile created {formatDistanceToNow(profile.created_at)}
            </p>
          </div>
        </div>

        <div className="sticky bottom-0 bg-gray-50 px-6 py-4 border-t border-gray-200">
          <div className="flex gap-3">
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white font-medium py-3 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Trash2 className="w-5 h-5" />
              {deleting ? 'Deleting...' : 'Delete Profile'}
            </button>
            <button
              onClick={onClose}
              disabled={deleting}
              className="flex-1 bg-gray-800 hover:bg-gray-900 text-white font-medium py-3 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
