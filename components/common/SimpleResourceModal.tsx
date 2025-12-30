
import React, { useState } from 'react';
import { Modal } from './Modal';
import { FormInput } from './FormFields';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty } from './Table';
import { Plus, Trash2, Edit, AlertCircle, LucideIcon } from 'lucide-react';
import { User, hasPermission, Permission } from '../../types';
import { useLanguage } from '../../contexts/LanguageContext';
import { useCrud } from '../../hooks/useCrud';

// Configuration interface for a field
export interface ResourceField {
    key: string;
    label: string;
    type?: 'text' | 'date' | 'number';
    placeholder?: string;
    required?: boolean;
    list?: string; // For datalist ID
}

// Configuration interface for a table column
export interface ResourceColumn<T> {
    header: string;
    render: (item: T) => React.ReactNode;
}

interface SimpleResourceModalProps<T> {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    icon: React.ReactNode;
    permission: Permission;
    currentUser: User | null;
    
    // CRUD Operations passed from parent or service
    fetcher: () => Promise<T[]>;
    saver: (item: T) => Promise<any>;
    deleter: (id: string) => Promise<any>;
    
    // Configuration
    fields: ResourceField[];
    columns: ResourceColumn<T>[];
    
    // Optional Hooks
    idField?: string; // Default 'id'
    beforeSave?: (formData: any) => any; // Transform data before save
    extraUI?: React.ReactNode; // Extra content (like datalists)
}

export function SimpleResourceModal<T extends { [key: string]: any }>({
    isOpen, onClose, title, subtitle, icon, permission, currentUser,
    fetcher, saver, deleter, fields, columns, 
    idField = 'id', beforeSave, extraUI
}: SimpleResourceModalProps<T>) {
    
    const { t } = useLanguage();
    const canManage = hasPermission(currentUser, permission);
    
    // Pass isOpen as the 'enabled' flag (3rd argument) to prevent fetching when closed
    const { data, handleSave, handleDelete } = useCrud<T>({ fetcher, saver, deleter }, [isOpen], isOpen);
    
    const [formData, setFormData] = useState<any>({});

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canManage) return;
        
        const dataToSave = beforeSave ? beforeSave(formData) : formData;
        const success = await handleSave(dataToSave);
        if (success) setFormData({}); // Reset form on success
    };

    if (!isOpen) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={title}
            subTitle={subtitle}
            icon={icon}
            maxWidth="max-w-3xl"
        >
            {!canManage && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-100 rounded-lg flex items-center gap-2 text-amber-700 text-sm">
                    <AlertCircle className="w-4 h-4"/> {t('modal.readOnly')}
                </div>
            )}

            {canManage && (
                <form onSubmit={onSubmit} className="mb-6 bg-slate-50/50 p-4 rounded-xl border border-slate-100 flex flex-wrap gap-4 items-end">
                    {fields.map(field => (
                        <div key={field.key} className="flex-1 min-w-[200px]">
                            <FormInput 
                                label={field.label}
                                type={field.type || 'text'}
                                value={formData[field.key] || ''}
                                onChange={e => setFormData({ ...formData, [field.key]: e.target.value })}
                                placeholder={field.placeholder}
                                required={field.required}
                                list={field.list}
                            />
                        </div>
                    ))}
                    <button type="submit" className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-bold shadow-sm transition h-[38px] flex items-center gap-2 mb-[1px]">
                        <Plus className="w-4 h-4" /> {t('action.add')}
                    </button>
                </form>
            )}
            
            {extraUI}

            <div className="h-[400px]">
                <TableContainer>
                    <Table>
                        <Thead>
                            <tr>
                                {columns.map((col, idx) => <Th key={idx}>{col.header}</Th>)}
                                {canManage && <Th className="text-right">{t('common.actions')}</Th>}
                            </tr>
                        </Thead>
                        <Tbody>
                            {data.length === 0 ? (
                                <TableEmpty colSpan={columns.length + 1} />
                            ) : (
                                data.map((item: any) => (
                                    <Tr key={item[idField]}>
                                        {columns.map((col, idx) => (
                                            <Td key={idx}>{col.render(item)}</Td>
                                        ))}
                                        {canManage && (
                                            <Td className="text-right">
                                                <button onClick={() => handleDelete(item[idField])} className="p-1.5 text-red-400 hover:bg-red-50 rounded transition">
                                                    <Trash2 className="w-4 h-4"/>
                                                </button>
                                            </Td>
                                        )}
                                    </Tr>
                                ))
                            )}
                        </Tbody>
                    </Table>
                </TableContainer>
            </div>
        </Modal>
    );
}
