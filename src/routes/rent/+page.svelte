<script lang="ts">
	import { onMount } from 'svelte';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';
	import {
		RentPayment,
		type PaymentMethod,
		type PaymentType,
		type RentPaymentStatus
	} from '$lib/domain/RentPayment';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let error = $state('');
	let editorOpen = $state(false);
	let saving = $state(false);
	let saveError = $state('');
	let editingId = $state('');
	let draft = $state({
		amountDue: 0,
		amountPaid: 0,
		dueDate: '',
		paidDate: '',
		paymentMethod: 'bank_transfer' as PaymentMethod,
		type: 'rent' as PaymentType,
		status: 'paid' as RentPaymentStatus,
		notes: ''
	});
	const sdgeType: PaymentType = 'SDG&E';
	const attType: PaymentType = 'AT&T';

	onMount(async () => {
		try {
			property = await new AppContainer().propertyService.getProperty();
			if (!property.id) error = 'No property record was found.';
		} catch {
			error = 'Rent payments could not be loaded.';
		} finally {
			loading = false;
		}
	});

	const formatMoney = (value: number) =>
		`$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	const formatDate = (value: string) => {
		if (!value) return 'Not recorded';
		const normalizedValue =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const date = new Date(
			normalizedValue.includes('T') ? normalizedValue : `${normalizedValue}T00:00:00`
		);
		return Number.isNaN(date.getTime())
			? value
			: date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
	};
	const titleCase = (value: string) => value.replaceAll('_', ' ');
	const deletePayment = async (id: string) => {
		if (!property || !confirm('Delete this payment?')) return;
		await new AppContainer().propertyService.deleteChild('payments', id);
		property.payments = property.payments.filter((payment) => payment.id !== id);
	};
	const openEditor = (payment?: RentPayment) => {
		editingId = payment?.id ?? '';
		draft = {
			amountDue: payment?.amountDue ?? property?.rentalData.monthlyRent ?? 0,
			amountPaid: payment?.amountPaid ?? 0,
			dueDate: payment?.dueDate ?? '',
			paidDate: payment?.paidDate ?? '',
			paymentMethod: payment?.paymentMethod ?? 'bank_transfer',
			type: payment?.type ?? 'rent',
			status: payment?.status ?? 'due',
			notes: payment?.notes ?? ''
		};
		saveError = '';
		editorOpen = true;
	};
	const savePayment = async () => {
		if (!property) return;
		saving = true;
		saveError = '';
		try {
			const payment = new RentPayment({
				id: editingId,
				...draft,
				amountDue: Number(draft.amountDue),
				amountPaid: Number(draft.amountPaid)
			});
			if (editingId) {
				const index = property.payments.findIndex((item) => item.id === editingId);
				if (index >= 0) property.payments[index] = payment;
			} else property.payments = [...property.payments, payment];
			property = await new AppContainer().propertyService.saveProperty(property);
			editorOpen = false;
		} catch {
			saveError = 'The payment could not be saved.';
		} finally {
			saving = false;
		}
	};
</script>

<div class="topline">
	<div>
		<div class="eyebrow">Cash flow</div>
		<h1>Rent payments</h1>
		<p class="subtitle">Track what is due, paid, partial, late, or waived.</p>
	</div>
</div>

{#if loading}
	<section class="panel"><p class="subtitle">Loading rent payments...</p></section>
{:else if property?.id}
	<section class="panel">
		<div class="panel-heading">
			<h2>Payment history</h2>
			<button class="button" type="button" onclick={() => openEditor()}>Add payment</button>
		</div>
		{#if property.payments.length === 0}
			<p class="subtitle">No rent payments recorded.</p>
		{:else}
			{#each property.payments as payment (payment.id || payment.dueDate)}
				<div class="row">
					<div>
						<div class="row-title">{formatDate(payment.dueDate)}</div>
						<div class="row-detail">
							{payment.type} · Due {formatDate(payment.dueDate)} · {titleCase(
								payment.paymentMethod
							)}
						</div>
					</div>
					<div>
						<div class="amount">{formatMoney(payment.amountPaid || payment.amountDue)}</div>
						<div class="row-detail">{titleCase(payment.status)}</div>
					</div>
					<button class="button secondary" type="button" onclick={() => openEditor(payment)}
						>Edit</button
					>
					<button class="button danger" type="button" onclick={() => deletePayment(payment.id)}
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
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="payment-editor-title">
			<div class="panel-heading">
				<div>
					<div class="eyebrow">Cash flow</div>
					<h2 id="payment-editor-title">{editingId ? 'Edit payment' : 'Add payment'}</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close payment dialog"
					onclick={() => (editorOpen = false)}>×</button
				>
			</div>
			<div class="form-grid">
				<label
					>Amount due<input type="number" min="0" step="0.01" bind:value={draft.amountDue} /></label
				>
				<label
					>Amount paid<input
						type="number"
						min="0"
						step="0.01"
						bind:value={draft.amountPaid}
					/></label
				>
				<label>Due date<input type="date" bind:value={draft.dueDate} /></label>
				<label>Paid date<input type="date" bind:value={draft.paidDate} /></label>
				<label
					>Payment method<select bind:value={draft.paymentMethod}
						><option value="cash">Cash</option><option value="check">Check</option><option
							value="bank_transfer">Bank transfer</option
						><option value="card">Card</option><option value="other">Other</option></select
					></label
				>
				<label
					>Status<select bind:value={draft.status}
						><option value="due">Due</option><option value="paid">Paid</option><option
							value="partial">Partial</option
						><option value="late">Late</option><option value="waived">Waived</option></select
					></label
				>
				<label
					>Type<select bind:value={draft.type}
						><option value="rent">Rent</option><option value={sdgeType}>SDG&amp;E</option><option
							value={attType}>AT&amp;T</option
						></select
					>
				</label>
				<label class="wide-field"
					>Notes<textarea rows="3" bind:value={draft.notes}></textarea></label
				>
			</div>
			{#if saveError}<p class="form-error">{saveError}</p>{/if}
			<div class="modal-actions">
				<button class="button secondary" type="button" onclick={() => (editorOpen = false)}
					>Cancel</button
				><button class="button primary" type="button" disabled={saving} onclick={savePayment}
					>{saving ? 'Saving...' : 'Save payment'}</button
				>
			</div>
		</div>
	</div>
{/if}
