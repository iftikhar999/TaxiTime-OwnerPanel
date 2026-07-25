import { useEffect, useState, useCallback } from "react";
import {
  getJobAnalytics,
  getRevenueByServiceType,
  getStopCompletionRate,
  getPODStats,
  getDriverPerformance,
} from "../services/v2/analyticsService";

export const useV2Analytics = (dateRange: string, serviceType?: string, autoRefreshMs?: number) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<any>(null);
  const [data, setData] = useState<any>({
    jobs: {},
    revenue: {},
    stops: {},
    pod: {},
    drivers: [],
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [jobs, revenue, stops, pod, drivers] = await Promise.all([
        getJobAnalytics(dateRange, serviceType),
        getRevenueByServiceType(dateRange),
        getStopCompletionRate(dateRange),
        getPODStats(dateRange),
        getDriverPerformance(dateRange, serviceType),
      ]);
      setData({ jobs, revenue, stops, pod, drivers });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [dateRange, serviceType]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!autoRefreshMs) return;
    const id = setInterval(fetchData, autoRefreshMs);
    return () => clearInterval(id);
  }, [autoRefreshMs, fetchData]);

  return { data, loading, error, refresh: fetchData };
};

export default useV2Analytics;
