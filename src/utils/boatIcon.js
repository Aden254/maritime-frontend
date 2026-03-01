// Creates a boat-shaped SVG icon atlas for Deck.gl's IconLayer
// The icon is a top-down view of a vessel — pointed bow, wider stern
// We make it white so Deck.gl can tint it with getColor per vessel type

// Base64 encoded boat SVG — more reliable than blob URLs in Vite
const BOAT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><polygon points="32,2 52,58 32,46 12,58" fill="white" stroke="rgba(0,0,0,0.4)" stroke-width="1.5"/><rect x="26" y="28" width="12" height="10" rx="2" fill="rgba(0,0,0,0.3)"/></svg>`;

export const BOAT_ICON_URL = `data:image/svg+xml,${encodeURIComponent(BOAT_SVG)}`;

export const ICON_MAPPING = {
    boat: {
        x: 0,
        y: 0,
        width: 64,
        height: 64,
        anchorY: 32,
        mask: true
    }
};