
import React, { useState, useMemo } from 'react';
import { Appointment, User } from '../types';
import { Search, FileText, Download, ChevronDown, ChevronUp, Calendar, Tractor, MonitorPlay, CheckCircle, AlertTriangle, DollarSign, Printer, X, User as UserIcon, MapPin, Phone, Mail, Award, Clock, Smile, Frown, History } from 'lucide-react';
import { format } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import { BRANCH_OFFICES, MACHINE_STYLES } from '../constants';

interface StudentListPanelProps {
  appointments: Appointment[];
  currentUser: User;
}

export const StudentListPanel: React.FC<StudentListPanelProps> = ({ appointments, currentUser }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [branchFilter, setBranchFilter] = useState<string>(currentUser.branch || 'Todas');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  
  // Estado para el modal de detalle
  const [selectedStudent, setSelectedStudent] = useState<Appointment | null>(null);

  // Filtrar y Ordenar
  const filteredList = useMemo(() => {
    let list = [...appointments];

    // 1. Filtro Sucursal (si aplica)
    if (branchFilter !== 'Todas') {
        list = list.filter(a => a.branch === branchFilter);
    }

    // 2. Búsqueda Texto
    if (searchTerm.trim()) {
        const lowerTerm = searchTerm.toLowerCase();
        list = list.filter(a => 
            (a.studentName && a.studentName.toLowerCase().includes(lowerTerm)) ||
            (a.bookId && a.bookId.toLowerCase().includes(lowerTerm)) ||
            (a.machine && a.machine.toLowerCase().includes(lowerTerm))
        );
    }

    // 3. Ordenar por Fecha
    list.sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
    });

    return list;
  }, [appointments, searchTerm, branchFilter, sortOrder]);

  // Exportar Lista Completa
  const handleExportListPDF = () => {
    const doc = new jsPDF('l', 'mm', 'a4');
    
    doc.setFontSize(18);
    doc.text("REGISTRO HISTÓRICO DE ALUMNOS", 14, 20);
    
    doc.setFontSize(10);
    doc.text(`Fecha Emisión: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, 14, 28);
    doc.text(`Filtro Sucursal: ${branchFilter}`, 14, 33);
    doc.text(`Total Registros: ${filteredList.length}`, 14, 38);

    const tableBody = filteredList.map(a => [
        a.date,
        a.studentName,
        currentUser.role === 'visitor' ? 'XXX-X' : a.bookId,
        a.machine,
        `${a.simulationHours || 0}h Sim / ${a.practiceHours || 0}h Prac`,
        a.status === 'completed' ? 'OK' : 'Pendiente',
        a.notes || '-'
    ]);

    autoTable(doc, {
        startY: 45,
        head: [['Fecha', 'Alumno', 'RUT', 'Máquina', 'Horas', 'Estado', 'Notas']],
        body: tableBody,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [139, 189, 38], textColor: 255 }
    });

    doc.save(`Registro_Alumnos_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  // Imprimir Ficha Individual (CORRECTED FULL PAGE)
  const handlePrintSingleCard = async () => {
    const element = document.getElementById('student-detail-card');
    if (!element || !selectedStudent) return;

    try {
        // 1. Prepare element for full capture (remove scroll, expand height)
        const originalOverflow = element.style.overflow;
        const originalHeight = element.style.height;
        element.style.overflow = 'visible';
        element.style.height = 'auto';

        // 2. Capture
        const canvas = await html2canvas(element, { 
            scale: 2, 
            backgroundColor: '#ffffff',
            logging: false,
            useCORS: true,
            windowWidth: element.scrollWidth,
            windowHeight: element.scrollHeight
        });

        // 3. Restore styles
        element.style.overflow = originalOverflow;
        element.style.height = originalHeight;
        
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'letter'); // Letter format
        
        const pdfWidth = pdf.internal.pageSize.getWidth(); 
        const pdfHeight = pdf.internal.pageSize.getHeight();
        
        const imgProps = pdf.getImageProperties(imgData);
        const imgHeight = (imgProps.height * pdfWidth) / imgProps.width;
        
        // Split into pages if too long, otherwise single page
        if (imgHeight <= pdfHeight) {
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, imgHeight);
        } else {
            // Simple scaling to fit one page if requested, or multi-page
            // For this use case, usually fitting to one page is preferred or simply top-aligning
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, imgHeight);
        }
        
        pdf.save(`Ficha_${selectedStudent.studentName.replace(/\s+/g, '_')}.pdf`);
    } catch (error) {
        console.error("Error generando PDF", error);
        alert("Error al generar el PDF de la ficha.");
    }
  };

  const getEvaluationColor = (grade: number) => {
      if (!grade) return 'text-gray-400';
      if (grade >= 80) return 'text-emerald-600'; // Pass
      return 'text-red-500'; // Fail
  };

  const isPassing = (grade: number) => grade >= 80;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 animate-in fade-in h-full flex flex-col relative">
        
        {/* Header */}
        <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-slate-50 to-white flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
                <h2 className="text-2xl font-bold text-brand-dark flex items-center gap-2">
                    <FileText className="text-brand-green"/> Registro de Alumnos
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                    Historial completo de prácticas y simulaciones.
                </p>
            </div>

            <div className="flex flex-wrap gap-2 items-center">
                <button onClick={handleExportListPDF} className="flex items-center gap-2 bg-brand-dark text-white px-4 py-2 rounded-lg font-bold text-xs hover:bg-slate-800 transition-colors shadow-md">
                    <Download size={16}/> Exportar Lista PDF
                </button>
            </div>
        </div>

        {/* Toolbar */}
        <div className="p-4 bg-gray-50 border-b border-gray-200 flex flex-col md:flex-row gap-4 items-center">
            <div className="relative w-full md:w-96">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                <input 
                    type="text" 
                    placeholder="Buscar por Nombre, RUT o Máquina..." 
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-green/50 text-sm"
                />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
                <span className="text-xs font-bold text-gray-500">Sucursal:</span>
                <select 
                    value={branchFilter} 
                    onChange={e => setBranchFilter(e.target.value)}
                    className="p-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-green/50"
                >
                    <option value="Todas">Todas</option>
                    {BRANCH_OFFICES.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
            </div>

            <div className="flex-1 flex justify-end">
                 <button 
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                    className="flex items-center gap-1 text-xs font-bold text-gray-600 hover:bg-gray-200 px-3 py-1.5 rounded transition-colors"
                 >
                     Ordenar Fecha {sortOrder === 'asc' ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}
                 </button>
            </div>
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-auto p-0">
            <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100 sticky top-0 z-10 text-xs uppercase font-bold text-gray-500 shadow-sm">
                    <tr>
                        <th className="px-6 py-3">Fecha / Hora</th>
                        <th className="px-6 py-3">Alumno</th>
                        <th className="px-6 py-3">Máquina</th>
                        <th className="px-6 py-3 text-center">Horas</th>
                        <th className="px-6 py-3 text-center">Evaluación</th>
                        <th className="px-6 py-3">Estado</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                    {filteredList.length === 0 ? (
                        <tr>
                            <td colSpan={6} className="px-6 py-10 text-center text-gray-400">
                                No se encontraron registros que coincidan con la búsqueda.
                            </td>
                        </tr>
                    ) : (
                        filteredList.map(appt => (
                            <tr 
                                key={appt.id} 
                                className="hover:bg-blue-50/50 transition-colors cursor-pointer group"
                                onClick={() => setSelectedStudent(appt)}
                            >
                                <td className="px-6 py-4 group-hover:text-blue-700">
                                    <div className="flex items-center gap-2 font-bold text-gray-700">
                                        <Calendar size={14} className="text-gray-400 group-hover:text-blue-500"/> {appt.date}
                                    </div>
                                    <div className="text-xs text-gray-400 pl-6">{appt.time}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="font-bold text-brand-dark group-hover:text-blue-800 group-hover:underline decoration-blue-300 underline-offset-2">{appt.studentName}</div>
                                    <div className="text-xs font-mono text-gray-500">{currentUser.role === 'visitor' ? '●●●●●●●-●' : appt.bookId}</div>
                                    {appt.phoneNumber && <div className="text-[10px] text-blue-600">{appt.phoneNumber}</div>}
                                </td>
                                <td className="px-6 py-4">
                                    <span className="px-2 py-1 bg-gray-100 rounded border border-gray-200 text-xs font-bold text-gray-700">
                                        {appt.machine}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col gap-1">
                                        {(appt.simulationHours || 0) > 0 && (
                                            <div className="flex items-center gap-1 text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded w-fit mx-auto">
                                                <MonitorPlay size={12}/> {appt.simulationHours}h
                                            </div>
                                        )}
                                        {(appt.practiceHours || 0) > 0 && (
                                            <div className="flex items-center gap-1 text-xs text-orange-600 bg-orange-50 px-2 py-0.5 rounded w-fit mx-auto">
                                                <Tractor size={12}/> {appt.practiceHours}h
                                            </div>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    {(appt.gradeSimulation || appt.gradeField) ? (
                                        <div className="flex flex-col gap-1 items-center">
                                            {appt.gradeSimulation && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border flex items-center gap-1 bg-blue-50 text-blue-800 border-blue-200`}>Sim: {appt.gradeSimulation}%</span>}
                                            {appt.gradeField && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border flex items-center gap-1 bg-orange-50 text-orange-800 border-orange-200`}>Prac: {appt.gradeField}%</span>}
                                        </div>
                                    ) : (
                                        <span className="text-gray-300 text-xs">-</span>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-2">
                                        {appt.status === 'completed' && <CheckCircle size={16} className="text-emerald-500"/>}
                                        {appt.hoursLost && !appt.finePaid && <AlertTriangle size={16} className="text-red-500"/>}
                                        {appt.hoursLost && appt.finePaid && <DollarSign size={16} className="text-emerald-600"/>}
                                        
                                        <span className={`text-xs font-bold uppercase ${appt.status === 'completed' ? 'text-emerald-700' : 'text-gray-500'}`}>
                                            {appt.status === 'completed' ? 'Completado' : (appt.hoursLost ? 'Inasistencia' : 'Pendiente')}
                                        </span>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
        
        <div className="p-4 border-t border-gray-200 bg-gray-50 text-xs text-gray-500 flex justify-between items-center">
             <span>Mostrando {filteredList.length} registros</span>
             <span>INACEX Agenda Digital</span>
        </div>

        {/* MODAL FICHA ALUMNO */}
        {selectedStudent && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-center items-center p-4 animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[95vh]">
                    
                    {/* Modal Header */}
                    <div className="bg-brand-dark text-white p-4 flex justify-between items-center shrink-0">
                        <h3 className="text-lg font-bold flex items-center gap-2">
                            <FileText size={20} className="text-brand-green"/> Ficha del Alumno
                        </h3>
                        <button onClick={() => setSelectedStudent(null)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                            <X size={20} />
                        </button>
                    </div>

                    {/* Modal Toolbar */}
                    <div className="bg-gray-50 p-3 border-b border-gray-200 flex justify-end shrink-0">
                        <button 
                            onClick={handlePrintSingleCard}
                            className="flex items-center gap-2 bg-white text-brand-dark border border-gray-300 px-4 py-2 rounded-lg text-sm font-bold hover:bg-gray-100 transition-colors shadow-sm"
                        >
                            <Printer size={16}/> Descargar Ficha PDF
                        </button>
                    </div>

                    {/* Printable Area (Carta Width approx 800px on screen) */}
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-white" id="student-detail-card">
                        {/* Branding Header in Print */}
                        <div className="flex justify-between items-end mb-8 border-b-4 border-brand-green pb-4">
                            <div>
                                <h1 className="text-3xl font-black text-brand-dark uppercase tracking-tight">Ficha Técnica</h1>
                                <p className="text-gray-500 text-sm font-medium">Registro de Agenda Digital Operacional</p>
                            </div>
                            <div className="text-right">
                                <div className="text-xl font-black text-brand-green uppercase tracking-wider">INACEX</div>
                                <div className="text-sm text-gray-500 uppercase font-bold">{selectedStudent.branch}</div>
                            </div>
                        </div>

                        {/* Student Info */}
                        <div className="grid grid-cols-2 gap-8 mb-8">
                            <div className="bg-slate-50 p-5 rounded-xl border border-slate-100">
                                <div className="text-xs font-bold text-slate-400 uppercase mb-2 flex items-center gap-1"><UserIcon size={12}/> Datos del Alumno</div>
                                <div className="text-xl font-black text-slate-800 uppercase leading-tight mb-2">{selectedStudent.studentName}</div>
                                <div className="font-mono text-base text-slate-600 bg-white inline-block px-3 py-1 rounded border border-slate-200 font-bold">
                                    {currentUser.role === 'visitor' ? 'XXX.XXX.XXX-X' : selectedStudent.bookId}
                                </div>
                            </div>
                            <div className="bg-slate-50 p-5 rounded-xl border border-slate-100 space-y-3">
                                <div className="text-xs font-bold text-slate-400 uppercase mb-2 flex items-center gap-1"><Phone size={12}/> Información de Contacto</div>
                                <div className="text-base font-bold text-slate-700 flex items-center gap-2">
                                    <Phone size={16} className="text-brand-green"/> {selectedStudent.phoneNumber}
                                </div>
                                {selectedStudent.email && (
                                    <div className="text-base font-medium text-slate-600 flex items-center gap-2 truncate">
                                        <Mail size={16} className="text-brand-green"/> {selectedStudent.email}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Machine & Schedule */}
                        <div className="mb-10">
                             <div className="flex items-center gap-2 mb-4">
                                 <div className="h-px bg-gray-200 flex-1"></div>
                                 <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Detalle Operacional</span>
                                 <div className="h-px bg-gray-200 flex-1"></div>
                             </div>
                             
                             <div className={`p-6 rounded-xl border-l-8 ${MACHINE_STYLES[selectedStudent.machine]?.bg || 'bg-gray-50'} ${MACHINE_STYLES[selectedStudent.machine]?.border || 'border-gray-200'} mb-4 shadow-sm`}>
                                 <div className="flex justify-between items-start mb-6">
                                     <div>
                                         <span className="text-xs font-bold uppercase opacity-60 mb-1 block">Maquinaria Asignada</span>
                                         <h2 className="text-2xl font-black uppercase text-brand-dark tracking-tight">{selectedStudent.machine}</h2>
                                     </div>
                                     <div className="text-right">
                                         <span className="text-xs font-bold uppercase opacity-60 mb-1 block">Fecha de Actividad</span>
                                         <div className="flex items-center gap-2 justify-end text-xl font-bold text-brand-dark">
                                             <Calendar size={20} className="text-brand-green"/> {selectedStudent.date}
                                         </div>
                                         <div className="text-base text-gray-500 flex items-center justify-end gap-1 mt-1 font-medium">
                                             <Clock size={16}/> Inicio: {selectedStudent.time}
                                         </div>
                                     </div>
                                 </div>

                                 <div className="grid grid-cols-2 gap-6">
                                     {selectedStudent.simulationHours ? (
                                         <div className="bg-white/80 p-4 rounded-lg border border-indigo-100 shadow-sm">
                                             <div className="text-xs font-black text-indigo-800 uppercase mb-2 flex items-center gap-2 tracking-wider"><MonitorPlay size={14}/> Simulación</div>
                                             <div className="text-2xl font-bold text-gray-800">{selectedStudent.simulationHours} <span className="text-sm font-normal text-gray-500">horas</span></div>
                                         </div>
                                     ) : <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 opacity-50 flex items-center justify-center text-sm font-bold text-gray-400">Sin Simulación</div>}
                                     
                                     {selectedStudent.practiceHours ? (
                                         <div className="bg-white/80 p-4 rounded-lg border border-orange-100 shadow-sm">
                                             <div className="text-xs font-black text-orange-800 uppercase mb-2 flex items-center gap-2 tracking-wider"><Tractor size={14}/> Práctica</div>
                                             <div className="text-2xl font-bold text-gray-800">{selectedStudent.practiceHours} <span className="text-sm font-normal text-gray-500">horas</span></div>
                                         </div>
                                     ) : <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 opacity-50 flex items-center justify-center text-sm font-bold text-gray-400">Sin Práctica</div>}
                                 </div>
                             </div>
                        </div>

                        {/* Grades - Distinct Colors & Faces */}
                        <div className="mb-10">
                            <div className="flex items-center gap-2 mb-4">
                                 <div className="h-px bg-gray-200 flex-1"></div>
                                 <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Evaluación y Estado Final</span>
                                 <div className="h-px bg-gray-200 flex-1"></div>
                             </div>
                            
                            <div className="flex gap-6 justify-center">
                                 {/* SIM GRADE (BLUE BOX) */}
                                 {selectedStudent.gradeSimulation && (
                                     <div className="flex flex-col items-center p-5 bg-blue-50 rounded-2xl border-2 border-blue-200 shadow-sm min-w-[160px] animate-in zoom-in">
                                         <span className="text-xs font-black text-blue-600 uppercase mb-2 tracking-wider">Nota Simulación</span>
                                         <div className="flex items-center gap-2">
                                            <span className={`text-5xl font-black ${getEvaluationColor(Number(selectedStudent.gradeSimulation))}`}>
                                                {selectedStudent.gradeSimulation}
                                            </span>
                                            {isPassing(Number(selectedStudent.gradeSimulation)) ? <Smile size={40} className="text-emerald-500"/> : <Frown size={40} className="text-red-500"/>}
                                         </div>
                                         <span className="text-[10px] font-bold uppercase mt-2 text-gray-500">{isPassing(Number(selectedStudent.gradeSimulation)) ? 'APROBADO' : 'REPROBADO'}</span>
                                     </div>
                                 )}

                                 {/* PRACTICE GRADE (ORANGE BOX) */}
                                 {selectedStudent.gradeField && (
                                     <div className="flex flex-col items-center p-5 bg-orange-50 rounded-2xl border-2 border-orange-200 shadow-sm min-w-[160px] animate-in zoom-in delay-75">
                                         <span className="text-xs font-black text-orange-600 uppercase mb-2 tracking-wider">Nota Terreno</span>
                                         <div className="flex items-center gap-2">
                                            <span className={`text-5xl font-black ${getEvaluationColor(Number(selectedStudent.gradeField))}`}>
                                                {selectedStudent.gradeField}
                                            </span>
                                            {isPassing(Number(selectedStudent.gradeField)) ? <Smile size={40} className="text-emerald-500"/> : <Frown size={40} className="text-red-500"/>}
                                         </div>
                                         <span className="text-[10px] font-bold uppercase mt-2 text-gray-500">{isPassing(Number(selectedStudent.gradeField)) ? 'APROBADO' : 'REPROBADO'}</span>
                                     </div>
                                 )}

                                 {!selectedStudent.gradeSimulation && !selectedStudent.gradeField && (
                                     <div className="text-base text-gray-400 italic py-6 bg-gray-50 w-full text-center rounded-xl border border-dashed border-gray-300">
                                         No se han registrado calificaciones para este alumno.
                                     </div>
                                 )}
                            </div>
                        </div>

                        {/* Notes */}
                        {selectedStudent.notes && (
                            <div className="bg-yellow-50 p-5 rounded-xl border border-yellow-200 shadow-sm mb-8">
                                <h4 className="text-xs font-bold text-yellow-700 uppercase mb-2 flex items-center gap-2"><FileText size={14}/> Observaciones</h4>
                                <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{selectedStudent.notes}</p>
                            </div>
                        )}

                        {/* History Log */}
                        {selectedStudent.history && selectedStudent.history.length > 0 && (
                            <div className="mb-10">
                                <div className="flex items-center gap-2 mb-4">
                                     <div className="h-px bg-gray-200 flex-1"></div>
                                     <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Historial de Cambios</span>
                                     <div className="h-px bg-gray-200 flex-1"></div>
                                 </div>
                                 <div className="bg-gray-50 rounded-xl border border-gray-100 p-4 space-y-2">
                                     {selectedStudent.history.map((log, idx) => (
                                         <div key={idx} className="flex justify-between items-center text-xs text-gray-600 border-b border-gray-200 pb-2 last:border-0 last:pb-0">
                                             <div className="flex items-center gap-2">
                                                 <History size={12} className="text-gray-400"/>
                                                 <span className="font-bold">{log.reason}</span>
                                             </div>
                                             <div className="text-right">
                                                 <span className="block text-[10px] text-gray-400">{format(new Date(log.recordedAt), 'dd/MM/yy HH:mm')}</span>
                                                 <span className="block font-medium text-brand-dark">{log.modifiedByName || 'Usuario'}</span>
                                             </div>
                                         </div>
                                     ))}
                                 </div>
                            </div>
                        )}

                        {/* Footer Info */}
                        <div className="mt-8 pt-6 border-t border-gray-100 flex justify-between items-center text-[10px] text-gray-400 uppercase font-medium">
                            <div>
                                <span>Generado por: {currentUser.fullName}</span>
                            </div>
                            <div>
                                <span>ID: {selectedStudent.id.slice(0,8)} • {format(new Date(), 'dd/MM/yyyy HH:mm')}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};
