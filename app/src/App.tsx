import React, { useState, useMemo, useEffect } from 'react';
import { 
  Calendar, 
  Clock, 
  PhoneCall, 
  TrendingUp, 
  RefreshCw, 
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  History,
  LayoutDashboard,
  Save, 
  Trash2,
  ChevronDown,
  ChevronUp,
  Target,
  Banknote,
  Coins,
  CalendarDays,
  ArrowLeftRight,
  Loader2,
  X,
  Wallet,
  Sun,
  Moon
} from 'lucide-react';

// Firebase Imports
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  deleteDoc, 
  doc, 
  serverTimestamp 
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

/**
 * CONFIGURARE FIREBASE - COMPLETEAZA CU DATELE TALE DIN CONSOLA FIREBASE
 * Mergi la Console -> Project Settings -> Web App pentru a lua aceste date.
 */
const firebaseConfig = {
  apiKey: "AIzaSyAkmcW6R2MVqzQ4b6YyWaNoANi3DLy6cao",
  authDomain: "workfinance-7a7c3.firebaseapp.com",
  projectId: "workfinance-7a7c3",
  storageBucket: "workfinance-7a7c3.firebasestorage.app",
  messagingSenderId: "1022007226602",
  appId: "1:1022007226602:web:815e49de6b1b3bdb56a793",
  measurementId: "G-VSKD07TP8D"
};

// Initializare Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
// Un identificator unic pentru datele tale
const appId = 'work-tracker-v1';

const App = () => {
  const DAYS = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];
  const TARGET_EFFICIENCY = 0.75;

  const [activeTab, setActiveTab] = useState('dashboard');
  const [user, setUser] = useState<any>(null);
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [showWeekend, setShowWeekend] = useState(false);
  const [showMonday, setShowMonday] = useState(false); 
  const [financialTarget, setFinancialTarget] = useState(1500); 
  const [payRate, setPayRate] = useState(17); 
  const [exchangeRate, setExchangeRate] = useState(5.85);
  const [darkMode, setDarkMode] = useState(true);
  const [workData, setWorkData] = useState(
    DAYS.map(day => ({ name: day, logged: 0, talk: 0 }))
  );

  const [isSaving, setIsSaving] = useState(false);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [notification, setNotification] = useState<any>(null);

  // Autentificare Automata (Anonima) pentru a asigura ca datele se salveaza pe un ID unic
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
      } else {
        await signInAnonymously(auth);
      }
    });
    return () => unsubscribe();
  }, []);

  // Sincronizare Istoric din Cloud
  useEffect(() => {
    if (!user) return;
    
    // Path-ul securizat in baza de date
    const historyCol = collection(db, 'users', user.uid, 'history');
    
    const unsubscribe = onSnapshot(historyCol, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setHistoryData(docs.sort((a: any, b: any) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)));
    }, (error) => {
      console.error("Eroare Firestore:", error);
    });

    return () => unsubscribe();
  }, [user]);

  const showNotification = (message: string, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const updateDay = (index: number, field: string, value: string) => {
    const val = parseFloat(value) || 0;
    const newData = [...workData];
    newData[index] = { ...newData[index], [field]: val };
    setWorkData(newData);
  };

  const stats = useMemo(() => {
    const totalLogged = workData.reduce((acc, curr) => acc + curr.logged, 0);
    const totalTalk = workData.reduce((acc, curr) => acc + curr.talk, 0);
    const currentEfficiency = totalLogged > 0 ? (totalTalk / totalLogged) : 0;
    const earningsGBP = totalTalk * payRate;
    const earningsRON = earningsGBP * exchangeRate;
    const financialProgress = financialTarget > 0 ? (earningsRON / financialTarget) : 0;
    const ronRemaining = Math.max(0, financialTarget - earningsRON);

    return {
      totalLogged,
      totalTalk,
      currentEfficiency,
      isEfficiencyMet: currentEfficiency >= TARGET_EFFICIENCY,
      earningsGBP,
      earningsRON,
      financialProgress: Math.min(100, (financialProgress * 100)),
      ronRemaining,
      isFinancialTargetMet: earningsRON >= financialTarget
    };
  }, [workData, financialTarget, payRate, exchangeRate]);

  const handleArchive = async () => {
    if (stats.totalLogged === 0) {
      showNotification("Nu ai introdus date.", "error");
      return;
    }
    if (!user) return;

    setIsSaving(true);
    try {
      const historyCol = collection(db, 'users', user.uid, 'history');
      await addDoc(historyCol, {
        totalLogged: stats.totalLogged,
        totalTalk: stats.totalTalk,
        efficiency: stats.currentEfficiency,
        earningsGBP: stats.earningsGBP,
        earningsRON: stats.earningsRON,
        financialTargetUsed: financialTarget,
        exchangeRateUsed: exchangeRate,
        days: workData,
        timestamp: serverTimestamp()
      });
      
      setWorkData(DAYS.map(day => ({ name: day, logged: 0, talk: 0 })));
      setShowConfirmReset(false);
      showNotification("Datele au fost arhivate!");
    } catch (err) {
      showNotification("Eroare la salvare în cloud.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const deleteHistoryEntry = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'history', id));
      showNotification("Săptămână ștearsă.");
    } catch (err) {
      showNotification("Eroare la ștergere.", "error");
    }
  };

  return (
    <div className={`min-h-screen transition-all duration-300 font-sans ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      
      {notification && (
        <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 ${notification.type === 'error' ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'}`}>
          <span className="font-bold text-sm tracking-tight">{notification.message}</span>
        </div>
      )}

      <nav className={`sticky top-0 z-10 border-b ${darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white/80 border-slate-200'} backdrop-blur-md`}>
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-emerald-500 rounded-lg">
              <Banknote className="text-white" size={20} />
            </div>
            <span className="font-black text-xl tracking-tighter">WorkFinance</span>
          </div>
          
          <div className="flex items-center gap-2">
            <button onClick={() => setActiveTab('dashboard')} className={`p-2 sm:px-4 sm:py-2 rounded-xl transition-all ${activeTab === 'dashboard' ? 'bg-emerald-500 text-white' : 'text-slate-500 hover:bg-slate-800'}`}>
              <LayoutDashboard size={20} className="sm:hidden" />
              <span className="text-sm font-bold hidden sm:block">Tablou</span>
            </button>
            <button onClick={() => setActiveTab('history')} className={`p-2 sm:px-4 sm:py-2 rounded-xl transition-all ${activeTab === 'history' ? 'bg-emerald-500 text-white' : 'text-slate-500 hover:bg-slate-800'}`}>
              <History size={20} className="sm:hidden" />
              <span className="text-sm font-bold hidden sm:block">Istoric</span>
            </button>
            <button onClick={() => setDarkMode(!darkMode)} className={`p-2 rounded-full transition-all ${darkMode ? 'text-amber-400 bg-slate-800' : 'text-slate-400 bg-slate-100'}`}>
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto p-4 md:p-8">
        {activeTab === 'dashboard' ? (
          <div className="space-y-8 animate-in fade-in duration-500">
            <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <h1 className="text-3xl font-black tracking-tight italic">Evoluție Bani</h1>
                <p className="text-slate-500 font-medium text-sm">Program: Marți - Vineri</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <ControlBox icon={<Wallet className="text-emerald-500" />} label="Target">
                  <input type="number" value={financialTarget} onChange={(e) => setFinancialTarget(parseFloat(e.target.value) || 0)} className={`w-14 font-black bg-transparent border-none p-0 text-center focus:ring-0 ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`} />
                  <span className="text-[10px] opacity-40 font-bold uppercase">RON</span>
                </ControlBox>
                <ControlBox icon={<Coins className="text-blue-500" />} label="Rate">
                  <input type="number" value={payRate} onChange={(e) => setPayRate(parseFloat(e.target.value) || 0)} className={`w-8 font-black bg-transparent border-none p-0 text-center focus:ring-0 ${darkMode ? 'text-blue-400' : 'text-blue-600'}`} />
                  <span className="text-[10px] opacity-40 font-bold uppercase">£</span>
                </ControlBox>
                <ControlBox icon={<ArrowLeftRight className="text-amber-500" />} label="Curs">
                  <input type="number" step="0.01" value={exchangeRate} onChange={(e) => setExchangeRate(parseFloat(e.target.value) || 0)} className={`w-10 font-black bg-transparent border-none p-0 text-center focus:ring-0 ${darkMode ? 'text-amber-400' : 'text-amber-600'}`} />
                </ControlBox>
              </div>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <SummaryCard darkMode={darkMode} label="Acumulat RON" value={`${Math.round(stats.earningsRON).toLocaleString('ro-RO')} RON`} icon={<Banknote />} color="emerald" highlight />
              <SummaryCard darkMode={darkMode} label="Ore Logate" value={`${stats.totalLogged.toFixed(1)}h`} icon={<Clock />} color="blue" />
              <SummaryCard darkMode={darkMode} label="Eficiență" value={`${(stats.currentEfficiency * 100).toFixed(0)}%`} icon={<TrendingUp />} color={stats.isEfficiencyMet ? 'emerald' : 'amber'} />
              <SummaryCard darkMode={darkMode} label="Rămas de muncă" value={`${Math.round(stats.ronRemaining).toLocaleString('ro-RO')} RON`} icon={<Target />} color="amber" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-3">
                {workData.map((day, idx) => {
                  if (day.name === 'Luni' && !showMonday) return null;
                  if ((day.name === 'Sâmbătă' || day.name === 'Duminică') && !showWeekend) return null;

                  return (
                    <div key={day.name} className={`p-4 rounded-2xl border flex items-center gap-4 transition-all ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
                      <div className="w-20 font-bold text-sm italic">{day.name}</div>
                      <div className="flex-1 flex gap-2">
                        <input type="number" step="0.1" value={day.logged || ''} onChange={(e) => updateDay(idx, 'logged', e.target.value)} className={`w-full border rounded-xl px-3 py-2 text-sm font-bold text-center ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'}`} placeholder="Logged" />
                        <input type="number" step="0.1" value={day.talk || ''} onChange={(e) => updateDay(idx, 'talk', e.target.value)} className={`w-full border rounded-xl px-3 py-2 text-sm font-bold text-center ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'}`} placeholder="Talk" />
                      </div>
                      <div className={`w-10 text-right text-[10px] font-black ${day.logged > 0 && (day.talk / day.logged) >= TARGET_EFFICIENCY ? 'text-emerald-500' : 'text-slate-500'}`}>
                        {day.logged > 0 ? `${((day.talk / day.logged) * 100).toFixed(0)}%` : '0%'}
                      </div>
                    </div>
                  );
                })}
                <div className="flex flex-wrap gap-2 pt-2">
                  <ToggleButton active={showMonday} onClick={() => setShowMonday(!showMonday)} label="Luni" />
                  <ToggleButton active={showWeekend} onClick={() => setShowWeekend(!showWeekend)} label="Weekend" />
                  <button onClick={() => { if(stats.totalLogged > 0) setWorkData(DAYS.map(day => ({ name: day, logged: 0, talk: 0 }))) }} className={`ml-auto px-4 py-2 rounded-xl text-[9px] font-black uppercase border border-dashed ${darkMode ? 'border-slate-800 text-slate-700 hover:text-red-400' : 'border-slate-200 text-slate-400 hover:text-red-500'}`}>Golește</button>
                </div>
              </div>

              <div className="space-y-6">
                <div className={`p-8 rounded-[3rem] border flex flex-col items-center shadow-xl ${darkMode ? 'bg-slate-900 border-slate-800 shadow-black/20' : 'bg-white border-slate-100 shadow-2xl shadow-slate-200/50'}`}>
                  <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 mb-8">Progres Financiar</h3>
                  <div className="relative w-52 h-52">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="104" cy="104" r="92" stroke="currentColor" strokeWidth="16" fill="transparent" className={darkMode ? 'text-slate-800' : 'text-slate-50'} />
                      <circle cx="104" cy="104" r="92" stroke="currentColor" strokeWidth="16" fill="transparent" strokeDasharray={2 * Math.PI * 92} strokeDashoffset={2 * Math.PI * 92 * (1 - Math.min(stats.financialProgress / 100, 1))} strokeLinecap="round" className="transition-all duration-1000 ease-out text-emerald-500" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                      <span className="text-4xl font-black">{Math.round(stats.financialProgress)}%</span>
                      <span className="text-[10px] font-bold text-slate-500 uppercase mt-1 tracking-widest">Realizat</span>
                    </div>
                  </div>
                  <div className="mt-8 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Diferență Target</p>
                    <p className="text-2xl font-black text-emerald-500">{Math.round(stats.ronRemaining).toLocaleString('ro-RO')} RON</p>
                  </div>
                  <div className="mt-8 w-full">
                    {showConfirmReset ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={handleArchive} className="py-4 bg-emerald-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-95 transition-all">{isSaving ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle2 size={20} />} Da</button>
                        <button onClick={() => setShowConfirmReset(false)} className={`py-4 rounded-2xl font-bold ${darkMode ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'}`}>Nu</button>
                      </div>
                    ) : (
                      <button onClick={() => setShowConfirmReset(true)} className={`w-full py-4 rounded-2xl font-black text-sm tracking-widest uppercase shadow-xl transition-all active:scale-95 ${darkMode ? 'bg-emerald-600 text-white shadow-emerald-900/20' : 'bg-slate-900 text-white shadow-slate-300'}`}>Arhivează Săptămâna</button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6 animate-in slide-in-from-bottom duration-500">
             <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <h2 className="text-2xl font-black tracking-tight italic">Istoric Venituri</h2>
                <div className="text-[10px] font-black uppercase bg-emerald-500/10 text-emerald-500 px-3 py-1 rounded-full">{historyData.length} Săptămâni</div>
             </div>
             {historyData.length === 0 ? <div className="p-12 text-center text-slate-500 font-medium italic">Nicio arhivă găsită.</div> : (
               <div className="grid gap-3">
                 {historyData.map((item) => (
                   <div key={item.id} className={`p-4 rounded-2xl border flex items-center justify-between group transition-all ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                     <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black ${item.earningsRON >= (item.financialTargetUsed || 1500) ? 'bg-emerald-500 text-white' : 'bg-slate-800 text-slate-500'}`}>£{Math.round(item.earningsGBP)}</div>
                        <div>
                          <div className="font-bold text-sm italic">{item.timestamp?.toDate().toLocaleDateString('ro-RO', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
                          <div className="flex gap-3 text-[10px] font-bold text-slate-500 uppercase tracking-tighter">
                            <span className="text-emerald-600">{Math.round(item.earningsRON).toLocaleString('ro-RO')} RON</span>
                            <span>{item.totalLogged.toFixed(1)}h</span>
                            <span>{(item.efficiency * 100).toFixed(0)}% Efic.</span>
                          </div>
                        </div>
                     </div>
                     <button onClick={() => deleteHistoryEntry(item.id)} className={`p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all ${darkMode ? 'hover:bg-red-500/20 text-slate-600 hover:text-red-400' : 'hover:bg-red-50 text-slate-300 hover:text-red-500'}`}><Trash2 size={18} /></button>
                   </div>
                 ))}
               </div>
             )}
          </div>
        )}
      </main>
    </div>
  );
};

const ControlBox = ({ icon, label, children }: any) => (
  <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 px-4 rounded-xl shadow-sm">
    <div className="flex items-center gap-2 text-[10px] font-black uppercase text-slate-500">{icon} <span className="hidden sm:inline italic">{label}:</span></div>
    <div className="flex items-center gap-1">{children}</div>
  </div>
);

const SummaryCard = ({ label, value, icon, color, highlight, darkMode }: any) => (
  <div className={`p-5 rounded-2xl border transition-all ${highlight ? (darkMode ? 'bg-emerald-950/20 border-emerald-500/50' : 'bg-white border-emerald-500 ring-4 ring-emerald-50') : (darkMode ? 'bg-slate-900 border-slate-800 shadow-xl' : 'bg-white border-slate-200 shadow-sm')}`}>
    <div className="flex items-center gap-2 text-[10px] font-black uppercase text-slate-500 mb-2">{React.cloneElement(icon, { size: 14, className: `text-${color}-500` })}{label}</div>
    <div className={`text-xl font-black italic ${highlight ? 'text-emerald-500' : (darkMode ? 'text-white' : 'text-slate-800')}`}>{value}</div>
  </div>
);

const ToggleButton = ({ active, onClick, label }: any) => (
  <button onClick={onClick} className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${active ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg' : 'bg-transparent border-slate-200 dark:border-slate-800 text-slate-400'}`}>{label}</button>
);

export default App;
