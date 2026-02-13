const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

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

class SelfDecodeAPI {
  private proxyURL: string;

  constructor() {
    this.proxyURL = `${SUPABASE_URL}/functions/v1/selfdecode-proxy`;

    console.log('SelfDecode API Configuration:', {
      proxyURL: this.proxyURL,
      hasSupabaseUrl: !!SUPABASE_URL,
      hasSupabaseKey: !!SUPABASE_ANON_KEY,
    });

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      throw new Error('Supabase configuration is missing');
    }
  }

  private getProxyHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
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

    const result = await response.json();

    console.log('Proxy response:', result);

    if (!result.ok) {
      const errorDetails = {
        status: result.status,
        statusText: result.statusText,
        error: result.error,
        data: result.data,
      };
      console.error('API request failed:', errorDetails);

      throw new Error(
        result.data?.detail ||
        result.data?.message ||
        result.error ||
        result.statusText ||
        JSON.stringify(errorDetails)
      );
    }

    return result.data;
  }

  async listGenomeFiles(): Promise<GenomeFileListItem[]> {
    try {
      const data = await this.proxyRequest('/genome-file/', 'GET');
      return Array.isArray(data) ? data : (data.files || []);
    } catch (error) {
      console.error('Error listing genome files:', error);
      throw error;
    }
  }

  async bulkUploadGenomeFiles(request: BulkUploadRequest): Promise<BulkUploadResponse> {
    try {
      return await this.proxyRequest('/genome-file/bulk-upload/', 'POST', request);
    } catch (error) {
      console.error('Error uploading genome files:', error);
      throw error;
    }
  }

  async getJobStatus(jobId: string): Promise<JobStatusResponse> {
    try {
      return await this.proxyRequest(`/genome-file/job/${jobId}/`, 'GET');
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
      return await this.proxyRequest('upload_file_create');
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
}

export const selfDecodeAPI = new SelfDecodeAPI();
