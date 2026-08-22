<script lang="ts">
	import { onMount } from 'svelte';
	import { env } from '$env/dynamic/public';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let error = $state('');
	let leaseFile = $state<File | null>(null);
	let signedLeaseFile = $state<File | null>(null);
	let uploadingLease = $state(false);
	let signingLease = $state(false);
	let uploadMessage = $state('');
	let uploadError = $state('');
	let signedUploadMessage = $state('');
	let signedUploadError = $state('');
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
	const chooseSignedLease = (event: Event) => {
		signedLeaseFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
		signedUploadMessage = '';
		signedUploadError = '';
	};
	const leaseDocument = () =>
		property?.documentsMetadata.find((item) => {
			const type = (item.documentType || '').toLowerCase();
			const title = (item.title || '').toLowerCase();
			const fileName = (item.fileName || '').toLowerCase();
			return type === 'lease' || title.includes('lease') || fileName.includes('lease');
		});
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
	const uploadSignedLease = async () => {
		if (!signedLeaseFile) {
			signedUploadError = 'Choose the signed lease PDF before uploading.';
			return;
		}
		const leaseDoc = leaseDocument();
		if (!leaseDoc?.id) {
			signedUploadError = 'Upload the original lease PDF before attaching the signed version.';
			return;
		}
		signingLease = true;
		signedUploadMessage = '';
		signedUploadError = '';
		try {
			await container.propertyService.uploadSignedAgreement(leaseDoc.id, signedLeaseFile);
			property = await container.propertyService.getProperty();
			signedLeaseFile = null;
			signedUploadMessage = 'The signed lease document has been attached successfully.';
		} catch {
			signedUploadError = 'The signed lease document could not be uploaded.';
		} finally {
			signingLease = false;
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
		<div class="document-upload">
			<div>
				<div class="row-title">Signed lease package</div>
				<div class="row-detail">Upload the approved DocuSign PDF after credit review is approved.</div>
			</div>
			<div class="document-upload-controls">
				<input type="file" accept="application/pdf" onchange={chooseSignedLease} />
				<button
					class="button primary"
					type="button"
					disabled={signingLease || !leaseDocument()}
					onclick={uploadSignedLease}
				>
					{signingLease ? 'Uploading...' : 'Upload signed lease'}
				</button>
			</div>
			{#if signedLeaseFile}<div class="row-detail">Selected: {signedLeaseFile.name}</div>{/if}
			{#if signedUploadError}<p class="form-error">{signedUploadError}</p>{/if}
			{#if signedUploadMessage}<p class="form-success">{signedUploadMessage}</p>{/if}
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
