<script lang="ts">
	import { onMount } from 'svelte';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let now = $state(Date.now());
	let account = $state(new AppContainer().accountService.currentUser());
	let savingAssets = $state(false);
	let assetMessage = $state('');
	let assetError = $state('');
	let signatureCanvas = $state<HTMLCanvasElement | null>(null);
	let initialsCanvas = $state<HTMLCanvasElement | null>(null);
	let drawingCanvas = $state<HTMLCanvasElement | null>(null);
	let signatureDrawn = $state(false);
	let initialsDrawn = $state(false);
	const accountService = new AppContainer().accountService;
	const logout = async () => {
		accountService.logout();
		await goto(resolve('/'));
	};

	onMount(async () => {
		property = await new AppContainer().propertyService.getProperty();
		loading = false;
	});
	onMount(() => {
		const timer = window.setInterval(() => (now = Date.now()), 60_000);
		return () => window.clearInterval(timer);
	});

	const money = (value: number) =>
		`$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	const dateText = (value: string) => {
		if (!value) return 'Not recorded';
		const normalized =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const date = new Date(normalized);
		return Number.isNaN(date.getTime())
			? value
			: date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
	};
	const countdown = (value: string) => {
		if (!value) return 'Not recorded';
		const normalized =
			value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
		const difference = new Date(normalized).getTime() - now;
		if (Number.isNaN(difference)) return 'Not recorded';
		const days = Math.floor(Math.abs(difference) / 86_400_000);
		const hours = Math.floor((Math.abs(difference) % 86_400_000) / 3_600_000);
		return difference >= 0 ? `in ${days}d ${hours}h` : `${days}d ${hours}h overdue`;
	};
	const titleCase = (value: string) => value.replaceAll('_', ' ');
	const greeting = () => {
		const hour = new Date().getHours();
		return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
	};
	const nextRent = (current: Property) =>
		current.payments
			.filter((payment) => payment.type === 'rent' && !payment.isPaid())
			.sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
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
	const stopDrawing = () => (drawingCanvas = null);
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
	const saveAssets = async () => {
		if (!signatureDrawn && !initialsDrawn) return;
		savingAssets = true;
		assetMessage = '';
		assetError = '';
		try {
			const signature =
				signatureDrawn && signatureCanvas
					? await canvasFile(signatureCanvas, 'signature.png')
					: null;
			const initials =
				initialsDrawn && initialsCanvas ? await canvasFile(initialsCanvas, 'initials.png') : null;
			account = await new AppContainer().accountService.saveSigningAssets(
				signature ?? undefined,
				initials ?? undefined
			);
			assetMessage = 'Signing assets saved.';
		} catch {
			assetError = 'Signing assets could not be saved.';
		} finally {
			savingAssets = false;
		}
	};
</script>

<svelte:head><title>Overview | RentalOS2</title></svelte:head>
{#if loading}<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>Loading dashboard...</h1>
			<p class="subtitle">Loading the latest property data.</p>
		</div>
	</div>{:else if !property?.id}<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>Dashboard unavailable</h1>
			<p class="subtitle">No property data was found.</p>
		</div>
	</div>{:else}{@const rental = property.rentalData}{@const nextPayment =
		nextRent(property)}{@const expenses = property.expenses.reduce(
		(total, item) => total + item.amount,
		0
	)}
	<div class="topline">
		<div>
			<div class="eyebrow">Overview</div>
			<h1>{greeting()}, {account?.name || account?.email || 'Admin'}.</h1>
			<p class="subtitle">A current picture of {property.name}.</p>
		</div>
		<div class="overview-actions">
			<span class="status">{titleCase(rental.leaseStatus)}</span><button
				class="logout-button overview-logout"
				type="button"
				onclick={logout}>Log out</button
			>
		</div>
	</div>
	<div class="metrics grid">
		{#each [['Monthly rent', money(rental.monthlyRent), 'From lease'], ['Monthly expenses', money(expenses), `${property.expenses.length} recorded`], ['Net income', money(rental.monthlyRent - expenses), 'Before utilities'], ['Open maintenance', String(property.maintenance.filter((item) => !['completed', 'cancelled'].includes(item.status)).length), 'From maintenance']] as metric (metric[0])}<section
				class="panel"
			>
				<div class="metric-label">{metric[0]}</div>
				<div class="metric-value">{metric[1]}</div>
				<div class="metric-sub">{metric[2]}</div>
			</section>{/each}
	</div>
	<div class="two-col grid">
		<section class="panel">
			<div class="panel-heading">
				<h2>Rental snapshot</h2>
				<a class="link" href={resolve('/rental')}>View details</a>
			</div>
			<div class="row">
				<div>
					<div class="row-title">Current tenant</div>
					<div class="row-detail">{rental.getTenantFullName()}</div>
				</div>
				<div class="amount">{titleCase(rental.availability)}</div>
			</div>
			<div class="row">
				<div>
					<div class="row-title">Lease window</div>
					<div class="row-detail">
						{dateText(rental.leaseStartDate)} to {dateText(rental.leaseEndDate)}
					</div>
				</div>
				<div class="amount">{titleCase(rental.leaseStatus)}</div>
			</div>
			<div class="row">
				<div>
					<div class="row-title">Next rent due</div>
					<div class="row-detail">{countdown(nextPayment?.dueDate || rental.rentDue)}</div>
				</div>
				<div class="amount">{money(nextPayment?.amountDue ?? rental.monthlyRent)}</div>
			</div>
		</section>
		<section class="panel">
			<div class="panel-heading">
				<h2>Recent expenses</h2>
				<a class="link" href={resolve('/expenses')}>All expenses</a>
			</div>
			{#each property.expenses
				.slice(-3)
				.reverse() as expense (expense.id || expense.description)}<div class="row">
					<div>
						<div class="row-title">{expense.description}</div>
						<div class="row-detail">
							{titleCase(expense.category)} · {countdown(expense.expenseDate)}
						</div>
					</div>
					<div class="amount">{money(expense.amount)}</div>
				</div>{/each}
		</section>
	</div>
	<section class="panel signing-assets">
		<div class="panel-heading">
			<div>
				<div class="eyebrow">Admin profile</div>
				<h2>Signing assets</h2>
			</div>
		</div>
		<p class="subtitle">Draw the signature and initials you want available for lease signing.</p>
		<div class="form-grid">
			<div class="signature-field">
				<label for="signature-canvas">Signature</label><canvas
					id="signature-canvas"
					class="signature-canvas"
					width="600"
					height="180"
					bind:this={signatureCanvas}
					onpointerdown={(event) => beginDrawing(event, signatureCanvas!)}
					onpointermove={(event) => draw(event, signatureCanvas!)}
					onpointerup={stopDrawing}
					onpointercancel={stopDrawing}
				></canvas><button
					class="button secondary"
					type="button"
					onclick={() => clearCanvas(signatureCanvas!, 'signature')}>Clear signature</button
				>{#if account?.signature}<span class="row-detail">Signature on file</span>{/if}
			</div>
			<div class="signature-field">
				<label for="initials-canvas">Initials</label><canvas
					id="initials-canvas"
					class="signature-canvas initials-canvas"
					width="320"
					height="180"
					bind:this={initialsCanvas}
					onpointerdown={(event) => beginDrawing(event, initialsCanvas!)}
					onpointermove={(event) => draw(event, initialsCanvas!)}
					onpointerup={stopDrawing}
					onpointercancel={stopDrawing}
				></canvas><button
					class="button secondary"
					type="button"
					onclick={() => clearCanvas(initialsCanvas!, 'initials')}>Clear initials</button
				>{#if account?.initials}<span class="row-detail">Initials on file</span>{/if}
			</div>
		</div>
		{#if assetError}<p class="form-error">{assetError}</p>{/if}{#if assetMessage}<p
				class="form-success"
			>
				{assetMessage}
			</p>{/if}
		<div class="modal-actions">
			<button class="button primary" type="button" disabled={savingAssets} onclick={saveAssets}
				>{savingAssets ? 'Saving...' : 'Save signing assets'}</button
			>
		</div>
	</section>
{/if}
