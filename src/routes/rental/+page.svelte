<script lang="ts">
	import { onMount } from 'svelte';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let loadError = $state('');
	let editLeaseOpen = $state(false);
	let savingLease = $state(false);
	let saveError = $state('');
	let editRentalOpen = $state(false);
	let savingRental = $state(false);
	let rentalSaveError = $state('');
	let editEmergencyOpen = $state(false);
	let savingEmergency = $state(false);
	let emergencySaveError = $state('');
	let now = $state(Date.now());
	let utilityPage = $state(0);
	let utilityTab = $state<'collected' | 'pending'>('collected');
	let draftLease = $state({
		leaseStartDate: '',
		leaseEndDate: '',
		leaseStatus: 'active',
		monthlyRent: 0,
		securityDeposit: 0
	});
	let draftRental = $state({ monthlyRent: 0, securityDeposit: 0, bedrooms: 0, bathrooms: 0 });
	let draftEmergency = $state({ name: '', phone: '' });

	onMount(async () => {
		try {
			property = await new AppContainer().propertyService.getProperty();
			if (!property.id) loadError = 'No property record was found.';
		} catch {
			loadError = 'Rental details could not be loaded.';
		} finally {
			loading = false;
		}
	});
	onMount(() => {
		const timer = window.setInterval(() => (now = Date.now()), 60_000);
		return () => window.clearInterval(timer);
	});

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
	const formatMoney = (value: number) => `$${value.toLocaleString('en-US')}`;
	const titleCase = (value: string) => value.replaceAll('_', ' ');
	const getNextRentPayment = (currentProperty: Property) =>
		currentProperty.payments
			.filter((payment) => payment.type === 'rent' && !payment.isPaid())
			.sort((first, second) => first.dueDate.localeCompare(second.dueDate))[0];
	const utilitiesPerPage = 2;
	const filteredUtilities = (utilities: Property['rentalData']['utilityCollections']) =>
		utilities.filter((utility) => utility.status === utilityTab);
	const rentDueCountdown = (value: string) => {
		if (!value) return '';
		const normalizedValue =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const dueDate = new Date(normalizedValue);
		if (Number.isNaN(dueDate.getTime())) return '';
		const difference = dueDate.getTime() - now;
		const days = Math.floor(Math.abs(difference) / 86_400_000);
		const hours = Math.floor((Math.abs(difference) % 86_400_000) / 3_600_000);
		return difference >= 0 ? `in ${days}d ${hours}h` : `${days}d ${hours}h overdue`;
	};
	const openLeaseEditor = (rental: Property['rentalData']) => {
		draftLease = {
			leaseStartDate: rental.leaseStartDate,
			leaseEndDate: rental.leaseEndDate,
			leaseStatus: rental.leaseStatus,
			monthlyRent: rental.monthlyRent,
			securityDeposit: rental.securityDeposit
		};
		saveError = '';
		editLeaseOpen = true;
	};
	const saveLease = async () => {
		if (!property) return;
		savingLease = true;
		saveError = '';
		try {
			property.rentalData.leaseStartDate = draftLease.leaseStartDate;
			property.rentalData.leaseEndDate = draftLease.leaseEndDate;
			property.rentalData.leaseStatus =
				draftLease.leaseStatus as typeof property.rentalData.leaseStatus;
			property.rentalData.monthlyRent = Number(draftLease.monthlyRent);
			property.rentalData.securityDeposit = Number(draftLease.securityDeposit);
			property = await new AppContainer().propertyService.saveProperty(property);
			editLeaseOpen = false;
		} catch {
			saveError = 'The lease could not be saved.';
		} finally {
			savingLease = false;
		}
	};
	const openRentalEditor = (rental: Property['rentalData']) => {
		draftRental = {
			monthlyRent: rental.monthlyRent,
			securityDeposit: rental.securityDeposit,
			bedrooms: property?.bedrooms ?? rental.bedrooms,
			bathrooms: property?.bathrooms ?? rental.bathrooms
		};
		rentalSaveError = '';
		editRentalOpen = true;
	};
	const saveRental = async () => {
		if (!property) return;
		savingRental = true;
		rentalSaveError = '';
		try {
			property.rentalData.monthlyRent = Number(draftRental.monthlyRent);
			property.rentalData.securityDeposit = Number(draftRental.securityDeposit);
			property.bedrooms = Number(draftRental.bedrooms);
			property.bathrooms = Number(draftRental.bathrooms);
			property = await new AppContainer().propertyService.saveProperty(property);
			editRentalOpen = false;
		} catch {
			rentalSaveError = 'The rental details could not be saved.';
		} finally {
			savingRental = false;
		}
	};
	const openEmergencyEditor = (rental: Property['rentalData']) => {
		draftEmergency = { name: rental.emergencyContactName, phone: rental.emergencyContactPhone };
		emergencySaveError = '';
		editEmergencyOpen = true;
	};
	const saveEmergency = async () => {
		if (!property) return;
		savingEmergency = true;
		emergencySaveError = '';
		try {
			property.rentalData.emergencyContactName = draftEmergency.name;
			property.rentalData.emergencyContactPhone = draftEmergency.phone;
			property = await new AppContainer().propertyService.saveProperty(property);
			editEmergencyOpen = false;
		} catch {
			emergencySaveError = 'The emergency contact could not be saved.';
		} finally {
			savingEmergency = false;
		}
	};
</script>

{#if loading}
	<div class="topline">
		<div>
			<div class="eyebrow">The one property</div>
			<h1>Rental details</h1>
			<p class="subtitle">Loading the latest PocketBase record...</p>
		</div>
	</div>
{:else if loadError || !property}
	<div class="topline">
		<div>
			<div class="eyebrow">The one property</div>
			<h1>Rental details</h1>
			<p class="subtitle">{loadError || 'Rental details are unavailable.'}</p>
		</div>
	</div>
{:else}
	{@const rental = property.rentalData}
	{@const nextRentPayment = getNextRentPayment(property)}
	{@const filteredUtilityRecords = filteredUtilities(rental.utilityCollections)}
	{@const utilityPageCount = Math.max(
		1,
		Math.ceil(filteredUtilityRecords.length / utilitiesPerPage)
	)}
	{@const visibleUtilities = filteredUtilityRecords.slice(
		utilityPage * utilitiesPerPage,
		(utilityPage + 1) * utilitiesPerPage
	)}
	{@const rentalRecordDetails = [
		{ label: 'id', value: rental.id || '—' },
		{ label: 'property', value: property.name || rental.propertyName || '—' },
		{ label: 'status', value: rental.status || '—' },
		{ label: 'availability', value: rental.availability || '—' },
		{ label: 'tenantFirstName', value: rental.tenantFirstName || '—' },
		{ label: 'tenantLastName', value: rental.tenantLastName || '—' },
		{ label: 'tenantEmail', value: rental.tenantEmail || '—' },
		{ label: 'tenantPhone', value: rental.tenantPhone || '—' },
		{ label: 'emergencyContactName', value: rental.emergencyContactName || '—' },
		{ label: 'emergencyContactPhone', value: rental.emergencyContactPhone || '—' },
		{ label: 'notes', value: rental.notes || '—' },
		{ label: 'lease', value: rental.id || '—' },
		{
			label: 'utilities',
			value:
				rental.utilityCollections.length > 0
					? rental.utilityCollections.map((utility) => utility.id || utility.provider).filter(Boolean).join(', ')
					: '—'
		},
		{
			label: 'payments',
			value: property.payments.length > 0 ? property.payments.map((payment) => payment.id).filter(Boolean).join(', ') : '—'
		},
		{
			label: 'maintenance',
			value: property.maintenance.length > 0 ? property.maintenance.map((item) => item.id).filter(Boolean).join(', ') : '—'
		}
	]}
	<div class="topline">
		<div>
			<div class="eyebrow">The one property</div>
			<h1>Rental details</h1>
			<p class="subtitle">
				Everything that describes {rental.propertyName || property.name}, in one place.
			</p>
		</div>
		<span class="status">{titleCase(rental.availability)}</span>
	</div>
	<div class="two-col grid">
		<section class="panel">
			<div class="panel-heading"><h2>Property Information</h2></div>
			<div class="detail-grid">
				<div class="detail">
					<div class="detail-label">Name</div>
					<div class="detail-value">{property.name}</div>
				</div>
				<div class="detail">
					<div class="detail-label">Address</div>
					<div class="detail-value">{property.getFullAddress()}</div>
				</div>
				<div class="detail">
					<div class="detail-label">Status</div>
					<div class="detail-value">
						{titleCase(rental.status)} · {titleCase(rental.availability)}
					</div>
				</div>
			</div>
		</section>
		<section class="panel">
			<div class="panel-heading"><h2>Tenant Information</h2></div>
			<div class="detail-grid">
				<div class="detail">
					<div class="detail-label">Name</div>
					<div class="detail-value">{rental.getTenantFullName()}</div>
				</div>
				<div class="detail">
					<div class="detail-label">Email</div>
					<div class="detail-value">{rental.tenantEmail || 'Not recorded'}</div>
				</div>
				<div class="detail">
					<div class="detail-label">Phone</div>
					<div class="detail-value">{rental.tenantPhone || 'Not recorded'}</div>
				</div>
			</div>
		</section>
		<section class="panel">
			<div class="panel-heading">
				<h2>Emergency Contact</h2>
				<button class="button" type="button" onclick={() => openEmergencyEditor(rental)}
					>Edit</button
				>
			</div>
			<div class="detail-grid">
				<div class="detail">
					<div class="detail-label">Name</div>
					<div class="detail-value">{rental.emergencyContactName || 'Not recorded'}</div>
				</div>
				<div class="detail">
					<div class="detail-label">Phone</div>
					<div class="detail-value">{rental.emergencyContactPhone || 'Not recorded'}</div>
				</div>
			</div>
		</section>
		<section class="panel">
			<div class="panel-heading">
				<h2>Lease Information</h2>
				<button class="button" type="button" onclick={() => openLeaseEditor(rental)}>Edit</button>
			</div>
			<div class="detail-grid">
				<div class="detail">
					<div class="detail-label">Dates</div>
					<div class="detail-value">
						{formatDate(rental.leaseStartDate)} – {formatDate(rental.leaseEndDate)}
					</div>
				</div>
				<div class="detail">
					<div class="detail-label">Status</div>
					<div class="detail-value">{titleCase(rental.leaseStatus)}</div>
				</div>
				<div class="detail">
					<div class="detail-label">Rent due</div>
					<div class="detail-value">
						{rentDueCountdown(nextRentPayment?.dueDate || rental.rentDue) ||
							`Day ${rental.rentDueDay}`}
					</div>
				</div>
				<div class="detail">
					<div class="detail-label">Lease expires</div>
					<div class="detail-value">{rentDueCountdown(rental.leaseEndDate) || 'Not recorded'}</div>
				</div>
			</div>
		</section>
		<section class="panel">
			<div class="panel-heading">
				<h2>Rental Details</h2>
				<button class="button" type="button" onclick={() => openRentalEditor(rental)}>Edit</button>
			</div>
			<div class="detail-grid">
				<div class="detail">
					<div class="detail-label">Monthly rent</div>
					<div class="detail-value">{formatMoney(rental.monthlyRent)}</div>
				</div>
				<div class="detail">
					<div class="detail-label">Security deposit</div>
					<div class="detail-value">{formatMoney(rental.securityDeposit)}</div>
				</div>
				<div class="detail">
					<div class="detail-label">Layout</div>
					<div class="detail-value">
						{property.bedrooms || 'Not recorded'} bedrooms · {property.bathrooms || 'Not recorded'} bathroom
					</div>
				</div>
			</div>
		</section>
		<section class="panel">
			<div class="panel-heading">
				<div>
					<h2>Utilities</h2>
					<div class="utility-tabs" role="tablist" aria-label="Utility status">
						<button
							class:active={utilityTab === 'collected'}
							type="button"
							role="tab"
							aria-selected={utilityTab === 'collected'}
							onclick={() => {
								utilityTab = 'collected';
								utilityPage = 0;
							}}>Collected</button
						><button
							class:active={utilityTab === 'pending'}
							type="button"
							role="tab"
							aria-selected={utilityTab === 'pending'}
							onclick={() => {
								utilityTab = 'pending';
								utilityPage = 0;
							}}>Pending</button
						>
					</div>
				</div>
				{#if filteredUtilityRecords.length > utilitiesPerPage}<div class="utility-pagination">
						<button
							class="button secondary"
							type="button"
							disabled={utilityPage === 0}
							aria-label="Previous utilities page"
							onclick={() => (utilityPage -= 1)}>Previous</button
						><span class="row-detail">{utilityPage + 1} / {utilityPageCount}</span><button
							class="button secondary"
							type="button"
							disabled={utilityPage >= utilityPageCount - 1}
							aria-label="Next utilities page"
							onclick={() => (utilityPage += 1)}>Next</button
						>
					</div>{/if}
			</div>
			{#if filteredUtilityRecords.length === 0}<p class="subtitle">
					No {utilityTab} utilities recorded.
				</p>{:else}{#each visibleUtilities as utility (utility.id || utility.provider)}<div
						class="row"
					>
						<div>
							<div class="row-title">{utility.provider}</div>
							<div class="row-detail">
								{utility.service}{utility.durringTitle ? ` · ${utility.durringTitle}` : ''}
							</div>
						</div>
						<div>
							<div class="amount">
								{utility.amount ? formatMoney(utility.amount) : 'Amount pending'}
							</div>
							<div class="status">{titleCase(utility.status)}</div>
						</div>
					</div>{/each}{/if}
		</section>
		<section class="panel">
			<div class="panel-heading">
				<h2>Edit rental_details record</h2>
			</div>
			<div class="record-grid">
				{#each rentalRecordDetails as detail}
					<div class="record-row">
						<span>{detail.label}</span>
						<strong>{detail.value}</strong>
					</div>
				{/each}
			</div>
		</section>
		<section class="panel">
			<h2>Notes</h2>
			<p class="subtitle" style="margin-top: 14px">{rental.notes || 'No notes recorded.'}</p>
		</section>
	</div>
	{#if editLeaseOpen}
		<div
			class="modal-backdrop"
			role="presentation"
			onclick={(event) => event.target === event.currentTarget && (editLeaseOpen = false)}
		>
			<div class="modal" role="dialog" aria-modal="true" aria-labelledby="edit-lease-title">
				<div class="panel-heading">
					<div>
						<div class="eyebrow">Lease Information</div>
						<h2 id="edit-lease-title">Edit lease</h2>
					</div>
					<button
						class="icon-button"
						type="button"
						aria-label="Close edit lease dialog"
						onclick={() => (editLeaseOpen = false)}>×</button
					>
				</div>
				<div class="form-grid">
					<label>Lease start<input type="date" bind:value={draftLease.leaseStartDate} /></label>
					<label>Lease end<input type="date" bind:value={draftLease.leaseEndDate} /></label>
					<label
						>Status<select bind:value={draftLease.leaseStatus}
							><option value="active">Active</option><option value="upcoming">Upcoming</option
							><option value="expired">Expired</option><option value="month_to_month"
								>Month to month</option
							></select
						></label
					>
					<label
						>Monthly rent<input
							type="number"
							min="0"
							step="0.01"
							bind:value={draftLease.monthlyRent}
						/></label
					>
					<label
						>Security deposit<input
							type="number"
							min="0"
							step="0.01"
							bind:value={draftLease.securityDeposit}
						/></label
					>
				</div>
				{#if saveError}<p class="form-error">{saveError}</p>{/if}
				<div class="modal-actions">
					<button class="button secondary" type="button" onclick={() => (editLeaseOpen = false)}
						>Cancel</button
					><button class="button primary" type="button" disabled={savingLease} onclick={saveLease}
						>{savingLease ? 'Saving...' : 'Save changes'}</button
					>
				</div>
			</div>
		</div>
	{/if}
	{#if editRentalOpen}
		<div
			class="modal-backdrop"
			role="presentation"
			onclick={(event) => event.target === event.currentTarget && (editRentalOpen = false)}
		>
			<div class="modal" role="dialog" aria-modal="true" aria-labelledby="edit-rental-title">
				<div class="panel-heading">
					<div>
						<div class="eyebrow">Rental Details</div>
						<h2 id="edit-rental-title">Edit rental details</h2>
					</div>
					<button
						class="icon-button"
						type="button"
						aria-label="Close edit rental details dialog"
						onclick={() => (editRentalOpen = false)}>×</button
					>
				</div>
				<div class="form-grid">
					<label
						>Monthly rent<input
							type="number"
							min="0"
							step="0.01"
							bind:value={draftRental.monthlyRent}
						/></label
					>
					<label
						>Security deposit<input
							type="number"
							min="0"
							step="0.01"
							bind:value={draftRental.securityDeposit}
						/></label
					>
					<label
						>Bedrooms<input
							type="number"
							min="0"
							step="1"
							bind:value={draftRental.bedrooms}
						/></label
					>
					<label
						>Bathrooms<input
							type="number"
							min="0"
							step="0.5"
							bind:value={draftRental.bathrooms}
						/></label
					>
				</div>
				{#if rentalSaveError}<p class="form-error">{rentalSaveError}</p>{/if}
				<div class="modal-actions">
					<button class="button secondary" type="button" onclick={() => (editRentalOpen = false)}
						>Cancel</button
					>
					<button class="button primary" type="button" disabled={savingRental} onclick={saveRental}
						>{savingRental ? 'Saving...' : 'Save changes'}</button
					>
				</div>
			</div>
		</div>
	{/if}
	{#if editEmergencyOpen}
		<div
			class="modal-backdrop"
			role="presentation"
			onclick={(event) => event.target === event.currentTarget && (editEmergencyOpen = false)}
		>
			<div class="modal" role="dialog" aria-modal="true" aria-labelledby="edit-emergency-title">
				<div class="panel-heading">
					<div>
						<div class="eyebrow">Emergency Contact</div>
						<h2 id="edit-emergency-title">Edit contact</h2>
					</div>
					<button
						class="icon-button"
						type="button"
						aria-label="Close emergency contact dialog"
						onclick={() => (editEmergencyOpen = false)}>×</button
					>
				</div>
				<div class="form-grid">
					<label class="wide-field"
						>Name<input type="text" bind:value={draftEmergency.name} /></label
					>
					<label class="wide-field"
						>Phone<input type="tel" bind:value={draftEmergency.phone} /></label
					>
				</div>
				{#if emergencySaveError}<p class="form-error">{emergencySaveError}</p>{/if}
				<div class="modal-actions">
					<button class="button secondary" type="button" onclick={() => (editEmergencyOpen = false)}
						>Cancel</button
					><button
						class="button primary"
						type="button"
						disabled={savingEmergency}
						onclick={saveEmergency}>{savingEmergency ? 'Saving...' : 'Save changes'}</button
					>
				</div>
			</div>
		</div>
	{/if}
{/if}
