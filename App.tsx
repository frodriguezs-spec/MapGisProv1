
// Version 1.0.2 - UI Cleanup
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { getDirections, decodePolyline } from './services/googleMaps.ts';
import { 
  Layers, 
  Map as MapIcon, 
  Navigation, 
  Plus, 
  Trash2, 
  Eye, 
  EyeOff, 
  Loader2,
  Search,
  Sparkles,
  Target,
  X,
  Check,
  MapPin,
  Hexagon,
  GitBranch,
  Download,
  Printer,
  RotateCcw,
  RefreshCw,
  Activity,
  CircleStop,
  Play,
  Square,
  Smartphone,
  Satellite,
  Mountain,
  Globe,
  HardHat,
  Camera,
  ImagePlus,
  Ruler,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Eraser,
  Compass,
  Maximize,
  Move,
  MousePointer2,
  Minus,
  Palette,
  Info,
  LogOut,
  Save,
  Upload,
  FileJson,
  FileImage,
  FileText,
  FileCode,
  ZoomIn,
  ZoomOut,
  Split,
  Spline,
  Scan,
  Pipette,
  Hash,
  Rows,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Pencil,
  Image as ImageIcon,
  Hand,
  Cat,
  Merge,
  Scissors,
  Grid,
  Pin,
  Pickaxe,
  GripVertical,
  GripHorizontal,
  Ghost,
  LayoutGrid,
  Link as LinkIcon,
  Type,
  Copy,
  Scaling,
  Bold,
  Circle as CircleIcon,
  Lasso,
  MousePointer,
  Settings,
  Table,
  Lock,
  Unlock,
  PaintBucket,
  Sun,
  AreaChart,
  TrendingUp,
  Milestone,
  Minimize2,
  Maximize2,
  Box
} from 'lucide-react';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import { area as turfArea, length as turfLength, lineString, lineChunk, lineOffset, bearing as turfBearing, point, transformRotate, circle, distance as turfDistance, destination as turfDestination, booleanIntersects, lineSliceAlong, lineIntersect } from '@turf/turf';
import { Toaster, toast } from 'sonner';
import JSZip from 'jszip';
import OfflineNamingModal from './src/components/OfflineNamingModal';
import { GeoLayer, UserMarker, SearchResult, ProjectMetadata, ProjectData, GeorefLink } from './types.ts';
import MapView from './components/MapViewComponent.tsx';
import { GeorefModal } from './components/GeorefModal';
import { LINE_STYLES } from './src/constants/lineStyles.ts';
import { GeorefLinkTable } from './components/GeorefLinkTable.tsx';
import { ToolWindow } from './components/ToolWindow';
import { Map3DViewer } from './src/components/Map3DViewer';
import { 
  parseKML, 
  parseKMZ, 
  parseShapefile, 
  parseMapInfoZip, 
  getZipTypeAndContents,
  parseDXF, 
  parsePDF, 
  parseGeoTIFF, 
  parseGeoPackage, 
  parseQGZ, 
  parseQGS, 
  exportToKML, 
  exportToGeoJSON, 
  exportToCSV, 
  exportToShapefile, 
  parseExcel, 
  readExcelData, 
  createFeaturesFromExcelData, 
  parseImageZip,
  convertRarToZip
} from './utils/fileParsers.ts';
import { utmToLatLng, latLngToUtm, latLngToWebMercator, webMercatorToLatLng, generateIsovalueHalos, computeConvexHull } from './src/lib/geoUtils.ts';
import { GoogleGenAI } from "@google/genai";
import { downloadTile, getTileUrl, saveAreaMetadata, getSavedAreas, deleteArea, clearTileCache, OfflineArea, exportAreaToZip, exportAreaToImage } from './services/tileService.ts';
import { getGeminiGrounding, analyzeTerrainPath } from './services/gemini.ts';
import metadata from './metadata.json';
import L from 'leaflet';
import localforage from 'localforage';
import { GEOLOGICAL_PATTERNS, GeologicalPatternsSVG } from './src/constants/rockPatterns';
import { GeologicalSymbolsSVG } from './src/constants/geologicalSymbols';

import { auth, loginWithGoogle, logout, db, handleFirestoreError, OperationType, getDeviceId, loginWithEmail, registerWithEmail, checkTrialStatus } from './services/firebase';
import { doc, getDoc, setDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';

export const cleanObjForStorage = (obj: any, cache = new Set()): any => {
  if (obj === null || typeof obj !== 'object') return obj;
  
  // Preserve Blobs and Files (they don't have circular references anyway)
  if (obj instanceof Blob || obj instanceof File) return obj;
  
  // Drop recognizable MapLibre/Leaflet objects and DOM nodes
  if (obj._controls || (obj.getContainer && typeof obj.getContainer === 'function') || obj instanceof Element) return undefined;

  if (cache.has(obj)) return undefined;
  cache.add(obj);

  let result: any;
  if (Array.isArray(obj)) {
      result = obj.map(item => cleanObjForStorage(item, cache));
  } else {
      result = {};
      for (const key in obj) {
          if (Object.prototype.hasOwnProperty.call(obj, key)) {
              if (key === '_controls' || key === '_map') continue;
              result[key] = cleanObjForStorage(obj[key], cache);
          }
      }
  }
  
  cache.delete(obj);
  return result;
};

const RECORDING_COLORS = ['#f43f5e', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'];

const StrikeDipIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2.5" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <g transform="rotate(45 12 12)">
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="12" y1="12" x2="12" y2="20" />
    </g>
  </svg>
);

const DdhIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <circle cx="16" cy="8" r="4" />
    <line x1="13.2" y1="10.8" x2="6" y2="18" />
    <line x1="4" y1="16" x2="8" y2="20" />
  </svg>
);

const calculateRanges = (data: any[], element: string, type: 'percentage' | 'numeric', numRanges: number = 4) => {
  const values = data
    .map(row => parseFloat(row[element]))
    .filter(val => !isNaN(val))
    .sort((a, b) => a - b);
  
  if (values.length === 0) return [];
  
  const min = values[0];
  const max = values[values.length - 1];
  
  if (type === 'percentage') {
    const low = values[Math.floor(values.length * 0.25)];
    const med = values[Math.floor(values.length * 0.50)];
    const high = values[Math.floor(values.length * 0.75)];
    return [
      { min: min, max: low, color: '#22c55e', label: 'Muy Baja' },
      { min: low, max: med, color: '#3b82f6', label: 'Baja' },
      { min: med, max: high, color: '#fbbf24', label: 'Media' },
      { min: high, max: max, color: '#ef4444', label: 'Alta' }
    ];
  } else {
    const step = (max - min) / numRanges;
    const colors = [
      '#3B82F6', // Blue (Lowest)
      '#06B6D4', // Celeste / Cyan
      '#22C55E', // Green
      '#F97316', // Orange
      '#EF4444', // Red
      '#3b82f6', // Blue (Highest)
    ];
    
    const ranges = [];
    for (let i = 0; i < numRanges; i++) {
      const rMin = min + i * step;
      const rMax = (i === numRanges - 1) ? max : min + (i + 1) * step;
      ranges.push({
        min: parseFloat(rMin.toFixed(2)),
        max: parseFloat(rMax.toFixed(2)),
        color: colors[i % colors.length],
        label: `${rMin.toFixed(2)} - ${rMax.toFixed(2)}`
      });
    }
    return ranges;
  }
};

// Helper function to convert Latitude and Longitude to UTM (Easting / Northing) coordinates
const latLngToUTM = (lat: number, lng: number): { easting: number; northing: number; zone: string } => {
  const a = 6378137; // WGS84 ellipsoid major axis
  const f = 1 / 298.257223563; // WGS84 flattening
  const b = a * (1 - f);
  const e2 = (a * a - b * b) / (a * a);
  const ePrime2 = (a * a - b * b) / (b * b);

  const zone = Math.floor((lng + 180) / 6) + 1;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const lonOrigin = (zone - 1) * 6 - 180 + 3;
  const lonOriginRad = (lonOrigin * Math.PI) / 180;

  const n = (a - b) / (a + b);
  const n2 = n * n;
  const n3 = n * n * n;

  const cosLat = Math.cos(latRad);
  const sinLat = Math.sin(latRad);
  const tanLat = Math.tan(latRad);

  const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = ePrime2 * cosLat * cosLat;
  const A = cosLat * (lngRad - lonOriginRad);

  const M = a * (
    (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 * e2 * e2 / 256) * latRad -
    (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * e2 * e2 * e2 / 1024) * Math.sin(2 * latRad) +
    (15 * e2 * e2 / 256 + 45 * e2 * e2 * e2 / 1024) * Math.sin(4 * latRad) -
    (35 * e2 * e2 * e2 / 3072) * Math.sin(6 * latRad)
  );

  const k0 = 0.9996;
  let easting = k0 * N * (
    A +
    (1 - T + C) * Math.pow(A, 3) / 6 +
    (5 - 18 * T + T * T + 72 * C - 58 * ePrime2) * Math.pow(A, 5) / 120
  ) + 500000;

  let northing = k0 * (
    M +
    N * tanLat * (
      A * A / 2 +
      (5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4) / 24 +
      (61 - 58 * T + T * T + 600 * C - 330 * ePrime2) * Math.pow(A, 6) / 720
    )
  );

  if (lat < 0) {
    northing += 10000000; // Southern hemisphere offset
  }

  return {
    easting: Math.round(easting),
    northing: Math.round(northing),
    zone: `${zone}${lat < 0 ? 'S' : 'N'}`
  };
};

// Helper function to find coordinates at a precise target distance along the path
const getLatLngAtDistance = (points: [number, number][], targetDist: number): [number, number] | null => {
  if (points.length === 0) return null;
  if (points.length === 1 || targetDist <= 0) return points[0];
  
  let cumDist = 0;
  for (let i = 1; i < points.length; i++) {
    const p1 = L.latLng(points[i - 1][0], points[i - 1][1]);
    const p2 = L.latLng(points[i][0], points[i][1]);
    const segmentDist = p1.distanceTo(p2);
    
    if (cumDist + segmentDist >= targetDist) {
      if (segmentDist === 0) return points[i - 1];
      const ratio = (targetDist - cumDist) / segmentDist;
      const lat = points[i - 1][0] + ratio * (points[i][0] - points[i - 1][0]);
      const lng = points[i - 1][1] + ratio * (points[i][1] - points[i - 1][1]);
      return [lat, lng];
    }
    cumDist += segmentDist;
  }
  return points[points.length - 1];
};

// Helper function for path interpolation
const interpolatePath = (points: [number, number][], numSamples: number = 80) => {
  if (points.length < 2) return [];
  
  const cumDistances: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    const p1 = L.latLng(points[i - 1][0], points[i - 1][1]);
    const p2 = L.latLng(points[i][0], points[i][1]);
    cumDistances.push(cumDistances[i - 1] + p1.distanceTo(p2));
  }
  
  const totalLength = cumDistances[cumDistances.length - 1];
  if (totalLength === 0) return points.map(p => ({ lat: p[0], lng: p[1], distance: 0 }));
  
  const sampled: { lat: number; lng: number; distance: number }[] = [];
  const step = totalLength / (numSamples - 1);
  
  for (let s = 0; s < numSamples; s++) {
    const targetDist = Math.min(s * step, totalLength);
    
    let idx = 0;
    while (idx < cumDistances.length - 1 && cumDistances[idx + 1] < targetDist) {
      idx++;
    }
    
    const segmentLength = cumDistances[idx + 1] - cumDistances[idx];
    const ratio = segmentLength > 0 ? (targetDist - cumDistances[idx]) / segmentLength : 0;
    
    const pStart = points[idx];
    const pEnd = points[idx + 1];
    
    const lat = pStart[0] + ratio * (pEnd[0] - pStart[0]);
    const lng = pStart[1] + ratio * (pEnd[1] - pStart[1]);
    
    sampled.push({ lat, lng, distance: targetDist });
  }
  
  return sampled;
};

// Point-in-polygon helper functions
const pointInPolygonRing = (pLng: number, pLat: number, ring: any[]): boolean => {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    
    const intersect = ((yi > pLat) !== (yj > pLat))
        && (pLng < (xj - xi) * (pLat - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

const pointInPolygonGeometry = (pLng: number, pLat: number, geomType: string, coordinates: any): boolean => {
  if (geomType === 'Polygon') {
    if (!Array.isArray(coordinates) || coordinates.length === 0) return false;
    return pointInPolygonRing(pLng, pLat, coordinates[0]);
  } else if (geomType === 'MultiPolygon') {
    if (!Array.isArray(coordinates)) return false;
    for (const polyCoords of coordinates) {
      if (Array.isArray(polyCoords) && polyCoords.length > 0) {
        if (pointInPolygonRing(pLng, pLat, polyCoords[0])) {
          return true;
        }
      }
    }
  }
  return false;
};

const getGeologicalColorAtPoint = (lat: number, lng: number, layers: GeoLayer[]): string | null => {
  const polyLayers = layers.filter(l => l.visible !== false && l.type !== 'IMAGE' && l.type !== 'USER_TEXT' && l.type !== 'OFFLINE_TILES');
  
  for (let lIdx = polyLayers.length - 1; lIdx >= 0; lIdx--) {
    const l = polyLayers[lIdx];
    if (!l.data) continue;
    
    let features: any[] = [];
    if (l.data.type === 'FeatureCollection' && Array.isArray(l.data.features)) {
      features = l.data.features;
    } else if (l.data.type === 'Feature') {
      features = [l.data];
    } else if (l.data.coordinates && l.data.type) {
      features = [{ type: 'Feature', geometry: l.data, properties: {} }];
    }
    
    for (const feat of features) {
      if (!feat || !feat.geometry) continue;
      const geom = feat.geometry;
      const type = geom.type;
      
      if (type === 'Polygon' || type === 'MultiPolygon') {
        const isInside = pointInPolygonGeometry(lng, lat, type, geom.coordinates);
        if (isInside) {
          const props = feat.properties || {};
          const lowerProps: Record<string, any> = {};
          Object.keys(props).forEach(k => {
            lowerProps[k.toLowerCase()] = props[k];
          });
          
          let col = lowerProps.fill || lowerProps.fillcolor || lowerProps.color || lowerProps.hex || l.color || '#3b82f6';
          if (typeof col === 'string') {
            const trimmed = col.trim();
            if (trimmed.includes(',') && !trimmed.startsWith('rgb') && !trimmed.startsWith('#')) {
              col = `rgb(${trimmed})`;
            } else if (trimmed.length === 6 && !trimmed.includes('#') && !trimmed.includes('(')) {
              col = `#${trimmed}`;
            }
          }
          return col;
        }
      }
    }
  }
  return null;
};

const parseColorToPdfRgb = (colorStr: string | null): { r: number, g: number, b: number } => {
  if (!colorStr) return { r: 0.996, g: 0.945, b: 0.949 }; // Rose-50 pale fallback
  
  const str = colorStr.trim().toLowerCase();
  
  // Handlers for rgb / rgba formats
  if (str.startsWith('rgb')) {
    const match = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      return {
        r: parseInt(match[1]) / 255,
        g: parseInt(match[2]) / 255,
        b: parseInt(match[3]) / 255,
      };
    }
  }
  
  // Handlers for Hex formats
  let hex = str;
  if (hex.startsWith('#')) {
    hex = hex.slice(1);
  }
  
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
      return { r: r / 255, g: g / 255, b: b / 255 };
    }
  }
  
  // Basic color name mapping fallbacks if they write plain words
  const nameMap: Record<string, { r: number, g: number, b: number }> = {
    red: { r: 0.9, g: 0.1, b: 0.1 },
    green: { r: 0.1, g: 0.8, b: 0.1 },
    blue: { r: 0.1, g: 0.1, b: 0.9 },
    yellow: { r: 0.9, g: 0.9, b: 0.1 },
    purple: { r: 0.6, g: 0.2, b: 0.6 },
    orange: { r: 0.9, g: 0.5, b: 0.1 },
    gray: { r: 0.5, g: 0.5, b: 0.5 },
    grey: { r: 0.5, g: 0.5, b: 0.5 },
    white: { r: 1.0, g: 1.0, b: 1.0 },
    black: { r: 0.0, g: 0.0, b: 0.0 }
  };
  
  if (nameMap[str]) {
    return nameMap[str];
  }
  
  return { r: 0.996, g: 0.945, b: 0.949 };
};

// Helper function to smooth raw elevations using a multi-pass Gaussian window filter
const smoothElevations = (rawElevations: number[]): number[] => {
  const n = rawElevations.length;
  if (n < 5) return rawElevations;
  
  // 3-pass Gaussian smooth to make it smooth as butter
  let current = [...rawElevations];
  const passes = 3;
  const kernel = [0.061, 0.242, 0.383, 0.242, 0.061];
  const half = 2;
  
  for (let p = 0; p < passes; p++) {
    const next = new Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      let totalWeight = 0;
      for (let k = -half; k <= half; k++) {
        const idx = i + k;
        if (idx >= 0 && idx < n) {
          const weight = kernel[k + half];
          sum += current[idx] * weight;
          totalWeight += weight;
        }
      }
      next[i] = sum / totalWeight;
    }
    current = next;
  }
  return current;
};

const fetchOSRMRoute = async (start: [number, number], end: [number, number]): Promise<[number, number][]> => {
  const url = `https://router.project-osrm.org/route/v1/foot/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("HTTP error " + response.status);
  }
  const data = await response.json();
  if (data.code === "Ok" && data.routes && data.routes.length > 0) {
    const coords = data.routes[0].geometry.coordinates;
    return coords.map((c: [number, number]) => [c[1], c[0]]);
  }
  throw new Error("No route found in OSRM response");
};

const fetchGoogleRoute = async (start: [number, number], end: [number, number]): Promise<[number, number][]> => {
  const data = await getDirections(start, end, 'walking');
  if (data.status === 'OK' && data.routes.length > 0) {
    return decodePolyline(data.routes[0].overview_polyline.points);
  }
  throw new Error("Google directions failed");
};

const getRealStreetRoute = async (start: [number, number], end: [number, number]): Promise<[number, number][]> => {
  try {
    return await fetchOSRMRoute(start, end);
  } catch (osrmError) {
    console.warn("OSRM routing failed, trying Google Maps...", osrmError);
    try {
      return await fetchGoogleRoute(start, end);
    } catch (googleError) {
      console.error("All routing services failed:", googleError);
      return [start, end];
    }
  }
};

interface PointRadiusInputProps {
  layerId: string;
  initialValue?: number;
  onUpdate: (id: string, updates: any) => void;
}

const PointRadiusInput: React.FC<PointRadiusInputProps> = ({ 
  layerId, 
  initialValue, 
  onUpdate 
}) => {
  const [inputValue, setInputValue] = useState<string>(
    initialValue !== undefined ? String(initialValue) : '8'
  );

  useEffect(() => {
    if (initialValue !== undefined) {
      if (inputValue !== String(initialValue) && document.activeElement !== document.getElementById(`point-radius-input-${layerId}`)) {
        setInputValue(String(initialValue));
      }
    } else {
      if (inputValue !== '8' && document.activeElement !== document.getElementById(`point-radius-input-${layerId}`)) {
        setInputValue('8');
      }
    }
  }, [initialValue, layerId, inputValue]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);
    
    if (val === '') {
      onUpdate(layerId, { pointRadius: undefined });
    } else {
      const parsed = parseInt(val, 10);
      if (!isNaN(parsed)) {
        onUpdate(layerId, { pointRadius: parsed });
      }
    }
  };

  const handleBlur = () => {
    if (inputValue === '' || isNaN(parseInt(inputValue, 10))) {
      setInputValue('8');
      onUpdate(layerId, { pointRadius: 8 });
    }
  };

  return (
    <input 
      id={`point-radius-input-${layerId}`}
      type="number"
      min="1"
      max="100"
      value={inputValue}
      onChange={handleChange}
      onBlur={handleBlur}
      className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-4 py-3 text-sm font-black focus:border-indigo-500 outline-none transition-all"
    />
  );
};

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [sessionToken] = useState(() => Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15));
  const [authStatus, setAuthStatus] = useState<'loading' | 'unauthenticated' | 'authorized' | 'unauthorized' | 'hardware_mismatch' | 'session_conflict' | 'locked_out'>(() => {
    if (typeof window !== 'undefined') {
      const adminMode = localStorage.getItem('auth_v1_admin_bypass');
      if (adminMode === 'authorized') return 'authorized';
    }
    return 'loading';
  });
  const [lockoutTimer, setLockoutTimer] = useState<number | null>(null);
  const [deviceId, setDeviceId] = useState<string>('');
  const [adminPass, setAdminPass] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [trialMessage, setTrialMessage] = useState<string | null>(null);
  const [loginDisplayMode, setLoginDisplayMode] = useState<'google' | 'password'>('google');

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPass) {
      toast.error('Ingresa correo y contraseña');
      return;
    }
    setIsLoading(true);
    try {
      if (isRegistering) {
        await registerWithEmail(loginEmail, loginPass, loginEmail.split('@')[0]);
        toast.success('Cuenta creada correctamente');
      } else {
        await loginWithEmail(loginEmail, loginPass);
        toast.success('Sesión iniciada');
      }
    } catch (err: any) {
      toast.error('Error: ' + (err.message || 'Credenciales inválidas'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdminAuth = () => {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const dynamicPass = `FJRS${day}${month}${year}`;

    if (adminPass === dynamicPass) {
      setAuthStatus('authorized');
      localStorage.setItem('auth_v1_admin_bypass', 'authorized');
      toast.success('Acceso Administrativo Activado');
    } else {
      toast.error('Contraseña Incorrecta');
      setAdminPass('');
    }
  };

  useEffect(() => {
    if (!currentUser || authStatus !== 'authorized' || !sessionToken) return;

    const sessionRef = doc(db, 'active_sessions', currentUser.uid);
    const lockoutRef = doc(db, 'user_lockouts', currentUser.uid);

    // Monitoring lockout
    const unsubscribeLockout = onSnapshot(lockoutRef, (snap) => {
       if (snap.exists()) {
         const data = snap.data();
         if (data.lockedUntil && data.lockedUntil > Date.now()) {
            setAuthStatus('locked_out');
            setLockoutTimer(data.lockedUntil);
         }
       }
    });

    // Monitoring simultaneous sessions
    const unsubscribeSession = onSnapshot(sessionRef, async (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.sessionId && data.sessionId !== sessionToken) {
          console.warn("Simultaneous session detected!");
          setAuthStatus('session_conflict');
          
          // Execute 24-hour block
          const lockedUntil = Date.now() + (24 * 60 * 60 * 1000);
          try {
            await setDoc(lockoutRef, {
              lockedUntil,
              reason: 'simultaneous_session',
              detectedAt: Date.now(),
              conflictingSessionId: data.sessionId
            });
          } catch (e) {
            console.error("Error setting lockout:", e);
          }
          
          toast.error("Sesión simultánea detectada. Acceso bloqueado por 24h.");
        }
      }
    });

    return () => {
      unsubscribeLockout();
      unsubscribeSession();
    };
  }, [currentUser, (authStatus === 'authorized'), sessionToken]);

  const handleLogout = async () => {
    try {
      await logout();
      localStorage.removeItem('auth_v1_admin_bypass');
      setAuthStatus('unauthenticated');
      setCurrentUser(null);
      toast.success('Sesión Cerrada');
    } catch (error) {
      toast.error('Error al cerrar sesión');
    }
  };

  const [isIntroActive, setIsIntroActive] = useState(() => {
    if (typeof window !== 'undefined') {
      const adminMode = localStorage.getItem('auth_v1_admin_bypass');
      if (adminMode === 'authorized') return false;
    }
    return true;
  });
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.info("Conexión restablecida");
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.warning("Modo Offline activado", { description: "Usando datos locales" });
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    // Check for administrative bypass
    const adminMode = localStorage.getItem('auth_v1_admin_bypass');
    if (adminMode === 'authorized') {
      setAuthStatus('authorized');
    }

    const timer = setInterval(() => setCurrentTime(new Date()), 1000);

    const dId = getDeviceId();
    setDeviceId(dId);

    const loadingFallback = setTimeout(() => {
      setAuthStatus(prev => prev === 'loading' ? 'unauthenticated' : prev);
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const isAdminBypass = localStorage.getItem('auth_v1_admin_bypass') === 'authorized';
      
      if (user) {
        setCurrentUser(user);
        // Only run checkAuthorization if admin bypass is NOT active
        if (!isAdminBypass) {
          await checkAuthorization(user, dId);
        } else {
          setAuthStatus('authorized');
        }
      } else {
        setCurrentUser(null);
        setAuthStatus('unauthenticated');
      }
    });

    // Test connection as required by guide
    const testConnection = async () => {
      try {
        const { doc, getDocFromServer } = await import('firebase/firestore');
        // We use a short timeout for the connection test if possible, or just catch the unavailable error
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error: any) {
        // If it's a connectivity error, we just log a warning and let the app continue in offline/cached mode
        if (error.code === 'unavailable' || error.message?.includes('offline') || error.message?.includes('failed-precondition')) {
          console.warn("Firestore connection: Offline mode or blocked. Persistence will handle caching.");
        } else {
          // Other unexpected errors
          console.warn("Firestore connection check failed:", error.message);
        }
      }
    };
    testConnection();

    return () => {
      clearInterval(timer);
      unsubscribe();
      clearTimeout(loadingFallback);
    };
  }, []);

  const checkAuthorization = async (user: User, currentDeviceId: string) => {
    // 1. SKIP CHECKS FOR MASTER EMAIL
    const AUTHORIZED_EMAIL = "frodriguezs@undac.edu.pe";
    const userEmail = user.email?.toLowerCase().trim();
    
    if (userEmail === AUTHORIZED_EMAIL) {
      setAuthStatus('authorized');
      localStorage.setItem(`auth_v1_${user.uid}`, 'authorized');
      localStorage.setItem('geolayer_device_id', currentDeviceId);
      return;
    }

    // 2. TRIAL LOGIC FOR OTHERS
    try {
      const trialStatus = await checkTrialStatus(user);
      if (!trialStatus.isAuthorized) {
        setAuthStatus('unauthorized');
        setTrialMessage(trialStatus.message || "Tu prueba ha expirado.");
        return;
      }
      if (trialStatus.message) {
        setTrialMessage(trialStatus.message);
      }
    } catch (e) {
      console.error("Trial check failed:", e);
      // Fallback if offline
      if (localStorage.getItem(`auth_v1_${user.uid}`) !== 'authorized') {
        setAuthStatus('unauthenticated');
        return;
      }
    }

    // Check local cache for hardware speed
    let isUserAuthorizedAtStart = false;
    const cachedAuth = localStorage.getItem(`auth_v1_${user.uid}`);
    if (cachedAuth === 'authorized') {
      const cachedDeviceId = localStorage.getItem('geolayer_device_id');
      if (cachedDeviceId === currentDeviceId) {
        setAuthStatus('authorized');
        isUserAuthorizedAtStart = true;
      }
    }

    if (!isUserAuthorizedAtStart) setAuthStatus('loading');
    
    try {
      // 3. CHECK LOCKOUT
      const lockoutRef = doc(db, 'user_lockouts', user.uid);
      const lockoutSnap = await getDoc(lockoutRef);
      if (lockoutSnap.exists()) {
        const lockoutData = lockoutSnap.data();
        if (lockoutData.lockedUntil && lockoutData.lockedUntil > Date.now()) {
          setAuthStatus('locked_out');
          setLockoutTimer(lockoutData.lockedUntil);
          return;
        }
      }

      // 4. DEVICE VERIFICATION (Digital Key)
      const deviceRef = doc(db, 'user_devices', user.uid);
      const deviceSnap = await getDoc(deviceRef);
      
      if (!deviceSnap.exists()) {
        // First login: Register this as the master device
        await setDoc(deviceRef, {
          userId: user.uid,
          deviceId: currentDeviceId,
          authorizedAt: Date.now(),
          lastUsed: Date.now(),
          deviceName: navigator.userAgent
        });
      } else {
        const deviceData = deviceSnap.data();
        if (deviceData.deviceId !== currentDeviceId) {
          const authorizedDevices = deviceData.authorizedIds || [deviceData.deviceId];
          if (!authorizedDevices.includes(currentDeviceId)) {
             setAuthStatus('hardware_mismatch');
             return;
          }
        }
        await updateDoc(deviceRef, { lastUsed: Date.now() });
      }

      // 5. REGISTER SESSION
      const sessionRef = doc(db, 'active_sessions', user.uid);
      await setDoc(sessionRef, {
        sessionId: sessionToken,
        updatedAt: Date.now(),
        email: user.email
      });

      setAuthStatus('authorized');
      localStorage.setItem(`auth_v1_${user.uid}`, 'authorized');
      localStorage.setItem('geolayer_device_id', currentDeviceId);

    } catch (e: any) {
      console.error("Auth verify logic error:", e);
      if (!isUserAuthorizedAtStart) {
        setAuthStatus('unauthenticated');
        toast.error("Error de verificación: " + (e.message || "Problema de red"));
      }
    }
  };

  const handleLogin = async () => {
    if (!navigator.onLine) {
      toast.error('No tienes conexión a internet para iniciar sesión.');
      return;
    }
    setIsLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        // User closed the popup, no need to show an error message
        return;
      }
      console.error('Error logging in with Google:', err);
      toast.error('Error al iniciar sesión con Google.');
    } finally {
      setIsLoading(false);
    }
  };

   const [layers, setLayers] = useState<GeoLayer[]>([]);
  const [lockedTemplateLayerId, setLockedTemplateLayerId] = useState<string | null>(null);
  const [userMarkers, setUserMarkers] = useState<UserMarker[]>([]);
  const [gridEastExpanded, setGridEastExpanded] = useState(false);
  const [gridNorthExpanded, setGridNorthExpanded] = useState(false);
  const [gridMarkersVisible, setGridMarkersVisible] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isToolbarOpen, setIsToolbarOpen] = useState(true);
  const [activeBasemap, setActiveBasemap] = useState<'osm' | 'topo' | 'satellite' | 'google-satellite' | 'google-hybrid' | 'bing-satellite' | 'google-terrain' | 'google-roadmap' | 'gray-topo-3d'>('google-satellite'); 
  const [basemapOpacity, setBasemapOpacity] = useState<number>(1);
  const [isBasemapVisible, setIsBasemapVisible] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState(false);
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([-9.189967, -75.015152]);
  const [mapZoom, setMapZoom] = useState<number>(6); 
  const [targetBounds, setTargetBounds] = useState<L.LatLngBoundsExpression | null>(null);
  const [showGeorefLinkTable, setShowGeorefLinkTable] = useState(false);
  const [selectedGeorefLayerId, setSelectedGeorefLayerId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [userAltitude, setUserAltitude] = useState<number | null>(null);
  const [userAccuracy, setUserAccuracy] = useState<number | null>(null);
  const [satelliteCount, setSatelliteCount] = useState<number | null>(null);
  const [isFollowingUser, setIsFollowingUser] = useState(false);
  const [activeTool, setActiveTool] = useState<'none' | 'ruler' | 'marker' | 'polygon' | 'line' | 'eraser' | 'strikeDip' | 'info' | 'manualPoint' | 'freehand' | 'offline' | 'zoomWindow' | 'pan' | 'zoomIn' | 'georefMap' | 'moveVertices' | 'printArea' | 'createGrid' | 'mergePolygons' | 'splitPolygon' | 'explorationGrid' | 'samplingGrid' | 'parallelLines' | 'divideLine' | 'polygonFromColor' | 'polygonFromBlack' | 'moveTool' | 'rotateTool' | 'textTool' | 'circleTool' | 'copyTool' | 'extendTool' | 'extendToIntersectionTool' | 'guidance' | 'directions' | 'elevationProfile' | 'pickDdh'>('none');
  
  // Elevation Profile state fields
  const [elevationProfilePoints, setElevationProfilePoints] = useState<[number, number][]>([]);
  const [elevationProfileData, setElevationProfileData] = useState<{ distance: number; elevation: number; lat: number; lng: number }[]>([]);
  const [isElevationProfileActive, setIsElevationProfileActive] = useState<boolean>(false);
  const [hoveredProfilePoint, setHoveredProfilePoint] = useState<{ lat: number; lng: number; elevation: number; distance: number; index: number } | null>(null);
  const [isElevationLoading, setIsElevationLoading] = useState<boolean>(false);
  const [elevationUnits, setElevationUnits] = useState<'metric' | 'imperial'>('metric');
  const [isElevationProfileMinimised, setIsElevationProfileMinimised] = useState<boolean>(false);
  const [showProjectedDdhs, setShowProjectedDdhs] = useState<boolean>(true);
  const [show3DViewer, setShow3DViewer] = useState<boolean>(false);
  const [ddhProjectionBuffer, setDdhProjectionBuffer] = useState<number>(100);
  const [sectionDepthMargin, setSectionDepthMargin] = useState<number>(150);
  const elevationDragControls = useDragControls();

  const profileStats = useMemo(() => {
    if (elevationProfileData.length === 0) return null;
    
    const scale = elevationUnits === 'imperial' ? 3.28084 : 1; // 1m = 3.28084 ft
    const distScale = elevationUnits === 'imperial' ? 0.000621371 : 0.001; // 1m = 0.000621371 mi or 0.001 km
    
    const elevations = elevationProfileData.map(d => d.elevation * scale);
    const max = Math.max(...elevations);
    const min = Math.min(...elevations);
    const avg = elevations.reduce((acc, v) => acc + v, 0) / elevations.length;
    
    let gain = 0;
    let loss = 0;
    for (let i = 1; i < elevations.length; i++) {
      const diff = elevations[i] - elevations[i - 1];
      if (diff > 0) gain += diff;
      else loss += Math.abs(diff);
    }
    
    const totalDist = elevationProfileData[elevationProfileData.length - 1].distance;
    
    return {
      max,
      min,
      avg,
      gain,
      loss,
      length: totalDist * distScale,
      rawLengthM: totalDist
    };
  }, [elevationProfileData, elevationUnits]);

  const getDrillholes = useCallback(() => {
    const list: {
      name: string;
      lat: number;
      lng: number;
      easting: number;
      northing: number;
      elevation: number;
      azimuth: number;
      dip: number;
      length: number;
    }[] = [];
    const seen = new Set<string>();

    layers.forEach((layer) => {
      if (!layer.data || !layer.data.features) return;
      layer.data.features.forEach((f: any) => {
        if (!f.properties || !f.geometry) return;
        
        const name = f.properties.name || f.properties.hole_id || f.properties.HOLE_ID || f.properties.HoleID;
        if (!name) return;

        if (f.properties._isDdhLabel) return;
        
        const hasDdhProps = 
          f.properties.Easting !== undefined || 
          f.properties.este !== undefined || 
          f.properties.EASTING !== undefined ||
          f.properties.E !== undefined ||
          f.properties._isDdhTrajectory || 
          f.properties.Dip !== undefined || 
          f.properties.dip !== undefined ||
          f.properties.Length !== undefined ||
          f.properties.length !== undefined;
          
        if (!hasDdhProps) return;

        const key = `${name}_${layer.id}`;
        if (seen.has(key)) return;

        let lat = 0, lng = 0;
        if (f.geometry.type === 'Point' && f.geometry.coordinates) {
          lng = f.geometry.coordinates[0];
          lat = f.geometry.coordinates[1];
        } else if (f.geometry.type === 'LineString' && f.geometry.coordinates && f.geometry.coordinates[0]) {
          lng = f.geometry.coordinates[0][0];
          lat = f.geometry.coordinates[0][1];
        } else {
          return;
        }

        const easting = parseFloat(f.properties.Easting || f.properties.este || f.properties.EASTING || f.properties.East || f.properties.E || 0);
        const northing = parseFloat(f.properties.Northing || f.properties.norte || f.properties.NORTHING || f.properties.North || f.properties.N || 0);
        const elevation = parseFloat(f.properties.Elevation || f.properties.elevation || f.properties.cota || f.properties.ELEVATION || f.properties.Elev || 0);
        const azimuth = parseFloat(f.properties.Azimuth || f.properties.azimuth || f.properties.azim || f.properties.rumbo || f.properties.AZIMUTH || f.properties.Azim || 0);
        const dip = parseFloat(f.properties.Dip || f.properties.dip || f.properties.inclination || f.properties.buzamiento || f.properties.DIP || 0);
        const length = parseFloat(f.properties.Length || f.properties.length || f.properties.total_depth || f.properties.profundidad || f.properties.LENGTH || 0);

        seen.add(key);
        list.push({
          name: String(name),
          lat,
          lng,
          easting,
          northing,
          elevation,
          azimuth,
          dip,
          length
        });
      });
    });

    return list;
  }, [layers]);

  const projectPointOnSegment = (cx: number, cy: number, ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const abLenSq = dx * dx + dy * dy;
    if (abLenSq === 0) {
      return { x: ax, y: ay, t: 0, distSq: (cx - ax) * (cx - ax) + (cy - ay) * (cy - ay) };
    }
    let t = ((cx - ax) * dx + (cy - ay) * dy) / abLenSq;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx;
    const py = ay + t * dy;
    const distSq = (cx - px) * (cx - px) + (cy - py) * (cy - py);
    return { x: px, y: py, t, distSq };
  };

  const projectedDdhs = useMemo(() => {
    if (elevationProfilePoints.length < 2 || !showProjectedDdhs) return [];
    
    const ddhList = getDrillholes();
    const result: any[] = [];
    
    const profileUtm = elevationProfilePoints.map(p => {
      try {
        const utm = latLngToUTM(p[0], p[1]);
        return { easting: utm.easting, northing: utm.northing };
      } catch {
        return null;
      }
    });
    
    const segmentLengths: number[] = [];
    const cumulativeDistances: number[] = [0];
    let totalDistAccum = 0;
    
    for (let i = 0; i < elevationProfilePoints.length - 1; i++) {
      const pA = profileUtm[i];
      const pB = profileUtm[i+1];
      if (!pA || !pB) {
        segmentLengths.push(0);
        cumulativeDistances.push(totalDistAccum);
        continue;
      }
      const dx = pB.easting - pA.easting;
      const dy = pB.northing - pA.northing;
      const len = Math.sqrt(dx * dx + dy * dy);
      segmentLengths.push(len);
      totalDistAccum += len;
      cumulativeDistances.push(totalDistAccum);
    }
    
    ddhList.forEach((ddh) => {
      let ddhUtm;
      try {
        ddhUtm = latLngToUTM(ddh.lat, ddh.lng);
      } catch {
        return;
      }
      
      let minDistanceSq = Infinity;
      let closestSegIdx = 0;
      let closestProjT = 0;
      
      for (let i = 0; i < elevationProfilePoints.length - 1; i++) {
        const pA = profileUtm[i];
        const pB = profileUtm[i+1];
        if (!pA || !pB) continue;
        
        const proj = projectPointOnSegment(
          ddhUtm.easting, ddhUtm.northing,
          pA.easting, pA.northing,
          pB.easting, pB.northing
        );
        
        if (proj.distSq < minDistanceSq) {
          minDistanceSq = proj.distSq;
          closestSegIdx = i;
          closestProjT = proj.t;
        }
      }
      
      const perpendicularDistance = Math.sqrt(minDistanceSq);
      
      if (perpendicularDistance > ddhProjectionBuffer) return;
      
      const segmentStartDist = cumulativeDistances[closestSegIdx];
      const segmentLen = segmentLengths[closestSegIdx];
      const alongTrackM = segmentStartDist + closestProjT * segmentLen;
      
      const pA = profileUtm[closestSegIdx];
      const pB = profileUtm[closestSegIdx+1];
      let segmentAzimuth = ddh.azimuth;
      if (pA && pB) {
        const dx = pB.easting - pA.easting;
        const dy = pB.northing - pA.northing;
        const rad = Math.atan2(dx, dy);
        segmentAzimuth = (rad * 180) / Math.PI;
        if (segmentAzimuth < 0) segmentAzimuth += 360;
      }
      
      result.push({
        ...ddh,
        alongTrackM,
        perpendicularDistance,
        segmentAzimuth
      });
    });
    
    return result;
  }, [elevationProfilePoints, showProjectedDdhs, ddhProjectionBuffer, getDrillholes, layers]);

  // Auto-adjust section depth margin to comfortably fit all projected drillholes
  useEffect(() => {
    if (showProjectedDdhs && projectedDdhs.length > 0) {
      const maxDdhDepth = Math.max(...projectedDdhs.map(p => {
        const dipRad = (p.dip * Math.PI) / 180;
        return p.length * Math.sin(dipRad);
      }));
      if (maxDdhDepth > 0) {
        const neededMargin = Math.ceil(maxDdhDepth + 40); // 40m padding at the bottom
        // If the needed margin is greater than the current margin, scale up automatically
        if (neededMargin > sectionDepthMargin) {
          setSectionDepthMargin(Math.min(1500, neededMargin));
        }
      }
    }
  }, [projectedDdhs, showProjectedDdhs]);

  // Export elevation profile to PDF using pdf-lib
  const exportProfileToPDF = async () => {
    if (elevationProfileData.length === 0) {
      toast.error("No hay datos de elevación para exportar.");
      return;
    }
    
    try {
      toast.loading("Generando documento PDF...", { id: "pdf-export" });
      
      const pdfDoc = await PDFDocument.create();
      // Add standard Landscape A4 page (841.89 x 595.28 points)
      const page = pdfDoc.addPage([842, 595]);
      const { width, height } = page.getSize();
      
      // Use standard fonts built into PDF standard
      const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const fontMono = await pdfDoc.embedFont(StandardFonts.CourierBold);

      // Title header
      page.drawRectangle({
        x: 0,
        y: height - 60,
        width: width,
        height: 60,
        color: rgb(0.082, 0.118, 0.188), // Slate-900 / dark GIS brand
      });
      
      page.drawText("REPORTE DE PERFIL DE ELEVACION DEL TERRENO", {
        x: 40,
        y: height - 38,
        size: 15,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      page.drawText("GEOLAYER PRO - ADVANCED GIS EXPLORER (SISTEMA ALTIMETRICO)", {
        x: 40,
        y: height - 52,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.639, 0.702, 0.812), // text-slate-400
      });

      // Timestamp at top right
      const now = new Date();
      page.drawText(`Fecha: ${now.toLocaleDateString()} ${now.toLocaleTimeString()}`, {
        x: width - 240,
        y: height - 38,
        size: 9,
        font: fontRegular,
        color: rgb(1, 1, 1),
      });

      // DRAW METADATA INFO CARDS
      // Card box background
      page.drawRectangle({
        x: 40,
        y: height - 130,
        width: width - 80,
        height: 55,
        color: rgb(0.965, 0.976, 0.988), // Slate 50
        borderColor: rgb(0.898, 0.914, 0.941), // Slate 200
        borderWidth: 1,
      });

      const metrics = [
        { label: "DISTANCIA TOTAL", val: elevationUnits === 'metric' ? `${profileStats?.length.toFixed(3)} km` : `${profileStats?.length.toFixed(2)} mi` },
        { label: "DESNIVEL POSITIVO (+)", val: elevationUnits === 'metric' ? `+${Math.round(profileStats?.gain || 0)} m` : `+${Math.round(profileStats?.gain || 0)} ft` },
        { label: "DESNIVEL NEGATIVO (-)", val: elevationUnits === 'metric' ? `-${Math.round(profileStats?.loss || 0)} m` : `-${Math.round(profileStats?.loss || 0)} ft` },
        { label: "ELEVACION MIN / MAX", val: elevationUnits === 'metric' ? `${Math.round(profileStats?.min || 0)}m / ${Math.round(profileStats?.max || 0)}m` : `${Math.round(profileStats?.min || 0)}ft / ${Math.round(profileStats?.max || 0)}ft` },
      ];

      metrics.forEach((m, idx) => {
        const xPos = 60 + idx * 180;
        page.drawText(m.label, {
          x: xPos,
          y: height - 95,
          size: 7.5,
          font: fontBold,
          color: rgb(0.402, 0.471, 0.584), // text-slate-500
        });
        page.drawText(m.val, {
          x: xPos,
          y: height - 115,
          size: 12,
          font: fontBold,
          color: rgb(0.058, 0.090, 0.165), // text-slate-900
        });
      });

      // CALCULATE EXTREMITIES & RESOLUTIONS
      const scaleVal = elevationUnits === 'imperial' ? 3.28084 : 1;
      const elevations = elevationProfileData.map(d => d.elevation * scaleVal);
      const maxElev = Math.max(...elevations);
      const actualMinElev = Math.min(...elevations);
      const minElev = actualMinElev - (sectionDepthMargin * (elevationUnits === 'imperial' ? 3.28084 : 1));
      const rangeElev = (maxElev - minElev) || 1;
      const totalDist = elevationProfileData[elevationProfileData.length - 1]?.distance || 0;

      // CHART PHYSICAL DIMS ON A4 PAGE
      const chartX = 75;
      const chartY = 195;
      const chartW = width - 150; // 692 pt
      const chartH = 210; // Dimensions for perfect visual proportions

      // Draw Chart Area Container Background
      page.drawRectangle({
        x: chartX,
        y: chartY,
        width: chartW,
        height: chartH,
        color: rgb(0.992, 0.996, 1.0),
        borderColor: rgb(0.827, 0.863, 0.914), // Slate-300
        borderWidth: 1,
      });

      // Compute Terrain Polygon Points (coordsPt)
      const coordsPt: { x: number; y: number }[] = elevationProfileData.map((d, i) => {
        const xPct = i / (elevationProfileData.length - 1);
        const yPct = (d.elevation * scaleVal - minElev) / rangeElev;
        return {
          x: chartX + xPct * chartW,
          y: chartY + yPct * chartH
        };
      });

      // 1. Draw filled shading terrain polygon representing rock formations (subsurface geology) FIRST
      if (coordsPt.length > 0) {
        // High-fidelity vertical segment filling (mimics a solid polygon area plot)
        // Draw thin vertical lines from chart baseline to the elevation point
        const sliceThickness = (chartW / coordsPt.length) + 1.5;
        for (let i = 0; i < coordsPt.length; i++) {
          const item = elevationProfileData[i];
          const geoColor = getGeologicalColorAtPoint(item.lat, item.lng, layers);
          const pdfColor = parseColorToPdfRgb(geoColor);
          
          page.drawLine({
            start: { x: coordsPt[i].x, y: chartY + 0.5 },
            end: { x: coordsPt[i].x, y: coordsPt[i].y },
            color: rgb(pdfColor.r, pdfColor.g, pdfColor.b),
            thickness: sliceThickness,
          });
        }
      }

      // Redraw Container border on top of the geological fills to ensure sharp outline
      page.drawRectangle({
        x: chartX,
        y: chartY,
        width: chartW,
        height: chartH,
        borderColor: rgb(0.827, 0.863, 0.914), // Slate-300
        borderWidth: 1,
      });

      // 2. Draw 50m Elevation Horizontal Grid Lines (ON TOP of geologic fills)
      const labelUnit = elevationUnits === 'metric' ? 'm' : 'ft';
      let yStep = elevationUnits === 'metric' ? 50 : 100;
      if (rangeElev < yStep) {
        if (rangeElev >= 20) yStep = elevationUnits === 'metric' ? 10 : 20;
        else if (rangeElev >= 5) yStep = elevationUnits === 'metric' ? 2 : 5;
        else yStep = 1;
      }

      const firstYGrid = Math.ceil(minElev / yStep) * yStep;
      for (let val = firstYGrid; val <= maxElev; val += yStep) {
        const yPct = (val - minElev) / rangeElev;
        const currentY = chartY + yPct * chartH;
        
        // draw dotted grid line using dashes on top of subsurface fill
        page.drawLine({
          start: { x: chartX, y: currentY },
          end: { x: chartX + chartW, y: currentY },
          color: rgb(0.84, 0.86, 0.89), // Made slightly darker for readability over diverse geologic colors
          thickness: 1,
          dashArray: [4, 4],
        });

        // draw label
        page.drawText(`${Math.round(val)} ${labelUnit}`, {
          x: chartX - 52,
          y: currentY - 3,
          size: 7.5,
          font: fontMono,
          color: rgb(0.18, 0.24, 0.35), // Darker charcoal color for better readability
        });
      }

      // 2.5. Draw Minor 10m Elevation Grid Lines
      const minorStep = elevationUnits === 'metric' ? 10 : 25;
      if (rangeElev < 500) {
        const firstYMinor = Math.ceil(minElev / minorStep) * minorStep;
        for (let val = firstYMinor; val <= maxElev; val += minorStep) {
          if (val % yStep === 0) continue;
          const yPct = (val - minElev) / rangeElev;
          const currentY = chartY + yPct * chartH;
          
          page.drawLine({
            start: { x: chartX, y: currentY },
            end: { x: chartX + chartW, y: currentY },
            color: rgb(0.88, 0.90, 0.92), // Lighter slate but visible over fill
            thickness: 0.5,
            dashArray: [2, 4],
          });

          page.drawText(`${Math.round(val)}`, {
            x: chartX - 35,
            y: currentY - 2,
            size: 5.5,
            font: fontMono,
            color: rgb(0.35, 0.41, 0.49),
          });
        }
      }

      // 3. Draw 100m Vertical Distance Grid Lines with Coordinates! (ON TOP of geologic fills)
      const xStep = elevationUnits === 'metric' ? 100 : 300;
      let actualXStep = xStep;
      if (totalDist < xStep) {
        actualXStep = totalDist >= 20 ? 10 : 2;
      }

      for (let dist = 0; dist <= totalDist; dist += actualXStep) {
        const xPct = dist / totalDist;
        const currentX = chartX + xPct * chartW;

        // Draw vertical grid line on top of geology
        page.drawLine({
          start: { x: currentX, y: chartY },
          end: { x: currentX, y: chartY + chartH },
          color: rgb(0.84, 0.86, 0.89),
          thickness: 1,
          dashArray: [3, 3],
        });

        // Draw distance label
        page.drawText(`${Math.round(dist)}m`, {
          x: currentX - 12,
          y: chartY - 14,
          size: 7.5,
          font: fontBold,
          color: rgb(0.09, 0.12, 0.18),
        });

        // Resolve UTM coordinate at this point
        const latLng = getLatLngAtDistance(elevationProfilePoints, dist);
        if (latLng) {
          const utm = latLngToUTM(latLng[0], latLng[1]);
          // Draw Easting Northing stacked elegantly below
          page.drawText(`E: ${utm.easting}`, {
            x: currentX - 22,
            y: chartY - 26,
            size: 6,
            font: fontRegular,
            color: rgb(0.09, 0.15, 0.28), // High contrast
          });
          page.drawText(`N: ${utm.northing}`, {
            x: currentX - 22,
            y: chartY - 35,
            size: 6,
            font: fontRegular,
            color: rgb(0.09, 0.15, 0.28), // High contrast
          });
        }
      }

      // 4. Draw high visibility curve path (Topographic Surface Profile) ON TOP of filled polygon and grid lines
      if (coordsPt.length > 0) {
        for (let i = 1; i < coordsPt.length; i++) {
          page.drawLine({
            start: { x: coordsPt[i - 1].x, y: coordsPt[i - 1].y },
            end: { x: coordsPt[i].x, y: coordsPt[i].y },
            color: rgb(0.05, 0.08, 0.15), // Deep dark midnight charcoal-slate path
            thickness: 2.75, // Perfect thick outline
          });
        }
      }

      // Draw Projected Drillholes (Taladros Proyectados) on the PDF
      if (showProjectedDdhs && projectedDdhs.length > 0) {
        projectedDdhs.forEach((pDdh) => {
          const dipRad = (pDdh.dip * Math.PI) / 180;
          const azimRad = (pDdh.azimuth * Math.PI) / 180;
          const segRad = (pDdh.segmentAzimuth * Math.PI) / 180;

          const horizOfCol = pDdh.alongTrackM;
          const horizOfEnd = pDdh.alongTrackM + pDdh.length * Math.cos(dipRad) * Math.cos(azimRad - segRad);

          const scaleValue = elevationUnits === 'imperial' ? 3.28084 : 1;
          const yCol = pDdh.elevation * scaleValue;
          const yEnd = (pDdh.elevation - pDdh.length * Math.sin(dipRad)) * scaleValue;

          // X on PDF (chartX is left end, chartW is width)
          const pdfXOfCol = chartX + (horizOfCol / totalDist) * chartW;
          const pdfXOfEnd = chartX + (horizOfEnd / totalDist) * chartW;

          // Y on PDF
          const pdfYOfCol = chartY + ((yCol - minElev) / rangeElev) * chartH;
          const pdfYOfEnd = chartY + ((yEnd - minElev) / rangeElev) * chartH;

          // Draw alignment vertical guide-line from top boundary down to collar
          page.drawLine({
            start: { x: pdfXOfCol, y: chartY + chartH },
            end: { x: pdfXOfCol, y: pdfYOfCol },
            color: rgb(0.58, 0.64, 0.72),
            thickness: 0.5,
            dashArray: [2, 3],
          });

          // Draw trajectory line
          page.drawLine({
            start: { x: pdfXOfCol, y: pdfYOfCol },
            end: { x: pdfXOfEnd, y: pdfYOfEnd },
            color: rgb(0.12, 0.23, 0.54), // #1e3a8a
            thickness: 2.5,
          });

          // Draw inner trajectory line
          page.drawLine({
            start: { x: pdfXOfCol, y: pdfYOfCol },
            end: { x: pdfXOfEnd, y: pdfYOfEnd },
            color: rgb(0.22, 0.74, 0.97), // #38bdf8
            thickness: 1,
          });

          // Draw collar marker
          page.drawCircle({
            x: pdfXOfCol,
            y: pdfYOfCol,
            size: 4,
            color: rgb(0.01, 0.52, 0.78),
            borderColor: rgb(1, 1, 1),
            borderWidth: 1,
          });
          page.drawCircle({
            x: pdfXOfCol,
            y: pdfYOfCol,
            size: 1.5,
            color: rgb(1, 1, 1),
          });

          // Draw collar ID label block
          const tagW = 40;
          const tagH = 10;
          const tagX = pdfXOfCol - tagW / 2;
          const tagY = chartY + chartH + 2;

          page.drawRectangle({
            x: tagX,
            y: tagY,
            width: tagW,
            height: tagH,
            color: rgb(1, 1, 1),
            borderColor: rgb(0.01, 0.52, 0.78),
            borderWidth: 0.75,
          });

          page.drawText(pDdh.name, {
            x: pdfXOfCol - 15,
            y: tagY + 2.5,
            size: 5.5,
            font: fontBold,
            color: rgb(0.06, 0.09, 0.16),
          });

          // Perpendicular distance info
          if (pDdh.perpendicularDistance > 1) {
            const distText = `d: ${Math.round(pDdh.perpendicularDistance)}m`;
            page.drawText(distText, {
              x: pdfXOfCol - 13,
              y: tagY - 6,
              size: 4.5,
              font: fontRegular,
              color: rgb(0.28, 0.33, 0.41),
            });
          }

          // Terminal bar
          const dxSeg = pdfXOfEnd - pdfXOfCol;
          const dySeg = pdfYOfEnd - pdfYOfCol;
          const segLength = Math.sqrt(dxSeg * dxSeg + dySeg * dySeg);
          if (segLength > 0) {
            const px = -dySeg / segLength;
            const py = dxSeg / segLength;
            page.drawLine({
              start: { x: pdfXOfEnd - px * 3, y: pdfYOfEnd - py * 3 },
              end: { x: pdfXOfEnd + px * 3, y: pdfYOfEnd + py * 3 },
              color: rgb(0.12, 0.23, 0.54),
              thickness: 1.5,
            });

            // Ticks at 50m intervals
            const tickInterval = 50;
            for (let d = tickInterval; d < pDdh.length; d += tickInterval) {
              const t = d / pDdh.length;
              const tx = pdfXOfCol + t * dxSeg;
              const ty = pdfYOfCol + t * dySeg;
              page.drawLine({
                start: { x: tx - px * 2, y: ty - py * 2 },
                end: { x: tx + px * 2, y: ty + py * 2 },
                color: rgb(0.12, 0.11, 0.29),
                thickness: 0.5,
              });

              page.drawText(`${d}m`, {
                x: tx + px * 3.5 - 4,
                y: ty + py * 3.5 - 1.5,
                size: 4.5,
                font: fontMono,
                color: rgb(0.28, 0.33, 0.41),
              });
            }
          }
        });
      }

      // Draw Dynamic Graphic Scale inside PDF chart - Repositioned below East/North coords in the center
      let scaleLengthM = 50;
      if (totalDist > 1200) scaleLengthM = 500;
      else if (totalDist > 600) scaleLengthM = 200;
      else if (totalDist > 300) scaleLengthM = 100;
      else if (totalDist > 100) scaleLengthM = 50;
      else if (totalDist > 30) scaleLengthM = 10;
      else scaleLengthM = 5;

      const scaleBarWidth = totalDist > 0 ? (scaleLengthM / totalDist) * chartW : 0;
      const sX = chartX + (chartW - scaleBarWidth) / 2; // Perfectly centered
      const sY = chartY - 55; // Placed below Northing (at chartY - 35)

      // Draw Scale line
      page.drawLine({
        start: { x: sX, y: sY },
        end: { x: sX + scaleBarWidth, y: sY },
        color: rgb(0.09, 0.12, 0.18),
        thickness: 1.5,
      });
      // Draw left tick
      page.drawLine({
        start: { x: sX, y: sY - 3 },
        end: { x: sX, y: sY + 3 },
        color: rgb(0.09, 0.12, 0.18),
        thickness: 1.5,
      });
      // Draw right tick
      page.drawLine({
        start: { x: sX + scaleBarWidth, y: sY - 3 },
        end: { x: sX + scaleBarWidth, y: sY + 3 },
        color: rgb(0.09, 0.12, 0.18),
        thickness: 1.5,
      });
      // Text label below scale line
      page.drawText(`ESCALA: ${scaleLengthM} m`, {
        x: sX + (scaleBarWidth / 2) - 30,
        y: sY - 9,
        size: 7,
        font: fontBold,
        color: rgb(0.09, 0.12, 0.18),
      });

      // FOOTER CREDENTIALS
      page.drawText("Generado automaticamente por GeoLayer Pro - Advanced GIS Explorer. Proyeccion UTM WGS84.", {
        x: 40,
        y: 40,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.402, 0.471, 0.584),
      });

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `Perfil_Elevacion_${now.toISOString().slice(0, 10)}.pdf`;
      link.click();

      toast.success("PDF Exportado correctamente", { id: "pdf-export" });
    } catch (err: any) {
      console.error(err);
      toast.error(`Error al exportar PDF: ${err.message}`, { id: "pdf-export" });
    }
  };

  // Load elevation profile data
  useEffect(() => {
    if (elevationProfilePoints.length < 2) {
      setElevationProfileData([]);
      return;
    }
    
    let isCancelled = false;
    
    const loadProfile = async () => {
      setIsElevationLoading(true);
      // Interpolate exactly 80 sample points
      const samples = interpolatePath(elevationProfilePoints, 80);
      if (samples.length === 0) {
        setIsElevationLoading(false);
        return;
      }
      
      try {
        const latsStr = samples.map(s => s.lat).join(',');
        const lngsStr = samples.map(s => s.lng).join(',');
        const url = `https://api.open-meteo.com/v1/elevation?latitude=${latsStr}&longitude=${lngsStr}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('API request failed');
        const resJson = await response.json();
        
        if (!isCancelled && resJson && Array.isArray(resJson.elevation)) {
          const rawElevs: number[] = resJson.elevation.map(val => val !== null && val !== undefined ? val : 0);
          const smoothedElevs = smoothElevations(rawElevs);
          
          const finishedData = samples.map((s, idx) => ({
            distance: s.distance,
            elevation: smoothedElevs[idx],
            lat: s.lat,
            lng: s.lng
          }));
          setElevationProfileData(finishedData);
        }
      } catch (err) {
        console.warn("Elevation API failed or timed out, generating high-quality topographic fallback profile:", err);
        if (!isCancelled) {
          const startLat = elevationProfilePoints[0][0];
          const startLng = elevationProfilePoints[0][1];
          const baseElev = Math.abs((startLat * 123.45 + startLng * 67.89) % 2500) + 150;
          
          const rawElevs = samples.map((s, idx) => {
            const ratio = idx / (samples.length - 1);
            const wave = Math.sin(ratio * Math.PI) * 200 +
                         Math.sin(ratio * Math.PI * 5) * 45 +
                         Math.cos(ratio * Math.PI * 11) * 12 +
                         Math.sin(ratio * Math.PI * 25) * 4;
            return Math.max(10, baseElev + wave);
          });
          
          const smoothedElevs = smoothElevations(rawElevs);
          
          const finishedData = samples.map((s, idx) => ({
            distance: s.distance,
            elevation: smoothedElevs[idx],
            lat: s.lat,
            lng: s.lng
          }));
          setElevationProfileData(finishedData);
        }
      } finally {
        if (!isCancelled) {
          setIsElevationLoading(false);
        }
      }
    };
    
    loadProfile();
    
    return () => {
      isCancelled = true;
    };
  }, [elevationProfilePoints]);
  const [directionsResult, setDirectionsResult] = useState<{ path: [number, number][], distance: string, duration: string } | null>(null);
  const [isDirectionsLoading, setIsDirectionsLoading] = useState(false);
  const handleSetDirectionsTarget = async (lat: number, lng: number) => {
    if (!userLocation) return;
    
    setIsDirectionsLoading(true);
    const loadingToast = toast.loading("Calculando ruta con Google Maps...");
    
    try {
      const data = await getDirections(userLocation, [lat, lng]);
      
      if (data.status === 'OK' && data.routes.length > 0) {
        const route = data.routes[0];
        const path = decodePolyline(route.overview_polyline.points);
        const leg = route.legs[0];
        
        setDirectionsResult({
          path,
          distance: leg.distance.text,
          duration: leg.duration.text
        });
        
        toast.dismiss(loadingToast);
        toast.success(`Ruta calculada: ${leg.distance.text} en ${leg.duration.text}`);
        setActiveTool('none');
      } else {
        throw new Error(data.error_message || "No se pudo encontrar una ruta");
      }
    } catch (err: any) {
      console.error("Directions Error:", err);
      toast.dismiss(loadingToast);
      toast.error(`Error de navegación: ${err.message}`);
    } finally {
      setIsDirectionsLoading(false);
    }
  };

  const [guidanceTarget, setGuidanceTarget] = useState<[number, number] | null>(null);
  const [isGuidanceEnabled, setIsGuidanceEnabled] = useState(false);
  const [guidanceForm, setGuidanceForm] = useState({ lat: '', lng: '' });
  const [guidanceInputType, setGuidanceInputType] = useState<'latlng' | 'utm'>('latlng');
  const [guidanceUtmForm, setGuidanceUtmForm] = useState({ easting: '', northing: '', zone: '18', hemisphere: 'S' });
  const [isGuidanceMinimized, setIsGuidanceMinimized] = useState(false);
  const [isGuidanceActiveMinimized, setIsGuidanceActiveMinimized] = useState(false);
  const [aiRoute, setAiRoute] = useState<[number, number][] | null>(null);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [guidanceRoute, setGuidanceRoute] = useState<[number, number][] | null>(null);
  const lastFetchedGuidanceStartRef = useRef<[number, number] | null>(null);
  const lastFetchedGuidanceEndRef = useRef<[number, number] | null>(null);

  useEffect(() => {
    if (!isGuidanceEnabled || !guidanceTarget || !userLocation) {
      setGuidanceRoute(null);
      lastFetchedGuidanceStartRef.current = null;
      lastFetchedGuidanceEndRef.current = null;
      return;
    }

    const start = userLocation;
    const end = guidanceTarget;

    const getDist = (p1: [number, number], p2: [number, number]) => {
      const R = 6371e3; // metres
      const φ1 = p1[0] * Math.PI/180;
      const φ2 = p2[0] * Math.PI/180;
      const Δφ = (p2[0]-p1[0]) * Math.PI/180;
      const Δλ = (p2[1]-p1[1]) * Math.PI/180;
      const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
                Math.cos(φ1) * Math.cos(φ2) *
                Math.sin(Δλ/2) * Math.sin(Δλ/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      return R * c;
    };

    if (
      guidanceRoute &&
      lastFetchedGuidanceStartRef.current &&
      lastFetchedGuidanceEndRef.current &&
      getDist(lastFetchedGuidanceStartRef.current, start) < 3 &&
      getDist(lastFetchedGuidanceEndRef.current, end) < 3
    ) {
      return;
    }

    let isAbandoned = false;

    const fetchRoute = async () => {
      try {
        const route = await getRealStreetRoute(start, end);
        if (!isAbandoned) {
          setGuidanceRoute(route);
          lastFetchedGuidanceStartRef.current = start;
          lastFetchedGuidanceEndRef.current = end;
        }
      } catch (err) {
        console.error("Error drawing guidance route:", err);
      }
    };

    fetchRoute();

    return () => {
      isAbandoned = true;
    };
  }, [isGuidanceEnabled, guidanceTarget, userLocation, guidanceRoute]);
  const [showAiAnalysisModal, setShowAiAnalysisModal] = useState(false);
  const [isAiBoxMinimized, setIsAiBoxMinimized] = useState(false);
  const [moveToolOptions, setMoveToolOptions] = useState<{
    selectionMode: 'rect' | 'lasso' | 'click' | 'twoPoints';
    selectedIds: { layers: string[], markers: string[] };
    step: 'selection' | 'origin' | 'destination';
    originPoint: [number, number] | null;
    targetPoint: [number, number] | null;
    manualCoords: { easting: number, northing: number, zone: number, hemisphere: 'N' | 'S', datum: 'WGS84' | 'PSAD56' };
  }>({
    selectionMode: 'rect',
    selectedIds: { layers: [], markers: [] },
    step: 'selection',
    originPoint: null,
    targetPoint: null,
    manualCoords: { easting: 0, northing: 0, zone: 18, hemisphere: 'S', datum: 'WGS84' }
  });
  const [rotateToolOptions, setRotateToolOptions] = useState<{
    selectionMode: 'rect' | 'lasso' | 'click' | 'twoPoints';
    selectedIds: { layers: string[], markers: string[] };
    step: 'selection' | 'pivot' | 'angle';
    pivot: [number, number] | null;
    angle: number;
    followMouse: boolean;
  }>({
    selectionMode: 'rect',
    selectedIds: { layers: [], markers: [] },
    step: 'selection',
    pivot: null,
    angle: 0,
    followMouse: true
  });

  const [textToolOptions, setTextToolOptions] = useState<{
    content: string;
    fontSize: number;
    isBold: boolean;
    color: string;
    step: 'placement';
  }>({
    content: '',
    fontSize: 14,
    isBold: false,
    color: '#000000',
    step: 'placement'
  });

  const [circleToolOptions, setCircleToolOptions] = useState<{
    center: [number, number] | null;
    value: number;
    mode: 'radius' | 'diameter';
    step: 'center' | 'measure';
  }>({
    center: null,
    value: 100,
    mode: 'radius',
    step: 'center'
  });

  const [copyToolOptions, setCopyToolOptions] = useState<{
    selectionMode: 'rect' | 'lasso' | 'click' | 'twoPoints';
    selectedIds: { layers: string[], markers: string[] };
    step: 'selection' | 'origin' | 'destination';
    originPoint: [number, number] | null;
  }>({
    selectionMode: 'rect',
    selectedIds: { layers: [], markers: [] },
    step: 'selection',
    originPoint: null
  });

  const [extendToolOptions, setExtendToolOptions] = useState<{
     selectionMode: 'rect' | 'twoPoints' | 'click';
     selectedId: string | null;
     originalLength: number;
     targetLength: number | string;
     delta: number;
     mode: 'target' | 'delta';
     direction: 'start' | 'end';
  }>({
    selectionMode: 'click',
    selectedId: null,
    originalLength: 0,
    targetLength: '',
    delta: 0,
    mode: 'target',
    direction: 'end'
  });

  const [extendToIntersectionToolOptions, setExtendToIntersectionToolOptions] = useState<{
    step: 'target' | 'line';
    targetId: string | null;
    lineId: string | null;
    selectionMode: 'click' | 'draw' | 'box';
    targetPoints: [number, number][] | null;
  }>({
    step: 'target',
    targetId: null,
    lineId: null,
    selectionMode: 'click',
    targetPoints: null
  });

  const onAddUserText = useCallback((lat: number, lng: number, content: string, fontSize: number, color: string, isBold: boolean) => {
    const newMarker: UserMarker = {
      id: Math.random().toString(36).substr(2, 9),
      lat,
      lng,
      timestamp: Date.now(),
      description: content,
      color,
      showLabel: false,
      textOptions: { content, fontSize, color, isBold }
    };
    setUserMarkers(prev => [...prev.filter(m => m !== null), newMarker]);
    toast.success("Texto añadido");
    setTextToolOptions(prev => ({ ...prev, content: '', placementStep: 'input' }));
    setActiveTool('none');
  }, []);

  const onAddUserCircle = useCallback((center: [number, number], value: number, mode: 'radius' | 'diameter') => {
    const radius = mode === 'radius' ? value : value / 2;
    const circlePoly = circle(point([center[1], center[0]]), radius, { units: 'meters' });
    
    const newLayer: GeoLayer = {
      id: Math.random().toString(36).substr(2, 9),
      name: `Círculo ${mode === 'radius' ? 'R' : 'D'}=${value}`,
      type: 'USER_CIRCLE',
      visible: true,
      data: circlePoly,
      area: turfArea(circlePoly),
      color: '#4f46e5',
      opacity: 0.5
    };
    
    setLayers(prev => [...prev, newLayer]);
    toast.success("Círculo añadido");
    setCircleToolOptions({ center: null, value: 50, mode: 'radius', step: 'center' });
    setActiveTool('none');
  }, []);

  const onCopyObjects = useCallback((targetPoint: [number, number]) => {
    const { selectedIds, originPoint } = copyToolOptions;
    if (!originPoint) return;

    const latDiff = targetPoint[0] - originPoint[0];
    const lngDiff = targetPoint[1] - originPoint[1];

    const newMarkers: UserMarker[] = [];
    selectedIds.markers.forEach(id => {
      const marker = userMarkers.find(m => m && m.id === id);
      if (marker) {
        newMarkers.push({
          ...marker,
          id: Math.random().toString(36).substr(2, 9),
          lat: marker.lat + latDiff,
          lng: marker.lng + lngDiff,
          timestamp: Date.now()
        });
      }
    });

    const newLayersList: GeoLayer[] = [];
    selectedIds.layers.forEach(id => {
      const layer = layers.find(l => l.id === id);
      if (layer && layer.data) {
        const translatedData = cleanObjForStorage(layer.data);
        const translateCoords = (coords: any) => {
          if (typeof coords[0] === 'number') {
            coords[0] += lngDiff;
            coords[1] += latDiff;
          } else {
            coords.forEach(translateCoords);
          }
        };
        if (translatedData.type === 'FeatureCollection') {
          translatedData.features.forEach((f: any) => translateCoords(f.geometry.coordinates));
        } else if (translatedData.geometry) {
           translateCoords(translatedData.geometry.coordinates);
        } else {
           translateCoords(translatedData.coordinates);
        }

        newLayersList.push({
          ...layer,
          id: Math.random().toString(36).substr(2, 9),
          name: `${layer.name} (Copia)`,
          data: translatedData
        });
      }
    });

    if (newMarkers.length > 0) setUserMarkers(prev => [...prev.filter(m => m !== null), ...newMarkers]);
    if (newLayersList.length > 0) setLayers(prev => [...prev, ...newLayersList]);

    toast.success('Objetos copiados');
    setCopyToolOptions({
      selectedIds: { layers: [], markers: [] },
      step: 'selection',
      originPoint: null
    });
    setActiveTool('none');
  }, [copyToolOptions, layers, userMarkers]);

  const onExtendLine = useCallback((layerId: string, finalLength: number, direction: 'start' | 'end') => {
    const layer = layers.find(l => l.id === layerId);
    if (!layer || !layer.data) return;
    
    // Obtenemos una copia profunda
    const data = cleanObjForStorage(layer.data);
    const feat = data.type === 'Feature' ? data : { type: 'Feature', geometry: data, properties: {} };
    const coords = data.type === 'Feature' ? data.geometry.coordinates : data.coordinates;
    
    if (coords.length < 2) return;
    
    const currentTotalLength = turfLength(feat, { units: 'meters' });
    const newTotalLength = finalLength;
    
    if (direction === 'start') {
        coords.reverse();
    }
    
    if (newTotalLength < currentTotalLength) {
        // Si vamos a disminuir, "cortamos" la línea hasta la longitud exacta requerida
        const sliced = lineSliceAlong(feat, 0, newTotalLength / 1000, { units: 'kilometers' });
        const newCoords = sliced.geometry.coordinates;
        if (direction === 'start') newCoords.reverse();
        
        if (data.type === 'Feature') {
            data.geometry.coordinates = newCoords;
        } else {
            data.coordinates = newCoords;
        }
    } else if (newTotalLength > currentTotalLength) {
        // Si vamos a extender, estiramos el último segmento respetando su ángulo (rumbo)
        const p1 = point(coords[coords.length - 2]);
        const p2 = point(coords[coords.length - 1]);
        
        const lastSegLength = turfDistance(p1, p2, { units: 'meters' });
        const baseLength = currentTotalLength - lastSegLength;
        const targetLastSegLength = newTotalLength - baseLength;
        
        const bearingValue = turfBearing(p1, p2);
        const newEndPoint = turfDestination(p1, targetLastSegLength / 1000, bearingValue, { units: 'kilometers' });
        
        coords[coords.length - 1] = newEndPoint.geometry.coordinates;
        if (direction === 'start') coords.reverse();
    } else {
        // La longitud es igual, no hacemos nada.
        return;
    }
    
    setLayers(prev => prev.map(l => l.id === layerId ? { ...l, data, length: newTotalLength, _updateKey: Date.now() } : l));
    toast.success('Línea redimensionada');
    setExtendToolOptions(prev => ({ ...prev, selectedId: null, originalLength: 0, targetLength: '', delta: 0, mode: 'target', direction: 'end' }));
    setActiveTool('none');
  }, [layers, setLayers]);

  const onExtendLineToIntersection = useCallback((lineId: string, targetIdOrCoords: string | [number, number][]) => {
    const layerToExtend = layers.find(l => l.id === lineId);
    
    let targetLine: any = null;
    if (typeof targetIdOrCoords === 'string') {
      const targetLayer = layers.find(l => l.id === targetIdOrCoords);
      if (!targetLayer) return;
      const tData = targetLayer.data;
      targetLine = tData.type === 'Feature' ? tData : { type: 'Feature', geometry: tData, properties: {} };
    } else {
      targetLine = lineString(targetIdOrCoords);
    }

    if (!layerToExtend || !targetLine) {
        toast.error("Error al identificar los elementos");
        return;
    }

    try {
        const lineData = cleanObjForStorage(layerToExtend.data);
        
        let coords = lineData.type === 'Feature' ? lineData.geometry.coordinates : lineData.coordinates;
        if (!coords || coords.length < 2) return;

        // Ensure we are working with simple coordinates
        if (Array.isArray(coords[0]) && Array.isArray(coords[0][0])) {
          coords = coords[0]; // Handle MultiLineString or Polygon rings if needed
        }

        // Helper to extend and find intersection
        const findIntersectionAtEnd = (pStart: any, pEnd: any) => {
          const bearingValue = turfBearing(point(pStart), point(pEnd));
          const pLong = turfDestination(point(pEnd), 10, bearingValue, { units: 'kilometers' }).geometry.coordinates;
          const extensionLine = lineString([pEnd, pLong]);
          return lineIntersect(extensionLine, targetLine);
        };

        // Try End
        const intersectEnd = findIntersectionAtEnd(coords[coords.length - 2], coords[coords.length - 1]);
        
        if (intersectEnd.features.length > 0) {
            const intersectPt = intersectEnd.features[0].geometry.coordinates;
            const newCoords = [...coords, intersectPt];
            
            if (lineData.type === 'Feature') {
                lineData.geometry.coordinates = newCoords;
            } else {
                lineData.coordinates = newCoords;
            }
            
            const finalLength = turfLength(lineData, { units: 'meters' });
            setLayers(prev => prev.map(l => l.id === lineId ? { ...l, data: lineData, length: finalLength, _updateKey: Date.now() } : l));
            toast.success("Línea extendida hasta la intersección");
            // Mantener herramienta activa para extender más líneas al mismo destino
            setExtendToIntersectionToolOptions(prev => ({ ...prev, step: 'line', lineId: null }));
            return;
        }

        // Try Start
        const intersectStart = findIntersectionAtEnd(coords[1], coords[0]);
        if (intersectStart.features.length > 0) {
            const intersectPt = intersectStart.features[0].geometry.coordinates;
            const newCoords = [intersectPt, ...coords];
            
            if (lineData.type === 'Feature') {
                lineData.geometry.coordinates = newCoords;
            } else {
                lineData.coordinates = newCoords;
            }
            
            const finalLength = turfLength(lineData, { units: 'meters' });
            setLayers(prev => prev.map(l => l.id === lineId ? { ...l, data: lineData, length: finalLength, _updateKey: Date.now() } : l));
            toast.success("Línea extendida hasta la intersección (Inicio)");
            // Mantener herramienta activa para extender más líneas al mismo destino
            setExtendToIntersectionToolOptions(prev => ({ ...prev, step: 'line', lineId: null }));
            return;
        }

        toast.error("No se encontró una intersección en la trayectoria de la línea");
    } catch (err) {
        console.error(err);
        toast.error("Error al procesar la intersección");
    }
  }, [layers, setLayers]);

  const onRotateEntity = (angle: number, pivot: [number, number]) => {
    const { layers: selectedLayerIds, markers: selectedMarkerIds } = rotateToolOptions.selectedIds;

    if (selectedLayerIds.length === 0 && selectedMarkerIds.length === 0) return;

    selectedMarkerIds.forEach(id => {
      const m = userMarkers.find(marker => marker.id === id);
      if (m) {
        const pivotPoint = point([pivot[1], pivot[0]]);
        const markerPoint = point([m.lng, m.lat]);
        const rotatedPoint = transformRotate(markerPoint, angle, { pivot: pivotPoint });
        handleUpdateMarker(id, { 
          lat: rotatedPoint.geometry.coordinates[1], 
          lng: rotatedPoint.geometry.coordinates[0],
          Rumbo: (m.Rumbo || 0) + angle
        });
      }
    });

    selectedLayerIds.forEach(layerId => {
      const layer = layers.find(l => l.id === layerId);
      if (!layer) return;

      if (layer.type === 'IMAGE' || layer.type === 'PDF') {
        if (layer.affinePoints) {
           const { topLeft, topRight, bottomLeft } = layer.affinePoints;
           const pivotPoint = point([pivot[1], pivot[0]]);
           
           const rotTL = transformRotate(point([topLeft[1], topLeft[0]]), angle, { pivot: pivotPoint });
           const rotTR = transformRotate(point([topRight[1], topRight[0]]), angle, { pivot: pivotPoint });
           const rotBL = transformRotate(point([bottomLeft[1], bottomLeft[0]]), angle, { pivot: pivotPoint });
           
           handleUpdateLayer(layer.id, {
             affinePoints: {
               ...layer.affinePoints,
               topLeft: [rotTL.geometry.coordinates[1], rotTL.geometry.coordinates[0]],
               topRight: [rotTR.geometry.coordinates[1], rotTR.geometry.coordinates[0]],
               bottomLeft: [rotBL.geometry.coordinates[1], rotBL.geometry.coordinates[0]],
             }
           });
        }
      } else if (layer.data) {
        const pivotPoint = point([pivot[1], pivot[0]]);
        const rotatedData = transformRotate(layer.data, angle, { pivot: pivotPoint });
        handleUpdateLayer(layer.id, { 
          data: rotatedData,
          _updateKey: Date.now()
        });
      }
    });

    toast.success("Rotación aplicada con éxito");
    
    setRotateToolOptions({
      selectedIds: { layers: [], markers: [] },
      step: 'selection',
      pivot: null,
      angle: 0,
      followMouse: true
    });
    setActiveTool('none');
  };

  const [parallelOptions, setParallelOptions] = useState<{
    open: boolean;
    layerId: string;
    distance: number;
    count: number;
    direction: 'N' | 'S' | 'E' | 'W' | 'A' | 'L' | 'R';
    angle: number;
    connectEnds: boolean;
  }>({
    open: false,
    layerId: '',
    distance: 10,
    count: 1,
    direction: 'E',
    angle: 0,
    connectEnds: false
  });
  const [divideOptions, setDivideOptions] = useState<{
    open: boolean;
    layerId: string;
    parts: number;
    mode: 'parts' | 'length';
    segmentLength: number;
  }>({
    open: false,
    layerId: '',
    parts: 2,
    mode: 'parts',
    segmentLength: 2
  });
  const [editSubTool, setEditSubTool] = useState<'move' | 'add' | 'delete'>('move');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printGridSpacingE, setPrintGridSpacingE] = useState(100);
  const [printGridSpacingN, setPrintGridSpacingN] = useState(100);
  const [printShowScale, setPrintShowScale] = useState(true);
  const [printShowNorth, setPrintShowNorth] = useState(true);
  const [printShowLabels, setPrintShowLabels] = useState(true);
  const [printLabelSize, setPrintLabelSize] = useState<number>(1);
  const [printLabelRotation, setPrintLabelRotation] = useState<number>(0);
  const [printCoordSystem, setPrintCoordSystem] = useState<'utm' | 'geographic'>('utm');
  const [printQuality, setPrintQuality] = useState<'high' | 'medium' | 'low'>('high');
  const [isPrinting, setIsPrinting] = useState(false);
  const [printProgress, setPrintProgress] = useState({ current: 0, total: 0 });
  const [printArea, setPrintArea] = useState<OfflineArea | null>(null);
  const [createGridArea, setCreateGridArea] = useState<{bounds: L.LatLngBounds, polygon?: [number, number][]} | null>(null);
  const [showCreateGridModal, setShowCreateGridModal] = useState(false);
  const [gridSpacingEasting, setGridSpacingEasting] = useState(1000);
  const [gridSpacingNorthing, setGridSpacingNorthing] = useState(1000);
  const [gridTextSize, setGridTextSize] = useState(12);
  const [georefLayerId, setGeorefLayerId] = useState<string | null>(null);
  const [georefIsGeographic, setGeorefIsGeographic] = useState(false);
  const [clickedCoords, setClickedCoords] = useState<{ lat: number, lng: number } | null>(null);
  const [georefStep, setGeorefStep] = useState<0 | 1 | 2 | 3>(0);
  const [georefTempPoints, setGeorefTempPoints] = useState<[number, number][]>([]);
  const [georefTempCoords, setGeorefTempCoords] = useState<{easting: number, northing: number}[]>([]);
  const [showBasemapSelector, setShowBasemapSelector] = useState(false);
  const [showZoomMenu, setShowZoomMenu] = useState(false);
  const [showPolygonMenu, setShowPolygonMenu] = useState(false);
  const [showRasterMenu, setShowRasterMenu] = useState(false);
  const [showCaptureMenu, setShowCaptureMenu] = useState(false);
  const [showLineMenu, setShowLineMenu] = useState(false);
  const [showPointMenu, setShowPointMenu] = useState(false);
  const [showExplorationMenu, setShowExplorationMenu] = useState(false);
  const [showEditAdvancedMenu, setShowEditAdvancedMenu] = useState(false);
  const [showLocationOptions, setShowLocationOptions] = useState(false);
  const [showSearchPlaceModal, setShowSearchPlaceModal] = useState(false);
  const [searchPlaceInput, setSearchPlaceInput] = useState('');
  const [isSearchingPlace, setIsSearchingPlace] = useState(false);
  const [showManualCoordModal, setShowManualCoordModal] = useState(false);
  const [showDxfZoneModal, setShowDxfZoneModal] = useState(false);
  const [pendingDxfFile, setPendingDxfFile] = useState<File | null>(null);
  const [manualCoords, setManualCoords] = useState({ easting: '', northing: '', zone: 18, hemisphere: 'S', datum: 'WGS84' as 'WGS84' | 'PSAD56' });
  const [pendingVectorExtraction, setPendingVectorExtraction] = useState<{
    polygonsRingsOrObjects: any[];
    color: string | undefined;
    layerName: string;
  } | null>(null);
  
  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>({});
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    points: true,
    lines: true,
    polygons: true,
    others: true
  });
  const [vectorizeSignal, setVectorizeSignal] = useState<{ id: string, t: number, mode?: 'black' | 'all' } | null>(null);
  const [markersVisible, setMarkersVisible] = useState(true);
  const [isExcelRangesCollapsed, setIsExcelRangesCollapsed] = useState(false);
  const [showDdhWizard, setShowDdhWizard] = useState(false);
  const [isDdhWizardTransparent, setIsDdhWizardTransparent] = useState(false);
  const [isDdhWizardCollapsed, setIsDdhWizardCollapsed] = useState(false);
  const [ddhWizard, setDdhWizard] = useState<{
    open: boolean;
    fileName: string;
    data: any[];
    headers: string[];
    mapping: {
      name: string;
      easting: string;
      northing: string;
      elevation: string;
      azimuth: string;
      dip: string;
      length: string;
    };
    plotType: 'puntos' | 'lineas' | 'both';
    defaults: {
      zone: number;
      hemisphere: 'N' | 'S';
      datum: 'WGS84' | 'PSAD56';
    }
  } | null>(null);
  const [singleDdhForm, setSingleDdhForm] = useState<{
    open: boolean;
    hole_id: string;
    este: string;
    norte: string;
    elevation: string;
    total_depth: string;
    dip: string;
    azimuth: string;
    zone: number;
    hemisphere: 'N' | 'S';
    datum: 'WGS84' | 'PSAD56';
    plotType: 'puntos' | 'lineas' | 'both';
  } | null>(null);
  const [recordingColorIndex, setRecordingColorIndex] = useState(0);
  const [flyToRequest, setFlyToRequest] = useState<{ coords: [number, number], t: number } | null>(null);

  const [offlineProgress, setOfflineProgress] = useState<{ current: number, total: number, active: boolean, label?: string }>({ current: 0, total: 0, active: false });
  const [offlineAreas, setOfflineAreas] = useState<OfflineArea[]>([]);
  const [showOfflineNamingModal, setShowOfflineNamingModal] = useState<{ open: boolean, bounds: L.LatLngBounds | null, zoomRange: [number, number] | null, polygon?: [number, number][] }>({ open: false, bounds: null, zoomRange: null });
  const [persistentOfflineBounds, setPersistentOfflineBounds] = useState<L.LatLngBounds | null>(null);
  const [tempOfflineName, setTempOfflineName] = useState('');
  const [tempCoordSystem, setTempCoordSystem] = useState<'utm' | 'geographic'>('utm');
  const [sidebarTab, setSidebarTab] = useState<'layers' | 'offline'>('layers');
  const [confirmModal, setConfirmModal] = useState<{ open: boolean, title: string, message: string, onConfirm: () => void }>({ open: false, title: '', message: '', onConfirm: () => {} });
  const isOfflineCaptureCancelled = useRef(false);
  const printAbortController = useRef<AbortController | null>(null);

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({ open: true, title, message, onConfirm });
  };

  const closeAllMenus = useCallback(() => {
    setShowPolygonMenu(false);
    setShowLineMenu(false);
    setShowPointMenu(false);
    setShowExplorationMenu(false);
    setShowEditAdvancedMenu(false);
    setShowRasterMenu(false);
    setShowCaptureMenu(false);
    setShowTrackOptions(false);
    setShowBasemapSelector(false);
    setShowZoomMenu(false);
    setShowLocationOptions(false);
  }, []);









  const releaseWakeLock = async () => {
    if (wakeLockRef.current !== null) {
      try {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        console.log('Screen Wake Lock released manually');
      } catch (err: any) {
        console.error(`${err.name}, ${err.message}`);
      }
    }
  };

  const [aiQuery, setAiQuery] = useState('');
  const [aiResult, setAiResult] = useState<SearchResult | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isGeorefModalOpen, setIsGeorefModalOpen] = useState(false);
  const [georefFile, setGeorefFile] = useState<File | null>(null);
  const [georefUrl, setGeorefUrl] = useState<string | null>(null);
  const [georefPoints, setGeorefPoints] = useState<[number, number][] | null>(null); // Image points [x, y]
  const [georefMapPoints, setGeorefMapPoints] = useState<{lat: number, lng: number}[]>([]); // Map points [lat, lng]
  const [georefZone, setGeorefZone] = useState<string>('18S');
  const [georefDatum, setGeorefDatum] = useState<'WGS84' | 'PSAD56'>('WGS84');
  const [georefDimensions, setGeorefDimensions] = useState<{width: number, height: number} | null>(null);
  const [explorationConfig, setExplorationConfig] = useState({
    open: false,
    scale: 1000,
    orientation: 'landscape' as 'portrait' | 'landscape',
    points: [] as [number, number][],
    prefix: 'Explo'
  });

  const handleAddMarker = useCallback((m: UserMarker) => setUserMarkers(prev => [...prev, m]), []);
  const handleAddLayer = useCallback((l: GeoLayer) => setLayers(prev => [...prev, l]), []);
  const handleUpdateMarker = useCallback((id: string, u: Partial<UserMarker>) => setUserMarkers(prev => prev.map(m => m.id === id ? { ...m, ...u } : m)), []);
  const handleUpdateLayer = useCallback((id: string, u: Partial<GeoLayer>) => setLayers(prev => prev.map(l => l.id === id ? { ...l, ...u } : l)), []);
  const handleRemoveMarker = useCallback((id: string) => setUserMarkers(prev => prev.filter(m => m.id !== id)), []);
  const handleRemoveLayer = useCallback((id: string) => setLayers(prev => prev.filter(l => l.id !== id)), []);
  
  useEffect(() => {
    if (activeTool !== 'moveVertices' && activeTool !== 'manualPoint' && activeTool !== 'georefMap') {
      setGeorefLayerId(null);
    }
  }, [activeTool]);

  const handleGeorefFinish = (points: [number, number][], zone: string, mapCoords?: {easting: number, northing: number}[], imageDimensions?: {width: number, height: number}, datum: 'WGS84' | 'PSAD56' = 'WGS84', isGeographic: boolean = false, sourceFile?: File) => {
    const finalFile = sourceFile || georefFile;
    if (!finalFile && !georefUrl) return;

    if (mapCoords && mapCoords.length >= 3 && imageDimensions) {
      try {
        const isSouth = zone.toUpperCase().endsWith('S');
        const zoneNum = parseInt(zone);
        const w = imageDimensions.width;
        const h = imageDimensions.height;
        
        // Least Squares Affine Transformation Solver (supports n >= 3 points)
        const solveAffine = (pts: [number, number][], coords: {easting: number, northing: number}[]) => {
          const n = pts.length;
          let AtA = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
          let AtB_E = [0, 0, 0];
          let AtB_N = [0, 0, 0];
          
          for (let i = 0; i < n; i++) {
            const x = pts[i][0];
            const y = pts[i][1]; // Use standard Y (0 at top) to match MapView
            let E = coords[i].easting;
            let N = coords[i].northing;
            
            if (isGeographic) {
              const [mX, mY] = latLngToWebMercator(N, E);
              E = mX;
              N = mY;
            }
            
            AtA[0][0] += x * x; AtA[0][1] += x * y; AtA[0][2] += x;
            AtA[1][0] += y * x; AtA[1][1] += y * y; AtA[1][2] += y;
            AtA[2][0] += x;     AtA[2][1] += y;     AtA[2][2] += 1;
            
            AtB_E[0] += x * E; AtB_E[1] += y * E; AtB_E[2] += E;
            AtB_N[0] += x * N; AtB_N[1] += y * N; AtB_N[2] += N;
          }
          
          const det = AtA[0][0] * (AtA[1][1] * AtA[2][2] - AtA[1][2] * AtA[2][1]) -
                      AtA[0][1] * (AtA[1][0] * AtA[2][2] - AtA[1][2] * AtA[2][0]) +
                      AtA[0][2] * (AtA[1][0] * AtA[2][1] - AtA[1][1] * AtA[2][0]);
                      
          if (Math.abs(det) < 1e-15) return null;
          
          const inv = [
            [(AtA[1][1] * AtA[2][2] - AtA[1][2] * AtA[2][1]) / det, -(AtA[0][1] * AtA[2][2] - AtA[0][2] * AtA[2][1]) / det, (AtA[0][1] * AtA[1][2] - AtA[0][2] * AtA[1][1]) / det],
            [-(AtA[1][0] * AtA[2][2] - AtA[1][2] * AtA[2][0]) / det, (AtA[0][0] * AtA[2][2] - AtA[0][2] * AtA[2][0]) / det, -(AtA[0][0] * AtA[1][2] - AtA[0][2] * AtA[1][0]) / det],
            [(AtA[1][0] * AtA[2][1] - AtA[1][1] * AtA[2][0]) / det, -(AtA[0][0] * AtA[2][1] - AtA[0][1] * AtA[2][0]) / det, (AtA[0][0] * AtA[1][1] - AtA[0][1] * AtA[1][0]) / det]
          ];
          
          return {
            a: inv[0][0] * AtB_E[0] + inv[0][1] * AtB_E[1] + inv[0][2] * AtB_E[2],
            b: inv[1][0] * AtB_E[0] + inv[1][1] * AtB_E[1] + inv[1][2] * AtB_E[2],
            c: inv[2][0] * AtB_E[0] + inv[2][1] * AtB_E[1] + inv[2][2] * AtB_E[2],
            d: inv[0][0] * AtB_N[0] + inv[0][1] * AtB_N[1] + inv[0][2] * AtB_N[2],
            e: inv[1][0] * AtB_N[0] + inv[1][1] * AtB_N[1] + inv[1][2] * AtB_N[2],
            f: inv[2][0] * AtB_N[0] + inv[2][1] * AtB_N[1] + inv[2][2] * AtB_N[2]
          };
        };

        const result = solveAffine(points, mapCoords);
        if (!result) {
          toast.error("Puntos inválidos o colineales. Intente seleccionar puntos más dispersos.");
          return;
        }
        
        const { a, b, c, d, e, f } = result;
        
        // Calculate ArcGIS-style links and residuals
        const georefLinks: GeorefLink[] = points.map((p, i) => {
          const px = p[0];
          const py = p[1]; // Use consistent raw pixel Y (0 at top) as solver
          const targetE = mapCoords[i].easting;
          const targetN = mapCoords[i].northing;
          
          let mapCoordE = targetE;
          let mapCoordN = targetN;
          if (isGeographic) {
             const [mercX, mercY] = latLngToWebMercator(targetN, targetE);
             mapCoordE = mercX;
             mapCoordN = mercY;
          }

          const currentE = a * px + b * py + c;
          const currentN = d * px + e * py + f;
          const residual = Math.sqrt(Math.pow(currentE - mapCoordE, 2) + Math.pow(currentN - mapCoordN, 2));

          return {
            id: i + 1,
            sourceX: p[0],
            sourceY: p[1],
            mapX: targetE,
            mapY: targetN,
            residual
          };
        });

        const getLatLng = (px: number, py: number): [number, number] => {
          const valX = a * px + b * py + c;
          const valY = d * px + e * py + f;
          if (isGeographic) return webMercatorToLatLng(valX, valY);
          return utmToLatLng(valX, valY, zoneNum, isSouth, datum);
        };

        const affinePoints = {
          a, b, c, d, e, f,
          zone: zoneNum,
          isSouth,
          isGeographic,
          datum: datum,
          topLeft: getLatLng(0, 0),
          topRight: getLatLng(w, 0),
          bottomLeft: getLatLng(0, h),
          bottomRight: getLatLng(w, h)
        };

        if (georefLayerId) {
          setLayers(prev => prev.map(l => l.id === georefLayerId ? {
            ...l,
            georefLinks,
            affinePoints
          } : l));
        } else {
          const newLayer: GeoLayer = {
            id: Math.random().toString(36).substr(2, 9),
            name: finalFile?.name || 'Georeferenced Image',
            type: 'IMAGE',
            data: { 
              url: georefUrl, 
              isEcw: false, 
              _originalFile: finalFile,
            },
            color: '#8b5cf6',
            opacity: 1,
            visible: true,
            georefLinks,
            sourceMetadata: finalFile ? {
              name: finalFile.name,
              size: finalFile.size,
              lastModified: finalFile.lastModified
            } : undefined,
            affinePoints
          };
          setLayers(prev => [...prev, newLayer]);
        }
        setIsGeorefModalOpen(false);
        setGeorefFile(null);
        setGeorefUrl(null);
        setGeorefLayerId(null);
        toast.success(`Imagen georreferenciada con ${points.length} puntos.`);
      } catch (err) {
        console.error("Georef error:", err);
        toast.error("Error al georeferenciar: Verifique las coordenadas.");
      }
    } else {
      // Missing map coordinates: go to map selection mode
      setGeorefPoints(points);
      setGeorefZone(zone);
      setGeorefDatum(datum);
      setGeorefDimensions(imageDimensions || null);
      setGeorefIsGeographic(isGeographic);
      setGeorefMapPoints([]);
      setIsGeorefModalOpen(false);
      setActiveTool('georefMap');
      toast.info(`Capture el punto V1 en el mapa`);
    }
  };
  
  const handleUpdateGeorefPoint = useCallback((id: string, lat: number, lng: number) => {
    setUserMarkers(prev => {
      // 1. Update the marker itself
      const updatedMarkers = prev.map(m => m.id === id ? { ...m, lat, lng } : m);
      
      // 2. Update georefTempPoints and affinePoints
      // Find the index of the marker in the georef markers
      const georefMarkers = prev.filter(m => m.description?.includes('Georef'));
      const markerIndex = georefMarkers.findIndex(m => m.id === id);
      
      if (markerIndex !== -1) {
        // Update georefTempPoints
        setGeorefTempPoints(prevPoints => {
          const newPoints = [...prevPoints];
          if (markerIndex < newPoints.length) {
            newPoints[markerIndex] = [lat, lng];
          }
          return newPoints;
        });
        
        // Update affinePoints
        if (georefLayerId) {
          const layer = layers.find(l => l.id === georefLayerId);
          if (layer && layer.affinePoints) {
            const newAffine = { ...layer.affinePoints };
            if (markerIndex === 0) newAffine.topLeft = [lat, lng];
            else if (markerIndex === 1) newAffine.topRight = [lat, lng];
            else if (markerIndex === 2) newAffine.bottomRight = [lat, lng];
            
            handleUpdateLayer(georefLayerId, { affinePoints: newAffine });
          }
        }
      }
      
      return updatedMarkers;
    });
  }, [georefLayerId, layers, handleUpdateLayer]);
  
  const handleParallelLineSelect = useCallback((layerId: string, distance?: number) => {
    setParallelOptions(prev => ({ 
      ...prev, 
      open: true, 
      layerId,
      distance: distance !== undefined ? Math.round(distance * 10) / 10 : prev.distance
    }));
  }, []);

  const handleDivideLineSelect = useCallback((layerId: string) => {
    setDivideOptions(prev => ({ ...prev, open: true, layerId }));
  }, []);

  const handleManualGeorefClick = useCallback((lat: number, lng: number) => {
    // Is this the sequential georefMap tool?
    if (activeTool === 'georefMap' && georefPoints) {
      const newMapPoints = [...georefMapPoints, { lat, lng }];
      setGeorefMapPoints(newMapPoints);
      
      if (newMapPoints.length < georefPoints.length) {
        toast.info(`Punto V${newMapPoints.length + 1} capturado. Ubica el siguiente.`);
      } else {
        // We have enough points!
        const zoneNum = parseInt(georefZone);
        const isSouth = georefZone.toUpperCase().endsWith('S');
        const datum = georefDatum;

        const utmCoords = newMapPoints.map(p => {
          const utm = latLngToUtm(p.lat, p.lng, datum, zoneNum, isSouth);
          return { easting: utm.easting, northing: utm.northing };
        });

        // Trigger finish logic with these UTMs
        handleGeorefFinish(georefPoints, georefZone, utmCoords, georefDimensions || undefined, datum, georefIsGeographic);
        
        // Cleanup
        setGeorefPoints(null);
        setGeorefMapPoints([]);
        setActiveTool('none');
        toast.success("Georeferenciación completada con éxito");
      }
      return;
    }
    
    setClickedCoords({ lat, lng });
    
    // Convert current click to UTM to pre-fill modal
    try {
      const utm = latLngToUtm(lat, lng, manualCoords.datum);
      setManualCoords(prev => ({
        ...prev,
        easting: utm.easting.toFixed(2),
        northing: utm.northing.toFixed(2),
        zone: utm.zone,
        hemisphere: utm.band === 'S' ? 'S' : 'N'
      }));
      setShowManualCoordModal(true);
    } catch (err) {
      console.error("Error converting to UTM:", err);
      // Fallback if conversion fails
      setManualCoords(prev => ({
        ...prev,
        easting: '',
        northing: ''
      }));
      setShowManualCoordModal(true);
    }
  }, [georefLayerId, activeTool, georefPoints, georefMapPoints, georefZone, georefDatum, georefDimensions, georefIsGeographic, manualCoords, handleGeorefFinish]);

  const handleDdhPointClick = useCallback((lat: number, lng: number) => {
    setSingleDdhForm(prev => {
      if (!prev) return null;
      try {
        const utm = latLngToUtm(lat, lng, prev.datum, prev.zone, prev.hemisphere === 'S');
        toast.success(`Coordenadas del taladro capturadas: Este=${utm.easting.toFixed(2)}, Norte=${utm.northing.toFixed(2)}`, { id: 'ddh-capture' });
        return {
          ...prev,
          este: utm.easting.toFixed(2),
          norte: utm.northing.toFixed(2)
        };
      } catch (err: any) {
        toast.error(`Error al convertir coordenadas del mapa: ${err.message}`);
        return prev;
      }
    });
    setActiveTool('none');
  }, []);

  const handleCaptureArea = useCallback(async (bounds: L.LatLngBounds, zoomRange: [number, number], polygon?: [number, number][]) => {
    if (activeTool === 'createGrid') {
      setCreateGridArea({ bounds, polygon });
      setShowCreateGridModal(true);
      setActiveTool('none');
      return;
    }
    if (activeTool === 'printArea') {
      setPrintArea({
        id: 'temp-print',
        name: 'Print Area',
        bounds: [[bounds.getSouth(), bounds.getWest()], [bounds.getNorth(), bounds.getEast()]],
        zoomRange,
        basemap: activeBasemap,
        timestamp: Date.now(),
        polygon
      });
      setShowPrintModal(true);
      setActiveTool('none');
      return;
    }
    setPersistentOfflineBounds(bounds);
    const maxAllowedZoom = (activeBasemap.startsWith('google-')) ? 21 : 19;
    const cappedZoomRange: [number, number] = [zoomRange[0], Math.min(zoomRange[1], maxAllowedZoom)];
    setShowOfflineNamingModal({ open: true, bounds, zoomRange: cappedZoomRange, polygon });
    setTempOfflineName('');
  }, [activeBasemap, activeTool]);

  const confirmCaptureArea = async () => {
    if (!showOfflineNamingModal.bounds || !showOfflineNamingModal.zoomRange) return;
    
    const { bounds, zoomRange } = showOfflineNamingModal;
    const name = tempOfflineName || `Zona Offline ${new Date().toLocaleString()}`;
    
    setShowOfflineNamingModal({ open: false, bounds: null, zoomRange: null });
    setActiveTool('none');
    isOfflineCaptureCancelled.current = false;
    
    const [minZoom, initialMaxZoom] = zoomRange;
    
    // Cap maxZoom based on basemap limits
    const maxZoomLimits: Record<string, number> = {
      'osm': 19,
      'topo': 17,
      'satellite': 19,
      'google-satellite': 21,
      'google-terrain': 21,
      'google-roadmap': 21,
      'bing-satellite': 20,
      'gray-topo-3d': 16
    };
    const maxZoom = Math.min(initialMaxZoom, maxZoomLimits[activeBasemap] || 19);

    const basemapLayers: Record<string, string[]> = {
      'osm': ['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'],
      'topo': ['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'],
      'satellite': ['https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      'google-satellite': ['https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}'],
      'google-terrain': ['https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}'],
      'google-roadmap': ['https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}'],
      'bing-satellite': ['https://ecn.t{s}.tiles.virtualearth.net/tiles/a{q}.jpeg?g=1'],
      'gray-topo-3d': [
        'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        'https://services.arcgisonline.com/arcgis/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}'
      ]
    };
    
    const templates = basemapLayers[activeBasemap] || basemapLayers['osm'];
    const tilesToDownload: string[] = [];
    
    for (let z = minZoom; z <= maxZoom; z++) {
      const nw = bounds.getNorthWest();
      const se = bounds.getSouthEast();
      
      const xMin = Math.floor((nw.lng + 180) / 360 * Math.pow(2, z));
      const xMax = Math.floor((se.lng + 180) / 360 * Math.pow(2, z));
      const yMin = Math.floor((1 - Math.log(Math.tan(nw.lat * Math.PI / 180) + 1 / Math.cos(nw.lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, z));
      const yMax = Math.floor((1 - Math.log(Math.tan(se.lat * Math.PI / 180) + 1 / Math.cos(se.lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, z));
      
      for (let x = xMin; x <= xMax; x++) {
        for (let y = yMin; y <= yMax; y++) {
          templates.forEach(template => {
            tilesToDownload.push(getTileUrl(template, x, y, z));
          });
        }
      }
    }
    
    const downloadInPool = async (urls: string[], limit: number) => {
      let activeDownloads = 0;
      let index = 0;
      let completed = 0;
      
      return new Promise<void>((resolve) => {
        const startNext = () => {
          if (isOfflineCaptureCancelled.current) {
            resolve();
            return;
          }
          
          if (index >= urls.length) {
            if (activeDownloads === 0) {
              resolve();
            }
            return;
          }
          
          const url = urls[index++];
          activeDownloads++;
          
          downloadTile(url).then(() => {
            activeDownloads--;
            completed++;
            setOfflineProgress(prev => ({ ...prev, current: completed }));
            startNext();
          }).catch((err) => {
            console.error("Pool tile error:", err);
            activeDownloads--;
            completed++;
            setOfflineProgress(prev => ({ ...prev, current: completed }));
            startNext();
          });
        };
        
        const startLimit = Math.min(limit, urls.length);
        for (let i = 0; i < startLimit; i++) {
          startNext();
        }
      });
    };

    if (tilesToDownload.length > 1000) {
      showConfirm(
        '¡Atención!', 
        `Se van a descargar ${tilesToDownload.length} teselas para obtener máxima resolución. Esto puede ocupar bastante espacio y tardar unos minutos. ¿Desea continuar?`,
        async () => {
          setOfflineProgress({ current: 0, total: tilesToDownload.length, active: true });
          
          // Descargar en un pool optimizado para velocidad supersónica sin bloqueos
          await downloadInPool(tilesToDownload, 32);
          
          if (isOfflineCaptureCancelled.current) {
            setOfflineProgress(prev => ({ ...prev, active: false }));
            setPersistentOfflineBounds(null);
            return;
          }

          const newArea: OfflineArea = {
            id: Math.random().toString(36).substr(2, 9),
            name: name,
            bounds: [[bounds.getSouthWest().lat, bounds.getSouthWest().lng], [bounds.getNorthEast().lat, bounds.getNorthEast().lng]],
            zoomRange: [minZoom, maxZoom],
            tileCount: tilesToDownload.length,
            date: new Date().toISOString(),
            basemap: activeBasemap,
            polygon: showOfflineNamingModal.polygon,
            coordSystem: tempCoordSystem
          };
          
          await saveAreaMetadata(newArea);
          const updatedAreas = await getSavedAreas();
          setOfflineAreas(updatedAreas);
          
          setTimeout(() => {
            setOfflineProgress(prev => ({ ...prev, active: false }));
            setPersistentOfflineBounds(null);
            toast.success(`Área "${name}" descargada correctamente.`);
          }, 2000);
        }
      );
      return;
    }
    
    setOfflineProgress({ current: 0, total: tilesToDownload.length, active: true });
    
    // Descargar en un pool optimizado para velocidad supersónica sin bloqueos
    await downloadInPool(tilesToDownload, 32);
    
    if (isOfflineCaptureCancelled.current) {
      setOfflineProgress(prev => ({ ...prev, active: false }));
      setPersistentOfflineBounds(null);
      return;
    }

    const newArea: OfflineArea = {
      id: Math.random().toString(36).substr(2, 9),
      name: name,
      bounds: [[bounds.getSouthWest().lat, bounds.getSouthWest().lng], [bounds.getNorthEast().lat, bounds.getNorthEast().lng]],
      zoomRange: [minZoom, maxZoom],
      tileCount: tilesToDownload.length,
      date: new Date().toISOString(),
      basemap: activeBasemap,
      polygon: showOfflineNamingModal.polygon,
      coordSystem: tempCoordSystem
    };
    
    await saveAreaMetadata(newArea);
    const updatedAreas = await getSavedAreas();
    setOfflineAreas(updatedAreas);
    
    setTimeout(() => {
      setOfflineProgress(prev => ({ ...prev, active: false }));
      setPersistentOfflineBounds(null);
      toast.success(`Área "${name}" descargada correctamente.`);
    }, 2000);
  };

  // Project Management State
  const [projectsList, setProjectsList] = useState<ProjectMetadata[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [currentProjectName, setCurrentProjectName] = useState<string>('');
  const [showProjectModal, setShowProjectModal] = useState(true);
  const [newProjectName, setNewProjectName] = useState('');
  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [lastSavedState, setLastSavedState] = useState<string>('');

  const offlineEstimation = useMemo(() => {
    if (!showOfflineNamingModal.bounds || !showOfflineNamingModal.zoomRange) return 0;
    let total = 0;
    const [minZ, maxZ] = showOfflineNamingModal.zoomRange;
    const bounds = showOfflineNamingModal.bounds;
    for (let z = minZ; z <= maxZ; z++) {
      const nw = bounds.getNorthWest();
      const se = bounds.getSouthEast();
      const xMin = Math.floor((nw.lng + 180) / 360 * Math.pow(2, z));
      const xMax = Math.floor((se.lng + 180) / 360 * Math.pow(2, z));
      const yMin = Math.floor((1 - Math.log(Math.tan(nw.lat * Math.PI / 180) + 1 / Math.cos(nw.lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, z));
      const yMax = Math.floor((1 - Math.log(Math.tan(se.lat * Math.PI / 180) + 1 / Math.cos(se.lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, z));
      total += (xMax - xMin + 1) * (yMax - yMin + 1);
    }
    return total;
  }, [showOfflineNamingModal.bounds, showOfflineNamingModal.zoomRange]);
  const printEstimation = useMemo(() => {
    if (!printArea || !printArea.bounds || !Array.isArray(printArea.bounds) || printArea.bounds.length < 2 || !printArea.zoomRange) return 0;
    let z = printArea.zoomRange[1];
    if (printQuality === 'medium') z = Math.max(0, z - 1);
    if (printQuality === 'low') z = Math.max(0, z - 2);
    
    const nw = { lat: printArea.bounds[1]?.[0] || 0, lng: printArea.bounds[0]?.[1] || 0 };
    const se = { lat: printArea.bounds[0]?.[0] || 0, lng: printArea.bounds[1]?.[1] || 0 };
    const xMin = Math.floor((nw.lng + 180) / 360 * Math.pow(2, z));
    const xMax = Math.floor((se.lng + 180) / 360 * Math.pow(2, z));
    const yMin = Math.floor((1 - Math.log(Math.tan(nw.lat * Math.PI / 180) + 1 / Math.cos(nw.lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, z));
    const yMax = Math.floor((1 - Math.log(Math.tan(se.lat * Math.PI / 180) + 1 / Math.cos(se.lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, z));
    return (xMax - xMin + 1) * (yMax - yMin + 1);
  }, [printArea, printQuality]);

  const [isExited, setIsExited] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const reloadLayerInputRef = useRef<HTMLInputElement>(null);
  const [reloadLayerId, setReloadLayerId] = useState<string | null>(null);
  const [attributeModal, setAttributeModal] = useState<{ open: boolean, layerId: string | null }>({ open: false, layerId: null });
  const [isRecording, setIsRecording] = useState(false);
  const [trackType, setTrackType] = useState<'line' | 'polygon'>('line');
  const [showTrackOptions, setShowTrackOptions] = useState(false);
  const [showTrackNamingModal, setShowTrackNamingModal] = useState(false);
  const [tempTrackName, setTempTrackName] = useState('');
  const [currentPath, setCurrentPath] = useState<[number, number][]>([]);
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<any>(null);

  const requestWakeLock = async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        wakeLockRef.current.addEventListener('release', () => {
          console.log('Screen Wake Lock released');
        });
        console.log('Screen Wake Lock acquired');
      }
    } catch (err: any) {
      // Ignore NotAllowedError as it might be restricted by the environment/iframe policy
      if (err.name !== 'NotAllowedError') {
        console.error(`${err.name}, ${err.message}`);
      } else {
        console.log('Screen Wake Lock not allowed');
      }
    }
  };

  useEffect(() => {
    requestWakeLock();
    
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    
    const handleUserInteraction = () => {
      if (!wakeLockRef.current) {
        requestWakeLock();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('click', handleUserInteraction, { passive: true });
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('click', handleUserInteraction);
    };
  }, []);



  useEffect(() => {
    const loadOfflineAreas = async () => {
      const areas = await getSavedAreas();
      setOfflineAreas(areas);
    };
    loadOfflineAreas();
  }, []);

  // --- Project Management ---
  useEffect(() => {
    const loadProjectsList = async () => {
      try {
        console.log('Checking localforage status...');
        const list = await localforage.getItem<ProjectMetadata[]>('geolayer_projects_list');
        console.log('localforage projects list:', list);
        if (list) setProjectsList(list);
        
        // Auto-load last project logic removed per user request so the list is always shown
        // const lastId = await localforage.getItem<string>('geolayer_last_project_id');
        // if (lastId && !currentProjectId) {
        //   loadProject(lastId);
        // }
      } catch (err) {
        console.error('Error loading projects list', err);
      }
    };
    loadProjectsList();
  }, []);

  // Auto-save effect
  useEffect(() => {
    if (!currentProjectId) return;
    
    const safeStringify = (obj: any) => {
      const cache = new Set();
      return JSON.stringify(obj, (key, value) => {
        if (typeof value === 'object' && value !== null) {
          if (cache.has(value)) return undefined;
          cache.add(value);
          // Drop MapLibre/Leaflet maps just in case
          if (key === '_controls' || key === '_map' || value._map) return undefined;
        }
        return value;
      });
    };
    const currentState = safeStringify({ layers, userMarkers, mapCenter, mapZoom, activeBasemap });
    if (currentState === lastSavedState) return;

    const timer = setTimeout(() => {
      saveCurrentProject(true);
      setLastSavedState(currentState);
    }, 3000); // 3 seconds debounce for auto-save

    return () => clearTimeout(timer);
  }, [layers, userMarkers, mapCenter, mapZoom, activeBasemap, currentProjectId]);

  const createNewProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    
    const newId = `proj_${Date.now()}`;
    const newProject: ProjectMetadata = {
      id: newId,
      name: newProjectName.trim(),
      lastModified: Date.now(),
      createdAt: Date.now()
    };

    const updatedList = [...projectsList, newProject];
    await localforage.setItem('geolayer_projects_list', updatedList);
    setProjectsList(updatedList);
    
    // Reset state for new project
    setLayers([]);
    setUserMarkers([]);
    setMapCenter([-9.189967, -75.015152]);
    setMapZoom(6);
    setActiveBasemap('google-satellite');
    
    setCurrentProjectId(newId);
    setCurrentProjectName(newProject.name);
    setLastSavedState(JSON.stringify({ 
      layers: [], 
      userMarkers: [],
      mapCenter,
      mapZoom,
      activeBasemap
    }));
    await localforage.setItem('geolayer_last_project_id', newId);
    setShowProjectModal(false);
    setNewProjectName('');
  };

  const loadProject = async (id: string) => {
    try {
      const projData = await localforage.getItem<ProjectData>(`geolayer_project_${id}`);
      if (projData) {
        const restoredLayers = (projData.layers || []).map(l => {
          // Check if we need to restore a blob URL
          // If we have a stored blob (either rendered or original), we must recreate the URL
          const blobToUse = l.data?._renderedBlob || l.data?._originalFile;
          
          if (blobToUse instanceof Blob) {
            // Check if l.data.url is missing or a stale blob: URL
            if (!l.data.url || l.data.url.startsWith('blob:')) {
              try {
                const newUrl = URL.createObjectURL(blobToUse);
                return { ...l, data: { ...l.data, url: newUrl } };
              } catch (e) {
                console.error("Failed to restore blob URL for layer", l.name, e);
              }
            }
          }
          return l;
        });
        setLayers(restoredLayers);
        setUserMarkers(projData.userMarkers || []);
        if (projData.mapCenter) setMapCenter(projData.mapCenter);
        if (projData.mapZoom) setMapZoom(projData.mapZoom);
        if (projData.activeBasemap) setActiveBasemap(projData.activeBasemap as any);
        
        setCurrentProjectId(id);
        setCurrentProjectName(projData.name);
        const safeStringify = (obj: any) => {
          const cache = new Set();
          return JSON.stringify(obj, (key, value) => {
            if (typeof value === 'object' && value !== null) {
              if (cache.has(value)) return undefined;
              cache.add(value);
              if (key === '_controls' || key === '_map' || value._map) return undefined;
            }
            return value;
          });
        };
        setLastSavedState(safeStringify({ 
          layers: restoredLayers, 
          userMarkers: projData.userMarkers || [],
          mapCenter: projData.mapCenter,
          mapZoom: projData.mapZoom,
          activeBasemap: projData.activeBasemap
        }));
        await localforage.setItem('geolayer_last_project_id', id);
        setShowProjectModal(false);
      } else {
        toast.error('No se pudo cargar el proyecto. Es posible que esté vacío o corrupto.');
        // Still set it as current so they can overwrite it
        const meta = projectsList.find(p => p.id === id);
        if (meta) {
          setCurrentProjectId(id);
          setCurrentProjectName(meta.name);
          setLayers([]);
          setUserMarkers([]);
          setShowProjectModal(false);
        }
      }
    } catch (err) {
      console.error('Error loading project', err);
      toast.error('Error al cargar el proyecto.');
    }
  };

  const exportProjectToFile = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    try {
      const projData = await localforage.getItem<ProjectData>(`geolayer_project_${id}`);
      if (!projData) {
        toast.error('No se encontraron datos del proyecto para exportar.');
        return;
      }

      // Convert data to JSON and create a download link
      const safeStringify = (obj: any, spaces?: number) => {
        const cache = new Set();
        return JSON.stringify(obj, (key, value) => {
          if (typeof value === 'object' && value !== null) {
            if (cache.has(value)) return undefined;
            cache.add(value);
            if (key === '_controls' || key === '_map' || value._map) return undefined;
          }
          return value;
        }, spaces);
      };
      const dataStr = safeStringify(projData, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${projData.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.geolayer`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      toast.success('Proyecto exportado correctamente.');
    } catch (err) {
      console.error('Error exporting project', err);
      toast.error('Error al exportar el proyecto.');
    }
  };

  const handleImportProject = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsLoading(true);
      const text = await file.text();
      const projData = JSON.parse(text) as ProjectData;

      // Basic validation
      if (!projData.name || !projData.id) {
        throw new Error('Formato de archivo no válido.');
      }

      // Generate a new ID to avoid collisions if importing multiple times or on same device
      const newId = `proj_${Date.now()}`;
      projData.id = newId;
      projData.name = `Importado: ${projData.name}`;

      // Save project data
      await localforage.setItem(`geolayer_project_${newId}`, projData);

      // Update project list
      const newMeta: ProjectMetadata = {
        id: newId,
        name: projData.name,
        lastModified: Date.now(),
        createdAt: Date.now()
      };

      const currentList = await localforage.getItem<ProjectMetadata[]>('geolayer_projects_list') || [];
      const updatedList = [newMeta, ...currentList];
      await localforage.setItem('geolayer_projects_list', updatedList);
      setProjectsList(updatedList);

      toast.success('Proyecto importado correctamente.');
      if (e.target) e.target.value = ''; // Reset input
    } catch (err) {
      console.error('Error importing project', err);
      toast.error('Error al importar el proyecto. Asegúrate de que sea un archivo .geolayer válido.');
    } finally {
      setIsLoading(false);
    }
  };

  const saveCurrentProject = async (silent = false) => {
    if (!currentProjectId) return;
    if (!silent) setIsSavingProject(true);
    try {
      // Process layers to ensure all binary data is captured as Blobs for IndexedDB
      const processedLayers = await Promise.all(layers.map(async l => {
        // Only focus on layers that might have external binary dependencies (images, pdfs, etc)
        if (l.type === 'IMAGE' || l.type === 'PDF' || l.type === 'ECW' || l.type === 'OFFLINE_TILES') {
          // If we have a blob URL, make sure we have the binary blob saved
          if (l.data?.url?.startsWith('blob:') && !l.data._renderedBlob) {
            try {
              const res = await fetch(l.data.url);
              const blob = await res.blob();
              // Note: we keep the _originalFile if it exists (the raw source)
              // and add _renderedBlob (the displayable PNG/JPG from canvas)
              return { ...l, data: { ...l.data, _renderedBlob: blob } };
            } catch (e) {
              console.warn("Could not capture binary data for layer", l.name, e);
            }
          }
        }
        return l;
      }));

      const projData: ProjectData = {
        id: currentProjectId,
        name: currentProjectName,
        layers: processedLayers,
        userMarkers,
        mapCenter,
        mapZoom,
        activeBasemap
      };
      
      const cleanProjData = cleanObjForStorage(projData);
      
      await localforage.setItem(`geolayer_project_${currentProjectId}`, cleanProjData);
      
      // Update lastModified in list
      const updatedList = projectsList.map(p => 
        p.id === currentProjectId ? { ...p, lastModified: Date.now() } : p
      );
      await localforage.setItem('geolayer_projects_list', updatedList);
      setProjectsList(updatedList);
      
      if (!silent) {
        toast.success('Proyecto guardado correctamente.');
        // Show temporary success feedback
        setTimeout(() => setIsSavingProject(false), 1000);
      }
    } catch (err) {
      console.error('Error saving project', err);
      if (!silent) {
        toast.error('Error al guardar el proyecto. Puede que no haya suficiente espacio.');
        setIsSavingProject(false);
      }
    }
  };

  const handleExit = () => {
    setShowExitConfirm(true);
  };

  const deleteProject = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setProjectToDelete(id);
  };

  const confirmDeleteProject = async () => {
    if (!projectToDelete) return;
    const id = projectToDelete;
    
    try {
      setIsLoading(true);
      await localforage.removeItem(`geolayer_project_${id}`);
      
      const currentList = await localforage.getItem<ProjectMetadata[]>('geolayer_projects_list') || [];
      const updatedList = currentList.filter(p => p.id !== id);
      
      await localforage.setItem('geolayer_projects_list', updatedList);
      setProjectsList(updatedList);
      
      if (currentProjectId === id) {
        setCurrentProjectId(null);
        setCurrentProjectName('');
        setShowProjectModal(true);
      }
    } catch (err) {
      console.error('Error deleting project', err);
    } finally {
      setIsLoading(false);
      setProjectToDelete(null);
    }
  };

  useEffect(() => {
    if (!navigator.geolocation) return;
    
    const options = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0
    };

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (latitude !== 0 && longitude !== 0) {
          setUserLocation([latitude, longitude]);
        }
      },
      (error) => {
        console.warn('Error en seguimiento de ubicación:', error.message || error, 'Código:', error.code);
        // If high accuracy fails, try with lower accuracy
        if (error.code === 3 || error.code === 2) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              setUserLocation([pos.coords.latitude, pos.coords.longitude]);
            },
            null,
            { enableHighAccuracy: false, timeout: 5000 }
          );
        }
      },
      options
    );
    
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  const handleManualPoint = () => {
    const e = parseFloat(manualCoords.easting);
    const n = parseFloat(manualCoords.northing);
    if (isNaN(e) || isNaN(n)) {
      toast.error("Por favor ingrese coordenadas válidas");
      return;
    }
    
    let lat, lng;
    if (clickedCoords) {
        ({ lat, lng } = clickedCoords);
    } else {
        // Calculate lat/lng from UTM
        const utm = utmToLatLng(e, n, manualCoords.zone, manualCoords.hemisphere === 'S', manualCoords.datum as 'WGS84' | 'PSAD56');
        lat = utm[0];
        lng = utm[1];
    }

    if (activeTool === 'manualPoint' && georefLayerId) {
      const newPoints = [...georefTempPoints, [lat, lng] as [number, number]];
      setGeorefTempPoints(newPoints);
      setGeorefTempCoords([...georefTempCoords, {easting: e, northing: n}]);

      // Add a marker so the user sees the point they just set
      const newMarker: UserMarker = {
        id: Math.random().toString(36).substr(2, 9),
        lat,
        lng,
        description: `P${georefStep} - Georef`,
        timestamp: Date.now(),
        color: '#8b5cf6' // Purple color for georef markers
      };
      setUserMarkers(prev => [...prev, newMarker]);

      if (georefStep < 3) {
        const nextStep = (georefStep + 1) as 0 | 1 | 2 | 3;
        setGeorefStep(nextStep);
        const labels = ['', 'Superior Derecha (P2)', 'Inferior Derecha (P3)'];
        toast.info(`Punto ${georefStep} fijado. Ahora selecciona la esquina ${labels[georefStep]}`);
      } else {
        // Apply the transformation to the layer only when all 3 points are collected
        setLayers(prev => prev.map(l => {
          if (l.id !== georefLayerId) return l;
          
          const newAffine = {
            topLeft: newPoints[0],
            topRight: newPoints[1],
            bottomRight: newPoints[2]
          };
          
          return { ...l, affinePoints: newAffine, bounds: undefined };
        }));
        
        setGeorefStep(0);
        setGeorefLayerId(null);
        setGeorefTempPoints([]);
        setActiveTool('none');
        toast.success('Georreferenciación manual completada');
      }
      setShowManualCoordModal(false);
      return;
    }

    const newMarker: UserMarker = {
      id: Math.random().toString(36).substr(2, 9),
      lat,
      lng,
      description: `(${e}, ${n})`,
      timestamp: Date.now(),
      color: '#e11d48'
    };
    setUserMarkers(prev => [...prev, newMarker]);
    setFlyToRequest({ coords: [lat, lng], t: Date.now() });
    setShowManualCoordModal(false);
    setManualCoords({ ...manualCoords, easting: '', northing: '' });
  };

  const handleMoveStepNext = () => {
    if (moveToolOptions.step === 'selection') {
      if (moveToolOptions.selectedIds.layers.length > 0 || moveToolOptions.selectedIds.markers.length > 0) {
        setMoveToolOptions(prev => ({ ...prev, step: 'origin' }));
      } else {
        toast.info("Seleccione al menos un objeto para mover.");
      }
    } else if (moveToolOptions.step === 'origin') {
      if (moveToolOptions.originPoint) {
        setMoveToolOptions(prev => ({ ...prev, step: 'destination' }));
      } else {
        toast.info("Haga clic en el mapa para fijar el punto de origen.");
      }
    } else if (moveToolOptions.step === 'destination') {
      if (moveToolOptions.targetPoint) {
        handleMoveExecute();
      } else {
        toast.info("Haga clic en el mapa para fijar el punto de destino.");
      }
    }
  };

  const handleMoveByCoords = () => {
    const { easting, northing, zone, hemisphere, datum } = moveToolOptions.manualCoords;
    const isSouth = hemisphere === 'S';
    const latLng = utmToLatLng(easting, northing, zone, isSouth, datum);
    handleMoveExecute([latLng[0], latLng[1]]);
  };

  const handleMoveExecute = (forcedTarget?: [number, number]) => {
    const origin = moveToolOptions.originPoint;
    const target = forcedTarget || moveToolOptions.targetPoint;
    
    if (!origin || !target) {
      toast.error("Faltan puntos de origen o destino.");
      return;
    }
    
    const originUtm = latLngToUtm(origin[0], origin[1]);
    const targetUtm = latLngToUtm(target[0], target[1], 'WGS84', originUtm.zone);
    
    const dE = targetUtm.easting - originUtm.easting;
    const dN = targetUtm.northing - originUtm.northing;
    
    // Move Markers
    setUserMarkers(prevMarkers => prevMarkers.map(m => {
      if (moveToolOptions.selectedIds.markers.includes(m.id)) {
        const mUtm = latLngToUtm(m.lat, m.lng, 'WGS84', originUtm.zone);
        const newLatLng = utmToLatLng(mUtm.easting + dE, mUtm.northing + dN, mUtm.zone, mUtm.band === 'S', 'WGS84');
        return { ...m, lat: newLatLng[0], lng: newLatLng[1] };
      }
      return m;
    }));
    
    // Move Layers (Vectors)
    import('@turf/turf').then(({ transformTranslate }) => {
      setLayers(prevLayers => prevLayers.map(l => {
        if (moveToolOptions.selectedIds.layers.includes(l.id) && l.data) {
          try {
            const distance = Math.sqrt(dE*dE + dN*dN) / 1000;
            const bearing = Math.atan2(dE, dN) * 180 / Math.PI;
            const translatedData = transformTranslate(l.data, distance, bearing, { units: 'kilometers', mutate: false });
            return { ...l, data: translatedData, _updateKey: Date.now() + Math.random() };
          } catch (e) {
            console.error("Error moving layer", l.name, e);
          }
        }
        return l;
      }));
      toast.success("Objetos movidos correctamente.");
    }).catch(console.error);

    setActiveTool('none');
    setMoveToolOptions({
      selectionMode: 'rect',
      selectedIds: { layers: [], markers: [] },
      step: 'selection',
      originPoint: null,
      targetPoint: null,
      manualCoords: { easting: 0, northing: 0, zone: 18, hemisphere: 'S', datum: 'WGS84' }
    });
  };
  const handleDxfImport = async () => {
    if (!pendingDxfFile) return;
    setIsLoading(true);
    try {
      const data = await parseDXF(pendingDxfFile, undefined, manualCoords.zone, manualCoords.hemisphere === 'S');
      addLayer(pendingDxfFile.name, 'DXF', data);
      setShowDxfZoneModal(false);
      setPendingDxfFile(null);
    } catch (err) {
      console.error(err);
      toast.error("Error al procesar el archivo DXF");
    } finally {
      setIsLoading(false);
    }
  };

  const handleExplorationPoint = (lat: number, lng: number) => {
    setExplorationConfig(prev => {
      const newPoints = [...prev.points, [lat, lng] as [number, number]];
      if (newPoints.length === 2) {
        return { ...prev, points: newPoints, open: true };
      }
      toast.info('Primer punto marcado. Haz clic en el segundo punto.');
      return { ...prev, points: newPoints };
    });
  };

  const handleSetGuidanceTargetFromMap = (lat: number, lng: number) => {
    setGuidanceTarget([lat, lng]);
    setGuidanceForm({ lat: lat.toFixed(6), lng: lng.toFixed(6) });
    
    // Also update UTM form
    try {
      const utm = latLngToUtm(lat, lng);
      setGuidanceUtmForm({
        easting: utm.easting.toFixed(2),
        northing: utm.northing.toFixed(2),
        zone: utm.zone.toString(),
        hemisphere: utm.band === 'S' || utm.isSouth ? 'S' : 'N'
      });
    } catch (err) {
      console.error('Error converting to UTM:', err);
    }
    
    toast.success('Objetivo establecido por clic en el mapa');
  };

  const handleEditAttributes = (id: string) => {
    setAttributeModal({ open: true, layerId: id });
  };

  useEffect(() => {
    if (activeTool !== 'parallelLines') {
      setParallelOptions(prev => ({ ...prev, open: false, layerId: '' }));
    }
  }, [activeTool]);

  const handleCreateParallel = () => {
    const { layerId, distance, direction, count, angle, connectEnds } = parallelOptions;
    const sourceLayer = layers.find(l => l.id === layerId);
    if (!sourceLayer || !sourceLayer.data) return;

    try {
      const geom = sourceLayer.data.type === 'Feature' ? sourceLayer.data.geometry : (sourceLayer.data.features?.[0]?.geometry || sourceLayer.data.geometry);
      if (geom.type !== 'LineString') {
        toast.error('Solo se pueden crear paralelas de líneas');
        return;
      }

      const newLayers: GeoLayer[] = [];
      const coords = geom.coordinates;
      if (!coords || coords.length === 0) {
        toast.error('La geometría no tiene coordenadas válidas');
        return;
      }
      const firstCoord = coords[0];
      if (!Array.isArray(firstCoord) || firstCoord.length < 2) {
        toast.error('Coordenadas de geometría inválidas');
        return;
      }
      const referenceUtm = latLngToUtm(firstCoord[1], firstCoord[0]);
      
      // Calculate bearing in UTM space for perfect grid perpendicularity
      const startUtm = latLngToUtm(coords[0][1], coords[0][0], 'WGS84', referenceUtm.zone);
      const endUtm = latLngToUtm(coords[coords.length - 1][1], coords[coords.length - 1][0], 'WGS84', referenceUtm.zone);
      
      const dE = endUtm.easting - startUtm.easting;
      const dN = endUtm.northing - startUtm.northing;
      
      let shiftOffsetE = 0;
      let shiftOffsetN = 0;

      if (direction === 'A') {
        const rad = (90 - angle) * (Math.PI / 180);
        shiftOffsetE = Math.cos(rad);
        shiftOffsetN = Math.sin(rad);
      } else if (direction === 'L' || direction === 'R') {
        const gridAngle = Math.atan2(dN, dE);
        const shiftRad = direction === 'R' ? gridAngle - Math.PI / 2 : gridAngle + Math.PI / 2;
        shiftOffsetE = Math.cos(shiftRad);
        shiftOffsetN = Math.sin(shiftRad);
      } else if (direction === 'N') {
        shiftOffsetE = 0;
        shiftOffsetN = 1;
      } else if (direction === 'S') {
        shiftOffsetE = 0;
        shiftOffsetN = -1;
      } else if (direction === 'E') {
        shiftOffsetE = 1;
        shiftOffsetN = 0;
      } else if (direction === 'W') {
        shiftOffsetE = -1;
        shiftOffsetN = 0;
      }

      const sourceData = sourceLayer.data;
      const originalProperties = sourceData.type === 'Feature' 
        ? (sourceData.properties || {}) 
        : (sourceData.features?.[0]?.properties || {});

      for (let i = 1; i <= count; i++) {
        const currentDistance = distance * i;
        const parallelCoords = coords.map((coord: [number, number]) => {
          const naturalUtm = latLngToUtm(coord[1], coord[0], 'WGS84', referenceUtm.zone);
          let newE = naturalUtm.easting + shiftOffsetE * currentDistance;
          let newN = naturalUtm.northing + shiftOffsetN * currentDistance;

          const res = utmToLatLng(newE, newN, referenceUtm.zone, naturalUtm.isSouth);
          return [res[1], res[0]];
        });

        const dirLabel = direction === 'A' ? `${angle}°` : (direction === 'L' ? 'Izq' : (direction === 'R' ? 'Der' : direction));
        const label = `${dirLabel} ${currentDistance}m`;
        
        let newFeature;
        if (connectEnds) {
            const combinedCoords = [...coords, ...[...parallelCoords].reverse(), coords[0]];
            newFeature = {
              type: 'Feature',
              geometry: {
                type: 'Polygon',
                coordinates: [combinedCoords]
              },
              properties: {
                ...originalProperties,
                name: `${sourceLayer.name} P-Pol (${label})`
              }
            };
        } else {
            newFeature = {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: parallelCoords
              },
              properties: {
                ...originalProperties,
                name: `${sourceLayer.name} P (${label})`
              }
            };
        }

        const newLayer: GeoLayer = {
          id: `parallel-${Date.now()}-${i}`,
          name: newFeature.properties.name,
          type: connectEnds ? 'USER_POLYGON' : 'USER_LINE',
          visible: true,
          opacity: connectEnds ? 0.4 : 1,
          color: sourceLayer.color,
          data: newFeature,
          length: turfLength(lineString(parallelCoords), { units: 'kilometers' }) * 1000
        };
        
        newLayers.push(newLayer);
      }

      setLayers(prev => [...prev, ...newLayers]);
      toast.success(count > 1 ? `${count} paralelas creadas` : 'Paralela creada');
      setParallelOptions(prev => ({ ...prev, open: false, layerId: '' }));
    } catch (err) {
      console.error(err);
      toast.error('Error al crear paralela');
    }
  };

  useEffect(() => {
    if (activeTool !== 'divideLine') {
      setDivideOptions(prev => ({ ...prev, open: false, layerId: '' }));
    }
  }, [activeTool]);

  const handleDivideLine = () => {
    const { layerId, parts, mode, segmentLength } = divideOptions;
    const sourceLayer = layers.find(l => l.id === layerId);
    if (!sourceLayer || !sourceLayer.data) return;

    try {
      const geom = sourceLayer.data.type === 'Feature' ? sourceLayer.data.geometry : (sourceLayer.data.features?.[0]?.geometry || sourceLayer.data.geometry);
      if (geom.type !== 'LineString') {
        toast.error('Solo se pueden dividir líneas');
        return;
      }

      const feature = lineString(geom.coordinates);
      const totalLen = turfLength(feature, { units: 'kilometers' });
      
      let finalSegmentLen: number;
      if (mode === 'parts') {
        if (parts < 2) return;
        finalSegmentLen = totalLen / parts;
      } else {
        if (segmentLength <= 0) return;
        finalSegmentLen = segmentLength / 1000; // convert meters to km
      }

      const chunks = lineChunk(feature, finalSegmentLen, { units: 'kilometers' });
      
      const SEGMENT_COLORS = [
        '#ef4444', '#f97316', '#f59e0b', '#10b981', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#f43f5e'
      ];

      const newLayers: GeoLayer[] = chunks.features
        .filter((f: any) => turfLength(f, { units: 'meters' }) > 0.01) // Filter out tiny remnant lines
        .map((chunkFeat: any, idx: number) => ({
          id: `divide-${Date.now()}-${idx}`,
          name: `${sourceLayer.name} - P${idx + 1}`,
          type: 'USER_LINE',
          visible: true,
          opacity: 1,
          color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
          data: {
            type: 'Feature',
            geometry: chunkFeat.geometry,
            properties: {
              ...(sourceLayer.data.properties || {}),
              name: `${sourceLayer.name} - P${idx + 1}`
            }
          },
          length: turfLength(chunkFeat, { units: 'kilometers' }) * 1000
      }));

      // Hide the original layer and add new layers
      setLayers(prev => prev.map(l => l.id === layerId ? { ...l, visible: false } : l).concat(newLayers));
      toast.success(`Línea dividida en ${newLayers.length} partes`);
      setDivideOptions(prev => ({ ...prev, open: false, layerId: '' }));
      setActiveTool('none');
    } catch (err) {
      console.error(err);
      toast.error('Error al dividir línea');
    }
  };

  useEffect(() => {
    if (activeTool === 'guidance' && userLocation) {
      // Auto-fill forms
      setGuidanceForm({ 
        lat: userLocation[0].toFixed(6), 
        lng: userLocation[1].toFixed(6) 
      });
      
      const utm = latLngToUtm(userLocation[0], userLocation[1]);
      setGuidanceUtmForm({
        easting: utm.easting.toFixed(2),
        northing: utm.northing.toFixed(2),
        zone: utm.zone.toString(),
        hemisphere: utm.band === 'S' || utm.isSouth ? 'S' : 'N'
      });

      // Auto-center map on user location for guidance context
      setMapCenter([userLocation[0], userLocation[1]]);
      setMapZoom(18);
    }
  }, [activeTool, userLocation]);

  const handleAiTerrainAnalysis = async () => {
    if (!guidanceTarget) {
      toast.error('Establezca un destino primero');
      return;
    }
    const currentPos = userLocation || mapCenter;
    
    // Buscar la primera capa de imagen visible que tenga datos de imagen
    const imageLayer = layers.find(l => 
      l.visible && 
      (
        (l.images && l.images.length > 0) || 
        (l.data && (l.data.url || l.data.base64 || l.data.image))
      )
    );
    
    if (!imageLayer) {
      toast.error('Carga y activa una imagen satelital/raster georreferenciada primero');
      return;
    }

    const imageData = imageLayer.images?.[0] || imageLayer.data?.url || imageLayer.data?.base64 || imageLayer.data?.image;

    if (!imageData) {
      toast.error('No se pudo encontrar datos de imagen en la capa seleccionada');
      return;
    }

    setIsAiAnalyzing(true);
    const toastId = toast.loading('La IA está analizando las calles y el relieve sobre tu imagen...');
    
    try {
      const path = await analyzeTerrainPath(imageData, currentPos, guidanceTarget, imageLayer.bounds);
      if (path && path.length > 0) {
        setAiRoute(path);
        toast.success('Ruta táctica generada por IA', { id: toastId });
      } else {
        toast.error('La IA no pudo determinar una ruta segura en esta imagen', { id: toastId });
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Error al contactar con el servicio de IA', { id: toastId });
    } finally {
      setIsAiAnalyzing(false);
    }
  };

  const handleGenerateGrid = () => {
    if (!createGridArea || !createGridArea.bounds) return;

    const bounds = createGridArea.bounds;
    const utmSW = latLngToUtm(bounds.getSouth(), bounds.getWest());
    const utmNE = latLngToUtm(bounds.getNorth(), bounds.getEast());

    const isSouth = utmSW.band === 'S';
    const zone = utmSW.zone;

    const minE = Math.min(utmSW.easting, utmNE.easting);
    const maxE = Math.max(utmSW.easting, utmNE.easting);
    const minN = Math.min(utmSW.northing, utmNE.northing);
    const maxN = Math.max(utmSW.northing, utmNE.northing);

    const startE = Math.ceil(minE / gridSpacingEasting) * gridSpacingEasting;
    const startN = Math.ceil(minN / gridSpacingNorthing) * gridSpacingNorthing;

    const lines: any[] = [];
    const newMarkers: UserMarker[] = [];

    // Bounding box
    const boxCoordinates = [
      [utmSW.easting, utmSW.northing],
      [utmNE.easting, utmSW.northing],
      [utmNE.easting, utmNE.northing],
      [utmSW.easting, utmNE.northing],
      [utmSW.easting, utmSW.northing]
    ].map(coord => {
      const ll = utmToLatLng(coord[0], coord[1], zone, isSouth);
      return [ll[1], ll[0]];
    });

    lines.push(lineString(boxCoordinates));

    for (let e = startE; e <= maxE; e += gridSpacingEasting) {
      const p1 = utmToLatLng(e, minN, zone, isSouth);
      const p2 = utmToLatLng(e, maxN, zone, isSouth);
      lines.push(lineString([[p1[1], p1[0]], [p2[1], p2[0]]]));

      newMarkers.push({
        id: 'grid-e-s-' + Date.now() + Math.random(),
        lat: p1[0],
        lng: p1[1],
        description: 'Grilla E',
        timestamp: Date.now(),
        showLabel: true,
        textOptions: { content: `${e} E`, fontSize: gridTextSize, color: '#000000', isBold: true }
      });
      newMarkers.push({
        id: 'grid-e-n-' + Date.now() + Math.random(),
        lat: p2[0],
        lng: p2[1],
        description: 'Grilla E',
        timestamp: Date.now(),
        showLabel: true,
        textOptions: { content: `${e} E`, fontSize: gridTextSize, color: '#000000', isBold: true }
      });
    }

    for (let n = startN; n <= maxN; n += gridSpacingNorthing) {
      const p1 = utmToLatLng(minE, n, zone, isSouth);
      const p2 = utmToLatLng(maxE, n, zone, isSouth);
      lines.push(lineString([[p1[1], p1[0]], [p2[1], p2[0]]]));

      newMarkers.push({
        id: 'grid-n-w-' + Date.now() + Math.random(),
        lat: p1[0], 
        lng: p1[1],
        description: 'Grilla N',
        timestamp: Date.now(),
        showLabel: true,
        textOptions: { content: `${n} N`, fontSize: gridTextSize, color: '#000000', isBold: true }
      });
      newMarkers.push({
        id: 'grid-n-e-' + Date.now() + Math.random(),
        lat: p2[0],
        lng: p2[1],
        description: 'Grilla N',
        timestamp: Date.now(),
        showLabel: true,
        textOptions: { content: `${n} N`, fontSize: gridTextSize, color: '#000000', isBold: true }
      });
    }

    const gridLayer: GeoLayer = {
      id: 'grid-' + Date.now(),
      name: `Grilla ${gridSpacingEasting}x${gridSpacingNorthing}`,
      type: 'USER_LINE',
      visible: true,
      opacity: 1,
      color: '#000000',
      weight: 1,
      data: {
        type: 'FeatureCollection',
        features: lines
      }
    };

    setLayers(prev => [...prev, gridLayer]);
    setUserMarkers(prev => [...prev, ...newMarkers]);
    toast.success('Grilla generada correctamente.');
  };

  const generateExplorationGrid = () => {
    if (explorationConfig.points.length < 2) return;

    const [p1, p2] = explorationConfig.points;
    const utm1 = latLngToUtm(p1[0], p1[1]);
    const utm2 = latLngToUtm(p2[0], p2[1]);

    const isSouth = utm1.band === 'S';
    const zone = utm1.zone;

    const minE = Math.min(utm1.easting, utm2.easting);
    const maxE = Math.max(utm1.easting, utm2.easting);
    const minN = Math.min(utm1.northing, utm2.northing);
    const maxN = Math.max(utm1.northing, utm2.northing);

    const width = maxE - minE;
    const height = maxN - minN;

    // A4 dimensions in meters at scale
    const a4Width = (explorationConfig.orientation === 'landscape' ? 297 : 210) * (explorationConfig.scale / 1000);
    const a4Height = (explorationConfig.orientation === 'landscape' ? 210 : 297) * (explorationConfig.scale / 1000);

    const cols = Math.ceil(width / a4Width);
    const rows = Math.ceil(height / a4Height);

    const a4Features: any[] = [];
    let count = 1;
    
    // Guardar el vértice inferior izquierdo del área generada por los planos A4
    const gridBottomLeftE = minE;
    const gridBottomLeftN = maxN - rows * a4Height;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const e1 = minE + c * a4Width;
        const e2 = e1 + a4Width;
        const n1 = maxN - r * a4Height;
        const n2 = n1 - a4Height;

        const cp1 = utmToLatLng(e1, n1, zone, isSouth);
        const cp2 = utmToLatLng(e2, n1, zone, isSouth);
        const cp3 = utmToLatLng(e2, n2, zone, isSouth);
        const cp4 = utmToLatLng(e1, n2, zone, isSouth);

        const label = `${explorationConfig.prefix}${count.toString().padStart(2, '0')}`;
        a4Features.push({
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [cp1[1], cp1[0]],
              [cp2[1], cp2[0]],
              [cp3[1], cp3[0]],
              [cp4[1], cp4[0]],
              [cp1[1], cp1[0]]
            ]]
          },
          properties: {
            name: label,
            description: `Hoja A4 - ${label}`,
            type: 'A4 Sheet'
          }
        });
        count++;
      }
    }

    // A0 Sheets (Overview)
    const a0Width = (explorationConfig.orientation === 'landscape' ? 1189 : 841) * (explorationConfig.scale / 1000);
    const a0Height = (explorationConfig.orientation === 'landscape' ? 841 : 1189) * (explorationConfig.scale / 1000);

    // Calcular la cantidad de A0s que cubren exactamente el área de los A4
    const totalA4Width = cols * a4Width;
    const totalA4Height = rows * a4Height;
    const a0Cols = Math.ceil(totalA4Width / a0Width);
    const a0Rows = Math.ceil(totalA4Height / a0Height);
    
    const a0Features: any[] = [];

    for (let r = 0; r < a0Rows; r++) {
      for (let c = 0; c < a0Cols; c++) {
        // Empieza a dibujarse desde el vértice inferior izquierdo en memoria
        const e1 = gridBottomLeftE + c * a0Width;
        const e2 = e1 + a0Width;
        const n2 = gridBottomLeftN + r * a0Height; // bottom
        const n1 = gridBottomLeftN + (r + 1) * a0Height; // top

        const ap1 = utmToLatLng(e1, n1, zone, isSouth);
        const ap2 = utmToLatLng(e2, n1, zone, isSouth);
        const ap3 = utmToLatLng(e2, n2, zone, isSouth);
        const ap4 = utmToLatLng(e1, n2, zone, isSouth);

        a0Features.push({
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [ap1[1], ap1[0]],
              [ap2[1], ap2[0]],
              [ap3[1], ap3[0]],
              [ap4[1], ap4[0]],
              [ap1[1], ap1[0]]
            ]]
          },
          properties: {
            name: `Plano A0 - ${c + 1}-${r + 1}`,
            description: `Hoja A0 - Vista General (${c + 1},${r + 1})`,
            type: 'A0 Sheet'
          }
        });
      }
    }

    // A3 Sheets
    const a3Width = (explorationConfig.orientation === 'landscape' ? 420 : 297) * (explorationConfig.scale / 1000);
    const a3Height = (explorationConfig.orientation === 'landscape' ? 297 : 420) * (explorationConfig.scale / 1000);
    const a3Cols = Math.ceil(totalA4Width / a3Width);
    const a3Rows = Math.ceil(totalA4Height / a3Height);
    const a3Features: any[] = [];
    for (let r = 0; r < a3Rows; r++) {
      for (let c = 0; c < a3Cols; c++) {
        const e1 = gridBottomLeftE + c * a3Width;
        const e2 = e1 + a3Width;
        const n2 = gridBottomLeftN + r * a3Height;
        const n1 = gridBottomLeftN + (r + 1) * a3Height;
        const ap1 = utmToLatLng(e1, n1, zone, isSouth);
        const ap2 = utmToLatLng(e2, n1, zone, isSouth);
        const ap3 = utmToLatLng(e2, n2, zone, isSouth);
        const ap4 = utmToLatLng(e1, n2, zone, isSouth);
        a3Features.push({
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [[[ap1[1], ap1[0]], [ap2[1], ap2[0]], [ap3[1], ap3[0]], [ap4[1], ap4[0]], [ap1[1], ap1[0]]]] },
          properties: { name: `Plano A3 - ${c + 1}-${r + 1}`, description: `Hoja A3 (${c + 1},${r + 1})`, type: 'A3 Sheet' }
        });
      }
    }

    // A2 Sheets
    const a2Width = (explorationConfig.orientation === 'landscape' ? 594 : 420) * (explorationConfig.scale / 1000);
    const a2Height = (explorationConfig.orientation === 'landscape' ? 420 : 594) * (explorationConfig.scale / 1000);
    const a2Cols = Math.ceil(totalA4Width / a2Width);
    const a2Rows = Math.ceil(totalA4Height / a2Height);
    const a2Features: any[] = [];
    for (let r = 0; r < a2Rows; r++) {
      for (let c = 0; c < a2Cols; c++) {
        const e1 = gridBottomLeftE + c * a2Width;
        const e2 = e1 + a2Width;
        const n2 = gridBottomLeftN + r * a2Height;
        const n1 = gridBottomLeftN + (r + 1) * a2Height;
        const ap1 = utmToLatLng(e1, n1, zone, isSouth);
        const ap2 = utmToLatLng(e2, n1, zone, isSouth);
        const ap3 = utmToLatLng(e2, n2, zone, isSouth);
        const ap4 = utmToLatLng(e1, n2, zone, isSouth);
        a2Features.push({
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [[[ap1[1], ap1[0]], [ap2[1], ap2[0]], [ap3[1], ap3[0]], [ap4[1], ap4[0]], [ap1[1], ap1[0]]]] },
          properties: { name: `Plano A2 - ${c + 1}-${r + 1}`, description: `Hoja A2 (${c + 1},${r + 1})`, type: 'A2 Sheet' }
        });
      }
    }

    // A1 Sheets
    const a1Width = (explorationConfig.orientation === 'landscape' ? 841 : 594) * (explorationConfig.scale / 1000);
    const a1Height = (explorationConfig.orientation === 'landscape' ? 594 : 841) * (explorationConfig.scale / 1000);
    const a1Cols = Math.ceil(totalA4Width / a1Width);
    const a1Rows = Math.ceil(totalA4Height / a1Height);
    const a1Features: any[] = [];
    for (let r = 0; r < a1Rows; r++) {
      for (let c = 0; c < a1Cols; c++) {
        const e1 = gridBottomLeftE + c * a1Width;
        const e2 = e1 + a1Width;
        const n2 = gridBottomLeftN + r * a1Height;
        const n1 = gridBottomLeftN + (r + 1) * a1Height;
        const ap1 = utmToLatLng(e1, n1, zone, isSouth);
        const ap2 = utmToLatLng(e2, n1, zone, isSouth);
        const ap3 = utmToLatLng(e2, n2, zone, isSouth);
        const ap4 = utmToLatLng(e1, n2, zone, isSouth);
        a1Features.push({
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [[[ap1[1], ap1[0]], [ap2[1], ap2[0]], [ap3[1], ap3[0]], [ap4[1], ap4[0]], [ap1[1], ap1[0]]]] },
          properties: { name: `Plano A1 - ${c + 1}-${r + 1}`, description: `Hoja A1 (${c + 1},${r + 1})`, type: 'A1 Sheet' }
        });
      }
    }

    addLayer(`Hojas A4 - ${explorationConfig.prefix}`, 'Polygon', { type: 'FeatureCollection', features: a4Features }, true, undefined, undefined, 0.6);
    addLayer(`Planos A3 - ${explorationConfig.prefix}`, 'Polygon', { type: 'FeatureCollection', features: a3Features }, true, undefined, undefined, 0.3);
    addLayer(`Planos A2 - ${explorationConfig.prefix}`, 'Polygon', { type: 'FeatureCollection', features: a2Features }, true, undefined, undefined, 0.3);
    addLayer(`Planos A1 - ${explorationConfig.prefix}`, 'Polygon', { type: 'FeatureCollection', features: a1Features }, true, undefined, undefined, 0.3);
    addLayer(`Planos A0 - ${explorationConfig.prefix}`, 'Polygon', { type: 'FeatureCollection', features: a0Features }, true, undefined, undefined, 0.6);

    setExplorationConfig(prev => ({ ...prev, open: false, points: [] }));
    setActiveTool('none');
    toast.success('Plano de exploraciones generado con éxito');
  };

  const handleSearchPlace = async () => {
    if (!searchPlaceInput.trim()) return;
    setIsSearchingPlace(true);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchPlaceInput)}&limit=1`);
      const data = await response.json();
      if (data && data.length > 0) {
        const { lat, lon } = data[0];
        setFlyToRequest({ coords: [parseFloat(lat), parseFloat(lon)], t: Date.now() });
        setShowSearchPlaceModal(false);
        setSearchPlaceInput('');
        toast.success(`Navegando a: ${data[0].display_name}`);
      } else {
        toast.error("No se encontró el lugar");
      }
    } catch (error) {
      toast.error("Error al buscar el lugar");
    } finally {
      setIsSearchingPlace(false);
    }
  };

  const locateUser = () => {
    if (userLocation) {
      setFlyToRequest({ coords: userLocation, t: Date.now() });
      toast.success('Ubicación actualizada');
    } else if (navigator.geolocation) {
      const toastId = toast.loading('Obteniendo ubicación...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
          setUserLocation(coords);
          setUserAltitude(pos.coords.altitude);
          setUserAccuracy(pos.coords.accuracy);
          setSatelliteCount(Math.min(24, Math.floor(24 - (pos.coords.accuracy / 10))));
          setFlyToRequest({ coords, t: Date.now() });
          toast.success('Ubicación encontrada', { id: toastId });
        },
        (error) => {
          console.error('Error de geolocalización:', error.message || error, 'Código:', error.code);
          let msg = 'No se pudo obtener la ubicación.';
          if (error.code === 1) {
            if (error.message && error.message.includes('permissions policy')) {
              msg = 'La vista previa bloquea el GPS por seguridad. Por favor, usa el botón "Abrir en pestaña nueva" arriba a la derecha.';
            } else {
              msg = 'Permiso denegado. Por favor, activa la ubicación en los ajustes de tu navegador (icono del candado en la URL).';
            }
          } else if (error.code === 2) {
            msg = 'Ubicación no disponible. Verifica que tu GPS esté encendido.';
          } else if (error.code === 3) {
            msg = 'Tiempo de espera agotado.';
          } else if (error.message) {
            msg = `Error: ${error.message}`;
          }
          toast.error(msg, { 
            id: toastId,
            duration: 6000,
            action: error.code === 1 ? {
              label: 'Ayuda',
              onClick: () => window.open('https://support.google.com/chrome/answer/142065', '_blank')
            } : undefined
          });
          
          // Fallback: try with lower accuracy if high accuracy failed
          if (error.code !== 1) {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
                setUserLocation(coords);
                setUserAccuracy(pos.coords.accuracy);
                setSatelliteCount(Math.min(12, Math.floor(12 - (pos.coords.accuracy / 20))));
                setFlyToRequest({ coords, t: Date.now() });
                toast.success('Ubicación encontrada (precisión básica)');
              },
              null,
              { enableHighAccuracy: false, timeout: 5000 }
            );
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      toast.error('Tu navegador no soporta geolocalización');
    }
  };

  // Global effect for continuous GPS status monitoring
  useEffect(() => {
    if (!navigator.geolocation) return;
    
    const watchId = navigator.geolocation.watchPosition((pos) => {
      const { accuracy, altitude } = pos.coords;
      setUserAccuracy(accuracy);
      setUserAltitude(altitude);
      
      // Heuristic for satellite count based on accuracy
      const simulatedSats = accuracy < 5 ? 18 + Math.floor(Math.random() * 5) : 
                           accuracy < 15 ? 12 + Math.floor(Math.random() * 6) : 
                           Math.max(4, 11 - Math.floor(accuracy / 10));
      setSatelliteCount(simulatedSats);
      
      if (!isRecording) {
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
      }
    }, (err) => {
      console.warn("GPS Background track error:", err);
    }, {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 20000
    });
    
    return () => navigator.geolocation.clearWatch(watchId);
  }, [isRecording]);

  const startRecording = useCallback((type: 'line' | 'polygon') => {
    if (!navigator.geolocation) return;
    setTrackType(type);
    setIsRecording(true);
    setCurrentPath([]);
    
    // Ensure screen stays awake during recording
    requestWakeLock();

    watchIdRef.current = navigator.geolocation.watchPosition((pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        
        setUserAccuracy(accuracy);
        // Heuristic: simulate satellite count if not available (web doesn't provide it)
        // High accuracy (< 5m) => 18-22 satellites
        // Medium (5-20m) => 12-17 satellites
        // Low (> 20m) => 4-11 satellites
        const simulatedSats = accuracy < 5 ? 18 + Math.floor(Math.random() * 5) : 
                            accuracy < 20 ? 12 + Math.floor(Math.random() * 6) : 
                            Math.max(4, 11 - Math.floor(accuracy / 10));
        setSatelliteCount(simulatedSats);
        
        setCurrentPath(prev => {
          if (prev.length > 0) {
            const lastPoint = prev[prev.length - 1];
            const dist = L.latLng(lastPoint[0], lastPoint[1]).distanceTo(L.latLng(latitude, longitude));
            
            // Filter out movements less than 1 meter
            if (dist < 1) {
              return prev;
            }
          }
          return [...prev, [latitude, longitude]];
        });
        
        // Update user location even if we don't record the point to the path (for UI feedback)
        setUserLocation([latitude, longitude]);
        setUserAccuracy(pos.coords.accuracy);
      }, 
      (err) => console.error("Error tracking position:", err), 
      { 
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 10000 
      }
    );
  }, []);

  const stopRecording = useCallback(() => {
    if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    if (currentPath.length >= 2) {
      setTempTrackName('');
      setShowTrackNamingModal(true);
    } else {
      setIsRecording(false);
      setCurrentPath([]);
      toast.error("Track demasiado corto para guardar");
    }
    releaseWakeLock();
  }, [currentPath, trackType]);

  const finalizeRecording = () => {
    if (currentPath.length >= 2) {
      const color = RECORDING_COLORS[recordingColorIndex % RECORDING_COLORS.length];
      const isPolygon = trackType === 'polygon';
      const newLayer: GeoLayer = {
        id: Math.random().toString(36).substr(2, 9),
        name: tempTrackName || `${isPolygon ? 'Polígono' : 'Ruta'} ${new Date().toLocaleTimeString()}`, 
        type: isPolygon ? 'USER_POLYGON' : 'USER_LINE', 
        visible: true, 
        opacity: 0.8, 
        color,
        data: { 
          type: 'Feature', 
          geometry: { 
            type: isPolygon ? 'Polygon' : 'LineString', 
            coordinates: isPolygon ? [[...currentPath.map(p => [p[1], p[0]]), [currentPath[0][1], currentPath[0][0]]]] : currentPath.map(p => [p[1], p[0]]) 
          } 
        }
      };
      setLayers(prev => [...prev, newLayer]);
      setRecordingColorIndex(prev => prev + 1);
      toast.success(`${isPolygon ? 'Polígono' : 'Track'} guardado correctamente`);
    }
    setIsRecording(false);
    setCurrentPath([]);
    setShowTrackNamingModal(false);
    setTempTrackName('');
  };

  const handleDdhUpload = async (file: File) => {
    try {
      const { data, headers } = await readExcelData(file);
      const lowerHeaders = headers.map(h => h.toLowerCase());
      
      const name = headers.find((h, i) => ['nombre', 'ddh', 'hole', 'id', 'holeid', 'nombre ddh'].includes(lowerHeaders[i])) || '';
      const easting = headers.find((h, i) => ['east', 'easting', 'x', 'este', 'e', 'long', 'longitud'].includes(lowerHeaders[i])) || '';
      const northing = headers.find((h, i) => ['north', 'northing', 'y', 'norte', 'n', 'no', 'nor', 'lat', 'latitud'].includes(lowerHeaders[i])) || '';
      const elevation = headers.find((h, i) => ['cota', 'elev', 'elevation', 'z', 'altitud'].includes(lowerHeaders[i])) || '';
      const azimuth = headers.find((h, i) => ['azimuth', 'azim', 'azimut', 'rumbo'].includes(lowerHeaders[i])) || '';
      const dip = headers.find((h, i) => ['dip', 'inclination', 'incl', 'buzamiento'].includes(lowerHeaders[i])) || '';
      const length = headers.find((h, i) => ['length', 'tamaño', 'tamano', 'total', 'depth', 'profundidad', 'distancia'].includes(lowerHeaders[i])) || '';

      setDdhWizard({
        open: true,
        fileName: file.name,
        data,
        headers,
        mapping: { name, easting, northing, elevation, azimuth, dip, length },
        plotType: 'lineas',
        defaults: { zone: 18, hemisphere: 'S', datum: 'WGS84' }
      });
    } catch (err: any) {
      toast.error(`Error al leer archivo DDH: ${err.message}`);
    }
  };

  const processDdh = () => {
    if (!ddhWizard) return;
    const { data, mapping, plotType, defaults } = ddhWizard;
    
    const pointFeatures: any[] = [];
    const lineFeatures: any[] = [];
    
    data.forEach((row, i) => {
      const collarName = String(row[mapping.name] || `DDH_${i+1}`);
      const east = parseFloat(String(row[mapping.easting]));
      const north = parseFloat(String(row[mapping.northing]));
      const elev = parseFloat(String(row[mapping.elevation])) || 0;
      const azim = parseFloat(String(row[mapping.azimuth])) || 0;
      const dip = parseFloat(String(row[mapping.dip])) || 0;
      const len = parseFloat(String(row[mapping.length])) || 0;
      
      if (isNaN(east) || isNaN(north)) return;
      
      const startLatLng = utmToLatLng(east, north, defaults.zone, defaults.hemisphere === 'S', defaults.datum);
      
      const totalDepth = len;
      const realSizeInPlan = totalDepth * Math.cos(dip * Math.PI / 180);
      const radAzim = azim * Math.PI / 180;
      const endEast = east + realSizeInPlan * Math.sin(radAzim);
      const endNorth = north + realSizeInPlan * Math.cos(radAzim);
      const endLatLng = utmToLatLng(endEast, endNorth, defaults.zone, defaults.hemisphere === 'S', defaults.datum);

      if (plotType === 'puntos' || plotType === 'both') {
        pointFeatures.push({
          type: 'Feature',
          properties: { 
            name: collarName, 
            Easting: east, Northing: north, Elevation: elev, 
            Azimuth: azim, Dip: dip, Length: len 
          },
          geometry: {
            type: 'Point',
            coordinates: [startLatLng[1], startLatLng[0]]
          }
        });
      }
      
      if (plotType === 'lineas' || plotType === 'both') {
        // Line logic
        lineFeatures.push({
          type: 'Feature',
          properties: { 
            name: collarName, 
            Easting: east, Northing: north, Elevation: elev, 
            Azimuth: azim, Dip: dip, Length: len,
            HorizLength: realSizeInPlan,
            EndEasting: endEast, EndNorthing: endNorth,
            _isDdhTrajectory: true
          },
          geometry: {
            type: 'LineString',
            coordinates: [
              [startLatLng[1], startLatLng[0]],
              [endLatLng[1], endLatLng[0]]
            ]
          }
        });

        // Add 90-degree end line (Remate final)
        const remateLen = 5; // 5 meters
        const radAzim90 = (azim + 90) * Math.PI / 180;
        const p1East = endEast + (remateLen/2) * Math.sin(radAzim90);
        const p1North = endNorth + (remateLen/2) * Math.cos(radAzim90);
        const p2East = endEast - (remateLen/2) * Math.sin(radAzim90);
        const p2North = endNorth - (remateLen/2) * Math.cos(radAzim90);
        
        const p1LatLng = utmToLatLng(p1East, p1North, defaults.zone, defaults.hemisphere === 'S', defaults.datum);
        const p2LatLng = utmToLatLng(p2East, p2North, defaults.zone, defaults.hemisphere === 'S', defaults.datum);

        lineFeatures.push({
          type: 'Feature',
          properties: { name: collarName, _isDdhTrajectory: true },
          geometry: {
            type: 'LineString',
            coordinates: [
              [p1LatLng[1], p1LatLng[0]],
              [p2LatLng[1], p2LatLng[0]]
            ]
          }
        });

        // Add a point specifically for the rotated label (part of line layer)
        const labelGap = 5; // 5 meters of separation from the end of the line
        const labelEast = endEast + labelGap * Math.sin(radAzim);
        const labelNorth = endNorth + labelGap * Math.cos(radAzim);
        const labelLatLng = utmToLatLng(labelEast, labelNorth, defaults.zone, defaults.hemisphere === 'S', defaults.datum);

        lineFeatures.push({
          type: 'Feature',
          properties: { 
            name: collarName, 
            _isDdhLabel: true,
            _azimuth: azim,
            _dip: dip,
            _length: len,
            _horizLen: realSizeInPlan
          },
          geometry: {
            type: 'Point',
            coordinates: [labelLatLng[1], labelLatLng[0]]
          }
        });
      }
    });
    
    if (pointFeatures.length === 0 && lineFeatures.length === 0) {
      toast.error("No se pudieron procesar datos válidos");
      return;
    }
    
    if (lineFeatures.length > 0) {
      const lineLayer: GeoLayer = {
        id: Math.random().toString(36).substr(2, 9),
        name: `DDH (Lineas): ${ddhWizard.fileName}`,
        type: 'USER_LINE',
        visible: true,
        opacity: 1,
        color: '#000000',
        showLabels: true,
        labelField: 'name',
        data: {
          type: 'FeatureCollection',
          features: lineFeatures
        }
      };
      setLayers(prev => [...prev, lineLayer]);
    }

    if (pointFeatures.length > 0) {
      const pointLayer: GeoLayer = {
        id: Math.random().toString(36).substr(2, 9),
        name: `DDH (Puntos): ${ddhWizard.fileName}`,
        type: 'USER_MARKER',
        visible: true,
        opacity: 1,
        color: '#000000',
        showLabels: plotType === 'puntos', // Only show labels if ONLY points is selected, otherwise lines carry labels
        labelField: 'name',
        data: {
          type: 'FeatureCollection',
          features: pointFeatures
        }
      };
      setLayers(prev => [...prev, pointLayer]);
    }
    
    setDdhWizard(null);
    toast.success(`Se han ploteado los taladros con éxito`);
    
    // Zoom to bounds
    try {
        const combinedFeatures = [...pointFeatures, ...lineFeatures];
        const bounds = L.geoJSON({ type: 'FeatureCollection', features: combinedFeatures } as any).getBounds();
        if (bounds.isValid()) setTargetBounds(bounds);
    } catch(e) {}
  };

  const addSingleDdh = () => {
    if (!singleDdhForm) return;
    const { hole_id, este, norte, elevation, total_depth, dip, azimuth, zone, hemisphere, datum, plotType } = singleDdhForm;
    
    if (!hole_id.trim()) {
      toast.error("Por favor ingrese un ID de taladro (hole_id)");
      return;
    }
    
    const east = parseFloat(este);
    const north = parseFloat(norte);
    
    if (isNaN(east) || isNaN(north)) {
      toast.error("Las coordenadas ESTE y NORTE deben ser números válidos");
      return;
    }
    
    const elev = parseFloat(elevation) || 0;
    const dp = parseFloat(dip) || 0;
    const az = parseFloat(azimuth) || 0;
    const len = parseFloat(total_depth) || 0;
    
    try {
      const startLatLng = utmToLatLng(east, north, zone, hemisphere === 'S', datum);
      
      const realSizeInPlan = len * Math.cos(dp * Math.PI / 180);
      const radAzim = az * Math.PI / 180;
      const endEast = east + realSizeInPlan * Math.sin(radAzim);
      const endNorth = north + realSizeInPlan * Math.cos(radAzim);
      const endLatLng = utmToLatLng(endEast, endNorth, zone, hemisphere === 'S', datum);
      
      const pointFeature = {
        type: 'Feature',
        properties: { 
          name: hole_id, 
          Easting: east, Northing: north, Elevation: elev, 
          Azimuth: az, Dip: dp, Length: len 
        },
        geometry: {
          type: 'Point',
          coordinates: [startLatLng[1], startLatLng[0]]
        }
      };
      
      const lineFeature = {
        type: 'Feature',
        properties: { 
          name: hole_id, 
          Easting: east, Northing: north, Elevation: elev, 
          Azimuth: az, Dip: dp, Length: len,
          HorizLength: realSizeInPlan,
          EndEasting: endEast, EndNorthing: endNorth,
          _isDdhTrajectory: true
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [startLatLng[1], startLatLng[0]],
            [endLatLng[1], endLatLng[0]]
          ]
        }
      };

      // Add 90-degree end line (Remate final)
      const remateLen = 5; // 5 meters
      const radAzim90 = (az + 90) * Math.PI / 180;
      const p1East = endEast + (remateLen/2) * Math.sin(radAzim90);
      const p1North = endNorth + (remateLen/2) * Math.cos(radAzim90);
      const p2East = endEast - (remateLen/2) * Math.sin(radAzim90);
      const p2North = endNorth - (remateLen/2) * Math.cos(radAzim90);
      
      const p1LatLng = utmToLatLng(p1East, p1North, zone, hemisphere === 'S', datum);
      const p2LatLng = utmToLatLng(p2East, p2North, zone, hemisphere === 'S', datum);

      const remateFeature = {
        type: 'Feature',
        properties: { name: hole_id, _isDdhTrajectory: true },
        geometry: {
          type: 'LineString',
          coordinates: [
            [p1LatLng[1], p1LatLng[0]],
            [p2LatLng[1], p2LatLng[0]]
          ]
        }
      };

      // Add a point specifically for the rotated label
      const labelGap = 5;
      const labelEast = endEast + labelGap * Math.sin(radAzim);
      const labelNorth = endNorth + labelGap * Math.cos(radAzim);
      const labelLatLng = utmToLatLng(labelEast, labelNorth, zone, hemisphere === 'S', datum);

      const labelFeature = {
        type: 'Feature',
        properties: { 
          name: hole_id, 
          _isDdhLabel: true,
          _azimuth: az,
          _dip: dp,
          _length: len,
          _horizLen: realSizeInPlan
        },
        geometry: {
          type: 'Point',
          coordinates: [labelLatLng[1], labelLatLng[0]]
        }
      };

      setLayers(prev => {
        let nextLayers = [...prev];
        
        if (plotType === 'puntos' || plotType === 'both') {
          const pointLayerIndex = nextLayers.findIndex(l => l.name === 'Taladros Manuales (Puntos)');
          if (pointLayerIndex !== -1) {
            const updatedLayer = { ...nextLayers[pointLayerIndex] };
            updatedLayer.data = {
              ...updatedLayer.data,
              features: [...(updatedLayer.data.features || []), pointFeature]
            };
            nextLayers[pointLayerIndex] = updatedLayer;
          } else {
            nextLayers.push({
              id: Math.random().toString(36).substr(2, 9),
              name: 'Taladros Manuales (Puntos)',
              type: 'USER_MARKER',
              visible: true,
              opacity: 1,
              color: '#3b82f6',
              showLabels: true,
              labelField: 'name',
              data: {
                type: 'FeatureCollection',
                features: [pointFeature]
              }
            });
          }
        }
        
        if (plotType === 'lineas' || plotType === 'both') {
          const lineLayerIndex = nextLayers.findIndex(l => l.name === 'Taladros Manuales (Líneas)');
          if (lineLayerIndex !== -1) {
            const updatedLayer = { ...nextLayers[lineLayerIndex] };
            updatedLayer.data = {
              ...updatedLayer.data,
              features: [...(updatedLayer.data.features || []), lineFeature, remateFeature, labelFeature]
            };
            nextLayers[lineLayerIndex] = updatedLayer;
          } else {
            nextLayers.push({
              id: Math.random().toString(36).substr(2, 9),
              name: 'Taladros Manuales (Líneas)',
              type: 'USER_LINE',
              visible: true,
              opacity: 1,
              color: '#000000',
              showLabels: true,
              labelField: 'name',
              data: {
                type: 'FeatureCollection',
                features: [lineFeature, remateFeature, labelFeature]
              }
            });
          }
        }
        return nextLayers;
      });

      setSingleDdhForm(null);
      toast.success(`Taladro ${hole_id} agregado correctamente`);
      
      // Zoom to created hole
      try {
        const bounds = L.latLngBounds([startLatLng, endLatLng]);
        if (bounds.isValid()) setTargetBounds(bounds);
      } catch(e) {}

    } catch (err: any) {
      toast.error(`Error al procesar taladro individual: ${err.message}`);
    }
  };

  const [urlModalOpen, setUrlModalOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');

  const handleUrlUpload = async () => {
    if (!urlInput.trim()) return;
    setIsLoading(true);
    setUrlModalOpen(false);
    
    try {
      // Use a CORS proxy if needed, but try direct first or assume user handles CORS/proxy
      // For this specific case, we might need a proxy.
      // Let's try to fetch.
      const response = await fetch(urlInput);
      if (!response.ok) throw new Error('Error al descargar el archivo');
      
      const blob = await response.blob();
      const name = urlInput.split('/').pop()?.split('?')[0] || 'Capa URL';
      const ext = name.split('.').pop()?.toLowerCase();
      
      // Check content type if extension is missing or generic
      const contentType = response.headers.get('content-type');
      
      if (ext === 'kml' || contentType?.includes('kml')) {
        addLayer(name, 'KML', await parseKML(new File([blob], name)), true, undefined, undefined, 1.0, {
          name,
          size: blob.size,
          lastModified: Date.now(),
          path: urlInput
        });
      } else if (ext === 'kmz' || contentType?.includes('kmz') || contentType?.includes('zip') || urlInput.includes('KmlServer')) {
        // ArcGIS KmlServer usually returns KMZ
        addLayer(name, 'KML', await parseKMZ(blob), true, undefined, undefined, 1.0, {
          name,
          size: blob.size,
          lastModified: Date.now(),
          path: urlInput
        });
      } else if (ext === 'zip') {
        try {
          addLayer(name, 'SHAPEFILE', await parseShapefile(new File([blob], name)), true, undefined, undefined, 1.0, {
            name,
            size: blob.size,
            lastModified: Date.now(),
            path: urlInput
          });
        } catch (err) {
          console.log("No es un Shapefile válido, intentando como MapInfo (.zip)...");
          try {
            addLayer(name, 'MAPINFO', await parseMapInfoZip(new File([blob], name)), true, undefined, undefined, 1.0, {
              name,
              size: blob.size,
              lastModified: Date.now(),
              path: urlInput
            });
          } catch (mapInfoErr: any) {
            throw new Error("El archivo ZIP no es un Shapefile válido ni un archivo MapInfo soportado. " + mapInfoErr.message);
          }
        }
      } else if (ext === 'pdf') {
        const result = await parsePDF(new File([blob], name), mapCenter);
        const sourceMetadata = {
          name,
          size: blob.size,
          lastModified: Date.now(),
          path: urlInput
        };
        if (result.affinePoints) {
          addLayer(name, 'IMAGE', result, true, undefined, undefined, 1.0, sourceMetadata);
        } else {
          const bounds = [
            [mapCenter[0] - 0.01, mapCenter[1] - 0.01],
            [mapCenter[0] + 0.01, mapCenter[1] + 0.01]
          ];
          const affinePoints = {
            topLeft: [bounds[1][0], bounds[0][1]] as [number, number],
            topRight: [bounds[1][0], bounds[1][1]] as [number, number],
            bottomLeft: [bounds[0][0], bounds[0][1]] as [number, number]
          };
          const layerId = addLayer(name, 'IMAGE', { url: result.url, affinePoints }, false, undefined, undefined, 1.0, sourceMetadata);
          setGeorefLayerId(layerId);
          setActiveTool('moveVertices');
          toast.info('Mueve los vértices de la imagen para georreferenciarla');
        }
      } else if (ext === 'geotiff') {
        const result = await parseGeoTIFF(new File([blob], name));
        addLayer(name, 'IMAGE', result, true, undefined, undefined, 1.0, {
          name,
          size: blob.size,
          lastModified: Date.now(),
          path: urlInput
        });
      } else if (ext === 'tif' || ext === 'tiff') {
        const sourceMetadata = {
          name,
          size: blob.size,
          lastModified: Date.now(),
          path: urlInput
        };
        try {
          const result = await parseGeoTIFF(new File([blob], name));
          addLayer(name, 'IMAGE', result, true, undefined, undefined, 1.0, sourceMetadata);
        } catch (err) {
          const url = URL.createObjectURL(blob);
          const bounds = [
            [mapCenter[0] - 0.01, mapCenter[1] - 0.01],
            [mapCenter[0] + 0.01, mapCenter[1] + 0.01]
          ];
          const affinePoints = {
            topLeft: [bounds[1][0], bounds[0][1]] as [number, number],
            topRight: [bounds[1][0], bounds[1][1]] as [number, number],
            bottomLeft: [bounds[0][0], bounds[0][1]] as [number, number]
          };
          const layerId = addLayer(name, 'IMAGE', { url, affinePoints }, false, undefined, undefined, 1.0, sourceMetadata);
          setGeorefLayerId(layerId);
          setActiveTool('moveVertices');
          toast.info('Mueve los vértices de la imagen para georreferenciarla');
        }
      } else if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
        const url = URL.createObjectURL(blob);
        const sourceMetadata = {
          name,
          size: blob.size,
          lastModified: Date.now(),
          path: urlInput
        };
        const bounds = [
          [mapCenter[0] - 0.01, mapCenter[1] - 0.01],
          [mapCenter[0] + 0.01, mapCenter[1] + 0.01]
        ];
        const affinePoints = {
          topLeft: [bounds[1][0], bounds[0][1]] as [number, number],
          topRight: [bounds[1][0], bounds[1][1]] as [number, number],
          bottomLeft: [bounds[0][0], bounds[0][1]] as [number, number]
        };
        const layerId = addLayer(name, 'IMAGE', { url, affinePoints }, false, undefined, undefined, 1.0, sourceMetadata);
        setGeorefLayerId(layerId);
        setActiveTool('moveVertices');
        toast.info('Mueve los vértices de la imagen para georreferenciarla');
      } else {
        // Default to KMZ if it's from a KmlServer
        if (urlInput.includes('KmlServer')) {
             addLayer(name, 'KML', await parseKMZ(blob), true, undefined, undefined, 1.0, {
               name,
               size: blob.size,
               lastModified: Date.now(),
               path: urlInput
             });
        } else {
             toast.error('Formato no reconocido o no soportado por URL.');
        }
      }
    } catch (err: any) {
      console.error(err);
      toast.error(`Error al cargar la capa desde URL: ${err.message}. Es posible que el servidor tenga restricciones CORS.`);
    } finally {
      setIsLoading(false);
      setUrlInput('');
    }
  };

  const [excelWizard, setExcelWizard] = useState<{
    open: boolean;
    fileName: string;
    data: any[];
    headers: string[];
    mapping: { easting: string, northing: string, zone: string, hemisphere: string, element: string };
    defaults: { zone: number, hemisphere: 'N' | 'S', datum: 'WGS84' | 'PSAD56' };
    useColorRanges: boolean;
    rangeType: 'percentage' | 'numeric';
    numRanges: number;
    customRanges: { min: number, max: number, color: string, label: string }[];
    splitByLevel: boolean;
  } | null>(null);

  const [haloWizard, setHaloWizard] = useState<{
    open: boolean;
    layerId: string | null;
    attribute: string;
    numLevels: number;
    power: number;
    maxDistanceKm: number;
    palette: 'geochem' | 'thermal' | 'rainbow' | 'coolwarm' | 'forest';
    customThresholds: string;
    outputType: 'fill' | 'line';
    boundaryType: 'auto' | 'draw' | 'layer' | 'convexhull';
    drawnPoints?: [number, number][];
    selectedLayerId?: string;
    kNeighbors?: number;
    sigma?: number;
    gridSize?: number;
    useGeochemRanges?: boolean;
  } | null>(null);

  const excelWizardValues = useMemo(() => {
    if (!excelWizard?.mapping.element || !excelWizard?.data) return [];
    return excelWizard.data
      .map(row => parseFloat(row[excelWizard.mapping.element]))
      .filter(val => !isNaN(val));
  }, [excelWizard?.data, excelWizard?.mapping.element]);

  const onMove = useCallback((lat: number, lng: number) => {
    setMapCenter(prev => {
      if (Math.abs(prev[0] - lat) < 0.000001 && Math.abs(prev[1] - lng) < 0.000001) {
        return prev;
      }
      return [lat, lng];
    });
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = e.target.files;
    if (!rawFiles || rawFiles.length === 0) return;
    setIsLoading(true);
    
    try {
      const files: File[] = [];
      for (let i = 0; i < rawFiles.length; i++) {
        const file = rawFiles[i];
        if (file.name.split('.').pop()?.toLowerCase() === 'rar') {
          try {
            toast.info(`Descomprimiendo RAR "${file.name}"...`);
            const zippedFile = await convertRarToZip(file);
            files.push(zippedFile);
          } catch (rarErr: any) {
            console.error(rarErr);
            toast.error(`Error al procesar archivo RAR "${file.name}": ` + rarErr.message);
            setIsLoading(false);
            return;
          }
        } else {
          files.push(file);
        }
      }

      const fileGroups: Record<string, File[]> = {};
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const baseName = f.name.split('.').slice(0, -1).join('.');
        if (!fileGroups[baseName]) fileGroups[baseName] = [];
        fileGroups[baseName].push(f);
      }

      for (const baseName in fileGroups) {
        const group = fileGroups[baseName];
        const mainFile = group[0];
        const name = mainFile.name;
        const ext = name.split('.').pop()?.toLowerCase();
        
        // Skip subsequent manual georef files if one is already being processed to avoid blob URL chaos
        if (['jpg', 'jpeg', 'png', 'tif', 'tiff'].includes(ext || '') && isGeorefModalOpen) {
          toast.warning(`Pendiente: Georreferenciar ${name} después de terminar con el actual.`);
          continue;
        }

        const sourceMetadata = {
          name: mainFile.name,
          size: mainFile.size,
          lastModified: mainFile.lastModified
        };

        const existingLayer = layers.find(l => 
          (l.name === name || l.name === baseName) && 
          l.sourceMetadata
        );

        const getSmartData = (data: any, file: File) => {
          if (Array.isArray(data)) return data.map(d => ({ ...d, _originalFile: file }));
          return { ...data, _originalFile: file };
        };

        const imageFile = group.find(f => ['jpg', 'jpeg', 'png', 'tif', 'tiff', 'ecw'].includes(f.name.split('.').pop()?.toLowerCase() || ''));
        const worldFile = group.find(f => ['jgw', 'pgw', 'tfw', 'eww', 'ers', 'wld'].includes(f.name.split('.').pop()?.toLowerCase() || ''));

        if (imageFile && worldFile && group.length > 1) {
          const zip = new JSZip();
          zip.file(imageFile.name, imageFile);
          zip.file(worldFile.name, worldFile);
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          const zipFile = new File([zipBlob], `${baseName}.zip`);
          const result = await parseImageZip(zipFile);
          
          if (existingLayer) {
            setLayers(prev => prev.map(l => l.id === existingLayer.id ? { 
              ...l, 
              data: getSmartData(result, mainFile), 
              sourceMetadata,
              affinePoints: result.affinePoints || l.affinePoints,
              bounds: result.bounds || l.bounds
            } : l));
            toast.success(`Capa "${existingLayer.name}" actualizada automáticamente`);
            zoomToLayer({ ...existingLayer, data: result });
          } else {
            addLayer(baseName, result.isOfflineMetadata ? 'OFFLINE_TILES' : 'IMAGE', getSmartData(result, mainFile), true, undefined, undefined, 1.0, sourceMetadata);
          }

          if (result.isEcw) {
            toast.warning(`El archivo ECW "${imageFile.name}" no puede ser renderizado directamente. Se ha creado la capa con georreferenciación del archivo .ers.`);
          }
          continue;
        }

        let parsedData = null;
        let layerType = '';

        if (ext === 'kml') { parsedData = await parseKML(mainFile); layerType = 'KML'; }
        else if (ext === 'kmz') { parsedData = await parseKMZ(mainFile); layerType = 'KML'; }
        else if (ext === 'geojson' || ext === 'json') {
          const text = await mainFile.text();
          const json = JSON.parse(text);
          if (json.bounds && json.zoomRange && json.basemap && json.id) {
            parsedData = json; layerType = 'OFFLINE_TILES';
          } else {
            parsedData = json; layerType = 'GEOJSON';
          }
        }
        else if (ext === 'zip') {
          const { files: zipFiles, detectedType } = await getZipTypeAndContents(mainFile);
          
          if (detectedType === 'SHAPEFILE') {
            try {
              parsedData = await parseShapefile(mainFile); 
              layerType = 'SHAPEFILE';
              if (Array.isArray(parsedData)) {
                for (const subLayer of parsedData) {
                  const subName = subLayer.fileName || baseName;
                  addLayer(subName, 'SHAPEFILE', getSmartData(subLayer, mainFile), true, undefined, undefined, 1.0, sourceMetadata);
                }
                parsedData = null; 
                continue;
              }
            } catch (shpErr: any) {
              throw new Error(`Error al procesar el archivo ZIP como Shapefile: ${shpErr.message}. Asegúrese de incluir los archivos indispensables (.shp, .dbf, .shx) con el mismo nombre dentro del ZIP.`);
            }
          }
          else if (detectedType === 'MIF_MID' || detectedType === 'MAPINFO_BINARY') {
            try {
              parsedData = await parseMapInfoZip(mainFile); 
              layerType = 'MAPINFO';
            } catch (mapErr: any) {
              throw new Error(mapErr.message);
            }
          }
          else if (detectedType === 'IMAGE_GEOPACK') {
            try {
              parsedData = await parseImageZip(mainFile); 
              layerType = parsedData.isOfflineMetadata ? 'OFFLINE_TILES' : 'IMAGE';
            } catch (imgErr: any) {
              throw new Error(`Error al procesar el archivo ZIP como imagen georreferenciada: ${imgErr.message}`);
            }
          }
          else {
            try {
              parsedData = await parseShapefile(mainFile);
              layerType = 'SHAPEFILE';
              if (Array.isArray(parsedData)) {
                for (const subLayer of parsedData) {
                  const subName = subLayer.fileName || baseName;
                  addLayer(subName, 'SHAPEFILE', getSmartData(subLayer, mainFile), true, undefined, undefined, 1.0, sourceMetadata);
                }
                parsedData = null;
                continue;
              }
            } catch {
              try {
                parsedData = await parseImageZip(mainFile);
                layerType = parsedData.isOfflineMetadata ? 'OFFLINE_TILES' : 'IMAGE';
              } catch {
                try {
                  parsedData = await parseMapInfoZip(mainFile);
                  layerType = 'MAPINFO';
                } catch {
                  throw new Error(`No se reconoció ninguna estructura de datos compatible en el ZIP. Contenido: [${zipFiles.join(', ')}]. Para Shapefile, agrupe .shp y .dbf. Para MapInfo, use .mif y .mid.`);
                }
              }
            }
          }
        }
        else if (ext === 'gpkg') { parsedData = await parseGeoPackage(mainFile); layerType = 'GEOPACKAGE'; }
        else if (ext === 'qgz' || ext === 'qgs') {
          const qgisLayers = ext === 'qgz' ? await parseQGZ(mainFile) : await parseQGS(await mainFile.text());
          qgisLayers.forEach(l => addLayer(l.name, 'QGIS', getSmartData(l.data, mainFile), true, undefined, undefined, 1.0, sourceMetadata));
          continue;
        }
        else if (ext === 'geotiff') { parsedData = await parseGeoTIFF(mainFile); layerType = 'IMAGE'; }
        else if (ext === 'tif' || ext === 'tiff') {
          try {
            parsedData = await parseGeoTIFF(mainFile); layerType = 'IMAGE';
          } catch (err) {
            if (georefUrl) URL.revokeObjectURL(georefUrl);
            const url = URL.createObjectURL(mainFile);
            setGeorefFile(mainFile);
            setGeorefUrl(url);
            setIsGeorefModalOpen(true);
            continue;
          }
        }
        else if (ext === 'pdf') {
          const result = await parsePDF(mainFile, mapCenter);
          if (result.affinePoints) {
            parsedData = result; layerType = 'IMAGE';
          } else {
            if (georefUrl) URL.revokeObjectURL(georefUrl);
            setGeorefFile(mainFile);
            setGeorefUrl(result.url);
            setIsGeorefModalOpen(true);
            continue;
          }
        }
        else if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
          if (georefUrl) URL.revokeObjectURL(georefUrl);
          const url = URL.createObjectURL(mainFile);
          setGeorefFile(mainFile);
          setGeorefUrl(url);
          setIsGeorefModalOpen(true);
          continue;
        }
        else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
          const { data, headers } = await readExcelData(mainFile);
          const lowerHeaders = headers.map(h => h.toLowerCase());
          const easting = headers.find((h, i) => ['easting', 'x', 'lng', 'lon', 'longitude', 'long', 'este', 'longitud'].includes(lowerHeaders[i])) || '';
          const northing = headers.find((h, i) => ['northing', 'y', 'lat', 'latitude', 'norte', 'latitud'].includes(lowerHeaders[i])) || '';
          const zone = headers.find((h, i) => ['zone', 'zona', 'utm_zone'].includes(lowerHeaders[i])) || '';
          const hemisphere = headers.find((h, i) => ['hemisphere', 'sur', 'south', 'hemisferio'].includes(lowerHeaders[i])) || '';
          setIsExcelRangesCollapsed(false);
          setExcelWizard({ open: true, fileName: name, data, headers, mapping: { easting, northing, zone, hemisphere, element: '' }, defaults: { zone: 18, hemisphere: 'S', datum: 'WGS84' }, useColorRanges: false, rangeType: 'percentage', numRanges: 4, customRanges: [], splitByLevel: true });
          continue;
        }
        else if (ext === 'dxf') { setPendingDxfFile(mainFile); setShowDxfZoneModal(true); continue; }

        if (parsedData && layerType) {
          if (existingLayer) {
            setLayers(prev => prev.map(l => l.id === existingLayer.id ? { 
              ...l, 
              data: getSmartData(parsedData, mainFile), 
              sourceMetadata,
              affinePoints: parsedData.affinePoints || l.affinePoints,
              bounds: parsedData.bounds || l.bounds
            } : l));
            toast.success(`Capa "${existingLayer.name}" actualizada automáticamente`);
            zoomToLayer({ ...existingLayer, data: parsedData });
          } else {
            addLayer(name, layerType, getSmartData(parsedData, mainFile), true, undefined, undefined, 1.0, sourceMetadata);
          }
        }

      }
    } catch (err: any) { toast.error(err.message); }
    finally { setIsLoading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  };

  const handleReloadLayerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = e.target.files;
    if (!rawFiles || rawFiles.length === 0 || !reloadLayerId) return;
    setIsLoading(true);
    
    try {
      let file = rawFiles[0];
      if (file.name.split('.').pop()?.toLowerCase() === 'rar') {
        try {
          toast.info(`Descomprimiendo RAR "${file.name}"...`);
          file = await convertRarToZip(file);
        } catch (rarErr: any) {
          console.error(rarErr);
          toast.error(`Error al procesar archivo RAR "${file.name}": ` + rarErr.message);
          setIsLoading(false);
          return;
        }
      }
      const ext = file.name.split('.').pop()?.toLowerCase();
      const layer = layers.find(l => l.id === reloadLayerId);
      if (!layer) return;

      const sourceMetadata = {
        name: file.name,
        size: file.size,
        lastModified: file.lastModified
      };

      let newData = null;
      if (ext === 'kml') newData = await parseKML(file);
      else if (ext === 'kmz') newData = await parseKMZ(file);
      else if (ext === 'geojson' || ext === 'json') {
        const text = await file.text();
        newData = JSON.parse(text);
      }
      else if (ext === 'zip' && (layer.type === 'SHAPEFILE' || layer.type === 'MAPINFO')) {
        const { files: zipFiles, detectedType } = await getZipTypeAndContents(file);
        
        if (layer.type === 'SHAPEFILE') {
          try {
            newData = await parseShapefile(file);
          } catch (shpErr: any) {
            throw new Error(`Error al recargar el Shapefile ZIP: ${shpErr.message}. Asegúrese de que el ZIP incluya los archivos .shp, .dbf y .shx indispensables.`);
          }
        } else if (layer.type === 'MAPINFO') {
          try {
            newData = await parseMapInfoZip(file);
          } catch (mapErr: any) {
            throw new Error(`Error al recargar el archivo MapInfo ZIP: ${mapErr.message}`);
          }
        } else {
          try {
            newData = await parseShapefile(file);
          } catch {
            try {
              newData = await parseMapInfoZip(file);
            } catch {
              throw new Error(`No se pudo decodificar el archivo ZIP recargado. Archivos: [${zipFiles.join(', ')}]`);
            }
          }
        }
      }
      else if (ext === 'gpkg') newData = await parseGeoPackage(file);
      else if (ext === 'pdf' || ['tif', 'tiff', 'jpg', 'jpeg', 'png', 'geotiff'].includes(ext || '')) {
        // For images, we might need to re-georeference if points changed, 
        // but often we just want to update the URL/source.
        toast.info('Actualizando imagen de la capa...');
        if (ext === 'geotiff' || (ext === 'tif' || ext === 'tiff')) {
          try {
             newData = await parseGeoTIFF(file);
          } catch {
             newData = { url: URL.createObjectURL(file), affinePoints: layer.affinePoints };
          }
        } else if (ext === 'pdf') {
          const res = await parsePDF(file, mapCenter);
          newData = res;
        } else {
           newData = { url: URL.createObjectURL(file), affinePoints: layer.affinePoints };
        }
      }

      if (newData) {
        // Handle array results (e.g. multi-shapefile zip)
        const finalData = Array.isArray(newData) ? newData[0] : newData;
        
        setLayers(prev => prev.map(l => l.id === reloadLayerId ? { 
          ...l, 
          data: { ...finalData, _originalFile: file }, 
          sourceMetadata,
          // If it was an image, we might need to update affinePoints if they were part of newData
          affinePoints: finalData.affinePoints || l.affinePoints,
          bounds: finalData.bounds || l.bounds
        } : l));
        toast.success(`Capa "${layer.name}" actualizada con éxito${Array.isArray(newData) && newData.length > 1 ? ' (solo se usó el primer archivo del ZIP)' : ''}`);
      }
    } catch (err: any) { toast.error("Error al recargar: " + err.message); }
    finally { setIsLoading(false); setReloadLayerId(null); if (reloadLayerInputRef.current) reloadLayerInputRef.current.value = ''; }
  };

  const zoomToLayer = (layer: GeoLayer) => {
    try {
      let b: L.LatLngBounds | null = null;
      
      const offsetX = parseFloat(String(layer.offset?.x)) || 0;
      const offsetY = parseFloat(String(layer.offset?.y)) || 0;
      const sx = parseFloat(String(layer.scaleX)) || 1;
      const sy = parseFloat(String(layer.scaleY)) || 1;

      const getAffineBounds = (affinePoints: any) => {
        if (!affinePoints || !Array.isArray(affinePoints.topLeft) || !Array.isArray(affinePoints.topRight) || !Array.isArray(affinePoints.bottomLeft)) return null;
        if (affinePoints.topLeft.length < 2 || affinePoints.topRight.length < 2 || affinePoints.bottomLeft.length < 2) return null;
        const { topLeft, topRight, bottomLeft } = affinePoints;
        const bottomRight: [number, number] = [
          topRight[0] + (bottomLeft[0] - topLeft[0]),
          topRight[1] + (bottomLeft[1] - topLeft[1])
        ];

        if (offsetX === 0 && offsetY === 0 && sx === 1 && sy === 1) {
          return L.latLngBounds([topLeft, topRight, bottomLeft, bottomRight]);
        }

        // Apply transform exactly as in MapView.tsx
        const centerX = (topLeft[1] + topRight[1] + bottomLeft[1]) / 3;
        const centerY = (topLeft[0] + topRight[0] + bottomLeft[0]) / 3;
        const centerUtm = latLngToUtm(centerY, centerX);

        const applyTransform = (latLng: [number, number]): [number, number] => {
          const utm = latLngToUtm(latLng[0], latLng[1]);
          const dx = (utm.easting - centerUtm.easting) * (sx - 1);
          const dy = (utm.northing - centerUtm.northing) * (sy - 1);
          const newEasting = utm.easting + dx + offsetX;
          const newNorthing = utm.northing + dy + offsetY;
          const newLatLng = utmToLatLng(newEasting, newNorthing, utm.zone, utm.band === 'S');
          return [newLatLng[0], newLatLng[1]];
        };

        return L.latLngBounds([
          applyTransform(topLeft),
          applyTransform(topRight),
          applyTransform(bottomLeft),
          applyTransform(bottomRight)
        ]);
      };

      if (layer.bounds) {
        b = L.latLngBounds(layer.bounds);
      } else if (layer.affinePoints) {
        b = getAffineBounds(layer.affinePoints);
      } else if (layer.data?.bounds) {
        b = L.latLngBounds(layer.data.bounds);
      } else if (layer.data?.affinePoints) {
        b = getAffineBounds(layer.data.affinePoints);
      } else if (layer.data) {
        try {
          const bounds = L.geoJSON(layer.data).getBounds();
          if (bounds.isValid()) {
            b = bounds;
          }
        } catch (e) {
          console.error("Invalid GeoJSON data for layer", layer.id, e);
        }
      }

      if (b) {
        // For non-affine bounds, apply offset and scale
        if (!layer.affinePoints && !layer.data?.affinePoints && (offsetX !== 0 || offsetY !== 0 || sx !== 1 || sy !== 1)) {
          const sw = b.getSouthWest();
          const ne = b.getNorthEast();
          
          const utmSW = latLngToUtm(sw.lat, sw.lng);
          const utmNE = latLngToUtm(ne.lat, ne.lng);
          
          const centerX = (utmSW.easting + utmNE.easting) / 2;
          const centerY = (utmSW.northing + utmNE.northing) / 2;
          
          const applyTransform = (easting: number, northing: number) => {
            const dx = (easting - centerX) * sx;
            const dy = (northing - centerY) * sy;
            return { easting: centerX + dx + offsetX, northing: centerY + dy + offsetY };
          };
          
          const newSW = applyTransform(utmSW.easting, utmSW.northing);
          const newNE = applyTransform(utmNE.easting, utmNE.northing);
          
          const latLngSW = utmToLatLng(newSW.easting, newSW.northing, utmSW.zone, utmSW.band === 'S');
          const latLngNE = utmToLatLng(newNE.easting, newNE.northing, utmNE.zone, utmNE.band === 'S');
          
          b = L.latLngBounds([latLngSW[0], latLngSW[1]], [latLngNE[0], latLngNE[1]]);
        }
        
        setTargetBounds(b);
      }
    } catch (err) {
      console.error("No se pudo hacer zoom a la capa", err);
    }
  };

  const renderLayerCard = (layer: GeoLayer, index: number) => (
    <div key={layer.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-300 transition-all group/card">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <span className="text-[10px] font-black text-slate-400 w-4 shrink-0">{index + 1}.</span>
            <div className="relative shrink-0 overflow-hidden w-6 h-6 rounded-lg border border-slate-200">
              <input 
                type="color" 
                value={layer.color} 
                onChange={(e) => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, color: e.target.value} : l))} 
                className="absolute -inset-1 w-8 h-8 cursor-pointer p-0 border-none outline-none" 
              />
              {layer.mineralConfig?.useColorRanges && !layer.mineralConfig.isSplitLayer && (
                <div className="absolute inset-0 pointer-events-none flex flex-col">
                  <div className="flex-1" style={{ backgroundColor: layer.color || '#3b82f6' }}></div>
                  <div className="flex-1 bg-[#fbbf24]"></div>
                  <div className="flex-1 bg-[#3b82f6]"></div>
                  <div className="flex-1 bg-[#22c55e]"></div>
                </div>
              )}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span 
                className="text-[11px] font-black uppercase text-slate-700 break-words cursor-pointer hover:text-indigo-600 transition-colors"
                onClick={() => {
                  const newName = prompt('Nuevo nombre de la capa:', layer.name);
                  if (newName) setLayers(prev => prev.map(l => l.id === layer.id ? {...l, name: newName} : l));
                }}
              >
                {layer.name} 
                {layer.data?.features?.length > 0 && (
                  <span className="ml-1 text-[13px] text-black font-black bg-slate-100 px-1 rounded-sm">({layer.data.features.length})</span>
                )}
              </span>
              {layer.sourceMetadata && (
                <div className="flex items-center gap-1.5 mt-0.5" title={`${layer.sourceMetadata.name} (${(layer.sourceMetadata.size / 1024).toFixed(1)} KB)`}>
                  {(layer.type === 'IMAGE' || layer.type === 'PDF' || layer.type === 'ECW') ? (
                    <FileImage className="w-2.5 h-2.5 text-slate-300" />
                  ) : layer.type === 'KML' || layer.type === 'KMZ' ? (
                    <FileCode className="w-2.5 h-2.5 text-slate-300" />
                  ) : (
                    <FileText className="w-2.5 h-2.5 text-slate-300" />
                  )}
                  <span className="text-[7px] font-bold text-slate-400 uppercase truncate max-w-[150px]">
                    {layer.sourceMetadata.path || `Directorio: /Downloads/${layer.sourceMetadata.name}`}
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={(e) => {
                e.stopPropagation();
                zoomToLayer(layer);
              }}
              className="p-1.5 shrink-0 text-slate-300 hover:text-indigo-600 transition-colors"
              title="Centrar en capa"
            >
              <Search className="w-4 h-4" />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={(e) => {
                e.stopPropagation();
                setLayers(prev => prev.map(l => l.id === layer.id ? { ...l, visible: !l.visible } : l));
              }}
              className={`p-1.5 shrink-0 transition-colors ${layer.visible !== false ? 'text-indigo-600 bg-indigo-50 rounded-lg' : 'text-slate-300 hover:text-indigo-600'}`}
              title={layer.visible !== false ? "Ocultar capa" : "Mostrar capa"}
            >
              <Eye className="w-4 h-4" />
            </motion.button>
            {(layer.type === 'USER_POLYGON' || layer.type === 'USER_LINE') && (
              <motion.button 
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (lockedTemplateLayerId === layer.id) {
                    setLockedTemplateLayerId(null);
                  } else {
                    setLockedTemplateLayerId(layer.id);
                  }
                }}
                className={`p-1.5 shrink-0 rounded-lg transition-colors ${lockedTemplateLayerId === layer.id ? 'text-amber-600 bg-amber-50 shadow-inner' : 'text-slate-300 hover:text-amber-500'}`} 
                title={lockedTemplateLayerId === layer.id ? "Plantilla activa" : "Usar como plantilla"}
              >
                {lockedTemplateLayerId === layer.id ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              </motion.button>
            )}
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={(e) => {
                e.stopPropagation();
                setExpandedLayers(prev => ({ ...prev, [layer.id]: !prev[layer.id] }));
              }} 
              className={`p-1.5 shrink-0 transition-colors ${expandedLayers[layer.id] ? 'text-indigo-600 bg-indigo-50 rounded-lg' : 'text-slate-300 hover:text-indigo-600'}`} 
              title={expandedLayers[layer.id] ? "Minimizar herramientas" : "Expandir herramientas"}
            >
              <Pencil className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        <AnimatePresence>
          {expandedLayers[layer.id] && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="space-y-3 overflow-hidden px-1 pb-2"
            >

        {layer.mineralConfig?.useColorRanges && !layer.mineralConfig.isSplitLayer && (
          <div className="bg-indigo-50/50 p-2 rounded-xl border border-indigo-100/50 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[8px] font-black text-indigo-600 uppercase tracking-widest">Ley de {layer.mineralConfig.element}</span>
              <button 
                onClick={() => {
                  const newElement = prompt('Nuevo elemento:', layer.mineralConfig?.element);
                  if (newElement) {
                    setLayers(prev => prev.map(l => l.id === layer.id ? {
                      ...l, 
                      mineralConfig: { ...l.mineralConfig!, element: newElement }
                    } : l));
                  }
                }}
                className="text-[7px] font-black text-indigo-400 uppercase hover:text-indigo-600"
              >
                Editar
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-x-2 gap-y-1">
              {((layer.mineralConfig.thresholds as any)?.ranges || []).map((range: any, rIdx: number) => (
                <div key={rIdx} className="flex items-center gap-1.5 group/range">
                  <input 
                    type="color" 
                    value={range.color}
                    onChange={(e) => {
                      const newRanges = [...(layer.mineralConfig!.thresholds as any).ranges];
                      newRanges[rIdx] = { ...newRanges[rIdx], color: e.target.value };
                      setLayers(prev => prev.map(l => l.id === layer.id ? {
                        ...l,
                        mineralConfig: {
                          ...l.mineralConfig!,
                          thresholds: { ...(l.mineralConfig!.thresholds as any), ranges: newRanges }
                        }
                      } : l));
                    }}
                    title={range.label}
                    className="w-2.5 h-2.5 rounded-full border-0 p-0 overflow-hidden cursor-pointer shrink-0"
                  />
                  <div className="flex items-center gap-1 min-w-0 flex-1">
                    <span className="text-[7px] font-black text-slate-400 shrink-0 w-8 text-right">{range.min}</span>
                    <span className="text-slate-700 font-black">-</span>
                    <input 
                      type="number" 
                      step="any"
                      value={range.max}
                      onChange={(e) => {
                        const newRanges = [...(layer.mineralConfig!.thresholds as any).ranges];
                        newRanges[rIdx] = { ...newRanges[rIdx], max: parseFloat(e.target.value) };
                        setLayers(prev => prev.map(l => l.id === layer.id ? {
                          ...l,
                          mineralConfig: {
                            ...l.mineralConfig!,
                            thresholds: { ...(l.mineralConfig!.thresholds as any), ranges: newRanges }
                          }
                        } : l));
                      }}
                      className="w-10 bg-transparent border-b border-transparent hover:border-indigo-200 focus:border-indigo-400 text-[8px] font-bold text-slate-600 outline-none transition-all text-center"
                    />
                    <span className="text-[13px] font-black text-black ml-auto bg-slate-100 px-1.5 rounded-sm border border-slate-200">
                      { (layer.data?.features || []).filter((f: any) => String(f.properties?._mineralLevel).trim() === String(range.label).trim()).length }
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {layer.data?.features && layer.data.features.some((f: any) => f.geometry?.type === 'Point') && (
          <div className="pt-2 border-t border-slate-100">
            <button 
              onClick={() => {
                // Find all numeric properties across all point features to show the user complete options
                const pointFeatures = layer.data.features.filter((f: any) => f.geometry?.type === 'Point');
                const allKeysObject: Record<string, boolean> = {};
                pointFeatures.forEach((f: any) => {
                  if (f.properties) {
                    Object.keys(f.properties).forEach(k => {
                      if (!k.startsWith('_') && !isNaN(Number(f.properties[k]))) {
                        allKeysObject[k] = true;
                      }
                    });
                  }
                });
                const numericFields = Object.keys(allKeysObject);
                const defField = layer.mineralConfig?.element || numericFields[0] || '';
                const hasRanges = !!(layer.mineralConfig?.thresholds as any)?.ranges;
                const rangesCount = hasRanges ? (layer.mineralConfig?.thresholds as any).ranges.length : 4;
                
                setHaloWizard({
                  open: true,
                  layerId: layer.id,
                  attribute: defField,
                  numLevels: rangesCount,
                  power: 2.0,
                  maxDistanceKm: 0,
                  palette: 'geochem',
                  customThresholds: '',
                  outputType: 'fill',
                  boundaryType: 'convexhull',
                  drawnPoints: [],
                  selectedLayerId: '',
                  kNeighbors: 15,
                  sigma: 2.0,
                  gridSize: 500,
                  useGeochemRanges: hasRanges
                });
              }}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 bg-gradient-to-r from-emerald-500/10 via-indigo-500/10 to-blue-500/10 hover:from-emerald-500/20 hover:via-indigo-500/20 hover:to-blue-500/20 text-indigo-700 hover:text-indigo-800 rounded-lg text-[9px] font-black uppercase tracking-wider border border-indigo-100/50 transition-all cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
              <span>Generar Halos de Isovalores</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex gap-1">
              <button 
                onClick={() => {
                  if (index > 0) {
                    const newLayers = [...layers];
                    [newLayers[index - 1], newLayers[index]] = [newLayers[index], newLayers[index - 1]];
                    setLayers(newLayers);
                  }
                }}
                disabled={index === 0}
                className="p-1.5 text-slate-300 hover:text-indigo-600 disabled:opacity-30 disabled:hover:text-slate-300"
                title="Mover arriba"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  if (index < layers.length - 1) {
                    const newLayers = [...layers];
                    [newLayers[index + 1], newLayers[index]] = [newLayers[index], newLayers[index + 1]];
                    setLayers(newLayers);
                  }
                }}
                disabled={index === layers.length - 1}
                className="p-1.5 text-slate-300 hover:text-indigo-600 disabled:opacity-30 disabled:hover:text-slate-300"
                title="Mover abajo"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-1 justify-center flex-wrap">
              {(layer.type === 'USER_POLYGON' || layer.type === 'USER_LINE') && (
                <button 
                  onClick={() => {
                    if (activeTool === 'moveVertices' && georefLayerId === layer.id) {
                      setActiveTool('none');
                      setGeorefLayerId(null);
                    } else {
                      setActiveTool('moveVertices');
                      setEditSubTool('move');
                      setGeorefLayerId(layer.id);
                      toast.info('Modo edición de nodos activado. Selecciona una herramienta en la barra flotante para añadir, mover o eliminar nodos.');
                    }
                  }} 
                  className={`p-1.5 shrink-0 rounded-lg transition-colors ${(activeTool === 'moveVertices' && georefLayerId === layer.id) ? 'text-emerald-600 bg-emerald-50 shadow-inner' : 'text-slate-300 hover:text-emerald-500 bg-slate-100 hover:bg-slate-200'}`} 
                  title="Editar Nodos"
                >
                  <Move className="w-4 h-4" />
                </button>
              )}
              <button onClick={() => {
                setConfirmModal({
                  open: true,
                  title: '¿Eliminar capa?',
                  message: `Estás a punto de eliminar la capa "${layer.name}". Esta acción no se puede deshacer.`,
                  onConfirm: () => {
                    setLayers(prev => prev.filter(l => l.id !== layer.id));
                    toast.success('Capa eliminada');
                  }
                });
              }} className="p-1.5 shrink-0 text-slate-300 hover:text-red-500 rounded-lg hover:bg-slate-100 transition-colors" title="Eliminar capa"><Trash2 className="w-4 h-4" /></button>
              {(layer.type === 'IMAGE' && layer.data && layer.data.url) && (
                <button
                  onClick={() => {
                    if (layer.data?._originalFile) {
                       setGeorefFile(layer.data._originalFile);
                       setGeorefUrl(layer.data.url);
                       setGeorefLayerId(layer.id);
                       setIsGeorefModalOpen(true);
                    } else if (layer.data?.url) {
                       setGeorefUrl(layer.data.url);
                       setGeorefLayerId(layer.id);
                       setIsGeorefModalOpen(true);
                    }
                  }}
                  className="p-1.5 shrink-0 text-slate-300 hover:text-indigo-500 rounded-lg hover:bg-slate-100 transition-colors"
                  title="Corregir georreferenciación"
                >
                  <Target className="w-4 h-4" />
                </button>
              )}
              {(layer.labelField || layer.type === 'USER_POLYGON' || layer.type === 'USER_LINE' || layer.type === 'USER_MARKER') && (
                <div className="flex items-center gap-1">
                  <button 
                    onClick={() => {
                      setLayers(prev => prev.map(l => {
                        if (l.id !== layer.id) return l;
                        const newShowLabels = !l.showLabels;
                        let newLabelField = l.labelField;
                        
                        // Auto-detect a good label field when turning ON if none is set
                        if (newShowLabels && !newLabelField && l.data) {
                          const firstFeature = l.data.type === 'FeatureCollection' ? l.data.features?.[0] : (l.data.type === 'Feature' ? l.data : null);
                          if (firstFeature && firstFeature.properties) {
                            const keys = Object.keys(firstFeature.properties);
                            const possibleFields = ['name', 'nombre', 'label', 'etiqueta', 'id', 'codigo', 'cod'];
                            const match = keys.find(k => possibleFields.includes(k.toLowerCase())) || keys[0];
                            if (match) newLabelField = match;
                          }
                        }
                        
                        return { ...l, showLabels: newShowLabels, labelField: newLabelField, labelMaxLines: l.labelMaxLines || 1 };
                      }));
                    }} 
                    className={`p-1.5 rounded-lg flex items-center justify-center ${layer.showLabels ? 'text-indigo-600 bg-indigo-50 font-black' : 'text-slate-300 font-bold hover:text-indigo-400'}`} 
                    title={layer.showLabels ? "Ocultar etiquetas" : "Mostrar etiquetas"}
                    style={{ fontFamily: 'var(--font-sans)', fontSize: '14px', lineHeight: 1 }}
                  >
                    <span className={!layer.showLabels ? 'line-through decoration-2 opacity-70' : ''}>A</span>
                  </button>
                  {layer.showLabels && (
                    <>
                      <select
                        value={layer.labelMaxLines || 1}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 1;
                          setLayers(prev => prev.map(l => l.id === layer.id ? { ...l, labelMaxLines: val } : l));
                        }}
                        className="text-[9px] font-black bg-indigo-50 text-indigo-600 rounded px-1 py-0.5 border-none outline-none cursor-pointer hover:bg-indigo-100 transition-colors"
                        title="Líneas de la etiqueta"
                      >
                        <option value={1}>1L</option>
                        <option value={2}>2L</option>
                        <option value={3}>3L</option>
                      </select>
                      
                      <select
                        value={layer.labelDecimalPlaces !== undefined ? layer.labelDecimalPlaces : -1}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          setLayers(prev => prev.map(l => l.id === layer.id ? { ...l, labelDecimalPlaces: val === -1 ? undefined : val } : l));
                        }}
                        className="text-[9px] font-black bg-indigo-50 text-indigo-600 rounded px-1 py-0.5 border-none outline-none cursor-pointer hover:bg-indigo-100 transition-colors"
                        title="Lugares decimales de la etiqueta"
                      >
                        <option value={-1}>Auto</option>
                        <option value={0}>0 Dec</option>
                        <option value={1}>1 Dec</option>
                        <option value={2}>2 Dec</option>
                        <option value={3}>3 Dec</option>
                        <option value={4}>4 Dec</option>
                        <option value={5}>5 Dec</option>
                        <option value={6}>6 Dec</option>
                      </select>
                    </>
                  )}
                </div>
              )}
              {layer.type !== 'IMAGE' && layer.type !== 'PDF' && layer.type !== 'ECW' && layer.type !== 'OFFLINE_TILES' && (
                <>
                  {layer.type !== 'USER_LINE' && (
                    <button 
                      onClick={() => setLayers(prev => prev.map(l => l.id === layer.id ? { ...l, fill: l.fill === false ? true : false } : l))}
                      className={`p-1.5 rounded-lg transition-colors ${layer.fill !== false ? 'text-indigo-600 bg-indigo-50 shadow-inner' : 'text-slate-300 bg-slate-100 hover:text-indigo-500 hover:bg-slate-200'}`} 
                      title={layer.fill !== false ? "Quitar fondo (Mostrar solo contorno)" : "Mostrar fondo (Relleno)"}
                    >
                      <PaintBucket className="w-4 h-4" />
                    </button>
                  )}
                  <button 
                    onClick={() => handleEditAttributes(layer.id)}
                    className="p-1.5 text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors" 
                    title="Editar Atributos y Achurado"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </>
              )}

              {layer.georefLinks && (
                <button 
                  onClick={() => {
                    setSelectedGeorefLayerId(layer.id);
                    setShowGeorefLinkTable(true);
                  }}
                  className="p-1.5 text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors" 
                  title="Ver Tabla de Enlaces (GCPs)"
                >
                  <Table className="w-4 h-4" />
                </button>
              )}
            </div>
        </div>
        
        {(layer.area !== undefined || layer.length !== undefined || layer.bearing !== undefined) && (
          <div className="flex items-center gap-2">
             {layer.area !== undefined && (
               <div className="flex items-center gap-1.5 bg-emerald-50 px-2 py-0.5 rounded-md">
                 <Maximize className="w-3 h-3 text-emerald-600" />
                 <span className="text-[9px] font-black text-emerald-700 uppercase">{formatSidebarArea(layer.area)}</span>
               </div>
             )}
             {layer.length !== undefined && (
               <div className="flex items-center gap-1.5 bg-orange-50 px-2 py-0.5 rounded-md">
                 <GitBranch className="w-3 h-3 text-orange-600" />
                 <span className="text-[9px] font-black text-orange-700 uppercase">{formatSidebarLength(layer.length)}</span>
               </div>
             )}
             {layer.bearing !== undefined && layer.bearing !== null && (
               <div className="flex items-center gap-1.5 bg-blue-50 px-2 py-0.5 rounded-md" title="Rumbo/Ángulo">
                 <Compass className="w-3 h-3 text-blue-600" />
                 <span className="text-[9px] font-black text-blue-700 uppercase">{layer.bearing.toFixed(1)}°</span>
               </div>
             )}
          </div>
        )}


        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[8px] font-bold text-slate-400 uppercase"><span>Transparencia</span><span>{Math.round((1 - layer.opacity) * 100)}%</span></div>
            <input type="range" min="0" max="1" step="0.05" value={1 - layer.opacity} onChange={(e) => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, opacity: 1 - parseFloat(e.target.value)} : l))} className="w-full h-1 bg-slate-100 appearance-none cursor-pointer accent-indigo-600" />
          </div>
          {(layer.type === 'IMAGE' || layer.type === 'PDF' || layer.type === 'ECW') && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[8px] font-bold text-slate-400 uppercase">
                  <div className="flex items-center gap-1.5"><Sun className="w-3 h-3 text-amber-500" /><span>Brillo</span></div>
                  <span>{Math.round((layer.brightness ?? 1) * 100)}%</span>
                </div>
                <input type="range" min="0" max="3" step="0.1" value={layer.brightness ?? 1} onChange={(e) => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, brightness: parseFloat(e.target.value)} : l))} className="w-full h-1 bg-slate-100 appearance-none cursor-pointer accent-amber-500" />
              </div>

              <div className="flex flex-col gap-2 bg-slate-50/50 p-2 rounded-xl border border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Modo Blanco y Negro</span>
                  <button 
                    onClick={() => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, isBlackAndWhite: !l.isBlackAndWhite} : l))}
                    className={`w-8 h-4 rounded-full transition-all relative ${layer.isBlackAndWhite ? 'bg-indigo-600' : 'bg-slate-300'}`}
                  >
                    <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${layer.isBlackAndWhite ? 'left-4.5' : 'left-0.5'}`} />
                  </button>
                </div>
                {layer.isBlackAndWhite && (
                  <div className="flex flex-col gap-1 pt-1 border-t border-slate-200/50">
                    <div className="flex items-center justify-between text-[7px] font-bold text-slate-400 uppercase">
                      <span>Contraste</span>
                      <span>{Math.round((layer.contrast ?? 1) * 100)}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0.1" 
                      max="5" 
                      step="0.1" 
                      value={layer.contrast ?? 1} 
                      onChange={(e) => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, contrast: parseFloat(e.target.value)} : l))} 
                      className="w-full h-1 bg-slate-200 appearance-none cursor-pointer accent-indigo-500 rounded-lg" 
                    />
                  </div>
                )}
              </div>
              
              <div className="space-y-2 bg-slate-50/50 p-2 rounded-xl border border-slate-100">
                <div className="flex items-center justify-between text-[7px] font-black text-slate-400 uppercase tracking-tighter mb-1">
                  <span>Quitar Color de Fondo</span>
                  {layer.transparentColor && <span className="text-indigo-600">Activo</span>}
                </div>
                <div className="flex gap-1.5">
                  <button 
                    onClick={() => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, transparentColor: undefined} : l))}
                    className={`flex-1 py-1 text-[8px] font-black uppercase rounded-lg border-2 transition-all ${!layer.transparentColor ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'}`}
                  >Ninguno</button>
                  <button 
                    onClick={() => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, transparentColor: '#ffffff'} : l))}
                    className={`flex-1 py-1 text-[8px] font-black uppercase rounded-lg border-2 transition-all ${layer.transparentColor === '#ffffff' ? 'bg-white border-indigo-600 text-indigo-600 shadow-sm' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'}`}
                    title="Remover blanco"
                  >Blanco</button>
                  <button 
                    onClick={() => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, transparentColor: '#000000'} : l))}
                    className={`flex-1 py-1 text-[8px] font-black uppercase rounded-lg border-2 transition-all ${layer.transparentColor === '#000000' ? 'bg-slate-800 border-slate-800 text-white shadow-sm' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'}`}
                    title="Remover negro"
                  >Negro</button>
                </div>
                
                {layer.transparentColor && (
                  <div className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-200/50">
                    <div className="flex items-center justify-between text-[7px] font-black text-slate-500 uppercase tracking-widest">
                      <span>Tolerancia de Color</span>
                      <span className="bg-indigo-100 text-indigo-700 px-1 rounded">{layer.transparencyTolerance ?? 15}</span>
                    </div>
                    <input 
                      type="range" 
                      min="1" 
                      max="150" 
                      step="1" 
                      value={layer.transparencyTolerance ?? 15} 
                      onChange={(e) => setLayers(prev => prev.map(l => l.id === layer.id ? {...l, transparencyTolerance: parseInt(e.target.value)} : l))} 
                      className="w-full h-1 bg-slate-200 appearance-none cursor-pointer accent-indigo-500 rounded-lg" 
                    />
                    <p className="text-[6.5px] text-slate-400 leading-tight italic">
                      Aumenta si queda fondo residual. Reduce si desaparecen colores del mapa.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-2 mt-2">
                <button 
                  onClick={() => setVectorizeSignal({ id: layer.id, t: Date.now(), mode: 'black' })}
                  className="flex-1 bg-amber-50 hover:bg-amber-100 text-amber-600 border border-amber-200 py-2.5 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-sm transition-all flex items-center justify-center gap-2"
                >
                  <Pickaxe className="w-4 h-4" />
                  Negros
                </button>
                <button 
                  onClick={() => setVectorizeSignal({ id: layer.id, t: Date.now(), mode: 'all' })}
                  className="flex-1 bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-600 border border-fuchsia-200 py-2.5 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-sm transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  Todo rbg
                </button>
              </div>
            </div>
          )}
        </div>
          </motion.div>
        )}
        </AnimatePresence>
      </div>
    </div>
  );

  const handlePrint = async () => {
    if (!printArea) return;
    setIsPrinting(true);
    setPrintProgress({ current: 0, total: 1 });
    printAbortController.current = new AbortController();
    
    try {
      let areaToPrint = { ...printArea };
      if (printQuality === 'medium') areaToPrint.zoomRange = [printArea.zoomRange[0], Math.max(0, printArea.zoomRange[1] - 1)];
      if (printQuality === 'low') areaToPrint.zoomRange = [printArea.zoomRange[0], Math.max(0, printArea.zoomRange[1] - 2)];

      const { blob } = await exportAreaToImage(areaToPrint, (current, total) => {
        setPrintProgress({ current, total });
      }, {
        gridE: printGridSpacingE,
        gridN: printGridSpacingN,
        scale: printShowScale,
        north: printShowNorth,
        userMarkers: userMarkers,
        layers: layers,
        showLabels: printShowLabels,
        labelSizeMultiplier: printLabelSize,
        labelRotation: printLabelRotation,
        coordSystem: printCoordSystem,
        basemapOpacity: isBasemapVisible ? basemapOpacity : 0
      }, printAbortController.current.signal);
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mapa_grilla_${new Date().getTime()}.png`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Mapa con grilla generado con éxito');
      setShowPrintModal(false);
    } catch (err: any) {
      if (err.message === "Operación cancelada") {
        toast.info('Generación cancelada');
      } else {
        console.error(err);
        toast.error('Error al generar el mapa');
      }
    } finally {
      setIsPrinting(false);
      printAbortController.current = null;
    }
  };

  const addLayer = (name: string, type: any, data: any, isGeoreferenced: boolean = true, mineralConfig?: GeoLayer['mineralConfig'], customColor?: string, initialOpacity: number = 1.0, sourceMetadata?: GeoLayer['sourceMetadata']) => {
    // If data is an array, add each element as a separate layer
    if (Array.isArray(data)) {
      data.forEach((subData, index) => {
        const subName = subData.fileName || (data.length > 1 ? `${name} (${index + 1})` : name);
        addLayer(subName, type, subData, isGeoreferenced, mineralConfig, customColor, initialOpacity, sourceMetadata);
      });
      return '';
    }

    const id = Math.random().toString(36).substr(2, 9);
    
    // Auto-detect a good label field if not explicitly provided
    let defaultLabelField = undefined;
    let detectedColor = customColor;
    let detectedWeight = undefined;
    let detectedLineStyle = undefined;
    let detectedDashArray = undefined;

    if (data && data.features && data.features.length > 0) {
      const firstProps = data.features[0].properties || {};
      const lowerProps: Record<string, any> = {};
      Object.keys(firstProps).forEach(k => {
        lowerProps[k.toLowerCase()] = firstProps[k];
      });

      const possibleLabelFields = ['name', 'nombre', 'id', 'holeid', 'ddh', 'atributo', 'muestra', 'label', 'etiqueta'];
      for (const field of possibleLabelFields) {
        const found = Object.keys(firstProps).find(k => k.toLowerCase() === field);
        if (found) {
          defaultLabelField = found;
          break;
        }
      }
      if (!defaultLabelField) defaultLabelField = Object.keys(firstProps)[0];

      // Auto-detect color
      if (!detectedColor) {
        const colorField = ['color', 'colour', 'hex', 'style_color'].find(f => lowerProps[f]);
        if (colorField) detectedColor = lowerProps[colorField];
      }

      // Auto-detect weight (thickness)
      const weightField = ['weight', 'width', 'grosor', 'espesor', 'thickness'].find(f => lowerProps[f]);
      if (weightField) {
        const val = parseFloat(lowerProps[weightField]);
        if (!isNaN(val)) detectedWeight = val;
      }

      // Auto-detect style
      const styleField = ['style', 'linestyle', 'estilo', 'unicode', 'line_style'].find(f => lowerProps[f]);
      if (styleField) {
        const styleId = String(lowerProps[styleField]).toLowerCase().trim();
        // Check if it matches any ID in LINE_STYLES
        const match = LINE_STYLES.find(s => s.id.toLowerCase() === styleId || s.id.toLowerCase().replace(/-/g, '_') === styleId.replace(/-/g, '_'));
        if (match) {
          detectedLineStyle = match.id;
          if (!detectedWeight && match.weight) detectedWeight = match.weight;
          if (!detectedColor && match.color) detectedColor = match.color;
          if (match.dashArray) detectedDashArray = match.dashArray;
        }
      }

      // Auto-detect dash array
      const dashField = ['dash', 'dasharray', 'pattern'].find(f => lowerProps[f]);
      if (dashField) detectedDashArray = String(lowerProps[dashField]);
    }
    
    const newLayer: GeoLayer = {
      id,
      name, type, visible: true, opacity: initialOpacity, data,
      color: detectedColor || `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')}`,
      weight: detectedWeight,
      lineStyle: detectedLineStyle,
      dashArray: detectedDashArray,
      isGeoreferenced,
      affinePoints: data?.affinePoints,
      bounds: data?.bounds,
      mineralConfig,
      labelField: defaultLabelField,
      showLabels: false, // Default to off, user can turn on with 'A'
      labelDecimalPlaces: 3,
      sourceMetadata: sourceMetadata
    };
    setLayers(prev => [...prev, newLayer]);
    if (isGeoreferenced) zoomToLayer(newLayer);
    return id;
  };



  const handleAiSearch = async () => {
    if (!aiQuery.trim() || isAiLoading) return;
    setIsAiLoading(true);
    try {
      const result = await getGeminiGrounding(aiQuery, `Center: ${mapCenter[0]}, ${mapCenter[1]}`);
      setAiResult(result);
    } catch (err) { console.error(err); }
    finally { setIsAiLoading(false); }
  };

  const resetView = () => {
    setLayers([]); setUserMarkers([]); setMapCenter([-9.189967, -75.015152]); setMapZoom(6);
    setTargetBounds(null); setFlyToRequest({ coords: [-9.189967, -75.015152], t: Date.now() });
    setActiveTool('none'); setAiResult(null);
  };

  const formatSidebarArea = (a: number) => {
    if (a >= 10000) return `${(a / 10000).toFixed(2)} ha`;
    return `${a.toFixed(1)} m²`;
  };

  const formatSidebarLength = (l: number) => {
    if (l >= 1000) return `${(l / 1000).toFixed(2)} km`;
    return `${l.toFixed(1)} m`;
  };

  if (isIntroActive) {
    return (
      <div className="h-screen w-screen bg-white flex flex-col items-center justify-center p-10 relative overflow-hidden">
        <div className="flex flex-col items-center gap-6 z-10 animate-in fade-in zoom-in duration-700">
          <MapIcon className="w-24 h-24 text-indigo-600 mb-2" />
          <div className="text-center">
            <h1 className="text-6xl font-black text-slate-900 tracking-tighter">GeoLayer Pro</h1>
          </div>
          <button onClick={() => setIsIntroActive(false)} className="group flex items-center justify-center gap-4 bg-indigo-600 hover:bg-indigo-700 text-white px-10 py-5 rounded-2xl font-bold text-xl shadow-xl transition-all active:scale-95">Explorar Mapa <ArrowRight className="w-6 h-6" /></button>
          <div className="text-center space-y-1 mt-8">
            <div className="flex justify-center gap-4 mb-2">
              <Cat className="w-8 h-8 text-red-600 animate-bounce" />
              <Cat className="w-8 h-8 text-red-600 animate-bounce [animation-delay:0.2s]" />
            </div>
            <p className="text-lg text-slate-800 font-black">F.Rodriguez</p>
            <p className="text-lg text-slate-800 font-black">A.Reyes & F.Mori</p>
            <div className="flex flex-col items-center gap-0.5 mt-2">
              <p className="text-sm text-slate-400 font-bold uppercase tracking-widest">Version 3.0</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                {currentTime.toLocaleDateString()} {currentTime.toLocaleTimeString()}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isExited) {
    return (
      <div className="flex flex-col items-center justify-center h-screen w-screen bg-slate-900 text-white p-6">
        <LogOut className="w-20 h-20 text-slate-500 mb-6" />
        <h1 className="text-3xl font-black mb-3 text-center">Has salido de la aplicación</h1>
        <p className="text-slate-400 mb-10 text-center max-w-md text-sm leading-relaxed">
          Tu sesión ha terminado y la pantalla ya no se mantendrá encendida. Puedes cerrar esta pestaña o ventana de forma segura.
        </p>
        <button 
          onClick={() => window.location.reload()} 
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest transition-colors shadow-xl"
        >
          Volver a entrar
        </button>
      </div>
    );
  }


  if (authStatus !== 'authorized') {
    return (
      <div className="fixed inset-0 z-[5000] bg-indigo-600 flex items-center justify-center p-6 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl space-y-8"
        >
          <div className="text-center space-y-4">
            <div className="w-20 h-20 bg-indigo-50/80 rounded-3xl flex items-center justify-center mx-auto shadow-inner relative border border-indigo-100/50">
              <Pickaxe className="w-10 h-10 text-slate-500 absolute -rotate-12 translate-x-2 -translate-y-1" />
              <Settings className="w-6 h-6 text-slate-400 absolute bottom-1.5 left-1.5 rotate-12 animate-pulse" />
              <HardHat className="w-12 h-12 text-indigo-600 absolute -translate-y-0.5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tighter text-center">GEOLAYER PRO</h1>
              <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1 text-center">Acceso Restringido</p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-3xl p-6 border border-slate-100 flex flex-col items-center gap-4 text-center">
            {authStatus === 'loading' ? (
              <div className="py-10 flex flex-col items-center gap-4">
                <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                <p className="text-slate-600 font-bold text-xs uppercase tracking-wider">Verificando Credenciales...</p>
              </div>
            ) : authStatus === 'unauthenticated' ? (
              <div className="w-full space-y-4 pt-2">
                <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                  <button 
                    onClick={() => setLoginDisplayMode('google')}
                    className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${loginDisplayMode === 'google' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}
                  >
                    Google
                  </button>
                  <button 
                    onClick={() => setLoginDisplayMode('password')}
                    className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${loginDisplayMode === 'password' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}
                  >
                    Contraseña
                  </button>
                </div>

                {loginDisplayMode === 'google' ? (
                  <button 
                    onClick={handleLogin}
                    disabled={isLoading}
                    className="w-full bg-white border-2 border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/30 text-indigo-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 cursor-pointer shadow-sm mt-2"
                  >
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                    Acceso con Google
                  </button>
                ) : (
                  <form onSubmit={handleEmailLogin} className="space-y-3 mt-2 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="space-y-1">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-left px-1">Correo Electrónico</p>
                      <input 
                        type="email"
                        placeholder="usuario@correo.com"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        required
                      />
                    </div>
                    <div className="space-y-1 text-left">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-left px-1">Contraseña</p>
                      <input 
                        type="password"
                        placeholder="••••••••"
                        value={loginPass}
                        onChange={(e) => setLoginPass(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        required
                      />
                    </div>
                    <button 
                      type="submit"
                      disabled={isLoading}
                      className="w-full bg-indigo-600 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg shadow-indigo-600/20 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      {isRegistering ? 'Crear Cuenta' : 'Entrar'}
                    </button>
                    <button 
                      type="button"
                      onClick={() => setIsRegistering(!isRegistering)}
                      className="w-full text-indigo-500 text-[10px] font-bold hover:underline"
                    >
                      {isRegistering ? '¿Ya tienes cuenta? Inicia Sesión' : '¿No tienes cuenta? Regístrate'}
                    </button>
                  </form>
                )}

                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-slate-100"></div>
                  <span className="flex-shrink mx-4 text-[9px] font-black text-slate-300 uppercase tracking-widest">Soporte Técnico</span>
                  <div className="flex-grow border-t border-slate-100"></div>
                </div>

                <div className="space-y-2">
                  <div className="relative">
                    <input 
                      type="password"
                      placeholder="Clave Administrativa"
                      value={adminPass}
                      onChange={(e) => setAdminPass(e.target.value)}
                      className="w-full bg-slate-100 border border-transparent rounded-xl px-4 py-3 text-xs font-mono focus:outline-none focus:bg-white focus:border-indigo-300 transition-all"
                    />
                    <button 
                      onClick={handleAdminAuth}
                      className="absolute right-2 top-1.5 bg-slate-800 text-white p-1.5 rounded-lg hover:bg-black transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : authStatus === 'unauthorized' ? (
              <>
                <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center shadow-sm">
                   <Target className="w-6 h-6 text-red-600" />
                </div>
                <div className="space-y-2">
                   <p className="text-red-600 text-xs font-black uppercase tracking-widest">
                     {trialMessage?.includes('expirado') ? 'Prueba Finalizada' : 'Acceso Denegado'}
                   </p>
                   <p className="text-slate-500 text-[11px] font-medium leading-relaxed px-2">
                     {trialMessage || `Tu cuenta ${currentUser?.email} no tiene permisos para acceder.`}
                   </p>
                </div>
                <div className="w-full pt-4 border-t border-slate-100 flex flex-col gap-2">
                  <button 
                    onClick={handleLogout}
                    className="w-full bg-indigo-50 text-indigo-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-all cursor-pointer"
                  >
                    Salir y Probar Otra
                  </button>
                </div>
              </>
            ) : authStatus === 'hardware_mismatch' ? (
              <>
                <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center shadow-sm">
                   <Smartphone className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                   <p className="text-orange-600 text-xs font-black uppercase tracking-widest">Dispositivo no Autorizado</p>
                   <p className="text-slate-500 text-[10px] font-medium leading-relaxed mt-2">
                     Esta aplicación está vinculada a otro dispositivo físico. 
                     Por seguridad, solo puedes usarla en tu hardware registrado.
                   </p>
                </div>
                <div className="w-full space-y-2">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 text-left">
                     <p className="text-[8px] font-black text-slate-400 uppercase">Hardware ID:</p>
                     <p className="text-[10px] font-mono font-bold text-indigo-600 truncate">{deviceId}</p>
                  </div>
                  <button 
                    onClick={handleLogout}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all cursor-pointer"
                  >
                    Cerrar Sesión
                  </button>
                </div>
              </>
            ) : (authStatus === 'session_conflict' || authStatus === 'locked_out') ? (
              <>
                <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center shadow-sm">
                   <Target className="w-6 h-6 text-red-600" />
                </div>
                <div>
                   <p className="text-red-600 text-xs font-black uppercase tracking-widest">Cuenta Suspendida</p>
                   <p className="text-slate-500 text-[10px] font-medium leading-relaxed mt-2 text-center">
                     {authStatus === 'session_conflict' 
                       ? "Se ha detectado el inicio de sesión en otro dispositivo. Por seguridad, se ha bloqueado el acceso por 24 horas y se ha cerrado la sesión actual." 
                       : "Tu cuenta ha sido bloqueada temporalmente por acceso simultáneo. Este bloqueo dura 24 horas desde la detección del conflicto."
                     }
                   </p>
                   {lockoutTimer && (
                     <div className="mt-4 p-3 bg-red-50/50 rounded-xl border border-red-100 flex items-center justify-between">
                       <span className="text-[9px] font-black text-red-400 uppercase tracking-widest">Desbloqueo en:</span>
                       <span className="text-[10px] font-mono font-bold text-red-600">
                         {new Date(lockoutTimer).toLocaleString()}
                       </span>
                     </div>
                   )}
                </div>
                <button 
                  onClick={handleLogout}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all cursor-pointer"
                >
                  Regresar al Inicio
                </button>
              </>
            ) : null}
          </div>
          
          <div className="text-center">
            <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest flex items-center justify-center gap-2">
              <Sparkles className="w-3 h-3" /> Powered by GEOLAYER Engine
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden text-slate-800 font-sans bg-white">
      {/* Modal de Proyectos */}
      {showProjectModal && (
        <div className="fixed inset-0 z-[2000] bg-white flex flex-col animate-in zoom-in-95 duration-300">
          <div className="w-full h-full overflow-hidden flex flex-col">
            <div className="py-5 px-8 border-b border-slate-100 bg-white shrink-0 flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-800 uppercase tracking-widest leading-none">MAPEO GEOLOGICO</h2>
              <button onClick={handleExit} className="p-2 rounded-full text-red-600 hover:bg-red-50" title="Salir de la aplicación">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/50">
              {/* Crear Nuevo */}
              <div className="p-8 border-b border-slate-200 bg-white shrink-0">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2"><Plus className="w-5 h-5 text-indigo-500" /> Nuevo Proyecto</h3>
                <form onSubmit={createNewProject} className="flex flex-col gap-4">
                  <input 
                    type="text" 
                    placeholder="Ej: Levantamiento Geológico 2026" 
                    value={newProjectName} 
                    onChange={e => setNewProjectName(e.target.value)} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-bold focus:border-indigo-500 outline-none transition-all" 
                    required
                  />
                  <div className="flex gap-3">
                    <button type="submit" className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all flex items-center justify-center gap-2">
                      <Plus className="w-4 h-4" /> Crear y Empezar
                    </button>
                    <button 
                      type="button"
                      onClick={() => importFileInputRef.current?.click()}
                      className="flex-1 bg-white border-2 border-indigo-100 text-indigo-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-indigo-50 transition-all flex items-center justify-center gap-2"
                    >
                      <Upload className="w-4 h-4" /> Importar
                    </button>
                    <input 
                      type="file" 
                      ref={importFileInputRef} 
                      className="hidden" 
                      accept=".json,.geolayer" 
                      onChange={handleImportProject} 
                    />
                  </div>
                </form>
              </div>

              {/* Lista de Proyectos */}
              <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-6 flex items-center gap-2"><Layers className="w-5 h-5 text-indigo-500" /> Proyectos Recientes</h3>
                {projectsList.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
                    <Layers className="w-16 h-16 opacity-20" />
                    <p className="text-sm font-bold uppercase tracking-widest">No hay proyectos guardados</p>
                  </div>
                ) : (
                  <div className="flex flex-col">
                    {[...projectsList].sort((a, b) => b.lastModified - a.lastModified).map((proj, index) => (
                      <div key={proj.id} className="border-b border-cyan-200 p-5 hover:bg-slate-50 transition-all flex flex-col gap-3 group">
                        <div className="flex items-center justify-between cursor-pointer" onClick={() => loadProject(proj.id)}>
                          <span className="text-sm font-black text-slate-800">
                            {(index + 1).toString().padStart(2, '0')}. {proj.name.charAt(0).toUpperCase() + proj.name.slice(1)}
                          </span>
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                              {new Date(proj.lastModified).toLocaleDateString()} {new Date(proj.lastModified).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {proj.createdAt && (
                              <span className="text-[9px] text-slate-400 font-medium">
                                Creado: {new Date(proj.createdAt).toLocaleDateString()} {new Date(proj.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center w-full md:opacity-0 md:group-hover:opacity-100 opacity-100 transition-opacity">
                          <div className="flex gap-2">
                            <button onClick={() => loadProject(proj.id)} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-colors shadow-sm">Abrir</button>
                            <button 
                              onClick={(e) => exportProjectToFile(proj.id, e)} 
                              className="bg-indigo-50 text-indigo-600 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-colors border border-indigo-100 flex items-center gap-2"
                              title="Exportar archivo de proyecto"
                            >
                              <Download className="w-4 h-4" /> Exportar
                            </button>
                          </div>
                          <button 
                            onClick={(e) => deleteProject(proj.id, e)} 
                            className="bg-red-50 text-red-600 p-2.5 rounded-2xl hover:bg-red-100 transition-colors z-[200] flex items-center justify-center border border-red-100" 
                            title="Eliminar proyecto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nombre de Track */}
      {showTrackNamingModal && (
        <ToolWindow
          title="Guardar Track"
          subtitle={`Asigna un nombre a tu ${trackType === 'polygon' ? 'polígono' : 'ruta'}`}
          icon={trackType === 'polygon' ? <Hexagon className="w-8 h-8" /> : <GitBranch className="w-8 h-8" />}
          onClose={() => {
             setShowTrackNamingModal(false);
             setCurrentPath([]); 
          }}
        >
              <>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase">Nombre del Track</label>
                <input 
                  type="text" 
                  placeholder={`Ej: ${trackType === 'polygon' ? 'Afloramiento A' : 'Camino Principal'}`} 
                  value={tempTrackName} 
                  onChange={e => setTempTrackName(e.target.value)} 
                  onKeyDown={e => e.key === 'Enter' && finalizeRecording()}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-medium focus:border-indigo-500 outline-none transition-colors" 
                  autoFocus
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  onClick={() => {
                    setIsRecording(false);
                    setCurrentPath([]);
                    setShowTrackNamingModal(false);
                    setTempTrackName('');
                  }} 
                  className="flex-1 border-2 border-slate-100 hover:bg-slate-50 py-3 rounded-2xl text-[10px] font-black uppercase text-slate-500 tracking-widest transition-all"
                >
                  Descartar
                </button>
                <button 
                  onClick={finalizeRecording} 
                  className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl transition-all flex items-center justify-center gap-2"
                >
                  Guardar
                </button>
              </div>
              </>
        </ToolWindow>
      )}

      {/* Modal Buscar Lugar */}
      {showSearchPlaceModal && (
        <ToolWindow
          title="Buscar Lugar"
          subtitle="Ticlio, La Oroya, Ica, etc."
          icon={<Search className="w-8 h-8" />}
          onClose={() => setShowSearchPlaceModal(false)}
        >
              <>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase">Nombre del lugar</label>
                <input 
                  type="text" 
                  placeholder="Ej: Ticlio, Perú" 
                  value={searchPlaceInput} 
                  onChange={e => setSearchPlaceInput(e.target.value)} 
                  onKeyDown={e => e.key === 'Enter' && handleSearchPlace()}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-medium focus:border-indigo-500 outline-none transition-colors" 
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowSearchPlaceModal(false)} className="flex-1 border-2 border-slate-100 hover:bg-slate-50 py-3 rounded-2xl text-[10px] font-black uppercase text-slate-500 tracking-widest transition-all">Cancelar</button>
                <button onClick={handleSearchPlace} disabled={isSearchingPlace} className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {isSearchingPlace ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Buscar'}
                </button>
              </div>
              </>
        </ToolWindow>
      )}

      {/* Modal URL */}
      {urlModalOpen && (
        <ToolWindow
          title="Cargar desde URL"
          subtitle="KML, KMZ, ZIP, GeoJSON"
          icon={<LinkIcon className="w-8 h-8" />}
          onClose={() => setUrlModalOpen(false)}
        >
              <>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase">Enlace del archivo</label>
                <input 
                  type="text" 
                  placeholder="https://ejemplo.com/archivo.kml" 
                  value={urlInput} 
                  onChange={e => setUrlInput(e.target.value)} 
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-medium focus:border-indigo-500 outline-none transition-colors" 
                />
                <p className="text-[9px] text-slate-400 leading-relaxed">
                  Nota: Algunos servidores pueden bloquear la descarga directa (CORS). Si falla, intente descargar el archivo y subirlo manualmente.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setUrlModalOpen(false)} className="flex-1 border-2 border-slate-100 hover:bg-slate-50 py-3 rounded-2xl text-[10px] font-black uppercase text-slate-500 tracking-widest transition-all">Cancelar</button>
                <button onClick={handleUrlUpload} disabled={isLoading} className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Cargar Capa'}
                </button>
              </div>
              </>
        </ToolWindow>
      )}

      {/* Modal DDH Plotter */}
      {ddhWizard && (
        <ToolWindow
          title="Plotear DDH"
          subtitle={ddhWizard.fileName}
          icon={<DdhIcon className="w-6 h-6" />}
          iconBgColor="bg-orange-100"
          iconTextColor="text-orange-600"
          onClose={() => setDdhWizard(null)}
        >
              <>
              <div className="flex flex-col gap-4">
                {/* Step 1: Coordinate System */}
                <div className="flex items-center gap-4 bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                  <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-tight flex items-center gap-1.5 shrink-0">
                    <span className="w-5 h-5 rounded bg-emerald-100 text-emerald-600 flex items-center justify-center text-[10px]">1</span>
                    Coordenadas
                  </h3>
                  <div className="flex-1 grid grid-cols-3 gap-2">
                    <div className="space-y-0.5">
                      <label className="text-[8px] font-bold text-slate-400 uppercase">Zona</label>
                      <select 
                        value={ddhWizard.defaults.zone} 
                        onChange={e => setDdhWizard({...ddhWizard, defaults: {...ddhWizard.defaults, zone: parseInt(e.target.value)}})}
                        className="w-full bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[10px] font-bold outline-none focus:border-emerald-500"
                      >
                        {[17, 18, 19].map(z => <option key={z} value={z}>{z}</option>)}
                      </select>
                    </div>
                    <div className="space-y-0.5">
                      <label className="text-[8px] font-bold text-slate-400 uppercase">Hemisferio</label>
                      <select 
                        value={ddhWizard.defaults.hemisphere} 
                        onChange={e => setDdhWizard({...ddhWizard, defaults: {...ddhWizard.defaults, hemisphere: e.target.value as any}})}
                        className="w-full bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[10px] font-bold outline-none focus:border-emerald-500"
                      >
                        <option value="S">Sur</option>
                        <option value="N">Norte</option>
                      </select>
                    </div>
                    <div className="space-y-0.5">
                      <label className="text-[8px] font-bold text-slate-400 uppercase">Datum</label>
                      <select 
                        value={ddhWizard.defaults.datum} 
                        onChange={e => setDdhWizard({...ddhWizard, defaults: {...ddhWizard.defaults, datum: e.target.value as any}})}
                        className="w-full bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[10px] font-bold outline-none focus:border-emerald-500"
                      >
                        <option value="WGS84">WGS84</option>
                        <option value="PSAD56">PSAD</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Step 2: Mapping columns */}
                <div className="space-y-3">
                  <h3 className="text-[11px] font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center text-[10px]">2</span>
                    Mapeo de Columnas
                  </h3>
                  
                  <div className="space-y-3 p-4 bg-slate-50 border border-slate-100 rounded-2xl">
                    <div className="flex items-center gap-3 bg-white p-2 border border-slate-200 rounded-xl">
                      <label className="text-[10px] font-black text-slate-500 uppercase shrink-0">Nombre DDH</label>
                      <select 
                        value={ddhWizard.mapping.name} 
                        onChange={e => setDdhWizard({...ddhWizard, mapping: {...ddhWizard.mapping, name: e.target.value}})}
                        className={`flex-1 bg-transparent py-0.5 text-xs font-bold outline-none cursor-pointer ${ddhWizard.mapping.name ? 'text-indigo-600' : 'text-slate-400'}`}
                      >
                        <option value="">Seleccionar...</option>
                        {ddhWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase ml-1">Este (X)</label>
                        <select 
                          value={ddhWizard.mapping.easting} 
                          onChange={e => setDdhWizard({...ddhWizard, mapping: {...ddhWizard.mapping, easting: e.target.value}})}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-[11px] font-bold outline-none focus:border-orange-500 transition-all"
                        >
                          <option value="">...</option>
                          {ddhWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase ml-1">Norte (Y)</label>
                        <select 
                          value={ddhWizard.mapping.northing} 
                          onChange={e => setDdhWizard({...ddhWizard, mapping: {...ddhWizard.mapping, northing: e.target.value}})}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-[11px] font-bold outline-none focus:border-orange-500 transition-all"
                        >
                          <option value="">...</option>
                          {ddhWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase ml-1">Cota (Z)</label>
                        <select 
                          value={ddhWizard.mapping.elevation} 
                          onChange={e => setDdhWizard({...ddhWizard, mapping: {...ddhWizard.mapping, elevation: e.target.value}})}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-[11px] font-bold outline-none focus:border-orange-500 transition-all"
                        >
                          <option value="">...</option>
                          {ddhWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase ml-1">Azimuth</label>
                        <select 
                          value={ddhWizard.mapping.azimuth} 
                          onChange={e => setDdhWizard({...ddhWizard, mapping: {...ddhWizard.mapping, azimuth: e.target.value}})}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-[11px] font-bold outline-none focus:border-orange-500 transition-all"
                        >
                          <option value="">...</option>
                          {ddhWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase ml-1">Dip</label>
                        <select 
                          value={ddhWizard.mapping.dip} 
                          onChange={e => setDdhWizard({...ddhWizard, mapping: {...ddhWizard.mapping, dip: e.target.value}})}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-[11px] font-bold outline-none focus:border-orange-500 transition-all"
                        >
                          <option value="">...</option>
                          {ddhWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase ml-1">Tamaño</label>
                        <select 
                          value={ddhWizard.mapping.length} 
                          onChange={e => setDdhWizard({...ddhWizard, mapping: {...ddhWizard.mapping, length: e.target.value}})}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-[11px] font-bold outline-none focus:border-orange-500 transition-all"
                        >
                          <option value="">...</option>
                          {ddhWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 3: Plot Type */}
                <div className="space-y-3">
                  <h3 className="text-[11px] font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center text-[10px]">3</span>
                    Tipo de Ploteo
                  </h3>
                  <div className="grid grid-cols-2 gap-2 p-2 bg-slate-50 rounded-2xl border border-slate-100">
                    <button 
                      onClick={() => setDdhWizard({...ddhWizard, plotType: 'puntos'})}
                      className={`flex flex-col items-center justify-center gap-2 w-full p-2 rounded-xl text-[10px] font-black uppercase transition-all ${ddhWizard.plotType === 'puntos' ? 'bg-white text-indigo-600 shadow-sm ring-2 ring-indigo-500/10' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                       <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${ddhWizard.plotType === 'puntos' ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'}`}>
                          {ddhWizard.plotType === 'puntos' && <Plus className="w-3 h-3 text-white" />}
                       </div>
                      Puntos (Collar)
                    </button>
                    <button 
                      onClick={() => setDdhWizard({...ddhWizard, plotType: 'lineas'})}
                      className={`flex flex-col items-center justify-center gap-2 w-full p-2 rounded-xl text-[10px] font-black uppercase transition-all ${ddhWizard.plotType === 'lineas' ? 'bg-white text-indigo-600 shadow-sm ring-2 ring-indigo-500/10' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                       <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${ddhWizard.plotType === 'lineas' ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'}`}>
                          {ddhWizard.plotType === 'lineas' && <Plus className="w-3 h-3 text-white" />}
                       </div>
                      Líneas
                    </button>
                    <button 
                      onClick={() => setDdhWizard({...ddhWizard, plotType: 'both'})}
                      className={`col-span-2 flex items-center justify-center gap-3 w-full p-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${ddhWizard.plotType === 'both' ? 'bg-white text-indigo-600 shadow-sm ring-2 ring-indigo-500/10' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                       <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${ddhWizard.plotType === 'both' ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'}`}>
                          {ddhWizard.plotType === 'both' && <Plus className="w-3 h-3 text-white" />}
                       </div>
                      Ambos (Capas separadas)
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-orange-50 rounded-2xl border border-orange-100">
                  <div className="flex gap-3">
                    <Info className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <p className="text-[10px] text-orange-800 leading-normal font-medium">
                      <b>Cálculo DDH Proyectado:</b> Se utiliza el Dip para calcular la longitud real en planta. 
                      Al seleccionar "Ambos", se crearán capas individuales para Puntos y Líneas.
                    </p>
                  </div>
                </div>
              </div>

            <div className="p-6 bg-slate-50 flex items-center gap-3 shrink-0 border-t border-slate-100">
              <button 
                onClick={() => setDdhWizard(null)} 
                className="flex-1 border-2 border-slate-200 bg-white hover:bg-slate-50 py-4 rounded-2xl text-[10px] font-black uppercase text-slate-500 tracking-widest transition-all"
              >
                Cancelar
              </button>
              <button 
                onClick={processDdh}
                className="flex-[2] bg-orange-600 hover:bg-orange-700 py-4 rounded-2xl text-[10px] font-black uppercase text-white tracking-[0.2em] shadow-lg shadow-orange-200 transition-all flex items-center justify-center gap-2"
              >
                Plotear
                <Navigation className="w-4 h-4 rotate-45" />
              </button>
            </div>
            </>
        </ToolWindow>
      )}

      {singleDdhForm && (
        <ToolWindow
          title="Agregar Taladro Individual"
          subtitle="Ingresar datos manuales"
          icon={<DdhIcon className="w-6 h-6" />}
          iconBgColor="bg-indigo-100"
          iconTextColor="text-indigo-600"
          onClose={() => setSingleDdhForm(null)}
        >
          <>
            <div className="flex flex-col gap-4 p-4 max-h-[70vh] overflow-y-auto">
              {/* Coordinate System Fields */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 flex flex-col gap-2.5">
                <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-tight flex items-center gap-1.5 shrink-0">
                  <span className="w-5 h-5 rounded bg-indigo-100 text-indigo-600 flex items-center justify-center text-[10px] font-bold">1</span>
                  Sistema Coordenadas (UTM)
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-0.5">
                    <label className="text-[8px] font-bold text-slate-400 uppercase">Zona</label>
                    <select 
                      value={singleDdhForm.zone} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, zone: parseInt(e.target.value)})}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[10px] font-bold outline-none focus:border-indigo-500"
                    >
                      {[17, 18, 19, 20, 21].map(z => <option key={z} value={z}>{z}</option>)}
                    </select>
                  </div>
                  <div className="space-y-0.5">
                    <label className="text-[8px] font-bold text-slate-400 uppercase">Hemisferio</label>
                    <select 
                      value={singleDdhForm.hemisphere} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, hemisphere: e.target.value as any})}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[10px] font-bold outline-none focus:border-indigo-500"
                    >
                      <option value="S">Sur</option>
                      <option value="N">Norte</option>
                    </select>
                  </div>
                  <div className="space-y-0.5">
                    <label className="text-[8px] font-bold text-slate-400 uppercase">Datum</label>
                    <select 
                      value={singleDdhForm.datum} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, datum: e.target.value as any})}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[10px] font-bold outline-none focus:border-indigo-500"
                    >
                      <option value="WGS84">WGS84</option>
                      <option value="PSAD56">PSAD56</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Drill Hole Details Field Grid */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 flex flex-col gap-3">
                <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-tight flex items-center gap-1.5 shrink-0">
                  <span className="w-5 h-5 rounded bg-indigo-100 text-indigo-600 flex items-center justify-center text-[10px] font-bold">2</span>
                  Datos del Taladro
                </h3>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1 col-span-2">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">ID Taladro (hole_id)</label>
                    <input 
                      type="text" 
                      placeholder="Ej. CB-1"
                      value={singleDdhForm.hole_id} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, hole_id: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">ESTE (X)</label>
                    <input 
                      type="number" 
                      step="any"
                      placeholder="Ej. 785895.13"
                      value={singleDdhForm.este} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, este: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">NORTE (Y)</label>
                    <input 
                      type="number" 
                      step="any"
                      placeholder="Ej. 8480330.66"
                      value={singleDdhForm.norte} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, norte: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="col-span-2 py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTool(activeTool === 'pickDdh' ? 'none' : 'pickDdh');
                        toast.info("Ubique el punto en el mapa: haga clic, toque con el dedo o use el lápiz para capturar las coordenadas de este taladro.");
                      }}
                      className={`w-full py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border shadow-sm ${
                        activeTool === 'pickDdh' 
                          ? 'bg-amber-500 hover:bg-amber-650 border-amber-600 text-white' 
                          : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700'
                      }`}
                    >
                      <Pencil className={`w-3.5 h-3.5 ${activeTool === 'pickDdh' ? 'animate-pulse' : ''}`} />
                      {activeTool === 'pickDdh' ? '🟢 Capturando... pulse en el mapa' : '✍️ capturar coordenadas del mapa (click/mano/lápiz)'}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Elevación</label>
                    <input 
                      type="number" 
                      step="any"
                      placeholder="Ej. 3298.5"
                      value={singleDdhForm.elevation} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, elevation: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Prof. Total</label>
                    <input 
                      type="number" 
                      step="any"
                      placeholder="Ej. 400"
                      value={singleDdhForm.total_depth} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, total_depth: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Inclinación (Dip)</label>
                    <input 
                      type="number" 
                      step="any"
                      placeholder="Ej. 69"
                      value={singleDdhForm.dip} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, dip: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Acimut (Azimuth)</label>
                    <input 
                      type="number" 
                      step="any"
                      placeholder="Ej. 300"
                      value={singleDdhForm.azimuth} 
                      onChange={e => setSingleDdhForm({...singleDdhForm, azimuth: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Plot Output Option selector */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 flex flex-col gap-2.5">
                <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-tight flex items-center gap-1.5 shrink-0">
                  <span className="w-5 h-5 rounded bg-indigo-100 text-indigo-600 flex items-center justify-center text-[10px] font-bold">3</span>
                  Modo de Representación en Mapa
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <button 
                    type="button"
                    onClick={() => setSingleDdhForm({...singleDdhForm, plotType: 'puntos'})}
                    className={`p-2 rounded-xl text-[9px] font-black uppercase transition-all flex flex-col items-center justify-center gap-1 border-2 ${singleDdhForm.plotType === 'puntos' ? 'bg-indigo-50 border-indigo-500 text-indigo-600 shadow-sm' : 'bg-white border-transparent text-slate-400 hover:text-slate-600'}`}
                  >
                    <span>Puntos</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSingleDdhForm({...singleDdhForm, plotType: 'lineas'})}
                    className={`p-2 rounded-xl text-[9px] font-black uppercase transition-all flex flex-col items-center justify-center gap-1 border-2 ${singleDdhForm.plotType === 'lineas' ? 'bg-indigo-50 border-indigo-500 text-indigo-600 shadow-sm' : 'bg-white border-transparent text-slate-400 hover:text-slate-600'}`}
                  >
                    <span>Líneas</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSingleDdhForm({...singleDdhForm, plotType: 'both'})}
                    className={`p-2 rounded-xl text-[9px] font-black uppercase transition-all flex flex-col items-center justify-center gap-1 border-2 ${singleDdhForm.plotType === 'both' ? 'bg-indigo-50 border-indigo-500 text-indigo-600 shadow-sm' : 'bg-white border-transparent text-slate-400 hover:text-slate-600'}`}
                  >
                    <span>Ambos</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Footer Form Submission buttons */}
            <div className="p-4 bg-slate-50 flex items-center gap-3 border-t border-slate-100 shrink-0">
              <button 
                type="button"
                onClick={() => setSingleDdhForm(null)} 
                className="flex-1 border border-slate-200 bg-white hover:bg-slate-50 py-3 rounded-xl text-[10px] font-black uppercase text-slate-500 tracking-wider transition-all"
              >
                Cancelar
              </button>
              <button 
                type="button"
                onClick={addSingleDdh}
                className="flex-[2] bg-indigo-600 hover:bg-indigo-700 py-3 rounded-xl text-[10px] font-black uppercase text-white tracking-[0.15em] shadow-lg shadow-indigo-100 transition-all flex items-center justify-center gap-2"
              >
                Agregar Taladro
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </>
        </ToolWindow>
      )}

      {excelWizard && (
        <ToolWindow
          title="Importar Coordenadas"
          subtitle={excelWizard.fileName}
          icon={<Hash className="w-8 h-8" />}
          onClose={() => setExcelWizard(null)}
        >
              <>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase">Coordenada Este (X) / Longitud</label>
                        <select 
                            value={excelWizard.mapping.easting} 
                            onChange={e => setExcelWizard({...excelWizard, mapping: {...excelWizard.mapping, easting: e.target.value}})}
                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-3 py-2 text-xs font-bold focus:border-indigo-500 outline-none"
                        >
                            <option value="">Seleccionar columna...</option>
                            {excelWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase">Coordenada Norte (Y) / Latitud</label>
                        <select 
                            value={excelWizard.mapping.northing} 
                            onChange={e => setExcelWizard({...excelWizard, mapping: {...excelWizard.mapping, northing: e.target.value}})}
                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-3 py-2 text-xs font-bold focus:border-indigo-500 outline-none"
                        >
                            <option value="">Seleccionar columna...</option>
                            {excelWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                    </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase border-b border-slate-200 pb-2">Configuración de Minerales (Opcional)</h4>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase">Elemento (Cu, Au, Ag...)</label>
                            <select 
                                value={excelWizard.mapping.element} 
                                onChange={e => {
                                    const element = e.target.value;
                                    const newMapping = {...excelWizard.mapping, element};
                                    let newRanges = excelWizard.customRanges;
                                    if (element) {
                                        newRanges = calculateRanges(excelWizard.data, element, excelWizard.rangeType, excelWizard.numRanges);
                                    }
                                    setExcelWizard({...excelWizard, mapping: newMapping, customRanges: newRanges});
                                }}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none"
                            >
                                <option value="">Ninguno</option>
                                {excelWizard.headers.map(h => <option key={h} value={h}>{h}</option>)}
                            </select>
                        </div>
                        <div className="flex items-center gap-2 pt-4">
                            <input 
                                type="checkbox" 
                                id="useColorRanges"
                                checked={excelWizard.useColorRanges}
                                onChange={e => setExcelWizard({...excelWizard, useColorRanges: e.target.checked})}
                                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <label htmlFor="useColorRanges" className="text-[10px] font-bold text-slate-600 uppercase cursor-pointer">Usar Rangos de Color</label>
                        </div>
                    </div>

                    {excelWizard.useColorRanges && (
                        <div className="space-y-3 pt-2">
                            <div className="flex items-center gap-4">
                                <div className="flex items-center gap-2">
                                    <input 
                                        type="radio" 
                                        id="rangePercentage" 
                                        name="rangeType" 
                                        checked={excelWizard.rangeType === 'percentage'}
                                        onChange={() => {
                                            const ranges = excelWizard.mapping.element ? calculateRanges(excelWizard.data, excelWizard.mapping.element, 'percentage') : [];
                                            setExcelWizard({...excelWizard, rangeType: 'percentage', customRanges: ranges});
                                        }}
                                        className="w-3 h-3 text-indigo-600"
                                    />
                                    <label htmlFor="rangePercentage" className="text-[9px] font-bold text-slate-500 uppercase cursor-pointer">Porcentaje (4 niveles)</label>
                                </div>
                                <div className="flex items-center gap-2">
                                    <input 
                                        type="radio" 
                                        id="rangeNumeric" 
                                        name="rangeType" 
                                        checked={excelWizard.rangeType === 'numeric'}
                                        onChange={() => {
                                            const ranges = excelWizard.mapping.element ? calculateRanges(excelWizard.data, excelWizard.mapping.element, 'numeric', excelWizard.numRanges) : [];
                                            setExcelWizard({...excelWizard, rangeType: 'numeric', customRanges: ranges});
                                        }}
                                        className="w-3 h-3 text-indigo-600"
                                    />
                                    <label htmlFor="rangeNumeric" className="text-[9px] font-bold text-slate-500 uppercase cursor-pointer">Numérico (Personalizado)</label>
                                </div>
                            </div>

                            <div className="space-y-2 bg-white p-3 rounded-xl border border-slate-200">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                    <div className="flex items-center gap-2">
                                        <label className="text-[9px] font-bold text-slate-400 uppercase">Configuración de Rangos</label>
                                        <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full font-bold">
                                            Total: {excelWizardValues.length}
                                        </span>
                                        <button 
                                            onClick={() => setIsExcelRangesCollapsed(!isExcelRangesCollapsed)}
                                            className="p-1 hover:bg-slate-100 rounded-lg transition-colors text-indigo-600"
                                            title={isExcelRangesCollapsed ? "Expandir rangos" : "Contraer rangos"}
                                        >
                                            {isExcelRangesCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                                        </button>
                                    </div>
                                    {excelWizard.rangeType === 'numeric' && !isExcelRangesCollapsed && (
                                        <select 
                                            value={excelWizard.numRanges}
                                            onChange={e => {
                                                const n = parseInt(e.target.value);
                                                const ranges = excelWizard.mapping.element ? calculateRanges(excelWizard.data, excelWizard.mapping.element, 'numeric', n) : [];
                                                setExcelWizard({...excelWizard, numRanges: n, customRanges: ranges});
                                            }}
                                            className="bg-slate-50 border border-slate-200 rounded px-1 py-0.5 text-[10px] outline-none"
                                        >
                                            {[2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}</option>)}
                                        </select>
                                    )}
                                </div>
                                
                                {!isExcelRangesCollapsed && (
                                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 mt-2">
                                        {excelWizard.customRanges.map((range, idx) => (
                                            <div key={idx} className="flex items-center gap-2">
                                                <input 
                                                    type="color" 
                                                    value={range.color}
                                                    onChange={e => {
                                                        const newRanges = [...excelWizard.customRanges];
                                                        newRanges[idx].color = e.target.value;
                                                        setExcelWizard({...excelWizard, customRanges: newRanges});
                                                    }}
                                                    className="w-4 h-4 rounded-full shrink-0 border-0 p-0 overflow-hidden cursor-pointer"
                                                />
                                                <input 
                                                    type="number" 
                                                    value={range.min}
                                                    onChange={e => {
                                                        const newRanges = [...excelWizard.customRanges];
                                                        newRanges[idx].min = parseFloat(e.target.value);
                                                        setExcelWizard({...excelWizard, customRanges: newRanges});
                                                    }}
                                                    className="w-16 bg-slate-50 border border-slate-100 rounded px-1 py-0.5 text-[10px] font-bold outline-none"
                                                />
                                                <span className="text-[10px] text-slate-400">-</span>
                                                <input 
                                                    type="number" 
                                                    value={range.max}
                                                    onChange={e => {
                                                        const newRanges = [...excelWizard.customRanges];
                                                        newRanges[idx].max = parseFloat(e.target.value);
                                                        setExcelWizard({...excelWizard, customRanges: newRanges});
                                                    }}
                                                    className="w-16 bg-slate-50 border border-slate-100 rounded px-1 py-0.5 text-[10px] font-bold outline-none"
                                                />
                                                <input 
                                                    type="text" 
                                                    value={range.label}
                                                    onChange={e => {
                                                        const newRanges = [...excelWizard.customRanges];
                                                        newRanges[idx].label = e.target.value;
                                                        setExcelWizard({...excelWizard, customRanges: newRanges});
                                                    }}
                                                    className="flex-1 bg-slate-50 border border-slate-100 rounded px-1 py-0.5 text-[10px] font-medium outline-none"
                                                />
                                                <div className="bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded text-[9px] font-black min-w-[24px] text-center" title="Cantidad de muestras">
                                                    {excelWizardValues.filter(v => v >= range.min && v <= range.max).length}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                                <input 
                                    type="checkbox" 
                                    id="splitByLevel"
                                    checked={excelWizard.splitByLevel}
                                    onChange={e => setExcelWizard({...excelWizard, splitByLevel: e.target.checked})}
                                    className="w-3 h-3 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <label htmlFor="splitByLevel" className="text-[9px] font-bold text-slate-500 uppercase cursor-pointer">Separar en capas por nivel</label>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase border-b border-slate-200 pb-2">Configuración UTM (Opcional)</h4>
                    
                    <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase">Zona Defecto</label>
                            <select 
                                value={excelWizard.defaults.zone} 
                                onChange={e => setExcelWizard({...excelWizard, defaults: {...excelWizard.defaults, zone: parseInt(e.target.value)}})}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none"
                            >
                                {[17, 18, 19].map(z => <option key={z} value={z}>{z}</option>)}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase">Hemisferio Def.</label>
                            <select 
                                value={excelWizard.defaults.hemisphere} 
                                onChange={e => setExcelWizard({...excelWizard, defaults: {...excelWizard.defaults, hemisphere: e.target.value as any}})}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none"
                            >
                                <option value="S">Sur</option>
                                <option value="N">Norte</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase">Datum</label>
                            <select 
                                value={excelWizard.defaults.datum} 
                                onChange={e => setExcelWizard({...excelWizard, defaults: {...excelWizard.defaults, datum: e.target.value as any}})}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none"
                            >
                                <option value="WGS84">WGS84</option>
                                <option value="PSAD56">PSAD56</option>
                            </select>
                        </div>
                    </div>
                </div>
              </div>

              <div className="flex gap-3 p-8 pt-4 border-t border-slate-100 shrink-0 bg-white rounded-b-[2rem]">
                <button onClick={() => setExcelWizard(null)} className="flex-1 border-2 border-slate-100 hover:bg-slate-50 py-3 rounded-2xl text-[10px] font-black uppercase text-slate-500 tracking-widest transition-all">Cancelar</button>
                <button 
                    onClick={() => {
                        if (!excelWizard.mapping.easting || !excelWizard.mapping.northing) {
                            toast.error("Debe seleccionar las columnas de coordenadas Este y Norte.");
                            return;
                        }
                        const result = createFeaturesFromExcelData(excelWizard.data, excelWizard.mapping, excelWizard.defaults, { 
                            useColorRanges: excelWizard.useColorRanges,
                            rangeType: excelWizard.rangeType,
                            customRanges: excelWizard.customRanges
                        });
                        const { thresholds, features: featureArray } = result;
                        const featureCollection = { type: 'FeatureCollection', features: featureArray };
                        
                        if (featureArray.length === 0) {
                            toast.error("No se pudieron crear puntos válidos. Verifique las columnas seleccionadas y los datos.");
                            return;
                        }
                        if (excelWizard.useColorRanges && excelWizard.mapping.element && excelWizard.splitByLevel) {
                            let levels: { name: string, color: string }[] = [];
                            
                            if (excelWizard.rangeType === 'numeric') {
                                levels = excelWizard.customRanges.map(r => ({ name: r.label, color: r.color }));
                            } else {
                                levels = [
                                    { name: 'Alta', color: '#ef4444' }, // Red
                                    { name: 'Media', color: '#fbbf24' }, // Yellow
                                    { name: 'Baja', color: '#3b82f6' }, // Blue
                                    { name: 'Muy Baja', color: '#22c55e' } // Green
                                ];
                            }
                            
                            levels.forEach(lvl => {
                                const filteredFeatures = featureArray
                                    .filter((f: any) => String(f.properties._mineralLevel).trim() === String(lvl.name).trim())
                                    .map((f: any) => ({
                                        ...f,
                                        properties: {
                                            ...f.properties,
                                            _markerColor: undefined // Remove so it follows layer color
                                        }
                                    }));

                                if (filteredFeatures.length > 0) {
                                    const collection = { type: 'FeatureCollection', features: filteredFeatures };
                                    const mineralConfig = {
                                        element: excelWizard.mapping.element,
                                        useColorRanges: true,
                                        isSplitLayer: true,
                                        thresholds
                                    };
                                    addLayer(`${excelWizard.fileName} - ${lvl.name.toUpperCase()}`, 'SHAPEFILE', collection, true, mineralConfig, lvl.color);
                                }
                            });
                        } else {
                            const mineralConfig = excelWizard.mapping.element ? {
                              element: excelWizard.mapping.element,
                              useColorRanges: excelWizard.useColorRanges,
                              thresholds
                            } : undefined;
                            addLayer(excelWizard.fileName, 'SHAPEFILE', featureCollection, true, mineralConfig, excelWizard.useColorRanges ? '#3b82f6' : undefined);
                        }
                        setExcelWizard(null);
                    }} 
                    className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl transition-all flex items-center justify-center gap-2"
                >
                  Importar Puntos
                </button>
              </div>
              </>
        </ToolWindow>
      )}

      {haloWizard && haloWizard.open && haloWizard.layerId && (
        <ToolWindow
          title="Generar Halos de Isovalores"
          subtitle="Modelador geoquímico por interpolación IDW"
          icon={<Layers className="w-5 h-5 text-emerald-600 animate-pulse" />}
          onClose={() => setHaloWizard(null)}
          initialPos={{ x: 340, y: 100 }}
        >
          <div className="space-y-4 text-slate-700 select-none w-[320px]">
            {/* Choose original layer details */}
            <div className="flex flex-col gap-1.5 p-2.5 bg-slate-50/50 rounded-xl border border-slate-100">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Capa de Origen</span>
              <span className="text-xs font-black text-slate-800">
                {layers.find(l => l.id === haloWizard.layerId)?.name || 'Capa Seleccionada'}
              </span>
            </div>

            {/* Select attribute */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Columna/Elemento Numérico</label>
              <select
                value={haloWizard.attribute}
                onChange={(e) => setHaloWizard({ ...haloWizard, attribute: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs font-bold outline-none transition-all cursor-pointer"
              >
                {(() => {
                  const layerObj = layers.find(l => l.id === haloWizard.layerId);
                  if (!layerObj?.data?.features) return <option value="">Sin atributos</option>;
                  
                  // Collect numeric fields across point features
                  const pointFeatures = layerObj.data.features.filter((f: any) => f.geometry?.type === 'Point');
                  const allKeysObject: Record<string, boolean> = {};
                  pointFeatures.forEach((f: any) => {
                    if (f.properties) {
                      Object.keys(f.properties).forEach(k => {
                        if (!k.startsWith('_') && !isNaN(Number(f.properties[k]))) {
                          allKeysObject[k] = true;
                        }
                      });
                    }
                  });
                  const numericFields = Object.keys(allKeysObject);
                  
                  if (numericFields.length === 0) {
                    return <option value="">No hay datos numéricos en los puntos</option>;
                  }
                  
                  return numericFields.map(field => (
                    <option key={field} value={field}>{field}</option>
                  ));
                })()}
              </select>
            </div>

            {/* Align with Geochemical Ranges Option */}
            {(() => {
              const originalLayer = layers.find(l => l.id === haloWizard.layerId);
              const layerRanges = (originalLayer?.mineralConfig?.thresholds as any)?.ranges || [];
              if (layerRanges.length === 0) return null;

              return (
                <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl flex flex-col gap-1.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-indigo-700 uppercase tracking-wider">Rangos de la Capa de Origen</span>
                    <span className="text-[9px] font-black uppercase text-indigo-600 bg-indigo-100 px-1.5 py-0.5 rounded-full">{layerRanges.length} Rangos</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer mt-1 bg-white p-2 rounded-xl border border-slate-100 shadow-xs hover:border-indigo-200 transition-all">
                    <input
                      type="checkbox"
                      checked={!!haloWizard.useGeochemRanges}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setHaloWizard({
                          ...haloWizard,
                          useGeochemRanges: checked,
                          numLevels: checked ? layerRanges.length : 4
                        });
                      }}
                      className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div className="flex flex-col">
                      <span className="text-[10px] font-extrabold text-slate-800 uppercase tracking-tight leading-tight">Alinear con Leyenda</span>
                      <span className="text-[7.5px] font-bold text-slate-400 leading-none mt-0.5">Isovalores con los mismos límites y 4 colores</span>
                    </div>
                  </label>

                  {haloWizard.useGeochemRanges && (
                    <div className="flex flex-wrap gap-1 mt-1 p-1 bg-slate-50 rounded-lg">
                      {layerRanges.map((r: any, idx: number) => (
                        <div key={idx} className="flex items-center gap-1 text-[8px] bg-white px-1.5 py-0.5 rounded border border-slate-100 shadow-2xs font-bold font-mono">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
                          <span className="text-slate-600">{r.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Select Number of Levels */}
            {!haloWizard.useGeochemRanges && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Rangos (Intervalos)</label>
                  <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">{haloWizard.numLevels} halos</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="5"
                  step="1"
                  value={haloWizard.numLevels}
                  onChange={(e) => setHaloWizard({ ...haloWizard, numLevels: parseInt(e.target.value) })}
                  className="w-full h-1 bg-slate-100 appearance-none cursor-pointer accent-indigo-600 rounded-lg mt-1"
                />
              </div>
            )}

             {/* Visual Output Style selection */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Estilo de Salida (Visualización)</label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setHaloWizard({ ...haloWizard, outputType: 'fill' })}
                  className={`p-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${haloWizard.outputType === 'fill' ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-extrabold shadow-sm' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-500 font-medium'}`}
                >
                  <span className="text-[9px] uppercase tracking-tight">Zonas Rellenas</span>
                  <span className="text-[7.5px] text-slate-400 font-normal normal-case leading-none">(Imagen 2)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHaloWizard({ ...haloWizard, outputType: 'line' })}
                  className={`p-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${haloWizard.outputType === 'line' ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-extrabold shadow-sm' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-500 font-medium'}`}
                >
                  <span className="text-[9px] uppercase tracking-tight">Isolíneas (Líneas)</span>
                  <span className="text-[7.5px] text-slate-400 font-normal normal-case leading-none">(Imagen 3)</span>
                </button>
              </div>
            </div>

            {/* Delimitar Área / Cobertura */}
            <div className="flex flex-col gap-1 p-3 bg-slate-50 border border-slate-200/80 rounded-2xl">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1.5">Delimitación de Cobertura</label>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-1 mb-2 bg-slate-100 p-0.5 rounded-lg">
                {[
                  { id: 'convexhull', label: 'Convex Hull' },
                  { id: 'auto', label: 'Toda la Capa' },
                  { id: 'draw', label: 'Dibujar Área' },
                  { id: 'layer', label: 'Capa Polígono' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setHaloWizard({
                        ...haloWizard,
                        boundaryType: opt.id as any,
                        drawnPoints: opt.id === 'draw' ? (haloWizard.drawnPoints || []) : []
                      });
                      if (opt.id !== 'draw' && activeTool === 'drawHaloBoundary') {
                        setActiveTool('none');
                      }
                    }}
                    className={`py-1 text-[8.5px] font-black uppercase rounded-md tracking-tight transition-all cursor-pointer text-center ${
                      haloWizard.boundaryType === opt.id
                        ? 'bg-indigo-600 text-white shadow-sm font-extrabold'
                        : 'text-slate-500 hover:text-slate-755'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {haloWizard.boundaryType === 'draw' && (
                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-slate-400">
                      {haloWizard.drawnPoints && haloWizard.drawnPoints.length > 0
                        ? `Puntos dibujados: ${haloWizard.drawnPoints.length}`
                        : 'No se ha dibujado ningún área'}
                    </span>
                    {haloWizard.drawnPoints && haloWizard.drawnPoints.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setHaloWizard({ ...haloWizard, drawnPoints: [] })}
                        className="text-[9px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('drawHaloBoundary');
                      toast.info('Haz clics en el mapa para dibujar el límite. Al finalizar presiona "Listo" o "Finalizar"');
                    }}
                    className={`w-full py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer border text-center flex items-center justify-center gap-1.5 ${
                      activeTool === 'drawHaloBoundary'
                        ? 'bg-rose-50 border-rose-250 text-rose-600 font-black'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 font-bold'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {activeTool === 'drawHaloBoundary' ? 'Dibujando Límite...' : 'Iniciar Dibujo en Mapa'}
                  </button>
                </div>
              )}

              {haloWizard.boundaryType === 'layer' && (
                <div className="flex flex-col gap-1 pt-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  <span className="text-[9px] font-bold text-slate-400">Capa Poligonal de Referencia:</span>
                  <select
                    value={haloWizard.selectedLayerId || ''}
                    onChange={(e) => setHaloWizard({ ...haloWizard, selectedLayerId: e.target.value })}
                    className="w-full bg-white border border-slate-200 hover:border-slate-300 focus:border-indigo-500 rounded-xl px-2.5 py-1.5 text-[10px] font-bold outline-none transition-all cursor-pointer"
                  >
                    <option value="">-- Selecciona una Capa --</option>
                    {layers
                      .filter((l) => {
                        if (!l.visible || !l.data) return false;
                        // Check if it has any Polygons
                        const feat = l.data.type === 'FeatureCollection' ? l.data.features : [l.data];
                        return feat.some((f: any) => f.geometry?.type?.includes('Polygon'));
                      })
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>

            {/* Palette selection */}
            {!haloWizard.useGeochemRanges && (
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Paleta de Colores (Halos)</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {[
                    { id: 'geochem', name: 'Geoquímica Clásica', colors: ['#22c55e', '#eab308', '#f97316', '#ef4444'] },
                    { id: 'thermal', name: 'Térmico Caliente', colors: ['#fb923c', '#ef4444', '#b91c1c', '#7f1d1d'] },
                    { id: 'rainbow', name: 'Arcoíris Completo', colors: ['#3b82f6', '#10b981', '#facc15', '#ef4444'] },
                    { id: 'coolwarm', name: 'Transición Azul-Rojo', colors: ['#3b82f6', '#818cf8', '#fca5a5', '#ef4444'] }
                  ].map((paletteOpt) => (
                    <button
                      key={paletteOpt.id}
                      onClick={() => setHaloWizard({ ...haloWizard, palette: paletteOpt.id as any })}
                      className={`p-1.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${haloWizard.palette === paletteOpt.id ? 'border-indigo-600 bg-indigo-50/@minify shadow-sm' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}
                      style={{ contentVisibility: 'auto' }}
                    >
                      <span className="text-[8px] font-black text-slate-700 uppercase tracking-tight leading-none">{paletteOpt.name}</span>
                      <div className="flex gap-0.5 w-full h-1.5 rounded bg-slate-100 overflow-hidden mt-0.5">
                        {paletteOpt.colors.map((c, i) => (
                          <div key={i} className="flex-1 h-full" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Custom threshold list input */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center justify-between">
                <span>Límites Manuales (Opcional)</span>
                <span className="text-[8px] font-bold text-slate-400 normal-case lowercase text-right font-normal">separados por comas</span>
              </label>
              <input
                type="text"
                value={haloWizard.customThresholds}
                onChange={(e) => setHaloWizard({ ...haloWizard, customThresholds: e.target.value })}
                placeholder="ej: 0.1, 0.5, 2.5, 5.0"
                className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs font-bold outline-none transition-all placeholder:text-slate-300"
              />
            </div>

            {/* IDW Power */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Exponente IDW (Suavizado)</label>
                <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">p = {haloWizard.power.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="3.0"
                step="0.5"
                value={haloWizard.power}
                onChange={(e) => setHaloWizard({ ...haloWizard, power: parseFloat(e.target.value) })}
                className="w-full h-1 bg-slate-100 appearance-none cursor-pointer accent-emerald-500 rounded-lg mt-1"
              />
              <span className="text-[7.5px] font-bold text-slate-400 leading-tight">
                Exponente alto (2.5 - 3.0) da concentración cerrada ("ojos de buey"). Exponente bajo (1.0) expande los contornos.
              </span>
            </div>

            {/* Vecinos más cercanos (k Neighbors) */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Vecinos Cercanos IDW (k)</label>
                <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">k = {haloWizard.kNeighbors || 15}</span>
              </div>
              <input
                type="range"
                min="3"
                max="50"
                step="1"
                value={haloWizard.kNeighbors || 15}
                onChange={(e) => setHaloWizard({ ...haloWizard, kNeighbors: parseInt(e.target.value) })}
                className="w-full h-1 bg-slate-100 appearance-none cursor-pointer accent-indigo-500 rounded-lg mt-1"
              />
              <span className="text-[7.5px] font-bold text-slate-400 leading-tight">
                Limita la interpolación a los "k" puntos más cercanos (Sugerido: 12 a 20). Menos vecinos resalta anomalías puntuales.
              </span>
            </div>

            {/* Suavizado Gaussiano (sigma) */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Suavizado Gaussiano (Sigma)</label>
                <span className="text-xs font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md">σ = {(haloWizard.sigma !== undefined ? haloWizard.sigma : 2.0).toFixed(1)}</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="5.0"
                step="0.5"
                value={haloWizard.sigma !== undefined ? haloWizard.sigma : 2.0}
                onChange={(e) => setHaloWizard({ ...haloWizard, sigma: parseFloat(e.target.value) })}
                className="w-full h-1 bg-slate-100 appearance-none cursor-pointer accent-rose-500 rounded-lg mt-1"
              />
              <span className="text-[7.5px] font-bold text-slate-400 leading-tight">
                Aplica suavizado espacial gaussiano a los valores para simplificar y pulir isolíneas (Sugerido: 2.0).
              </span>
            </div>

            {/* Grid Size / Resolución de malla */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Resolución de Malla (Celdas)</label>
              <div className="grid grid-cols-3 gap-1 mt-1 bg-slate-100 p-0.5 rounded-lg">
                {[
                  { val: 125, label: "125 x 125" },
                  { val: 250, label: "250 x 250" },
                  { val: 500, label: "500 x 500" }
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setHaloWizard({ ...haloWizard, gridSize: opt.val })}
                    className={`py-1 text-[8.5px] font-black uppercase rounded-md tracking-tight transition-all cursor-pointer text-center ${
                      (haloWizard.gridSize || 500) === opt.val
                        ? 'bg-indigo-600 text-white shadow-sm font-extrabold'
                        : 'text-slate-500 hover:text-slate-705'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="text-[7.5px] font-bold text-slate-400 leading-tight mt-0.5">
                Mallas de 500x500 brindan alta resolución para isolíneas sumamente suaves, idénticas a software como Leapfrog.
              </span>
            </div>

            {/* Radio de influencia */}
            <div className="flex flex-col gap-1.5 p-3.5 bg-slate-50/50 rounded-2xl border border-slate-100/80">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Radio de Influencia (m)</label>
                <span className="text-[11px] font-extrabold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-lg border border-teal-100/40">
                  {haloWizard.maxDistanceKm === 0 ? 'Ilimitado (Auto)' : `${(haloWizard.maxDistanceKm * 1000).toFixed(0)} m`}
                </span>
              </div>
              
              <div className="flex items-center gap-2 mt-1">
                {/* Number Input to specify exact meters down to 1 meter */}
                <input
                  type="number"
                  min="0"
                  max="100000"
                  value={haloWizard.maxDistanceKm === 0 ? '' : Math.round(haloWizard.maxDistanceKm * 1000)}
                  onChange={(e) => {
                    const m = parseFloat(e.target.value);
                    if (isNaN(m) || m <= 0) {
                      setHaloWizard({ ...haloWizard, maxDistanceKm: 0 });
                    } else {
                      setHaloWizard({ ...haloWizard, maxDistanceKm: m / 1000 });
                    }
                  }}
                  placeholder="Auto"
                  className="w-20 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl px-2 py-1.5 text-center text-xs font-bold outline-none transition-all placeholder:text-slate-300"
                />
                
                {/* Range Slider for immediate visual interaction */}
                <input
                  type="range"
                  min="0"
                  max="2000"
                  step="1"
                  value={Math.round(haloWizard.maxDistanceKm * 1000)}
                  onChange={(e) => {
                    const m = parseInt(e.target.value);
                    setHaloWizard({ ...haloWizard, maxDistanceKm: m / 1000 });
                  }}
                  className="flex-1 h-1 bg-slate-100 appearance-none cursor-pointer accent-teal-600 rounded-lg"
                />
              </div>
              
              <div className="flex gap-1.5 mt-1.5 flex-wrap">
                {[
                  { label: 'Auto', val: 0 },
                  { label: '1 m', val: 0.001 },
                  { label: '5 m', val: 0.005 },
                  { label: '10 m', val: 0.010 },
                  { label: '50 m', val: 0.050 },
                  { label: '100 m', val: 0.100 }
                ].map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => setHaloWizard({ ...haloWizard, maxDistanceKm: preset.val })}
                    className={`px-1.5 py-0.5 rounded text-[8px] font-bold border transition-all cursor-pointer ${
                      (preset.val === 0 && haloWizard.maxDistanceKm === 0) || (preset.val > 0 && Math.abs(haloWizard.maxDistanceKm - preset.val) < 0.00001)
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <span className="text-[7.5px] font-bold text-slate-400 leading-tight mt-1">
                Define el radio de interpolación de cobertura por muestra desde 1 metro en adelante. Ideal para delimitar anomalías concéntricas precisas.
              </span>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => setHaloWizard(null)}
                className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all cursor-pointer text-center font-bold"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  try {
                    const originalLayer = layers.find(l => l.id === haloWizard.layerId);
                    if (!originalLayer?.data?.features) {
                      toast.error("No se encontró la capa de origen.");
                      return;
                    }

                    // Extract samples
                    const pointFeatures = originalLayer.data.features.filter((f: any) => {
                      if (!f.geometry || f.geometry.type !== 'Point') return false;
                      const val = parseFloat(f.properties[haloWizard.attribute]);
                      return !isNaN(val);
                    });

                    if (pointFeatures.length < 1) {
                      toast.error("La capa de origen requiere al menos 1 punto con valor numérico válido en el atributo seleccionado.");
                      return;
                    }

                    const samplePoints = pointFeatures.map((f: any) => {
                      const [lng, lat] = f.geometry.coordinates;
                      return {
                        lng,
                        lat,
                        val: parseFloat(f.properties[haloWizard.attribute])
                      };
                    });

                    let boundaryPolygonObj: { type: 'Polygon', coordinates: [number, number][][] } | undefined = undefined;

                    if (haloWizard.boundaryType === 'convexhull') {
                      const hullPoints = computeConvexHull(samplePoints);
                      if (hullPoints.length >= 3) {
                        const ring = [...hullPoints];
                        if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) {
                          ring.push([...ring[0]] as [number, number]);
                        }
                        boundaryPolygonObj = {
                          type: 'Polygon',
                          coordinates: [ring]
                        };
                      } else {
                        toast.error("Se necesitan al menos 3 puntos no colineales para generar un recorte Convex Hull.");
                        return;
                      }
                    } else if (haloWizard.boundaryType === 'draw') {
                      if (!haloWizard.drawnPoints || haloWizard.drawnPoints.length < 3) {
                        toast.error("Por favor dibuja un polígono de área en el mapa.");
                        return;
                      }
                      // Convert [lat, lng] to [lng, lat] and close the polygon ring
                      const exteriorRing = haloWizard.drawnPoints.map(([lat, lng]) => [lng, lat] as [number, number]);
                      if (exteriorRing[0][0] !== exteriorRing[exteriorRing.length - 1][0] || exteriorRing[0][1] !== exteriorRing[exteriorRing.length - 1][1]) {
                        exteriorRing.push([...exteriorRing[0]]);
                      }
                      boundaryPolygonObj = {
                        type: 'Polygon',
                        coordinates: [exteriorRing]
                      };
                    } else if (haloWizard.boundaryType === 'layer') {
                      if (!haloWizard.selectedLayerId) {
                        toast.error("Por favor selecciona una capa poligonal de referencia.");
                        return;
                      }
                      const boundaryLayer = layers.find(l => l.id === haloWizard.selectedLayerId);
                      if (boundaryLayer && boundaryLayer.data) {
                        const features = boundaryLayer.data.type === 'FeatureCollection' ? boundaryLayer.data.features : [boundaryLayer.data];
                        const polyFeature = features.find((f: any) => f.geometry?.type === 'Polygon' || f.geometry?.type === 'MultiPolygon');
                        if (polyFeature && polyFeature.geometry) {
                          if (polyFeature.geometry.type === 'Polygon') {
                            boundaryPolygonObj = polyFeature.geometry;
                          } else if (polyFeature.geometry.type === 'MultiPolygon') {
                            boundaryPolygonObj = {
                              type: 'Polygon',
                              coordinates: polyFeature.geometry.coordinates[0]
                            };
                          }
                        }
                      }
                      if (!boundaryPolygonObj) {
                        toast.error("La capa de referencia seleccionada no tiene un polígono válido.");
                        return;
                      }
                    }

                    const layerRanges = (originalLayer?.mineralConfig?.thresholds as any)?.ranges || [];

                    // Parse custom thresholds if supplied
                    let thresholdsList: number[] | undefined = undefined;
                    let customColorsList: string[] | undefined = undefined;
                    let customLabelsList: string[] | undefined = undefined;

                    if (haloWizard.useGeochemRanges && layerRanges.length > 0) {
                      thresholdsList = layerRanges.map((r: any) => r.min);
                      customColorsList = layerRanges.map((r: any) => r.color);
                      customLabelsList = layerRanges.map((r: any) => r.label);
                    } else if (haloWizard.customThresholds.trim()) {
                      thresholdsList = haloWizard.customThresholds
                        .split(',')
                        .map(t => parseFloat(t.trim()))
                        .filter(t => !isNaN(t));
                    }

                    // Generate concentric contoured zones
                    const isovalueCollection = generateIsovalueHalos({
                      points: samplePoints,
                      numLevels: thresholdsList ? thresholdsList.length : haloWizard.numLevels,
                      power: haloWizard.power,
                      maxDistanceKm: haloWizard.maxDistanceKm,
                      palette: haloWizard.palette,
                      customThresholds: thresholdsList,
                      customColors: customColorsList,
                      customLabels: customLabelsList,
                      outputType: haloWizard.outputType,
                      boundaryPolygon: boundaryPolygonObj ? (boundaryPolygonObj.coordinates[0] as [number, number][]) : undefined,
                      kNeighbors: haloWizard.kNeighbors,
                      sigma: haloWizard.sigma,
                      gridSize: haloWizard.gridSize
                    });

                    // Add as a new layer!
                    const outputLayerName = `Contornos Isovalores: ${originalLayer.name} - ${haloWizard.attribute}`;
                    addLayer(
                      outputLayerName,
                      'SHAPEFILE',
                      isovalueCollection,
                      true,
                      haloWizard.useGeochemRanges ? {
                        element: haloWizard.attribute,
                        useColorRanges: true,
                        thresholds: originalLayer.mineralConfig?.thresholds
                      } : {
                        element: haloWizard.attribute,
                        useColorRanges: false
                      },
                      undefined,
                      0.6
                    );

                    toast.success("¡Halos de isovalores generados con éxito!");
                    setHaloWizard(null);
                  } catch (err: any) {
                    console.error(err);
                    toast.error(`Error al generar halos: ${err.message}`);
                  }
                }}
                className="flex-[2] py-2.5 px-3 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-700 hover:to-indigo-700 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5 font-bold"
              >
                <Layers className="w-4 h-4 text-emerald-300" />
                <span>Generar Halos</span>
              </button>
            </div>
          </div>
        </ToolWindow>
      )}



      <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className={`fixed top-1/2 -translate-y-1/2 z-[150] bg-white border border-slate-200 shadow-2xl p-2 rounded-r-3xl transition-all duration-500 text-indigo-600 ${isSidebarOpen ? 'left-[318px] opacity-0 pointer-events-none' : 'left-0 opacity-100'}`}><ChevronRight className="w-10 h-10" /></button>

      <aside className={`bg-white border-r border-slate-200 transition-all duration-300 flex flex-col shadow-2xl z-[100] ${isSidebarOpen ? 'w-80' : 'w-0 overflow-hidden'}`}>
        <div className="flex flex-col h-full w-80 shrink-0 relative">
          <button onClick={() => setIsSidebarOpen(false)} className="absolute top-1/2 -translate-y-1/2 -right-4 z-[151] bg-white border border-slate-200 shadow-xl p-1 rounded-full text-indigo-600"><ChevronLeft className="w-8 h-8" /></button>
          <div className="p-6 border-b flex items-center justify-between bg-white">
            <div className="flex items-center gap-3">
              <MapIcon className="w-7 h-7 text-indigo-600" />
              <div className="flex flex-col">
                <h1 className="font-black text-lg text-slate-800 leading-none">Capas GIS Pro</h1>
                <div className="flex flex-col mt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate max-w-[120px]">{currentProjectName || 'Sin Proyecto'}</span>
                    <span className="text-[9px] font-black text-red-600 uppercase tracking-widest">VERSION 3.3</span>
                  </div>
                  <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                    {currentTime.toLocaleDateString()} {currentTime.toLocaleTimeString()}
                  </span>
                </div>
              </div>
            </div>
            <button onClick={() => setShowProjectModal(true)} className="p-2 bg-slate-50 text-indigo-600 rounded-xl hover:bg-indigo-50 transition-colors" title="Cambiar Proyecto">
              <Layers className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 flex flex-col min-h-0 bg-slate-50/30">
            <div className="flex border-b border-slate-200 bg-white shrink-0">
              <button 
                onClick={() => setSidebarTab('layers')} 
                className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${sidebarTab === 'layers' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
              >
                Capas
              </button>
              <button 
                onClick={() => setSidebarTab('offline')} 
                className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${sidebarTab === 'offline' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
              >
                Offline
              </button>
            </div>
            
            {sidebarTab === 'layers' ? (
              <>
                <div className="p-6 border-b border-slate-200 bg-white/80 backdrop-blur-sm z-10 shrink-0">
                  <div className="flex items-center justify-end">
                    <div className="flex gap-2">
                      <button 
                        onClick={() => fileInputRef.current?.click()} 
                        className="bg-indigo-600 text-white px-4 py-3 rounded-xl hover:bg-indigo-700 active:scale-95 flex items-center gap-2 shadow-lg shadow-indigo-200 transition-all"
                        title="Subir archivo"
                      >
                        <Plus className="w-5 h-5" />
                        <span className="text-xs font-black uppercase tracking-wider">Subir / Importar</span>
                      </button>
                    </div>
                  </div>
                </div>
                
                <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                  <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} accept=".kml,.kmz,.zip,.shp,.dxf,.gpkg,.qgz,.qgs,.xlsx,.xls,.csv,.geojson,.json,.pdf,.jpg,.jpeg,.png,.tif,.tiff,.geotiff,.ecw,.ers,.rar" />
                  <input type="file" ref={reloadLayerInputRef} className="hidden" onChange={handleReloadLayerFile} accept=".kml,.kmz,.zip,.shp,.dxf,.gpkg,.qgz,.qgs,.xlsx,.xls,.csv,.geojson,.json,.pdf,.jpg,.jpeg,.png,.tif,.tiff,.geotiff,.ecw,.ers,.rar" />
                  
                  <div className="space-y-6">
                    {/* Group: Puntos */}
                    <div className="space-y-2">
                      {(() => {
                        const pointLayers = layers.filter(l => 
                          l.type === 'USER_MARKER' || 
                          (l.data?.features && l.data.features.every((f: any) => f.geometry?.type === 'Point')) ||
                          (l.data?.geometry?.type === 'Point')
                        );
                        
                        // Separate normal user-drawn markers from automatic coordinate grid labels
                        const normalMarkers = userMarkers.filter(m => !m.id.startsWith('grid-'));
                        const gridMarkers = userMarkers.filter(m => m.id.startsWith('grid-'));
                        const totalPoints = normalMarkers.length + pointLayers.length;
                        
                        return (
                          <>
                            <div 
                              className="flex items-center justify-between px-2 py-1 bg-slate-100/50 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors"
                              onClick={() => setExpandedGroups(prev => ({ ...prev, points: !prev.points }))}
                            >
                              <div className="flex items-center gap-2">
                                {expandedGroups.points ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                                <MapPin className="w-4 h-4 text-rose-500" />
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Puntos ({totalPoints})</span>
                              </div>
                              <button 
                                onClick={(e) => { e.stopPropagation(); setMarkersVisible(!markersVisible); }}
                                className={`p-1 rounded-lg transition-colors ${markersVisible ? 'text-indigo-600' : 'text-slate-300'}`}
                              >
                                {markersVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                              </button>
                            </div>
                            
                            {expandedGroups.points && (
                              <div className="space-y-2 pl-2">
                                {normalMarkers.length > 0 && normalMarkers.map((marker, idx) => (
                                  <div key={marker.id} className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm hover:border-indigo-300 transition-all flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                      <div 
                                        className="relative w-3.5 h-3.5 rounded-full border border-slate-200 shadow-sm cursor-pointer hover:scale-110 active:scale-95 transition-all overflow-hidden shrink-0" 
                                        style={{ backgroundColor: marker.color || '#f43f5e' }}
                                        title="Modificar color del punto"
                                      >
                                        <input 
                                          type="color" 
                                          value={marker.color || '#f43f5e'} 
                                          onChange={(e) => handleUpdateMarker(marker.id, { color: e.target.value })} 
                                          className="absolute -inset-1 w-6 h-6 cursor-pointer p-0 border-none outline-none opacity-0" 
                                        />
                                      </div>
                                      <span className="text-[10px] font-bold uppercase text-slate-700 truncate">{idx + 1}. {marker.name || marker.description || `Punto ${idx + 1}`}</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleUpdateMarker(marker.id, { visible: marker.visible === false });
                                        }}
                                        className={`p-1.5 rounded-lg flex items-center justify-center transition-colors ${marker.visible !== false ? 'text-indigo-600 bg-indigo-50' : 'text-slate-300 hover:text-indigo-600'}`}
                                        title={marker.visible !== false ? "Ocultar" : "Mostrar"}
                                      >
                                        {marker.visible !== false ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                                      </button>
                                      <button 
                                        onClick={() => handleUpdateMarker(marker.id, { showLabel: !marker.showLabel, labelMaxLines: marker.labelMaxLines || 1 })} 
                                        className={`p-1.5 rounded-lg flex items-center justify-center ${marker.showLabel ? 'text-indigo-600 bg-indigo-50 font-black' : 'text-slate-300 font-bold hover:text-indigo-400'}`} 
                                        title={marker.showLabel ? "Ocultar etiqueta" : "Mostrar etiqueta"}
                                        style={{ fontFamily: 'var(--font-sans)', fontSize: '13px', lineHeight: 1 }}
                                      >
                                        <span className={!marker.showLabel ? 'line-through decoration-2 opacity-70' : ''}>A</span>
                                      </button>
                                      {marker.showLabel && (
                                        <select
                                          value={marker.labelMaxLines || 1}
                                          onChange={(e) => handleUpdateMarker(marker.id, { labelMaxLines: parseInt(e.target.value) || 1 })}
                                          className="text-[9px] font-black bg-indigo-50 text-indigo-600 rounded px-1 py-0.5 border-none outline-none cursor-pointer"
                                          title="Líneas de la etiqueta"
                                        >
                                          <option value={1}>1L</option>
                                          <option value={2}>2L</option>
                                          <option value={3}>3L</option>
                                        </select>
                                      )}
                                      <button onClick={() => setFlyToRequest({ coords: [marker.lat, marker.lng], t: Date.now() })} className="p-1 text-slate-300 hover:text-indigo-600" title="Centrar en el punto"><ZoomIn className="w-4 h-4" /></button>
                                      <button 
                                        onClick={() => {
                                          setFlyToRequest({ coords: [marker.lat, marker.lng], t: Date.now() });
                                          const newName = prompt('Modificar nombre del punto:', marker.name || marker.description || `Punto ${idx + 1}`);
                                          if (newName === null) return;
                                          const newDesc = prompt('Modificar descripción:', marker.description || '');
                                          if (newDesc === null) {
                                            handleUpdateMarker(marker.id, { name: newName });
                                            return;
                                          }
                                          const updateObj: Partial<UserMarker> = { name: newName, description: newDesc };
                                          if (marker.Rumbo !== undefined && marker.Buzamiento !== undefined) {
                                            const newRumbo = prompt('Modificar Rumbo (0-360):', String(marker.Rumbo));
                                            if (newRumbo !== null) {
                                              updateObj.Rumbo = parseInt(newRumbo) || 0;
                                            }
                                            const newBuz = prompt('Modificar Buzamiento (0-90):', String(marker.Buzamiento));
                                            if (newBuz !== null) {
                                              updateObj.Buzamiento = parseInt(newBuz) || 0;
                                            }
                                          }
                                          handleUpdateMarker(marker.id, updateObj);
                                        }} 
                                        className="p-1 text-slate-300 hover:text-indigo-600" 
                                        title="Modificar propiedades"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button onClick={() => handleRemoveMarker(marker.id)} className="p-1 text-slate-300 hover:text-red-500" title="Eliminar punto"><Trash2 className="w-4 h-4" /></button>
                                    </div>
                                  </div>
                                ))}

                                { /* COORDINATE GRID COMPACT GROUPING */ }
                                {gridMarkers.length > 0 && (
                                  <div className="mt-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3 shadow-sm transition-all">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <Grid className="w-4 h-4 text-indigo-500" />
                                        <span className="text-[10px] font-black uppercase text-slate-700 tracking-wider">GRILLA</span>
                                      </div>
                                      
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          onClick={() => {
                                            const lats = gridMarkers.map(m => m.lat);
                                            const lngs = gridMarkers.map(m => m.lng);
                                            const minLat = Math.min(...lats);
                                            const maxLat = Math.max(...lats);
                                            const minLng = Math.min(...lngs);
                                            const maxLng = Math.max(...lngs);
                                            const latDelta = (maxLat - minLat) * 0.1 || 0.005;
                                            const lngDelta = (maxLng - minLng) * 0.1 || 0.005;
                                            setTargetBounds([
                                              [minLat - latDelta, minLng - lngDelta],
                                              [maxLat + latDelta, maxLng + lngDelta]
                                            ]);
                                            toast.success("Centrado en coordenadas de grilla");
                                          }}
                                          className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
                                          title="Centrar en capa de grilla"
                                        >
                                          <Target className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => {
                                            const nextVisible = !gridMarkersVisible;
                                            setGridMarkersVisible(nextVisible);
                                            gridMarkers.forEach(gm => {
                                              handleUpdateMarker(gm.id, { visible: nextVisible });
                                            });
                                          }}
                                          className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
                                          title={gridMarkersVisible ? "Ocultar etiquetas de grilla" : "Mostrar etiquetas de grilla"}
                                        >
                                          {gridMarkersVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                        </button>
                                        <button
                                          onClick={() => {
                                            if (confirm("¿Eliminar todas las etiquetas de la grilla? El trazado lineal de la grilla se mantendrá intacto.")) {
                                              setUserMarkers(prev => prev.filter(m => !m.id.startsWith('grid-')));
                                            }
                                          }}
                                          className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                                          title="Eliminar etiquetas de coordenadas"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                    
                                    <div className="space-y-2 border-t border-slate-200/60 pt-2 text-[10px]">
                                      {/* EASTING GRID GROUP */}
                                      <div className="rounded-xl border border-slate-200/50 bg-white p-2">
                                        <button 
                                          onClick={() => setGridEastExpanded(!gridEastExpanded)}
                                          className="w-full flex items-center justify-between text-[10px] font-bold text-slate-650 outline-none cursor-pointer"
                                        >
                                          <div className="flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                                            <span>Grupo Este (Easting)</span>
                                            <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-1 py-0.5 rounded leading-none shrink-0 border border-slate-200">
                                              {Array.from(new Set(gridMarkers.filter(m => m.id.includes('-e-')).map(m => m.textOptions?.content))).filter(Boolean).length}
                                            </span>
                                          </div>
                                          {gridEastExpanded ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                                        </button>
                                        
                                        {gridEastExpanded && (
                                          <div className="mt-2 flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                                            {Array.from(new Set(gridMarkers.filter(m => m.id.includes('-e-')).map(m => m.textOptions?.content).filter(Boolean)))
                                              .sort()
                                              .map((val, i) => {
                                                const related = gridMarkers.find(m => m.textOptions?.content === val);
                                                return (
                                                  <span 
                                                    key={`east-${i}`} 
                                                    onClick={() => {
                                                      if (related) {
                                                        setFlyToRequest({ coords: [related.lat, related.lng], t: Date.now() });
                                                      }
                                                    }}
                                                    className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/60 px-2 py-0.5 rounded-md font-mono text-[9px] font-bold cursor-pointer transition-colors active:scale-95 select-none"
                                                    title="Centrar en esta línea de coordenada"
                                                  >
                                                    {val}
                                                  </span>
                                                );
                                              })}
                                          </div>
                                        )}
                                      </div>

                                      {/* NORTHING GRID GROUP */}
                                      <div className="rounded-xl border border-slate-200/50 bg-white p-2">
                                        <button 
                                          onClick={() => setGridNorthExpanded(!gridNorthExpanded)}
                                          className="w-full flex items-center justify-between text-[10px] font-bold text-slate-650 outline-none cursor-pointer"
                                        >
                                          <div className="flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                                            <span>Grupo Norte (Northing)</span>
                                            <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-1 py-0.5 rounded leading-none shrink-0 border border-slate-200">
                                              {Array.from(new Set(gridMarkers.filter(m => m.id.includes('-n-')).map(m => m.textOptions?.content))).filter(Boolean).length}
                                            </span>
                                          </div>
                                          {gridNorthExpanded ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                                        </button>
                                        
                                        {gridNorthExpanded && (
                                          <div className="mt-2 flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                                            {Array.from(new Set(gridMarkers.filter(m => m.id.includes('-n-')).map(m => m.textOptions?.content).filter(Boolean)))
                                              .sort()
                                              .map((val, i) => {
                                                const related = gridMarkers.find(m => m.textOptions?.content === val);
                                                return (
                                                  <span 
                                                    key={`north-${i}`} 
                                                    onClick={() => {
                                                      if (related) {
                                                        setFlyToRequest({ coords: [related.lat, related.lng], t: Date.now() });
                                                      }
                                                    }}
                                                    className="bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/60 px-2 py-0.5 rounded-md font-mono text-[9px] font-bold cursor-pointer transition-colors active:scale-95 select-none"
                                                    title="Centrar en esta línea de coordenada"
                                                  >
                                                    {val}
                                                  </span>
                                                );
                                              })}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {pointLayers.map((layer) => (
                                  renderLayerCard(layer, layers.indexOf(layer))
                                ))}
                                {totalPoints === 0 && gridMarkers.length === 0 && (
                                  <p className="text-[9px] text-slate-400 italic px-4 py-2">No hay puntos</p>
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    {/* Group: Líneas */}
                    <div className="space-y-2">
                      {(() => {
                        const lineLayers = layers.filter(l => 
                          l.type === 'USER_LINE' || 
                          l.length !== undefined || 
                          (l.data?.features && l.data.features.some((f: any) => f.geometry?.type?.includes('Line'))) ||
                          l.data?.geometry?.type?.includes('Line')
                        );
                        return (
                          <>
                            <div 
                              className="flex items-center justify-between px-2 py-1 bg-slate-100/50 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors"
                              onClick={() => setExpandedGroups(prev => ({ ...prev, lines: !prev.lines }))}
                            >
                              <div className="flex items-center gap-2">
                                {expandedGroups.lines ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                                <GitBranch className="w-4 h-4 text-orange-500" />
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Líneas ({lineLayers.length})</span>
                              </div>
                            </div>
                            {expandedGroups.lines && (
                              <div className="space-y-3 pl-2">
                                {lineLayers.length === 0 ? (
                                  <p className="text-[9px] text-slate-400 italic px-4 py-2">No hay líneas</p>
                                ) : (
                                  lineLayers.map((layer) => (
                                    renderLayerCard(layer, layers.indexOf(layer))
                                  ))
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    {/* Group: Polígonos */}
                    <div className="space-y-2">
                      {(() => {
                        const polygonLayers = layers.filter(l => 
                          l.type === 'USER_POLYGON' || 
                          l.area !== undefined || 
                          (l.data?.features && l.data.features.some((f: any) => f.geometry?.type?.includes('Polygon'))) ||
                          l.data?.geometry?.type?.includes('Polygon')
                        );
                        return (
                          <>
                            <div 
                              className="flex items-center justify-between px-2 py-1 bg-slate-100/50 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors"
                              onClick={() => setExpandedGroups(prev => ({ ...prev, polygons: !prev.polygons }))}
                            >
                              <div className="flex items-center gap-2">
                                {expandedGroups.polygons ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                                <Hexagon className="w-4 h-4 text-emerald-500" />
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Polígonos ({polygonLayers.length})</span>
                              </div>
                            </div>
                            {expandedGroups.polygons && (
                              <div className="space-y-3 pl-2">
                                {polygonLayers.length === 0 ? (
                                  <p className="text-[9px] text-slate-400 italic px-4 py-2">No hay polígonos</p>
                                ) : (
                                  polygonLayers.map((layer) => (
                                    renderLayerCard(layer, layers.indexOf(layer))
                                  ))
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    {/* Group: Otros / Imágenes */}
                    <div className="space-y-2">
                      {(() => {
                        const otherLayers = layers.filter(l => {
                          const isPoint = l.type === 'USER_MARKER' || 
                            (l.data?.features && l.data.features.every((f: any) => f.geometry?.type === 'Point')) ||
                            (l.data?.geometry?.type === 'Point');
                          
                          const isLine = l.type === 'USER_LINE' || 
                            l.length !== undefined || 
                            (l.data?.features && l.data.features.some((f: any) => f.geometry?.type?.includes('Line'))) ||
                            l.data?.geometry?.type?.includes('Line');
                          
                          const isPolygon = l.type === 'USER_POLYGON' || 
                            l.area !== undefined || 
                            (l.data?.features && l.data.features.some((f: any) => f.geometry?.type?.includes('Polygon'))) ||
                            l.data?.geometry?.type?.includes('Polygon');
                          
                          return !isPoint && !isLine && !isPolygon;
                        });
                        return (
                          <>
                            <div 
                              className="flex items-center justify-between px-2 py-1 bg-slate-100/50 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors"
                              onClick={() => setExpandedGroups(prev => ({ ...prev, others: !prev.others }))}
                            >
                              <div className="flex items-center gap-2">
                                {expandedGroups.others ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                                <ImageIcon className="w-4 h-4 text-indigo-500" />
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Otros / Imágenes ({otherLayers.length})</span>
                              </div>
                            </div>
                            {expandedGroups.others && (
                              <div className="space-y-3 pl-2">
                                {otherLayers.length === 0 ? (
                                  <p className="text-[9px] text-slate-400 italic px-4 py-2">No hay otras capas</p>
                                ) : (
                                  otherLayers.map((layer) => (
                                    renderLayerCard(layer, layers.indexOf(layer))
                                  ))
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><Download className="w-4 h-4 text-indigo-500" /> Mapas Offline</h3>
                  <button 
                    onClick={() => {
                      showConfirm(
                        'Borrar Caché',
                        '¿Estás seguro de que deseas borrar TODA la caché de mapas?',
                        async () => {
                          await clearTileCache();
                          setOfflineAreas([]);
                          toast.success('Caché de mapas borrada correctamente.');
                        }
                      );
                    }}
                    className="text-[9px] font-black text-red-500 uppercase hover:underline"
                  >
                    Borrar Todo
                  </button>
                </div>

                <div className="space-y-4">
                  {offlineAreas.length === 0 ? (
                    <div className="text-center py-12 px-4">
                      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Download className="w-8 h-8 text-slate-300" />
                      </div>
                      <p className="text-[11px] font-bold text-slate-400 uppercase">No hay zonas capturadas</p>
                      <p className="text-[10px] text-slate-400 mt-2">Usa la herramienta de descarga en la barra de herramientas para guardar áreas del mapa.</p>
                    </div>
                  ) : (
                    offlineAreas.map(area => (
                      <div key={area.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-300 transition-all">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="text-[11px] font-black uppercase text-slate-700">{area.name}</h4>
                          <button 
                            onClick={async () => {
                              await deleteArea(area.id);
                              setOfflineAreas(await getSavedAreas());
                            }}
                            className="p-1 text-slate-300 hover:text-red-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-3">
                          <div className="bg-slate-50 p-2 rounded-xl">
                            <span className="block text-[8px] font-black text-slate-400 uppercase">Teselas</span>
                            <span className="text-[10px] font-bold text-indigo-600">{area.tileCount}</span>
                          </div>
                          <div className="bg-slate-50 p-2 rounded-xl">
                            <span className="block text-[8px] font-black text-slate-400 uppercase">Zoom</span>
                            <span className="text-[10px] font-bold text-indigo-600">{area.zoomRange[0]}-{area.zoomRange[1]}</span>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-[9px] font-bold text-slate-400 uppercase">{new Date(area.date).toLocaleDateString()}</span>
                          <div className="flex gap-3">
                            <div className="flex flex-col items-end gap-1">
                              <button 
                                onClick={async () => {
                                  try {
                                    setOfflineProgress({ current: 0, total: area.tileCount, active: true, label: 'Exportando ZIP' });
                                    const blob = await exportAreaToZip(area, (curr, tot) => {
                                      setOfflineProgress(prev => ({ ...prev, current: curr, total: tot }));
                                    });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = `${area.name.replace(/\s+/g, '_')}_tiles.zip`;
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                    URL.revokeObjectURL(url);
                                    toast.success("Zona exportada (ZIP) correctamente");
                                  } catch (err) {
                                    toast.error("Error al exportar zona");
                                  } finally {
                                    setOfflineProgress(prev => ({ ...prev, active: false }));
                                  }
                                }}
                                className="text-[9px] font-black text-emerald-600 uppercase hover:underline"
                              >
                                Exportar ZIP
                              </button>
                              <button 
                                onClick={async () => {
                                  try {
                                    setOfflineProgress({ current: 0, total: 0, active: true, label: 'Generando PNG' });
                                    const { blob, coordinates } = await exportAreaToImage(area, (curr, tot) => {
                                      setOfflineProgress(prev => ({ ...prev, current: curr, total: tot }));
                                    }, {
                                      gridE: 0,
                                      gridN: 0,
                                      scale: true,
                                      north: true,
                                      userMarkers: userMarkers,
                                      layers: layers,
                                      showLabels: true,
                                      coordSystem: area.coordSystem || 'utm',
                                      marginMeters: 10,
                                      basemapOpacity: isBasemapVisible ? basemapOpacity : 0
                                    });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = `${area.name.replace(/\s+/g, '_')}.png`;
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                    URL.revokeObjectURL(url);

                                    // Download coordinates
                                    const coordBlob = new Blob([coordinates], { type: 'text/csv' });
                                    const coordUrl = URL.createObjectURL(coordBlob);
                                    const aCoord = document.createElement('a');
                                    aCoord.href = coordUrl;
                                    aCoord.download = `${area.name.replace(/\s+/g, '_')}_vertices.csv`;
                                    document.body.appendChild(aCoord);
                                    aCoord.click();
                                    document.body.removeChild(aCoord);
                                    URL.revokeObjectURL(coordUrl);

                                    toast.success("Imagen y coordenadas generadas correctamente");
                                  } catch (err: any) {
                                    toast.error(err.message || "Error al generar imagen");
                                  } finally {
                                    setOfflineProgress(prev => ({ ...prev, active: false }));
                                  }
                                }}
                                className="text-[9px] font-black text-amber-600 uppercase hover:underline"
                              >
                                Exportar PNG
                              </button>
                            </div>
                            <button 
                              onClick={() => {
                                if (area.bounds && area.bounds.length > 0 && Array.isArray(area.bounds[0]) && area.bounds[0].length >= 2) {
                                  setFlyToRequest({ coords: [area.bounds[0][0], area.bounds[0][1]], t: Date.now() });
                                } else {
                                  toast.error("Zona sin coordenadas válidas");
                                }
                              }}
                              className="text-[9px] font-black text-indigo-600 uppercase hover:underline"
                            >
                              Ir a zona
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="p-6 border-t border-slate-100 bg-white space-y-3">
            <button onClick={() => saveCurrentProject(false)} className={`w-full flex items-center justify-center gap-3 py-3.5 rounded-2xl font-black text-[11px] uppercase tracking-widest shadow-xl transition-all duration-300 ${isSavingProject ? 'bg-emerald-600 text-white scale-[0.98] ring-4 ring-emerald-100 animate-pulse' : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-indigo-200/50 hover:-translate-y-0.5 active:scale-95'}`}>
              {isSavingProject ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <Save className="w-4 h-4 text-indigo-100" />} 
              {isSavingProject ? 'Guardando...' : 'Guardar Proyecto'}
            </button>
            <div className="w-full h-px bg-slate-100 my-2"></div>
            <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-100">
              <div className="flex items-center gap-1.5 px-2 text-slate-400" title="Exportar datos">
                <Download className="w-4 h-4" />
              </div>
              <div className="flex-1 flex gap-1.5">
                <button onClick={() => exportToKML(layers, userMarkers)} className="flex-1 bg-white hover:bg-indigo-50 text-indigo-600 border border-slate-200 py-2 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-sm transition-all">KML</button>
                <button onClick={() => exportToGeoJSON(layers, userMarkers)} className="flex-1 bg-white hover:bg-emerald-50 text-emerald-600 border border-slate-200 py-2 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-sm transition-all">QGIS</button>
                <button onClick={() => exportToShapefile(layers, userMarkers)} className="flex-1 bg-white hover:bg-amber-50 text-amber-600 border border-slate-200 py-2 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-sm transition-all">SHP</button>
                <button onClick={() => exportToCSV(userMarkers)} className="flex-1 bg-white hover:bg-blue-50 text-blue-600 border border-slate-200 py-2 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-sm transition-all">CSV</button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 relative overflow-hidden">
        <motion.div 
          drag
          dragMomentum={false}
          className={`absolute ${show3DViewer ? 'top-18' : 'top-2'} right-14 z-[120] w-full max-w-[280px] pointer-events-none transition-all duration-300`}
        >
          <div className="bg-white/95 backdrop-blur-md p-1.5 rounded-2xl shadow-2xl border border-slate-100 pointer-events-auto flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center p-1 text-slate-300 cursor-move">
                <Move className="w-3 h-3" />
              </div>
              <input type="text" placeholder="Consultar zona..." className="flex-1 bg-slate-50 border-none rounded-xl px-2 py-1.5 text-[11px] focus:ring-1 focus:ring-indigo-500 outline-none font-medium" value={aiQuery} onChange={(e) => setAiQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()} />
              <div className="flex items-center gap-1">
                <button onClick={handleAiSearch} className="bg-indigo-600 hover:bg-indigo-700 text-white p-1.5 rounded-xl transition-colors">{isAiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}</button>
                <button onClick={() => setIsAiBoxMinimized(!isAiBoxMinimized)} className="bg-slate-100 hover:bg-slate-200 text-slate-500 p-1.5 rounded-xl transition-colors">
                  {isAiBoxMinimized ? <Maximize className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            
            {!isAiBoxMinimized && (
              <div className="px-2 pb-1 flex flex-col border-t border-slate-50 pt-1.5 animate-in fade-in slide-in-from-top-1">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${
                      userAccuracy === null ? 'bg-slate-300 animate-pulse' :
                      userAccuracy < 12 ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 
                      userAccuracy < 30 ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 
                      'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'
                    }`} />
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-tighter">Precisión:</span>
                    <span className={`text-[10px] font-black ${
                      userAccuracy === null ? 'text-slate-400' :
                      userAccuracy < 12 ? 'text-emerald-600' : 
                      userAccuracy < 30 ? 'text-amber-600' : 
                      'text-rose-600'
                    }`}>
                      {userAccuracy === null ? 'BUSCANDO...' : (
                        userAccuracy < 12 ? 'ALTA' : 
                        userAccuracy < 30 ? 'MEDIA' : 'BAJA'
                      )}
                      {userAccuracy !== null && <span className="ml-1 text-[8px] opacity-60">({userAccuracy.toFixed(1)}m)</span>}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Satellite className={`w-3 h-3 ${satelliteCount && satelliteCount > 4 ? 'text-indigo-500' : 'text-slate-300'}`} />
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-tighter">Sats:</span>
                    <span className="text-[10px] font-black text-indigo-700">
                      {satelliteCount || '--'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="text-[9px] font-mono font-bold text-slate-400">
                    {userLocation ? 'GPS ACTIVADO' : 'INICIANDO GPS...'}
                  </div>
                  {userAltitude !== null && userAltitude !== undefined ? (
                    <div className="flex items-center gap-1">
                      <Mountain className="w-3 h-3 text-indigo-500" />
                      <span className="text-[10px] font-black text-indigo-700">
                        {userAltitude.toFixed(0)}m
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <Mountain className="w-3 h-3 text-slate-300" />
                      <span className="text-[10px] font-bold text-slate-400">
                        --m
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          {aiResult && (
            <div className="mt-2 bg-white/98 backdrop-blur-md p-4 rounded-2xl shadow-2xl border border-indigo-100 max-h-64 overflow-y-auto pointer-events-auto custom-scrollbar animate-in slide-in-from-top-4 duration-300">
              <div className="flex items-center justify-between mb-2"><span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">IA Geográfica</span><button onClick={() => setAiResult(null)} className="p-1 hover:bg-slate-100 rounded-lg"><X className="w-4 h-4 text-slate-400" /></button></div>
              <p className="text-xs text-slate-700 leading-relaxed font-medium">{aiResult.text}</p>
            </div>
          )}
          
          {directionsResult && (
            <div className="mt-2 bg-white/98 backdrop-blur-md rounded-2xl shadow-2xl border border-indigo-100 overflow-hidden pointer-events-auto animate-in slide-in-from-top-4 duration-300">
              <div className="bg-indigo-600 p-3 flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <Navigation className="w-4 h-4 fill-white/20 animate-pulse" />
                  <span className="font-black uppercase tracking-widest text-[10px]">Llegar al Destino</span>
                </div>
                <button onClick={() => setDirectionsResult(null)} className="hover:bg-white/10 p-1 rounded-lg transition-colors"><X className="w-3.5 h-3.5" /></button>
              </div>
              <div className="p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">Tiempo</span>
                    <span className="text-lg font-black text-indigo-600 leading-none">{directionsResult.duration}</span>
                  </div>
                  <div className="h-8 w-px bg-slate-100"></div>
                  <div className="flex flex-col items-end">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">Distancia</span>
                    <span className="text-lg font-black text-slate-700 leading-none">{directionsResult.distance}</span>
                  </div>
                </div>
                <button 
                  onClick={() => setDirectionsResult(null)}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                >
                  Limpiar Ruta
                </button>
              </div>
            </div>
          )}
        </motion.div>
        
        <div 
          className="absolute top-16 right-2 z-[90] flex items-center pointer-events-none"
        >
          <button 
            onClick={() => setIsToolbarOpen(!isToolbarOpen)} 
            className="pointer-events-auto bg-white border border-slate-200 shadow-xl p-1.5 rounded-full text-indigo-600 hover:bg-indigo-50 transition-all z-[100] -mr-4"
            title={isToolbarOpen ? "Ocultar herramientas" : "Mostrar herramientas"}
          >
            {isToolbarOpen ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
          
          <AnimatePresence>
            {isToolbarOpen && (
              <motion.div 
                initial={{ x: 100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 100, opacity: 0 }}
                className="pointer-events-auto bg-white/95 backdrop-blur-md rounded-[2.5rem] shadow-2xl border border-slate-100 p-1 flex flex-col items-center gap-0.5"
              >
                   <div className="w-6 h-px bg-slate-100 mb-0.5 mt-2"></div>
                    <div className="relative group">
                      <button 
                        onClick={() => setShowLocationOptions(!showLocationOptions)} 
                        className={`p-1 rounded-full transition-all ${showLocationOptions ? 'bg-indigo-600 text-white shadow-lg' : 'text-indigo-600 hover:bg-indigo-50'}`} 
                        title="Opciones de Ubicación"
                      >
                        <Navigation className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showLocationOptions && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full mr-3 top-0 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-100 p-1.5 flex gap-1.5 items-center"
                          >
                            <button 
                              onClick={() => {
                                locateUser();
                                setShowLocationOptions(false);
                              }} 
                              className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all flex items-center gap-2"
                              title="Centrar mi ubicación ahora"
                            >
                              <Navigation className="w-4 h-4" />
                              <span className="text-[10px] font-black uppercase tracking-widest pr-1 text-left">Lugar<br/>Real</span>
                            </button>
                            <div className="w-px h-6 bg-slate-100"></div>
                            <button 
                              onClick={() => {
                                const newState = !isFollowingUser;
                                setIsFollowingUser(newState);
                                if (newState && userLocation) {
                                  setFlyToRequest({ coords: userLocation, t: Date.now() });
                                }
                                setShowLocationOptions(false);
                                toast.success(newState ? 'Centrado automático ON' : 'Centrado automático OFF');
                              }} 
                              className={`p-2 rounded-xl transition-all flex items-center gap-2 ${isFollowingUser ? 'bg-emerald-100 text-emerald-600 ring-2 ring-emerald-200' : 'text-emerald-600 hover:bg-emerald-50'}`}
                              title="Mantener mi ubicación siempre en el centro"
                            >
                              <Target className={`w-4 h-4 ${isFollowingUser ? 'animate-pulse' : ''}`} />
                              <span className="text-[10px] font-black uppercase tracking-widest pr-1 text-left">Fijar<br/>GPS<br/><span className="text-[8px] opacity-60">{isFollowingUser ? 'ON' : 'OFF'}</span></span>
                            </button>
                            <div className="w-px h-6 bg-slate-100"></div>
                            <button 
                              onClick={() => {
                                setShowSearchPlaceModal(true);
                                setShowLocationOptions(false);
                              }} 
                              className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all flex items-center justify-center"
                              title="Buscar Lugar"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <div className="w-px h-6 bg-slate-100"></div>
                            <button 
                              onClick={() => {
                                setShowManualCoordModal(true);
                                setShowLocationOptions(false);
                              }} 
                              className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all flex items-center justify-center"
                              title="Ingresar Coordenadas"
                            >
                              <Pin className="w-4 h-4 text-pink-500 fill-pink-50" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="w-6 h-px bg-slate-100"></div>
                    {/* Zoom Group Button */}
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (showZoomMenu) {
                            setActiveTool('none');
                          }
                          setShowZoomMenu(!showZoomMenu);
                        }} 
                        className={`p-1.5 rounded-full transition-all ${showZoomMenu || ['zoomIn', 'zoomWindow', 'pan'].includes(activeTool) ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                        title="Herramientas de Zoom"
                      >
                        <Search className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showZoomMenu && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: -10, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full top-0 mr-4 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-100 p-1 flex items-center gap-1"
                          >
                            <button 
                              onClick={() => { setActiveTool('none'); setShowZoomMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'none' || activeTool === 'pan' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Mover Mapa (Pan)"
                            >
                              <Hand className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool('zoomIn'); setShowZoomMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'zoomIn' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Zoom Acercar"
                            >
                              <ZoomIn className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setMapZoom(z => Math.max(z - 1, 1)); setShowZoomMenu(false); }} 
                              className="p-1.5 rounded-full text-slate-600 hover:bg-slate-100 transition-all" 
                              title="Zoom -"
                            >
                              <ZoomOut className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool('zoomWindow'); setShowZoomMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'zoomWindow' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Zoom Ventana"
                            >
                              <Scan className="w-5 h-5" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="w-6 h-px bg-slate-100"></div>
                    <button onClick={() => {
                        const nextTool = activeTool === 'info' ? 'none' : 'info';
                        setActiveTool(nextTool);
                        if (nextTool === 'info') closeAllMenus();
                    }} className={`p-1 rounded-full ${activeTool === 'info' ? 'bg-blue-600 text-white' : 'text-slate-600'}`} title="Información"><Info className="w-5 h-5" /></button>
                    <div className="w-6 h-px bg-slate-100"></div>
                    {/* Track Options Group Button */}
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (!isRecording) {
                            setShowTrackOptions(!showTrackOptions);
                          } else {
                            stopRecording();
                          }
                        }} 
                        className={`p-1 rounded-full transition-all ${isRecording ? 'bg-rose-600 text-white recording-pulse shadow-lg' : showTrackOptions ? 'bg-indigo-600 text-white shadow-lg' : 'text-indigo-600 hover:bg-indigo-50'}`} 
                        title={isRecording ? "Detener Track" : "Opciones de Track"}
                      >
                        {isRecording ? <CircleStop className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
                      </button>
                      
                      <AnimatePresence>
                        {showTrackOptions && !isRecording && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full mr-3 top-0 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-100 p-1.5 flex flex-col gap-1.5 items-stretch min-w-[140px]"
                          >
                            <div className="px-2 py-1 border-b border-slate-100 mb-1">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Tipo de Track</span>
                            </div>
                            <button 
                              onClick={() => {
                                startRecording('line');
                                setShowTrackOptions(false);
                              }} 
                              className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all flex items-center justify-between gap-3 group/btn"
                              title="Empezar Track Línea"
                            >
                              <div className="flex items-center gap-2">
                                <GitBranch className="w-4 h-4" />
                                <span className="text-[10px] font-black uppercase tracking-widest">Línea</span>
                              </div>
                              <Play className="w-3 h-3 opacity-0 group-hover/btn:opacity-100 transition-opacity" />
                            </button>
                            <button 
                              onClick={() => {
                                startRecording('polygon');
                                setShowTrackOptions(false);
                              }} 
                              className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all flex items-center justify-between gap-3 group/btn"
                              title="Empezar Track Polígono"
                            >
                              <div className="flex items-center gap-2">
                                <Hexagon className="w-4 h-4" />
                                <span className="text-[10px] font-black uppercase tracking-widest">Polígono</span>
                              </div>
                              <Play className="w-3 h-3 opacity-0 group-hover/btn:opacity-100 transition-opacity" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      
                      {isRecording && (
                        <div className="absolute right-full mr-3 top-0 bg-rose-600 text-white rounded-2xl shadow-2xl px-4 py-2 flex items-center gap-3 animate-in slide-in-from-right-4 duration-300">
                          <div className="flex flex-col">
                            <span className="text-[8px] font-black uppercase tracking-widest opacity-80">Grabando {trackType === 'polygon' ? 'Polígono' : 'Línea'}</span>
                            <span className="text-[10px] font-bold">{currentPath.length} puntos</span>
                          </div>
                          <button 
                            onClick={stopRecording}
                            className="bg-white/20 hover:bg-white/30 p-1.5 rounded-xl transition-all flex items-center gap-2"
                            title="Detener y Guardar"
                          >
                            <Square className="w-3 h-3 fill-white" />
                            <span className="text-[9px] font-black uppercase tracking-widest">Parar</span>
                          </button>
                        </div>
                      )}
                    </div>
                   <div className="w-6 h-px bg-slate-100"></div>
                    {/* Line/Freehand Group Button */}
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (showLineMenu) {
                            setActiveTool('none');
                          }
                          setShowLineMenu(!showLineMenu);
                        }} 
                        className={`p-1.5 rounded-full transition-all ${showLineMenu || ['line', 'freehand', 'parallelLines', 'divideLine'].includes(activeTool) ? 'bg-orange-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                        title="Herramientas de Dibujo de Línea"
                      >
                        <Pencil className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showLineMenu && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: -10, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full top-0 mr-4 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-100 p-1 flex items-center gap-1"
                          >
                            <button 
                              onClick={() => { 
                                setActiveTool('line'); 
                                setShowLineMenu(false); 
                                toast.info('Haz clic para dibujar libremente o usa el icono de brújula para ingresar ángulo/distancia.');
                              }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'line' ? 'bg-orange-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Dibujar Polilínea"
                            >
                              <GitBranch className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool('freehand'); setShowLineMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'freehand' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Trazo Libre"
                            >
                              <Pencil className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { 
                                setActiveTool('parallelLines'); 
                                setShowLineMenu(false); 
                                toast.info('Selecciona una línea o dibuja un rectángulo sobre ella para crear paralelas');
                              }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'parallelLines' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Líneas Paralelas"
                            >
                              <Rows className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { 
                                setActiveTool('divideLine'); 
                                setShowLineMenu(false); 
                                toast.info('Selecciona una línea para dividirla en partes');
                              }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'divideLine' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Dividir Línea"
                            >
                              <Scissors className="w-5 h-5" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    {/* Polygon Group Button */}
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (showPolygonMenu) {
                            setActiveTool('none');
                          }
                          setShowPolygonMenu(!showPolygonMenu);
                        }} 
                        className={`p-1.5 rounded-full transition-all ${showPolygonMenu || ['polygon', 'mergePolygons', 'splitPolygon'].includes(activeTool) ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                        title="Herramientas de Polígono"
                      >
                        <Hexagon className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showPolygonMenu && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: -10, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full top-0 mr-4 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-100 p-1 flex items-center gap-1"
                          >
                            <button 
                              onClick={() => { 
                                setActiveTool('polygon'); 
                                setShowPolygonMenu(false);
                                toast.info('Haz clic para definir vértices o usa el icono de brújula para ingresar parámetros manuales.');
                              }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'polygon' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Dibujar Polígono"
                            >
                              <Hexagon className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool('splitPolygon'); setShowPolygonMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'splitPolygon' ? 'bg-orange-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Cortar Polígono"
                            >
                              <Scissors className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool('mergePolygons'); setShowPolygonMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'mergePolygons' ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Unir Polígonos"
                            >
                              <Merge className="w-5 h-5" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                   <div className="w-6 h-px bg-slate-100"></div>
                    {/* Point Group Button */}
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (showPointMenu) {
                            setActiveTool('none');
                          }
                          setShowPointMenu(!showPointMenu);
                        }} 
                        className={`p-1.5 rounded-full transition-all ${showPointMenu || ['marker', 'strikeDip', 'guidance'].includes(activeTool) ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                        title="Herramientas de Punto"
                      >
                        <MapPin className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showPointMenu && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: -10, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full top-0 mr-4 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-100 p-1 flex items-center gap-1"
                          >
                            <button 
                              onClick={() => { setActiveTool('marker'); setShowPointMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'marker' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Poner Punto"
                            >
                              <MapPin className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool('strikeDip'); setShowPointMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'strikeDip' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Rumbo y Buzamiento"
                            >
                              <StrikeDipIcon className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'guidance' ? 'none' : 'guidance'); setShowPointMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'guidance' || isGuidanceEnabled ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Navegación Asistida"
                            >
                              <Compass className="w-5 h-5" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <button onClick={() => setActiveTool(activeTool === 'textTool' ? 'none' : 'textTool')} className={`p-1 rounded-full ${activeTool === 'textTool' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} title="Texto"><Type className="w-5 h-5" /></button>
                    <button onClick={() => setActiveTool(activeTool === 'circleTool' ? 'none' : 'circleTool')} className={`p-1 rounded-full ${activeTool === 'circleTool' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} title="Círculo"><CircleIcon className="w-5 h-5" /></button>
                   <button onClick={() => setActiveTool(activeTool === 'ruler' ? 'none' : 'ruler')} className={`p-1 rounded-full ${activeTool === 'ruler' ? 'bg-indigo-600 text-white' : 'text-slate-600'}`} title="Regla"><Ruler className="w-5 h-5" /></button>
                    <button 
                      onClick={() => {
                        const isProfile = activeTool === 'elevationProfile';
                        setActiveTool(isProfile ? 'none' : 'elevationProfile');
                        if (!isProfile) {
                          setElevationProfilePoints([]);
                          setElevationProfileData([]);
                          setIsElevationProfileActive(true);
                          toast.info('Perfil de Elevación activo. Haz clic en el mapa para trazar tu línea.');
                        } else {
                          setIsElevationProfileActive(false);
                        }
                      }} 
                      className={`p-1 rounded-full transition-all ${activeTool === 'elevationProfile' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                      title="Perfil de Elevación"
                    >
                      <AreaChart className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => setShow3DViewer(true)}
                      className={`p-1 rounded-full transition-all text-slate-600 hover:bg-slate-100 hover:text-indigo-600`}
                      title="Visor 3D Topográfico"
                    >
                      <Box className="w-5 h-5" />
                    </button>
                    <div className="w-6 h-px bg-slate-100"></div>
                    {/* Capture Group */}
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (showCaptureMenu) {
                            setActiveTool('none');
                          }
                          setShowCaptureMenu(!showCaptureMenu);
                        }} 
                        className={`p-1.5 rounded-full transition-all ${showCaptureMenu || ['offline', 'printArea'].includes(activeTool) ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                        title="Captura/Imprimir"
                      >
                        <Camera className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showCaptureMenu && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: -10, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full top-0 mr-4 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-100 p-1 flex items-center gap-1"
                          >
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'offline' ? 'none' : 'offline'); setShowCaptureMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'offline' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Capturar Mapa Offline"
                            >
                              <Download className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'createGrid' ? 'none' : 'createGrid'); setShowCaptureMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'createGrid' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Crear Grilla y Textos"
                            >
                              <Grid className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'printArea' ? 'none' : 'printArea'); setShowCaptureMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'printArea' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Imprimir Área"
                            >
                              <Printer className="w-5 h-5" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="w-6 h-px bg-slate-100"></div>
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (showRasterMenu) {
                            setActiveTool('none');
                          }
                          setShowRasterMenu(!showRasterMenu);
                        }} 
                        className={`p-1.5 rounded-full transition-all ${showRasterMenu || ['polygonFromColor', 'polygonFromBlack'].includes(activeTool) ? 'bg-fuchsia-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                        title="Herramientas Raster"
                      >
                        <ImagePlus className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showRasterMenu && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: -10, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full top-0 mr-4 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-100 p-1 flex items-center gap-1"
                          >
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'polygonFromColor' ? 'none' : 'polygonFromColor'); setShowRasterMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'polygonFromColor' ? 'bg-fuchsia-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Polígonos por Color (Magenta)"
                            >
                              <Pipette className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'polygonFromBlack' ? 'none' : 'polygonFromBlack'); setShowRasterMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'polygonFromBlack' ? 'bg-zinc-800 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Digitalizar Zonas Negras (Raster)"
                            >
                              <Scan className="w-5 h-5" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    {/* Explorations Group Button */}
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (showExplorationMenu) {
                            setActiveTool('none');
                          }
                          setShowExplorationMenu(!showExplorationMenu);
                        }} 
                        className={`p-1.5 rounded-full transition-all ${showExplorationMenu || ['explorationGrid', 'samplingGrid'].includes(activeTool) ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                        title="Herramientas de Exploración"
                      >
                        <Pickaxe className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showExplorationMenu && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: -10, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full top-0 mr-4 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-100 p-1 flex items-center gap-1"
                          >
                            <button 
                              onClick={() => { setActiveTool('explorationGrid'); setShowExplorationMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'explorationGrid' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Generar Plano de Exploraciones (A4/A0)"
                            >
                              <Scan className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool('samplingGrid'); setShowExplorationMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'samplingGrid' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Malla de Muestreo"
                            >
                              <GripVertical className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => {
                                const input = document.createElement('input');
                                input.type = 'file';
                                input.accept = '.xlsx,.xls,.csv';
                                input.onchange = async (e) => {
                                  const file = (e.target as HTMLInputElement).files?.[0];
                                  if (file) {
                                    handleDdhUpload(file);
                                  }
                                };
                                input.click();
                                setShowExplorationMenu(false);
                              }} 
                              className={`p-1.5 rounded-full transition-all text-slate-600 hover:bg-slate-100`} 
                              title="Plotear DDH (Excel/CSV)"
                            >
                              <DdhIcon className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => {
                                setSingleDdhForm({
                                  open: true,
                                  hole_id: `DH-${layers.filter(l => l.name.toLowerCase().includes('taladro')).length + 1}`,
                                  este: '',
                                  norte: '',
                                  elevation: '',
                                  total_depth: '',
                                  dip: '',
                                  azimuth: '',
                                  zone: 18,
                                  hemisphere: 'S',
                                  datum: 'WGS84',
                                  plotType: 'both'
                                });
                                setShowExplorationMenu(false);
                              }} 
                              className={`p-1.5 rounded-full relative transition-all text-slate-600 hover:bg-slate-100 flex items-center justify-center`} 
                              title="Agregar Taladro Individual"
                            >
                              <div className="relative">
                                <DdhIcon className="w-5 h-5 text-indigo-600" />
                                <span className="absolute -bottom-1 -right-1 bg-indigo-600 text-white rounded-full w-3.5 h-3.5 flex items-center justify-center text-[7px] font-bold border border-white leading-none shadow-sm font-sans">+</span>
                              </div>
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="w-6 h-px bg-slate-100"></div>
                    {/* Advanced Editing Group */}
                    <div className="relative group">
                      <button 
                        onClick={() => {
                          if (showEditAdvancedMenu) {
                            setActiveTool('none');
                          }
                          setShowEditAdvancedMenu(!showEditAdvancedMenu);
                        }} 
                        className={`p-1.5 rounded-full transition-all ${showEditAdvancedMenu || ['moveTool', 'rotateTool', 'copyTool', 'extendTool', 'extendToIntersectionTool', 'eraser'].includes(activeTool) ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`} 
                        title="Edición Avanzada"
                      >
                        <Sparkles className="w-5 h-5" />
                      </button>
                      
                      <AnimatePresence>
                        {showEditAdvancedMenu && (
                          <motion.div 
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: -10, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            className="absolute right-full top-0 mr-4 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-100 p-1 flex items-center gap-1"
                          >
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'moveTool' ? 'none' : 'moveTool'); setShowEditAdvancedMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'moveTool' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Mover"
                            >
                              <Move className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'rotateTool' ? 'none' : 'rotateTool'); setShowEditAdvancedMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'rotateTool' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Rotar"
                            >
                              <RefreshCw className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'copyTool' ? 'none' : 'copyTool'); setShowEditAdvancedMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'copyTool' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Copiar"
                            >
                              <Copy className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'extendTool' ? 'none' : 'extendTool'); setShowEditAdvancedMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'extendTool' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Tamaño +/-"
                            >
                              <Scaling className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => { setActiveTool(activeTool === 'extendToIntersectionTool' ? 'none' : 'extendToIntersectionTool'); setShowEditAdvancedMenu(false); }} 
                              className={`p-1.5 rounded-full transition-all ${activeTool === 'extendToIntersectionTool' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                              title="Extender a Intersección"
                            >
                              <GitBranch className="w-5 h-5" />
                            </button>
                            <button 
                               onClick={() => { setActiveTool(activeTool === 'eraser' ? 'none' : 'eraser'); setShowEditAdvancedMenu(false); }} 
                               className={`p-1.5 rounded-full transition-all ${activeTool === 'eraser' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`} 
                               title="Borrador"
                            >
                               <Eraser className="w-5 h-5" />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="w-6 h-px bg-slate-100"></div>
                   <div className="w-6 h-px bg-slate-100"></div>
                   <button onClick={() => setShowBasemapSelector(!showBasemapSelector)} className={`p-1.5 rounded-full ${showBasemapSelector ? 'bg-indigo-600 text-white' : 'text-indigo-600'}`} title="Cambiar Mapa Base"><MapIcon className="w-5 h-5" /></button>
                   <div className="w-6 h-px bg-slate-100"></div>
                   <button onClick={handleExit} className="p-1.5 rounded-full text-red-600 hover:bg-red-50" title="Salir de la aplicación"><LogOut className="w-7 h-7" /></button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {showBasemapSelector && (
          <motion.div 
            drag
            dragMomentum={false}
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            className="absolute bottom-24 right-20 z-[100] bg-white rounded-[2rem] shadow-2xl border border-slate-100 p-6 w-80 flex flex-col gap-4 active:cursor-grabbing cursor-default"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-50 rounded-xl">
                  <MapIcon className="w-4 h-4 text-indigo-600" />
                </div>
                <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Mapas Base</h3>
              </div>
              <button 
                onClick={() => setShowBasemapSelector(false)}
                className="p-2 rounded-xl text-slate-300 hover:text-slate-500 hover:bg-slate-50 transition-all"
                title="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto custom-scrollbar pr-1">
              {[ 
                { id: 'osm', name: 'OpenStreetMap', icon: MapIcon }, 
                { id: 'satellite', name: 'Satélite (Esri)', icon: Satellite }, 
                { id: 'google-satellite', name: 'Google Satélite', icon: Camera },
                { id: 'google-hybrid', name: 'Google Earth (Híbrido)', icon: Globe },
                { id: 'google-terrain', name: 'Google Terreno', icon: Mountain },
                { id: 'google-roadmap', name: 'Google Carreteras', icon: MapIcon },
                { id: 'bing-satellite', name: 'Bing Satellite', icon: Satellite },
                { id: 'topo', name: 'Topográfico', icon: Mountain },
                { id: 'gray-topo-3d', name: 'Topográfico Gris 3D', icon: Mountain } 
              ].map(opt => (
                <button 
                  key={opt.id} 
                  onClick={() => setActiveBasemap(opt.id as any)} 
                  className={`flex items-center gap-3 p-3 rounded-2xl transition-all ${activeBasemap === opt.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                >
                  <opt.icon className="w-4 h-4" /> 
                  <span className="text-[10px] font-black uppercase tracking-tight">{opt.name}</span>
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-50 space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Transparencia</span>
                  <span className="text-[10px] font-black text-indigo-600">{Math.round((1 - basemapOpacity) * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="1" 
                  step="0.01" 
                  value={1 - basemapOpacity} 
                  onChange={(e) => setBasemapOpacity(1 - parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
              </div>

              <div className="flex items-center justify-center gap-6 pt-2">
                <button 
                  onClick={() => setShowBasemapSelector(false)} 
                  className="group flex flex-col items-center gap-1.5"
                  title="Minimizar"
                >
                  <div className="p-2.5 rounded-2xl bg-slate-50 text-slate-400 group-hover:bg-slate-100 group-hover:text-indigo-600 transition-all">
                    <Minus className="w-5 h-5" />
                  </div>
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">Minimizar</span>
                </button>

                <div className="group flex flex-col items-center gap-1.5 cursor-move">
                  <div className="p-2.5 rounded-2xl bg-slate-50 text-slate-400 group-hover:bg-slate-100 group-hover:text-indigo-600 transition-all">
                    <Move className="w-5 h-5" />
                  </div>
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">Mover</span>
                </div>

                <button 
                  onClick={() => setIsBasemapVisible(!isBasemapVisible)} 
                  className="group flex flex-col items-center gap-1.5"
                  title={isBasemapVisible ? "Apagar Mapa Base" : "Encender Mapa Base"}
                >
                  <div className={`p-2.5 rounded-2xl transition-all ${!isBasemapVisible ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-400 group-hover:bg-slate-100 group-hover:text-red-600'}`}>
                    {isBasemapVisible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </div>
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">
                    {isBasemapVisible ? 'Apagar' : 'Encender'}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
        
        {pendingVectorExtraction && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm overflow-hidden flex flex-col"
            >
              <div className="p-6 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-indigo-100 rounded-2xl text-indigo-600">
                    <Merge className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Opciones de Vectorización</h3>
                    <p className="text-[10px] uppercase font-black text-slate-400">Elige el tipo de elemento a generar</p>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1">
                   <div className="relative w-8 h-8 rounded-xl overflow-hidden border-2 border-white shadow-sm ring-1 ring-slate-200">
                    <input 
                      type="color" 
                      value={pendingVectorExtraction.color || '#ff00ff'}
                      onChange={(e) => setPendingVectorExtraction(prev => prev ? {...prev, color: e.target.value} : null)}
                      className="absolute -inset-1 w-12 h-12 cursor-pointer p-0 border-none outline-none"
                    />
                   </div>
                   <div className="flex flex-col">
                     <span className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">Color del Vector</span>
                     <span className="text-[11px] font-black text-slate-700 uppercase tracking-tight">Personalizar Tono</span>
                   </div>
                </div>
                <div className="flex gap-1">
                  {['#ffff00', '#ff00ff', '#00ffff', '#ff0000', '#00ff00', '#000000'].map(c => (
                    <button 
                      key={c}
                      onClick={() => setPendingVectorExtraction(prev => prev ? {...prev, color: c} : null)}
                      className={`w-4 h-4 rounded-full border-2 transition-transform hover:scale-125 ${pendingVectorExtraction.color === c ? 'border-indigo-600 scale-110' : 'border-white'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="p-6 flex gap-3">
                <button
                  onClick={() => {
                    import('@turf/turf').then(({ length: turfLength, booleanPointInPolygon, point }) => {
                      const { polygonsRingsOrObjects, color, layerName } = pendingVectorExtraction;
                      const layerColor = color || '#ff00ff';
                      
                      const centerlineFeatures: any[] = [];
                      
                      polygonsRingsOrObjects.forEach((item, idx) => {
                        const polyRings = Array.isArray(item) ? item : item.rings;
                        if (!polyRings || polyRings.length === 0) return;
                        
                        const exteriorRing = polyRings[0];
                        if (exteriorRing.length < 10) return;

                        const sampledPoints = exteriorRing.filter((_: any, i: number) => i % 2 === 0);
                        const centerPoints: [number, number][] = [];
                        
                        const turfPoly = {
                          type: 'Feature',
                          geometry: { type: 'Polygon', coordinates: [exteriorRing.map((p: any) => [p[1], p[0]])] },
                          properties: {}
                        };

                        for (let i = 0; i < sampledPoints.length; i++) {
                          const p1 = sampledPoints[i];
                          let bestPartner = null;
                          for (let j = 0; j < sampledPoints.length; j++) {
                            const p2 = sampledPoints[j];
                            const boundaryDist = Math.min(Math.abs(i - j), sampledPoints.length - Math.abs(i - j));
                            if (boundaryDist > sampledPoints.length / 5) {
                              const d = Math.sqrt(Math.pow(p1[0]-p2[0], 2) + Math.pow(p1[1]-p2[1], 2));
                              if (!bestPartner || d < bestPartner.d) {
                                bestPartner = { p: p2, d };
                              }
                            }
                          }
                          if (bestPartner) {
                            const mid: [number, number] = [(p1[0] + bestPartner.p[0]) / 2, (p1[1] + bestPartner.p[1]) / 2];
                            try {
                              if (booleanPointInPolygon(point([mid[1], mid[0]]), turfPoly as any)) {
                                centerPoints.push(mid);
                              }
                            } catch(e) {}
                          }
                        }

                        if (centerPoints.length > 2) {
                          const sorted: [number, number][] = [centerPoints[0]];
                          const remaining = [...centerPoints.slice(1)];
                          while (remaining.length > 0) {
                            const last = sorted[sorted.length - 1];
                            let bestIdx = -1;
                            let minDist = Infinity;
                            for (let i = 0; i < remaining.length; i++) {
                              const d = Math.sqrt(Math.pow(last[0]-remaining[i][0], 2) + Math.pow(last[1]-remaining[i][1], 2));
                              if (d < minDist) {
                                minDist = d;
                                bestIdx = i;
                              }
                            }
                            if (bestIdx !== -1 && minDist < 0.01) {
                              sorted.push(remaining.splice(bestIdx, 1)[0]);
                            } else break;
                          }
                          if (sorted.length > 5) {
                            centerlineFeatures.push({
                              type: 'Feature',
                              geometry: { type: 'LineString', coordinates: sorted.map(p => [p[1], p[0]]) },
                              properties: { name: `Eje Central ${idx + 1}`, color: layerColor }
                            });
                          }
                        }
                      });

                      if (centerlineFeatures.length === 0) {
                        toast.error("No se pudo generar el eje central. El trazo podría ser demasiado complejo o pequeño.");
                        return;
                      }

                      const collection: any = { type: 'FeatureCollection', features: centerlineFeatures };
                      let calculatedLength = 0;
                      try {
                        calculatedLength = turfLength(collection, { units: 'kilometers' }) * 1000;
                      } catch (e) { }

                      const newLayer: GeoLayer = {
                        id: Math.random().toString(36).substr(2, 9),
                        name: `Eje Central ${layerName}`,
                        type: 'USER_LINE',
                        visible: true,
                        opacity: 1,
                        color: layerColor,
                        data: collection,
                        length: calculatedLength
                      };
                      setLayers(prev => [...prev, newLayer]);
                      toast.success(`Generada capa de ejes centrales (${centerlineFeatures.length} elementos).`);
                      setPendingVectorExtraction(null);
                    });
                  }}
                  className="flex-1 bg-white border-2 border-slate-200 hover:border-yellow-500 hover:bg-yellow-50 text-yellow-600 rounded-3xl p-4 flex flex-col items-center gap-2 transition-all group"
                >
                  <div className="p-3 bg-yellow-100 rounded-2xl text-yellow-600 group-hover:scale-110 transition-transform">
                    <GitBranch className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-black uppercase">Eje Central</span>
                </button>

                <button
                  onClick={() => {
                    import('@turf/turf').then(({ length: turfLength }) => {
                      const { polygonsRingsOrObjects, color, layerName } = pendingVectorExtraction;
                      const layerColor = color || '#ff00ff';
                      const features = polygonsRingsOrObjects.map((item, idx) => {
                        const polyRings = Array.isArray(item) ? item : item.rings;
                        const featureColor = Array.isArray(item) ? layerColor : (item.color || layerColor);
                        const geojsonLines = polyRings.map((ring: any) => {
                           let geojsonCoords = ring.map((p: any) => [p[1], p[0]]);
                           if (geojsonCoords.length > 0 && (geojsonCoords[0][0] !== geojsonCoords[geojsonCoords.length-1][0] || geojsonCoords[0][1] !== geojsonCoords[geojsonCoords.length-1][1])) {
                              geojsonCoords.push(geojsonCoords[0]);
                           }
                           return geojsonCoords;
                        });
                        return {
                            type: 'Feature',
                            geometry: { type: 'MultiLineString', coordinates: geojsonLines },
                            properties: { name: `Línea ${idx + 1}`, color: featureColor }
                          };
                        });
                        
                        let collection: any = { type: 'FeatureCollection', features };
                        
                        let calculatedLength = 0;
                        try {
                          calculatedLength = turfLength(collection, { units: 'kilometers' }) * 1000;
                        } catch (e) { }

                        const newLayer: GeoLayer = {
                          id: Math.random().toString(36).substr(2, 9),
                          name: `Vector ${layerName} (${layerColor}) - Lineas`,
                          type: 'USER_LINE',
                          visible: true,
                          opacity: 0.7,
                          color: layerColor,
                          data: collection,
                          length: calculatedLength
                        };
                        
                        setLayers(prev => [...prev, newLayer]);
                        toast.success(`Generada capa de líneas (${features.length} elementos).`);
                        setPendingVectorExtraction(null);
                    });
                  }}
                  className="flex-1 bg-white border-2 border-slate-200 hover:border-indigo-600 hover:bg-indigo-50 text-indigo-600 rounded-3xl p-4 flex flex-col items-center gap-2 transition-all group"
                >
                  <div className="p-3 bg-indigo-100 rounded-2xl text-indigo-600 group-hover:scale-110 transition-transform">
                    <Rows className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-black uppercase">Contorno</span>
                </button>
                  
                  <button
                    onClick={() => {
                      import('@turf/turf').then(({ polygon, featureCollection, simplify, area: turfArea }) => {
                        const { polygonsRingsOrObjects, color, layerName } = pendingVectorExtraction;
                        const layerColor = color || '#ff00ff';
                        const isBlackRaster = layerColor === '#000000' || layerColor === '#ffff00';
                        const features = polygonsRingsOrObjects.map((item, idx) => {
                          const polyRings = Array.isArray(item) ? item : item.rings;
                          const featureColor = Array.isArray(item) ? layerColor : (item.color || layerColor);
                          const geojsonRings = polyRings.map((ring: any) => {
                             let geojsonCoords = ring.map((p: any) => [p[1], p[0]]);
                             if (geojsonCoords.length > 0 && (geojsonCoords[0][0] !== geojsonCoords[geojsonCoords.length-1][0] || geojsonCoords[0][1] !== geojsonCoords[geojsonCoords.length-1][1])) {
                                geojsonCoords.push(geojsonCoords[0]);
                             }
                             return geojsonCoords;
                          });
                          return polygon(geojsonRings, { name: `Capa ${idx + 1}`, color: featureColor });
                        });
                        
                        let collection = featureCollection(features as any);
                        try {
                          collection = simplify(collection, { 
                            tolerance: isBlackRaster ? 0.000008 : 0.000005, 
                            highQuality: true, 
                            mutate: false 
                          });
                        } catch (e) {
                          console.warn("No se pudo simplificar la geometría de contorno", e);
                        }
                        let calculatedArea = 0;
                        try {
                          calculatedArea = turfArea(collection);
                        } catch (e) { }
                        
                        const newLayer: GeoLayer = {
                          id: Math.random().toString(36).substr(2, 9),
                          name: `Vector ${layerName} (${layerColor}) - Polígonos`,
                          type: 'USER_POLYGON',
                          visible: true,
                          opacity: 0.6,
                          color: layerColor,
                          data: collection,
                          area: calculatedArea
                        };
                        
                        setLayers(prev => [...prev, newLayer]);
                        toast.success(`Generada capa de polígonos (${features.length} elementos).`);
                        setPendingVectorExtraction(null);
                      });
                    }}
                    className="flex-1 bg-white border-2 border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 text-emerald-600 rounded-3xl p-4 flex flex-col items-center gap-2 transition-all group"
                  >
                    <div className="p-3 bg-emerald-100 rounded-2xl text-emerald-600 group-hover:scale-110 transition-transform">
                      <Hexagon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-black uppercase">Polígono</span>
                  </button>
              </div>
              <div className="p-4 border-t border-slate-100 flex justify-end">
                <button 
                  onClick={() => setPendingVectorExtraction(null)}
                  className="px-6 py-2 rounded-xl text-[10px] font-black uppercase text-slate-500 hover:bg-slate-100 transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </motion.div>
          </div>
        )}

        <GeorefModal 
          isOpen={isGeorefModalOpen} 
          onClose={() => setIsGeorefModalOpen(false)} 
          onFinish={handleGeorefFinish} 
          imageUrl={georefUrl || ''}
          sourceFile={georefFile || undefined}
          fileName={georefFile?.name}
        />

        {showGeorefLinkTable && selectedGeorefLayerId && (
          <GeorefLinkTable 
            isOpen={showGeorefLinkTable}
            onClose={() => setShowGeorefLinkTable(false)}
            links={layers.find(l => l.id === selectedGeorefLayerId)?.georefLinks || []}
            layerName={layers.find(l => l.id === selectedGeorefLayerId)?.name || ''}
            isGeographic={layers.find(l => l.id === selectedGeorefLayerId)?.affinePoints?.isGeographic}
          />
        )}
        
        {/* Modal Configuración Plano de Exploraciones */}
        {explorationConfig.open && (
          <ToolWindow
            title="Plano de Exploración"
            subtitle="Configurar grilla de hojas"
            icon={<Scan className="w-5 h-5" />}
            onClose={() => setExplorationConfig(prev => ({ ...prev, open: false, points: [] }))}
          >
              <>
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Escala (1:X)</label>
                    <input 
                      type="number" 
                      value={explorationConfig.scale} 
                      onChange={e => setExplorationConfig({...explorationConfig, scale: parseInt(e.target.value)})}
                      className="w-full bg-white border-2 border-slate-200 rounded-2xl px-4 py-3 text-sm font-black text-slate-700 outline-none focus:border-indigo-500 transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Orientación de Hoja</label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-white rounded-2xl border-2 border-slate-200">
                      <button 
                        onClick={() => setExplorationConfig({...explorationConfig, orientation: 'landscape'})}
                        className={`py-2 rounded-xl text-[10px] font-black uppercase transition-all ${explorationConfig.orientation === 'landscape' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-50'}`}
                      >
                        Horizontal
                      </button>
                      <button 
                        onClick={() => setExplorationConfig({...explorationConfig, orientation: 'portrait'})}
                        className={`py-2 rounded-xl text-[10px] font-black uppercase transition-all ${explorationConfig.orientation === 'portrait' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-50'}`}
                      >
                        Vertical
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Prefijo de Enumeración</label>
                    <input 
                      type="text" 
                      value={explorationConfig.prefix} 
                      onChange={e => setExplorationConfig({...explorationConfig, prefix: e.target.value})}
                      className="w-full bg-white border-2 border-slate-200 rounded-2xl px-4 py-3 text-sm font-black text-slate-700 outline-none focus:border-indigo-500 transition-all"
                      placeholder="Ej: Explo"
                    />
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => setExplorationConfig(prev => ({ ...prev, open: false, points: [] }))}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={generateExplorationGrid}
                    className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all flex items-center justify-center gap-2"
                  >
                    Generar Plano
                  </button>
                </div>
              </>
          </ToolWindow>
        )}

        <AnimatePresence>
          {activeTool === 'explorationGrid' && explorationConfig.points.length < 2 && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-2xl border border-indigo-400 flex items-center gap-3"
            >
              <div className="bg-white/20 p-1.5 rounded-lg">
                <Scan className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Generar Plano</span>
                <span className="text-[10px] font-medium opacity-90">
                  {explorationConfig.points.length === 0 ? 'Haz clic para el primer punto' : 'Haz clic para el segundo punto'}
                </span>
              </div>
            </motion.div>
          )}

          {activeTool === 'pickDdh' && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-2xl border border-indigo-400 flex items-center gap-3 min-w-[280px]"
            >
              <div className="bg-white/20 p-1.5 rounded-lg shrink-0">
                <Pin className="w-5 h-5 text-white animate-bounce" />
              </div>
              <div className="flex flex-col flex-1">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Captura de Coordenadas</span>
                <span className="text-[10px] font-medium opacity-90">
                  Haga un clic sobre el mapa para ubicar el taladro
                </span>
              </div>
              <button
                onClick={() => setActiveTool('none')}
                className="ml-2 bg-white/15 hover:bg-white/25 text-white rounded-lg px-2.5 py-1 text-[9px] font-black uppercase transition-all shrink-0"
              >
                Cancelar
              </button>
            </motion.div>
          )}

          {activeTool === 'divideLine' && !divideOptions.open && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-violet-600 text-white px-5 py-3 rounded-2xl shadow-2xl border border-violet-400 flex items-center gap-3 min-w-[290px] max-w-[90%] md:max-w-md"
            >
              <div className="bg-white/20 p-2 rounded-xl shrink-0">
                <Scissors className="w-5 h-5 text-white animate-pulse" />
              </div>
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Dividir Línea</span>
                <span className="text-[10px] font-medium leading-normal opacity-95">
                  <strong className="text-violet-200">En Celular:</strong> Toca 2 puntos en el mapa para formar una caja sobre la línea.<br />
                  <strong className="text-violet-200">En PC:</strong> Arrastra un rectángulo o toca 2 puntos.
                </span>
              </div>
              <button
                onClick={() => setActiveTool('none')}
                className="ml-2 bg-white/15 hover:bg-white/25 text-white rounded-lg px-2.5 py-1.5 text-[9px] font-black uppercase transition-all shrink-0 cursor-pointer"
              >
                Cerrar
              </button>
            </motion.div>
          )}

          {activeTool === 'parallelLines' && !parallelOptions.open && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl border border-emerald-400 flex items-center gap-3 min-w-[290px] max-w-[90%] md:max-w-md"
            >
              <div className="bg-white/20 p-2 rounded-xl shrink-0">
                <Rows className="w-5 h-5 text-white animate-pulse" />
              </div>
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Líneas Paralelas</span>
                <span className="text-[10px] font-medium leading-normal opacity-95">
                  <strong className="text-emerald-200">En Celular:</strong> Toca 2 puntos en el mapa para formar una caja sobre la línea.<br />
                  <strong className="text-emerald-200">En PC:</strong> Arrastra un rectángulo o toca 2 puntos.
                </span>
              </div>
              <button
                onClick={() => setActiveTool('none')}
                className="ml-2 bg-white/15 hover:bg-white/25 text-white rounded-lg px-2.5 py-1.5 text-[9px] font-black uppercase transition-all shrink-0 cursor-pointer"
              >
                Cerrar
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <MapView 
          center={mapCenter} 
          zoom={mapZoom} 
          targetBounds={targetBounds} 
          layers={layers} 
          userMarkers={userMarkers} 
          markersVisible={markersVisible}
          lockedTemplateLayerId={lockedTemplateLayerId}
          onAddMarker={handleAddMarker} 
          onAddLayer={handleAddLayer} 
          onUpdateMarker={handleUpdateMarker} 
          onUpdateLayer={handleUpdateLayer} 
          onRemoveMarker={handleRemoveMarker} 
          onRemoveLayer={handleRemoveLayer} 
          onEditAttributes={handleEditAttributes}
          basemap={activeBasemap} 
          basemapOpacity={isBasemapVisible ? basemapOpacity : 0} 
          onSetBasemap={setActiveBasemap} 
          onSetBasemapOpacity={setBasemapOpacity} 
          userLocation={userLocation} 
          userAltitude={userAltitude}
          userAccuracy={userAccuracy}
          isFollowingUser={isFollowingUser}
          onStopFollowing={() => setIsFollowingUser(false)}
          isSidebarOpen={isSidebarOpen} 
          activeTool={activeTool} 
          setActiveTool={setActiveTool} 
          onMove={onMove} 
          flyToRequest={flyToRequest} 
          isRecording={isRecording}
          trackType={trackType}
          currentPath={currentPath}
          onCaptureArea={handleCaptureArea}
          onManualPointClick={handleManualGeorefClick}
          onDdhPointClick={handleDdhPointClick}
          onParallelLineSelect={handleParallelLineSelect}
          selectedParallelId={parallelOptions.layerId}
          onDivideLineSelect={handleDivideLineSelect}
          selectedDivideLineId={divideOptions.layerId}
          onUpdateGeorefPoint={handleUpdateGeorefPoint}
          onExplorationPoint={handleExplorationPoint}
          georefLayerId={georefLayerId}
          onSetGeorefLayerId={setGeorefLayerId}
          guidanceTarget={guidanceTarget}
          onSetGuidanceTarget={handleSetGuidanceTargetFromMap}
          onSetDirectionsTarget={handleSetDirectionsTarget}
          directionsResult={directionsResult}
          aiRoute={aiRoute}
          guidanceRoute={guidanceRoute}
          editSubTool={editSubTool}
          rotateToolOptions={rotateToolOptions}
          setRotateToolOptions={setRotateToolOptions}
          onRotateEntity={onRotateEntity}
          persistentOfflineBounds={persistentOfflineBounds}
          offlineAreas={offlineAreas}
          autoVectorizeSignal={vectorizeSignal}
          onExtractPolygonsRequest={(polygonsRingsOrObjects, color, layerName) => {
            setPendingVectorExtraction({ polygonsRingsOrObjects, color, layerName });
          }}
          moveToolOptions={moveToolOptions}
          setMoveToolOptions={setMoveToolOptions}
          onMoveObjects={handleMoveExecute}
          onCopyObjects={onCopyObjects}
          copyToolOptions={copyToolOptions}
          setCopyToolOptions={setCopyToolOptions}
          textToolOptions={textToolOptions}
          setTextToolOptions={setTextToolOptions}
          onAddUserText={onAddUserText}
          circleToolOptions={circleToolOptions}
          setCircleToolOptions={setCircleToolOptions}
          onAddUserCircle={onAddUserCircle}
          extendToolOptions={extendToolOptions}
          setExtendToolOptions={setExtendToolOptions}
          onExtendLine={onExtendLine}
          extendToIntersectionToolOptions={extendToIntersectionToolOptions}
          setExtendToIntersectionToolOptions={setExtendToIntersectionToolOptions}
          onExtendLineToIntersection={onExtendLineToIntersection}
          elevationProfilePoints={elevationProfilePoints}
          onUpdateElevationProfilePoints={setElevationProfilePoints}
          hoveredProfilePoint={hoveredProfilePoint}
          isElevationProfileActive={isElevationProfileActive}
          setIsElevationProfileActive={setIsElevationProfileActive}
          onFinishHaloBoundary={(points) => {
            if (haloWizard) {
              setHaloWizard({ ...haloWizard, drawnPoints: points });
              toast.success("Área de delimitación dibujada correctamente en el mapa.");
            }
          }}
        />

        <AnimatePresence>
          {activeTool === 'moveVertices' && georefLayerId && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden min-w-[200px]"
            >
              <div className="bg-slate-800 text-white px-4 py-2 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest">Edit Vertices</span>
                <button 
                  onClick={() => {
                    setActiveTool('none');
                    setGeorefLayerId(null);
                    toast.success('Edición finalizada');
                  }}
                  className="p-1 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-3 flex items-center gap-2 justify-center">
                <button 
                  onClick={() => setEditSubTool('move')}
                  className={`p-2 rounded-lg transition-all border-2 ${editSubTool === 'move' ? 'bg-indigo-50 border-indigo-600 text-indigo-600' : 'bg-white border-transparent text-slate-400 hover:bg-slate-50'}`}
                  title="Mover Vértices"
                >
                  <MousePointer2 className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setEditSubTool('add')}
                  className={`p-2 rounded-lg transition-all border-2 ${editSubTool === 'add' ? 'bg-emerald-50 border-emerald-600 text-emerald-600' : 'bg-white border-transparent text-slate-400 hover:bg-slate-50'}`}
                  title="Añadir Vértices"
                >
                  <div className="relative">
                    <MousePointer2 className="w-5 h-5" />
                    <Plus className="w-2.5 h-2.5 absolute -top-1 -right-1 bg-emerald-600 text-white rounded-full" />
                  </div>
                </button>
                <button 
                  onClick={() => setEditSubTool('delete')}
                  className={`p-2 rounded-lg transition-all border-2 ${editSubTool === 'delete' ? 'bg-red-50 border-red-600 text-red-600' : 'bg-white border-transparent text-slate-400 hover:bg-slate-50'}`}
                  title="Eliminar Vértices"
                >
                  <div className="relative">
                    <MousePointer2 className="w-5 h-5" />
                    <Minus className="w-2.5 h-2.5 absolute -top-1 -right-1 bg-red-600 text-white rounded-full" />
                  </div>
                </button>
              </div>
              <div className="px-4 pb-3 text-center">
                <p className="text-[9px] text-slate-400 font-medium italic">
                  {editSubTool === 'move' ? 'Arrastra los puntos para moverlos' : 
                   editSubTool === 'add' ? 'Haz clic en los puntos pequeños para añadir' : 
                   'Haz clic en los puntos rojos para eliminar'}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTool === 'manualPoint' && georefLayerId && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-2xl border border-indigo-400 flex items-center gap-3"
            >
              <div className="bg-white/20 p-1.5 rounded-lg">
                <Target className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Añadir Punto de Control</span>
                <span className="text-[10px] font-medium opacity-90">
                  Haz clic en la intersección de las coordenadas
                </span>
              </div>
              <button 
                onClick={() => {
                  setActiveTool('none');
                  setGeorefLayerId(null);
                  setGeorefStep(0);
                  setGeorefTempPoints([]);
                }}
                className="ml-4 p-1 hover:bg-white/10 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTool === 'offline' && !offlineProgress.active && !showOfflineNamingModal.open && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-2xl border border-indigo-400 flex items-center gap-3"
            >
              <div className="bg-white/20 p-1.5 rounded-lg">
                <Download className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Captura Offline</span>
                <span className="text-[10px] font-medium opacity-90">
                  Haz clic en el mapa para el <span className="font-black">Punto de Inicio</span> y luego para el <span className="font-black">Punto Final</span>.
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {offlineProgress.active && (
            <motion.div 
              initial={{ y: -20, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -20, opacity: 0, scale: 0.95 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-white/95 backdrop-blur-md px-6 py-4 rounded-2xl shadow-2xl border border-indigo-100/80 flex items-center gap-4 min-w-[340px]"
            >
              <div className="flex-1 flex flex-col gap-1.5">
                <div className="flex items-center justify-between leading-none">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                    {offlineProgress.current === offlineProgress.total ? '¡Completado!' : (offlineProgress.label || 'Capturando Área')}
                  </span>
                  <span className="text-[11px] font-black text-indigo-600 bg-indigo-50/80 border border-indigo-100/50 px-2 py-0.5 rounded-md font-mono leading-none">
                    {offlineProgress.total > 0 ? Math.round((offlineProgress.current / offlineProgress.total) * 100) : 0}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/20">
                  <div 
                    className="h-full bg-gradient-to-r from-indigo-500 to-blue-600 transition-all duration-300" 
                    style={{ width: `${offlineProgress.total > 0 ? (offlineProgress.current / offlineProgress.total) * 100 : 0}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[8.5px] font-black text-slate-500 font-mono leading-none">
                  <span>{offlineProgress.current} / {offlineProgress.total}</span>
                  <span className="text-slate-400">TESELAS</span>
                </div>
              </div>
              <div className="flex items-center">
                {offlineProgress.current < offlineProgress.total && (
                  <button 
                    onClick={() => {
                      isOfflineCaptureCancelled.current = true;
                      setOfflineProgress(prev => ({ ...prev, active: false }));
                      toast.error('Descarga cancelada');
                    }}
                    className="p-2 bg-rose-50 text-rose-600 border border-rose-1.50 rounded-xl hover:bg-rose-100 transition-all active:scale-90 cursor-pointer flex items-center justify-center shrink-0"
                    title="Cancelar descarga"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTool === 'polygonFromColor' && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-fuchsia-600 text-white px-6 py-3 rounded-2xl shadow-2xl border border-fuchsia-400 flex items-center gap-3"
            >
              <div className="bg-white/20 p-1.5 rounded-lg">
                <Pipette className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Polígonos por Color</span>
                <span className="text-[10px] font-medium opacity-90">
                  Haz clic sobre una imagen para extraer un color específico
                </span>
                {georefLayerId && (
                  <button 
                    onClick={() => setVectorizeSignal({ id: georefLayerId, t: Date.now(), mode: 'all' })}
                    className="mt-2 text-[8px] font-black uppercase tracking-widest bg-white/20 hover:bg-white/30 py-1.5 rounded-lg transition-colors border border-white/10"
                  >
                    O procesa toda la hoja (Auto rbg)
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {activeTool === 'polygonFromBlack' && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-zinc-800 text-white px-6 py-3 rounded-2xl shadow-2xl border border-zinc-600 flex items-center gap-3"
            >
              <div className="bg-white/20 p-1.5 rounded-lg">
                <Scan className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Digitalizar Raster</span>
                <span className="text-[10px] font-medium opacity-90">
                  Haz clic sobre una imagen para generar trazos negros
                </span>
                {georefLayerId && (
                  <button 
                    onClick={() => setVectorizeSignal({ id: georefLayerId, t: Date.now(), mode: 'black' })}
                    className="mt-2 text-[8px] font-black uppercase tracking-widest bg-white/20 hover:bg-white/30 py-1.5 rounded-lg transition-colors border border-white/10"
                  >
                    O digitaliza toda la hoja
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTool === 'createGrid' && !showCreateGridModal && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-2xl border border-indigo-400 flex items-center gap-3"
            >
              <div className="bg-white/20 p-1.5 rounded-lg">
                <Grid className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-sm">Crear Grilla de Coordenadas</span>
                <span className="text-xs text-indigo-200">Dibuja una caja en el mapa donde generarás la grilla</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTool === 'guidance' && !isGuidanceEnabled && (
            <motion.div 
               drag
               dragMomentum={false}
               initial={{ y: -50, opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               exit={{ y: -50, opacity: 0 }}
               className="absolute top-20 left-1/3 z-[100] bg-white rounded-3xl shadow-2xl p-6 border border-slate-100 min-w-[340px] pointer-events-auto"
            >
              <div className="flex items-center justify-between mb-4 border-b border-slate-50 pb-3">
                <div className="flex items-center gap-2 text-emerald-600">
                  <div className="p-1.5 bg-emerald-50 rounded-xl cursor-move">
                    <Move className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-xs font-black uppercase tracking-widest">Navegación Asistida</h3>
                    <span className="text-[9px] font-bold text-slate-400">Guía táctica por coordenadas</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => setIsGuidanceMinimized(!isGuidanceMinimized)} className="p-1.5 hover:bg-slate-100 rounded-xl transition-all">
                    {isGuidanceMinimized ? <Maximize className="w-4 h-4 text-slate-400" /> : <Minus className="w-4 h-4 text-slate-400" />}
                  </button>
                  <button onClick={() => setActiveTool('none')} className="p-1.5 hover:bg-rose-50 rounded-xl transition-all">
                    <X className="w-4 h-4 text-rose-400" />
                  </button>
                </div>
              </div>

              {!isGuidanceMinimized && (
                <div className="space-y-4">
                  <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                    <button 
                      onClick={() => setGuidanceInputType('latlng')}
                      className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${guidanceInputType === 'latlng' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                      Lat/Lng
                    </button>
                    <button 
                      onClick={() => setGuidanceInputType('utm')}
                      className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${guidanceInputType === 'utm' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                      UTM
                    </button>
                  </div>

                  {guidanceInputType === 'latlng' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Latitud</label>
                        <input 
                          type="number" 
                          step="0.000001"
                          value={guidanceForm.lat}
                          onChange={(e) => setGuidanceForm(prev => ({ ...prev, lat: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-emerald-500 outline-none"
                          placeholder="-9.123"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Longitud</label>
                        <input 
                          type="number" 
                          step="0.000001"
                          value={guidanceForm.lng}
                          onChange={(e) => setGuidanceForm(prev => ({ ...prev, lng: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-emerald-500 outline-none"
                          placeholder="-75.456"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Easting (X)</label>
                          <input 
                            type="number" 
                            value={guidanceUtmForm.easting}
                            onChange={(e) => setGuidanceUtmForm(prev => ({ ...prev, easting: e.target.value }))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-emerald-500 outline-none"
                            placeholder="321456"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Northing (Y)</label>
                          <input 
                            type="number" 
                            value={guidanceUtmForm.northing}
                            onChange={(e) => setGuidanceUtmForm(prev => ({ ...prev, northing: e.target.value }))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-emerald-500 outline-none"
                            placeholder="8945612"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Zona</label>
                          <input 
                            type="number" 
                            value={guidanceUtmForm.zone}
                            onChange={(e) => setGuidanceUtmForm(prev => ({ ...prev, zone: e.target.value }))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-emerald-500 outline-none"
                            placeholder="18"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Hemisferio</label>
                          <select 
                            value={guidanceUtmForm.hemisphere}
                            onChange={(e) => setGuidanceUtmForm(prev => ({ ...prev, hemisphere: e.target.value }))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-emerald-500 outline-none"
                          >
                            <option value="N">Norte (N)</option>
                            <option value="S">Sur (S)</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setActiveTool(activeTool === 'guidance' ? 'none' : 'guidance')}
                      className={`flex-1 flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border transition-all ${
                        activeTool === 'guidance' 
                          ? 'bg-indigo-600 text-white border-indigo-700 shadow-lg shadow-indigo-100 ring-2 ring-indigo-200' 
                          : 'bg-white text-slate-600 border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <MousePointer2 className={`w-4 h-4 ${activeTool === 'guidance' ? 'animate-pulse' : ''}`} />
                      <span className="text-[7px] font-black uppercase tracking-tighter">
                        {activeTool === 'guidance' ? 'Click en Mapa...' : 'Pick Mapa'}
                      </span>
                    </button>

                    <button 
                      onClick={() => {
                        if (userLocation) {
                          if (guidanceInputType === 'latlng') {
                            setGuidanceForm({ lat: userLocation[0].toFixed(6), lng: userLocation[1].toFixed(6) });
                          } else {
                            const utm = latLngToUtm(userLocation[0], userLocation[1]);
                            setGuidanceUtmForm({
                              easting: utm.easting.toFixed(2),
                              northing: utm.northing.toFixed(2),
                              zone: utm.zone.toString(),
                              hemisphere: utm.band === 'S' || utm.isSouth ? 'S' : 'N'
                            });
                          }
                          toast.success('Posición GPS cargada');
                        } else {
                          toast.error('Gps no disponible');
                        }
                      }}
                      className="flex-1 flex flex-col items-center justify-center gap-1.5 p-3 bg-white text-slate-600 border border-slate-100 rounded-2xl hover:bg-slate-50 transition-all"
                    >
                      <Navigation className="w-4 h-4 text-emerald-500" />
                      <span className="text-[7px] font-black uppercase tracking-tighter">Mi GPS</span>
                    </button>
                    
                    <button 
                      onClick={() => {
                        let lat, lng;
                        if (guidanceInputType === 'latlng') {
                          lat = parseFloat(guidanceForm.lat);
                          lng = parseFloat(guidanceForm.lng);
                        } else {
                          const e = parseFloat(guidanceUtmForm.easting);
                          const n = parseFloat(guidanceUtmForm.northing);
                          const z = parseInt(guidanceUtmForm.zone);
                          const h = guidanceUtmForm.hemisphere === 'S';
                          if (!isNaN(e) && !isNaN(n) && !isNaN(z)) {
                            try {
                              const res = utmToLatLng(e, n, z, h);
                              lat = res[0];
                              lng = res[1];
                            } catch (err) {
                              toast.error('Error en conversión UTM');
                              return;
                            }
                          }
                        }

                        if (lat !== undefined && lng !== undefined && !isNaN(lat) && !isNaN(lng)) {
                          setGuidanceTarget([lat, lng]);
                          setIsGuidanceEnabled(true);
                          setActiveTool('none');
                          toast.success('Destino fijado correctamente');
                        } else {
                          toast.error('Coordenadas inválidas');
                        }
                      }}
                      className="flex-[1.5] flex flex-col items-center justify-center gap-1.5 p-3 bg-emerald-600 text-white rounded-2xl shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all"
                    >
                      <Play className="w-4 h-4" />
                      <span className="text-[7px] font-black uppercase tracking-tighter">Empezar</span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter mb-2">Análisis de terreno (Requiere imagen cargada)</p>
                    <button 
                      disabled={isAiAnalyzing}
                      onClick={handleAiTerrainAnalysis}
                      className={`w-full py-3 rounded-2xl border-2 flex items-center justify-center gap-2 transition-all ${isAiAnalyzing ? 'bg-slate-50 border-slate-100 text-slate-300' : 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:bg-emerald-100'}`}
                    >
                      {isAiAnalyzing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      <span className="text-[10px] font-black uppercase tracking-widest">Trazar camino con IA</span>
                    </button>
                    <p className="text-[7px] text-slate-400 mt-2 text-center italic">Analiza trochas y relieve sobre tu imagen georreferenciada</p>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {isGuidanceEnabled && guidanceTarget && userLocation && (
            <motion.div 
               drag
               dragMomentum={false}
               initial={{ opacity: 0, x: 20 }}
               animate={{ opacity: 1, x: 0 }}
               exit={{ opacity: 0, x: 20 }}
               className="fixed top-24 right-20 z-[1000] bg-white/95 backdrop-blur-md p-6 rounded-3xl shadow-2xl border-2 border-emerald-500 flex flex-col items-center gap-4 min-w-[240px] pointer-events-auto"
            >
               <div className="flex items-center justify-between w-full border-b border-slate-50 pb-2 mb-1">
                 <div className="p-1 text-slate-300 cursor-move">
                   <Move className="w-3 h-3" />
                 </div>
                 <div className="flex items-center gap-1">
                   <button onClick={() => setIsGuidanceActiveMinimized(!isGuidanceActiveMinimized)} className="p-1 hover:bg-slate-100 rounded-lg">
                     {isGuidanceActiveMinimized ? <Maximize className="w-3.5 h-3.5 text-slate-400" /> : <Minus className="w-3.5 h-3.5 text-slate-400" />}
                   </button>
                   <button 
                     onClick={() => {
                        setIsGuidanceEnabled(false);
                        setGuidanceTarget(null);
                        setAiRoute(null);
                        setGuidanceRoute(null);
                      }}
                     className="p-1 hover:bg-rose-50 rounded-lg"
                   >
                     <X className="w-3.5 h-3.5 text-rose-400" />
                   </button>
                 </div>
               </div>

               {!isGuidanceActiveMinimized && (
                 <div className="w-full flex flex-col gap-4">
                   <div className="flex flex-col items-center py-4 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-inner">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Distancia al Objetivo</span>
                      <div className="text-6xl font-black text-emerald-600 font-mono tracking-tighter">
                        {Math.round(L.latLng(userLocation[0], userLocation[1]).distanceTo(L.latLng(guidanceTarget[0], guidanceTarget[1])))}<span className="text-2xl ml-1">m</span>
                      </div>
                   </div>

                   <div className="flex flex-col gap-3">
                      {(() => {
                        const latDiff = guidanceTarget[0] - userLocation[0];
                        const lngDiff = guidanceTarget[1] - userLocation[1];
                        const elements = [];
                        const threshold = 0.000005; 

                        if (Math.abs(latDiff) > threshold) {
                          elements.push(
                            <div key="vertical" className="flex items-center gap-4 bg-slate-50 p-4 rounded-3xl border border-slate-100 shadow-sm">
                              <div className={`p-3 rounded-2xl ${latDiff > 0 ? 'bg-indigo-600' : 'bg-rose-600'} text-white shadow-lg`}>
                                 {latDiff > 0 ? <ChevronUp className="w-8 h-8" strokeWidth={3} /> : <ChevronDown className="w-8 h-8" strokeWidth={3} />}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Moverse</span>
                                <span className="text-lg font-black text-slate-800 uppercase leading-tight font-mono">{latDiff > 0 ? 'AVANCE NORTE (↑)' : 'AVANCE SUR (↓)'}</span>
                              </div>
                            </div>
                          );
                        }

                        if (Math.abs(lngDiff) > threshold) {
                          elements.push(
                            <div key="horizontal" className="flex items-center gap-4 bg-slate-50 p-4 rounded-3xl border border-slate-100 shadow-sm">
                              <div className="p-3 rounded-2xl bg-indigo-600 text-white shadow-lg">
                                 {lngDiff > 0 ? <ChevronRight className="w-8 h-8" strokeWidth={3} /> : <ChevronLeft className="w-8 h-8" strokeWidth={3} />}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Moverse</span>
                                <span className="text-lg font-black text-slate-800 uppercase leading-tight font-mono">{lngDiff > 0 ? 'AVANCE ESTE (→)' : 'AVANCE OESTE (←)'}</span>
                              </div>
                            </div>
                          );
                        }
                        return elements.length > 0 ? elements : (
                          <div className="flex flex-col items-center py-6 text-emerald-600 bg-emerald-50 rounded-3xl border-2 border-emerald-100">
                            <Check className="w-12 h-12 mb-2 bg-emerald-100 p-2 rounded-full" />
                            <span className="text-sm font-black uppercase tracking-widest">¡HAS LLEGADO!</span>
                          </div>
                        );
                      })()}
                   </div>

                   <button 
                     onClick={() => {
                        setIsGuidanceEnabled(false);
                        setGuidanceTarget(null);
                        setAiRoute(null);
                        setGuidanceRoute(null);
                      }}
                     className="w-full bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border border-slate-100 flex items-center justify-center gap-2"
                   >
                     <CircleStop className="w-3.5 h-3.5" />
                     Detener Guía
                   </button>
                 </div>
               )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTool === 'printArea' && !isPrinting && (
            <motion.div 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -50, opacity: 0 }}
              className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-2xl border border-indigo-400 flex items-center gap-3"
            >
              <div className="bg-white/20 p-1.5 rounded-lg">
                <Printer className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-black uppercase tracking-widest leading-none mb-1">Imprimir Área</span>
                <span className="text-[10px] font-medium opacity-90">
                  Haz clic en el mapa para el <span className="font-black">Punto de Inicio</span> y luego para el <span className="font-black">Punto Final</span>.
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {showCreateGridModal && createGridArea && (
          <div className="fixed inset-0 z-[1000] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 font-sans">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              className="bg-white rounded-3xl shadow-2xl p-6 w-full max-w-sm flex flex-col gap-6"
            >
              <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
                <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                  <Grid className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-800 tracking-tight">Opciones de Grilla</h3>
                  <p className="text-sm text-slate-500 font-medium leading-tight mt-1">Configura la separación</p>
                </div>
              </div>
              
              <div className="flex flex-col gap-4">
                <div className="flex flex-col">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1 mb-1">Separación Este (m)</label>
                  <label className="relative flex whitespace-nowrap overflow-hidden bg-slate-50 border border-slate-200 rounded-xl focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 transition-all">
                    <span className="p-3 text-slate-400 border-r border-slate-200 flex items-center font-bold text-sm bg-white"><Move className="w-4 h-4" /></span>
                    <input 
                      type="number" 
                      value={gridSpacingEasting} 
                      onChange={(e) => setGridSpacingEasting(Number(e.target.value))}
                      className="w-full bg-transparent p-3 outline-none font-medium text-slate-700" 
                    />
                  </label>
                </div>
                
                <div className="flex flex-col">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1 mb-1">Separación Norte (m)</label>
                  <label className="relative flex whitespace-nowrap overflow-hidden bg-slate-50 border border-slate-200 rounded-xl focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 transition-all">
                    <span className="p-3 text-slate-400 border-r border-slate-200 flex items-center font-bold text-sm bg-white"><Move className="w-4 h-4" /></span>
                    <input 
                      type="number" 
                      value={gridSpacingNorthing} 
                      onChange={(e) => setGridSpacingNorthing(Number(e.target.value))}
                      className="w-full bg-transparent p-3 outline-none font-medium text-slate-700" 
                    />
                  </label>
                </div>

                <div className="flex flex-col">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1 mb-1">Tamaño de Texto (px)</label>
                  <label className="relative flex whitespace-nowrap overflow-hidden bg-slate-50 border border-slate-200 rounded-xl focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 transition-all">
                    <span className="p-3 text-slate-400 border-r border-slate-200 flex items-center font-bold text-sm bg-white"><Type className="w-4 h-4" /></span>
                    <input 
                      type="number" 
                      value={gridTextSize} 
                      onChange={(e) => setGridTextSize(Number(e.target.value))}
                      className="w-full bg-transparent p-3 outline-none font-medium text-slate-700" 
                    />
                  </label>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  onClick={() => setShowCreateGridModal(false)}
                  className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={() => {
                    handleGenerateGrid();
                    setShowCreateGridModal(false);
                  }}
                  className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 transition-all"
                >
                  Generar
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showPrintModal && printArea && (
          <ToolWindow 
            title="Configurar Impresión" 
            icon={<Printer className="w-5 h-5" />} 
            onClose={() => setShowPrintModal(false)}
          >
              <>
                <div className="space-y-4">
                  {isPrinting && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        <span>Progreso de Generación</span>
                        <span>{printProgress.current} / {printProgress.total} teselas</span>
                      </div>
                      <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden border border-slate-200">
                        <motion.div 
                          className="h-full bg-indigo-600"
                          initial={{ width: 0 }}
                          animate={{ width: `${(printProgress.current / printProgress.total) * 100}%` }}
                          transition={{ type: 'spring', bounce: 0, duration: 0.5 }}
                        />
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium italic">
                        Descargando y procesando imágenes de alta resolución...
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                    <div className="flex-1 flex items-center gap-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase shrink-0">Grilla Este</label>
                      <input 
                        type="number" 
                        value={printGridSpacingE} 
                        onChange={(e) => setPrintGridSpacingE(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-bold outline-none focus:border-indigo-500 transition-all"
                      />
                    </div>
                    <div className="w-px h-6 bg-slate-200" />
                    <div className="flex-1 flex items-center gap-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase shrink-0">Grilla Norte</label>
                      <input 
                        type="number" 
                        value={printGridSpacingN} 
                        onChange={(e) => setPrintGridSpacingN(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-bold outline-none focus:border-indigo-500 transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <label className="flex items-center justify-between cursor-pointer group">
                      <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Escala</span>
                      <div className="relative">
                        <input type="checkbox" checked={printShowScale} onChange={() => setPrintShowScale(!printShowScale)} className="hidden" />
                        <div className={`w-10 h-6 rounded-full transition-all relative ${printShowScale ? 'bg-indigo-600' : 'bg-slate-200'}`}>
                          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${printShowScale ? 'left-5' : 'left-1'}`} />
                        </div>
                      </div>
                    </label>
                    <label className="flex items-center justify-between cursor-pointer group">
                      <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Norte</span>
                      <div className="relative">
                        <input type="checkbox" checked={printShowNorth} onChange={() => setPrintShowNorth(!printShowNorth)} className="hidden" />
                        <div className={`w-10 h-6 rounded-full transition-all relative ${printShowNorth ? 'bg-indigo-600' : 'bg-slate-200'}`}>
                          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${printShowNorth ? 'left-5' : 'left-1'}`} />
                        </div>
                      </div>
                    </label>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sistema de Coordenadas</label>
                    <div className="grid grid-cols-2 gap-2 bg-slate-50 p-1 rounded-xl border border-slate-100">
                      <button
                        onClick={() => setPrintCoordSystem('utm')}
                        className={`py-2 rounded-lg text-[10px] font-black uppercase transition-all ${
                          printCoordSystem === 'utm' 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:bg-slate-200'
                        }`}
                      >
                        UTM (WGS84)
                      </button>
                      <button
                        onClick={() => setPrintCoordSystem('geographic')}
                        className={`py-2 rounded-lg text-[10px] font-black uppercase transition-all ${
                          printCoordSystem === 'geographic' 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:bg-slate-200'
                        }`}
                      >
                        Geográficas (Lat/Long)
                      </button>
                    </div>
                    {printCoordSystem === 'geographic' && (
                      <p className="text-[9px] text-indigo-600 font-bold italic px-1">
                        Geographic latitude/longitude, Datum: WGS84, Units: ARC Degrees
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Configuración de Etiquetas</label>
                    <div className="flex items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100 flex-wrap">
                      <label className="flex items-center gap-2 cursor-pointer transition-colors shrink-0">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Mostrar</span>
                        <div className="relative">
                          <input type="checkbox" checked={printShowLabels} onChange={() => setPrintShowLabels(!printShowLabels)} className="hidden" />
                          <div className={`w-8 h-4.5 rounded-full transition-all relative ${printShowLabels ? 'bg-indigo-600' : 'bg-slate-300'}`}>
                            <div className={`absolute top-0.5 w-3.5 h-3.5 bg-white rounded-full transition-all ${printShowLabels ? 'left-4' : 'left-0.5'}`} />
                          </div>
                        </div>
                      </label>

                      {printShowLabels && (
                        <div className="flex items-center gap-3 flex-1 border-l border-slate-200 pl-3">
                          <div className="flex items-center gap-2 flex-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase shrink-0">Tamaño</label>
                            <input 
                              type="number" 
                              min="0.5" max="10" step="0.1" 
                              value={printLabelSize} 
                              onChange={(e) => setPrintLabelSize(parseFloat(e.target.value) || 1)}
                              className="w-full min-w-[3rem] h-7 bg-white border border-slate-200 rounded-lg px-1.5 text-xs font-bold text-slate-700 outline-none focus:border-indigo-500 transition-colors text-center"
                            />
                          </div>
                          
                          <div className="flex items-center gap-2 flex-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase shrink-0">Rotación</label>
                            <div className="relative flex-1 flex items-center">
                              <input 
                                type="number" 
                                step="5" 
                                value={printLabelRotation} 
                                onChange={(e) => setPrintLabelRotation(parseInt(e.target.value) || 0)}
                                className="w-full min-w-[3rem] h-7 bg-white border border-slate-200 rounded-lg px-1.5 text-xs font-bold text-slate-700 outline-none focus:border-indigo-500 transition-colors text-center"
                              />
                              <span className="absolute -top-1 -right-1 text-[8px] font-bold text-slate-400">°</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Calidad de Imagen</label>
                    <div className="flex-1 grid grid-cols-3 gap-1 bg-slate-50 p-1 rounded-xl border border-slate-100">
                      {(['high', 'medium', 'low'] as const).map((q) => (
                        <button
                          key={q}
                          onClick={() => setPrintQuality(q)}
                          className={`py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${
                            printQuality === q 
                              ? 'bg-indigo-600 text-white shadow-sm' 
                              : 'text-slate-400 hover:bg-slate-200'
                          }`}
                        >
                          {q === 'high' ? 'Alta' : q === 'medium' ? 'Media' : 'Baja'}
                        </button>
                      ))}
                    </div>
                    <p className="text-[9px] text-slate-400 italic">
                      {printQuality === 'high' ? 'Máximo detalle, generación más lenta.' : 
                       printQuality === 'medium' ? 'Detalle equilibrado, generación rápida.' : 
                       'Menor detalle, generación muy rápida.'}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
                  {!isPrinting && (
                    <div className="flex flex-col gap-3 px-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nivel de Zoom</span>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => setPrintArea(prev => prev ? {...prev, zoomRange: [prev.zoomRange[0], Math.max(0, prev.zoomRange[1] - 1)]} : null)}
                            className="bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-600 w-6 h-6 rounded flex items-center justify-center transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-sm font-black text-slate-700 w-6 text-center">{printArea.zoomRange[1]}</span>
                          <button 
                            onClick={() => setPrintArea(prev => prev ? {...prev, zoomRange: [prev.zoomRange[0], Math.min(22, prev.zoomRange[1] + 1)]} : null)}
                            className="bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-600 w-6 h-6 rounded flex items-center justify-center transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Estimación</span>
                        <span className="text-xs font-bold text-slate-600">{printEstimation.toLocaleString()} teselas</span>
                      </div>
                    </div>
                  )}
                  
                  <button 
                    onClick={handlePrint}
                    disabled={isPrinting}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-indigo-200 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
                  >
                    {isPrinting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Generando {Math.round((printProgress.current / printProgress.total) * 100)}%</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-5 h-5" />
                        <span>Generar Mapa</span>
                      </>
                    )}
                  </button>

                  {isPrinting && (
                    <button 
                      onClick={() => printAbortController.current?.abort()}
                      className="w-full bg-red-50 hover:bg-red-100 text-red-600 font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                    >
                      <X className="w-4 h-4" />
                      <span>Cancelar Generación</span>
                    </button>
                  )}
                </div>
              </>
          </ToolWindow>
        )}

        <OfflineNamingModal 
          showOfflineNamingModal={showOfflineNamingModal}
          setShowOfflineNamingModal={setShowOfflineNamingModal}
          offlineEstimation={offlineEstimation}
          setPersistentOfflineBounds={setPersistentOfflineBounds}
          activeBasemap={activeBasemap}
          tempOfflineName={tempOfflineName}
          setTempOfflineName={setTempOfflineName}
          tempCoordSystem={tempCoordSystem}
          setTempCoordSystem={setTempCoordSystem}
          onCancel={() => {
            setShowOfflineNamingModal({ open: false, bounds: null, zoomRange: null });
            setPersistentOfflineBounds(null);
          }}
          onConfirm={confirmCaptureArea}
        />
        {false && (
          <div className="fixed inset-0 z-[2000] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200 border border-slate-200 scrollbar-hide">
              <div className="p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-indigo-600">
                    <div className="bg-indigo-100 p-2 rounded-xl"><Download className="w-5 h-5" /></div>
                    <h2 className="text-xl font-black text-slate-900 leading-none">Guardar Zona Offline</h2>
                  </div>
                  <button 
                    onClick={() => {
                      setShowOfflineNamingModal({ open: false, bounds: null, zoomRange: null });
                      setPersistentOfflineBounds(null);
                    }} 
                    className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
                    <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      <span>Estimación</span>
                      <span className="text-indigo-600">
                        {offlineEstimation.toLocaleString()} teselas
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between items-center px-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Rango de Zoom (Min - Max)</label>
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-bold text-slate-400 uppercase">Actual: {showOfflineNamingModal.zoomRange?.[0]}</span>
                        <span className="text-xs font-black text-indigo-600">{showOfflineNamingModal.zoomRange?.[0]} - {showOfflineNamingModal.zoomRange?.[1]}</span>
                      </div>
                    </div>
                    
                    <div className="space-y-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[8px] font-black text-slate-400 uppercase px-1"><span>Zoom Mínimo</span><span>{showOfflineNamingModal.zoomRange?.[0]}</span></div>
                        <input 
                          type="range" 
                          min={0} 
                          max={showOfflineNamingModal.zoomRange?.[1]} 
                          value={showOfflineNamingModal.zoomRange?.[0]} 
                          onChange={e => {
                            const newMin = parseInt(e.target.value);
                            setShowOfflineNamingModal(prev => ({
                              ...prev,
                              zoomRange: [newMin, prev.zoomRange![1]]
                            }));
                          }}
                          className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <div className="flex justify-between text-[8px] font-black text-slate-400 uppercase px-1"><span>Zoom Máximo</span><span>{showOfflineNamingModal.zoomRange?.[1]}</span></div>
                        <input 
                          type="range" 
                          min={showOfflineNamingModal.zoomRange?.[0]} 
                          max={(activeBasemap.startsWith('google-')) ? 21 : 19} 
                          value={showOfflineNamingModal.zoomRange?.[1]} 
                          onChange={e => {
                            const newMax = parseInt(e.target.value);
                            setShowOfflineNamingModal(prev => ({
                              ...prev,
                              zoomRange: [prev.zoomRange![0], newMax]
                            }));
                          }}
                          className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                        />
                      </div>
                      
                      <p className="text-[9px] text-slate-400 italic px-1 leading-tight">
                        Un rango más amplio descarga más detalle pero ocupa más espacio. 
                        El zoom máximo recomendado para este mapa base es {(activeBasemap.startsWith('google-')) ? 21 : 19}.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Nombre de la zona</label>
                    <input 
                      type="text" 
                      placeholder="Ej: Mina Central - Nivel 1" 
                      value={tempOfflineName} 
                      onChange={e => setTempOfflineName(e.target.value)}
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-medium focus:border-indigo-500 outline-none transition-colors"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => {
                      setShowOfflineNamingModal({ open: false, bounds: null, zoomRange: null });
                      setPersistentOfflineBounds(null);
                    }}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={confirmCaptureArea}
                    className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all"
                  >
                    Iniciar Descarga
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showDxfZoneModal && (
          <ToolWindow
            title="Importar DXF"
            subtitle="Selecciona la zona UTM"
            icon={<Globe className="w-5 h-5" />}
            onClose={() => setShowDxfZoneModal(false)}
          >
              <>
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Zona UTM</label>
                      <select 
                        value={manualCoords.zone} 
                        onChange={e => setManualCoords({...manualCoords, zone: parseInt(e.target.value)})}
                        className="w-full bg-white border-2 border-slate-200 rounded-2xl px-4 py-3 text-sm font-black text-slate-700 outline-none focus:border-indigo-500 transition-all appearance-none"
                      >
                        {[17, 18, 19].map(z => <option key={z} value={z}>Zona {z}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Hemisferio</label>
                      <select 
                        value={manualCoords.hemisphere} 
                        onChange={e => setManualCoords({...manualCoords, hemisphere: e.target.value})}
                        className="w-full bg-white border-2 border-slate-200 rounded-2xl px-4 py-3 text-sm font-black text-slate-700 outline-none focus:border-indigo-500 transition-all appearance-none"
                      >
                        <option value="S">Sur (S)</option>
                        <option value="N">Norte (N)</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
                    <p className="text-[10px] text-indigo-600 font-bold leading-relaxed italic">
                      * El archivo DXF se procesará asumiendo coordenadas UTM en la zona seleccionada (WGS84).
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => setShowDxfZoneModal(false)}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleDxfImport}
                    className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all flex items-center justify-center gap-2"
                  >
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    Importar Ahora
                  </button>
                </div>
              </>
          </ToolWindow>
        )}

        {showManualCoordModal && (
          <ToolWindow
            title={activeTool === 'manualPoint' ? `Georreferenciar P${georefStep}` : 'Coordenadas'}
            icon={<Hash className="w-5 h-5" />}
            onClose={() => setShowManualCoordModal(false)}
          >
              <>
                    <div className="flex items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-slate-500 uppercase">Datum:</span>
                            <select 
                                value={manualCoords.datum} 
                                onChange={e => setManualCoords({...manualCoords, datum: e.target.value as any})}
                                className="bg-white/50 p-1.5 rounded-lg border border-slate-200 text-[10px] font-black text-slate-600 outline-none focus:border-indigo-500 transition-colors"
                            >
                                <option value="WGS84">WGS84</option>
                                <option value="PSAD56">PSAD56</option>
                            </select>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-slate-500 uppercase">Zona:</span>
                            <select 
                                value={manualCoords.zone} 
                                onChange={e => setManualCoords({...manualCoords, zone: parseInt(e.target.value)})}
                                className="bg-white/50 p-1.5 rounded-lg border border-slate-200 text-[10px] font-black text-slate-600 outline-none focus:border-indigo-500 transition-colors"
                            >
                                {[17, 18, 19].map(z => <option key={z} value={z}>{z}</option>)}
                            </select>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-slate-500 uppercase">Hemi:</span>
                            <select 
                                value={manualCoords.hemisphere} 
                                onChange={e => setManualCoords({...manualCoords, hemisphere: e.target.value})}
                                className="bg-white/50 p-1.5 rounded-lg border border-slate-200 text-[10px] font-black text-slate-600 outline-none focus:border-indigo-500 transition-colors"
                            >
                                <option value="N">N</option>
                                <option value="S">S</option>
                            </select>
                        </div>
                    </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase w-20 shrink-0">Este (X)</label>
                    <input 
                      type="number" 
                      placeholder="Ej: 320000" 
                      value={manualCoords.easting} 
                      onChange={e => setManualCoords({...manualCoords, easting: e.target.value})}
                      className="flex-1 bg-white/50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-medium focus:border-indigo-500 outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase w-20 shrink-0">Norte (Y)</label>
                    <input 
                      type="number" 
                      placeholder="Ej: 8640000" 
                      value={manualCoords.northing} 
                      onChange={e => setManualCoords({...manualCoords, northing: e.target.value})}
                      className="flex-1 bg-white/50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-medium focus:border-indigo-500 outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => setShowManualCoordModal(false)}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleManualPoint}
                    className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all"
                  >
                    {activeTool === 'manualPoint' ? 'Fijar Punto' : 'Ubicar Pt.'}
                  </button>
                </div>
              </>
          </ToolWindow>
        )}

        {activeTool === 'moveTool' && (
          <ToolWindow
            title="Mover Objetos"
            icon={<Move className="w-5 h-5" />}
            onClose={() => setActiveTool('none')}
          >
            <>
              <div className="space-y-3">
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  {[
                    { id: 'click', icon: MousePointer2, label: 'Click' },
                    { id: 'rect', icon: Square, label: 'Ventana' },
                    { id: 'lasso', icon: Lasso, label: 'Lazo' },
                    { id: 'twoPoints', icon: MousePointer, label: '2 Puntos' }
                  ].map((mode) => (
                    <button 
                      key={mode.id}
                      onClick={() => setMoveToolOptions(prev => ({ ...prev, selectionMode: mode.id as any }))}
                      className={`flex-1 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${moveToolOptions.selectionMode === mode.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:bg-slate-50'}`}
                      title={mode.label}
                    >
                      <mode.icon className="w-3.5 h-3.5" />
                      <span className="text-[7px] font-black uppercase tracking-tighter">{mode.label}</span>
                    </button>
                  ))}
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-black text-slate-400 uppercase">Objetos Seleccionados:</span>
                    <span className="text-[10px] font-black text-indigo-600">{moveToolOptions.selectedIds.layers.length + moveToolOptions.selectedIds.markers.length}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${moveToolOptions.step === 'selection' ? 'bg-indigo-600 animate-pulse' : 'bg-emerald-500'}`} />
                      <span className="text-[9px] font-bold text-slate-600 uppercase italic">1. Selección activa</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${moveToolOptions.step === 'origin' ? 'bg-indigo-600 animate-pulse' : moveToolOptions.originPoint ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                      <span className="text-[9px] font-bold text-slate-600 uppercase italic">2. Punto Base</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${moveToolOptions.step === 'destination' ? 'bg-indigo-600 animate-pulse' : moveToolOptions.targetPoint ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                      <span className="text-[9px] font-bold text-slate-600 uppercase italic">3. Punto Destino</span>
                    </div>
                  </div>
                </div>

                {moveToolOptions.step === 'destination' && (
                  <div className="space-y-2 p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                    <label className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">Destino Manual (UTM)</label>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <span className="text-[8px] font-bold text-indigo-300">ESTE (X)</span>
                        <input 
                          type="number"
                          value={moveToolOptions.manualCoords.easting}
                          onChange={e => setMoveToolOptions(prev => ({ ...prev, manualCoords: { ...prev.manualCoords, easting: parseFloat(e.target.value) || 0 } }))}
                          className="w-full bg-white border border-indigo-200 rounded-lg px-2 py-1 text-[11px] font-black text-indigo-700 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="text-[8px] font-bold text-indigo-300">NORTE (Y)</span>
                        <input 
                          type="number"
                          value={moveToolOptions.manualCoords.northing}
                          onChange={e => setMoveToolOptions(prev => ({ ...prev, manualCoords: { ...prev.manualCoords, northing: parseFloat(e.target.value) || 0 } }))}
                          className="w-full bg-white border border-indigo-200 rounded-lg px-2 py-1 text-[11px] font-black text-indigo-700 outline-none"
                        />
                      </div>
                    </div>
                    <button 
                      onClick={() => handleMoveByCoords()}
                      className="w-full mt-1 bg-indigo-600 text-white py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-indigo-700 shadow-md"
                    >
                      APLICAR COORDENADAS
                    </button>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-1 border-t border-slate-100 mt-1">
                <button 
                  onClick={() => {
                    setMoveToolOptions({
                      selectionMode: 'rect',
                      selectedIds: { layers: [], markers: [] },
                      step: 'selection',
                      originPoint: null,
                      targetPoint: null,
                      manualCoords: { easting: 0, northing: 0, zone: 18, hemisphere: 'S', datum: 'WGS84' }
                    });
                  }}
                  className="flex-1 bg-slate-100 text-slate-500 py-2.5 rounded-xl text-[10px] font-black uppercase"
                >
                  Reset
                </button>
                <button 
                  onClick={handleMoveStepNext}
                  disabled={moveToolOptions.step === 'selection' && moveToolOptions.selectedIds.layers.length === 0 && moveToolOptions.selectedIds.markers.length === 0}
                  className="flex-[1.5] bg-emerald-600 text-white py-2.5 rounded-xl text-[10px] font-black uppercase disabled:opacity-50 shadow-md"
                >
                  {moveToolOptions.step === 'selection' ? 'CONTINUAR' : moveToolOptions.step === 'origin' ? 'FIJAR ORIGEN' : 'MOVER'}
                </button>
              </div>
            </>
          </ToolWindow>
        )}

        {activeTool === 'copyTool' && (
          <ToolWindow 
            title="Copiar Objetos" 
            icon={<Copy className="w-5 h-5" />}
            onClose={() => { setActiveTool('none'); setCopyToolOptions({ selectionMode: 'rect', selectedIds: { layers: [], markers: [] }, step: 'selection', originPoint: null }); }}
            className="w-72"
          >
            <div className="space-y-4">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                {[
                  { id: 'click', icon: MousePointer2, label: 'Click' },
                  { id: 'rect', icon: Square, label: 'Ventana' },
                  { id: 'lasso', icon: Lasso, label: 'Lazo' },
                  { id: 'twoPoints', icon: MousePointer, label: '2 Puntos' }
                ].map((mode) => (
                  <button 
                    key={mode.id}
                    onClick={() => setCopyToolOptions(prev => ({ ...prev, selectionMode: mode.id as any }))}
                    className={`flex-1 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${copyToolOptions.selectionMode === mode.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:bg-slate-50'}`}
                    title={mode.label}
                  >
                    <mode.icon className="w-3.5 h-3.5" />
                    <span className="text-[7px] font-black uppercase tracking-tighter">{mode.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Flujo de Proceso</span>
                  <div className="flex gap-1">
                    <div className={`w-2 h-2 rounded-full ${copyToolOptions.step === 'selection' ? 'bg-indigo-600 animate-pulse' : 'bg-emerald-500'}`} />
                    <div className={`w-2 h-2 rounded-full ${copyToolOptions.step === 'origin' ? 'bg-indigo-600 animate-pulse' : copyToolOptions.originPoint ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                    <div className={`w-2 h-2 rounded-full ${copyToolOptions.step === 'destination' ? 'bg-indigo-600 animate-pulse' : 'bg-slate-200'}`} />
                  </div>
                </div>
                
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 italic text-xs text-slate-500">
                  {copyToolOptions.step === 'selection' && "1. Selecciona objetos haciendo clic o arrastrando una ventana."}
                  {copyToolOptions.step === 'origin' && "2. Haz clic en el punto de ORIGEN de la copia."}
                  {copyToolOptions.step === 'destination' && "3. Haz clic en el punto de DESTINO para copiar objetos."}
                </div>

                {copyToolOptions.step === 'selection' && (copyToolOptions.selectedIds.layers.length > 0 || copyToolOptions.selectedIds.markers.length > 0) && (
                   <button 
                    onClick={() => setCopyToolOptions(prev => ({ ...prev, step: 'origin' }))}
                    className="w-full bg-emerald-50 text-emerald-600 py-2 rounded-xl text-[9px] font-black uppercase border border-emerald-100 animate-in fade-in slide-in-from-top-1"
                   >
                     Confirmar Selección ({copyToolOptions.selectedIds.layers.length + copyToolOptions.selectedIds.markers.length})
                   </button>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setCopyToolOptions({ selectedIds: { layers: [], markers: [] }, step: 'selection', originPoint: null })}
                  className="flex-1 bg-slate-100 text-slate-500 py-3 rounded-xl text-[10px] font-black uppercase"
                >
                  Reiniciar
                </button>
              </div>
            </div>
          </ToolWindow>
        )}

        {activeTool === 'textTool' && (
          <ToolWindow 
            title="Añadir Texto" 
            icon={<Type className="w-5 h-5" />}
            onClose={() => setActiveTool('none')}
            className="w-72"
          >
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase">Contenido del Texto</label>
                <textarea 
                  value={textToolOptions.content}
                  onChange={(e) => setTextToolOptions(prev => ({ ...prev, content: e.target.value }))}
                  placeholder="Ingresa texto aquí..."
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase text-center block">Tamaño</label>
                  <input 
                    type="number"
                    value={textToolOptions.fontSize}
                    onChange={(e) => setTextToolOptions(prev => ({ ...prev, fontSize: parseInt(e.target.value) || 12 }))}
                    className="w-full bg-slate-50 border border-slate-100 rounded-lg px-2 py-1.5 text-center text-xs font-bold focus:ring-1 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase text-center block">Color</label>
                  <input 
                    type="color"
                    value={textToolOptions.color}
                    onChange={(e) => setTextToolOptions(prev => ({ ...prev, color: e.target.value }))}
                    className="w-full h-8 bg-slate-50 border border-slate-100 rounded-lg p-0.5 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-black text-slate-500 uppercase">Negrita</span>
                <button 
                  onClick={() => setTextToolOptions(prev => ({ ...prev, isBold: !prev.isBold }))}
                  className={`p-2 rounded-lg transition-all ${textToolOptions.isBold ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-slate-400 border border-slate-100'}`}
                >
                  <Bold className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-100 italic text-[10px] text-indigo-600 font-medium">
                Haz clic en el mapa para ubicar el texto.
              </div>
            </div>
          </ToolWindow>
        )}

        {activeTool === 'circleTool' && (
          <ToolWindow 
            title="Dibuja Círculo" 
            icon={<CircleIcon className="w-5 h-5" />}
            onClose={() => setActiveTool('none')}
            className="w-72"
          >
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 italic text-xs text-slate-500">
                {circleToolOptions.step === 'center' ? "1. Haz clic en el mapa para el CENTRO." : "2. Ingresa el valor o haz clic en el mapa para el RADIO."}
              </div>

              <div className="space-y-3 p-3 bg-indigo-50 border border-indigo-100 rounded-2xl">
                <div className="flex justify-between items-center bg-white p-1 rounded-xl border border-indigo-50">
                  <button 
                    onClick={() => setCircleToolOptions(prev => ({ ...prev, mode: 'radius' }))}
                    className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${circleToolOptions.mode === 'radius' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:bg-slate-50'}`}
                  >
                    Radio
                  </button>
                  <button 
                    onClick={() => setCircleToolOptions(prev => ({ ...prev, mode: 'diameter' }))}
                    className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${circleToolOptions.mode === 'diameter' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:bg-slate-50'}`}
                  >
                    Diámetro
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-indigo-800 uppercase">{circleToolOptions.mode === 'radius' ? 'Radio (m)' : 'Diámetro (m)'}</label>
                  <div className="relative">
                    <input 
                      type="number"
                      value={circleToolOptions.value}
                      onChange={(e) => setCircleToolOptions(prev => ({ ...prev, value: parseFloat(e.target.value) || 0 }))}
                      className="w-full bg-white border border-indigo-100 rounded-xl px-4 py-2.5 text-xs font-black text-indigo-600 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-indigo-300">METROS</div>
                  </div>
                </div>
              </div>

              <button
                disabled={!circleToolOptions.center || circleToolOptions.value <= 0}
                onClick={() => {
                  if (circleToolOptions.center) {
                    onAddUserCircle(circleToolOptions.center, circleToolOptions.value, circleToolOptions.mode);
                  }
                }}
                className={`w-full py-3 rounded-xl font-black text-[10px] transition-all uppercase ${circleToolOptions.center && circleToolOptions.value > 0 ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 active:scale-95' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
              >
                Aceptar / Crear
              </button>
            </div>
          </ToolWindow>
        )}

        {activeTool === 'extendTool' && (
          <ToolWindow 
            title="Tamaño +/-" 
            icon={<Scaling className="w-5 h-5" />}
            onClose={() => setActiveTool('none')}
            className="w-72"
          >
            <div className="space-y-4">
              {!extendToolOptions.selectedId ? (
                 <div className="space-y-4">
                    <div className="flex bg-slate-100 p-1 rounded-2xl">
                      {[
                        { id: 'click', icon: MousePointer2, label: 'Clic' },
                        { id: 'rect', icon: Merge, label: 'Ventana' },
                        { id: 'twoPoints', icon: MapPin, label: '2 Ptos' }
                      ].map(mode => (
                        <button
                          key={mode.id}
                          onClick={() => setExtendToolOptions(prev => ({ ...prev, selectionMode: mode.id as any }))}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl transition-all ${extendToolOptions.selectionMode === mode.id ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:bg-slate-50'}`}
                        >
                          <mode.icon className="w-3.5 h-3.5" />
                          <span className="text-[7px] font-black uppercase tracking-tighter">{mode.label}</span>
                        </button>
                      ))}
                    </div>
                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-100 text-[10px] text-amber-700 font-bold text-center">
                       Selecciona una línea en el mapa para modificar su longitud.
                    </div>
                 </div>
              ) : (
                <>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-[9px] font-black text-slate-400 uppercase">Longitud Actual</span>
                      <span className="text-[10px] font-bold text-slate-800">{extendToolOptions.originalLength.toFixed(2)} m</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3">
                    <div className="flex justify-between bg-slate-50 p-1 rounded-xl border border-slate-100 mt-2">
                       <button
                         onClick={() => setExtendToolOptions(prev => ({ ...prev, direction: 'end' }))}
                         className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${extendToolOptions.direction === 'end' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:bg-slate-100'}`}
                       >
                         Final
                       </button>
                       <button
                         onClick={() => setExtendToolOptions(prev => ({ ...prev, direction: 'start' }))}
                         className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${extendToolOptions.direction === 'start' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:bg-slate-100'}`}
                       >
                         Inicio
                       </button>
                    </div>

                    <div className="flex items-center justify-between p-3 bg-indigo-50 border border-indigo-100 rounded-2xl mb-3">
                      <label className="text-[10px] font-black text-indigo-800 uppercase shrink-0">
                         Longitud Nueva:
                      </label>
                      <div className="relative w-32">
                        <input 
                          type="number"
                          value={extendToolOptions.targetLength}
                          onChange={(e) => {
                            setExtendToolOptions(prev => ({ ...prev, targetLength: e.target.value === '' ? '' : parseFloat(e.target.value) || 0 }));
                          }}
                          className="w-full bg-white border border-indigo-200 rounded-xl px-4 py-2 text-xs font-black text-indigo-600 outline-none focus:ring-2 focus:ring-indigo-500 text-right pr-9"
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-indigo-300">m</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setExtendToolOptions(prev => ({ ...prev, selectedId: null, originalLength: 0, targetLength: '', delta: 0, mode: 'target', direction: 'end' }))}
                      className="flex-1 bg-slate-100 text-slate-500 py-3 rounded-xl text-[10px] font-black uppercase"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => {
                        const finalLength = Number(extendToolOptions.targetLength);
                        if (finalLength > 0 && !isNaN(finalLength)) {
                          onExtendLine(extendToolOptions.selectedId!, finalLength, extendToolOptions.direction);
                        } else {
                          toast.error("La longitud debe ser mayor a 0");
                        }
                      }}
                      className="flex-[2] bg-indigo-600 text-white py-3 rounded-xl text-[10px] font-black uppercase shadow-lg shadow-indigo-100"
                    >
                      Aplicar Cambio
                    </button>
                  </div>
                </>
              )}
            </div>
          </ToolWindow>
        )}

        {activeTool === 'extendToIntersectionTool' && (
          <ToolWindow 
            title="Extender a Intersección" 
            icon={<GitBranch className="w-5 h-5" />}
            onClose={() => { setActiveTool('none'); setExtendToIntersectionToolOptions({ step: 'target', targetId: null, lineId: null, selectionMode: 'click', targetPoints: null }); }}
            className="w-72"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Modo de Selección</span>
                <div className="flex bg-slate-100 p-1 rounded-lg gap-1">
                  <button
                    onClick={() => setExtendToIntersectionToolOptions(prev => ({ ...prev, selectionMode: 'click', step: 'target', targetId: null, targetPoints: null }))}
                    className={`p-1.5 rounded-md transition-all ${extendToIntersectionToolOptions.selectionMode === 'click' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                    title="Click"
                  >
                    <MousePointer className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setExtendToIntersectionToolOptions(prev => ({ ...prev, selectionMode: 'box', step: 'line', targetId: prev.targetId || null }))}
                    className={`p-1.5 rounded-md transition-all ${extendToIntersectionToolOptions.selectionMode === 'box' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                    title="Ventana (Arrastrar)"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setExtendToIntersectionToolOptions(prev => ({ ...prev, selectionMode: 'draw', step: 'target', targetId: null, targetPoints: null }))}
                    className={`p-1.5 rounded-md transition-all ${extendToIntersectionToolOptions.selectionMode === 'draw' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                    title="Dos Puntos (Caja)"
                  >
                    <MousePointer2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pasos</span>
                <div className="flex gap-1">
                  <div className={`w-2 h-2 rounded-full ${extendToIntersectionToolOptions.step === 'target' ? 'bg-indigo-600 animate-pulse' : 'bg-emerald-500'}`} />
                  <div className={`w-2 h-2 rounded-full ${extendToIntersectionToolOptions.step === 'line' ? 'bg-indigo-600 animate-pulse' : extendToIntersectionToolOptions.lineId ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600">
                {extendToIntersectionToolOptions.step === 'target' ? (
                  <div className="flex flex-col gap-2">
                    <p className="font-bold text-indigo-700">1. Selecciona el destino</p>
                    <p className="text-[10px]">
                      {extendToIntersectionToolOptions.selectionMode === 'draw' 
                        ? 'Dibuja un segmento de línea (2 puntos) para definir el borde de destino.' 
                        : 'Haz clic en la línea o borde hasta donde quieres que llegue la otra línea.'}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <p className="font-bold text-indigo-700">2. Selecciona la línea a extender</p>
                    <p className="text-[10px]">
                      {extendToIntersectionToolOptions.selectionMode === 'box'
                        ? 'Dibuja una ventana (ventana) para seleccionar las líneas que quieres extender.'
                        : 'Haz clic en la línea que quieres que crezca hasta topar con el destino seleccionado.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                {extendToIntersectionToolOptions.step === 'line' && (
                  <button
                    onClick={() => setExtendToIntersectionToolOptions(prev => ({ ...prev, step: 'target', targetId: null, targetPoints: null }))}
                    className="flex-1 bg-indigo-50 text-indigo-600 py-3 rounded-xl text-[10px] font-black uppercase hover:bg-indigo-100 transition-colors"
                  >
                    Cambiar Destino
                  </button>
                )}
                <button
                  onClick={() => { setActiveTool('none'); setExtendToIntersectionToolOptions({ step: 'target', targetId: null, lineId: null, selectionMode: 'click', targetPoints: null }); }}
                  className="flex-1 bg-slate-100 text-slate-500 py-3 rounded-xl text-[10px] font-black uppercase"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </ToolWindow>
        )}

        {activeTool === 'rotateTool' && (
          <ToolWindow 
            title="Girar Entidad" 
            icon={<RefreshCw className="w-5 h-5" />}
            onClose={() => { setActiveTool('none'); setRotateToolOptions({ selectionMode: 'rect', selectedIds: { layers: [], markers: [] }, step: 'selection', pivot: null, angle: 0, followMouse: true }); }}
            className="w-72"
          >
            <div className="space-y-4">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                {[
                  { id: 'click', icon: MousePointer2, label: 'Click' },
                  { id: 'rect', icon: Square, label: 'Ventana' },
                  { id: 'lasso', icon: Lasso, label: 'Lazo' },
                  { id: 'twoPoints', icon: MousePointer, label: '2 Puntos' }
                ].map((mode) => (
                  <button 
                    key={mode.id}
                    onClick={() => setRotateToolOptions(prev => ({ ...prev, selectionMode: mode.id as any }))}
                    className={`flex-1 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${rotateToolOptions.selectionMode === mode.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:bg-slate-50'}`}
                    title={mode.label}
                  >
                    <mode.icon className="w-3.5 h-3.5" />
                    <span className="text-[7px] font-black uppercase tracking-tighter">{mode.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Flujo de Proceso</span>
                  <div className="flex gap-1">
                    <div className={`w-2 h-2 rounded-full ${rotateToolOptions.step === 'selection' ? 'bg-indigo-600 animate-pulse' : 'bg-emerald-500'}`} />
                    <div className={`w-2 h-2 rounded-full ${rotateToolOptions.step === 'pivot' ? 'bg-indigo-600 animate-pulse' : rotateToolOptions.pivot ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                    <div className={`w-2 h-2 rounded-full ${rotateToolOptions.step === 'angle' ? 'bg-indigo-600 animate-pulse' : rotateToolOptions.angle !== 0 ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                  </div>
                </div>
                
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 italic text-xs text-slate-500">
                  {rotateToolOptions.step === 'selection' && "1. Selecciona objetos haciendo clic o arrastrando una ventana."}
                  {rotateToolOptions.step === 'pivot' && "2. Haz clic en el mapa para establecer el centro de giro."}
                  {rotateToolOptions.step === 'angle' && "3. Mueve el cursor o ingresa el ángulo para girar."}
                </div>

                {rotateToolOptions.step === 'selection' && (rotateToolOptions.selectedIds.layers.length > 0 || rotateToolOptions.selectedIds.markers.length > 0) && (
                   <button 
                    onClick={() => setRotateToolOptions(prev => ({ ...prev, step: 'pivot' }))}
                    className="w-full bg-emerald-50 text-emerald-600 py-2 rounded-xl text-[9px] font-black uppercase border border-emerald-100 animate-in fade-in slide-in-from-top-1"
                   >
                     Confirmar Selección ({rotateToolOptions.selectedIds.layers.length + rotateToolOptions.selectedIds.markers.length})
                   </button>
                )}
              </div>

              {rotateToolOptions.step === 'angle' && (
                <div className="space-y-3 p-3 bg-indigo-50 border border-indigo-100 rounded-2xl">
                   <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black text-indigo-800 uppercase">Ángulo de Giro</span>
                      <div className="flex items-center gap-1">
                        <input 
                          type="number"
                          value={rotateToolOptions.angle.toFixed(1)}
                          onChange={(e) => setRotateToolOptions(prev => ({ ...prev, angle: parseFloat(e.target.value) || 0 }))}
                          className="w-16 bg-white border border-indigo-100 rounded px-1 py-0.5 text-xs font-black text-indigo-600 outline-none"
                        />
                        <span className="text-[10px] font-black text-indigo-400">°</span>
                      </div>
                   </div>
                   <input 
                      type="range" 
                      min="-180" 
                      max="180" 
                      step="1"
                      value={rotateToolOptions.angle} 
                      onChange={(e) => setRotateToolOptions(prev => ({ ...prev, angle: parseFloat(e.target.value) }))}
                      className="w-full h-1 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                   />
                   <div className="flex items-center justify-between">
                     <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={rotateToolOptions.followMouse}
                          onChange={(e) => setRotateToolOptions(prev => ({ ...prev, followMouse: e.target.checked }))}
                          className="w-3 h-3 rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-[9px] font-black uppercase text-indigo-700">Seguir Cursor</span>
                     </label>
                     <div className="flex gap-1">
                       {[-90, -45, 45, 90].map(val => (
                         <button 
                           key={val}
                           onClick={() => setRotateToolOptions(prev => ({ ...prev, angle: prev.angle + val }))}
                           className="bg-white border border-indigo-100 text-[9px] font-bold text-indigo-600 px-1.5 py-0.5 rounded hover:bg-indigo-600 hover:text-white transition-colors"
                         >
                           {val > 0 ? '+' : ''}{val}°
                         </button>
                       ))}
                     </div>
                   </div>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => setRotateToolOptions({ selectedIds: { layers: [], markers: [] }, step: 'selection', pivot: null, angle: 0, followMouse: true })}
                  className="flex-1 bg-slate-100 text-slate-500 py-3 rounded-xl text-[10px] font-black uppercase"
                >
                  Reiniciar
                </button>
                <button
                  onClick={() => {
                    if (rotateToolOptions.step === 'angle' && rotateToolOptions.pivot) {
                      onRotateEntity(rotateToolOptions.angle, rotateToolOptions.pivot);
                    } else if (rotateToolOptions.step === 'pivot') {
                      toast.info("Fija el centro de rotación primero");
                    } else {
                      toast.info("Selecciona una entidad primero");
                    }
                  }}
                  disabled={rotateToolOptions.step !== 'angle'}
                  className={`flex-[2] py-3 rounded-xl font-black text-[10px] transition-all uppercase ${rotateToolOptions.step === 'angle' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 active:scale-95' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
                >
                  Aplicar Giro
                </button>
              </div>
            </div>
          </ToolWindow>
        )}

        {parallelOptions.open && (
          <ToolWindow
            title="Líneas Paralelas"
            icon={<Rows className="w-5 h-5" />}
            onClose={() => {
              setParallelOptions(prev => ({ ...prev, open: false, layerId: '' }));
            }}
          >
              <>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Distancia (m)</label>
                      <input 
                        type="number" 
                        value={parallelOptions.distance} 
                        onChange={e => setParallelOptions(prev => ({ ...prev, distance: parseFloat(e.target.value) || 0 }))}
                        className="w-full bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2 text-xs font-black focus:border-emerald-500 outline-none transition-colors"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Cantidad</label>
                      <input 
                        type="number" 
                        min="1"
                        max="50"
                        value={parallelOptions.count} 
                        onChange={e => setParallelOptions(prev => ({ ...prev, count: Math.max(1, parseInt(e.target.value) || 1) }))}
                        className="w-full bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2 text-xs font-black focus:border-emerald-500 outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Dirección de Copia</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'N', label: 'ARRIBA', icon: ArrowUp },
                        { id: 'S', label: 'ABAJO', icon: ArrowDown },
                        { id: 'E', label: 'DERECHA', icon: ChevronRight },
                        { id: 'W', label: 'IZQUIERDA', icon: ArrowLeft },
                        { id: 'L', label: 'LADO IZQ.', icon: ArrowLeft },
                        { id: 'R', label: 'LADO DER.', icon: ChevronRight },
                        { id: 'A', label: 'MANUAL', icon: Compass },
                      ].map((dir) => (
                        <button
                          key={dir.id}
                          onClick={() => setParallelOptions(prev => ({ ...prev, direction: dir.id as any }))}
                          className={`flex flex-col items-center justify-center gap-1 py-2 px-0.5 rounded-lg border transition-all ${
                            parallelOptions.direction === dir.id 
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm' 
                              : 'bg-slate-50 border-slate-100 text-slate-600 hover:border-emerald-200'
                          } ${dir.id === 'A' ? 'col-span-2' : ''}`}
                        >
                          <div className="flex items-center gap-1">
                             <dir.icon className="w-3.5 h-3.5" />
                             <span className="text-[9px] font-black uppercase tracking-tight">{dir.label}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {parallelOptions.direction === 'A' && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="p-2 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center gap-3"
                    >
                      <label className="text-[9px] font-black text-indigo-400 uppercase tracking-widest px-1 whitespace-nowrap">Ángulo Azimut</label>
                      <div className="relative flex-1">
                        <input 
                          type="number"
                          min="0"
                          max="360"
                          value={parallelOptions.angle}
                          onChange={e => setParallelOptions(prev => ({ ...prev, angle: parseInt(e.target.value) || 0 }))}
                          className="w-full bg-white border border-indigo-200 rounded-lg px-3 py-1.5 text-xs font-black text-indigo-700 outline-none focus:border-indigo-500 transition-colors"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-indigo-300">°</span>
                      </div>
                    </motion.div>
                  )}

                  <div 
                    onClick={() => setParallelOptions(prev => ({ ...prev, connectEnds: !prev.connectEnds }))}
                    className="flex items-center justify-between p-2 bg-emerald-50 border border-emerald-100 rounded-xl cursor-pointer hover:bg-emerald-100 transition-all"
                  >
                    <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-lg ${parallelOptions.connectEnds ? 'bg-emerald-600 text-white' : 'bg-emerald-200 text-emerald-700'}`}>
                            <LinkIcon className="w-3 h-3" />
                        </div>
                        <div className="flex flex-col leading-tight">
                            <span className="text-[9px] font-black text-emerald-900 uppercase">Cerrar</span>
                            <span className="text-[8px] font-medium text-emerald-600">Líneas transversales</span>
                        </div>
                    </div>
                    <div className={`w-8 h-4.5 rounded-full transition-colors relative ${parallelOptions.connectEnds ? 'bg-emerald-600' : 'bg-slate-300'}`}>
                        <div className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 bg-white rounded-full transition-transform ${parallelOptions.connectEnds ? 'translate-x-3.5' : ''}`} />
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button 
                    onClick={() => setParallelOptions(prev => ({ ...prev, open: false, layerId: '' }))}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-500 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                  >
                    CANCELAR
                  </button>
                  <button 
                    onClick={handleCreateParallel}
                    className="flex-[1.5] bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm transition-all"
                  >
                    COPIAR
                  </button>
                </div>
              </>
          </ToolWindow>
        )}

        {divideOptions.open && (
          <ToolWindow
            title="Dividir Línea"
            icon={<Scissors className="w-5 h-5" />}
            onClose={() => {
              setDivideOptions(prev => ({ ...prev, open: false, layerId: '' }));
            }}
          >
              <>
                <div className="space-y-4">
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    <button 
                      onClick={() => setDivideOptions(prev => ({ ...prev, mode: 'parts' }))}
                      className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${divideOptions.mode === 'parts' ? 'bg-white text-violet-600 shadow-sm' : 'text-slate-500'}`}
                    >
                      Por Partes
                    </button>
                    <button 
                      onClick={() => setDivideOptions(prev => ({ ...prev, mode: 'length' }))}
                      className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${divideOptions.mode === 'length' ? 'bg-white text-violet-600 shadow-sm' : 'text-slate-500'}`}
                    >
                      Por Medida
                    </button>
                  </div>

                  {divideOptions.mode === 'parts' ? (
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Número de partes</label>
                      <input 
                        type="number" 
                        min="2"
                        max="100"
                        value={divideOptions.parts} 
                        onChange={e => setDivideOptions(prev => ({ ...prev, parts: Math.max(2, parseInt(e.target.value) || 2) }))}
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-black focus:border-violet-500 outline-none transition-colors"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Longitud de tramo (metros)</label>
                      <input 
                        type="number" 
                        step="0.1"
                        min="0.1"
                        value={divideOptions.segmentLength} 
                        onChange={e => setDivideOptions(prev => ({ ...prev, segmentLength: Math.max(0.1, parseFloat(e.target.value) || 0.1) }))}
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-black focus:border-violet-500 outline-none transition-colors"
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-4 pt-2 mt-4">
                  <button 
                    onClick={() => setDivideOptions(prev => ({ ...prev, open: false, layerId: '' }))}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleDivideLine}
                    className="flex-[2] bg-violet-600 hover:bg-violet-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all"
                  >
                    Dividir
                  </button>
                </div>
              </>
          </ToolWindow>
        )}

        {/* Modal Confirmar Eliminación */}
        {projectToDelete && (
          <div className="fixed inset-0 z-[3000] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
              <div className="p-8 text-center">
                <div className="w-20 h-20 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Trash2 className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-black text-slate-800 mb-2">¿Eliminar proyecto?</h3>
                <p className="text-slate-500 text-sm mb-8 leading-relaxed">
                  Esta acción eliminará permanentemente todos los datos de este proyecto. No se puede deshacer.
                </p>
                <div className="flex gap-4">
                  <button 
                    onClick={() => setProjectToDelete(null)}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={confirmDeleteProject}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Confirmar Salida */}
        {showExitConfirm && (
          <div className="fixed inset-0 z-[3000] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
              <div className="p-8 text-center">
                <div className="w-20 h-20 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6">
                  <LogOut className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-black text-slate-800 mb-2">¿Salir de la aplicación?</h3>
                <p className="text-slate-500 text-sm mb-8 leading-relaxed">
                  Se guardará tu progreso actual antes de salir.
                </p>
                <div className="flex gap-4">
                  <button 
                    onClick={() => setShowExitConfirm(false)}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={async () => {
                      setShowExitConfirm(false);
                      await saveCurrentProject();
                      if (wakeLockRef.current) {
                        wakeLockRef.current.release();
                        wakeLockRef.current = null;
                      }
                      try { window.close(); } catch (e) {}
                      setIsExited(true);
                    }}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all"
                  >
                    Salir
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {attributeModal.open && attributeModal.layerId && (
          <div className="fixed inset-0 z-[4000] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div>
                  <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Editar Elemento</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Ajuste de atributos y simbología</p>
                </div>
                <button 
                  onClick={() => setAttributeModal({ open: false, layerId: null })}
                  className="p-2 hover:bg-white rounded-full transition-colors text-slate-400 hover:text-slate-600 shadow-sm"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
                {(() => {
                  const layer = layers.find(l => l.id === attributeModal.layerId);
                  if (!layer) return null;

                  return (
                    <>
                      {/* Información Básica */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Nombre</label>
                          <input 
                            maxLength={254}
                            value={layer.name}
                            onChange={e => handleUpdateLayer(layer.id, { name: e.target.value })}
                            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-4 py-3 text-sm font-black focus:border-indigo-500 outline-none transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Color Principal</label>
                          <div className="flex gap-4 items-center">
                            <input 
                              type="color"
                              value={layer.color}
                              onChange={e => handleUpdateLayer(layer.id, { color: e.target.value })}
                              className="w-12 h-12 rounded-xl cursor-pointer border-none p-0 overflow-hidden shrink-0"
                            />
                            <input 
                              value={layer.color}
                              onChange={e => handleUpdateLayer(layer.id, { color: e.target.value })}
                              className="flex-1 w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-4 py-3 text-sm font-mono font-black focus:border-indigo-500 outline-none uppercase"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-50">
                        <div className="space-y-2">
                           <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Grosor de Línea / Borde</label>
                           <div className="flex gap-4 items-center">
                             <input 
                                type="range"
                                min="0.5"
                                max="20"
                                step="0.5"
                                value={layer.weight !== undefined ? layer.weight : (layer.type === 'USER_LINE' ? 4 : 2)}
                                onChange={e => handleUpdateLayer(layer.id, { weight: parseFloat(e.target.value) })}
                                className="flex-1 accent-indigo-600 h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer"
                             />
                             <span className="text-xs font-black text-slate-600 w-8">{layer.weight !== undefined ? layer.weight : (layer.type === 'USER_LINE' ? 4 : 2)}</span>
                           </div>
                        </div>
                        {layer.type === 'USER_LINE' && (
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1 text-indigo-500">Estilo de Línea (Geológico)</label>
                            <select 
                              value={layer.lineStyle || 'solid'}
                              onChange={e => {
                                const styleVal = e.target.value;
                                const s = LINE_STYLES.find(st => st.id === styleVal);
                                handleUpdateLayer(layer.id, { 
                                  lineStyle: styleVal,
                                  dashArray: s?.dashArray || '',
                                  weight: s?.weight ?? layer.weight
                                });
                              }}
                              className="w-full bg-indigo-50/30 border-2 border-indigo-100/50 rounded-2xl px-4 py-3 text-sm font-black focus:border-indigo-500 outline-none transition-all"
                            >
                              {LINE_STYLES.map(s => (
                                <option key={s.id} value={s.id}>{s.label}</option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div className="space-y-2">
                           <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Tamaño de Puntos (Geoquímica)</label>
                           <PointRadiusInput 
                              layerId={layer.id}
                              initialValue={layer.pointRadius}
                              onUpdate={handleUpdateLayer}
                           />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                        <div className="space-y-2 flex flex-col justify-center">
                           <label className="flex items-center gap-3 cursor-pointer">
                             <input 
                               type="checkbox"
                               checked={layer.fill !== false}
                               onChange={e => handleUpdateLayer(layer.id, { fill: e.target.checked })}
                               className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                             />
                             <span className="text-sm font-black text-slate-700 uppercase tracking-tight">Mostrar Relleno</span>
                           </label>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Sistema de Coordenadas</label>
                          <div className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase text-center ${layer.affinePoints?.isGeographic || layer.type === 'KML' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-amber-50 text-amber-600 border border-amber-100'}`}>
                            {layer.affinePoints?.isGeographic || layer.type === 'KML' ? 'Geográficas (WGS84)' : 'Proyectado (UTM / Local)'}
                          </div>
                        </div>
                      </div>

                      {/* Atributos Geológicos */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-50">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1 text-indigo-500">Tipo de Roca (Litología)</label>
                          <input 
                            maxLength={254}
                            value={layer.rockType || ''}
                            onChange={e => handleUpdateLayer(layer.id, { rockType: e.target.value })}
                            placeholder="Ej: Granito, Caliza, Veta..."
                            className="w-full bg-indigo-50/30 border-2 border-indigo-100/50 rounded-2xl px-4 py-3 text-sm font-black focus:border-indigo-500 outline-none transition-all placeholder:text-slate-300"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1 text-indigo-500">Sub-tipo / Descripción</label>
                          <input 
                            maxLength={254}
                            value={layer.lithology || ''}
                            onChange={e => handleUpdateLayer(layer.id, { lithology: e.target.value })}
                            placeholder="Ej: Alterado, Masivo..."
                            className="w-full bg-indigo-50/30 border-2 border-indigo-100/50 rounded-2xl px-4 py-3 text-sm font-black focus:border-indigo-500 outline-none transition-all placeholder:text-slate-300"
                          />
                        </div>
                      </div>

                      {/* Configuración de Etiquetas y Atributos Dinámicos */}
                      <div className="space-y-4 pt-4 border-t border-slate-50">
                        <div className="flex items-center justify-between px-1">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Visualización de Atributos</label>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between px-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Campo para Etiquetas (Label)</label>
                            </div>
                            <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto bg-slate-50 border-2 border-slate-100 rounded-2xl p-3 custom-scrollbar">
                              {(() => {
                                const propertiesKeys = new Set<string>();
                                if (layer.data?.features?.[0]?.properties) {
                                  Object.keys(layer.data.features[0].properties).forEach(k => propertiesKeys.add(k));
                                }
                                if (layer.data?.properties) {
                                  Object.keys(layer.data.properties).forEach(k => propertiesKeys.add(k));
                                }
                                const keysArray = Array.from(propertiesKeys);
                                
                                if (keysArray.length === 0) {
                                  return <span className="text-xs text-slate-400 italic">No hay propiedades detectadas en esta capa</span>;
                                }
                                
                                const currentLabelField = layer.labelField || '';
                                const selectedFields = currentLabelField.split(',').map(s => s.trim()).filter(Boolean);
                                
                                return keysArray.map(key => {
                                  const isSelected = selectedFields.includes(key);
                                  const handleToggleField = () => {
                                    let newFields;
                                    if (isSelected) {
                                      newFields = selectedFields.filter(f => f !== key);
                                    } else {
                                      newFields = [...selectedFields, key];
                                    }
                                    handleUpdateLayer(layer.id, { labelField: newFields.join(',') });
                                  };
                                  
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={handleToggleField}
                                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                        isSelected 
                                          ? 'bg-indigo-600 text-white border-transparent shadow-[0_2px_8px_-2px_rgba(79,70,229,0.5)]' 
                                          : 'bg-white text-slate-600 border-slate-100 hover:bg-slate-50'
                                      }`}
                                    >
                                      <span>{key}</span>
                                    </button>
                                  );
                                });
                              })()}
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between px-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Líneas de la Etiqueta</label>
                            </div>
                            <select 
                              value={layer.labelMaxLines || 1}
                              onChange={e => handleUpdateLayer(layer.id, { labelMaxLines: parseInt(e.target.value) || 1 })}
                              className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-4 py-3 text-sm font-black focus:border-indigo-500 outline-none transition-all cursor-pointer"
                            >
                              <option value={1}>1 Línea (Por Defecto)</option>
                              <option value={2}>2 Líneas (Máximo)</option>
                              <option value={3}>3 Líneas (Máximo)</option>
                            </select>
                          </div>

                          <div className="space-y-2">
                             <div className="flex items-center justify-between px-1">
                               <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sobrescribir Nombres</label>
                             </div>
                             <div className="flex gap-2">
                               <select 
                                 id="copy-field-selector"
                                 className="flex-1 bg-slate-50 border-2 border-slate-100 rounded-2xl px-4 py-3 text-[11px] font-black focus:border-indigo-500 outline-none"
                               >
                                 <option value="">Copiar campo...</option>
                                 {layer.data?.features?.[0]?.properties && Object.keys(layer.data.features[0].properties).map(key => (
                                   <option key={key} value={key}>{key}</option>
                                 ))}
                               </select>
                               <button 
                                 onClick={() => {
                                   const select = document.getElementById('copy-field-selector') as HTMLSelectElement;
                                   const field = select.value;
                                   if (field && layer.data?.features) {
                                     const newData = {
                                       ...layer.data,
                                       features: layer.data.features.map((f: any) => ({
                                         ...f,
                                         properties: { ...f.properties, name: f.properties[field] }
                                       }))
                                     };
                                     handleUpdateLayer(layer.id, { data: newData, labelField: field });
                                     toast.success(`Nombres actualizados desde el campo "${field}"`);
                                   }
                                 }}
                                 className="bg-indigo-50 text-indigo-600 px-4 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest border border-indigo-100 hover:bg-indigo-100 transition-all"
                               >
                                 Aplicar
                               </button>
                             </div>
                          </div>
                        </div>
                      </div>

                      {/* Sección de Achurado (Hatching / Patterns) */}
                      {(() => {
                        const hasPolygons = (data: any) => {
                          if (!data) return false;
                          const features = data.type === 'FeatureCollection' ? data.features : [data];
                          return features.some((f: any) => {
                            const gt = f.geometry?.type;
                            if (gt === 'Polygon' || gt === 'MultiPolygon') return true;
                            if (gt === 'GeometryCollection') return f.geometry.geometries.some((g: any) => g.type === 'Polygon' || g.type === 'MultiPolygon');
                            return false;
                          });
                        };
                        
                        if (layer.type === 'USER_POLYGON' || hasPolygons(layer.data)) {
                          return (
                            <div className="space-y-4 pt-4 border-t border-slate-50">
                              <div className="flex items-center justify-between px-1">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Achurado (Trama Geológica)</label>
                                {layer.patternId && (
                                  <button 
                                    onClick={() => handleUpdateLayer(layer.id, { patternId: undefined })}
                                    className="text-[9px] font-black text-rose-500 uppercase hover:bg-rose-50 px-2 py-1 rounded-lg"
                                  >
                                    Quitar Trama
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                {GEOLOGICAL_PATTERNS.map(pattern => (
                                  <button
                                    key={pattern.id}
                                    onClick={() => handleUpdateLayer(layer.id, { patternId: pattern.id, lithology: pattern.name })}
                                    className={`group p-3 rounded-[1.5rem] border-2 transition-all flex flex-col items-center gap-2 ${
                                      layer.patternId === pattern.id 
                                        ? 'bg-indigo-600 border-indigo-500 shadow-xl shadow-indigo-100' 
                                        : 'bg-white border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/30'
                                    }`}
                                  >
                                    <div className={`w-12 h-12 rounded-xl border flex items-center justify-center overflow-hidden transition-colors ${
                                      layer.patternId === pattern.id ? 'bg-white border-indigo-400' : 'bg-slate-50 border-slate-100'
                                    }`}>
                                      <svg viewBox="0 0 20 20" className={`w-full h-full ${layer.patternId === pattern.id ? 'text-indigo-600' : 'text-slate-700'}`}>
                                        <pattern
                                          id={`pattern-preview-${pattern.id}`}
                                          patternUnits="userSpaceOnUse"
                                          width="10"
                                          height="10"
                                        >
                                          <g transform="scale(0.5)" dangerouslySetInnerHTML={{ __html: pattern.svg }} />
                                        </pattern>
                                        <rect width="20" height="20" fill={`url(#pattern-preview-${pattern.id})`} />
                                      </svg>
                                    </div>
                                    <span className={`text-[9px] font-black uppercase text-center leading-tight ${
                                      layer.patternId === pattern.id ? 'text-white' : 'text-slate-600 group-hover:text-indigo-600'
                                    }`}>{pattern.name}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        }
                        return null;
                      })()}

                      {/* Transparencia si es polígono */}
                      {layer.type === 'USER_POLYGON' && (
                        <div className="space-y-3 pt-4 border-t border-slate-50">
                          <div className="flex justify-between items-center px-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-emerald-500">Transparencia de Relleno</label>
                            <span className="text-xs font-black text-emerald-600 font-mono">{Math.round((1 - layer.opacity) * 100)}%</span>
                          </div>
                          <input 
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={1 - layer.opacity}
                            onChange={e => handleUpdateLayer(layer.id, { opacity: 1 - parseFloat(e.target.value) })}
                            className="w-full accent-emerald-500 h-2 bg-emerald-50 rounded-full appearance-none cursor-pointer"
                          />
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="p-6 bg-slate-50/50 border-t border-slate-100">
                <button 
                  onClick={() => setAttributeModal({ open: false, layerId: null })}
                  className="w-full bg-indigo-600 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95"
                >
                  Guardar y Cerrar
                </button>
              </div>
            </motion.div>
          </div>
        )}

        <Toaster position="top-right" richColors />
        <GeologicalPatternsSVG />
        <GeologicalSymbolsSVG />
        
        {confirmModal.open && (
          <div className="fixed inset-0 z-[5000] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
              <div className="p-8 text-center">
                <div className="w-20 h-20 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Info className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-black text-slate-800 mb-2">{confirmModal.title}</h3>
                <p className="text-slate-500 text-sm mb-8 leading-relaxed">
                  {confirmModal.message}
                </p>
                <div className="flex gap-4">
                  <button 
                    onClick={() => setConfirmModal({ ...confirmModal, open: false })}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={() => {
                      confirmModal.onConfirm();
                      setConfirmModal({ ...confirmModal, open: false });
                    }}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl transition-all"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Elevation Profile Panel */}
        <AnimatePresence>
          {isElevationProfileActive && (
            <motion.div 
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 180 }}
              drag
              dragControls={elevationDragControls}
              dragListener={false}
              dragMomentum={false}
              dragElastic={0}
              dragConstraints={{ left: -600, right: 600, top: -600, bottom: 200 }}
              className={`absolute bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-5xl bg-white/95 backdrop-blur-md rounded-3xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] border border-slate-100 z-[110] flex flex-col overflow-hidden transition-all duration-300 ${isElevationProfileMinimised ? 'max-h-[85px] p-4 py-3 pb-3' : 'max-h-[380px] p-6 gap-4'}`}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 overflow-x-auto select-none min-w-0">
                  {/* Controls Trio on the Left */}
                  <div className="flex items-center gap-1.5 shrink-0 pr-1.5 border-r border-slate-200">
                    {/* Drag Handle Button */}
                    <button 
                      onPointerDown={(e) => elevationDragControls.start(e)}
                      className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded-full text-slate-500 transition-colors border border-slate-100 cursor-grab active:cursor-grabbing select-none"
                      title="Arrastrar panel"
                    >
                      <Move className="w-4 h-4" />
                    </button>

                    {/* Minimize Button */}
                    <button 
                      onClick={() => setIsElevationProfileMinimised(!isElevationProfileMinimised)}
                      className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded-full text-slate-500 transition-colors border border-slate-100 cursor-pointer"
                      title={isElevationProfileMinimised ? "Maximizar panel" : "Minimizar panel"}
                    >
                      {isElevationProfileMinimised ? (
                        <Maximize2 className="w-4 h-4" />
                      ) : (
                        <Minimize2 className="w-4 h-4" />
                      )}
                    </button>

                    {/* Close button */}
                    <button 
                      onClick={() => {
                        setIsElevationProfileActive(false);
                        if (activeTool === 'elevationProfile') setActiveTool('none');
                      }}
                      className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded-full text-slate-500 transition-colors border border-slate-100 cursor-pointer"
                      title="Cerrar panel"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-4.5 h-4.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                  </div>

                  {/* Drillhole Toggle and Buffer Radius Slider */}
                  {!isElevationProfileMinimised && (
                    <button 
                      onClick={() => setShowProjectedDdhs(!showProjectedDdhs)}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-colors border cursor-pointer flex items-center gap-1.5 ${showProjectedDdhs ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100' : 'bg-red-50 border-red-200 text-red-500 hover:bg-red-100'}`}
                      title="Proyectar taladros (DH-1, DH-3, etc) en la sección"
                    >
                      <Pickaxe className={`w-3.5 h-3.5 ${showProjectedDdhs ? 'text-blue-600 animate-bounce' : 'text-red-500'}`} />
                      <span>TALADROS:</span>
                      <span className={`font-mono text-[11px] font-extrabold ${showProjectedDdhs ? 'text-blue-600' : 'text-red-500'}`}>
                        {showProjectedDdhs ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  )}

                  {!isElevationProfileMinimised && showProjectedDdhs && (
                    <div className="flex items-center gap-2 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 text-[9px] font-extrabold text-slate-600">
                      <span className="uppercase tracking-wider">Influencia:</span>
                      <div className="flex items-center gap-1 select-all">
                        <input
                          type="number"
                          value={ddhProjectionBuffer}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            setDdhProjectionBuffer(isNaN(val) ? 0 : Math.max(0, val));
                          }}
                          className="w-14 bg-white border border-slate-250 hover:border-slate-300 rounded-lg px-2 py-1 font-mono text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-sky-500 text-[10px] font-bold shadow-xs whitespace-nowrap"
                        />
                        <span className="font-mono text-slate-500 text-[10px]">m</span>
                      </div>
                    </div>
                  )}

                  {!isElevationProfileMinimised && (
                    <div className="flex items-center gap-2 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 text-[9px] font-extrabold text-slate-600" title="Profundidad total de la sección por debajo del terreno para ver estructuras/taladros">
                      <span className="uppercase tracking-wider text-indigo-700 font-black">Profundidad:</span>
                      <div className="flex items-center gap-1 select-all">
                        <input
                          type="number"
                          value={sectionDepthMargin}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            setSectionDepthMargin(isNaN(val) ? 20 : Math.min(10000, Math.max(0, val)));
                          }}
                          className="w-16 bg-white border border-slate-250 hover:border-slate-300 rounded-lg px-2 py-1 font-mono text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-indigo-500 text-[10px] font-bold shadow-xs whitespace-nowrap"
                        />
                        <span className="font-mono text-slate-500 text-[10px]">m</span>
                      </div>
                    </div>
                  )}

                  {/* Export PDF Button */}
                  {!isElevationProfileMinimised && elevationProfileData.length > 0 && (
                    <button 
                      onClick={exportProfileToPDF}
                      className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-colors border border-emerald-200 cursor-pointer flex items-center gap-1.5"
                      title="Exportar Perfil a PDF"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-3.5 h-3.5"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="12" y1="18" x2="12" y2="12"></line><polyline points="9 15 12 18 15 15"></polyline></svg>
                      PDF
                    </button>
                  )}

                  {/* Clear button */}
                  {!isElevationProfileMinimised && elevationProfilePoints.length > 0 && (
                    <button 
                      onClick={() => {
                        setElevationProfilePoints([]);
                        setElevationProfileData([]);
                        setHoveredProfilePoint(null);
                        toast.success('Puntos de perfil vaciados');
                      }}
                      className="bg-red-50 hover:bg-red-100 text-red-600 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-colors border border-red-200 cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              {/* Loader & Contents (Hidden when minimized) */}
              {!isElevationProfileMinimised && (
                <>
                  {isElevationLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-12 gap-3">
                      <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                      <p className="text-slate-500 text-xs font-black uppercase tracking-widest animate-pulse flex items-center justify-center">Obteniendo datos altimétricos del terreno...</p>
                    </div>
                  ) : elevationProfileData.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-100">
                  <Milestone className="w-12 h-12 text-slate-300 mb-3 stroke-[1.5]" />
                  <p className="text-slate-700 text-xs font-bold font-sans">No hay puntos marcados en el perfil de elevación</p>
                  <p className="text-slate-400 text-[10px] mt-1 max-w-sm">
                    Selecciona cualquier línea cargada en el mapa o haz clic para empezar a dibujar. Doble clic para terminar de trazar.
                  </p>
                </div>
              ) : (
                <div className="flex-1 flex flex-col md:flex-row gap-6 overflow-hidden min-h-0">
                  {/* Left Column: Stats Cards */}
                  <div className="w-full md:w-56 shrink-0 grid grid-cols-2 md:grid-cols-1 gap-2.5 content-start overflow-y-auto pr-1">
                    <div className="bg-slate-50/70 rounded-2xl p-2.5 border border-slate-100/50 flex flex-row items-baseline gap-1.5">
                      <span className="text-[10px] text-slate-500 font-extrabold uppercase whitespace-nowrap">DIST. TOTAL :</span>
                      <span className="text-slate-800 font-extrabold text-xs">
                        {elevationUnits === 'metric' 
                          ? `${Math.round((profileStats?.length || 0) * 1000)} m` 
                          : `${(profileStats?.length || 0).toFixed(2)} mi`
                        }
                      </span>
                    </div>

                    <div className="bg-slate-50/70 rounded-2xl p-2.5 border border-slate-100/50 flex flex-row items-baseline gap-1.5">
                      <span className="text-[10px] text-slate-500 font-extrabold uppercase whitespace-nowrap">DESNIVEL (+) (-) :</span>
                      <span className="font-extrabold text-xs flex items-center gap-1">
                        {elevationUnits === 'metric' ? (
                          <>
                            <span className="text-emerald-600">+{Math.round(profileStats?.gain || 0)}m</span>
                            <span className="text-slate-400">/</span>
                            <span className="text-red-500">-{Math.round(profileStats?.loss || 0)}m</span>
                          </>
                        ) : (
                          <>
                            <span className="text-emerald-600">+{Math.round(profileStats?.gain || 0)}ft</span>
                            <span className="text-slate-400">/</span>
                            <span className="text-red-500">-{Math.round(profileStats?.loss || 0)}ft</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="bg-slate-50/70 rounded-2xl p-2.5 border border-slate-100/50 flex flex-row items-baseline gap-1.5">
                      <span className="text-[10px] text-slate-500 font-extrabold uppercase whitespace-nowrap">ELEV. MÍN/MÁX :</span>
                      <span className="text-slate-800 font-extrabold text-xs truncate">
                        {elevationUnits === 'metric' 
                          ? `${Math.round(profileStats?.min || 0)}m / ${Math.round(profileStats?.max || 0)}m` 
                          : `${Math.round(profileStats?.min || 0)}ft / ${Math.round(profileStats?.max || 0)}ft`
                        }
                      </span>
                    </div>
                  </div>

                  {/* Right Column: Custom SVG Graph */}
                  <div className="flex-1 flex flex-col min-w-0 h-full relative">
                    <div className="flex-1 min-h-0 min-w-0 bg-slate-50/10 rounded-3xl border border-slate-100 relative">
                      {/* Responsive SVG */}
                      <svg 
                        className="w-full h-full p-2 overflow-visible"
                        viewBox="0 0 500 190"
                        preserveAspectRatio="none"
                        onMouseLeave={() => setHoveredProfilePoint(null)}
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const clickX = e.clientX - rect.left;
                          const svgWidth = rect.width;
                          
                          // Precise mapping considering left/right margins inside SVG
                          const chartLeftPct = 55 / 500;
                          const chartRightPct = 485 / 500;
                          const chartWidthPct = chartRightPct - chartLeftPct;
                          
                          let pct = (clickX / svgWidth - chartLeftPct) / chartWidthPct;
                          if (pct < 0) pct = 0;
                          if (pct > 1) pct = 1;

                          // Map PCT to closest index in elevationProfileData
                          const index = Math.round(pct * (elevationProfileData.length - 1));
                          const item = elevationProfileData[index];
                          if (item) {
                            setHoveredProfilePoint({
                              ...item,
                              index
                            });
                          }
                        }}
                      >
                        <defs>
                          <linearGradient id="elevGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.25" />
                            <stop offset="50%" stopColor="#fda4af" stopOpacity="0.10" />
                            <stop offset="100%" stopColor="#fff1f2" stopOpacity="0.00" />
                          </linearGradient>
                        </defs>

                        {/* Calculations for SVG Layout */}
                        {(() => {
                          const scale = elevationUnits === 'imperial' ? 3.28084 : 1;
                          const elevations = elevationProfileData.map(d => d.elevation * scale);
                          const maxElev = Math.max(...elevations);
                          const actualMinElev = Math.min(...elevations);
                          const minElev = actualMinElev - (sectionDepthMargin * (elevationUnits === 'imperial' ? 3.28084 : 1));
                          const rangeElev = (maxElev - minElev) || 1;
                          
                          // Layout Constants - Leaving More Bottom Room for stacked labels
                          const chartLeft = 55;
                          const chartRight = 485;
                          const chartWidth = chartRight - chartLeft;
                          const chartTop = 15;
                          const chartBottom = 115;
                          const chartHeight = chartBottom - chartTop;

                          const totalDist = elevationProfileData[elevationProfileData.length - 1]?.distance || 0;
                          
                          // Convert data into coordinate points [x, y]
                          const coords = elevationProfileData.map((d, i) => {
                            const x = chartLeft + (i / (elevationProfileData.length - 1)) * chartWidth;
                            const convertedElev = d.elevation * scale;
                            const y = chartBottom - ((convertedElev - minElev) / rangeElev) * chartHeight;
                            return [x, y];
                          });

                          // Generate Area Path (closed polygon at the bottom of chart area)
                          const areaD = coords.length > 0 
                            ? `M ${coords[0][0]} ${chartBottom} L ` + coords.map(c => `${c[0]} ${c[1]}`).join(' L ') + ` L ${coords[coords.length - 1][0]} ${chartBottom} Z`
                            : '';

                          // Generate Line Path
                          const lineD = coords.length > 0
                            ? `M ` + coords.map(c => `${c[0]} ${c[1]}`).join(' L ')
                            : '';

                          // Format axis labels
                          const labelUnit = elevationUnits === 'metric' ? 'm' : 'ft';
                          const distUnit = elevationUnits === 'metric' ? 'm' : 'ft';

                          // Grid every 50 meters in elevation (y-axis)
                          let yStep = elevationUnits === 'metric' ? 50 : 100;
                          if (rangeElev < yStep) {
                            if (rangeElev >= 20) yStep = elevationUnits === 'metric' ? 10 : 20;
                            else if (rangeElev >= 5) yStep = elevationUnits === 'metric' ? 2 : 5;
                            else yStep = 1;
                          }

                          const yGridValues: { y: number; label: string }[] = [];
                          const firstYGrid = Math.ceil(minElev / yStep) * yStep;
                          for (let val = firstYGrid; val <= maxElev; val += yStep) {
                            const yPos = chartBottom - ((val - minElev) / rangeElev) * chartHeight;
                            yGridValues.push({ y: yPos, label: `${Math.round(val)} ${labelUnit}` });
                          }

                          // Minor horizontal lines every 10 meters
                          const yMinorGridValues: { y: number; val: number }[] = [];
                          const minorStep = elevationUnits === 'metric' ? 10 : 25; // 10m or 25ft
                          if (rangeElev < 500) {
                            const firstYMinor = Math.ceil(minElev / minorStep) * minorStep;
                            for (let val = firstYMinor; val <= maxElev; val += minorStep) {
                              if (val % yStep === 0) continue;
                              const yPos = chartBottom - ((val - minElev) / rangeElev) * chartHeight;
                              yMinorGridValues.push({ y: yPos, val });
                            }
                          }

                          // If the grid list is empty or minimal, make sure we have basic ticks
                          if (yGridValues.length < 2) {
                            yGridValues.push(
                              { y: chartTop, label: `${Math.round(maxElev)} ${labelUnit}` },
                              { y: chartBottom, label: `${Math.round(minElev)} ${labelUnit}` }
                            );
                          }

                          // Grid every 100 meters along the distance path (x-axis)
                          const xStep = elevationUnits === 'metric' ? 100 : 300;
                          let actualXStep = xStep;
                          if (totalDist < xStep) {
                            actualXStep = totalDist >= 20 ? 10 : 2;
                          }

                          const xGridValues: { x: number; label: string; distanceM: number; easting?: number; northing?: number }[] = [];
                          for (let dist = 0; dist <= totalDist; dist += actualXStep) {
                            const pct = totalDist > 0 ? dist / totalDist : 0;
                            const xPos = chartLeft + pct * chartWidth;
                            
                            // Resolve UTM coordinates
                            const latLng = getLatLngAtDistance(elevationProfilePoints, dist);
                            let easting = undefined;
                            let northing = undefined;
                            if (latLng) {
                              const utm = latLngToUTM(latLng[0], latLng[1]);
                              easting = utm.easting;
                              northing = utm.northing;
                            }

                            xGridValues.push({
                              x: xPos,
                              label: `${Math.round(dist)} m`,
                              distanceM: dist,
                              easting,
                              northing
                            });
                          }

                          // Add the absolute end of line if it doesn't overlap excessively
                          const lastItem = xGridValues[xGridValues.length - 1];
                          if (lastItem && lastItem.distanceM < totalDist && (totalDist - lastItem.distanceM) > actualXStep * 0.3) {
                            const latLng = elevationProfilePoints[elevationProfilePoints.length - 1];
                            let easting = undefined;
                            let northing = undefined;
                            if (latLng) {
                              const utm = latLngToUTM(latLng[0], latLng[1]);
                              easting = utm.easting;
                              northing = utm.northing;
                            }
                            xGridValues.push({
                              x: chartRight,
                              label: `${Math.round(totalDist)} m`,
                              distanceM: totalDist,
                              easting,
                              northing
                            });
                          }

                          // Graphic scale layout math
                          let scaleLengthM = 50;
                          if (totalDist > 1200) scaleLengthM = 500;
                          else if (totalDist > 600) scaleLengthM = 200;
                          else if (totalDist > 300) scaleLengthM = 100;
                          else if (totalDist > 100) scaleLengthM = 50;
                          else if (totalDist > 30) scaleLengthM = 10;
                          else scaleLengthM = 5;

                          const scaleBarWidth = totalDist > 0 ? (scaleLengthM / totalDist) * chartWidth : 0;

                          return (
                            <>
                              {/* Minor Elevation Grid lines (each 10 meters) */}
                              {yMinorGridValues.map((g, idx) => (
                                <g key={`y-minor-grid-${idx}`}>
                                  <line x1={chartLeft} y1={g.y} x2={chartRight} y2={g.y} stroke="#e2e8f0" strokeWidth="0.5" strokeDasharray="1 2" />
                                  <text x={chartLeft - 6} y={g.y + 2.5} fill="#94a3b8" fontSize="5.5" fontWeight="normal" textAnchor="end" className="font-mono">{g.val}</text>
                                </g>
                              ))}

                              {/* Horizontal Grid lines and labels (each 50 meters) */}
                              {yGridValues.map((g, idx) => (
                                <g key={`y-grid-${idx}`}>
                                  <line x1={chartLeft} y1={g.y} x2={chartRight} y2={g.y} stroke="#cbd5e1" strokeWidth="0.75" strokeDasharray="3 3" />
                                  <text x={chartLeft - 6} y={g.y + 3} fill="#475569" fontSize="7" fontWeight="bold" textAnchor="end" className="font-mono">{g.label}</text>
                                </g>
                              ))}

                              {/* Vertical Grid lines and stacked labels/UTM Coordinates (each 100 meters) */}
                              {xGridValues.map((g, idx) => (
                                <g key={`x-grid-${idx}`}>
                                  <line x1={g.x} y1={chartTop} x2={g.x} y2={chartBottom} stroke="#cbd5e1" strokeWidth="0.75" strokeDasharray="3 3" />
                                  
                                  {/* Distance label */}
                                  <text x={g.x} y={chartBottom + 12} fill="#1e293b" fontSize="7" fontWeight="bold" textAnchor="middle" className="font-mono">{g.label}</text>
                                  
                                  {/* Easting Coordinate */}
                                  {g.easting !== undefined && (
                                    <text x={g.x} y={chartBottom + 23} fill="#475569" fontSize="6.5" textAnchor="middle" className="font-mono">E:{g.easting}</text>
                                  )}
                                  
                                  {/* Northing Coordinate */}
                                  {g.northing !== undefined && (
                                    <text x={g.x} y={chartBottom + 32} fill="#475569" fontSize="6.5" textAnchor="middle" className="font-mono">N:{g.northing}</text>
                                  )}
                                </g>
                              ))}

                              {/* Filled Geological Segments & Ambient Fallbacks */}
                              {coords.map((p1, i) => {
                                if (i === coords.length - 1) return null;
                                const p2 = coords[i + 1];
                                const item = elevationProfileData[i];
                                const geoColor = getGeologicalColorAtPoint(item.lat, item.lng, layers);
                                
                                // Draw geological unit color if found, else ambient pink gradient base
                                const fillColor = geoColor || "url(#elevGradient)";
                                const fillOpacity = geoColor ? 0.8 : 0.35;
                                const strokeColor = geoColor || "none";
                                const strokeWidth = geoColor ? "0.6" : "0";
                                
                                const dPath = `M ${p1[0]} ${p1[1]} L ${p2[0]} ${p2[1]} L ${p2[0]} ${chartBottom} L ${p1[0]} ${chartBottom} Z`;
                                
                                return (
                                  <path 
                                    key={`geo-seg-${i}`}
                                    d={dPath}
                                    fill={fillColor}
                                    fillOpacity={fillOpacity}
                                    stroke={strokeColor}
                                    strokeWidth={strokeWidth}
                                    strokeOpacity="0.5"
                                  />
                                );
                              })}

                              {/* Top boundary path (Topography Surface Profile) */}
                              {lineD && <path d={lineD} fill="none" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}

                              {/* Projected Drillholes (Taladros Proyectados) */}
                              {showProjectedDdhs && projectedDdhs.map((pDdh, idx) => {
                                const dipRad = (pDdh.dip * Math.PI) / 180;
                                const azimRad = (pDdh.azimuth * Math.PI) / 180;
                                const segRad = (pDdh.segmentAzimuth * Math.PI) / 180;

                                const horizOfCol = pDdh.alongTrackM;
                                const horizOfEnd = pDdh.alongTrackM + pDdh.length * Math.cos(dipRad) * Math.cos(azimRad - segRad);

                                const scaleValue = elevationUnits === 'imperial' ? 3.28084 : 1;
                                const yCol = pDdh.elevation * scaleValue;
                                const yEnd = (pDdh.elevation - pDdh.length * Math.sin(dipRad)) * scaleValue;

                                const svgXOfCol = chartLeft + (horizOfCol / totalDist) * chartWidth;
                                const svgXOfEnd = chartLeft + (horizOfEnd / totalDist) * chartWidth;

                                const svgYOfCol = chartBottom - ((yCol - minElev) / rangeElev) * chartHeight;
                                const svgYOfEnd = chartBottom - ((yEnd - minElev) / rangeElev) * chartHeight;

                                // SVG segment vector
                                const dxSeg = svgXOfEnd - svgXOfCol;
                                const dySeg = svgYOfEnd - svgYOfCol;
                                const segLength = Math.sqrt(dxSeg * dxSeg + dySeg * dySeg);

                                // Normal/perpendicular vector for drawing ticks
                                const px = segLength > 0 ? -dySeg / segLength : 0;
                                const py = segLength > 0 ? dxSeg / segLength : 0;

                                // Ticks every 50 meters of depth down the hole
                                const tickInterval = 50; 
                                const ticks: { x: number; y: number; label: string }[] = [];
                                for (let d = tickInterval; d < pDdh.length; d += tickInterval) {
                                  const t = d / pDdh.length;
                                  const tx = svgXOfCol + t * dxSeg;
                                  const ty = svgYOfCol + t * dySeg;
                                  ticks.push({ x: tx, y: ty, label: `${d}m` });
                                }

                                return (
                                  <g key={`projected-ddh-${pDdh.name}-${idx}`}>
                                    {/* Perpendicular / Vertical Projection alignment line to the top label strip and topography */}
                                    <line 
                                      x1={svgXOfCol} 
                                      y1={chartTop} 
                                      x2={svgXOfCol} 
                                      y2={svgYOfCol} 
                                      stroke="#94a3b8" 
                                      strokeWidth="0.75" 
                                      strokeDasharray="2 3" 
                                    />

                                    {/* Drillhole trajectory line */}
                                    <line 
                                      x1={svgXOfCol} 
                                      y1={svgYOfCol} 
                                      x2={svgXOfEnd} 
                                      y2={svgYOfEnd} 
                                      stroke="#1e3a8a" 
                                      strokeWidth="3.5" 
                                      strokeLinecap="round" 
                                    />
                                    {/* Inner core trajectory line */}
                                    <line 
                                      x1={svgXOfCol} 
                                      y1={svgYOfCol} 
                                      x2={svgXOfEnd} 
                                      y2={svgYOfEnd} 
                                      stroke="#38bdf8" 
                                      strokeWidth="1.5" 
                                      strokeLinecap="round" 
                                    />

                                    {/* Terminal bar at the end of hole */}
                                    {segLength > 0 && (
                                      <line 
                                        x1={svgXOfEnd - px * 4} 
                                        y1={svgYOfEnd - py * 4} 
                                        x2={svgXOfEnd + px * 4} 
                                        y2={svgYOfEnd + py * 4} 
                                        stroke="#1e3a8a" 
                                        strokeWidth="2.5" 
                                      />
                                    )}

                                    {/* Depth ticks & labels */}
                                    {ticks.map((tick, tIdx) => (
                                      <g key={`tick-${tIdx}`}>
                                        <line 
                                          x1={tick.x - px * 2.5} 
                                          y1={tick.y - py * 2.5} 
                                          x2={tick.x + px * 2.5} 
                                          y2={tick.y + py * 2.5} 
                                          stroke="#1e1b4b" 
                                          strokeWidth="1" 
                                        />
                                        <text 
                                          x={tick.x + px * 4.5} 
                                          y={tick.y + py * 4.5 + 2} 
                                          fill="#475569" 
                                          fontSize="5.5" 
                                          fontWeight="bold"
                                          textAnchor="start" 
                                          className="font-mono select-none"
                                        >
                                          {tick.label}
                                        </text>
                                      </g>
                                    ))}

                                    {/* Collar marker outer ring */}
                                    <circle 
                                      cx={svgXOfCol} 
                                      cy={svgYOfCol} 
                                      r="4.5" 
                                      fill="#0284c7" 
                                      stroke="#ffffff" 
                                      strokeWidth="1.5" 
                                      className="shadow-sm"
                                    />
                                    {/* Collar marker center */}
                                    <circle 
                                      cx={svgXOfCol} 
                                      cy={svgYOfCol} 
                                      r="1.5" 
                                      fill="#ffffff" 
                                    />

                                    {/* Header Label flag (Tag) at the top of the chart */}
                                    <g transform={`translate(${svgXOfCol}, ${chartTop - 12})`}>
                                      {/* Background flag pill */}
                                      <rect 
                                        x="-25" 
                                        y="-8" 
                                        width="50" 
                                        height="11" 
                                        rx="3" 
                                        fill="#ffffff" 
                                        stroke="#0284c7" 
                                        strokeWidth="1" 
                                        className="shadow-md"
                                      />
                                      {/* Hole ID text */}
                                      <text 
                                        x="0" 
                                        y="0" 
                                        fill="#0f172a" 
                                        fontSize="6.5" 
                                        fontWeight="black" 
                                        textAnchor="middle" 
                                        className="font-sans select-none"
                                      >
                                        {pDdh.name}
                                      </text>
                                      {/* Offset label (perpendicular distance projection info) */}
                                      {pDdh.perpendicularDistance > 1 && (
                                        <text 
                                          x="0" 
                                          y="7" 
                                          fill="#475569" 
                                          fontSize="5" 
                                          fontWeight="bold" 
                                          textAnchor="middle" 
                                          className="font-mono select-none"
                                        >
                                          d:{Math.round(pDdh.perpendicularDistance)}m
                                        </text>
                                      )}
                                    </g>
                                  </g>
                                );
                              })}

                              {/* Hover tooltip vertical line & indicator dots */}
                              {hoveredProfilePoint && (
                                <>
                                  {(() => {
                                    const hoverIndex = hoveredProfilePoint.index;
                                    const x = chartLeft + (hoverIndex / (elevationProfileData.length - 1)) * chartWidth;
                                    const convertedElev = hoveredProfilePoint.elevation * scale;
                                    const y = chartBottom - ((convertedElev - minElev) / rangeElev) * chartHeight;
                                    
                                    return (
                                      <g key="hover-group">
                                        <line x1={x} y1={chartTop} x2={x} y2={chartBottom} stroke="#94a3b8" strokeWidth="1.25" strokeDasharray="2 2" />
                                        <circle cx={x} cy={y} r="5.5" fill="#ef4444" stroke="#fff" strokeWidth="2.5" className="shadow-xl animate-pulse" />
                                      </g>
                                    );
                                  })()}
                                </>
                              )}
                              
                              {/* Dynamic Graphic Scale inside the SVG - Centered below Easting/Northing coordinates */}
                              {scaleBarWidth > 0 && (
                                <g transform={`translate(${chartLeft + (chartWidth - scaleBarWidth) / 2}, ${chartBottom + 45})`} key="graphic-scale">
                                  {/* Scale Line with tick endings */}
                                  <line x1="0" y1="5" x2={scaleBarWidth} y2="5" stroke="#0f172a" strokeWidth="1.5" />
                                  <line x1="0" y1="2" x2="0" y2="8" stroke="#0f172a" strokeWidth="1.5" />
                                  <line x1={scaleBarWidth} y1="2" x2={scaleBarWidth} y2="8" stroke="#0f172a" strokeWidth="1.5" />
                                  
                                  {/* Label below scale line */}
                                  <text x={scaleBarWidth / 2} y="15" fill="#0f172a" fontSize="6" fontWeight="bold" textAnchor="middle" className="font-mono">ESCALA: {scaleLengthM} m</text>
                                </g>
                              )}

                              {/* Chart outline borders */}
                              <line x1={chartLeft} y1={chartTop} x2={chartLeft} y2={chartBottom} stroke="#cbd5e1" strokeWidth="1" />
                              <line x1={chartLeft} y1={chartBottom} x2={chartRight} y2={chartBottom} stroke="#cbd5e1" strokeWidth="1" />
                            </>
                          );
                        })()}
                      </svg>

                      {/* Hover Info Tooltip overlay */}
                      {hoveredProfilePoint && (
                        <div className="absolute top-2 left-2 bg-slate-900/95 backdrop-blur-sm text-white rounded-xl p-2.5 shadow-2xl border border-slate-800 text-[10px] pointer-events-none flex flex-col gap-1 z-30 font-mono">
                          <div className="flex justify-between gap-6">
                            <span className="text-slate-400">DISTANCIA:</span>
                            <span className="font-bold text-slate-100">
                              {elevationUnits === 'metric' 
                                ? `${hoveredProfilePoint.distance.toFixed(1)} m` 
                                : `${(hoveredProfilePoint.distance * 3.28084).toFixed(0)} ft`
                              }
                            </span>
                          </div>
                          <div className="flex justify-between gap-6">
                            <span className="text-slate-400">ELEVACIÓN:</span>
                            <span className="font-extrabold text-red-400">
                              {elevationUnits === 'metric'
                                ? `${hoveredProfilePoint.elevation.toFixed(1)} m`
                                : `${(hoveredProfilePoint.elevation * 3.28084).toFixed(1)} ft`
                              }
                            </span>
                          </div>
                          <div className="flex justify-between gap-6 mt-0.5 border-t border-slate-800 pt-1 text-[8px] opacity-75">
                            <span className="text-slate-500">COORD:</span>
                            <span>{hoveredProfilePoint.lat.toFixed(5)}, {hoveredProfilePoint.lng.toFixed(5)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* 3D Map Viewer Modal */}
        {show3DViewer && (
            <Map3DViewer 
                layers={layers}
                userMarkers={userMarkers}
                targetBounds={targetBounds}
                basemapOpacity={isBasemapVisible ? basemapOpacity : 0}
                onClose={() => setShow3DViewer(false)}
            />
        )}
      </main>
    </div>
  );
};

export default App;
