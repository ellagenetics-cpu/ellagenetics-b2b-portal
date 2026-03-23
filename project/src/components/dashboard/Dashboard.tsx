import { useEffect, useState, useRef, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { GenomeFileJobStatus } from '../../types/database';
import { Upload, FileText, Clock, CheckCircle, XCircle, User, RefreshCw, UserPlus, Settings, MoreVertical, Download, Eye, Edit, Trash2, Search, Filter, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { UploadModal } from './UploadModal';
import { ProfileModal } from './ProfileModal';
import { UserManagement } from '../admin/UserManagement';
import { GenomeFileUploadModal } from './GenomeFileUploadModal';
import { ProfileViewModal } from './ProfileViewModal';
import { ProfileEditModal } from './ProfileEditModal';
import { DeleteConfirmationModal } from './DeleteConfirmationModal';
import { formatDistanceToNow } from '../../utils/date';
import {
  getPrimaryGenomeFileForProfile,
  getPrimaryJobForProfile,
  getProfileGenomeRowModel,
} from '../../utils/profileGenomeStatus';
import { selfDecodeAPI, CreateProfileResponse, GenomeFile } from '../../services/selfdecode';
import { useToast } from '../../contexts/ToastContext';

interface DashboardStats {
  totalUploads: number;
  processing: number;
  completed: number;
  failed: number;
}

export function Dashboard() {
  const { user, userProfile } = useAuth();
  const { showSuccess, showError, removeToast } = useToast();
  const [stats, setStats] = useState<DashboardStats>({
    totalUploads: 0,
    processing: 0,
    completed: 0,
    failed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [showGenomeUploadModal, setShowGenomeUploadModal] = useState(false);
  const [showProfileViewModal, setShowProfileViewModal] = useState(false);
  const [showProfileEditModal, setShowProfileEditModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<CreateProfileResponse | null>(null);
  const [profiles, setProfiles] = useState<CreateProfileResponse[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(false);
  const [genomeFileJobs, setGenomeFileJobs] = useState<GenomeFileJobStatus[]>([]);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const deleteTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const deleteToastIdRef = useRef<string | null>(null);
  const [genomeFiles, setGenomeFiles] = useState<GenomeFile[]>([]);
  const [genomeFilesLoading, setGenomeFilesLoading] = useState(false);

  const [profileSearch, setProfileSearch] = useState('');
  const [profileSexFilter, setProfileSexFilter] = useState<string>('all');
  const [profileJobStatusFilter, setProfileJobStatusFilter] = useState<string>('all');
  const [profileSortField, setProfileSortField] = useState<'name' | 'email' | 'birth_year' | 'created_at'>('created_at');
  const [profileSortDirection, setProfileSortDirection] = useState<'asc' | 'desc'>('desc');

  const [genomeFileSearch, setGenomeFileSearch] = useState('');
  const [genomeFileStatusFilter, setGenomeFileStatusFilter] = useState<string>('all');
  const [genomeFileCompatibleFilter, setGenomeFileCompatibleFilter] = useState<string>('all');
  const [genomeFileSortField, setGenomeFileSortField] = useState<'status' | 'created_at'>('created_at');
  const [genomeFileSortDirection, setGenomeFileSortDirection] = useState<'asc' | 'desc'>('desc');

  const [profileCurrentPage, setProfileCurrentPage] = useState(1);
  const [profileItemsPerPage, setProfileItemsPerPage] = useState(5);
  const [genomeFileCurrentPage, setGenomeFileCurrentPage] = useState(1);
  const [genomeFileItemsPerPage, setGenomeFileItemsPerPage] = useState(5);

  useEffect(() => {
    if (user) {
      fetchProfiles();
      fetchGenomeFiles();
    }
  }, [user]);

  useEffect(() => {
    const handleClickOutside = () => {
      if (openDropdownId) {
        setOpenDropdownId(null);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [openDropdownId]);

  useEffect(() => {
    setProfileCurrentPage(1);
  }, [profileSearch, profileSexFilter, profileJobStatusFilter, profileSortField, profileSortDirection]);

  useEffect(() => {
    setGenomeFileCurrentPage(1);
  }, [genomeFileSearch, genomeFileStatusFilter, genomeFileCompatibleFilter, genomeFileSortField, genomeFileSortDirection]);

  const fetchProfiles = async () => {
    try {
      setProfilesLoading(true);
      setLoading(true);
      const profilesData = await selfDecodeAPI.getProfiles();
      setProfiles(profilesData);

      if (profilesData.length > 0) {
        const profileIds = profilesData.map(p => p.id);
        const jobsData = await selfDecodeAPI.listGenomeFileJobs(profileIds);
        setGenomeFileJobs(jobsData);
      } else {
        setGenomeFileJobs([]);
      }
    } catch (error) {
      console.error('Error fetching profiles:', error);
    } finally {
      setProfilesLoading(false);
      setLoading(false);
    }
  };

  const fetchGenomeFiles = async () => {
    try {
      setGenomeFilesLoading(true);
      const filesData = await selfDecodeAPI.listGenomeFilesDetailed();
      setGenomeFiles(filesData);
    } catch (error) {
      console.error('Error fetching genome files:', error);
    } finally {
      setGenomeFilesLoading(false);
    }
  };

  const handleDownloadGenomeFromTable = async (profileId: string | null) => {
    try {
      if (!profileId) {
        alert('No profile associated with this genome file.');
        return;
      }

      const { download_url } = await selfDecodeAPI.downloadGenomeFile(profileId);
      window.open(download_url, '_blank');
    } catch (error) {
      console.error('Error downloading genome file:', error);
      alert(`Failed to download genome file: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleDownloadGenome = async (profileId: string) => {
    try {
      const job = getPrimaryJobForProfile(profileId, genomeFileJobs);
      const file = getPrimaryGenomeFileForProfile(profileId, genomeFiles);

      if (!job && !file) {
        alert('No genome file found for this profile. Please upload a genome file first.');
        return;
      }

      if (job) {
        if (job.status === 'waiting_file_processing') {
          alert('The genome file is still being processed. Please wait until processing is complete.');
          return;
        }

        if (job.status === 'failed_file_processing') {
          alert(`The genome file processing failed: ${job.error || 'Unknown error'}. Please upload a new file.`);
          return;
        }

        const jobDetails = await selfDecodeAPI.getGenomeFileJob(job.id);

        if (jobDetails.status !== 'file_processed') {
          alert('The genome file is not ready for download yet.');
          return;
        }
      } else if (file && file.status !== 'COMPLETED') {
        alert('The genome file is not ready for download yet.');
        return;
      }

      const { download_url } = await selfDecodeAPI.downloadGenomeFile(profileId);
      window.open(download_url, '_blank');
    } catch (error) {
      console.error('Error downloading genome file:', error);
      alert('Failed to download genome file. Please try again later.');
    }
  };

  const handleUploadGenome = (profile: CreateProfileResponse) => {
    setSelectedProfile(profile);
    setShowGenomeUploadModal(true);
  };

  const handleViewProfile = (profile: CreateProfileResponse) => {
    setSelectedProfile(profile);
    setShowProfileViewModal(true);
  };

  const handleEditProfile = (profile: CreateProfileResponse) => {
    setSelectedProfile(profile);
    setShowProfileEditModal(true);
  };

  const handleProfileEditComplete = () => {
    setShowProfileEditModal(false);
    setSelectedProfile(null);
    fetchProfiles();
  };

  const handleGenomeUploadComplete = () => {
    fetchProfiles();
    fetchGenomeFiles();
  };

  const handleDeleteProfile = (profile: CreateProfileResponse) => {
    setSelectedProfile(profile);
    setShowDeleteConfirmModal(true);
  };

  const confirmDelete = () => {
    if (!selectedProfile) return;

    const profileToDelete = selectedProfile;
    setShowDeleteConfirmModal(false);
    setPendingDeleteId(profileToDelete.id);

    const timeoutId = setTimeout(async () => {
      try {
        await selfDecodeAPI.deleteProfile(profileToDelete.id);
        if (deleteToastIdRef.current) {
          removeToast(deleteToastIdRef.current);
          deleteToastIdRef.current = null;
        }
        showSuccess('Profile deleted successfully');
        setPendingDeleteId(null);
        fetchProfiles();
        fetchGenomeFiles();
      } catch (error) {
        console.error('Error deleting profile:', error);
        if (deleteToastIdRef.current) {
          removeToast(deleteToastIdRef.current);
          deleteToastIdRef.current = null;
        }
        showError('Failed to delete profile');
        setPendingDeleteId(null);
      }
    }, 5000);

    deleteTimeoutRef.current = timeoutId;

    const toastId = showSuccess(
      <div className="flex items-center justify-between w-full">
        <span>Deleting "{profileToDelete.name}" in 5 seconds...</span>
        <button
          onClick={handleUndoDelete}
          className="ml-4 px-3 py-1 bg-white text-gray-900 rounded font-medium hover:bg-gray-100 transition"
        >
          Undo
        </button>
      </div>,
      true
    );

    deleteToastIdRef.current = toastId;
    setSelectedProfile(null);
  };

  const handleUndoDelete = () => {
    if (deleteTimeoutRef.current) {
      clearTimeout(deleteTimeoutRef.current);
      deleteTimeoutRef.current = null;
      setPendingDeleteId(null);

      if (deleteToastIdRef.current) {
        removeToast(deleteToastIdRef.current);
        deleteToastIdRef.current = null;
      }

      showSuccess('Delete cancelled');
    }
  };

  useEffect(() => {
    const totalUploads = genomeFiles.length;
    const processing = genomeFiles.filter((f) =>
      ['CREATED', 'UPLOADING', 'UPLOADED', 'SCANNING', 'SCANNED'].includes(f.status)
    ).length;
    const completed = genomeFiles.filter((f) => f.status === 'COMPLETED').length;
    const failed = genomeFiles.filter((f) => ['UPLOAD_ERROR', 'ERROR'].includes(f.status)).length;

    setStats({ totalUploads, processing, completed, failed });
  }, [genomeFiles]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
      case 'COMPLETED':
        return 'text-green-600 bg-green-50';
      case 'processing':
      case 'queued':
      case 'UPLOADING':
      case 'SCANNING':
        return 'text-blue-600 bg-blue-50';
      case 'failed':
      case 'UPLOAD_ERROR':
      case 'ERROR':
        return 'text-red-600 bg-red-50';
      case 'CREATED':
      case 'UPLOADED':
      case 'SCANNED':
        return 'text-yellow-600 bg-yellow-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getGenomeFileStatusLabel = (status: string) => {
    switch (status) {
      case 'CREATED':
        return 'Created';
      case 'UPLOADING':
        return 'Uploading';
      case 'UPLOADED':
        return 'Uploaded';
      case 'UPLOAD_ERROR':
        return 'Upload Error';
      case 'SCANNING':
        return 'Scanning';
      case 'SCANNED':
        return 'Scanned';
      case 'COMPLETED':
        return 'Completed';
      case 'ERROR':
        return 'Error';
      default:
        return status;
    }
  };

  const getProfileName = (profileId: string | null) => {
    if (!profileId) return 'N/A';
    const profile = profiles.find(p => p.id === profileId);
    return profile ? profile.name : 'Unknown Profile';
  };

  const handleProfileSort = (field: 'name' | 'email' | 'birth_year' | 'created_at') => {
    if (profileSortField === field) {
      setProfileSortDirection(profileSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setProfileSortField(field);
      setProfileSortDirection('asc');
    }
  };

  const handleGenomeFileSort = (field: 'status' | 'created_at') => {
    if (genomeFileSortField === field) {
      setGenomeFileSortDirection(genomeFileSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setGenomeFileSortField(field);
      setGenomeFileSortDirection('asc');
    }
  };

  const filteredAndSortedProfiles = useMemo(() => {
    let filtered = profiles.filter(profile => {
      const searchLower = profileSearch.toLowerCase();
      const matchesSearch =
        profile.name.toLowerCase().includes(searchLower) ||
        profile.email.toLowerCase().includes(searchLower) ||
        profile.birth_year.toString().includes(searchLower);

      const matchesSex = profileSexFilter === 'all' || profile.sex === profileSexFilter;

      const genomeRow = getProfileGenomeRowModel(profile.id, genomeFileJobs, genomeFiles);
      const matchesJobStatus =
        profileJobStatusFilter === 'all' || genomeRow.filterKey === profileJobStatusFilter;

      return matchesSearch && matchesSex && matchesJobStatus;
    });

    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (profileSortField) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'email':
          aValue = a.email.toLowerCase();
          bValue = b.email.toLowerCase();
          break;
        case 'birth_year':
          aValue = a.birth_year;
          bValue = b.birth_year;
          break;
        case 'created_at':
          aValue = new Date(a.created_at).getTime();
          bValue = new Date(b.created_at).getTime();
          break;
      }

      if (aValue < bValue) return profileSortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return profileSortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [
    profiles,
    profileSearch,
    profileSexFilter,
    profileJobStatusFilter,
    profileSortField,
    profileSortDirection,
    genomeFileJobs,
    genomeFiles,
  ]);

  const filteredAndSortedGenomeFiles = useMemo(() => {
    let filtered = genomeFiles.filter(file => {
      const searchLower = genomeFileSearch.toLowerCase();
      const profileName = getProfileName(file.profile_id).toLowerCase();
      const matchesSearch =
        file.id.toLowerCase().includes(searchLower) ||
        profileName.includes(searchLower);

      const matchesStatus = genomeFileStatusFilter === 'all' || file.status === genomeFileStatusFilter;

      const matchesCompatible =
        genomeFileCompatibleFilter === 'all' ||
        (genomeFileCompatibleFilter === 'yes' && file.is_compatible_kit) ||
        (genomeFileCompatibleFilter === 'no' && !file.is_compatible_kit);

      return matchesSearch && matchesStatus && matchesCompatible;
    });

    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (genomeFileSortField) {
        case 'status':
          aValue = a.status;
          bValue = b.status;
          break;
        case 'created_at':
          aValue = new Date(a.created_at).getTime();
          bValue = new Date(b.created_at).getTime();
          break;
      }

      if (aValue < bValue) return genomeFileSortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return genomeFileSortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [genomeFiles, genomeFileSearch, genomeFileStatusFilter, genomeFileCompatibleFilter, genomeFileSortField, genomeFileSortDirection, profiles]);

  const paginatedProfiles = useMemo(() => {
    const startIndex = (profileCurrentPage - 1) * profileItemsPerPage;
    const endIndex = startIndex + profileItemsPerPage;
    return filteredAndSortedProfiles.slice(startIndex, endIndex);
  }, [filteredAndSortedProfiles, profileCurrentPage, profileItemsPerPage]);

  const profileTotalPages = Math.ceil(filteredAndSortedProfiles.length / profileItemsPerPage);

  const paginatedGenomeFiles = useMemo(() => {
    const startIndex = (genomeFileCurrentPage - 1) * genomeFileItemsPerPage;
    const endIndex = startIndex + genomeFileItemsPerPage;
    return filteredAndSortedGenomeFiles.slice(startIndex, endIndex);
  }, [filteredAndSortedGenomeFiles, genomeFileCurrentPage, genomeFileItemsPerPage]);

  const genomeFileTotalPages = Math.ceil(filteredAndSortedGenomeFiles.length / genomeFileItemsPerPage);

  const renderSortIcon = (field: string, currentField: string, direction: 'asc' | 'desc') => {
    if (field !== currentField) {
      return <ArrowUpDown className="w-4 h-4 opacity-30" />;
    }
    return direction === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />;
  };

  const handleProfileItemsPerPageChange = (newItemsPerPage: number) => {
    setProfileItemsPerPage(newItemsPerPage);
    const newTotalPages = Math.ceil(filteredAndSortedProfiles.length / newItemsPerPage);
    if (profileCurrentPage > newTotalPages) {
      setProfileCurrentPage(Math.max(1, newTotalPages));
    }
  };

  const handleGenomeFileItemsPerPageChange = (newItemsPerPage: number) => {
    setGenomeFileItemsPerPage(newItemsPerPage);
    const newTotalPages = Math.ceil(filteredAndSortedGenomeFiles.length / newItemsPerPage);
    if (genomeFileCurrentPage > newTotalPages) {
      setGenomeFileCurrentPage(Math.max(1, newTotalPages));
    }
  };

  const renderPagination = (
    currentPage: number,
    totalPages: number,
    onPageChange: (page: number) => void,
    itemsPerPage: number,
    onItemsPerPageChange: (items: number) => void,
    totalItems: number
  ) => {
    if (totalItems === 0) return null;

    const pageNumbers = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pageNumbers.push(i);
    }

    return (
      <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-700">Show</span>
          <select
            value={itemsPerPage}
            onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-1 text-sm focus:ring-2 focus:ring-primary focus:border-transparent"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <span className="text-sm text-gray-700">per page</span>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center space-x-2">
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            {startPage > 1 && (
              <>
                <button
                  onClick={() => onPageChange(1)}
                  className="px-3 py-1 rounded-lg border border-gray-300 hover:bg-gray-50 transition text-sm"
                >
                  1
                </button>
                {startPage > 2 && <span className="text-gray-400">...</span>}
              </>
            )}
            {pageNumbers.map((page) => (
              <button
                key={page}
                onClick={() => onPageChange(page)}
                className={`px-3 py-1 rounded-lg border transition text-sm ${
                  currentPage === page
                    ? 'bg-primary text-white border-primary'
                    : 'border-gray-300 hover:bg-gray-50'
                }`}
              >
                {page}
              </button>
            ))}
            {endPage < totalPages && (
              <>
                {endPage < totalPages - 1 && <span className="text-gray-400">...</span>}
                <button
                  onClick={() => onPageChange(totalPages)}
                  className="px-3 py-1 rounded-lg border border-gray-300 hover:bg-gray-50 transition text-sm"
                >
                  {totalPages}
                </button>
              </>
            )}
            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 tracking-wider">
            Dashboard
          </h2>
          <p className="text-gray-500 mt-1 font-extralight">
            Manage your genome uploads and processing jobs
          </p>
        </div>
        {userProfile?.is_admin && (
          <button
            onClick={() => setShowUserManagement(true)}
            className="bg-gray-800 hover:bg-gray-900 text-white px-6 py-3 rounded-lg font-medium transition flex items-center space-x-2"
          >
            <Settings className="w-5 h-5" />
            <span>Manage Users</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Total Uploads</p>
              <p className="text-3xl font-bold text-gray-900">{stats.totalUploads}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <FileText className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Processing</p>
              <p className="text-3xl font-bold text-gray-900">{stats.processing}</p>
            </div>
            <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Completed</p>
              <p className="text-3xl font-bold text-gray-900">{stats.completed}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Failed</p>
              <p className="text-3xl font-bold text-gray-900">{stats.failed}</p>
            </div>
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
              <XCircle className="w-6 h-6 text-red-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-8">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-gray-900">SelfDecode Profiles</h3>
              {!profilesLoading && profiles.length > 0 && (
                <p className="text-sm text-gray-500 mt-1">
                  Showing {Math.min((profileCurrentPage - 1) * profileItemsPerPage + 1, filteredAndSortedProfiles.length)}-{Math.min(profileCurrentPage * profileItemsPerPage, filteredAndSortedProfiles.length)} of {filteredAndSortedProfiles.length} profiles
                  {filteredAndSortedProfiles.length < profiles.length && ` (filtered from ${profiles.length})`}
                </p>
              )}
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => setShowProfileModal(true)}
                className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg font-medium transition flex items-center space-x-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Profile</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  fetchProfiles();
                  fetchGenomeFiles();
                }}
                disabled={profilesLoading}
                title="Refresh profiles and genome file list"
                className="text-primary hover:text-primary-dark transition disabled:opacity-50"
              >
                <RefreshCw className={`w-5 h-5 ${profilesLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search profiles..."
                value={profileSearch}
                onChange={(e) => setProfileSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>
            <select
              value={profileSexFilter}
              onChange={(e) => setProfileSexFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">All Sexes</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
            <select
              value={profileJobStatusFilter}
              onChange={(e) => setProfileJobStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">All genome statuses</option>
              <option value="no_job">No genome file</option>
              <option value="waiting_file_processing">Processing</option>
              <option value="file_processed">Processed</option>
              <option value="failed_file_processing">Failed</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          {profilesLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-gray-500">Loading profiles...</p>
            </div>
          ) : profiles.length === 0 ? (
            <div className="text-center py-12">
              <User className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No profiles found</p>
            </div>
          ) : filteredAndSortedProfiles.length === 0 ? (
            <div className="text-center py-12">
              <Filter className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No profiles match your search criteria</p>
              <button
                onClick={() => {
                  setProfileSearch('');
                  setProfileSexFilter('all');
                  setProfileJobStatusFilter('all');
                }}
                className="mt-4 text-primary hover:text-primary-dark font-medium"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                  <th
                    onClick={() => handleProfileSort('name')}
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Name</span>
                      {renderSortIcon('name', profileSortField, profileSortDirection)}
                    </div>
                  </th>
                  <th
                    onClick={() => handleProfileSort('email')}
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Email</span>
                      {renderSortIcon('email', profileSortField, profileSortDirection)}
                    </div>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Sex
                  </th>
                  <th
                    onClick={() => handleProfileSort('birth_year')}
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Birth Year</span>
                      {renderSortIcon('birth_year', profileSortField, profileSortDirection)}
                    </div>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Genome status
                  </th>
                  <th
                    onClick={() => handleProfileSort('created_at')}
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Created</span>
                      {renderSortIcon('created_at', profileSortField, profileSortDirection)}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {paginatedProfiles.map((profile) => {
                  const genomeRow = getProfileGenomeRowModel(
                    profile.id,
                    genomeFileJobs,
                    genomeFiles,
                  );
                  return (
                    <tr key={profile.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenDropdownId(openDropdownId === profile.id ? null : profile.id);
                            }}
                            className="text-gray-400 hover:text-gray-600 transition"
                          >
                            <MoreVertical className="w-5 h-5" />
                          </button>
                          {openDropdownId === profile.id && (
                            <div className="absolute left-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                              <div className="py-1">
                                <button
                                  onClick={() => {
                                    handleViewProfile(profile);
                                    setOpenDropdownId(null);
                                  }}
                                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-2"
                                >
                                  <Eye className="w-4 h-4" />
                                  <span>View Profile</span>
                                </button>
                                <button
                                  onClick={() => {
                                    handleEditProfile(profile);
                                    setOpenDropdownId(null);
                                  }}
                                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-2"
                                >
                                  <Edit className="w-4 h-4" />
                                  <span>Edit Profile</span>
                                </button>
                                <button
                                  onClick={() => {
                                    handleUploadGenome(profile);
                                    setOpenDropdownId(null);
                                  }}
                                  disabled={genomeRow.hasLinkedGenome}
                                  title={
                                    genomeRow.hasLinkedGenome
                                      ? 'This profile already has a genome file linked in SelfDecode.'
                                      : undefined
                                  }
                                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  <Upload className="w-4 h-4" />
                                  <span>Upload Genome File</span>
                                </button>
                                {genomeRow.canDownloadProcessedGenome && (
                                  <button
                                    onClick={() => {
                                      handleDownloadGenome(profile.id);
                                      setOpenDropdownId(null);
                                    }}
                                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-2"
                                  >
                                    <Download className="w-4 h-4" />
                                    <span>Download Genome File</span>
                                  </button>
                                )}
                                <div className="border-t border-gray-200 my-1"></div>
                                <button
                                  onClick={() => {
                                    handleDeleteProfile(profile);
                                    setOpenDropdownId(null);
                                  }}
                                  disabled={pendingDeleteId === profile.id}
                                  className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  <span>{pendingDeleteId === profile.id ? 'Deleting...' : 'Delete Profile'}</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <User className="w-5 h-5 text-gray-400 mr-3" />
                          <span className="text-sm font-medium text-gray-900">
                            {profile.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {profile.email}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {profile.sex}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {profile.birth_year}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {genomeRow.badgeClass === 'muted' ? (
                          <span className="text-xs text-gray-400">{genomeRow.badgeLabel}</span>
                        ) : (
                          <span
                            title={
                              genomeRow.job
                                ? undefined
                                : 'From genome file record (no active processing job in list)'
                            }
                            className={`px-3 py-1 inline-flex text-xs leading-5 font-medium rounded-full ${
                              genomeRow.badgeClass === 'success'
                                ? 'bg-green-100 text-green-800'
                                : genomeRow.badgeClass === 'warning'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {genomeRow.badgeLabel}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDistanceToNow(profile.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {!profilesLoading && renderPagination(
          profileCurrentPage,
          profileTotalPages,
          setProfileCurrentPage,
          profileItemsPerPage,
          handleProfileItemsPerPageChange,
          filteredAndSortedProfiles.length
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Recent Uploads</h3>
              {!genomeFilesLoading && genomeFiles.length > 0 && (
                <p className="text-sm text-gray-500 mt-1">
                  Showing {Math.min((genomeFileCurrentPage - 1) * genomeFileItemsPerPage + 1, filteredAndSortedGenomeFiles.length)}-{Math.min(genomeFileCurrentPage * genomeFileItemsPerPage, filteredAndSortedGenomeFiles.length)} of {filteredAndSortedGenomeFiles.length} files
                  {filteredAndSortedGenomeFiles.length < genomeFiles.length && ` (filtered from ${genomeFiles.length})`}
                </p>
              )}
            </div>
            <button
              onClick={fetchGenomeFiles}
              disabled={genomeFilesLoading}
              className="text-primary hover:text-primary-dark transition disabled:opacity-50"
            >
              <RefreshCw className={`w-5 h-5 ${genomeFilesLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search genome files..."
                value={genomeFileSearch}
                onChange={(e) => setGenomeFileSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>
            <select
              value={genomeFileStatusFilter}
              onChange={(e) => setGenomeFileStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">All Statuses</option>
              <option value="CREATED">Created</option>
              <option value="UPLOADING">Uploading</option>
              <option value="UPLOADED">Uploaded</option>
              <option value="UPLOAD_ERROR">Upload Error</option>
              <option value="SCANNING">Scanning</option>
              <option value="SCANNED">Scanned</option>
              <option value="COMPLETED">Completed</option>
              <option value="ERROR">Error</option>
            </select>
            <select
              value={genomeFileCompatibleFilter}
              onChange={(e) => setGenomeFileCompatibleFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">All Kits</option>
              <option value="yes">Compatible Only</option>
              <option value="no">Incompatible Only</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          {genomeFilesLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-gray-500">Loading genome files...</p>
            </div>
          ) : genomeFiles.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No genome files uploaded yet</p>
            </div>
          ) : filteredAndSortedGenomeFiles.length === 0 ? (
            <div className="text-center py-12">
              <Filter className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No genome files match your search criteria</p>
              <button
                onClick={() => {
                  setGenomeFileSearch('');
                  setGenomeFileStatusFilter('all');
                  setGenomeFileCompatibleFilter('all');
                }}
                className="mt-4 text-primary hover:text-primary-dark font-medium"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    File ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Profile
                  </th>
                  <th
                    onClick={() => handleGenomeFileSort('status')}
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Status</span>
                      {renderSortIcon('status', genomeFileSortField, genomeFileSortDirection)}
                    </div>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Compatible Kit
                  </th>
                  <th
                    onClick={() => handleGenomeFileSort('created_at')}
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Created</span>
                      {renderSortIcon('created_at', genomeFileSortField, genomeFileSortDirection)}
                    </div>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {paginatedGenomeFiles.map((file) => (
                  <tr key={file.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <FileText className="w-5 h-5 text-gray-400 mr-3" />
                        <span className="text-sm font-mono text-gray-900">
                          {file.id.substring(0, 8)}...
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {getProfileName(file.profile_id)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-3 py-1 inline-flex text-xs leading-5 font-medium rounded-full ${getStatusColor(
                          file.status
                        )}`}
                      >
                        {getGenomeFileStatusLabel(file.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {file.is_compatible_kit ? (
                        <span className="text-green-600 flex items-center">
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Yes
                        </span>
                      ) : (
                        <span className="text-gray-400 flex items-center">
                          <XCircle className="w-4 h-4 mr-1" />
                          No
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDistanceToNow(file.created_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <button
                        onClick={() => handleDownloadGenomeFromTable(file.profile_id)}
                        disabled={!file.profile_id || file.status !== 'COMPLETED'}
                        className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
                        title={!file.profile_id ? 'No profile associated' : file.status !== 'COMPLETED' ? 'File must be completed first' : 'Download genome file'}
                      >
                        <Download className="w-3.5 h-3.5 mr-1" />
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {!genomeFilesLoading && renderPagination(
          genomeFileCurrentPage,
          genomeFileTotalPages,
          setGenomeFileCurrentPage,
          genomeFileItemsPerPage,
          handleGenomeFileItemsPerPageChange,
          filteredAndSortedGenomeFiles.length
        )}
      </div>

      {showUploadModal && (
        <UploadModal
          onClose={() => setShowUploadModal(false)}
          onUploadComplete={() => {
            fetchProfiles();
            fetchGenomeFiles();
          }}
        />
      )}

      {showProfileModal && (
        <ProfileModal
          onClose={() => setShowProfileModal(false)}
          onProfileCreated={fetchProfiles}
        />
      )}

      {showUserManagement && (
        <UserManagement
          onClose={() => setShowUserManagement(false)}
        />
      )}

      {showGenomeUploadModal && selectedProfile && (
        <GenomeFileUploadModal
          profileId={selectedProfile.id}
          profileName={selectedProfile.name}
          onClose={() => {
            setShowGenomeUploadModal(false);
            setSelectedProfile(null);
          }}
          onUploadComplete={handleGenomeUploadComplete}
        />
      )}

      {showProfileViewModal && selectedProfile && (
        <ProfileViewModal
          profileId={selectedProfile.id}
          job={getPrimaryJobForProfile(selectedProfile.id, genomeFileJobs)}
          genomeFile={getPrimaryGenomeFileForProfile(selectedProfile.id, genomeFiles)}
          onClose={() => {
            setShowProfileViewModal(false);
            setSelectedProfile(null);
          }}
          onDelete={() => {
            fetchProfiles();
          }}
        />
      )}

      {showProfileEditModal && selectedProfile && (
        <ProfileEditModal
          profile={selectedProfile}
          onClose={() => {
            setShowProfileEditModal(false);
            setSelectedProfile(null);
          }}
          onSave={handleProfileEditComplete}
        />
      )}

      {showDeleteConfirmModal && selectedProfile && (
        <DeleteConfirmationModal
          profileName={selectedProfile.name}
          onConfirm={confirmDelete}
          onClose={() => {
            setShowDeleteConfirmModal(false);
            setSelectedProfile(null);
          }}
        />
      )}
    </div>
  );
}
