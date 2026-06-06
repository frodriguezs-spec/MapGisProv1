import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
const PORT = 3000;

// Increase payload limit for base64 images
app.use(express.json({ limit: '50mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || process.env.API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Google Maps Directions proxy
app.get("/api/directions", async (req, res) => {
  const { origin, destination, mode = 'walking' } = req.query;
  const apiKey = process.env.GOOGLE_MAPS_PLATFORM_KEY || process.env.GOOGLE_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ 
      error: "Google Maps API Key no configurada. Por favor, agrega GOOGLE_MAPS_PLATFORM_KEY en el panel de Settings > Secrets." 
    });
  }

  if (!origin || !destination) {
    return res.status(400).json({ error: "Missing origin or destination" });
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destination}&mode=${mode}&key=${apiKey}`;
    const response = await fetch(url);
    const data = await response.json();
    res.json(data);
  } catch (error: any) {
    console.error("Directions error:", error);
    res.status(500).json({ error: error.message || "Error fetching directions" });
  }
});

// Gemini analysis endpoint
app.post("/api/analyze-terrain", async (req, res) => {
  const { imageB64, start, end, bounds } = req.body;

  if (!imageB64) {
    return res.status(400).json({ error: "Faltan datos de la imagen" });
  }

  const boundsInfo = bounds 
    ? `Esta imagen cubre el área geográfica desde [${bounds[0][0]}, ${bounds[0][1]}] (SO) hasta [${bounds[1][0]}, ${bounds[1][1]}] (NE).`
    : "Esta imagen es una vista satelital o plano georreferenciado de la zona.";

  const prompt = `Analiza detalladamente esta imagen satelital/plano.
  ${boundsInfo}
  
  Tu tarea es trazar una ruta de navegación real que siga estrictamente las calles, caminos o pasajes visibles. 
  Punto de inicio: [${start[0]}, ${start[1]}]
  Punto de destino: [${end[0]}, ${end[1]}]

  CRITERIOS DE NAVEGACIÓN OBLIGATORIOS:
  1. PROHIBIDO atravesar casas, edificios, muros o cualquier estructura sólida.
  2. La ruta DEBE seguir la red vial (calles, veredas, caminos o senderos).
  3. Si hay una manzana (cuadra) o construcción, debes rodearla por las esquinas.
  4. NO traces una línea recta directa si hay obstáculos en medio; rodéalos por el camino más lógico.
  5. Asegúrate de que los puntos generados correspondan a coordenadas geográficas precisas dentro de la imagen.
  
  FORMATO DE SALIDA:
  Responde ÚNICAMENTE con un objeto JSON que contenga un array de coordenadas "path" [[lat, lng], ...].`;

  let mimeType = "image/jpeg";
  if (imageB64.startsWith("data:image/png")) mimeType = "image/png";
  else if (imageB64.startsWith("data:image/webp")) mimeType = "image/webp";

  const data = imageB64.includes('base64,') ? imageB64.split('base64,')[1] : imageB64;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            { inlineData: { mimeType, data } },
            { text: prompt }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            path: {
              type: Type.ARRAY,
              items: {
                type: Type.ARRAY,
                items: { type: Type.NUMBER }
              }
            }
          },
          required: ["path"]
        }
      }
    });

    const text = response.text || "{}";
    const json = JSON.parse(text);
    res.json({ path: json.path || [] });
  } catch (error: any) {
    console.error("Terrain analysis error:", error);
    
    // Check for 403 or permission errors specifically
    if (error.message?.includes("403") || error.status === 403 || error.message?.includes("PERMISSION_DENIED")) {
      return res.status(403).json({ 
        error: "Acceso denegado a la IA. El proyecto no tiene permisos para este modelo. Intenta verificar tu API Key en Settings > Secrets." 
      });
    }
    
    res.status(500).json({ error: error.message || "Error al analizar el terreno con IA" });
  }
});

// Gemini grounding endpoint
app.post("/api/grounding", async (req, res) => {
  const { query, bounds } = req.body;
  
  const prompt = `Based on the location context: ${bounds || 'global'}. Query: ${query}. 
  Provide a detailed geographic and historical context. Mention landmarks, topography, or relevant regional data.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const text = response.text || "No hay información disponible.";
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    
    const sources = chunks
      .filter((chunk: any) => chunk.web)
      .map((chunk: any) => ({
        title: chunk.web.title,
        uri: chunk.web.uri
      }));

    res.json({ text, sources });
  } catch (error: any) {
    console.error("Gemini grounding error:", error);
    if (error.message?.includes("403") || error.status === 403 || error.message?.includes("PERMISSION_DENIED")) {
      return res.status(403).json({ 
        error: "Acceso denegado a la IA (Grounding). Verifica tu API Key." 
      });
    }
    res.status(500).json({ error: error.message || "Error al obtener datos de Gemini." });
  }
});

// Proxy tile endpoint to bypass CORS and download tiles extremely fast and work with all map hosts
app.get("/api/proxy-tile", async (req, res) => {
  const { url } = req.query;
  if (!url || typeof url !== 'string') {
    return res.status(400).send("Falta la URL");
  }

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
      }
    });

    if (!response.ok) {
      return res.status(response.status).send(`No se pudo obtener la tesela: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const contentType = response.headers.get("content-type") || "image/png";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=86400"); // Cache 1 día
    res.send(buffer);
  } catch (error: any) {
    console.error("Proxy tile error:", error);
    res.status(500).send(error.message || "Error al realizar proxy de la tesela");
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
