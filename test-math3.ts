import { utmToLatLng } from './utils/fileParsers.ts';

const latlng = utmToLatLng(298500, 8661000, 18, true, 'WGS84');
console.log("LatLng for 298500, 8661000:", latlng);
