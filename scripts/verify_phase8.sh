#!/bin/bash

echo "Checking Phase 8 files..."
PASSED=0; FAILED=0
GREEN='\033[0;32m'; RED='\033[0;31m'; NC='\033[0m'
check(){ if [ -f "$2" ]; then echo -e "${GREEN}OK${NC} $1"; ((PASSED++)); else echo -e "${RED}MISS${NC} $1 ($2)"; ((FAILED++)); fi }
check "apiClient" src/services/v2/apiClient.ts
check "analyticsService" src/services/v2/analyticsService.ts
check "useV2Analytics" src/hooks/useV2Analytics.ts
check "useServiceTypeFilter" src/hooks/useServiceTypeFilter.ts
check "ServiceTypeFilter" src/components/v2/ServiceTypeFilter.tsx
check "RevenueByServiceChart" src/components/v2/RevenueByServiceChart.tsx
check "StopCompletionWidget" src/components/v2/StopCompletionWidget.tsx
check "PODStatsWidget" src/components/v2/PODStatsWidget.tsx
check "DriverPerformanceTable" src/components/v2/DriverPerformanceTable.tsx
check "V2FeatureStatus" src/components/v2/V2FeatureStatus.tsx
check "tests" src/__tests__/v2OwnerPanel.test.tsx

echo "Running tests..."
if CI=true npm test -- --testPathPattern=v2OwnerPanel --runInBand >/tmp/phase8.log 2>&1; then echo -e "${GREEN}Tests passed${NC}"; ((PASSED++)); else echo -e "${RED}Tests failed${NC}"; cat /tmp/phase8.log; ((FAILED++)); fi

echo "Done. Passed:$PASSED Failed:$FAILED"
if [ $FAILED -ne 0 ]; then exit 1; fi
