import { useState, useEffect, useCallback } from "react";

const KEY = "owner_service_type";

export const useServiceTypeFilter = () => {
  const [serviceType, setServiceType] = useState<string | null>(() => {
    const stored = localStorage.getItem(KEY);
    return stored || null;
  });

  useEffect(() => {
    if (serviceType) localStorage.setItem(KEY, serviceType);
    else localStorage.removeItem(KEY);
  }, [serviceType]);

  const onChange = useCallback((val: string | null) => setServiceType(val), []);

  return { serviceType, setServiceType: onChange };
};

export default useServiceTypeFilter;
