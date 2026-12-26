import type { GeoLocation } from '../types';

export type GeoCaptureResult =
  | { status: 'captured'; location: GeoLocation }
  | { status: 'denied' }
  | { status: 'unavailable' };

/**
 * One-shot geolocation capture. Called ONLY when the rider logs a break.
 * Never tracks location in the background.
 */
export function captureBreakLocation(timeoutMs = 12000): Promise<GeoCaptureResult> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return Promise.resolve({ status: 'unavailable' });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: GeoCaptureResult) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      finish({ status: 'unavailable' });
    }, timeoutMs + 500);

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          finish({
            status: 'captured',
            location: {
              lat: Number(pos.coords.latitude.toFixed(5)),
              lng: Number(pos.coords.longitude.toFixed(5)),
              accuracyMeters: Math.round(pos.coords.accuracy),
              capturedAt: new Date().toISOString(),
            },
          });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            finish({ status: 'denied' });
          } else {
            finish({ status: 'unavailable' });
          }
        },
        {
          enableHighAccuracy: true,
          timeout: timeoutMs,
          maximumAge: 60000,
        },
      );
    } catch {
      finish({ status: 'unavailable' });
    }
  });
}
