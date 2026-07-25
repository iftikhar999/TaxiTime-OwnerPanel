import React from "react";

const PODStatsWidget = ({ data }: any) => (
  <div className="p-4 rounded border">
    <h4 className="font-semibold">POD Stats</h4>
    <p>Capture Rate: {data?.captureRate ?? 0}%</p>
    <p>Signature: {data?.signature ?? 0}</p>
    <p>Photo: {data?.photo ?? 0}</p>
    <p>PIN: {data?.pin ?? 0}</p>
  </div>
);

export default PODStatsWidget;
