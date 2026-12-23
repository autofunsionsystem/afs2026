import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { ExternalLink, MapPin, Phone, User } from 'lucide-react';
import type { CustomerCompany } from '../lib/types';
import { getGoogleMapsUrl, sanitizeTelHref } from '../lib/utils';

const DEFAULT_CENTER: [number, number] = [10.7769, 106.7009];

const createCompanyPinIcon = () =>
  L.divIcon({
    className: 'clientfinder-pin',
    html: `<div style="width:28px;height:28px;border-radius:4px 4px 4px 0;transform:rotate(-45deg);background:hsl(199 89% 61%);border:2px solid hsl(240 6% 4%);box-shadow:0 4px 12px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:hsl(200 90% 6%);transform:rotate(45deg);"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });

function FitBoundsController({ points }: { points: Array<[number, number]> }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;

    if (points.length === 1) {
      map.setView(points[0], 15, { animate: true });
      return;
    }

    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 16 });
  }, [map, points]);

  return null;
}

export default function CompanyMap({ companies }: { companies: CustomerCompany[] }) {
  const pinIcon = useMemo(() => createCompanyPinIcon(), []);
  const mappable = useMemo(
    () =>
      companies.filter(
        (c): c is CustomerCompany & { latitude: number; longitude: number } =>
          typeof c.latitude === 'number' &&
          typeof c.longitude === 'number' &&
          Number.isFinite(c.latitude) &&
          Number.isFinite(c.longitude)
      ),
    [companies]
  );

  const points = useMemo<Array<[number, number]>>(
    () => mappable.map((c) => [c.latitude, c.longitude]),
    [mappable]
  );

  return (
    <div className="h-[420px] w-full relative z-0">
      <MapContainer
        center={points[0] ?? DEFAULT_CENTER}
        zoom={points.length === 1 ? 15 : 12}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          url="https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
          subdomains={['0', '1', '2', '3']}
          attribution="&copy; Google Maps"
        />
        <FitBoundsController points={points} />

        {mappable.map((company) => (
          <Marker
            key={company.id}
            position={[company.latitude, company.longitude]}
            icon={pinIcon}
          >
            <Popup>
              <div className="space-y-2 text-xs">
                <div>
                  <p className="font-display text-sm font-semibold text-foreground leading-snug">
                    {company.company_name}
                  </p>
                  <p className="mono-label mt-0.5">Khách hàng doanh nghiệp</p>
                </div>

                <div className="h-px bg-border" />

                <div className="space-y-1.5">
                  <div className="flex items-start gap-2 text-muted-foreground">
                    <User className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="text-foreground">
                      {company.contact_name.trim() || 'Chưa cập nhật'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    {company.phone.trim() ? (
                      <a
                        href={sanitizeTelHref(company.phone)}
                        className="font-mono tabular-nums text-primary hover:underline"
                      >
                        {company.phone}
                      </a>
                    ) : (
                      <span>Chưa cập nhật</span>
                    )}
                  </div>

                  <div className="flex items-start gap-2 text-muted-foreground">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    {company.address.trim() ? (
                      <a
                        href={getGoogleMapsUrl(company.address)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1 text-foreground hover:text-primary transition-colors leading-relaxed"
                      >
                        <span>{company.address}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 mt-0.5 text-primary" />
                      </a>
                    ) : (
                      <span>Chưa cập nhật</span>
                    )}
                  </div>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
