<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import { resolve } from '$app/paths';
	import type { RouteId } from '$app/types';

	let { children } = $props();
	const links: Array<[string, RouteId]> = [
		['Overview', '/'],
		['Rental', '/rental'],
		['Rent Payments', '/rent'],
		['Expenses', '/expenses'],
		['Maintenance', '/maintenance'],
		['Vendors', '/vendors'],
		['Images', '/images'],
		['Documents', '/documents']
	];
</script>

<svelte:head
	><link rel="icon" href={favicon} /><title>RentalOS2 | One rental, clearly managed</title
	></svelte:head
>
<div class="shell">
	<aside class="sidebar">
		<div>
			<div class="brand">RentalOS2</div>
			<div class="brand-note">Single-property command center</div>
		</div>
		<nav class="nav" aria-label="Primary navigation">
			{#each links as [label, href] (href)}<a href={resolve(href)} class:active={href === '/'}
					>{label}</a
				>{/each}
		</nav>
		<div class="sidebar-footer">One home. One complete view.<br />PocketBase-ready records.</div>
	</aside>
	<main class="content">{@render children()}</main>
</div>
