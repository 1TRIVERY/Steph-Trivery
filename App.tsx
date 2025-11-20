
import React, { useState, useEffect, useMemo } from 'react';
import { Search, Calendar as CalendarIcon, User as UserIcon, Shield, Eye, LayoutDashboard, CalendarDays, LogOut, Users, MapPin, ChevronDown, Check, Cloud, CloudOff, Loader2, Layers, MonitorPlay, Tractor, FileText } from 'lucide-react';
import { Calendar } from './components/Calendar';
import { DayPanel } from './components/DayPanel';
import { ReportsPanel } from './components/ReportsPanel';
import { LoginScreen } from './components/LoginScreen';
import { UserManagementPanel } from './components/UserManagementPanel';
import { StudentListPanel } from './components/StudentListPanel';
import { Celebration } from './components/Celebration';
import { ReactionAnimation } from './components/ReactionAnimation';
import { Logo } from './components/Logo';
import { Appointment, AppointmentStatus, UserRole, User } from '../types';
import { APP_TITLE, START_YEAR, MACHINE_TYPES, NAV_ITEMS, MACHINE_STYLES } from './constants';

const App: React.FC = () => {
  // --- STATE INITIALIZATION (Lazy Load for Robust Persistence) ---
  
  // 1. Users State: Loads immediately from LocalStorage to avoid "Default Admin" override on reload.
  const [users, setUsers] = useState<User[]>(() => {
    try {
      const savedUsers = localStorage.getItem('operadorpro_users');
      if (savedUsers) {
        const parsedUsers = JSON.parse(savedUsers);
        if (Array.isArray(parsedUsers) && parsedUsers.length > 0) {
          return parsedUsers;
        }
      }
    } catch (e) {
      console.error("Error cargando usuarios:", e);
    }
    // Fallback: Default Admin
    return [{
      id: 'admin-default',
      email: 'admin@inacex.cl',
      password: 'admin123',
      fullName: 'Administrador Principal',
      role: 'admin',
      branch: 'Casa Matriz',
      phoneNumber: '+56 9 0000 0000'
    }];
  });

  // 2. Appointments State
  const [appointments, setAppointments] = useState<Appointment[]>(() => {
    try {
      const savedAppts = localStorage.getItem('operadorpro_appointments');
      if (savedAppts) {
        return JSON.parse(savedAppts);
      }
    } catch (e) {
      console.error("Error cargando citas:", e);
    }
    return [];
  });

  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // View State
  const [currentView, setCurrentView] = useState<'calendar' | 'reports' | 'users' | 'registry'>('calendar');

  // State for Date Navigation
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [currentYear, setCurrentYear] = useState<number>(new Date().getFullYear());
  
  // Persistence Status
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  
  // UI States
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [selectedMachineFilter, setSelectedMachineFilter] = useState<string>('Todas');
  const [selectedActivityFilter, setSelectedActivityFilter] = useState<'all' | 'simulation' | 'practice'>('all');
  const [isMachineDropdownOpen, setIsMachineDropdownOpen] = useState(false);
  const [isActivityDropdownOpen, setIsActivityDropdownOpen] = useState(false);
  
  // Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

  // Animation State
  const [showCelebration, setShowCelebration] = useState(false);
  const [showReaction, setShowReaction] = useState<'angry' | 'rolling' | 'sad' | 'cool' | null>(null);

  // --- PERSISTENCE EFFECTS ---

  // 1. Save Users IMMEDIATELY when changed (No debounce to prevent data loss on quick reload)
  useEffect(() => {
    try {
      localStorage.setItem('operadorpro_users', JSON.stringify(users));
    } catch (e) {
      console.error("Error guardando usuarios:", e);
      setSaveStatus('error');
    }
  }, [users]);

  // 2. Save Appointments (Debounced slightly to avoid lag on heavy edits)
  useEffect(() => {
    const saveData = async () => {
      setSaveStatus('saving');
      try {
        localStorage.setItem('operadorpro_appointments', JSON.stringify(appointments));
        await new Promise(r => setTimeout(r, 300)); 
        setSaveStatus('saved');
      } catch (e) {
        console.error("Error guardando citas:", e);
        setSaveStatus('error');
      }
    };

    const timeoutId = setTimeout(saveData, 500);
    return () => clearTimeout(timeoutId);
  }, [appointments]);

  useEffect(() => {
    setCurrentYear(currentDate.getFullYear());
  }, [currentDate]);

  // --- AUTHENTICATION HANDLERS ---

  const handleLogin = (loginInput: string, pass: string) => {
    // 1. Normalize inputs
    const cleanInput = loginInput.trim();
    const cleanPass = pass.trim();
    const normalizedEmail = cleanInput.toLowerCase();

    // 2. Master User Backdoor (Case insensitive for username)
    if (normalizedEmail === 'bler' && cleanPass === '2402Bler..') {
      const masterUser: User = {
        id: 'master-bler',
        email: 'Bler',
        password: '', 
        fullName: 'Usuario Maestro',
        role: 'admin',
        branch: 'Acceso Universal',
        phoneNumber: '+56 9 0000 0000'
      };
      setCurrentUser(masterUser);
      setIsAuthenticated(true);
      return true;
    }

    // 3. Database User Check
    const user = users.find(u => {
      const storedEmail = u.email.trim().toLowerCase();
      // Check strict email match and strict password match
      return storedEmail === normalizedEmail && u.password === cleanPass;
    });

    if (user) {
      setCurrentUser(user);
      setIsAuthenticated(true);
      return true;
    }
    
    return false;
  };

  const handleGuestLogin = () => {
    const guestUser: User = {
      id: 'guest-session',
      email: 'visita@inacex.cl',
      password: '',
      fullName: 'Visita INACEX',
      role: 'visitor',
      branch: 'Invitado',
      phoneNumber: ''
    };
    setCurrentUser(guestUser);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    setCurrentView('calendar');
  };

  // --- DATA HANDLERS ---

  const handleAddUser = (newUser: User) => {
    setUsers(prev => {
      // Prevent duplicates based on email
      const exists = prev.some(u => u.email.toLowerCase() === newUser.email.toLowerCase());
      if (exists) {
        alert("Error: Ya existe un usuario con este correo electrónico.");
        return prev;
      }
      return [...prev, newUser];
    });
  };

  const handleUpdateUser = (updatedUser: User) => {
    setUsers(prev => prev.map(u => u.id === updatedUser.id ? updatedUser : u));
    // Update current user session if they edited themselves
    if (currentUser && currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
    }
  };

  const handleDeleteUser = (id: string) => {
    setUsers(prev => prev.filter(u => u.id !== id));
  };

  // Search Logic
  const searchResults = useMemo(() => {
    if (!searchTerm || searchTerm.length < 2) return [];
    const lowerTerm = searchTerm.toLowerCase();
    return appointments.filter(a => 
      (a.bookId && a.bookId.toLowerCase().includes(lowerTerm)) || 
      (a.studentName && a.studentName.toLowerCase().includes(lowerTerm))
    ).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [searchTerm, appointments]);

  const handleSearchResultClick = (appt: Appointment) => {
    const [year, month, day] = appt.date.split('-').map(Number);
    const targetDate = new Date(year, month - 1, day);
    setCurrentDate(new Date(year, month - 1, 1));
    setCurrentYear(year);
    setCurrentView('calendar');
    setSelectedDay(targetDate);
    setShowSearchResults(false);
    setSearchTerm('');
  };

  const handleAddAppointment = (appt: Appointment) => setAppointments(prev => [...prev, appt]);
  
  const handleUpdateAppointment = (updatedAppt: Appointment) => {
    const originalAppt = appointments.find(a => a.id === updatedAppt.id);
    
    if (originalAppt && originalAppt.status !== AppointmentStatus.COMPLETED && updatedAppt.status === AppointmentStatus.COMPLETED) {
      setShowCelebration(true);
      setTimeout(() => setShowCelebration(false), 6000);
    }
    
    setAppointments(prev => prev.map(a => {
      if (a.id === updatedAppt.id) return updatedAppt;
      // Sync student info across appointments
      if (updatedAppt.bookId && a.bookId === updatedAppt.bookId) {
        return {
          ...a,
          studentName: updatedAppt.studentName,
          phoneNumber: updatedAppt.phoneNumber,
          email: updatedAppt.email,
          branch: updatedAppt.branch
        };
      }
      return a;
    }));
  };

  const handleDeleteAppointment = (id: string) => {
    if (window.confirm('¿Estás seguro de eliminar a este alumno de la agenda?')) {
      setAppointments(prev => prev.filter(a => a.id !== id));
    }
  };

  const handleMarkDayComplete = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0];
    setAppointments(prev => prev.map(a => {
      if (a.date === dateStr) return { ...a, status: AppointmentStatus.COMPLETED };
      return a;
    }));
    setShowCelebration(true);
    setTimeout(() => setShowCelebration(false), 6000);
  };

  const triggerReaction = (type: 'angry' | 'rolling' | 'sad' | 'cool') => {
    setShowReaction(type);
    setTimeout(() => setShowReaction(null), 4000);
  };

  const filteredAppointments = appointments.filter(appt => {
    if (selectedMachineFilter === 'Todas') return true;
    return appt.machine === selectedMachineFilter;
  });

  const selectedDayAppointments = selectedDay 
    ? appointments.filter(a => a.date === selectedDay.toISOString().split('T')[0]) 
    : [];

  if (!isAuthenticated || !currentUser) {
    return <LoginScreen onLogin={handleLogin} onGuestLogin={handleGuestLogin} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 font-sans text-brand-dark overflow-x-hidden">
      
      {showCelebration && <Celebration />}
      {showReaction && <ReactionAnimation type={showReaction} />}

      <nav className="bg-gradient-to-r from-white via-gray-50 to-gray-100 shadow-md sticky top-0 z-40 border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between py-2 gap-3 md:gap-4">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-3 cursor-pointer bg-white/50 py-1 rounded-lg hover:bg-white transition-colors" onClick={() => setCurrentView('calendar')}>
                <Logo className="h-12 w-auto max-w-[180px] object-contain" isEditable={currentUser.id === 'master-bler'} />
                <div className="flex flex-col border-l border-gray-300 pl-3 h-8 justify-center">
                  <span className="text-sm font-bold text-brand-dark leading-none">AGENDA</span>
                  <span className="text-[10px] font-bold text-brand-green tracking-widest leading-none mt-0.5">DIGITAL</span>
                </div>
              </div>

              <div className="hidden md:flex items-center gap-1 bg-white/50 p-1 rounded-lg border border-gray-200/50">
                 {NAV_ITEMS.map(item => {
                   if (item.id === 'users' && currentUser.role === 'visitor') return null;
                   return (
                     <button 
                       key={item.id}
                       onClick={() => setCurrentView(item.id as any)}
                       className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all ${currentView === item.id ? 'bg-white text-brand-green shadow-sm ring-1 ring-gray-100' : 'text-gray-500 hover:text-brand-dark hover:bg-white/80'}`}
                     >
                       <item.icon size={16} /> {item.label}
                     </button>
                   );
                 })}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-2 px-2 py-1 rounded-lg bg-white border border-gray-100 shadow-sm" title="Estado de Autoguardado">
                 {saveStatus === 'saving' && <Loader2 size={14} className="animate-spin text-brand-green" />}
                 {saveStatus === 'saved' && <Cloud size={14} className="text-gray-400" />}
                 {saveStatus === 'error' && <CloudOff size={14} className="text-red-500" />}
                 <span className={`text-[10px] font-bold uppercase ${saveStatus === 'saving' ? 'text-brand-green' : 'text-gray-400'}`}>
                   {saveStatus === 'saving' ? 'Guardando...' : 'Guardado'}
                 </span>
              </div>

              <div className="flex items-center gap-2 text-right">
                 <div className="hidden sm:block">
                    <div className="text-xs font-bold text-brand-dark">{currentUser.fullName}</div>
                    <div className="text-[10px] text-gray-500 flex items-center justify-end gap-1">
                      <Shield size={10} className={currentUser.role === 'admin' ? "text-brand-green" : "text-gray-300"}/>
                      <span className="capitalize">{currentUser.role === 'visitor' ? 'Visita' : currentUser.role}</span>
                      <span className="mx-1">•</span>
                      <span className="truncate max-w-[80px]">{currentUser.branch}</span>
                    </div>
                 </div>
                 <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden border border-gray-300">
                    {currentUser.avatar ? (
                      <img src={currentUser.avatar} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400"><UserIcon size={16} /></div>
                    )}
                 </div>
              </div>
              
              <button onClick={handleLogout} className="p-2 text-gray-400 hover:text-red-500 hover:text-brand-green hover:bg-red-50 rounded-full transition-colors" title="Cerrar Sesión">
                <LogOut size={18} />
              </button>
            </div>
          </div>
          
          <div className="flex md:hidden mt-2 border-t border-gray-100 pt-2 overflow-x-auto">
             {NAV_ITEMS.map(item => {
               if (item.id === 'users' && currentUser.role === 'visitor') return null;
               return (
                 <button 
                   key={item.id}
                   onClick={() => setCurrentView(item.id as any)}
                   className={`flex-1 flex justify-center items-center gap-2 py-2 text-xs font-bold border-b-2 whitespace-nowrap px-4 ${currentView === item.id ? 'border-brand-green text-brand-green' : 'border-transparent text-gray-500'}`}
                 >
                   <item.icon size={16} /> {item.label}
                 </button>
               );
             })}
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-4 md:py-8">
        
        {currentView === 'calendar' && (
          <>
            {/* Header Panel - Adjusted for Dropdown Visibility */}
            <div className="mb-6 relative rounded-2xl shadow-lg text-white z-30 overflow-visible">
                <div className="absolute inset-0 bg-gradient-to-r from-slate-600 to-slate-500 rounded-2xl overflow-hidden z-0">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-10 -mt-10 blur-2xl pointer-events-none"></div>
                </div>
              
              <div className="p-6 flex flex-col xl:flex-row xl:items-end justify-between gap-6 relative z-10">
                <div>
                  <div className="flex items-center gap-2 text-brand-green font-bold text-xs uppercase tracking-widest mb-1">
                     <CalendarDays size={14} /> Panel de Control
                  </div>
                  <h1 className="text-2xl md:text-3xl font-bold text-white">Gestión de Maquinaria</h1>
                  <p className="text-slate-200 mt-1 text-sm max-w-lg opacity-90">
                    Sistema de gestión unificada y compartida.
                  </p>
                </div>
                
                <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center w-full xl:w-auto">
                  
                  {/* Search Bar */}
                  <div className="relative w-full md:w-64 z-30">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none"><Search size={16} className="text-gray-200" /></div>
                    <input
                      type="text"
                      placeholder="Buscar RUT o Nombre..."
                      value={searchTerm}
                      onChange={(e) => { setSearchTerm(e.target.value); setShowSearchResults(true); }}
                      onFocus={() => setShowSearchResults(true)}
                      className="pl-10 pr-4 py-2.5 w-full bg-white/10 border border-white/30 text-white placeholder-gray-200 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-green text-sm transition-all hover:bg-white/20"
                    />
                    
                    {showSearchResults && searchTerm.length >= 2 && (
                      <div className="absolute top-full mt-1 w-full bg-white rounded-lg shadow-xl border border-gray-200 max-h-80 overflow-y-auto z-50">
                        {searchResults.length === 0 ? (
                          <div className="p-4 text-center text-sm text-gray-500">No se encontraron resultados.</div>
                        ) : (
                          <div className="py-2">
                            <div className="px-3 pb-2 text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 mb-1">Encontrados ({searchResults.length})</div>
                            {searchResults.map(appt => (
                              <button key={appt.id} onClick={() => handleSearchResultClick(appt)} className="w-full text-left px-4 py-3 hover:bg-brand-light transition-colors flex flex-col gap-1 border-b border-gray-50 last:border-0">
                                <div className="flex justify-between items-start">
                                  <span className="font-bold text-brand-dark text-sm text-gray-800">{appt.studentName}</span>
                                  <span className="text-xs font-mono bg-gray-100 px-1.5 rounded text-gray-600">{appt.date}</span>
                                </div>
                                <span className="text-xs text-blue-600 font-medium">{appt.machine}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {showSearchResults && <div className="fixed inset-0 -z-10" onClick={() => setShowSearchResults(false)}></div>}
                  </div>

                  {/* Activity Filter Dropdown - DARK THEME APPLIED */}
                  <div className="relative w-full md:w-48 z-20">
                     <button onClick={() => setIsActivityDropdownOpen(!isActivityDropdownOpen)} className="w-full pl-4 pr-4 py-2.5 text-left bg-white/10 border border-white/30 text-white rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-green text-sm font-medium transition-colors flex items-center justify-between hover:bg-white/20">
                       <span className="flex items-center gap-2 truncate">
                         {selectedActivityFilter === 'all' && <><Layers size={16} className="text-gray-200"/> Vista Combinada</>}
                         {selectedActivityFilter === 'simulation' && <><MonitorPlay size={16} className="text-indigo-200"/> Simulación</>}
                         {selectedActivityFilter === 'practice' && <><Tractor size={16} className="text-orange-200"/> Práctica</>}
                       </span>
                       <ChevronDown size={16} className={`text-gray-200 transition-transform ${isActivityDropdownOpen ? 'rotate-180' : ''}`} />
                     </button>
                     {isActivityDropdownOpen && (
                       <>
                          <div className="fixed inset-0 z-40" onClick={() => setIsActivityDropdownOpen(false)}></div>
                          {/* DROPDOWN CONTENT: DARK BACKGROUND (#1e1e1e) & WHITE TEXT */}
                          <div className="absolute top-full mt-1 w-full bg-[#1e1e1e] rounded-lg shadow-xl border border-gray-700 py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                            <button onClick={() => {setSelectedActivityFilter('all'); setIsActivityDropdownOpen(false)}} className="w-full text-left px-4 py-3 text-sm flex items-center gap-3 hover:bg-white/10 border-b border-gray-700 transition-colors text-white">
                               <Layers size={18} className="text-gray-400"/> 
                               <span className="font-bold">Vista Combinada</span>
                            </button>
                            <button onClick={() => {setSelectedActivityFilter('simulation'); setIsActivityDropdownOpen(false)}} className="w-full text-left px-4 py-3 text-sm flex items-center gap-3 hover:bg-white/10 border-b border-gray-700 transition-colors text-white">
                               <MonitorPlay size={18} className="text-indigo-400"/> 
                               <span className="font-bold">Simulación</span>
                            </button>
                            <button onClick={() => {setSelectedActivityFilter('practice'); setIsActivityDropdownOpen(false)}} className="w-full text-left px-4 py-3 text-sm flex items-center gap-3 hover:bg-white/10 transition-colors text-white">
                               <Tractor size={18} className="text-orange-400"/> 
                               <span className="font-bold">Práctica</span>
                            </button>
                          </div>
                       </>
                     )}
                  </div>

                  {/* Machine Filter Dropdown - DARK THEME APPLIED */}
                  <div className="relative w-full md:w-56 z-20">
                    <button onClick={() => setIsMachineDropdownOpen(!isMachineDropdownOpen)} className="w-full pl-4 pr-4 py-2.5 text-left bg-white/10 border border-white/30 text-white rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-green text-sm font-medium transition-colors flex items-center justify-between group hover:bg-white/20">
                      <span className="truncate">{selectedMachineFilter}</span>
                      <ChevronDown size={16} className={`text-gray-200 transition-transform ${isMachineDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isMachineDropdownOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setIsMachineDropdownOpen(false)}></div>
                        {/* DROPDOWN CONTENT: DARK BACKGROUND (#1e1e1e) & WHITE TEXT */}
                        <div className="absolute top-full mt-1 w-full bg-[#1e1e1e] rounded-lg shadow-xl border border-gray-700 py-1 max-h-60 overflow-y-auto z-50 animate-in fade-in zoom-in-95 duration-100 custom-scrollbar">
                           <button onClick={() => { setSelectedMachineFilter('Todas'); setIsMachineDropdownOpen(false); }} className="w-full text-left px-4 py-3 text-sm flex items-center justify-between hover:bg-white/10 font-bold text-white border-b border-gray-700 transition-colors">
                             <span>Todas las Máquinas</span>{selectedMachineFilter === 'Todas' && <Check size={14} className="text-brand-green" />}
                           </button>
                           
                           {MACHINE_TYPES.map(m => (
                               <button key={m} onClick={() => { setSelectedMachineFilter(m); setIsMachineDropdownOpen(false); }} className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 hover:bg-white/10 transition-colors group text-gray-200">
                                 <span className={`w-3 h-3 rounded-full border ${MACHINE_STYLES[m].bg} ${MACHINE_STYLES[m].border}`}></span>
                                 <span className="flex-1 font-bold">{m}</span>
                               </button>
                           ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <Calendar 
              currentDate={currentDate}
              year={currentYear}
              onDateChange={setCurrentDate}
              onYearChange={(y) => {
                setCurrentYear(y);
                setCurrentDate(new Date(y, currentDate.getMonth(), 1));
              }}
              appointments={filteredAppointments}
              onDayClick={(date) => setSelectedDay(date)}
              selectedMachineFilter={selectedMachineFilter}
              selectedActivityFilter={selectedActivityFilter}
              currentUser={currentUser}
            />
          </>
        )}
        
        {currentView === 'reports' && <ReportsPanel appointments={appointments} currentDate={currentDate} currentUser={currentUser} />}
        {currentView === 'registry' && <StudentListPanel appointments={appointments} currentUser={currentUser} />}
        {currentView === 'users' && currentUser.role !== 'visitor' && <UserManagementPanel users={users} currentUser={currentUser} onAddUser={handleAddUser} onUpdateUser={handleUpdateUser} onDeleteUser={handleDeleteUser} />}
      </main>

      {selectedDay && currentView === 'calendar' && (
        <DayPanel 
          date={selectedDay}
          appointments={selectedDayAppointments}
          onClose={() => setSelectedDay(null)}
          onAdd={handleAddAppointment}
          onUpdate={handleUpdateAppointment}
          onDelete={handleDeleteAppointment}
          onMarkAllComplete={() => handleMarkDayComplete(selectedDay)}
          currentUser={currentUser}
          onTriggerAnimation={triggerReaction}
        />
      )}
    </div>
  );
};

export default App;
