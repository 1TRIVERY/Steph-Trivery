
import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, Eye, User as UserIcon } from 'lucide-react';
import { Logo } from './Logo';

interface LoginScreenProps {
  onLogin: (email: string, password: string) => boolean;
  onGuestLogin: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, onGuestLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Por favor complete todos los campos');
      return;
    }

    // Trim inputs before sending to handler to ensure no accidental spaces cause login failure
    const success = onLogin(email.trim(), password.trim());
    if (!success) {
      setError('Credenciales incorrectas');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col animate-in fade-in zoom-in duration-300">
        
        {/* Header */}
        <div className="bg-brand-dark p-8 text-center flex flex-col items-center">
          <div className="bg-white p-4 rounded-xl mb-6 shadow-lg w-full max-w-[280px] flex items-center justify-center">
             <Logo className="w-full h-auto" />
          </div>
          <h2 className="text-lg font-bold text-white tracking-tight uppercase opacity-90">Agenda Digital</h2>
          <p className="text-gray-400 text-sm">Acceso a Plataforma</p>
        </div>

        {/* Form */}
        <div className="p-8 pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium text-center border border-red-100">
                {error}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase ml-1">CORREO ELECTRÓNICO</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail size={18} className="text-gray-400" />
                </div>
                <input
                  type="text" // changed from 'text' to explicitly behave like text but for email logic validation handled in App.tsx
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-green focus:border-transparent outline-none transition-all text-brand-dark font-medium"
                  placeholder="ejemplo@correo.cl"
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase ml-1">Contraseña</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock size={18} className="text-gray-400" />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-green focus:border-transparent outline-none transition-all text-brand-dark font-medium"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-brand-dark hover:bg-gray-800 text-white font-bold py-3 rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 mt-4"
            >
              Ingresar <ArrowRight size={18} />
            </button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-400 text-xs uppercase font-bold">O ingresa como invitado</span>
            </div>
          </div>

          <button
            onClick={onGuestLogin}
            className="w-full bg-brand-green hover:bg-[#7dae28] text-white font-bold py-4 rounded-xl shadow-lg shadow-brand-green/20 transition-all active:scale-95 flex flex-col items-center justify-center gap-1 group"
          >
            <span className="flex items-center gap-2 text-base">
              <Eye size={20} className="group-hover:scale-110 transition-transform"/> Modo Visita
            </span>
            <span className="text-[10px] font-medium opacity-90">Bienvenido a la Agenda Prácticas y Simulación</span>
          </button>

        </div>
        
        <div className="bg-gray-50 p-4 text-center border-t border-gray-100">
          <p className="text-xs text-gray-400">Sistema de Gestión de Alumnos v2.1</p>
        </div>
      </div>
    </div>
  );
};
