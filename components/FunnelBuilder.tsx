
import React, { useState, useEffect } from 'react';
import { Funnel, FunnelStep, QuizQuestion } from '../types';
import { useAuth, useDb, uploadFile, deleteFileByUrl } from './Auth';
import { PlusIcon, TrashIcon, CheckCircleIcon, BoltIcon } from './Icons';
import { useLanguage } from '../i18n/LanguageContext';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmationModal } from '../contexts/ConfirmationModalContext';

interface FunnelBuilderProps {
    existingFunnel: Funnel | null;
    onSave: () => void;
}

const generateSlug = (text: string) => {
    text = text.toString().toLowerCase().trim();

    const sets = [
        {to: 'a', from: '[àáâäæãåāăą]'},
        {to: 'c', from: '[çćč]'},
        {to: 'd', from: '[ďđ]'},
        {to: 'e', from: '[èéêëēėęě]'},
        {to: 'g', from: '[ğǵ]'},
        {to: 'i', from: '[ìíîïīį]'},
        {to: 'l', from: '[ł]'},
        {to: 'n', from: '[ñńǹň]'},
        {to: 'o', from: '[òóôöòóœøōõő]'},
        {to: 'r', from: '[ŕř]'},
        {to: 's', from: '[ßśšşș]'},
        {to: 't', from: '[ťț]'},
        {to: 'u', from: '[ùúûüūǘůűų]'},
        {to: 'y', from: '[ýÿ]'},
        {to: 'z', from: '[žźż]'},
        {to: '-', from: '[·/_,:;]'}
    ];

    sets.forEach(set => {
        text = text.replace(new RegExp(set.from, 'g'), set.to);
    });
    
    // Arabic and other chars transliteration
    const charMap: { [key: string]: string } = {
        'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a',
        'ب': 'b', 'ت': 't', 'ث': 'th',
        'ج': 'j', 'ح': 'h', 'خ': 'kh',
        'د': 'd', 'ذ': 'dh',
        'ر': 'r', 'ز': 'z',
        'س': 's', 'ش': 'sh',
        'ص': 's', 'ض': 'd',
        'ط': 't', 'ظ': 'z',
        'ع': 'a', 'غ': 'gh',
        'ف': 'f', 'ق': 'q', 'ك': 'k',
        'ل': 'l', 'م': 'm', 'ن': 'n',
        'ه': 'h', 'و': 'w', 'ي': 'y',
        'ى': 'a', 'ة': 'h',
        'پ': 'p', 'چ': 'ch', 'ژ': 'zh', 'گ': 'g'
    };

    text = text.split('').map(char => charMap[char] || char).join('');

    return text
        .replace(/\s+/g, '-') // Replace spaces with -
        .replace(/&/g, '-and-') // Replace & with 'and'
        .replace(/[^\w\-]+/g, '') // Remove all non-word chars
        .replace(/\-\-+/g, '-') // Replace multiple - with single -
        .replace(/^-+/, '') // Trim - from start of text
        .replace(/-+$/, ''); // Trim - from end of text
};

const VideoPreview: React.FC<{ url: string }> = ({ url }) => {
    if (!url) return null;
    return <video src={url} controls className="mt-2 rounded max-h-48" />;
}

// Helper to ensure data integrity
const sanitizeFunnelData = (funnel: Partial<Funnel> | null): Funnel => {
    const safeSteps = (funnel?.steps || []).map(s => ({
        ...s,
        questions: (s.questions || []).map(q => ({
            ...q,
            options: Array.isArray(q.options) ? q.options : ['', ''],
            correctAnswers: Array.isArray(q.correctAnswers) ? q.correctAnswers : []
        }))
    }));

    const safeCta = (funnel?.ctaButtons || []).map(c => ({
        label: c.label || '',
        url: c.url || ''
    }));

    // Default empty structure if new
    return {
        id: funnel?.id || '', // Empty ID signifies new record
        name: funnel?.name || '',
        slug: funnel?.slug || '',
        ownerId: funnel?.ownerId || '',
        steps: safeSteps.length > 0 ? safeSteps : [{ id: `step_${Date.now()}`, videoUrl: '', questions: [] }],
        ctaButtons: safeCta.length > 0 ? safeCta : [{ label: '', url: '' }],
        chatbotInstructions: funnel?.chatbotInstructions || '',
        botProvider: funnel?.botProvider || 'google',
        botApiKey: funnel?.botApiKey || '',
        showIntroPage: funnel?.showIntroPage || false,
        webhookUrl: funnel?.webhookUrl || '',
        webhookEnabled: funnel?.webhookEnabled || false,
        createdAt: funnel?.createdAt || new Date().toISOString(),
        visits: funnel?.visits || 0,
        conversionRate: funnel?.conversionRate || 0
    };
};

export const FunnelBuilder: React.FC<FunnelBuilderProps> = ({ existingFunnel, onSave }) => {
    const { user } = useAuth();
    const { funnels, saveDoc } = useDb();
    const { t } = useLanguage();
    const { showNotification } = useNotification();
    const { showConfirmation } = useConfirmationModal();
    
    // Use sanitized initial state
    // NOTE: We removed the useEffect sync to rely on key-based remounting in Dashboard
    // This prevents state thrashing and bugs during switching
    const initialState = sanitizeFunnelData(existingFunnel);

    const [name, setName] = useState(initialState.name);
    const [slug, setSlug] = useState(initialState.slug);
    const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(!!existingFunnel?.slug);
    const [steps, setSteps] = useState<FunnelStep[]>(initialState.steps);
    const [ctaButtons, setCtaButtons] = useState<{ label: string; url: string }[]>(initialState.ctaButtons);
    const [chatbotInstructions, setChatbotInstructions] = useState(initialState.chatbotInstructions);
    const [showIntroPage, setShowIntroPage] = useState(initialState.showIntroPage);
    const [webhookUrl, setWebhookUrl] = useState(initialState.webhookUrl);
    const [webhookEnabled, setWebhookEnabled] = useState(initialState.webhookEnabled);
    
    const [botProvider, setBotProvider] = useState<'google' | 'openai' | 'deepsearch' | undefined>(initialState.botProvider);
    const [botApiKey, setBotApiKey] = useState(initialState.botApiKey);
    
    const [uploadingState, setUploadingState] = useState<Record<string, boolean>>({});
    const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
    const [isSaving, setIsSaving] = useState(false);
    const [uploadErrors, setUploadErrors] = useState<Record<string, string | null>>({});
    const [uploadSuccess, setUploadSuccess] = useState<Record<string, boolean>>({});
    const [isTestingWebhook, setIsTestingWebhook] = useState(false);

    
    useEffect(() => {
        if (!isSlugManuallyEdited) {
            setSlug(generateSlug(name));
        }
    }, [name, isSlugManuallyEdited]);

    function handleStepChange<K extends keyof FunnelStep>(stepIndex: number, field: K, value: FunnelStep[K]) {
        setSteps(prevSteps => prevSteps.map((step, i) => 
            i === stepIndex ? { ...step, [field]: value } : step
        ));
    }

    const handleVideoUpload = async (stepIndex: number, file: File | null) => {
        const stepId = steps[stepIndex]?.id;
        if (!stepId) return;

        setUploadingState(prev => ({ ...prev, [stepId]: true }));
        setUploadProgress(prev => ({ ...prev, [stepId]: 0 }));
        setUploadErrors(prev => ({ ...prev, [stepId]: null }));
        setUploadSuccess(prev => ({ ...prev, [stepId]: false }));

        const oldVideoUrl = steps[stepIndex].videoUrl;

        try {
            if (oldVideoUrl) {
                await deleteFileByUrl(oldVideoUrl);
            }
            
            if (!file) {
                setSteps(prev => prev.map((step, i) => i === stepIndex ? { ...step, videoUrl: '' } : step));
                showNotification(t('removeSuccess'), 'success');
                return;
            }

            if (file.size > 50 * 1024 * 1024) {
                throw new Error(t('videoSizeError'));
            }
            
            const newUrl = await uploadFile(
                file, 
                `funnel-videos/${user?.id}/`,
                (progress) => {
                    setUploadProgress(prev => ({ ...prev, [stepId]: progress }));
                },
                'videos'
            );
            
            setSteps(prev => prev.map((step, i) => i === stepIndex ? { ...step, videoUrl: newUrl } : step));
            setUploadSuccess(prev => ({ ...prev, [stepId]: true }));

        } catch (error: any) {
            console.error("Failed to process video:", error);
            const errorMessage = typeof error === 'object' && error.message ? error.message : t('videoSaveError');
            setUploadErrors(prev => ({ ...prev, [stepId]: errorMessage }));
            showNotification(t('uploadFailed', { error: errorMessage }), 'error');
        } finally {
            setUploadingState(prev => ({ ...prev, [stepId]: false }));
        }
    };

    const handleQuestionChange = (stepIndex: number, qIndex: number, field: 'question', value: string) => {
        setSteps(prevSteps => prevSteps.map((step, i) => 
            i === stepIndex ? {
                ...step,
                questions: (step.questions || []).map((q, j) => 
                    j === qIndex ? { ...q, [field]: value } : q
                )
            } : step
        ));
    };
    
    const handleOptionChange = (stepIndex: number, qIndex: number, optIndex: number, value: string) => {
        setSteps(prevSteps => prevSteps.map((step, i) => 
            i === stepIndex ? {
                ...step,
                questions: (step.questions || []).map((q, j) => {
                    if (j === qIndex) {
                        const newOptions = [...(q.options || [])];
                        const oldOptionValue = newOptions[optIndex];
                        newOptions[optIndex] = value;
                        
                        let newCorrectAnswers = q.correctAnswers || [];
                        if (newCorrectAnswers.includes(oldOptionValue)) {
                            newCorrectAnswers = newCorrectAnswers.map(ans => 
                                ans === oldOptionValue ? value : ans
                            ).filter(ans => ans.trim() !== '');
                        }
                        
                        return { ...q, options: newOptions, correctAnswers: newCorrectAnswers };
                    }
                    return q;
                })
            } : step
        ));
    };

    const handleCorrectAnswerChange = (stepIndex: number, qIndex: number, option: string) => {
        setSteps(prevSteps => prevSteps.map((step, i) => 
            i === stepIndex ? {
                ...step,
                questions: (step.questions || []).map((q, j) => 
                    j === qIndex ? { ...q, correctAnswers: [option] } : q
                )
            } : step
        ));
    };

    const addQuestion = (stepIndex: number) => {
        setSteps(prevSteps => prevSteps.map((step, i) => 
            i === stepIndex ? {
                ...step,
                questions: [...(step.questions || []), { id: `q_${Date.now()}`, question: '', options: ['', ''], correctAnswers: [] }]
            } : step
        ));
    };
    
    const removeQuestion = (stepIndex: number, qIndex: number) => {
        setSteps(prevSteps => prevSteps.map((step, i) => 
            i === stepIndex ? {
                ...step,
                questions: (step.questions || []).filter((_, j) => j !== qIndex)
            } : step
        ));
    }

    const addOption = (stepIndex: number, qIndex: number) => {
        setSteps(prevSteps => prevSteps.map((step, i) => 
            i === stepIndex ? {
                ...step,
                questions: (step.questions || []).map((q, j) => 
                    j === qIndex ? { ...q, options: [...(q.options || []), ''] } : q
                )
            } : step
        ));
    };

    const removeOption = (stepIndex: number, qIndex: number, optIndex: number) => {
        setSteps(prevSteps => prevSteps.map((step, i) => 
            i === stepIndex ? {
                ...step,
                questions: (step.questions || []).map((q, j) => {
                    if (j === qIndex) {
                        const removedOption = q.options[optIndex];
                        const newOptions = q.options.filter((_, k) => k !== optIndex);
                        let newCorrectAnswers = q.correctAnswers || [];
                        if (newCorrectAnswers.includes(removedOption)) {
                            newCorrectAnswers = newCorrectAnswers.filter(ans => ans !== removedOption);
                        }
                        return { ...q, options: newOptions, correctAnswers: newCorrectAnswers };
                    }
                    return q;
                })
            } : step
        ));
    };

    const addStep = () => {
        setSteps(prev => [...prev, { id: `step_${Date.now()}`, videoUrl: '', questions: [] }]);
    };
    
    const removeStep = async (stepIndex: number) => {
        if (steps.length > 1) {
            const stepToRemove = steps[stepIndex];
            if (stepToRemove?.videoUrl) {
                try {
                    await deleteFileByUrl(stepToRemove.videoUrl);
                } catch (e) {
                    console.error("Failed to delete video file on step removal:", e);
                }
            }
            setSteps(prev => prev.filter((_, i) => i !== stepIndex));
        } else {
            showNotification(t('stepRequiredError'), 'error');
        }
    };
    
    const addCtaButton = () => {
        setCtaButtons(prev => [...prev, { label: '', url: '' }]);
    };
    
    const removeCtaButton = (index: number) => {
        setCtaButtons(prev => prev.filter((_, i) => i !== index));
    };

    const handleCtaChange = (index: number, field: 'label' | 'url', value: string) => {
        setCtaButtons(prev => prev.map((cta, i) => i === index ? { ...cta, [field]: value } : cta));
    };
    
    const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setIsSlugManuallyEdited(true);
        setSlug(generateSlug(e.target.value));
    };

    const handleTestWebhook = async () => {
        if (!webhookUrl) return;
        setIsTestingWebhook(true);
        try {
            const testPayload = {
                event: 'test_lead',
                lead: {
                    id: 'test_id',
                    name: 'Test User',
                    phone: '+1234567890',
                    country: 'Test Country',
                    createdAt: new Date().toISOString()
                },
                funnel: {
                    id: existingFunnel?.id || 'new_funnel',
                    name: name,
                    slug: slug
                }
            };
            
            await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(testPayload),
                mode: 'no-cors'
            });
            showNotification(t('webhookTestSuccess'), 'success');
        } catch (e: any) {
            showNotification(t('webhookTestFailed', { error: e.message }), 'error');
        } finally {
            setIsTestingWebhook(false);
        }
    };


    const handleSave = async () => {
        if (Object.values(uploadingState).some(s => s)) {
            showNotification(t('videoUploadInProgressError'), 'error');
            return;
        }

        if (!name || !slug || !user) {
            showNotification(t('errorFunnelNameSlug'), 'error');
            return;
        }

        // Validation loops...
        for (const [stepIndex, step] of steps.entries()) {
            if (!step) continue;
            for (const [qIndex, q] of (step.questions || []).entries()) {
                if (!q) continue;
                if (!q.question.trim()) {
                    showNotification(t('errorFillQuestionText', { qIndex: (qIndex + 1).toString(), stepIndex: (stepIndex + 1).toString() }), 'error');
                    return;
                }
                if (q.options.some(opt => !opt.trim())) {
                    showNotification(t('errorFillOptions', { qIndex: (qIndex + 1).toString(), stepIndex: (stepIndex + 1).toString() }), 'error');
                    return;
                }
                if (q.options.length > 0 && (!q.correctAnswers || q.correctAnswers.length === 0)) {
                    showNotification(t('errorSelectCorrectAnswer', { qIndex: (qIndex + 1).toString(), stepIndex: (stepIndex + 1).toString() }), 'error');
                    return;
                }
            }
        }

        for (const [ctaIndex, cta] of ctaButtons.entries()) {
            if (!cta.label.trim() || !cta.url.trim()) {
                showNotification(t('errorFillCta', { ctaIndex: (ctaIndex + 1).toString() }), 'error');
                return;
            }
        }

        const isSlugInUse = funnels.some(f => 
            f.ownerId === user.id && 
            f.slug === slug && 
            f.id !== existingFunnel?.id
        );

        if (isSlugInUse) {
            showNotification(t('errorSlugExists'), 'error');
            return;
        }
        
        showConfirmation(t('confirmSave'), async () => {
            setIsSaving(true);
            try {
                // Use 'any' to bypass TypeScript's strict ID requirement temporarily for the API call
                // Supabase will generate the UUID if we don't send 'id' for new records
                const funnelData: any = {
                    name,
                    slug,
                    ownerId: user.id,
                    steps,
                    ctaButtons,
                    chatbotInstructions: chatbotInstructions || '',
                    botProvider,
                    botApiKey,
                    showIntroPage,
                    webhookUrl,
                    webhookEnabled,
                    createdAt: existingFunnel ? existingFunnel.createdAt : new Date().toISOString(),
                    visits: existingFunnel?.visits || 0,
                    conversionRate: existingFunnel?.conversionRate || 0
                };

                if (existingFunnel && existingFunnel.id) {
                    funnelData.id = existingFunnel.id;
                }

                await saveDoc('funnels', funnelData);
                
                showNotification(t('saveSuccess'), 'success');
                onSave(); // Only call on success
            } catch (e: any) {
                 showNotification(t('saveFailed', { error: e.message || String(e) }), 'error');
            } finally {
                setIsSaving(false);
            }
        });
    };
    
    const inputClasses = "w-full p-2 border border-gray-300 rounded bg-gray-50 text-black mt-1 transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none";
    const labelClasses = "block text-sm font-medium text-black";
    const isAnyVideoUploading = Object.values(uploadingState).some(s => s);

    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-black">{existingFunnel ? t('editFunnel') : t('createFunnel')}</h2>
            
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                <h3 className="text-xl font-semibold mb-4 text-black">{t('funnelInfo')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className={labelClasses}>{t('funnelNameLabel')}</label>
                        <input type="text" value={name || ''} onChange={e => setName(e.target.value)} className={inputClasses} />
                    </div>
                     <div>
                        <label className={labelClasses}>{t('funnelSlug')}</label>
                        <div dir="ltr" className="flex items-center mt-1">
                            <span className="inline-flex items-center px-3 py-2 rounded-l-md border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm h-[42px]">
                                .../#/p/{user?.username}/
                            </span>
                            <input 
                                type="text" 
                                value={slug || ''} 
                                onChange={handleSlugChange} 
                                className="flex-1 min-w-0 block w-full px-3 py-2 rounded-none rounded-r-md focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm border-gray-300 bg-gray-50 text-black h-[42px]" />
                        </div>
                        <p className="text-xs text-gray-500 mt-1">{t('funnelSlugHint')}</p>
                    </div>
                </div>
            </div>

             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                    <h3 className="text-xl font-semibold mb-4 text-black">{t('funnelIntroPageSettings')}</h3>
                    <label className="flex items-center space-x-3 rtl:space-x-reverse cursor-pointer">
                        <input
                            type="checkbox"
                            checked={showIntroPage || false}
                            onChange={e => setShowIntroPage(e.target.checked)}
                            className="w-5 h-5 text-gray-800 bg-gray-100 rounded border-gray-300 focus:ring-gray-800"
                        />
                        <div className="text-black">
                            <span className="font-semibold">{t('showPersonalPage')}</span>
                            <p className="text-sm text-gray-600">{t('showPersonalPageHint')}</p>
                        </div>
                    </label>
                </div>

                <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                    <h3 className="text-xl font-semibold mb-4 text-black flex items-center gap-2">
                        <BoltIcon className="h-5 w-5 text-amber-500"/>
                        {t('integrationsTitle')}
                    </h3>
                    <div className="space-y-4">
                        <label className="flex items-center space-x-3 rtl:space-x-reverse cursor-pointer mb-2">
                            <input
                                type="checkbox"
                                checked={webhookEnabled || false}
                                onChange={e => setWebhookEnabled(e.target.checked)}
                                className="w-5 h-5 text-indigo-600 bg-gray-100 rounded border-gray-300 focus:ring-indigo-600"
                            />
                            <span className="text-black font-medium">{t('enableWebhookLabel')}</span>
                        </label>
                        
                        {webhookEnabled && (
                            <div className="animate-fade-in-up">
                                <label className={labelClasses}>{t('webhookUrlLabel')}</label>
                                <div className="flex gap-2 mt-1">
                                    <input 
                                        type="text" 
                                        value={webhookUrl || ''} 
                                        onChange={e => setWebhookUrl(e.target.value)} 
                                        placeholder="https://hooks.zapier.com/..."
                                        className={`${inputClasses} mt-0`} 
                                    />
                                    <button 
                                        onClick={handleTestWebhook}
                                        disabled={isTestingWebhook || !webhookUrl}
                                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 whitespace-nowrap border border-gray-300 h-[42px]"
                                    >
                                        {isTestingWebhook ? t('loading') : t('testWebhookButton')}
                                    </button>
                                </div>
                                <p className="text-xs text-gray-500 mt-2">{t('webhookHint')}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Safely iterate over steps */}
            {steps && Array.isArray(steps) && steps.map((step, stepIndex) => {
                if (!step) return null;
                return (
                <div key={step.id} className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-xl font-semibold text-black">{t('stepTitle', {stepIndex: (stepIndex + 1).toString()})}</h3>
                        {steps.length > 1 && (
                             <button onClick={() => removeStep(stepIndex)} className="p-2 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors">
                                <TrashIcon />
                             </button>
                        )}
                    </div>
                    
                    <div className="mb-4">
                        <label className={labelClasses}>{t('stepNameLabel')}</label>
                        <input 
                            type="text" 
                            value={step.title || ''} 
                            onChange={e => handleStepChange(stepIndex, 'title', e.target.value)} 
                            placeholder={t('stepNamePlaceholder')}
                            className={inputClasses} 
                        />
                    </div>

                    <div className="mb-4">
                        <label className={labelClasses}>{t('uploadVideoLabel')}</label>
                        <div className="flex items-center gap-4 mt-1">
                            <input 
                                type="file" 
                                accept="video/*" 
                                onChange={e => handleVideoUpload(stepIndex, e.target.files ? e.target.files[0] : null)} 
                                className={`${inputClasses} mt-0 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 flex-grow disabled:opacity-50`}
                                disabled={uploadingState[step.id]}
                            />
                        </div>
                        {uploadingState[step.id] && (
                             <div className="flex items-center gap-2 text-sm text-indigo-600 mt-2">
                                <div className="w-full bg-gray-200 rounded-full h-2.5">
                                    <div className="bg-indigo-600 h-2.5 rounded-full" style={{ width: `${uploadProgress[step.id] || 0}%` }}></div>
                                </div>
                                <span className="font-semibold">{Math.round(uploadProgress[step.id] || 0)}%</span>
                            </div>
                        )}
                        {uploadErrors[step.id] && (
                            <p className="mt-2 text-sm text-red-600">{uploadErrors[step.id]}</p>
                        )}
                        {uploadSuccess[step.id] && !uploadingState[step.id] && !uploadErrors[step.id] && (
                            <div className="mt-2 flex items-center gap-2 text-sm text-green-700 bg-green-50 p-3 rounded-md border border-green-200">
                                <CheckCircleIcon className="h-5 w-5 flex-shrink-0" />
                                <span>{t('videoUploadSuccess')}</span>
                            </div>
                        )}
                        {step.videoUrl && <VideoPreview url={step.videoUrl} />}
                    </div>

                    <div>
                        <h4 className="text-lg font-semibold mb-4 border-t pt-4 text-black">{t('quizQuestionsTitle')}</h4>
                        {(step.questions || []).map((q, qIndex) => {
                           if (!q) return null;
                           return (
                           <div key={q.id} className="bg-gray-50 border border-gray-200 p-4 rounded-xl mb-4 space-y-4 shadow-sm">
                               <div className="flex justify-between items-center">
                                   <h5 className="font-semibold text-black">{t('questionLabel', { qIndex: (qIndex + 1).toString() })}</h5>
                                   <button onClick={() => removeQuestion(stepIndex, qIndex)} className="p-1.5 text-red-500 hover:bg-red-100 rounded-full transition-colors">
                                       <TrashIcon />
                                   </button>
                               </div>
                               
                               <input 
                                   type="text" 
                                   placeholder={t('questionPlaceholder')} 
                                   value={q.question || ''} 
                                   onChange={e => handleQuestionChange(stepIndex, qIndex, 'question', e.target.value)} 
                                   className={`${inputClasses} bg-white`}
                               />
                               
                               <div>
                                   <label className="text-sm font-medium text-black">{t('optionsLabel')}</label>
                                   <div className="mt-2 space-y-3">
                                       {(q.options || []).map((opt, optIndex) => (
                                           <div key={optIndex} className="flex items-center gap-2">
                                               <input 
                                                   type="radio"
                                                   name={`correct_answer_${q.id}`}
                                                   checked={(q.correctAnswers || []).includes(opt)}
                                                   onChange={() => handleCorrectAnswerChange(stepIndex, qIndex, opt)}
                                                   disabled={!opt.trim()}
                                                   title={!opt.trim() ? t('optionDisabledTooltip') : t('optionCorrectTooltip')}
                                                   className="h-5 w-5 flex-shrink-0 text-indigo-600 border-gray-300 focus:ring-indigo-500 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                                               />
                                               <input 
                                                   type="text" 
                                                   placeholder={t('optionPlaceholder', { optIndex: (optIndex + 1).toString() })}
                                                   value={opt || ''} 
                                                   onChange={e => handleOptionChange(stepIndex, qIndex, optIndex, e.target.value)} 
                                                   className={`${inputClasses} mt-0 bg-white`}
                                               />
                                               {(q.options || []).length > 2 && (
                                                   <button onClick={() => removeOption(stepIndex, qIndex, optIndex)} className="p-2 text-gray-500 hover:bg-gray-200 rounded-full transition-colors flex-shrink-0">
                                                       <TrashIcon className="h-4 w-4" />
                                                   </button>
                                               )}
                                           </div>
                                       ))}
                                   </div>
                                   <button onClick={() => addOption(stepIndex, qIndex)} className="flex items-center text-sm text-gray-800 font-semibold hover:text-black mt-4 px-2 py-1 hover:bg-gray-200 rounded transition">
                                       <PlusIcon className="h-4 w-4 ltr:mr-1 rtl:ml-1" /> {t('addOption')}
                                   </button>
                               </div>
                           </div>
                           )
                        })}
                        <button onClick={() => addQuestion(stepIndex)} className="w-full flex items-center justify-center gap-2 p-2 mt-4 text-gray-800 bg-gray-100 border-2 border-dashed border-gray-300 rounded-lg hover:bg-gray-200 transition-colors font-semibold">
                           <PlusIcon className="h-5 w-5 ltr:mr-0 rtl:ml-0" />
                           <span>{t('addQuestion')}</span>
                       </button>
                    </div>
                </div>
                )
            })}
            
            <div className="flex justify-center my-4">
                <button onClick={addStep} className="flex items-center text-gray-800 hover:text-black bg-white border border-gray-300 shadow-sm px-6 py-3 rounded-lg font-semibold transition-colors hover:bg-gray-50">
                    <PlusIcon/> {t('addStep')}
                </button>
            </div>

            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                 <h3 className="text-xl font-semibold mb-4 text-black">{t('ctaButtonsTitle')}</h3>
                 {(ctaButtons || []).map((cta, index) => (
                    <div key={index} className="flex flex-col sm:flex-row items-end gap-2 mb-2">
                        <div className="w-full sm:w-auto flex-1"><label className="text-sm text-black">{t('ctaButtonTextLabel')}</label><input type="text" value={cta.label || ''} onChange={e => handleCtaChange(index, 'label', e.target.value)} className={inputClasses}/></div>
                        <div className="w-full sm:w-auto flex-1"><label className="text-sm text-black">{t('ctaButtonUrlLabel')}</label><input type="text" value={cta.url || ''} onChange={e => handleCtaChange(index, 'url', e.target.value)} className={inputClasses}/></div>
                        <button onClick={() => removeCtaButton(index)} className="w-full sm:w-auto p-2.5 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 mb-[2px]"><TrashIcon/></button>
                    </div>
                 ))}
                 <button onClick={addCtaButton} className="flex items-center text-gray-800 font-semibold hover:text-black mt-4 px-2 py-1 hover:bg-gray-100 rounded transition"><PlusIcon/> {t('addCtaButton')}</button>
            </div>
            
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                <h3 className="text-xl font-semibold mb-4 text-black">{t('chatbotSettingsTitle')}</h3>
                <label className={labelClasses}>{t('chatbotInstructionsLabel')}</label>
                <textarea 
                    value={chatbotInstructions || ''} 
                    onChange={e => setChatbotInstructions(e.target.value)} 
                    rows={4}
                    placeholder={t('chatbotPlaceholder')}
                    className={inputClasses}
                />
                <p className="text-xs text-gray-500 mt-2 mb-4">{t('instructionsFallbackHint')}</p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t">
                    <div>
                        <label className={labelClasses}>{t('apiProvider')}</label>
                        <select value={botProvider || 'google'} onChange={(e) => setBotProvider(e.target.value as any)} className={inputClasses}>
                            <option value="google">Google Gemini</option>
                            <option value="openai">OpenAI</option>
                            <option value="deepsearch">DeepSearch</option>
                        </select>
                    </div>
                    <div>
                        <label className={labelClasses}>{t('apiKeyPlaceholder')}</label>
                        <input 
                            type="password" 
                            value={botApiKey || ''} 
                            onChange={e => setBotApiKey(e.target.value)} 
                            placeholder="Your specific API Key" 
                            className={inputClasses}
                        />
                        <p className="text-xs text-gray-500 mt-1">Keep empty to use account default.</p>
                    </div>
                </div>
            </div>

            <div className="flex justify-end">
                <button 
                    onClick={handleSave} 
                    disabled={isSaving || isAnyVideoUploading}
                    className="px-8 py-3 bg-gray-800 text-white font-bold rounded-lg hover:bg-gray-900 disabled:bg-gray-400 disabled:cursor-wait shadow-lg transform hover:-translate-y-0.5 transition-all"
                >
                    {isSaving ? t('saving') : existingFunnel ? t('save') : t('createFunnel')}
                </button>
            </div>
        </div>
    );
};
