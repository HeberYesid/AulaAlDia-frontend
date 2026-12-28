import { useCallback, useEffect, useState } from 'react'
import { getApiErrorMessage } from '../utils/apiErrorMessage'

function buildQueryParams(filters) {
  return Object.entries(filters).reduce((acc, [key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      acc[key] = value
    }
    return acc
  }, {})
}

export function useAttendanceLogs(fetchLogs, initialFilters, errorContext) {
  const [filters, setFilters] = useState(initialFilters)
  const [logs, setLogs] = useState([])
  const [selectedLog, setSelectedLog] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadLogs = useCallback(async (nextFilters) => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchLogs(buildQueryParams(nextFilters))
      const rows = Array.isArray(data) ? data : []
      setLogs(rows)
      setSelectedLog((prev) => {
        if (!prev) return null
        return rows.find((log) => log.id === prev.id) || null
      })
    } catch (err) {
      setError(
        getApiErrorMessage(err, errorContext)
      )
    } finally {
      setLoading(false)
    }
  }, [fetchLogs, errorContext])

  useEffect(() => {
    void loadLogs(initialFilters)
  }, [loadLogs, initialFilters])

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    await loadLogs(filters)
  }

  const handleClear = async () => {
    setFilters(initialFilters)
    await loadLogs(initialFilters)
  }

  return { filters, logs, selectedLog, setSelectedLog, loading, error, handleFilterChange, handleSubmit, handleClear }
}
