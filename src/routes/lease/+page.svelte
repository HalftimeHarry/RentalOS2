<script lang="ts">
	import { onMount } from 'svelte';
	import { env } from '$env/dynamic/public';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';
	import {
		buildUpcomingLeaseRecord,
		canUploadDamageReport,
		isLeaseMoveInReady
	} from '$lib/repositories/PropertyRepository';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	type StepState = 'done' | 'current' | 'upcoming';
	type StatusStep = {
		title: string;
		detail: string;
		state: StepState;
	};

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let error = $state('');
	let currentStep = $state('Credit review');
	let steps = $state<StatusStep[]>([]);
	let sidebarCollapsed = $state(false);
	let uploadToast = $state('');
	let creditReviewApproved = $state(false);
	let signedLeaseFile = $state<File | null>(null);
	let signedLeaseUploading = $state(false);
	let showMoveInModal = $state(false);
	let moveInDate = $state('');
	let damageReportNotes = $state('');
	let damageReportFile = $state<File | null>(null);
	let damageReportUploading: 'starting' | 'ending' | null = $state(null);
	let startingDamageReportFile = $state<File | null>(null);
	let startingDamageReportNotes = $state('');
	let endingDamageReportFile = $state<File | null>(null);
	let endingDamageReportNotes = $state('');
	let toastTimer: number | undefined;
	const container = new AppContainer();
	const isAdmin = () => container.accountService.currentUser()?.role === 'admin';

	if (typeof window !== 'undefined') {
		sidebarCollapsed = window.matchMedia('(max-width: 800px)').matches;
	}

	const logout = async () => {
		container.accountService.logout();
		await goto(resolve('/'));
	};

	const toggleSidebar = () => {
		sidebarCollapsed = !sidebarCollapsed;
	};

	const showToast = (message: string) => {
		if (toastTimer) window.clearTimeout(toastTimer);
		uploadToast = message;
		toastTimer = window.setTimeout(() => {
			uploadToast = '';
		}, 2600);
	};

	const documentUrl = (document: Property['documentsMetadata'][number] | undefined) => {
		if (!document) return '';
		if (document.agreement && document.id) {
			return `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/documents/${document.id}/${encodeURIComponent(document.agreement)}`;
		}
		if (document.sourceUrl) return document.sourceUrl;
		if (document.file && document.id) {
			return `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/documents/${document.id}/${encodeURIComponent(document.file)}`;
		}
		return '';
	};

	const findCreditReportDocument = () =>
		property?.documentsMetadata.find((item) => {
			const type = item.documentType?.toLowerCase() ?? '';
			const title = item.title?.toLowerCase() ?? '';
			const fileName = item.fileName?.toLowerCase() ?? '';
			return type === 'credit_report' || title.includes('credit report') || fileName.includes('credit');
		});

	const resetCreditReview = async () => {
		const creditReport = findCreditReportDocument();
		if (!creditReport?.id) return;
		try {
			await container.propertyService.deleteChild('documents', creditReport.id);
			property = await container.propertyService.getProperty();
			if (typeof window !== 'undefined') {
				window.sessionStorage.setItem('renterUploadToast', 'Credit report removed. Please upload a replacement.');
			}
			await goto(resolve('/renter'));
		} catch {
			error = 'We could not reset the credit review. Please try again.';
		}
	};

	const resetSignedLease = async () => {
		const leaseDoc = findLeaseDocument();
		if (!leaseDoc?.id) return;
		try {
			await container.propertyService.deleteChild('documents', leaseDoc.id);
			property = await container.propertyService.getProperty();
			signedLeaseFile = null;
			showToast('Signed lease removed. Please upload a replacement.');
			steps = buildStatusSteps();
			const activeStep = steps.find((step) => step.state === 'current') ?? steps[0];
			currentStep = activeStep?.title ?? 'Credit review';
		} catch {
			error = 'We could not remove the signed lease. Please try again.';
		}
	};

	const approveCreditReview = () => {
		creditReviewApproved = true;
		if (typeof window !== 'undefined') {
			window.sessionStorage.setItem('leaseReviewApproved', 'true');
		}
		steps = buildStatusSteps();
		const activeStep = steps.find((step) => step.state === 'current') ?? steps[0];
		currentStep = activeStep?.title ?? 'Credit review';
	};

	const isLeaseDocument = (item: Property['documentsMetadata'][number]) => {
		const type = (item.documentType || '').toLowerCase();
		const title = (item.title || '').toLowerCase();
		const fileName = (item.fileName || '').toLowerCase();
		return type === 'lease' || title.includes('lease') || fileName.includes('lease');
	};

	const findLeaseDocument = () => property?.documentsMetadata.find((item) => isLeaseDocument(item));
	const countLeaseDocuments = () => property?.documentsMetadata.filter((item) => isLeaseDocument(item)).length ?? 0;
	const hasSignedLeaseUploaded = () => {
		const leaseDoc = findLeaseDocument();
		return Boolean(leaseDoc?.agreement) || Boolean(leaseDoc?.file) || Boolean(leaseDoc?.sourceUrl) || countLeaseDocuments() >= 1;
	};

	const chooseSignedLease = (event: Event) => {
		signedLeaseFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
	};

	const normalizeDateOnly = (value: string) => {
		if (!value) return '';
		const trimmed = value.trim();
		const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
		return match ? match[1] : trimmed;
	};

	const formatDateForDisplay = (value: string) => {
		const normalized = normalizeDateOnly(value);
		if (!normalized) return 'Not scheduled';
		const [year, month, day] = normalized.split('-').map(Number);
		if (!year || !month || !day) return normalized;
		const date = new Date(year, month - 1, day);
		return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
	};

	const formatLeaseDateLocal = (value: string) => {
		const normalized = normalizeDateOnly(value);
		if (!normalized) return 'Not scheduled';
		const [year, month, day] = normalized.split('-').map(Number);
		if (!year || !month || !day) return normalized;
		const date = new Date(year, month - 1, day);
		return new Intl.DateTimeFormat('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		}).format(date);
	};

	const formatCurrency = (value: number | string | undefined) => {
		const numericValue = Number(value ?? 0);
		if (Number.isNaN(numericValue)) return value ?? '—';
		return new Intl.NumberFormat('en-US', {
			style: 'currency',
			currency: 'USD',
			maximumFractionDigits: 0
		}).format(numericValue);
	};

	const formatCompactDate = (value: string) => {
		const normalized = normalizeDateOnly(value);
		if (!normalized) return 'Not scheduled';
		const [year, month, day] = normalized.split('-').map(Number);
		if (!year || !month || !day) return normalized;
		const date = new Date(year, month - 1, day);
		return new Intl.DateTimeFormat('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		}).format(date);
	};

	const getScheduledMoveInDate = () => {
		const upcomingLeaseDate = property?.rentalData?.leaseStatus === 'upcoming'
			? property.rentalData.leaseStartDate
			: '';
		return moveInDate || upcomingLeaseDate || property?.rentalData?.leaseStartDate || '';
	};

	const getMoveInDateSelected = () => {
		const leaseStatus = property?.rentalData?.leaseStatus ?? '';
		const leaseDate = getScheduledMoveInDate();
		const realState = isLeaseMoveInReady(leaseStatus, leaseDate);
		if (typeof window !== 'undefined') {
			if (realState) {
				window.sessionStorage.setItem('leaseMoveInDateSet', 'true');
				return true;
			}
			window.sessionStorage.setItem('leaseMoveInDateSet', 'false');
		}
		return false;
	};

	const getImportantDocLinks = () => {
		const seedEntries = Array.isArray(property?.rentalData?.important_docs)
			? property.rentalData.important_docs
			: [];
		const docs = property?.documentsMetadata ?? [];
		const entries = seedEntries
			.map((entry) => {
				const rawValue = String(entry ?? '').trim();
				if (!rawValue) return null;
				const document = docs.find((item) => {
					const documentId = String(item.id ?? '').toLowerCase();
					const type = (item.documentType ?? '').toLowerCase();
					const title = (item.title ?? '').toLowerCase();
					const fileName = (item.fileName ?? '').toLowerCase();
					const value = rawValue.toLowerCase();
					return (
						documentId === value ||
						type.includes(value) ||
						title.includes(value) ||
						fileName.includes(value)
					);
				});
				if (!document) return { label: rawValue, href: '' };
				const href = documentUrl(document);
				return href ? { label: document.title || document.documentType || rawValue, href } : null;
			})
			.filter(
				(item): item is { label: string; href: string } =>
					item !== null && item !== undefined && Boolean(item.href)
			);

		if (entries.length) return entries;

		return docs
			.filter((doc) => {
				const type = (doc.documentType ?? '').toLowerCase();
				const title = (doc.title ?? '').toLowerCase();
				return type.includes('credit') || type.includes('lease') || type.includes('damage') || title.includes('credit') || title.includes('lease') || title.includes('damage');
			})
			.map((doc) => ({
				label: doc.title || doc.documentType || 'Document',
				href: documentUrl(doc)
			}))
			.filter((item) => item.href);
	};

	const getLeaseRecordDetails = () => [
		{ label: 'Id', value: property?.rentalData?.id || '—' },
		{ label: 'Property', value: property?.name || '—' },
		{ label: 'Lease start date', value: formatCompactDate(property?.rentalData?.leaseStartDate ?? '') },
		{ label: 'Lease end date', value: formatCompactDate(property?.rentalData?.leaseEndDate ?? '') },
		{ label: 'Monthly rent', value: formatCurrency(property?.rentalData?.monthlyRent) },
		{ label: 'Security deposit', value: formatCurrency(property?.rentalData?.securityDeposit) },
		{ label: 'Lease status', value: property?.rentalData?.leaseStatus ?? '—' },
		{ label: 'Rent due', value: formatCompactDate(property?.rentalData?.rentDue ?? property?.rentalData?.leaseStartDate ?? '') },
		{ label: 'Important docs', value: getImportantDocLinks() }
	];

	const isLeaseActive = () => (property?.rentalData?.leaseStatus ?? '').toLowerCase() === 'active';
	const canSubmitDamageReport = () => canUploadDamageReport(property?.rentalData?.leaseStatus ?? '');

	const chooseDamageReportFile = (event: Event) => {
		damageReportFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
	};

	const chooseStartingDamageReportFile = (event: Event) => {
		startingDamageReportFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
	};

	const chooseEndingDamageReportFile = (event: Event) => {
		endingDamageReportFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
	};

	const findDamageReportDocument = (documentType: string) =>
		property?.documentsMetadata.find((item) => {
			const type = (item.documentType ?? '').toLowerCase();
			const title = (item.title ?? '').toLowerCase();
			return type === documentType || title.includes(documentType.replace('_', ' '));
		});

	const getDamageReportNote = (documentType: string) => findDamageReportDocument(documentType)?.notes?.trim() ?? '';
	const getDamageReportUrl = (documentType: string) => {
		const document = findDamageReportDocument(documentType);
		return document ? documentUrl(document) : '';
	};
	const hasDamageReportRecord = (documentType: string) => Boolean(findDamageReportDocument(documentType));

	const submitDamageReport = async (recordType: 'starting' | 'ending' = 'starting') => {
		if (damageReportUploading && damageReportUploading !== recordType) return;
		const file = recordType === 'starting' ? startingDamageReportFile : endingDamageReportFile;
		const notes = recordType === 'starting' ? startingDamageReportNotes : endingDamageReportNotes;
		const documentType = recordType === 'starting' ? 'starting_damage_report' : 'ending_damage_report';
		const title = recordType === 'starting' ? 'Starting damage report' : 'Ending damage report';
		if (!file || !property) {
			error = 'Select a damage report PDF before submitting.';
			return;
		}

		const currentUser = container.accountService.currentUser();
		if (!currentUser?.id) {
			error = 'Your account is not ready to submit a damage report.';
			return;
		}

		damageReportUploading = recordType;
		error = '';
		try {
			await container.propertyService.uploadDamageReport(property.id, currentUser.id, file, notes, {
				title,
				documentType
			});
			property = await container.propertyService.getProperty();
			if (recordType === 'starting') {
				startingDamageReportFile = null;
				startingDamageReportNotes = '';
			} else {
				endingDamageReportFile = null;
				endingDamageReportNotes = '';
			}
			showToast(`${title} uploaded.`);
			steps = buildStatusSteps();
			const activeStep = steps.find((step) => step.state === 'current') ?? steps[0];
			currentStep = activeStep?.title ?? 'Credit review';
		} catch (err) {
			error = err instanceof Error ? err.message : 'We could not submit the damage report.';
		} finally {
			damageReportUploading = null;
		}
	};

	const hasMoveInDateBeenSet = () => {
		const leaseStatus = property?.rentalData?.leaseStatus ?? '';
		const leaseDate = getScheduledMoveInDate();
		return isLeaseMoveInReady(leaseStatus, leaseDate);
	};

	const openMoveInModal = () => {
		moveInDate = getScheduledMoveInDate();
		if (!moveInDate) moveInDate = new Date().toISOString().slice(0, 10);
		showMoveInModal = true;
	};

	const submitMoveInDate = async () => {
		if (!moveInDate || !property) return;
		try {
			await container.propertyService.createLease(property.id, buildUpcomingLeaseRecord(property, moveInDate));
			property = await container.propertyService.getProperty();
			if (typeof window !== 'undefined') {
				window.sessionStorage.setItem('leaseMoveInDateSet', 'true');
			}
			showMoveInModal = false;
			showToast('Upcoming lease scheduled.');
			steps = buildStatusSteps();
			const activeStep = steps.find((step) => step.state === 'current') ?? steps[0];
			currentStep = activeStep?.title ?? 'Credit review';
		} catch {
			error = 'We could not save the move-in date.';
		}
	};

	const uploadSignedLease = async () => {
		if (!signedLeaseFile) {
			error = 'Select a signed PDF before uploading.';
			return;
		}

		const leaseDoc = findLeaseDocument();
		signedLeaseUploading = true;
		error = '';
		try {
			if (!leaseDoc?.id) {
				const currentUser = container.accountService.currentUser();
				if (!property?.id || !currentUser?.id) {
					error = 'This lease upload is unavailable right now.';
					return;
				}
				await container.propertyService.uploadLeaseDocument(property.id, currentUser.id, signedLeaseFile);
				property = await container.propertyService.getProperty();
			} else {
				await container.propertyService.uploadSignedAgreement(leaseDoc.id, signedLeaseFile);
				property = await container.propertyService.getProperty();
			}
			signedLeaseFile = null;
			showToast('Signed lease uploaded.');
			steps = buildStatusSteps();
			const activeStep = steps.find((step) => step.state === 'current') ?? steps[0];
			currentStep = activeStep?.title ?? 'Credit review';
		} catch {
			error = 'We could not upload the signed lease PDF.';
		} finally {
			signedLeaseUploading = false;
		}
	};

	const buildStatusSteps = (): StatusStep[] => {
		const user = container.accountService.currentUser();
		const leaseStatus = property?.rentalData?.leaseStatus ?? 'upcoming';
		const hasCreditReport = !!findCreditReportDocument();
		const hasApprovedReview = creditReviewApproved && hasCreditReport;
		const signedLeaseUploaded = hasSignedLeaseUploaded();
		const leaseActive = isLeaseActive();
		const scheduledMoveInDate = getScheduledMoveInDate();
		const hasMoveInDate = Boolean(scheduledMoveInDate && scheduledMoveInDate.trim());
		const leaseApproved = signedLeaseUploaded;
		const leaseStatusStepState = leaseActive ? 'done' : hasMoveInDate ? 'done' : leaseApproved ? 'current' : 'upcoming';
		const moveInReadyState = leaseActive ? 'done' : hasMoveInDate ? 'current' : 'upcoming';
		const leaseLabel =
			hasMoveInDate
				? `Approved for occupancy on ${formatLeaseDateLocal(scheduledMoveInDate)}.`
				: leaseApproved
					? 'Set move-in date to continue.'
					: leaseStatus === 'upcoming'
						? 'Waiting on final review'
						: leaseStatus === 'expired'
							? 'Needs follow-up'
							: 'Lease is in progress';
		const moveInText = leaseActive
			? 'The lease is active and move-in is complete.'
			: hasMoveInDate
				? `Move-in is scheduled for ${formatLeaseDateLocal(scheduledMoveInDate)}.`
				: 'Set the move-in date to continue.';

		const statusList: StatusStep[] = [
			{
				title: 'Credit review',
				detail: hasCreditReport
					? 'Your credit report has been received and is in review.'
					: 'We are waiting for the completed credit report to begin review.',
				state: hasApprovedReview ? 'done' : 'current'
			},
			{
				title: 'Application',
				detail: signedLeaseUploaded
					? `The signed lease has been received and the application is complete.`
					: hasApprovedReview
						? `Ready for the next step, ${user?.name || 'renter'}.`
						: hasCreditReport
							? 'Application is ready to be submitted.'
							: 'Application will be available after the credit review starts.',
				state: signedLeaseUploaded ? 'done' : hasApprovedReview ? 'current' : 'upcoming'
			},
			{
				title: 'Lease status',
				detail: leaseLabel,
				state: leaseStatusStepState
			},
			{
				title: 'Move-in ready',
				detail: leaseActive
					? 'The lease is active and the move-in checklist is complete.'
					: hasMoveInDate
						? moveInText
						: 'Final steps will be shared after approval.',
				state: moveInReadyState
			}
		];

		return statusList;
	};

	const getProgressPercent = () => {
		if (!steps.length) return 0;
		const doneCount = steps.filter((step) => step.state === 'done').length;
		const currentIndex = steps.findIndex((step) => step.state === 'current');
		if (currentIndex === -1) return (doneCount / steps.length) * 100;
		return ((doneCount + 0.5) / steps.length) * 100;
	};

	onMount(async () => {
		try {
			property = await container.propertyService.getProperty();
			creditReviewApproved = typeof window !== 'undefined' && window.sessionStorage.getItem('leaseReviewApproved') === 'true';
			if (typeof window !== 'undefined' && !window.sessionStorage.getItem('leaseMoveInDateSet')) {
				window.sessionStorage.setItem('leaseMoveInDateSet', 'false');
			}
			if (property?.rentalData?.leaseStatus === 'active') {
				window.sessionStorage.setItem('leaseMoveInDateSet', 'true');
			}
			steps = buildStatusSteps();
			const activeStep = steps.find((step) => step.state === 'current') ?? steps[0];
			currentStep = activeStep?.title ?? 'Credit review';
			const toastMessage = typeof window !== 'undefined' ? window.sessionStorage.getItem('renterUploadToast') : null;
			if (toastMessage) {
				showToast(toastMessage);
				window.sessionStorage.removeItem('renterUploadToast');
			}
		} catch {
			error = 'We could not load your lease status right now.';
		} finally {
			loading = false;
		}
	});
</script>

<svelte:head><title>Lease Status | RentalOS2</title></svelte:head>

{#if loading}
	<section class="panel">
		<p class="subtitle">Loading your lease status...</p>
	</section>
{:else if isAdmin()}
	<section class="panel lease-status-panel admin-lease-panel">
		<div class="panel-heading">
			<div>
				<div class="eyebrow">Lease status</div>
				<h1>{property?.name || 'Your application'}</h1>
			</div>
		</div>

		<p class="subtitle">{property?.getFullAddress() || 'We are tracking your rental progress.'}</p>

		{#if error}
			<p class="form-error">{error}</p>
		{:else}
			<div class="status-header">
				<div class="status-header-top">
					<div class="status-badge">{currentStep}</div>
					<span class="status-progress-label">{Math.round(getProgressPercent())}% complete</span>
				</div>
				<div class="progress-track" aria-label="Lease progress">
					<span class="progress-fill" style:width={`${getProgressPercent()}%`}></span>
				</div>
				<p>Our team is reviewing the next step in your rental process.</p>
			</div>

			<div class="timeline">
				{#each steps as step, index (step.title)}
				<div
					class="timeline-item"
					class:done={step.state === 'done'}
					class:current={step.state === 'current'}
					class:upcoming={step.state === 'upcoming'}
					class:application-next={index === 1}
				>
					<div class="timeline-marker">
						<span>{index + 1}</span>
					</div>
					<div class="timeline-body">
						<div class="timeline-topline">
							<h3>{step.title}</h3>
							<span class="step-tag">
								{step.state === 'done'
									? 'Complete'
									: step.title === 'Lease status' && step.state === 'current'
										? 'Up next'
										: index === 0
											? 'Under review'
											: index === 1
												? 'Up next'
												: 'In progress'}
							</span>
						</div>
						{#if step.title === 'Lease status' && step.state === 'current' && hasSignedLeaseUploaded() && !hasMoveInDateBeenSet()}
							<div class="step-actions">
								<button type="button" class="primary-button lease-cta-button" onclick={openMoveInModal}>
									Set move-in date to continue.
								</button>
							</div>
						{:else if step.title === 'Move-in ready' && (getMoveInDateSelected() || isLeaseActive())}
							<p>{step.detail}</p>
							<div class="lease-record-details">
								<h4>Edit leases record</h4>
								<div class="lease-record-grid">
									{#each getLeaseRecordDetails() as detail}
										<div class="lease-record-row">
											<span>{detail.label}</span>
											{#if detail.label === 'Important docs' && Array.isArray(detail.value)}
												<div class="important-doc-links">
													{#each detail.value as link}
														<a href={link.href} target="_blank" rel="noreferrer">{link.label}</a>
													{/each}
												</div>
											{:else}
												<strong>{detail.value}</strong>
											{/if}
										</div>
									{/each}
								</div>
							</div>
							{#if canSubmitDamageReport()}
								<div class="damage-report-form">
									<div class="damage-report-row">
										<div class="damage-report-header">
											<strong>Starting damage report</strong>
											<div class="status-cluster">
												{#if hasDamageReportRecord('starting_damage_report')}
													<a class="status-pill status-pill-link" href={getDamageReportUrl('starting_damage_report')} target="_blank" rel="noreferrer">Has record</a>
												{:else}
													<span class="status-pill">Missing</span>
												{/if}
												{#if hasDamageReportRecord('starting_damage_report') && getDamageReportNote('starting_damage_report')}
													<span class="status-note">{getDamageReportNote('starting_damage_report')}</span>
												{/if}
											</div>
										</div>
										<label class="field-label">
											<span>Notes</span>
											<textarea bind:value={startingDamageReportNotes} rows="3" placeholder="Add any move-in condition notes..."></textarea>
										</label>
										<div class="upload-row">
											<input type="file" accept="application/pdf" onchange={chooseStartingDamageReportFile} />
											<button type="button" class="primary-button" onclick={() => submitDamageReport('starting')} disabled={damageReportUploading !== null || !startingDamageReportFile}>
												{damageReportUploading === 'starting' ? 'Uploading...' : 'Upload starting report'}
											</button>
										</div>
									</div>

									<div class="damage-report-row">
										<div class="damage-report-header">
											<strong>Ending damage report</strong>
											<div class="status-cluster">
												{#if hasDamageReportRecord('ending_damage_report')}
													<a class="status-pill status-pill-link" href={getDamageReportUrl('ending_damage_report')} target="_blank" rel="noreferrer">Has record</a>
												{:else}
													<span class="status-pill">Missing</span>
												{/if}
												{#if hasDamageReportRecord('ending_damage_report') && getDamageReportNote('ending_damage_report')}
													<span class="status-note">{getDamageReportNote('ending_damage_report')}</span>
												{/if}
											</div>
										</div>
										<label class="field-label">
											<span>Notes</span>
											<textarea bind:value={endingDamageReportNotes} rows="3" placeholder="Add any move-out condition notes..."></textarea>
										</label>
										<div class="upload-row">
											<input type="file" accept="application/pdf" onchange={chooseEndingDamageReportFile} />
											<button type="button" class="primary-button" onclick={() => submitDamageReport('ending')} disabled={damageReportUploading !== null || !endingDamageReportFile}>
												{damageReportUploading === 'ending' ? 'Uploading...' : 'Upload ending report'}
											</button>
										</div>
									</div>
								</div>
							{/if}
						{:else}
							<p>{step.detail}</p>
						{/if}
						{#if index === 0 && findCreditReportDocument()}
							<div class="step-actions">
								{#if documentUrl(findCreditReportDocument())}
									<a class="doc-link" href={documentUrl(findCreditReportDocument())} target="_blank" rel="noreferrer">
										📄 View credit report
									</a>
								{/if}
								{#if !creditReviewApproved}
									<button type="button" class="primary-button" onclick={approveCreditReview}>
										Approve credit review
									</button>
								{/if}
								<button type="button" class="reset-button" onclick={resetCreditReview}>
									Upload different credit report
								</button>
							</div>
						{/if}
						{#if index === 1 && hasSignedLeaseUploaded()}
							<div class="step-actions">
								{#if documentUrl(findLeaseDocument())}
									<a class="doc-link" href={documentUrl(findLeaseDocument())} target="_blank" rel="noreferrer">
										📄 View signed lease
									</a>
								{:else}
									<span class="doc-link">📄 Signed lease on file</span>
								{/if}
								{#if isAdmin()}
									<button type="button" class="reset-button" onclick={resetSignedLease}>
										Delete signed lease
									</button>
								{/if}
							</div>
						{:else if index === 1 && creditReviewApproved && isAdmin() && !hasSignedLeaseUploaded()}
							<div class="step-actions upload-row">
								<input type="file" accept="application/pdf" onchange={chooseSignedLease} />
								<button type="button" class="primary-button" onclick={uploadSignedLease} disabled={signedLeaseUploading || !signedLeaseFile}>
									{signedLeaseUploading ? 'Uploading...' : 'Upload signed PDF'}
								</button>
							</div>
						{/if}
					</div>
				</div>
				{/each}
			</div>

			{#if showMoveInModal}
				<div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="move-in-date-title">
					<div class="modal-card">
						<h2 id="move-in-date-title">Set move-in date</h2>
						<label class="modal-field">
							<span>Move-in date</span>
							<input type="date" bind:value={moveInDate} />
						</label>
						<div class="modal-actions">
							<button type="button" class="secondary-button" onclick={() => (showMoveInModal = false)}>
								Cancel
							</button>
							<button type="button" class="primary-button" onclick={submitMoveInDate} disabled={!moveInDate}>
								Approve move-in date
							</button>
						</div>
					</div>
				</div>
			{/if}

			<div class="info-grid">
				<div class="info-card">
					<div class="info-label">Property</div>
					<strong>{property?.name || 'Pending'}</strong>
				</div>
				<div class="info-card">
					<div class="info-label">Address</div>
					<strong>{property?.getFullAddress() || 'Pending address'}</strong>
				</div>
			</div>
		{/if}
	</section>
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
				<a href={resolve('/renter') + '#questions'}>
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
				<span>Welcome, {container.accountService.currentUser()?.name || 'Renter'}</span>
			</header>

			<section class="panel lease-status-panel">
				<div class="panel-heading">
					<div>
						<div class="eyebrow">Lease status</div>
						<h1>{property?.name || 'Your application'}</h1>
					</div>
				</div>

				<p class="subtitle">{property?.getFullAddress() || 'We are tracking your rental progress.'}</p>

				{#if error}
					<p class="form-error">{error}</p>
				{:else}
					<div class="status-header">
						<div class="status-header-top">
							<div class="status-badge">{currentStep}</div>
							<span class="status-progress-label">{Math.round(getProgressPercent())}% complete</span>
						</div>
						<div class="progress-track" aria-label="Lease progress">
							<span class="progress-fill" style:width={`${getProgressPercent()}%`}></span>
						</div>
						<p>Our team is reviewing the next step in your rental process.</p>
					</div>

					<div class="timeline">
						{#each steps as step, index (step.title)}
						<div
							class="timeline-item"
							class:done={step.state === 'done'}
							class:current={step.state === 'current'}
							class:upcoming={step.state === 'upcoming'}
							class:application-next={index === 1}
						>
							<div class="timeline-marker">
								<span>{index + 1}</span>
							</div>
							<div class="timeline-body">
								<div class="timeline-topline">
									<h3>{step.title}</h3>
									<span class="step-tag">
										{step.state === 'done'
											? 'Complete'
											: index === 0
												? 'Under review'
												: index === 1
													? 'Up next'
													: 'In progress'}
										</span>
									</div>
									{#if step.title === 'Lease status' && step.state === 'current' && hasSignedLeaseUploaded() && !property?.rentalData?.leaseStartDate}
										<div class="step-actions">
											<button type="button" class="primary-button lease-cta-button" onclick={openMoveInModal}>
												Set move-in date to continue.
											</button>
										</div>
									{:else if step.title === 'Move-in ready' && (getMoveInDateSelected() || isLeaseActive())}
										<p>{step.detail}</p>
										<div class="lease-record-details">
											<h4>Edit leases record</h4>
											<div class="lease-record-grid">
												{#each getLeaseRecordDetails() as detail}
													<div class="lease-record-row">
														<span>{detail.label}</span>
														{#if detail.label === 'Important docs' && Array.isArray(detail.value)}
															<div class="important-doc-links">
																{#each detail.value as link}
																	<a href={link.href} target="_blank" rel="noreferrer">{link.label}</a>
																{/each}
															</div>
														{:else}
															<strong>{detail.value}</strong>
														{/if}
													</div>
												{/each}
											</div>
										</div>
										{#if canSubmitDamageReport()}
											<div class="damage-report-form">
												<div class="damage-report-row">
													<div class="damage-report-header">
														<strong>Starting damage report</strong>
														<div class="status-cluster">
															{#if hasDamageReportRecord('starting_damage_report')}
																<a class="status-pill status-pill-link" href={getDamageReportUrl('starting_damage_report')} target="_blank" rel="noreferrer">Has record</a>
															{:else}
																<span class="status-pill">Missing</span>
															{/if}
															{#if hasDamageReportRecord('starting_damage_report') && getDamageReportNote('starting_damage_report')}
																<span class="status-note">{getDamageReportNote('starting_damage_report')}</span>
															{/if}
														</div>
													</div>
													<label class="field-label">
														<span>Notes</span>
														<textarea bind:value={startingDamageReportNotes} rows="3" placeholder="Add any move-in condition notes..."></textarea>
													</label>
													<div class="upload-row">
														<input type="file" accept="application/pdf" onchange={chooseStartingDamageReportFile} />
														<button type="button" class="primary-button" onclick={() => submitDamageReport('starting')} disabled={damageReportUploading !== null || !startingDamageReportFile}>
															{damageReportUploading === 'starting' ? 'Uploading...' : 'Upload starting report'}
														</button>
													</div>
												</div>

												<div class="damage-report-row">
													<div class="damage-report-header">
														<strong>Ending damage report</strong>
														<div class="status-cluster">
															{#if hasDamageReportRecord('ending_damage_report')}
																<a class="status-pill status-pill-link" href={getDamageReportUrl('ending_damage_report')} target="_blank" rel="noreferrer">Has record</a>
															{:else}
																<span class="status-pill">Missing</span>
															{/if}
															{#if hasDamageReportRecord('ending_damage_report') && getDamageReportNote('ending_damage_report')}
																<span class="status-note">{getDamageReportNote('ending_damage_report')}</span>
															{/if}
														</div>
													</div>
													<label class="field-label">
														<span>Notes</span>
														<textarea bind:value={endingDamageReportNotes} rows="3" placeholder="Add any move-out condition notes..."></textarea>
													</label>
													<div class="upload-row">
														<input type="file" accept="application/pdf" onchange={chooseEndingDamageReportFile} />
														<button type="button" class="primary-button" onclick={() => submitDamageReport('ending')} disabled={damageReportUploading !== null || !endingDamageReportFile}>
															{damageReportUploading === 'ending' ? 'Uploading...' : 'Upload ending report'}
														</button>
													</div>
												</div>
											</div>
										{/if}
									{:else}
										<p>{step.detail}</p>
									{/if}
									{#if index === 0 && findCreditReportDocument()}
										<div class="step-actions">
											{#if documentUrl(findCreditReportDocument())}
												<a class="doc-link" href={documentUrl(findCreditReportDocument())} target="_blank" rel="noreferrer">
													📄 View credit report
												</a>
											{/if}
											{#if container.accountService.currentUser()?.role === 'admin' && !creditReviewApproved}
												<button type="button" class="primary-button" onclick={approveCreditReview}>
													Approve credit review
												</button>
											{/if}
											<button type="button" class="reset-button" onclick={resetCreditReview}>
												Upload different credit report
											</button>
										</div>
									{/if}
								</div>
							</div>
						{/each}
					</div>

					<div class="info-grid">
						<div class="info-card">
							<div class="info-label">Property</div>
							<strong>{property?.name || 'Pending'}</strong>
						</div>
						<div class="info-card">
							<div class="info-label">Address</div>
							<strong>{property?.getFullAddress() || 'Pending address'}</strong>
						</div>
					</div>
				{/if}
			</section>
		</main>
	</div>
{/if}

{#if uploadToast}
	<div class="upload-toast" role="status" aria-live="polite">{uploadToast}</div>
{/if}

<style>
	.lease-status-panel {
		padding: 28px;
	}

	.important-doc-links {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.important-doc-links a {
		color: #1c6e4a;
		font-weight: 600;
		text-decoration: underline;
	}

	.lease-record-details {
		background: #f6faf7;
		border: 1px solid #dfeee5;
		border-radius: 12px;
		margin-top: 16px;
		padding: 14px 16px;
	}

	.lease-record-details h4 {
		font-size: 0.92rem;
		letter-spacing: 0.04em;
		margin: 0 0 12px;
		text-transform: uppercase;
	}

	.lease-record-grid {
		display: grid;
		gap: 10px;
	}

	.lease-record-row {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding: 6px 0;
		border-bottom: 1px solid #e7f0ea;
	}

	.lease-record-row:last-child {
		border-bottom: none;
	}

	.lease-record-row span {
		color: #52616c;
		font-weight: 600;
	}

	.lease-record-row strong {
		color: #17212c;
		font-weight: 700;
		text-align: right;
		word-break: break-word;
	}

	.damage-report-header {
		align-items: flex-start;
		display: flex;
		gap: 12px;
		justify-content: space-between;
	}

	.status-cluster {
		align-items: center;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		justify-content: flex-end;
	}

	.status-pill {
		background: #e8f6ef;
		border: 1px solid #bfe7c9;
		border-radius: 999px;
		color: #1f6b46;
		display: inline-flex;
		font-size: 0.72rem;
		font-weight: 700;
		padding: 6px 10px;
	}

	.status-pill-link {
		text-decoration: none;
	}

	.status-pill-link:hover {
		text-decoration: underline;
	}

	.status-note {
		background: #f5f6f7;
		border: 1px solid #e5e7eb;
		border-radius: 999px;
		color: #374151;
		font-size: 0.72rem;
		line-height: 1.4;
		max-width: 240px;
		overflow: hidden;
		padding: 6px 10px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.status-header {
		background: linear-gradient(135deg, #eaf4ee, #f7fbf8);
		border: 1px solid #d7e7de;
		border-radius: 14px;
		margin: 20px 0 28px;
		padding: 18px 20px;
	}

	.status-header-top {
		align-items: center;
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		justify-content: space-between;
	}

	.status-badge {
		background: #1e3a35;
		border-radius: 999px;
		color: #fff;
		display: inline-flex;
		font-size: 0.76rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		padding: 8px 12px;
		text-transform: uppercase;
	}

	.status-progress-label {
		color: #234a42;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	.progress-track {
		background: #dfeae4;
		border-radius: 999px;
		height: 10px;
		margin: 14px 0 12px;
		overflow: hidden;
		width: 100%;
	}

	.progress-fill {
		background: linear-gradient(90deg, #2f8d6d, #d19d1a 72%, #1e3a35);
		border-radius: inherit;
		display: block;
		height: 100%;
		transition: width 180ms ease;
	}

	.status-header p {
		color: #45615a;
		margin: 0;
	}

	.timeline {
		display: grid;
		gap: 18px;
		margin-bottom: 24px;
	}

	.timeline-item {
		align-items: flex-start;
		background: #f8faf8;
		border: 1px solid #dfeae4;
		border-radius: 14px;
		display: grid;
		gap: 16px;
		grid-template-columns: 54px minmax(0, 1fr);
		padding: 18px 18px 16px;
	}

	.timeline-item.done {
		background: #edf9f1;
		border-color: #bfdcc9;
	}

	.timeline-item.current {
		background: #fff9ec;
		border-color: #efdb9d;
	}

	.timeline-item.application-next {
		background: #edf4ff;
		border-color: #bfd4ff;
	}

	.timeline-item.upcoming {
		background: #f5f7f6;
		border-color: #dfeae4;
	}

	.timeline-marker {
		align-items: center;
		background: #1e3a35;
		border-radius: 50%;
		display: flex;
		height: 38px;
		justify-content: center;
		margin-top: 2px;
		width: 38px;
	}

	.timeline-item.done .timeline-marker {
		background: #2f8d6d;
	}

	.timeline-item.current .timeline-marker {
		background: #d19d1a;
	}

	.timeline-item.upcoming .timeline-marker {
		background: #6b7d76;
	}

	.timeline-marker span {
		color: #fff;
		font-size: 0.88rem;
		font-weight: 700;
	}

	.timeline-body {
		min-width: 0;
	}

	.timeline-topline {
		align-items: center;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		justify-content: space-between;
		margin-bottom: 8px;
	}

	.timeline-topline h3 {
		font-size: 1.05rem;
		margin: 0;
	}

	.step-tag {
		background: rgba(30, 58, 53, 0.08);
		border-radius: 999px;
		color: #234a42;
		font-size: 0.72rem;
		font-weight: 700;
		padding: 6px 10px;
		text-transform: uppercase;
	}

	.timeline-item.current .step-tag {
		background: rgba(209, 157, 26, 0.16);
		color: #9d6d00;
	}

	.timeline-item.application-next .step-tag {
		background: rgba(59, 130, 246, 0.14);
		color: #1d4ed8;
	}

	.timeline-item.done .step-tag {
		background: rgba(47, 141, 109, 0.12);
		color: #1d6a53;
	}

	.timeline-body p {
		color: #516b62;
		line-height: 1.55;
		margin: 0;
	}

	.doc-link {
		align-items: center;
		color: #1d4ed8;
		display: inline-flex;
		font-size: 0.82rem;
		font-weight: 700;
		gap: 6px;
		text-decoration: underline;
	}

	.step-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 12px;
	}

	.primary-button,
	.reset-button,
	.secondary-button {
		border-radius: 999px;
		cursor: pointer;
		font: inherit;
		font-size: 0.74rem;
		font-weight: 700;
		padding: 8px 12px;
	}

	.primary-button {
		background: #1e3a35;
		border: 1px solid #1e3a35;
		color: #fff;
	}

	.lease-cta-button {
		box-shadow: 0 6px 16px rgba(30, 58, 53, 0.18);
		display: inline-flex;
		font-size: 0.82rem;
		min-height: 42px;
		padding: 10px 18px;
	}

	.reset-button {
		background: #eaf2ff;
		border: 1px solid #bfd4ff;
		color: #1d4ed8;
	}

	.secondary-button {
		background: #fff;
		border: 1px solid #dfeae4;
		color: #234a42;
	}

	.primary-button:hover {
		background: #254b45;
	}

	.reset-button:hover {
		background: #dfeeff;
	}

	.secondary-button:hover {
		background: #f7faf8;
	}

	.upload-row {
		align-items: center;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 12px;
	}

	.upload-row input {
		max-width: 220px;
	}

	.modal-backdrop {
		align-items: center;
		background: rgba(16, 24, 40, 0.45);
		display: flex;
		inset: 0;
		justify-content: center;
		padding: 20px;
		position: fixed;
		z-index: 50;
	}

	.modal-card {
		background: #fff;
		border: 1px solid #dfeae4;
		border-radius: 16px;
		box-shadow: 0 18px 45px rgba(15, 23, 42, 0.14);
		max-width: 420px;
		padding: 24px;
		width: min(100%, 420px);
	}

	.modal-card h2 {
		margin: 0 0 16px;
	}

	.modal-field {
		display: grid;
		gap: 8px;
		margin-bottom: 18px;
	}

	.modal-field span {
		color: #516b62;
		font-size: 0.85rem;
		font-weight: 600;
	}

	.modal-field input {
		border: 1px solid #d6ddd9;
		border-radius: 10px;
		font: inherit;
		padding: 10px 12px;
	}

	.modal-actions {
		display: flex;
		gap: 10px;
		justify-content: flex-end;
	}

	.info-grid {
		display: grid;
		gap: 14px;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
	}

	.info-card {
		background: #f7faf8;
		border: 1px solid #dfeae4;
		border-radius: 12px;
		padding: 16px;
	}

	.info-label {
		color: #70857c;
		font-size: 0.72rem;
		letter-spacing: 0.06em;
		margin-bottom: 8px;
		text-transform: uppercase;
	}

	.info-card strong {
		color: #1e3a35;
		display: block;
		line-height: 1.5;
	}

	.upload-toast {
		background: #1e3a35;
		border-radius: 12px;
		bottom: 22px;
		box-shadow: 0 14px 28px rgba(14, 38, 31, 0.16);
		color: #fff;
		left: 50%;
		max-width: min(90vw, 420px);
		padding: 12px 16px;
		position: fixed;
		transform: translateX(-50%);
		z-index: 2000;
	}
</style>
