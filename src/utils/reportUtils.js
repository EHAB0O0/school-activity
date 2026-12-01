/**
 * Universal Printing & Reporting Utilities
 * Standardized for Saudi Ministry of Education guidelines and high-quality vector printing.
 */

/**
 * Universal Arabic-aware student name sorting (أبجدي)
 */
export const sortStudentsArabic = (list, nameKey = 'name') => {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
        let nameA = '';
        let nameB = '';

        if (typeof a === 'string') {
            nameA = a;
        } else if (a && typeof a === 'object') {
            nameA = a[nameKey] || a.name || a.studentName || a.title || '';
        }

        if (typeof b === 'string') {
            nameB = b;
        } else if (b && typeof b === 'object') {
            nameB = b[nameKey] || b.name || b.studentName || b.title || '';
        }

        return String(nameA).trim().localeCompare(String(nameB).trim(), 'ar', {
            sensitivity: 'base',
            numeric: true
        });
    });
};

/**
 * Rank a grade string: stage (ابتدائي < متوسط < ثانوي) then ordinal (أول..سادس).
 */
const ORDINALS = [
    ['اول', 'أول', 'الاول', 'الأول', 'اولى', 'أولى', '1'],
    ['ثاني', 'الثاني', 'ثانية', '2'],
    ['ثالث', 'الثالث', 'ثالثة', '3'],
    ['رابع', 'الرابع', '4'],
    ['خامس', 'الخامس', '5'],
    ['سادس', 'السادس', '6'],
    ['سابع', '7'], ['ثامن', '8'], ['تاسع', '9'], ['عاشر', '10']
];
const ordinalRank = (str) => {
    if (str === undefined || str === null) return 99;
    const s = String(str).trim();
    if (!s) return 99;
    const num = parseInt(s.replace(/[^\d]/g, ''), 10);
    const tokens = s.split(/[\s\-/]+/);
    for (const tok of tokens) {
        const idx = ORDINALS.findIndex(list => list.includes(tok));
        if (idx !== -1) return idx + 1;
    }
    if (!isNaN(num)) return num;
    return 99;
};
export const getGradeRank = (grade) => {
    const g = String(grade || '').trim();
    if (!g || g.startsWith('غير معروف') || g === 'Unknown') return 9999;
    let stage = 2;
    if (g.includes('ابتدائي')) stage = 0;
    else if (g.includes('متوسط')) stage = 1;
    else if (g.includes('ثانوي')) stage = 2;
    return stage * 100 + ordinalRank(g);
};

/**
 * Sort students by mode:
 * - 'alphabetical': Arabic A-Z
 * - 'class': grouped by grade (أول -> ثالث) then section (1 -> 6) then name
 * - 'points_desc' / 'points_asc': by points (getPoints callback)
 */
export const sortStudentsByMode = (list, mode = 'alphabetical', getPoints = (s) => Number(s?.points) || 0) => {
    const alpha = sortStudentsArabic(list);
    if (mode === 'class') {
        return [...alpha].sort((a, b) => {
            const gr = getGradeRank(a?.grade || a?.class) - getGradeRank(b?.grade || b?.class);
            if (gr !== 0) return gr;
            return ordinalRank(a?.section) - ordinalRank(b?.section);
        });
    }
    if (mode === 'points_desc' || mode === 'points_asc') {
        const dir = mode === 'points_desc' ? -1 : 1;
        return [...alpha].sort((a, b) => dir * ((getPoints(a) || 0) - (getPoints(b) || 0)));
    }
    return alpha;
};

export const STUDENT_SORT_OPTIONS = (pointsLabel = 'النقاط') => [
    { id: 'alphabetical', label: 'أبجدي (أ - ي)', hint: 'ترتيب أسماء الطلاب أبجدياً.' },
    { id: 'class', label: 'حسب الصف والشعبة', hint: 'طلاب كل صف تحت بعض: من أول/1 إلى ثالث/6، وأبجدياً داخل كل شعبة.' },
    { id: 'points_desc', label: `${pointsLabel} (الأعلى أولاً)`, hint: `ترتيب تنازلي حسب ${pointsLabel}.` },
    { id: 'points_asc', label: `${pointsLabel} (الأقل أولاً)`, hint: `ترتيب تصاعدي حسب ${pointsLabel}.` }
];

/**
 * Universal clean class string formatter
 * Prevents trailing hyphens ('غير معروف - ') and ensures standard display.
 */
export const cleanClassString = (stOrClass, grade, section) => {
    if (!stOrClass && !grade && !section) return 'غير معروف';

    const isUnknownGrade = (g) => {
        if (!g) return true;
        const str = String(g).trim();
        return str === 'غير معروف' || str === 'Unknown' || str.startsWith('غير معروف');
    };

    // If student object passed
    if (typeof stOrClass === 'object' && stOrClass !== null) {
        const g = stOrClass.grade;
        const sec = stOrClass.section;
        const cls = stOrClass.class;
        const isUnknown = stOrClass.isGradeUnknown || isUnknownGrade(g) || (cls && String(cls).trim().startsWith('غير معروف'));
        if (isUnknown) return 'غير معروف';

        const cleanG = g ? String(g).replace(/\s*-\s*$/, '').trim() : '';
        const cleanSec = sec ? String(sec).trim() : '';

        if (cleanG && cleanSec) return `${cleanG} - ${cleanSec}`;
        if (cleanG) return cleanG;
        if (cls) return String(cls).replace(/\s*-\s*$/, '').trim();
        return cleanSec || 'غير معروف';
    }

    // If separate string arguments passed
    const isUnknown = isUnknownGrade(grade) || (stOrClass && String(stOrClass).trim().startsWith('غير معروف'));
    if (isUnknown) return 'غير معروف';

    const cleanG = grade ? String(grade).replace(/\s*-\s*$/, '').trim() : '';
    const cleanSec = section ? String(section).trim() : '';

    if (cleanG && cleanSec) return `${cleanG} - ${cleanSec}`;
    if (cleanG) return cleanG;
    if (stOrClass) return String(stOrClass).replace(/\s*-\s*$/, '').trim();
    return cleanSec || 'غير معروف';
};

/**
 * Standard Saudi Ministry of Education 3-Column Report Header
 * Right: المملكة العربية السعودية / وزارة التعليم / إدارة التعليم بالرياض / ثانوية الإمام الالوسي
 * Center: اسم التقرير + اسم الطالب أو النشاط + البيانات الفرعية
 * Left: التواريخ والأوقات وباقي المعلومات المهمة
 */
export const getOfficialReportHeaderHtml = ({
    schoolInfo = {},
    title = 'تقرير النشاط المدرسي',
    subTitle = '',
    studentName = '',
    centerDetails = [],
    leftDetails = [],
    showDate = true,
    showTime = true,
    dateStr = '',
    timeStr = ''
}) => {
    const admin = (schoolInfo?.educationAdmin && schoolInfo?.educationAdmin !== "إدارة التعليم بالمنطقة") 
        ? schoolInfo.educationAdmin 
        : "إدارة التعليم بالرياض";
    const school = (schoolInfo?.name && schoolInfo?.name !== "ثانوية الملك عبدالله") 
        ? schoolInfo.name 
        : "ثانوية الإمام الالوسي";

    const currentDate = dateStr || new Date().toLocaleDateString('ar-SA');
    const currentTime = timeStr || new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });

    const centerDetailsHtml = Array.isArray(centerDetails) && centerDetails.length > 0
        ? `<div class="official-header-details">${centerDetails.filter(Boolean).map(d => `<span>${d}</span>`).join(' • ')}</div>`
        : '';

    const leftDetailsHtml = Array.isArray(leftDetails) && leftDetails.length > 0
        ? leftDetails.filter(Boolean).map(item => {
            if (typeof item === 'object' && item.label) {
                return `<div>${item.label}: <strong>${item.value}</strong></div>`;
            }
            return `<div>${item}</div>`;
        }).join('')
        : '';

    return `
        <div class="official-header">
            <div class="official-header-right">
                <div>المملكة العربية السعودية</div>
                <div>وزارة التعليم</div>
                <div>${admin}</div>
                <div>${school}</div>
            </div>
            <div class="official-header-center">
                <h1 class="official-header-title">${title}</h1>
                ${subTitle ? `<div class="official-header-sub">${subTitle}</div>` : ''}
                ${studentName ? `<div class="official-header-student">اسم الطالب: <strong>${studentName}</strong></div>` : ''}
                ${centerDetailsHtml}
            </div>
            <div class="official-header-left">
                ${showDate ? `<div>التاريخ: <strong>${currentDate}</strong></div>` : ''}
                ${showTime ? `<div>الوقت: <strong>${currentTime}</strong></div>` : ''}
                ${leftDetailsHtml}
            </div>
        </div>
    `;
};

/**
 * Standard Report Footer with Custom Signatures and Notes
 */
export const getOfficialReportFooterHtml = ({
    signatures = [
        { role: 'المعد / المسؤول', name: '________________' },
        { role: 'رائد النشاط الطلابي', name: 'أ. ________________' },
        { role: 'مدير المدرسة', name: 'أ. ________________' }
    ],
    footerNote = '',
    showSignatures = true
} = {}) => {
    if (!showSignatures && !footerNote) return '';

    const sigBoxesHtml = (showSignatures && Array.isArray(signatures)) ? signatures.map(sig => `
        <div class="sig-box">
            <div class="sig-role">${sig.role}</div>
            <div class="sig-name">${sig.name || '________________'}</div>
            <div class="sig-line">التوقيع / الختم</div>
        </div>
    `).join('') : '';

    return `
        <div class="report-footer-container">
            ${footerNote ? `<div class="report-footer-note">${footerNote}</div>` : ''}
            ${showSignatures ? `<div class="footer-signatures">${sigBoxesHtml}</div>` : ''}
        </div>
    `;
};

/**
 * Standard CSS for Printable Documents
 * Supports:
 * - Themes: 'classic' (Official White), 'monochrome' (Ink-Saver B&W), 'dark' (Modern Dark Mode)
 * - Orientation: 'portrait' | 'landscape'
 * - Density: 'standard' | 'compact'
 * - Extra CSS override
 */
export const getStandardPrintStyles = (options = {}) => {
    let extraCss = '';
    let theme = 'classic';
    let orientation = 'portrait';
    let density = 'standard';

    if (typeof options === 'string') {
        extraCss = options;
    } else if (typeof options === 'object' && options !== null) {
        extraCss = options.extraCss || '';
        theme = options.theme || 'classic';
        orientation = options.orientation || 'portrait';
        density = options.density || 'standard';
    }

    const isDark = theme === 'dark';
    const isMonochrome = theme === 'monochrome';
    const isCompact = density === 'compact';

    const pageMargin = isCompact ? '8mm 10mm' : '12mm 15mm';
    const cellPadding = isCompact ? '4px 6px' : '8px 10px';
    const tableFontSize = isCompact ? '10px' : '12px';
    const titleFontSize = isCompact ? '18px' : '20px';

    return `
    @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
    
    @page {
        size: A4 ${orientation};
        margin: ${pageMargin};
    }

    * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
    }

    body {
        font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
        background: ${isDark ? '#090d16' : '#ffffff'} !important;
        color: ${isDark ? '#f1f5f9' : isMonochrome ? '#000000' : '#0f172a'} !important;
        margin: 0;
        padding: 0;
        line-height: 1.5;
        direction: rtl;
    }

    /* Official 3-Column Header */
    .official-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 2px solid ${isDark ? '#38bdf8' : isMonochrome ? '#000000' : '#0f172a'};
        padding-bottom: ${isCompact ? '8px' : '12px'};
        margin-bottom: ${isCompact ? '12px' : '20px'};
        page-break-inside: avoid !important;
        break-inside: avoid !important;
    }

    .official-header-right {
        text-align: right;
        font-size: ${isCompact ? '11px' : '13px'};
        font-weight: 700;
        line-height: 1.5;
        color: ${isDark ? '#e2e8f0' : isMonochrome ? '#000000' : '#1e293b'};
        min-width: ${isCompact ? '140px' : '180px'};
    }

    .official-header-center {
        text-align: center;
        flex: 1;
        padding: 0 10px;
    }

    .official-header-title {
        margin: 0;
        font-size: ${titleFontSize};
        font-weight: 900;
        color: ${isDark ? '#ffffff' : isMonochrome ? '#000000' : '#0f172a'};
        letter-spacing: -0.3px;
    }

    .official-header-sub {
        margin: 2px 0 0;
        font-size: ${isCompact ? '12px' : '14px'};
        font-weight: 700;
        color: ${isDark ? '#38bdf8' : isMonochrome ? '#000000' : '#4338ca'};
    }

    .official-header-student {
        margin: 3px 0 0;
        font-size: ${isCompact ? '12px' : '14px'};
        font-weight: 700;
        color: ${isDark ? '#ffffff' : isMonochrome ? '#000000' : '#0f172a'};
    }

    .official-header-details {
        margin-top: 4px;
        font-size: ${isCompact ? '10px' : '11px'};
        font-weight: 600;
        color: ${isDark ? '#94a3b8' : isMonochrome ? '#333333' : '#64748b'};
    }

    .official-header-left {
        text-align: left;
        font-size: ${isCompact ? '10.5px' : '12px'};
        font-weight: 600;
        line-height: 1.5;
        color: ${isDark ? '#cbd5e1' : isMonochrome ? '#000000' : '#334155'};
        min-width: ${isCompact ? '140px' : '180px'};
        direction: rtl;
    }

    /* Table & Pagination Rules */
    table {
        width: 100%;
        border-collapse: collapse;
        margin-top: ${isCompact ? '10px' : '15px'};
        margin-bottom: ${isCompact ? '12px' : '20px'};
        font-size: ${tableFontSize};
        page-break-inside: auto !important;
        break-inside: auto !important;
    }

    thead {
        display: table-header-group !important;
    }

    tfoot {
        display: table-footer-group !important;
    }

    tr {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
    }

    th, td {
        border: 1px solid ${isDark ? '#1e293b' : isMonochrome ? '#000000' : '#cbd5e1'};
        padding: ${cellPadding};
        text-align: right;
        vertical-align: middle;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        color: ${isDark ? '#f1f5f9' : isMonochrome ? '#000000' : '#0f172a'};
    }

    th {
        background-color: ${isDark ? '#111827' : isMonochrome ? '#ffffff' : '#f1f5f9'} !important;
        color: ${isDark ? '#38bdf8' : isMonochrome ? '#000000' : '#0f172a'} !important;
        font-weight: 800;
        border-bottom: ${isMonochrome ? '2px solid #000000' : isDark ? '2px solid #38bdf8' : '1px solid #cbd5e1'};
    }

    tr:nth-child(even) td {
        background-color: ${isDark ? '#0d131f' : isMonochrome ? '#ffffff' : '#f8fafc'} !important;
    }
    tr:nth-child(odd) td {
        background-color: ${isDark ? '#090d16' : '#ffffff'} !important;
    }

    /* Badges & Tags */
    .badge, .status, .type-pill {
        display: inline-block;
        font-size: ${isCompact ? '9px' : '10px'};
        font-weight: bold;
        padding: 2px 6px;
        border-radius: 4px;
        border: 1px solid ${isDark ? '#334155' : isMonochrome ? '#000000' : '#cbd5e1'};
        background: ${isDark ? '#1e293b' : isMonochrome ? 'transparent' : '#f1f5f9'};
        color: ${isDark ? '#e2e8f0' : isMonochrome ? '#000000' : '#475569'};
    }

    .badge.success, .status.success {
        background: ${isDark ? '#064e3b' : isMonochrome ? 'transparent' : '#ecfdf5'} !important;
        color: ${isDark ? '#34d399' : isMonochrome ? '#000000' : '#059669'} !important;
        border-color: ${isDark ? '#059669' : isMonochrome ? '#000000' : '#a7f3d0'} !important;
    }

    .badge.danger, .status.danger {
        background: ${isDark ? '#4c0519' : isMonochrome ? 'transparent' : '#fef2f2'} !important;
        color: ${isDark ? '#fb7185' : isMonochrome ? '#000000' : '#dc2626'} !important;
        border-color: ${isDark ? '#e11d48' : isMonochrome ? '#000000' : '#fecaca'} !important;
    }

    /* KPI Cards & Containers */
    .kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: ${isCompact ? '8px' : '12px'};
        margin-bottom: ${isCompact ? '12px' : '20px'};
        page-break-inside: avoid !important;
        break-inside: avoid !important;
    }

    .kpi-card {
        background: ${isDark ? '#111827' : isMonochrome ? '#ffffff' : '#f8fafc'};
        border: 1px solid ${isDark ? '#1e293b' : isMonochrome ? '#000000' : '#e2e8f0'};
        border-radius: 8px;
        padding: ${isCompact ? '8px 10px' : '12px 14px'};
        text-align: center;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
    }

    .kpi-label {
        font-size: ${isCompact ? '10px' : '11px'};
        color: ${isDark ? '#94a3b8' : isMonochrome ? '#000000' : '#64748b'};
        font-weight: 700;
        margin-bottom: 3px;
    }

    .kpi-value {
        font-size: ${isCompact ? '14px' : '16px'};
        font-weight: 900;
        color: ${isDark ? '#ffffff' : isMonochrome ? '#000000' : '#0f172a'};
    }

    .kpi-value.points {
        color: ${isDark ? '#34d399' : isMonochrome ? '#000000' : '#059669'};
    }

    /* Official Signatures Footer */
    .report-footer-container {
        margin-top: ${isCompact ? '20px' : '30px'};
        page-break-inside: avoid !important;
        break-inside: avoid !important;
    }

    .report-footer-note {
        padding: 8px 12px;
        background: ${isDark ? '#111827' : isMonochrome ? '#ffffff' : '#f8fafc'};
        border: 1px dashed ${isDark ? '#334155' : isMonochrome ? '#000000' : '#cbd5e1'};
        border-radius: 6px;
        font-size: ${isCompact ? '10px' : '11px'};
        color: ${isDark ? '#94a3b8' : isMonochrome ? '#000000' : '#64748b'};
        margin-bottom: ${isCompact ? '15px' : '20px'};
        text-align: center;
    }

    .footer-signatures {
        display: flex;
        justify-content: space-around;
        text-align: center;
        font-size: ${isCompact ? '11px' : '13px'};
        font-weight: 700;
        color: ${isDark ? '#e2e8f0' : isMonochrome ? '#000000' : '#1e293b'};
        page-break-inside: avoid !important;
        break-inside: avoid !important;
    }

    .sig-box {
        min-width: ${isCompact ? '140px' : '180px'};
    }

    .sig-role {
        font-weight: 800;
    }

    .sig-name {
        margin-top: 4px;
        font-size: ${isCompact ? '10.5px' : '12px'};
        color: ${isDark ? '#94a3b8' : isMonochrome ? '#000000' : '#475569'};
    }

    .sig-line {
        margin-top: ${isCompact ? '25px' : '40px'};
        border-top: 1px dashed ${isDark ? '#475569' : isMonochrome ? '#000000' : '#64748b'};
        padding-top: 4px;
        font-size: ${isCompact ? '9.5px' : '11px'};
        color: ${isDark ? '#94a3b8' : isMonochrome ? '#000000' : '#64748b'};
    }

    ${extraCss}
    `;
};

/**
 * Execute native vector printing via an isolated invisible iframe.
 * Gives crisp vector text, proper @page styling, automatic repeating thead, and Save to PDF capability.
 */
export const printHtmlDocument = (htmlContent, docTitle = 'تقرير النشاط المدرسي') => {
    return new Promise((resolve) => {
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const docIframe = iframe.contentWindow.document;
        docIframe.open();
        docIframe.write(htmlContent);
        docIframe.close();

        setTimeout(() => {
            try {
                iframe.contentWindow.focus();
                iframe.contentWindow.print();
            } catch (err) {
                console.error("Print error:", err);
            }
            setTimeout(() => {
                if (document.body.contains(iframe)) {
                    document.body.removeChild(iframe);
                }
                resolve();
            }, 2500);
        }, 700);
    });
};

const sanitizePdfFilename = (docTitle = 'تقرير_النشاط_المدرسي') => {
    const cleaned = String(docTitle || 'تقرير_النشاط_المدرسي')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .replace(/\s+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 120);
    return `${cleaned || 'report'}.pdf`;
};

const parseCssColorToRgb = (cssColor) => {
    if (!cssColor || cssColor === 'transparent' || cssColor === 'rgba(0, 0, 0, 0)') {
        return [255, 255, 255];
    }
    const rgbMatch = cssColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch) {
        return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
    }
    const hexMatch = cssColor.match(/^#([0-9a-f]{6})$/i);
    if (hexMatch) {
        const num = parseInt(hexMatch[1], 16);
        return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }
    return [255, 255, 255];
};

const rgbToHex = ([r, g, b]) =>
    '#' + [r, g, b].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');

/**
 * Directly convert any HTML report document into a crisp, properly paginated PDF file
 * and download it immediately on the user's device without opening the browser print dialog.
 *
 * Supports:
 * - Portrait & Landscape A4 auto-detection (from options or @page CSS)
 * - Dark, Classic, and Monochrome page backgrounds
 * - Explicit page containers (.cert-page, .student-page) with clean page breaks
 * - Smart row-aware pagination so table rows & headers are never cut in half across pages
 * - Full Arabic font & image readiness wait
 */
export const downloadHtmlAsPdf = async (htmlContent, docTitle = 'تقرير النشاط المدرسي', options = {}) => {
    const detectedLandscape = options.orientation
        ? options.orientation === 'landscape'
        : /@page[\s\S]*?landscape/i.test(htmlContent);

    const orientation = detectedLandscape ? 'landscape' : 'portrait';
    const isFullBleed = Boolean(options.fullBleed);
    const marginPt = isFullBleed ? 0 : (options.marginPt ?? 16);
    const targetWidthPx = options.viewportWidth || (orientation === 'landscape' ? 1123 : 794);

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-10000px';
    iframe.style.top = '0';
    iframe.style.width = `${targetWidthPx}px`;
    iframe.style.height = orientation === 'landscape' ? '794px' : '1123px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    try {
        const doc = iframe.contentWindow.document;
        doc.open();
        doc.write(htmlContent);
        doc.close();

        // Wait for external Google Fonts (Cairo / Tajawal / Amiri) and images
        await Promise.race([
            (doc.fonts && doc.fonts.ready) ? doc.fonts.ready : Promise.resolve(),
            new Promise(r => setTimeout(r, 2500))
        ]);

        const imgs = Array.from(doc.images || []);
        if (imgs.length > 0) {
            await Promise.race([
                Promise.all(imgs.map(img => (
                    img.complete
                        ? Promise.resolve()
                        : new Promise(res => {
                            img.onload = res;
                            img.onerror = res;
                        })
                ))),
                new Promise(r => setTimeout(r, 2000))
            ]);
        }

        // Brief settle tick for layout reflow after fonts load
        await new Promise(r => setTimeout(r, 200));

        const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
            import('html2canvas'),
            import('jspdf')
        ]);

        const computedBodyBg = iframe.contentWindow.getComputedStyle(doc.body).backgroundColor;
        const bgRgb = options.backgroundColor
            ? parseCssColorToRgb(options.backgroundColor)
            : parseCssColorToRgb(computedBodyBg);
        const bgHex = rgbToHex(bgRgb);

        const pdf = new jsPDF({
            orientation: orientation === 'landscape' ? 'l' : 'p',
            unit: 'pt',
            format: 'a4',
            compress: true
        });

        const pageWidthPt = pdf.internal.pageSize.getWidth();
        const pageHeightPt = pdf.internal.pageSize.getHeight();
        const contentWidthPt = pageWidthPt - (marginPt * 2);
        const contentHeightPt = pageHeightPt - (marginPt * 2);

        const fillPageBackground = () => {
            pdf.setFillColor(bgRgb[0], bgRgb[1], bgRgb[2]);
            pdf.rect(0, 0, pageWidthPt, pageHeightPt, 'F');
        };

        // Helper to render any DOM container into 1 or more PDF pages with smart row-aware breaks
        const renderElementToPdfPages = async (element, isFirstGlobalPage, elemOptions = {}) => {
            const elemMarginPt = elemOptions.fullBleed ? 0 : marginPt;
            const elemContentW = pageWidthPt - (elemMarginPt * 2);
            const elemContentH = pageHeightPt - (elemMarginPt * 2);

            const elemRect = element.getBoundingClientRect();
            const elemScrollHeight = Math.max(element.scrollHeight || 0, Math.ceil(elemRect.height) || 1);

            // Prevent exceeding browser canvas maximum pixel height (~32,767px)
            let renderScale = 2;
            if (elemScrollHeight * renderScale > 26000) {
                renderScale = Math.max(1, Math.floor((26000 / elemScrollHeight) * 10) / 10);
            }

            // Collect safe horizontal break points (bottom edges of rows and major blocks)
            const breakPointsCss = new Set();
            const breakSelectors = 'tr, .kpi-grid, .official-header, .signatures-section, .footer-signatures, .section-container, .student-banner, .specs-section, .day-group, .event-row, .notes-box, .event-assets-box, .card, h2, h3';
            element.querySelectorAll(breakSelectors).forEach(node => {
                const r = node.getBoundingClientRect();
                const bottomRel = r.bottom - elemRect.top;
                if (bottomRel > 20 && bottomRel < elemScrollHeight - 5) {
                    breakPointsCss.add(Math.round(bottomRel));
                }
            });

            const canvas = await html2canvas(element, {
                scale: renderScale,
                useCORS: true,
                allowTaint: true,
                logging: false,
                backgroundColor: bgHex,
                windowWidth: targetWidthPx
            });

            if (elemOptions.fitSinglePage) {
                if (!isFirstGlobalPage) pdf.addPage();
                fillPageBackground();
                const fitRatio = Math.min(elemContentW / canvas.width, elemContentH / canvas.height);
                const finalW = canvas.width * fitRatio;
                const finalH = canvas.height * fitRatio;
                const posX = (pageWidthPt - finalW) / 2;
                const posY = (pageHeightPt - finalH) / 2;
                pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', posX, posY, finalW, finalH);
                return 1;
            }

            const pxToPt = elemContentW / canvas.width;
            const maxSliceCanvasPx = Math.max(100, Math.floor(elemContentH / pxToPt));
            const sortedBreaksCanvasPx = Array.from(breakPointsCss)
                .map(yCss => Math.round(yCss * renderScale))
                .sort((a, b) => a - b);

            let currentY = 0;
            let pagesAdded = 0;

            while (currentY < canvas.height - 2) {
                const idealEnd = currentY + maxSliceCanvasPx;
                let sliceEnd = Math.min(canvas.height, idealEnd);

                if (idealEnd < canvas.height) {
                    // Find the lowest safe break point in the bottom 35% of the page
                    const minAcceptableEnd = currentY + Math.floor(maxSliceCanvasPx * 0.65);
                    let bestBreak = null;
                    for (let i = sortedBreaksCanvasPx.length - 1; i >= 0; i--) {
                        const bp = sortedBreaksCanvasPx[i];
                        if (bp <= idealEnd && bp >= minAcceptableEnd) {
                            bestBreak = bp;
                            break;
                        }
                    }
                    if (bestBreak !== null && bestBreak > currentY + 40) {
                        sliceEnd = bestBreak;
                    }
                }

                const sliceH = Math.max(1, sliceEnd - currentY);
                const sliceCanvas = document.createElement('canvas');
                sliceCanvas.width = canvas.width;
                sliceCanvas.height = sliceH;
                const ctx = sliceCanvas.getContext('2d');
                ctx.fillStyle = bgHex;
                ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
                ctx.drawImage(canvas, 0, currentY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

                if (!isFirstGlobalPage || pagesAdded > 0) {
                    pdf.addPage();
                }
                fillPageBackground();
                pdf.addImage(
                    sliceCanvas.toDataURL('image/jpeg', 0.94),
                    'JPEG',
                    elemMarginPt,
                    elemMarginPt,
                    elemContentW,
                    sliceH * pxToPt
                );

                pagesAdded++;
                currentY = sliceEnd;
            }

            return pagesAdded;
        };

        // Check for explicit multi-page containers (.cert-page, .student-page, or custom pageSelector)
        const explicitSelector = options.pageSelector || null;
        const certPages = doc.querySelectorAll('.cert-page');
        const studentPages = doc.querySelectorAll('.student-page');
        const customPages = explicitSelector ? doc.querySelectorAll(explicitSelector) : [];

        if (customPages.length > 0) {
            let isFirst = true;
            for (const pageEl of customPages) {
                await renderElementToPdfPages(pageEl, isFirst, {
                    fullBleed: isFullBleed,
                    fitSinglePage: Boolean(options.fitSinglePage)
                });
                isFirst = false;
            }
        } else if (certPages.length > 0) {
            let isFirst = true;
            for (const certEl of certPages) {
                await renderElementToPdfPages(certEl, isFirst, {
                    fullBleed: true,
                    fitSinglePage: true
                });
                isFirst = false;
            }
        } else if (studentPages.length > 0) {
            let isFirst = true;
            for (const stEl of studentPages) {
                // Remove forced min-height: 250mm for PDF slicing so empty bottom space doesn't create blank extra pages
                stEl.style.minHeight = 'auto';
                stEl.style.paddingBottom = '12px';
                await renderElementToPdfPages(stEl, isFirst, {
                    fullBleed: false,
                    fitSinglePage: false
                });
                isFirst = false;
            }
        } else {
            // Adjust iframe height to match full body height before capturing
            const fullH = Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight);
            iframe.style.height = `${fullH + 40}px`;
            await renderElementToPdfPages(doc.body, true, {
                fullBleed: isFullBleed,
                fitSinglePage: Boolean(options.fitSinglePage)
            });
        }

        pdf.save(sanitizePdfFilename(docTitle));
    } finally {
        if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
        }
    }
};

/**
 * Unified output dispatcher: prints via native vector iframe OR downloads directly as PDF.
 */
export const outputHtmlDocument = async (htmlContent, docTitle = 'تقرير النشاط المدرسي', options = {}) => {
    if (options.mode === 'pdf') {
        await downloadHtmlAsPdf(htmlContent, docTitle, options);
        return 'pdf';
    }
    await printHtmlDocument(htmlContent, docTitle);
    return 'print';
};
