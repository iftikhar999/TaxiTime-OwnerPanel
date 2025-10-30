// Zone templates for quick zone creation

export const ZONE_TEMPLATES = {
  CITY_CENTER: {
    id: 'CITY_CENTER',
    name: 'City Center',
    icon: '🏙️',
    description: 'Downtown/city center area with high demand',
    geometryType: 'CIRCLE',
    radius: 5, // km
    color: '#3B82F6', // Blue
    zoneType: 'DOWNTOWN',
    suggestedPricing: {
      baseFare: 5.00,
      perKmRate: 1.50,
      perMinuteRate: 0.50,
      minimumFare: 8.00,
      priceMultiplier: 1.2
    }
  },
  AIRPORT: {
    id: 'AIRPORT',
    name: 'Airport Zone',
    icon: '✈️',
    description: 'Airport pickup/dropoff zone with premium pricing',
    geometryType: 'CIRCLE',
    radius: 3, // km
    color: '#8B5CF6', // Purple
    zoneType: 'AIRPORT',
    suggestedPricing: {
      baseFare: 10.00,
      perKmRate: 2.00,
      perMinuteRate: 0.75,
      minimumFare: 15.00,
      airportFee: 5.00,
      priceMultiplier: 1.5
    }
  },
  BUSINESS_DISTRICT: {
    id: 'BUSINESS_DISTRICT',
    name: 'Business District',
    icon: '🏢',
    description: 'Corporate/business area with weekday demand',
    geometryType: 'RECTANGLE',
    width: 4, // km
    height: 3, // km
    color: '#059669', // Green
    zoneType: 'SERVICE_AREA',
    suggestedPricing: {
      baseFare: 5.50,
      perKmRate: 1.60,
      perMinuteRate: 0.55,
      minimumFare: 9.00,
      peakHourMultiplier: 1.5, // 7-9am, 5-7pm
      priceMultiplier: 1.1
    }
  },
  SUBURBS: {
    id: 'SUBURBS',
    name: 'Suburban Area',
    icon: '🏘️',
    description: 'Residential suburbs with standard pricing',
    geometryType: 'CIRCLE',
    radius: 15, // km
    color: '#F59E0B', // Amber
    zoneType: 'SUBURB',
    suggestedPricing: {
      baseFare: 4.00,
      perKmRate: 1.20,
      perMinuteRate: 0.40,
      minimumFare: 7.00,
      priceMultiplier: 1.0
    }
  },
  ENTERTAINMENT: {
    id: 'ENTERTAINMENT',
    name: 'Entertainment District',
    icon: '🎭',
    description: 'Nightlife/entertainment area with night surge',
    geometryType: 'POLYGON',
    color: '#EC4899', // Pink
    zoneType: 'SERVICE_AREA',
    suggestedPricing: {
      baseFare: 6.00,
      perKmRate: 1.70,
      perMinuteRate: 0.60,
      minimumFare: 10.00,
      nightMultiplier: 1.3, // 10pm-3am
      weekendMultiplier: 1.2,
      priceMultiplier: 1.15
    }
  },
  UNIVERSITY: {
    id: 'UNIVERSITY',
    name: 'University Campus',
    icon: '🎓',
    description: 'University/college area with student-friendly pricing',
    geometryType: 'CIRCLE',
    radius: 2, // km
    color: '#6366F1', // Indigo
    zoneType: 'SERVICE_AREA',
    suggestedPricing: {
      baseFare: 3.50,
      perKmRate: 1.00,
      perMinuteRate: 0.35,
      minimumFare: 5.00,
      priceMultiplier: 0.9
    }
  },
  HOSPITAL: {
    id: 'HOSPITAL',
    name: 'Hospital/Medical',
    icon: '🏥',
    description: 'Hospital and medical center zone',
    geometryType: 'CIRCLE',
    radius: 1.5, // km
    color: '#DC2626', // Red
    zoneType: 'SERVICE_AREA',
    suggestedPricing: {
      baseFare: 5.00,
      perKmRate: 1.50,
      perMinuteRate: 0.50,
      minimumFare: 8.00,
      priceMultiplier: 1.0,
      waitingFeePerMinute: 0.30
    }
  },
  TRAIN_STATION: {
    id: 'TRAIN_STATION',
    name: 'Train/Metro Station',
    icon: '🚉',
    description: 'Major train or metro station area',
    geometryType: 'CIRCLE',
    radius: 1, // km
    color: '#0891B2', // Cyan
    zoneType: 'SERVICE_AREA',
    suggestedPricing: {
      baseFare: 4.50,
      perKmRate: 1.40,
      perMinuteRate: 0.45,
      minimumFare: 7.50,
      priceMultiplier: 1.1
    }
  }
};

export const ZONE_TYPES = [
  { value: 'SERVICE_AREA', label: 'Service Area', icon: '🗺️' },
  { value: 'DOWNTOWN', label: 'Downtown', icon: '🏙️' },
  { value: 'AIRPORT', label: 'Airport', icon: '✈️' },
  { value: 'SUBURB', label: 'Suburb', icon: '🏘️' },
  { value: 'SURGE_ZONE', label: 'Surge Zone', icon: '📈' },
  { value: 'RESTRICTED_AREA', label: 'Restricted Area', icon: '🚫' },
  { value: 'CUSTOM', label: 'Custom', icon: '⚙️' }
];

export const GEOMETRY_TYPES = [
  { value: 'CIRCLE', label: 'Circle', icon: '🔵', description: 'Draw a circular zone with radius' },
  { value: 'RECTANGLE', label: 'Rectangle', icon: '⬜', description: 'Draw a rectangular zone' },
  { value: 'POLYGON', label: 'Polygon', icon: '🔷', description: 'Draw custom shape with multiple points' }
];

export const ZONE_COLORS = [
  { value: '#3B82F6', label: 'Blue', preview: '🔵' },
  { value: '#8B5CF6', label: 'Purple', preview: '🟣' },
  { value: '#EC4899', label: 'Pink', preview: '🔴' },
  { value: '#F59E0B', label: 'Amber', preview: '🟠' },
  { value: '#10B981', label: 'Green', preview: '🟢' },
  { value: '#059669', label: 'Emerald', preview: '🟢' },
  { value: '#0891B2', label: 'Cyan', preview: '🔵' },
  { value: '#6366F1', label: 'Indigo', preview: '🔵' },
  { value: '#DC2626', label: 'Red', preview: '🔴' },
  { value: '#4B5563', label: 'Gray', preview: '⚫' }
];

// Helper function to get template by ID
export const getTemplateById = (templateId) => {
  return ZONE_TEMPLATES[templateId] || null;
};

// Helper function to get all templates as array
export const getAllTemplates = () => {
  return Object.values(ZONE_TEMPLATES);
};

// Calculate circle points for map rendering
export const getCirclePoints = (centerLat, centerLng, radiusKm, numPoints = 64) => {
  const points = [];
  const earthRadius = 6371; // km
  
  for (let i = 0; i < numPoints; i++) {
    const angle = (i * 360) / numPoints;
    const angleRad = (angle * Math.PI) / 180;
    
    const latRad = (centerLat * Math.PI) / 180;
    const lngRad = (centerLng * Math.PI) / 180;
    
    const angularDistance = radiusKm / earthRadius;
    
    const newLatRad = Math.asin(
      Math.sin(latRad) * Math.cos(angularDistance) +
      Math.cos(latRad) * Math.sin(angularDistance) * Math.cos(angleRad)
    );
    
    const newLngRad = lngRad + Math.atan2(
      Math.sin(angleRad) * Math.sin(angularDistance) * Math.cos(latRad),
      Math.cos(angularDistance) - Math.sin(latRad) * Math.sin(newLatRad)
    );
    
    const newLat = (newLatRad * 180) / Math.PI;
    const newLng = (newLngRad * 180) / Math.PI;
    
    points.push([newLat, newLng]);
  }
  
  return points;
};

// Calculate rectangle points
export const getRectanglePoints = (centerLat, centerLng, widthKm, heightKm) => {
  const latDelta = (heightKm / 111.32) / 2; // 1 degree latitude ≈ 111.32 km
  const lngDelta = (widthKm / (111.32 * Math.cos(centerLat * Math.PI / 180))) / 2;
  
  return [
    [centerLat + latDelta, centerLng - lngDelta], // NW
    [centerLat + latDelta, centerLng + lngDelta], // NE
    [centerLat - latDelta, centerLng + lngDelta], // SE
    [centerLat - latDelta, centerLng - lngDelta], // SW
  ];
};

// Calculate zone area (approximate for circles)
export const calculateZoneArea = (geometryType, data) => {
  if (geometryType === 'CIRCLE' && data.radius) {
    return Math.PI * Math.pow(data.radius, 2);
  }
  // For polygons and rectangles, would need proper geospatial calculation
  return null;
};

export default ZONE_TEMPLATES;
