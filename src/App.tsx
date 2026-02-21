import { useState, useEffect } from 'react';
import { 
  Bus, 
  MapPin, 
  Clock, 
  Activity, 
  LayoutDashboard, 
  PlusCircle, 
  History, 
  RefreshCw,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Route as RouteIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type KPI = {
  totalTrips: number;
  tripsToday: number;
  avgDuration: number;
  activeBuses: number;
  activeRoutes: number;
};

type BusSummary = {
  bus_id: string;
  route_name: string;
  total_trips: number;
  avg_dur: number;
  min_dur: number;
  max_dur: number;
  last_depart: string;
  last_arrive: string;
};

type RouteSummary = {
  route_name: string;
  buses: number;
  total_trips: number;
  avg_dur: number;
  min_dur: number;
  max_dur: number;
};

type Entry = {
  id: number;
  timestamp: string;
  route_name: string;
  bus_id: string;
  stop_id: string;
  status: string;
  user: string;
};

export default function App() {
  const [view, setView] = useState<'dashboard' | 'entry' | 'history'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<{ routes: any[], buses: any[], stops: any[] }>({ routes: [], buses: [], stops: [] });
  const [dashboard, setDashboard] = useState<{ kpis: KPI, busSummary: BusSummary[], routeSummary: RouteSummary[] } | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [userEmail] = useState('hajj.mission.user@gmail.com');

  // Form State
  const [formData, setFormData] = useState({
    route_name: '',
    bus_id: '',
    stop_id: '',
    status: 'Arrival'
  });
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchConfig();
    refreshData();
  }, []);

  const fetchConfig = async () => {
    const res = await fetch('/api/config');
    const data = await res.json();
    setConfig(data);
  };

  const refreshData = async () => {
    setRefreshing(true);
    try {
      const [dashRes, entriesRes] = await Promise.all([
        fetch('/api/dashboard'),
        fetch('/api/entries')
      ]);
      setDashboard(await dashRes.json());
      setEntries(await entriesRes.json());
    } catch (err) {
      console.error(err);
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  };

  const handleGenerateTrips = async () => {
    setRefreshing(true);
    await fetch('/api/generate-trips', { method: 'POST' });
    await refreshData();
  };

  const handleSubmitEntry = async (e: any) => {
    e.preventDefault();
    if (!formData.route_name || !formData.bus_id || !formData.stop_id) {
      setMessage({ text: 'Please fill all fields', type: 'error' });
      return;
    }

    try {
      const res = await fetch('/api/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, user: userEmail })
      });
      if (res.ok) {
        setMessage({ text: 'Entry recorded successfully!', type: 'success' });
        setFormData({ ...formData, bus_id: '', stop_id: '' });
        refreshData();
        setTimeout(() => setMessage(null), 3000);
      }
    } catch (err) {
      setMessage({ text: 'Failed to record entry', type: 'error' });
    }
  };

  const filteredBuses = config.buses.filter(b => b.route_name === formData.route_name);
  const filteredStops = config.stops.filter(s => s.route_name === formData.route_name);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="w-12 h-12 text-mission-blue animate-spin" />
          <p className="text-slate-500 font-medium">Loading Mission Data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="mission-gradient text-white p-4 shadow-lg">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">PAKISTAN HAJJ MISSION 2026</h1>
            <p className="text-xs text-blue-100/80 font-mono uppercase tracking-widest">Transport Section — Sector 003</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden lg:flex items-center gap-2 bg-black/20 px-3 py-1.5 rounded-full border border-white/10">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
              <span className="text-[10px] font-bold tracking-wider opacity-90">{userEmail}</span>
            </div>
            <div className="flex items-center gap-2 bg-white/10 p-1 rounded-lg backdrop-blur-sm">
              <button 
                onClick={() => setView('dashboard')}
                className={`flex items-center gap-2 px-4 py-2 rounded-md transition-all ${view === 'dashboard' ? 'bg-white text-mission-dark shadow-sm' : 'hover:bg-white/10'}`}
              >
                <LayoutDashboard size={18} />
                <span className="text-sm font-semibold">Dashboard</span>
              </button>
              <button 
                onClick={() => setView('entry')}
                className={`flex items-center gap-2 px-4 py-2 rounded-md transition-all ${view === 'entry' ? 'bg-white text-mission-dark shadow-sm' : 'hover:bg-white/10'}`}
              >
                <PlusCircle size={18} />
                <span className="text-sm font-semibold">Data Entry</span>
              </button>
              <button 
                onClick={() => setView('history')}
                className={`flex items-center gap-2 px-4 py-2 rounded-md transition-all ${view === 'history' ? 'bg-white text-mission-dark shadow-sm' : 'hover:bg-white/10'}`}
              >
                <History size={18} />
                <span className="text-sm font-semibold">Logs</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6">
        <AnimatePresence mode="wait">
          {view === 'dashboard' && dashboard && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {/* Actions */}
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <Activity className="text-mission-blue" />
                  Operational Overview
                </h2>
                <div className="flex items-center gap-4">
                  <div className="hidden sm:flex items-center gap-2 text-slate-400 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                    <Activity size={12} className="text-mission-green" />
                    <span className="text-[10px] font-bold uppercase tracking-tight">{userEmail}</span>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={handleGenerateTrips}
                      disabled={refreshing}
                      className="flex items-center gap-2 bg-mission-green hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors shadow-sm disabled:opacity-50"
                    >
                      <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                      Generate Trips
                    </button>
                    <button 
                      onClick={refreshData}
                      disabled={refreshing}
                      className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg text-sm font-bold transition-colors shadow-sm"
                    >
                      <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                      Refresh
                    </button>
                  </div>
                </div>
              </div>

              {/* KPIs */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {[
                  { label: 'Total Trips', value: dashboard.kpis.totalTrips, icon: Bus, color: 'bg-mission-dark' },
                  { label: 'Trips Today', value: dashboard.kpis.tripsToday, icon: TrendingUp, color: 'bg-mission-blue' },
                  { label: 'Avg Duration', value: `${dashboard.kpis.avgDuration}m`, icon: Clock, color: 'bg-mission-green' },
                  { label: 'Active Buses', value: dashboard.kpis.activeBuses, icon: Bus, color: 'bg-mission-accent' },
                  { label: 'Active Routes', value: dashboard.kpis.activeRoutes, icon: RouteIcon, color: 'bg-purple-900' },
                  { label: 'Live Status', value: 'Active', icon: Activity, color: 'bg-slate-800' },
                ].map((kpi, i) => (
                  <div key={i} className={`${kpi.color} text-white p-4 rounded-xl shadow-md flex flex-col justify-between h-32`}>
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">{kpi.label}</span>
                      <kpi.icon size={16} className="opacity-60" />
                    </div>
                    <span className="text-3xl font-bold">{kpi.value}</span>
                  </div>
                ))}
              </div>

              {/* Summaries */}
              <div className="grid lg:grid-cols-3 gap-6">
                {/* Bus Summary */}
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  <div className="p-4 border-bottom border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <Bus size={18} className="text-mission-blue" />
                      Bus Performance
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Bus ID</th>
                          <th className="px-4 py-3">Route</th>
                          <th className="px-4 py-3 text-center">Trips</th>
                          <th className="px-4 py-3 text-center">Avg (m)</th>
                          <th className="px-4 py-3">Last Activity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dashboard.busSummary.map((bus, i) => (
                          <tr key={i} className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3 font-mono font-bold text-mission-blue">{bus.bus_id}</td>
                            <td className="px-4 py-3 text-slate-600">{bus.route_name}</td>
                            <td className="px-4 py-3 text-center font-semibold">{bus.total_trips}</td>
                            <td className="px-4 py-3 text-center">{Math.round(bus.avg_dur * 10) / 10}</td>
                            <td className="px-4 py-3 text-xs text-slate-500">
                              <div className="flex flex-col">
                                <span>Arr: {new Date(bus.last_arrive).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                <span className="opacity-60">Dep: {new Date(bus.last_depart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Route Summary */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  <div className="p-4 border-bottom border-slate-100 bg-slate-50/50">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <RouteIcon size={18} className="text-mission-green" />
                      Route Summary
                    </h3>
                  </div>
                  <div className="p-4 space-y-4">
                    {dashboard.routeSummary.map((route, i) => (
                      <div key={i} className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-slate-800">{route.route_name}</span>
                          <span className="text-[10px] font-bold bg-mission-green/10 text-mission-green px-2 py-1 rounded-md uppercase">
                            {route.buses} Buses
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="flex flex-col">
                            <span className="text-slate-400 uppercase font-bold text-[9px]">Total Trips</span>
                            <span className="font-bold">{route.total_trips}</span>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-slate-400 uppercase font-bold text-[9px]">Avg Duration</span>
                            <span className="font-bold">{Math.round(route.avg_dur * 10) / 10} min</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'entry' && (
            <motion.div 
              key="entry"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-xl mx-auto"
            >
              <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
                <div className="mission-gradient p-8 text-white">
                  <h2 className="text-2xl font-bold flex items-center gap-3">
                    <PlusCircle size={28} />
                    Log Bus Movement
                  </h2>
                  <p className="text-blue-100/70 text-sm mt-2">Record arrival or departure events for real-time tracking.</p>
                </div>
                
                <form onSubmit={handleSubmitEntry} className="p-8 space-y-6">
                  {message && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-4 rounded-xl flex items-center gap-3 ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'}`}
                    >
                      {message.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                      <span className="text-sm font-bold">{message.text}</span>
                    </motion.div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1 ml-1">Route</label>
                      <select 
                        value={formData.route_name}
                        onChange={(e) => setFormData({ ...formData, route_name: e.target.value, bus_id: '', stop_id: '' })}
                        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-mission-blue focus:border-transparent outline-none transition-all appearance-none"
                      >
                        <option value="">Select Route</option>
                        {config.routes.map((r, i) => <option key={i} value={r.name}>{r.name}</option>)}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1 ml-1">Bus ID</label>
                        <select 
                          disabled={!formData.route_name}
                          value={formData.bus_id}
                          onChange={(e) => setFormData({ ...formData, bus_id: e.target.value })}
                          className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-mission-blue focus:border-transparent outline-none transition-all appearance-none disabled:opacity-50"
                        >
                          <option value="">Select Bus</option>
                          {filteredBuses.map((b, i) => <option key={i} value={b.bus_id}>{b.bus_id}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1 ml-1">Stop</label>
                        <select 
                          disabled={!formData.route_name}
                          value={formData.stop_id}
                          onChange={(e) => setFormData({ ...formData, stop_id: e.target.value })}
                          className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-mission-blue focus:border-transparent outline-none transition-all appearance-none disabled:opacity-50"
                        >
                          <option value="">Select Stop</option>
                          {filteredStops.map((s, i) => <option key={i} value={s.stop_id}>{s.stop_id}{s.is_kudai ? ' (Kudai)' : ''}</option>)}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1 ml-1">Movement Status</label>
                      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
                        {['Arrival', 'Departure'].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setFormData({ ...formData, status: s })}
                            className={`py-3 rounded-xl text-sm font-bold transition-all ${formData.status === s ? 'bg-white text-mission-blue shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button 
                    type="submit"
                    className="w-full py-4 bg-mission-blue hover:bg-mission-dark text-white rounded-2xl font-bold text-lg shadow-lg shadow-mission-blue/20 transition-all flex items-center justify-center gap-2"
                  >
                    Submit Log Entry
                    <ChevronRight size={20} />
                  </button>

                  <div className="pt-4 border-t border-slate-100 flex justify-center">
                    <div className="flex items-center gap-2 text-slate-400">
                      <CheckCircle2 size={12} className="text-mission-blue" />
                      <span className="text-[10px] font-bold uppercase tracking-widest">Logged as: {userEmail}</span>
                    </div>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {view === 'history' && (
            <motion.div 
              key="history"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <History className="text-mission-accent" />
                  Recent Activity Logs
                </h2>
                <button 
                  onClick={refreshData}
                  className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                >
                  <RefreshCw size={20} className={refreshing ? 'animate-spin' : ''} />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-widest">
                    <tr>
                      <th className="px-6 py-4">Timestamp</th>
                      <th className="px-6 py-4">Bus ID</th>
                      <th className="px-6 py-4">Route</th>
                      <th className="px-6 py-4">Stop</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">User</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 text-xs font-mono text-slate-500">
                          {new Date(entry.timestamp).toLocaleString()}
                        </td>
                        <td className="px-6 py-4 font-bold text-mission-blue">{entry.bus_id}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{entry.route_name}</td>
                        <td className="px-6 py-4 text-sm font-medium">{entry.stop_id}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${entry.status === 'Arrival' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                            {entry.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-500">{entry.user}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 p-4 text-center">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
          Hajj Mission 2026 — Digital Transport Management System
        </p>
      </footer>
    </div>
  );
}
