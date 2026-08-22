<script lang="ts">
	import { onMount } from 'svelte';
	import { env } from '$env/dynamic/public';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let error = $state('');
	let leaseFile = $state<File | null>(null);
	let uploadingLease = $state(false);
	let uploadMessage = $state('');
	let uploadError = $state('');
	const container = new AppContainer();

	onMount(async () => {
		try {
			property = await container.propertyService.getProperty();
			if (!property.id) error = 'No property record was found.';
		} catch {
			error = 'Documents could not be loaded.';
		} finally {
			loading = false;
		}
	});

	const formatDate = (value: string) => {
		if (!value) return 'Date not recorded';
		const normalized =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const date = new Date(normalized);
		return Number.isNaN(date.getTime())
			? value
			: date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
	};
	const documentUrl = (document: Property['documentsMetadata'][number]) => {
		if (document.agreement && document.id)
			return `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/documents/${document.id}/${encodeURIComponent(document.agreement)}`;
		if (document.sourceUrl) return document.sourceUrl;
		return document.file && document.id
			? `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/documents/${document.id}/${encodeURIComponent(document.file)}`
			: '';
	};
	const titleCase = (value: string) => value.replaceAll('_', ' ');
	const chooseLease = (event: Event) => {
		leaseFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
		uploadMessage = '';
		uploadError = '';
	};
	const uploadLease = async () => {
		const user = container.accountService.currentUser();
		if (!property?.id || !user?.id || !leaseFile) {
			uploadError = 'Choose the lease PDF before uploading.';
			return;
		}
		uploadingLease = true;
		uploadMessage = '';
		uploadError = '';
		try {
			await container.propertyService.uploadLeaseDocument(property.id, user.id, leaseFile);
			property = await container.propertyService.getProperty();
			leaseFile = null;
			uploadMessage = 'The original lease PDF is ready for renter signing.';
		} catch {
			uploadError = 'The lease PDF could not be uploaded.';
		} finally {
			uploadingLease = false;
		}
	};
</script>

<div class="topline">
	<div>
		<div class="eyebrow">Records</div>
		<h1>Documents</h1>
		<p class="subtitle">Review lease, receipt, property, and renter-submitted documents.</p>
	</div>
</div>

{#if loading}
	<section class="panel"><p class="subtitle">Loading documents...</p></section>
{:else if property?.id}
	<section class="panel">
		<div class="panel-heading">
			<h2>
				{property.documentsMetadata.length}
				{property.documentsMetadata.length === 1 ? 'item' : 'items'}
			</h2>
		</div>
		<div class="document-upload">
			<div>
				<div class="row-title">Original lease PDF</div>
				<div class="row-detail">Upload the source agreement before the renter signs.</div>
			</div>
			<div class="document-upload-controls">
				<input type="file" accept="application/pdf" onchange={chooseLease} />
				<button
					class="button primary"
					type="button"
					disabled={uploadingLease}
					onclick={uploadLease}
				>
					{uploadingLease ? 'Uploading...' : 'Upload lease'}
				</button>
			</div>
			{#if leaseFile}<div class="row-detail">Selected: {leaseFile.name}</div>{/if}
			{#if uploadError}<p class="form-error">{uploadError}</p>{/if}
			{#if uploadMessage}<p class="form-success">{uploadMessage}</p>{/if}
		</div>
		{#if property.documentsMetadata.length === 0}<p class="subtitle">
				No documents uploaded yet.
			</p>{:else}{#each property.documentsMetadata as document (document.id || document.fileName)}<div
					class="row"
				>
					<div>
						<div class="row-title">
							{document.title || document.fileName || 'Untitled document'}
						</div>
						<div class="row-detail">
							{titleCase(document.documentType || 'document')} · {document.documentDate
								? formatDate(document.documentDate)
								: 'Date not recorded'}{document.uploadedBy
								? ` · Uploaded by ${document.uploadedBy}`
								: ''}
						</div>
					</div>
					<div>
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						{#if documentUrl(document)}<a
								class="link"
								href={documentUrl(document)}
								target="_blank"
								rel="noreferrer">Open file</a
							>{:else}<span class="row-detail">No file attached</span>{/if}
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</div>
				</div>{/each}{/if}
	</section>
{:else}
	<section class="panel">
		<p class="subtitle">{error || 'No property record was found.'}</p>
	</section>
{/if}
