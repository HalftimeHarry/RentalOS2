<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { RouteId } from '$app/types';
	import { goto } from '$app/navigation';
	import { AppContainer } from '$lib/application/AppContainer';

	let { children } = $props();
	const accountService = new AppContainer().accountService;
	const adminRoutes = ['/overview', '/rental', '/rent', '/expenses', '/maintenance', '/vendors', '/images', '/documents'];
	const renterRoutes = ['/renter', '/lease'];
	const isAdminUser = () => accountService.currentUser()?.role === 'admin';
	const logout = async () => {
		accountService.logout();
		await goto(resolve('/'));
	};
	const links: Array<[string, RouteId]> = [
		['Overview', '/overview'],
		['Rental', '/rental'],
		['Rent Payments', '/rent'],
		['Expenses', '/expenses'],
		['Maintenance', '/maintenance'],
		['Vendors', '/vendors'],
		['Images', '/images'],
		['Documents', '/documents'],
		['Lease Status', '/lease']
	];

	$effect(() => {
		const currentPath = page.url.pathname;
		const user = accountService.currentUser();
		if (adminRoutes.includes(currentPath) && user?.role !== 'admin') {
			goto(resolve('/renter'));
		}
		if (renterRoutes.includes(currentPath) && !user) {
			goto(resolve('/'));
		}
	});
</script>

<svelte:head
	><link rel="icon" href={favicon} /><title>2728 B Street #102, San Diego, CA, 92102 | Single-property command center</title
	></svelte:head
>

{#if page.url.pathname === '/' || (renterRoutes.includes(page.url.pathname) && !isAdminUser())}
	<main class="landing-shell">{@render children()}</main>
{:else}
	<div class="shell">
		<aside class="sidebar">
			<div>
				<div class="brand">2728 B Street #102</div>
				<div class="brand-note">San Diego, CA, 92102</div>
			</div>
			<nav class="nav" aria-label="Primary navigation">
				{#each links as [label, href] (href)}
					{#if label === 'Lease Status'}
						<a href={resolve(href)} class:active={page.url.pathname === href}>{label}</a>
						{#if isAdminUser()}
							<button class="logout-button" type="button" onclick={logout}>Log out</button>
						{/if}
					{:else}
						<a href={resolve(href)} class:active={page.url.pathname === href}>{label}</a>
					{/if}
				{/each}
			</nav>
			<div class="sidebar-footer">
				One home. One complete view.<br />PocketBase-ready records.
			</div>
		</aside>
		<main class="content">{@render children()}</main>
	</div>
{/if}
