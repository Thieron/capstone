// Native (iOS / Android) version. Metro picks CampusMap.web.tsx on web instead,
// so react-native-maps is never bundled for the browser.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, Region } from 'react-native-maps';
import {
    CampusMapProps,
    groupMapPins,
    MAP_COLORS,
    MAX_ZOOM,
    MIN_ZOOM,
    MUTED_MAP_STYLE,
    SEARCH_RADIUS_M,
    UVA_BOUNDS,
    UVA_CENTER,
    isOnGrounds,
} from '../lib/campus';

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

// The same teardrop the web build draws in SVG, built out of two views: a
// ringed circle with a white tail under it. react-native-maps renders any
// children in place of its own pin.
function Pin({ fill }: { fill: string }) {
    return (
        <View style={styles.pinWrap}>
            <View style={[styles.pinHead, { backgroundColor: fill }]}>
                <View style={styles.pinCore} />
            </View>
            <View style={styles.pinTail} />
        </View>
    );
}

export default function CampusMap({
    pins,
    radiusMeters = SEARCH_RADIUS_M,
    activePinId,
    onMarkerPress,
    onBackgroundPress,
    selected,
    onMapPress,
    userLocation,
    recenterTo,
    recenterZoom,
    recenterKey,
}: CampusMapProps) {
    const mapRef = useRef<MapView>(null);

    const [{ width, height }, setSize] = useState({ width: 390, height: 600 });
    const [longitudeDelta, setLongitudeDelta] = useState(0.009);
    const groups = groupMapPins(pins, longitudeDelta / Math.max(1, width));

    // Hard bounds on Google Maps (Android). iOS Apple Maps ignores this,
    // so the clamp below snaps the camera back if someone drags off Grounds.
    const handleMapReady = () => {
        mapRef.current?.setMapBoundaries(
            { latitude: UVA_BOUNDS.north, longitude: UVA_BOUNDS.east },
            { latitude: UVA_BOUNDS.south, longitude: UVA_BOUNDS.west },
        );
    };

    const handleRegionChangeComplete = (r: Region) => {
        setLongitudeDelta(r.longitudeDelta);
        const latitude = clamp(r.latitude, UVA_BOUNDS.south, UVA_BOUNDS.north);
        const longitude = clamp(r.longitude, UVA_BOUNDS.west, UVA_BOUNDS.east);
        if (latitude !== r.latitude || longitude !== r.longitude) {
            mapRef.current?.animateToRegion({ ...r, latitude, longitude }, 200);
        }
    };

    // Pans when the locate button is pressed. Keyed on a counter so a second
    // press recentres even though the coordinate has not changed.
    useEffect(() => {
        const target = recenterTo ?? userLocation;
        if (!recenterKey || !target) return;
        const longitudeDelta = width * 360 / (256 * 2 ** (recenterZoom ?? 17));
        const latitudeDelta = longitudeDelta * height / width * Math.cos(target.latitude * Math.PI / 180);
        mapRef.current?.animateToRegion(
            { ...target, latitudeDelta, longitudeDelta },
            600,
        );
    }, [recenterKey, recenterTo, recenterZoom, userLocation, width, height]);

    return (
        <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={{ ...UVA_CENTER, latitudeDelta: 0.009, longitudeDelta: 0.009 }}
            minZoomLevel={MIN_ZOOM}
            maxZoomLevel={MAX_ZOOM}
            onLayout={({ nativeEvent: { layout } }) => {
                if (layout.width && layout.height) setSize({ width: layout.width, height: layout.height });
            }}
            onMapReady={handleMapReady}
            onRegionChangeComplete={handleRegionChangeComplete}
            onPress={(e) => {
                if (e.nativeEvent.action === 'marker-press') return;
                onBackgroundPress?.();
                const coord = e.nativeEvent.coordinate;
                if (onMapPress && isOnGrounds(coord)) onMapPress(coord);
            }}
            // Grey land, white roads, no business pins. Android only; Apple
            // Maps on iOS ignores it and shows a standard map.
            customMapStyle={MUTED_MAP_STYLE}
            showsPointsOfInterests={false}
            showsUserLocation={false}
            moveOnMarkerPress={false}
            toolbarEnabled={false}
        >
            {/* Each zone uses its own report's radius; radiusMeters is only
                the fallback. Updated with Claude on 2026-11-20. */}
            {pins.filter(pin => pin.id === activePinId).map((pin) => (
                <Circle
                    key={`zone-${pin.id}`}
                    center={{ latitude: pin.latitude, longitude: pin.longitude }}
                    radius={pin.radius ?? radiusMeters}
                    strokeColor={MAP_COLORS.zoneStroke}
                    fillColor={MAP_COLORS.zoneFill}
                    strokeWidth={1}
                />
            ))}
            {groups.map(group => {
                const active = group.find(pin => pin.id === activePinId);
                const pin = active ?? group[0];
                const count = group.length;
                return (
                    <Marker
                        key={JSON.stringify([group[0].id, active?.id, count])}
                        coordinate={pin}
                        anchor={{ x: 0.5, y: active ? 1 : 0.5 }}
                        zIndex={active ? 2 : 1}
                        accessibilityLabel={active || count === 1 ? pin.title : `Choose from ${count} nearby reports`}
                        stopPropagation
                        onPress={() => onMarkerPress?.(active ? [active] : group)}
                    >
                        {active ? <Pin fill={MAP_COLORS.marker} /> : (
                            <View style={styles.dotTarget} collapsable={false}>
                                <View style={[styles.dot, count > 1 && styles.group]}>
                                    {count > 1 && <Text style={styles.count}>{count}</Text>}
                                </View>
                            </View>
                        )}
                    </Marker>
                );
            })}

            {/* Navy rather than orange: this is the pin you are placing, not
                one of the reports already on the map. Its circle is
                radiusMeters, which the Report screen sets from its slider. */}
            {selected ? (
                <>
                    <Circle
                        center={selected}
                        radius={radiusMeters}
                        strokeColor={MAP_COLORS.ink}
                        fillColor="rgba(35, 45, 75, 0.08)"
                        strokeWidth={1}
                    />
                    <Marker
                        coordinate={selected}
                        title="Lost here"
                        anchor={{ x: 0.5, y: 1 }}
                        tracksViewChanges={false}
                    >
                        <Pin fill={MAP_COLORS.ink} />
                    </Marker>
                </>
            ) : null}

            {/* Plain dot with a halo, the way every map marks you rather than
                a place. Deliberately not a teardrop. */}
            {userLocation ? (
                <Marker
                    coordinate={userLocation}
                    anchor={{ x: 0.5, y: 0.5 }}
                    tracksViewChanges={false}
                >
                    <View style={styles.meHalo}>
                        <View style={styles.meDot} />
                    </View>
                </Marker>
            ) : null}
        </MapView>
    );
}

const styles = StyleSheet.create({
    dotTarget: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: 'white', backgroundColor: MAP_COLORS.marker },
    group: { width: 'auto', minWidth: 30, height: 30, borderRadius: 15, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
    count: { color: 'white', fontSize: 13, fontWeight: '700' },
    pinWrap: { alignItems: 'center' },
    pinHead: {
        width: 26,
        height: 26,
        borderRadius: 13,
        borderWidth: 2.5,
        borderColor: MAP_COLORS.white,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pinCore: { width: 9, height: 9, borderRadius: 5, backgroundColor: MAP_COLORS.white },
    // Zero width and height with coloured borders is how you draw a triangle
    // in React Native; there is no shape primitive.
    pinTail: {
        width: 0,
        height: 0,
        borderLeftWidth: 5,
        borderRightWidth: 5,
        borderTopWidth: 8,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderTopColor: MAP_COLORS.white,
        marginTop: -3,
    },
    meHalo: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(35, 45, 75, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    meDot: {
        width: 13,
        height: 13,
        borderRadius: 7,
        backgroundColor: MAP_COLORS.ink,
        borderWidth: 2.5,
        borderColor: MAP_COLORS.white,
    },
});