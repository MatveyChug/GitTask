import React from 'react';
import {
  BookOpen,
  Brain,
  Code2,
  Dumbbell,
  Flame,
  Heart,
  MonitorSmartphone,
  Music,
  PenTool,
  Sparkles,
  Target,
  Terminal,
} from 'lucide-react';
import { HabitIconKey } from '../types/productivity';

interface HabitIconProps {
  icon: HabitIconKey;
  className?: string;
  color?: string;
}

export const HabitIcon: React.FC<HabitIconProps> = ({
  icon,
  className = 'h-5 w-5',
  color,
}) => {
  const style = color ? { color } : undefined;

  switch (icon) {
    case 'brain':
      return <Brain className={className} style={style} aria-hidden="true" />;
    case 'book':
      return <BookOpen className={className} style={style} aria-hidden="true" />;
    case 'code':
      return <Code2 className={className} style={style} aria-hidden="true" />;
    case 'laptopMobile':
      return <MonitorSmartphone className={className} style={style} aria-hidden="true" />;
    case 'target':
      return <Target className={className} style={style} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} style={style} aria-hidden="true" />;
    case 'dumbbell':
      return <Dumbbell className={className} style={style} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} style={style} aria-hidden="true" />;
    case 'music':
      return <Music className={className} style={style} aria-hidden="true" />;
    case 'pen':
      return <PenTool className={className} style={style} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} style={style} aria-hidden="true" />;
    case 'terminal':
      return <Terminal className={className} style={style} aria-hidden="true" />;
    default:
      return <Target className={className} style={style} aria-hidden="true" />;
  }
};
