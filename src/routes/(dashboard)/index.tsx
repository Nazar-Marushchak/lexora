import { createFileRoute } from "@tanstack/react-router";
import { ProgressChart } from "@/components/dashboard/progress-chart";
import { StartLearning } from "@/components/dashboard/start-learning";
import { StatsCards } from "@/components/dashboard/stats-cards";
import { UnitsGrid } from "@/components/units/units-grid";
import { testDB } from "@/utils/db-test.functions";

export const Route = createFileRoute("/(dashboard)/")({
	component: RouteComponent,
	loader: async () => {
		const result = await testDB();
		console.log(result);
		return result;
	},
});

function RouteComponent() {
	return (
		<div className="container mx-auto max-w-7xl p-6 lg:p-8">
			{/* Header */}
			<div className="mb-8">
				<h1 className="text-2xl font-bold text-foreground">
					Welcome back, John!
				</h1>
				<p className="text-muted-foreground">
					{"Let's continue your learning journey"}
				</p>
			</div>

			{/* Stats Row */}
			<div className="mb-6">
				<StatsCards />
			</div>

			{/* Main Content Grid */}
			<div className="mb-6 grid gap-6 lg:grid-cols-2">
				<ProgressChart />
				<StartLearning />
			</div>

			{/* Units Section */}
			<UnitsGrid />
		</div>
	);
}
