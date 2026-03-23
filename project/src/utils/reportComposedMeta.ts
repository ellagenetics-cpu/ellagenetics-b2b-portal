import type { ReportCatalogType, ReportListingType } from '../services/selfdecode';

/** Stable cache key: report-job `profile_id` + `report_id` → composed-profile-report. */
export function composedReportCacheKey(
  profileId: string | undefined,
  reportId: unknown,
): string | null {
  if (!profileId || reportId == null || String(reportId).trim() === '') return null;
  return `${profileId}::${String(reportId)}`;
}

export interface ComposedReportMetaEntry {
  name?: string;
  report_type?: ReportCatalogType | string;
  listing_type?: ReportListingType | string;
  /** Set when the API call failed (e.g. report not generated yet). */
  unavailable?: boolean;
  /**
   * `composed` = composed-profile-report; `composed_report` = GET /composed-report/{id}/;
   * `report_catalog` = GET /report/{id}/.
   */
  metaSource?: 'composed' | 'composed_report' | 'report_catalog';
}

export const REPORT_CATALOG_TYPE_FILTER_OPTIONS: {
  value: '' | ReportCatalogType | '__unknown__';
  label: string;
}[] = [
  { value: '', label: 'All catalog types' },
  { value: 'standard', label: 'Standard' },
  { value: 'trait', label: 'Trait' },
  { value: 'gene', label: 'Gene' },
  { value: 'combined', label: 'Combined' },
  { value: 'aggregate', label: 'Aggregate' },
  { value: 'non-genetic', label: 'Non-genetic' },
  { value: '__unknown__', label: 'Unknown / unavailable' },
];

export const REPORT_LISTING_TYPE_FILTER_OPTIONS: {
  value: '' | ReportListingType | '__unknown__';
  label: string;
}[] = [
  { value: '', label: 'All listing types' },
  { value: 'medicinal', label: 'Medicinal' },
  { value: 'non-medicinal', label: 'Non-medicinal' },
  { value: 'category', label: 'Category' },
  { value: 'experimental', label: 'Experimental' },
  { value: 'disease', label: 'Disease' },
  { value: 'functional', label: 'Functional' },
  { value: 'custom', label: 'Custom' },
  { value: '__unknown__', label: 'Unknown / unavailable' },
];

/** AND logic: each active filter must match (use __unknown__ for missing/unavailable). */
export function jobMatchesComposedFilters(
  profileId: string | undefined,
  reportId: unknown,
  meta: Record<string, ComposedReportMetaEntry>,
  catalogFilter: '' | ReportCatalogType | '__unknown__',
  listingFilter: '' | ReportListingType | '__unknown__',
): boolean {
  const key = composedReportCacheKey(profileId, reportId);
  const m = key ? meta[key] : undefined;

  if (catalogFilter) {
    if (!key) {
      if (catalogFilter !== '__unknown__') return false;
    } else if (catalogFilter === '__unknown__') {
      if (!m?.unavailable && m?.report_type) return false;
    } else if (m?.report_type !== catalogFilter) {
      return false;
    }
  }

  if (listingFilter) {
    if (!key) {
      if (listingFilter !== '__unknown__') return false;
    } else if (listingFilter === '__unknown__') {
      if (!m?.unavailable && m?.listing_type) return false;
    } else if (m?.listing_type !== listingFilter) {
      return false;
    }
  }

  return true;
}
