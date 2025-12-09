import { Star, Trophy, Users, RefreshCw, Lock, Upload, FileSpreadsheet, X, ChevronRight, Ticket, Clapperboard, Download, ArrowDown } from "lucide-react";

export const ICONS = {
  Zap: Star, // Replaced Zap with Star for "Star Power"
  Star,
  Trophy,
  Users,
  RefreshCw,
  Lock,
  Upload,
  FileSpreadsheet,
  X,
  ChevronRight,
  Ticket,
  Clapperboard,
  Download,
  ArrowDown
};

export const ANIMATION_DURATION_MS = 3500; // Standard single draw
export const BATCH_SPIN_DURATION_MS = 1200; // Increased slightly to allow for deceleration feel
export const BATCH_STEP_DELAY_MS = 600; // Pause to read the name
export const WINNER_DELAY_MS = 2000;
export const CURTAIN_DURATION_MS = 1500;

export const SOUNDS = {
  // Using stable Wikimedia Commons URLs
  DRUMROLL: 'https://upload.wikimedia.org/wikipedia/commons/6/69/Drum_roll.ogg',
  CYMBAL: 'https://upload.wikimedia.org/wikipedia/commons/7/76/Cymbal_Crash.ogg',
  APPLAUSE: 'https://upload.wikimedia.org/wikipedia/commons/9/9d/Applause-large_audience_cheering_and_clapping.ogg',
  TICK: 'https://upload.wikimedia.org/wikipedia/commons/3/36/Mouse_click_sound_effect.ogg'
};