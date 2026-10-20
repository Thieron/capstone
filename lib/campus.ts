// Shared map config for PinIt — scoped to UVA Central Grounds.
// Box runs roughly from the Corner (east) to Scott Stadium / E-school (west),
// and from University Ave (north) to Thornton / Rice Hall (south).

export const UVA_CENTER = { latitude: 38.0345, longitude: -78.5055 };

export const UVA_BOUNDS = {
    north: 38.0710,
    south: 38.0090,
    east: -78.4460,
    west: -78.5240,
};

export const MIN_ZOOM = 13; // can't zoom out past Central Grounds
export const MAX_ZOOM = 19;
export const SEARCH_RADIUS_M = 150;

export type MapPin = {
    id: string;
    title: string;
    subtitle?: string;
    latitude: number;
    longitude: number;
};

export type Coordinate = { latitude: number; longitude: number };

export const isOnGrounds = ({ latitude, longitude }: Coordinate) =>
    latitude >= UVA_BOUNDS.south && latitude <= UVA_BOUNDS.north &&
    longitude >= UVA_BOUNDS.west && longitude <= UVA_BOUNDS.east;

export type CampusMapProps = {
    pins: MapPin[];
    radiusMeters?: number;
    onPinPress?: (pin: MapPin) => void;
    // Picker mode (Report screen): tap the map to place a pin.
    selected?: Coordinate | null;
    onMapPress?: (coord: Coordinate) => void;
};