<script lang="ts">
	const vendors = [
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
	];
</script>

<div class="topline">
	<div>
		<div class="eyebrow">Directory</div>
		<h1>Vendors</h1>
		<p class="subtitle">Imported service contacts for keeping the property running well.</p>
	</div>
</div>

<div class="table-wrap">
	<table>
		<thead>
			<tr>
				<th>Name</th>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<th>Phone</th>
				<th>Category</th>
				<th>Issue</th>
				<th>More info</th>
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
				</tr>
			{/each}
		</tbody>
	</table>
</div>
