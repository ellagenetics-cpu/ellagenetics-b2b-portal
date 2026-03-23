const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Supabase Edge Functions validate `Authorization` as a JWT.
 * Publishable keys (`sb_publishable_...`) are not JWTs → 401 "Invalid Token or Protected Header formatting".
 * Use the **anon public JWT** from Dashboard → Settings → API (starts with `eyJ`), via this env or as `VITE_SUPABASE_ANON_KEY`.
 */
function getSupabaseJwtForEdgeFunctions(): string {
  const explicit = import.meta.env.VITE_SUPABASE_FUNCTIONS_JWT?.trim();
  if (explicit) return explicit;
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';
  if (anon.startsWith('eyJ')) return anon;
  return '';
}

/** Parse SelfDecode / DRF-style JSON error bodies into a single message. */
function formatSelfDecodeErrorData(data: unknown): string | null {
  if (data == null || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;

  if (typeof d.detail === 'string' && d.detail.trim()) return d.detail.trim();
  if (Array.isArray(d.detail)) {
    const parts = d.detail.filter((x) => typeof x === 'string') as string[];
    if (parts.length) return parts.join('; ');
  }

  if (typeof d.message === 'string' && d.message.trim()) return d.message.trim();

  const fieldParts: string[] = [];
  for (const [key, v] of Object.entries(d)) {
    if (key === 'detail' || key === 'message') continue;
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) {
      fieldParts.push(`${key}: ${(v as string[]).join(', ')}`);
    } else if (typeof v === 'string' && v.trim()) {
      fieldParts.push(`${key}: ${v}`);
    }
  }
  if (fieldParts.length) return fieldParts.join('; ');
  return null;
}

function normalizePresignedUploadResponse(data: unknown): PresignedPostURL {
  if (data == null || typeof data !== 'object') {
    throw new Error('Invalid presigned upload response from SelfDecode (not an object).');
  }
  const raw = data as Record<string, unknown>;
  const nested =
    raw.data && typeof raw.data === 'object' ? (raw.data as Record<string, unknown>) : null;
  const pick = (o: Record<string, unknown>) =>
    (typeof o.file_id === 'string' && o.file_id) ||
    (typeof o.fileId === 'string' && o.fileId) ||
    (typeof o.id === 'string' && o.id) ||
    (typeof o.genome_file_id === 'string' && o.genome_file_id) ||
    '';

  const fileId = pick(raw) || (nested ? pick(nested) : '');
  const url = typeof raw.url === 'string' ? raw.url : '';
  const fields = raw.fields;
  if (!fileId || !url) {
    throw new Error(
      'Invalid presigned upload response from SelfDecode (missing file id or upload URL). ' +
        'Check the upload-file API response shape.',
    );
  }
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    throw new Error(
      'Invalid presigned upload response from SelfDecode (missing S3 form fields).',
    );
  }
  const stringFields: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields as Record<string, unknown>)) {
    stringFields[k] = v == null ? '' : String(v);
  }
  return { url, fields: stringFields, file_id: fileId };
}

export interface GenomeFileListItem {
  id: string;
  filename: string;
  upload_date: string;
  status: string;
  file_size?: number;
}

export interface BulkUploadRequest {
  files: Array<{
    filename: string;
    file_data: string;
    user_id?: string;
  }>;
}

export interface BulkUploadResponse {
  job_id: string;
  status: string;
  message: string;
  uploaded_files: number;
}

export interface JobStatusResponse {
  job_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress?: number;
  result?: unknown;
  error?: string;
}

export interface CreateProfileRequest {
  name: string;
  email: string;
  ethnicity?: string;
  secondary_ethnicity?: string;
  sex: 'Male' | 'Female';
  birth_day?: number;
  birth_month?: number;
  birth_year: number;
  height?: number;
  weight?: number;
}

export interface CreateProfileResponse {
  id: string;
  name: string;
  email: string;
  ethnicity?: string;
  secondary_ethnicity?: string;
  sex: 'Male' | 'Female';
  birth_day?: number;
  birth_month?: number;
  birth_year: number;
  height?: number;
  weight?: number;
  created_at: string;
}

export interface ProfileListParams {
  created_at?: string;
  created_at_gte?: string;
  created_at_lte?: string;
  email?: string;
  name?: string;
}

export interface PresignedPostURL {
  url: string;
  fields: Record<string, string>;
  file_id: string;
}

export interface DownloadUrlResponse {
  download_url: string;
}

export interface GenomeFileJob {
  id: string;
  user_id: string;
  status: 'waiting_file_processing' | 'file_processed' | 'failed_file_processing';
  handling_failed: boolean;
  created_at: string;
  finished_at: string | null;
  error: string;
  file_provider: string | null;
  file_chipset: string | null;
  profile_id: string;
}

export interface GenomeFile {
  id: string;
  profile_id: string | null;
  status: 'CREATED' | 'UPLOADING' | 'UPLOADED' | 'UPLOAD_ERROR' | 'SCANNING' | 'SCANNED' | 'COMPLETED' | 'ERROR';
  created_at: string;
  file_processing_version: string | null;
  is_compatible_kit: boolean;
}

export interface GenomeFileListParams {
  created_at_gte?: string;
  created_at_lte?: string;
  profile_id?: string[];
  status?: ('CREATED' | 'UPLOADING' | 'UPLOADED' | 'UPLOAD_ERROR' | 'SCANNING' | 'SCANNED' | 'COMPLETED' | 'ERROR')[];
}

export interface CreateGenomeFileJobRequest {
  profile_id: string;
  file_id: string;
  reverse_file_id?: string;
}

/** SelfDecode B2B: POST /report-job/regenerate/regenerate-all/ */
export type ReportRegenerateDesiredStatus = 'report_generated' | 'pdf_generated';

export interface ReportJobRegenerateAllRequest {
  profile_id: string;
  desired_status: ReportRegenerateDesiredStatus;
  pdf_file_name?: string;
  pdf_config?: Record<string, unknown>;
}

export type ReportJobStatusFilter =
  | 'failed_downloading_file'
  | 'failed_file_processing'
  | 'failed_pdf'
  | 'failed_report_gen'
  | 'failed_uploading_file'
  | 'file_processed'
  | 'init'
  | 'pdf_generated'
  | 'profile_upserted'
  | 'report_generated'
  | 'waiting_file_processing'
  | 'waiting_pdf'
  | 'waiting_report_gen';

/** GET /report-job/ query params */
export interface ReportJobListParams {
  created_at_gte?: string;
  created_at_lte?: string;
  profile_id?: string[];
  report_id?: string[];
  status?: ReportJobStatusFilter;
}

export interface ReportJob {
  id: string;
  user_id?: string;
  status?: string;
  handling_failed?: boolean;
  profile_id?: string;
  report_id?: string;
  desired_status?: string;
  error?: string;
  pdf_url?: string | null;
  pdf_file_name?: string;
  created_at?: string;
  finished_at?: string | null;
  report_requested_at?: string | null;
  pdf_requested_at?: string | null;
  pdf_config?: Record<string, unknown>;
  profile_report_id?: string | null;
  [key: string]: unknown;
}

/** SelfDecode `report.report_type` (catalog), from composed-profile-report. */
export type ReportCatalogType =
  | 'standard'
  | 'trait'
  | 'gene'
  | 'combined'
  | 'aggregate'
  | 'non-genetic';

/** SelfDecode `report.listing_type`, from composed-profile-report. */
export type ReportListingType =
  | 'medicinal'
  | 'non-medicinal'
  | 'category'
  | 'experimental'
  | 'disease'
  | 'functional'
  | 'custom';

/** GET /report/{id}/ — catalog fields used when composed-profile-report fails. */
export interface ReportCatalogRecord {
  id?: string;
  name?: string;
  report_type?: ReportCatalogType | string;
  listing_type?: ReportListingType | string;
  slug?: string;
  [key: string]: unknown;
}

/** GET /composed-report/{id}/ — ungenerated report template (non-personalized). */
export type ComposedReport = ReportCatalogRecord;

/** GET composed-profile-report — subset used for jobs table + filtering. */
export interface ComposedProfileReport {
  id?: string;
  report_id?: string;
  profile_id?: string;
  status?: string;
  report?: {
    id?: string;
    name?: string;
    report_type?: ReportCatalogType | string;
    listing_type?: ReportListingType | string;
    slug?: string;
    area?: string[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

class SelfDecodeAPI {
  private proxyURL: string;
  private readonly functionsJwt: string;

  constructor() {
    // In dev, use same-origin path so Vite can proxy to Supabase (avoids CORS preflight failures).
    this.proxyURL = import.meta.env.DEV
      ? '/functions/v1/selfdecode-proxy'
      : `${SUPABASE_URL}/functions/v1/selfdecode-proxy`;

    this.functionsJwt = getSupabaseJwtForEdgeFunctions();

    console.log('SelfDecode API Configuration:', {
      proxyURL: this.proxyURL,
      hasSupabaseUrl: !!SUPABASE_URL,
      hasSupabaseKey: !!SUPABASE_ANON_KEY,
      hasEdgeFunctionsJwt: !!this.functionsJwt,
      devProxy: import.meta.env.DEV,
    });

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      throw new Error('Supabase configuration is missing');
    }

    if (!this.functionsJwt) {
      throw new Error(
        'Edge Functions need a JWT anon key. If VITE_SUPABASE_ANON_KEY is sb_publishable_..., add ' +
          'VITE_SUPABASE_FUNCTIONS_JWT to .env.local with the anon "public" JWT from Supabase Dashboard → Settings → API (starts with eyJ).',
      );
    }
  }

  private getProxyHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.functionsJwt}`,
      apikey: this.functionsJwt,
      'Content-Type': 'application/json',
    };
  }

  private async proxyRequest(action: string, body?: unknown): Promise<any> {
    const url = `${this.proxyURL}?action=${action}`;

    console.log('Making proxy request:', { url, action, body });

    const response = await fetch(url, {
      method: 'POST',
      headers: this.getProxyHeaders(),
      body: JSON.stringify(body || {}),
    });

    let result: Record<string, unknown>;
    try {
      result = (await response.json()) as Record<string, unknown>;
    } catch {
      throw new Error(`Proxy returned non-JSON (HTTP ${response.status})`);
    }

    console.log('Proxy response:', result);

    // Supabase gateway errors (e.g. function not deployed): { code, message }
    if (!response.ok) {
      const msg =
        (typeof result.message === 'string' && result.message) ||
        (typeof result.error === 'string' && result.error) ||
        response.statusText ||
        `HTTP ${response.status}`;
      const code = typeof result.code === 'string' ? result.code : undefined;
      console.error('Proxy HTTP error:', { status: response.status, result });
      throw new Error(code ? `${code}: ${msg}` : msg);
    }

    // Edge function wrapper: { ok, status, statusText, data, error }
    if (result.ok === false) {
      const errorDetails = {
        status: result.status,
        statusText: result.statusText,
        error: result.error,
        data: result.data,
      };
      console.error('API request failed:', errorDetails);
      const data = result.data;
      const formatted = formatSelfDecodeErrorData(data);
      throw new Error(
        formatted ||
          (typeof result.error === 'string' && result.error) ||
          (typeof result.statusText === 'string' && result.statusText) ||
          `SelfDecode API error (HTTP ${String(result.status)})`
      );
    }

    return result.data;
  }

  async listGenomeFiles(): Promise<GenomeFileListItem[]> {
    try {
      const data = await this.proxyRequest('genome_file_list');
      return Array.isArray(data) ? data : (data.files || []);
    } catch (error) {
      console.error('Error listing genome files:', error);
      throw error;
    }
  }

  async bulkUploadGenomeFiles(request: BulkUploadRequest): Promise<BulkUploadResponse> {
    try {
      return await this.proxyRequest('genome_file_bulk_upload', request);
    } catch (error) {
      console.error('Error uploading genome files:', error);
      throw error;
    }
  }

  async getJobStatus(jobId: string): Promise<JobStatusResponse> {
    try {
      return await this.proxyRequest('genome_file_job_get', { id: jobId });
    } catch (error) {
      console.error('Error getting job status:', error);
      throw error;
    }
  }

  async uploadFile(file: File, userId?: string): Promise<BulkUploadResponse> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = async () => {
        try {
          const base64Data = reader.result as string;
          const base64Content = base64Data.split(',')[1];

          const response = await this.bulkUploadGenomeFiles({
            files: [
              {
                filename: file.name,
                file_data: base64Content,
                user_id: userId,
              },
            ],
          });

          resolve(response);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };

      reader.readAsDataURL(file);
    });
  }

  async createProfile(profileData: CreateProfileRequest): Promise<CreateProfileResponse> {
    console.log('Creating profile:', profileData);

    try {
      const result = await this.proxyRequest('profile_create', profileData);
      console.log('Profile created successfully:', result);
      return result;
    } catch (error) {
      console.error('Error creating profile (detailed):', {
        error,
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  }

  async getProfile(profileId: string): Promise<CreateProfileResponse> {
    try {
      return await this.proxyRequest('profile_get', { id: profileId });
    } catch (error) {
      console.error('Error getting profile:', error);
      throw error;
    }
  }

  async updateProfile(profileId: string, profileData: Partial<CreateProfileRequest>): Promise<CreateProfileResponse> {
    try {
      return await this.proxyRequest('profile_update', { id: profileId, data: profileData });
    } catch (error) {
      console.error('Error updating profile:', error);
      throw error;
    }
  }

  async deleteProfile(profileId: string): Promise<void> {
    try {
      await this.proxyRequest('profile_destroy', { id: profileId });
    } catch (error) {
      console.error('Error deleting profile:', error);
      throw error;
    }
  }

  async getProfiles(params?: ProfileListParams): Promise<CreateProfileResponse[]> {
    try {
      return await this.proxyRequest('profile_list', params);
    } catch (error) {
      console.error('Error getting profiles:', error);
      throw error;
    }
  }

  async getPresignedUploadUrl(): Promise<PresignedPostURL> {
    try {
      const data = await this.proxyRequest('upload_file_create');
      return normalizePresignedUploadResponse(data);
    } catch (error) {
      console.error('Error getting presigned URL:', error);
      throw error;
    }
  }

  async uploadFileToS3(presignedData: PresignedPostURL, file: File): Promise<void> {
    try {
      const formData = new FormData();
      Object.entries(presignedData.fields).forEach(([key, value]) => {
        formData.append(key, value);
      });
      formData.append('file', file);

      const response = await fetch(presignedData.url, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`S3 upload failed: ${response.statusText}`);
      }
    } catch (error) {
      console.error('Error uploading to S3:', error);
      throw error;
    }
  }

  async downloadGenomeFile(profileId: string): Promise<DownloadUrlResponse> {
    try {
      return await this.proxyRequest('genome_file_download', { profile_id: profileId });
    } catch (error) {
      console.error('Error downloading genome file:', error);
      throw error;
    }
  }

  async downloadFullGenomeFile(profileId: string): Promise<DownloadUrlResponse> {
    try {
      return await this.proxyRequest('full_genome_download', { profile_id: profileId });
    } catch (error) {
      console.error('Error downloading full genome file:', error);
      throw error;
    }
  }

  async listGenomeFileJobs(profileIds?: string[]): Promise<GenomeFileJob[]> {
    try {
      return await this.proxyRequest('genome_file_job_list', { profile_ids: profileIds });
    } catch (error) {
      console.error('Error listing genome file jobs:', error);
      throw error;
    }
  }

  async getGenomeFileJob(jobId: string): Promise<GenomeFileJob> {
    try {
      return await this.proxyRequest('genome_file_job_get', { id: jobId });
    } catch (error) {
      console.error('Error getting genome file job:', error);
      throw error;
    }
  }

  async createGenomeFileJob(request: CreateGenomeFileJobRequest): Promise<GenomeFileJob> {
    try {
      return await this.proxyRequest('genome_file_job_create', request);
    } catch (error) {
      console.error('Error creating genome file job:', error);
      throw error;
    }
  }

  async listGenomeFilesDetailed(params?: GenomeFileListParams): Promise<GenomeFile[]> {
    try {
      return await this.proxyRequest('genome_file_list', params);
    } catch (error) {
      console.error('Error listing genome files:', error);
      throw error;
    }
  }

  async getGenomeFile(fileId: string): Promise<GenomeFile> {
    try {
      return await this.proxyRequest('genome_file_get', { id: fileId });
    } catch (error) {
      console.error('Error getting genome file:', error);
      throw error;
    }
  }

  /**
   * Regenerate all failed or outdated reports for a profile (Health Reports API).
   */
  async regenerateAllReports(
    request: ReportJobRegenerateAllRequest,
  ): Promise<ReportJob[]> {
    try {
      const data = await this.proxyRequest('report_job_generate_all', request);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error regenerating reports:', error);
      throw error;
    }
  }

  /** GET /report-job/{id}/ — single report job (fresher pdf_url, etc.) */
  async getReportJob(jobId: string): Promise<ReportJob> {
    try {
      return await this.proxyRequest('report_job_get', { id: jobId });
    } catch (error) {
      console.error('Error getting report job:', error);
      throw error;
    }
  }

  /** GET /report-job/ — list report jobs */
  async listReportJobs(params?: ReportJobListParams): Promise<ReportJob[]> {
    try {
      const data = await this.proxyRequest('report_job_list', params ?? {});
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error listing report jobs:', error);
      throw error;
    }
  }

  /**
   * GET /composed-profile-report/profile/{profile_id}/report/{report_id}/
   * Personalized / generated report payload. For ungenerated templates use {@link getComposedReport}.
   */
  async getComposedProfileReport(
    profileId: string,
    reportId: string,
  ): Promise<ComposedProfileReport> {
    try {
      return await this.proxyRequest('composed_profile_report_get', {
        profile_id: profileId,
        report_id: reportId,
      });
    } catch (error) {
      console.error('Error loading composed profile report:', error);
      throw error;
    }
  }

  /**
   * GET /composed-report/{id}/ — non-personalized report details (ungenerated template).
   * Prefer this before GET /report/{id}/ when composed-profile-report is unavailable.
   */
  async getComposedReport(reportId: string): Promise<ComposedReport> {
    try {
      return await this.proxyRequest('composed_report_get', { id: reportId });
    } catch (error) {
      console.error('Error loading composed report:', error);
      throw error;
    }
  }

  /** GET /report/{id}/ — static report metadata (last fallback for catalog column / filters). */
  async getReportCatalog(reportId: string): Promise<ReportCatalogRecord> {
    try {
      return await this.proxyRequest('report_catalog_get', { id: reportId });
    } catch (error) {
      console.error('Error loading report catalog:', error);
      throw error;
    }
  }
}

export const selfDecodeAPI = new SelfDecodeAPI();
