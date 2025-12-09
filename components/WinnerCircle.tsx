import React from 'react';
import { Winner, Contestant } from '../types';
import { ICONS } from '../constants';

interface WinnerCircleProps {
  winners: Winner[];
  remainingContestants: Contestant[];
}

export const WinnerCircle: React.FC<WinnerCircleProps> = ({ winners, remainingContestants }) => {
  
  const handleExport = (type: 'winners' | 'remaining') => {
    if (!window.XLSX) {
      alert("Export engine not ready. Please reload.");
      return;
    }

    const data = type === 'winners' 
      ? winners.map(w => ({ Name: w.name, WonAt: w.wonAt.toLocaleTimeString() }))
      : remainingContestants.map(c => ({ Name: c.name }));

    const fileName = type === 'winners' ? "TPI_2025_Cast_List.xlsx" : "TPI_2025_Remaining_Auditioners.xlsx";
    const sheetName = type === 'winners' ? "Cast List" : "Pool";

    const ws = window.XLSX.utils.json_to_sheet(data);
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, sheetName);
    window.XLSX.writeFile(wb, fileName);
  };

  return (
    <div className="w-full mt-0 border-t-4 border-theatre-gold/20 bg-theatre-black relative pb-20">
      <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-theatre-black border border-theatre-gold/30 px-6 py-2 rounded-full z-10 text-theatre-gold/50 text-xs font-serif tracking-widest uppercase flex items-center gap-2">
         <ICONS.ArrowDown size={14} /> Scroll for Cast List
      </div>

      <div className="w-[90%] md:w-[95%] mx-auto pt-12">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-10 border-b border-theatre-gold/20 pb-6">
          
          <div className="flex items-center gap-4 text-theatre-gold">
            <ICONS.Clapperboard size={32} className="fill-theatre-red/20" />
            <div className="text-center md:text-left">
              <h3 className="text-3xl md:text-4xl font-serif font-black uppercase tracking-[0.2em] text-theatre-cream drop-shadow-md">
                The Cast List
              </h3>
              <p className="text-theatre-gold/60 text-xs tracking-widest uppercase mt-1">
                {winners.length} Roles Filled
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <button 
              onClick={() => handleExport('remaining')}
              className="flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider text-theatre-cream/70 hover:text-white border border-theatre-gold/30 hover:bg-theatre-gold/10 rounded transition-all"
              disabled={remainingContestants.length === 0}
            >
              <ICONS.Download size={14} />
              Export Pool ({remainingContestants.length})
            </button>
            <button 
              onClick={() => handleExport('winners')}
              className="flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider text-theatre-black bg-theatre-gold hover:bg-white border border-theatre-gold hover:border-white rounded transition-all shadow-lg"
              disabled={winners.length === 0}
            >
              <ICONS.Download size={14} />
              Export Cast
            </button>
          </div>
        </div>
        
        {winners.length === 0 ? (
          <div className="text-center py-20 opacity-30">
            <ICONS.Star size={64} className="mx-auto mb-4 text-theatre-gold" />
            <p className="text-theatre-gold font-serif text-xl italic">The stage is empty. Cast your stars!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {winners.map((winner, index) => (
              <div 
                key={winner.id}
                className="flex items-center gap-4 bg-gradient-to-br from-theatre-dark to-black border border-theatre-gold/30 p-4 rounded-lg animate-in slide-in-from-bottom-4 fade-in duration-500 hover:border-theatre-gold hover:scale-[1.02] transition-all group shadow-xl"
                style={{ animationDelay: `${Math.min(index * 50, 500)}ms` }}
              >
                {/* Star Icon */}
                <div className="flex-shrink-0 w-12 h-12 flex items-center justify-center bg-theatre-gold text-theatre-black font-bold rounded-full border-2 border-white shadow-lg group-hover:rotate-12 transition-transform">
                  <ICONS.Zap size={20} fill="currentColor" />
                </div>
                
                <div className="flex flex-col overflow-hidden">
                  <span className="font-serif font-bold text-xl truncate text-theatre-cream group-hover:text-theatre-gold transition-colors tracking-wide">
                    {winner.name}
                  </span>
                  <span className="text-[10px] text-theatre-gold/60 uppercase tracking-widest flex items-center gap-1">
                    <ICONS.Ticket size={10} /> Role Confirmed
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};