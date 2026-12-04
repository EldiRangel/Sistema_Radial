import { useCallback } from 'react'
import type {
  AdvertiserSummary,
  AppSettings,
  CampaignSummary,
  MediaItem,
  ProgramOption,
  PublishedSchedule,
  ReportSummary,
  ScheduleVersionSummary
} from '@shared/types/domain'
import { useApiResource } from './useApiResource'

export function useLibrary() {
  const load = useCallback(() => window.radioflow.media.list(), [])
  return useApiResource<MediaItem[]>(load)
}

export function usePrograms() {
  const load = useCallback(() => window.radioflow.programs.list(), [])
  return useApiResource<ProgramOption[]>(load)
}

export function usePublishedSchedule() {
  const load = useCallback(() => window.radioflow.schedule.getPublished(), [])
  return useApiResource<PublishedSchedule>(load)
}

export function useScheduleVersion(id: number | null) {
  const load = useCallback(
    () =>
      id === null
        ? window.radioflow.schedule.getPublished()
        : window.radioflow.schedule.getVersion(id),
    [id]
  )
  return useApiResource<PublishedSchedule>(load)
}

export function useScheduleVersions() {
  const load = useCallback(() => window.radioflow.schedule.listVersions(), [])
  return useApiResource<ScheduleVersionSummary[]>(load)
}

export function useCampaigns() {
  const load = useCallback(() => window.radioflow.campaigns.list(), [])
  return useApiResource<CampaignSummary[]>(load)
}

export function useAdvertisers() {
  const load = useCallback(() => window.radioflow.campaigns.listAdvertisers(), [])
  return useApiResource<AdvertiserSummary[]>(load)
}

export function useReportSummary() {
  const load = useCallback(() => window.radioflow.reports.getSummary(), [])
  return useApiResource<ReportSummary>(load)
}

export function useSettings() {
  const load = useCallback(() => window.radioflow.settings.get(), [])
  return useApiResource<AppSettings>(load)
}
