import React from "react";

const ServiceTypeFilter = ({ value, onChange, counts = {} }: any) => {
  const options = [
    // Three first-class platform services. Labels match owner Rides,
    // dispatch, super-admin and passenger app.
    { key: null,       label: "All" },
    { key: "TAXI",     label: "Taxi" },
    { key: "DELIVERY", label: "Food" },
    { key: "COURIER",  label: "Courier" },
  ];
  return (
    <div className="flex gap-2 items-center">
      {options.map((opt) => (
        <button
          key={opt.label}
          onClick={() => onChange(opt.key)}
          className={`px-3 py-1 rounded ${value === opt.key ? "bg-blue-600 text-white" : "bg-gray-100"}`}
        >
          {opt.label} {counts[opt.key || "all"] ? `(${counts[opt.key || "all"]})` : ""}
        </button>
      ))}
    </div>
  );
};

export default ServiceTypeFilter;
