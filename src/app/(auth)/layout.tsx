import { Icons } from "@/components/icons";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
       <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <Icons.logo className="h-12 w-12 text-primary" />
          <h1 className="mt-4 text-3xl font-bold text-center font-headline">StockPilot</h1>
          <p className="text-muted-foreground text-center">Inventory management made simple.</p>
        </div>
        {children}
      </div>
    </main>
  );
}
