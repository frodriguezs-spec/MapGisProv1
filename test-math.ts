import { utmToLatLng } from './utils/fileParsers.ts';

const latlng = utmToLatLng(271000, 8700000, 18, true, 'WGS84');
console.log("LatLng for 271000, 8700000:", latlng);

const latlng2 = utmToLatLng(319256, 8636200, 18, true, 'WGS84');
console.log("LatLng for 319256, 8636200:", latlng2);
