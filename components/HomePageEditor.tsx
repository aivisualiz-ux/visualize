
import React, { useState, useEffect } from 'react';
import { useAuth, useDb, uploadFile, deleteFileByUrl } from './Auth';
import { HomePageSettings, Feature, HowItWorksStep, Testimonial, PricingPlan, FAQItem, Language, LocalizedString, LocalizedStringArray, TrustedByLogo } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { useNotification } from '../contexts/NotificationContext';
import { iconList, PlusIcon, TrashIcon, CloseIcon, EditIcon } from './Icons';

const LanguageTabs: React.FC<{ activeLang: Language, setActiveLang: (lang: Language) => void }> = ({ activeLang, setActiveLang }) => (
    <div className="flex items-center gap-2 border-b mb-4 overflow-x-auto">
        {(['ar', 'en', 'ku', 'tr'] as Language[]).map(lang => (
            <button
                key={lang}
                onClick={() => setActiveLang(lang)}
                className={`px-4 py-2 text-sm font-medium border-b-2 whitespace-nowrap ${activeLang === lang ? 'border-gray-800 text-gray-800' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
                {lang.toUpperCase()}
            </button>
        ))}
    </div>
);

const LocalizedInput: React.FC<{
    label: string;
    value: LocalizedString;
    onChange: (newValue: LocalizedString) => void;
    activeLang: Language;
    isTextarea?: boolean;
    rows?: number;
    hint?: string;
}> = ({ label, value, onChange, activeLang, isTextarea = false, rows, hint }) => {
    const Component = isTextarea ? 'textarea' : 'input';
    const inputClasses = "w-full p-2 border border-gray-300 rounded bg-white text-black";
    const safeValue = value || { ar: '', en: '', ku: '', tr: '' };
    return (
        <div>
            <label className="block text-sm font-medium text-black mb-1">{label}</label>
            <Component
                value={safeValue[activeLang] || ''}
                onChange={e => onChange({ ...safeValue, [activeLang]: e.target.value })}
                className={inputClasses}
                rows={isTextarea ? (rows || 3) : undefined}
            />
             {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
        </div>
    );
};

const LocalizedTextarea: React.FC<{
    label: string;
    value: LocalizedStringArray;
    onChange: (newValue: LocalizedStringArray) => void;
    activeLang: Language;
    hint?: string;
}> = ({ label, value, onChange, activeLang, hint }) => {
    const inputClasses = "w-full p-2 border border-gray-300 rounded bg-white text-black";
    const safeValue = value || { ar: [], en: [], ku: [], tr: [] };
    return (
        <div>
            <label className="block text-sm font-medium text-black mb-1">{label}</label>
            <textarea
                value={(safeValue[activeLang] || []).join('\n')}
                onChange={e => onChange({ ...safeValue, [activeLang]: e.target.value.split('\n') })}
                className={inputClasses}
                rows={4}
            />
            {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
        </div>
    )
}

const ImageUploader: React.FC<{
    label: string,
    imageUrl: string,
    onUpload: (file: File) => Promise<void>,
    onRemove: () => Promise<void>,
    uploading: boolean,
    progress: number
}> = ({ label, imageUrl, onUpload, onRemove, uploading, progress }) => {
    const { t } = useLanguage();
    const previewUrl = imageUrl;

    return (
        <div>
            <label className="block text-sm font-medium text-black mb-1">{label}</label>
            <input type="file" accept="image/*" onChange={e => e.target.files && onUpload(e.target.files[0])} disabled={uploading} className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-gray-200 file:text-black hover:file:bg-gray-300" />
            {uploading && <div className="w-full bg-gray-200 rounded-full h-1.5 mt-2"><div className="bg-gray-800 h-1.5 rounded-full" style={{ width: `${progress}%` }}></div></div>}
            {previewUrl && !uploading && (
                <div className="mt-2 relative inline-block">
                    <img src={previewUrl} alt="Preview" className="h-20 w-auto border rounded-md p-1 bg-white" />
                    <button onClick={onRemove} className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full"><TrashIcon className="h-3 w-3" /></button>
                </div>
            )}
        </div>
    );
}


const HomePageEditor: React.FC = () => {
    const { homePageSettings, saveDoc, loading } = useDb();
    const { t } = useLanguage();
    const { showNotification } = useNotification();
    const { user } = useAuth();
    const [settings, setSettings] = useState<HomePageSettings>(homePageSettings);
    const [isSaving, setIsSaving] = useState(false);
    const [activeLang, setActiveLang] = useState<Language>('ar');
    const [uploadingState, setUploadingState] = useState<Record<string, { inProgress: boolean, progress: number }>>({});

    useEffect(() => {
        if (homePageSettings) {
            setSettings(homePageSettings);
        }
    }, [homePageSettings]);

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const savedData = await saveDoc('homePageSettings', settings);
            if (savedData) {
                setSettings(savedData);
            }
            showNotification(t('saveSuccess'), 'success');
        } catch (e: any) {
            showNotification(t('saveFailed', { error: e.message }), 'error');
        } finally {
            setIsSaving(false);
        }
    };
    
    const handleDashboardImage = async (file: File) => {
        const id = 'dashboardPreviewImageId';
        setUploadingState(prev => ({ ...prev, [id]: { inProgress: true, progress: 0 } }));
        try {
            if (settings.dashboardPreviewImageId) await deleteFileByUrl(settings.dashboardPreviewImageId);
            const newUrl = await uploadFile(file, `homepage/${user?.id}/`, (p) => setUploadingState(prev => ({...prev, [id]: { inProgress: true, progress: p}})), 'images');
            setSettings(prev => ({ ...prev, dashboardPreviewImageId: newUrl }));
            showNotification(t('imageUploadSuccess'), 'success');
        } catch (e: any) {
            showNotification(t('uploadFailed', { error: e.message }), 'error');
        } finally {
             setUploadingState(prev => ({...prev, [id]: { inProgress: false, progress: 0}}));
        }
    }

    const handleRemoveDashboardImage = async () => {
         if (settings.dashboardPreviewImageId) {
            try {
                await deleteFileByUrl(settings.dashboardPreviewImageId);
                setSettings(prev => ({ ...prev, dashboardPreviewImageId: '' }));
                showNotification(t('imageRemoveSuccess'), 'success');
            } catch (e: any) {
                showNotification(t('removeFailed', { error: e.message }), 'error');
            }
        }
    }

    const handleLogoUpload = async (index: number, file: File) => {
        const id = `logo_${index}`;
        setUploadingState(prev => ({ ...prev, [id]: { inProgress: true, progress: 0 } }));
        try {
            const currentUrl = settings.trustedByLogos[index].logoUrl;
            if (currentUrl) await deleteFileByUrl(currentUrl);
            const newUrl = await uploadFile(file, `homepage/logos/${user?.id}/`, (p) => setUploadingState(prev => ({...prev, [id]: { inProgress: true, progress: p}})), 'images');
            
            const newLogos = [...settings.trustedByLogos];
            newLogos[index] = { ...newLogos[index], logoUrl: newUrl };
            setSettings(prev => ({ ...prev, trustedByLogos: newLogos }));
            
            showNotification(t('imageUploadSuccess'), 'success');
        } catch (e: any) {
             showNotification(t('uploadFailed', { error: e.message }), 'error');
        } finally {
             setUploadingState(prev => ({...prev, [id]: { inProgress: false, progress: 0}}));
        }
    }

    const handleTestimonialUpload = async (index: number, file: File) => {
        const id = `testimonial_${index}`;
        setUploadingState(prev => ({ ...prev, [id]: { inProgress: true, progress: 0 } }));
        try {
            const currentUrl = settings.testimonials[index].avatarUrl;
            if (currentUrl) await deleteFileByUrl(currentUrl);
            const newUrl = await uploadFile(file, `homepage/testimonials/${user?.id}/`, (p) => setUploadingState(prev => ({...prev, [id]: { inProgress: true, progress: p}})), 'images');
            
            const newTestimonials = [...settings.testimonials];
            newTestimonials[index] = { ...newTestimonials[index], avatarUrl: newUrl };
            setSettings(prev => ({ ...prev, testimonials: newTestimonials }));
            
            showNotification(t('imageUploadSuccess'), 'success');
        } catch (e: any) {
             showNotification(t('uploadFailed', { error: e.message }), 'error');
        } finally {
             setUploadingState(prev => ({...prev, [id]: { inProgress: false, progress: 0}}));
        }
    }
    
    // --- Helper Functions for Arrays ---
    
    const addLogo = () => {
        const newLogo: TrustedByLogo = { id: `logo_${Date.now()}`, name: '', logoUrl: '' };
        setSettings(prev => ({ ...prev, trustedByLogos: [...prev.trustedByLogos, newLogo] }));
    };
    const removeLogo = (index: number) => {
        setSettings(prev => ({ ...prev, trustedByLogos: prev.trustedByLogos.filter((_, i) => i !== index) }));
    };
    
    const addFeature = () => {
        const newFeature: Feature = { id: `feat_${Date.now()}`, icon: 'StarIcon', title: { ar: '', en: '', ku: '', tr: '' }, description: { ar: '', en: '', ku: '', tr: '' } };
        setSettings(prev => ({ ...prev, features: [...prev.features, newFeature] }));
    };
    const removeFeature = (index: number) => {
        setSettings(prev => ({ ...prev, features: prev.features.filter((_, i) => i !== index) }));
    };

    const addStep = () => {
        const newStep: HowItWorksStep = { id: `step_${Date.now()}`, icon: 'CheckCircleIcon', title: { ar: '', en: '', ku: '', tr: '' }, description: { ar: '', en: '', ku: '', tr: '' } };
        setSettings(prev => ({ ...prev, howItWorksSteps: [...prev.howItWorksSteps, newStep] }));
    };
    const removeStep = (index: number) => {
        setSettings(prev => ({ ...prev, howItWorksSteps: prev.howItWorksSteps.filter((_, i) => i !== index) }));
    };
    
    const addTestimonial = () => {
        const newTestimonial: Testimonial = { id: `test_${Date.now()}`, avatarUrl: '', name: { ar: '', en: '', ku: '', tr: '' }, role: { ar: '', en: '', ku: '', tr: '' }, quote: { ar: '', en: '', ku: '', tr: '' } };
        setSettings(prev => ({ ...prev, testimonials: [...prev.testimonials, newTestimonial] }));
    };
    const removeTestimonial = (index: number) => {
         setSettings(prev => ({ ...prev, testimonials: prev.testimonials.filter((_, i) => i !== index) }));
    };
    
    const addPlan = () => {
        const newPlan: PricingPlan = { id: `plan_${Date.now()}`, name: { ar: '', en: '', ku: '', tr: '' }, price: { ar: '', en: '', ku: '', tr: '' }, frequency: { ar: '', en: '', ku: '', tr: '' }, features: { ar: [], en: [], ku: [], tr: [] }, isRecommended: false };
        setSettings(prev => ({ ...prev, pricingPlans: [...prev.pricingPlans, newPlan] }));
    };
    const removePlan = (index: number) => {
        setSettings(prev => ({ ...prev, pricingPlans: prev.pricingPlans.filter((_, i) => i !== index) }));
    };
    
    const addFaq = () => {
         const newFaq: FAQItem = { id: `faq_${Date.now()}`, question: { ar: '', en: '', ku: '', tr: '' }, answer: { ar: '', en: '', ku: '', tr: '' } };
        setSettings(prev => ({ ...prev, faqItems: [...prev.faqItems, newFaq] }));
    };
    const removeFaq = (index: number) => {
        setSettings(prev => ({ ...prev, faqItems: prev.faqItems.filter((_, i) => i !== index) }));
    };

    if (loading || !settings) return <div className="text-center p-10">{t('loading')}</div>;
    
    const inputClasses = "w-full p-2 border border-gray-300 rounded bg-white text-black";

    return (
        <div className="flex flex-col lg:flex-row h-screen bg-gray-100">
            {/* Left Panel: Editor */}
            <div className="w-full lg:w-1/2 bg-white border-r overflow-y-auto p-4 lg:p-8 shadow-xl z-10">
                 <div className="flex justify-between items-center mb-6 sticky top-0 bg-white py-2 z-20">
                    <h2 className="text-2xl font-bold text-black">{t('editHomePageTitle')}</h2>
                    <button onClick={handleSave} disabled={isSaving} className="px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-900 disabled:bg-gray-400">
                        {isSaving ? t('saving') : t('save')}
                    </button>
                </div>
                
                <LanguageTabs activeLang={activeLang} setActiveLang={setActiveLang} />

                <div className="space-y-4 pb-10">
                    {/* Hero Section */}
                    <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">{t('heroSection')}</summary>
                        <div className="mt-4 space-y-4">
                             <LocalizedInput label={t('heroTitleLabel')} value={settings.heroTitle} onChange={v => setSettings({...settings, heroTitle: v})} activeLang={activeLang} />
                             <LocalizedInput label={t('heroSubtitleLabel')} value={settings.heroSubtitle} onChange={v => setSettings({...settings, heroSubtitle: v})} activeLang={activeLang} isTextarea />
                             <LocalizedInput label={t('heroButtonText')} value={settings.heroButtonText} onChange={v => setSettings({...settings, heroButtonText: v})} activeLang={activeLang} />
                             <div>
                                <label className="block text-sm font-medium text-black mb-1">{t('heroButtonUrlLabel')}</label>
                                <input 
                                    type="text" 
                                    value={settings.heroButtonUrl || ''} 
                                    onChange={e => setSettings({...settings, heroButtonUrl: e.target.value})} 
                                    className={inputClasses}
                                    placeholder="#pricing"
                                />
                             </div>
                        </div>
                    </details>

                    {/* Trusted By */}
                    <details className="bg-gray-50 p-4 rounded-lg border">
                         <summary className="font-bold text-lg cursor-pointer text-black">{t('trustedBySection')}</summary>
                         <div className="mt-4 space-y-4">
                            <LocalizedInput label={t('trustedByTitleLabel')} value={settings.trustedByTitle} onChange={v => setSettings({...settings, trustedByTitle: v})} activeLang={activeLang} />
                            <h4 className="font-semibold text-black">{t('manageLogos')}</h4>
                            {settings.trustedByLogos.map((logo, index) => (
                                <div key={logo.id} className="p-3 bg-white border rounded-md flex items-center gap-3">
                                    <div className="flex-grow">
                                        <label className="text-xs text-gray-500">{t('logoName')}</label>
                                        <input type="text" value={logo.name} onChange={e => {
                                            const newLogos = [...settings.trustedByLogos];
                                            newLogos[index].name = e.target.value;
                                            setSettings({...settings, trustedByLogos: newLogos});
                                        }} className="w-full border rounded p-1 text-black" />
                                        <div className="mt-2">
                                            <ImageUploader 
                                                label={t('logoImage')} 
                                                imageUrl={logo.logoUrl} 
                                                onUpload={f => handleLogoUpload(index, f)} 
                                                onRemove={async () => { 
                                                    if(logo.logoUrl) await deleteFileByUrl(logo.logoUrl);
                                                    const newLogos = [...settings.trustedByLogos];
                                                    newLogos[index].logoUrl = '';
                                                    setSettings({...settings, trustedByLogos: newLogos});
                                                }}
                                                uploading={uploadingState[`logo_${index}`]?.inProgress}
                                                progress={uploadingState[`logo_${index}`]?.progress}
                                            />
                                        </div>
                                    </div>
                                    <button onClick={() => removeLogo(index)} className="text-red-500 p-2"><TrashIcon /></button>
                                </div>
                            ))}
                            <button onClick={addLogo} className="flex items-center gap-2 text-indigo-600 font-semibold"><PlusIcon className="h-4 w-4" /> {t('addLogo')}</button>
                         </div>
                    </details>

                     {/* About Section */}
                    <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">{t('navAbout')}</summary>
                        <div className="mt-4 space-y-4">
                             <LocalizedInput label={t('aboutTitleLabel')} value={settings.aboutTitle} onChange={v => setSettings({...settings, aboutTitle: v})} activeLang={activeLang} />
                             <LocalizedInput label={t('aboutDescriptionLabel')} value={settings.aboutDescription} onChange={v => setSettings({...settings, aboutDescription: v})} activeLang={activeLang} isTextarea rows={5} />
                        </div>
                    </details>

                     {/* Features Section */}
                    <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">{t('featuresSection')}</summary>
                        <div className="mt-4 space-y-4">
                             <LocalizedInput label={t('homeFeaturesTitle')} value={settings.featuresTitle} onChange={v => setSettings({...settings, featuresTitle: v})} activeLang={activeLang} />
                             {settings.features.map((feature, index) => (
                                <div key={feature.id} className="p-3 bg-white border rounded-md space-y-3">
                                    <div className="flex justify-between">
                                        <span className="font-semibold text-black">{t('feature')} {index + 1}</span>
                                        <button onClick={() => removeFeature(index)} className="text-red-500"><TrashIcon /></button>
                                    </div>
                                    <select value={feature.icon} onChange={e => {
                                        const newFeatures = [...settings.features];
                                        newFeatures[index].icon = e.target.value;
                                        setSettings({...settings, features: newFeatures});
                                    }} className="w-full p-2 border rounded bg-white text-black">
                                        {iconList.map(i => <option key={i} value={i}>{i}</option>)}
                                    </select>
                                    <LocalizedInput label={t('featureTitle')} value={feature.title} onChange={v => {
                                        const newFeatures = [...settings.features];
                                        newFeatures[index].title = v;
                                        setSettings({...settings, features: newFeatures});
                                    }} activeLang={activeLang} />
                                    <LocalizedInput label={t('featureDescription')} value={feature.description} onChange={v => {
                                        const newFeatures = [...settings.features];
                                        newFeatures[index].description = v;
                                        setSettings({...settings, features: newFeatures});
                                    }} activeLang={activeLang} isTextarea />
                                </div>
                             ))}
                             <button onClick={addFeature} className="flex items-center gap-2 text-indigo-600 font-semibold"><PlusIcon className="h-4 w-4" /> {t('addFeature')}</button>
                        </div>
                    </details>

                    {/* How It Works */}
                    <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">{t('howItWorksSection')}</summary>
                         <div className="mt-4 space-y-4">
                             <LocalizedInput label={t('howItWorksTitleLabel')} value={settings.howItWorksTitle} onChange={v => setSettings({...settings, howItWorksTitle: v})} activeLang={activeLang} />
                             <LocalizedInput label={t('howItWorksSubtitleLabel')} value={settings.howItWorksSubtitle} onChange={v => setSettings({...settings, howItWorksSubtitle: v})} activeLang={activeLang} isTextarea />
                             
                             {settings.howItWorksSteps.map((step, index) => (
                                <div key={step.id} className="p-3 bg-white border rounded-md space-y-3">
                                    <div className="flex justify-between">
                                        <span className="font-semibold text-black">{t('step')} {index + 1}</span>
                                        <button onClick={() => removeStep(index)} className="text-red-500"><TrashIcon /></button>
                                    </div>
                                     <select value={step.icon} onChange={e => {
                                        const newSteps = [...settings.howItWorksSteps];
                                        newSteps[index].icon = e.target.value;
                                        setSettings({...settings, howItWorksSteps: newSteps});
                                    }} className="w-full p-2 border rounded bg-white text-black">
                                        {iconList.map(i => <option key={i} value={i}>{i}</option>)}
                                    </select>
                                    <LocalizedInput label={t('howItWorksStepTitle')} value={step.title} onChange={v => {
                                        const newSteps = [...settings.howItWorksSteps];
                                        newSteps[index].title = v;
                                        setSettings({...settings, howItWorksSteps: newSteps});
                                    }} activeLang={activeLang} />
                                    <LocalizedInput label={t('howItWorksStepDescription')} value={step.description} onChange={v => {
                                        const newSteps = [...settings.howItWorksSteps];
                                        newSteps[index].description = v;
                                        setSettings({...settings, howItWorksSteps: newSteps});
                                    }} activeLang={activeLang} isTextarea />
                                </div>
                             ))}
                             <button onClick={addStep} className="flex items-center gap-2 text-indigo-600 font-semibold"><PlusIcon className="h-4 w-4" /> {t('addHowItWorksStepButton')}</button>
                         </div>
                    </details>

                     {/* Dashboard Preview */}
                     <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">Dashboard Preview Section</summary>
                        <div className="mt-4 space-y-4">
                            <LocalizedInput label={t('pricingTitleLabel')} value={settings.dashboardPreviewTitle} onChange={v => setSettings({...settings, dashboardPreviewTitle: v})} activeLang={activeLang} />
                            <LocalizedInput label={t('pricingSubtitleLabel')} value={settings.dashboardPreviewSubtitle} onChange={v => setSettings({...settings, dashboardPreviewSubtitle: v})} activeLang={activeLang} isTextarea />
                            <ImageUploader 
                                label="Dashboard Image" 
                                imageUrl={settings.dashboardPreviewImageId} 
                                onUpload={handleDashboardImage} 
                                onRemove={handleRemoveDashboardImage}
                                uploading={uploadingState['dashboardPreviewImageId']?.inProgress}
                                progress={uploadingState['dashboardPreviewImageId']?.progress}
                            />
                        </div>
                     </details>

                    {/* Testimonials */}
                    <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">{t('testimonialsSection')}</summary>
                         <div className="mt-4 space-y-4">
                             <LocalizedInput label={t('testimonialsTitleLabel')} value={settings.testimonialsTitle} onChange={v => setSettings({...settings, testimonialsTitle: v})} activeLang={activeLang} />
                             {settings.testimonials.map((item, index) => (
                                 <div key={item.id} className="p-3 bg-white border rounded-md space-y-3">
                                     <div className="flex justify-between">
                                        <span className="font-semibold text-black">{t('testimonial')} {index + 1}</span>
                                        <button onClick={() => removeTestimonial(index)} className="text-red-500"><TrashIcon /></button>
                                    </div>
                                    <ImageUploader 
                                        label={t('testimonialAvatar')} 
                                        imageUrl={item.avatarUrl} 
                                        onUpload={f => handleTestimonialUpload(index, f)}
                                        onRemove={async () => {
                                            if(item.avatarUrl) await deleteFileByUrl(item.avatarUrl);
                                            const newT = [...settings.testimonials];
                                            newT[index].avatarUrl = '';
                                            setSettings({...settings, testimonials: newT});
                                        }}
                                        uploading={uploadingState[`testimonial_${index}`]?.inProgress}
                                        progress={uploadingState[`testimonial_${index}`]?.progress}
                                    />
                                    <LocalizedInput label={t('testimonialPersonName')} value={item.name} onChange={v => {
                                        const newT = [...settings.testimonials];
                                        newT[index].name = v;
                                        setSettings({...settings, testimonials: newT});
                                    }} activeLang={activeLang} />
                                    <LocalizedInput label={t('testimonialPersonRole')} value={item.role} onChange={v => {
                                        const newT = [...settings.testimonials];
                                        newT[index].role = v;
                                        setSettings({...settings, testimonials: newT});
                                    }} activeLang={activeLang} />
                                    <LocalizedInput label={t('testimonialContent')} value={item.quote} onChange={v => {
                                        const newT = [...settings.testimonials];
                                        newT[index].quote = v;
                                        setSettings({...settings, testimonials: newT});
                                    }} activeLang={activeLang} isTextarea />
                                 </div>
                             ))}
                             <button onClick={addTestimonial} className="flex items-center gap-2 text-indigo-600 font-semibold"><PlusIcon className="h-4 w-4" /> {t('addTestimonialButton')}</button>
                         </div>
                    </details>

                    {/* Pricing */}
                     <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">{t('pricingSection')}</summary>
                        <div className="mt-4 space-y-4">
                            <LocalizedInput label={t('pricingTitleLabel')} value={settings.pricingTitle} onChange={v => setSettings({...settings,pricingTitle: v})} activeLang={activeLang} />
                            <LocalizedInput label={t('pricingSubtitleLabel')} value={settings.pricingSubtitle} onChange={v => setSettings({...settings, pricingSubtitle: v})} activeLang={activeLang} isTextarea />
                            
                            {settings.pricingPlans.map((plan, index) => (
                                <div key={plan.id} className="p-3 bg-white border rounded-md space-y-3">
                                     <div className="flex justify-between">
                                        <span className="font-semibold text-black">{t('plan')} {index + 1}</span>
                                        <button onClick={() => removePlan(index)} className="text-red-500"><TrashIcon /></button>
                                    </div>
                                    <label className="flex items-center gap-2 text-black">
                                        <input type="checkbox" checked={plan.isRecommended} onChange={e => {
                                            const newP = [...settings.pricingPlans];
                                            newP[index].isRecommended = e.target.checked;
                                            setSettings({...settings, pricingPlans: newP});
                                        }} className="h-4 w-4" />
                                        {t('planRecommended')}
                                    </label>
                                    <LocalizedInput label={t('planName')} value={plan.name} onChange={v => {
                                        const newP = [...settings.pricingPlans];
                                        newP[index].name = v;
                                        setSettings({...settings, pricingPlans: newP});
                                    }} activeLang={activeLang} />
                                     <LocalizedInput label={t('planPrice')} value={plan.price} onChange={v => {
                                        const newP = [...settings.pricingPlans];
                                        newP[index].price = v;
                                        setSettings({...settings, pricingPlans: newP});
                                    }} activeLang={activeLang} />
                                    <LocalizedInput label={t('planFrequency')} value={plan.frequency} onChange={v => {
                                        const newP = [...settings.pricingPlans];
                                        newP[index].frequency = v;
                                        setSettings({...settings, pricingPlans: newP});
                                    }} activeLang={activeLang} />
                                    <LocalizedTextarea label={t('planFeatures')} value={plan.features} onChange={v => {
                                        const newP = [...settings.pricingPlans];
                                        newP[index].features = v;
                                        setSettings({...settings, pricingPlans: newP});
                                    }} activeLang={activeLang} hint={t('planFeaturesHint')} />
                                </div>
                            ))}
                            <button onClick={addPlan} className="flex items-center gap-2 text-indigo-600 font-semibold"><PlusIcon className="h-4 w-4" /> {t('addPlan')}</button>
                        </div>
                     </details>

                    {/* FAQ */}
                    <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">{t('faqSection')}</summary>
                         <div className="mt-4 space-y-4">
                             <LocalizedInput label={t('faqTitleLabel')} value={settings.faqTitle} onChange={v => setSettings({...settings, faqTitle: v})} activeLang={activeLang} />
                             {settings.faqItems.map((item, index) => (
                                 <div key={item.id} className="p-3 bg-white border rounded-md space-y-3">
                                     <div className="flex justify-between">
                                        <span className="font-semibold text-black">{t('question')} {index + 1}</span>
                                        <button onClick={() => removeFaq(index)} className="text-red-500"><TrashIcon /></button>
                                    </div>
                                    <LocalizedInput label={t('question')} value={item.question} onChange={v => {
                                        const newF = [...settings.faqItems];
                                        newF[index].question = v;
                                        setSettings({...settings, faqItems: newF});
                                    }} activeLang={activeLang} />
                                    <LocalizedInput label={t('answer')} value={item.answer} onChange={v => {
                                        const newF = [...settings.faqItems];
                                        newF[index].answer = v;
                                        setSettings({...settings, faqItems: newF});
                                    }} activeLang={activeLang} isTextarea />
                                 </div>
                             ))}
                             <button onClick={addFaq} className="flex items-center gap-2 text-indigo-600 font-semibold"><PlusIcon className="h-4 w-4" /> {t('addFaq')}</button>
                         </div>
                    </details>

                     {/* Contact */}
                    <details className="bg-gray-50 p-4 rounded-lg border">
                        <summary className="font-bold text-lg cursor-pointer text-black">{t('contactSection')}</summary>
                        <div className="mt-4 space-y-4">
                            <LocalizedInput label={t('contactTitleLabel')} value={settings.contactTitle} onChange={v => setSettings({...settings, contactTitle: v})} activeLang={activeLang} />
                            <LocalizedInput label={t('contactSubtitleLabel')} value={settings.contactSubtitle} onChange={v => setSettings({...settings, contactSubtitle: v})} activeLang={activeLang} isTextarea />
                            <LocalizedInput label={t('contactButtonTextLabel')} value={settings.contactButtonText} onChange={v => setSettings({...settings, contactButtonText: v})} activeLang={activeLang} />
                        </div>
                    </details>
                </div>
            </div>

            {/* Right Panel: Info */}
            <div className="hidden lg:flex lg:w-1/2 bg-gray-200 items-center justify-center text-gray-500">
                <div className="text-center">
                    <p>{t('livePreview')}</p>
                    <p className="text-sm">(Visit Home Page to see changes)</p>
                </div>
            </div>
        </div>
    );
};

export default HomePageEditor;
