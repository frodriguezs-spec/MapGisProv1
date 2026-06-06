import { utmToLatLng } from './utils/fileParsers.ts';

const latlng18 = utmToLatLng(271000, 8700000, 18, true, 'WGS84');
console.log("Zone 18S:", latlng18);

const latlng17 = utmToLatLng(271000, 8700000, 17, true, 'WGS84');
console.log("Zone 17S:", latlng17);
