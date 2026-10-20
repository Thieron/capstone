// Native (iOS / Android) version. Metro picks CampusMap.web.tsx on web instead,
// so react-native-maps is never bundled for the browser.
import { useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Circle, Marker, Region } from 'react-native-maps';
import {
    CampusMapProps,
    MAX_ZOOM,
    MIN_ZOOM,
    SEARCH_RADIUS_M,
    UVA_BOUNDS,
    UVA_CENTER,
    isOnGrounds,
} from '../lib/campus';

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

export default function CampusMap({
    pins,
    radiusMeters = SEARCH_RADIUS_M,
    onPinPress,
    selected,
    onMapPress,
}: CampusMapProps) {
    const mapRef = useRef<MapView>(null);

    // Hard bounds on Google Maps (Android). iOS Apple Maps ignores this,
    // so the clamp below snaps the camera back if someone drags off Grounds.
    const handleMapReady = () => {
        mapRef.current?.setMapBoundaries(
            { latitude: UVA_BOUNDS.north, longitude: UVA_BOUNDS.east },
            { latitude: UVA_BOUNDS.south, longitude: UVA_BOUNDS.west },
        );
    };

    const handleRegionChangeComplete = (r: Region) => {
        const latitude = clamp(r.latitude, UVA_BOUNDS.south, UVA_BOUNDS.north);
        const longitude = clamp(r.longitude, UVA_BOUNDS.west, UVA_BOUNDS.east);
        if (latitude !== r.latitude || longitude !== r.longitude) {
            mapRef.current?.animateToRegion({ ...r, latitude, longitude }, 200);
        }
    };

    return (
        <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={{ ...UVA_CENTER, latitudeDelta: 0.009, longitudeDelta: 0.009 }}
            minZoomLevel={MIN_ZOOM}
            maxZoomLevel={MAX_ZOOM}
            onMapReady={handleMapReady}
            onRegionChangeComplete={handleRegionChangeComplete}
            onPress={(e) => {
                const coord = e.nativeEvent.coordinate;
                if (onMapPress && isOnGrounds(coord)) onMapPress(coord);
            }}
            showsPointsOfInterests={false}
            showsUserLocation={false} // flip on in Sprint 3 with expo-location permissions
            toolbarEnabled={false}
        >
            {pins.map((pin) => (
                <Circle
                    key={`zone-${pin.id}`}
                    center={{ latitude: pin.latitude, longitude: pin.longitude }}
                    radius={radiusMeters}
                    strokeColor="rgba(59,130,246,0.8)"
                    fillColor="rgba(59,130,246,0.15)"
                />
            ))}
            {pins.map((pin) => (
                <Marker
                    key={pin.id}
                    coordinate={{ latitude: pin.latitude, longitude: pin.longitude }}
                    title={pin.title}
                    description={pin.subtitle}
                    pinColor="#e11d48"
                    onCalloutPress={() => onPinPress?.(pin)}
                />
            ))}
            {selected ? (
                <>
                    <Circle
                        center={selected}
                        radius={radiusMeters}
                        strokeColor="rgba(59,130,246,0.8)"
                        fillColor="rgba(59,130,246,0.15)"
                    />
                    <Marker coordinate={selected} pinColor="#2563eb" title="Lost here" />
                </>
            ) : null}
        </MapView>
    );
}