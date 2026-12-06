import dashboardData from "@/data/dashboard-data.json";
import { TexnoModaDashboard } from "@/components/dashboard/TexnoModaDashboard";
import type { DashboardData } from "@/types/dashboard";

export default function HomePage() {
  return <TexnoModaDashboard data={dashboardData as unknown as DashboardData} />;
}
