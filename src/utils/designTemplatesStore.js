import { db } from '../firebase';
import {
    collection,
    doc,
    onSnapshot,
    setDoc,
    deleteDoc,
    serverTimestamp
} from 'firebase/firestore';
import { CERTIFICATE_TEMPLATES } from './certificateTemplates';

const LOCAL_CACHE_KEY = 'school_activity_design_templates_cache_v2';
const DEFAULTS_STORAGE_KEY = 'school_activity_design_defaults_v2';

const COLLECTION_NAME = 'design_templates';

const readLocalCache = () => {
    try {
        const raw = localStorage.getItem(LOCAL_CACHE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
};

const writeLocalCache = (items) => {
    try {
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(items));
    } catch {
        // Ignore quota exceeded for large embedded images; Firestore holds authoritative copy
    }
};

export const getDefaultTemplateIdForCategory = (category = 'certificate') => {
    try {
        const raw = localStorage.getItem(DEFAULTS_STORAGE_KEY);
        const map = raw ? JSON.parse(raw) : {};
        return map[category] || null;
    } catch {
        return null;
    }
};

export const setDefaultTemplateIdForCategory = (category = 'certificate', templateId) => {
    try {
        const raw = localStorage.getItem(DEFAULTS_STORAGE_KEY);
        const map = raw ? JSON.parse(raw) : {};
        map[category] = templateId;
        localStorage.setItem(DEFAULTS_STORAGE_KEY, JSON.stringify(map));
    } catch { /* ignore */ }
};

/**
 * Subscribe to all saved/customized templates in Firestore (`design_templates`),
 * falling back seamlessly to local cache if offline.
 */
export const subscribeSavedDesignTemplates = (callback) => {
    // Emit cached immediately for instant UI render
    const cached = readLocalCache();
    if (cached.length > 0) {
        callback(cached);
    }

    const unsub = onSnapshot(
        collection(db, COLLECTION_NAME),
        (snap) => {
            const list = snap.docs.map(d => ({
                id: d.id,
                ...d.data()
            }));
            writeLocalCache(list);
            callback(list);
        },
        (err) => {
            console.warn('Design templates Firestore subscription notice:', err?.message);
            callback(readLocalCache());
        }
    );

    return unsub;
};

/**
 * Save a template (either overriding one of the 5 built-in templates OR creating/updating a custom template).
 */
export const saveDesignTemplate = async ({
    id,
    name,
    subtitle = '',
    category = 'certificate',
    isBuiltInOverride = false,
    isDefault = false,
    design
}) => {
    const templateId = id || `custom_${Date.now()}`;
    const cleanDesign = JSON.parse(JSON.stringify(design));
    cleanDesign.templateId = templateId;
    cleanDesign.category = category;

    const payload = {
        id: templateId,
        name: (name || 'قالب مخصص').trim(),
        subtitle: subtitle || (isBuiltInOverride ? 'قالب أساسي معدّل' : 'قالب مخصص'),
        category,
        isBuiltInOverride: Boolean(isBuiltInOverride),
        isDefault: Boolean(isDefault),
        previewColors: [
            cleanDesign.canvas?.backgroundColor || '#FCFBF7',
            cleanDesign.canvas?.primaryColor || '#0F3D2E',
            cleanDesign.canvas?.accentColor || '#B8924A'
        ],
        design: cleanDesign,
        updatedAtMs: Date.now()
    };

    // Update local cache immediately
    const current = readLocalCache().filter(t => t.id !== templateId);
    writeLocalCache([payload, ...current]);
    if (isDefault) {
        setDefaultTemplateIdForCategory(category, templateId);
    }

    try {
        await setDoc(doc(db, COLLECTION_NAME, templateId), {
            ...payload,
            updatedAt: serverTimestamp()
        }, { merge: true });
    } catch (err) {
        console.warn('Could not sync template to Firestore (saved locally):', err?.message);
    }

    return payload;
};

/**
 * Delete a custom template OR reset an overridden built-in template back to factory defaults.
 */
export const deleteDesignTemplate = async (templateId) => {
    const current = readLocalCache().filter(t => t.id !== templateId);
    writeLocalCache(current);
    try {
        await deleteDoc(doc(db, COLLECTION_NAME, templateId));
    } catch (err) {
        console.warn('Could not delete template from Firestore:', err?.message);
    }
};

/**
 * Merges the built-in templates with saved overrides and custom templates into a unified catalog.
 */
export const mergeTemplatesCatalog = (savedTemplates = [], meta = {}) => {
    const savedById = new Map();
    (savedTemplates || []).forEach(st => {
        if (st?.id) savedById.set(st.id, st);
    });

    const builtInMerged = CERTIFICATE_TEMPLATES.map(bt => {
        const override = savedById.get(bt.id);
        if (override && override.design) {
            return {
                id: bt.id,
                category: override.category || bt.category || 'certificate',
                isBuiltIn: true,
                isEdited: true,
                isDefault: Boolean(override.isDefault),
                name: override.name || bt.name,
                subtitle: override.subtitle || bt.subtitle,
                previewColors: override.previewColors || bt.previewColors,
                design: override.design,
                getFactoryDesign: () => bt.build(meta)
            };
        }
        return {
            id: bt.id,
            category: bt.category || 'certificate',
            isBuiltIn: true,
            isEdited: false,
            isDefault: false,
            name: bt.name,
            subtitle: bt.subtitle,
            previewColors: bt.previewColors,
            design: bt.build(meta),
            getFactoryDesign: () => bt.build(meta)
        };
    });

    const builtInIds = new Set(CERTIFICATE_TEMPLATES.map(b => b.id));
    const customOnly = (savedTemplates || [])
        .filter(st => st?.id && !builtInIds.has(st.id) && st.design)
        .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0))
        .map(st => ({
            id: st.id,
            category: st.category || 'custom',
            isBuiltIn: false,
            isEdited: false,
            isDefault: Boolean(st.isDefault),
            name: st.name || 'قالب مخصص',
            subtitle: st.subtitle || 'قالب مصمم يدوياً',
            previewColors: st.previewColors || [
                st.design?.canvas?.backgroundColor || '#FCFBF7',
                st.design?.canvas?.primaryColor || '#0F3D2E',
                st.design?.canvas?.accentColor || '#B8924A'
            ],
            design: st.design
        }));

    return [...builtInMerged, ...customOnly];
};

/**
 * Pick the best default template for a given category (respects saved isDefault / localStorage default).
 */
export const resolveDefaultTemplateForCategory = (catalog = [], category = 'certificate') => {
    const inCategory = catalog.filter(t => t.category === category);
    if (inCategory.length === 0) return catalog[0] || null;
    const localDefaultId = getDefaultTemplateIdForCategory(category);
    return (
        inCategory.find(t => t.id === localDefaultId) ||
        inCategory.find(t => t.isDefault) ||
        inCategory[0]
    );
};
