import { Users, ShoppingCart, FileText, Menu } from 'lucide-react';

interface SidebarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
  isCollapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ currentPage, onNavigate, isCollapsed, onToggle }: SidebarProps) {
  const menuItems: {
    id: string;
    label: string;
    icon: typeof Users;
    disabled?: boolean;
    disabledHint?: string;
  }[] = [
    { id: 'profiles', label: 'Profiles', icon: Users },
    {
      id: 'orders',
      label: 'Orders',
      icon: ShoppingCart,
      disabled: true,
      disabledHint: 'In progress',
    },
    { id: 'reports', label: 'Reports', icon: FileText },
  ];

  return (
    <aside className={`bg-white border-r border-gray-200 min-h-screen fixed left-0 top-16 transition-all duration-300 ${
      isCollapsed ? 'w-16' : 'w-64'
    }`}>
      <nav className={isCollapsed ? 'p-2' : 'p-4'}>
        <button
          onClick={onToggle}
          className={`w-full flex items-center justify-center ${isCollapsed ? 'px-2' : 'px-4'} py-3 mb-4 text-gray-700 hover:bg-gray-100 rounded-lg transition`}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <Menu className="w-5 h-5" />
        </button>
        <ul className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const disabled = Boolean(item.disabled);
            const isActive = !disabled && currentPage === item.id;
            return (
              <li key={item.id} className="relative group">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (!disabled) onNavigate(item.id);
                  }}
                  title={disabled ? item.disabledHint : undefined}
                  className={`w-full flex items-center ${isCollapsed ? 'justify-center px-2' : 'space-x-3 px-4'} py-3 rounded-lg font-medium transition ${
                    disabled
                      ? 'text-gray-400 cursor-not-allowed opacity-60'
                      : isActive
                        ? 'bg-primary text-white'
                        : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  {!isCollapsed && (
                    <span className="flex items-center gap-2 min-w-0">
                      <span>{item.label}</span>
                      {disabled && item.disabledHint ? (
                        <span className="text-[10px] font-normal uppercase tracking-wide text-gray-400">
                          {item.disabledHint}
                        </span>
                      ) : null}
                    </span>
                  )}
                </button>
                {isCollapsed && (
                  <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 whitespace-nowrap pointer-events-none z-50">
                    {disabled && item.disabledHint
                      ? `${item.label} — ${item.disabledHint}`
                      : item.label}
                    <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-gray-900"></div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
