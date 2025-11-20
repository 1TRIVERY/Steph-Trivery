
import React, { useState, useEffect, useMemo } from 'react';
import { format, isBefore, startOfDay, parseISO, isAfter, addMinutes } from 'date-fns';
import { es } from 'date-fns/locale';
import { X, Plus, Edit2, Trash2, Save, User as UserIcon, MonitorPlay, Tractor, CheckCircle, Calendar as CalendarIcon, ChevronDown, Printer, CheckSquare, MessageSquare, Mail, AlertOctagon, DollarSign, Smile, Frown, Send, Copy, Filter, Check, Circle, AlertTriangle, Clock, Info, Settings } from 'lucide-react';
import { Appointment, AppointmentStatus, User } from '../types';
import { MACHINE_TYPES, MACHINE_CONFIG, MACHINE_STYLES, BRANCH_OFFICES, DAILY_MAX_HOURS, WORK_START_HOUR, WORK_END_HOUR } from '../constants';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface DayPanelProps {
  date: Date;
  appointments: Appointment[];
  onClose: () => void;
  onAdd: (appt: Appointment) => void;
  onUpdate: (appt: Appointment) => void;
  onDelete: (id: string) => void;
  onMarkAllComplete: () => void;
  currentUser: User;
  onTriggerAnimation: (type: 'angry' | 'rolling' | 'sad' | 'cool') => void;
}

export const DayPanel: React.FC<DayPanelProps> = ({
  date,
  appointments,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
  onMarkAllComplete,
  currentUser,
  onTriggerAnimation
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  
  // Branch Simulator Config State (Persistent)
  const [enableSecondSimulator, setEnableSecondSimulator] = useState(() => {
    const saved = localStorage.getItem('operadorpro_enable_sim2');
    return saved === 'true';
  });

  useEffect(() => {
    localStorage.setItem('operadorpro_enable_sim2', String(enableSecondSimulator));
  }, [enableSecondSimulator]);

  // Confirmation Modal State
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [apptToConfirm, setApptToConfirm] = useState<Appointment | null>(null);
  const [confirmNote, setConfirmNote] = useState('');

  // Internal Filters
  const [internalMachineFilter, setInternalMachineFilter] = useState('Todas');
  const [internalStatusFilter, setInternalStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [internalActivityFilter, setInternalActivityFilter] = useState<'all' | 'sim' | 'prac'>('all'); 
  const [openRescheduleMenuId, setOpenRescheduleMenuId] = useState<string | null>(null);

  // PDF Config
  const [pdfBranch, setPdfBranch] = useState<string>(currentUser.branch || BRANCH_OFFICES[7]);
  const [pdfMachineFilter, setPdfMachineFilter] = useState<string>('Todas');
  const [pdfInstructor, setPdfInstructor] = useState('');

  // Email Config
  const [emailTemplate, setEmailTemplate] = useState(`Estimado/a alumno/a,

Le recordamos su compromiso académico de práctica/simulación.

📅 Fecha: {{fecha}}
⏰ Hora: {{hora}}
🚜 Máquina: {{maquina}}

🛑 REQUISITOS DE SEGURIDAD OBLIGATORIOS:
1. Zapatos de seguridad.
2. Pantalón largo (Jeans).
3. Polera manga larga.

⚠️ Si no cuenta con casco o chaleco reflectante, nosotros se lo facilitamos.

¡Le esperamos!
Atte. Equipo INACEX`);

  // Form State
  const initialFormState: Partial<Appointment> = {
    date: date.toISOString().split('T')[0],
    time: '09:00',
    studentName: '',
    bookId: '',
    phoneNumber: '+56 9 ',
    email: '',
    machine: MACHINE_TYPES[0],
    branch: currentUser.branch || BRANCH_OFFICES[7],
    notes: '',
    status: AppointmentStatus.PENDING,
    simulationHours: 0,
    practiceHours: 0,
    simulationStartTime: '',
    practiceStartTime: '',
    hoursLost: false,
    finePaid: false,
    isExtraHour: false,
    extraHourPaid: false,
    gradeField: '',
    gradeSimulation: '',
    confirmationStatus: 'pending'
  };

  const [formData, setFormData] = useState<Partial<Appointment>>(initialFormState);
  
  const [enableSim, setEnableSim] = useState(false);
  const [enablePrac, setEnablePrac] = useState(false);
  const [separatePracticeDate, setSeparatePracticeDate] = useState(false);
  const [practiceDate, setPracticeDate] = useState('');

  const currentMachineConfig = MACHINE_CONFIG[formData.machine || MACHINE_TYPES[0]] || { simulation: true, practice: true };
  const isMasterUser = currentUser.id === 'master-bler';

  // --- GENERATE 30-MIN INTERVALS FOR 08:00 - 20:00 ---
  const timePresets = useMemo(() => {
    const times = [];
    for (let h = WORK_START_HOUR; h < WORK_END_HOUR; h++) {
        times.push(`${h.toString().padStart(2, '0')}:00`);
        times.push(`${h.toString().padStart(2, '0')}:30`);
    }
    return times;
  }, []);

  const durationOptions = [0, 1, 2, 3, 4, 5, 6, 7, 8];

  // --- LOGIC: RESOURCE AVAILABILITY ---

  const timeToMinutes = (time: string) => {
      const [h, m] = time.split(':').map(Number);
      return h * 60 + m;
  };

  // Helper to calculate total used hours for a specific resource type on a specific date
  const calculateResourceUsage = (targetDate: string, machineType: string) => {
      let sim1UsedMinutes = 0;
      let sim2UsedMinutes = 0;
      let pracUsedMinutes = 0;

      const dayAppts = appointments.filter(a => 
        a.date === targetDate && 
        a.machine === machineType && 
        a.id !== editingId
      );

      dayAppts.forEach(appt => {
          if (appt.practiceHours && appt.practiceHours > 0) {
              pracUsedMinutes += appt.practiceHours * 60;
          }
          if (appt.simulationHours && appt.simulationHours > 0) {
              if (appt.simulatorNumber === 2) {
                  sim2UsedMinutes += appt.simulationHours * 60;
              } else {
                  sim1UsedMinutes += appt.simulationHours * 60;
              }
          }
      });

      return {
          sim1: sim1UsedMinutes / 60,
          sim2: sim2UsedMinutes / 60,
          prac: pracUsedMinutes / 60
      };
  };

  // Check if a specific time block is free for a resource
  // Returns true if available, false if collision or full
  const isSlotAvailable = (
      checkDate: string, 
      checkMachine: string, 
      startTimeStr: string, 
      durationHours: number, 
      resourceType: 'sim1' | 'sim2' | 'prac'
  ) => {
      if (durationHours <= 0) return true;
      
      const checkStartMin = timeToMinutes(startTimeStr);
      const checkEndMin = checkStartMin + (durationHours * 60);
      
      // Boundary check (must end by 20:00)
      if (checkEndMin > WORK_END_HOUR * 60) return false;

      // Filter existing appointments that could overlap
      const potentialOverlaps = appointments.filter(a => 
         a.date === checkDate && 
         a.machine === checkMachine &&
         a.id !== editingId
      );

      for (const appt of potentialOverlaps) {
          let apptStartStr = '';
          let apptDuration = 0;
          let isTargetResource = false;

          if (resourceType === 'prac') {
              if (appt.practiceHours && appt.practiceHours > 0) {
                  apptStartStr = appt.practiceStartTime || appt.time;
                  apptDuration = appt.practiceHours;
                  isTargetResource = true;
              }
          } else {
              // Simulation
              if (appt.simulationHours && appt.simulationHours > 0) {
                  // Determine if this existing appt is on the sim we are checking
                  const apptSimNum = appt.simulatorNumber || 1; 
                  const targetSimNum = resourceType === 'sim2' ? 2 : 1;
                  
                  if (apptSimNum === targetSimNum) {
                      apptStartStr = appt.simulationStartTime || appt.time;
                      apptDuration = appt.simulationHours;
                      isTargetResource = true;
                  }
              }
          }

          if (isTargetResource) {
              const apptStartMin = timeToMinutes(apptStartStr);
              const apptEndMin = apptStartMin + (apptDuration * 60);

              // Check Overlap: (StartA < EndB) and (EndA > StartB)
              if (checkStartMin < apptEndMin && checkEndMin > apptStartMin) {
                  return false; // Collision detected
              }
          }
      }
      return true; // No collision
  };


  // CALCULATE AVAILABLE HOURS FOR UI
  const availabilityStats = useMemo(() => {
      if (!formData.date || !formData.machine) return { sim1Remaining: 0, sim2Remaining: 0, pracRemaining: 0 };
      
      const usage = calculateResourceUsage(formData.date, formData.machine);
      
      return {
          sim1Remaining: Math.max(0, DAILY_MAX_HOURS - usage.sim1),
          sim2Remaining: Math.max(0, DAILY_MAX_HOURS - usage.sim2),
          pracRemaining: Math.max(0, DAILY_MAX_HOURS - usage.prac)
      };
  }, [formData.date, formData.machine, appointments, editingId]);


  // ALERT IF FULL
  useEffect(() => {
      if (showForm && !editingId) {
          const config = MACHINE_CONFIG[formData.machine || MACHINE_TYPES[0]];
          let alertMsg = '';
          
          if (config.simulation && availabilityStats.sim1Remaining <= 0 && (!enableSecondSimulator || availabilityStats.sim2Remaining <= 0)) {
              alertMsg += `• Simulación: AGOTADA (${DAILY_MAX_HOURS} hrs cumplidas)\n`;
          }
          if (config.practice && availabilityStats.pracRemaining <= 0) {
              alertMsg += `• Práctica: AGOTADA (${DAILY_MAX_HOURS} hrs cumplidas)\n`;
          }

          if (alertMsg) {
              setTimeout(() => {
                 alert(`⚠️ JORNADA LABORAL COMPLETA\n\nPara la máquina: ${formData.machine}\nFecha: ${formData.date}\n\n${alertMsg}\nNo quedan horas laborales disponibles este día.`);
              }, 300);
          }
      }
  }, [availabilityStats, showForm, editingId, formData.machine, formData.date, enableSecondSimulator]);


  useEffect(() => {
      if (!editingId) {
          const config = MACHINE_CONFIG[formData.machine || MACHINE_TYPES[0]];
          if (config) {
            setEnableSim(config.simulation);
            setEnablePrac(config.practice);
          }
      }
  }, [formData.machine, editingId]);

  useEffect(() => {
      if (editingId) {
          setEnableSim((formData.simulationHours || 0) > 0);
          setEnablePrac((formData.practiceHours || 0) > 0);
      }
  }, [editingId, formData.simulationHours, formData.practiceHours]);

  const isVisitor = currentUser.role === 'visitor';
  
  const resetForm = () => {
    setFormData({
        ...initialFormState,
        date: date.toISOString().split('T')[0],
        branch: currentUser.branch || BRANCH_OFFICES[7]
    });
    setEditingId(null);
    setEnableSim(true);
    setEnablePrac(true);
    setSeparatePracticeDate(false);
    setPracticeDate('');
  };

  // --- PERMISSIONS ---
  const canEdit = (appt: Appointment) => {
      if (isMasterUser) return true;
      return appt.createdBy === currentUser.id;
  };

  // --- DATE VALIDATION ---
  const today = startOfDay(new Date());
  
  // --- HELPER: PASSING GRADE ---
  const isPassing = (grade?: string) => {
      if (!grade) return false;
      return Number(grade) >= 80;
  };

  // --- ACTION: TOGGLE CONFIRMATION (Modal) ---
  const handleToggleConfirm = (appt: Appointment) => {
      if (isVisitor) return;
      
      if (appt.confirmationStatus === 'confirmed') {
          // Unconfirm
           if (window.confirm("¿Desea quitar la confirmación de asistencia?")) {
               const updated: Appointment = { 
                 ...appt, 
                 confirmationStatus: 'pending', 
                 confirmedAt: undefined, 
                 confirmedBy: undefined,
                 history: [...(appt.history || []), { 
                    date: appt.date, 
                    time: appt.time, 
                    reason: 'Revocar Confirmación', 
                    recordedAt: Date.now(), 
                    modifiedBy: currentUser.id, 
                    modifiedByName: currentUser.fullName 
                 }]
               };
               onUpdate(updated);
           }
      } else {
          // Open Confirmation Modal
          setApptToConfirm(appt);
          setConfirmNote('Confirmado por teléfono'); // Default
          setShowConfirmModal(true);
      }
  };

  const handleFinalizeConfirmation = () => {
      if (!apptToConfirm) return;
      
      if (!confirmNote.trim()) {
          alert("⚠️ La nota de confirmación es OBLIGATORIA.");
          return;
      }

      const now = new Date();
      const updated: Appointment = {
          ...apptToConfirm,
          confirmationStatus: 'confirmed',
          confirmedAt: now.toISOString(),
          confirmedBy: currentUser.fullName,
          notes: (apptToConfirm.notes || '') + `\n[✔ ${format(now, 'dd/MM HH:mm')}]: ${confirmNote}`,
          history: [...(apptToConfirm.history || []), { 
            date: apptToConfirm.date, 
            time: apptToConfirm.time, 
            reason: 'Confirmación Asistencia', 
            recordedAt: Date.now(), 
            modifiedBy: currentUser.id, 
            modifiedByName: currentUser.fullName 
          }]
      };
      
      onUpdate(updated);
      onTriggerAnimation('cool');
      setShowConfirmModal(false);
      setApptToConfirm(null);
      setConfirmNote('');
  };

  // --- ACTION: TOGGLE COMPLETE (Ticket + Confetti) ---
  const handleToggleComplete = (appt: Appointment) => {
      if (!canEdit(appt)) {
          alert("Solo el creador del registro puede modificar el estado.");
          return;
      }

      if (appt.status === AppointmentStatus.COMPLETED) {
          // Reopen task
          if (window.confirm("¿Desea reabrir esta tarea y marcarla como pendiente?")) {
               const updated: Appointment = {
                   ...appt,
                   status: AppointmentStatus.PENDING,
                   history: [...(appt.history || []), { date: appt.date, time: appt.time, reason: 'Reapertura Tarea', recordedAt: Date.now(), modifiedBy: currentUser.id, modifiedByName: currentUser.fullName }]
               };
               onUpdate(updated);
          }
      } else {
          // Complete task
          if (!appt.gradeSimulation && !appt.gradeField && !appt.hoursLost && !appt.isExtraHour) {
            onTriggerAnimation('angry'); 
            alert("⛔ FALTA EVALUACIÓN\n\nDebe ingresar las notas (Simulación o Terreno) antes de marcar como completado.\n\nEdite el registro y agregue la evaluación.");
            return;
          }

          const updated: Appointment = {
               ...appt,
               status: AppointmentStatus.COMPLETED,
               history: [...(appt.history || []), { date: appt.date, time: appt.time, reason: 'Finalización Tarea', recordedAt: Date.now(), modifiedBy: currentUser.id, modifiedByName: currentUser.fullName }]
           };
           onUpdate(updated); 
           onTriggerAnimation('cool'); 
      }
  };

  // --- RESCHEDULE MENU ---
  const handleRescheduleOption = (appt: Appointment, reason: 'Reprobado' | 'Inasistencia' | 'Solicitud' | 'Extra') => {
      setOpenRescheduleMenuId(null);
      let newNotes = appt.notes || '';
      let setLost = false;
      let setExtra = false;

      if (reason === 'Reprobado') { newNotes += ` [Reagendado: Reprobado]`; setExtra = true; onTriggerAnimation('sad'); }
      else if (reason === 'Inasistencia') { newNotes += ` [Reagendado: Inasistencia]`; setLost = true; onTriggerAnimation('angry'); }
      else if (reason === 'Extra') { newNotes += ` [Reagendado: Solicitud Hora Extra]`; setExtra = true; onTriggerAnimation('cool'); }
      else { newNotes += ` [Reagendado: Solicitud Alumno]`; onTriggerAnimation('rolling'); }

      setFormData({ ...appt, notes: newNotes, hoursLost: setLost, isExtraHour: setExtra, finePaid: false, extraHourPaid: false });
      setEditingId(appt.id);
      setShowForm(true);
  };

  // --- EMAIL HANDLER ---
  const handleSendEmail = () => {
      if (!formData.email) return alert("Debe ingresar un correo electrónico.");
      
      let body = emailTemplate;
      body = body.replace('{{fecha}}', formData.date || 'Fecha por definir');
      body = body.replace('{{hora}}', formData.time || 'Hora por definir');
      body = body.replace('{{maquina}}', formData.machine || 'Maquinaria');

      const subject = `Confirmación Agenda INACEX - ${formData.machine}`;
      const mailtoLink = `mailto:${formData.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      
      window.open(mailtoLink, '_blank');
      setShowEmailModal(false);
  };

  // --- SAVE & VALIDATION ---
  const handleSave = () => {
    // 1. Required Fields
    if (!formData.studentName || formData.studentName.length < 3) return alert('⚠️ Ingrese Nombre Completo.');
    if (!formData.bookId || formData.bookId.length < 8) return alert('⚠️ Ingrese un RUT válido.');
    if (!formData.phoneNumber || formData.phoneNumber.length < 8) return alert('⚠️ Ingrese Teléfono de contacto.');
    if (!formData.email || !formData.email.includes('@')) return alert('⚠️ El correo electrónico es OBLIGATORIO.');

    // 2. Block Past Dates for New Entries
    const selectedFormDate = parseISO(formData.date || date.toISOString());
    if (!editingId && isBefore(selectedFormDate, today) && !isMasterUser) {
        onTriggerAnimation('angry');
        alert("⛔ ACCIÓN DENEGADA\n\nNo se puede agendar alumnos en fechas pasadas.");
        return;
    }

    // 3. Validate Hours
    const simHrs = enableSim ? (Number(formData.simulationHours) || 0) : 0;
    const pracHrs = enablePrac ? (Number(formData.practiceHours) || 0) : 0;
    if (simHrs === 0 && pracHrs === 0) return alert("⚠️ Debe asignar horas de Simulación o Práctica.");

    // 4. STRICT DOUBLE BOOKING CHECK FOR STUDENT
    const normalizedRUT = formData.bookId?.toLowerCase().trim();
    let duplicateConflict = false;
    
    // Check same day conflict
    const sameDayConflict = appointments.find(a => {
        if (a.id === editingId) return false;
        if (a.bookId?.toLowerCase().trim() === normalizedRUT) {
             // Check if overlapping time on same day
             if (a.date === formData.date) {
                 const aStart = a.simulationStartTime || a.practiceStartTime || a.time;
                 const newStart = formData.simulationStartTime || formData.practiceStartTime || formData.time;
                 
                 // Very simple check: exact time match or generic overlap
                 // For better UX we allow same day if times don't overlap, but prompt says:
                 // "Que un alumno sea agendado dos veces a la misma hora en cualquier tipo de actividad."
                 if (aStart === newStart) return true;
             }
        }
        return false;
    });

    if (sameDayConflict) {
        onTriggerAnimation('angry');
        alert(`⛔ ALUMNO CONFLICTO\n\nEl alumno ${formData.studentName} ya tiene actividad a las ${sameDayConflict.time}.\nNo se puede agendar dos cosas a la misma hora.`);
        return;
    }

    // 5. RESOURCE AVAILABILITY LOGIC (SIMULATOR 1 vs 2 vs PRACTICE)
    let assignedSimNumber: 1 | 2 | undefined = undefined;
    
    // --- SIMULATION CHECK ---
    if (enableSim && simHrs > 0) {
        const simStart = formData.simulationStartTime;
        if (!simStart) return alert("Seleccione hora de inicio Simulación");

        // Check Daily Limit for Sim 1
        const usage = calculateResourceUsage(formData.date!, formData.machine!);
        
        // Try Sim 1
        let fitsInSim1 = true;
        if (usage.sim1 + simHrs > DAILY_MAX_HOURS) fitsInSim1 = false;
        else if (!isSlotAvailable(formData.date!, formData.machine!, simStart, simHrs, 'sim1')) fitsInSim1 = false;

        if (fitsInSim1) {
            assignedSimNumber = 1;
        } else {
            // Try Sim 2 if enabled
            if (enableSecondSimulator) {
                let fitsInSim2 = true;
                if (usage.sim2 + simHrs > DAILY_MAX_HOURS) fitsInSim2 = false;
                else if (!isSlotAvailable(formData.date!, formData.machine!, simStart, simHrs, 'sim2')) fitsInSim2 = false;
                
                if (fitsInSim2) {
                    assignedSimNumber = 2;
                } else {
                     alert(`⛔ SIN DISPONIBILIDAD SIMULACIÓN\n\nNo hay cupo en Simulador 1 ni Simulador 2 para este horario (${simStart}, ${simHrs} hrs).\nRevise el límite de 8 horas diarias o choques de horario.`);
                     return;
                }
            } else {
                 alert(`⛔ SIN DISPONIBILIDAD SIMULACIÓN\n\nEl Simulador 1 está ocupado o excede las 8 horas diarias.\nIntente otro horario o habilite el 2° Simulador.`);
                 return;
            }
        }
    }

    // --- PRACTICE CHECK ---
    if (enablePrac && pracHrs > 0) {
        const pracStart = formData.practiceStartTime;
        const targetDate = separatePracticeDate && practiceDate ? practiceDate : formData.date!;
        
        if (!pracStart) return alert("Seleccione hora de inicio Práctica");

        const usage = calculateResourceUsage(targetDate, formData.machine!);
        
        if (usage.prac + pracHrs > DAILY_MAX_HOURS) {
             alert(`⛔ LIMITE DIARIO PRÁCTICA\n\nSe exceden las 8 horas diarias de Práctica para el día ${targetDate}.`);
             return;
        }

        if (!isSlotAvailable(targetDate, formData.machine!, pracStart, pracHrs, 'prac')) {
             alert(`⛔ CHOQUE HORARIO PRÁCTICA\n\nEl horario ${pracStart} ya está ocupado para práctica el día ${targetDate}.`);
             return;
        }
    }

    // 6. DETERMINE MAIN TIME DISPLAY
    let mainTime = formData.time || '09:00';
    if (enableSim && formData.simulationStartTime) mainTime = formData.simulationStartTime;
    if (enablePrac && formData.practiceStartTime) {
        if (!enableSim || (formData.practiceStartTime < mainTime)) mainTime = formData.practiceStartTime;
    }

    const baseAppt: Appointment = {
      id: editingId || crypto.randomUUID(),
      date: formData.date!,
      time: mainTime,
      studentName: formData.studentName!,
      bookId: formData.bookId!,
      phoneNumber: formData.phoneNumber!,
      email: formData.email!,
      machine: formData.machine!,
      branch: formData.branch!,
      notes: formData.notes || '',
      status: formData.status || AppointmentStatus.PENDING,
      simulationHours: enableSim ? simHrs : 0,
      practiceHours: (enablePrac && !separatePracticeDate) ? pracHrs : 0,
      simulationStartTime: enableSim ? formData.simulationStartTime : undefined,
      simulatorNumber: assignedSimNumber, // SAVE ASSIGNED SIM
      practiceStartTime: (enablePrac && !separatePracticeDate) ? formData.practiceStartTime : undefined,
      hoursLost: formData.hoursLost || false,
      finePaid: formData.finePaid || false,
      isExtraHour: formData.isExtraHour || false,
      extraHourPaid: formData.extraHourPaid || false,
      gradeField: formData.gradeField || '',
      gradeSimulation: formData.gradeSimulation || '',
      createdBy: editingId ? (formData.createdBy || currentUser.id) : currentUser.id,
      createdByName: editingId ? (formData.createdByName || currentUser.fullName) : currentUser.fullName,
      confirmationStatus: formData.confirmationStatus || 'pending',
      confirmedAt: formData.confirmedAt,
      confirmedBy: formData.confirmedBy,
      history: formData.history || []
    };

    if (editingId) {
        baseAppt.history?.push({
            date: baseAppt.date,
            time: baseAppt.time,
            reason: 'Edición Ficha',
            recordedAt: Date.now(),
            modifiedBy: currentUser.id,
            modifiedByName: currentUser.fullName
        });
        onUpdate(baseAppt);
    } else {
        baseAppt.history = [{ date: baseAppt.date, time: baseAppt.time, reason: 'Creación Ficha', recordedAt: Date.now(), modifiedBy: currentUser.id, modifiedByName: currentUser.fullName }];
        onAdd(baseAppt);
        
        if (enablePrac && separatePracticeDate && practiceDate) {
             // Logic for separate practice needs to re-validate usage? 
             // Since we validated "targetDate" above, it should be safe, but practice appt needs its own ID.
             const practiceAppt = { ...baseAppt, id: crypto.randomUUID(), date: practiceDate, time: formData.practiceStartTime || '09:00', simulationHours: 0, simulationStartTime: undefined, simulatorNumber: undefined, practiceHours: pracHrs, practiceStartTime: formData.practiceStartTime, notes: `(Práctica separada) ${baseAppt.notes}`, history: [] };
             onAdd(practiceAppt);
        }
    }
    
    setShowForm(false);
    resetForm();
  };

  // --- PDF REPORT GENERATION ---
  const handleGenerateActa = async () => {
     try {
        const doc = new jsPDF('p', 'mm', 'a4');
        doc.setFontSize(16); 
        doc.setTextColor(40, 40, 40);
        doc.text("ACTA DE INSTRUCCIÓN Y ASISTENCIA", 105, 20, { align: 'center' });
        
        doc.setFontSize(10);
        doc.setTextColor(80, 80, 80);
        
        doc.setDrawColor(200, 200, 200);
        doc.rect(14, 28, 182, 25);
        
        doc.text(`Fecha: ${format(date, 'dd/MM/yyyy')}`, 20, 36);
        doc.text(`Sucursal: ${pdfBranch}`, 20, 44);
        
        doc.text(`Máquina: ${pdfMachineFilter}`, 100, 36);
        doc.text(`Instructor: ${pdfInstructor || '_______________________'}`, 100, 44);

        const filtered = appointments.filter(a => 
            (pdfMachineFilter === 'Todas' || a.machine === pdfMachineFilter) && 
            a.branch === pdfBranch
        ).sort((a,b) => a.time.localeCompare(b.time));

        if (filtered.length === 0) {
            alert("No hay alumnos para los filtros seleccionados.");
            return;
        }

        const body = filtered.map(a => [
            a.time,
            a.studentName,
            a.bookId || '',
            '',
            '',
            '' 
        ]);

        autoTable(doc, {
            startY: 60,
            head: [['Hora', 'Alumno', 'RUT', 'Firma Alumno', 'Nota', 'Observaciones']],
            body: body,
            theme: 'grid',
            headStyles: { fillColor: [139, 189, 38], textColor: 255, fontSize: 10, fontStyle: 'bold', halign: 'center' },
            bodyStyles: { fontSize: 10, textColor: 50, cellPadding: 4, minCellHeight: 15, valign: 'middle' },
            columnStyles: {
                0: { cellWidth: 20, halign: 'center' },
                1: { cellWidth: 50 },
                2: { cellWidth: 30 },
                3: { cellWidth: 35 },
                4: { cellWidth: 15 },
                5: { cellWidth: 'auto' }
            },
            didParseCell: (data) => {
                if (data.section === 'body') {
                    data.row.height = 20; 
                }
            }
        });

        const finalY = (doc as any).lastAutoTable.finalY + 30;
        if (finalY < 270) {
            doc.line(20, finalY, 80, finalY);
            doc.text("Firma Instructor", 50, finalY + 5, { align: 'center' });
            doc.line(130, finalY, 190, finalY);
            doc.text("Firma Supervisor / Coordinador", 160, finalY + 5, { align: 'center' });
        }

        doc.save(`Acta_${pdfBranch}_${format(date, 'yyyyMMdd')}.pdf`);
        setShowPdfModal(false);
    } catch (e) {
        console.error(e);
        alert("Error generando el PDF.");
    }
  };

  const handleEditClick = (appt: Appointment) => {
      if (!canEdit(appt)) {
          alert("⛔ ACCESO DENEGADO\n\nSolo el usuario que creó este registro puede editarlo.");
          return;
      }
      setFormData(appt);
      setEditingId(appt.id);
      setShowForm(true);
  };
  
  const handleDeleteClick = (id: string, appt: Appointment) => {
      if (!canEdit(appt)) {
          alert("⛔ ACCESO DENEGADO\n\nSolo el creador puede eliminar este registro.");
          return;
      }
      if (confirm('¿Está seguro de eliminar este registro permanentemente?')) {
          onDelete(id);
      }
  };

  // --- RENDER FILTERS ---
  const filteredAppointments = appointments.filter(appt => {
      if (internalMachineFilter !== 'Todas' && appt.machine !== internalMachineFilter) return false;
      if (internalStatusFilter === 'pending' && appt.status === AppointmentStatus.COMPLETED) return false;
      if (internalStatusFilter === 'completed' && appt.status !== AppointmentStatus.COMPLETED) return false;
      if (internalActivityFilter === 'sim') {
          if (!(appt.simulationHours && appt.simulationHours > 0)) return false;
      }
      if (internalActivityFilter === 'prac') {
          if (!(appt.practiceHours && appt.practiceHours > 0)) return false;
      }
      return true;
  }).sort((a,b) => a.time.localeCompare(b.time));

  const isFutureDate = (dateStr: string) => {
      const d = parseISO(dateStr);
      return isAfter(d, new Date());
  };

  return (
    <div className="fixed inset-y-0 right-0 w-full md:w-[600px] bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-300 border-l-4 border-brand-green">
      
      {/* HEADER */}
      <div className="bg-brand-dark text-white shrink-0 px-6 py-5 shadow-lg relative z-10 overflow-hidden">
         <div className="absolute top-0 right-0 p-4 opacity-10 text-white"><CalendarIcon size={120} /></div>
         <div className="relative z-10 flex justify-between items-start">
            <div>
               <span className="block text-brand-green font-bold uppercase tracking-widest text-xs mb-1">Agenda Digital</span>
               <h2 className="text-3xl font-black uppercase leading-none tracking-tight">{format(date, 'EEEE d', { locale: es })}</h2>
               <span className="text-lg font-light opacity-80 capitalize">{format(date, 'MMMM yyyy', { locale: es })}</span>
            </div>
            <button onClick={onClose} className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors text-white"><X size={24} /></button>
         </div>
      </div>

      {/* TOOLBAR */}
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex flex-col gap-2 shrink-0">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {!isVisitor && (
                <button 
                onClick={() => {
                    if (isBefore(date, today) && !isMasterUser) {
                        onTriggerAnimation('angry');
                        alert("⛔ FECHA CERRADA\n\nNo se pueden agendar alumnos en el pasado.");
                        return;
                    }
                    resetForm();
                    setShowForm(true);
                }}
                className="flex items-center gap-2 bg-brand-green text-white px-4 py-2 rounded-lg shadow-md hover:bg-[#7dae28] transition-colors text-xs font-bold uppercase whitespace-nowrap"
                >
                    <Plus size={16}/> Nuevo Alumno
                </button>
            )}
            <button onClick={() => setShowPdfModal(true)} className="flex items-center gap-2 bg-white text-brand-dark border border-gray-300 px-3 py-2 rounded-lg shadow-sm hover:bg-gray-50 text-xs font-bold uppercase whitespace-nowrap">
                <Printer size={16}/> Acta Instructor
            </button>
          </div>

          <div className="flex flex-col gap-2 bg-white p-2 rounded-lg border border-gray-200 shadow-sm">
              <select value={internalMachineFilter} onChange={(e) => setInternalMachineFilter(e.target.value)} className="text-xs font-bold text-gray-600 bg-transparent outline-none border-b border-gray-100 pb-1 mb-1 w-full">
                  <option value="Todas">Todas las Máquinas</option>
                  {MACHINE_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
              
              <div className="flex gap-2">
                  <select value={internalStatusFilter} onChange={(e) => setInternalStatusFilter(e.target.value as any)} className="text-xs font-bold text-gray-600 bg-transparent outline-none w-full border-r border-gray-100">
                      <option value="all">Estados: Todos</option>
                      <option value="pending">Pendientes</option>
                      <option value="completed">Completados</option>
                  </select>
                  
                  <select value={internalActivityFilter} onChange={(e) => setInternalActivityFilter(e.target.value as any)} className="text-xs font-bold text-blue-600 bg-transparent outline-none w-full">
                      <option value="all">Actividad: Todas</option>
                      <option value="sim">Solo Simulación</option>
                      <option value="prac">Solo Práctica</option>
                  </select>
              </div>
          </div>
      </div>

      {/* APPOINTMENTS LIST */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar bg-gray-100/50">
        {filteredAppointments.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 opacity-40">
                <Tractor size={48} />
                <span className="mt-2 font-bold text-sm">No hay alumnos agendados</span>
            </div>
        ) : (
            filteredAppointments.map((appt) => {
                const style = MACHINE_STYLES[appt.machine] || { bg: 'bg-gray-100', border: 'border-gray-200', text: 'text-gray-600', icon: 'text-gray-500' };
                const isCompleted = appt.status === AppointmentStatus.COMPLETED;
                
                return (
                    <div key={appt.id} className={`bg-white rounded-xl shadow-sm border-l-4 ${style.border} p-4 relative group transition-all hover:shadow-md ${isCompleted ? 'opacity-90' : ''}`}>
                        {/* Time & Status */}
                        <div className="flex justify-between items-start mb-2">
                            <div className="flex items-center gap-2">
                                <span className={`text-lg font-black ${style.text}`}>{appt.time}</span>
                                {appt.simulationHours && appt.simulationHours > 0 && (
                                    <span className="text-[9px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded font-bold uppercase">
                                        Sim {appt.simulatorNumber || 1}
                                    </span>
                                )}
                            </div>
                            <div className="flex gap-1">
                                {canEdit(appt) && !isVisitor && (
                                    <>
                                        <button onClick={() => handleEditClick(appt)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors" title="Editar"><Edit2 size={14}/></button>
                                        <button onClick={() => handleDeleteClick(appt.id, appt)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors" title="Eliminar"><Trash2 size={14}/></button>
                                    </>
                                )}
                                {!isVisitor && canEdit(appt) && (
                                    <div className="relative">
                                        <button onClick={() => setOpenRescheduleMenuId(openRescheduleMenuId === appt.id ? null : appt.id)} className="flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-600 rounded text-[10px] font-bold hover:bg-gray-200">
                                            Reagendar <ChevronDown size={10}/>
                                        </button>
                                        {openRescheduleMenuId === appt.id && (
                                            <>
                                              <div className="fixed inset-0 z-10" onClick={() => setOpenRescheduleMenuId(null)}></div>
                                              <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-lg shadow-xl border border-gray-200 z-20 py-1 text-xs font-medium overflow-hidden animate-in fade-in zoom-in-95">
                                                  <div className="px-3 py-1.5 bg-gray-50 text-gray-400 uppercase text-[9px] font-bold border-b border-gray-100">Motivo de Reagendamiento</div>
                                                  <button onClick={() => handleRescheduleOption(appt, 'Solicitud')} className="w-full text-left px-4 py-2 hover:bg-blue-50 text-blue-700 border-b border-gray-50 flex items-center gap-2">
                                                      <span className="text-base">🙂</span> Solicitud Alumno
                                                  </button>
                                                  <button onClick={() => handleRescheduleOption(appt, 'Reprobado')} className="w-full text-left px-4 py-2 hover:bg-orange-50 text-orange-700 border-b border-gray-50 flex items-center gap-2">
                                                      <span className="text-base">😢</span> Reprobado (Pagar Extra)
                                                  </button>
                                                  <button onClick={() => handleRescheduleOption(appt, 'Extra')} className="w-full text-left px-4 py-2 hover:bg-purple-50 text-purple-700 border-b border-gray-50 flex items-center gap-2">
                                                      <span className="text-base">😎</span> Refuerzo (Pagar Extra)
                                                  </button>
                                                  <button onClick={() => handleRescheduleOption(appt, 'Inasistencia')} className="w-full text-left px-4 py-2 hover:bg-red-50 text-red-700 flex items-center gap-2">
                                                      <span className="text-base">😡</span> Inasistencia (Multa)
                                                  </button>
                                              </div>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Student Info & Visual Grades */}
                        <div className="mb-3">
                            <div className="flex justify-between items-start">
                                <h3 className="font-bold text-brand-dark text-lg leading-tight">{appt.studentName}</h3>
                            </div>
                            <div className="flex flex-wrap gap-3 mt-1 text-xs text-gray-500">
                                <span className="flex items-center gap-1"><UserIcon size={12}/> {isVisitor ? 'XXX.XXX.XXX-X' : appt.bookId}</span>
                                <span className={`font-bold ${style.text}`}>{appt.machine}</span>
                            </div>
                        </div>

                        {/* Details (Visually Distinct Sim vs Prac) */}
                        <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                             {(appt.simulationHours || 0) > 0 && (
                                 <div className="bg-blue-100 text-blue-800 px-2 py-1.5 rounded border border-blue-200 flex flex-col items-center justify-center gap-0.5 font-bold uppercase tracking-wider text-[10px]">
                                     <span className="flex items-center gap-1"><MonitorPlay size={12}/> Simulación {appt.simulatorNumber}</span>
                                     <span className="text-[11px] font-black">{appt.simulationHours} hrs</span>
                                     {/* Visible Grade in Card */}
                                     {appt.gradeSimulation ? (
                                        <div className="flex items-center gap-1 bg-white px-2 rounded-full shadow-sm border border-blue-100 mt-1">
                                            <span className="text-xs font-black">{appt.gradeSimulation}%</span>
                                            {isPassing(appt.gradeSimulation) ? <Smile size={12} className="text-emerald-500"/> : <Frown size={12} className="text-red-500"/>}
                                        </div>
                                     ) : <span className="text-[9px] opacity-50 mt-1">- Sin Nota -</span>}
                                 </div>
                             )}
                             {(appt.practiceHours || 0) > 0 && (
                                 <div className="bg-orange-100 text-orange-800 px-2 py-1.5 rounded border border-orange-200 flex flex-col items-center justify-center gap-0.5 font-bold uppercase tracking-wider text-[10px]">
                                     <span className="flex items-center gap-1"><Tractor size={12}/> Práctica</span>
                                     <span className="text-[11px] font-black">{appt.practiceHours} hrs</span>
                                     {/* Visible Grade in Card */}
                                     {appt.gradeField ? (
                                        <div className="flex items-center gap-1 bg-white px-2 rounded-full shadow-sm border border-orange-100 mt-1">
                                            <span className="text-xs font-black">{appt.gradeField}%</span>
                                            {isPassing(appt.gradeField) ? <Smile size={12} className="text-emerald-500"/> : <Frown size={12} className="text-red-500"/>}
                                        </div>
                                     ) : <span className="text-[9px] opacity-50 mt-1">- Sin Nota -</span>}
                                 </div>
                             )}
                        </div>

                        {/* Alerts/Notes */}
                        {appt.hoursLost && (
                            <div className={`border rounded px-2 py-1 mb-2 text-xs font-bold flex items-center gap-1 ${appt.finePaid ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                                {appt.finePaid ? <DollarSign size={12}/> : <AlertOctagon size={12}/>} 
                                Inasistencia {appt.finePaid ? '(MULTA PAGADA)' : '(DEUDA PENDIENTE)'}
                            </div>
                        )}
                        {appt.isExtraHour && (
                            <div className={`border rounded px-2 py-1 mb-2 text-xs font-bold flex items-center gap-1 ${appt.extraHourPaid ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-yellow-50 text-yellow-700 border-yellow-200'}`}>
                                {appt.extraHourPaid ? <DollarSign size={12}/> : <AlertOctagon size={12}/>}
                                Hora Extra / Refuerzo {appt.extraHourPaid ? '(PAGADA)' : '(PENDIENTE)'}
                            </div>
                        )}
                        
                        {/* Always show notes if present */}
                        {appt.notes && (
                           <div className="mt-2 p-2 bg-yellow-50/80 border border-yellow-100 rounded text-[10px] text-gray-600 italic">
                              "{appt.notes}"
                           </div>
                        )}

                        {/* NEW: Round Buttons Footer (Tickets) */}
                        <div className="flex items-center justify-between border-t border-gray-100 pt-3 mt-2">
                            {/* Confirmation Ticket */}
                            <button 
                                onClick={() => handleToggleConfirm(appt)}
                                className={`flex items-center gap-2 text-xs font-bold transition-colors ${appt.confirmationStatus === 'confirmed' ? 'text-emerald-600' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${appt.confirmationStatus === 'confirmed' ? 'bg-emerald-500 border-emerald-500 text-white shadow-md' : 'bg-white border-gray-300'}`}>
                                    {appt.confirmationStatus === 'confirmed' && <Check size={14} strokeWidth={3} />}
                                </div>
                                <span>{appt.confirmationStatus === 'confirmed' ? 'Confirmado' : 'Confirmar Asistencia'}</span>
                            </button>

                            {/* Completion Ticket */}
                            <button 
                                onClick={() => handleToggleComplete(appt)}
                                className={`flex items-center gap-2 text-xs font-bold transition-colors ${isCompleted ? 'text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                <span>{isCompleted ? 'Completado' : 'Marcar Terminado'}</span>
                                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isCompleted ? 'bg-blue-500 border-blue-500 text-white shadow-md' : 'bg-white border-gray-300'}`}>
                                    {isCompleted && <Check size={14} strokeWidth={3} />}
                                </div>
                            </button>
                        </div>
                    </div>
                );
            })
        )}
      </div>

      {/* --- ADD/EDIT MODAL FORM --- */}
      {showForm && (
          <div className="absolute inset-0 z-50 bg-white/95 backdrop-blur-sm p-4 animate-in zoom-in-95 duration-200 flex flex-col">
              <div className="flex justify-between items-center mb-4 border-b border-gray-100 pb-2">
                  <h3 className="font-bold text-xl text-brand-dark flex items-center gap-2">
                      {editingId ? <Edit2 size={20} className="text-brand-green"/> : <Plus size={20} className="text-brand-green"/>}
                      {editingId ? 'Editar Registro' : 'Nuevo Alumno'}
                  </h3>
                  <button onClick={() => { setShowForm(false); resetForm(); }} className="p-2 hover:bg-gray-100 rounded-full"><X size={20}/></button>
              </div>

              {/* AVAILABILITY HEADER - REINFORCED VISIBILITY & DYNAMIC */}
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 p-4 rounded-xl border border-gray-200 mb-4 shadow-sm">
                   <div className="flex items-center justify-between mb-2">
                       <span className="font-black text-gray-500 uppercase text-[10px] tracking-widest flex items-center gap-1"><Clock size={12}/> Capacidad Diaria ({DAILY_MAX_HOURS}h Max)</span>
                       <span className="text-xs font-bold text-brand-dark bg-white px-2 py-1 rounded border border-gray-200 shadow-sm">{formData.date}</span>
                   </div>
                   
                   <div className="grid grid-cols-3 gap-2">
                       {/* SIMULATION 1 AVAILABILITY */}
                       {currentMachineConfig.simulation ? (
                           <div className={`flex flex-col items-center p-2 rounded-lg border-2 transition-all ${availabilityStats.sim1Remaining > 0 ? 'bg-blue-50 border-blue-200 text-blue-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                               <div className="text-[9px] font-bold uppercase opacity-70 mb-1">Simulador 1</div>
                               <div className="text-xl font-black leading-none">{availabilityStats.sim1Remaining.toFixed(0)} <span className="text-[10px] font-medium opacity-60">hrs</span></div>
                           </div>
                       ) : (
                           <div className="flex flex-col items-center p-2 rounded-lg border-2 border-gray-100 bg-gray-50 opacity-50">
                               <span className="text-[9px] font-bold text-gray-400 uppercase">N/A</span>
                           </div>
                       )}
                        
                       {/* SIMULATION 2 AVAILABILITY (IF ENABLED) */}
                       {currentMachineConfig.simulation ? (
                           <div className={`flex flex-col items-center p-2 rounded-lg border-2 transition-all relative overflow-hidden ${enableSecondSimulator ? (availabilityStats.sim2Remaining > 0 ? 'bg-indigo-50 border-indigo-200 text-indigo-800' : 'bg-red-50 border-red-200 text-red-800') : 'bg-gray-100 border-gray-200 text-gray-400'}`}>
                               <div className="text-[9px] font-bold uppercase opacity-70 mb-1">Simulador 2</div>
                               {enableSecondSimulator ? (
                                   <div className="text-xl font-black leading-none">{availabilityStats.sim2Remaining.toFixed(0)} <span className="text-[10px] font-medium opacity-60">hrs</span></div>
                               ) : (
                                   <div className="text-[10px] font-bold mt-1 uppercase">Desactivado</div>
                               )}
                               <button 
                                 onClick={() => setEnableSecondSimulator(!enableSecondSimulator)} 
                                 className="absolute inset-0 w-full h-full opacity-0 hover:opacity-20 bg-black cursor-pointer"
                                 title="Activar/Desactivar Simulador 2"
                               />
                           </div>
                       ) : (
                          <div className="flex flex-col items-center p-2 rounded-lg border-2 border-gray-100 bg-gray-50 opacity-50">
                               <span className="text-[9px] font-bold text-gray-400 uppercase">N/A</span>
                           </div>
                       )}

                       {/* PRACTICE AVAILABILITY */}
                       {currentMachineConfig.practice ? (
                           <div className={`flex flex-col items-center p-2 rounded-lg border-2 transition-all ${availabilityStats.pracRemaining > 0 ? 'bg-orange-50 border-orange-200 text-orange-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                               <div className="text-[9px] font-bold uppercase opacity-70 mb-1">Práctica</div>
                               <div className="text-xl font-black leading-none">{availabilityStats.pracRemaining.toFixed(0)} <span className="text-[10px] font-medium opacity-60">hrs</span></div>
                           </div>
                       ) : (
                           <div className="flex flex-col items-center p-2 rounded-lg border-2 border-gray-100 bg-gray-50 opacity-50">
                               <span className="text-[9px] font-bold text-gray-400 uppercase">N/A</span>
                           </div>
                       )}
                   </div>
                   
                   {/* SIM 2 TOGGLE */}
                   {currentMachineConfig.simulation && (
                       <div className="mt-2 flex justify-end">
                            <button 
                                onClick={() => setEnableSecondSimulator(!enableSecondSimulator)}
                                className={`text-[10px] font-bold flex items-center gap-1 px-2 py-1 rounded border ${enableSecondSimulator ? 'bg-indigo-100 text-indigo-700 border-indigo-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}
                            >
                                <Settings size={10}/> {enableSecondSimulator ? 'Desactivar 2° Simulador' : 'Habilitar 2° Simulador'}
                            </button>
                       </div>
                   )}
              </div>
              
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
                  <div className="space-y-4">
                      {/* DATE & TIME */}
                      <div className="grid grid-cols-2 gap-4">
                          <div>
                              <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Fecha</label>
                              <input 
                                type="date" 
                                value={formData.date} 
                                onChange={(e) => setFormData({...formData, date: e.target.value})}
                                className="w-full p-2 border border-gray-300 rounded bg-white text-sm font-bold focus:ring-2 focus:ring-brand-green/50 outline-none"
                              />
                          </div>
                          <div>
                              <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Máquina</label>
                              <select 
                                value={formData.machine}
                                onChange={(e) => setFormData({...formData, machine: e.target.value})}
                                className="w-full p-2 border border-gray-300 rounded bg-white text-sm font-bold focus:ring-2 focus:ring-brand-green/50 outline-none"
                              >
                                  {MACHINE_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
                              </select>
                          </div>
                      </div>

                      {/* STUDENT INFO */}
                      <div className="space-y-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                          <input 
                            type="text" 
                            placeholder="Nombre Completo"
                            value={formData.studentName}
                            onChange={(e) => setFormData({...formData, studentName: e.target.value})}
                            className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brand-green/50 outline-none font-bold"
                          />
                          <div className="grid grid-cols-2 gap-3">
                              <input 
                                type="text" 
                                placeholder="RUT (Ej: 12345678-9)"
                                value={formData.bookId}
                                onChange={(e) => setFormData({...formData, bookId: e.target.value})}
                                className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brand-green/50 outline-none"
                              />
                              <input 
                                type="text" 
                                placeholder="+56 9..."
                                value={formData.phoneNumber}
                                onChange={(e) => setFormData({...formData, phoneNumber: e.target.value})}
                                className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brand-green/50 outline-none"
                              />
                          </div>
                          <div className="flex items-center gap-2">
                              <Mail size={16} className="text-gray-400" />
                              <input 
                                type="email" 
                                placeholder="Correo Electrónico (OBLIGATORIO)"
                                value={formData.email}
                                onChange={(e) => setFormData({...formData, email: e.target.value})}
                                className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-brand-green/50 outline-none bg-yellow-50 border-yellow-200"
                              />
                          </div>
                          <button onClick={() => setShowEmailModal(true)} className="w-full py-1.5 bg-white border border-blue-200 text-blue-600 rounded text-xs font-bold hover:bg-blue-50 flex items-center justify-center gap-2">
                             <Send size={12}/> Redactar Correo
                          </button>
                      </div>

                      {/* SIMULATION BLOCK */}
                      {currentMachineConfig.simulation && (
                          <div className={`p-3 rounded-lg border-2 transition-all ${enableSim ? 'border-indigo-500 bg-indigo-50/50' : 'border-gray-200 opacity-60'}`}>
                              <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                      <input type="checkbox" checked={enableSim} onChange={(e) => setEnableSim(e.target.checked)} className="w-4 h-4 accent-indigo-600"/>
                                      <span className="font-bold text-indigo-900 text-sm flex items-center gap-1"><MonitorPlay size={14}/> Simulación</span>
                                  </div>
                              </div>
                              {enableSim && (
                                  <div className="grid grid-cols-2 gap-3">
                                      <div>
                                          <label className="text-[10px] font-bold text-indigo-400 uppercase">Hora Inicio</label>
                                          <select 
                                            value={formData.simulationStartTime || ''} 
                                            onChange={(e) => setFormData({...formData, simulationStartTime: e.target.value})}
                                            className="w-full p-1.5 text-sm border border-indigo-200 rounded font-bold text-indigo-900 outline-none"
                                          >
                                              <option value="">Seleccionar...</option>
                                              {timePresets.map(t => {
                                                  // Sim logic for dropdown visual feedback
                                                  // For dropdown, we just show if ANY slot available. Logic handles strict 1 -> 2 fallback on Save.
                                                  const availableSim1 = isSlotAvailable(formData.date!, formData.machine!, t, 1, 'sim1');
                                                  const availableSim2 = enableSecondSimulator ? isSlotAvailable(formData.date!, formData.machine!, t, 1, 'sim2') : false;
                                                  
                                                  const isDisabled = !availableSim1 && !availableSim2 && formData.simulationStartTime !== t;
                                                  const label = t + (isDisabled ? ' (Ocupado)' : '');
                                                  
                                                  return <option key={t} value={t} disabled={isDisabled} className={isDisabled ? 'text-red-400' : 'text-indigo-900'}>{label}</option>;
                                              })}
                                          </select>
                                      </div>
                                      <div>
                                          <label className="text-[10px] font-bold text-indigo-400 uppercase">Horas</label>
                                          <select 
                                            value={formData.simulationHours || 0} 
                                            onChange={(e) => setFormData({...formData, simulationHours: Number(e.target.value)})}
                                            className="w-full p-1.5 text-sm border border-indigo-200 rounded font-bold text-indigo-900 outline-none"
                                          >
                                              {durationOptions.map(d => <option key={d} value={d}>{d} hrs</option>)}
                                          </select>
                                      </div>
                                  </div>
                              )}
                          </div>
                      )}

                      {/* PRACTICE BLOCK */}
                      {currentMachineConfig.practice && (
                          <div className={`p-3 rounded-lg border-2 transition-all ${enablePrac ? 'border-orange-500 bg-orange-50/50' : 'border-gray-200 opacity-60'}`}>
                               <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                      <input type="checkbox" checked={enablePrac} onChange={(e) => setEnablePrac(e.target.checked)} className="w-4 h-4 accent-orange-600"/>
                                      <span className="font-bold text-orange-900 text-sm flex items-center gap-1"><Tractor size={14}/> Práctica</span>
                                  </div>
                              </div>
                              {enablePrac && (
                                  <>
                                    <div className="flex items-center gap-2 mb-2">
                                        <input type="checkbox" checked={separatePracticeDate} onChange={(e) => setSeparatePracticeDate(e.target.checked)} className="w-3 h-3 accent-orange-600"/>
                                        <span className="text-xs text-orange-800 font-medium">¿Agendar otro día?</span>
                                    </div>
                                    
                                    {separatePracticeDate && (
                                        <div className="mb-2">
                                            <input type="date" value={practiceDate} onChange={(e) => setPracticeDate(e.target.value)} className="w-full p-1.5 text-sm border border-orange-200 rounded font-bold text-orange-900 mb-2"/>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-2 gap-3">
                                      <div>
                                          <label className="text-[10px] font-bold text-orange-400 uppercase">Hora Inicio</label>
                                          <select 
                                            value={formData.practiceStartTime || ''} 
                                            onChange={(e) => setFormData({...formData, practiceStartTime: e.target.value})}
                                            className="w-full p-1.5 text-sm border border-orange-200 rounded font-bold text-orange-900 outline-none"
                                          >
                                              <option value="">Seleccionar...</option>
                                              {timePresets.map(t => {
                                                  // Use the target date for practice slot checking
                                                  const targetDate = separatePracticeDate && practiceDate ? practiceDate : formData.date!;
                                                  const isAvailable = isSlotAvailable(targetDate, formData.machine!, t, 1, 'prac');
                                                  const isDisabled = !isAvailable && formData.practiceStartTime !== t;
                                                  const label = t + (isDisabled ? ' (Ocupado)' : '');

                                                  return <option key={t} value={t} disabled={isDisabled} className={isDisabled ? 'text-red-400' : ''}>{label}</option>;
                                              })}
                                          </select>
                                      </div>
                                      <div>
                                          <label className="text-[10px] font-bold text-orange-400 uppercase">Horas</label>
                                          <select 
                                            value={formData.practiceHours || 0} 
                                            onChange={(e) => setFormData({...formData, practiceHours: Number(e.target.value)})}
                                            className="w-full p-1.5 text-sm border border-orange-200 rounded font-bold text-orange-900 outline-none"
                                          >
                                              {durationOptions.map(d => <option key={d} value={d}>{d} hrs</option>)}
                                          </select>
                                      </div>
                                  </div>
                                  </>
                              )}
                          </div>
                      )}

                      {/* FINANCIAL TOGGLES */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                            <input type="checkbox" checked={formData.hoursLost} onChange={e => setFormData({...formData, hoursLost: e.target.checked})} className="w-4 h-4 accent-red-600"/>
                            <label className="text-xs font-bold text-red-700">Marcar Inasistencia (Genera Deuda)</label>
                        </div>
                        {formData.hoursLost && (
                            <div className="bg-red-50 p-3 rounded border border-red-200 flex items-center justify-between animate-in fade-in">
                                <span className="text-xs font-bold text-red-800 flex items-center gap-1"><DollarSign size={14}/> ¿PAGÓ MULTA?</span>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" className="sr-only peer" checked={formData.finePaid} onChange={e => setFormData({...formData, finePaid: e.target.checked})} />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
                                </label>
                            </div>
                        )}

                        <div className="flex items-center gap-2 mt-2">
                            <input type="checkbox" checked={formData.isExtraHour} onChange={e => setFormData({...formData, isExtraHour: e.target.checked})} className="w-4 h-4 accent-purple-600"/>
                            <label className="text-xs font-bold text-purple-700">Marcar Hora Extra / Refuerzo</label>
                        </div>
                        {formData.isExtraHour && (
                            <div className="bg-purple-50 p-3 rounded border border-purple-200 flex items-center justify-between animate-in fade-in">
                                <span className="text-xs font-bold text-purple-800 flex items-center gap-1"><DollarSign size={14}/> ¿PAGÓ HORA EXTRA?</span>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" className="sr-only peer" checked={formData.extraHourPaid} onChange={e => setFormData({...formData, extraHourPaid: e.target.checked})} />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                                </label>
                            </div>
                        )}
                      </div>

                      {/* EVALUATION & NOTES */}
                      <div className="space-y-2 pt-2 border-t border-gray-100">
                          {/* Bloquear notas si es fecha futura */}
                          {formData.date && isFutureDate(formData.date) ? (
                              <div className="bg-gray-100 p-3 rounded text-xs text-gray-500 font-medium text-center flex items-center justify-center gap-2">
                                  <CalendarIcon size={14} />
                                  La evaluación se habilitará el día de la actividad ({formData.date}).
                              </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="text-[10px] font-bold text-indigo-400 uppercase mb-1 block">Nota Simulación (%)</label>
                                <input 
                                    type="number" 
                                    placeholder="0 - 100" 
                                    value={formData.gradeSimulation}
                                    onChange={(e) => setFormData({...formData, gradeSimulation: e.target.value})}
                                    className="w-full p-2 border border-indigo-200 bg-indigo-50/30 rounded text-sm font-bold text-indigo-900 focus:ring-2 focus:ring-indigo-300 outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-orange-400 uppercase mb-1 block">Nota Terreno (%)</label>
                                <input 
                                    type="number" 
                                    placeholder="0 - 100" 
                                    value={formData.gradeField}
                                    onChange={(e) => setFormData({...formData, gradeField: e.target.value})}
                                    className="w-full p-2 border border-orange-200 bg-orange-50/30 rounded text-sm font-bold text-orange-900 focus:ring-2 focus:ring-orange-300 outline-none"
                                />
                              </div>
                            </div>
                          )}
                          
                          <textarea 
                            placeholder="Observaciones, pagos, notas del instructor..."
                            value={formData.notes}
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            className="w-full p-2 border border-gray-300 rounded text-sm h-20 focus:ring-2 focus:ring-brand-green/50 outline-none resize-none"
                          />
                      </div>
                  </div>
              </div>

              <button 
                onClick={handleSave}
                className="mt-4 w-full bg-brand-dark text-white py-3 rounded-xl font-bold shadow-lg hover:bg-gray-800 transition-all active:scale-95 flex justify-center items-center gap-2"
              >
                  <Save size={18}/> {editingId ? 'Guardar Cambios' : 'Agendar Alumno'}
              </button>
          </div>
      )}

      {/* --- EMAIL MODAL --- */}
      {showEmailModal && (
        <div className="absolute inset-0 z-[60] bg-black/50 backdrop-blur-sm p-6 flex items-center justify-center animate-in fade-in">
             <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
                 <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-brand-dark flex items-center gap-2"><Mail size={20} className="text-brand-green"/> Redactar Correo</h3>
                    <button onClick={() => setShowEmailModal(false)}><X size={20} className="text-gray-400"/></button>
                 </div>
                 
                 <div className="mb-4">
                    <label className="text-xs font-bold text-gray-500">Plantilla del Mensaje (Editable)</label>
                    <textarea 
                        value={emailTemplate}
                        onChange={e => setEmailTemplate(e.target.value)}
                        className="w-full h-64 p-3 border border-gray-300 rounded-lg text-sm mt-1 bg-gray-50 focus:bg-white transition-colors outline-none resize-none"
                    />
                 </div>
                 
                 <div className="bg-blue-50 p-3 rounded-lg mb-4 flex gap-2 text-xs text-blue-700 border border-blue-100">
                    <div className="mt-0.5"><MessageSquare size={14}/></div>
                    <p>Se abrirá su gestor de correo predeterminado con este texto pre-cargado y las variables (fecha, hora, máquina) reemplazadas.</p>
                 </div>

                 <button 
                    onClick={handleSendEmail}
                    className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-bold hover:bg-blue-700 flex items-center justify-center gap-2 shadow-md"
                 >
                    <Send size={16}/> Abrir Correo y Enviar
                 </button>
             </div>
        </div>
      )}

      {/* --- PDF GENERATION MODAL --- */}
      {showPdfModal && (
          <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm p-6 flex items-center justify-center animate-in fade-in">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
                  <h3 className="text-lg font-bold text-brand-dark mb-4 flex items-center gap-2"><Printer size={20} className="text-brand-green"/> Generar Acta</h3>
                  
                  <div className="space-y-3 mb-6">
                      <div>
                          <label className="text-xs font-bold text-gray-500">Sucursal</label>
                          <select value={pdfBranch} onChange={e => setPdfBranch(e.target.value)} className="w-full p-2 border border-gray-300 rounded font-bold text-sm">
                              {BRANCH_OFFICES.map(b => <option key={b} value={b}>{b}</option>)}
                          </select>
                      </div>
                      <div>
                          <label className="text-xs font-bold text-gray-500">Máquina</label>
                          <select value={pdfMachineFilter} onChange={e => setPdfMachineFilter(e.target.value)} className="w-full p-2 border border-gray-300 rounded font-bold text-sm">
                              <option value="Todas">Todas</option>
                              {MACHINE_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
                          </select>
                      </div>
                      <div>
                          <label className="text-xs font-bold text-gray-500">Instructor a Cargo</label>
                          <input type="text" value={pdfInstructor} onChange={e => setPdfInstructor(e.target.value)} placeholder="Nombre Instructor..." className="w-full p-2 border border-gray-300 rounded text-sm"/>
                      </div>
                  </div>

                  <div className="flex gap-3">
                      <button onClick={() => setShowPdfModal(false)} className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-600 font-bold hover:bg-gray-50">Cancelar</button>
                      <button onClick={handleGenerateActa} className="flex-1 py-2 bg-brand-green text-white rounded-lg font-bold hover:bg-[#7dae28] shadow-md">Descargar PDF</button>
                  </div>
              </div>
          </div>
      )}
      
      {/* --- CONFIRMATION MODAL --- */}
      {showConfirmModal && apptToConfirm && (
          <div className="absolute inset-0 z-[60] bg-black/60 backdrop-blur-sm p-6 flex items-center justify-center animate-in fade-in zoom-in-95">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                  <div className="bg-emerald-500 p-4 text-white flex items-center justify-between">
                      <h3 className="text-lg font-black uppercase flex items-center gap-2"><CheckCircle size={20}/> Confirmar Asistencia</h3>
                      <button onClick={() => setShowConfirmModal(false)} className="hover:bg-white/20 p-1 rounded-full transition-colors"><X size={20}/></button>
                  </div>
                  
                  <div className="p-6">
                      <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 mb-4 text-xs text-emerald-800 font-medium">
                          Estás confirmando la asistencia para <strong>{apptToConfirm.studentName}</strong> a las {apptToConfirm.time}.
                      </div>

                      <div className="space-y-2">
                          <label className="text-xs font-bold text-gray-500 uppercase">Nota de Confirmación (OBLIGATORIO)</label>
                          <input 
                            type="text" 
                            value={confirmNote}
                            onChange={e => setConfirmNote(e.target.value)}
                            placeholder="Ej: Confirmado por teléfono / WhatsApp"
                            className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none font-medium"
                            autoFocus
                          />
                          <p className="text-[10px] text-gray-400">* Esta nota quedará registrada en el historial con tu nombre y fecha.</p>
                      </div>

                      <button 
                        onClick={handleFinalizeConfirmation}
                        className="w-full mt-6 bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-bold shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95"
                      >
                          <Check size={18}/> Confirmar Ahora
                      </button>
                  </div>
              </div>
          </div>
      )}

    </div>
  );
};
