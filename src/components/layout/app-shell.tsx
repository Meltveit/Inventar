
"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { useAuth, useUser } from '@/firebase';
import { cn } from '@/lib/utils';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import {
  LayoutDashboard,
  Boxes,
  ClipboardList,
  LogOut,
  Menu,
  Settings,
  Truck,
  PackagePlus,
} from 'lucide-react';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/inventory', label: 'Inventory', icon: Boxes },
  { href: '/goods-receipt', label: 'Varemottak', icon: PackagePlus },
  { href: '/stock-count', label: 'Stock Count', icon: ClipboardList },
  { href: '/suppliers', label: 'Suppliers', icon: Truck },
];

const settingsNavItem = { href: '/settings', label: 'Settings', icon: Settings };


export function AppShell({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const { user } = useUser();
  const router = useRouter();

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      // Force a full page reload to ensure all state is cleared and user is redirected.
      window.location.href = '/login';
    } catch (error) {
      console.error("Error signing out: ", error);
      // Fallback in case of an error during sign out
      router.push('/login');
    }
  };

  const UserAvatar = () => (
    <Avatar className="h-8 w-8">
      <AvatarFallback className="bg-primary text-primary-foreground">
        {user?.displayName?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'U'}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <div className="flex min-h-screen w-full">
      {/* Sidebar for desktop */}
      <aside className="hidden w-64 flex-col border-r bg-card md:flex">
        <div className="flex h-16 items-center border-b px-6">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
            <Icons.logo className="h-6 w-6 text-primary" />
            <span className="font-headline">StockPilot</span>
          </Link>
        </div>
        <nav className="flex-1 overflow-auto py-4">
          <ul className="grid items-start px-4 text-sm font-medium">
            {navItems.map((item) => (
              <li key={item.href}>
                <NavItem href={item.href} label={item.label} icon={item.icon} />
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="flex flex-1 flex-col">
        {/* Header for mobile */}
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b bg-background px-4 md:hidden">
            <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
                <Icons.logo className="h-6 w-6 text-primary" />
                <span className="font-headline">StockPilot</span>
            </Link>
            <MobileNav onSignOut={handleSignOut} />
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
            {children}
        </main>

        {/* Bottom Nav for mobile */}
        <footer className="sticky bottom-0 z-10 border-t bg-card md:hidden">
          <nav className="grid grid-cols-5 items-center justify-around gap-1 p-1">
            {navItems.map((item) => (
              <BottomNavItem key={item.href} href={item.href} label={item.label} icon={item.icon} />
            ))}
          </nav>
        </footer>
      </div>

       {/* User Dropdown for desktop header */}
        <header className="absolute right-4 top-4 hidden md:block">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                       <UserAvatar />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col space-y-1">
                            <p className="text-sm font-medium leading-none">{user?.displayName}</p>
                            <p className="text-xs leading-none text-muted-foreground">{user?.email}</p>
                        </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => router.push('/settings')}>
                        <Settings className="mr-2 h-4 w-4" />
                        <span>{settingsNavItem.label}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleSignOut}>
                        <LogOut className="mr-2 h-4 w-4" />
                        <span>Log out</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </header>
    </div>
  );
}

const NavItem = ({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) => {
  const pathname = usePathname();
  const isActive = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
  return (
    <Link
      href={href}
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary',
        isActive && 'bg-primary/10 text-primary'
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </Link>
  );
};

const BottomNavItem = ({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) => {
    const pathname = usePathname();
    const isActive = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
    return (
      <Link
        href={href}
        className={cn(
          "flex flex-col items-center gap-1 rounded-lg p-2 text-muted-foreground transition-all hover:text-primary",
          isActive && "text-primary"
        )}
      >
        <Icon className="h-5 w-5" />
        <span className="text-xs">{label}</span>
      </Link>
    );
};


const MobileNav = ({ onSignOut }: { onSignOut: () => void }) => {
    const { user } = useUser();
    const router = useRouter();

    return (
        <Sheet>
            <SheetTrigger asChild>
                <Button variant="outline" size="icon">
                    <Menu className="h-5 w-5" />
                    <span className="sr-only">Toggle navigation menu</span>
                </Button>
            </SheetTrigger>
            <SheetContent side="right">
                <nav className="grid gap-6 text-lg font-medium">
                    <Link href="/dashboard" className="flex items-center gap-2 text-lg font-semibold mb-4">
                        <Icons.logo className="h-6 w-6 text-primary" />
                        <span className="sr-only">StockPilot</span>
                    </Link>
                     {navItems.map((item) => (
                        <Link href={item.href} key={item.href} className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                            <item.icon className="h-5 w-5" />
                            {item.label}
                        </Link>
                    ))}
                    <Link href={settingsNavItem.href} className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                        <settingsNavItem.icon className="h-5 w-5" />
                        {settingsNavItem.label}
                    </Link>
                    <div className="absolute bottom-4 right-4 left-4">
                         <Button onClick={onSignOut} className="w-full justify-start">
                             <LogOut className="mr-2 h-4 w-4" />
                             Log out
                         </Button>
                         <div className="flex items-center gap-2 mt-4 p-2 rounded-md bg-muted">
                            <Avatar className="h-9 w-9">
                                <AvatarFallback className="bg-primary text-primary-foreground">
                                    {user?.displayName?.charAt(0).toUpperCase() || 'U'}
                                </AvatarFallback>
                            </Avatar>
                            <div className="overflow-hidden">
                                <p className="text-sm font-medium truncate">{user?.displayName}</p>
                                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                            </div>
                        </div>
                    </div>
                </nav>
            </SheetContent>
        </Sheet>
    )
}
