'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useNotifications } from '@/hooks/useNotifications';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Bell, MessageSquare, Package, CheckCircle, XCircle, Info, Calendar, ArrowRight, Trash2, ChevronDown, Filter } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { Notification } from '@/types';

export default function NotificationsPage() {
    const router = useRouter();
    const { 
        notifications, 
        loading, 
        markAsRead, 
        markAllAsRead, 
        unreadCount 
    } = useNotifications();
    
    // State for filtering
    const [filterType, setFilterType] = useState('all');
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    const filterOptions = [
        { value: 'all', label: 'Todas' },
        { value: 'messages', label: 'Mensajes' },
        { value: 'exchanges', label: 'Intercambios' },
        { value: 'events', label: 'Eventos' },
    ];

    // Filtered notifications
    const displayNotifications = notifications.filter((notification: Notification) => {
        if (filterType === 'all') return true;
        
        switch (filterType) {
            case 'messages':
                return notification.type === 'new_message';
            case 'exchanges':
                return [
                    'exchange_proposal', 
                    'exchange_accepted', 
                    'exchange_rejected', 
                    'exchange_completed'
                ].includes(notification.type);
            case 'events':
                return notification.type === 'system';
            default:
                return true;
        }
    });

    const handleNotificationClick = async (notification: Notification) => {
        if (!notification.read) {
            try {
                await markAsRead(notification.id);
            } catch (error) {
                console.error('Error marking as read:', error);
            }
        }

        // Redirect logic
        const actionUrl = notification.data?.['actionUrl'] as string | undefined;
        if (actionUrl) {
            router.push(actionUrl);
        } else {
            // Fallback redirection based on type
            switch (notification.type) {
                case 'new_message':
                    router.push('/messages');
                    break;
                case 'exchange_proposal':
                case 'exchange_accepted':
                case 'exchange_rejected':
                case 'exchange_completed':
                    router.push('/exchanges');
                    break;
                case 'item_liked':
                    router.push('/items'); // Ideally to specific item if ID was known
                    break;
                default:
                    // Stay on page or go to dashboard
                    break;
            }
        }
    };

    const getIcon = (type: Notification['type']) => {
        switch (type) {
            case 'new_message':
                return <MessageSquare className="h-5 w-5 text-blue-500" />;
            case 'exchange_proposal':
            case 'exchange_accepted':
            case 'exchange_rejected':
            case 'exchange_completed':
                return <Package className="h-5 w-5 text-green-500" />;
            case 'system':
                return <Info className="h-5 w-5 text-text-muted" />;
            default:
                return <Bell className="h-5 w-5 text-text-muted" />;
        }
    };

    const getBgColor = (read: boolean) => {
        return read ? 'bg-surface' : 'bg-green-50 dark:bg-green-950/40';
    };

    return (
        <div className="min-h-screen bg-page py-8">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h1 className="text-2xl font-bold text-text-primary">Notificaciones</h1>
                        <p className="text-text-secondary mt-1">
                            Mantente al día con tu actividad en GreenLoop
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <button
                                onClick={() => setIsFilterOpen(!isFilterOpen)}
                                className="flex items-center gap-2 rounded-full border border-border-muted bg-surface pl-4 pr-10 py-2 text-sm font-medium text-text-body shadow-sm hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-all"
                            >
                                <Filter className="h-4 w-4 text-text-muted" />
                                <span>{filterOptions.find(o => o.value === filterType)?.label}</span>
                                <ChevronDown className={`absolute right-3 h-4 w-4 text-text-muted transition-transform duration-200 ${isFilterOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {/* Backdrop for click outside */}
                            {isFilterOpen && (
                                <div 
                                    className="fixed inset-0 z-10 cursor-default" 
                                    onClick={() => setIsFilterOpen(false)}
                                ></div>
                            )}

                            {/* Dropdown Menu */}
                            {isFilterOpen && (
                                <div className="absolute right-0 mt-2 w-48 origin-top-right rounded-xl bg-surface shadow-lg ring-1 ring-black dark:ring-border ring-opacity-5 focus:outline-none z-20 animate-in fade-in zoom-in-95 duration-100 overflow-hidden">
                                    {filterOptions.map((option) => (
                                        <button
                                            key={option.value}
                                            onClick={() => {
                                                setFilterType(option.value);
                                                setIsFilterOpen(false);
                                            }}
                                            className={`${
                                                filterType === option.value ? 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300' : 'text-text-body'
                                            } group flex w-full items-center px-4 py-2 text-sm hover:bg-green-50 dark:hover:bg-green-950/40 hover:text-green-700 dark:hover:text-green-300 transition-colors text-left`}
                                        >
                                            {option.label}
                                            {filterType === option.value && (
                                                <CheckCircle className="ml-auto h-4 w-4 text-green-600 dark:text-green-400" />
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        {unreadCount > 0 && (
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => markAllAsRead()}
                                className="text-green-600 dark:text-green-400 border-green-600 dark:border-green-500 hover:bg-green-50 dark:hover:bg-green-950/40 whitespace-nowrap rounded-full"
                            >
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Marcar leídas
                            </Button>
                        )}
                    </div>
                </div>

                {loading ? (
                    <div className="flex justify-center py-12">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 dark:border-green-500"></div>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {displayNotifications.length === 0 ? (
                            <div className="text-center py-12 bg-surface rounded-lg shadow-sm">
                                <Bell className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                                <h3 className="text-lg font-medium text-text-primary">No tienes notificaciones</h3>
                                <p className="text-text-muted mt-2">
                                    Te avisaremos cuando haya actividad importante.
                                </p>
                            </div>
                        ) : (
                            displayNotifications.map((notification) => (
                                <Card 
                                    key={notification.id} 
                                    className={`cursor-pointer transition-colors hover:bg-surface-muted ${getBgColor(notification.read)} border-l-4 ${notification.read ? 'border-l-transparent' : 'border-l-green-500'}`}
                                    onClick={() => handleNotificationClick(notification)}
                                >
                                    <CardContent className="p-4 flex items-start gap-4">
                                        <div className="flex-shrink-0 mt-1">
                                            {getIcon(notification.type)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-medium text-text-primary">
                                                    {notification.title}
                                                </p>
                                                <span className="text-xs text-text-muted flex-shrink-0">
                                                    {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true, locale: es })}
                                                </span>
                                            </div>
                                            <p className="text-sm text-text-secondary mt-1 line-clamp-2">
                                                {notification.message}
                                            </p>
                                            {typeof notification.data?.['actionText'] === 'string' && (
                                                <div className="mt-2">
                                                    <span className="text-xs font-medium text-green-600 dark:text-green-400 flex items-center">
                                                        {notification.data['actionText']}
                                                        <ArrowRight className="h-3 w-3 ml-1" />
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        {!notification.read && (
                                            <div className="flex-shrink-0 self-center">
                                                <div className="h-2 w-2 bg-green-500 rounded-full"></div>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
