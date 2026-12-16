import React, { useState, useEffect, useMemo } from 'react';
import {
    Plus, LayoutTemplate, Edit3, Copy, Trash2, RotateCcw, Star,
    Braces, Award, Mail, IdCard, Sparkles, X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { db } from '../firebase';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { useSettings } from '../contexts/SettingsContext';
import DesignStudio from '../components/studio/DesignStudio';
import {
    DESIGN_CATEGORIES,
    PAGE_PRESETS,
    hasDynamicTags,
    getCertificateBackdropSvg,
    createBlankDesign
} from '../utils/certificateTemplates';
import {
    subscribeSavedDesignTemplates,
    mergeTemplatesCatalog,
    saveDesignTemplate,
    deleteDesignTemplate,
    getDefaultTemplateIdForCategory,
    setDefaultTemplateIdForCategory
} from '../utils/designTemplatesStore';

export default function DesignStudioPage() {
    const { schoolInfo, settings } = useSettings();
    const [savedTemplates, setSavedTemplates] = useState([]);
    const [activeCategory, setActiveCategory] = useState('all');
    const [editingTemplate, setEditingTemplate] = useState(null);
    const [defaultIdsByCat, setDefaultIdsByCat] = useState({});

    // Create New Template Modal
    const [showNewModal, setShowNewModal] = useState(false);
    const [newName, setNewName] = useState('');
    const [newCategory, setNewCategory] = useState('certificate');
    const [newPagePreset, setNewPagePreset] = useState('a4_landscape');

    // Real students & events for live dynamic-field preview inside studio
    const [sampleStudents, setSampleStudents] = useState([]);
    const [allEvents, setAllEvents] = useState([]);

    const baseMeta = useMemo(() => ({
        schoolName: schoolInfo?.name || settings?.schoolName || 'ثانوية الإمام الألوسي',
        adminName: schoolInfo?.educationAdmin || 'إدارة التعليم بالرياض'
    }), [schoolInfo, settings]);

    useEffect(() => {
        const unsub = subscribeSavedDesignTemplates((list) => {
            setSavedTemplates(list);
        });
        return () => unsub();
    }, []);

    useEffect(() => {
        const map = {};
        DESIGN_CATEGORIES.forEach(c => {
            map[c.id] = getDefaultTemplateIdForCategory(c.id);
        });
        setDefaultIdsByCat(map);
    }, [savedTemplates]);

    // Load students & recent events for realistic live preview & direct printing
    useEffect(() => {
        let mounted = true;
        async function fetchPreviewData() {
            try {
                const [stSnap, evSnap] = await Promise.all([
                    getDocs(query(collection(db, 'students'), limit(60))),
                    getDocs(query(collection(db, 'events'), orderBy('startTime', 'desc'), limit(60)))
                ]);
                if (!mounted) return;
                setSampleStudents(stSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(s => s.active !== false));
                setAllEvents(evSnap.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (err) {
                console.warn('Design studio preview data load notice:', err?.message);
            }
        }
        fetchPreviewData();
        return () => { mounted = false; };
    }, []);

    const catalog = useMemo(
        () => mergeTemplatesCatalog(savedTemplates, baseMeta),
        [savedTemplates, baseMeta]
    );

    const filteredCatalog = useMemo(() => {
        if (activeCategory === 'all') return catalog;
        return catalog.filter(t => t.category === activeCategory);
    }, [catalog, activeCategory]);

    const handleCreateNewTemplate = async (e) => {
        e.preventDefault();
        const trimmed = newName.trim() || 'قالب جديد';
        const blank = createBlankDesign(newCategory, newPagePreset);
        const saved = await saveDesignTemplate({
            id: blank.templateId,
            name: trimmed,
            subtitle: 'قالب مصمم يدوياً',
            category: newCategory,
            isBuiltInOverride: false,
            isDefault: false,
            design: blank
        });
        setShowNewModal(false);
        setNewName('');
        setEditingTemplate({
            ...saved,
            isBuiltIn: false,
            isEdited: false
        });
        toast.success(`تم إنشاء قالب "${trimmed}" وفتحه في المحرر`);
    };

    const handleDuplicateTemplate = async (tpl) => {
        const copyId = `custom_${Date.now()}`;
        const copyDesign = JSON.parse(JSON.stringify(tpl.design));
        copyDesign.templateId = copyId;
        const saved = await saveDesignTemplate({
            id: copyId,
            name: `${tpl.name} (نسخة)`,
            subtitle: tpl.subtitle || 'نسخة مخصصة',
            category: tpl.category || 'certificate',
            isBuiltInOverride: false,
            isDefault: false,
            design: copyDesign
        });
        toast.success(`تم نسخ قالب "${tpl.name}"`);
        setEditingTemplate({ ...saved, isBuiltIn: false, isEdited: false });
    };

    const handleResetBuiltIn = async (tpl) => {
        if (!window.confirm(`هل تريد استعادة قالب "${tpl.name}" إلى تصميمه الأصلي وحذف التعديلات عليه؟`)) return;
        await deleteDesignTemplate(tpl.id);
        toast.success(`تمت استعادة "${tpl.name}" إلى التصميم الأصلي`);
    };

    const handleDeleteCustom = async (tpl) => {
        if (!window.confirm(`هل أنت متأكد من حذف القالب "${tpl.name}" نهائياً؟`)) return;
        await deleteDesignTemplate(tpl.id);
        toast.success(`تم حذف قالب "${tpl.name}"`);
    };

    const handleSetDefault = async (tpl) => {
        setDefaultTemplateIdForCategory(tpl.category, tpl.id);
        setDefaultIdsByCat(prev => ({ ...prev, [tpl.category]: tpl.id }));
        await saveDesignTemplate({
            id: tpl.id,
            name: tpl.name,
            subtitle: tpl.subtitle,
            category: tpl.category,
            isBuiltInOverride: Boolean(tpl.isBuiltIn),
            isDefault: true,
            design: tpl.design
        });
        toast.success(`تم تعيين "${tpl.name}" كقالب افتراضي لقسم (${DESIGN_CATEGORIES.find(c => c.id === tpl.category)?.shortLabel || 'القوالب'})`);
    };

    const getCategoryIcon = (catId) => {
        if (catId === 'certificate') return Award;
        if (catId === 'invitation') return Mail;
        if (catId === 'badge') return IdCard;
        return Sparkles;
    };

    // ==================== STUDIO EDITOR VIEW ====================
    if (editingTemplate) {
        return (
            <div className="p-2 sm:p-4 h-full">
                <DesignStudio
                    mode="page"
                    initialTemplate={editingTemplate}
                    templatesCatalog={catalog}
                    selectedStudents={sampleStudents}
                    allEvents={allEvents}
                    onBack={() => setEditingTemplate(null)}
                />
            </div>
        );
    }

    // ==================== TEMPLATE GALLERY HUB VIEW ====================
    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 font-cairo" dir="rtl">
            {/* Page Hero Header */}
            <div className="bg-slate-900/90 border border-white/10 rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
                <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
                        <LayoutTemplate size={24} />
                    </div>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2 flex-wrap">
                            <span>استوديو القوالب والتصميم</span>
                            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold flex items-center gap-1">
                                <Braces size={12} />
                                يدعم العناصر الديناميكية التلقائية
                            </span>
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed max-w-2xl">
                            عدّل القوالب الـ 5 الأساسية للشهادات أو صمّم قوالبك الخاصة (شهادات، دعوات فعاليات، بطاقات تفويض) وحدّد أماكن العناصر الديناميكية ليتم تعبئتها تلقائياً عند الطباعة.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setNewName('');
                        setNewCategory('certificate');
                        setNewPagePreset('a4_landscape');
                        setShowNewModal(true);
                    }}
                    className="w-full md:w-auto px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all shrink-0"
                >
                    <Plus size={18} />
                    <span>إنشاء قالب جديد</span>
                </button>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap">
                <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                        activeCategory === 'all'
                            ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/20'
                            : 'bg-slate-900/70 text-slate-300 border-white/10 hover:bg-slate-800'
                    }`}
                >
                    الكل ({catalog.length})
                </button>
                {DESIGN_CATEGORIES.map(cat => {
                    const Icon = getCategoryIcon(cat.id);
                    const count = catalog.filter(t => t.category === cat.id).length;
                    const isActive = activeCategory === cat.id;
                    return (
                        <button
                            key={cat.id}
                            type="button"
                            onClick={() => setActiveCategory(cat.id)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                                isActive
                                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/20'
                                    : 'bg-slate-900/70 text-slate-300 border-white/10 hover:bg-slate-800'
                            }`}
                        >
                            <Icon size={14} />
                            <span>{cat.label}</span>
                            <span className="px-1.5 py-0.2 rounded-md bg-black/25 font-mono text-[10px]">{count}</span>
                        </button>
                    );
                })}
            </div>

            {/* Templates Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredCatalog.map((tpl) => {
                    const catObj = DESIGN_CATEGORIES.find(c => c.id === tpl.category) || DESIGN_CATEGORIES[0];
                    const dynamicElementsCount = (tpl.design?.elements || []).filter(
                        el => el.type === 'text' && hasDynamicTags(el.content)
                    ).length;
                    const isDefault = defaultIdsByCat[tpl.category] === tpl.id || (!defaultIdsByCat[tpl.category] && tpl.isDefault);
                    const isDarkPaper = tpl.design?.canvas?.backgroundColor === '#141820';

                    return (
                        <div
                            key={tpl.id}
                            className="bg-slate-900/80 border border-white/10 hover:border-indigo-500/40 rounded-2xl overflow-hidden flex flex-col shadow-xl transition-all group"
                        >
                            {/* Visual Preview Card */}
                            <div
                                onClick={() => setEditingTemplate(tpl)}
                                className="h-44 relative cursor-pointer overflow-hidden border-b border-white/10 flex items-center justify-center p-3 bg-slate-950/80"
                            >
                                <div
                                    className="w-full h-full rounded-xl overflow-hidden relative shadow-lg border border-black/30"
                                    style={{ background: tpl.design?.canvas?.backgroundColor || '#FCFBF7' }}
                                >
                                    <div
                                        className="w-full h-full"
                                        dangerouslySetInnerHTML={{
                                            __html: getCertificateBackdropSvg(tpl.design?.canvas)
                                        }}
                                    />
                                    <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center pointer-events-none">
                                        <div
                                            className="text-base font-bold"
                                            style={{
                                                fontFamily: "'Amiri', serif",
                                                color: isDarkPaper
                                                    ? tpl.design?.canvas?.accentColor
                                                    : tpl.design?.canvas?.primaryColor
                                            }}
                                        >
                                            {tpl.category === 'invitation'
                                                ? 'بطاقة دعوة حضور'
                                                : tpl.category === 'badge'
                                                ? 'بطاقة مشاركة وتفويض'
                                                : 'شهادة شكر وتقدير'}
                                        </div>
                                        <div
                                            className="w-20 h-[2px] my-1.5 rounded-full"
                                            style={{ background: tpl.design?.canvas?.accentColor }}
                                        />
                                        <div
                                            className="text-[11px] font-bold opacity-80"
                                            style={{ color: isDarkPaper ? '#F8F6F0' : '#1E293B' }}
                                        >
                                            {'{{student_name}}'}
                                        </div>
                                    </div>
                                </div>

                                {/* Top Badges */}
                                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                                    <span className="text-[10px] px-2 py-0.5 rounded-lg bg-slate-950/85 border border-white/15 text-slate-200 font-bold backdrop-blur-sm">
                                        {catObj.shortLabel}
                                    </span>
                                    {tpl.isBuiltIn ? (
                                        <span className={`text-[10px] px-2 py-0.5 rounded-lg font-bold backdrop-blur-sm border ${
                                            tpl.isEdited
                                                ? 'bg-indigo-600/90 border-indigo-400 text-white'
                                                : 'bg-slate-900/85 border-white/15 text-amber-300'
                                        }`}>
                                            {tpl.isEdited ? 'أساسي (معدّل)' : 'قالب أساسي'}
                                        </span>
                                    ) : (
                                        <span className="text-[10px] px-2 py-0.5 rounded-lg bg-emerald-600/90 border border-emerald-400 text-white font-bold">
                                            قالبك الخاص
                                        </span>
                                    )}
                                </div>

                                {isDefault && (
                                    <div className="absolute top-3 left-3 text-[10px] px-2 py-0.5 rounded-lg bg-amber-500 text-slate-950 font-extrabold flex items-center gap-1 shadow">
                                        <Star size={11} className="fill-current" />
                                        <span>افتراضي</span>
                                    </div>
                                )}
                            </div>

                            {/* Card Meta + Actions */}
                            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <h3 className="text-sm font-bold text-white truncate">{tpl.name}</h3>
                                        <div className="flex items-center gap-1 shrink-0">
                                            {(tpl.previewColors || []).slice(0, 3).map((c, idx) => (
                                                <span key={idx} className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ background: c }} />
                                            ))}
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-400 mt-1 line-clamp-1">{tpl.subtitle}</p>
                                    <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-bold flex items-center gap-1">
                                            <Braces size={10} />
                                            {dynamicElementsCount} عنصر ديناميكي
                                        </span>
                                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-slate-400 font-mono">
                                            {(tpl.design?.canvas?.width || 1123) >= (tpl.design?.canvas?.height || 794) ? 'أفقي' : 'عمودي'}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
                                    <button
                                        type="button"
                                        onClick={() => setEditingTemplate(tpl)}
                                        className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                                    >
                                        <Edit3 size={14} />
                                        <span>تعديل القالب</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleSetDefault(tpl)}
                                        className={`p-2 rounded-xl border transition-colors ${
                                            isDefault
                                                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                                        }`}
                                        title="اعتماد كقالب افتراضي عند الطباعة"
                                    >
                                        <Star size={14} className={isDefault ? 'fill-current' : ''} />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleDuplicateTemplate(tpl)}
                                        className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors"
                                        title="إنشاء نسخة للتعديل عليها"
                                    >
                                        <Copy size={14} />
                                    </button>

                                    {tpl.isBuiltIn && tpl.isEdited && (
                                        <button
                                            type="button"
                                            onClick={() => handleResetBuiltIn(tpl)}
                                            className="p-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 transition-colors"
                                            title="استعادة التصميم الأصلي"
                                        >
                                            <RotateCcw size={14} />
                                        </button>
                                    )}

                                    {!tpl.isBuiltIn && (
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteCustom(tpl)}
                                            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 transition-colors"
                                            title="حذف القالب"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Create New Template Modal */}
            {showNewModal && (
                <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-slate-900 border border-white/10 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-white flex items-center gap-2">
                                <Plus size={18} className="text-indigo-400" />
                                <span>إنشاء قالب تصميم جديد</span>
                            </h3>
                            <button type="button" onClick={() => setShowNewModal(false)} className="text-slate-400 hover:text-white">
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateNewTemplate} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-300 mb-1.5">اسم القالب:</label>
                                <input
                                    type="text"
                                    required
                                    autoFocus
                                    placeholder="مثال: شهادة تكريم الفائزين / دعوة أولياء الأمور"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-300 mb-1.5">نوع الاستخدام / التصنيف:</label>
                                <select
                                    value={newCategory}
                                    onChange={(e) => {
                                        const cat = e.target.value;
                                        setNewCategory(cat);
                                        const found = DESIGN_CATEGORIES.find(c => c.id === cat);
                                        if (found?.defaultPagePreset) setNewPagePreset(found.defaultPagePreset);
                                    }}
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                                >
                                    {DESIGN_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-300 mb-1.5">مقاس واتجاه الصفحة:</label>
                                <select
                                    value={newPagePreset}
                                    onChange={(e) => setNewPagePreset(e.target.value)}
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                                >
                                    {PAGE_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                                </select>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setShowNewModal(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white">
                                    إلغاء
                                </button>
                                <button type="submit" className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25">
                                    فتح في المحرر
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
