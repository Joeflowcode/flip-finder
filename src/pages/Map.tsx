import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, MapPin, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { ScanRecord } from '@/types';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet default marker icons in bundled apps
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

export default function MapPage() {
  const navigate = useNavigate();
  const [history] = useLocalStorage<ScanRecord[]>('flip-history', []);
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [loadingLoc, setLoadingLoc] = useState(true);

  const locatedRecords = history.filter((r) => r.location);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) return;

    const map = L.map(containerRef.current).setView([39.8283, -98.5795], 4); // US center
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Try to center on user's current location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          map.setView([latitude, longitude], 12);
          setLoadingLoc(false);
        },
        () => {
          setLoadingLoc(false);
        },
        { timeout: 5000 }
      );
    } else {
      setLoadingLoc(false);
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Add/update markers when records change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear existing markers
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker) {
        map.removeLayer(layer);
      }
    });

    if (locatedRecords.length === 0) {
      if (!loadingLoc) {
        map.setView([39.8283, -98.5795], 4);
      }
      return;
    }

    const bounds = L.latLngBounds([]);
    let hasValid = false;

    for (const record of locatedRecords) {
      if (!record.location) continue;
      const { lat, lng, name } = record.location;
      const marker = L.marker([lat, lng]).addTo(map);

      const popupContent = `
        <div style="font-family: system-ui, sans-serif; min-width: 140px;">
          <p style="font-weight: 600; margin: 0 0 4px; font-size: 14px; color: #1f2937;">${record.query}</p>
          <p style="margin: 0; font-size: 13px; color: #059669; font-weight: 600;">Avg: $${record.results.averagePrice}</p>
          ${record.buyPrice != null ? `<p style="margin: 2px 0 0; font-size: 12px; color: #6b7280;">Buy: $${record.buyPrice}</p>` : ''}
          ${name ? `<p style="margin: 2px 0 0; font-size: 11px; color: #9ca3af;">${name}</p>` : ''}
        </div>
      `;
      marker.bindPopup(popupContent);

      bounds.extend([lat, lng]);
      hasValid = true;
    }

    if (hasValid) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  }, [locatedRecords, loadingLoc]);

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-[1000] bg-slate-900/80 backdrop-blur-md border-b border-slate-700">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
          <Button onClick={() => navigate('/')} variant="ghost" size="icon" className="text-white hover:bg-slate-800">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-lg font-semibold">Finds Map</h1>
            <p className="text-xs text-slate-400">
              {locatedRecords.length} pinned {locatedRecords.length === 1 ? 'find' : 'finds'}
            </p>
          </div>
          {loadingLoc && <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />}
        </div>
      </div>

      {/* Map Container */}
      <div ref={containerRef} className="flex-1 w-full" style={{ minHeight: '60vh' }} />

      {/* Empty State Overlay */}
      {locatedRecords.length === 0 && !loadingLoc && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ top: '60px' }}>
          <div className="bg-slate-900/90 backdrop-blur-sm rounded-2xl p-6 text-center border border-slate-700 pointer-events-auto">
            <MapPin className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-300 font-medium">No pinned finds yet</p>
            <p className="text-slate-500 text-sm mt-1">Scan items with location enabled to see them here.</p>
            <Button onClick={() => navigate('/')} className="mt-4 bg-gradient-to-r from-emerald-500 to-cyan-500">
              Start Scanning
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
