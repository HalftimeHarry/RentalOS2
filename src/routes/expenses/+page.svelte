<script lang="ts">
	import { onMount } from 'svelte';
	import { AppContainer } from '$lib/application/AppContainer';
	import { Expense, type ExpenseCategory } from '$lib/domain/Expense';
	import type { Property } from '$lib/domain/Property';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let error = $state('');
	let editorOpen = $state(false);
	let saving = $state(false);
	let saveError = $state('');
	let editingId = $state('');
	let draft = $state({
		description: '',
		category: 'other' as ExpenseCategory,
		amount: 0,
		expenseDate: '',
		vendorId: '',
		notes: ''
	});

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
	const deleteExpense = async (id: string) => {
		if (!property || !confirm('Delete this expense?')) return;
		await new AppContainer().propertyService.deleteChild('expenses', id);
		property.expenses = property.expenses.filter((expense) => expense.id !== id);
	};
	const categories: ExpenseCategory[] = [
		'repair',
		'maintenance',
		'cleaning',
		'delivery',
		'utilities',
		'insurance',
		'tax',
		'hoa',
		'appliance',
		'supplies',
		'landscaping',
		'pest_control',
		'other'
	];
	const openEditor = (expense?: Expense) => {
		editingId = expense?.id ?? '';
		draft = {
			description: expense?.description ?? '',
			category: expense?.category ?? 'other',
			amount: expense?.amount ?? 0,
			expenseDate: expense?.expenseDate ?? '',
			vendorId: expense?.vendorId ?? '',
			notes: expense?.notes ?? ''
		};
		saveError = '';
		editorOpen = true;
	};
	const saveExpense = async () => {
		if (!property) return;
		const expense = property.expenses.find((item) => item.id === editingId);
		saving = true;
		saveError = '';
		try {
			const values = {
				...draft,
				amount: Number(draft.amount),
				vendorId: draft.vendorId,
				vendor: draft.vendorId
			};
			if (expense) Object.assign(expense, values);
			else property.expenses = [...property.expenses, new Expense(values)];
			property = await new AppContainer().propertyService.saveProperty(property);
			editorOpen = false;
		} catch {
			saveError = 'The expense could not be saved.';
		} finally {
			saving = false;
		}
	};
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
		<div class="panel-heading">
			<h2>{property.expenses.length} {property.expenses.length === 1 ? 'item' : 'items'}</h2>
			<button class="button" type="button" onclick={() => openEditor()}>Add expense</button>
		</div>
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
					<button class="button secondary" type="button" onclick={() => openEditor(expense)}
						>Edit</button
					>
					<button class="button danger" type="button" onclick={() => deleteExpense(expense.id)}
						>Delete</button
					>
				</div>
			{/each}
		{/if}
	</section>
{:else}
	<section class="panel">
		<p class="subtitle">{error || 'No property record was found.'}</p>
	</section>
{/if}
{#if editorOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(event) => event.target === event.currentTarget && (editorOpen = false)}
	>
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="expense-editor-title">
			<div class="panel-heading">
				<div>
					<div class="eyebrow">Outgoings</div>
					<h2 id="expense-editor-title">{editingId ? 'Edit expense' : 'Add expense'}</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close expense dialog"
					onclick={() => (editorOpen = false)}>×</button
				>
			</div>
			<div class="form-grid">
				<label>Description<input type="text" bind:value={draft.description} /></label>
				<label
					>Category<select bind:value={draft.category}
						>{#each categories as category (category)}<option value={category}
								>{titleCase(category)}</option
							>{/each}</select
					></label
				>
				<label>Amount<input type="number" min="0" step="0.01" bind:value={draft.amount} /></label>
				<label>Expense date<input type="date" bind:value={draft.expenseDate} /></label>
				<label
					>Vendor<select bind:value={draft.vendorId}
						><option value="">No vendor</option
						>{#each property?.vendors ?? [] as vendor (vendor.id || vendor.name)}<option
								value={vendor.id}>{vendor.name}</option
							>{/each}</select
					></label
				>
				<label class="wide-field"
					>Notes<textarea rows="3" bind:value={draft.notes}></textarea></label
				>
			</div>
			{#if saveError}<p class="form-error">{saveError}</p>{/if}
			<div class="modal-actions">
				<button class="button secondary" type="button" onclick={() => (editorOpen = false)}
					>Cancel</button
				><button class="button primary" type="button" disabled={saving} onclick={saveExpense}
					>{saving ? 'Saving...' : 'Save changes'}</button
				>
			</div>
		</div>
	</div>
{/if}
