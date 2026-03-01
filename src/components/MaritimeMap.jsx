import { useState } from 'react';
import DeckGL from '@deck.gl/react';
import { IconLayer, PathLayer, ScatterplotLayer } from '@deck.gl/layers';
import Map from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { getVesselColor } from '../utils/vesselTypes';
import { BOAT_ICON_URL, ICON_MAPPING } from '../utils/boatIcon';

const INITIAL_VIEW = {
    longitude: -90,
    latitude: 30,
    zoom: 4,
    pitch: 0,
    bearing: 0
};

const MAP_STYLE = `https://api.maptiler.com/maps/dataviz-dark/style.json?key=${import.meta.env.VITE_MAPTILER_KEY}`;

export default function MaritimeMap({
    vessels,
    onVesselClick,
    track,
    selectedVessel,
    showHeatmap
}) {
    const [viewState, setViewState] = useState(INITIAL_VIEW);
    const [hovered, setHovered] = useState(null);

    const layers = [

        // Layer 1: Fake heatmap using overlapping transparent circles
        showHeatmap && new ScatterplotLayer({
            id: 'vessel-heatmap',
            data: vessels,
            getPosition: d => [
                parseFloat(d.longitude),
                parseFloat(d.latitude)
            ],
            getRadius: Math.max(8000, Math.pow(2, 12 - viewState.zoom) * 800),
            getFillColor: d => {
                const speed = parseFloat(d.speed) || 0;
                return speed > 5
                    ? [255, 200, 0,  18]
                    : speed > 0.5
                    ? [0,  180, 255, 14]
                    : [0,  100, 255, 10];
            },
            stroked: false,
            opacity: 1,
            updateTriggers: {
                getRadius: viewState.zoom
            }
        }),

        // Layer 2: Voyage trail path
        track && new PathLayer({
            id: 'vessel-track',
            data: track.features,
            getPath: d => d.geometry.coordinates,
            getColor: selectedVessel
                ? getVesselColor(selectedVessel.vessel_type)
                : [255, 255, 255, 200],
            getWidth: 3,
            widthMinPixels: 2,
            widthMaxPixels: 6,
            capRounded: true,
            jointRounded: true,
            opacity: 0.8
        }),

        // Layer 3: Track waypoint icons
        track && new IconLayer({
            id: 'track-points',
            data: track.trackPoints,
            iconAtlas: BOAT_ICON_URL,
            iconMapping: ICON_MAPPING,
            getIcon: () => 'boat',
            getPosition: d => [d.longitude, d.latitude],
            getColor: [255, 255, 255, 100],
            getSize: 8,
            getAngle: d => -(d.heading || d.course || 0),
        }),

        // Layer 4: Selected vessel outer glow
        selectedVessel && new IconLayer({
            id: 'selected-glow',
            data: vessels.filter(v => v.mmsi === selectedVessel.mmsi),
            iconAtlas: BOAT_ICON_URL,
            iconMapping: ICON_MAPPING,
            getIcon: () => 'boat',
            getPosition: d => [
                parseFloat(d.longitude),
                parseFloat(d.latitude)
            ],
            getColor: d => {
                const base = getVesselColor(d.vessel_type);
                return [base[0], base[1], base[2], 60];
            },
            getSize: 80,
            sizeMinPixels: 40,
            sizeMaxPixels: 80,
            getAngle: d => -(d.heading || d.course || 0),
            opacity: 0.6,
        }),

        // Layer 5: Selected vessel inner glow
        selectedVessel && new IconLayer({
            id: 'selected-glow-inner',
            data: vessels.filter(v => v.mmsi === selectedVessel.mmsi),
            iconAtlas: BOAT_ICON_URL,
            iconMapping: ICON_MAPPING,
            getIcon: () => 'boat',
            getPosition: d => [
                parseFloat(d.longitude),
                parseFloat(d.latitude)
            ],
            getColor: d => {
                const base = getVesselColor(d.vessel_type);
                return [base[0], base[1], base[2], 120];
            },
            getSize: 45,
            sizeMinPixels: 24,
            sizeMaxPixels: 45,
            getAngle: d => -(d.heading || d.course || 0),
            opacity: 0.7,
        }),

        // Layer 6: Main vessel icons
        new IconLayer({
            id: 'vessels',
            data: vessels,
            iconAtlas: BOAT_ICON_URL,
            iconMapping: ICON_MAPPING,
            getIcon: () => 'boat',
            getPosition: d => [
                parseFloat(d.longitude),
                parseFloat(d.latitude)
            ],
            getColor: d => {
                if (selectedVessel && d.mmsi === selectedVessel.mmsi) {
                    return [255, 255, 255, 255];
                }
                return getVesselColor(d.vessel_type);
            },
            getSize: d => {
                const speed = parseFloat(d.speed) || 0;
                return speed > 0.5 ? 20 : 14;
            },
            sizeMinPixels: 6,
            sizeMaxPixels: 24,
            getAngle: d => -(d.heading || d.course || 0),
            pickable: true,
            onClick: info => {
                if (info.object) onVesselClick(info.object);
            },
            onHover: info => setHovered(info.object || null),
            updateTriggers: {
                getColor: [vessels, selectedVessel],
                getSize: vessels,
                getAngle: vessels
            }
        })

    ].filter(Boolean);

    return (
        <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
            <DeckGL
                viewState={viewState}
                onViewStateChange={({ viewState }) => setViewState(viewState)}
                controller={true}
                layers={layers}
                glOptions={{ webgl2: true }}
                getCursor={({ isHovering }) =>
                    isHovering ? 'pointer' : 'grab'
                }
            >
                <Map mapStyle={MAP_STYLE} reuseMaps />
            </DeckGL>

            {/* Hover tooltip */}
            {hovered && hovered.mmsi !== selectedVessel?.mmsi && (
                <div style={{
                    position: 'absolute',
                    left: '50%',
                    bottom: '60px',
                    transform: 'translateX(-50%)',
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--panel-border)',
                    borderRadius: '8px',
                    padding: '8px 16px',
                    pointerEvents: 'none',
                    fontSize: '13px',
                    color: 'var(--text-primary)',
                    backdropFilter: 'blur(8px)',
                    whiteSpace: 'nowrap',
                    display: 'flex',
                    gap: '12px',
                    alignItems: 'center'
                }}>
                    <span style={{ fontWeight: '700' }}>
                        {hovered.vessel_name || 'Unknown Vessel'}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>
                        {parseFloat(hovered.speed).toFixed(1)} kts
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>
                        HDG {hovered.heading || hovered.course || '—'}°
                    </span>
                </div>
            )}
        </div>
    );
}