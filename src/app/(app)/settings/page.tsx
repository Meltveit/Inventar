'use client';

import { useUser } from '@/firebase';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function SettingsPage() {
    const { user, isUserLoading } = useUser();

    if (isUserLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        )
    }

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center">
                <p className="text-lg font-semibold">Please log in</p>
                <p className="text-muted-foreground mb-4">You need to be logged in to view this page.</p>
                <Button asChild>
                    <Link href="/login">Log In</Link>
                </Button>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-8">
            <div>
                <h1 className="text-3xl font-bold font-headline">Innstillinger</h1>
                <p className="text-muted-foreground">Administrer dine konto- og applikasjonsinnstillinger.</p>
            </div>
        </div>
    );
}
