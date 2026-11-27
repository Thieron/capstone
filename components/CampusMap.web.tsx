// Web version (what you see at localhost:8081). Leaflet + CARTO tiles, no API key.
// @ts-ignore -- Leaflet's stylesheet (tile/popup layout). Metro bundles it; TS just has no types for CSS.
import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { divIcon, type LatLngBoundsExpression } from 'leaflet';
import {
    Circle,
    CircleMarker,
    MapContainer,
    Marker,
    Popup,
    TileLayer,
    useMap,
    useMapEvents,
} from 'react-leaflet';
import {
    CampusMapProps,
    MAP_COLORS,
    MAX_ZOOM,
    MIN_ZOOM,
    SEARCH_RADIUS_M,
    TILE_ATTRIBUTION,
    TILE_URL,
    UVA_BOUNDS,
    UVA_CENTER,
    Coordinate,
    isOnGrounds,
} from '../lib/campus';

// Greyscale lives in CSS because Leaflet paints tiles as plain <img> elements.
// grayscale strips OSM's colour, the brightness and contrast lift stop the
// result going muddy, and the sepia pair warms it toward the app's sand
// rather than leaving a cold grey. Injected once, on the web only.
const TILE_CLASS = 'pinit-tiles';
if (typeof document !== 'undefined' && !document.getElementById('pinit-tile-style')) {
    const style = document.createElement('style');
    style.id = 'pinit-tile-style';
    style.textContent = `.${TILE_CLASS} {
        filter: grayscale(1) brightness(1.06) contrast(0.88) sepia(0.22) saturate(0.7);
    }`;
    document.head.appendChild(style);
}

const bounds: LatLngBoundsExpression = [
    [UVA_BOUNDS.south, UVA_BOUNDS.west],
    [UVA_BOUNDS.north, UVA_BOUNDS.east],
];

// A teardrop in the app's own orange rather than Leaflet's default dot. Built
// as a divIcon because Leaflet's bundled marker PNGs break under Metro.
// className is blanked deliberately: leaflet-div-icon paints a white box with
// a border behind whatever you give it.
const pinIcon = (fill: string) =>
    divIcon({
        className: '',
        html: `<svg width="28" height="36" viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg">
            <path d="M14 1.5C7.1 1.5 1.5 7.1 1.5 14c0 8.9 11.1 19.4 11.6 19.8a1.3 1.3 0 0 0 1.8 0C15.4 33.4 26.5 22.9 26.5 14 26.5 7.1 20.9 1.5 14 1.5Z"
                fill="${fill}" stroke="${MAP_COLORS.white}" stroke-width="2.5"/>
            <circle cx="14" cy="13.5" r="4.6" fill="${MAP_COLORS.white}"/>
        </svg>`,
        iconSize: [28, 36],
        // Anchored at the point, so the tip sits on the coordinate.
        iconAnchor: [14, 36],
        popupAnchor: [0, -30],
    });

const reportIcon = pinIcon(MAP_COLORS.marker);
const selectedIcon = pinIcon(MAP_COLORS.ink);

// Leaflet only exposes clicks through a hook used inside MapContainer.
function ClickToPlace({ onMapPress }: { onMapPress: (coord: Coordinate) => void }) {
    useMapEvents({
        click: (e) => {
            const coord = { latitude: e.latlng.lat, longitude: e.latlng.lng };
            if (isOnGrounds(coord)) onMapPress(coord);
        },
    });
    return null;
}

// Pans when the locate button is pressed. Keyed on a counter so a second
// press recentres even though the coordinate has not changed.
function Recenter({ target, trigger, zoom = 17 }: {
    target?: Coordinate | null;
    trigger?: number;
    zoom?: number;
}) {
    const map = useMap();
    useEffect(() => {
        if (!trigger || !target) return;
        map.flyTo([target.latitude, target.longitude], zoom, { duration: 0.7 });
    }, [trigger, target, zoom, map]);
    return null;
}

export default function CampusMap({
    pins,
    radiusMeters = SEARCH_RADIUS_M,
    onPinPress,
    selected,
    onMapPress,
    userLocation,
    recenterTo,
    recenterZoom,
    recenterKey,
}: CampusMapProps) {
    return (
        <MapContainer
            center={[UVA_CENTER.latitude, UVA_CENTER.longitude]}
            zoom={16}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            maxBounds={bounds}
            maxBoundsViscosity={1.0} // 1.0 = hard wall, can't drag off Grounds at all
            style={{ height: '100%', width: '100%' }}
        >
            <TileLayer
                url={TILE_URL}
                attribution={TILE_ATTRIBUTION}
                maxZoom={MAX_ZOOM}
                className={TILE_CLASS}
            />

            {/* Soft orange wash, no hard outline. The zone is context for the
                pin sitting on it, so it should not compete with it.
                Each zone uses its own report's radius; radiusMeters is only
                the fallback. Updated with Claude on 2026-11-20. */}
            {pins.map((pin) => (
                <Circle
                    key={`zone-${pin.id}`}
                    center={[pin.latitude, pin.longitude]}
                    radius={pin.radius ?? radiusMeters}
                    pathOptions={{
                        color: MAP_COLORS.zoneStroke,
                        weight: 1,
                        fillColor: MAP_COLORS.marker,
                        fillOpacity: 0.1,
                    }}
                />
            ))}

            {pins.map((pin) => (
                <Marker
                    key={pin.id}
                    position={[pin.latitude, pin.longitude]}
                    icon={reportIcon}
                    eventHandlers={{ click: () => onPinPress?.(pin) }}
                >
                    <Popup>
                        <strong>{pin.title}</strong>
                        {pin.subtitle ? <div>{pin.subtitle}</div> : null}
                    </Popup>
                </Marker>
            ))}

            {onMapPress ? <ClickToPlace onMapPress={onMapPress} /> : null}

            {/* Navy rather than orange: this is the pin you are placing, not
                one of the reports already on the map. Its circle is
                radiusMeters, which the Report screen sets from its slider. */}
            {selected ? (
                <>
                    <Circle
                        center={[selected.latitude, selected.longitude]}
                        radius={radiusMeters}
                        pathOptions={{
                            color: MAP_COLORS.ink,
                            weight: 1,
                            fillColor: MAP_COLORS.ink,
                            fillOpacity: 0.08,
                        }}
                    />
                    <Marker position={[selected.latitude, selected.longitude]} icon={selectedIcon} />
                </>
            ) : null}

            {/* Plain dot with a halo, the way every map marks you rather than
                a place. Deliberately not a teardrop. */}
            {userLocation ? (
                <>
                    <CircleMarker
                        center={[userLocation.latitude, userLocation.longitude]}
                        radius={16}
                        pathOptions={{
                            stroke: false,
                            fillColor: MAP_COLORS.ink,
                            fillOpacity: 0.12,
                        }}
                    />
                    <CircleMarker
                        center={[userLocation.latitude, userLocation.longitude]}
                        radius={6}
                        pathOptions={{
                            color: MAP_COLORS.white,
                            weight: 2.5,
                            fillColor: MAP_COLORS.ink,
                            fillOpacity: 1,
                        }}
                    />
                </>
            ) : null}

            <Recenter
                target={recenterTo ?? userLocation}
                trigger={recenterKey}
                zoom={recenterZoom}
            />
        </MapContainer>
    );
}