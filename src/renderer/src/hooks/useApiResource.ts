import { useCallback, useEffect, useState } from 'react'

export interface ApiResource<T> {
  data: T | null
  loading: boolean
  error: string | null
  reload: () => void
}

export function useApiResource<T>(load: () => Promise<T>): ApiResource<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true

    load()
      .then((result) => {
        if (active) {
          setData(result)
          setLoading(false)
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los datos.')
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [load, version])

  const reload = useCallback(() => {
    setLoading(true)
    setError(null)
    setVersion((current) => current + 1)
  }, [])

  return { data, loading, error, reload }
}
