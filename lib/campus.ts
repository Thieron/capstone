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
// Fallback only. Each report now saves its own radius (search_radius_m, picked
// with the Report screen slider; limits in lib/searchRadius.ts).
export const SEARCH_RADIUS_M = 150;

export type MapPin = {
    id: string;
    title: string;
    subtitle?: string;
    latitude: number;
    longitude: number;
    // This pin's search zone in meters. Added with Claude on 2026-11-20.
    radius?: number;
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

// Keep a touch target between markers. The group stays anchored to an actual
// report location and splits naturally as the map scale increases.
export function groupMapPins(pins: MapPin[], longitudePerPixel: number) {
    const groups: MapPin[][] = [];
    for (const pin of pins) {
        const metersPerPixel = longitudePerPixel * 111320 * Math.cos(pin.latitude * Math.PI / 180);
        const group = groups.find(([anchor]) => distanceMeters(anchor, pin) < 44 * metersPerPixel);
        if (group) group.push(pin);
        else groups.push([pin]);
    }
    return groups;
}

// Fit the group inside the exposed map with space around its outer markers.
// On Grounds, longitude scaled by cos(latitude) approximates the local map scale.
export function cameraForPins([first, ...rest]: Coordinate[], width: number, height: number) {
    let north = first.latitude, south = first.latitude;
    let east = first.longitude, west = first.longitude;
    for (const point of rest) {
        north = Math.max(north, point.latitude);
        south = Math.min(south, point.latitude);
        east = Math.max(east, point.longitude);
        west = Math.min(west, point.longitude);
    }
    const latitude = (north + south) / 2;
    const scale = Math.cos(latitude * Math.PI / 180);
    const degreesPerPixel = Math.max(
        (east - west) / Math.max(1, width - 72),
        (north - south) / (scale * Math.max(1, height - 96)),
    );
    const fitZoom = Math.floor(Math.log2(360 / (256 * degreesPerPixel)));
    return {
        center: { latitude, longitude: (east + west) / 2 },
        zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, fitZoom)),
    };
}

export type CampusMapProps = {
    pins: MapPin[];
    radiusMeters?: number;
    activePinId?: string;
    onBackgroundPress?: () => void;
    onMarkerPress?: (pins: MapPin[]) => void;
    // Picker mode (Report screen): tap the map to place a pin.
    selected?: Coordinate | null;
    onMapPress?: (coord: Coordinate) => void;
    // Where the viewer is, drawn as a dot. Null until located, or if the
    // permission prompt is declined.
    userLocation?: Coordinate | null;
    // Somewhere to pan that is not the viewer. The Report screen uses it to
    // get back to Grounds, or to the pin it dropped, without drawing a "you
    // are here" dot that would be a lie. Falls back to userLocation.
    recenterTo?: Coordinate | null;
    // How close to zoom when recentring. Default 17.
    recenterZoom?: number;
    // Bumped to pan the map. A counter and not a boolean, so pressing the
    // control a second time still recentres after a drag away.
    recenterKey?: number;
};

// The app's palette, duplicated here as plain strings. theme/colors is a React
// Native module and these values are handed to Leaflet and to Google Maps,
// neither of which takes a style object, so the two have to be kept in step
// by hand. Same reason the map style below is literal JSON.
// Leaflet and the native map both want plain colour strings rather than
// style objects, so these mirror the theme instead of importing it as
// styles. They are the same values as colors.ink / colors.marker and have
// to be changed with them: this file is the one place a stale palette can
// hide, because nothing here looks like a stylesheet.
export const MAP_COLORS = {
    ink: '#12141A',
    marker: '#5B5BD6',
    white: '#FFFFFF',
    zoneFill: 'rgba(91, 91, 214, 0.10)',
    zoneStroke: 'rgba(91, 91, 214, 0.55)',
};

// Tiles for the web build. Still OpenStreetMap, because every hosted grey
// basemap worth having (CARTO, Stadia, Mapbox) now wants an API key, and a
// key in a student repo is a key in a public repo. The flattening is done in
// the browser instead: CampusMap.web desaturates the tile layer with a CSS
// filter, which costs nothing and needs no account.
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION = '&copy; OpenStreetMap contributors';

// The same flattening for Google Maps on Android: grey land, white roads, no
// business pins competing with ours. Apple Maps on iOS ignores custom styles
// entirely, so an iOS build still shows a standard map.
export const MUTED_MAP_STYLE = [
    { elementType: 'geometry', stylers: [{ color: '#F1F2F5' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#8A90A0' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#FFFFFF' }] },
    { featureType: 'poi', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
    { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#8A90A0' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#E6E8EC' }] },
    { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#E9EBEF' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#DDE1EA' }] },
];