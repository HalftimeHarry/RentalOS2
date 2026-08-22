import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import PocketBase from 'pocketbase';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile?.(resolve(root, '.env'));
const defaultFile = resolve(root, 'temp/Lease_2728_B_St_102_Narayana_Perumal.doc.pdf');
const pocketBaseUrl = (
	process.env.POCKETBASE_URL ??
	process.env.PUBLIC_POCKETBASE_URL ??
	''
).replace(/\/$/, '');
const dryRun = process.argv.includes('--dry-run');

if (!pocketBaseUrl && !dryRun) {
	throw new Error('Set POCKETBASE_URL or PUBLIC_POCKETBASE_URL in .env before creating the lease record.');
}

const filePath = process.argv.find((arg) => arg.endsWith('.pdf')) ?? defaultFile;
const propertyIdArg = process.argv.find((arg) => arg.startsWith('--property='));
const propertyId = propertyIdArg?.split('=')[1]?.trim();

const client = pocketBaseUrl ? new PocketBase(pocketBaseUrl) : null;
if (client && process.env.POCKETBASE_LOGIN && process.env.POCKETBASE_PASS) {
	await client.collection('_superusers').authWithPassword(
		process.env.POCKETBASE_LOGIN,
		process.env.POCKETBASE_PASS
	);
}

const ensurePropertyId = async () => {
	if (propertyId) return propertyId;
	if (!client) return '';
	const property = await client.collection('property').getList(1, 1);
	return property.items[0]?.id ?? '';
};

if (dryRun) {
	console.log(JSON.stringify({
		mode: 'dry-run',
		url: pocketBaseUrl || 'POCKETBASE_URL not set',
		filePath,
		propertyId: await ensurePropertyId(),
		record: {
			title: 'Lease agreement',
			documentType: 'lease',
			fileName: basename(filePath),
			notes: 'Pre-generated lease PDF created via script.'
		}
	}, null, 2));
	process.exit(0);
}

if (!client) {
	throw new Error('PocketBase client was not initialized.');
}

const finalPropertyId = await ensurePropertyId();
if (!finalPropertyId) {
	throw new Error('No property record was found. Create a property first or pass --property=<id>.');
}

const fileBuffer = await readFile(filePath);
const file = new File([fileBuffer], basename(filePath), { type: 'application/pdf' });
const existing = await client.collection('documents').getFullList({
	filter: `property = "${finalPropertyId}" && documentType = "lease"`
}).catch(() => []);

const duplicate = existing.find((item) => item.fileName === file.name || item.title === 'Lease agreement');
if (duplicate) {
	console.log(`Lease document already exists for property ${finalPropertyId}: ${duplicate.id}`);
	process.exit(0);
}

const form = new FormData();
form.append('property', finalPropertyId);
form.append('title', 'Lease agreement');
form.append('documentType', 'lease');
form.append('fileName', file.name);
form.append('notes', 'Pre-generated lease PDF created via script.');
form.append('file', file);

const record = await client.collection('documents').create(form);
console.log(`Created lease document row: ${record.id}`);
console.log(`Property: ${finalPropertyId}`);
console.log(`File: ${file.name}`);
