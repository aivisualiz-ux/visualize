
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth, useDb } from './Auth';
import { useLanguage } from '../i18n/LanguageContext';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmationModal } from '../contexts/ConfirmationModalContext';
import { Order, DashboardView, UserRole } from '../types';
import { 
    DashboardIcon, UsersIcon, HomeIcon, BotIcon, SettingsIcon, LinkIcon, LeadsIcon, 
    ShoppingCartIcon, UsersGroupIcon, MessageBotIcon, SparklesIcon, VideoCameraIcon, 
    ChartBarIcon, SmartReplyIcon, LogoutIcon, MenuIcon, CloseIcon, EditIcon, TrashIcon, ExcelIcon, 
    CopyIcon, EyeIcon, PlusIcon, CashIcon, TrendingUpIcon, CalendarIcon, BellIcon,
    ChevronDownIcon, ClipboardListIcon
} from './Icons';

// View Components
import { FunnelBuilder } from './FunnelBuilder';
import { SalesFunnelBuilder } from './SalesFunnelBuilder';
import LeadManagement from './LeadManagement';
import SmartReplyManagement from './SmartReplyManagement';
import AdAccountManagement from './AdAccountManagement';
import IntroVideo from './IntroVideo';
import Settings from './Settings';
import PageDesigner from './PageDesigner';
import PersonalPageEditor from './PersonalPageEditor';
import HomePageEditor from './HomePageEditor';
import HomePageBotEditor from './HomePageBotEditor';
import CustomerJourney from './CustomerJourney';
import BulkMessaging from './BulkMessaging';
import LoginPageCustomization from './LoginPageCustomization';

// Date Formatting Helper
const getFormattedDate = (locale: string) => {
    const date = new Date();
    return date.toLocaleDateString(locale, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
};

const OrderList: React.FC<{ orders: Order[] }> = ({ orders }) => {
    const { t } = useLanguage();
    const { saveDoc, deleteDoc } = useDb();
    const { showNotification } = useNotification();
    const { showConfirmation } = useConfirmationModal();
    
    const [editingOrder, setEditingOrder] = useState<Order | null>(null);
    const [tempStatus, setTempStatus] = useState<Order['status']>('PENDING');
    const [tempName, setTempName] = useState('');
    const [tempPhone, setTempPhone] = useState('');
    const [tempAddress, setTempAddress] = useState('');

    const handleExportExcel = () => {
        const data = orders.map(o => ({
            [t('orderCustomer')]: o.customerName,
            [t('customerPhone')]: o.customerPhone,
            [t('orderAddress')]: o.customerAddress,
            [t('quantity')]: o.quantity,
            [t('totalPrice')]: o.totalPrice,
            [t('orderStatus')]: t(o.status),
            [t('orderDate')]: new Date(o.createdAt).toLocaleDateString()
        }));
        
        if (window.XLSX) {
            const ws = window.XLSX.utils.json_to_sheet(data);
            const wb = window.XLSX.utils.book_new();
            window.XLSX.utils.book_append_sheet(wb, ws, "Orders");
            window.XLSX.writeFile(wb, `orders_${new Date().toISOString().slice(0,10)}.xlsx`);
        } else {
            showNotification("Excel library not loaded", 'error');
        }
    };

    const handleDelete = (id: string) => {
        showConfirmation(t('confirmOrderDelete'), async () => {
            try {
                await deleteDoc('orders', id);
                showNotification(t('removeSuccess'), 'success');
            } catch (error: any) {
                showNotification(t('removeFailed'), 'error');
            }
        });
    };

    const openEditModal = (order: Order) => {
        setEditingOrder(order);
        setTempStatus(order.status);
        setTempName(order.customerName);
        setTempPhone(order.customerPhone);
        setTempAddress(order.customerAddress);
    };

    const handleSaveOrder = async () => {
        if (!editingOrder) return;
        try {
            const updatedOrder = {
                ...editingOrder,
                status: tempStatus,
                customerName: tempName,
                customerPhone: tempPhone,
                customerAddress: tempAddress
            };
            await saveDoc('orders', updatedOrder);
            showNotification(t('saveSuccess'), 'success');
            setEditingOrder(null);
        } catch (error: any) {
            showNotification(t('saveFailed', { error: error.message }), 'error');
        }
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            <div className="flex flex-col sm:flex-row items-center justify-between bg-white p-6 rounded-2xl border border-slate-200 shadow-sm gap-4">
                <div>
                    <h2 className="text-xl font-bold text-slate-800">{t('orders')}</h2>
                    <div className="text-sm text-slate-500 mt-1 flex items-center gap-2">
                        <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md font-bold text-xs">{orders.length}</span>
                        {t('totalOrders')}
                    </div>
                </div>
                <button onClick={handleExportExcel} className="group flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-200 transition-all font-medium text-sm transform hover:-translate-y-0.5">
                    <ExcelIcon className="w-5 h-5" /> {t('exportExcel')}
                </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm min-w-[900px]">
                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                            <tr>
                                <th className="p-5">{t('orderCustomer')}</th>
                                <th className="p-5">{t('customerPhone')}</th>
                                <th className="p-5">{t('orderAddress')}</th>
                                <th className="p-5">{t('totalPrice')}</th>
                                <th className="p-5">{t('orderStatus')}</th>
                                <th className="p-5">{t('orderDate')}</th>
                                <th className="p-5 text-center">{t('actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {orders.map(order => (
                                <tr key={order.id} className="hover:bg-blue-50/30 transition-colors group">
                                    <td className="p-5 font-medium text-slate-900 flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600 border border-slate-200">
                                            {order.customerName.charAt(0)}
                                        </div>
                                        {order.customerName}
                                    </td>
                                    <td className="p-5 text-slate-600 font-mono text-xs" dir="ltr">{order.customerPhone}</td>
                                    <td className="p-5 text-slate-600 max-w-xs truncate text-xs" title={order.customerAddress}>{order.customerAddress}</td>
                                    <td className="p-5 font-bold text-slate-800">{order.totalPrice.toLocaleString()} {t('currency')}</td>
                                    <td className="p-5">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                                            order.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                            order.status === 'CONFIRMED' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                            order.status === 'SHIPPED' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                            'bg-red-50 text-red-700 border-red-200'
                                        }`}>
                                            {t(order.status)}
                                        </span>
                                    </td>
                                    <td className="p-5 text-slate-500 text-xs">{new Date(order.createdAt).toLocaleDateString()}</td>
                                    <td className="p-5 text-center">
                                        <div className="flex items-center justify-center gap-2 opacity-60 group-hover:opacity-100 transition-opacity">
                                            <button onClick={() => openEditModal(order)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title={t('edit')}>
                                                <EditIcon className="w-4 h-4"/>
                                            </button>
                                            <button onClick={() => handleDelete(order.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-all" title={t('delete')}>
                                                <TrashIcon className="w-4 h-4"/>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {orders.length === 0 && (
                                <tr><td colSpan={7} className="p-16 text-center text-slate-400 italic">{t('noDataFound')}</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit Order Modal */}
            {editingOrder && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-[100]" onClick={() => setEditingOrder(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in-up border border-slate-100" onClick={e => e.stopPropagation()}>
                        <header className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                            <h3 className="text-lg font-bold text-slate-800">{t('editOrder')}</h3>
                            <button onClick={() => setEditingOrder(null)} className="p-2 hover:bg-slate-200 rounded-full transition"><CloseIcon className="w-5 h-5 text-slate-500"/></button>
                        </header>
                        <div className="p-6 space-y-5">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 tracking-wide">{t('orderStatus')}</label>
                                <div className="relative">
                                    <select 
                                        value={tempStatus} 
                                        onChange={e => setTempStatus(e.target.value as any)}
                                        className="w-full p-3 border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none appearance-none font-medium transition-all"
                                    >
                                        <option value="PENDING">{t('PENDING')}</option>
                                        <option value="CONFIRMED">{t('CONFIRMED')}</option>
                                        <option value="SHIPPED">{t('SHIPPED')}</option>
                                        <option value="CANCELLED">{t('CANCELLED')}</option>
                                    </select>
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <ChevronDownIcon className="h-4 w-4 text-slate-500" />
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 tracking-wide">{t('customerName')}</label>
                                <input type="text" value={tempName} onChange={e => setTempName(e.target.value)} className="w-full p-3 border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"/>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 tracking-wide">{t('customerPhone')}</label>
                                <input type="text" value={tempPhone} onChange={e => setTempPhone(e.target.value)} className="w-full p-3 border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all font-mono" dir="ltr"/>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 tracking-wide">{t('orderAddress')}</label>
                                <textarea value={tempAddress} onChange={e => setTempAddress(e.target.value)} rows={3} className="w-full p-3 border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none"/>
                            </div>
                        </div>
                        <footer className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
                            <button onClick={() => setEditingOrder(null)} className="px-5 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-100 font-medium text-sm transition">{t('cancel')}</button>
                            <button onClick={handleSaveOrder} className="px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 shadow-md font-medium text-sm transition transform hover:-translate-y-0.5">{t('save')}</button>
                        </footer>
                    </div>
                </div>
            )}
        </div>
    );
};

export const Dashboard: React.FC = () => {
    const { user, logout } = useAuth();
    const { t, dir, language } = useLanguage();
    const { dashboardStats, funnels, salesFunnels, deleteDoc, orders } = useDb();
    const { showNotification } = useNotification();
    const { showConfirmation } = useConfirmationModal();
    
    const [currentView, setCurrentView] = useState<DashboardView>('DASHBOARD');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [editingFunnel, setEditingFunnel] = useState<any>(null);

    const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;

    const myFunnels = useMemo(() => {
        if (!user) return [];
        if (isSuperAdmin) return funnels;
        return funnels.filter(f => f.ownerId === user.id);
    }, [funnels, user, isSuperAdmin]);

    const mySalesFunnels = useMemo(() => {
        if (!user) return [];
        if (isSuperAdmin) return salesFunnels;
        return salesFunnels.filter(f => f.ownerId === user.id);
    }, [salesFunnels, user, isSuperAdmin]);

    const handleLogout = async () => {
        await logout();
    };

    const handleDeleteFunnel = (id: string) => {
        showConfirmation(t('deleteConfirm'), async () => {
            try {
                await deleteDoc('funnels', id);
                showNotification(t('removeSuccess'), 'success');
            } catch (error: any) {
                showNotification(t('removeFailed'), 'error');
            }
        });
    }

    const handleDeleteSalesFunnel = (id: string) => {
        showConfirmation(t('deleteConfirm'), async () => {
            try {
                await deleteDoc('salesFunnels', id);
                showNotification(t('removeSuccess'), 'success');
            } catch (error: any) {
                showNotification(t('removeFailed', { error: error.message }), 'error');
            }
        });
    }

    const handleCopyLink = (slug: string, type: 'p' | 's') => {
        const url = `${window.location.origin}/#/${type}/${user?.username}/${slug}`;
        navigator.clipboard.writeText(url);
        showNotification(t('linkCopied'), 'success');
    }

    const menuItems = [
        { id: 'DASHBOARD', label: t('dashboard'), icon: DashboardIcon },
        ...(isSuperAdmin ? [
            { id: 'USERS', label: t('users'), icon: UsersIcon },
            { id: 'HOME_SETTINGS', label: t('homeSettings'), icon: HomeIcon },
            { id: 'HOME_BOT_SETTINGS', label: t('homeBotSettings'), icon: BotIcon },
            { id: 'LOGIN_SETTINGS', label: t('loginSettings'), icon: SettingsIcon },
        ] : []),
        { id: 'FUNNELS', label: t('funnels'), icon: LinkIcon },
        { id: 'SALES_FUNNELS', label: t('salesFunnels'), icon: ShoppingCartIcon },
        { id: 'ORDERS', label: t('orders'), icon: LeadsIcon },
        { id: 'PAGE_DESIGN', label: t('pageDesign'), icon: SparklesIcon },
        { id: 'PERSONAL_PAGE', label: t('personalPage'), icon: UsersGroupIcon },
        { id: 'LEADS', label: t('leads'), icon: UsersIcon },
        { id: 'BULK_MESSAGING', label: t('bulkMessaging'), icon: MessageBotIcon },
        { id: 'CUSTOMER_JOURNEY', label: t('customerJourney'), icon: ChartBarIcon },
        { id: 'SMART_REPLY', label: t('smartReply'), icon: SmartReplyIcon },
        { id: 'AD_ACCOUNTS', label: t('adAccounts'), icon: ChartBarIcon },
        { id: 'INTRO_VIDEO', label: t('introVideo'), icon: VideoCameraIcon },
        { id: 'SETTINGS', label: t('settings'), icon: SettingsIcon },
    ];

    // Match exact design from reference image
    const StatCard = ({ 
        title, 
        value, 
        icon: Icon, 
        theme, 
        trend 
    }: { 
        title: string, 
        value: string | number, 
        icon: any, 
        theme: 'orange' | 'green' | 'purple' | 'blue', 
        trend?: string 
    }) => {
        
        // Theme configuration matching the image colors
        const themes = {
            orange: { bg: 'bg-[#fff7ed]', iconBg: 'bg-[#ffedd5]', iconColor: 'text-orange-500', text: 'text-gray-600', trend: 'text-emerald-500' },
            green: { bg: 'bg-[#f0fdf4]', iconBg: 'bg-[#dcfce7]', iconColor: 'text-emerald-500', text: 'text-gray-600', trend: 'text-emerald-500' },
            purple: { bg: 'bg-[#faf5ff]', iconBg: 'bg-[#f3e8ff]', iconColor: 'text-purple-500', text: 'text-gray-600', trend: 'text-emerald-500' },
            blue: { bg: 'bg-[#eff6ff]', iconBg: 'bg-[#dbeafe]', iconColor: 'text-blue-500', text: 'text-gray-600', trend: 'text-emerald-500' }
        };

        const t = themes[theme];

        return (
            <div className="bg-white p-6 rounded-[24px] shadow-sm border border-slate-100 flex items-center justify-between h-32 hover:shadow-md transition-all duration-300">
                {/* Text Side */}
                <div className="flex flex-col h-full justify-center">
                    <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
                    <h3 className="text-2xl font-bold text-slate-900 mb-1" dir="ltr">{value}</h3>
                    {trend && (
                        <div className="flex items-center gap-1 text-xs font-bold text-emerald-500">
                            <TrendingUpIcon className="w-3 h-3" />
                            <span>{trend}</span>
                        </div>
                    )}
                </div>

                {/* Icon Side (Circle) */}
                <div className={`h-16 w-16 rounded-full ${t.bg} flex items-center justify-center flex-shrink-0`}>
                    <div className={`h-10 w-10 rounded-full ${t.iconBg} flex items-center justify-center`}>
                        <Icon className={`w-5 h-5 ${t.iconColor}`} />
                    </div>
                </div>
            </div>
        );
    };

    const renderContent = () => {
        switch (currentView) {
            case 'DASHBOARD':
                return (
                    <div className="space-y-8 animate-fade-in-up pb-10">
                        {/* Welcome & Hero Section - Matching Image Layout */}
                        <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm relative overflow-hidden">
                            {/* Background Decoration */}
                            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-white via-white to-slate-50/50 opacity-50 pointer-events-none"></div>
                            
                            <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                                {/* Left Side: Date (In RTL, this appears on Left) */}
                                <div className="order-2 md:order-1">
                                    <div className="bg-white border border-slate-200 px-6 py-3 rounded-full shadow-sm text-slate-600 font-medium text-sm flex items-center gap-2">
                                        <span>Monday, November 24, 2025</span>
                                    </div>
                                </div>

                                {/* Right Side: Welcome Text (In RTL, this appears on Right) */}
                                <div className="order-1 md:order-2 text-right">
                                    <h1 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight mb-2">
                                        مرحباً بك، <span className="text-black">{user?.username || 'Admin'}</span>
                                    </h1>
                                    <p className="text-slate-500 text-lg font-medium">
                                        إليك نظرة عامة على أداء أعمالك.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Stats Cards - 4 Cards Row */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <StatCard 
                                title="نشط" 
                                value="1" 
                                icon={LinkIcon} 
                                theme="orange"
                            />
                            <StatCard 
                                title="إجمالي المبيعات" 
                                value="15,000 د.ع" 
                                icon={CashIcon} 
                                theme="green"
                                trend="8%+"
                            />
                            <StatCard 
                                title="إجمالي الطلبات" 
                                value={dashboardStats.totalOrders} 
                                icon={ShoppingCartIcon} 
                                theme="purple"
                                trend="5%+"
                            />
                            <StatCard 
                                title="إجمالي العملاء المحتملين" 
                                value={dashboardStats.totalLeads} 
                                icon={ClipboardListIcon} 
                                theme="blue"
                                trend="12%+"
                            />
                        </div>

                        {/* Recent Activity Section */}
                        <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm flex flex-col min-h-[400px]">
                            <div className="flex justify-between items-center w-full mb-8">
                                <button className="text-sm font-bold text-blue-600 bg-blue-50 px-5 py-2.5 rounded-xl hover:bg-blue-100 transition-colors">
                                    عرض الكل
                                </button>
                                <div className="text-right">
                                    <h3 className="text-xl font-bold text-slate-900">النشاط الأخير</h3>
                                    <p className="text-sm text-slate-400 mt-1">نظرة عامة على أداء أعمالك هذا الأسبوع</p>
                                </div>
                            </div>
                            
                            <div className="flex flex-col items-center justify-center flex-grow opacity-40">
                                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                                    <ChartBarIcon className="w-10 h-10 text-slate-300"/>
                                </div>
                                <p className="text-slate-400 font-medium">لا يوجد نشاط حديث.</p>
                            </div>
                        </div>
                    </div>
                );
            case 'USERS':
                return <div className="p-4">Users Management (Super Admin)</div>;
            case 'HOME_SETTINGS':
                return <HomePageEditor />;
            case 'HOME_BOT_SETTINGS':
                return <HomePageBotEditor />;
            case 'LOGIN_SETTINGS':
                return <LoginPageCustomization />;
            case 'FUNNELS':
                return (
                    <div className="space-y-8 animate-fade-in-up pb-10">
                        <div className="flex justify-between items-center bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900">{t('funnels')}</h2>
                                <p className="text-slate-500 text-sm mt-1">إدارة مسارات التدريب الخاصة بك.</p>
                            </div>
                            <button onClick={() => { setEditingFunnel(null); setCurrentView('FUNNEL_BUILDER'); }} className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all font-bold text-sm">
                                <PlusIcon className="w-5 h-5" /> {t('createFunnel')}
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {myFunnels.map(funnel => (
                                <div key={funnel.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-all group hover:-translate-y-1">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
                                            <LinkIcon className="w-6 h-6" />
                                        </div>
                                        <div className="text-xs font-bold bg-slate-100 text-slate-600 px-3 py-1 rounded-full">
                                            {new Date(funnel.createdAt).toLocaleDateString()}
                                        </div>
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-900 mb-2">{funnel.name}</h3>
                                    <div className="flex items-center text-sm text-slate-500 mb-6 font-medium">
                                        <EyeIcon className="w-4 h-4 mr-2 ml-2"/> {funnel.visits || 0} {t('visits')}
                                    </div>
                                    <div className="grid grid-cols-4 gap-2 pt-4 border-t border-slate-100">
                                        <button onClick={() => { setEditingFunnel(funnel); setCurrentView('FUNNEL_BUILDER'); }} className="col-span-2 py-2 text-center text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 rounded-lg transition-colors" title={t('edit')}>
                                            {t('edit')}
                                        </button>
                                        <button onClick={() => handleCopyLink(funnel.slug, 'p')} className="flex items-center justify-center py-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title={t('copyLink')}>
                                            <CopyIcon className="w-5 h-5" />
                                        </button>
                                        <button onClick={() => handleDeleteFunnel(funnel.id)} className="flex items-center justify-center py-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title={t('delete')}>
                                            <TrashIcon className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            case 'FUNNEL_BUILDER':
                // Add a key to force re-mount when switching between editing/creating
                // This solves the "white screen" and "state not resetting" issues
                return <FunnelBuilder key={editingFunnel ? editingFunnel.id : 'new_funnel_builder'} existingFunnel={editingFunnel} onSave={() => setCurrentView('FUNNELS')} />;
            case 'SALES_FUNNELS':
                return (
                    <div className="space-y-8 animate-fade-in-up pb-10">
                        <div className="flex justify-between items-center bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900">{t('salesFunnels')}</h2>
                                <p className="text-slate-500 text-sm mt-1">إدارة المنتجات ومسارات البيع.</p>
                            </div>
                            <button onClick={() => { setEditingFunnel(null); setCurrentView('SALES_FUNNEL_BUILDER'); }} className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all font-bold text-sm">
                                <PlusIcon className="w-5 h-5" /> {t('createSalesFunnel')}
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {mySalesFunnels.map(funnel => (
                                <div key={funnel.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-all group hover:-translate-y-1">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                                            <ShoppingCartIcon className="w-6 h-6" />
                                        </div>
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-900 mb-1">{funnel.name}</h3>
                                    <p className="text-sm text-slate-500 mb-4 truncate font-medium">{funnel.productName}</p>
                                    
                                    <div className="flex items-center justify-between mb-6 bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                                        <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">{t('price')}</span>
                                        <span className="text-lg font-bold text-emerald-700">{funnel.priceAfterDiscount.toLocaleString()} {t('currency')}</span>
                                    </div>

                                    <div className="grid grid-cols-4 gap-2 pt-4 border-t border-slate-100">
                                        <button onClick={() => { setEditingFunnel(funnel); setCurrentView('SALES_FUNNEL_BUILDER'); }} className="col-span-2 py-2 text-center text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700 rounded-lg transition-colors" title={t('edit')}>
                                            {t('edit')}
                                        </button>
                                        <button onClick={() => handleCopyLink(funnel.slug, 's')} className="flex items-center justify-center py-2 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title={t('copyLink')}>
                                            <CopyIcon className="w-5 h-5" />
                                        </button>
                                        <button onClick={() => handleDeleteSalesFunnel(funnel.id)} className="flex items-center justify-center py-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title={t('delete')}>
                                            <TrashIcon className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            case 'SALES_FUNNEL_BUILDER':
                return <SalesFunnelBuilder existingFunnel={editingFunnel} onSave={() => setCurrentView('SALES_FUNNELS')} />;
            case 'ORDERS':
                return <OrderList orders={orders} />;
            case 'PAGE_DESIGN':
                return <PageDesigner />;
            case 'PERSONAL_PAGE':
                return <PersonalPageEditor />;
            case 'LEADS':
                return <LeadManagement />;
            case 'BULK_MESSAGING':
                return <BulkMessaging />;
            case 'CUSTOMER_JOURNEY':
                return <CustomerJourney />;
            case 'SMART_REPLY':
                return <SmartReplyManagement />;
            case 'AD_ACCOUNTS':
                return <AdAccountManagement />;
            case 'INTRO_VIDEO':
                return <IntroVideo />;
            case 'SETTINGS':
                return <Settings />;
            default:
                return <div>{t('welcomeBack')}</div>;
        }
    };

    const formattedDate = getFormattedDate(language === 'ar' ? 'ar-EG' : 'en-US');

    return (
        <div className="flex h-screen bg-[#f8fafc] text-slate-900 font-sans overflow-hidden" dir={dir}>
            {/* Professional Sidebar - WHITE THEME (As per image) */}
            <aside className={`fixed inset-y-0 z-40 w-72 bg-white border-r border-slate-100 shadow-2xl transform transition-transform duration-300 ease-in-out lg:!transform-none lg:!translate-x-0 lg:static lg:inset-0 flex flex-col ${isSidebarOpen ? 'translate-x-0' : (dir === 'rtl' ? 'translate-x-full rtl:right-0' : '-translate-x-full')}`}>
                <div className="flex items-center justify-center h-24 border-b border-slate-50 mb-4 bg-white">
                    <span className="text-2xl font-bold text-indigo-600 tracking-wide flex items-center gap-2">
                        SMART AI
                    </span>
                </div>
                
                <nav className="flex-1 overflow-y-auto px-4 space-y-1 custom-scrollbar py-2">
                    {menuItems.map(item => (
                        <button
                            key={item.id}
                            onClick={() => { setCurrentView(item.id as DashboardView); setIsSidebarOpen(false); }}
                            className={`flex items-center w-full px-4 py-3.5 text-sm font-bold rounded-xl transition-all duration-200 group mb-1 ${
                                currentView === item.id 
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-100' 
                                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700'
                            }`}
                        >
                            <item.icon className={`w-5 h-5 transition-colors duration-200 ${dir === 'rtl' ? 'ml-3' : 'mr-3'} ${currentView === item.id ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`} />
                            {item.label}
                        </button>
                    ))}
                </nav>

                <div className="p-6 border-t border-slate-50 bg-white">
                    <button onClick={handleLogout} className="flex items-center justify-center w-full px-4 py-3 text-sm font-bold text-rose-500 bg-rose-50/50 border border-rose-100 rounded-xl hover:bg-rose-100 hover:text-rose-600 transition-all duration-200 group">
                        <LogoutIcon className={`w-5 h-5 ${dir === 'rtl' ? 'ml-2' : 'mr-2'} group-hover:scale-110 transition-transform`} />
                        {t('logout')}
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden relative bg-[#f8fafc]">
                {/* Header Bar - Transparent/Clean */}
                <header className="flex items-center justify-between px-8 py-5 bg-white/50 backdrop-blur-sm sticky top-0 z-30">
                    {/* Mobile Menu Button */}
                    <div className="lg:hidden mr-4">
                        <button onClick={() => setIsSidebarOpen(true)} className="text-slate-500 hover:text-slate-800 transition bg-slate-100 p-2 rounded-lg">
                            <MenuIcon className="w-6 h-6" />
                        </button>
                    </div>

                    {/* Left: Page Title (RTL: Right) */}
                    <div className="flex flex-col animate-fade-in-up">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">الصفحة الحالية</p>
                        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                            لوحة التحكم
                        </h1>
                    </div>

                    {/* Right: Profile (RTL: Left) */}
                    <div className="flex items-center gap-6">
                        <div className="w-10 h-10 rounded-full bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-lg shadow-sm">
                            {user?.username?.charAt(0).toUpperCase()}
                        </div>
                    </div>
                </header>
                
                {/* Overlay for mobile sidebar */}
                {isSidebarOpen && (
                    <div className="fixed inset-0 z-30 bg-slate-900/60 backdrop-blur-sm lg:hidden" onClick={() => setIsSidebarOpen(false)}></div>
                )}

                <main className="flex-1 overflow-y-auto p-6 md:p-8 scroll-smooth custom-scrollbar">
                    <div className="max-w-7xl mx-auto">
                        {renderContent()}
                    </div>
                </main>
            </div>
        </div>
    );
};
