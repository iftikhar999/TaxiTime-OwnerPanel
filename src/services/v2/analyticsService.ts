import { v2Client, v1Client, withFallback } from "./apiClient";

export const getJobAnalytics = (dateRange: string, serviceType?: string) =>
  withFallback(
    async () => (await v2Client.get("/analytics/jobs", { params: { dateRange, serviceType } })).data,
    async () => (await v1Client.get("/analytics/jobs", { params: { dateRange, serviceType } })).data
  );

export const getRevenueByServiceType = (dateRange: string) =>
  withFallback(
    async () => (await v2Client.get("/analytics/revenue", { params: { dateRange } })).data,
    async () => ({ taxi: 0, delivery: 0, courier: 0 })
  );

export const getStopCompletionRate = (dateRange: string) =>
  withFallback(
    async () => (await v2Client.get("/analytics/stops", { params: { dateRange } })).data,
    async () => ({ completionRate: 0, avgStops: 0, failed: 0, skipped: 0 })
  );

export const getPODStats = (dateRange: string) =>
  withFallback(
    async () => (await v2Client.get("/analytics/pod", { params: { dateRange } })).data,
    async () => ({ signature: 0, photo: 0, pin: 0, captureRate: 0 })
  );

export const getDriverPerformance = (dateRange: string, serviceType?: string) =>
  withFallback(
    async () => (await v2Client.get("/analytics/driver", { params: { dateRange, serviceType } })).data,
    async () => []
  );

export default {
  getJobAnalytics,
  getRevenueByServiceType,
  getStopCompletionRate,
  getPODStats,
  getDriverPerformance,
};
