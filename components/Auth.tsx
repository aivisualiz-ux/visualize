
import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import { supabase } from '../services/supabaseClient';
import { User, Funnel, Lead, GeneralSettings, BotSettings, MonitoredPost, CommentLog, IntegrationSettings, AdAccount, PageCustomizationSettings, LoginPageSettings, Notification, HomePageSettings, HomePageBotSettings, SalesFunnel, Order, LocalizedString, LocalizedStringArray, DashboardStats } from '../types';
import { useNotification } from '../contexts/NotificationContext';
import { useLanguage } from '../i18n/LanguageContext';

// --- HELPER FUNCTIONS FOR CASE CONVERSION ---
export const toCamel = (s: string) => {
  return s.replace(/([-_][a-z])/ig, ($1) => {
    return $1.toUpperCase()
      .replace('-', '')
      .replace('_', '');
  });
};

export const toSnake = (s: string) => {
  return s.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
};

export const mapObjectKeys = (obj: any, mapper: (key: string) => string): any => {
    if (Array.isArray(obj)) {
        return obj.map(v => mapObjectKeys(v, mapper));
    }
    if (obj !== null && typeof obj === 'object' && !(obj instanceof Date)) {
        return Object.keys(obj).reduce((acc, key) => {
            const newKey = mapper(key);
            const value = obj[key];
            if (value !== undefined) {
                (acc as any)[newKey] = mapObjectKeys(value, mapper);
            }
            return acc;
        }, {} as any);
    }
    return obj;
};

// --- FILE STORAGE ---
export const uploadFile = (
    file: File, 
    path: string,
    onProgress?: (progress: number) => void,
    bucket: 'images' | 'videos' = 'videos'
): Promise<string> => {
    return new Promise(async (resolve, reject) => {
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
            const filePath = `${path}${fileName}`;

            // 50MB limit check to align with typical Supabase server limits
            if (file.size > 50 * 1024 * 1024) {
                reject(new Error('File size exceeds the 50MB limit. Please compress your video or upgrade your Supabase plan.'));
                return;
            }

            const { data, error } = await supabase.storage
                .from(bucket)
                .upload(filePath, file, {
                    cacheControl: '3600',
                    upsert: false
                });

            if (error) throw error;
            
            if (onProgress) onProgress(100);

            const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(filePath);
            resolve(publicUrl);
        } catch (error: any) {
            console.error("Supabase upload failed:", error);
            
            let errorMessage = 'Unknown upload error occurred.';
            
            if (error) {
                // Handle Error Object or Supabase Error structure
                const msg = error.message || error.error_description || String(error);
                
                if (msg.includes('The object exceeded the maximum allowed size') || msg.includes('EntityTooLarge')) {
                    errorMessage = 'File size exceeds the server limit (Max 50MB).';
                } else if (msg.includes('Failed to fetch')) {
                    errorMessage = 'Network error: Upload failed. Please check your connection or try a smaller file.';
                } else {
                    errorMessage = msg;
                }
            }
            
            reject(new Error(errorMessage));
        }
    });
};

export const deleteFileByUrl = async (url: string): Promise<void> => {
    try {
        if (!url || url.startsWith('idb://')) return;

        const urlObj = new URL(url);
        const pathParts = urlObj.pathname.split('/');
        const bucketIndex = pathParts.indexOf('public');
        if (bucketIndex === -1) return;
        
        const bucket = pathParts[bucketIndex + 1];
        const path = pathParts.slice(bucketIndex + 2).join('/');

        const { error } = await supabase.storage.from(bucket).remove([path]);
        if (error) throw error;
    } catch (error) {
        console.error("Delete file error:", error);
    }
};

interface DbContextType {
    users: User[];
    funnels: Funnel[];
    leads: Lead[];
    generalSettings: GeneralSettings;
    adAccounts: AdAccount[];
    botSettings: BotSettings;
    monitoredPosts: MonitoredPost[];
    commentLogs: CommentLog[];
    integrationSettings: IntegrationSettings;
    pageCustomizationSettings: PageCustomizationSettings[];
    loginPageSettings: LoginPageSettings;
    homePageSettings: HomePageSettings;
    homePageBotSettings: HomePageBotSettings;
    notifications: Notification[];
    salesFunnels: SalesFunnel[];
    orders: Order[];
    dashboardStats: DashboardStats;
    
    saveDoc: (tableName: string, data: any) => Promise<any>;
    deleteDoc: (tableName: string, id: string) => Promise<void>;
    loading: boolean;
    saveUsers: (newUsers: User[]) => Promise<void>;
    markNotificationsAsRead: (notificationIds: string[]) => Promise<void>;
    saveIntegrationSettings: (settings: IntegrationSettings) => Promise<void>;
    saveGeneralSettings: (settings: GeneralSettings) => Promise<void>;
    updateCurrentUser: (updatedData: Partial<User>) => Promise<void>;
}

const DbContext = createContext<DbContextType | null>(null);
export const useDb = () => {
    const context = useContext(DbContext);
    if (!context) throw new Error('useDb must be used within an AuthProvider');
    return context;
};

export type LoginResult = {
    status: 'SUCCESS' | 'ERROR';
    message?: string;
};
export interface AuthContextType {
    user: User | null;
    loading: boolean;
    dbSetupCorrect: boolean;
    login: (email: string, password: string) => Promise<LoginResult>;
    logout: () => Promise<void>;
    signup: (email: string, password: string, userData: Partial<Omit<User, 'id' | 'createdAt'>>) => Promise<LoginResult>;
    addUser: (email: string, password: string, userData: Partial<Omit<User, 'id' | 'createdAt'>>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
};

// Default initial states for singleton settings objects
const defaultLS: LocalizedString = { ar: '', en: '', ku: '', tr: '' };
// const defaultLSA: LocalizedStringArray = { ar: [], en: [], ku: [], tr: [] };

const initialGeneralSettings: GeneralSettings = { facebookAppId: '', introVideoId: '' };
const initialLoginPageSettings: LoginPageSettings = { backgroundOverlayOpacity: 0.5 };
const initialIntegrationSettings: IntegrationSettings = {
    facebook: { connected: false, userName: '', userId: '', availablePages: [], selectedPages: [] },
    instagram: { connected: false, userName: '', businessAccountId: '' },
    tiktok: { connected: false, userName: '', accessToken: '' },
};
// Flattened initial state for BotSettings
const initialBotSettings: BotSettings = { provider: 'none', googleApiKey: '', openaiApiKey: '', deepsearchApiKey: '', defaultInstructions: '', ownerId: '' };

const initialHomePageSettings: HomePageSettings = { 
    heroTitle: {
        ar: "حول زوارك إلى عملاء دائمين مع الذكاء الاصطناعي",
        en: "Turn Visitors into Loyal Customers with AI",
        ku: "Ziyaretvanên xwe veguherînin mişteriyên domdar bi AI",
        tr: "Yapay Zeka ile Ziyaretçilerinizi Sadık Müşterilere Dönüştürün"
    },
    heroSubtitle: {
        ar: "منصة متكاملة لأتمتة المبيعات، الرد الآلي على التعليقات، وبناء مسارات البيع الذكية. دع النظام يعمل من أجلك 24/7 وحقق نمواً غير مسبوق في أرباحك.",
        en: "An all-in-one platform for sales automation, auto-replies, and smart sales funnels. Let the system work for you 24/7 and achieve unprecedented growth in your profits.",
        ku: "Platformek yekgirtî ji bo otomatîkkirina firotanê, bersivên xweser, û rêyên firotanê yên biaqil. Bila pergal 24/7 ji bo we bixebite û mezinbûnek bêhempa bi dest bixe.",
        tr: "Satış otomasyonu, otomatik yanıtlar ve akıllı satış hunileri için hepsi bir arada platform. Sistemin sizin için 7/24 çalışmasına izin verin ve kârınızda benzeri görülmemiş bir büyüme elde edin."
    },
    heroButtonText: {
        ar: "استفسر عن خططنا",
        en: "Inquire About Plans",
        ku: "Derbarê Planan Bipirse",
        tr: "Planlar Hakkında Bilgi Al"
    },
    trustedByTitle: {
        ar: "موثوق من قبل أكثر من 500 شركة رائدة",
        en: "Trusted by over 500 leading companies",
        ku: "Ji hêla zêdetirî 500 pargîdaniyên pêşeng ve tê bawer kirin",
        tr: "500'den fazla lider şirket tarafından güvenilmektedir"
    },
    trustedByLogos: [
        { id: 'l1', name: 'Company 1', logoUrl: 'https://via.placeholder.com/150x50?text=Logo+1' },
        { id: 'l2', name: 'Company 2', logoUrl: 'https://via.placeholder.com/150x50?text=Logo+2' },
        { id: 'l3', name: 'Company 3', logoUrl: 'https://via.placeholder.com/150x50?text=Logo+3' },
        { id: 'l4', name: 'Company 4', logoUrl: 'https://via.placeholder.com/150x50?text=Logo+4' },
    ],
    mapTitle: defaultLS, mapSubtitle: defaultLS, mapLocations: [], 
    aboutTitle: {
        ar: "لماذا Smart AI Automation؟",
        en: "Why Smart AI Automation?",
        ku: "Çima Smart AI Automation?",
        tr: "Neden Smart AI Automation?"
    },
    aboutDescription: {
        ar: "نحن نجمع بين قوة الذكاء الاصطناعي وأدوات التسويق الحديثة لنقدم لك حلاً شاملاً يلغي الحاجة إلى فريق عمل كبير. نظامنا يقوم بالمحادثة، البيع، والمتابعة تلقائياً، مما يمنحك الحرية للتركيز على تطوير عملك.",
        en: "We combine the power of AI with modern marketing tools to offer you a comprehensive solution that eliminates the need for a large team. Our system chats, sells, and follows up automatically, giving you the freedom to focus on growing your business.",
        ku: "Em hêza AI bi amûrên kirrûbirra nûjen re dikin yek da ku çareseriyek berfireh pêşkêşî we bikin ku hewcedariya tîmek mezin ji holê radike. Pergala me bixweber diaxive, difiroşe û dişopîne.",
        tr: "Büyük bir ekibe duyulan ihtiyacı ortadan kaldıran kapsamlı bir çözüm sunmak için yapay zekanın gücünü modern pazarlama araçlarıyla birleştiriyoruz. Sistemimiz otomatik olarak sohbet eder, satış yapar ve takip eder."
    },
    whyUsTitle: defaultLS, whyUsSubtitle: defaultLS, whyUsBenefits: [], 
    featuresTitle: {
        ar: "ميزات تجعلنا الأفضل",
        en: "Features That Make Us The Best",
        ku: "Taybetmendiyên Ku Me Dikine Baştirîn",
        tr: "Bizi En İyi Yapan Özellikler"
    },
    features: [
        {
            id: 'f1',
            icon: 'LinkIcon',
            title: { ar: 'مسارات مبيعات ذكية', en: 'Smart Sales Funnels', ku: 'Rêyên Firotanê yên Biaqil', tr: 'Akıllı Satış Hunileri' },
            description: { 
                ar: 'صمم صفحات هبوط احترافية ومسارات تحويل توجه العميل من الزيارة إلى الشراء بخطوات بسيطة.', 
                en: 'Design professional landing pages and conversion funnels that guide the customer from visit to purchase in simple steps.',
                ku: 'Rûpelên daketinê yên profesyonel û rêyên veguherînê sêwirînin ku xerîdar ji serdanê berbi kirînê ve bi gavên hêsan rêber dikin.',
                tr: 'Müşteriyi ziyaretten satın almaya basit adımlarla yönlendiren profesyonel açılış sayfaları ve dönüşüm hunileri tasarlayın.'
            }
        },
        {
            id: 'f2',
            icon: 'BotIcon',
            title: { ar: 'مساعد ذكي 24/7', en: '24/7 AI Assistant', ku: 'Alîkarê AI 24/7', tr: '7/24 Yapay Zeka Asistanı' },
            description: {
                ar: 'بوت مدعوم بالذكاء الاصطناعي يجيب على استفسارات العملاء، يجمع البيانات، ويغلق الصفقات نيابة عنك.',
                en: 'AI-powered bot that answers customer queries, collects data, and closes deals on your behalf.',
                ku: 'Botek bi hêza AI ku bersiva pirsên xerîdar dide, daneyan kom dike, û li ser navê we peymanan digire.',
                tr: 'Müşteri sorularını yanıtlayan, veri toplayan ve sizin adınıza anlaşmaları kapatan yapay zeka destekli bot.'
            }
        },
        {
            id: 'f3',
            icon: 'SmartReplyIcon',
            title: { ar: 'رد آلي فوري', en: 'Instant Auto-Reply', ku: 'Bersiva Xweser a Lezgîn', tr: 'Anında Otomatik Yanıt' },
            description: {
                ar: 'لا تفوت أي تعليق! نظامنا يرد تلقائياً على تعليقات فيسبوك وإنستغرام ويرسل رسائل خاصة للعملاء.',
                en: 'Never miss a comment! Our system automatically replies to Facebook & Instagram comments and sends private messages.',
                ku: 'Tu şîroveyek ji dest nede! Pergala me bixweber bersiva şîroveyên Facebook & Instagram dide û peyamên taybet dişîne.',
                tr: 'Hiçbir yorumu kaçırmayın! Sistemimiz Facebook ve Instagram yorumlarına otomatik olarak yanıt verir ve özel mesajlar gönderir.'
            }
        },
        {
            id: 'f4',
            icon: 'ChartBarIcon',
            title: { ar: 'تحليلات دقيقة', en: 'Precise Analytics', ku: 'Analîzên Hûr', tr: 'Hassas Analitik' },
            description: {
                ar: 'لوحة تحكم شاملة تمنحك رؤية واضحة لعدد الزوار، المبيعات، ومعدلات التحويل لاتخاذ قرارات مدروسة.',
                en: 'A comprehensive dashboard giving you clear visibility on visitors, sales, and conversion rates to make informed decisions.',
                ku: 'Panelek berfireh ku dîtina zelal li ser serdanvan, firotan, û rêjeyên veguherînê dide we da ku hûn biryarên zanyar bidin.',
                tr: 'Bilinçli kararlar vermeniz için ziyaretçiler, satışlar ve dönüşüm oranları hakkında net bir görünürlük sağlayan kapsamlı bir gösterge paneli.'
            }
        }
    ], 
    howItWorksTitle: {
        ar: "كيف يعمل النظام؟",
        en: "How It Works?",
        ku: "Pergal Çawa Kar Dike?",
        tr: "Sistem Nasıl Çalışır?"
    },
    howItWorksSubtitle: {
        ar: "ثلاث خطوات بسيطة تفصلك عن تحويل عملك بالكامل",
        en: "Three simple steps separate you from transforming your entire business",
        ku: "Sê gavên hêsan we ji veguherîna tevahiya karsaziya we vediqetînin",
        tr: "İşinizi tamamen dönüştürmekten sizi ayıran üç basit adım"
    },
    howItWorksSteps: [
        {
            id: 's1',
            icon: 'LinkIcon',
            title: { ar: 'اربط حساباتك', en: 'Connect Accounts', ku: 'Hesaban Girêbide', tr: 'Hesapları Bağla' },
            description: {
                ar: 'قم بربط صفحاتك على فيسبوك وإنستغرام وحساباتك الإعلانية بنقرة واحدة.',
                en: 'Connect your Facebook and Instagram pages and ad accounts with one click.',
                ku: 'Rûpelên xwe yên Facebook û Instagram û hesabên reklamê bi yek klîk ve girêbidin.',
                tr: 'Facebook ve Instagram sayfalarınızı ve reklam hesaplarınızı tek tıkla bağlayın.'
            }
        },
        {
            id: 's2',
            icon: 'TemplateIcon',
            title: { ar: 'ابنِ مسارك', en: 'Build Your Funnel', ku: 'Rêya Xwe Ava Bike', tr: 'Huninizi Oluşturun' },
            description: {
                ar: 'استخدم أدواتنا السهلة لإنشاء مسار مبيعات وتفعيل البوت الذكي.',
                en: 'Use our easy tools to create a sales funnel and activate the smart bot.',
                ku: 'Amûrên me yên hêsan bikar bînin da ku rêyek firotanê biafirînin û bota biaqil çalak bikin.',
                tr: 'Satış hunisi oluşturmak ve akıllı botu etkinleştirmek için kolay araçlarımızı kullanın.'
            }
        },
        {
            id: 's3',
            icon: 'RocketIcon',
            title: { ar: 'أطلق واستمتع', en: 'Launch & Enjoy', ku: 'Destpê Bike & Kêfê Bike', tr: 'Başlat ve Keyfini Çıkar' },
            description: {
                ar: 'ابدأ الحملة ودع النظام يتولى المحادثات والمبيعات بينما تراقب النتائج.',
                en: 'Start the campaign and let the system handle chats and sales while you watch the results.',
                ku: 'Kampanyayê bidin destpêkirin û bila pergal sohbet û firotanê birêve bibe dema ku hûn encaman temaşe dikin.',
                tr: 'Kampanyayı başlatın ve siz sonuçları izlerken sistemin sohbetleri ve satışları halletmesine izin verin.'
            }
        }
    ], 
    dashboardPreviewTitle: {
        ar: "تحكم كامل في عملك",
        en: "Full Control Over Your Business",
        ku: "Kontrola Temam Li Ser Karsaziya We",
        tr: "İşiniz Üzerinde Tam Kontrol"
    },
    dashboardPreviewSubtitle: {
        ar: "واجهة مستخدم سهلة وقوية تضع كل الأدوات التي تحتاجها بين يديك.",
        en: "An easy and powerful user interface puts all the tools you need in your hands.",
        ku: "Navgînek bikarhêner a hêsan û bihêz hemî amûrên ku hûn hewce ne di destên we de dihêle.",
        tr: "Kolay ve güçlü bir kullanıcı arayüzü, ihtiyacınız olan tüm araçları ellerinize verir."
    },
    dashboardPreviewImageId: 'https://via.placeholder.com/1200x800?text=Dashboard+Preview', 
    testimonialsTitle: {
        ar: "ماذا يقول عملاؤنا؟",
        en: "What Our Clients Say?",
        ku: "Xerîdarên Me Çi Dibêjin?",
        tr: "Müşterilerimiz Ne Diyor?"
    },
    testimonials: [
        {
            id: 't1',
            avatarUrl: 'https://i.pravatar.cc/150?img=11',
            name: { ar: 'أحمد العلي', en: 'Ahmed Al-Ali', ku: 'Ehmed El-Elî', tr: 'Ahmet Ali' },
            role: { ar: 'صاحب متجر إلكتروني', en: 'E-commerce Owner', ku: 'Xwediyê Firotgeha Serhêl', tr: 'E-ticaret Sahibi' },
            quote: {
                ar: 'هذا النظام غير حياتي! زادت مبيعاتي بنسبة 300% في الشهر الأول فقط بفضل الرد الآلي.',
                en: 'This system changed my life! My sales increased by 300% in the first month just thanks to auto-reply.',
                ku: 'Vê pergalê jiyana min guherand! Firotana min di meha yekem de tenê bi saya bersiva xweser %300 zêde bû.',
                tr: 'Bu sistem hayatımı değiştirdi! Sadece otomatik yanıt sayesinde ilk ayda satışlarım %300 arttı.'
            }
        },
        {
            id: 't2',
            avatarUrl: 'https://i.pravatar.cc/150?img=5',
            name: { ar: 'سارة محمد', en: 'Sarah Mohamed', ku: 'Sara Mihemed', tr: 'Sara Mehmet' },
            role: { ar: 'مسوقة رقمية', en: 'Digital Marketer', ku: 'Kirrûbirra Dîjîtal', tr: 'Dijital Pazarlamacı' },
            quote: {
                ar: 'أفضل استثمار قمت به. السهولة في بناء المسارات والربط مع فيسبوك مذهلة.',
                en: 'The best investment I ever made. The ease of building funnels and connecting with Facebook is amazing.',
                ku: 'Baştirîn veberhênana ku min kiriye. Hêsaniya avakirina rêyan û girêdana bi Facebookê re ecêb e.',
                tr: 'Yaptığım en iyi yatırım. Huni oluşturma ve Facebook ile bağlantı kurma kolaylığı harika.'
            }
        }
    ], 
    pricingTitle: {
        ar: "خطط تناسب الجميع",
        en: "Plans for Everyone",
        ku: "Planên Ji Bo Her Kesî",
        tr: "Herkes İçin Planlar"
    },
    pricingSubtitle: {
        ar: "اختر الخطة التي تناسب حجم عملك وابدأ رحلة النجاح.",
        en: "Choose the plan that fits your business size and start your journey to success.",
        ku: "Plana ku li gorî mezinahiya karsaziya we tê hilbijêrin û dest bi rêwîtiya serkeftinê bikin.",
        tr: "İşletmenizin boyutuna uygun planı seçin ve başarı yolculuğunuza başlayın."
    },
    pricingPlans: [
        {
            id: 'p1',
            name: { ar: 'البداية', en: 'Starter', ku: 'Destpêk', tr: 'Başlangıç' },
            price: { ar: '$29', en: '$29', ku: '$29', tr: '$29' },
            frequency: { ar: '/ شهرياً', en: '/ month', ku: '/ meh', tr: '/ ay' },
            features: {
                ar: ['مسار واحد', 'بوت أساسي', '1000 عميل محتمل'],
                en: ['1 Funnel', 'Basic Bot', '1000 Leads'],
                ku: ['1 Rê', 'Bota Bingehîn', '1000 Xerîdar'],
                tr: ['1 Huni', 'Temel Bot', '1000 Aday']
            },
            isRecommended: false
        },
        {
            id: 'p2',
            name: { ar: 'المحترف', en: 'Pro', ku: 'Profesyonel', tr: 'Profesyonel' },
            price: { ar: '$79', en: '$79', ku: '$79', tr: '$79' },
            frequency: { ar: '/ شهرياً', en: '/ month', ku: '/ meh', tr: '/ ay' },
            features: {
                ar: ['مسارات غير محدودة', 'ذكاء اصطناعي متقدم', 'رد آلي شامل', 'أولوية الدعم'],
                en: ['Unlimited Funnels', 'Advanced AI', 'Full Auto-Reply', 'Priority Support'],
                ku: ['Rêyên Bêsînor', 'AI Pêşkeftî', 'Bersiva Xweser a Tam', 'Piştgiriya Pêşîn'],
                tr: ['Sınırsız Huni', 'Gelişmiş YZ', 'Tam Otomatik Yanıt', 'Öncelikli Destek']
            },
            isRecommended: true
        },
        {
            id: 'p3',
            name: { ar: 'الشركات', en: 'Enterprise', ku: 'Pargîdanî', tr: 'Kurumsal' },
            price: { ar: '$199', en: '$199', ku: '$199', tr: '$199' },
            frequency: { ar: '/ شهرياً', en: '/ month', ku: '/ meh', tr: '/ ay' },
            features: {
                ar: ['كل مميزات المحترف', 'API خاص', 'تدريب للفريق', 'مدير حساب خاص'],
                en: ['All Pro Features', 'Custom API', 'Team Training', 'Dedicated Manager'],
                ku: ['Hemû Taybetmendiyên Pro', 'API Taybet', 'Perwerdehiya Tîmê', 'Rêveberê Taybet'],
                tr: ['Tüm Pro Özellikler', 'Özel API', 'Ekip Eğitimi', 'Özel Yönetici']
            },
            isRecommended: false
        }
    ], 
    faqTitle: {
        ar: "الأسئلة الشائعة",
        en: "Frequently Asked Questions",
        ku: "Pirsên Pir Têne Pirsîn",
        tr: "Sıkça Sorulan Sorular"
    },
    faqItems: [
        {
            id: 'q1',
            question: { ar: 'هل أحتاج لخبرة برمجية؟', en: 'Do I need coding experience?', ku: 'Ma ez hewceyê ezmûna kodkirinê me?', tr: 'Kodlama deneyimine ihtiyacım var mı?' },
            answer: { 
                ar: 'كلا، النظام مصمم ليكون سهل الاستخدام بالكامل بدون كتابة أي كود.',
                en: 'No, the system is designed to be completely user-friendly without writing any code.',
                ku: 'Na, pergal hatiye sêwirandin ku bi tevahî bikarhêner-dost be bêyî nivîsandina tu kodê.',
                tr: 'Hayır, sistem hiç kod yazmadan tamamen kullanıcı dostu olacak şekilde tasarlanmıştır.'
            }
        },
        {
            id: 'q2',
            question: { ar: 'هل يمكنني تجربة النظام؟', en: 'Can I try the system?', ku: 'Ma ez dikarim pergalê biceribînim?', tr: 'Sistemi deneyebilir miyim?' },
            answer: {
                ar: 'نعم، تواصل معنا عبر واتساب للحصول على عرض توضيحي وتجربة مجانية.',
                en: 'Yes, contact us via WhatsApp to get a demo and a free trial.',
                ku: 'Erê, bi me re bi rêya WhatsApp têkilî daynin da ku demo û ceribandina belaş bistînin.',
                tr: 'Evet, bir demo ve ücretsiz deneme almak için WhatsApp üzerinden bizimle iletişime geçin.'
            }
        }
    ], 
    contactTitle: {
        ar: "هل لديك أسئلة أخرى؟",
        en: "Have more questions?",
        ku: "Pirsên we yên din hene?",
        tr: "Başka sorularınız mı var?"
    },
    contactSubtitle: {
        ar: "فريقنا جاهز للإجابة على استفساراتك ومساعدتك في البدء.",
        en: "Our team is ready to answer your queries and help you get started.",
        ku: "Tîma me amade ye ku bersiva pirsên we bide û ji we re bibe alîkar ku hûn dest pê bikin.",
        tr: "Ekibimiz sorularınızı yanıtlamaya ve başlamanıza yardımcı olmaya hazır."
    },
    contactButtonText: {
        ar: "تواصل معنا عبر واتساب",
        en: "Contact via WhatsApp",
        ku: "Bi WhatsApp Têkilî Daynin",
        tr: "WhatsApp ile İletişime Geçin"
    }
};
const initialHomePageBotSettings: HomePageBotSettings = { 
    isEnabled: false, 
    name: defaultLS, 
    welcomeMessage: defaultLS, 
    apiProvider: 'gemini', 
    geminiInstructions: defaultLS, 
    openaiInstructions: defaultLS, 
    deepsearchInstructions: defaultLS, 
    geminiApiKey: '', openaiApiKey: '', deepsearchApiKey: '', customApiUrl: '', customApiAuthKey: ''
};


export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [dbLoading, setDbLoading] = useState(true);
    
    const [users, setUsers] = useState<User[]>([]);
    const [funnels, setFunnels] = useState<Funnel[]>([]);
    const [leads, setLeads] = useState<Lead[]>([]);
    const [salesFunnels, setSalesFunnels] = useState<SalesFunnel[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [adAccounts, setAdAccounts] = useState<AdAccount[]>([]);
    const [monitoredPosts, setMonitoredPosts] = useState<MonitoredPost[]>([]);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [pageCustomizationSettings, setPageCustomizationSettings] = useState<PageCustomizationSettings[]>([]);
    const [generalSettings, setGeneralSettingsState] = useState<GeneralSettings>(initialGeneralSettings);
    const [loginPageSettings, setLoginPageSettings] = useState<LoginPageSettings>(initialLoginPageSettings);
    const [homePageSettings, setHomePageSettings] = useState<HomePageSettings>(initialHomePageSettings);
    const [homePageBotSettings, setHomePageBotSettings] = useState<HomePageBotSettings>(initialHomePageBotSettings);
    const [integrationSettings, setIntegrationSettingsState] = useState<IntegrationSettings>(initialIntegrationSettings);
    const [botSettings, setBotSettingsState] = useState<BotSettings>(initialBotSettings);
    const [dashboardStats, setDashboardStats] = useState<DashboardStats>({ totalLeads: 0, totalOrders: 0, totalSalesValue: 0 });

    const { showNotification } = useNotification();
    const { t } = useLanguage();

    const fetchOrCreateProfile = async (sessionUser: any) => {
        try {
            const { data: profile } = await supabase.from('profiles').select('*').eq('id', sessionUser.id).maybeSingle();
            if (profile) return mapObjectKeys(profile, toCamel);

            const { count } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
            const isFirst = (count === 0);
            const newProfile = {
                id: sessionUser.id, username: sessionUser.email,
                role: isFirst ? 'SUPER_ADMIN' : 'REGULAR_ADMIN',
                subscription_start_date: new Date().toISOString(),
                subscription_end_date: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString(),
                permissions: []
            };
            const { data: insertedProfile, error: insertError } = await supabase.from('profiles').insert(newProfile).select().single();
            if (insertError) throw insertError;
            return mapObjectKeys(insertedProfile, toCamel);
        } catch (e) {
            console.error("Fetch or create profile error:", e);
            return null;
        }
    };

    const loadData = useCallback(async () => {
        setDbLoading(true);
        const { data: { user: authUser } } = await supabase.auth.getUser();
        
        let currentUser: User | null = null;
        if (authUser) {
            currentUser = await fetchOrCreateProfile(authUser);
            setUser(currentUser);
        }

        // Performance Fix: Unblock app navigation immediately after knowing the user
        setLoading(false);

        if (!currentUser) {
            setDbLoading(false);
            return;
        }
        
        const isSuperAdmin = currentUser.role === 'SUPER_ADMIN';
        const userId = currentUser.id;

        const mapToCamel = (data: any) => mapObjectKeys(data, toCamel);
        const mapArrayToCamel = (data: any[]) => data ? data.map(mapToCamel) : [];

        try {
            // --- OPTIMIZED STAGED LOADING ---
            
            // Stage 1: Fetch Funnels first to get IDs for filtering leads
            // Increased limit to 100 to handle reasonable production data
            let funnelsQuery = supabase.from('funnels').select('*').limit(100);
            if (!isSuperAdmin) {
                funnelsQuery = funnelsQuery.eq('owner_id', userId);
            }
            const { data: funnelsData, error: funnelsError } = await funnelsQuery;
            if (funnelsError) throw funnelsError;
            
            const fetchedFunnels = mapArrayToCamel(funnelsData || []);
            const myFunnelIds = fetchedFunnels.map((f: any) => f.id);
            setFunnels(fetchedFunnels);

            // Stage 2: Parallel Fetch for everything else, using specific filters
            
            let salesFunnelsQuery = supabase.from('sales_funnels').select('*').limit(100);
            let adAccountsQuery = supabase.from('ad_accounts').select('*');
            let pageSettingsQuery = supabase.from('page_customization_settings').select('*');
            let botSettingsQuery = supabase.from('bot_settings').select('*');
            
            // Optimized Leads Query: Only fetch leads belonging to user's funnels
            let leadsQuery = supabase.from('leads').select('*').order('created_at', { ascending: false }).limit(100);
            let ordersQuery = supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
            let notifQuery = supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50);
            let postsQuery = supabase.from('monitored_posts').select('*').limit(50);

            if (!isSuperAdmin) {
                salesFunnelsQuery = salesFunnelsQuery.eq('owner_id', userId);
                adAccountsQuery = adAccountsQuery.eq('owner_id', userId);
                pageSettingsQuery = pageSettingsQuery.eq('owner_id', userId);
                botSettingsQuery = botSettingsQuery.eq('owner_id', userId);
                
                // Critical Optimization: Filter leads by Funnel IDs server-side
                if (myFunnelIds.length > 0) {
                    leadsQuery = leadsQuery.in('funnel_id', myFunnelIds);
                } else {
                    // If user has no funnels, they have no leads. Return empty result efficiently.
                    leadsQuery = leadsQuery.eq('id', '00000000-0000-0000-0000-000000000000'); 
                }
                
                ordersQuery = ordersQuery.eq('owner_id', userId);
                notifQuery = notifQuery.eq('owner_id', userId);
            }

            let profilesQuery;
            if (isSuperAdmin) {
                profilesQuery = supabase.from('profiles').select('*');
            } else {
                profilesQuery = supabase.from('profiles').select('*').eq('id', userId);
            }

            // Parallel execution of remaining queries
            const promises: Promise<any>[] = [
                profilesQuery, 
                // funnelsQuery removed, already fetched
                salesFunnelsQuery,
                adAccountsQuery,
                pageSettingsQuery,
                supabase.from('general_settings').select('*').maybeSingle(),
                supabase.from('login_page_settings').select('*').maybeSingle(),
                supabase.from('home_page_settings').select('*').maybeSingle(),
                supabase.from('home_page_bot_settings').select('*').maybeSingle(),
                supabase.from('integration_settings').select('*').maybeSingle(),
                leadsQuery, 
                ordersQuery, 
                notifQuery,
                postsQuery,
                botSettingsQuery.maybeSingle()
            ];

            // Simplified stats fetching (can be optimized further with RPC)
            let leadsCountQuery = supabase.from('leads').select('*', { count: 'exact', head: true });
            let ordersCountQuery = supabase.from('orders').select('*', { count: 'exact', head: true });
            
            if (!isSuperAdmin) {
                 if (myFunnelIds.length > 0) {
                    leadsCountQuery = leadsCountQuery.in('funnel_id', myFunnelIds);
                 } else {
                    leadsCountQuery = leadsCountQuery.eq('id', '00000000-0000-0000-0000-000000000000');
                 }
                 ordersCountQuery = ordersCountQuery.eq('owner_id', userId);
            }

            const countPromises = [
                leadsCountQuery,
                ordersCountQuery
            ];

            const results = await Promise.all(promises);
            const countResults = await Promise.all(countPromises);

            const [
                { data: usersData }, { data: salesData },
                { data: adsData }, { data: pageCustData },
                { data: genSetData }, { data: loginSetData }, { data: homeSetData },
                { data: homeBotData }, { data: intSetData }, 
                { data: leadsData }, { data: ordersData }, { data: notifData }, 
                { data: postsData }, { data: botSetData }
            ] = results;

            setUsers(mapArrayToCamel(usersData || []));
            // setFunnels is already done
            setSalesFunnels(mapArrayToCamel(salesData || []));
            setAdAccounts(mapArrayToCamel(adsData || []));
            setPageCustomizationSettings(mapArrayToCamel(pageCustData || []));
            
            setGeneralSettingsState(genSetData ? mapToCamel(genSetData) : initialGeneralSettings);
            setLoginPageSettings(loginSetData ? mapToCamel(loginSetData) : initialLoginPageSettings);
            setHomePageSettings(homeSetData ? mapToCamel(homeSetData) : initialHomePageSettings);
            setHomePageBotSettings(homeBotData ? mapToCamel(homeBotData) : initialHomePageBotSettings);
            setIntegrationSettingsState(intSetData ? mapToCamel(intSetData) : initialIntegrationSettings);
            
            setLeads(mapArrayToCamel(leadsData || [])); // Directly use fetched leads, they are already filtered
            setOrders(mapArrayToCamel(ordersData || []));
            setNotifications(mapArrayToCamel(notifData || []));
            setMonitoredPosts(mapArrayToCamel(postsData || []));
            setBotSettingsState(botSetData ? mapToCamel(botSetData) : initialBotSettings);

            // Update Stats
            let totalLeadsCount = countResults[0].count || 0;
            let totalOrdersCount = countResults[1].count || 0;
            
            const fetchedOrders = mapArrayToCamel(ordersData || []);
            const currentSalesValue = fetchedOrders.reduce((sum: number, o: any) => sum + (o.totalPrice || 0), 0);

            setDashboardStats({
                totalLeads: totalLeadsCount,
                totalOrders: totalOrdersCount,
                totalSalesValue: currentSalesValue 
            });

        } catch (error) {
            console.error("Error loading data:", error);
        } finally {
            setDbLoading(false);
        }
    }, []);

    const logout = useCallback(async () => {
        await supabase.auth.signOut();
        setUser(null);
        localStorage.removeItem('site_session_id');
    }, []);

    useEffect(() => {
        const checkSession = async () => {
            try {
                const { data: { session }, error } = await supabase.auth.getSession();
                if (error) throw error;
                
                if (session?.user) {
                    // Just set loading state, loadData will handle the profile fetch/create
                    await loadData();
                } else {
                    setLoading(false);
                    setDbLoading(false);
                }
            } catch (error) {
                console.error("Error checking session:", error);
                setUser(null);
                setLoading(false);
            }
        };
        checkSession();
        const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, session) => {
             if (session?.user) {
                loadData();
            } else {
                setUser(null);
                setDbLoading(false);
            }
        });

        const funnelChannel = supabase
            .channel('public:funnels')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'funnels' },
                (payload) => {
                    const handleRecord = (record: any) => {
                        const newFunnel = mapObjectKeys(record, toCamel);
                        setFunnels(prev => {
                            const index = prev.findIndex(f => f.id === newFunnel.id);
                            if (index !== -1) {
                                const updatedFunnels = [...prev];
                                updatedFunnels[index] = newFunnel;
                                return updatedFunnels;
                            } else {
                                return [...prev, newFunnel];
                            }
                        });
                    };

                    if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                        handleRecord(payload.new);
                    } else if (payload.eventType === 'DELETE') {
                        const oldId = (payload.old as any)?.id;
                        if(oldId) {
                            setFunnels(prev => prev.filter(f => f.id !== oldId));
                        }
                    }
                }
            )
            .subscribe();

        return () => {
            authListener.subscription.unsubscribe();
            supabase.removeChannel(funnelChannel);
        };
    }, [loadData]);

    // Single Session Enforcement
    useEffect(() => {
        if (!user) return;

        // Realtime listener for profile updates
        const sessionChannel = supabase.channel(`user_session_${user.id}`)
            .on(
                'postgres_changes',
                { 
                    event: 'UPDATE', 
                    schema: 'public', 
                    table: 'profiles', 
                    filter: `id=eq.${user.id}` 
                },
                (payload) => {
                    const newSessionId = payload.new.current_session_id;
                    const localSessionId = localStorage.getItem('site_session_id');
                    
                    // If DB session ID changes and doesn't match local one, logout
                    if (newSessionId && localSessionId && newSessionId !== localSessionId) {
                        console.warn("Session invalidated remotely.");
                        logout().then(() => {
                            showNotification(t('sessionExpiredMessage'), 'error');
                        });
                    }
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(sessionChannel);
        };
    }, [user, logout, t, showNotification]);


    const login = useCallback(async (email: string, password: string): Promise<LoginResult> => {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return { status: 'ERROR', message: error.message };
        
        if (data.user) {
            // Generate a unique session ID for this specific login instance
            const sessionId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            localStorage.setItem('site_session_id', sessionId);
            
            // Update profile with new session ID. 
            // Check error returned by supabase, do not use .catch() on the builder.
            const { error: sessionError } = await supabase
                .from('profiles')
                .update({ current_session_id: sessionId })
                .eq('id', data.user.id);
            
            if (sessionError) {
                console.warn("Session ID update failed", sessionError);
            }
        }

        return { status: 'SUCCESS' };
    }, []);

    const signup = useCallback(async (email: string, password: string, userData: Partial<User>): Promise<LoginResult> => {
        const { data: authData, error: authError } = await supabase.auth.signUp({ email, password });
        if (authError) return { status: 'ERROR', message: authError.message };
        if (authData.user) {
             const mappedUserData = mapObjectKeys(userData, toSnake);
            const { error: profileError } = await supabase.from('profiles').update({ role: mappedUserData.role, ...mappedUserData }).eq('id', authData.user.id);
            if (profileError) console.error("Profile update error:", profileError);
            return { status: 'SUCCESS' };
        }
        return { status: 'ERROR', message: 'Unknown error' };
    }, []);

    const addUser = useCallback(async (email: string, password: string, userData: Partial<User>) => {
        try {
            const tempClient = createClient((supabase as any).supabaseUrl, (supabase as any).supabaseKey, { auth: { persistSession: false } });
            const { data: authData, error: authError } = await tempClient.auth.signUp({ email, password, options: { data: { username: userData.username, role: userData.role } } });
            if (authError) throw authError;
            if (authData.user) {
                const mappedUserData = mapObjectKeys(userData, toSnake);
                const profileData = { id: authData.user.id, ...mappedUserData };
                const { error: profileError } = await supabase.from('profiles').upsert(profileData);
                if (profileError) throw profileError;
                loadData();
            }
        } catch (error: any) {
            console.error("Add User Error:", error);
            throw error; 
        }
    }, [loadData]);

    const getDbTable = (tableName: string) => {
        const mapping: Record<string, string> = {
            'generalSettings': 'general_settings', 'loginPageSettings': 'login_page_settings',
            'homePageSettings': 'home_page_settings', 'homePageBotSettings': 'home_page_bot_settings',
            'botSettings': 'bot_settings', 'adAccounts': 'ad_accounts',
            'monitoredPosts': 'monitored_posts', 'salesFunnels': 'sales_funnels',
            'pageCustomizationSettings': 'page_customization_settings',
            'integrationSettings': 'integration_settings', 'users': 'profiles'
        };
        return mapping[tableName] || tableName;
    };
    
    function createArrayUpdater<T extends { id?: string }>(setter: React.Dispatch<React.SetStateAction<T[]>>) {
        return (item: T) => {
            setter(prevItems => {
                if (item.id) {
                    const index = prevItems.findIndex(p => p.id === item.id);
                    if (index > -1) {
                        const newItems = [...prevItems];
                        newItems[index] = item;
                        return newItems;
                    }
                }
                return [item, ...prevItems]; // Add new items to the beginning
            });
        };
    }

    const stateUpdaters: Record<string, (item: any) => void> = {
        users: createArrayUpdater(setUsers), profiles: createArrayUpdater(setUsers),
        funnels: createArrayUpdater(setFunnels), leads: createArrayUpdater(setLeads),
        salesFunnels: createArrayUpdater(setSalesFunnels), orders: createArrayUpdater(setOrders),
        adAccounts: createArrayUpdater(setAdAccounts), monitoredPosts: createArrayUpdater(setMonitoredPosts),
        notifications: createArrayUpdater(setNotifications),
        pageCustomizationSettings: createArrayUpdater(setPageCustomizationSettings),
    };
    const singleStateUpdaters: Record<string, (item: any) => void> = {
        generalSettings: setGeneralSettingsState, loginPageSettings: setLoginPageSettings,
        homePageSettings: setHomePageSettings, homePageBotSettings: setHomePageBotSettings,
        integrationSettings: setIntegrationSettingsState, botSettings: setBotSettingsState
    };

    const saveDoc = useCallback(async (tableName: string, data: any) => {
        const dbTable = getDbTable(tableName);
        let { id, ...cleanData } = data;

        // FIX: Extract progress data to prevent recursive mapping corruption for JSONB fields
        let dataToMap = { ...cleanData };
        let progressData = null;
        // Specifically protect 'progress' in 'leads' table from being snake_cased recursively
        if (tableName === 'leads' && dataToMap.progress) {
             progressData = dataToMap.progress;
             delete dataToMap.progress;
        }

        const mappedData = mapObjectKeys(dataToMap, toSnake);
        
        // Restore progress data as-is (camelCase keys are valid in JSONB)
        if (progressData) {
            mappedData.progress = progressData;
        }

        let targetId = id;

        if (!targetId && (tableName === 'botSettings' || tableName === 'pageCustomizationSettings')) {
            const ownerId = mappedData.owner_id;
            if (ownerId) {
                const { data: existing } = await supabase
                    .from(dbTable)
                    .select('id')
                    .eq('owner_id', ownerId)
                    .maybeSingle();
                if (existing) {
                    targetId = existing.id;
                }
            }
        }

        const isSettingsTable = [
            'general_settings', 'login_page_settings', 'home_page_settings', 
            'home_page_bot_settings', 'integration_settings', 'bot_settings', 
            'page_customization_settings'
        ].includes(dbTable);

        try {
            let query;
            let result;

            if (targetId) {
                // Update existing record
                query = supabase.from(dbTable).update(mappedData).eq('id', targetId);
            } else if (isSettingsTable) {
                // Upsert settings
                const upsertPayload = targetId ? { id: targetId, ...mappedData } : mappedData;
                query = supabase.from(dbTable).upsert(upsertPayload);
            } else {
                // Insert new record (Leads, Orders, Funnels, etc.)
                // This avoids RLS issues with UPSERT for anonymous users
                query = supabase.from(dbTable).insert(mappedData);
            }

            result = await query.select().single();
            const { data: savedData, error } = result;

            if (error) {
                // Log specific details to help debugging
                console.error("Supabase Error Details:", {
                    table: dbTable,
                    code: error.code,
                    message: error.message,
                    details: error.details
                });
                throw error;
            }
            
            const camelCasedSavedData = mapObjectKeys(savedData, toCamel);
            const updater = stateUpdaters[tableName] || singleStateUpdaters[tableName];
            if (updater) {
                updater(camelCasedSavedData);
            }
            // Increment Dashboard Stats locally for immediate feedback
            if (tableName === 'leads') {
                setDashboardStats(prev => ({...prev, totalLeads: prev.totalLeads + 1}));
            }
            if (tableName === 'orders') {
                setDashboardStats(prev => ({...prev, totalOrders: prev.totalOrders + 1}));
            }

            return camelCasedSavedData;
        } catch (error: any) {
            console.error(`Save Doc Error in ${tableName}:`, error);
            
            let message = 'Unknown error occurred';
            if (error) {
                if (typeof error === 'string') message = error;
                else if (typeof error.message === 'string') message = error.message;
                else if (error.error_description) message = error.error_description;
                else if (error.details) message = error.details;
                else if (Object.keys(error).length > 0) message = JSON.stringify(error);
            }
            
            throw new Error(message); 
        }
    }, [user]);
    
    function createArrayDeleter<T extends { id: string }>(setter: React.Dispatch<React.SetStateAction<T[]>>) {
        return (id: string) => {
            setter(prevItems => prevItems.filter(p => p.id !== id));
        };
    }

    const stateDeleters: Record<string, (id: string) => void> = {
        users: createArrayDeleter(setUsers), profiles: createArrayDeleter(setUsers),
        funnels: createArrayDeleter(setFunnels), leads: createArrayDeleter(setLeads),
        salesFunnels: createArrayDeleter(setSalesFunnels), orders: createArrayDeleter(setOrders),
        adAccounts: createArrayDeleter(setAdAccounts), monitoredPosts: createArrayDeleter(setMonitoredPosts),
    };

    const deleteDoc = useCallback(async (tableName: string, id: string) => {
        const dbTable = getDbTable(tableName);
        const { error } = await supabase.from(dbTable).delete().eq('id', id);
        if(error) throw error;
        const deleter = stateDeleters[tableName];
        if (deleter) {
            deleter(id);
        }
    }, []);

    const saveUsers = async () => { loadData(); };
    const saveIntegrationSettings = async (settings: IntegrationSettings) => { await saveDoc('integrationSettings', settings); };
    const saveGeneralSettings = async (settings: GeneralSettings) => { await saveDoc('generalSettings', settings); };
    const updateCurrentUser = async (updatedData: Partial<User>) => {
        const targetId = updatedData.id || user?.id;
        if (!targetId) return;
        try {
            const mappedData = mapObjectKeys(updatedData, toSnake);
            delete mappedData.id;
            const { error } = await supabase.from('profiles').update(mappedData).eq('id', targetId);
            if (error) throw error;
            loadData();
        } catch(e) { console.error("Error updating user:", e); throw e; }
    };
    const markNotificationsAsRead = async (ids: string[]) => {
        if (ids.length === 0) return;
        await supabase.from('notifications').update({ is_read: true }).in('id', ids);
        setNotifications(prev => prev.map(n => ids.includes(n.id) ? { ...n, isRead: true } : n));
    };

    const dbContextValue: DbContextType = {
        users, funnels, leads, generalSettings, adAccounts, botSettings, monitoredPosts, commentLogs: [],
        integrationSettings, pageCustomizationSettings, loginPageSettings, homePageSettings, homePageBotSettings,
        notifications, salesFunnels, orders,
        dashboardStats,
        saveDoc, deleteDoc, loading: dbLoading,
        saveUsers, markNotificationsAsRead, saveIntegrationSettings, saveGeneralSettings, updateCurrentUser
    };

    const authContextValue: AuthContextType = {
        user, loading, dbSetupCorrect: true, login, logout, signup, addUser
    };

    return (
        <AuthContext.Provider value={authContextValue}>
            <DbContext.Provider value={dbContextValue}>
                {children}
            </DbContext.Provider>
        </AuthContext.Provider>
    );
};
