import { cleanClassString } from './reportUtils';

export const CERT_WIDTH = 1123;
export const CERT_HEIGHT = 794;

export const CERTIFICATE_FONTS = [
    { id: 'Amiri', label: 'أميري (كلاسيكي فخم)', css: "'Amiri', serif" },
    { id: 'Cairo', label: 'كايرو (عصري هندسي)', css: "'Cairo', sans-serif" },
    { id: 'Tajawal', label: 'تجوال (أنيق مقروء)', css: "'Tajawal', sans-serif" },
    { id: 'IBM Plex Sans Arabic', label: 'آي بي إم عربي (مؤسسي حديث)', css: "'IBM Plex Sans Arabic', sans-serif" },
    { id: 'Reem Kufi', label: 'ريم كوفي (كوفي معماري)', css: "'Reem Kufi', sans-serif" },
    { id: 'Aref Ruqaa', label: 'عارف رقعة (خط عربي تقليدي)', css: "'Aref Ruqaa', serif" }
];

export const CERTIFICATE_SMART_TAGS = [
    { tag: '{{student_name}}', label: 'اسم الطالب' },
    { tag: '{{student_class}}', label: 'الصف والشعبة' },
    { tag: '{{activity_name}}', label: 'اسم النشاط' },
    { tag: '{{date}}', label: 'التاريخ' },
    { tag: '{{school_name}}', label: 'اسم المدرسة' },
    { tag: '{{admin_name}}', label: 'إدارة التعليم' }
];

export const CURATED_COLOR_SWATCHES = [
    '#0F3D2E', // Deep Heritage Emerald
    '#10233E', // Editorial Navy
    '#1A535C', // Institutional Teal
    '#1F242D', // Warm Charcoal
    '#141820', // Executive Obsidian
    '#B8924A', // Champagne Gold
    '#C59B5F', // Warm Bronze
    '#A46A3C', // Terracotta Bronze
    '#D4AF6A', // Matte Gold
    '#475569', // Slate Gray
    '#6B7280', // Neutral Gray
    '#111827', // Deep Ink
    '#FFFFFF', // Pure White
    '#FCFBF7', // Archival Ivory
    '#FAF8F4', // Warm Pearl
    '#F6F2EB', // Architectural Sand
    '#EAE4D8'  // Soft Linen
];

export const FRAME_STYLES = [
    { id: 'royal_double', label: 'ملكي مزدوج وزوايا' },
    { id: 'editorial_side', label: 'عمود جانبي عصري' },
    { id: 'ministry_ornate', label: 'رسمي بزخارف زوايا' },
    { id: 'architectural_card', label: 'معماري ببطاقة داخلية' },
    { id: 'obsidian_frame', label: 'إطار فاخر بلمسة ذهبية' },
    { id: 'clean_minimal', label: 'خط واحد نظيف' },
    { id: 'none', label: 'بدون إطار' }
];

export const PATTERN_STYLES = [
    { id: 'islamic_star', label: 'نجمة هندسية ناعمة' },
    { id: 'subtle_grid', label: 'شبكة معمارية خفيفة' },
    { id: 'diagonal_linen', label: 'خطوط كتان مائلة' },
    { id: 'corner_arcs', label: 'أقواس هندسية ركنية' },
    { id: 'none', label: 'بدون نقش خلفي' }
];

/**
 * Resolve smart placeholders like {{student_name}} for a specific student and certificate metadata.
 */
export const resolveCertificateText = (text = '', student = null, meta = {}) => {
    const studentName = student?.name || 'أحمد محمد عبدالله الزهراني';
    const studentClass = student ? cleanClassString(student) : 'الثاني الثانوي - شعبة 1';
    const activityName = meta.activityName?.trim() || 'الأنشطة والبرامج الطلابية';
    const date = meta.certificateDate || new Date().toLocaleDateString('ar-SA');
    const schoolName = meta.schoolName || 'ثانوية الإمام الألوسي';
    const adminName = meta.adminName || 'إدارة التعليم بالرياض';

    return String(text)
        .replace(/\{\{student_name\}\}/g, studentName)
        .replace(/\{\{student_class\}\}/g, studentClass)
        .replace(/\{\{activity_name\}\}/g, activityName)
        .replace(/\{\{date\}\}/g, date)
        .replace(/\{\{school_name\}\}/g, schoolName)
        .replace(/\{\{admin_name\}\}/g, adminName);
};

/**
 * Generates crisp inline SVG markup for vector badges/seals/emblems (zero neon, sharp print quality).
 */
export const getVectorBadgeSvg = (variant, primaryColor = '#0F3D2E', accentColor = '#B8924A', label = 'ختم المدرسة') => {
    switch (variant) {
        case 'official_seal':
            return `
                <svg viewBox="0 0 140 140" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="70" cy="70" r="64" fill="none" stroke="${accentColor}" stroke-width="2.2" />
                    <circle cx="70" cy="70" r="56" fill="none" stroke="${accentColor}" stroke-width="1.2" stroke-dasharray="4 3" />
                    <circle cx="70" cy="70" r="46" fill="none" stroke="${primaryColor}" stroke-width="1" opacity="0.45" />
                    <polygon points="70,28 73,37 82,37 75,42 78,51 70,46 62,51 65,42 58,37 67,37" fill="${accentColor}" opacity="0.85" />
                    <text x="70" y="75" text-anchor="middle" fill="${primaryColor}" font-family="Cairo, Tajawal, sans-serif" font-size="13" font-weight="800">${label}</text>
                    <line x1="42" y1="88" x2="98" y2="88" stroke="${accentColor}" stroke-width="1.2" opacity="0.7" />
                    <text x="70" y="102" text-anchor="middle" fill="${accentColor}" font-family="Cairo, Tajawal, sans-serif" font-size="9" font-weight="700">معتمد رسمياً</text>
                </svg>
            `;
        case 'award_medal':
            return `
                <svg viewBox="0 0 120 140" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                    <path d="M40 76 L32 130 L52 118 L60 130 L60 78 Z" fill="${primaryColor}" opacity="0.92" />
                    <path d="M80 76 L88 130 L68 118 L60 130 L60 78 Z" fill="${primaryColor}" opacity="0.78" />
                    <circle cx="60" cy="52" r="38" fill="${accentColor}" />
                    <circle cx="60" cy="52" r="32" fill="${primaryColor}" />
                    <circle cx="60" cy="52" r="27" fill="none" stroke="${accentColor}" stroke-width="1.6" stroke-dasharray="3 2.5" />
                    <polygon points="60,33 65.5,45 78.5,46.5 69,55.5 71.5,68.5 60,62 48.5,68.5 51,55.5 41.5,46.5 54.5,45" fill="${accentColor}" />
                </svg>
            `;
        case 'laurel_crest':
            return `
                <svg viewBox="0 0 180 110" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                    <g fill="none" stroke="${accentColor}" stroke-width="2" stroke-linecap="round">
                        <path d="M58 88 C32 76 24 48 38 22" />
                        <path d="M122 88 C148 76 156 48 142 22" />
                    </g>
                    <g fill="${accentColor}">
                        <ellipse cx="32" cy="58" rx="6" ry="3" transform="rotate(-35 32 58)" />
                        <ellipse cx="30" cy="44" rx="6" ry="3" transform="rotate(-15 30 44)" />
                        <ellipse cx="34" cy="30" rx="6" ry="3" transform="rotate(10 34 30)" />
                        <ellipse cx="42" cy="72" rx="6" ry="3" transform="rotate(-55 42 72)" />
                        <ellipse cx="148" cy="58" rx="6" ry="3" transform="rotate(35 148 58)" />
                        <ellipse cx="150" cy="44" rx="6" ry="3" transform="rotate(15 150 44)" />
                        <ellipse cx="146" cy="30" rx="6" ry="3" transform="rotate(-10 146 30)" />
                        <ellipse cx="138" cy="72" rx="6" ry="3" transform="rotate(55 138 72)" />
                    </g>
                    <polygon points="90,20 96,35 112,36 100,46 104,62 90,53 76,62 80,46 68,36 84,35" fill="${primaryColor}" stroke="${accentColor}" stroke-width="1.5" />
                    <path d="M68 88 L90 80 L112 88" fill="none" stroke="${primaryColor}" stroke-width="2" />
                </svg>
            `;
        case 'geometric_star':
            return `
                <svg viewBox="0 0 120 120" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                    <rect x="24" y="24" width="72" height="72" fill="none" stroke="${accentColor}" stroke-width="2" />
                    <rect x="24" y="24" width="72" height="72" fill="none" stroke="${accentColor}" stroke-width="2" transform="rotate(45 60 60)" />
                    <circle cx="60" cy="60" r="24" fill="${primaryColor}" />
                    <circle cx="60" cy="60" r="19" fill="none" stroke="${accentColor}" stroke-width="1.2" />
                    <circle cx="60" cy="60" r="5" fill="${accentColor}" />
                </svg>
            `;
        case 'ornament_divider':
        default:
            return `
                <svg viewBox="0 0 360 28" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                    <line x1="8" y1="14" x2="146" y2="14" stroke="${accentColor}" stroke-width="1.5" />
                    <line x1="214" y1="14" x2="352" y2="14" stroke="${accentColor}" stroke-width="1.5" />
                    <polygon points="180,4 192,14 180,24 168,14" fill="${primaryColor}" stroke="${accentColor}" stroke-width="1.5" />
                    <circle cx="156" cy="14" r="3" fill="${accentColor}" />
                    <circle cx="204" cy="14" r="3" fill="${accentColor}" />
                </svg>
            `;
    }
};

/**
 * Generates the architectural SVG background + border layer for any certificate theme.
 * Zero neon — purely crisp print-grade geometry and editorial framing.
 */
export const getCertificateBackdropSvg = (canvasConfig) => {
    const {
        backgroundColor = '#FCFBF7',
        primaryColor = '#0F3D2E',
        accentColor = '#B8924A',
        frameStyle = 'royal_double',
        patternStyle = 'islamic_star',
        patternOpacity = 0.05
    } = canvasConfig || {};

    const w = CERT_WIDTH;
    const h = CERT_HEIGHT;
    const pOp = Number(patternOpacity ?? 0.05);

    // Subtle geometric pattern layer
    let patternSvg = '';
    if (patternStyle === 'islamic_star' && pOp > 0) {
        patternSvg = `
            <defs>
                <pattern id="pat_star" width="90" height="90" patternUnits="userSpaceOnUse">
                    <rect x="20" y="20" width="50" height="50" fill="none" stroke="${accentColor}" stroke-width="0.9" />
                    <rect x="20" y="20" width="50" height="50" fill="none" stroke="${accentColor}" stroke-width="0.9" transform="rotate(45 45 45)" />
                    <circle cx="45" cy="45" r="8" fill="none" stroke="${primaryColor}" stroke-width="0.7" />
                </pattern>
            </defs>
            <rect width="${w}" height="${h}" fill="url(#pat_star)" opacity="${pOp}" />
        `;
    } else if (patternStyle === 'subtle_grid' && pOp > 0) {
        patternSvg = `
            <defs>
                <pattern id="pat_grid" width="36" height="36" patternUnits="userSpaceOnUse">
                    <path d="M 36 0 L 0 0 0 36" fill="none" stroke="${primaryColor}" stroke-width="0.75" />
                </pattern>
            </defs>
            <rect width="${w}" height="${h}" fill="url(#pat_grid)" opacity="${pOp}" />
        `;
    } else if (patternStyle === 'diagonal_linen' && pOp > 0) {
        patternSvg = `
            <defs>
                <pattern id="pat_linen" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="16" stroke="${accentColor}" stroke-width="1" />
                </pattern>
            </defs>
            <rect width="${w}" height="${h}" fill="url(#pat_linen)" opacity="${pOp}" />
        `;
    } else if (patternStyle === 'corner_arcs' && pOp > 0) {
        patternSvg = `
            <g fill="none" stroke="${accentColor}" stroke-width="1.2" opacity="${Math.min(0.25, pOp * 2.5)}">
                <circle cx="0" cy="0" r="180" />
                <circle cx="0" cy="0" r="240" />
                <circle cx="${w}" cy="${h}" r="180" />
                <circle cx="${w}" cy="${h}" r="240" />
            </g>
        `;
    }

    // Architectural Frame layer
    let frameSvg = '';
    if (frameStyle === 'royal_double') {
        frameSvg = `
            <!-- Top & Bottom Heritage Ribbons -->
            <rect x="0" y="0" width="${w}" height="14" fill="${primaryColor}" />
            <rect x="0" y="${h - 14}" width="${w}" height="14" fill="${primaryColor}" />
            <rect x="0" y="14" width="${w}" height="3" fill="${accentColor}" />
            <rect x="0" y="${h - 17}" width="${w}" height="3" fill="${accentColor}" />
            <!-- Outer & Inner Hairline Borders -->
            <rect x="30" y="34" width="${w - 60}" height="${h - 68}" fill="none" stroke="${primaryColor}" stroke-width="2.2" />
            <rect x="40" y="44" width="${w - 80}" height="${h - 88}" fill="none" stroke="${accentColor}" stroke-width="1.2" />
            <!-- Corner Architectural Squares -->
            <g fill="${backgroundColor}" stroke="${accentColor}" stroke-width="1.8">
                <rect x="24" y="28" width="22" height="22" />
                <rect x="${w - 46}" y="28" width="22" height="22" />
                <rect x="24" y="${h - 50}" width="22" height="22" />
                <rect x="${w - 46}" y="${h - 50}" width="22" height="22" />
            </g>
            <g fill="${primaryColor}">
                <rect x="31" y="35" width="8" height="8" />
                <rect x="${w - 39}" y="35" width="8" height="8" />
                <rect x="31" y="${h - 43}" width="8" height="8" />
                <rect x="${w - 39}" y="${h - 43}" width="8" height="8" />
            </g>
        `;
    } else if (frameStyle === 'editorial_side') {
        // Right architectural navy/primary sidebar panel (RTL lead edge)
        const panelW = 196;
        frameSvg = `
            <rect x="${w - panelW}" y="0" width="${panelW}" height="${h}" fill="${primaryColor}" />
            <rect x="${w - panelW - 5}" y="0" width="5" height="${h}" fill="${accentColor}" />
            <!-- Subtle vertical geometric motif inside panel -->
            <g fill="none" stroke="${accentColor}" stroke-width="1" opacity="0.22">
                <line x1="${w - panelW + 26}" y1="36" x2="${w - panelW + 26}" y2="${h - 36}" />
                <line x1="${w - 26}" y1="36" x2="${w - 26}" y2="${h - 36}" />
                <rect x="${w - panelW + 48}" y="58" width="100" height="100" transform="rotate(45 ${w - panelW + 98} 108)" />
                <rect x="${w - panelW + 48}" y="${h - 158}" width="100" height="100" transform="rotate(45 ${w - panelW + 98} ${h - 108})" />
            </g>
            <!-- Clean editorial border on main paper -->
            <rect x="34" y="34" width="${w - panelW - 72}" height="${h - 68}" fill="none" stroke="${accentColor}" stroke-width="1.2" opacity="0.55" />
            <line x1="34" y1="34" x2="114" y2="34" stroke="${primaryColor}" stroke-width="3" />
            <line x1="34" y1="34" x2="34" y2="114" stroke="${primaryColor}" stroke-width="3" />
            <line x1="34" y1="${h - 34}" x2="114" y2="${h - 34}" stroke="${primaryColor}" stroke-width="3" />
            <line x1="34" y1="${h - 34}" x2="34" y2="${h - 114}" stroke="${primaryColor}" stroke-width="3" />
        `;
    } else if (frameStyle === 'ministry_ornate') {
        frameSvg = `
            <rect x="26" y="26" width="${w - 52}" height="${h - 52}" fill="none" stroke="${primaryColor}" stroke-width="4" />
            <rect x="35" y="35" width="${w - 70}" height="${h - 70}" fill="none" stroke="${accentColor}" stroke-width="1.5" />
            <rect x="42" y="42" width="${w - 84}" height="${h - 84}" fill="none" stroke="${primaryColor}" stroke-width="0.7" opacity="0.45" />
            <!-- Refined Geometric Corner Medallions -->
            <g fill="none" stroke="${accentColor}" stroke-width="2">
                <path d="M35 88 L35 35 L88 35" />
                <path d="M${w - 35} 88 L${w - 35} 35 L${w - 88} 35" />
                <path d="M35 ${h - 88} L35 ${h - 35} L88 ${h - 35}" />
                <path d="M${w - 35} ${h - 88} L${w - 35} ${h - 35} L${w - 88} ${h - 35}" />
            </g>
            <g fill="${primaryColor}">
                <polygon points="52,52 60,46 68,52 60,58" />
                <polygon points="${w - 52},52 ${w - 60},46 ${w - 68},52 ${w - 60},58" />
                <polygon points="52,${h - 52} 60,${h - 46} 68,${h - 52} 60,${h - 58}" />
                <polygon points="${w - 52},${h - 52} ${w - 60},${h - 46} ${w - 68},${h - 52} ${w - 60},${h - 58}" />
            </g>
            <!-- Top Center Crown Accent -->
            <polygon points="${w / 2},20 ${w / 2 + 12},32 ${w / 2},44 ${w / 2 - 12},32" fill="${accentColor}" />
        `;
    } else if (frameStyle === 'architectural_card') {
        frameSvg = `
            <!-- Crisp Inner Elevated Sheet -->
            <rect x="44" y="42" width="${w - 88}" height="${h - 84}" rx="10" fill="#FFFFFF" stroke="${accentColor}" stroke-width="1.2" opacity="0.96" />
            <!-- Editorial Top & Bottom Corner Brackets -->
            <g fill="none" stroke="${primaryColor}" stroke-width="3">
                <path d="M26 78 L26 24 L80 24" />
                <path d="M${w - 26} 78 L${w - 26} 24 L${w - 80} 24" />
                <path d="M26 ${h - 78} L26 ${h - 24} L80 ${h - 24}" />
                <path d="M${w - 26} ${h - 78} L${w - 26} ${h - 24} L${w - 80} ${h - 24}" />
            </g>
            <!-- Accent Top Center Bar -->
            <rect x="${w / 2 - 70}" y="42" width="140" height="6" rx="3" fill="${accentColor}" />
            <rect x="${w / 2 - 70}" y="${h - 48}" width="140" height="6" rx="3" fill="${primaryColor}" />
        `;
    } else if (frameStyle === 'obsidian_frame') {
        frameSvg = `
            <!-- Subtle Matte Border -->
            <rect x="28" y="28" width="${w - 56}" height="${h - 56}" fill="none" stroke="${accentColor}" stroke-width="1.8" opacity="0.85" />
            <rect x="38" y="38" width="${w - 76}" height="${h - 76}" fill="none" stroke="${accentColor}" stroke-width="0.7" opacity="0.4" />
            <!-- Architectural Diamond Corner Accents -->
            <g fill="${accentColor}">
                <polygon points="38,24 44,30 38,36 32,30" />
                <polygon points="${w - 38},24 ${w - 32},30 ${w - 38},36 ${w - 44},30" />
                <polygon points="38,${h - 36} 44,${h - 30} 38,${h - 24} 32,${h - 30}" />
                <polygon points="${w - 38},${h - 36} ${w - 32},${h - 30} ${w - 38},${h - 24} ${w - 44},${h - 30}" />
            </g>
            <!-- Delicate Side Midpoint Ticks -->
            <line x1="16" y1="${h / 2}" x2="46" y2="${h / 2}" stroke="${accentColor}" stroke-width="1.5" />
            <line x1="${w - 46}" y1="${h / 2}" x2="${w - 16}" y2="${h / 2}" stroke="${accentColor}" stroke-width="1.5" />
        `;
    } else if (frameStyle === 'clean_minimal') {
        frameSvg = `
            <rect x="34" y="34" width="${w - 68}" height="${h - 68}" fill="none" stroke="${primaryColor}" stroke-width="1.8" />
            <rect x="42" y="42" width="${w - 84}" height="${h - 84}" fill="none" stroke="${accentColor}" stroke-width="0.8" />
        `;
    }

    return `
        <svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block;">
            <rect width="${w}" height="${h}" fill="${backgroundColor}" />
            ${patternSvg}
            ${frameSvg}
        </svg>
    `;
};

/**
 * Helper to create a structured certificate design from one of the 5 modern templates.
 */
export const CERTIFICATE_TEMPLATES = [
    {
        id: 'royal_emerald',
        name: 'ملكي زمردي حديث',
        subtitle: 'ورق عاجي مع أخضر زمردي وذهبي شامبين',
        previewColors: ['#FCFBF7', '#0F3D2E', '#B8924A'],
        build: (meta) => ({
            templateId: 'royal_emerald',
            canvas: {
                backgroundColor: '#FCFBF7',
                primaryColor: '#0F3D2E',
                accentColor: '#B8924A',
                frameStyle: 'royal_double',
                patternStyle: 'islamic_star',
                patternOpacity: 0.045
            },
            elements: [
                {
                    id: 'el_header_right',
                    type: 'text',
                    name: 'ترويسة الوزارة والمدرسة',
                    content: 'المملكة العربية السعودية\nوزارة التعليم\n{{admin_name}}\n{{school_name}}',
                    x: 730, y: 66, width: 325, height: 112,
                    fontFamily: 'Tajawal', fontSize: 15, fontWeight: 700,
                    color: '#0F3D2E', align: 'right', lineHeight: 1.65, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_header_left',
                    type: 'text',
                    name: 'التاريخ والصف',
                    content: 'التاريخ: {{date}}\nالصف: {{student_class}}',
                    x: 68, y: 74, width: 290, height: 70,
                    fontFamily: 'Tajawal', fontSize: 15, fontWeight: 600,
                    color: '#475569', align: 'left', lineHeight: 1.75, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_crest',
                    type: 'badge',
                    name: 'وسام التميز',
                    variant: 'laurel_crest',
                    x: 472, y: 58, width: 178, height: 105,
                    primaryColor: '#0F3D2E', accentColor: '#B8924A',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_title',
                    type: 'text',
                    name: 'عنوان الشهادة',
                    content: meta.certificateTitle || 'شـهـادة شـكـر وتـقـديـر',
                    x: 162, y: 182, width: 800, height: 78,
                    fontFamily: 'Amiri', fontSize: 54, fontWeight: 700,
                    color: '#0F3D2E', align: 'center', lineHeight: 1.25, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_divider',
                    type: 'badge',
                    name: 'فاصل زخرفي',
                    variant: 'ornament_divider',
                    x: 382, y: 266, width: 360, height: 28,
                    primaryColor: '#0F3D2E', accentColor: '#B8924A',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_intro',
                    type: 'text',
                    name: 'مقدمة التكريم',
                    content: 'تتقدم إدارة المدرسة وقسم النشاط الطلابي بخالص الشكر والتقدير للطالب المتميز:',
                    x: 162, y: 310, width: 800, height: 38,
                    fontFamily: 'Tajawal', fontSize: 20, fontWeight: 500,
                    color: '#475569', align: 'center', lineHeight: 1.5, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_student_name',
                    type: 'text',
                    name: 'اسم الطالب (تلقائي)',
                    content: '{{student_name}}',
                    x: 192, y: 358, width: 740, height: 72,
                    fontFamily: 'Cairo', fontSize: 42, fontWeight: 800,
                    color: '#0F3D2E', align: 'center', lineHeight: 1.3, letterSpacing: 0,
                    underline: true, underlineColor: '#B8924A',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_reason',
                    type: 'text',
                    name: 'نص الشكر والنشاط',
                    content: meta.certificateReason || 'وذلك تقديراً لمشاركته الفاعلة والمتميزة في نشاط ({{activity_name}})، متمنين له دوام التوفيق والنجاح والتميز.',
                    x: 152, y: 446, width: 820, height: 96,
                    fontFamily: 'Tajawal', fontSize: 21, fontWeight: 500,
                    color: '#1F2937', align: 'center', lineHeight: 1.75, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_sig_supervisor',
                    type: 'text',
                    name: 'توقيع المشرف',
                    content: `${meta.supervisorTitle || 'رائد النشاط الطلابي'}\n${meta.supervisorName || '................................'}\nالتوقيع: ........................`,
                    x: 745, y: 604, width: 280, height: 105,
                    fontFamily: 'Tajawal', fontSize: 16, fontWeight: 700,
                    color: '#0F3D2E', align: 'center', lineHeight: 1.85, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_seal',
                    type: 'badge',
                    name: 'ختم المدرسة الرسمي',
                    variant: 'official_seal',
                    label: 'ختم المدرسة',
                    x: 502, y: 586, width: 120, height: 120,
                    primaryColor: '#0F3D2E', accentColor: '#B8924A',
                    opacity: 0.9, rotation: 0
                },
                {
                    id: 'el_sig_principal',
                    type: 'text',
                    name: 'توقيع المدير',
                    content: `${meta.principalTitle || 'مدير المدرسة'}\n${meta.principalName || '................................'}\nالتوقيع: ........................`,
                    x: 98, y: 604, width: 280, height: 105,
                    fontFamily: 'Tajawal', fontSize: 16, fontWeight: 700,
                    color: '#0F3D2E', align: 'center', lineHeight: 1.85, letterSpacing: 0,
                    opacity: 1, rotation: 0
                }
            ]
        })
    },
    {
        id: 'editorial_navy',
        name: 'تحريري كحلي عصري',
        subtitle: 'عمود معماري كحلي مع لمسات برونزية نظيفة',
        previewColors: ['#FFFFFF', '#10233E', '#C59B5F'],
        build: (meta) => ({
            templateId: 'editorial_navy',
            canvas: {
                backgroundColor: '#FFFFFF',
                primaryColor: '#10233E',
                accentColor: '#C59B5F',
                frameStyle: 'editorial_side',
                patternStyle: 'subtle_grid',
                patternOpacity: 0.03
            },
            elements: [
                {
                    id: 'el_side_medal',
                    type: 'badge',
                    name: 'ميدالية التميز الجانبية',
                    variant: 'award_medal',
                    x: 966, y: 215, width: 118, height: 138,
                    primaryColor: '#183359', accentColor: '#C59B5F',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_side_label',
                    type: 'text',
                    name: 'شارة القسم الجانبية',
                    content: 'قسم النشاط\nالطلابي\nالمدرسي',
                    x: 942, y: 382, width: 166, height: 106,
                    fontFamily: 'Cairo', fontSize: 19, fontWeight: 800,
                    color: '#F8FAFC', align: 'center', lineHeight: 1.65, letterSpacing: 0,
                    opacity: 0.95, rotation: 0
                },
                {
                    id: 'el_side_date',
                    type: 'text',
                    name: 'التاريخ الجانبي',
                    content: '{{date}}',
                    x: 942, y: 515, width: 166, height: 34,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 14, fontWeight: 600,
                    color: '#C59B5F', align: 'center', lineHeight: 1.4, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_header_ministry',
                    type: 'text',
                    name: 'ترويسة المدرسة',
                    content: 'المملكة العربية السعودية  •  وزارة التعليم  •  {{admin_name}}\n{{school_name}}',
                    x: 78, y: 66, width: 790, height: 64,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 15, fontWeight: 700,
                    color: '#334155', align: 'right', lineHeight: 1.7, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_top_rule',
                    type: 'shape',
                    name: 'خط فاصل علوي',
                    shapeType: 'rect',
                    x: 690, y: 142, width: 178, height: 4,
                    fill: '#C59B5F', stroke: 'transparent', strokeWidth: 0, borderRadius: 2,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_title',
                    type: 'text',
                    name: 'عنوان الشهادة',
                    content: meta.certificateTitle || 'شهادة شكر وتقدير',
                    x: 78, y: 166, width: 790, height: 76,
                    fontFamily: 'Cairo', fontSize: 50, fontWeight: 900,
                    color: '#10233E', align: 'right', lineHeight: 1.25, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_activity_pill',
                    type: 'text',
                    name: 'اسم النشاط',
                    content: 'عن المشاركة المتميزة في: {{activity_name}}',
                    x: 78, y: 254, width: 790, height: 36,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 18, fontWeight: 700,
                    color: '#C59B5F', align: 'right', lineHeight: 1.4, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_intro',
                    type: 'text',
                    name: 'عبارة المنح',
                    content: 'تُمنح هذه الشهادة بكل اعتزاز وتقدير للطالب:',
                    x: 78, y: 316, width: 790, height: 34,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 18, fontWeight: 500,
                    color: '#64748B', align: 'right', lineHeight: 1.5, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_student_name',
                    type: 'text',
                    name: 'اسم الطالب (تلقائي)',
                    content: '{{student_name}}',
                    x: 78, y: 360, width: 790, height: 68,
                    fontFamily: 'Cairo', fontSize: 42, fontWeight: 900,
                    color: '#10233E', align: 'right', lineHeight: 1.25, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_student_class',
                    type: 'text',
                    name: 'الصف والشعبة',
                    content: 'الصف: {{student_class}}',
                    x: 78, y: 432, width: 790, height: 32,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 16, fontWeight: 600,
                    color: '#475569', align: 'right', lineHeight: 1.4, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_reason',
                    type: 'text',
                    name: 'نص التقدير',
                    content: meta.certificateReason || 'تقديراً لجهوده البارزة ومشاركته الإيجابية في إنجاح فعاليات ({{activity_name}}) خلال العام الدراسي، سائلين الله له دوام التقدم والنجاح.',
                    x: 78, y: 478, width: 790, height: 84,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 18, fontWeight: 400,
                    color: '#334155', align: 'right', lineHeight: 1.75, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_sig_supervisor',
                    type: 'text',
                    name: 'توقيع المشرف',
                    content: `${meta.supervisorTitle || 'رائد النشاط الطلابي'}\n${meta.supervisorName || '...........................'}`,
                    x: 616, y: 618, width: 252, height: 82,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 15, fontWeight: 700,
                    color: '#10233E', align: 'right', lineHeight: 1.85, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_seal',
                    type: 'badge',
                    name: 'ختم المدرسة',
                    variant: 'official_seal',
                    label: 'ختم المدرسة',
                    x: 382, y: 594, width: 112, height: 112,
                    primaryColor: '#10233E', accentColor: '#C59B5F',
                    opacity: 0.88, rotation: 0
                },
                {
                    id: 'el_sig_principal',
                    type: 'text',
                    name: 'توقيع المدير',
                    content: `${meta.principalTitle || 'مدير المدرسة'}\n${meta.principalName || '...........................'}`,
                    x: 78, y: 618, width: 252, height: 82,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 15, fontWeight: 700,
                    color: '#10233E', align: 'left', lineHeight: 1.85, letterSpacing: 0,
                    opacity: 1, rotation: 0
                }
            ]
        })
    },
    {
        id: 'ministry_heritage',
        name: 'رسمي مؤسسي فاخر',
        subtitle: 'تصميم تعليمي رسمي بألوان فيروزي داكن وذهبي',
        previewColors: ['#FAF8F4', '#1A535C', '#B68D40'],
        build: (meta) => ({
            templateId: 'ministry_heritage',
            canvas: {
                backgroundColor: '#FAF8F4',
                primaryColor: '#1A535C',
                accentColor: '#B68D40',
                frameStyle: 'ministry_ornate',
                patternStyle: 'corner_arcs',
                patternOpacity: 0.05
            },
            elements: [
                {
                    id: 'el_header_right',
                    type: 'text',
                    name: 'بيانات الوزارة',
                    content: 'المملكة العربية السعودية\nوزارة التعليم\n{{admin_name}}\n{{school_name}}',
                    x: 735, y: 68, width: 315, height: 110,
                    fontFamily: 'Tajawal', fontSize: 15, fontWeight: 700,
                    color: '#1A535C', align: 'right', lineHeight: 1.65, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_emblem',
                    type: 'badge',
                    name: 'الشعار الهندسي',
                    variant: 'geometric_star',
                    x: 506, y: 66, width: 110, height: 110,
                    primaryColor: '#1A535C', accentColor: '#B68D40',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_header_left',
                    type: 'text',
                    name: 'التاريخ والصف',
                    content: 'التاريخ: {{date}}\nالصف الدراسي: {{student_class}}',
                    x: 74, y: 78, width: 315, height: 74,
                    fontFamily: 'Tajawal', fontSize: 15, fontWeight: 600,
                    color: '#475569', align: 'left', lineHeight: 1.8, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_title',
                    type: 'text',
                    name: 'عنوان الشهادة',
                    content: meta.certificateTitle || 'شهادة شكر وتقدير',
                    x: 162, y: 186, width: 800, height: 84,
                    fontFamily: 'Aref Ruqaa', fontSize: 56, fontWeight: 700,
                    color: '#1A535C', align: 'center', lineHeight: 1.35, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_divider',
                    type: 'badge',
                    name: 'فاصل رسمي',
                    variant: 'ornament_divider',
                    x: 382, y: 278, width: 360, height: 26,
                    primaryColor: '#1A535C', accentColor: '#B68D40',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_intro',
                    type: 'text',
                    name: 'مقدمة الشهادة',
                    content: 'يسر إدارة المدرسة وقسم النشاط الطلابي أن تمنح الطالب:',
                    x: 162, y: 316, width: 800, height: 38,
                    fontFamily: 'Amiri', fontSize: 23, fontWeight: 700,
                    color: '#475569', align: 'center', lineHeight: 1.4, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_student_name',
                    type: 'text',
                    name: 'اسم الطالب (تلقائي)',
                    content: '{{student_name}}',
                    x: 192, y: 364, width: 740, height: 72,
                    fontFamily: 'Amiri', fontSize: 44, fontWeight: 700,
                    color: '#0F172A', align: 'center', lineHeight: 1.25, letterSpacing: 0,
                    underline: true, underlineColor: '#B68D40',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_reason',
                    type: 'text',
                    name: 'نص الشكر',
                    content: meta.certificateReason || 'نظير مشاركته الفاعلة وإسهامه المميز في نشاط ({{activity_name}})، متمنين له مزيداً من العطاء والتميز العلمي والخلقي.',
                    x: 146, y: 454, width: 830, height: 96,
                    fontFamily: 'Tajawal', fontSize: 21, fontWeight: 500,
                    color: '#1E293B', align: 'center', lineHeight: 1.75, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_sig_supervisor',
                    type: 'text',
                    name: 'توقيع المشرف',
                    content: `${meta.supervisorTitle || 'رائد النشاط الطلابي'}\n${meta.supervisorName || '................................'}\nالتوقيع: ........................`,
                    x: 740, y: 600, width: 285, height: 105,
                    fontFamily: 'Tajawal', fontSize: 16, fontWeight: 700,
                    color: '#1A535C', align: 'center', lineHeight: 1.85, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_seal',
                    type: 'badge',
                    name: 'ختم المدرسة',
                    variant: 'official_seal',
                    label: 'ختم المدرسة',
                    x: 502, y: 584, width: 118, height: 118,
                    primaryColor: '#1A535C', accentColor: '#B68D40',
                    opacity: 0.9, rotation: 0
                },
                {
                    id: 'el_sig_principal',
                    type: 'text',
                    name: 'توقيع المدير',
                    content: `${meta.principalTitle || 'مدير المدرسة'}\n${meta.principalName || '................................'}\nالتوقيع: ........................`,
                    x: 98, y: 600, width: 285, height: 105,
                    fontFamily: 'Tajawal', fontSize: 16, fontWeight: 700,
                    color: '#1A535C', align: 'center', lineHeight: 1.85, letterSpacing: 0,
                    opacity: 1, rotation: 0
                }
            ]
        })
    },
    {
        id: 'sand_minimal',
        name: 'معماري رملي ناعم',
        subtitle: 'بطاقة بيضاء فوق خلفية رملية بلمسة نحاسية عصرية',
        previewColors: ['#F6F2EB', '#1F242D', '#A46A3C'],
        build: (meta) => ({
            templateId: 'sand_minimal',
            canvas: {
                backgroundColor: '#F6F2EB',
                primaryColor: '#1F242D',
                accentColor: '#A46A3C',
                frameStyle: 'architectural_card',
                patternStyle: 'none',
                patternOpacity: 0
            },
            elements: [
                {
                    id: 'el_top_meta',
                    type: 'text',
                    name: 'الترويسة العلوية الموحدة',
                    content: 'المملكة العربية السعودية  |  وزارة التعليم  |  {{admin_name}}  |  {{school_name}}',
                    x: 92, y: 78, width: 940, height: 34,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 14, fontWeight: 600,
                    color: '#64748B', align: 'center', lineHeight: 1.5, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_kicker',
                    type: 'text',
                    name: 'تصنيف التكريم',
                    content: 'شهادة تقدير للتميز والمشاركة في الأنشطة المدرسية',
                    x: 212, y: 132, width: 700, height: 32,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 15, fontWeight: 700,
                    color: '#A46A3C', align: 'center', lineHeight: 1.4, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_title',
                    type: 'text',
                    name: 'عنوان الشهادة',
                    content: meta.certificateTitle || 'شهادة شكر وتقدير',
                    x: 162, y: 170, width: 800, height: 80,
                    fontFamily: 'Reem Kufi', fontSize: 52, fontWeight: 700,
                    color: '#1F242D', align: 'center', lineHeight: 1.3, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_thin_line',
                    type: 'shape',
                    name: 'خط نحاسي فاصل',
                    shapeType: 'rect',
                    x: 472, y: 266, width: 180, height: 3,
                    fill: '#A46A3C', stroke: 'transparent', strokeWidth: 0, borderRadius: 2,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_intro',
                    type: 'text',
                    name: 'عبارة الإهداء',
                    content: 'تُهدى هذه الشهادة بكل فخر واعتزاز إلى الطالب المتميز',
                    x: 192, y: 292, width: 740, height: 36,
                    fontFamily: 'Tajawal', fontSize: 19, fontWeight: 500,
                    color: '#6B7280', align: 'center', lineHeight: 1.5, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_student_name',
                    type: 'text',
                    name: 'اسم الطالب (تلقائي)',
                    content: '{{student_name}}',
                    x: 162, y: 338, width: 800, height: 70,
                    fontFamily: 'Cairo', fontSize: 44, fontWeight: 800,
                    color: '#1F242D', align: 'center', lineHeight: 1.25, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_class_badge',
                    type: 'text',
                    name: 'بيانات الصف والتاريخ',
                    content: '{{student_class}}   •   التاريخ: {{date}}',
                    x: 242, y: 414, width: 640, height: 32,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 15, fontWeight: 600,
                    color: '#A46A3C', align: 'center', lineHeight: 1.4, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_reason',
                    type: 'text',
                    name: 'نص التقدير',
                    content: meta.certificateReason || 'تقديراً لمشاركته الفاعلة وحضوره الإيجابي في ({{activity_name}})، مع أطيب التمنيات له بدوام التألق والنجاح.',
                    x: 162, y: 462, width: 800, height: 90,
                    fontFamily: 'Tajawal', fontSize: 20, fontWeight: 500,
                    color: '#374151', align: 'center', lineHeight: 1.75, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_bottom_divider',
                    type: 'shape',
                    name: 'خط التوقيعات',
                    shapeType: 'rect',
                    x: 112, y: 576, width: 900, height: 1,
                    fill: '#E5E7EB', stroke: 'transparent', strokeWidth: 0, borderRadius: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_sig_supervisor',
                    type: 'text',
                    name: 'توقيع المشرف',
                    content: `${meta.supervisorTitle || 'رائد النشاط الطلابي'}\n${meta.supervisorName || '................................'}`,
                    x: 735, y: 600, width: 270, height: 84,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 15, fontWeight: 700,
                    color: '#1F242D', align: 'center', lineHeight: 1.9, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_seal',
                    type: 'badge',
                    name: 'وسام الشهادة',
                    variant: 'award_medal',
                    x: 516, y: 586, width: 92, height: 108,
                    primaryColor: '#1F242D', accentColor: '#A46A3C',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_sig_principal',
                    type: 'text',
                    name: 'توقيع المدير',
                    content: `${meta.principalTitle || 'مدير المدرسة'}\n${meta.principalName || '................................'}`,
                    x: 118, y: 600, width: 270, height: 84,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 15, fontWeight: 700,
                    color: '#1F242D', align: 'center', lineHeight: 1.9, letterSpacing: 0,
                    opacity: 1, rotation: 0
                }
            ]
        })
    },
    {
        id: 'executive_obsidian',
        name: 'أوبسيديان ذهبي مطفي',
        subtitle: 'فخامة داكنة مطفية بذهبي هادئ بدون أي إبهار مبالغ',
        previewColors: ['#141820', '#242B38', '#D4AF6A'],
        build: (meta) => ({
            templateId: 'executive_obsidian',
            canvas: {
                backgroundColor: '#141820',
                primaryColor: '#242B38',
                accentColor: '#D4AF6A',
                frameStyle: 'obsidian_frame',
                patternStyle: 'diagonal_linen',
                patternOpacity: 0.045
            },
            elements: [
                {
                    id: 'el_header_right',
                    type: 'text',
                    name: 'ترويسة الوزارة والمدرسة',
                    content: 'المملكة العربية السعودية\nوزارة التعليم • {{admin_name}}\n{{school_name}}',
                    x: 710, y: 68, width: 340, height: 90,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 14, fontWeight: 600,
                    color: '#CBD5E1', align: 'right', lineHeight: 1.75, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_header_left',
                    type: 'text',
                    name: 'التاريخ والصف',
                    content: 'التاريخ: {{date}}\nالصف: {{student_class}}',
                    x: 74, y: 74, width: 300, height: 68,
                    fontFamily: 'IBM Plex Sans Arabic', fontSize: 14, fontWeight: 600,
                    color: '#94A3B8', align: 'left', lineHeight: 1.8, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_crest',
                    type: 'badge',
                    name: 'إكليل التميز الذهبي',
                    variant: 'laurel_crest',
                    x: 472, y: 58, width: 178, height: 105,
                    primaryColor: '#242B38', accentColor: '#D4AF6A',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_title',
                    type: 'text',
                    name: 'عنوان الشهادة',
                    content: meta.certificateTitle || 'شـهـادة شـكـر وتـقـديـر',
                    x: 162, y: 184, width: 800, height: 80,
                    fontFamily: 'Amiri', fontSize: 54, fontWeight: 700,
                    color: '#D4AF6A', align: 'center', lineHeight: 1.25, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_divider',
                    type: 'badge',
                    name: 'فاصل ذهبي',
                    variant: 'ornament_divider',
                    x: 382, y: 270, width: 360, height: 26,
                    primaryColor: '#141820', accentColor: '#D4AF6A',
                    opacity: 0.9, rotation: 0
                },
                {
                    id: 'el_intro',
                    type: 'text',
                    name: 'مقدمة التكريم',
                    content: 'تُمنح هذه الشهادة تقديراً وعرفاناً للطالب المتميز:',
                    x: 162, y: 312, width: 800, height: 36,
                    fontFamily: 'Tajawal', fontSize: 20, fontWeight: 500,
                    color: '#CBD5E1', align: 'center', lineHeight: 1.5, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_student_name',
                    type: 'text',
                    name: 'اسم الطالب (تلقائي)',
                    content: '{{student_name}}',
                    x: 192, y: 360, width: 740, height: 72,
                    fontFamily: 'Cairo', fontSize: 42, fontWeight: 800,
                    color: '#F8F6F0', align: 'center', lineHeight: 1.3, letterSpacing: 0,
                    underline: true, underlineColor: '#D4AF6A',
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_reason',
                    type: 'text',
                    name: 'نص الشكر',
                    content: meta.certificateReason || 'لجهوده المتميزة ومشاركته الفاعلة في ({{activity_name}}) خلال العام الدراسي، متمنين له مستقبلاً حافلاً بالنجاح والتميز.',
                    x: 152, y: 448, width: 820, height: 96,
                    fontFamily: 'Tajawal', fontSize: 20, fontWeight: 500,
                    color: '#E2E8F0', align: 'center', lineHeight: 1.75, letterSpacing: 0,
                    opacity: 0.95, rotation: 0
                },
                {
                    id: 'el_sig_supervisor',
                    type: 'text',
                    name: 'توقيع المشرف',
                    content: `${meta.supervisorTitle || 'رائد النشاط الطلابي'}\n${meta.supervisorName || '................................'}\nالتوقيع: ........................`,
                    x: 742, y: 602, width: 280, height: 104,
                    fontFamily: 'Tajawal', fontSize: 15, fontWeight: 700,
                    color: '#D4AF6A', align: 'center', lineHeight: 1.85, letterSpacing: 0,
                    opacity: 1, rotation: 0
                },
                {
                    id: 'el_seal',
                    type: 'badge',
                    name: 'ختم رسمي ذهبي',
                    variant: 'official_seal',
                    label: 'ختم المدرسة',
                    x: 502, y: 586, width: 118, height: 118,
                    primaryColor: '#E2E8F0', accentColor: '#D4AF6A',
                    opacity: 0.9, rotation: 0
                },
                {
                    id: 'el_sig_principal',
                    type: 'text',
                    name: 'توقيع المدير',
                    content: `${meta.principalTitle || 'مدير المدرسة'}\n${meta.principalName || '................................'}\nالتوقيع: ........................`,
                    x: 100, y: 602, width: 280, height: 104,
                    fontFamily: 'Tajawal', fontSize: 15, fontWeight: 700,
                    color: '#D4AF6A', align: 'center', lineHeight: 1.85, letterSpacing: 0,
                    opacity: 1, rotation: 0
                }
            ]
        })
    }
];

const escapeHtml = (str = '') =>
    String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

/**
 * Renders a single canvas element to pixel-accurate HTML for printing / PDF generation.
 */
const renderElementToHtml = (el, student, meta, zIndex) => {
    const transform = el.rotation ? `transform: rotate(${el.rotation}deg);` : '';
    const baseStyle = `position:absolute; left:${el.x}px; top:${el.y}px; width:${el.width}px; height:${el.height}px; opacity:${el.opacity ?? 1}; z-index:${zIndex}; ${transform} box-sizing:border-box;`;

    if (el.type === 'text') {
        const fontDef = CERTIFICATE_FONTS.find(f => f.id === el.fontFamily) || CERTIFICATE_FONTS[0];
        const resolved = resolveCertificateText(el.content || '', student, meta);
        const linesHtml = escapeHtml(resolved).replace(/\n/g, '<br/>');
        const underlineCss = el.underline
            ? `border-bottom: 3px solid ${el.underlineColor || '#B8924A'}; padding-bottom: 6px; display: inline-block;`
            : '';

        return `
            <div style="${baseStyle} font-family:${fontDef.css}; font-size:${el.fontSize || 20}px; font-weight:${el.fontWeight || 700}; color:${el.color || '#111827'}; text-align:${el.align || 'center'}; line-height:${el.lineHeight || 1.5}; letter-spacing:${el.letterSpacing || 0}px; direction:rtl; word-wrap:break-word; white-space:normal;">
                <span style="${underlineCss}">${linesHtml}</span>
            </div>
        `;
    }

    if (el.type === 'shape') {
        const radius = el.shapeType === 'circle' ? '9999px' : `${el.borderRadius ?? 0}px`;
        const borderCss = (el.strokeWidth && el.stroke && el.stroke !== 'transparent')
            ? `border: ${el.strokeWidth}px solid ${el.stroke};`
            : '';
        return `
            <div style="${baseStyle} background:${el.fill || 'transparent'}; ${borderCss} border-radius:${radius};"></div>
        `;
    }

    if (el.type === 'badge') {
        const svgMarkup = getVectorBadgeSvg(el.variant, el.primaryColor, el.accentColor, el.label || 'ختم المدرسة');
        return `
            <div style="${baseStyle}">
                ${svgMarkup}
            </div>
        `;
    }

    if (el.type === 'image' && el.src) {
        return `
            <div style="${baseStyle} overflow:hidden; border-radius:${el.borderRadius ?? 0}px;">
                <img src="${el.src}" alt="" style="width:100%; height:100%; object-fit:${el.objectFit || 'contain'}; display:block;" />
            </div>
        `;
    }

    return '';
};

/**
 * Generates a complete, print-ready & PDF-ready HTML document containing one exact 1123x794
 * A4 landscape certificate page per student.
 */
export const buildBulkCertificatesHtml = (design, students = [], meta = {}) => {
    const backdropSvg = getCertificateBackdropSvg(design.canvas);
    const customBgImg = design.canvas?.backgroundImage
        ? `<img src="${design.canvas.backgroundImage}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:${design.canvas.backgroundImageOpacity ?? 0.25};pointer-events:none;" />`
        : '';

    const pagesHtml = students.map((student) => {
        const elementsHtml = (design.elements || [])
            .filter(el => !el.hidden)
            .map((el, idx) => renderElementToHtml(el, student, meta, idx + 2))
            .join('\n');

        return `
            <div class="cert-page">
                ${backdropSvg}
                ${customBgImg}
                ${elementsHtml}
            </div>
        `;
    }).join('\n');

    return `
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>شهادات شكر وتقدير</title>
            <link rel="preconnect" href="https://fonts.googleapis.com">
            <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
            <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@400;700&family=Cairo:wght@300;400;600;700;800;900&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Reem+Kufi:wght@400;600;700&family=Tajawal:wght@400;500;700;800;900&display=swap" rel="stylesheet">
            <style>
                @page {
                    size: A4 landscape;
                    margin: 0;
                }
                * {
                    box-sizing: border-box;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }
                html, body {
                    margin: 0;
                    padding: 0;
                    background: ${design.canvas?.backgroundColor || '#ffffff'};
                }
                .cert-page {
                    position: relative;
                    width: ${CERT_WIDTH}px;
                    height: ${CERT_HEIGHT}px;
                    overflow: hidden;
                    page-break-after: always;
                    break-after: page;
                    page-break-inside: avoid !important;
                    break-inside: avoid !important;
                    background: ${design.canvas?.backgroundColor || '#ffffff'};
                }
                .cert-page:last-child {
                    page-break-after: auto;
                    break-after: auto;
                }
            </style>
        </head>
        <body>
            ${pagesHtml}
        </body>
        </html>
    `;
};
