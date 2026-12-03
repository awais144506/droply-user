import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SiteHeader } from "@/components/layout/site-header";
import { TermsAgreementModal } from "@/components/layout/TermsAgreementModal";
import { PendingOrdersNotifier } from "@/features/sales/requests/components/PendingOrdersNotifier";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <>
      <link rel="manifest" href="/manifest-admin.json" />
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <SiteHeader />
          <PendingOrdersNotifier requestsRoute="/sales/requests?status=ALL" />
          <main className="flex flex-1 flex-col gap-4 p-4 lg:p-6 min-w-0 w-full">
            {children}
            <TermsAgreementModal />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </>
  );
}