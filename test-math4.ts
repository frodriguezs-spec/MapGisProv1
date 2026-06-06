import { utmToLatLng } from './utils/fileParsers.ts';

const latlng1 = utmToLatLng(298500, 8663000, 18, true, 'WGS84');
console.log("LatLng for 298500, 8663000:", latlng1);

const latlng2 = utmToLatLng(496641.6, 8985072.2, 18, true, 'WGS84');
console.log("LatLng for 496641.6, 8985072.2:", latlng2);
