
export type LayerType = 'KML' | 'SHAPEFILE' | 'IMAGE' | 'DXF' | 'DWG' | 'PDF' | 'ECW' | 'USER_POLYGON' | 'USER_LINE';

export interface GeoLayer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  opacity: number; // Valor de 0 a 1
  data: any; // GeoJSON, Image Overlay data, or PDF data
  color: string;
  area?: number; // Área en metros cuadrados si aplica
  length?: number; // Longitud en metros si aplica
}

export interface UserMarker {
  id: string;
  lat: number;
  lng: number;
  description: string;
  timestamp: number;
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
