import { useState } from 'react';
import { X, Upload, FileText, AlertCircle } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { selfDecodeAPI } from '../../services/selfdecode';

interface GenomeFileUploadModalProps {
  profileId: string;
  profileName: string;
  onClose: () => void;
  onUploadComplete: () => void;
}

const ACCEPTED_FORMATS = ['.vcf', '.gz', '.bcf', '.gtc', '.zip', '.txt', '.csv', '.tsv'];

export function GenomeFileUploadModal({
  profileId,
  profileName,
  onClose,
  onUploadComplete,
}: GenomeFileUploadModalProps) {
  const { showSuccess, showError } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const extension = '.' + selectedFile.name.split('.').pop()?.toLowerCase();
      if (!ACCEPTED_FORMATS.includes(extension)) {
        setError(`Invalid file format. Accepted formats: ${ACCEPTED_FORMATS.join(', ')}`);
        setFile(null);
        return;
      }
      setFile(selectedFile);
      setError('');
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setProgress(0);
    setError('');

    try {
      setProgress(20);
      const presignedData = await selfDecodeAPI.getPresignedUploadUrl();

      setProgress(40);
      await selfDecodeAPI.uploadFileToS3(presignedData, file);

      setProgress(70);
      await selfDecodeAPI.createGenomeFileJob({
        profile_id: profileId,
        file_id: presignedData.file_id,
      });

      setProgress(100);
      setSuccess(true);
      showSuccess('Genome file uploaded successfully!');

      setTimeout(() => {
        onUploadComplete();
        onClose();
      }, 1500);
    } catch (err) {
      console.error('Upload error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to upload file';
      setError(errorMessage);
      showError(errorMessage);
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <Upload className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Upload Genome File</h2>
              <p className="text-sm text-gray-500">For profile: {profileName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={uploading}
            className="text-gray-400 hover:text-gray-600 transition disabled:opacity-50"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          <div className="mb-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <div className="flex items-start space-x-3">
                <FileText className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-medium text-blue-900 mb-1">Accepted File Formats</h3>
                  <p className="text-sm text-blue-700">
                    {ACCEPTED_FORMATS.join(', ')}
                  </p>
                </div>
              </div>
            </div>

            <label className="block">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition cursor-pointer">
                <input
                  type="file"
                  onChange={handleFileChange}
                  accept={ACCEPTED_FORMATS.join(',')}
                  disabled={uploading}
                  className="hidden"
                />
                <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                {file ? (
                  <div>
                    <p className="text-lg font-medium text-gray-900 mb-1">{file.name}</p>
                    <p className="text-sm text-gray-500">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-lg font-medium text-gray-900 mb-1">
                      Click to select a genome file
                    </p>
                    <p className="text-sm text-gray-500">or drag and drop</p>
                  </div>
                )}
              </div>
            </label>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4 flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
              <p className="text-sm text-green-700 font-medium">
                Upload successful! Processing job created.
              </p>
            </div>
          )}

          {uploading && (
            <div className="mb-4">
              <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
                <span>Uploading...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex space-x-3">
            <button
              onClick={handleUpload}
              disabled={!file || uploading || success}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {uploading ? 'Uploading...' : success ? 'Completed' : 'Upload File'}
            </button>
            <button
              onClick={onClose}
              disabled={uploading}
              className="px-6 bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 rounded-lg transition disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
