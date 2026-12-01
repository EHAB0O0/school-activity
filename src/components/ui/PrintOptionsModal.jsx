import { Printer, Download, List, Layout } from 'lucide-react';

export default function PrintOptionsModal({ isOpen, onClose, onSelect }) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" dir="rtl">
            <div className="bg-[#1e1e24] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden transform transition-all scale-100">
                <div className="bg-[#2a2a35] p-6 text-center border-b border-white/5">
                    <div className="w-16 h-16 bg-indigo-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Printer size={32} className="text-indigo-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white mb-1">طباعة وحفظ الجدول</h3>
                    <p className="text-gray-400 text-sm">اختر تنسيق الجدول وطريقة التصدير المناسبة لك</p>
                </div>

                <div className="p-5 space-y-4">
                    {/* Option 1: Visual Grid */}
                    <div className="p-4 bg-white/5 border border-white/10 rounded-xl space-y-3">
                        <div className="flex items-center gap-3">
                            <div className="bg-indigo-600/20 p-2.5 rounded-lg text-indigo-400 shrink-0">
                                <Layout size={22} />
                            </div>
                            <div className="text-right flex-1">
                                <span className="block font-bold text-white text-sm">صورة الجدول (Visual Grid)</span>
                                <span className="text-xs text-gray-400">عرض الشبكة الأسبوعية الكاملة بشكل أفقي (Landscape).</span>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => onSelect('visual', 'print')}
                                className="py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                            >
                                <Printer size={14} />
                                <span>طباعة</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => onSelect('visual', 'pdf')}
                                className="py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                            >
                                <Download size={14} />
                                <span>حفظ PDF مباشرة</span>
                            </button>
                        </div>
                    </div>

                    {/* Option 2: Agenda List */}
                    <div className="p-4 bg-white/5 border border-white/10 rounded-xl space-y-3">
                        <div className="flex items-center gap-3">
                            <div className="bg-emerald-600/20 p-2.5 rounded-lg text-emerald-400 shrink-0">
                                <List size={22} />
                            </div>
                            <div className="text-right flex-1">
                                <span className="block font-bold text-white text-sm">قائمة تفصيلية (Agenda List)</span>
                                <span className="text-xs text-gray-400">تقرير رسمي مفصل مرتب حسب الأيام (A4 Portrait).</span>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => onSelect('agenda', 'print')}
                                className="py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                            >
                                <Printer size={14} />
                                <span>طباعة</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => onSelect('agenda', 'pdf')}
                                className="py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                            >
                                <Download size={14} />
                                <span>حفظ PDF مباشرة</span>
                            </button>
                        </div>
                    </div>
                </div>

                <div className="p-4 bg-[#18181b] border-t border-white/5 flex justify-center">
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-gray-400 hover:text-white text-sm font-bold transition-colors"
                    >
                        إلغاء الأمر
                    </button>
                </div>
            </div>
        </div>
    );
}
