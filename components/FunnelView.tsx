
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth, useDb, mapObjectKeys, toCamel } from './Auth';
import { Funnel, Lead, QuizQuestion, PageCustomizationSettings, ColorSetting, Notification, LocalizedString, User } from '../types';
import { PlayIcon, PauseIcon, FacebookIcon, InstagramIcon, SparklesIcon, CheckCircleIcon, ForwardIcon, ThreeDLikeIcon, ThreeDHeartIcon, ThreeDFireIcon } from './Icons';
import Chatbot from './Chatbot';
import { useLanguage } from '../i18n/LanguageContext';
import { IntroPage } from './IntroPage';
import { useNotification } from '../contexts/NotificationContext';
import { supabase } from '../services/supabaseClient';

const getBackgroundCss = (setting?: ColorSetting): React.CSSProperties => {
    if (!setting) return {};
    if (setting.type === 'gradient' && setting.color1 && setting.color2) {
        return { background: `linear-gradient(${setting.direction}, ${setting.color1}, ${setting.color2})` };
    }
    return { backgroundColor: setting.color1 };
};

const ensureAbsoluteUrl = (url: string | undefined): string | undefined => {
    if (!url) return undefined;
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return undefined;
    if (trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://')) return trimmedUrl;
    return `https://${trimmedUrl}`;
};

// Enhanced Country List with Validation Rules
const countriesList = [
    { name: 'العراق', code: '+964', flag: '🇮🇶', regex: /^7\d{9}$/, example: '750xxxxxxx', error: 'يجب أن يتكون الرقم من 10 أرقام ويبدأ بـ 7' },
    { name: 'السعودية', code: '+966', flag: '🇸🇦', regex: /^5\d{8}$/, example: '5xxxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام ويبدأ بـ 5' },
    { name: 'الإمارات', code: '+971', flag: '🇦🇪', regex: /^5\d{8}$/, example: '5xxxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام ويبدأ بـ 5' },
    { name: 'مصر', code: '+20', flag: '🇪🇬', regex: /^1[0125]\d{8}$/, example: '10xxxxxxxx', error: 'يجب أن يتكون الرقم من 10 أرقام ويبدأ بـ 10, 11, 12, أو 15' },
    { name: 'الأردن', code: '+962', flag: '🇯🇴', regex: /^7\d{8}$/, example: '79xxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام ويبدأ بـ 7' },
    { name: 'الكويت', code: '+965', flag: '🇰🇼', regex: /^[569]\d{7}$/, example: '9xxxxxxx', error: 'يجب أن يتكون الرقم من 8 أرقام ويبدأ بـ 5, 6, أو 9' },
    { name: 'قطر', code: '+974', flag: '🇶🇦', regex: /^[3567]\d{7}$/, example: '3xxxxxxx', error: 'يجب أن يتكون الرقم من 8 أرقام' },
    { name: 'البحرين', code: '+973', flag: '🇧🇭', regex: /^[36]\d{7}$/, example: '3xxxxxxx', error: 'يجب أن يتكون الرقم من 8 أرقام' },
    { name: 'عمان', code: '+968', flag: '🇴🇲', regex: /^[79]\d{7}$/, example: '9xxxxxxx', error: 'يجب أن يتكون الرقم من 8 أرقام' },
    { name: 'لبنان', code: '+961', flag: '🇱🇧', regex: /^[378]\d{7}$|^\d{8}$/, example: '70xxxxxx', error: 'يجب أن يتكون الرقم من 7 أو 8 أرقام' },
    { name: 'سوريا', code: '+963', flag: '🇸🇾', regex: /^9\d{8}$/, example: '9xxxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام ويبدأ بـ 9' },
    { name: 'الجزائر', code: '+213', flag: '🇩🇿', regex: /^(5|6|7)\d{8}$/, example: '5xxxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام' },
    { name: 'المغرب', code: '+212', flag: '🇲🇦', regex: /^(6|7)\d{8}$/, example: '6xxxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام' },
    { name: 'تونس', code: '+216', flag: '🇹🇳', regex: /^[2459]\d{7}$/, example: '2xxxxxxx', error: 'يجب أن يتكون الرقم من 8 أرقام' },
    { name: 'ليبيا', code: '+218', flag: '🇱🇾', regex: /^9\d{8}$/, example: '9xxxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام' },
    { name: 'فلسطين', code: '+970', flag: '🇵🇸', regex: /^5\d{8}$/, example: '59xxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام' },
    { name: 'اليمن', code: '+967', flag: '🇾🇪', regex: /^7\d{8}$/, example: '7xxxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام' },
    { name: 'السودان', code: '+249', flag: '🇸🇩', regex: /^9\d{8}$/, example: '9xxxxxxxx', error: 'يجب أن يتكون الرقم من 9 أرقام' },
    { name: 'تركيا', code: '+90', flag: '🇹🇷', regex: /^5\d{9}$/, example: '5xxxxxxxxx', error: 'يجب أن يتكون الرقم من 10 أرقام ويبدأ بـ 5' },
    { name: 'أخرى', code: '+', flag: '🌍', regex: /^\d{6,15}$/, example: 'Mobile Number', error: 'يرجى إدخال رقم هاتف صحيح' },
];

const DynamicLeadCapturePage: React.FC<{ 
    settings: PageCustomizationSettings;
    funnelName: string;
    leads: Lead[];
    funnelId: string;
    onLeadSubmit: (leadData: Omit<Lead, 'id' | 'progress' | 'createdAt' | 'funnelId'>) => Promise<void> 
}> = ({ settings, funnelName, leads, funnelId, onLeadSubmit }) => {
    const { t } = useLanguage();
    const [name, setName] = useState('');
    const defaultCountry = countriesList[0];
    const [selectedCountry, setSelectedCountry] = useState(defaultCountry);
    const [countryName, setCountryName] = useState(defaultCountry.name);
    const [phoneLocal, setPhoneLocal] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const logoUrl = settings.logoId;
    const backgroundImageUrl = settings.backgroundImageId;

    const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const country = countriesList.find(c => c.name === e.target.value);
        if (country) {
            setSelectedCountry(country);
            setCountryName(country.name);
            setPhoneLocal(''); // Clear phone on country change to avoid confusion
            setError('');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        
        // 1. Clean the input: Remove non-digits
        let trimmedLocal = phoneLocal.trim().replace(/\D/g, ''); 
        
        // 2. Remove leading zero if present (common mistake)
        if (trimmedLocal.startsWith('0')) {
            trimmedLocal = trimmedLocal.substring(1);
        }

        if (!trimmedLocal) { 
            setError(t('errorPhoneRequired')); 
            return; 
        }

        // 3. Strict Validation against Country Regex
        if (selectedCountry.regex && !selectedCountry.regex.test(trimmedLocal)) {
            setError(selectedCountry.error || "يرجى إدخال رقم هاتف صحيح مطابق لمواصفات البلد");
            return;
        }
        
        // If "Other" is selected, ensure basic length
        if (selectedCountry.name === 'أخرى' && (trimmedLocal.length < 7 || trimmedLocal.length > 15)) {
             setError("يرجى إدخال رقم هاتف صحيح (أرقام فقط، 7-15 خانة)"); 
             return; 
        }
        
        // Construct full phone number
        const fullPhone = `${selectedCountry.code}${trimmedLocal}`;
        
        setIsSubmitting(true);
        
        try {
            try {
                const { data: existingLeads, error: checkError } = await supabase
                    .from('leads')
                    .select('id')
                    .eq('funnel_id', funnelId)
                    .eq('phone', fullPhone)
                    .limit(1);
                
                if (!checkError && existingLeads && existingLeads.length > 0) {
                    setError(t('errorPhoneDuplicate') || "رقم الهاتف مسجل بالفعل");
                    setIsSubmitting(false);
                    return;
                }
            } catch (checkErr) {
                console.warn("Duplicate check skipped:", checkErr);
            }

            await onLeadSubmit({ name, country: countryName, phone: fullPhone });
        } catch (err: any) {
             let errorMessage = err.message || String(err);
             let technicalHint = err.details || err.hint || '';
             
             console.error("Save Lead Error Object:", err);
             
             if (errorMessage.includes("duplicate key") || errorMessage.includes("unique constraint")) {
                 errorMessage = t('errorPhoneDuplicate') || "رقم الهاتف مسجل بالفعل.";
             }
             else if (errorMessage.includes("violates row-level security") || errorMessage.includes("policy")) {
                 errorMessage = "خطأ في الأذونات: قاعدة البيانات تمنع الحفظ (RLS Policy). يرجى تشغيل كود SQL المرفق في Supabase.";
             }
             else if (errorMessage.includes("null value in column") && errorMessage.includes("id")) {
                 errorMessage = "خطأ هيكلي: جدول leads يفتقد القيمة الافتراضية للمعرف (Default UUID). يرجى تشغيل كود SQL المرفق لإصلاح الجدول.";
             }
             else if (errorMessage.includes("invalid input syntax for type uuid")) {
                 errorMessage = "خطأ تقني: معرف المسار غير صالح (Invalid UUID).";
             }
             else if (errorMessage.includes("violates foreign key constraint")) {
                 errorMessage = "خطأ: هذا المسار غير موجود في قاعدة البيانات.";
             }
             
             if (technicalHint) {
                 errorMessage += ` (${technicalHint})`;
             }
             
             setError(errorMessage);
             setIsSubmitting(false);
        }
    };
    const secondaryColor = settings.secondaryTextColor || settings.textColor || '#4B5563';
    const accentColor = settings.accentColor || '#6366F1';
    const fbUrl = ensureAbsoluteUrl(settings.facebookUrl);
    const igUrl = ensureAbsoluteUrl(settings.instagramUrl);

    return (
        <div className="relative min-h-screen p-4 flex items-center justify-center" style={getBackgroundCss(settings.pageBackground)}>
            {backgroundImageUrl && (
                 <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${backgroundImageUrl})`, backgroundBlendMode: settings.backgroundBlendMode as any }}></div>
            )}
             <div className="absolute inset-0" style={{ backgroundColor: settings.backgroundOverlayColor, opacity: settings.backgroundOverlayOpacity }}></div>
            <div className="relative z-10 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden" style={getBackgroundCss(settings.cardBackground)}>
                <div className="p-8 space-y-6">
                    <div className="text-center space-y-4">
                        {logoUrl && <img src={logoUrl} alt="Company Logo" className="mx-auto h-24 w-auto object-contain" />}
                        <h1 className="text-3xl font-bold tracking-tight" style={{ color: settings.textColor }}>{settings.title || t('welcomeToFunnel', {funnelName})}</h1>
                        <p className="text-lg" style={{ color: secondaryColor, opacity: 0.9 }}>{settings.description || t('leadFormDescription')}</p>
                    </div>
                    <form className="space-y-6" onSubmit={handleSubmit}>
                        <div>
                            <label className="block text-sm font-medium mb-1" style={{ color: secondaryColor }}>{t('fullNamePlaceholder')}</label>
                            <input id="name" type="text" placeholder={t('fullNamePlaceholder')} required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-4 py-3 bg-white/80 text-black border rounded-lg shadow-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-opacity-50 backdrop-blur-sm transition-all" style={{ borderColor: `${accentColor}40`, '--tw-ring-color': accentColor } as any} disabled={isSubmitting}/>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1" style={{ color: secondaryColor }}>{t('countryPlaceholder')}</label>
                            <div className="relative">
                                <select id="country" required value={countryName} onChange={handleCountryChange} className="w-full px-4 py-3 bg-white/80 text-black border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-opacity-50 backdrop-blur-sm appearance-none transition-all" style={{ borderColor: `${accentColor}40`, '--tw-ring-color': accentColor } as any} disabled={isSubmitting}>
                                    {countriesList.map((c) => (<option key={c.name} value={c.name}>{c.flag} {c.name}</option>))}
                                </select>
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1" style={{ color: secondaryColor }}>{t('phonePlaceholder')}</label>
                            <div className="flex items-center" dir="ltr">
                                <span className="inline-flex items-center px-3 py-3 rounded-l-lg border border-r-0 bg-gray-100 text-gray-600 text-sm font-bold select-none" style={{ borderColor: `${accentColor}40` }}>{selectedCountry.code}</span>
                                <input 
                                    id="phone" 
                                    type="tel" 
                                    placeholder={selectedCountry.example} 
                                    required 
                                    value={phoneLocal} 
                                    onChange={(e) => { const val = e.target.value.replace(/\D/g, ''); setPhoneLocal(val); }} 
                                    className="flex-1 block w-full px-4 py-3 bg-white/80 text-black border rounded-r-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-opacity-50 backdrop-blur-sm transition-all" 
                                    style={{ borderColor: `${accentColor}40`, '--tw-ring-color': accentColor } as any} 
                                    disabled={isSubmitting}
                                />
                            </div>
                            <p className="text-xs mt-1 opacity-70" style={{ color: secondaryColor }} dir="rtl">
                                {selectedCountry.name === 'أخرى' ? 'أدخل الرقم بدون رمز الدولة' : 'يرجى إدخال الرقم بدون صفر في البداية'}
                            </p>
                        </div>
                         {error && (<div className="p-3 text-sm text-red-800 bg-red-100 rounded-lg text-center animate-pulse" role="alert">{error}</div>)}
                        <div>
                            <button type="submit" disabled={isSubmitting} className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-lg font-medium transition-transform transform hover:scale-105 disabled:opacity-50 disabled:cursor-wait" style={{ ...getBackgroundCss(settings.buttonBackground), color: settings.buttonTextColor }}>{isSubmitting ? t('saving') : t('videoAccessButton')}</button>
                        </div>
                    </form>
                    {settings.featuredText && (<p className="flex items-center justify-center gap-2 pt-4 text-center text-sm" style={{ color: secondaryColor, opacity: 0.9 }}><SparklesIcon className="h-4 w-4" style={{ color: accentColor }} /><span>{settings.featuredText}</span></p>)}
                    {(fbUrl || igUrl) && (
                        <div className="flex items-center justify-center space-x-4 space-x-reverse pt-4 border-t" style={{ borderColor: `${settings.textColor}20`}}>
                            {fbUrl && (<a href={fbUrl} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-gray-600 transition-colors"><FacebookIcon className="h-8 w-8 text-blue-600" /></a>)}
                            {igUrl && (<a href={igUrl} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-gray-600 transition-colors"><InstagramIcon className="h-8 w-8 text-pink-500" /></a>)}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const Quiz: React.FC<{ questions: QuizQuestion[]; onComplete: (answers: { [key: string]: string[] }) => void; onOptionSelect?: (qId: string, option: string) => void }> = ({ questions, onComplete, onOptionSelect }) => {
    const { t } = useLanguage();
    const [answers, setAnswers] = useState<{ [key: string]: string[] }>({});
    
    // Enforce single choice behavior visually and logically
    const handleAnswerChange = (questionId: string, option: string) => {
        // Replace entire array with single option to ensure single selection state
        setAnswers(prev => ({ ...prev, [questionId]: [option] }));
        if (onOptionSelect) { onOptionSelect(questionId, option); }
    };
    
    const handleSubmit = () => { onComplete(answers); };
    
    return (
        <div className="w-full max-w-3xl mx-auto my-8 p-6 bg-white rounded-lg shadow-2xl border border-gray-200">
            <h2 className="text-2xl font-bold mb-4 text-center text-black">{t('quizTitle')}</h2>
            <div className="space-y-6">
                {questions.map((q, index) => (
                    <div key={q.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                        <p className="font-bold text-black text-lg mb-3">{index + 1}. {q.question}</p>
                        <div className="space-y-2">
                            {q.options.map(option => {
                                // Strict single selection check
                                const isSelected = (answers[q.id] || []).includes(option);
                                return (
                                    <label key={option} className={`flex items-center p-3 rounded-lg border cursor-pointer transition-all ${isSelected ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-200' : 'border-gray-200 hover:bg-gray-100'}`}>
                                        <input 
                                            type="radio" 
                                            name={`question-${q.id}`} 
                                            value={option} 
                                            checked={isSelected} 
                                            onChange={() => handleAnswerChange(q.id, option)} 
                                            className="ltr:mr-3 rtl:ml-3 h-5 w-5 text-indigo-600 bg-white border-gray-300 focus:ring-indigo-500" 
                                        />
                                        <span className={`text-gray-800 ${isSelected ? 'font-bold text-indigo-900' : ''}`}>{option}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
            <button onClick={handleSubmit} className="w-full mt-8 py-4 px-6 border border-transparent rounded-xl shadow-lg text-xl font-bold text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 transform hover:-translate-y-1 transition-all">
                {t('submit')}
            </button>
        </div>
    );
};

// --- REALISTIC COMMENT DATA (Dialects & Arab World Mix) ---

const commentsData = {
    // التعليقات باللهجة العامية المتنوعة (بدون تحديد جنس وبدون ذكر سعر)
    neutral: [
        // الخليج (السعودية، الكويت، الإمارات، قطر، عمان، البحرين)
        "يا جماعة المشروع نار 🔥، والله فرصة ما تتعوض",
        "بيض الله وجهك، كلام يوزن ذهب",
        "شرحك كافي ووافي، ريحتنا الله يريحك",
        "بصراحة هذا الشغل الصح، مستقبل مضمون 💯",
        "حمستني وايد، يبي لنا نبدأ الحين",
        "عز الله إنك ما قصرت، كفيت ووفيت",
        "منور يا مبدع، شرحك عسل",
        "هذا هو البيزنس الحقيقي، مو كلام فاضي",
        "الله يوفق الجميع، درب النجاح يبدأ بخطوة",
        "شي فاخر من الآخر 👏، استمر",
        "كل كلمة قلتها في مكانها، فعلاً فرصة",
        "اللي يبي يغير حياته لا يتردد، توكلوا على الله",
        "يا سلام عليك، مبدع والله",
        "شرحك يبرد القلب، فهمت كل شي",
        "كفو، هذا المستوى اللي نبيه",
        "ما شاء الله تبارك الله، شغل متعوب عليه",
        "أشهد بالله إنك جبت الخلاصة 👌",
        "يا زين هالكلام، يفتح النفس للشغل",
        "مشروع جبار، الله يكتب اللي فيه الخير",
        "نصيحة يا اخوان، لا تضيعون الفرصة",

        // مصر
        "ايه الحلاوة دي، شرح مفيش بعد كده",
        "المشروع ده هيكسر الدنيا، أنا متأكد 🚀",
        "يا نهار أبيض على الجمال، تسلم ايدك",
        "بجد فكرة عبقرية، ربنا يباركلك",
        "هو ده الكلام المضبوط، بلا وظيفة بلا هم",
        "البيع المباشر ده كنز، بس اللي يفهم",
        "الله ينور عليك يا هندسة، كلامك زي الفل",
        "أنا سجلت وبدأت، والحمد لله الدنيا ماشية",
        "يا سلام على الروقان، شرح ممتاز 👏",
        "بجد استفدت جداً، ربنا يزيدك",
        "المجال ده محتاج ناس طموحة، زينا كده",
        "شغل عالي أوي بصراحة، شابوه",
        "كلامك دخل دماغي، عايز أبدأ فوراً",
        "ربنا يكرمك، وضحتلي حاجات كتير كانت تايهة",
        "فعلاً المستقبل كله في الشغل ده",
        "يا عمري على الشرح، سهل ومبسط",
        "أحلى لايك لعيونك، استمر يا بطل",
        "ده مش مجرد فيديو، ده كورس كامل مجاناً",
        "ربنا يفتحها عليك زي ما فتحتها علينا",
        "كلام موزون ومنطقي جداً، مفيش كلام",

        // الشام (سوريا، الأردن، لبنان، فلسطين)
        "يسلمو هالايدين، شرح ولا أروع",
        "عنجد شي بجنن، فكرة غير شكل 😍",
        "الله يقويك يا رب، كلامك درر",
        "والله هاد الحكي الصح، بلا دوام بلا وجع راس",
        "كتير حبيت طريقة طرحك للموضوع",
        "دخيل ربك على هالشرح، فهمت كل شي",
        "ما شاء الله، أسلوبك كتير راقي",
        "يا عيني عليك، هاد الشغل اللي بيجيب نتيجة",
        "كل الاحترام، معلومات قيمة جداً",
        "منور الشاشة، شرحك غير شكل",
        "الله يرزقك ويرزقنا، فرصة ذهبية",
        "تحية كبيرة إلك، متابعك دايماً",
        "شرح سلس وواضح، الله يعطيك العافية",
        "فعلاً نحنا بحاجة لهيك مشاريع",
        "يسعد مساك، فيديو روعة",
        "كلامك بيعطي طاقة إيجابية رهيبة ✨",
        "شكراً إلك، فتحت عيوننا على شي جديد",
        "مبين عليك فهمان السوق منيح",
        "شو هالإبداع هاد، استمر",
        "مشروع بيستاهل التعب، بالتوفيق للكل",

        // العراق
        "عاشت ايدك، شرح يخبل 👏",
        "فد شي راقي، استمر يا مبدع",
        "رحم الله والديك، ما قصرت ويانا",
        "كلامك عالعين والراس، ذهب",
        "والله عمي انت داهية بالمبيعات",
        "هاي الفرصة اللي جنت ادور عليها من زمان",
        "كلش استفاديت من الفيديو، شكراً الك",
        "منور يا غالي، ربي يحفظك",
        "شرح مرتب ومعدل، عاشت ايدك",
        "بارك الله بيك، معلومات تخبل",
        "تحياتي الك، استمر بالابداع",
        "أحلى لايك واشتراك لعيونك ❤️",
        "صدك مشروع العمر، الله يوفقك",
        "عاشت الانامل، شرح وافي وكافي",
        "هلا بيك وبشرحك الطيب",
        "وربي كلامك صدك، هذا وكت التجارة الالكترونية",
        "الله يفتحها بوجهك، خوش مشروع",
        "كلنا وياك، استمر",
        "فيديو متعوب عليه، يستاهل مليون مشاهدة",
        "معلومات حيل مهمة، عاشت ايدك",

        // المغرب العربي (المغرب، الجزائر، تونس، ليبيا)
        "تبارك الله عليك، شرح في القمة",
        "برافو، هضرة معقولة ومنطقية 👏",
        "يعطيك الصحة، استفدنا بزاف",
        "الله يحفظك، كمل راك غادي مزيان",
        "مشروع هايل، ربي يوفقك ويوفقنا",
        "تحياتي، فيديو طوب وفكرة واعرة",
        "شرح واضح، شكراً بزاف",
        "تبارك الله، راك منور",
        "ربي يعاونك، محتوى نقي ومفيد",
        "فكرة شابة بزاف، تستاهل كل خير",
        "يعطيك الصحة، هذا هو المستقبل",
        "مبدع ما شاء الله عليك",
        "الله يسهل عليك، شرح مفهوم وبسيط",
        "عجبني بزاف الفيديو، برافو 👍",
        "البيع المباشر هو الحل، شكراً ليك",
        "خويا كلامك زين، ربي ينجحنا كاملين",
        "ما عندي ما نقول، شرحك هبال",
        "ربي يبارك فيك وفي علمك",
        "تحية من الجزائر/المغرب/تونس، راك طوب",
        "استفدت برشا، يعطيك الصحة"
    ],
    // تركنا القوائم المخصصة فارغة لضمان استخدام القائمة العامة (neutral) التي تحتوي كل اللهجات
    male: [],
    female: []
};

const extendedNames = [
    "Ali Ahmed", "Sara_Designs", "Mohamed99", "Noor Al-Huda", "Fahad KSA", "Youssef Ezz", "Hassan King", "Eng. Omar", "Layla Beauty", "Zainab_Art",
    "Ahmed Pro", "Khaled Gamer", "Fatima Rose", "Abdullah_Tech", "Muna Style", "User_123", "Amir El-Masry", "Dr. Samer", "Rana_Design", "Tamer Fan",
    "Abu Jassem", "Um Ali", "Majed Tech", "Hala_Madrid", "Zaid_Ali", "Huda_Beauty", "Karim_Benz", "Omar_Syria", "Sami_Jordon", "Reem_UAE",
    "Khaldoun Best", "Salma Kitchen", "Nour_Sy", "Jamal_IQ", "Rami_Sport", "Lina_Fashion", "Tarek_Dev", "Samer_AI", "Rawan_Life", "Maha_Cooks",
    "Fares_Knight", "Dina_Draws", "Saif_Warrior", "Malak_Soul", "Hadi_Guide", "Nasser_Victory", "Yasmin_Flower", "Bilal_Call", "Hiba_Gift", "Walid_New",
    "Osama_Lion", "Nadia_Hope", "Mustafa_Chosen", "Leila_Night", "Kareem_Generous", "Jana_Paradise", "Imad_Pillar", "Ghada_Morning", "Fadi_Redeemer", "Eman_Faith",
    "Dalal_Coquet", "Chadi_Singer", "Bassem_Smile", "Aya_Sign", "Zakaria_Remember", "Yara_Butterfly", "Xander_Defender", "Wissam_Badge", "Victoria_Win", "Umar_Life",
    "Tala_Palm", "Samar_NightTalk", "Riad_Gardens", "Qassim_Divider", "Poussy_Cat", "Ola_High", "Nabil_Noble", "Mona_Wish", "Lamia_Shine", "Kamal_Perfection"
];

// Colors for avatar backgrounds
const avatarColors = [
    'bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-yellow-500', 'bg-lime-500',
    'bg-green-500', 'bg-emerald-500', 'bg-teal-500', 'bg-cyan-500', 'bg-sky-500',
    'bg-blue-500', 'bg-indigo-500', 'bg-violet-500', 'bg-purple-500', 'bg-fuchsia-500',
    'bg-pink-500', 'bg-rose-500', 'bg-slate-500', 'bg-gray-500', 'bg-zinc-500'
];

const FunnelView: React.FC = () => {
    const { funnelId, username, funnelSlug } = useParams<{ funnelId?: string, username?: string, funnelSlug?: string }>();
    const { funnels, leads, saveDoc, adAccounts, pageCustomizationSettings, users, botSettings, loading: dbLoading } = useDb();
    const { t } = useLanguage();
    const { showNotification } = useNotification();
    const [funnel, setFunnel] = useState<Funnel | null>(null);
    const [owner, setOwner] = useState<User | null>(null);
    const [localSettings, setLocalSettings] = useState<PageCustomizationSettings | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [currentLead, setCurrentLead] = useState<Lead | null>(null);
    const [currentStepIndex, setCurrentStepIndex] = useState(0);
    const [view, setView] = useState<'intro' | 'capture' | 'video' | 'quiz' | 'completed'>('capture');
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [playbackRate, setPlaybackRate] = useState(1);
    const currentVideoWatchTimeRef = useRef(0);
    const [showControls, setShowControls] = useState(true);
    const controlsTimeoutRef = useRef<number | null>(null);
    
    // Enhanced Comments State
    const [comments, setComments] = useState<{ id: number; user: string; text: string; color: string }[]>([]);
    const [userComment, setUserComment] = useState('');
    const commentQueueRef = useRef<{text: string, user: string}[]>([]);
    
    // Reactions state for floating animation
    const [reactions, setReactions] = useState<{ id: number; type: 'like' | 'heart' | 'fire'; x: number; y: number }[]>([]);
    const simulationTimeoutRefs = useRef<{ comment?: number; reaction?: number }>({});
    const latestLeadStateRef = useRef<Lead | null>(null);
    const currentStep = funnel?.steps[currentStepIndex];
    const resolvedVideoSrc = currentStep?.videoUrl;
    
    // SETTING: Determine speaker gender for comments (In a real app, this would come from DB)
    // Options: 'male' | 'female'
    // Currently defaulting to 'male'. You can change this based on funnel settings later.
    const speakerGender: 'male' | 'female' = 'male'; 

    // Keep track of latest lead state for async operations
    useEffect(() => { latestLeadStateRef.current = currentLead; }, [currentLead]);
    
    useEffect(() => {
        const loadPublicData = async () => {
            if (dbLoading) return;
            
            // FIX: Infinite Loop Prevention
            if (funnel && owner) {
                const isSameId = funnelId && funnel.id === funnelId;
                const isSameSlug = username && funnelSlug && 
                                  owner.username.toLowerCase() === decodeURIComponent(username).toLowerCase() && 
                                  funnel.slug.toLowerCase() === decodeURIComponent(funnelSlug).toLowerCase();
                
                if (isSameId || isSameSlug) {
                    return;
                }
            }
            
            setIsLoading(true);
            try {
                let targetFunnel: Funnel | null = null;
                let targetOwner: User | null = null;
                let targetSettings: PageCustomizationSettings | null = null;

                if (funnelId) {
                    const f = funnels.find(f => f.id === funnelId);
                    if (f) {
                        targetFunnel = f;
                        targetOwner = users.find(u => u.id === f.ownerId) || null;
                    }
                } else if (username && funnelSlug) {
                    const decodedUsername = decodeURIComponent(username).toLowerCase();
                    const decodedSlug = decodeURIComponent(funnelSlug).toLowerCase();
                    targetOwner = users.find(u => u.username.toLowerCase() === decodedUsername) || null;
                    if (targetOwner) {
                        targetFunnel = funnels.find(f => f.ownerId === targetOwner!.id && f.slug.toLowerCase() === decodedSlug) || null;
                    }
                }

                if (!targetFunnel) {
                    if (username && funnelSlug) {
                        const decodedUsername = decodeURIComponent(username).toLowerCase();
                        const decodedSlug = decodeURIComponent(funnelSlug).toLowerCase();
                        
                        const { data: u } = await supabase.from('profiles').select('*').ilike('username', decodedUsername).maybeSingle();
                        
                        if (u) {
                            targetOwner = mapObjectKeys(u, toCamel);
                            const { data: f } = await supabase.from('funnels').select('*').eq('owner_id', u.id).eq('slug', decodedSlug).maybeSingle();
                            if (f) targetFunnel = mapObjectKeys(f, toCamel);
                            
                            const { data: s } = await supabase.from('page_customization_settings').select('*').eq('owner_id', u.id).maybeSingle();
                            if (s) targetSettings = mapObjectKeys(s, toCamel);
                        }
                    } else if (funnelId) {
                         const { data: f } = await supabase.from('funnels').select('*').eq('id', funnelId).maybeSingle();
                         if (f) {
                             targetFunnel = mapObjectKeys(f, toCamel);
                             const { data: u } = await supabase.from('profiles').select('*').eq('id', f.owner_id).maybeSingle();
                             if (u) targetOwner = mapObjectKeys(u, toCamel);
                             const { data: s } = await supabase.from('page_customization_settings').select('*').eq('owner_id', f.owner_id).maybeSingle();
                             if (s) targetSettings = mapObjectKeys(s, toCamel);
                         }
                    }
                }

                if (targetFunnel && targetOwner) {
                    setFunnel(targetFunnel);
                    setOwner(targetOwner);
                    setLocalSettings(targetSettings);
                    setNotFound(false);
                    
                    // Simple visit counting
                    const sessionKey = `funnel_visited_${targetFunnel.id}`;
                    if (!sessionStorage.getItem(sessionKey)) {
                        try {
                            await supabase.rpc('increment_funnel_visits', { funnel_id: targetFunnel.id });
                            sessionStorage.setItem(sessionKey, 'true');
                        } catch (e) {
                             const updatedFunnel = { ...targetFunnel, visits: (targetFunnel.visits || 0) + 1 };
                             saveDoc('funnels', updatedFunnel).catch(() => {}); 
                        }
                    }
                    
                    if (!latestLeadStateRef.current) {
                        setView(targetFunnel.showIntroPage ? 'intro' : 'capture');
                    }
                } else {
                    setFunnel(null);
                    setOwner(null);
                    setNotFound(true);
                }
            } catch (e) {
                console.error("Error loading public funnel data:", e);
                setNotFound(true);
            } finally {
                setIsLoading(false);
            }
        };

        loadPublicData();
    }, [funnelId, username, funnelSlug, funnels, users, dbLoading, saveDoc]); 

    const saveVideoProgress = useCallback(async () => {
        const lead = latestLeadStateRef.current;
        if (lead && funnel && view === 'video') {
            const stepId = funnel.steps[currentStepIndex]?.id;
            if (stepId && currentVideoWatchTimeRef.current > 0) {
                const currentWatchTime = Math.round(currentVideoWatchTimeRef.current);
                const previousWatchTime = lead.progress.videoWatchTimes?.[stepId] || 0;
                
                if (Math.abs(currentWatchTime - previousWatchTime) > 2) {
                    const updatedVideoTimes = { 
                        ...lead.progress.videoWatchTimes, 
                        [stepId]: currentWatchTime 
                    };
                    
                    const updatedLead = { 
                        ...lead, 
                        lastActive: new Date().toISOString(), 
                        progress: { ...lead.progress, videoWatchTimes: updatedVideoTimes } 
                    };
                    
                    latestLeadStateRef.current = updatedLead;
                    setCurrentLead(updatedLead);

                    try { 
                        await saveDoc('leads', updatedLead); 
                    } catch (e) { 
                        console.error("Video progress save failed", e); 
                    }
                }
            }
        }
    }, [funnel, currentStepIndex, view, saveDoc]);

    useEffect(() => {
        if (!currentLead) return;
        const interval = setInterval(() => {
            saveVideoProgress();
        }, 10000); // Less frequent autosave (10s)
        return () => clearInterval(interval);
    }, [currentLead, saveVideoProgress]);
    
    // IMPROVED COMMENT SIMULATION
    useEffect(() => {
        if (view !== 'video') { 
            if (simulationTimeoutRefs.current.comment) clearTimeout(simulationTimeoutRefs.current.comment); 
            if (simulationTimeoutRefs.current.reaction) clearTimeout(simulationTimeoutRefs.current.reaction); 
            return; 
        }

        // 1. Initialize the queue with shuffled comments if empty
        if (commentQueueRef.current.length === 0) {
            // Combine General Comments + Targeted Gender Comments
            const targetedPool = commentsData[speakerGender] || commentsData.male;
            const fullPool = [...commentsData.neutral, ...targetedPool];

            // Shuffle comments and names independently
            const shuffledComments = fullPool.sort(() => 0.5 - Math.random());
            const shuffledNames = [...extendedNames].sort(() => 0.5 - Math.random());
            
            // Pair them up
            commentQueueRef.current = shuffledComments.map((text, i) => ({
                text,
                user: shuffledNames[i % shuffledNames.length]
            }));
        }

        // 2. Initial batch (3 comments)
        const initialBatch = commentQueueRef.current.splice(0, 3).map((item, i) => ({
            id: Date.now() - i * 1000,
            user: item.user,
            text: item.text,
            color: avatarColors[Math.floor(Math.random() * avatarColors.length)]
        }));
        setComments(initialBatch);

        // 3. Scheduling Loop
        const scheduleNextComment = () => {
            if (commentQueueRef.current.length === 0) return; // Stop if no more unique comments

            const randomDelay = Math.random() * 3000 + 2000; // 2s to 5s delay
            simulationTimeoutRefs.current.comment = window.setTimeout(() => {
                // Pop the next unique comment
                const nextItem = commentQueueRef.current.shift();
                if (nextItem) {
                    setComments(prev => [
                        ...prev, 
                        { 
                            id: Date.now(), 
                            user: nextItem.user, 
                            text: nextItem.text,
                            color: avatarColors[Math.floor(Math.random() * avatarColors.length)]
                        }
                    ].slice(-15)); // Keep last 15
                }
                scheduleNextComment();
            }, randomDelay);
        };
        
        // Background random reactions (mock)
        const scheduleNextReaction = () => {
            const randomDelay = Math.random() * 1500 + 500;
            simulationTimeoutRefs.current.reaction = window.setTimeout(() => {
                const type = (Math.random() > 0.7 ? 'fire' : (Math.random() > 0.5 ? 'like' : 'heart'));
                const xPos = 85 + (Math.random() * 10 - 5); 
                const newReaction = { id: Date.now(), type: type as 'like' | 'heart' | 'fire', x: xPos, y: 0 };
                setReactions(prev => [...prev, newReaction]);
                setTimeout(() => setReactions(prev => prev.filter(r => r.id !== newReaction.id)), 3000);
                scheduleNextReaction();
            }, randomDelay);
        };

        scheduleNextComment(); 
        scheduleNextReaction();

        return () => { 
            if (simulationTimeoutRefs.current.comment) clearTimeout(simulationTimeoutRefs.current.comment); 
            if (simulationTimeoutRefs.current.reaction) clearTimeout(simulationTimeoutRefs.current.reaction); 
            if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current); 
        };
    }, [view, speakerGender]);

    const handleLeadSubmit = async (leadData: Omit<Lead, 'id' | 'progress' | 'createdAt' | 'funnelId'>) => {
        if (!funnel) return;
        
        const newLeadData: any = { 
            funnelId: funnel.id, 
            ...leadData, 
            progress: { currentStep: 0, quizAnswers: {}, completed: false, videoWatchTimes: {}, quizScores: {} }, 
            createdAt: new Date().toISOString(), 
            lastActive: new Date().toISOString() 
        };

        try {
            const savedLead = await saveDoc('leads', newLeadData);
            setCurrentLead(savedLead);
            latestLeadStateRef.current = savedLead;
            
            try { 
                const notificationData: any = { 
                    ownerId: funnel.ownerId, 
                    type: 'NEW_LEAD', 
                    message: ``, 
                    relatedId: savedLead.id, 
                    funnelId: funnel.id, 
                    isRead: false, 
                    createdAt: new Date().toISOString(), 
                    leadName: savedLead.name, 
                    funnelName: funnel.name 
                }; 
                saveDoc('notifications', notificationData).catch(err => console.error("Notification failed:", err));
            } catch (error) { console.error("Failed to create notification:", error); }
            
            if (funnel.webhookEnabled && funnel.webhookUrl) { 
                const webhookPayload = { event: 'new_lead', lead: { id: savedLead.id, name: savedLead.name, phone: savedLead.phone, country: savedLead.country, createdAt: savedLead.createdAt }, funnel: { id: funnel.id, name: funnel.name, slug: funnel.slug } }; 
                fetch(funnel.webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(webhookPayload), mode: 'no-cors', keepalive: true }).catch(err => console.error("Webhook Failed:", err)); 
            }
            
            setView('video');
            const userAdAccount = adAccounts.find(acc => acc.ownerId === funnel?.ownerId);
            if (userAdAccount?.facebookPixelId && window.fbq) { window.fbq('track', 'Lead', { content_name: funnel.name }); }
        } catch (error: any) { 
            throw error; 
        }
    };
    
    const proceedToNextStep = useCallback(() => {
        saveVideoProgress();
        if (funnel && currentStepIndex < funnel.steps.length - 1) { 
            currentVideoWatchTimeRef.current = 0; 
            setCurrentStepIndex(prev => prev + 1); 
            setView('video'); 
        } else { 
            setView('completed'); 
        }
    }, [funnel, currentStepIndex, saveVideoProgress]);

    const handleQuizComplete = useCallback(async (answers: { [key: string]: string[] }) => {
        if (!currentLead || !funnel) return;
        const step = funnel.steps[currentStepIndex];
        if (!step) return;
        let correctCount = 0;
        const totalQuestions = step.questions.length;
        if (totalQuestions > 0) {
            step.questions.forEach(q => { const userAnswers = [...(answers[q.id] || [])].sort(); const correctAnswers = [...(q.correctAnswers || [])].sort(); if (JSON.stringify(userAnswers) === JSON.stringify(correctAnswers)) { correctCount++; } });
        }
        const score = { correct: correctCount, total: totalQuestions };
        const nextStepIndex = currentStepIndex + 1;
        const isCompleted = nextStepIndex >= funnel.steps.length;
        
        const currentWatchTime = Math.round(currentVideoWatchTimeRef.current);
        const existingWatchTimes = currentLead.progress.videoWatchTimes || {};
        const updatedWatchTimes = { ...existingWatchTimes, [step.id]: currentWatchTime };

        const updatedLead: Lead = { 
            ...currentLead, 
            lastActive: new Date().toISOString(), 
            progress: { 
                ...currentLead.progress, 
                quizAnswers: { ...(currentLead.progress.quizAnswers || {}), [step.id]: answers }, 
                videoWatchTimes: updatedWatchTimes, 
                quizScores: { ...currentLead.progress.quizScores, [step.id]: score }, 
                currentStep: nextStepIndex, 
                completed: isCompleted, 
            } 
        };
        
        try {
            const savedLead = await saveDoc('leads', updatedLead);
            setCurrentLead(savedLead);
            latestLeadStateRef.current = savedLead;
            
            if (isCompleted) { 
                setView('completed'); 
                const userAdAccount = adAccounts.find(acc => acc.ownerId === funnel?.ownerId); 
                if (userAdAccount?.facebookPixelId && window.fbq) { window.fbq('track', 'CompleteRegistration', { content_name: funnel.name }); } 
            } else { 
                proceedToNextStep(); 
            }
        } catch (error: any) { showNotification(t('saveFailed', { error: error.message }), 'error'); }
    }, [currentLead, funnel, currentStepIndex, adAccounts, saveDoc, showNotification, t, proceedToNextStep]);
    
    const handleOptionSelect = async (questionId: string, option: string) => {
        const lead = latestLeadStateRef.current;
        if (lead && funnel) {
            const stepId = funnel.steps[currentStepIndex].id;
            const currentStepAnswers = lead.progress.quizAnswers?.[stepId] || {};
            
            const newAnswers = {
                ...lead.progress.quizAnswers,
                [stepId]: {
                    ...currentStepAnswers,
                    [questionId]: [option]
                }
            };

            const updatedLead = { 
                ...lead, 
                lastActive: new Date().toISOString(), 
                progress: { 
                    ...lead.progress, 
                    quizAnswers: newAnswers 
                } 
            };
            
            setCurrentLead(updatedLead);
            latestLeadStateRef.current = updatedLead;
            
            saveDoc('leads', updatedLead).catch(console.error);
        }
    }

    const proceedAfterVideo = useCallback(() => {
        saveVideoProgress();
        const currentStep = funnel?.steps[currentStepIndex];
        if (currentStep && currentStep.questions && currentStep.questions.length > 0) { setView('quiz'); } else { handleQuizComplete({}); }
    }, [funnel, currentStepIndex, handleQuizComplete, saveVideoProgress]);

    const handleVideoEnd = useCallback(() => { 
        saveVideoProgress(); 
        proceedAfterVideo(); 
    }, [proceedAfterVideo, saveVideoProgress]);

    useEffect(() => {
        return () => {
            if (view === 'video') {
                saveVideoProgress();
            }
        };
    }, [view, saveVideoProgress]);

    useEffect(() => {
        const checkStepContent = async () => {
            if (view === 'video' && funnel && currentLead) {
                const currentStep = funnel.steps[currentStepIndex];
                if (currentStep && !currentStep.videoUrl) {
                    if (currentStep.questions && currentStep.questions.length > 0) { setView('quiz'); } else { await handleQuizComplete({}); }
                }
            }
        };
        checkStepContent();
    }, [view, currentStepIndex, funnel, currentLead, handleQuizComplete]);
    
    const handleUserCommentSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (userComment.trim()) { 
            setComments(prev => [...prev, { 
                id: Date.now(), 
                user: t('you'), 
                text: userComment,
                color: 'bg-indigo-500'
            }].slice(-15)); 
            setUserComment(''); 
            if(currentLead) { saveDoc('leads', { ...currentLead, lastActive: new Date().toISOString() }).catch(console.error); } 
        }
    };

    const handleUserReaction = (type: 'like' | 'heart' | 'fire') => {
        const id = Date.now();
        const xPos = 85 + (Math.random() * 10 - 5); 
        
        setReactions(prev => [...prev, { id, type, x: xPos, y: 0 }]);
        setTimeout(() => {
            setReactions(prev => prev.filter(r => r.id !== id));
        }, 2000);

        if(currentLead) { 
            saveDoc('leads', { ...currentLead, lastActive: new Date().toISOString() }).catch(console.error); 
        }
    };

    const formatTime = (timeInSeconds: number) => { const time = Math.round(timeInSeconds); const minutes = Math.floor(time / 60); const seconds = time % 60; return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`; };
    
    const togglePlayPause = () => {
        if (videoRef.current) {
            if (videoRef.current.paused) { 
                videoRef.current.play(); 
                if(currentLead) saveDoc('leads', { ...currentLead, lastActive: new Date().toISOString() }).catch(console.error); 
            } else { 
                videoRef.current.pause(); 
                saveVideoProgress();
            }
        }
    };
    
    const handleTimeUpdate = () => { 
        if (videoRef.current) { 
            setCurrentTime(videoRef.current.currentTime); 
            setProgress((videoRef.current.currentTime / videoRef.current.duration) * 100); 
            currentVideoWatchTimeRef.current = videoRef.current.currentTime; 
        } 
    };
    
    const handleLoadedMetadata = () => { if (videoRef.current) { setDuration(videoRef.current.duration); videoRef.current.playbackRate = playbackRate; } };
    const cyclePlaybackRate = (e: React.MouseEvent) => { e.stopPropagation(); const rates = [1, 1.25, 1.5, 2]; const nextRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length]; setPlaybackRate(nextRate); if (videoRef.current) { videoRef.current.playbackRate = nextRate; } };
    const hideControls = () => { if (isPlaying) setShowControls(false); };
    const handleMouseMove = () => { setShowControls(true); if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current); controlsTimeoutRef.current = window.setTimeout(hideControls, 3000); };

    if (isLoading || (dbLoading && !funnel)) { return <div className="flex items-center justify-center min-h-screen bg-gray-100"><div className="text-center p-10 text-gray-500">{t('loading')}</div></div>; }
    if (notFound) { return <div className="flex items-center justify-center min-h-screen bg-gray-100"><div className="text-center p-10 text-red-500 bg-white rounded-lg shadow-md"><h2 className="text-2xl font-bold mb-2">{t('error')}</h2><p>{t('funnelNotFound')}</p></div></div>; }
    if (!funnel || !owner) return null;

    const ownerSettingsData = pageCustomizationSettings.find(s => s.ownerId === funnel.ownerId) || localSettings;
    const defaultSettings: PageCustomizationSettings = {
        ownerId: funnel.ownerId, title: t('welcomeToFunnel', {funnelName: funnel.name}), description: t('leadFormDescription'), featuredText: t('defaultFeaturedText'),
        pageBackground: { type: 'solid', color1: '#f3f4f6', color2: '#f3f4f6', direction: 'to bottom' }, cardBackground: { type: 'solid', color1: '#ffffff', color2: '#ffffff', direction: 'to bottom' },
        buttonBackground: { type: 'solid', color1: '#6366f1', color2: '#6366f1', direction: 'to bottom' }, textColor: '#1f2937', buttonTextColor: '#ffffff',
        backgroundOverlayColor: '#000000', backgroundOverlayOpacity: 0, backgroundBlendMode: 'normal', facebookUrl: '', instagramUrl: '',
        logoId: undefined, backgroundImageId: undefined
    };
    const settingsToUse: PageCustomizationSettings = { ...defaultSettings, ...ownerSettingsData, pageBackground: { ...defaultSettings.pageBackground, ...ownerSettingsData?.pageBackground }, cardBackground: { ...defaultSettings.cardBackground, ...ownerSettingsData?.cardBackground }, buttonBackground: { ...defaultSettings.buttonBackground, ...ownerSettingsData?.buttonBackground }, };
    
    if (view === 'intro') { return <IntroPage settings={settingsToUse} onProceed={() => setView('capture')} owner={owner} allFunnels={funnels} currentFunnelId={funnel.id} />; }
    if (view === 'capture') { return <DynamicLeadCapturePage settings={settingsToUse} funnelName={funnel.name} leads={leads} funnelId={funnel.id} onLeadSubmit={handleLeadSubmit} />; }
    
    const chatbotInstructions = funnel.chatbotInstructions || botSettings.defaultInstructions || t('defaultChatbotInstructions');
    const fbUrl = ensureAbsoluteUrl(settingsToUse.facebookUrl);
    const igUrl = ensureAbsoluteUrl(settingsToUse.instagramUrl);

    return (
        <div className="bg-gray-100 min-h-screen p-4 md:p-8 relative">
            <div className="max-w-6xl mx-auto">
                <header className="text-center mb-8">
                    <h1 className="text-4xl font-bold text-black">{funnel.name}</h1>
                    <div className="flex flex-col items-center gap-1 mt-2">
                        <p className="text-gray-600">{t('progressStep', { step: (currentStepIndex + 1).toString() })} من {funnel.steps.length}</p>
                        {currentStep?.title && <h2 className="text-xl font-semibold text-indigo-700">{currentStep.title}</h2>}
                    </div>
                </header>

                {view === 'video' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2">
                             <div className="bg-black rounded-lg shadow-lg relative overflow-hidden flex items-center justify-center group" style={{ aspectRatio: '16 / 9' }} onMouseEnter={() => setShowControls(true)} onMouseLeave={hideControls} onMouseMove={handleMouseMove}>
                               {resolvedVideoSrc ? (
                                    <>
                                        <video 
                                            ref={videoRef} 
                                            key={resolvedVideoSrc} 
                                            src={resolvedVideoSrc} 
                                            onEnded={handleVideoEnd} 
                                            onPlay={() => setIsPlaying(true)} 
                                            onPause={() => { setIsPlaying(false); saveVideoProgress(); }} 
                                            onTimeUpdate={handleTimeUpdate} 
                                            onLoadedMetadata={handleLoadedMetadata} 
                                            onClick={togglePlayPause} 
                                            onError={() => { showNotification(t('videoLoadError'), 'error'); proceedAfterVideo(); }} 
                                            autoPlay 
                                            playsInline 
                                            className="w-full h-full object-contain"
                                        > 
                                            {t('videoTagNotSupported')} 
                                        </video>
                                        
                                        {/* Floating Reactions Layer */}
                                        <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
                                            {reactions.map(r => (
                                                <div key={r.id} className="absolute animate-float-up" style={{ left: `${r.x}%`, bottom: '100px' }}>
                                                    {r.type === 'like' ? (
                                                        <div className="drop-shadow-lg"><ThreeDLikeIcon className="w-12 h-12" /></div>
                                                    ) : r.type === 'heart' ? (
                                                        <div className="drop-shadow-lg"><ThreeDHeartIcon className="w-12 h-12" /></div>
                                                    ) : (
                                                        <div className="drop-shadow-lg"><ThreeDFireIcon className="w-12 h-12" /></div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>

                                        {/* TikTok-Style Sidebar Overlay */}
                                        <div className="absolute right-2 bottom-14 md:right-4 md:bottom-24 flex flex-col gap-4 md:gap-6 z-30 items-center">
                                            <button 
                                                onClick={() => handleUserReaction('like')} 
                                                className="group flex flex-col items-center"
                                                aria-label="Like"
                                            >
                                                <div className="p-2 rounded-full transition-transform active:scale-90 hover:scale-110 bg-black/10 backdrop-blur-[2px]">
                                                    <ThreeDLikeIcon className="w-8 h-8 md:w-10 md:h-10 drop-shadow-2xl" />
                                                </div>
                                                <span className="text-white text-[10px] md:text-xs font-bold drop-shadow-md mt-0.5">إعجاب</span>
                                            </button>

                                            <button 
                                                onClick={() => handleUserReaction('heart')} 
                                                className="group flex flex-col items-center"
                                                aria-label="Love"
                                            >
                                                <div className="p-2 rounded-full transition-transform active:scale-90 hover:scale-110 bg-black/10 backdrop-blur-[2px]">
                                                    <ThreeDHeartIcon className="w-8 h-8 md:w-10 md:h-10 drop-shadow-2xl" />
                                                </div>
                                                <span className="text-white text-[10px] md:text-xs font-bold drop-shadow-md mt-0.5">أحببته</span>
                                            </button>

                                            <button 
                                                onClick={() => handleUserReaction('fire')} 
                                                className="group flex flex-col items-center"
                                                aria-label="Fire"
                                            >
                                                <div className="p-2 rounded-full transition-transform active:scale-90 hover:scale-110 bg-black/10 backdrop-blur-[2px]">
                                                    <ThreeDFireIcon className="w-8 h-8 md:w-10 md:h-10 drop-shadow-2xl" />
                                                </div>
                                                <span className="text-white text-[10px] md:text-xs font-bold drop-shadow-md mt-0.5">نار</span>
                                            </button>
                                        </div>

                                        {/* Play/Pause Overlay */}
                                        <div className={`absolute inset-0 bg-black bg-opacity-30 flex items-center justify-center transition-opacity duration-300 ${!isPlaying || showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                                            <button onClick={togglePlayPause} className="p-4 bg-black/50 rounded-full transform transition-transform hover:scale-110 backdrop-blur-sm"> 
                                                {isPlaying ? <PauseIcon className="h-12 w-12 text-white" /> : <PlayIcon className="h-12 w-12 text-white" />} 
                                            </button>
                                        </div>

                                        {/* Bottom Controls */}
                                        <div className={`absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent transition-opacity duration-300 ${!isPlaying || showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                                            <div className="w-full bg-white/30 h-1.5 rounded-full mb-2 overflow-hidden cursor-not-allowed"> 
                                                <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${progress}%` }}></div> 
                                            </div>
                                            <div className="flex items-center justify-between text-white">
                                                <div className="flex items-center gap-4">
                                                    <button onClick={togglePlayPause}>{isPlaying ? <PauseIcon className="h-6 w-6"/> : <PlayIcon className="h-6 w-6"/>}</button>
                                                    <span className="text-sm font-mono text-shadow">{formatTime(currentTime)} / {formatTime(duration)}</span>
                                                    <button onClick={cyclePlaybackRate} className="px-2 py-1 bg-white/20 hover:bg-white/30 rounded text-xs font-bold text-white transition-colors backdrop-blur-sm" title="سرعة التشغيل"> {playbackRate}x </button>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                               ) : ( <p className="text-gray-400 p-4">{t('noVideoForStep')}</p> )}
                            </div>
                        </div>
                        
                        <div className="bg-white p-4 rounded-lg shadow-lg flex flex-col border border-gray-200 h-[500px]">
                            <h3 className="text-lg font-bold mb-2 border-b border-gray-200 pb-2 text-black">{t('liveInteraction')}</h3>
                            <div className="flex-1 overflow-y-auto space-y-3 p-2 scroll-smooth custom-scrollbar">
                                {comments.map((comment) => (
                                    <div key={comment.id} className="flex items-start gap-2 animate-fade-in-up">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs text-white font-bold flex-shrink-0 ${comment.user === t('you') ? 'bg-indigo-500' : comment.color || 'bg-gray-400'}`}>
                                            {comment.user.charAt(0)}
                                        </div>
                                        <div className="bg-gray-50 p-2 rounded-lg rounded-tl-none border border-gray-100 w-full">
                                            <p className="text-xs font-bold text-gray-800 mb-0.5">{comment.user}</p>
                                            <p className="text-sm text-gray-700 leading-tight">{comment.text}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <form onSubmit={handleUserCommentSubmit} className="mt-2 border-t pt-2">
                                <input type="text" value={userComment} onChange={(e) => setUserComment(e.target.value)} placeholder={t('yourCommentPlaceholder')} className="w-full p-3 border border-gray-300 rounded-full bg-gray-50 text-black focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all" />
                            </form>
                        </div>
                    </div>
                )}
                
                {view === 'quiz' && currentStep && currentStep.questions.length > 0 && <Quiz questions={currentStep.questions} onComplete={handleQuizComplete} onOptionSelect={handleOptionSelect} />}
                
                {view === 'completed' && (
                    <div className="text-center bg-white p-12 rounded-lg shadow-2xl max-w-3xl mx-auto border border-gray-200 animate-fade-in-up">
                        <h2 className="text-4xl font-bold text-green-500 mb-4">{t('congratsTitle')}</h2>
                        <p className="text-gray-600 text-xl mb-8">{t('congratsMessage')}</p>
                        <div className="flex flex-col md:flex-row items-center justify-center gap-4">
                            {funnel.ctaButtons.map((btn, i) => (
                                <a key={i} href={ensureAbsoluteUrl(btn.url)} target="_blank" rel="noopener noreferrer" className="w-full md:w-auto bg-purple-600 hover:bg-purple-700 text-white font-bold py-4 px-8 rounded-lg text-xl transition-transform transform hover:scale-105 shadow-lg"> {btn.label} </a>
                            ))}
                        </div>
                        {(fbUrl || igUrl) && (
                            <div className="mt-8 pt-6 border-t border-gray-200">
                                <h3 className="text-lg font-semibold text-gray-700 mb-4">{t('followUs')}</h3>
                                <div className="flex items-center justify-center gap-4">
                                    {fbUrl && ( <a href={fbUrl} target="_blank" rel="noopener noreferrer" aria-label={t('followOnFacebook')} className="p-3 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors transform hover:scale-110"> <FacebookIcon className="h-6 w-6" /> </a> )}
                                    {igUrl && ( <a href={igUrl} target="_blank" rel="noopener noreferrer" aria-label={t('followOnInstagram')} className="p-3 bg-gradient-to-br from-pink-500 to-yellow-500 text-white rounded-full hover:opacity-90 transition-opacity transform hover:scale-110"> <InstagramIcon className="h-6 w-6" /> </a> )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
            {funnel && (
                <Chatbot 
                    instructions={chatbotInstructions} 
                    provider={funnel.botProvider} 
                    apiKey={funnel.botApiKey}
                />
            )}
        </div>
    );
};

export default FunnelView;
