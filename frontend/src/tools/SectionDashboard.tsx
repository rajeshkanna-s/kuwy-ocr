import React from 'react';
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
        <div className="max-w-6xl mx-auto px-4 py-6">
            <div className="text-center mb-6">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-1">{title}</h1>
                {subtitle && <p className="text-emerald-600 text-xs sm:text-sm max-w-lg mx-auto font-semibold">{subtitle}</p>}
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
                        className="bg-white rounded-2xl border border-slate-200/80 p-5 text-left hover:shadow-md hover:border-primary/30 hover:-translate-y-1 transition-all group cursor-pointer flex flex-col justify-between"
                        style={{ textDecoration: 'none' }}
                    >
                        <div>
                            <div className={`w-10 h-10 ${tool.color} text-white rounded-xl flex items-center justify-center mb-3 group-hover:scale-105 transition-transform shadow-xs`}>
                                <tool.icon size={20} />
                            </div>
                            <div
                                className="font-bold text-slate-900 text-sm mb-1 group-hover:text-primary transition-colors leading-snug"
                                style={{ textDecoration: 'none' }}
                            >
                                {tool.title}
                            </div>
                            <p
                                className="text-xs text-slate-500 leading-relaxed mb-0"
                                style={{ textDecoration: 'none' }}
                            >
                                {tool.desc}
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
