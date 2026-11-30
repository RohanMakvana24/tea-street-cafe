export interface TeaStreetLocationInfo {
  name: string;
  shortAddress: string;
  fullAddress: string;
  phoneDisplay: string;
  phoneHref: string;
  whatsappHref: string;
  googleMapsUrl: string;
  instagramHandle: string;
  instagramUrl: string;
}

export const TEASTREET_LOCATION: TeaStreetLocationInfo = {
  name: 'TeaStreet Café',
  shortAddress: 'Mahila College Chowk, Rajkot, Gujarat',
  fullAddress:
    'Near Mahila College Chowk, Opposite Cosmo Complex, Underbridge, Kishanpara, Rajkot, Gujarat 360001',
  phoneDisplay: '+91 99989 56556',
  phoneHref: 'tel:+919998956556',
  whatsappHref:
    'https://wa.me/919998956556?text=Hi%20TeaStreet%20Caf%C3%A9%2C%20I%20would%20like%20to%20place%20an%20order.',
  googleMapsUrl:
    'https://www.google.com/maps/search/?api=1&query=TeaStreet+Cafe+Mahila+College+Chowk+Rajkot+Gujarat+360001',
  instagramHandle: '@teastreet_rajkot',
  instagramUrl: 'https://www.instagram.com/teastreet_rajkot/',
};

/**
 * Opens an external URL in a new browser tab using an anchor element click
 * (works cleanly in embedded preview environments without invoking window.open).
 */
export function openExternalUrl(url: string): void {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
