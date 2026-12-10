/**
 * ClientSearchCombobox Component
 * 
 * Searchable combobox for selecting clients with API-based search
 * Uses Command component from shadcn/ui
 */

import { useState, useEffect } from 'react';
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import Button from '@/shared/ui/primitives/Button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/shared/ui/shadcn/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/shadcn/popover';
import { useGetAccountsByType } from '@/features/financials/api/financialCenterQueries';
import { useGetClient } from '@/features/clients/api/clientQueries';
import { useDebounce } from '@/shared/hooks/useDebounce';

interface ClientSearchComboboxProps {
  value: string;
  onChange: (value: string, clientName?: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

const ClientSearchCombobox = ({
  value,
  onChange,
  placeholder = 'اختر عميل...',
  disabled = false,
}: ClientSearchComboboxProps) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  // Fetch clients with search
  const { data: clientsData, isLoading } = useGetAccountsByType(
    'client',
    {
      search: debouncedSearch,
      per_page: 50, // Increased to ensure selected client is in results
    },
    true // Always fetch to ensure selected client is available
  );

  // Fetch selected client details directly from the clients endpoint if we have a value
  const { data: selectedClientData } = useGetClient(Number(value));

  const clients = clientsData?.accounts || [];
  // The balance lives on the account row; the /clients/{id} record has none, so reading it there
  // always showed 0.00. When the account is not in the current results the balance is unknown,
  // and is left undefined rather than shown as a false zero.
  const selectedAccount = clients.find((c) => String(c.id) === value);
  const selectedClient = selectedClientData
    ? {
        id: selectedClientData.id,
        name: selectedClientData.name,
        balance: selectedAccount?.balance,
      }
    : selectedAccount;

  // Keep selected client in list even when searching
  const displayClients = selectedClient && !clients.find((c) => String(c.id) === value)
    ? [selectedClient, ...clients]
    : clients;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline-secondary"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between text-right"
          disabled={disabled}
        >
          <span className={cn(!selectedClient && 'text-text-primary/50')}>
            {selectedClient ? selectedClient.name : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="ابحث عن عميل..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {isLoading ? (
              <div className="py-6 text-center">
                <Loader2 className="mx-auto h-4 w-4 animate-spin text-text-primary/50" />
                <p className="mt-2 text-xs text-text-primary/50">جاري البحث...</p>
              </div>
            ) : displayClients.length === 0 ? (
              <CommandEmpty>
                {search ? 'لا توجد نتائج' : 'ابدأ بالكتابة للبحث'}
              </CommandEmpty>
            ) : (
              <CommandGroup>
                {displayClients.map((client) => (
                  <CommandItem
                    key={client.id}
                    value={String(client.id)}
                    onSelect={(currentValue) => {
                      // Only toggle if clicking the same value, otherwise always select
                      const newValue = currentValue === value ? '' : currentValue;
                      const selectedObj = displayClients.find((c) => String(c.id) === currentValue);
                      onChange(newValue, newValue ? selectedObj?.name : '');
                      setOpen(false);
                      setSearch('');
                    }}
                    className="text-right"
                  >
                    <div className="flex-1">
                      <div className="font-medium">{client.name}</div>
                      {client.balance !== undefined && (
                        <div className="text-xs text-text-primary/50">
                          Balance: {new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(client.balance)} SAR
                        </div>
                      )}
                    </div>
                    <Check
                      className={cn(
                        'mr-2 h-4 w-4',
                        value === String(client.id) ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export default ClientSearchCombobox;
