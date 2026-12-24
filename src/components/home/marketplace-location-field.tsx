"use client";

import { useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { MARKETPLACE_TOWNS } from "@/lib/marketplace-location";

type ReverseGeocodeResult = {
  address?: {
    suburb?: string;
    neighbourhood?: string;
    quarter?: string;
    city_district?: string;
    town?: string;
    city?: string;
    village?: string;
    municipality?: string;
    county?: string;
    country_code?: string;
  };
};

export function MarketplaceLocationField({ id, initial = "" }: { id: string; initial?: string }) {
  const [location, setLocation] = useState(initial);
  const [showMap, setShowMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const town = MARKETPLACE_TOWNS.find(([name]) => name.toLowerCase() === location.trim().toLowerCase());
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${location.trim()}, Zimbabwe`)}`;

  async function useCurrentLocation() {
    setLocationError(null);

    if (!("geolocation" in navigator)) {
      setLocationError("Location detection is not supported by this browser. Enter your town or suburb instead.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const params = new URLSearchParams({
            format: "jsonv2",
            lat: String(coords.latitude),
            lon: String(coords.longitude),
            zoom: "10",
            addressdetails: "1",
          });
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(10000),
          });
          if (!response.ok) throw new Error("Location lookup failed");

          const result = (await response.json()) as ReverseGeocodeResult;
          const address = result.address;
          if (address?.country_code?.toLowerCase() !== "zw") {
            setLocationError("Your detected location is outside Zimbabwe. Enter a Zimbabwean town or suburb manually.");
            return;
          }

          const detected = address.suburb
            ?? address.neighbourhood
            ?? address.quarter
            ?? address.city_district
            ?? address.town
            ?? address.city
            ?? address.village
            ?? address.municipality
            ?? address.county;

          if (!detected) {
            setLocationError("We couldn't identify your town or suburb. Please enter it manually.");
            return;
          }

          setLocation(detected);
          setShowMap(false);
        } catch {
          setLocationError("We couldn't look up your location. Please enter your town or suburb manually.");
        } finally {
          setLocating(false);
        }
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationError("Location permission was denied. Allow location access in your browser or enter your town manually.");
        } else if (error.code === error.TIMEOUT) {
          setLocationError("Location detection timed out. Try again or enter your town manually.");
        } else {
          setLocationError("Your location is unavailable right now. Enter your town or suburb manually.");
        }
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id}>Town or suburb</Label>
        <Button type="button" variant="outline" size="sm" onClick={useCurrentLocation} disabled={locating}>
          <LocateFixed aria-hidden />
          {locating ? "Detecting location…" : "Use my location"}
        </Button>
      </div>
      <Input id={id} name="location" list={`${id}-towns`} value={location}
        onChange={(event) => setLocation(event.target.value)}
        placeholder="e.g. Harare or Avondale" required minLength={2} maxLength={80} />
      <datalist id={`${id}-towns`}>
        {MARKETPLACE_TOWNS.map(([name]) => <option key={name} value={name} />)}
      </datalist>
      {locationError && <p role="status" aria-live="polite" className="text-sm text-destructive">{locationError}</p>}
      {location.trim().length >= 2 && (
        <div className="flex flex-wrap items-center gap-3">
          {town && (
            <Button type="button" variant="outline" size="sm" aria-expanded={showMap}
              onClick={() => setShowMap((visible) => !visible)}>
              <MapPin aria-hidden /> {showMap ? "Hide map" : "Preview map"}
            </Button>
          )}
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
            className="text-sm text-primary underline underline-offset-2">Open in Maps</a>
        </div>
      )}
      {showMap && town && (
        <iframe title={`Map of ${town[0]}`} loading="lazy" referrerPolicy="no-referrer"
          className="h-48 w-full rounded-md border"
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${town[2] - 0.12},${town[1] - 0.09},${town[2] + 0.12},${town[1] + 0.09}&layer=mapnik&marker=${town[1]},${town[2]}`} />
      )}
      <p className="text-xs text-muted-foreground">Location is only used to fill this field. You can edit it or enter a location manually.</p>
    </div>
  );
}
