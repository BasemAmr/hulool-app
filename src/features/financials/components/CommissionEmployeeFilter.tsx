import React from 'react';
import { ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/shadcn/popover';

interface CommissionEmployeeFilterProps {
  employees: { id: number; display_name: string }[];
  selected: number[];
  /** An empty list means every employee. */
  onChange: (ids: number[]) => void;
}

const optionClass = 'flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-semibold cursor-pointer hover:bg-muted';

export const CommissionEmployeeFilter: React.FC<CommissionEmployeeFilterProps> = ({ employees, selected, onChange }) => {
  const names = employees.filter((employee) => selected.includes(Number(employee.id))).map((employee) => employee.display_name);
  const label = !selected.length ? 'كل الموظفين' : names.length > 2 ? `${names.length} موظفين` : names.join('، ');

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={names.join('، ') || label}
          className="flex h-9 w-40 shrink-0 items-center justify-between gap-1 rounded-lg border border-border-default bg-background/50 px-2.5 text-xs font-medium text-text-primary shadow-sm cursor-pointer"
        >
          <span className="truncate">{label}</span>
          <ChevronDown size={14} className="shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" align="start" className="z-[9999] w-56 max-h-72 overflow-y-auto bg-card p-1.5">
        <label className={optionClass}>
          <input type="checkbox" checked={!selected.length} onChange={() => onChange([])} />
          كل الموظفين
        </label>
        {employees.map((employee) => {
          const id = Number(employee.id);
          return (
            <label key={id} className={optionClass}>
              <input
                type="checkbox"
                checked={selected.includes(id)}
                onChange={(event) => onChange(event.target.checked ? [...selected, id] : selected.filter((other) => other !== id))}
              />
              {employee.display_name}
            </label>
          );
        })}
      </PopoverContent>
    </Popover>
  );
};
