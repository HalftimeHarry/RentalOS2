<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { env } from '$env/dynamic/public';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';

	let property = $state<Property | null>(null);
	let loading = $state(true);
	let accountOpen = $state(false);
	let signInOpen = $state(false);
	let creating = $state(false);
	let signingIn = $state(false);
	let message = $state('');
	let error = $state('');
	let form = $state({ name: '', email: '', password: '', passwordConfirm: '' });
	let signInForm = $state({ email: '', password: '' });
	let slideIndex = $state(0);

	onMount(async () => {
		property = await new AppContainer().propertyService.getProperty();
		loading = false;
	});
	onMount(() => {
		const timer = window.setInterval(() => {
			if ((property?.imagesMetadata.length ?? 0) > 1)
				slideIndex = (slideIndex + 1) % property!.imagesMetadata.length;
		}, 5000);
		return () => window.clearInterval(timer);
	});

	const formatMoney = (value: number) => `$${value.toLocaleString('en-US')}`;
	const imageUrl = (image: Property['imagesMetadata'][number]) =>
		image.file && image.id
			? `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/images/${image.id}/${encodeURIComponent(image.file)}`
			: '';
	const openAccount = () => {
		message = '';
		error = '';
		accountOpen = true;
	};
	const openSignIn = () => {
		message = '';
		error = '';
		signInOpen = true;
	};
	const signIn = async () => {
		error = '';
		signingIn = true;
		try {
			const account = await new AppContainer().accountService.signIn(
				signInForm.email,
				signInForm.password
			);
			await goto(resolve(account.role === 'admin' ? '/overview' : '/renter'));
		} catch {
			error = 'Sign in failed. Check your email and password.';
		} finally {
			signingIn = false;
		}
	};
	const createAccount = async () => {
		error = '';
		message = '';
		if (!form.name.trim() || !form.email.trim() || !form.password) {
			error = 'Complete all account fields.';
			return;
		}
		if (form.password !== form.passwordConfirm) {
			error = 'Passwords do not match.';
			return;
		}
		creating = true;
		try {
			await new AppContainer().accountService.createAccount(form.name, form.email, form.password);
			await goto(resolve('/renter'));
			form = { name: '', email: '', password: '', passwordConfirm: '' };
		} catch {
			error = 'Your account could not be created. Check the email and try again.';
		} finally {
			creating = false;
		}
	};
</script>

<svelte:head
	><title>{property?.name || '2728 B Street #102'} | San Diego, CA, 92102</title><meta
		name="description"
		content="Single-property command center for 2728 B Street #102, San Diego, CA, 92102."
	/></svelte:head
>

{#if loading}
	<div class="landing-loading">Loading property details...</div>
{:else}
	<div class="landing">
		<nav class="landing-nav" aria-label="Property landing navigation">
			<div class="landing-brand">2728 B Street #102</div>
			<div class="landing-nav-context">San Diego, CA, 92102</div>
			<button class="button secondary landing-nav-signin" type="button" onclick={openSignIn}
				>Sign in</button
			><button class="button primary landing-nav-button" type="button" onclick={openAccount}
				>Get started</button
			>
		</nav>
		<div class="landing-grid">
			<div class="landing-visual">
				<section class="landing-gallery" aria-label="Property images">
					{#if property?.imagesMetadata.filter((image) => image.file).length}
						{@const slides = property.imagesMetadata.filter((image) => image.file)}
						<img
							src={imageUrl(slides[slideIndex % slides.length])}
							alt={slides[slideIndex % slides.length].title || 'Rental property'}
						/>
						<div class="gallery-controls">
							{#each slides as slide, index (slide.id)}<button
									class:active={index === slideIndex % slides.length}
									type="button"
									aria-label={`Show property image ${index + 1}`}
									onclick={() => (slideIndex = index)}
								></button>{/each}
						</div>
					{:else}<div class="gallery-empty">Property images coming soon.</div>{/if}
				</section>
				<p class="landing-gallery-address">
					{property?.getFullAddress() || 'Property details coming soon'}
				</p>
			</div>
			<section class="landing-copy">
				<div class="landing-rule"></div>
				<p class="landing-intro">
					Single-property command center for 2728 B Street #102, San Diego, CA, 92102.
				</p>
				<div class="landing-facts">
					<div><strong>{property?.bedrooms || '—'}</strong><span>Bedrooms</span></div>
					<div><strong>{property?.bathrooms || '—'}</strong><span>Bathrooms</span></div>
					<div>
						<strong>{formatMoney(property?.rentalData.monthlyRent || 0)}</strong><span
							>Monthly rent</span
						>
					</div>
				</div>
				<div class="landing-status">
					<span></span>{property?.availability === 'available'
						? 'Available for applications'
						: 'Currently occupied'}
				</div>
			</section>
		</div>
	</div>
{/if}

{#if accountOpen}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="account-title">
			<div class="panel-heading">
				<div>
					<div class="eyebrow">RentalOS2</div>
					<h2 id="account-title">Create your account</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close account dialog"
					onclick={() => (accountOpen = false)}>×</button
				>
			</div>
			<div class="form-grid account-form">
				<label>Full name<input type="text" bind:value={form.name} autocomplete="name" /></label
				><label>Email<input type="email" bind:value={form.email} autocomplete="email" /></label
				><label
					>Password<input
						type="password"
						bind:value={form.password}
						autocomplete="new-password"
					/></label
				><label
					>Confirm password<input
						type="password"
						bind:value={form.passwordConfirm}
						autocomplete="new-password"
					/></label
				>
			</div>
			{#if error}<p class="form-error">{error}</p>{/if}{#if message}<p class="form-success">
					{message}
				</p>{/if}
			<div class="modal-actions">
				<button class="button secondary" type="button" onclick={() => (accountOpen = false)}
					>Cancel</button
				><button class="button primary" type="button" disabled={creating} onclick={createAccount}
					>{creating ? 'Creating...' : 'Create account'}</button
				>
			</div>
		</div>
	</div>
{/if}
{#if signInOpen}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="signin-title">
			<div class="panel-heading">
				<div>
					<div class="eyebrow">RentalOS2</div>
					<h2 id="signin-title">Sign in</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close sign in dialog"
					onclick={() => (signInOpen = false)}>×</button
				>
			</div>
			<div class="form-grid">
				<label class="wide-field"
					>Email<input type="email" bind:value={signInForm.email} autocomplete="email" /></label
				><label class="wide-field"
					>Password<input
						type="password"
						bind:value={signInForm.password}
						autocomplete="current-password"
					/></label
				>
			</div>
			{#if error}<p class="form-error">{error}</p>{/if}
			<div class="modal-actions">
				<button class="button secondary" type="button" onclick={() => (signInOpen = false)}
					>Cancel</button
				><button class="button primary" type="button" disabled={signingIn} onclick={signIn}
					>{signingIn ? 'Signing in...' : 'Sign in'}</button
				>
			</div>
		</div>
	</div>
{/if}
