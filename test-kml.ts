import { kml as toGeoJSON } from '@tmcw/togeojson';
import fs from 'fs';
import { DOMParser } from '@xmldom/xmldom';

const kmlText = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>Simple placemark</name>
      <description>Attached to the ground.</description>
      <ExtendedData>
        <Data name="holeID"><value>BH-01</value></Data>
      </ExtendedData>
      <Point>
        <coordinates>-122.0822035425683,37.42228990140251,0</coordinates>
      </Point>
    </Placemark>
  </Document>
</kml>`;

const parser = new DOMParser();
const doc = parser.parseFromString(kmlText, 'text/xml');
const res = toGeoJSON(doc);
console.log(JSON.stringify(res, null, 2));
