const CARTO_API_KEY = import.meta.env.VITE_CARTO_API_KEY?.trim();

const withApiKey = (url) =>
    CARTO_API_KEY ? `${url}?key=${encodeURIComponent(CARTO_API_KEY)}` : url;

export const CARTO_LIGHT_TILE_URL = withApiKey(
    'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'
);

export const CARTO_DARK_TILE_URL = withApiKey(
    'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
);

// Dark theme: labels-free base + separate labels overlay (light text, dark halo)
// so street names stay legible on the dark roads.
export const CARTO_DARK_BASE_TILE_URL = withApiKey(
    'https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png'
);

export const CARTO_DARK_LABELS_TILE_URL = withApiKey(
    'https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png'
);

export const CARTO_ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
