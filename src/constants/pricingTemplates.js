// Pricing templates for quick tariff setup

export const PRICING_TEMPLATES = {
  STANDARD_CITY: {
    id: 'STANDARD_CITY',
    name: 'Standard City Pricing',
    icon: '🏙️',
    category: 'STANDARD',
    description: 'Basic city pricing for everyday rides',
    templateData: {
      baseFare: 5.00,
      perKmRate: 1.50,
      perMinuteRate: 0.50,
      minimumFare: 8.00,
      waitingFeePerMinute: 0.30,
      cancellationFee: 5.00,
      bookingFee: 0.00
    }
  },
  AIRPORT_PREMIUM: {
    id: 'AIRPORT_PREMIUM',
    name: 'Airport Premium',
    icon: '✈️',
    category: 'AIRPORT',
    description: 'Premium pricing for airport rides with airport fee',
    templateData: {
      baseFare: 10.00,
      perKmRate: 2.00,
      perMinuteRate: 0.75,
      minimumFare: 15.00,
      airportFee: 5.00,
      waitingFeePerMinute: 0.50,
      cancellationFee: 10.00,
      bookingFee: 2.00
    }
  },
  PEAK_HOUR_SURGE: {
    id: 'PEAK_HOUR_SURGE',
    name: 'Peak Hour Surge',
    icon: '📈',
    category: 'PEAK_HOUR',
    description: 'Higher rates during rush hours (7-9am, 5-7pm)',
    templateData: {
      baseFare: 5.00,
      perKmRate: 1.50,
      perMinuteRate: 0.50,
      minimumFare: 8.00,
      peakHourMultiplier: 1.5,
      peakHourStart: '07:00',
      peakHourEnd: '09:00',
      peakHour2Start: '17:00',
      peakHour2End: '19:00',
      waitingFeePerMinute: 0.30,
      cancellationFee: 5.00
    }
  },
  NIGHT_SHIFT: {
    id: 'NIGHT_SHIFT',
    name: 'Night Shift Pricing',
    icon: '🌙',
    category: 'NIGHT',
    description: 'Late night rates (10pm-6am) with safety premium',
    templateData: {
      baseFare: 5.00,
      perKmRate: 1.50,
      perMinuteRate: 0.50,
      minimumFare: 8.00,
      nightMultiplier: 1.5,
      nightStart: '22:00',
      nightEnd: '06:00',
      waitingFeePerMinute: 0.40,
      cancellationFee: 7.00
    }
  },
  WEEKEND_SPECIAL: {
    id: 'WEEKEND_SPECIAL',
    name: 'Weekend Special',
    icon: '🎉',
    category: 'WEEKEND',
    description: 'Weekend pricing with moderate surge',
    templateData: {
      baseFare: 5.00,
      perKmRate: 1.50,
      perMinuteRate: 0.50,
      minimumFare: 8.00,
      weekendMultiplier: 1.2,
      waitingFeePerMinute: 0.30,
      cancellationFee: 5.00
    }
  },
  ECONOMY: {
    id: 'ECONOMY',
    name: 'Economy/Budget',
    icon: '💰',
    category: 'STANDARD',
    description: 'Budget-friendly rates for cost-conscious riders',
    templateData: {
      baseFare: 3.50,
      perKmRate: 1.00,
      perMinuteRate: 0.35,
      minimumFare: 5.00,
      waitingFeePerMinute: 0.20,
      cancellationFee: 3.00,
      bookingFee: 0.00
    }
  },
  PREMIUM_LUXURY: {
    id: 'PREMIUM_LUXURY',
    name: 'Premium/Luxury',
    icon: '🏎️',
    category: 'STANDARD',
    description: 'High-end pricing for luxury vehicles',
    templateData: {
      baseFare: 15.00,
      perKmRate: 3.00,
      perMinuteRate: 1.00,
      minimumFare: 25.00,
      waitingFeePerMinute: 0.75,
      cancellationFee: 15.00,
      bookingFee: 5.00
    }
  },
  SUBURB_STANDARD: {
    id: 'SUBURB_STANDARD',
    name: 'Suburb Standard',
    icon: '🏘️',
    category: 'STANDARD',
    description: 'Optimized rates for suburban areas',
    templateData: {
      baseFare: 4.00,
      perKmRate: 1.20,
      perMinuteRate: 0.40,
      minimumFare: 7.00,
      waitingFeePerMinute: 0.25,
      cancellationFee: 4.00,
      bookingFee: 0.00
    }
  }
};

export const VEHICLE_TYPE_MULTIPLIERS = {
  SEDAN: 1.0,
  SUV: 1.3,
  VAN: 1.5,
  LUXURY: 2.0,
  ECONOMY: 0.8
};

export const PRICING_CATEGORIES = [
  { value: 'STANDARD', label: 'Standard', icon: '📊' },
  { value: 'AIRPORT', label: 'Airport', icon: '✈️' },
  { value: 'PEAK_HOUR', label: 'Peak Hour', icon: '📈' },
  { value: 'NIGHT', label: 'Night', icon: '🌙' },
  { value: 'WEEKEND', label: 'Weekend', icon: '🎉' },
  { value: 'SUBURB', label: 'Suburb', icon: '🏘️' },
  { value: 'CUSTOM', label: 'Custom', icon: '⚙️' }
];

// Helper function to apply vehicle type multiplier to template
export const applyVehicleMultiplier = (templateData, vehicleType) => {
  const multiplier = VEHICLE_TYPE_MULTIPLIERS[vehicleType] || 1.0;
  
  return {
    ...templateData,
    baseFare: templateData.baseFare * multiplier,
    perKmRate: templateData.perKmRate * multiplier,
    perMinuteRate: templateData.perMinuteRate * multiplier,
    minimumFare: templateData.minimumFare * multiplier,
    waitingFeePerMinute: (templateData.waitingFeePerMinute || 0) * multiplier,
    airportFee: templateData.airportFee || 0, // Don't multiply airport fee
    bookingFee: templateData.bookingFee || 0 // Don't multiply booking fee
  };
};

// Calculate estimated price for a ride
export const calculateEstimatedPrice = (templateData, distanceKm, durationMinutes, options = {}) => {
  let baseFare = parseFloat(templateData.baseFare) || 0;
  let perKmRate = parseFloat(templateData.perKmRate) || 0;
  let perMinuteRate = parseFloat(templateData.perMinuteRate) || 0;
  let minimumFare = parseFloat(templateData.minimumFare) || 0;
  
  // Calculate base price
  let price = baseFare + (distanceKm * perKmRate) + (durationMinutes * perMinuteRate);
  
  // Apply time-based multipliers
  if (options.isPeakHour && templateData.peakHourMultiplier) {
    price *= parseFloat(templateData.peakHourMultiplier);
  }
  
  if (options.isNightTime && templateData.nightMultiplier) {
    price *= parseFloat(templateData.nightMultiplier);
  }
  
  if (options.isWeekend && templateData.weekendMultiplier) {
    price *= parseFloat(templateData.weekendMultiplier);
  }
  
  // Add fixed fees
  if (templateData.airportFee) {
    price += parseFloat(templateData.airportFee);
  }
  
  if (templateData.bookingFee) {
    price += parseFloat(templateData.bookingFee);
  }
  
  // Ensure minimum fare
  if (price < minimumFare) {
    price = minimumFare;
  }
  
  return Math.round(price * 100) / 100; // Round to 2 decimal places
};

// Check if current time is peak hour
export const isPeakHour = (templateData, currentTime = new Date()) => {
  if (!templateData.peakHourStart || !templateData.peakHourEnd) {
    return false;
  }
  
  const hours = currentTime.getHours();
  const minutes = currentTime.getMinutes();
  const currentTimeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  
  const isPeak1 = currentTimeStr >= templateData.peakHourStart && currentTimeStr <= templateData.peakHourEnd;
  const isPeak2 = templateData.peakHour2Start && templateData.peakHour2End &&
    currentTimeStr >= templateData.peakHour2Start && currentTimeStr <= templateData.peakHour2End;
  
  return isPeak1 || isPeak2;
};

// Check if current time is night time
export const isNightTime = (templateData, currentTime = new Date()) => {
  if (!templateData.nightStart || !templateData.nightEnd) {
    return false;
  }
  
  const hours = currentTime.getHours();
  const minutes = currentTime.getMinutes();
  const currentTimeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  
  // Handle night time spanning midnight
  if (templateData.nightStart > templateData.nightEnd) {
    return currentTimeStr >= templateData.nightStart || currentTimeStr <= templateData.nightEnd;
  }
  
  return currentTimeStr >= templateData.nightStart && currentTimeStr <= templateData.nightEnd;
};

// Check if current day is weekend
export const isWeekend = (currentTime = new Date()) => {
  const day = currentTime.getDay();
  return day === 0 || day === 6; // Sunday or Saturday
};

// Get template by ID
export const getTemplateById = (templateId) => {
  return PRICING_TEMPLATES[templateId] || null;
};

// Get all templates as array
export const getAllTemplates = () => {
  return Object.values(PRICING_TEMPLATES);
};

// Get templates by category
export const getTemplatesByCategory = (category) => {
  return Object.values(PRICING_TEMPLATES).filter(t => t.category === category);
};

export default PRICING_TEMPLATES;
