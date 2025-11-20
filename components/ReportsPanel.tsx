
import React, { useState, useMemo, useEffect } from 'react';
import { utils, writeFile } from 'xlsx';
import { Download, Calendar, BarChart3, MonitorPlay, Timer, Users, DollarSign, Lock, Tractor, Calculator, ChevronLeft, ChevronRight, CheckCircle, XCircle, TrendingUp, AlertOctagon, Wallet, MapPin, Globe, PlusCircle, Printer, LayoutGrid, ArrowUpRight, ArrowDownRight, Layers, PieChart } from 'lucide-react';
import { Appointment, AppointmentStatus, User } from '../types';
import { MACHINE_TYPES, MACHINE_CONFIG, MACHINE_STYLES, BRANCH_OFFICES, BRANCH_METADATA } from '../constants';
import { format, subMonths, isSameMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import html2canvas from 'html2canvas';
import { jsPDF } from "jspdf";

interface MachineStats {
  totalSim: number;
  totalPractice: number;
  count: number;
  completed: number;
}

interface CostConfig {
  simulation: number;
  practice: number;
}

interface CategoryFinancials {
  attendedHours: number;
  lostHours: number;
  extraHours: number;
  attendedIncome: number;
  lostIncome: number;
  extraIncome: number;
}

interface ReportsPanelProps {
  appointments: Appointment[];
  currentDate: Date;
  currentUser: User;
}

export const ReportsPanel: React.FC<ReportsPanelProps> = ({ appointments, currentDate, currentUser }) => {
  const [viewMode, setViewMode] = useState<'single' | 'global'>('single');
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [selectedBranch, setSelectedBranch] = useState<string>(BRANCH_OFFICES[7]); // Default SANTIAGO
  const [isPrinting, setIsPrinting] = useState(false);

  // Cost Configuration
  const [branchCosts, setBranchCosts] = useState<Record<string, Record<string, CostConfig>>>(() => {
    const saved = localStorage.getItem('operadorpro_branch_costs');
    if (saved) return JSON.parse(saved);
    return {}; 
  });

  useEffect(() => {
    localStorage.setItem('operadorpro_branch_costs', JSON.stringify(branchCosts));
  }, [branchCosts]);

  const handleCostChange = (machine: string, type: 'simulation' | 'practice', value: string) => {
    const numValue = parseFloat(value) || 0;
    setBranchCosts(prev => ({
      ...prev,
      [selectedBranch]: {
        ...(prev[selectedBranch] || {}),
        [machine]: {
          ...(prev[selectedBranch]?.[machine] || { simulation: 0, practice: 0 }),
          [type]: numValue
        }
      }
    }));
  };

  const getCost = (machine: string, branch: string = selectedBranch): CostConfig => {
    return branchCosts[branch]?.[machine] || { simulation: 0, practice: 0 };
  };

  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
  };

  const months = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];
  const years = [2024, 2025, 2026, 2027, 2028, 2029, 2030];

  // --- GLOBAL & TREND CALCULATION HELPERS ---

  const calculateFinancialsForPeriod = (targetMonth: number, targetYear: number, targetBranch?: string) => {
     let simTotal = 0;
     let practiceTotal = 0;
     let grandTotal = 0;
     
     // If we need breakdown per branch
     const branchBreakdown: Record<string, { simIncome: number, pracIncome: number, simHours: number, pracHours: number }> = {};
     BRANCH_OFFICES.forEach(b => {
       branchBreakdown[b] = { simIncome: 0, pracIncome: 0, simHours: 0, pracHours: 0 };
     });

     appointments.forEach(appt => {
       const d = new Date(appt.date);
       const apptDate = new Date(d.valueOf() + d.getTimezoneOffset() * 60000);
       
       if (apptDate.getMonth() !== targetMonth || apptDate.getFullYear() !== targetYear) return;
       if (targetBranch && appt.branch !== targetBranch) return;

       const costs = getCost(appt.machine, appt.branch);
       const simHrs = appt.simulationHours || 0;
       const pracHrs = appt.practiceHours || 0;
       
       // Determine if billable (Income)
       let isIncome = false;
       if (appt.status === AppointmentStatus.COMPLETED) isIncome = true; // Regular operational
       if (appt.isExtraHour && appt.extraHourPaid) isIncome = true; // Paid extra
       if (appt.hoursLost && appt.finePaid) isIncome = true; // Paid fine counts as income now
       
       if (isIncome) {
          const sInc = simHrs * (costs.simulation || 0);
          const pInc = pracHrs * (costs.practice || 0);
          
          simTotal += sInc;
          practiceTotal += pInc;
          
          if (branchBreakdown[appt.branch]) {
            branchBreakdown[appt.branch].simIncome += sInc;
            branchBreakdown[appt.branch].pracIncome += pInc;
            branchBreakdown[appt.branch].simHours += simHrs;
            branchBreakdown[appt.branch].pracHours += pracHrs;
          }
       }
     });

     grandTotal = simTotal + practiceTotal;
     return { simTotal, practiceTotal, grandTotal, branchBreakdown };
  };

  // --- MEMOIZED DATA ---

  // 1. Current Month Single Branch Data
  const monthlyAppointmentsSingleBranch = useMemo(() => {
    return appointments.filter(appt => {
      const d = new Date(appt.date);
      const apptDate = new Date(d.valueOf() + d.getTimezoneOffset() * 60000);
      return apptDate.getMonth() === selectedMonth && apptDate.getFullYear() === selectedYear && appt.branch === selectedBranch;
    });
  }, [appointments, selectedMonth, selectedYear, selectedBranch]);

  // 2. Global Data for Current Month
  const globalStats = useMemo(() => {
     return calculateFinancialsForPeriod(selectedMonth, selectedYear);
  }, [appointments, selectedMonth, selectedYear, branchCosts]);

  // 3. Historical Trend Data (Last 6 Months)
  const trendStats = useMemo(() => {
    const history = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(new Date(selectedYear, selectedMonth, 1), i);
      const m = d.getMonth();
      const y = d.getFullYear();
      const stats = calculateFinancialsForPeriod(m, y);
      history.push({
        monthName: format(d, 'MMM', { locale: es }),
        fullDate: d,
        ...stats
      });
    }
    return history;
  }, [appointments, selectedMonth, selectedYear, branchCosts]);

  // 4. Year-To-Date (YTD) Global Stats
  const ytdStats = useMemo(() => {
    let accumulatedOperational = 0;
    let accumulatedExtra = 0;
    let accumulatedDebt = 0;
    let accumulatedTotal = 0;

    appointments.forEach(appt => {
      const d = new Date(appt.date);
      const apptDate = new Date(d.valueOf() + d.getTimezoneOffset() * 60000);
      
      if (apptDate.getFullYear() !== selectedYear) return;
      if (apptDate.getMonth() > selectedMonth) return;

      const costs = getCost(appt.machine, appt.branch);
      const simHrs = appt.simulationHours || 0;
      const pracHrs = appt.practiceHours || 0;
      const simRate = costs.simulation || 0;
      const pracRate = costs.practice || 0;

      const simCost = simHrs * simRate;
      const pracCost = pracHrs * pracRate;
      const totalApptCost = simCost + pracCost;

      if (appt.isExtraHour && appt.extraHourPaid) {
          accumulatedExtra += totalApptCost;
          accumulatedTotal += totalApptCost;
      }
      else if (appt.hoursLost && !appt.finePaid) {
          accumulatedDebt += totalApptCost;
      }
      else if (appt.status === AppointmentStatus.COMPLETED || (appt.hoursLost && appt.finePaid)) {
          accumulatedOperational += totalApptCost;
          accumulatedTotal += totalApptCost;
      }
    });

    return {
      accumulatedOperational,
      accumulatedExtra,
      accumulatedDebt,
      accumulatedTotal
    };
  }, [appointments, selectedMonth, selectedYear, branchCosts]);

  // --- FINANCIAL LOGIC (Single Branch View) ---
  const financials = useMemo(() => {
    const sim: CategoryFinancials = { attendedHours: 0, lostHours: 0, extraHours: 0, attendedIncome: 0, lostIncome: 0, extraIncome: 0 };
    const practice: CategoryFinancials = { attendedHours: 0, lostHours: 0, extraHours: 0, attendedIncome: 0, lostIncome: 0, extraIncome: 0 };

    monthlyAppointmentsSingleBranch.forEach(appt => {
      const costs = getCost(appt.machine, selectedBranch);
      const simHrs = appt.simulationHours || 0;
      const pracHrs = appt.practiceHours || 0;
      
      const addSim = (target: any, keyHours: string, keyIncome: string) => {
          target[keyHours] += simHrs;
          target[keyIncome] += simHrs * (costs.simulation || 0);
      }
      const addPrac = (target: any, keyHours: string, keyIncome: string) => {
          target[keyHours] += pracHrs;
          target[keyIncome] += pracHrs * (costs.practice || 0);
      }

      if (appt.isExtraHour) {
        sim.extraHours += simHrs;
        practice.extraHours += pracHrs;
        if (appt.extraHourPaid) {
             sim.extraIncome += simHrs * (costs.simulation || 0);
             practice.extraIncome += pracHrs * (costs.practice || 0);
        }
      } 
      else if (appt.hoursLost) {
        sim.lostHours += simHrs;
        practice.lostHours += pracHrs;
        
        if (appt.finePaid) {
            sim.attendedIncome += simHrs * (costs.simulation || 0);
            practice.attendedIncome += pracHrs * (costs.practice || 0);
        } else {
            sim.lostIncome += simHrs * (costs.simulation || 0);
            practice.lostIncome += pracHrs * (costs.practice || 0);
        }
      } 
      else if (appt.status === AppointmentStatus.COMPLETED) {
        addSim(sim, 'attendedHours', 'attendedIncome');
        addPrac(practice, 'attendedHours', 'attendedIncome');
      }
    });

    return { sim, practice };
  }, [monthlyAppointmentsSingleBranch, branchCosts, selectedBranch]);

  const totalOperationalIncome = financials.sim.attendedIncome + financials.practice.attendedIncome;
  const totalLostIncome = financials.sim.lostIncome + financials.practice.lostIncome; 
  const totalExtraIncome = financials.sim.extraIncome + financials.practice.extraIncome;
  const grandTotal = totalOperationalIncome + totalExtraIncome;

  const stats = useMemo(() => {
    const result: Record<string, MachineStats> = {};
    MACHINE_TYPES.forEach(m => { result[m] = { totalSim: 0, totalPractice: 0, count: 0, completed: 0 }; });

    monthlyAppointmentsSingleBranch.forEach(appt => {
      if (result[appt.machine]) {
        result[appt.machine].count += 1;
        const isBillable = appt.status === AppointmentStatus.COMPLETED || (appt.hoursLost && appt.finePaid) || (appt.isExtraHour && appt.extraHourPaid);
        if (appt.status === AppointmentStatus.COMPLETED) result[appt.machine].completed += 1;
        if (isBillable) {
          result[appt.machine].totalSim += (appt.simulationHours || 0);
          result[appt.machine].totalPractice += (appt.practiceHours || 0);
        }
      }
    });
    return result;
  }, [monthlyAppointmentsSingleBranch]);

  const formatCurrency = (amount: number) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(amount);

  const handlePrintReport = async () => {
    const element = document.getElementById('reports-container');
    if (!element) return;
    setIsPrinting(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 100));
      const canvas = await html2canvas(element, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('l', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const ratio = Math.min(pdfWidth / canvas.width, pdfHeight / canvas.height);
      const imgX = (pdfWidth - canvas.width * ratio) / 2;
      
      pdf.addImage(imgData, 'PNG', imgX, 10, canvas.width * ratio, canvas.height * ratio);
      pdf.save(`Reporte_${viewMode}_${months[selectedMonth]}_${selectedYear}.pdf`);
    } catch (error) {
      console.error("Error printing visual report", error);
      alert("Error al generar el reporte visual.");
    } finally {
      setIsPrinting(false);
    }
  };

  const handleExportExcel = () => {
    if (currentUser.role === 'visitor') return;
    const wb = utils.book_new();
    
    if (viewMode === 'single') {
        const summaryData = [
          { 'Categoría': 'REPORTE REGIONAL', 'Concepto': 'SUCURSAL', 'Valor': selectedBranch },
          { 'Categoría': 'REPORTE REGIONAL', 'Concepto': 'PERIODO', 'Valor': `${months[selectedMonth]} ${selectedYear}` },
          { 'Categoría': '', 'Concepto': '', 'Valor': '' },
          { 'Categoría': 'RESUMEN GLOBAL', 'Concepto': 'Operacional (Cursos + Multas Pagadas)', 'Valor': totalOperationalIncome },
          { 'Categoría': 'RESUMEN GLOBAL', 'Concepto': 'Ingresos Extras / Refuerzos PAGADOS', 'Valor': totalExtraIncome },
          { 'Categoría': 'RESUMEN GLOBAL', 'Concepto': 'Costo a Recuperar (Deuda Pendiente)', 'Valor': totalLostIncome },
          { 'Categoría': 'RESUMEN GLOBAL', 'Concepto': 'GRAN TOTAL INGRESO', 'Valor': grandTotal },
        ];
        const wsSummary = utils.json_to_sheet(summaryData);
        utils.book_append_sheet(wb, wsSummary, "RESUMEN FINANCIERO");
        const fileName = `Reporte_${selectedBranch.replace(/\s+/g, '_')}_${months[selectedMonth]}_${selectedYear}.xlsx`;
        writeFile(wb, fileName);
    } else {
        const summaryData = [
           { 'Concepto': 'REPORTE CORPORATIVO GLOBAL', 'Detalle': 'TODAS LAS SUCURSALES' },
           { 'Concepto': 'PERIODO MENSUAL', 'Detalle': `${months[selectedMonth]} ${selectedYear}` },
           { 'Concepto': 'INGRESO TOTAL MES', 'Detalle': globalStats.grandTotal },
           { 'Concepto': '', 'Detalle': '' },
           { 'Concepto': 'ACUMULADO ANUAL (YTD)', 'Detalle': `Enero - ${months[selectedMonth]} ${selectedYear}` },
           { 'Concepto': 'Ingreso Operacional Acumulado', 'Detalle': ytdStats.accumulatedOperational },
           { 'Concepto': 'Ingreso Refuerzos Acumulado', 'Detalle': ytdStats.accumulatedExtra },
           { 'Concepto': 'Deuda Inasistencia Acumulada', 'Detalle': ytdStats.accumulatedDebt },
           { 'Concepto': 'GRAN TOTAL ACUMULADO', 'Detalle': ytdStats.accumulatedTotal },
        ];
        const wsSummary = utils.json_to_sheet(summaryData);
        utils.book_append_sheet(wb, wsSummary, "RESUMEN GLOBAL YTD");

        const branchData = BRANCH_OFFICES.map(branch => {
            const data = globalStats.branchBreakdown[branch];
            return {
                'Sucursal': branch,
                'Hrs Simulación': data.simHours,
                'Ingreso Sim': data.simIncome,
                'Hrs Práctica': data.pracHours,
                'Ingreso Prac': data.pracIncome,
                'TOTAL MES': data.simIncome + data.pracIncome
            }
        });
        const wsBranches = utils.json_to_sheet(branchData);
        utils.book_append_sheet(wb, wsBranches, "DETALLE SUCURSALES MES");
        
        const fileName = `Reporte_GLOBAL_YTD_${months[selectedMonth]}_${selectedYear}.xlsx`;
        writeFile(wb, fileName);
    }
  };

  const BranchIcon = BRANCH_METADATA[selectedBranch]?.icon || MapPin;
  const branchBgColor = viewMode === 'global' ? 'bg-blue-50/50' : (BRANCH_METADATA[selectedBranch]?.bg || 'bg-white');
  const regionColorText = BRANCH_METADATA[selectedBranch]?.color || 'text-gray-800';

  // Apply dynamic border/color based on region to the stats cards
  const statsCardBorderColor = BRANCH_METADATA[selectedBranch]?.color.replace('text-', 'border-') || 'border-gray-200';

  return (
    <div id="reports-container" className={`rounded-xl shadow-sm border border-gray-200 p-4 md:p-8 animate-in fade-in transition-colors duration-500 ${branchBgColor}`}>
      
      {/* Header Controls */}
      <div className="bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-gray-200 mb-6 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 shadow-sm">
        <div>
           <h2 className="text-2xl font-bold text-brand-dark flex items-center gap-2">
             {viewMode === 'single' ? <BarChart3 className="text-teal-600" /> : <Globe className="text-blue-600" />} 
             {viewMode === 'single' ? 'Reporte Regional' : 'Visión Global Corporativa'}
           </h2>
           <p className="text-gray-500 text-sm mt-1">
             {viewMode === 'single' ? `Detalle de costos y ejecución: ${selectedBranch}` : 'Resumen consolidado de todas las sucursales'}
           </p>
        </div>

        <div className="flex flex-wrap gap-3 w-full xl:w-auto items-center">
           
           {/* VIEW TOGGLE */}
           <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
              <button 
                onClick={() => setViewMode('single')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-2 transition-all ${viewMode === 'single' ? 'bg-teal-100 text-teal-800 shadow-sm border border-teal-200' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <MapPin size={14} /> Por Sucursal
              </button>
              <button 
                onClick={() => setViewMode('global')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-2 transition-all ${viewMode === 'global' ? 'bg-blue-100 text-blue-800 shadow-sm border border-blue-200' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <Globe size={14} /> Visión Global
              </button>
           </div>

           {viewMode === 'single' && (
             <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-gray-200 shadow-sm w-full sm:w-auto min-w-[200px]">
                <BranchIcon size={18} className={BRANCH_METADATA[selectedBranch]?.color || 'text-gray-500'} />
                <select value={selectedBranch} onChange={(e) => setSelectedBranch(e.target.value)} className="bg-transparent text-brand-dark text-sm font-bold outline-none cursor-pointer w-full">
                  {BRANCH_OFFICES.map(branch => <option key={branch} value={branch}>{branch}</option>)}
                </select>
             </div>
           )}

           <div className="flex flex-wrap gap-2 items-center bg-white p-2 rounded-lg border border-gray-200 shadow-sm">
            <button onClick={handlePrevMonth} className="p-2 hover:bg-gray-50 rounded-md text-gray-500 hover:text-brand-green transition-colors"><ChevronLeft size={20} /></button>
            <div className="flex items-center gap-2 bg-gray-50 px-2 py-1 rounded-md border border-gray-200 shadow-inner">
              <Calendar size={16} className="text-brand-green" />
              <select value={selectedMonth} onChange={(e) => setSelectedMonth(parseInt(e.target.value))} className="bg-transparent text-brand-dark text-sm font-bold appearance-none py-1 pr-2 cursor-pointer">
                {months.map((m, idx) => <option key={idx} value={idx}>{m}</option>)}
              </select>
            </div>
            <div className="bg-gray-50 px-2 py-1 rounded-md border border-gray-200 shadow-inner">
              <select value={selectedYear} onChange={(e) => setSelectedYear(parseInt(e.target.value))} className="bg-transparent text-brand-dark text-sm font-bold appearance-none py-1 pr-2 cursor-pointer">
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <button onClick={handleNextMonth} className="p-2 hover:bg-gray-50 rounded-md text-gray-500 hover:text-brand-green transition-colors"><ChevronRight size={20} /></button>
            
            <div className="h-8 w-px bg-gray-200 mx-1"></div>
            
            <div className="flex items-center gap-0 bg-gray-50 border border-gray-200 rounded-lg shadow-inner overflow-hidden">
              <button 
                 onClick={handlePrintReport} 
                 disabled={isPrinting}
                 className="flex items-center gap-2 px-3 py-2 hover:bg-white transition-colors border-r border-gray-200 text-gray-700"
                 title="Imprimir"
              >
                 {isPrinting ? <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div> : <Printer size={16}/>}
                 <span className="hidden sm:inline text-xs font-bold">PDF</span>
              </button>
              <button 
                 onClick={handleExportExcel}
                 disabled={currentUser.role === 'visitor'}
                 className={`flex items-center gap-2 px-3 py-2 hover:bg-white transition-colors ${currentUser.role === 'visitor' ? 'text-gray-300' : 'text-green-700'}`}
                 title="Excel"
              >
                 {currentUser.role === 'visitor' ? <Lock size={14}/> : <Download size={16}/>}
                 <span className="hidden sm:inline text-xs font-bold">Excel</span>
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* =========================
          VIEW: SINGLE BRANCH
         ========================= */}
      {viewMode === 'single' ? (
        <div className="animate-in slide-in-from-bottom-4 duration-300">
          {/* FINANCIAL SUMMARY TILES - Dynamic Coloring */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {/* 1. Operacional */}
            <div className={`bg-white/90 backdrop-blur rounded-xl p-4 border-l-4 shadow-sm relative overflow-hidden flex flex-col`} style={{ borderColor: BRANCH_METADATA[selectedBranch]?.color.replace('text-', '#') }}>
               {/* Dynamic Background Overlay based on Region Color */}
               <div className={`absolute inset-0 opacity-10 ${BRANCH_METADATA[selectedBranch]?.bg.replace('/60', '') || 'bg-gray-100'}`}></div>
               
              <div className={`relative z-10 flex items-center gap-2 font-bold uppercase text-xs mb-2 ${regionColorText}`}>
                <Wallet size={16} /> Recursos Operacionales
              </div>
              <div className={`relative z-10 text-2xl font-extrabold ${regionColorText.replace('500', '800').replace('600', '800')}`}>{formatCurrency(totalOperationalIncome)}</div>
              <div className="relative z-10 text-xs text-gray-500 mt-1 font-medium">Ejecutado OK + Multas Pagadas</div>
            </div>

            {/* 2. Extras */}
            <div className={`bg-white/90 backdrop-blur rounded-xl p-4 border-l-4 shadow-sm flex flex-col`} style={{ borderColor: '#9333ea' }}>
              <div className="flex items-center gap-2 text-purple-700 font-bold uppercase text-xs mb-2">
                  <PlusCircle size={16} /> Ingresos Extras
              </div>
              <div className="text-2xl font-extrabold text-purple-800">{formatCurrency(totalExtraIncome)}</div>
              <div className="text-xs text-purple-600 mt-1 font-medium">Refuerzos Pagados</div>
            </div>

            {/* 3. Lost/Debt */}
            <div className={`bg-white/90 backdrop-blur rounded-xl p-4 border-l-4 shadow-sm relative overflow-hidden flex flex-col`} style={{ borderColor: '#dc2626' }}>
              <div className="flex items-center gap-2 text-red-700 font-bold uppercase text-xs mb-2 relative z-10">
                <AlertOctagon size={16} /> Costo a Recuperar
              </div>
              <div className="text-2xl font-extrabold text-red-800 relative z-10">{formatCurrency(totalLostIncome)}</div>
              <div className="text-xs text-red-600 mt-1 font-medium relative z-10">Multas / Inasistencias Pendientes</div>
            </div>

            {/* 4. Total */}
            <div className="bg-brand-dark rounded-xl p-4 border border-gray-700 flex flex-col shadow-lg text-white">
              <div className="flex items-center gap-2 text-teal-400 font-bold uppercase text-xs mb-2">
                <TrendingUp size={16} /> Total Gestión
              </div>
              <div className="text-3xl font-extrabold text-white">{formatCurrency(grandTotal)}</div>
              <div className="text-xs text-gray-400 mt-1 font-medium">Suma Regional Total ({selectedBranch})</div>
            </div>
          </div>

          {/* DETAILED SPLIT VIEW */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
            {/* SIMULATION BLOCK */}
            <div className="bg-white border border-indigo-100 rounded-2xl shadow-sm overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-indigo-50 flex items-center gap-3 bg-indigo-50/30">
                <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600"><MonitorPlay size={20} /></div>
                <h3 className="font-extrabold text-indigo-900 text-lg uppercase tracking-wide">Simulación</h3>
              </div>
              <div className="p-5 flex-1 flex flex-col gap-4">
                {/* Attended */}
                <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-indigo-100 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700"><CheckCircle size={14} /></div>
                    <div>
                      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Asistencia / Multa OK</div>
                      <div className="text-sm font-bold text-gray-700">Ingreso Operacional</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-indigo-700">{financials.sim.attendedHours} <span className="text-xs text-gray-400 font-normal">hrs</span></div>
                    <div className="text-xs font-bold text-gray-400">{formatCurrency(financials.sim.attendedIncome)}</div>
                  </div>
                </div>
                {/* Extras */}
                <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-purple-100 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-700"><PlusCircle size={14} /></div>
                    <div>
                      <div className="text-[10px] font-bold text-purple-400 uppercase tracking-wider">Hora Extra (Pagada)</div>
                      <div className="text-sm font-bold text-purple-700">Ingreso Adicional</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-purple-600">{financials.sim.extraHours} <span className="text-xs text-purple-300 font-normal">hrs</span></div>
                    <div className="text-xs font-bold text-purple-300">{formatCurrency(financials.sim.extraIncome)}</div>
                  </div>
                </div>
                {/* Lost */}
                <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-red-100 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-700"><XCircle size={14} /></div>
                    <div>
                      <div className="text-[10px] font-bold text-red-400 uppercase tracking-wider">Inasistencia / Multa</div>
                      <div className="text-sm font-bold text-red-700">Pendiente (Deuda)</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-red-600">{financials.sim.lostHours} <span className="text-xs text-red-300 font-normal">hrs</span></div>
                    <div className="text-xs font-bold text-red-300">{formatCurrency(financials.sim.lostIncome)}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* PRACTICE BLOCK */}
            <div className="bg-white border border-orange-100 rounded-2xl shadow-sm overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-orange-50 flex items-center gap-3 bg-orange-50/30">
                <div className="p-2 bg-orange-100 rounded-lg text-orange-600"><Tractor size={20} /></div>
                <h3 className="font-extrabold text-orange-900 text-lg uppercase tracking-wide">Práctica / Terreno</h3>
              </div>
              <div className="p-5 flex-1 flex flex-col gap-4">
                {/* Attended */}
                <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-orange-100 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700"><CheckCircle size={14} /></div>
                    <div>
                      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Asistencia / Multa OK</div>
                      <div className="text-sm font-bold text-gray-700">Ingreso Operacional</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-orange-700">{financials.practice.attendedHours} <span className="text-xs text-gray-400 font-normal">hrs</span></div>
                    <div className="text-xs font-bold text-gray-400">{formatCurrency(financials.practice.attendedIncome)}</div>
                  </div>
                </div>
                {/* Extras */}
                <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-purple-100 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-700"><PlusCircle size={14} /></div>
                    <div>
                      <div className="text-[10px] font-bold text-purple-400 uppercase tracking-wider">Hora Extra (Pagada)</div>
                      <div className="text-sm font-bold text-purple-700">Ingreso Adicional</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-purple-600">{financials.practice.extraHours} <span className="text-xs text-purple-300 font-normal">hrs</span></div>
                    <div className="text-xs font-bold text-purple-300">{formatCurrency(financials.practice.extraIncome)}</div>
                  </div>
                </div>
                {/* Lost */}
                <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-red-100 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-700"><XCircle size={14} /></div>
                    <div>
                      <div className="text-[10px] font-bold text-red-400 uppercase tracking-wider">Inasistencia / Multa</div>
                      <div className="text-sm font-bold text-red-700">Pendiente (Deuda)</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-red-600">{financials.practice.lostHours} <span className="text-xs text-red-300 font-normal">hrs</span></div>
                    <div className="text-xs font-bold text-red-300">{formatCurrency(financials.practice.lostIncome)}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* COST CONFIGURATION (SINGLE VIEW ONLY) */}
          <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-gray-200 p-4">
            <h3 className="text-lg font-bold text-gray-600 mb-4 uppercase tracking-wider border-b border-gray-100 pb-2 flex items-center justify-between">
              <span className="flex items-center gap-2"><Calculator size={20} /> Configuración de Costos: <span className={regionColorText}>{selectedBranch}</span></span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {MACHINE_TYPES.map(machine => {
                const data = stats[machine];
                const config = MACHINE_CONFIG[machine] || { simulation: true, practice: true };
                const costs = getCost(machine);
                const style = MACHINE_STYLES[machine] || { bg: 'bg-gray-100', text: 'text-gray-800', border: 'border-gray-200' };
                const simTotal = data.totalSim * (costs.simulation || 0);
                const pracTotal = data.totalPractice * (costs.practice || 0);

                return (
                  <div key={machine} className="bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-lg transition-shadow group">
                      <div className={`${style.bg} p-4 border-b ${style.border} flex justify-between items-center`}>
                        <div className="flex items-center gap-2">
                            <div className="p-2 bg-white/80 backdrop-blur-sm rounded-lg shadow-sm text-brand-dark"><Tractor size={18} className={style.text.replace('text-', 'text-opacity-80 ')} /></div>
                            <h4 className={`font-bold ${style.text} text-sm md:text-base truncate max-w-[150px] md:max-w-[200px]`} title={machine}>{machine}</h4>
                        </div>
                        <span className="text-xs bg-white/80 text-brand-dark px-2.5 py-1 rounded-full font-mono font-bold flex items-center gap-1 shadow-sm"><Users size={10} /> {data.count}</span>
                      </div>

                      <div className="p-4 space-y-4">
                        {config.simulation && (
                          <div className="flex items-center gap-3 bg-indigo-50/50 p-2 rounded-lg border border-indigo-100/50">
                            <div className="flex-shrink-0 w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center text-indigo-600"><MonitorPlay size={18} /></div>
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between text-xs mb-1">
                                  <span className="font-bold text-indigo-800 uppercase">Simulación</span>
                                  <span className="font-mono font-semibold text-indigo-600">{data.totalSim} hrs</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <div className="relative flex-1 max-w-[120px]">
                                    <span className="absolute left-2 top-1.5 text-indigo-400 text-[10px]">$</span>
                                    <input type="number" min="0" placeholder="0" value={costs.simulation || ''} onChange={(e) => handleCostChange(machine, 'simulation', e.target.value)} className="w-full pl-4 pr-1 py-1 text-xs border border-indigo-200 rounded bg-white focus:ring-1 focus:ring-indigo-500 outline-none font-bold text-indigo-900" disabled={currentUser.role === 'visitor'} />
                                  </div>
                                  <div className="text-[10px] text-indigo-400">/hr</div>
                                  <div className="flex-1 text-right font-bold text-indigo-800 text-sm">{formatCurrency(simTotal)}</div>
                                </div>
                            </div>
                          </div>
                        )}

                        {config.practice && (
                          <div className="flex items-center gap-3 bg-orange-50/50 p-2 rounded-lg border border-orange-100/50">
                            <div className="flex-shrink-0 w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600"><Timer size={18} /></div>
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between text-xs mb-1">
                                  <span className="font-bold text-orange-800 uppercase">Práctica</span>
                                  <span className="font-mono font-semibold text-orange-600">{data.totalPractice} hrs</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <div className="relative flex-1 max-w-[120px]">
                                    <span className="absolute left-2 top-1.5 text-orange-400 text-[10px]">$</span>
                                    <input type="number" min="0" placeholder="0" value={costs.practice || ''} onChange={(e) => handleCostChange(machine, 'practice', e.target.value)} className="w-full pl-4 pr-1 py-1 text-xs border border-orange-200 rounded bg-white focus:ring-1 focus:ring-orange-500 outline-none font-bold text-orange-900" disabled={currentUser.role === 'visitor'} />
                                  </div>
                                  <div className="text-[10px] text-orange-400">/hr</div>
                                  <div className="flex-1 text-right font-bold text-orange-800 text-sm">{formatCurrency(pracTotal)}</div>
                                </div>
                            </div>
                          </div>
                        )}
                      </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        // ... (Global View Remains Unchanged)
        <div className="animate-in slide-in-from-bottom-4 duration-300">
           
           {/* NEW: YEAR-TO-DATE ACCUMULATOR CARD */}
           <div className="bg-gradient-to-br from-[#1e293b] to-[#0f172a] rounded-2xl p-6 shadow-xl mb-8 relative overflow-hidden text-white border border-gray-700">
             <div className="absolute top-0 right-0 p-8 opacity-5"><PieChart size={180} /></div>
             
             <div className="flex justify-between items-end mb-6 relative z-10">
               <div>
                 <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-300 mb-1">
                    <Calculator size={14}/> Acumulado Anual (YTD)
                 </div>
                 <h2 className="text-3xl md:text-4xl font-black text-white">
                   {formatCurrency(ytdStats.accumulatedTotal)}
                 </h2>
                 <p className="text-xs text-gray-400 mt-1 font-medium">
                   Enero - {months[selectedMonth]} {selectedYear} • Todas las sucursales
                 </p>
               </div>
               <div className="hidden md:block">
                 <div className="bg-white/10 backdrop-blur-sm px-4 py-2 rounded-lg text-xs font-bold border border-white/10">
                    GRAN TOTAL GESTIONADO
                 </div>
               </div>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative z-10">
                <div className="bg-white/5 rounded-lg p-3 border border-white/10 backdrop-blur-sm">
                   <div className="text-[10px] text-emerald-400 font-bold uppercase mb-1">Operacional Incurrido</div>
                   <div className="text-xl font-bold">{formatCurrency(ytdStats.accumulatedOperational)}</div>
                   <div className="text-[9px] text-gray-500">Cursos + Multas Pagadas</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3 border border-white/10 backdrop-blur-sm">
                   <div className="text-[10px] text-purple-400 font-bold uppercase mb-1">Refuerzos (Extras)</div>
                   <div className="text-xl font-bold">{formatCurrency(ytdStats.accumulatedExtra)}</div>
                   <div className="text-[9px] text-gray-500">Ingresos Adicionales Pagados</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3 border border-red-500/30 backdrop-blur-sm relative overflow-hidden">
                   <div className="absolute inset-0 bg-red-500/5"></div>
                   <div className="relative z-10">
                     <div className="text-[10px] text-red-400 font-bold uppercase mb-1">Deuda Inasistencia</div>
                     <div className="text-xl font-bold text-red-300">{formatCurrency(ytdStats.accumulatedDebt)}</div>
                     <div className="text-[9px] text-red-300/60">Costo Pendiente de Cobro</div>
                   </div>
                </div>
             </div>
           </div>

           {/* GLOBAL SUMMARY CARDS (MONTHLY) */}
           <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
              <Calendar size={14}/> Resumen Mensual ({months[selectedMonth]} {selectedYear})
           </h3>
           
           <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
             {/* Grand Total */}
             <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col justify-between relative overflow-hidden border border-gray-200">
                <div className="absolute top-0 right-0 p-4 opacity-5"><Globe size={100} /></div>
                <div>
                  <p className="text-gray-400 text-xs font-bold uppercase tracking-widest mb-1">Ingreso Global Mes</p>
                  <h3 className="text-3xl font-black text-brand-dark mb-2">{formatCurrency(globalStats.grandTotal)}</h3>
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 bg-emerald-50 w-fit px-3 py-1 rounded-full border border-emerald-100">
                    <TrendingUp size={14} /> Consolidado Mensual
                  </div>
                </div>
             </div>

             {/* Sim Total */}
             <div className="bg-white border border-indigo-100 p-6 rounded-2xl shadow-sm flex flex-col justify-center relative overflow-hidden">
                <div className="absolute right-0 bottom-0 p-4 opacity-5"><MonitorPlay size={80} className="text-indigo-900" /></div>
                <p className="text-indigo-500 text-xs font-bold uppercase tracking-widest mb-1">Total Simulación Mes</p>
                <h3 className="text-2xl md:text-3xl font-extrabold text-indigo-900">{formatCurrency(globalStats.simTotal)}</h3>
                <div className="h-1.5 w-20 bg-indigo-200 rounded-full mt-3">
                   <div className="h-1.5 bg-indigo-500 rounded-full" style={{ width: `${(globalStats.simTotal / (globalStats.grandTotal || 1)) * 100}%` }}></div>
                </div>
             </div>

             {/* Practice Total */}
             <div className="bg-white border border-orange-100 p-6 rounded-2xl shadow-sm flex flex-col justify-center relative overflow-hidden">
                <div className="absolute right-0 bottom-0 p-4 opacity-5"><Tractor size={80} className="text-orange-900" /></div>
                <p className="text-orange-500 text-xs font-bold uppercase tracking-widest mb-1">Total Práctica Mes</p>
                <h3 className="text-2xl md:text-3xl font-extrabold text-orange-900">{formatCurrency(globalStats.practiceTotal)}</h3>
                <div className="h-1.5 w-20 bg-orange-200 rounded-full mt-3">
                   <div className="h-1.5 bg-orange-500 rounded-full" style={{ width: `${(globalStats.practiceTotal / (globalStats.grandTotal || 1)) * 100}%` }}></div>
                </div>
             </div>
           </div>

           {/* HISTORICAL TREND CHART */}
           <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm mb-8">
              <h3 className="text-lg font-bold text-brand-dark mb-6 flex items-center gap-2">
                 <BarChart3 className="text-brand-green" /> Tendencia de Ingresos (Últimos 6 Meses)
              </h3>
              
              <div className="h-48 md:h-64 flex items-end justify-between gap-2 md:gap-4 pb-2 border-b border-gray-100">
                 {trendStats.map((stat, index) => {
                   const isCurrent = index === trendStats.length - 1;
                   const prevStat = index > 0 ? trendStats[index-1] : null;
                   const growth = prevStat && prevStat.grandTotal > 0 
                                  ? ((stat.grandTotal - prevStat.grandTotal) / prevStat.grandTotal) * 100 
                                  : 0;
                   
                   const heightPercent = Math.max(10, (stat.grandTotal / Math.max(...trendStats.map(t => t.grandTotal), 100000)) * 100);
                   
                   return (
                     <div key={index} className="flex-1 flex flex-col items-center gap-2 group relative">
                        <div className="absolute -top-10 bg-brand-dark text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
                           {formatCurrency(stat.grandTotal)}
                        </div>
                        
                        <div 
                          className={`w-full max-w-[40px] md:max-w-[60px] rounded-t-lg transition-all duration-500 relative ${isCurrent ? 'bg-brand-green' : 'bg-gray-200 hover:bg-gray-300'}`}
                          style={{ height: `${heightPercent}%` }}
                        >
                           {index > 0 && (
                              <div className={`absolute -top-6 left-1/2 -translate-x-1/2 text-[9px] font-bold flex items-center ${growth >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                                {growth >= 0 ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                                {Math.abs(growth).toFixed(0)}%
                              </div>
                           )}
                        </div>

                        <div className="text-center">
                           <div className={`text-xs font-bold uppercase ${isCurrent ? 'text-brand-green' : 'text-gray-400'}`}>{stat.monthName}</div>
                           <div className="text-[9px] text-gray-300 hidden md:block">{stat.fullDate.getFullYear()}</div>
                        </div>
                     </div>
                   )
                 })}
              </div>
           </div>

           {/* BRANCH BREAKDOWN TABLE */}
           <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
             <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                <h3 className="text-lg font-bold text-brand-dark flex items-center gap-2"><LayoutGrid size={18} /> Desglose por Sucursal</h3>
                <span className="text-xs font-bold text-gray-400 uppercase">Periodo: {months[selectedMonth]} {selectedYear}</span>
             </div>
             
             <div className="overflow-x-auto">
               <table className="w-full text-sm text-left">
                 <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold">
                   <tr>
                     <th className="px-4 py-3">Sucursal</th>
                     <th className="px-4 py-3 text-center">Simulación</th>
                     <th className="px-4 py-3 text-right text-indigo-700 bg-indigo-50/30">Ingreso Sim</th>
                     <th className="px-4 py-3 text-center">Práctica</th>
                     <th className="px-4 py-3 text-right text-orange-700 bg-orange-50/30">Ingreso Prac</th>
                     <th className="px-4 py-3 text-right bg-gray-100 text-brand-dark">TOTAL</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-gray-100">
                    {BRANCH_OFFICES.map(branch => {
                      const data = globalStats.branchBreakdown[branch];
                      const total = data.simIncome + data.pracIncome;
                      const hasActivity = total > 0;
                      const Icon = BRANCH_METADATA[branch]?.icon || MapPin;
                      const color = BRANCH_METADATA[branch]?.color;
                      
                      return (
                        <tr key={branch} className="hover:bg-gray-50 transition-colors">
                           <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                 <div className={`p-1.5 rounded-md bg-gray-50 ${hasActivity ? color : 'text-gray-300'}`}><Icon size={16} /></div>
                                 <span className={`font-bold ${hasActivity ? 'text-gray-700' : 'text-gray-400'}`}>{branch}</span>
                              </div>
                           </td>
                           <td className="px-4 py-3 text-center font-mono text-gray-600">
                              {data.simHours > 0 ? `${data.simHours}h` : '-'}
                           </td>
                           <td className="px-4 py-3 text-right font-bold text-indigo-700 bg-indigo-50/10">
                              {data.simIncome > 0 ? formatCurrency(data.simIncome) : '-'}
                           </td>
                           <td className="px-4 py-3 text-center font-mono text-gray-600">
                              {data.pracHours > 0 ? `${data.pracHours}h` : '-'}
                           </td>
                           <td className="px-4 py-3 text-right font-bold text-orange-700 bg-orange-50/10">
                              {data.pracIncome > 0 ? formatCurrency(data.pracIncome) : '-'}
                           </td>
                           <td className="px-4 py-3 text-right font-black text-brand-dark bg-gray-50/50">
                              {total > 0 ? formatCurrency(total) : <span className="text-gray-300">-</span>}
                           </td>
                        </tr>
                      )
                    })}
                 </tbody>
                 <tfoot className="bg-gray-100 font-bold text-brand-dark border-t-2 border-gray-200">
                    <tr>
                       <td className="px-4 py-3 uppercase text-xs">Totales Corporativos</td>
                       <td className="px-4 py-3 text-center">{Object.values(globalStats.branchBreakdown).reduce((a, b: any) => a + b.simHours, 0)}h</td>
                       <td className="px-4 py-3 text-right text-indigo-800">{formatCurrency(globalStats.simTotal)}</td>
                       <td className="px-4 py-3 text-center">{Object.values(globalStats.branchBreakdown).reduce((a, b: any) => a + b.pracHours, 0)}h</td>
                       <td className="px-4 py-3 text-right text-orange-800">{formatCurrency(globalStats.practiceTotal)}</td>
                       <td className="px-4 py-3 text-right text-base">{formatCurrency(globalStats.grandTotal)}</td>
                    </tr>
                 </tfoot>
               </table>
             </div>
           </div>
        </div>
      )}

      {currentUser.role === 'visitor' && (
        <div className="mt-8 bg-amber-50 border border-amber-100 rounded-lg p-4 flex items-center gap-3 text-xs text-amber-800 animate-in fade-in">
          <Lock size={16} /> <span>Estás en <strong>Modo Visita</strong>. Edición deshabilitada.</span>
        </div>
      )}
    </div>
  );
};
