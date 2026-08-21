import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import PocketBase from 'pocketbase';
import { parse } from 'csv-parse/sync';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile?.(resolve(root, '.env'));
const servicePath = resolve(root, 'temp/2728 B Street #102_Service.xlsx - Service.csv');
const tenantPath = resolve(root, 'temp/2728 B Street #102_Tenant_Info.xlsx - Tenant_Info.csv');
const pocketBaseUrl = (
	process.env.POCKETBASE_URL ??
	process.env.PUBLIC_POCKETBASE_URL ??
	''
).replace(/\/$/, '');

if (!pocketBaseUrl) {
	throw new Error('Set POCKETBASE_URL or PUBLIC_POCKETBASE_URL in .env before running the seed.');
}

const readCsv = async (path) =>
	parse(await readFile(path, 'utf8'), {
		columns: true,
		skip_empty_lines: true,
		bom: true,
		relax_column_count: true
	});
const clean = (value) => value?.trim() ?? '';
const parseMoney = (value) => Number.parseFloat(clean(value).replace(/[$,]/g, '')) || 0;
const isoDate = (value) => {
	if (!value) return '';
	const [month, day, year] = value.split('/');
	return year ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : value;
};
const splitName = (value) => {
	const parts = clean(value).split(/\s+/);
	return { firstName: parts.shift() ?? '', lastName: parts.join(' ') };
};
const vendorType = (value) => {
	const category = clean(value).toLowerCase();
	if (category.includes('clean')) return 'cleaning';
	if (category.includes('handyman')) return 'handyman';
	if (category.includes('landlord') || category.includes('lanlord')) return 'general_contractor';
	return 'other';
};
const extractFiles = (value) => {
	const files = [];
	for (const match of value.matchAll(/'name': '([^']+)'[\s\S]*?'url': '([^']+)'/g)) {
		files.push({
			fileName: match[1],
			sourceUrl: match[2],
			documentDate: '',
			notes: 'Imported metadata; upload the local file to PocketBase when available.'
		});
	}
	return files;
};

const [serviceRows, tenantRows] = await Promise.all([readCsv(servicePath), readCsv(tenantPath)]);
if (!tenantRows.length) throw new Error('No tenant rows found in the tenant CSV.');

const latestTenant = tenantRows.at(-1);
const tenant = splitName(latestTenant.Name);
const moveOut = isoDate(latestTenant['Move-out']);
const leaseStatus =
	moveOut && moveOut < new Date().toISOString().slice(0, 10) ? 'expired' : 'active';
const rentalData = {
	propertyName: '2728 B Street #102',
	address: '2728 B Street #102',
	city: 'San Diego',
	state: 'CA',
	postalCode: '92102',
	status: 'active',
	availability: leaseStatus === 'active' ? 'occupied' : 'available',
	tenantFirstName: tenant.firstName,
	tenantLastName: tenant.lastName,
	tenantEmail: clean(latestTenant.Email),
	tenantPhone: clean(latestTenant.Phone),
	leaseStartDate: isoDate(latestTenant['Move-in']),
	leaseEndDate: moveOut,
	monthlyRent: parseMoney(latestTenant.Rent),
	securityDeposit: parseMoney(latestTenant['Deposit Amount']),
	rentDueDay: 1,
	leaseStatus,
	notes: clean(latestTenant.Issue)
};

const payments = tenantRows.flatMap((row) =>
	clean(row['Rent Pmt Dates'])
		.split(',')
		.filter(Boolean)
		.map((date) => ({
			amountDue: parseMoney(row.Rent),
			amountPaid: parseMoney(row.Rent),
			dueDate: isoDate(date),
			paidDate: isoDate(date),
			paymentMethod: 'other',
			status: 'paid',
			notes: `Imported from ${row.Name}`
		}))
);
const vendors = serviceRows.map((row) => ({
	name: clean(row.Name),
	phone: clean(row.Phone),
	vendorTypes: [vendorType(row.Category)],
	notes: clean(row['More info'])
}));
const maintenance = serviceRows
	.filter((row) => clean(row.Issue))
	.map((row) => ({
		title: clean(row.Issue).split(',')[0],
		description: clean(row.Issue),
		reportedDate: '',
		status: 'reported',
		notes: `Imported from ${row.Name}`
	}));
const documentsMetadata = tenantRows.flatMap((row) =>
	extractFiles(row.PDF).map((file) => ({ ...file, title: file.fileName, documentType: 'lease' }))
);
const imagesMetadata = serviceRows
	.filter((row) => clean(row['More info']).includes('http'))
	.map((row) => ({
		title: `${clean(row.Name)} reference image`,
		description: clean(row.Issue),
		imageType: 'maintenance',
		fileName: basename(clean(row['More info']).split('?')[0]),
		takenDate: '',
		notes: `Source URL: ${clean(row['More info'])}`
	}));

const payload = {
	name: rentalData.propertyName,
	address: rentalData.address,
	city: rentalData.city,
	state: rentalData.state,
	postalCode: rentalData.postalCode,
	rentalData,
	payments,
	expenses: [],
	maintenance,
	vendors,
	imagesMetadata,
	documentsMetadata
};
if (process.argv.includes('--dry-run')) {
	console.log(
		JSON.stringify(
			{
				property: payload.name,
				tenant: `${rentalData.tenantFirstName} ${rentalData.tenantLastName}`,
				payments: payments.length,
				vendors: vendors.length,
				maintenance: maintenance.length,
				documentsMetadata: documentsMetadata.length,
				imagesMetadata: imagesMetadata.length
			},
			null,
			2
		)
	);
	process.exit(0);
}
const pocketBase = new PocketBase(pocketBaseUrl);
try {
	if (process.env.POCKETBASE_LOGIN && process.env.POCKETBASE_PASS) {
		await pocketBase
			.collection('_superusers')
			.authWithPassword(process.env.POCKETBASE_LOGIN, process.env.POCKETBASE_PASS);
	}
	try {
		await pocketBase.collections.getOne('property');
	} catch (error) {
		if (error?.status !== 404) throw error;
		await pocketBase.collections.create({
			name: 'property',
			type: 'base',
			listRule: '',
			viewRule: '',
			createRule: '',
			updateRule: '',
			deleteRule: '',
			fields: [
				{ name: 'name', type: 'text', required: true, options: { min: 1, max: 200, pattern: '' } },
				{ name: 'address', type: 'text', options: { min: 0, max: 300, pattern: '' } },
				{ name: 'city', type: 'text', options: { min: 0, max: 100, pattern: '' } },
				{ name: 'state', type: 'text', options: { min: 0, max: 50, pattern: '' } },
				{ name: 'postalCode', type: 'text', options: { min: 0, max: 20, pattern: '' } },
				{ name: 'rentalData', type: 'json', options: { maxSize: 2000000 } },
				{ name: 'payments', type: 'json', options: { maxSize: 2000000 } },
				{ name: 'expenses', type: 'json', options: { maxSize: 2000000 } },
				{ name: 'maintenance', type: 'json', options: { maxSize: 2000000 } },
				{ name: 'vendors', type: 'json', options: { maxSize: 2000000 } },
				{ name: 'imagesMetadata', type: 'json', options: { maxSize: 2000000 } },
				{ name: 'documentsMetadata', type: 'json', options: { maxSize: 2000000 } },
				{
					name: 'images',
					type: 'file',
					options: { maxSelect: 99, maxSize: 52428800, mimeTypes: [], thumbs: [], protected: false }
				},
				{
					name: 'documents',
					type: 'file',
					options: { maxSelect: 99, maxSize: 52428800, mimeTypes: [], thumbs: [], protected: false }
				}
			]
		});
		console.log('Created missing PocketBase collection: property');
	}
	const existing = await pocketBase.collection('property').getList(1, 1);
	const saved = existing.items[0]
		? await pocketBase.collection('property').update(existing.items[0].id, payload)
		: await pocketBase.collection('property').create(payload);
	console.log(`Seeded property ${saved.id} at ${pocketBaseUrl}`);
	console.log(
		`Imported ${payments.length} payments, ${vendors.length} vendors, ${maintenance.length} maintenance records, ${documentsMetadata.length} document metadata records, and ${imagesMetadata.length} image metadata records.`
	);
	console.log(
		'External files were kept as metadata only; no remote files were copied into PocketBase.'
	);
} catch (error) {
	const status = error?.status ? ` (HTTP ${error.status})` : '';
	throw new Error(
		`Could not seed PocketBase at ${pocketBaseUrl}${status}. Check the URL, credentials, and property collection schema.`,
		{ cause: error }
	);
}
