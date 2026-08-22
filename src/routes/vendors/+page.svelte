<script lang="ts">
	let vendors = $state([
		{
			name: "CECILIA'S HOUSE CLEANING",
			phone: '(619) 591-6300',
			category: 'Housekeeping',
			issue: '',
			moreInfo:
				'https://cloud.seatable.io/workspace/47562/asset/4723da22-1a16-4471-83f8-97ba189609a8/images/2025-10/00B0B_klwnuJ5miXI_0kO0qB_1200x900.jpg'
		},
		{
			name: 'JACKSON HANDYMAN',
			phone: '(619) 379-5772',
			category: 'Handyman',
			issue: 'Light Switch, Faucet and Screen',
			moreInfo: ''
		},
		{
			name: 'JOLE HANDYMAN',
			phone: '(360) 510-5060',
			category: 'Handyman',
			issue: '',
			moreInfo: ''
		},
		{
			name: 'DUSTIN DINSMORE',
			phone: '(626) 222-3107',
			category: 'Lanlord fix',
			issue:
				'Debris on mattress, Black spots in various corners, particularly inside the kitchen cabinets and drawers (photo attached)., Blue sticky notes, Frigidaire Quiet Pack washer/dryer',
			moreInfo: ''
		},
		{
			name: 'RICKY',
			phone: '(323) 338-5821',
			category: 'Handyman',
			issue: '',
			moreInfo: ''
		}
	]);
	let addOpen = $state(false);
	let newVendor = $state({ name: '', phone: '', category: '', issue: '', moreInfo: '' });
	const openAdd = () => {
		newVendor = { name: '', phone: '', category: '', issue: '', moreInfo: '' };
		addOpen = true;
	};
	const addVendor = () => {
		if (!newVendor.name.trim()) return;
		vendors = [...vendors, { ...newVendor }];
		addOpen = false;
	};
	const deleteVendor = (name: string) => {
		if (confirm('Delete this vendor?')) vendors = vendors.filter((vendor) => vendor.name !== name);
	};
</script>

<div class="topline">
	<div>
		<div class="eyebrow">Directory</div>
		<h1>Vendors</h1>
		<p class="subtitle">Imported service contacts for keeping the property running well.</p>
	</div>
</div>

<div class="table-wrap">
	<div class="panel-heading">
		<h2>{vendors.length} {vendors.length === 1 ? 'item' : 'items'}</h2>
		<button class="button" type="button" onclick={openAdd}>Add vendor</button>
	</div>
	<table>
		<caption class="sr-only">{vendors.length} vendors</caption>
		<thead>
			<tr>
				<th>Name</th>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<th>Phone</th>
				<th>Category</th>
				<th>Issue</th>
				<th>More info</th><th>Actions</th>
			</tr>
		</thead>
		<tbody>
			{#each vendors as vendor (vendor.name)}
				<tr>
					<td>{vendor.name}</td>
					<td>{vendor.phone}</td>
					<td>{vendor.category}</td>
					<td>{vendor.issue || 'No issue recorded'}</td>
					<td>
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						{#if vendor.moreInfo}
							<a class="link" href={vendor.moreInfo} target="_blank" rel="noreferrer"
								>Open reference</a
							>
						{:else}
							<span class="row-detail">None</span>
						{/if}
					</td>
					<td
						><button class="button danger" type="button" onclick={() => deleteVendor(vendor.name)}
							>Delete</button
						></td
					>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
{#if addOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(event) => event.target === event.currentTarget && (addOpen = false)}
	>
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="add-vendor-title">
			<div class="panel-heading">
				<div>
					<div class="eyebrow">Directory</div>
					<h2 id="add-vendor-title">Add vendor</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close add vendor dialog"
					onclick={() => (addOpen = false)}>×</button
				>
			</div>
			<div class="form-grid">
				<label>Name<input type="text" bind:value={newVendor.name} /></label>
				<label>Phone<input type="tel" bind:value={newVendor.phone} /></label>
				<label>Category<input type="text" bind:value={newVendor.category} /></label>
				<label>Issue<input type="text" bind:value={newVendor.issue} /></label>
				<label class="wide-field"
					>More info<input type="text" bind:value={newVendor.moreInfo} /></label
				>
			</div>
			<div class="modal-actions">
				<button class="button secondary" type="button" onclick={() => (addOpen = false)}
					>Cancel</button
				><button class="button primary" type="button" onclick={addVendor}>Add vendor</button>
			</div>
		</div>
	</div>
{/if}
