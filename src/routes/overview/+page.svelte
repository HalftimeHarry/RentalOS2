<script lang="ts">
	import { onMount } from 'svelte';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let now = $state(Date.now());
	let account = $state(new AppContainer().accountService.currentUser());
	const accountService = new AppContainer().accountService;
	const logout = async () => {
		accountService.logout();
		await goto(resolve('/'));
	};

	onMount(async () => {
		property = await new AppContainer().propertyService.getProperty();
		loading = false;
	});
	onMount(() => {
		const timer = window.setInterval(() => (now = Date.now()), 60_000);
		return () => window.clearInterval(timer);
	});

	const money = (value: number) =>
		`$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	const dateText = (value: string) => {
		if (!value) return 'Not recorded';
		const normalized =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const date = new Date(normalized);
		return Number.isNaN(date.getTime())
			? value
			: date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
	};
	const countdown = (value: string) => {
		if (!value) return 'Not recorded';
		const normalized =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const difference = new Date(normalized).getTime() - now;
		if (Number.isNaN(difference)) return 'Not recorded';
		const days = Math.floor(Math.abs(difference) / 86_400_000);
		const hours = Math.floor((Math.abs(difference) % 86_400_000) / 3_600_000);
		return difference >= 0 ? `in ${days}d ${hours}h` : `${days}d ${hours}h overdue`;
	};
	const titleCase = (value: string) => value.replaceAll('_', ' ');
	const greeting = () => {
		const hour = new Date().getHours();
		return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
	};
	const nextRent = (current: Property) =>
		current.payments
			.filter((payment) => payment.type === 'rent' && !payment.isPaid())
			.sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
</script>

<svelte:head><title>Overview | RentalOS2</title></svelte:head>
{#if loading}<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>Loading dashboard...</h1>
			<p class="subtitle">Loading the latest property data.</p>
		</div>
	</div>{:else if !property?.id}<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>Dashboard unavailable</h1>
			<p class="subtitle">No property data was found.</p>
		</div>
	</div>{:else}{@const rental = property.rentalData}{@const nextPayment =
		nextRent(property)}{@const expenses = property.expenses.reduce(
		(total, item) => total + item.amount,
		0
	)}
	<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>{greeting()}, {account?.name || account?.email || 'Admin'}.</h1>
			<p class="subtitle">A current picture of {property.name}.</p>
		</div>
		<div class="overview-actions">
			<span class="status">{titleCase(rental.leaseStatus)}</span><button
				class="logout-button overview-logout"
				type="button"
				onclick={logout}>Log out</button
			>
		</div>
	</div>
	<div class="metrics grid">
		{#each [['Monthly rent', money(rental.monthlyRent), 'From lease'], ['Monthly expenses', money(expenses), `${property.expenses.length} recorded`], ['Net income', money(rental.monthlyRent - expenses), 'Before utilities'], ['Open maintenance', String(property.maintenance.filter((item) => !['completed', 'cancelled'].includes(item.status)).length), 'From maintenance']] as metric (metric[0])}<section
				class="panel"
			>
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
				<div class="amount">{titleCase(rental.availability)}</div>
			</div>
			<div class="row">
				<div>
					<div class="row-title">Lease window</div>
					<div class="row-detail">
						{dateText(rental.leaseStartDate)} to {dateText(rental.leaseEndDate)}
					</div>
				</div>
				<div class="amount">{titleCase(rental.leaseStatus)}</div>
			</div>
			<div class="row">
				<div>
					<div class="row-title">Next rent due</div>
					<div class="row-detail">{countdown(nextPayment?.dueDate || rental.rentDue)}</div>
				</div>
				<div class="amount">{money(nextPayment?.amountDue ?? rental.monthlyRent)}</div>
			</div>
		</section>
		<section class="panel">
			<div class="panel-heading">
				<h2>Recent expenses</h2>
				<a class="link" href={resolve('/expenses')}>All expenses</a>
			</div>
			{#each property.expenses
				.slice(-3)
				.reverse() as expense (expense.id || expense.description)}<div class="row">
					<div>
						<div class="row-title">{expense.description}</div>
						<div class="row-detail">
							{titleCase(expense.category)} · {countdown(expense.expenseDate)}
						</div>
					</div>
					<div class="amount">{money(expense.amount)}</div>
				</div>{/each}
		</section>
	</div>
{/if}
