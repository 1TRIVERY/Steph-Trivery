
import React, { useState, useEffect, useRef } from 'react';
import { Camera, Trash2, Upload } from 'lucide-react';

interface LogoProps {
  className?: string;
  isEditable?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = "h-12 w-auto", isEditable = false }) => {
  const [logoSrc, setLogoSrc] = useState<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedLogo = localStorage.getItem('operadorpro_custom_logo');
    if (savedLogo) {
      setLogoSrc(savedLogo);
    }
  }, []);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setLogoSrc(result);
        localStorage.setItem('operadorpro_custom_logo', result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('¿Desea eliminar el logo personalizado y volver al original?')) {
      setLogoSrc(null);
      localStorage.removeItem('operadorpro_custom_logo');
    }
  };

  return (
    <div 
      className={`relative group ${className} flex items-center justify-center`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Logo Display */}
      {logoSrc ? (
        <img 
          src={logoSrc} 
          alt="Logo Institucional" 
          className="h-full w-full object-contain select-none" 
        />
      ) : (
        // Fallback Text/SVG if no logo is uploaded
        <div className="h-full flex items-center justify-center border-2 border-dashed border-gray-300 rounded-lg px-2 w-full text-gray-400 select-none">
           <span className="text-xs font-bold text-center leading-tight">LOGO<br/>INACEX</span>
        </div>
      )}

      {/* Edit Controls (Only for Master User) */}
      {isEditable && isHovered && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] flex items-center justify-center gap-2 rounded-lg animate-in fade-in duration-200 z-50">
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-1.5 bg-white text-brand-dark rounded-full hover:bg-brand-green hover:text-white transition-colors shadow-lg"
            title="Subir Logo (Solo Maestro)"
          >
            <Upload size={14} />
          </button>
          
          {logoSrc && (
            <button 
              onClick={handleRemove}
              className="p-1.5 bg-white text-red-500 rounded-full hover:bg-red-500 hover:text-white transition-colors shadow-lg"
              title="Restaurar Original"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      )}

      {/* Hidden Input */}
      <input 
        type="file" 
        ref={fileInputRef}
        className="hidden"
        accept="image/png, image/jpeg, image/svg+xml, image/webp"
        onChange={handleUpload}
      />
    </div>
  );
};
