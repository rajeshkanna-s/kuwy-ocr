import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { DashboardTool } from './dashboardData';
import { useCustomTools } from '@/hooks/useCustomTools';

interface SectionDashboardProps {
    sectionId?: string;
    title: string;
    subtitle?: string;
    tools: DashboardTool[];
    onSelectTool: (tool: string) => void;
}

export const SectionDashboard: React.FC<SectionDashboardProps> = ({ sectionId, title, subtitle, tools, onSelectTool }) => {
    const { hiddenIds } = useCustomTools();
    const visibleTools = tools.filter(t => !hiddenIds.includes(t.id));

    if (visibleTools.length === 0) return null;

    return (
        <div className="max-w-6xl mx-auto px-4 py-8 animate-fade-in">
            <div className="text-center mb-8">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-2">{title}</h1>
                {subtitle && (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs sm:text-sm font-semibold mx-auto">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>{subtitle}</span>
                    </div>
                )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {visibleTools.map(tool => (
                    <div
                        key={tool.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectTool(tool.id)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectTool(tool.id);
                            }
                        }}
                        className="bg-white rounded-2xl border border-slate-200/80 p-5 text-left hover:shadow-xl hover:border-primary/40 hover:-translate-y-1.5 transition-all duration-300 group cursor-pointer flex flex-col justify-between select-none relative overflow-hidden"
                    >
                        <div>
                            <div className="flex items-center justify-between mb-3.5">
                                <div className={`w-11 h-11 ${tool.color} text-white rounded-xl flex items-center justify-center group-hover:scale-115 group-hover:-rotate-6 transition-all duration-300 shadow-sm`}>
                                    <tool.icon size={20} />
                                </div>
                                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 group-hover:text-primary transition-colors">
                                    Instant
                                </span>
                            </div>
                            <div className="tools-card-title mb-1.5 font-bold text-slate-900 group-hover:text-primary transition-colors text-base leading-snug">
                                {tool.title}
                            </div>
                            <p className="tools-card-desc m-0 text-slate-500 text-xs leading-relaxed line-clamp-2">
                                {tool.desc}
                            </p>
                        </div>

                        <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-400 group-hover:text-primary transition-colors">
                            <span>Open Tool</span>
                            <ArrowRight size={14} className="group-hover:translate-x-1.5 transition-transform duration-300" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
