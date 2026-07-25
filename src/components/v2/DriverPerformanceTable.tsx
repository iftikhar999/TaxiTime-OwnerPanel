import React from "react";

const DriverPerformanceTable = ({ data = [] }: any) => (
  <table className="min-w-full text-sm border">
    <thead>
      <tr className="bg-gray-50">
        <th className="p-2 text-left">Driver</th>
        <th className="p-2 text-left">Jobs</th>
        <th className="p-2 text-left">Stops</th>
        <th className="p-2 text-left">POD Rate</th>
        <th className="p-2 text-left">Rating</th>
      </tr>
    </thead>
    <tbody>
      {data.map((row: any) => (
        <tr key={row.id} className="border-t">
          <td className="p-2">{row.name}</td>
          <td className="p-2">{row.jobs}</td>
          <td className="p-2">{row.stops}</td>
          <td className="p-2">{row.podRate}%</td>
          <td className="p-2">{row.rating}</td>
        </tr>
      ))}
      {data.length === 0 && (
        <tr>
          <td className="p-2" colSpan={5}>No data</td>
        </tr>
      )}
    </tbody>
  </table>
);

export default DriverPerformanceTable;
