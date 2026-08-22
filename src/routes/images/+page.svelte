<script lang="ts">
	import { onMount } from 'svelte';
	import { env } from '$env/dynamic/public';
	import { AppContainer } from '$lib/application/AppContainer';
	import type { Property } from '$lib/domain/Property';
	import type { RentalImage } from '$lib/domain/RentalImage';

	let property = $state<Property | null>(null);
	let selectedFile = $state<File | null>(null);
	let title = $state('');
	let description = $state('');
	let imageType = $state('property');
	let loading = $state(true);
	let uploading = $state(false);
	let message = $state('');
	let error = $state('');
	let editorOpen = $state(false);
	let editingId = $state('');
	let savingEdit = $state(false);
	let editError = $state('');
	let editDraft = $state({ title: '', description: '', imageType: 'property' });

	onMount(async () => {
		try {
			property = await new AppContainer().propertyService.getProperty();
			if (!property.id) error = 'No property record was found.';
		} catch {
			error = 'Images could not be loaded.';
		} finally {
			loading = false;
		}
	});

	const chooseFile = (event: Event) => {
		selectedFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
		if (selectedFile && !title) title = selectedFile.name.replace(/\.[^.]+$/, '');
	};
	const upload = async () => {
		if (!property?.id || !selectedFile) {
			error = 'Choose an image before uploading.';
			return;
		}
		uploading = true;
		message = '';
		error = '';
		try {
			await new AppContainer().propertyService.uploadImage(property.id, selectedFile, {
				title,
				description,
				imageType
			});
			property = await new AppContainer().propertyService.getProperty();
			selectedFile = null;
			title = '';
			description = '';
			message = 'Image uploaded successfully.';
		} catch {
			error = 'The image could not be uploaded.';
		} finally {
			uploading = false;
		}
	};
	const deleteImage = async (id: string) => {
		if (!property || !confirm('Delete this image?')) return;
		await new AppContainer().propertyService.deleteChild('images', id);
		property.imagesMetadata = property.imagesMetadata.filter((image) => image.id !== id);
	};
	const openEdit = (image: RentalImage) => {
		editingId = image.id;
		editDraft = {
			title: image.title,
			description: image.description,
			imageType: image.imageType || 'property'
		};
		editError = '';
		editorOpen = true;
	};
	const saveEdit = async () => {
		if (!editingId || !property) return;
		savingEdit = true;
		editError = '';
		try {
			await new AppContainer().propertyService.updateImage(editingId, editDraft);
			const image = property.imagesMetadata.find((item) => item.id === editingId);
			if (image) Object.assign(image, editDraft);
			editorOpen = false;
		} catch {
			editError = 'The image could not be updated.';
		} finally {
			savingEdit = false;
		}
	};
	const imageUrl = (image: RentalImage) =>
		image.file && image.id
			? `${env.PUBLIC_POCKETBASE_URL?.replace(/\/$/, '')}/api/files/images/${image.id}/${encodeURIComponent(image.file)}`
			: '';
</script>

<div class="topline">
	<div>
		<div class="eyebrow">Visual records</div>
		<h1>Property images</h1>
		<p class="subtitle">Upload photos directly to the property image collection.</p>
	</div>
</div>

{#if loading}
	<section class="panel"><p class="subtitle">Loading property images...</p></section>
{:else if property?.id}
	<section class="panel upload-panel">
		<div class="panel-heading"><h2>Upload property image</h2></div>
		<div class="form-grid">
			<label>Image file<input type="file" accept="image/*" onchange={chooseFile} /></label><label
				>Title<input type="text" bind:value={title} placeholder="Kitchen before repair" /></label
			><label
				>Image type<select bind:value={imageType}
					><option value="property">Property</option><option value="maintenance">Maintenance</option
					><option value="expense">Expense</option></select
				></label
			><label class="wide-field"
				>Description<textarea
					rows="3"
					bind:value={description}
					placeholder="Add context for this photo"></textarea></label
			>
		</div>
		{#if selectedFile}<p class="row-detail">Selected: {selectedFile.name}</p>{/if}{#if error}<p
				class="form-error"
			>
				{error}
			</p>{/if}{#if message}<p class="form-success">{message}</p>{/if}
		<div class="modal-actions">
			<button class="button primary" type="button" disabled={uploading} onclick={upload}
				>{uploading ? 'Uploading...' : 'Upload image'}</button
			>
		</div>
	</section>
	<section class="panel">
		<div class="panel-heading"><h2>Uploaded images</h2></div>
		{#if property.imagesMetadata.length === 0}<p class="subtitle">
				No images uploaded yet.
			</p>{:else}{#each property.imagesMetadata as image (image.id || image.fileName)}<div
					class="row"
				>
					<div>
						<div class="row-title">{image.title || image.fileName}</div>
						<div class="row-detail">{image.imageType || 'Property'}</div>
					</div>
					<div>
						<div class="amount">{image.fileName}</div>
						<button class="button secondary" type="button" onclick={() => openEdit(image)}
							>Edit</button
						><button class="button danger" type="button" onclick={() => deleteImage(image.id)}
							>Delete</button
						>
					</div>
				</div>{/each}{/if}
	</section>
{:else}
	<section class="panel">
		<p class="subtitle">{error || 'No property record was found.'}</p>
	</section>
{/if}
{#if editorOpen}
	<div class="modal-backdrop" role="presentation">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="image-editor-title">
			<div class="panel-heading">
				<div>
					<div class="eyebrow">Visual records</div>
					<h2 id="image-editor-title">Edit image</h2>
				</div>
				<button
					class="icon-button"
					type="button"
					aria-label="Close image dialog"
					onclick={() => (editorOpen = false)}>×</button
				>
			</div>
			{#if property?.imagesMetadata.find((image) => image.id === editingId)?.file}<img
					class="image-preview"
					src={imageUrl(property.imagesMetadata.find((image) => image.id === editingId)!)}
					alt=""
				/>{/if}
			<div class="form-grid">
				<label>Title<input type="text" bind:value={editDraft.title} /></label><label
					>Image type<select bind:value={editDraft.imageType}
						><option value="property">Property</option><option value="maintenance"
							>Maintenance</option
						><option value="expense">Expense</option></select
					></label
				><label class="wide-field"
					>Description<textarea rows="3" bind:value={editDraft.description}></textarea></label
				>
			</div>
			{#if editError}<p class="form-error">{editError}</p>{/if}
			<div class="modal-actions">
				<button class="button secondary" type="button" onclick={() => (editorOpen = false)}
					>Cancel</button
				><button class="button primary" type="button" disabled={savingEdit} onclick={saveEdit}
					>{savingEdit ? 'Saving...' : 'Save changes'}</button
				>
			</div>
		</div>
	</div>
{/if}
