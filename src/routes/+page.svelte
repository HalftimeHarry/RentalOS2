<script lang="ts">
	import { onMount } from 'svelte';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';
	import { resolve } from '$app/paths';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	onMount(async () => {
		property = await new AppContainer().propertyService.getProperty();
		loading = false;
	});
	let now = $state(Date.now());
	onMount(() => {
		const timer = window.setInterval(() => (now = Date.now()), 60_000);
		return () => window.clearInterval(timer);
	});
	const formatMoney = (value: number) =>
		`$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	const formatDate = (value: string) => {
		if (!value) return 'Date not recorded';
		const normalizedValue =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const date = new Date(
			normalizedValue.includes('T') ? normalizedValue : `${normalizedValue}T00:00:00`
		);
		if (Number.isNaN(date.getTime())) return value;
		const difference = date.getTime() - now;
		const days = Math.floor(Math.abs(difference) / 86_400_000);
		const hours = Math.floor((Math.abs(difference) % 86_400_000) / 3_600_000);
		return difference > 0 ? `in ${days}d ${hours}h` : `${days}d ${hours}h ago`;
	};
	const titleCase = (value: string) => value.replaceAll('_', ' ');
	const getNextRentPayment = (currentProperty: Property) =>
		currentProperty.payments
			.filter((payment) => payment.type === 'rent' && !payment.isPaid())
			.sort((first, second) => first.dueDate.localeCompare(second.dueDate))[0];
	const rental = $derived(property?.rentalData);
	const monthlyExpenses = $derived(
		property?.expenses.reduce((total, expense) => total + expense.amount, 0) ?? 0
	);
	const openMaintenance = $derived(
		property?.maintenance.filter((item) => !['completed', 'cancelled'].includes(item.status))
			.length ?? 0
	);
	const metrics = $derived([
		['Monthly rent', formatMoney(rental?.monthlyRent ?? 0), 'From lease'],
		[
			'Monthly expenses',
			formatMoney(monthlyExpenses),
			`${property?.expenses.length ?? 0} recorded`
		],
		['Net income', formatMoney((rental?.monthlyRent ?? 0) - monthlyExpenses), 'Before utilities'],
		['Open maintenance', String(openMaintenance), 'From maintenance']
	]);
</script>

{#if loading}
	<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>Loading dashboard...</h1>
			<p class="subtitle">Loading the latest PocketBase property data.</p>
		</div>
	</div>
{:else if !property?.id || !rental}
	<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>Dashboard unavailable</h1>
			<p class="subtitle">No property data was found.</p>
		</div>
	</div>
{:else}
	{@const nextRentPayment = getNextRentPayment(property)}
	<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>Good morning, landlord.</h1>
			<p class="subtitle">A calm, current picture of {rental.propertyName || property.name}.</p>
		</div>
		<span class="status">{titleCase(rental.leaseStatus)}</span>
	</div>
	<div class="metrics grid">
		{#each metrics as metric (metric[0])}<section class="panel">
				<div class="metric-label">{metric[0]}</div>
				<div class="metric-value">{metric[1]}</div>
				<div class="metric-sub">{metric[2]}</div>
			</section>{/each}
	</div>
	<div class="two-col grid">
		<section class="panel">
			<div class="panel-heading">
				<h2>Rental snapshot</h2>
				<a class="link" href={resolve('/rental')}>View details</a>
			</div>
			<div class="row">
				<div>
					<div class="row-title">Current tenant</div>
					<div class="row-detail">{rental.getTenantFullName()}</div>
				</div>
				<div class="amount">Occupied</div>
			</div>
			<div class="row">
				<div>
					<div class="row-title">Lease window</div>
					<div class="row-detail">{rental.leaseStartDate} to {rental.leaseEndDate}</div>
				</div>
				<div class="amount">12 months</div>
			</div>
			<div class="row">
				<div>
					<div class="row-title">Next rent due</div>
					<div class="row-detail">{formatDate(nextRentPayment?.dueDate || rental.rentDue)}</div>
				</div>
				<div class="amount">{formatMoney(nextRentPayment?.amountDue ?? rental.monthlyRent)}</div>
			</div>
		</section>
		<section class="panel">
			<div class="panel-heading">
				<h2>Recent expenses</h2>
				<a class="link" href={resolve('/expenses')}>All expenses</a>
			</div>
			{#if property.expenses.length === 0}
				<p class="subtitle">No expenses recorded.</p>
			{:else}{#each property.expenses as expense (expense.id || expense.description)}<div
						class="row"
					>
						<div>
							<div class="row-title">{expense.description}</div>
							<div class="row-detail">
								{titleCase(expense.category)} · {formatDate(expense.expenseDate)}
							</div>
						</div>
						<div class="amount">{formatMoney(expense.amount)}</div>
					</div>{/each}{/if}
		</section>
	</div>
{/if}
