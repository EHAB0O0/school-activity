import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    X, Printer, Download, Award, LayoutTemplate, Type, Shapes, Image as ImageIcon,
    Palette, Sliders, Layers, Undo2, Redo2, Copy, Trash2, Lock, Unlock,
    Eye, EyeOff, AlignRight, AlignCenter, AlignLeft, AlignHorizontalJustifyCenter,
    AlignVerticalJustifyCenter, ChevronRight, ChevronLeft, ZoomIn, ZoomOut,
    Maximize2, Grid, Save, ArrowUp, ArrowDown, Plus, Underline, FileText, Upload
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSettings } from '../../contexts/SettingsContext';
import { sortStudentsArabic, outputHtmlDocument } from '../../utils/reportUtils';
import {
    CERT_WIDTH,
    CERT_HEIGHT,
    CERTIFICATE_TEMPLATES,
    CERTIFICATE_FONTS,
    CERTIFICATE_SMART_TAGS,
    CURATED_COLOR_SWATCHES,
    FRAME_STYLES,
    PATTERN_STYLES,
    resolveCertificateText,
    getVectorBadgeSvg,
    getCertificateBackdropSvg,
    buildBulkCertificatesHtml
} from '../../utils/certificateTemplates';

const CUSTOM_TEMPLATES_STORAGE_KEY = 'school_activity_custom_cert_templates_v1';

const cloneDesign = (d) => JSON.parse(JSON.stringify(d));

export default function BulkPrintCertificatesModal({
    isOpen,
    onClose,
    selectedStudents = [],
    allEvents = []
}) {
    const { settings, schoolInfo } = useSettings();

    const defaultAdminName = (schoolInfo?.educationAdmin && schoolInfo?.educationAdmin !== 'إدارة التعليم بالمنطقة')
        ? schoolInfo.educationAdmin
        : 'إدارة التعليم بالرياض';
    const defaultSchoolName = (schoolInfo?.name && schoolInfo?.name !== 'ثانوية الملك عبدالله')
        ? schoolInfo.name
        : (settings?.schoolName && settings?.schoolName !== 'ثانوية الملك عبدالله' ? settings.schoolName : 'ثانوية الإمام الألوسي');

    const sortedStudents = useMemo(
        () => sortStudentsArabic(selectedStudents, 'name'),
        [selectedStudents]
    );

    // Quick Metadata State (syncs seamlessly with smart tags & templates)
    const [meta, setMeta] = useState({
        activityName: 'الأنشطة والبرامج الطلابية',
        certificateTitle: 'شـهـادة شـكـر وتـقـديـر',
        certificateReason: 'وذلك تقديراً لمشاركته الفاعلة والمتميزة في نشاط ({{activity_name}})، متمنين له دوام التوفيق والنجاح والتميز.',
        schoolName: defaultSchoolName,
        adminName: defaultAdminName,
        supervisorTitle: 'رائد النشاط الطلابي',
        supervisorName: '',
        principalTitle: 'مدير المدرسة',
        principalName: '',
        certificateDate: new Date().toLocaleDateString('ar-SA')
    });

    // Update school/admin defaults when settings load
    useEffect(() => {
        setMeta(prev => ({
            ...prev,
            schoolName: prev.schoolName || defaultSchoolName,
            adminName: prev.adminName || defaultAdminName
        }));
    }, [defaultSchoolName, defaultAdminName]);

    // Design State + Undo/Redo History
    const [design, setDesign] = useState(() => CERTIFICATE_TEMPLATES[0].build({
        certificateTitle: 'شـهـادة شـكـر وتـقـديـر',
        certificateReason: 'وذلك تقديراً لمشاركته الفاعلة والمتميزة في نشاط ({{activity_name}})، متمنين له دوام التوفيق والنجاح والتميز.',
        supervisorTitle: 'رائد النشاط الطلابي',
        supervisorName: '',
        principalTitle: 'مدير المدرسة',
        principalName: ''
    }));
    const [historyPast, setHistoryPast] = useState([]);
    const [historyFuture, setHistoryFuture] = useState([]);

    // Studio UI State
    const [leftToolTab, setLeftToolTab] = useState('templates'); // templates | data | text | elements | uploads | background
    const [inspectorTab, setInspectorTab] = useState('properties'); // properties | layers
    const [selectedElementId, setSelectedElementId] = useState(null);
    const [inlineEditingId, setInlineEditingId] = useState(null);
    const [previewStudentIdx, setPreviewStudentIdx] = useState(0);
    const [showGrid, setShowGrid] = useState(false);
    const [zoomMode, setZoomMode] = useState('fit'); // 'fit' | number
    const [stageSize, setStageSize] = useState({ width: 800, height: 560 });
    const [snapGuides, setSnapGuides] = useState({ vertical: false, horizontal: false });

    // Saved User Templates
    const [customTemplates, setCustomTemplates] = useState(() => {
        try {
            const raw = localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });
    const [savingTemplateName, setSavingTemplateName] = useState('');
    const [showSaveTemplateDialog, setShowSaveTemplateDialog] = useState(false);

    // Output Processing State
    const [isOutputting, setIsOutputting] = useState(false);
    const [activeAction, setActiveAction] = useState(null);

    // Refs for canvas interaction
    const stageContainerRef = useRef(null);
    const dragStateRef = useRef(null);
    const imageUploadInputRef = useRef(null);
    const bgUploadInputRef = useRef(null);

    // Keep previewStudentIdx within bounds
    useEffect(() => {
        if (previewStudentIdx >= sortedStudents.length) {
            setPreviewStudentIdx(0);
        }
    }, [sortedStudents.length, previewStudentIdx]);

    const currentPreviewStudent = sortedStudents[previewStudentIdx] || null;

    // Observe canvas viewport size for automatic fit scaling
    useEffect(() => {
        if (!isOpen || !stageContainerRef.current) return;
        const el = stageContainerRef.current;
        const update = () => {
            setStageSize({
                width: Math.max(320, el.clientWidth - 48),
                height: Math.max(240, el.clientHeight - 48)
            });
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, [isOpen]);

    const fitScale = useMemo(() => {
        const sW = stageSize.width / CERT_WIDTH;
        const sH = stageSize.height / CERT_HEIGHT;
        return Math.max(0.25, Math.min(1.15, Math.min(sW, sH)));
    }, [stageSize]);

    const activeScale = zoomMode === 'fit' ? fitScale : zoomMode;

    // Commit design change with undo history
    const commitDesign = useCallback((updater, pushHistory = true) => {
        setDesign(prev => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            if (pushHistory) {
                setHistoryPast(past => [...past.slice(-29), cloneDesign(prev)]);
                setHistoryFuture([]);
            }
            return next;
        });
    }, []);

    const handleUndo = useCallback(() => {
        setHistoryPast(past => {
            if (past.length === 0) return past;
            const previous = past[past.length - 1];
            setDesign(curr => {
                setHistoryFuture(fut => [cloneDesign(curr), ...fut.slice(0, 29)]);
                return previous;
            });
            return past.slice(0, -1);
        });
    }, []);

    const handleRedo = useCallback(() => {
        setHistoryFuture(fut => {
            if (fut.length === 0) return fut;
            const next = fut[0];
            setDesign(curr => {
                setHistoryPast(past => [...past.slice(-29), cloneDesign(curr)]);
                return next;
            });
            return fut.slice(1);
        });
    }, []);

    const selectedElement = useMemo(
        () => design.elements.find(el => el.id === selectedElementId) || null,
        [design.elements, selectedElementId]
    );

    const updateElement = useCallback((id, patch, pushHistory = true) => {
        commitDesign(prev => ({
            ...prev,
            elements: prev.elements.map(el => (el.id === id ? { ...el, ...patch } : el))
        }), pushHistory);
    }, [commitDesign]);

    const updateCanvasConfig = useCallback((patch, pushHistory = true) => {
        commitDesign(prev => ({
            ...prev,
            canvas: { ...prev.canvas, ...patch }
        }), pushHistory);
    }, [commitDesign]);

    const handleApplyTemplate = (template) => {
        const built = template.build(meta);
        commitDesign(built, true);
        setSelectedElementId(null);
        setInlineEditingId(null);
        toast.success(`تم تطبيق قالب "${template.name}"`);
    };

    const handleDuplicateElement = useCallback((id) => {
        const target = design.elements.find(e => e.id === id);
        if (!target) return;
        const copy = {
            ...cloneDesign(target),
            id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: `${target.name || 'عنصر'} (نسخة)`,
            x: Math.min(CERT_WIDTH - 40, Math.round(target.x + 24)),
            y: Math.min(CERT_HEIGHT - 40, Math.round(target.y + 24)),
            locked: false
        };
        commitDesign(prev => ({ ...prev, elements: [...prev.elements, copy] }), true);
        setSelectedElementId(copy.id);
    }, [design.elements, commitDesign]);

    const handleDeleteElement = useCallback((id) => {
        commitDesign(prev => ({
            ...prev,
            elements: prev.elements.filter(el => el.id !== id)
        }), true);
        if (selectedElementId === id) setSelectedElementId(null);
        if (inlineEditingId === id) setInlineEditingId(null);
    }, [commitDesign, selectedElementId, inlineEditingId]);

    const handleMoveLayer = (id, direction) => {
        commitDesign(prev => {
            const idx = prev.elements.findIndex(e => e.id === id);
            if (idx < 0) return prev;
            const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
            if (targetIdx < 0 || targetIdx >= prev.elements.length) return prev;
            const nextArr = [...prev.elements];
            const [item] = nextArr.splice(idx, 1);
            nextArr.splice(targetIdx, 0, item);
            return { ...prev, elements: nextArr };
        }, true);
    };

    const handleAlignElement = (alignment) => {
        if (!selectedElement || selectedElement.locked) return;
        const patch = {};
        if (alignment === 'center-h') patch.x = Math.round((CERT_WIDTH - selectedElement.width) / 2);
        if (alignment === 'center-v') patch.y = Math.round((CERT_HEIGHT - selectedElement.height) / 2);
        if (alignment === 'right') patch.x = CERT_WIDTH - selectedElement.width - 56;
        if (alignment === 'left') patch.x = 56;
        if (alignment === 'top') patch.y = 56;
        if (alignment === 'bottom') patch.y = CERT_HEIGHT - selectedElement.height - 56;
        updateElement(selectedElement.id, patch, true);
    };

    // Keyboard shortcuts (Undo, Redo, Delete, Duplicate, Arrow nudge)
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            const tag = document.activeElement?.tagName;
            const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || inlineEditingId;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
                e.preventDefault();
                if (e.shiftKey) handleRedo();
                else handleUndo();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isTyping) {
                e.preventDefault();
                handleRedo();
                return;
            }
            if (isTyping) return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedElementId) {
                e.preventDefault();
                handleDuplicateElement(selectedElementId);
                return;
            }
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId) {
                const el = design.elements.find(x => x.id === selectedElementId);
                if (el && !el.locked) {
                    e.preventDefault();
                    handleDeleteElement(selectedElementId);
                }
                return;
            }
            if (selectedElementId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                const el = design.elements.find(x => x.id === selectedElementId);
                if (el && !el.locked) {
                    e.preventDefault();
                    const step = e.shiftKey ? 10 : 2;
                    const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
                    const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
                    updateElement(el.id, { x: Math.round(el.x + dx), y: Math.round(el.y + dy) }, false);
                }
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, inlineEditingId, selectedElementId, design.elements, handleUndo, handleRedo, handleDuplicateElement, handleDeleteElement, updateElement]);

    // Drag & Resize pointer handlers on canvas
    const startDrag = (e, el) => {
        if (e.button !== 0 || el.locked || inlineEditingId === el.id) return;
        e.stopPropagation();
        setSelectedElementId(el.id);

        const startX = e.clientX;
        const startY = e.clientY;
        const origX = el.x;
        const origY = el.y;
        const snapshotBeforeDrag = cloneDesign(design);
        let moved = false;

        dragStateRef.current = { type: 'move', id: el.id };

        const onMove = (moveEvent) => {
            const dx = (moveEvent.clientX - startX) / activeScale;
            const dy = (moveEvent.clientY - startY) / activeScale;
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moved = true;

            let nextX = Math.round(origX + dx);
            let nextY = Math.round(origY + dy);

            // Magnetic snap to horizontal & vertical center of A4 certificate
            const centerX = nextX + el.width / 2;
            const centerY = nextY + el.height / 2;
            let snapV = false;
            let snapH = false;

            if (Math.abs(centerX - CERT_WIDTH / 2) < 8) {
                nextX = Math.round(CERT_WIDTH / 2 - el.width / 2);
                snapV = true;
            }
            if (Math.abs(centerY - CERT_HEIGHT / 2) < 8) {
                nextY = Math.round(CERT_HEIGHT / 2 - el.height / 2);
                snapH = true;
            }
            setSnapGuides({ vertical: snapV, horizontal: snapH });

            setDesign(prev => ({
                ...prev,
                elements: prev.elements.map(item =>
                    item.id === el.id ? { ...item, x: nextX, y: nextY } : item
                )
            }));
        };

        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            setSnapGuides({ vertical: false, horizontal: false });
            dragStateRef.current = null;
            if (moved) {
                setHistoryPast(past => [...past.slice(-29), snapshotBeforeDrag]);
                setHistoryFuture([]);
            }
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    const startResize = (e, el, handle) => {
        if (e.button !== 0 || el.locked) return;
        e.stopPropagation();

        const startX = e.clientX;
        const startY = e.clientY;
        const orig = { x: el.x, y: el.y, width: el.width, height: el.height };
        const snapshotBeforeResize = cloneDesign(design);
        let resized = false;

        const onMove = (moveEvent) => {
            const dx = (moveEvent.clientX - startX) / activeScale;
            const dy = (moveEvent.clientY - startY) / activeScale;
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) resized = true;

            let { x, y, width, height } = orig;
            const minW = 24;
            const minH = el.type === 'shape' ? 2 : 24;

            if (handle.includes('e')) {
                width = Math.max(minW, Math.round(orig.width + dx));
            }
            if (handle.includes('w')) {
                const newW = Math.max(minW, Math.round(orig.width - dx));
                x = Math.round(orig.x + (orig.width - newW));
                width = newW;
            }
            if (handle.includes('s')) {
                height = Math.max(minH, Math.round(orig.height + dy));
            }
            if (handle.includes('n')) {
                const newH = Math.max(minH, Math.round(orig.height - dy));
                y = Math.round(orig.y + (orig.height - newH));
                height = newH;
            }

            setDesign(prev => ({
                ...prev,
                elements: prev.elements.map(item =>
                    item.id === el.id ? { ...item, x, y, width, height } : item
                )
            }));
        };

        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (resized) {
                setHistoryPast(past => [...past.slice(-29), snapshotBeforeResize]);
                setHistoryFuture([]);
            }
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    // Quick Metadata sync helper (updates meta AND keeps corresponding standard elements in sync)
    const handleMetaChange = (key, value) => {
        const nextMeta = { ...meta, [key]: value };
        setMeta(nextMeta);

        if (key === 'certificateTitle') {
            setDesign(prev => ({
                ...prev,
                elements: prev.elements.map(el => el.id === 'el_title' ? { ...el, content: value } : el)
            }));
        } else if (key === 'certificateReason') {
            setDesign(prev => ({
                ...prev,
                elements: prev.elements.map(el => el.id === 'el_reason' ? { ...el, content: value } : el)
            }));
        } else if (key === 'supervisorTitle' || key === 'supervisorName') {
            const titleVal = key === 'supervisorTitle' ? value : nextMeta.supervisorTitle;
            const nameVal = key === 'supervisorName' ? value : nextMeta.supervisorName;
            setDesign(prev => ({
                ...prev,
                elements: prev.elements.map(el => {
                    if (el.id !== 'el_sig_supervisor') return el;
                    const hasSigLine = (el.content || '').includes('التوقيع');
                    return {
                        ...el,
                        content: hasSigLine
                            ? `${titleVal}\n${nameVal || '................................'}\nالتوقيع: ........................`
                            : `${titleVal}\n${nameVal || '................................'}`
                    };
                })
            }));
        } else if (key === 'principalTitle' || key === 'principalName') {
            const titleVal = key === 'principalTitle' ? value : nextMeta.principalTitle;
            const nameVal = key === 'principalName' ? value : nextMeta.principalName;
            setDesign(prev => ({
                ...prev,
                elements: prev.elements.map(el => {
                    if (el.id !== 'el_sig_principal') return el;
                    const hasSigLine = (el.content || '').includes('التوقيع');
                    return {
                        ...el,
                        content: hasSigLine
                            ? `${titleVal}\n${nameVal || '................................'}\nالتوقيع: ........................`
                            : `${titleVal}\n${nameVal || '................................'}`
                    };
                })
            }));
        }
    };

    // Add Element helpers
    const addTextElement = (preset = 'body') => {
        const isDarkBg = design.canvas.backgroundColor === '#141820';
        const defaultColor = isDarkBg ? '#F8F6F0' : (design.canvas.primaryColor || '#111827');
        const presets = {
            heading: { name: 'عنوان جديد', content: 'عنوان رئيسي جديد', fontFamily: 'Amiri', fontSize: 44, fontWeight: 700, width: 600, height: 68 },
            subheading: { name: 'عنوان فرعي', content: 'عنوان فرعي أنيق', fontFamily: 'Cairo', fontSize: 26, fontWeight: 700, width: 520, height: 48 },
            body: { name: 'نص جديد', content: 'اكتب النص المطلوب هنا...', fontFamily: 'Tajawal', fontSize: 19, fontWeight: 500, width: 560, height: 48 },
            student_name: { name: 'اسم الطالب (تلقائي)', content: '{{student_name}}', fontFamily: 'Cairo', fontSize: 38, fontWeight: 800, width: 640, height: 64 },
            student_class: { name: 'الصف والشعبة', content: 'الصف: {{student_class}}', fontFamily: 'Tajawal', fontSize: 18, fontWeight: 600, width: 320, height: 38 },
            activity_name: { name: 'اسم النشاط', content: 'نشاط: {{activity_name}}', fontFamily: 'Cairo', fontSize: 22, fontWeight: 700, width: 560, height: 44 },
            date: { name: 'التاريخ', content: 'التاريخ: {{date}}', fontFamily: 'Tajawal', fontSize: 16, fontWeight: 600, width: 260, height: 36 }
        };
        const p = presets[preset] || presets.body;
        const newEl = {
            id: `el_txt_${Date.now()}`,
            type: 'text',
            name: p.name,
            content: p.content,
            x: Math.round((CERT_WIDTH - p.width) / 2),
            y: Math.round((CERT_HEIGHT - p.height) / 2),
            width: p.width,
            height: p.height,
            fontFamily: p.fontFamily,
            fontSize: p.fontSize,
            fontWeight: p.fontWeight,
            color: defaultColor,
            align: 'center',
            lineHeight: 1.5,
            letterSpacing: 0,
            opacity: 1,
            rotation: 0
        };
        commitDesign(prev => ({ ...prev, elements: [...prev.elements, newEl] }), true);
        setSelectedElementId(newEl.id);
        setInspectorTab('properties');
    };

    const addShapeElement = (shapeKind) => {
        const primary = design.canvas.primaryColor || '#0F3D2E';
        const accent = design.canvas.accentColor || '#B8924A';
        const shapes = {
            rect: { name: 'مستطيل مصمت', shapeType: 'rect', width: 220, height: 80, fill: primary, stroke: 'transparent', strokeWidth: 0, borderRadius: 8 },
            outline: { name: 'إطار مستطيل', shapeType: 'rect', width: 340, height: 110, fill: 'transparent', stroke: accent, strokeWidth: 2, borderRadius: 10 },
            circle: { name: 'دائرة', shapeType: 'circle', width: 110, height: 110, fill: accent, stroke: primary, strokeWidth: 2, borderRadius: 9999 },
            line: { name: 'خط فاصل أفقي', shapeType: 'rect', width: 320, height: 3, fill: accent, stroke: 'transparent', strokeWidth: 0, borderRadius: 2 }
        };
        const s = shapes[shapeKind] || shapes.rect;
        const newEl = {
            id: `el_shp_${Date.now()}`,
            type: 'shape',
            ...s,
            x: Math.round((CERT_WIDTH - s.width) / 2),
            y: Math.round((CERT_HEIGHT - s.height) / 2),
            opacity: 1,
            rotation: 0
        };
        commitDesign(prev => ({ ...prev, elements: [...prev.elements, newEl] }), true);
        setSelectedElementId(newEl.id);
        setInspectorTab('properties');
    };

    const addBadgeElement = (variant, labelName, w = 130, h = 130) => {
        const primary = design.canvas.primaryColor || '#0F3D2E';
        const accent = design.canvas.accentColor || '#B8924A';
        const newEl = {
            id: `el_bdg_${Date.now()}`,
            type: 'badge',
            name: labelName,
            variant,
            label: 'ختم المدرسة',
            x: Math.round((CERT_WIDTH - w) / 2),
            y: Math.round((CERT_HEIGHT - h) / 2),
            width: w,
            height: h,
            primaryColor: design.canvas.backgroundColor === '#141820' ? '#E2E8F0' : primary,
            accentColor: accent,
            opacity: 1,
            rotation: 0
        };
        commitDesign(prev => ({ ...prev, elements: [...prev.elements, newEl] }), true);
        setSelectedElementId(newEl.id);
        setInspectorTab('properties');
    };

    const handleUploadImageFile = (e, target = 'element') => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            toast.error('يرجى اختيار ملف صورة صالح (PNG / JPG / SVG)');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = reader.result;
            if (target === 'background') {
                updateCanvasConfig({ backgroundImage: dataUrl, backgroundImageOpacity: 0.25 }, true);
                toast.success('تم تعيين صورة الخلفية المخصصة');
            } else {
                const newEl = {
                    id: `el_img_${Date.now()}`,
                    type: 'image',
                    name: file.name.slice(0, 22) || 'صورة / شعار',
                    src: dataUrl,
                    x: Math.round((CERT_WIDTH - 150) / 2),
                    y: 70,
                    width: 150,
                    height: 150,
                    objectFit: 'contain',
                    borderRadius: 0,
                    opacity: 1,
                    rotation: 0
                };
                commitDesign(prev => ({ ...prev, elements: [...prev.elements, newEl] }), true);
                setSelectedElementId(newEl.id);
                setInspectorTab('properties');
                toast.success('تمت إضافة الصورة للشهادة');
            }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    // Save / Load Custom User Template
    const handleSaveCustomTemplate = () => {
        const name = savingTemplateName.trim();
        if (!name) {
            toast.error('يرجى إدخال اسم للقالب');
            return;
        }
        const entry = {
            id: `custom_${Date.now()}`,
            name,
            createdAt: new Date().toLocaleDateString('ar-SA'),
            design: cloneDesign(design)
        };
        const nextList = [entry, ...customTemplates].slice(0, 10);
        setCustomTemplates(nextList);
        try {
            localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(nextList));
            toast.success(`تم حفظ القالب "${name}" بنجاح`);
            setSavingTemplateName('');
            setShowSaveTemplateDialog(false);
        } catch {
            toast.error('حجم الصور المرفوعة كبير جداً للحفظ في المتصفح');
        }
    };

    const handleDeleteCustomTemplate = (id) => {
        const nextList = customTemplates.filter(t => t.id !== id);
        setCustomTemplates(nextList);
        try {
            localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(nextList));
        } catch { /* ignore */ }
    };

    // Execute Bulk Print or Direct PDF Save
    const handleOutputCertificates = async (mode = 'print') => {
        if (sortedStudents.length === 0) {
            toast.error('لا يوجد طلاب محددون لطباعة الشهادات');
            return;
        }
        setSelectedElementId(null);
        setInlineEditingId(null);
        setIsOutputting(true);
        setActiveAction(mode);

        const toastId = mode === 'pdf'
            ? toast.loading(`جاري توليد ملف PDF لعدد ${sortedStudents.length} شهادة بدقة عالية...`)
            : null;

        try {
            const fullHtml = buildBulkCertificatesHtml(design, sortedStudents, meta);
            const safeActivity = (meta.activityName || 'شهادات_شكر').replace(/\s+/g, '_').slice(0, 35);
            await outputHtmlDocument(fullHtml, `شهادات_${safeActivity}_${sortedStudents.length}_طالب`, {
                mode,
                orientation: 'landscape',
                fullBleed: true,
                pageSelector: '.cert-page',
                viewportWidth: CERT_WIDTH
            });

            if (toastId) {
                toast.success(`تم حفظ ${sortedStudents.length} شهادة في ملف PDF بنجاح`, { id: toastId });
            }
        } catch (err) {
            console.error('Certificate studio output error:', err);
            if (toastId) {
                toast.error('فشل حفظ الشهادات كملف PDF', { id: toastId });
            } else {
                toast.error('فشل طباعة الشهادات');
            }
        } finally {
            setIsOutputting(false);
            setActiveAction(null);
        }
    };

    if (!isOpen) return null;

    const backdropSvgHtml = getCertificateBackdropSvg(design.canvas);

    const toolTabs = [
        { id: 'templates', label: 'القوالب', icon: LayoutTemplate },
        { id: 'data', label: 'البيانات', icon: FileText },
        { id: 'text', label: 'النصوص', icon: Type },
        { id: 'elements', label: 'العناصر', icon: Shapes },
        { id: 'uploads', label: 'الشعارات', icon: ImageIcon },
        { id: 'background', label: 'التصميم', icon: Palette }
    ];

    return (
        <div className="fixed inset-0 z-[130] bg-[#0e1015] text-white flex flex-col font-cairo select-none" dir="rtl">
            {/* Hidden File Inputs */}
            <input
                ref={imageUploadInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleUploadImageFile(e, 'element')}
            />
            <input
                ref={bgUploadInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleUploadImageFile(e, 'background')}
            />

            {/* ==================== TOP STUDIO TOOLBAR ==================== */}
            <div className="h-14 px-3 sm:px-4 bg-[#161922] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
                {/* Right: Brand + Student Batch Info */}
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                        <Award size={19} />
                    </div>
                    <div className="min-w-0 hidden md:block">
                        <h2 className="text-sm font-bold text-white truncate">استوديو تصميم وطباعة الشهادات</h2>
                        <p className="text-[11px] text-slate-400">
                            سيتم توليد <span className="text-amber-400 font-bold">{sortedStudents.length}</span> شهادة مخصصة لكل طالب
                        </p>
                    </div>
                </div>

                {/* Center: Student Preview Switcher + Undo/Redo + Zoom */}
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center">
                    {/* Student Live Preview Switcher */}
                    {sortedStudents.length > 0 && (
                        <div className="flex items-center gap-1 bg-black/40 border border-white/10 rounded-xl px-2 py-1">
                            <button
                                type="button"
                                onClick={() => setPreviewStudentIdx(i => (i - 1 + sortedStudents.length) % sortedStudents.length)}
                                disabled={sortedStudents.length <= 1}
                                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 disabled:opacity-30"
                                title="الطالب السابق"
                            >
                                <ChevronRight size={14} />
                            </button>
                            <div className="px-1.5 text-center max-w-[145px] sm:max-w-[190px]">
                                <div className="text-[11px] font-bold text-white truncate">
                                    {currentPreviewStudent?.name}
                                </div>
                                <div className="text-[9px] text-slate-400">
                                    معاينة {previewStudentIdx + 1} من {sortedStudents.length}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewStudentIdx(i => (i + 1) % sortedStudents.length)}
                                disabled={sortedStudents.length <= 1}
                                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 disabled:opacity-30"
                                title="الطالب التالي"
                            >
                                <ChevronLeft size={14} />
                            </button>
                        </div>
                    )}

                    {/* Undo / Redo */}
                    <div className="flex items-center bg-black/30 border border-white/10 rounded-xl p-0.5">
                        <button
                            type="button"
                            onClick={handleUndo}
                            disabled={historyPast.length === 0}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 disabled:opacity-30"
                            title="تراجع (Ctrl+Z)"
                        >
                            <Undo2 size={15} />
                        </button>
                        <button
                            type="button"
                            onClick={handleRedo}
                            disabled={historyFuture.length === 0}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 disabled:opacity-30"
                            title="إعادة (Ctrl+Y)"
                        >
                            <Redo2 size={15} />
                        </button>
                    </div>

                    {/* Zoom & Grid */}
                    <div className="hidden lg:flex items-center gap-0.5 bg-black/30 border border-white/10 rounded-xl p-0.5">
                        <button
                            type="button"
                            onClick={() => setZoomMode(Math.max(0.35, Number((activeScale - 0.1).toFixed(2))))}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
                            title="تصغير"
                        >
                            <ZoomOut size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setZoomMode('fit')}
                            className={`px-2 py-1 rounded-lg text-[11px] font-mono ${zoomMode === 'fit' ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5'}`}
                            title="ملاءمة للشاشة"
                        >
                            {Math.round(activeScale * 100)}%
                        </button>
                        <button
                            type="button"
                            onClick={() => setZoomMode(Math.min(1.5, Number((activeScale + 0.1).toFixed(2))))}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
                            title="تكبير"
                        >
                            <ZoomIn size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowGrid(g => !g)}
                            className={`p-1.5 rounded-lg transition-colors ${showGrid ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-white/10'}`}
                            title="إظهار / إخفاء شبكة المحاذاة"
                        >
                            <Grid size={14} />
                        </button>
                    </div>
                </div>

                {/* Left: Save Template + Direct PDF + Print + Close */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                        type="button"
                        onClick={() => setShowSaveTemplateDialog(true)}
                        className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-bold transition-colors"
                        title="حفظ التصميم الحالي كقالب لاستخدامه لاحقاً"
                    >
                        <Save size={14} />
                        <span className="hidden xl:inline">حفظ كقالب</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleOutputCertificates('pdf')}
                        disabled={isOutputting || sortedStudents.length === 0}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
                        title="توليد وتحميل جميع الشهادات في ملف PDF واحد مباشرة"
                    >
                        {isOutputting && activeAction === 'pdf' ? (
                            <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <Download size={15} />
                        )}
                        <span>حفظ PDF مباشرة</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleOutputCertificates('print')}
                        disabled={isOutputting || sortedStudents.length === 0}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-lg shadow-amber-600/20 transition-all disabled:opacity-50"
                    >
                        {isOutputting && activeAction === 'print' ? (
                            <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <Printer size={15} />
                        )}
                        <span>طباعة ({sortedStudents.length})</span>
                    </button>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isOutputting}
                        className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors"
                        title="إغلاق الاستوديو"
                    >
                        <X size={18} />
                    </button>
                </div>
            </div>

            {/* ==================== MAIN 3-COLUMN STUDIO BODY ==================== */}
            <div className="flex-1 flex min-h-0 overflow-hidden">
                {/* RIGHT SIDEBAR: Canva-Style Tool Rail + Drawer */}
                <div className="flex shrink-0 bg-[#151821] border-l border-white/10">
                    {/* Vertical Icon Rail */}
                    <div className="w-16 bg-[#11131a] border-l border-white/10 flex flex-col items-center py-2.5 gap-1.5 shrink-0">
                        {toolTabs.map(tab => {
                            const Icon = tab.icon;
                            const isActive = leftToolTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setLeftToolTab(tab.id)}
                                    className={`w-13 py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-all ${
                                        isActive
                                            ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
                                            : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                                    }`}
                                >
                                    <Icon size={17} />
                                    <span className="text-[10px] font-bold">{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Tool Drawer Content */}
                    <div className="w-64 sm:w-72 overflow-y-auto custom-scrollbar p-3.5 space-y-4">
                        {/* --- TAB 1: TEMPLATES --- */}
                        {leftToolTab === 'templates' && (
                            <div className="space-y-3">
                                <div>
                                    <h3 className="text-xs font-bold text-white">5 قوالب عصرية جاهزة</h3>
                                    <p className="text-[11px] text-slate-400 mt-0.5">اختر قالباً ثم عدّل أي عنصر بحرية كاملة على لوحة التصميم</p>
                                </div>

                                <div className="space-y-2.5">
                                    {CERTIFICATE_TEMPLATES.map((tpl) => {
                                        const isCurrent = design.templateId === tpl.id;
                                        const previewDesign = tpl.build(meta);
                                        return (
                                            <button
                                                key={tpl.id}
                                                type="button"
                                                onClick={() => handleApplyTemplate(tpl)}
                                                className={`w-full text-right rounded-xl border p-2 transition-all group ${
                                                    isCurrent
                                                        ? 'bg-indigo-600/15 border-indigo-500 ring-1 ring-indigo-500/40'
                                                        : 'bg-white/[0.03] border-white/10 hover:border-white/25 hover:bg-white/[0.06]'
                                                }`}
                                            >
                                                {/* Live Mini Visual Thumbnail */}
                                                <div
                                                    className="w-full h-24 rounded-lg overflow-hidden relative mb-2 border border-black/30"
                                                    style={{ background: previewDesign.canvas.backgroundColor }}
                                                >
                                                    <div
                                                        className="w-full h-full"
                                                        dangerouslySetInnerHTML={{
                                                            __html: getCertificateBackdropSvg(previewDesign.canvas)
                                                        }}
                                                    />
                                                    <div className="absolute inset-0 flex flex-col items-center justify-center px-3 pointer-events-none">
                                                        <div
                                                            className="text-[11px] font-bold"
                                                            style={{
                                                                color: previewDesign.canvas.backgroundColor === '#141820'
                                                                    ? previewDesign.canvas.accentColor
                                                                    : previewDesign.canvas.primaryColor
                                                            }}
                                                        >
                                                            شهادة شكر وتقدير
                                                        </div>
                                                        <div
                                                            className="w-16 h-[2px] my-1 rounded-full"
                                                            style={{ background: previewDesign.canvas.accentColor }}
                                                        />
                                                        <div
                                                            className="text-[8px] opacity-75"
                                                            style={{
                                                                color: previewDesign.canvas.backgroundColor === '#141820' ? '#E2E8F0' : '#334155'
                                                            }}
                                                        >
                                                            اسم الطالب المتميز
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between gap-2 px-1">
                                                    <div>
                                                        <div className="text-xs font-bold text-white">{tpl.name}</div>
                                                        <div className="text-[10px] text-slate-400 leading-snug">{tpl.subtitle}</div>
                                                    </div>
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        {tpl.previewColors.map((c, idx) => (
                                                            <span
                                                                key={idx}
                                                                className="w-3 h-3 rounded-full border border-white/20"
                                                                style={{ background: c }}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Saved Custom Templates */}
                                {customTemplates.length > 0 && (
                                    <div className="pt-3 border-t border-white/10 space-y-2">
                                        <h4 className="text-xs font-bold text-amber-300">قوالبي المحفوظة ({customTemplates.length})</h4>
                                        {customTemplates.map(ct => (
                                            <div key={ct.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        commitDesign(cloneDesign(ct.design), true);
                                                        toast.success(`تم تحميل قالب "${ct.name}"`);
                                                    }}
                                                    className="text-right flex-1 min-w-0"
                                                >
                                                    <div className="text-xs font-bold text-white truncate">{ct.name}</div>
                                                    <div className="text-[10px] text-slate-400">{ct.createdAt}</div>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteCustomTemplate(ct.id)}
                                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                                                    title="حذف القالب"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* --- TAB 2: QUICK DATA & ACTIVITY --- */}
                        {leftToolTab === 'data' && (
                            <div className="space-y-3">
                                <div>
                                    <h3 className="text-xs font-bold text-white">بيانات الشهادة والنشاط</h3>
                                    <p className="text-[11px] text-slate-400 mt-0.5">تُطبّق تلقائياً على جميع الطلاب المحددين</p>
                                </div>

                                {allEvents.length > 0 && (
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-300 mb-1">اختيار سريع من أنشطة المدرسة:</label>
                                        <select
                                            value=""
                                            onChange={(e) => {
                                                const ev = allEvents.find(x => x.id === e.target.value);
                                                if (ev) {
                                                    handleMetaChange('activityName', ev.title);
                                                    toast.success(`تم تعيين النشاط: ${ev.title}`);
                                                }
                                            }}
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                                        >
                                            <option value="">-- اختر نشاطاً مسجلاً --</option>
                                            {allEvents.slice(0, 60).map(ev => (
                                                <option key={ev.id} value={ev.id}>{ev.title}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-[11px] font-bold text-slate-300 mb-1">اسم النشاط / الفعالية ({'{{activity_name}}'}):</label>
                                    <input
                                        type="text"
                                        value={meta.activityName}
                                        onChange={e => handleMetaChange('activityName', e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-slate-300 mb-1">عنوان الشهادة الرئيسي:</label>
                                    <input
                                        type="text"
                                        value={meta.certificateTitle}
                                        onChange={e => handleMetaChange('certificateTitle', e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-slate-300 mb-1">نص الشكر والتقدير:</label>
                                    <textarea
                                        rows={3}
                                        value={meta.certificateReason}
                                        onChange={e => handleMetaChange('certificateReason', e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white outline-none focus:border-indigo-500 resize-none leading-relaxed"
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-white/10">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-300 mb-1">اسم المدرسة:</label>
                                        <input
                                            type="text"
                                            value={meta.schoolName}
                                            onChange={e => handleMetaChange('schoolName', e.target.value)}
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-300 mb-1">إدارة التعليم:</label>
                                        <input
                                            type="text"
                                            value={meta.adminName}
                                            onChange={e => handleMetaChange('adminName', e.target.value)}
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-300 mb-1">تاريخ الشهادة:</label>
                                        <input
                                            type="text"
                                            value={meta.certificateDate}
                                            onChange={e => handleMetaChange('certificateDate', e.target.value)}
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2 pt-2 border-t border-white/10">
                                    <label className="block text-[11px] font-bold text-amber-300">التوقيعات المعتمدة:</label>
                                    <input
                                        type="text"
                                        placeholder="مسمى المشرف (مثال: رائد النشاط)"
                                        value={meta.supervisorTitle}
                                        onChange={e => handleMetaChange('supervisorTitle', e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                    />
                                    <input
                                        type="text"
                                        placeholder="اسم المشرف (اختياري)"
                                        value={meta.supervisorName}
                                        onChange={e => handleMetaChange('supervisorName', e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                    />
                                    <input
                                        type="text"
                                        placeholder="مسمى المدير"
                                        value={meta.principalTitle}
                                        onChange={e => handleMetaChange('principalTitle', e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                    />
                                    <input
                                        type="text"
                                        placeholder="اسم المدير (اختياري)"
                                        value={meta.principalName}
                                        onChange={e => handleMetaChange('principalName', e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                    />
                                </div>
                            </div>
                        )}

                        {/* --- TAB 3: ADD TEXT & SMART VARIABLES --- */}
                        {leftToolTab === 'text' && (
                            <div className="space-y-3">
                                <div>
                                    <h3 className="text-xs font-bold text-white">إضافة نصوص جديدة</h3>
                                    <p className="text-[11px] text-slate-400 mt-0.5">اضغط لإدراج مربع نصي قابل للسحب والتعديل</p>
                                </div>

                                <div className="space-y-2">
                                    <button
                                        type="button"
                                        onClick={() => addTextElement('heading')}
                                        className="w-full p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-right transition-colors"
                                    >
                                        <span className="block text-base font-bold text-white" style={{ fontFamily: "'Amiri', serif" }}>إضافة عنوان رئيسي</span>
                                        <span className="text-[10px] text-slate-400">خط أميري فخم • حجم كبير</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => addTextElement('subheading')}
                                        className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-right transition-colors"
                                    >
                                        <span className="block text-sm font-bold text-slate-100">إضافة عنوان فرعي</span>
                                        <span className="text-[10px] text-slate-400">خط كايرو عصري • حجم متوسط</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => addTextElement('body')}
                                        className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-right transition-colors"
                                    >
                                        <span className="block text-xs font-medium text-slate-200">إضافة فقرة نصية أو ملاحظة</span>
                                        <span className="text-[10px] text-slate-400">خط تجوال مقروء</span>
                                    </button>
                                </div>

                                <div className="pt-3 border-t border-white/10 space-y-2">
                                    <h4 className="text-xs font-bold text-emerald-300">حقول ذكية (تتغير تلقائياً لكل طالب)</h4>
                                    <div className="grid grid-cols-1 gap-1.5">
                                        <button type="button" onClick={() => addTextElement('student_name')} className="px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-xs font-bold text-emerald-200 flex items-center justify-between">
                                            <span>+ اسم الطالب</span>
                                            <span className="text-[9px] font-mono opacity-75">{'{{student_name}}'}</span>
                                        </button>
                                        <button type="button" onClick={() => addTextElement('student_class')} className="px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-xs font-bold text-emerald-200 flex items-center justify-between">
                                            <span>+ الصف والشعبة</span>
                                            <span className="text-[9px] font-mono opacity-75">{'{{student_class}}'}</span>
                                        </button>
                                        <button type="button" onClick={() => addTextElement('activity_name')} className="px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-xs font-bold text-emerald-200 flex items-center justify-between">
                                            <span>+ اسم النشاط</span>
                                            <span className="text-[9px] font-mono opacity-75">{'{{activity_name}}'}</span>
                                        </button>
                                        <button type="button" onClick={() => addTextElement('date')} className="px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-xs font-bold text-emerald-200 flex items-center justify-between">
                                            <span>+ التاريخ</span>
                                            <span className="text-[9px] font-mono opacity-75">{'{{date}}'}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* --- TAB 4: ELEMENTS & VECTOR BADGES --- */}
                        {leftToolTab === 'elements' && (
                            <div className="space-y-4">
                                <div>
                                    <h3 className="text-xs font-bold text-white mb-2">أشكال هندسية وخطوط</h3>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button type="button" onClick={() => addShapeElement('rect')} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex flex-col items-center gap-1.5">
                                            <div className="w-10 h-6 rounded bg-amber-500/70" />
                                            <span>مستطيل</span>
                                        </button>
                                        <button type="button" onClick={() => addShapeElement('outline')} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex flex-col items-center gap-1.5">
                                            <div className="w-10 h-6 rounded border-2 border-amber-400" />
                                            <span>إطار مفرغ</span>
                                        </button>
                                        <button type="button" onClick={() => addShapeElement('circle')} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex flex-col items-center gap-1.5">
                                            <div className="w-7 h-7 rounded-full bg-amber-500/70" />
                                            <span>دائرة</span>
                                        </button>
                                        <button type="button" onClick={() => addShapeElement('line')} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex flex-col items-center gap-1.5">
                                            <div className="w-10 h-1 my-2.5 rounded bg-amber-400" />
                                            <span>خط فاصل</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-white/10">
                                    <h3 className="text-xs font-bold text-white mb-2">أوسمة وأختام فيكتور رسمية</h3>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'official_seal', name: 'ختم رسمي', w: 120, h: 120 },
                                            { id: 'award_medal', name: 'ميدالية تميز', w: 108, h: 126 },
                                            { id: 'laurel_crest', name: 'إكليل التفوق', w: 170, h: 102 },
                                            { id: 'geometric_star', name: 'شعار هندسي', w: 112, h: 112 },
                                            { id: 'ornament_divider', name: 'فاصل زخرفي', w: 340, h: 28 }
                                        ].map(badge => (
                                            <button
                                                key={badge.id}
                                                type="button"
                                                onClick={() => addBadgeElement(badge.id, badge.name, badge.w, badge.h)}
                                                className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex flex-col items-center gap-1.5 transition-colors"
                                            >
                                                <div
                                                    className="w-12 h-10 flex items-center justify-center"
                                                    dangerouslySetInnerHTML={{
                                                        __html: getVectorBadgeSvg(badge.id, '#CBD5E1', '#D4AF6A', 'ختم')
                                                    }}
                                                />
                                                <span className="text-[11px] font-bold text-slate-200">{badge.name}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* --- TAB 5: UPLOADS (LOGO / SIGNATURE / STAMP / BG) --- */}
                        {leftToolTab === 'uploads' && (
                            <div className="space-y-4">
                                <div>
                                    <h3 className="text-xs font-bold text-white">رفع الشعارات والتوقيعات</h3>
                                    <p className="text-[11px] text-slate-400 mt-0.5">ارفع شعار المدرسة، شعار الوزارة، أو صورة توقيع شفاف (PNG)</p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => imageUploadInputRef.current?.click()}
                                    className="w-full py-5 px-4 rounded-2xl border-2 border-dashed border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-200 flex flex-col items-center gap-2 transition-colors"
                                >
                                    <Upload size={22} />
                                    <span className="text-xs font-bold">إضافة شعار / توقيع / ختم</span>
                                    <span className="text-[10px] text-indigo-300/70">PNG, JPG, SVG (يدعم الخلفية الشفافة)</span>
                                </button>

                                <div className="pt-3 border-t border-white/10 space-y-2.5">
                                    <h4 className="text-xs font-bold text-slate-200">خلفية صورة مخصصة (اختياري)</h4>
                                    <button
                                        type="button"
                                        onClick={() => bgUploadInputRef.current?.click()}
                                        className="w-full py-3 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex items-center justify-center gap-2"
                                    >
                                        <ImageIcon size={15} />
                                        <span>رفع صورة كخلفية للشهادة</span>
                                    </button>
                                    {design.canvas.backgroundImage && (
                                        <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 space-y-2">
                                            <div className="flex items-center justify-between text-[11px]">
                                                <span className="text-slate-300">شفافية صورة الخلفية</span>
                                                <span className="font-mono text-indigo-300">{Math.round((design.canvas.backgroundImageOpacity ?? 0.25) * 100)}%</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="0.05"
                                                max="1"
                                                step="0.05"
                                                value={design.canvas.backgroundImageOpacity ?? 0.25}
                                                onChange={(e) => updateCanvasConfig({ backgroundImageOpacity: Number(e.target.value) }, false)}
                                                className="w-full accent-indigo-500"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => updateCanvasConfig({ backgroundImage: null }, true)}
                                                className="w-full py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-bold"
                                            >
                                                إزالة صورة الخلفية
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* --- TAB 6: BACKGROUND & FRAME --- */}
                        {leftToolTab === 'background' && (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-white mb-2">لون الورقة (الخلفية)</label>
                                    <div className="flex flex-wrap gap-1.5 mb-2">
                                        {['#FCFBF7', '#FFFFFF', '#FAF8F4', '#F6F2EB', '#F1F5F9', '#141820', '#10233E', '#0F3D2E'].map(c => (
                                            <button
                                                key={c}
                                                type="button"
                                                onClick={() => updateCanvasConfig({ backgroundColor: c }, true)}
                                                className={`w-7 h-7 rounded-lg border-2 transition-transform hover:scale-110 ${
                                                    design.canvas.backgroundColor === c ? 'border-indigo-400 scale-110' : 'border-white/20'
                                                }`}
                                                style={{ background: c }}
                                            />
                                        ))}
                                        <label className="w-7 h-7 rounded-lg border border-dashed border-white/30 flex items-center justify-center cursor-pointer text-[10px] text-slate-300" title="لون مخصص">
                                            +
                                            <input
                                                type="color"
                                                value={design.canvas.backgroundColor}
                                                onChange={(e) => updateCanvasConfig({ backgroundColor: e.target.value }, true)}
                                                className="sr-only"
                                            />
                                        </label>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-300 mb-1.5">اللون الأساسي للإطار</label>
                                        <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl p-1.5">
                                            <input
                                                type="color"
                                                value={design.canvas.primaryColor}
                                                onChange={(e) => updateCanvasConfig({ primaryColor: e.target.value }, true)}
                                                className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                                            />
                                            <span className="text-[10px] font-mono text-slate-300">{design.canvas.primaryColor}</span>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-300 mb-1.5">اللون الثانوي (الذهبي)</label>
                                        <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl p-1.5">
                                            <input
                                                type="color"
                                                value={design.canvas.accentColor}
                                                onChange={(e) => updateCanvasConfig({ accentColor: e.target.value }, true)}
                                                className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                                            />
                                            <span className="text-[10px] font-mono text-slate-300">{design.canvas.accentColor}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-white/10">
                                    <label className="block text-xs font-bold text-white mb-2">نمط الإطار المعماري</label>
                                    <div className="space-y-1.5">
                                        {FRAME_STYLES.map(fs => (
                                            <button
                                                key={fs.id}
                                                type="button"
                                                onClick={() => updateCanvasConfig({ frameStyle: fs.id }, true)}
                                                className={`w-full text-right px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                                                    design.canvas.frameStyle === fs.id
                                                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                                                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]'
                                                }`}
                                            >
                                                {fs.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-white/10 space-y-2">
                                    <label className="block text-xs font-bold text-white">النقش الخلفي الناعم</label>
                                    <select
                                        value={design.canvas.patternStyle || 'none'}
                                        onChange={(e) => updateCanvasConfig({ patternStyle: e.target.value }, true)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                                    >
                                        {PATTERN_STYLES.map(ps => (
                                            <option key={ps.id} value={ps.id}>{ps.label}</option>
                                        ))}
                                    </select>
                                    {design.canvas.patternStyle !== 'none' && (
                                        <div>
                                            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                                                <span>وضوح النقش</span>
                                                <span className="font-mono">{Math.round((design.canvas.patternOpacity ?? 0.05) * 100)}%</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="0"
                                                max="0.16"
                                                step="0.01"
                                                value={design.canvas.patternOpacity ?? 0.05}
                                                onChange={(e) => updateCanvasConfig({ patternOpacity: Number(e.target.value) }, false)}
                                                className="w-full accent-indigo-500"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* ==================== CENTER INTERACTIVE CANVAS STAGE ==================== */}
                <div
                    ref={stageContainerRef}
                    onPointerDown={(e) => {
                        if (e.target === e.currentTarget) {
                            setSelectedElementId(null);
                            setInlineEditingId(null);
                        }
                    }}
                    className="flex-1 bg-[#0b0d12] overflow-auto flex items-center justify-center p-6 relative"
                    style={{
                        backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
                        backgroundSize: '20px 20px'
                    }}
                >
                    {/* Scaled Wrapper */}
                    <div
                        style={{
                            width: Math.round(CERT_WIDTH * activeScale),
                            height: Math.round(CERT_HEIGHT * activeScale),
                            position: 'relative',
                            flexShrink: 0
                        }}
                    >
                        {/* Exact 1123x794 A4 Landscape Certificate Artboard */}
                        <div
                            onPointerDown={(e) => {
                                if (e.target === e.currentTarget) {
                                    setSelectedElementId(null);
                                    setInlineEditingId(null);
                                }
                            }}
                            style={{
                                width: CERT_WIDTH,
                                height: CERT_HEIGHT,
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                transform: `scale(${activeScale})`,
                                transformOrigin: 'top left',
                                overflow: 'hidden',
                                background: design.canvas.backgroundColor,
                                boxShadow: '0 24px 64px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.12)'
                            }}
                        >
                            {/* Backdrop SVG Frame + Pattern */}
                            <div
                                className="absolute inset-0 pointer-events-none"
                                dangerouslySetInnerHTML={{ __html: backdropSvgHtml }}
                            />

                            {/* Custom Uploaded Background Image */}
                            {design.canvas.backgroundImage && (
                                <img
                                    src={design.canvas.backgroundImage}
                                    alt=""
                                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                                    style={{ opacity: design.canvas.backgroundImageOpacity ?? 0.25 }}
                                />
                            )}

                            {/* Optional Alignment Grid Overlay */}
                            {showGrid && (
                                <div
                                    className="absolute inset-0 pointer-events-none z-[500]"
                                    style={{
                                        backgroundImage:
                                            'linear-gradient(to right, rgba(99,102,241,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.18) 1px, transparent 1px)',
                                        backgroundSize: '40px 40px'
                                    }}
                                />
                            )}

                            {/* Magnetic Center Snap Guides */}
                            {snapGuides.vertical && (
                                <div className="absolute top-0 bottom-0 left-1/2 w-[1.5px] bg-indigo-500 pointer-events-none z-[600]" />
                            )}
                            {snapGuides.horizontal && (
                                <div className="absolute left-0 right-0 top-1/2 h-[1.5px] bg-indigo-500 pointer-events-none z-[600]" />
                            )}

                            {/* Interactive Canvas Elements */}
                            {design.elements.map((el, idx) => {
                                if (el.hidden) return null;
                                const isSelected = selectedElementId === el.id;
                                const isEditingInline = inlineEditingId === el.id;
                                const fontDef = CERTIFICATE_FONTS.find(f => f.id === el.fontFamily) || CERTIFICATE_FONTS[0];

                                return (
                                    <div
                                        key={el.id}
                                        onPointerDown={(e) => startDrag(e, el)}
                                        onDoubleClick={(e) => {
                                            e.stopPropagation();
                                            if (el.type === 'text' && !el.locked) {
                                                setSelectedElementId(el.id);
                                                setInlineEditingId(el.id);
                                            }
                                        }}
                                        style={{
                                            position: 'absolute',
                                            left: el.x,
                                            top: el.y,
                                            width: el.width,
                                            height: el.height,
                                            opacity: el.opacity ?? 1,
                                            transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                                            zIndex: idx + 10,
                                            cursor: el.locked ? 'default' : (isEditingInline ? 'text' : 'move'),
                                            outline: isSelected ? '2px solid #6366f1' : '1px solid transparent',
                                            outlineOffset: '2px'
                                        }}
                                        className="group hover:outline-indigo-400/50"
                                    >
                                        {/* Render Content by Element Type */}
                                        {el.type === 'text' && (
                                            isEditingInline ? (
                                                <textarea
                                                    autoFocus
                                                    value={el.content}
                                                    onChange={(e) => updateElement(el.id, { content: e.target.value }, false)}
                                                    onBlur={() => setInlineEditingId(null)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Escape') setInlineEditingId(null);
                                                    }}
                                                    onPointerDown={(e) => e.stopPropagation()}
                                                    style={{
                                                        width: '100%',
                                                        height: '100%',
                                                        background: 'rgba(99,102,241,0.08)',
                                                        border: 'none',
                                                        outline: 'none',
                                                        resize: 'none',
                                                        overflow: 'hidden',
                                                        fontFamily: fontDef.css,
                                                        fontSize: `${el.fontSize || 20}px`,
                                                        fontWeight: el.fontWeight || 700,
                                                        color: el.color || '#111827',
                                                        textAlign: el.align || 'center',
                                                        lineHeight: el.lineHeight || 1.5,
                                                        letterSpacing: `${el.letterSpacing || 0}px`,
                                                        direction: 'rtl'
                                                    }}
                                                />
                                            ) : (
                                                <div
                                                    style={{
                                                        width: '100%',
                                                        height: '100%',
                                                        fontFamily: fontDef.css,
                                                        fontSize: `${el.fontSize || 20}px`,
                                                        fontWeight: el.fontWeight || 700,
                                                        color: el.color || '#111827',
                                                        textAlign: el.align || 'center',
                                                        lineHeight: el.lineHeight || 1.5,
                                                        letterSpacing: `${el.letterSpacing || 0}px`,
                                                        direction: 'rtl',
                                                        whiteSpace: 'pre-wrap',
                                                        wordBreak: 'break-word'
                                                    }}
                                                >
                                                    <span
                                                        style={el.underline ? {
                                                            borderBottom: `3px solid ${el.underlineColor || '#B8924A'}`,
                                                            paddingBottom: '6px',
                                                            display: 'inline-block'
                                                        } : undefined}
                                                    >
                                                        {resolveCertificateText(el.content, currentPreviewStudent, meta)}
                                                    </span>
                                                </div>
                                            )
                                        )}

                                        {el.type === 'shape' && (
                                            <div
                                                style={{
                                                    width: '100%',
                                                    height: '100%',
                                                    background: el.fill || 'transparent',
                                                    border: (el.strokeWidth && el.stroke && el.stroke !== 'transparent')
                                                        ? `${el.strokeWidth}px solid ${el.stroke}`
                                                        : 'none',
                                                    borderRadius: el.shapeType === 'circle' ? '9999px' : `${el.borderRadius ?? 0}px`
                                                }}
                                            />
                                        )}

                                        {el.type === 'badge' && (
                                            <div
                                                className="w-full h-full pointer-events-none"
                                                dangerouslySetInnerHTML={{
                                                    __html: getVectorBadgeSvg(
                                                        el.variant,
                                                        el.primaryColor,
                                                        el.accentColor,
                                                        el.label || 'ختم المدرسة'
                                                    )
                                                }}
                                            />
                                        )}

                                        {el.type === 'image' && el.src && (
                                            <img
                                                src={el.src}
                                                alt=""
                                                draggable={false}
                                                style={{
                                                    width: '100%',
                                                    height: '100%',
                                                    objectFit: el.objectFit || 'contain',
                                                    borderRadius: `${el.borderRadius ?? 0}px`,
                                                    pointerEvents: 'none',
                                                    display: 'block'
                                                }}
                                            />
                                        )}

                                        {/* Selection Resize Handles */}
                                        {isSelected && !el.locked && !isEditingInline && (
                                            <>
                                                {[
                                                    { id: 'nw', style: { left: -6, top: -6, cursor: 'nwse-resize' } },
                                                    { id: 'ne', style: { right: -6, top: -6, cursor: 'nesw-resize' } },
                                                    { id: 'sw', style: { left: -6, bottom: -6, cursor: 'nesw-resize' } },
                                                    { id: 'se', style: { right: -6, bottom: -6, cursor: 'nwse-resize' } },
                                                    { id: 'e', style: { right: -5, top: '50%', marginTop: -8, height: 16, width: 8, cursor: 'ew-resize' } },
                                                    { id: 'w', style: { left: -5, top: '50%', marginTop: -8, height: 16, width: 8, cursor: 'ew-resize' } }
                                                ].map(h => (
                                                    <div
                                                        key={h.id}
                                                        onPointerDown={(ev) => startResize(ev, el, h.id)}
                                                        style={{
                                                            position: 'absolute',
                                                            width: h.style.width || 11,
                                                            height: h.style.height || 11,
                                                            background: '#ffffff',
                                                            border: '2px solid #4f46e5',
                                                            borderRadius: 3,
                                                            zIndex: 999,
                                                            ...h.style
                                                        }}
                                                    />
                                                ))}
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Subtle Floating Helper Tip */}
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/70 border border-white/10 text-[10px] text-slate-300 pointer-events-none hidden md:flex items-center gap-2">
                        <span>اسحب أي عنصر لتحريكه</span>
                        <span>•</span>
                        <span>اضغط مرتين على النص للتعديل المباشر</span>
                        <span>•</span>
                        <span>الأسهم للتحريك الدقيق</span>
                    </div>
                </div>

                {/* ==================== LEFT INSPECTOR PANEL (PROPERTIES + LAYERS) ==================== */}
                <div className="w-64 sm:w-72 shrink-0 bg-[#151821] border-r border-white/10 flex flex-col">
                    {/* Inspector Tabs */}
                    <div className="grid grid-cols-2 border-b border-white/10 bg-[#11131a] p-1.5 gap-1 shrink-0">
                        <button
                            type="button"
                            onClick={() => setInspectorTab('properties')}
                            className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                                inspectorTab === 'properties' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <Sliders size={13} />
                            <span>الخصائص</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setInspectorTab('layers')}
                            className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                                inspectorTab === 'layers' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <Layers size={13} />
                            <span>الطبقات ({design.elements.length})</span>
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-4">
                        {/* --- PROPERTIES INSPECTOR --- */}
                        {inspectorTab === 'properties' && (
                            selectedElement ? (
                                <div className="space-y-3.5">
                                    {/* Element Header & Quick Actions */}
                                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                                        <span className="text-xs font-bold text-white truncate">{selectedElement.name || 'عنصر محدد'}</span>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => updateElement(selectedElement.id, { locked: !selectedElement.locked }, true)}
                                                className={`p-1.5 rounded-lg ${selectedElement.locked ? 'bg-amber-500/20 text-amber-300' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
                                                title={selectedElement.locked ? 'إلغاء القفل' : 'قفل العنصر'}
                                            >
                                                {selectedElement.locked ? <Lock size={13} /> : <Unlock size={13} />}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDuplicateElement(selectedElement.id)}
                                                className="p-1.5 rounded-lg bg-white/5 text-slate-300 hover:bg-white/10"
                                                title="تكرار (Ctrl+D)"
                                            >
                                                <Copy size={13} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteElement(selectedElement.id)}
                                                disabled={selectedElement.locked}
                                                className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 disabled:opacity-30"
                                                title="حذف"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Quick Alignment + Layer Z-Order */}
                                    <div className="space-y-1.5">
                                        <label className="block text-[10px] font-bold text-slate-400">محاذاة العنصر في الصفحة:</label>
                                        <div className="grid grid-cols-4 gap-1">
                                            <button type="button" onClick={() => handleAlignElement('center-h')} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center" title="توسيط أفقي">
                                                <AlignHorizontalJustifyCenter size={14} />
                                            </button>
                                            <button type="button" onClick={() => handleAlignElement('center-v')} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center" title="توسيط عمودي">
                                                <AlignVerticalJustifyCenter size={14} />
                                            </button>
                                            <button type="button" onClick={() => handleMoveLayer(selectedElement.id, 'up')} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center" title="إحضار للأمام">
                                                <ArrowUp size={14} />
                                            </button>
                                            <button type="button" onClick={() => handleMoveLayer(selectedElement.id, 'down')} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center" title="إرسال للخلف">
                                                <ArrowDown size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* TEXT PROPERTIES */}
                                    {selectedElement.type === 'text' && (
                                        <div className="space-y-3 pt-2 border-t border-white/10">
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-300 mb-1">محتوى النص:</label>
                                                <textarea
                                                    rows={3}
                                                    value={selectedElement.content || ''}
                                                    onChange={(e) => updateElement(selectedElement.id, { content: e.target.value }, false)}
                                                    className="w-full bg-black/40 border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-indigo-500 resize-y leading-relaxed"
                                                />
                                                <div className="flex flex-wrap gap-1 mt-1.5">
                                                    {CERTIFICATE_SMART_TAGS.slice(0, 4).map(st => (
                                                        <button
                                                            key={st.tag}
                                                            type="button"
                                                            onClick={() => updateElement(selectedElement.id, { content: `${selectedElement.content || ''} ${st.tag}`.trim() }, true)}
                                                            className="px-1.5 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[9px] font-bold text-emerald-300"
                                                        >
                                                            + {st.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-300 mb-1">نوع الخط العربي:</label>
                                                <select
                                                    value={selectedElement.fontFamily || 'Tajawal'}
                                                    onChange={(e) => updateElement(selectedElement.id, { fontFamily: e.target.value }, true)}
                                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                                                >
                                                    {CERTIFICATE_FONTS.map(f => (
                                                        <option key={f.id} value={f.id}>{f.label}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="block text-[11px] font-bold text-slate-300 mb-1">حجم الخط (px)</label>
                                                    <input
                                                        type="number"
                                                        min={10}
                                                        max={96}
                                                        value={selectedElement.fontSize || 20}
                                                        onChange={(e) => updateElement(selectedElement.id, { fontSize: Math.max(10, Number(e.target.value) || 14) }, true)}
                                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono outline-none focus:border-indigo-500"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-bold text-slate-300 mb-1">سماكة الخط</label>
                                                    <select
                                                        value={selectedElement.fontWeight || 700}
                                                        onChange={(e) => updateElement(selectedElement.id, { fontWeight: Number(e.target.value) }, true)}
                                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                                    >
                                                        <option value={400}>عادي</option>
                                                        <option value={500}>متوسط</option>
                                                        <option value={700}>عريض</option>
                                                        <option value={800}>عريض جداً</option>
                                                        <option value={900}>أثقل</option>
                                                    </select>
                                                </div>
                                            </div>

                                            {/* Align & Underline */}
                                            <div className="flex items-center justify-between gap-1.5">
                                                <div className="grid grid-cols-3 gap-1 flex-1 bg-black/30 p-1 rounded-xl border border-white/10">
                                                    {[
                                                        { id: 'right', icon: AlignRight },
                                                        { id: 'center', icon: AlignCenter },
                                                        { id: 'left', icon: AlignLeft }
                                                    ].map(a => {
                                                        const Icon = a.icon;
                                                        return (
                                                            <button
                                                                key={a.id}
                                                                type="button"
                                                                onClick={() => updateElement(selectedElement.id, { align: a.id }, true)}
                                                                className={`py-1 rounded-lg flex items-center justify-center ${
                                                                    selectedElement.align === a.id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                                                                }`}
                                                            >
                                                                <Icon size={14} />
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => updateElement(selectedElement.id, { underline: !selectedElement.underline, underlineColor: selectedElement.underlineColor || design.canvas.accentColor }, true)}
                                                    className={`p-2 rounded-xl border ${selectedElement.underline ? 'bg-amber-500/20 border-amber-500/50 text-amber-300' : 'bg-white/5 border-white/10 text-slate-400'}`}
                                                    title="تسطير ذهبي تحت النص"
                                                >
                                                    <Underline size={14} />
                                                </button>
                                            </div>

                                            {/* Text Color Swatches */}
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">لون النص:</label>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {CURATED_COLOR_SWATCHES.slice(0, 13).map(c => (
                                                        <button
                                                            key={c}
                                                            type="button"
                                                            onClick={() => updateElement(selectedElement.id, { color: c }, true)}
                                                            className={`w-6 h-6 rounded-md border ${selectedElement.color === c ? 'border-indigo-400 ring-1 ring-indigo-400 scale-110' : 'border-white/20'}`}
                                                            style={{ background: c }}
                                                        />
                                                    ))}
                                                    <label className="w-6 h-6 rounded-md border border-dashed border-white/30 flex items-center justify-center cursor-pointer text-[10px]">
                                                        +
                                                        <input
                                                            type="color"
                                                            value={selectedElement.color || '#111827'}
                                                            onChange={(e) => updateElement(selectedElement.id, { color: e.target.value }, true)}
                                                            className="sr-only"
                                                        />
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Line Height */}
                                            <div>
                                                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                                                    <span>تباعد الأسطر</span>
                                                    <span className="font-mono">{selectedElement.lineHeight || 1.5}</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="1"
                                                    max="2.4"
                                                    step="0.05"
                                                    value={selectedElement.lineHeight || 1.5}
                                                    onChange={(e) => updateElement(selectedElement.id, { lineHeight: Number(e.target.value) }, false)}
                                                    className="w-full accent-indigo-500"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* SHAPE PROPERTIES */}
                                    {selectedElement.type === 'shape' && (
                                        <div className="space-y-3 pt-2 border-t border-white/10">
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="block text-[11px] text-slate-300 mb-1">لون التعبئة</label>
                                                    <div className="flex items-center gap-1.5">
                                                        <input
                                                            type="color"
                                                            value={selectedElement.fill === 'transparent' ? '#ffffff' : (selectedElement.fill || '#0F3D2E')}
                                                            onChange={(e) => updateElement(selectedElement.id, { fill: e.target.value }, true)}
                                                            className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => updateElement(selectedElement.id, { fill: 'transparent' }, true)}
                                                            className="text-[10px] px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
                                                        >
                                                            شفاف
                                                        </button>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] text-slate-300 mb-1">لون الحدود</label>
                                                    <input
                                                        type="color"
                                                        value={selectedElement.stroke === 'transparent' ? '#B8924A' : (selectedElement.stroke || '#B8924A')}
                                                        onChange={(e) => updateElement(selectedElement.id, { stroke: e.target.value, strokeWidth: selectedElement.strokeWidth || 2 }, true)}
                                                        className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                                                    />
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="block text-[11px] text-slate-300 mb-1">سماكة الحد</label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={16}
                                                        value={selectedElement.strokeWidth || 0}
                                                        onChange={(e) => updateElement(selectedElement.id, { strokeWidth: Number(e.target.value) || 0 }, true)}
                                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2 py-1.5 text-xs text-white font-mono"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] text-slate-300 mb-1">استدارة الزوايا</label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={200}
                                                        value={selectedElement.borderRadius || 0}
                                                        onChange={(e) => updateElement(selectedElement.id, { borderRadius: Number(e.target.value) || 0 }, true)}
                                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2 py-1.5 text-xs text-white font-mono"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* BADGE PROPERTIES */}
                                    {selectedElement.type === 'badge' && (
                                        <div className="space-y-3 pt-2 border-t border-white/10">
                                            {selectedElement.variant === 'official_seal' && (
                                                <div>
                                                    <label className="block text-[11px] text-slate-300 mb-1">نص الختم:</label>
                                                    <input
                                                        type="text"
                                                        value={selectedElement.label || 'ختم المدرسة'}
                                                        onChange={(e) => updateElement(selectedElement.id, { label: e.target.value }, false)}
                                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white"
                                                    />
                                                </div>
                                            )}
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="block text-[11px] text-slate-300 mb-1">اللون الأساسي</label>
                                                    <input
                                                        type="color"
                                                        value={selectedElement.primaryColor || '#0F3D2E'}
                                                        onChange={(e) => updateElement(selectedElement.id, { primaryColor: e.target.value }, true)}
                                                        className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] text-slate-300 mb-1">اللون الذهبي</label>
                                                    <input
                                                        type="color"
                                                        value={selectedElement.accentColor || '#B8924A'}
                                                        onChange={(e) => updateElement(selectedElement.id, { accentColor: e.target.value }, true)}
                                                        className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* IMAGE PROPERTIES */}
                                    {selectedElement.type === 'image' && (
                                        <div className="space-y-3 pt-2 border-t border-white/10">
                                            <div>
                                                <label className="block text-[11px] text-slate-300 mb-1">احتواء الصورة</label>
                                                <select
                                                    value={selectedElement.objectFit || 'contain'}
                                                    onChange={(e) => updateElement(selectedElement.id, { objectFit: e.target.value }, true)}
                                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white"
                                                >
                                                    <option value="contain">كامل الشعار (Contain)</option>
                                                    <option value="cover">ملء الإطار (Cover)</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] text-slate-300 mb-1">استدارة الحواف</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={200}
                                                    value={selectedElement.borderRadius || 0}
                                                    onChange={(e) => updateElement(selectedElement.id, { borderRadius: Number(e.target.value) || 0 }, true)}
                                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* COMMON OPACITY, ROTATION & DIMENSIONS */}
                                    <div className="space-y-2.5 pt-2.5 border-t border-white/10">
                                        <div>
                                            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                                                <span>الشفافية</span>
                                                <span className="font-mono">{Math.round((selectedElement.opacity ?? 1) * 100)}%</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="0.1"
                                                max="1"
                                                step="0.05"
                                                value={selectedElement.opacity ?? 1}
                                                onChange={(e) => updateElement(selectedElement.id, { opacity: Number(e.target.value) }, false)}
                                                className="w-full accent-indigo-500"
                                            />
                                        </div>
                                        <div>
                                            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                                                <span>الدوران</span>
                                                <span className="font-mono">{selectedElement.rotation || 0}°</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="-180"
                                                max="180"
                                                step="1"
                                                value={selectedElement.rotation || 0}
                                                onChange={(e) => updateElement(selectedElement.id, { rotation: Number(e.target.value) }, false)}
                                                className="w-full accent-indigo-500"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="block text-[10px] text-slate-400 mb-1">العرض (W)</label>
                                                <input
                                                    type="number"
                                                    value={Math.round(selectedElement.width)}
                                                    onChange={(e) => updateElement(selectedElement.id, { width: Math.max(20, Number(e.target.value) || 40) }, true)}
                                                    className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-mono"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] text-slate-400 mb-1">الارتفاع (H)</label>
                                                <input
                                                    type="number"
                                                    value={Math.round(selectedElement.height)}
                                                    onChange={(e) => updateElement(selectedElement.id, { height: Math.max(2, Number(e.target.value) || 20) }, true)}
                                                    className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-mono"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-3 space-y-2.5 text-slate-400">
                                    <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-500">
                                        <Maximize2 size={20} />
                                    </div>
                                    <p className="text-xs font-bold text-slate-300">اضغط على أي عنصر في الشهادة</p>
                                    <p className="text-[11px] leading-relaxed text-slate-500">
                                        لتعديل الخط، اللون، الحجم، المحاذاة، أو حذفه وتكراره. يمكنك أيضاً سحب العناصر بالماوس لتغيير أماكنها بحرية.
                                    </p>
                                </div>
                            )
                        )}

                        {/* --- LAYERS PANEL --- */}
                        {inspectorTab === 'layers' && (
                            <div className="space-y-1.5">
                                {[...design.elements].reverse().map((el) => {
                                    const isSel = selectedElementId === el.id;
                                    return (
                                        <div
                                            key={el.id}
                                            onClick={() => setSelectedElementId(el.id)}
                                            className={`p-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                                isSel
                                                    ? 'bg-indigo-600/20 border-indigo-500/60 text-white'
                                                    : 'bg-white/[0.03] border-white/5 text-slate-300 hover:bg-white/[0.07]'
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="text-[11px] font-bold truncate">
                                                    {el.name || (el.type === 'text' ? el.content?.slice(0, 18) : el.type)}
                                                </div>
                                                <div className="text-[9px] text-slate-500">
                                                    {el.type === 'text' ? 'نص' : el.type === 'badge' ? 'وسام / ختم' : el.type === 'image' ? 'صورة' : 'شكل'}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-0.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        updateElement(el.id, { hidden: !el.hidden }, true);
                                                    }}
                                                    className="p-1 rounded hover:bg-white/10 text-slate-400"
                                                    title={el.hidden ? 'إظهار' : 'إخفاء'}
                                                >
                                                    {el.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        updateElement(el.id, { locked: !el.locked }, true);
                                                    }}
                                                    className="p-1 rounded hover:bg-white/10 text-slate-400"
                                                    title={el.locked ? 'فك القفل' : 'قفل'}
                                                >
                                                    {el.locked ? <Lock size={12} className="text-amber-400" /> : <Unlock size={12} />}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Save Custom Template Dialog */}
            {showSaveTemplateDialog && (
                <div className="fixed inset-0 z-[150] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-[#181c26] border border-white/10 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            <Save size={16} className="text-indigo-400" />
                            <span>حفظ التصميم الحالي كقالب</span>
                        </h3>
                        <input
                            type="text"
                            autoFocus
                            placeholder="مثال: قالب تكريم الإذاعة المدرسية"
                            value={savingTemplateName}
                            onChange={(e) => setSavingTemplateName(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleSaveCustomTemplate(); }}
                            className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowSaveTemplateDialog(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
                            >
                                إلغاء
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveCustomTemplate}
                                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                            >
                                حفظ القالب
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
