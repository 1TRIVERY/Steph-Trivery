
export type UserRole = 'admin' | 'coordinator' | 'visitor';

export interface User {
  id: string;
  email: string; // Cambiado de username a email
  password: string; // En un entorno real, esto debería estar hasheado
  fullName: string;
  role: UserRole;
  branch: string; // Sucursal
  phoneNumber: string;
  avatar?: string; // Base64 string para la imagen
  coverTheme?: string; // CSS class string for the background gradient/image
}

export enum AppointmentStatus {
  PENDING = 'pending',
  COMPLETED = 'completed'
}

export interface AppointmentHistory {
  date: string;
  time: string;
  reason?: string; // 'Reprobado', 'Cancelado', 'Cambio Administrativo', 'Actualización'
  recordedAt: number;
  modifiedBy?: string;     // ID del usuario que modificó
  modifiedByName?: string; // Nombre del usuario que modificó
}

export interface Appointment {
  id: string;
  date: string; // ISO Date String YYYY-MM-DD
  time: string; // HH:MM (Hora principal para ordenamiento, suele ser la menor de sim/prac)
  
  studentName: string;
  bookId: string; // RUT
  phoneNumber: string;
  email?: string; // Nuevo campo de correo
  machine: string;
  branch: string; // Nuevo campo obligatorio: Región de práctica
  notes: string;
  status: AppointmentStatus;
  
  // Campos de Auditoría de Creación
  createdBy?: string;     // ID del usuario que creó la cita
  createdByName?: string; // Nombre del usuario que creó la cita

  // Campos de Evaluación (ahora se tratarán como porcentajes en la UI)
  gradeField?: string;      // % Práctica en Terreno
  gradeSimulation?: string; // % en Simulación

  // Nuevos campos de Horas y Tiempos Específicos
  simulationHours?: number;
  simulationStartTime?: string; // Hora inicio Simulación
  simulatorNumber?: 1 | 2; // Identificador de qué simulador se usó (1 o 2)
  
  practiceHours?: number;
  practiceStartTime?: string;   // Hora inicio Práctica
  
  // Nueva bandera para cobrar horas aunque no asista
  hoursLost?: boolean;
  // Nueva bandera para saber si la multa fue pagada
  finePaid?: boolean;
  // Nueva bandera para Horas Extras / Refuerzo (Ingreso Adicional)
  isExtraHour?: boolean;
  // Nueva bandera para saber si la hora extra fue pagada
  extraHourPaid?: boolean;

  // Historial de cambios de fecha
  history?: AppointmentHistory[];

  // Gestión de Contacto y Confirmación
  confirmationStatus?: 'pending' | 'confirmed';
  confirmedAt?: string; // ISO String fecha/hora confirmación
  confirmedBy?: string; // Nombre de quien confirmó
}

export interface DayStatus {
  date: string;
  status: 'empty' | 'pending' | 'completed';
  count: number;
}

export interface FilterState {
  search: string;
  machine: string;
  status: 'all' | 'pending' | 'completed';
}