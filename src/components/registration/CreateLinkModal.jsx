import { useState, useEffect, useMemo, useRef } from 'react';
import {
    X, Save, Shield, Calendar, Award, Users, AlertCircle,
    Link2, CheckCircle2, Plus, Trash2, Search, Check, ChevronDown, Loader2,
    Clock, CheckCircle, Sparkles
} from 'lucide-react';
import { db } from '../../firebase';
import { collection, addDoc, updateDoc, doc, serverTimestamp, query, where, getDocs, arrayUnion, arrayRemove } from 'firebase/firestore';
import { useSettings } from '../../contexts/SettingsContext';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function CreateLinkModal({ isOpen, onClose, linkToEdit = null, onSuccess }) {
    const { grades, eventTypes, updateEventTypes } = useSettings();
    const { currentUser } = useAuth();

    const [eventsList, setEventsList] = useState([]);
    const [studentsList, setStudentsList] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Delegate Search Dropdown State
    const [delegateSearchTerm, setDelegateSearchTerm] = useState('');
    const [isDelegateDropdownOpen, setIsDelegateDropdownOpen] = useState(false);
    const delegateDropdownRef = useRef(null);

    // Event Search Dropdown State
    const [eventSearchTerm, setEventSearchTerm] = useState('');
    const [isEventDropdownOpen, setIsEventDropdownOpen] = useState(false);
    const eventDropdownRef = useRef(null);

    // New Specialization Creation State
    const [isAddingNewSpec, setIsAddingNewSpec] = useState(false);
    const [newSpecName, setNewSpecName] = useState('');
    const [isSavingNewSpec, setIsSavingNewSpec] = useState(false);

    // Event Sync Confirmation State
    const [eventSyncConfirm, setEventSyncConfirm] = useState({
        isOpen: false,
        type: null, // 'transfer' | 'unlink'
        oldEventId: '',
        newEventId: '',
        approvedCount: 0,
        submissions: [],
        payload: null
    });

    // Form State
    const [hasMaxCapacity, setHasMaxCapacity] = useState(true);
    const [formData, setFormData] = useState({
        title: '',
        delegateName: '',
        delegateStudentId: '',
        delegateRewardPoints: 10,
        specializations: ['عام / جوكر'],
        eventId: '',
        eventTitle: '',
        allowedGrades: ['all'],
        maxCapacity: 30,
        startAt: '',
        endAt: '',
        passcode: '',
        approvalMode: 'review', // 'immediate' | 'review'
        customFields: [
            { id: 'f_1', label: 'نوع الطبق / الصنف', required: false }
        ],
        instructions: '',
        pointsPerStudent: 5,
        pointsTiming: 'immediate', // 'immediate' | 'on_event_done'
        pointsPolicy: 'event_points', // 'event_points' | 'custom_link' | 'combine_both'
        linkBonusPoints: 2,
        allowWaitlist: true,
        status: 'active'
    });

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (delegateDropdownRef.current && !delegateDropdownRef.current.contains(e.target)) {
                setIsDelegateDropdownOpen(false);
            }
            if (eventDropdownRef.current && !eventDropdownRef.current.contains(e.target)) {
                setIsEventDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Load available events and active students (alphabetically sorted)
    useEffect(() => {
        if (!isOpen) return;

        async function fetchPrerequisites() {
            try {
                // Fetch events
                const eventsSnap = await getDocs(query(collection(db, 'events')));
                const evs = eventsSnap.docs
                    .map(d => ({ ...d.data(), id: d.id }))
                    .filter(e => e.status !== 'archived');
                setEventsList(evs);

                // Fetch active students for delegate autocomplete
                const studentsSnap = await getDocs(query(collection(db, 'students'), where('active', '==', true)));
                const stus = studentsSnap.docs.map(d => ({ ...d.data(), id: d.id }));
                // Sort alphabetically using Arabic collation
                stus.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
                setStudentsList(stus);
            } catch (err) {
                console.error("Error fetching modal prerequisites:", err);
            }
        }

        fetchPrerequisites();
    }, [isOpen]);

    // Initialize or reset form data
    useEffect(() => {
        if (linkToEdit) {
            const hasCap = linkToEdit.maxCapacity !== null && linkToEdit.maxCapacity !== undefined && linkToEdit.maxCapacity !== '' && Number(linkToEdit.maxCapacity) > 0;
            setHasMaxCapacity(hasCap);

            // Parse specializations
            const initialSpecs = Array.isArray(linkToEdit.specializations) && linkToEdit.specializations.length > 0
                ? linkToEdit.specializations
                : (linkToEdit.specialization ? [linkToEdit.specialization] : ['عام / جوكر']);

            // Parse custom fields
            let initialCustomFields = [];
            if (Array.isArray(linkToEdit.customFields)) {
                initialCustomFields = linkToEdit.customFields.map(f => ({
                    ...f,
                    isFixed: !!f.isFixed,
                    fixedValue: f.fixedValue || ''
                }));
            } else if (linkToEdit.customFieldLabel) {
                initialCustomFields = [{
                    id: 'f_1',
                    label: linkToEdit.customFieldLabel,
                    required: !!linkToEdit.customFieldRequired,
                    isFixed: false,
                    fixedValue: ''
                }];
            }

            setFormData({
                title: linkToEdit.title || '',
                delegateName: linkToEdit.delegateName || '',
                delegateStudentId: linkToEdit.delegateStudentId || '',
                delegateRewardPoints: linkToEdit.delegateRewardPoints ?? 10,
                specializations: initialSpecs,
                eventId: linkToEdit.eventId || '',
                eventTitle: linkToEdit.eventTitle || '',
                allowedGrades: linkToEdit.allowedGrades || ['all'],
                maxCapacity: hasCap ? linkToEdit.maxCapacity : '',
                startAt: linkToEdit.startAt || '',
                endAt: linkToEdit.endAt || '',
                passcode: linkToEdit.passcode || '',
                approvalMode: linkToEdit.approvalMode || 'review',
                customFields: initialCustomFields,
                instructions: linkToEdit.instructions || '',
                pointsPerStudent: linkToEdit.pointsPerStudent ?? 5,
                pointsTiming: linkToEdit.pointsTiming || 'immediate',
                pointsPolicy: linkToEdit.pointsPolicy || (linkToEdit.eventId ? 'event_points' : 'custom_link'),
                linkBonusPoints: linkToEdit.linkBonusPoints ?? 2,
                allowWaitlist: linkToEdit.allowWaitlist ?? true,
                status: linkToEdit.status || 'active'
            });
            setDelegateSearchTerm('');
        } else {
            // Default dates: now until 7 days later
            const now = new Date();
            const nextWeek = new Date();
            nextWeek.setDate(now.getDate() + 7);

            const formatForInput = (d) => {
                const pad = (n) => String(n).padStart(2, '0');
                return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
            };

            setHasMaxCapacity(true);
            setFormData({
                title: '',
                delegateName: '',
                delegateStudentId: '',
                delegateRewardPoints: 10,
                specializations: ['عام / جوكر'],
                eventId: '',
                eventTitle: '',
                allowedGrades: ['all'],
                maxCapacity: 30,
                startAt: formatForInput(now),
                endAt: formatForInput(nextWeek),
                passcode: '',
                approvalMode: 'review',
                customFields: [
                    { id: 'f_1', label: 'نوع الطبق / الصنف', required: false }
                ],
                instructions: 'يرجى كتابة الاسم الثلاثي واختيار الصف والشعبة بدقة. التنسيق يتم عبر رائد النشاط.',
                pointsPerStudent: 5,
                pointsTiming: 'immediate',
                pointsPolicy: 'event_points',
                linkBonusPoints: 2,
                allowWaitlist: true,
                status: 'active'
            });
            setDelegateSearchTerm('');
        }
    }, [linkToEdit, isOpen]);

    // Filter students for searchable dropdown
    const filteredStudents = useMemo(() => {
        if (!delegateSearchTerm.trim()) return studentsList;
        const term = delegateSearchTerm.toLowerCase().trim();
        return studentsList.filter(s =>
            (s.name || '').toLowerCase().includes(term) ||
            (s.class || '').toLowerCase().includes(term) ||
            (s.grade || '').toLowerCase().includes(term)
        );
    }, [studentsList, delegateSearchTerm]);

    // Filter events for searchable dropdown
    const filteredEvents = useMemo(() => {
        if (!eventSearchTerm.trim()) return eventsList;
        const term = eventSearchTerm.toLowerCase().trim();
        return eventsList.filter(e =>
            (e.title || '').toLowerCase().includes(term) ||
            (e.date || '').toLowerCase().includes(term) ||
            (e.typeName || e.type || '').toLowerCase().includes(term)
        );
    }, [eventsList, eventSearchTerm]);

    if (!isOpen) return null;

    const handleGradeToggle = (gradeName) => {
        if (gradeName === 'all') {
            setFormData(prev => ({ ...prev, allowedGrades: ['all'] }));
            return;
        }

        setFormData(prev => {
            let current = prev.allowedGrades.filter(g => g !== 'all');
            if (current.includes(gradeName)) {
                current = current.filter(g => g !== gradeName);
            } else {
                current.push(gradeName);
            }
            if (current.length === 0) current = ['all'];
            return { ...prev, allowedGrades: current };
        });
    };

    const handleSpecializationToggle = (specName) => {
        setFormData(prev => {
            let current = [...(prev.specializations || [])];
            if (current.includes(specName)) {
                current = current.filter(s => s !== specName);
            } else {
                current.push(specName);
            }
            if (current.length === 0) current = ['عام / جوكر'];
            return { ...prev, specializations: current };
        });
    };

    const handleSelectDelegateStudent = (student) => {
        setFormData(prev => ({
            ...prev,
            delegateStudentId: student.id,
            delegateName: `${student.name} (${student.class || student.grade || 'بدون صف'})`
        }));
        setIsDelegateDropdownOpen(false);
        setDelegateSearchTerm('');
    };

    const handleClearDelegateStudent = () => {
        setFormData(prev => ({
            ...prev,
            delegateStudentId: '',
            delegateName: ''
        }));
    };

    const handleSelectEvent = (eventId) => {
        const ev = eventsList.find(e => e.id === eventId);
        if (ev) {
            setFormData(prev => {
                const newSpecs = ev.type && !prev.specializations.includes(ev.type)
                    ? [...prev.specializations.filter(s => s !== 'عام / جوكر'), ev.type]
                    : prev.specializations;

                // Check if the event's type has participantFields in eventTypes
                const evType = (eventTypes || []).find(t =>
                    String(t.id) === String(ev.typeId) ||
                    (ev.typeId && t.name === String(ev.typeId).trim()) ||
                    (ev.typeName && t.name === String(ev.typeName).trim()) ||
                    (ev.type && t.name === String(ev.type).trim())
                );
                let newCustomFields = prev.customFields;

                // If event type has participant fields and currently no custom fields (or user wants them)
                if (evType?.participantFields && evType.participantFields.length > 0) {
                    const imported = evType.participantFields.map((pf, idx) => ({
                        id: `pf_${Date.now()}_${idx}`,
                        label: pf.label,
                        required: false,
                        options: pf.options || [],
                        type: pf.type || 'text',
                        source: 'event'
                    }));
                    // If current fields are empty or default, populate with imported
                    if (!prev.customFields || prev.customFields.length === 0) {
                        newCustomFields = imported;
                    }
                }

                const evPoints = Number(ev.points) || 10;
                return {
                    ...prev,
                    eventId: ev.id,
                    eventTitle: ev.title,
                    title: prev.title ? prev.title : ev.title,
                    specializations: newSpecs.length ? newSpecs : ['عام / جوكر'],
                    customFields: newCustomFields,
                    pointsPolicy: prev.pointsPolicy || 'event_points',
                    pointsPerStudent: prev.pointsPolicy === 'custom_link' ? prev.pointsPerStudent : evPoints
                };
            });
        } else {
            setFormData(prev => ({ ...prev, eventId: '', eventTitle: '', pointsTiming: 'immediate', pointsPolicy: 'custom_link' }));
        }
        setIsEventDropdownOpen(false);
        setEventSearchTerm('');
    };

    const handleClearEvent = () => {
        setFormData(prev => ({ ...prev, eventId: '', eventTitle: '', pointsTiming: 'immediate', pointsPolicy: 'custom_link' }));
        setIsEventDropdownOpen(false);
        setEventSearchTerm('');
    };

    // Helper to import/sync fields directly from the currently selected event type
    const handleImportEventParticipantFields = () => {
        if (!formData.eventId) return;
        const ev = eventsList.find(e => e.id === formData.eventId);
        const evType = (eventTypes || []).find(t =>
            String(t.id) === String(ev?.typeId) ||
            (ev?.typeId && t.name === String(ev.typeId).trim()) ||
            (ev?.typeName && t.name === String(ev.typeName).trim()) ||
            (ev?.type && t.name === String(ev.type).trim())
        );
        if (!evType?.participantFields || evType.participantFields.length === 0) {
            toast("لا توجد حقول مشارك معرفة في إعدادات هذا النوع من الأنشطة");
            return;
        }

        const imported = evType.participantFields.map((pf, idx) => ({
            id: `pf_${Date.now()}_${idx}`,
            label: pf.label,
            required: false,
            options: pf.options || [],
            type: pf.type || 'text',
            source: 'event'
        }));

        setFormData(prev => ({
            ...prev,
            customFields: imported
        }));
        toast.success(`تم استيراد ${imported.length} حقول من نوع النشاط بنجاح`);
    };

    // Custom Fields Management
    const handleAddCustomField = () => {
        setFormData(prev => ({
            ...prev,
            customFields: [
                ...prev.customFields,
                { id: `f_${Date.now()}`, label: '', required: false }
            ]
        }));
    };

    const handleRemoveCustomField = (id) => {
        setFormData(prev => ({
            ...prev,
            customFields: prev.customFields.filter(f => f.id !== id)
        }));
    };

    const handleClearAllCustomFields = () => {
        setFormData(prev => ({
            ...prev,
            customFields: []
        }));
    };

    const handleCustomFieldChange = (id, field, value) => {
        setFormData(prev => ({
            ...prev,
            customFields: prev.customFields.map(f =>
                f.id === id ? { ...f, [field]: value } : f
            )
        }));
    };

    // Sync approved submissions to event
    const syncSubmissionsToEvent = async (linkId, targetEventId, sourceEventId, shouldRemoveFromOld, approvedSubs, linkPayload) => {
        if (!approvedSubs || approvedSubs.length === 0) return;

        const studentIdsToSync = [];
        const specializationsList = (Array.isArray(linkPayload.specializations) && linkPayload.specializations.length > 0)
            ? linkPayload.specializations
            : ['عام / جوكر'];
        const points = Number(linkPayload.pointsPerStudent) || 0;

        for (const sub of approvedSubs) {
            let studentId = sub.matchedStudentId;

            // If no matched student profile exists, auto-create one
            if (!studentId) {
                try {
                    const existing = studentsList.find(s => s.name?.trim().toLowerCase() === sub.studentName?.trim().toLowerCase());
                    if (existing) {
                        studentId = existing.id;
                    } else {
                        const newStudentRef = await addDoc(collection(db, 'students'), {
                            name: sub.studentName,
                            grade: sub.grade || '',
                            section: sub.section || '',
                            class: `${sub.grade || ''} / ${sub.section || ''}`.trim(),
                            phone: sub.phone || '',
                            specializations: specializationsList,
                            totalPoints: points,
                            active: true,
                            joinedAt: serverTimestamp(),
                            notes: `مسجل عبر رابط: ${linkPayload.title}`
                        });
                        studentId = newStudentRef.id;
                    }
                    await updateDoc(doc(db, 'link_submissions', sub.id), {
                        matchedStudentId: studentId
                    });
                } catch (err) {
                    console.error("Error creating student profile during sync:", err);
                }
            }

            if (studentId) {
                studentIdsToSync.push(studentId);
            }
        }

        // Attach to target event with participantDetails
        if (targetEventId && studentIdsToSync.length > 0) {
            const updates = {
                participatingStudents: arrayUnion(...studentIdsToSync),
                linkStudentIds: arrayUnion(...studentIdsToSync)
            };

            // Map customValues to participantDetails by field label
            const customFieldsList = linkPayload.customFields || [];
            approvedSubs.forEach(sub => {
                const sId = sub.matchedStudentId;
                if (!sId) return;

                const detailsForStudent = {};
                // Check customValues (keyed by field id)
                if (sub.customValues && typeof sub.customValues === 'object') {
                    Object.entries(sub.customValues).forEach(([fId, val]) => {
                        const matchedField = customFieldsList.find(f => f.id === fId);
                        const label = matchedField?.label || fId;
                        if (val !== undefined && val !== null && String(val).trim()) {
                            detailsForStudent[label] = val;
                        }
                    });
                }
                // Fallback if legacy customFieldValue exists
                if (Object.keys(detailsForStudent).length === 0 && sub.customFieldValue) {
                    const fallbackLabel = customFieldsList[0]?.label || 'ملاحظات / الدور';
                    detailsForStudent[fallbackLabel] = sub.customFieldValue;
                }

                if (Object.keys(detailsForStudent).length > 0) {
                    updates[`participantDetails.${sId}`] = detailsForStudent;
                }
            });

            await updateDoc(doc(db, 'events', targetEventId), updates).catch(console.warn);
        }

        // Remove from old event if requested
        if (sourceEventId && shouldRemoveFromOld && studentIdsToSync.length > 0) {
            await updateDoc(doc(db, 'events', sourceEventId), {
                participatingStudents: arrayRemove(...studentIdsToSync),
                linkStudentIds: arrayRemove(...studentIdsToSync)
            }).catch(console.warn);
        }
    };

    const executeSaveWithSync = async (shouldRemoveFromOld) => {
        if (!eventSyncConfirm.payload) return;
        setIsSubmitting(true);
        const { oldEventId, newEventId, submissions, payload } = eventSyncConfirm;
        setEventSyncConfirm(prev => ({ ...prev, isOpen: false }));

        try {
            await updateDoc(doc(db, 'registration_links', linkToEdit.id), payload);
            await syncSubmissionsToEvent(linkToEdit.id, newEventId, oldEventId, shouldRemoveFromOld, submissions, payload);
            toast.success("تم تحديث رابط التسجيل ومزامنة الطلاب بنجاح");
            if (onSuccess) onSuccess();
            onClose();
        } catch (err) {
            console.error("Error executing save with sync:", err);
            toast.error("حدث خطأ أثناء المزامنة: " + err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.title.trim()) {
            toast.error("يرجى إدخال عنوان الرابط / الفعالية");
            return;
        }
        if (!formData.delegateName.trim()) {
            toast.error("يرجى إدخال اسم الطالب المفوض");
            return;
        }

        // Clean custom fields: omit empty labels
        const cleanedCustomFields = (formData.customFields || [])
            .filter(f => f.label && f.label.trim().length > 0)
            .map(f => ({
                id: f.id,
                label: f.label.trim(),
                required: !!f.required,
                isFixed: !!f.isFixed,
                fixedValue: f.isFixed ? (f.fixedValue || '').trim() : '',
                ...(f.type ? { type: f.type } : {}),
                ...(f.options ? { options: f.options } : {}),
                ...(f.source ? { source: f.source } : {})
            }));

        setIsSubmitting(true);
        try {
            const finalMaxCapacity = hasMaxCapacity && Number(formData.maxCapacity) > 0
                ? Number(formData.maxCapacity)
                : null;

            const finalSpecializations = formData.specializations && formData.specializations.length > 0
                ? formData.specializations
                : ['عام / جوكر'];

            const payload = {
                ...formData,
                maxCapacity: finalMaxCapacity,
                specializations: finalSpecializations,
                specialization: finalSpecializations.join('، '), // backward compatibility
                customFields: cleanedCustomFields,
                customFieldLabel: cleanedCustomFields[0]?.label || '', // backward compatibility
                customFieldRequired: !!cleanedCustomFields[0]?.required, // backward compatibility
                pointsPerStudent: Number(formData.pointsPerStudent) || 0,
                pointsTiming: formData.eventId ? (formData.pointsTiming || 'immediate') : 'immediate',
                pointsPolicy: formData.eventId ? (formData.pointsPolicy || 'event_points') : 'custom_link',
                linkBonusPoints: Number(formData.linkBonusPoints) || 0,
                delegateRewardPoints: Number(formData.delegateRewardPoints) || 0,
                updatedAt: serverTimestamp()
            };

            const oldEventId = linkToEdit?.eventId || '';
            const newEventId = formData.eventId || '';

            if (linkToEdit && oldEventId !== newEventId) {
                // Fetch approved submissions without needing a composite index
                const subsSnap = await getDocs(
                    query(
                        collection(db, 'link_submissions'),
                        where('linkId', '==', linkToEdit.id)
                    )
                );
                const approvedSubs = subsSnap.docs
                    .map(d => ({ id: d.id, ...d.data() }))
                    .filter(d => d.status === 'approved');

                if (approvedSubs.length > 0) {
                    if (oldEventId && newEventId) {
                        // Transferring between events -> ask user
                        setEventSyncConfirm({
                            isOpen: true,
                            type: 'transfer',
                            oldEventId,
                            newEventId,
                            approvedCount: approvedSubs.length,
                            submissions: approvedSubs,
                            payload
                        });
                        setIsSubmitting(false);
                        return;
                    } else if (oldEventId && !newEventId) {
                        // Unlinking -> ask user
                        setEventSyncConfirm({
                            isOpen: true,
                            type: 'unlink',
                            oldEventId,
                            newEventId: '',
                            approvedCount: approvedSubs.length,
                            submissions: approvedSubs,
                            payload
                        });
                        setIsSubmitting(false);
                        return;
                    } else if (!oldEventId && newEventId) {
                        // Linking for first time -> auto sync immediately
                        await updateDoc(doc(db, 'registration_links', linkToEdit.id), payload);
                        await syncSubmissionsToEvent(linkToEdit.id, newEventId, '', false, approvedSubs, payload);
                        toast.success("تم تحديث الرابط ومزامنة الطلاب مع الفعالية بنجاح");
                        if (onSuccess) onSuccess();
                        onClose();
                        return;
                    }
                }
            }

            if (linkToEdit) {
                await updateDoc(doc(db, 'registration_links', linkToEdit.id), payload);
                toast.success("تم تحديث رابط التسجيل بنجاح");
            } else {
                payload.currentCount = 0;
                payload.createdAt = serverTimestamp();
                payload.createdBy = currentUser?.email || 'admin';
                await addDoc(collection(db, 'registration_links'), payload);
                toast.success("تم إنشاء رابط التسجيل بنجاح");
            }

            if (onSuccess) onSuccess();
            onClose();
        } catch (err) {
            console.error("Error saving link:", err);
            toast.error("فشل في حفظ الرابط: " + err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    // Dynamic Specializations Options: System EventTypes + Custom ones
    const specOptions = (() => {
        const set = new Set(['عام / جوكر', ...(eventTypes || []).map(t => t.name)]);
        if (Array.isArray(formData.specializations)) {
            formData.specializations.forEach(s => {
                if (s && s.trim()) set.add(s.trim());
            });
        }
        return Array.from(set);
    })();

    // Add New Specialization Handler
    const handleAddNewSpecialization = async (e) => {
        if (e) e.preventDefault();
        const trimmed = newSpecName.trim();
        if (!trimmed) {
            toast.error("يرجى كتابة اسم المجال أو التخصص");
            return;
        }

        // Check if already in specOptions
        const existingMatch = specOptions.find(opt => opt.toLowerCase() === trimmed.toLowerCase());
        if (existingMatch) {
            if (!formData.specializations?.includes(existingMatch)) {
                handleSpecializationToggle(existingMatch);
            }
            setNewSpecName('');
            setIsAddingNewSpec(false);
            toast.success(`تم اختيار المجال: ${existingMatch}`);
            return;
        }

        setIsSavingNewSpec(true);
        try {
            // 1. Add to formData.specializations
            setFormData(prev => {
                const current = (prev.specializations || []).filter(s => s !== 'عام / جوكر');
                return {
                    ...prev,
                    specializations: [...current, trimmed]
                };
            });

            // 2. Persist to Firestore settings/global via updateEventTypes
            const newType = {
                id: Date.now(),
                name: trimmed,
                fields: []
            };
            const updatedEventTypes = [...(eventTypes || []), newType];
            if (updateEventTypes) {
                await updateEventTypes(updatedEventTypes);
            }

            toast.success(`تمت إضافة مجال "${trimmed}" واعتماده في النظام بنجاح!`);
            setNewSpecName('');
            setIsAddingNewSpec(false);
        } catch (err) {
            console.error("Error adding new specialization:", err);
            toast.error("فشل في حفظ المجال الجديد بالنظام: " + err.message);
        } finally {
            setIsSavingNewSpec(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col my-8 animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-800/60">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                            <Link2 size={22} />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-white">
                                {linkToEdit ? "تعديل رابط التسجيل" : "إنشاء رابط تسجيل جديد ومفوض"}
                            </h2>
                            <p className="text-xs text-slate-400">
                                توليد رابط مؤقت وتفويض طالب لإدخال المشاركات للفعالية
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto max-h-[75vh] custom-scrollbar text-right" dir="rtl">
                    {/* Section 1: Basic Info */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-indigo-300 flex items-center gap-2 border-b border-slate-800 pb-2">
                            <Users size={16} /> البيانات الأساسية والتفويض
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                    عنوان الفعالية / الحملة <span className="text-rose-400">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="مثال: إفطار اليوم الوطني - مساهمات الأطباق"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                />
                            </div>

                            <div className="relative" ref={eventDropdownRef}>
                                <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center justify-between">
                                    <span>ربط بفعالية موجودة في الجدول (اختياري)</span>
                                    {formData.eventId && (
                                        <button
                                            type="button"
                                            onClick={handleClearEvent}
                                            className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 font-normal"
                                        >
                                            <X size={12} /> إلغاء الربط
                                        </button>
                                    )}
                                </label>

                                {formData.eventId ? (
                                    <div className="flex items-center justify-between px-3.5 py-2.5 bg-indigo-500/10 border border-indigo-500/40 rounded-xl text-indigo-200 text-sm">
                                        <div className="flex items-center gap-2 truncate">
                                            <Calendar size={16} className="text-indigo-400 shrink-0" />
                                            <span className="font-semibold truncate">
                                                {eventsList.find(e => e.id === formData.eventId)?.title || formData.eventTitle || 'فعالية محددة'}
                                            </span>
                                            {eventsList.find(e => e.id === formData.eventId)?.date && (
                                                <span className="text-xs text-indigo-300/70 shrink-0">
                                                    ({eventsList.find(e => e.id === formData.eventId).date})
                                                </span>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setIsEventDropdownOpen(true)}
                                            className="text-xs text-indigo-400 hover:text-indigo-300 mr-2 shrink-0 underline"
                                        >
                                            تغيير
                                        </button>
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <button
                                            type="button"
                                            onClick={() => setIsEventDropdownOpen(!isEventDropdownOpen)}
                                            className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-slate-400 text-sm focus:outline-none focus:border-indigo-500 transition-colors flex items-center justify-between"
                                        >
                                            <span>-- اختر فعالية لربطها --</span>
                                            <ChevronDown size={16} className="text-slate-400" />
                                        </button>
                                    </div>
                                )}

                                {/* Searchable Dropdown Modal/Menu */}
                                {isEventDropdownOpen && (
                                    <div className="absolute z-30 mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
                                        <div className="p-2 border-b border-slate-800 bg-slate-950/60">
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    placeholder="ابحث عن فعالية باسمها أو تاريخها..."
                                                    value={eventSearchTerm}
                                                    onChange={(e) => setEventSearchTerm(e.target.value)}
                                                    autoFocus
                                                    className="w-full px-3 py-1.5 pr-8 bg-slate-800 border border-slate-700 rounded-lg text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                                                />
                                                <Search size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                        <div className="max-h-52 overflow-y-auto custom-scrollbar divide-y divide-slate-800/60">
                                            <button
                                                type="button"
                                                onClick={handleClearEvent}
                                                className="w-full text-right px-3.5 py-2.5 hover:bg-slate-800/80 text-xs text-slate-400 hover:text-white transition-colors flex items-center justify-between"
                                            >
                                                <span>-- بدون ربط بفعالية --</span>
                                                {!formData.eventId && <Check size={14} className="text-emerald-400" />}
                                            </button>
                                            {filteredEvents.length === 0 ? (
                                                 <div className="p-4 text-center text-xs text-slate-500">
                                                     لا توجد فعاليات مطابقة للبحث
                                                 </div>
                                             ) : (
                                                 filteredEvents.map((ev) => {
                                                     const isSelected = Boolean(formData.eventId) && Boolean(ev.id) && formData.eventId === ev.id;
                                                     return (
                                                         <button
                                                             key={ev.id}
                                                             type="button"
                                                             onClick={() => handleSelectEvent(ev.id)}
                                                             className={`w-full text-right px-3.5 py-2.5 hover:bg-slate-800/80 text-xs transition-colors flex items-center justify-between ${
                                                                 isSelected ? 'bg-indigo-950/40 text-indigo-300 font-semibold' : 'text-slate-200'
                                                             }`}
                                                         >
                                                             <div className="flex flex-col gap-0.5 truncate">
                                                                 <span className="truncate">{ev.title}</span>
                                                                 <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                                                     {ev.date && <span>📅 {ev.date}</span>}
                                                                     {ev.location && <span>📍 {ev.location}</span>}
                                                                     {ev.type && <span className="bg-slate-800 px-1.5 py-0.5 rounded text-indigo-300">{ev.type}</span>}
                                                                 </div>
                                                             </div>
                                                             {isSelected && <Check size={14} className="text-emerald-400 shrink-0 mr-2" />}
                                                         </button>
                                                     );
                                                 })
                                             )}
                                         </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Delegate Section with Searchable Combobox */}
                        <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-800 space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Delegate Name (Manual or auto-filled) */}
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                        اسم الطالب المفوض بالإشراف <span className="text-rose-400">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            required
                                            placeholder="مثال: أحمد عبد الله السالم (رائد فصل 2/1)"
                                            value={formData.delegateName}
                                            onChange={(e) => setFormData({ ...formData, delegateName: e.target.value, delegateStudentId: '' })}
                                            className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                        />
                                        {formData.delegateStudentId && (
                                            <button
                                                type="button"
                                                onClick={handleClearDelegateStudent}
                                                className="absolute left-2.5 top-2.5 text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-400 hover:text-rose-400 hover:bg-slate-750 transition-colors"
                                                title="إلغاء ربط الطالب"
                                            >
                                                فك الربط
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Searchable Student Selector */}
                                <div className="relative" ref={delegateDropdownRef}>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                        بحث واختيار من سجل الطلاب (مرتب أبجدياً)
                                    </label>
                                    <div
                                        onClick={() => setIsDelegateDropdownOpen(true)}
                                        className="relative flex items-center cursor-pointer"
                                    >
                                        <input
                                            type="text"
                                            placeholder="ابحث بالاسم أو الصف (مثال: أحمد، 2/1)..."
                                            value={delegateSearchTerm}
                                            onChange={(e) => {
                                                setDelegateSearchTerm(e.target.value);
                                                setIsDelegateDropdownOpen(true);
                                            }}
                                            onFocus={() => setIsDelegateDropdownOpen(true)}
                                            className="w-full pl-8 pr-9 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                        />
                                        <Search size={16} className="absolute right-3 text-slate-400 pointer-events-none" />
                                        <ChevronDown size={16} className="absolute left-3 text-slate-400 pointer-events-none" />
                                    </div>

                                    {/* Dropdown Menu */}
                                    {isDelegateDropdownOpen && (
                                        <div className="absolute z-20 top-full inset-x-0 mt-1 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-60 overflow-y-auto custom-scrollbar p-1 text-right">
                                            {filteredStudents.length === 0 ? (
                                                <div className="py-4 text-center text-xs text-slate-500">
                                                    لا يوجد طالب بهذا الاسم في السجل
                                                </div>
                                            ) : (
                                                filteredStudents.map((s) => {
                                                    const isSelected = formData.delegateStudentId === s.id;
                                                    return (
                                                        <div
                                                            key={s.id}
                                                            onClick={() => handleSelectDelegateStudent(s)}
                                                            className={`p-2 rounded-lg cursor-pointer flex items-center justify-between text-xs transition-colors ${
                                                                isSelected
                                                                    ? 'bg-indigo-600/30 text-indigo-200 border border-indigo-500/40'
                                                                    : 'hover:bg-slate-800 text-slate-200'
                                                            }`}
                                                        >
                                                            <div className="font-semibold">{s.name}</div>
                                                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                                                <span>{s.class || s.grade || 'بدون صف'}</span>
                                                                {isSelected && <Check size={14} className="text-indigo-400" />}
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Delegate Points */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                        نقاط مكافأة الطالب المفوض (عند إغلاق الرابط)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={formData.delegateRewardPoints}
                                        onChange={(e) => setFormData({ ...formData, delegateRewardPoints: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                    />
                                </div>

                                {/* Specializations (Multi-Select & Add Custom) */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="block text-xs font-semibold text-slate-300">
                                            المجال / التخصص المسند للطلاب (يمكن اختيار أكثر من مجال)
                                        </label>
                                        {!isAddingNewSpec && (
                                            <button
                                                type="button"
                                                onClick={() => setIsAddingNewSpec(true)}
                                                className="text-[11px] text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 transition-colors"
                                            >
                                                <Plus size={13} />
                                                <span>+ إضافة مجال جديد للنظام</span>
                                            </button>
                                        )}
                                    </div>

                                    {/* Chips List */}
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                        {specOptions.map((opt) => {
                                            const isSelected = formData.specializations?.includes(opt);
                                            return (
                                                <button
                                                    key={opt}
                                                    type="button"
                                                    onClick={() => handleSpecializationToggle(opt)}
                                                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                                                        isSelected
                                                            ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm shadow-indigo-600/30'
                                                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600'
                                                    }`}
                                                >
                                                    {opt} {isSelected && '✓'}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Inline Add New Specialization Form */}
                                    {isAddingNewSpec && (
                                        <div className="flex items-center gap-2 p-2 bg-slate-900/90 rounded-xl border border-indigo-500/40 animate-in fade-in duration-200">
                                            <input
                                                type="text"
                                                autoFocus
                                                placeholder="اكتب اسم المجال الجديد (مثال: إعلامي، روبوت، تطوعي)..."
                                                value={newSpecName}
                                                onChange={(e) => setNewSpecName(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleAddNewSpecialization();
                                                    } else if (e.key === 'Escape') {
                                                        setIsAddingNewSpec(false);
                                                        setNewSpecName('');
                                                    }
                                                }}
                                                className="flex-1 px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                                            />
                                            <button
                                                type="button"
                                                disabled={isSavingNewSpec}
                                                onClick={handleAddNewSpecialization}
                                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-colors shrink-0"
                                            >
                                                {isSavingNewSpec ? (
                                                    <Loader2 size={13} className="animate-spin" />
                                                ) : (
                                                    <Plus size={13} />
                                                )}
                                                <span>إضافة واعتماد</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsAddingNewSpec(false);
                                                    setNewSpecName('');
                                                }}
                                                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors shrink-0"
                                                title="إلغاء"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Capacity & Restrictions */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-indigo-300 flex items-center gap-2 border-b border-slate-800 pb-2">
                            <Shield size={16} /> شروط ومحددات التسجيل
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {/* Max Capacity with Unlimited Option */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-slate-300">
                                        الحد الأقصى للمقاعد
                                    </label>
                                    <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={!hasMaxCapacity}
                                            onChange={(e) => {
                                                const isUnlimited = e.target.checked;
                                                setHasMaxCapacity(!isUnlimited);
                                                if (isUnlimited) {
                                                    setFormData(prev => ({ ...prev, maxCapacity: '' }));
                                                } else {
                                                    setFormData(prev => ({ ...prev, maxCapacity: 30 }));
                                                }
                                            }}
                                            className="w-3.5 h-3.5 rounded text-indigo-600 focus:ring-0"
                                        />
                                        <span>بدون حد أقصى</span>
                                    </label>
                                </div>

                                {hasMaxCapacity ? (
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="مثال: 30 مقعد"
                                        value={formData.maxCapacity}
                                        onChange={(e) => setFormData({ ...formData, maxCapacity: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                    />
                                ) : (
                                    <div className="w-full px-3.5 py-2.5 bg-slate-800/40 border border-slate-700/60 rounded-xl text-slate-400 text-xs font-semibold flex items-center justify-center">
                                        التسجيل مفتوح بدون سقف أعلى للمقاعد
                                    </div>
                                )}
                            </div>

                            {formData.eventId ? (
                                <div className="md:col-span-2 bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-4.5 space-y-4">
                                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 flex-wrap gap-2">
                                        <div className="flex items-center gap-2 text-indigo-400">
                                            <Award size={18} />
                                            <h4 className="text-xs font-bold text-white">إعدادات رصد النقاط والتزامن مع الفعالية المربوطة</h4>
                                        </div>
                                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 font-semibold">
                                            نقاط الفعالية المقررة بالجدول: {eventsList.find(e => e.id === formData.eventId)?.points || 10} نقطة
                                        </span>
                                    </div>

                                    {/* 1. Points Timing */}
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-300 mb-2">
                                            توقيت منح النقاط للطلاب المسجلين عبر الرابط
                                        </label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <button
                                                type="button"
                                                onClick={() => setFormData({ ...formData, pointsTiming: 'immediate' })}
                                                className={`p-3 rounded-xl border text-right transition-all flex flex-col gap-1 ${
                                                    formData.pointsTiming === 'immediate'
                                                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                                                        : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-slate-300'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                                        <CheckCircle size={14} className={formData.pointsTiming === 'immediate' ? 'text-indigo-400' : 'text-slate-500'} />
                                                        <span>فوري عند اعتماد المسجل بالرابط</span>
                                                    </span>
                                                    {formData.pointsTiming === 'immediate' && (
                                                        <span className="text-[10px] bg-indigo-500/30 text-indigo-200 px-1.5 py-0.5 rounded font-mono">مباشر</span>
                                                    )}
                                                </div>
                                                <span className="text-[11px] text-slate-400 leading-normal pr-5">
                                                    تُمنح النقاط للطالب فور اعتماده في كشف المسجلين دون انتظار انتهاء الفعالية.
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setFormData({ ...formData, pointsTiming: 'on_event_done' })}
                                                className={`p-3 rounded-xl border text-right transition-all flex flex-col gap-1 ${
                                                    formData.pointsTiming === 'on_event_done'
                                                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                                                        : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-slate-300'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                                        <Clock size={14} className={formData.pointsTiming === 'on_event_done' ? 'text-indigo-400' : 'text-slate-500'} />
                                                        <span>موحد عند إنجاز الفعالية بالجدول</span>
                                                    </span>
                                                    {formData.pointsTiming === 'on_event_done' && (
                                                        <span className="text-[10px] bg-indigo-500/30 text-indigo-200 px-1.5 py-0.5 rounded font-mono">تأجيل للإنجاز</span>
                                                    )}
                                                </div>
                                                <span className="text-[11px] text-slate-400 leading-normal pr-5">
                                                    تُمنح النقاط لجميع المشاركين (مسجلو الرابط والحضور العادي) معاً في نفس اللحظة عند تحويل النشاط إلى «منجز» في الجدول.
                                                </span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* 2. Points Policy */}
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-300 mb-2">
                                            آلية احتساب النقاط
                                        </label>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const evPts = Number(eventsList.find(e => e.id === formData.eventId)?.points) || 10;
                                                    setFormData({ ...formData, pointsPolicy: 'event_points', pointsPerStudent: evPts });
                                                }}
                                                className={`p-3 rounded-xl border text-right transition-all flex flex-col gap-1 ${
                                                    formData.pointsPolicy === 'event_points'
                                                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                                                        : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-slate-300'
                                                }`}
                                            >
                                                <span className="text-xs font-bold text-white">١. نقاط الفعالية فقط</span>
                                                <span className="text-[11px] text-slate-400 leading-normal">
                                                    مطابقة لنقاط الفعالية ({eventsList.find(e => e.id === formData.eventId)?.points || 10} ن).
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setFormData({ ...formData, pointsPolicy: 'custom_link' })}
                                                className={`p-3 rounded-xl border text-right transition-all flex flex-col gap-1 ${
                                                    formData.pointsPolicy === 'custom_link'
                                                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                                                        : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-slate-300'
                                                }`}
                                            >
                                                <span className="text-xs font-bold text-white">٢. نقاط خاصة بالرابط</span>
                                                <span className="text-[11px] text-slate-400 leading-normal">
                                                    تحديد نقاط مستقلة خاصة بمسجلي الرابط.
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setFormData({ ...formData, pointsPolicy: 'combine_both' })}
                                                className={`p-3 rounded-xl border text-right transition-all flex flex-col gap-1 ${
                                                    formData.pointsPolicy === 'combine_both'
                                                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                                                        : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-slate-300'
                                                }`}
                                            >
                                                <span className="text-xs font-bold text-white">٣. جمع النقاط معاً</span>
                                                <span className="text-[11px] text-slate-400 leading-normal">
                                                    نقاط الرابط كحافز + نقاط الفعالية عند إنجازها.
                                                </span>
                                            </button>
                                        </div>

                                        {/* Input for custom points if custom_link is selected */}
                                        {formData.pointsPolicy === 'custom_link' && (
                                            <div className="mt-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-300">النقاط المستحقة لمسجلي الرابط:</label>
                                                    <span className="text-[11px] text-slate-400">ستُمنح هذه النقاط لمسجلي الرابط فقط بدلاً من نقاط الفعالية.</span>
                                                </div>
                                                <div className="w-28">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        value={formData.pointsPerStudent}
                                                        onChange={(e) => setFormData({ ...formData, pointsPerStudent: e.target.value })}
                                                        className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white text-center font-bold text-sm focus:outline-none focus:border-indigo-500"
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {/* Inputs for combine_both */}
                                        {formData.pointsPolicy === 'combine_both' && (
                                            <div className="mt-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-xs font-semibold text-indigo-300 mb-1">نقاط حافز التسجيل بالرابط:</label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        value={formData.linkBonusPoints ?? 2}
                                                        onChange={(e) => setFormData({ ...formData, linkBonusPoints: e.target.value })}
                                                        className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-bold text-sm focus:outline-none focus:border-indigo-500 text-center"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-emerald-300 mb-1">نقاط الفعالية المقررة:</label>
                                                    <div className="px-3 py-1.5 bg-slate-800/80 border border-slate-700 rounded-lg text-white font-bold text-sm text-center">
                                                        {eventsList.find(e => e.id === formData.eventId)?.points || 10} نقطة
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                        نقاط التميز لكل طالب مسجل
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={formData.pointsPerStudent}
                                        onChange={(e) => setFormData({ ...formData, pointsPerStudent: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                    />
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                    رمز المرور السري (اختياري للخصوصية)
                                </label>
                                <input
                                    type="text"
                                    placeholder="اتركه فارغاً للتسجيل المفتوح"
                                    value={formData.passcode}
                                    onChange={(e) => setFormData({ ...formData, passcode: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                />
                            </div>
                        </div>

                        {/* Allowed Grades */}
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-2">
                                المراحل الدراسية المسموح لها بالتسجيل
                            </label>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleGradeToggle('all')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                                        formData.allowedGrades.includes('all')
                                            ? 'bg-indigo-600 border-indigo-500 text-white'
                                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                                    }`}
                                >
                                    جميع مراحل المدرسة
                                </button>
                                {(grades || []).map((g) => {
                                    const isSelected = formData.allowedGrades.includes(g.name);
                                    return (
                                        <button
                                            key={g.name}
                                            type="button"
                                            onClick={() => handleGradeToggle(g.name)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                                                isSelected
                                                    ? 'bg-indigo-600 border-indigo-500 text-white'
                                                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                                            }`}
                                        >
                                            {g.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Dates */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                                    <Calendar size={14} /> موعد بدء التسجيل
                                </label>
                                <input
                                    type="datetime-local"
                                    value={formData.startAt}
                                    onChange={(e) => setFormData({ ...formData, startAt: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                                    <Calendar size={14} /> موعد انتهاء التسجيل
                                </label>
                                <input
                                    type="datetime-local"
                                    value={formData.endAt}
                                    onChange={(e) => setFormData({ ...formData, endAt: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                                />
                            </div>
                        </div>

                        {/* Approval Mode & Waitlist */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-slate-800/60 p-3.5 rounded-xl border border-slate-700">
                                <label className="block text-xs font-semibold text-slate-300 mb-2">
                                    آلية الاعتماد والإدراج
                                </label>
                                <div className="flex gap-3">
                                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="approvalMode"
                                            value="review"
                                            checked={formData.approvalMode === 'review'}
                                            onChange={() => setFormData({ ...formData, approvalMode: 'review' })}
                                            className="text-indigo-600 focus:ring-0"
                                        />
                                        <span>مراجعة واعتماد يدوي</span>
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="approvalMode"
                                            value="immediate"
                                            checked={formData.approvalMode === 'immediate'}
                                            onChange={() => setFormData({ ...formData, approvalMode: 'immediate' })}
                                            className="text-indigo-600 focus:ring-0"
                                        />
                                        <span>اعتماد فوري ومباشر</span>
                                    </label>
                                </div>
                            </div>

                            <div className="bg-slate-800/60 p-3.5 rounded-xl border border-slate-700 flex items-center justify-between">
                                <div>
                                    <span className="block text-xs font-semibold text-slate-200">
                                        السماح بقائمة الانتظار
                                    </span>
                                    <span className="text-[11px] text-slate-400">
                                        قبول إدخالات إضافية بعد اكتمال المقاعد ووضعها في الانتظار
                                    </span>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={formData.allowWaitlist}
                                    onChange={(e) => setFormData({ ...formData, allowWaitlist: e.target.checked })}
                                    className="w-4 h-4 rounded text-indigo-600 focus:ring-0 cursor-pointer"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Multiple Custom Fields & Instructions */}
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                            <div>
                                <h3 className="text-sm font-bold text-indigo-300 flex items-center gap-2">
                                    <Award size={16} /> الحقول المخصصة الإضافية
                                </h3>
                                <p className="text-[11px] text-slate-400">
                                    تظهر للطالب أو المدخل في استمارة التسجيل لتحديد دوره أو فقرته أو تفاصيل مشاركته.
                                </p>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                {formData.eventId && (
                                    <button
                                        type="button"
                                        onClick={handleImportEventParticipantFields}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1 transition-colors"
                                        title="استيراد الحقول المحددة في نوع النشاط المربوط"
                                    >
                                        <Calendar size={13} />
                                        <span>استيراد حقول الفعالية المربوطة</span>
                                    </button>
                                )}
                                {formData.customFields.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleClearAllCustomFields}
                                        className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 transition-colors"
                                    >
                                        <Trash2 size={12} />
                                        <span>حذف الكل</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={handleAddCustomField}
                                    className="px-2.5 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center gap-1 transition-colors"
                                >
                                    <Plus size={14} />
                                    <span>إضافة حقل مخصص</span>
                                </button>
                            </div>
                        </div>

                        {/* Custom Fields List */}
                        {formData.customFields.length === 0 ? (
                            <div className="bg-slate-800/40 border border-dashed border-slate-700/80 rounded-xl p-4 text-center text-xs text-slate-400">
                                لا توجد حقول مخصصة إضافية. سيكتفي النموذج ببيانات الطالب الأساسية (الاسم، الصف، الشعبة، ورقم الجوال).
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {formData.customFields.map((field, index) => (
                                    <div
                                        key={field.id}
                                        className="bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/80 space-y-3"
                                    >
                                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                            <div className="flex-1">
                                                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                                                    تسمية الحقل #{index + 1}
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="مثال: نوع الطبق / الصنف، الدور المطلوب، فقرته في الإذاعة..."
                                                    value={field.label}
                                                    onChange={(e) => handleCustomFieldChange(field.id, 'label', e.target.value)}
                                                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs focus:outline-none focus:border-indigo-500"
                                                />
                                            </div>

                                            <div className="flex items-center justify-between sm:justify-start gap-4 pt-1 sm:pt-4">
                                                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={field.required}
                                                        onChange={(e) => handleCustomFieldChange(field.id, 'required', e.target.checked)}
                                                        className="w-4 h-4 rounded text-indigo-600 focus:ring-0 cursor-pointer"
                                                    />
                                                    <span>حقل إلزامي</span>
                                                </label>

                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveCustomField(field.id)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors"
                                                    title="حذف هذا الحقل"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Fixed / Unified Value Option */}
                                        <div className="pt-2 border-t border-slate-700/50 flex flex-col sm:flex-row sm:items-center gap-2.5">
                                            <label className="flex items-center gap-2 text-xs text-amber-300 font-semibold cursor-pointer shrink-0">
                                                <input
                                                    type="checkbox"
                                                    checked={!!field.isFixed}
                                                    onChange={(e) => handleCustomFieldChange(field.id, 'isFixed', e.target.checked)}
                                                    className="w-4 h-4 rounded text-amber-500 focus:ring-0 cursor-pointer"
                                                />
                                                <span>تثبيت قيمة موحدة لجميع المسجلين</span>
                                            </label>

                                            {field.isFixed && (
                                                <div className="flex-1 animate-in fade-in">
                                                    <input
                                                        type="text"
                                                        placeholder="اكتب القيمة الثابتة (مثال: شارك في إحضار الأكلات)"
                                                        value={field.fixedValue || ''}
                                                        onChange={(e) => handleCustomFieldChange(field.id, 'fixedValue', e.target.value)}
                                                        className="w-full px-3 py-1.5 bg-amber-950/20 border border-amber-500/40 rounded-lg text-amber-200 text-xs focus:outline-none focus:border-amber-400 placeholder:text-amber-500/40"
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                تعليمات وشروط تظهر للطلاب في صفحة التسجيل
                            </label>
                            <textarea
                                rows="3"
                                placeholder="اكتب الشروط والتعليمات المنظمة للتسجيل هنا..."
                                value={formData.instructions}
                                onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                            />
                        </div>
                    </div>

                    {/* Submit Bar */}
                    <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-5 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-semibold transition-colors"
                        >
                            إلغاء
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 flex items-center gap-2 disabled:opacity-50 transition-all"
                        >
                            <Save size={18} />
                            {isSubmitting ? "جاري الحفظ..." : linkToEdit ? "حفظ التعديلات" : "إنشاء وتفعيل الرابط"}
                        </button>
                    </div>
                </form>

                {/* Event Sync Confirmation Modal */}
                {eventSyncConfirm.isOpen && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                        <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl p-6 text-right space-y-4" dir="rtl">
                            <div className="flex items-center gap-3 text-amber-400">
                                <div className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/20">
                                    <AlertCircle size={24} />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-white">
                                        {eventSyncConfirm.type === 'transfer' ? 'تغيير الفعالية المرتبطة' : 'فك ربط الفعالية'}
                                    </h3>
                                    <p className="text-xs text-slate-400">
                                        تحديد مصير الطلاب المعتمدين في الفعالية
                                    </p>
                                </div>
                            </div>

                            <p className="text-sm text-slate-300 leading-relaxed">
                                {eventSyncConfirm.type === 'transfer' ? (
                                    <>
                                        يوجد <span className="font-bold text-amber-400">{eventSyncConfirm.approvedCount}</span> طالب/طلاب معتمدون في هذا الرابط. تم تغيير الفعالية المرتبطة إلى ({eventsList.find(e => e.id === eventSyncConfirm.newEventId)?.title || 'فعالية جديدة'}).
                                        <br /><br />
                                        ماذا تريد أن تفعل بمشاركتهم في الفعالية السابقة ({eventsList.find(e => e.id === eventSyncConfirm.oldEventId)?.title || 'الفعالية السابقة'})؟
                                    </>
                                ) : (
                                    <>
                                        يوجد <span className="font-bold text-amber-400">{eventSyncConfirm.approvedCount}</span> طالب/طلاب معتمدون في هذا الرابط. تم فك الارتباط بالفعالية ({eventsList.find(e => e.id === eventSyncConfirm.oldEventId)?.title || 'الفعالية السابقة'}).
                                        <br /><br />
                                        ماذا تريد أن تفعل بمشاركتهم المسجلة في تلك الفعالية؟
                                    </>
                                )}
                            </p>

                            <div className="flex flex-col gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => executeSaveWithSync(true)}
                                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                                >
                                    <Check size={18} />
                                    {eventSyncConfirm.type === 'transfer'
                                        ? 'نقل إلى الفعالية الجديدة (إزالة من السابقة)'
                                        : 'إزالة الطلاب من الفعالية السابقة'}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => executeSaveWithSync(false)}
                                    className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                                >
                                    {eventSyncConfirm.type === 'transfer'
                                        ? 'إبقاء في كلتيهما (إبقاء في السابقة وإضافة للجديدة)'
                                        : 'إبقاء الطلاب في الفعالية السابقة'}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setEventSyncConfirm(prev => ({ ...prev, isOpen: false }))}
                                    className="w-full py-2 px-4 rounded-xl text-slate-400 hover:text-white text-xs font-medium transition-colors"
                                >
                                    إلغاء التراجع
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
