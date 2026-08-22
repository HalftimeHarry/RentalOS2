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
	let slideIndex = $state(0);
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
	let applicationStep = $state<'report' | 'signing'>('report');
	let signingSaving = $state(false);
	let signingMessage = $state('');
	let signingError = $state('');
	let signatureCanvas = $state<HTMLCanvasElement | null>(null);
	let initialsCanvas = $state<HTMLCanvasElement | null>(null);
	let drawingCanvas = $state<HTMLCanvasElement | null>(null);
	let signatureDrawn = $state(false);
	let initialsDrawn = $state(false);
	const container = new AppContainer();
	const leaseSigningService = new LeaseSigningService();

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
	const money = (value: number) => `$${value.toLocaleString('en-US')}`;
	const chooseReport = (event: Event) => {
		reportFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
	};
	const openReport = () => {
		reportMessage = '';
		reportError = '';
		reportDate = todayDate();
		signingMessage = '';
		signingError = '';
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
			await container.propertyService.uploadRenterDocument(property.id, user.id, reportFile, {
				title: 'Credit report',
				documentDate: reportDate,
				notes: 'Renter-submitted credit report. Sensitive details remain in the uploaded file.'
			});
			reportMessage = 'Your credit report was uploaded securely.';
			reportFile = null;
			reportDate = todayDate();
			applicationStep = 'signing';
		} catch {
			reportError = 'The report could not be uploaded. Please try again.';
		} finally {
			reportUploading = false;
		}
	};
	const beginDrawing = (event: PointerEvent, canvas: HTMLCanvasElement) => {
		drawingCanvas = canvas;
		canvas.setPointerCapture(event.pointerId);
		const context = canvas.getContext('2d');
		if (!context) return;
		context.lineWidth = 3;
		context.lineCap = 'round';
		context.lineJoin = 'round';
		context.strokeStyle = '#1e3a35';
		context.beginPath();
		const bounds = canvas.getBoundingClientRect();
		context.moveTo(
			(event.clientX - bounds.left) * (canvas.width / bounds.width),
			(event.clientY - bounds.top) * (canvas.height / bounds.height)
		);
	};
	const draw = (event: PointerEvent, canvas: HTMLCanvasElement) => {
		if (drawingCanvas !== canvas) return;
		const context = canvas.getContext('2d');
		if (!context) return;
		const bounds = canvas.getBoundingClientRect();
		context.lineTo(
			(event.clientX - bounds.left) * (canvas.width / bounds.width),
			(event.clientY - bounds.top) * (canvas.height / bounds.height)
		);
		context.stroke();
		if (canvas === signatureCanvas) signatureDrawn = true;
		else initialsDrawn = true;
	};
	const clearCanvas = (canvas: HTMLCanvasElement, kind: 'signature' | 'initials') => {
		canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
		if (kind === 'signature') signatureDrawn = false;
		else initialsDrawn = false;
	};
	const canvasFile = (canvas: HTMLCanvasElement, name: string) =>
		new Promise<File | null>((resolveFile) =>
			canvas.toBlob(
				(blob) => resolveFile(blob ? new File([blob], name, { type: 'image/png' }) : null),
				'image/png'
			)
		);
	const saveSigningAssets = async () => {
		if (!signatureDrawn || !initialsDrawn) {
			signingError = 'Add both your signature and initials to continue.';
			return;
		}
		signingSaving = true;
		signingError = '';
		signingMessage = '';
		try {
			const signature = signatureCanvas ? await canvasFile(signatureCanvas, 'signature.png') : null;
			const initials = initialsCanvas ? await canvasFile(initialsCanvas, 'initials.png') : null;
			await container.accountService.saveSigningAssets(
				signature ?? undefined,
				initials ?? undefined
			);
			const originalLeaseUrl = leaseUrl();
			const leaseDocument = property?.documentsMetadata.find(
				(item) =>
					item.documentType.toLowerCase() === 'lease' ||
					`${item.title} ${item.fileName}`.toLowerCase().includes('lease')
			);
			if (!originalLeaseUrl || !leaseDocument?.id || !signature || !initials) {
				throw new Error('The lease PDF is not available in the documents record.');
			}
			const leaseResponse = await fetch(originalLeaseUrl);
			if (!leaseResponse.ok)
				throw new Error(`The lease PDF could not be loaded (${leaseResponse.status}).`);
			const agreement = await leaseSigningService.createSignedAgreement({
				lease: await leaseResponse.blob(),
				signature,
				initials
			});
			await container.propertyService.uploadSignedAgreement(leaseDocument.id, agreement);
			property = await container.propertyService.getProperty();
			signingMessage = 'Your signing details are saved and your signed lease agreement is ready.';
		} catch (error) {
			signingError =
				error instanceof Error
					? error.message
					: 'The signed agreement could not be created. Please try again.';
		} finally {
			signingSaving = false;
		}
	};
	const leaseUrl = () => {
		const document = property?.documentsMetadata.find(
			(item) =>
				item.documentType.toLowerCase() === 'lease' ||
				`${item.title} ${item.fileName}`.toLowerCase().includes('lease')
		);
		return document?.file && document.id
			? `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/documents/${document.id}/${encodeURIComponent(document.file)}`
			: document?.sourceUrl || '';
	};
	const agreementUrl = () => {
		const document = property?.documentsMetadata.find(
			(item) =>
				item.documentType.toLowerCase() === 'lease' ||
				`${item.title} ${item.fileName}`.toLowerCase().includes('lease')
		);
		return document?.agreement && document.id
			? `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/documents/${document.id}/${encodeURIComponent(document.agreement)}`
			: '';
	};
</script>

<svelte:head><title>Renter portal | RentalOS2</title></svelte:head>

{#if loading}
	<div class="renter-loading">Loading your renter portal...</div>
{:else}
	<div class="renter-shell">
		<aside class="renter-sidebar">
			<a class="renter-brand" href={resolve('/renter')}>RentalOS2</a>
			<div class="renter-sidebar-label">Renter portal</div>
			<nav class="renter-menu" aria-label="Renter navigation">
				<a href="#home">Home</a><a href="#property">Property</a><a href="#application"
					>Application</a
				><a href="#questions">Questions</a>
			</nav>
			<div class="renter-sidebar-footer">
				<span>Ready to review</span>
			</div>
		</aside>
		<main class="renter-main">
			<header class="renter-nav">
				<span>Welcome, {accountName}</span>
				<button class="logout-button light renter-nav-logout" type="button" onclick={logout}
					>Log out</button
				>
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
						<button class="button primary" type="button" onclick={openReport}
							>View application</button
						>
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
				Application status: ready to begin.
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
					<h2 id="credit-report-title">
						{applicationStep === 'report' ? 'Credit report' : 'Lease signing'}
					</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close credit report dialog"
					onclick={() => (reportOpen = false)}>×</button
				>
			</div>
			{#if applicationStep === 'report'}<p class="subtitle">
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
			{:else}
				<p class="subtitle">
					Your report is complete. Add your initials and signature so the property team can prepare
					the lease for signing.
				</p>
				{#if leaseUrl()}<p class="row-detail">
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a class="link" href={leaseUrl()} target="_blank" rel="noreferrer"
							>Review lease document</a
						>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</p>{/if}
				<div class="form-grid">
					<div class="signature-field">
						<label for="renter-signature-canvas">Signature</label><canvas
							id="renter-signature-canvas"
							class="signature-canvas"
							width="600"
							height="180"
							bind:this={signatureCanvas}
							onpointerdown={(event) => beginDrawing(event, signatureCanvas!)}
							onpointermove={(event) => draw(event, signatureCanvas!)}
							onpointerup={() => (drawingCanvas = null)}
							onpointercancel={() => (drawingCanvas = null)}
						></canvas><button
							class="button secondary"
							type="button"
							onclick={() => clearCanvas(signatureCanvas!, 'signature')}>Clear signature</button
						>
					</div>
					<div class="signature-field">
						<label for="renter-initials-canvas">Initials</label><canvas
							id="renter-initials-canvas"
							class="signature-canvas initials-canvas"
							width="320"
							height="180"
							bind:this={initialsCanvas}
							onpointerdown={(event) => beginDrawing(event, initialsCanvas!)}
							onpointermove={(event) => draw(event, initialsCanvas!)}
							onpointerup={() => (drawingCanvas = null)}
							onpointercancel={() => (drawingCanvas = null)}
						></canvas><button
							class="button secondary"
							type="button"
							onclick={() => clearCanvas(initialsCanvas!, 'initials')}>Clear initials</button
						>
					</div>
				</div>
				{#if signingError}<p class="form-error">{signingError}</p>{/if}
				{#if signingMessage}<p class="form-success">{signingMessage}</p>{/if}
				{#if signingMessage && agreementUrl()}
					<div class="lease-preview">
						<div class="panel-heading">
							<h3>Lease agreement</h3>
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a class="link" href={agreementUrl()} target="_blank" rel="noreferrer"
								>Open signed PDF</a
							>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						</div>
						<object
							data={agreementUrl()}
							type="application/pdf"
							aria-label="Signed lease agreement PDF"
						>
							<p class="row-detail">
								Your browser cannot preview this PDF. Use Open full PDF above.
							</p>
						</object>
					</div>
				{/if}
				<div class="modal-actions">
					<button class="button secondary" type="button" onclick={() => (reportOpen = false)}
						>Close</button
					>
					<button
						class="button primary"
						type="button"
						disabled={signingSaving}
						onclick={saveSigningAssets}
						>{signingSaving ? 'Saving...' : 'Save signing details'}</button
					>
				</div>
			{/if}
		</div>
	</div>
{/if}
