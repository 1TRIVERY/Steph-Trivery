
import React, { useEffect, useState } from 'react';

interface Particle {
  id: number;
  left: string;
  animationDuration: string;
  animationDelay: string;
  emoji: string;
}

interface ReactionAnimationProps {
  type: 'angry' | 'rolling' | 'sad' | 'cool';
}

export const ReactionAnimation: React.FC<ReactionAnimationProps> = ({ type }) => {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    const particleCount = 60;
    const newParticles: Particle[] = [];
    
    let emoji = '😡';
    if (type === 'rolling') emoji = '🙄';
    if (type === 'sad') emoji = '😢';
    if (type === 'cool') emoji = '😎';

    for (let i = 0; i < particleCount; i++) {
      newParticles.push({
        id: i,
        left: `${Math.random() * 100}%`,
        // Faster duration for reactions
        animationDuration: `${Math.random() * 2 + 1.5}s`,
        animationDelay: `${Math.random() * 0.5}s`,
        emoji: emoji
      });
    }

    setParticles(newParticles);
  }, [type]);

  return (
    <div className="fixed inset-0 pointer-events-none z-[100] overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute top-[-30px] text-4xl animate-confetti opacity-0"
          style={{
            left: p.left,
            animationDuration: p.animationDuration,
            animationDelay: p.animationDelay,
          }}
        >
          {p.emoji}
        </div>
      ))}
    </div>
  );
};
