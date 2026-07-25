import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";

const COLORS = ["#2563eb", "#16a34a", "#f59e0b"];

const RevenueByServiceChart = ({ data }: any) => {
  const chartData = [
    { name: "Taxi",    value: data?.taxi || 0 },
    { name: "Food",    value: data?.delivery || 0 },
    { name: "Courier", value: data?.courier || 0 },
  ];
  return (
    <div style={{ width: "100%", height: 240 }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={80} label>
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export default RevenueByServiceChart;
