import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import PocketBase from 'pocketbase';
import { parse } from 'csv-parse/sync';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile?.(resolve(root, '.env'));

const servicePath = resolve(root, 'temp/2728 B Street #102_Service.xlsx - Service.csv');
const pocketBaseUrl = (
	process.env.POCKETBASE_URL ??
	process.env.PUBLIC_POCKETBASE_URL ??
	''
).replace(/\/$/, '');

if (!pocketBaseUrl) {
	throw new Error('Set POCKETBASE_URL or PUBLIC_POCKETBASE_URL in .env before running the service seed.');
}

const readCsv = async (path) =>
	parse(await readFile(path, 'utf8'), {
		columns: true,
		skip_empty_lines: true,
		bom: true,
		relax_column_count: true
	});

const clean = (value) => value?.trim() ?? '';
const normalizeCategory = (value) => {
	const category = clean(value).toLowerCase();
	if (category.includes('clean')) return 'cleaning';
	if (category.includes('handyman')) return 'handyman';
	if (category.includes('landlord') || category.includes('lanlord')) return 'general_contractor';
	return 'other';
};

const titleFromIssue = (value) => {
	const text = clean(value).replace(/\s+/g, ' ');
	if (!text) return 'Service request';
	return text.split(',')[0].slice(0, 120) || 'Service request';
};

const script = async () => {
	const pb = new PocketBase(pocketBaseUrl);
	if (process.env.POCKETBASE_LOGIN && process.env.POCKETBASE_PASS) {
		await pb.collection('_superusers').authWithPassword(
			process.env.POCKETBASE_LOGIN,
			process.env.POCKETBASE_PASS
		);
	}

	const rows = await readCsv(servicePath);
	if (!rows.length) throw new Error('No service rows found in the service CSV.');

	const propertyMatches = await pb.collection('property').getList(1, 20, {
		filter: 'name = "2728 B Street #102"'
	});
	const property = propertyMatches.items[0];
	if (!property) throw new Error('No property named 2728 B Street #102 was found in PocketBase.');

	const createdVendorIds = new Map();
	for (const row of rows) {
		const name = clean(row.Name);
		if (!name) continue;
		const existing = await pb.collection('vendors').getList(1, 20, {
			filter: `property = "${property.id}" && name = "${name}"`
		});
		if (existing.items[0]) {
			createdVendorIds.set(name, existing.items[0].id);
			continue;
		}
		const created = await pb.collection('vendors').create({
			property: property.id,
			name,
			contactName: '',
			vendorTypes: [normalizeCategory(row.Category)],
			phone: clean(row.Phone),
			email: '',
			website: '',
			address: '',
			city: '',
			state: '',
			postalCode: '',
			notes: clean(row['More info']) || 'Imported from service CSV',
			isActive: true
		});
		createdVendorIds.set(name, created.id);
	}

	let createdMaintenance = 0;
	for (const row of rows) {
		const issue = clean(row.Issue);
		if (!issue) continue;
		const vendorName = clean(row.Name);
		const vendorId = createdVendorIds.get(vendorName);
		const maintenanceMatches = await pb.collection('maintenance').getList(1, 20, {
			filter: `property = "${property.id}" && title = "${titleFromIssue(issue)}"`
		});
		if (maintenanceMatches.items[0]) continue;
		await pb.collection('maintenance').create({
			property: property.id,
			vendor: vendorId || '',
			title: titleFromIssue(issue),
			description: issue,
			reportedDate: '',
			scheduledDate: '',
			completedDate: '',
			status: 'reported',
			estimatedCost: 0,
			actualCost: 0,
			notes: `Imported from ${vendorName} on Service CSV`
		});
		createdMaintenance += 1;
	}

	console.log(`Imported ${createdVendorIds.size} vendors and ${createdMaintenance} maintenance records for ${property.name}`);
};

try {
	await script();
} catch (error) {
	console.error(error?.message || error);
	process.exitCode = 1;
}
