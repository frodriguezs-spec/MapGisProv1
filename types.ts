
export type LayerType = 'KML' | 'KMZ' | 'SHAPEFILE' | 'IMAGE' | 'DXF' | 'DWG' | 'PDF' | 'ECW' | 'USER_POLYGON' | 'USER_LINE' | 'USER_MARKER' | 'CSV' | 'OFFLINE_TILES' | 'USER_TEXT' | 'USER_CIRCLE';

export interface GeorefLink {
  id: number;
  sourceX: number;
  sourceY: number;
  mapX: number;
  mapY: number;
  residual?: number;
}

export interface GeoLayer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  opacity: number; 
  brightness?: number;
  data: any; 
  color: string;
  fill?: boolean;
  pointRadius?: number;
  area?: number; 
  length?: number; 
  bearing?: number;
  weight?: number; // Line thickness
  images?: string[]; // Array of Base64 encoded images
  isGeoreferenced?: boolean; // Flag for image layers needing georeferencing
  georefMode?: 'affine' | 'bounds';
  datum?: 'WGS84' | 'PSAD56';
  bounds?: [[number, number], [number, number]]; // Bounds for image overlay
  sourceMetadata?: {
    name: string;
    size: number;
    lastModified: number;
    path?: string;
  };
  georefLinks?: GeorefLink[]; // ArcGIS-style Link Table
  affinePoints?: {
    topLeft: [number, number];
    topRight: [number, number];
    bottomRight: [number, number];
    bottomLeft: [number, number];
    a?: number;
    b?: number;
    c?: number;
    d?: number;
    e?: number;
    f?: number;
    zone?: number;
    isSouth?: boolean;
    isGeographic?: boolean;
    datum?: 'WGS84' | 'PSAD56'; // Keep for backward compatibility
  };
  labelField?: string;
  showLabels?: boolean;
  labelMaxLines?: number;
  labelDecimalPlaces?: number;
  offset?: { x: number | string, y: number | string }; // Offset in meters (Easting, Northing)
  scaleX?: number | string; // Scale factor for the layer in X
  scaleY?: number | string; // Scale factor for the layer in Y
  mineralConfig?: {
    element: string;
    useColorRanges: boolean;
    isSplitLayer?: boolean;
    thresholds?: {
      low: number;
      med: number;
      high: number;
      vHigh?: number;
      min: number;
      max: number;
    };
    numRanges?: 4 | 5;
  };
  transparentColor?: string;
  transparencyTolerance?: number;
  isBlackAndWhite?: boolean;
  contrast?: number;
  _updateKey?: number;
  rockType?: string;
  lithology?: string;
  patternId?: string;
  dashArray?: string;
  lineStyle?: string;
}

export interface UserMarker {
  id: string;
  lat: number;
  lng: number;
  name?: string;
  description: string;
  observation?: string;
  timestamp: number;
  images?: string[]; // Array of Base64 encoded images
  color?: string;    // Color personalizado para el marcador
  visible?: boolean; // Visibility on map
  
  // Campos de Base de Datos solicitados
  Rumbo?: number;      // Campo específico Rumbo
  Buzamiento?: number; // Campo específico Buzamiento
  symbolId?: string;   // ID del símbolo geológico (bedding, cleavage, etc)
  unicode?: string;     // Número Unicode del símbolo
  
  // Compatibilidad técnica
  strike?: number;  // Alias técnico para Rumbo
  dip?: number;     // Alias técnico para Buzamiento
  showLabel?: boolean; // Mostrar etiqueta permanente en el mapa
  labelMaxLines?: number;
  textOptions?: { content: string, fontSize: number, color: string, isBold: boolean };
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: { title: string; uri: string }[];
}

export interface SearchResult {
  text: string;
  sources: { title: string; uri: string }[];
}

export interface ProjectMetadata {
  id: string;
  name: string;
  lastModified: number;
  createdAt?: number;
}

export interface ProjectData {
  id: string;
  name: string;
  layers: GeoLayer[];
  userMarkers: UserMarker[];
  mapCenter: [number, number];
  mapZoom: number;
  activeBasemap: string;
}
