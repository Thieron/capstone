// Shared map config for PinIt — scoped to UVA Central Grounds.
// Box runs roughly from the Corner (east) to Scott Stadium / E-school (west),
// and from University Ave (north) to Thornton / Rice Hall (south).

export const UVA_CENTER = { latitude: 38.0345, longitude: -78.5055 };

// Must match the lost_reports_coords_on_grounds check in supabase/migrations
// (AI Use: note added with Claude on 2026-11-02 after the two drifted apart).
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

// Source / AI Citation
// Haversine distance used to check whether the user is inside a search zone
// AI Use: Generated with Claude on 2026-11-02
// Prompt: compare the current lat long to the map search zones and if it is in the zone notify users
export const distanceMeters = (a: Coordinate, b: Coordinate) => {
    const R = 6_371_000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.latitude - a.latitude);
    const dLon = toRad(b.longitude - a.longitude);
    const h = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
};

export type CampusMapProps = {
    pins: MapPin[];
    radiusMeters?: number;
    onPinPress?: (pin: MapPin) => void;
    // Picker mode (Report screen): tap the map to place a pin.
    selected?: Coordinate | null;
    onMapPress?: (coord: Coordinate) => void;
};