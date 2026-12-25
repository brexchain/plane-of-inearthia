/**
 * Interactive educational card & flight lab explaining why global airlines
 * choose longer curved jet stream tracks over straight lines on the map.
 */
import { Navigation, Plane, RotateCw, Wind, X, Zap } from 'lucide-react';
import type { IEarthEngine, FlightSnapshot } from '../types/earth';

interface Props {
  engine: IEarthEngine;
  flight: FlightSnapshot;
  onClose: () => void;
}

export function AirlineJetExplainerModal({ engine, flight, onClose }: Props) {
  const js = flight.jetStream;
  const isTailwind = js?.mode === 'tailwind_boost';
  const isHeadwind = js?.mode === 'headwind_drag';

  const km = (n: number) => n.toLocaleString('en-US');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="jet-explainer-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/95 p-5 text-slate-100 shadow-2xl no-scrollbar"
        onClick={(e) => e.stopPropagation()}
        data-testid="airline-jet-explainer-modal"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className={`flex size-10 items-center justify-center rounded-xl ${isTailwind ? 'bg-emerald-500/20 text-emerald-300' : isHeadwind ? 'bg-rose-500/20 text-rose-300' : 'bg-sky-500/20 text-sky-300'}`}>
              {isTailwind ? <Zap size={22} className="animate-pulse" /> : <Wind size={22} />}
            </div>
            <div>
              <h2 id="jet-explainer-title" className="text-base font-bold text-white">
                Why Airlines Fly Along Jet Streams
              </h2>
              <p className="text-xs text-slate-400">
                Minimum-Time Tracks (MTT) &amp; Jet-Powered Economy Flight
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close jet stream explainer"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Live Flight Telemetry status */}
        <div className="mt-4 rounded-xl border border-white/10 bg-slate-900/60 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider text-slate-300">Live Aircraft Telemetry</span>
            <span className="tabular-nums">Alt {km(Math.round(flight.altitudeM))} m · Hdg {Math.round(flight.headingDeg)}°</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            <div className="rounded-lg border border-white/5 bg-slate-950/60 p-2">
              <div className="text-[10px] text-slate-400">Airspeed (Thrust)</div>
              <div className="font-bold text-white tabular-nums text-sm">{km(js?.airspeedKmh ?? flight.speedKmh)} km/h</div>
            </div>
            <div className={`rounded-lg border p-2 ${isTailwind ? 'border-emerald-500/30 bg-emerald-500/10' : isHeadwind ? 'border-rose-500/30 bg-rose-500/10' : 'border-white/5 bg-slate-950/60'}`}>
              <div className="text-[10px] text-slate-400">{isTailwind ? 'Tailwind Boost' : isHeadwind ? 'Headwind Drag' : 'Jet Wind'}</div>
              <div className={`font-bold tabular-nums text-sm ${isTailwind ? 'text-emerald-300' : isHeadwind ? 'text-rose-300' : 'text-sky-300'}`}>
                {js ? (js.boostKmh >= 0 ? `+${js.boostKmh}` : js.boostKmh) : 0} km/h
              </div>
            </div>
            <div className="rounded-lg border border-white/5 bg-slate-950/60 p-2">
              <div className="text-[10px] text-slate-400">True Ground Speed</div>
              <div className="font-bold text-emerald-200 tabular-nums text-sm">{km(flight.speedKmh)} km/h</div>
            </div>
            <div className="rounded-lg border border-white/5 bg-slate-950/60 p-2">
              <div className="text-[10px] text-slate-400">Fuel Efficiency</div>
              <div className={`font-bold tabular-nums text-sm ${isTailwind ? 'text-emerald-300' : isHeadwind ? 'text-rose-300' : 'text-slate-300'}`}>
                {isTailwind ? `-${js.fuelSavedPct}% Burn` : isHeadwind ? `+${Math.round(Math.abs(js.boostKmh) / Math.max(1, js.airspeedKmh) * 100)}% Burn` : 'Standard'}
              </div>
            </div>
          </div>
          {js && (
            <div className={`mt-2.5 rounded-lg border p-2 text-xs leading-relaxed ${isTailwind ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-200' : isHeadwind ? 'border-rose-500/25 bg-rose-500/5 text-rose-200' : 'border-sky-500/25 bg-sky-500/5 text-sky-200'}`}>
              {js.reason}
            </div>
          )}
        </div>

        {/* Core Principle Explanations */}
        <div className="mt-4 space-y-3.5 text-xs text-slate-300 leading-relaxed">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Navigation size={14} className="text-amber-400" />
              The Mathematics: Why Curving Saves More Fuel Than a Straight Line
            </h3>
            <p className="mt-1">
              Jet streams are high-velocity rivers of wind circulating the globe in the upper troposphere (FL300–FL420) at speeds ranging from <strong>180 to over 335 km/h</strong>.
            </p>
            <p className="mt-1">
              When an airliner cruising at 880 km/h airspeed enters a 250 km/h tailwind core, its <strong>ground speed jumps to 1,130 km/h</strong> without burning a single extra drop of fuel per minute!
              Even if the curved flight plan adds <strong>400–700 km of extra distance</strong>, the aircraft traverses the route so much faster that it arrives <strong>45 to 90 minutes earlier</strong> and burns <strong>15% to 25% less fuel</strong>.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-900/40 p-3">
            <h4 className="font-semibold text-white mb-2 flex items-center gap-1.5">
              <Plane size={14} className="text-rose-400" />
              Famous Real-World Airline Corridors
            </h4>
            <div className="space-y-2 text-[11px]">
              <div className="border-l-2 border-rose-400 pl-2">
                <strong className="text-rose-200">North Atlantic Organised Track System (NAT-OTS):</strong>
                <p className="text-slate-400 mt-0.5">
                  Eastbound flights from New York to London (JFK → LHR) ride the core of the North Polar Jet. In winter 2020, commercial Boeing 787s and 747s reached ground speeds of <strong>1,289 km/h (801 mph)</strong>, completing transatlantic crossings in under 5 hours. Westbound flights (LHR → JFK) curve hundreds of kilometers north over Greenland to dodge brutal headwinds.
                </p>
              </div>
              <div className="border-l-2 border-emerald-400 pl-2">
                <strong className="text-emerald-200">Southern Ocean Roaring Forties &amp; Fifties (Santiago ↔ Auckland / Sydney):</strong>
                <p className="text-slate-400 mt-0.5">
                  LATAM and Qantas flights heading eastbound (SYD/AKL → SCL) curve deep south toward 55°S Antarctica into the Roaring Fifties circumpolar jet, catching uninterrupted <strong>+280 km/h tailwinds</strong>. Westbound flights (SCL → SYD) arc northward over Easter Island to escape the headwind wall.
                </p>
              </div>
              <div className="border-l-2 border-sky-400 pl-2">
                <strong className="text-sky-200">Pacific Organised Track System (PACOTS):</strong>
                <p className="text-slate-400 mt-0.5">
                  Eastbound flights from Tokyo (NRT) to Los Angeles (LAX) surf the North Pacific jet stream, making the eastbound journey almost 2 hours faster than the westbound return flight.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Teleport / Test Flight Actions */}
        <div className="mt-4 border-t border-white/10 pt-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Try In Live Simulator
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 active:scale-95 transition-all"
              onClick={() => {
                engine.flight.teleport({ lat: 48.0, lon: -40.0 });
                onClose();
              }}
            >
              <Zap size={14} /> Ride N. Polar Jet (48°N)
            </button>
            <button
              type="button"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-pink-400/30 bg-pink-500/10 px-2.5 py-2 text-xs font-medium text-pink-200 hover:bg-pink-500/20 active:scale-95 transition-all"
              onClick={() => {
                engine.flight.teleport({ lat: -48.0, lon: -120.0 });
                onClose();
              }}
            >
              <Zap size={14} /> Roaring Forties (-48°S)
            </button>
            <button
              type="button"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20 active:scale-95 transition-all"
              onClick={() => {
                engine.flight.teleport({ lat: flight.lat, lon: flight.lon });
                // Steer 180 degrees opposite
                engine.setControls({ steer: 1 });
                setTimeout(() => engine.setControls({ steer: 0 }), 1200);
                onClose();
              }}
            >
              <RotateCw size={14} /> Turn 180° into Wind
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
