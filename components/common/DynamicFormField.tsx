// 动态表单字段组件
import React from 'react';
import { FormFieldConfig } from '../../config/inspectionFormConfig';
import { FormInput, FormSelect } from './FormFields';
import { useLanguage } from '../../contexts/LanguageContext';

interface DynamicFormFieldProps {
  config: FormFieldConfig;
  value: any;
  onChange: (name: string, value: any) => void;
  disabled?: boolean;
  options?: Array<{ value: string; label: string }>;
}

export const DynamicFormField: React.FC<DynamicFormFieldProps> = ({
  config,
  value,
  onChange,
  disabled = false,
  options = [],
}) => {
  const { t } = useLanguage();
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value: newValue, type } = e.target;
    let val: any = newValue;
    
    if (type === 'number') {
      val = newValue === '' ? 0 : Number(newValue);
    } else if (type === 'checkbox') {
      val = (e.target as HTMLInputElement).checked;
    }
    
    onChange(name, val);
  };

  const commonProps = {
    label: t(config.labelKey),
    name: config.name,
    value: value || '',
    onChange: handleChange,
    disabled: disabled || config.disabled,
    required: config.required,
    placeholder: config.placeholderKey ? t(config.placeholderKey) : undefined,
  };

  switch (config.type) {
    case 'select':
      return (
        <FormSelect
          {...commonProps}
          options={options.length > 0 ? options : config.options || []}
        />
      );
    
    case 'checkbox':
      return (
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            name={config.name}
            checked={!!value}
            onChange={handleChange}
            disabled={disabled || config.disabled}
            className="h-4 w-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
          />
          <label className="text-sm font-medium text-gray-700">
            {t(config.labelKey)}
          </label>
        </div>
      );
    
    case 'date':
      return (
        <FormInput
          {...commonProps}
          type="date"
        />
      );
    
    case 'number':
      return (
        <FormInput
          {...commonProps}
          type="number"
          min="0"
        />
      );
    
    case 'text':
    default:
      const hasOptions = options.length > 0;
      return (
        <>
          <FormInput
            {...commonProps}
            type="text"
            list={hasOptions ? `${config.name}-list` : undefined}
          />
          {hasOptions && (
            <datalist id={`${config.name}-list`}>
              {options.map((opt, idx) => (
                <option key={`${opt.value}-${idx}`} value={opt.value} />
              ))}
            </datalist>
          )}
        </>
      );
  }
};
