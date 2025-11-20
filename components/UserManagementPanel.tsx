
import React, { useState, useRef } from 'react';
import { User, UserRole } from '../types';
import { Plus, Edit2, Trash2, Shield, Check, X, Camera, MapPin, Phone, User as UserIcon, Mail, Palette, Image as ImageIcon, Upload, RefreshCcw, Eye, Lock } from 'lucide-react';

interface UserManagementPanelProps {
  users: User[];
  currentUser: User;
  onAddUser: (user: User) => void;
  onUpdateUser: (user: User) => void;
  onDeleteUser: (id: string) => void;
}

// Elegant presets for card backgrounds
const COVER_THEMES = [
  { id: 'bg-gradient-to-r from-slate-100 to-slate-200', label: 'Ejecutivo Gris', class: 'bg-gradient-to-r from-slate-100 to-slate-200' },
  { id: 'bg-gradient-to-r from-blue-50 to-indigo-50', label: 'Cielo Suave', class: 'bg-gradient-to-r from-blue-50 to-indigo-50' },
  { id: 'bg-gradient-to-r from-emerald-50 to-teal-50', label: 'Naturaleza', class: 'bg-gradient-to-r from-emerald-50 to-teal-50' },
  { id: 'bg-gradient-to-r from-orange-50 to-amber-50', label: 'Atardecer', class: 'bg-gradient-to-r from-orange-50 to-amber-50' },
  { id: 'bg-gradient-to-r from-rose-50 to-pink-50', label: 'Floral', class: 'bg-gradient-to-r from-rose-50 to-pink-50' },
  { id: 'bg-gradient-to-r from-[#8bbd26]/20 to-[#58595b]/20', label: 'INACEX Brand', class: 'bg-gradient-to-r from-[#8bbd26]/20 to-[#58595b]/20' },
  { id: 'bg-[url("https://www.transparenttextures.com/patterns/cubes.png")] bg-gray-100', label: 'Textura Geométrica', class: 'bg-[url("https://www.transparenttextures.com/patterns/cubes.png")] bg-gray-100' },
  { id: 'bg-gradient-to-bl from-gray-900 via-gray-800 to-gray-900', label: 'Oscuro Premium', class: 'bg-gradient-to-bl from-gray-900 via-gray-800 to-gray-900' },
];

export const UserManagementPanel: React.FC<UserManagementPanelProps> = ({
  users,
  currentUser,
  onAddUser,
  onUpdateUser,
  onDeleteUser
}) => {
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  // PERMISOS: Solo Admin o Maestro pueden crear/editar/eliminar. 
  // Coordinadores pueden ver (Read Only).
  const canManageUsers = currentUser.role === 'admin' || currentUser.id === 'master-bler';

  const initialFormState: Partial<User> = {
    email: '',
    password: '123456', // Default password as requested: 123456
    fullName: '',
    role: 'visitor',
    branch: '',
    phoneNumber: '',
    avatar: '',
    coverTheme: COVER_THEMES[0].class
  };

  const [formData, setFormData] = useState<Partial<User>>(initialFormState);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, avatar: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        // Guardamos la imagen Base64 directamente en coverTheme
        setFormData(prev => ({ ...prev, coverTheme: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    // Allow users to edit themselves, otherwise check admin permissions
    if (!canManageUsers && isEditing !== currentUser.id) return; 

    if (!formData.email || !formData.fullName || !formData.password) {
      alert("Por favor complete correo, nombre completo y contraseña.");
      return;
    }

    // Clean inputs: trim spaces to prevent login errors and credential mismatches
    // IMPORTANTE: Normalizar email a minusculas
    const userToSave: User = {
      id: isEditing || crypto.randomUUID(),
      email: formData.email!.trim().toLowerCase(),
      password: formData.password!.trim(),
      fullName: formData.fullName!.trim(),
      role: formData.role as UserRole || 'visitor',
      branch: formData.branch?.trim() || '',
      phoneNumber: formData.phoneNumber?.trim() || '',
      avatar: formData.avatar,
      coverTheme: formData.coverTheme || COVER_THEMES[0].class
    };

    if (isEditing) {
      onUpdateUser(userToSave);
    } else {
      onAddUser(userToSave);
    }

    resetForm();
  };

  const handleEdit = (user: User) => {
    // Allow users to edit themselves OR admins to edit others
    if (!canManageUsers && user.id !== currentUser.id) return;
    
    setFormData(user);
    setIsEditing(user.id);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    if (!canManageUsers) return;
    if (id === currentUser.id) {
      alert("No puedes eliminar tu propio usuario.");
      return;
    }
    if (window.confirm("¿Estás seguro de eliminar este usuario?")) {
      onDeleteUser(id);
    }
  };

  const resetForm = () => {
    setFormData(initialFormState);
    setIsEditing(null);
    setShowForm(false);
  };

  const getRoleLabel = (role: UserRole) => {
    switch (role) {
      case 'admin': return 'Administrador';
      case 'coordinator': return 'Coordinadora';
      case 'visitor': return 'Visita';
      default: return role;
    }
  };

  const getRoleBadgeStyle = (role: UserRole) => {
    switch (role) {
      case 'admin': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'coordinator': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'visitor': return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  // Helper para determinar si el tema es una imagen personalizada (Base64) o una clase CSS
  const isCustomImage = (theme?: string) => {
    return theme && (theme.startsWith('data:image') || theme.startsWith('http'));
  };

  // Logic for Password Editing Permissions
  // The requirement specifically states: "la unica persona que puede modificar contraseñas sera el usuario maestro"
  const canEditPassword = currentUser.id === 'master-bler';

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-8 animate-in fade-in">
      <div className="flex justify-between items-center mb-8 border-b border-gray-100 pb-4">
        <div>
          <h2 className="text-2xl font-bold text-brand-dark flex items-center gap-2">
            <Shield className="text-brand-green" /> Gestión de Usuarios
          </h2>
          <p className="text-gray-500 text-sm mt-1">
             {canManageUsers ? 'Personaliza perfiles y administra accesos' : 'Directorio de contactos de la organización'}
          </p>
        </div>
        {canManageUsers ? (
            <button 
            onClick={() => { resetForm(); setShowForm(true); }}
            className="bg-brand-dark hover:bg-gray-800 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-colors shadow-lg shadow-brand-dark/20"
            >
            <Plus size={18} /> Nuevo Usuario
            </button>
        ) : (
            <div className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold border border-blue-200 flex items-center gap-2">
                <Eye size={14}/> Directorio (Solo Lectura)
            </div>
        )}
      </div>

      {/* Users List Grid - Updated to Card Style */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {users.map(user => {
          const hasCustomBg = isCustomImage(user.coverTheme);
          // Allow edit if user is admin OR if user is viewing their own card
          const canEditThisUser = canManageUsers || user.id === currentUser.id;
          
          return (
            <div key={user.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 group flex flex-col">
              
              {/* Elegant Cover Background */}
              <div 
                className={`h-24 w-full relative transition-all duration-500 ${!hasCustomBg ? (user.coverTheme || 'bg-gray-100') : 'bg-gray-200'}`}
                style={hasCustomBg ? { backgroundImage: `url(${user.coverTheme})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
              >
                 {/* Overlay for better text contrast if image */}
                 {hasCustomBg && <div className="absolute inset-0 bg-black/10"></div>}

                {/* Action Buttons (Visible on Hover) - ONLY IF PERMISSION */}
                {canEditThisUser && (
                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10">
                        <button onClick={() => handleEdit(user)} className="p-1.5 bg-white/90 backdrop-blur text-blue-600 rounded-full hover:bg-white shadow-sm transition-colors" title="Editar Usuario">
                        <Edit2 size={14} />
                        </button>
                        {canManageUsers && user.id !== currentUser.id && (
                        <button onClick={() => handleDelete(user.id)} className="p-1.5 bg-white/90 backdrop-blur text-red-600 rounded-full hover:bg-white shadow-sm transition-colors" title="Eliminar Usuario">
                            <Trash2 size={14} />
                        </button>
                        )}
                    </div>
                )}
              </div>

              {/* Avatar & Content */}
              <div className="px-5 pb-5 flex-1 flex flex-col relative">
                {/* Avatar positioned over the cover line */}
                <div className="-mt-10 mb-3 flex justify-between items-end relative z-10">
                  <div className="w-20 h-20 rounded-full bg-white p-1 shadow-md">
                     <div className="w-full h-full rounded-full bg-gray-100 flex items-center justify-center overflow-hidden relative">
                        {user.avatar ? (
                          <img src={user.avatar} alt={user.email} className="w-full h-full object-cover" />
                        ) : (
                          <UserIcon size={32} className="text-gray-300" />
                        )}
                     </div>
                  </div>
                  
                  {/* Role Badge */}
                  <span className={`text-[10px] font-bold px-3 py-1 rounded-full border uppercase tracking-wide mb-1 ${getRoleBadgeStyle(user.role)}`}>
                    {getRoleLabel(user.role)}
                  </span>
                </div>
                
                <div className="text-center md:text-left">
                  <h3 className="font-bold text-lg text-brand-dark truncate">{user.fullName}</h3>
                  <p className="text-xs text-gray-500 font-medium flex items-center gap-1 justify-center md:justify-start">
                    <Mail size={12} className="text-brand-green"/> {user.email}
                  </p>
                </div>
                
                <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <div className="p-1.5 bg-gray-50 rounded text-gray-400"><MapPin size={14} /></div>
                    <span className="font-medium">{user.branch || 'Sin sucursal asignada'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                     <div className="p-1.5 bg-gray-50 rounded text-gray-400"><Phone size={14} /></div>
                     <span className="font-medium">{user.phoneNumber || 'Sin teléfono'}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-brand-dark/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
            <div className="p-5 bg-white border-b border-gray-100 flex justify-between items-center sticky top-0 z-10">
              <h3 className="font-bold text-xl text-brand-dark flex items-center gap-2">
                {isEditing ? <Edit2 size={20} className="text-brand-green"/> : <Plus size={20} className="text-brand-green"/>}
                {isEditing ? 'Editar Perfil' : 'Crear Nuevo Perfil'}
              </h3>
              <button onClick={resetForm} className="p-1 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Left Column: Visuals */}
                <div className="lg:col-span-4 flex flex-col gap-4">
                   <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 block">Foto de Perfil</label>
                   <div className="flex justify-center">
                    <div className="relative group cursor-pointer w-32 h-32" onClick={() => fileInputRef.current?.click()}>
                      <div className="w-full h-full rounded-full bg-gray-50 border-4 border-white shadow-lg flex items-center justify-center overflow-hidden">
                        {formData.avatar ? (
                          <img src={formData.avatar} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <UserIcon size={48} className="text-gray-300" />
                        )}
                      </div>
                      <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Camera className="text-white drop-shadow-md" size={28} />
                      </div>
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleImageUpload} 
                        className="hidden" 
                        accept="image/*"
                      />
                    </div>
                   </div>

                   <div className="mt-2">
                     <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block flex items-center justify-between">
                        <span className="flex items-center gap-2"><Palette size={12} /> Fondo de Tarjeta</span>
                        <div className="flex gap-2">
                          {isCustomImage(formData.coverTheme) && (
                             <button 
                               onClick={() => setFormData({...formData, coverTheme: COVER_THEMES[0].class})}
                               className="text-[10px] flex items-center gap-1 text-red-500 hover:underline"
                               title="Quitar imagen personalizada"
                             >
                                <X size={10} /> Quitar
                             </button>
                          )}
                          <button 
                            onClick={() => coverInputRef.current?.click()}
                            className="text-[10px] flex items-center gap-1 text-brand-green hover:underline"
                          >
                             <Upload size={10} /> Subir
                          </button>
                        </div>
                     </label>
                     <input 
                        type="file" 
                        ref={coverInputRef} 
                        onChange={handleCoverUpload} 
                        className="hidden" 
                        accept="image/*"
                      />
                     
                     <div className="grid grid-cols-2 gap-2">
                        {COVER_THEMES.map(theme => (
                          <button
                            key={theme.id}
                            onClick={() => setFormData({...formData, coverTheme: theme.class})}
                            className={`h-10 rounded-md border-2 transition-all ${formData.coverTheme === theme.class ? 'border-brand-green scale-105 shadow-sm' : 'border-transparent hover:border-gray-200'} ${theme.class}`}
                            title={theme.label}
                          />
                        ))}
                     </div>
                     
                     {/* Preview of selected custom image if exists */}
                     {isCustomImage(formData.coverTheme) && (
                        <div className="mt-2 animate-in fade-in">
                           <div 
                             className="h-16 w-full rounded-md border-2 border-brand-green bg-cover bg-center shadow-sm relative overflow-hidden group"
                             style={{ backgroundImage: `url(${formData.coverTheme})` }}
                           >
                             <div className="absolute inset-0 bg-black/20 flex items-center justify-center group-hover:bg-black/30 transition-colors">
                               <span className="text-[9px] text-white font-bold bg-black/50 px-2 py-0.5 rounded-full flex items-center gap-1">
                                 <ImageIcon size={8} /> Personalizado
                               </span>
                             </div>
                           </div>
                        </div>
                     )}

                     <p className="text-[10px] text-center text-gray-400 mt-2">
                        {isCustomImage(formData.coverTheme) ? 'Imagen Personalizada' : (COVER_THEMES.find(t => t.class === formData.coverTheme)?.label || 'Selecciona un fondo')}
                     </p>
                   </div>
                </div>

                {/* Right Column: Form Data */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-brand-dark mb-1">Nombre Completo</label>
                      <input 
                        type="text" 
                        value={formData.fullName}
                        onChange={e => setFormData({...formData, fullName: e.target.value})}
                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
                        placeholder="Ej: Juan Pérez"
                      />
                    </div>
                    
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-brand-dark mb-1">Correo Electrónico (Usuario de Acceso)</label>
                      <input 
                        type="email" 
                        value={formData.email}
                        onChange={e => setFormData({...formData, email: e.target.value})}
                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
                        autoComplete="off"
                        placeholder="usuario@empresa.cl"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <div className="flex justify-between items-center">
                         <label className="block text-xs font-bold text-brand-dark mb-1">Contraseña</label>
                         {!canEditPassword && <span className="text-[10px] text-red-500 font-bold flex items-center gap-1"><Lock size={10}/> Solo modificable por Usuario Maestro</span>}
                      </div>
                      <input 
                        type="text"
                        value={formData.password}
                        onChange={e => setFormData({...formData, password: e.target.value})}
                        disabled={!canEditPassword}
                        className={`w-full p-3 border border-gray-200 rounded-xl outline-none transition-all font-mono text-sm ${!canEditPassword ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-50 focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green'}`}
                        placeholder="Establecer contraseña"
                        autoComplete="new-password"
                      />
                      <p className="text-[10px] text-gray-400 mt-1 ml-1">Por defecto: 123456.</p>
                    </div>

                    {/* Only Admin/Master can change roles */}
                    {canManageUsers && (
                      <div className="md:col-span-2 p-4 bg-gray-50 rounded-xl border border-gray-100">
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-3">Nivel de Acceso</label>
                        <div className="flex gap-2">
                            {['admin', 'coordinator', 'visitor'].map(role => (
                              <button
                                key={role}
                                onClick={() => setFormData({...formData, role: role as UserRole})}
                                className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold border transition-all uppercase ${
                                  formData.role === role 
                                  ? 'bg-brand-dark text-white border-brand-dark shadow-lg' 
                                  : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                                }`}
                              >
                                {getRoleLabel(role as UserRole)}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-brand-dark mb-1">Sucursal</label>
                      <input 
                        type="text" 
                        value={formData.branch}
                        onChange={e => setFormData({...formData, branch: e.target.value})}
                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
                        placeholder="Ej: Santiago Centro"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-brand-dark mb-1">Teléfono</label>
                      <input 
                        type="text" 
                        value={formData.phoneNumber}
                        onChange={e => setFormData({...formData, phoneNumber: e.target.value})}
                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
                        placeholder="+56 9..."
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 bg-white border-t border-gray-100 flex gap-4">
              <button onClick={resetForm} className="flex-1 py-3.5 text-gray-500 font-bold hover:text-gray-700 hover:bg-gray-50 rounded-xl transition-colors text-sm">Cancelar</button>
              <button onClick={handleSave} className="flex-1 py-3.5 bg-brand-green text-white font-bold rounded-xl hover:bg-[#7dae28] shadow-lg shadow-brand-green/30 transition-all active:scale-95 text-sm">
                {isEditing ? 'Guardar Cambios' : 'Crear Usuario'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
