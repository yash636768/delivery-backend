import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Navigation, Gauge, Radio, ShieldCheck } from 'lucide-react';

export default function GeospatialMap({
  city,
  riderPosition,
  orderState,
  speedKmH,
  distanceRemainingKm,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const riderMarkerRef = useRef(null);
  const routePolylineRef = useRef(null);
  const markersGroupRef = useRef(null);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [city.pickup.lat, city.pickup.lng],
        zoom: 12,
        zoomControl: false,
        attributionControl: false,
      });

      // Sleek Dark Canvas Tiles from ESRI (Zero Watermarks, High Performance)
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          attribution: '',
        }
      ).addTo(map);

      // Zoom control in bottom right
      L.control.zoom({ position: 'bottomright' }).addTo(map);

      const markersGroup = L.layerGroup().addTo(map);
      markersGroupRef.current = markersGroup;
      mapInstanceRef.current = map;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update Route, Markers & Viewport when city changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersGroup = markersGroupRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();

    // 1. Pickup Marker (Neon Cyan Beacon)
    const pickupIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
          <div style="position: absolute; width: 36px; height: 36px; border-radius: 50%; background: rgba(0, 242, 254, 0.25); animation: radarSweep 2s infinite ease-out;"></div>
          <div style="width: 16px; height: 16px; border-radius: 50%; background: #00f2fe; border: 3px solid #ffffff; box-shadow: 0 0 12px #00f2fe;"></div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });

    // 2. Dropoff Marker (Neon Emerald Beacon)
    const dropoffIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
          <div style="position: absolute; width: 36px; height: 36px; border-radius: 50%; background: rgba(16, 185, 129, 0.25); animation: radarSweep 2s infinite ease-out 0.5s;"></div>
          <div style="width: 16px; height: 16px; border-radius: 50%; background: #10b981; border: 3px solid #ffffff; box-shadow: 0 0 12px #10b981;"></div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });

    const pickupMarker = L.marker([city.pickup.lat, city.pickup.lng], { icon: pickupIcon })
      .bindPopup(`<b>Pickup:</b> ${city.pickup.name}`);
    const dropoffMarker = L.marker([city.dropoff.lat, city.dropoff.lng], { icon: dropoffIcon })
      .bindPopup(`<b>Dropoff:</b> ${city.dropoff.name}`);

    markersGroup.addLayer(pickupMarker);
    markersGroup.addLayer(dropoffMarker);

    // 3. Glowing Route Polyline
    if (city.waypoints && city.waypoints.length > 0) {
      if (routePolylineRef.current) {
        map.removeLayer(routePolylineRef.current);
      }

      const polylineCoords = city.waypoints.map((w) => [w.lat, w.lng]);
      
      // Shadow outline glow
      L.polyline(polylineCoords, {
        color: '#00f2fe',
        weight: 8,
        opacity: 0.15,
        smoothFactor: 1,
      }).addTo(markersGroup);

      // Core neon dashed route
      const polyline = L.polyline(polylineCoords, {
        color: '#00f2fe',
        weight: 4,
        opacity: 0.9,
        dashArray: '8, 8',
        smoothFactor: 1,
      }).addTo(markersGroup);

      routePolylineRef.current = polyline;

      // Fit bounds with padding
      map.fitBounds(polyline.getBounds(), {
        padding: [60, 60],
        animate: true,
      });
    }
  }, [city]);

  // Update Rider Marker position and rotation
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !riderPosition) return;

    const riderIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div style="
          width: 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
        ">
          <!-- Direction Heading Arrow -->
          <div style="
            position: absolute;
            width: 40px;
            height: 40px;
            border-radius: 50%;
            background: rgba(245, 158, 11, 0.2);
            box-shadow: 0 0 15px rgba(245, 158, 11, 0.4);
            transform: rotate(${riderPosition.bearing || 0}deg);
            transition: transform 0.3s ease;
          ">
            <div style="
              width: 0;
              height: 0;
              border-left: 5px solid transparent;
              border-right: 5px solid transparent;
              border-bottom: 8px solid #f59e0b;
              margin: 2px auto 0;
            "></div>
          </div>
          <!-- Vehicle Badge -->
          <div style="
            width: 26px;
            height: 26px;
            border-radius: 50%;
            background: #f59e0b;
            border: 2px solid #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 0 12px #f59e0b;
          ">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="18.5" cy="17.5" r="3.5"/>
              <circle cx="5.5" cy="17.5" r="3.5"/>
              <circle cx="15" cy="5" r="1"/>
              <path d="M12 17.5V14l-3-3 4-3 2 3h2"/>
            </svg>
          </div>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });

    if (!riderMarkerRef.current) {
      const marker = L.marker([riderPosition.lat, riderPosition.lng], {
        icon: riderIcon,
        zIndexOffset: 1000,
      }).addTo(map);
      riderMarkerRef.current = marker;
    } else {
      riderMarkerRef.current.setLatLng([riderPosition.lat, riderPosition.lng]);
      riderMarkerRef.current.setIcon(riderIcon);
    }
  }, [riderPosition]);

  return (
    <div style={styles.container}>
      <div ref={mapContainerRef} style={styles.mapElement} />

      {/* Searching Dispatch Radar Overlay */}
      {orderState === 'SEARCHING_RIDER' && (
        <div style={styles.radarOverlay}>
          <div style={styles.radarRing} className="animate-radar" />
          <div style={{ ...styles.radarRing, animationDelay: '0.8s' }} className="animate-radar" />
          <div style={{ ...styles.radarRing, animationDelay: '1.6s' }} className="animate-radar" />
          <div className="glass-pill" style={styles.radarPill}>
            <Radio size={16} color="#00f2fe" style={{ marginRight: '8px' }} />
            <span>Geospatial Dispatch: Scanning 5km Radius...</span>
          </div>
        </div>
      )}

      {/* Floating Telemetry HUD */}
      <div className="glass-panel" style={styles.telemetryHud}>
        <div style={styles.hudSection}>
          <Gauge size={18} color="#00f2fe" />
          <div>
            <div style={styles.hudLabel}>Telemetry Speed</div>
            <div style={styles.hudValue}>{speedKmH} <span style={styles.hudUnit}>km/h</span></div>
          </div>
        </div>

        <div style={styles.hudDivider} />

        <div style={styles.hudSection}>
          <Navigation size={18} color="#10b981" />
          <div>
            <div style={styles.hudLabel}>Distance to Drop</div>
            <div style={styles.hudValue}>{distanceRemainingKm} <span style={styles.hudUnit}>km</span></div>
          </div>
        </div>

        <div style={styles.hudDivider} />

        <div style={styles.hudSection}>
          <ShieldCheck size={18} color="#f59e0b" />
          <div>
            <div style={styles.hudLabel}>Telemetry Protocol</div>
            <div style={{ ...styles.hudValue, fontSize: '0.82rem', color: '#f59e0b' }}>
              GPS / 10s PUSH
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  mapElement: {
    width: '100%',
    height: '100%',
    background: '#090e17',
  },
  radarOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
    zIndex: 500,
  },
  radarRing: {
    position: 'absolute',
    width: '240px',
    height: '240px',
    borderRadius: '50%',
    border: '2px solid rgba(0, 242, 254, 0.7)',
    background: 'radial-gradient(circle, rgba(0, 242, 254, 0.15) 0%, transparent 70%)',
  },
  radarPill: {
    position: 'relative',
    padding: '8px 16px',
    color: '#00f2fe',
    fontWeight: 600,
    fontSize: '0.85rem',
    boxShadow: '0 0 20px rgba(0, 242, 254, 0.3)',
    background: 'rgba(7, 10, 18, 0.85)',
  },
  telemetryHud: {
    position: 'absolute',
    bottom: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
    padding: '12px 24px',
    borderRadius: '16px',
    zIndex: 500,
    background: 'rgba(10, 16, 28, 0.85)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
  },
  hudSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  hudDivider: {
    width: '1px',
    height: '32px',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  hudLabel: {
    fontSize: '0.68rem',
    color: 'var(--text-dim)',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
  },
  hudValue: {
    fontFamily: 'var(--font-mono)',
    fontSize: '1.05rem',
    fontWeight: 700,
    color: 'var(--text-main)',
  },
  hudUnit: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    fontWeight: 400,
  },
};
