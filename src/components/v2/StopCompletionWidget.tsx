import React from "react";

const StopCompletionWidget = ({ data }: any) => {
  return (
    <div className="p-4 rounded border">
      <h4 className="font-semibold">Stop Completion</h4>
      <p>Completion Rate: {data?.completionRate ?? 0}%</p>
      <p>Avg Stops / Job: {data?.avgStops ?? 0}</p>
      <p>Failed: {data?.failed ?? 0} | Skipped: {data?.skipped ?? 0}</p>
    </div>
  );
};

export default StopCompletionWidget;
