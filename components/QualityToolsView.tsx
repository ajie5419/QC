
import React, { useState } from 'react';
import { ArrowLeft, HelpCircle, GitBranch, FileText, Printer, PenTool, Plus, X, Edit } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export const QualityToolsView: React.FC = () => {
  const { t } = useLanguage();
  const [activeTool, setActiveTool] = useState<'menu' | '5whys' | 'fishbone' | '8d'>('menu');

  const getTitle = () => {
      switch(activeTool) {
          case '5whys': return t('tools.whys');
          case 'fishbone': return t('tools.fishbone');
          case '8d': return t('tools.report8d');
          default: return t('tools.title');
      }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-sm shrink-0">
        <div className="flex items-center gap-3">
          {activeTool !== 'menu' && (
            <button 
                onClick={() => setActiveTool('menu')}
                className="p-1.5 hover:bg-slate-100 rounded-full transition text-slate-500 mr-1"
            >
                <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="p-2 bg-pink-50 text-pink-600 rounded-lg border border-pink-100">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">{getTitle()}</h2>
            <p className="text-xs text-slate-500">{t('tools.subtitle')}</p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTool === 'menu' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
                <ToolCard 
                    title={t('tools.whys')} 
                    subtitle="5 Whys" 
                    desc={t('tools.whysDesc')}
                    icon={<HelpCircle className="w-8 h-8 text-white" />}
                    color="bg-blue-500"
                    onClick={() => setActiveTool('5whys')}
                />
                <ToolCard 
                    title={t('tools.fishbone')} 
                    subtitle="Ishikawa" 
                    desc={t('tools.fishboneDesc')}
                    icon={<GitBranch className="w-8 h-8 text-white" />}
                    color="bg-teal-500"
                    onClick={() => setActiveTool('fishbone')}
                />
                <ToolCard 
                    title={t('tools.report8d')} 
                    subtitle="8D Problem Solving" 
                    desc={t('tools.report8dDesc')}
                    icon={<FileText className="w-8 h-8 text-white" />}
                    color="bg-indigo-500"
                    onClick={() => setActiveTool('8d')}
                />
            </div>
        )}

        {activeTool === '5whys' && <FiveWhysTool />}
        {activeTool === 'fishbone' && <FishboneTool />}
        {activeTool === '8d' && <EightDTool />}
      </div>
    </div>
  );
};

const ToolCard = ({ title, subtitle, desc, icon, color, onClick }: any) => (
    <div 
        onClick={onClick}
        className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 cursor-pointer hover:shadow-md hover:border-slate-300 transition-all group relative overflow-hidden"
    >
        <div className={`absolute top-0 right-0 w-24 h-24 ${color} opacity-5 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110`}></div>
        <div className={`w-14 h-14 ${color} rounded-2xl flex items-center justify-center shadow-lg shadow-slate-200 mb-6 group-hover:-translate-y-1 transition-transform`}>
            {icon}
        </div>
        <h3 className="text-lg font-bold text-slate-800">{title}</h3>
        <p className="text-xs font-medium text-slate-500 mb-3">{subtitle}</p>
        <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
    </div>
);

// --- 5 Whys Tool ---
const FiveWhysTool = () => {
    const { t } = useLanguage();
    const [problem, setProblem] = useState('');
    const [whys, setWhys] = useState(['', '', '', '', '']);
    const [rootCause, setRootCause] = useState('');

    const updateWhy = (index: number, val: string) => {
        const newWhys = [...whys];
        newWhys[index] = val;
        setWhys(newWhys);
        if (val && index === whys.length - 1) setRootCause(val);
    };

    const handlePrint = () => window.print();

    return (
        <div className="max-w-3xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200 p-8 print:shadow-none print:border-none">
            <div className="mb-8">
                <label className="block text-sm font-bold text-slate-700 uppercase mb-2">{t('tools.problem')}</label>
                <textarea 
                    value={problem}
                    onChange={(e) => setProblem(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none"
                    placeholder={t('tools.problemPlaceholder')}
                    rows={2}
                />
            </div>
            <div className="space-y-4 relative">
                <div className="absolute left-4 top-4 bottom-4 w-0.5 bg-slate-100"></div>
                {whys.map((why, idx) => (
                    <div key={idx} className="relative pl-12 group">
                        <div className="absolute left-0 top-3 w-8 h-8 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 font-bold text-sm z-10 group-focus-within:bg-blue-600 group-focus-within:text-white transition-colors">
                            {idx + 1}
                        </div>
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Why?</label>
                        <input 
                            type="text"
                            value={why}
                            onChange={(e) => updateWhy(idx, e.target.value)}
                            className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                            placeholder={idx === 0 ? t('tools.whyPlaceholder1') : t('tools.whyPlaceholderN')}
                        />
                        {idx < 4 && <div className="absolute left-4 top-full h-4 w-0.5 bg-slate-200"></div>}
                    </div>
                ))}
            </div>
            <div className="mt-8 p-6 bg-green-50 rounded-xl border border-green-100">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-5 h-5 bg-green-200 rounded-full"></div>
                    <h3 className="font-bold text-green-800">{t('tools.rootCause')}</h3>
                </div>
                <textarea 
                    value={rootCause}
                    onChange={(e) => setRootCause(e.target.value)}
                    className="w-full bg-white border border-green-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-green-500/20 outline-none"
                    placeholder={t('tools.rootCausePlaceholder')}
                    rows={2}
                />
            </div>
            <div className="mt-6 flex justify-end gap-3 print:hidden">
                <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-900 transition">
                    <Printer className="w-4 h-4" /> {t('action.print')}
                </button>
            </div>
        </div>
    );
};

// --- Interactive Fishbone Tool ---
const FishboneTool = () => {
    const { t } = useLanguage();
    const [effect, setEffect] = useState('');
    const categories = ['man', 'machine', 'material', 'method', 'measure', 'env'];
    const [data, setData] = useState<Record<string, string[]>>({
        man: [], machine: [], material: [], method: [], measure: [], env: []
    });
    
    // UI State for Editing
    const [editingNode, setEditingNode] = useState<{cat: string, index: number} | null>(null);
    const [editValue, setEditValue] = useState('');
    const [addCategory, setAddCategory] = useState<string | null>(null);
    const [addValue, setAddValue] = useState('');

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (addCategory && addValue.trim()) {
            setData(prev => ({
                ...prev,
                [addCategory]: [...prev[addCategory], addValue.trim()]
            }));
            setAddCategory(null);
            setAddValue('');
        }
    };

    const handleEditSave = () => {
        if (editingNode) {
            if (editValue.trim() === '') {
                // Delete
                setData(prev => ({
                    ...prev,
                    [editingNode.cat]: prev[editingNode.cat].filter((_, i) => i !== editingNode.index)
                }));
            } else {
                // Update
                setData(prev => {
                    const newArr = [...prev[editingNode.cat]];
                    newArr[editingNode.index] = editValue.trim();
                    return { ...prev, [editingNode.cat]: newArr };
                });
            }
            setEditingNode(null);
            setEditValue('');
        }
    };

    const handleNodeClick = (cat: string, index: number, val: string) => {
        setEditingNode({ cat, index });
        setEditValue(val);
    };

    // SVG Layout Constants
    const width = 800;
    const height = 500;
    const spineY = height / 2;
    const spineStart = 50;
    const spineEnd = 700;
    const topRibs = ['man', 'machine', 'material'];
    const bottomRibs = ['method', 'measure', 'env'];

    const renderRib = (cat: string, x: number, isTop: boolean) => {
        const yStart = spineY;
        const yEnd = isTop ? 50 : 450;
        const xEnd = x - 50; // Angled back
        const label = t(`tools.${cat}`);
        
        return (
            <g key={cat}>
                {/* Rib Line */}
                <line x1={x} y1={yStart} x2={xEnd} y2={yEnd} stroke="#64748b" strokeWidth="2" />
                
                {/* Category Label Box */}
                <rect x={xEnd - 60} y={isTop ? yEnd - 30 : yEnd} width="120" height="30" rx="4" fill="#f1f5f9" stroke="#cbd5e1" />
                <text x={xEnd} y={isTop ? yEnd - 10 : yEnd + 20} textAnchor="middle" fontSize="12" fontWeight="bold" fill="#475569">{label}</text>
                
                {/* Click Zone to Add Cause */}
                <circle 
                    cx={xEnd} cy={isTop ? yEnd + 40 : yEnd - 40} r="10" 
                    fill="#3b82f6" fillOpacity="0.1" stroke="#3b82f6" strokeWidth="1" 
                    className="cursor-pointer hover:fill-opacity-100 hover:text-white transition-all"
                    onClick={() => { setAddCategory(cat); setAddValue(''); }}
                />
                <text x={xEnd} y={isTop ? yEnd + 44 : yEnd - 36} textAnchor="middle" fontSize="14" fill="#3b82f6" pointerEvents="none" fontWeight="bold">+</text>

                {/* Causes */}
                {data[cat].map((cause, idx) => {
                    const t = (idx + 1) / (data[cat].length + 1);
                    const causeX = xEnd + (x - xEnd) * t;
                    const causeY = yEnd + (yStart - yEnd) * t;
                    const lineLen = 80;
                    
                    return (
                        <g key={idx} onClick={() => handleNodeClick(cat, idx, cause)} className="cursor-pointer group">
                            <line x1={causeX} y1={causeY} x2={causeX + lineLen} y2={causeY} stroke="#94a3b8" strokeWidth="1" />
                            <text x={causeX + 5} y={causeY - 5} fontSize="11" fill="#1e293b" className="group-hover:fill-blue-600 group-hover:font-bold">{cause}</text>
                            <circle cx={causeX} cy={causeY} r="3" fill="#64748b" className="group-hover:fill-blue-500" />
                        </g>
                    );
                })}
            </g>
        );
    };

    return (
        <div className="space-y-6">
            
            {/* Effect Input */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                <label className="font-bold text-slate-700 uppercase text-sm">{t('tools.effect')}:</label>
                <input 
                    type="text" 
                    value={effect} 
                    onChange={e => setEffect(e.target.value)} 
                    className="flex-1 border-b border-slate-300 focus:border-blue-500 outline-none px-2 py-1 text-lg font-medium text-slate-800"
                    placeholder="Enter the main problem..."
                />
            </div>

            {/* Modals for Add/Edit */}
            {addCategory && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-xl shadow-xl w-80 animate-in zoom-in-95">
                        <h3 className="font-bold text-slate-700 mb-2">Add Cause to {t(`tools.${addCategory}`)}</h3>
                        <form onSubmit={handleAdd}>
                            <input 
                                autoFocus
                                value={addValue} 
                                onChange={e => setAddValue(e.target.value)} 
                                className="w-full border rounded px-3 py-2 text-sm mb-4 outline-none focus:ring-2 focus:ring-blue-500/20"
                                placeholder="Enter cause..." 
                            />
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setAddCategory(null)} className="px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 rounded">{t('action.cancel')}</button>
                                <button type="submit" className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700">{t('action.add')}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {editingNode && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-xl shadow-xl w-80 animate-in zoom-in-95">
                        <h3 className="font-bold text-slate-700 mb-2">Edit Cause</h3>
                        <input 
                            autoFocus
                            value={editValue} 
                            onChange={e => setEditValue(e.target.value)} 
                            className="w-full border rounded px-3 py-2 text-sm mb-4 outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                        <div className="flex justify-between items-center">
                            <button onClick={() => { setEditValue(''); handleEditSave(); }} className="text-red-500 text-xs hover:underline">{t('action.delete')}</button>
                            <div className="flex gap-2">
                                <button onClick={() => setEditingNode(null)} className="px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 rounded">{t('action.cancel')}</button>
                                <button onClick={handleEditSave} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700">{t('action.save')}</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* SVG Diagram */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto p-4 flex justify-center">
                <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="bg-slate-50/30 rounded border border-slate-100">
                    <defs>
                        <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                            <polygon points="0 0, 10 3.5, 0 7" fill="#1e293b" />
                        </marker>
                    </defs>

                    {/* Main Spine */}
                    <line x1={spineStart} y1={spineY} x2={spineEnd} y2={spineY} stroke="#1e293b" strokeWidth="3" markerEnd="url(#arrowhead)" />
                    
                    {/* Head (Effect) */}
                    <rect x={spineEnd + 10} y={spineY - 30} width="140" height="60" rx="8" fill="#fff" stroke="#1e293b" strokeWidth="2" />
                    <text x={spineEnd + 80} y={spineY} textAnchor="middle" dominantBaseline="middle" fontSize="14" fontWeight="bold" fill="#1e293b">
                        {effect || t('tools.effect') + '?'}
                    </text>

                    {/* Ribs */}
                    {topRibs.map((cat, i) => renderRib(cat, 200 + i * 200, true))}
                    {bottomRibs.map((cat, i) => renderRib(cat, 200 + i * 200, false))}

                </svg>
            </div>
            
            <p className="text-center text-xs text-slate-400">Click on branches (+) to add causes. Click on text to edit/delete.</p>
        </div>
    );
};

// --- 8D Tool ---
const EightDTool = () => {
    const { t } = useLanguage();
    const steps = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'];

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            {steps.map((stepKey, idx) => (
                <div key={idx} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="font-bold text-indigo-800 mb-3 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 text-sm font-bold border border-indigo-100">
                            D{idx+1}
                        </div>
                        {t(`tools.${stepKey}`)}
                    </h3>
                    <textarea 
                        className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none"
                        rows={3}
                        placeholder={`${t('action.edit')}...`}
                    />
                </div>
            ))}
            <div className="flex justify-end">
                <button onClick={() => window.print()} className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg hover:bg-indigo-700 transition flex items-center gap-2">
                    <Printer className="w-4 h-4"/> {t('action.print')}
                </button>
            </div>
        </div>
    );
};
