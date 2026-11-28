import L from "leaflet";

export function simulatedTrack(route, index) {
  const path = route.actual.map(p => L.latLng(p));
  const lengths = path.slice(1).map((p, i) => p.distanceTo(path[i]));
  const total = lengths.reduce((sum, meters) => sum + meters, 0);
  const projected = route.planned.map(p => L.CRS.EPSG3857.project(L.latLng(p)));
  const duration = 25 + index * 4;
  return seconds => {
    const fraction = Math.min(1, 0.10 + seconds / duration);
    const meters = total * fraction;
    let segment = 0, offset = meters;
    while (segment < lengths.length - 1 && offset > lengths[segment]) {
      offset -= lengths[segment++];
    }
    const a = path[segment], b = path[segment + 1];
    const t = offset / lengths[segment];
    const point = L.latLng(a.lat + (b.lat - a.lat) * t, a.lng + (b.lng - a.lng) * t);
    const position = L.CRS.EPSG3857.project(point);
    const separation = Math.min(...projected.slice(1).map((end, i) =>
      L.LineUtil.pointToSegmentDistance(position, projected[i], end)
    )) * Math.cos(point.lat * Math.PI / 180);
    return { point, trail: [...path.slice(0, segment + 1), point], fraction, meters, separation };
  };
}
