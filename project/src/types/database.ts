export interface User {
  id: string;
  email: string;
  full_name: string;
  is_admin: boolean;
  created_at: string;
  last_login: string;
}

export interface GenomeUpload {
  id: string;
  user_id: string;
  file_name: string;
  file_size: number;
  file_type: string;
  upload_status: 'pending' | 'uploading' | 'completed' | 'failed';
  selfdecode_file_id?: string;
  uploaded_at: string;
  metadata: Record<string, unknown>;
}

export interface SelfDecodeJob {
  id: string;
  upload_id: string;
  user_id: string;
  job_id: string;
  job_status: 'queued' | 'processing' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
  error_message?: string;
  result_data: Record<string, unknown>;
}

export interface GenomeFileJobStatus {
  id: string;
  profile_id: string;
  user_id: string;
  status: 'waiting_file_processing' | 'file_processed' | 'failed_file_processing';
  handling_failed: boolean;
  created_at: string;
  finished_at: string | null;
  error: string;
  file_provider: string | null;
  file_chipset: string | null;
}

export interface SelfDecodeProfile {
  id: string;
  user_id: string;
  selfdecode_profile_id?: string;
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
  updated_at: string;
}
