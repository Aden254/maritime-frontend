// AIS vessel type codes mapped to display names and colors
// Colors are [R, G, B, A] arrays — the format Deck.gl expects

export const VESSEL_TYPES = {
    30: { name: 'Fishing',          color: [251, 191, 36,  220] },
    31: { name: 'Towing',           color: [168, 85,  247, 220] },
    32: { name: 'Towing Large',     color: [168, 85,  247, 220] },
    33: { name: 'Dredging',         color: [107, 114, 128, 220] },
    35: { name: 'Military',         color: [239, 68,  68,  220] },
    36: { name: 'Sailing',          color: [16,  185, 129, 220] },
    37: { name: 'Pleasure Craft',   color: [6,   182, 212, 220] },
    51: { name: 'Search & Rescue',  color: [239, 68,  68,  220] },
    52: { name: 'Tug',              color: [168, 85,  247, 220] },
    60: { name: 'Passenger',        color: [59,  130, 246, 220] },
    70: { name: 'Cargo',            color: [34,  197, 94,  220] },
    80: { name: 'Tanker',           color: [239, 68,  68,  220] },
    90: { name: 'Other',            color: [148, 163, 184, 220] },
};

export const DEFAULT_COLOR = [148, 163, 184, 200];

export function getVesselColor(vesselType) {
    if (!vesselType) return DEFAULT_COLOR;
    // Check exact match first
    if (VESSEL_TYPES[vesselType]) return VESSEL_TYPES[vesselType].color;
    // Check category (e.g. 71, 72 all fall under 70 = Cargo)
    const category = Math.floor(vesselType / 10) * 10;
    if (VESSEL_TYPES[category]) return VESSEL_TYPES[category].color;
    return DEFAULT_COLOR;
}

export function getVesselTypeName(vesselType) {
    if (!vesselType) return 'Unknown';
    if (VESSEL_TYPES[vesselType]) return VESSEL_TYPES[vesselType].name;
    const category = Math.floor(vesselType / 10) * 10;
    if (VESSEL_TYPES[category]) return VESSEL_TYPES[category].name;
    return `Type ${vesselType}`;
}

export const AIS_STATUS = {
    0:  'Under way (engine)',
    1:  'At anchor',
    2:  'Not under command',
    3:  'Restricted manoeuvrability',
    4:  'Constrained by draught',
    5:  'Moored',
    6:  'Aground',
    7:  'Engaged in fishing',
    8:  'Under way (sailing)',
    15: 'Undefined'
};

export function getStatusName(status) {
    return AIS_STATUS[status] ?? 'Unknown';
}