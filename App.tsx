
import React, { useState, useRef, useEffect } from 'react';
import { 
  Layers, 
  Map as MapIcon, 
  Navigation, 
  Plus, 
  Trash2, 
  Eye, 
  EyeOff, 
  Loader2,
  Sun,
  PanelLeftClose,
  ArrowRight,
  Compass,
  Palette,
  X,
  Layers3,
  Ruler,
  Sparkles,
  Send,
  MessageSquare,
  ExternalLink,
  ChevronUp,
  MapPin,
  Hexagon,
  GitBranch,
  Download,
  RotateCcw,
  Satellite,
  Ghost
} from 'lucide-react';
import { GeoLayer, ChatMessage, UserMarker } from './types.ts';
import MapView from './components/MapView.tsx';
import { parseKML, parseShapefile, parseDXF, parseDWG, parsePDF, parseGeoTIFF, exportToKML } from './utils/fileParsers.ts';
import { getGeminiGrounding } from './services/gemini.ts';
import L from 'leaflet';

const App: React.FC = () => {
  const [isIntroActive, setIsIntroActive] = useState(true);
  const [layers, setLayers] = useState<GeoLayer[]>([]);
  const [userMarkers, setUserMarkers] = useState<UserMarker[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeBasemap, setActiveBasemap] = useState<'osm' | 'topo' | 'satellite'>('satellite'); 
  const [basemapOpacity, setBasemapOpacity] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState<[number, number]>([-9.189967, -75.015152]);
  const [mapZoom, setMapZoom] = useState<number>(6); 
  const [targetBounds, setTargetBounds] = useState<L.LatLngBoundsExpression | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [userAltitude, setUserAltitude] = useState<number | null>(null);
  const [activeTool, setActiveTool] = useState<'none' | 'ruler' | 'marker' | 'polygon' | 'line'>('none');
  const [satCount, setSatCount] = useState<number>(12);
  
  const [chatInput, setChatInput] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [showBasemapSelector, setShowBasemapSelector] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setSatCount(prev => {
        const change = Math.random() > 0.5 ? 1 : -1;
        const next = prev + change;
        return next >= 8 && next <= 15 ? next : prev;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const toggleLayer = (id: string) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, visible: !l.visible } : l));
  };

  const removeLayer = (id: string) => {
    setLayers(prev => prev.filter(l => l.id !== id));
  };

  const updateLayerOpacity = (id: string, opacity: number) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, opacity } : l));
  };

  const updateLayerColor = (id: string, color: string) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, color } : l));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsLoading(true);
    const file = files[0];
    const name = file.name;
    const extension = name.split('.').pop()?.toLowerCase();
    let data = null;
    let type: GeoLayer['type'] = 'KML';

    try {
      if (extension === 'kml') { data = await parseKML(file); type = 'KML'; }
      else if (extension === 'zip') { data = await parseShapefile(file); type = 'SHAPEFILE'; }
      else if (extension === 'pdf') {
        const url = await parsePDF(file);
        data = { url, bounds: [[mapCenter[0]-0.01, mapCenter[1]-0.01], [mapCenter[0]+0.01, mapCenter[1]+0.01]] };
        type = 'PDF';
      } else if (extension === 'dxf') { data = await parseDXF(file); type = 'DXF'; }
      else if (extension === 'tif' || extension === 'tiff') { data = await parseGeoTIFF(file); type = 'IMAGE'; }
      else if (['jpg', 'png', 'jpeg'].includes(extension || '')) {
        const url = URL.createObjectURL(file);
        data = { url, bounds: [[mapCenter[0]-0.02, mapCenter[1]-0.02], [mapCenter[0]+0.02, mapCenter[1]+0.02]] };
        type = 'IMAGE';
      }

      if (data) {
        const newLayer: GeoLayer = {
          id: Math.random().toString(36).substr(2, 9),
          name,
          type: type as any,
          visible: true,
          opacity: 1,
          data,
          color: `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')}`
        };
        setLayers(prev => [...prev, newLayer]);
        if (data.bounds) setTargetBounds(data.bounds);
      }
    } catch (err: any) {
      alert(err.message || "Error al procesar archivo.");
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAiSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || isAiThinking) return;
    const userQuery = chatInput;
    setChatInput('');
    setChatHistory(prev => [...prev, { role: 'user', content: userQuery }]);
    setIsAiThinking(true);
    setIsChatOpen(true);
    try {
      const result = await getGeminiGrounding(userQuery, `${mapCenter[0]},${mapCenter[1]}`);
      setChatHistory(prev => [...prev, { role: 'assistant', content: result.text, sources: result.sources }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { role: 'assistant', content: "Error procesando consulta." }]);
    } finally {
      setIsAiThinking(false);
    }
  };

  const locateUser = () => {
    if (!navigator.geolocation) return;
    setIsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, altitude } = pos.coords;
        const location: [number, number] = [latitude, longitude];
        setMapCenter(location);
        setUserLocation(location);
        setUserAltitude(altitude);
        const offset = 0.005;
        setTargetBounds([
          [latitude - offset, longitude - offset],
          [latitude + offset, longitude + offset]
        ]);
        setIsLoading(false);
      },
      () => {
        alert("No se pudo obtener la ubicación. Verifica los permisos de tu navegador.");
        setIsLoading(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const resetView = () => {
    setLayers([]);
    setUserMarkers([]);
    setMapCenter([-9.189967, -75.015152]);
    setMapZoom(6);
    setTargetBounds(null);
    setActiveTool('none');
    setUserAltitude(null);
  };

  const handleAddMarker = (marker: UserMarker) => {
    setUserMarkers(prev => [...prev, marker]);
  };

  const handleAddLayer = (newLayer: GeoLayer) => {
    setLayers(prev => [...prev, newLayer]);
  };

  const handleExportKML = () => {
    if (layers.length === 0 && userMarkers.length === 0) {
      alert("No hay elementos para exportar.");
      return;
    }
    exportToKML(layers, userMarkers);
  };

  if (isIntroActive) {
    return (
      <div className="h-screen w-screen bg-white flex flex-col items-center justify-center p-10 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-600 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-600 rounded-full blur-3xl"></div>
        </div>
        <div className="flex flex-col items-center gap-6 z-10 animate-in fade-in zoom-in duration-700">
          <Compass className="w-24 h-24 text-indigo-600 mb-2" />
          <div className="text-center">
            <h1 className="text-6xl font-black text-slate-900 tracking-tighter">GeoLayer <span className="text-indigo-600">Pro</span></h1>
            <p className="text-slate-400 font-bold uppercase text-xs mt-2 tracking-widest">Soporte Cartográfico Avanzado</p>
          </div>
          <button 
            onClick={() => setIsIntroActive(false)}
            className="mt-4 group flex items-center gap-4 bg-indigo-600 hover:bg-indigo-700 text-white px-10 py-5 rounded-2xl font-bold text-xl shadow-xl transition-all"
          >
            Explorar Mapa <ArrowRight className="w-6 h-6" />
          </button>
          <div className="text-center space-y-1 mt-4">
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Desarrollado por</p>
            <p className="text-lg text-slate-800 font-black">F.Rodriguez & A. Reyes & F. Mori</p>
            <p className="text-sm text-indigo-500 font-black tracking-widest">V. 1.0</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden text-slate-800 font-sans bg-black">
      <aside className={`bg-white border-r border-slate-200 transition-all duration-300 flex flex-col shadow-2xl z-[100] ${isSidebarOpen ? 'w-80' : 'w-0 overflow-hidden'}`}>
        <div className="flex flex-col h-full w-80 shrink-0">
          <div className="p-6 border-b flex items-center justify-between bg-white sticky top-0 z-10">
            <div className="flex items-center gap-3">
              <Compass className="w-7 h-7 text-indigo-600" />
              <h1 className="font-black text-lg text-slate-800">Capas GIS</h1>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
              <PanelLeftClose className="w-5 h-5 text-slate-400" />
            </button>
          </div>
          <div className="p-6 flex-1 overflow-y-auto custom-scrollbar bg-slate-50/30">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-500" /> Gestor de Capas
              </h3>
              <div className="flex gap-2">
                <button title="Restaurar Vista" onClick={resetView} className="p-2.5 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors">
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button onClick={() => fileInputRef.current?.click()} className="bg-indigo-600 text-white p-2.5 rounded-xl hover:bg-indigo-700 shadow-lg transition-transform hover:scale-110 active:scale-95">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
            <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} accept=".kml,.zip,.shp,.pdf,.dxf,.dwg,.png,.jpg,.jpeg,.tif,.tiff" />
            
            {layers.length === 0 && userMarkers.length === 0 && (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center opacity-40">
                <Layers3 className="w-12 h-12 text-slate-300 mb-3" />
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter leading-tight">Sube archivos o usa las herramientas de dibujo para empezar</p>
              </div>
            )}

            <div className="space-y-4">
              {layers.map(layer => (
                <div key={layer.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-300 transition-all group/card">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 truncate">
                      <div className="relative group/color shrink-0">
                        <div 
                          className="w-5 h-5 rounded-lg shadow-sm border border-slate-200 cursor-pointer" 
                          style={{backgroundColor: layer.color}}
                        ></div>
                        <input 
                          type="color" 
                          value={layer.color} 
                          onChange={(e) => updateLayerColor(layer.id, e.target.value)}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                      </div>
                      <div className="flex flex-col truncate">
                        <span className="text-[11px] font-black uppercase text-slate-700 truncate">{layer.name}</span>
                        <div className="flex gap-2">
                           {layer.area ? <span className="text-[8px] font-mono text-slate-400">Área: {(layer.area/10000).toFixed(2)} ha</span> : null}
                           {layer.length ? <span className="text-[8px] font-mono text-slate-400">Long: {layer.length.toFixed(1)} m</span> : null}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => toggleLayer(layer.id)} className={`p-1.5 rounded-lg transition-colors ${layer.visible ? 'text-indigo-600 bg-indigo-50' : 'text-slate-300 hover:bg-slate-100'}`}>
                        {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button onClick={() => removeLayer(layer.id)} className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 px-1">
                    <Sun className="w-3 h-3 text-slate-300" />
                    <input type="range" min="0" max="1" step="0.1" value={layer.opacity} onChange={(e) => updateLayerOpacity(layer.id, parseFloat(e.target.value))} className="flex-1 h-1 bg-slate-100 rounded-full accent-indigo-600 appearance-none cursor-pointer" />
                    <span className="text-[9px] font-black text-slate-400 w-6">{Math.round(layer.opacity * 100)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 border-t border-slate-100 bg-white space-y-4">
            <button 
              onClick={handleExportKML}
              className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 rounded-2xl font-black text-[11px] uppercase tracking-widest shadow-xl shadow-indigo-200 transition-all hover:-translate-y-0.5 active:translate-y-0"
            >
              <Download className="w-4 h-4" />
              Exportar KML
            </button>
            <div className="text-center space-y-1">
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Desarrollado por</p>
              <p className="text-[10px] text-slate-800 font-black uppercase">F.Rodriguez & A. Reyes & F. Mori</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 relative overflow-hidden">
        {!isSidebarOpen && (
           <button onClick={() => setIsSidebarOpen(true)} className="absolute top-6 left-6 z-[110] bg-white p-4 rounded-2xl shadow-xl text-indigo-600 border border-indigo-50 transition-transform hover:scale-105 active:scale-95">
             <PanelLeftClose className="w-6 h-6 rotate-180" />
           </button>
        )}
        
        {/* Barra Superior con IA (Mantenida arriba a la DERECHA) */}
        <div className="absolute top-6 right-1 z-[80] pointer-events-none flex flex-col items-end gap-4 w-fit">
          <div className="pointer-events-auto flex flex-col items-end gap-4">
            <form onSubmit={handleAiSearch} className="bg-white/95 backdrop-blur-xl p-1.5 rounded-full shadow-[0_15px_35px_rgba(0,0,0,0.15)] border border-white flex items-center gap-2 group transition-all w-80 ring-1 ring-slate-200">
              <div className="p-2.5 bg-indigo-600 text-white rounded-full shadow-md">
                <Sparkles className="w-4 h-4" />
              </div>
              <input value={chatInput} onChange={e => setChatInput(e.target.value)} placeholder="Consultar contexto geográfico..." className="flex-1 bg-transparent border-none outline-none text-[13px] font-bold placeholder:text-slate-400 px-1 w-full" />
              <button disabled={!chatInput.trim() || isAiThinking} type="submit" className="p-2.5 text-indigo-600 hover:bg-indigo-50 rounded-full transition-all">
                {isAiThinking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>

            {isChatOpen && (
              <div className="mt-2 w-80 animate-in slide-in-from-top-4 duration-300 pointer-events-auto">
                <div className="bg-white/95 rounded-[1.5rem] shadow-2xl border border-white overflow-hidden max-h-[40vh] flex flex-col">
                  <div className="p-3 border-b flex items-center justify-between bg-slate-50/50">
                    <h3 className="text-[9px] font-black uppercase tracking-widest text-slate-400">Análisis Geo-IA</h3>
                    <button onClick={() => setIsChatOpen(false)} className="p-1 hover:bg-slate-200 rounded-full transition-colors"><ChevronUp className="w-4 h-4" /></button>
                  </div>
                  <div className="p-5 overflow-y-auto flex-1 custom-scrollbar space-y-3">
                    {chatHistory.map((msg, i) => (
                      <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[90%] p-3.5 rounded-2xl text-[12px] leading-relaxed shadow-sm ${msg.role === 'user' ? 'bg-indigo-50 text-indigo-800 font-bold' : 'bg-white text-slate-700 border border-slate-100'}`}>{msg.content}</div>
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Panel de Herramientas VERTICAL (Lado Derecho) */}
        <div className="absolute top-1/2 -translate-y-1/2 right-2 z-[90] flex flex-col items-center gap-3 pointer-events-none">
          <div className="pointer-events-auto bg-white/95 backdrop-blur-md rounded-[2.5rem] shadow-2xl border border-slate-100 p-1 flex flex-col items-center gap-2 ring-1 ring-black/5">
               <button title="Dibujar Polígono" onClick={() => setActiveTool(activeTool === 'polygon' ? 'none' : 'polygon')} className={`p-2 rounded-full transition-all ${activeTool === 'polygon' ? 'bg-emerald-600 text-white shadow-lg' : 'text-emerald-600 hover:bg-emerald-50 active:scale-95'}`}>
                 <Hexagon className="w-6 h-6" />
               </button>
               <button title="Dibujar Veta/Falla" onClick={() => setActiveTool(activeTool === 'line' ? 'none' : 'line')} className={`p-2 rounded-full transition-all ${activeTool === 'line' ? 'bg-orange-600 text-white shadow-lg' : 'text-orange-600 hover:bg-orange-50 active:scale-95'}`}>
                 <GitBranch className="w-6 h-6" />
               </button>
               <button title="Agregar Punto" onClick={() => setActiveTool(activeTool === 'marker' ? 'none' : 'marker')} className={`p-2 rounded-full transition-all ${activeTool === 'marker' ? 'bg-rose-600 text-white shadow-lg' : 'text-rose-600 hover:bg-rose-50 active:scale-95'}`}>
                 <MapPin className="w-6 h-6" />
               </button>
               <button title="Mi Ubicación" onClick={locateUser} className="p-4 rounded-full text-indigo-600 hover:bg-indigo-600 hover:text-white transition-all active:scale-95">
                 {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Navigation className="w-6 h-6" />}
               </button>
               <button title="Regla y rumbo" onClick={() => setActiveTool(activeTool === 'ruler' ? 'none' : 'ruler')} className={`p-2 rounded-full transition-all ${activeTool === 'ruler' ? 'bg-indigo-600 text-white shadow-lg' : 'text-indigo-600 hover:bg-indigo-50 active:scale-95'}`}>
                 <Ruler className="w-6 h-6" />
               </button>

               <div className="w-8 h-px bg-slate-100 my-1"></div>

               {/* Selector de Mapa Base */}
               <div className="relative group">
                 {showBasemapSelector && (
                   <div className="absolute right-full mr-4 top-1/2 -translate-y-1/2 bg-white/95 backdrop-blur-md p-5 rounded-3xl shadow-2xl border border-slate-200 animate-in slide-in-from-right-2 duration-200 flex flex-col gap-5 ring-1 ring-black/5 min-w-[320px]">
                      <div className="flex items-center justify-between border-b pb-2">
                         <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Mapas Base</span>
                         <button 
                           onClick={() => setBasemapOpacity(basemapOpacity === 0 ? 1 : 0)} 
                           className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[9px] font-black transition-all ${basemapOpacity === 0 ? 'bg-rose-600 text-white shadow-lg' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                         >
                           {basemapOpacity === 0 ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                           {basemapOpacity === 0 ? 'APAGADO' : 'ENCENDIDO'}
                         </button>
                      </div>

                      <div className="flex gap-3 justify-center">
                        <button onClick={() => {setActiveBasemap('satellite'); if(basemapOpacity === 0) setBasemapOpacity(1);}} className={`flex flex-col items-center gap-1.5 p-1 rounded-xl transition-all ${activeBasemap === 'satellite' && basemapOpacity > 0 ? 'ring-2 ring-indigo-600 scale-105' : 'opacity-60 grayscale hover:grayscale-0 hover:opacity-100'}`}><div className="w-16 h-16 rounded-lg bg-cover bg-center shadow-inner" style={{backgroundImage: 'url(https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/12/2100/1300)'}}></div><span className="text-[8px] font-black uppercase tracking-widest text-slate-600">Satélite</span></button>
                        <button onClick={() => {setActiveBasemap('topo'); if(basemapOpacity === 0) setBasemapOpacity(1);}} className={`flex flex-col items-center gap-1.5 p-1 rounded-xl transition-all ${activeBasemap === 'topo' && basemapOpacity > 0 ? 'ring-2 ring-indigo-600 scale-105' : 'opacity-60 grayscale hover:grayscale-0 hover:opacity-100'}`}><div className="w-16 h-16 rounded-lg bg-cover bg-center shadow-inner" style={{backgroundImage: 'url(https://a.tile.opentopomap.org/12/2100/1300.png)'}}></div><span className="text-[8px] font-black uppercase tracking-widest text-slate-600">Topo</span></button>
                        <button onClick={() => {setActiveBasemap('osm'); if(basemapOpacity === 0) setBasemapOpacity(1);}} className={`flex flex-col items-center gap-1.5 p-1 rounded-xl transition-all ${activeBasemap === 'osm' && basemapOpacity > 0 ? 'ring-2 ring-indigo-600 scale-105' : 'opacity-60 grayscale hover:grayscale-0 hover:opacity-100'}`}><div className="w-16 h-16 rounded-lg bg-cover bg-center shadow-inner" style={{backgroundImage: 'url(https://a.tile.openstreetmap.org/12/2100/1300.png)'}}></div><span className="text-[8px] font-black uppercase tracking-widest text-slate-600">Streets</span></button>
                      </div>

                      <div className="space-y-3 pt-3 border-t">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-slate-400 flex items-center gap-1.5">
                            <Sun className="w-3 h-3" /> Opacidad Mapa Base
                          </span>
                          <span className="text-[11px] font-mono font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-lg">{Math.round(basemapOpacity * 100)}%</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <Ghost className="w-4 h-4 text-slate-300" />
                          <input 
                            type="range" 
                            min="0" max="1" step="0.05" 
                            value={basemapOpacity} 
                            onChange={(e) => setBasemapOpacity(parseFloat(e.target.value))} 
                            className="flex-1 h-1.5 bg-slate-100 rounded-full accent-indigo-600 appearance-none cursor-pointer hover:accent-indigo-500" 
                          />
                          <Sun className="w-4 h-4 text-amber-400" />
                        </div>
                      </div>
                   </div>
                 )}
                 <button title="Configuración de Mapa Base" onClick={() => setShowBasemapSelector(!showBasemapSelector)} className={`p-4 rounded-full transition-all ${showBasemapSelector ? 'bg-indigo-600 text-white shadow-lg' : 'text-indigo-600 hover:bg-indigo-50 active:scale-95'}`}>
                   <MapIcon className="w-6 h-6" />
                 </button>
               </div>
          </div>
        </div>

        <MapView 
          center={mapCenter} 
          zoom={mapZoom} 
          targetBounds={targetBounds} 
          layers={layers} 
          userMarkers={userMarkers}
          onAddMarker={handleAddMarker}
          onAddPolygon={handleAddLayer}
          onAddLine={handleAddLayer}
          onRemoveMarker={(id) => setUserMarkers(prev => prev.filter(m => m.id !== id))}
          basemap={activeBasemap} 
          basemapOpacity={basemapOpacity}
          onSetBasemap={setActiveBasemap}
          onSetBasemapOpacity={setBasemapOpacity}
          userLocation={userLocation} 
          userAltitude={userAltitude}
          isSidebarOpen={isSidebarOpen}
          activeTool={activeTool}
          satCount={satCount}
          onMove={(lat, lng) => setMapCenter([lat, lng])} 
        />
      </main>
    </div>
  );
};

export default App;
