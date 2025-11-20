
import { LayoutDashboard, Tractor, HardHat, CalendarDays, Users, Sun, Anchor, Mountain, Pickaxe, Flower2, Building2, Palmtree, CloudRain, Tent, Warehouse, Landmark, FileText } from 'lucide-react';

export const MACHINE_TYPES = [
  'Grúa Horquilla',
  'Retroexcavadora',
  'Cargador Frontal',
  'CAT 793F-797F',
  'Bulldozer',
  'Motoniveladora'
];

export const DAILY_MAX_HOURS = 8;
export const WORK_START_HOUR = 8;
export const WORK_END_HOUR = 20;

// Lista de Sucursales (Nombres limpios sin números)
export const BRANCH_OFFICES = [
  'ARICA',
  'IQUIQUE',
  'ANTOFAGASTA',
  'CALAMA',
  'COPIAPO',
  'LA SERENA',
  'OVALLE',
  'SANTIAGO',
  'RANCAGUA',
  'VIÑA DEL MAR',
  'CONCEPCION'
];

// Metadatos visuales para las sucursales (Iconos y Colores Mate/Claros)
export const BRANCH_METADATA: Record<string, { icon: any; color: string; bg: string }> = {
  'ARICA': { icon: Sun, color: 'text-orange-500', bg: 'bg-orange-50/60' },
  'IQUIQUE': { icon: Anchor, color: 'text-blue-500', bg: 'bg-blue-50/60' },
  'ANTOFAGASTA': { icon: Mountain, color: 'text-stone-600', bg: 'bg-stone-100/60' },
  'CALAMA': { icon: Pickaxe, color: 'text-amber-700', bg: 'bg-amber-50/60' },
  'COPIAPO': { icon: Flower2, color: 'text-pink-500', bg: 'bg-pink-50/60' },
  'LA SERENA': { icon: Landmark, color: 'text-indigo-500', bg: 'bg-indigo-50/60' },
  'OVALLE': { icon: Tent, color: 'text-green-600', bg: 'bg-green-50/60' },
  'SANTIAGO': { icon: Building2, color: 'text-slate-600', bg: 'bg-slate-100/60' },
  'RANCAGUA': { icon: Tractor, color: 'text-emerald-700', bg: 'bg-emerald-50/60' },
  'VIÑA DEL MAR': { icon: Palmtree, color: 'text-teal-500', bg: 'bg-teal-50/60' },
  'CONCEPCION': { icon: CloudRain, color: 'text-cyan-600', bg: 'bg-cyan-50/60' },
  'DEFAULT': { icon: Building2, color: 'text-gray-500', bg: 'bg-gray-50' }
};

// Configuración de capacidades por máquina (Simulación vs Práctica)
export const MACHINE_CONFIG: Record<string, { simulation: boolean; practice: boolean }> = {
  'CAT 793F-797F': { simulation: true, practice: false },
  'Bulldozer': { simulation: true, practice: false },
  'Cargador Frontal': { simulation: true, practice: true },
  'Grúa Horquilla': { simulation: true, practice: true },
  'Retroexcavadora': { simulation: false, practice: true },
  'Motoniveladora': { simulation: true, practice: false },
};

// Configuración de Colores por Máquina (Estilos Tailwind)
export const MACHINE_STYLES: Record<string, { bg: string; text: string; border: string; icon: string; ring: string }> = {
  'CAT 793F-797F': { 
    bg: 'bg-amber-50', 
    text: 'text-amber-800', 
    border: 'border-amber-200', 
    icon: 'text-amber-600',
    ring: 'focus:ring-amber-500'
  },
  'Bulldozer': { 
    bg: 'bg-orange-50', 
    text: 'text-orange-800', 
    border: 'border-orange-200', 
    icon: 'text-orange-600',
    ring: 'focus:ring-orange-500'
  },
  'Cargador Frontal': { 
    bg: 'bg-cyan-50', 
    text: 'text-cyan-800', 
    border: 'border-cyan-200', 
    icon: 'text-cyan-600',
    ring: 'focus:ring-cyan-500'
  },
  'Grúa Horquilla': { 
    bg: 'bg-purple-50', 
    text: 'text-purple-800', 
    border: 'border-purple-200', 
    icon: 'text-purple-600',
    ring: 'focus:ring-purple-500'
  },
  'Retroexcavadora': { 
    bg: 'bg-rose-50', 
    text: 'text-rose-800', 
    border: 'border-rose-200', 
    icon: 'text-rose-600',
    ring: 'focus:ring-rose-500'
  },
  'Motoniveladora': { 
    bg: 'bg-yellow-50', 
    text: 'text-yellow-800', 
    border: 'border-yellow-200', 
    icon: 'text-yellow-600',
    ring: 'focus:ring-yellow-500'
  },
};

export const APP_TITLE = "INACEX Agenda";
export const START_YEAR = new Date().getFullYear();

export const NAV_ITEMS = [
  { label: 'Calendario', icon: CalendarDays, id: 'calendar' },
  { label: 'Reportes', icon: LayoutDashboard, id: 'reports' },
  { label: 'Registros', icon: FileText, id: 'registry' }, // Nuevo
  { label: 'Usuarios', icon: Users, id: 'users' }, 
];