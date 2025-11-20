
import React, { useEffect, useState } from 'react';

interface Particle {
  id: number;
  left: string;
  animationDuration: string;
  animationDelay: string;
  backgroundColor: string;
  shape: 'square' | 'circle';
}

export const Celebration: React.FC = () => {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    const colors = [
      '#EF4444', // Red
      '#3B82F6', // Blue
      '#10B981', // Green
      '#F59E0B', // Yellow
      '#8B5CF6', // Purple
      '#EC4899', // Pink
      '#8bbd26', // Brand Green
    ];
    
    const particleCount = 150;
    const newParticles: Particle[] = [];

    for (let i = 0; i < particleCount; i++) {
      newParticles.push({
        id: i,
        left: `${Math.random() * 100}%`,
        // Random duration between 2s and 5s
        animationDuration: `${Math.random() * 3 + 2}s`,
        // Random delay to create a more natural "burst" feel
        animationDelay: `${Math.random() * 0.5}s`,
        backgroundColor: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() > 0.5 ? 'circle' : 'square'
      });
    }

    setParticles(newParticles);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[100] overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          className={`absolute top-[-20px] w-3 h-3 opacity-0 ${p.shape === 'circle' ? 'rounded-full' : 'rounded-sm'} animate-confetti`}
          style={{
            left: p.left,
            backgroundColor: p.backgroundColor,
            animationDuration: p.animationDuration,
            animationDelay: p.animationDelay,
          }}
        />
      ))}
    </div>
  );
};
