// Web version (what you see at localhost:8081). Leaflet + OpenStreetMap, no API key.
// @ts-ignore -- Leaflet's stylesheet (tile/popup layout). Metro bundles it; TS just has no types for CSS.
import 'leaflet/dist/leaflet.css';
import type { LatLngBoundsExpression } from 'leaflet';
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, useMapEvents } from 'react-leaflet';
import {
    CampusMapProps,
    MAX_ZOOM,
    MIN_ZOOM,
    SEARCH_RADIUS_M,
    UVA_BOUNDS,
    UVA_CENTER,
    Coordinate,
    isOnGrounds,
} from '../lib/campus';

const bounds: LatLngBoundsExpression = [
    [UVA_BOUNDS.south, UVA_BOUNDS.west],
    [UVA_BOUNDS.north, UVA_BOUNDS.east],
];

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

export default function CampusMap({
    pins,
    radiusMeters = SEARCH_RADIUS_M,
    onPinPress,
    selected,
    onMapPress,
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
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap contributors"
                maxZoom={MAX_ZOOM}
            />

            {pins.map((pin) => (
                <Circle
                    key={`zone-${pin.id}`}
                    center={[pin.latitude, pin.longitude]}
                    radius={radiusMeters}
                    pathOptions={{ color: '#3b82f6', weight: 2, fillOpacity: 0.15 }}
                />
            ))}

            {/* CircleMarker instead of Marker: Leaflet's default marker PNGs break under Metro bundling */}
            {pins.map((pin) => (
                <CircleMarker
                    key={pin.id}
                    center={[pin.latitude, pin.longitude]}
                    radius={8}
                    pathOptions={{ color: '#fff', weight: 2, fillColor: '#e11d48', fillOpacity: 1 }}
                    eventHandlers={{ click: () => onPinPress?.(pin) }}
                >
                    <Popup>
                        <strong>{pin.title}</strong>
                        {pin.subtitle ? <div>{pin.subtitle}</div> : null}
                    </Popup>
                </CircleMarker>
            ))}

            {onMapPress ? <ClickToPlace onMapPress={onMapPress} /> : null}

            {selected ? (
                <>
                    <Circle
                        center={[selected.latitude, selected.longitude]}
                        radius={radiusMeters}
                        pathOptions={{ color: '#3b82f6', weight: 2, fillOpacity: 0.15 }}
                    />
                    <CircleMarker
                        center={[selected.latitude, selected.longitude]}
                        radius={9}
                        pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
                    />
                </>
            ) : null}
        </MapContainer>
    );
}