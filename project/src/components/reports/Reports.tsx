import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  TrendingUp,
  Activity,
  Brain,
  RefreshCw,
  Loader2,
  ExternalLink,
  Download,
  X,
  Info,
  Search,
  ChevronDown,
} from 'lucide-react';
import {
  selfDecodeAPI,
  CreateProfileResponse,
  ReportRegenerateDesiredStatus,
  ReportJob,
  ReportJobStatusFilter,
} from '../../services/selfdecode';
import { useToast } from '../../contexts/ToastContext';
import {
  reportOutputTypeLabel,
  shortUuid,
  deliverableSummary,
  canDownloadPdf,
  pdfDownloadUnavailableHint,
} from '../../utils/reportJob';
import type { ReportListingType } from '../../services/selfdecode';
import {
  composedReportCacheKey,
  jobMatchesComposedFilters,
  REPORT_CATALOG_TYPE_FILTER_OPTIONS,
  REPORT_LISTING_TYPE_FILTER_OPTIONS,
  type ComposedReportMetaEntry,
} from '../../utils/reportComposedMeta';

function metaFromReportPayload(
  r: Record<string, unknown> | undefined,
  source: 'composed' | 'composed_report' | 'report_catalog',
): ComposedReportMetaEntry {
  return {
    name: typeof r?.name === 'string' ? r.name : undefined,
    report_type:
      typeof r?.report_type === 'string' ? r.report_type : undefined,
    listing_type:
      typeof r?.listing_type === 'string' ? r.listing_type : undefined,
    metaSource: source,
  };
}

function hasAnyCatalogField(e: ComposedReportMetaEntry): boolean {
  return Boolean(e.name || e.report_type || e.listing_type);
}

async function loadReportMetaEntry(
  profileId: string,
  reportId: string,
): Promise<ComposedReportMetaEntry> {
  try {
    const data = await selfDecodeAPI.getComposedProfileReport(
      profileId,
      reportId,
    );
    const r = data.report as Record<string, unknown> | undefined;
    const fromComposed = metaFromReportPayload(r, 'composed');
    if (hasAnyCatalogField(fromComposed)) {
      return fromComposed;
    }
  } catch {
    /* try ungenerated composed-report, then /report/ */
  }
  try {
    const composed = await selfDecodeAPI.getComposedReport(reportId);
    const flat = composed as Record<string, unknown>;
    const fromComposedReport = metaFromReportPayload(flat, 'composed_report');
    if (hasAnyCatalogField(fromComposedReport)) {
      return fromComposedReport;
    }
  } catch {
    /* try /report/ */
  }
  try {
    const catalog = await selfDecodeAPI.getReportCatalog(reportId);
    const cr = catalog as Record<string, unknown>;
    const fromCatalog = metaFromReportPayload(cr, 'report_catalog');
    if (hasAnyCatalogField(fromCatalog)) {
      return fromCatalog;
    }
  } catch {
    /* all failed */
  }
  return { unavailable: true };
}

const STATUS_FILTER_OPTIONS: { value: '' | ReportJobStatusFilter; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'waiting_report_gen', label: 'Waiting report gen' },
  { value: 'report_generated', label: 'Report generated' },
  { value: 'waiting_pdf', label: 'Waiting PDF' },
  { value: 'pdf_generated', label: 'PDF generated' },
  { value: 'failed_report_gen', label: 'Failed report gen' },
  { value: 'failed_pdf', label: 'Failed PDF' },
  { value: 'waiting_file_processing', label: 'Waiting file processing' },
  { value: 'file_processed', label: 'File processed' },
  { value: 'init', label: 'Init' },
];

function profileMatchesSearch(
  p: CreateProfileResponse,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    p.name.toLowerCase().includes(q) ||
    p.email.toLowerCase().includes(q) ||
    p.id.toLowerCase().includes(q)
  );
}

const DEFAULT_PDF_CONFIG: Record<string, unknown> = {
  white_labelled: true,
  company_profile: {
    company_name: 'Ella Genetics (PTY) Ltd.',
    logo: 'https://cdn.shopify.com/s/files/1/0730/1886/8033/files/4_a091f878-ad89-4f23-9ed0-71f5491533d4.svg?v=1719405023',
    professional_name: 'Ella Genetics Consulting',
    website: 'https://ellagenetics.com/',
    email: 'info@ellagenetics.com',
    phone: '+27 61 585 9620',
    address: 'Cape Town, Western Cape, South Africa',
  },
  notes:
    'The information contained in this report is based on your genetic profile and is intended for informational and wellness purposes only. It does not constitute medical advice, diagnosis, or treatment. Genetic insights reflect predispositions and are not deterministic of health outcomes. Personalised supplement recommendations are formulated to support general wellbeing and are not intended to diagnose, treat, cure, or prevent any disease. Please consult a qualified healthcare practitioner before making changes to your health, medication, or supplementation regimen. Ella Genetics (PTY) Ltd. accepts no liability for decisions made based on this report without professional medical guidance.',
  custom_page_title: 'Your Personalised DNA Report',
  client_name: '',
  lang: 'en',
  icon_style: 'emoji',
  number_of_recommendations: 15,
};

export function Reports() {
  const { showSuccess, showError } = useToast();
  const [profiles, setProfiles] = useState<CreateProfileResponse[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(true);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [desiredStatus, setDesiredStatus] =
    useState<ReportRegenerateDesiredStatus>('report_generated');
  const [regenerating, setRegenerating] = useState(false);

  const [reportJobs, setReportJobs] = useState<ReportJob[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'' | ReportJobStatusFilter>('');
  const [detailJob, setDetailJob] = useState<ReportJob | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [catalogTypeFilter, setCatalogTypeFilter] = useState<
    '' | 'standard' | 'trait' | 'gene' | 'combined' | 'aggregate' | 'non-genetic' | '__unknown__'
  >('');
  const [listingTypeFilter, setListingTypeFilter] = useState<
    '' | ReportListingType | '__unknown__'
  >('');
  const [composedMeta, setComposedMeta] = useState<
    Record<string, ComposedReportMetaEntry>
  >({});
  const [composedLoading, setComposedLoading] = useState(false);

  const [profilePickerOpen, setProfilePickerOpen] = useState(false);
  const [profileSearchInput, setProfileSearchInput] = useState('');
  const profileComboRef = useRef<HTMLDivElement>(null);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selectedProfileId) ?? null,
    [profiles, selectedProfileId],
  );

  const filteredProfilesForPicker = useMemo(
    () => profiles.filter((p) => profileMatchesSearch(p, profileSearchInput)),
    [profiles, profileSearchInput],
  );

  useEffect(() => {
    if (!profilePickerOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (
        profileComboRef.current &&
        !profileComboRef.current.contains(e.target as Node)
      ) {
        setProfilePickerOpen(false);
        setProfileSearchInput('');
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [profilePickerOpen]);

  const openJobDetail = async (job: ReportJob) => {
    setDetailJob(job);
    setDetailLoading(true);
    try {
      const fresh = await selfDecodeAPI.getReportJob(job.id);
      setDetailJob(fresh);
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Failed to load report job');
    } finally {
      setDetailLoading(false);
    }
  };

  const loadProfiles = useCallback(async () => {
    try {
      setProfilesLoading(true);
      const list = await selfDecodeAPI.getProfiles();
      setProfiles(list);
      setSelectedProfileId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id ?? '';
      });
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Failed to load profiles');
    } finally {
      setProfilesLoading(false);
    }
  }, [showError]);

  const loadReportJobs = useCallback(async () => {
    try {
      setJobsLoading(true);
      const params: {
        profile_id?: string[];
        status?: ReportJobStatusFilter;
      } = {};
      if (selectedProfileId) {
        params.profile_id = [selectedProfileId];
      }
      if (statusFilter) {
        params.status = statusFilter;
      }
      const jobs = await selfDecodeAPI.listReportJobs(
        Object.keys(params).length ? params : undefined,
      );
      setReportJobs(jobs);
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Failed to load report jobs');
      setReportJobs([]);
    } finally {
      setJobsLoading(false);
    }
  }, [selectedProfileId, statusFilter, showError]);

  useEffect(() => {
    setCatalogTypeFilter('');
    setListingTypeFilter('');
  }, [selectedProfileId]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const pairs: { key: string; profileId: string; reportId: string }[] = [];
      const seen = new Set<string>();
      for (const j of reportJobs) {
        const pid = j.profile_id;
        const rid = j.report_id;
        const key = composedReportCacheKey(pid, rid);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        pairs.push({ key, profileId: String(pid), reportId: String(rid) });
      }
      if (pairs.length === 0) {
        setComposedMeta({});
        setComposedLoading(false);
        return;
      }
      setComposedMeta({});
      setComposedLoading(true);
      const next: Record<string, ComposedReportMetaEntry> = {};
      const batchSize = 6;
      for (let i = 0; i < pairs.length; i += batchSize) {
        if (cancelled) return;
        const slice = pairs.slice(i, i + batchSize);
        const batch = await Promise.all(
          slice.map(async ({ key, profileId, reportId }) => {
            const entry = await loadReportMetaEntry(profileId, reportId);
            return { key, entry };
          }),
        );
        for (const { key, entry } of batch) next[key] = entry;
        setComposedMeta({ ...next });
      }
      if (cancelled) return;
      setComposedLoading(false);
    };
    void run();
    return () => {
      cancelled = true;
      setComposedLoading(false);
    };
  }, [reportJobs]);

  const sortedReportJobs = useMemo(() => {
    const time = (job: ReportJob) => {
      if (!job.created_at) return 0;
      const t = new Date(job.created_at).getTime();
      return Number.isFinite(t) ? t : 0;
    };
    return [...reportJobs].sort((a, b) => time(b) - time(a));
  }, [reportJobs]);

  const filteredReportJobs = useMemo(() => {
    if (!catalogTypeFilter && !listingTypeFilter) return sortedReportJobs;
    return sortedReportJobs.filter((job) =>
      jobMatchesComposedFilters(
        job.profile_id,
        job.report_id,
        composedMeta,
        catalogTypeFilter,
        listingTypeFilter,
      ),
    );
  }, [sortedReportJobs, catalogTypeFilter, listingTypeFilter, composedMeta]);

  const hasComposedMetaFilter = Boolean(catalogTypeFilter || listingTypeFilter);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  useEffect(() => {
    if (!profilesLoading) {
      loadReportJobs();
    }
  }, [profilesLoading, loadReportJobs]);

  const handleRegenerateAll = async () => {
    if (!selectedProfileId) {
      showError('Select a profile');
      return;
    }
    try {
      setRegenerating(true);
      const jobs = await selfDecodeAPI.regenerateAllReports({
        profile_id: selectedProfileId,
        desired_status: desiredStatus,
        pdf_config: DEFAULT_PDF_CONFIG,
      });
      showSuccess(
        `Report generation queued (${jobs.length} job${jobs.length === 1 ? '' : 's'}).`,
      );
      await loadReportJobs();
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Failed to generate reports');
    } finally {
      setRegenerating(false);
    }
  };

  const refreshAll = async () => {
    await loadProfiles();
    await loadReportJobs();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 tracking-wider">
          Reports
        </h2>
        <p className="text-gray-500 mt-1 font-extralight">
          View your genetic analysis reports and insights
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
        <h3 className="text-lg font-bold text-gray-900 mb-2">Generate reports</h3>
        <p className="text-sm text-gray-500 mb-4">
          Queue report generation for a SelfDecode profile (
          <code className="text-xs bg-gray-100 px-1 rounded">
            POST /report-job/generate-all/
          </code>
          ). List jobs via{' '}
          <code className="text-xs bg-gray-100 px-1 rounded">GET /report-job/</code>.
        </p>
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-4 items-stretch sm:items-end">
          <div
            className="flex-1 min-w-[200px] relative"
            ref={profileComboRef}
          >
            <label
              className="block text-sm font-medium text-gray-700 mb-1"
              htmlFor="reports-profile-combobox"
            >
              Profile
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                id="reports-profile-combobox"
                type="text"
                role="combobox"
                aria-expanded={profilePickerOpen}
                aria-controls="reports-profile-listbox"
                aria-autocomplete="list"
                autoComplete="off"
                placeholder={
                  profilesLoading
                    ? 'Loading profiles…'
                    : profiles.length === 0
                      ? 'No profiles'
                      : 'Search name, email, or id…'
                }
                readOnly={!profilePickerOpen}
                disabled={profilesLoading || profiles.length === 0}
                className="w-full border border-gray-300 rounded-lg pl-9 pr-9 py-2 text-gray-900 bg-white read-only:cursor-pointer disabled:bg-gray-50 disabled:text-gray-500"
                value={
                  profilePickerOpen
                    ? profileSearchInput
                    : selectedProfile
                      ? `${selectedProfile.name} (${selectedProfile.email})`
                      : ''
                }
                onChange={(e) => setProfileSearchInput(e.target.value)}
                onFocus={() => {
                  if (!profilePickerOpen) {
                    setProfilePickerOpen(true);
                    setProfileSearchInput('');
                  }
                }}
              />
              <button
                type="button"
                tabIndex={-1}
                aria-label="Open profile list"
                disabled={profilesLoading || profiles.length === 0}
                className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (profilesLoading || profiles.length === 0) return;
                  if (profilePickerOpen) {
                    setProfilePickerOpen(false);
                    setProfileSearchInput('');
                  } else {
                    setProfilePickerOpen(true);
                    setProfileSearchInput('');
                  }
                }}
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${profilePickerOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
            {profilePickerOpen &&
              !profilesLoading &&
              profiles.length > 0 && (
                <ul
                  id="reports-profile-listbox"
                  role="listbox"
                  className="absolute z-20 left-0 right-0 mt-1 max-h-56 overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg py-1"
                >
                  {filteredProfilesForPicker.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-gray-500">
                      No matching profiles
                    </li>
                  ) : (
                    filteredProfilesForPicker.map((p) => (
                      <li key={p.id} role="presentation">
                        <button
                          type="button"
                          role="option"
                          aria-selected={p.id === selectedProfileId}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 ${
                            p.id === selectedProfileId
                              ? 'bg-primary/10 text-gray-900 font-medium'
                              : 'text-gray-800'
                          }`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setSelectedProfileId(p.id);
                            setProfilePickerOpen(false);
                            setProfileSearchInput('');
                          }}
                        >
                          <span className="block truncate">{p.name}</span>
                          <span className="block text-xs text-gray-500 truncate">
                            {p.email} · {shortUuid(p.id, 8)}
                          </span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
          </div>
          <div className="w-full sm:w-56">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Target
            </label>
            <select
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 bg-white"
              value={desiredStatus}
              onChange={(e) =>
                setDesiredStatus(e.target.value as ReportRegenerateDesiredStatus)
              }
            >
              <option value="report_generated">
                Analysis data only (no PDF file)
              </option>
              <option value="pdf_generated">
                PDF file (download when ready)
              </option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleRegenerateAll}
            disabled={
              regenerating ||
              profilesLoading ||
              !selectedProfileId ||
              profiles.length === 0
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {regenerating ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <RefreshCw className="w-5 h-5" />
            )}
            Generate reports
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Report jobs</p>
              <p className="text-3xl font-bold text-gray-900">
                {hasComposedMetaFilter ? filteredReportJobs.length : reportJobs.length}
              </p>
              {hasComposedMetaFilter && reportJobs.length > 0 ? (
                <p className="text-xs text-gray-400 mt-1">
                  {filteredReportJobs.length} of {reportJobs.length} after composed filters
                </p>
              ) : null}
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <FileText className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Health Insights</p>
              <p className="text-3xl font-bold text-gray-900">—</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Activity className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">DNA Traits</p>
              <p className="text-3xl font-bold text-gray-900">—</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Brain className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Risk Factors</p>
              <p className="text-3xl font-bold text-gray-900">—</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Report jobs</h3>
            <p className="text-sm text-gray-500 mt-0.5">
              GET <code className="text-xs bg-gray-100 px-1 rounded">/report-job/</code>
              {selectedProfileId ? ' — filtered by selected profile' : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white min-w-[160px]"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as '' | ReportJobStatusFilter)
              }
            >
              {STATUS_FILTER_OPTIONS.map((o) => (
                <option key={o.value || 'all'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white min-w-[168px]"
              value={catalogTypeFilter}
              onChange={(e) =>
                setCatalogTypeFilter(
                  e.target.value as typeof catalogTypeFilter,
                )
              }
              disabled={composedLoading && Object.keys(composedMeta).length === 0}
              title="report.report_type from GET composed-profile-report"
            >
              {REPORT_CATALOG_TYPE_FILTER_OPTIONS.map((o) => (
                <option key={o.value || 'all-types'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white min-w-[168px]"
              value={listingTypeFilter}
              onChange={(e) =>
                setListingTypeFilter(e.target.value as typeof listingTypeFilter)
              }
              disabled={composedLoading && Object.keys(composedMeta).length === 0}
              title="report.listing_type from GET composed-profile-report"
            >
              {REPORT_LISTING_TYPE_FILTER_OPTIONS.map((o) => (
                <option key={o.value || 'all-listing'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadReportJobs()}
              disabled={jobsLoading}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-primary border border-primary rounded-lg hover:bg-primary/5 disabled:opacity-50"
            >
              {jobsLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Refresh jobs
            </button>
            <button
              type="button"
              onClick={() => refreshAll()}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Refresh all
            </button>
          </div>
        </div>

        {jobsLoading && reportJobs.length === 0 ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
          </div>
        ) : reportJobs.length === 0 ? (
          <div className="text-center py-12 px-6">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">No report jobs for this filter</p>
            <p className="text-sm text-gray-400 mt-2">
              Generate reports or adjust profile / status filter
            </p>
          </div>
        ) : filteredReportJobs.length === 0 ? (
          <div className="text-center py-12 px-6">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">No jobs match the composed filters</p>
            <p className="text-sm text-gray-400 mt-2">
              Clear catalog type and/or listing type filters, or wait for composed data to load
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Job
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Job target
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Report ID
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Catalog
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Status
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Deliverable
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Profile
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Created
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700">
                    Download
                  </th>
                  <th className="text-left px-3 py-3 font-semibold text-gray-700 w-24">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredReportJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-gray-50/80">
                    <td
                      className="px-3 py-3 font-mono text-xs text-gray-700"
                      title={job.id}
                    >
                      {shortUuid(job.id, 10)}
                    </td>
                    <td className="px-3 py-3 text-gray-800">
                      <span className="font-medium">
                        {reportOutputTypeLabel(
                          typeof job.desired_status === 'string'
                            ? job.desired_status
                            : undefined,
                        )}
                      </span>
                      {job.desired_status && (
                        <span className="block text-xs text-gray-500 font-mono mt-0.5">
                          {job.desired_status}
                        </span>
                      )}
                    </td>
                    <td
                      className="px-3 py-3 font-mono text-xs text-gray-600 max-w-[100px] truncate"
                      title={job.report_id ? String(job.report_id) : undefined}
                    >
                      {job.report_id ? shortUuid(String(job.report_id), 12) : '—'}
                    </td>
                    <td className="px-3 py-3 text-gray-800 text-xs max-w-[220px]">
                      {(() => {
                        const rid =
                          job.report_id != null && String(job.report_id).trim() !== ''
                            ? String(job.report_id)
                            : null;
                        const key = composedReportCacheKey(
                          job.profile_id,
                          job.report_id,
                        );
                        const idHint = rid ? (
                          <p
                            className="font-mono text-[10px] text-gray-500 truncate"
                            title={rid}
                          >
                            {shortUuid(rid, 14)}
                          </p>
                        ) : null;

                        if (!key) {
                          return (
                            <div className="space-y-0.5">
                              <span className="text-gray-400">Missing profile/report id</span>
                              {idHint}
                            </div>
                          );
                        }
                        if (composedLoading && !composedMeta[key]) {
                          return (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 text-gray-500">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Loading…
                              </span>
                              {idHint}
                            </div>
                          );
                        }
                        const m = composedMeta[key];
                        if (m?.unavailable) {
                          return (
                            <div className="space-y-1">
                              <p
                                className="text-amber-800/90 leading-snug"
                                title="All fallbacks failed: composed-profile-report, then GET /composed-report/{id}/, then GET /report/{id}/. Check proxy deployment and SelfDecode env."
                              >
                                No catalog metadata
                              </p>
                              {idHint}
                            </div>
                          );
                        }
                        const hasMeta =
                          Boolean(m?.name) ||
                          Boolean(m?.report_type) ||
                          Boolean(m?.listing_type);
                        return (
                          <div className="space-y-1">
                            {m?.name ? (
                              <p className="font-medium text-gray-900 line-clamp-2 leading-snug">
                                {m.name}
                              </p>
                            ) : null}
                            <div className="flex flex-wrap gap-1">
                              {m?.report_type ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[10px] uppercase tracking-wide">
                                  {m.report_type}
                                </span>
                              ) : null}
                              {m?.listing_type ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-900 font-mono text-[10px] tracking-wide border border-amber-200/80">
                                  {m.listing_type}
                                </span>
                              ) : null}
                            </div>
                            {!hasMeta ? (
                              <div className="space-y-0.5">
                                <p className="text-gray-500 leading-snug">
                                  No name/type in composed response
                                </p>
                                {idHint}
                              </div>
                            ) : null}
                            {hasMeta && m?.metaSource === 'composed_report' ? (
                              <p className="text-[10px] text-gray-400 leading-tight">
                                Non-personalized template (GET /composed-report/) — profile
                                specifics need composed-profile-report
                              </p>
                            ) : null}
                            {hasMeta && m?.metaSource === 'report_catalog' ? (
                              <p className="text-[10px] text-gray-400 leading-tight">
                                GET /report/ fallback (profile-composed and composed-report
                                unavailable)
                              </p>
                            ) : null}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-gray-800 max-w-[140px]">
                      {job.status ?? '—'}
                    </td>
                    <td className="px-3 py-3 text-gray-700 text-xs max-w-[140px]">
                      {deliverableSummary(job)}
                    </td>
                    <td
                      className="px-3 py-3 font-mono text-xs text-gray-600 max-w-[100px] truncate"
                      title={job.profile_id}
                    >
                      {shortUuid(job.profile_id, 8)}
                    </td>
                    <td className="px-3 py-3 text-gray-600 whitespace-nowrap text-xs">
                      {job.created_at
                        ? new Date(job.created_at).toLocaleString()
                        : '—'}
                    </td>
                    <td className="px-3 py-3 max-w-[9rem]">
                      {canDownloadPdf(job) ? (
                        <a
                          href={String(job.pdf_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shadow-sm"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </a>
                      ) : (
                        <span
                          className="text-gray-500 text-xs leading-snug block"
                          title={
                            job.desired_status === 'report_generated'
                              ? 'This job type stops at report data. Use Target "PDF file" and Generate reports to create a downloadable PDF.'
                              : undefined
                          }
                        >
                          {pdfDownloadUnavailableHint(job)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => openJobDetail(job)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-primary border border-primary/40 rounded-md hover:bg-primary/5"
                      >
                        <Info className="w-3.5 h-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-job-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailJob(null);
          }}
        >
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <h4
                id="report-job-detail-title"
                className="text-lg font-bold text-gray-900"
              >
                Report job
              </h4>
              <button
                type="button"
                onClick={() => setDetailJob(null)}
                className="p-1 rounded-lg text-gray-500 hover:bg-gray-100"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-4 text-sm">
              {detailLoading && (
                <div className="flex items-center gap-2 text-gray-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Refreshing from API…
                </div>
              )}
              <dl className="space-y-2">
                <div>
                  <dt className="text-gray-500 text-xs uppercase tracking-wide">
                    Job target
                  </dt>
                  <dd className="font-medium text-gray-900">
                    {reportOutputTypeLabel(
                      typeof detailJob.desired_status === 'string'
                        ? detailJob.desired_status
                        : undefined,
                    )}
                  </dd>
                </div>
                {(() => {
                  const ck = composedReportCacheKey(
                    detailJob.profile_id,
                    detailJob.report_id,
                  );
                  const cm = ck ? composedMeta[ck] : undefined;
                  if (!ck) return null;
                  return (
                    <div>
                      <dt className="text-gray-500 text-xs uppercase tracking-wide">
                        Catalog
                      </dt>
                      <dd className="text-gray-900 text-sm space-y-1">
                        {composedLoading && !cm ? (
                          <span className="inline-flex items-center gap-1 text-gray-500">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Loading…
                          </span>
                        ) : cm?.unavailable ? (
                          <span className="text-gray-500">
                            Not available (profile-composed, composed-report, and /report/)
                          </span>
                        ) : (
                          <>
                            {cm?.name ? (
                              <p className="font-medium">{cm.name}</p>
                            ) : null}
                            <div className="flex flex-col gap-0.5 font-mono text-xs text-slate-700">
                              {cm?.report_type ? (
                                <span>type: {cm.report_type}</span>
                              ) : null}
                              {cm?.listing_type ? (
                                <span>listing: {cm.listing_type}</span>
                              ) : null}
                            </div>
                            {!cm?.report_type && !cm?.listing_type ? (
                              <span className="text-gray-500">—</span>
                            ) : null}
                            {cm?.metaSource === 'composed_report' ? (
                              <p className="text-xs text-gray-400">
                                Source: GET /composed-report/ (ungenerated template)
                              </p>
                            ) : null}
                            {cm?.metaSource === 'report_catalog' ? (
                              <p className="text-xs text-gray-400">
                                Source: GET /report/ (last fallback)
                              </p>
                            ) : null}
                          </>
                        )}
                      </dd>
                    </div>
                  );
                })()}
                <div>
                  <dt className="text-gray-500 text-xs uppercase tracking-wide">
                    Job ID
                  </dt>
                  <dd className="font-mono text-xs break-all">{detailJob.id}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 text-xs uppercase tracking-wide">
                    Report ID
                  </dt>
                  <dd className="font-mono text-xs break-all">
                    {detailJob.report_id
                      ? String(detailJob.report_id)
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-500 text-xs uppercase tracking-wide">
                    Status
                  </dt>
                  <dd className="font-mono text-xs">{detailJob.status ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 text-xs uppercase tracking-wide">
                    Deliverable
                  </dt>
                  <dd>{deliverableSummary(detailJob)}</dd>
                </div>
                {detailJob.error ? (
                  <div>
                    <dt className="text-gray-500 text-xs uppercase tracking-wide">
                      Error
                    </dt>
                    <dd className="text-red-600 text-xs">{detailJob.error}</dd>
                  </div>
                ) : null}
                {detailJob.pdf_file_name ? (
                  <div>
                    <dt className="text-gray-500 text-xs uppercase tracking-wide">
                      PDF file name
                    </dt>
                    <dd className="text-xs">{detailJob.pdf_file_name}</dd>
                  </div>
                ) : null}
              </dl>
              {canDownloadPdf(detailJob) ? (
                <a
                  href={String(detailJob.pdf_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                >
                  <Download className="w-5 h-5" />
                  Download PDF
                  <ExternalLink className="w-4 h-4 opacity-80" />
                </a>
              ) : (
                <p className="text-xs text-gray-500 text-center py-2 border border-dashed border-gray-200 rounded-lg">
                  No presigned PDF URL yet. When status reaches PDF complete, open
                  again after &quot;Refresh jobs&quot; or reopen this dialog.
                </p>
              )}
              {detailJob.pdf_config &&
                typeof detailJob.pdf_config === 'object' && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-gray-600 font-medium">
                      PDF config (JSON)
                    </summary>
                    <pre className="mt-2 p-2 bg-gray-50 rounded overflow-x-auto max-h-40 text-[11px]">
                      {JSON.stringify(detailJob.pdf_config, null, 2)}
                    </pre>
                  </details>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
