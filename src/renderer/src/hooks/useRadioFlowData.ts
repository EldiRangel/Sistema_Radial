import { useCallback } from 'react'
import type {
  AppSettings,
  CampaignSummary,
  MediaItem,
  PublishedSchedule,
  ReportSummary
} from '@shared/types/domain'
import { useApiResource } from './useApiResource'

export function useLibrary() {
  const load = useCallback(() => window.radioflow.media.list(), [])
  return useApiResource<MediaItem[]>(load)
}

export function usePublishedSchedule() {
  const load = useCallback(() => window.radioflow.schedule.getPublished(), [])
  return useApiResource<PublishedSchedule>(load)
}

export function useCampaigns() {
  const load = useCallback(() => window.radioflow.campaigns.list(), [])
  return useApiResource<CampaignSummary[]>(load)
}

export function useReportSummary() {
  const load = useCallback(() => window.radioflow.reports.getSummary(), [])
  return useApiResource<ReportSummary>(load)
}

export function useSettings() {
  const load = useCallback(() => window.radioflow.settings.get(), [])
  return useApiResource<AppSettings>(load)
}
