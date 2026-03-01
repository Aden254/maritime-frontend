// Major US ports with coordinates and metadata
// Coordinates are the port center — we query vessels within radius
export const MAJOR_PORTS = [
    {
        id: 'houston',
        name: 'Port of Houston',
        state: 'TX',
        longitude: -95.0,
        latitude: 29.7,
        radius_km: 80,
        type: 'Petrochemical',
        description: 'Largest US port by foreign tonnage'
    },
    {
        id: 'new_orleans',
        name: 'Port of New Orleans',
        state: 'LA',
        longitude: -90.05,
        latitude: 29.95,
        radius_km: 60,
        type: 'General Cargo',
        description: 'Gateway to the Mississippi River system'
    },
    {
        id: 'mobile',
        name: 'Port of Mobile',
        state: 'AL',
        longitude: -88.04,
        latitude: 30.69,
        radius_km: 50,
        type: 'General Cargo',
        description: 'Major Gulf Coast container port'
    },
    {
        id: 'tampa',
        name: 'Port Tampa Bay',
        state: 'FL',
        longitude: -82.45,
        latitude: 27.75,
        radius_km: 50,
        type: 'Multi-Cargo',
        description: 'Largest port in Florida by tonnage'
    },
    {
        id: 'new_york',
        name: 'Port of New York',
        state: 'NY',
        longitude: -74.04,
        latitude: 40.65,
        radius_km: 60,
        type: 'Container',
        description: 'Busiest container port on US East Coast'
    },
    {
        id: 'savannah',
        name: 'Port of Savannah',
        state: 'GA',
        longitude: -81.09,
        latitude: 32.08,
        radius_km: 50,
        type: 'Container',
        description: 'Fastest growing US container port'
    },
    {
        id: 'miami',
        name: 'PortMiami',
        state: 'FL',
        longitude: -80.17,
        latitude: 25.77,
        radius_km: 40,
        type: 'Cruise & Container',
        description: 'Cruise capital of the world'
    },
    {
        id: 'beaumont',
        name: 'Port of Beaumont',
        state: 'TX',
        longitude: -94.1,
        latitude: 30.08,
        radius_km: 40,
        type: 'Petrochemical',
        description: 'Major military cargo port'
    },
];

// Vessel type code to simplified category
export function getVesselCategory(typeCode) {
    if (!typeCode) return 'Other';
    const t = parseInt(typeCode);
    if (t >= 70 && t < 80) return 'Cargo';
    if (t >= 80 && t < 90) return 'Tanker';
    if (t >= 60 && t < 70) return 'Passenger';
    if (t === 30)           return 'Fishing';
    if (t === 31 || t === 32 || t === 52) return 'Towing';
    if (t === 36 || t === 37) return 'Pleasure';
    return 'Other';
}