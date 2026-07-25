import React, { useEffect, useState } from "react";
import { checkV2Availability } from "../../services/v2/apiClient";

const V2FeatureStatus = ({ flags }: any) => {
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    const fn: any = checkV2Availability;
    if (typeof fn === "function") {
      Promise.resolve(fn()).then(setOnline).catch(() => setOnline(false));
    } else {
      setOnline(false);
    }
  }, []);

  return (
    <div className="p-4 rounded border">
      <h4 className="font-semibold">V2 Features</h4>
      <p>Status: {online === null ? "Checking" : online ? "Online" : "Offline"}</p>
      <ul className="text-sm list-disc pl-4 mt-2">
        {Object.keys(flags || {}).map((key) => (
          <li key={key}>
            {key}: {flags[key] ? "Enabled" : "Disabled"}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default V2FeatureStatus;
