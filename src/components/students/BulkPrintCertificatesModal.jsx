import React, { useState, useEffect, useMemo } from 'react';
import { useSettings } from '../../contexts/SettingsContext';
import DesignStudio from '../studio/DesignStudio';
import {
    subscribeSavedDesignTemplates,
    mergeTemplatesCatalog,
    resolveDefaultTemplateForCategory
} from '../../utils/designTemplatesStore';

export default function BulkPrintCertificatesModal({
    isOpen,
    onClose,
    selectedStudents = [],
    allEvents = []
}) {
    const { settings, schoolInfo } = useSettings();
    const [savedTemplates, setSavedTemplates] = useState([]);

    const baseMeta = useMemo(() => ({
        schoolName: schoolInfo?.name || settings?.schoolName || 'ثانوية الإمام الألوسي',
        adminName: schoolInfo?.educationAdmin || 'إدارة التعليم بالرياض'
    }), [schoolInfo, settings]);

    useEffect(() => {
        if (!isOpen) return;
        const unsub = subscribeSavedDesignTemplates((list) => {
            setSavedTemplates(list);
        });
        return () => unsub();
    }, [isOpen]);

    const catalog = useMemo(
        () => mergeTemplatesCatalog(savedTemplates, baseMeta),
        [savedTemplates, baseMeta]
    );

    const defaultCertTemplate = useMemo(
        () => resolveDefaultTemplateForCategory(catalog, 'certificate'),
        [catalog]
    );

    if (!isOpen) return null;

    return (
        <DesignStudio
            mode="modal"
            initialTemplate={defaultCertTemplate}
            templatesCatalog={catalog}
            selectedStudents={selectedStudents}
            allEvents={allEvents}
            onClose={onClose}
        />
    );
}
