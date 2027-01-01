import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Menu, X, Search } from 'lucide-react';
import Logo from '@/shared/ui/primitives/Logo';

/**
 * Phone and tablet navigation.
 *
 * The horizontal bars hold 8-10 items, which do not fit below about 1024px (employee) or
 * 1280px (admin). Below those widths the bar used to just cut items off (tablet) or hide
 * all of them (phone), leaving no way to reach most pages. The same menu items are now
 * rendered a second time inside this drawer. NavHoverDropdown reads this context: in the
 * drawer it expands in place (an accordion) instead of floating over the page, and closes
 * the drawer after an item is chosen.
 */
const MobileNavContext = createContext<{ mobile: boolean; close: () => void }>({
  mobile: false,
  close: () => {},
});

export const useMobileNav = () => useContext(MobileNavContext);

interface MobileNavDrawerProps {
  /** The same menu items the desktop bar shows. */
  children: ReactNode;
  /** Opens the client search window. */
  onSearch: () => void;
  /** Tailwind class that shows the button only below the desktop breakpoint, e.g. `xl:hidden`. */
  hideFrom: 'lg:hidden' | 'xl:hidden';
}

export const MobileNavDrawer = ({ children, onSearch, hideFrom }: MobileNavDrawerProps) => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label="القائمة"
          className={`${hideFrom} flex items-center justify-center w-10 h-10 flex-shrink-0 rounded-lg bg-white/20 hover:bg-white/30 text-white border border-white/30 transition-all cursor-pointer`}
        >
          <Menu size={20} />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[10010] bg-black/50" />
        <Dialog.Content
          dir="rtl"
          aria-describedby={undefined}
          className="fixed top-0 right-0 bottom-0 z-[10011] w-[85vw] max-w-sm flex flex-col shadow-2xl outline-none"
          style={{ backgroundImage: 'var(--token-navbar-bg)', color: 'var(--token-navbar-text)' }}
        >
          <div className="flex items-center justify-between px-4 h-16 flex-shrink-0 border-b border-white/25">
            <Dialog.Title asChild>
              <div><Logo /></div>
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="إغلاق"
                className="flex items-center justify-center w-10 h-10 rounded-lg bg-white/20 hover:bg-white/30 text-white border border-white/30 cursor-pointer"
              >
                <X size={20} />
              </button>
            </Dialog.Close>
          </div>

          <MobileNavContext.Provider value={{ mobile: true, close }}>
            {/* Any link chosen in the drawer closes it; modal-opening items close it through NavHoverDropdown. */}
            <div
              className="flex-1 overflow-y-auto p-3 flex flex-col gap-1.5 [&>a]:w-full [&>a]:py-3 [&>a]:text-sm"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('a')) close();
              }}
            >
              <button
                type="button"
                onClick={() => {
                  close();
                  onSearch();
                }}
                className="flex items-center gap-2 w-full px-3 py-3 mb-1 rounded-lg text-sm bg-white/20 border border-white/30 text-white cursor-pointer"
              >
                <Search size={16} />
                <span>بحث عن عميل...</span>
              </button>
              {children}
            </div>
          </MobileNavContext.Provider>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
