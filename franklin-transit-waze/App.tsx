import React, { useState, useEffect } from 'react';
import MapComponent from './components/MapComponent';
import { planRouteWithGemini } from './services/geminiService';
import { Coordinate, Vehicle, PlannedRoute } from './types';
import { VERMONTER_PATH, BUS_ROUTE_31_PATH } from './constants';
import { Navigation, Search, Bus, Train, AlertTriangle, MapPin, Menu, X, Info, ExternalLink } from 'lucide-react';

// Helper for simulating movement
const interpolate = (start: Coordinate, end: Coordinate, fraction: number): Coordinate => {
  return {
    lat: start.lat + (end.lat - start.lat) * fraction,
    lng: start.lng + (end.lng - start.lng) * fraction
  };
};

const App: React.FC = () => {
  const [userLocation, setUserLocation] = useState<Coordinate | null>(null);
  const [destinationInput, setDestinationInput] = useState('');
  const [originInput, setOriginInput] = useState(''); // Allow manual origin
  const [isPlanning, setIsPlanning] = useState(false);
  const [routePlan, setRoutePlan] = useState<PlannedRoute | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [destinationCoords, setDestinationCoords] = useState<Coordinate | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Request User Location on Mount
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setOriginInput("Current Location");
        },
        (err) => console.error("Geolocation blocked", err)
      );
    }
  }, []);

  // Vehicle Simulation Logic (Mocking Realtime Data)
  useEffect(() => {
    let ticks = 0;
    const interval = setInterval(() => {
      ticks += 1;
      const duration = 400; // frames for full loop
      const progress = (ticks % duration) / duration;

      // Simulate Vermonter
      const vIdx = Math.floor(progress * (VERMONTER_PATH.length - 1));
      const vNext = (vIdx + 1) % VERMONTER_PATH.length;
      const vFrac = (progress * (VERMONTER_PATH.length - 1)) - vIdx;
      const vermonterPos = interpolate(VERMONTER_PATH[vIdx], VERMONTER_PATH[vNext], vFrac);

      // Simulate Bus 31
      const bIdx = Math.floor(((progress * 2) % 1) * (BUS_ROUTE_31_PATH.length - 1));
      const bNext = (bIdx + 1) % BUS_ROUTE_31_PATH.length;
      const bFrac = (((progress * 2) % 1) * (BUS_ROUTE_31_PATH.length - 1)) - bIdx;
      const busPos = interpolate(BUS_ROUTE_31_PATH[bIdx], BUS_ROUTE_31_PATH[bNext], bFrac);

      setVehicles([
        {
          id: 'train-1',
          type: 'train',
          route: 'Vermonter',
          location: vermonterPos,
          heading: 0, // Simplified
          status: Math.random() > 0.95 ? 'Delayed' : 'On Time',
          nextStop: 'Northampton',
          color: '#60A5FA'
        },
        {
          id: 'bus-31',
          type: 'bus',
          route: 'FRTA 31',
          location: busPos,
          heading: 0,
          status: 'On Time',
          nextStop: 'Main St',
          color: '#34D399'
        }
      ]);
    }, 100);

    return () => clearInterval(interval);
  }, []);

  // Handle Route Planning
  const handlePlanRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destinationInput) return;

    setIsPlanning(true);
    setRoutePlan(null);
    setErrorMsg(null);

    try {
      // Use user location if Origin is "Current Location", otherwise pass the string
      const startPoint = originInput === "Current Location" && userLocation 
        ? "My Current Location" 
        : originInput;
      
      const result = await planRouteWithGemini(
        startPoint, 
        destinationInput, 
        originInput === "Current Location" ? userLocation || undefined : undefined
      );
      
      setRoutePlan(result);

      // Hack for demo: if user types "Northampton", set destination pin there roughly for visual
      if (destinationInput.toLowerCase().includes('northampton')) {
        setDestinationCoords({ lat: 42.3195, lng: -72.6298 });
      } else if (destinationInput.toLowerCase().includes('greenfield')) {
        setDestinationCoords({ lat: 42.5879, lng: -72.5995 });
      }

    } catch (err) {
      setErrorMsg("Failed to plan route. Please check your connection.");
    } finally {
      setIsPlanning(false);
    }
  };

  return (
    <div className="relative w-full h-screen overflow-hidden font-sans bg-gray-100 text-slate-800">
      
      {/* Full Screen Map */}
      <div className="absolute inset-0 z-0">
        <MapComponent 
          userLocation={userLocation} 
          vehicles={vehicles}
          destination={destinationCoords}
        />
      </div>

      {/* Header / Search Bar (Floating) */}
      <div className="absolute top-4 left-4 right-4 md:left-10 md:right-auto md:w-96 z-20 flex flex-col gap-2">
        <div className="bg-white rounded-3xl shadow-2xl p-2 flex items-center gap-2 transition-all duration-300 border-4 border-white">
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-3 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors"
          >
            <Menu size={24} className="text-slate-700" />
          </button>
          <form onSubmit={handlePlanRoute} className="flex-1 flex items-center">
            <Search size={20} className="text-slate-400 ml-2" />
            <input 
              type="text"
              placeholder="Where to?"
              className="w-full p-3 bg-transparent outline-none font-bold text-lg placeholder:font-normal text-slate-700"
              value={destinationInput}
              onChange={(e) => setDestinationInput(e.target.value)}
            />
          </form>
          <button 
            onClick={handlePlanRoute}
            disabled={isPlanning}
            className="p-3 bg-blue-500 hover:bg-blue-600 text-white rounded-full shadow-lg transition-all disabled:opacity-50"
          >
            {isPlanning ? <div className="animate-spin h-6 w-6 border-2 border-white border-t-transparent rounded-full"/> : <Navigation size={24} />}
          </button>
        </div>
      </div>

      {/* Floating Action Button for Manual Origin (if geolocation fails or needed) */}
      {!userLocation && (
        <div className="absolute top-24 left-4 z-20 bg-orange-100 p-4 rounded-2xl shadow-lg border-l-4 border-orange-500 max-w-xs animate-bounce">
          <div className="flex items-start gap-2">
            <AlertTriangle size={20} className="text-orange-600 mt-1" />
            <p className="text-sm font-medium text-orange-800">
              Location access needed for best experience. Enter origin manually below.
            </p>
          </div>
        </div>
      )}

      {/* Sidebar / Bottom Sheet for Route Info */}
      <div 
        className={`absolute bg-white shadow-[0_-10px_40px_rgba(0,0,0,0.2)] rounded-t-3xl md:rounded-3xl z-30
          transition-transform duration-500 ease-in-out
          w-full md:w-[450px] 
          h-[60vh] md:h-[85vh]
          bottom-0 md:bottom-6 md:right-6
          flex flex-col
          ${sidebarOpen ? 'translate-y-0' : 'translate-y-[110%]'}
        `}
      >
        {/* Drag Handle for mobile feel */}
        <div className="w-full flex justify-center pt-3 pb-1 md:hidden" onClick={() => setSidebarOpen(false)}>
          <div className="w-16 h-1.5 bg-gray-300 rounded-full"></div>
        </div>

        {/* Header */}
        <div className="p-6 pb-2 flex justify-between items-center">
          <div>
             <h2 className="text-2xl font-black text-slate-800">Trip Plan</h2>
             <div className="text-sm text-slate-400 font-medium">Powered by Gemini & Google Maps Data</div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="p-2 hover:bg-gray-100 rounded-full md:block hidden">
            <X size={24} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Manual Origin Input if needed */}
          <div className="space-y-2">
             <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Starting Point</label>
             <div className="bg-slate-100 p-3 rounded-2xl flex items-center gap-2">
                <MapPin size={18} className="text-blue-500" />
                <input 
                  className="bg-transparent w-full outline-none font-semibold text-slate-700"
                  value={originInput}
                  onChange={(e) => setOriginInput(e.target.value)}
                  placeholder="Enter start location..."
                />
             </div>
          </div>

          {errorMsg && (
            <div className="bg-red-50 p-4 rounded-2xl text-red-600 font-bold text-center">
              {errorMsg}
            </div>
          )}

          {!routePlan && !isPlanning && (
            <div className="text-center py-10 opacity-50">
              <Bus size={48} className="mx-auto mb-4 text-slate-300" />
              <p className="font-bold text-lg">Enter a destination to start</p>
              <p className="text-sm">We'll find the best FRTA or Amtrak route for you.</p>
            </div>
          )}

          {isPlanning && (
            <div className="space-y-4 animate-pulse">
              <div className="h-20 bg-slate-100 rounded-2xl"></div>
              <div className="h-20 bg-slate-100 rounded-2xl"></div>
              <div className="h-40 bg-slate-100 rounded-2xl"></div>
            </div>
          )}

          {routePlan && (
            <>
              {/* Summary Card */}
              <div className="bg-blue-500 text-white p-5 rounded-3xl shadow-lg shadow-blue-200">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-xl font-black mb-1">{routePlan.summary}</h3>
                    <p className="opacity-90 font-medium">Est. Duration: {routePlan.totalDuration}</p>
                  </div>
                  <div className="bg-white/20 p-2 rounded-xl">
                    <Train size={24} />
                  </div>
                </div>
              </div>

              {/* Hazards / Alerts */}
              {routePlan.hazards.length > 0 && (
                <div className="bg-orange-50 border-l-4 border-orange-500 p-4 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="text-orange-600" size={20} />
                    <h4 className="font-bold text-orange-800">Travel Alerts</h4>
                  </div>
                  <ul className="list-disc list-inside text-sm text-orange-700">
                    {routePlan.hazards.map((h, i) => <li key={i}>{h}</li>)}
                  </ul>
                </div>
              )}

              {/* Steps */}
              <div className="space-y-4">
                <h4 className="font-black text-slate-800 text-lg">Route Details</h4>
                {routePlan.steps.map((step, idx) => (
                  <div key={idx} className="flex gap-4 items-start group">
                    <div className="flex flex-col items-center">
                       <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 shadow-md
                         ${step.type === 'walk' ? 'bg-slate-200 text-slate-600' : 
                           step.type === 'train' ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'}
                       `}>
                         {step.type === 'walk' && <div className="text-xl">🚶</div>}
                         {step.type === 'bus' && <Bus size={20} />}
                         {step.type === 'train' && <Train size={20} />}
                         {step.type === 'wait' && <Info size={20} />}
                       </div>
                       {idx < routePlan.steps.length - 1 && (
                         <div className="w-1 h-full bg-slate-200 my-1 rounded-full"></div>
                       )}
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex-1 group-hover:shadow-md transition-shadow">
                      <p className="text-slate-700 font-medium leading-relaxed">{step.instruction}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Sources (Required by Maps Grounding) */}
              {routePlan.groundingUrls.length > 0 && (
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <h5 className="text-xs font-bold text-slate-400 uppercase mb-2">Information Sources</h5>
                  <div className="flex flex-wrap gap-2">
                    {routePlan.groundingUrls.map((url, i) => (
                      <a 
                        key={i} 
                        href={url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs bg-slate-50 hover:bg-slate-100 text-blue-600 px-2 py-1 rounded-lg transition-colors"
                      >
                        <span>Source {i + 1}</span>
                        <ExternalLink size={10} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

    </div>
  );
};

export default App;