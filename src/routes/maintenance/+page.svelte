<script lang="ts">
	import { onMount } from 'svelte';
	import { AppContainer } from '$lib/application/AppContainer';
	import { MaintenanceRecord, type MaintenanceStatus } from '$lib/domain/MaintenanceRecord';
	import type { Property } from '$lib/domain/Property';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let error = $state('');
	let editorOpen = $state(false);
	let saving = $state(false);
	let saveError = $state('');
	let editingId = $state('');
	let draft = $state({
		title: '',
		description: '',
		vendor: '',
		reportedDate: '',
		scheduledDate: '',
		completedDate: '',
		status: 'reported' as MaintenanceStatus,
		estimatedCost: 0,
		actualCost: 0,
		notes: ''
	});

	onMount(async () => {
		try {
			property = await new AppContainer().propertyService.getProperty();
			if (!property.id) error = 'No property record was found.';
		} catch {
			error = 'Maintenance records could not be loaded.';
		} finally {
			loading = false;
		}
	});

	const formatMoney = (value: number) =>
		`$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	const formatDate = (value: string) => {
		if (!value) return 'Date not recorded';
		const normalizedValue =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const date = new Date(normalizedValue);
		return Number.isNaN(date.getTime())
			? value
			: date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
	};
	const deleteMaintenance = async (id: string) => {
		if (!property || !confirm('Delete this maintenance record?')) return;
		await new AppContainer().propertyService.deleteChild('maintenance', id);
		property.maintenance = property.maintenance.filter((item) => item.id !== id);
	};
	const titleCase = (value: string) => value.replaceAll('_', ' ');
	const openEditor = (item?: Property['maintenance'][number]) => {
		editingId = item?.id ?? '';
		draft = {
			title: item?.title ?? '',
			description: item?.description ?? '',
			vendor: item?.vendor || item?.vendorId || '',
			reportedDate: item?.reportedDate ?? '',
			scheduledDate: item?.scheduledDate ?? '',
			completedDate: item?.completedDate ?? '',
			status: item?.status ?? 'reported',
			estimatedCost: item?.estimatedCost ?? 0,
			actualCost: item?.actualCost ?? 0,
			notes: item?.notes ?? ''
		};
		saveError = '';
		editorOpen = true;
	};
	const saveMaintenance = async () => {
		if (!property) return;
		saving = true;
		saveError = '';
		try {
			const item = property.maintenance.find((record) => record.id === editingId);
			const values = {
				...draft,
				estimatedCost: Number(draft.estimatedCost),
				actualCost: Number(draft.actualCost)
			};
			if (item) Object.assign(item, values);
			const saved = await new AppContainer().propertyService.saveMaintenance(
				property.id,
				new MaintenanceRecord({ id: editingId, ...values })
			);
			if (item) Object.assign(item, saved);
			else property.maintenance = [...property.maintenance, saved];
			editorOpen = false;
		} catch {
			saveError = 'The maintenance record could not be saved.';
		} finally {
			saving = false;
		}
	};
</script>

<div class="topline">
	<div>
		<div class="eyebrow">Property care</div>
		<h1>Maintenance</h1>
		<p class="subtitle">Keep open work visible from report to completion.</p>
	</div>
</div>

{#if loading}
	<section class="panel"><p class="subtitle">Loading maintenance...</p></section>
{:else if property?.id}
	<section class="panel">
		<div class="panel-heading">
			<h2>{property.maintenance.length} {property.maintenance.length === 1 ? 'item' : 'items'}</h2>
			<button class="button" type="button" onclick={() => openEditor()}>Add maintenance</button>
		</div>
		{#if property.maintenance.length === 0}<p class="subtitle">
				No maintenance records recorded.
			</p>{:else}{#each property.maintenance as item (item.id || item.title)}<div class="row">
					<div>
						<div class="row-title">{item.title || 'Untitled maintenance'}</div>
						<div class="row-detail">
							{titleCase(item.status)}{item.vendorName
								? ` · ${item.vendorName}`
								: ''}{item.scheduledDate
								? ` · Scheduled ${formatDate(item.scheduledDate)}`
								: item.reportedDate
									? ` · Reported ${formatDate(item.reportedDate)}`
									: ''}
						</div>
					</div>
					<div>
						<div class="amount">
							{item.estimatedCost
								? `Est. ${formatMoney(item.estimatedCost)}`
								: item.actualCost
									? formatMoney(item.actualCost)
									: ''}
						</div>
						<div class="row-detail">{titleCase(item.status)}</div>
					</div>
					<button class="button secondary" type="button" onclick={() => openEditor(item)}
						>Edit</button
					>
					<button class="button danger" type="button" onclick={() => deleteMaintenance(item.id)}
						>Delete</button
					>
				</div>{/each}{/if}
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
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="maintenance-editor-title">
			<div class="panel-heading">
				<div>
					<div class="eyebrow">Maintenance</div>
					<h2 id="maintenance-editor-title">
						{editingId ? 'Edit maintenance' : 'Add maintenance'}
					</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close maintenance dialog"
					onclick={() => (editorOpen = false)}>×</button
				>
			</div>
			<div class="form-grid">
				<label>Title<input type="text" bind:value={draft.title} /></label>
				<label
					>Vendor<select bind:value={draft.vendor}
						><option value="">No vendor</option
						>{#each property?.vendors ?? [] as vendor (vendor.id || vendor.name)}<option
								value={vendor.id}>{vendor.name}</option
							>{/each}</select
					></label
				>
				<label class="wide-field"
					>Description<textarea rows="3" bind:value={draft.description}></textarea></label
				>
				<label>Reported date<input type="date" bind:value={draft.reportedDate} /></label>
				<label>Scheduled date<input type="date" bind:value={draft.scheduledDate} /></label>
				<label>Completed date<input type="date" bind:value={draft.completedDate} /></label>
				<label
					>Status<select bind:value={draft.status}
						><option value="reported">Reported</option><option value="scheduled">Scheduled</option
						><option value="in_progress">In progress</option><option value="completed"
							>Completed</option
						><option value="cancelled">Cancelled</option></select
					></label
				>
				<label
					>Estimated cost<input
						type="number"
						min="0"
						step="0.01"
						bind:value={draft.estimatedCost}
					/></label
				>
				<label
					>Actual cost<input
						type="number"
						min="0"
						step="0.01"
						bind:value={draft.actualCost}
					/></label
				>
				<label class="wide-field"
					>Notes<textarea rows="3" bind:value={draft.notes}></textarea></label
				>
			</div>
			{#if saveError}<p class="form-error">{saveError}</p>{/if}
			<div class="modal-actions">
				<button class="button secondary" type="button" onclick={() => (editorOpen = false)}
					>Cancel</button
				><button class="button primary" type="button" disabled={saving} onclick={saveMaintenance}
					>{saving ? 'Saving...' : 'Save changes'}</button
				>
			</div>
		</div>
	</div>
{/if}
