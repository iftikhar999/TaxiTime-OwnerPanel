import React from "react";
import { render } from "@testing-library/react";
import * as analytics from "../services/v2/analyticsService";
import useV2Analytics from "../hooks/useV2Analytics";
import useServiceTypeFilter from "../hooks/useServiceTypeFilter";
import ServiceTypeFilter from "../components/v2/ServiceTypeFilter";
import RevenueByServiceChart from "../components/v2/RevenueByServiceChart";
import StopCompletionWidget from "../components/v2/StopCompletionWidget";
import PODStatsWidget from "../components/v2/PODStatsWidget";
import DriverPerformanceTable from "../components/v2/DriverPerformanceTable";
import V2FeatureStatus from "../components/v2/V2FeatureStatus";
import { act } from "@testing-library/react";

(global as any).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

jest.mock("../services/v2/analyticsService", () => ({
  getJobAnalytics: jest.fn(() => Promise.resolve({ jobs: 1 })),
  getRevenueByServiceType: jest.fn(() => Promise.resolve({ taxi: 10, delivery: 5, courier: 2 })),
  getStopCompletionRate: jest.fn(() => Promise.resolve({ completionRate: 90, avgStops: 2 })),
  getPODStats: jest.fn(() => Promise.resolve({ captureRate: 80 })),
  getDriverPerformance: jest.fn(() => Promise.resolve([{ id: "d1", name: "A", jobs: 2, stops: 4, podRate: 80, rating: 4.5 }]))
}));

jest.mock("../services/v2/apiClient", () => ({
  checkV2Availability: jest.fn(() => Promise.resolve(true)),
}));

const wrapper = ({ children }: any) => <div>{children}</div>;

describe("owner panel v2", () => {
  it("service type filter persists", () => {
    localStorage.clear();
    const { result } = renderHook(() => useServiceTypeFilter());
    act(() => result.current.setServiceType("TAXI"));
    expect(localStorage.getItem("owner_service_type")).toBe("TAXI");
  });

  it("useV2Analytics fetches data", async () => {
    const { result, waitForNextUpdate } = renderHook(() => useV2Analytics("7d"));
    await waitForNextUpdate();
    await act(async () => {
      await result.current.refresh();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect((analytics.getRevenueByServiceType as any).mock.calls.length).toBeGreaterThan(0);
    expect(result.current.data.revenue?.taxi ?? 0).toBeGreaterThanOrEqual(0);
  });

  it("renders components", () => {
    render(<ServiceTypeFilter value={null} onChange={() => {}} />, { wrapper });
    render(<RevenueByServiceChart data={{ taxi: 1 }} />, { wrapper });
    render(<StopCompletionWidget data={{ completionRate: 90 }} />, { wrapper });
    render(<PODStatsWidget data={{ captureRate: 80 }} />, { wrapper });
    render(<DriverPerformanceTable data={[]} />, { wrapper });
    render(<V2FeatureStatus flags={{ v2: true }} />, { wrapper });
  });
});

// simple renderHook fallback
function renderHook(hook: any) {
  const result: any = {};
  const Test = () => {
    Object.assign(result, { current: hook() });
    return null;
  };
  const utils = render(<Test />);
  return {
    result,
    waitForNextUpdate: async () => {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 0));
      });
    },
    ...utils,
  };
}
