import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from './ui/sidebar';
import {
  LayoutDashboard,
  PlusCircle,
  LogOut,
  UserCheck,
  CreditCard,
  Building,
  Settings,
  X,
} from 'lucide-react';

export const DashboardSidebar = ({
  activeTab,
  setActiveTab,
  customNavItems,
  role = 'BLOCKER',
  verificationCode,
}) => {
  const { user, logout } = useAuth();
  const { isMobile, setOpenMobile } = useSidebar();
  const navigate = useNavigate();

  // Ensure mobile/tablet drawer automatically closes when activeTab changes
  useEffect(() => {
    if (isMobile) {
      setOpenMobile(false);
    }
  }, [activeTab, isMobile, setOpenMobile]);

  const defaultNavItems =
    role === 'ADMIN'
      ? [
          { id: 'overview', label: 'Admin Overview', icon: LayoutDashboard },
          { id: 'blockers', label: 'Pending Blockers', icon: UserCheck },
          { id: 'listings', label: 'Listing Approvals', icon: Building },
          { id: 'settings', label: 'Platform Settings', icon: Settings },
        ]
      : [
          { id: 'listings', label: 'My Listings', icon: LayoutDashboard },
          { id: 'add', label: 'Add New Property', icon: PlusCircle },
          { id: 'subscription', label: 'Pro Subscription', icon: CreditCard },
        ];

  const items = customNavItems || defaultNavItems;

  const handleSelectItem = (itemId) => {
    setOpenMobile(false);
    setActiveTab(itemId);
  };

  const handleLogout = async () => {
    setOpenMobile(false);
    await logout();
    navigate('/');
  };

  const displayName =
    user?.name ||
    `${user?.firstName || user?.first_name || ''} ${user?.lastName || user?.last_name || ''}`.trim() ||
    (role === 'ADMIN' ? 'Super Admin' : 'Verified Agent');

  const displaySubtitle =
    role === 'ADMIN'
      ? 'Administrator'
      : role === 'BLOCKER'
      ? `Blocker · ${verificationCode || 'VERIFIED'}`
      : 'Member Account';

  return (
    <Sidebar className="border-r border-[#0b471f] bg-[#022d10] text-[#D7E7DC]">
      {/* Sidebar Header with explicit close button on phone/tablet */}
      <SidebarHeader className="p-4 py-5 border-b border-[#0b471f] relative flex flex-col items-center justify-center text-center">
        {isMobile && (
          <button
            type="button"
            onClick={() => setOpenMobile(false)}
            aria-label="Close sidebar"
            className="absolute top-3 right-3 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <b className="text-white text-base sm:text-lg font-bold tracking-tight block text-center leading-snug pr-6 lg:pr-0">
          {displayName}
        </b>
        <span className="text-xs font-bold text-[#ce993e] mt-1 block text-center uppercase tracking-wider">
          {displaySubtitle}
        </span>
      </SidebarHeader>

      {/* Sidebar Content */}
      <SidebarContent className="p-3 space-y-2">
        <SidebarMenu className="gap-1.5">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <SidebarMenuItem key={item.id}>
                <SidebarMenuButton
                  isActive={isActive}
                  onClick={() => handleSelectItem(item.id)}
                  className={`w-full h-10 px-3 rounded-[8px] text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2.5 ${
                    isActive
                      ? 'bg-[#024e1b] text-white shadow-xs ring-2 ring-[#ce993e]'
                      : 'bg-[#063c18]/80 hover:bg-[#024e1b] text-white/90 hover:text-white'
                  } [&_svg]:text-[#ce993e]`}
                >
                  {Icon && <Icon className="w-4 h-4 shrink-0" />}
                  <span className="truncate font-bold">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#ce993e] text-[#072110]">
                      {item.badge}
                    </span>
                  )}
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>

      {/* Sidebar Footer */}
      <SidebarFooter className="p-3 border-t border-[#0b471f]">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleLogout}
              className="w-full h-9 px-3 rounded-[8px] text-xs font-bold text-red-200 hover:text-white hover:bg-red-900/50 transition-colors cursor-pointer flex items-center gap-2 [&_svg]:text-red-300"
            >
              <LogOut className="w-4 h-4" />
              <span>Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};
