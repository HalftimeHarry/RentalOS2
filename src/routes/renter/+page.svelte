<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { env } from '$env/dynamic/public';
	import { AppContainer } from '$lib/application/AppContainer';
	import { LeaseSigningService } from '$lib/services/LeaseSigningService';
	import type { Property } from '$lib/domain/Property';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let accountName = $state('Renter');
	let reportOpen = $state(false);
	let reportFile = $state<File | null>(null);
	let sidebarCollapsed = $state(false);
	let slideIndex = $state(0);
	if (typeof window !== 'undefined') {
		sidebarCollapsed = window.matchMedia('(max-width: 800px)').matches;
	}
	const todayDate = () => {
		const date = new Date();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		return `${date.getFullYear()}-${month}-${day}`;
	};
	let reportDate = $state(todayDate());
	let reportUploading = $state(false);
	let reportMessage = $state('');
	let reportError = $state('');
	let reportDocumentId = $state<string | null>(null);
	let reportFileName = $state('');
	let applicationStep = $state<'report'>('report');
	const container = new AppContainer();

	onMount(async () => {
		property = await container.propertyService.getProperty();
		const model = container.accountService.currentUser();
		accountName = model?.name || model?.email || 'Renter';
		loading = false;
	});
	onMount(() => {
		const timer = window.setInterval(() => {
			if ((property?.imagesMetadata.filter((image) => image.file).length ?? 0) > 1) {
				slideIndex = (slideIndex + 1) % property!.imagesMetadata.filter((image) => image.file).length;
			}
		}, 5000);
		return () => window.clearInterval(timer);
	});
	const imageUrl = (image: Property['imagesMetadata'][number]) =>
		image.file && image.id
			? `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/images/${image.id}/${encodeURIComponent(image.file)}`
			: '';
	const logout = async () => {
		container.accountService.logout();
		await goto(resolve('/'));
	};
	const toggleSidebar = () => {
		sidebarCollapsed = !sidebarCollapsed;
	};
	const money = (value: number) => `$${value.toLocaleString('en-US')}`;
	const chooseReport = (event: Event) => {
		reportFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
	};
	const openReport = () => {
		reportMessage = '';
		reportError = '';
		reportDate = todayDate();
		reportFileName = '';
		applicationStep = 'report';
		reportOpen = true;
	};
	const uploadReport = async () => {
		const user = container.accountService.currentUser();
		if (!property?.id || !user?.id || !reportFile) {
			reportError = 'Choose your completed credit report before uploading.';
			return;
		}
		reportUploading = true;
		reportError = '';
		reportMessage = '';
		try {
			reportFileName = reportFile.name;
			reportDocumentId = await container.propertyService.uploadRenterDocument(
				property.id,
				user.id,
				reportFile,
				{
					title: 'Credit report',
					documentDate: reportDate,
					notes: 'Renter-submitted credit report. Sensitive details remain in the uploaded file.'
				}
			);
			property = await container.propertyService.getProperty();
			reportMessage = 'Your credit report was uploaded securely.';
			reportFile = null;
			reportDate = todayDate();
			applicationStep = 'report';
			reportOpen = false;
			if (typeof window !== 'undefined') {
				window.sessionStorage.setItem('renterUploadToast', 'Your credit report was uploaded securely.');
			}
			await goto(resolve('/lease'));
		} catch {
			reportError = 'The report could not be uploaded. Please try again.';
		} finally {
			reportUploading = false;
		}
	};
	const safeLower = (value: unknown) => (typeof value === 'string' ? value.toLowerCase() : '');
	const creditReportSubmitted = () =>
		Boolean(
			property?.documentsMetadata.some((item) => {
				const documentType = safeLower(item.documentType);
				const title = safeLower(item.title);
				const fileName = safeLower(item.fileName);
				return (
					documentType === 'credit_report' ||
					title.includes('credit report') ||
					fileName.includes('credit')
				);
			})
		);
	const creditReportDocument = () => {
		if (!property) return undefined;
		if (reportDocumentId) {
			const match = property.documentsMetadata.find((item) => item.id === reportDocumentId);
			if (match) return match;
		}
		if (reportFileName) {
			const fileMatch = property.documentsMetadata.find((item) => {
				const fileName = safeLower(item.fileName);
				const reportName = safeLower(reportFileName);
				const currentFile = safeLower(item.file);
				return (
					item.fileName === reportFileName ||
					fileName.includes(reportName) ||
					currentFile.includes(reportName)
				);
			});
			if (fileMatch) return fileMatch;
		}
		return property.documentsMetadata.find((item) => {
			const documentType = safeLower(item.documentType);
			const title = safeLower(item.title);
			const fileName = safeLower(item.fileName);
			return (
				documentType === 'credit_report' ||
				title.includes('credit report') ||
				fileName.includes('credit')
			);
		});
	};
	const leaseUrl = () => {
		const document = property?.documentsMetadata.find((item) => {
			const documentType = safeLower(item.documentType);
			const combined = `${item.title || ''} ${item.fileName || ''}`.toLowerCase();
			return documentType === 'lease' || combined.includes('lease');
		});
		return document?.file && document.id
			? `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/documents/${document.id}/${encodeURIComponent(document.file)}`
			: document?.sourceUrl || '';
	};
	const agreementUrl = () => {
		const document = creditReportDocument();
		return document?.agreement && document.id
			? `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/documents/${document.id}/${encodeURIComponent(document.agreement)}`
			: '';
	};
</script>

<svelte:head><title>Renter portal | RentalOS2</title></svelte:head>

{#if loading}
	<div class="renter-loading">Loading your renter portal...</div>
{:else}
	<div class="renter-shell" style:--sidebar-width={sidebarCollapsed ? '84px' : '220px'}>
		<aside class:collapsed={sidebarCollapsed} class="renter-sidebar">
			<div class="renter-sidebar-header">
				<a class="renter-brand" href={resolve('/renter')}>
					<span class="renter-brand-mark">R</span>
					<span class="renter-brand-text">RentalOS2</span>
				</a>
				<button
					class="renter-sidebar-toggle"
					type="button"
					aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
					onclick={toggleSidebar}
				>
					{sidebarCollapsed ? '»' : '«'}
				</button>
			</div>
			<div class="renter-sidebar-label">Renter portal</div>
			<nav class="renter-menu" aria-label="Renter navigation">
				<a href={resolve('/renter')}>
					<span class="nav-icon" aria-hidden="true">⌂</span>
					<span class="nav-label">Home</span>
				</a>
				<a href={resolve('/lease')}>
					<span class="nav-icon" aria-hidden="true">◔</span>
					<span class="nav-label">Lease Status</span>
				</a>
				<a href="#questions">
					<span class="nav-icon" aria-hidden="true">⚒</span>
					<span class="nav-label">Maintenance</span>
				</a>
				<button class="renter-logout-link" type="button" onclick={logout}>
					<span class="nav-icon" aria-hidden="true">↩</span>
					<span class="nav-label">Log out</span>
				</button>
			</nav>
			<div class="renter-sidebar-footer">
				<span>Ready to review</span>
			</div>
		</aside>
		<main class="renter-main">
			<header class="renter-nav">
				<span>Welcome, {accountName}</span>
			</header>
			<section class="renter-hero" id="home">
				<div class="renter-visual">
					{#if property?.imagesMetadata.filter((image) => image.file).length}
						{@const slides = property.imagesMetadata.filter((image) => image.file)}
						{@const activeSlide = slides[slideIndex % slides.length]}
						<section class="renter-gallery" aria-label="Property images">
							<img
								src={imageUrl(activeSlide)}
								alt={activeSlide.title || 'Rental property'}
							/>
							<div class="gallery-overlay">
								<div class="gallery-text">
									<h3>{activeSlide.title || property?.name || 'Rental home'}</h3>
									{#if activeSlide.description}
										<p>{activeSlide.description}</p>
									{/if}
								</div>
								<div class="gallery-controls">
									{#each slides as slide, index (slide.id)}
										<button
											class:active={index === slideIndex % slides.length}
											type="button"
											aria-label={`Show property image ${index + 1}`}
											onclick={() => (slideIndex = index)}
										></button>
									{/each}
								</div>
							</div>
						</section>
						<div class="renter-gallery-address">
							{property?.getFullAddress() || 'Address coming soon'}
						</div>
					{:else}
						<div class="gallery-empty">Property images coming soon.</div>
					{/if}
				</div>
			</section>
			<div class="renter-content">
				<section class="renter-property panel" id="property">
					<img
						class="renter-property-image"
						src="/front.jpeg"
						alt="Front exterior of the property"
					/>
					<div class="renter-facts compact-facts">
						<span><strong>{property?.bedrooms || '—'}</strong> bedrooms</span><span
							><strong>{property?.bathrooms || '—'}</strong> bathrooms</span
						><span
							><strong>{money(property?.rentalData.monthlyRent || 0)}</strong> monthly rent</span
						>
					</div>
				</section>
				<section class="renter-actions">
					<div class="panel" id="application">
						<div class="eyebrow">Application</div>
						<h2>Ready when you are.</h2>
						<p>
							Keep your account ready for application updates and next steps from the property team.
						</p>
						<button class="button primary" type="button" onclick={openReport}>
							{creditReportSubmitted() ? 'View status' : 'View application'}
						</button>
					</div>
					<div class="panel" id="questions">
						<div class="eyebrow">Questions</div>
						<h2>Need a hand?</h2>
						<p>Reach out to the property team when you are ready to talk through the home.</p>
						<a class="button secondary" href="mailto:property@example.com">Contact property team</a>
					</div>
				</section>
			</div>
			<div id="application-status" class="renter-status-note">
				Application status: {creditReportSubmitted() ? 'credit review in progress.' : 'ready to begin.'}
			</div>
		</main>
	</div>
{/if}
{#if reportOpen}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="credit-report-title">
			<div class="panel-heading">
				<div>
					<div class="eyebrow">Application</div>
					<h2 id="credit-report-title">Credit report</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close credit report dialog"
					onclick={() => (reportOpen = false)}>×</button
				>
			</div>
			<p class="subtitle">
				Once you have your completed report, upload it here for the property team. Do not enter
				your Social Security number or date of birth into the app.
			</p>
			<div class="form-grid">
				<label
					>Completed report<input
						type="file"
						accept="application/pdf,image/*"
						onchange={chooseReport}
					/></label
				><label>Report date<input type="date" bind:value={reportDate} /></label>
			</div>
			{#if reportFile}<p class="row-detail">Selected: {reportFile.name}</p>{/if}
			{#if reportError}<p class="form-error">{reportError}</p>{/if}{#if reportMessage}<p
					class="form-success"
				>
					{reportMessage}
				</p>{/if}
			<div class="document-status">
				<div class="document-state">
					<div class="eyebrow">Credit report document</div>
					<p><strong>record id:</strong> {creditReportDocument()?.id || 'Not saved yet'}</p>
					<p><strong>file:</strong> {creditReportDocument()?.fileName || reportFile?.name || 'Not uploaded yet'}</p>
					<p><strong>status:</strong> Stored in this document record</p>
				</div>
			</div>
			<div class="modal-actions">
				<button class="button secondary" type="button" onclick={() => (reportOpen = false)}
					>Cancel</button
				><button
					class="button primary"
					type="button"
					disabled={reportUploading}
					onclick={uploadReport}>{reportUploading ? 'Uploading...' : 'Upload report'}</button
				>
			</div>
		</div>
	</div>
{/if}
