
import React from 'react';

interface ControlGroupProps {
    label: string;
    children: React.ReactNode;
    className?: string;
}
export const ControlGroup: React.FC<ControlGroupProps> = ({ label, children, className }) => (
    <div className={`flex flex-col ${className}`}>
        <label className="text-sm font-medium text-gray-400 mb-1">{label}</label>
        {children}
    </div>
);

interface SliderProps {
    id: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    unit?: string;
    disabled?: boolean;
}
export const Slider: React.FC<SliderProps> = ({ id, value, min, max, step, onChange, unit, disabled }) => (
    <div>
        <input
            type="range"
            id={id}
            name={id}
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={onChange}
            disabled={disabled}
            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer disabled:cursor-not-allowed"
        />
        <div className="text-right text-xs text-gray-500 pr-1">
            {value.toFixed(unit === 's' || unit === 'BPM' ? 2 : (step < 1 ? 2 : 0))}
            {unit && <span className="ml-1">{unit}</span>}
        </div>
    </div>
);


interface SelectProps {
    id: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
    options: { value: string; label: string }[];
    disabled?: boolean;
}
export const Select: React.FC<SelectProps> = ({ id, value, onChange, options, disabled }) => (
    <select
        id={id}
        name={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className="w-full bg-gray-700 border border-gray-600 text-white text-sm rounded-md focus:ring-red-500 focus:border-red-500 block p-2"
    >
        {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary';
    children: React.ReactNode;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ children, variant = 'primary', className, ...props }, ref) => {
    const baseClasses = "px-4 py-2 text-sm font-semibold rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 transition-all duration-150 flex items-center justify-center gap-2";
    const variantClasses = variant === 'primary'
        ? "bg-red-600 text-white hover:bg-red-700 focus:ring-red-500"
        : "bg-gray-600 text-gray-200 hover:bg-gray-700 focus:ring-gray-500";
    return (
        <button ref={ref} className={`${baseClasses} ${variantClasses} ${className}`} {...props}>
            {children}
        </button>
    );
});

interface ToggleSwitchProps {
    id: string;
    isOn: boolean;
    onToggle: (isOn: boolean) => void;
    onLabel?: string;
    offLabel?: string;
}
export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ id, isOn, onToggle, onLabel = "On", offLabel = "Off" }) => {
    return (
        <div
            onClick={() => onToggle(!isOn)}
            className="w-full flex items-center cursor-pointer bg-gray-700 rounded-md p-1 justify-around text-sm font-medium"
        >
            <span className={`px-3 py-1 rounded-md transition-colors ${!isOn ? 'bg-red-600 text-white shadow' : 'text-gray-400'}`}>{offLabel}</span>
            <span className={`px-3 py-1 rounded-md transition-colors ${isOn ? 'bg-red-600 text-white shadow' : 'text-gray-400'}`}>{onLabel}</span>
        </div>
    );
};
