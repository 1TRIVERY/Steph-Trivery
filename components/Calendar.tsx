
import React, { useState, useRef, useEffect } from 'react';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isToday,
  subMonths,
  addMonths
} from 'date-fns';
import { es } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Palette, Check, Upload, Image as ImageIcon, Sliders, MonitorPlay, Tractor, Info, Sparkles, Type, PaintBucket, X } from 'lucide-react';
import { Appointment, AppointmentStatus, User } from '../types';
import { MACHINE_STYLES, MACHINE_CONFIG } from '../constants';

interface CalendarProps {
  currentDate: Date;
  onDateChange: (date: Date) => void;
  onDayClick: (date: Date) => void;
  appointments: Appointment[];
  year: number;
  onYearChange: (year: number) => void;
  selectedMachineFilter?: string;
  selectedActivityFilter?: 'all' | 'simulation' | 'practice';
  currentUser?: User; // Added prop
}

interface ThemeOption {
  id: string;
  label: string;
  className: string;
  style: React.CSSProperties;
  mode: 'light' | 'dark';
  defaultTextColor?: string;
  isImage?: boolean;
  overlayColor?: string;
}

// --- DEFINICIÓN DE TEMAS ---
const CALENDAR_THEMES: ThemeOption[] = [
  { id: 'clean-executive', label: 'Ejecutivo', className: 'bg-[#f1f5f9]', style: {}, mode: 'light', defaultTextColor: '#334155', overlayColor: 'rgba(255,255,255,0)' },
  { id: 'matte-navy', label: 'Navy Mate', className: 'bg-[#1e293b]', style: {}, mode: 'dark', defaultTextColor: '#f8fafc', overlayColor: 'rgba(0,0,0,0.2)' },
  { id: 'matte-sage', label: 'Sage Mate', className: 'bg-[#354f52]', style: {}, mode: 'dark', defaultTextColor: '#f0fdf4', overlayColor: 'rgba(0,0,0,0.2)' },
  { id: 'matte-carbon', label: 'Carbono', className: 'bg-[#27272a]', style: {}, mode: 'dark', defaultTextColor: '#f4f4f5', overlayColor: 'rgba(0,0,0,0.3)' },
  { id: 'soft-pearl', label: 'Perla', className: 'bg-[#fafafa]', style: {}, mode: 'light', defaultTextColor: '#404040', overlayColor: 'rgba(255,255,255,0)' },
  { id: 'warm-ivory', label: 'Marfil', className: 'bg-[#fffbeb]', style: {}, mode: 'light', defaultTextColor: '#78350f', overlayColor: 'rgba(255,255,255,0)' },
  { id: 'img-marble', label: 'Mármol', className: 'bg-cover bg-center', style: { backgroundImage: 'url("https://www.transparenttextures.com/patterns/white-marble.png")', backgroundColor: '#f3f4f6' }, mode: 'light', defaultTextColor: '#0f172a', isImage: true, overlayColor: 'rgba(255,255,255,0.85)' },
  { id: 'img-wood', label: 'Madera', className: 'bg-cover bg-center', style: { backgroundImage: 'url("https://www.transparenttextures.com/patterns/wood-pattern.png")', backgroundColor: '#d6d3d1' }, mode: 'light', defaultTextColor: '#451a03', isImage: true, overlayColor: 'rgba(255,255,255,0.8)' },
  { id: 'img-dark-noise', label: 'Nocturno', className: 'bg-cover bg-center', style: { backgroundImage: 'url("https://www.transparenttextures.com/patterns/stardust.png")', backgroundColor: '#0f172a' }, mode: 'dark', defaultTextColor: '#e2e8f0', isImage: true, overlayColor: 'rgba(0,0,0,0.6)' }
];

export const Calendar: React.FC<CalendarProps> = ({
  currentDate,
  onDateChange,
  onDayClick,
  appointments,
  year,
  onYearChange,
  selectedMachineFilter = 'Todas',
  selectedActivityFilter = 'all',
  currentUser
}) => {
  const [currentTheme, setCurrentTheme] = useState<ThemeOption>(CALENDAR_THEMES[0]); 
  const [showThemeSelector, setShowThemeSelector] = useState(false);
  const [customTextColor, setCustomTextColor] = useState<string>(() => localStorage.getItem('operadorpro_cal_color') || '#334155');
  const [customFontSize, setCustomFontSize] = useState<number>(() => {
    const saved = localStorage.getItem('operadorpro_cal_size');
    return saved ? parseInt(saved) : 11;
  });
  const [customBg, setCustomBg] = useState<string | null>(() => localStorage.getItem('operadorpro_calendar_bg'));
  const [overlayOpacity, setOverlayOpacity] = useState<number>(() => {
    const saved = localStorage.getItem('operadorpro_calendar_opacity');
    return saved ? parseFloat(saved) : 0.95; 
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDarkMode = currentTheme.mode === 'dark';

  const isMasterUser = currentUser?.id === 'master-bler';

  useEffect(() => {
    if (customBg) {
      setCurrentTheme({ id: 'custom', label: 'Personalizado', className: '', style: {}, mode: 'light', isImage: true, overlayColor: 'rgba(255,255,255,0.9)' });
    }
  }, [customBg]);

  const handleThemeSelect = (theme: ThemeOption) => {
     setCurrentTheme(theme);
     setCustomBg(null);
     localStorage.removeItem('operadorpro_calendar_bg');
     if (theme.defaultTextColor) {
       setCustomTextColor(theme.defaultTextColor);
       localStorage.setItem('operadorpro_cal_color', theme.defaultTextColor);
     }
     if (theme.isImage) setOverlayOpacity(0.85);
     else setOverlayOpacity(1);
     setShowThemeSelector(false);
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setCustomBg(result);
        localStorage.setItem('operadorpro_calendar_bg', result);
        setOverlayOpacity(0.85);
      };
      reader.readAsDataURL(file);
    }
  };

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: startDate, end: endDate });
  const weekDays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

  const handlePrevMonth = () => {
    const newDate = subMonths(currentDate, 1);
    if (newDate.getFullYear() < 2024) return; 
    onDateChange(newDate);
    if (newDate.getFullYear() !== year) onYearChange(newDate.getFullYear());
  };

  const handleNextMonth = () => {
    const newDate = addMonths(currentDate, 1);
    onDateChange(newDate);
    if (newDate.getFullYear() !== year) onYearChange(newDate.getFullYear());
  };

  const themeStyles = {
    headerBg: isDarkMode ? `rgba(30, 41, 59, 0.8)` : `rgba(255, 255, 255, 0.85)`,
    borderColor: isDarkMode ? 'border-white/10' : 'border-gray-200',
    dayBgOther: isDarkMode ? 'bg-black/20 opacity-30' : 'bg-gray-50/50 opacity-60',
    dayNumberToday: 'bg-[#8bbd26] text-white shadow-md', 
    selectBg: isDarkMode ? 'bg-black/30 text-white border-white/20' : 'bg-white/90 text-slate-700 border-gray-200',
  };

  const containerStyle = customBg 
    ? { backgroundImage: `url(${customBg})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : currentTheme.style;

  const [hoverInfo, setHoverInfo] = useState<React.ReactNode | null>(null);

  const getDayContent = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0];
    let daysAppointments = appointments.filter(a => a.date === dateStr);

    if (selectedActivityFilter === 'simulation') {
       daysAppointments = daysAppointments.filter(a => a.simulationHours && a.simulationHours > 0);
    } else if (selectedActivityFilter === 'practice') {
       daysAppointments = daysAppointments.filter(a => a.practiceHours && a.practiceHours > 0);
    }
    
    daysAppointments.sort((a, b) => {
        const timeA = selectedActivityFilter === 'simulation' ? (a.simulationStartTime || a.time) : 
                      selectedActivityFilter === 'practice' ? (a.practiceStartTime || a.time) : a.time;
        const timeB = selectedActivityFilter === 'simulation' ? (b.simulationStartTime || b.time) : 
                      selectedActivityFilter === 'practice' ? (b.practiceStartTime || b.time) : b.time;
        return timeA.localeCompare(timeB);
    });
    
    let machineInfo = null;
    let headerNode = null;
    
    if (selectedMachineFilter !== 'Todas') {
       const machineConfig = MACHINE_CONFIG[selectedMachineFilter] || { simulation: true, practice: true };
       const allApptsForMachine = appointments.filter(a => a.date === dateStr && a.machine === selectedMachineFilter);
       const totalSimHours = allApptsForMachine.reduce((sum, appt) => sum + (appt.simulationHours || 0), 0);
       const totalPracHours = allApptsForMachine.reduce((sum, appt) => sum + (appt.practiceHours || 0), 0);
       const remainingSim = Math.max(0, 8 - totalSimHours); // Assuming 8 hours shift per simulator
       const remainingPrac = Math.max(0, 8 - totalPracHours);
       
       const showSim = (selectedActivityFilter === 'all' || selectedActivityFilter === 'simulation') && machineConfig.simulation;
       const showPrac = (selectedActivityFilter === 'all' || selectedActivityFilter === 'practice') && machineConfig.practice;

       headerNode = (
         <div className="flex items-center gap-3 text-xs animate-in fade-in slide-in-from-left-2" style={{ color: customTextColor }}>
            <span className="font-bold opacity-80">{format(date, 'dd/MM')}:</span>
            {showSim && <span className={`px-2 py-0.5 rounded-full border font-bold flex items-center gap-1 ${remainingSim > 0 ? 'bg-indigo-100 text-indigo-800 border-indigo-200' : 'bg-red-100 text-red-800 border-red-200'}`}><MonitorPlay size={10}/> Sim: {remainingSim}h</span>}
            {showPrac && <span className={`px-2 py-0.5 rounded-full border font-bold flex items-center gap-1 ${remainingPrac > 0 ? 'bg-orange-100 text-orange-800 border-orange-200' : 'bg-red-100 text-red-800 border-red-200'}`}><Tractor size={10}/> Prac: {remainingPrac}h</span>}
         </div>
       );
       machineInfo = (
         <div className="mt-auto flex flex-col gap-0.5 w-full opacity-95">
           {showSim && <div className={`w-full border rounded px-1 flex items-center justify-between ${remainingSim <= 0 ? 'bg-red-50 border-red-200 text-red-800' : 'bg-indigo-50 border-indigo-200 text-indigo-800'}`} style={{ height: `${customFontSize + 4}px` }}><span className="font-black uppercase flex items-center gap-1" style={{ fontSize: `${Math.max(8, customFontSize - 4)}px` }}><MonitorPlay size={8}/> Sim</span><span className="font-black" style={{ fontSize: `${Math.max(8, customFontSize - 3)}px` }}>{remainingSim <= 0 ? 'FULL' : `${remainingSim}h`}</span></div>}
           {showPrac && <div className={`w-full border rounded px-1 flex items-center justify-between ${remainingPrac <= 0 ? 'bg-red-50 border-red-200 text-red-800' : 'bg-orange-50 border-orange-200 text-orange-800'}`} style={{ height: `${customFontSize + 4}px` }}><span className="font-black uppercase flex items-center gap-1" style={{ fontSize: `${Math.max(8, customFontSize - 4)}px` }}><Tractor size={8}/> Prac</span><span className="font-black" style={{ fontSize: `${Math.max(8, customFontSize - 3)}px` }}>{remainingPrac <= 0 ? 'FULL' : `${remainingPrac}h`}</span></div>}
         </div>
       );
    } else {
        headerNode = <div className="flex items-center gap-2 text-xs animate-in fade-in" style={{ color: customTextColor }}><span className="font-bold opacity-80">{format(date, 'dd/MM')}:</span><span>{daysAppointments.length} reg.</span></div>;
    }
    return { daysAppointments, machineInfo, headerNode };
  };

  return (
    <div className={`rounded-2xl shadow-2xl border ${themeStyles.borderColor} overflow-hidden relative transition-all duration-500 ${!customBg ? currentTheme.className : ''}`} style={containerStyle}>
      {(customBg || currentTheme.isImage || currentTheme.overlayColor) && (
        <div className="absolute inset-0 pointer-events-none transition-opacity duration-500" style={{ backgroundColor: currentTheme.overlayColor || (isDarkMode ? '#000' : '#fff'), opacity: (customBg || currentTheme.isImage) ? (1 - overlayOpacity) : 1 }}></div>
      )}
      
      <div className={`p-4 md:p-6 flex flex-col sm:flex-row items-center justify-between border-b ${themeStyles.borderColor} relative z-20 transition-colors duration-300 backdrop-blur-md shadow-sm`} style={{ backgroundColor: themeStyles.headerBg }}>
         <div className="flex items-center justify-between w-full gap-4">
           <div className="flex items-center gap-2 flex-1">
               <div className={`flex items-center gap-1 rounded-xl p-1.5 border shadow-md shrink-0 ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}>
                  <button onClick={handlePrevMonth} className="p-2 rounded-lg transition-all hover:bg-black/5"><ChevronLeft size={20} style={{ color: customTextColor }} /></button>
                  <div className={`px-4 py-1 rounded-lg text-center min-w-[160px] ${isDarkMode ? 'bg-slate-700/50' : 'bg-brand-green/10'}`}>
                    <span className="block text-[10px] font-bold uppercase tracking-wider mb-0.5 opacity-70" style={{ color: customTextColor }}>{format(currentDate, 'yyyy')}</span>
                    <span className="block text-xl font-black capitalize leading-none" style={{ color: '#8bbd26' }}>{format(currentDate, 'MMMM', { locale: es })}</span>
                  </div>
                  <button onClick={handleNextMonth} className="p-2 rounded-lg transition-all hover:bg-black/5"><ChevronRight size={20} style={{ color: customTextColor }} /></button>
               </div>
               <div className="hidden md:flex items-center h-full px-4 border-l ml-2" style={{ borderColor: isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }}>
                  {hoverInfo ? hoverInfo : <div className="flex items-center gap-2 text-xs opacity-50" style={{ color: customTextColor }}><Info size={14} /><span>Info diaria</span></div>}
               </div>
           </div>

           <div className="flex items-center gap-3 shrink-0">
              <div className="hidden md:block relative group">
                  <select 
                    value={year} 
                    onChange={(e) => {
                      const newYear = parseInt(e.target.value);
                      onYearChange(newYear);
                      const newDate = new Date(currentDate);
                      newDate.setFullYear(newYear);
                      onDateChange(newDate);
                    }}
                    className="appearance-none bg-transparent font-bold cursor-pointer focus:outline-none pr-2 transition-colors text-sm border-b border-transparent hover:border-current"
                    style={{ color: customTextColor }}
                  >
                    {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map(y => (
                      <option key={y} value={y} className="text-gray-800">{y}</option>
                    ))}
                  </select>
              </div>

              {/* Only Master User can change Theme */}
              {isMasterUser && (
                <div className="relative">
                  <button onClick={() => setShowThemeSelector(!showThemeSelector)} className={`p-2 rounded-lg border transition-all shadow-sm flex items-center gap-2 hover:scale-105 active:scale-95 ${themeStyles.selectBg}`} title="Personalizar Agenda">
                    <Palette size={18} style={{ color: customTextColor }} />
                  </button>

                  {showThemeSelector && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowThemeSelector(false)}></div>
                      <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 p-4 z-50 w-80 animate-in fade-in zoom-in-95 duration-200 max-h-[85vh] overflow-y-auto custom-scrollbar">
                        <div className="mb-4 pb-4 border-b border-gray-100">
                           <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2"><Type size={12} /> Tipografía</div>
                           <div className="flex items-center justify-between mb-3">
                              <span className="text-xs font-bold text-gray-600">Color Texto</span>
                              <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-lg border border-gray-100">
                                 <div className="w-6 h-6 rounded-md border border-gray-200 shadow-sm" style={{ backgroundColor: customTextColor }}></div>
                                 <input type="color" value={customTextColor} onChange={(e) => { setCustomTextColor(e.target.value); localStorage.setItem('operadorpro_cal_color', e.target.value); }} className="w-8 h-8 opacity-0 absolute cursor-pointer" />
                              </div>
                           </div>
                           <input type="range" min="9" max="16" step="1" value={customFontSize} onChange={(e) => { setCustomFontSize(parseInt(e.target.value)); localStorage.setItem('operadorpro_cal_size', e.target.value); }} className="w-full h-2 bg-gray-100 rounded-lg appearance-none cursor-pointer accent-brand-green" />
                        </div>

                        <div className="mb-4 pb-4 border-b border-gray-100">
                           <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2"><ImageIcon size={12} /> Fondo</div>
                           <div className="space-y-3">
                             <div className="flex justify-between text-xs font-bold text-gray-600"><span className="flex items-center gap-1"><Sliders size={10} /> Opacidad</span><span>{Math.round(overlayOpacity * 100)}%</span></div>
                             <input type="range" min="0.1" max="1" step="0.05" value={overlayOpacity} onChange={(e) => { setOverlayOpacity(parseFloat(e.target.value)); localStorage.setItem('operadorpro_calendar_opacity', e.target.value); }} className="w-full h-2 bg-gray-100 rounded-lg appearance-none cursor-pointer accent-brand-green" />
                             <button onClick={() => fileInputRef.current?.click()} className="w-full flex items-center justify-center gap-2 p-2 border-2 border-dashed border-gray-200 rounded-lg text-xs font-bold text-gray-400 hover:border-brand-green hover:text-brand-green hover:bg-brand-light/30 transition-all"><Upload size={14} /> {customBg ? 'Cambiar Imagen' : 'Subir Imagen'}</button>
                             <input type="file" ref={fileInputRef} onChange={handleBgUpload} className="hidden" accept="image/*" />
                           </div>
                        </div>

                        <div>
                           <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2"><PaintBucket size={12} /> Temas</div>
                           <div className="grid grid-cols-2 gap-2">
                             {CALENDAR_THEMES.map(theme => (
                                <button key={theme.id} onClick={() => handleThemeSelect(theme)} className={`relative p-2 rounded-lg border-2 transition-all flex flex-col items-center gap-1 hover:scale-105 overflow-hidden group ${currentTheme.id === theme.id && !customBg ? 'border-brand-green shadow-md bg-brand-light/20' : 'border-transparent hover:border-gray-200 bg-gray-50'}`}>
                                  <div className={`w-full h-8 rounded shadow-sm ${theme.className} relative border border-black/5`} style={theme.style}>{theme.isImage && <div className="absolute inset-0 bg-black/10 flex items-center justify-center"><Sparkles size={10} className="text-white drop-shadow-sm"/></div>}</div>
                                  <span className="text-[9px] font-bold text-gray-600 text-center leading-tight">{theme.label}</span>
                                  {currentTheme.id === theme.id && !customBg && <div className="absolute top-1 right-1 text-brand-green"><Check size={10} strokeWidth={4} /></div>}
                                </button>
                             ))}
                           </div>
                        </div>
                        {customBg && <button onClick={() => { setCustomBg(null); localStorage.removeItem('operadorpro_calendar_bg'); }} className="mt-3 w-full py-2 text-xs text-red-500 font-bold hover:bg-red-50 rounded-lg flex items-center justify-center gap-1"><X size={12} /> Quitar Imagen</button>}
                      </div>
                    </>
                  )}
                </div>
              )}
           </div>
        </div>
      </div>

      <div className={`grid grid-cols-7 gap-px border-b ${themeStyles.borderColor} relative z-10 transition-colors duration-300`} style={{ backgroundColor: themeStyles.headerBg }}>
        {weekDays.map(day => (
          <div key={day} className={`py-3 text-center font-black uppercase tracking-wider border-r last:border-r-0 ${themeStyles.borderColor}`} style={{ color: customTextColor, fontSize: `${Math.max(9, customFontSize - 2)}px` }}>
            <span className="hidden md:inline">{day}</span><span className="md:hidden">{day.substring(0, 1)}</span>
          </div>
        ))}
      </div>

      <div className={`grid grid-cols-7 gap-px relative z-10 transition-colors duration-300 border-b ${themeStyles.borderColor} auto-rows-fr`} style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', borderColor: isDarkMode ? '#334155' : '#e5e7eb' }} onMouseLeave={() => setHoverInfo(null)}>
        {days.map((day) => {
          const isCurrentMonth = isSameMonth(day, monthStart);
          const isTodayDate = isToday(day);
          const { daysAppointments, machineInfo, headerNode } = getDayContent(day);
          const hasContent = daysAppointments.length > 0;
          let cellBg = !isCurrentMonth ? themeStyles.dayBgOther : (isDarkMode ? 'bg-white/5 hover:bg-white/10' : 'bg-white/60 hover:bg-white/80');
          if (isCurrentMonth && hasContent) cellBg = isDarkMode ? 'bg-teal-500/10 hover:bg-teal-500/20' : 'bg-teal-50/70 hover:bg-teal-50/90';

          return (
            <div key={day.toString()} onClick={() => onDayClick(day)} onMouseEnter={() => setHoverInfo(headerNode)} className={`relative min-h-[110px] h-auto p-1 md:p-2 cursor-pointer flex flex-col ${!isCurrentMonth ? 'opacity-40' : ''} ${cellBg} ${!isCurrentMonth && 'pointer-events-none'} group border border-transparent ${hasContent && isCurrentMonth ? 'border-l-2 border-l-teal-500' : ''} transition-all duration-200`}>
              <div className="flex justify-between items-start mb-1 md:mb-2">
                <span className={`font-bold h-6 w-6 md:h-7 md:w-7 flex items-center justify-center rounded-full transition-all ${isTodayDate ? themeStyles.dayNumberToday : ''}`} style={{ color: isTodayDate ? '#ffffff' : customTextColor, fontSize: `${customFontSize + 2}px` }}>{format(day, 'd')}</span>
                {isTodayDate && <span className="text-[8px] font-extrabold text-[#8bbd26] uppercase hidden md:inline tracking-wide bg-white px-1.5 rounded-full shadow-sm border border-gray-200">Hoy</span>}
              </div>
              <div className="flex flex-col gap-1 mt-1 w-full relative z-10 h-full">
                {daysAppointments.map((appt) => {
                  const style = MACHINE_STYLES[appt.machine] || { bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200' };
                  let displayTime = appt.time;
                  const hasSim = appt.simulationHours && appt.simulationHours > 0;
                  const hasPrac = appt.practiceHours && appt.practiceHours > 0;
                  if (selectedActivityFilter === 'simulation' && appt.simulationStartTime) displayTime = appt.simulationStartTime;
                  else if (selectedActivityFilter === 'practice' && appt.practiceStartTime) displayTime = appt.practiceStartTime;
                  else { if (hasPrac && !hasSim && appt.practiceStartTime) displayTime = appt.practiceStartTime; else if (hasSim && !hasPrac && appt.simulationStartTime) displayTime = appt.simulationStartTime; }

                  return (
                    <div key={appt.id} className={`px-1.5 py-0.5 rounded flex items-center gap-1 border shadow-sm ${style.bg} ${style.text} ${style.border} ${appt.status === AppointmentStatus.COMPLETED ? 'opacity-80 grayscale-[0.3]' : 'opacity-100'} hover:scale-[1.02] transition-transform`} style={{ fontSize: `${customFontSize}px` }}>
                      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${appt.status === AppointmentStatus.COMPLETED ? 'bg-[#0d9488]' : 'bg-amber-400'}`}></span>
                      <span className="font-bold opacity-90 hidden sm:inline">{displayTime}</span>
                      <span className="truncate font-medium">{appt.studentName}</span>
                    </div>
                  );
                })}
                {machineInfo}
              </div>
            </div>
          );
        })}
      </div>
      <div className="h-1.5 w-full opacity-80 relative z-20 bg-[#8bbd26]"></div>
    </div>
  );
};
