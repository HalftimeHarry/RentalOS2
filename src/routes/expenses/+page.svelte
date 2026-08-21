<script lang="ts">
	import { onMount } from 'svelte';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let error = $state('');

	onMount(async () => {
		try {
			property = await new AppContainer().propertyService.getProperty();
			if (!property.id) error = 'No property record was found.';
		} catch {
			error = 'Expenses could not be loaded.';
		} finally {
			loading = false;
		}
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
</script>

<div class="topline">
	<div>
		<div class="eyebrow">Outgoings</div>
		<h1>Expenses</h1>
		<p class="subtitle">A simple record of the costs behind the home.</p>
	</div>
</div>

{#if loading}
	<section class="panel"><p class="subtitle">Loading expenses...</p></section>
{:else if property?.id}
	<section class="panel">
		{#if property.expenses.length === 0}
			<p class="subtitle">No expenses recorded.</p>
		{:else}
			{#each property.expenses as expense (expense.id || expense.description)}
				<div class="row">
					<div>
						<div class="row-title">{expense.description || 'Untitled expense'}</div>
						<div class="row-detail">
							{titleCase(expense.category)} · {formatDate(expense.expenseDate)}
						</div>
					</div>
					<div class="amount">{formatMoney(expense.amount)}</div>
				</div>
			{/each}
		{/if}
	</section>
{:else}
	<section class="panel">
		<p class="subtitle">{error || 'No property record was found.'}</p>
	</section>
{/if}
